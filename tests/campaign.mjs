import {inView} from '../src/arrivals.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Mesh,Raycaster,Vector3} from 'three'
import {coverGranite} from '../src/coverGranite.js'
import {prepareHands} from '../src/handMesh.js'
import {Mission} from '../src/mission.js'
import {Battle} from '../src/battle.js'
import {Breakthrough,Front,fronts,seriesTime} from '../src/front.js'
import {chapters} from '../src/story.js'
import {alarmBell,build} from '../src/world.js'
import {Field,distance,bearing,random,rifleHeight} from '../src/field.js'
import {hands} from '../src/cast.js'

prepareHands(Uint8Array.from(readFileSync('public/hands.bin')).buffer)
// Check the actual rotations sent to Art against the field's bullet and
// visibility queries. Isolate each stone from neighbouring trees and walls.
{
  const mesh=new Mesh(coverGranite())
  const ray=new Raycaster()
  const noop=()=>{}
  for(const [index,count] of [[4,15],[5,8],[6,4]]){
    const stones=[]
    const map=build(index,{
      tree:noop,shadow:noop,crop:noop,wire:noop,glow:noop,lamp:noop,sign:noop,
      fires:[],steam:[],chimneys:[],
      shape(type,...args){if(type==='coverGranite') stones.push(args)}
    })
    assert.equal(stones.length,count)
    for(const [x,y,d,w,h,l,,yaw] of stones){
      const block=map.blocks.find(b=>b.intersect && Math.abs(b.left+b.right-2*x)<1e-6 && Math.abs(b.start+b.end-2*d)<1e-6)
      const field=new Field(100,100,-10)
      const [width,depth]=h===1.7?[1.7,2.25]:[2.35,2.24]
      const expected=field.block(x,d,width,depth,h)
      const {intersect,...bounds}=block
      assert.deepEqual(bounds,expected)
      expected.intersect=intersect
      mesh.position.set(x,y,-d)
      mesh.rotation.y=yaw
      mesh.scale.set(w,h,l)
      mesh.updateMatrixWorld()
      const vertices=mesh.geometry.attributes.position
      const peak=new Vector3(0,0,0)
      for(let i=0;i<vertices.count;i++){
        const vertex=new Vector3().fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld)
        if(vertex.y>peak.y) peak.copy(vertex)
      }
      function check(a,b){
        const direction=b.clone().sub(a)
        const range=direction.length()
        ray.set(a,direction.normalize())
        ray.far=range
        const hit=ray.intersectObject(mesh)[0]
        const impact={surface:'soil'}
        const t=field.ray(a.x,-a.z,a.y,direction.x,-direction.z,direction.y,range,0,impact)
        assert.ok(Math.abs(t-(hit?.distance??range))<.0001)
        assert.equal(impact.surface,hit?'stone':'soil')
        assert.equal(field.visible({x:a.x,d:-a.z},{x:b.x,d:-b.z},a.y,b.y),!hit)
      }
      check(new Vector3(x,4,-d),new Vector3(x,.1,-d))
      check(new Vector3(x-2,2.5,-d+2),new Vector3(x+1,.3,-d-1))
      for(const height of [peak.y-.001,peak.y+.001]){
        check(new Vector3(peak.x-3,height,peak.z),new Vector3(peak.x+3,height,peak.z))
      }
      const edge=block.right+.2
      assert.equal(field.open(edge,d,.34),false)
      assert.equal(field.ray(edge,d-3,.25,0,1,0,6),6)
      assert.ok(field.ray(edge,d-3,.25,0,1,0,6,.339)<3)
      assert.equal(field.exposedPlayer({x,d:d-8},{x,d:d+1.8,y:1.01,yaw:Math.PI},rifleHeight),null)
    }
  }
}
Math.random=random(2719)
assert.deepEqual(build(0).blocks,build(3).blocks)
for(const index of [4,5,6]){
  const field=build(index)
  const game=new Mission(field,index,()=>{},{stage:0,pose:[-2,3,0,0]})
  assert.ok(field.open(game.p.x,game.p.d))
  assert.ok(field.open(game.tags.mentor.x,game.tags.mentor.d))
  for(const d of [3,38,71]){
    assert.ok(!field.open(-2,d))
    assert.ok(field.visible({x:-2,d:d-2},{x:-2,d:d+2},1.3,1.3))
  }
}
for(const [index,c] of chapters.entries()){
  const field=build(index)
  let save,deaths=0,shots=0,seconds=0,allies=0
  const output=(e,a)=>{
    if(e==='save') save=a
    if(e==='shot'||e==='pistol') shots++
    if(e==='ally') allies++
  }
  let m=new Mission(field,index,output)
  const seen=new Set()
  const idle={aim:false,run:false,crouch:false,right:0,forward:0}
  while(!m.done&&seconds<650){
    const p=m.p
    if(!p.hp){
      deaths++
      m=new Mission(field,index,output,save)
      continue
    }
    assert.ok(field.open(p.x,p.d))
    const step=m.objective
    if(!seen.has(m.stage)){
      seen.add(m.stage)
      const restored=new Mission(field,index,()=>{},save)
      assert.deepEqual(restored.objective,step)
      assert.equal(restored.kind,m.kind)
      if(step.waves){
        const unprotected=new Mission(field,index,()=>{},save)
        for(let i=0;i<600&&unprotected.p.hp;i++) unprotected.update(1/30,idle)
      }
    }
    const input={...idle}
    if(m.choosing) m.sendCourier('father')
    if(m.lesson) input.interact=true
    if(m.canInteract){
      if(!step.waves&&m.near){
        input.interact=true
        m.interact()
      }
      else{
        const target=step.waves?m.target:step
        if(target){
          if(step.waves&&field.visible(p,target,p.y,1.16)){
            p.yaw=bearing(p,target)
            p.pitch=Math.atan2(1.16-p.y,distance(p,target))
            input.fire=true
          }else{
            p.yaw=bearing(p,field.route(p,target))
            input.forward=1
            input.run=!!(m.race||m.carrying||m.panic!==undefined)
          }
        }
      }
    }
    m.update(1/30,input)
    seconds+=1/30
  }
  console.log(c.name, Math.round(seconds)+'s',{deaths,shots,allies,objectives:seen.size})
  assert.ok(m.done,JSON.stringify([m.objective,m.p,m.target?.x,m.target?.d]))
  assert.equal(seen.size,c.steps.length)
}

// Standing in the open is safe in the market, dangerous after the crackdown.
for(const [index,stage,x,d] of [[0,6,-1.8,42],[1,1,0,24],[1,2,0,24]]){
  let injuries=0
  const game=new Mission(build(index),index,name=>{
    if(name==='hurt') injuries++
  },{stage,pose:[x,d,0,0]})
  for(let i=0;i<720 && game.p.hp;i++) game.update(1/60)
  if(index===1 && stage===2){
    assert.ok(injuries>=4)
    assert.equal(game.p.hp,0)
    assert.ok(game.travelBlocked)
  }else{
    assert.equal(injuries,0)
    assert.equal(game.p.hp,100)
  }
}

const crowd=new Mission(build(1),1,()=>{})
for(let frame=0;frame<600;frame++){
  crowd.update(1/60,{forward:1,right:0,crouch:false,aim:false,run:false})
  const actors=[crowd.p,...crowd.locals,...crowd.people]
  for(let i=0;i<actors.length;i++){
    for(let j=i+1;j<actors.length;j++){
      const gap=distance(actors[i],actors[j])
      assert.ok(gap>(i===0?.68:.54),'Overlapping people in the procession')
    }
  }
}
assert.ok(crowd.p.d>18,'The crowd blocked the road')

const idle={forward:0,right:0,crouch:false,aim:false,run:false}
const scene=new Mission(build(6),6,()=>{},{stage:0,pose:[0,5,0,0]})
scene.skip()
scene.interact()
const {toddler,officer,bereaved}=scene.tags
assert.equal(scene.queue.length,7)
while(scene.queue.length>4) scene.skip()
for(let frame=0;frame<120;frame++){
  scene.update(1/60,idle)
  assert.ok(!toddler.hidden && !officer.hidden && !bereaved.hidden && !scene.black)
  if(frame===15) assert.ok(toddler.down>0 && toddler.down<1)
}
assert.ok(toddler.down===1 && toddler.wound && bereaved.seated)
const later=new Mission(scene.field,6,()=>{},{stage:1,pose:[0,5,0,0]})
assert.ok(later.tags.toddler.down===1 && later.tags.bereaved.seated && later.tags.officer.hidden)
const delivery=new Mission(build(0),0,()=>{},{stage:6,pose:[-1.94,42,0,0]})
assert.ok(delivery.carrying)
for(let i=0;i<240;i++) delivery.update(1/60,{...idle,crouch:true})
assert.equal(delivery.suspicion,0)
assert.equal(delivery.p.hp,100)
for(let i=0;i<600;i++) delivery.update(1/60,idle)
assert.equal(delivery.pursuit,0)
assert.equal(delivery.suspicion,0)
assert.equal(delivery.p.hp,100)
delivery.pursuit=3
delivery.p.hp=78
const health=delivery.p.hp
delivery.sinceHit=5
delivery.update(1/60,idle)
assert.equal(delivery.p.hp,health,'Regenerated while pursued')

