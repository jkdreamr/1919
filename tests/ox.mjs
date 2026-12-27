// The evening after the raid, on keys alone: up the stream, through a sleeping
// camp with an ox on a rope, and down again on her back. Every choice is made
// both ways, and what people say has to agree with what he did.
import assert from 'node:assert/strict'
import {evenings,playOx} from '../tools/play/ox.mjs'
import {Mission} from '../src/mission.js'
import {build} from '../src/world.js'
import {chapters} from '../src/story.js'
import {onRun,length,hurdles,height,run as way} from '../src/bivouacPlaces.js'

// Nothing on the way down is so wide that there is no way past it.
for(const h of hurdles) if(h.r<5) assert.ok(2.1-(h.o+h.r)>.1 || 2.1+(h.o-h.r)>.1,'nowhere to lean at '+h.s)
// And down is down, once they are out of the tents.
for(let s=75;s<length-12;s+=4){
  const a=onRun(s),b=onRun(s+12)
  assert.ok(height(b.x,b.d)<height(a.x,a.d)+.6,'uphill at '+s)
}
assert.ok(way.every((q,i)=>!i || Math.hypot(q.x-way[i-1].x,q.d-way[i-1].d)<1.2),'a gap in the way down')

const runs=[
  {seed:1,evening:'fine',listen:1},
  {seed:2,evening:'held',listen:0,clumsy:1,boots:1,reload:true},
  {seed:3,evening:'both',listen:0,free:0,tie:0,boots:1,answer:0},
  {seed:4,evening:'worst',listen:0,tie:0,second:0,lean:0,nose:0}
]
for(const options of runs){
  const label=JSON.stringify(options),heard=new Set(),was=evenings[options.evening]
  const run=playOx({...options,watch(g){if(g.queue[0]) heard.add(g.queue[0])}})
  const {game}=run,{facts}=game.ops,has=name=>game.deeds.has(name),said=text=>[...heard].some(line=>line.includes(text))
  assert.ok(game.done,label+' stopped at '+game.objective?.event)
  assert.deepEqual(run.conjured.map(c=>c.what+' '+c.who+' '+c.range),[],label)
  assert.equal(game.shots??0,0,label)
  assert.equal(run.deaths,0,label)
  assert.ok(has('oxHome') && has('thirdOx'),label)
  for(const line of heard) assert.ok(!/[가-힣ぁ-んァ-ン一-龥]/.test(line.split('|')[2]),line)

  // She can only carry one more thing home.
  const held=was.namIl==='lost' && !was.namIlFell,freed=held && options.free!==0
  const other=freed || options.second===0?null:was.orders!=='intercepted'?'caseFetched':held?null:'medicine'
  assert.equal(has('namilFetched'),freed,label)
  for(const deed of ['caseFetched','medicine']) assert.equal(has(deed),deed===other,label+' '+deed)
  assert.equal(game.raid.namIl,freed?'hurt':was.namIl,label)
  assert.equal(game.raid.orders,other==='caseFetched'?'intercepted':was.orders,label)
  // Whoever takes the case back has told them that somebody knows.
  assert.equal(!!game.raid.known,other==='caseFetched',label)
  assert.equal(has('farmBoyTied'),options.tie!==0,label)
  assert.equal(has('farmBoyLeft'),options.tie===0,label)
  assert.equal(said('Go! Quick!'),options.tie===0,label)

  // The boy with the lantern says whatever they gave him a reason to say.
  assert.equal(has('bootsTaken'),!!options.boots,label)
  assert.equal(has('bootsBack'),!!options.boots && options.answer!==0,label)
  assert.equal(said('Nothing here, Sergeant!'),!options.boots && options.tie!==0,label)
  assert.equal(has('cleanAway'),!freed && !other && !(options.boots && options.answer===0),label)
  if(options.clumsy) assert.ok(facts.late>0,label+' was never caught')
  if(options.lean===0) assert.ok(facts.ride.falls>0,label+' never fell off')
  if(options.listen){
    const minutes=run.clock/60
    assert.ok(minutes>7 && minutes<12,label+' takes '+minutes.toFixed(1)+' min')
  }
}

// A save that only knows how far the story was opens on the evening itself,
// and nobody is asked to lead an ox he hasn't got.
for(let stage=0;stage<chapters[11].steps.length;stage++){
  const chapter=chapters[11],game=new Mission(build(chapter.map,null,chapter.ground),11,()=>{},{index:11,v:2,stage,step:chapter.steps[stage].event,deeds:[],raid:evenings.fine},[])
  assert.equal(game.objective.event,'count','from '+chapter.steps[stage].event)
}
console.log('ox ok')
