import * as T from 'three'
import {random} from './field.js'
import {light,smokeLight} from './shading.js'

// Tileable value noise. The second channel carries the large eddies used to
// warp the fine detail. Build it once, then scroll the two scales separately.
function turbulence(){
  const rng=random(721)
  const size=128
  const pixels=new Uint8Array(size*size*2)
  for(let cells=4;cells<=size;cells*=2){
    const grid=Float32Array.from({length:cells*cells},rng)
    const sample=(x,y)=>grid[(y%cells)*cells+x%cells]
    const mix=T.MathUtils.lerp
    const amplitude=112*(4/cells)**.72
    for(let y=0;y<size;y++) for(let x=0;x<size;x++){
      const u=x*cells/size,v=y*cells/size
      const i=Math.floor(u),j=Math.floor(v)
      const a=T.MathUtils.smoothstep(u-i,0,1),b=T.MathUtils.smoothstep(v-j,0,1)
      const value=mix(mix(sample(i,j),sample(i+1,j),a),mix(sample(i,j+1),sample(i+1,j+1),a),b)
      const k=2*(y*size+x)
      pixels[k]=Math.min(255,pixels[k]+amplitude*value)
      if(cells<=8) pixels[k+1]+=137*(4/cells)*value
    }
  }
  const texture=new T.DataTexture(pixels,size,size,T.RGFormat)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  return texture
}

