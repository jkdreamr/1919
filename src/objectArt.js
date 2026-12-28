import * as T from 'three'
import {clamp,distance,random} from './field.js'

// Carts, gates, fences, jars and lamps that give way during a mission.
// Everything here is read from the shared thing (see objects.js). Its state
// decides the pose, its scars decide the damage, and changedAt decides how
// far a fall has come. A restored checkpoint therefore shows the same wreck.
//
// Whatever can move on its own hangs on a joint. The pieces of all joints
// share one buffer per surface, so a cart with two wheels and its load is
// still two draw calls. Only a moving joint rewrites its vertices.

const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0)
const one=new T.Vector3(1,1,1)
const vector=(...v)=>new T.Vector3(...v)
const turned=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
const placed=(x=0,y=0,z=0,rx=0,ry=0,rz=0)=>new T.Matrix4().compose(vector(x,y,z),turned(rx,ry,rz),one)

// The wood scan runs along v. Lay it along the longest side, in metres.
function board(w,h,l,rng,rough=.012){
  const g=new T.BoxGeometry(w,h,l)
  const {position,normal,uv}=g.attributes
  const size=[w,h,l],long=size.indexOf(Math.max(w,h,l))
  const u=rng(),v=rng()
  // Move each corner once, so split boards stay closed.
  const nudge=Array.from({length:8},()=>[0,1,2].map(k=>(rng()-.5)*Math.min(rough,size[k]*.3)))
  for(let i=0;i<position.count;i++){
    const at=[position.getX(i),position.getY(i),position.getZ(i)]
    const corner=nudge[(at[0]>0)+2*(at[1]>0)+4*(at[2]>0)]
    const facing=[normal.getX(i),normal.getY(i),normal.getZ(i)].findIndex(Math.abs)
    const [a,b]=[0,1,2].filter(k=>k!==facing)
    const along=a===long?a:b,across=along===a?b:a
    uv.setXY(i,u+at[across]*.62,v+at[along]*.62)
    position.setXYZ(i,...at.map((value,k)=>value+corner[k]))
  }
  g.userData.grain=vector(long===0,long===1,long===2)
  return g
}
function pole(top,bottom,length,sides,rng){
  const g=new T.CylinderGeometry(top,bottom,length,sides,1)
  const {uv}=g.attributes,u=rng()
  for(let i=0;i<uv.count;i++) uv.setXY(i,u+uv.getX(i)*(top+bottom)*2,u+uv.getY(i)*length*.62)
  g.userData.grain=Y.clone()
  return g
}
// Straw sacks and cloth bundles slump at the base and pull in at the ends.
function sack(w,h,l,rng,detail=1){
  const g=new T.SphereGeometry(.5,detail?12:8,detail?7:5)
  const {position,uv}=g.attributes
  const round=v=>Math.sign(v)*(Math.abs(v)*2)**.56*.5
  const lean=(rng()-.5)*.09,u=rng()
  for(let i=0;i<position.count;i++){
    const x=round(position.getX(i)),y=round(position.getY(i)),z=round(position.getZ(i))
    const slump=1+.1*(.5-y)-.35*Math.abs(z)**3*4
    const crease=.014*Math.sin(x*17+z*11+u*9)
    position.setXYZ(i,x*w*slump+lean*y,(y+crease)*h*(1-.3*Math.abs(z)**3*4),z*l)
    uv.setXY(i,u+uv.getX(i)*(w+h)*1.4,uv.getY(i)*l*1.4)
  }
  g.computeVertexNormals()
  return g
}
// Dry stones are split blocks with worn edges. Each fills its slot, so the
// wall closes. Halfway between flat and smooth normals keeps them hard.
function boulder(w,h,l,rng,detail){
  const g=new T.BoxGeometry(1,1,1,detail?2:1,detail?2:1,2)
  const {position,normal,uv}=g.attributes
  const u=rng(),v=rng(),inset=detail?[0,0,.07,.17]:[0,0,.04,.08]
  const skew=[0,1,2].map(()=>(rng()-.5)*.3),chips=new Map()
  for(let i=0;i<position.count;i++){
    const p=[position.getX(i),position.getY(i),position.getZ(i)]
    const edge=p.filter(value=>Math.abs(value)>.49).length
    const key=p.join()
    if(!chips.has(key)) chips.set(key,1-inset[edge]*(.4+1.2*rng())+(edge===1?.07*(rng()-.5):0))
    const worn=chips.get(key)
    const at=[p[0]*w*worn*(1+skew[0]*p[1]),p[1]*h*worn*(1+skew[1]*p[0]),p[2]*l*Math.min(1.02,worn+.05)*(1+skew[2]*.3*p[1])]
    const facing=[normal.getX(i),normal.getY(i),normal.getZ(i)].findIndex(n=>Math.abs(n)>.5)
    const [a,b]=[0,1,2].filter(k=>k!==facing)
    position.setXYZ(i,...at)
    uv.setXY(i,u+at[a]*1.1,v+at[b]*1.1)
  }
  const flat=normal.clone()
  g.computeVertexNormals()
  smooth(g)
  for(let i=0;i<normal.count;i++){
    const n=vector().fromBufferAttribute(normal,i).multiplyScalar(.7).add(vector().fromBufferAttribute(flat,i)).normalize()
    normal.setXYZ(i,n.x,n.y,n.z)
  }
  return g
}
// Average normals over coincident corners. Box faces do not share them.
function smooth(g){
  const {position,normal}=g.attributes,sums=new Map()
  const key=i=>[position.getX(i),position.getY(i),position.getZ(i)].map(v=>v.toFixed(4)).join()
  for(let i=0;i<position.count;i++){
    const k=key(i),sum=sums.get(k)??vector()
    sums.set(k,sum.add(vector().fromBufferAttribute(normal,i)))
  }
  for(let i=0;i<position.count;i++){
    const n=sums.get(key(i)).clone().normalize()
    normal.setXYZ(i,n.x,n.y,n.z)
  }
  return g
}
function ring(inner,outer,width,sides){
  const half=width/2
  // Repeated corners keep the rim square instead of rounding it over.
  const g=new T.LatheGeometry([[inner,-half],[outer,-half],[outer,-half],[outer,half],[outer,half],[inner,half],[inner,half],[inner,-half]]
    .map(([x,y])=>new T.Vector2(x,y)),sides)
  const {uv}=g.attributes
  for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getY(i)*.4,uv.getX(i)*outer*3.9)
  g.userData.grain=X.clone()
  return g.rotateX(Math.PI/2)
}

// A round leaves torn, pale fibres around a dark hole, or a bright pock on
// stone. Built once per material and stamped into a spare slot of the buffer.
function pock(kind){
  const rng=random(77)
  const p=[],n=[],c=[],index=[]
  const [length,height,pale,dark]={
    wood:[.062,.023,[1.62,1.14,.67],[.055,.032,.02]],
    stone:[.036,.031,[1.5,1.47,1.4],[.5,.48,.45]],
    clay:[.052,.045,[.83,.57,.38],[.29,.18,.11]]
  }[kind]
  function star(a,b,z,color,points,rough){
    const centre=p.length/3
    p.push(0,0,z)
    n.push(0,0,1)
    c.push(...color)
    for(let i=0;i<points;i++){
      const angle=i/points*Math.PI*2,r=(i%2?1-rough:1)*(.8+.35*rng())
      p.push(Math.cos(angle)*a*r,Math.sin(angle)*b*r,z)
      n.push(0,0,1)
      const shade=.72+.4*rng()
      c.push(...color.map(value=>value*shade))
      index.push(centre,centre+1+i,centre+1+(i+1)%points)
    }
  }
  star(length,height,.002,pale,14,kind==='wood'?.55:.3)
  star(length*.23,height*.6,.0035,dark,7,.2)
  if(kind==='wood') for(const [x,y,lift] of [[.03,.009,.021],[-.028,-.007,.028],[.015,-.013,.014]]){
    // Splinters still attached at one end stand clear of the plank.
    const k=p.length/3
    p.push(x*.2,y-.003,.002, x*.2,y+.004,.002, x*1.9,y*1.4,lift)
    n.push(0,.5,.85, 0,.5,.85, 0,.5,.85)
    c.push(...pale,...pale,1.8,1.35,.86)
    index.push(k,k+1,k+2,k+2,k+1,k)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(Array(p.length/3*2).fill(.31),2))
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.setIndex(index)
  return g
}

