import * as T from 'three'
import {Shape,builders} from './props.js'

// The two heavy guns, the grenades and what is drawn while they are in use.
// What is known about them, and what is only likely, is in docs/weapons.md.
//
// Built in metres round the point on the ground between the legs, with the
// muzzle towards +z like every other prop. `gunMesh` turns them to face north.
const {PI,sin,cos}=Math
const steel=0x33373a,blued=0x23272a,worn=0x6a6d6a,brass=0xb98b45,wood=0x6a4630,canvas=0xa3946c,green=0x474c39
export const boreHeight=.72

const along=(z,y=0,x=0)=>new T.Matrix4().makeRotationX(PI/2).setPosition(x,y,z)
const lathe=(s,color,rows,y=0,x=0,sides=20)=>s.turned(rows.map(([z,r])=>[r,z]),color,sides,along(0,y,x))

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
    s.box(.078,.12,.36,blued,0,-.012,-.06)
    s.box(.086,.03,.33,steel,0,-.07,-.06)
    s.box(.062,.022,.3,steel,0,.056,-.05)
    lathe(s,blued,[[.1,.001],[.1,.03],[.14,.034],[.14,.001]])
    // The deep rings that carry the heat away.
    const fins=[]
    for(let i=0;i<19;i++) fins.push([.14+i*.0235,.024],[.14+i*.0235,.047],[.1505+i*.0235,.047],[.1505+i*.0235,.024])
    lathe(s,steel,fins,0,0,18)
    lathe(s,blued,[[.58,.03],[.6,.02],[.86,.0155],[.87,.024],[.905,.026],[.905,.008],[.88,.008]])
    lathe(s,steel,[[.1,.001],[.1,.017],[.62,.017],[.64,.012],[.64,.001]],-.058)
    s.box(.02,.05,.022,steel,0,-.03,.62)
    s.box(.008,.03,.018,blued,0,.034,.84)
    s.box(.05,.012,.02,blued,0,.072,-.17)
    s.box(.03,.05,.006,blued,0,.095,-.17)
    // Where the strip goes in on his left, and comes out again.
    s.box(.06,.03,.075,steel,.062,.03,.05)
    s.box(.04,.018,.07,steel,-.056,.03,.05)
    // Two handles, and the bar between them for the thumbs.
    for(const x of [-1,1]){
      s.rod([x*.03,-.045,-.23],[x*.058,-.05,-.3],.009,steel)
      s.rod([x*.03,.04,-.23],[x*.058,.055,-.3],.009,steel)
      s.rod([x*.058,-.048,-.3],[x*.058,.053,-.3],.017,wood,.015,12)
    }
    s.box(.07,.014,.012,worn,0,.012,-.262)
    s.rod([-.05,.03,-.02],[-.095,.03,-.02],.008,worn)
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
    for(const x of [-1,1]) s.rod([x*.055,-.07,-.41],[x*.055,.03,-.41],.0165,wood,.0165,12)
    s.box(.15,.018,.028,steel,0,.04,-.39)
    s.box(.13,.016,.028,steel,0,-.082,-.39)
    s.box(.026,.04,.012,worn,0,.012,-.375)
    s.box(.13,.045,.07,steel,0,.025,.02)
    // The crank handle on the right, over which many have barked their knuckles.
    s.rod([-.055,0,-.1],[-.075,0,-.1],.02,worn)
    s.rod([-.07,0,-.1],[-.075,.055,-.17],.009,worn)
  }
}
// Rounds side by side, the way they lie in the strip or the belt.
const feeds={
  type3(s){
    s.box(.4,.004,.062,brass,.29,.034,.05)
    for(let i=0;i<14;i++) s.rod([.1+.0275*i,.043,.018],[.1+.0275*i,.043,.082],.0065,0xc6974c,.004,6)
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

const shared=new Map()
function part(table,kind,metalness=.55,roughness=.5){
  const key=(table===stands?'stand':table===heads?'head':'feed')+kind
  if(!shared.has(key)){
    const s=new Shape()
    table[kind](s)
    shared.set(key,s.geometry)
  }
  const mesh=new T.Mesh(shared.get(key),new T.MeshStandardMaterial({vertexColors:true,roughness,metalness}))
  mesh.userData.shared=true
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}
// Faces north. userData: head (turns and tips), tip, feed, grips.
export function gunMesh(kind){
  const root=new T.Group()
  root.name=kind
  const turned=new T.Group(),head=new T.Group()
  turned.rotation.y=PI
  head.position.y=boreHeight
  head.rotation.order='YXZ'
  const feed=part(feeds,kind,.5,.42)
  head.add(part(heads,kind),feed)
  turned.add(part(stands,kind,.35,.62),head)
  const tip=new T.Object3D()
  tip.position.z=kind==='type3'?.92:.87
  head.add(tip)
  root.add(turned)
  const back=kind==='type3'?-.3:-.41
  Object.assign(root.userData,{head,tip,feed,grips:[1,-1].map(x=>new T.Vector3(x*.057,0,back))})
  return root
}
// The same thing as scenery: {kind:'maxim',x,d,yaw}.
for(const kind of gunKinds) builders[kind]=s=>{
  stands[kind](s)
  const from=s.parts.length
  heads[kind](s)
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
      const {head,flash,feed}=mesh.userData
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
        // The strip runs in from his left as it is used up.
        const left=Math.min(1,gun.rounds/30)
        feed.position.x=-.36*(1-left)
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
