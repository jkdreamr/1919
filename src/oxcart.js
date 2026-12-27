import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {bearing,distance,point} from './field.js'

// Man-su's cart and his ox. The ox walks a list of points and the cart
// trails behind it on its shafts, so corners look the way they do on a road.
// Everything about it is plain data in ops.facts.cart, and a checkpoint puts
// it back where it stood.
const trail=2.55

export class OxCart {
  constructor(ops,at){
    this.ops=ops
    this.state=ops.facts.cart??={x:at.x,d:at.d,yaw:at.yaw,ox:null,leg:0,speed:0,path:null,rolled:0,sunk:0,...at}
    this.state.ox??=[at.x+trail*Math.sin(at.yaw),at.d+trail*Math.cos(at.yaw)]
  }
  get x(){return this.state.x}
  get d(){return this.state.d}
  get yaw(){return this.state.yaw}
  get ox(){return point(...this.state.ox)}
  get moving(){return this.state.speed>.05}
  get arrived(){return !this.state.path?.length}
  // A place beside, behind or on the cart, in its own frame.
  beside(right,forward){
    const {x,d,yaw}=this.state
    return point(x+right*Math.cos(yaw)+forward*Math.sin(yaw),d-right*Math.sin(yaw)+forward*Math.cos(yaw))
  }
  place(x,d,yaw){
    Object.assign(this.state,{x,d,yaw,ox:[x+trail*Math.sin(yaw),d+trail*Math.cos(yaw)],path:null,speed:0})
  }
  go(path,pace=1.25){Object.assign(this.state,{path,pace})}
  halt(){this.state.path=null}
  update(dt){
    const {state}=this,{game,field}=this.ops
    const goal=state.path?.[0]
    // An ox stops for somebody standing in front of it.
    const head=this.beside(0,trail+1.3)
    const blocked=[game.p,...game.people].some(a=>a.hp && !a.hidden && !a.onCart && a!==game.p | !this.ops.riding && distance(a,head)<.95)
    const pace=goal && !blocked && !state.sunk?state.pace:0
    state.speed+=(pace-state.speed)*(1-Math.exp(-dt*(pace?1.6:4)))
    if(state.speed>.02 && goal){
      const [ox,od]=state.ox
      const gap=Math.hypot(goal[0]-ox,goal[1]-od)
      const want=Math.atan2(goal[0]-ox,goal[1]-od)
      // It turns like an animal, not like a cursor.
      state.head??=state.yaw
      const turn=Math.atan2(Math.sin(want-state.head),Math.cos(want-state.head))
      state.head+=Math.max(-dt*.9,Math.min(dt*.9,turn))
      const step=state.speed*dt
      state.ox=[ox+step*Math.sin(state.head),od+step*Math.cos(state.head)]
      if(gap<.7) state.path=state.path.slice(1)
    }
    const ox=this.ox
    const yaw=bearing(state,ox),gap=distance(state,ox)
    const step=gap-trail
    state.x+=step*Math.sin(yaw)
    state.d+=step*Math.cos(yaw)
    state.yaw=yaw
    state.rolled+=Math.max(0,step)
    // Nobody walks through the bed, the wheels or the animal.
    for(const a of [game.p,...game.people]){
      if(!a.hp || a.hidden || a.onCart || a===game.p && this.ops.riding) continue
      if(distance(a,state)>5) continue
      for(const [forward,r] of [[-.45,.95],[.45,.95],[trail-.5,.55],[trail+.35,.55]]){
        const c=this.beside(0,forward)
        const near=distance(a,c),room=r+.28
        if(near>=room) continue
        const away=near?bearing(c,a):yaw+Math.PI/2
        field.move(a,(room-near)*Math.sin(away),(room-near)*Math.cos(away))
      }
    }
  }
}

