import assert from 'node:assert/strict'
import {Raid} from '../src/raid.js'
import {bearing,distance,random} from '../src/field.js'
import {alarmBell,build} from '../src/world.js'

const field=build(4,null,true)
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
  for(let i=0;i<=hz*4;i++) squad.update(1/hz,idle)
  assert.ok(shots>0)
  assert.ok(!squad.ordered)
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
    assert.equal(restart.intercepted,game.intercepted)
    assert.equal(restart.contact.bandaged,game.contact.bandaged)
    assert.equal(restart.stopped,game.stopped)
    assert.ok(distance(restart.p,game.p)<.5)
    assert.ok(restart.alive.every(enemy=>distance(restart.p,enemy)>13))
    game=restart
  }
  approach(game,{x:0,d:32})
  game.update(dt,idle)
  assert.ok(game.choosingSide)
  checkpoint()
  for(const road of [side,-side]){
    const stage=game.stage
    approach(game,{x:road*28,d:32})
    game.assignment(dt,idle)
    if(road<0){
      approach(game,{x:-61,d:33})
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
    approach(game,{x:0,d:32})
    game.update(dt,idle)
    if(game.stage===3) checkpoint()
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
  if(side>0) for(const a of game.callers) a.hp=0
  else game.clock=game.signalAt
  game.update(dt,idle)
  assert.equal(game.stopped,side>0)
  assert.equal(game.stage,5)
  assert.ok(game.column.every(a=>a.d>55))
  for(const a of game.alive) a.hp=0
  for(let i=0;i<12*hz && game.stage===5;i++) game.update(dt,idle)
  assert.ok(game.column.every(a=>a.d<39))
  assert.equal(game.stage,6)
  checkpoint()
  approach(game,{x:3,d:4})
  game.update(dt,idle)
  assert.ok(!game.done)
  Object.assign(game.contact,{x:1,d:4})
  game.update(dt,idle)
  assert.ok(game.done)
  assert.equal(game.splits.length,7)
}
console.log('Both raid routes, interrupted rescue, signals, extraction and checkpoints passed')
