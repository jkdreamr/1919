import assert from 'node:assert/strict'
import {Multitude} from '../src/multitude.js'
import {build} from '../src/world.js'

const field=build(1)
// A door or a stall knows its own blocks, so the way back is left out.
const solid=()=>JSON.stringify(field.blocks,(key,value)=>key==='thing'?value.id+value.state:value)
const blocks=solid()
const crowd=new Multitude(field)
const game={p:{x:0,d:2},clock:0,tags:{}}
const advance=(seconds,watch)=>{
  for(let i=0;i<seconds*60;i++){
    game.clock+=1/60
    crowd.step(game,1/60)
    watch?.()
  }
}
assert.ok(crowd.people.length>350)
// The middle of the road stays open in front of the player.
advance(60,()=>{
  for(const a of crowd.people) assert.ok(a.d<0 || Math.abs(a.x)>2.6)
})
assert.ok(crowd.people.every(a=>a.state==='stand'))
// Neighbours part for someone pushing through the verge.
for(let d=10;d<14;d+=.02){
  Object.assign(game.p,{x:3.6,d})
  advance(1/60)
}
advance(1)
assert.ok(crowd.people.every(a=>Math.hypot(a.x-game.p.x,a.d-game.p.d)>.5))
game.panic=0
advance(2.5)
assert.ok(crowd.dropped.length>50)
assert.ok(crowd.people.every(a=>a.state!=='stand'))
assert.ok(crowd.people.every(a=>a.state!=='flee' || !a.wave))
advance(28)
assert.ok(crowd.people.every(a=>a.state==='gone'))
// A saved game after the shooting opens on the empty street.
const later=new Multitude(field)
later.step({p:game.p,clock:0,panic:100,tags:{}},0)
assert.ok(later.people.every(a=>a.state==='gone') && later.dropped.length>50)
// Nobody stands in the street before the reading. Each line brings a lane.
const early=new Multitude(field),reading={p:{x:0,d:-24},clock:0,tags:{},turnout:0}
const out=()=>early.people.filter(a=>a.state!=='away').length
const read=seconds=>{for(let i=0;i<seconds*60;i++) reading.clock+=1/60,early.step(reading,1/60)}
read(60)
assert.equal(out(),0)
const came=[]
for(const turnout of [.25,.5,.75,1]){
  reading.turnout=turnout
  read(20)
  came.push(out())
}
assert.ok(came.every((n,i)=>n>(came[i-1]??0)+20),came.join())
assert.equal(came[3],early.people.length)
assert.equal(solid(),blocks)
console.log('Background march, right of way, repression and restored checkpoints passed')
