import * as T from 'three'

// What every lit surface needs to know about the light around it: two shadow
// maps for the sun, how much sky each point can see, and the air in between.
// The uniforms are shared by reference, so one write reaches the world, the
// cast and the first-person hands. All positions arrive in view space, which
// the world camera and the hands' camera have in common.
export const light={
  sunNear:{value:null},sunNearDepth:{value:null},sunFar:{value:null},
  nearFromView:{value:new T.Matrix4()},farFromView:{value:new T.Matrix4()},
  // width and depth range of the near map in metres, angular softness of the
  // sun, filter taps. No taps means no shadow maps at all.
  sunShape:{value:new T.Vector4(32,92,.03,0)},
  sunFarShape:{value:new T.Vector4(200,300,0,0)},
  sunGrain:{value:0},
  skyMap:{value:null},
  skyFine:{value:new T.Vector4()},skyCoarse:{value:new T.Vector4()},
  // 1 once the map around the player has been baked.
  skyReady:{value:0},
  worldFromView:{value:new T.Matrix4()},
  // Sky radiance as second-order harmonics, sunlit ground, shaded ground and
  // the light that keeps going round a room.
  skyLight:{value:Array.from({length:9},()=>new T.Vector3())},
  groundSun:{value:new T.Vector3()},groundSky:{value:new T.Vector3()},
  roomTint:{value:new T.Vector3()},
  // ground density, falloff per metre, density at any height, distance
  // before it begins
  airShape:{value:new T.Vector4()},
  airTint:{value:new T.Vector3()},airGlow:{value:new T.Vector3()},
  airSun:{value:new T.Vector3(0,1,0)},airClock:{value:0},airBase:{value:0},
  // The four nearest lamps or fires, for smoke and breath: position and reach,
  // then colour. airBeam is the sun's own strength and airFill what is left
  // where there is no sky.
  lampAt:{value:Array.from({length:4},()=>new T.Vector4())},
  lampGlow:{value:Array.from({length:4},()=>new T.Vector3())},
  airBeam:{value:new T.Vector3()},airFill:{value:new T.Vector3()},
  // The light meter behind the print, for whatever is drawn after it.
  eyeMeter:{value:null},eyeReady:{value:0}
}

// Layout of the sky map. Two boxes round the player share one 3D texture: a
// fine one that resolves doorways and eaves and a coarse one for streets and
// woods. Each has a slab of directional sky visibility and one of ground light.
export const skyGrid={across:80,fine:24,coarse:14,cell:.5,wide:2.2}
const slabs=2*(skyGrid.fine+skyGrid.coarse)

// Needs Three's packing chunk before it.
export const sunShadow=`
  uniform highp sampler2DShadow sunNear,sunFar;
  uniform highp sampler2D sunNearDepth;
  uniform mat4 nearFromView,farFromView;
  uniform vec4 sunShape,sunFarShape;
  uniform float sunGrain;
  float sunNoise(){
    return fract(52.982919*fract(dot(floor(gl_FragCoord.xy)+sunGrain*5.588238,vec2(.06711056,.00583715))));
  }
  // The penumbra is as wide as the sun's disc seen past whatever blocks it:
  // crisp under a shoe, loose under a roof.
  float sunVisibility(vec3 at,vec3 n,vec3 toSun){
    float slope=clamp(1.-dot(n,toSun),0.,1.);
    float texel=sunShape.x*sunFarShape.z;
    float lift=texel*(.7+2.2*slope);
    // A chin is no wider than that. Read this far out, the shade under a jaw
    // or a collar would already be in the sun.
    #ifdef BODY
      lift=min(lift,.014);
    #endif
    vec3 c=(nearFromView*vec4(at+n*lift,1.)).xyz;
    float edge=max(abs(c.x-.5),abs(c.y-.5));
    float inside=c.z<1.?1.-smoothstep(.455,.49,edge):0.;
    float turn=sunNoise();
    float result=1.;
    if(inside<1.){
      vec3 f=(farFromView*vec4(at+n*sunFarShape.x*sunFarShape.w*(1.+2.4*slope),1.)).xyz;
      if(f.z<1. && max(abs(f.x-.5),abs(f.y-.5))<.497){
        vec2 r=vec2(sunFarShape.w*1.1,0.);
        float a=turn*6.2831853;
        r=mat2(cos(a),sin(a),-sin(a),cos(a))*r;
        f.z-=.0004;
        result=.25*(texture(sunFar,vec3(f.xy+r,f.z))+texture(sunFar,vec3(f.xy-r,f.z))+
          texture(sunFar,vec3(f.xy+vec2(-r.y,r.x),f.z))+texture(sunFar,vec3(f.xy+vec2(r.y,-r.x),f.z)));
      }
    }
    if(inside<=0.) return result;
    float bias=.012/sunShape.y;
    c.z-=bias;
    float a=turn*6.2831853;
    vec2 dir=vec2(cos(a),sin(a));
    mat2 spin=mat2(-.73737,.67549,-.67549,-.73737);
    // Average the blockers inside the widest penumbra that could reach here.
    float reach=(.02+sunShape.z*5.)/sunShape.x;
    float total=0.,found=0.;
    vec2 d=dir;
    // A face at arm's length is where too few samples show as speckles.
    float close=1.-smoothstep(2.4,7.,length(at));
    int search=sunShape.w>10. || close>.3?8:5;
    for(int i=0;i<search;i++){
      float z=unpackRGBAToDepth(texture(sunNearDepth,c.xy+d*reach*sqrt((float(i)+turn)/float(search))));
      if(z<c.z){ total+=z; found+=1.; }
      d=spin*d;
    }
    if(found<.5) return mix(result,texture(sunNear,c),inside);
    float gap=max(0.,c.z-total/found)*sunShape.y;
    float wide=clamp(gap*sunShape.z,texel*.9,.7)/sunShape.x;
    float lit=0.;
    int taps=int(min(28.,sunShape.w*(1.+1.6*close)));
    for(int i=0;i<taps;i++){
      lit+=texture(sunNear,vec3(c.xy+dir*wide*sqrt((float(i)+turn)/float(taps)),c.z));
      dir=spin*dir;
    }
    return mix(result,lit/float(taps),inside);
  }
`

