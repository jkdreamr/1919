"""Record a list of lines with the local Supertonic model. fill.mjs calls this.

usage: python -I speak.py <home> <jobs.json> <output folder>
Prints one JSON object per finished take.
"""
import json
import re
import subprocess
import sys
from difflib import SequenceMatcher
from pathlib import Path

import numpy as np
from scipy.signal import butter, resample_poly, sosfilt
from supertonic import TTS

RATE = 44100
home, jobs, out = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_text('utf8')), Path(sys.argv[3])
tts = TTS(model_dir=home / 'model', auto_download=False, intra_op_num_threads=1, inter_op_num_threads=1)
presets = {name: tts.get_voice_style(name) for name in tts.voice_style_names}

try:
    from faster_whisper import WhisperModel
    ear = WhisperModel(str(home / 'whisper'), device='cpu', compute_type='int8', cpu_threads=1)
except Exception:
    ear = None  # Recording works without it. Takes are then checked by their timing alone.


def voice(mix):
    """Blend presets into one voice. Ten presets would not cover a village."""
    total = sum(mix.values())
    style = type(presets['M1'])(*[
        sum(getattr(presets[name], part) * (share / total) for name, share in mix.items()).astype(np.float32)
        for part in ('ttl', 'dp')
    ])
    return style


def db(x):
    return 20 * np.log10(max(x, 1e-9))


def frames(wave, size=441):
    n = len(wave) // size
    return np.sqrt(np.mean(wave[:n * size].reshape(n, size) ** 2, axis=1) + 1e-12)


def trim(wave, lead=.06, tail=.08):
    """Leave the same short breath either side as the other recordings."""
    level = frames(wave)
    loud = np.where(level > level.max() * .018)[0]
    start = max(0, loud[0] * 441 - int(lead * RATE))
    end = min(len(wave), (loud[-1] + 1) * 441 + int(tail * RATE))
    wave = wave[start:end].copy()
    edge = 220
    wave[:edge] *= np.linspace(0, 1, edge)
    wave[-edge * 4:] *= np.linspace(1, 0, edge * 4)
    return wave


def band(wave, kind, freq, gain):
    """Add a filtered copy, which is a gentle shelf or presence lift."""
    sos = butter(2, freq, kind, fs=RATE, output='sos')
    return wave + sosfilt(sos, wave) * (10 ** (gain / 20) - 1)


def active(wave):
    level = frames(wave, 2205)
    return np.sqrt(np.mean(level[level > level.max() * .1] ** 2))


def finish(wave, job):
    wave = sosfilt(butter(2, job.get('low', 70), 'highpass', fs=RATE, output='sos'), wave)
    if job.get('presence'):
        wave = band(wave, 'bandpass', [1500, 4200], job['presence'])
    if job.get('body'):
        wave = band(wave, 'lowpass', 260, job['body'])
    if job.get('air'):
        wave = band(wave, 'highpass', 5000, job['air'])
    wave = trim(wave)
    if job.get('drive'):
        # A pushed throat adds harmonics and flattens the peaks.
        wave = wave / active(wave) * .16 * job['drive']
        wave = np.tanh(wave + .12 * wave ** 2) - np.tanh(.12 * np.mean(wave ** 2))
    wave = wave * (10 ** (job['level'] / 20) / active(wave))
    # Ease the last few peaks under -2 dBFS. MP3 overshoots a little.
    knee, top = .55, .79
    over = np.abs(wave) > knee
    wave[over] = np.sign(wave[over]) * (knee + (top - knee) * np.tanh((np.abs(wave[over]) - knee) / (top - knee)))
    return trim(wave).astype(np.float32)


def pitch(wave):
    """Median and spread of the voice in Hz."""
    w = resample_poly(wave, 160, 441)
    n, hop, lo, hi = 512, 320, 32, 230
    level = np.sqrt(np.mean(w ** 2)) * .6
    found = []
    for i in range(0, len(w) - n - hi - 1, hop):
        x = w[i:i + n + hi] - np.mean(w[i:i + n + hi])
        if np.sqrt(np.mean(x[:n] ** 2)) < level:
            continue
        power = np.concatenate([[0], np.cumsum(x ** 2)])
        r = np.correlate(x, x[:n], 'valid')[:hi + 1] / np.sqrt(power[n] * (power[n:n + hi + 1] - power[:hi + 1]) + 1e-9)
        peak = r[lo:].max()
        if peak < .55:
            continue
        k = lo + int(np.where(r[lo:] > .88 * peak)[0][0])
        while k < hi and r[k + 1] > r[k]:
            k += 1
        found.append(16000 / k)
    return float(np.median(found)) if found else 0.


