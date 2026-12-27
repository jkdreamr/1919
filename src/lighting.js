import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'
import {directGrade,gradeShader} from './tone.js'
import {moonlight} from './moonlight.js'

// Air per chapter. haze: density near the ground, falloff per metre of
// height, distance before it begins, and its ceiling. tint is the shaded side,
// glow the side facing the sun. beam colours the lit dust in the shafts.
const air=[
  {haze:[.0045,.24,10,.46],tint:[.62,.66,.64],glow:[1.05,.8,.5],beam:[1.,.75,.44],rays:.34},
  {haze:[.004,.22,12,.4],tint:[.72,.76,.8],glow:[1.,.9,.74],beam:[1.,.85,.62],rays:.17},
  {haze:[.012,.5,6,.3],tint:[.02,.026,.036],glow:[.02,.026,.036],beam:[.37,.56,.8],rays:.6},
  {haze:[.017,.32,6,.72],tint:[.27,.27,.275],glow:[.46,.37,.3],beam:[.72,.6,.5],rays:.1},
  {haze:[.007,.17,14,.6],tint:[.5,.58,.62],glow:[1.05,.82,.52],beam:[1.,.78,.47],rays:.27},
  {haze:[.0098,.13,13,.74],tint:[.42,.455,.465],glow:[.95,.82,.64],beam:[1.,.88,.68],rays:.25},
  {haze:[.012,.23,8,.66],tint:[.19,.197,.212],glow:[.42,.34,.31],beam:[.6,.5,.44],rays:.07},
  {haze:[.012,.2,8,.6],tint:[.075,.085,.12],glow:[.3,.16,.095],beam:[.5,.28,.18],rays:.05},
  {haze:[.009,.2,12,.5],tint:[.02,.028,.046],glow:[.075,.1,.16],beam:[.34,.46,.75],rays:.2},
  {haze:[.012,.2,12,.62],tint:[.15,.17,.225],glow:[.6,.29,.2],beam:[.9,.5,.32],rays:.12}
]

const fullscreen=`
  varying vec2 coord;
  void main(){
    coord=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }
`