const family=new Mission(build(0),0,()=>{})
family.skip()
Object.assign(family.p,{x:-.52,d:-.6})
family.interact()
const openingLine=family.queue[0]
family.playingLine=openingLine
for(let i=0;i<225;i++) family.update(1/60,idle)
assert.equal(family.queue[0],openingLine,'Interrupted a voice lagging behind the game clock')
family.playingLine=null
family.update(1/60,idle)
assert.notEqual(family.queue[0],openingLine,'Reply did not start when the line finished')
assert.ok(family.locked && family.bite && !family.sharedRice)
while(family.queue.length>2) family.skip()
assert.ok(family.canShare)
family.interact()
assert.ok(!family.canShare && !family.sharedRice)
for(let i=0;i<36;i++) family.update(1/60,idle)
assert.ok(family.sharedRice && family.stage===0)
family.skip()
for(let i=0;i<55;i++) family.update(1/60,idle)
assert.ok(family.queue.length && family.canInteract && !family.locked)
assert.equal(family.stage,1)
assert.ok(family.travelBlocked)
let raceSave
const race=new Mission(build(0),0,(event,data)=>{
  if(event==='save') raceSave=data
},{stage:1,pose:[.15,4.9,0,0]})
race.interact()
for(let i=0;i<300;i++) race.update(1/60)
assert.match(race.raceResult,/Eun-ji beat you/)
assert.ok(race.tags.sister.d>15)
const sprint=new Mission(build(0),0,()=>{},raceSave)
assert.ok(sprint.race)
for(let i=0;i<180 && sprint.race;i++){
  sprint.p.yaw=bearing(sprint.p,sprint.objective)
  sprint.update(1/60,{...idle,forward:1,run:true})
}
assert.match(sprint.raceResult,/You reached the fence first/)

const fence=new Mission(build(0),0,()=>{},{stage:2,pose:[-1.6,15,0,0]})
for(let i=0;i<40;i++) fence.update(1/60,{...idle,interact:true})
assert.ok(fence.hold>0 && !fence.complete)
assert.equal(fence.queue[0],fence.objective.lines[0])
fence.update(1/60,idle)
assert.equal(fence.hold,0)
for(let i=0;i<73;i++) fence.update(1/60,{...idle,interact:true})
assert.ok(fence.complete)
assert.ok(!fence.queue.slice(1).includes(fence.objective.lines[0]))
console.log('Patrol damage, concealment, crowd spacing, walk-and-talk and hold interactions passed')

const lesson=new Mission(build(0),0,()=>{},{stage:4,pose:[1,35,.7,0]})
const fields=chapters[0].steps[3]
lesson.say(fields.lines)
lesson.walkAndTalk=true
lesson.interact()
assert.deepEqual(lesson.queue.slice(0,2),fields.lines.slice(0,2))
assert.ok(lesson.locked&&lesson.travelBlocked)
while(lesson.queue[0]!==lesson.objective.lines[0]){
  assert.ok(lesson.queue.length && !lesson.lesson)
  lesson.skip()
}
assert.ok(!lesson.lesson)
lesson.skip()
assert.equal(lesson.queue[0],lesson.objective.lines[1])
assert.ok(lesson.lesson)
lesson.trace('D')
assert.equal(lesson.lesson.count,0)
for(const key of 'SDDSDSSD') lesson.trace(key)
assert.equal(lesson.lesson.count,8)
for(let frame=0;frame<61;frame++) lesson.update(1/60)
assert.equal(lesson.stage,5)
assert.ok(!lesson.lesson)

let gateSave,deliveryTime
const pose=[-1.92,42,0,0]
const courier=new Mission(build(0),0,(name,data)=>{
  if(name==='save') gateSave=data
  if(name==='delivery') deliveryTime=data
},{stage:6,pose})
for(const [id,x,d] of [['cloth',2.1,47],['rice',-2.7,55]]){
  Object.assign(courier.p,{x,d})
  assert.equal(courier.recipient.id,id)
  courier.interact()
  assert.ok(!courier.recipient)
  for(let frame=0;frame<65;frame++) courier.update(1/60,{...idle,crouch:true})
  assert.ok(courier.tags[id].copy)
  assert.deepEqual(gateSave.pose,pose)
}
const retry=new Mission(build(0),0,()=>{},gateSave)
assert.ok(retry.tags.cloth.copy&&retry.tags.rice.copy)
assert.equal(retry.deliveryStart,undefined)
Object.assign(courier.p,{x:0,d:60})
courier.interact()
assert.ok(Math.abs(deliveryTime-130/60)<.001)
const march=new Mission(build(1),1,()=>{},null,[...retry.invited])
assert.ok(march.tags.cloth.flag&&march.tags.rice.flag)
assert.equal(crowd.tags.cloth,undefined)
march.skip()
// Let Min-jae walk into the procession before placing Jun-seo beside him.
for(let frame=0;frame<240;frame++) march.update(1/60,idle)
Object.assign(march.p,{x:0,d:11})
march.interact()
for(let frame=0;frame<70;frame++) march.update(1/60,{...idle,fire:true})
assert.ok(march.flagLift>.95&&march.cheerUntil>march.clock)

const signals=[]
const cell=new Mission(build(2),2,(event,from)=>{
  if(event==='knock') signals.push(from)
},{stage:2,pose:[-1.7,15,0,0]})
for(let frame=0;frame<95;frame++) cell.update(1/60,idle)
assert.deepEqual(signals,Array(3).fill(cell.tags.cell3))
for(let frame=0;frame<95;frame++) cell.update(1/60,{...idle,interact:true})
assert.deepEqual(signals.slice(3),[null,null,null])
assert.ok(cell.complete && cell.queue[0].startsWith('Jun-seo|'))

for(const activity of ['assist','bury','cover','fence']){
  const rig=hands(activity)
  if(activity==='fence') rig.userData.pose({action:.5,knot:new Vector3(0,-.1,-.54)})
  rig.traverse(node=>{
    if(!node.isMesh) return
    node.geometry.computeBoundingSphere()
    assert.ok(node.geometry.boundingSphere.radius<.6,activity+' hand geometry extends beyond the sleeve')
  })
  rig.userData.dispose()
}
const sounds=[]
const burial=new Mission(build(3),3,name=>sounds.push(name),{stage:5,pose:[1.8,20,0,0]})
burial.interact()
for(let i=0;i<310;i++) burial.update(1/60)
assert.ok(burial.done)
assert.equal(sounds.filter(name=>name==='soil').length,2)
for(const [stage,pose] of [[3,[-3,19,0,0]],[5,[-1,38,0,0]]]){
  const camp=new Mission(build(4),4,()=>{},{stage,pose})
  const initial=camp.kind
  camp.interact()
  while(camp.queue.length>2) camp.skip()
  if(stage===3) assert.equal(camp.unfoldAt,camp.clock)
  assert.equal(camp.kind,'')
  while(camp.queue.length) camp.skip()
  if(stage===5){
    assert.ok(camp.choosing)
    for(let i=0;i<30*24;i++) camp.update(1/24,idle)
    for(const actor of [camp.tags.mentor,camp.tags.lee]){
      assert.ok(distance(actor,camp.supperSeat(actor))<.5,'Companion left the meal during courier selection')
    }
    camp.sendCourier('minjae')
    assert.ok(camp.queue[0].includes('Min-jae'))
    while(camp.queue.length) camp.skip()
    const resumed=new Mission(build(4),4,()=>{},camp.saved)
    const mountains=new Mission(build(5),5,()=>{},null,[],resumed.destination)
    assert.ok(mountains.linesForStep(mountains.objective)[0].includes('Min-jae'))
  }
  for(let i=0;i<210;i++) camp.update(1/60)
  assert.equal(camp.stage,stage+1)
  assert.equal(camp.kind,initial)
  assert.equal(camp.statementAt,null)
}

