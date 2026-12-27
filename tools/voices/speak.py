"""Record a list of lines with the local Supertonic model. fill.mjs calls this.

usage: python -I speak.py <home> <jobs.json> <output folder> [deaf]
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
# Whisper always looks at half a minute, however short the line. Checking a
# handful of lines in one look makes the check cost less than the voice.
WINDOW = 25
GAP = .7
home, jobs, out = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_text('utf8')), Path(sys.argv[3])
tts = TTS(model_dir=home / 'model', auto_download=False, intra_op_num_threads=1, inter_op_num_threads=1)
presets = {name: tts.get_voice_style(name) for name in tts.voice_style_names}

try:
    if 'deaf' in sys.argv[4:]:
        raise ImportError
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


def whisper(wave, share):
    """Keep the shape of the mouth and swap the throat for breath."""
    n, hop = 1024, 256
    window = np.hanning(n)
    padded = np.pad(wave, n)
    breath = np.random.randn(len(padded))
    out, weight = np.zeros(len(padded)), np.zeros(len(padded))
    tilt = np.clip((np.fft.rfftfreq(n, 1 / RATE) - 120) / 900, .06, 1)
    for i in range(0, len(padded) - n, hop):
        shape = np.log(np.abs(np.fft.rfft(padded[i:i + n] * window)) + 1e-6)
        slow = np.fft.irfft(shape)
        slow[70:-69] = 0
        spectrum = np.fft.rfft(breath[i:i + n] * window)
        out[i:i + n] += np.fft.irfft(spectrum * np.exp(np.fft.rfft(slow).real) * tilt) * window
        weight[i:i + n] += window ** 2
    out = (out / np.maximum(weight, .1))[n:-n]
    return out / active(out) * share + wave / active(wave) * (1 - share)


def gasp(seconds, level, rising):
    """The air going in before a line or out after it."""
    n = int(seconds * RATE)
    air = sosfilt(butter(2, [700, 5200] if rising else [450, 3600], 'bandpass', fs=RATE, output='sos'), np.random.randn(n))
    t = np.linspace(0, 1, n)
    shape = t ** 1.4 * np.minimum(1, (1 - t) * 7) if rising else np.minimum(1, t * 9) * (1 - t) ** 1.5
    return air / np.sqrt(np.mean(air ** 2)) * shape * level


def finish(wave, job):
    if job.get('whisper'):
        wave = whisper(wave, job['whisper'])
    wave = sosfilt(butter(2, job.get('low', 70), 'highpass', fs=RATE, output='sos'), wave)
    if job.get('presence'):
        wave = band(wave, 'bandpass', [1500, 4200], job['presence'])
    if job.get('body'):
        wave = band(wave, 'lowpass', 260, job['body'])
    if job.get('air'):
        wave = band(wave, 'highpass', 5000, job['air'])
    if job.get('grit'):
        # An old or smoky throat flutters: uneven loudness at 40 to 90 Hz.
        flutter = sosfilt(butter(2, [38, 92], 'bandpass', fs=RATE, output='sos'), np.random.randn(len(wave)))
        wave = wave * np.clip(1 + job['grit'] * .55 * flutter / np.std(flutter), .2, 2.2)
    wave = trim(wave)
    if job.get('breath'):
        size = active(wave) * job['breath']
        wave = np.concatenate([gasp(.26, size, True), wave, gasp(.3, size * .8, False)])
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


def listen(takes, lang):
    """How much of each line can be made out, for several takes in one look."""
    if ear is None:
        return [None] * len(takes)
    gap = np.zeros(int(GAP * RATE))
    sound = np.concatenate([part for wave, _ in takes for part in (gap, wave)] + [gap])
    found, _ = ear.transcribe(resample_poly(sound, 160, 441).astype(np.float32), language=lang, beam_size=1, temperature=0,
                              condition_on_previous_text=False, without_timestamps=True)
    heard = ''.join(s.text for s in found)
    parts = plain if lang == 'ja' else jamo  # Whisper writes kanji its own way.
    lines = [list(parts(job['text'])) for _, job in takes]
    heard = list(parts(heard))
    said = [c for line in lines for c in line]
    hit = np.zeros(len(said))
    for block in SequenceMatcher(None, said, heard, autojunk=False).get_matching_blocks():
        hit[block.a:block.a + block.size] = 1
    scores, at = [], 0
    for line in lines:
        scores.append(float(hit[at:at + len(line)].mean()) if line else 1.)
        at += len(line)
    return scores


def take(job, attempt):
    np.random.seed((job['seed'] + attempt * 7919) % 2 ** 32)
    # Play the take back faster or slower to make a smaller or larger person,
    # and ask for the opposite pace so the line keeps its length.
    shift = 2 ** ((job.get('pitch', 0) + job.get('lift', 0)) / 12)
    pace = job.get('speed', 1.05) * job.get('pace', 1)
    text = job['text'] if len(plain(job['text'])) > 2 else job['text'].strip()
    wave, _ = tts.synthesize(text, presets_for(job), total_steps=job.get('steps', 8),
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


def doubts(wave, job):
    """Reasons to try again that need no listening."""
    found = []
    syllables = max(1, len(plain(job['text'])) * (1.35 if job['lang'] == 'ja' else 1))
    each = (len(wave) / RATE - .14 - (.5 if job.get('breath') else 0)) / syllables
    if not .07 < each < (.55 if syllables < 5 else .38):
        found.append('%.2f s a syllable' % each)
    if np.abs(wave).max() > .985:
        found.append('clipped')
    if db(active(wave)) < job['level'] - 4:
        found.append('too quiet')
    return found


def perform(job, attempt):
    """One try. A shout gets two readings and the more strained one wins."""
    readings = [take(job, attempt * 3 + i) for i in range(2 if job['delivery'] == 'shout' else 1)]
    return max(readings, key=pitch) if len(readings) > 1 else readings[0]


def clear(match, job):
    # Nobody whispers or calls out in Japanese the way a dictation model expects.
    # It also writes a short order in whichever characters it likes.
    if job['lang'] == 'ja':
        return match is None or match >= .3 or len(plain(job['text'])) < 8
    return match is None or match >= (.45 if job.get('whisper') else .7)


def write(wave, job, match, found):
    path = out / (job['id'] + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-',
                    '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', '-fflags', '+bitexact',
                    '-flags:a', '+bitexact', str(path)], input=wave.astype(np.float32).tobytes(), check=True)
    result = {'id': job['id'], 'seconds': round(len(wave) / RATE + .03, 2)}
    if match is not None:
        result['match'] = round(match, 3)
        if not clear(match, job):
            found = found + ['unclear']
    if found:
        result['warn'] = ', '.join(found)
    print(json.dumps(result, ensure_ascii=False), flush=True)


def settle(group):
    """Listen to a group, then give the doubtful ones up to three more tries."""
    for (wave, job), match in zip(group, listen(group, group[0][1]['lang'])):
        best = wave, match, doubts(wave, job)
        for attempt in range(1, 4):
            if clear(best[1], job) and not best[2]:
                break
            again = perform(job, attempt)
            rival = again, listen([(again, job)], job['lang'])[0], doubts(again, job)
            if (rival[1] or 0) - len(rival[2]) > (best[1] or 0) - len(best[2]):
                best = rival
        write(best[0], job, best[1], best[2])


group, length = [], 0
for job in jobs:
    wave = perform(job, 0)
    seconds = len(wave) / RATE + GAP
    if group and (length + seconds > WINDOW or job['lang'] != group[0][1]['lang']):
        settle(group)
        group, length = [], 0
    group.append((wave, job))
    length += seconds
if group:
    settle(group)
