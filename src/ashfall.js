import * as T from 'three'

// Suspended ash with a few live embers for the burnt villages. Every flake
// is placed in the vertex shader inside a box that wraps around the camera,
// so the CPU only updates a clock.
export function ashfall(scene,random,share){
  const capacity=1500
  const seeds=Float32Array.from({length:capacity*4},()=>random())
  const flake=new T.InstancedBufferGeometry()
  flake.setAttribute('position',new T.Float32BufferAttribute([-1,-.6,0, .7,-1,0, 1,.5,0, -.5,1,0],3))
  flake.setIndex([0,1,2,0,2,3])
  flake.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
  const uniforms={
    clock:{value:0},centre:{value:new T.Vector3()},wet:{value:0},share:{value:share},
    pale:{value:new T.Color(0x8d8a86)},fogTint:{value:scene.fog.color},still:{value:0}
  }
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      attribute vec4 seed;
      uniform vec3 centre;
      uniform float clock,wet,share,still;
      varying float fade,ember,turn;
      void main(){
        ember=step(1.-share,seed.w);
        float t=clock*(1.-.7*still);
        // Ash sinks and slides on the wind. Embers climb, then burn out.
        float fall=mix(-.14-.22*seed.y-.35*wet,.34+.4*seed.y,ember);
        vec3 home=seed.xyz*vec3(26.,8.,26.);
        vec3 p=home+vec3(t*(.42+.3*seed.z),t*fall,t*.13);
        p.x+=.35*sin(t*.7+seed.w*40.)+.12*sin(t*1.9+seed.x*50.);
        p.z+=.3*cos(t*.6+seed.y*40.);
        vec3 box=vec3(26.,8.,26.);
        vec3 low=vec3(centre.x-13.,-.2,centre.z-13.);
        p=low+mod(p-low,box);
        vec4 eye=viewMatrix*vec4(p,1.);
        float range=length(eye.xyz);
        float roll=t*(1.1+2.*seed.x)+seed.y*30.;
        turn=.55+.45*abs(sin(roll));
        float size=mix(.008+.019*seed.z*seed.z,.006+.007*seed.z,ember);
        vec2 shape=position.xy*vec2(1.,mix(turn,1.,ember));
        float c=cos(roll*.4),s=sin(roll*.4);
        eye.xy+=mat2(c,s,-s,c)*shape*max(size,range*.0009);
        float edge=smoothstep(0.,2.,p.y+.2)*(1.-smoothstep(5.5,7.8,p.y));
        fade=smoothstep(.45,1.4,range)*(1.-smoothstep(8.,13.,range))*edge;
        fade*=mix(1.-.6*wet,1.-.45*wet,ember);
        gl_Position=projectionMatrix*eye;
      }
    `,
    fragmentShader:`
      uniform vec3 pale,fogTint;
      varying float fade,ember,turn;
      void main(){
        vec3 ash=mix(pale*pale,fogTint,.35)*(.5+.75*turn);
        vec3 hot=vec3(3.4,.86,.13)*(.55+.45*turn);
        gl_FragColor=vec4(mix(ash,hot,ember),fade*mix(.72,.95,ember));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const mesh=new T.Mesh(flake,material)
  mesh.frustumCulled=false
  mesh.renderOrder=4
  scene.add(mesh)
  return (t,p,quality,wetness)=>{
    uniforms.clock.value=t
    uniforms.centre.value.set(p.x,0,-p.d)
    uniforms.wet.value=wetness
    uniforms.still.value=scene.userData.reducedMotion?1:0
    flake.instanceCount=[260,560,950,1500][quality]
  }
}
