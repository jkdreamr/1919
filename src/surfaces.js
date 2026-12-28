import * as T from 'three'
import {rainSurface} from './nature.js'

// Physically based finishes for the villages. Every scan is a pair: albedo, and
// a map with the slopes in red and green and the roughness in the upper half of
// blue. Coordinates are metres, so a surface keeps its scale on any box, and the
// maps are read again a few times smaller near the eye instead of loading more.
// Low quality keeps the colours and drops relief, gloss and reflections.

export const tools=`
  vec3 worldAt(){ return cameraPosition-vViewPosition*mat3(viewMatrix); }
  float hash1(float n){ return fract(sin(n*12.9898)*43758.5453); }
  vec2 hash2(float n){ return fract(sin(vec2(n*12.9898,n*78.233))*43758.5453); }
  vec2 slopeOf(vec4 texel){ return texel.xy*2.-1.; }
  float roughOf(vec4 texel){ return texel.z*2.-1.; }
  // Tangents come from screen derivatives, so no mesh has to carry them.
  mat3 frameAt(vec3 n,vec2 at){
    vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
    vec2 tx=dFdx(at),ty=dFdy(at);
    vec3 a=cross(py,n),b=cross(n,px);
    vec3 t=a*tx.x+b*ty.x,s=a*tx.y+b*ty.y;
    float size=max(dot(t,t),dot(s,s));
    float k=size==0.?0.:inversesqrt(size);
    return mat3(t*k,s*k,n);
  }
  // Two offset copies chosen by slow noise. Neither the seams nor the
  // landmarks of a scan come round again at a regular distance.
  void untiled(sampler2D colors,sampler2D shapes,vec2 at,float noise,out vec3 tone,out vec4 shape){
    float k=noise*8.,i=floor(k),f=smoothstep(.25,.75,k-i);
    vec2 a=hash2(i+3.),b=hash2(i+4.),dx=dFdx(at),dy=dFdy(at);
    tone=mix(textureGrad(colors,at+a,dx,dy).rgb,textureGrad(colors,at+b,dx,dy).rgb,f);
    shape=mix(textureGrad(shapes,at+a,dx,dy),textureGrad(shapes,at+b,dx,dy),f);
  }
`

