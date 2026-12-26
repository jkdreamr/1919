import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {Battle} from '../src/battle.js'
import {Field} from '../src/field.js'
import {prepareHands} from '../src/handMesh.js'
import {hands} from '../src/cast.js'
import {rifleSight,pistolSight} from '../src/heldWeapons.js'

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
for(const empty of [false,true]){
  pistol.userData.pose({shotAge:.033,empty})
  assert.equal(slide.position.z,.049)
  pistol.userData.pose({shotAge:.3,reload:.4,empty})
  assert.equal(slide.position.z,empty?.049:0)
  pistol.userData.pose({shotAge:1,reload:.9,empty})
  assert.equal(slide.position.z,0)
}
console.log('Shot recovery, sight alignment, bolt contact, extraction and empty slide lock passed')
