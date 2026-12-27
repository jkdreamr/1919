// One state per object: collision, sight, bullets, routes and saves agree,
// from both sides and for both shooters.
import assert from 'node:assert/strict'
import {Field,point,random} from '../src/field.js'
import {Battle} from '../src/battle.js'
import {canShut,change,place,restoreThings,saveThings,strike} from '../src/objects.js'
import {fireRifle} from '../src/npcFire.js'
import {recruit} from '../src/fighters.js'

Math.random=random(77)
const idle={forward:0,right:0,run:false,aim:false,crouch:false}
function scene(){
  const field=new Field(20,60,-10),events=[]
  const game=new Battle(field,4,(name,...rest)=>events.push([name,...rest]))
  return {field,game,events}
}
const across=(field,x,y=1)=>field.visible(point(x,0),point(x,12),y,y)

{ // A broken slat opens the same gap to eyes, rounds and shoulders.
  const {field,game}=scene()
  const fence=place(field,{id:'fence',kind:'fence',x:0,d:6,w:4,l:.12,h:1.6})
  function shoot(x,from,shooter){
    const impact={surface:'soil'}
    const range=field.ray(x,from,1,0,from<6?1:-1,0,30,0,impact)
    game.sceneryHit({x,d:from+(from<6?1:-1)*range,y:1},impact,shooter)
  }
  assert.ok(!across(field,.2) && !field.open(.5,6))
  const enemy=game.add('enemy',0,14,-1)
  shoot(.2,0,game.p)
  assert.ok(!across(field,.2))
  shoot(.2,12,enemy)
  assert.ok(across(field,.2) && !across(field,.7),'Only the struck slat is gone')
  assert.ok(!field.open(.5,6),'One slat is too narrow to climb through')
  shoot(.7,12,enemy)
  shoot(.7,0,game.p)
  assert.ok(across(field,.7) && field.open(.5,6))
  assert.ok(field.route(point(.5,0),point(.5,12)).d>6,'The route uses the new gap')
  const saved=JSON.parse(JSON.stringify(saveThings(field)))
  const blocks=field.blocks.length
  place(field,{id:'fence',kind:'fence',x:0,d:6,w:4,l:.12,h:1.6})
  assert.ok(!field.open(.5,6) && field.blocks.length===blocks,'A retry reuses the same fence')
  restoreThings(field,saved)
  assert.ok(field.open(.5,6) && across(field,.2) && !across(field,-.7))
  assert.deepEqual(fence.parts,saved.fence.parts)
}
{ // The gate lets people through exactly when it stands open.
  const {field,game,events}=scene()
  field.block(-10.6,6,18.8,.3,2.2)
  field.block(10.6,6,18.8,.3,2.2)
  const gate=place(field,{id:'gate',kind:'gate',x:0,d:6,w:2.4,l:.2})
  assert.ok(!across(field,0))
  for(let i=0;i<180;i++) game.tick(1/60,{...idle,forward:1,run:true})
  assert.ok(game.p.d<6 && game.p.speed<.05 && game.p.sprint<.05,'Nobody sprints against a barred gate')
  const walker=game.add('man',1.5,2)
  walker.dest=point(0,10)
  change(game,gate,'open')
  assert.ok(across(field,0) && events.some(([name,thing])=>name==='object' && thing===gate))
  for(let i=0;i<240;i++) game.tick(1/60,{...idle,forward:1,run:true})
  assert.ok(game.p.d>9 && walker.d>9,'The player and a walker both use the opening')
  game.p.d=6
  assert.ok(!canShut(game,gate))
  game.p.d=9
  assert.ok(canShut(game,gate))
  change(game,gate,'closed')
  assert.ok(!across(field,0))
}
{ // Stone holds. A cart wheel gives way under an enemy volley.
  const {field,game,events}=scene()
  const wall=place(field,{id:'wall',kind:'wall',x:0,d:3,w:4,l:.5,h:1.05})
  const cart=place(field,{id:'cart',kind:'cart',x:0,d:8,w:2.6,l:1.3})
  for(let i=0;i<60;i++) strike(game,wall,point(0,3),{block:wall.blocks[0]},game.p)
  assert.ok(!across(field,0) && wall.state==='whole')
  Object.assign(game.p,{x:0,d:6})
  const enemy=game.add('enemy',0,22,-1)
  enemy.mind=recruit(enemy)
  enemy.mind.skill={spread:1,lead:.65}
  let shots=0
  while(cart.state==='whole' && shots++<200){
    // Aim low at the bed, where the wheel is.
    const impact={surface:'soil'}
    const range=field.ray(0,22,1.3,0,-1,-.035,30,0,impact)
    game.sceneryHit({x:0,d:22-range,y:1.3-.035*range},impact,enemy)
  }
  assert.equal(cart.state,'broken')
  assert.equal(shots,16)
  assert.ok(across(field,5) && cart.blocks[0].h<1)
  assert.equal(events.filter(([name])=>name==='object').length,1)
  // A rifleman who misses to one side breaks the lamp beside his target.
  const lantern=place(field,{id:'lamp',kind:'lantern',x:5.64,d:5,y:1.35})
  Object.assign(game.p,{x:6,d:6,y:1.57})
  Object.assign(enemy,{x:6,d:22,target:game.p})
  enemy.mind.track={actor:game.p,t:0,x:6,d:6,y:1.4,vx:0,vd:0,vy:0,since:-9}
  fireRifle(game,enemy,0)
  assert.equal(game.p.hp,100)
  assert.equal(lantern.state,'broken')
  assert.equal(lantern.struckBy,enemy)
}
console.log('Fence, gate, wall, cart and lantern share one state across sight, fire, movement and saves')
