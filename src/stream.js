import * as T from 'three'
import {halfSize,riverX} from './districts.js'
import {random} from './field.js'

// The river through the valley. The floor stops at the banks, the banks go on
// down in the same earth, and the water lies a hand and a half below them. It
// runs dead straight on the map, so the edges have to do the wandering.
const level=-.33,reach=6.4
const steps=[[6.3,-.09],[5.35,.012],[4.62,.05],[4.16,-.025],[3.86,-.17],[3.45,-.33],[2.85,-.5],[1.5,-.74],[0,-.86]]
const sway=(d,side)=>.5*Math.sin(d*.23+side*1.7)+.32*Math.sin(d*.71-side*2.3)+.18*Math.sin(d*1.93+side)
// How far out and how high the nth line of the bank runs at d.
const loose=[.5,.42,.1,.04,.12,.3,.3,.2,0]
function edge(i,d,side){
  const [out,y]=steps[i]
  // Never further in than the last place a foot can stand.
  const w=sway(d+i*.6,side),wander=i===3?-Math.abs(w)*loose[i]:w*loose[i]
  return [out+wander,y+(i>0&&i<8?.028*Math.sin(d*2.7+i*1.9+side)+.02*Math.sin(d*5.9+i):0)]
}

// Everything but a strip along the river.
export function parted(size,centre){
  const g=new T.BufferGeometry(),at=[],uv=[],normal=[],index=[]
  const cut=riverX,rows=32
  for(const [from,to,columns] of [[-size/2,cut-reach+.3,24],[cut+reach-.3,size/2,18]]){
    const first=at.length/3
    for(let j=0;j<=rows;j++) for(let i=0;i<=columns;i++){
      const x=from+(to-from)*i/columns,y=size/2-size*j/rows
      at.push(x,y,0)
      uv.push((x/size+.5)*285,(y/size+.5)*285)
      normal.push(0,0,1)
      if(i<columns && j<rows){
        const a=first+j*(columns+1)+i,b=a+columns+1
        index.push(a,b,a+1,b,b+1,a+1)
      }
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(at,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  return g
}

function bank(from,to,step){
  const at=[],uv=[],index=[]
  for(const side of [-1,1]){
    const first=at.length/3,rows=Math.round((to-from)/step),n=steps.length
    for(let j=0;j<=rows;j++) for(let i=0;i<n;i++){
      const d=from+j*step,[out,y]=edge(i,d,side)
      at.push(riverX+side*out,y,-d)
      uv.push((riverX+side*out)*.24,d*.24)
      if(i<n-1 && j<rows){
        const a=first+j*n+i,b=a+n
        side>0?index.push(a,b,a+1,b,b+1,a+1):index.push(a,a+1,b,b,a+1,b+1)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(at,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  // Two stretches of bank meet without a seam in the light.
  const normal=g.attributes.normal
  if(normal.getY(0)<0) throw new Error('The banks face down')
  return g
}

// The surface knows how deep it is, so that it can be brown at the edge.
function sheet(from,to,step){
  const at=[],depth=[],index=[],across=[-4.05,-3.5,-3.1,-2.6,-1.5,0,1.5,2.6,3.1,3.5,4.05],n=across.length
  const bed=(x,d)=>{
    const side=x<0?-1:1,out=Math.abs(x)
    for(let i=steps.length-1;i>0;i--){
      const [a,ya]=edge(i,d,side),[b,yb]=edge(i-1,d,side)
      if(out<=b) return ya+(yb-ya)*(out-a)/Math.max(.01,b-a)
    }
    return 0
  }
  const rows=Math.round((to-from)/step)
  for(let j=0;j<=rows;j++) for(let i=0;i<n;i++){
    const d=from+j*step
    at.push(riverX+across[i],level,-d)
    depth.push(level-bed(across[i],d))
    if(i<n-1 && j<rows){
      const a=j*n+i,b=a+n
      index.push(a,a+1,b,b,a+1,b+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(at,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(at.map((_,i)=>i%3===1?1:0),3))
  g.setAttribute('uv',new T.Float32BufferAttribute(Array.from({length:at.length/3*2},(_,i)=>i%2?at[(i>>1)*3+2]:at[(i>>1)*3]),2))
  g.setAttribute('depth',new T.Float32BufferAttribute(depth,1))
  g.setIndex(index)
  return g
}

function surface({quality,weathering,ripple,screenReflections,cold,frost}){
  const rich=quality>0
  const m=rich?new T.MeshStandardMaterial({metalness:0,roughness:.07}):new T.MeshLambertMaterial()
  m.userData.stream=true
  m.customProgramCacheKey=()=>'stream'+rich+cold
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{weathering:{value:weathering},ripple,screenReflections,frost})
    shader.vertexShader='attribute float depth;\nvarying float deep;\nvarying vec2 spot;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      deep=depth;
      spot=vec2(position.x,-position.z);
    `)
    shader.fragmentShader=`
      uniform sampler2D weathering;
      uniform float ripple,frost;
      uniform bool screenReflections;
      varying float deep;
      varying vec2 spot;
      // It runs south, faster in the middle than along the banks.
      float swell(vec2 p){
        float run=ripple*.055;
        return texture2D(weathering,p*vec2(.23,.15)+vec2(.02*sin(p.y*.4),run)).r
          +.55*texture2D(weathering,p*vec2(.71,.47)+vec2(-.31,run*2.3)).g
          +.25*texture2D(weathering,p*vec2(1.9,1.4)+vec2(.17,run*4.1)).b;
      }
    `+shader.fragmentShader
      .replace('#include <map_fragment>',`
        float eye=length(vViewPosition);
        float here=swell(spot);
        vec3 stain=texture2D(weathering,spot*.09).rgb;
        vec3 crack=texture2D(weathering,spot*.31+.4).rgb;
        // Silt where it is shallow, and nothing to be seen where it is not.
        float body=smoothstep(.0,.42,deep);
        vec3 tone=mix(vec3(.112,.092,.062),vec3(.018,.027,.027),body);
        tone*=.8+.5*stain.g;
        float ice=0.;
        ${cold?`
          // It freezes from the banks inward, and the thaw goes the other way.
          float shelf=deep+.34*(stain.r-.5)+.3*(crack.g-.5)+.1*(crack.b-.5);
          float reach=mix(.13,1.3,frost);
          ice=1.-smoothstep(reach-.012,reach+.012,shelf);
          float thin=smoothstep(reach-.16,reach,shelf);
          vec3 white=mix(vec3(.6,.66,.71),vec3(.2,.27,.31),thin*.8)*(.8+.35*crack.r);
          white=mix(white,vec3(.66,.7,.76),smoothstep(.45,.62,stain.b+.25*crack.r)*(1.-thin));
          float vein=smoothstep(.022,.0,abs(crack.r-.5)*abs(stain.g-.47)*8.);
          white*=1.-.35*vein;
          tone=mix(tone,white,ice);
        `:''}
        // A broken line of scum and straw where the water touches the bank.
        float rim=(1.-smoothstep(.0,.045+.05*crack.g,deep))*(1.-ice);
        tone=mix(tone,vec3(.17,.15,.115),rim*.7);
        diffuseColor.rgb=tone;
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(.075,.4,rim),.5,ice);')
      .replace('#include <normal_fragment_maps>',`
        float e=.055+eye*.006;
        vec2 slope=vec2(swell(spot+vec2(e,0.))-here,swell(spot+vec2(0.,e))-here)/e;
        slope*=(.09+.1*body)/(1.+eye*.035)*(1.-.75*ice);
        normal=normalize(normal+mat3(viewMatrix)*vec3(-slope.x,0.,slope.y));
      `)
      .replace('#include <opaque_fragment>',`
        ${rich?'':`
          // No sky to mirror on Low, so it borrows the haze.
          float glance=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);
          outgoingLight=mix(outgoingLight,fogColor*.62*(.9+.2*(here-.9)),(.18+.6*glance)*(1.-ice));
        `}
        #include <opaque_fragment>
        ${rich?`
          float glance=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);
          if(screenReflections) gl_FragColor.a=1.-(.12+.68*glance)*(1.-ice)*(1.-rim);
        `:''}
      `)
  }
  return m
}

// Lays the river into a finished map. Returns nothing: it is part of the scene.
export function lay(art,earth){
  const {scene,quality,tex,index}=art
  art.floor.geometry.dispose()
  art.floor.geometry=parted(1200)
  const frost=scene.userData.frost={value:.0}
  const water=surface({quality,weathering:tex.weathering,ripple:art.ripple,screenReflections:art.screenReflections,cold:index===4,frost})
  const step=[2,1,.5,.5][quality],length=64
  for(let d=32-halfSize;d<32+halfSize;d+=length){
    const shore=new T.Mesh(bank(d,d+length,step),earth),top=new T.Mesh(sheet(d,d+length,quality?1:4),water)
    shore.receiveShadow=top.receiveShadow=true
    for(const mesh of [shore,top]){
      mesh.matrixAutoUpdate=false
      scene.add(mesh)
    }
  }
}

// What grows and lies along the edge. Asked for while the map is still being
// built, so that it goes into the same batches as everything else.
export function fringe(art,d){
  const rng=random(7001+Math.round(d)),clear=along=>Math.abs(along-d)>5
  // Reeds stand in beds, with bare bank between them.
  for(let bed=0;bed<12;bed++){
    const side=bed%2?1:-1,middle=d+(rng()-.5)*62,count=3+Math.floor(rng()*6)
    for(let i=0;i<count;i++){
      const along=middle+(rng()-.5)*count*.8,k=1.02+.22*rng()
      if(clear(along)) art.shape('reed',riverX+side*(3.35+.6*rng()),-.34,along,k,k*(.72+.4*rng()),k,[0xd9d6cc,0xc9c4b4,0xe4e0d4][i%3],rng()*6.28)
    }
  }
  for(let i=0;i<18;i++){
    const side=i%2?1:-1,along=d+(rng()-.5)*64,s=.18+.5*rng()**2
    if(clear(along)) art.shape('cobble',riverX+side*(2.9+.95*rng()),-.32,along,s*1.3,s*.8,s,[0x8c8a80,0x77756c,0x9a958a][i%3],rng()*6.28)
  }
}