// How far off a surface to read it: past the cells its own wall has darkened.
export const skySample=`
  const float skyReach=.8;
  uniform highp sampler3D skyMap;
  uniform vec4 skyFine,skyCoarse;
  uniform float skyReady;
  uniform mat4 worldFromView;
  uniform vec3 skyLight[9];
  uniform vec3 groundSun,groundSky,roomTint;
  // xyz, w: the share of the sky's light that reaches a surface facing n is
  // w+dot(xyz,n). Under an open sky that is half plus half of n.y.
  void skyBox(vec3 p,vec4 box,float first,float layers,out vec4 seen,out vec4 low){
    vec3 at=(p-box.xyz)/box.w;
    float layer=clamp(at.y,.5,layers-.5);
    vec2 uv=at.xz/${skyGrid.across.toFixed(1)};
    seen=texture(skyMap,vec3(uv,(first+layer)/${slabs.toFixed(1)}));
    low=texture(skyMap,vec3(uv,(first+layers+layer)/${slabs.toFixed(1)}));
  }
  float skyInside(vec3 p,vec4 box,float layers){
    vec3 at=(p-box.xyz)/box.w;
    vec2 off=abs(at.xz/${skyGrid.across.toFixed(1)}-.5);
    return (1.-smoothstep(.42,.49,max(off.x,off.y)))*(1.-smoothstep(layers-2.,layers-.5,at.y))*step(-1.5,at.y);
  }
  void skyAround(vec3 p,out vec4 seen,out vec4 low){
    seen=vec4(0.,.5,0.,.5);
    low=vec4(1.);
    if(skyReady<=0.) return;
    float fine=skyInside(p,skyFine,${skyGrid.fine.toFixed(1)});
    vec4 a,b;
    if(fine<1.){
      float wide=skyInside(p,skyCoarse,${skyGrid.coarse.toFixed(1)});
      if(wide>0.){
        skyBox(p,skyCoarse,${(2*skyGrid.fine).toFixed(1)},${skyGrid.coarse.toFixed(1)},a,b);
        seen=mix(seen,a,wide);
        low=mix(low,b,wide);
      }
    }
    if(fine>0.){
      skyBox(p,skyFine,0.,${skyGrid.fine.toFixed(1)},a,b);
      seen=mix(seen,a,fine);
      low=mix(low,b,fine);
    }
  }
  vec3 skyHarmonics(vec3 n){
    return skyLight[0]*.886227
      +1.023328*(skyLight[1]*n.y+skyLight[2]*n.z+skyLight[3]*n.x)
      +.858086*(skyLight[4]*n.x*n.y+skyLight[5]*n.y*n.z+skyLight[7]*n.x*n.z)
      +skyLight[6]*(.743125*n.z*n.z-.247708)+skyLight[8]*.429043*(n.x*n.x-n.y*n.y);
  }
  // Irradiance from everything but the sun itself: the part of the sky this
  // point can see, light off the ground and what the walls hand on.
  vec3 skyIrradiance(vec4 seen,vec4 low,vec3 n){
    float share=clamp(seen.w+dot(seen.xyz,n),0.,1.);
    float open=clamp(2.*seen.w,0.,1.);
    // Take the colour of the sky from the side it comes in by.
    vec3 bent=seen.xyz/max(.02,length(seen.xyz));
    vec3 from=n+bent*mix(1.6,.3,open);
    from.y=max(from.y,.02);
    from=normalize(from);
    vec3 sky=max(vec3(0.),skyHarmonics(from))/(.5+.5*from.y)*share;
    vec3 ground=(groundSun*low.r+groundSky*low.g)*(.5-.5*n.y);
    vec3 room=roomTint*(1.-open)*(.02+1.5*seen.w+.35*low.r+.2*low.g);
    return sky+ground+room;
  }
  // How much of a reflection in direction r is sky rather than a wall.
  float skyReflect(vec4 seen,vec3 r){
    float share=clamp(seen.w+dot(seen.xyz,r),0.,1.);
    float ground=smoothstep(-.35,.25,r.y);
    return mix(clamp(2.4*seen.w,.12,1.),clamp(share/(.5+.5*max(r.y,0.)),.03,1.),ground);
  }
`