// surface must leave diffuseColor, rough, slope, cavity and gloss behind.
// at names the varying coordinate, in metres, that the slopes belong to.
export function physical(quality,{key,uniforms={},defines={},head='',vertex='',begin='',surface,at,look={}}){
  const rich=quality>0
  const material=rich?new T.MeshStandardMaterial({metalness:0,roughness:1,...look}):new T.MeshLambertMaterial(look)
  Object.assign(material.defines??={},defines,{DETAIL:quality>1?1:0,FINEST:quality>2?1:0})
  if(rich) material.defines.RICH=1
  material.customProgramCacheKey=()=>'surface'+key+quality
  const declared=Object.entries(uniforms).filter(([name])=>!new RegExp('\\buniform\\b[^;]*\\b'+name+'\\b').test(head))
    .map(([name,{value}])=>`uniform ${uniformType(value)} ${name};\n`).join('')
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader=declared+head+'attribute vec3 inset;\n'+shader.vertexShader
      .replace('#include <uv_vertex>','#include <uv_vertex>\n'+vertex)
      .replace('#include <begin_vertex>','#include <begin_vertex>\n'+begin)
    shader.fragmentShader=shader.fragmentShader
      .replace('void main() {',declared+tools+fragmentHead(head)+'\nvoid main() {')
      .replace('#include <map_fragment>',`
        float rough=.9,cavity=1.,gloss=1.,metal=0.;
        vec2 slope=vec2(0.);
        ${surface}
      `)
      .replace('#include <color_fragment>','')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(rough,.06,1.);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>',rich?`
        { mat3 frame=frameAt(normal,${at}); normal=normalize(normal+faceDirection*(frame[0]*slope.x+frame[1]*slope.y)); }
      `:'')
      .replace('#include <lights_fragment_maps>',`
        irradiance*=cavity;
        #include <lights_fragment_maps>
        #ifdef RE_IndirectSpecular
          radiance*=gloss*cavity;
        #endif
      `)
  }
  return material
}
const uniformType=value=>value?.isTexture||value==null?'sampler2D':value?.isVector2?'vec2':
  value?.isColor||value?.isVector3?'vec3':typeof value==='boolean'?'bool':'float'
// The same varyings are declared for both stages.
const fragmentHead=head=>head.replace(/attribute [^;]+;/g,'').replace(/\/\*vertex\*\/[\s\S]*?\/\*end\*\//g,'')

// A box whose edges have been planed off. The shared corner normals round the
// chamfer, and inset is measured in metres by the shader, so a thin batten and
// a gatepost lose the same sliver of wood.
export function chamfered(){
  const position=[],normal=[],uv=[],inset=[],index=[]
  const at=(face,sign,u,v)=>{
    const p=[0,0,0],n=[0,0,0],i=[0,0,0]
    p[face]=sign*.5;n[face]=sign
    p[(face+1)%3]=u*.5;p[(face+2)%3]=v*.5
    i[(face+1)%3]=-u;i[(face+2)%3]=-v
    position.push(...p);normal.push(...n);inset.push(...i);uv.push(u*.5+.5,v*.5+.5)
    return position.length/3-1
  }
  const corner={}
  for(let face=0;face<3;face++) for(const sign of [-1,1]){
    const q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
      const i=at(face,sign,u,v),p=[0,0,0]
      p[face]=sign;p[(face+1)%3]=u;p[(face+2)%3]=v
      ;(corner[p.join()]??=[])[face]=i
      return i
    })
    index.push(...(sign>0?[q[0],q[1],q[2],q[0],q[2],q[3]]:[q[0],q[2],q[1],q[0],q[3],q[2]]))
  }
  const facing=(a,b,c)=>{
    // Wind each new triangle away from the middle of the box.
    const P=i=>[0,1,2].map(k=>position[i*3+k]+inset[i*3+k]*.1),[A,B,C]=[P(a),P(b),P(c)]
    const u=B.map((n,k)=>n-A[k]),v=C.map((n,k)=>n-A[k])
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
    index.push(...(n[0]*A[0]+n[1]*A[1]+n[2]*A[2]>0?[a,b,c]:[a,c,b]))
  }
  for(const c of Object.values(corner)) facing(c[0],c[1],c[2])
  for(let axis=0;axis<3;axis++) for(const u of [-1,1]) for(const v of [-1,1]){
    const f=(axis+1)%3,g=(axis+2)%3
    const [low,high]=[-1,1].map(s=>{const p=[0,0,0];p[axis]=s;p[f]=u;p[g]=v;return corner[p.join()]})
    facing(low[f],low[g],high[f])
    facing(high[f],high[g],low[g])
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('inset',new T.Float32BufferAttribute(inset,3))
  g.setIndex(index)
  return g
}

// Which way the grain runs, and where this point lies across and along it.
const boxGrain=`
  vec3 spans=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  vec3 extent=spans*.5;
  vec3 facing=abs(normal);
  vec3 axis=spans.x>=spans.y&&spans.x>=spans.z?vec3(1.,0.,0.):spans.y>=spans.z?vec3(0.,1.,0.):vec3(0.,0.,1.);
  vec3 trimmed=inset*min(vec3(planed),extent*.36);
  vec3 bench=position*spans+trimmed;
`

// Inside the family house, or inside the prison, no weather and no open sky.
const indoors=index=>index===2?'1.':index===0||index===3?
  '(1.-smoothstep(3.75,3.95,abs(place.x)))*(1.-smoothstep(3.3,3.5,abs(place.z)))*(1.-smoothstep(2.6,3.1,place.y))':'0.'

export function timberMaterial({quality,index,tex,wetness,rain,charred,moving=false}){
  const wet=index>2&&quality>0&&!moving
  return physical(quality,{
    key:'timber'+index+moving,at:'grainAt.xy',
    uniforms:{
      pine:{value:tex.pineWood},pineShape:{value:tex.pineWood.userData.relief},
      aged:{value:tex.timber},agedShape:{value:tex.timber.userData.relief},
      weathering:{value:tex.weathering},wetness,
      ...(charred?{firewear:{value:tex.firewear},coal:{value:tex.charcoal},coalShape:{value:tex.charcoal.userData.relief}}:{}),
      ...(wet?rain.uniforms:{})
    },
    head:(wet?rainSurface:'')+`
      varying vec4 grainAt;
      varying vec3 beam;
    `,
    vertex:`
      float planed=.011;
      ${boxGrain}
      float end=dot(facing,axis);
      // A slab too broad to be one timber was nailed up from boards, and the
      // short sides show boards too.
      vec3 rest=spans*(vec3(1.)-axis);
      if(end>.5&&max(rest.x,max(rest.y,rest.z))>.2){
        axis=rest.x>=rest.y&&rest.x>=rest.z?vec3(1.,0.,0.):rest.y>=rest.z?vec3(0.,1.,0.):vec3(0.,0.,1.);
        end=0.;
      }
      vec3 across=end>.5?(axis.x>.5?vec3(0.,1.,0.):vec3(1.,0.,0.)):vec3(1.)-axis-facing;
      vec3 along=end>.5?vec3(1.)-axis-across:axis;
      grainAt=vec4(dot(bench,across),dot(bench,along),dot(extent,across),dot(extent,along));
      beam=vec3(step(.5,end),fract(dot(instanceMatrix[3].xyz,vec3(.972,5.13,.357))+dot(facing,vec3(.21,.43,.77))),dot(spans,vec3(1.))-dot(spans,axis));
    `,
    begin:`
      // Nothing was sawn by machine: each end sits a little off the line.
      float farEnd=step(0.,dot(position,axis));
      float own=fract(dot(instanceMatrix[3].xyz,vec3(.972,5.13,.357)));
      vec3 off=fract(sin(vec3(1.7,3.1,5.9)*(own*31.+farEnd*7.3))*437.5)-.5;
      float slack=min(.013,.13*min(spans.x,min(spans.y,spans.z)));
      transformed+=(trimmed+off*2.*slack*(vec3(1.)-axis))/spans;
    `,
    surface:`
      vec3 place=worldAt();
      // The number of a timber arrives with rounding noise, and a hash would
      // turn that into grit all over the wood.
      float own=floor(beam.y*997.+.5)/997.;
      float inside=${indoors(index)};
      float near=length(vViewPosition);
      // Stains run on from board to board, unless the whole thing drives off.
      vec3 cloud=texture2D(weathering,${moving?'grainAt.xy*.31+own*7.':'vec2(place.x+place.z,place.y*.6)*.31+own'}).rgb;
      // Anything wider than a hand and a half was made up from boards.
      float wide=grainAt.z*2.;
      float boards=wide>.36&&beam.x<.5?floor(wide/.23+.5):1.;
      float lane=(grainAt.x/wide+.5)*boards,board=min(floor(lane),boards-1.);
      float seed=own*17.+board*3.7;
      float joint=boards>1.?(.5-abs(fract(lane)-.5))*wide/boards:1.;
      vec2 at=grainAt.xy*vec2(2.1,1.05)+hash2(seed);
      vec3 sound=texture2D(pine,at).rgb*1.9;
      vec3 split=texture2D(aged,at.yx.yx*vec2(.47,.66)+.3).rgb*2.1;
      vec3 facingUp=inverseTransformDirection(normalize(vNormal),viewMatrix);
      float eaves=smoothstep(2.04,3.,place.y)*(1.-inside);
      float foot=1.-smoothstep(.08,.72,place.y+.4*(cloud.g-.5));
      // Rain and sun raise the grain and take the colour. Eaves protect it.
      float age=(1.-inside)*clamp(.5+.8*(cloud.r-.42)+.3*foot+.42*max(0.,facingUp.y)-.35*eaves,0.,1.)+inside*.1*cloud.b;
      vec3 wood=mix(sound,split,age*.82);
      float tone=dot(vColor,vec3(.3,.59,.11));
      // Limewash, lacquer and paint keep the colour they were given.
      float painted=max(smoothstep(3.8,7.,vColor.r/max(.004,vColor.g)),smoothstep(1.02,1.3,vColor.b/max(.004,vColor.r)));
      vec3 stain=mix(tone*vec3(1.3,.97,.7),vColor,.3+.7*painted);
      stain=mix(stain,tone*vec3(1.2,1.12,1.02)+.012,age*.72*(1.-painted));
      wood*=stain*(.82+.42*hash1(seed+1.7))*(.78+.5*cloud.g);
      vec2 rim=grainAt.zw-abs(grainAt.xy);
      float edge=min(rim.x,rim.y+.02*beam.x);
      #ifdef RICH
        vec4 a=texture2D(pineShape,at),b=texture2D(agedShape,at*vec2(.47,.66)+.3);
        slope=slopeOf(a)*(1.-age)*.8+slopeOf(b)*age*1.25;
        rough=mix(.5+.42*roughOf(a),.62+.4*roughOf(b),age);
        #if DETAIL
          float close=1.-smoothstep(.7,2.6,near);
          if(close>0.){
            vec2 fine=at*vec2(4.3,3.1)+.37;
            vec4 c=texture2D(pineShape,fine);
            slope+=slopeOf(c)*close*.5;
            wood*=mix(1.,.55+.86*texture2D(pine,fine).g,close*.7);
          }
        #endif
        cavity=smoothstep(.05,.8,wood.g/max(.002,stain.g))*.5+.5;
      #endif
      if(beam.x>.5){
        // Sawn end: growth rings about an off-centre heart, opened by drying.
        vec2 heart=grainAt.xy-(hash2(own*9.)-.5)*grainAt.zw*1.1;
        float turn=atan(heart.y,heart.x),r=length(heart)*(1.+.05*sin(turn*3.+own*20.))+.006*cloud.r;
        float rings=.5+.5*sin(r*1100.);
        rings=mix(rings,.5,smoothstep(.3,1.4,fwidth(r*1100.)/3.14));
        float check=abs(sin(turn*1.5+own*40.+.35*sin(r*26.)))*r;
        float gap=(1.-smoothstep(.0008,.0034+fwidth(check),check))*smoothstep(.006,.03,r);
        wood=stain*(.52+.36*rings)*(.7+.5*cloud.b)*(1.-.8*gap);
        rough=.93;slope*=.25;cavity*=1.-.5*gap;
      }
      // Handled and knocked edges show paler wood. Dirt stays in the joints.
      float worn=(1.-smoothstep(.002,.007+.02*cloud.b,edge))*smoothstep(.34,.62,cloud.r+.3*(cloud.g-.3))*(1.-beam.x*.6);
      wood=mix(wood,tone*vec3(2.1,1.62,1.12)*(.7+.6*cloud.b),worn*.55*(1.-painted*.4));
      if(boards>1.){
        float gap=1.-smoothstep(.0012,.0036+fwidth(lane)*.4*wide/boards,joint);
        wood*=1.-.86*gap;
        cavity*=1.-.7*gap;
        slope.x+=(fract(lane)<.5?-1.:1.)*(1.-smoothstep(.002,.011,joint))*.6;
      }
      float handled=smoothstep(.55,.9,place.y)*(1.-smoothstep(1.25,1.7,place.y))*(1.-beam.x);
      rough-=.2*handled*(.4+inside)*cloud.b+.16*worn;
      wood*=mix(vec3(1.),vec3(.5,.45,.36),foot*(1.-inside)*.8);
      wood*=1.-(.34*eaves+inside*.42*smoothstep(1.7,2.7,place.y));
      diffuseColor.rgb=wood;
      gloss=mix(1.-.5*eaves,.16,inside);
      ${charred?`
        // Cover, tools and shoring keep their colour. The frames that burnt are
        // the neutral ones that streetFinishes picked out.
        float frame=1.-step(.0001,abs(vColor.r-vColor.b)+abs(vColor.r-vColor.g));
        vec3 fire=texture2D(firewear,at*vec2(.8,.5)).rgb;
        float burnt=smoothstep(.2,.62,fire.g*.7+.34*eaves+.3*cloud.r+.16*frame)*max(frame,.42);
        vec2 scales=at*vec2(1.6,1.9);
        vec3 embers=texture2D(coal,scales).rgb;
        vec4 scale=texture2D(coalShape,scales);
        // Charcoal breaks into blocks with a faint sheen, and the oldest edges
        // have gone to white ash.
        diffuseColor.rgb=mix(diffuseColor.rgb,embers.r*vec3(.052,.05,.049)+.17*vec3(1.,.98,.95)*smoothstep(.72,.95,fire.b+.4*worn)*embers.r,burnt);
        slope=mix(slope,slopeOf(scale)*1.5,burnt);
        rough=mix(rough,.36+.5*roughOf(scale),burnt);
        cavity=mix(cavity,embers.g,burnt);
      `:''}
      ${wet?`
        float open=1.-smoothstep(.1,.9,rainShadow(place.xz+.23*(cloud.rg-.5),place.y+.075));
        float film=wetness*open*(1.-inside);
        float soaked=film*(.5+.5*max(0.,facingUp.y));
        diffuseColor.rgb*=1.-.42*soaked;
        // Water levels the pores on top and runs off the raised fibres.
        float pool=film*smoothstep(.3,.95,facingUp.y)*smoothstep(.36,.8,cloud.b+.4*(1.-cavity));
        slope*=1.-.8*pool;
        rough=mix(rough,.34,soaked*.8);
        rough=mix(rough,.09,pool);
      `:''}
    `
  })
}

// Hwangto: ochre clay and chopped straw under a thin wash of lime.
export function clayMaterial({quality,index,tex,wetness,charred}){
  return physical(quality,{
    key:'clay'+index,at:'wallAt.xy',
    uniforms:{
      clay:{value:tex.plaster},clayShape:{value:tex.plaster.userData.relief},
      weathering:{value:tex.weathering},wetness,...(charred?{firewear:{value:tex.firewear}}:{})
    },
    head:`
      varying vec4 wallAt;
    `,
    vertex:`
      float planed=.016;
      ${boxGrain}
      vec3 across=facing.x>.5?vec3(0.,0.,1.):vec3(1.,0.,0.),up=vec3(1.)-facing-across;
      wallAt=vec4(dot(bench,across),dot(bench,up),extent.y,fract(dot(instanceMatrix[3].xz,vec2(.37,.71))));
    `,
    begin:'transformed+=trimmed/spans;',
    surface:`
      vec3 place=worldAt();
      float inside=${indoors(index)};
      float near=length(vViewPosition);
      vec2 at=wallAt.xy+wallAt.w*vec2(7.,3.);
      vec3 cloud=texture2D(weathering,at*.29).rgb;
      vec3 broad=texture2D(weathering,at*.083+.4).rgb;
      vec3 tone;vec4 shape;
      untiled(clay,clayShape,at*.44,broad.g,tone,shape);
      tone/=vec3(.59,.562,.515);
      #if DETAIL
        float close=1.-smoothstep(.8,3.2,near);
        if(close>0.){
          vec2 fine=at.yx*1.93+.31;
          tone*=mix(vec3(1.),texture2D(clay,fine).rgb/vec3(.59,.562,.515),close*.5);
          shape.xy+=(texture2D(clayShape,fine).xy-.5)*close*.7;
        }
      #endif
      // A swept room is mended every autumn. Street walls are left to the rain.
      float neglect=mix(.92,.42,inside);
      tone=mix(vec3(1.),tone,neglect);
      slope=slopeOf(shape)*mix(1.15,.55,inside);
      rough=.8+.2*roughOf(shape);
      cavity=mix(1.,smoothstep(.12,.7,tone.g),.5);
      float light=dot(vColor,vec3(.3,.59,.11));
      vec3 lime=mix(vColor,light*vec3(1.17,1.0,.76),.55)*(1.02+.2*cloud.b);
      vec3 earth=light*vec3(.86,.62,.4);
      float splash=(1.-smoothstep(.18,1.15,place.y+.6*(cloud.b-.5)))*(1.-inside);
      float eaves=smoothstep(2.1,2.9,place.y)*(1.-inside);
      float run=texture2D(weathering,at*vec2(1.7,.13)).g;
      float under=(1.-smoothstep(.1,.95,wallAt.z-wallAt.y+.3*(cloud.g-.5)))*(1.-inside);
      float seep=under*smoothstep(.4,.8,run+.19*cloud.r);
      // The wash goes first where water strikes, and the clay shows warm below.
      float bare=smoothstep(.62,.7,.54*cloud.r+.3*broad.r+.44*splash+.2*seep-.2*(tone.g-1.)-.2*inside);
      vec3 wall=mix(lime,earth,bare*.85);
      wall*=1.-.3*seep-.2*splash*run;
      wall*=mix(vec3(1.),vec3(.56,.52,.42),(1.-smoothstep(.02,.4,place.y+.35*(cloud.g-.5)))*(1.-.5*inside));
      wall*=1.-.3*eaves;
      // Lamp and floor smoke gather under the ceiling of a lived-in room.
      wall*=1.-inside*.34*smoothstep(1.5,2.7,place.y+.5*cloud.g);
      diffuseColor.rgb=wall*tone;
      gloss=mix(1.-.4*eaves,.2,inside);
      ${charred?`
        vec3 fire=texture2D(firewear,at*.34).rgb;
        float soot=smoothstep(.4,.92,fire.g*.8+.5*smoothstep(1.2,2.9,place.y)+.25*run-.16*cloud.b);
        float spalled=1.-smoothstep(.3,.5,fire.r);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.82,.6,.46),spalled);
        diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.92,.94,.97),vec3(.017,.0165,.0165)*(.6+.8*cloud.b)*tone,soot*.95);
        slope*=1.+.6*spalled;
        diffuseColor.rgb*=1.-wetness*(.22+.24*seep);
        rough-=wetness*(.18+.3*seep);
      `:''}
    `
  })
}

// Fieldstone bedded in clay, and coursed brick. Projected in world space so
// the courses run on round corners and buttresses.
export function stoneMaterial({quality,index,tex,wetness},map,{scale,mean,mortar=0,bump=1}){
  return physical(quality,{
    key:'stone'+scale+index,at:'courseAt',
    uniforms:{stone:{value:map},stoneShape:{value:map.userData.relief},weathering:{value:tex.weathering},wetness},
    head:`
      varying vec2 courseAt;
    `,
    vertex:`
      float planed=.02;
      ${boxGrain}
      vec3 set=(instanceMatrix*vec4(position+trimmed/spans,1.)).xyz;
      courseAt=facing.y>.5?set.xz:vec2(set.x+set.z,set.y);
    `,
    begin:'transformed+=trimmed/spans;',
    surface:`
      vec3 place=worldAt();
      float inside=${indoors(index)};
      vec2 at=courseAt*${scale};
      vec3 cloud=texture2D(weathering,courseAt*.27).rgb;
      vec4 shape=texture2D(stoneShape,at);
      vec3 tone=texture2D(stone,at).rgb/vec3(${mean});
      #if DETAIL
        float close=1.-smoothstep(.8,3.4,length(vViewPosition));
        if(close>0.){
          vec2 fine=at.yx*3.7+.21;
          tone*=mix(vec3(1.),texture2D(stone,fine).rgb/vec3(${mean}),close*.45);
          shape.xy+=(texture2D(stoneShape,fine).xy-.5)*close*.6;
        }
      #endif
      slope=slopeOf(shape)*${bump.toFixed(2)};
      rough=.7+.3*roughOf(shape);
      cavity=.45+.55*smoothstep(.15,.75,tone.g);
      float light=dot(vColor,vec3(.3,.59,.11));
      diffuseColor.rgb=mix(vColor,vec3(light),${mortar?'.55':'.25'})*tone*(.8+.45*cloud.b);
      float damp=1.-smoothstep(.03,.6,place.y+.5*(cloud.g-.5));
      vec3 up=inverseTransformDirection(normalize(vNormal),viewMatrix);
      float moss=(1.-inside)*smoothstep(.6,.82,.42*damp+.5*cloud.r+.34*max(0.,up.y)+.2*(1.-cavity));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.5,.42),damp);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.092,.028)*(.5+tone.g*.8),moss*.75);
      diffuseColor.rgb*=1.-.3*wetness*(1.-inside);
      rough-=.42*wetness*(1.-inside)*(1.-moss);
      gloss=1.-.8*inside;
    `
  })
}

// Relief of a roof is only a function of the distance across it and the course,
// so the ray can be walked without reading a texture.
const roofUv=`
  vec2 span=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
  roofAt.zw=instanceMatrix[3].xz;
  if(endSlope>.5) span=span.yx;
  roofAt.xy=uv*vec2(span.x,length(vec2(span.y*.48,length(instanceMatrix[1].xyz))));
  roofEdge=uv.y;