const pass=build(5)
const crossing=new Mission(pass,5,()=>{},{stage:3,pose:[0,25,0,0]})
assert.ok(crossing.pending)
const originalCount=crossing.alive.length
const focus={...idle,aim:true,run:true}
assert.equal(crossing.focusTime(.1,focus),.1)
for(let frame=0;frame<165;frame++) crossing.focusTime(1/60,focus)
assert.equal(crossing.slow,false)
for(let frame=0;frame<440;frame++) crossing.focusTime(1/60,idle)
assert.equal(crossing.focus,1)
crossing.p.cooldown=.08
crossing.p.pitch=1
crossing.trigger()
assert.equal(crossing.ammo.long,6)
for(let frame=0;frame<10;frame++) crossing.update(1/60)
assert.equal(crossing.ammo.long,5)
crossing.reloadKey()
for(let frame=0;frame<60;frame++) crossing.update(1/60)
crossing.focus=.2
crossing.reloadKey()
assert.ok(crossing.reload<.9)
assert.equal(crossing.focus,.2)
for(let frame=0;frame<60;frame++) crossing.update(1/60)
assert.equal(crossing.ammo.long,6)
Object.assign(crossing.p,{x:0,d:37})
crossing.update(1/60)
assert.equal(crossing.pending,0)
assert.equal(crossing.alive.length,originalCount)
assert.ok(crossing.fighting)

const company=new Mission(pass,5,()=>{},{stage:5,pose:[0,43,0,0]})
const assist={...idle,interact:true}
for(let frame=0;frame<36;frame++) company.update(1/60,assist)
company.update(1/60)
assert.equal(company.helpTime,0)
assert.ok(company.pending)
for(let frame=0;frame<70;frame++) company.update(1/60,assist)
assert.ok(company.tags.casualty.down>0 && company.tags.casualty.down<1)
assert.equal(company.pending,0)
for(const enemy of company.alive) enemy.hp=0
for(let frame=0;frame<60;frame++) company.update(1/60)
assert.equal(company.stage,6)
const retreat=new Mission(pass,5,()=>{},company.saved)
assert.equal(retreat.tags.casualty.side,1)
assert.equal(retreat.tags.casualty.down,0)
assert.ok(retreat.tags.casualty.bandaged)

for(const hz of [24,60,120]){
  for(const savedFighter of [true,false]){
    for(const stopSignal of [true,false]){
      const calls=[]
      const battle=new Mission(pass,5,(event,a)=>{if(event==='signal') calls.push(a)},
        {stage:7,pose:[-.2,32,Math.PI,0],savedFighter})
      for(const enemy of battle.alive) enemy.hp=0
      for(let frame=0;frame<3*hz && battle.round===1;frame++) battle.update(1/hz)
      assert.equal(battle.rearPatrol.length,3)
      assert.ok(battle.rearPatrol.every(a=>a.d>=battle.p.d+13))
      assert.equal(battle.alive.filter(a=>a.d<battle.p.d).length,5)
      assert.equal(battle.signalWindow,savedFighter?9:7)
      assert.equal(battle.covering,savedFighter)
      const caller=battle.rearPatrol[2]
      for(const enemy of battle.alive) if(enemy!==caller) enemy.hp=0
      battle.update(1/hz)
      assert.equal(battle.round,2)
      battle.clock=battle.signalAt-.5/hz
      if(stopSignal) caller.hp=0
      battle.update(1/hz)
      assert.equal(battle.rearCalled,!stopSignal)
      assert.equal(calls.length,stopSignal?0:1)
      if(!stopSignal) assert.equal(calls[0],caller)
      caller.hp=0
      battle.spawn()
      assert.equal(battle.round,3)
      assert.equal(battle.alive.filter(a=>a.d>battle.p.d).length,stopSignal?0:3)
      assert.equal(battle.alive.filter(a=>a.d<battle.p.d).length,5)
      const retry=new Mission(pass,5,()=>{},battle.saved)
      assert.equal(retry.round,1)
      assert.deepEqual(retry.wave,[8,8])
      assert.equal(retry.savedFighter,savedFighter)
    }
  }
}

const lastLesson=new Mission(build(6),6,()=>{},{stage:8,pose:[-1,70,0,0]})
lastLesson.interact()
while(lastLesson.queue.length) lastLesson.skip()
assert.ok(lastLesson.lesson.finale)
for(const key of 'SDDSSSD') lastLesson.trace(key)
for(let frame=0;frame<62 && !lastLesson.done;frame++) lastLesson.update(1/60)
assert.ok(lastLesson.done)
console.log('Focus, buffered clicks, reload timing, valley crossing, rescued fighter and Mi-na’s lesson passed')

const farewell=new Mission(build(5),5,()=>{},{stage:8,pose:[.1,34.4,1,-.63]})
farewell.interact()
farewell.skip()
assert.equal(farewell.coveredAt,farewell.clock)
assert.ok(farewell.tags.lee.down>.8)
while(farewell.queue.length>1) farewell.skip()
assert.equal(farewell.tags.lee.down,1)
farewell.skip()
for(let i=0;i<40;i++) farewell.update(1/60)
const valley=new Mission(build(5),5,()=>{},farewell.saved)
assert.equal(valley.stage,9)
assert.equal(valley.tags.lee.down,1)
assert.ok(valley.coveredAt<0)

const rescue=new Mission(build(6),6,()=>{},{stage:5,pose:[-.12,43.46,1.22,0]})
assert.ok(rescue.field.open(rescue.p.x,rescue.p.d))
const equipped=rescue.kind
rescue.interact()
assert.ok(rescue.travelBlocked)
assert.equal(rescue.kind,'')
Object.assign(rescue.p,{x:-2.6,d:54})
assert.ok(rescue.escortBehind&&!rescue.near)
for(let i=0;i<600&&rescue.stage===5;i++) rescue.update(1/60)
assert.equal(rescue.stage,6)
assert.ok(rescue.fighting&&!rescue.refuge)
assert.equal(rescue.kind,equipped)
for(let round=1;round<=3;round++){
  for(const enemy of rescue.alive) enemy.hp=0
  rescue.update(1/60)
  assert.equal(rescue.families.length,round)
  const family=rescue.families.at(-1)
  assert.ok(family.every(person=>person.d>54))
  for(let n=0;n<280 && rescue.round===round;n++) rescue.update(1/60)
  assert.equal(rescue.round,round+1)
  assert.ok(family.every(person=>person.d<54 && person.crossed),'The family did not get past the lanterns')
}
const shelter=new Mission(build(6),6,()=>{},{stage:7,pose:[-2.6,54,0,0]})
assert.ok(shelter.tags.elder.d<54)
assert.equal(shelter.families.flat().length,6)
assert.ok(shelter.families.flat().every(person=>person.d<54 && person.crossed))
// Survivors used to stand shoulder to shoulder across the route to Seong-ho.
for(const rate of [40,120]){
  for(const x of [-5,-3,-1.5,0,2]){
    const road=new Mission(shelter.field,6,()=>{},{stage:7,pose:[x,54.5,0,0]})
    for(let n=0;n<6*rate && !road.near;n++){
      road.p.yaw=bearing(road.p,road.field.route(road.p,road.objective))
      road.update(1/rate,{...idle,forward:1})
    }
    assert.ok(road.near,`Survivors blocked the road from x=${x} at ${rate} Hz`)
  }
}
console.log('Chalk, dialogue continuity, merchant invitations, flag and lantern escort passed')

for(const front of fronts){
  const field=build(front.index)
  let game=new Front(field,front,()=>{})
  let retries=0,signals=0
  for(let frame=0;frame<9000 && !game.done;frame++){
    if(!game.p.hp){
      game=new Front(field,front,()=>{},game.stage,game.checkpointTime,game.splits)
      retries++
    }
    const input={...idle}
    const p=game.p
    const target=game.marker
    if(game.near){
      input.interact=true
    }else if(target){
      if(game.signaled && field.visible(p,target,p.y,1.16)){
        p.yaw=bearing(p,target)
        p.pitch=Math.atan2(1.16-p.y,distance(p,target))
        input.fire=true
      }else{
        p.yaw=bearing(p,field.route(p,target))
        input.forward=1
        input.run=true
      }
    }
    const signaling=game.near,stage=game.stage
    game.update(1/30,input)
    if(signaling && !game.near && (game.signaled||game.stage!==stage)) signals++
  }
  assert.ok(game.done,JSON.stringify([front.name,game.stage,game.p.x,game.p.d,
    game.contact.x,game.contact.d,game.alive.length,retries]))
  assert.ok(signals>=front.steps.length)
  assert.equal(game.splits.length,front.steps.length)
  console.log(front.name,{signals,retries})
}

