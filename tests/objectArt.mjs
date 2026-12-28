// What stands in the road has to look the size it stops bullets at, before
// and after it breaks, and a restored wreck has to match one seen falling.
import assert from 'node:assert/strict'
import * as T from 'three'
import {Field} from '../src/field.js'
import {Battle} from '../src/battle.js'
import {change,place,restoreThings,saveThings,strike} from '../src/objects.js'
import {objectArt} from '../src/objectArt.js'
import {layRoad} from '../src/raidLayout.js'
import {prisonFloor} from '../src/prison.js'
import {dispose} from '../src/view.js'

const textures=new Proxy({},{get:(all,name)=>all[name]??=Object.assign(new T.Texture(),{userData:{}})})
function scene(){
  const field=new Field(20,60,-10),game=new Battle(field,4,()=>{})
  const world=new T.Scene()
  const art={tex:textures,wetness:{value:0},glow(){const s=new T.Sprite();world.add(s);return s}}
  return {field,game,world,objects:objectArt(world,art,field,1)}
}
function bounds(objects,id){
  const box=new T.Box3(),{group,rig}=objects.entries.get(id)
  const v=new T.Vector3()
  for(const mesh of rig.meshes){
    const {position}=mesh.geometry.attributes
    // Spare bullet marks wait at the origin.
    for(let i=0;i<position.count;i++) if(v.fromBufferAttribute(position,i).lengthSq()) box.expandByPoint(v.applyMatrix4(group.matrixWorld))
  }
  return box
}
const vertices=(objects,id)=>objects.entries.get(id).rig.meshes.map(mesh=>[...mesh.geometry.attributes.position.array])
const specs=[
  {kind:'cart',w:2.6,l:1.3,top:1.24},{kind:'cart',w:1.3,l:2.6,top:1.24},{kind:'gate',w:2.4,l:.2,top:2.05},
  {kind:'fence',w:4,l:.12,h:1.6,top:1.6},{kind:'wall',w:3,l:.5,top:1.05},{kind:'wall',look:'yard',w:3,l:.34,h:1.45,top:1.45},
  {kind:'jar',w:.6,l:.6,top:.82},{kind:'barricade',w:4,l:.9,top:1.55},{kind:'barricade',look:'boards',w:1.7,l:.26,h:2.1,top:2.1},
  {kind:'table',w:1.3,l:.7,top:.76}
]
for(const [i,{top,...spec}] of specs.entries()){
  const {field,game,objects}=scene()
  const thing=place(field,{id:'a'+i,x:2,d:9,...spec})
  objects.sync(0)
  const whole=bounds(objects,thing.id),label=spec.kind+(spec.look??'')
  assert.ok(Math.abs(whole.max.y-top)<.2,label+' looks '+whole.max.y.toFixed(2)+' m tall')
  // Shafts, eaves and posts may stand out by less than a shoulder.
  for(const [low,high,centre,size] of [[whole.min.x,whole.max.x,2,spec.w],[-whole.max.z,-whole.min.z,9,spec.l]]){
    assert.ok(Math.abs(low-(centre-size/2))<.36 && Math.abs(high-(centre+size/2))<.36,label+' fills its footprint')
  }
  const before=vertices(objects,thing.id)
  if(spec.kind==='wall'||spec.kind==='table') continue
  game.clock=5
  if(thing.parts){
    for(let n=0;n<2;n++) thing.parts.forEach((_,part)=>strike(game,thing,{x:2,d:9,y:1},{block:thing.blocks[part]},game.p))
  }else change(game,thing,'broken')
  objects.sync(5.1)
  assert.notDeepEqual(vertices(objects,thing.id)[0],before[0],label+' starts to fall')
  for(let t=5.1;t<8;t+=1/30) objects.sync(t)
  const fallen=bounds(objects,thing.id)
  assert.ok(fallen.min.y>-.25,label+' stays on the ground')
  if(spec.kind==='cart') assert.ok(Math.abs(fallen.max.y-.72)<.14,'A dropped bed ends at '+fallen.max.y.toFixed(2)+' m')
  if(spec.kind==='jar'||spec.kind==='barricade') assert.ok(fallen.max.y<.5,label+' leaves '+fallen.max.y.toFixed(2)+' m of debris')

  // The same wreck after a reload, on the first frame.
  const saved=JSON.parse(JSON.stringify(saveThings(field)))
  const again=scene()
  place(again.field,{id:thing.id,x:2,d:9,...spec})
  restoreThings(again.field,saved)
  again.objects.sync(0)
  const loaded=bounds(again.objects,thing.id)
  assert.ok(loaded.max.distanceTo(fallen.max)<.03 && loaded.min.distanceTo(fallen.min)<.03,label+' reloads as it fell')

  // A retry on the same map mends it at once.
  place(field,{id:thing.id,x:2,d:9,...spec})
  objects.sync(8)
  assert.ok(bounds(objects,thing.id).max.distanceTo(whole.max)<.001,label+' is whole again on a retry')
}

