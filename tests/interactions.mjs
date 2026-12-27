import assert from 'node:assert/strict'
import {canSee,checkGaze} from '../src/attention.js'
import {Battle} from '../src/battle.js'
import {bearing,distance,Field} from '../src/field.js'
import {Front,fronts} from '../src/front.js'
import {Mission} from '../src/mission.js'
import {build} from '../src/world.js'

const idle={forward:0,right:0,run:false,crouch:false,aim:false}

// A near miss cannot pull the shot off a farther soldier. A pistol shot
// gets full damage only for a direct hit on the current head pose.
for(const reverse of [false,true]){
  const game=new Battle(new Field(),4,()=>{})
  game.kind='short'
  game.p.cooldown=0
  const near=game.add('enemy',.31,4,-1)
  const far=game.add('enemy',0,8,-1)
  if(reverse) game.people.reverse()
  game.p.pitch=Math.atan2(1.15-game.p.y,8)
  game.trigger()
  assert.equal(near.hp,100)
  assert.equal(far.hp,42)
  game.p.cooldown=0
  game.p.pitch=0
  near.headOffset={x:-.29,d:-.07,y:1.55}
  game.trigger()
  assert.equal(near.hp,0)
  assert.equal(far.hp,42)
  assert.equal(game.hits,2)
}
{
  const game=new Battle(new Field(),4,()=>{})
  game.kind='short'
  game.p.cooldown=0
  const enemy=game.add('enemy',0,9,-1)
  enemy.headOffset={x:.15,d:0,y:1.56}
  game.trigger()
  assert.equal(enemy.hp,42)
  game.p.cooldown=0
  game.p.pitch=Math.atan2(1.87-game.p.y,9)
  game.trigger()
  assert.equal(enemy.hp,42)
  game.p.cooldown=0
  game.p.pitch=0
  game.p.yaw=Math.atan2(.15,9)
  game.field.block(0,5,2,.2,1.7)
  game.trigger()
  assert.equal(enemy.hp,42)
  assert.equal(game.hits,1)
}

// A crouched fighter's head can lean across an otherwise open lane.
for(const side of [0,1]){
  const game=new Battle(new Field(),4,()=>{})
  game.p.cooldown=0
  const mate=game.add(side?'ally':'woman',.32,4,side)
  const enemy=game.add('enemy',0,8,-1)
  mate.headOffset={x:-.31,d:.04,y:1.54}
  game.trigger()
  assert.equal(game.shots,0)
  assert.equal(game.ammo.long,6)
  assert.equal(enemy.hp,100)
  mate.headOffset.y=.85
  game.trigger()
  assert.equal(game.shots,1)
  assert.ok(!enemy.hp || enemy.downed)
}

// A narrow miss must clear the player. Timber can stop the same round
// on either side of him, but only the second path makes a passing crack.
for(const depth of [4,-1]){
  const field=new Field()
  field.block(-.34*(8-depth)/8,depth,.16,.3,2,false,'wood')
  const events=[]
  const game=new Battle(field,4,(...args)=>events.push(args))
  const guard=game.add('enemy',0,8,-1)
  game.playerHitChance=()=>0
  game.ai(guard,1/60)
  guard.cooldown=0
  const savedRandom=Math.random
  try{
    Math.random=()=>.5
    game.ai(guard,1/60)
  }finally{
    Math.random=savedRandom
  }
  const impact=events.find(([event])=>event==='impact')
  assert.equal(impact[2].surface,'wood')
  assert.ok(Math.abs(impact[1].d-depth-.15)<.001)
  const pass=events.find(([event])=>event==='nearMiss')
  assert.equal(!!pass,depth<0)
  if(pass) assert.ok(distance(pass[1],game.p)>.3)
  assert.equal(game.p.hp,100)
}