const runner=new Front(pass,fronts[1],()=>{})
const run={...idle,forward:1,run:true}
for(let i=0;i<30;i++) runner.update(1/60,run)
runner.update(1/60,{...run,crouch:true})
assert.ok(runner.p.slide>0)
const slideStart={...runner.p}
for(let i=0;i<36;i++) runner.update(1/60,{...idle,crouch:true})
assert.equal(runner.p.slide,0)
assert.ok(distance(slideStart,runner.p)>1)
assert.ok(runner.p.crouch>.95)
runner.deadline=runner.clock+.2
for(let i=0;i<16;i++) runner.update(1/60,idle)
assert.equal(runner.round,2)
assert.equal(runner.pending,0)
assert.equal(runner.respite,0)
runner.signal()
assert.ok(!runner.covering)
const earlyDispatch=new Front(pass,fronts[1],()=>{})
earlyDispatch.signal()
assert.equal(earlyDispatch.pending,0)
assert.ok(earlyDispatch.covering)
assert.equal(earlyDispatch.coverUntil,earlyDispatch.clock+5)
for(const enemy of earlyDispatch.alive) enemy.hp=0
earlyDispatch.update(1/60,idle)
assert.equal(earlyDispatch.stage,1)
assert.ok(!earlyDispatch.covering)
console.log('Sprint slide, dispatch deadline and squad cover passed')

for(const rate of [24,60,120]){
  const dt=1/rate
  const jump=new Battle(new Field(),4,()=>{})
  for(let i=0;i<rate/2;i++) jump.tick(dt,run)
  const start=jump.p.d
  jump.tick(dt,{...run,jump:true})
  jump.p.yaw=Math.PI
  let apex=0
  for(let i=0;i<rate && jump.p.jump;i++){
    apex=Math.max(apex,jump.p.jump)
    jump.tick(dt,run)
  }
  assert.ok(apex>.51 && apex<.54)
  assert.ok(jump.p.d-start>2 && jump.p.d-start<2.5)
  assert.equal(jump.p.jump,0)
  const vault=new Battle(build(4),4,()=>{})
  Object.assign(vault.p,{x:1.6,d:40.85,cooldown:0})
  vault.tick(dt,{...run,jump:true,fire:true})
  assert.ok(vault.vault)
  for(let i=0;i<rate && vault.vault;i++){
    vault.trigger()
    assert.equal(vault.shots,0)
    vault.tick(dt,{...run,fire:true})
  }
  assert.ok(!vault.vault && vault.p.d>42.55)
  assert.equal(vault.shots,1)
  const low=new Battle(vault.field,4,()=>{})
  Object.assign(low.p,{x:1.6,d:40.85})
  for(let i=0;i<rate;i++) low.tick(dt,{...idle,crouch:true})
  const eyes=low.p.y
  low.tick(dt,{...run,jump:true})
  assert.ok(low.vault && low.p.y-eyes<7*dt)
  while(low.vault) low.tick(dt,{...run,crouch:true})
  assert.ok(low.p.y<1.04 && !low.p.slide)
  const slide=new Battle(new Field(),4,()=>{})
  for(let i=0;i<rate;i++) slide.tick(dt,run)
  slide.field.elevation=(x,d)=>d*.25
  slide.tick(dt,{...run,crouch:true})
  assert.ok(slide.p.slide>0 && 1.57-slide.p.y<4*dt)
  const downhill=new Battle(new Field(),4,()=>{})
  downhill.field.elevation=(x,d)=>-d*.25
  downhill.field.open=x=>x<=0
  downhill.lastDirection=.15
  Object.assign(downhill.p,{x:0,jump:.35,speed:5})
  downhill.tick(dt,{forward:0,right:0})
  assert.ok(Math.abs(downhill.p.speed-5*Math.cos(.15))<1e-6)
}
console.log('Running jump momentum, vault safety and firing on landing passed')

for(const rate of [24,60,120]){
  const cover=new Battle(build(4),4,()=>{})
  const player=cover.p
  Object.assign(player,{x:1.6,d:40.85,cooldown:0})
  const soldier=cover.add('enemy',1.6,48,-1)
  for(let i=0;i<rate/2;i++) cover.movePlayer(1/rate,{...idle,crouch:true})
  assert.ok(cover.atCover && player.y<.9)
  assert.ok(!cover.field.visible(soldier,player,1.4,player.y-.14))
  cover.fire()
  assert.equal(soldier.hp,100)
  for(let i=0;i<rate;i++) cover.tick(1/rate,{...idle,crouch:true,aim:true})
  assert.ok(player.y>1.2 && player.y<1.3)
  assert.ok(cover.field.visible(soldier,player,1.4,player.y-.14))
  player.yaw=bearing(player,soldier)
  cover.fire()
  assert.equal(soldier.hp,0)
  cover.refill()
  for(let i=0;i<rate/2;i++) cover.tick(1/rate,{...idle,crouch:true,aim:true})
  assert.ok(player.y<.9)
  Object.assign(player,{x:3,d:14.85,yaw:0})
  assert.ok(!cover.facingCover())
}
console.log('Ducking, blocked shots, braced fire and reloading behind camp crates passed')

// Reproduce the cookfire crate from both sides of the rim. A clear
// sightline from eye level doesn't guarantee clearance for the rifle.
for(const rate of [24,60,120]){
  const field=build(4)
  const shots=[]
  const game=new Battle(field,4,(name,a)=>{
    if(name==='enemy') shots.push(a.shotTarget)
  })
  const p=game.p
  Object.assign(p,{x:1.6,d:40.42,yaw:0})
  for(let i=0;i<rate*2;i++) game.movePlayer(1/rate,{...idle,crouch:true})
  const guard=game.add('enemy',1.25,43.25,-1)
  assert.equal(field.visible(guard,p,1.4,p.y-.14),false)
  assert.equal(field.exposedPlayer(guard,p,rifleHeight).part,'head')
  game.playerHitChance=()=>3 // Force the hit roll when a shot is physically possible.
  game.ai(guard,1/rate)
  assert.equal(guard.target,p)
  assert.ok(game.exposedAtCover)
  guard.cooldown=0
  game.ai(guard,1/rate)
  assert.equal(shots.length,1)
  assert.equal(shots[0].part,'head')
  assert.ok(field.visible(guard,shots[0],rifleHeight,shots[0].y))
  assert.equal(p.hp,100-game.rifleWound)
  p.d=40.85
  Object.assign(guard,{x:1.6,d:45,cooldown:0,yaw:Math.PI})
  assert.ok(game.exposedAtCover)
  assert.equal(field.exposedPlayer(guard,p,rifleHeight),null)
  game.ai(guard,1/rate)
  assert.equal(shots.length,1)
  assert.ok(guard.mind.blockedUntil>game.clock)
  guard.d=48
  assert.equal(game.exposedAtCover,false)
  assert.equal(field.exposedPlayer(guard,p,rifleHeight),null)
  for(const [edge,side] of [[.8,-1],[4.04,1]]){
    p.x=edge-side*.14
    guard.x=edge
    const shoulder=field.exposedPlayer(guard,p,rifleHeight)
    assert.equal(shoulder.part,'shoulder')
    assert.ok(field.visible(guard,shoulder,rifleHeight,shoulder.y))
    assert.ok(!field.visible(guard,p,rifleHeight,p.y))
  }
}
console.log('Exposed head, both shoulders, blocked muzzle and fully concealed player passed')

// A near miss past a corner must not count as a hit on the soldier
// behind it. The same aim still works once he steps out.
for(const side of [-1,1]){
  const field=new Field()
  field.block(side*1.99,9,4,1,4)
  const battle=new Battle(field,4,()=>{})
  const soldier=battle.add('enemy',side*.38,10,-1)
  Object.assign(battle.p,{x:-side*.05,cooldown:0})
  battle.trigger()
  assert.equal(battle.shots,1)
  assert.equal(soldier.hp,100)
  soldier.x=0
  battle.p.cooldown=0
  battle.trigger()
  assert.equal(soldier.hp,0)
}

// Fire through the normal weapon path so the closest obstruction, including
// the ground in front of a more distant prop, supplies the impact material.
const impacts=[]
const range=new Battle(build(4),4,(event,at,data)=>{
  if(event==='impact') impacts.push(data.surface)
})
for(const [x,d,yaw,pitch] of [
  [1.6,40.85,0,-.8], [1.6,40.85,0,-1.34], [-3,6,0,-.17],
  [-4.8,55,0,0], [-4,5,-Math.PI/2,0]
]){
  Object.assign(range.p,{x,d,yaw,pitch,cooldown:0})
  range.fire()
}
assert.deepEqual(impacts,['wood','soil','stone','metal','canvas'])
console.log('Crate, soil, rock, bell and tent shot impacts passed')

