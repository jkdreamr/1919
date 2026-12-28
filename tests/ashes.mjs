// The walk home and the river after it, on keys alone, with every choice made
// both ways. What people say has to agree with what he did.
import {advanceAct} from '../src/staging.js'
import assert from 'node:assert/strict'
import {playAshes} from '../tools/play/ashes.mjs'
import {thin,way} from '../src/riverPlaces.js'

// Anybody who puts his feet where Nam-il does is walking on white ice.
for(let i=1;i<way.length;i++) for(let t=0;t<=1;t+=.05){
  const x=way[i-1][0]+(way[i][0]-way[i-1][0])*t,d=way[i-1][1]+(way[i][1]-way[i-1][1])*t
  assert.ok(thin(x,d)<.3,'thin ice on the way over at '+x.toFixed(1)+','+d.toFixed(1))
}

// Saved while the boy was being carried, and opened again: his hands are empty.
{
  const state={walk:0},boy={hp:1,pose:'hold',x:0,d:0}
  assert.equal(advanceAct(state,boy,1/60),null,'something to hold and nothing in his hands')
  assert.equal(advanceAct({walk:0},{...boy,holding:{kind:'bowl'}},1/60)?.name,'hold')
}

const runs=[
  {seed:1,index:3,listen:true},
  {seed:2,index:3,listen:false,reload:true,wrong:1},
  {seed:3,index:3,listen:false,reload:true,salt:0,lesson:0,socks:0,notice:0},
  {seed:4,index:3,listen:false,dash:1},
  {seed:5,index:9,listen:true,deeds:['socks','letterSoft','boatmanFreed','doorHung','lesson','kite']},
  {seed:6,index:9,listen:true,thrifty:1,door:1,clumsy:1,reload:true,deeds:['socks','letterTrue']},
  {seed:7,index:9,listen:false,brave:1,tune:0,reload:true,rope:0},
  {seed:8,index:9,listen:false,door:1}
]
for(const options of runs){
  const label=JSON.stringify(options),heard=new Set()
  const run=playAshes({...options,watch(g){if(g.queue[0]) heard.add(g.queue[0])}})
  const {game}=run,has=name=>game.deeds.has(name),said=text=>[...heard].some(line=>line.includes(text))
  assert.ok(game.done,label+' stopped at '+game.objective?.event)
  assert.deepEqual(run.conjured.map(c=>c.what+' '+c.who+' '+c.range),[],label)
  assert.equal(game.shots,0,label)
  if(options.index===3){
    for(const deed of ['salt','lesson','socks']) assert.equal(has(deed),options[deed]!==0,label+' '+deed)
    assert.equal(has('noticeTorn'),options.notice!==0,label)
    // Only the one who runs for it is seen behind the house.
    assert.equal(said('He’s behind the house!'),!!options.dash,label)
  }else{
    const {deeds=[]}=options
    assert.equal(has('doorGiven'),!!options.door,label)
    assert.equal(has('dolHauled'),!options.door,label)
    assert.equal(has('socksGiven'),deeds.includes('socks') && !options.door,label)
    // Whoever walks straight at the light goes in until he listens, and still has most of her stones.
    assert.equal((game.ops.facts.lost??0)>=2,!!options.brave,label)
    // One of the soldiers goes in after them. Nobody is made to throw him a rope,
    // and nobody else dies of it.
    const pulled=options.rope!==0
    assert.equal(has('corporalPulled'),pulled,label)
    assert.equal(said('On this river everybody’s my passenger.'),pulled,label)
    assert.equal(!!game.tags.mate.hidden,!pulled,label+' he is in the river')
    assert.ok(said('Footprints. After them!'),label+' nobody came after them')
    assert.ok((game.ops.facts.taken??0)<3,label+' caught '+game.ops.facts.taken+' times')
    const saved=!!options.thrifty || !!options.brave
    assert.equal(has('lastStone'),saved,label)
    assert.equal(has('stonesOwed'),!saved,label)
    // Nobody mentions a letter that was never read, or socks that were never sent.
    if(options.listen){
      assert.equal(said('So she’s still waiting.'),deeds.includes('letterSoft'),label)
      assert.equal(said('don’t look for me'),deeds.includes('letterTrue'),label)
      assert.equal(said('She’s my mother'),deeds.includes('socks'),label)
      assert.equal(said('kite'),deeds.includes('kite'),label)
    }
  }
}
console.log('ashes ok')
