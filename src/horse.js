import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {bounce,gaitOf,strideOf} from './gait.js'
import {bare,grain,hideMaterial,move,paint,plain,skin,smooth,tube} from './oxBody.js'

// The mounted police. A light saddle horse built like Man-su's ox: skin over
// measured rings, bones pushed out through it, metres, nose toward +z. The
// rider is one of the game's own people, lifted into the saddle.
const {sin,cos,max,min,PI}=Math
const tint=new T.Color(),other=new T.Color()

const coats=[[.17,.062,.022],[.105,.045,.022],[.075,.05,.035]]
const bay=tone=>(x,y,z)=>{
  tint.setRGB(...tone)
  tint.multiplyScalar(1.12-.4*smooth(1.2,1.46,y)+.35*(1-smooth(.84,1,y)))
  tint.lerp(other.setRGB(tone[0]*1.7,tone[1]*2,tone[2]*2.4),.5*(1-smooth(.8,.98,y)))
  // Sweat has darkened the neck and what lies under the girth.
  tint.multiplyScalar(1-.34*Math.exp(-(((z-.24)/.1)**2))-.2*smooth(.4,.62,z))
  tint.multiplyScalar(.86+.28*grain(z*2,x*2,y*2))
}
// Black points: the coat darkens from the knee down.
const point=tone=>(x,y,z)=>{
  tint.setRGB(...tone).lerp(other.setRGB(.016,.013,.012),smooth(.05,-.3,y))
  tint.multiplyScalar(.82+.36*grain(x*2,y*2,z*2))
}
const cannonHair=(x,y,z)=>{
  if(y<-.375) return void tint.setRGB(.045,.038,.032).multiplyScalar(.8+.5*grain(x*3,y*3,z*3))
  tint.setRGB(.019,.015,.013).lerp(other.setRGB(.16,.12,.085),.5*smooth(.5,.8,grain(x*2,y,z*2))*smooth(-.1,-.34,y))
}
const face=(tone,blaze)=>(x,y,z)=>{
  tint.setRGB(...tone).multiplyScalar(1.05)
  tint.lerp(other.setRGB(.03,.022,.02),smooth(.36,.52,z)*.85)
  if(blaze) tint.lerp(other.setRGB(.6,.55,.48),(1-smooth(.012,.03,Math.abs(x)))*smooth(.02,.06,y)*smooth(.05,.12,z)*(1-smooth(.4,.47,z)))
  const eye=Math.hypot((Math.abs(x)-.085)*1.1,y-.038,(z-.125)*1.1)
  tint.lerp(other.setRGB(.012,.01,.009),.9*(1-smooth(.02,.042,eye)))
  tint.multiplyScalar(.86+.28*grain(x*2,y*2,z*2))
}
const leather=0x3a2114,brass=0x9a7a3a,khaki=0x59502f

