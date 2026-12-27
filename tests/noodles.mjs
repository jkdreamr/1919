// The one day the shop is open. Played by keys and mouse only: every choice
// both ways, every checkpoint loaded once, in all three places for the cart.
import assert from 'node:assert/strict'
import {playNoodles} from '../tools/play/noodles.mjs'
import {number,strokes,tune} from '../src/noodleWire.js'
import {Kitchen,done,fresh} from '../src/noodleKitchen.js'

// The song he sells noodles with is the name of the village.
const spring=strokes().filter(s=>s.id==='spring'),first=spring.filter(s=>s.n===spring[0].n)
const long=s=>({long:s.span>.2,at:s.at})
assert.equal(tune(first.filter(s=>!s.number).map(long)),'-.-.--')
const digits=first.filter(s=>s.number)
assert.deepEqual([digits.slice(0,5),digits.slice(5)].map(d=>d.findIndex(s=>s.span>.2)),[1,2],'the short ones in front spell twelve')
const chops=(...at)=>at.map(t=>({at:t,long:false}))
assert.equal(number(chops(0,1.1,1.4)),12)
assert.equal(number(chops(0,.3,1.4)),21)
assert.equal(number(chops(...Array.from({length:12},(_,i)=>i*.3))),12)

// The foam keeps the time: three times up is right, and nobody waits for ever.
{
  const ops={facts:{k:{...fresh(),cut:3}},clock:0,game:{emit(){}}},kitchen=new Kitchen(ops,{x:0,d:0}),{k}=ops.facts
  kitchen.act('drop',undefined,3)
  let calls=0
  for(let t=0;t<60 && calls<3;t+=1/60){
    kitchen.boil(1/60)
    if(k.pot.foam>.62) calls++,calls<3 && kitchen.act('cold')
  }
  assert.equal(done(k.pot.rises),'right')
  kitchen.act('lift')
  assert.equal(k.lifted.n,3)
}

const runs=[
  {want:['fedKids','dayGained','takings'],never:['noOnion','taesikBlamed'],says:['The thirteenth, Sergeant'],
    pitch:'gate',form:'stroke',listen:0,reload:true},
  {want:['noOnion','tenDays','taesikBlamed','takings'],never:['fedKids'],says:['It’s five jeon','You left it out','I copied it wrong'],
    pitch:'well',form:'ten',kids:0,onion:0,deaf:0,clumsy:1,listen:0},
  {want:['fedKids','dateLeft','takings'],never:['dayGained','tenDays'],says:['Isn’t that my song','You haven’t touched it'],
    pitch:'window',form:'leave',ears:0,quick:1,bump:1,listen:0,reload:true}
]
for(const [i,{want,never,says,...options}] of runs.entries()){
  const label=JSON.stringify(options),heard=new Set()
  const run=playNoodles({seed:i+1,hz:30,...options,watch(g){if(g.queue[0]) heard.add(g.queue[0])}}),{game}=run
  assert.ok(game.done,label+' stopped at '+game.objective?.event)
  assert.deepEqual(run.conjured.map(c=>c.what+' '+c.who+' '+c.range),[],label)
  for(const deed of want) assert.ok(game.deeds.has(deed),label+' '+deed)
  for(const deed of never) assert.ok(!game.deeds.has(deed),label+' not '+deed)
  for(const text of says) assert.ok([...heard].some(line=>line.includes(text)),label+' “'+text+'”')
  assert.equal(game.p.hp,100,'nobody is hurt on this day')
  if(options.reload) assert.ok(run.loads>40,label+' loaded '+run.loads)
}
console.log('noodles ok')