// Integrate sunlight through the actual scene shadows. Reconstructing the
// viewing ray in light space makes each step just an offset and a depth read.
function sunbeams(renderer,camera,depthTexture){
  const volume=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType})
  const steps={value:24}
  const uniforms={
    sceneDepth:{value:depthTexture},
    lightDepth:{value:null},
    lightFromEye:{value:new T.Matrix4()},
    lens:{value:camera.projectionMatrixInverse},
    sun:{value:new T.Vector3()},
    eyeToWorld:{value:camera.matrixWorld},
    clock:{value:0},
    clip:{value:new T.Vector2(camera.near,camera.far)}
  }
  const reconstruct=`
      uniform sampler2D sceneDepth;
      uniform mat4 lens;
      uniform vec2 clip;
      varying vec2 coord;
      vec3 viewRay(){
        return (lens*vec4(coord*2.-1.,1.,1.)).xyz;
      }
      float viewDepth(){
        float z=texture2D(sceneDepth,coord).r;
        return clip.x*clip.y/mix(clip.y,clip.x,z);
      }
      float grain(){
        return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
      }
  `
  const pass=fragmentShader=>new FullScreenQuad(new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms,defines:{STEPS:24},vertexShader:fullscreen,fragmentShader
  }))
  const scatter=pass(`
      #include <packing>
      ${reconstruct}
      uniform sampler2D lightDepth;
      uniform mat4 lightFromEye;
      uniform vec3 sun;
      void main(){
        vec3 ray=viewRay();
        float reach=min(38.,viewDepth()*length(ray));
        vec3 direction=normalize(ray);
        vec3 stepLight=mat3(lightFromEye)*direction*(reach/float(STEPS));
        vec3 probe=lightFromEye[3].xyz+stepLight*grain();
        float lit=0.;
        for(int i=0;i<STEPS;i++){
          float blocker=unpackRGBAToDepth(texture2D(lightDepth,probe.xy));
          vec2 edge=abs(probe.xy-.5);
          float valid=1.-smoothstep(.42,.5,max(edge.x,edge.y));
          lit+=mix(.36,step(probe.z,blocker),valid);
          probe+=stepLight;
        }
        float front=max(0.,dot(direction,sun));
        float glow=.066+.49*pow(front,10.)+.44*pow(front,80.);
        gl_FragColor=vec4(glow*lit*(1.-exp(-reach*.064))/float(STEPS),0.,0.,1.);
      }
  `)
  const cells=pass(`
      ${reconstruct}
      uniform mat4 eyeToWorld;
      uniform float clock;
      ${moonlight}
      void main(){
        vec3 ray=viewRay();
        float reach=min(26.,viewDepth()*length(ray));
        vec3 direction=mat3(eyeToWorld)*normalize(ray);
        vec3 eye=eyeToWorld[3].xyz;
        // Finer steps near the eye, where the bar shadows are resolvable.
        float lit=0.,noise=grain();
        for(int i=0;i<STEPS;i++){
          float t=(float(i)+noise)/float(STEPS);
          vec3 p=eye+direction*reach*t*t;
          // Dust hangs in the lower half of the beam and thins under the roof.
          lit+=moonShaft(p,.0)*(1.1-.2*p.y)*(.55+.45*sin(p.x*2.3+p.y*3.1+clock*.21)*sin(p.z*1.9-p.y*2.2-clock*.16)+.35)*exp(-reach*t*t*.045)*2.*t*reach;
        }
        float phase=.62+.38*pow(max(0.,dot(direction,moonDirection(eye+direction*3.))),3.);
        gl_FragColor=vec4(min(1.,lit*phase*.34/float(STEPS)),0.,0.,1.);
      }
  `)
  return {
    texture:volume.texture,
    release(){
      volume.dispose()
      for(const quad of [scatter,cells]){
        quad.material.dispose()
        quad.dispose()
      }
    },
    resize(width,height,quality){
      const scale=[4,4,3,2][quality]
      const samples=[24,24,32,48][quality]
      if(steps.value!==samples){
        steps.value=samples
        for(const quad of [scatter,cells]){
          quad.material.defines.STEPS=samples
          quad.material.needsUpdate=true
        }
      }
      volume.setSize(Math.ceil(width/scale),Math.ceil(height/scale))
    },
    render(light,indoors,clock){
      uniforms.clock.value=clock
      renderer.setRenderTarget(volume)
      if(indoors){
        cells.render(renderer)
        return
      }
      uniforms.lightDepth.value=light.shadow.map.texture
      uniforms.lightFromEye.value.multiplyMatrices(light.shadow.matrix,camera.matrixWorld)
      uniforms.sun.value.subVectors(light.position,light.target.position).transformDirection(camera.matrixWorldInverse)
      scatter.render(renderer)
    }
  }
}

// A restrained bloom from values above white, and a one-pixel light meter
// that lets the eye settle between a dark room and the yard. Both stay on the
// GPU, so there is no readback.
// Degenerate normals can shade to NaN, which a float target keeps and a blur
// or running average would then spread over the whole frame.
const finite=`
  vec3 finite(vec3 c,float limit){
    return any(isnan(c))||any(isinf(c))?vec3(0.):clamp(c,0.,limit);
  }
`

// The batched foot shadows divide by a pose that can be undefined for actors
// still waiting off screen. An 8-bit target hid that. A float one would not.
function guardShades(scene){
  for(const {material} of scene.children){
    if(!material?.isShaderMaterial || material.blending!==T.CustomBlending || material.userData.guarded) continue
    material.userData.guarded=true
    const end=material.fragmentShader.lastIndexOf('}')
    material.fragmentShader=material.fragmentShader.slice(0,end)+`
      if(isnan(gl_FragColor.a)) discard;
      gl_FragColor.a=clamp(gl_FragColor.a,0.,1.);
    }`
    material.needsUpdate=true
  }
}

