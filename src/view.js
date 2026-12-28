import * as T from 'three'
import {tended} from './clearings.js'
import {beats,bedside,kneelingAt} from './coat.js'
import {lowered} from './lowered.js'
import {Art,textureSet} from './art.js'
import './shading.js'
import {Sunlight} from './sunlight.js'
import {lighting} from './lighting.js'
import {actorLight,fray,grounding,skyRim} from './grounding.js'
import {districtKey} from './districts.js'
import {acts} from './acts.js'
import {canSee} from './attention.js'
import {calm,feelingOf,feelings,heard} from './feeling.js'
import {chest} from './company.js'
import {campBeat,campActing} from './acting.js'
import {build,alarmBell,sidearm} from './world.js'
import {packetHook} from './prisonYard.js'
import {PrisonFire} from './prisonNight.js'
import {PropArt,lightLamps} from './propArt.js'
import {Season} from './season.js'
import {actor,distantActor,hands,keepsake,flagCloth,droppedPistol,uploadCastTextures} from './cast.js'
import {weaponShader} from './heldWeapons.js'
import {bearing,chestDrop,clamp,distance,random,rifleHeight,seatedDrop} from './field.js'
import {leads} from './fighters.js'
import {climate,countrysideLife} from './nature.js'
import {atmosphere,flashTexture} from './atmosphere.js'
import {MountainStage} from './mountainStage.js'
import {fencePost} from './places.js'
import {handProps,holdOf,propArt} from './props.js'
import {Reins} from './reins.js'
import {Scarecrows} from './scarecrow.js'
import {HollowArt} from './hollowArt.js'
import {NightCamp,moment} from './nightCamp.js'
import {dress} from './dressing.js'
import './villageProps.js'
import {burst,objectArt} from './objectArt.js'
import {bloodstain} from './bloodstain.js'
import {SetArt} from './setArt.js'
import {RiverArt} from './riverArt.js'
import {roped} from './cords.js'
import {OxCamp} from './bivouacArt.js'
import {NoodleArt} from './noodleArt.js'
import {OrdnanceArt} from './ordnanceArt.js'
import {sets} from './sets.js'
import {willowSets} from './willowArt.js'
import {grave} from './ashesPlaces.js'
import {advanceAct,advanceHaul,direction,haulShift,haulWrist,involved,lieOf,seatOf,shelter,woundedFirst,wrestled} from './staging.js'
import {wiped} from './workHands.js'
import {tyingTime} from './wounded.js'

// Places on the open map that bring their own furniture.
const elsewhere=['river','bivouac','town']

const impacts={
  water:{chips:[0xb1d6df,0xe1eae6],dust:0xc6e2e2,sparks:0,count:24,force:2.3,width:.009,stretch:2.8},
  glass:{chips:[0xe1f7ff,0x95b5c2],dust:0xdde5e6,sparks:0,count:16,force:2.5,width:.018,stretch:2.4},
  pottery:{chips:[0x9b6a49,0x432a20],dust:0xa98567,sparks:0,count:15,force:2.7,width:.022,stretch:1.7},
  canvas:{chips:[0xf1dfb9,0x725238],dust:0xddc69d,sparks:0,count:6,force:1.5,width:.007,stretch:4.6},
  wood:{chips:[0xe6b575,0x996039],dust:0xd7b277,sparks:0,count:14,force:3.1,width:.011,stretch:5},
  stone:{chips:[0xbdb8ae,0x514f4a],dust:0xc5beb1,sparks:2,count:12,force:2.9,width:.018,stretch:1.4},
  soil:{chips:[0x493224,0x826447],dust:0xad8d69,sparks:0,count:12,force:2.3,width:.022,stretch:1.3},
  metal:{chips:[0x968a7e,0x554d48],dust:0x85786a,sparks:10,count:13,force:4.7,width:.012,stretch:1.9}
}

// Two short strokes on the ground, aligned with the path out of each bend.
function relayTrail(scene,steps){
  const shape=new T.Shape()
  shape.moveTo(-.48,-.25)
  shape.lineTo(0,.19)
  shape.lineTo(.48,-.25)
  shape.lineTo(.48,-.44)
  shape.lineTo(0,0)
  shape.lineTo(-.48,-.44)
  const geometry=new T.ShapeGeometry(shape)
  geometry.rotateX(-Math.PI/2)
  const marks=steps.map(step=>(step.trail||[]).map(([x,d],i)=>{
    const [nextX,nextD]=step.trail[i+1]||[step.x,step.d]
    const group=new T.Group()
    group.position.set(x,.054,-d)
    group.rotation.y=-Math.atan2(nextX-x,nextD-d)
    const paint=new T.MeshBasicMaterial({color:0xffda89,transparent:true,depthWrite:false})
    for(const z of [0,.53]){
      const stroke=new T.Mesh(geometry,paint)
      stroke.position.z=z
      group.add(stroke)
    }
    scene.add(group)
    return {group,paint,x,d}
  }))
  return game=>{
    for(const [stage,leg] of marks.entries()){
      for(const mark of leg){
        const gap=distance(game.p,mark)
        mark.group.visible=stage===game.stage && gap<14 && gap>1 && mark.d>game.p.d
        if(mark.group.visible) mark.paint.opacity=.67*clamp((14-gap)/4,0,1)*clamp((gap-1)/2,0,1)
      }
    }
  }
}

function warningBell(scene,tex){
  const frame=new T.Group()
  frame.position.set(alarmBell.x,0,-alarmBell.d)
  frame.rotation.y=.68
  scene.add(frame)
  const wood=new T.MeshLambertMaterial({map:tex.timber,color:new T.Color(0x795442).multiplyScalar(1.45)})
  const metal=new T.MeshPhongMaterial({color:0x856438,specular:0x877258,shininess:19})
  const rim=new T.MeshPhongMaterial({color:0xb48242,specular:0xfad192})
  function part(parent,geometry,material,x,y,z){
    const mesh=new T.Mesh(geometry,material)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  for(const side of [-1,1]){
    part(frame,new T.BoxGeometry(.16,2.48,.17),wood,side*.65,1.24,0)
    part(frame,new T.BoxGeometry(.13,.72,.14),wood,side*.45,2.09,0).rotation.z=side*.77
  }
  part(frame,new T.BoxGeometry(1.82,.18,.22),wood,0,2.43,0)
  const bell=new T.Group()
  bell.position.y=2.34
  frame.add(bell)
  part(bell,new T.TorusGeometry(.09,.026,6,18),rim,0,-.062,0)
  const profile=[[0,-.11],[.18,-.13],[.226,-.2],[.25,-.4],[.286,-.64],[.36,-.7],
    [.36,-.74],[.315,-.74],[.237,-.65],[.19,-.25],[0,-.17]]
  part(bell,new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),32),metal,0,0,0)
  for(const [y,r] of [[-.27,.235],[-.32,.24],[-.6,.284],[-.718,.36]]){
    part(bell,new T.TorusGeometry(r,.014,6,32),rim,0,y,0).rotation.x=Math.PI/2
  }
  const cord=part(bell,new T.CylinderGeometry(.011,.011,1,8),wood,0,-1.09,0)
  const ring=part(bell,new T.TorusGeometry(.048,.009,8,24),wood,0,-1.55,0)
  const anchor=new T.Vector3(0,-.69,0)
  const up=new T.Vector3(0,1,0)
  const end=new T.Vector3(),direction=new T.Vector3()
  return (game,camera)=>{
    const age=game.clock-game.bellAt
    bell.rotation.x=game.bellAt==null?0:.48*Math.sin(13*age)*Math.exp(-2*age)
    end.set(0,-1.55,0)
    if(game.bonus?.bell && game.helpTime){
      const lift=T.MathUtils.smoothstep(game.helpTime,0,.25)*(1-T.MathUtils.smoothstep(game.helpTime,.83,1))
      const grip=new T.Vector3(.141,-.073-.044*game.knockMotion,-.48)
      end.lerp(bell.worldToLocal(camera.localToWorld(grip)),lift)
    }
    ring.position.copy(end)
    direction.subVectors(end,anchor)
    cord.scale.y=direction.length()-.05
    direction.normalize()
    cord.quaternion.setFromUnitVectors(up,direction)
    cord.position.copy(anchor).addScaledVector(direction,cord.scale.y*.5)
  }
}

// Every retry and every new chapter clears the last scene with this. Whatever
// it throws leaves the player on a paused screen for good.
export function dispose(root){
  const materials=new Set(),geometries=new Set()
  root.traverse(o=>{
    if(o.isInstancedMesh) o.dispose()
    if(o.shadow) o.shadow.dispose()
    if(o.userData.localTexture) o.material.map?.dispose()
    if(o.userData.localMaps){
      for(const map of o.userData.localMaps) map.dispose()
      o.userData.disposed=true
    }
    if(o.geometry&&!o.isSprite) geometries.add(o.geometry)
    if(o.material) for(const m of [o.material].flat()) materials.add(m)
    if(o.customDepthMaterial) materials.add(o.customDepthMaterial)
  })
  for(const g of geometries) g.dispose()
  for(const m of materials) m.dispose()
}

function fenceBinding(scene){
  const cord=new T.MeshLambertMaterial({color:0xd2aa6b})
  const binding=new T.Group()
  const loop=new T.TorusGeometry(.091,.013,6,20)
  for(let i=0;i<6;i++){
    const wrap=new T.Mesh(loop,cord)
    wrap.position.y=i*.022
    wrap.rotation.x=Math.PI/2+.06*Math.sin(i)
    binding.add(wrap)
  }
  binding.position.set(fencePost.x,.748,-fencePost.d)
  scene.add(binding)
  return game=>{
    const knot=game.ops?.facts.knot??3,tying=game.at('fence') && knot<3
    const progress=tying?Math.min(1,(knot+(knot<3?game.helpTime||0:0))/3):1
    binding.visible=tying?progress>0:game.past('stakes')||game.menuBackdrop
    binding.children.forEach((wrap,i)=>{
      wrap.visible=progress*6>i
      wrap.scale.setScalar(1+.26*clamp(i+1-progress*6,0,1))
    })
  }
}

// Earth goes in by the handful. Ashes says how much of it so far.
function burial(scene,tex){
  const soil=new T.MeshLambertMaterial({map:tex.ground_loam,color:0xffe9d2})
  const mound=new T.Mesh(new T.IcosahedronGeometry(1,4),soil)
  const clumps=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),soil,144)
  const lump=new T.Object3D()
  const rand=random(1919)
  for(let i=0;i<clumps.count;i++){
    const angle=i*2.4
    const radius=Math.sqrt(rand())
    const size=.009+rand()*.04
    lump.position.set(.54*radius*Math.cos(angle),.25*Math.sqrt(1-radius*radius),.44*radius*Math.sin(angle))
    lump.scale.set(size,size*.73,size*1.16)
    lump.rotation.set(rand()*3,rand()*3,rand()*3)
    lump.updateMatrix()
    clumps.setMatrixAt(i,lump.matrix)
    clumps.setColorAt(i,new T.Color().setScalar(.61+rand()*.67))
  }
  const earth=new T.Group()
  earth.add(mound,clumps)
  earth.position.set(grave.x,.0,-grave.d)
  mound.scale.set(.54,.25,.44)
  scene.add(earth)
  return game=>{
    const fill=game.ops?.facts.earth??0
    earth.visible=fill>0
    earth.scale.set(.61+.39*fill,fill,.82+.18*fill)
  }
}

// The dome contains only the upper hemisphere. Give polished surfaces
// a dark ground return below the horizon and a filtered sky above it.
export function reflectionMap(art){
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=256
  const ctx=canvas.getContext('2d')
  const image=art.sky?.material.map.image
  if(image) ctx.drawImage(image,0,0,512,128)
  else if(art.sky){
    // Keep the same reflection shader while the panorama downloads.
    const sky=ctx.createLinearGradient(0,0,0,128)
    sky.addColorStop(0,art.scene.background.getStyle())
    sky.addColorStop(1,art.scene.fog.color.getStyle())
    ctx.fillStyle=sky
    ctx.fillRect(0,0,512,128)
  }
  else{
    ctx.fillStyle='#29232a'
    ctx.fillRect(0,0,512,128)
    const lamp=ctx.createRadialGradient(132,86,1,132,86,39)
    lamp.addColorStop(0,'#ffe6bb')
    lamp.addColorStop(1,'#29232a')
    ctx.fillStyle=lamp
    ctx.fillRect(0,0,512,128)
  }
  const lower=ctx.createLinearGradient(0,128,0,256)
  lower.addColorStop(0,art.sky?'#635948':'#3a2c24')
  lower.addColorStop(1,art.sky?'#28241e':'#161317')
  ctx.fillStyle=lower
  ctx.fillRect(0,128,512,128)
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.mapping=T.EquirectangularReflectionMapping
  texture.userData.waitingForSky=!!art.sky&&!image
  return texture
}

// Whatever a model has to be made again for.
const drenched={value:1.25}
const worn=a=>a.wet?(a.activity??'')+' wet':a.activity

// Slowly transfer weight into a change of heading. Aiming needs a faster
// response than an idle glance. Never rotate the long way around ±pi.
function turnBody(state,a,dt){
  const gait=state.gait
  // Whoever drags a man walks backwards and keeps his face to him.
  const delta=(a.dragging?bearing(a,a.dragging):a.yaw+(state.askance??0))-state.yaw
  const error=Math.atan2(Math.sin(delta),Math.cos(delta))
  const armed=a.side || a.aim
  const receiving=a.activity==='merchant' && a.gaze?.role==='player'
  const timing=a.aim||a.fire?1:a.role==='mentor'?.81:a.role==='lee'?1.14:1
  // Nobody in a street spins on his heel. The eyes go first, then the head, and
  // the feet only follow if it takes any longer.
  const easy=!armed && !receiving && !(a.walk>.25) && !a.alarmed && !a.afraid
  if(!easy || Math.abs(error)<.3) state.turnAt=0
  else if(!state.turnAt) state.turnAt=.16+.22*Math.abs(Math.sin((a.seed||1)*3.7+Math.floor(state.pace)))
  if(state.turnAt>0) state.turnAt-=dt,state.turnAt||=-1
  const wait=easy && state.turnAt>0?0:1
  const speedLimit=(receiving?8:armed?7:easy?3.5:5.4)*timing
  const desired=clamp(error*(receiving?12:armed?7.5:easy?4.6:7)*timing,-speedLimit,speedLimit)*wait
  const rate=(armed?32:26)*timing
  const response=1-Math.exp(-rate*dt)
  const previous=gait.spin
  gait.spin+=(desired-previous)*response
  const change=desired*dt+(previous-desired)*response/rate
  const turn=change*error>0 && Math.abs(change)>Math.abs(error)?error:change
  if(turn===error) gait.spin=0
  state.yaw+=turn
  gait.turn=turn
  gait.bank+=(clamp(gait.spin*.023,-.13,.13)-gait.bank)*(1-Math.exp(-dt*9))
}

// Two people who talk don't stand like a mirror. Each has a shoulder a little
// forward, his own one, and turns his head for the rest of the way.
function askance(game,a,state,dt){
  const other=a.partner??(a===game.speaker||a.gaze===game.p||a.listeningUntil>game.clock?game.p:null)
  const facing=other && Math.abs(Math.atan2(Math.sin(a.yaw-bearing(a,other)),Math.cos(a.yaw-bearing(a,other))))<.3
  const free=facing && a.hp && !a.side && !a.down && !a.seated && !(a.walk>.05) && !a.pose && !a.holding && !a.aim && !a.alarmed && !a.afraid &&
    !a.wave && !a.flag && !involved(a) && a.role!=='enemy' && distance(a,other)>.9 && game.company?.touch?.person!==a
  const seed=(a.seed||1)*1.37,want=free?(Math.sin(seed*5.1)>0?1:-1)*(.3+.22*Math.abs(Math.sin(seed*3.3)))+.07*Math.sin(game.clock*.21+seed):0
  state.askance??=want
  state.askance+=clamp(want-state.askance,-dt*1.3,dt*1.3)
}

