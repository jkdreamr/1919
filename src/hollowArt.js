import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {animalRig,advanceFeet} from './animalRig.js'
import {acts} from './acts.js'
import {distance,point} from './field.js'
import {hollow,lamps} from './hollowPlace.js'
import {chani} from './lesson.js'
import {lanternPost} from './nightMove.js'
import {build} from './propArt.js'
import {flicker,propMesh} from './props.js'

// Everything in Spring Hollow that moves or changes: the paper doors, the
// string from a toe to a window, a rope of straw across a gate, a door with a
// woman on it, a hen in a coat, and what comes along the ridge.
const wood=0x5f432e,paper=0xc9bb98,straw=0xa98f58,PI=Math.PI
const {sin,cos,min,max}=Math
const one=new T.Vector3(),two=new T.Vector3()
const ease=(value,goal,dt,rate=6)=>value+(goal-value)*(dt>0&&dt<.18?1-Math.exp(-dt*rate):1)

// Two men and a door: hands low and wide, at the height of its edge.
acts.bear={play(s,t,{moving=0,pace=0}){
  const sway=.014*moving*sin(2*pace)
  s.bow=.12
  s.crouch=.05
  s.nod=.12
  s.right=[-.27,.63+sway,.27]
  s.left=[.27,.63+sway,.27]
  s.grip=[.95,.95]
}}
// And the one who has it behind him.
acts.bearBack={play(s,t,{moving=0,pace=0}){
  const sway=.014*moving*sin(2*pace)
  s.bow=.16
  s.crouch=.04
  s.right=[-.3,.64+sway,-.1]
  s.left=[.3,.64+sway,-.1]
  s.grip=[.95,.95]
}}
// A clock, or anything else nobody should have brought, against the belly.
acts.clutch={play(s,t,{moving=0,pace=0}){
  const sway=.008*moving*sin(2*pace)
  s.bow=-.03
  s.nod=.08
  s.right=[-.165,.98+sway,.3]
  s.left=[.165,.98+sway,.3]
  s.grip=[.55,.55]
}}
// Three days old, and the whole weight of the night.
acts.cradle={play(s,t,{hip}){
  const rock=.012*sin(t*1.3)
  s.nod=.34
  s.look=.12
  s.right=[-.13+rock,hip+.17,.2]
  s.left=[.17+rock,hip+.2,.17]
  s.grip=[.45,.45]
}}