function response(renderer,source){
  const options={depthBuffer:false,type:T.HalfFloatType}
  const wide=[0,1,2,3].map(()=>new T.WebGLRenderTarget(1,1,options))
  const meters=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{...options,minFilter:T.NearestFilter,magFilter:T.NearestFilter}))
  const uniforms={image:{value:null},offset:{value:new T.Vector2()},threshold:{value:0},previous:{value:null},settle:{value:1}}
  const pass=fragmentShader=>new FullScreenQuad(new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms,vertexShader:fullscreen,fragmentShader
  }))
  const blur=pass(`
    ${finite}
    uniform sampler2D image;
    uniform vec2 offset;
    uniform float threshold;
    varying vec2 coord;
    vec3 tap(vec2 uv){
      vec3 c=finite(texture2D(image,uv).rgb,6.);
      float peak=max(c.r,max(c.g,c.b));
      return c*(threshold>0.?smoothstep(threshold,threshold*2.2,peak):1.);
    }
    void main(){
      vec3 total=tap(coord)*.227;
      total+=(tap(coord+offset*1.385)+tap(coord-offset*1.385))*.3162;
      total+=(tap(coord+offset*3.231)+tap(coord-offset*3.231))*.0703;
      gl_FragColor=vec4(total,1.);
    }
  `)
  const meter=pass(`
    ${finite}
    uniform sampler2D image,previous;
    uniform float settle;
    void main(){
      float total=0.,weight=0.;
      for(int y=0;y<9;y++) for(int x=0;x<13;x++){
        vec2 uv=(vec2(x,y)+.5)/vec2(13.,9.);
        vec2 off=uv-.5;
        float w=exp(-dot(off,off)*5.);
        total+=w*log(.012+dot(finite(texture2D(image,uv).rgb,2.),vec3(.2126,.7152,.0722)));
        weight+=w;
      }
      float before=texture2D(previous,vec2(.5)).r;
      float now=total/weight;
      gl_FragColor=vec4(settle>=1.?now:mix(before,now,settle),0.,0.,1.);
    }
  `)
  let current=0
  return {
    glow:wide[1].texture,
    veil:wide[3].texture,
    get meter(){return meters[current].texture},
    release(){
      for(const target of [...wide,...meters]) target.dispose()
      for(const quad of [blur,meter]){
        quad.material.dispose()
        quad.dispose()
      }
    },
    resize(width,height,active){
      wide.forEach((target,i)=>{
        const scale=i<2?4:12
        if(active) target.setSize(Math.ceil(width/scale),Math.ceil(height/scale))
        else target.setSize(1,1)
      })
    },
    render(settle,bloom){
      uniforms.image.value=source.texture
      uniforms.previous.value=meters[current].texture
      uniforms.settle.value=settle
      current=1-current
      renderer.setRenderTarget(meters[current])
      meter.render(renderer)
      if(!bloom) return
      let input=source
      for(let i=0;i<4;i++){
        const output=wide[i]
        uniforms.image.value=input.texture
        uniforms.threshold.value=i===0?.92:0
        uniforms.offset.value.set(i%2?0:1/output.width,i%2?1/output.height:0)
        renderer.setRenderTarget(output)
        blur.render(renderer)
        input=output
      }
    }
  }
}

const sceneDepth=`
  uniform sampler2D depthMap;
  uniform vec2 pixel,clip;
  uniform float focal;
  uniform mat4 inverseLens;
  uniform vec3 groundNormal;
  float depthAt(vec2 uv){
    float d=texture2D(depthMap,uv).r;
    return clip.x*clip.y/mix(clip.y,clip.x,d);
  }
`

