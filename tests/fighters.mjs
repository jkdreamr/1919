import assert from 'node:assert/strict'
import {Battle} from '../src/battle.js'
import {Field,rifleHeight} from '../src/field.js'

const dt=1/60
function ready(field=new Field()){
  const events=[]
  const game=new Battle(field,4,(...args)=>events.push(args))
  game.playerHitChance=()=>1
  const guard=game.add('enemy',0,10,-1)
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
  assert.equal(crossing.hp,side===1?79:100)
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
  assert.equal(game.p.hp,89)
}