// A soldier working the bolt behind a crate lowers his head below the
// original shot, then rises to fire. In an open lane he keeps moving.
for(const hz of [24,60,120]){
  for(const cover of [true,false]){
    const field=new Field()
    if(cover)field.block(0,6,8,1,.9,true,'wood')
    const shots=[]
    const battle=new Battle(field,4,(e,a)=>{if(e==='enemy')shots.push([a.duck,a.shotAt])})
    battle.p.d=-2
    battle.p.y=1.57
    const guard=battle.add('enemy',0,7.65,-1)
    guard.cooldown=0
    const dt=1/hz
    battle.ai(guard,dt)
    guard.mind.rounds=1
    guard.cooldown=0
    battle.ai(guard,dt)
    for(let i=0;i<.5*hz;i++)battle.tick(dt,idle)
    assert.equal(shots.length,1)
    assert.equal(guard.duck>.9,cover)
    assert.ok(guard.mind.reloadUntil>battle.clock)
    if(cover){
      battle.p.cooldown=0
      battle.p.pitch=Math.atan2(1.28-battle.p.y,guard.d-battle.p.d)
      battle.fire()
      assert.equal(guard.hp,100)
    }
    for(let i=0;i<4*hz && shots.length===1;i++)battle.tick(dt,idle)
    assert.equal(shots.length,2)
    assert.ok(!shots[1][0])
    assert.ok(shots[1][1]>guard.mind.reloadUntil)
  }
}

// Triggering into an occupied lane must not consume ammunition or queue
// a delayed shot. A second press can clear the crouching evacuee.
for(const hz of [24,60,120]){
  const dispatch=new Front(new Field(),fronts[1],()=>{})
  Object.assign(dispatch.p,{x:-4,d:56,yaw:0})
  dispatch.ammo.long=3
  dispatch.reloadKey()
  const start=dispatch.reload
  for(let frame=0;frame<.45*hz;frame++) dispatch.update(1/hz,{...idle,interact:true})
  assert.ok(dispatch.signalTime>0)
  assert.equal(dispatch.reload,start)
  dispatch.switch()
  assert.equal(dispatch.swap,0)
  dispatch.update(1/hz,idle)
  assert.ok(dispatch.reload>start)
  dispatch.switch()
  for(let frame=0;frame<=.5*hz;frame++) dispatch.update(1/hz,idle)
  assert.equal(dispatch.kind,'short')
  assert.equal(dispatch.ammo.long,3)
  dispatch.update(1/hz,{...idle,interact:true})
  dispatch.trigger()
  assert.equal(dispatch.shots,0)
  dispatch.update(1/hz,{...idle,fire:true})
  assert.equal(dispatch.signalTime,0)
  assert.equal(dispatch.shots,1)

  const game=new Battle(new Field(),4,()=>{})
  const crossing=game.add('woman',0,4)
  const beside=game.add('man',.8,5)
  const beyond=game.add('woman',0,13)
  const target=game.add('enemy',0,9,-1)
  target.stun=4
  game.p.cooldown=0
  game.trigger()
  assert.equal(game.shots,0)
  assert.ok(game.holdFireUntil>game.clock)
  assert.ok(!beside.duckUntil)
  for(let i=0;i<hz/4;i++) game.tick(1/hz,idle)
  assert.ok(crossing.duck>.9)
  assert.equal(target.hp,100)
  assert.equal(game.ammo.long,6)
  game.trigger()
  assert.equal(game.ammo.long,5)
  assert.equal(game.hits,1)
  assert.ok(beside.duckUntil>game.clock)
  assert.ok(!beyond.duckUntil)
  // She stays down for as long as somebody might still shoot, then gets up.
  for(let i=0;i<hz*40 && crossing.duck;i++) game.tick(1/hz,idle)
  assert.equal(crossing.duck,0)

  const squad=new Battle(new Field(),4,()=>{})
  const ally=squad.add('ally',0,3,1)
  squad.add('enemy',0,10,-1).stun=2
  squad.p.cooldown=0
  squad.tick(1/hz,idle)
  squad.trigger()
  assert.equal(squad.shots,0)
  for(let i=0;i<hz && !squad.shots;i++) squad.tick(1/hz,{...idle,fire:true})
  assert.ok(Math.abs(ally.x)>.1)
  assert.equal(squad.hits,1)

  // An ally hurrying back from the advance must clear the player's
  // sights even outside normal combat range, using the unobstructed side.
  for(const side of [-1,1]){
    const road=new Field()
    road.block(side*1.05,13,1.12,2,2)
    const patrol=new Battle(road,4,()=>{})
    const returning=patrol.add('ally',0,13,1)
    patrol.add('enemy',0,42,-1).stun=2
    patrol.p.cooldown=0
    patrol.trigger()
    assert.equal(patrol.shots,0)
    for(let frame=0;frame<hz && !patrol.shots;frame++){
      patrol.tick(1/hz,{...idle,fire:true})
      assert.ok(road.open(returning.x,returning.d))
    }
    assert.ok(side*returning.x<-.12)
    assert.equal(patrol.hits,1)
    assert.equal(patrol.ammo.long,5)
  }
}