// High quality only. Estimate visibility of the sky and key light at half
// resolution. Store linear depth alongside it for the edge-aware resolve.
const contacts=`
  #include <packing>
  ${sceneDepth}
  uniform vec3 sunDirection;
  float slope(vec2 uv,float z,vec2 offset){
    float right=depthAt(uv+offset)-z;
    float left=z-depthAt(uv-offset);
    return abs(right)<abs(left)?right:left;
  }
  void main(){
    vec2 origin=2.*floor(gl_FragCoord.xy);
    vec2 uv=(origin+.5)*pixel;
    float z=depthAt(uv);
    if(z>=32.){
      gl_FragColor=vec4(1.,1.,.75,1.);
      return;
    }
    // On silhouettes use the neighbour on the same surface. Differentiating
    // the perspective ray as well as depth keeps receding floors level.
    vec3 ray=(inverseLens*vec4(uv*2.-1.,1.,1.)).xyz;
    vec2 gradient=vec2(slope(uv,z,vec2(pixel.x,0.)),slope(uv,z,vec2(0.,pixel.y)));
    float unit=z/focal;
    vec3 normal=normalize(vec3(gradient,unit+dot(gradient,ray.xy)));
    // Broaden the penumbra on floors and tables, keeping a smaller
    // neighbourhood for fine detail such as clothing folds.
    float up=dot(normal,groundNormal);
    float spread=smoothstep(.45,.95,up);
    float radius=clamp(mix(.19,.275,spread)/unit,5.,48.);
    float reach=mix(.26,.39,spread);
    // Rotate a golden-angle spiral between neighbours to avoid rings.
    float angle=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
    vec2 dir=vec2(cos(angle),sin(angle));
    mat2 turn=mat2(-.73737,.67549,-.67549,-.73737);
    vec3 key=.5*sunDirection+.27*groundNormal;
    vec2 edge=vec2(textureSize(depthMap,0)-1)-origin;
    float shade=0.;
    for(int i=0;i<TAPS;i++){
      float t=(float(i)+.5)/float(TAPS);
      // Use the sampled texel centre for the angular test, including
      // clamped taps at the edge of the screen.
      vec2 tap=clamp(floor(dir*(1.5+(radius-1.5)*t*t)+.5),-origin,edge);
      float depth=depthAt(uv+tap*pixel);
      vec3 delta=ray*(depth-z)+vec3(tap*(depth/focal),0.);
      float dist2=dot(delta,delta);
      vec3 toward=delta*inversesqrt(max(dist2,1e-8));
      float horizon=max(dot(normal,toward)-.065,0.);
      float range=max(1.-dist2/(reach*reach),0.);
      shade+=horizon*range*range*(1.+dot(toward,key));
      dir=turn*dir;
    }
    float fill=.084*up+.071*dot(normal,sunDirection)-.052;
    float occlusion=min(.68,shade*mix(.17,.24,spread)*(16./float(TAPS)));
    gl_FragColor=vec4(packDepthToRG(z/32.),.75+fill-occlusion,1.);
  }
`

