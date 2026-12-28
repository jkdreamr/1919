import * as T from 'three'
import {Shape,builders} from './props.js'

// The two heavy guns, the grenades and what is drawn while they are in use.
// What is known about them, and what is only likely, is in docs/weapons.md.
//
// Built in metres round the point on the ground between the legs, with the
// muzzle towards +z like every other prop. `gunMesh` turns them to face north.
const {PI,sin,cos}=Math
const {clamp,smoothstep}=T.MathUtils
const steel=0x33373a,blued=0x23272a,worn=0x6a6d6a,brass=0xb98b45,wood=0x6a4630,canvas=0xa3946c,green=0x474c39
export const boreHeight=.72

const along=(z,y=0,x=0)=>new T.Matrix4().makeRotationX(PI/2).setPosition(x,y,z)
const lathe=(s,color,rows,y=0,x=0,sides=20)=>s.turned(rows.map(([z,r])=>[r,z]),color,sides,along(0,y,x))
const handle=(s,color,rows,x,z)=>s.turned([[.001,rows[0][0]],...rows.map(([y,r])=>[r,y]),[.001,rows.at(-1)[0]]],color,18,new T.Matrix4().setPosition(x,0,z))

const stands={
  // Three legs with sockets for the carrying poles.
  type3(s){
    const top=[0,.5,0]
    for(const [x,z] of [[.44,.36],[-.44,.36],[0,-.66]]){
      s.rod(top,[x,.03,z],.024,green,.019)
      s.box(.09,.02,.13,steel,x,.012,z)
      const l=Math.hypot(x,z)
      s.rod([x*.72,.155,z*.72],[x*.72+x/l*.07,.2,z*.72+z/l*.07],.026,steel)
    }
    s.rod([.2,.3,.16],[-.2,.3,.16],.01,steel)
    s.rod([0,.44,0],[0,.62,0],.042,steel,.034,16)
    lathe(s,steel,[[-.012,.001],[-.012,.085],[.012,.085],[.012,.001]],.5,0)
    s.box(.12,.05,.16,steel,0,.635,0)
    // The elevating screw and its little wheel.
    s.rod([0,.5,-.13],[0,.66,-.17],.011,worn)
    s.rod([-.035,.55,-.145],[.035,.55,-.145],.035,steel,.035,14)
  },
  // Two iron wheels and a trail. The shield has been left behind somewhere.
  maxim(s){
    for(const x of [-.25,.25]){
      const at=new T.Matrix4().makeRotationZ(PI/2).setPosition(x,.2,.1)
      s.turned([[.168,-.022],[.2,-.022],[.2,.022],[.168,.022],[.168,-.022]],steel,26,at)
      s.turned([[.001,-.034],[.04,-.034],[.04,.034],[.001,.034]],green,14,at)
      for(let i=0;i<4;i++){
        const a=i*PI/4
        s.rod([x,.2+.18*sin(a),.1+.18*cos(a)],[x,.2-.18*sin(a),.1-.18*cos(a)],.011,green,.011,6)
      }
    }
    s.rod([-.25,.2,.1],[.25,.2,.1],.02,steel)
    for(const x of [-1,1]){
      s.rod([x*.15,.21,.1],[x*.1,.34,-.2],.021,green)
      s.rod([x*.1,.34,-.2],[x*.07,.05,-.82],.021,green)
    }
    s.rod([-.07,.05,-.82],[.07,.05,-.82],.021,green)
    s.box(.32,.03,.3,green,0,.36,0)
    s.turned([[.001,0],[.13,0],[.13,.035],[.05,.05],[.045,.2],[.03,.21],[.001,.21]],green,20,new T.Matrix4().setPosition(0,.375,0))
    s.box(.1,.12,.17,green,0,.62,-.02)
    s.rod([0,.42,-.16],[0,.64,-.21],.013,worn)
    // The box the belt comes out of.
    s.box(.13,.17,.27,wood,-.36,.09,-.06)
    s.box(.135,.012,.275,blued,-.36,.176,-.06)
  }
}
// The part that turns. Its origin is the bore above the pivot.
const heads={
  type3(s){
    // A box with a round back to it, screwed together from plates.
    const side=new T.Shape()
    side.moveTo(-.031,-.074)
    side.lineTo(.031,-.074)
    side.lineTo(.036,-.066)
    side.lineTo(.036,.014)
    side.absarc(0,.014,.036,0,PI)
    side.lineTo(-.036,-.066)
    side.closePath()
    s.add(new T.ExtrudeGeometry(side,{depth:.31,bevelSize:.002,bevelThickness:.002,bevelSegments:1,curveSegments:14}),blued,new T.Matrix4().setPosition(0,0,-.215))
    for(const x of [-1,1]){
      s.box(.005,.056,.19,steel,x*.0375,-.036,-.1)
      for(const [y,z] of [[-.057,-.185],[-.016,-.185],[-.057,-.015],[-.016,-.015]]) s.rod([x*.0375,y,z],[x*.042,y,z],.0052,worn,.0045,8)
    }
    // The oiler on top, with its cap, and the leaf sight behind it.
    s.box(.034,.017,.1,steel,0,.054,-.035)
    s.box(.038,.004,.106,blued,0,.064,-.035)
    s.rod([0,.064,.005],[0,.073,.005],.0095,worn,.0085,12)
    s.box(.034,.01,.05,steel,0,.053,-.155)
    for(const x of [-1,1]) s.box(.004,.022,.026,steel,x*.0155,.066,-.17)
    for(const x of [-1,1]) s.box(.0035,.042,.003,blued,x*.0085,.086,-.17)
    s.box(.0205,.0035,.0035,blued,0,.107,-.17)
    s.box(.0205,.007,.005,worn,0,.074,-.171)
    // What takes the knock of the bolt, and the four screws round it.
    s.box(.076,.132,.012,steel,0,-.012,-.223)
    lathe(s,blued,[[-.252,.001],[-.252,.015],[-.247,.019],[-.229,.021],[-.229,.001]],.004)
    for(const x of [-1,1]) for(const y of [-.066,.041]) s.rod([x*.028,y,-.229],[x*.028,y,-.233],.0056,worn,.0048,8)
    // The barrel and the deep rings that carry the heat away.
    lathe(s,blued,[[.09,.001],[.09,.037],[.115,.041],[.125,.041],[.13,.03],[.58,.026],[.59,.02],[.6,.019],[.85,.0145],[.86,.024],[.865,.026],[.9,.026],[.905,.022],[.905,.008],[.88,.008]])
    for(let i=0;i<25;i++) s.rod([0,0,.136+i*.0176],[0,0,.1425+i*.0176],.053-.0003*i,i%2?steel:0x2c3033,.053-.0003*i,28)
    // The gas goes back underneath.
    lathe(s,steel,[[.09,.001],[.09,.015],[.6,.015],[.603,.021],[.64,.021],[.645,.015],[.645,.001]],-.066)
    s.box(.018,.06,.024,steel,0,-.034,.622)
    s.box(.005,.026,.014,blued,0,.034,.885)
    for(const x of [-1,1]) s.box(.003,.022,.014,blued,x*.009,.032,.885,0,0,-x*.25)
    // Where the strip goes in on his left, and comes out again.
    s.box(.064,.006,.084,steel,.064,.019,.05)
    for(const z of [.012,.088]) s.box(.064,.017,.005,steel,.064,.026,z)
    s.box(.05,.006,.08,steel,-.058,.019,.05)
    s.box(.082,.012,.074,blued,0,.05,.05)
    // The cocking handle.
    s.rod([-.036,-.012,-.03],[-.072,-.012,-.03],.006,worn)
    s.rod([-.07,-.012,-.03],[-.082,-.012,-.03],.0105,steel,.009,12)
  },
  maxim(s){
    s.box(.1,.17,.42,green,0,-.035,-.15)
    s.box(.106,.012,.42,steel,0,.053,-.15)
    lathe(s,green,[[.06,.001],[.06,.056],[.075,.06],[.09,.056],[.72,.056],[.735,.06],[.75,.056],[.76,.001]])
    lathe(s,steel,[[.76,.018],[.79,.018],[.8,.034],[.86,.027],[.862,.012],[.84,.012]])
    s.rod([0,.05,.62],[0,.075,.62],.017,steel)
    s.rod([.02,-.06,.12],[.02,-.075,.12],.013,steel)
    s.box(.006,.03,.02,blued,0,.072,.7)
    s.box(.026,.075,.006,blued,0,.096,-.2)
    s.box(.13,.045,.07,steel,0,.025,.02)
    // The crank handle on the right, over which many have barked their knuckles.
    s.rod([-.055,0,-.1],[-.075,0,-.1],.02,worn)
    s.rod([-.07,0,-.1],[-.075,.055,-.17],.009,worn)
  }
}
// Two arms, a wooden grip on either, and the trigger for both thumbs. They
// are drawn with the hands of whoever is behind the gun, so that his fingers
// go round them.
export const spades={
  type3(s){
    for(const x of [-1,1]){
      for(const y of [-.058,.056]){
        s.rod([x*.02,y*.86,-.225],[x*.05,y,-.252],.0085,steel)
        s.rod([x*.05,y,-.252],[x*.06,y,-.302],.0085,steel)
      }
      handle(s,wood,[[-.049,.011],[-.047,.0155],[-.02,.0175],[.012,.0168],[.045,.0148],[.047,.011]],x*.06,-.302)
      for(const y of [-.0545,.0515]) s.rod([x*.06,y-.0055,-.302],[x*.06,y+.0055,-.302],.0135,steel,.0135,16)
    }
    s.rod([0,.03,-.228],[0,.03,-.262],.006,worn)
    s.box(.066,.007,.012,worn,0,.03,-.264)
    for(const x of [-1,1]) s.rod([x*.03,.03,-.262],[x*.03,.03,-.27],.0095,worn,.0085,12)
  },
  maxim(s){
    for(const x of [-1,1]) s.rod([x*.055,-.07,-.41],[x*.055,.03,-.41],.0165,wood,.0165,12)
    s.box(.15,.018,.028,steel,0,.04,-.39)
    s.box(.13,.016,.028,steel,0,-.082,-.39)
    s.box(.026,.04,.012,worn,0,.012,-.375)
  }
}
// Rounds side by side, the way they lie in the strip or the belt.
const feeds={
  type3(s){
    s.box(.4,.0025,.066,brass,.19,.0255,.05)
    for(const z of [.018,.082]) s.box(.4,.006,.0025,brass,.19,.028,z)
  },
  maxim(s){
    const at=i=>{
      const t=i/17
      return [-.075-.235*Math.sin(t*PI*.5),.025-.56*t*t,-.0-.05*t]
    }
    for(let i=0;i<17;i++){
      const a=at(i),b=at(i+1)
      s.rod([a[0],a[1],a[2]-.03],[a[0],a[1],a[2]+.045],.0065,0xb98b45,.004,6)
      const mid=a.map((v,j)=>(v+b[j])/2),angle=Math.atan2(b[1]-a[1],b[0]-a[0])
      s.box(Math.hypot(b[0]-a[0],b[1]-a[1])*1.15,.007,.062,canvas,mid[0],mid[1]-.004,mid[2]-.006,0,0,angle)
    }
  }
}
export const gunKinds=Object.keys(heads)
// Thirty of them, the first to go at the front. One shell is a fixed stretch
// of the buffer, so those that have been fired need not be drawn.
const pitch=.0128
let shells
function strip(){
  const one=[]
  if(!shells){
    const s=new Shape()
    for(let i=0;i<30;i++){
      const x=pitch*i
      s.rod([x,.0335,.012],[x,.0335,.062],.0056,0xc6974c,.0052,8)
      s.rod([x,.0335,.062],[x,.0335,.07],.0052,0xc6974c,.0034,8)
      s.rod([x,.0335,.07],[x,.0335,.094],.0034,0x9a6a48,.0008,8)
      one[i]=s.parts.reduce((n,g)=>n+g.attributes.position.count,0)
    }
    shells=s.geometry
    shells.userData.one=one[0]
  }
  const mesh=new T.Mesh(shells.clone(),new T.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.65}))
  mesh.name='Shells'
  mesh.castShadow=true
  return mesh
}