`

// Giwa: rows of half-round cover tiles over broad shallow pans, laid in clay.
export function tileMaterial({quality,index,tex,wetness},rows=false){
  return physical(quality,{
    key:'giwa'+index+rows,at:'roofAt.xy',look:rows?{vertexColors:true}:{side:T.DoubleSide},defines:rows?{ROWS:1}:{},
    uniforms:{lichen:{value:tex.giwa},lichenShape:{value:tex.giwa.userData.relief},weathering:{value:tex.weathering},wetness},
    head:`
      varying vec4 roofAt;
      varying float roofEdge;
      ${rows?'varying float turned;\n/*vertex*/attribute vec4 roof;attribute float lie;/*end*/':'/*vertex*/attribute float endSlope;/*end*/'}
    `,
    vertex:rows?'roofAt=roof;roofEdge=1.;turned=lie;':roofUv,
    surface:`
      const float pitch=.262;
      vec2 at=roofAt.xy;
      float near=length(vViewPosition);
      vec2 roll=vec2(0.);
      float depth=0.;
      #define ROW(x) (fract((x)/pitch)-.5)
      #define COVER(x) sqrt(max(0.,1.-ROW(x)*ROW(x)*13.62))*.066
      #define PAN(x) .12*ROW((x)+.5*pitch)*ROW((x)+.5*pitch)
      #define ROOF(x) max(COVER(x),PAN(x))
      #ifdef RICH
        #if DETAIL && !defined(ROWS)
        if(near<34.){
          // Walk the ray down into the pans so the covers hide them edge on.
          mat3 frame=frameAt(normalize(vNormal),at);
          vec3 eye=normalize(vViewPosition)*frame;
          vec2 slide=eye.xy/max(.16,abs(eye.z))*.066;
          float level=1.,drop=1./12.,last=0.;
          vec2 walk=at;
          for(int i=0;i<12;i++){
            float h=ROOF(walk.x)/.066;
            if(h>=level){
              float over=h-level,under=level+drop-last;
              walk+=slide*drop*over/max(.001,over+under);
              level+=drop*over/max(.001,over+under);
              break;
            }
            last=h;level-=drop;walk-=slide*drop;
          }
          depth=1.-clamp(level,0.,1.);
          at=mix(walk,at,smoothstep(24.,34.,near));
        }
        #endif
      #endif
      float row=ROW(at.x),lie=row*pitch/.071;
      #ifdef ROWS
        lie=clamp(turned,-1.,1.);
      #endif
      float isCover=1.-smoothstep(.92,1.02,abs(lie));
      #ifdef ROWS
        isCover=1.;
      #endif
      float col=floor(at.x/pitch)+.5*(1.-isCover);
      float courses=at.y/mix(.235,.31,isCover)+hash1(col*3.1+floor(roofAt.z))*.8;
      float course=floor(courses),within=fract(courses);
      float tile=hash1(course*7.3+col*31.7+floor(roofAt.w));
      float smallness=1.-smoothstep(9.,30.,near);
      vec2 world=roofAt.xy+roofAt.zw;
      vec3 cloud=texture2D(weathering,world*.12).rgb;
      vec3 crust=texture2D(lichen,world*.55+tile*3.).rgb;
      vec4 shape=texture2D(lichenShape,world*.55+tile*3.);
      float light=dot(vColor,vec3(.3,.59,.11));
      // Reduction firing leaves blue-black clay with paler, ashy faces.
      vec3 fired=mix(vColor,vec3(light),.6)*(.74+.62*tile*mix(.55,1.,smallness))*(.68+.7*crust.g);
      float growth=smoothstep(.45,.72,.55*cloud.r+.5*(crust.g-.46)+.24*(1.-isCover)+.12*cloud.g);
      fired=mix(fired,light*vec3(1.42,1.5,1.12)*(.4+crust.g),growth*.55);
      float moss=smoothstep(.62,.8,cloud.g+.3*(1.-isCover)+.2*(.5-crust.r));
      fired=mix(fired,vec3(.06,.072,.026)*(.5+crust.g),moss*.6);
      // Lower edge of each tile stands proud of the one it laps.
      float lip=1.-smoothstep(.0,.07,within);
      float lap=smoothstep(.9,1.,within);
      float curve=isCover>.5?-lie*1.35/sqrt(max(.08,1.-lie*lie*.92)):row*1.25;
      slope=vec2(clamp(-curve,-2.4,2.4),0.)*mix(.72,1.,smallness);
      #ifdef ROWS
        slope=vec2(0.);
      #endif
      slope.y+=(lip*.5)*smallness;
      slope+=slopeOf(shape)*.5*smallness;
      float valley=isCover>.5?mix(.62,1.,smoothstep(1.,.45,abs(lie))):mix(.34,.8,smoothstep(.27,.5,abs(row)));
      cavity=valley*(1.-.55*lap*smallness);
      diffuseColor.rgb=fired*mix(.8,1.,cavity)*(1.-.5*lap*smallness)*(1.+.22*lip*smallness);
      rough=.58+.3*crust.g+.12*growth-.4*wetness;
      diffuseColor.rgb*=1.-.35*wetness;
      float fringe=1.-smoothstep(-.046,.024,roofEdge+.03*cloud.g);
      diffuseColor.rgb*=1.-.45*fringe;
      #ifdef ROWS
        if(turned>1.5){
          // Ridges are stacked flat tile with lime squeezed between the courses.
          float level=(turned-2.)*.25;
          float seam=min(abs(level-.0375),min(abs(level-.0875),abs(level-.1225)));
          float lime=1.-smoothstep(.004,.009+fwidth(level)*.5,seam);
          diffuseColor.rgb=mix(light*vec3(.92,.96,1.)*(.5+.75*crust.g)*(.75+.5*cloud.b),vec3(.42,.4,.35)*(.6+.5*crust.g),lime*.8*step(level,.16));
          slope=slopeOf(shape)*.6;cavity=.75+.25*smoothstep(0.,.1,level);rough=.8;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.072,.026)*(.5+crust.g),moss*.5);
        }
      #endif
    `
  })
}

// Rice straw laid in courses each winter over the old roof and roped down.
export function thatchMaterial({quality,index,tex,wetness},rows=false){
  return physical(quality,{
    key:'thatch'+index+rows,at:'roofAt.xy',look:{side:T.DoubleSide,vertexColors:rows},defines:rows?{ROWS:1}:{},
    uniforms:{straw:{value:tex.straw},strawShape:{value:tex.straw.userData.relief},weathering:{value:tex.weathering},wetness},
    head:`
      varying vec4 roofAt;
      varying float roofEdge;
      ${rows?'varying float turned;\n/*vertex*/attribute vec4 roof;attribute float lie;/*end*/':'/*vertex*/attribute float endSlope;/*end*/'}
    `,
    vertex:rows?'roofAt=roof;roofEdge=1.;turned=lie;':roofUv,
    surface:`
      vec2 at=roofAt.xy,world=at+roofAt.zw;
      float near=length(vViewPosition);
      vec3 cloud=texture2D(weathering,world*.16).rgb;
      vec3 lump=texture2D(weathering,world*vec2(.62,.31)+.3).rgb;
      // Bundles lap one another about a forearm apart and never quite level.
      float courses=(at.y+.12*lump.r+.05*lump.b)/.44;
      float within=fract(courses),course=floor(courses);
      vec2 fibre=vec2(at.x+.03*sin(at.y*3.+course*2.)+hash1(course)*3.,at.y)*vec2(.95,.8);
      vec3 tone;vec4 shape;
      untiled(straw,strawShape,fibre,cloud.g,tone,shape);
      tone/=vec3(.371,.332,.259);
      slope=slopeOf(shape)*1.3;
      #if DETAIL
        float close=1.-smoothstep(1.4,6.,near);
        if(close>0.){
          vec2 fine=fibre*vec2(2.7,2.1)+.4;
          tone*=mix(vec3(1.),texture2D(straw,fine).rgb/vec3(.371,.332,.259),close*.6);
          slope+=slopeOf(texture2D(strawShape,fine))*close*.7;
        }
      #endif
      float light=dot(vColor,vec3(.3,.59,.11));
      // One winter turns gold straw grey-brown. Fresh bundles stay pale.
      vec3 fresh=light*vec3(1.5,1.12,.56),old=light*vec3(1.03,.9,.68);
      vec3 thatch=mix(old,fresh,smoothstep(.45,.75,lump.g+.2*hash1(course+floor(at.x*1.4)))*.75)*(.72+.6*cloud.b);
      float moss=smoothstep(.62,.84,cloud.r+.22*(1.-within)*lump.g+.1*roofEdge);
      thatch=mix(thatch,light*vec3(.5,.56,.24),moss*.6);
      float butt=1.-smoothstep(0.,.16,within),shade=smoothstep(.86,1.,within);
      thatch*=(1.+.28*butt)*(1.-.5*shade);
      slope.y+=.55*butt-.3*shade;
      slope.x+=(lump.r-.5)*.8;
      cavity=(1.-.5*shade)*(.5+.5*smoothstep(.2,.9,tone.g));
      #ifdef ROWS
        thatch=mix(old,fresh,.35+.4*lump.g)*(.6+.6*cloud.b)*turned;
        slope*=.6;cavity=min(1.,turned);
      #endif
      // Rope net, pegged under the eaves against the wind.
      vec2 net=vec2(at.x+.06*lump.g,at.y+.09*lump.r)/vec2(.62,.7);
      vec2 cell=(abs(fract(net)-.5)-.5)*vec2(.62,.7);
      vec2 rope=1.-smoothstep(vec2(.009),vec2(.013)+fwidth(net)*.4,abs(cell));
      float cord=max(rope.x,rope.y);
      #ifdef ROWS
        cord=0.;
      #endif
      if(cord>0.){
        float lay=rope.x>rope.y?at.y+cell.x*1.6:at.x+cell.y*1.6;
        thatch=mix(thatch,light*vec3(1.25,1.02,.62)*(.62+.5*abs(sin(lay*150.))),cord*.92);
        slope=mix(slope,cell.x*cell.x<cell.y*cell.y?vec2(cell.x*90.,0.):vec2(0.,cell.y*90.),cord);
      }
      vec2 pressed=1.-smoothstep(.012,.06,abs(cell));
      #ifndef ROWS
        thatch*=1.-.32*max(pressed.x,pressed.y)*(1.-cord);
      #endif
      diffuseColor.rgb=thatch*mix(tone,vec3(1.),cord*.7);
      float fringe=1.-smoothstep(-.046,.03,roofEdge+.034*cloud.g);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.5,.44,.38),fringe);
      diffuseColor.rgb*=1.-.4*wetness;
      rough=.86-.3*wetness;
      gloss=.6;
    `
  })
}

// Trunks. moss climbs the shaded foot, lichen sits higher and drier.
export function barkMaterial({quality,index,tex,wetness,evening},map,pine){
  return physical(quality,{
    key:'bark'+pine+index,at:'barkAt',
    uniforms:{bark:{value:map},barkShape:{value:map.userData.relief},weathering:{value:tex.weathering},wetness,evening},
    head:`
      varying vec2 barkAt;
      varying vec4 trunk;
    `,
    vertex:`
      barkAt=uv+instanceMatrix[3].xz*.35;
      trunk=vec4((instanceMatrix*vec4(position,0.)).xyz+vec3(instanceMatrix[3].x,0.,instanceMatrix[3].z),position.y);
    `,
    surface:`
      vec2 at=barkAt*${pine?'vec2(1.,.8)':'vec2(1.,.62)'};
      vec3 tone=texture2D(bark,at).rgb/${pine?'vec3(.443,.404,.364)':'vec3(.485,.461,.424)'};
      vec4 shape=texture2D(barkShape,at);
      #if DETAIL
        float close=1.-smoothstep(1.2,4.5,length(vViewPosition));
        if(close>0.){
          vec2 fine=at*3.1+.37;
          tone*=mix(vec3(1.),texture2D(bark,fine).rgb/${pine?'vec3(.443,.404,.364)':'vec3(.485,.461,.424)'},close*.5);
          shape.xy+=(texture2D(barkShape,fine).xy-.5)*close*.7;
        }
      #endif
      slope=slopeOf(shape)*1.5;
      vec2 local=vec2(trunk.x+trunk.z,trunk.y);
      vec3 cloud=texture2D(weathering,local*.5).rgb;
      float root=1.-smoothstep(.02,.6,trunk.y);
      cavity=.35+.65*smoothstep(.15,.95,tone.g);
      float light=dot(vColor,vec3(.3,.59,.11));
      vec3 skin=light*${pine?
        // Korean red pine sheds its plates higher up and glows orange.
        'mix(vec3(1.18,.98,.8),vec3(1.9,1.02,.55),smoothstep(1.6,4.6,trunk.y+1.4*(cloud.g-.5)))':
        'vec3(1.12,1.,.84)'}*(.75+.55*cloud.b);
      vec3 wood=skin*tone;
      float moss=smoothstep(.62,.9,cloud.g+.4*root+.2*(1.-cavity));
      float lichen=smoothstep(.68,.78,cloud.r+.12*(tone.g-1.));
      wood=mix(wood,vec3(.23,.25,.19)*tone.g,lichen*.5);
      wood=mix(wood,vec3(.07,.085,.025)*(.4+tone.g),moss*.62);
      wood*=1.-.45*root-.32*wetness;
      diffuseColor.rgb=wood;
      rough=.72+.28*roughOf(shape)-.34*wetness*(1.-moss);
    `
  })
}

// Sun on a leaf, from either side. Needs wetness, and thin set per pixel.
// A far leaf is smaller than a pixel. Cut the card where its picture ends up
// close, and farther off drop the right share of its pixels, another share in
// every jittered frame, so that the average is as thin as the real crown.
// A plant that the camera walks into opens before it can fill the view: gone at
// half a metre, whole again past one. The pattern stays put on the screen, and
// the depth that occlusion is worked out from opens with the colour.
export function opens(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    {
      float room=smoothstep(.45,1.1,length(vViewPosition));
      if(room<1. && room<.02+.98*fract(52.982919*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))) discard;
    }
  `)
}
export const softCut=(at,size)=>`
      {
        vec2 texel=fwidth(${at})*${size};
        float far=smoothstep(.6,2.4,log2(max(max(texel.x,texel.y),1.)));
        float noise=fract(52.982919*fract(dot(gl_FragCoord.xy+fract(${at}*911.)*61.,vec2(.06711056,.00583715))));
        float kept=mix(clamp((diffuseColor.a-.34)/max(fwidth(diffuseColor.a),.002)+.5,0.,1.),diffuseColor.a,far);
        if(kept<.03+.94*noise) discard;
        diffuseColor.a=1.;
      }
`
export const leafLight=`
      float thin;
      void RE_Direct_Leaf(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in LambertMaterial material,inout ReflectedLight reflectedLight){
        float facing=dot(geometryNormal,directLight.direction);
        vec3 lit=BRDF_Lambert(material.diffuseColor)*directLight.color;
        reflectedLight.directDiffuse+=lit*saturate(facing*.82+.18);
        // Light that has been through a leaf keeps its yellow and green.
        vec3 tinted=mix(vec3(1.),material.diffuseColor/max(.02,max(material.diffuseColor.r,material.diffuseColor.g)),.55);
        reflectedLight.directDiffuse+=lit*tinted*thin*saturate(.25-facing*.95)*1.7;
        vec3 between=normalize(directLight.direction+geometryViewDir);
        reflectedLight.directDiffuse+=directLight.color*pow(saturate(dot(geometryNormal,between)),18.)*(.012+.05*wetness)*thin;
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Leaf
`

