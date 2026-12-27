// node tests/movement.mjs [path to a baseline checkout]
// To reproduce the comparison from the repository root:
//   base=$(mktemp -d)
//   git archive bbed3d915ee1fb41f67b21291c55cef45fd74733 package.json 'src/*.js' 'src/*.json' | tar -x -C "$base"
//   node tests/movement.mjs "$base"
// Exercise gameplay entry points, independently of the training simulator.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {bearing,distance,point,random} from '../src/field.js'
import {attention} from '../src/attention.js'

async function simulation(root){
  const {Battle}=await import(new URL('battle.js',root))
  const {Field}=await import(new URL('field.js',root))
  const {neighborhood}=await import(new URL('residents.js',root))
  const {spaceActors}=await import(new URL('spacing.js',root))
  return {Battle,Field,neighborhood,spaceActors}
}

const current=await simulation(new URL('../src/',import.meta.url))
const count=768

function passing(setup){
  const game=new current.Battle(new current.Field(),0,()=>{})
  const a=game.add('woman',0,2)
  a.ambient=true
  game.p.speed=4
  game.lastDirection=0
  setup(game,a)
  attention(game,[a],1/60)
  return a.stepAside||0
}
assert.equal(passing(()=>{}),1)
assert.equal(passing(game=>game.field.block(.78,2,.2,1)),-1)
assert.equal(passing(game=>game.add('man',1,2)),-1)
assert.equal(passing(game=>game.field.block(0,1,4,.2)),0)
assert.equal(passing((game,a)=>{a.partner=game.add('man',1,2)}),0)
assert.equal(passing((game,a)=>{a.alarmed=true}),0)
assert.equal(passing((game,a)=>{a.ambient=false}),0)

// A civilian obscured by the field must have no influence on footwork.
function opening(side,obscured){
  const game=new current.Battle(new current.Field(20,40,-10),4,()=>{})
  const a=game.add(side<0?'enemy':'ally',0,10,side)
  if(side>0){
    game.add('enemy',0,0,-1)
    game.p.x=6
    game.p.d=10
  }
  a.cooldown=2
  if(obscured){
    const bystander=game.add('woman',obscured.x,obscured.d)
    game.field.obscured=(from,to)=>to===bystander
  }
  game.ai(a,0)
  return a.mind.step
}
for(const side of [-1,1]){
  const first=opening(side)
  assert.ok(first)
  assert.deepEqual(opening(side,first),first)
}

// One combat step among friendly rifles and unarmed bystanders. Freeze
// the bystanders to isolate the mover, then check the actual walk to the
// next decision, including braking, at three simulation rates.
function fight({Battle,Field},rng,hz,side){
  const field=new Field(24,50,-12)
  const game=new Battle(field,4,()=>{})
  const actor=game.add(side<0?'enemy':'ally',0,10,side)
  actor.seed=Math.floor(rng()*1e5)
  actor.cooldown=1.4+rng()
  const target=side<0?game.p:game.add('enemy',0,0,-1)
  Object.assign(target,{x:6*rng()-3,d:4*rng()-2})
  actor.yaw=bearing(actor,target)
  const others=[]
  if(side>0){
    Object.assign(game.p,{x:4*rng()-2,d:11.1+2*rng(),aim:rng()})
    game.p.yaw=bearing(game.p,target)
    others.push(game.p)
  }
  for(let i=0;i<4;i++){
    const angle=rng()*2*Math.PI
    const radius=.89+rng()*2.4
    const pos=point(Math.sin(angle)*radius,10+Math.cos(angle)*radius)
    if(others.some(b=>distance(pos,b)<.9)) continue
    const friend=i%2
    const person=game.add(friend?actor.role:'man',pos.x,pos.d,friend?side:0)
    person.yaw=bearing(person,target)
    person.aim=friend
    others.push(person)
  }
  if(rng()<.5) field.block(rng()<.5?-1.4:1.4,7.8,1.6,.4,1.05)
  const inSights=()=>{
    const x=actor.x-game.p.x,d=actor.d-game.p.d
    const vx=Math.sin(game.p.yaw),vd=Math.cos(game.p.yaw)
    return x*vx+d*vd>0 && Math.abs(x*vd-d*vx)<.47
  }
  const clear=side>0 && !inSights()
  let contact=false,crossed=false
  game.ai(actor,0)
  assert.equal(actor.target,target)
  // With a wall in reach he runs for it, and he leaves the player's sights
  // before anything else. Otherwise he takes one stride.
  const end=actor.mind.step??actor.mind.shoulder??actor.mind.cover
  assert.ok(end && field.open(end.x,end.d))
  const plannedContact=others.some(b=>distance(end,b)<(b===game.p?.845:.77))
  for(let i=1;i<=hz && i/hz<Math.max(actor.mind.stepAt,actor.mind.shoulder?actor.mind.yieldUntil:0);i++){
    game.clock=i/hz
    actor.cooldown-=1/hz
    game.ai(actor,1/hz)
    assert.ok(field.open(actor.x,actor.d))
    if(others.some(b=>distance(actor,b)<(b===game.p?.845:.77))) contact=true
    if(clear && inSights()) crossed=true
  }
  // Independent check of the firing lane at the end of the actual walk.
  const yaw=bearing(actor,target)
  const blocked=others.some(b=>{
    const x=b.x-actor.x,d=b.d-actor.d
    const along=x*Math.sin(yaw)+d*Math.cos(yaw)
    return along>0 && along<distance(actor,target) && Math.abs(x*Math.cos(yaw)-d*Math.sin(yaw))<.47
  })
  const result={plannedContact,contact,blocked,metres:distance(point(0,10),actor)}
  if(side>0) result.crossedPlayerSights=crossed
  return result
}

