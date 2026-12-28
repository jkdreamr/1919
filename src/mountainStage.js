import * as T from 'three'
import {distance} from './field.js'
import {write} from './hangul.js'
import {deck,streamX,waterHeight} from './relief.js'
import {climate} from './nature.js'
import {bedside} from './coat.js'
import {cairn,extra,ropes,scratch} from './mountainPlaces.js'
import {propMesh,Shape} from './props.js'

// The large things of the valley that people build, fell, carry and drop.
// Every one reads its state from the simulation each frame, so what blocks a
// bullet and what is on screen can't disagree.
const {clamp,lerp,smoothstep}=T.MathUtils
const PI=Math.PI
const bark=[0x6b5647,0x5c493d,0x7a6351],soil=0x6a5240
const up=new T.Vector3(0,1,0),dummy=new T.Object3D(),spin=new T.Quaternion(),tint=new T.Color()
const settle=t=>t>=1?1:1-Math.pow(1-t,3)*Math.cos(t*7)
// Where each of the five logs starts, waits in the stack, and ends up.
const lying=[[-.3,.21],[.3,.21],[0,.55],[-.1,.88],[.16,.9]]
const stacked=[[-.42,.2],[0,.2],[.42,.2],[-.21,.53],[.21,.53]]

export class MountainStage{
  constructor(view){
    Object.assign(this,{view,field:view.field,art:view.art,root:new T.Group(),since:new Map()})
    this.root.name='Mountain stage'
    view.scene.add(this.root)
    const {tex}=view
    this.wood=new T.MeshStandardMaterial({vertexColors:true,map:tex.timber??null,roughness:.86})
    this.rough=new T.MeshStandardMaterial({vertexColors:true,map:tex.bark??null,roughness:.94})
    this.plain=new T.MeshStandardMaterial({vertexColors:true,roughness:.92})
    this.shoe=this.add(shoe(),this.plain)
    this.sign=this.dirtSign()
    this.felling()
    this.stack()
    this.bank()
    this.lines()
    this.bridge()
    this.pebble=this.add(new Shape().ball(.17,.09,.13,0xb7b0a2),this.plain)
    this.pack=this.frame()
    this.takings=this.add(change(14),this.plain)
    this.ember=view.art.glow(0,0,0,.16,0xff7a35,.9)
    this.horizon()
  }
  add(shape,material,parent=this.root){
    const mesh=new T.Mesh(shape.isBufferGeometry?shape:mapped(shape.geometry),material)
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
    return mesh
  }
  ground(x,d){return this.field.ground({x,d})}
  // Seconds since a thing got into this state. A state that was already there
  // when the scene was loaded is long past.
  age(game,thing){
    if(thing.state==='absent') return -1
    return Number.isFinite(thing.changedAt)?game.clock-thing.changedAt:99
  }

