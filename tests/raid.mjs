// The Stolen Orders, played from the road to the edge of the village by a bot
// that only presses keys. Direct edits of the world stay out of this file.
import assert from 'node:assert/strict'
import {Raid} from '../src/raid.js'
import {raidSave,readRaidSave} from '../src/raidSave.js'
import {build} from '../src/world.js'
import {distance,point,random} from '../src/field.js'
import {runnerRoute} from '../src/raidLayout.js'
import {Pilot} from '../tools/play/headless.mjs'
import {playRaid} from '../tools/play/raid.mjs'
import {fallen,unnamed} from '../src/squadNames.js'

const field=()=>build(4,null,true)
const fresh=(seed=1,part)=>{
  Math.random=random(seed*977)
  const game=new Raid(field(),()=>{},undefined,undefined,undefined,undefined,part)
  // The page stores its own state beside the game's.
  game.opening=true
  game.difficulty='resistance'
  return [game,new Pilot(game,{seed})]
}

// Two men are in trouble before the player can look away, and there is no
// wall between the player and either of them.
{
  const [game,pilot]=fresh()
  assert.ok(game.rescue.unresolved)
  assert.ok(game.fighting,'The fight is already on')
  pilot.play({go:point(0,9),run:true},null,15)
  assert.ok(game.clock<15 && game.p.d>6,'The road is open from the first second')
}

// Doing nothing, or walking past, costs somebody their life where it can be
// seen. It never blocks the road.
{
  const [game,pilot]=fresh(2)
  pilot.play({go:point(0,.5),near:.4,crouch:true},()=>!game.rescue.unresolved,150)
  assert.ok(!game.rescue.unresolved,'The road does not wait for the player')
  assert.notEqual(game.outcome.savedBy,'player')
}

// Three ways out of the road and both orders at the crossroads. Every run
// has to finish, and nobody may appear or vanish in front of the player.
const toll={ours:0,theirs:0}
const plans=[['wall','west',1],['yard','east',1],['carry','west',1],['carry','east',2]]
for(const [way,side,seed] of plans){
  const label=[way,side,seed].join(' ')
  const run=playRaid({way,side,seed})
  const {game}=run
  assert.ok(game.done,label+' stopped at stage '+game.stage)
  assert.ok(game.outcome.manSu && game.outcome.deokJae && game.outcome.namIl && game.outcome.orders)
  assert.equal(game.outcome.first,side==='west'?-1:1,label+' went the other way first')
  const ours=game.people.filter(a=>unnamed(a) && !a.hp)
  toll.ours+=ours.length
  toll.theirs+=game.people.filter(a=>a.side<0 && !a.hp).length
  assert.equal(new Set(game.outcome.fallen).size,ours.length,label+': everybody who fell has a name of his own')
  const appeared=run.conjured.filter(c=>c.what!=='vanished' || c.range<45)
  assert.deepEqual(appeared.map(c=>c.what+' '+c.who+' '+c.range),[],label)
  // A reload brings back the people and objects of the checkpoint: the dead
  // stay dead, nobody extra turns up and no door mends itself.
  for(const {saved:{people,things},loaded:now} of run.reloads){
    const state=list=>list.map(a=>[a.tag??a.key??a.name??a.role,a.side,a.hp>0]).map(String).sort()
    assert.deepEqual(state(now.people.slice(0,people.length)),state(people),label+' reload')
    assert.deepEqual(now.things,things,label+' reload')
  }
}

// People die on both sides, and it is the same rifle that kills them.
assert.ok(toll.ours>=8 && toll.theirs/toll.ours>1.5 && toll.theirs/toll.ours<8,'Theirs to ours: '+toll.theirs+' to '+toll.ours)

// Carrying Deok-jae off the road is a win without a shot fired. It is the
// dangerous way, so not every run gets there.
{
  let quiet=0
  for(let seed=3;seed<7 && !quiet;seed++){
    let shots
    playRaid({way:'carry',side:'west',seed,lives:1,until:g=>!g.rescue.unresolved,watch(g){
      if(shots===undefined && g.rescue.savedBy==='player' && !g.rescue.unresolved) shots=g.shots
    }})
    if(shots===0) quiet++
  }
  assert.ok(quiet,'Nobody could be pulled out without shooting')
}

