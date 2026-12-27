import * as T from 'three'
import {climate} from './nature.js'

const thawed=new T.Vector4()

// One map, two seasons. The company comes in with the snow and is still there
// when it has gone. Snow lies on whatever faces the sky, thickest where the
// wind leaves it, and autumn leaves turn green under the same uniforms, so the
// change of season never compiles a shader twice.
export class Season {
  constructor(scene){
    this.snow={value:0}
    this.frost=scene.userData.frost
    this.spring=scene.userData.spring??{value:0}
    this.growth=scene.userData.growth
    this.year=scene.userData.year
    const seen=new Set()
    scene.traverse(node=>{
      for(const m of [node.material].flat()){
        // The river freezes by its own rules.
        if(!m || m.userData.stream || seen.has(m) || !(m.isMeshLambertMaterial||m.isMeshPhongMaterial||m.isMeshStandardMaterial)) continue
        seen.add(m)
        this.dress(m)
      }
    })
    this.fall=snowfall(scene)
  }
  dress(m){
    const compile=m.onBeforeCompile,key=m.customProgramCacheKey.call(m)
    m.onBeforeCompile=(shader,renderer)=>{
      compile.call(m,shader,renderer)
      shader.uniforms.snowDepth=this.snow
      shader.uniforms.springtime=this.spring
      shader.fragmentShader='uniform float snowDepth,springtime;\n'+shader.fragmentShader.replace(/#include <lights_(phong|lambert|physical)_fragment>/,`
        {
          // Rust and gold leaves become the first green of the year.
          vec3 dry=diffuseColor.rgb;
          float rust=smoothstep(.06,.3,dry.r-dry.b)*smoothstep(.0,.16,dry.r-dry.g*.94)*smoothstep(.035,.2,dry.r);
          #ifdef USE_INSTANCING_COLOR
            diffuseColor.rgb=mix(dry,vec3(dry.g*.86,dry.r*.8,dry.b*.78),springtime*rust*LEAF);
          #endif
          vec3 sky=viewMatrix[1].xyz;
          sky=vec3(viewMatrix[1][0],viewMatrix[1][1],viewMatrix[1][2]);
          vec3 at=transpose(mat3(viewMatrix))*(-vViewPosition)+cameraPosition;
          vec2 cell=at.xz*.83;
          vec2 i=floor(cell),f=fract(cell);
          f=f*f*(3.-2.*f);
          #define DRIFT(o) fract(sin(dot(i+o,vec2(127.1,311.7)))*43758.5453)
          float drift=mix(mix(DRIFT(vec2(0.)),DRIFT(vec2(1.,0.)),f.x),mix(DRIFT(vec2(0.,1.)),DRIFT(vec2(1.)),f.x),f.y);
          float up=dot(normal,normalize(sky));
          float lie=snowDepth*smoothstep(.22,.82,up+.42*(drift-.5)+.3*(snowDepth-1.));
          #ifdef USE_ALPHATEST
            vec3 clot=at*vec3(6.1,4.3,5.7);
            // A bough carries its load on top, in cushions. From below it is dark.
            if(LEAF>.5){
              float cushion=.5+.25*(sin(clot.x*.8+2.*sin(clot.z*.5))+sin(clot.z*.9+1.7*sin(clot.x*.4+clot.y)));
              float above=smoothstep(-.55,.3,normalize(cameraPosition-at).y+.25*up);
              lie=snowDepth*smoothstep(.34,.72,cushion+.75*(up-.35))*mix(.12,1.,above);
            }else
            // Twigs and stems shed the snow, all but a few clots of it.
            lie*=.55*smoothstep(.35,.95,.5+.25*(sin(clot.x+2.*sin(clot.z*.7))+sin(clot.y+clot.z)));
          #endif
          // Trodden earth still shows dark through a thin cover.
          float bare=dot(dry,vec3(.3,.5,.2));
          vec3 powder=vec3(.63,.68,.75)*(.86+.2*drift+.22*bare);
          diffuseColor.rgb=mix(diffuseColor.rgb,powder,lie*.93);
        }
        $&`)
    }
    const leaf=/leaves|Leaves/.test(m.name)||m.userData.leaf?'1.':'0.'
    m.defines={...m.defines,LEAF:leaf}
    m.customProgramCacheKey=()=>key+'season'
    m.needsUpdate=true
  }
  update(game,p,dt,still){
    const {facts}=game.ops??{}
    const snow=facts?.snow??0,spring=facts?1-Math.min(1,snow*3):1
    this.snow.value=snow
    // Over by midwinter. In spring there is only a shelf along the banks.
    if(this.frost) this.frost.value=snow
    this.spring.value=spring
    // The straw stands up again and the green comes through as the snow goes.
    if(this.growth&&this.year?.thaw) this.growth.value.fromArray(this.year.grass).lerp(thawed.fromArray(this.year.thaw),spring)
    climate.snow=snow
    this.fall.update(p,dt,facts?.snowing??0,still)
  }
}

// Every flake is placed in the vertex shader, in a box that wraps round the eye.
function snowfall(scene){
  const capacity=1700
  let state=9176
  const random=()=>(state=state*16807%2147483647)/2147483647
  const flake=new T.InstancedBufferGeometry()
  flake.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3))
  flake.setIndex([0,1,2,0,2,3])
  flake.setAttribute('seed',new T.InstancedBufferAttribute(Float32Array.from({length:capacity*4},random),4))
  const uniforms={clock:{value:0},centre:{value:new T.Vector3()},fogTint:{value:new T.Color()},still:{value:0}}
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 seed;
      uniform vec3 centre;
      uniform float clock,still;
      varying float fade;
      varying vec2 disc;
      void main(){
        float t=clock*(1.-.8*still);
        vec3 box=vec3(24.,9.,24.);
        vec3 p=seed.xyz*box+vec3(t*(.55+.35*seed.w),-t*(.62+.5*seed.y),t*.21);
        p.x+=.24*sin(t*1.3+seed.w*40.);
        p=mod(p-centre+box*.5,box)-box*.5;
        vec4 view=viewMatrix*vec4(p+centre,1.);
        float range=length(view.xyz);
        fade=smoothstep(.5,1.4,range)*(1.-smoothstep(8.,12.,range));
        disc=position.xy;
        view.xy+=position.xy*(.008+.011*seed.w);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying float fade;
      varying vec2 disc;
      void main(){
        float alpha=fade*(1.-smoothstep(.35,1.,length(disc)))*.8;
        if(alpha<.01) discard;
        gl_FragColor=vec4(vec3(.86,.89,.94),alpha);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(flake,material)
  mesh.frustumCulled=false
  mesh.visible=false
  mesh.renderOrder=4
  scene.add(mesh)
  return {
    update(p,dt,amount,still){
      mesh.visible=amount>0
      flake.instanceCount=Math.floor(capacity*Math.min(1,amount))
      uniforms.clock.value+=dt
      uniforms.still.value=still?1:0
      uniforms.centre.value.set(p.x,p.y+1.4,-p.d)
    }
  }
}
