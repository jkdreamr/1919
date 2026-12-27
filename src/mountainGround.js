import * as T from 'three'
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js'
import {bounds,groundHeight,spring,streamHalfWidth,streamX,waterHeight} from './relief.js'
import {cleared,houses,trailDistance} from './mountains.js'

const {clamp,lerp,smoothstep}=T.MathUtils
const noise=new ImprovedNoise()
const layers=6

// Six scanned surfaces share one array texture. The strips download as two
// images; until they decode the ground keeps a flat colour per layer.
function groundLayers(url,fill,colorSpace){
  const size=1024,small=4
  const data=new Uint8Array(small*small*layers*4)
  for(let i=0;i<small*small*layers;i++) data.set(fill[Math.floor(i/(small*small))]??fill[0],i*4)
  const texture=new T.DataArrayTexture(data,small,small,layers)
  Object.assign(texture,{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,magFilter:T.LinearFilter,
    minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,anisotropy:8,colorSpace,needsUpdate:true})
  const ready=new T.ImageLoader().loadAsync(url).then(image=>{
    const canvas=document.createElement('canvas')
    canvas.width=size
    canvas.height=size*layers
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    ctx.drawImage(image,0,0)
    texture.dispose()
    texture.image={data:new Uint8Array(ctx.getImageData(0,0,size,size*layers).data.buffer),width:size,height:size,depth:layers}
    texture.needsUpdate=true
  })
  return {texture,ready}
}

export function groundTextures(){
  const colour=groundLayers('/mountains/ground.webp',
    [[92,74,58,255],[66,49,36,255],[80,64,48,255],[120,102,62,255],[122,118,112,255],[62,47,36,255]],T.SRGBColorSpace)
  const relief=groundLayers('/mountains/ground_relief.webp',[[128,128,220,255]],T.NoColorSpace)
  return {colour:colour.texture,relief:relief.texture,ready:Promise.all([colour.ready,relief.ready])}
}

// Outside the battlefield the same ground runs on into larger hills. These
// are never walked on, so they can carry detail the simulation ignores.
export function landscapeHeight(x,d){
  const side=Math.max(0,Math.abs(x)-bounds.width-2)
  const end=Math.max(0,d-bounds.end-4,bounds.start-6-d)
  const h=groundHeight(clamp(x,-74,74),clamp(d,bounds.start-30,bounds.end+22))
  const away=Math.hypot(side,end)
  if(!away) return h
  const ridge=1-Math.abs(noise.noise(x*.013+4,d*.013,.7))*1.7
  const fold=noise.noise(x*.034,d*.034,3.1)
  // The land falls away to the north, so the last stretch looks a long way out.
  const saddle=1-.9*Math.exp(-((x/(30+Math.max(0,d-bounds.end)*.5))**2))*smoothstep(d,bounds.end-30,bounds.end+20)
  const down=12*smoothstep(d,bounds.end+3,bounds.end+80)*Math.exp(-((x/(40+Math.max(0,d-bounds.end)*.5))**2))
  return h-down+smoothstep(away,2,95)*(26+24*ridge+9*fold)*saddle+Math.min(1,away/14)*fold*2.4
}

function axis(start,end,limit,step=1){
  const values=[]
  for(let v=start;v<=end;v+=step) values.push(v)
  let gap=step*1.2,low=start,high=end
  const before=[]
  while(low>-limit[0]){low-=gap;before.push(low);gap=Math.min(7,gap*1.22)}
  gap=step*1.2
  while(high<limit[1]){high+=gap;values.push(high);gap=Math.min(7,gap*1.22)}
  return [...before.reverse(),...values]
}

// Trodden ground, forest litter, wet gravel and churned mud per vertex. The
// fragment shader breaks these soft masks up at centimetre scale.
export function groundCover(x,d){
  const trail=trailDistance(x,d)
  const across=Math.abs(x-streamX(d))-streamHalfWidth(d)
  const path=1-smoothstep(trail,-.35,1.15)
  const gravel=1-smoothstep(across,-.4,2.4)
  const wet=1-smoothstep(across,.2,6)
  const village=Math.max(0,...houses.map(h=>1-smoothstep(Math.hypot(Math.max(0,Math.abs(x-h.x)-h.w/2),Math.max(0,Math.abs(d-h.d)-h.l/2)),.4,4.4)))
  let forest=smoothstep(-d,-3,7)
  forest=Math.max(forest,smoothstep(-x,14,21)*.92,smoothstep(d,108,122)*(cleared(x,d)?.2:.85),smoothstep(Math.abs(x),42,48))
  const crowd=Math.exp(-((x/11)**2)-((d-9)/8)**2)*.7+Math.exp(-((x/9)**2)-((d-79)/6)**2)*.8+Math.exp(-((x/6)**2)-((d-297)/5)**2)*.6
  return {path:path*(1-gravel),forest:forest*(1-gravel),gravel,mud:clamp(Math.max(village*.75,crowd,wet*.55*(1-gravel)),0,1)}
}