class Rig {
  constructor(){
    this.layers={}
    this.joints=[]
    this.frame=this.joint()
  }
  // Pieces of a joint turn around its pivot.
  joint(x=0,y=0,z=0){
    const joint={
      pivot:vector(x,y,z),spots:[],moves:{},state:null,since:Infinity,settled:true,matrix:new T.Matrix4(),
      from:{at:vector(),turn:new T.Quaternion(),size:one.clone()},
      now:{at:vector(),turn:new T.Quaternion(),size:one.clone()}
    }
    this.joints.push(joint)
    return joint
  }
  add(joint,surface,geometry,matrix,color){
    const layer=this.layers[surface]??={position:[],normal:[],uv:[],color:[],index:[],pieces:[]}
    if(matrix) geometry.applyMatrix4(matrix)
    const {position,normal,uv,color:tint}=geometry.attributes
    const start=layer.position.length/3
    layer.position.push(...position.array)
    layer.normal.push(...normal.array)
    layer.uv.push(...uv.array)
    const base=new T.Color(color),{shade}=geometry.userData
    for(let i=0;i<position.count;i++){
      if(tint) layer.color.push(tint.getX(i),tint.getY(i),tint.getZ(i))
      else layer.color.push(...[base.r,base.g,base.b].map((value,k)=>value*(shade?.[i*3+k]??1)))
    }
    for(const i of geometry.index.array) layer.index.push(start+i)
    const grain=geometry.userData.grain?.clone()
    if(grain && matrix) grain.transformDirection(matrix)
    const piece={layer,joint,start,end:start+position.count,grain}
    layer.pieces.push(piece)
    joint.spots.push(piece)
    geometry.dispose()
    return piece
  }
  // Where the centre of a piece should come to rest, and how it lies there.
  land(joint,state,centre,rest,[rx=0,ry=0,rz=0]=[],how={}){
    const turn=turned(rx,ry,rz)
    const size=how.size?vector(...how.size):one.clone()
    const at=vector(...rest).sub(joint.pivot)
      .sub(vector(...centre).sub(joint.pivot).multiply(size).applyQuaternion(turn))
    joint.moves[state]={time:.6,delay:0,bounce:.03,...how,at,turn,size}
  }
  swing(joint,state,rx,ry,rz,how={}){
    joint.moves[state]={time:.6,delay:0,smooth:true,...how,at:how.at?vector(...how.at):vector(),turn:turned(rx,ry,rz),size:one}
  }
  build(materials,group,spare,mark){
    if(mark){
      const template=pock(mark)
      this.template=template.attributes
      this.marks=Array.from({length:spare},()=>{
        const piece=this.add(this.frame,mark,pock(mark))
        this.frame.spots.pop()
        piece.layer.pieces.pop()
        return piece
      })
      this.nextMark=0
    }
    this.meshes=[]
    for(const [name,layer] of Object.entries(this.layers)){
      const g=new T.BufferGeometry()
      layer.rest={position:new Float32Array(layer.position),normal:new Float32Array(layer.normal)}
      layer.attributes={
        position:new T.BufferAttribute(layer.rest.position.slice(),3),
        normal:new T.BufferAttribute(layer.rest.normal.slice(),3)
      }
      for(const piece of this.marks??[]){
        if(piece.layer===layer) layer.attributes.position.array.fill(0,piece.start*3,piece.end*3)
      }
      g.setAttribute('position',layer.attributes.position)
      g.setAttribute('normal',layer.attributes.normal)
      g.setAttribute('uv',new T.Float32BufferAttribute(layer.uv,2))
      g.setAttribute('color',new T.Float32BufferAttribute(layer.color,3))
      g.setIndex(layer.index)
      layer.position=layer.normal=layer.uv=layer.color=layer.index=null
      const mesh=new T.Mesh(g,materials(name))
      mesh.castShadow=name!=='paper'
      mesh.receiveShadow=true
      mesh.userData.layer=layer
      layer.mesh=mesh
      this.meshes.push(mesh)
      group.add(mesh)
    }
  }
  go(joint,state,since=Infinity){
    if(joint.state===state) return
    joint.state=state
    joint.since=since
    joint.settled=false
    for(const key of ['at','turn','size']) joint.from[key].copy(joint.now[key])
  }
  step(clock){
    for(const joint of this.joints){
      if(joint.settled) continue
      const {from,now}=joint
      const move=joint.moves[joint.state]??home
      const age=Number.isFinite(joint.since)?clock-joint.since-move.delay:Infinity
      // Going back to a save can put the clock before the fall.
      const k=age===Infinity||clock<joint.since?1:clamp(age/move.time,0,1)
      if(move.smooth){
        const ease=k*k*(3-2*k)
        now.at.lerpVectors(from.at,move.at,ease)
        now.turn.slerpQuaternions(from.turn,move.turn,ease)
        now.size.lerpVectors(from.size,move.size,ease)
      }else{
        // Slides out quickly, falls with gravity and lands once more.
        const ease=1-(1-k)**1.7
        now.at.lerpVectors(from.at,move.at,ease)
        now.at.y=T.MathUtils.lerp(from.at.y,move.at.y,k*k)+(move.hop??0)*4*k*(1-k)
        const after=clamp((age-move.time)/.24,0,1)
        if(k===1 && age!==Infinity) now.at.y+=move.bounce*Math.sin(Math.PI*after)*(1-after)
        now.turn.slerpQuaternions(from.turn,move.turn,ease)
        now.size.lerpVectors(from.size,move.size,k)
      }
      joint.settled=k===1 && (move.smooth || !(age<move.time+.24))
      const turn=now.turn
      joint.matrix.compose(joint.pivot.clone().add(now.at),turn,now.size)
        .multiply(new T.Matrix4().makeTranslation(-joint.pivot.x,-joint.pivot.y,-joint.pivot.z))
      for(const piece of joint.spots) this.write(piece)
    }
  }
  write({layer,joint,start,end}){
    const e=joint.matrix.elements
    const {position,normal}=layer.rest
    const p=layer.attributes.position,n=layer.attributes.normal
    for(let i=start*3;i<end*3;i+=3){
      const x=position[i],y=position[i+1],z=position[i+2]
      p.array[i]=e[0]*x+e[4]*y+e[8]*z+e[12]
      p.array[i+1]=e[1]*x+e[5]*y+e[9]*z+e[13]
      p.array[i+2]=e[2]*x+e[6]*y+e[10]*z+e[14]
      const a=normal[i],b=normal[i+1],c=normal[i+2]
      const u=e[0]*a+e[4]*b+e[8]*c,v=e[1]*a+e[5]*b+e[9]*c,w=e[2]*a+e[6]*b+e[10]*c
      const scale=1/(Math.hypot(u,v,w)||1)
      n.array[i]=u*scale
      n.array[i+1]=v*scale
      n.array[i+2]=w*scale
    }
    p.needsUpdate=n.needsUpdate=true
  }
  // Find the board that was hit and leave the mark on that joint, so the
  // hole travels with the wheel or leaf when it falls.
  mark(origin,direction,rng){
    if(!this.marks) return false
    const cast=new T.Raycaster(origin,direction.normalize(),0,2.6)
    const surface=this.marks[0].layer
    const hit=cast.intersectObject(surface.mesh,false)[0]
    if(!hit) return false
    const piece=surface.pieces.find(({start,end})=>hit.face.a>=start && hit.face.a<end)
    if(!piece) return false
    const slot=this.marks[this.nextMark++%this.marks.length]
    const old=slot.joint.spots.indexOf(slot)
    if(old>=0) slot.joint.spots.splice(old,1)
    slot.joint=piece.joint
    piece.joint.spots.push(slot)
    const local=surface.mesh.worldToLocal(hit.point.clone())
    const undo=piece.joint.matrix.clone().invert()
    const normal=hit.face.normal.clone().transformDirection(undo)
    if(direction.dot(hit.face.normal.clone().transformDirection(surface.mesh.matrixWorld))>0) normal.negate()
    const grain=(piece.grain??Y).clone().addScaledVector(normal,-normal.dot(piece.grain??Y))
    if(grain.lengthSq()<.01) grain.copy(Math.abs(normal.x)<.8?X:Y).addScaledVector(normal,-normal.dot(Math.abs(normal.x)<.8?X:Y))
    grain.normalize()
    const across=vector().crossVectors(normal,grain)
    const size=.85+.6*rng(),flip=rng()<.5?-1:1
    const pose=new T.Matrix4().makeBasis(grain.multiplyScalar(size*flip),across.multiplyScalar(size*flip),normal)
    pose.setPosition(local.applyMatrix4(undo))
    const v=vector()
    for(let i=0;i<this.template.position.count;i++){
      v.fromBufferAttribute(this.template.position,i).applyMatrix4(pose).toArray(surface.rest.position,(slot.start+i)*3)
      v.fromBufferAttribute(this.template.normal,i).transformDirection(pose).toArray(surface.rest.normal,(slot.start+i)*3)
    }
    this.write(slot)
    return true
  }
  clearMarks(){
    for(const slot of this.marks??[]){
      const i=slot.joint.spots.indexOf(slot)
      if(i>=0) slot.joint.spots.splice(i,1)
      const {position}=slot.layer.attributes
      position.array.fill(0,slot.start*3,slot.end*3)
      position.needsUpdate=true
    }
    this.nextMark=0
  }
}
const home={at:vector(),turn:new T.Quaternion(),size:one,time:.6,delay:0,smooth:true}

