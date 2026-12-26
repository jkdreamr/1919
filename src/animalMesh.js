import * as T from 'three'
import {bare} from './animalCoat.js'

// Build one indexed, skinned surface per animal. Measurements are in mm,
// with the muzzle along +Z. Adjacent sections can blend two joints.
export function sculpt(detailed){
  const position=[],color=[],uv=[],indices=[],skinIndex=[],skinWeight=[],seams=[]
  const pigment=new T.Color()
  function patch(cols,rows,tile,point,closed=false){
    const base=position.length/3
    for(let j=0;j<=rows;j++){
      const row=base+j*(cols+1)
      if(closed) seams.push([row,row+cols])
      for(let i=0;i<=cols;i++){
        const u=i/cols,v=j/rows
        const [x,y,z,tint,skin=0,shade=1,s=u,t=v]=point(u,v,j)
        position.push(x*.001,y*.001,z*.001)
        uv.push((tile[0]+tile[2]*s)/1024,(tile[1]+tile[3]*t)/1024)
        pigment.setHex(tint).multiplyScalar(shade)
        color.push(pigment.r,pigment.g,pigment.b)
        const [a,b=0,w=0]=Array.isArray(skin)?skin:[skin]
        skinIndex.push(a,b,0,0)
        skinWeight.push(1-w,w,0,0)
        if(i<cols && j<rows){
          const k=row+i
          indices.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2)
        }
      }
    }
  }
  // Each ring specifies its centre (Y,Z), half-width, vector from
  // centre to dorsal ridge (Y,Z), lateral offset and joint binding.
  function loft(rings,tone,tile=bare,bone=0,sides=12){
    const cols=detailed?sides:Math.max(4,Math.floor(sides*.5))
    patch(cols,rings.length-1,tile,(u,v,j)=>{
      const [y,z,w,h,l,x=0,skin=bone]=rings[j]
      const angle=(u-.5)*Math.PI*2
      const top=Math.cos(angle),side=Math.sin(angle)
      const tint=typeof tone==='function'?tone(j,top,side):tone
      return [x+w*side,y+top*h,z+top*l,tint,skin,.87+.13*top,u,1-v]
    },true)
  }
  function detail(x,y,z,w,h,l,tint,bone,yaw=0,tilt=0){
    patch(detailed?8:6,detailed?5:4,bare,(u,v)=>{
      const latitude=Math.PI*(v-.5)
      const longitude=u*Math.PI*2
      const dx=w*Math.sin(longitude)*Math.cos(latitude)
      const dy=h*Math.cos(longitude)*Math.cos(latitude)
      const dz=l*Math.sin(latitude)
      const across=dx*Math.cos(tilt)-dy*Math.sin(tilt)
      return [x+across*Math.cos(yaw)+dz*Math.sin(yaw),y+dx*Math.sin(tilt)+dy*Math.cos(tilt),
        z+dz*Math.cos(yaw)-across*Math.sin(yaw),tint,bone]
    },true)
  }
  function finish(){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(position,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(color,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setAttribute('skinIndex',new T.Uint8BufferAttribute(skinIndex,4))
    geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeight,4))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const normal=geometry.attributes.normal
    const n=new T.Vector3(),other=new T.Vector3()
    for(const [a,b] of seams){
      n.fromBufferAttribute(normal,a).add(other.fromBufferAttribute(normal,b)).normalize()
      normal.setXYZ(a,n.x,n.y,n.z)
      normal.setXYZ(b,n.x,n.y,n.z)
    }
    return geometry
  }
  return {loft,detail,patch,finish}
}