// Light on a puff of smoke, breath or dust, worked out once per corner. Sky,
// sun and lamps all reach it, so a plume goes from grey to gold as it drifts
// past a lantern and stays dark under a roof.
export const smokeLight=`
  ${skySample}
  uniform vec4 lampAt[4];
  uniform vec3 lampGlow[4],airBeam,airFill,airSun;
  vec3 smokeLight(vec3 p,vec3 eye){
    vec4 seen,low;
    skyAround(p,seen,low);
    vec3 sum=airFill+(skyIrradiance(seen,low,vec3(0.,1.,0.))+skyIrradiance(seen,low,vec3(0.,-1.,0.)))*.159;
    float front=max(0.,dot(normalize(p-eye),airSun));
    sum+=airBeam*(skyReady>0.?low.b:1.)*(.1+.42*front*front*front*front);
    for(int i=0;i<4;i++){
      vec3 to=lampAt[i].xyz-p;
      float gap=dot(to,to);
      sum+=lampGlow[i]*.2/(gap+.4)*max(0.,1.-gap*lampAt[i].w);
    }
    return sum;
  }
`

// Height fog. The integral of an exponential layer along the ray, coloured by
// the sky away from the sun and by the sun toward it. Blue scatters out of a
// long path first, so distant sunlit ground warms while the shade cools.
export const airlight=`
  uniform vec4 airShape;
  uniform vec3 airTint,airGlow,airSun;
  uniform float airClock,airBase;
  float airHash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float airDrift(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f*=f*(3.-2.*f);
    return mix(mix(airHash(i),airHash(i+vec2(1.,0.)),f.x),mix(airHash(i+vec2(0.,1.)),airHash(i+vec2(1.)),f.x),f.y);
  }
  vec3 airlight(vec3 color,vec3 eye,vec3 path){
    float reach=length(path);
    vec3 heading=path/max(reach,.001);
    float fall=path.y*airShape.y;
    float column=exp(-max(0.,eye.y-airBase)*airShape.y)*(abs(fall)>.001?(1.-exp(-fall))/fall:1.);
    float travel=max(0.,reach-airShape.w);
    float depth=travel*airShape.z;
    float low=travel*airShape.x*column;
    if(low>.02){
      vec2 bank=eye.xz+heading.xz*min(reach,60.);
      low*=.5+airDrift(bank*.07+vec2(airClock*.05,airClock*.02));
    }
    // Level ground runs out before the haze has quite taken it.
    depth+=2.4*smoothstep(95.,185.,reach)*exp(-.09*abs(path.y));
    vec3 kept=exp(-(depth+low)*vec3(.93,1.,1.1));
    float facing=.5+.5*dot(heading,airSun);
    float front=facing*facing; front*=front;
    vec3 light=mix(airTint,airGlow,.75*front*front+.25*facing);
    return color*kept+light*(1.-kept);
  }
`