function legs(root,material,tone){
  return [[.15,.44],[-.15,.44],[.155,-.56],[-.155,-.56]].map(([x,z],i)=>{
    const hind=i>1,upper=new T.Group(),lower=new T.Group(),foot=new T.Group(),top=hind?1.06:.98
    upper.position.set(x,top,z)
    // Gaskin and stifle behind, forearm in front.
    const thigh=skin(hind?[
      [.3,-.05,.02,.06,.06],[.22,-.05,.085,.16,.17],[.08,-.035,.115,.2,.225],[-.06,0,.11,.175,.2],[-.2,.012,.084,.12,.14],[-.33,-.012,.057,.075,.088],[-.44,-.05,.043,.05,.062],[-.5,-.07,.042,.045,.062],[-.54,-.075,.038,.042,.055]
    ]:[
      [.24,.02,.02,.05,.05],[.16,.02,.07,.125,.12],[.03,.012,.08,.115,.115],[-.1,.005,.07,.082,.086],[-.24,0,.052,.06,.06],[-.38,0,.041,.045,.043],[-.46,.004,.044,.047,.042],[-.51,.004,.041,.046,.04]
    ],24,18,{upright:true,color:point(tone),bones:hind?[[.03,-.05,.1,.02,.06,.09,.06]]:[]})
    const cannon=skin(hind?[
      [.03,-.07,.04,.044,.062],[-.03,-.074,.04,.04,.062],[-.09,-.066,.031,.034,.036],[-.2,-.056,.024,.027,.029],[-.28,-.05,.026,.028,.031],[-.315,-.046,.031,.032,.036],[-.335,-.045,.028,.028,.03]
    ]:[
      [.03,.004,.041,.046,.04],[-.03,.006,.041,.048,.038],[-.08,.002,.031,.035,.033],[-.2,0,.024,.026,.029],[-.28,0,.026,.028,.031],[-.315,.002,.031,.032,.036],[-.335,.004,.028,.028,.03]
    ],20,14,{upright:true,color:cannonHair})
    // Pastern and hoof, on a joint of their own.
    const hoof=skin([[.02,0,.028,.028,.031],[-.04,.018,.027,.028,.03],[-.075,.03,.032,.036,.034],[-.09,.032,.043,.052,.045],[-.155,.045,.056,.074,.052],[-.16,.045,.03,.04,.03],[-.161,.045,.001,.001,.001]],14,14,
      {upright:true,color:(x,y,z)=>cannonHair(x,y<-.08?-.4:y-.2,z)})
    const knee=hind?-.54:-.5
    lower.position.y=knee
    foot.position.set(0,-.33,hind?-.045:.003)
    foot.add(new T.Mesh(hoof,material))
    lower.add(new T.Mesh(cannon,material),foot)
    upper.add(new T.Mesh(thigh,material),lower)
    root.add(upper)
    return {upper,lower,foot,hind,side:Math.sign(x)}
  })
}