// ---- Art -------------------------------------------------------------------
const tint=new T.Color()
function paint(g,color,shade=1){
  g=g.index?g.toNonIndexed():g
  const n=g.attributes.position.count,colors=new Float32Array(n*3)
  for(let i=0;i<n;i++){
    tint.set(typeof color==='function'?color(g.attributes.position.getX(i),g.attributes.position.getY(i),g.attributes.position.getZ(i)):color).multiplyScalar(shade)
    colors.set([tint.r,tint.g,tint.b],i*3)
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  return g
}
// Rings: [y,z,half width,height above,height below]. Smooth along the body.
function loft(rings,color,sides=14){
  const position=[],index=[],uv=[]
  for(const [j,[y,z,w,up,down,x=0]] of rings.entries()) for(let i=0;i<=sides;i++){
    const angle=i/sides*Math.PI*2,c=Math.cos(angle)
    position.push(x+w*Math.sin(angle),y+c*(c>0?up:down),z)
    uv.push(i/sides,j/rings.length)
    if(i<sides && j<rings.length-1){
      const a=j*(sides+1)+i,b=a+sides+1
      index.push(a,a+1,b,a+1,b+1,b)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  return paint(g,color)
}
const move=(g,x,y,z,rx=0,ry=0,rz=0)=>g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1)))
const box=(x,y,z,w,h,l,color,rx=0,ry=0,rz=0)=>paint(move(new T.BoxGeometry(w,h,l),x,y,z,rx,ry,rz),color)
const rod=(x,y,z,r,length,color,rx=0,ry=0,rz=0,top=r)=>paint(move(new T.CylinderGeometry(top,r,length,9),x,y,z,rx,ry,rz),color)

