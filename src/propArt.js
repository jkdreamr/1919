import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {distance} from './field.js'

// Draws the things an operation can open, break or push. The state comes from
// objects.js every frame, so a door on screen can't disagree with the one the
// guards walk through. Only things placed with a `look` are drawn here.
const oak=0x73513a,dark=0x4a3224,pale=0x9a7650,iron=0x454442,black=0x2b2b2b,brass=0xbe9252
const colour=new T.Color(),matrix=new T.Matrix4(),spin=new T.Euler(),turn=new T.Quaternion(),place=new T.Vector3(),size=new T.Vector3(1,1,1)

// parts: [x,y,d,w,h,l,color,yaw,pitch,roll] boxes in metres, or a geometry.
function build(parts){
  const list=parts.map(([x,y,d,w,h,l,color,yaw=0,pitch=0,roll=0,round=0])=>{
    const g=round?new T.CylinderGeometry(w/2,w/2,h,round).toNonIndexed():new T.BoxGeometry(w,h,l).toNonIndexed()
    g.applyMatrix4(matrix.compose(place.set(x,y,-d),turn.setFromEuler(spin.set(pitch,-yaw,roll)),size))
    const count=g.attributes.position.count,tint=new Float32Array(count*3)
    colour.set(color)
    for(let i=0;i<count;i++) tint.set([colour.r,colour.g,colour.b],i*3)
    g.setAttribute('color',new T.BufferAttribute(tint,3))
    return g
  })
  return mergeGeometries(list)
}

// A barred panel, hinged on its south edge. Matches cellFront().
function cellPanel(){
  const parts=[]
  for(const u of [-.397,-.174,.174,.397]) parts.push([0,1.57,u,.045,3.1,.045,iron])
  for(const u of [-.559,.559]) parts.push([0,1.57,u,.06,3.1,.06,black])
  for(const y of [.307,1.087,2.266,2.56]) parts.push([0,y,0,.075,.097,1.16,black])
  parts.push([0,1.101,.42,.12,.27,.3,iron],[-.066,1.08,.42,.02,.09,.09,brass],[-.05,2.266,0,.03,.17,.34,0x8d8872])
  return parts.map(p=>[p[0],p[1],p[2]+.59,...p.slice(3)])
}
function leaf(w,h=2.05,tone=oak){
  const parts=[],n=Math.max(4,Math.round(w/.21))
  for(let i=0;i<n;i++){
    colour.set(tone).offsetHSL(0,0,((i*7)%5-2)*.018)
    parts.push([(i+.5)*w/n,h/2,0,w/n-.012,h-.03,.055,colour.getHex()])
  }
  for(const y of [.26,h*.53,h-.24]) parts.push([w/2,y,-.045,w-.05,.12,.045,dark])
  for(const y of [.26,h-.24]) parts.push([w*.24,y,-.078,w*.46,.055,.016,black])
  parts.push([w-.17,1.03,-.08,.11,.2,.04,iron],[w-.17,1.03,.05,.09,.16,.05,iron])
  return parts
}
function grate(w,h){
  const parts=[]
  for(let u=.08;u<w;u+=.16) parts.push([u,h/2,0,.04,h,.04,iron])
  for(const y of [.05,h/2,h-.05]) parts.push([w/2,y,0,w,.07,.06,black])
  return parts
}

const looks={
  cell:{parts:cellPanel,swing:1.86},
  door:{parts:t=>leaf(Math.max(t.w,t.l)),swing:1.75},
  double:{parts:t=>leaf(Math.max(t.w,t.l)/2,2.9,0x5f4431),swing:1.5,pair:true},
  grate:{parts:t=>grate(Math.max(t.w,t.l),2),swing:0,aside:true}
}