// Persistent fires share the atmosphere's noise texture, but keep their own
// batch so a street of burning roofs can't exhaust the transient puff pool.
function burning(scene,options,fires,noise){
  const sources=fires.map((fire,i)=>({...fire,source:fire,seed:i*2.4+fire.d*.31}))
  const smokeCount=[5,8,12],flameCount=[3,5,7]
  const capacity=fires.length*(smokeCount[2]+1+flameCount[2])
  const geometry=new T.InstancedBufferGeometry()
  const plane=new T.PlaneGeometry()
  geometry.setIndex(plane.index)
  geometry.setAttribute('position',plane.attributes.position)
  function stream(name){
    const attr=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4)
    geometry.setAttribute(name,attr.setUsage(T.DynamicDrawUsage))
    return attr
  }
  const origins=stream('origin')
  // shape = width, height, opacity, kind (smoke encodes age as -1-age,
  // the additive halo is zero, a flame is positive).
  const shapes=stream('shape')
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,premultipliedAlpha:true,
    uniforms:{...light,noiseMap:{value:noise},time:{value:0},wind:{value:0}},
    vertexShader:`
      ${smokeLight}
      attribute vec4 origin,shape;
      uniform float wind;
      varying vec2 coord;
      varying float seed,opacity,kind;
      varying vec3 lit;
      void main(){
        lit=shape.w<0.?smokeLight(origin.xyz,cameraPosition):vec3(0.);
        coord=position.xy;
        seed=origin.w;
        opacity=shape.z;
        kind=shape.w;
        vec4 view=viewMatrix*vec4(origin.xyz,1.);
        if(kind>0.){
          coord.y+=.5;
          // Root each tongue in the fuel, lean downwind in world space.
          float h=shape.y*coord.y;
          view.xyz+=viewMatrix[1].xyz*h*.78;
          view.xyz+=viewMatrix[0].xyz*h*wind*.19;
          view.y+=h*.22;
          view.x+=coord.x*shape.x;
        }else{
          view.xy+=coord*shape.xy;
          if(kind<0.) opacity*=smoothstep(.4,1.75,-view.z);
        }
        opacity*=smoothstep(.08,.49,-view.z);
        gl_Position=projectionMatrix*view;
      }
    `,
    fragmentShader:`
      uniform sampler2D noiseMap;
      uniform float time;
      varying vec2 coord;
      varying float seed,opacity,kind;
      varying vec3 lit;
      void main(){
        vec3 light;
        float alpha;
        float absorption;
        if(kind>0.){
          float y=coord.y;
          vec2 uv=coord*vec2(.67,.72)+vec2(seed,-time*.51);
          vec2 flow=texture2D(noiseMap,uv).rg-vec2(.53,.4);
          float grain=texture2D(noiseMap,uv*2.13+flow*.38+vec2(.12*time,seed)).r-.53;
          // Rising folds widen at the foot, stretch and tear off at the tip.
          float x=coord.x+(.17+.55*y)*flow.y+grain*.085;
          float fuel=.88-1.1*y-2.69*abs(x)+flow.x*1.21+grain*.65;
          float edge=(1.-smoothstep(.36,.5,abs(coord.x)))*(1.-smoothstep(.79,1.,y));
          alpha=smoothstep(-.095,.24,fuel)*edge*smoothstep(.0,.09,y);
          float heat=clamp(fuel+.18*grain+.2,0.,1.);
          light=mix(vec3(.95,.041,.002),vec3(1.,.44,.016),smoothstep(.08,.74,heat));
          light=mix(light,vec3(1.,.95,.53),smoothstep(.56,1.,heat));
          // Burning gas outshines anything it lights.
          light*=1.1+1.5*heat*heat;
          absorption=.47+.33*heat;
        }else if(kind<0.){
          float age=-kind-1.;
          vec2 uv=coord*.82+vec2(seed-.08*age,-seed-.43*age);
          vec2 eddy=texture2D(noiseMap,uv).rg-vec2(.53,.4);
          float detail=texture2D(noiseMap,uv*2.46+eddy*.5+age*.21).r-.53;
          float r=length(coord);
          float cloud=.42-r+.49*eddy.x+.33*detail;
          alpha=smoothstep(-.09,.35,cloud)*(1.-smoothstep(.29,.5,r));
          // Dense soot shields the interior. Sky catches the thinner upper
          // folds while the underside picks up firelight near the source.
          float rim=clamp(.68-cloud+coord.y*.64+detail*.44,0.,1.);
          light=mix(vec3(.05,.045,.043),vec3(.5,.49,.485),rim*rim)*lit;
          light+=vec3(.6,.11,.016)*(1.-smoothstep(.0,.34,age+.45*coord.y));
          absorption=1.;
        }else{
          float r=length(coord);
          light=vec3(1.,.21,.023);
          alpha=exp(-r*r*19.)*(1.-smoothstep(.31,.5,r));
          absorption=0.;
        }
        gl_FragColor=vec4(light,absorption);
        #include <colorspace_fragment>
        gl_FragColor*=alpha*opacity;
      }
    `
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  scene.add(mesh)

  // One local light for the nearest fire. Fade before handing it to
  // another source, and keep the light count fixed as the camera moves.
  const lamp=new T.PointLight(0xff883c,0)
  scene.add(lamp)
  const {sin,cos}=Math
  const {smoothstep}=T.MathUtils
  let time=0
  return (dt,p,evening)=>{
    time+=dt*(options.still?.38:1)
    const billows=smokeCount[options.quality]
    const tongues=flameCount[options.quality]
    material.uniforms.time.value=time
    material.uniforms.wind.value=.66+.25*sin(time*.82)
    let count=0
    for(const f of sources) f.range=f.source.lit===false?Infinity:p?Math.hypot(p.x-f.x,p.d-f.d):0
    sources.sort((a,b)=>b.range-a.range)
    lamp.intensity=0
    // One that only shows its flames leaves the light to the next.
    const lit=sources.filter(f=>!f.dim),closest=lit.at(-1)
    const next=lit.at(-2)?.range??Infinity
    for(const f of sources){
      const {x,y,d,seed,range,embers}=f,size=f.size*(f.source.grow??1)
      if(range>=55 || !size) continue
      const haze=Math.exp(-((range*scene.fog.density)**2))*(1-smoothstep(range,41,55))
      const pulse=sin(7.7*time+seed)+.49*sin(13.6*time-seed)+.26*sin(23*time+seed)
      // Embers breathe with the wind. They have no flame to flicker.
      const power=embers?.3+.07*sin(.9*time+seed):1+pulse*(options.still?.026:.11)
      const far=f.far??10
      if(f===closest && range<far){
        // As the daylight fades, let the upper flame light faces around
        // the cookfire. Keep one lamp and the same flicker as the rain.
        const campLight=evening && size<1
        lamp.color.setHex(campLight?0xffa359:0xff883c)
        lamp.decay=campLight?1.55:2
        lamp.position.set(x,y+(campLight?1.51:.75)*size,-d)
        // Hung high to light the ground evenly. What glows is the fire.
        lamp.userData.above=(campLight?1.1:.35)*size
        lamp.distance=f.far?14:2.4+3.3*size
        lamp.intensity=(campLight?12:6.8)*size*power*(1-smoothstep(range,far/2,far))*smoothstep(next-range,0,2)
      }
      // Stagger the lifetimes so the plume is present on entry. Buoyancy
      // dominates near the base and the expanding curls drift downwind.
      const camp=size<1
      const duration=(camp?3.7:6.3)+.56*sin(seed)
      const density=Math.min(.86,(camp?.26:.62+.08*sin(seed))*9/billows)*haze*(f.source.smoke??1)
      for(let i=0;i<billows;i++){
        const age=(time/duration+i/billows+Math.abs(seed))%1
        const phase=seed+i*2.4
        const curl=sin(phase+age*6)
        // Integrate the gust since emission so a change in wind doesn't
        // swing the entire column at once.
        const elapsed=age*duration
        const travel=.66*elapsed+.25/.82*(cos((time-elapsed)*.82)-cos(time*.82))
        const drift=travel*(.29+age*1.16)
        const rise=.66+age*((camp?4.6:5.58)+.35*curl+.57*sin(seed))
        const width=size*(.62+age*4.9)*(.95+.17*sin(phase))
        const alpha=density*smoothstep(age,0,.21)*(1-smoothstep(age,.32,1))
        const offsetX=drift+size*(.18+age*.34)*curl
        const offsetZ=size*.32*cos(phase+age*4)
        origins.setXYZW(count,x+offsetX,y+rise*size,-d+offsetZ,phase)
        // The youngest smoke is lit red from below, and there is no fire under this.
        shapes.setXYZW(count++,width,width*1.21,alpha,-1-(embers?.3+.7*age:age))
      }
      if(f.cold) continue
      origins.setXYZW(count,x,y+.49*size,-d,seed)
      shapes.setXYZW(count++,size*3.45,size*3.1,.31*power*haze,0)
      if(embers) continue
      const surge=1+.09*sin(2.36*time+seed)+(camp?0:.15*sin(4.1*seed))
      for(let i=0;i<tongues;i++){
        const phase=seed+i*2.4
        const radius=size*.5*Math.sqrt(i/tongues)
        const flicker=sin(time*(5.1+.31*i)+phase)+.54*sin(10*time-phase*3)
        const height=(1.91-1.05*i/tongues+.21*flicker)*size*surge
        origins.setXYZW(count,x+cos(phase)*radius,y,-d+sin(phase)*radius,phase)
        shapes.setXYZW(count++,size*(1.03-.29*i/tongues),height,.84*haze,1)
      }
    }
    // Share the nearest fire's flicker and hand-off with the rain batch.
    scene.userData.rainLight?.set(lamp.position.x,lamp.position.y,lamp.position.z,lamp.intensity*.31)
    mesh.visible=count>0
    geometry.instanceCount=count
    origins.needsUpdate=shapes.needsUpdate=true
  }
}

