import * as T from 'three'
import {SetArt} from './setArt.js'
import {hideMaterial,ox as figure} from './oxBody.js'
import {clamp,distance,point} from './field.js'
import {climate} from './nature.js'
import {restingRifle} from './cast.js'
import {arms,barrier,bed,boots,cows,height,hooves,hurdles,medic,naps,onRun,rubs,streamX,straws,tents} from './bivouacPlaces.js'

// Nureongi, two of her colleagues, the captain's lamp-lit tent and everything
// that hangs, stands or leans in the way between it and the gully.
const facts=game=>game.ops?.facts??{}
const ease=(now,to,dt)=>Math.abs(to-now)<.004?to:now+(to-now)*(1-Math.exp(-dt*5))
let raised=0
const rows=(n,make)=>Array.from({length:n},(_,i)=>make(i))
const oak=0x74543a,pale=0x8f6d4b,dark=0x4a3626

const shirt=(x,color,k=1)=>[[x,1.62,0,.52*k,.66*k,.03,color],[x-.36*k,1.78,0,.26*k,.24*k,.028,color,0,0,.3],[x+.36*k,1.78,0,.26*k,.24*k,.028,color,0,0,-.3]]
const looks={
  crate:[[0,.26,0,.72,.52,.52,pale],[0,.26,.262,.74,.06,.02,dark],[0,.42,.262,.74,.05,.02,dark],[.1,.62,-.02,.5,.2,.4,oak,.3]],
  pots:[[0,.18,0,.44,.34,.44,0x2e2c2a,0,0,0,14],[.42,.13,.16,.32,.25,.32,0x35322f,0,0,0,14],[.1,.41,.02,.3,.16,.3,0x3a3632,0,.1,0,12],[-.4,.1,.2,.26,.18,.26,0x4a443c,0,0,.4,12]],
  rope:[[-.5,.4,0,.05,.82,.05,dark,0,0,.2],[.5,.4,0,.05,.82,.05,dark,0,0,-.2],[0,.62,0,1.1,.025,.025,0xb69a69]],
  // Three rifles leaning on each other, as they are taught to.
  stack:rows(3,i=>[.16*Math.cos(i*2.1),.6,.16*Math.sin(i*2.1),.045,1.28,.045,dark,0,.2*Math.sin(i*2.1),-.2*Math.cos(i*2.1)]).concat([[0,.95,0,.16,.05,.16,0x6b5a3a]]),
  rocks:[[0,.2,0,.8,.5,.66,0x6c685f,.4,.2,.1,7],[.4,.12,.3,.46,.3,.4,0x777269,1.1,0,.2,6],[-.4,.1,-.2,.4,.26,.36,0x625e56,.2,.1,0,6]],
  line:[[0,2.06,0,5,.022,.022,0xb69a69],...shirt(-1.6,0xb9b19a),...shirt(-.55,0xa7a083,.94),[.35,1.66,0,.34,.7,.03,0x9a9274],[1,1.6,0,.6,.8,.026,0xcfc6ae],...shirt(1.85,0xb2aa90)],
  branch:[[2.5,1.6,0,.34,3.4,.34,0x4c3a2a,0,0,0,9],[.6,2.42,.05,3.9,.17,.17,0x523f2d,0,0,.05,7],[-.4,2.5,-.1,1.5,.07,.07,0x523f2d,.5,0,.2,6],
    ...rows(16,i=>[-1.3+.21*i,2.36+.16*Math.sin(i*2.4),.3*Math.sin(i*1.7),.36,.1,.3,i%3?0x3d4a2c:0x4a5733,i,.3,.4*Math.sin(i)])]
}
const beam=(x,y,d,w,h,l,color,yaw=0,pitch=0,roll=0)=>[x,y,d,w,h,l,color,yaw,pitch,roll]
const sets=[
  ...hurdles.filter(h=>h.kind!=='pole').map((h,i)=>({id:'hurdle'+i,far:h.kind==='branch'?60:46,parts:looks[h.kind],look:['crate','stack'].includes(h.kind)?'wood':'matte',at(game){
    const f=facts(game),at=onRun(h.s,h.kind==='line'||h.kind==='branch'?0:h.o),hit=f.ride?.hit.includes(h.s) && f.ride.s>h.s-1
    // What has been ridden into lies where it was thrown.
    if(!hit || h.kind==='branch') return at
    return h.kind==='line'?{...at,y:-1.35,roll:.1}:{...at,yaw:at.yaw+.8,roll:h.kind==='rocks'?0:1.2,y:h.kind==='rocks'?0:.1}
  }})),
  // The pole across the road goes up on its own weight.
  {id:'barrier',far:60,look:'wood',parts:[beam(barrier.w/2,0,0,barrier.w,.11,.11,0xb8ab90),...rows(5,i=>beam(.8+1.5*i,0,0,.5,.116,.116,0x7a2f22)),beam(-.35,0,0,.5,.3,.3,0x57534c)],
    at:game=>({x:barrier.x-barrier.w/2,d:barrier.d,y:1.12,yaw:0,roll:raised})},
  {id:'boots',far:18,parts:[-1,1].flatMap(s=>[[s*.13,.2,0,.03,.42,.03,pale],[s*.13,.5,.01,.1,.34,.12,0x3a2f27,0,0,0,9],[s*.13,.68,.07,.095,.09,.26,0x33291f,0,.12]]),at:game=>facts(game).boots?null:{...boots,yaw:.6}},
  {id:'dung',far:16,parts:rows(6,i=>[.09*Math.sin(i*2.4),.03+.02*(i%2),.09*Math.cos(i*2.1),.17,.06,.15,0x3d3222,i,0,0,9]),at:game=>['count','tracks'].includes(game.objective?.event)?{x:-2.9,d:31.6}:null},
  {id:'tin',far:14,parts:[[0,.09,0,.34,.18,.24,0xb9b3a2],[0,.1,.122,.1,.03,.01,0x9c2a20],[0,.1,.122,.03,.1,.01,0x9c2a20],[0,.19,0,.35,.02,.25,0x8e8877]],at:game=>facts(game).box?null:{x:medic.x-.42,d:medic.d+.55,yaw:.5}},
  {id:'bag',far:14,parts:[[0,.1,0,.32,.2,.26,0x9a8a66,0,0,0,9],[0,.22,0,.1,.08,.1,0x867650,0,0,0,8]],at:game=>facts(game).box?{x:medic.x-.42,d:medic.d+.55,yaw:.5}:null}
]

