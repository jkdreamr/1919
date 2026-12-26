import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {Sound} from '../src/audio.js'
import {Mission} from '../src/mission.js'
import {build} from '../src/world.js'
import {chapters} from '../src/story.js'
import recordings from '../src/voiceMap.json' with {type:'json'}

// Simulate a busy renderer. The audio clock runs during the first draw
// while the mission and its subtitle timeout are frozen on the first frame.
const starts = []
const ctx = {currentTime: 0, createGain: node, createBufferSource: node, createStereoPanner: node}
function node() {
  return {
    context: ctx,
    gain: {cancelScheduledValues(){}, setTargetAtTime(){}},
    pan: {},
    connect(){},
    disconnect(){},
    start(){ starts.push(this.buffer.id) },
    stop(){ this.stopped = true }
  }
}
const sound = new Sound()
Object.assign(sound, {
  ctx, mix: {speech: {gate: node(), room: node()}},
  music: node(), effects: node(), presence: node(),
  async cacheLine(id) {
    return {id, sampleRate: 1000, duration: 1, getChannelData: () => new Float32Array(1000)}
  }
})

for (const [index, chapter] of chapters.entries()) {
  const mission = new Mission(build(index), index, () => {})
  assert.equal(mission.queue[0], chapter.intro[0])
  for (const line of chapter.intro) {
    assert.equal(mission.queue[0], line)
    const [id] = recordings[line.split('|')[1]]
    assert.ok(statSync('public/voices/' + id + '.mp3').size > 0)
    const loading = sound.speak(id)
    ctx.currentTime += 12
    await loading
    assert.deepEqual(starts.splice(0), [id], line)
    sound.line.source.onended()
    mission.skip()
  }
}

// Sprinting through the procession can reach the next objective while
// Jun-seo is still answering the printer's daughter, even during pursuit.
const march = new Mission(build(1), 1, () => {}, {stage: 3})
const [, reply] = march.objective.lines
march.finish()
march.skip()
march.playingLine = reply
for (let frame = 0; frame < 90; frame++) march.update(1/60)
assert.equal(march.objective.event, 'arrest')
march.pursuit = 4
const elapsed = march.lineTime
march.finish()
assert.deepEqual(march.queue, [reply, ...march.objective.lines])
assert.equal(march.lineTime, elapsed)
for (let frame = 0; frame < 270; frame++) march.update(1/60)
assert.equal(march.queue[0], reply)
march.playingLine = null
for (let frame = 0; frame < 60; frame++) march.update(1/60)
assert.equal(march.queue[0], march.objective.lines[0])
assert.equal(march.escorting, true)
march.skip()
assert.equal(march.queue[0], march.objective.lines[1])
assert.equal(march.escorting, false)

// A restart can request the same cached recording before the first
// request resolves. Only the new request may install a source.
const old = sound.speak(0)
sound.stopLine()
const restart = sound.speak(0)
await Promise.all([old, restart])
assert.deepEqual(starts.splice(0), [0])
const pending = sound.speak(1)
sound.stopLine()
await pending
assert.deepEqual(starts, [])
assert.equal(sound.line, null)
assert.equal(sound.pendingLine, null)
console.log('Chapter openers, first-frame delays, restarts and speech cancellation passed')