// Leaves, needles and petals on cards. The relief map says how each leaf is
// turned and how much sun comes through it, so a crown lights up from behind
// in patches and the twigs stay dark. later is what the buds open into.
export function foliageMaterial({quality,map,later,wind,spring,wetness,key,petals=1}){
  const material=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.3,alphaToCoverage:quality>0})
  material.customProgramCacheKey=()=>'spray'+key+!!later+quality
  material.defines={RICH:quality>0?1:0,LATER:later?1:0}
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{wind,spring,wetness,turned:{value:map.userData.relief}},
      later?{laterMap:{value:later},laterTurned:{value:later.userData.relief}}:{})
    opens(shader)
    shader.vertexShader='uniform float wind;\nvarying float crownLight;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 world=(instanceMatrix*vec4(position,1.)).xyz;
      crownLight=smoothstep(1.4,4.8,position.y);
      float breeze=sin(wind+world.x*.8+world.z*.51);
      float pulse=.66+.33*sin(wind*.36+world.x*.11);
      float bend=fract(uv.y*2.);
      float flutter=sin(wind*2.4+world.y*3.9+world.z*4.8);
      vec2 motion=vec2(breeze*.108+flutter*.028,flutter*.037);
      transformed.xz+=bend*pulse*(motion*mat2(normalize(instanceMatrix[0].xz),normalize(instanceMatrix[2].xz)));
      transformed.y+=bend*flutter*.029;
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_lambert_pars_fragment>',`
      #include <lights_lambert_pars_fragment>
      uniform float spring,wetness;
      uniform sampler2D turned;
      #if LATER
        uniform sampler2D laterMap,laterTurned;
      #endif
      varying float crownLight;
      ${leafLight}
    `).replace('#include <map_fragment>',`
      vec4 leaf=texture2D(map,vMapUv);
      vec3 way=texture2D(turned,vMapUv).rgb;
      #if LATER
        if(spring>.02){
          vec4 open=texture2D(laterMap,vMapUv);
          open.a*=smoothstep(0.,.8,spring);
          if(open.a>leaf.a*.6){leaf=open;way=texture2D(laterTurned,vMapUv).rgb;}
        }
      #endif
      diffuseColor*=leaf;
      thin=way.b;
    `).replace('#include <lights_fragment_maps>',`
      #include <lights_fragment_maps>
      // Light goes from leaf to leaf several times before it is lost.
      irradiance*=1.+${(.45*petals).toFixed(2)}*thin;
    `).replace('#include <alphatest_fragment>',quality?`
      // A spray seen nearly edge-on smears its needles along the card. Close
      // by it thins out instead. Far off it still fills the crown.
      vec3 card=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
      diffuseColor.a*=mix(1.,smoothstep(.1,.42,abs(dot(card,normalize(vViewPosition)))),smoothstep(17.,8.,length(vViewPosition)));
    `+softCut('vMapUv','1536.'):'#include <alphatest_fragment>').replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
      #if RICH
      {
        // vNormal is already bent to the crown. Lean it by each leaf's own tilt.
        vec2 lean=way.rg*2.-1.;
        normal=normalize(vNormal+vec3(lean,0.)*.85);
      }
      #endif
    `)
  }
  return material
}

