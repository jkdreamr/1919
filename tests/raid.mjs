import assert from 'node:assert/strict'
import {Raid} from '../src/raid.js'
import {bearing,distance,Field,random} from '../src/field.js'
import {alarmBell,build} from '../src/world.js'

const field=build(4,null,true)
// The runner can fall against the southeast crates. Turn into the open
// street instead of returning to the same corner every other stride.
const corner={x:52.22,d:33.27}
let turn
for(let i=0;i<4;i++) turn=field.route(corner,{x:0,d:32})
assert.ok(turn.d<=32 && field.visible(corner,turn,.2,.2,.339))
const idle={forward:0,right:0,aim:false,run:false,crouch:false}
const opening=new Raid(field,()=>{})
opening.trigger()
assert.equal(opening.shots,1,'A tap on the first frame must fire')
opening.trigger()
assert.equal(opening.shots,1,'The bolt still has to cycle')
for(const hz of [24,60,120]){
  Math.random=random(hz)
  let shots=0
  const squad=new Raid(field,(event,actor)=>{
    if(event==='ally' && actor.target===squad.ordered) shots++
  })
  squad.p.d=10
  for(const a of squad.people) if(a.side===1) a.d=9
  const target=squad.alive.find(a=>field.visible(squad.p,a,squad.p.y,1.35))
  squad.p.yaw=bearing(squad.p,target)
  squad.directFire()
  assert.equal(squad.ordered,target)
  squad.update(1/hz,idle)
  assert.ok(squad.covering)
  assert.deepEqual(squad.defenders.map(a=>a.guardPoint.d),[31,31,3,3])
  squad.p.d=12
  squad.update(1/hz,idle)
  assert.deepEqual(squad.defenders.map(a=>a.guardPoint.d),[31,31,28,28])
  for(let i=0;i<=hz*4;i++) squad.update(1/hz,idle)
  assert.ok(shots>0)
  assert.ok(!squad.ordered)
}
// Only one shoulder has room. The other rifle should stay with the player,
// and a fire order must not be cancelled by the flanker arriving.
for(const hz of [24,60,120]) for(const side of [-1,1]){
  Math.random=random(hz)
  const lane=new Field(14)
  lane.block(-side*7.5,11,4,2)
  const game=new Raid(field,()=>{})
  game.field=lane
  const target=game.alive[0]
  game.people=[...game.squad,target]
  Object.assign(target,{x:0,d:21,stun:30,hp:1000})
  game.flankTarget()
  const fighter=game.flanker
  assert.equal(Math.sign(fighter.command.x),side)
  assert.equal(fighter.command.target,target)
  assert.equal(game.squad.filter(a=>a.command).length,1)
  for(let i=0;i<2*hz;i++) game.update(1/hz,idle)
  const second=game.add('enemy',0,9,-1)
  Object.assign(second,{stun:30,hp:1000})
  game.p.pitch=Math.atan2(1.35-game.p.y,8)
  game.directFire()
  assert.equal(game.ordered,second)
  assert.notEqual(fighter.mind.ordered,second)
  for(let i=0;i<3*hz;i++) game.update(1/hz,idle)
  assert.ok(fighter.command.arrived)
  assert.equal(fighter.target,target)
  assert.equal(game.ordered,second)
  if(side<0){
    target.hp=0
    game.update(1/hz,idle)
    assert.ok(!fighter.command && !game.flanker)
  }
  second.hp=0
  for(let i=0;i<8*hz;i++) game.update(1/hz,idle)
  assert.ok(!fighter.command && !game.flanker && !game.ordered)
  Object.assign(target,{x:0,d:21,hp:100})
  lane.block(side*7.5,11,4,2)
  game.flankTarget()
  assert.equal(game.orderStatus,'No clear flank')
  game.people=[target]
  game.flankTarget()
  assert.equal(game.orderStatus,'No free rifle nearby')
}
function approach(game,spot){
  Object.assign(game.p,spot)
  game.p.yaw=bearing(game.p,game.marker)
}
for(const side of [-1,1]) for(const hz of [24,60,120]){
  Math.random=random(hz+side)
  const dt=1/hz
  let game=new Raid(field,()=>{})
  function checkpoint(){
    const {stage,checkpointTime,splits}=game
    const restart=new Raid(field,()=>{},stage,checkpointTime,splits)
    assert.ok(!restart.flanker && restart.squad.every(a=>!a.command))
    assert.equal(restart.intercepted,game.intercepted)
    assert.equal(restart.contact.bandaged,game.contact.bandaged)
    assert.equal(restart.stopped,game.stopped)
    assert.deepEqual(restart.defenders.map(a=>a.hp),game.defenders.map(a=>a.hp))
    assert.deepEqual(restart.escorts.map(a=>a.hp),game.escorts.map(a=>a.hp))
    assert.deepEqual(restart.column.map(a=>a.hp),game.column.map(a=>a.hp))
    assert.equal(restart.losses,game.losses)
    assert.ok(distance(restart.p,game.p)<.5)
    assert.ok(restart.alive.every(enemy=>distance(restart.p,enemy)>13))
    game=restart
  }
  game.damage(game.defenders[0],100)
  game.damage(game.defenders[2],21)
  for(let i=0;i<3;i++) game.damage(game.escorts[0],21,game.escorts[0],game.alive[0])
  assert.equal(game.losses,2)
  approach(game,{x:0,d:32})
  game.update(dt,idle)
  assert.ok(game.choosingSide)
  checkpoint()
  for(const road of [side,-side]){
    const stage=game.stage
    if(stage===1){
      approach(game,{x:road*28,d:32})
      game.assignment(dt,idle)
    }
    if(road<0){
      approach(game,{x:game.contact.x+1,d:game.contact.d})
      assert.ok(game.near)
      game.assignment(.5,{interact:true})
      game.assignment(dt,idle)
      assert.equal(game.signalTime,0)
      for(let i=0;i<=hz && game.stage===stage;i++) game.assignment(dt,{interact:true})
      assert.equal(game.contact.side,1)
    }else{
      const runner=game.runner
      assert.ok(runner?.hp)
      if(side<0){
        for(let i=0;i<12*hz && !game.alarm;i++){
          game.clock+=dt
          game.ai(runner,dt)
        }
        assert.ok(game.alarm)
      }
      runner.hp=0
      game.assignment(dt,idle)
      assert.equal(game.stage,stage)
      approach(game,{x:runner.x,d:runner.d})
      game.assignment(dt,idle)
      assert.equal(game.intercepted,side>0)
    }
    assert.equal(game.stage,stage+1)
    checkpoint()
    assert.ok(game.marker.d>50,'Continue north without returning to the junction')
    if(game.stage===2){
      approach(game,game.marker)
      game.update(dt,idle)
      assert.equal(game.stage,3)
      checkpoint()
    }
  }
  assert.equal(game.stage,4)
  assert.ok(game.bonus.bell)
  approach(game,game.marker)
  game.p.yaw=bearing(game.p,alarmBell)
  if(side<0){
    for(let i=0;i<2*hz && game.stage===4;i++) game.update(dt,{...idle,interact:true})
  }else{
    for(let i=0;i<2;i++) game.sceneryHit({...alarmBell,y:2},{surface:'metal'})
    game.update(dt,idle)
  }
  assert.equal(game.stage,5)
  checkpoint()
  assert.equal(game.callers.length,3)
  const pinned=new Raid(field,()=>{},5,game.checkpointTime,game.splits)
  pinned.clock=pinned.signalAt
  for(const a of pinned.callers) a.stun=1
  pinned.update(dt,idle)
  assert.ok(pinned.pinned && !pinned.resolved)
  assert.match(pinned.hint,/Signal delayed/)
  if(side<0){
    pinned.callers[1].stun=0
    pinned.update(dt,idle)
    assert.ok(pinned.resolved && !pinned.stopped)
  }else{
    for(const a of pinned.column) a.clear=true
    pinned.update(dt,idle)
    assert.ok(pinned.stopped && pinned.stage===6)
  }
  if(side>0) for(const a of game.callers) a.hp=0
  else game.clock=game.signalAt
  game.damage(game.column[0],100)
  game.update(dt,idle)
  assert.equal(game.stopped,side>0)
  assert.equal(game.stage,5)
  assert.ok(game.column.every(a=>a.d>55))
  for(const a of game.alive) a.hp=0
  for(let i=0;i<12*hz && game.stage===5;i++) game.update(dt,idle)
  assert.ok(game.column.every(a=>!a.hp || a.d<39))
  assert.equal(game.stage,6)
  checkpoint()
  assert.equal(game.alive.length,game.stopped?4:8)
  approach(game,{x:3,d:4})
  game.update(dt,idle)
  assert.ok(!game.done)
  Object.assign(game.contact,{x:1,d:4})
  game.update(dt,idle)
  assert.ok(game.done)
  assert.equal(game.splits.length,7)
}
console.log('Both raid routes, interrupted rescue, signals, extraction and checkpoints passed')
