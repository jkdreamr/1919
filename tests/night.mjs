// The evening after the raid: seven villages, one camp to empty and a river
// to cross. Played by keys only, for each way the raid can have ended.
import assert from 'node:assert/strict'
import {playNight} from '../tools/play/night.mjs'

const runs=[
  {seed:1,ending:'fighting',mode:'careful'},
  {seed:2,ending:'hurt',mode:'rush',reload:true},
  {seed:3,ending:'alone',mode:'careful',reload:true},
  {seed:4,ending:'fighting',mode:'rush',difficulty:'veteran'}
]
for(const options of runs){
  const label=JSON.stringify(options)
  const heard=new Set()
  const run=playNight({...options,watch(g){if(g.queue[0]) heard.add(g.queue[0])}})
  const {game}=run
  assert.ok(game.done,label+' stopped at '+game.objective?.event)
  assert.deepEqual(run.conjured.map(c=>c.what+' '+c.who+' '+c.range),[],label)
  const said=text=>[...heard].some(line=>line.includes(text))
  // The dead don't speak and the living are remembered.
  const spoke=name=>[...heard].some(line=>line.startsWith(name+'|'))
  if(options.ending==='alone') assert.ok(!spoke('Man-su') && !spoke('Deok-jae'),label)
  if(options.ending==='hurt') assert.ok(spoke('Man-su') && !spoke('Deok-jae'),label)
  assert.equal(game.deeds.has('grandmotherSafe'),game.ops.who('gran').hp>0)
  assert.equal(said('You’re the first who ever asked'),game.deeds.has('grandmotherSafe'),label)
}
console.log('night ok')
