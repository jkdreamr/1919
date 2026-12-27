// Nothing grows on a floor, on a mat, under a roof or through anything that
// stands on the ground, on any map. The floors come from the scenery itself.
import assert from 'node:assert/strict'
import {build} from '../src/world.js'
import {almanac} from '../src/almanac.js'
import {Clearings,mow,tended} from '../src/clearings.js'
import {planting} from '../src/planting.js'
import {roots} from '../src/turf.js'
import {along,crowds,crown} from '../src/shrubs.js'
import {nearbySpots} from '../src/cover.js'
import {distance} from '../src/field.js'
import {layRoad,stands} from '../src/raidLayout.js'
import {Front,fronts} from '../src/front.js'

const noop=()=>{}
const roofs=new Set(['tile','thatch','tent','awning','shortAwning']),floors=new Set(['mat','timber','foundation','quilt','box','basket','pottery','window'])
function survey(index,ground){
  const clearings=new Clearings(),pieces=[],grass={positions:[],colors:[],indices:[],floors:[],wild:[]}
  const art=new Proxy({clearings,grass,fires:[],steam:[],chimneys:[],lamps:[],sunDirection:{y:0},rng:Math.random,lamp:(...at)=>art.lamps.push({at}),scene:{add:noop,getObjectByName:noop,userData:{}},
    shape(type,x,y,d,w,h,l,color,yaw=0,pitch=0,roll=0){
      clearings.shape(type,x,y,d,w,h,l,yaw,pitch,roll)
      if(roll) return
      // Laid flat by a quarter turn, a mat's height is its length.
      const flat=Math.abs(Math.abs(pitch)-Math.PI/2)<.01,deep=flat?h:l,tall=flat?l:h
      if(!flat && pitch) return
      if(roofs.has(type) || floors.has(type) && y-tall/2<.5 && w>.4 && deep>.4) pieces.push({type,x,d,w,l:deep,c:Math.cos(yaw),s:Math.sin(yaw)})
    }
  },{get:(art,key)=>key in art?art[key]:typeof key==='string'?noop:undefined})
  const field=build(index,art,ground)
  return {field,clearings,pieces,land:tended(field,clearings)}
}
const on=(p,x,d)=>{
  const u=x-p.x,v=d-p.d
  return Math.abs(u*p.c+v*p.s)<p.w/2 && Math.abs(v*p.c-u*p.s)<p.l/2
}

// The mask turns the same way as the scenery does.
{
  const clearings=new Clearings()
  clearings.shape('box',10,.1,20,6,.2,1,Math.PI/6)
  const c=Math.cos(Math.PI/6),s=Math.sin(Math.PI/6)
  assert.ok(clearings.has(10+2.7*c,20+2.7*s) && !clearings.has(10+2.7*c,20-2.7*s))
  // Weeds are mown, straw stays.
  const blade=[10,0,-20,...Array(12).fill(0)],indices=[0,1,2,1,3,2,2,3,4]
  assert.equal(mow({positions:blade,indices,wild:[[0,9]]},clearings).length,0)
  assert.equal(mow({positions:blade,indices,wild:[]},clearings).length,9)
}

const maps=[[0],[1],[3],[4,true],[4,'hollow'],[4,'river'],[4,'bivouac'],[4,'town'],[6],[6,'settlement'],[0,'liberation']]
for(const [index,ground] of maps){
  // His photograph and his notice are painted on canvases.
  if(ground==='liberation') globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({})})})}
  const name=index+' '+(ground??''),{field,clearings,pieces,land}=survey(index,ground)
  if(!field.districts) continue
  assert.ok(pieces.length>20,name+' has floors and roofs')
  // By place, so that a plant only asks the pieces near it.
  const near=new Map(),size=8
  for(const p of pieces){
    const r=Math.hypot(p.w,p.l)/2
    for(let i=Math.floor((p.x-r)/size);i<=Math.floor((p.x+r)/size);i++) for(let j=Math.floor((p.d-r)/size);j<=Math.floor((p.d+r)/size);j++){
      const key=i+','+j
      if(!near.has(key)) near.set(key,[])
      near.get(key).push(p)
    }
  }
  const wrong=[]
  let plants=0,inside=0
  const see=(kind,x,d)=>{
    plants++
    const p=near.get(Math.floor(x/size)+','+Math.floor(d/size))?.find(p=>on(p,x,d))
    if(p && wrong.push(kind+' on '+p.type+' at '+x.toFixed(1)+', '+d.toFixed(1))) inside++
  }
  const sow=planting(index,almanac(index,ground))
  // The story's own streets, and the nearest districts round them.
  for(let i=-10;i<=10;i+=5) for(let j=-18;j<=18;j+=5) for(const snowed of index===4?[false,true]:[false]) sow(see,land,i,j,2,snowed)
  for(let i=-20;i<20;i++) for(let j=-36;j<36;j++) for(const [x,d] of roots(land,i,j,26)) see('blade',x,d)
  assert.ok(plants>400,name+' has plants: '+plants)
  assert.deepEqual(wrong.slice(0,8),[],name+': '+inside+' of '+plants+' plants stand indoors')
}

// Where somebody has to crouch, stand or be sent, no bush reaches his eyes.
{
  const {field}=survey(4,true)
  layRoad(field)
  const beds=[['raid',field,4,stands()]]
  for(const front of fronts){
    const land=survey(front.index).field
    new Front(land,front,noop)
    beds.push([front.name,land,front.index,front.steps.flatMap(step=>[step,step.flank,step.shelter]).filter(Boolean)])
  }
  for(const [name,field,index,places] of beds){
    let bushes=0
    for(const block of field.blocks) for(const b of along(block,field,index)){
      if(crowds(b,field.stands)) continue
      bushes++
      if(b.size*crown<=.5) continue
      const at=' '+b.x.toFixed(1)+', '+b.d.toFixed(1)
      for(const place of places) assert.ok(distance(place,b)>=1.3,name+': a bush stands in the way at'+at)
      assert.equal(nearbySpots(field,b,1.3).length,0,name+': a bush hides the view from cover at'+at)
    }
    if(index!==5) assert.ok(bushes>40,name+' has bushes: '+bushes)
  }
  // The stone wall by the road, where the camera once ended up in the leaves.
  assert.ok(field.stands.size>40)
}
console.log('plants ok')