// Loose stones on the ground: granite, quartz and river slate by turns.
export function pebbleMaterial({quality,index,tex,wetness}){
  return physical(quality,{
    key:'pebble'+index,at:'stoneAt.xy',look:{vertexColors:true},
    uniforms:{stone:{value:tex.foundation},stoneShape:{value:tex.foundation.userData.relief},wetness},
    head:'varying vec3 stoneAt;\n',
    vertex:'stoneAt=vec3((instanceMatrix*vec4(position,1.)).xz+position.y*.1,fract(dot(instanceMatrix[3].xz,vec2(7.31,3.93))));',
    surface:`
      vec2 at=stoneAt.xy*4.+stoneAt.z*9.;
      vec3 rock=texture2D(stone,at).rgb/vec3(.47,.442,.394);
      float light=dot(vColor,vec3(.3,.59,.11));
      vec3 kind=stoneAt.z<.45?vec3(1.02,1.,.94):stoneAt.z<.75?vec3(1.12,.98,.8):vec3(.74,.72,.68);
      // Dust and ash from the road lie on all of them.
      diffuseColor.rgb=mix(vColor,light*vec3(1.08,.98,.84),.75)*kind*rock*(${index===3||index===6?'.2+.14':'.66+.38'}*fract(stoneAt.z*5.7))*(1.-.4*wetness);
      slope=slopeOf(texture2D(stoneShape,at))*.8;
      rough=.8-.5*wetness;
      cavity=smoothstep(.05,.4,light);
    `
  })
}

