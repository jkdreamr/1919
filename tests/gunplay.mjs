import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {Battle} from '../src/battle.js'
import {Field} from '../src/field.js'
import {prepareHands} from '../src/handMesh.js'
import {hands} from '../src/cast.js'
import {rifleSight,pistolSight} from '../src/heldWeapons.js'
import {View} from '../src/view.js'

const idle={right:0,forward:0}
const makeBattle=()=>new Battle(new Field(),4,()=>{})
for(const hz of [24,60,120]){
  for(const kind of ['long','short']){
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