for(const hz of [30,60,120]){
  const village=new Mission(build(0),0,()=>{},{stage:3,pose:[2.5,20,Math.PI/2,0]})
  village.update(1/hz,{...run,jump:true})
  assert.ok(village.vault && village.travelBlocked)
  const [x,d]=village.saved.pose
  assert.ok(x>3.6 && village.field.open(x,d))
  for(let i=0;i<hz;i++) village.update(1/hz,idle)
  assert.ok(village.p.x>3.6 && !village.p.jump)
  const prison=build(2)
  const landing=prison.vaultLanding({x:-1.6,d:19.6},0)
  assert.ok(landing && landing.d>21.89 && prison.open(landing.x,landing.d))
  assert.equal(prison.vaultLanding({x:1.6,d:25.6},0),null)
}

const evac=new Front(build(6),fronts[2],()=>{})
Object.assign(evac.p,{x:2.3,d:14})
for(let frame=0;frame<64;frame++) evac.update(1/60,{...idle,interact:true})
assert.ok(evac.escapePoint && !evac.whistled)
assert.ok(!evac.covering)
assert.equal(evac.wave[0],evac.objective.waves[1])
Object.assign(evac.p,evac.escapePoint)
evac.update(1/60,idle)
assert.equal(evac.pending,1,'The player must wait for both villagers')
for(let frame=0;frame<480 && evac.pending;frame++) evac.update(1/60,idle)
assert.ok(evac.family.every(person=>person.seated))
assert.equal(evac.rounds,1)
assert.equal(evac.pending,0)
for(const a of evac.alive) a.hp=0
evac.runTime=18
evac.update(1/60,idle)
const resumed=new Front(evac.field,evac.front,()=>{},evac.stage,evac.checkpointTime,evac.splits)
assert.deepEqual(resumed.splits,[{seconds:18,early:true}])
assert.equal(resumed.runTime,18)
assert.deepEqual(resumed.people.filter(a=>a.escortSide).map(a=>a.escortSide),[-1,1])
Object.assign(resumed.p,{x:2.4,d:25.4})
resumed.p.yaw=bearing(resumed.p,resumed.contact)
for(let frame=0;frame<40 && !resumed.signaled;frame++) resumed.update(1/60,assist)
assert.ok(resumed.whistled && resumed.covering)
assert.equal(resumed.coverUntil-resumed.contact.signalAt,4)
// Detour around a player guarding a narrow entrance. A whistle must draw
// real guards out of the alley without adding soldiers to the whole mission.
for(const hz of [24,60,120]){
  for(const [stage,x,d] of [[0,-2.1,5.4],[1,2.4,25.4],[2,-2.6,49.9]]){
    const events=[]
    const game=new Front(evac.field,fronts[2],name=>events.push(name),stage)
    const {p,field,contact,family}=game
    Object.assign(p,{x,d})
    p.yaw=bearing(p,contact)+Math.PI
    assert.ok(!game.canWhistle)
    p.yaw=bearing(p,contact)
    assert.ok(game.canWhistle && !game.near)
    const next=game.wave[0]
    const n=game.people.length
    for(const a of game.people) if(a.side) a.hp=0
    for(let i=0;i<hz && !game.signaled;i++) game.update(1/hz,{...idle,interact:true})
    assert.equal(events.filter(event=>event==='whistle').length,1)
    assert.ok(!game.canWhistle)
    const guards=game.people.slice(n)
    assert.equal(guards.length,2)
    assert.equal(game.wave[0],next-2)
    for(const guard of guards){
      assert.equal(guard.side,-1)
      assert.ok(distance(p,guard)>=12 && field.open(guard.x,guard.d))
      assert.ok(!field.visible(p,guard,p.y,1.57))
      assert.ok(guard.x*x>0 && game.people.every(a=>a===guard || !a.hp || distance(guard,a)>.9))
    }
    // Both come to where the whistle was and find him. One of them may be
    // back behind the corner of the alley by the end.
    const out=new Set()
    for(let i=0;i<hz*4;i++){
      game.update(1/hz,idle)
      for(const a of guards) if(a.target===p || field.visible(p,a,p.y,1.4)) out.add(a)
    }
    assert.equal(out.size,2)
    const stop=[{x:-7.67,d:1.3},{x:4,d:23},{x:-6.41,d:47.82}][stage]
    Object.assign(p,stop)
    for(const a of guards) a.cooldown=20
    for(let i=0;i<hz*7 && game.pending;i++) game.update(1/hz,idle)
    assert.equal(game.pending,0)
    assert.ok(distance(p,stop)<.05)
    assert.ok(family.every(a=>a.seated && !a.dest && !field.visible({x:0,d:game.line},a,1.3,1.17)))
    for(const a of guards) a.hp=0
    game.update(1/hz,idle)
    assert.ok(game.done || game.stage>stage)
  }
}
console.log('Whistle diversion, guard approaches and occupied courtyard entrances passed')
console.log('Vaults, safe landing checkpoints and early family crossings passed')

const chimes=[]
const camp=build(4)
const warning=new Mission(camp,4,name=>chimes.push(name),{stage:7,pose:[-3.7,55.8,-.69,0]})
const pull={...idle,interact:true}
for(let i=0;i<12;i++) warning.update(1/60,pull)
warning.update(1/60,idle)
assert.equal(warning.helpTime,0)
assert.equal(warning.pending,2)
for(let i=0;i<64;i++) warning.update(1/60,pull)
assert.equal(chimes.filter(name=>name==='bell').length,2)
assert.ok(warning.saved.warned && !warning.pending)
const fleeing=warning.people.filter(person=>person.activity==='escape')
assert.equal(fleeing.length,3)
const restored=new Mission(camp,4,()=>{},{...warning.saved,stage:8})
const safe=restored.people.filter(person=>person.activity==='escape')
assert.equal(safe.length,3)
assert.ok(safe.every(person=>person.d<53 && !person.dest && person.seated))
for(let i=0;i<60*10;i++){
  warning.p.hp=100
  warning.update(1/60,idle)
}
assert.ok(fleeing.every((person,i)=>!person.dest && person.seated && distance(person,safe[i])<.21))
console.log('Warning bell, interrupted interaction, evacuation and checkpoint passed')

const rally=new Front(camp,fronts[0],()=>{})
const roused={forward:0,right:0,run:false,aim:false}
for(let i=0;i<60;i++) rally.update(1/60,roused)
assert.equal(rally.round,1)
rally.signal()
// The second patrol comes by itself while the last men of the first still
// hold the road, and comes from somewhere the player can't see.
const holding=rally.alive.slice(0,2)
for(const a of rally.alive.slice(2)) a.hp=0
const present=new Set(rally.people)
rally.update(1/60,roused)
assert.equal(rally.round,2)
assert.equal(rally.pending,0)
assert.ok(holding.every(a=>a.hp))
const arriving=rally.alive.filter(a=>!present.has(a))
assert.equal(arriving.length,6)
for(const a of arriving) assert.ok(!inView(rally,a) || distance(a,rally.p)>60,'A soldier appeared in front of the player')
console.log('Timed merchant run and unprompted reinforcements passed')

for(const hz of [30,60,120]){
  const relay=new Front(pass,fronts.find(front=>front.relay),()=>{})
  Object.assign(relay.p,{x:3,d:7.4,yaw:0})
  relay.update(1/hz,{...run,jump:true})
  assert.ok(relay.vault)
  for(let i=0;i<hz;i++) relay.update(1/hz,idle)
  assert.equal(relay.timeLeft,5)
  relay.p.d=11.5
  relay.p.hp=40
  relay.sinceHit=0
  for(const enemy of relay.alive) enemy.cooldown=5
  relay.runTime=4.8
  for(let i=0;i<hz/2 && relay.stage===0;i++) relay.update(1/hz,pull)
  assert.deepEqual(relay.splits,[{seconds:4.8,early:true}])
  assert.equal(relay.p.hp,75)
  assert.equal(relay.vaultBonus,false)
  assert.equal(relay.stage,1)
  Object.assign(relay.p,{x:relay.contact.x+1,d:relay.contact.d})
  relay.runTime+=6
  for(let i=0;i<hz/2 && relay.stage===1;i++) relay.update(1/hz,pull)
  assert.equal(relay.splits[1].early,false)
  assert.ok(relay.p.hp<=75)
}
console.log('Relay vault bonus, fast handoff, missed deadline and continuous chase passed')

// A pair of hits can salvage a late handoff. The actual elapsed time
// still counts, and the extra time is earned only once per leg.
const delayed=new Front(new Field(),fronts.find(front=>front.relay),()=>{})
Object.assign(delayed.p,{x:2,d:12,yaw:0,hp:40})
delayed.runTime=5.25
delayed.vaultBonus=true
for(const [i,enemy] of delayed.alive.entries()){
  Object.assign(enemy,{x:2,d:16+i})
  delayed.p.cooldown=0
  delayed.trigger()
  assert.equal(delayed.timeLeft,i===0?-.25:1.25)
}
delayed.sinceHit=0
for(let i=0;i<30 && !delayed.stage;i++) delayed.update(1/60,pull)
assert.equal(delayed.splits[0].seconds,5.25)
assert.equal(delayed.splits[0].early,true)
assert.equal(delayed.p.hp,75)
assert.equal(delayed.relayHits,0)
assert.equal(delayed.timeLeft,5)
assert.equal(delayed.relayHealth,18)
delayed.hits+=2
assert.equal(delayed.timeLeft,6.5)
assert.equal(delayed.relayHealth,35)

