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

// The rules every fight is built from: cover, sight lines, vaults, jumps,
// what a round hits, and the two standalone modes.
const idle={forward:0,right:0,crouch:false,aim:false,run:false}
const run={...idle,forward:1,run:true}
const pass=build(5),camp=build(4)
prepareHands(Uint8Array.from(readFileSync('public/hands.bin')).buffer)
// Check the actual rotations sent to Art against the field's bullet and
// visibility queries. Isolate each stone from neighbouring trees and walls.
{
  const mesh=new Mesh(coverGranite())
  const ray=new Raycaster()
  const noop=()=>{}
  for(const [index,count] of [[4,15],[5,8],[6,4]]){
    const stones=[]
    const map=build(index,{
      tree:noop,shadow:noop,crop:noop,wire:noop,glow:noop,lamp:noop,sign:noop,
      fires:[],steam:[],chimneys:[],
      shape(type,...args){if(type==='coverGranite') stones.push(args)}
    })
    assert.equal(stones.length,count)
    for(const [x,y,d,w,h,l,,yaw] of stones){
      const block=map.blocks.find(b=>b.intersect && Math.abs(b.left+b.right-2*x)<1e-6 && Math.abs(b.start+b.end-2*d)<1e-6)
      const field=new Field(100,100,-10)
      const [width,depth]=h===1.7?[1.7,2.25]:[2.35,2.24]
      const expected=field.block(x,d,width,depth,h)
      const {intersect,...bounds}=block
      assert.deepEqual(bounds,expected)
      expected.intersect=intersect
      mesh.position.set(x,y,-d)
      mesh.rotation.y=yaw
      mesh.scale.set(w,h,l)
      mesh.updateMatrixWorld()
      const vertices=mesh.geometry.attributes.position
      const peak=new Vector3(0,0,0)
      for(let i=0;i<vertices.count;i++){
        const vertex=new Vector3().fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld)
        if(vertex.y>peak.y) peak.copy(vertex)
      }
      function check(a,b){
        const direction=b.clone().sub(a)
        const range=direction.length()
        ray.set(a,direction.normalize())
        ray.far=range
        const hit=ray.intersectObject(mesh)[0]
        const impact={surface:'soil'}
        const t=field.ray(a.x,-a.z,a.y,direction.x,-direction.z,direction.y,range,0,impact)
        assert.ok(Math.abs(t-(hit?.distance??range))<.0001)
        assert.equal(impact.surface,hit?'stone':'soil')
        assert.equal(field.visible({x:a.x,d:-a.z},{x:b.x,d:-b.z},a.y,b.y),!hit)
      }
      check(new Vector3(x,4,-d),new Vector3(x,.1,-d))
      check(new Vector3(x-2,2.5,-d+2),new Vector3(x+1,.3,-d-1))
      for(const height of [peak.y-.001,peak.y+.001]){
        check(new Vector3(peak.x-3,height,peak.z),new Vector3(peak.x+3,height,peak.z))
      }
      const edge=block.right+.2
      assert.equal(field.open(edge,d,.34),false)
      assert.equal(field.ray(edge,d-3,.25,0,1,0,6),6)
      assert.ok(field.ray(edge,d-3,.25,0,1,0,6,.339)<3)
      assert.equal(field.exposedPlayer({x,d:d-8},{x,d:d+1.8,y:1.01,yaw:Math.PI},rifleHeight),null)
    }
  }
}
Math.random=random(2719)
for(const rate of [24,60,120]){
  const dt=1/rate
  const jump=new Battle(new Field(),4,()=>{})
  for(let i=0;i<rate/2;i++) jump.tick(dt,run)
  const start=jump.p.d
  jump.tick(dt,{...run,jump:true})
  jump.p.yaw=Math.PI
  let apex=0
  for(let i=0;i<rate && jump.p.jump;i++){
    apex=Math.max(apex,jump.p.jump)
    jump.tick(dt,run)
  }
  assert.ok(apex>.51 && apex<.54)
  assert.ok(jump.p.d-start>2 && jump.p.d-start<2.5)
  assert.equal(jump.p.jump,0)
  const vault=new Battle(build(4),4,()=>{})
  Object.assign(vault.p,{x:1.6,d:40.85,cooldown:0})
  vault.tick(dt,{...run,jump:true,fire:true})
  assert.ok(vault.vault)
  for(let i=0;i<rate && vault.vault;i++){
    vault.trigger()
    assert.equal(vault.shots,0)
    vault.tick(dt,{...run,fire:true})
  }
  assert.ok(!vault.vault && vault.p.d>42.55)
  assert.equal(vault.shots,1)
  const low=new Battle(vault.field,4,()=>{})
  Object.assign(low.p,{x:1.6,d:40.85})
  for(let i=0;i<rate;i++) low.tick(dt,{...idle,crouch:true})
  const eyes=low.p.y
  low.tick(dt,{...run,jump:true})
  assert.ok(low.vault && low.p.y-eyes<7*dt)
  while(low.vault) low.tick(dt,{...run,crouch:true})
  assert.ok(low.p.y<1.04 && !low.p.slide)
  const slide=new Battle(new Field(),4,()=>{})
  for(let i=0;i<rate;i++) slide.tick(dt,run)
  slide.field.elevation=(x,d)=>d*.25
  slide.tick(dt,{...run,crouch:true})
  assert.ok(slide.p.slide>0 && 1.57-slide.p.y<4*dt)
  const downhill=new Battle(new Field(),4,()=>{})
  downhill.field.elevation=(x,d)=>-d*.25
  downhill.field.open=x=>x<=0
  downhill.lastDirection=.15
  Object.assign(downhill.p,{x:0,jump:.35,speed:5})
  downhill.tick(dt,{forward:0,right:0})
  assert.ok(Math.abs(downhill.p.speed-5*Math.cos(.15))<1e-6)
}
console.log('Running jump momentum, vault safety and firing on landing passed')
for(const rate of [24,60,120]){
  const cover=new Battle(build(4),4,()=>{})
  const player=cover.p
  Object.assign(player,{x:1.6,d:40.85,cooldown:0})
  const soldier=cover.add('enemy',1.6,48,-1)
  for(let i=0;i<rate/2;i++) cover.movePlayer(1/rate,{...idle,crouch:true})
  assert.ok(cover.atCover && player.y<.9)
  assert.ok(!cover.field.visible(soldier,player,1.4,player.y-.14))
  cover.fire()
  assert.equal(soldier.hp,100)
  for(let i=0;i<rate;i++) cover.tick(1/rate,{...idle,crouch:true,aim:true})
  assert.ok(player.y>1.2 && player.y<1.3)
  assert.ok(cover.field.visible(soldier,player,1.4,player.y-.14))
  player.yaw=bearing(player,soldier)
  cover.fire()
  assert.ok(!soldier.hp || soldier.downed)
  cover.refill()
  for(let i=0;i<rate/2;i++) cover.tick(1/rate,{...idle,crouch:true,aim:true})
  assert.ok(player.y<.9)
  Object.assign(player,{x:3,d:14.85,yaw:0})
  assert.ok(!cover.facingCover())
}
console.log('Ducking, blocked shots, braced fire and reloading behind camp crates passed')

