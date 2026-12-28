import {inView} from '../src/arrivals.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Mesh,Raycaster,Vector3} from 'three'
import {coverGranite} from '../src/coverGranite.js'
import {prepareHands} from '../src/handMesh.js'
import {Mission} from '../src/mission.js'
import {Battle} from '../src/battle.js'
import {Breakthrough,Front,fronts,seriesTime} from '../src/front.js'
import {chapters} from '../src/story.js'
import {alarmBell,build} from '../src/world.js'
import {Field,distance,bearing,random,rifleHeight} from '../src/field.js'
import {hands} from '../src/cast.js'
import {onlookers} from '../tools/play/onlookers.mjs'

// The rules every fight is built from: cover, sight lines, vaults, jumps,
// what a round hits, and the two standalone modes.
const idle={forward:0,right:0,crouch:false,aim:false,run:false}
const run={...idle,forward:1,run:true}
const pass=build(5),camp=build(4)
// Two houses stand less than a metre apart. Whoever is in between finds the way
// out, and whoever wants him finds the way in.
{
  const field=build(fronts[1].index),between={x:-14.48,d:18.66},out={x:-17,d:26}
  for(const [from,to] of [[between,out],[out,between]]){
    const at={...from}
    for(let i=0;i<400 && distance(at,to)>.3;i++){
      const way=field.route(at,to),angle=bearing(at,way)
      field.move(at,.1*Math.sin(angle),.1*Math.cos(angle))
    }
    assert.ok(distance(at,to)<.5,'Stuck between two houses at '+at.x.toFixed(1)+' '+at.d.toFixed(1))
  }
}
for(const front of fronts){
  const field=build(front.index)
  let game=new Front(field,front,()=>{})
  // The bot walks upright from flag to flag. On the easiest setting that gets through.
  game.difficulty='story'
  const eyes=onlookers()
  let retries=0,signals=0
  for(let frame=0;frame<9000 && !game.done;frame++){
    if(!game.p.hp){
      game=new Front(field,front,()=>{},game.stage,game.checkpointTime,game.splits)
      game.difficulty='story'
      retries++
    }
    const input={...idle}
    const p=game.p
    const target=game.marker
    if(game.near){
      input.interact=true
    }else if(target){
      if(game.signaled && field.visible(p,target,p.y,1.16)){
        p.yaw=bearing(p,target)
        p.pitch=Math.atan2(1.16-p.y,distance(p,target))
        input.fire=true
      }else{
        p.yaw=bearing(p,field.route(p,target))
        input.forward=1
        input.run=true
      }
    }
    const signaling=game.near,stage=game.stage
    game.update(1/30,input)
    eyes.look(game,frame/30)
    if(signaling && !game.near && (game.signaled||game.stage!==stage)) signals++
  }
  assert.ok(game.done,JSON.stringify([front.name,game.stage,game.p.x,game.p.d,
    game.contact.x,game.contact.d,game.alive.length,retries]))
  assert.ok(signals>=front.steps.length)
  assert.deepEqual(eyes.standing,[],front.name+': somebody without a rifle stands about in the fighting')
  assert.equal(game.splits.length,front.steps.length)
  console.log(front.name,{signals,retries})
}

const runner=new Front(pass,fronts[1],()=>{})
for(let i=0;i<30;i++) runner.update(1/60,run)
runner.update(1/60,{...run,crouch:true})
assert.ok(runner.p.slide>0)
const slideStart={...runner.p}
for(let i=0;i<36;i++) runner.update(1/60,{...idle,crouch:true})
assert.equal(runner.p.slide,0)
assert.ok(distance(slideStart,runner.p)>1)
assert.ok(runner.p.crouch>.95)
runner.deadline=runner.clock+.2
for(let i=0;i<16;i++) runner.update(1/60,idle)
assert.equal(runner.round,2)
assert.equal(runner.pending,0)
assert.equal(runner.respite,0)
runner.signal()
assert.ok(!runner.covering)
const earlyDispatch=new Front(pass,fronts[1],()=>{})
earlyDispatch.signal()
assert.equal(earlyDispatch.pending,0)
assert.ok(earlyDispatch.covering)
assert.equal(earlyDispatch.coverUntil,earlyDispatch.clock+5)
for(const enemy of earlyDispatch.alive) enemy.hp=0
earlyDispatch.update(1/60,idle)
assert.equal(earlyDispatch.stage,1)
assert.ok(!earlyDispatch.covering)
console.log('Sprint slide, dispatch deadline and squad cover passed')