// Posts, rails and handles: rounds split from a trunk and left out of doors.
// Whatever isn't the colour of wood is taken for iron, cord or clay.
export function poleMaterial({quality,index,tex,wetness}){
  return physical(quality,{
    key:'pole'+index,at:'poleAt.xy',
    uniforms:{
      pine:{value:tex.pineWood},pineShape:{value:tex.pineWood.userData.relief},
      aged:{value:tex.timber},agedShape:{value:tex.timber.userData.relief},
      weathering:{value:tex.weathering},wetness
    },
    head:'varying vec4 poleAt;\nvarying vec3 capAt;\n',
    vertex:`
      vec3 spans=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      poleAt=vec4(uv.x*3.14*max(spans.x,spans.z),position.y*spans.y,max(spans.x,spans.z),fract(dot(instanceMatrix[3].xyz,vec3(.972,5.13,.357))));
      capAt=vec3(position.xz*spans.xz,step(.9,abs(normal.y)));
    `,
    surface:`
      vec3 place=worldAt();
      float own=floor(poleAt.w*997.+.5)/997.;
      float woody=smoothstep(1.2,1.6,vColor.r/max(.004,vColor.b))*smoothstep(.02,.05,poleAt.z);
      vec2 at=poleAt.xy*vec2(1.7,.9)+hash2(own*17.);
      vec3 cloud=texture2D(weathering,poleAt.xy*vec2(.9,.4)+own*7.).rgb;
      float age=clamp(.5+.9*(cloud.r-.42),0.,1.);
      vec3 grain=mix(texture2D(pine,at).rgb*1.9,texture2D(aged,at*vec2(.6,.7)+.3).rgb*2.1,age*.8);
      float tone=dot(vColor,vec3(.3,.59,.11));
      vec3 stain=mix(mix(tone*vec3(1.3,.97,.7),vColor,.3),tone*vec3(1.2,1.12,1.02)+.012,age*.66);
      float foot=1.-smoothstep(.03,.45,place.y+.25*(cloud.g-.5));
      vec3 wood=grain*stain*(.85+.36*hash1(own*17.+1.7))*(.78+.5*cloud.g)*mix(vec3(1.),vec3(.5,.45,.36),foot*.8);
      slope=slopeOf(texture2D(pineShape,at))*(1.-age)+slopeOf(texture2D(agedShape,at*vec2(.6,.7)+.3))*age*1.2;
      cavity=.55+.45*smoothstep(.05,.8,wood.g/max(.002,stain.g));
      rough=.82;
      if(capAt.z>.5){
        float r=length(capAt.xy)*(1.+.06*sin(atan(capAt.y,capAt.x)*3.+own*20.));
        float rings=mix(.5+.5*sin(r*1100.),.5,smoothstep(.3,1.4,fwidth(r*1100.)/3.14));
        wood=stain*(.6+.35*rings)*(.7+.5*cloud.b);
        slope*=0.;
      }
      wood*=1.-.3*wetness;
      diffuseColor.rgb=mix(vColor*(.72+.5*cloud.b),wood,woody);
      slope*=woody;
      rough=mix(.68,rough,woody)-.25*wetness;
    `
  })
}

