import assert from 'node:assert/strict'
import {Battle} from '../src/battle.js'
import {distance,Field,point,random} from '../src/field.js'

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

// A section of eight with somebody in command, against a player who stands
// up now and then behind a wall. `strike` runs once, six seconds in.
function skirmish(seed,seconds,strike){
  const chance=Math.random
  Math.random=random(seed)
  const field=new Field(26,70,-14)
  for(const [x,d,w] of [[0,2,3.4],[-7,4,2.6],[7,5,2.6],[0,18,2.2],[10,19,2.6],[4,24,3.2],[-2,29,2.4],[-8,24,2.6],[6,34,2.4]]) field.block(x,d,w,.5,1.05,true)
  const said=[],game=new Battle(field,4,(name,a,kind)=>{if(name==='bark') said.push({a,kind,t:game.clock})})
  Object.assign(game,{difficulty:'resistance',locals:[]})
  Object.assign(game.p,{x:0,d:.7})
  const men=[[-6,24],[4,25.6],[-11,28],[10,27],[-2,30.5],[6,35.5],[-8,33],[0,36]].map(([x,d],i)=>
    Object.assign(game.add('enemy',x,d,-1),{unit:'section',training:i===4?'officer':'regular',yaw:Math.PI}))
  const seen={together:0,directed:0,sides:new Set(),hurt:0,lull:0}
  for(let i=0;i<seconds*60;i++){
    if(i===360) strike?.(game,men)
    game.tick(1/60,{...idle,crouch:game.clock%3.4>1.7})
    if(i>=360) seen.hurt+=100-game.p.hp
    if(i>=360 && i<600) seen.lull+=100-game.p.hp
    game.p.hp=100
    const going=men.filter(a=>a.hp && a.mind?.order?.goal==='flank')
    seen.together=Math.max(seen.together,going.length)
    if(men[4].directs) seen.directed++
  }
  Math.random=chance
  for(const {kind} of said) if(kind.startsWith('flank')) seen.sides.add(kind)
  return {game,men,said,seen}
}
{
  const seeds=[3,5,8,13,21,34]
  const runs=seeds.map(seed=>skirmish(seed,26))
  assert.ok(runs.some(r=>r.seen.sides.size===2),'they come round either end')
  assert.ok(runs.every(r=>r.seen.together<=2) && runs.some(r=>r.seen.together===2),'in pairs, and the others keep firing')
  assert.ok(runs.some(r=>r.seen.directed>30),'the one in command shows them where')
  // Without him they are quiet for a while, and they leave sooner.
  const fall=(game,men)=>Object.assign(men[4],{hp:0,down:1})
  const lost=seeds.map(seed=>skirmish(seed,26,fall))
  for(const {men,said} of lost){
    assert.ok(men[0].mind.unit.leaderless)
    assert.ok(!said.some(({kind,t})=>kind.startsWith('flank') && t>6.1 && t<12),'nobody sends anybody anywhere')
  }
  const sum=(list,key)=>list.reduce((total,r)=>total+r.seen[key],0)
  assert.ok(sum(lost,'lull')<sum(runs,'lull')*.6,'the first seconds: '+sum(runs,'lull')+' with him, '+sum(lost,'lull')+' without')
  assert.ok(sum(lost,'hurt')<sum(runs,'hurt'),'all of it: '+sum(runs,'hurt')+' with him, '+sum(lost,'hurt')+' without')
  const down=n=>(game,men)=>{for(const a of [men[4],...men.slice(0,n-1)]) Object.assign(a,{hp:0,down:1})}
  const without=skirmish(5,9,down(4)),withHim=skirmish(5,9,(game,men)=>{for(const a of men.slice(0,3)) Object.assign(a,{hp:0,down:1})})
  assert.ok(without.men.filter(a=>a.hp).every(a=>a.retreating),'half of them and no leader')
  assert.ok(!withHim.men.some(a=>a.hp && a.retreating),'he holds the rest together')
}

console.log('Paired fire, telegraphs, cover, spacing, contact loss, flanking pairs and the loss of a leader passed')