// Walk past a resident on a horizontal or vertical work route. Include
// children, workers at rest and a wall blocking one shoulder. Count real
// player displacement by the post-movement collision solver.
function street({Battle,Field,neighborhood,spaceActors},rng,hz){
  const field=new Field()
  const game=new Battle(field,0,()=>{})
  const speed=2.4+3.8*rng()
  const lateral=1.3*rng()-.65
  const horizontal=rng()<.5
  const resting=rng()<.35
  const child=rng()<.3
  const start=horizontal?point(-6,32):point(0,38)
  const end=resting?point(0,32):horizontal?point(6,32):point(0,26)
  const duration=distance(start,end)/(child?2.6:1.25)
  const a={start,end,seed:Math.floor(1e5*rng()),pause:6,phase:0,duration,
    role:child?'child':'woman',activity:'basket',ambient:true,hp:100,side:0,yaw:bearing(start,end)}
  if(!horizontal && rng()<.45) field.block(lateral>0?-1:1,32,.4,6,2)
  field.districts=new Map([[0,{x:0,d:32,residents:[a]}]])
  game.lastDirection=0
  Object.assign(game.p,{x:lateral,d:27,speed})
  game.clock=resting?duration:duration/2-5/speed
  let push=0,decided=false
  for(let i=0;i<=Math.ceil(9*hz/speed);i++){
    game.locals=neighborhood(game,1/hz)
    if(a.stepAside) decided=true
    const before=point(game.p.x,game.p.d)
    spaceActors(game)
    push+=distance(before,game.p)
    assert.ok(field.open(a.x,a.d))
    game.p.d+=speed/hz
    game.clock+=1/hz
  }
  assert.ok(!a.stepAside)
  return {decided,pushed:push>.01,metresPushed:push}
}

function measure(sim){
  const results={}
  for(const role of ['enemy','ally','civilian']){
    const totals={}
    const rng=random(3158207)
    for(let i=0;i<count;i++){
      const hz=[24,60,120][i%3]
      const run=role==='civilian'?street(sim,rng,hz):fight(sim,rng,hz,role==='enemy'?-1:1)
      for(const [key,value] of Object.entries(run)) totals[key]=(totals[key]||0)+Number(value)
    }
    results[role]=totals
  }
  return results
}

const original=Math.random
function run(sim){
  Math.random=random(745912)
  try{return measure(sim)}finally{Math.random=original}
}
const result=run(current)
console.log('Movement per',count,'encounters per role',result)
for(const role of ['enemy','ally']){
  assert.ok(result[role].contact<count*.12)
  assert.ok(result[role].blocked<count*.23)
  assert.ok(result[role].metres>count)
}
assert.ok(result.civilian.pushed<count*.1)
if(process.argv[2]){
  const base=await simulation(pathToFileURL(resolve(process.argv[2],'src')+'/'))
  const previous=run(base)
  console.log('Baseline',previous)
  for(const role of ['enemy','ally']){
    assert.ok(result[role].contact<previous[role].contact)
    assert.ok(result[role].blocked<previous[role].blocked)
    assert.ok(result[role].metres>previous[role].metres*.9)
  }
  assert.ok(result.ally.crossedPlayerSights<previous.ally.crossedPlayerSights)
  assert.ok(result.civilian.pushed<previous.civilian.pushed)
  assert.ok(result.civilian.metresPushed<previous.civilian.metresPushed)
}