const straw=[0xc9ab6c,0xb99a5b,0xd6bb82,0xa98c52]
const cloth=[0x8f5b45,0xb9ac90,0x6f7f86,0xc9b48c]
const plank=[0x8a6242,0x79543a,0x9a7350,0x6c4a34]
const iron=0x2b2826

const builders={
  // An ox cart that has pitched forward on its shafts. The tail stands at
  // chest height, the load has slid to the nose and spilled under the bed.
  cart(rig,thing,{rng,detail}){
    const L=thing.w>=thing.l?thing.w:thing.l,A=Math.min(thing.w,thing.l)
    const R=.56,axle=.1,pitch=.29
    const bed=rig.joint(axle,R,0)
    const inBed=(x,y,z,...turn)=>placed(axle,R,0,0,0,pitch).multiply(placed(x-axle,y,z,...turn))
    const wide=A-.28
    // Two long poles run under the bed and out to the yoke on the ground.
    for(const z of [-1,1]){
      rig.add(bed,'wood',board(L+.33,.085,.08,rng),inBed(-.14,.05,z*wide*.32),plank[1])
      for(const y of [.18,.3]) rig.add(bed,'wood',board(L-.16,.055,.035,rng),inBed(.02,y,z*(wide/2-.02),0,0,.006*z),plank[(y>.2)+1])
      for(let i=0;i<7;i++) rig.add(bed,'wood',board(.045,.3,.045,rng),inBed(-L/2+.16+i*(L-.34)/6,.19,z*(wide/2-.05),0,0,(rng()-.5)*.09),plank[3])
    }
    for(let i=0;i<4;i++) rig.add(bed,'wood',board(.07,.05,wide,rng),inBed(-L*.38+i*L*.26,.075,0),plank[3])
    const boards=6
    for(let i=0;i<boards;i++) rig.add(bed,'wood',board(L-.1,.032,wide/boards-.008,rng),inBed((rng()-.5)*.06,.115,(i+.5)*wide/boards-wide/2),plank[i%3])
    rig.add(bed,'wood',board(.04,.2,wide,rng),inBed(L/2-.09,.2,0),plank[2])
    rig.add(bed,'wood',board(.11,.07,wide+.16,rng),inBed(-L/2-.24,.08,0),plank[0])
    rig.add(bed,'wood',pole(.05,.05,A-.12,7,rng),placed(axle,R,0,Math.PI/2),plank[3])

    const wheels=[-1,1].map(side=>{
      const z=side*(A/2-.055)
      const wheel=rig.joint(axle,R,z)
      const at=(...m)=>placed(axle,R,z).multiply(placed(...m))
      rig.add(wheel,'wood',ring(R-.1,R-.012,.075,detail?22:14),at(),plank[1])
      rig.add(wheel,'wood',ring(R-.016,R,.06,detail?22:14),at(),iron)
      rig.add(wheel,'wood',pole(.085,.105,.2,9,rng),at(0,0,0,Math.PI/2),plank[3])
      rig.add(wheel,'wood',pole(.05,.05,.23,7,rng),at(0,0,0,Math.PI/2),iron)
      const spokes=detail?12:8
      for(let i=0;i<spokes;i++){
        const angle=i/spokes*Math.PI*2+.1
        rig.add(wheel,'wood',board(.042,R-.17,.05,rng),at(Math.sin(angle)*(R-.1+.085)/2,Math.cos(angle)*(R-.1+.085)/2,0,0,0,-angle),plank[2])
      }
      return wheel
    })
    // Every sack across the bed is a straw bag. The floor rises to the tail.
    const floor=x=>R+.13+(x-axle)*Math.tan(pitch)
    const lying=(joint,x,y,z,color,[w,h,l]=[.56,.27,A-.33],turn=[])=>
      rig.add(joint,'cloth',sack(w,h,l,rng,detail),placed(x,y,z,...turn),color)
    const load=rig.joint(0,0,0),under=rig.joint(L*.33,0,0)
    lying(load,-L*.4,floor(-L*.4)+.13,0,straw[0],undefined,[0,.05,.22])
    lying(load,-L*.4+.02,floor(-L*.4)+.37,.02,straw[1],undefined,[0,-.06,.12])
    lying(load,-L*.18,floor(-L*.18)+.13,0,straw[2],undefined,[0,.03,.27])
    lying(load,axle,floor(axle)+.13,.01,straw[3],undefined,[0,-.05,.27])
    lying(load,L*.28,floor(L*.28)+.12,0,straw[1],[.55,.24,A-.36],[0,.07,.27])
    lying(under,L*.4,.14,-.02,straw[1],[.6,.28,A-.24],[0,.06,0])
    lying(under,L*.17,.14,.03,straw[2],[.56,.28,A-.2],[0,-.09,0])
    lying(under,L*.38,.4,.02,straw[0],[.58,.27,A-.3],[0,-.05,.04])
    lying(under,L*.41,.65,-.03,straw[3],[.44,.25,A-.36],[0,.11,.05])
    lying(under,-L*.12,.13,0,straw[0],[.5,.25,A-.26],[0,.05,0])

    const top=[
      [-L*.4,floor(-L*.4)+.61,0,straw[2],undefined,[0,.08,.05],[-L*.5-.42,.14,.22],[.2,.5,.1]],
      [-L*.18,floor(-L*.18)+.39,.02,straw[0],undefined,[0,-.07,.14],[-.55,.14,A/2+.36],[.1,1.45,.06]],
      [axle*.6,floor(axle)+.36,-.03,cloth[1],[.52,.27,.62],[0,.3,.1],[.95,.14,-A/2-.33],[.4,1.2,.1]],
      [L*.27,floor(L*.27)+.3,.12,cloth[0],[.38,.25,.42],[0,.8,.1],[L*.5+.35,.13,.3],[.6,.9,1.3]]
    ]
    const spilled=top.map(([x,high,z,color,size,turn,rest,spun],i)=>{
      const y=Math.min(high,(thing.h??1.24)-.12),joint=rig.joint(x,y,z)
      lying(joint,x,y,z,color,size,turn)
      return [joint,[x,y,z],rest,spun,{time:.42+.07*i,delay:.12+.06*i,hop:.1,bounce:.02}]
    })
    // The struck wheel drops flat beside the cart. The other one buckles
    // under the bed, whose floor ends up below the height of a kneeling man.
    function fall(near){
      for(const [joint,from,[x,y,z],turn,how] of spilled) rig.land(joint,'broken',from,[x,y,z*near],turn,how)
      const [first,second]=near>0?[wheels[1],wheels[0]]:wheels
      const hub=side=>[axle,R,side*(A/2-.055)]
      rig.land(first,'broken',hub(near),[axle+.24,.07,near*(A/2+.6)],[near*Math.PI/2*.985,.7,0],{time:.72,delay:.05,hop:.12,bounce:.045})
      rig.land(second,'broken',hub(-near),[axle-.05,.27,-near*(A/2+.02)],[-near*1.08,0,.4],{time:.44})
      rig.land(bed,'broken',[axle,R,0],[axle,.25,0],[-near*.13,0,-.21],{time:.4,bounce:.05})
      rig.land(load,'broken',[0,0,0],[0,-.1,0],[-near*.09,0,-.13],{time:.4,bounce:.04,size:[1,.88,1]})
      rig.land(under,'broken',[L*.33,0,0],[L*.33,0,0],[],{time:.36,bounce:0,size:[1.12,.44,1.06]})
    }
    fall(1)
    return {surface:'wood',marks:16,fall}
  },

  gate(rig,thing,{rng,sign}){
    const L=Math.max(thing.w,thing.l),h=1.92,thick=Math.min(thing.w,thing.l)
    const bar=sign.bar,hinge=sign.hinge,out=(thing.swing??1)*-bar
    const post=.17,opening=L-2*post
    for(const side of [-1,1]){
      const x=side*(L/2-post/2)
      rig.add(rig.frame,'wood',board(post,h+.05,Math.max(.17,thick),rng),placed(x,h/2+.025,0,0,0,side*.006),plank[1])
      rig.add(rig.frame,'stone',boulder(.3,.16,.32,rng,0),placed(x,.05,0),0x8c8880)
      // A notched block on each post carries the bar.
      const z=bar*(thick/2+.045)
      rig.add(rig.frame,'wood',board(.09,.28,.05,rng),placed(x-side*.02,1.02,z+bar*.07),plank[3])
      rig.add(rig.frame,'wood',board(.09,.07,.12,rng),placed(x-side*.02,.915,z),plank[3])
    }
    rig.add(rig.frame,'wood',board(L+.18,.12,thick+.05,rng),placed(0,h+.04,0),plank[0])
    for(const side of [-1,1]) rig.add(rig.frame,'wood',board(L+.34,.03,.2,rng),placed(0,h+.13,side*.085,side*.33),plank[3])
    // All planks share the hinge, so the whole leaf swings as one until
    // it is broken and the loose ones fall their own way.
    const pin=[hinge*(opening/2+.01),0,0]
    const leaf=rig.joint(...pin)
    const n=Math.max(4,Math.round(opening/.21)),width=opening/n
    const loose=[Math.floor(n*.3),Math.floor(n*.55),n-2]
    const parts=[leaf]
    const swing=hinge*out*1.66
    for(let i=0;i<n;i++){
      const x=-hinge*opening/2+hinge*(i+.5)*width
      const from=.07+rng()*.02,to=h-.05-rng()*.02
      const color=plank[(i*2+i%3)%3]
      if(!loose.includes(i)){
        rig.add(leaf,'wood',board(width-.009,to-from,.036,rng,.007),placed(x,(from+to)/2,0),color)
        continue
      }
      // Snap across a random height, leaving ragged ends on both halves.
      const cut=.62+rng()*.6
      for(const [low,high,upper] of [[from,cut,false],[cut,to,true]]){
        const joint=rig.joint(...pin)
        parts.push(joint)
        rig.add(joint,'wood',torn(width-.009,high-low,.036,rng,upper),placed(x,(low+high)/2,0),color)
        const side=rng()<.5?-1:1
        if(upper) rig.land(joint,'broken',[x,(low+high)/2,0],[x+side*.16,.05+.02*i%3,out*(.45+rng()*.7)],[Math.PI/2*side,rng()*2.6,0],{time:.5,delay:rng()*.08,hop:.2})
        else rig.swing(joint,'broken',.05*out,hinge*out*.75,hinge*.035,{time:.42,at:[0,-.03,0]})
      }
    }
    for(const y of [.36,1.08,1.67]){
      rig.add(leaf,'wood',board(opening-.05,.1,.045,rng),placed(0,y,bar*.04),plank[3])
      rig.add(leaf,'wood',board(.34,.045,.012,rng,.002),placed(hinge*(opening/2-.18),y,-bar*.026),iron)
    }
    rig.add(leaf,'wood',new T.TorusGeometry(.055,.009,5,14),placed(-hinge*(opening/2-.16),1.12,-bar*.034),iron)
    rig.add(leaf,'wood',pole(.014,.014,.04,6,rng),placed(-hinge*(opening/2-.16),1.175,-bar*.03,Math.PI/2),iron)
    for(const part of parts){
      rig.swing(part,'open',0,swing,0,{time:.6})
      if(!part.moves.broken) rig.swing(part,'broken',.05*out,hinge*out*.75,hinge*.035,{time:.42,at:[0,-.03,0]})
    }
    // The bar lifts out of its blocks and lies along the foot of the post.
    const z=bar*(thick/2+.045)
    for(const side of [-1,1]){
      const half=rig.joint(0,1,z)
      const x=side*(L/2-.02)/2
      rig.add(half,'wood',torn(L/2-.02,.085,.075,rng,side>0,true),placed(x,.995,z),plank[2])
      for(const state of ['open','closed']) rig.land(half,state,[0,.995,z],[-hinge*.18,.05,bar*(thick/2+.42)],[0,.13,0],{time:.42,hop:.14})
      rig.land(half,'broken',[x,.995,z],[x*1.12,.05,-bar*(.3+.25*side)],[.4*side,.5*side,0],{time:.45,hop:.2})
    }
    return {surface:'wood',marks:9}
  },

  // Split stakes tied to two rails. The stub and the upper half of a panel
  // are separate, and their pale torn ends meet inside the whole stake.
  fence(rig,thing,{rng}){
    const L=Math.max(thing.w,thing.l),h=thing.h??1.3,n=thing.parts.length,size=L/n
    const parts=[]
    for(let i=0;i<n;i++){
      const middle=(i+.5)*size-L/2
      const cut=h*(.27+.16*rng())
      const lower=rig.joint(middle,0,0),upper=rig.joint(middle,cut,0)
      const stakes=Math.max(3,Math.round(size/.105)),width=size/stakes
      for(let j=0;j<stakes;j++){
        const x=middle+(j+.5)*width-size/2
        const top=h-.02-rng()*.1,at=cut+(rng()-.5)*.13,z=(j%2-.5)*.026
        const lean=(rng()-.5)*.035,color=plank[Math.floor(rng()*4)]
        rig.add(lower,'wood',torn(width*1.06,at,.026,rng,false),placed(x,at/2-.01,z,0,0,lean),color)
        rig.add(upper,'wood',torn(width*1.06,top-at,.026,rng,true),placed(x-lean*top/2,(at+top)/2,z,0,0,lean),color)
      }
      rig.add(lower,'wood',pole(.024,.026,size+.01,6,rng),placed(middle,h*.2,.048,0,0,Math.PI/2),plank[3])
      rig.add(upper,'wood',pole(.022,.025,size+.01,6,rng),placed(middle,h*.74,.048,0,0,Math.PI/2),plank[3])
      // Straw rope binds every panel to its rail.
      rig.add(upper,'wood',pole(.036,.036,.05,6,rng),placed(middle,h*.74,.042,0,0,Math.PI/2),straw[1])
      const way=rng()<.5?-1:1
      rig.swing(upper,'cracked',.075*way,0,(rng()-.5)*.09,{time:.12,at:[0,-.02,0]})
      const rest=(h-cut)/2
      rig.land(upper,'broken',[middle,(cut+h)/2,0],[middle+(rng()-.5)*.24,.05,way*(rest+.1+rng()*.16)],[way*(Math.PI/2-.04),(rng()-.5)*.7,0],{time:.56,bounce:.05})
      rig.swing(lower,'broken',-way*.09*rng(),0,(rng()-.5)*.08,{time:.2})
      parts.push([lower,upper])
    }
    return {surface:'wood',marks:Math.min(14,2*n),parts}
  },

  wall(rig,thing,context){
    const L=Math.max(thing.w,thing.l),A=Math.min(thing.w,thing.l),h=thing.h??1.05
    return thing.look==='yard'?yardWall(rig,L,A,h,context):dryStone(rig,L,A,h,context)
  },

  // Poles lashed together under a scrap of awning, with baskets on three
  // shelves. It goes over in one piece and sheds what it carried.
  stand(rig,thing,{rng}){
    const L=thing.l,A=thing.w,dir=thing.dir??1,h=2.05
    const frame=rig.joint(0,0,dir*A/2)
    const post=(x,z,tall)=>rig.add(frame,'wood',pole(.028,.036,tall,6,rng),placed(x,tall/2,z),plank[1])
    for(const x of [-L/2+.05,L/2-.05]){post(x,-A/2+.05,h);post(x,A/2-.05,h-.2)}
    for(const y of [.42,.95,1.45]){
      for(let i=0;i<3;i++) rig.add(frame,'wood',board(L,.028,A/3-.02,rng),placed(0,y,(i-1)*A/3),plank[i])
      rig.add(frame,'wood',board(L+.12,.05,.05,rng),placed(0,y-.03,dir*(A/2-.05)),plank[3])
    }
    const awning=thing.cloth??0x9c4a3a
    for(let i=0;i<5;i++) rig.add(frame,'cloth',board(L/5+.05,.018,A+.42,rng,.004),placed((i-2)*L/5,h+.02-.02*Math.abs(i-2),dir*.12,dir*.17),i%2?awning:0xd9c8a4)
    rig.swing(frame,'down',dir*Math.PI/2*.93,0,0,{time:.62,at:[0,.1,0],hop:.02})
    for(let i=0;i<13;i++){
      const shelf=[.42,.95,1.45][i%3],x=(i/12-.5)*(L-.3),z=(rng()-.5)*(A-.35),y=shelf+.13
      const thingy=rig.joint(x,y,z),round=i%4!==1
      if(round) rig.add(thingy,'cloth',pole(.16+.04*rng(),.11,.19,9,rng),placed(x,y,z),[0xb79559,0xa98147,0x8f4839][i%3])
      else rig.add(thingy,'cloth',sack(.36,.24,.3,rng,0),placed(x,y,z),straw[i%4])
      const far=.5+(y/h)*2.1+rng()*.9
      rig.land(thingy,'down',[x,y,z],[x+(rng()-.5)*1.5,.12,dir*(A/2+far)],[rng()*2.8,rng()*3,rng()*2],{time:.5+rng()*.35,delay:.12+rng()*.2,hop:.25,bounce:.05})
    }
    return {surface:'wood',marks:4}
  },

  // Onggi. The whole jar is already cut into the shards it breaks into.
  jar(rig,thing,{rng,detail}){
    const h=thing.h??.82,r=Math.min(thing.w,thing.l)/2
    const profile=[[.58,0],[.66,.04],[.92,.32],[1,.56],[.86,.81],[.64,.88]].map(([x,y])=>[x*r,y*h])
    const colors=[0x7b5138,0x5c3828,0x6d432f],color=colors[Math.floor(rng()*3)]
    const around=5,steps=detail?3:2
    for(let band=0;band<3;band++) for(let k=0;k<around;k++){
      const from=(k+(band%2)*.5+(rng()-.5)*.2*(band>0))/around*Math.PI*2
      const size=Math.PI*2/around
      const [low,high]=[[0,2],[2,4],[4,5]][band]
      const shape=[]
      for(let i=low;i<high;i++) for(let s=0;s<3;s++){
        const [a,b]=[profile[i],profile[i+1]]
        shape.push(new T.Vector2(T.MathUtils.lerp(a[0],b[0],s/3),T.MathUtils.lerp(a[1],b[1],s/3)))
      }
      shape.push(new T.Vector2(...profile[high]))
      const middle=from+size/2,at=shape[Math.floor(shape.length/2)]
      const centre=[Math.sin(middle)*at.x,at.y,Math.cos(middle)*at.x]
      const shard=rig.joint(...centre)
      // A little overlap hides the seams until it bursts.
      const g=new T.LatheGeometry(shape,steps,from-.012,size+.024)
      rig.add(shard,'ware',g,null,color)
      if(band===0){
        // Part of the foot stays standing where the jar stood.
        const stays=k<3
        rig.land(shard,'broken',centre,stays?[centre[0]*1.06,centre[1]-.015,centre[2]*1.06]:[centre[0]*2.1,.05,centre[2]*2.1],
          stays?[0,.05,.06*(k-1)]:[Math.cos(middle)*1.45,0,-Math.sin(middle)*1.45],{time:stays?.1:.34,bounce:.01})
        continue
      }
      const reach=r*(1.5+rng()*1.7)
      const flat=1.2+rng()*.7
      rig.land(shard,'broken',centre,[Math.sin(middle)*reach,.035,Math.cos(middle)*reach],
        [Math.cos(middle)*flat,rng()*1.6,-Math.sin(middle)*flat],{time:.36+rng()*.2,hop:.09+rng()*.16,bounce:.04})
    }
    const lid=rig.joint(0,h*.92,0)
    const cap=new T.LatheGeometry([[.78,0],[.8,.03],[.5,.07],[.2,.085],[.18,.11],[0,.115]].map(([x,y])=>new T.Vector2(x*r,y*h*1.05)),detail?14:9)
    rig.add(lid,'ware',cap,placed(0,h*.88,0),0x74503d)
    rig.land(lid,'broken',[0,h*.92,0],[r*1.35,.05,-r*.9],[2.86,.3,0],{time:.55,hop:.2,bounce:.05})
    // Dark soy spreads out from under the shards.
    const spill=rig.joint(0,.012,0)
    const pool=new T.CircleGeometry(r*2.1,13)
    for(let i=1;i<pool.attributes.position.count;i++){
      const scale=.62+.38*Math.sin(i*2.7)**2
      pool.attributes.position.setXY(i,pool.attributes.position.getX(i)*scale,pool.attributes.position.getY(i)*scale)
    }
    rig.add(spill,'ware',pool,placed(0,.012,0,-Math.PI/2),0x1c0f0a)
    rig.land(spill,'whole',[0,.012,0],[0,.012,0],[],{size:[.001,1,.001]})
    rig.land(spill,'broken',[0,.012,0],[0,.014,0],[],{time:1.3,bounce:0})
    return {}
  },

  // A paper lamp on a post. The post is too thin to stop anything.
  lantern(rig,thing,{rng}){
    const y=thing.y??1.7,s=Math.min(thing.w??.3,thing.l??.3),tall=.42,floor=y-tall/2
    if(thing.post!==false){
      rig.add(rig.frame,'wood',board(.075,floor-.03,.075,rng),placed(0,(floor-.03)/2,0,0,.2,.01),plank[1])
      for(const turn of [0,Math.PI/2]) rig.add(rig.frame,'wood',board(.44,.06,.07,rng),placed(0,.04,0,0,turn+.2),plank[3])
      rig.add(rig.frame,'wood',board(.24,.03,.24,rng),placed(0,floor-.025,0,0,.2),plank[3])
    }
    const box=rig.joint(0,floor,0),half=s/2-.02
    for(const x of [-1,1]) for(const z of [-1,1]) rig.add(box,'wood',board(.022,tall,.022,rng,.002),placed(x*half,y,z*half),plank[3])
    for(const at of [floor+.012,y,floor+tall-.012]) for(const side of [-1,1]){
      rig.add(box,'wood',board(2*half,.018,.016,rng,.001),placed(0,at,side*half),plank[3])
      rig.add(box,'wood',board(.016,.018,2*half,rng,.001),placed(side*half,at,0),plank[3])
    }
    const roof=rig.joint(0,floor+tall,0)
    const cap=new T.ConeGeometry(s*.86,.13,4,1)
    rig.add(roof,'wood',cap,placed(0,floor+tall+.065,0,0,Math.PI/4),plank[3])
    rig.land(roof,'broken',[0,floor+tall+.065,0],[.34,.07,.2],[.3,.8,2.9],{time:.55,hop:.1})
    rig.swing(box,'broken',.16,.35,-.2,{time:.22,at:[.02,0,0]})
    // Lit panes are their own surface. Torn grey paper takes their place.
    const pane=(joint,surface,k,w,h,color,lift=0)=>rig.add(joint,surface,new T.PlaneGeometry(w,h),
      placed(0,y+lift,0,0,k*Math.PI/2).multiply(placed(0,0,half-.004)),color)
    const lit=rig.joint(0,y,0),dead=rig.joint(0,floor,0)
    for(let k=0;k<4;k++){
      pane(lit,'paper',k,2*half,tall-.02,0xffffff)
      pane(dead,'cloth',k,2*half*(k%2?.96:.5),(tall-.03)*(k%2?.4:.85),0x8d8064,k%2?-.11:0)
    }
    rig.land(lit,'broken',[0,y,0],[0,y,0],[],{time:.01,bounce:0,size:[.001,.001,.001]})
    rig.land(dead,'whole',[0,floor,0],[0,floor,0],[],{size:[.001,.001,.001]})
    rig.swing(dead,'broken',.16,.35,-.2,{time:.22,at:[.02,0,0]})
    return {lamp:y}
  },

  // Logs between stakes with a row of crates on top.
  barricade(rig,thing,{rng,detail}){
    if(thing.look==='rafters') return rafters(rig,thing,rng)
    if(thing.look==='boards') return boards(rig,thing,rng)
    if(thing.look==='rice') return rice(rig,thing,rng,detail)
    const L=Math.max(thing.w,thing.l),A=Math.min(thing.w,thing.l),h=thing.h??1.55
    const r=Math.min(.14,A/4.2)
    const base=Math.min(3,Math.floor(h*.55/(2*r)))
    for(let tier=0;tier<base;tier++) for(const side of [-1,1]){
      const y=r+tier*r*1.9,z=side*(A/2-r)
      const log=rig.joint(0,y,z)
      const color=[0x7d6350,0x6b5241,0x8a7058][Math.floor(rng()*3)]
      const length=L-.02-rng()*.12
      rig.add(log,'wood',pole(r*.94,r*1.04,length,detail?9:7,rng),placed((rng()-.5)*.05,y,z,0,0,Math.PI/2*(rng()<.5?-1:1)),color)
      const far=side*(A/2+.12+tier*(2*r+.09)+rng()*.1)
      rig.land(log,'broken',[0,y,z],[(rng()-.5)*.4,r*.97,far],[side*(1.4+tier),(rng()-.5)*.24,0],{time:.42+tier*.13,delay:.03*tier,hop:.05,bounce:.035})
    }
    for(const x of [-.36,.36]) for(const side of [-1,1]){
      const stake=rig.joint(x*L,0,side*(A/2+.02))
      const tall=h*.72
      rig.add(stake,'wood',pole(.035,.05,tall,6,rng),placed(x*L,tall/2,side*(A/2+.02),side*-.06),plank[1])
      rig.land(stake,'broken',[x*L,tall/2,side*(A/2+.02)],[x*L*1.1,.06,side*(A/2+tall*.52)],[side*1.52,x*.9,0],{time:.5})
    }
    // Crates come apart along their joints, one panel at a time.
    const floor=base*r*1.9+.02,high=h-floor-.02,count=Math.max(1,Math.round(L/.86)),wide=L/count
    const deep=Math.min(A-.04,.74)
    for(let i=0;i<count;i++){
      const x=(i+.5)*wide-L/2,w=wide-.05,tall=high*(i%3===1?.84:1),yaw=(rng()-.5)*.1
      const slats=3
      for(const [dx,dz,turn,size] of [[0,1,0,w],[0,-1,0,w],[1,0,1,deep],[-1,0,1,deep]]){
        const centre=[x+dx*(w/2-.015),floor+tall/2,dz*(deep/2-.015)]
        const panel=rig.joint(...centre)
        const at=(px,py,pz,...t)=>placed(centre[0],centre[1],centre[2],0,yaw+turn*Math.PI/2).multiply(placed(px,py,pz,...t))
        for(let k=0;k<slats;k++) rig.add(panel,'wood',board(size,tall/slats-.008,.022,rng,.006),at(0,(k+.5)*tall/slats-tall/2,0),[0xaf8152,0x977044,0x8d6a43][(k+i)%3])
        const face=dz||dx
        for(const px of [-1,1]) rig.add(panel,'wood',board(.06,tall,.02,rng,.004),at(px*(size/2-.03),0,face*.02),0x624633)
        const spread=.35+rng()*.75
        rig.land(panel,'broken',centre,[x+dx*spread*.7+(rng()-.5)*.3,.045+.03*(i%2)+rng()*.05,(dz||(rng()<.5?-1:1)*.4)*spread*1.35],
          turn?[.03,rng()*2.4,dx*(Math.PI/2-.06)]:[dz*(Math.PI/2-.06),rng()*2.4,.03],{time:.42+rng()*.16,delay:.05+rng()*.08,hop:.13})
      }
      const lid=rig.joint(x,floor+tall,0)
      rig.add(lid,'wood',board(w,.025,deep,rng,.006),placed(x,floor+tall-.012,0,0,yaw),0x9b7549)
      rig.land(lid,'broken',[x,floor+tall-.012,0],[x+(rng()-.5)*.5,.1+rng()*.06,(rng()-.5)*.7],[.07,rng()*1.4,.09],{time:.46,delay:.06,hop:.12})
      if(i%3===1){
        const bag=rig.joint(x,h-.1,0)
        rig.add(bag,'cloth',sack(w*.86,high-tall+.05,deep*.8,rng,detail),placed(x,floor+tall+(high-tall)/2,0,0,.2),straw[i%4])
        rig.land(bag,'broken',[x,floor+tall+(high-tall)/2,0],[x+.2,.1,(A/2+.42)*(i%2?1:-1)],[0,.7,0],{time:.6,delay:.05,hop:.08})
      }
    }
    return {surface:'wood',marks:6}
  },
  // A field desk: two planks on trestles, with a crate for a drawer.
  table(rig,thing,{rng}){
    const L=Math.max(thing.w,thing.l),A=Math.min(thing.w,thing.l),h=thing.h??.76
    const joint=rig.joint(0,0,0)
    const add=(...piece)=>rig.add(joint,'wood',...piece)
    const count=Math.max(2,Math.round(A/.24)),wide=A/count
    for(let i=0;i<count;i++) add(board(L,.032,wide-.006,rng,.006),placed(0,h-.016,(i+.5)*wide-A/2),plank[i%plank.length])
    for(const x of [-1,1]){
      const foot=x*(L/2-.17)
      add(board(.06,.06,A-.08,rng,.006),placed(foot,h-.062,0),0x6b5241)
      for(const z of [-1,1]) add(board(.05,h-.07,.05,rng,.006),placed(foot,(h-.07)/2,z*(A/2-.1),z*-.09,0,x*.05),0x6b5241)
      add(board(.035,.045,A-.2,rng,.006),placed(foot,.2,0),0x624633)
    }
    add(board(L-.34,.045,.03,rng,.006),placed(0,.24,0),0x624633)
    add(board(.4,.2,A*.62,rng,.01),placed(L*.18,h-.14,0),0x8d6a43)
    return {surface:'wood',marks:4}
  }
}
// What a burning roof lets go of. Nothing at all until then, and when it has
// burnt through as well it lies flat enough to crawl over.
function rafters(rig,thing,rng){
  const L=Math.max(thing.w,thing.l),A=Math.min(thing.w,thing.l),h=thing.h??1
  const char=[0x37302c,0x2a2523,0x4a3b30,0x40342c],count=Math.max(4,Math.round(L*2.6))
  const drop=(surface,geometry,at,turn,color,delay)=>{
    const joint=rig.joint(...at)
    rig.add(joint,surface,geometry,placed(...at,...turn),color)
    rig.land(joint,'broken',at,[at[0],at[1]+1.5,at[2]],[.3,0,.2],{size:[.001,.001,.001]})
    rig.land(joint,'whole',at,at,[],{time:.42,delay,bounce:.05})
    rig.land(joint,'burnt',at,[at[0]*1.08,.05+at[1]*.12,at[2]*1.5],[0,(rng()-.5)*.5,-turn[2]*.95],{time:.5,delay,hop:.03})
  }
  // Every one of them has an end on the ground and leans on the others.
  for(let i=0;i<count;i++){
    const thick=.12+.07*rng(),top=(h-thick)*(.45+.55*((i*3)%count)/(count-1)),side=i%2?1:-1,run=L*(.82+.16*rng())
    drop('wood',board(Math.hypot(run,top),thick*.9,thick,rng,.03),[side*(L-run)/2,thick/2+top/2,((i+.5)/count-.5)*(A+.1)],[0,(rng()-.5)*.22,side*Math.atan2(top,run)],char[i%4],.05*i)
  }
  const heaps=Math.ceil(L/.8)
  for(let i=0;i<heaps;i++) drop('cloth',sack(L/heaps*1.35,Math.min(.42,h*.42),A+.35+.3*rng(),rng),[((i+.5)/heaps-.5)*L*.9,Math.min(.17,h*.16),(rng()-.5)*.2],[0,rng()*.5,.2*(rng()-.5)],i%2?0x4b4130:0x5c4f38,.12+.05*i)
  return {surface:'wood',marks:4}
}
// Planks nailed over a window from outside.
// Straw rice sacks, two high, the way they came off a cart.
function rice(rig,thing,rng,detail){
  const {w,l,h}=thing,count=Math.round(w/.66),joint=rig.joint(0,0,0)
  for(const row of [0,1]) for(let i=0;i<count-row;i++){
    const x=(i+.5+row*.5)*w/count-w/2+(rng()-.5)*.05
    rig.add(joint,'cloth',sack(w/count+.05,h*.56,l,rng,detail),placed(x,h*(.26+.46*row),(rng()-.5)*.05,0,(rng()-.5)*.14),straw[(i+row)%straw.length])
  }
  return {}
}
function boards(rig,thing,rng){
  const L=Math.max(thing.w,thing.l),h=thing.h??2,from=.95,count=Math.max(3,Math.round((h-from)/.25)),size=(h-from)/count
  for(let i=0;i<count;i++){
    const at=[0,from+(i+.5)*size,(i%2-.5)*.03],joint=rig.joint(...at)
    rig.add(joint,'wood',board(L+.1+.15*rng(),size*(.8+.12*rng()),.032,rng),placed(...at,0,0,(rng()-.5)*.09),plank[Math.floor(rng()*plank.length)])
    rig.land(joint,'broken',at,[(rng()-.5)*.7,.05+.03*i,(rng()<.8?-1:1)*(.45+.5*rng())],[Math.PI/2,0,(rng()-.5)*1.4],{time:.45+.1*rng(),delay:.03*i,hop:.16})
  }
  return {surface:'wood',marks:6}
}
// Something new to the rules still has to be seen before it has a shape.
const shapeOf=thing=>builders[thing.kind]??((rig,{w=.6,l=.6,h=.8},{rng})=>{
  rig.add(rig.joint(0,0,0),'wood',board(Math.max(w,l),h,Math.min(w,l),rng),placed(0,h/2,0),plank[0])
  return {surface:'wood',marks:4}
})

