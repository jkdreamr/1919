import * as T from 'three'
import {tools} from './surfaces.js'
import {rainSurface} from './nature.js'

// Village ground. Four scanned layers meet along their own height, so stones
// stand out of the dust and grass closes over them, instead of cross-fading.
// Each layer has its slopes in red and green and its height in blue.
//   base    whatever lies there when nobody walks on it
//   track   packed by feet, hooves and wheels
//   stones  shed from the crown of the road and washed out of the banks
//   cover   turf, or snow in the winter camp
const layers=[
  ['loam','packed','stones','turf'],['loam','packed','stones','turf'],['loam','packed','stones','turf'],
  ['burnt','packed','stones','burnt'],['loam','mud','stones','snow'],['loam','mud','stones','turf'],['burnt','mud','stones','turf']
]
// Tints for base, track, stones and cover. The scans hold real albedo.
const tints=[
  ['1.2,1.12,1.','1.16,1.06,.92','1.1,1.04,.94','1.15,1.12,.9'],
  ['1.1,1.06,1.02','1.02,.98,.92','1.,.98,.95','1.,1.,.9'],
  ['1.,1.,1.','1.,1.,1.','1.,1.,1.','1.,1.,1.'],
  ['1.5,1.5,1.5','.5,.5,.52','.42,.43,.45','2.3,2.35,2.4'],
  ['1.,.98,.95','1.05,1.,.97','.9,.92,.96','1.,1.,1.'],
  ['1.,1.,1.','1.,1.,1.','1.,1.,1.','1.,1.,1.'],
  ['1.,1.,1.02','.62,.62,.64','.42,.43,.46','.62,.5,.42']
]

// Where carts, feet and grass go, from a point in metres. The ground paints it
// and the turf grows by it, so blades stand only where the scan is green.
export const roadLayout=(index,spacing)=>`
      vec3 broad=texture2D(weathering,metres*.039).rgb;
      vec3 patchy=texture2D(weathering,metres*.127+.4).rgb;
      vec3 grit=texture2D(weathering,metres*.34).rgb-.5;

      // District centres are at (i, j + .5) in grid units. The story
      // district has a single north-south lane. Taper its side roads.
      const float grid=${spacing.toFixed(1)};
      vec2 road=(fract(metres/grid+vec2(.5,0.))-.5)*grid;
      float sideRoad=1.-(1.-smoothstep(.43,.54,abs(metres.x)/grid))
        *(1.-smoothstep(.43,.5,abs(metres.y/grid-.5)));
      // Carts wander together. Small-scale washouts eat into the banks,
      // but the wheel spacing stays steady even in broken ground.
      vec2 bend=.34*sin(metres.yx*.205)+.18*sin(metres.yx*.431);
      vec2 line=road-bend*${index>=4?'1.':'.37'}+(broad.rg-.5)*.35+grit.gb*.07;
      float width=min(abs(line.x),abs(line.y)+5.*(1.-sideRoad));
      float brokenEdge=width+1.5*grit.r+1.1*(patchy.r-.5)+1.24*(broad.g-.5);
      float verge=smoothstep(1.,3.1,brokenEdge);
      vec2 trackDist=abs(line)-.79-.05*grit.r;
      // A rim cuts a groove a hand wide and throws up a soft lip on each side.
      float bite=smoothstep(.3,.72,patchy.b+grit.b*.7+.25*(broad.b-.5));
      vec2 groove=exp(-trackDist*trackDist*330.)*vec2(1.,sideRoad);
      vec2 rimward=abs(trackDist)-.105;
      vec2 lip=exp(-rimward*rimward*900.)*vec2(1.,sideRoad);
      float rut=max(groove.x,groove.y)*bite;
      float berm=max(lip.x,lip.y)*bite;
      vec2 dig=sign(line)*(sign(trackDist)*(abs(trackDist)-.105)*lip*27.-trackDist*groove*23.)*bite;
      float crown=(1.-smoothstep(.11,.6,width+.3*grit.g))*smoothstep(.29,.7,broad.r+.72*grit.r);

      float worn=(1.-verge)*clamp(.95+.7*grit.g+.7*(patchy.g-.5)-.4*crown,.1,1.);
      float grassEdge=verge+.8*(broad.r-.5)+.9*grit.g+.5*(patchy.b-.5);
      float turf=smoothstep(.34,.95,grassEdge)*smoothstep(.2,.62,broad.g+.7*grit.r);
      turf=max(turf,.62*crown)*(1.-rut);
      ${{3:'turf=smoothstep(.5,.8,patchy.r+.5*grit.b)*(1.-.8*rut)*(.35+.65*verge);',
        6:'turf*=.8*smoothstep(.45,.7,patchy.g);',
        // Snow lies everywhere that wheels and boots have not cut through.
        4:'turf=clamp(1.25-1.05*worn*smoothstep(.2,.62,patchy.g+.5*grit.b)-1.1*rut,0.,1.25);'}[index]??''}
`

