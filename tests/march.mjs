// Market day, played by keys and mouse only: somebody who stops for everyone,
// somebody who runs through it, somebody clumsy, and one who comes back to it
// from every checkpoint.
import assert from 'node:assert/strict'
import {playMarch} from '../tools/play/march.mjs'

const nobody={arm:false,wrist:false,call:false,clear:false,pull:false,granny:false,beat:false,hold:false,shut:false,warn:false,flag:false,feed:[]}
const runs=[
  {want:['flagRight','warned','readWell','shopSpared','elderCame','frontCleared','pinnedOut','typeSaved','fatherKnot'],
    says:['Then it’s expensive','Can’t the','That’s a knot for an ox'].slice(0,1),minutes:6},
  {want:[],never:['shopSpared','elderCame','frontCleared','pinnedOut'],mode:'hurry',pick:nobody,minutes:2},
  {want:['inkSpilled','typeSaved'],never:['readWell','warned'],pick:{push:true,ink:true,warn:false,first:'ledger',early:2,over:true,beat:false},minutes:5},
  {want:['readWell','frontCleared','pinnedOut'],reload:true,minutes:5}
]
await Promise.all(runs.map(async({want,never=[],says=[],mode='visit',pick={},minutes,reload},i)=>{
  const label=mode+' '+JSON.stringify(pick),heard=new Set(),after={}
  const run=playMarch({seed:i+2,mode,reload,...pick,watch(g){
    if(g.queue[0]) heard.add(g.queue[0])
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
  assert.equal(run.deaths,0,label)
  assert.ok(after.raised<.1 && after.left<4,label+' '+JSON.stringify(after))
}))
console.log('march ok')