const hide=(x,y,z)=>y<.62?0xc69a62:z>1.02 && y<1.02?0xd9b98a:y>1.18?0x9c6431:0xb07a42
export function ox(material){
  const root=new T.Group()
  const torso=loft([
    [1.05,-1.02,.02,.03,.03],[1.06,-.99,.17,.14,.2],[1.05,-.86,.27,.22,.33],[1.02,-.6,.32,.24,.36],
    [.98,-.2,.35,.24,.4],[.98,.15,.35,.25,.42],[1.02,.45,.31,.27,.4],[1.06,.66,.25,.23,.36],[1.09,.8,.19,.17,.27]
  ],hide,18)
  const neck=loft([[1.08,.5,.25,.25,.4],[1.11,.72,.19,.2,.42],[1.16,.92,.15,.16,.34],[1.2,1.06,.13,.14,.24],[1.24,1.16,.11,.12,.15]],hide)
  const body=new T.Mesh(mergeGeometries([torso,neck]),material)
  const head=new T.Group()
  head.position.set(0,1.24,1.1)
  const skull=loft([[.02,-.06,.11,.11,.17],[.04,.05,.14,.11,.2],[.0,.18,.125,.1,.17],[-.06,.32,.1,.09,.12],[-.1,.42,.105,.085,.095],[-.12,.49,.085,.065,.07],[-.125,.515,.02,.02,.02]],
    (x,y,z)=>z>.44?0x5b443a:z>.36?0xd9bd95:0xb07a42)
  const parts=[skull]
  for(const s of [-1,1]){
    parts.push(paint(move(new T.SphereGeometry(.026,8,6),s*.127,.05,.13),0x17110d))
    parts.push(rod(s*.13,.14,.02,.027,.2,0xcbbf9f,.35,0,-s*.95,.012))
    parts.push(rod(s*.235,.225,.075,.013,.13,0x5d5243,.7,0,-s*.35,.004))
    parts.push(paint(move(new T.SphereGeometry(1,8,6).scale(.1,.028,.055),s*.2,.03,-.02,0,s*.3,s*-.28),0xa06c3a))
  }
  parts.push(rod(0,-.13,.46,.055,.012,0x40332a,Math.PI/2,0,0))
  head.add(new T.Mesh(mergeGeometries(parts),material))
  const legs=[]
  for(const [i,[x,z]] of [[.2,.5],[-.2,.5],[.21,-.74],[-.21,-.74]].entries()){
    const hind=i>1
    const upper=new T.Group(),lower=new T.Group()
    upper.position.set(x,.86,z)
    const thigh=move(loft([[0,-.2,.02,.03,.03],[0,-.16,.05,.06,.06],[0,.0,hind?.15:.13,hind?.25:.17,hind?.2:.15],[0,.2,hind?.105:.085,.13,.11],[0,.4,.052,.056,.056],[0,.47,.045,.05,.05]],0xa87440,10),0,.08,0,Math.PI/2)
    const shank=move(loft([[0,-.02,.044,.048,.048],[0,.05,.048,.05,.05],[0,.22,.034,.036,.036],[0,.33,.046,.048,.048],[0,.34,.056,.066,.058],[0,.415,.062,.078,.062],[0,.42,.01,.01,.01]],(x,y,z)=>y<-.32?0x2c241f:0xc69a62,10),0,0,0,Math.PI/2)
    lower.position.y=-.42
    lower.add(new T.Mesh(shank,material))
    upper.add(new T.Mesh(thigh,material),lower)
    root.add(upper)
    legs.push({upper,lower,hind,phase:[0,.5,.75,.25][i]*Math.PI*2})
  }
  const tail=new T.Mesh(mergeGeometries([rod(0,-.3,0,.02,.6,0xa87440,0,0,0,.028),paint(move(new T.SphereGeometry(1,7,6).scale(.04,.12,.04),0,-.66,0),0x4d3524)]),material)
  tail.position.set(0,1.12,-1)
  root.add(body,head,tail)
  return {root,head,legs,tail}
}
function cart(material){
  const root=new T.Group()
  const oak=0x74543a,pale=0x8f6d4b,dark=0x51392a,iron=0x3b3a38
  const parts=[]
  for(let i=0;i<7;i++) parts.push(box(-.57+i*.19,.79,0,.18,.045,2.1,i%2?oak:pale))
  for(const z of [-.85,0,.85]) parts.push(box(0,.73,z,1.36,.08,.1,dark))
  for(const s of [-1,1]){
    // Long shafts reach forward to the yoke.
    parts.push(box(s*.53,.78,1.15,.085,.09,4.1,dark,-.028))
    parts.push(box(s*.64,1.13,0,.05,.05,2.05,oak))
    for(const z of [-.95,-.48,0,.48,.95]) parts.push(box(s*.64,.96,z,.045,.36,.045,dark))
    parts.push(box(s*.64,.98,0,.022,.13,2,pale))
  }
  parts.push(box(0,1,1,1.2,.13,.04,pale),box(0,1.14,1,1.3,.05,.05,oak))
  parts.push(rod(0,.6,0,.045,1.72,iron,0,0,Math.PI/2))
  // The yoke rides in front of the shoulders with a rope under the neck.
  parts.push(rod(0,1.42,3.1,.055,1.16,pale,0,0,Math.PI/2))
  for(const s of [-1,1]){
    parts.push(rod(s*.36,1.24,3.12,.02,.44,0xb69a69,0,0,s*.5))
    parts.push(rod(s*.53,1.12,3.1,.017,.6,0xb69a69))
  }
  const bed=new T.Mesh(mergeGeometries(parts),material)
  const wheels=[-1,1].map(s=>{
    const list=[rod(0,0,0,.115,.24,dark,0,0,Math.PI/2)]
    const rim=paint(new T.TorusGeometry(.565,.045,6,28).rotateY(Math.PI/2),oak)
    const tyre=paint(new T.TorusGeometry(.605,.018,5,28).rotateY(Math.PI/2),iron)
    list.push(rim,tyre)
    for(let i=0;i<6;i++) list.push(move(box(0,0,0,.05,1.1,.06,pale),0,0,0,i*Math.PI/6))
    const wheel=new T.Mesh(mergeGeometries(list.map(g=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes)) if(!['position','normal','uv','color'].includes(k)) n.deleteAttribute(k);return n})),material)
    wheel.position.set(s*.8,.6,0)
    return wheel
  })
  root.add(bed,...wheels)
  return {root,wheels}
}
// What it carries: straw to sit on, sacks of grain, or people's bedding.
function load(kind,material){
  const parts=[]
  if(kind==='straw' || kind==='all'){
    for(let i=0;i<26;i++) parts.push(box(-.5+(i*.377)%1,.85+(i%4)*.022,-.9+(i*.531)%1.7,.07,.03,.66,i%3?0xc9a45c:0xb18b48,.05*Math.sin(i),i*.7))
  }
  if(kind==='sacks' || kind==='all'){
    for(const [x,y,z,r] of [[-.3,.98,.55,.2],[.3,.97,.6,-.15],[-.02,1.2,.58,.05],[.28,.97,-.05,.1]]) parts.push(paint(move(new T.SphereGeometry(1,12,8).scale(.27,.17,.36),x,y,z,0,r),0xa9946c))
  }
  if(kind==='bundles'){
    for(const [x,y,z,color] of [[-.3,1,.6,0x7a5a62],[.28,1.02,.62,0x56657a],[0,1.24,.6,0xb9a884],[.3,.99,-.7,0x8a7650]]) parts.push(paint(move(new T.SphereGeometry(1,10,8).scale(.27,.2,.27),x,y,z),color))
  }
  return new T.Mesh(mergeGeometries(parts),material)
}
// Two straw bales across the tail, one on the other, roped the way rice is.
// They sink as they empty, and every hole pours.
function bales(material){
  const root=new T.Group(),grain=new T.MeshLambertMaterial({color:0xf4ecd6})
  const pack=[0,1].map(i=>{
    const parts=[]
    const body=new T.CapsuleGeometry(.235,.72,5,14,1).rotateZ(Math.PI/2)
    parts.push(paint(body,(x,y,z)=>Math.floor((x+2)*34+Math.atan2(z,y)*3)%3?0xc2a469:0xa98a50))
    for(const x of [-.42,-.21,0,.21,.42]) parts.push(paint(new T.TorusGeometry(.238,.014,5,18).rotateY(Math.PI/2).translate(x,0,0),0x8a6d3c))
    const mesh=new T.Mesh(mergeGeometries(parts.map(g=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes)) if(!['position','normal','color'].includes(k)) n.deleteAttribute(k);return n})),material)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.position.set(0,1.05+i*.41,-.84)
    root.add(mesh)
    return mesh
  })
  const pours=[[-.62,1.02],[.62,1.02],[-.62,1.38],[.62,1.38]].map(([x,y])=>{
    const g=new T.CylinderGeometry(.012,.034,y,6,1).translate(0,-y/2,0),mesh=new T.Mesh(g,grain)
    // The cart is drawn facing the other way along its own z.
    mesh.position.set(x,y,-.84)
    root.add(mesh)
    return mesh
  })
  const trail=new T.InstancedMesh(new T.IcosahedronGeometry(.03,0).scale(1,.35,1),grain,420)
  trail.count=0
  trail.frustumCulled=false
  return {root,pack,pours,trail,laid:0,last:0}
}

