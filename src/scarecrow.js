import * as T from 'three'
import {random} from './field.js'
import {Shape as Builder} from './props.js'

// The coats Eun-ji hangs up before they leave the camp. Across a dark field
// they have shoulders, a hat and a rifle. From close by they are straw, two
// bean poles and somebody's old padded coat.
const {PI,sin,cos,abs,min,max,sqrt}=Math
// Seen from three metres at most, so the rope can be coarser.
class Shape extends Builder{
  rope(points,r,color,closed){return super.rope(points,r,color,closed,.04)}
}
const straw=[0xc9a95d,0xb8954a,0xd8bd77,0xa27f3f],pole=0x7b5a3a,sacking=0xa88f62
const looks=[
  {coat:0x5f625f,hat:0x4a3a2c,tilt:.06,arm:.94,hang:.72},
  {coat:0x7a6146,hat:0x3b322b,tilt:.34,arm:1.04,hang:.62},
  {coat:0x9a917d,hat:0x584532,tilt:-.1,arm:.88,hang:.8}
]
const tone=new T.Color(),ease=x=>x*x*(3-2*x),clamp=(x,a,b)=>max(a,min(b,x))
const mix=(rows,y)=>{
  let i=1
  while(i<rows.length-1 && rows[i][0]<y) i++
  const [a,b]=[rows[i-1],rows[i]],t=ease(clamp((y-a[0])/(b[0]-a[0]),0,1))
  return a.slice(1).map((v,k)=>v+(b[k+1]-v)*t)
}
// Height, half width, half depth, and how far it hangs forward.
const cut=[[.5,.285,.19,.012],[.72,.262,.172,.01],[.93,.226,.148,.004],[1.12,.252,.158,.002],[1.27,.262,.145,-.004],[1.36,.205,.112,-.008],[1.43,.088,.078,-.006]]
function coat(s,color,rng){
  const rows=22,sides=34,g=new T.CylinderGeometry(1,1,1,sides,rows,true),{position}=g.attributes
  const shades=new Float32Array(position.count)
  for(let i=0;i<position.count;i++){
    const y=.5+(position.getY(i)+.5)*.93,a=Math.atan2(position.getX(i),position.getZ(i))
    const [w,l,z]=mix(cut,y)
    // Cotton wadding sewn in rows. It bulges between the stitches, and an
    // empty coat falls in where there is no chest.
    const quilt=abs(sin((y-.5)/.93*rows*.5*PI*.98)),fold=.02*sin(a*5+y*3)*(1-ease(clamp((y-.6)/.5,0,1)))
    const hollow=.024*max(0,cos(a))*ease(clamp(1-abs(y-1.02)/.3,0,1))
    const k=1+.035*quilt+fold
    position.setXYZ(i,w*sin(a)*k,y-.028*sin(a*2.5+1)*ease(clamp(1-(y-.5)/.2,0,1)),l*cos(a)*k-hollow+z)
    const flap=abs(a-.2-.34*(1.43-y))<.05
    shades[i]=(flap?.62:.84+.2*quilt)*(.9+.14*sin(a*3+y*7))*(y<.62?.8:1)
  }
  g.computeVertexNormals()
  const index=g.index.array
  s.add(g,(x,y,z,i)=>tone.set(color).multiplyScalar(shades[index[i]]).getHex())
  // Patches, in whatever cloth there was.
  for(const [x,y,c] of [[-.12,.78,.72],[.17,1.08,1.25]]){
    const [w,l]=mix(cut,y)
    s.box(.1,.1,.008,(X,Y)=>tone.set(color).multiplyScalar(c*(.9+.1*sin(X*300+Y*200))).getHex(),x,y,l*sqrt(1-(x/w)**2)+.004,-.05,Math.atan2(x/w,l/w),.12*rng())
  }
  // Rice-straw rope for a belt.
  for(const y of [.945,.968]){
    const [w,l]=mix(cut,y)
    s.rope(Array.from({length:18},(_,i)=>[w*1.05*sin(i/18*2*PI),y+.004*sin(i*2),l*1.07*cos(i/18*2*PI)]),.0095,0xb49150,true)
  }
  s.rope([[.03,.955,.165],[.05,.9,.185],[.035,.83,.18]],.008,0xb49150)
}
// Radius along the arm, with a stuffed bulge at the elbow.
function sleeve(s,points,color){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'centripetal'),steps=14,sides=12
  const g=new T.TubeGeometry(curve,steps,1,sides),{position}=g.attributes
  const centre=new T.Vector3()
  for(let i=0;i<=steps;i++){
    curve.getPointAt(i/steps,centre)
    const r=.083-.02*i/steps+.007*abs(sin(i*1.35))
    for(let k=0;k<=sides;k++){
      const n=i*(sides+1)+k
      position.setXYZ(n,centre.x+(position.getX(n)-centre.x)*r,centre.y+(position.getY(n)-centre.y)*r,centre.z+(position.getZ(n)-centre.z)*r)
    }
  }
  g.computeVertexNormals()
  s.add(g,(x,y,z)=>tone.set(color).multiplyScalar(.8+.16*abs(sin(y*34))+.05*sin(x*90)).getHex())
}
function tuft(s,rng,x,y,z,dir,count,length,spread){
  const along=new T.Vector3(),from=new T.Vector3()
  for(let i=0;i<count;i++){
    along.set(dir[0]+(rng()-.5)*spread,dir[1]+(rng()-.5)*spread,dir[2]+(rng()-.5)*spread).normalize().multiplyScalar(length*(.55+.7*rng()))
    from.set(x+(rng()-.5)*.075,y+(rng()-.5)*.03,z+(rng()-.5)*.07)
    s.rod(from.toArray(),along.add(from).toArray(),.0042,straw[Math.floor(rng()*4)],.0016,3)
  }
}
function body(look,rng){
  const s=new Shape(),{coat:cloth,arm}=look
  s.rod([0,-.05,-.03],[.012,1.6,-.02],.027,pole,.021).rod([-.4,1.325,-.012],[.41,1.335,-.02],.02,pole,.016)
  for(const x of [-.045,.045]) s.rope([[x,1.27,.03],[-x*.6,1.33,.035],[-x,1.39,.01],[-x*.4,1.33,-.05],[x,1.27,.03]],.006,0xb49150)
  // Two sheaves under the hem do for a pair of legs in the dark.
  for(const side of [-1,1]){
    const x=side*.115
    s.rod([x*1.25,0,.01],[x,.62,0],.05,(X,Y,Z)=>straw[Math.floor(abs(sin(X*410+Z*530))*3.99)],.062,12)
    for(const y of [.17,.38]) s.rope(Array.from({length:10},(_,i)=>[x*(1.25-.25*y/.62)+.059*cos(i/10*2*PI),y,.01+.059*sin(i/10*2*PI)]),.006,0x9c7a40,true)
    tuft(s,rng,x*1.25,.035,.01,[side*.25,-.15,.35],12,.11,1.1)
  }
  coat(s,cloth,rng)
  // The right sleeve is tied to the "rifle". The left hangs with nobody in it.
  sleeve(s,[[-.17,1.335,-.01],[-.3,1.29,0],[-.35,1.08,.07],[-.25,arm,.2]],cloth)
  sleeve(s,[[.17,1.335,-.01],[.31,1.28,0],[.345,1.02,.02],[.33,look.hang,.05]],cloth)
  tuft(s,rng,-.24,arm,.215,[.5,-.1,.8],14,.12,1)
  tuft(s,rng,.33,look.hang-.01,.05,[.05,-1,.1],18,.15,.7)
  tuft(s,rng,0,1.43,0,[0,.6,.5],16,.1,1.7)
  // A bean sack with nothing drawn on it.
  s.ball(.093,.122,.1,(x,y,z)=>tone.set(sacking).multiplyScalar(.86+.18*abs(sin(x*260)*sin(y*260))).getHex(),new T.Matrix4().makeTranslation(.004,1.55,0),(x,y,z)=>.9+.12*sin(y*40+x*22))
  s.rope(Array.from({length:12},(_,i)=>[.062*cos(i/12*2*PI),1.452,.062*sin(i/12*2*PI)]),.007,0x9c7a40,true)
  return s.geometry
}
// A winter hat with the flaps down, worn thin.
function hat(look){
  const s=new Shape(),fur=(x,y,z)=>tone.set(look.hat).multiplyScalar(.72+.5*abs(sin(x*190+y*70)*cos(z*210+y*90))).getHex()
  s.ball(.119,.088,.127,(x,y,z)=>tone.set(look.hat).multiplyScalar(1.12+.1*sin(x*50)).getHex(),new T.Matrix4().makeTranslation(0,.052,0))
  s.add(new T.TorusGeometry(.112,.031,9,30),fur,new T.Matrix4().makeRotationX(PI/2).setPosition(0,.02,.002))
  s.ball(.082,.045,.022,fur,new T.Matrix4().makeRotationX(-.22).setPosition(0,.058,.12))
  for(const side of [-1,1]) s.ball(.021,.082,.055,fur,new T.Matrix4().makeRotationZ(side*.13).setPosition(side*.119,-.055,-.004))
  return s.geometry
}
function rifle(look){
  const s=new Shape(),{arm}=look
  const bark=(x,y,z)=>tone.set(0x5c4430).multiplyScalar(.82+.3*abs(sin(y*37+x*60))).getHex()
  s.rope([[-.245,arm-.42,.27],[-.236,arm-.1,.215],[-.226,1.2,.155],[-.222,1.5,.09],[-.205,1.83,.02]],.0165,bark)
  s.rod([-.24,arm-.44,.275],[-.238,arm-.2,.235],.031,bark,.022).rod([-.226,1.21,.153],[-.27,1.25,.175],.009,bark,.005)
  for(let i=0;i<3;i++) s.rope(Array.from({length:9},(_,k)=>[-.238+.03*cos(k/9*2*PI),arm+.012*i+.004*sin(k),.21+.03*sin(k/9*2*PI)]),.005,0xb49150,true)
  s.rope([[-.226,1.5,.09],[-.29,1.25,.13],[-.262,arm-.12,.215]],.007,0x4b3a2b)
  return s.geometry
}