// A board whose one end is snapped into a few pale teeth. Two of them
// overlap by the length of the teeth, so the join is hidden until it opens.
function torn(w,h,l,rng,upper,sideways=false){
  const long=sideways?w:h,wide=sideways?h:w
  const end=upper?-1:1,teeth=wide>.12||sideways?3:2
  const p=[],n=[],uv=[],c=[],index=[]
  const u=rng(),v=rng()
  const tips=Array.from({length:teeth*2+1},(_,i)=>i%2?.055+rng()*.075:.004+rng()*.03)
  // The upper half is a hair thicker and covers the teeth of the lower one.
  if(upper) l*=1.12
  const near=-end*long/2
  function face(points,normal,tint){
    const start=p.length/3
    for(const [x,y,z] of points){
      p.push(x,y,z)
      n.push(...normal)
      uv.push(u+(Math.abs(normal[0])>.5?z:x)*.62,v+y*.62)
      c.push(...tint)
    }
    for(let i=2;i<points.length;i++) index.push(start,start+i-1,start+i)
  }
  const white=[1,1,1],pale=[2.1,1.75,1.3]
  for(const side of [-1,1]){
    const z=side*l/2
    // A fan from the sound end to the torn outline.
    for(let i=0;i<tips.length-1;i++){
      const a=-wide/2+wide*i/(tips.length-1),b=a+wide/(tips.length-1)
      const ya=end*(long/2+tips[i]),yb=end*(long/2+tips[i+1])
      const quad=[[a,near,z],[b,near,z],[b,yb,z],[a,ya,z]]
      face(side*end>0?quad:quad.reverse(),[0,0,side],white)
    }
    const x=side*wide/2,y=end*(long/2+tips[0])
    const quad=[[x,near,-l/2],[x,near,l/2],[x,y,l/2],[x,y,-l/2]]
    face(side*end<0?quad:quad.reverse(),[side,0,0],white)
  }
  for(let i=0;i<tips.length-1;i++){
    const a=-wide/2+wide*i/(tips.length-1),b=a+wide/(tips.length-1)
    const quad=[[a,end*(long/2+tips[i]),-l/2],[a,end*(long/2+tips[i]),l/2],[b,end*(long/2+tips[i+1]),l/2],[b,end*(long/2+tips[i+1]),-l/2]]
    face(end>0?quad:quad.reverse(),[0,end,0],pale)
  }
  const cap=[[-wide/2,near,-l/2],[-wide/2,near,l/2],[wide/2,near,l/2],[wide/2,near,-l/2]]
  face(end<0?cap:cap.reverse(),[0,-end,0],white)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.userData.shade=c
  g.setIndex(index)
  g.userData.grain=Y.clone()
  if(sideways){
    const turn=new T.Matrix4().makeRotationZ(-Math.PI/2)
    g.applyMatrix4(turn)
    g.userData.grain.copy(X)
  }
  return g
}

