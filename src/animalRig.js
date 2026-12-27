import * as T from 'three'
import {chicken} from './chicken.js'
import {jindo} from './jindo.js'
import {atlas} from './animalCoat.js'

const {sin,cos,PI}=Math
function rig(dog,geometry,material){
  const animal=new T.SkinnedMesh(geometry,material)
  animal.name=dog?'Jindo':'Chicken'
  animal.castShadow=animal.receiveShadow=true
  animal.boundingSphere=new T.Sphere(new T.Vector3(0,dog?.42:.26,0),dog?.84:.54)
  const joints=[]
  function joint(parent,x,y,z){
    const bone=new T.Bone()
    bone.position.set(x,y,z)
    parent.add(bone)
    joints.push(bone)
    return bone
  }
  const body=joint(animal,0,0,0)
  const neck=joint(body,0,dog?.453:.297,dog?.189:.098)
  const head=joint(neck,0,dog?.16:.125,dog?.124:.056)
  joint(body,0,dog?.482:.279,dog?-.268:-.125)
  for(let i=0;i<(dog?4:2);i++) joint(animal,0,0,0)
  for(const s of [-1,1]){
    if(dog) joint(head,s*.065,.088,.028)
    else joint(body,s*.078,.294,.05)
  }
  animal.bind(new T.Skeleton(joints))
  return animal
}

// The pooled mesh may represent a different bird each frame. Keep contacts
// with the individual and express them in its moving coordinate frame.
function feet(dog){
  return Array.from({length:dog?4:2},(_,i)=>({
    x:(i%2?1:-1)*(dog?.078:.043),z:dog?(i<2?.214:-.248):.012,
    dx:0,dz:0,yaw:0,lift:0,landX:0,landZ:0,landYaw:0
  }))
}

const smooth=x=>x*x*(3-2*x)
const saturate=x=>Math.min(1,Math.max(0,x))

export function advanceFeet(a,dx,dd,turn,dt){
  const {dog,heading,size}=a
  a.feet??=feet(dog)
  const lateral=(-cos(heading)*dx+sin(heading)*dd)/size
  const forward=(sin(heading)*dx+cos(heading)*dd)/size
  // Include the distance swept by the outer paws in a tight turn.
  const travel=Math.hypot(lateral*1.14,forward)+Math.abs(turn)*(dog?.24:.073)
  const stepLength=(dog?.306:.154)*a.stepLength
  const step=a.stride/PI
  const start=Math.floor(step+1e-8)
  const u=Math.max(0,step-start)
  if(!travel && u<1e-8) return
  // Complete the swing on braking, then stand on both feet.
  const advance=Math.max(travel/stepLength,dt*(dog?2.7:3.3))
  const end=travel?u+advance:Math.min(1,u+advance)
  const c=cos(turn),s=sin(turn)
  const nextDelay=.16*(1-saturate(a.speed-1))
  a.delay??=nextDelay
  for(let i=0;i<a.feet.length;i++){
    const foot=a.feet[i]
    const {x,z}=foot
    const px=x+foot.dx,pz=z+foot.dz
    foot.dx=c*px+s*pz-x-lateral
    foot.dz=c*pz-s*px-z-forward
    foot.yaw+=turn
    // At a walk the hind foot lifts just before the opposite forefoot.
    // The beats come together in diagonal pairs at a trot.
    const beat=i===1||i===2?1:0
    const active=start%2===beat
    const delay=dog && i<2?(active?a.delay:nextDelay):0
    const from=active?saturate((u-delay)/.8):0
    const to=saturate(((active?end:end-1)-delay)/.8)
    foot.lift=0
    if(to<=from || from>1-1e-7) continue
    // Swing from the last planted location to half a support phase ahead.
    const blend=1-smooth(1-to)/smooth(1-from)
    const lead=.53/advance
    const aim=from===0?1:1-Math.exp(-dt*16)
    foot.landX+=(lead*(.64*lateral-turn*z)-foot.landX)*aim
    foot.landZ+=(lead*(forward+turn*x)-foot.landZ)*aim
    foot.landYaw+=(-lead*turn-foot.landYaw)*aim
    foot.dx+=(foot.landX-foot.dx)*blend
    foot.dz+=(foot.landZ-foot.dz)*blend
    foot.yaw+=(foot.landYaw-foot.yaw)*blend
    foot.lift=sin(PI*to)*(dog?.073:.043)*(.45+.55*a.pace)
  }
  if(end>=1) a.delay=nextDelay
  a.stride=(start+end)*PI
}