// Onggi: dark ash glaze over iron clay. It pools in the throwing rings, runs
// thin on the shoulder and stops short of the foot.
export function onggiMaterial({quality,index,tex,wetness}){
  return physical(quality,{
    key:'onggi'+index,at:'potAt.xy',
    uniforms:{weathering:{value:tex.weathering},wetness},
    head:'varying vec4 potAt;varying vec2 kiln;\n',
    vertex:`
      kiln=fract(vec2(dot(instanceMatrix[3].xz,vec2(5.13,12.78)),dot(instanceMatrix[3].xz,vec2(3.71,1.37))));
      potAt=vec4(uv.x*3.14159*length(instanceMatrix[0].xyz),uv.y*1.55*length(instanceMatrix[1].xyz),uv);
    `,
    surface:`
      float near=length(vViewPosition),up=potAt.w;
      vec3 cloud=texture2D(weathering,potAt.zw*vec2(1.,.5)+kiln).rgb;
      vec3 fine=texture2D(weathering,potAt.xy*5.+kiln.yx).rgb;
      float run=texture2D(weathering,vec2(potAt.z*5.+kiln.x,potAt.w*.12)).g;
      float light=dot(vColor,vec3(.3,.59,.11));
      float foot=1.-smoothstep(.045,.07,up+.03*(run-.5));
      float thin=smoothstep(.3,.62,up*.7+.5*(run-.35));
      // Two fingers drawn through the wet slip, or plain combed rings.
      float turn=up-.4+.01*sin(12.566*potAt.z+kiln.x*7.);
      float wave=.03*sin(6.2832*potAt.z*(5.+floor(5.*kiln.x)));
      float line=1.-smoothstep(.004,.011+fwidth(up),abs(turn-wave));
      float rings=1.-smoothstep(.002,.007+fwidth(up),abs(.05-abs(turn)));
      float drawn=max(line*step(.45,kiln.x),rings*step(.2,kiln.x))*(1.-smoothstep(6.,14.,near));
      vec3 glaze=mix(light*vec3(.62,.36,.2),light*vec3(1.9,1.05,.5),thin*.75+.25*cloud.r);
      glaze*=.7+.5*cloud.b+.12*fine.g;
      glaze=mix(glaze,light*vec3(2.5,1.7,1.),drawn*.6);
      vec3 bare=vec3(.17,.085,.045)*(.7+.6*fine.g);
      // Soy, dust and rain leave a dull bloom that a cloth never quite reaches.
      float bloom=smoothstep(.5,.85,cloud.g+.25*fine.r-.3*abs(up-.5));
      diffuseColor.rgb=mix(mix(glaze,vec3(.26,.22,.17),bloom*.3),bare,foot);
      diffuseColor.rgb*=1.-.8*smoothstep(.8,.88,up);
      float groove=sin(up*150.+run*4.);
      slope=vec2((fine.r-.5)*.12,groove*.09*(1.-smoothstep(3.,9.,near))+drawn*.12);
      rough=mix(.17+.22*bloom+.1*fine.b+.1*thin,.85,foot)-.05*wetness;
      cavity=mix(1.,.55,1.-smoothstep(0.,.16,up));
      gloss=.8;
    `
  })
}