// Shade the world before drawing the hands. The view model has its own lens
// and depth range, so its depth must never enter the scene reconstruction.
export function lighting(renderer,camera){
  const target=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1),
    colorSpace:T.SRGBColorSpace
  })
  directGrade(renderer)
  const rays=sunbeams(renderer,camera,target.depthTexture)
  const eye=response(renderer,target)
  // Keep the depth filters and highlights on the same pixel grid as the
  // world. Only the inexpensive final copy runs at canvas resolution.
  const resolved=new T.WebGLRenderTarget(1,1,{depthBuffer:false,colorSpace:T.SRGBColorSpace})
  const present=new FullScreenQuad(new T.MeshBasicMaterial({
    map:resolved.texture,depthTest:false,depthWrite:false,toneMapped:false
  }))
  let upscale=false
  let warmed=false
  let adaptive=false
  const ambient=new T.WebGLRenderTarget(1,1,{
    depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter
  })
  const uniforms={
    image:{value:target.texture},
    contactMap:{value:ambient.texture},
    rays:{value:rays.texture},
    rayPower:{value:0},
    blur:{value:new T.Vector2()},
    depthMap:{value:target.depthTexture},
    lens:{value:camera.projectionMatrix},
    inverseLens:{value:camera.projectionMatrixInverse},
    groundNormal:{value:new T.Vector3()},
    sunDirection:{value:new T.Vector3()},
    eyeHeight:{value:0},
    pixel:{value:new T.Vector2()},
    clip:{value:new T.Vector2(camera.near,camera.far)},
    focal:{value:1},
    glow:{value:eye.glow},
    veil:{value:eye.veil},
    meter:{value:null},
    chapter:{value:0},
    clock:{value:0},
    eyeToWorld:{value:camera.matrixWorld},
    sunWorld:{value:new T.Vector3()},
    sunPower:{value:1},
    haze:{value:new T.Vector4()},
    hazeTint:{value:new T.Vector3()},
    hazeGlow:{value:new T.Vector3()},
    beamTint:{value:new T.Vector3()}
  }
  let last=-1,lastClock=0,guarded=null
  // Every pass sees one air at a time. Dusk and dawn arrive by degrees, so
  // the haze follows them while the grade changes over halfway.
  const lit=new T.Vector3(),thick=new T.Vector4()
  function setAir(index,{look=index,night=0,dawn=0}){
    const day=air[look===7?7:index]
    const blend=(target,name,v)=>{
      target.fromArray(day[name])
      if(night) target.lerp(v.fromArray(air[8][name]),night)
      if(dawn) target.lerp(v.fromArray(air[9][name]),dawn)
    }
    blend(uniforms.haze.value,'haze',thick)
    blend(uniforms.hazeTint.value,'tint',lit)
    blend(uniforms.hazeGlow.value,'glow',lit)
    blend(uniforms.beamTint.value,'beam',lit)
    uniforms.rayPower.value=day.rays+(air[8].rays-day.rays)*night+(air[9].rays-day.rays)*dawn
    uniforms.chapter.value=look
  }
  const visibility=new FullScreenQuad(new T.ShaderMaterial({
    depthTest:false,depthWrite:false,toneMapped:false,uniforms,
    defines:{TAPS:16},vertexShader:fullscreen,fragmentShader:contacts
  }))
  const screen=new FullScreenQuad(new T.ShaderMaterial({
    depthTest:false,depthWrite:false,toneMapped:false,uniforms,
    defines:{CONTACT_SHADING:0,BLOOM:0},
    vertexShader:fullscreen,
    fragmentShader:`
      ${sceneDepth}
      uniform sampler2D image,rays;
      uniform mat4 lens;
      uniform float eyeHeight;
      uniform vec2 blur;
      uniform float rayPower;
      uniform sampler2D glow,veil,meter;
      uniform mat4 eyeToWorld;
      uniform vec4 haze;
      uniform vec3 hazeTint,hazeGlow,beamTint,sunWorld;
      uniform float clock,sunPower;
      uniform int chapter;
      varying vec2 coord;
      ${finite}
      ${gradeShader}
      ${moonlight}
      float hash(vec2 p){
        return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85);
      }
      float drift(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f*=f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
      }
      // Fog settles in the valley floor. Integrate its exponential falloff
      // along the ray, then break it up with two slow layers of drift.
      vec3 groundMist(vec3 color,vec3 ray,float z){
        vec3 path=mat3(eyeToWorld)*ray*min(z,150.);
        float reach=length(path);
        float fall=path.y*haze.y;
        float height=max(0.,eyeToWorld[3].y)*haze.y;
        float column=exp(-height)*(abs(fall)>.001?(1.-exp(-fall))/fall:1.);
        vec3 heading=path/reach;
        vec2 bank=eyeToWorld[3].xz+heading.xz*min(reach,46.);
        float cloud=.62*drift(bank*.085+vec2(clock*.045,clock*.021))+.38*drift(bank*.24-vec2(clock*.07,0.));
        float amount=(1.-exp(-max(0.,reach-haze.z)*haze.x*column*(.45+1.1*cloud)))*haze.w;
        float facing=max(0.,dot(heading,sunWorld));
        vec3 light=mix(hazeTint,hazeGlow*sunPower,.12+.5*pow(facing,3.)+.38*pow(facing,18.));
        return mix(color,light,amount);
      }
      // Light arriving through the cell windows. Only the shaded colour is
      // available here, so recover a rough reflectance from it.
      vec3 windowLight(vec3 color,vec3 ray,float z){
        vec3 point=(eyeToWorld*vec4(ray*z,1.)).xyz;
        float lit=moonShaft(point,.004*z);
        if(lit<.004) return color;
        float right=depthAt(coord+vec2(pixel.x,0.))-z,left=z-depthAt(coord-vec2(pixel.x,0.));
        float above=depthAt(coord+vec2(0.,pixel.y))-z,below=z-depthAt(coord-vec2(0.,pixel.y));
        vec2 slope=vec2(abs(right)<abs(left)?right:left,abs(above)<abs(below)?above:below);
        float unit=z/focal;
        vec3 normal=mat3(eyeToWorld)*normalize(vec3(slope,unit+dot(slope,ray.xy)));
        float facing=max(0.,dot(normal,moonDirection(point)));
        float light=dot(color,vec3(.2126,.7152,.0722));
        vec3 albedo=mix(vec3(light),color,.45)/(light+.055)*(.03+.95*light);
        return color+albedo*vec3(.62,.83,1.12)*lit*facing*6.;
      }
      // Trace only on puddles. Misses and offscreen rays retain the sky
      // already shaded by the ground material.
      vec3 reflection(vec3 base,float weight,float z){
        vec3 point=(inverseLens*vec4(coord*2.-1.,1.,1.)).xyz*z;
        if(abs(dot(point,groundNormal)+eyeHeight)>.035) return base;
        vec3 ray=reflect(normalize(point),groundNormal);
        float previous=0.;
        for(int i=0;i<14;i++){
          float stepSize=.09+.017*float(i*i);
          float travel=previous+stepSize;
          vec3 samplePoint=point+ray*travel;
          vec4 projected=lens*vec4(samplePoint,1.);
          vec2 uv=.5+.5*projected.xy/projected.w;
          vec2 edge=abs(uv-.5);
          if(projected.w<=0. || max(edge.x,edge.y)>.5) break;
          float gap=projected.w-depthAt(uv);
          if(gap>0.){
            if(gap>stepSize+.18) break;
            // Narrow the crossing to avoid streaks at the feet of actors.
            for(int j=0;j<3;j++){
              float mid=(previous+travel)*.5;
              projected=lens*vec4(point+ray*mid,1.);
              vec2 probe=.5+.5*projected.xy/projected.w;
              if(projected.w>=depthAt(probe)){
                travel=mid;
                uv=probe;
              }else previous=mid;
            }
            float fade=1.-smoothstep(.41,.5,max(edge.x,edge.y));
            fade*=1.-smoothstep(6.,14.,travel);
            vec2 spread=pixel*(1.+.24*travel);
            vec3 reflected=texture2D(image,uv).rgb*.5+
              (texture2D(image,uv+spread).rgb+texture2D(image,uv-spread).rgb)*.25;
            return mix(base,reflected,weight*fade);
          }
          previous=travel;
        }
        return base;
      }
      #if CONTACT_SHADING
      #include <packing>
      uniform sampler2D contactMap;
      float contactLight(float z){
        if(z>=32.) return 1.;
        vec2 grid=(gl_FragCoord.xy-.5)*.5;
        vec2 centre=floor(grid+.5);
        vec2 texel=1./vec2(textureSize(contactMap,0));
        // Reject unrelated geometry. A small neutral weight leaves thin
        // silhouettes alone when none of the coarse samples match.
        float tolerance=.035+.022*z;
        float total=0.,weight=.08;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
          vec2 tap=centre+vec2(x,y);
          vec3 data=texture2D(contactMap,(tap+.5)*texel).rgb;
          float gap=(unpackRGToDepth(data.rg)*32.-z)/tolerance;
          vec2 delta=tap-grid;
          float w=max(0.,1.-.36*dot(delta,delta)-gap*gap);
          total+=w*(data.b-.75);
          weight+=w;
        }
        return 1.+(total/weight)*(1.-smoothstep(12.,32.,z));
      }
      #else
      // Paired depth differences cancel the gradient on sloping surfaces.
      // Limit the influence of foreground edges to a small physical radius.
      float shelter(float z,vec2 direction,float radius){
        vec2 offset=pixel*direction*radius;
        float a=z-depthAt(coord+offset);
        float b=z-depthAt(coord-offset);
        float unit=z*radius/focal;
        float range=.16+unit*1.8;
        float edge=1.-smoothstep(range*.45,range,max(abs(a),abs(b)));
        return smoothstep(unit*.13,unit*1.12,a+b)*edge;
      }
      #endif
      void main(){
        float z=depthAt(coord);
        #if !CONTACT_SHADING
        float r=clamp(focal*.09/z,2.,12.);
        float shade=0.;
        #endif
        vec3 bright=vec3(0.);
        vec3 nearColor=vec3(0.);
        vec2 dir=vec2(1.,0.);
        mat2 rotate=mat2(.7071,.7071,-.7071,.7071);
        for(int i=0;i<4;i++){
          #if !CONTACT_SHADING
          shade+=shelter(z,dir,r)+shelter(z,dir,1.65);
          #endif
          vec2 stepUV=dir*pixel;
          nearColor+=finite(texture2D(image,coord+stepUV).rgb,40.)+finite(texture2D(image,coord-stepUV).rgb,40.);
          vec2 spread=stepUV*(5.+float(i)*2.);
          bright+=max(vec3(0.),finite(texture2D(image,coord+spread).rgb,40.)-.58);
          bright+=max(vec3(0.),finite(texture2D(image,coord-spread).rgb,40.)-.58);
          dir=rotate*dir;
        }
        vec4 surface=texture2D(image,coord);
        vec3 color=any(isnan(surface.rgb))?nearColor*.125:finite(surface.rgb,40.);
        vec3 detail=color-nearColor*.125;
        #if CONTACT_SHADING
        // Keep fine fabric and wood detail without etching bright outlines.
        color+=max(-.22*color,detail*.25/(1.+abs(detail)*32.));
        #else
        color+=clamp(detail,-.032,.032)*.36;
        #endif
        vec3 ray=(inverseLens*vec4(coord*2.-1.,1.,1.)).xyz;
        if(surface.a<.98 && z<24.) color=reflection(color,1.-surface.a,z);
        #if CONTACT_SHADING
        color*=contactLight(z);
        #else
        color*=(1.-shade*.074*(1.-smoothstep(12.,32.,z)));
        #endif
        if(chapter==2) color=windowLight(color,ray,z);
        color=groundMist(color,ray,z);
        #if BLOOM
        color+=texture2D(glow,coord).rgb*.05+texture2D(veil,coord).rgb*.045;
        #else
        color+=bright*.013;
        #endif
        if(rayPower>0.){
          vec2 crossOffset=vec2(blur.x,-blur.y);
          float scatter=texture2D(rays,coord).r*2.;
          scatter+=texture2D(rays,coord+blur).r+texture2D(rays,coord-blur).r;
          scatter+=texture2D(rays,coord+crossOffset).r+texture2D(rays,coord-crossOffset).r;
          // A second, wider ring hides the dither of the marching steps.
          vec2 wideX=vec2(blur.x*2.7,0.),wideY=vec2(0.,blur.y*2.7);
          scatter=scatter*.45+.825*(texture2D(rays,coord+wideX).r+texture2D(rays,coord-wideX).r+
            texture2D(rays,coord+wideY).r+texture2D(rays,coord-wideY).r);
          // Preserve silhouettes in the foreground. Blend toward the
          // colour of sunlit dust as the illuminated path grows longer.
          float dust=scatter*(rayPower/6.)*smoothstep(.6,4.,z);
          if(chapter==2) color+=beamTint*dust;
          else color=mix(color,beamTint*(.55+.45*sunPower),min(.6,dust));
        }
        // Open up a little in the dark and close down in the light, by less
        // than half a stop, so each chapter keeps its own key.
        float adaptation=exp(clamp((-1.95-texture2D(meter,vec2(.5)).r)*.17,-.2,.26));
        color=chapterGrade(color,chapter,adaptation);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
        // Slow gradients in fog and night skies band without a little noise.
        gl_FragColor.rgb+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))))-.5)/255.;
      }
    `
  }))
  return {
    release(){
      warmed=false
      last=-1
      guarded=null
      eye.release()
      rays.release()
      resolved.dispose()
      present.material.dispose()
      target.dispose()
      ambient.dispose()
      visibility.material.dispose()
      screen.material.dispose()
    },
    resize(width,height,quality,auto){
      // High and Ultra keep light above white for the shoulder and bloom.
      const deep=quality>=2 && (renderer.extensions.has('EXT_color_buffer_float') ||
        renderer.extensions.has('EXT_color_buffer_half_float'))
      const samples=deep?4:2
      const type=deep?T.HalfFloatType:T.UnsignedByteType
      if(target.samples!==samples || target.texture.type!==type || !quality) target.dispose()
      target.samples=samples
      target.texture.type=type
      target.texture.colorSpace=deep?T.NoColorSpace:T.SRGBColorSpace
      const contact=deep?1:0
      const taps=quality===3?28:16
      if(screen.material.defines.CONTACT_SHADING!==contact){
        warmed=false
        screen.material.defines.CONTACT_SHADING=screen.material.defines.BLOOM=contact
        screen.material.needsUpdate=true
        if(!contact) ambient.dispose()
      }
      if(visibility.material.defines.TAPS!==taps){
        visibility.material.defines.TAPS=taps
        visibility.material.needsUpdate=true
      }
      eye.resize(width,height,deep)
      const canvas=renderer.domElement
      adaptive=auto
      upscale=adaptive && (width!==canvas.width || height!==canvas.height)
      if(upscale) resolved.setSize(width,height)
      else resolved.setSize(1,1)
      if(!quality) return
      if(contact) ambient.setSize(Math.ceil(width/2),Math.ceil(height/2))
      target.setSize(width,height)
      rays.resize(width,height,quality)
      const spread=[3.6,3.6,3.1,2.1][quality]
      uniforms.blur.value.set(spread/width,spread/height)
      uniforms.pixel.value.set(1/width,1/height)
    },
    render(scene,index,sun){
      if(target.texture.type===T.HalfFloatType && guarded!==scene){
        guardShades(scene)
        guarded=scene
      }
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene,camera)
      const {clock=0,sunlight=1}=scene.userData.air||{}
      setAir(index,scene.userData.air||{})
      uniforms.clock.value=clock
      uniforms.sunPower.value=sunlight
      uniforms.sunWorld.value.subVectors(sun.position,sun.target.position).normalize()
      if(index!==2 && !sun.shadow.map) uniforms.rayPower.value=0
      if(uniforms.rayPower.value) rays.render(sun,index===2,clock)
      const settle=last===index?1-Math.exp(-Math.max(0,Math.min(.1,clock-lastClock))*1.7):1
      last=index
      lastClock=clock
      eye.render(settle,screen.material.defines.BLOOM)
      uniforms.meter.value=eye.meter
      uniforms.focal.value=target.height*camera.projectionMatrix.elements[5]*.5
      uniforms.groundNormal.value.set(0,1,0).transformDirection(camera.matrixWorldInverse)
      if(screen.material.defines.CONTACT_SHADING){
        uniforms.sunDirection.value.subVectors(sun.position,sun.target.position).transformDirection(camera.matrixWorldInverse)
        renderer.setRenderTarget(ambient)
        visibility.render(renderer)
      }
      uniforms.eyeHeight.value=camera.position.y+.015
      // Three compiles different output encodings for the canvas and a
      // texture. Exercise both on the first Auto frame so neither a drop
      // nor recovery has to compile in the middle of play.
      const warm=adaptive && !warmed
      if(upscale || warm){
        renderer.setRenderTarget(resolved)
        screen.render(renderer)
      }
      renderer.setRenderTarget(null)
      renderer.clear()
      if(warm){
        const alternate=upscale?screen:present
        alternate.render(renderer)
        warmed=true
      }
      const output=upscale?present:screen
      output.render(renderer)
    }
  }
}
