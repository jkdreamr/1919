import assert from 'node:assert/strict'
import {Battle} from '../src/battle.js'
import {distance,Field,point} from '../src/field.js'

const idle={forward:0,right:0}

// Run the whole combat loop, including the gunshot, bolt cycle and duck.
for(const hz of [24,60,120]){
  const field=new Field()
  field.block(-1,10,2,.5,1.05)
  const game=new Battle(field,4,()=>{})
  const pin=game.add('enemy',-1,12,-1)
  const mover=game.add('enemy',1,12,-1)
  pin.cooldown=.9
  mover.cooldown=1.85
  let origin,anchor,ducked=false,raised=false
  for(let i=0;i<4*hz && !mover.shotAt;i++){
    game.tick(1/hz,idle)
    const start=mover.mind.boundAt
    if(start===game.clock){
      assert.ok(start-pin.shotAt>=.12 && start-pin.shotAt<=.5)
      origin=point(mover.x,mover.d)
      anchor=point(pin.x,pin.d)
    }
    if(!origin) continue
    const elapsed=game.clock-start
    if(elapsed<1){
      assert.ok(distance(pin,anchor)<.05)
      if(pin.duck>.8) ducked=true
      assert.ok(mover.aim<.3)
    }
    if(elapsed<1.65) assert.equal(mover.shotAt,undefined)
    if(elapsed>1 && !mover.walk && mover.aim>.9 && !mover.shotAt) raised=true
  }
  assert.ok(origin && ducked && raised)
  assert.ok(mover.x-origin.x>1.5)
  assert.ok(mover.shotAt && mover.shotAt-pin.shotAt>.33)
}

// Set the next observation relative to a real opening shot. Keep initial
// positions fixed to vary just the geometry and eligibility of the pair.
function line(count=2){
  const game=new Battle(new Field(),4,()=>{})
  const squad=[0,2,-2].slice(0,count).map(x=>game.add('enemy',x,12,-1))
  for(const soldier of squad){
    soldier.cooldown=2
    game.ai(soldier,0)
    soldier.mind.step=null
    soldier.mind.stepAt=5
  }
  const [pin,mover,other]=squad
  game.clock=1
  pin.cooldown=0
  game.ai(pin,0)
  assert.equal(pin.shotAt,1)
  game.clock=1.25
  return {game,pin,mover,other}
}

{
  const {game,mover,other}=line(3)
  // A low wall shelters the diagonal landing, but not the wider step.
  game.field.block(2.69,8.4,.35,.3,1.05)
  game.ai(mover,0)
  game.ai(other,0)
  assert.equal(mover.mind.boundAt,game.clock)
  assert.ok(mover.mind.step.x>3 && mover.mind.step.d<11)
  assert.equal(other.mind.boundAt,-Infinity)
  // Break contact during the bound. The last observation becomes a
  // search, never a licence to fire through the wall.
  game.field.block(0,6,12,.5,3)
  for(let i=0;i<90;i++) game.tick(1/60,idle)
  assert.equal(mover.target,null)
  assert.equal(mover.mind.boundAt,-Infinity)
  assert.equal(mover.shotAt,undefined)
}

for(const disrupt of [
  ({game})=>game.field.block(1,12,.2,1,2), // both still see the player
  ({game})=>game.field.block(3.8,11,2,4,2), // both outward steps blocked
  ({game})=>{game.clock=1.6},
  ({pin})=>{pin.mind.reloadUntil=3},
  ({pin})=>{pin.mind.pressure=.8},
  ({mover})=>{mover.guardPoint=point(mover.x,mover.d)},
  ({mover})=>{mover.mind.pressure=.8}
]){
  const squad=line()
  disrupt(squad)
  const {game,mover}=squad
  game.ai(mover,0)
  assert.equal(mover.target,game.p)
  assert.equal(mover.mind.boundAt,-Infinity)
}

console.log('Paired fire, telegraphs, cover, spacing and contact loss passed')