const series={lost:7.5,results:[{time:44,fast:2},{time:15.5,fast:4}]}
assert.equal(seriesTime(series),55)
const relaySprint=new Front(build(5),fronts.find(front=>front.relay),()=>{})
for(const hz of [24,60,120]){
  const relay=new Front(pass,relaySprint.front,()=>{})
  for(const [leg,offset] of [1.1,1.65,-1.65,1.1].entries()){
    const {x,d}=relay.contact
    assert.ok(pass.open(x+offset,d-1.8))
    Object.assign(relay.p,{x:x+offset,d:d-1.8,yaw:0,speed:5.9,sprint:1})
    for(let i=0;i<hz*.5 && !relay.done && relay.stage===leg;i++){
      relay.runTime+=1/hz
      relay.update(1/hz,{...run,interact:true})
    }
    assert.equal(relay.chain,leg+1)
    if(leg===1){
      const retry=new Front(pass,relay.front,()=>{},relay.stage,relay.checkpointTime,relay.splits)
      assert.equal(retry.sprintBonus,relay.sprintBonus)
      assert.ok(retry.sprintBonus>0)
      Object.assign(retry.p,{x:retry.contact.x-1,d:retry.contact.d})
      for(let i=0;i<hz*.5 && retry.stage===2;i++) retry.update(1/hz,pull)
      assert.equal(retry.stage,3)
      assert.equal(retry.chain,0)
      assert.equal(retry.sprintBonus,0)
    }
  }
  assert.ok(relay.done)
}
Object.assign(relaySprint.p,{x:3,d:6.3,yaw:0})
assert.equal(relaySprint.vaultLanding(0),null)
relaySprint.p.speed=5.9
assert.ok(relaySprint.vaultLanding(0)?.d>9.55)
for(const step of relaySprint.front.steps){
  for(const [x,d] of step.trail) assert.ok(relaySprint.field.open(x,d,.6))
}

// A post must stay reachable without freezing while the player waits.
for(const rate of [24,60,120]){
  // Reproduce a market return with a fresh path cache at the stall's north corner.
  for(const crouch of [true,false]){
    const market=new Mission(build(0),0,()=>{},{stage:6,pose:[-1.47,40.67,0,0]})
    const guard=market.tags.guard
    Object.assign(guard,{x:2.07005,d:53.29386})
    market.event('papers',false)
    for(let frame=0;frame<rate*4;frame++){
      market.update(1/rate,{...idle,crouch})
      assert.ok(market.field.open(guard.x,guard.d))
    }
    assert.ok(guard.d<47,'Officer stuck behind stall')
    assert.equal(market.pursuit,0)
    assert.equal(market.p.hp,100)
  }
  const awning=new Mission(build(0),0,()=>{},{stage:4,pose:[2.32,33,0,0]})
  const sister=awning.tags.sister
  assert.ok(awning.field.open(sister.x,sister.d),'Checkpoint placed Eun-ji inside the stall')
  const waiting=new Front(build(6),fronts[2],()=>{})
  const march=new Mission(build(1),1,()=>{})
  const line=march.people.filter(a=>a.role==='enemy')
  const relay=new Front(build(5),fronts[4],()=>{})
  const contact=relay.contact
  const posts=[...line,contact,sister,...waiting.family]
  const origins=posts.map(({x,d})=>({x,d}))
  const motion=new Map(posts.map(a=>[a,0]))
  const decisions=new Set()
  march.p.d=37
  for(let i=0;i<rate*18;i++){
    march.update(1/rate)
    awning.update(1/rate)
    waiting.p.hp=100
    waiting.update(1/rate,idle)
    relay.p.hp=100
    relay.update(1/rate,{forward:0,right:0,aim:false,crouch:false,run:false})
    decisions.add(contact.attention)
    posts.forEach((a,j)=>{
      motion.set(a,Math.max(motion.get(a),distance(a,origins[j])))
      assert.ok(Number.isFinite(a.yaw))
    })
  }
  for(const [a,metres] of motion) assert.ok(metres>.32,a.role+' never stepped away from the starting pose')
  assert.ok(decisions.has('signal') && decisions.size>1)
  assert.ok(distance(contact,relay.objective)<.8)
}
console.log('Independent police patrols and lookout gestures at 24, 60 and 120 Hz passed')

// Breathing and looking around alone used to pass a pose audit while the
// market cast stayed planted. Measure actual travel in successive windows.
for(const [index,stage,pose,ids] of [
  // Observe from outside Min-jae’s greeting range throughout his route.
  [0,5,[-1.09,38.66,0,0],['cloth','rice','father','friend','shop','mother']],
  [1,1,[0,18,0,0],['friend']],
  [2,0,[0,0,0,0],['cell0','cell1','cell2','cell3','cell4','cell5','cell6']],
  [3,0,[0,39,Math.PI,0],['shop']],
  [4,0,[0,0,0,0],['mentor','lee']],
  [4,1,[0,2,0,0],['scout']],
  [6,7,[1,45,0,0],['survivor']]
]){
  const scene=new Mission(build(index),index,()=>{},{stage,pose})
  const cast=ids.map(id=>scene.tags[id])
  const anchors=cast.map(({x,d})=>({x,d}))
  for(let sample=0;sample<4;sample++){
    const start=cast.map(({x,d})=>({x,d}))
    const travel=cast.map(()=>0)
    for(let n=0;n<15*24;n++){
      scene.update(1/24)
      cast.forEach((a,i)=>{
        assert.ok(Number.isFinite(a.yaw))
        assert.ok(distance(a,anchors[i])<2.5,ids[i]+' left the interaction area')
        travel[i]=Math.max(travel[i],distance(a,start[i]))
      })
    }
    travel.forEach((m,i)=>assert.ok(m>.32,ids[i]+' stayed still in chapter '+index+' at '+scene.clock))
  }
}
console.log('Named characters kept moving near the market, cells and camp for a full minute')

// Only player shots count. A flag can also open when the squad clears the field.
for(const hz of [24,60,120]){
  const game=new Breakthrough(camp,()=>{})
  const dt=1/hz
  const {p}=game
  const enemy=game.alive[0]
  Object.assign(enemy,{x:0,d:5})
  p.yaw=0
  game.trigger()
  assert.equal(game.hitsNeeded,2)
  assert.equal(game.shots,1)
  assert.equal(enemy.hp,0)
  assert.equal(enemy.impact.yaw,0)
  const survivors=game.alive
  Object.assign(p,{x:3,d:10,sprint:1,speed:5.9,hp:50})
  game.sinceHit=0
  game.update(dt,run)
  assert.equal(game.stage,0)
  game.hits=3
  game.focus=.1
  game.runTime=4
  game.update(dt,run)
  assert.equal(game.stage,1)
  assert.equal(game.hitsNeeded,3)
  assert.equal(game.timeLeft,36)
  assert.ok(game.splits[0].rush)
  assert.equal(p.hp,90)
  assert.equal(game.healthRestored,40)
  assert.equal(game.focus,1)
  assert.ok(game.sprintBonus>0)
  assert.ok(survivors.every(a=>game.alive.includes(a)))
  for(const a of game.alive) a.hp=0
  assert.equal(game.hitsNeeded,0)
  Object.assign(p,{x:game.contact.x,d:game.contact.d-1.5})
  game.runTime=40
  game.update(dt,run)
  assert.ok(game.done)
  assert.equal(game.splits.length,1)
  game.continuePractice()
  game.update(dt,run)
  assert.ok(game.practice && !game.done)
  assert.equal(game.splits.length,2)
  assert.equal(game.healthRestored,0)
  p.hp=0
  const retry=new Breakthrough(camp,()=>{},game)
  assert.equal(retry.stage,2)
  assert.equal(retry.hitsNeeded,4)
  assert.equal(retry.p.hp,100)
  assert.equal(retry.shots,game.shots)
  assert.ok(retry.practice)
  for(let stage=2;stage<5;stage++){
    retry.hits+=retry.hitsNeeded
    Object.assign(retry.p,{x:retry.contact.x,d:retry.contact.d-1.5})
    retry.update(dt,run)
    assert.equal(retry.splits.length,stage+1)
  }
  assert.equal(retry.splits.length,5)
  retry.continuePractice()
  assert.ok(retry.done)

  const slide=new Breakthrough(camp,()=>{})
  slide.hits=3
  Object.assign(slide.p,{x:3,d:9.16,yaw:0,sprint:1,speed:5.9,hp:87})
  slide.sinceHit=0
  slide.update(dt,{...run,crouch:true})
  assert.ok(slide.p.slide>0 && slide.splits[0].rush)
  assert.equal(slide.healthRestored,13)
  assert.equal(slide.p.hp,100)
  const iron=new Breakthrough(camp,()=>{},null,true)
  iron.hits=3
  Object.assign(iron.p,{x:3,d:9.16,yaw:0,sprint:1,speed:5.9,hp:61})
  iron.sinceHit=10
  iron.update(dt,{...run,crouch:true})
  assert.ok(iron.splits[0].rush && iron.sprintBonus)
  assert.equal(iron.p.hp,61)
  assert.ok(new Breakthrough(camp,()=>{},iron).iron)
  for(const seconds of [0,3]){
    const walking=new Breakthrough(camp,()=>{})
    walking.hits=3
    walking.coverFire(seconds)
    walking.sinceHit=0
    Object.assign(walking.p,{x:3,d:10,hp:44})
    walking.update(dt,idle)
    assert.equal(walking.stage,1)
    assert.equal(walking.healthRestored,seconds?22:0)
    assert.equal(walking.p.hp,seconds?66:44)
    assert.equal(walking.splits[0].rush,false)
    assert.equal(walking.sprintBonus,0)
  }
}
console.log('Breakthrough hit gates, pursuit, sprint recovery and timeout passed')

