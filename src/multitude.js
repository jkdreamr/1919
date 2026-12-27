import * as T from 'three'
import {actor,distantActor} from './cast.js'
import {actorLight} from './grounding.js'
import {random,distance} from './field.js'

// The crowd behind the named marchers. They fill the verges of the March
// First street, never own a collision block and always give way to Jun-seo.
const front=41, rear=-11.5
const alleys=[-4.5,7.5,16.5,25.5,34.5]
const backLane=11.3
const across=new T.Vector3(1,0,0), sideways=new T.Vector3(0,0,1)

// Long white coats, horsehair hats and bare heads, as in the photographs of
// the crowd outside Deoksu Palace. Women walk among the men.
const wardrobes=[
  {role:'man',seed:204,coat:0xc9c2b0,gat:true},{role:'woman',seed:311},
  {role:'man',seed:417,coat:0xbfb9a7},{role:'man',seed:523},
  {role:'woman',seed:632},{role:'man',seed:745,coat:0xd2cbb8,gat:true},
  {role:'man',seed:851},{role:'woman',seed:967},
  {role:'man',seed:1073,coat:0xb3ad9e},{role:'man',seed:1181,coat:0x37393f},
  {role:'woman',seed:1290},{role:'man',seed:1399}
]

const approach=(value,goal,step)=>value+Math.max(-step,Math.min(step,goal-value))