export function horse(material,seed=0){
  const tone=coats[seed%coats.length],root=new T.Group()
  const parts=[skin([
    [-.86,1.24,.02,.03,.04],[-.84,1.24,.1,.11,.14],[-.77,1.235,.175,.19,.25],[-.62,1.225,.232,.245,.29],[-.43,1.21,.248,.265,.28],
    [-.2,1.175,.252,.25,.285],[.02,1.15,.262,.25,.3],[.22,1.14,.25,.285,.315],[.4,1.15,.222,.345,.32],[.54,1.165,.196,.33,.29],
    [.66,1.18,.15,.22,.22],[.74,1.19,.085,.11,.13],[.77,1.19,.02,.03,.03]
  ],60,40,{color:bay(tone),spine:.26,bones:[
    [.2,1.36,-.42,.03,.07,.06,.08],[.19,1.16,-.78,.02,.06],[0,1.49,.4,.028,.05,.05,.14],[.2,1.12,.52,.035,.08,.14,.08],[.24,1.02,.28,-.03,.08,.16,.05],
    [.25,1.16,-.32,-.035,.08,.09,.09],[.12,1.05,.72,.035,.07,.08,.05],...[.12,.03,-.06].map(z=>[.27,1.12,z,.006,.1,.15,.02])
  ]})]
  // Blanket, saddle, the roll behind it, girth and stirrups.
  const cloth=skin([[-.36,1.19,.262,.262,.02],[-.34,1.19,.275,.275,.02],[.2,1.165,.272,.298,.02],[.23,1.165,.26,.29,.02]],14,28,{color:(x,y,z)=>{
    const edge=Math.abs(z+.065)>.255
    tint.set(edge?0x7e2c22:khaki).multiplyScalar(.8+.4*grain(x*3,y*3,z*3))
  }})
  bare(cloth,(x,y,z)=>tint.set(Math.abs(z+.065)>.25||y<1.2?0x6d2b20:khaki).multiplyScalar(.8+.4*grain(x*3,y*3,z*3)))
  parts.push(cloth)
  const seat=skin([[-.27,1.47,.11,.065,.05],[-.25,1.47,.155,.075,.05],[-.12,1.45,.15,.035,.05],[.03,1.45,.115,.035,.05],[.12,1.47,.1,.07,.05],[.155,1.48,.05,.07,.05],[.16,1.48,.01,.02,.02]],20,18,{color:leather})
  parts.push(bare(seat,(x,y,z)=>tint.set(leather).multiplyScalar(.7+.7*grain(x*4,y*4,z*4))))
  parts.push(bare(move(new T.CapsuleGeometry(.062,.36,4,10).rotateZ(PI/2),0,1.55,-.33),0x6a6245))
  for(const s of [-1,1]){
    parts.push(bare(move(new T.BoxGeometry(.018,.4,.27),s*.262,1.24,.02,0,0,s*.1),leather))
    parts.push(tube([[s*.24,1.43,.05],[s*.292,1.2,.08],[s*.31,.92,.12]],.011,0x2a1a10,5))
    parts.push(bare(move(new T.TorusGeometry(.056,.008,6,14),s*.312,.865,.12,0,PI/2),0x6b6a66))
    parts.push(tube([[s*.25,1.2,.18],[s*.23,.95,.2],[s*.1,.835,.21],[0,.822,.21]],.02,0x33231a,5))
    // Saddle bag behind his calf.
    parts.push(bare(move(new T.BoxGeometry(.1,.22,.2),s*.31,1.2,-.36,0,0,s*.08),0x4a3420))
  }
  const body=new T.Mesh(mergeGeometries(parts.map(plain)),material)
  const limbs=legs(root,material,tone)

  // The neck is built lying down along z and stands up out of the shoulders.
  const neck=new T.Group()
  neck.position.set(0,1.24,.46)
  const mane=[]
  for(let i=0;i<26;i++){
    const z=.06+i*.031,up=.205-.1*z+.012*sin(i*3),long=.19+.05*sin(i*2.3)
    mane.push(paint(tube([[0,up,z],[.045,up+.02,z-.012],[.098,up-.07,z-.02],[.118,up-long,z-.03+.02*sin(i*5)]],.018,undefined,5,.35),(x,y)=>tint.setRGB(.017,.013,.011).multiplyScalar(.7+.8*grain(x*7,y*3,i))))
  }
  neck.add(new T.Mesh(mergeGeometries([skin([
    [-.24,-.05,.1,.14,.2],[-.12,-.03,.15,.22,.27],[.04,-.005,.128,.205,.255],[.22,.015,.098,.175,.205],[.4,.02,.082,.15,.17],[.58,.015,.074,.13,.14],[.72,.005,.07,.118,.122],[.82,-.01,.055,.09,.09],[.86,-.02,.02,.03,.03]
  ],34,26,{color:(x,y,z)=>{bay(tone)(x,1.3+y*.4,.5);tint.multiplyScalar(1-.3*smooth(.1,.2,y))},bones:[[.07,-.13,.4,.012,.04,.04,.2]]}),...mane].map(plain)),material))

  const head=new T.Group()
  head.position.set(0,.06,.8)
  const features=[skin([
    [-.1,.01,.04,.05,.07],[-.05,.012,.074,.082,.14],[.03,.012,.092,.088,.182],[.12,-.002,.093,.084,.175],[.22,-.02,.076,.076,.135],[.33,-.034,.058,.064,.09],
    [.43,-.04,.053,.058,.07],[.5,-.046,.055,.052,.068],[.55,-.052,.043,.04,.055],[.572,-.056,.02,.02,.025],[.575,-.056,.002,.002,.002]
  ],36,24,{color:face(tone,seed%2===0),bones:[[.088,.052,.12,.016,.035,.02,.05],[.075,-.1,.08,.012,.04,.06,.07],[.045,-.03,.5,.008,.025]]})]
  for(const s of [-1,1]){
    features.push(bare(move(new T.SphereGeometry(.021,12,9),s*.088,.037,.126),0x080605))
    features.push(bare(move(new T.SphereGeometry(1,10,8).scale(.013,.02,.013),s*.048,-.025,.528,.4,0,s*.4),0x070505))
    const ear=skin([[0,0,.02,.016,.016],[.04,.002,.029,.016,.014],[.085,0,.026,.012,.01],[.13,-.004,.013,.008,.006],[.15,-.005,.002,.002,.002]],10,10,{upright:true,color:(x,y,z)=>tint.setRGB(...tone).multiplyScalar(z>.004?.5:.9)})
    features.push(move(ear,s*.048,.078,-.045,-.5,0,-s*.2))
    features.push(tube([[s*.075,.09,-.035],[s*.096,.03,.03],[s*.09,-.07,.2],[s*.064,-.085,.42]],.009,leather,5))
    features.push(bare(move(new T.TorusGeometry(.03,.005,6,14),s*.064,-.085,.43,0,PI/2),0x8d8a82))
  }
  features.push(tube([[-.075,.09,-.03],[0,.103,-.02],[.075,.09,-.03]],.009,leather,5))
  features.push(tube([[-.09,.055,.05],[0,.1,.055],[.09,.055,.05]],.009,leather,5))
  features.push(tube([[-.068,-.02,.33],[0,.036,.335],[.068,-.02,.33],[.052,-.1,.33],[0,-.124,.33],[-.052,-.1,.33],[-.068,-.02,.33]],.009,leather,5))
  features.push(bare(move(new T.SphereGeometry(.013,8,6),0,.102,.056),brass))
  // Forelock.
  for(let i=0;i<5;i++) features.push(paint(tube([[(i-2)*.012,.095,-.05],[(i-2)*.018,.112,.02],[(i-2)*.02,.09,.1+.02*(i%2)]],.012,undefined,5,.3),0x0c0908))
  head.add(new T.Mesh(mergeGeometries(features.map(plain)),material))
  neck.add(head)

  const hairs=[bare(tube([[0,.05,.05],[0,.02,-.05],[0,-.12,-.1]],.032,undefined,8,.6),0x15100d)]
  for(let i=0;i<22;i++){
    const a=i*2.4,r=.012+.016*sin(i*1.7)**2,long=.62+.1*sin(i*3.1)
    hairs.push(paint(tube([[cos(a)*r,.01,-.05],[cos(a)*r*2.2,-.18,-.115+sin(a)*r*1.4],[cos(a)*r*2.6,-.42,-.12+sin(a)*r*2.4],[cos(a)*r*1.5,-long,-.1+sin(a)*r]],.017,undefined,5,.25),(x,y)=>tint.setRGB(.02,.015,.012).multiplyScalar(.6+.9*grain(x*9,y*2,a))))
  }
  const tail=new T.Mesh(mergeGeometries(hairs.map(plain)),material)
  tail.position.set(0,1.38,-.82)
  root.add(body,neck,tail)
  return {root,neck,head,legs:limbs,tail}
}