// The campaign stops after the road, goes back a year and returns to the
// same crossroads with the same people.
{
  const beats=[]
  let manned=false
  const road=playRaid({way:'yard',part:'road',seed:3,watch(g){
    if(beats.at(-1)!==g.road.beat) beats.push(g.road.beat)
    manned||=!!g.manning
  }})
  assert.ok(road.game.done && road.game.stage===1)
  assert.deepEqual(['rescue','breath','counter','turn','last','fell'].filter(beat=>!beats.includes(beat)),[],'It rises to the last stand')
  assert.ok(manned,'The gun that pinned them down ends up in his hands')
  assert.equal(road.game.p.tilt,0,'Nobody goes on lying on his side')
  const world=JSON.parse(JSON.stringify(road.game.record()))
  assert.equal(world.part,'rest')
  assert.equal(world.stage,1)
  const {gate}=road.game.things
  const lost=road.game.people.filter(a=>a.side>0 && !a.hp).length
  const heard=[]
  let first=true,from,went=0
  const rest=playRaid({way:'yard',side:'west',seed:3,part:'rest',resume:{stage:1,saved:world,splits:[{seconds:0}],checkpointTime:0,part:'rest'},watch(g){
    if(first){
      first=false
      assert.equal(g.things.gate.state,gate.state)
      assert.equal(g.people.filter(a=>a.side>0 && !a.hp).length,lost)
    }
    if(g.queue[0] && heard.at(-1)!==g.queue[0]) heard.push(g.queue[0])
    from??=point(g.lee.x,g.lee.d)
    went=Math.max(went,Math.hypot(g.lee.x-from.x,g.lee.d-from.d))
  }})
  assert.ok(rest.game.done,'The second half stopped at stage '+rest.game.stage)
  assert.ok(went>15,'Dong-wook comes along, '+went.toFixed(0)+' m')
  assert.match(heard.slice(0,4).join(' '),/Eun-ji/,'They pick up the question the first year was the answer to')
}

// The messenger can get where he is going.
{
  const ground=field()
  new Raid(ground,()=>{})
  for(const at of runnerRoute) assert.ok(ground.open(at.x,at.d,.3),'Something stands on the messenger\'s way at '+at.x+', '+at.d)
}

// Whoever stays at the tents while the gun stands there alone has them all on
// him. How many are close at once depends on the fight before it, so there are three.
{
  const most=[]
  for(const seed of [1,2,3]){
    let close=0,saved
    playRaid({way:'yard',part:'road',seed,skill:.5,watch(g){
      if(g.road.beat==='turn') saved??=JSON.parse(JSON.stringify(g.record()))
    },until:g=>saved})
    const game=new Raid(field(),()=>{},0,0,[],saved,'road'),pilot=new Pilot(game,{seed})
    game.difficulty='resistance'
    pilot.watch=g=>{
      if(g.road.beat==='last') close=Math.max(close,g.standing('mass').filter(a=>distance(a,g.p)<20).length)
    }
    pilot.play({go:point(-.9,9.1),near:.6,run:true,fight:'halt',crouch:true},g=>g.road.beat==='fell',60)
    assert.equal(game.road.beat,'fell')
    most.push(close)
  }
  assert.ok(most.reduce((a,b)=>a+b)/most.length>3.5,'Only '+most+' of them come for him')
  console.log('Close at the tents',most.join())
}

// Dying costs seconds. Dying twice at the same moment gives him an earlier one.
{
  const run=playRaid({way:'wall',side:'west',seed:2,skill:.1})
  assert.ok(run.back.every(s=>s<60),'Back by '+run.back.map(s=>s.toFixed(0)).join(', ')+' s')
  let game=run.game
  const {saved}=game
  if(saved.before){
    for(let i=0;i<3;i++) game=new Raid(field(),()=>{},saved.stage,game.checkpointTime,game.splits.slice(0,saved.stage),saved,saved.part)
    assert.equal(game.saved,saved.before)
  }
}

// A checkpoint goes through JSON, as it does in the browser, and an old or a
// damaged one is refused instead of loading half a fight.
{
  const run=playRaid({way:'wall',side:'west',seed:1,until:g=>g.stage===2})
  const saved=JSON.parse(JSON.stringify(raidSave(run.game)))
  const read=readRaidSave(saved)
  assert.ok(read)
  assert.equal(read.stage,run.game.stage)
  assert.deepEqual(read.world,saved.world)
  const again=new Raid(field(),()=>{},read.stage,read.checkpointTime,read.splits,read.world,read.part)
  assert.deepEqual(fallen(again).sort(),fallen(run.game).sort(),'The dead keep their names through a reload')
  assert.equal(readRaidSave({opening:true}),null)
  assert.equal(readRaidSave({...saved,stage:9}),null)
  assert.equal(readRaidSave({...saved,splits:[]}),null)
  assert.equal(readRaidSave({opening:true,stage:4,splits:[]}).stage,2,'An old visit lands on the same piece of the story')
}
console.log('raid ok')