export class PropArt {
  constructor(scene,field,tex,art){
    Object.assign(this,{scene,field,things:new Map(),shared:new Map(),lanterns:[]})
    this.glow=art.glow.bind(art)
    this.wood=new T.MeshLambertMaterial({vertexColors:true,map:tex?.timber??null})
    this.metal=new T.MeshPhongMaterial({vertexColors:true,specular:0x55504a,shininess:26})
    // Two lanterns can throw light at once. The rest only show their flame.
    this.lights=[0,1].map(()=>{
      const light=new T.PointLight(0xffa85c,0,8.5,1.6)
      scene.add(light)
      return light
    })
  }
  geometry(thing){
    const id=thing.look+':'+Math.max(thing.w,thing.l)
    if(!this.shared.has(id)) this.shared.set(id,build(looks[thing.look].parts(thing)))
    return this.shared.get(id)
  }
  make(thing){
    const look=looks[thing.look]
    const material=thing.look==='cell'||thing.look==='grate'?this.metal:this.wood
    const along=thing.w>thing.l,span=Math.max(thing.w,thing.l)
    const leaves=(look.pair?[-1,1]:[-1]).map(side=>{
      const hinge=new T.Group()
      const mesh=new T.Mesh(this.geometry(thing),material)
      mesh.castShadow=mesh.receiveShadow=true
      hinge.add(mesh)
      // Cell panels are modelled along d, everything else along x.
      if(thing.look==='cell') hinge.position.set(thing.x+(thing.x>0?-.04:.04),0,-(thing.d-.59))
      else if(along) hinge.position.set(thing.x+side*span/2,0,-thing.d)
      else hinge.position.set(thing.x,0,-(thing.d-span/2))
      hinge.userData={side,rest:thing.look==='cell'?0:along?(side>0?Math.PI:0):Math.PI/2}
      this.scene.add(hinge)
      return hinge
    })
    const item={thing,look,leaves,open:null}
    this.things.set(thing,item)
    return item
  }
  update(game,dt,t){
    const {p}=game
    for(const thing of this.field.things?.values()??[]){
      if(!looks[thing.look]) continue
      const item=this.things.get(thing)??this.make(thing)
      const near=distance(p,thing)<55
      const target=thing.state==='open'||thing.state==='broken'?1:0
      // A door already open when the chapter loads doesn't swing on screen.
      item.open=item.open==null||game.clock<.1?target:item.open+(target-item.open)*(1-Math.exp(-dt*(thing.look==='double'?2.4:5)))
      for(const hinge of item.leaves){
        hinge.visible=near
        const {side,rest}=hinge.userData
        const swing=(thing.turns??1)*item.look.swing*item.open
        hinge.rotation.set(0,rest+(thing.look==='cell'?(thing.x>0?-swing:swing):side*-swing),0)
        if(item.look.aside){
          // Pulled out and left leaning against the wall beside the hole.
          hinge.position.set(thing.x-.42*item.open,0,-(thing.d-Math.max(thing.w,thing.l)/2)+1.7*item.open)
          hinge.rotation.set(0,rest,0)
          hinge.rotateX(.16*item.open)
        }
        if(thing.state==='broken' && !item.look.aside && thing.look!=='cell'){
          hinge.rotation.set(0,rest,0)
          hinge.rotateX(-1.42*item.open)
        }
      }
    }
    this.carryLanterns(game,t)
  }
  carryLanterns(game,t){
    const {p}=game
    const held=game.people.filter(a=>a.lantern && a.hp && !a.hidden && distance(a,p)<46)
      .sort((a,b)=>distance(a,p)-distance(b,p))
    while(this.lanterns.length<held.length){
      const body=new T.Mesh(this.lamp??=build([[0,0,0,.13,.2,.13,0x33302c],[0,.12,0,.17,.025,.17,black],[0,-.11,0,.17,.025,.17,black],[0,.2,0,.015,.14,.015,black]]),this.metal)
      const flame=new T.Mesh(this.wick??=new T.BoxGeometry(.142,.15,.142),this.fire??=new T.MeshBasicMaterial({color:0xffcf86}))
      const halo=this.glow(0,0,0,1.5,0xffaa56,.5)
      body.add(flame)
      this.scene.add(body)
      this.lanterns.push({body,halo})
    }
    for(const [i,{body,halo}] of this.lanterns.entries()){
      const a=held[i]
      body.visible=halo.visible=!!a
      if(!a) continue
      const sway=.05*Math.sin(t*3.1+a.seed)*(a.walk||.2)
      const x=a.x+.34*Math.cos(a.yaw)+.2*Math.sin(a.yaw),d=a.d-.34*Math.sin(a.yaw)+.2*Math.cos(a.yaw)
      const y=this.field.ground(a)+.72+(a.calm?.0:.05)
      body.position.set(x,y,-d)
      body.rotation.set(sway,a.yaw,sway)
      halo.position.copy(body.position)
    }
    for(const [i,light] of this.lights.entries()){
      const a=held[i],lamp=this.lanterns[i]
      light.intensity=a?9*(.93+.07*Math.sin(t*9+i*2)):0
      if(a) light.position.copy(lamp.body.position).add(place.set(0,.32,0))
    }
  }
}

// There are more lamps than lights. The nearest ones get them, so the number
// of lights never changes and no material has to compile again.
export function lightLamps(lamps,game){
  const lights=lamps.map(lamp=>lamp.light).filter(Boolean)
  const near=[...lamps].sort((a,b)=>distance(a,game.p)-distance(b,game.p))
  for(const lamp of lamps){
    const lit=!game.brokenLamps?.has(lamp.d)
    lamp.bulb.visible=lamp.halo.visible=lamp.pool.visible=lit
  }
  for(const [i,light] of lights.entries()){
    const lamp=near[i]
    light.position.copy(lamp.bulb.position)
    light.intensity=game.brokenLamps?.has(lamp.d)?0:7
  }
}