// Bush clover and willow, woven over and under round upright stakes.
export function basketMaterial({quality,index,tex,wetness}){
  return physical(quality,{
    key:'basket'+index,at:'caneAt',look:{side:T.DoubleSide},
    uniforms:{weathering:{value:tex.weathering},wetness},
    head:'varying vec2 caneAt;varying float order;\n',
    vertex:`
      caneAt=uv*vec2(3.0,1.1);
      order=fract(dot(instanceMatrix[3].xz,vec2(5.13,2.78)));
    `,
    surface:`
      vec2 uvAt=caneAt/vec2(3.,1.1);
      vec2 strand=uvAt*vec2(37.,23.);
      float row=floor(strand.y),phase=mod(row,2.)*3.14159;
      float over=sin(3.14159*strand.x+phase),curve=fract(strand.y)*2.-1.;
      float rim=step(.348,uvAt.y)*step(uvAt.y,.628);
      vec3 cloud=texture2D(weathering,uvAt*vec2(2.,.7)+order).rgb;
      float tone=fract(sin(row*17.3+floor(strand.x*.14)*3.1+order*50.)*437.5);
      float fibre=texture2D(weathering,strand*vec2(.05,1.7)+row*.37).g;
      float light=dot(vColor,vec3(.3,.59,.11));
      float seen=1.-smoothstep(.3,.9,fwidth(strand.y));
      float height=sqrt(max(0.,1.-curve*curve))*(.6+.4*over);
      if(rim>.5){height=.6+.4*cos(6.283*strand.x*3.);}
      vec3 cane=mix(vColor,light*vec3(1.3,1.02,.68),.5)*(.6+.55*tone)*(.75+.5*fibre)*(.7+.5*cloud.b);
      diffuseColor.rgb=cane*mix(1.,.28+.9*height,seen)*(1.-.3*wetness);
      slope=rim>.5?vec2(sin(6.283*strand.x*3.)*.8,curve*.2)*seen:vec2(-cos(3.14159*strand.x+phase)*.5,curve*1.1)*seen;
      rough=.62+.2*fibre-.3*wetness;
      cavity=mix(.8,.35+.65*height,seen);
    `
  })
}
