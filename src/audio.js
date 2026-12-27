// Original score and sound design for 1919. All time values are AudioContext seconds.
const range = (low, high) => low + Math.random() * (high - low)
const clamp = value => Math.min(1, Math.max(0, value))
const hz = semitones => 293.665 * 2 ** (semitones / 12) // relative to D4

function gainNode(ctx, output, level = 1) {
  const gain = ctx.createGain()
  gain.gain.value = level
  gain.connect(output)
  return gain
}

function fade(node, value, speed = 0.016) {
  const param = node.gain
  const now = node.context.currentTime
  param.cancelScheduledValues(now)
  param.setTargetAtTime(value, now, speed)
}

// The compressor can still overshoot when a whole squad fires in one frame.
// Leave ordinary samples linear and ease the largest peaks toward -1.5 dBFS.
// Half gain before the curve gives its input 6 dB of headroom.
function peakGuard(ctx, output) {
  const shaper = ctx.createWaveShaper()
  shaper.curve = Float32Array.from({ length: 1025 }, (_, i) => {
    const x = (i - 512) / 256
    const excess = Math.abs(x) - 0.62
    if (excess <= 0) return x
    return Math.sign(x) * (0.62 + 0.22 * Math.tanh(excess / 0.22))
  })
  shaper.connect(output)
  return gainNode(ctx, shaper, 0.5)
}

// Reflection paths in milliseconds. The timber ceiling returns sound early.
// In the cell block the first returns give way to a longer corridor wash.
// Outside, only a couple of soft, distant reflections reach the listener.
function reflections(ctx, taps, decay, diffusion, cutoff) {
  const rate = ctx.sampleRate
  const impulse = ctx.createBuffer(2, Math.ceil(rate * decay), rate)
  const smoothing = 1 - Math.exp(-2 * Math.PI * cutoff / rate)
  const onset = Math.floor(rate * taps[1][0] / 1000)
  const falloff = Math.exp(-Math.log(1000) / (impulse.length - onset))
  // Scale the noise for a consistent reflected level across sample rates.
  const level = diffusion * Math.sqrt(3 * (1 - falloff ** 2))
  let seed = 1919
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel)
    for (const [left, right, gain] of taps) {
      data[Math.round(rate * (channel ? right : left) / 1000)] = gain
    }
    let tail = level
    let filtered = 0
    for (let i = 0; i < data.length; i++) {
      if (i >= onset) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        data[i] += (seed / 2147483648 - 1) * tail
        tail *= falloff
      }
      filtered += smoothing * (data[i] - filtered)
      data[i] = filtered
    }
  }
  return impulse
}

// Bake the short, dense part of a report once. A pressure front and turbulent
// gas reach the listener by several paths within the first few milliseconds.
// The high frequencies die first. Keep the longer outdoor returns separate.
function muzzle(ctx, samples, offset) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, Math.ceil(0.26 * rate), rate)
  const data = buffer.getChannelData(0)
  const body = 1 - Math.exp(-2 * Math.PI * 148 / rate)
  const edge = 1 - Math.exp(-2 * Math.PI * 2500 / rate)
  const rumble = 1 - Math.exp(-2 * Math.PI * 49 / rate)
  const decay = Math.exp(-1 / (rate * 0.042))
  const level = Math.sqrt(rate / 48000)
  let low = 0, high = 0, dc = 0, envelope = 1
  for (let i = 0; i < data.length; i++) {
    const air = samples[i + offset] * level
    high += edge * (air - high)
    low += body * (high - low)
    dc += rumble * (low - dc)
    const attack = Math.min(1, i / (rate * 0.0006))
    const crack = high * envelope + air * 0.41 * envelope ** 5
    data[i] = ((low - dc) * 8 + crack) * envelope * attack
    envelope *= decay
  }
  // Reverse traversal keeps each reflection a copy of the direct signal.
  const ground = Math.round(rate * 0.0058)
  const wall = Math.round(rate * 0.023)
  for (let i = data.length - 1; i >= 0; i--) {
    let x = data[i]
    if (i >= ground) x -= data[i - ground] * 0.35
    if (i >= wall) x -= data[i - wall] * 0.28
    data[i] = x / Math.sqrt(1 + x * x)
  }
  return buffer
}

// A diffuse stereo return for open ground. The contours on either side
// scatter the crack back in clusters. High frequencies decay more quickly.
function hillside(ctx, samples) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(2, Math.ceil(rate * 1.24), rate)
  const edge = 1 - Math.exp(-2 * Math.PI * 1960 / rate)
  const body = 1 - Math.exp(-2 * Math.PI * 330 / rate)
  const rumble = 1 - Math.exp(-2 * Math.PI * 83 / rate)
  const decay = Math.exp(-1 / (rate * 0.212))
  const burst = Math.exp(-1 / (rate * 0.036))
  const level = Math.sqrt(rate / 48000)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    const offset = Math.floor(rate * (1.4 + channel * 1.26))
    let low = 0, high = 0, dc = 0, tail = 1, swell = 0, next = 0
    for (let i = 0; i < data.length; i++) {
      const air = samples[offset + i]
      if (i === next) {
        next += Math.round(rate * (0.061 + 0.033 * air))
        swell += 0.61 + 0.39 * samples[offset + i + 1]
      }
      high += edge * (air - high)
      low += body * (high - low)
      dc += rumble * (low - dc)
      const envelope = (0.52 + swell) * tail * Math.min(1, i / (rate * 0.009))
      data[i] = ((low - dc) + high * 0.38 * tail) * envelope * level
      swell *= burst
      tail *= decay
    }
  }
  return buffer
}

// A spring-loaded steel catch bounces against the receiver. Short inharmonic
// resonances are shared by the bolt, slide, magazine and trigger.
function catchSound(ctx, samples, offset) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, Math.ceil(rate * 0.115), rate)
  const data = buffer.getChannelData(0)
  const bounce = Math.round(rate * 0.012)
  const decay = Math.exp(-1 / (rate * 0.0045))
  let envelope = 1, filtered = 0
  for (let i = 0; i < data.length; i++) {
    filtered += 0.45 * (samples[i + offset] - filtered)
    data[i] = filtered * envelope
    envelope *= decay
  }
  for (const [freq, amp, life] of [[356, 0.31, 0.008], [853, 0.17, 0.005],
    [1920, 0.083, 0.017], [3190, 0.066, 0.014]]) {
    let volume = amp
    const falloff = Math.exp(-1 / (rate * life))
    const step = 2 * Math.PI * freq / rate
    for (let i = 0; i < data.length; i++) {
      data[i] += Math.sin(step * i) * volume
      volume *= falloff
    }
  }
  for (let i = data.length - 1; i >= bounce; i--) data[i] -= data[i - bounce] * 0.53
  return buffer
}