{ // A gate opens over six tenths of a second about its hinge.
  const {field,game,objects}=scene()
  const gate=place(field,{id:'gate',kind:'gate',x:0,d:6,w:2.4,l:.2,hinge:1,barSide:1})
  const north=()=>-bounds(objects,'gate').min.z
  objects.sync(0)
  const closed=bounds(objects,'gate')
  assert.ok(closed.min.z+6< -.12,'The bar sits on the side it was given')
  game.clock=1
  change(game,gate,'open')
  objects.sync(1.02)
  const start=bounds(objects,'gate').max.z
  for(let t=1;t<1.7;t+=1/60) objects.sync(t)
  const open=bounds(objects,'gate').max.z
  assert.ok(start+6<.5 && open+6>1.8,'The leaf swings away from the bar')
  assert.ok(north()<7)
  objects.sync(9)
  assert.ok(Math.abs(bounds(objects,'gate').max.z-open)<.02)
}
{ // Rounds leave marks on what they hit, and the marks ride along.
  const {field,game,objects}=scene()
  const cart=place(field,{id:'cart',kind:'cart',x:0,d:6,w:2.6,l:1.3})
  objects.sync(0)
  const {marks}=objects.entries.get('cart').rig
  const drawn=()=>marks.filter(({layer,start})=>layer.attributes.position.array.slice(start*3,start*3+30).some(Boolean)).length
  assert.equal(drawn(),0)
  for(let i=0;i<6;i++){
    game.clock+=.1
    strike(game,cart,{x:-.5+.18*i,d:5.35,y:.62},{block:cart.blocks[0]},{x:0,d:0,y:1.5})
    objects.sync(game.clock)
  }
  assert.ok(drawn()>=4,'Only '+drawn()+' of six rounds left a mark')
}
{ // Every map has to load, including things the art has never heard of.
  const {field,objects}=scene()
  layRoad(field)
  field.things.set('new',{id:'new',kind:'loom',x:0,d:3,w:.8,l:1.2,h:1.1,state:'whole',scars:0,changedAt:-Infinity,struckAt:-Infinity,blocks:[]})
  objects.sync(0)
  assert.equal(objects.entries.size,field.things.size)
  assert.ok(Math.abs(bounds(objects,'new').max.y-1.1)<.05)
}

// Clearing a scene for a retry or the next chapter never throws: the prison
// floor is painted by its shader and has no picture of its own to give back.
{
  const world=new T.Scene(),floor=new T.Mesh(new T.PlaneGeometry(1,1),prisonFloor(textures,1))
  floor.userData.localTexture=true
  world.add(floor)
  assert.equal(floor.material.map??null,null)
  let cleared=0
  floor.material.addEventListener('dispose',()=>cleared++)
  dispose(world)
  assert.equal(cleared,1)
}