function animate(mesh,animal,t){
  const {dog,stride,phase,pace,alert=0,feed=0,look=0,turn=0}=animal
  const joints=mesh.skeleton.bones
  const [body,neck,head,tail]=joints
  const time=t*(.92+.028*phase)+phase*3.7
  const walk=pace*sin(stride)
  const bounce=pace*(.5-.5*cos(2*stride))
  const breathe=sin(time*3.2)
  const lean=turn*.018
  if(dog){
    const sniff=feed*(.97+.03*sin(time*12)+.016*sin(time*18))
    const listen=alert*(1-pace)
    const pitch=.19*sniff+.014*walk
    body.position.set(.011*walk,-.048*sniff+.019*bounce+.003*breathe,0)
    body.rotation.set(pitch,0,-.023*walk+lean)
    neck.position.z=.189+.032*sniff
    neck.rotation.set(1.28*sniff-.045*walk-.08*listen,.27*look,0)
    head.rotation.set(.25*sniff+.03*breathe-.1*listen,.58*look,
      -.05*sin(time*2)+listen*.21*sin(time*2.4))
    const wag=sin(5.5*time+sin(3*time)+1.2*sin(time*1.4))
    tail.rotation.set(.084*breathe-.1*sniff,.18*walk,.12*walk+(.13+.38*listen)*wag)
    for(let i=8;i<=9;i++){
      const side=i===8?1:-1
      const flick=.31*Math.max(0,sin(3.8*time+3*i))**14
      joints[i].rotation.set(.17*listen-.48*sniff,look*.24,side*(flick-.08*(1-alert)))
    }
  }else{
    // Pecks come in small bouts, with a faster downstroke and a pause
    // to swallow. Counter-rotate the head as the neck folds.
    const beat=time*(3.9+.14*phase)+.64*sin(time*2.1)
    const peck=feed*Math.max(0,sin(beat))**3
    const thrust=.019*pace*Math.tanh(1.6*sin(2*stride+.4))
    const pitch=.49*peck+.034*bounce+.019*breathe*(1-peck)-.075*alert
    body.rotation.set(pitch,0,-.052*walk+lean)
    body.position.set(.009*walk,.226*(1-cos(pitch))-.052*peck+.013*bounce,-.226*sin(pitch))
    neck.rotation.set(1.43*peck+.05*breathe*(1-peck)+.085*pace-.11*alert,.14*look*(1-peck),0)
    neck.position.z=.098+thrust
    head.rotation.set(-.72*peck-.08*pace+.1*alert,.81*look*(1-peck),-.15*sin(time*2.1)*(1-peck))
    tail.rotation.set(-.23*peck+.04*breathe,.09*walk,0)
    const ruffle=.27*Math.max(0,sin(time*1.41))**18+.06*pace+.16*alert*pace
    joints[6].rotation.z=-ruffle
    joints[7].rotation.z=ruffle
  }
  animal.feet??=feet(dog)
  for(let i=0;i<animal.feet.length;i++){
    const {x,z,dx,dz,lift,yaw}=animal.feet[i]
    const joint=joints[4+i]
    // Rotate about the ball of the foot, not the mesh origin.
    const pitch=-lift*Math.tanh(dz*(dog?13:26))*(dog?3.2:6.5)
    const reach=z*cos(pitch)
    joint.rotation.set(pitch,yaw,0,'YXZ')
    joint.position.set(x+dx-x*cos(yaw)-reach*sin(yaw),lift+z*sin(pitch),z+dz-reach*cos(yaw)+x*sin(yaw))
  }
}

