import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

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
  const volume=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const uniforms={
    sceneDepth:{value:depthTexture},
    lightDepth:{value:null},
    lightFromEye:{value:new T.Matrix4()},
    lens:{value:camera.projectionMatrixInverse},
    sun:{value:new T.Vector3()},
    clip:{value:new T.Vector2(camera.near,camera.far)}
  }
  const scatter=new FullScreenQuad(new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms,vertexShader:fullscreen,
    fragmentShader:`
      #include <packing>
      uniform sampler2D sceneDepth,lightDepth;
      uniform mat4 lens,lightFromEye;
      uniform vec3 sun;
      uniform vec2 clip;
      varying vec2 coord;
      void main(){
        vec3 ray=(lens*vec4(coord*2.-1.,1.,1.)).xyz;
        float z=texture2D(sceneDepth,coord).r;
        float viewDepth=clip.x*clip.y/mix(clip.y,clip.x,z);
        float reach=min(32.,viewDepth*length(ray));
        vec3 direction=normalize(ray);
        vec3 stepLight=mat3(lightFromEye)*direction*(reach/24.);
        float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
        vec3 probe=lightFromEye[3].xyz+stepLight*noise;
        float lit=0.;
        for(int i=0;i<24;i++){
          float blocker=unpackRGBAToDepth(texture2D(lightDepth,probe.xy));
          vec2 edge=abs(probe.xy-.5);
          float valid=1.-smoothstep(.42,.5,max(edge.x,edge.y));
          lit+=mix(.36,step(probe.z,blocker),valid);
          probe+=stepLight;
        }
        float front=max(0.,dot(direction,sun));
        float glow=.066+.49*pow(front,10.)+.44*pow(front,80.);
        gl_FragColor=vec4(glow*lit*(1.-exp(-reach*.064))/24.,0.,0.,1.);
      }
    `
  }))
  return {
    texture:volume.texture,
    release(){
      volume.dispose()
      scatter.material.dispose()
      scatter.dispose()
    },
    resize(width,height,quality){
      const scale=quality===2?3:4
      volume.setSize(Math.ceil(width/scale),Math.ceil(height/scale))
    },
    render(light){
      uniforms.lightDepth.value=light.shadow.map.texture
      uniforms.lightFromEye.value.multiplyMatrices(light.shadow.matrix,camera.matrixWorld)
      uniforms.sun.value.subVectors(light.position,light.target.position).transformDirection(camera.matrixWorldInverse)
      renderer.setRenderTarget(volume)
      scatter.render(renderer)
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
    for(int i=0;i<16;i++){
      float t=(float(i)+.5)/16.;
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
    float occlusion=min(.57,shade*mix(.125,.18,spread));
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
  const rays=sunbeams(renderer,camera,target.depthTexture)
  // Keep the depth filters and highlights on the same pixel grid as the
  // world. Only the inexpensive final copy runs at canvas resolution.
  const resolved=new T.WebGLRenderTarget(1,1,{depthBuffer:false,colorSpace:T.SRGBColorSpace})
  const present=new FullScreenQuad(new T.MeshBasicMaterial({
    map:resolved.texture,depthTest:false,depthWrite:false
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
    exposure:{value:1},
    warmth:{value:0}
  }
  const visibility=new FullScreenQuad(new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms,
    vertexShader:fullscreen,fragmentShader:contacts
  }))
  const screen=new FullScreenQuad(new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms,
    defines:{CONTACT_SHADING:0},
    vertexShader:fullscreen,
    fragmentShader:`
      ${sceneDepth}
      uniform sampler2D image,rays;
      uniform mat4 lens;
      uniform float eyeHeight;
      uniform vec2 blur;
      uniform float rayPower;
      uniform float exposure,warmth;
      varying vec2 coord;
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
        vec3 haze=vec3(0.);
        vec3 nearColor=vec3(0.);
        vec2 dir=vec2(1.,0.);
        mat2 rotate=mat2(.7071,.7071,-.7071,.7071);
        for(int i=0;i<4;i++){
          #if !CONTACT_SHADING
          shade+=shelter(z,dir,r)+shelter(z,dir,1.65);
          #endif
          vec2 stepUV=dir*pixel;
          nearColor+=texture2D(image,coord+stepUV).rgb+texture2D(image,coord-stepUV).rgb;
          vec2 spread=stepUV*(5.+float(i)*2.);
          haze+=max(vec3(0.),texture2D(image,coord+spread).rgb-.58);
          haze+=max(vec3(0.),texture2D(image,coord-spread).rgb-.58);
          dir=rotate*dir;
        }
        vec4 surface=texture2D(image,coord);
        vec3 color=surface.rgb;
        vec3 detail=color-nearColor*.125;
        #if CONTACT_SHADING
        // Keep fine fabric and wood detail without etching bright outlines.
        color+=max(-.22*color,detail*.25/(1.+abs(detail)*32.));
        #else
        color+=clamp(detail,-.032,.032)*.36;
        #endif
        if(surface.a<.98 && z<24.) color=reflection(color,1.-surface.a,z);
        #if CONTACT_SHADING
        color*=exposure*contactLight(z);
        #else
        color*=exposure*(1.-shade*.074*(1.-smoothstep(12.,32.,z)));
        #endif
        color+=haze*.013;
        if(rayPower>0.){
          vec2 crossOffset=vec2(blur.x,-blur.y);
          float scatter=texture2D(rays,coord).r*2.;
          scatter+=texture2D(rays,coord+blur).r+texture2D(rays,coord-blur).r;
          scatter+=texture2D(rays,coord+crossOffset).r+texture2D(rays,coord-crossOffset).r;
          // Preserve silhouettes in the foreground. Blend toward the
          // colour of sunlit dust as the illuminated path grows longer.
          float veil=scatter*(rayPower/6.)*smoothstep(1.,5.,z);
          color=mix(color,vec3(1.,.77,.49),veil);
        }
        color=max(color,vec3(0.));
        float lightness=dot(color,vec3(.2126,.7152,.0722));
        #if CONTACT_SHADING
        color=mix(vec3(lightness),color,.915);
        color*=mix(vec3(.98,1.025,1.12),vec3(1.+warmth*.52,1.,1.-warmth*.52),smoothstep(.01,.36,lightness));
        #else
        color=mix(vec3(lightness),color,.93);
        color*=mix(vec3(.92,.985,1.08),vec3(1.+warmth,1.,1.-warmth),smoothstep(.015,.36,lightness));
        #endif
        color=pow(color,vec3(1.08));
        // Gentle highlight shoulder retains colour in pale fabrics and skies.
        vec3 highlights=max(vec3(0.),color-.69);
        color=min(color,vec3(.69))+.31*(1.-exp(-highlights/.31));
        color+=vec3(.002,.003,.004);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }
    `
  }))
  return {
    release(){
      warmed=false
      rays.release()
      resolved.dispose()
      present.material.dispose()
      target.dispose()
      ambient.dispose()
      visibility.material.dispose()
      screen.material.dispose()
    },
    resize(width,height,quality,auto){
      const samples=quality===2?4:2
      if(target.samples!==samples || !quality) target.dispose()
      target.samples=samples
      const contact=quality===2?1:0
      if(screen.material.defines.CONTACT_SHADING!==contact){
        warmed=false
        screen.material.defines.CONTACT_SHADING=contact
        screen.material.needsUpdate=true
        if(!contact) ambient.dispose()
      }
      const canvas=renderer.domElement
      adaptive=auto
      upscale=adaptive && (width!==canvas.width || height!==canvas.height)
      if(upscale) resolved.setSize(width,height)
      else resolved.setSize(1,1)
      if(!quality) return
      if(contact) ambient.setSize(Math.ceil(width/2),Math.ceil(height/2))
      target.setSize(width,height)
      rays.resize(width,height,quality)
      uniforms.blur.value.set(2.5/width,2.5/height)
      uniforms.pixel.value.set(1/width,1/height)
    },
    render(scene,index,sun){
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene,camera)
      uniforms.rayPower.value=sun.shadow.map?[.32,.13,0,.035,.22,0,0][index]:0
      if(uniforms.rayPower.value) rays.render(sun)
      uniforms.focal.value=target.height*camera.projectionMatrix.elements[5]*.5
      uniforms.groundNormal.value.set(0,1,0).transformDirection(camera.matrixWorldInverse)
      if(screen.material.defines.CONTACT_SHADING){
        uniforms.sunDirection.value.subVectors(sun.position,sun.target.position).transformDirection(camera.matrixWorldInverse)
        renderer.setRenderTarget(ambient)
        visibility.render(renderer)
      }
      uniforms.eyeHeight.value=camera.position.y+.015
      uniforms.exposure.value=index===2?1.16:1.08
      uniforms.warmth.value=index===0||index===4?.075:.015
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
