// The machine gun that comes up the road when three families are across.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {playWillow} from '../tools/play/willow.mjs'

const saved=name=>JSON.parse(readFileSync(new URL('./saves/'+name+'.json',import.meta.url),'utf8'))
const atFord=(name,options,change)=>{
  const from=saved(name),said=[]
  change?.(from.field.people)
  let manned=0,over
  const run=playWillow({part:'last',from,limit:300,...options,watch(g,run){
    if(g.queue[0] && g.queue[0]!==said.at(-1)) said.push(g.queue[0])
    if(g.manning) manned+=1/60
    if(g.objective?.event!=='ford') over??=run.clock,run.clock=1e5
  }})
  assert.deepEqual(run.conjured,[],name)
  assert.ok(over,name+' '+JSON.stringify(options)+' never got across: '+run.stuck)
  return {run,facts:run.game.ops.facts,manned,over,heard:text=>said.some(line=>line.includes(text))}
}
{
  // Round by the mill, or through the east field, and then behind it himself.
  for(const options of [{seed:2,skill:.5},{seed:1,skill:.5,side:'east'}]){
    const {run,facts,manned,over}=atFord('ford-gun',options)
    assert.ok(facts.gun===3 && manned>5 && !facts.went,JSON.stringify([options,facts.gun,manned]))
    assert.ok(run.deaths<4 && over>60,JSON.stringify([options,run.deaths,over]))
  }
  // A retry after it is quiet still has the gun in the road.
  assert.ok(atFord('ford-quiet',{seed:1,skill:.5}).manned>5)
}
{
  // He won't leave the bank. Somebody else goes, and doesn't come back.
  const {run,facts,heard}=atFord('ford-gun',{seed:1,skill:0,stay:true,difficulty:'story'},people=>
    Object.assign(people.find(a=>a.key==='rifle1'),{hp:100,wound:0,spent:false,seated:false,bandaged:false}))
  assert.equal(facts.went,'rifle1')
  assert.ok(!run.game.ops.who('rifle1').hp && heard('He went instead of you'))
}
console.log('river ok')