export function animalRig(scene,shade){
  const pool=[]
  const models=new Map()
  const contact=new T.Matrix4(),scale=new T.Vector3()
  function shadows(mesh,animal,near,range){
    const {dog}=animal
    mesh.updateMatrix()
    const fade=smooth(saturate((28-range)/6))
    contact.makeScale((dog?1.24:.75)*fade,1,(dog?1.96:.99)*fade)
    contact.setPosition(0,.012,0).premultiply(mesh.matrix)
    shade.setMatrixAt(shade.count++,contact)
    if(!near) return
    for(const {x,z,dx,dz,lift,yaw} of animal.feet){
      const width=(dog?.19:.11)*Math.max(0,1-lift*23)
      if(width<.01) continue
      contact.makeRotationY(yaw)
      contact.scale(scale.set(width,1,width*1.4))
      contact.setPosition(x+dx,.009,z+dz).premultiply(mesh.matrix)
      shade.setMatrixAt(shade.count++,contact)
    }
  }
  let material
  function geometry(dog,pattern,near){
    const key=(dog?8:0)+pattern*2+Number(near)
    if(!models.has(key)) models.set(key,(dog?jindo:chicken)(pattern,near))
    return models.get(key)
  }
  return {
    reset(){
      for(const mesh of pool) mesh.visible=false
    },
    draw(animal,t,near,range=0,clock=0){
      const {dog,pattern,size}=animal
      if(!material){
        material=new T.MeshLambertMaterial({map:atlas,vertexColors:true,side:T.DoubleSide})
        // Fade in the last six metres with an opaque screen-door pattern.
        // Keep depth writes and a single shared material for every coat.
        material.onBeforeCompile=shader=>{
          shader.vertexShader='varying float coverage;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
            #include <begin_vertex>
            coverage=1.-smoothstep(22.,28.,distance(cameraPosition.xz,modelMatrix[3].xz));
          `)
          shader.fragmentShader='varying float coverage;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
            #include <clipping_planes_fragment>
            if(coverage<1. && coverage<=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))) discard;
          `)
        }
        // Scene disposal traverses only the current LOD. Release the other
        // variants and the bone textures allocated by the WebGL renderer.
        material.addEventListener('dispose',()=>{
          for(const mesh of pool) mesh.skeleton.dispose()
          for(const model of models.values()) model.dispose()
        })
      }
      const model=geometry(dog,pattern,near)
      let mesh=pool.find(m=>!m.visible && m.userData.dog===dog)
      if(!mesh){
        mesh=rig(dog,model,material)
        mesh.userData.dog=dog
        pool.push(mesh)
        scene.add(mesh)
      }
      mesh.geometry=model
      mesh.visible=true
      mesh.position.set(animal.x,animal.y??0,-animal.d)
      mesh.rotation.set(0,PI-animal.heading,0,'YXZ')
      mesh.scale.setScalar(size)
      const fallen=animal.fellAt!=null
      animate(mesh,animal,fallen?animal.fellAt:t)
      shadows(mesh,animal,near&&!fallen,range)
      if(fallen){
        const fraction=smooth(saturate((clock-animal.fellAt)/(dog?.48:.31)))
        const roll=(animal.phase<3?-1:1)*fraction*PI/2
        const center=dog?.39:.23
        const height=dog?.14:.105
        mesh.rotation.z=roll
        mesh.position.y+=size*height*Math.abs(sin(roll))
        const sideways=center*size*sin(roll)
        mesh.position.x+=cos(mesh.rotation.y)*sideways
        mesh.position.z-=sin(mesh.rotation.y)*sideways
      }
    }
  }
}