export class Multitude {
  constructor(field,trunks=[],share=1){
    this.field=field
    this.people=[]
    this.dropped=[]
    const rng=random(19190301)
    const clear=(x,d)=>field.open(x,d,.3) && !trunks.some(t=>Math.hypot(t.x-x,t.d-d)<.62)
    const seat=(x,d,order)=>{
      const chance=rng(),keep=rng()
      x+=(rng()-.5)*.3
      d+=(rng()-.5)*.42
      const traits=[rng(),rng(),rng(),rng(),rng()]
      if(chance<.07 || keep>share || !clear(x,d)) return
      const side=Math.sign(x)||1
      const a={
        x,d,seatX:x,seatD:d,side,yaw:0,walk:0,wave:0,duck:0,lean:0,
        cycle:traits[0]*6.28,trait:traits[1],bold:traits[2],
        size:.965+.07*traits[3],shade:.86+.2*traits[4],
        flag:traits[2]<.52,cloth:.5+.3*traits[3],
        state:'stand',next:traits[4]*5,toX:x,toD:d,path:null,lane:3.35+.62*traits[1]
      }
      a.facing=-side*(Math.abs(x)>2.8?.16+.42*traits[4]:.1*(traits[4]-.5))
      a.yaw=a.facing
      // A quarter are still hurrying in through the alleys as the march forms.
      if(Math.abs(x)>3 && d>0 && traits[0]<.25){
        a.state='away'
        a.enter=1+traits[1]*48
        a.alley=this.exit(a,false)
        a.x=side*backLane
        a.d=a.alley
      }
      this.people.push(a)
    }
    let order=0
    for(let d=rear;d<front;d+=.8) for(const side of [-1,1]){
      for(const x of [3.36,4.08,4.8]) seat(side*x,d,order++)
    }
    for(let d=rear;d<-1.2;d+=.86) for(let x=-2.6;x<=2.7;x+=.74) seat(x,d,order++)
    // Neighbours in the street never share a face or a coat.
    this.people.sort((a,b)=>a.seatD-b.seatD).forEach((a,i)=>{a.kind=i%wardrobes.length})
  }
  exit(a,away=true){
    let best=alleys[0],cost=Infinity
    for(const d of alleys){
      // Run with the guns behind them unless the next gap is very close.
      const price=Math.abs(d-a.d)+(away&&d>a.d?5:0)
      if(price<cost){cost=price;best=d}
    }
    return best
  }
  alarm(settled){
    this.panicked=true
    for(const a of this.people){
      const at=settled?-100:(front+4-a.d)*.031+a.trait*.65
      a.react=this.clock+at
      a.drops=a.flag && a.bold<.4
      a.cowers=a.trait>.9 && a.state==='stand' && Math.abs(a.x)>3
      a.leave=a.react+.18+.5*a.bold+(a.cowers?7+9*a.bold:0)
      if(settled){
        if(a.drops && a.state==='stand') this.drop(a,-100)
        a.state='gone'
        a.flag=false
      }
    }
  }
  // Nobody is in the street until somebody reads. Every line that carries
  // brings out one more lane. part goes from 0 to 1.
  answer(part){
    const first=this.turnout===undefined || part<this.turnout
    this.turnout=part
    for(const a of this.people){
      a.call??=.25*(1+(alleys.indexOf(this.exit(a,false))+3)%4)
      if(a.call>part){
        if(!first) continue
        const alley=this.exit(a,false)
        Object.assign(a,{state:'away',enter:Infinity,alley,x:a.side*backLane,d:alley,path:null,walk:0})
      }else if(a.state==='away' && a.enter===Infinity) a.enter=this.clock+.4+8*a.trait
    }
  }
  drop(a,at=this.clock){
    this.dropped.push({x:a.x+.34*Math.sin(a.cycle),d:a.d+.3*Math.cos(a.cycle*3),at,
      yaw:a.cycle*2.4,cloth:a.cloth,phase:a.cycle})
    a.flag=false
  }
  walkTo(a,x,d,pace,dt){
    const dx=x-a.x,dd=d-a.d,gap=Math.hypot(dx,dd)
    if(gap<.04) return true
    const speed=Math.min(pace,Math.sqrt(5*gap)+.1)
    const step=Math.min(1,speed*dt/gap)
    const u=a.x+dx*step,v=a.d+dd*step
    if(a.path || this.field.open(u,v,.25)){a.x=u;a.d=v}
    if(gap>.5 && pace>.9) a.heading=Math.atan2(dx,dd)
    return gap<.22
  }
  step(game,dt){
    const {p,clock=0}=game
    if(this.clock===undefined || clock<this.clock) this.clock=clock
    dt=Math.min(.1,Math.max(0,clock-this.clock))
    this.clock=clock
    if(game.turnout!==undefined && game.turnout!==this.turnout && !this.panicked) this.answer(game.turnout)
    if(game.panic!==undefined && !this.panicked) this.alarm(game.panic>=20)
    const cheering=game.cheerUntil>clock
    const ordered=!this.panicked && game.tags?.guard4 && game.speaker===game.tags.guard4
    for(const a of this.people){
      if(a.state==='gone') continue
      const lastX=a.x,lastD=a.d
      a.heading=undefined
      let wave=0,duck=0,lean=0
      if(this.panicked && clock>=a.react){
        if(a.state==='away'){a.state='gone';continue}
        if(a.state!=='flee' && a.state!=='cower'){
          a.state='cower'
          a.path=null
        }
        if(a.drops && a.flag && clock>a.react+.2) this.drop(a)
        if(a.state==='cower'){
          duck=a.cowers?1:.62
          if(clock>=a.leave){
            const lane=Math.abs(a.x)<2.8 && a.d<-1.2 ? a.lane : Math.min(a.lane,Math.abs(a.x))
            const d=this.exit(a)+(a.trait-.5)*.7
            const back=d+(a.bold>.5?1:-1)*(3.2+a.trait*2)
            a.state='flee'
            a.path=[[a.side*lane,d],[a.side*backLane,d],[a.side*(backLane+.3*a.trait),back]]
          }
        }else{
          duck=.3
          lean=1
          if(this.walkTo(a,...a.path[0],3+1.5*a.bold,dt)) a.path.shift()
          if(!a.path.length){a.state='gone';a.flag=false;continue}
        }
      }else if(a.state==='away'){
        if(clock<a.enter) continue
        a.state='arrive'
        a.path=[[a.side*a.lane,a.alley],[a.side*a.lane,a.seatD],[a.seatX,a.seatD]]
      }else if(a.state==='arrive'){
        lean=.3
        if(this.walkTo(a,...a.path[0],1.5+.7*a.bold,dt)) a.path.shift()
        if(!a.path.length){a.state='stand';a.path=null}
      }else{
        if(clock>=a.next){
          a.toX=a.seatX+.34*Math.sin(clock*1.7+a.cycle)
          a.toD=a.seatD+.5*Math.sin(clock*.83+a.cycle*2)-(ordered&&a.d>28?.9:0)
          a.next=clock+2.2+3.6*a.trait
        }
        this.walkTo(a,a.toX,a.toD,.75,dt)
        // Each call starts at the head of the march and travels back along it.
        const lag=(front-a.d)*.05+.4*a.trait
        const swell=Math.sin(clock*.98-(front-a.d)*.19+a.trait*1.5)
        wave=swell>.2?.9+.1*a.bold:a.flag?.3+.2*a.trait:0
        if(game.chanting){
          const beat=(game.lineTime||0)-lag*.6
          wave=beat<0?wave:Math.sin(beat*3.1-.4)>-.45?1:a.flag?.42:.8
        }
        if(cheering && clock>game.cheerUntil-2.5+distance(p,a)*.055) wave=1
        if(ordered) wave=a.flag?.22:0
      }
      const gap=distance(p,a)
      if(gap<1.05 && a.state!=='flee'){
        const push=(1.05-gap)*3.4*dt/Math.max(.08,gap)
        const x=a.x+(a.x-p.x)*push,d=a.d+(a.d-p.d)*push
        if(this.field.open(x,d,.2)){a.x=x;a.d=d}
        else a.d+=Math.sign(a.d-p.d||1)*push*.4
      }
      if(!dt) continue
      const moved=Math.hypot(a.x-lastX,a.d-lastD)
      const speed=moved/dt
      a.walk+=(Math.min(1.5,speed/1.35)-a.walk)*(1-Math.exp(-dt*9))
      a.cycle+=moved*(speed>2?3.7:4.7)
      a.wave=approach(a.wave,wave,dt*(wave>a.wave?3.1:this.panicked?6:2))
      a.duck=approach(a.duck,duck,dt*3.6)
      a.lean=approach(a.lean,lean,dt*3)
      const turn=(a.heading??a.facing)-a.yaw
      a.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*(a.heading===undefined?2.5:8)))
    }
  }
}

