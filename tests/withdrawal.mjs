import assert from 'node:assert/strict'
import {random,point} from '../src/field.js'
import {Mountains} from '../src/withdrawal.js'
import {Mission} from '../src/mission.js'
import {build} from '../src/world.js'

Math.random=random(1920)
const idle={forward:0,right:0,interact:false}
let save
function event(name,value){
  if(name==='save') save=JSON.parse(JSON.stringify(value))
}
function resume(checkpoint,difficulty='resistance'){
  return new Mountains(build(5,null,'mountains'),event,checkpoint,[],'father',difficulty)
}
let game=resume()
function reach(pos){
  Object.assign(game.p,game.field.nearest(pos.x,pos.d))
  game.describe()
}
function use(){
  game.interact()
  for(let i=0;i<100 && game.action?.time;i++) game.update(1/30,{...idle,interact:true})
}
reach(game.tags.lookout)
use()
assert.equal(game.stage,1)
assert.ok(game.queue.some(line=>line.includes('released this spring')))
game.skipExchange()
reach(point(0,8))
Object.assign(game.tags.lookout,point(-1,8))
game.update(1/30,idle)
assert.equal(game.stage,2)
const forkSave=save
for(const hz of [24,60,120]){
  const push=resume(forkSave)
  // Isolate the order after the player has cleared the patrol. A live
  // enemy can correctly halt the advance even under covering fire.
  for(const enemy of push.alive) enemy.hp=0
  for(const line of [point(-30,37),point(-32,51)]){
    Object.assign(push.p,line,{yaw:0})
    const fighter=push.tags.lee
    Object.assign(fighter,{x:line.x+1,d:line.d+7})
    push.rally(true)
    push.update(1/hz,idle)
    assert.equal(push.stage,2)
    assert.ok(push.lineHeld>0)
    Object.assign(fighter,{x:line.x+1,d:line.d})
    push.rally(false)
    assert.ok(fighter.command.advance)
    const relay=push.relay
    for(let i=0;i<8*hz && push.stage===2 && push.relay===relay;i++) push.update(1/hz,idle)
    assert.ok(push.relay && push.stage===(line.d===37?2:3))
    assert.ok(fighter.d>=line.d+6)
  }
}
reach(point(-30,37))
game.lineHeld=23.99
game.update(1/30,idle)
game=resume(save)
assert.equal(game.route,0)
assert.ok(game.relay)
reach(point(-32,51))
game.lineHeld=17.99
game.update(1/30,idle)
assert.equal(game.stage,3)
for(const index of [0,1]){
  reach(game.stations[index])
  game.coverStation(1)
  assert.ok(game.progress[index]>0 && game.progress[index]<1)
  game.coverStation(100)
  use()
  game=resume(save)
  assert.ok(game.posts[index])
}
assert.ok(game.tags.casualty.bandaged)
game.deadline=game.clock
game.update(1/30,idle)
assert.equal(game.stage,4)
assert.ok(game.evacuating.slice(6,9).every(a=>a.missing))
const scattered=save
reach(game.evacuating[7])
use()
game=resume(save)
assert.ok(game.evacuating.slice(6,9).every(a=>a.rallied && a.released && !a.missing))
game=resume(scattered)
for(const a of game.evacuating.slice(0,6)) a.arrived=a.safe=true
game.update(1/30,idle)
assert.equal(game.stage,4)
game.describe()
assert.match(game.goal.title,/search for the missing/)
reach(point(0,-32))
game.update(1/30,idle)
assert.equal(game.stage,5)
const beforeRegister=save
reach(point(0,84))
use()
game=resume(save)
assert.equal(game.rosterSaved,true)
game=resume(beforeRegister)
game.clock=game.fireAt
game.update(1/30,idle)
reach(point(0,84))
assert.ok(game.aidBurning && !game.action?.register)
game=resume(beforeRegister)
let beforeLastPair
for(const index of [1,0]){
  if(index===0) beforeLastPair=save
  reach(game.sections[index])
  use()
  game=resume(save)
  assert.ok(game.gathered[index])
  assert.ok(game.pair(index).every(a=>!a.seated))
}
assert.equal(game.stage,6)
reach(point(0,84))
assert.ok(game.action?.register)
use()
game=resume(save)
assert.ok(game.rosterSaved && game.stage===6)
const blocked=save
// With a full battlefield, the bridge orders redirect existing soldiers.
assert.equal(game.people.length,beforeLastPair.roster.length)
assert.equal(game.alive.filter(a=>a.section==='bank').length,game.signal?4:3)
assert.equal(game.field.open(30,105),false)
reach(point(25,105))
for(let n=0;n<3;n++){
  Object.assign(game.p,{yaw:Math.PI/2,pitch:-.1,cooldown:0})
  game.fire()
}
assert.equal(game.stage,7)
assert.ok(game.field.open(30,105))
game=resume(blocked)
reach(point(28.5,105))
game.reserve={long:0,short:0}
use()
game=resume(save)
assert.equal(game.stage,7)
assert.deepEqual(game.reserve,{long:12,short:9})
assert.ok(game.field.open(30,105))
assert.ok(game.evacuating.slice(9).every(a=>a.released))
assert.ok(game.alive.length)
for(const [i,a] of game.evacuating.slice(9).entries()){
  Object.assign(a,{x:i-2,d:-29,sent:0})
  game.plans[i+9]=[point(4,-37)]
}
reach(point(0,-32))
game.update(1/30,idle)
assert.ok(game.evacuating.slice(9).every(a=>a.safe))
game=resume(save)
assert.equal(game.stage,8)
assert.ok(game.leeStranded && game.tags.lee.down)
reach(game.tags.lee)
use()
game=resume(save)
assert.ok(!game.leeStranded && game.tags.lee.bandaged && game.tags.lee.wound)
assert.equal(game.tags.lee.support,-1)
assert.equal(game.tags.mentor.support,1)
assert.equal(game.tags.lee.down,1)
game.update(1/30,idle)
assert.ok(game.tags.lee.down>0 && game.tags.lee.down<1)
for(let i=0;i<22;i++) game.update(1/30,idle)
assert.equal(game.tags.lee.down,0)
Object.assign(game.tags.lee,point(0,8),{yaw:Math.PI})
Object.assign(game.tags.mentor,point(-.54,8))
game.escortWounded(game.tags.mentor,1/30)
assert.ok(game.tags.mentor.supportWeight>.9)
reach(point(0,-32))
assert.equal(game.goal.d,game.tags.lee.d)
Object.assign(game.tags.lee,point(1,-31))
Object.assign(game.tags.mentor,point(-1,-31))
game.update(1/30,idle)
game=resume(save)
assert.equal(game.stage,9)
assert.ok(!game.tags.mentor.support && !game.tags.lee.support)
assert.equal(game.valley.safe,10)
assert.equal(game.valley.rosterSaved,true)
assert.ok(game.alive.length)
reach(game.tags.lee)
use()
const farewell=game.objective
assert.equal(farewell.event,'goodbye')
game.skip()
for(let frame=0;frame<14;frame++) game.update(1/30,idle)
assert.equal(game.objective,farewell)
game.skipExchange()
game.update(1/30,idle)
assert.ok(game.done)
const next=new Mission(build(6),6,event,{stage:0,valley:game.valley})
assert.deepEqual(next.saved.valley,game.valley)