// Clay over a fieldstone footing under a low tiled cap, as in districts.js.
function yardWall(rig,L,A,h,{detail}){
  const cap=h-.09,footing=Math.min(.4,h*.3)
  rig.add(rig.frame,'clay',block(L,cap-.05,A-.04),placed(0,(cap-.05)/2,0),0xe1c79c)
  rig.add(rig.frame,'clay',block(L,.07,A+.05),placed(0,cap-.03,0),0x4a3729)
  rig.add(rig.frame,'stone',block(L,footing,A),placed(0,footing/2,0),0xb8a895)
  const slope=.36,span=A/2+.09
  for(const side of [-1,1]){
    const across=span/Math.cos(slope)
    const slab=block(L,.03,across,true)
    rig.add(rig.frame,'tile',slab,placed(0,cap+.065,side*span/2,side*slope),0x74757c)
    // Round end tiles make the edge of the cap read as separate courses.
    const tiles=Math.round(L/.23)
    if(detail) for(let i=0;i<tiles;i++) rig.add(rig.frame,'tile',new T.CylinderGeometry(.036,.036,.05,6,1),
      placed((i+.5)*L/tiles-L/2,cap+.017,side*(span-.012),Math.PI/2),0x5b5c63)
  }
  rig.add(rig.frame,'tile',new T.CylinderGeometry(.06,.075,L,6,1),placed(0,cap+.12,0,0,0,Math.PI/2),0x65666d)
  return {surface:'clay',marks:12}
}
function block(w,h,l,tiled=false){
  const g=new T.BoxGeometry(w,h,l)
  const {position,normal,uv}=g.attributes
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    if(tiled) uv.setXY(i,x*.55,z*.55)
    else if(Math.abs(normal.getY(i))>.5) uv.setXY(i,x*.5,z*.5)
    else uv.setXY(i,(Math.abs(normal.getX(i))>.5?z:x)*.5,y*.62)
  }
  return g
}
// Courses of through-stones over a dark core. Joints never line up.
function dryStone(rig,L,A,h,{rng,detail}){
  const rows=Math.max(2,Math.round(h/.21))
  const tones=[0xe2dccf,0xcac4b8,0xf4ecdd,0xb3aea4,0xd8c8ab]
  rig.add(rig.frame,'stone',block(L-.08,h-.12,A*.6),placed(0,(h-.12)/2,0),0x4b463e)
  let y=0
  for(let row=0;row<rows;row++){
    const tall=row===rows-1?h-y:h/rows*(.88+.24*rng())
    let x=-L/2
    while(x<L/2-.01){
      let w=.17+rng()**1.6*.42
      if(L/2-x-w<.15) w=L/2-x
      // Now and then two thin stones make up one course.
      const thin=w>.3 && rng()<.3?[.44,.56]:[1]
      let from=y
      for(const share of thin){
        const part=tall*share
        rig.add(rig.frame,'stone',boulder(w*1.05,part*1.12,A*(.92+.13*rng()),rng,detail),
          placed(x+w/2,from+part/2-(row===rows-1?part*.05:0),0,0,(rng()-.5)*.07,(rng()-.5)*.11),tones[Math.floor(rng()*5)])
        from+=part
      }
      x+=w
    }
    y+=tall
  }
  return {surface:'stone',marks:12}
}

