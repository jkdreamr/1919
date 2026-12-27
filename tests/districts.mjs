import assert from 'node:assert/strict'
import {FogExp2,Scene} from 'three'
import {countrysideLife} from '../src/nature.js'
import {districtAt} from '../src/districts.js'
import {distance} from '../src/field.js'
import {Mission} from '../src/mission.js'
import {neighborhood} from '../src/residents.js'
import {build} from '../src/world.js'
import {View} from '../src/view.js'

// Model a slow device, steadier frames and a manual resolution override.
const view=Object.create(View.prototype)
const scales=[]
Object.assign(view,{options:{scale:0},frames:0,sampleTime:0,fastTime:0,dynamicScale:1,
  resize(){scales.push(this.dynamicScale)}})
for(let frame=0;frame<250;frame++) view.adaptResolution(1/30,true)
assert.deepEqual(scales,[])
for(let frame=0;frame<60;frame++) view.adaptResolution(1/20,true)
assert.equal(scales.at(-1),.85)
for(let frame=0;frame<250;frame++) view.adaptResolution(1/30)
assert.equal(scales.at(-1),.55)
for(let frame=0;frame<600;frame++) view.adaptResolution(1/60)
assert.equal(view.dynamicScale,.55)
for(let frame=0;frame<1800;frame++) view.adaptResolution(1/60)
assert.equal(scales.at(-1),1)
// Three machines for four minutes: held up by its pixels, by everything else,
// and by a screen of 50 Hz. The picture settles, and only the first gives any up.
for(const [name,fpsAt,want,most] of [['pixels',s=>Math.min(60,46/s**1.6),.85,6],['script',()=>47,1,8],['screen',()=>50,1,8]]){
  const steps=[],slow=Object.create(View.prototype)
  Object.assign(slow,{options:{scale:0},frames:0,sampleTime:0,fastTime:0,dynamicScale:1,resize(){steps.push(this.dynamicScale)}})
  const spent={}
  for(let t=0;t<240;){
    const dt=1/fpsAt(slow.dynamicScale)
    t+=dt
    spent[slow.dynamicScale.toFixed(2)]=(spent[slow.dynamicScale.toFixed(2)]??0)+dt
    slow.adaptResolution(dt)
  }
  const usual=+Object.entries(spent).sort((a,b)=>b[1]-a[1])[0][0]
  assert.ok(Math.abs(usual-want)<.08 && steps.length<=most,name+': '+JSON.stringify(spent)+' '+steps.length+' steps')
}
view.options.scale=.7
for(let frame=0;frame<180;frame++) view.adaptResolution(1/20)
assert.equal(view.dynamicScale,1)

// Auto changes world resolution without reallocating the output canvas.
// Fixed scales and the direct Low pass still size the canvas itself.
{
  Object.assign(globalThis,{devicePixelRatio:1,innerWidth:2048,innerHeight:1298})
  const canvas={width:2048,height:1298}
  let world
  const battle=Object.create(View.prototype)
  const camera={updateProjectionMatrix(){}}
  Object.assign(battle,{
    camera,viewCamera:camera,options:{scale:0,quality:1},dynamicScale:1,
    renderer:{domElement:canvas,setSize(width,height){
      assert.notDeepEqual(canvas,{width,height},'Unnecessary canvas reallocation')
      Object.assign(canvas,{width,height})
    }},
    lighting:{resize(...size){world=size}}
  })
  for(const scale of [.85,.7,.55,.7,.85,1]){
    battle.dynamicScale=scale
    battle.resize()
    assert.deepEqual(canvas,{width:2048,height:1298})
    assert.deepEqual(world,[Math.round(2048*scale),Math.round(1298*scale),1,true])
  }
  battle.options.scale=.7
  battle.resize()
  assert.deepEqual(canvas,{width:1434,height:909})
  assert.deepEqual(world,[1434,909,1,false])
  battle.options={scale:0,quality:0}
  battle.dynamicScale=.55
  battle.resize()
  assert.deepEqual(canvas,{width:1126,height:714})
  delete globalThis.devicePixelRatio
  delete globalThis.innerWidth
  delete globalThis.innerHeight
}

for(const index of [0,1,3,4,5,6]){
  const field=build(index)
  const game=new Mission(field,index,()=>{})
  if(index===0){
    // The title screen renders at time zero before the first animation tick.
    const scene=new Scene()
    scene.fog=new FogExp2(0xffce91,.021)
    const life=countrysideLife(scene,index,{value:0})
    Object.assign(game.p,{x:.16,d:16})
    life(game,0,0,1)
    assert.ok(field.districts.get(0).animals.every(animal=>animal.goal))
  }
  while(game.queue.length) game.skip()
  // Everybody who lives round about goes about his day on open ground.
  for(const tile of field.districts.values()){
    if(!tile.name || !tile.key) continue
    Object.assign(game.p,field.nearest(tile.x,tile.d-4))
    assert.equal(districtAt(field,game.p),tile)
    assert.ok(field.open(game.p.x,game.p.d))
    for(let second=0;second<60;second++){
      game.clock=second
      for(const actor of neighborhood(game,.2)){
        assert.ok(field.open(actor.x,actor.d),tile.name+' blocked '+actor.role)
      }
    }
    if(!index && tile.kind==='office'){
      const roles=new Set(tile.residents.map(actor=>actor.role))
      assert.deepEqual(roles,new Set(['general','official','soldier']))
    }
    if(!index && (tile.kind==='market'||tile.name==='Potters’ Row')){
      const vendors=tile.residents.filter(a=>a.activity==='serve'&&a.neighbor)
      assert.ok(vendors.length>=4,tile.name+' lost its paired vendors')
    }
  }
}
console.log('Neighbourhood routines passed in six outdoor chapters')

// A pair can work at different times and still meet to talk. Children
// change where they turn around without jumping when a new leg begins.
const village=new Mission(build(0),0,()=>{})
// The nearest clear tile beside this post is in an isolated courtyard.
// A second tile connects the lane to the same destination.
{
  const start={x:22,d:7},target={x:20.5,d:7.6}
  const waypoint=village.field.route(start,target)
  assert.deepEqual(waypoint,{x:21,d:7})
  assert.deepEqual(village.field.route(waypoint,target),target)
}
for(const [name,activity] of [['Riverside Fields','tend'],['West Market','play']]){
  const tile=[...village.field.districts.values()].find(t=>t.name===name)
  Object.assign(village.p,{x:tile.x,d:tile.d})
  neighborhood(village,.05)
  const a=tile.residents.find(person=>person.activity===activity && person.neighbor)
  const b=a.neighbor
  let independent=0,together=0
  const stops=[]
  for(let step=0;step<2400;step++){
    const previous={x:a.x,d:a.d,walk:a.walk}
    village.clock+=.05
    neighborhood(village,.05)
    assert.ok(distance(a,previous)<.19,name+' discontinuity')
    if(!!a.walk!==!!b.walk) independent++
    if(a.visiting && b.visiting && distance(a,b)<2) together++
    if(previous.walk && !a.walk && !a.visiting) stops.push(distance(a,a.start))
  }
  assert.ok(independent>60,name+' partners in lockstep')
  if(activity==='tend') assert.ok(together>100,'Workers missed their conversation')
  else assert.ok(Math.max(...stops)-Math.min(...stops)>1,'Repeated chase turn')
}