// Billboards share one depth-sorted batch. A premultiplied fragment with
// zero output alpha adds light, so bursts can glow through their own smoke.
export function atmosphere(scene,options,fires=[],flashMap,elevation){
  const capacity=256
  const rng=random(806)
  const noise=turbulence()
  const updateFire=fires.length?burning(scene,options,fires,noise):null
  const geometry=new T.InstancedBufferGeometry()
  const plane=new T.PlaneGeometry()
  geometry.setIndex(plane.index)
  geometry.setAttribute('position',plane.attributes.position)
  geometry.setAttribute('uv',plane.attributes.uv)
  function stream(name){
    const attr=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4)
    geometry.setAttribute(name,attr.setUsage(T.DynamicDrawUsage))
    return attr
  }
  const centers=stream('centerAngle')
  const sizes=stream('sizePhase')
  const colors=stream('tint')
  const floors=new T.InstancedBufferAttribute(new Float32Array(capacity),1)
  geometry.setAttribute('floorHeight',floors.setUsage(T.DynamicDrawUsage))
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,premultipliedAlpha:true,
    uniforms:{...light,noiseMap:{value:noise},flashMap:{value:flashMap},density:{value:0}},
    vertexShader:`
      ${smokeLight}
      uniform float density;
      attribute vec4 centerAngle,sizePhase,tint;
      attribute float floorHeight;
      varying vec4 color;
      varying vec2 coord;
      varying float phase,glow,height;
      void main(){
        float a=centerAngle.w;
        vec2 offset=position.xy*sizePhase.xy;
        vec4 view=viewMatrix*vec4(centerAngle.xyz,1.);
        view.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*offset;
        height=dot(view.xyz,viewMatrix[1].xyz)+cameraPosition.y-floorHeight;
        gl_Position=projectionMatrix*view;
        coord=uv-.5;
        phase=sizePhase.z;
        glow=sizePhase.w;
        color=tint;
        // Smoke is lit. Flashes and sparks are the light.
        color.rgb*=glow>.5?vec3(3.2):smokeLight(centerAngle.xyz+vec3(0.,offset.y,0.),cameraPosition);
        float fog=view.z*density;
        color.a*=exp(-fog*fog)*smoothstep(.22,max(.74,.43*sizePhase.x),-view.z);
      }
    `,
    fragmentShader:`
      uniform sampler2D noiseMap,flashMap;
      varying vec4 color;
      varying vec2 coord;
      varying float phase,glow,height;
      void main(){
        float radius=length(coord);
        if(radius>.5) discard;
        float alpha=color.a*smoothstep(-.02,.11,height);
        vec3 light=color.rgb;
        if(glow>1.5){
          vec4 flash=texture2D(flashMap,coord+.5);
          light*=flash.rgb;
          alpha*=flash.a;
        }else{
          vec2 uv=coord+vec2(phase*.24,-phase*.43);
          vec2 eddy=texture2D(noiseMap,uv).rg-.5;
          float grain=texture2D(noiseMap,uv*1.91+eddy*.42+phase*.37).r;
          float cloud=.56*grain+.44*eddy.x+.22;
          if(glow>.5){
            float rim=radius*(1.53-.96*cloud);
            float hot=exp(-rim*rim*120.);
            light=mix(light,vec3(1.,.85,.52),hot);
            alpha*=(.76*hot+.49*exp(-rim*rim*21.))*(1.-smoothstep(.34,.5,radius));
          }else{
            float coverage=cloud+.46-1.63*radius;
            alpha*=smoothstep(.16,.85,coverage)*(1.-smoothstep(.28,.5,radius));
            light*=.58+.74*cloud+.46*coord.y;
          }
        }
        gl_FragColor=vec4(light,1.);
        #include <colorspace_fragment>
        gl_FragColor*=alpha;
        if(glow>.5) gl_FragColor.a=0.;
      }
    `
  })
  material.addEventListener('dispose',()=>noise.dispose())
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.visible=false
  scene.add(mesh)
  const particles=[]
  const banks=Array.from({length:36},()=>({
    x:rng()*52,z:rng()*52,y:.55+rng()*1.1,width:8+rng()*9,phase:rng()*24
  }))
  const mist=new T.Color(),rainColor=new T.Color(0xd1dae0)
  let windTime=0
  function puff(at,color,size,life,rise,spread,style={}){
    const {glow=false,flash,opacity=1,ambient=false,jet,speed=0,wide=1}=typeof style==='boolean'?{glow:style}:style
    // Leave headroom for short-lived events even among dense chimneys.
    const limit=options.quality?capacity-banks.length:96
    if(particles.length>=limit*(ambient?.63:1)) return
    particles.push({
      x:at.x,y:at.y??1.15,z:-at.d,color:new T.Color(color),size,life,rise,glow:flash?2:Number(glow),opacity,
      age:0,dx:(rng()-.5)*spread+(jet?jet.x*speed:0),dy:jet?jet.y*speed:0,
      dz:(rng()-.5)*spread+(jet?jet.z*speed:0),phase:rng()*13,
      wide,spin:wide>1?0:rng()-.5,angle:wide>1?0:rng()*Math.PI*2
    })
  }
  function update(dt,p,wetness,evening){
    updateFire?.(dt,p,evening)
    windTime+=dt
    const quiet=options.still
    const wind=.66+.25*Math.sin(windTime*.82)
    let count=0
    if(wetness>.01 && options.quality && p){
      mist.copy(rainColor)
      const n=options.quality===2?banks.length:25
      for(let i=0;i<n;i++){
        const b=banks[i]
        const x=b.x+windTime*.38
        const dx=x-p.x-52*Math.floor((x-p.x+26)/52)
        const dz=b.z+p.d-52*Math.floor((b.z+p.d+26)/52)
        const range=Math.hypot(dx,dz)
        if(range<7 || range>=26) continue
        const fade=T.MathUtils.smoothstep(range,7,14)*(1-T.MathUtils.smoothstep(range,20,26))
        const ground=elevation?.(p.x+dx,p.d-dz)??0
        floors.setX(count,ground)
        centers.setXYZW(count,p.x+dx,ground+b.y,dz-p.d,0)
        sizes.setXYZW(count,b.width,b.y*2.3,b.phase+windTime*.08,0)
        colors.setXYZW(count,mist.r,mist.g,mist.b,wetness*fade*(quiet?.05:.135))
        count++
      }
    }
    let alive=0
    for(const e of particles){
      e.age+=dt
      if(e.age>=e.life) continue
      const t=e.age/e.life
      const drag=Math.exp(-t*4)
      e.x+=dt*(e.dx*drag+(e.glow?0:wind*t))
      e.y+=dt*(e.rise*(.68+.62*drag)+e.dy*drag)
      e.z+=dt*e.dz*drag
      e.range=p?(e.x-p.x)**2+(e.z+p.d)**2:0
      particles[alive++]=e
    }
    particles.length=alive
    particles.sort((a,b)=>b.range-a.range)
    for(const e of particles){
      const t=e.age/e.life
      const scale=e.size*(e.glow?.91+.62*t:.35+1.45*Math.sqrt(t))
      const fade=e.glow?(1-t)**2:Math.min(1,t*14)*(1-t)**1.45
      const alpha=e.opacity*fade*(e.glow && quiet?.14:1)
      floors.setX(count,elevation?.(e.x,-e.z)??0)
      centers.setXYZW(count,e.x,e.y,e.z,e.angle+e.spin*t*1.65)
      sizes.setXYZW(count,scale*e.wide,scale*(e.glow?1:1.17)/Math.sqrt(e.wide),e.phase+t*.94,e.glow)
      colors.setXYZW(count,e.color.r,e.color.g,e.color.b,alpha)
      count++
    }
    mesh.visible=count>0
    geometry.instanceCount=count
    if(!count) return
    material.uniforms.density.value=scene.fog.density
    centers.needsUpdate=sizes.needsUpdate=colors.needsUpdate=true
    if(elevation) floors.needsUpdate=true
  }
  return {puff,update,clear(){particles.length=0},pass(dt){for(const e of particles) e.age+=dt}}
}