// A sight line can change between attention decisions.
const field=new Field()
const observer={x:0,d:3,yaw:0,hp:100,ambient:true}
const passer={x:0,d:6,hp:100}
observer.gaze=observer.partner=passer
checkGaze({field},observer)
assert.equal(observer.gaze,passer)
passer.d=2
checkGaze({field},observer)
assert.equal(observer.gaze,null)
assert.equal(observer.partner,null)
passer.d=6
observer.gaze=passer
observer.attention='signal'
field.block(0,4,2,.2)
checkGaze({field},observer)
assert.equal(observer.gaze,null)
assert.equal(observer.attention,'work')

const prison=new Mission(build(2),2,()=>{},{stage:2,pose:[-1.7,15,0,0]})
const friend=prison.tags.cell3
assert.ok(canSee(prison,friend,prison.p))
prison.p.d=22
assert.ok(!canSee(prison,friend,prison.p))

// Standalone fronts: a wounded scout is bound and brought back, a family gets
// indoors past a player who stands in their way.
for(const hz of [24,60,120]){
  const camp=build(4)
  for(const fraction of [.5,1]){
    const rescue=new Front(camp,fronts[3],()=>{})
    const scout=rescue.contact
    Object.assign(rescue.p,{x:scout.x,d:scout.d+2,yaw:Math.PI})
    assert.ok(!rescue.near)
    Object.assign(rescue.p,{d:scout.d+1,yaw:0})
    assert.ok(!rescue.near)
    rescue.p.yaw=Math.PI
    rescue.p.jump=.2
    assert.ok(!rescue.near)
    rescue.p.jump=0
    for(const a of rescue.people) a.cooldown=30
    for(let i=0;i<hz/2;i++) rescue.update(1/hz,{...idle,interact:true})
    assert.equal(rescue.treating,scout)
    assert.ok(rescue.p.crouch>.95 && rescue.aidProgress>=.49)
    rescue.update(1/hz,idle)
    assert.ok(!scout.bandaged && !rescue.treating)
    for(let i=0;i<=hz;i++) rescue.update(1/hz,{...idle,interact:true})
    const target=rescue.retreat
    assert.ok(target && scout.bandaged && !rescue.treating)
    assert.equal(rescue.evacuee,scout)
    assert.ok(!rescue.squad.includes(scout))
    assert.equal(rescue.pending,2)
    rescue.hits+=2
    rescue.p.x=scout.x+fraction*(target.x-scout.x)
    rescue.p.d=scout.d+fraction*(target.d-scout.d)
    for(let i=0;i<12*hz && rescue.retreat;i++) rescue.update(1/hz,idle)
    assert.ok(rescue.extracted && distance(scout,target)<1)
    assert.ok(rescue.squad.includes(scout))
    assert.equal(rescue.pending,1)
  }
  const road=build(6)
  for(let stage=0;stage<3;stage++){
    const g=new Front(road,fronts[2],()=>{},stage)
    // Isolate civilian navigation from casualties and wave progression.
    g.damage=()=>{}
    const family=g.family
    Object.assign(g.p,{x:g.contact.x-1.6,d:g.contact.d})
    for(let i=0;i<hz/2;i++) g.update(1/hz,{...idle,interact:true})
    assert.ok(g.signalTime>0)
    g.update(1/hz,idle)
    assert.equal(g.signalTime,0)
    for(let i=0;i<hz+2 && !g.signaled;i++) g.update(1/hz,{...idle,interact:true})
    assert.ok(g.signaled)
    const lead=family[0]
    const stop=road.nearest((lead.x+lead.dest.x)/2,(lead.d+lead.dest.d)/2)
    Object.assign(g.p,stop)
    for(let i=0;i<10*hz && family.some(a=>!a.seated);i++) g.update(1/hz,idle)
    assert.ok(family.every(a=>a.seated && !a.dest),'Family blocked en route to shelter')
    assert.ok(distance(g.p,stop)<.05,'Family displaced a stationary player')
  }
}
console.log('Sight lines, interrupted calls and obstructed family crossings passed')