// When each foot strikes, as a share of the stride. Hind left, hind right,
// fore left, fore right: walk, trot, gallop.
const beats={walk:[.25,.75,0,.5],trot:[0,.5,.5,0],gallop:[.42,.56,0,.13]}
const wrap=x=>((x%1)+1)%1
// Forward reach of a foot: planted it slides back, in the air it folds and swings.
function stride(phase,duty){
  if(phase<duty){
    const k=phase/duty
    return {reach:1-2*k,fold:0}
  }
  const k=(phase-duty)/(1-duty),e=k*k*(3-2*k)
  return {reach:-1+2*e,fold:sin(PI*min(1,k*1.15))**1.3}
}
export class Cavalry {
  constructor(scene,art,quality=1){
    this.scene=scene
    this.quality=quality
    this.hide=hideMaterial(quality,art?.tex??{})
    this.herd=[]
    // Dust is what is seen first and what hangs there afterwards.
    const g=new T.PlaneGeometry(1,1)
    const canvas=globalThis.document?.createElement('canvas')
    if(canvas){
      canvas.width=canvas.height=64
      const c=canvas.getContext('2d')
      for(let i=0;i<26;i++){
        const x=32+15*sin(i*2.4)*Math.sqrt(i/26),y=32+15*cos(i*2.4)*Math.sqrt(i/26),r=9+7*sin(i*5)**2
        const glow=c.createRadialGradient(x,y,0,x,y,r)
        glow.addColorStop(0,'rgba(255,255,255,.16)')
        glow.addColorStop(1,'rgba(255,255,255,0)')
        c.fillStyle=glow
        c.fillRect(0,0,64,64)
      }
    }
    this.cloud=canvas?new T.CanvasTexture(canvas):null
    this.puffs=Array.from({length:quality?90:44},()=>{
      const mesh=new T.Mesh(g,new T.MeshLambertMaterial({map:this.cloud,color:0xc9a67c,transparent:true,depthWrite:false,opacity:0,emissive:0x3a2c1c}))
      mesh.visible=false
      mesh.renderOrder=3
      scene.add(mesh)
      return {mesh,age:9,life:1}
    })
    this.next=0
  }
  mount(i){
    const it=horse(this.hide,i)
    it.root.traverse(node=>{node.castShadow=node.receiveShadow=true})
    it.legs.sort((a,b)=>b.hind-a.hind || b.side-a.side)
    this.scene.add(it.root)
    return Object.assign(it,{lean:0,rolled:0})
  }
  update(riders,field,camera,dt,t){
    while(this.herd.length<riders.length) this.herd.push(this.mount(this.herd.length))
    for(const [i,it] of this.herd.entries()){
      const r=riders[i],{root,neck,head,legs,tail}=it
      root.visible=!!r && !r.hidden
      if(!root.visible) continue
      const {speed}=r,gait=gaitOf(speed),cycle=r.rolled/strideOf(speed),u=cycle*2*PI
      const fast=smooth(4.5,8,speed),go=smooth(0,.6,speed),duty=gait==='walk'?.6:gait==='trot'?.45:.3
      const swing=(gait==='walk'?.36:gait==='trot'?.46:.62)*go
      const rear=r.rear??0
      root.position.set(r.x,field.ground(r)+bounce(speed,r.rolled)+.02*rear,-r.d)
      it.lean+=(clamp(-(r.turn??0)*.14*speed/6,-.24,.24)-it.lean)*(1-Math.exp(-dt*6))
      root.rotation.set(-.075*fast*sin(u+.2)-.55*rear,PI-r.yaw,it.lean,'YXZ')
      for(const [n,{upper,lower,foot,hind}] of legs.entries()){
        const {reach,fold}=stride(wrap(cycle-beats[gait][n]),duty)
        const bend=fold*(gait==='walk'?.6:gait==='trot'?1:1.5)*go
        const paw=rear*(hind?0:.9+.3*sin(t*9+n*2))
        upper.rotation.x=-swing*reach*(hind?.95:1.06)+(hind?-.1:-.06)*fast+(hind?.42:-.3)*bend*.6*(hind?-1:1)-paw+.5*rear*hind
        lower.rotation.x=(hind?-.78:1)*bend+(hind?.1:0)+(hind?0:paw*1.3)
        foot.rotation.x=(hind?.5:.9)*bend-.22*go*max(0,-reach)
      }
      neck.rotation.x=-.88+.3*fast-.1*rear+go*(.05+.07*fast)*sin(u*(gait==='gallop'?1:2)+1.1)+.03*sin(t*.8+i)*(1-go)
      head.rotation.x=1.5-.42*fast+.05*sin(u+.4)*go+.06*max(0,sin(t*1.3+i*2))*(1-go)
      head.rotation.y=.18*sin(t*.5+i)*(1-go)
      tail.rotation.set(.12-.95*fast-.25*go+.1*sin(u*2)*go,0,.16*sin(t*2.3+i)*(1-.5*fast))
      it.kick=(it.kick??0)+dt*speed
      if(speed>2.4 && it.kick>(this.quality?.42:.8)){
        it.kick=0
        for(let n=0;n<2;n++) this.puff(r.x-sin(r.yaw)*(.5+.5*n)+(.6*sin(t*31+n*2)),r.d-cos(r.yaw)*(.5+.5*n)+(.6*cos(t*27+n)),field,.34+.05*speed,1.5+.14*speed)
      }
    }
    for(const p of this.puffs){
      if(p.age>=p.life){p.mesh.visible=false;continue}
      p.age+=dt
      const k=p.age/p.life
      p.mesh.position.y+=dt*(.34-.2*k)
      p.mesh.position.x+=dt*.25
      p.mesh.scale.setScalar(p.size*(1+2.3*Math.sqrt(k)))
      p.mesh.material.opacity=.62*(1-k)**1.4*min(1,p.age*7)
      p.mesh.quaternion.copy(camera.quaternion)
      p.mesh.rotateZ(p.spin+k*.3)
    }
  }
  puff(x,d,field,size,life){
    const p=this.puffs[this.next++%this.puffs.length]
    Object.assign(p,{age:0,life,size,spin:x*7+d})
    p.mesh.visible=true
    p.mesh.position.set(x,field.ground({x,d})+.22,-d)
  }
}
const clamp=(x,a,b)=>max(a,min(b,x))
