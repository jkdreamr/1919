import assert from 'node:assert/strict'
import {chest} from '../src/company.js'
import {bearing,distance,random} from '../src/field.js'
import {Mission} from '../src/mission.js'
import {patrol} from '../src/patrol.js'
import {build} from '../src/world.js'

const idle={forward:0,right:0,run:false,crouch:false,aim:false}
const fields=[build(0),build(1)]
Math.random=random(4177)

function open(index,save,events=[]){
  const game=new Mission(fields[index],index,(name,data)=>events.push([name,data]),save,index?['cloth','rice']:[])
  game.events=events
  return game
}
function run(game,hz,seconds,input=idle,until=()=>false){
  for(let i=0;i<hz*seconds && !until();i++){
    const [speaker]=(game.queue[0]||'').split('|')
    game.speaker=game.actorFor(speaker)
    game.chanting=speaker==='Crowd'
    game.update(1/hz,typeof input==='function'?input():input)
  }
}
const face=(game,spot)=>{game.p.yaw=bearing(game.p,spot)}

for(const hz of [24,60,120]){
  // Min-jae turns back for a late hand, then leads all the way to the
  // gathering without any movement keys.
  const march=open(1)
  run(march,hz,.8)
  face(march,march.tags.friend)
  assert.equal(march.company.offer.kind,'sleeve')
  march.interact()
  run(march,hz,3,idle,()=>march.company.touch?.weight===1)
  assert.equal(march.company.touch.weight,1)
  assert.ok(distance(march.p,march.tags.friend)<1.6)
  // Both hands are independent. He can signal the marchers on the way.
  run(march,hz,20,{...idle,fire:true},()=>march.stage===1 && march.near)
  assert.equal(march.stage,1)
  assert.ok(march.near && march.company.grip,'Lost hold of the sleeve in the crowd')
  assert.ok(march.bearers.filter(a=>a.shelter).length>=2)
  march.interact()
  march.skipExchange()
  assert.ok(march.panic!==undefined && !march.company.grip)
  assert.equal(march.p.landing,1)

  // Walking away always wins over being led.
  const wander=open(1)
  run(wander,hz,.4)
  face(wander,wander.tags.friend)
  wander.interact()
  run(wander,hz,2,idle,()=>wander.company.touch?.weight===1)
  wander.p.yaw=Math.PI
  run(wander,hz,1.5,{...idle,forward:1})
  assert.equal(wander.company.grip,null)
  run(wander,hz,5)
  assert.ok(distance(wander.tags.friend,wander.objective)<1,'Min-jae stopped short after being let go')

  // Pull both people up. A released key costs the attempt, not the chance.
  const rescue=open(1,{stage:2,pose:[1.6,31.8,0,0]})
  const [her,him]=rescue.company.fallen
  face(rescue,chest(her))
  assert.equal(rescue.company.offer.kind,'lift')
  run(rescue,hz,.4,{...idle,interact:true})
  assert.ok(rescue.company.lift && her.down<.92)
  run(rescue,hz,.5)
  assert.ok(!rescue.company.lift && her.down===.92)
  run(rescue,hz,.8,{...idle,interact:true})
  assert.equal(rescue.company.helped.size,1)
  assert.ok(rescue.nextVolley-rescue.clock>1.5)
  const protectedUntil=rescue.nextVolley
  rescue.suspicion=1
  rescue.pursuit=0
  Object.assign(rescue.tags.guard0,{x:rescue.p.x,d:rescue.p.d-3,yaw:0})
  patrol(rescue,1/hz)
  assert.ok(rescue.pursuit>0)
  assert.equal(rescue.nextVolley,protectedUntil)
  rescue.damage=()=>{}
  run(rescue,hz,8)
  assert.ok(her.seated && distance(her,rescue.tags.printer)<1.8)
  const save=structuredClone(rescue.events.filter(([name])=>name==='save').at(-1)[1])
  assert.deepEqual(save.helped,[31])
  const again=open(1,save)
  assert.deepEqual(again.company.fallen.map(a=>again.crowd.indexOf(a)),[32])
  assert.ok(again.crowd[31].hp && !again.crowd[31].down)
  assert.ok(distance(again.crowd[31],again.tags.printer)<1.8)
  Object.assign(rescue.p,{x:chest(him).x,d:chest(him).d-1})
  face(rescue,chest(him))
  run(rescue,hz,.9,{...idle,interact:true})
  assert.equal(rescue.company.helped.size,2)
  assert.equal(rescue.stage,2)

  // The runaways reach their marks and fall on a live crackdown.
  const panic=open(1,{stage:1,pose:[0,23,0,0]})
  panic.damage=()=>{}
  panic.event('panic',false)
  run(panic,hz,7)
  for(const a of panic.company.fallen) assert.ok(a.down===.92 && !a.dest && a.hp)

  // Holding E while approaching must not spend the grip out of reach.
  const approach=open(1,{stage:4,pose:[0,49.2,0,0]})
  const friend=approach.tags.friend
  face(approach,friend)
  Object.assign(approach.tags.daughter,{x:.9,d:48.8})
  approach.interact()
  approach.skip()
  run(approach,hz,6,idle,()=>approach.company.torn!==undefined)
  Object.assign(approach.p,{x:friend.x,d:friend.d-2.5,yaw:0})
  approach.company.updateArrest(1/hz,{interact:true})
  assert.ok(!approach.company.slipped && !approach.company.grip)
  approach.p.d=friend.d-1.6
  approach.company.updateArrest(1/hz,{interact:true})
  assert.equal(approach.company.grip?.kind,'grasp')

  // Holding on delays the arrest. Skipping or refusing ends the same way.
  for(const mode of ['hold','watch','skip']){
    const arrest=open(1,{stage:4,pose:[0,49.2,0,0]})
    face(arrest,arrest.tags.friend)
    Object.assign(arrest.tags.daughter,{x:.9,d:48.8})
    const {friend,guard3}=arrest.tags
    const start=friend.d
    arrest.interact()
    assert.ok(arrest.complete)
    arrest.skip()
    if(mode==='skip') arrest.skipExchange()
    let gripped=false,seized=false
    run(arrest,hz,15,()=>{
      gripped||=arrest.company.grip?.kind==='grasp'
      seized||=distance(friend,guard3)<1.2
      return {...idle,interact:mode==='hold'}
    },()=>arrest.done)
    assert.ok(arrest.done)
    assert.equal(gripped,mode==='hold')
    if(mode!=='skip') assert.ok(seized && friend.d>start+.4,'Nobody took Min-jae away')
    assert.equal(arrest.p.hp,100)
  }

  // Eun-ji keeps hold at a walk and a run, and lets go for the slate.
  const walk=open(0,{stage:3,pose:[-1,17.5,0,0]})
  run(walk,hz,1.5)
  face(walk,walk.tags.sister)
  assert.equal(walk.company.offer.kind,'hand')
  walk.interact()
  run(walk,hz,3,idle,()=>walk.company.touch?.weight===1)
  assert.equal(walk.company.touch.person,walk.tags.sister)
  for(const quick of [false,true]){
    run(walk,hz,1.6,()=>{
      face(walk,walk.field.route(walk.p,{x:1,d:34}))
      return {...idle,forward:1,run:quick}
    })
    assert.equal(walk.company.grip?.kind,'hand')
    assert.ok(distance(walk.p,walk.tags.sister)<1.9)
  }
  assert.equal(walk.stage,4)
  Object.assign(walk.tags.shop,{x:2.02,d:36})
  Object.assign(walk.p,{x:1.2,d:35.2})
  run(walk,hz,.1)
  face(walk,walk.tags.shop)
  walk.interact()
  assert.ok(walk.chalkPending && !walk.lesson)
  walk.skipExchange()
  assert.ok(walk.lesson)
  run(walk,hz,.1)
  assert.equal(walk.company.grip,null)

  // A stationary player gets caught. A sprinter who uses the lane escapes.
  for(const flee of [false,true]){
    const tag=open(0,{stage:4,pose:[0,27,0,0]})
    const child=tag.tags.kid0
    Object.assign(tag.p,{x:child.x,d:child.d-1.2})
    face(tag,child)
    tag.interact()
    assert.equal(tag.company.chase?.child,child)
    run(tag,hz,10,()=>{
      if(!flee) return idle
      face(tag,tag.field.route(tag.p,{x:0,d:12}))
      return {...idle,forward:1,run:true}
    },()=>!tag.company.chase)
    assert.ok(!tag.company.chase && !child.dest)
    assert.match(tag.raceResult,flee?/Too quick/:/Tagged after/)
    assert.equal(tag.stage,4)
    assert.equal(tag.p.hp,100)
  }
}

