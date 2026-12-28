import assert from 'node:assert/strict'
import {Advice,again,quietFor,readFor} from '../src/advice.js'
import {statSync} from 'node:fs'
import {Sound} from '../src/audio.js'
import {Mission} from '../src/mission.js'
import {build} from '../src/world.js'
import {chapters} from '../src/story.js'
import {mapOf,order} from '../src/campaign.js'
import {speechPose} from '../src/acting.js'
import {takeOf} from '../src/takes.js'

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

// Whatever a chapter opens with waits for its voice and is heard whole, however
// long the first picture takes to draw.
for (const part of order.filter(part => typeof part === 'number' && part !== 5)) {
  const mission = new Mission(build(mapOf(part), null, chapters[part].ground ?? false), part, () => {})
  for (let i = 0; i < 3; i++) {
    const line = mission.queue[0]
    if (!line) break
    const take = takeOf(line)
    // A line without words has nothing to play.
    if (!line.split('|')[1].match(/[가-힣ぁ-ん]/)) { mission.skip(); continue }
    assert.ok(take && statSync('public/voices/' + take[0] + '.mp3').size > 0, 'no voice: ' + line)
    const loading = sound.speak(take[0])
    ctx.currentTime += 12
    await loading
    assert.deepEqual(starts.splice(0), [take[0]], line)
    sound.line.source.onended()
    mission.skip()
  }
}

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

// Padding and pauses cannot advance the vowel sequence.
const samples=new Float32Array(1000)
samples.fill(.4,100,300)
samples.fill(.4,700,900)
const take={start:10,source:{buffer:{sampleRate:1000,getChannelData:()=>samples}}}
const shape=time=>speechPose(take,'Dong-wook|우 이|',10+time)?.shape
assert.ok(shape(.2)>0)
assert.equal(shape(.4),shape(.6))
assert.ok(shape(.8)<0)
assert.equal(shape(1),undefined)
// A line of help goes once it has been read, comes back when it says something
// new or nobody gets any further, and keys and counts stay where they are.
const advice=new Advice()
assert.equal(advice.show('The road is watched',10),'The road is watched')
assert.equal(advice.show('The road is watched',10+readFor-.1),'The road is watched')
assert.equal(advice.show('The road is watched',10+readFor+.1),'')
assert.equal(advice.show('The road is watched',10+readFor+quietFor+1),'The road is watched')
assert.equal(advice.show('The road is watched',10+readFor+quietFor+again+1),'')
assert.equal(advice.show('They have seen you',80),'They have seen you')
assert.equal(advice.show('They have seen you',20),'They have seen you','after going back to a save')
for(const text of ['Hold E to read','A and D to pull the rope','━ ● ━ ━','2 of 4 across','C to crouch']){
  advice.show(text,100)
  assert.equal(advice.show(text,130),text)
}
console.log('Chapter openers, first-frame delays, restarts and speech cancellation passed')
