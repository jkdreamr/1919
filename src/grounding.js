import * as T from 'three'

const capacity=128
const heading=new T.Vector3()
const sole=new T.Vector3()

// Shares of the light reaching flat ground that come from the sky, the
// bounce and the environment rather than the key light.
const skylight=1.9

// One batch for every actor. Contact sits under the actual soles, and
// actors beyond the shadow map's casters get a silhouette along the sun.
export function grounding(scene,index){
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([0,0,0, 1,0,0, 1,1,0, 0,1,0],3))
  geometry.setIndex([0,1,2,0,2,3])
  const attribute=name=>{
    const data=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(name,data)
    return data
  }
  const place=attribute('place'),soles=attribute('soles'),body=attribute('body')
  const terrain=attribute('terrain')
  const uniforms={
    sunMap:{value:null},sunMatrix:{value:new T.Matrix4()},masked:{value:0},
    away:{value:new T.Vector2(0,1)},slope:{value:1},share:{value:0},
    density:{value:0},encoded:{value:0}
  }
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    // Keep destination alpha. The final pass reads it as puddle gloss.
    blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    vertexShader:`
      attribute vec4 place,soles,body,terrain;
      uniform vec2 away;
      uniform float slope;
      uniform mat4 sunMatrix;
      varying vec2 offset;
      varying vec3 sunPoint;
      varying float range;
      varying vec4 feet,rest,actor;
      void main(){
        float reach=place.z>.004?place.w/slope+.3:0.;
        float margin=mix(.72,1.5,body.w);
        float s=mix(-margin,max(margin,reach),position.x);
        float c=mix(-margin,margin,position.y);
        offset=away*s+vec2(-away.y,away.x)*c;
        vec4 world=vec4(place.x+offset.x,.03+terrain.x+dot(offset,terrain.yz),place.y+offset.y,1.);
        sunPoint=(sunMatrix*world).xyz;
        vec4 eye=viewMatrix*world;
        range=length(eye.xyz);
        feet=soles; rest=body; actor=place;
        gl_Position=projectionMatrix*eye;
      }
    `,
    fragmentShader:`
      #include <packing>
      uniform sampler2D sunMap;
      uniform vec2 away;
      uniform float masked,slope,share,density,encoded;
      varying vec2 offset;
      varying vec3 sunPoint;
      varying float range;
      varying vec4 feet,rest,actor;
      float blob(vec2 p,float radius){
        return exp(-dot(p,p)/(radius*radius));
      }
      float silhouette(){
        float s=dot(offset,away);
        float c=dot(offset,vec2(-away.y,away.x));
        float h=s*slope/actor.w;
        if(h<-.05 || h>1.06) return 0.;
        // The penumbra widens with the height of the part casting it.
        float soft=.025+.026*max(s,0.);
        float rise=clamp(h/.47,0.,1.);
        vec2 side=vec2(-away.y,away.x);
        float left=abs(c-dot(feet.xy,side)*(1.-rise));
        float right=abs(c-dot(feet.zw,side)*(1.-rise));
        float legs=1.-smoothstep(-soft,soft,min(left,right)-mix(.055,.092,rise));
        legs*=1.-smoothstep(.46,.56,h);
        float chest=mix(.165,.215,smoothstep(.5,.76,h))*(1.-.72*smoothstep(.79,.86,h));
        float torso=1.-smoothstep(-soft,soft,abs(c)-chest);
        torso*=smoothstep(.38,.47,h)*(1.-smoothstep(.85,.89,h));
        vec2 crown=vec2(c,(h-.925)*actor.w);
        float head=1.-smoothstep(-soft,soft,length(crown)-.115);
        return max(max(legs,torso),head)*smoothstep(-.03,.01,h);
      }
      void main(){
        float standing=1.-(1.-.68*blob(offset-feet.xy,.16))*(1.-.68*blob(offset-feet.zw,.16));
        standing=1.-(1.-standing)*(1.-.36*blob(offset-.5*(feet.xy+feet.zw),.42));
        float ca=cos(rest.x),sa=sin(rest.x);
        vec2 along=vec2(ca*offset.x-sa*offset.y,sa*offset.x+ca*offset.y);
        float fallen=.6*blob(along/vec2(.82,.34),1.);
        float shade=mix(standing,fallen,rest.w);
        if(actor.z>.004){
          float lit=1.;
          vec2 edge=abs(sunPoint.xy-.5);
          if(masked>.5 && max(edge.x,edge.y)<.5){
            lit=step(sunPoint.z-.0006,unpackRGBAToDepth(texture2D(sunMap,sunPoint.xy)));
          }
          shade=1.-(1.-shade)*(1.-silhouette()*actor.z*share*lit);
        }
        float haze=density*range;
        shade*=exp(-haze*haze);
        if(encoded>.5) shade=1.-pow(1.-shade,.4545);
        gl_FragColor=vec4(0.,0.,0.,shade);
      }
    `
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.renderOrder=-1
  scene.add(mesh)

  function feet(obj,x,z,i){
    const shoes=obj.userData.soles??=obj.getObjectsByProperty('name','Shoe')
    if(shoes.length===2){
      for(const [k,shoe] of shoes.entries()){
        shoe.localToWorld(sole.set(0,-.05,.05))
        soles.array[i*4+k*2]=sole.x-x
        soles.array[i*4+k*2+1]=sole.z-z
        // A raised foot has no contact. Its partner carries the weight.
        const lift=Math.min(1,Math.max(0,sole.y-obj.position.y-.07)*5)
        if(lift) for(const axis of [0,1]) soles.array[i*4+k*2+axis]*=1-lift*.35
      }
      return
    }
    const yaw=obj.rotation.y,dx=.1*Math.cos(yaw),dz=-.1*Math.sin(yaw)
    soles.setXYZW(i,dx,dz,-dx,-dz)
  }

  return {
    update(actors,sun,quality,dt,elevation){
      heading.subVectors(sun.position,sun.target.position)
      const across=Math.hypot(heading.x,heading.z)
      const slope=Math.max(.24,heading.y/across)
      uniforms.away.value.set(-heading.x/across,-heading.z/across)
      uniforms.slope.value=slope
      const direct=sun.intensity*heading.y/heading.length()
      uniforms.share.value=index===2?0:direct/(direct+skylight)
      uniforms.density.value=scene.fog.density
      uniforms.encoded.value=quality?0:1
      const map=quality?sun.shadow.map?.texture:null
      uniforms.sunMap.value=map??null
      uniforms.masked.value=map?1:0
      uniforms.sunMatrix.value.copy(sun.shadow.matrix)
      let count=0
      for(const [a,state] of actors){
        const {obj,shade}=state
        if(!shade.visible || count===capacity) continue
        const down=a.hp?0:Math.min(1,state.down??a.down??0)
        const wanted=state.cast || a.seated ? 0 : 1-down
        state.cover??=wanted
        state.cover+=(wanted-state.cover)*(1-Math.exp(-dt*7))
        const {x,z}=shade.position
        const height=1.72*obj.scale.y*(1-.3*(a.duck||0))
        place.setXYZW(count,x,z,index===2?0:state.cover,height)
        if(elevation) terrain.setXYZW(count,elevation(x,-z),
          elevation(x+.5,-z)-elevation(x-.5,-z),elevation(x,-z-.5)-elevation(x,-z+.5),0)
        body.setXYZW(count,shade.rotation.z,0,0,down)
        feet(obj,x,z,count++)
      }
      geometry.instanceCount=count
      mesh.visible=count>0
      for(const data of [place,soles,body,terrain]){
        data.clearUpdateRanges()
        data.addUpdateRange(0,count*4)
        data.needsUpdate=true
      }
    }
  }
}