// Every stop repeats its invitation once, then falls back to gestures.
for(const [index,save] of [[0,null],[1,null],[0,{stage:2,pose:[-1,9,0,0]}]]){
  const wait=open(index,save)
  wait.skipExchange()
  const said=[]
  let beckoned=0,last
  run(wait,60,70,()=>{
    if(wait.queue[0] && wait.queue[0]!==last) said.push(wait.queue[0])
    last=wait.queue[0]
    if(wait.company.beckon) beckoned++
    return idle
  })
  assert.equal(said.length,1)
  assert.ok(beckoned>60)
  assert.ok(wait.canInteract)
}

// Opening the map and travelling cannot leave a hand or a game behind.
{
  const trip=open(0,{stage:3,pose:[-1,17.5,0,0]})
  run(trip,60,1.5)
  face(trip,trip.tags.sister)
  trip.interact()
  run(trip,60,2)
  assert.ok(trip.company.grip)
  trip.travel([...trip.field.districts.keys()].find(key=>key && trip.field.districts.get(key).name))
  assert.equal(trip.company.grip,null)
}

// The printer's daughter follows in his other hand's reach, so arriving
// at any legal distance still gives a chance to hold on to Min-jae.
for(const d of [48.9,49.6,50.2]){
  const reach=open(1,{stage:4,pose:[-.3,d,0,0]})
  Object.assign(reach.tags.daughter,{x:.8,d:d-.4})
  run(reach,60,1)
  face(reach,reach.tags.friend)
  if(!reach.near) continue
  reach.interact()
  let gripped=false
  run(reach,60,15,()=>{
    if(reach.queue[0]) face(reach,reach.tags.friend)
    gripped||=reach.company.grip?.kind==='grasp'
    return {...idle,interact:true}
  },()=>reach.done)
  assert.ok(gripped && reach.done)
}

// Waiting to read the prompt must not turn a pickup into a different action.
for(const hz of [24,60,120]){
  const stall=open(0,{stage:5,pose:[-1.94,40.2,0,0]})
  face(stall,stall.tags.friend)
  for(let frame=0;frame<8*hz;frame++){
    assert.ok(stall.near)
    stall.update(1/hz,idle)
  }
  stall.interact()
  run(stall,hz,1)
  assert.ok(stall.carrying)
  face(stall,stall.tags.sister)
  assert.equal(stall.company.offer,null)
  run(stall,hz,.5)
  face(stall,stall.tags.sister)
  assert.equal(stall.company.offer?.kind,'hand')
}

// Merchants, papers and police keep their existing priority.
const market=open(0,{stage:6,pose:[2.1,47,0,0]})
face(market,market.tags.cloth)
assert.equal(market.recipient.id,'cloth')
assert.equal(market.company.offer,null)
Object.assign(market.tags.kid0,{x:2.1,d:45.8})
market.p.yaw=Math.PI
assert.notEqual(market.company.offer?.kind,'tag')
market.pursuit=2
assert.equal(market.company.offer,null)
console.log('Sleeve, hand, rescue, arrest, tag and waiting behavior passed at 24, 60 and 120 Hz')
