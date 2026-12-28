import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {bearing,distance,point,random} from './field.js'
import {hideMaterial,ox} from './oxBody.js'
import {chamfered,timberMaterial} from './surfaces.js'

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
    // For a while, that is. Then she puts her head down and shoulders by, so
    // nobody can be penned between her and a rock.
    state.waits=goal && blocked?(state.waits??0)+dt:Math.max(0,(state.waits??0)-2*dt)
    const by=state.waits>2.4
    if(by && !state.shoves) game.emit('low',head)
    state.shoves=by
    const pace=goal && (!blocked || by) && !state.sunk?state.pace*(by?.45:1):0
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

// Sawn boards are drawn with the village's own timber, everything turned or
// twisted with the plain wood of the hand carts.
function cart(material,boards){
  const root=new T.Group()
  const oak=0x74543a,pale=0x8f6d4b,dark=0x51392a,iron=0x3b3a38,rope=0xb69a69
  const parts=[],planks=[]
  const board=(...list)=>planks.push(list)
  for(let i=0;i<7;i++) board(-.57+i*.19,.79+.004*Math.sin(i*4),0,.176,.045,2.08+.05*Math.sin(i*7),i%2?oak:pale)
  for(const z of [-.85,0,.85]) board(0,.73,z,1.36,.08,.1,dark)
  for(const s of [-1,1]){
    // Long shafts reach forward to the yoke.
    board(s*.53,.78,1.15,.085,.09,4.1,dark,-.028)
    board(s*.64,1.13,0,.05,.05,2.05,oak)
    for(const z of [-.95,-.48,0,.48,.95]) board(s*.64,.96,z,.045,.36,.045,dark)
    board(s*.64,.98,0,.022,.13,2,pale)
    // Pegs through the rail and lashings where the shaft meets the bed.
    for(const z of [-.95,-.48,0,.48,.95]) parts.push(rod(s*.64,1.13,z,.011,.085,pale,0,0,Math.PI/2))
    for(let i=0;i<5;i++) parts.push(paint(move(new T.TorusGeometry(.07,.008,5,12),s*.53,.765,.93+i*.017,.08*Math.sin(i*3),0,.785),rope))
  }
  board(0,1,1,1.2,.13,.04,pale)
  board(0,1.14,1,1.3,.05,.05,oak)
  parts.push(rod(0,.6,0,.045,1.72,iron,0,0,Math.PI/2))
  // The yoke is a bough that grew into a bow. It rides in front of the withers.
  const bow=(points,r,color)=>paint(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),24,r,8),color)
  parts.push(bow([[-.6,1.2,3.08],[-.42,1.34,3.1],[-.16,1.475,3.11],[0,1.5,3.11],[.16,1.475,3.11],[.42,1.34,3.1],[.6,1.2,3.08]],.046,pale))
  for(const s of [-1,1]){
    parts.push(bow([[s*.55,1.25,3.09],[s*.56,1.1,3.1],[s*.54,.95,3.12],[s*.53,.83,3.14]],.013,rope))
    for(let i=0;i<4;i++) parts.push(paint(move(new T.TorusGeometry(.058,.011,5,12),s*(.52+i*.022),1.265-i*.017,3.09,0,Math.PI/2,s*.7),rope))
  }
  // A rope under the throat keeps it down.
  parts.push(bow([[-.4,1.35,3.1],[-.31,1.05,3.13],[-.16,.78,3.17],[0,.7,3.19],[.16,.78,3.17],[.31,1.05,3.13],[.4,1.35,3.1]],.014,rope))
  const clean=list=>mergeGeometries(list.map(g=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes)) if(!['position','normal','uv','color'].includes(k)) n.deleteAttribute(k);return n}))
  root.add(new T.Mesh(clean(parts),material))
  const bed=new T.InstancedMesh(boards.shape,boards.material,planks.length),pose=new T.Object3D()
  planks.forEach(([x,y,z,w,h,l,color,rx=0],i)=>{
    pose.position.set(x,y,z)
    pose.rotation.set(rx,0,0)
    pose.scale.set(w,h,l)
    pose.updateMatrix()
    bed.setMatrixAt(i,pose.matrix)
    bed.setColorAt(i,tint.set(color))
  })
  root.add(bed)
  const wheels=[-1,1].map(s=>{
    const list=[rod(0,0,0,.115,.24,dark,0,0,Math.PI/2),rod(0,0,0,.075,.3,iron,0,0,Math.PI/2)]
    const lap=(g,k)=>{const {uv}=g.attributes;for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*k,uv.getY(i)*.3);return g}
    // Six felloes, square in section, inside a shrunk iron tyre.
    for(let i=0;i<6;i++){
      const rim=new T.TorusGeometry(.56,.06,4,8,Math.PI/3-.012).rotateZ(i*Math.PI/3)
      list.push(paint(lap(rim,.8).rotateY(Math.PI/2),i%2?oak:0x6b4c33))
    }
    list.push(paint(new T.CylinderGeometry(.612,.612,.075,40,1,true).rotateZ(Math.PI/2),iron))
    for(let i=0;i<12;i++) list.push(paint(new T.CylinderGeometry(.021,.027,.46,7).translate(0,.33,0).rotateX(i*Math.PI/6),i%3?pale:0x866443))
    const wheel=new T.Mesh(clean(list),material)
    wheel.position.set(s*.8,.6,0)
    return wheel
  })
  root.add(...wheels)
  return {root,wheels}
}
// An armful of rice straw shaken out over the boards: a low mat, and several
// hundred stalks lying every way on top of it with a few over the edge.
function litter(){
  const rng=random(919),position=[],normal=[],uv=[],color=[],index=[]
  const height=(x,z)=>.822+.1*Math.max(0,1-(x/.56)**4)*Math.max(0,1-(z/.98)**6)*(.72+.3*Math.sin(x*7+z*3)*Math.sin(z*5-x*2))
  const c=new T.Color(),p=new T.Vector3()
  const cols=9,rows=17
  for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++){
    const x=(i/cols-.5)*1.14,z=(j/rows-.5)*1.96
    c.setHex(0x6e552c).multiplyScalar(.6+.6*rng())
    position.push(x,height(x,z)-.012,z);normal.push(0,1,0);uv.push(x,z);color.push(c.r,c.g,c.b)
    if(i&&j){const n=position.length/3-1;index.push(n-cols-2,n-1,n-cols-1,n-cols-1,n-1,n)}
  }
  for(let k=0;k<620;k++){
    const x=(rng()-.5)*1.12,z=(rng()-.5)*1.9,a=rng()<.6?(rng()-.5)*1.1+(k%2?1.57:0):rng()*3.14,l=.16+.34*rng()
    const dx=Math.cos(a),dz=Math.sin(a),w=.0024+.0022*rng(),lift=.004+.022*rng(),bend=(rng()-.5)*.09,tip=rng()**3*.09
    c.setRGB(.5+.24*rng(),.37+.2*rng(),.14+.12*rng()).multiplyScalar(rng()<.2?.55:1)
    for(let s=0;s<=3;s++){
      const t=s/3-.5,sway=bend*(1-4*t*t)
      p.set(x+dx*l*t-dz*sway,0,z+dz*l*t+dx*sway)
      p.x=Math.max(-.6,Math.min(.6,p.x))
      p.z=Math.max(-.97,Math.min(.97,p.z))
      p.y=height(p.x,p.z)+lift+tip*Math.max(0,t)*2
      for(const e of [-1,1]){
        position.push(p.x-dz*w*e,p.y,p.z+dx*w*e);normal.push(-dz*e*.5,.85,dx*e*.5);uv.push(k*.1+e*.004,t);color.push(c.r,c.g,c.b)
        if(s&&e>0){const n=position.length/3-1;index.push(n-3,n-2,n-1,n-1,n-2,n)}
      }
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,list,size] of [['position',position,3],['normal',normal,3],['uv',uv,2],['color',color,3]]) g.setAttribute(name,new T.Float32BufferAttribute(list,size))
  g.setIndex(index)
  return [g.toNonIndexed()]
}
// 섬, a bale of rice in the husk: straw laid lengthwise and twined together with
// cord, the ends folded in, three turns of rope and one along it. It lies on
// what it is put on, so it is flat underneath and hangs a little at the ends.
export function seom(long=1.02,r=.235,seed=1,close=true){
  const rng=random(seed),parts=[],c=new T.Color(),p=new T.Vector3()
  const courses=Math.round(long/.074),around=close?84:42,along=courses*(close?4:2),half=long/2
  const ropes=[-.68,.04,.7].map(k=>k*half)
  // How full it is there, before anything presses on it.
  const swell=x=>{
    const end=Math.max(0,(Math.abs(x)-half*.72)/(half*.28))
    return r*(1-.17*end*end)*(1-.055*ropes.reduce((most,at)=>Math.max(most,Math.exp(-(((x-at)/.035)**2))),0))
  }
  const lie=(x,a,out=0,to=p)=>{
    const wide=swell(x)+out,up=Math.cos(a),side=Math.sin(a)
    const lump=1+.022*Math.sin(3*a+x*7+seed)+.018*Math.sin(5*a-x*11)
    return to.set(x,wide*lump*(up<0?up*.88:up*.93)-.018*(x/half)**2,wide*lump*side*(1.03+.05*Math.max(0,-up)))
  }
  const skin=(rows,cols,at,tone,flip)=>{
    const position=[],uv=[],color=[],index=[]
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++){
      const [u,v,shade]=at(i/cols,j/rows,p)
      position.push(p.x,p.y,p.z);uv.push(u,v)
      c.setHex(tone).multiplyScalar(shade);color.push(c.r,c.g,c.b)
      if(i&&j){
        const n=position.length/3-1,q=n-cols-1
        index.push(...flip?[q-1,q,n-1,q,n,n-1]:[q-1,n-1,q,q,n-1,n])
      }
    }
    const g=new T.BufferGeometry()
    for(const [name,list,size] of [['position',position,3],['uv',uv,2],['color',color,3]]) g.setAttribute(name,new T.Float32BufferAttribute(list,size))
    g.setIndex(index)
    g.computeVertexNormals()
    parts.push(g.toNonIndexed())
  }
  // Handfuls of straw go over one cord and under the next.
  const straw=0xa99168,cord=0x7d6742,stains=[rng()*6,rng()*6]
  const worn=(x,a)=>.86+.12*Math.sin(x*5+stains[0]+Math.sin(a*2))+.07*Math.sin(a*3+x*13+stains[1])-.2*Math.max(0,-Math.cos(a))
  skin(along,around,(i,j,out)=>{
    const a=i*2*Math.PI,x=(j-.5)*long,course=j*courses,over=Math.cos(2*Math.PI*i*21+Math.PI*Math.floor(course))
    const belly=Math.sin(Math.PI*(course%1))
    lie(x,a,.0075*belly+.0035*over*belly,out)
    return [i*2.7,j*long/.52,worn(x,a)*(.6+.4*belly)*(1+.09*over*belly)]
  },straw)
  for(const s of [-1,1]) skin(9,36,(i,j,out)=>{
    // The ends of the straw turned in to the middle, fold upon fold.
    const a=i*2*Math.PI,fold=Math.sin(a*9+4*j),k=1-j
    lie(s*half,a,0,out)
    out.y=out.y*k-.018*j
    out.z*=k
    out.x+=s*(.034*Math.sin(Math.PI*Math.min(1,j*1.5))-.05*j*j+.006*fold*Math.sin(Math.PI*j))
    return [i*2.2,j*.42,worn(s*half,a)*(.86+.16*fold-.34*j)]
  },straw,s<0)
  const wind=(points,thick,tone)=>{
    const curve=new T.CatmullRomCurve3(points,true),length=curve.getLength(),steps=Math.round(length/(thick>.006?.016:.03)/(close?1:.5)),sides=thick>.006?6:4
    const g=new T.TubeGeometry(curve,steps,thick,sides,true),{position,uv}=g.attributes,color=new Float32Array(position.count*3)
    for(let i=0;i<position.count;i++){
      const ring=Math.floor(i/(sides+1)),k=i%(sides+1)/sides
      c.setHex(tone).multiplyScalar(.62+.5*Math.abs(Math.sin(Math.PI*(2*k+ring*(thick>.006?.21:.4))))).toArray(color,i*3)
      uv.setXY(i,k*.12,ring/steps*length/.52)
    }
    g.setAttribute('color',new T.BufferAttribute(color,3))
    parts.push(g.toNonIndexed())
  }
  const hoop=(x,out,n=26)=>Array.from({length:n},(_,i)=>lie(x+.004*Math.sin(i*2.1+x*40),i/n*2*Math.PI,out,new T.Vector3()))
  for(let i=1;i<courses;i++) wind(hoop((i/courses-.5)*long,.0025,close?26:16),.0036,cord)
  for(const x of ropes) wind(hoop(x,.008),.0125,0x85693f)
  // The long rope goes round both ends, over the hoops.
  const over=[]
  for(let i=0;i<=12;i++) over.push(lie((i/6-1)*half*.985,.38+.05*Math.sin(i),.014,new T.Vector3()))
  for(const y of [.1,-.03,-.15]) over.push(new T.Vector3(half+.024,y*r/.235,.06*r/.235))
  for(let i=12;i>=0;i--) over.push(lie((i/6-1)*half*.985,Math.PI-.3,.012,new T.Vector3()))
  for(const y of [-.15,-.03,.1]) over.push(new T.Vector3(-half-.024,y*r/.235,.06*r/.235))
  wind(over,.0115,0x7c623a)
  // Stalks that have worked loose, most of them at the ends.
  const position=[],uv=[],color=[]
  for(let k=0;k<(close?190:80);k++){
    const end=k%3<2,s=rng()<.5?-1:1,a=rng()*2*Math.PI,x=end?s*half*(.93+.07*rng()):(rng()-.5)*long
    const from=lie(x,a,.004,new T.Vector3()),l=.04+.1*rng()
    const way=new T.Vector3(end?s*(.5+rng()):(rng()<.5?-1:1)*(1+rng()),Math.cos(a)*(.25+.5*rng())-.12,Math.sin(a)*(.25+.5*rng())).normalize()
    const across=new T.Vector3(rng()-.5,rng()-.5,rng()-.5).cross(way).normalize().multiplyScalar(.0012+.0009*rng()),to=from.clone().addScaledVector(way,l)
    to.y-=l*l*1.6
    for(const q of [from.clone().add(across),from.clone().sub(across),to]) position.push(q.x,q.y,q.z)
    uv.push(.1,0,.12,0,.11,l*2)
    c.setHex(0xb59d70).multiplyScalar(.65+.6*rng())
    for(let i=0;i<3;i++) color.push(c.r,c.g,c.b)
  }
  const loose=new T.BufferGeometry()
  for(const [name,list,size] of [['position',position,3],['uv',uv,2],['color',color,3]]) loose.setAttribute(name,new T.Float32BufferAttribute(list,size))
  loose.computeVertexNormals()
  parts.push(loose)
  return mergeGeometries(parts)
}
// 어리, a cage for hens: a dome of split bush clover, open at the bottom.
function coop(material){
  const parts=[],r=.3,h=.42
  const bar=(points,thick,tone)=>{
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(points),12,thick,5,false)
    parts.push(paint(g.toNonIndexed(),tone))
  }
  for(let i=0;i<9;i++){
    const a=i*Math.PI/9
    bar([-1,-.86,-.5,0,.5,.86,1].map(u=>new T.Vector3(r*u*Math.cos(a),h*Math.sqrt(1-u*u)+(i%2?.006:0),r*u*Math.sin(a))),.0065,i%3?0x8a6c42:0x6f5433)
  }
  for(const [y,k] of [[.02,1],[.13,.97],[.25,.82],[.35,.56]]) bar(Array.from({length:17},(_,i)=>new T.Vector3(r*k*1.02*Math.cos(i*Math.PI/8),y+.004*Math.sin(i*4),r*k*1.02*Math.sin(i*Math.PI/8))),.008,0x7a5d38)
  const mesh=new T.Mesh(mergeGeometries(parts),material)
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}
// What it carries: straw to sit on, sacks of grain, or people's bedding.
function load(kind,material,straw){
  const parts=[]
  if(kind==='straw' || kind==='all'){
    parts.push(...litter())
  }
  if(kind==='bundles'){
    for(const [x,y,z,color] of [[-.3,1,.6,0x7a5a62],[.28,1.02,.62,0x56657a],[0,1.24,.6,0xb9a884],[.3,.99,-.7,0x8a7650]]) parts.push(paint(move(new T.SphereGeometry(1,10,8).scale(.27,.2,.27),x,y,z),color))
  }
  const root=new T.Group()
  if(parts.length) root.add(new T.Mesh(mergeGeometries(parts),material))
  if(kind==='sacks' || kind==='all'){
    const shapes=[1,2].map(i=>seom(.74,.17,i*7,false))
    for(const [i,[x,y,z,yaw]] of [[-.27,.98,.52,1.5],[.29,.975,.56,1.66],[-.01,1.25,.55,1.42],[.28,.97,-.32,1.6]].entries()){
      const bale=new T.Mesh(shapes[i%2],straw)
      bale.position.set(x,y,z)
      bale.rotation.set(i*.9,yaw,0,'YXZ')
      root.add(bale)
    }
  }
  root.traverse(node=>{node.castShadow=node.receiveShadow=true})
  return root
}
// Two straw bales across the tail, one on the other, roped the way rice is.
// They sink as they empty, and every hole pours.
function bales(straw){
  const root=new T.Group(),grain=new T.MeshLambertMaterial({color:0xf4ecd6})
  const pack=[0,1].map(i=>{
    const mesh=new T.Mesh(seom(1.06,.235,3+i),straw)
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

export {ox}
export class OxArt {
  constructor(scene,art,quality=1){
    const tex=art?.tex??{},wetness=art?.wetness??{value:0}
    // The scan averages a mid brown. Lift it back so the tints hold.
    const wood=tex.timber?{map:tex.timber,normalMap:tex.timber.userData.relief??null,color:new T.Color(1.6,1.6,1.6)}:{}
    this.material=quality?new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.85,...wood}):new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:wood.map??null})
    const stalks=tex.straw?{map:tex.straw,color:new T.Color(1.22,1.2,1.14)}:{}
    this.straw=quality?new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide,normalMap:tex.straw?.userData.relief??null,...stalks}):
      new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,...stalks})
    this.ox=ox(hideMaterial(quality,tex))
    this.cart=cart(this.material,{shape:chamfered(),material:tex.pineWood?timberMaterial({quality,index:4,tex,wetness,moving:true}):this.material})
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
    head.rotation.set(.3+.05*Math.sin(t*.7)+pace*.05*Math.sin(stride*2)+(state.strain?.22:0),.12*Math.sin(t*.31)-.32*(state.tug??0),0)
    tail.rotation.set(.12,0,.32*Math.sin(t*1.7)*Math.max(0,Math.sin(t*.43)))
    if(state.coop){
      if(!this.coop) this.cart.root.add(this.coop=coop(this.material))
      // Knocked over once they are out.
      const tipped=state.coop>1
      this.coop.position.set(-.26,.835+(tipped?.2:0),tipped?-.75:-.54)
      this.coop.rotation.set(tipped?-1.25:0,.4,0)
    }
    if(this.coop) this.coop.visible=!!state.coop
    if(state.load==='rice') this.pour(state,field,t)
    if(this.rice) this.rice.root.visible=state.load==='rice'
    for(const kind of ['straw','sacks','bundles','all']){
      const wanted=state.load===kind
      if(wanted && !this.loads[kind]){
        this.loads[kind]=load(kind,this.material,this.straw)
        this.cart.root.add(this.loads[kind])
      }
      if(this.loads[kind]) this.loads[kind].visible=wanted
    }
  }
  // The white line it leaves behind is the road's to keep.
  pour(state,field,t){
    if(!this.rice){
      this.rice=bales(this.straw)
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