// He leans, he dips, he writes. It is only ever a shadow on the wall.
function writer(c,w,h,t,shown){
  const lamp=c.createRadialGradient(w*.62,h*.62,4,w*.55,h*.55,w*.7)
  lamp.addColorStop(0,'#ffe6b0')
  lamp.addColorStop(.35,'#eebd74')
  lamp.addColorStop(1,'#5b4428')
  c.globalAlpha=1
  c.fillStyle=lamp
  c.fillRect(0,0,w,h)
  c.strokeStyle='rgba(60,42,24,.4)'
  c.lineWidth=2
  for(const x of [.25,.5,.75]){c.beginPath();c.moveTo(w*x,0);c.lineTo(w*x,h);c.stroke()}
  if(!shown) return
  const dip=t%7>6,stroke=dip?0:(t*1.3)%1,row=Math.floor(t/2.3)%5
  const hx=w*(.6-.022*row)+(dip?w*.09:0),hy=h*(.66+.12*stroke)-(dip?h*.03:0)
  c.fillStyle=c.strokeStyle='rgba(28,18,10,.86)'
  c.lineCap=c.lineJoin='round'
  // Back, shoulder, head bent forward.
  c.beginPath()
  c.moveTo(w*.2,h)
  c.bezierCurveTo(w*.18,h*.62,w*.24,h*.44,w*.34,h*.42)
  c.bezierCurveTo(w*.42,h*.42,w*.46,h*.56,w*.45,h)
  c.fill()
  c.beginPath()
  c.ellipse(w*.4,h*(.3+.006*Math.sin(t)),w*.062,h*.12,.35,0,7)
  c.fill()
  // The spectacles stand clear of his face. One side is all that shows.
  c.lineWidth=2.4
  c.beginPath()
  c.ellipse(w*.465,h*.315,w*.017,h*.032,0,0,7)
  c.stroke()
  c.lineWidth=w*.05
  c.beginPath()
  c.moveTo(w*.38,h*.52)
  c.lineTo(w*.46,h*.8)
  c.lineTo(hx-w*.02,hy+h*.05)
  c.stroke()
  // The hand, and the brush upright in it.
  c.beginPath()
  c.ellipse(hx,hy+h*.03,w*.026,h*.036,.3,0,7)
  c.fill()
  c.lineWidth=3
  c.beginPath()
  c.moveTo(hx+w*.004,hy+h*.12)
  c.lineTo(hx+w*.012,hy-h*.16)
  c.stroke()
  c.fillRect(w*.44,h*.86,w*.42,h*.04)
  c.fillRect(w*.7,h*.7,w*.03,h*.16)
}