  dirtSign(){
    const canvas=document.createElement('canvas')
    canvas.width=1024
    canvas.height=288
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=8
    const g=new T.PlaneGeometry(1.9,.53,18,6),p=g.attributes.position
    // Laid on the ground so somebody by the pines can read it, top to the west.
    const turn=.62
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),x=scratch.x+u*Math.cos(turn)-v*Math.sin(turn),d=scratch.d+u*Math.sin(turn)+v*Math.cos(turn)
      p.setXYZ(i,x,this.ground(x,d)+.018,-d)
    }
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({map,transparent:true,roughness:1,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
    mesh.receiveShadow=true
    mesh.userData.localTexture=true
    this.root.add(mesh)
    let shown=''
    return {mesh,show(text,rubbed){
      mesh.visible=!!text
      if(!text || text+rubbed===shown) return
      shown=text+rubbed
      const ctx=canvas.getContext('2d')
      ctx.clearRect(0,0,1024,288)
      let state=11
      const rng=()=>(state=state*16807%2147483647)/2147483647
      const patch=ctx.createRadialGradient(512,144,60,512,144,520)
      patch.addColorStop(0,'#8a6d50ee')
      patch.addColorStop(1,'#8a6d5000')
      ctx.fillStyle=patch
      ctx.fillRect(0,0,1024,288)
      // The ridge a stick throws up, then the groove.
      ctx.strokeStyle='#c7a981'
      write(ctx,text,62,40,206,{rng,weight:.13})
      state=11
      ctx.strokeStyle='#2d2019'
      write(ctx,text,58,36,206,{rng,weight:.085})
      // One pass of a boot, back and forth.
      if(rubbed) for(let i=0;i<34;i++){
        const x=90+i*26,sweep=ctx.createLinearGradient(x-46,0,x+46,0)
        sweep.addColorStop(0,'#8a6d5000')
        sweep.addColorStop(.5,i%3?'#8f7355':'#7d6147')
        sweep.addColorStop(1,'#8a6d5000')
        ctx.fillStyle=sweep
        ctx.fillRect(x-46,26+9*Math.sin(i*2.3),92,232)
      }
      map.needsUpdate=true
    }}
  }

  // One pine, sawn nearly through at the edge of the lane.
  felling(){
    const {pine}=this.field.scenery
    this.pine=pine
    const x=-6,d=111.9
    this.foot={x,d,y:this.ground(x,d)}
    pine.position.set(x,this.foot.y+.42,-d)
    pine.rotation.order='YXZ'
    this.root.add(pine)
    this.stump=this.add(new Shape().rod([0,-.3,0],[0,.44,0],.27,bark[0],.22,14).rod([0,.435,0],[0,.45,0],.215,0xd0a572,.215,14),this.rough)
    this.stump.position.set(x,this.foot.y,-d)
    const tip={x:x+10.4,d:d-.7}
    this.rest=Math.atan2(this.ground(tip.x,tip.d)-this.foot.y+.55,10.4)
  }
  drawPine(game){
    const {pine:thing}=game.things,age=this.age(game,thing)
    let fall=0
    if(age>=0){
      const t=clamp(age/1.7,0,1)
      fall=t<1?t*t*t:1
      const bounce=age>1.7 && age<2.6?.035*Math.sin((age-1.7)/.9*PI):0
      fall-=bounce
    }
    // It leans a little once the saw has been in it.
    const cut=.03*readiness(game,'pine')
    const angle=lerp(cut+.004*Math.sin(game.clock*.9),PI/2-this.rest,fall)
    this.pine.rotation.set(0,.07,-angle)
    this.pine.userData.crush?.(age>=1.65)
    if(age>=1.65 && !this.once('pine',age)) this.dust(thing,game)
  }
  stack(){
    this.logs=Array.from({length:5},(_,i)=>this.add(new Shape().rod([-3.2,0,0],[3.2,0,0],.17+.012*(i%3),bark[i%3],.155,11)
      .rod([-3.21,0,0],[-3.2,0,0],.165,0xcaa06c,.165,11).rod([3.2,0,0],[3.21,0,0],.155,0xcaa06c,.155,11),this.rough))
    this.stakes=[-2.2,2.2].map(x=>{
      const mesh=this.add(new Shape().rod([0,-.2,0],[0,1.05,0],.05,bark[2],.04,7),this.rough)
      mesh.position.set(3+x,this.ground(3+x,122.9),-122.9)
      return mesh
    })
  }
  drawLogs(game){
    const {logs:thing}=game.things,age=this.age(game,thing)
    const part=readiness(game,'logs')
    this.logs.forEach((mesh,i)=>{
      const roll=clamp((age-.12*i)/1.25,0,1),put=smoothstep(part*5-i,0,1)
      // Scattered where they were cut, then stacked, then across the lane.
      const x0=5.4+(i%3)*.5,d0=124.4+i*.95
      const [sd,sy]=stacked[i],[ld,ly]=lying[i]
      let x=lerp(x0,3,put),d=lerp(d0,123.4+sd,put),y=this.ground(x,d)+lerp(.17,sy,put)
      if(age>=0){
        const s=roll*roll
        const lx=lerp(x,thing.x,s),lay=lerp(d,thing.d+ld*.55,s)
        const end=this.ground(thing.x,thing.d)+ly
        y=roll<1?Math.max(this.ground(lx,lay)+.18,lerp(y,end,s))+.16*Math.sin(roll*PI*3)*(1-roll):end
        x=lx
        d=lay
      }
      mesh.position.set(x,y,-d)
      mesh.rotation.set(-(d0-d)*3,.03*(i-2)+(1-put)*.5*(i%2?1:-1)*(age<0),0)
    })
    for(const [i,mesh] of this.stakes.entries()){
      mesh.visible=part>0
      mesh.rotation.x=age>=0?settle(clamp(age/.6,0,1))*1.3*(i?1:.9):-.12
    }
    if(age>=1.2 && !this.once('logs',age)) this.dust(thing,game)
  }
  bank(){
    const g=new T.BoxGeometry(3.9,1,1.5,26,7,10),p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i)+.5,z=p.getZ(i)
      const rough=.05*Math.sin(x*5+z*7)+.04*Math.sin(x*11-z*3)
      const height=y*(1-.35*Math.pow(Math.abs(x)/1.95,4))*(1.02+rough)
      p.setXYZ(i,x*(1-.12*y),height,z*(1-.55*y)+rough*.6)
    }
    g.computeVertexNormals()
    const shape=new Shape().add(g,(x,y)=>tint.set(soil).multiplyScalar(.8+.25*Math.sin(x*9+y*13)*.5+.12*y).getHex())
    // Twigs and cut turf pushed into the front of it.
    for(let i=0;i<22;i++) shape.rod([-1.8+i*.17,.2+.55*((i*7%5)/5),.42],[-1.86+i*.18,.35+.6*((i*7%5)/5),.62],.012,i%3?0x4b5a36:0x6d5a43,.005,5)
    // One mound for a pit, two end to end across the gap.
    const mound=mapped(shape.geometry)
    this.mounds=[['pit-west',0],['pit-east',0],['bank',-1.75],['bank',1.75]].map(([id,off])=>({id,off,mesh:this.add(mound,this.plain)}))
  }
  drawBank(game){
    for(const {id,off,mesh} of this.mounds){
      const thing=game.things[id],pit=id!=='bank'
      // The pit is only ever begun on the side without the gun.
      const part=thing.state==='whole'?1:pit && id===`pit-${game.log.gun}`?0:readiness(game,pit?'pit':id)
      mesh.visible=part>.02 && ['dig','narrows','turns'].includes(game.phase.id)
      if(!mesh.visible) continue
      const x=thing.x+off
      mesh.scale.set(.5+.5*part,Math.max(.05,part),.6+.4*part)
      mesh.position.set(x,this.ground(x,thing.d)-.04,-thing.d)
    }
  }
  // Rope over the leaves from the knoll to each trap, and the stones they
  // whitened with flour to know when to pull.
  lines(){
    const [{pegs},{pegs:east}]=ropes
    const run=points=>{
      const list=[]
      for(let i=1;i<points.length;i++){
        const [x0,d0]=points[i-1],[x1,d1]=points[i],n=Math.ceil(Math.hypot(x1-x0,d1-d0)/1.1)
        for(let k=i>1?1:0;k<=n;k++){
          const x=lerp(x0,x1,k/n)+.08*Math.sin(k*1.7),d=lerp(d0,d1,k/n)
          list.push([x,this.ground(x,d)+.035,-d])
        }
      }
      return this.add(new Shape().rope(list,.017,0xb8955f,false,.09),this.plain)
    }
    this.rope={pine:run([[pegs.x+.2,pegs.d-.3],[-7.4,121],[-6.9,115],[-6.2,112.4]]),logs:run([[east.x-.2,east.d-.3],[5.2,125.2],[4.2,124],[3.4,123.3]])}
    this.stones=ropes.map(({stone})=>{
      const mesh=this.add(new Shape().ball(.21,.13,.17,(x,y)=>y>.02?0xf4f0e4:0xbdb5a4),this.plain)
      mesh.position.set(stone.x,this.ground(stone.x,stone.d)+.05,-stone.d)
      return mesh
    })
    this.pegs=[[-.22,pegs],[.22,pegs],[-.22,east],[.22,east]].map(([x,pegs])=>{
      const mesh=this.add(new Shape().rod([0,-.2,0],[0,.42,0],.035,bark[1],.03,7),this.rough)
      mesh.position.set(pegs.x+x,this.ground(pegs.x+x,pegs.d-.4),-(pegs.d-.4))
      return mesh
    })
  }
  drawLines(game){
    const {jobs=[]}=game.log,{phase}=game
    const here=phase.id==='dig' || phase.id==='narrows'
    ropes.forEach(({id},i)=>{
      this.rope[id].visible=here && jobs.includes(id) && game.things[id].state==='absent'
      // The first stone is there whether or not there is a rope to pull.
      this.stones[i].visible=here && (!i || jobs.includes(id))
    })
    this.pegs.forEach((mesh,i)=>{mesh.visible=here && jobs.includes(i<2?'pine':'logs')})
  }

  // The middle of the crossing rests on one wedge. Until it goes, the planks
  // are ordinary planks.
  bridge(){
    const gate=this.gate=new T.Group()
    const beam=(w,h,l,x,y,z,tilt,tone)=>{
      const mesh=this.add(new Shape().box(w,h,l,tone),this.wood,gate)
      mesh.position.set(x,y,z)
      mesh.rotation.x=tilt
      return mesh
    }
    for(const z of [-2.22,0,2.22]) beam(.24,1.55,.24,0,.775,z,0,0x8a6449)
    // They come off from the top, two at a time.
    this.boards=Array.from({length:6},(_,i)=>beam(.26,.21,4.94,0,.13+.25*i,0,.011*Math.sin(i),[0x8f6a4d,0x7d5a42,0x9b7656][i%3]))
    this.braces=[-1,1].map(sign=>beam(.08,.15,2.54,-.16,.77,sign*1.13,sign*.5,0xc59a67))
    gate.position.set(deck.x,deck.height,-deck.d)
    this.root.add(gate)

    this.span=[]
    const n=Math.round(9/.29)
    const plank=mapped(new Shape().rod([0,0,-deck.halfWidth-.22],[0,0,deck.halfWidth+.22],.135,0x8c7560,.128,8).geometry)
    this.planks=new T.InstancedMesh(plank,this.rough,n)
    for(let i=0;i<n;i++){
      this.span.push({u:-4.5+.15+i*.29,delay:.05*Math.abs(i-n*.62)+.07*(i%3),turn:(i*37%11-5)*.32,y:-.1-(i%3)*.012})
      this.planks.setColorAt(i,tint.set([0xffffff,0xd9cfc6,0xf0e6da][i%3]))
    }
    this.planks.castShadow=this.planks.receiveShadow=true
    this.planks.frustumCulled=false
    this.root.add(this.planks)
    this.beams=[-1,1].flatMap(side=>[
      [new Shape().rod([-4.5,-.38,side*1.9],[4.5,-.38,side*1.9],.19,bark[0],.18,9),1],
      ...[.52,.98].map(y=>[new Shape().rod([-4.5,y,side*(deck.halfWidth+.12)],[4.5,y,side*(deck.halfWidth+.12)],.055,0x8d7763,.052,7),.6])
    ].map(([shape,weight])=>Object.assign(this.add(shape,this.rough),{weight,side})))
    this.wedge=this.add(new Shape().box(.5,.2,.26,0xb48a5b,0,0,0,0,.4),this.wood)
    this.wedge.position.set(deck.x+7.4,deck.height+.02,-deck.d)
    this.fallen=null
  }
  drawBridge(game){
    const {timbers,gap}=game.things
    const opened=timbers.state==='broken',age=opened?Math.max(0,this.age(game,timbers)):0
    const left=opened?0:Math.ceil(timbers.hp/3),thrown=game.log.beams??[]
    this.braces[0].visible=left>2
    this.braces[1].visible=left>1
    // Over the rail and away with the current. The last two go down with the
    // posts, below.
    this.boards.forEach((mesh,i)=>{
      const pair=2-Math.floor(i/2),gone=pair<3-left && pair<2
      if(!gone){
        mesh.position.set(0,.13+.25*i,0)
        mesh.rotation.set(.011*Math.sin(i),0,0)
        mesh.visible=true
        return
      }
      const t=Math.max(0,game.clock-(thrown[pair]??-99)-(i%2)*.16),float=waterHeight(deck.d)-deck.height+.04
      const y=Math.max(float,.13+.25*i+2.1*t-4.9*t*t),swim=y>float?0:Math.max(0,t-.95)
      mesh.position.set(1.7*Math.min(t,1.1),y+(swim?.04*Math.sin(swim*3+i):0),-1.6*Math.min(t,1)+swim*2.6)
      mesh.rotation.set(-1.1*Math.min(t,.8)*(swim?0:1),.6*Math.min(t,2)+.25*swim,0)
      mesh.visible=swim<9
    })
    const fall=opened?clamp(age*1.65,0,1):0
    this.gate.rotation.z=-PI*.5*fall*fall
    this.gate.position.y=deck.height-.22*fall
    const drop=this.age(game,gap)
    this.gate.visible=drop<.5
    this.wedge.visible=drop<0
    if(drop<0 && this.fallen===false) return
    this.fallen=drop>4
    const water=waterHeight(deck.d)
    this.span.forEach(({u,y,delay,turn},i)=>{
      const t=Math.max(0,drop-delay)
      let height=deck.height+y-4.9*t*t,x=u,z=0
      // Into the stream, then round and away with it.
      const gone=height<water+.05
      if(gone){
        const swim=Math.max(0,t-Math.sqrt(Math.max(0,deck.height+y-water)/4.9))
        height=water+.02+.05*Math.sin(swim*3+i)
        z=swim*2.6
        x+=(streamX(deck.d-swim*2.6)-streamX(deck.d))
      }
      dummy.position.set(deck.x+x,height,-deck.d+z)
      dummy.rotation.set(turn*Math.min(1.4,t)*.5,turn*Math.min(2,t),turn*Math.min(1,t)*.4)
      dummy.scale.setScalar(z>24?0:1)
      dummy.updateMatrix()
      this.planks.setMatrixAt(i,dummy.matrix)
    })
    this.planks.instanceMatrix.needsUpdate=true
    for(const beam of this.beams){
      const t=Math.max(0,drop-.1*beam.weight)
      beam.visible=t<1.6
      beam.position.set(deck.x,deck.height-4.9*t*t,-deck.d)
      beam.rotation.set(0,0,Math.min(.5,t*.5)*beam.side)
    }
    if(drop>=.75 && drop<3 && !this.once('gap',drop)) for(let i=0;i<9;i++)
      this.view.puff({x:deck.x-4+i,d:deck.d+(i%3-1)*1.4,y:water+.3},0xd9e3e4,.5,1.7,1.5,1.9,{opacity:.7})
  }

  // An A-frame with the pot lashed to it. Sun-dal has carried heavier.
  frame(){
    const group=new T.Group()
    const rack=new Shape()
    for(const x of [-1,1]) rack.rod([x*.2,-.62,-.02],[x*.09,.62,.02],.02,0x8b6a48,.018,7).rod([x*.17,-.18,0],[x*.17,-.1,-.4],.016,0x8b6a48,.012,7)
    for(const y of [-.34,.02,.38]) rack.rod([-.17,y,0],[.17,y,0],.014,0x77583b)
    rack.ball(.17,.1,.17,0xb39a62,new T.Matrix4().makeTranslation(0,-.1,-.2))
    this.add(rack,this.plain,group)
    const pot=propMesh({kind:'cauldron',lid:true})
    // The hearth stones and the fire stay behind.
    pot.children.slice(1).forEach(child=>child.visible=false)
    const kettle=new Shape().turned([[0,-.03],[.13,-.02],[.205,.03],[.225,.1],[.222,.13],[.245,.136],[.246,.145],[.21,.15],[.12,.175],[.02,.185],[.02,.2],[0,.205]],0x3c3d3f,30)
    this.add(kettle,this.plain,group).position.set(0,.06,-.24)
    this.root.add(group)
    return group
  }
  drawPack(game){
    const {sunDal}=game.tags,entry=sunDal && this.view.actors.get(sunDal)
    const on=game.log.pot==='sunDal' && !game.log.fire && entry?.obj.visible && !sunDal.down && !sunDal.support
    this.pack.visible=!!on && !(sunDal.seated && game.phase.id==='supper')
    if(!this.pack.visible) return
    const {position,rotation}=entry.obj,low=sunDal.seated?.52:0
    const back=sunDal.seated?.34:.23
    this.pack.position.set(position.x-Math.sin(rotation.y)*back,position.y+1.2-low-.4*(sunDal.duck||0),position.z-Math.cos(rotation.y)*back)
    this.pack.rotation.set(0,rotation.y,0)
  }

  // Fourteen coins from one day at the noodle stall. They lie by his hand, and
  // the next morning beside the bowl nobody takes. Nobody mentions them.
  drawTakings(game){
    const {phase:{id},now,log,tags,deeds}=game,{lee}=tags
    const his=lee && (id==='farewell' && now.step!=='near' || id==='name'),morning=log.extra && (id==='breakfast' || id==='north')
    this.takings.visible=deeds.has('takings') && !!(his || morning)
    if(!this.takings.visible) return
    const {x,d}=his?bedside(lee,-(this.side??=game.farewellSide||1)*.47,-.12):{x:extra.x+.21,d:extra.d-.08}
    this.takings.position.set(x,this.ground(x,d)+.012,-d)
  }

  // Three columns of it, too black and too wide for a kitchen. The same thing
  // stands over Spring Hollow from the morning on.
  horizon(){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=128
    const ctx=canvas.getContext('2d')
    for(const [x,y,r,a] of [[64,64,60,.5],[48,52,36,.35],[82,58,34,.35],[60,84,34,.3]]){
      const g=ctx.createRadialGradient(x,y,0,x,y,r)
      g.addColorStop(0,`rgba(255,255,255,${a})`)
      g.addColorStop(1,'rgba(255,255,255,0)')
      ctx.fillStyle=g
      ctx.fillRect(0,0,128,128)
    }
    const map=new T.CanvasTexture(canvas)
    this.smoke=new T.Group()
    for(const [x,z,size,tall] of [[-13,-452,1,1],[9,-468,1.3,1.25],[31,-456,.8,.85]]) for(let i=0;i<13;i++){
      const mesh=new T.Sprite(new T.SpriteMaterial({map,color:i<3?0x3a2f2b:0x4a4a4e,transparent:true,opacity:0,depthWrite:false,fog:false}))
      mesh.userData={x,z,size,tall,i}
      this.smoke.add(mesh)
    }
    this.village=this.smoke.clone()
    const roofs=this.field.scenery.houses.slice(0,3)
    for(const [n,mesh] of this.village.children.entries()){
      const {i}=mesh.userData,house=roofs[Math.floor(n/13)]
      mesh.material=mesh.material.clone()
      mesh.material.color.set(i<2?0x9c4a22:i<4?0x3a2f2b:0x4d4c4e)
      mesh.userData={...mesh.userData,x:house.x,z:-house.d,size:.55+.1*(n%2),tall:.72,ground:this.ground(house.x,house.d)+2.4}
    }
    this.root.add(this.smoke,this.village)
  }
  plume(group,game,seen){
    for(const mesh of group.children){
      const {x,z,size,tall,i,ground=-13}=mesh.userData
      const t=(i/13+game.clock*.011)%1
      mesh.position.set(x+t*t*26+1.4*Math.sin(i*2.1+game.clock*.1),ground+58*t*tall,z)
      mesh.scale.setScalar(size*(5+22*t))
      mesh.material.opacity=seen*.62*smoothstep(t,0,.1)*(1-smoothstep(t,.55,1))
    }
  }
  drawHorizon(game){
    this.village.visible=['overhang','ridge'].includes(game.phase.id)
    if(this.village.visible) this.plume(this.village,game,1)
    const near=game.phase.id==='north' || game.phase.id==='breakfast' && game.now.step==='done'
    this.smoke.visible=near
    if(!near) return
    this.plume(this.smoke,game,smoothstep(game.p.d,298,314))
  }

  once(key,age){
    const before=this.since.get(key)
    this.since.set(key,age)
    return before!==undefined && before<=age && age<90 || age>6
  }
  dust(thing){
    for(let i=0;i<9;i++){
      const x=thing.x+((i+.5)/9-.5)*thing.w,d=thing.d+(i%3-1)*.5
      this.view.puff({x,d,y:this.ground(x,d)+.15},0x9a8468,1,1.5,.45,1.7,{opacity:.6})
    }
    this.view.shake=Math.max(this.view.shake??0,.25)
  }

  update(game,t,dt){
    const {now,tags,p}=game
    // Behind a black screen the light may change at once.
    if(game.dark>.97) this.art.dated=false
    climate.rain=climate.rain==null || game.dark>.97?game.rain:climate.rain+clamp(game.rain-climate.rain,-dt*.04,dt*.04)
    // No stars through rain.
    this.art.overcast.value=smoothstep(climate.rain,.02,.3)
    const drift=now.shoe
    this.shoe.visible=!!drift
    if(drift){
      this.shoe.position.set(drift.x,waterHeight(drift.d)+.05+.02*Math.sin(t*3),-drift.d)
      this.shoe.rotation.set(.12*Math.sin(t*2.3),drift.d*.8,.14*Math.sin(t*1.9))
    }
    const word=game.log.sign==='jun'?'준이면옥':'이준면옥'
    this.sign.show(game.phase.id==='supper' && now.did.includes('shop') || game.phase.id==='search'?word:'',!!game.log.scuffed)
    this.drawPine(game)
    this.drawLogs(game)
    this.drawBank(game)
    this.drawLines(game)
    this.drawBridge(game)
    this.drawPack(game)
    this.drawHorizon(game)
    this.pebble.visible=!!game.log.stone
    this.pebble.position.set(cairn.x-.78,this.ground(cairn.x-1.3,cairn.d)+1.1,-cairn.d+.35)
    this.drawTakings(game)
    for(const a of game.people) if((a.seated || a.lying || a.down) && !a.hidden && !a.path && distance(a,p)<24) this.field.scenery.press?.(a,a.seated?.6:1.25)
    const gran=tags.grandmother,puffing=game.phase.id==='search' && ['go','talk'].includes(now.step) && gran && distance(gran,p)<26
    this.ember.visible=!!puffing
    if(puffing){
      this.ember.position.set(gran.x+.34*Math.sin(gran.yaw),this.ground(gran.x,gran.d)+.72,-gran.d-.34*Math.cos(gran.yaw))
      this.ember.material.opacity=.45+.5*Math.max(0,Math.sin(t*1.1))
    }
  }
}