export class Scarecrows{
  constructor(scene){
    this.scene=scene
    this.shown=new Map()
    this.material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  }
  add(a){
    const n=Number(/\d+$/.exec(a.key??'')?.[0]??a.seed)%looks.length,look=looks[n],rng=random(70+n)
    const root=new T.Group(),part=geometry=>{
      const mesh=new T.Mesh(geometry,this.material)
      mesh.castShadow=mesh.receiveShadow=true
      root.add(mesh)
      return mesh
    }
    root.rotation.order='YXZ'
    const entry={root,look,n,body:part(body(look,rng)),rifle:part(rifle(look)),hat:part(hat(look)),jolts:[],fell:a.hp>0?null:-Infinity}
    this.scene.add(root)
    this.shown.set(a,entry)
    return entry
  }
  // A bullet goes through and takes some of the stuffing with it.
  jolt(a){this.shown.get(a)?.jolts.push(this.clock)}
  sync(people,field,clock,still){
    this.clock=clock
    for(const [a,entry] of this.shown) if(!people.includes(a)){
      this.scene.remove(entry.root)
      for(const mesh of entry.root.children) mesh.geometry.dispose()
      this.shown.delete(a)
    }
    for(const a of people){
      if(!a.dummy) continue
      const entry=this.shown.get(a)??this.add(a),{root,look,n}=entry
      root.visible=!a.hidden
      if(!(a.hp>0)) entry.fell??=clock
      else entry.fell=null
      const age=entry.fell===null?-1:clock-entry.fell
      let shake=0
      entry.jolts=entry.jolts.filter(at=>clock-at<.7)
      for(const at of entry.jolts) shake+=exp(clock-at)*sin((clock-at)*38)
      const wind=still?0:.012*sin(clock*1.3+n*2)+.006*sin(clock*3.7+n)
      // The cross-tie goes first, so the shoulders drop. Then the pole
      // snaps at the ground and the whole man lies down at once.
      const sag=ease(clamp(age/.42,0,1)),t=clamp((age-.38)/.62,0,1)
      const bounce=age>1?.075*max(0,sin((age-1)*11))*Math.exp(-(age-1)*7):0
      const back=1.5*t*t-bounce
      root.position.set(a.x,field.ground(a),-a.d)
      root.rotation.set(-back-.05*sag+.05*shake,PI-a.yaw,wind*(1-t)+.16*sag*(n%2?-1:1)*(1-.5*t))
      entry.body.scale.set(1+.05*sag,1-.09*sag,1-.32*t)
      entry.body.rotation.y=.1*shake
      entry.rifle.rotation.set(-.12*t,0,.42*sag+.2*t)
      entry.rifle.position.set(0,0,.05*t)
      // The hat has its own opinion about falling.
      const off=clamp((age-.5)/.6,0,1)
      entry.hat.position.set(.01+.34*off,1.607-.15*sag+.34*sin(off*PI)*.5+.1*off,.004+.12*off)
      entry.hat.rotation.set(-.05+1.2*off,.5*off,look.tilt+.12*shake+1.1*off)
    }
  }
}
const exp=age=>Math.exp(-age*7)
