import assert from 'node:assert/strict'
import {random,point} from '../src/field.js'
import {Mountains} from '../src/withdrawal.js'
import {Mission} from '../src/mission.js'
import {build} from '../src/world.js'

Math.random=random(1920)
const idle={forward:0,right:0,interact:false}
let save
function event(name,value){
  if(name==='save') save=JSON.parse(JSON.stringify(value))
}
function resume(checkpoint){
  return new Mountains(build(5,null,'mountains'),event,checkpoint,[],'father','resistance')
}
let game=resume()
function reach(pos){
  Object.assign(game.p,game.field.nearest(pos.x,pos.d))
  game.describe()
}
function use(){
  game.interact()
  for(let i=0;i<100 && game.action?.time;i++) game.update(1/30,{...idle,interact:true})
}
reach(game.tags.lookout)
use()
assert.equal(game.stage,1)
assert.ok(game.queue.some(line=>line.includes('released this spring')))
game.skipExchange()
reach(point(0,8))
Object.assign(game.tags.lookout,point(-1,8))
game.update(1/30,idle)
assert.equal(game.stage,2)
reach(point(-30,37))
game.lineHeld=23.99
game.update(1/30,idle)
game=resume(save)
assert.equal(game.route,0)
assert.ok(game.relay)
reach(point(-32,51))
game.lineHeld=17.99
game.update(1/30,idle)
assert.equal(game.stage,3)
for(const index of [0,1]){
  reach(game.stations[index])
  game.coverStation(1)
  assert.ok(game.progress[index]>0 && game.progress[index]<1)
  game.coverStation(100)
  use()
  game=resume(save)
  assert.ok(game.posts[index])
}
assert.ok(game.tags.casualty.bandaged)
game.deadline=game.clock
game.update(1/30,idle)
assert.equal(game.stage,4)
assert.ok(game.evacuating.slice(6,9).every(a=>a.missing))
for(const a of game.evacuating.slice(0,6)) a.arrived=a.safe=true
game.update(1/30,idle)
assert.equal(game.stage,5)
for(const index of [1,0]){
  reach(game.sections[index])
  use()
  game=resume(save)
  assert.ok(game.gathered[index])
  assert.ok(game.pair(index).every(a=>!a.seated))
}
assert.equal(game.stage,6)
const blocked=save
assert.equal(game.field.open(30,105),false)
reach(point(25,105))
for(let n=0;n<3;n++){
  Object.assign(game.p,{yaw:Math.PI/2,pitch:-.1,cooldown:0})
  game.fire()
}
assert.equal(game.stage,7)
assert.ok(game.field.open(30,105))
game=resume(blocked)
reach(point(28.5,105))
use()
game=resume(save)
assert.equal(game.stage,7)
assert.ok(game.field.open(30,105))
assert.ok(game.evacuating.slice(9).every(a=>a.released))
assert.ok(game.alive.length)
for(const a of game.evacuating.slice(9)) a.safe=a.arrived=true
game.update(1/30,idle)
reach(point(0,-32))
Object.assign(game.tags.lee,point(1,-31))
Object.assign(game.tags.mentor,point(-1,-31))
game.update(1/30,idle)
game=resume(save)
assert.equal(game.stage,9)
assert.equal(game.valley.safe,10)
assert.ok(game.alive.length)
reach(game.tags.lee)
use()
const farewell=game.objective
assert.equal(farewell.event,'goodbye')
game.skip()
for(let frame=0;frame<14;frame++) game.update(1/30,idle)
assert.equal(game.objective,farewell)
game.skipExchange()
game.update(1/30,idle)
assert.ok(game.done)
const next=new Mission(build(6),6,event,{stage:0,valley:game.valley})
assert.deepEqual(next.saved.valley,game.valley)
console.log('Mountain withdrawal, retries, both breaches, roll call and carryover passed')