const shared=new Map()
const tables={stands,heads,spades,feeds}
export function part(name,kind,metalness=.55,roughness=.5){
  const key=name+kind
  if(!shared.has(key)){
    const s=new Shape()
    tables[name][kind](s)
    shared.set(key,s.geometry)
  }
  const mesh=new T.Mesh(shared.get(key),new T.MeshStandardMaterial({vertexColors:true,roughness,metalness}))
  mesh.userData.shared=true
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}
// A new strip on its way in, that many seconds before it is home.
const coming=new T.Vector3()
export const feedAt=t=>coming.set(.34*smoothstep(t,.15,.95),-.05*smoothstep(t,.5,.9)-.42*smoothstep(t,.75,1.3),0)

// Faces north. userData: head (turns and tips), tip, feed, handles, grips.
export function gunMesh(kind){
  const root=new T.Group()
  root.name=kind
  const turned=new T.Group(),head=new T.Group()
  turned.rotation.y=PI
  head.position.y=boreHeight
  head.rotation.order='YXZ'
  const feed=part('feeds',kind,.5,.42),handles=part('spades',kind)
  if(kind==='type3') feed.add(strip())
  head.add(part('heads',kind),handles,feed)
  turned.add(part('stands',kind,.35,.62),head)
  const tip=new T.Object3D()
  tip.position.z=kind==='type3'?.92:.87
  head.add(tip)
  root.add(turned)
  const [low,back]=kind==='type3'?[0,-.302]:[-.02,-.41]
  Object.assign(root.userData,{head,tip,feed,handles,grips:[1,-1].map(x=>new T.Vector3(x*.058,low,back))})
  return root
}
// The same thing as scenery: {kind:'maxim',x,d,yaw}.
for(const kind of gunKinds) builders[kind]=s=>{
  stands[kind](s)
  const from=s.parts.length
  heads[kind](s)
  spades[kind](s)
  for(const g of s.parts.slice(from)) g.translate(0,boreHeight,0)
}

