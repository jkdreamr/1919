"""Cries of pain in the voices of cast.json. cries.mjs calls this.

usage: python -I cry.py <home> <jobs.json> <output folder>
Prints one JSON object per finished take.

The speech model says "aaargh" as politely as anything else. Asked to scream it
bleats. So it only lends each person's mouth and throat. The effort, the cracks
in the voice, the breath and the way it stops are made here, and a loud scream
borrows the lungs of a real one from public/sound. Every take is tried many
times and the tagger, if it is installed, throws out what it hears as talk.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d, uniform_filter1d
from scipy.signal import butter, resample_poly, sosfilt, sosfiltfilt
from supertonic import TTS

RATE = 44100
HOP = 220
SIZE = 2048
FREQ = np.fft.rfftfreq(SIZE, 1 / RATE)
home, jobs, out = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_text('utf8')), Path(sys.argv[3])
sounds = Path(__file__).resolve().parents[2] / 'public/sound'
tts = TTS(model_dir=home / 'model', auto_download=False, intra_op_num_threads=1, inter_op_num_threads=1)
presets = {name: tts.get_voice_style(name) for name in tts.voice_style_names}


def voice(mix):
    total = sum(mix.values())
    return type(presets['M1'])(*[
        sum(getattr(presets[name], part) * (share / total) for name, share in mix.items()).astype(np.float32)
        for part in ('ttl', 'dp')
    ])


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def loudness(wave, seconds=.02):
    n = max(1, int(seconds * RATE))
    return np.sqrt(uniform_filter1d(wave ** 2, n) + 1e-12)


def sounding(wave, floor=.05):
    loud = np.where(loudness(wave) > loudness(wave).max() * floor)[0]
    return wave[loud[0]:loud[-1] + 1]


def frames(wave):
    padded = np.pad(wave, SIZE // 2)
    count = max(1, (len(padded) - SIZE) // HOP + 1)
    window = np.hanning(SIZE)
    return np.abs(np.fft.rfft(np.stack([padded[i * HOP:i * HOP + SIZE] for i in range(count)]) * window)) + 1e-7


def throat(wave, width=190):
    """The shape of the mouth over time, with the harmonics smoothed away."""
    return gaussian_filter1d(np.log(frames(wave)), width / FREQ[1], axis=1, mode='nearest')


def wander(n, fast, rng):
    """Slow random drift between about -1 and 1. A voice in pain never holds still."""
    knots = rng.standard_normal(int(n / RATE * fast) + 4)
    line = np.interp(np.linspace(0, len(knots) - 1.001, n), np.arange(len(knots)), knots)
    return uniform_filter1d(line, max(1, int(RATE / fast / 2)))


def curve(points, n):
    x, y = zip(*points)
    line = np.interp(np.linspace(0, 1, n), x, y)
    return uniform_filter1d(line, max(1, n // 30), mode='nearest')


def sieve(noise, shape):
    """Push noise through a mouth that changes over time."""
    padded = np.pad(noise, SIZE // 2)
    window = np.hanning(SIZE)
    result, weight = np.zeros(len(padded) + SIZE), np.zeros(len(padded) + SIZE)
    for i in range((len(padded) - SIZE) // HOP + 1):
        spectrum = np.fft.rfft(padded[i * HOP:i * HOP + SIZE] * window) * shape[min(i, len(shape) - 1)]
        result[i * HOP:i * HOP + SIZE] += np.fft.irfft(spectrum) * window
        weight[i * HOP:i * HOP + SIZE] += window ** 2
    return (result / np.maximum(weight, .1))[SIZE // 2:SIZE // 2 + len(noise)]


def air(seconds, low, high, rng):
    n = int(seconds * RATE)
    return sosfilt(butter(2, [low, high], 'bandpass', fs=RATE, output='sos'), rng.standard_normal(n))


mouths = {}


def reading(job, text, seed):
    np.random.seed(seed % 2 ** 32)
    wave, _ = tts.synthesize(text, voice(job['mix']), total_steps=8, speed=.95, lang=job['lang'], silence_duration=.05)
    return sounding(np.asarray(wave).squeeze().astype(np.float64))


def mouth(job):
    """How this person sounds with their mouth wide open. The loudest half of a shout is where it is."""
    key = json.dumps([job['mix'], job['lang']], sort_keys=True)
    if key not in mouths:
        shape = throat(reading(job, job['open mouth'], 1919), 330)
        mouths[key] = np.sort(shape, axis=0)[len(shape) // 2:].mean(axis=0)
    return mouths[key]


def varispeed(wave, bend, rng, speed=1, tremble=.05):
    """Bend the pitch along a curve, in octaves, with a tremble on top."""
    rate = speed * 2 ** (curve(bend, len(wave)) + wander(len(wave), 6, rng) * tremble)
    at = np.cumsum(rate)
    return np.interp(np.arange(0, at[-1]), at, wave)


def strained(wave, rough, rng):
    """Cords that close too hard: the loudness shakes at 30 to 90 Hz."""
    shake = sosfiltfilt(butter(2, [30, 90], 'bandpass', fs=RATE, output='sos'), rng.standard_normal(len(wave)))
    return wave * np.clip(1 + rough * .5 * shake / shake.std() * np.clip(wander(len(wave), 8, rng) + .7, 0, 1.4), .15, 2.4)


def stretch(wave, times):
    """Longer at the same pitch. Smooth enough for a groan, where nothing repeats."""
    size, hop = 1764, 441
    n = int(len(wave) * times)
    padded, result, weight = np.pad(wave, size * 2), np.zeros(n + size * 2), np.zeros(n + size * 2)
    window, last = np.hanning(size), None
    for at in range(0, n, hop):
        start = size * 2 + int(at / times) - size // 2
        if last is not None:
            # Slide until the new grain lines up with where the old one was going.
            follow = padded[last + hop:last + hop + size]
            around = padded[max(0, start - 330):start + 330 + size]
            start = max(0, start - 330) + int(np.argmax(np.correlate(around, follow, 'valid')))
        start = min(start, len(padded) - size)
        result[at:at + size] += padded[start:start + size] * window
        weight[at:at + size] += window
        last = start if start + hop + size < len(padded) else None
    return (result / np.maximum(weight, .1))[size // 2:size // 2 + n]


def breathless(wave, share, rng):
    """Some of the voice turns to air, more of it toward the end."""
    n = len(wave)
    hiss = sieve(rng.standard_normal(n), np.exp(throat(wave, 260)) * np.clip(FREQ / 1500, .1, 1.4))
    wet = share * np.linspace(.35, 1, n)
    return wave * (1 - wet) + hiss / hiss.std() * wave.std() * wet


def performed(job, bend, rough, share, rng, seed):
    """The person's own groan, taken from the model and pushed further."""
    wave = reading(job, job['texts'][int(rng.uniform(0, len(job['texts'])))], seed)
    wave = varispeed(wave, bend, rng, 2 ** (job.get('pitch', 0) / 12))
    return breathless(strained(wave, rough, rng), share, rng)


