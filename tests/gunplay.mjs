import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {Battle} from '../src/battle.js'
import {Field} from '../src/field.js'
import {prepareHands} from '../src/handMesh.js'
import {actor,distantActor,hands} from '../src/cast.js'
import {rifleSight,pistolSight} from '../src/heldWeapons.js'
import {View} from '../src/view.js'

const idle={right:0,forward:0}
const makeBattle=()=>new Battle(new Field(),4,()=>{})
for(const dog of [true,false]){
  const game=makeBattle()
  const animal={x:0,d:6,size:1,dog,heading:Math.PI/2,feed:0}
  const neighbor={...animal,x:2}
  game.animals=[animal,neighbor]
  game.p.pitch=Math.atan2((dog?.4:.23)-game.p.y,6)
  game.fire()
  assert.equal(animal.fellAt,0)
  assert.ok(neighbor.alarmUntil>game.clock)
  assert.equal(neighbor.fellAt,undefined)
  assert.equal(game.hits,0,'Animals never count towards combat objectives')
  game.p.cooldown=0
  game.clock=1
  game.fire()
  assert.equal(animal.fellAt,0)
  const shielded={...animal,fellAt:undefined}
  game.animals=[shielded]
  game.field.block(0,3,2,.4,2)
  game.p.cooldown=0
  game.fire()
  assert.equal(shielded.fellAt,undefined)
}
for(const kind of ['long','short']){
  const events=[]
  const battle=new Battle(new Field(),4,(...args)=>events.push(args))
  battle.difficulty='veteran'
  battle.kind=kind
  battle.p.aim=1
  const soldier=battle.add('enemy',.25,24,-1)
  battle.p.pitch=Math.atan2(1.22-battle.p.y,24)
  battle.fire()
  assert.equal(soldier.hp,100,'Sights clear of the sleeve must miss')
  soldier.x=0
  battle.p.cooldown=0
  battle.fire()
  assert.ok(soldier.hp<100)
  const flight=events.find(([name])=>name==='hit')[2].flight
  assert.ok(Math.abs(flight-Math.hypot(24,.35)/(kind==='long'?720:330))<1e-6)

  const sighted=makeBattle()
  sighted.kind=kind
  sighted.difficulty='veteran'
  const p=sighted.p
  p.aim=1
  p.breath=Math.PI/2
  sighted.steadyAim(0,false)
  const lift=p.sightLift
  p.effort=1
  sighted.steadyAim(0,false)
  assert.ok(p.sightLift>lift && p.sightDrift>0)
  const target=sighted.add('enemy',0,60,-1)
  target.headOffset={x:.18,y:1.61,d:0}
  p.pitch=Math.atan2(1.61-p.y,60)-p.sightLift
  p.yaw=Math.atan2(.18,60)-p.sightDrift
  const ally=sighted.add('ally',.09,30,1)
  sighted.fire()
  assert.equal(sighted.shots,0)
  ally.x=2
  const cover=sighted.field.block(0,30,3,1,2)
  sighted.fire()
  assert.equal(target.hp,100)
  cover.destroyed=true
  p.cooldown=0
  sighted.fire()
  assert.equal(target.hp,0,'A shot through the moving sights meets the posed head')
  sighted.steadyAim(0,true)
  assert.ok(!p.sightDrift && !p.sightLift)
}
// Shift while aiming holds the breath, with or without anybody to shoot at.
for(const hz of [30,60,120]) for(const shotAt of [false,true]){
  const heard=[],game=new Battle(new Field(),4,name=>heard.push(name))
  assert.equal(game.fighting,false)
  const wander=(seconds,input)=>{
    let most=0
    const from=game.clock
    for(let i=0;i<seconds*hz;i++){
      if(shotAt) game.aimedAtPlayer=game.clock
      const given={...idle,...input}
      game.tick(game.focusTime(1/hz,given),given)
      if(i>seconds*hz*.3) most=Math.max(most,Math.hypot(game.p.sightLift,game.p.sightDrift))
    }
    return {most,passed:game.clock-from}
  }
  const loose=wander(3,{aim:true}),held=wander(2.2,{aim:true,run:true})
  assert.ok(game.steady>.95 && held.most<loose.most*.2,loose.most+' loose, '+held.most+' held')
  assert.ok(Math.abs(held.passed/2.2-(shotAt?.7:1))<.05,'time ran at '+held.passed/2.2)
  assert.ok(heard.includes('inhaled') && heard.filter(name=>name==='heartbeat').length>=2)
  // Nobody holds it for ever, and he is worse off for a moment afterwards.
  const spent=wander(2,{aim:true,run:true})
  assert.ok(!game.steady || game.steady<.1,'out of air')
  assert.ok(spent.most>loose.most*1.3,spent.most+' out of breath, '+loose.most+' before')
  assert.equal(heard.filter(name=>name==='released').length,1,'He does not gasp in and out while the key is down')
  wander(5,{aim:true})
  assert.ok(game.air===1 && wander(1,{aim:true}).most<loose.most*1.4)
}
for(const hz of [24,60,120]){
  for(const kind of ['long','short']){
    let raised
    const sprint=new Battle(new Field(),4,name=>{
      if(name==='shot'||name==='pistol') raised=sprint.p.sprint
    })
    sprint.kind=kind
    const running={forward:1,right:0,run:true}
    for(let i=0;i<hz;i++) sprint.tick(1/hz,running)
    sprint.trigger()
    assert.equal(sprint.shots,0)
    for(let i=0;i<hz*.15;i++) sprint.tick(1/hz,running)
    assert.equal(sprint.shots,1)
    assert.ok(raised<=.2)
    assert.ok(sprint.p.sprint>raised)
    const game=makeBattle()
    game.kind=kind
    game.p.pitch=.12
    game.p.yaw=-.17
    game.fire()
    assert.equal(game.p.shotKind,kind)
    const minPeak=kind==='long'?.026:.01
    let highest=0
    while(game.p.cooldown>0){
      game.tick(1/hz,idle)
      highest=Math.max(highest,game.kick)
    }
    assert.ok(highest>minPeak && highest<(kind==='long'?.04:.022))
    assert.equal(game.kick,0)
    assert.equal(game.p.pitch,.12)
    assert.equal(game.p.yaw,-.17)
    game.fire()
    assert.equal(game.shots,2)
  }
}