export function terrain(art,{colour,relief}){
  const xs=axis(-bounds.width,bounds.width,[168,168]),ds=axis(bounds.start,bounds.end,[150,bounds.end+150])
  const columns=xs.length,rows=ds.length
  const positions=new Float32Array(columns*rows*3),masks=new Float32Array(columns*rows*4)
  for(let j=0;j<rows;j++) for(let i=0;i<columns;i++){
    const k=j*columns+i,x=xs[i],d=ds[j]
    positions.set([x,landscapeHeight(x,d),-d],k*3)
    const outside=Math.abs(x)>64||d>bounds.end+4||d<-50
    const {path,forest,gravel,mud}=outside?{path:0,forest:.9,gravel:0,mud:0}:groundCover(x,d)
    masks.set([path,forest,gravel,mud],k*4)
  }
  const indices=new Uint32Array((columns-1)*(rows-1)*6)
  let n=0
  for(let j=0;j<rows-1;j++) for(let i=0;i<columns-1;i++){
    const a=j*columns+i,b=a+1,c=a+columns,e=c+1
    // Turn the split with the slope so stream banks do not saw-tooth.
    const swap=Math.abs(positions[a*3+1]-positions[e*3+1])>Math.abs(positions[b*3+1]-positions[c*3+1])
    indices.set(swap?[a,b,c,b,e,c]:[a,b,e,a,e,c],n)
    n+=6
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(positions,3))
  geometry.setAttribute('cover',new T.BufferAttribute(masks,4))
  geometry.setIndex(new T.BufferAttribute(indices,1))
  geometry.computeVertexNormals()
  const material=new T.MeshStandardMaterial({roughness:1,metalness:0})
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      groundColour:{value:colour},groundRelief:{value:relief},weathering:{value:art.tex.weathering},
      rock:{value:art.tex.cliff},rockRelief:{value:art.tex.cliff.userData.relief},wetness:art.wetness,ripple:art.ripple
    })
    shader.vertexShader='attribute vec4 cover; varying vec4 vCover; varying vec3 spot,slopeNormal;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvCover=cover; spot=position; slopeNormal=normal;')
    shader.fragmentShader=`
      precision highp sampler2DArray;
      uniform sampler2DArray groundColour,groundRelief;
      uniform sampler2D weathering,rock,rockRelief;
      uniform float wetness,ripple;
      varying vec4 vCover; varying vec3 spot,slopeNormal;
      vec3 soilBump; float soilRough,puddle;
      // Two unrelated scales and rotations hide the repeat of each scan.
      // Gradients are passed in, because hidden layers are skipped by a branch.
      vec4 layer(float id,vec2 p,float scale,float blend,vec2 dx,vec2 dy,out vec3 bump){
        const mat2 turn=mat2(.809,.588,-.588,.809);
        blend=smoothstep(.35,.65,blend)*.6;
        vec3 a=vec3(p*scale,id);
        vec3 tone=textureGrad(groundColour,a,dx*scale,dy*scale).rgb;
        bump=textureGrad(groundRelief,a,dx*scale,dy*scale).xyz;
        if(blend>.01){
          vec2 b=turn*p*scale*.37+.31;
          tone=mix(tone,textureGrad(groundColour,vec3(b,id),turn*dx*scale*.37,turn*dy*scale*.37).rgb,blend);
        }
        return vec4(tone,dot(tone,vec3(.3,.59,.11)));
      }
    `+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 metres=vec2(spot.x,-spot.z);
        vec3 broad=texture2D(weathering,metres*.021).rgb;
        vec3 patches=texture2D(weathering,metres*.083).rgb;
        vec3 fine=texture2D(weathering,metres*.47).rgb-.5;
        vec3 up=normalize(slopeNormal);
        vec2 dx=dFdx(metres),dy=dFdy(metres);
        vec3 flat3=vec3(.5,.5,.8),nPath=flat3,nNeedle=flat3,nLeaf=flat3,nGrass,nStone=flat3,nMud=flat3;
        vec4 path=vec4(.25),needle=vec4(0.),leaf=vec4(0.),stone=vec4(.4),mud=vec4(.22);
        float leafy=smoothstep(.36,.63,patches.b*.6+broad.r*.46+fine.r*.24);
        // Each test is the most that layer's mask below could reach.
        bool onPath=vCover.x+(patches.b-.5)*.5+fine.r*.5+.2>.34;
        bool inForest=vCover.y+(patches.r-.5)*.9+fine.g*.4+.4>.4;
        vec4 grass=layer(3.,metres,.4,broad.b,dx,dy,nGrass);
        if(onPath) path=layer(0.,metres,.42,broad.r,dx,dy,nPath);
        if(inForest) needle=layer(1.,metres,.47,broad.g,dx,dy,nNeedle);
        if(inForest&&leafy>0.) leaf=layer(2.,metres,.52,broad.b,dx,dy,nLeaf);
        if(vCover.z+(patches.r-.5)*.4+fine.g*.5+.18>.36) stone=layer(4.,metres,.46,broad.r,dx,dy,nStone);
        if(onPath||vCover.w+(patches.g-.5)*.72+fine.b*.42+.09>.36) mud=layer(5.,metres,.36,broad.g,dx,dy,nMud);
        // Height-weighted transitions: grit and leaves lie in the hollows of
        // whichever surface is underneath instead of fading through it.
        vec3 tone=grass.rgb*mix(vec3(.84,.86,.68),vec3(1.12,.96,.7),broad.g);
        vec3 bump=nGrass;
        float top=grass.a;
        vec3 litter=mix(needle.rgb,leaf.rgb,leafy);
        float forest=smoothstep(.4,.6,vCover.y+(patches.r-.5)*.9+fine.g*.4+(needle.a-top)*.5);
        tone=mix(tone,litter,forest); bump=mix(bump,mix(nNeedle,nLeaf,leafy),forest);
        float churn=smoothstep(.36,.62,vCover.w+(patches.g-.5)*.72+fine.b*.42+(.22-mud.a)*.4);
        tone=mix(tone,mud.rgb*mix(.8,1.25,broad.b),churn); bump=mix(bump,nMud,churn);
        float worn=smoothstep(.34,.64,vCover.x+(patches.b-.5)*.5+fine.r*.5+(path.a-.25)*.35);
        vec3 track=mix(path.rgb,mud.rgb*1.08,smoothstep(.45,.75,patches.r+.18));
        tone=mix(tone,track,worn); bump=mix(bump,mix(nPath,nMud,.35),worn);
        float bed=smoothstep(.36,.6,vCover.z+(patches.r-.5)*.4+fine.g*.5+(stone.a-.4)*.3);
        tone=mix(tone,stone.rgb*.74,bed); bump=mix(bump,nStone,bed);
        soilRough=bump.z;
        // Bare rock breaks through where the slope is too steep to hold soil.
        float steep=smoothstep(.77,.66,up.y+(patches.g-.5)*.22+fine.r*.08)*(1.-bed);
        if(steep>0.){
          vec3 qx=dFdx(spot)*.21,qy=dFdy(spot)*.21,q=spot*.21;
          vec3 w=pow(abs(up),vec3(3.)); w/=dot(w,vec3(1.));
          vec3 crag=textureGrad(rock,q.zy,qx.zy,qy.zy).rgb*w.x+textureGrad(rock,q.xz,qx.xz,qy.xz).rgb*w.y+textureGrad(rock,q.xy,qx.xy,qy.xy).rgb*w.z;
          tone=mix(tone,crag*mix(vec3(.62,.66,.7),vec3(1.05,.97,.88),patches.b),steep*.86);
        }
        soilBump=bump*2.-1.; soilBump.z=0.; soilBump.xy*=1.25*(1.-steep*.6);
        tone*=.8+.42*broad.r;
        // Standing water keeps to the flat, trodden parts of the ground.
        float hollow=(1.-stone.a*.4)*smoothstep(.985,.998,up.y);
        puddle=smoothstep(.58,.67,patches.g*.72+fine.r*.2+.26*max(worn,churn)-.08*top)*hollow*(1.-bed)*max(worn,churn);
        puddle*=.35+.65*wetness;
        float shore=smoothstep(.12,.5,vCover.z)*(1.-bed*.4);
        float damp=clamp(.34+.42*wetness+.45*shore+.2*churn,0.,1.);
        tone*=mix(1.,.6,damp*(1.-steep*.4));
        soilRough=mix(clamp(soilRough,.68,1.),.6,damp*.62);
        tone=mix(tone,tone*.42,puddle); soilRough=mix(soilRough,.06,puddle);
        diffuseColor.rgb*=tone;
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=soilRough;')
      .replace('#include <normal_fragment_maps>',`
        vec3 worldBump=vec3(soilBump.x,0.,-soilBump.y);
        worldBump-=up*dot(worldBump,up);
        vec2 ring=metres*7.; float beat=ripple*5.;
        vec2 wave=vec2(sin(ring.x*1.7+beat)+sin(ring.y*2.3-beat*1.3),cos(ring.y*1.9+beat*.9)+sin(ring.x*2.7+beat*1.1))*.012*wetness;
        worldBump=mix(worldBump,vec3(wave.x,0.,wave.y),puddle);
        normal=normalize(normal+(viewMatrix*vec4(worldBump,0.)).xyz);
      `)
  }
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Mountain ground'
  // Drawn after everything that stands on it: most of it is then hidden.
  mesh.renderOrder=.5
  mesh.receiveShadow=true
  return mesh
}