const streak=new Breakthrough(camp,()=>{})
const targets=streak.alive.slice(0,3)
for(const [i,target] of targets.entries()) Object.assign(target,{x:0,d:5+i})
streak.p.yaw=0
for(let i=1;i<=3;i++){
  streak.p.cooldown=0
  streak.trigger()
  streak.fire() // Holding the trigger during recoil isn't a missed shot.
  assert.equal(streak.streak,i)
  assert.equal(streak.covering,i===3)
}
streak.p.cooldown=0
streak.p.yaw=Math.PI
streak.trigger()
assert.equal(streak.streak,0)
assert.equal(streak.bestStreak,3)
assert.ok(streak.covering)
streak.clock+=3
assert.ok(!streak.covering)

// The second flag sits behind a boulder. A runner must round its west
// shoulder even when the flag bearer has edged towards the road.
for(const hz of [24,60,120]){
  const battle=new Breakthrough(camp,()=>{})
  battle.stage=1
  battle.startStage()
  Object.assign(battle.contact,{x:-3.15,d:26.22})
  Object.assign(battle.p,{x:.6,d:11.4})
  for(let i=0;i<4*hz && !battle.near;i++){
    assert.ok(battle.marker.d>=battle.p.d)
    battle.p.yaw=bearing(battle.p,battle.marker)
    battle.movePlayer(1/hz,run)
  }
  assert.ok(battle.near,'Flag two unreachable following the route marker')
}

// Following the straight flag bearing led into the crates beyond flag three.
for(const hz of [24,60,120]){
  const battle=new Breakthrough(camp,()=>{})
  battle.stage=3
  battle.startStage()
  Object.assign(battle.p,{x:.754,d:41.068})
  assert.ok(battle.marker.d>=battle.p.d && battle.marker.x<battle.p.x)
  assert.ok(camp.visible(battle.p,battle.marker,.2,.2,.339))
  for(const [x,d] of [[3.8,39],[2,41.1],[5,39]]){
    Object.assign(battle.p,{x,d})
    for(let i=0;i<5*hz && !battle.near;i++){
      battle.p.yaw=bearing(battle.p,battle.marker)
      battle.movePlayer(1/hz,run)
    }
    assert.ok(battle.near,'Flag four unreachable following the route marker')
  }
}

// A stationary player used to leave companions planted, and combatants
// could appear active just by firing from a single spot.
for(const hz of [24,60,120]){
  let shots=0
  const battle=new Breakthrough(camp,(event,a)=>{
    if(event!=='enemy' && event!=='ally') return
    assert.ok(camp.visible(a,a.shotTarget,rifleHeight,a.shotTarget.y))
    // Somebody in the sights, or the place where he was last seen.
    assert.ok(distance(a.target??a.mind.evidence,a.shotTarget)<.22)
    shots++
  })
  battle.damage=()=>{} // Keep the same cast for the full sample.
  const fighters=battle.people.filter(a=>a.side)
  for(const active of [true,false]){
    if(!active) for(const a of battle.alive) a.hp=0
    const cast=fighters.filter(a=>a.hp)
    const start=cast.map(({x,d})=>({x,d}))
    const movement=cast.map(()=>0)
    const targets=new Set()
    for(let frame=0;frame<10*hz;frame++){
      battle.update(1/hz,idle)
      cast.forEach((a,i)=>{
        assert.ok(camp.open(a.x,a.d))
        movement[i]=Math.max(movement[i],distance(a,start[i]))
        if(a.side<0 && a.target) targets.add(a.target)
      })
    }
    assert.ok(movement.every(m=>m>.25))
    assert.equal(new Set(cast.map(a=>a.mind.tempo)).size,cast.length)
    if(active) assert.ok(targets.size>1 && shots>0)
  }
}
console.log('Individual fighter movement, regrouping and line of sight passed')

// A quiet approach from behind should buy time. A shot draws the guard's
// attention, but he needs to turn and clear the person crossing his path.
for(const hz of [24,60,120]){
  let shots=0
  const game=new Battle(new Field(),4,name=>{if(name==='enemy') shots++})
  const guard=game.add('enemy',0,8,-1)
  guard.yaw=0
  guard.cooldown=0
  guard.rally={x:0,d:14}
  game.tick(1/hz,idle)
  assert.equal(guard.target,null)
  const crossing=game.add('man',0,4)
  game.p.cooldown=0
  game.p.yaw=Math.PI/2
  game.trigger()
  for(let frame=0;frame<hz*2;frame++){
    crossing.x=guard.x*crossing.d/guard.d
    game.tick(1/hz,idle)
  }
  assert.equal(guard.target,game.p)
  assert.equal(shots,0)
  assert.ok(Math.abs(guard.x)>.2)
  crossing.x=8
  for(let frame=0;frame<hz;frame++) game.tick(1/hz,idle)
  assert.equal(shots,1)
}

// A save made while the marchers are still running must keep them safe
// even if the player immediately skips the order after reloading.
for(const hz of [24,60,120]){
  const street=build(1)
  let checkpoint
  const march=new Mission(street,1,(event,data)=>{
    if(event==='save') checkpoint=data
  },{stage:1,pose:[0,10,0,0]})
  for(let frame=0;frame<hz*5;frame++){
    march.update(1/hz,{...idle,forward:1,fire:true})
    if(checkpoint.guided.length===3) break
  }
  assert.equal(checkpoint.guided.length,3)
  const resumed=new Mission(street,1,()=>{},checkpoint)
  resumed.finish()
  resumed.skipExchange()
  resumed.update(1/hz,idle)
  assert.equal(resumed.objective.event,'aid')
  assert.ok(resumed.bearers.every(a=>a.hp && a.seated))
}

const packet=new Mission(build(4),4,()=>{},{stage:3,pose:[-3,19,0,0]})
const rifle=packet.kind
packet.interact()
packet.interact()
assert.equal(packet.unfoldAt,packet.clock)
for(let frame=0;frame<55;frame++) packet.update(1/60,idle)
packet.interact()
packet.update(1/60,idle)
assert.equal(packet.kind,rifle)
assert.ok(packet.fighting)
for(const enemy of packet.alive.slice(2)) enemy.hp=0
const survivors=packet.alive
const shotTimers=survivors.map(a=>a.cooldown)
packet.spawn(3)
assert.ok(survivors.every(a=>packet.alive.includes(a)))
assert.deepEqual(survivors.map(a=>a.cooldown),shotTimers)
const reinforcements=packet.alive.filter(a=>!survivors.includes(a))
assert.ok(reinforcements.length && reinforcements.every(a=>a.cooldown>=4 && a.cooldown<5))
assert.equal(packet.round,2)
console.log('Flag signals, checkpoint rescue, packet interaction and covering fire passed')