export function groundMaterial({index,quality,textures,wetness,ripple,evening,screenReflections,rain,spacing,cover}){
  const rich=quality>0,wet=index>2,burnt=index===3||index===6,winter=index===4
  const material=rich?new T.MeshStandardMaterial({metalness:0,roughness:1}):new T.MeshLambertMaterial()
  Object.assign(material.defines??={},{DETAIL:quality>1?1:0,TERRAIN_CHAPTER:index},rich?{RICH:1}:{})
  // The month tints what grows. Snow is the colour of the light on it.
  const maps=layers[index].map(name=>textures['ground_'+name]),tint=cover && !winter?[...tints[index].slice(0,3),cover]:tints[index]
  const uniforms={
    weathering:{value:textures.weathering},scatter:{value:textures.scatter},
    wetness,ripple,evening,screenReflections,...(wet?rain.uniforms:{})
  }
  maps.forEach((map,i)=>{
    uniforms['layer'+i]={value:map}
    uniforms['shape'+i]={value:map.userData.relief}
  })
  material.customProgramCacheKey=()=>'ground'+index+quality+cover
  // Coordinates run in metres. No two layers repeat at the same distance.
  const scale=['.47','.41','.52',winter?'.33':'.6']
  const read=(i,amount)=>`
    if(${amount}>.004){
      vec2 at=metres*${scale[i]}+warp*${(.6+i*.3).toFixed(1)}+${(i*.37).toFixed(2)};
      vec3 tone;vec4 shape;
      #if DETAIL
        untiled(layer${i},shape${i},at,broad.${'rgbg'[i]},tone,shape);
        if(close>0.){
          vec2 fine=at.yx*3.3+.43;
          tone*=mix(1.,.5+.5*textureGrad(layer${i},fine,dx*3.3,dy*3.3).g/max(.02,tone.g),close*.6);
          shape.xyz+=(textureGrad(shape${i},fine,dx*3.3,dy*3.3).xyz-vec3(.5,.5,.75))*close*vec3(.8,.8,.35);
        }
      #else
        tone=textureGrad(layer${i},at,dx,dy).rgb;
        #ifdef RICH
          shape=textureGrad(shape${i},at,dx,dy);
        #else
          shape=vec4(.5,.5,.5+tone.g,1.);
        #endif
      #endif
      tones[${i}]=tone*vec3(${tint[i]});
      bumps[${i}]=vec3(shape.xy*2.-1.,shape.z*2.-1.);
      lift[${i}]=${amount}+bumps[${i}].z*.62;
    }`
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.fragmentShader=shader.fragmentShader.replace('void main() {',`
      uniform float wetness,ripple;
      uniform bool evening,screenReflections;
      uniform sampler2D weathering,scatter,layer0,layer1,layer2,layer3,shape0,shape1,shape2,shape3;
      ${wet?rainSurface:''}
      ${tools}
      void main() {`)
    .replace('#include <map_fragment>',`
      vec3 place=worldAt();
      vec2 metres=vec2(place.x,-place.z);
      float eyeDistance=length(vViewPosition);
      vec2 dx=dFdx(metres)*.5,dy=dFdy(metres)*.5;
      ${roadLayout(index,spacing)}
      // Bent only by the widest swells of the noise. Its fine grain smears a
      // scan into marbled paper, which shows worst on snow.
      vec2 warp=(textureLod(weathering,metres*.039,5.).gb-.5)*.4;
      float close=1.-smoothstep(1.6,6.,eyeDistance);
      float scree=smoothstep(.5,.78,.62*patchy.b+.3*broad.b+.5*grit.r+.24*berm)*(.35+.65*smoothstep(.3,1.3,width))*(1.-.7*rut);
      vec4 lift=vec4(-9.);
      vec3 tones[4],bumps[4];
      for(int i=0;i<4;i++){tones[i]=vec3(0.);bumps[i]=vec3(0.);}
      // Below the lip of the river bank nothing keeps its grass or its snow, and
      // the last hand above the water is always wet.
      float below=smoothstep(-.03,-.15,place.y),soggy=smoothstep(-.12,-.3,place.y);
      turf*=1.-below;
      worn=mix(worn,.55,below);
      float raw0=clamp(1.-worn*.9-turf*.5,.0,1.),raw1=worn,raw2=scree*.95*(1.-.6*turf),raw3=turf*1.05;
      ${read(0,'raw0')}
      ${read(1,'raw1')}
      ${read(2,'raw2')}
      ${read(3,'raw3')}
      float top=max(max(lift.x,lift.y),max(lift.z,lift.w))-.24;
      vec4 share=max(lift-top,vec4(0.));
      share/=dot(share,vec4(1.));
      vec3 earth=tones[0]*share.x+tones[1]*share.y+tones[2]*share.z+tones[3]*share.w;
      vec3 bump=bumps[0]*share.x+bumps[1]*share.y+bumps[2]*share.z+bumps[3]*share.w;
      float height=bump.z;
      vec2 slope=bump.xy*vec2(1.45,1.45);
      slope+=dig;
      // Damp darkens hollows, and dry dust settles on the lips of the ruts.
      float moist=clamp(.55*rut+.5*(broad.b-.4)+.35*(patchy.r-.5)-.3*height,0.,1.);
      earth*=mix(vec3(1.14,1.12,1.08),vec3(.62,.57,.52),moist${winter?'*(1.-.75*share.w)':''});
      earth*=1.+.24*berm;
      earth*=mix(vec3(1.),vec3(.44,.4,.36),soggy);
      earth*=.78+.44*broad.g+.3*grit.b*(1.-share.w);
      #if TERRAIN_CHAPTER == 0 || TERRAIN_CHAPTER == 1
        // March: last year's straw first, and new green in the damp.
        vec3 dry=vec3(dot(earth,vec3(.4,.5,.1)))*vec3(1.42,1.13,.62);
        earth=mix(earth,dry,share.w*smoothstep(.62,.3,patchy.g+.4*grit.r)*.75);
      #endif

      // Leaves, needles and split twigs collect beyond the wheel paths.
      float bank=smoothstep(1.02,1.9,brokenEdge);
      float drift=smoothstep(.12,.66,broad.r+.89*grit.b);
      float cover=(.17+.71*bank+.47*crown)*(.42+.89*drift)*(1.-rut);
      vec4 litter=texture2D(scatter,metres*.277+warp*.13);
      #if TERRAIN_CHAPTER == 4
        cover*=.12;
      #elif TERRAIN_CHAPTER == 6 || TERRAIN_CHAPTER == 3
        litter.rgb=vec3(.16,.15,.14)*dot(litter.rgb,vec3(.3,.6,.1));
      #else
        litter.rgb=mix(litter.rgb,vec3(dot(litter.rgb,vec3(.3,.6,.1))),.49)*.6;
        cover*=.7;
      #endif
      float leaf=litter.a*min(1.,cover);
      earth=mix(earth,litter.rgb,leaf);
      height+=.4*leaf;
      float cavity=.55+.45*smoothstep(-.75,.35,height+.3*share.w);
      float rough=mix(.93,.8,rut)-.1*share.y*smoothstep(.4,.7,patchy.r);
      ${winter?'rough=mix(rough,.55,share.w);':''}
      rough=mix(rough,.42,soggy);
      diffuseColor.rgb=earth;
      float pool=0.,ring=0.,trough=0.,fade=0.;
      ${wet?`
        float sheltered=rainShadow(place.xz+.16*grit.rg,.01)*(1.-smoothstep(9.,12.,eyeDistance));
        float basin=.57*broad.b+.43*broad.r+.3*grit.g-.26*height;
        // The water finds its own level: ruts and hollows fill first and the
        // highest stones stay dry.
        float depth=basin+.2*rut-.3*share.w-.13*crown-.06*verge;
        pool=smoothstep(.55,.63,depth)*wetness*(1.-sheltered);
        float soaked=max(wetness*(1.-.8*sheltered)*.75,smoothstep(.42,.58,depth)*wetness);
        diffuseColor.rgb*=1.-.45*soaked;
        rough=mix(rough,.42-.12*share.y,soaked);
        diffuseColor.rgb*=1.-.55*pool;
        rough=mix(rough,.045,pool);
        slope*=1.-.97*pool;
        cavity=mix(cavity,1.,pool);
        // Scatter impacts anew each cycle. A dark trough follows the crest,
        // breaking up both the sky highlight and reflected silhouettes.
        vec2 patchUV=metres*1.88;
        vec2 seed=textureLod(weathering,floor(patchUV)*.073,0.).rb;
        float cycle=ripple*(.72+.63*seed.x)+dot(seed,vec2(4.343,8.181));
        float age=fract(cycle);
        vec2 offset=fract(seed*6.17+floor(cycle)*vec2(.75488,.56984))-.5;
        vec2 away=fract(patchUV)-.5-offset*.39;
        float radius=length(away);
        float widthRing=clamp(fwidth(radius),.014,.064);
        float crest=radius-.279*sqrt(age);
        float wave=1.-smoothstep(.0,widthRing,abs(crest));
        trough=1.-smoothstep(.0,widthRing,abs(crest+.034));
        fade=(1.-age)*(1.-smoothstep(5.,11.,eyeDistance));
        ring=wave*fade;
        slope+=away/max(.02,radius)*(wave-trough)*fade*pool*.35;
      `:''}
    `)
    .replace('#include <color_fragment>','')
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(rough,.04,1.);')
    .replace('#include <normal_fragment_maps>',rich?`
      // The slab is level, so its tangents are simply east and north.
      normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,-slope.y));
    `:'')
    .replace('#include <lights_fragment_maps>',`
      irradiance*=cavity;
      #include <lights_fragment_maps>
      #ifdef RE_IndirectSpecular
        radiance*=cavity*mix(.6,1.,pool);
      #endif
    `)
    .replace('#include <opaque_fragment>',wet?`
      float reflection=pow(max(0.,1.-abs(dot(normalize(vNormal),normalize(vViewPosition)))),2.);
      outgoingLight*=1.-pool*.3*trough*fade;
      #include <opaque_fragment>
      // Only the offscreen lighting pass reads reflection weight from
      // alpha. Low draws straight to the canvas and needs opaque ground.
      if(screenReflections) gl_FragColor.a=1.-pool*(.28+.54*reflection)*(1.-.67*ring);
    `:'#include <opaque_fragment>')
  }
  return material
}
