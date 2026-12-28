import * as T from 'three'
import {actor,distantActor} from './cast.js'
import {figures} from './figure.js'
import {Acted,jointTexture} from './acted.js'
import {actorLight} from './grounding.js'
import {random,distance} from './field.js'
import {Runaways} from './runaways.js'

// The crowd behind the named marchers. They fill the verges of the March
// First street, never own a collision block and always give way to Jun-seo.
const front=41, rear=-11.5
const alleys=[-4.5,7.5,16.5,25.5,34.5]
const backLane=11.3

// Long white coats, horsehair hats and bare heads, as in the photographs of
// the crowd outside Deoksu Palace. Women walk among the men.
const wardrobes=[
  {role:'man',seed:204,look:'gat'},{role:'woman',seed:311},
  {role:'man',seed:417,look:'coat'},{role:'man',seed:523},
  {role:'woman',seed:632},{role:'man',seed:745,look:'gat'},
  {role:'man',seed:851},{role:'woman',seed:967},
  {role:'man',seed:1073,look:'gat'},{role:'man',seed:1181,look:'coat'},
  {role:'woman',seed:1290},{role:'man',seed:1399}
]
// Whose way of standing and moving each of them shares: five ways, or three
// where acting them all out would hold up the start of the scene.
const manyWays=[0,1,2,3,1,0,3,7,0,2,7,3],fewWays=[0,1,0,3,1,0,3,1,0,0,1,3]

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
    this.runaways=new Runaways(this,share)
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
    this.runaways.litter()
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
    if(this.clock===undefined || clock<this.clock) this.clock=clock,this.runaways.forget()
    dt=Math.min(.1,Math.max(0,clock-this.clock))
    this.clock=clock
    if(game.turnout!==undefined && game.turnout!==this.turnout && !this.panicked) this.answer(game.turnout)
    if(game.panic!==undefined && !this.panicked) this.alarm(game.panic>=20)
    const cheering=game.cheerUntil>clock
    if(this.panicked) this.runaways.step(game)
    const ordered=!this.panicked && game.tags?.guard4 && game.speaker===game.tags.guard4
    for(const a of this.people){
      if(a.state==='gone') continue
      const lastX=a.x,lastD=a.d
      a.heading=undefined
      let wave=0,duck=0,lean=0
      if(a.state==='run'){
        duck=this.runaways.go(a,game,dt)
        lean=duck>.5?0:1
      }else if(this.panicked && clock>=a.react){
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
      if(gap<1.05 && a.state!=='flee' && a.state!=='run'){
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

export function multitude(field,art,trunks){
  const {scene,tex,quality}=art
  const crowd=new Multitude(field,trunks,[.42,.72,1,1][quality])
  const capacity=crowd.people.length
  const group=new T.Group()
  group.name='Multitude'
  group.visible=false
  scene.add(group)
  const lots=wardrobes.map(()=>0)
  for(const a of crowd.people) lots[a.kind]++
  // The nearest wearer of each outfit gets the full character rig.
  const stand={index:1,speed:0,length:0,run:0,forward:1,across:0,dx:0,dz:0,turn:0,spin:0,bank:0,sit:0}
  const shared={parts:new Map()}
  const rigs=quality?wardrobes.map(({role,seed,look=''})=>{
    const obj=actor(role,seed,look,tex.linen,tex.stain,{value:0},shared)
    actorLight(obj,{quality},1)
    obj.visible=false
    group.add(obj)
    return {obj,gait:{...stand}}
  }):[]
  // How far each size of body reaches, and how many frames it holds a pose.
  const reach=[[0,0,9],[0,6.5,16],[3,7.5,18],[9,18,34]][quality],hold=quality<2?[1,2,3,4]:quality<3?[1,1,3,4]:[1,1,2,3]
  // Everybody keeps a row, so that people far off can hold a pose for a frame or two.
  const joints=jointTexture(capacity)
  crowd.people.forEach((a,i)=>a.row=i)
  let frame=0
  const manners={},manner=quality<2?fewWays:manyWays
  const kinds=figures?wardrobes.map(({role,seed,look=''},i)=>{
    const obj=rigs[i]?.obj??distantActor(role,seed,look,tex.linen,tex.stain,{value:0}),{figure}=obj.userData
    if(manner[i]===i) manners[i]=new Acted(obj,field,i*3.1)
    const {levels,materials:[cloth,depth]}=obj.userData.many(joints)
    actorLight({traverse:visit=>visit({material:cloth})},{quality},1)
    const sizes=[0,1,2,3].map(size=>{
      if(size<3 && !reach[size]) return null
      const {index,attributes}=levels(size)
      manners[manner[i]].wears(attributes)
      const shape=new T.BufferGeometry().setIndex(index)
      for(const [name,data] of Object.entries(attributes)) shape.setAttribute(name,data)
      const row=new T.InstancedBufferAttribute(new Float32Array(lots[i]),1).setUsage(T.DynamicDrawUsage)
      shape.setAttribute('row',row)
      const mesh=new T.InstancedMesh(shape,cloth,lots[i])
      mesh.setColorAt(0,new T.Color())
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.instanceColor.setUsage(T.DynamicDrawUsage)
      mesh.customDepthMaterial=depth
      mesh.frustumCulled=false
      mesh.receiveShadow=size<3
      mesh.castShadow=size<2 && quality>=2
      mesh.count=0
      group.add(mesh)
      return mesh
    })
    return {sizes,manner:manner[i],height:figure.body.scale.clone()}
  }):[]
  const bodies=kinds.flatMap(({sizes})=>sizes.filter(Boolean))
  for(const kind of kinds) kind.scale=kind.height.clone().divide(kinds[kind.manner].height)
  const {flags,poles,flutter,time}=pennants(tex.flag,capacity)
  const shades=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map:tex.glow,color:0,transparent:true,opacity:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }),capacity)
  shades.frustumCulled=false
  shades.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(flags,poles,shades)

  const rigRange=[0,6,7,8.5][quality]
  const whole=new T.Matrix4(),prop=new T.Object3D(),hand=new T.Vector3()
  let counts={}
  const raise=(x,y,z,yaw,pitch,roll,width,phase,gust,pole=true)=>{
    const i=flags.count++
    prop.rotation.set(pitch,yaw,roll,'YXZ')
    prop.position.set(x,y,z)
    prop.scale.setScalar(1)
    prop.updateMatrix()
    if(pole) poles.setMatrixAt(poles.count++,whole.copy(prop.matrix).multiply(lift))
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
    for(const mesh of bodies) mesh.count=0
    let people=0
    frame++
    flags.count=poles.count=shades.count=0
    const nearest=wardrobes.map(()=>null)
    const seen=[]
    for(const a of crowd.people){
      if(a.state==='gone'||a.state==='away') continue
      const x=a.x-p.x,d=a.d-p.d,range=Math.hypot(x,d)
      if(range>7 && x*sin+d*cos<range*.48) continue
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
      const kind=kinds[a.kind]
      const rig=rigs[a.kind]?.wearer===a?rigs[a.kind]:null
      const z=-a.d,yaw=Math.PI-a.yaw
      // Lying flat, all of the same size: only the place differs.
      const under=shades.instanceMatrix.array,at=shades.count++*16
      under[at]=1.05; under[at+5]=under[at+10]=0; under[at+6]=-1.05; under[at+9]=1; under[at+15]=1
      under[at+12]=a.x; under[at+13]=.02; under[at+14]=z
      if(rig){
        const {obj,gait}=rig
        obj.scale.setScalar(a.size)
        obj.userData.level(Number(a.range>3))
        obj.position.set(a.x,a.lift||0,z)
        obj.rotation.y=yaw
        gait.speed=a.walk*1.35
        gait.run=a.lean===1?1:0
        obj.userData.pose({time:t+a.trait*9,walk:Math.min(1,a.walk),pace:a.cycle,gait,aim:0,fire:0,down:0,reload:0,cycleBolt:0,
          riflePitch:0,duck:a.duck,bandage:0,wound:0,field,wave:a.wave,call:0,seated:0,alive:true,
          mouth:a.wave>.6?.5+.4*Math.sin(t*9+a.cycle):0,lookYaw:0,lookPitch:0,mood:0,grief:0,
          fear:a.duck>.1?1:0,carryingFlag:a.flag,knock:0,accept:0,cover:0,flinch:0})
        obj.updateMatrixWorld(true)
        if(a.flag) obj.userData.flagHand.localToWorld(hand.set(0,-.31,0))
      }else if(kind){
        const size=a.range<reach[0]?0:a.range<reach[1]?1:a.range<reach[2]?2:3,mesh=kind.sizes[size]
        const i=mesh.count++,{row}=a,rows=joints.image.data
        const every=hold[size]
        people++
        a.run=Number(a.lean>.6)
        if(a.drawn!==frame-1||(frame+row)%every===0) manners[kind.manner].write(rows,row,a,t+a.trait*9)
        a.drawn=frame
        // Everybody stands upright, so a turn and a size make up the matrix.
        const out=mesh.instanceMatrix.array,to=i*16,{scale}=kind,s=Math.sin(yaw)*a.size,c=Math.cos(yaw)*a.size
        out[to]=c*scale.x; out[to+2]=-s*scale.x
        out[to+5]=a.size*scale.y
        out[to+8]=s*scale.z; out[to+10]=c*scale.z
        out[to+12]=a.x; out[to+13]=a.lift||0; out[to+14]=z; out[to+15]=1
        const dye=mesh.instanceColor.array
        dye[i*3]=dye[i*3+1]=dye[i*3+2]=a.shade
        mesh.geometry.attributes.row.array[i]=row
        if(a.flag) Acted.hand(rows,row,hand).applyMatrix4(whole.fromArray(out,to))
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
    counts={rigs:0,sizes:[0,0,0,0],triangles:0,flags:flags.count,fallen:crowd.dropped.length,people:capacity}
    for(const rig of rigs) counts.rigs+=Number(rig.obj.visible)
    if(people) joints.needsUpdate=true
    for(const {sizes} of kinds) sizes.forEach((mesh,size)=>{
      if(!mesh) return
      mesh.visible=mesh.count>0
      counts.sizes[size]+=mesh.count
      counts.triangles+=mesh.count*mesh.geometry.index.count/3
      if(mesh.visible) mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=mesh.geometry.attributes.row.needsUpdate=true
    })
    for(const mesh of [flags,poles,shades]) mesh.instanceMatrix.needsUpdate=true
    flutter.needsUpdate=true
  }
  show.stats=()=>counts
  show.crowd=crowd
  return show
}
