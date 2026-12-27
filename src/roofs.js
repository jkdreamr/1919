import * as T from 'three'
import {random} from './field.js'

// Rows of cover tiles and the built-up ridges of a giwa roof, laid over the
// smooth slopes of hipRoof in metres. The slope's own shader draws the same rows
// at the same pitch, so these can drop out with distance without a jump.
export const tilePitch=.262
const lift=(u,t)=>.225*u**4*(1-t)+.55*t+.45*t*t

export function tileRows(items){
  const position=[],normal=[],roof=[],across=[],color=[],index=[]
  const P=new T.Vector3(),Q=new T.Vector3(),side=new T.Vector3(),along=new T.Vector3(),up=new T.Vector3(),n=new T.Vector3(),c=new T.Color()
  for(const [matrix,tint] of items){
    const e=matrix.elements,spanX=Math.hypot(e[0],e[1],e[2]),spanZ=Math.hypot(e[8],e[9],e[10])
    const rise=Math.hypot(e[4],e[5],e[6])
    const rng=random(Math.round(e[12]*97+e[14]*31)|0)
    c.set(tint)
    // uv runs in the same metres as the slope shader.
    const add=(x,y,z,nx,ny,nz,a,b,lie)=>{
      position.push(x,y,z);normal.push(nx,ny,nz);roof.push(a,b,e[12],e[14]);across.push(lie);color.push(c.r,c.g,c.b)
      return position.length/3-1
    }
    for(let face=0;face<4;face++){
      const even=face%2===0,sign=face<2?1:-1,span=even?spanX:spanZ,run=even?spanZ:spanX
      const narrow=even?.295:.5,slope=Math.hypot(run*.48,rise)
      const at=(m,t,out)=>{
        const x=.5-.295*t,z=.5-.5*t,w=even?x:z,u=T.MathUtils.clamp(m/span/w,-1,1)
        return out.set(sign*x*(even?u:1),lift(u,t),sign*z*(even?1:-u)).applyMatrix4(matrix)
      }
      const count=Math.floor(span*.5/tilePitch)
      for(let k=-count-1;k<=count;k++){
        const m=(k+.5)*tilePitch
        const end=Math.min(1,(.5-Math.abs(m)/span)/narrow)-.012
        if(end<.06) continue
        const steps=Math.max(2,Math.ceil(end*5)),sway=(rng()-.5)*.016,settle=(rng()-.6)*.012,first=position.length/3
        for(let j=0;j<=steps;j++){
          const t=j/steps*end
          at(m,t,P)
          at(m,Math.min(1,t+.02),Q).sub(P)
          along.copy(Q).normalize()
          side.set(even?sign:0,0,even?0:-sign).transformDirection(matrix)
          up.crossVectors(side,along).normalize()
          if(up.y<0) up.negate()
          P.addScaledVector(side,sway*Math.sin(t*3+k)).addScaledVector(up,settle*Math.sin(t*5+k*2))
          for(let i=0;i<=5;i++){
            const a=Math.PI*(1-i/5),x=Math.cos(a),y=Math.sin(a)
            n.copy(side).multiplyScalar(x).addScaledVector(up,y)
            add(P.x+side.x*x*.075+up.x*(y*.07-.006),P.y+side.y*x*.075+up.y*(y*.07-.006),P.z+side.z*x*.075+up.z*(y*.07-.006),n.x,n.y,n.z,m,t*slope,x)
            if(i&&j){
              const q=first+j*6+i
              index.push(q-7,q-1,q-6,q-6,q-1,q)
            }
          }
        }
        // Close the drip end, which shows from the yard.
        const base=first,mid=add((position[base*3]+position[base*3+15])/2,(position[base*3+1]+position[base*3+16])/2,(position[base*3+2]+position[base*3+17])/2,-along.x,-along.y,-along.z,m,0,0)
        for(let i=0;i<5;i++) index.push(mid,base+i,base+i+1)
      }
    }
    // Ridge and hips: courses of flat tile bedded in lime, a round cover on top.
    const profile=[[.15,-.05],[.15,.035],[.128,.04],[.128,.085],[.142,.09],[.142,.12],[.105,.125],[.105,.165],[.085,.17],[.062,.215],[.03,.24]]
    const outline=[...profile,...profile.toReversed().map(([a,b])=>[-a,b])]
    const crest=(path,scale)=>{
      const first=position.length/3
      path.forEach((p,j)=>{
        const a=path[Math.max(0,j-1)],b=path[Math.min(path.length-1,j+1)]
        along.copy(b).sub(a).normalize()
        side.set(along.z,0,-along.x).normalize()
        up.crossVectors(along,side).normalize()
        if(up.y<0) up.negate()
        const wave=(rng()-.5)*.014
        outline.forEach(([x,y],i)=>{
          const [px,py]=outline[Math.max(0,i-1)],[qx,qy]=outline[Math.min(outline.length-1,i+1)]
          const nx=-(qy-py),ny=qx-px,l=Math.hypot(nx,ny)||1
          n.copy(side).multiplyScalar(-nx/l).addScaledVector(up,-ny/l)
          if(n.dot(up)<0&&y>.2) n.negate()
          const w=x*scale,h=y*scale+wave
          // Above 1 the shader reads courses instead of a row.
          add(p.x+side.x*w+up.x*h,p.y+side.y*w+up.y*h,p.z+side.z*w+up.z*h,n.x,n.y,n.z,j*.3,y,2+Math.max(0,y)*4)
          if(i&&j){
            const s=outline.length,q=first+j*s+i
            index.push(q-s-1,q-1,q-s,q-s,q-1,q)
          }
        })
      })
      for(const j of [0,path.length-1]){
        const s=outline.length,q=first+j*s
        for(let i=1;i<s-1;i++) index.push(q,q+i,q+i+1)
      }
    }
    const local=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(matrix)
    for(const a of [-1,1]) for(const b of [-1,1]){
      const path=[]
      for(let j=0;j<=6;j++){
        const t=.02+j/6*.98
        path.push(local(a*(.5-.295*t),lift(1,t),b*(.5-.5*t)))
      }
      crest(path,.82)
    }
    const top=[]
    for(let j=0;j<=8;j++){
      const u=j/4-1
      // The ridge sags between its ends, which are turned up.
      top.push(local(u*.222,1+.055*u**6-.012*(1-u*u),0))
    }
    crest(top,1.15)
  }
  // Faces are built from four mirrored slopes. Turn each the way its normals look.
  for(let i=0;i<index.length;i+=3){
    const [a,b,d]=[index[i]*3,index[i+1]*3,index[i+2]*3]
    const ux=position[b]-position[a],uy=position[b+1]-position[a+1],uz=position[b+2]-position[a+2]
    const vx=position[d]-position[a],vy=position[d+1]-position[a+1],vz=position[d+2]-position[a+2]
    const dot=(uy*vz-uz*vy)*(normal[a]+normal[b]+normal[d])+(uz*vx-ux*vz)*(normal[a+1]+normal[b+1]+normal[d+1])+(ux*vy-uy*vx)*(normal[a+2]+normal[b+2]+normal[d+2])
    if(dot<0) [index[i+1],index[i+2]]=[index[i+2],index[i+1]]
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('roof',new T.Float32BufferAttribute(roof,4))
  g.setAttribute('lie',new T.Float32BufferAttribute(across,1))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setIndex(index)
  return g
}