// One leaf of a sliding lattice door with paper on the inside.
const leafWide=.84,leafHigh=2.2
function leafParts(){
  const out=[],w=leafWide,h=leafHigh
  for(const d of [.035,w-.035]) out.push([0,h/2,d,.055,h,.07,wood])
  for(const y of [.05,.62,h-.05]) out.push([0,y,w/2,.05,.09,w,wood])
  out.push([0,.33,w/2,.03,.5,w-.1,0x6d5038])
  for(let i=1;i<5;i++) out.push([-.012,1.38,i*w/5,.022,1.5,.022,wood])
  for(const y of [.8,.95,1.32,1.47,1.84,1.99]) out.push([-.012,y,w/2,.022,.022,w-.1,wood])
  out.push([-.05,1.02,w-.1,.02,.1,.02,0x2c2a28])
  return out
}
const sheet=()=>new T.PlaneGeometry(leafWide-.1,1.54).rotateY(PI/2).translate(.012,1.4,-leafWide/2)
function windowParts(w,h){
  const out=[]
  for(const s of [-1,1]) out.push([0,0,s*w/2,.09,h+.1,.07,wood],[0,s*h/2,0,.09,.07,w+.07,wood])
  for(let i=1;i<6;i++) out.push([-.02,0,-w/2+i*w/6,.022,h,.022,wood])
  for(let i=1;i<5;i++) out.push([-.02,-h/2+i*h/5,0,.022,.022,w,wood])
  return out
}
// Straw twisted to the left, with charcoal and pine for a daughter.
const half=1.4,sagging=u=>1.42+.2*(u/half)**2
class Twist extends T.Curve{
  constructor(path,turns,radius,start){super();Object.assign(this,{path,turns,radius,start})}
  getPoint(t,out=new T.Vector3()){
    const a=this.start-t*this.turns*2*PI
    this.path(t,out)
    out.x+=this.radius*cos(a)
    out.y+=this.radius*sin(a)
    return out
  }
}
function twisted(path,{turns=26,radius=.013,thick=.0145,steps=170,closed=false}={}){
  const group=new T.Group()
  for(const [k,color] of [straw,0x8d7346].entries())
    group.add(new T.Mesh(new T.TubeGeometry(new Twist(path,turns,radius,k*PI),steps,thick,6,closed),new T.MeshLambertMaterial({color})))
  for(const mesh of group.children) mesh.castShadow=true
  return group
}
function strawParts(){
  const out=[]
  // Loose ends where the next handful was twisted in.
  for(let i=0;i<11;i++){
    const u=-1.25+i*.25
    for(let k=0;k<3;k++) out.push([.012*(k-1),sagging(u)-.075-.012*k,u+.008*(k-1),.005,.13+.02*k,.005,straw,0,.13*(k-1),.12*(i%3-1)])
  }
  for(const u of [-.95,-.3,.4,1]) for(const [dy,size,turn] of [[0,.034,.5],[.024,.026,1.2],[-.024,.027,.1]]) out.push([0,sagging(u)-.075+dy,u,size,.036,size,0x15120f,turn,.2*turn])
  for(const u of [-.62,.06,.72]) for(let k=0;k<11;k++) out.push([.006*(k%3-1),sagging(u)-.105,u+.013*(k-5),.005,.16,.005,k%2?0x35492c:0x2c3f27,0,.1*(k-5),.06*(k%3-1)])
  return out
}
// Two loops across her knees and round the edges of the wood.
function lashing(){
  const group=new T.Group()
  for(const u of [-.24,.16]){
    const loop=new T.CatmullRomCurve3([[-.42,-.05],[-.36,.13],[-.24,.26],[0,.3],[.24,.26],[.36,.13],[.42,-.05],[0,-.07]].map(([x,y])=>new T.Vector3(x,y,u+.02*x)),true)
    group.add(twisted((t,out)=>loop.getPoint(t%1,out),{turns:18,radius:.009,thick:.0105,steps:90}))
  }
  const across=new T.CatmullRomCurve3([[0,.305,-.24],[.03,.32,-.04],[0,.305,.16]].map(at=>new T.Vector3(...at)))
  const knot=new T.Mesh(new T.TorusKnotGeometry(.026,.011,50,6),new T.MeshLambertMaterial({color:straw}))
  knot.position.set(.03,.325,-.04)
  group.add(twisted((t,out)=>across.getPoint(t,out),{turns:7,radius:.009,thick:.0105,steps:40}),knot)
  return group
}
const clockParts=()=>[[0,.24,0,.29,.5,.15,0x6a4128],[0,.51,0,.34,.05,.19,0x57341f],[0,.56,0,.2,.06,.12,0x6a4128],[0,0,0,.33,.05,.18,0x57341f],
  [.018,.35,.09,.012,.075,.008,0x211b17,0,0,-.5],[-.032,.34,.09,.075,.012,.008,0x211b17,0,0,-.4],[0,.12,.08,.13,.13,.01,0x2c211a]]
// Wound in a quilt, with the end folded in and only a face showing.
function swaddle(){
  const group=new T.Group(),ball=new T.SphereGeometry(1,18,12)
  const lump=(x,y,z,w,h,l,color)=>{
    const mesh=new T.Mesh(ball,new T.MeshLambertMaterial({color}))
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,l)
    mesh.castShadow=true
    group.add(mesh)
  }
  lump(0,0,.03,.085,.078,.19,0xcdc1a8)
  lump(0,.012,.1,.066,.06,.13,0xb5a68a)
  lump(0,.012,-.14,.076,.072,.08,0xdcd2bd)
  lump(0,.045,-.15,.05,.045,.054,0xb98268)
  return group
}
const shoeParts=()=>[0,1].flatMap(k=>[[k*.13,.018,0,.085,.022,.25,straw],[k*.13,.045,.075,.08,.035,.08,0x93794a],[k*.13-.04,.05,-.02,.012,.035,.16,straw],[k*.13+.04,.05,-.02,.012,.035,.16,straw]])