// Cast iron, cut into squares so that it breaks where it should.
export function grenadeShape(s){
  const rows=[]
  for(let i=0;i<=22;i++){
    const a=i/22*PI
    rows.push([Math.max(.001,.029*sin(a))*(i%4===0 && i%22?.93:1),-.041*cos(a)])
  }
  s.turned(rows,(x,y,z)=>Math.abs(sin(Math.atan2(z,x)*4))<.13?0x1c1f1d:0x3a3f38,24)
  s.rod([0,.036,0],[0,.057,0],.0105,worn,.0095,12)
  s.box(.012,.004,.036,worn,0,.059,.012)
  s.box(.012,.056,.003,worn,0,.03,.031,-.12)
}
builders.grenade=s=>{
  grenadeShape(s)
  for(const g of s.parts) g.rotateZ(PI/2).translate(0,.029,0)
}
let egg
export const grenadeGeometry=()=>{
  if(egg) return egg
  const s=new Shape()
  grenadeShape(s)
  return egg=s.geometry
}

// ---- In use ----------------------------------------------------------------
const forward=new T.Vector3()
export class OrdnanceArt{
  constructor(view){
    this.view=view
    this.guns=new Map()
    this.eggs=[]
    this.dots=null
  }
  update(game){
    if(game.guns?.length || this.guns.size) this.emplacements(game)
    if(game.grenades?.length || this.eggs.length) this.loose(game)
    if(game.arm || this.dots?.visible) this.arc(game)
  }
  emplacements(game){
    const {scene,field}=this.view
    for(const [gun,mesh] of this.guns) if(!game.guns?.includes(gun)){
      scene.remove(mesh)
      this.guns.delete(gun)
    }
    for(const gun of game.guns??[]){
      let mesh=this.guns.get(gun)
      if(!mesh){
        mesh=gunMesh(gun.kind)
        const flash=new T.Sprite(new T.SpriteMaterial({map:this.view.tex.flash,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
        flash.visible=false
        mesh.userData.tip.add(flash)
        mesh.userData.flash=flash
        scene.add(mesh)
        this.guns.set(gun,mesh)
      }
      const {head,flash,feed,handles}=mesh.userData
      handles.visible=game.manning!==gun
      const lifted=gun.state==='carried',ground=field.ground(gun)
      const setting=gun.state==='setting'?Math.min(1,(game.clock-gun.setAt)/.9):1
      mesh.position.set(gun.x,ground+(lifted?.34:.34*(1-setting)),-gun.d)
      // It turns on its legs. Only when it is moved do they come along.
      mesh.rotation.set(0,-(lifted || setting<1?gun.aim:gun.yaw),0,'YXZ')
      head.rotation.y=lifted?0:-(gun.aim-(setting<1?gun.aim:gun.yaw))
      head.rotation.x=-gun.pitch
      head.position.z=-.014*gun.recoil
      if(gun.broken){
        mesh.rotation.z=.95
        mesh.position.y=ground+.14
        head.rotation.x=.5
      }
      feed.visible=!lifted && gun.rounds>0 && !gun.broken
      if(gun.kind==='type3'){
        // The strip runs in from his left as it is used up, and the next one
        // is pushed in after it.
        const [shells]=feed.children,left=clamp(gun.rounds,0,30),fresh=gun.feeding>0
        feed.visible=!lifted && !gun.broken && (fresh?gun.feeding<1.3:gun.rounds>0)
        if(fresh) feed.position.copy(feedAt(gun.feeding))
        else feed.position.set(-pitch*(30-left),0,0)
        shells.geometry.setDrawRange(fresh?0:(30-left)*shells.geometry.userData.one,Infinity)
      }
      const age=game.clock-gun.shotAt,pulse=age<0?0:Math.max(0,1-age/.045)
      flash.visible=pulse>0
      if(pulse){
        flash.material.rotation=gun.rounds*2.4
        flash.material.opacity=pulse*(this.view.options.still?.2:1)
        flash.scale.setScalar(.62*(1.25-.25*pulse))
      }
    }
  }
  loose(game){
    const {scene,field}=this.view,list=game.grenades??[]
    while(this.eggs.length<list.length){
      const mesh=new T.Mesh(grenadeGeometry(),this.iron??=new T.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.4}))
      mesh.castShadow=true
      mesh.rotation.order='YXZ'
      scene.add(mesh)
      this.eggs.push(mesh)
    }
    for(const [i,mesh] of this.eggs.entries()){
      const g=list[i]
      mesh.visible=!!g
      if(!g) continue
      mesh.position.set(g.x,g.h,-g.d)
      mesh.rotation.set(g.turn,Math.PI-Math.atan2(g.vx,g.vd||.001),g.lying?PI/2:0)
      // Half as big again as it is. The eye makes as much of one that is coming.
      mesh.scale.setScalar(1.45)
    }
  }
  // A few faint beads along the way it would go, and where it would come down.
  arc(game){
    const {scene}=this.view
    if(!this.dots){
      const beads=this.dots=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({color:0xfff0d2,transparent:true,opacity:.8,depthWrite:false,toneMapped:false}),20)
      beads.frustumCulled=false
      beads.pose=new T.Matrix4()
      this.ring=new T.Mesh(new T.RingGeometry(.4,.5,36).rotateX(-PI/2),new T.MeshBasicMaterial({color:0xfff0d2,transparent:true,opacity:.8,depthWrite:false,depthTest:false,toneMapped:false,side:T.DoubleSide}))
      scene.add(beads,this.ring)
    }
    const {arm}=game,{dots,ring}=this
    const shown=!!arm?.end && arm.let==null && game.clock-arm.at>.22
    dots.visible=ring.visible=shown
    if(!shown) return
    const {path,end,safe}=arm,n=Math.floor(path.length/3),camera=this.view.camera
    let count=0
    // Nothing right before the eyes. It starts some way out.
    for(let i=Math.floor(n*.16);i<n && count<20;i+=Math.max(1,Math.ceil(n*.84/19))){
      const x=path[i*3],y=path[i*3+1],z=-path[i*3+2]
      const size=.0056*forward.set(x,y,z).distanceTo(camera.position)+.004
      dots.setMatrixAt(count++,dots.pose.makeScale(size,size,size).setPosition(x,y,z))
    }
    dots.count=count
    dots.instanceMatrix.needsUpdate=true
    ring.position.set(end.x,this.view.field.ground(end)+.07,-end.d)
    ring.scale.setScalar(Math.max(1,ring.position.distanceTo(camera.position)/11))
    dots.material.color.set(safe?0xfff0d2:0xff7a55)
    ring.material.color.copy(dots.material.color)
  }
  // What a round leaves at the muzzle. The tip is where it was last drawn.
  fired(gun){
    const {view}=this,mesh=this.guns.get(gun)
    if(!mesh) return
    const tip=mesh.userData.tip.getWorldPosition(new T.Vector3())
    const at={x:tip.x,y:tip.y,d:-tip.z},jet=forward.set(Math.sin(gun.aim),Math.sin(gun.pitch),-Math.cos(gun.aim)).clone()
    const opacity=view.options.still?.1:.3
    view.puff(at,0xc9c6bb,.36,.7,.4,.7,{opacity,jet,speed:3})
    if(gun.rounds%3===0) view.puff(at,0xb3b3af,.5,1.3,.5,.9,{opacity:opacity*.9,jet,speed:1.2})
    if(!view.options.still && !view.options.reduced && view.camera.position.distanceTo(tip)<40){
      view.burstLight.position.copy(tip)
      // Right in front of his own face it would bleach the whole gun.
      if(gun.trigger) view.burstLight.position.addScaledVector(jet,1.3)
      view.burstLight.intensity=Math.max(view.burstLight.intensity,(gun.trigger?6:13)*(1+1.6*(view.art.night?.value??0)))
    }
  }
}