// Use the visible displacement for the planted feet, including the final
// half-step when a pedestrian slows down. Fighters stay on their hitboxes.
function advanceStride(state,a,dt){
  const gait=state.gait
  const gap=distance(a,state)
  if(!dt) return
  if(gap>Math.max(.7,dt*9)){
    state.x=a.x
    state.d=a.d
    state.yaw=a.yaw
    gait.spin=gait.bank=gait.turn=gait.dx=gait.dz=0
    return
  }
  turnBody(state,a,dt)
  const catchUp=a.side || !a.hp?1:Math.max(1-Math.exp(-dt*19),1-.14/Math.max(gap,.14))
  const travel=gap*catchUp
  const dx=(a.x-state.x)*catchUp,dd=(a.d-state.d)*catchUp
  state.x+=dx
  state.d+=dd
  const profile=state.obj.userData.strideProfile
  const size=profile.height*(state.distant?1:state.obj.scale.y)
  const moving=travel>.04*dt && a.hp && !a.seated
  const speed=moving?Math.min(8,travel/(dt*Math.sqrt(size))):0
  const pivot=a.hp && !a.seated?T.MathUtils.smoothstep(Math.abs(gait.spin),1.4,5):0
  const stride=Math.max(.42*pivot,Math.min(1,speed*1.24))
  const ease=1-Math.exp(-dt*12)
  state.walk+=(stride-state.walk)*ease
  gait.dx=gait.dz=0
  if(!stride && gait.speed<.0001 && state.walk<.001) return
  gait.speed+=(speed-gait.speed)*ease
  gait.run=T.MathUtils.smoothstep(gait.speed,1.55,2.32)
  const cadence=T.MathUtils.lerp(.64+.29*gait.speed,1.33+.064*gait.speed,gait.run)
  const x=Math.sin(state.yaw),d=Math.cos(state.yaw)
  const forward=moving?(dx*x+dd*d)/travel:1
  const across=moving?(dd*x-dx*d)/travel:0
  gait.dx=travel*across/size
  gait.dz=travel*forward/size
  gait.forward+=(forward-gait.forward)*ease
  gait.across+=(across-gait.across)*ease
  // Side steps are shorter so the trailing foot can pass under the body.
  const sideCadence=cadence*(1+.74*gait.across**2)/profile.reach
  // Limit sustained cadence to four steps a second even for a lateral dash.
  gait.length=Math.min(3.48,gait.speed/Math.min(sideCadence,2*Math.sqrt(size)))
  const cycles=Math.max(pivot*dt*1.38,travel/(Math.max(.42,gait.length)*size))
  state.pace+=2*Math.PI*Math.min(cycles,dt*2)
}

// People the player has to know again at twenty metres, whatever role a
// chapter gives them.
const castAs={taesik:{role:'clerk'},okbun:{activity:'printer'},gran:{activity:'gran'},namil:{activity:'namil'}}
// March in Seoul, a stone prison, the river in midwinter, August.
const chills={0:.4,1:.32,2:.5,3:.45,4:.55,5:.5,6:.75,7:.6,8:0,9:1,10:0,11:.5}
// How readily the ground lets go of dust, and the colour of it.
const dry={0:[.7,0xb39b7b],1:[1,0xb7a080],3:[.6,0x77716a],8:[.6,0xb39b7b],10:[1,0xb8a282]},powder=[.8,0xe3e9ef]
// What fighting, and running from it, does to a face that has nothing to say.
const strained={...calm,anger:.4,fear:.35,force:.3},scared={...calm,fear:.9}
const recognise=({tags})=>{for(const name in castAs) if(tags?.[name]) tags[name].tag??=name}
const backLoad=kind=>[{kind,back:kind==='press'?[0,.21,-.2]:[0,.16,-.24]},{kind:'harness',back:[0,0,0]}]