// Outline actors against a low sun and let the light fall off toward the
// ground. Low quality keeps the original program.
// After dark the open sky is the only light that reaches everybody, and it
// comes from above and behind. Without it a man two steps away is a hole.
export const skyRim={value:0}
// 1 while there is fighting. Khaki on dead grass at thirty metres is nothing
// at all on a screen. An eye that is looking for a man finds his outline, so
// from eleven metres on he keeps a little warm light, most of it at the edge.
export const fray={value:0}
const remote=`
  float away=fray*smoothstep(11.,27.,length(vViewPosition));
  if(away>0.){
    float side=1.-saturate(abs(dot(normal,normalize(vViewPosition))));
    outgoingLight+=away*reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.035))*vec3(.12,.092,.058)*(.5+1.7*side*side);
  }
`

export function actorLight(obj,options,index){
  const rim=[1.3,1.3,0,1.6,2.3,2,1.8][index]
  obj.traverse(({material})=>{
    if(!material?.isMeshStandardMaterial || material.userData.actorLight) return
    material.userData.actorLight=true
    material.defines={...material.defines,BODY:1}
    const compile=material.onBeforeCompile
    const key=material.customProgramCacheKey()
    material.customProgramCacheKey=()=>key+(options.quality?'actorLight'+rim:'fray')
    material.onBeforeCompile=(shader,renderer)=>{
      compile.call(material,shader,renderer)
      // A clone that also calls the material it came from gets here twice.
      if(shader.uniforms.fray) return
      shader.uniforms.fray=fray
      if(!options.quality){
        shader.fragmentShader='uniform float fray;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',remote+'#include <opaque_fragment>')
        return
      }
      shader.uniforms.skyRim=skyRim
      shader.fragmentShader='uniform float skyRim,fray;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        {
          vec3 eye=normalize(vViewPosition);
          vec3 up=viewMatrix[1].xyz;
          float height=cameraPosition.y-dot(vViewPosition,up);
          float enclosed=(1.-smoothstep(0.,1.05,height))*(.72-.28*dot(normal,up));
          outgoingLight-=.52*enclosed*(reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular);
          float grazing=1.-saturate(dot(normal,eye));
          // Samples just past the outline of a face would each catch the full rim, as dots.
          float edge=grazing*grazing*sqrt(grazing)*smoothstep(0.,.12,dot(normal,eye));
          outgoingLight+=1.05*edge*smoothstep(-.2,.7,dot(normal,up))*reflectedLight.indirectDiffuse;
          float open=smoothstep(-.6,.9,dot(normal,up));
          outgoingLight+=skyRim*vec3(.6,.76,1.)*open*(.034*edge+.026*diffuseColor.rgb);
          #if NUM_DIR_LIGHTS>0
            vec3 toSun=directionalLights[0].direction;
            float against=smoothstep(-.25,.85,-dot(eye,toSun));
            float wrap=edge*against*smoothstep(-.3,.4,dot(normal,toSun));
            outgoingLight+=${rim.toFixed(2)}*wrap*sunSeen*directionalLights[0].color*(.55*diffuseColor.rgb+.035);
          #endif
          ${remote}
        }
        #include <opaque_fragment>
      `)
    }
  })
}