// lift brings each scan's average back to white, so the parts keep their tints.
const surfaces={
  wood:{map:'timber',roughness:.82,relief:1.15,grain:1,lift:1.75},
  cloth:{map:'linen',roughness:.96,relief:1.3,grain:.4,side:T.DoubleSide},
  stone:{map:'cliff',roughness:.9,relief:1.25,grain:.6},
  clay:{map:'plaster',roughness:.95,relief:1,grain:.35,lift:1.4},
  tile:{map:'giwa',roughness:.72,relief:.9,grain:.2,lift:1.15},
  ware:{map:'grain',roughness:.3,grain:.2,side:T.DoubleSide}
}

export function objectArt(scene,art,field,quality){
  const entries=new Map(),materials={},lights=[]
  let open=true
  // One program serves every surface. Only its uniforms differ.
  function material(name){
    if(materials[name]) return materials[name]
    if(name==='paper'){
      return materials.paper=new T.MeshBasicMaterial({color:0xffc27a,side:T.DoubleSide})
    }
    const {map,relief,grain,lift=1,roughness,side=T.FrontSide}=surfaces[name]
    const texture=art.tex[map],look={map:texture,vertexColors:true,side,color:new T.Color(lift,lift,lift)}
    const m=materials[name]=quality?new T.MeshStandardMaterial({...look,roughness,metalness:0}):new T.MeshLambertMaterial(look)
    if(quality&&texture.userData.relief){
      m.normalMap=texture.userData.relief
      m.normalScale.setScalar(relief)
    }
    m.customProgramCacheKey=()=>'thing'
    m.onBeforeCompile=shader=>{
      shader.uniforms.wetness=art.wetness
      shader.uniforms.grain={value:grain}
      shader.vertexShader='varying float heightAboveSoil;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        heightAboveSoil=position.y;
      `)
      shader.fragmentShader='varying float heightAboveSoil; uniform float wetness,grain;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        // The same mud line and raised grain as the fixed buildings.
        float mottling=texture2D(map,vMapUv*.37).g;
        float fibre=texture2D(map,vMapUv*vec2(2.6,1.32)).g;
        diffuseColor.rgb*=mix(1.,.62+.62*fibre+.3*mottling,grain);
        float base=1.-smoothstep(.02,.5,heightAboveSoil-.2*mottling);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.6,.53,.42),base);
        diffuseColor.rgb*=1.-.3*wetness;
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.35*(fibre-.5)*grain+.25*base-.4*wetness,.08,1.);
      `)
    }
    return m
  }
  function create(thing){
    const along=thing.w>=thing.l
    const seed=[...String(thing.id)].reduce((sum,letter)=>sum*31+letter.charCodeAt(0)|0,7)>>>0
    const rng=random(seed)
    // Local x runs along the thing and local z across it. Turned the other
    // way, z points east, and otherwise it points south.
    const sign=(value,fallback)=>typeof value==='object'&&value?Math.sign(along?value.d:value.x)||fallback:Math.sign(value||fallback)
    const context={rng,detail:quality>0?1:0,sign:{bar:sign(thing.barSide,-1)*(along?-1:1),hinge:Math.sign(thing.hinge||-1)}}
    const rig=new Rig(),group=new T.Group()
    const info=shapeOf(thing)(rig,thing,context)
    group.position.set(thing.x,field.ground(thing),-thing.d)
    group.rotation.y=along?0:Math.PI/2
    rig.build(material,group,info.marks,info.surface)
    group.updateMatrixWorld(true)
    group.matrixAutoUpdate=group.matrixWorldAutoUpdate=false
    const reach=Math.hypot(thing.w??.3,thing.l??.3)/2+1.8
    for(const mesh of rig.meshes){
      mesh.geometry.boundingSphere=new T.Sphere(vector(0,.9,0),reach)
      mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
    }
    scene.add(group)
    const entry={thing,rig,group,info,along,rng:random(seed+1),state:null,scars:0,struckAt:-Infinity,far:thing.kind==='jar'||thing.kind==='lantern'?.55:1}
    if(info.lamp!=null){
      const halo=art.glow(thing.x,field.ground(thing)+info.lamp,thing.d,1.25,0xffb765,.4)
      entry.lamp={halo,x:thing.x,d:thing.d,y:field.ground(thing)+info.lamp}
      // Two real lights are shared by every lamp. Their number is part of
      // each shader, so none can be added once the map has been compiled.
      if(open && lights.length<2){
        const light=new T.PointLight(0xffa45c,0,7.5,1.6)
        light.position.set(thing.x,entry.lamp.y,-thing.d)
        lights.push(light)
        scene.add(light)
      }
    }
    entries.set(thing.id,entry)
    return entry
  }
  function outside(entry,rng){
    // Damage from before a checkpoint has no recorded path. Aim a few
    // rounds at either long side instead.
    const {thing,group}=entry
    const L=Math.max(thing.w,thing.l),side=rng()<.5?-1:1
    const from=vector((rng()-.5)*L*.9,(thing.h??1.2)*(.2+.6*rng()),side*1.6)
    const to=vector(from.x+(rng()-.5)*.3,from.y-.08,0)
    group.localToWorld(from)
    group.localToWorld(to)
    return [from,to.sub(from)]
  }
  function strikes(entry){
    const {thing,rig}=entry
    if(thing.struckAt===entry.struckAt) return
    entry.struckAt=thing.struckAt
    if(!thing.strike || !Number.isFinite(thing.struckAt)) return
    const {x,d,y}=thing.strike,shooter=thing.struckBy
    const from=shooter?.x==null?null:vector(shooter.x,field.ground(shooter)+(shooter.y??1.35),-shooter.d)
    const point=vector(x,y,-d)
    const direction=from?point.clone().sub(from).normalize():vector(thing.x-x,0,-thing.d+d).normalize()
    if(!direction.lengthSq()) return
    rig.mark(point.clone().addScaledVector(direction,-.5),direction,entry.rng)
  }
  function sync(clock,p){
    if(!field.things) return
    for(const thing of field.things.values()){
      // Gates with a look of their own are drawn by propArt.js.
      // The mountain chapter draws its own works in mountainStage.js.
      if(thing.kind==='gate' && thing.look || thing.look==='stall' || thing.staged) continue
      const entry=entries.get(thing.id)??create(thing)
      const {rig,group}=entry
      group.visible=!thing.cleared && (!p || distance(p,thing)<[57,94,120,150][quality]*entry.far)
      const damage=Number.isFinite(thing.struckAt)
      if(thing.scars<entry.scars || thing.scars && !damage && !entry.scars){
        // A retry mends it. A checkpoint brings the old holes back.
        rig.clearMarks()
        entry.reset=thing.scars
      }
      entry.scars=thing.scars
      const {parts}=entry.info
      // Only a change that happened on this clock is worth animating.
      const fresh=entry.state!=null && thing.changedAt<=clock?thing.changedAt:Infinity
      const since=Number.isFinite(fresh)?fresh:Infinity
      if(parts){
        const full=thing.slatHp??2
        parts.forEach((joints,i)=>{
          const hp=thing.parts[i],state=hp<=0?'broken':hp<full?'cracked':'whole'
          const when=state==='cracked'?damage && entry.state!=null?thing.struckAt:Infinity:since
          for(const joint of joints) rig.go(joint,state,when)
        })
        entry.state='set'
      }else if(entry.state!==thing.state){
        // Collapse towards the side that was hit.
        const {strike}=thing
        if(strike && thing.state==='broken') entry.info.fall?.(Math.sign(entry.along?thing.d-strike.d:strike.x-thing.x)||1)
        for(const joint of rig.joints) rig.go(joint,thing.state,since)
        entry.state=thing.state
      }
      rig.step(clock)
      if(entry.reset){
        const rng=random(entry.reset*97+3)
        for(let i=0,n=Math.min(entry.reset,rig.marks?.length??0);i<n;i++) rig.mark(...outside(entry,rng),rng)
      }
      entry.reset=0
      strikes(entry)
      if(entry.lamp) entry.lamp.lit=thing.state!=='broken' && !thing.cleared
    }
    if(!lights.length && !entries.size) return
    // Each real light rests on the nearest lamp that still burns. It fades
    // out before it moves, so nothing jumps while the player walks past.
    const lamps=[...entries.values()].map(entry=>entry.lamp).filter(Boolean)
    for(const lamp of lamps){
      lamp.halo.visible=lamp.lit && (!p || distance(p,lamp)<60)
      lamp.flicker=1+.05*Math.sin(clock*11+lamp.x*7)+.04*Math.sin(clock*23.7+lamp.d)
      lamp.halo.material.opacity=.4*lamp.flicker
    }
    const nearest=lamps.filter(lamp=>lamp.lit).sort((a,b)=>p?distance(p,a)-distance(p,b):0).slice(0,lights.length)
    const free=nearest.filter(lamp=>!lights.some(light=>light.userData.lamp===lamp))
    for(const light of lights){
      const {lamp}=light.userData
      if(!lamp || !nearest.includes(lamp)){
        light.intensity=lamp?.lit?light.intensity*.8:0
        if(light.intensity<.05 && free.length){
          const next=light.userData.lamp=free.pop()
          light.position.set(next.x,next.y,-next.d)
        }
        continue
      }
      light.intensity+=(6*lamp.flicker-light.intensity)*.25
    }
  }
  return {
    sync,entries,
    // The renderer has compiled the map. Later lamps glow without a light.
    seal(){open=false}
  }
}

