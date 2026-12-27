import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {Sound} from '../src/audio.js'
import {Mission} from '../src/mission.js'
import {build} from '../src/world.js'
import {chapters} from '../src/story.js'
import {campBeat,campActing,speechPose} from '../src/acting.js'
import {actor} from '../src/cast.js'
import {View} from '../src/view.js'
import {Object3D,PerspectiveCamera,Vector3} from 'three'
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

// A player who reports immediately should still see both men during the interview.
const early=new Mission(build(4),4,()=>{})
Object.assign(early.p,{x:0,d:1.34})
early.interact()
for(let i=0;i<4*60;i++) early.update(1/60)
assert.equal(early.stage,1)
for(const actor of [early.tags.mentor,early.tags.lee]) assert.ok(actor.d>early.p.d+1)
early.finish()
assert.equal(early.queue.length,2)
assert.equal(early.queue[1],early.chapter.steps[1].lines[0])

const listener=new Mission(build(4),4,()=>{})
Object.assign(listener.p,{x:0,d:1.34})
listener.interact()
for(let i=0;i<15*60;i++){
  listener.update(1/60)
  assert.notEqual(listener.queue[0],listener.chapter.steps[0].lines[2])
}

// The next objective activates before Dong-wook tells his joke.
const camp=new Mission(build(4),4,()=>{})
camp.skipExchange()
Object.assign(camp.p,{x:-.4,d:1.43})
const {mentor,lee}=camp.tags
const start=[mentor.x,mentor.d,lee.x,lee.d]
camp.finish()
for(let i=0;i<60;i++) camp.update(1/60)
assert.equal(camp.stage,1)
assert.equal(campActing(camp,mentor,campBeat(camp)).focus,lee)
camp.skip()
for(let i=0;i<110;i++) camp.update(1/60)
const listening=campActing(camp,lee,campBeat(camp))
assert.equal(listening.listening,true)
assert.equal(listening.smile,1)
assert.deepEqual([mentor.x,mentor.d,lee.x,lee.d],start)
camp.skipExchange()
assert.equal(campBeat(camp),undefined)

// Keep the grasp on the binding and both soles planted across a slope.
const rig=actor('lee',lee.seed)
const field={elevation:(x,d)=>x*.21+d*.09}
const gait={index:5,speed:0,length:0,run:0,forward:1,across:0,dx:0,dz:0,turn:0,spin:0,bank:0}
const cuff=rig.getObjectsByProperty('name','Cuff')[1]
const jacket=rig.getObjectByName('Jacket')
const grasp=()=>jacket.worldToLocal(cuff.localToWorld(new Vector3(0,-.31,0)))
for(let i=0;i<60;i++) rig.userData.pose({gait,field,time:i/60,pace:0,acting:listening})
assert.ok(grasp().distanceTo(new Vector3(.058,.35,.163))<.02)
for(const shoe of rig.getObjectsByProperty('name','Shoe')){
  const sole=shoe.localToWorld(new Vector3(0,-.075,0))
  assert.ok(Math.abs(sole.y+.015-field.elevation(sole.x,-sole.z))<.005)
}
camp.say(camp.chapter.steps[2].lines)
// A last sighting may still draw the squad up the road after the kill.
Object.assign(lee.mind,{search:{x:0,d:12},seenUntil:camp.clock+3})
for(let i=0;i<30;i++) camp.update(1/60)
assert.deepEqual([lee.x,lee.d],start.slice(2))
const post=lee.command={x:lee.x,d:lee.d,until:camp.clock+15}
lee.mind.lastSeen=lee.mind.search
camp.update(1/60)
assert.equal(lee.mind.post,post)
assert.equal(lee.aim,0)
assert.deepEqual([lee.x,lee.d],start.slice(2))
const acting=campActing(camp,lee,campBeat(camp))
for(let i=60;i<120;i++) rig.userData.pose({gait,field,time:i/60,pace:0,acting})
assert.ok(grasp().z>.4)
// Use the renderer's actual pose inputs. A final shot used to hold the
// rifle at eye level for the first second of the hands line.
const view=Object.assign(Object.create(View.prototype),{
  index:4,field:camp.field,camera:new PerspectiveCamera(),options:{quality:1},
  actors:new Map(),replayCast:new Map(),art:{},ground:{update(){}},
  actorParts:a=>({obj:a===lee?rig:actor(a.role,a.seed,a.activity),shade:new Object3D()})
})
camp.people=[lee]
camp.locals=[{role:'man',seed:10,ambient:true,hp:100,side:0,x:0,d:5,yaw:0,walk:0}]
camp.speaker=lee
camp.lineTime=0
lee.shotAt=camp.clock
lee.mind.reloadUntil=camp.clock+2
for(let i=0;i<=40;i++){
  camp.lineTime=i/60
  camp.clock=lee.shotAt+camp.lineTime
  lee.fire=Math.max(0,1-6*camp.lineTime)
  view.people(camp,camp.clock,1/60)
}
assert.ok(grasp().distanceTo(new Vector3(.134,.365,.446))<.04)
const muzzle=rig.getObjectByName('Tip').getWorldPosition(new Vector3())
assert.ok(jacket.worldToLocal(muzzle).y<.2)
// Ambient residents have no wound field when they switch to a close rig.
const resident=view.actors.get(camp.locals[0]).obj
assert.ok(Number.isFinite(resident.getObjectByName('Jacket').rotation.x))
resident.userData.dispose()
rig.userData.dispose()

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
console.log('Chapter openers, first-frame delays, restarts and speech cancellation passed')