prepareHands(readFileSync(new URL('../public/hands.bin',import.meta.url)).buffer)
for(const rig of [actor('enemy',9),distantActor('enemy',9)]){
  rig.rotation.y=Math.PI
  for(const slope of [-.26,.26]){
    for(let i=0;i<=32;i++){
      rig.userData.pose({time:i/60,pace:0,aim:1,riflePitch:slope,rifleYaw:-.15,fire:Number(i===32)})
    }
    rig.updateMatrixWorld(true)
    const bore=new Vector3(0,0,-1).transformDirection(rig.userData.tip.matrixWorld)
    assert.ok(Math.abs(Math.asin(bore.y)-slope)<.035)
    assert.ok(Math.abs(Math.atan2(bore.x,-bore.z)-.15)<.035)
  }
}
// Wounded, flat for a grenade or halfway down: whoever is killed then ends up
// on the ground with his rifle, not on his head with his feet in the air.
for(const role of ['enemy','ally']) for(const lay of [0,.2,.4,.6,1]){
  const rig=actor(role,17),impact={yaw:0,side:.4,height:1.2},at=new Vector3()
  for(let i=0;i<30;i++) rig.userData.pose({time:i/60,alive:true,down:lay*Math.min(1,i/20),impact,wound:1})
  for(let i=1;i<=60;i++) rig.userData.pose({time:.5+i/60,alive:false,down:Math.min(1,lay+i/40),impact,wound:1})
  rig.updateMatrixWorld(true)
  let top=0
  rig.traverseVisible(part=>{
    const spots=part.isMesh && part.geometry.attributes.position
    for(let i=0;i<(spots?.count??0);i+=7) top=Math.max(top,part.getVertexPosition(i,at).applyMatrix4(part.matrixWorld).y)
  })
  assert.ok(top<.75,`${role} killed when ${lay} down reaches ${top.toFixed(2)} m`)
}
const rifle=hands('long'),pistol=hands('short')
for(const [root,height,rear,front] of [[rifle,rifleSight,.207,.645],[pistol,pistolSight,.102,.304]]){
  const item=root.userData.tip.parent
  for(const pace of [0,1,2,3]){
    root.userData.pose({aim:1,pace,time:pace,walk:1,landing:.8,lean:.7})
    const near=item.localToWorld(new Vector3(0,height,-rear))
    const far=item.localToWorld(new Vector3(0,height,-front))
    assert.ok(Math.abs(near.x)+Math.abs(far.x)<1e-7)
    assert.ok(Math.abs(near.y/near.z-far.y/far.z)<1e-6)
    assert.ok(Math.abs(far.y/far.z-.0056)<1e-5)
  }
}