// The two of them on the closed flap, in metres from the foot of the tent pole.
// One walks up and down and the other one writes. talk is who has the word.
function council(c,w,h,t,{talk,door=0}){
  c.setTransform(1,0,0,1,0,0)
  c.globalAlpha=1
  const lamp=c.createRadialGradient(w*.6,h*.66,3,w*.52,h*.62,w*.62)
  lamp.addColorStop(0,'#ffe9b8')
  lamp.addColorStop(.3,'#f0bf78')
  lamp.addColorStop(1,'#5b4428')
  c.fillStyle=lamp
  c.fillRect(0,0,w,h)
  c.setTransform(w/4.1,0,0,-h/2.35,w/2,h)
  c.lineCap=c.lineJoin='round'
  const line=(width,...points)=>{
    c.lineWidth=width
    c.beginPath()
    for(const [x,y] of points) c.lineTo(x,y)
    c.stroke()
  }
  const blob=(x,y,rx,ry,turn=0)=>{c.beginPath();c.ellipse(x,y,rx,ry,turn,0,7);c.fill()}
  // First the soft edge, then the shadow.
  for(const [alpha,grow] of [[.2,.06],[.28,.035],[.42,.015],[.7,0]]){
    c.fillStyle=c.strokeStyle='rgba(26,16,9,'+alpha+')'
    // At the table, bent over the list.
    const dip=t%7>6?1:0,row=.03*(Math.floor(t/2.3)%5),stroke=dip?0:(t*1.3)%1,nod=talk==='clerk'?.03*Math.sin(t*9):.01*Math.sin(t)
    c.beginPath()
    c.moveTo(-1.36-grow,0)
    c.bezierCurveTo(-1.4-grow,.5,-1.26-grow,.8+grow,-1.02,.82+grow)
    c.bezierCurveTo(-.84+grow,.82,-.8+grow,.5,-.82+grow,0)
    c.fill()
    // Neck, skull, the knob at the back, a nose, and spectacles standing clear of it.
    line(.1+grow,[-1.03,.82],[-.96,.98+nod])
    blob(-.95,1.05+nod,.098+grow,.125+grow,-.35)
    line(.07+grow,[-.9,.96+nod],[-.86,.94+nod])
    line(.03+grow,[-.86,1.04+nod],[-.825,1+nod])
    line(.012+grow*.4,[-.89,1.07+nod],[-.81,1.055+nod],[-.8,1.02+nod])
    line(.11+grow,[-1,.7],[-.84,.4],[-.62+row+.1*dip,.5+.05*stroke])
    line(.022+grow*.4,[-.6+row+.1*dip,.42+.05*stroke],[-.57+row+.1*dip,.7+.05*stroke])
    c.fillRect(-.9-grow,.32-grow,.72+2*grow,.06+2*grow)
    // Cap, collar, both hands behind him. He turns at the end of every length.
    const walk=t*.55,x=door?.1:.3+.24*Math.sin(walk),way=door?-1:Math.cos(walk)>0?1:-1,k=door?1.16:1,bob=door?0:.012*Math.abs(Math.sin(t*3.4))
    const at=(u,v)=>[x+u*way*k,v*k+bob],step=door?0:.13*Math.sin(t*3.4)*Math.abs(Math.cos(walk))
    c.beginPath()
    for(const [u,v] of [[-.17,.62],[-.2,.95],[-.15,1.24],[-.06,1.33],[.07,1.33],[.15,1.22],[.17,.95],[.19,.62]]) c.lineTo(...at(u+Math.sign(u)*grow,v))
    c.fill()
    for(const s of [-1,1]) line(.13+grow,at(.05*s,.7),at(.05*s+step*s*.6,.36),at(.05*s+step*s,.03))
    blob(...at(.01,1.43),.09*k+grow,.115*k+grow)
    line(.028+grow,at(.09,1.44),at(.118,1.405))
    line(.04+grow,at(.05,1.34),at(.075,1.345))
    // His sword hangs behind his left leg and swings a little late.
    line(.03+grow,at(-.12,.8),at(-.3-.03*Math.sin(t*3.4-.6),.2))
    c.beginPath()
    for(const [u,v] of [[-.115,1.49],[-.125,1.58],[.1,1.6],[.115,1.51],[.2,1.465],[.1,1.48]]) c.lineTo(...at(u,v))
    c.fill()
    // When he speaks, the hand comes out in front and says it again.
    if(talk==='captain') line(.075+grow,at(.08,1.2),at(.24,1),at(.4,1.14+.07*Math.sin(t*7)))
    else line(.075+grow,at(-.1,1.2),at(-.23,.98),at(-.1,.86))
  }
  c.setTransform(1,0,0,1,0,0)
  // Where the two halves lap over each other, and the tapes that tie them.
  c.strokeStyle='rgba(50,34,18,.6)'
  c.lineWidth=2.5
  c.beginPath();c.moveTo(w*.5,0);c.lineTo(w*.5,h);c.stroke()
  for(const y of [.36,.58,.8]) c.strokeRect(w*.488,h*y,w*.024,2)
}