const once=new WeakSet()
function patch(){
  const chunk=T.ShaderChunk
  if(once.has(chunk)) return
  once.add(chunk)
  const swap=(name,from,to)=>{
    if(!chunk[name].includes(from)) throw Error('Three changed '+name)
    chunk[name]=chunk[name].replace(from,to)
  }
  const clone=T.UniformsUtils.clone
  T.UniformsUtils.clone=source=>{
    const copy=clone(source)
    if('fogDensity' in source || 'directionalLights' in source) Object.assign(copy,light)
    return copy
  }
  chunk.lights_pars_begin+=`
    ${sunShadow}
    ${skySample}
    // Set by lights_fragment_begin for whatever comes after it.
    vec4 skySeen,skyLow;
    float sunSeen;
    const float lampThrough=.5;
    // Light that lands on the far side of a paper screen and comes through.
    vec3 throughPaper(vec3 at,vec3 n){
      vec3 back=-normalize(mat3(worldFromView)*n);
      vec4 seen,low;
      skyAround((worldFromView*vec4(at,1.)).xyz+back*skyReach,seen,low);
      vec3 behind=skyIrradiance(seen,low,back);
      #if NUM_DIR_LIGHTS>0
        vec3 toSun=directionalLights[0].direction;
        float facing=-dot(n,toSun);
        if(facing>0.) behind+=directionalLights[0].color*facing*(sunShape.w<.5?low.b:sunVisibility(at-n*.2,-n,toSun));
      #endif
      behind*=.115;
      // So does a lamp, and strongest where it is held against the paper.
      #if NUM_POINT_LIGHTS>0
        for(int i=0;i<NUM_POINT_LIGHTS;i++){
          vec3 to=pointLights[i].position-at;
          float gap=length(to),far=-dot(n,to)/gap;
          if(far>0.) behind+=pointLights[i].color*getDistanceAttenuation(gap,pointLights[i].distance,pointLights[i].decay)*(.35+.65*far)*lampThrough;
        }
      #endif
      return behind;
    }
  `
  // A flame behind paper or glass is a hand's breadth wide, not a point. Up
  // close a white sleeve stays cloth. From two metres on nothing changes.
  swap('lights_pars_begin','1.0 / max( pow( lightDistance, decayExponent ), 0.01 )','1.12 / ( pow( lightDistance, decayExponent ) + .38 )')
  swap('lights_fragment_begin','IncidentLight directLight;',`IncidentLight directLight;
    vec3 worldAt=(worldFromView*vec4(geometryPosition,1.)).xyz;
    vec3 worldFacing=normalize(mat3(worldFromView)*geometryNormal);
    skyAround(worldAt+worldFacing*skyReach,skySeen,skyLow);
  `)
  // The first directional light is always the sun.
  swap('lights_fragment_begin','getDirectionalLightInfo( directionalLight, directLight );',`getDirectionalLightInfo( directionalLight, directLight );
    #if UNROLLED_LOOP_INDEX == 0
      sunSeen=sunShape.w<.5?smoothstep(.15,.85,skyLow.b):sunVisibility(geometryPosition,geometryNormal,directLight.direction);
      directLight.color*=sunSeen;
    #endif
  `)
  swap('lights_fragment_begin','vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );',`
    vec3 irradiance = getAmbientLightIrradiance( ambientLightColor )+skyIrradiance(skySeen,skyLow,worldFacing);
  `)
  // The harmonics above already carry the sky's diffuse light.
  swap('lights_fragment_maps','iblIrradiance += getIBLIrradiance( geometryNormal );','')
  swap('lights_fragment_maps','#ifdef USE_CLEARCOAT',`
    radiance*=skyReflect(skySeen,normalize(mat3(worldFromView)*reflect(-geometryViewDir,geometryNormal)));
    #ifdef USE_CLEARCOAT`)
  chunk.fog_pars_vertex=chunk.fog_pars_vertex.replace('varying float vFogDepth;','varying float vFogDepth;\nvarying vec3 vAirPath;')
  chunk.fog_vertex=chunk.fog_vertex.replace('vFogDepth = - mvPosition.z;','vFogDepth = - mvPosition.z;\nvAirPath=mvPosition.xyz;')
  chunk.fog_pars_fragment=chunk.fog_pars_fragment.replace('varying float vFogDepth;','varying float vFogDepth;\nvarying vec3 vAirPath;'+airlight)
  chunk.fog_fragment=''
  // Before the curve, so Low mixes light rather than finished colours.
  chunk.tonemapping_fragment=`
    #ifdef USE_FOG
      gl_FragColor.rgb=airlight(gl_FragColor.rgb,cameraPosition,vAirPath*mat3(viewMatrix));
    #endif
  `+chunk.tonemapping_fragment
}
patch()
