import * as T from 'three'
import {districtAt} from './districts.js'
import {random} from './field.js'
import {nearbySpots} from './cover.js'

// Bushes in the strip that nobody walks: against house walls, behind garden
// walls and along fences. They stop neither a boot nor a bullet, so they only
// stand where something that does is right behind them.
const reach=60

// Five cards fan out from one root. The wall is on the far side, toward -z.
function bush(page,quality){
  const position=[],normal=[],uv=[],color=[],index=[]
  const rng=random(4471+page),cards=[3,5,6,7][quality],rows=quality>1?3:2
  for(let k=0;k<cards;k++){
    const a=(k/cards-.5)*2.5+(rng()-.5)*.4,x=Math.cos(a),z=Math.sin(a)*.8,lean=.1+.4*rng(),out=.05+.12*rng()
    const w=.86+.3*rng(),h=.9+.35*rng(),cell=Math.floor(rng()*2),turn=rng()<.5?-1:1,light=.8+.3*rng()
    for(let j=0;j<=rows;j++) for(let i=-1;i<=1;i++){
      const t=j/rows,bow=lean*t*t+.12*(1-i*i)*t
      position.push(i*w*x*.5+(rng()-.5)*.01,h*(t-.16*lean*t*t)-.02,out+bow+i*w*z*.5)
      normal.push(i*x*.7,.55+.5*t,.75+i*z*.5)
      uv.push((page+.5+turn*i*.492)/2,(cell+.006+.985*t)/2)
      const shade=light*(.62+.42*t)
      color.push(shade,shade,shade)
      if(j&&i>-1){
        const n=position.length/3-1
        index.push(n-4,n-3,n-1,n-3,n,n-1)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setIndex(index)
  return g
}

// Every wall is asked once. The answer depends on nothing but its place.
// Where there is fighting, a bush by a wall that somebody may crouch behind
// stays below his knees, and he can see out.
const room=1.3
export function along(block,field,index){
  const list=[]
  const w=block.right-block.left,l=block.end-block.start,x=(block.left+block.right)/2,d=(block.start+block.end)/2
  const long=Math.max(w,l),house=block.h>=2.9&&Math.min(w,l)>2.4,low=block.h>.85&&block.h<1.7&&long>1.5&&Math.min(w,l)<.7
  if(!house&&!low) return list
  const tile=districtAt(field,{x,d})
  if(!tile) return list
  const rng=random(Math.imul(Math.round(x*8),73856093)^Math.imul(Math.round(d*8),19349663))
  for(const [dx,dd] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const side=dx?l:w
    if(side<1.5) continue
    const fx=x+dx*w/2,fd=d+dd*l/2
    // The front that faces the lane has doors and things leaning on it.
    const toward=(tile.x-fx)*dx+(tile.d-fd)*dd>0
    if(toward&&(house||rng()<.6)) continue
    const mass=rng()<(house?.4:.55),gold=rng()<.68
    for(let s=-side/2+.7;s<side/2-.4;s+=.95+rng()*.5){
      if(!mass||rng()<.22) continue
      const px=fx+dx*.2+(dx?0:s),pd=fd+dd*.2+(dd?0:s)
      if(!field.open(px+dx*.12,pd+dd*.12,.08)) continue
      const at={x:px,d:pd},kind=gold?0:1
      let size=(house?1.15:1)*(.8+.45*rng())*(kind?.95:1.5)
      if(index>2&&nearbySpots(field,at,room).length) size=Math.min(size,.32+.08*rng())
      list.push({...at,yaw:Math.atan2(dx,-dd),size,kind,shade:.85+.25*rng(),flip:rng(),there:1})
    }
  }
  return list
}

// The tallest shoot of the tallest bush, for a size of one.
export const crown=1.24
// A bush that is in the way of somebody.
export const crowds=(b,stands)=>b.size*crown>.5&&!!stands&&[...stands].some(([,at])=>Math.abs(at.x-b.x)<room&&Math.abs(at.d-b.d)<room&&Math.hypot(at.x-b.x,at.d-b.d)<room)

export function shrubs(scene,index){
  const material=scene.userData.shrub
  if(!material||index===2||index===5) return ()=>{}
  const flowering=scene.userData.year?.shrubs==='flower'
  const pose=new T.Object3D(),tint=new T.Color(),found=new Map()
  let kinds=null,lastX,lastD
  let shrinking=false,known=0
  return (field,p,quality,dt=0)=>{
    const x=Math.floor(p.x/8),d=Math.floor(p.d/8),stands=field.stands?.size??0
    if(x===lastX&&d===lastD&&!shrinking&&known===stands||!field.sectors) return
    const first=lastX===undefined
    lastX=x
    lastD=d
    known=stands
    shrinking=false
    if(!kinds){
      kinds=[0,1].map(page=>{
        const mesh=new T.InstancedMesh(bush(page,quality),material,420)
        mesh.frustumCulled=false
        mesh.castShadow=mesh.receiveShadow=quality>1
        mesh.count=0
        scene.add(mesh)
        return mesh
      })
    }
    for(const mesh of kinds) mesh.count=0
    const seen=new Set()
    for(let i=Math.floor((p.x-reach)/16);i<=Math.floor((p.x+reach)/16);i++) for(let j=Math.floor((p.d-reach)/16);j<=Math.floor((p.d+reach)/16);j++){
      for(const block of field.sectors.get(j*128+i)??[]){
        if(seen.has(block)) continue
        seen.add(block)
        if(!found.has(block)) found.set(block,along(block,field,index).filter(b=>!crowds(b,field.stands)))
        for(const b of found.get(block)){
          const mesh=kinds[b.kind],range=Math.hypot(b.x-p.x,b.d-p.d)
          if(range>reach||mesh.count>=420) continue
          // Somebody has been sent here since. It sinks away, it never blinks out.
          if(b.there<1||!first&&crowds(b,field.stands)) b.there=Math.max(0,b.there-dt*1.6)
          if(b.there<1&&b.there>0) shrinking=true
          if(!b.there) continue
          // The outermost grow out of the ground rather than appear.
          const s=b.size*b.there*Math.min(1,(reach-range)/14)
          pose.position.set(b.x,field.ground(b),-b.d)
          pose.rotation.set(0,b.yaw+(b.flip-.5)*.5,0)
          pose.scale.set(s*(b.flip>.5?1:-1),s,s)
          pose.updateMatrix()
          mesh.setMatrixAt(mesh.count,pose.matrix)
          mesh.setColorAt(mesh.count++,flowering?tint.setScalar(b.shade):tint.setRGB(b.shade,b.shade*.97,b.shade*.86))
        }
      }
    }
    for(const mesh of kinds){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor) mesh.instanceColor.needsUpdate=true
    }
  }
}
