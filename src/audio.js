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

// Past fifty metres or so the crack is gone and what arrives is a soft double
// thud: the muzzle, then the same thud off the ground. Baking it leaves one
// source per distant rifle however many of them there are.
function thud(ctx, samples, offset) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, Math.ceil(0.72 * rate), rate)
  const data = buffer.getChannelData(0)
  const slow = 1 - Math.exp(-2 * Math.PI * 210 / rate)
  const quick = 1 - Math.exp(-2 * Math.PI * 900 / rate)
  const rumble = 1 - Math.exp(-2 * Math.PI * 46 / rate)
  const level = Math.sqrt(rate / 48000)
  let low = 0, mid = 0, dc = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / rate
    mid += quick * (samples[i + offset] * level - mid)
    low += slow * (mid - low)
    dc += rumble * (low - dc)
    const body = Math.min(1, t / 0.005) * Math.exp(-t / 0.075)
    const roll = Math.min(1, Math.max(0, t - 0.03) / 0.06) * Math.exp(-t / 0.19)
    data[i] = (low - dc) * (7.4 * body + 2.1 * roll) + mid * 0.85 * body * body
  }
  const ground = Math.round(rate * 0.034)
  for (let i = data.length - 1; i >= ground; i--) data[i] += data[i - ground] * 0.42
  return buffer
}

// Two ridges and the far side of the valley hand the shot back, each return
// later, duller and more smeared than the one before.
function valley(ctx) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(2, Math.ceil(rate * 2.7), rate)
  let seed = 1920
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1)
  for (const [left, right, gain, smear, cutoff] of [
    [0.31, 0.368, 0.17, 0.05, 1500], [0.652, 0.585, 0.12, 0.085, 1050],
    [1.07, 1.16, 0.075, 0.13, 720], [1.72, 1.6, 0.04, 0.2, 480],
  ]) {
    const edge = 1 - Math.exp(-2 * Math.PI * cutoff / rate)
    const falloff = Math.exp(-1 / (rate * smear))
    const level = gain * Math.sqrt((1 - falloff ** 2) * 3 / edge * 2)
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel)
      let tail = 1, filtered = 0
      for (let i = Math.round(rate * (channel ? right : left)); i < data.length && tail > 0.001; i++) {
        const onset = Math.min(1, (1 - tail) * 9)
        filtered += edge * (random() - filtered)
        data[i] += filtered * tail * onset * level
        tail *= falloff
      }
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
    thud: Array.from({ length: 3 }, (_, i) => thud(ctx, samples, Math.floor((1.7 + i * 0.6) * rate))),
    hillside: hillside(ctx, samples),
    valley: valley(ctx),
    catch: catchSound(ctx, samples, rate * 2),
    house: reflections(ctx, [
      [6.7, 8.3, 0.115], [14, 11.5, 0.087], [19.4, 23, -0.065], [32, 28, 0.043],
    ], 0.45, 0.14, 3600),
    prison: reflections(ctx, [
      [12.9, 15.7, 0.14], [23, 19.2, 0.11], [33, 39.4, -0.087], [57, 49.4, 0.065],
    ], 1.38, 0.26, 5100),
    open: reflections(ctx, [[28, 35, 0.038], [73, 61, 0.021]], 0.19, 0.04, 2600),
    // Mud walls on several sides. A slap, then nothing much.
    yard: reflections(ctx, [
      [17, 23, 0.2], [34, 29, 0.15], [51, 58, -0.09], [83, 74, 0.06],
    ], 0.42, 0.12, 3900),
    bow: wave([1, 0.52, 0.23, 0.33, 0.13, 0.21, 0.12, 0.06, 0.04, 0.03]),
    flute: wave([1, 0.24, 0.08, 0.043, 0.014]),
    strings: wave([1, 0.47, 0.22, 0.11, 0.052]),
  }
}

// Each chapter owns its sends, tails and scheduled voices. This also lets a
// cut to silence retire a whole soundscape, including notes still in lookahead.
class Mix {
  constructor(sound) {
    this.sound = sound
    this.ctx = sound.ctx
    this.bank = sound.bank
    this.sources = new Map()
    this.lastTake = new Map()
    this.loops = new Map()
    this.voices = 0
    this.prison = sound.index === 2
    this.pistol = this.prison
    const village = sound.index === 0 || sound.index === 3 || sound.index === 7
    const space = this.prison ? this.bank.prison : this.bank.open
    this.music = this.bus(sound.music, this.bank.room, 0.85)
    this.effects = this.bus(sound.effects, space, 1, village)
    this.speech = this.bus(sound.speech, space, this.prison ? 0.57 : 0.38, village)
    // Pain shares the air with the gunfire but isn't pushed down by it.
    this.cries = { gate: gainNode(this.ctx, sound.cries), room: this.effects.room }
    this.exterior = { gate: this.effects.gate }
    if (!this.prison) {
      // Hills all round in Manchuria. Only low ones around the village.
      const convolver = this.ctx.createConvolver()
      convolver.normalize = false
      convolver.buffer = this.bank.valley
      this.hills = this.ctx.createGain()
      this.hills.channelCount = 1
      this.hills.channelCountMode = 'explicit'
      this.hills.connect(convolver)
      this.range = sound.index === 5 ? 1 : sound.index === 4 || sound.index === 6 ? 0.72 : 0.38
      this.echo = gainNode(this.ctx, this.effects.gate, this.range)
      convolver.connect(this.echo)
    }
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
    const yard = impulse === this.bank.open && output === this.sound.effects && reflect(this.bank.yard, 0)
    return { gate, room, main, house, yard, wet }
  }