const bolt=rifle.getObjectByName('Bolt')
const wrist=rifle.getObjectByName('Right wrist')
const spent=rifle.getObjectByName('Spent case')
for(let i=0;i<=100;i++){
  const cycleBolt=i/100
  rifle.userData.pose({cycleBolt,shotAge:.05+.48*cycleBolt})
  if(i>=14 && i<=87){
    const knob=new Vector3(.067,-.024,0).applyQuaternion(bolt.quaternion).add(bolt.position)
    assert.ok(wrist.position.distanceTo(knob)<.037)
  }
  if(i<28) assert.equal(spent.visible,false)
  if(i>50 && i<90) assert.equal(spent.visible,true)
}
const game=makeBattle()
game.fire()
game.tick(.18,idle)
game.reloadKey()
assert.ok(game.loadOnStroke)
while(game.reload){
  const cycleBolt=Math.min(1,(game.clock-.05)/.48)
  rifle.userData.pose({cycleBolt,reload:game.reloadPose,loadOnStroke:game.loadOnStroke,roundCount:1})
  if(cycleBolt>.5 && game.reload<.72) assert.equal(bolt.position.z,.033)
  game.tick(1/60,idle)
}
assert.equal(game.ammo.long,6)
rifle.userData.pose({cycleBolt:1,roundCount:6})
assert.equal(bolt.position.z,.033)
rifle.userData.pose({cycleBolt:1})
assert.equal(bolt.position.z,-.049)

const slide=pistol.getObjectByName('Slide')
const magazine=pistol.getObjectByName('Magazine')
const brass=pistol.getObjectByName('Spent case')
// The case starts tumbling from the slide's orientation even at hip fire.
pistol.userData.pose({shotAge:.033,shot:3})
assert.ok(brass.quaternion.angleTo(slide.parent.quaternion)<1e-6)
pistol.userData.pose({shotAge:.05,shot:3})
assert.ok(brass.quaternion.angleTo(slide.parent.quaternion)>.2)
for(const empty of [false,true]){
  pistol.userData.pose({shotAge:.033,empty})
  assert.equal(slide.position.z,.049)
  pistol.userData.pose({shotAge:.3,reload:.4,empty})
  assert.equal(slide.position.z,empty?.049:0)
  assert.equal(magazine.geometry.drawRange.count<magazine.geometry.attributes.position.count,empty)
  pistol.userData.pose({shotAge:.8,reload:.6,empty})
  assert.ok(magazine.geometry.drawRange.count>=magazine.geometry.attributes.position.count)
  pistol.userData.pose({shotAge:1,reload:.9,empty})
  assert.equal(slide.position.z,0)
}

const rounds=rifle.getObjectByName('Cartridges')
const strip=rifle.getObjectByName('Charger')
for(const count of [1,3,6]){
  rifle.userData.pose({reload:.5,roundCount:count})
  assert.equal(strip.visible,count>1)
  assert.equal(rounds.geometry.drawRange.count,rounds.geometry.attributes.position.count*count/6)
  const top=rounds.position.y
  rifle.userData.pose({reload:.62,roundCount:count})
  assert.ok(rounds.position.y<top)
  if(count>1) assert.ok(strip.position.y>rounds.position.y)
  rifle.userData.pose({reload:.8,roundCount:count})
  if(count>1) assert.ok(strip.position.x<-.1)
  rifle.userData.pose({reload:.99,roundCount:count})
  assert.ok(!strip.visible && !rounds.visible)
}

// Changing weapon mid-reload lowers the current pose until the handoff.
const interrupted=makeBattle()
const view={options:{still:false}}
const sample=()=>View.prototype.firstPersonMotion.call(view,interrupted)
interrupted.ammo.long=2
interrupted.refill()
interrupted.reload=.54
const fingers=wrist.children[0].morphTargetInfluences
rifle.userData.pose({reload:sample().reload})
assert.ok(fingers[1]>0)
interrupted.switch()
interrupted.tick(.1,idle)
assert.equal(sample().reload,.54)
interrupted.tick(.16,idle)
assert.equal(sample().reload,0)
assert.equal(interrupted.kind,'short')
assert.equal(interrupted.ammo.long,2)

// A close wall should tuck the weapon at the hip. Aiming restores
// alignment and reduced motion suppresses sway, tilt and landing.
const corner=makeBattle()
corner.field.block(0,1,2,1)
const atWall=()=>View.prototype.firstPersonMotion.call(view,corner)
atWall()
for(let i=0;i<30;i++){
  corner.tick(1/60,idle)
  atWall()
}
assert.ok(atWall().tuck>.9)
for(let i=0;i<30;i++){
  corner.tick(1/60,{...idle,aim:true})
  atWall()
}
assert.ok(atWall().tuck<.002)
view.options.still=true
Object.assign(corner.p,{turnLag:.1,pitchLag:.1,walk:1,landing:.5,aim:0})
for(const key of ['tuck','turn','pitch','walk','landing']) assert.equal(atWall()[key],0)
for(const root of [rifle,pistol]){
  const gun=root.userData.tip.parent
  root.userData.pose({still:true})
  gun.updateMatrix()
  const rest=gun.matrix.clone()
  root.userData.pose({walk:1,pace:.82,effort:.86,time:2.3,landing:.7,still:true})
  gun.updateMatrix()
  assert.ok(gun.matrix.equals(rest))
}
console.log('Shot recovery, sights, bolt contact, extraction, reloads, switch, wall tuck and reduced motion passed')