// Wet earth: darker the deeper, and what came out of it thrown up all round
// except where he kneels.
function pit(){
  const disc=new T.RingGeometry(.001,.42,30,5).rotateX(-PI/2),{position}=disc.attributes,tint=[],soil=new T.Color(),deep=new T.Color(0x4e3a2b)
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i),r=Math.hypot(x,z)/.42,a=Math.atan2(z,x)
    if(r>.9) position.setXYZ(i,x*(1+.07*sin(a*7)),.012,z*(1+.07*sin(a*7)))
    soil.setHex(0xc0966c).lerp(deep,min(1,1.35*(1-r))).multiplyScalar(1+.12*sin(a*9+r*7))
    tint.push(soil.r,soil.g,soil.b)
  }
  disc.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  return disc
}
// She has strewn straw over the place, thickest where the jar is.
function strewn(){
  const parts=[],n=k=>(sin(k*91.7)*24634.63)%1*.5+.5
  for(let i=0;i<170;i++){
    const a=i*2.4,r=.92*Math.sqrt(n(i))
    parts.push([r*cos(a),.008+.012*n(i+2),r*sin(a),.009,.006,.16+.2*n(i+4),[0xd2b273,0xb8965a,0xe2c78c][i%3],6.3*n(i+9),.05*(n(i+6)-.5)])
  }
  return parts
}
function clods(){
  const list=[],matrix=new T.Matrix4(),turn=new T.Quaternion(),spin=new T.Euler(),color=new T.Color()
  const n=k=>(sin(k*127.1)*43758.55)%1*.5+.5
  for(let i=0;i<150;i++){
    // A crescent, thickest on the far side.
    const u=n(i)*2-1,a=PI*.5+u*2.35,heap=1-u*u,r=.42+.05*n(i+7)+.34*heap*n(i+3),size=.028+.05*n(i+11)**2
    const g=new T.IcosahedronGeometry(size,0),count=g.attributes.position.count
    const y=.015+.15*heap*max(0,1-Math.abs(r-.56)/.2)*n(i+5)
    g.applyMatrix4(matrix.compose(one.set(r*cos(a),y,-r*sin(a)),turn.setFromEuler(spin.set(i,2*i,3*i)),two.set(1.2,.8,1)))
    color.setHex([0xc39a70,0xa98058,0xd2ab80,0x93704e][i%4])
    g.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:count},()=>color.toArray()).flat(),3))
    list.push(g)
  }
  return mergeGeometries(list)
}

