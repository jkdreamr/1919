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
  return shell({position,normal,roof,across,color,index})
}

// The straw itself: butts hanging unevenly over the eaves, a plaited cover
// along the ridge, and stalks the wind has pulled out of the courses.
// The straw that sticks out of a stack: ends hanging from every course, a long
// fringe under the cap, a few stalks pulled loose and the knot on top.
export function rickStraw(items){
  const position=[],normal=[],roof=[],across=[],color=[],index=[]
  const c=new T.Color(),p=new T.Vector3(),q=new T.Vector3(),n=new T.Vector3()
  // Height, how far out, how many round, how long, how far they stand off.
  const courses=[[-.3,.445,110,.07,.3],[-.17,.47,70,.06,.35],[-.045,.485,130,.08,.3],[.075,.522,330,.13,.34],[.13,.47,90,.1,.86],[.24,.375,70,.09,.92],[.35,.26,50,.08,.92],[.47,.06,40,.07,-1.3]]
  for(const [matrix,tint] of items){
    const e=matrix.elements,rng=random(Math.round(e[12]*83+e[14]*47)|0),wide=Math.hypot(e[0],e[1],e[2])
    c.set(tint)
    const add=(v,m,a,b,shade)=>{
      position.push(v.x,v.y,v.z);normal.push(m.x,m.y,m.z);roof.push(a,b,e[12],e[14]);across.push(shade);color.push(c.r,c.g,c.b)
      return position.length/3-1
    }
    for(const [y,r,count,long,off] of courses) for(let k=0;k<count;k++){
      const a=(k+rng())/count*6.283,lump=1+.05*Math.sin(a*3)+.035*Math.sin(a*7+1.3),l=long*(.55+.8*rng())*(rng()<.08?1.6:1)
      const cos=Math.cos(a),sin=Math.sin(a),b=a+(rng()-.5)*.24,w=.0014+.0052*rng()**2,high=y+(rng()-.5)*.05
      const out=r*lump-.006,push=l*off*(.5+.7*rng())
      p.set(cos*out,high,sin*out)
      q.set(Math.cos(b)*(out+Math.abs(push)),high+(off<0?l:-l*(1-.3*Math.abs(off))),Math.sin(b)*(out+Math.abs(push)))
      n.set(cos,.75,sin).transformDirection(matrix)
      const shade=(y>.05&&y<.1?.62:.5)*(.7+.6*rng()),turn=(rng()-.5)*.5
      const corner=(v,side,taper)=>new T.Vector3(v.x-sin*side*w*taper,v.y+turn*side*w*taper,v.z+cos*side*w*taper).applyMatrix4(matrix)
      const u=a*wide*.5,A=add(corner(p,-1,1),n,u-w,high,shade),B=add(corner(p,1,1),n,u+w,high,shade)
      const C=add(corner(q,-1,.25),n,u-w*.4,high-l,shade*.7),D=add(corner(q,1,.25),n,u+w*.4,high-l,shade*.7)
      index.push(A,B,C,C,B,D)
    }
  }
  return shell({position,normal,roof,across,color,index})
}
export function thatchEdges(items){
  const position=[],normal=[],roof=[],across=[],color=[],index=[]
  const c=new T.Color(),P=new T.Vector3(),Q=new T.Vector3(),n=new T.Vector3(),side=new T.Vector3(),out=new T.Vector3(),up=new T.Vector3()
  for(const [matrix,tint] of items){
    const e=matrix.elements,spanX=Math.hypot(e[0],e[1],e[2]),spanZ=Math.hypot(e[8],e[9],e[10])
    const rng=random(Math.round(e[12]*83+e[14]*47)|0)
    c.set(tint)
    const add=(p,nx,ny,nz,a,b,shade)=>{
      position.push(p.x,p.y,p.z);normal.push(nx,ny,nz);roof.push(a,b,e[12],e[14]);across.push(shade);color.push(c.r,c.g,c.b)
      return position.length/3-1
    }
    // A tuft tapers from a hand's width to a few loose ends.
    const tuft=(root,tip,width,a,b,shade)=>{
      const w=side.clone().multiplyScalar(width),t=side.clone().multiplyScalar(width*(.12+.3*rng()))
      n.copy(out).multiplyScalar(.7).addScaledVector(up,.7)
      const lean=(rng()-.5)*.7
      const A=add(root.clone().sub(w),n.x-side.x*.4+side.x*lean,n.y,n.z-side.z*.4+side.z*lean,a-width,b,shade)
      const B=add(root.clone().add(w),n.x+side.x*.4+side.x*lean,n.y,n.z+side.z*.4+side.z*lean,a+width,b,shade)
      const C=add(tip.clone().sub(t),n.x+side.x*lean,n.y*.4,n.z+side.z*lean,a-width*.4,b-.2,shade*.62)
      const D=add(tip.clone().add(t),n.x+side.x*lean,n.y*.4,n.z+side.z*lean,a+width*.4,b-.2,shade*.62)
      index.push(A,B,C,C,B,D)
    }
    for(let face=0;face<4;face++){
      const even=face%2===0,sign=face<2?1:-1,span=even?spanX:spanZ
      const at=(u,t,drop,target,push=0)=>{
        const shrink=1-Math.cos(t*Math.PI/2),x=.5-.295*shrink+push/spanX,z=.5-.5*shrink+push/spanZ
        const y=.056*u**4*(1-t)+Math.sin(t*Math.PI/2)-drop
        return target.set(sign*x*(even?u:1),y,sign*z*(even?1:-u)).applyMatrix4(matrix)
      }
      side.set(even?sign:0,0,even?0:-sign).transformDirection(matrix)
      const away=new T.Vector3(even?0:sign,0,even?sign:0).transformDirection(matrix)
      out.copy(away);up.set(0,1,0)
      const high=Math.hypot(e[4],e[5],e[6])
      // Three layers, the lowest cut back furthest under the last.
      for(let layer=0;layer<3;layer++){
        const count=Math.floor(span*(13-layer*2))
        for(let k=0;k<count;k++){
          const u=((k+rng())/count*2-1)*.995,width=.028+.034*rng(),length=.07+.13*rng()**2+.03*layer
          at(u,.02,.02+layer*.055/high,P,.012-layer*.02)
          Q.copy(P).addScaledVector(out,length*(.62-.25*layer)).addScaledVector(side,(rng()-.5)*.07)
          Q.y-=length*(.62+.4*rng())
          tuft(P.clone(),Q.clone(),width,u*span*.5,layer*.31+rng()*.2,[1.05,.72,.45][layer]*(.8+.35*rng()))
        }
      }
      // Stalks lifted along the courses.
      const stray=Math.floor(span*8)
      for(let k=0;k<stray;k++){
        const t=.06+.8*rng(),u=(rng()*2-1)*.94
        at(u,t,0,P);at(u,Math.max(0,t-.05),0,Q)
        out.copy(Q).sub(P).normalize()
        const l=.07+.13*rng()
        up.crossVectors(side,out);if(up.y<0) up.negate()
        Q.copy(P).addScaledVector(out,l).addScaledVector(up,.012+.05*rng()).addScaledVector(side,(rng()-.5)*.1)
        tuft(P.clone().addScaledVector(up,-.006),Q.clone(),.004+.005*rng(),u*span*.5,t*4,1.15)
      }
    }
    // Yongmareum: two plaits of straw meeting over the ridge, tied every foot.
    const a=new T.Vector3(-.222,1.004,0).applyMatrix4(matrix),b=new T.Vector3(.222,1.004,0).applyMatrix4(matrix)
    const length=a.distanceTo(b),steps=Math.max(6,Math.round(length/.085))
    out.copy(b).sub(a).normalize()
    side.set(out.z,0,-out.x).normalize()
    const first=position.length/3,ring=11
    for(let j=0;j<=steps;j++){
      const t=j/steps,end=Math.min(1,Math.min(t,1-t)*12)
      P.lerpVectors(a,b,t)
      for(let i=0;i<ring;i++){
        const v=i/(ring-1)*2-1,angle=v*1.45,flat=Math.abs(v)
        // The plait runs in chevrons, thick in the middle of each strand.
        const strand=.5+.5*Math.sin((j*.085/.17+flat*.9)*6.283)
        const r=(.17+.035*strand)*(.55+.45*end)
        Q.copy(P).addScaledVector(side,Math.sin(angle)*r*1.5)
        Q.y+=Math.cos(angle)*r*.8-.05-flat*.07
        const q=add(Q,side.x*Math.sin(angle)+out.x*(strand-.5)*.7,Math.cos(angle)+.15,side.z*Math.sin(angle)+out.z*(strand-.5)*.7,t*length+v*.25,5+flat*.3+t*length*.4,.62+.5*strand)
        if(i&&j) index.push(q-ring-1,q-1,q-ring,q-ring,q-1,q)
      }
    }
    for(const j of [0,steps]) for(let i=1;i<ring-1;i++) index.push(first+j*ring,first+j*ring+i,first+j*ring+i+1)
  }
  return shell({position,normal,roof,across,color,index})
}

function shell({position,normal,roof,across,color,index}){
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