// One vertex program moves every joint of the baked figures. The angles
// follow distantActor so a marcher keeps its pose across the LOD boundary.
const joints=`
  attribute vec2 limb;
  attribute vec4 gesture;
  attribute vec2 bearing;
  vec3 turnX(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
  vec3 turnZ(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
  vec3 articulate(vec3 p,float w){
    float side=limb.y,walk=gesture.y,duck=gesture.w;
    float swing=sin(gesture.x)*min(walk,1.2);
    float hip=.837-.37*duck+.022*walk*cos(gesture.x*2.);
    if(limb.x<1.5){
      float bend=limb.x>=0.&&w>.5?smoothstep(.74,1.06,position.y):1.;
      if(limb.x>.5){
        bend=1.;
        float raised=gesture.z*(bearing.x>.5&&side<0.?.06:1.);
        float a=sin(gesture.x-.22)*walk*side*.42-.19-raised*2.72-duck*1.15;
        // Both arms swing out and up for "Manse!", never straight ahead.
        float splay=side*(.075+.2*raised+.5*sin(3.1416*raised));
        float elbow=-.22-.24*raised-.7*duck-.5*min(walk,1.)*bearing.y;
        // A bearer keeps the pole close to the chest and lifts it to call.
        if(bearing.x>.5&&side>0.){a=-.36-gesture.z*1.95;splay=.12;elbow=-1.8+gesture.z*1.4;}
        float fold=smoothstep(.2,.33,-position.y);
        p.y+=w*.28*fold;
        p=turnX(p,elbow*fold);
        p.y-=w*.28*fold;
        p=turnX(turnZ(p,splay),a)+w*vec3(side*.181,1.28,0.);
      }else if(w>.5&&p.y<.84){
        // Cloth below the sash follows the stride and folds in a crouch.
        float hem=1.-p.y/.84;
        p.z+=hem*(.19*abs(swing)*sign(p.z)+.05*swing*sign(p.x));
        p.y*=(.84-.33*duck)/.84;
      }
      float lean=(.57*duck+.21*bearing.y+.05*walk)*bend;
      p.y-=w*.84;
      p=turnX(p,lean);
      p.y+=w*(p.y>-.001||limb.x>.5?hip+.003:.84);
      return p;
    }
    float phase=gesture.x+(side<0.?3.1416:0.);
    float thigh=-.52*sin(phase)*min(walk,1.35)-.95*duck;
    float knee=min(walk,1.3)*(.12+.78*max(0.,cos(phase)))+1.55*duck;
    if(limb.x>3.5) p=turnX(p,-(thigh+knee)*.72)+w*vec3(0.,-.355,0.);
    if(limb.x>2.5) p=turnX(p,knee)+w*vec3(0.,-.41,0.);
    return turnX(p,thigh)+w*vec3(side*.089,hip,0.);
  }
`
function animate(material){
  material.onBeforeCompile=shader=>{
    shader.vertexShader=joints+shader.vertexShader
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=articulate(normal,0.);')
      .replace('#include <begin_vertex>','vec3 transformed=articulate(position,1.);')
  }
  material.customProgramCacheKey=()=>'multitude'
  return material
}