// Keep the score's hall independent of the listener's surroundings.
function textures(ctx) {
  const rate = ctx.sampleRate
  const noise = ctx.createBuffer(1, rate * 4, rate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = range(-1, 1)

  const room = ctx.createBuffer(2, Math.floor(rate * 2.5), rate)
  for (let channel = 0; channel < 2; channel++) {
    const data = room.getChannelData(channel)
    let air = 0
    const scale = 1.8 / Math.sqrt(rate)
    for (let i = Math.floor(rate * 0.035); i < data.length; i++) {
      air = 0.74 * air + 0.26 * range(-1, 1)
      data[i] = air * scale * Math.exp(-3 * i / rate)
    }
    for (const delay of [0.026, 0.053, 0.084, 0.148]) {
      data[Math.floor(rate * (delay + range(0, 0.012)))] += range(0.07, 0.15)
    }
  }
  const wave = harmonics => ctx.createPeriodicWave(
    new Float32Array(harmonics.length + 1),
    new Float32Array([0, ...harmonics]),
  )
  return {
    noise, room,
    muzzle: Array.from({ length: 4 }, (_, i) => muzzle(ctx, samples, Math.floor(i * rate * 0.3))),
    hillside: hillside(ctx, samples),
    catch: catchSound(ctx, samples, rate * 2),
    house: reflections(ctx, [
      [6.7, 8.3, 0.115], [14, 11.5, 0.087], [19.4, 23, -0.065], [32, 28, 0.043],
    ], 0.45, 0.14, 3600),
    prison: reflections(ctx, [
      [12.9, 15.7, 0.14], [23, 19.2, 0.11], [33, 39.4, -0.087], [57, 49.4, 0.065],
    ], 1.38, 0.26, 5100),
    open: reflections(ctx, [[28, 35, 0.038], [73, 61, 0.021]], 0.19, 0.04, 2600),
    bow: wave([1, 0.52, 0.23, 0.33, 0.13, 0.21, 0.12, 0.06, 0.04, 0.03]),
    flute: wave([1, 0.24, 0.08, 0.043, 0.014]),
    strings: wave([1, 0.47, 0.22, 0.11, 0.052]),
  }
}

// Each chapter owns its sends, tails and scheduled voices. This also lets a
// cut to silence retire a whole soundscape, including notes still in lookahead.
class Mix {
  constructor(sound) {
    this.ctx = sound.ctx
    this.bank = sound.bank
    this.sources = new Map()
    this.lastTake = new Map()
    this.prison = sound.index === 2
    this.pistol = this.prison
    const village = sound.index === 0 || sound.index === 3 || sound.index === 7
    const space = this.prison ? this.bank.prison : this.bank.open
    this.music = this.bus(sound.music, this.bank.room, 0.85)
    this.effects = this.bus(sound.effects, space, 1, village)
    this.speech = this.bus(sound.speech, space, this.prison ? 0.57 : 0.38, village)
    this.exterior = { gate: this.effects.gate }
    if (!village) return

    // The roof is gone on the return visit. Let more of the weather through.
    this.burnt = sound.index === 3
    this.shelter = this.ctx.createBiquadFilter()
    this.shelter.type = 'highshelf'
    this.shelter.frequency.value = 1700
    this.shelter.gain.value = 0
    this.shelter.connect(this.effects.gate)
    this.exterior.gate = gainNode(this.ctx, this.shelter)
    this.setHouse(sound.index === 0 || sound.index === 7)
  }

  bus(output, impulse, wet, village = false) {
    const gate = gainNode(this.ctx, output)
    const room = this.ctx.createGain()
    // Direct sound tracks the source. Reflections arrive from both walls,
    // even when a nearby speaker or footstep is panned all the way across.
    if (impulse !== this.bank.room) {
      room.channelCount = 1
      room.channelCountMode = 'explicit'
    }
    const reflect = (buffer, level) => {
      const convolver = this.ctx.createConvolver()
      convolver.normalize = false
      convolver.buffer = buffer
      const send = gainNode(this.ctx, convolver, level)
      room.connect(send)
      convolver.connect(gate)
      return send
    }
    const main = reflect(impulse, wet)
    const house = village && reflect(this.bank.house, 0)
    return { gate, room, main, house, wet }
  }

  setHouse(inside) {
    if (!this.effects.house || this.inside === inside) return
    this.inside = inside
    for (const bus of [this.effects, this.speech]) {
      fade(bus.main, inside ? 0 : bus.wet, 0.045)
      fade(bus.house, inside ? bus.wet * (this.burnt ? 0.67 : 1) : 0, 0.045)
    }
    fade(this.exterior.gate, inside ? (this.burnt ? 0.78 : 0.52) : 1, 0.12)
    this.shelter.gain.setTargetAtTime(inside ? (this.burnt ? -4 : -10) : 0, this.ctx.currentTime, 0.1)
  }

  run(source, time, duration, offset = 0) {
    this.sources.set(source, time)
    source.onended = () => {
      this.sources.delete(source)
      source.disconnect()
    }
    source.start(time, offset)
    source.stop(time + duration)
  }

  retire(speed) {
    // A note or footfall in lookahead must never start during a crossfade.
    const now = this.ctx.currentTime
    for (const [source, start] of this.sources) {
      if (start >= now) source.stop()
    }
    fade(this.music.gate, 0, speed)
    fade(this.effects.gate, 0, 0.012)
    fade(this.speech.gate, 0, 0.007)
  }

  close() {
    for (const source of this.sources.keys()) {
      source.onended = null
      source.stop()
      source.disconnect()
    }
    this.sources.clear()
    for (const bus of [this.music, this.effects, this.speech]) {
      bus.room.disconnect()
      bus.gate.disconnect()
    }
  }
}

// A single spatial event can have several independently shaped partials.
// Reflected sound shares the direct sound's envelope.
class Voice {
  constructor(mix, bus, time, pan, level, send = 0.4) {
    this.mix = mix
    this.ctx = mix.ctx
    this.time = time
    const panner = this.ctx.createStereoPanner()
    this.pan = panner.pan
    panner.pan.value = Math.max(-1, Math.min(1, pan))
    this.input = gainNode(this.ctx, panner, level)
    panner.connect(bus.gate)
    if (send > 0 && bus.room) panner.connect(gainNode(this.ctx, bus.room, send))
  }

  sample(buffer, rate, level, delay = 0, { cutoff, offset = 0, length = buffer.duration } = {}) {
    const source = this.ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    const amp = gainNode(this.ctx, this.input, level)
    if (cutoff) {
      const air = this.ctx.createBiquadFilter()
      air.type = 'lowpass'
      air.frequency.value = Math.min(cutoff, this.ctx.sampleRate * 0.48)
      air.Q.value = -3
      source.connect(air)
      air.connect(amp)
    } else source.connect(amp)
    this.mix.run(source, this.time + delay, length / rate, offset)
  }

  envelope(start, length, level, attack) {
    const node = gainNode(this.ctx, this.input, 0)
    const amp = node.gain
    amp.setValueAtTime(0, start)
    amp.linearRampToValueAtTime(level, start + attack)
    if (attack >= length * 0.1) {
      amp.linearRampToValueAtTime(level * 0.74, start + length * 0.68)
      amp.linearRampToValueAtTime(0, start + length)
    } else {
      amp.exponentialRampToValueAtTime(level * 0.001, start + length)
    }
    return node
  }

  tone(freq, length, level, attack, end = freq, delay = 0, wave = 'sine', vibrato = 0) {
    const start = this.time + delay
    const osc = this.ctx.createOscillator()
    if (typeof wave === 'string') osc.type = wave
    else osc.setPeriodicWave(wave)
    osc.frequency.setValueAtTime(freq, start)
    if (end !== freq) {
      osc.frequency.exponentialRampToValueAtTime(end, start + Math.min(0.18, length * 0.7))
    }
    if (vibrato) {
      const lfo = this.ctx.createOscillator()
      lfo.frequency.value = range(4.3, 5.4)
      const depth = gainNode(this.ctx, osc.detune, 0)
      depth.gain.setValueAtTime(0, start)
      depth.gain.linearRampToValueAtTime(vibrato, start + length * 0.64)
      lfo.connect(depth)
      this.mix.run(lfo, start, length)
    }
    osc.connect(this.envelope(start, length, level, attack))
    this.mix.run(osc, start, length)
  }

  noise(freq, q, length, level, attack = 0.002, delay = 0, type = 'bandpass') {
    const start = this.time + delay
    const source = this.ctx.createBufferSource()
    source.buffer = this.mix.bank.noise
    source.loop = true
    const filter = this.ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = freq
    filter.Q.value = q
    source.connect(filter)
    filter.connect(this.envelope(start, length, level, attack))
    this.mix.run(source, start, length, range(0, source.buffer.duration))
    return filter.frequency
  }
}

// Four articulations: pressed silk string, two piano strings with stretched
// upper partials, a bowed reed-like line and a breathy transverse flute.
function instrument(voice, name, pitch, length) {
  const f = hz(pitch) * range(0.999, 1.001)
  const bank = voice.mix.bank
  switch (name) {
    case 'gayageum':
      voice.tone(f * 1.023, length, 0.84, 0.004, f, 0, 'sine', 11)
      voice.tone(f * 2.012, length * 0.6, 0.42, 0.002, f * 2.002)
      voice.tone(f * 3.018, length * 0.43, 0.28, 0.003)
      voice.tone(f * 5.03, length * 0.25, 0.13, 0.002)
      voice.noise(3200, 0.6, 0.058, 0.21)
      break
    case 'piano':
      voice.tone(f, length, 0.65, 0.007)
      voice.tone(f * 1.0021, length * 0.93, 0.38, 0.009)
      voice.tone(f * 2.001, length * 0.72, 0.27, 0.005)
      voice.tone(f * 3.006, length * 0.47, 0.13, 0.004)
      voice.tone(f * 4.016, length * 0.29, 0.05, 0.004)
      voice.noise(730, 0.7, 0.065, 0.29)
      break
    case 'haegeum':
      voice.tone(f * 0.959, length, 0.88, length * 0.26, f, 0, bank.bow, 32)
      voice.noise(1750, 1.25, length, 0.1, length * 0.24)
      break
    case 'daegeum':
      voice.tone(f * 0.984, length, 0.64, length * 0.2, f, 0.035, bank.flute, 13)
      voice.noise(f * 3, 1.5, length, 0.29, length * 0.19)
      voice.noise(3480, 1, length * 0.36, 0.13, length * 0.07)
      break
  }
}

// Twelve pulses per bar. Each tuple is [pulse, semitones from D, held pulses].
// The upward D-E-A call hangs for a breath before the G-E-D answer.
const family = [
  [[0, 0, 2], [2, 2, 1], [3, 7, 5], [9, 5, 2], [11, 2, 1]],
  [[0, 0, 6], [8, -3, 2], [10, 0, 2]],
  [[0, 2, 4], [5, 5, 1], [6, 7, 3], [9, 9, 2]],
  [[0, 7, 7], [9, 2, 3]],
  [[0, 0, 2], [2, 2, 1], [3, 7, 4], [7, 9, 2], [9, 12, 3]],
  [[0, 9, 3], [3, 7, 4], [9, 5, 2], [11, 2, 1]],
  [[0, 0, 4], [5, -3, 1], [6, -5, 3], [9, 2, 2]],
  [[0, 0, 8]],
]
const fragments = [
  [[0, 0, 3], [3, 2, 2]], [], [[3, 7, 5]], [],
  [[2, 5, 3], [8, 1, 3]], [], [[0, 0, 5]], [],
]

// Harmonic ground and tempo vary independently of the family line.
const chapters = [
  { bpm: 52, roots: [-12, -15, -19, -17, -12, -16, -17, -12], lead: 'piano' }, // title
  { bpm: 66, roots: [-12, -19, -10, -17, -12, -19, -17, -12], lead: 'gayageum' },
  { bpm: 72, roots: [-12, -12, -10, -17, -16, -19, -17, -17], lead: 'daegeum' },
  { bpm: 44, roots: [-12, -12, -11, -12, -17, -17, -12, -12], lead: 'haegeum' },
  { bpm: 36, roots: [-12, -12, -17, -17, -16, -16, -12, -12], lead: 'piano' },
  { bpm: 64, roots: [-12, -19, -10, -17, -12, -16, -19, -17], lead: 'daegeum' },
  { bpm: 79, roots: [-12, -16, -19, -17, -12, -19, -17, -12], lead: 'haegeum' },
  { bpm: 48, roots: [-12, -16, -17, -17, -16, -19, -17, -12], lead: 'haegeum' },
  { bpm: 56, roots: [-12, -19, -10, -17, -12, -19, -17, -12], lead: 'gayageum' },
]

function score(mix, scene, combat, tick, time) {
  const chart = chapters[scene + 1]
  const bar = Math.floor(tick / 12) % 8
  const cycle = Math.floor(tick / 96)
  const pulse = tick % 12
  const beat = 20 / chart.bpm
  const root = chart.roots[bar]
  const broken = scene === 2 || scene === 3 || scene === 6 || combat
  const memory = scene === 7
  const note = (name, pitch, length, level, pan) => {
    const voice = new Voice(mix, mix.music, time + range(0, 0.019), pan, level * range(0.9, 1.03), 1.35)
    instrument(voice, name, pitch, length)
  }

  // Let the wind through between statements. After the opening in Ashes,
  // leave the player alone with the fire. The memory plays through once.
  if ((scene === 3 || memory) && cycle > 0) return
  if (!combat && cycle % 3 === 2 && bar < 4) return

  if (pulse === 0 && scene !== 3 && !memory) {
    const length = 15 * beat
    const pad = new Voice(mix, mix.music, time, -0.08, scene === 2 ? 0.044 : 0.065, 1.1)
    pad.tone(hz(root - 12), length, 0.85, length * 0.31, hz(root - 12), 0, mix.bank.strings)
    pad.tone(hz(root) * 0.998, length, 0.32, length * 0.38)
    pad.tone(hz(root + 7) * 1.002, length, 0.25, length * 0.44)
  }

  if (combat) {
    const accent = pulse === 0 || pulse === 6 || (pulse === 9 && bar % 2)
    if (accent || pulse === 4 || pulse === 11) {
      const drum = new Voice(mix, mix.music, time, accent ? -0.12 : 0.29, accent ? 0.17 : 0.075, 0.85)
      drum.tone(accent ? 128 : 215, 0.72, 1, 0.005, accent ? 53 : 94)
      drum.tone(181, 0.47, 0.25, 0.004, 126)
      drum.noise(950, 0.66, 0.17, 0.43)
    }
    if (pulse % 3 === 0 || pulse === 8) {
      note('gayageum', root + (pulse === 8 ? 7 : 0), beat * 2.7, 0.077, 0.25)
    }
  } else if (!broken) {
    if (pulse === 0 || (pulse === 6 && bar % 2 === 0)) {
      note('piano', root + (pulse === 6 ? 7 : 0), beat * 13, 0.083, -0.3)
    }
    if ((pulse === 5 || pulse === 9) && !memory && bar !== 7) {
      note('gayageum', root + (pulse === 5 ? 7 : 12), beat * 5, 0.045, 0.37)
    }
    if (pulse === 1 && (bar === 3 || bar === 7)) {
      note(scene === 0 ? 'daegeum' : 'haegeum', bar === 3 ? 2 : -5, beat * 8, 0.048, -0.38)
    }
  }

  const line = broken ? fragments : family
  const event = line[bar].find(([onset]) => onset === pulse)
  if (!event) return
  const [, pitch, held] = event
  let lead = chart.lead
  if (!broken && !memory && (bar >= 4) !== (cycle % 2 === 1)) {
    lead = scene === 0 ? 'daegeum' : 'haegeum'
  }
  const tragic = scene !== 0 && !memory && (scene !== 1 || bar >= 4)
  const inflection = tragic && (pitch === 9 || pitch === -3) ? -1 : 0
  const sustain = lead === 'piano' || lead === 'gayageum' ? 4 : 0.45
  const level = broken ? 0.069 : pulse % 3 === 0 ? 0.108 : 0.076
  note(lead, pitch + inflection + (scene === 3 ? -12 : 0), beat * (held + sustain), level, 0.13)
}

// Direct level, playback rate and high-frequency limit at close range.
const reports = {
  shot:   [0.95, 0.97, 9800],
  pistol: [0.7, 1.55, 10400],
  enemy:  [0.68, 0.94, 6900],
  ally:   [0.58, 1.17, 7700],
  far:    [0.31, 0.81, 980],
}

function report(voice, name, gain) {
  const { mix } = voice
  const [level, pitch, color] = reports[name]
  const distant = name === 'far' ? 1 : clamp((1 - gain) / 0.76)
  const rate = pitch * range(0.94, 1.06)
  const cutoff = name === 'far' ? color : color * (1 - 0.84 * distant)
  const takes = mix.bank.muzzle
  const index = variation(mix, 'muzzle', takes.length)
  voice.sample(takes[index], rate, level, 0, { cutoff })
  voice.tone(116 * rate, 0.23 / rate, level * 0.38, 0.002, 77 * rate)

  // The crack loses definition in the distance but the rolling, lower
  // return lasts longer. Inside the prison the existing room supplies it.
  voice.noise(228 * rate, 0.79, 0.63 / rate, level * 0.79, 0.009, 0.014)
  if (mix.inside || mix.prison) return
  const pan = voice.pan.value * 0.37 + range(-0.22, 0.22)
  const returnPath = new Voice(mix, mix.effects, voice.time, pan, gain * level, 0)
  const speed = range(0.85, 1.08) * Math.sqrt(rate) * (1 - 0.21 * distant)
  returnPath.sample(mix.bank.hillside, speed, 0.56 + 0.13 * distant, range(0.029, 0.069), { cutoff: cutoff * 0.59 })
}

function bolt(voice, delay, rate, level) {
  voice.sample(voice.mix.bank.catch, rate * range(0.94, 1.05), level, delay)
}

function cycleBolt(voice, openBolt) {
  const lift = range(0.147, 0.183)
  const lock = range(0.397, 0.433)
  bolt(voice, lift, 1.09, 0.24)
  voice.noise(1370, 1.23, 0.12, 0.14, 0.023, lift + 0.01)
  bolt(voice, lift + range(0.058, 0.083), 0.85, 0.34)
  if (openBolt) return
  voice.noise(860, 1.47, 0.13, 0.15, 0.05, lock - 0.09)
  bolt(voice, lock, 0.76, range(0.34, 0.43))
  bolt(voice, lock + range(0.028, 0.051), 1.08, 0.2)
}

function reload(voice, openBolt) {
  // The catch seats just before the end of the 1.18 s or 1.85 s animation.
  const { mix } = voice
  mix.reload = voice.input
  const speed = mix.pistol ? 1.21 : 0.89
  const close = mix.pistol ? 1.04 : 1.69
  if (!openBolt) {
    bolt(voice, 0, speed, 0.29)
    voice.noise(1250, 1.1, 0.19, 0.19, 0.05, 0.035)
    bolt(voice, 0.14, speed * 0.83, 0.37)
  }
  take(voice, 'cloth', 0.17, range(1, 1.23), 0.19)
  bolt(voice, 0.51, 1.42, 0.21)
  bolt(voice, 0.59, speed, 0.35)
  if (!mix.pistol) {
    voice.noise(760, 0.84, 0.25, 0.18, 0.086, 0.68)
    bolt(voice, 0.87, 1.32, 0.21)
    bolt(voice, 0.94, 0.82, 0.39)
    take(voice, 'cloth', 0.12, 1.22, 1.04)
  }
  bolt(voice, close - 0.24, speed * 1.15, 0.24)
  voice.noise(1770 * speed, 1.36, 0.21, 0.22, 0.087, close - 0.22)
  bolt(voice, close - 0.048, speed * 1.12, 0.22)
  bolt(voice, close, speed * 0.82, 0.56)
  voice.noise(257 * speed, 0.88, 0.17, 0.78, 0.003, close)
}

function latch(voice, delay, pitch, level) {
  voice.noise(3250, 0.68, 0.086, level * 0.64, 0.002, delay)
  voice.tone(pitch, 0.068, level * 0.4, 0.001, pitch * 0.72, delay)
  voice.tone(pitch * 4.13, 0.13, level * 0.21, 0.001, pitch * 4.12, delay + 0.006)
}

// One locally decoded mono reel. [offset in seconds, padded take length, takes]
// Each take has its own attack and release. The last three are field recordings
// from which we cut overlapping, independently paced windows, never a loop.
const reel = {
  wood: [0, 0.5, 6],
  step: [3, 0.5, 6],
  stone: [6, 0.5, 6],
  cloth: [9, 0.75, 4],
  mud: [12, 0.5, 1],
  grit: [12.5, 1, 1],
  leaves: [13.5, 0.5, 2],
  ceramic: [14.5, 1.25, 3],
  bark: [18.25, 0.5, 4],
  bird: [20.25, 2.25, 8],
  rain: [38.25, 20],
  river: [58.25, 20],
  fire: [78.25, 20],
}

function variation(mix, name, count) {
  const last = mix.lastTake.get(name)
  const index = last === undefined ? Math.floor(Math.random() * count)
    : (last + 1 + Math.floor(Math.random() * (count - 1))) % count
  mix.lastTake.set(name, index)
  return index
}

function take(voice, name, level, rate, delay = 0, cutoff) {
  const { mix } = voice
  if (!mix.bank.foley) return false
  const [start, length, count] = reel[name]
  const offset = start + length * variation(mix, name, count)
  voice.sample(mix.bank.foley, rate, level, delay, { cutoff, length, offset })
  return true
}

function foot(voice, surface, player) {
  const { mix, time } = voice
  const stride = time - (mix.lastStride ?? -1)
  const pace = player && stride < 0.65 ? clamp((0.47 - stride) / 0.21) : 0.43
  const rate = player ? range(0.81, 0.94) + pace * 0.095 : range(0.88, 1.03)
  const weight = player ? range(0.26, 0.34) * (0.83 + pace * 0.32) : range(0.37, 0.49)
  const stone = surface === 'stone'
  const cutoff = player && surface === 'step' ? range(2150, 3890) : 0
  if (!take(voice, surface, stone && player ? weight * 0.57 : weight, rate, 0, cutoff)) {
    // Feedback remains immediate on a cold start or failed download.
    voice.noise(195, 0.83, 0.24, 0.52, 0.005)
    voice.noise(surface === 'step' ? 1730 : 990, 0.69, 0.14, 0.135, 0.004, 0.042)
    if (surface === 'wood') voice.tone(216 * rate, 0.23, 0.067, 0.003)
  }
  if (!player) return
  mix.lastStride = time
  mix.rightFoot = !mix.rightFoot
  voice.pan.value = mix.rightFoot ? 0.12 : -0.12
  // Lead the recorded scuff with the weight of the heel. A runner pushes
  // off harder while a slow step lets the surface itself come through.
  if (stone) {
    take(voice, 'wood', weight * 0.88, rate * 1.43, 0, 1790)
  } else {
    const heel = surface === 'wood' ? 141 : 128
    voice.noise(heel * rate, 0.79, 0.22, 0.53 + pace * 0.68, 0.006, 0.019)
  }
  // Clothing follows the weight transfer. Distant residents keep their own
  // stereo position and never trigger the listener's clothes or stride.
  if (Math.random() < 0.33 + pace * 0.48) {
    take(voice, 'cloth', range(0.041, 0.079), rate * range(1, 1.28), range(0.035, 0.1))
  }
  if (surface !== 'step') return
  if (Math.random() < player.rain * 0.72) {
    take(voice, 'mud', range(0.09, 0.16), range(0.75, 1.1), range(0.04, 0.1))
  } else if (player.district === 'grove' && Math.random() < 0.52) {
    take(voice, 'leaves', 0.11, range(0.79, 1.23), range(0.02, 0.095))
  }
}

function earth(voice, digging) {
  const speed = range(0.81, 1.08)
  voice.noise(206 * speed, 0.74, 0.34, 0.54, 0.009)
  voice.noise(570 * speed, 1.12, 0.4, 0.23, 0.075, 0.052)
  if (!take(voice, 'grit', digging ? 0.31 : 0.36, speed, 0.054)) {
    voice.noise(1900, 1.13, 0.41, 0.15, 0.085, 0.11)
  }
  if (digging) {
    take(voice, 'step', 0.28, speed * 0.75, 0.34)
    voice.noise(310, 0.55, 0.51, 0.32, 0.022, 0.41)
  }
}

function crowd(voice, duration) {
  // Overlapping bands with independent swells suggest a plaza full of people.
  voice.noise(345, 1.34, duration, 0.53, duration * 0.36)
  voice.noise(710, 1.76, duration, 0.39, duration * 0.29)
  voice.noise(1480, 2.8, duration, 0.23, duration * 0.24)
  for (let i = 0; i < 4; i++) {
    voice.noise(range(380, 1040), 5.3, duration * 0.35, 0.59, duration * 0.076, duration * i * 0.21)
  }
}

function effect(mix, name, time, pan, gain, listener, openBolt, metres = 0) {
  // The player's own muzzle stays centred. Propagation uses actual range
  // even when two nearby shooters have the same clamped volume.
  if (name === 'shot' || name === 'pistol') {
    pan = 0
    mix.pistol = name === 'pistol'
  }
  // A successful quick reload or a swap supersedes the queued closing stroke.
  if (mix.reload && (name === 'ready' || name === 'switch' || name === 'reload')) {
    fade(mix.reload, 0, 0.005)
    mix.reload = null
  }
  if (name === 'enemy' || name === 'ally' || name.startsWith('impact') ||
      name === 'nearMiss' || name === 'hit' || name === 'resolve' || name === 'fall') {
    time += metres / 343
  }
  const dry = name === 'click' || name === 'breath' || name === 'hurt' || name === 'nearMiss'
  const voice = new Voice(mix, mix.effects, time, pan, gain, dry ? 0 : 0.87)
  const pitch = range(0.91, 1.12)
  switch (name) {
    case 'chalk':
      voice.noise(840 * pitch, 1.2, 0.065, 0.19)
      voice.noise(2040 * pitch, 1.6, 0.205, 0.14, 0.04)
      voice.noise(4170 * pitch, 2.8, 0.1, 0.075, 0.024, range(0.07, 0.14))
      voice.noise(1520 * pitch, 9, 0.12, 0.19, 0.021, 0.073)
      break
    case 'cluck':
      for (const delay of [0, range(0.13, 0.26), range(0.38, 0.62)]) {
        const f = range(460, 650) * pitch
        const length = range(0.07, 0.15)
        voice.tone(f, length, 0.113, 0.009, f * 0.49, delay, mix.bank.flute)
        voice.noise(f * 2.3, 2.1, length, 0.32, 0.008, delay)
        if (Math.random() < 0.34) break
      }
      break
    case 'bark':
      if (take(voice, 'bark', 0.85, pitch)) {
        if (Math.random() < 0.53) take(voice, 'bark', 0.69, pitch * 0.96, range(0.37, 0.61))
        break
      }
      for(const delay of [0,.35]){
        voice.noise(414,2,.21,.56,.018,delay)
        voice.tone(301*pitch,.19,.23,.019,148*pitch,delay)
        voice.tone(604*pitch,.14,.113,.016,287*pitch,delay)
      }
      break
    case 'hoe':
      earth(voice, false)
      break
    case 'ceramic':
      if (take(voice, name, 0.29, pitch)) {
        voice.tone(1460 * pitch, 0.24, 0.042, 0.002, 1460 * pitch, 0.056)
        break
      }
      voice.tone(960*pitch,.22,.07,.003)
      voice.tone(2650*pitch,.31,.05,.003)
      voice.tone(1350*pitch,.17,.048,.004,1350*pitch,.21)
      break
    case 'shot':
    case 'pistol':
    case 'enemy':
    case 'ally':
    case 'far':
      report(voice, name, gain)
      if (name === 'shot') cycleBolt(voice, openBolt)
      if (name === 'pistol') {
        bolt(voice, 0.039, 1.19, 0.29)
        bolt(voice, 0.074, 1.37, 0.22)
      }
      break
    case 'dry':
      bolt(voice, 0, 1.25, 0.36)
      bolt(voice, 0.027, 0.92, 0.16)
      break
    case 'reload':
      reload(voice, openBolt)
      break
    case 'paper':
      voice.noise(1760*pitch,.86,.24,.18,.028)
      voice.noise(4100*pitch,.68,.15,.22,.044,.14)
      voice.tone(493.88,.52,.09,.012,493.88,.25)
      voice.tone(739.99,.62,.07,.015,739.99,.39)
      break
    case 'switch':
      mix.pistol = mix.prison || !mix.pistol
      take(voice, 'cloth', 0.2, range(1.11, 1.33))
      voice.noise(440, 0.61, 0.33, 0.21, 0.132)
      bolt(voice, 0.12, 0.79, 0.13)
      bolt(voice, 0.33, mix.pistol ? 1.19 : 0.83, 0.33)
      bolt(voice, 0.37, 1.1, 0.16)
      break
    case 'impact-canvas':
      voice.noise(1970 * pitch, 0.59, 0.095, 0.28, 0.001)
      voice.noise(297 * pitch, 1.1, 0.17, 0.66, 0.004)
      take(voice, 'cloth', 0.19, range(1.29, 1.58))
      break
    case 'impact-wood':
      voice.noise(2530 * pitch, 0.75, 0.089, 0.26, 0.001)
      voice.noise(310 * pitch, 1.4, 0.17, 1.34, 0.002)
      voice.tone(564 * pitch, 0.104, 0.091, 0.001)
      voice.noise(1250 * pitch, 0.77, 0.19, 0.21, 0.004, range(0.019, 0.049))
      take(voice, 'wood', 0.22, range(1.27, 1.73), 0.009)
      break
    case 'impact-water':
      voice.noise(325 * pitch, 1.1, 0.12, 0.91, 0.002)
      voice.noise(3180 * pitch, 0.68, 0.18, 0.5, 0.003)
      for (let i = 0; i < 4; i++) {
        voice.noise(range(1260, 4020), 2.4, 0.043, 0.12, 0.003, range(0.08, 0.25))
      }
      break
    case 'impact-soil':
      voice.noise(261 * pitch, 0.57, 0.23, 0.82, 0.003)
      voice.noise(980 * pitch, 0.62, 0.14, 0.34, 0.002)
      if (!take(voice, 'grit', 0.19, range(1.33, 1.86), 0.021)) {
        voice.noise(1640 * pitch, 0.62, 0.22, 0.19, 0.013, 0.048)
      }
      break
    case 'impact-glass':
      voice.noise(4740 * pitch, 0.62, 0.09, 0.35, 0.001)
      for (const hz of [2850, 3910, 4620, 6170]) {
        voice.tone(hz * pitch, 0.18, 0.034, 0.001)
        voice.noise(hz, 3.1, 0.08, 0.09, 0.002, range(0.6, 0.82))
      }
      break
    case 'impact-metal':
      bolt(voice, 0, 0.82, 0.4)
      voice.tone(652 * pitch, 0.21, 0.096, 0.001)
      voice.tone(1420 * pitch, 0.39, 0.062, 0.002, 1400 * pitch)
      voice.tone(2490 * pitch, 0.16, 0.037, 0.002)
      voice.noise(934 * pitch, 1.36, 0.23, 0.46, 0.003, 0.009)
      break
    case 'impact-stone':
    case 'impact':
      voice.noise(2040 * pitch, 0.47, 0.18, 0.43)
      voice.noise(470 * pitch, 0.91, 0.19, 0.69, 0.002)
      for (const delay of [0.038, 0.1, 0.175]) {
        voice.noise(range(1460, 3950), 1.62, 0.123, 0.21 - delay * 0.63, 0.002, delay * pitch)
      }
      break
    case 'nearMiss': {
      // Keep the snap on the side of the passing round, ahead of the report.
      voice.pan.setValueAtTime(pan * 0.62, time)
      voice.pan.linearRampToValueAtTime(pan, time + 0.023)
      voice.pan.linearRampToValueAtTime(pan * 0.46, time + 0.13)
      voice.noise(3970 * pitch, 0.68, 0.036, 0.44, 0.001)
      voice.noise(1320 * pitch, 0.46, 0.138, 0.35, 0.005, 0.004)
      voice.noise(610 * pitch, 0.88, 0.21, 0.42, 0.012, 0.021)
      const rush = voice.noise(2450 * pitch, 4.3, 0.136, 0.52, 0.021)
      rush.setValueAtTime(2450 * pitch, time)
      rush.exponentialRampToValueAtTime(565 * pitch, time + 0.09)
      break
    }
    case 'ready':
      bolt(voice, 0, 0.86, 0.43)
      bolt(voice, 0.069, 1.3, 0.37)
      voice.noise(337, 1.1, 0.17, 0.76, 0.002, 0.068)
      break
    case 'resolve':
      voice.noise(1810 * pitch, 0.87, 0.123, 0.37, 0.002, 0.049)
      voice.tone(117 * pitch, 0.26, 0.32, 0.004, 58, 0.047)
      break
    case 'hit':
      voice.tone(191 * pitch, 0.16, 0.27, 0.002, 113)
      voice.noise(510 * pitch, 0.47, 0.19, 0.72)
      voice.noise(1410 * pitch, 0.59, 0.143, 0.41, 0.003, 0.026)
      break
    case 'hurt':
      voice.noise(285, 0.3, 0.58, 0.68)
      voice.tone(118 * pitch, 0.43, 0.32, 0.009, 48)
      voice.tone(77 * pitch, 0.36, 0.21, 0.012, 49, range(0.19, 0.245))
      voice.tone(2690 * pitch, 1.1, 0.012, 0.042, 2630 * pitch)
      take(voice, 'cloth', 0.19, 1.24 * pitch)
      break
    case 'grasp':
      take(voice, 'cloth', 0.27, 1.12 * pitch)
      break
    case 'soil':
      // Ashes uses this cue for burial. Elsewhere it follows a half-second slide.
      if (listener?.index === 3) earth(voice, true)
      else {
        voice.noise(215, 0.69, 0.47, 0.71, 0.019)
        voice.noise(740 * pitch, 0.74, 0.44, 0.21, 0.094, 0.036)
        take(voice, 'cloth', 0.19, 1.24)
        if (mix.prison) take(voice, 'stone', 0.22, 0.81, 0.035)
        else take(voice, 'grit', 0.21, 1.58, 0.035)
      }
      break
    case 'step':
    case 'wood':
    case 'stone':
      foot(voice, name, pan === 0 && gain === 1 ? listener : null)
      break
    case 'blast':
      voice.noise(1650 * pitch, 0.61, 0.35, 0.54)
      voice.tone(115 * pitch, 0.83, 0.48, 0.006, 42)
      voice.noise(193 * pitch, 0.48, 2.45, 1.35, 0.018)
      voice.noise(495, 0.62, 1.91, 0.54, 0.031, 0.12)
      voice.noise(135, 0.58, 2.61, 0.7, 0.12, 0.4)
      for (let i = 0; i < 6; i++) {
        voice.noise(range(680, 3250), 1.2, 0.19, range(0.12, 0.24), 0.002, range(0.21, 1.24))
      }
      break
    case 'crowd':
      crowd(voice, 3.7)
      break
    case 'knock':
      voice.noise(950,1.6,.059,.32,.003)
      voice.tone(357*pitch,.19,.22,.003,303)
      voice.tone(1145*pitch,.47,.064,.002,1142)
      voice.tone(1760*pitch,.32,.038,.002)
      break
    case 'tap':
      // Knuckles on a plastered wall, heard with the ear against it.
      voice.noise(720 * pitch, 1.5, 0.05, 0.34, 0.002)
      voice.tone(196 * pitch, 0.13, 0.3, 0.002, 151)
      voice.tone(402 * pitch, 0.07, 0.1, 0.002, 371)
      break
    case 'brush':
      voice.noise(2350 * pitch, 1.4, 0.34, 0.1, 0.05)
      voice.noise(4600 * pitch, 2.2, 0.26, 0.05, 0.08, 0.03)
      break
    case 'slosh':
      voice.noise(540 * pitch, 0.9, 0.34, 0.24, 0.09)
      voice.noise(1450 * pitch, 1.3, 0.24, 0.13, 0.06, 0.07)
      voice.noise(range(2100, 3300), 2.6, 0.07, 0.07, 0.004, range(0.14, 0.32))
      break
    case 'door':
      latch(voice, 0, 315, 0.38)
      voice.tone(285 * pitch, 0.57, 0.063, 0.14, 391, 0.063, mix.bank.bow, 63)
      voice.noise(610, 1.45, 0.51, 0.154, 0.136, 0.078)
      voice.noise(227, 0.53, 0.68, 0.54, 0.009, 0.637)
      voice.tone(120, 0.44, 0.24, 0.006, 71, 0.644)
      break
    case 'beckon':
      take(voice, 'cloth', 0.28, 1.15)
      break
    case 'patrol':
      for(let i=0;i<5;i++){
        take(voice,'step',.6,i%2?.93:.82,i*.23)
        voice.noise(680,1.3,.12,.2,.008,.035+i*.23)
      }
      break
    case 'signal':
      for(const delay of [0,.26]){
        voice.tone(2400*pitch,.17,.16,.01,2340*pitch,delay,'sine',31)
        voice.noise(2800,2,.17,.09,.01,delay)
      }
      break
    case 'namil':
    case 'namilShort':
    case 'namilCall':
      // Two short, one long, through the teeth. Two alone mean stay away.
      for(const [at,seconds,from,to] of [[0,.13,1480,1600],[.25,.13,1480,1600],[.52,.85,1620,1330]].slice(name==='namilCall'?2:0,name==='namilShort'?2:3)){
        voice.tone(from,seconds,.2,.02,to,at,'sine',9)
        voice.noise(from,9,seconds*.8,.03,.02,at)
      }
      break
    case 'whistle':
      // Sustain the falling note past the initial volley.
      voice.noise(1860, 2.1, 0.43, 0.15, 0.051)
      voice.tone(1350 * pitch, 0.18, 0.21, 0.024, 1930 * pitch)
      voice.tone(2010 * pitch, 0.34, 0.22, 0.041, 1590 * pitch, 0.16, 'sine', 19)
      break
    case 'bell':
      for (const [ratio, amp, seconds] of [[1, 0.13, 6.7], [1.006, 0.08, 6], [2.02, 0.08, 4.8],
        [2.61, 0.048, 3.7], [3.93, 0.027, 2.7], [5.42, 0.02, 1.6]]) {
        voice.tone(196 * ratio, seconds, amp, 0.009)
      }
      voice.noise(655, 0.79, 0.28, 0.33)
      break
    case 'breath':
      voice.noise(1510 * pitch, 1.1, 0.62, 0.126, 0.25)
      voice.noise(880 * pitch, 1.44, 0.89, 0.18, 0.238, 0.73)
      voice.noise(417, 1, 0.86, 0.18, 0.14, 0.78)
      break
    case 'click':
      voice.tone(790, 0.081, 0.066, 0.002, 495)
      voice.noise(3310, 0.9, 0.055, 0.095)
      break
    case 'fall':
      voice.noise(520, 0.65, 0.43, 0.21, 0.17)
      voice.noise(264, 0.51, 0.79, 0.82, 0.012, 0.23)
      voice.tone(120, 0.43, 0.28, 0.009, 42, 0.24)
      voice.noise(1460, 0.6, 0.52, 0.149, 0.077, 0.32)
      break
  }
}

// Five-second windows at a 2.5 second hop give equal-power crossfades.
const fieldEnvelope = Float32Array.from({ length: 65 }, (_, i) => Math.sin(Math.PI * i / 64))

// Overlap the two halves of each recording. Starting in opposite halves
// keeps a moving detail from echoing a fraction of a second behind itself.
function fieldSound(voice, name, time, side) {
  const { mix, ctx } = voice
  if (!mix.bank.foley) return false
  const [offset, length] = reel[name]
  const rate = range(0.88, 1.07)
  const duration = 5
  const half = length / 2
  const start = offset + (side > 0 ? half : 0) + range(0.35, half - duration * rate - 0.38)
  const source = ctx.createBufferSource()
  source.buffer = mix.bank.foley
  source.playbackRate.value = rate
  const windowGain = gainNode(ctx, voice.input, 0)
  windowGain.gain.setValueCurveAtTime(fieldEnvelope, time, duration)
  source.connect(windowGain)
  mix.run(source, time, duration, start)
  return true
}

function river(mix, location, pulse, time) {
  if (!location.river || pulse % 5) return
  if (!mix.current) mix.current = new Voice(mix, mix.exterior, time, 0, 0)
  const water = mix.current
  if (!fieldSound(water, 'river', time, pulse % 10 ? 1 : -1)) {
    water.time = time
    water.noise(590, 0.66, 5.13, 0.91, 1.65)
    water.noise(2290, 0.72, 4.85, 0.31, 1.79)
  }
}

function birdsong(mix, time) {
  const pan = range(-0.83, 0.83)
  const bird = new Voice(mix, mix.exterior, time, pan, range(0.075, 0.138))
  if (!take(bird, 'bird', 1, range(0.86, 1.11))) {
    const base = range(1780, 2680)
    bird.tone(base, 0.125, 0.16, 0.024, base * 1.42)
    bird.tone(base * 1.31, 0.175, 0.11, 0.032, base * 0.86, 0.17)
  } else if (Math.random() < 0.32) {
    const reply = new Voice(mix, mix.exterior, time + range(1.6, 2.8), -pan, 0.059)
    take(reply, 'bird', 1, range(0.89, 1.13))
  }
}

function ambience(mix, scene, combat, pulse, time, location) {
  const layer = (level, pan = range(-0.88, 0.88)) => new Voice(mix, mix.effects, time, pan, level)
  const air = (level, pan = range(-0.88, 0.88)) => new Voice(mix, mix.exterior, time, pan, level)
  const outside = scene !== 2
  const burning = scene === 3 || scene === 6 || (scene === 4 && !combat)
  const wet = outside ? location.rain : 1
  const morning = scene === 0 || scene === 7
  const grove = location.district === 'grove'
  const side = pulse % 10 ? 1 : -1

  if (pulse % 5 === 0) {
    const wind = air(outside ? range(0.075, 0.143) : 0.062, side * range(0.42, 0.69))
    wind.pan.linearRampToValueAtTime(-side * 0.18, time + 6)
    wind.noise(range(143, 243), 0.89, range(6, 7.5), outside && wet ? 1.04 - 0.36 * wet : 1.04, range(2, 3.2))
    wind.noise(outside ? range(435, 966) : 335, 1.46, 5.64, 0.35, 1.93)
    if (outside && !burning) {
      wind.noise(range(2160, 3890), 0.77, 5.9, grove ? 0.141 : 0.085, 2.2)
      if (grove || location.district === 'farm') {
        take(wind, 'leaves', range(0.32, 0.52), range(0.48, 0.8), range(1.5, 3.8))
      }
    }
  }

  if (wet && pulse % 5 === 0) {
    const rain = air(outside ? 0.235 * wet : 0.034, -side * range(0.31, 0.46))
    if (!outside || !fieldSound(rain, 'rain', time, -side)) {
      rain.noise(outside ? 3420 : 910, 0.54, 5.86, outside ? 0.36 : 0.63, 1.86)
      rain.noise(540, 0.73, 5.65, 0.69, 2.3)
    }
  }
  if (wet && Math.random() < (outside ? 0.56 * wet : 0.16)) {
    const drop = outside ? air(range(0.017, 0.044)) : layer(0.049)
    const delay = range(0, 0.42)
    const freq = range(715, 1620)
    drop.noise(freq * 2.45, 0.9, 0.072, 0.78, 0.001, delay)
    drop.tone(freq, 0.084, outside ? 0.17 : 0.34, 0.002, freq * 1.41, delay + 0.003)
  }
  if (scene === 2 && !combat) {
    // A guard passes each cell. Leave a gap before the next latch opens.
    const step=pulse%31
    const direction=Math.floor(pulse/31)%2 ? -1 : 1
    if(step>=4 && step<=11){
      const pan=direction*(step-7.5)*.23
      const level=.36-.26*Math.abs(pan)
      effect(mix,'stone',time+range(0,.07),pan,level)
      if(step%2===0){
        const keys=layer(level,pan)
        for(const hz of [1680,2490,3140]) keys.tone(hz,.23,.043,.004,hz*.98,range(.09,.17))
      }
    }
    if(step===15) effect(mix,'door',time,direction*.77,.39)
    if(step===20) effect(mix,'breath',time,-direction*.72,.34)
  }
  if ((scene===3 || scene===6) && !combat && pulse%23===5){
    const pan=range(.42,.92)*(pulse%2?1:-1)
    const beam=layer(.32,pan)
    beam.tone(176,2.6,.093,.54,132,0,mix.bank.bow,41)
    beam.noise(450,.72,2.41,.39,1.25)
    beam.noise(1520,1.55,.18,.69,.003,1.94)
    beam.tone(98,.81,.29,.011,39,1.97)
    for(let i=0;i<6;i++) beam.noise(range(630,3900),1.2,.16,.16,.005,range(2.1,3.2))
    effect(mix,'breath',time+3.7,-pan,.35)
  }

  if (!combat && (morning || scene === 4 || (grove && !burning)) && wet < 0.42 &&
      time >= (mix.nextBird ?? 0) && pulse > 0) {
    birdsong(mix, time + range(0, 0.33))
    mix.nextBird = time + (grove ? range(5, 10) : range(8, 17))
  }

  const campfire = scene === 4 && ['story', 'camp'].includes(location.district)
  if (burning && (scene !== 4 || campfire) && pulse % 5 === 0) {
    const fire = air(campfire ? 0.095 : 0.185, campfire ? 0.32 : side * range(0.34, 0.8))
    fire.noise(153, 0.6, 5.3, 0.76, 1.88)
    if (!fieldSound(fire, 'fire', time, side)) {
      fire.noise(1170, 0.4, 4.97, 0.37, 1.55)
      for (let i = 0; i < 5; i++) {
        fire.noise(range(870, 5200), 0.73, range(0.025, 0.132), range(0.12, 0.5), 0.001, range(0, 2.5))
      }
    }
  }
  river(mix, location, pulse, time)
  if (!combat && scene!==3 && scene!==6) {
    if (location.district==='market' && pulse%5===0) crowd(air(.076),4.7)
    if (location.district==='temple' && pulse%37===1) effect(mix,'bell',time,.14,.33)
    if (!location.line && !location.nearby && time >= (mix.nextWork ?? 0) && pulse > 3) {
      const district = location.district
      const kitchen = district === 'market' || district === 'village'
      if (kitchen || district === 'farm') {
        const pan = range(0.42, 0.81) * (Math.random() < 0.5 ? 1 : -1)
        effect(mix, kitchen ? 'ceramic' : 'hoe', time + range(0, 0.4), pan, range(0.15, 0.26))
        mix.nextWork = time + range(9, 21)
      }
    }
  }
  if (scene === 1 && location.district==='story' && pulse % 4 === 0) {
    const intensity = 0.16 + Math.min(0.32, pulse / 160)
    crowd(air(intensity, pulse % 8 ? -0.65 : 0.65), range(4.4, 5.7))
  }
  if ((combat && scene >= 4) || scene === 5) {
    if (Math.random() < (combat ? 0.31 : 0.054)) {
      const pan = range(-1, 1)
      effect(mix, 'far', time, pan, range(0.4, 0.79))
      if (Math.random() < 0.41) effect(mix, 'far', time + range(0.14, 0.46), pan, 0.36)
    }
    if (combat && pulse % 16 === 9) effect(mix, 'blast', time, range(-1, 1), 0.29)
  }
}

// Measure the loudest 50 ms once per take. Long silences in some recordings
// shouldn't trigger extra ducking, nor should the mix pump between syllables.
function quietness(buffer) {
  const samples = buffer.getChannelData(0)
  const block = Math.round(buffer.sampleRate * 0.05)
  let peak = 0
  for (let start = 0; start < samples.length; start += block) {
    let energy = 0
    const end = Math.min(samples.length, start + block)
    for (let i = start; i < end; i += 4) energy += samples[i] ** 2
    peak = Math.max(peak, energy * 4 / block)
  }
  return clamp((-17 - 10 * Math.log10(peak)) / 14)
}

export class Sound {
  constructor() {
    this.index = -1
    this.battle = false
    this.paused = false
    this.blurred = false
    this.levels = [1, 1, 1]
    this.onBlur = () => {
      this.blurred = true
      this.sync()
    }
    this.onFocus = () => {
      this.blurred = false
      this.sync()
    }
    this.onVisibility = () => this.sync()
  }

  start() {
    if (!this.ctx) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext
      if (!Context) return
      try {
        this.ctx = new Context({ latencyHint: 'interactive' })
      } catch {
        return // A later gesture can retry if the device is unavailable.
      }
      const ctx = this.ctx
      this.bank = textures(ctx)
      const bank = this.bank
      fetch('/sound/foley.mp3')
        .then(response => response.arrayBuffer())
        .then(bytes => ctx.decodeAudioData(bytes))
        .then(buffer => { bank.foley = buffer })
        .catch(() => console.warn('Using synthesized ambience'))
      const voices = this.voices = {}
      for (const name of ['sobs','cry','call','panic']) {
        fetch('/sound/' + name + '.mp3')
          .then(response => response.arrayBuffer())
          .then(bytes => ctx.decodeAudioData(bytes))
          .then(buffer => { voices[name] = buffer })
          .catch(() => console.warn('Voice unavailable', name))
      }
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -10
      limiter.knee.value = 9
      limiter.ratio.value = 12
      limiter.attack.value = 0.002
      limiter.release.value = 0.18
      this.master = gainNode(ctx, ctx.destination, 0)
      limiter.connect(peakGuard(ctx, this.master))
      // Leave the direct voice alone. Make room in the competing sounds,
      // particularly where rain and sustained notes cover speech detail.
      this.presence = ctx.createBiquadFilter()
      this.presence.type = 'peaking'
      this.presence.frequency.value = 1500
      this.presence.Q.value = 0.62
      this.presence.gain.value = 0
      this.presence.connect(limiter)
      this.music = gainNode(ctx, this.presence, this.levels[1])
      this.effects = gainNode(ctx, this.presence, this.levels[2])
      this.speech = gainNode(ctx, limiter, this.dialogueLevel ?? 1)
      this.voiceCache = new Map()
      window.addEventListener('blur', this.onBlur)
      window.addEventListener('focus', this.onFocus)
      document.addEventListener('visibilitychange', this.onVisibility)
      this.enter()
    }
    this.sync()
    // Menu gestures may happen while the game clock and line are frozen.
    if (!this.stopped && this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
  }

  scene(index) {
    if (!Number.isInteger(index) || index < -1 || index > 8) return
    this.district=null
    this.river=0
    this.rain=0
    this.stopNeighbor()
    this.stopLine()
    // Restart Checkpoint also enters the same chapter. Reuse its decoded
    // takes, but retire scheduled events and reflections from the last run.
    if (this.index === index && (index === -1 || index >= 7)) return
    if (this.index !== index) this.voiceCache?.clear()
    this.index = index
    this.battle = false
    if (this.ctx) this.enter()
  }

  enter() {
    clearTimeout(this.release)
    this.previous?.close()
    if (this.stopped || !this.levels[0]) {
      this.mix?.close()
      this.mix = null
    }
    this.previous = this.mix
    if (this.previous) {
      const old = this.previous
      const speed = this.index === 8 ? 0.027 : 0.09
      old.retire(speed)
      this.release = setTimeout(() => {
        old.close()
        this.previous = null
      }, speed * 7000)
    }
    this.mix = this.index === 8 ? null : new Mix(this)
    this.tick = 0
    this.weather = 0
    this.nextNote = this.ctx.currentTime + 0.06
    this.nextAir = this.ctx.currentTime + 0.01
    this.sync()
  }

  combat(active) {
    this.battle = Boolean(active)
  }

  balance(speed) {
    const talk = this.dialogueLevel === 0 ? null : this.line || this.nearby
    const quiet = talk?.quiet ?? 0
    const amount = talk ? (this.line ? 1 : talk.proximity) : 0
    const music = 1 - amount * (0.44 + quiet * 0.33)
    const effects = 1 - amount * (0.34 + quiet * 0.41)
    fade(this.music, this.levels[1] * music, speed ?? (talk ? 0.07 : 0.24))
    fade(this.effects, this.levels[2] * effects, speed ?? (talk ? 0.028 : 0.2))
    fade(this.presence, -amount * (2.8 + quiet * 3.7), talk ? 0.023 : 0.22)
  }

  cacheLine(id) {
    if (!this.ctx || id === undefined) return
    if (!this.voiceCache.has(id)) {
      const ctx = this.ctx
      const audio = fetch('/voices/' + id + '.mp3?v=4')
        .then(response => response.arrayBuffer())
        .then(data => ctx.decodeAudioData(data))
        .catch(() => {
          if (this.voiceCache.get(id) === audio) this.voiceCache.delete(id)
          return null
        })
      this.voiceCache.set(id,audio)
    }
    return this.voiceCache.get(id)
  }

  stopLine() {
    this.lineId = undefined
    this.pendingLine = null
    if (!this.line) return
    const {source, level} = this.line
    fade(level, 0, .009)
    source.stop(this.ctx.currentTime + .05)
    this.line = null
    this.balance()
  }

  stopNeighbor() {
    this.pendingNeighbor = null
    if (!this.nearby) return
    fade(this.nearby.level, 0, 0.012)
    this.nearby.source.stop(this.ctx.currentTime + 0.065)
    this.nearby = null
    this.balance()
  }

  startTake(buffer, pan, gain, offset = 0, duration = buffer.duration) {
    const ctx = this.ctx
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = pan
    stereo.connect(this.mix.speech.gate)
    const level = gainNode(ctx, stereo, gain)
    source.connect(level)
    level.connect(this.mix.speech.room)
    const take = {source, level, stereo, quiet: quietness(buffer), start: ctx.currentTime - offset}
    source.onended = () => {
      source.disconnect()
      level.disconnect()
      stereo.disconnect()
      if (this.line === take) this.line = null
      else if (this.nearby === take) this.nearby = null
      else return
      this.balance()
    }
    source.start(0, offset, duration)
    return take
  }

  async neighbor(id, actor, pan, gain) {
    if (!this.mix || this.stopped || this.line || this.pendingLine) return
    this.stopNeighbor()
    const request = {actor, time: this.ctx.currentTime}
    this.pendingNeighbor = request
    const buffer = await this.cacheLine(id)
    if (this.pendingNeighbor !== request) return
    this.pendingNeighbor = null
    if (!buffer || this.stopped || this.ctx.currentTime - request.time > 1.5) return
    // Street recordings include up to 750 ms of padding on either end.
    // Keep the breaths, but time both the reply and the jaw to the audible take.
    const samples = buffer.getChannelData(0)
    const rate = buffer.sampleRate
    let first = 0, last = samples.length
    while (first < last && Math.abs(samples[first]) < 0.002) first++
    if (first === last) return
    while (last > first && Math.abs(samples[last - 1]) < 0.002) last--
    const offset = Math.max(0, first / rate - 0.1)
    const duration = Math.min(buffer.duration, last / rate + 0.12) - offset
    this.nearby = this.startTake(buffer, pan, gain, offset, duration)
    this.nearby.actor = actor
    this.nearby.proximity = 0.63 * clamp(gain * 4)
    this.balance()
    return duration
  }

  async speak(id, pan = 0, gain = 1) {
    if (this.lineId === id) return
    this.stopLine()
    if (!this.mix || this.stopped || id === undefined) return
    this.stopNeighbor()
    this.lineId = id
    // A checkpoint restart can request the same cached promise twice.
    const request = {id, pan, gain}
    this.pendingLine = request
    const buffer = await this.cacheLine(id)
    if (request !== this.pendingLine) return
    // Only the subtitle clock can expire the current request. The audio
    // clock keeps advancing while the first frame compiles its shaders.
    if (!buffer) {
      this.stopLine()
      return
    }
    request.buffer = buffer
    if (!this.stopped) this.startLine()
  }

  startLine() {
    const {buffer, pan, gain} = this.pendingLine
    this.pendingLine = null
    this.line = this.startTake(buffer, pan, gain)
    this.balance()
  }

  followSpeaker(pan,gain,line=this.line) {
    if(!line) return
    const now=this.ctx.currentTime
    line.stereo.pan.setTargetAtTime(pan,now,.1)
    line.level.gain.setTargetAtTime(gain,now,.18)
  }

  articulation(line=this.line) {
    if (!line) return 0
    const {source, start} = line
    const samples = source.buffer.getChannelData(0)
    const rate=source.buffer.sampleRate
    const offset = Math.max(0,Math.floor((this.ctx.currentTime-start)*rate))
    const end=Math.min(samples.length,offset+Math.round(.03*rate))
    let energy = 0
    for (let i=offset; i<end; i+=4) energy+=samples[i]**2
    const rms=Math.sqrt(energy/Math.max(1,(end-offset)/4))
    return Math.tanh(7*Math.max(0,rms-.006))
  }

  pause(active) {
    this.paused = Boolean(active)
    this.sync()
  }

  volume(master, music, effects, dialogue = 1) {
    const wasAudible = this.levels[0] > 0
    this.dialogueLevel = clamp(dialogue)
    this.levels = [master, music, effects].map(clamp)
    if (!this.ctx) return
    if (!this.stopped) fade(this.master, this.levels[0])
    this.balance(0.016)
    fade(this.speech, this.dialogueLevel)
    if (wasAudible && !this.levels[0]) {
      // Gameplay continues while muted. Do not unfreeze obsolete cues later.
      this.stopLine()
      this.stopNeighbor()
      this.enter()
    } else this.sync()
  }

  sync() {
    if (!this.ctx) return
    const silent = this.paused || this.blurred || document.hidden || this.levels[0] === 0
    if (this.stopped !== silent) {
      this.stopped = silent
      clearTimeout(this.suspend)
      fade(this.master, silent ? 0 : this.levels[0], 0.007)
      if (silent) {
        this.stopNeighbor()
        clearTimeout(this.release)
        this.previous?.close()
        this.previous = null
        this.suspend = setTimeout(() => this.ctx.suspend().catch(() => {}), 55)
      } else {
        this.ctx.resume().catch(() => {})
        if (this.pendingLine?.buffer) this.startLine()
      }
    }
    if (silent || !this.mix) {
      clearInterval(this.timer)
      this.timer = null
    } else if (!this.timer) {
      this.pump()
      this.timer = setInterval(() => this.pump(), 65)
    }
  }

  pump() {
    const now = this.ctx.currentTime
    // Keep both overlapping windows on the same bearing throughout a turn.
    const water = this.mix.current
    if (water && (water.distance !== this.river || water.bearing !== this.riverPan)) {
      water.distance = this.river
      water.bearing = this.riverPan
      fade(water.input, 0.26 * this.river, 0.24)
      water.pan.setTargetAtTime((this.riverPan ?? 0) * 0.7, now, 0.085)
    }
    // Never queue a backlog of missed hits after a slow level load.
    this.nextNote = Math.max(this.nextNote, now)
    this.nextAir = Math.max(this.nextAir, now)
    while (this.nextNote < now + 0.27) {
      if (this.levels[1]) score(this.mix, this.index, this.battle, this.tick, this.nextNote)
      this.tick++
      this.nextNote += 20 / chapters[this.index + 1].bpm
    }
    if (this.nextAir < now + 0.27) {
      if (this.levels[2]) ambience(this.mix, this.index, this.battle, this.weather, this.nextAir, this)
      this.weather++
      this.nextAir += 0.5
    }
  }

  house(inside) {
    this.mix?.setHouse(inside)
  }

  play(name, pan = 0, gain = 1, openBolt = false, metres = 0, flight = 0) {
    if (!this.mix || this.stopped || gain <= 0 || !this.levels[2]) return
    if (this.voices[name]) {
      const onset = this.ctx.currentTime + flight + metres / 343
      const source = this.ctx.createBufferSource()
      source.buffer = this.voices[name]
      const voice = new Voice(this.mix, this.mix.effects, onset, pan, gain * .62, .8)
      source.connect(voice.input)
      this.mix.run(source, onset, source.buffer.duration)
      return
    }
    // Reserve room for player feedback, even under a dense volley.
    const background = name === 'enemy' || name === 'ally' || name.startsWith('impact')
    if (name !== 'whistle' && name !== 'signal' && !name.startsWith('namil') && this.mix.sources.size > (background ? 90 : 155)) return
    effect(this.mix, name, this.ctx.currentTime + flight, pan, Math.min(gain, 3), this, openBolt, metres)
  }

  dispose() {
    this.stopLine()
    this.stopNeighbor()
    if (!this.ctx) return
    window.removeEventListener('blur', this.onBlur)
    window.removeEventListener('focus', this.onFocus)
    document.removeEventListener('visibilitychange', this.onVisibility)
    clearInterval(this.timer)
    clearTimeout(this.release)
    clearTimeout(this.suspend)
    this.mix?.close()
    this.previous?.close()
    this.voiceCache.clear()
    this.ctx.close().catch(() => {})
    this.mix = this.previous = this.bank = this.ctx = null
    this.music = this.effects = this.master = this.presence = this.speech = null
    this.voices = null
    this.timer = this.stopped = undefined
    this.blurred = false
  }
}