export function stream(art){
  const start=bounds.start-60,end=spring+4,across=14
  const positions=[],flow=[],indices=[]
  const rows=Math.floor((end-start)/.8)
  for(let j=0;j<=rows;j++){
    const d=start+j*.8,centre=streamX(d),half=streamHalfWidth(d)+2.3
    const drop=(waterHeight(d+1)-waterHeight(d-1))/2
    for(let i=0;i<=across;i++){
      const s=i/across*2-1,x=centre+s*half,y=waterHeight(d)
      positions.push(x,y,-d)
      flow.push(y-landscapeHeight(x,d),drop)
      if(j<rows&&i<across){
        const a=j*(across+1)+i,b=a+across+1
        indices.push(a,a+1,b,a+1,b+1,b)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('flow',new T.Float32BufferAttribute(flow,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const material=new T.MeshStandardMaterial({color:0x2c3a35,roughness:.08,metalness:0,transparent:true,depthWrite:false})
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{ripple:art.ripple,wetness:art.wetness,weathering:{value:art.tex.weathering}})
    shader.vertexShader='attribute vec2 flow; varying vec2 vFlow; varying vec3 spot;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvFlow=flow; spot=position;')
    shader.fragmentShader=`uniform float ripple,wetness; uniform sampler2D weathering; varying vec2 vFlow; varying vec3 spot;
      float foam; vec2 slope;
      float surfaceAt(vec2 p){
        float t=ripple*.16;
        return texture2D(weathering,p*vec2(.21,.12)+vec2(0.,-t)).r*.5+texture2D(weathering,p*vec2(.43,.27)+vec2(.02*t,-t*1.9)).g*.32
          +texture2D(weathering,p*vec2(1.1,.8)+vec2(t*.3,-t*3.4)).b*.18;
      }
    `+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 p=spot.xz; float h=surfaceAt(p);
        slope=vec2(surfaceAt(p+vec2(.07,0.))-h,surfaceAt(p+vec2(0.,.07))-h)*(1.6+7.*vFlow.y);
        float depth=max(0.,vFlow.x);
        float fast=smoothstep(.012,.05,vFlow.y);
        float edge=1.-smoothstep(.0,.07,depth);
        // Broken water gathers over riffles and against the stones. Two
        // counter-drifting scales keep it from reading as painted streaks.
        vec2 warp=vec2(h-.5,texture2D(weathering,p*.31).b-.5)*.5;
        float broken=texture2D(weathering,(p+warp)*vec2(1.3,.8)+vec2(0.,-ripple*.3)).g*.55
          +texture2D(weathering,(p-warp)*vec2(3.1,2.2)+vec2(.02*ripple,-ripple*.55)).r*.45;
        float riffle=smoothstep(.55,.78,texture2D(weathering,p*vec2(.09,.05)+.3).r)*(1.-smoothstep(.1,.42,depth));
        foam=smoothstep(.56,.82,broken+.22*fast+.1*edge)*clamp(fast+.38*riffle+.3*edge,0.,1.)*smoothstep(0.,.02,depth);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.72,.72),foam);
        diffuseColor.a=clamp(smoothstep(0.,.035,depth)*(.34+1.7*depth)+foam*.6,0.,.88);
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.07,.6,foam);')
      .replace('#include <normal_fragment_maps>','normal=normalize(normal+(viewMatrix*vec4(slope.x,0.,slope.y,0.)).xyz);')
      .replace('#include <opaque_fragment>',`
        // Grazing sky light keeps its strength over the shallow, clear bed.
        float glance=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
        diffuseColor.a=max(diffuseColor.a,glance*.82*smoothstep(0.,.05,vFlow.x));
        #include <opaque_fragment>
      `)
  }
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Mountain stream'
  mesh.receiveShadow=true
  mesh.renderOrder=1
  return mesh
}