// The burst at the moment something gives way.
export function burst(view,thing,{to,part}){
  const long=Math.max(thing.w,thing.l),along=thing.w>=thing.l
  const floor=view.field.ground(thing)
  const spot=(offset,y)=>({x:thing.x+(along?offset:0),d:thing.d+(along?0:offset),y:floor+y})
  const up=vector(0,1,0)
  const opacity=view.options.still?.3:.6
  const from=thing.strike&&thing.struckBy?.x!=null?thing.struckBy:null
  // Splinters leave on the far side of the hit.
  const jet=from?vector(thing.x-from.x,.35*distance(from,thing),from.d-thing.d).normalize():up
  if(part!=null){
    const size=long/thing.parts.length
    const at=spot((part+.5)*size-long/2,(thing.h??1.3)*.4)
    view.scatter(at,16,3.2,false,'wood',jet)
    view.puff(at,0xd7b277,.34,.42,.3,1.6,{opacity})
    return
  }
  if(to==='open' || to==='closed'){
    if(thing.kind==='gate') view.puff(spot(0,.12),0xad8d69,.5,.7,.12,.9,{opacity:opacity*.5})
    return
  }
  if(to!=='broken') return
  if(thing.kind==='jar'){
    const at=spot(0,(thing.h??.82)*.55)
    view.scatter(at,20,2.4,false,'pottery',up)
    view.puff(at,0x9c7a62,.5,.45,.25,1.2,{opacity})
  }else if(thing.kind==='lantern'){
    const at=spot(0,thing.y??1.7)
    view.scatter(at,18,2.1,false,'glass',jet)
    view.puff(at,0xffc078,.62,.09,0,0,{glow:true,opacity:.9})
    for(let i=0;i<3;i++) view.puff(at,0x6b6560,.2+.08*i,1.1+.35*i,.45,.7,{opacity:opacity*.7})
  }else{
    // Heavy wood lands with a skirt of road dust along its whole length.
    const pieces=Math.min(5,Math.max(2,Math.round(long/.8)))
    for(let i=0;i<pieces;i++){
      const offset=((i+.5)/pieces-.5)*long
      view.scatter(spot(offset,.75),9,3.4,false,'wood',jet)
      view.puff(spot(offset,.15),0xad8d69,.95,1.05,.22,1.9,{opacity})
    }
    view.puff(spot(0,.8),0xd7b277,.7,.6,.35,1.6,{opacity})
  }
}
