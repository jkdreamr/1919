import assert from 'node:assert/strict'
import {Battle} from '../src/battle.js'
import {distance,Field,rifleHeight} from '../src/field.js'

const dt=1/60
{
  const field=new Field()
  const battle=new Battle(field,4,()=>{})
  const guard=battle.add('enemy',.77,10,-1)
  battle.ai(guard,dt)
  const wall=field.block(.4,10,.15,2)
  battle.fire()
  assert.equal(guard.mind.pressure,0)
  wall.destroyed=true
  battle.p.cooldown=0
  battle.fire()
  assert.ok(guard.mind.pressure>.42)
  assert.equal(guard.hp,100)
}
function ready(field=new Field()){
  const events=[]
  const game=new Battle(field,4,(...args)=>events.push(args))
  game.playerHitChance=()=>1
  const guard=game.add('enemy',0,10,-1)
  guard.cooldown=1.5
  game.ai(guard,dt)
  Object.assign(guard,{cooldown:0,x:0,d:10})
  return {game,guard,events}
}

// A shot follows the actual barrel line. A fighter who steps in front
// after acquisition takes the round. A civilian cancels it entirely.
for(const side of [1,0,-1]){
  const {game,guard,events}=ready()
  const crossing=game.add('man',0,5,side)
  game.ai(guard,dt)
  assert.equal(game.p.hp,100)
  // A rifle hit is a rifle hit: two at most, whoever it lands on.
  if(side===1) assert.ok(crossing.hp<50)
  else assert.equal(crossing.hp,100)
  assert.equal(guard.mind.rounds,side===1?4:5)
  assert.equal(events.some(([name])=>name==='enemy'),side===1)
}

// The intended aim point is still visible, but cover catches the
// dispersed round. The stopped shot cannot suppress the player.
{
  const {game,guard,events}=ready()
  delete game.playerHitChance
  game.field.block(-.23,5,.21,.4,2,false,'wood')
  const rolls=[.95,.45,.5,.5]
  guard.mind.roll=()=>rolls.shift()??.5
  guard.mind.stepAt=1
  game.ai(guard,dt)
  assert.equal(game.p.hp,100)
  assert.equal(events.find(([name])=>name==='impact')[2].surface,'wood')
  assert.ok(!events.some(([name])=>name==='nearMiss'))
}

// Simulate the mountain field contract independently of its terrain:
// local sight heights, world-space ray slope, local impact height.
for(const grade of [-.5,.5]){
  const field=new Field()
  field.elevation=(x,d)=>grade*d
  let slope
  field.ray=(x,d,y,vx,vd,vy,max,pad,impact)=>{
    if(impact){
      assert.equal(y,rifleHeight)
      slope=vy
    }
    return max
  }
  const {game,guard,events}=ready(field)
  game.ai(guard,dt)
  const end=events.find(([name])=>name==='enemy')[2]
  assert.ok(Math.abs(slope-(.01-grade))<1e-6)
  assert.ok(Math.abs(end.y-1.4)<1e-6)
  assert.equal(game.p.hp,100-game.rifleWound)
}

// A companion in a gully below the rifle is outside the firing lane.
{
  const field=new Field()
  field.elevation=(x,d)=>Math.abs(d-5)<1?-4:0
  const {game,guard}=ready(field)
  game.add('enemy',0,5,-1)
  game.ai(guard,dt)
  assert.equal(game.p.hp,100-game.rifleWound)
}

const idle={forward:0,right:0,crouch:false,aim:false,run:false}
function advance(game,seconds,hz=60){
  for(let i=0;i<Math.round(seconds*hz);i++) game.tick(1/hz,idle)
}