// Viewed nearly end-on, individual tongues of gas reach past a tight core.
// The same mipmapped texture serves the hands and the distant rifle batch.
export function flashTexture(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=192
  const ctx=canvas.getContext('2d')
  const rng=random(522)
  ctx.translate(96,96)
  function halo(radius,fill){
    const gradient=ctx.createRadialGradient(0,0,0,0,0,radius)
    gradient.addColorStop(0,fill)
    gradient.addColorStop(1,'rgba(255,100,10,0)')
    ctx.fillStyle=gradient
    ctx.fillRect(-radius,-radius,radius*2,radius*2)
  }
  halo(88,'rgba(255,98,12,.16)')
  ctx.globalCompositeOperation='lighter'
  for(let i=0;i<11;i++){
    ctx.save()
    ctx.rotate(i*2.4+rng()*1.3)
    const length=24+rng()*55
    const width=.12+rng()*.56
    for(let j=0;j<12;j++){
      const t=j/12
      ctx.translate(length/12,(rng()-.5)*6)
      ctx.save()
      ctx.scale(1,width)
      ctx.globalAlpha=.72-.46*t
      halo((13+rng()*14)*(1-.69*t),t<.32?'#ffd990':'#ff791c')
      ctx.restore()
    }
    ctx.restore()
  }
  halo(21,'#fffbd3')
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  return texture
}