class Figure {
  positions=[]; normals=[]; colors=[]; limbs=[]; index=[]
  add(geometry,part,side,color,matrix){
    const g=geometry.clone()
    if(matrix) g.applyMatrix4(matrix)
    const {position,normal,color:tint}=g.attributes
    const base=this.positions.length/3
    for(let i=0;i<position.count;i++){
      this.positions.push(position.getX(i),position.getY(i),position.getZ(i))
      this.normals.push(normal.getX(i),normal.getY(i),normal.getZ(i))
      const r=tint?tint.getX(i):1,gg=tint?tint.getY(i):1,b=tint?tint.getZ(i):1
      this.colors.push(r*(color?.r??1),gg*(color?.g??1),b*(color?.b??1))
      this.limbs.push(part,side)
    }
    const count=g.index?g.index.count:position.count
    for(let i=0;i<count;i++) this.index.push(base+(g.index?g.index.getX(i):i))
    g.dispose()
  }
  geometry(){
    const g=new T.BufferGeometry()
    for(const [name,data,size] of [['position',this.positions,3],['normal',this.normals,3],
      ['color',this.colors,3],['limb',this.limbs,2]]) g.setAttribute(name,new T.Float32BufferAttribute(data,size))
    g.setIndex(this.index)
    return g
  }
  // Clear the simple head from a chest that will carry the sculpted one.
  behead(garment){
    const worn=this.positions.length/3-garment.positions.length/3
    const kept=[]
    for(let i=0;i<this.index.length;i+=3){
      const face=this.index.slice(i,i+3)
      const high=face.every(v=>v<worn && !this.limbs[v*2] && this.positions[v*3+1]>1.385)
      if(!high) kept.push(...face)
    }
    this.index=kept
    return this
  }
  // Weld nearby vertices of each joint into one. The outline and dyes stay.
  reduce(cell){
    const cells=new Map(),map=[],coarse=new Figure()
    for(let i=0;i<this.positions.length/3;i++){
      const p=this.positions.slice(i*3,i*3+3)
      const key=[this.limbs[i*2],this.limbs[i*2+1],...p.map(v=>Math.round(v/cell))].join()
      if(!cells.has(key)) cells.set(key,{id:cells.size,n:0,sum:new Float32Array(9),limb:this.limbs.slice(i*2,i*2+2)})
      const c=cells.get(key)
      map.push(c.id)
      c.n++
      for(let k=0;k<3;k++){
        c.sum[k]+=p[k]
        c.sum[k+3]+=this.normals[i*3+k]
        c.sum[k+6]+=this.colors[i*3+k]
      }
    }
    for(const {n,sum,limb} of cells.values()){
      const length=Math.hypot(sum[3],sum[4],sum[5])||1
      coarse.positions.push(sum[0]/n,sum[1]/n,sum[2]/n)
      coarse.normals.push(sum[3]/length,sum[4]/length,sum[5]/length)
      coarse.colors.push(sum[6]/n,sum[7]/n,sum[8]/n)
      coarse.limbs.push(...limb)
    }
    const seen=new Set()
    for(let i=0;i<this.index.length;i+=3){
      const [a,b,c]=[0,1,2].map(k=>map[this.index[i+k]])
      const key=[a,b,c].sort((u,v)=>u-v).join()
      if(a===b||b===c||a===c||seen.has(key)) continue
      seen.add(key)
      coarse.index.push(a,b,c)
    }
    return coarse
  }
}