// How much of a job is done, from nothing to one.
const readiness=({log,now},job)=>log.jobs?.includes(job)?1:now.work?.[job]??0

// Boxes and rods from props.js carry no texture coordinates. Give the wood
// some, in metres along its own length.
function mapped(geometry){
  if(geometry.attributes.uv) return geometry
  geometry.computeBoundingBox()
  const {position,normal}=geometry.attributes,uv=new Float32Array(position.count*2)
  const size=geometry.boundingBox.getSize(new T.Vector3())
  const long=size.x>=size.z?'getX':'getZ',main=size.y>Math.max(size.x,size.z)?'getY':long
  for(let i=0;i<position.count;i++){
    uv[i*2]=Math.atan2(main==='getY'?normal.getX(i):normal.getY(i),main==='getX'?normal.getZ(i):normal.getX(i))*.4
    uv[i*2+1]=position[main](i)*.55
  }
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
  return geometry
}
// One-jeon pieces the size they were, tipped out of a pocket.
function change(n){
  const s=new Shape()
  for(let i=0;i<n;i++){
    const turn=i*2.4,r=.012+.0135*Math.sqrt(i),y=.0012*(i%3)
    s.rod([r*Math.cos(turn),y,r*Math.sin(turn)],[r*Math.cos(turn)+.0003*(i%4),y+.0018,r*Math.sin(turn)],.0115,[0x9a6b3c,0x7d5632,0xb0804a][i%3],.0115,12)
  }
  return s
}
// 짚신. Six straw loops and a cord that never held.
function shoe(){
  const s=new Shape(),straw=(x,y,z)=>Math.floor(z*90)%2?0xd0ad69:0xa98849
  s.ball(.062,.014,.15,straw)
  for(const side of [-1,1]) for(let i=0;i<4;i++) s.rope([[side*.052,.008,-.09+i*.05],[side*.05,.045,-.075+i*.045],[side*.018,.062,-.06+i*.03]],.005,0xc19a58)
  s.rope([[-.05,.02,.1],[-.04,.07,.125],[0,.085,.135],[.04,.07,.125],[.05,.02,.1]],.007,0xc19a58)
  s.rope([[.02,.06,-.06],[.07,.03,-.12],[.05,.004,-.2],[.09,.004,-.27]],.004,0xb58f55)
  return s
}