export class HollowArt{
  constructor(scene,art,field,tex){
    Object.assign(this,{scene,art,field,tex})
    this.root=new T.Group()
    scene.add(this.root)
    this.wood=new T.MeshLambertMaterial({vertexColors:true})
    this.paper=new T.MeshLambertMaterial({color:paper,side:T.DoubleSide})
    this.leaf=build(leafParts())
    this.sheet=sheet()
    this.doors=['granDoor','potDoor','wedDoor','dolDoor','farmDoor','birthDoor'].map(id=>this.door(id))
    this.rope=this.mesh(strawParts(),hollow.rope)
    this.rope.add(twisted((t,out)=>out.set(0,sagging(half*(2*t-1)),half*(2*t-1))))
    // Laid flat, with the bedding on top and the rope from the gate round both.
    this.stretcher=new T.Group()
    this.root.add(this.stretcher)
    const flat=new T.Group()
    flat.add(new T.Mesh(this.leaf,this.wood),new T.Mesh(this.sheet,this.paper))
    flat.rotation.set(PI/2,PI/2,0)
    flat.position.set(leafWide/2,-.03,-leafHigh/2)
    this.flat=flat
    this.lash=lashing()
    this.stretcher.add(flat,new T.Mesh(build([[0,.03,0,.7,.07,1.7,0x7d8488],[0,.055,-.5,.66,.06,.5,0xb0a184]]),this.wood),this.lash)
    this.baby=swaddle()
    this.root.add(this.baby)
    this.clockBox=this.mesh(clockParts())
    this.clockBox.scale.setScalar(.84)
    for(const [r,z,color] of [[.108,.079,0x9a7a3c],[.096,.082,0xcfc3a4]]){
      const dial=new T.Mesh(new T.CircleGeometry(r,28),new T.MeshLambertMaterial({color}))
      dial.position.set(0,.33,z)
      this.clockBox.add(dial)
    }
    this.jar=propMesh({kind:'jar'})
    this.hole=new T.Mesh(pit(),new T.MeshLambertMaterial({vertexColors:true}))
    this.heap=new T.Mesh(clods(),this.hole.material)
    this.heap.castShadow=this.heap.receiveShadow=this.hole.receiveShadow=true
    this.heap.position.set(hollow.jar.x,0,-hollow.jar.d)
    this.mesh(strewn(),hollow.jar).castShadow=false
    this.hole.position.set(hollow.jar.x,.02,-hollow.jar.d)
    this.pot=propMesh({kind:'cauldron'})
    flicker(this.pot,0,false)
    this.egg=new T.Mesh(new T.SphereGeometry(.028,12,9).scale(.8,1,.8),new T.MeshLambertMaterial({color:0xd9bf9c}))
    this.root.add(this.jar,this.hole,this.heap,this.pot,this.egg)
    for(const [i,[x,d]] of [[4.62,-121.6],[4.66,-108.4],[4.55,-97.3],[4.6,-97.95],[5.05,-88.5],[4.85,-80.3],[-5.5,-79.3]].entries())
      this.mesh(shoeParts(),{x,d,y:.2,yaw:(x>0?PI/2:-PI/2)+.25*sin(i*3),scale:i===4?.72:1})
    this.panes()
    this.strings()
    this.ridge()
    const shade=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),new T.MeshBasicMaterial({map:tex.glow,color:0x0b0806,transparent:true,depthWrite:false,opacity:.7}),24)
    shade.frustumCulled=false
    shade.count=0
    scene.add(shade)
    this.shade=shade
    this.rig=animalRig(scene,shade)
    const animal={y:0,stride:0,pace:0,alert:0,feed:0,look:0,turn:0,speed:0,stepLength:1}
    this.dog={...animal,dog:true,pattern:1,size:1,x:hollow.dog.x,d:hollow.dog.d,heading:-1.9,phase:.3}
    this.hen={...animal,dog:false,pattern:1,size:.92,x:0,d:0,heading:0,phase:.6}
  }
  mesh(parts,at){
    const mesh=new T.Mesh(build(parts),this.wood)
    mesh.castShadow=mesh.receiveShadow=true
    if(at){
      mesh.position.set(at.x,at.y??0,-at.d)
      mesh.rotation.y=-(at.yaw??0)
      mesh.scale.setScalar(at.scale??1)
    }
    this.root.add(mesh)
    return mesh
  }
  door(id){
    const {x,d}=hollow[id],side=Math.sign(x)
    const leaves=[-1,1].map(end=>{
      const group=new T.Group(),frame=new T.Mesh(this.leaf,this.wood),skin=new T.Mesh(this.sheet,this.paper)
      frame.castShadow=skin.castShadow=frame.receiveShadow=true
      group.add(frame,skin)
      group.position.set(x+side*.18,.04,-(d+end*leafWide))
      group.rotation.y=end>0?PI:0
      this.root.add(group)
      return {group,end}
    })
    return {id,d,leaves,open:0}
  }
  // One window behind which a lamp is lit, one with a hole in it.
  panes(){
    // The flame is low and to one side, so the paper is not one even white.
    const make=({x,d},reach=0)=>{
      const at=point(x,d),side=Math.sign(x),group=new T.Group(),w=1.36,h=1.36,sheet=new T.PlaneGeometry(w,h,10,10)
      const {position}=sheet.attributes,tint=[]
      for(let i=0;i<position.count;i++){
        const far=Math.hypot(position.getX(i)-reach,(position.getY(i)+.3)*1.15),v=.2+.8*Math.exp(-far*far*2.1)
        tint.push(v,v*v**.32,v*v**.8)
      }
      sheet.setAttribute('color',new T.Float32BufferAttribute(tint,3))
      const skin=new T.Mesh(sheet.rotateY(PI/2),new T.MeshBasicMaterial({color:0x2b2822,side:T.DoubleSide,vertexColors:true}))
      const frame=new T.Mesh(build(windowParts(w,h)),this.wood)
      frame.rotation.y=side>0?0:PI
      group.add(frame,skin)
      group.position.set(at.x-side*.05,1.62,-at.d)
      this.root.add(group)
      return {group,skin,halo:this.art.glow(at.x-side*.35,1.5,at.d,2.8,0xff9a40,0)}
    }
    // Exactly over the lattice that the house was built with.
    this.wed=make(point(5.78,-95.816),.2)
    this.farm=make(point(5.98,-78.754),-.2)
    const hole=new T.Mesh(new T.CircleGeometry(.055,14).rotateY(-PI/2),new T.MeshBasicMaterial({color:0x050404,side:T.DoubleSide}))
    hole.position.set(6.21,1.22,-(hollow.pane.d+.08))
    this.root.add(hole)
    this.flames=[lamps.wed,lamps.farm,lamps.birth,lamps.coals].map((at,i)=>({at,full:i>1?.5:1,power:0,halo:this.art.glow(at.x,at.y,at.d,i>1?.8:1.5,i>1?0xff7030:0xffb45e,0),core:this.art.glow(at.x,at.y+.02,at.d,.2,i>1?0xff9048:0xfff0c0,0)}))
    // The far-off light that is still burning when everybody else has gone.
    this.beacon=this.art.glow(hollow.farmWindow.x-1,1.75,hollow.farmWindow.d,1.6,0xffa24a,0)
  }
  strings(){
    const cord=new T.LineBasicMaterial({color:0xc9b88c}),pale=new T.MeshLambertMaterial({color:0xd8c89c})
    const line=n=>{
      const mesh=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)),cord)
      mesh.frustumCulled=false
      mesh.visible=false
      this.root.add(mesh)
      return mesh
    }
    // Out of the window, over the sill, with a loop at the end to get hold of.
    this.toe=new T.Group()
    this.toe.add(new T.Mesh(new T.CylinderGeometry(.009,.009,.46,6).translate(0,-.23,0),pale),new T.Mesh(new T.TorusGeometry(.05,.01,6,16).rotateY(PI/2).translate(0,-.5,0),pale),
      new T.Mesh(new T.CylinderGeometry(.009,.009,.2,6).rotateZ(PI/2).translate(.1,0,0),pale))
    this.toe.position.set(5.8,1.24,-hollow.string.d)
    this.root.add(this.toe)
    this.file=line(56)
    this.lampLine=line(24)
    this.swing=this.art.glow(lanternPost.x,1.7,lanternPost.d,3.4,0xffb060,0)
  }
  // A dark line above the roofs, and on it a string of lights that grows. Both
  // are farther off than the eye can tell, so they travel with it.
  ridge(){
    const shape=[],index=[],n=90,reach=196
    this.crest=az=>.205+.034*sin(az*3.1+.6)+.017*sin(az*7.7)+.006*sin(az*19)
    for(let i=0;i<n;i++){
      const a=-1.35+i/(n-1)*2.7,h=this.crest(a)*(1-.35*max(0,Math.abs(a)-.85))
      shape.push(sin(a)*reach,Math.tan(h)*reach,-cos(a)*reach,sin(a)*reach,-14,-cos(a)*reach)
      if(i) index.push(i*2-2,i*2-1,i*2,i*2-1,i*2+1,i*2)
    }
    const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(shape,3))
    geometry.setIndex(index)
    this.hill=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x0b111b,fog:false,side:T.DoubleSide,depthWrite:false}))
    this.hill.renderOrder=-9
    this.count=36
    const lights=new T.BufferGeometry()
    for(const name of ['position','color']) lights.setAttribute(name,new T.BufferAttribute(new Float32Array(this.count*3),3).setUsage(T.DynamicDrawUsage))
    this.lights=new T.Points(lights,new T.PointsMaterial({map:this.tex.glow,size:3.3,vertexColors:true,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}))
    this.lights.renderOrder=-8
    this.hill.frustumCulled=this.lights.frustumCulled=false
    this.far=new T.Group()
    this.far.add(this.hill,this.lights)
    this.scene.add(this.far)
    // The sky over a village that is burning.
    // Low and wide, brightest where the roofs are, and gone before it is a shape.
    this.sky=[[120,30,0xff7a24,.2],[52,15,0xff9a3c,.34]].map(([w,h,color,full])=>{
      const glow=this.art.glow(0,1.5,-92,1,color,0)
      glow.scale.set(w,h,1)
      glow.renderOrder=-7
      return {glow,full}
    })
  }
  // The lamp in here that is nearest to him, for the one light there is to lend.
  nearest(p){
    let best=null
    for(const {at,power} of this.flames){
      const range=distance(at,p)
      if(power>.05 && range<26 && !(best?.range<range)) best={x:at.x,d:at.d,y:at.y+.15,power,range}
    }
    return best
  }
  // Things people hold are hung on the hands, heads and backs they really have.
  body(a){
    const obj=a && this.actors?.get(a)?.obj
    return obj?.visible && obj.userData.palm && obj.userData.head?obj.userData:null
  }
  between(body,mesh,yaw,up=0){
    body.palm(-1,-.34,one)
    body.palm(1,-.34,two)
    mesh.position.copy(one).add(two).multiplyScalar(.5)
    mesh.position.y+=up
    mesh.rotation.set(0,PI-yaw,0,'YXZ')
  }
  sync(game,dt,still,actors){
    this.actors=actors
    const {ops}=game,facts=ops?.facts,shown=game.index===7 && !!facts
    this.root.visible=this.far.visible=shown
    if(!shown) return
    const t=game.clock,beat=still?1:.93+.05*sin(t*9.1)+.04*sin(t*23)
    this.drawDoors(ops,facts,dt)
    this.drawBundles(game,facts,dt)
    this.drawLights(game,facts,dt,beat,still)
    this.drawStrings(game,facts)
    this.drawRidge(game,facts,dt,still)
    this.drawAnimals(game,facts,dt)
  }
  drawDoors(ops,facts,dt){
    for(const door of this.doors){
      const thing=ops.thing(door.id)
      door.open=ease(door.open,Number(!thing || ['open','broken'].includes(thing.state)),dt,4.4)
      for(const {group,end} of door.leaves){
        // They run in a groove behind the wall, out of everybody's way.
        group.position.z=-(door.d+end*leafWide*(1+.96*door.open))
        // One leaf of hers has gone with her.
        group.visible=!(door.id==='birthDoor' && facts.offDoor && end>0)
      }
    }
    this.rope.visible=!facts.rope
  }
  drawBundles(game,facts,dt){
    const {ops,clock:t}=game,her=ops.who('birth'),{door}=facts,{field}=this
    this.stretcher.visible=!!door && !!her && !her.hidden
    if(this.stretcher.visible){
      this.stretcher.position.set(door.x,field.ground(door)+door.lift,-door.d)
      this.stretcher.rotation.y=PI-door.yaw
      this.lash.visible=!!facts.lashed
    }
    const holds=this.body(her)
    this.baby.visible=!!holds && !her.hidden && !!facts.woke
    if(this.baby.visible){
      // Across her, in the crook of one arm.
      this.between(holds,this.baby,her.yaw,.055)
      this.baby.rotation.set(-.12,PI/2-her.yaw,.1+.012*sin(t*1.3),'YXZ')
    }
    const groom=ops.who('groom'),full=facts.porters>=.5 && !facts.dawn,his=this.body(groom)
    this.clockBox.visible=facts.clock==='left' || !!his && !!facts.woke && !!facts.wedOut && !groom.hidden
    if(facts.clock==='left'){
      this.clockBox.position.set(5.05,.2,98.7)
      this.clockBox.rotation.set(0,-PI/2,0)
    }else if(this.clockBox.visible){
      if(full){
        // On his back when his hands are full.
        his.back.localToWorld(this.clockBox.position.set(0,.02,-.2))
        his.back.getWorldQuaternion(this.clockBox.quaternion)
        this.clockBox.rotateY(PI)
      }else if(facts.porters===2 && groom.still?.x!==undefined && !groom.path?.length){
        this.clockBox.position.set(groom.x+.42*cos(groom.yaw),field.ground(groom)+.03,-(groom.d-.42*sin(groom.yaw)))
        this.clockBox.rotation.set(0,PI-groom.yaw,0)
      }else this.between(his,this.clockBox,groom.yaw,-.16)
    }
    // A lid in the straw, then a shoulder, then forty years of weight.
    const dug=facts.dug??0
    this.jarY=ease(this.jarY??-.52,-.52+.078*dug,dt,3)
    this.jar.visible=!facts.jarUp
    this.jar.position.set(hollow.jar.x,this.jarY,-hollow.jar.d)
    this.hole.visible=this.heap.visible=dug>0
    this.hole.scale.setScalar(.72+.084*dug)
    this.heap.scale.set(.8+.04*dug,.4+.13*dug,.8+.04*dug)
    // He ran out of hands.
    const lee=ops.who('lee')
    const under=this.body(lee)
    this.pot.visible=!!facts.hat && !!lee?.hp && !facts.dawn && !!under
    if(this.pot.visible){
      under.head.localToWorld(this.pot.position.set(0,.315,-.01))
      under.head.getWorldQuaternion(this.pot.quaternion)
      this.pot.rotateX(PI+.08)
      this.pot.scale.setScalar(.6)
    }
    const boy=ops.who('dol'),small=this.body(boy)
    this.egg.visible=!!facts.dawn && facts.cue?.egg>2 && !!small
    if(this.egg.visible) small.palm(1,-.36,this.egg.position)
    if(facts.chalk && !this.slate) this.slate=this.step()
    if(this.slate){
      this.slate.mesh.visible=!!facts.dawn
      const count=facts.chalked?chani.length:game.lesson?.paths===chani?game.lesson.count:0
      if(count!==this.slate.count) this.slate.write(count)
    }
  }
  // His name on a stone, as large as a hand can make it.
  step(){
    const canvas=document.createElement('canvas')
    canvas.width=640
    canvas.height=280
    const map=new T.CanvasTexture(canvas),at=point(129.6,-31.9),ctx=canvas.getContext('2d')
    map.colorSpace=T.SRGBColorSpace
    const mesh=new T.Mesh(new T.PlaneGeometry(1.2,.525).rotateX(-PI/2),new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
    mesh.position.set(at.x,this.field.ground(at)+.13,-at.d)
    this.mesh([[0,.05,0,1.5,.14,.8,0x8a857b],[.06,.03,.02,1.6,.1,.9,0x76716a]],at)
    this.root.add(mesh)
    const slate={mesh,count:-1,write(count){
      slate.count=count
      ctx.clearRect(0,0,640,280)
      ctx.lineCap=ctx.lineJoin='round'
      ctx.strokeStyle='#f3ecd8'
      ctx.lineWidth=13
      for(const [,x,y,...rest] of chani.slice(0,count)){
        ctx.beginPath()
        ctx.moveTo(x,y)
        for(let i=0;i<rest.length;i+=2) ctx.lineTo(rest[i],rest[i+1])
        ctx.stroke()
      }
      map.needsUpdate=true
    }}
    slate.write(0)
    return slate
  }
  drawLights(game,facts,dt,beat,still){
    const burn=facts.burning?facts.burn??0:0
    const wanted=[facts.wedLamp===1,!!facts.woke && facts.farmer!=='came' && !(burn>.5) && !facts.dawn,
      // A brazier with the ash raked over it. Nobody sees it until the door is open.
      !!facts.birthOpen && !facts.whistled && !facts.dawn,!!facts.wedOut && facts.wedOut!=='gone']
    this.flames.forEach((flame,i)=>{
      flame.power=ease(flame.power,Number(wanted[i])*flame.full,dt,i===1||i===2?2:5)
      flame.halo.material.opacity=.42*flame.power*beat
      flame.core.material.opacity=.9*flame.power
    })
    const lit=(pane,power)=>{
      pane.group.visible=power>.01
      pane.skin.material.color.setRGB(.02+.92*power*beat,.021+.5*power*beat,.024+.17*power*beat)
      pane.halo.material.opacity=.4*power*beat
    }
    const [young,old]=this.flames.map(flame=>flame.power)
    lit(this.wed,young)
    lit(this.farm,old)
    this.beacon.material.opacity=distance(game.p,hollow.farmWindow)>20?.7*old*beat:0
    // Eleven roofs, one after another.
    const roofs=this.field.hollow?.fires??[]
    roofs.forEach((source,i)=>{source.lit=!facts.dawn && burn*roofs.length*1.15>i+.4})
    for(const {glow,full} of this.sky) glow.material.opacity=facts.dawn?0:full*min(1,burn*1.3)*(still?1:.92+.05*sin(game.clock*3.1)+.04*sin(game.clock*7.7))
  }
  drawStrings(game,facts){
    const {ops,p,clock:t}=game,since=t-(facts.tug??-9)
    this.toe.visible=!facts.string
    this.toe.position.y=1.24-(since>0&&since<.6?.12*sin(since/.6*PI):0)
    // From wrist to wrist, slack enough to walk in.
    const {file}=ops
    this.file.visible=!!facts.wrist && !!file.length && !facts.dawn
    if(this.file.visible) this.sag(this.file,[p,...file].map((a,i)=>({x:a.x+.22*cos(a.yaw),d:a.d-.22*sin(a.yaw),y:this.field.ground(a)+(i?.78-.3*(a.duck||0):.95-.3*p.crouch)})),7,.16)
    const swing=facts.swing||0,sway=swing*sin(t*6.2),knot=point(102.4,29.4)
    this.lampLine.visible=!!facts.wrist && facts.lantern===2 && !facts.dawn
    if(this.lampLine.visible) this.sag(this.lampLine,[{x:lanternPost.x+.3*sway,d:lanternPost.d,y:1.6},distance(p,knot)<4?{x:p.x,d:p.d,y:1.05}:{...knot,y:.4}],23,swing?.1:1.1)
    this.swing.material.opacity=swing>.02 && ops.thing('lure')?.state!=='broken'?.55*min(1,swing*3):0
    this.swing.position.set(lanternPost.x+.42*sway,1.65+.1*Math.abs(sway),-lanternPost.d)
  }
  sag(line,points,steps,drop){
    const {array}=line.geometry.attributes.position
    let n=0
    for(let i=1;i<points.length;i++) for(let k=i>1?1:0;k<=steps && n*3<array.length;k++,n++){
      const a=points[i-1],b=points[i],u=k/steps
      array[n*3]=a.x+(b.x-a.x)*u
      array[n*3+1]=max(.06,a.y+(b.y-a.y)*u-drop*4*u*(1-u))
      array[n*3+2]=-(a.d+(b.d-a.d)*u)
    }
    line.geometry.setDrawRange(0,n)
    line.geometry.attributes.position.needsUpdate=true
  }
  drawRidge(game,facts,dt,still){
    const r=facts.ridge,{p,clock:t}=game
    this.far.visible=!!r && !!facts.night && p.d<-20
    if(!this.far.visible) return
    this.far.position.set(p.x,p.y+this.field.ground(p),-p.d)
    const {position,color}=this.lights.geometry.attributes
    // Walking lamps bob and swing. When they stop to listen, all of it stops.
    this.gait=ease(this.gait??1,Number(!(r.hush>0)),dt,9)
    this.walked=(this.walked??0)+(still?0:dt*this.gait)
    const many=13+Math.round(min(1,r.u*1.25)*18),head=.12+.88*r.u,length=.2+.36*r.u,reach=192
    for(let i=0;i<this.count;i++){
      const s=head-i/many*length,az=-.34+s*.58+.004*sin(i*5.3)
      // Along the crest at first, then down this side of it.
      const h=this.crest(az)*(1-.82*max(0,(s-.5)/.5)**1.25)-.012+.0016*sin(this.walked*5.6+i*2.1)
      position.setXYZ(i,sin(az)*reach+.5*sin(this.walked*2.8+i),Math.tan(h)*reach,-cos(az)*reach)
      const glow=i<many && s>0?(.62+.2*sin(i*7.7))*(.9+.1*sin(this.walked*6+i*3))*min(1,s*30)*(1-max(0,s-.94)/.06):0
      color.setXYZ(i,glow,glow*.62,glow*.26)
    }
    position.needsUpdate=color.needsUpdate=true
  }
  drawAnimals(game,facts,dt){
    this.rig.reset()
    this.shade.count=0
    const {ops,p,clock:t}=game,{dog,hen,field}=this,farmer=ops.who('farmer'),boy=ops.who('dol')
    const draw=a=>{
      const range=distance(a,p)
      if(range<28) this.rig.draw(a,t,range<9,range,t)
      this.shade.instanceMatrix.needsUpdate=true
    }
    const came=facts.farmer==='came' && farmer?.hp
    if(facts.woke && (came || !facts.burning)){
      const c=cos(farmer.yaw),s=sin(farmer.yaw),to=came?point(farmer.x-.9*c-.5*s,farmer.d+.9*s-.5*c):dog
      const was=point(dog.x,dog.d),gap=distance(dog,to)
      if(gap>14) Object.assign(dog,{x:to.x,d:to.d})
      else if(gap>.4 && dt){
        const step=min(gap,dt*min(4.4,1+gap*1.4))
        dog.x+=(to.x-dog.x)/gap*step
        dog.d+=(to.d-dog.d)/gap*step
      }
      const range=distance(dog,p),look=gap>.5?Math.atan2(to.x-was.x,to.d-was.d):range<9?Math.atan2(p.x-dog.x,p.d-dog.d):dog.heading
      dog.turn=max(-4,min(4,Math.atan2(sin(look-dog.heading),cos(look-dog.heading))*3))
      dog.heading+=dog.turn*(dt||0)
      dog.y=field.ground(dog)
      dog.speed=dt?min(4.4,distance(dog,was)/dt):0
      dog.pace=ease(dog.pace,min(1,dog.speed/2.2),dt)
      dog.alert=ease(dog.alert,facts.dog==='calm'?.1:range<7?1:.2,dt,3)
      if(dt && gap<=14) advanceFeet(dog,dog.x-was.x,dog.d-was.d,dog.turn*dt,dt)
      draw(dog)
    }
    // Buttoned in to the neck, nothing shows. Otherwise she has a look round.
    if(facts.henAt && !facts.dawn) draw(Object.assign(hen,facts.henAt,{y:0,heading:1.2,feed:.6,alert:.2,size:.92}))
    else if(boy?.hp && !boy.hidden && (facts.hen===1 || facts.hen===1.5 || facts.hen && facts.dawn)){
      const chest=this.body(boy)?.back.localToWorld(one.set(0,.06,.1))
      if(chest) draw(Object.assign(hen,{x:chest.x,d:-chest.z,y:chest.y-.14,heading:boy.yaw+.35,feed:0,alert:facts.cluck===1?1:.35,look:.5*sin(t*1.7),size:.68}))
    }
  }
}