// Durumagi and gat are cut once and worn by the near and distant figures.
function overcoat({coat,gat}){
  const figure=new Figure()
  if(!coat) return figure
  const cloth=new T.Color(coat),ribbon=new T.Color(coat).multiplyScalar(.7)
  const skirt=[[.352,.3],[.334,.52],[.283,.78],[.232,1.02],[.228,1.2],[.222,1.3]].map(p=>new T.Vector2(...p))
  const shell=new T.LatheGeometry(skirt,36)
  shell.scale(1,1,.8)
  // Soft gathers hang from the chest tie and open toward the hem.
  const folds=new Float32Array(shell.attributes.position.count*3)
  for(let i=0;i<folds.length/3;i++){
    const p=shell.attributes.position,y=p.getY(i),angle=Math.atan2(p.getX(i),p.getZ(i))
    const loose=1-Math.min(1,Math.max(0,(y-.3)/.86))
    const gather=Math.sin(angle*9+1.3*Math.sin(angle*2))
    p.setX(i,p.getX(i)*(1+.055*loose*gather))
    p.setZ(i,p.getZ(i)*(1+.055*loose*gather))
    folds.fill(.86+.14*gather*loose-.12*loose*loose,i*3,i*3+3)
  }
  shell.setAttribute('color',new T.BufferAttribute(folds,3))
  shell.computeVertexNormals()
  figure.add(shell,0,0,cloth)
  // The front overlaps to the wearer's right, tied high on the chest.
  figure.add(new T.BoxGeometry(.016,.72,.012),0,0,ribbon,new T.Matrix4().makeRotationX(-.09).setPosition(-.055,.72,.246))
  figure.add(new T.BoxGeometry(.03,.3,.012),0,0,ribbon,new T.Matrix4().makeTranslation(.05,1.09,.193))
  if(gat){
    const black=new T.Color(0x17161a)
    figure.add(new T.CylinderGeometry(.262,.268,.012,20),0,0,black,new T.Matrix4().makeTranslation(0,1.622,0))
    figure.add(new T.CylinderGeometry(.088,.112,.15,14),0,0,black,new T.Matrix4().makeTranslation(0,1.7,0))
  }
  return figure
}

function bake({role,seed},garment){
  const root=distantActor(role,seed,'')
  const figure=new Figure()
  const matrix=new T.Matrix4(),color=new T.Color()
  root.traverse(node=>{
    if(node.name==='Silhouette') figure.add(node.geometry,0,0)
    if(node.name==='Arms') for(const side of [-1,1]) figure.add(node.geometry,1,side)
    if(node.name==='Arm') figure.add(node.geometry,1,Math.sign(node.position.x))
    if(node.name==='Stride') for(let i=0;i<6;i++){
      node.getMatrixAt(i,matrix)
      node.getColorAt(i,color)
      // Thigh, calf and shoe, in the proportions distantLegs gives them.
      matrix.makeScale(...[[.185,.46,.21],[.141,.4,.16],[.114,.08,.252]][i%3])
        .setPosition(...[[0,-.205,0],[0,-.17,0],[0,-.035,.046]][i%3])
      figure.add(node.geometry,2+i%3,i<3?-1:1,color,matrix)
    }
  })
  const base=figure.positions.length/3
  for(const key of ['positions','normals','colors','limbs']) for(const value of garment[key]) figure[key].push(value)
  for(const i of garment.index) figure.index.push(base+i)
  const scale=root.scale.clone()
  root.userData.dispose()
  return {figure,scale}
}