export class View {
  constructor(canvas,settings){
    this.options=settings
    this.renderer=new T.WebGLRenderer({canvas,antialias:settings.quality>0,powerPreference:'high-performance'})
    const r=this.renderer
    r.autoClear=false
    r.shadowMap.enabled=true
    r.shadowMap.type=T.PCFShadowMap
    r.shadowMap.autoUpdate=false
    this.tex=textureSet()
    this.camera=new T.PerspectiveCamera(65,1,.035,220)
    this.chalkTarget=new T.Vector3()
    this.daylight=new Sunlight(r)
    this.lighting=lighting(r,this.camera)
    this.viewCamera=new T.PerspectiveCamera(65,1,.01,8)
    this.hud=new T.Scene()
    this.bounce=new T.HemisphereLight(0xe3e9ef,0x71523e,1.28)
    this.hud.add(this.bounce)
    this.key=new T.DirectionalLight(0xffe8cb,2.45)
    this.key.position.set(-2,3,-2)
    this.hud.add(this.key)
    // What he reads by at night: a lantern that a scene has set down beside him.
    this.reading=new T.PointLight(0xffb46a,0,3,2)
    this.hud.add(this.reading)
    this.key.shadow.mapSize.set(512,512)
    Object.assign(this.key.shadow.camera,{left:-.72,right:.72,bottom:-.72,top:.72,near:.1,far:5})
    this.key.shadow.normalBias=.0013
    this.key.shadow.bias=-.00025
    this.key.shadow.radius=1.5
    this.models={}
    this.injuryLevel={value:0}
    this.dampness={value:0}
    // Months since the farm. Jun-seo's cuffs and knuckles carry them.
    this.hardship={value:0}
    this.dynamicScale=1
    this.sampleTime=0
    this.frames=0
    this.fastTime=0
    this.resize()
    // Remove the old renderer's disposal listeners while the context is
    // lost. The scene and source data stay available for the next upload.
    canvas.addEventListener('webglcontextlost',()=>{
      this.lighting.release()
      this.daylight.release()
      if(this.scene){
        this.scene.environment?.dispose()
        this.art.sky?.material.map.dispose()
        dispose(this.scene)
      }
      dispose(this.hud)
      for(const texture of Object.values(this.tex)){
        if(!texture?.isTexture) continue
        texture.userData.relief?.dispose()
        texture.dispose()
      }
    })
    canvas.addEventListener('webglcontextrestored',()=>{
      if(this.scene) this.relight()
      this.resize()
    })
  }
  get quality(){return this.options.ultra?3:this.options.quality}
  // Ready the shadow maps and the sky map for a new world or a new quality.
  relight(){
    this.art.quality=this.quality
    this.daylight.enter(this.scene,this.art,this.field,this.quality,this.standing)
  }
  adaptResolution(dt,inProcession=false){
    if(this.options.scale!==0 || dt<=0) return
    // Ignore isolated stalls. Recover detail more slowly than we shed it.
    // Between 41 and 54 a smaller step may be all that is missing. Where it
    // gains nothing, the picture isn't what holds the game up (or the screen
    // shows no more than that), so he gets it back sharp.
    this.frames++
    this.sampleTime+=Math.min(.1,dt)
    if(this.sampleTime<2) return
    const fps=this.frames/this.sampleTime
    this.fastTime=fps>57?this.fastTime+this.sampleTime:0
    this.frames=0
    this.sampleTime=0
    // The crowd is largely limited by animation and draw calls. Rebuilding
    // the render targets mid-march costs several frames for little gain.
    if(inProcession && fps>=24) return
    let next=this.dynamicScale
    this.idleTrial=Math.max(0,(this.idleTrial??0)-2)
    this.topFor=Math.max(0,(this.topFor??0)-2)
    const {trial,raised}=this
    this.trial=this.raised=null
    if(trial && fps<trial.fps*1.06){
      this.idleTrial=60
      next=trial.scale
    }else if(raised && fps<54){
      // One step too far. Don't ask again for a while.
      this.topFor=120
      next=raised
    }else if(fps<41) next=Math.max(.55,next-.15)
    else if(fps<54 && next>.7 && !this.idleTrial){
      this.trial={fps,scale:next}
      next=Math.max(.7,next-.1)
    }
    if(this.fastTime>=12 && !this.topFor && next<1){
      this.raised=next
      next=Math.min(1,next+.15)
    }
    if(next===this.dynamicScale) return
    this.fastTime=0
    this.dynamicScale=next
    this.resize()
  }
  resize(){
    const {scale,quality}=this.options
    const ratio=Math.min(devicePixelRatio,this.options.ultra?2:quality===2?1.5:1)
    const worldRatio=ratio*(scale||this.dynamicScale)
    // Keep the hands sharp and avoid reallocating the browser's drawing
    // buffer on each Auto step. Low renders directly to the canvas.
    const adaptive=quality>0 && !scale
    const outputRatio=adaptive?ratio:worldRatio
    const width=Math.max(1,Math.round(innerWidth*outputRatio))
    const height=Math.max(1,Math.round(innerHeight*outputRatio))
    const canvas=this.renderer.domElement
    if(canvas.width!==width || canvas.height!==height) this.renderer.setSize(width,height,false)
    const worldWidth=Math.max(1,Math.round(innerWidth*worldRatio))
    const worldHeight=Math.max(1,Math.round(innerHeight*worldRatio))
    this.lighting.resize(worldWidth,worldHeight,this.options.ultra?3:quality,adaptive)
    this.camera.aspect=this.viewCamera.aspect=innerWidth/innerHeight
    this.camera.updateProjectionMatrix()
    this.viewCamera.updateProjectionMatrix()
  }
  load(index,barricades=false){
    if(this.art){
      this.scene.environment?.dispose()
      this.hud.environment=null
      this.art.sky?.material.map.dispose()
      dispose(this.scene)
    }
    // Retry with the same CPU geometry but fresh materials and animation
    // state. Release unmatched parts after the opening and on map changes.
    this.castBuffers={parts:new Map(),previous:index===this.index?this.castBuffers?.parts:null}
    this.index=index
    this.preparing=false
    this.marchPrepared=false
    this.dampness.value=0
    this.scene=new T.Scene()
    // Map tiles use world-space instance matrices. Avoid walking every
    // building on the entire map when only local actors and lights move.
    this.scene.matrixWorldAutoUpdate=false
    this.trail=null
    this.art=new Art(this.scene,index,this.tex,this.options.ultra?3:this.options.quality,barricades)
    this.field=build(index,this.art,barricades)
    climate.rain=null
    this.valley=this.field.elevation && barricades!=='bivouac' && !this.field.town && !this.field.settlement?new MountainStage(this):null
    this.nextPlume=this.nextBreath=this.nextGust=0
    this.art.finish()
    this.bell=index===4 && !elsewhere.includes(barricades)?warningBell(this.scene,this.tex):null
    if(index===4){
      this.orders=new T.Mesh(new T.BoxGeometry(.24,.016,.16),new T.MeshLambertMaterial({color:0xe6d4a7}))
      const seal=new T.Mesh(new T.BoxGeometry(.038,.004,.04),new T.MeshLambertMaterial({color:0x92331d}))
      seal.position.set(.075,.009,.03)
      this.orders.add(seal)
      this.orders.visible=false
      this.scene.add(this.orders)
    }else this.orders=null
    this.binding=index===0?fenceBinding(this.scene):null
    if(index===2){
      this.sidearm=droppedPistol(this.scene)
      this.sidearm.position.set(sidearm.x,.026,-sidearm.d)
      this.packet=new T.Mesh(new T.BoxGeometry(.24,.17,.017),new T.MeshLambertMaterial({color:0xe2ca9a}))
      const band=new T.Mesh(new T.BoxGeometry(.034,.175,.02),new T.MeshLambertMaterial({color:0x952e19}))
      this.packet.add(band)
      this.packet.position.set(packetHook.x,1.34,-35.9)
      this.packet.rotation.z=.06
      this.scene.add(this.packet)
    }else this.sidearm=this.packet=null
    this.prisonFire=index===2?new PrisonFire(this.scene,this.art):null
    this.pouch=this.pouchGlow=this.bury=null
    if(index===3){
      this.pouch=keepsake()
      this.pouch.position.set(1.8,.11,-2.25)
      this.pouch.rotation.set(-1.14,.16,-.41)
      this.pouch.scale.setScalar(1.34)
      this.scene.add(this.pouch)
      this.pouchGlow=this.art.glow(1.8,.16,2.25,.79,0xffb171,.38)
      this.bury=burial(this.scene,this.tex)
    }
    this.sets=elsewhere.includes(barricades)?null:sets[index]?new SetArt(this.scene,this.tex,sets[index]):null
    this.props=[0,1,2,4,5,6].includes(index)?new PropArt(this.scene,this.field,this.tex,this.art):null
    // Missions place their objects after the map has been built.
    this.objects=objectArt(this.scene,this.art,this.field,this.options.ultra?3:this.options.quality)
    // Everything built so far stays where it is. What joins later moves.
    this.standing=[...this.scene.children]
    this.small=propArt(this.scene,this.art,this.field)
    this.scarecrows=new Scarecrows(this.scene)
    this.ordnance=new OrdnanceArt(this)
    this.camp=this.hollow=null
    this.kneel=0
    this.nature=this.field.districts?countrysideLife(this.scene,index,this.art.wind,this.tex):null
    this.scene.environmentRotation.y=Math.PI/2+(this.art.sky?.rotation.y??.12)
    this.scene.environmentIntensity=this.hud.environmentIntensity=index===0?.36:.48
    this.season=index===4?new Season(this.scene):null
    // The ice goes in after the snow has been laid, so that it stays bare.
    if(barricades==='river') this.sets=new RiverArt(this.scene,this.tex)
    if(barricades==='bivouac') this.sets=new OxCamp(this.scene,this.tex,this.field)
    if(barricades==='settlement') this.sets=new SetArt(this.scene,this.tex,willowSets)
    if(barricades==='town') this.sets=new NoodleArt(this.scene,this.tex,this.field,this.art)
    this.art.snow=this.season?.snow
    this.relight()
    const {scene}=this
    this.field.scenery?.ready?.then(()=>{if(this.scene===scene) this.daylight.rebuild()})
    this.actors=new Map()
    this.ground=grounding(this.scene,this.index)
    // A Breakthrough restart keeps the same roster with new actor objects.
    this.preparedModels=new Map()
    this.shadersQueued=false
    this.replayCast=new Map()
    this.reserves=new Map()
    this.volleys=[]
    this.warmBattle=false
    this.castQueue=null
    this.tex.flash??=flashTexture()
    this.air=atmosphere(this.scene,this.options,this.art.fires,this.tex.flash,this.field.elevation)
    this.puff=this.air.puff
    this.fxRandom=random(814+index)
    this.effects=[]
    this.fragments=[]
    // Earth and splinters take the light of the place. Only sparks give any.
    const chip=(shape,material)=>{
      const mesh=new T.InstancedMesh(shape,material,220)
      mesh.count=0
      mesh.setColorAt(0,new T.Color())
      mesh.frustumCulled=false
      this.scene.add(mesh)
      return mesh
    }
    const lump=new T.IcosahedronGeometry(1)
    // No clod has a straight edge or two equal sides.
    for(let at=lump.attributes.position,i=0;i<at.count;i++){
      const x=at.getX(i),y=at.getY(i),z=at.getZ(i)
      const k=.72+.5*Math.abs(Math.sin(x*5.1+y*8.3+z*3.7))
      at.setXYZ(i,x*k,y*k,z*k*.7)
    }
    lump.computeVertexNormals()
    this.shards=chip(lump,new T.MeshLambertMaterial({flatShading:true}))
    this.embers=chip(new T.OctahedronGeometry(1),new T.MeshBasicMaterial())
    this.scars=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshLambertMaterial({
      map:this.tex.splinter,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
    }),96)
    this.scars.count=this.nextScar=0
    this.scars.frustumCulled=false
    this.scene.add(this.scars)
    this.fragmentPose=new T.Object3D()
    this.burstLight=new T.PointLight(0xffb478,0,12)
    this.scene.add(this.burstLight)
    this.marks=[]
    // Batch ground marks and airborne droplets separately so a volley costs
    // two draw calls even when every particle slot is occupied.
    const stainMaterial={map:this.tex.stain,transparent:true,depthWrite:false}
    this.pools=new T.InstancedMesh(new T.PlaneGeometry(.94,.7),bloodstain(this.tex.stain),80)
    this.markColor=new T.Color()
    this.pools.setColorAt(0,this.markColor)
    const spray=new T.PlaneGeometry()
    const capacity=215
    this.tint=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
    spray.setAttribute('color',this.tint.setUsage(T.DynamicDrawUsage))
    this.drops=new T.InstancedMesh(spray,new T.MeshBasicMaterial({...stainMaterial,vertexColors:true}),capacity)
    this.dropColors=[new T.Color(0x3a0303),new T.Color(0x5c0705)]
    this.strawColors=[new T.Color(0xc9a95d),new T.Color(0xa27f3f)]
    for(const mesh of [this.pools,this.drops]){
      mesh.count=0
      mesh.frustumCulled=false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      this.scene.add(mesh)
    }
    this.shake=0
    this.smokeTime=0
    return this.field
  }
  restartBreakthrough(){
    // A full run always assigns the same roles and flags in spawn order.
    // Keep just the rendered parts. The next run creates new actors and gait.
    for(const [a,{obj,shade,flag}] of this.actors){
      obj.visible=shade.visible=false
      if(!a.hp) obj.userData.pose()
      shade.scale.setScalar(1)
      shade.rotation.z=0
      this.replayCast.set(a.seed,{obj,shade,flag})
    }
    this.actors.clear()
    this.volleys.length=this.effects.length=this.fragments.length=this.marks.length=0
    this.shards.count=this.embers.count=this.pools.count=this.drops.count=0
    this.scars.count=this.nextScar=0
    this.air.clear()
    this.burstLight.intensity=this.shake=this.smokeTime=0
    this.lastShadow=-Infinity
    this.field.grid.clear()
    for(const area of this.field.districts.values()) delete area.animals
    return this.field
  }
  // What a shot throws is there at once. What runs out of somebody lying down
  // takes twenty seconds to spread, and the ground drinks it.
  stain(a,scale=1,yaw,fallen,pool=false){
    if(this.options.reduced) return
    if(this.marks.length===this.pools.instanceMatrix.count) this.marks.shift()
    const angle=yaw==null?this.fxRandom()*Math.PI*2:Math.PI/2-yaw
    this.marks.push({x:a.x,d:a.d,angle,width:yaw==null?1:.45,age:0,scale,fallen,pool})
  }
  scarWood(at,direction){
    // The collision box encloses the whole crate. Find the actual plank,
    // including its recessed face or diagonal brace, along the shot.
    const ray=new T.Vector3(direction.x,direction.y,-direction.d).normalize()
    const start=new T.Vector3(at.x,at.y,-at.d).addScaledVector(ray,-.18)
    const cast=new T.Raycaster(start,ray,0,.43)
    const hits=[]
    for(const {mesh,x,d,radius} of this.art.timber){
      if(!mesh.parent.visible || Math.abs(x-at.x)>radius || Math.abs(d-at.d)>radius) continue
      mesh.raycast(cast,hits)
    }
    const hit=hits.sort((a,b)=>a.distance-b.distance)[0]
    if(!hit) return
    const board=new T.Matrix4()
    hit.object.getMatrixAt(hit.instanceId,board)
    const normal=hit.face.normal.clone().transformDirection(board)
    const grain=new T.Vector3().setFromMatrixColumn(board,hit.face.normal.x?2:0).normalize()
    const across=new T.Vector3().crossVectors(normal,grain)
    const pose=new T.Matrix4().makeBasis(grain,across,normal)
    // Shrink at the end of a board so the mark cannot hang in the air.
    const local=hit.point.clone().applyMatrix4(board.clone().invert())
    const scale=new T.Vector3().setFromMatrixScale(board)
    let size=.058+.037*this.fxRandom()
    for(const axis of ['x','y','z']){
      if(hit.face.normal[axis]) continue
      size=Math.min(size,(1-2*Math.abs(local[axis]))*scale[axis])
    }
    if(size<.009) return
    const flip=this.fxRandom()<.5?-1:1
    pose.scale(new T.Vector3(flip*size,flip*size*(.5+.34*this.fxRandom()),1))
    pose.setPosition(hit.point.addScaledVector(normal,.001))
    this.scars.setMatrixAt(this.nextScar,pose)
    const capacity=this.scars.instanceMatrix.count
    this.scars.count=Math.min(capacity,this.scars.count+1)
    this.nextScar=(this.nextScar+1)%capacity
    this.scars.instanceMatrix.needsUpdate=true
  }
  // What comes out of a coat with nobody in it.
  stuffing(name,a){
    if(name==='cloth') moment(this,name,a)
    else if(name!=='hit') return
    const rng=this.fxRandom,at={x:a.x,d:a.d,y:this.field.ground(a)+.95+rng()*.4}
    this.scarecrows.jolt(a)
    this.puff(at,0xc9b27c,.3,.3,.4,1.2,{opacity:.5})
    this.puff(at,0x8d8672,.24,.24,.5,1.4,{opacity:.4})
    const count=this.options.reduced?5:14
    for(let i=0;i<count && this.effects.length<this.tint.count;i++){
      const angle=a.yaw+Math.PI+(rng()-.5)*1.5,speed=.5+rng()*2.4
      this.effects.push({...at,color:this.strawColors[i%2],rotation:rng()*6,size:.03+rng()*.05,life:.6+rng()*.6,age:0,
        rise:.4+rng()*1.8,dx:Math.sin(angle)*speed,dz:-Math.cos(angle)*speed,angle})
    }
  }
  impact(point,surface,direction,block){
    // Objects that can break keep their own marks.
    if(surface==='wood' && direction && !block?.thing) this.scarWood(point,direction)
    const at={x:point.x,d:point.d,y:Math.max(this.field.ground(point)+.025,point.y??.12)}
    const {count,force,dust,sparks}=impacts[surface]
    // Scenery ejects towards the shooter. A low grazing strike throws
    // loose earth up and along the path of the round instead.
    const ground=surface==='soil'||surface==='water'||at.y-this.field.ground(at)<.06
    const jet=new T.Vector3(0,1,0)
    if(direction){
      jet.set(-direction.x,-direction.y,direction.d).normalize()
      if(ground) jet.set(-jet.x*.52,1,-jet.z*.52).normalize()
    }
    this.scatter(at,count,force,false,surface,jet)
    const puff=this.puff
    const opacity=this.options.still?.32:.68
    if(sparks) puff(at,0xffbb65,surface==='metal'?.32:.16,.077,0,0,{glow:true,opacity:.82})
    if(surface==='water'){
      puff(at,dust,.17,.23,.38,.7,{opacity,jet,speed:6.1})
      puff(at,0xdef4fb,.41,.34,.14,1.4,{opacity:opacity*.55})
    }else if(surface==='soil'){
      // A narrow, dark spout breaks through a lower skirt of fine dust.
      puff(at,0x63452b,.26,.43,.2,1.1,{opacity,jet,speed:7.6})
      puff(at,dust,.41,.65,.31,1.5,{opacity,jet,speed:3.2})
      puff(at,dust,.61,.85,.23,3.4,{opacity:opacity*.67})
    }else if(surface==='stone'||surface==='wood'){
      const scale=surface==='wood'?.81:1
      puff(at,dust,.39*scale,.56,.37,1.7,{opacity,jet,speed:1.4})
      puff(at,dust,.25*scale,.36,1.49,3.9,{opacity,jet,speed:3.3})
      puff(at,dust,.18*scale,.3,-.32,3,{opacity,jet,speed:2})
    }else if(surface==='canvas'){
      puff(at,dust,.28,.35,.62,2.2,{opacity,jet,speed:2.1})
    }else{
      puff(at,dust,.22,.24,.18,1.8,{opacity:opacity*.73,jet,speed:1.7})
    }
  }
  scatter(at,count,force,flame=false,surface,jet){
    const rng=this.fxRandom
    const material=impacts[surface]
    const floor=surface==='water'?at.y:this.field.ground(at)
    if(this.options.quality===0) count=Math.ceil(count*.58)
    if(this.options.still) count=Math.ceil(count*.25)
    for(let i=0;i<count && this.fragments.length<this.shards.instanceMatrix.count;i++){
      const angle=rng()*Math.PI*2
      const speed=force*(.25+rng())*(flame?.27:1)
      const glow=material?i<material.sparks:flame||i%5===0
      const chip=material?material.chips[i%2]:(i%2?0x6e5545:0x9c8057)
      const color=new T.Color(glow?(i%2?0xff8b2a:0xffdf8b):chip)
      let dx=Math.sin(angle)*speed,dz=Math.cos(angle)*speed
      let vy,life,size
      if(material){
        const impulse=force*(.31+rng()*.76)
        dx+=jet.x*impulse
        dz+=jet.z*impulse
        // Some flat chips skip high, while slivers of broken lamp fall.
        vy=jet.y*impulse+force*(rng()-.32)
        if(surface==='glass') vy-=1.25
        else if(i%3===0) vy+=force*.8
        life=glow?.16+rng()*.14:.26+rng()*.39
        size=(glow?.009:material.width)*(.57+rng()*.76)
      }else{
        vy=force*(.45+rng())
        life=flame?.71+rng()*.98:.28+rng()*.63
        size=force*(.0018+rng()*.0045)*(glow?.69:1)
      }
      this.fragments.push({
        x:at.x,y:at.y??.22,z:-at.d,dx,dz,vy,age:0,life,flame,glow,angle,color,
        size,floor,stretch:material?.stretch??1.65,glass:surface==='glass'
      })
    }
  }
  updateFragments(dt){
    this.shards.count=this.embers.count=0
    const pose=this.fragmentPose
    let count=0
    for(const f of this.fragments){
      f.age+=dt
      f.vy-=dt*(f.flame?.5:11)
      f.y+=f.vy*dt
      if(f.age>=f.life||f.y<f.floor) continue
      f.x+=dt*(f.dx+(f.flame?.41+.21*Math.sin(7*f.age+f.angle):0))
      f.z+=dt*f.dz
      this.fragments[count++]=f
      // A splinter the length of a finger covers half the view a hand's breadth
      // from the eye. Nobody sees that one, only the ones that go past.
      const eye=this.camera.position,near=Math.hypot(f.x-eye.x,f.y-eye.y,f.z-eye.z)
      if(near<.55) continue
      const size=Math.min(f.size*(1-(f.age/f.life)**2),(f.glow?.006:.022)*near)
      pose.position.set(f.x,f.y,f.z)
      if(f.glow){
        const stretch=Math.hypot(f.dx,f.dz,f.vy)
        pose.scale.set(size,size*(1+stretch*.97),size)
        // Align the long axis with travel, including the ejection impulse.
        pose.rotation.set(0,Math.atan2(-f.dz,f.dx),Math.atan2(-Math.hypot(f.dx,f.dz),f.vy),'YXZ')
        f.color.g*=Math.exp(-dt*2.5)
        f.color.b*=Math.exp(-dt*6)
      }else{
        pose.scale.set(size,size*f.stretch,f.glass?size*.2:size)
        pose.rotation.set(f.age*6,f.angle,f.angle+f.age*9)
      }
      pose.updateMatrix()
      const mesh=f.glow || f.glass?this.embers:this.shards,at=mesh.count++
      mesh.setMatrixAt(at,pose.matrix)
      // A tumbling sliver briefly catches the sky along its flat face.
      if(f.glass){
        const glint=Math.cos(f.angle+f.age*17)**8
        mesh.setColorAt(at,this.markColor.copy(f.color).multiplyScalar(.12+1.6*glint))
      }else mesh.setColorAt(at,f.color)
    }
    this.fragments.length=count
    for(const mesh of [this.shards,this.embers]) if(mesh.count){
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor.needsUpdate=true
    }
  }
  effect(name,a,b){
    if(a?.dummy) return this.stuffing(name,a)
    if(moment(this,name,a)) return
    if(this.field?.elevation && a && ['impact','blast','shot','pistol','blood','hit'].includes(name)){
      const height=a.impact?.height??a.y??(name==='blast'?.46:1.16)
      a={...a,y:this.field.ground(a)+height}
    }
    if(name==='nightfall'){
      this.marks=this.marks.filter(mark=>mark.d<=61)
      return
    }
    const puff=this.puff
    const rng=this.fxRandom
    // Nobody bleeds from being thrown off an ox or pulled down from behind.
    if(name==='fall' && a!==this.player && !a.quietly) this.stain(a,a.impact?1.18:1,undefined,a.hp===0&&this.actors.has(a)?a:null,true)
    if(name==='hurt') this.shake=.11
    // Scripted allies can also receive an impact at their jacket without
    // a scenery material. Keep the cloth response at the contact height.
    if(name==='hit'||name==='impact'&&!b){
      const at={x:a.x,d:a.d,y:this.field.elevation?a.y:a.impact?.height??a.y??1.16}
      puff(at,0xc3baa8,.33,.31,.31,1.3,{opacity:.42})
      puff(at,0x877d6c,.21,.19,.59,1.6,{opacity:.54})
    }
    if(name==='blood'&&!this.options.reduced){
      const yaw=b?.yaw
      if(yaw==null) this.stain(a,.55)
      else this.stain({x:a.x+.47*Math.sin(yaw),d:a.d+.47*Math.cos(yaw)},.67,yaw)
      const count=this.options.quality===0?18:32
      for(let j=0;j<count && this.effects.length<this.tint.count;j++){
        const color=this.dropColors[j%3?0:1]
        const rotation=rng()*6
        const mist=j<4
        // Most droplets follow the shot. A shorter spray comes back off the cloth.
        const angle=yaw==null?rng()*Math.PI*2:yaw+(rng()-.5)*1.6
        const speed=(j%4===0?-.46:1)*(.7+rng()*3.7)
        const size=mist?.38+rng()*.48:.035+rng()*.14
        this.effects.push({x:a.x,d:a.d,y:a.y??1.16,color,rotation,size,life:mist?.26:.95,age:0,rise:rng()*3.4-.74,
          dx:Math.sin(angle)*speed,dz:-Math.cos(angle)*speed,mist,angle})
      }
    }
    if(name==='gun') return this.ordnance.fired(a)
    if(name==='butt') this.shake=.05,puff({x:a.x,d:a.d,y:1.35},0xc3baa8,.4,.3,.3,1.2,{opacity:.4})
    if(name==='knocked') puff(a,0x8d7a5e,.2+.2*b,.4,.4,.8,{opacity:.5})
    if(name==='blast'){
      // A grenade says how big it is. Everything else is a shell or a charge.
      const size=b?.size??1.55,fine=this.options.quality
      this.shake=.095*Math.max(.25,1-distance(this.player,a)/(29*size))
      this.burstLight.position.set(a.x,this.field.ground(a)+1.4,-a.d)
      this.burstLight.intensity=this.options.still?0:62*size
      this.scatter(a,64,5)
      const base={x:a.x,d:a.d,y:a.y??.46}
      // The fire is over before anybody has seen it. What stays is earth.
      puff(base,0xfff1cf,3.1*size,.075,0,0,{flash:true,opacity:1.5})
      puff(base,0xff9a40,2.3*size,.17,.9,0,{glow:true,opacity:1.2})
      for(let i=0;i<(fine?9:5);i++){
        const angle=i*2.4,out=.16+.34*rng()
        const jet=new T.Vector3(Math.sin(angle)*out,1,Math.cos(angle)*out).normalize()
        puff(base,i%2?0x3a2e25:0x554432,(.55+.4*rng())*size,.75+.6*rng(),.2,1.7*size,{opacity:.95,jet,speed:(6+6*rng())*size})
      }
      for(let i=0;i<(fine?12:6);i++){
        const angle=i*2.4,radius=(.25+.8*rng())*size
        puff({x:a.x+Math.sin(angle)*radius,d:a.d+Math.cos(angle)*radius,y:base.y+rng()*.9},i%3?0x4a433d:0x6b6156,(1.1+.8*rng())*size,1.5+rng()*1.5,.5+1.3*rng(),2.6*size,{opacity:.8})
      }
      // The dust that hangs there afterwards is what nobody can see through.
      for(let i=0;i<(fine?9:5);i++){
        const angle=i*2.4,radius=.35+1.3*Math.sqrt(i/9)
        puff({x:a.x+Math.sin(angle)*radius,d:a.d+Math.cos(angle)*radius,y:base.y+.35+rng()*1.1},i%2?0x857869:0x6d6257,2.3+rng(),4.4+rng()*1.2,.16,1.1,{opacity:.95})
      }
    }
    if(name==='impact' && b) this.impact(a,b.surface||'soil',b.direction,b.block)
    if(name==='object') burst(this,a,b)
    if(name==='enemy'||name==='ally'){
      // Wait for the firing pose before locating the muzzle.
      this.volleys.push(a)
    }
    if(name==='shot'||name==='pistol'){
      this.flashAngle=rng()*Math.PI*2
      const offset=.21*(1-a.aim)
      const at={
        x:a.x+1.2*Math.sin(a.yaw)+offset*Math.cos(a.yaw),
        d:a.d+1.2*Math.cos(a.yaw)-offset*Math.sin(a.yaw),
        y:a.y+1.2*Math.sin(a.pitch)-.09
      }
      const jet=new T.Vector3(Math.sin(a.yaw)*Math.cos(a.pitch),Math.sin(a.pitch),-Math.cos(a.yaw)*Math.cos(a.pitch))
      const scale=name==='shot'?1:.73
      const opacity=this.options.still?.08:.32-.15*a.aim
      puff(at,0xcac6ba,.36*scale,.54,.47,.61,{opacity,jet,speed:2.8})
      puff(at,0xb6b9ba,.21*scale,.32,.39,.95,{opacity,jet,speed:6.4})
      puff(at,0xd9d5c9,.13*scale,.95,.34,.42,{opacity:opacity*.8,jet,speed:.9})
      // Powder light on whatever is close. Brightest at night.
      if(!this.options.still && !this.options.reduced){
        this.burstLight.position.set(at.x,at.y,-at.d)
        this.burstLight.intensity=(name==='shot'?25:14)*(1+1.6*(this.art.night?.value??0))
      }
    }
  }
  mountainEffects(game){
    const {p,clock}=game
    if(clock>=this.nextPlume){
      this.nextPlume=clock+.16
      for(const plume of game.smoke){
        if(distance(p,plume)>76 || !plume.radius) continue
        const angle=this.fxRandom()*Math.PI*2
        for(const side of [-1,1]){
          const x=plume.x+side*Math.cos(angle)*plume.radius*.53
          const d=plume.d+side*Math.sin(angle)*plume.radius*.53
          const y=this.field.elevation(x,d)+.75+this.fxRandom()
          this.puff({x,d,y},side===1?0x787366:0x595551,plume.radius*1.29,2.45,.61,.67,{opacity:.63})
        }
      }
    }
  }
  // The cold and the wind of the place: the player's own breath, and dust.
  weather({p,clock}){
    if(this.options.still) return
    if(this.soil[0]>.05) this.gust(p,clock)
    if(clock<this.nextBreath || !(this.cold>.05)) return
    this.nextBreath=clock+(p.sprint>.5?1.1:3.1)
    const x=p.x+.44*Math.sin(p.yaw),d=p.d+.44*Math.cos(p.yaw)
    if(p.hp && !p.down && !(p.aim>.3)) this.puff({x,d,y:this.field.ground(p)+p.y-.19},0xe3ebeb,.31,.89,.1,.28,{ambient:true,opacity:.2*this.cold})
  }
  // Wind goes down a dry street in low sheets, with long pauses in between.
  gust(p,clock){
    const [loose,colour]=this.soil
    if(clock<this.nextGust) return
    this.nextGust=clock+.12+.2*this.fxRandom()
    const force=Math.sin(clock*.31)+.7*Math.sin(clock*.73+1.1)-.35
    if(force<=0) return
    const turn=p.yaw+1.9*(this.fxRandom()-.5),range=3.5+13*this.fxRandom(),vx=Math.sin(turn),vd=Math.cos(turn)
    if(this.field.ray(p.x,p.d,1.1,vx,vd,0,range)<range-.1) return
    const x=p.x+vx*range,d=p.d+vd*range
    this.puff({x,d,y:this.field.ground({x,d})+.2},colour,.5+.5*this.fxRandom(),1.6+1.2*this.fxRandom(),.05,.4,
      {ambient:true,opacity:.8*loose*Math.min(1,force),wide:3,jet:{x:1,y:0,z:.2},speed:2.4})
  }
  // Dry ground and loose snow smoke a little where a foot comes down.
  scuff(a,state,range,ground){
    const step=Math.floor(state.pace/Math.PI),{speed,run}=state.gait,[loose,colour]=this.soil
    if(step!==state.step && a.hp && range<16 && speed>.9 && loose>.05)
      this.puff({x:state.x,d:state.d,y:ground+.05},colour,.2+.16*run,.8+.5*run,.14+.1*run,.3,{ambient:true,opacity:loose*(.14+.24*run)})
    state.step=step
  }
  // How much a breath shows, from the month, the snow and the hour.
  chill(game){
    const facts=game.ops?.facts,part=game.index
    return Math.min(1,Math.max(chills[part]??.4,climate.snow)+(chills[part]?.3*this.art.night.value:0)+(facts?.dawn&&chills[part]?.2:0))
  }
  // Breath hangs at the mouth it came from, in the rhythm of that chest, and
  // comes in scraps while its owner is talking.
  breathe(a,state,obj,mouth,dt){
    const {motion,head}=obj.userData,cold=this.cold
    if(!motion || !head || !(cold>.05) || a.hidden || this.options.still) return
    const turn=motion.breathing/(Math.PI*2)%1,talking=mouth>.25,out=talking || turn>.27 && turn<.47+.12*cold
    state.breath=(state.breath??0)-dt
    if(!out || state.breath>0) return
    state.breath=talking?.21:.13
    const e=head.matrixWorld.elements,strong=talking?1.1:.75+.5*motion.effort
    this.puff({x:e[12]+e[8]*.13-e[4]*.012,d:-e[14]-e[10]*.13+e[6]*.012,y:e[13]+e[9]*.13+.035},0xe6edf0,.13+.07*cold,.75+.75*cold,.13,.09,
      {ambient:true,opacity:.34*cold*strong,jet:{x:e[8],y:e[9]-.25,z:e[10]},speed:.5+.5*motion.effort+(talking?.2:0)})
  }
  fx(dt,p){
    // Powder burns for a twentieth of a second. Any longer and it is a lamp.
    this.burstLight.intensity*=this.options.still?0:Math.exp(-dt*26)
    this.updateFragments(dt)
    const puff=this.puff
    for(const shooter of this.volleys){
      const rifle=this.actors.get(shooter)?.obj
      const tip=rifle?.visible && rifle.userData.tip
      if(!tip) continue
      const point=tip.getWorldPosition(new T.Vector3())
      const start={x:point.x,y:point.y,d:-point.z}
      // Follow the posed bore even during recoil. Gas vents a short distance
      // forward, then the same wind as the rest of the scene takes over.
      const jet=new T.Vector3(0,0,-1).transformDirection(tip.matrixWorld)
      const scale=.82+.34*this.fxRandom()
      puff(start,0xfff2d6,.42*scale,.083,0,0,{flash:true,opacity:1.55})
      puff(start,0xffb45a,.24*scale,.074,0,0,{flash:true,jet,speed:14,opacity:1.24})
      const opacity=this.options.still?.18:.46
      puff(start,0xc9c6bb,.44*scale,.82,.33,.81,{opacity,jet,speed:1.7})
      puff(start,0xb3b3af,.35,.54,.52,1.35,{opacity,jet,speed:5.6})
    }
    this.volleys.length=0
    const rain=this.art.wetness.value
    this.art.dust.material.opacity=.83*(1-.87*rain)
    this.smokeTime-=dt
    if(this.smokeTime<=0){
      this.smokeTime=this.options.quality===0?.58:.29
      for(const s of this.art.steam) puff(s,0xffefd5,s.size??.31,s.life??1.56,.35,.16,{ambient:true,opacity:s.opacity??.48})
      if(p) for(const chimney of this.art.chimneys){
        if(distance(p,chimney)<43) puff(chimney,0xb3ada2,1.6,4.2,.65,.79,{ambient:true,opacity:.54})
      }
      for(const f of this.art.fires){
        if(f.lit===false || f.embers || f.grow===0) continue
        if(p && distance(p,f)>=42) continue
        this.scatter({x:f.x,d:f.d,y:f.y+f.size*.7},4,1.5,true)
      }
    }
    this.air.update(dt,p,rain,this.art.evening.value||this.art.night.value>.4)
    const pose=this.fragmentPose
    let count=0
    for(const e of this.effects){
      if(this.options.reduced) break
      e.age+=dt
      e.rise-=dt*10
      const floor=this.field.ground(e)+.02
      if(e.y<floor && e.size>.134) this.stain(e,e.size*1.14,e.angle)
      if(e.age>=e.life || e.y<floor) continue
      e.x+=e.dx*dt
      e.d-=e.dz*dt
      e.y+=e.rise*dt
      const t=e.age/e.life
      // Keep a close hit from masking the entire recoil. The fine mist
      // disperses, while individual drops follow the arc to the ground.
      const size=e.mist?e.size*(.42+.43*t):e.size*(.56+.34*t)
      const lateral=e.dx*Math.cos(p.yaw)+e.dz*Math.sin(p.yaw)
      pose.position.set(e.x,e.y,-e.d)
      pose.scale.set(e.mist?size:size*.46,size,1)
      pose.quaternion.copy(this.camera.quaternion)
      pose.rotateZ(e.mist?e.rotation:-Math.atan2(lateral,e.rise))
      pose.updateMatrix()
      this.drops.setMatrixAt(count,pose.matrix)
      this.tint.setXYZW(count,e.color.r,e.color.g,e.color.b,e.mist?1-t:1-t*t)
      this.effects[count++]=e
    }
    this.effects.length=this.drops.count=count
    if(count){
      this.drops.instanceMatrix.needsUpdate=true
      this.tint.needsUpdate=true
    }
    count=0
    for(const mark of this.marks){
      // Use the final jacket position, including any turn away from cover.
      // Off-camera casualties may get their first pose several seconds later.
      if(mark.fallen){
        const entry=this.actors.get(mark.fallen)
        if(!entry?.obj.visible || entry.down<1) continue
        const wound=entry.obj.userData.woundPoint?.()
        if(wound){
          // It runs out from under one side of the body.
          const along=wound.x-entry.x,up=-wound.z-entry.d,length=Math.hypot(along,up)||1
          const side=(mark.fallen.seed&1?.2:-.2)/length
          mark.x=wound.x+up*side
          mark.d=-wound.z-along*side
        }
        mark.fallen=null
      }
      mark.age+=dt
      if(this.options.reduced || distance(p,mark)>45) continue
      const spread=1-Math.exp(-mark.age*(mark.pool?.15:3))
      const scale=mark.scale*(mark.pool?.16+.84*spread:.7+.3*spread)
      const dry=1-Math.exp(-mark.age*.06)
      pose.position.set(mark.x,this.field.ground(mark)+.036,-mark.d)
      pose.rotation.set(-Math.PI/2,0,mark.angle)
      pose.scale.set(scale,scale*mark.width,1)
      pose.updateMatrix()
      this.pools.setMatrixAt(count,pose.matrix)
      this.pools.setColorAt(count++,this.markColor.setRGB(dry,0,0))
    }
    this.pools.count=count
    if(count){
      const {density,encoded}=this.pools.material.uniforms
      density.value=this.scene.fog?.density??0
      encoded.value=this.options.quality?0:1
      this.pools.instanceMatrix.needsUpdate=true
      this.pools.instanceColor.needsUpdate=true
    }
  }
  makeModel(a,distant){
    const known=castAs[a.key??a.tag]
    const role=known?.role??a.role
    const look=known?.activity??(a.elder?'elder':a.activity??(a.side<0 && leads(a)?'leader':undefined))
    const damp=a.wet?drenched:this.dampness
    const obj=distant?distantActor(role,a.seed,look,this.tex.linen,this.tex.stain,damp):
      actor(role,a.seed,look,this.tex.linen,this.tex.stain,damp,this.preparing?this.castBuffers:null)
    if(a.small) obj.scale.multiplyScalar(.73)
    obj.userData.dress=a.activity
    obj.userData.leads=look==='leader'
    obj.userData.part=known?a.key??a.tag:a.role
    actorLight(obj,this.options,this.index)
    this.scene.add(obj)
    return obj
  }
  actorParts(a,distant){
    const reinforcement=a.seed>=this.firstReserve && !a.ambient && !a.activity && !distant && !castAs[a.key??a.tag]
    const reserve=reinforcement?this.reserves.get(a.role):null
    // A fast delivery can cancel an entire wave and shift the remaining
    // spawn numbers. Reuse a model of the same role in that case.
    const reserved=reserve?.get(a.seed) || reserve && [...reserve.values()].find(obj=>!obj.userData.leads===!(a.side<0 && leads(a)))
    if(reserved) reserve.delete(reserved.userData.seed)
    // One body each: a seed that two people share must not lend one of them the other's.
    const prepared=distant?null:this.preparedModels.get(a.seed),part=castAs[a.key??a.tag]?a.key??a.tag:a.role
    const free=prepared && !a.wet && prepared.userData.dress===a.activity && prepared.userData.part===part && ![...this.actors.values()].some(e=>e.obj===prepared || e.alternate===prepared)
    const obj=reserved || (free?prepared:this.makeModel(a,distant))
    // Ground contact is batched. This carries each body's resting place.
    const shade=new T.Object3D()
    let flag
    if(a.flag){
      flag=new T.Group()
      const stick=new T.Mesh(new T.CylinderGeometry(.012,.013,1.22,6),new T.MeshLambertMaterial({color:0x916542}))
      stick.position.y=.34
      const cloth=flagCloth(this.tex.flag,.79)
      cloth.position.set(.395,.67,0)
      flag.add(stick,cloth)
      obj.userData.flagHand.parent.add(flag)
    }
    return {obj,shade,flag}
  }
  addActor(a,distant){
    if(a.seed==null){
      a.seed=this.actors.size+7
      while(this.preparedModels.has(a.seed)) a.seed++
    }
    const {obj,shade,flag}=this.replayCast.get(a.seed) || this.actorParts(a,distant)
    const gait={index:this.index,speed:0,length:0,run:0,forward:1,across:0,dx:0,dz:0,turn:0,spin:0,bank:0}
    const entry={obj,shade,flag,distant,dress:worn(a),x:a.x,d:a.d,yaw:a.yaw,pace:obj.userData.strideProfile.phase,walk:a.walk||0,gait}
    this.actors.set(a,entry)
    if((!a.hp||a.wound)&&!a.marked){
      this.stain(a,1,undefined,!a.hp&&a.down>=1?a:null,!a.hp)
      // Nobody saw it happen, so it has long since spread.
      if(this.marks.length) this.marks.at(-1).age=60
      a.marked=true
    }
    return entry
  }
  drawOpening(game,time){
    this.preparing=false
    this.castBuffers.previous=null
    uploadCastTextures(this.renderer)
    if(this.warmBattle){
      // Three uploads each model's buffers on first draw. Include the
      // reserves and the route markings here so an entire wave doesn't
      // need its first upload on the handoff frame.
      if(game.front?.steps.some(step=>step.trail)) this.trail=relayTrail(this.scene,game.front.steps)
      const reserves=[...this.reserves.values()].flatMap(group=>[...group.values()])
      // The distant evacuee has no skirt shader. Submit a close-up rig
      // as well, before the column reaches the bridge.
      if(game.mountain){
        const woman=game.people.find(a=>a.role==='woman' && a.hp)
        const model=woman && this.preparedModels.get(woman.seed)
        if(model) reserves.push(model)
      }
      for(const obj of reserves) obj.visible=true
      try{
        this.render(game,time,0)
      }finally{
        for(const obj of reserves) obj.visible=false
      }
    }
    this.render(game,time,0)
    this.objects.seal()
  }
  // His own lantern, and otherwise the lamp nearest to him. Borrowed from the
  // people carrying one, so that the number of lights never changes.
  carryLight(game,dt){
    if(game.index===7) (this.camp??=new NightCamp(this.scene,this.art,this.field)).sync(game,dt,this.options.still)
    if(this.field.hollow) (this.hollow??=new HollowArt(this.scene,this.art,this.field,this.tex)).sync(game,dt,this.options.still,this.actors)
    const light=this.props?.lights.at(-1)
    if(!light) return
    const {p}=game,mine=this.motion?.holding==='lantern'?this.motion.lift??0:0
    light.distance=mine?12:8.5
    const beat=this.options.still?1:.94+.05*Math.sin(game.clock*8.7)+.03*Math.sin(game.clock*21)
    if(mine){
      const swing=this.options.still?0:.09*p.walk*Math.sin(p.pace-.7)
      const x=.3+swing,z=.5
      light.position.set(p.x+x*Math.cos(p.yaw)+z*Math.sin(p.yaw),this.field.ground(p)+p.y-.38-.25*(1-mine),-(p.d-x*Math.sin(p.yaw)+z*Math.cos(p.yaw)))
      light.intensity=15*mine*beat
    }else if(!light.intensity){
      const lamp=this.hollow?.nearest(p)??this.camp?.nearest(p)
      if(lamp?.range<=30){
        light.position.set(lamp.x,this.field.ground(lamp)+lamp.y,-lamp.d)
        light.intensity=11*lamp.power*beat
      }
    }
    if(this.field.hollow) this.moonBack(game,dt)
  }
  // What the snow gives back of the moon, for the face he is talking to or the
  // thing under his hands. It borrows whichever lamp has nothing to do.
  moonBack(game,dt){
    const {p}=game,{lights}=this.props,close=a=>a && !a.hidden && a.hp>0 && distance(a,p)<5 && this.field.visible(p,a,p.y,a.seated||a.duck?.7:1.4)
    for(const light of lights) if(light.userData.bounce){
      light.color.setHex(0xffa85c)
      light.distance=8.5
      light.userData.bounce=false
    }
    const work=game.action?.at,ahead=a=>Math.cos(bearing(p,a)-p.yaw)
    const face=close(game.speaker) && ahead(game.speaker)>.3?game.speaker:game.people.filter(a=>close(a) && distance(a,p)<3.2 && ahead(a)>.6).sort((a,b)=>distance(a,p)-distance(b,p))[0]
    const at=face??(work && distance(work,p)<4?work:null),dark=this.art.night.value*(1-this.art.dawn.value)
    const was=this.returned??={x:p.x,d:p.d,y:1.7,power:0},rate=dt?1-Math.exp(-dt*3.4):1
    if(at){
      // Between the two of them and a little to one side.
      const gap=distance(at,p),turn=bearing(p,at),near=Math.min(.85,gap*.55)
      const to={x:at.x-near*Math.sin(turn)+.5*Math.cos(turn),d:at.d-near*Math.cos(turn)-.5*Math.sin(turn),y:face?face.seated||face.duck>.4?1.35:1.8:1.35}
      const pull=was.power<.05?1:rate
      for(const key of ['x','d','y']) was[key]+=(to[key]-was[key])*pull
    }
    was.power+=(Number(!!at)*dark-was.power)*rate
    const light=lights.find(l=>!l.intensity)
    if(!light || was.power<.02) return
    light.position.set(was.x,this.field.ground(was)+was.y,-was.d)
    light.color.setHex(0xc9d6ff)
    light.distance=6
    light.intensity=.62*was.power
    light.userData.bounce=true
  }
  // Nothing grows on a floor, or where people walk from the door to the lane.
  swept(game,now){
    const {field}=this,{clearings}=this.art
    if(this.yard?.of!==field) this.yard=tended(field,clearings)
    clearings.look(game,now)
    return Object.assign(Object.create(game),{field:this.yard})
  }
  prepareCast(game){
    this.preparing=true
    recognise(game)
    this.carryLight(game,0)
    this.objects.sync(game.clock)
    if(game.ops && game.index<2) dress(game.ops)
    this.small.sync(game.clock)
    this.scarecrows.sync(game.people,this.field,game.clock,true)
    const ready=game.index===0 || game.crowd?.length?this.prepareStreet(game):this.prepareBattle(game)
    if(!ready && !this.shadersQueued && this.art.skyReady){
      this.shadersQueued=true
      this.compileWorld()
    }
    return ready
  }
  compileWorld(){
    // Queue the world shaders while the CPU builds the rest of the cast.
    // Match the linear offscreen pass used by lighting at medium/high.
    const renderer=this.renderer
    const target=this.options.quality?new T.WebGLRenderTarget(1,1):null
    if(target){
      this.scene.environment=this.hud.environment=reflectionMap(this.art)
      renderer.setRenderTarget(target)
    }
    // Districts repeat the same material across thousands of tiles.
    // Pass a read-only list of representatives without reparenting them.
    const sample=new T.Group(), seen=new Set()
    this.scene.traverse(node=>{
      if(!node.material || seen.has(node.material)) return
      seen.add(node.material)
      if(node.material.isMeshStandardMaterial) sample.children.unshift(node)
      else sample.children.push(node)
    })
    try{
      renderer.compile(sample,this.camera,this.scene)
    }finally{
      if(target){
        renderer.setRenderTarget(null)
        target.dispose()
      }
    }
  }
  prepareModel(a){
    // Defer flags, gait and wound effects until the actor becomes visible.
    const obj=this.makeModel(a,false)
    obj.visible=false
    this.preparedModels.set(a.seed,obj)
  }
  prepareBattle(game){
    if(!this.castQueue){
      // Build the remaining waves under the loading card. Keep the actual
      // fighters, their tactics and spawn points on the simulation clock.
      this.castQueue=[]
      this.warmBattle=!!game.front || game.index>=4 || game.index===2
      this.firstReserve=game.people.length+7
      // The pass has its own reinforcement schedule, independent of legacy waves.
      if(game.mountain && !game.phase.calm) this.castQueue.push(...Array(18).fill('enemy'))
      if(game.ops) this.castQueue.push(...Array(game.ops.plan.reserves??4).fill('enemy'))
      const upcoming=game.mountain?[]:game.chapter.steps.slice(game.stage)
      for(const [i,step] of upcoming.entries()){
        if(game.front && i && !game.front.barricades){
          // Evacuees need their escape activity when constructed.
          if(game.family.length) this.castQueue.push(null,null)
          else this.castQueue.push(game.contact.role)
          if(step.flank) this.castQueue.push('man')
        }
        const waves=i?step.waves:game.wave
        for(const size of waves||[]){
          for(let n=0;n<size;n++) this.castQueue.push('enemy')
        }
        if(game.front?.action && game.front.prop==='flag') this.castQueue.push('ally','ally')
      }
    }
    const until=performance.now()+28
    // Spread the opening squad across loading frames too. The evacuee
    // without a story tag still follows the normal distance selection.
    if(game.front || game.mountain || game.ops){
      for(const a of game.people){
        if((!a.side && !a.story) || !a.hp || this.preparedModels.has(a.seed) || this.replayCast.has(a.seed)) continue
        this.prepareModel(a)
        if(performance.now()>=until) return false
      }
    }
    while(this.castQueue.length){
      const seed=this.firstReserve+this.castQueue.length-1
      const role=this.castQueue.pop()
      if(!role) continue
      const obj=this.makeModel({role,seed,side:role==='enemy'?-1:1},false)
      obj.visible=false
      obj.userData.seed=seed
      if(!this.reserves.has(role)) this.reserves.set(role,new Map())
      this.reserves.get(role).set(seed,obj)
      if(performance.now()>=until) return false
    }
    return true
  }
  prepareStreet(game){
    // Each row crosses the detail boundary together. Make both versions
    // during the chapter card, in short batches so Pause remains responsive.
    const until=performance.now()+28
    for(const a of game.people){
      if(this.actors.has(a)) continue
      const alternate=game.crowd.includes(a) || (game.index===1 && a.role==='enemy')
      const entry=this.addActor(a,alternate)
      entry.obj.visible=entry.shade.visible=false
      if(alternate){
        entry.alternate=this.makeModel(a,false)
        entry.alternate.visible=false
      }
      if(performance.now()>=until) return false
    }
    // The market and procession share the street. Prepare residents who
    // will enter close-up range on the route, even beyond the current view.
    const street=game.field.districts?.get(districtKey(0,0))
    for(const a of street?.residents||[]){
      if(this.preparedModels.has(a.seed)) continue
      this.prepareModel(a)
      if(performance.now()>=until) return false
    }
    if(game.index===0){
      this.warmBattle=true
      return true
    }
    // Submit one offscreen sample of each effect in the first world pass.
    // This uses the actual scene lights, render target and colour space.
    if(!this.marchPrepared){
      this.marchPrepared=true
      // The market first comes into view a few seconds into the march.
      for(const map of [this.tex.slate,this.tex.fish,this.tex.fish.userData.relief]){
        if(map.image) this.renderer.initTexture(map)
      }
      this.puff(game.p,0xffffff,1,1,0,0,{opacity:0})
      // Empty instanced batches already compile during the first world draw.
    }
    return true
  }
  removeActor(a,{obj}){
    // Prepared residents can cross the detail and simulation boundaries
    // repeatedly. Their geometry belongs to the scene, like the marchers'.
    if(obj===this.preparedModels.get(a.seed)) obj.visible=false
    else{
      this.scene.remove(obj)
      dispose(obj)
    }
    this.actors.delete(a)
  }
  people(game,t,dt){
    const {p}=game
    recognise(game)
    this.cold=this.chill(game)
    const [loose,colour]=climate.snow>.2?powder:dry[game.index]??[0,0]
    this.soil=[loose*(1-this.art.wetness.value),colour]
    this.weather(game)
    const beat=campBeat(game)
    this.clasp=null
    this.companion=null
    const touch=game.company?.touch
    const fighting=game.fighting
    const forwardX=Math.sin(p.yaw),forwardD=Math.cos(p.yaw)
    const halfFov=Math.atan(Math.tan(this.camera.fov*Math.PI/360)*this.camera.aspect)
    const cone=Math.cos(halfFov+.12)
    const detailRadius=this.index===1?(this.options.ultra?10:[4,4.5,7][this.options.quality]):
      this.options.ultra?27:[6,10,19][this.options.quality]
    // Include the first row on the initial draw so that all the clothing
    // shadow shaders compile while the chapter card is still on screen.
    const shadowRadius=this.index===1?(this.options.ultra?7:[0,3.5,5][this.options.quality]):this.options.ultra?23:this.options.quality===2?14:7
    const treating=game.treating
    const applied=treating?T.MathUtils.smoothstep(game.aidProgress,.70,.76):0
    for(const [a,entry] of this.actors){
      if(!a.ambient||game.locals.includes(a)) continue
      this.removeActor(a,entry)
    }
    advanceHaul(this,game,dt)
    const present=[...game.people,...game.locals]
    shelter(present)
    for(const a of woundedFirst(present)){
      if(a.dummy) continue
      const x=a.x-p.x,d=a.d-p.d
      const range=Math.hypot(x,d)
      // Include both banks during loading. The first turn at a bridge
      // checkpoint can bring a whole column into view at once.
      const inView=(game.mountain && this.warmBattle) || range<Math.max(3,shadowRadius) || x*forwardX+d*forwardD>range*cone-2
      // Stay inside the closest separation allowed by spaceActors, including
      // shoulder-supported fighters passing the player on the mountain road.
      const visible=inView && range<(game.mountain?90:45)&&!a.hidden&&(range>=.59||!a.hp||a.side<0||involved(a)||a===game.tags.lee&&game.farewellSide)
      // Somebody who has put on another man's jacket is drawn afresh.
      if(this.actors.has(a) && this.actors.get(a).dress!==worn(a)) this.removeActor(a,this.actors.get(a))
      const entry=this.actors.get(a)
      if(!visible){
        a.headOffset=null
        if(entry) entry.obj.visible=entry.shade.visible=false
        continue
      }
      const conversing=game.exchange && (a===game.exchange.a || a===game.exchange.b)
      // Preserve the full rescue and fall poses. Both rifle rigs have a
      // muzzle socket so distant patrols can fire along the same sightline.
      const police=game.index===1 && a.role==='enemy'
      const simplify=involved(a) || a.bare ? false : game.mountain || police ? a.hp && !a.down && !a.wound && !a.support && !a.seated :
        !a.side && a.role!=='enemy' && !a.small && !a.story && !a.down && !a.stumble
      // Stagger the procession by person so a row does not switch rigs
      // and upload all its detailed faces on the same frame.
      const radius=game.mountain?detailRadius+6+8*p.aim:
        a.march?detailRadius+(a.seed*7%11)*.12:detailRadius
      // Across a street, a small machine draws everybody who is simply standing
      // or walking there in the plain way, whoever he is.
      const thrifty=!simplify && this.options.quality<2 && !involved(a) && a.hp && !a.down && !a.wound && !a.support && !a.seated && !a.small && !a.stumble
      const distant=(!!simplify||thrifty) && !conversing && a!==game.speaker && a!==touch?.person &&
        range>(thrifty?14:radius)+(entry&&!entry.distant?2:0)
      if((game.mountain||thrifty) && entry && !entry.alternate && entry.distant!==distant){
        entry.alternate=this.actorParts(a,distant).obj
      }
      if(entry?.alternate && entry.distant!==distant){
        const previous=entry.obj
        previous.visible=false
        entry.obj=entry.alternate
        entry.alternate=previous
        entry.distant=distant
        entry.cast=undefined
        if(entry.flag) entry.obj.userData.flagHand.parent.add(entry.flag)
      }else if(entry && entry.distant!==distant){
        this.removeActor(a,entry)
      }
      const state=this.actors.get(a)||this.addActor(a,distant)
      if(entry && entry!==state){
        state.gait=entry.gait
        state.pace=entry.pace
        state.walk=entry.walk
        state.yaw=entry.yaw
        state.x=entry.x
        state.d=entry.d
      }
      const {obj,shade,flag}=state
      obj.visible=true
      shade.visible=this.options.quality>1 || range<16
      const cast=this.options.quality>0 && (range<shadowRadius || this.warmBattle)
      if(state.cast!==cast){
        obj.traverse(node=>{node.castShadow=cast})
        state.cast=cast
      }
      if(obj.userData.far){
        const near=this.options.quality>1?1.6:1
        obj.userData.level(range<9*near?0:range<18*near?1:range<34*near?2:3)
      }else obj.userData.level?.(Number(range>3.6))
      // Whoever sat down or took something up while nobody was looking has long
      // been at it.
      const fresh=Math.abs(game.clock-(state.seenAt??-9))>.3
      state.seenAt=game.clock
      if(fresh){
        state.yaw=a.dragging?bearing(a,a.dragging):a.yaw
        state.walk=a.walk||0
        state.gait.spin=0
      }
      const act=distant&&!obj.userData.far?null:advanceAct(state,a,fresh?0:dt)
      const seated=Math.max(Number(!!a.seated),act?seatOf(state):0)
      const {gait}=state
      gait.sit??=seated
      if(dt>.18 || fresh) gait.sit=seated,gait.sinking=0
      else{
        // Gather speed, then settle. Someone walking off gets up sooner.
        const pull=a.walk?12:a.seated?6.2:7
        const gap=gait.sit-seated,ease=Math.exp(-pull*dt)
        const push=((gait.sinking??0)+pull*gap)*dt
        gait.sit=clamp(seated+(gap+push)*ease,0,1)
        gait.sinking=((gait.sinking??0)-pull*push)*ease
        if(Math.abs(gait.sit-seated)<.002) gait.sit=seated,gait.sinking=0
      }
      askance(game,a,state,dt)
      advanceStride(state,a,dt)
      // `lift` puts somebody in a hole in the ground, or helps him out of it.
      const ground=this.field.ground(state)+(a.lift||0)
      obj.position.set(state.x,ground,-state.d)
      obj.rotation.y=Math.PI-state.yaw
      haulShift(this,game,a,obj.position)
      const talking=a===game.speaker || (game.chanting && a.wave)
      const acting=beat && (a===game.tags.mentor || a===game.tags.lee) && a.hp && !a.down
        ? campActing(game,a,beat) : null
      const speaker=game.playerTalking?p:game.speaker
      const canLookAt=person=>person && person!==a && Math.cos(bearing(a,person)-state.yaw)>.14 &&
        canSee(game,a,person)
      const listening=!a.ambient && !talking && !a.side && speaker &&
        distance(a,speaker)<4.8 && canLookAt(speaker)
      const partner=canLookAt(a.partner)?a.partner:listening?speaker:null
      const waiting=(a===game.contact || a===game.flank) && !game.signaled && game.front.prop!=='aid'
      const gaze=a.gaze && distance(a,a.gaze)<8 && canLookAt(a.gaze)?a.gaze:null
      const addressing=range<7 && (waiting && a.attention==='signal' || talking && !a.wave) && canLookAt(p)
      const focus=acting ? acting.focus && distance(a,acting.focus)<7 && canSee(game,a,acting.focus) && acting.focus :
        partner || (addressing?p:gaze)
      const looking=focus && a.hp && (!a.side||!game.fighting) && (!a.seated || game.ops && (talking || gaze))
      const scan=a.hp&&!a.working&&!a.aim&&!a.fire&&!a.partner&&!a.alarmed?a.scan||0:0
      const delta=looking?state.yaw-bearing(a,focus):scan-state.gait.bank*2.5
      const arc=acting?.focus?1.04:.72
      const lookYaw=acting?.listening?-.99:clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-arc,arc)
      const supper=game.complete && game.objective?.event==='rest' && (a===game.tags.lee||a===game.tags.mentor) && !a.dest
      const eating=!!(supper||a.eating)
      const eyeLevel=(['sister','child'].includes(a.role)?1.13:1.54)-(eating?seatedDrop(a):0)
      const tracking=a.hp && (a.target===p || a.pursuing && a.seesPlayer || a.fire && a.shotTarget?.part)
      let lookPitch=0
      let eyeTarget=looking && focus===p && !a.side && !a.down ? this.camera.position : null
      if(eyeTarget && game.lesson?.finale && a===game.tags.child){
        // Follow the chalk across the board instead of holding eye contact.
        const across=game.lesson.count<3?-.09:.09
        eyeTarget=this.chalkTarget.set(across,-.15,-.49).applyQuaternion(this.camera.quaternion).add(eyeTarget)
      }
      if(tracking){
        lookPitch=clamp(Math.atan2(eyeLevel-p.y-this.field.rise(a,p),range),-.36,.46)
      }else if(looking){
        const targetHeight=focus===p?(eyeTarget??this.camera.position).y:
          this.field.ground(focus)+(['sister','child'].includes(focus.role)?1.13:1.54)-(eating?seatedDrop(focus):0)
        lookPitch=clamp(Math.atan2(ground+eyeLevel-targetHeight,distance(a,focus)),-.31,.31)
      }
      const grieving=a.activity==='mourn'||acts[state.act?.name]?.sorrow||(a===game.tags.bereaved && a.seated) || (game.index===3 && a===game.tags.shop) ||
        (a===game.tags.mentor && game.farewellSide && game.coveredAt!=null)
      const frightened=a.alarmed||(a.activity==='escape' && (!!a.dest||game.fighting&&!a.seated)) ||
        (game.index===0 && game.pursuit>0 && a.role!=='enemy' && !a.ambient && range<21) ||
        (game.index===2 && a===game.tags.cell3) ||
        (game.index===1 && game.panic!==undefined && !a.side && a.role!=='enemy') ||
        (game.index===6 && a===game.tags.bereaved && !a.seated) ||
        a.afraid
      const smiling=(game.index===0 && (a===game.tags.sister || a===game.tags.mother)) ||
        (game.index===4 && a===game.tags.lee && supper) || a.glad
      const ease=1-Math.exp(-dt*5)
      const fear=frightened?1:Math.max(a.duck||0,(a.side && a.mind?.pressure || 0)*.65)
      a.fear=(a.fear||0)*(1-ease)+(a.hp?fear*ease:0)
      a.grief=(a.grief||0)*(1-ease)+(grieving?ease:0)
      const warmth=acting?.smile??(smiling&&!game.fighting?.8:0)
      state.smile=T.MathUtils.lerp(state.smile??warmth,warmth,ease)
      const mood=state.smile*(1-a.fear)-a.grief-.65*a.fear
      // The face follows what is being said, a listener's a little later.
      const said=game.queue?.[0],near=speaker && speaker!==a && !a.pursuing && distance(a,speaker)<8 && (listening || focus===speaker || a.side===1)
      const felt=!a.hp?calm:a.says?feelingOf(a.says):talking && a===game.speaker?feelingOf(said):near?heard(feelingOf(said)):
        a.side && game.fighting?strained:a.alarmed||a.afraid?scared:calm
      const tone=state.tone??={...felt},moved=1-Math.exp(-dt*(talking?5:1.7))
      for(const key of feelings) tone[key]+=(felt[key]-tone[key])*moved
      const sinceSignal=game.clock-a.signalAt
      const rally=a.flag && a.signalAt!=null
      const call=waiting && (a.attention==='signal'||game.signalTime>0)
      const gesture=call || sinceSignal<.85 || game.company?.beckon?.person===a || rally && Math.sin(t*1.8+a.seed)>.38
      state.call=(state.call||0)*(1-ease)+Number(!!gesture)*ease
      state.aim=T.MathUtils.lerp(state.aim??a.aim??0,a.aim??0,1-Math.exp(-dt*(a.fire?28:11)))
      const sight=tracking && (a.fire && a.shotTarget || game.field.exposedPlayer(a,p,rifleHeight))
      const mark=sight || a.target
      const elevation=mark?(sight?.y??1.23-chestDrop(mark))+this.field.rise(a,mark)-rifleHeight:0
      const pitch=mark?clamp(Math.atan2(elevation,distance(a,mark)),-.55,.46):0
      const discharge=a.fire>0 && a.shotPitch!=null
      state.riflePitch=discharge?clamp(a.shotPitch,-.62,.55):
        T.MathUtils.lerp(state.riflePitch??pitch,pitch,1-Math.exp(-dt*15))
      const deltaYaw=discharge?state.yaw-a.shotYaw:0
      const rifleYaw=clamp(Math.atan2(Math.sin(deltaYaw),Math.cos(deltaYaw)),-.32,.32)*T.MathUtils.smoothstep(a.fire,0,.55)
      const sinceShot=game.clock-(a.shotAt??-10)
      // Once the road clears, settle the rifle before showing the hand.
      // Finish a movement already underway without starting a fresh clip
      // or replaying the action if the player skips this line.
      if(acting && beat==='hands' && a.shotAt!=null && state.lastShot!==a.shotAt){
        state.lastShot=a.shotAt
        state.lowerAt=game.clock
      }
      const lowering=state.lastShot!=null && state.lastShot===a.shotAt
      const handling=a.hp && a.side && a.mind && sinceShot>.15 &&
        (!lowering || state.lowerAt-a.shotAt>.15)
      const loading=handling && a.mind.reloadUntil>a.shotAt
      let action=0
      if(handling){
        const duration=loading?a.mind.reloadUntil-a.shotAt-.15:.67*a.mind.tempo
        action=clamp((sinceShot-.15)/duration,0,1)
        if(lowering) action=T.MathUtils.lerp(action,1,T.MathUtils.smoothstep(game.clock-state.lowerAt,0,.2))
      }
      const assist=a===game.tags.elder && game.refuge ? game.clock-game.offeredAt : 0
      const accept=assist>0 && assist<1.7 ? Math.sin(Math.PI*assist/1.7) : 0
      // Meet halfway between the two rigs. Keep the reach in front of
      // the injured man even if the player looks away during the offer.
      let offer
      if(accept>0){
        offer=state.offer??=new T.Vector3()
        this.camera.localToWorld(offer.set(.008,-.17,-clamp(range*.46,.32,.63)))
      }
      const grasp=distant?null:direction(this,game,state,a,dt)
      bayonet(state,a.hp?a.rush:null,game.clock,fresh?1:1-Math.exp(-dt*13))
      const hauled=this.haul?.person===a && this.haul.weight>0
      if(hauled) haulWrist(this,game,this.haul.target)
      const contact=hauled?{side:-1,weight:T.MathUtils.smoothstep(this.haul.weight,.1,.9),target:this.haul.target}:
        touch?.person===a ? this.touchPoint(game,state,a,touch,ground) : null
      const bandage=a.bandaged?1:a===treating?applied:Math.min(1,(a.tying||0)/tyingTime)
      // Ease a visible fall, but show an already fallen body immediately
      // when entering the scene or turning back toward it.
      const falling=!a.hp && state.down!=null && t-state.watched<.3
      const lying=Math.max(a.down||0,act?lieOf(state):0)
      state.down=falling?Math.min(a.down,state.down+dt*(a.impact?1.45:1.05)):
        // Being lifted, or laid down again, takes the others a moment. Whoever is asleep stays down.
        involved(a) && a.hp && state.down!=null && dt?state.down+clamp(lying-state.down,-dt*1.9,dt*1.9):lying
      state.watched=t
      let farewell
      const coated=a===game.tags.lee && a.down>.5 && (game.farewellSide||game.laidSide)
      if(coated){
        farewell=state.farewell??={}
        farewell.side=coated
        farewell.age=game.coveredAt==null?game.laidSide?99:null:game.clock-game.coveredAt+(this.options.still?99:0)
        farewell.ground??=(x,z)=>{
          const s=Math.sin(obj.rotation.y),c=Math.cos(obj.rotation.y)
          return this.field.ground({x:obj.position.x+x*c+z*s,d:-(obj.position.z-x*s+z*c)})-obj.position.y
        }
      }
      if(farewell && a.hp) eyeTarget=this.camera.position
      // With his weight on two others his feet only brush the ground.
      obj.userData.bareheaded?.(!!a.bare)
      obj.userData.pose({time:t,walk:state.walk*(grasp?.between?1-.5*grasp.carried:1),pace:state.pace,gait:state.gait,aim:state.aim,fire:a.fire,down:state.down,
        reload:loading?action:0,cycleBolt:loading?0:action,
        riflePitch:state.riflePitch,rifleYaw,duck:a.duck||0,bandage,charge:state.charge,thrust:state.thrust,
        escort:a.support===1?a.supportWeight:grasp?.escort??0,carried:a.support===-1?a.supportWeight:grasp?.carried??0,
        supportSide:a.support||grasp?.supportSide,between:grasp?.between,propped:hauled?this.haul.weight:0,act:grasp?.act,
        casualty:a===game.tags.casualty || a===game.contact && game.front.prop==='aid' ||
          game.mountain && a===game.tags.lee && !game.parting,
        wound:this.options.reduced?0:(a.wound??0)*(a.impact?1:1-bandage),impact:a.impact,field:game.field,wave:rally?state.call:a.wave,
        call:rally?0:state.call,waiting,resting:a.attention==='rest',alert:a.attention==='alert',
        seated,
        alive:!!a.hp,mouth:talking?game.mouth:a.chatter||0,
        speechPose:talking?game.speechPose:null,
        eyeTarget,
        acting,lookYaw,lookPitch,listening:acting?!talking:!!partner&&!a.chatter&&(!a.ambient||partner===a.neighbor),speaking:talking||!!a.chatter,
        mood,fear:a.fear,grief:a.grief,working:a.working&&!eating,eating,
        carryingFlag:!!flag && game.panic===undefined && a.hp>0,
        knock:a===game.tags.cell3&&!game.hold?game.knockMotion:0,
        accept,offeredHand:offer,touching:contact,unarmed:!!a.unarmed||!!farewell,
        farewell,
        serving:a===game.tags.mother && !game.ops?.facts.ate,flinch:clamp((a.stun||0)/.26,0,1),
        tone,cold:this.cold})
      if(hauled){
        // Jun-seo's own left hand closes on the wrist that is really there.
        const palm=obj.userData.palm(-1,-.26,new T.Vector3())
        this.companion={side:-1,weight:this.haul.weight,palm:this.camera.worldToLocal(palm)}
      }else if(contact && obj.userData.palm){
        const palm=obj.userData.palm(contact.side,touch.side<0 && game.panic===undefined?-.2:-.29,new T.Vector3())
        this.companion={side:touch.side,weight:touch.weight,palm:this.camera.worldToLocal(palm)}
      }
      if(state.props || state.act?.name || a.load){
        const list=grasp?.act && obj.userData.props||[]
        handProps(state,obj,a.load?[...list,...backLoad(a.load)]:list,state.act?.weight??0,game.clock)
      }
      if(offer && obj.userData.receivingHand){
        obj.userData.receivingHand.localToWorld(offer.set(0,-.31,0))
        this.clasp=this.camera.worldToLocal(offer)
      }
      this.scuff(a,state,range,ground)
      if(a.hp && range<13) this.breathe(a,state,obj,talking?game.mouth:a.chatter||0,dt)
      if(a.hp && obj.userData.head && (a.side || fighting)){
        // Keep the last visible pose relative to the fighter so the next
        // simulation steps can move the hit volume with him.
        const center=state.headCenter??=new T.Vector3()
        obj.userData.head.localToWorld(center.set(0,.132,.012))
        const offset=a.headOffset??={}
        offset.x=center.x-state.x
        offset.d=-center.z-state.d
        offset.y=center.y-ground
      }else a.headOffset=null
      if(flag){
        // Anchor to the palm but let the pole tilt independently of the wrist.
        const hand=obj.userData.flagHand
        flag.position.set(0,distant?-.56:-.31,0).applyQuaternion(hand.quaternion).add(hand.position)
        flag.rotation.z=.06+Math.sin(t*3+a.seed)*.15
        flag.visible=a.hp>0 && game.panic===undefined
        if(flag.visible) flag.children[1].userData.flutter(t+a.seed*.21,state.walk)
      }
      if(state.settled) continue
      shade.position.set(state.x,.04+ground,-state.d)
      if(!a.hp && a.impact && obj.userData.woundPoint){
        const wound=obj.userData.woundPoint()
        const weight=T.MathUtils.smoothstep(state.down,.26,.95)
        shade.position.x+=(wound.x-state.x)*.76*weight
        shade.position.z+=(wound.z+state.d)*.76*weight
        shade.rotation.z=Math.atan2(state.d+wound.z,state.x-wound.x)
        shade.scale.set(1+weight*.99,1-weight*.14,1)
        state.settled=state.down===1
      }
    }
    this.ground.update(this.actors,this.art.sun,this.options.quality,dt,this.field.elevation)
    roped(this,game)
  }
  firstPersonMotion(game){
    const {p,vault}=game
    const still=this.options.still
    if(this.motion?.player!==p){
      this.motion={player:p,clock:game.clock,slide:0,walk:p.walk,tuck:0,reload:0,
        wall:0,redraw:0,turn:0,pitch:0}
    }
    const pose=this.motion
    const dt=Math.max(0,game.clock-pose.clock)
    pose.clock=game.clock
    // The hands catch up to changes of velocity, including a strafe reversal.
    // Filter in world space so rotating the camera alone can't kick the stock.
    const direction=game.lastDirection??p.yaw
    const vx=p.speed*Math.sin(direction),vd=p.speed*Math.cos(direction)
    if(still || vault || p.slide || dt>.18 || pose.vx===undefined){
      pose.vx=vx
      pose.vd=vd
      pose.lateral=pose.surge=0
    }else if(dt){
      const follow=1-Math.exp(-dt*10)
      pose.vx+=(vx-pose.vx)*follow
      pose.vd+=(vd-pose.vd)*follow
      const x=pose.vx-vx,d=pose.vd-vd
      const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
      const settle=1-Math.exp(-dt*24)
      pose.lateral+=(clamp((x*c-d*s)*.24,-1,1)-pose.lateral)*settle
      pose.surge+=(clamp((x*s+d*c)*.24,-1,1)-pose.surge)*settle
    }
    // Smooth only the weight in the hands. The player's view responds
    // directly, even when reversing a turn or snapping to the sights.
    const rifle=game.kind==='long'
    const follow=1-Math.exp(-dt*(rifle?27:38))
    pose.turn=still?0:T.MathUtils.lerp(pose.turn,p.turnLag,follow)
    pose.pitch=still?0:T.MathUtils.lerp(pose.pitch,p.pitchLag,follow)
    // Probe along the bore at shoulder level. A corner close to the
    // barrel draws the stock back before the camera reaches the wall.
    let wall=0
    if((rifle || game.kind==='short') && !vault && !still){
      const reach=rifle?1.22:.83
      const c=Math.cos(p.pitch)
      const range=game.field.ray(p.x,p.d,p.y-.16,Math.sin(p.yaw)*c,Math.cos(p.yaw)*c,
        Math.sin(p.pitch),reach)
      wall=1-T.MathUtils.smoothstep(range,.38,reach)
    }
    pose.wall=still?0:T.MathUtils.lerp(pose.wall,wall,1-Math.exp(-dt*16))
    // Slide is a countdown that can end early against scenery. Bank with
    // the lowering stance and recover on the same clock as movement.
    pose.slide=still?0:T.MathUtils.lerp(pose.slide,p.slide*p.crouch,1-Math.exp(-dt*18))
    // Landing jumps to one on contact. Compress after impact, then settle.
    pose.landing=still?0:3*p.landing*(1-p.landing)
    // A switch cancels the reload immediately. Lower the interrupted pose
    // until the weapon changes below frame, keeping the hand on the action.
    if(game.swap<.5) pose.reload=game.reloadPose
    // Put away with the elbow, draw up and forward. The weapon changes
    // only after it has cleared the bottom of the view.
    pose.swap=T.MathUtils.smoothstep(Math.min(game.swap,1-game.swap),0,.47)

    if(vault && !still){
      // The simulation releases cover and clears the stride on takeoff.
      // Carry their last visible values into the arc instead of standing
      // up and shouldering the weapon for a single frame.
      if(pose.vault!==vault){
        pose.vault=vault
        pose.startWalk=pose.walk
        pose.startTuck=pose.tuck
        // Keep the palm on the obstacle as the eye passes above it. Probe
        // once at takeoff, a hand's breadth left of the crossing line.
        const {from,to}=vault
        const dir=bearing(from,to)
        const x=(from.x+to.x)*.5-.18*Math.cos(dir)
        const d=(from.d+to.d)*.5+.18*Math.sin(dir)
        const top=2-game.field.ray(x,d,2,0,0,-1,2)
        pose.grip=new T.Vector3(x,top+.055,-d)
        pose.palm=new T.Vector3()
      }
      const phase=vault.time/vault.duration
      const rise=T.MathUtils.smoothstep(phase,0,.5)
      const fall=T.MathUtils.smoothstep(phase,.5,1)
      pose.walk=pose.startWalk*(1-rise)
      // Sprint already carries the muzzle low.
      pose.tuck=T.MathUtils.lerp(pose.startTuck,1.12-.74*p.sprint,rise)*(1-fall)
    }else{
      pose.walk=still?0:p.walk
      const inCamp=game.chapter?.steps[0]?.event==='join'
      const atEase=(game.mountain?game.atEase:inCamp && game.stage<2) && !p.fire && !game.reload
      pose.rest=T.MathUtils.lerp(pose.rest??Number(atEase),Number(atEase),1-Math.exp(-dt*9))
      pose.tuck=Math.max(p.cover,pose.wall,pose.rest*.8)*(1-p.aim)
      pose.haul=this.haul?T.MathUtils.smoothstep(this.haul.weight,0,1):0
      // Down without hurry, and up again at once.
      const down=lowered(game)
      game.lowered=still?down:T.MathUtils.lerp(game.lowered??0,down,1-Math.exp(-dt*(down<(game.lowered??0)?11:4.2)))
      pose.lower=game.lowered*(1-p.aim)
      if(game.signalTime && game.canWhistle) pose.tuck+=Math.sin(Math.PI*game.signalTime)
      pose.vault=null
    }
    return pose
  }
  held(game,t){
    const {p}=game
    const event=game.objective?.event
    const meal=game.complete && (event==='rest')
    let kind=game.kind
    this.knuckles=null
    const wanted=game.held && (game.held.kind??game.held)
    if(wanted) kind=wanted==='nothing'?null:holdOf(wanted)?game.kind:wanted
    else if(game.signalTime && !game.canWhistle) kind=game.front.prop
    else if(game.helpTime) kind=game.action?.hands==='none'?game.kind:game.action?.hands??(game.bonus?.bell?'answer':'aid')
    else if(game.clock-(game.ops?.knuckle??-9)<1.2) kind='answer'
    else if(game.ops?.hands && !kind) kind=game.ops.hands
    else if(meal) kind='meal'
    else if(game.statementAt!=null) kind='statement'
    else if(event==='goodbye' && game.complete && game.coveredAt!=null && !this.options.still) kind='cover'
    else if(game.refuge && game.clock-game.offeredAt<1.7) kind='assist'
    else if(game.treating) kind='aid'
    else if(game.hold) kind=event
    else if(game.marching) kind='flag'
    else if(game.lesson) kind='slate'
    // A story prop takes both hands. The rifle comes back once it is put away.
    const pose=this.motion
    if(holdOf(wanted) || pose.lift){
      const dt=clamp(t-(pose.holdTime??t),0,.05)
      const same=wanted && (!pose.lift || pose.holding===wanted)
      if(same) Object.assign(pose,{holding:wanted,spec:game.held})
      pose.lift=clamp((pose.lift??0)+(same?dt/.42:-dt/.26),0,1)
      if(pose.lift && holdOf(pose.holding)) kind='hold:'+pose.holding
    }
    pose.holdTime=t
    if(kind==='long' || kind==='short'){
      if(pose.lastHeld!==kind && !game.swap) pose.redraw=game.clock
    }
    pose.lastHeld=kind
    if(game.manning) kind='spade'
    else if(game.arm || game.clock-(p.threwAt??-9)<.36) kind='grenade'
    if(kind) this.drawHands(kind,game,t)
    if(this.companion) this.drawHands('company',game,t)
  }
  // Meet between the two bodies. Lead with the arm nearest to the player
  // and keep using it until that arm would have to cross the chest.
  touchPoint(game,state,a,touch,ground){
    const {p}=game
    const gap=distance(a,p),turn=bearing(a,p)-state.yaw
    const across=-Math.sin(turn)
    if(!state.contact || Math.abs(across)>.35) state.contactSide=across<0?-1:1
    const contact=state.contact??={target:new T.Vector3()}
    contact.side=state.contactSide
    contact.weight=T.MathUtils.smoothstep(touch.weight,0,1)
    const along=gap?Math.min(.72,gap*.56)/gap:0
    const small=['sister','child'].includes(a.role)
    if(a.down>.3){
      // Reach for her hand above her own shoulder, wherever she fell.
      const body=chest(a),near=Math.min(1,.4/(distance(body,p)||1))
      contact.target.set(body.x+(p.x-body.x)*near,ground+.42+.7*(1-a.down),-(body.d+(p.d-body.d)*near))
      return contact
    }
    // Reach down to somebody crouching, never across his eyes.
    const height=Math.min(small?1.14:1.22,p.y-(p.jump||0)-.35)
    contact.target.set(p.x+(a.x-p.x)*along,ground+height+(p.jump||0),-(p.d+(a.d-p.d)*along))
    return contact
  }
  drawHands(kind,game,t,lesson=game.lesson){
    const {p}=game
    const pose=this.motion
    this.hardship.value=this.index
    this.injuryLevel.value=this.options.reduced?0:clamp((100-p.hp)/55,0,1)
    if(!this.models[kind]){
      const m=hands(kind,this.tex.flag)
      m.traverse(node=>{
        const material=node.material
        if(material?.userData.porcelain){
          material.map=this.tex.porcelain
          material.normalMap=this.tex.porcelain.userData.relief
        }
        if(!material?.userData.firstPerson) return
        node.receiveShadow=node.castShadow=true
        if(material.userData.weapon){
          material.onBeforeCompile=shader=>{
            shader.uniforms.dampness=this.dampness
            weaponShader(shader)
          }
          return
        }
        const skin=node.userData.skin
        const sleeve=node.name==='Left hand'||node.name==='Right hand'||node.name==='Bandage'
        const surface=new Float32Array(node.geometry.attributes.position.count)
        surface.fill(skin?1:sleeve?2:0)
        if(skin) surface.fill(1.25,node.geometry.userData.nailStart)
        node.geometry.setAttribute('surfaceType',new T.BufferAttribute(surface,1))
        material.roughness=.71
        material.onBeforeCompile=shader=>{
          shader.uniforms.injuryLevel=this.injuryLevel
          shader.uniforms.dampness=this.dampness
          shader.uniforms.hardship=this.hardship
          shader.uniforms.splatter={value:this.tex.stain}
          shader.uniforms.fiber={value:this.tex.grain}
          shader.uniforms.skinDetail={value:this.tex.skin}
          shader.uniforms.linen={value:this.tex.linen}
          shader.uniforms.weave={value:this.tex.linen.userData.relief}
          shader.uniforms.wood={value:this.tex.timber}
          shader.vertexShader='attribute float surfaceType; varying float surfaceId; varying vec3 local;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nlocal=position; surfaceId=surfaceType;')
          shader.fragmentShader='varying float surfaceId; varying vec3 local; uniform sampler2D fiber,wood,splatter,linen,weave,skinDetail; uniform float injuryLevel,dampness,hardship;\n'+shader.fragmentShader
          shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            vec2 plane=vec2(local.x+local.y*.73,local.z+local.y*.45);
            vec3 fleck=texture2D(fiber,plane*9.).rgb;
            float damp=0.;
            float nail=step(1.12,surfaceId);
            vec2 slope=vec2(0.);
            vec3 grain=texture2D(wood,plane*vec2(4.,.82)).rgb;
            float lacquer=1.-smoothstep(.025,.06,distance(diffuseColor.rgb,vec3(.117,.047,.025)));
            if(surfaceId>.5){
              // The exposed side of the sleeve absorbs more than the underside.
              float up=dot(normalize(vNormal),viewMatrix[1].xyz);
              damp=dampness*(.52+.48*smoothstep(-.1,.7,up));
              if(surfaceId<1.5){
                // Two oblique projections keep the creases continuous
                // where the palm turns under the fingers.
                vec2 palm=local.xy+local.z*vec2(.66,-.53);
                vec3 detail=texture2D(skinDetail,palm*9.7).rgb*.71
                           +texture2D(skinDetail,plane*11.2).rgb*.29-.5;
                slope=detail.rg*(.58-.49*nail);
                float rim=pow(saturate(1.-abs(dot(normalize(vViewPosition),normalize(vNormal)))),3.);
                float pad=1.-smoothstep(-.047,-.006,local.x);
                diffuseColor.rgb*=vec3(1.22,1.24,1.27)+detail.b*vec3(1.04,1.54,1.78)*(1.-.76*nail);
                diffuseColor.rgb+=pad*vec3(.041,.009,.006)+rim*vec3(.09,.032,.014);
                diffuseColor.rgb*=1.-.12*damp;
                // Wind-dried skin, then soot and earth worked into the folds.
                float toil=smoothstep(.5,5.,hardship);
                float grime=smoothstep(.47,.8,texture2D(linen,palm*1.7+.31).r+.35*(.5-detail.b));
                diffuseColor.rgb*=1.-toil*(.07+.34*grime)*vec3(.82,1.,1.1)*(1.-.4*damp);
              }else{
                // Undyed homespun until he leaves for Manchuria.
                float woven=1.-step(3.5,hardship);
                float coat=smoothstep(.002,.016,diffuseColor.b-diffuseColor.r);
                float value=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
                vec3 homespun=vec3(5.9,4.95,3.62)*value*(1.-.11*hardship);
                diffuseColor.rgb=mix(diffuseColor.rgb,homespun,woven*coat);
                float soil=smoothstep(.5,.78,texture2D(linen,plane*.63+.17).r+.2*(fleck.r-.5));
                diffuseColor.rgb*=1.-min(.42,.075*hardship)*soil*vec3(.8,1.,1.15);
                vec3 thread=texture2D(linen,plane*2.7).rgb;
                diffuseColor.rgb*=.12+1.17*thread+.22*fleck;
                diffuseColor.rgb*=1.-damp*(.54-.21*fleck.r);
              }
              if(injuryLevel>0.){
                vec2 uvStain=surfaceId<1.5 ? .51+plane*5.3 : vec2(abs(local.x)*3.,(local.z+local.y*.3)*3.8);
                float mask=texture2D(splatter,uvStain).a;
                float wet=smoothstep(.04,.6,mask*injuryLevel);
                diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.155,.007,.004)*(.47+fleck),wet*.92);
              }
            }else{
              float steel=1.-smoothstep(.01,.06,diffuseColor.r-diffuseColor.b);
              float edge=pow(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),3.);
              diffuseColor.rgb*=mix(.64+.43*fleck,.16+1.36*grain,lacquer);
              diffuseColor.rgb+=edge*(.018+.065*steel)*fleck;
            }
          `).replace('#include <normal_fragment_maps>',`
            #include <normal_fragment_maps>
            if(surfaceId>1.5){
              vec2 fiberNormal=texture2D(weave,plane*2.7).rg*2.-1.;
              normal=normalize(normal+vec3(fiberNormal*.54,0.));
            }else if(surfaceId>.5){
              normal=normalize(normal+vec3(slope,0.));
            }
          `).replace('#include <roughnessmap_fragment>',`
            #include <roughnessmap_fragment>
            if(surfaceId<.5){
              roughnessFactor=mix(.32+.13*fleck.r,.55+.16*grain.r,lacquer);
            }else if(surfaceId<1.5){
              roughnessFactor=mix(.68-.11*fleck.r,.34,nail);
            }
            roughnessFactor=mix(roughnessFactor,surfaceId>1.5?.56:.33,damp);
          `)
        }
      })
      this.models[kind]=m
      this.hud.add(m)
      if(m.userData.tip){
        const light=new T.Sprite(new T.SpriteMaterial({map:this.tex.flash,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
        m.userData.tip.add(light)
        m.userData.flash=light
      }
    }
    for(const [id,m] of Object.entries(this.models)) m.visible=id===kind
    const model=this.models[kind]
    model.userData.show?.(pose.spec)
    if(kind==='pouch') model.position.set(game.sit?.116:0,game.sit?-.059:0,0)
    if(kind==='long'||kind==='short'){
      const free=this.options.still?0:(1-p.aim)*(1-pose.swap)
      const {tuck}=pose
      const inertia=free*(kind==='long'?1:.69)
      model.position.set(-.11*pose.turn*inertia,-.097*pose.pitch*inertia-.057*tuck,.078*tuck)
      model.rotation.set(-.21*pose.pitch*inertia-.16*tuck,.26*pose.turn*inertia,.17*pose.turn*inertia-.12*tuck)
      if(free && !game.vault && !p.slide){
        // Follow the same footfalls as the camera. The stock dips a beat
        // later and springs back as the legs finish absorbing a landing.
        const weight=free*(1-p.cover)*(1-pose.reload)
        const run=pose.walk*p.sprint
        const drive=run*Math.sin(2*p.pace-.62)
        const impact=pose.landing*(2*p.landing-.55)
        model.position.x+=weight*.018*pose.lateral
        model.position.z+=weight*(.012*drive-.022*pose.surge)
        model.rotation.x+=weight*(.027*pose.surge-.022*drive-.054*impact)
        model.rotation.z+=weight*(.055*pose.lateral+.025*run*Math.sin(p.pace-.48))
      }
    }
    if((kind==='long'||kind==='short') && pose.lower>.001){
      const low=Math.min(1,pose.lower),away=Math.max(0,pose.lower-1),long=kind==='long'
      model.position.y-=(long?.13:.15)*low+.5*away
      model.position.x-=(long?.02:.0)*low
      model.rotation.x-=(long?.5:.62)*low+.3*away
      model.rotation.y+=(long?.42:.2)*low
      model.rotation.z+=(long?.1:0)*low
    }
    if((kind==='long'||kind==='short') && pose.haul!==undefined){
      // One hand for the weapon, hanging at the hip, while the other is full.
      const left=model.userData.left??=model.getObjectByName('Left wrist')
      left.visible=pose.haul<.35
      model.position.x+=.05*pose.haul
      model.position.y-=.055*pose.haul
      model.rotation.x-=.2*pose.haul
      model.rotation.y-=.3*pose.haul
      model.rotation.z-=.3*pose.haul
    }
    if(kind==='answer') model.position.y=game.bonus?.bell?-.055*game.knockMotion:0
    let action=game.interactionTime||0
    if(game.hold) action=game.hold/game.holdDuration
    if(game.helpTime) action=game.helpTime
    else if(kind==='answer') action=.5
    if(kind==='aid' && game.signalTime) action=game.signalTime
    if(kind==='assist') action=game.signalTime?game.signalTime*1.7:game.clock-game.offeredAt
    const zoom=Math.tan(this.viewCamera.fov*Math.PI/360)/Math.tan(this.camera.fov*Math.PI/360)
    let grips,frame
    if(kind==='cover'){
      action=game.clock-game.coveredAt
      const friend=this.actors.get(game.tags.lee)?.obj
      // Match the world lens so the fingers stay on the cloth.
      this.camera.updateMatrixWorld()
      if(friend) grips=[-1,1].map((hand,i)=>{
        const point=(this.grips??=[new T.Vector3(),new T.Vector3()])[i]
        this.camera.worldToLocal(friend.localToWorld(friend.userData.coat.grip(action,hand,point)))
        point.x*=zoom
        point.y*=zoom
        return point
      })
    }
    if(kind==='statement') action=game.clock-game.statementAt
    if(kind==='spade'){
      // Both fists on the handles, which are drawn with them, where the gun
      // stands in the hands' own field of view.
      const mesh=this.ordnance.guns.get(game.manning)
      this.camera.updateMatrixWorld()
      if(mesh){
        const {head,grips:at}=mesh.userData
        head.updateWorldMatrix(true,false)
        frame=(this.frame??=new T.Matrix4()).makeScale(zoom,zoom,1).multiply(this.camera.matrixWorldInverse).multiply(head.matrixWorld)
        grips=at.map((spot,i)=>(this.grips??=[new T.Vector3(),new T.Vector3()])[i].copy(spot).applyMatrix4(frame))
      }
    }
    if(kind==='wrest') grips=wrestled(this,game,zoom)
    const pass=game.signalTime
    let dressing
    if(kind==='aid' && game.treating){
      const actor=this.actors.get(game.treating)?.obj
      const point=actor?.userData.dressingPoint?.()
      if(point){
        dressing=this.camera.worldToLocal(point)
        dressing.x*=zoom
        dressing.y*=zoom
      }
    }
    const palm=pose.vault?this.camera.worldToLocal(pose.palm.copy(pose.grip)):null
    if(palm){
      // Keep the reach below the eye when looking away from the ledge.
      palm.x=clamp(palm.x,-.36,-.11)
      palm.y=clamp(palm.y,-.6,-.16)
      palm.z=clamp(palm.z,-.74,-.31)
    }
    // Reproject the knot into the hands' separate field of view.
    let knot
    const work=game.ops?.active && game.action?.at,cord=kind==='fence' || kind==='wind'
    if(cord || ['wipe','through'].includes(kind) && work){
      const at=kind==='wipe'?wiped(work,p,t):kind==='through'?work:{...(work || fencePost),y:.8}
      knot=new T.Vector3(at.x+(cord?.08:0),at.y,-at.d).project(this.camera)
      knot.z=0
      knot.unproject(this.viewCamera)
      knot.multiplyScalar(-({fence:.54,wind:.54,wipe:.66}[kind]??.6)/knot.z)
      if(kind!=='through') knot.x=clamp(knot.x,-.5,.5),knot.y=clamp(knot.y,-.48,.38)
    }
    model.userData.pose({
      knot,pitch:p.pitch,yaw:p.yaw,received:this.warmBattle && kind==='papers'?0:null,
      time:t,action,grips,pass,dressing,companion:this.companion,
      zoom,clasp:this.clasp,knock:game.knockMotion,lesson,kneelSide:game.farewellSide,
      unfold:game.unfoldAt==null?0:T.MathUtils.smoothstep(game.clock-game.unfoldAt,0,.83),
      lift:model.userData.show?pose.lift:game.flagLift||game.signalTime||0,walk:pose.walk,crouch:p.crouch,aim:p.aim,
      fire:p.fire,reload:pose.reload,sprint:p.sprint,swap:pose.swap,
      drawing:game.swap<.5,effort:p.effort,breathPhase:p.breath,
      redraw:pose.redraw?1-T.MathUtils.smoothstep(game.clock-pose.redraw,0,.24):0,
      vault:game.vault?game.vault.time/game.vault.duration:0,palm,
      roundCount:6-game.ammo.long,empty:game.ammo[kind]===0,
      // An empty rifle is still open if the last shot was from the pistol.
      cycleBolt:p.shotKind==='long'?clamp((game.clock-p.shotAt-.05)/.48,0,1):1,
      loadOnStroke:game.loadOnStroke && !!pose.reload,
      shotAge:p.shotKind===kind?game.clock-p.shotAt:Infinity,
      shot:game.shots,brace:p.brace,still:this.options.still,
      pace:p.pace,lean:this.options.still?0:p.lean,slide:pose.slide,landing:pose.landing,
      arm:game.arm && {age:game.clock-game.arm.at,back:!!game.arm.back,let:game.arm.let==null?null:game.clock-game.arm.let},
      threw:game.clock-(p.threwAt??-9),gun:game.manning,frame,
      held:game.ops?.held??0,loose:kind==='bound'?Number(game.ops.facts.knot===2):0,press:Number(!!game.ops?.active && game.ops.holding==='shut')
    })
    if(model.userData.knuckles) this.knuckles=model.userData.knuckles
    if(kind==='long'||kind==='short') buttStroke(model,game.blow,game.clock,kind,this.options.still)
    if(model.userData.flash){
      const flash=model.userData.flash
      // Timed from the shot, so a slow frame cannot swallow the flash.
      const pulse=p.shotKind===kind?clamp(1.3-(game.clock-p.shotAt)/.042,0,1):0
      flash.visible=pulse>0 || this.warmBattle
      flash.material.rotation=this.flashAngle??0
      flash.material.opacity=pulse*(.4+.6*pulse)*(this.options.still?.14:.86)
      // The pistol muzzle is much closer to the eye. Compensate for that
      // and for the narrower field of view through the iron sights.
      const size=kind==='short'?.17-.02*p.aim:.36-.1*p.aim
      flash.scale.setScalar(size*(1.3-.3*pulse))
    }
    if(this.key.castShadow) this.renderer.shadowMap.needsUpdate=true
    this.renderer.clearDepth()
    this.renderer.render(this.hud,this.viewCamera)
  }
  // Depth of field only where a camera operator would use it: sitting down
  // with somebody who is talking, or looking along a rifle.
  settled(game,dt){
    const {p}=game
    const listening=game.queue?.length && game.speaker && !game.fighting && (game.sit || p.y<1.25 && !p.crouch)
    this.intent??=0
    this.intent+=(Number(!!listening)-this.intent)*(1-Math.exp(-dt*1.6))
    return this.intent
  }
  attention(game,dt){
    const {p}=game
    const who=p.aim>.3?null:game.speaker
    const goal=who?Math.max(.6,distance(p,who)):p.aim>.3?28:this.focus??3
    this.focus??=goal
    this.focus+=(goal-this.focus)*(1-Math.exp(-dt*4))
    return this.focus
  }
  // Eyes get used to a dark room, and to the yard again.
  widen(p,dt,hour){
    const {ambient}=this.art,room=this.field.dim?.find(({x,d,w,l,at})=>(!at || at===hour) && Math.abs(p.x-x)<w/2 && Math.abs(p.d-d)<l/2)
    if(!ambient) return
    ambient.intensity+=((room?.fill??0)-ambient.intensity)*(dt?1-Math.exp(-dt*(room?2.2:3)):1)
    this.scene.userData.air.fill=ambient.intensity
  }
  render(game,t,dt,menu=false){
    const {p}=game,c=this.camera
    const pose=this.firstPersonMotion(game)
    this.shake*=Math.exp(-dt*8)
    const motion=this.options.still?0:1
    const sway=motion*(1-p.aim)
    const bob=-Math.cos(2*p.pace)*(.011+.009*p.sprint)*pose.walk*sway*(1-.47*p.crouch)
    const roll=(.006*Math.sin(p.pace)*pose.walk-.016*p.lean+.009*pose.lateral+.092*pose.slide)*sway+(p.tilt??0)*motion
    const event=game.complete && game.objective?.event
    const helping=game.treating
    const tying=game.helpTime>0 && game.at?.('fence') && game.action?.at===fencePost
    this.binding?.(game)
    const lifting=game.company?.lift?.person
    if(lifting && motion){
      const body=chest(lifting)
      const angle=bearing(p,body)-p.yaw
      const ease=1-Math.exp(-dt*7)
      p.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*ease
      p.pitch+=(Math.atan2(.62-c.position.y+this.field.ground(p),Math.max(.45,distance(p,body)))+.1-p.pitch)*ease
    }
    const ringing=game.bonus?.bell && game.helpTime
    if((tying && game.helpTime<.65 || ringing) && motion){
      const post=ringing?alarmBell:fencePost
      const angle=bearing(p,post)-p.yaw
      const ease=1-Math.exp(-dt*6)
      p.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*ease
      p.pitch+=((ringing?-.04:Math.atan2(.97-p.y,distance(p,post)))-p.pitch)*ease
    }
    const offering=game.refuge && game.clock-game.offeredAt<.65
    if(offering && motion){
      const angle=bearing(p,game.tags.elder)-p.yaw
      const ease=1-Math.exp(-dt*9)
      p.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*ease
      p.pitch+=(-.24-p.pitch)*ease
    }
    // Work near the ground is done on the knees, looking at the hands.
    const work=game.ops?.active && game.action?.kneel!=null?game.action:null
    const low=!!work||event==='rest'||event==='goodbye'||!!lifting
    this.kneel+=(Number(low)-this.kneel)*(1-Math.exp(-dt*3))
    c.position.set(p.x,p.y+bob-.068*pose.landing*sway-.52*this.kneel*motion*(1-p.crouch),-p.d)
    if(work && motion){
      const ease=1-Math.exp(-dt*4.5),reach=distance(p,work.at)
      const turn=bearing(p,work.at)-p.yaw
      if(reach>.15) p.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*ease
      p.pitch+=(Math.atan2(work.kneel+this.field.rise(p,work.at)-c.position.y,Math.max(.3,reach))-p.pitch)*ease
    }
    if(event==='road'){
      const lower=motion*T.MathUtils.smoothstep(game.roadTime??0,.18,1.64)
      c.position.y-=lower*.59
      c.position.z-=lower*.28
      p.yaw=-.035+.18*lower
      p.pitch=-.32+.12*lower
    }
    // A stone or a stump may keep his knees away from his friend. He leans
    // over it, because both hands have to reach the coat.
    const knees=event==='goodbye' && game.coveredAt!=null?kneelingAt(game):p,over=this.over??={x:0,d:0}
    over.x+=(knees.x-p.x-over.x)*(1-Math.exp(-dt*3))
    over.d+=(knees.d-p.d-over.d)*(1-Math.exp(-dt*3))
    c.position.x+=over.x*motion
    c.position.z-=over.d*motion
    if(event==='goodbye' && motion){
      const lee=game.tags.lee,side=game.farewellSide
      const age=game.coveredAt==null?0:game.clock-game.coveredAt
      const lift=T.MathUtils.smoothstep(age,beats.reach,beats.open)
      const picking=game.coveredAt==null?0:T.MathUtils.smoothstep(age,0,.45)*(1-lift)
      const lean=T.MathUtils.smoothstep(age,beats.open,beats.draw)*(1-.6*T.MathUtils.smoothstep(age,beats.smooth,beats.rest))
      // Look down for the coat, follow it up his chest, then meet his eyes.
      const hem=T.MathUtils.smoothstep(age,beats.release,beats.tug)*(1-T.MathUtils.smoothstep(age,beats.spread,beats.rest))
      const focus=bedside(lee,side*(.5*picking-.14*hem),T.MathUtils.lerp(-.78,-.12,picking)+.36*hem)
      const eye={x:c.position.x,d:-c.position.z}
      c.position.y-=.1*picking+.16*lean
      c.position.x+=.2*lean*Math.sin(p.yaw)
      c.position.z-=.2*lean*Math.cos(p.yaw)
      const angle=bearing(eye,focus)-p.yaw
      const ease=1-Math.exp(-dt*5)
      p.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*ease
      p.pitch+=(Math.atan2(.28-c.position.y,Math.max(.25,distance(eye,focus)-.2*lean))-p.pitch)*ease
    }
    if(motion && event==='rest'&&game.wait>0){
      const focus=event==='rest'?{x:-2,d:39.2}:{x:-.64,d:1.6}
      const angle=bearing(p,focus)-p.yaw
      const ease=1-Math.exp(-dt*5)
      p.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*ease
      p.pitch+=(-.17-p.pitch)*ease
    }
    if(this.index===3){
      this.pouch.visible=this.pouchGlow.visible=!game.foundPouch
      this.bury(game)
    }
    // Let the shoulder absorb most of the impact. A hit should read even
    // at low frame rates without shaking the sights across the target.
    const impact=this.shake*motion
    c.rotation.set(p.pitch+p.sightLift+game.kick*motion+.42*impact*Math.sin(38*t),
      -p.yaw-p.sightDrift,roll+.15*impact,'YXZ')
    if(helping && motion){
      // Look down to dress the wound and return to the player's aim before firing.
      const phase=game.aidProgress
      const weight=T.MathUtils.smoothstep(phase,0,.38)*(1-T.MathUtils.smoothstep(phase,.76,1))
      // A fallen actor's origin stays at the legs. Centre the dressing
      // over the chest, even when approaching from the side on a slope.
      const point=this.actors.get(helping)?.obj.userData.dressingPoint?.()
      const target=point?{x:point.x,d:-point.z}:helping
      const height=point?point.y-this.field.ground(p):.34+this.field.rise(p,helping)
      const range=distance(p,target)
      const turn=bearing(p,target)-p.yaw
      c.rotation.y-=Math.atan2(Math.sin(turn),Math.cos(turn))*weight*T.MathUtils.smoothstep(range,0,.45)
      const pitch=Math.atan2(height-c.position.y,range)+.145
      c.rotation.x=T.MathUtils.lerp(c.rotation.x,pitch,weight)
    }
    c.position.y+=this.field.ground(p)+(game.ops?.rideLift??0)
    // Pushed by a blast or by somebody's whole weight, away from it.
    const pushed=game.shoved,late=game.clock-(pushed?.at??-9)
    if(late>=0 && late<1.4){
      const way=pushed.yaw-p.yaw,force=motion*pushed.amount*Math.exp(-late*3.6)*Math.min(1,late*22)
      c.rotation.z-=.2*force*Math.sin(way)*Math.cos(late*5)
      c.rotation.x+=.14*force*(Math.cos(way)>0?-1:1)*Math.cos(late*7)
      c.position.y-=.12*force
    }
    this.viewCamera.fov=65-22*p.aim+motion*4*p.sprint-3.4*(game.steady??0)*(motion*.75+.25)
    // A rifle shot shoves the head back a finger's breadth. The point of aim
    // stays where the mouse put it.
    const since=game.clock-(p.shotAt??-9),blow=(p.shotKind==='long'?1:.45)*motion
    const shove=since<0?0:blow*Math.exp(-since*11)*(1-Math.exp(-since*95))
    c.fov=this.viewCamera.fov+((this.options.fov??65)-65)*(1-p.aim)+2.1*shove
    c.rotation.z+=.011*shove*Math.sin(22*since+game.shots*2.4)
    c.updateProjectionMatrix()
    this.viewCamera.updateProjectionMatrix()
    // The cut to dusk also applies to a restored checkpoint and the return
    // from the memory. This same map hosts daytime combat and Front Lines.
    const facts=game.ops?.facts??game.sky
    const evening=facts?.hour==='dusk' || this.index===6 && (game.objective?.event==='remember'||!!game.sit)
    // Hours pass behind a black screen.
    if(game.curtain) this.art.dated=false
    // Behind a black screen it can be another hour at once.
    if(game.curtain) this.art.dated=false
    this.widen(p,dt,facts?.hour)
    this.art.animate(t,p,dt,game.clock,evening,facts?.night??Number(facts?.hour==='night'),facts?.dawn??Number(facts?.hour==='dawn'))
    skyRim.value=this.art.night.value*(1-this.art.dawn.value)
    fray.value+=(Number(!!game.fighting)-fray.value)*(1-Math.exp(-dt*1.6))
    // Cloth dries more slowly than the road. Use game time so a pause or
    // browser stall does not change the appearance on the first frame back.
    const rain=this.art.wetness.value
    if(!game.clock || game.clock<=dt) this.dampness.value=rain
    const absorb=rain>this.dampness.value?1.6:.06
    this.dampness.value+=(rain-this.dampness.value)*(1-Math.exp(-absorb*dt))
    if(!this.warmBattle) this.trail?.(game)
    this.bell?.(game,c)
    if(this.sidearm){
      this.sidearm.visible=!game.kind && !game.tags?.guard?.hp && game.statementAt==null
      this.prisonFire.update(game,dt)
      this.packet.visible=game.statementAt==null && !game.ops?.facts.packet
    }
    if(this.sidearm || this.art.lamps?.some(lamp=>lamp.stage)) lightLamps(this.art.lamps,game)
    if(this.orders){
      const runner=game.runner
      this.orders.visible=!!runner && !runner.hp
      if(this.orders.visible){
        this.orders.position.set(runner.x+.25,.047,-runner.d)
        this.orders.rotation.y=runner.yaw
      }
    }
    this.scene.userData.reducedMotion=this.options.still
    this.key.castShadow=this.options.quality>0
    if(!this.options.quality && this.scene.environment){
      this.scene.environment.dispose()
      this.hud.environment=this.scene.environment=null
    }
    const environment=this.scene.environment
    if(this.options.quality && (!environment || (environment.userData.waitingForSky && this.art.skyReady))){
      environment?.dispose()
      this.scene.environment=this.hud.environment=reflectionMap(this.art)
    }
    // Draw underneath the first world frame so the flag and hands compile
    // during loading without appearing before the player collects them.
    if(this.warmBattle && this.index===0){
      if(!game.past('fence')) this.drawHands('fence',game,t)
      if(!game.past('letter')) this.drawHands('papers',game,t)
    }
    if(!menu && game.company && !this.models.company) this.drawHands('company',game,t)
    if(!menu && game.crowd?.length && game.stage===0 && !this.models.flag){
      this.drawHands('flag',game,t)
    }
    this.player=p
    this.props?.update(game,dt,t,this.camera)
    this.carryLight(game,dt)
    this.sets?.update(game,p,dt,this)
    this.season?.update(game,p,dt,this.options.still)
    this.objects.sync(game.clock,this.warmBattle?null:p)
    if(game.ops && game.index<2) dress(game.ops)
    this.small.sync(game.clock)
    this.scarecrows.sync(game.people,this.field,game.clock,this.options.still)
    this.ordnance.update(game)
    this.people(game,t,dt)
    this.nature?.(this.swept(game,t),t,dt,this.options.quality,this.warmBattle,this.actors)
    this.field.procession?.(game,t,dt)
    if(game.mountain){
      this.valley.update(game,t,dt)
      this.mountainEffects(game)
    }
    this.fx(game.slow?dt*.44:dt,p)
    // Submit scenery behind the player once during loading. Turning at the
    // first flag would otherwise compile the camp kitchen and its shadows.
    const uncull=[]
    if(this.warmBattle){
      this.scene.traverseVisible(node=>{
        if(!node.isMesh || !node.frustumCulled) return
        node.frustumCulled=false
        uncull.push(node)
      })
      // Zero-size instances still submit the shaders for the first hit.
      this.fragmentPose.scale.setScalar(0)
      this.fragmentPose.updateMatrix()
      for(const mesh of [this.drops,this.pools,this.scars]){
        if(mesh.count) continue
        mesh.setMatrixAt(0,this.fragmentPose.matrix)
        mesh.instanceMatrix.needsUpdate=true
        mesh.count=1
      }
    }
    for(const child of this.scene.children){
      if(child.visible && child.matrixWorldAutoUpdate) child.updateMatrixWorld()
    }
    c.updateMatrixWorld()
    if(this.reins || game.ops?.cart?.state.tug!=null) (this.reins??=new Reins(this.scene)).update(this,game)
    this.daylight.update(p,c,this.warmBattle || !game.clock)
    if(this.options.quality && this.lighting.capable) this.lighting.render(this.scene,this.index,this.art.sun,{
      still:this.options.still,aim:game.kind && game.fighting?p.aim:0,seated:menu?0:this.settled(game,dt),focus:this.attention(game,dt),dt,
      people:Array.from(this.actors.values(),state=>state.obj)
    })
    else{
      const draw=()=>{
        this.renderer.clear()
        this.renderer.render(this.scene,c)
      }
      draw()
      if(this.lighting.capable && this.lighting.glance(this.index,this.scene.userData.air?.clock??0)) draw()
    }
    for(const node of uncull) node.frustumCulled=true
    if(this.warmBattle) this.scars.count=0
    this.key.position.copy(this.art.sun.position).sub(this.art.sun.target.position)
    this.key.color.copy(this.art.sun.color)
    this.key.position.setLength(2.4).applyQuaternion(c.quaternion.clone().invert())
    this.hud.environmentRotation.set(-c.rotation.x,this.scene.environmentRotation.y-c.rotation.y,-c.rotation.z,'XYZ')
    // The hands stand in the same sun, shade and sky as everyone else.
    this.key.intensity=this.art.sun.intensity
    // The lamp on the table does as much for the bowl in his hands.
    const lamp=[...game.ops?.decor?.values()??[],...this.field.props??[]].find(it=>(it.lamp || it.kind==='flame') && !it.hidden && Math.hypot(it.x-p.x,it.d-p.d)<3)
    this.reading.intensity=lamp?(lamp.lamp??.35)*2.2:0
    // He turns the page to the light, so it never falls on the back of it.
    if(lamp) this.reading.position.set(lamp.x,p.y,-lamp.d).applyMatrix4(c.matrixWorldInverse),this.reading.position.set(.5*Math.sign(this.reading.position.x),.12,-.12)
    this.bounce.intensity=this.index===2?.86:.9*(this.art.ambient?.intensity??0)
    if(this.warmBattle && game.index>=4) this.drawHands('short',game,t)
    if(!menu) this.held(game,t)
    this.warmBattle=false
  }
}

// Lowered for the run, drawn back at arm's length, and then all the way in.
function bayonet(state,rush,clock,ease){
  const {smoothstep:s}=T.MathUtils
  state.charge??=0
  state.charge+=((rush?rush.phase==='set'?.6:1:0)-state.charge)*ease
  if(state.charge<.004) state.charge=0
  let thrust=0
  if(rush?.phase==='thrust'){
    const age=clock-rush.at,{draw}=rush
    thrust=-.45*s(age,0,draw*.7)*(1-s(age,draw-.07,draw))+s(age,draw-.06,draw+.04)*(1-s(age,draw+.28,draw+.75))
  }
  state.thrust=thrust
}
// The rifle comes round flat: the muzzle goes back past his left shoulder and
// the butt from the right through the middle, with his weight behind it. The
// arms turn less than the rifle does, each the way an arm can.
const upward=new T.Vector3(),strokeTurn=new T.Quaternion(),armTurn=new T.Quaternion(),aside=new T.Quaternion()
const grasp=new T.Vector3()
function buttStroke(model,blow,clock,kind,still){
  const {item,left,right}=model.userData.fists,fists=[left,right]
  if(!blow){
    if(!model.userData.rest) return
    fists.forEach((hand,i)=>hand.quaternion.copy(model.userData.rest[i]))
    model.userData.rest=null
    return
  }
  const rest=model.userData.rest??=fists.map(hand=>hand.quaternion.clone())
  const {smoothstep:s}=T.MathUtils,age=clock-blow.at,long=kind==='long'
  const wind=s(age,0,.07)*(1-s(age,.07,.15)),hit=s(age,.05,.165)*(1-s(age,.27,.58))
  const angle=(still?.5:1)*((long?2.35:.7)*hit-.28*wind)
  upward.set(-.22,1,.12).normalize()
  strokeTurn.setFromAxisAngle(upward,angle)
  // About the right fist, wherever the last pose has put it.
  item.updateMatrix()
  grasp.copy(right.position).applyMatrix4(item.matrix)
  aside.copy(item.quaternion)
  item.position.sub(grasp).applyQuaternion(strokeTurn).add(grasp)
  item.position.x+=(long?-.21:-.1)*hit+.03*wind
  item.position.y+=(long?.105:.05)*hit-.02*wind
  item.position.z+=(long?-.17:-.24)*hit+.05*wind
  item.quaternion.premultiply(strokeTurn)
  fists.forEach((hand,i)=>{
    armTurn.setFromAxisAngle(upward,angle*(i?.4:-.1))
    hand.quaternion.copy(item.quaternion).invert().multiply(armTurn).multiply(aside).multiply(rest[i])
  })
}