// Streaks fall in a box that wraps around the camera, so no particle state is
// kept on the CPU. Drops stop at the player's local ground.
export function rain(art,quality){
  const count=[500,1600,2800,3600][quality]
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3))
  geometry.setIndex([0,1,2,0,2,3])
  let seed=5
  const next=()=>(seed=seed*16807%2147483647)/2147483647
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(Float32Array.from({length:count*4},next),4))
  geometry.instanceCount=count
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{ripple:art.ripple,wetness:art.wetness},
    vertexShader:`
      attribute vec4 seed; uniform float ripple,wetness; varying float fade,along;
      void main(){
        vec3 box=vec3(22.,13.,22.);
        vec3 p=seed.xyz*box; p.y-=ripple*(9.+3.*seed.w); p.x+=ripple*1.6;
        p=mod(p-cameraPosition,box)-box*vec3(.5,.42,.5)+cameraPosition;
        vec3 fall=normalize(vec3(.17,-1.,0.));
        vec3 side=normalize(cross(fall,p-cameraPosition));
        float range=length(p-cameraPosition);
        along=position.y;
        fade=wetness*step(seed.w,.25+wetness)*smoothstep(.8,2.4,range)*(1.-smoothstep(7.,11.,range));
        p+=side*position.x*(.0045+.0008*range)-fall*position.y*(.34+.3*seed.w);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying float fade,along;
      void main(){ gl_FragColor=vec4(vec3(.74,.79,.82),fade*.3*along*(1.-along)*4.); }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.renderOrder=4
  return mesh
}

// Soft banks of mist over the stream and in the saddles.
export function mist(art,quality){
  const banks=[]
  const spacing=[26,15,11,11][quality]
  for(let d=-30;d<spring-8;d+=spacing) banks.push([streamX(d)+Math.sin(d)*3,waterHeight(d)+1.1,d,17,3.4,.24])
  for(const [x,d,w,h,a] of [[10,172,30,7,.34],[8,196,34,7,.36],[-46,188,40,12,.34],[0,336,60,11,.4],[-20,350,70,16,.4],[24,346,60,14,.38],[62,200,50,17,.34],[-64,270,50,17,.32],[64,286,50,17,.32],[62,60,50,17,.3],[66,112,50,18,.34],[-64,20,48,17,.3],[-66,96,54,18,.32],[0,122,26,4.4,.2],[-6,20,24,2.6,.13],[4,54,22,2.4,.12],[-20,-34,34,6,.2],[18,-30,30,5,.2]])
    banks.push([x,landscapeHeight(x,d)+h*.34,d,w,h,a])
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3))
  geometry.setIndex([0,1,2,0,2,3])
  geometry.setAttribute('place',new T.InstancedBufferAttribute(Float32Array.from(banks.flatMap(([x,y,d])=>[x,y,-d])),3))
  geometry.setAttribute('spread',new T.InstancedBufferAttribute(Float32Array.from(banks.flatMap(([,,,w,h,a])=>[w,h,a])),3))
  geometry.instanceCount=banks.length
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{ripple:art.ripple,weathering:{value:art.tex.weathering},tint:{value:art.scene.fog.color}},
    vertexShader:`
      attribute vec3 place,spread; uniform float ripple; varying vec2 at; varying float strength,id;
      void main(){
        id=place.x*.13+place.z*.07;
        vec3 centre=place+vec3(sin(ripple*.05+id)*2.4,sin(ripple*.09+id*2.)*.16,0.);
        vec3 toward=cameraPosition-centre; toward.y=0.; float range=length(toward);
        vec3 side=normalize(vec3(toward.z,0.,-toward.x));
        at=position.xy+.5;
        strength=spread.z*smoothstep(5.,20.,range);
        gl_Position=projectionMatrix*viewMatrix*vec4(centre+side*position.x*spread.x+vec3(0.,position.y*spread.y,0.),1.);
      }`,
    fragmentShader:`
      uniform float ripple; uniform sampler2D weathering; uniform vec3 tint; varying vec2 at; varying float strength,id;
      void main(){
        float a=texture2D(weathering,at*vec2(.34,.16)+vec2(id+ripple*.004,id)).r;
        float b=texture2D(weathering,at*vec2(.8,.36)+vec2(id-ripple*.007,.4)).g;
        vec2 edge=smoothstep(0.,.32,at)*smoothstep(0.,.42,1.-at);
        gl_FragColor=vec4(tint*1.06,strength*edge.x*edge.y*smoothstep(.2,.8,.55*a+.55*b));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.renderOrder=3
  return mesh
}