// Reproduce the cookfire crate from both sides of the rim. A clear
// sightline from eye level doesn't guarantee clearance for the rifle.
for(const rate of [24,60,120]){
  const field=build(4)
  const shots=[]
  const game=new Battle(field,4,(name,a)=>{
    if(name==='enemy') shots.push(a.shotTarget)
  })
  const p=game.p
  Object.assign(p,{x:1.6,d:40.42,yaw:0})
  for(let i=0;i<rate*2;i++) game.movePlayer(1/rate,{...idle,crouch:true})
  const guard=game.add('enemy',1.25,43.25,-1)
  assert.equal(field.visible(guard,p,1.4,p.y-.14),false)
  assert.equal(field.exposedPlayer(guard,p,rifleHeight).part,'head')
  game.playerHitChance=()=>3 // Force the hit roll when a shot is physically possible.
  game.ai(guard,1/rate)
  assert.equal(guard.target,p)
  assert.ok(game.exposedAtCover)
  guard.cooldown=0
  game.ai(guard,1/rate)
  assert.equal(shots.length,1)
  assert.equal(shots[0].part,'head')
  assert.ok(field.visible(guard,shots[0],rifleHeight,shots[0].y))
  assert.equal(p.hp,100-game.rifleWound)
  p.d=40.85
  Object.assign(guard,{x:1.6,d:45,cooldown:0,yaw:Math.PI})
  assert.ok(game.exposedAtCover)
  assert.equal(field.exposedPlayer(guard,p,rifleHeight),null)
  game.ai(guard,1/rate)
  assert.equal(shots.length,1)
  assert.ok(guard.mind.blockedUntil>game.clock)
  guard.d=48
  assert.equal(game.exposedAtCover,false)
  assert.equal(field.exposedPlayer(guard,p,rifleHeight),null)
  for(const [edge,side] of [[.8,-1],[4.04,1]]){
    p.x=edge-side*.14
    guard.x=edge
    const shoulder=field.exposedPlayer(guard,p,rifleHeight)
    assert.equal(shoulder.part,'shoulder')
    assert.ok(field.visible(guard,shoulder,rifleHeight,shoulder.y))
    assert.ok(!field.visible(guard,p,rifleHeight,p.y))
  }
}
console.log('Exposed head, both shoulders, blocked muzzle and fully concealed player passed')