def borrowed(job, source, speed, bend, rng):
    """A real scream, moved into somebody else's mouth."""
    wave = sounding(load(sounds / (source + '.mp3')), .02)
    wave = varispeed(wave, bend, rng, speed)
    mine = mouth(job)
    theirs = throat(wave, 330)
    theirs = theirs[np.argsort(-theirs.max(axis=1))[:len(theirs) // 2]].mean(axis=0)
    size = 2 ** (job.get('pitch', 0) / 12)
    mine = np.interp(FREQ / (size ** .6 * job['open']), FREQ, mine)
    change = np.clip((mine - mine.max()) - (theirs - theirs.max()), -2.2, 1.6) * .6
    change = np.where(FREQ > 9000, np.minimum(change, 0), change)
    return sieve(wave, np.exp(change)[None])


def cut(wave, at, rng):
    """The voice stops in the middle, and what air is left goes out."""
    i = min(len(wave) - 1, int(at * RATE))
    fall = int(.028 * RATE)
    wave = wave[:i + fall].copy()
    wave[i:] *= np.linspace(1, 0, len(wave) - i) ** 2
    size = loudness(wave).max()
    rest = air(rng.uniform(.22, .42), 380, 2600, rng)
    t = np.linspace(0, 1, len(rest))
    rattle = 1 + .8 * np.sin(2 * np.pi * np.cumsum(rng.uniform(26, 38) * (1 - .5 * t)) / RATE)
    rest = rest / rest.std() * np.minimum(1, t * 14) * (1 - t) ** 1.7 * rattle * size * .16
    return np.concatenate([wave, np.zeros(int(.03 * RATE)), rest])


def finish(wave, job):
    wave = sosfiltfilt(butter(2, 95, 'highpass', fs=RATE, output='sos'), wave)
    drive = job['drive']
    wave = wave / loudness(wave, .05).max() * drive
    wave = np.tanh(wave + .15 * wave ** 2) - np.tanh(.15 * np.mean(wave ** 2))
    wave = wave - wave.mean()
    wave = sounding(wave, .012)
    n = min(300, len(wave) // 8)
    wave[:n] *= np.linspace(0, 1, n)
    wave[-4 * n:] *= np.linspace(1, 0, 4 * n)
    return wave * min(.8 / np.abs(wave).max(), 10 ** (job['level'] / 20) / loudness(wave, .12).max())


def perform(job, seed):
    """One try at one kind of cry, with everything about it drawn again."""
    rng = np.random.default_rng(seed)
    u = rng.uniform
    kind = job['kind']
    # A woman's scream played slower is a man's, and the other way round.
    lungs, lift = list(job['lungs'].items())[int(u(0, len(job['lungs'])))]
    if kind == 'breath':
        wave = performed(job, [(0, .1), (1, -.2)], .2, u(.35, .9), rng, seed)
        wave = stretch(wave, max(1, u(.34, .5) * RATE / len(wave)))
        return finish(wave, {**job, 'drive': 1})
    if kind == 'scream':
        wave = borrowed(job, lungs, u(.86, 1.12) * lift, [(0, u(-.15, .05)), (.25, u(0, .16)), (1, u(-.45, -.05))], rng)
        if job.get('ends') == 'broken':
            wave = cut(wave, u(.42, .8) * len(wave) / RATE, rng)
        return finish(wave, {**job, 'drive': u(1, 2.4)})
    # The rest is lower and shorter. Half the tries are his own voice and the
    # other half the same lungs again with less behind them.
    if seed % 2:
        bend = {'hit': [(0, u(0, .25)), (1, u(-.2, 0))], 'groan': [(0, u(0, .2)), (.3, u(0, .25)), (1, u(-.55, -.25))],
                'moan': [(0, u(-.1, .1)), (.4, u(0, .2)), (.7, u(-.1, .1)), (1, -.25)]}[kind]
        wave = performed(job, bend, u(.1, .8), {'hit': u(0, .25), 'groan': u(.1, .45), 'moan': u(.15, .5)}[kind], rng, seed)
        if kind != 'hit':
            wave = stretch(wave, max(1, u(.85, 1.5) * RATE / len(wave)))
    elif kind == 'hit':
        wave = borrowed(job, lungs, u(.62, .95) * lift, [(0, u(-.1, .1)), (1, u(-.5, -.1))], rng)
        wave = cut(wave, u(.16, .32), rng)
    else:
        wave = borrowed(job, lungs, u(.5, .68) * lift, [(0, u(-.2, 0)), (.2, u(0, .15)), (1, u(-.7, -.3))], rng)
        wave = breathless(wave[:int(RATE * u(1, 1.7))], u(.2, .5), rng)
    return finish(wave, {**job, 'drive': u(.7, 1.6)})


# ---- A second opinion ------------------------------------------------------------

try:
    import kaldi_native_fbank
    import onnxruntime
    options = onnxruntime.SessionOptions()
    options.intra_op_num_threads = 1
    tagger = onnxruntime.InferenceSession(str(home / 'tagger/onnx/model_quantized.onnx'), options, providers=['CPUExecutionProvider'])
    labels = {name: int(i) for i, name in json.loads((home / 'tagger/config.json').read_text())['id2label'].items()}
except Exception:
    tagger = None

pain = {
    'scream': {'Screaming': 1.6, 'Yell': 1, 'Groan': .7, 'Wail, moan': .7, 'Grunt': .3},
    'hit': {'Grunt': 1, 'Groan': .8, 'Gasp': .5, 'Yell': .4, 'Screaming': .4},
    'groan': {'Groan': 1.2, 'Grunt': .7, 'Wail, moan': .8, 'Sigh': .2, 'Screaming': .4},
    'breath': {'Gasp': 1, 'Sigh': .8, 'Breathing': .8, 'Pant': .8, 'Grunt': .3, 'Groan': .3},
    'moan': {'Groan': 1.2, 'Wail, moan': 1, 'Whimper': .8, 'Crying, sobbing': .5, 'Sigh': .2, 'Grunt': .4},
}
spans = {'breath': (.25, .8), 'hit': (.2, .65), 'scream': (.6, 1.65), 'groan': (.7, 1.8), 'moan': (.7, 1.8)}
wrong = ['Speech', 'Bleat', 'Sheep', 'Goat', 'Quack', 'Duck', 'Singing', 'Fart', 'Oink', 'Burping, eructation', 'Moo', 'Cattle, bovinae',
         'Crow', 'Caw', 'Animal', 'Speech synthesizer', 'Bark', 'Roar', 'Snoring', 'Toot', 'Honk']


def judge(wave, kind):
    """How much this sounds like somebody hurt, less how much like anything else."""
    if tagger is None:
        return 0, {}
    w = resample_poly(wave, 160, 441)
    w = np.concatenate([np.zeros(1600), w / np.abs(w).max() * .5, np.zeros(1600)])
    want = kaldi_native_fbank.FbankOptions()
    want.frame_opts.dither, want.frame_opts.samp_freq, want.frame_opts.window_type = 0, 16000, 'hanning'
    want.mel_opts.num_bins, want.htk_compat, want.use_energy = 128, True, False
    bank = kaldi_native_fbank.OnlineFbank(want)
    bank.accept_waveform(16000, (w - w.mean()).tolist())
    bank.input_finished()
    found = np.stack([bank.get_frame(i) for i in range(bank.num_frames_ready)])[:1024]
    page = np.zeros((1024, 128), np.float32)
    page[:len(found)] = found
    page = (page + 4.2677393) / (2 * 4.5689974)
    odds = 1 / (1 + np.exp(-tagger.run(None, {tagger.get_inputs()[0].name: page[None].astype(np.float32)})[0][0]))
    best = sorted(((float(odds[i]), name) for name, i in labels.items()), reverse=True)[:3]
    good = sum(share * odds[labels[name]] for name, share in pain[kind].items())
    bad = sum(odds[labels[name]] for name in wrong if name in labels)
    low, high = spans[kind]
    bad += .5 * (not low <= len(wave) / RATE <= high)
    return float(good - bad), {name: round(p, 2) for p, name in best}


def write(wave, name):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-ar', '24000',
                    '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact',
                    str(out / (name + '.mp3'))], input=wave.astype(np.float32).tobytes(), check=True)


if __name__ == '__main__':
    for job in jobs:
        tries = []
        for i in range(job['tries']):
            wave = perform(job, job['seed'] * 101 + i)
            # A real scream needs no second opinion, only a sensible length.
            low, high = spans[job['kind']]
            score, heard = (float(low <= len(wave) / RATE <= high), {}) if job['kind'] == 'scream' else judge(wave, job['kind'])
            tries.append((score, wave, heard))
            # Good enough. Listening costs more than singing.
            if tagger is None or max(tries, key=lambda entry: entry[0])[0] > job['enough']:
                break
        tries.sort(key=lambda entry: -entry[0])
        score, wave, heard = tries[0]
        write(wave, job['id'])
        print(json.dumps({'id': job['id'], 'seconds': round(len(wave) / RATE + .03, 2), 'score': round(score, 2), 'heard': heard,
                          'tried': [round(entry[0], 2) for entry in tries]}, ensure_ascii=False), flush=True)
