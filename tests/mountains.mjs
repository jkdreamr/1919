import assert from 'node:assert/strict'
import {build} from '../src/world.js'
import {distance} from '../src/field.js'
import {bounds,deck,groundHeight,mountainHeight,streamX,waterHeight} from '../src/relief.js'

const field=build(5,null,'mountains')
const {places,supplies}=field.scenery
const at=([x,d])=>({x,d})

for(const [x,d,surface] of [[30,75,'water'],[deck.x,deck.d,'wood'],[-30,37,'soil']]){
  const impact={}
  const drop=field.ray(x,d,1.57,0,0,-1,5,0,impact)
  assert.equal(impact.surface,surface)
  const expected=surface==='water'?mountainHeight(x,d)+1.57-waterHeight(d):1.57
  assert.ok(Math.abs(drop-expected)<.08)
}

// The original pass and the camp barricades keep their own maps.
for(const layout of [undefined,false,true]){
  const pass=build(5,null,layout)
  assert(pass.districts?.size && !pass.elevation && !pass.scenery)
  assert(pass.blocks.every(b=>b.base===undefined))
}
assert.equal(build(4,null,'mountains').scenery,undefined)

assert.equal(field.districts,undefined)
assert.equal(field.elevation,mountainHeight)
assert(field.width===58 && field.start===-42 && field.end===155)
assert(field.blocks.every(b=>Number.isFinite(b.base) && b.h>0))

// Every authored position keeps two clear metres around it.
for(const [name,{x,d}] of Object.entries(places)) assert(field.open(x,d,2),name+' is obstructed')

// Walk the field's own routes, as actors do, over every leg of the mission.
function walk(from,to){
  const a={...from}
  let travelled=0
  for(let i=0;i<4000 && distance(a,to)>.6;i++){
    const next=field.route(a,to)
    const gap=distance(a,next)
    if(gap<.001) continue
    const stride=Math.min(.35,gap),x=a.x,d=a.d
    field.move(a,(next.x-x)/gap*stride,(next.d-d)/gap*stride)
    travelled+=Math.hypot(a.x-x,a.d-d)
    const slope=Math.abs(mountainHeight(a.x,a.d)-mountainHeight(x,d))
    assert(slope<.5,`step of ${slope.toFixed(2)} m at ${a.x.toFixed(1)},${a.d.toFixed(1)}`)
  }
  assert(distance(a,to)<=.6,`stuck at ${a.x.toFixed(1)},${a.d.toFixed(1)} going to ${to.x},${to.d}`)
  return travelled
}
// On the east withdrawal the rounded goal is inside a boulder. The first
// open tile is on its far side, outside reach of the wounded fighter.
walk(at([20,57]),at([21.334,55.55]))

const {forest,messenger,command,ridge,lane,stream,injured,aid,ford,draw,crossing}=places
const legs=[[forest,messenger],[messenger,command],[command,ridge],[command,lane],[command,stream],
  [ridge,injured],[lane,aid],[stream,ford],[injured,draw],[aid,draw],[ford,crossing],[draw,crossing],
  [injured,aid],[aid,ford],[ridge,lane],[lane,stream],[crossing,ford],[ford,stream],[stream,command],
  [draw,command],[crossing,command],[injured,ridge],[ridge,command],[command,forest]]
for(const [a,b] of legs){
  const length=walk(a,b)
  assert(length<distance(a,b)*1.75+6,`detour of ${length.toFixed(0)} m from ${a.x},${a.d} to ${b.x},${b.d}`)
}

// Supplies are used from the south.
for(const {x,d} of supplies){
  const near={x,d:d-1.35}
  assert(field.open(near.x,near.d,.6),'supplies at '+x+','+d)
  assert(field.visible(near,{x,d:d-.6},.9,.6))
  walk(command,near)
}

// Three routes stay separate: no unbroken view between them at eye height
// along most of their length, and none straight up any one of them.
function hidden(line,other){
  let blocked=0
  for(const a of line) for(const b of other) blocked+=!field.visible(at(a),at(b))
  return blocked/(line.length*other.length)
}
const span=n=>Array.from({length:n},(_,i)=>20+i*4)
const west=span(17).map(d=>[-31,d]),middle=span(17).map(d=>[-.5,d]),east=span(17).map(d=>[33,d])
const screens={'west to lane':hidden(west,middle),'lane to stream':hidden(middle,east),'west to stream':hidden(west,east)}
for(const [name,value] of Object.entries(screens)) assert(value>.6,name+' is only '+value.toFixed(2)+' screened')
for(const [a,b] of [[command,aid],[command,draw],[lane,draw],[ridge,injured],[stream,crossing],[forest,command]]){
  assert(!field.visible(a,b),`open view from ${a.x},${a.d} to ${b.x},${b.d}`)
}

// Relief: a commanding ridge, a low ford and water that only runs downhill.
assert(groundHeight(-30,37)>5 && groundHeight(-30,75)>5 && groundHeight(-30,56)<9.5)
assert(groundHeight(30,75)<groundHeight(0,75)-.5)
for(let d=bounds.start;d<bounds.end;d++){
  assert(waterHeight(d+1)>=waterHeight(d))
  assert(groundHeight(streamX(d),d)<waterHeight(d) || Math.abs(d-deck.d)<4)
}
assert.equal(mountainHeight(30,105),deck.height)
for(const side of [-1,1]) assert(!field.open(30,105+side*2.6) && !field.open(24,105+side*2.6))

const open=[];let tiles=0
for(let x=-57;x<58;x++) for(let d=-41;d<155;d++) if(field.open(x,d,.39)) tiles++
assert(tiles<16384,'route floods would hit their limit')
console.log(`Mountain battlefield passed: ${field.blocks.length} blocks, ${field.scenery.trees.length} trees, screened ${Object.values(screens).map(v=>Math.round(v*100)+'%').join(' ')}`)