function aimedShot(game,target,height){
  const p=game.p
  p.yaw=bearing(p,target)
  p.pitch=Math.atan2(height-p.y,distance(p,target))
  p.cooldown=0
  game.fire()
}
for(const hz of [24,60,120]){
  const corridor=build(2)
  const hits=[]
  const jail=new Mission(corridor,2,(event,at,impact)=>{
    if(event==='impact') hits.push(impact.surface)
  },{stage:4,pose:[-1.5,20,0,0]})
  jail.interact()
  assert.equal(jail.kind,'')
  Object.assign(jail.p,{x:0,d:21.3})
  jail.interact()
  assert.equal(jail.kind,'short')
  while(jail.stage===4) jail.update(1/hz,idle)
  const lamp={x:0,d:26}
  const [close,far]=jail.alive
  Object.assign(close,{x:-1.2,d:26,cooldown:0})
  Object.assign(far,{x:-1.2,d:34,cooldown:0})
  const lit=jail.playerHitChance(8)
  aimedShot(jail,lamp,2.7)
  assert.deepEqual(hits,['glass'])
  assert.ok(close.cooldown>1 && !far.cooldown)
  assert.ok(!jail.inShadow && jail.hits===0)
  aimedShot(jail,lamp,2.7)
  assert.deepEqual(hits,['glass','metal'])
  Object.assign(jail.p,{d:24})
  assert.ok(jail.inShadow)
  assert.equal(jail.shadowRecovery,0)
  assert.equal(jail.playerHitChance(8),lit)
  for(let i=0;i<hz*.7;i++) jail.update(1/hz,idle)
  assert.equal(jail.shadowRecovery,1)
  assert.ok(jail.playerHitChance(8)<lit*.5)
  assert.equal(jail.playerHitChance(2),lit)
  assert.ok(new Mission(corridor,2,()=>{},jail.saved).inShadow)
  assert.ok(!new Mission(corridor,2,()=>{},{stage:5,pose:[0,24,0,0]}).inShadow)
  jail.p.d=29
  assert.equal(jail.corridorShade,0)
  jail.brokenLamps.add(32)
  assert.equal(jail.corridorShade,1)
  const crate={}
  corridor.ray(1.5,26,1, -1.5,6,1.7,1.1,0,crate)
  assert.equal(crate.surface,'wood')
  assert.equal(crate.lamp,undefined)
  const ceiling={}
  corridor.ray(0,24,1.5,0,0,1,10,0,ceiling)
  assert.equal(ceiling.surface,'stone')
  assert.equal(ceiling.lamp,undefined)
  const exit=new Mission(corridor,2,()=>{},{stage:6,pose:[0,34,0,0]})
  exit.interact()
  assert.equal(exit.complete,false)
  exit.p.d=34.82
  exit.interact()
  assert.equal(exit.statementAt,exit.clock)
  for(const d of [24,32]){
    const fight=new Mission(corridor,2,()=>{},{stage:5,pose:[0,22,0,0]})
    fight.p.d=d
    fight.spawn()
    const reinforcements=fight.alive.slice(2)
    assert.equal(reinforcements.length,2)
    for(const guard of reinforcements){
      assert.equal(guard.d<d,d===32)
      assert.ok(distance(guard,fight.p)>5)
      assert.ok(corridor.open(guard.x,guard.d))
      assert.ok(fight.alive.every(a=>a===guard || distance(a,guard)>=.95))
    }
  }
}
console.log('Sidearm reach, corridor lights, guard approaches and exit packet passed')
for(const hz of [24,60,120]){
  const start={stage:4,pose:[-4.4,19,0,0]}
  const ambush=new Mission(camp,4,()=>{},start)
  for(const a of ambush.people) a.cooldown=30
  for(let frame=0;frame<8*hz && ambush.runner;frame++) ambush.update(1/hz)
  assert.equal(ambush.round,2)
  assert.equal(ambush.alive.length,14)
  const patrols=ambush.alive.slice(-8)
  assert.equal(patrols.filter(a=>a.x<0).length,4)
  assert.ok(patrols.every(a=>camp.open(a.x,a.d) && a.cooldown>2))

  const stopped=new Mission(camp,4,()=>{},start)
  const runner=stopped.runner
  Object.assign(stopped.p,{x:-7,d:29})
  aimedShot(stopped,runner,1.2)
  assert.equal(runner.hp,0)
  stopped.update(1/hz)
  assert.equal(stopped.orders,false)
  stopped.p.d=31
  stopped.update(1/hz)
  assert.ok(stopped.saved.orders && stopped.pending)
  const bell=new Mission(camp,4,()=>{},{...stopped.saved,stage:7,pose:[1.76,48,0,0]})
  assert.ok(bell.covering && bell.alive.every(a=>a.cooldown>=4))
  aimedShot(bell,alarmBell,1)
  assert.equal(bell.bellShotAt,undefined)
  aimedShot(bell,alarmBell,1.9)
  for(let i=0;i<3.2*hz;i++) bell.update(1/hz)
  aimedShot(bell,alarmBell,1.9)
  assert.ok(!bell.warned && bell.pending)
  for(let i=0;i<hz;i++) bell.update(1/hz)
  aimedShot(bell,alarmBell,1.9)
  assert.ok(bell.warned && !bell.pending && bell.alive.length)

  const escape=new Mission(build(6),6,()=>{},{stage:6,pose:[0,54,0,0]})
  for(const side of [-1,1,-1]){
    assert.equal(Math.sign(escape.firingPosition.x),side)
    Object.assign(escape.p,escape.firingPosition)
    const enemy=escape.alive[0]
    Object.assign(enemy,{x:escape.p.x,d:59})
    aimedShot(escape,enemy,1.2)
    assert.equal(escape.earlyCrossings,escape.round)
    assert.ok(escape.alive.length)
    for(const a of escape.alive) a.hp=0
    const round=escape.round
    for(let i=0;i<hz*5 && escape.round===round && escape.pending;i++) escape.update(1/hz)
  }
  assert.equal(escape.rounds,3)
  assert.ok(escape.families.flat().every(person=>person.crossed))
}
console.log('Runner interception, flanking patrols, bell shots and courtyard rescues passed')

// Pushing past the lanterns must not put the next patrol on top of the
// player. The larger group uses the opposite lane if a flank is occupied.
for(const stage of [2,6]){
  const game=new Mission(build(6),6,()=>{},{stage,pose:[0,stage===2?8:54,0,0]})
  for(const [x,d] of [[-3,game.line-3],[3,game.line+2],[-3,game.line+15]]){
    Object.assign(game.p,{x,d})
    for(const a of game.alive) a.hp=0
    game.round=2
    game.wave=[7]
    game.pending=1
    game.spawn()
    const patrol=game.alive
    assert.equal(patrol.filter(a=>a.x*x<0).length,5)
    for(const a of patrol){
      assert.ok(game.field.open(a.x,a.d))
      assert.ok(distance(a,game.p)>=12)
      assert.ok(patrol.every(b=>a===b || distance(a,b)>.8))
    }
  }
}

for(const stage of [0,1,2]){
  for(const chooseFlank of [false,true]){
    const game=new Front(camp,fronts[0],()=>{},stage,0,Array.from({length:stage},()=>({seconds:10,early:false})))
    const flag=chooseFlank?game.flank:game.contact
    Object.assign(game.p,{x:flag.x,d:flag.d-1})
    for(const enemy of game.alive) enemy.cooldown=30
    for(let i=0;i<70;i++) game.update(1/60,pull)
    assert.equal(game.contact,flag)
    assert.equal(game.covering,chooseFlank)
    assert.equal(game.people.filter(a=>a.side===1).length,6)
    const present=game.people.length
    game.spawn()
    for(const enemy of game.people.slice(present)){
      assert.ok(distance(enemy,game.p)>=10)
      assert.ok(game.field.open(enemy.x,enemy.d))
      assert.ok(game.people.every(a=>!a.hp || a===enemy || distance(enemy,a)>=.95))
    }
    for(const enemy of game.alive) enemy.hp=0
    game.update(1/60,idle)
    assert.equal(!!game.splits[stage].flanked,chooseFlank)
    if(stage<2){
      const retry=new Front(camp,fronts[0],()=>{},stage+1,game.runTime,game.splits)
      assert.ok(distance(retry.p,flag)<1.5)
    }
  }
  for(const hits of [1,2]){
    const game=new Front(camp,fronts[3],()=>{},stage)
    const fighter=game.contact
    Object.assign(game.p,{x:fighter.x,d:fighter.d+1})
    for(const a of game.people) a.cooldown=30
    for(let i=0;i<70;i++) game.update(1/60,pull)
    const shelter=game.retreat
    assert.ok(shelter)
    game.hits+=hits
    for(let i=0;i<1200 && game.retreat;i++) game.update(1/60,idle)
    assert.ok(distance(fighter,shelter)<1)
    assert.equal(game.extracted,hits===2)
    assert.equal(game.pending,hits===2?1:2)
    assert.equal(game.wave.length,game.pending)
    assert.equal(game.alive.length,game.objective.waves[0])
  }
}
console.log('Both flag routes, checkpoint positions and covered retreats passed')