def plain(text):
    return re.sub(r'[^가-힣\u3040-\u30ff\u3400-\u9fffA-Za-z0-9]', '', re.sub(r'<[^>]+>', '', text))


def jamo(text):
    """Compare Hangul by sound, letter by letter, so 네/내 is a small slip."""
    parts = []
    for c in plain(text):
        k = ord(c) - 0xac00
        parts += [(0, k // 588), (1, k // 28 % 21), (2, k % 28)] if 0 <= k < 11172 else [c]
    return parts


def listen(wave, job):
    if ear is None:
        return None, None
    found, _ = ear.transcribe(resample_poly(np.pad(wave, 8000), 160, 441).astype(np.float32), language=job['lang'],
                              beam_size=3, condition_on_previous_text=False, without_timestamps=True)
    heard = ''.join(s.text for s in found).strip()
    if job['lang'] == 'ja':
        # Whisper writes kanji its own way. Compare how it reads the script aloud too.
        return heard, SequenceMatcher(None, plain(job['text']), plain(heard)).ratio()
    return heard, SequenceMatcher(None, jamo(job['text']), jamo(heard)).ratio()


def take(job, attempt):
    np.random.seed((job['seed'] + attempt * 7919) % 2 ** 32)
    # Play the take back faster or slower to make a smaller or larger person,
    # and ask for the opposite pace so the line keeps its length.
    shift = 2 ** ((job.get('pitch', 0) + job.get('lift', 0)) / 12)
    pace = job.get('speed', 1.05) * job.get('pace', 1)
    text = job['text'] if len(plain(job['text'])) > 2 else job['text'].strip()
    wave, _ = tts.synthesize(text, presets_for(job), total_steps=job.get('steps', 12),
                             speed=float(np.clip(pace / shift, .7, 2)), lang=job['lang'], silence_duration=.22)
    wave = np.asarray(wave).squeeze().astype(np.float64)
    if abs(shift - 1) > .004:
        wave = resample_poly(wave, 1000, int(round(1000 * shift)))
    return finish(wave, job)


cache = {}


def presets_for(job):
    key = json.dumps(job['mix'], sort_keys=True)
    if key not in cache:
        cache[key] = voice(job['mix'])
    return cache[key]


def judge(wave, job):
    """Higher is better. Reasons to doubt a take come back as words."""
    doubts = []
    seconds = len(wave) / RATE
    syllables = max(1, len(plain(job['text'])) * (1.35 if job['lang'] == 'ja' else 1))
    each = (seconds - .14) / syllables
    if not .075 < each < (.5 if syllables < 5 else .36):
        doubts.append('%.2f s a syllable' % each)
    if np.abs(wave).max() > .985:
        doubts.append('clipped')
    if db(active(wave)) < job['level'] - 4:
        doubts.append('too quiet')
    heard, match = listen(wave, job)
    if match is not None and match < (.5 if job['lang'] == 'ja' else .72):
        doubts.append('unclear')
    score = (match if match is not None else 1) - len(doubts)
    if job['delivery'] == 'shout':
        # The most effortful reading of a shout is the one with the highest voice.
        score += .0012 * min(pitch(wave), 400)
    return score, doubts, heard, match


for job in jobs:
    best = None
    tries = 3 if job['delivery'] in ('shout', 'firm') else 1
    attempt = 0
    while attempt < tries or best[1] and attempt < tries + 3:
        wave = take(job, attempt)
        score, doubts, heard, match = judge(wave, job)
        if best is None or score > best[0]:
            best = score, doubts, heard, match, wave
        attempt += 1
    _, doubts, heard, match, wave = best
    path = out / (job['id'] + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-',
                    '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact',
                    str(path)], input=wave.tobytes(), check=True)
    result = {'id': job['id'], 'seconds': round(len(wave) / RATE + .025, 2)}
    if match is not None:
        result.update(heard=heard, match=round(match, 3))
    if doubts:
        result['warn'] = ', '.join(doubts)
    print(json.dumps(result, ensure_ascii=False), flush=True)