  // Walls close by answer at once and keep the hills out.
  enclose(amount) {
    if (this.shut === amount || !this.hills) return
    this.shut = amount
    const near = clamp((amount - 0.2) / 0.6)
    if (this.effects.yard) fade(this.effects.yard, this.inside ? 0 : near, 0.2)
    fade(this.echo, this.range * (1 - 0.75 * near) * (this.inside ? 0.3 : 1), 0.2)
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

  run(source, time, duration, offset = 0, voice) {
    this.sources.set(source, time)
    if (voice) voice.live++
    source.onended = () => {
      this.sources.delete(source)
      source.disconnect()
      if (voice && !--voice.live) voice.release()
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
    fade(this.cries.gate, 0, 0.007)
  }

  close() {
    for (const source of this.sources.keys()) {
      source.onended = null
      source.stop()
      source.disconnect()
    }
    this.sources.clear()
    this.loops.clear()
    this.hills?.disconnect()
    for (const bus of [this.music, this.effects, this.speech]) {
      bus.room.disconnect()
      bus.gate.disconnect()
    }
    this.cries.gate.disconnect()
  }
}

// A single spatial event can have several independently shaped partials.
// Reflected sound shares the direct sound's envelope.
//
// where = {front, behind, walker}. A loudness difference alone can't say whether
// something is ahead or behind, so the back of the head takes the edge off,
// a wall takes off more, and anything worth finding also reaches the far ear
// a fraction of a millisecond late.
class Voice {
  constructor(mix, bus, time, pan, level, send = 0.4, where) {
    this.mix = mix
    this.ctx = mix.ctx
    this.time = time
    this.live = 0
    this.outputs = []
    const panner = this.ctx.createStereoPanner()
    this.pan = panner.pan
    // Nothing outdoors reaches one ear alone.
    panner.pan.value = Math.max(-1, Math.min(1, pan)) * (where ? 0.88 : 1)
    let output = panner
    if (where?.locate && Math.abs(pan) > 0.05) {
      const split = this.ctx.createChannelSplitter(2)
      const join = this.ctx.createChannelMerger(2)
      panner.connect(split)
      for (const ear of [0, 1]) {
        const late = ear ? -pan : pan
        const delay = this.ctx.createDelay(0.002)
        delay.delayTime.value = Math.max(0, late) * 0.00066
        split.connect(delay, ear)
        delay.connect(join, 0, ear)
      }
      output = join
    }
    let input = panner
    const back = Math.max(0, -(where?.front ?? 1))
    if (where?.behind || back > 0.15) {
      const shadow = this.ctx.createBiquadFilter()
      shadow.type = 'lowpass'
      shadow.frequency.value = where.behind ? 1500 - 500 * back : 11000 - 6500 * back
      shadow.Q.value = -3
      shadow.connect(panner)
      input = shadow
      if (where.behind) level *= 0.8
    }
    this.input = gainNode(this.ctx, input, level)
    this.send(output, bus.gate)
    if (send > 0 && bus.room) {
      const wet = gainNode(this.ctx, bus.room, send)
      this.send(output, wet)
      this.outputs.push(wet)
    }
    this.output = output
    mix.voices++
  }

  send(node, target) {
    node.connect(target)
    if (!this.outputs.includes(node)) this.outputs.push(node)
  }

  // Take the whole branch off the bus once its last partial has rung out.
  release() {
    if (!this.outputs.length || this.keep) return
    for (const node of this.outputs) node.disconnect()
    this.outputs.length = 0
    this.mix.voices--
  }

  // Let the hills hear it too.
  echo(level) {
    if (!this.mix.hills || level < 0.02) return
    const send = gainNode(this.ctx, this.mix.hills, level)
    this.output.connect(send)
    this.outputs.push(send)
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
    this.mix.run(source, this.time + delay, length / rate, offset, this)
  }

  envelope(start, length, level, attack) {
    // Nothing fades to an exact zero along a curve, and a crack too far away to
    // hear is asked for with no level at all.
    level = Math.max(level, 1e-4)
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
      this.mix.run(lfo, start, length, 0, this)
    }
    osc.connect(this.envelope(start, length, level, attack))
    this.mix.run(osc, start, length, 0, this)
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
    this.mix.run(source, start, length, range(0, source.buffer.duration), this)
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
  const { hour } = mix.sound
  const note = (name, pitch, length, level, pan) => {
    const voice = new Voice(mix, mix.music, time + range(0, 0.019), pan, level * range(0.9, 1.03), 1.35)
    instrument(voice, name, pitch, length)
  }

  // Let the wind through between statements. After the opening in Ashes,
  // leave the player alone with the fire. The memory plays through once.
  if ((scene === 3 || memory) && cycle > 0) return
  // The last shot is followed by nothing at all.
  if (mix.sound.hush > 0.2) return
  if (hour && !combat) {
    // An empty camp and a night in the fields: one low string, then one plucked
    // note left to ring. At dawn nobody says anything, and neither does this.
    if (hour === 'dawn' || cycle % 2) return
    if (pulse === 0 && bar % 4 === 0) {
      const pad = new Voice(mix, mix.music, time, -0.1, 0.05, 1.2)
      pad.tone(hz(root - 12), 40 * beat, 0.8, 13 * beat, hz(root - 12), 0, mix.bank.strings)
      pad.tone(hz(root + 7) * 1.002, 34 * beat, 0.16, 15 * beat)
    }
    if (pulse === 6 && bar % 2) note('gayageum', root + (bar % 4 === 1 ? 12 : 7), beat * 12, 0.055, 0.3)
    return
  }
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
  gun:    [0.6, 0.86, 6200],
}

// Air eats the top of a report first. By a hundred metres only the thud of the
// muzzle is left, and the crack has long since gone past on its own.
function report(voice, name, gain, metres) {
  const { mix } = voice
  const [level, pitch, color] = reports[name]
  const far = name === 'far' ? 1 : clamp((metres - 12) / 75)
  const rate = pitch * range(0.94, 1.06)
  const cutoff = Math.max(700, color * Math.exp(-metres / 46))
  const outside = !mix.inside && !mix.prison
  const takes = mix.bank.muzzle
  if (far < 0.9) {
    voice.sample(takes[variation(mix, 'muzzle', takes.length)], rate, level * (1 - far * 0.6), 0, { cutoff })
  }
  if (far > 0.12) {
    const thuds = mix.bank.thud
    voice.sample(thuds[variation(mix, 'thud', thuds.length)], rate, level * Math.min(1, 0.35 + far))
  }
  if (far < 0.35) {
    voice.tone(116 * rate, 0.23 / rate, level * 0.38, 0.002, 77 * rate)
    // Gas rolling out over the ground. Inside the prison the room supplies it.
    voice.noise(228 * rate, 0.79, 0.63 / rate, level * 0.79, 0.009, 0.014)
  }
  if (!outside) return
  voice.echo(level * (0.5 + 0.5 * far))
  // Scatter off nearby slopes. A fight full of rifles shares the hills instead.
  if (far > 0.5 || mix.sources.size > 70) return
  const pan = voice.pan.value * 0.37 + range(-0.22, 0.22)
  const returnPath = new Voice(mix, mix.effects, voice.time, pan, gain * level, 0)
  const speed = range(0.85, 1.08) * Math.sqrt(rate) * (1 - 0.21 * far)
  returnPath.sample(mix.bank.hillside, speed, 0.56 + 0.13 * far, range(0.029, 0.069), { cutoff: cutoff * 0.59 })
}

function bolt(voice, delay, rate, level) {
  voice.sample(voice.mix.bank.catch, rate * range(0.94, 1.05), level, delay)
}

// The times come from workRifle and workPistol in heldWeapons.js, so each
// click lands with the piece of metal that makes it.
function cycleBolt(voice, openBolt) {
  // Lift the handle, draw it to the stop, push it home, turn it down.
  bolt(voice, 0.15, 1.16, 0.22)
  voice.noise(1370, 1.23, 0.1, 0.15, 0.03, 0.19)
  bolt(voice, 0.274, 0.85, 0.36)
  // The spent case rings on the way out.
  voice.tone(range(2900, 3400), 0.16, 0.022, 0.001, 2850, range(0.3, 0.33))
  if (openBolt) return
  voice.noise(860, 1.47, 0.09, 0.17, 0.04, 0.315)
  bolt(voice, 0.398, 0.79, 0.36)
  bolt(voice, 0.458, 1.08, 0.24)
}

function reload(voice, openBolt) {
  const { mix } = voice
  mix.reload = voice.input
  if (mix.pistol) {
    bolt(voice, openBolt ? 0.15 : 0.23, 1.35, 0.3)
    voice.noise(1250, 1.1, 0.16, 0.15, 0.05, openBolt ? 0.17 : 0.25)
    take(voice, 'cloth', 0.17, range(1, 1.23), 0.4)
    voice.noise(980, 1.3, 0.16, 0.2, 0.09, 0.69)
    bolt(voice, 0.865, 0.82, 0.56)
    voice.noise(257 * 1.21, 0.88, 0.13, 0.62, 0.003, 0.865)
    if (openBolt) bolt(voice, 0.975, 1.05, 0.5)
    return
  }
  if (!openBolt) {
    bolt(voice, 0.21, 1.12, 0.26)
    voice.noise(1250, 1.1, 0.16, 0.17, 0.05, 0.29)
    bolt(voice, 0.44, 0.84, 0.37)
  }
  // Fingers in the pouch, the clip against the guide, five rounds pressed down.
  take(voice, 'cloth', 0.19, range(1, 1.23), 0.5)
  bolt(voice, 0.88, 1.42, 0.21)
  for (let i = 0; i < 4; i++) bolt(voice, 0.935 + i * 0.05, 1.5 - i * 0.05, 0.12 + i * 0.03)
  voice.noise(760, 0.84, 0.23, 0.2, 0.09, 0.91)
  bolt(voice, 1.125, 0.9, 0.36)
  // Pushing the bolt home flicks the empty clip away.
  voice.tone(range(3300, 3900), 0.19, 0.03, 0.001, 3250, 1.4)
  voice.noise(1770, 1.36, 0.2, 0.22, 0.087, 1.34)
  bolt(voice, 1.545, 0.78, 0.5)
  bolt(voice, 1.675, 1.02, 0.42)
  voice.noise(257, 0.88, 0.17, 0.7, 0.003, 1.675)
}

// Splitting timber: fibres go one after another, then the board itself.
function splitting(voice, level, delay = 0) {
  for (let i = 0; i < 4; i++) {
    const at = delay + i * range(0.012, 0.034)
    voice.noise(range(1900, 3400), 0.9, 0.05, level * range(0.3, 0.6), 0.001, at)
  }
  voice.noise(640, 1.1, 0.14, level * 1.5, 0.002, delay + 0.05)
  voice.tone(range(270, 330), 0.17, level * 0.34, 0.001, 96, delay + 0.05)
  take(voice, 'wood', level * 0.75, range(0.62, 0.78), delay + 0.05)
}

function thump(voice, level, delay = 0, pitch = 1) {
  voice.tone(108 * pitch, 0.36, level * 0.62, 0.005, 41 * pitch, delay)
  voice.noise(180 * pitch, 0.62, 0.42, level * 1.05, 0.008, delay)
  take(voice, 'grit', level * 0.3, range(0.8, 1.05), delay + 0.03)
}

function clatter(voice, count, level, from, until, rate = 1) {
  for (let i = 0; i < count; i++) {
    const at = from + (until - from) * (i + Math.random() * 0.8) / count
    const soft = level * (1 - 0.55 * i / count)
    if (!take(voice, 'wood', soft, rate * range(0.7, 1.35), at)) voice.noise(range(280, 520), 1.4, 0.13, soft * 1.6, 0.002, at)
  }
}

// Dry wooden pin turning in its socket.
function groan(voice, pitch, length, level, delay = 0) {
  voice.tone(pitch, length, level * 0.2, length * 0.2, pitch * 1.34, delay, voice.mix.bank.bow, 74)
  voice.tone(pitch * 2.7, length * 0.7, level * 0.07, length * 0.3, pitch * 3.1, delay + length * 0.16, voice.mix.bank.bow, 52)
  voice.noise(pitch * 3.4, 2.2, length, level * 0.34, length * 0.24, delay)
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
  if (surface === 'water') {
    voice.noise(range(480, 640), 0.7, 0.26, weight * 1.1, 0.012)
    voice.noise(range(1500, 2300), 0.8, 0.3, weight * 0.55, 0.03, 0.03)
    for (let i = 0; i < 3; i++) voice.tone(range(520, 980), 0.06, weight * 0.09, 0.004, range(900, 1500), range(0.07, 0.24))
    take(voice, 'mud', weight * 0.6, rate * 1.1, 0.01)
  } else if (surface === 'grass') {
    // Dry stems first, the ground after.
    take(voice, 'leaves', weight * (player ? 0.62 : 0.95), rate * range(0.95, 1.2))
    take(voice, 'step', weight * 0.62, rate * 0.92, 0.03, 1500)
  } else if (surface === 'ash') {
    // Charred straw over soil: a soft crust that gives.
    take(voice, 'step', weight * 0.6, rate * 0.86, 0, 1700)
    voice.noise(range(2600, 3600), 0.7, 0.13, weight * 0.3, 0.012, 0.02)
    if (Math.random() < 0.3) take(voice, 'leaves', weight * 0.5, rate * 0.9, 0.05)
  } else if (surface === 'snow') {
    // It squeaks as it packs, a moment after the boot has gone in.
    voice.noise(range(700, 1000), 1.1, 0.19, weight * 0.75, 0.03)
    voice.noise(range(2500, 3300), 2.6, 0.12, weight * 0.42, 0.03, 0.055)
    take(voice, 'step', weight * 0.3, rate * 0.8, 0, 900)
  } else if (surface === 'ice') {
    // Straw soles on a lid: a dull tap with a hollow under it.
    voice.noise(range(300, 420), 1.6, 0.09, weight * 0.8, 0.003)
    voice.tone(range(108, 132) * rate, 0.24, weight * 0.4, 0.004, 78)
    voice.noise(range(3400, 4600), 1, 0.05, weight * 0.2, 0.004, 0.012)
  } else if (!take(voice, reel[surface] ? surface : 'step', stone && player ? weight * 0.57 : weight, rate, 0, cutoff)) {
    // Feedback remains immediate on a cold start or failed download.
    voice.noise(195, 0.83, 0.24, 0.52, 0.005)
    voice.noise(surface === 'step' ? 1730 : 990, 0.69, 0.14, 0.135, 0.004, 0.042)
    if (surface === 'wood') voice.tone(216 * rate, 0.23, 0.067, 0.003)
  }
  if (!player) return
  mix.lastStride = time
  mix.rightFoot = !mix.rightFoot
  voice.pan.value = mix.rightFoot ? 0.12 : -0.12
  if (surface === 'water') return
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
  if (murmur(voice, duration)) return
  // Overlapping bands with independent swells suggest a plaza full of people.
  voice.noise(345, 1.34, duration, 0.53, duration * 0.36)
  voice.noise(710, 1.76, duration, 0.39, duration * 0.29)
  voice.noise(1480, 2.8, duration, 0.23, duration * 0.24)
  for (let i = 0; i < 4; i++) {
    voice.noise(range(380, 1040), 5.3, duration * 0.35, 0.59, duration * 0.076, duration * i * 0.21)
  }
}

// People talking over each other, a different stretch of it every time.
// Windows of the same length half a window apart add up to a steady street.
function murmur(voice, duration) {
  const { mix, ctx, time } = voice
  const { walla } = mix.bank
  if (!walla) return false
  const rate = range(0.95, 1.05)
  const swell = gainNode(ctx, voice.input, 0)
  swell.gain.setValueCurveAtTime(fieldEnvelope, time, duration)
  const source = ctx.createBufferSource()
  source.buffer = walla
  source.playbackRate.value = rate
  source.connect(swell)
  mix.run(source, time, duration, range(0, walla.duration - duration * rate - 0.1), voice)
  return true
}

// How crowded the mix may be before a cue is left out.
function room(name, metres, where) {
  if (name === 'enemy' || name === 'ally') return metres > 60 ? 85 : 120
  if (name === 'gun') return 150
  if (name.startsWith('impact') || name === 'crack' || name === 'gear') return 90
  if (where?.walker && surfaces.has(name)) return 75
  return landmarks.has(name) ? 260 : 175
}
const surfaces = new Set(['step', 'wood', 'stone', 'ash', 'grass', 'water', 'scrape'])

const own = new Set(['click', 'breath', 'inhale', 'exhale', 'hurt', 'nearMiss', 'crack', 'heartbeat', 'pin'])
// Anything a player might want to turn towards.
const landmarks = new Set(['runnerWhistle', 'namil', 'namilShort', 'namilCall', 'plunge', 'tockLow', 'tockHigh', 'drip', 'oxbell', 'low', 'hum', 'humFar', 'crunch', 'snort', 'slap', 'gallop', 'whistle', 'wheel', 'creak', 'slam', 'bar', 'lock', 'slat', 'jar', 'lamp',
  'splinter', 'collapse', 'rubble', 'call', 'step', 'wood', 'stone', 'ash', 'grass', 'water', 'scrape', 'knock', 'door', 'pottery', 'signal', 'knocked', 'gun', 'gunFeed', 'gunReady'])

const cutsLoading = new Set(['ready', 'switch', 'reload', 'swing', 'pin', 'gunReady'])

function effect(mix, name, time, pan, gain, listener, openBolt, metres = 0, where) {
  // The player's own muzzle stays centred. Propagation uses actual range
  // even when two nearby shooters have the same clamped volume.
  if (name === 'shot' || name === 'pistol') {
    pan = 0
    mix.pistol = name === 'pistol'
  }
  // A successful quick reload or a swap supersedes the queued closing stroke.
  if (mix.reload && cutsLoading.has(name)) {
    fade(mix.reload, 0, 0.005)
    mix.reload = null
  }
  // Sound takes its time over open ground. Light doesn't.
  time += metres / 343
  const located = where && landmarks.has(name) && metres > 0.8
  const voice = new Voice(mix, mix.effects, time, pan, gain, own.has(name) ? 0 : 0.87,
    located ? { ...where, locate: true } : where)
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
    case 'low':
      // An ox with an opinion.
      voice.tone(118 * pitch, 1.5, 0.34, 0.16, 92 * pitch, 0, mix.bank.flute)
      voice.tone(236 * pitch, 1.3, 0.12, 0.2, 171 * pitch, 0.05)
      voice.noise(410 * pitch, 2.4, 1.3, 0.2, 0.18)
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
      report(voice, name, gain, metres)
      // Close enough to hear him work the bolt is close enough to rush him.
      if ((name === 'enemy' || name === 'ally') && metres < 13 && mix.sources.size < 60) {
        bolt(voice, 0.36, 0.95, 0.11)
        bolt(voice, 0.61, 0.8, 0.13)
      }
      if (name === 'shot') {
        // His own rifle, a hand's width from the ear: the slap before the boom.
        voice.noise(3100 * pitch, 0.5, 0.034, 1.5, 0.0004)
        voice.noise(1250 * pitch, 0.6, 0.1, 1.1, 0.0008)
        cycleBolt(voice, openBolt)
      }
      if (name === 'pistol') {
        bolt(voice, 0.039, 1.19, 0.29)
        bolt(voice, 0.074, 1.37, 0.22)
      }
      break
    // One round of eight a second. Short, so that they stay a row of beats.
    case 'gun': {
      // Theirs carries over every rifle there is: it is the sound to look for.
      const [own, rate, color] = reports.gun, level = metres > 3 ? own * 1.75 : own
      const far = clamp((metres - 12) / 75)
      const takes = mix.bank.muzzle
      if (far < 0.95) voice.sample(takes[variation(mix, 'muzzle', takes.length)], rate * range(0.97, 1.03), level * (1 - far * 0.6), 0,
        { cutoff: Math.max(700, color * Math.exp(-metres / 46)), length: Math.min(takes[0].duration, 0.2) })
      voice.tone(94 * pitch, 0.09, level * 0.5, 0.001, 61)
      voice.noise(3300, 1.3, 0.028, level * 0.3 * (1 - far), 0.001, 0.045)
      if (metres > 14 && Math.random() < 0.3) voice.echo(level * 0.8)
      break
    }
    // The old strip falls out, the new one runs in, and the handle goes twice.
    case 'gunFeed':
      voice.tone(1240 * pitch, 0.19, 0.12, 0.001, 1190)
      voice.noise(2600, 1.1, 0.09, 0.3, 0.002, 0.03)
      voice.noise(1500, 1.4, 0.34, 0.3, 0.09, 0.85)
      bolt(voice, 1.22, 0.72, 0.7)
      bolt(voice, 1.52, 0.6, 0.85)
      bolt(voice, 1.7, 0.74, 0.7)
      break
    case 'gunReady':
      bolt(voice, 0, 0.6, 0.8)
      bolt(voice, 0.19, 0.74, 0.7)
      break
    case 'gunHot':
      voice.noise(5200, 0.5, 1.9, 0.3, 0.08)
      voice.noise(2400, 0.7, 1.4, 0.16, 0.2)
      break
    case 'pin':
      voice.tone(3100 * pitch, 0.07, 0.05, 0.001, 2700)
      voice.noise(4400, 2.1, 0.045, 0.16, 0.001)
      take(voice, 'cloth', 0.16, 1.2, 0.02)
      break
    case 'throw':
      voice.noise(900, 0.8, 0.2, 0.2, 0.07)
      take(voice, 'cloth', 0.26, 1.35)
      break
    // Iron on earth. The sound to run from.
    case 'knocked':
      voice.tone(530 * pitch, 0.1, 0.3, 0.001, 470)
      voice.tone(1310 * pitch, 0.06, 0.1, 0.001, 1240)
      voice.noise(330 * pitch, 0.8, 0.12, 0.6, 0.002)
      break
    case 'swing':
      voice.noise(620 * pitch, 0.9, 0.24, 0.42, 0.09)
      voice.noise(1500 * pitch, 1.1, 0.16, 0.2, 0.08, 0.03)
      take(voice, 'cloth', 0.25, 1.3)
      break
    case 'butt':
      voice.tone(148 * pitch, 0.14, 0.6, 0.001, 72)
      voice.noise(410 * pitch, 0.8, 0.13, 1.1, 0.001)
      voice.noise(1700 * pitch, 0.9, 0.05, 0.4, 0.001)
      take(voice, 'wood', 0.2, 1.2)
      break
    case 'stab':
      voice.noise(2900 * pitch, 0.7, 0.07, 0.35, 0.004)
      voice.noise(360 * pitch, 0.8, 0.16, 0.8, 0.003, 0.03)
      take(voice, 'cloth', 0.3, 0.9)
      break
    case 'heartbeat':
      voice.tone(58, 0.17, 0.5, 0.012, 40)
      voice.tone(66, 0.13, 0.34, 0.01, 44, 0.21)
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
    case 'impact-cart':
      // Oak, and an iron tyre that rings when it is hit.
      voice.noise(2530 * pitch, 0.75, 0.089, 0.3, 0.001)
      voice.noise(250 * pitch, 1.2, 0.21, 1.4, 0.002)
      take(voice, 'wood', 0.4, range(0.86, 1.1), 0.006)
      if (Math.random() < 0.6) {
        voice.tone(870 * pitch, 0.42, 0.06, 0.001, 860 * pitch)
        voice.tone(2130 * pitch, 0.3, 0.035, 0.001)
      }
      for (let i = 0; i < 3; i++) voice.noise(range(1500, 3600), 1.4, 0.07, 0.13, 0.002, range(0.08, 0.26))
      break
    case 'impact-pottery':
      voice.noise(3600 * pitch, 0.6, 0.06, 0.4, 0.001)
      voice.noise(720 * pitch, 1.6, 0.13, 0.7, 0.002)
      voice.tone(1180 * pitch, 0.16, 0.08, 0.001)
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
    case 'crack':
      // A supersonic round going by at arm's length and a bit. No whistle, only a slap.
      voice.noise(4300 * pitch, 0.55, 0.026, 0.75, 0.0006)
      voice.noise(1700 * pitch, 0.6, 0.06, 0.42, 0.001, 0.001)
      voice.noise(760 * pitch, 0.9, 0.16, 0.2, 0.01, 0.012)
      break
    case 'nearMiss': {
      // Keep the snap on the side of the passing round, ahead of the report.
      voice.pan.setValueAtTime(pan * 0.62, time)
      voice.pan.linearRampToValueAtTime(pan, time + 0.023)
      voice.pan.linearRampToValueAtTime(pan * 0.46, time + 0.13)
      voice.noise(4600 * pitch, 0.5, 0.022, 0.95, 0.0005)
      voice.noise(2100 * pitch, 0.6, 0.05, 0.6, 0.001)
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
    case 'water':
    case 'ash':
    case 'grass':
    case 'snow':
    case 'ice':
      foot(voice, name, !where?.walker && pan === 0 && gain === 1 ? listener : null)
      break
    case 'wheel':
      // The spoke goes, the rim rings, the bed comes down, the load follows.
      groan(voice, 212, 0.24, 0.8)
      splitting(voice, 0.95, 0.17)
      voice.tone(640 * pitch, 0.85, 0.085, 0.002, 612 * pitch, 0.2)
      voice.tone(1493 * pitch, 0.6, 0.05, 0.002, 1470 * pitch, 0.2)
      thump(voice, 1.15, 0.41)
      clatter(voice, 5, 0.6, 0.44, 1.05, 0.8)
      break
    case 'bar':
      voice.noise(620, 1.1, 0.34, 0.3, 0.13)
      take(voice, 'wood', 0.42, 0.85, 0.02)
      take(voice, 'wood', 0.7, 0.66, 0.37)
      voice.tone(148, 0.2, 0.24, 0.003, 92, 0.37)
      break
    case 'creak':
      groan(voice, 268 * pitch, 0.88, 0.75)
      take(voice, 'wood', 0.42, 0.74, 0.86)
      break
    case 'slam':
      groan(voice, 330 * pitch, 0.26, 0.4)
      voice.noise(1450, 0.7, 0.07, 0.5, 0.001, 0.23)
      voice.noise(310, 0.9, 0.23, 1.25, 0.002, 0.23)
      voice.tone(112, 0.36, 0.5, 0.003, 52, 0.23)
      take(voice, 'wood', 0.85, 0.64, 0.23)
      clatter(voice, 2, 0.3, 0.32, 0.5, 1.2)
      break
    case 'slat':
      voice.noise(3100 * pitch, 0.7, 0.04, 0.62, 0.0006)
      voice.tone(790 * pitch, 0.075, 0.2, 0.001, 520 * pitch)
      take(voice, 'wood', 0.62, range(1.25, 1.5))
      clatter(voice, 2, 0.24, 0.27, 0.52, 1.35)
      break
    case 'splinter':
      splitting(voice, 1)
      splitting(voice, 0.6, 0.12)
      clatter(voice, 4, 0.5, 0.24, 0.8, 0.95)
      break
    case 'jar':
      // Onggi is thick. A dull burst first, then the shards, then what it held.
      voice.noise(1500 * pitch, 0.6, 0.12, 0.75, 0.001)
      voice.noise(360 * pitch, 1.1, 0.2, 0.9, 0.002)
      take(voice, 'ceramic', 0.62, 0.74 * pitch)
      take(voice, 'ceramic', 0.36, 1.05, 0.09)
      for (let i = 0; i < 5; i++) voice.tone(range(900, 2500), 0.1, 0.05, 0.001, range(800, 2300), range(0.06, 0.45))
      voice.noise(2600, 0.6, 0.62, 0.17, 0.09, 0.08)
      break
    case 'lamp':
      voice.noise(5200, 0.6, 0.07, 0.5, 0.001)
      for (let i = 0; i < 7; i++) voice.tone(range(2700, 6400), 0.14, 0.034, 0.001, range(2600, 6200), range(0, 0.36))
      bolt(voice, 0.21, 0.7, 0.26)
      // The oil catches once and goes out.
      voice.noise(240, 0.6, 0.42, 0.42, 0.05, 0.05)
      voice.noise(4100, 0.5, 0.5, 0.06, 0.12, 0.24)
      break
    case 'collapse':
      splitting(voice, 0.9)
      thump(voice, 0.9, 0.22)
      clatter(voice, 8, 0.72, 0.16, 1.2, 0.72)
      thump(voice, 0.6, 0.62, 0.9)
      voice.noise(520, 0.5, 1.3, 0.3, 0.25, 0.3)
      break
    case 'rubble':
      thump(voice, 1, 0.05)
      for (let i = 0; i < 7; i++) voice.noise(range(380, 1500), 1.8, 0.11, 0.42 - 0.03 * i, 0.002, 0.04 + i * range(0.05, 0.11))
      take(voice, 'grit', 0.4, 0.7, 0.2)
      break
    case 'pottery':
      // Dropped, not shot. It lands, then it goes, and the sauce runs out.
      thump(voice, 0.3, 0, 1.6)
      take(voice, 'ceramic', 0.62, 0.7 * pitch, 0.02)
      take(voice, 'ceramic', 0.4, 0.95, 0.13)
      for (let i = 0; i < 4; i++) voice.tone(range(900, 2300), 0.1, 0.045, 0.001, range(800, 2000), range(0.05, 0.4))
      voice.noise(520, 0.8, 0.8, 0.16, 0.12, 0.12)
      break
    case 'bowl':
      // A ladle against the rim, barley and broth, the bowl set down.
      voice.tone(1130 * pitch, 0.5, 0.05, 0.001, 1122 * pitch)
      voice.tone(2690 * pitch, 0.3, 0.024, 0.001)
      voice.noise(640, 1.2, 0.42, 0.17, 0.07, 0.12)
      for (let i = 0; i < 4; i++) voice.tone(range(380, 620), 0.07, 0.028, 0.006, range(620, 980), range(0.16, 0.46))
      take(voice, 'ceramic', 0.13, 1.25, 0.62)
      break
    case 'cloth':
      take(voice, 'cloth', 0.42, 0.9 * pitch)
      take(voice, 'cloth', 0.27, 1.15, 0.27)
      break
    case 'straw':
      // Seven bullets into a stuffed coat. It doesn't sound like a man.
      voice.noise(330 * pitch, 0.9, 0.11, 0.42, 0.002)
      take(voice, 'leaves', 0.36, range(1.1, 1.4))
      take(voice, 'cloth', 0.16, 1.2, 0.02)
      break
    case 'ignite':
      voice.noise(4300, 0.7, 0.16, 0.2, 0.012)
      voice.noise(2100, 0.6, 0.5, 0.13, 0.1, 0.1)
      voice.noise(240, 0.6, 0.85, 0.4, 0.22, 0.22)
      for (let i = 0; i < 5; i++) voice.noise(range(1500, 4200), 1.3, 0.05, 0.12, 0.001, range(0.35, 1.1))
      break
    case 'handle':
      // The wire handle of a lamp, once a stride.
      voice.tone(range(1650, 1900), 0.11, 0.05, 0.02, range(2050, 2300), 0, mix.bank.bow, 30)
      voice.noise(3400, 2.4, 0.06, 0.05, 0.004, 0.07)
      break
    case 'gear':
      // Rifle, water bottle and buckles arrive after the man does.
      bolt(voice, 0, 0.62, 0.3)
      take(voice, 'wood', 0.36, 0.92, 0.02)
      bolt(voice, range(0.1, 0.17), 1.2, 0.13)
      break
    case 'lift':
      take(voice, 'cloth', 0.34, 0.82)
      take(voice, 'cloth', 0.2, 1.1, 0.24)
      voice.noise(250, 0.7, 0.3, 0.22, 0.08, 0.1)
      take(voice, 'grit', 0.2, 0.9, 0.16)
      break
    case 'lower':
      take(voice, 'cloth', 0.27, 0.86)
      voice.noise(210, 0.6, 0.33, 0.5, 0.014, 0.17)
      take(voice, 'grit', 0.15, 1.1, 0.19)
      break
    case 'scrape':
      voice.noise(430 * pitch, 0.7, 0.42, 0.33, 0.12)
      take(voice, 'grit', 0.27, 0.72 * pitch, 0.04)
      take(voice, 'cloth', 0.12, 0.8, 0.02)
      break
    case 'runnerWhistle': {
      // Two short, one long. A pea rolling in a brass barrel makes the flutter.
      const f = 2380
      for (const [delay, length] of [[0, 0.14], [0.21, 0.14], [0.42, 0.78]]) {
        voice.tone(f, length, 0.3, 0.012, f * 1.012, delay, 'sine', 46)
        voice.tone(f * 1.031, length, 0.12, 0.014, f * 1.04, delay, 'sine', 60)
        voice.noise(f * 1.02, 6, length, 0.3, 0.012, delay)
        voice.noise(5200, 0.9, length, 0.05, 0.02, delay)
      }
      voice.echo(0.34)
      break
    }
    case 'inhale':
      voice.noise(1750 * pitch, 0.9, where?.span ?? 0.5, 0.11, (where?.span ?? 0.5) * 0.45)
      voice.noise(3300, 0.8, where?.span ?? 0.5, 0.03, (where?.span ?? 0.5) * 0.5)
      break
    case 'exhale': {
      const span = where?.span ?? 0.6
      voice.noise(820 * pitch, 1.1, span, 0.16, span * 0.16)
      voice.noise(1480 * pitch, 1.2, span * 0.8, 0.075, span * 0.12)
      // A hurt man's breath has a voice in it.
      if (where?.hurt) voice.tone(range(104, 118), span * 0.7, 0.05, span * 0.2, 92, 0.02, mix.bank.bow, 40)
      break
    }
    case 'blast':
      // The crack, then the blow in the chest, then the earth coming down.
      voice.noise(2700 * pitch, 0.45, 0.05, 2.1 * clamp(1.2 - metres / 60), 0.0005)
      voice.noise(1650 * pitch, 0.61, 0.35, 0.8, 0.001)
      voice.tone(88 * pitch, 0.62, 1.5, 0.002, 30)
      voice.tone(52 * pitch, 1.1, 0.8, 0.012, 27)
      voice.noise(110 * pitch, 0.6, 0.7, 2.6, 0.002)
      voice.noise(193 * pitch, 0.48, 2.45, 1.35, 0.018)
      voice.noise(495, 0.62, 1.91, 0.54, 0.031, 0.12)
      voice.noise(135, 0.58, 2.61, 0.7, 0.12, 0.4)
      for (let i = 0; i < 6; i++) {
        voice.noise(range(680, 3250), 1.2, 0.19, range(0.12, 0.24), 0.002, range(0.21, 1.24))
      }
      break
    case 'crowd':
      if (mix.bank.manse) voice.sample(mix.bank.manse, range(0.97, 1.03), 0.9)
      else crowd(voice, 3.7)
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
    case 'beat':
      // A wooden bat on wet cloth, with the stone under it.
      voice.noise(430 * pitch, 0.9, 0.07, 0.95, 0.0012)
      voice.noise(1900 * pitch, 0.8, 0.035, 0.3, 0.001)
      voice.tone(172 * pitch, 0.11, 0.42, 0.0015, 104)
      voice.noise(3400, 0.7, 0.11, 0.07, 0.012, 0.03)
      break
    // An iron finger behind paper. The click says when, the rattle how long.
    case 'dit':
    case 'dah': {
      const long=name==='dah'?.36:.09
      voice.noise(2900,2.4,.03,.34,.001)
      voice.tone(1320*pitch,.05,.16,.001,1240)
      voice.tone(214,long,.085,.004,209)
      voice.tone(643,long,.034,.004,640)
      voice.noise(2100,2.2,.03,.17,.001,long)
      break
    }
    case 'chop':
      voice.noise(1700*pitch,1.1,.045,.3,.001)
      voice.tone(236*pitch,.09,.24,.001,171)
      voice.noise(5200,1.8,.05,.05,.002,.02)
      break
    case 'hiss':
      voice.noise(4300*pitch,.7,1.25,.2,.02)
      voice.noise(2100,.8,.7,.16,.03,.05)
      voice.noise(620,.9,.4,.14,.02)
      break
    case 'pour':
      voice.noise(830*pitch,1,.62,.17,.07)
      voice.noise(1700*pitch,1.7,.5,.09,.09,.06)
      for(let i=0;i<4;i++) voice.tone(range(380,620),.06,.045,.01,range(640,860),.08+i*.11)
      break
    case 'coin':
      for(const [delay,loud] of [[0,1],[.13,.5],[.21,.3],[.26,.2]]){
        voice.tone(4150*pitch,.22*loud,.05*loud,.001,4140,delay)
        voice.tone(6630*pitch,.15*loud,.026*loud,.001,6620,delay)
      }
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
    case 'keys':
      for (const delay of [0, range(0.05, 0.09), range(0.13, 0.2), range(0.24, 0.33)]) {
        const hz = range(1700, 3200)
        voice.tone(hz, 0.16, 0.05, 0.002, hz * 0.98, delay)
        voice.tone(hz * 2.7, 0.07, 0.022, 0.001, hz * 2.66, delay)
      }
      break
    case 'lock':
      // Iron on iron, a wide old bolt that drops into place.
      bolt(voice, 0, 0.72, 0.4)
      latch(voice, 0.035, 232, 0.5)
      voice.tone(96, 0.12, 0.17, 0.002, 71, 0.04)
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
      voice.echo(0.2)
      break
    case 'reply':
    case 'replyLong':
      // His own try at it, breathy and a little flat.
      voice.tone(1490*pitch,name==='reply'?.12:.62,.13,.02,(name==='reply'?1560:1290)*pitch,0,'sine',7)
      voice.noise(1500,7,name==='reply'?.11:.5,.05,.02)
      voice.echo(.16)
      break
    case 'iceLow':
      // Thick ice moans when it takes a weight, and the moan runs away under it.
      voice.tone(range(84,102),1.9,.3,.09,range(50,60),0,'sine',5)
      voice.tone(range(150,176),1.1,.09,.06,96,.05,'sine',7)
      voice.noise(170,1.4,.8,.1,.05)
      voice.echo(.42)
      break
    case 'iceHigh': {
      // Thin ice chirps: the high part of the sound arrives first.
      const f=range(1700,2300)
      voice.tone(f,.3,.17,.002,f*.24)
      voice.tone(f*.62,.22,.07,.002,f*.2,.03)
      voice.noise(3900,1.2,.05,.07,.001)
      voice.echo(.24)
      break
    }
    case 'iceCrack':
      for(const at of [0,.05,.13,.17,.31]) voice.noise(range(1800,4300),.9,range(.03,.09),range(.22,.5),.001,at)
      voice.tone(230,.5,.28,.003,70)
      voice.tone(1900,.36,.16,.002,380,.09)
      voice.echo(.5)
      break
    case 'oxbell':
      // A small brass bell on a large animal. It never rings the same twice.
      for(const [at,k] of [[0,1],[range(.13,.2),range(.96,1.05)]]){
        const f=640*k*pitch
        voice.tone(f,.55,.2,.002,f*.995,at)
        voice.tone(f*2.71,.3,.09,.001,f*2.7,at)
        voice.noise(2600,2,.03,.13,.001,at)
      }
      voice.echo(.34)
      break
    case 'buk':
      // Ox hide over pine, and the stick on it.
      voice.tone(104*pitch,.34,.62,.002,66)
      voice.tone(187*pitch,.16,.2,.002,150)
      voice.noise(420,.9,.05,.5,.001)
      voice.noise(1900,1.1,.018,.16,.001)
      voice.echo(.3)
      break
    case 'gong':
      // As big as a plate, and damped by the fingers that hold it.
      for(const [k,length,level] of [[1,.24,.1],[1.53,.19,.07],[2.31,.13,.05],[3.42,.08,.035]]) voice.tone(872*k*range(.995,1.005),length,level,.001,865*k)
      voice.noise(4300,1.4,.03,.12,.001)
      voice.echo(.22)
      break
    case 'crunch':
      // Roasted beans, and teeth made for grass.
      for(let i=0;i<5;i++) voice.noise(range(700,1500),1.4,.05,range(.16,.3),.002,i*range(.17,.21))
      take(voice,'leaves',.2,.7,.04)
      break
    case 'snort':
      voice.noise(340*pitch,.8,.42,.42,.03)
      voice.noise(900*pitch,1.1,.3,.16,.05,.03)
      break
    case 'slap':
      voice.noise(1900,.8,.035,.6,.001)
      voice.noise(620,.9,.07,.34,.001)
      voice.echo(.16)
      break
    // At a walk or a trot the feet come down in pairs, iron on packed earth.
    case 'hoof':
      for(const at of [0,range(.12,.16)]) voice.noise(range(140,190),.9,.07,.42,.002,at),voice.noise(range(1100,1500),1.6,.022,.2,.001,at)
      break
    case 'gallop':
      for(const at of [0,.11,.24]) voice.noise(range(120,170),.9,.09,.5,.002,at),voice.noise(800,1,.03,.1,.001,at)
      break
    case 'hum':
    case 'humFar': {
      // Man-su's tune. Eight notes, and the sixth is wrong. She likes it wrong.
      const far=name==='humFar',base=far?196:174
      for(const [i,[step,at,long]] of [[0,0,.34],[4,.36,.34],[7,.72,.62],[4,1.4,.3],[7,1.72,.3],[8.4,2.04,.66],[4,2.76,.34],[0,3.12,.8]].entries()){
        if(!far && at>1.6) break
        const f=base*2**(step/12)
        voice.tone(f,long,far?.16:.13,.05,f*(i===5?.985:1),at,mix.bank.flute)
        voice.tone(f*2,long*.8,far?.05:.03,.06,f*2,at)
      }
      if(far) voice.echo(.8)
      break
    }
    case 'tockLow':
      // A stone on a thick lid.
      voice.noise(720,2.2,.05,.34,.001)
      voice.tone(196,.13,.24,.002,150)
      voice.tone(92,.42,.14,.004,70)
      voice.echo(.22)
      break
    case 'tockHigh': {
      // On a thin one it chirps, falling, like something small being let go.
      const f=range(2500,2900)
      voice.tone(f,.34,.2,.001,f*.2)
      voice.tone(f*.5,.26,.08,.001,f*.14,.02)
      voice.noise(5200,1.4,.03,.12,.001)
      voice.echo(.4)
      break
    }
    case 'drip':
      voice.tone(410,.16,.26,.003,1150,.05)
      voice.noise(900,.9,.2,.16,.004,.02)
      voice.tone(640,.1,.1,.003,1500,.19)
      voice.echo(.3)
      break
    case 'plunge':
      voice.noise(420,.6,.9,.55,.012)
      voice.noise(1500,.8,.42,.24,.03,.05)
      voice.tone(120,.5,.4,.004,52)
      for(let i=0;i<7;i++) voice.noise(range(900,3400),1.1,range(.04,.12),range(.08,.2),.003,range(.2,1.1))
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
    // Three or four hacks, and the air dragged back in. The last one is a wheeze.
    case 'cough':
    case 'coughLast': {
      const last = name === 'coughLast', hacks = last ? 1 : 2 + Math.floor(range(0, 2.4))
      const deep = pitch * range(0.92, 1.06)
      for (let i = 0; i < hacks; i++) {
        const at = i * range(0.29, 0.36), force = (last ? 0.45 : 1) * (1 - 0.13 * i)
        voice.noise(1180 * deep, 1.5, 0.12, 0.95 * force, 0.006, at)
        voice.noise(560 * deep, 1.2, 0.2, 0.85 * force, 0.01, at + 0.012)
        voice.noise(2700 * deep, 1.1, 0.07, 0.28 * force, 0.004, at)
        voice.tone(172 * deep, 0.13, 0.2 * force, 0.008, 104, at + 0.01, 'sawtooth')
      }
      voice.noise(1720 * deep, 2.6, last ? 1.5 : 0.62, last ? 0.1 : 0.14, last ? 0.5 : 0.36, hacks * 0.34 + 0.12)
      break
    }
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
      take(voice, 'cloth', 0.3, 0.8, 0.05)
      take(voice, mix.prison ? 'stone' : 'grit', 0.24, 0.8, 0.27)
      voice.noise(520, 0.65, 0.43, 0.21, 0.17)
      voice.noise(264, 0.51, 0.79, 0.82, 0.012, 0.23)
      voice.tone(120, 0.43, 0.28, 0.009, 42, 0.24)
      voice.noise(1460, 0.6, 0.52, 0.149, 0.077, 0.32)
      break
  }
  // An event that makes no sound shouldn't leave an open branch behind.
  if (!voice.live) voice.release()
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
  mix.run(source, time, duration, start, voice)
  return true
}

function river(mix, location, pulse, time) {
  if (!location.river || pulse % 5) return
  if (!mix.current) {
    mix.current = new Voice(mix, mix.exterior, time, 0, 0)
    mix.current.keep = true
  }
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
  const night = location.hour === 'night'
  const morning = scene === 0 || scene === 7 || location.hour === 'dawn'
  const grove = location.district === 'grove'
  const side = pulse % 10 ? 1 : -1

  if (pulse % 5 === 0) {
    // It comes and goes. A gust is louder and brighter, and what it moves
    // starts moving with it. Without music it has the valley to itself.
    const gust = mix.gust = Math.max(0.5, Math.min(1.7, (mix.gust ?? 1) + range(-0.6, 0.6)))
    const wind = air(outside ? (location.hour ? 0.24 : 0.17) * gust : 0.062, side * range(0.42, 0.69))
    wind.pan.linearRampToValueAtTime(-side * 0.18, time + 6)
    wind.noise(range(130, 170) * (0.6 + 0.5 * gust), 0.89, range(6, 7.5), outside && wet ? 1.04 - 0.36 * wet : 1.04, range(2, 3.2))
    wind.noise(outside ? range(440, 640) * gust : 335, 1.46, 5.64, 0.35, 1.93)
    if (location.hour && gust > 0.95) take(wind, 'leaves', 0.22 * gust, range(0.5, 0.65), range(1.2, 2.6))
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

  if (night && !combat && !location.hush && pulse > 6 && time >= (mix.nextOwl ?? 0)) {
    if (mix.nextOwl) owl(mix, time)
    mix.nextOwl = time + range(11, 26)
  }
  if (!combat && !night && (morning || scene === 4 || (grove && !burning)) && wet < 0.42 &&
      !location.hush && time >= (mix.nextBird ?? 0) && pulse > 0) {
    birdsong(mix, time + range(0, 0.33))
    mix.nextBird = time + (grove ? range(5, 10) : range(8, 17))
  }

  // The company's own fire has a place, so Hearing keeps it. See hearths().
  const campfire = scene === 4 && location.district === 'camp'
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
    if (location.district==='temple' && pulse%37===1) effect(mix,'bell',time,.14,.33)
    if (!location.hour && !location.line && !location.nearby && time >= (mix.nextWork ?? 0) && pulse > 3) {
      const district = location.district
      const kitchen = district === 'market' || district === 'village'
      if (kitchen || district === 'farm') {
        const pan = range(0.42, 0.81) * (Math.random() < 0.5 ? 1 : -1)
        effect(mix, kitchen ? 'ceramic' : 'hoe', time + range(0, 0.4), pan, range(0.15, 0.26))
        mix.nextWork = time + range(9, 21)
      }
    }
  }
  // Only as many voices as there are people to hear them from.
  if (location.throng > 0.04 && pulse % 4 === 0) {
    crowd(air((location.enclosure > 0.7 ? 0.1 : 0.34) * location.throng, pulse % 8 ? -0.5 : 0.5), 4)
  }
  if ((combat && scene >= 4) || scene === 5) battle(mix, combat, pulse, time, location)
}

// The rest of the company is fighting somewhere too. It stays on one side of
// the valley when the player turns, it answers what happens here, and it
// stops when the shooting does.
function battle(mix, combat, pulse, time, { heat = 0, hush = 0, yaw = 0 }) {
  if (hush > 0.1) return
  mix.line ??= range(0, 2 * Math.PI)
  const from = spread => {
    const angle = mix.line + range(-spread, spread) - yaw
    return [Math.sin(angle), { front: Math.cos(angle) }]
  }
  if (Math.random() < (combat ? 0.07 + 0.33 * heat : 0.045)) {
    const [pan, where] = from(0.5)
    const near = range(0.2, 0.5)
    let at = time + range(0, 0.4)
    // Bolt rifles in a loose volley, never two on the same instant.
    for (let i = Math.floor(range(1, 2.2 + 2.6 * heat)); i > 0; i--) {
      effect(mix, 'far', at, pan + range(-0.2, 0.2), near * range(0.6, 1), null, false, 0, where)
      at += range(0.09, 0.6)
    }
  }
  if (combat && heat > 0.35 && pulse % 23 === 9) {
    const [pan] = from(0.9)
    effect(mix, 'blast', time, pan, 0.22, null, false, 90, { front: -0.6, behind: true })
  }
}

// Sounds that last as long as something keeps happening: a man's heels over
// gravel, a fire somebody left burning. The caller keeps asking for them.
const beds = {
  drag: [[330, 0.8, 0.95], [980, 0.7, 0.42], [3100, 0.8, 0.13]],
  fire: [[150, 0.6, 0.8], [1170, 0.4, 0.3]],
}
function bed(mix, name) {
  const { ctx, bank } = mix
  const voice = new Voice(mix, mix.effects, ctx.currentTime, 0, 0, 0.5, { locate: true })
  voice.keep = true
  const start = (buffer, output, offset) => {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(output)
    mix.run(source, ctx.currentTime, 3600, offset, voice)
    return source
  }
  const recorded = bank.foley && reel[name]
  if (recorded) {
    const [offset, length] = recorded
    const source = start(bank.foley, voice.input, offset + range(1, length - 1))
    source.loopStart = offset + 0.4
    source.loopEnd = offset + length - 0.4
    source.playbackRate.value = range(0.9, 1.05)
    return { voice, sources: [source] }
  }
  return { voice, sources: beds[name].map(([freq, q, level], i) => {
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = q
    filter.connect(gainNode(ctx, voice.input, level))
    return start(bank.noise, filter, i * 0.7)
  }) }
}

// A scops owl across the river. Three soft notes and a long wait.
function owl(mix, time) {
  const bird = new Voice(mix, mix.exterior, time, mix.owl ??= range(-0.8, 0.8), range(0.035, 0.06), 1.4)
  for (const [delay, pitch, length] of [[0, 760, 0.13], [0.34, 905, 0.15], [0.72, 655, 0.34]]) {
    bird.tone(pitch * 0.94, length, 0.8, 0.03, pitch, delay)
    bird.tone(pitch * 1.88, length, 0.09, 0.04, pitch * 2, delay)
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
    // What Hearing knows about the fight. See hearing.js.
    this.heat = 0
    this.hush = 0
    this.yaw = 0
    this.enclosure = 0
    this.calls = new Set()
    this.waiting = []
    this.hurting = new Map()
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
      for (const name of ['walla', 'manse']) {
        fetch('/sound/' + name + '.mp3')
          .then(response => response.arrayBuffer())
          .then(bytes => ctx.decodeAudioData(bytes))
          .then(buffer => { bank[name] = buffer })
          .catch(() => console.warn('No recorded crowd', name))
      }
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
      // What a blast leaves of his hearing. Wide open the rest of the time.
      this.ears = ctx.createBiquadFilter()
      this.ears.type = 'lowpass'
      this.ears.frequency.value = 20000
      this.ears.Q.value = -3
      this.ears.connect(this.presence)
      this.effects = gainNode(ctx, this.ears, this.levels[2])
      this.speech = gainNode(ctx, limiter, this.dialogueLevel ?? 1)
      this.cries = gainNode(ctx, limiter, this.levels[2])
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
    this.waiting.length = 0
    this.heat = this.hush = this.enclosure = this.throng = 0
    this.shade = 1
    this.index = index
    this.battle = false
    if (this.ctx) this.enter()
  }

  enter() {
    clearTimeout(this.release)
    this.previous?.close()
    // Whoever was calling out stays behind with the old scene.
    this.calls.clear()
    this.hurting.clear()
    if (this.pain) {
      this.pain = null
      this.balance()
    }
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

  // The world goes quiet along with the picture. Music carries across.
  veil(shut) {
    const shade = 1 - 0.8 * shut
    if (Math.abs(shade - (this.shade ?? 1)) < 0.02 && (shut || this.shade === 1)) return
    this.shade = shut ? shade : 1
    if (this.ctx) this.balance(0.05)
  }

  balance(speed) {
    const talk = this.dialogueLevel === 0 ? null : this.line || this.nearby
    const quiet = talk?.quiet ?? 0
    const amount = talk ? (this.line ? 1 : talk.proximity) : 0
    const music = 1 - amount * (0.44 + quiet * 0.33)
    // Rifles close by step back a little for somebody screaming beside him.
    const pain = this.pain?.near ?? 0
    const effects = (1 - amount * (0.34 + quiet * 0.41)) * (1 - 0.42 * pain) * (this.shade ?? 1)
    fade(this.music, this.levels[1] * music, speed ?? (talk ? 0.07 : 0.24))
    fade(this.effects, this.levels[2] * effects, speed ?? (talk ? 0.028 : 0.2))
    fade(this.presence, -Math.max(amount * (2.8 + quiet * 3.7), 5 * pain), talk || pain ? 0.023 : 0.22)
  }

  // where also has {flight, kind}. One throat makes one sound, so a scream
  // takes over from the grunt before it.
  async cry(id, actor, pan, gain, where) {
    if (!this.mix || this.stopped || gain < 0.03) return
    const { mix, ctx } = this
    const { kind, flight = 0, metres } = where
    const asked = ctx.currentTime
    const buffer = await this.cacheLine(id)
    if (!buffer || this.mix !== mix || this.stopped || ctx.currentTime - asked > 0.35) return
    const before = this.hurting.get(actor)
    if (before) {
      if (kind === 'breath' || kind === 'hit' && before.kind !== 'hit') return
      fade(before.level, 0, 0.012)
    }
    const onset = ctx.currentTime + flight + metres / 343 + (kind === 'death' || kind === 'breath' ? 0.05 : 0.02)
    const voice = new Voice(mix, mix.cries, onset, pan, 1, 0.75, { ...where, locate: true })
    // Air and grass eat the ends of a voice. Far off only the middle is left.
    let into = voice.input
    if (metres > 18) {
      const thin = ctx.createBiquadFilter()
      thin.type = 'bandpass'
      const far = clamp((metres - 18) / 70)
      thin.frequency.value = 1250
      thin.Q.value = 0.25 + 0.75 * far
      thin.connect(into)
      into = thin
    }
    const level = gainNode(ctx, into, gain)
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = range(0.965, 1.035)
    source.connect(level)
    if (kind !== 'breath') voice.echo(0.05 + 0.13 * Math.min(1, metres / 40))
    mix.run(source, onset, buffer.duration / source.playbackRate.value, 0, voice)
    const cry = { kind, level, near: kind === 'breath' || where.behind ? 0 : clamp((32 - metres) / 14) * (kind === 'death' ? 1 : 0.6) }
    this.hurting.set(actor, cry)
    if (cry.near > (this.pain?.near ?? 0)) this.pain = cry
    this.balance()
    const ended = source.onended
    source.onended = () => {
      if (this.hurting.get(actor) === cry) this.hurting.delete(actor)
      if (this.pain === cry) this.pain = null
      this.balance()
      ended()
    }
  }

  // Decoded speech is large: a minute takes 11 MB. Keep the lines most
  // recently used or asked for and let the rest go.
  cacheLine(id) {
    if (!this.ctx || id === undefined) return
    const cache = this.voiceCache
    let audio = cache.get(id)
    if (audio) cache.delete(id)
    else {
      const ctx = this.ctx
      audio = fetch('/voices/' + id + '.mp3?v=5')
        .then(response => response.arrayBuffer())
        .then(data => ctx.decodeAudioData(data))
        .catch(() => {
          if (cache.get(id) === audio) cache.delete(id)
          return null
        })
    }
    cache.set(id, audio)
    if (cache.size > 180) cache.delete(cache.keys().next().value)
    return audio
  }

  // Calls a fight may need at any moment. Two at a time, behind everything else.
  warm(ids) {
    this.waiting = ids.filter(id => id !== undefined && !this.voiceCache?.has(id))
    if (!this.ctx || this.warming) return
    this.warming = 2
    const next = async () => {
      while (this.waiting.length && this.ctx) await this.cacheLine(this.waiting.shift())
      this.warming--
    }
    next()
    next()
  }

  // A shout across the field. It has a place, it never interrupts the story,
  // and three people at once is all that anyone can follow.
  async shout(id, actor, pan, gain, where) {
    if (!this.mix || this.stopped || !this.dialogueLevel && this.dialogueLevel !== undefined || gain < 0.05) return
    for (const call of this.calls) if (call.actor === actor) return
    if (this.calls.size > 2) return
    const { mix, ctx } = this
    const call = { actor, asked: ctx.currentTime }
    this.calls.add(call)
    const buffer = await this.cacheLine(id)
    if (!buffer || this.mix !== mix || this.stopped || ctx.currentTime - call.asked > 0.45) {
      this.calls.delete(call)
      return
    }
    const voice = new Voice(mix, mix.speech, ctx.currentTime, pan, 1, 0.9, { ...where, locate: true })
    call.level = gainNode(ctx, voice.input, gain)
    call.pan = voice.pan
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(call.level)
    voice.echo(0.12 * gain)
    mix.run(source, ctx.currentTime + (where?.metres ?? 0) / 343, buffer.duration, 0, voice)
    const ended = source.onended
    source.onended = () => {
      this.calls.delete(call)
      ended()
    }
    this.balance()
    return true
  }

  // Keep every call on the person who is making it. The story comes first.
  track(place) {
    const now = this.ctx?.currentTime
    for (const { actor, level, pan } of this.calls) {
      if (!level) continue
      const [side, gain] = place(actor)
      pan.setTargetAtTime(side, now, 0.06)
      level.gain.setTargetAtTime(gain * (this.line ? 0.42 : 1), now, 0.09)
    }
  }

  loop(name, key, pan, gain) {
    if (!this.mix || this.stopped || !this.levels[2]) return
    const now = this.ctx.currentTime
    let loop = this.mix.loops.get(key)
    if (!loop) this.mix.loops.set(key, loop = bed(this.mix, name))
    loop.until = now + 0.2
    fade(loop.voice.input, 0.5 * gain, 0.06)
    loop.voice.pan.setTargetAtTime(pan, now, 0.06)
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
    fade(this.cries, this.levels[2])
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
    for (const [key, loop] of this.mix.loops) {
      if (loop.until > now) continue
      fade(loop.voice.input, 0, 0.07)
      if (loop.until > now - 1) continue
      this.mix.loops.delete(key)
      loop.voice.keep = false
      for (const source of loop.sources) source.stop()
    }
    this.mix.enclose(this.enclosure)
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

  // Everything goes dull and far away, and something whistles in his head.
  deafen(amount, ring = 1) {
    if (!this.mix || this.stopped || !this.levels[2]) return
    const { ctx } = this, now = ctx.currentTime, length = 1.6 + 3.4 * amount
    const open = this.ears.frequency
    open.cancelScheduledValues(now)
    open.setValueAtTime(20000 * 0.018 ** amount, now)
    open.setValueAtTime(20000 * 0.018 ** amount, now + length * 0.25)
    open.exponentialRampToValueAtTime(20000, now + length)
    for (const [hz, level] of [[4180, 0.05], [5630, 0.022]]) {
      const tone = ctx.createOscillator(), amp = ctx.createGain()
      tone.frequency.value = hz
      amp.gain.setValueAtTime(0, now)
      amp.gain.linearRampToValueAtTime(level * amount * ring * this.levels[2], now + 0.06)
      amp.gain.exponentialRampToValueAtTime(0.00005, now + length)
      tone.connect(amp)
      amp.connect(this.presence)
      tone.start(now)
      tone.stop(now + length)
    }
  }

  // where: {front, behind, walker, span, hurt} from hearing.js.
  play(name, pan = 0, gain = 1, openBolt = false, metres = 0, flight = 0, where) {
    if (!this.mix || this.stopped || gain <= 0 || !this.levels[2]) return
    const { mix, ctx } = this
    if (this.voices[name]) {
      const onset = ctx.currentTime + flight + metres / 343
      const source = ctx.createBufferSource()
      source.buffer = this.voices[name]
      const voice = new Voice(mix, mix.effects, onset, pan, gain * .62, .8, where && { ...where, locate: metres > 0.8 })
      source.connect(voice.input)
      mix.run(source, onset, source.buffer.duration, 0, voice)
      return
    }
    // Under a dense volley the far and the small go first. What the player
    // does, and what they have to turn towards, always gets through.
    const busy = mix.sources.size
    if (busy > room(name, metres, where)) return
    effect(mix, name, ctx.currentTime + flight, pan, Math.min(gain, 3), this, openBolt, metres, where)
  }

  dispose() {
    this.stopLine()
    this.stopNeighbor()
    this.waiting.length = 0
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
    this.music = this.effects = this.master = this.presence = this.speech = this.cries = null
    this.voices = null
    this.timer = this.stopped = undefined
    this.blurred = false
  }
}
