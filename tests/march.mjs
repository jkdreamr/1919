// Market day, played by keys and mouse only: somebody who stops for everyone,
// somebody who runs through it, somebody clumsy, and one who comes back to it
// from every checkpoint. After the volley there is a chase, and it can be lost.
import assert from 'node:assert/strict'
import {inView} from '../src/arrivals.js'
import {Multitude} from '../src/multitude.js'
import {playMarch} from '../tools/play/march.mjs'

const nobody={arm:false,wrist:false,call:false,clear:false,pull:false,granny:false,beat:false,hold:false,shut:false,up:false,warn:false,flag:false,feed:[]}
// The two pens of the ox market.
const pens=[[32.6,-25,38.8,-18.6],[36.4,-14.4,43,-8.6]]
// The people in the lanes are only drawn, so nobody else notices when one of
// them comes out of thin air, goes back into it or runs through a wall.
function watchLanes(){
  const met={},faults=new Set(),under=new Map()
  let field,crowd,was,clock
  return {met,faults,look(g){
    if(g.panic===undefined) return
    if(g.field!==field) field=g.field,crowd=new Multitude(field)
    crowd.step(g,1/60)
    // After a reload everybody starts again.
    if(!(g.clock>clock)) was=[]
    clock=g.clock
    const {out}=crowd.runaways,event=g.step?.event
    const changed=[...out.filter(a=>!was.includes(a)),...was.filter(a=>!out.includes(a))]
    for(const a of changed) if(!g.ops?.black && inView(g,a)) faults.add(event+' popped at '+a.x.toFixed()+','+a.d.toFixed())
    was=out
    // What the player pulls down may catch one for a moment.
    for(const a of out) if(under.set(a,a.hop || field.open(a.x,a.d,.2)?0:(under.get(a)??0)+1).get(a)>6) faults.add(event+' in a wall '+a.x.toFixed()+','+a.d.toFixed())
    met[event]=Math.max(met[event]??0,out.length)
  }}
}
const runs=[
  {want:['flagRight','warned','readWell','shopSpared','elderCame','frontCleared','pinnedOut','typeSaved','fatherKnot','saltKept'],
    says:['What happens if they catch me with this?'],minutes:5},
  {want:[],never:['shopSpared','elderCame','frontCleared','pinnedOut'],mode:'hurry',pick:nobody,minutes:3},
  {want:['inkSpilled','typeSaved'],never:['readWell','warned'],pick:{push:true,ink:true,warn:false,first:'ledger',early:true,over:true,beat:false,door:false,topple:false},minutes:5},
  {want:['readWell','frontCleared','pinnedOut'],reload:true,minutes:5}
]
await Promise.all(runs.map(async({want,never=[],says=[],mode='visit',pick={},minutes,reload},i)=>{
  const label=mode+' '+JSON.stringify(pick),heard=new Set(),after={},chase=[]
  const lanes=watchLanes()
  const run=playMarch({seed:i+2,skill:.45,mode,reload,...pick,watch(g,run){
    lanes.look(g)
    if(g.queue[0]) heard.add(g.queue[0])
    if(g.at('trample')) chase[0]??=run.clock
    if(g.at('wash')) chase[1]??=run.clock
    // What Min-jae says about the rails has to be true.
    for(const r of g.ops?.cavalry?.about??[]) if(r.mode==='hunt') assert.ok(!pens.some(([x1,d1,x2,d2])=>r.x>x1 && r.x<x2 && r.d>d1 && r.d<d2),label+' horse over the rails '+r.x.toFixed(1)+','+r.d.toFixed(1))
    if(g.panic===undefined) return
    // Nobody runs with his arms still in the air, and the street empties.
    after.raised=g.panic>1?Math.max(after.raised??0,...g.people.filter(a=>a.hp && !a.hidden).map(a=>a.wave??0)):0
    if(g.panic>11 && after.left===undefined) after.left=g.crowd.filter(a=>a.hp && !a.hidden && !a.seated && !a.down && !(a.duck>.3) && !a.path?.length).length
  }}),{game}=run
  assert.ok(game.done,label+' stopped at '+game.objective?.event)
  assert.deepEqual(run.conjured.map(c=>c.what+' '+c.who+' '+c.range),[],label)
  for(const deed of want) assert.ok(game.deeds.has(deed),label+' '+deed)
  for(const deed of never) assert.ok(!game.deeds.has(deed),label+' not '+deed)
  for(const text of says) assert.ok([...heard].some(line=>line.includes(text)),label+' “'+text+'”')
  assert.ok(run.clock>minutes*60,label+' '+run.clock)
  // A decent player is caught now and then, and gets through.
  assert.ok(run.deaths<3,label+' died '+run.deaths+' times')
  assert.ok(chase[1]-chase[0]>60,label+' chased for '+(chase[1]-chase[0]))
  assert.deepEqual([...lanes.faults],[],label)
  for(const event of ['lanes','horses','blue','crossing']) assert.ok(lanes.met[event]>7,label+' '+JSON.stringify(lanes.met))
  assert.ok(after.raised<.1 && after.left<4,label+' '+JSON.stringify(after))
}))
// Somebody who finds things late and stops to look behind him doesn't get away.
const clumsy=playMarch({seed:1,skill:.1,until:g=>g.at('wash')})
assert.ok(clumsy.deaths>1,'clumsy died '+clumsy.deaths+' times')
console.log('march ok')