// Rescuing the last pair cuts off the runner if he hasn't reached the
// bridge yet. A retry must not let him slip through the roadblock.
for(const hz of [24,60,120]){
  const late=structuredClone(beforeLastPair)
  late.state.signal=false
  late.state.runnerStarted=true
  Object.assign(late.roster[late.tags.runner],{hp:100,x:-7,d:108})
  game=resume(late)
  reach(game.sections[0])
  use()
  assert.equal(game.stage,6)
  assert.ok(!game.signal)
  game=resume(save)
  for(let i=0;i<hz;i++) game.update(1/hz,idle)
  assert.ok(!game.signal)
  assert.match(game.hint,/Signal cut off/)
}

// Test each route from the same quiet valley. Let the runner through on
// the direct route and stop him before the flank run.
for(const [difficulty,size,window] of [['story',3,26],['resistance',4,21],['veteran',5,16]]){
  for(const flank of [false,true]){
    const start=structuredClone(beforeLastPair)
    start.state.signal=false
    start.state.nextRaid=start.state.clock+90
    for(const a of start.roster) if(a.side<0) a.hp=0
    if(!flank){
      start.state.runnerStarted=true
      Object.assign(start.roster[start.tags.runner],{hp:100,x:29,d:105})
    }
    game=resume(start,difficulty)
    if(!flank){
      game.tags.runner.stun=.5
      game.update(1/30,idle)
      assert.ok(!game.signal)
      game.tags.runner.stun=0
      game.update(1/30,idle)
      assert.ok(game.signal)
      // Isolate the bridge sections from the earlier alarm patrol.
      game.nextRaid=game.clock+90
    }
    reach(game.sections[0])
    use()
    game=resume(save,difficulty)
    assert.equal(game.stage,6)
    assert.equal(!!game.signal,!flank)
    const bank=game.alive.filter(a=>a.section==='bank')
    assert.equal(bank.length,flank?size-1:size)
    assert.ok(bank.every(a=>a.guardPoint.x>30 && !game.field.visible(game.p,a,game.p.y,1.7)))
    reach(point(28.5,105))
    use()
    game=resume(save,difficulty)
    assert.equal(game.counterattack,'pincer')
    assert.equal(game.alive.filter(a=>a.section==='draw').length,size)
    assert.equal(game.reserveAt,game.breachAt+window+(flank?8:0))
    assert.match(game.hint,/log wall/)
    const beforeReserve=game.people.length
    if(flank){
      reach(point(36,99))
      assert.ok(!game.action?.ambush)
      reach(point(36,96))
      assert.ok(game.action?.ambush)
      use()
      game=resume(save,difficulty)
      assert.equal(game.counterattack,'flanked')
      assert.ok(game.alive.filter(a=>a.section==='bank').every(a=>a.retiring))
    }
    game.clock=game.reserveAt
    game.update(1/30,idle)
    assert.equal(game.alive.filter(a=>a.section==='mill').length,flank?0:size)
    assert.ok(game.alive.length<=game.patrolLimit)
    assert.equal(game.people.length,beforeReserve+(flank?0:size))
    game.checkpoint()
    game=resume(save,difficulty)
    game.nextRaid=0
    game.update(1/30,idle)
    assert.equal(game.people.length,save.roster.length)
    // The first pair has already turned west. Crossing depends on the
    // remaining route, even if the party never shares one bounding box.
    for(let i=9;i<13;i++) game.plans[i].splice(0,i<11?5:3)
    game.update(1/30,idle)
    game=resume(save,difficulty)
    assert.ok(game.crossed)
    assert.ok(game.alive.filter(a=>a.section==='draw').every(a=>a.retiring))
    assert.ok(game.alive.filter(a=>a.section==='mill').every(a=>!a.retiring))
  }
}
console.log('Mountain withdrawal, retries, both breaches, roll call and carryover passed')