// A near miss past a corner must not count as a hit on the soldier
// behind it. The same aim still works once he steps out.
for(const side of [-1,1]){
  const field=new Field()
  field.block(side*1.99,9,4,1,4)
  const battle=new Battle(field,4,()=>{})
  const soldier=battle.add('enemy',side*.38,10,-1)
  Object.assign(battle.p,{x:-side*.05,cooldown:0})
  battle.trigger()
  assert.equal(battle.shots,1)
  assert.equal(soldier.hp,100)
  soldier.x=0
  battle.p.cooldown=0
  battle.trigger()
  assert.ok(!soldier.hp || soldier.downed)
}

// Fire through the normal weapon path so the closest obstruction, including
// the ground in front of a more distant prop, supplies the impact material.
const impacts=[]
const range=new Battle(build(4),4,(event,at,data)=>{
  if(event==='impact') impacts.push(data.surface)
})
for(const [x,d,yaw,pitch] of [
  [1.6,40.85,0,-.8], [1.6,40.85,0,-1.34], [-3,6,0,-.17],
  [-4.8,55,0,0], [-4,5,-Math.PI/2,0]
]){
  Object.assign(range.p,{x,d,yaw,pitch,cooldown:0})
  range.fire()
}
assert.deepEqual(impacts,['wood','soil','stone','metal','canvas'])
console.log('Crate, soil, rock, bell and tent shot impacts passed')
// Only player shots count. A flag can also open when the squad clears the field.
for(const hz of [24,60,120]){
  const game=new Breakthrough(camp,()=>{})
  const dt=1/hz
  const {p}=game
  const enemy=game.alive[0]
  Object.assign(enemy,{x:0,d:5})
  p.yaw=0
  game.trigger()
  assert.equal(game.hitsNeeded,2)
  assert.equal(game.shots,1)
  assert.ok(!enemy.hp || enemy.downed)
  assert.equal(enemy.impact.yaw,0)
  const survivors=game.alive
  Object.assign(p,{x:3,d:10,sprint:1,speed:5.9,hp:50})
  game.sinceHit=0
  game.update(dt,run)
  assert.equal(game.stage,0)
  game.hits=3
  game.focus=.1
  game.runTime=4
  game.update(dt,run)
  assert.equal(game.stage,1)
  assert.equal(game.hitsNeeded,3)
  assert.equal(game.timeLeft,36)
  assert.ok(game.splits[0].rush)
  assert.equal(p.hp,90)
  assert.equal(game.healthRestored,40)
  assert.equal(game.focus,1)
  assert.ok(game.sprintBonus>0)
  assert.ok(survivors.every(a=>game.alive.includes(a)))
  for(const a of game.alive) a.hp=0
  assert.equal(game.hitsNeeded,0)
  Object.assign(p,{x:game.contact.x,d:game.contact.d-1.5})
  game.runTime=40
  game.update(dt,run)
  assert.ok(game.done)
  assert.equal(game.splits.length,1)
  game.continuePractice()
  game.update(dt,run)
  assert.ok(game.practice && !game.done)
  assert.equal(game.splits.length,2)
  assert.equal(game.healthRestored,0)
  p.hp=0
  const retry=new Breakthrough(camp,()=>{},game)
  assert.equal(retry.stage,2)
  assert.equal(retry.hitsNeeded,4)
  assert.equal(retry.p.hp,100)
  assert.equal(retry.shots,game.shots)
  assert.ok(retry.practice)
  for(let stage=2;stage<5;stage++){
    retry.hits+=retry.hitsNeeded
    Object.assign(retry.p,{x:retry.contact.x,d:retry.contact.d-1.5})
    retry.update(dt,run)
    assert.equal(retry.splits.length,stage+1)
  }
  assert.equal(retry.splits.length,5)
  retry.continuePractice()
  assert.ok(retry.done)

  const slide=new Breakthrough(camp,()=>{})
  slide.hits=3
  Object.assign(slide.p,{x:3,d:9.16,yaw:0,sprint:1,speed:5.9,hp:87})
  slide.sinceHit=0
  slide.update(dt,{...run,crouch:true})
  assert.ok(slide.p.slide>0 && slide.splits[0].rush)
  assert.equal(slide.healthRestored,13)
  assert.equal(slide.p.hp,100)
  const iron=new Breakthrough(camp,()=>{},null,true)
  iron.hits=3
  Object.assign(iron.p,{x:3,d:9.16,yaw:0,sprint:1,speed:5.9,hp:61})
  iron.sinceHit=10
  iron.update(dt,{...run,crouch:true})
  assert.ok(iron.splits[0].rush && iron.sprintBonus)
  assert.equal(iron.p.hp,61)
  assert.ok(new Breakthrough(camp,()=>{},iron).iron)
  for(const seconds of [0,3]){
    const walking=new Breakthrough(camp,()=>{})
    walking.hits=3
    walking.coverFire(seconds)
    walking.sinceHit=0
    Object.assign(walking.p,{x:3,d:10,hp:44})
    walking.update(dt,idle)
    assert.equal(walking.stage,1)
    assert.equal(walking.healthRestored,seconds?22:0)
    assert.equal(walking.p.hp,seconds?66:44)
    assert.equal(walking.splits[0].rush,false)
    assert.equal(walking.sprintBonus,0)
  }
}
console.log('Breakthrough hit gates, pursuit, sprint recovery and timeout passed')
// Somebody talking takes nothing out of the player's hands: he aims, fires,
// loads and strikes in the middle of a sentence, in every kind of story part.
for(const index of [4,6]){
  const talk=()=>{
    const game=new Mission(build(index),index,()=>{})
    game.p.hp=100
    game.queue.length=0
    game.queue.push('Fighter|저기다!|Over there!','Fighter|엎드려!|Get down!')
    game.lineTime=9
    return game
  }
  const game=talk(),{p}=game
  const step=(n,input)=>{for(let i=0;i<n;i++) game.tick(game.focusTime(1/60,{...idle,...input}),{...idle,...input})}
  assert.ok(game.queue.length,'somebody is speaking')
  step(40,{aim:true})
  assert.ok(p.aim>.8,`part ${index}: the sights come up, ${p.aim}`)
  const rounds=game.ammo[game.kind]
  game.trigger()
  assert.equal(game.ammo[game.kind],rounds-1,`part ${index}: the shot goes`)
  p.cooldown=0
  game.reloadKey()
  assert.ok(game.reload>0,`part ${index}: he can load`)
  assert.ok(game.queue.length,'and is still speaking')
}
// Two classes of the same game must not mean different things by one name.
{
  const accessors=type=>Object.entries(Object.getOwnPropertyDescriptors(type.prototype)).filter(([,d])=>d.get).map(([n])=>n)
  const own=new Set(Object.getOwnPropertyNames(Battle.prototype))
  assert.deepEqual(accessors(Mission).filter(name=>own.has(name)),[],'Mission redefines what Battle relies on')
}
console.log('Hands stay free while somebody speaks')