function pennants(map,capacity){
  const cloth=new T.PlaneGeometry(1,2/3,9,3)
  cloth.translate(.5,0,0)
  const flutter=new T.InstancedBufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage)
  cloth.setAttribute('flutter',flutter)
  const time={value:0}
  const material=new T.MeshLambertMaterial({map,side:T.DoubleSide,emissive:0x17130e,emissiveMap:map})
  material.onBeforeCompile=shader=>{
    shader.uniforms.time=time
    shader.vertexShader='uniform float time;\nattribute vec2 flutter;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        float along=position.x,beat=time*5.2+flutter.x-along*7.+position.y*2.8;
        float slope=flutter.y*(.09*sin(beat)-.57*along*cos(beat));
        vec3 objectNormal=normalize(vec3(-slope,0.,1.));
      `)
      .replace('#include <begin_vertex>',`
        vec3 transformed=position;
        transformed.z+=flutter.y*along*(.082*sin(beat)+.018*sin(beat*2.6+position.y*7.));
        transformed.y-=along*along*.05*flutter.y;
        transformed.x-=.05*along*along*flutter.y;
      `)
  }
  const flags=new T.InstancedMesh(cloth,material,capacity)
  const poles=new T.InstancedMesh(new T.CylinderGeometry(.011,.013,1.22,5),new T.MeshLambertMaterial({color:0x916542}),capacity)
  for(const mesh of [flags,poles]){
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.receiveShadow=true
    mesh.count=0
  }
  return {flags,poles,flutter,time}
}

// The character rig's own street-distance head, headwear and portrait,
// carried on the instanced chest. Its shader keeps the resting expression.
function headBatch(rig,count){
  const {head}=rig.obj.userData
  const camera=new T.PerspectiveCamera()
  camera.position.set(0,0,60)
  camera.updateMatrixWorld()
  rig.obj.updateMatrixWorld(true)
  head.onBeforeRender(null,null,camera)
  const {drawRange,index,attributes}=head.geometry
  const geometry=new T.BufferGeometry()
  for(const [name,data] of Object.entries(attributes)) geometry.setAttribute(name,data.clone())
  geometry.setIndex([...index.array.slice(drawRange.start,drawRange.start+drawRange.count)])
  const limb=new Float32Array(attributes.position.count*2)
  for(let i=0;i<limb.length;i+=2) limb[i]=-1
  geometry.setAttribute('limb',new T.BufferAttribute(limb,2))
  const seat={value:new T.Vector3().setFromMatrixPosition(head.matrixWorld).divide(rig.obj.scale)}
  const skin=head.material.clone(),paint=head.material.onBeforeCompile
  skin.onBeforeCompile=(shader,renderer)=>{
    paint.call(head.material,shader,renderer)
    shader.uniforms.seat=seat
    shader.vertexShader='uniform vec3 seat;\n'+joints+shader.vertexShader
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=articulate(normal,0.);')
      .replace('#include <project_vertex>','transformed=articulate(transformed+seat,1.);\n#include <project_vertex>')
  }
  const key=head.material.customProgramCacheKey()
  skin.customProgramCacheKey=()=>key+'multitude'
  return {geometry,skin}
}

export function multitude(field,art,trunks){
  const {scene,tex,quality}=art
  const crowd=new Multitude(field,trunks,[.42,.72,1,1][quality])
  const capacity=crowd.people.length
  const group=new T.Group()
  group.name='Multitude'
  group.visible=false
  scene.add(group)
  const material=()=>{
    const m=animate(new T.MeshStandardMaterial({vertexColors:true,roughness:.88}))
    actorLight({traverse:visit=>visit({material:m})},{quality},1)
    return m
  }
  const cloth=material()
  const depth=animate(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}))
  const lots=wardrobes.map(()=>0)
  for(const a of crowd.people) lots[a.kind]++
  const batch=(geometry,count,near,surface=cloth)=>{
    const mesh=new T.InstancedMesh(geometry,surface,count)
    mesh.setColorAt(0,new T.Color())
    for(const [name,size] of [['gesture',4],['bearing',2]]){
      geometry.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(count*size),size).setUsage(T.DynamicDrawUsage))
    }
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.receiveShadow=near
    mesh.castShadow=near && quality>=2
    mesh.customDepthMaterial=depth
    mesh.count=0
    group.add(mesh)
    return mesh
  }
  const garments=wardrobes.map(overcoat)
  // The nearest wearer of each outfit gets the full character rig.
  const stand={index:1,speed:0,length:0,run:0,forward:1,across:0,dx:0,dz:0,turn:0,spin:0,bank:0,sit:0}
  const rigs=quality?wardrobes.map((style,i)=>{
    const obj=actor(style.role,style.seed,'',tex.linen,tex.stain,{value:0},null)
    actorLight(obj,{quality},1)
    if(style.coat){
      const wrap=new T.Mesh(garments[i].geometry(),new T.MeshStandardMaterial({vertexColors:true,roughness:.88}))
      wrap.castShadow=wrap.receiveShadow=true
      obj.add(wrap)
    }
    obj.visible=false
    group.add(obj)
    return {obj,gait:{...stand}}
  }):[]
  const kinds=wardrobes.map((style,i)=>{
    const {figure,scale}=bake(style,garments[i])
    const far=batch(figure.reduce(.11).geometry(),lots[i],false)
    const mid=batch(figure.geometry(),lots[i],true)
    if(rigs.length) mid.castShadow=false
    if(!rigs.length) return {scale,far,mid,near:mid}
    const {geometry,skin}=headBatch(rigs[i],lots[i])
    const face=batch(geometry,lots[i],true,skin)
    face.castShadow=false
    return {scale,far,mid,face,near:batch(figure.behead(garments[i]).geometry(),lots[i],true)}
  })
  const {flags,poles,flutter,time}=pennants(tex.flag,capacity)
  const shades=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map:tex.glow,color:0,transparent:true,opacity:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }),capacity)
  shades.frustumCulled=false
  shades.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(flags,poles,shades)

  const rigRange=[0,6,7,8.5][quality],faceRange=[0,8,12,14][quality],nearRange=[9,13,23,26][quality]
  const body=new T.Object3D(),prop=new T.Object3D(),tint=new T.Color(),hand=new T.Vector3()
  let counts={}
  const raise=(x,y,z,yaw,pitch,roll,width,phase,gust,pole=true)=>{
    const i=flags.count++
    prop.rotation.set(pitch,yaw,roll,'YXZ')
    prop.position.set(x,y,z)
    prop.scale.setScalar(1)
    prop.updateMatrix()
    if(pole) poles.setMatrixAt(poles.count++,body.matrix.copy(prop.matrix).multiply(lift))
    hand.set(0,.95-width/3,0).applyMatrix4(prop.matrix)
    prop.position.copy(hand)
    prop.scale.setScalar(width)
    prop.updateMatrix()
    flags.setMatrixAt(i,prop.matrix)
    flutter.setXY(i,phase,gust)
  }
  const lift=new T.Matrix4().makeTranslation(0,.34,0)
  const show=(game,t,dt)=>{
    if(!game?.p || game.menuBackdrop) return
    group.visible=true
    crowd.step(game,dt)
    time.value=t
    const {p}=game,sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
    for(const {near,mid,far,face} of kinds){
      near.count=mid.count=far.count=0
      if(face) face.count=0
    }
    flags.count=poles.count=shades.count=0
    const nearest=wardrobes.map(()=>null)
    const seen=[]
    for(const a of crowd.people){
      if(a.state==='gone'||a.state==='away') continue
      const x=a.x-p.x,d=a.d-p.d,range=Math.hypot(x,d)
      if(range>7 && x*sin+d*cos<range*.38) continue
      seen.push(a)
      a.range=range-(rigs[a.kind]?.wearer===a?.8:0)
      if(range<rigRange && a.range<(nearest[a.kind]?.range??Infinity)) nearest[a.kind]=a
    }
    const close=new Set(nearest.filter(Boolean).sort((a,b)=>a.range-b.range).slice(0,[0,3,5,7][quality]))
    rigs.forEach((rig,i)=>{
      rig.wearer=close.has(nearest[i])?nearest[i]:null
      rig.obj.visible=!!rig.wearer
    })
    for(const a of seen){
      const {scale,near,mid,far}=kinds[a.kind]
      const rig=rigs[a.kind]?.wearer===a?rigs[a.kind]:null
      const z=-a.d,yaw=Math.PI-a.yaw
      shades.setMatrixAt(shades.count,body.matrix.makeRotationX(-Math.PI/2).scale(hand.set(1.05,1.05,1)).setPosition(a.x,.02,z))
      shades.count++
      body.rotation.set(0,yaw,0)
      body.position.set(a.x,0,z)
      body.scale.copy(scale).multiplyScalar(a.size)
      body.updateMatrix()
      if(rig){
        const {obj,gait}=rig
        obj.scale.copy(body.scale)
        obj.position.copy(body.position)
        obj.rotation.y=yaw
        gait.speed=a.walk*1.35
        gait.run=a.lean===1?1:0
        obj.userData.pose({time:t+a.trait*9,walk:Math.min(1,a.walk),pace:a.cycle,gait,aim:0,fire:0,down:0,reload:0,cycleBolt:0,
          riflePitch:0,duck:a.duck,bandage:0,wound:0,field,wave:a.wave,call:0,seated:0,alive:true,
          mouth:a.wave>.6?.5+.4*Math.sin(t*9+a.cycle):0,lookYaw:0,lookPitch:0,mood:0,grief:0,
          fear:a.duck>.1?1:0,carryingFlag:a.flag,knock:0,accept:0,cover:0,flinch:0})
        obj.updateMatrixWorld(true)
        if(a.flag) obj.userData.flagHand.localToWorld(hand.set(0,-.31,0))
      }else{
        const mesh=a.range<faceRange?near:a.range<nearRange?mid:far,i=mesh.count++
        mesh.setMatrixAt(i,body.matrix)
        mesh.setColorAt(i,tint.setScalar(a.shade))
        const {gesture,bearing}=mesh.geometry.attributes
        gesture.setXYZW(i,a.cycle,a.walk,a.wave,a.duck)
        bearing.setXY(i,Number(a.flag),a.lean)
        const {face}=kinds[a.kind]
        if(face && mesh===near){
          face.count=mesh.count
          face.setMatrixAt(i,body.matrix)
          face.setColorAt(i,tint)
          face.geometry.attributes.gesture.setXYZW(i,a.cycle,a.walk,a.wave,a.duck)
          face.geometry.attributes.bearing.setXY(i,Number(a.flag),a.lean)
        }
        if(a.flag){
          const upper=-.36-a.wave*1.95,elbow=-1.8+a.wave*1.4
          hand.set(0,-.28-.28*Math.cos(elbow),-.28*Math.sin(elbow))
            .applyAxisAngle(sideways,.12).applyAxisAngle(across,upper)
          hand.x+=.181
          hand.y+=1.28-.37*a.duck
          hand.z+=.3*a.duck
          hand.applyMatrix4(body.matrix)
        }
      }
      if(a.flag){
        const {x,y}=hand
        raise(x,y,hand.z,yaw,a.duck*.9+a.lean*.5,.06+.15*Math.sin(t*3+a.cycle)*(.5+a.wave*.6),a.cloth,a.cycle*5,.7+.5*a.wave)
      }
    }
    for(const f of crowd.dropped){
      if(flags.count===capacity) break
      const fall=Math.min(1,Math.max(0,(crowd.clock-f.at)/.62)),k=fall*fall
      raise(f.x,1.35*(1-k)+.035,-f.d,f.yaw,-Math.PI/2*k,.3*k,f.cloth,f.phase,.8*(1-k)+.1)
    }
    counts={rigs:0,near:0,mid:0,far:0,flags:flags.count,fallen:crowd.dropped.length,people:capacity}
    for(const rig of rigs) counts.rigs+=Number(rig.obj.visible)
    for(const {near,mid,far,face} of kinds) for(const mesh of face?[near,mid,far,face]:[mid,far]){
      if(mesh!==face) counts[mesh===mid?'mid':mesh===far?'far':'near']+=mesh.count
      mesh.visible=mesh.count>0
      if(!mesh.count) continue
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
      mesh.geometry.attributes.gesture.needsUpdate=mesh.geometry.attributes.bearing.needsUpdate=true
    }
    for(const mesh of [flags,poles,shades]) mesh.instanceMatrix.needsUpdate=true
    flutter.needsUpdate=true
  }
  show.stats=()=>counts
  show.crowd=crowd
  return show
}
