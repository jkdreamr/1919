// Somebody talking never takes the rifle out of the player's hands.
import assert from 'node:assert/strict'
import {Mission} from '../src/mission.js'
import {Raid} from '../src/raid.js'
import {Battle} from '../src/battle.js'
import {build} from '../src/world.js'

const still={right:0,forward:0,run:false,jump:false,crouch:false}
const line='Dong-wook|저기다.|Over there.'
const seconds=(game,time,input={})=>{for(let t=0;t<time;t+=1/60) game.update(1/60,{...still,...input})}
for(const index of [5,6]){
  const events=[],game=new Mission(build(index),index,name=>events.push(name),null,[])
  seconds(game,.1)
  game.kind='long'
  game.ammo.long=5
  const talk=()=>{game.queue.length=0;game.queue.push(line,line,line)}
  talk()
  assert.ok(game.busy,'the chapter knows that somebody is talking')
  assert.ok(!game.occupied,'and his hands are free')
  game.p.aim=0
  for(let t=0;t<.8;t+=1/60){talk();game.update(1/60,{...still,aim:true})}
  assert.ok(game.p.aim>.8,`part ${index}: he can raise the rifle while they talk, ${game.p.aim}`)
  game.p.cooldown=0
  const shots=game.shots
  talk()
  game.fire()
  assert.equal(game.shots,shots+1,`part ${index}: and fire it`)
  // The empty rifle, then the pistol, still with somebody talking.
  game.ammo.long=1
  game.reload=0
  game.p.cooldown=0
  talk()
  game.reloadKey()
  assert.ok(game.reload,`part ${index}: and load it`)
}
// A chapter meant one thing by a name and the fight meant another: that is how
// he once lost the use of his hands. What a chapter redefines stays on this list.
const known='ai aidProgress arcade damage handsBusy playerHitChance reinforcing sceneryHit spawn treating trigger'.split(' '),over=new Set()
for(const Kind of [Mission,Raid]) for(let P=Kind.prototype;P!==Battle.prototype;P=Object.getPrototypeOf(P))
  for(const name of Object.getOwnPropertyNames(P)) if(name!=='constructor' && name in Battle.prototype) over.add(name)
assert.deepEqual([...over].filter(name=>!known.includes(name)),[],'a chapter gives a second meaning to a name the fighting uses')