for(const hz of [24,60,120]){
  let shots=0
  const game=new Battle(new Field(),4,event=>{if(event==='ally') shots++})
  const ally=game.add('man',2,1,1)
  ally.yaw=0
  ally.escortSide=1
  ally.command={x:2,d:12,until:8}
  advance(game,4,hz)
  assert.ok(distance(ally,ally.command)<.5)
  const enemy=game.add('enemy',2,24,-1)
  enemy.cooldown=10
  enemy.guardPoint={x:2,d:24}
  advance(game,3,hz)
  assert.ok(shots>0)
  assert.ok(distance(ally,ally.command)<.5)
  advance(game,3,hz)
  assert.ok(distance(ally,game.p)<6.4)
}

// A local report alerts a guard facing away. The other sentries are
// too far away for the call and keep their own posts.
{
  const game=new Battle(new Field(40,70),4,()=>{})
  const scout=game.add('enemy',0,10,-1)
  const near=game.add('enemy',4,10,-1)
  const far=game.add('enemy',38,10,-1)
  const friend=game.add('man',-28,50,1)
  for(const a of game.people){
    a.guardPoint={x:a.x,d:a.d}
    a.cooldown=8
    a.yaw=a===scout?Math.PI:0
  }
  advance(game,.16)
  assert.equal(scout.target,game.p)
  assert.equal(near.target,null)
  advance(game,.55)
  assert.equal(near.target,game.p)
  assert.equal(far.target,null)
  advance(game,3)
  assert.ok(distance(far,far.guardPoint)<.5)
  assert.ok(distance(friend,friend.guardPoint)<.5)
}

// An occluded shot gives a search direction, never a firing solution.
{
  const field=new Field()
  field.block(0,5,6,1,3)
  const game=new Battle(field,4,()=>{})
  const guard=game.add('enemy',0,10,-1)
  guard.yaw=0
  game.fire()
  game.p.x=2.6
  advance(game,.1)
  const sound={...guard.mind.sound}
  assert.ok(distance(sound,{x:0,d:0})<1.5)
  assert.equal(guard.target,null)
  game.p.x=2
  advance(game,.45)
  assert.deepEqual(guard.mind.sound,sound)
  assert.equal(guard.target,null)
  assert.equal(guard.mind.rounds,5)
  assert.ok(distance(guard,sound)<9.9)
}

// A casualty at the line sends the surviving rifle back, then he can
// recover and engage even if pressure continues.
{
  const {game,guard}=ready()
  const mate=game.add('enemy',1,10,-1)
  game.damage(mate,100)
  advance(game,1)
  assert.ok(guard.d>10.25)
  assert.ok(guard.mind.lossUntil>game.clock)
  for(let i=0;i<300;i++){
    guard.mind.pressure=.9
    game.tick(dt,idle)
  }
  assert.ok(guard.shotAt>0)
}

// Sample the complete acquire, turn, fire and reload loop with a
// reproducible spread of experience, footwork and timing.
function sample(difficulty,mode){
  let shots=0,hits=0
  for(let i=0;i<40;i++){
    const game=new Battle(new Field(30,70,-10),4,event=>{
      if(event==='enemy') shots++
    })
    game.difficulty=difficulty
    game.damage=()=>hits++
    const guard=game.add('enemy',0,14,-1)
    guard.seed+=i*39
    guard.cooldown=1.3
    for(let frame=0;frame<20*60;frame++){
      if(mode==='pressure' && guard.mind) guard.mind.pressure=.9
      const right=mode==='moving'?Math.sign(Math.cos(game.clock*1.8)):0
      game.tick(dt,{...idle,right})
    }
  }
  assert.ok(shots>200)
  return hits/shots
}
const resistance=sample('resistance')
assert.equal(resistance,sample(undefined))
assert.ok(resistance>sample('story')+.06)
assert.ok(resistance<sample('veteran')-.06)
assert.ok(resistance>sample('resistance','moving')+.035)
assert.ok(resistance>sample('resistance','pressure')+.1)
console.log('NPC ballistics, terrain, command, sentry, hearing, casualty and difficulty checks passed')