const up=new T.Vector3(0,1,0),from=new T.Vector3(),to=new T.Vector3(),end=new T.Vector3()
export class OxCamp extends SetArt {
  constructor(scene,tex,field){
    super(scene,tex,sets)
    this.field=field
    // A clear night. They can see their breath, and each other.
    climate.rain=0
    const {quality=1}=scene.userData
    this.coat=hideMaterial(quality,tex)
    const brown=hideMaterial(quality,tex,0xa98a72)
    this.ox=figure(this.coat)
    this.others=cows.map(at=>{
      const cow=figure(brown)
      cow.root.position.set(at.x,height(at.x,at.d),-at.d)
      cow.root.rotation.y=Math.PI-at.yaw
      return cow
    })
    for(const {root} of [this.ox,...this.others]){
      root.traverse(node=>{node.castShadow=node.receiveShadow=true})
      scene.add(root)
    }
    const brass=new T.MeshPhongMaterial({color:0x9a7a35,specular:0xd8b868,shininess:40})
    this.bell=new T.Mesh(new T.CylinderGeometry(.045,.07,.12,12),brass)
    this.straw=new T.Group()
    for(let i=0;i<9;i++){
      const blade=new T.Mesh(new T.BoxGeometry(.012,.13,.008),new T.MeshLambertMaterial({color:0xcfae62}))
      blade.position.set(.03*Math.sin(i*2.4),-.09,.03*Math.cos(i*2.4))
      blade.rotation.set(.3*Math.sin(i),0,.35*Math.cos(i*1.7))
      this.straw.add(blade)
    }
    this.bell.add(this.straw)
    this.bell.position.set(0,.86,1.02)
    this.ox.root.add(this.bell)
    this.halter=new T.Group()
    const strand=new T.CylinderGeometry(.013,.013,1,6),hemp=new T.MeshLambertMaterial({color:0xb39a68})
    for(let i=0;i<8;i++) this.halter.add(new T.Mesh(strand,hemp))
    scene.add(this.halter)
    this.lodge()
    this.prints()
    this.stacks()
    this.bedding()
    this.brook()
    this.covers=['deokjae',...Object.keys(naps)].map(id=>({id,at:naps[id]??bed,mesh:this.blanket(id==='deokjae'?0x6a5140:0x6d6a55)}))
  }
  // Nobody holds a rifle at a fire. Three and three, leaning on each other.
  stacks(){
    for(const [k,at] of arms.entries()) for(let i=0;i<3;i++){
      const a=k+i*2*Math.PI/3,root=new T.Group(),rifle=restingRifle()
      rifle.rotation.x=-.19
      root.add(rifle)
      root.position.set(at.x+.23*Math.sin(a),height(at.x,at.d),-at.d+.23*Math.cos(a))
      root.rotation.y=a
      this.scene.add(root)
    }
  }
  // Straw, as a low mound with loose stalks lying every way on top of it.
  bedding(){
    const stalk=new T.BoxGeometry(.0075,.005,.32,1,1,3),{position}=stalk.attributes
    for(let i=0;i<position.count;i++) position.setY(i,position.getY(i)-.35*position.getZ(i)**2)
    const list=straws(),count=list.reduce((sum,{l,w,h})=>sum+Math.round(l*w*(170+900*h)),0)
    const mesh=new T.InstancedMesh(stalk,new T.MeshLambertMaterial(),count),m=new T.Matrix4(),q=new T.Quaternion(),turn=new T.Quaternion(),size=new T.Vector3(),tone=new T.Color()
    const mound=new T.SphereGeometry(1,20,9,0,Math.PI*2,0,Math.PI/2),under=new T.MeshLambertMaterial({color:0x7d6636})
    let n=0,seed=77
    const rng=()=>(seed=seed*16807%2147483647)/2147483647
    for(const {x,d,yaw,l,w,h} of list){
      const s=Math.sin(yaw),c=Math.cos(yaw),flat=h<.1,below=new T.Mesh(mound,under)
      below.position.set(x,height(x,d)-.02,-d)
      below.rotation.y=-yaw
      below.scale.set(w*(flat?.42:.5),h*.86,l*(flat?.42:.5))
      below.receiveShadow=true
      this.scene.add(below)
      for(let i=Math.round(l*w*(170+900*h));i>0;i--){
        const a=rng()*7,r=Math.sqrt(rng())*(rng()<.12?1.25:1),u=Math.cos(a)*r*w/2,v=Math.sin(a)*r*l/2
        const px=x+v*s+u*c,pd=d+v*c-u*s,rise=h*Math.sqrt(Math.max(0,1-r*r))
        q.setFromAxisAngle(up,rng()*6.3).multiply(turn.setFromAxisAngle(size.set(1,0,0),(rng()-.5)*(flat?.35:1.1)))
        mesh.setMatrixAt(n,m.compose(from.set(px,height(px,pd)+rise+.012+.03*rng(),-pd),q,size.set(1,1,.6+.9*rng())))
        mesh.setColorAt(n++,tone.set(rng()<.3?0xd9bd78:rng()<.5?0xa98a4a:0xc4a45c).multiplyScalar(.75+.35*rng()))
      }
    }
    mesh.count=n
    mesh.frustumCulled=false
    mesh.receiveShadow=true
    this.scene.add(mesh)
  }
  // The stream has not frozen. It is a black thing that the moon breaks on.
  brook(){
    const rows=120,first=57,last=110.5,at=[],uv=[],index=[]
    for(let i=0;i<=rows;i++){
      const d=first+(last-first)*i/rows,x=streamX(d),y=height(x,d)+.13
      for(const s of [-1,1]){
        at.push(x+s*1.12,y,-d)
        uv.push(s,d)
      }
      if(i) index.push(2*i-2,2*i-1,2*i,2*i-1,2*i+1,2*i)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(at,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(index)
    g.computeVertexNormals()
    this.flow={value:0}
    const water=new T.MeshStandardMaterial({color:0x0b131b,roughness:.16,metalness:.05,transparent:true,depthWrite:false,side:T.DoubleSide})
    water.onBeforeCompile=shader=>{
      shader.uniforms.flow=this.flow
      shader.vertexShader='varying vec2 bank;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbank=uv;')
      shader.fragmentShader='uniform float flow;\nvarying vec2 bank;\n'+shader.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
        {
          vec2 w=vec2(bank.x*1.12,bank.y+flow*.9);
          float a=w.y*7.+2.2*sin(w.x*3.1+w.y*1.3),b=w.y*17.-w.x*9.+1.6*sin(w.y*3.7+flow);
          vec3 ripple=vec3(.16*cos(b)+.1*sin(a*.6),0.,.2*cos(a)+.12*sin(b*1.3));
          normal=normalize(normal+(viewMatrix*vec4(ripple,0.)).xyz);
        }`).replace('#include <opaque_fragment>',`#include <opaque_fragment>
        gl_FragColor.a=.93*(1.-smoothstep(.62,1.,abs(bank.x)+.1*sin(bank.y*4.1)+.06*sin(bank.y*9.7)));`)
    }
    const mesh=new T.Mesh(g,water)
    mesh.receiveShadow=true
    this.scene.add(mesh)
  }
  // Wool over somebody's legs, from the belt to the shins.
  blanket(color){
    const g=new T.PlaneGeometry(1,1,18,16),{position}=g.attributes,colors=new Float32Array(position.count*3),tone=new T.Color()
    g.rotateX(-Math.PI/2)
    for(let i=0;i<position.count;i++){
      const u=position.getX(i)*2,v=position.getZ(i)*2,x=u*.5,z=v*.6
      const body=.265*Math.sqrt(Math.max(0,1-(x/.33)**2))*(1-.16*v*v),fold=.012*Math.sin(x*23+z*7)+.009*Math.sin(z*19-x*8)
      position.setXYZ(i,x+.03*Math.sin(z*6),Math.max(.035,body)+fold,z+.025*Math.sin(x*9))
      tone.set(color).multiplyScalar((Math.abs(v)>.72&&Math.abs(v)<.84?.55:1)*(.9+.12*Math.sin(x*61)*Math.sin(z*57))).toArray(colors,i*3)
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
    mesh.castShadow=mesh.receiveShadow=true
    this.scene.add(mesh)
    return mesh
  }
  // Two halves of a hoof where she walked, and boots up the road. Low to the
  // ground they stand out. Standing up, in the dark, it is all just mud.
  prints(){
    // A hole with a pushed-up lip that fades into the ground round it.
    const pit=(hole,lip,toe)=>{
      const g=new T.RingGeometry(0,1.7,14,7).rotateX(-Math.PI/2),{position}=g.attributes,tones=[],a=new T.Color(hole),b=new T.Color(lip)
      for(let i=0;i<position.count;i++){
        const x=position.getX(i),z=position.getZ(i),r=Math.hypot(x,z)
        position.setX(i,x*(1+toe*z))
        // The snow goes ahead of the foot, so the lip is at the toe. All round it would look like writing.
        const up=T.MathUtils.smoothstep(r,.78,1.15),ahead=T.MathUtils.smoothstep(-z/(r||1),.1,.9)
        tones.push(...a.clone().lerp(b,up).toArray(),(1-(1-.42*ahead)*up)*(1-T.MathUtils.smoothstep(r,1.05,1.7)))
      }
      g.setAttribute('color',new T.Float32BufferAttribute(tones,4))
      return g
    }
    const mark=()=>new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.3,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})
    const along=(path,step,put)=>{
      let n=0
      for(let i=1;i<path.length;i++){
        const [ax,ad]=path[i-1],[bx,bd]=path[i],long=Math.hypot(bx-ax,bd-ad),yaw=Math.atan2(bx-ax,bd-ad)
        for(let s=0;s<long;s+=step) put(ax+(bx-ax)*s/long,ad+(bd-ad)*s/long,yaw,n++)
      }
    }
    const lay=(count,shape,list)=>{
      const mesh=new T.InstancedMesh(shape,mark(),count),m=new T.Matrix4(),q=new T.Quaternion(),size=new T.Vector3(),flat=new T.Quaternion()
      let i=0
      const e=.12
      list((x,d,yaw,w,l)=>{
        if(i>=count) return
        const y=height(x,d),normal=to.set(height(x-e,d)-height(x+e,d),2*e,height(x,d+e)-height(x,d-e)).normalize()
        flat.setFromUnitVectors(up,normal)
        q.setFromAxisAngle(up,-yaw)
        mesh.setMatrixAt(i++,m.compose(from.set(x,y+.02,-d),flat.multiply(q),size.set(w,1,l)))
      })
      mesh.count=i
      mesh.frustumCulled=false
      this.scene.add(mesh)
      return mesh
    }
    this.hooves=lay(900,pit(0x0b0e14,0x46525f,.24),put=>along(hooves,.42,(x,d,yaw,n)=>{
      const side=(n%2?1:-1)*.17,u=x+side*Math.cos(yaw)+.05*Math.sin(n*3.1),v=d-side*Math.sin(yaw)
      for(const s of [-1,1]) put(u+s*.036*Math.cos(yaw),v-s*.036*Math.sin(yaw),yaw+s*.12,.034,.076)
    }))
    this.soles=lay(1400,pit(0x0c0c0e,0x3e4954,-.12),put=>{
      for(let file=0;file<6;file++) along([[2+.5*file,15],[4+.6*file,27],[6+.6*file,44],[5+.6*file,62]],.7,(x,d,yaw,n)=>{
        const side=(n%2?1:-1)*.11
        put(x+side*Math.cos(yaw)+.1*Math.sin(n*7+file),d-side*Math.sin(yaw)+.12*Math.sin(n*5+file*3),yaw+.1*side,.054,.13)
      })
    })
  }
  // The one tent with a light in it.
  lodge(){
    const {x,d}=tents.find(t=>t.id==='captain'),floor=height(x,d)
    const canvas=document.createElement('canvas')
    canvas.width=384
    canvas.height=256
    this.wall={canvas,c:canvas.getContext('2d'),map:new T.CanvasTexture(canvas),at:-9}
    this.wall.map.colorSpace=T.SRGBColorSpace
    writer(this.wall.c,384,256,0,true)
    const lit=new T.MeshLambertMaterial({map:this.wall.map,emissive:0xffffff,emissiveMap:this.wall.map,emissiveIntensity:.62,side:T.DoubleSide})
    const blank=document.createElement('canvas')
    blank.width=blank.height=64
    writer(blank.getContext('2d'),64,64,0,false)
    const plainMap=new T.CanvasTexture(blank)
    plainMap.colorSpace=T.SRGBColorSpace
    const plain=new T.MeshLambertMaterial({map:plainMap,emissive:0xffffff,emissiveMap:plainMap,emissiveIntensity:.5,side:T.DoubleSide})
    const face=(points,uv,material)=>{
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uv.flat(),2))
      g.setIndex(points.length===4?[0,1,2,0,2,3]:[0,1,2])
      g.computeVertexNormals()
      const mesh=new T.Mesh(g,material)
      mesh.position.set(x,floor,-d)
      this.scene.add(mesh)
      return mesh
    }
    const l=2.35,w=2.05,h=2.35,low=.75
    // South and north: an upright wall, then the slope. West is the way in,
    // and at night that is kept shut.
    face([[-l,0,w],[l,0,w],[l,low+.9,w-.72],[-l,low+.9,w-.72]],[[0,0],[1,0],[1,1],[0,1]],lit)
    for(const [a,b] of [[1,-1]]) face([[-l*a,low+.9,w-.72],[l*a,low+.9,w-.72],[l*a,h,0],[-l*a,h,0]],[[0,.8],[1,.8],[1,1],[0,1]],plain)
    face([[-l,0,-w],[l,0,-w],[l,h,0],[-l,h,0]],[[0,0],[1,0],[1,1],[0,1]],plain)
    face([[l,0,w],[l,0,-w],[l,h,0]],[[0,0],[1,0],[.5,1]],plain)
    face([[l,0,w],[l,h,0],[l,low+.9,w-.72]],[[0,0],[.5,1],[.18,.7]],plain)
    const door=document.createElement('canvas')
    door.width=door.height=256
    this.flap={canvas:door,c:door.getContext('2d'),map:new T.CanvasTexture(door),at:-9,open:0}
    this.flap.map.colorSpace=T.SRGBColorSpace
    council(this.flap.c,256,256,0,{})
    const shown=new T.MeshLambertMaterial({map:this.flap.map,emissive:0xffffff,emissiveMap:this.flap.map,emissiveIntensity:.62,side:T.DoubleSide})
    face([[-l,0,-w],[-l,0,0],[-l,h,0]],[[0,0],[.5,0],[.5,1]],shown)
    this.flap.edge=face([[-l,0,0],[-l,0,w],[-l,low+.9,w-.72],[-l,h,0]],[[.5,0],[1,0],[.824,.702],[.5,1]],shown)
    for(const [px,pz,py] of [[-l,0,h+.1],[l,0,h+.1],[rubs.x-x,d-rubs.d,1.35]]){
      const post=new T.Mesh(new T.CylinderGeometry(.045,.05,py,7),new T.MeshLambertMaterial({color:oak}))
      post.position.set(x+px,floor+py/2,-d+pz)
      this.scene.add(post)
    }
    // The line from the ridge to the corner post, for whoever leans on it.
    from.set(rubs.x,floor+1.3,-rubs.d)
    to.set(x-l,floor+h,-d).sub(from)
    const long=to.length(),line=new T.Mesh(new T.CylinderGeometry(.012,.012,long,5),new T.MeshLambertMaterial({color:0xa38f68}))
    line.position.copy(from).addScaledVector(to,.5)
    line.quaternion.setFromUnitVectors(up,to.normalize())
    this.scene.add(line)
  }
  // A rope between two places, hanging in the middle by as much as it has to spare.
  hang(sag){
    const {children}=this.halter,n=children.length
    this.halter.visible=true
    const at=(t,v)=>v.lerpVectors(from,to,t).setY(from.y+(to.y-from.y)*t-4*sag*t*(1-t))
    for(const [i,part] of children.entries()){
      at(i/n,part.position)
      at((i+1)/n,end)
      end.sub(part.position)
      const long=end.length()
      part.position.addScaledVector(end,.5)
      part.scale.y=long*1.06
      part.quaternion.setFromUnitVectors(up,end.divideScalar(long||1))
    }
  }
  walk({root,head,legs,tail},{x,d,yaw,rolled=0,speed=0,nod=.1,look=0,ears=0},t){
    const back=.2,at=point(x-back*Math.sin(yaw),d-back*Math.cos(yaw)),k=clamp(speed/1.4,0,1.7),stride=rolled*(speed>2.6?1.5:2.2)
    const front=point(x+.7*Math.sin(yaw),d+.7*Math.cos(yaw)),hind=point(x-.9*Math.sin(yaw),d-.9*Math.cos(yaw))
    const slope=Math.atan2(this.field.ground(front)-this.field.ground(hind),1.6),fast=speed>2.6?1:0
    root.position.set(at.x,this.field.ground(at)+.014*k*Math.abs(Math.sin(stride))+.05*fast*Math.abs(Math.sin(stride)),-at.d)
    root.rotation.set(-slope+.09*clamp(nod,0,1)+.05*fast*Math.sin(stride*2),Math.PI-yaw,0,'YXZ')
    for(const {upper,lower,hind,phase} of legs){
      const swing=Math.sin(stride+phase),lift=Math.max(0,Math.cos(stride+phase))
      upper.rotation.x=-k*.38*swing
      lower.rotation.x=(hind?-1:1)*k*.55*lift+(hind?.05:0)
    }
    const chew=Math.sin(t*5.2)*.03
    head.position.y=1.24-.3*clamp(nod,0,1)
    head.rotation.set(.24+.9*nod+chew+k*.05*Math.sin(stride*2),-look+.1*Math.sin(t*.31),.05*ears*Math.sin(t*9))
    tail.rotation.set(.12+.7*fast,0,.32*Math.sin(t*1.7)*Math.max(0,Math.sin(t*.43)))
  }
  update(game,p,dt=1/60){
    const f=facts(game),t=game.clock??0
    // The pole takes a moment to go up.
    raised+=((f.gate?1.15:0)-raised)*(1-Math.exp(-dt*5))
    super.update(game)
    const searching=['count','tracks'].includes(game.objective?.event)
    this.flow.value=t
    for(const mesh of [this.hooves,this.soles]){
      const seen=mesh.visible
      mesh.visible=searching
      const [low,high]=mesh===this.hooves?[.95,.5]:[.7,.4],want=p.crouch>.5?low:high
      mesh.material.opacity+=(want-mesh.material.opacity)*(seen?1-Math.exp(-dt*3):1)
    }
    for(const {id,at,mesh} of this.covers){
      // Thrown off, it lies where it fell.
      const a=game.ops?.who(id),under=a?.pose==='sleep' && !a.hidden,s=Math.sin(at.yaw),c=Math.cos(at.yaw)
      const x=at.x-.62*s,d=at.d-.62*c
      mesh.visible=!!a && distance(p,at)<40
      mesh.scale.y=under?1:.16
      mesh.position.set(x+(under?0:.5*c),this.field.ground({x,d})+.015,-d+(under?0:.5*s))
      mesh.rotation.y=Math.PI-at.yaw
    }
    const state=f.ox??game.ops?.ox?.state
    this.ox.root.visible=!!state
    this.halter.visible=false
    if(state){
      this.walk(this.ox,state,t)
      this.straw.visible=!!state.stuffed
      this.bell.rotation.z=state.stuffed?0:.35*Math.sin((state.rolled??0)*4.4)*Math.min(1,(state.speed??0))
      // Tied to the post, caught on a tent, or in Dong-wook's hand.
      const lee=game.ops?.who('lee'),led=f.loose && !state.snag && ['lines','lead','wake'].includes(game.objective?.event) && lee && distance(lee,state)<2.4
      this.ox.head.getWorldPosition(to)
      to.y-=.12
      if(state.snag) from.set(6.9,this.field.ground({x:6.9,d:110.9})+1.75,-110.9)
      else if(led){
        const side=Math.sign((state.x-lee.x)*Math.cos(lee.yaw)-(state.d-lee.d)*Math.sin(lee.yaw))||1
        from.set(lee.x+.27*side*Math.cos(lee.yaw)+.12*Math.sin(lee.yaw),this.field.ground(lee)+.86-.3*(lee.duck||0),-lee.d+.27*side*Math.sin(lee.yaw)-.12*Math.cos(lee.yaw))
      }else from.set(-10.5,this.field.ground({x:-10.5,d:113.2})+1,-113.2)
      if(led || state.snag || state.held && !f.loose) this.hang(state.snag?.03:led?.34:.22)
    }
    for(const [i,cow] of this.others.entries()) if(distance(p,cows[i])<30) this.walk(cow,{...cows[i],nod:.15+.5*Math.max(0,Math.sin(t*.13+i*2)),look:.3*Math.sin(t*.2+i)},t+i*3)
    const lodge=tents.find(q=>q.id==='captain'),{flap,wall}=this
    if(distance(p,lodge)<24 && t-wall.at>.09){
      wall.at=t
      // Only the sides that he can see.
      if(p.x<lodge.x-2.3){
        const says=game.speaker && game.queue.length?['captain','clerk'].find(id=>game.ops?.who(id)===game.speaker):null
        council(flap.c,256,256,t,{talk:says,door:f.stuck===1})
        flap.map.needsUpdate=true
      }
      if(p.d<lodge.d-1.9){
        writer(wall.c,384,256,t,!f.awake)
        wall.map.needsUpdate=true
      }
    }
    // Somebody has an ox on his doorstep. He holds the flap aside to look at her.
    const open=ease(flap.open,f.stuck===1?1:0,dt)
    if(open!==flap.open){
      flap.open=open
      const {position}=flap.edge.geometry.attributes
      position.setXYZ(0,-2.35-.2*open,.05*open,.46*open)
      position.needsUpdate=true
    }
  }
}