export class OxArt {
  constructor(scene){
    this.material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    this.ox=ox(this.material)
    this.cart=cart(this.material)
    this.loads={}
    this.root=new T.Group()
    this.root.add(this.ox.root,this.cart.root)
    this.root.traverse(node=>{node.castShadow=node.receiveShadow=true})
    this.root.visible=false
    scene.add(this.root)
  }
  update(oxcart,field,t,still){
    this.root.visible=!!oxcart && !oxcart.state.away
    if(this.rice) this.rice.trail.visible=this.root.visible && oxcart.state.load==='rice'
    if(!this.root.visible) return
    const {state}=oxcart
    const {legs,head,tail,root}=this.ox
    const [x,d]=state.ox
    const pace=state.speed/1.25
    this.cart.root.position.set(state.x,field.ground(state)-.07*(state.sunk||0),-state.d)
    this.cart.root.rotation.set(0,Math.PI-state.yaw,.045*(state.sunk||0)+(still?0:.008*pace*Math.sin(state.rolled*2.7)))
    for(const wheel of this.cart.wheels) wheel.rotation.x=state.rolled/.6
    root.position.set(x-.15*Math.sin(state.yaw),field.ground(oxcart.ox)+.012*pace*Math.abs(Math.sin(state.rolled*2.2)),-(d-.15*Math.cos(state.yaw)))
    root.rotation.y=Math.PI-(state.head??state.yaw)
    const stride=state.rolled*2.2
    for(const {upper,lower,hind,phase} of legs){
      const swing=Math.sin(stride+phase),lift=Math.max(0,Math.cos(stride+phase))
      upper.rotation.x=-pace*.36*swing
      lower.rotation.x=(hind?-1:1)*pace*.55*lift+(hind?.05:0)
    }
    head.rotation.set(.3+.05*Math.sin(t*.7)+pace*.05*Math.sin(stride*2)+(state.strain?.22:0),.12*Math.sin(t*.31),0)
    tail.rotation.set(.12,0,.32*Math.sin(t*1.7)*Math.max(0,Math.sin(t*.43)))
    if(state.load==='rice') this.pour(state,field,t)
    if(this.rice) this.rice.root.visible=state.load==='rice'
    for(const kind of ['straw','sacks','bundles','all']){
      const wanted=state.load===kind
      if(wanted && !this.loads[kind]){
        this.loads[kind]=load(kind,this.material)
        this.loads[kind].castShadow=this.loads[kind].receiveShadow=true
        this.cart.root.add(this.loads[kind])
      }
      if(this.loads[kind]) this.loads[kind].visible=wanted
    }
  }
  // The white line it leaves behind is the road's to keep.
  pour(state,field,t){
    if(!this.rice){
      this.rice=bales(this.material)
      this.cart.root.add(this.rice.root)
      this.root.parent.add(this.rice.trail)
    }
    const {pack,pours,trail}=this.rice,full=(state.rice??100)/100
    for(const [i,mesh] of pack.entries()){
      // The upper one empties first.
      const left=Math.max(.16,Math.min(1,i?full*2-1:full*2))
      mesh.scale.set(1,.3+.7*left,.8+.2*left)
      mesh.position.y=i?1.05+.21*(pack[0].scale.y+left)-.02:.83+.23*mesh.scale.y
      mesh.rotation.z=(1-left)*.09*(i?1:-1)
    }
    const leaks=state.leaks??[]
    for(const [i,mesh] of pours.entries()){
      mesh.visible=leaks.includes(i)
      mesh.scale.x=mesh.scale.z=.85+.3*Math.sin(t*31+i*2)
    }
    if(!leaks.length || state.rolled-this.rice.last<.07/leaks.length) return
    this.rice.last=state.rolled
    const slot=this.rice.laid++%420,i=leaks[slot%leaks.length],s=i%2?-1:1
    const at={x:state.x-Math.cos(state.yaw)*.62*s-.84*Math.sin(state.yaw)+.09*Math.sin(slot*7.1),d:state.d+Math.sin(state.yaw)*.62*s-.84*Math.cos(state.yaw)+.09*Math.sin(slot*4.3)}
    trail.setMatrixAt(slot,new T.Matrix4().makeTranslation(at.x,field.ground(at)+.012,-at.d))
    trail.count=Math.min(420,this.rice.laid)
    trail.instanceMatrix.needsUpdate=true
  }
}
