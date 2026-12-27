import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'
import {eyeAdaptation,gradeShader,directGrade} from './tone.js'
import {moonlight} from './moonlight.js'
import {light,skySample,sunShadow} from './shading.js'

// The picture after the world has been drawn, in this order:
//   gather   half size   light the forward pass can't know: nearby surfaces
//                        that block the sky, those that throw light, and the
//                        last few centimetres of the sun's shadow
//   settle   half size   smooth that over space and over time
//   shafts   third size  sunlight and lamplight caught by the air
//   compose  full size   put them together, with puddles
//   hold     full size   average jittered frames: clean edges, still noise
//   glare, meter         what the lens scatters and how far it opens
//   print    canvas      focus, shutter, exposure, grade and grain
// The hands are drawn over the finished print with a lens of their own.

const fullscreen=`
  varying vec2 coord;
  void main(){
    coord=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }
`
// Degenerate normals can shade to NaN, which a float target keeps and a blur
// or running average would then spread over the whole frame.
const finite=`
  vec3 finite(vec3 c,float limit){
    return any(isnan(c))||any(isinf(c))?vec3(0.):clamp(c,0.,limit);
  }
`
const lens=`
  uniform highp sampler2D depthMap;
  uniform vec2 pixel,clip;
  uniform float focal;
  uniform mat4 inverseLens,eyeToWorld;
  varying vec2 coord;
  float linear(float d){
    return clip.x*clip.y/mix(clip.y,clip.x,d);
  }
  float depthAt(vec2 uv){
    return linear(textureLod(depthMap,uv,0.).r);
  }
  // A ray that travels one metre in depth, so point=ray*depth.
  vec3 rayAt(vec2 uv){
    vec3 r=(inverseLens*vec4(uv*2.-1.,1.,1.)).xyz;
    return r/-r.z;
  }
  float noiseAt(vec2 p){
    return fract(52.982919*fract(dot(p,vec2(.06711056,.00583715))));
  }
  float slope(vec2 uv,float z,vec2 off){
    float right=depthAt(uv+off)-z,left=z-depthAt(uv-off);
    return abs(right)<abs(left)?right:left;
  }
  // On silhouettes use the neighbour on the same surface.
  vec3 normalAt(vec2 uv,vec3 ray,float z){
    vec2 g=vec2(slope(uv,z,vec2(pixel.x,0.)),slope(uv,z,vec2(0.,pixel.y)));
    float unit=z/focal;
    return normalize(vec3(g,unit+dot(g,ray.xy)));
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

const gather=`
  #include <packing>
  ${lens}
  ${finite}
  ${sunShadow}
  ${skySample}
  uniform sampler2D image;
  uniform mat4 lensMatrix;
  uniform vec3 sunDirection,sunLight;
  uniform float spin,lampFill;
  // The arc of the hemisphere that one sample hides, as 24 cosine-weighted
  // sectors. Light from a sample only counts where nothing nearer covers it.
  uint sectors(float a,float b){
    float lo=clamp(min(a,b),0.,1.)*24.,hi=clamp(max(a,b),0.,1.)*24.;
    uint from=uint(floor(lo+.5)),to=uint(floor(hi+.5));
    if(to<=from) return 0u;
    return ((1u<<(to-from))-1u)<<from;
  }
  float count(uint v){
    v=v-((v>>1u)&0x55555555u);
    v=(v&0x33333333u)+((v>>2u)&0x33333333u);
    v=(v+(v>>4u))&0x0f0f0f0fu;
    return float((v*0x01010101u)>>24u);
  }
  float angle(float c){
    float x=abs(c);
    float a=(1.5707963-.16*x)*sqrt(max(0.,1.-x));
    return c<0.?3.14159265-a:a;
  }
  void main(){
    vec2 uv=(2.*floor(gl_FragCoord.xy)+.5+OFFSET)*pixel;
    float z=depthAt(uv);
    if(z>90.){
      gl_FragColor=vec4(1.,1.,1.,z);
      return;
    }
    vec3 ray=rayAt(uv);
    vec3 normal=normalAt(uv,ray,z);
    vec3 at=ray*z;
    vec3 back=-normalize(ray);
    vec3 surface=finite(textureLod(image,uv,0.).rgb,8.);
    // What the forward pass lit this point with. Recomputing it here is what
    // lets occlusion touch the sky and leave the sun alone.
    vec3 world=(eyeToWorld*vec4(at,1.)).xyz;
    vec3 facing=normalize(mat3(eyeToWorld)*normal);
    vec4 seen,low;
    skyAround(world+facing*skyReach,seen,low);
    vec3 sky=skyIrradiance(seen,low,facing)+lampFill;
    float toward=max(0.,dot(normal,sunDirection));
    float lit=0.;
    if(sunShape.w>0. && toward>0.){
      vec3 c=(nearFromView*vec4(at+normal*.03,1.)).xyz;
      if(max(abs(c.x-.5),abs(c.y-.5))<.47) lit=texture(sunNear,vec3(c.xy,c.z-.00012));
      else{
        c=(farFromView*vec4(at+normal*.15,1.)).xyz;
        lit=max(abs(c.x-.5),abs(c.y-.5))<.5?texture(sunFar,vec3(c.xy,c.z-.0005)):1.;
      }
    }
    float grain=noiseAt(gl_FragCoord.xy+spin*5.588238);
    float grain2=noiseAt(gl_FragCoord.yx+spin*3.17+31.7);
    // Feet, table legs and stones sit closer to the ground than the shadow
    // map can tell. Look along the ray to the sun in the picture itself.
    float contact=1.;
    if(lit>0.){
      float reach=min(.42,.05+.03*z);
      vec3 from=at+normal*(.004+.0016*z);
      for(int i=0;i<CONTACT;i++){
        float t=(float(i)+grain2)/float(CONTACT);
        vec3 p=from+sunDirection*reach*t;
        vec4 q=lensMatrix*vec4(p,1.);
        vec2 tap=.5+.5*q.xy/q.w;
        if(max(abs(tap.x-.5),abs(tap.y-.5))>.5) break;
        float gap=q.w-depthAt(tap);
        if(gap>.003+.0012*z && gap<.05+.025*z){
          contact=t*t*.5;
          break;
        }
      }
      contact=mix(contact,1.,smoothstep(14.,26.,z));
    }
    // Neighbours within arm's reach and, more loosely, across a room.
    float radius=clamp(RADIUS*focal/z,7.,.32/pixel.y);
    float open=0.;
    vec3 thrown=vec3(0.);
    float thick=.22+.018*z;
    for(int s=0;s<SLICES;s++){
      float phi=3.14159265*(float(s)+grain)/float(SLICES);
      vec2 dir=vec2(cos(phi),sin(phi));
      vec3 along=vec3(dir,0.);
      vec3 ortho=along-dot(along,back)*back;
      vec3 axis=normalize(cross(along,back));
      vec3 flat_=normal-axis*dot(normal,axis);
      float size=length(flat_);
      float tilt=sign(dot(ortho,flat_))*angle(clamp(dot(flat_,back)/max(size,.0001),-1.,1.));
      uint hidden=0u;
      for(int side=0;side<2;side++){
        float turn=side==0?1.:-1.;
        for(int i=0;i<STEPS;i++){
          float t=(float(i)+grain2)/float(STEPS);
          vec2 tap=uv+turn*dir*pixel*(1.5+radius*t*t);
          if(max(abs(tap.x-.5),abs(tap.y-.5))>.5) break;
          float d=depthAt(tap);
          vec3 there=rayAt(tap)*d;
          vec3 delta=there-at;
          float dist=length(delta);
          if(dist<.004) continue;
          vec3 way=delta/dist;
          float front=angle(clamp(dot(way,back),-1.,1.));
          float rear=angle(clamp(dot(normalize(delta-back*thick),back),-1.,1.));
          // Angles from the normal within the slice, then cosine weighted.
          float a=clamp(turn*front-tilt,-1.5707963,1.5707963);
          float b=clamp(turn*rear-tilt,-1.5707963,1.5707963);
          uint bits=sectors(.5+.5*sin(a),.5+.5*sin(b));
          uint fresh=bits&~hidden;
          if(fresh!=0u){
            float share=count(fresh)/24.;
            float near=1.-smoothstep(REACH*.5,REACH,dist);
            // Past its reach a surface no longer blocks anything the sky map
            // hasn't already taken into account.
            open+=share*(1.-near);
            #if BOUNCE
              vec3 glow=min(finite(textureLod(image,tap,0.).rgb,6.),vec3(4.));
              thrown+=glow*share*near*step(.02,dot(way,normal));
            #endif
            hidden|=bits;
          }
        }
      }
      open+=1.-count(hidden)/24.;
    }
    open=clamp(open/float(SLICES),0.,1.);
    thrown*=3.14159265/float(SLICES);
    vec3 direct=sunLight*toward*lit;
    float lum=dot(surface,vec3(.2126,.7152,.0722));
    vec3 whole=direct+sky;
    // Lamps and fires are not in that sum. The surface can't reflect more
    // than it receives, so the shortfall must be light we haven't counted.
    float missing=max(0.,lum*3.14159265/.62-dot(whole,vec3(.2126,.7152,.0722)));
    vec3 now=direct*contact+sky*open+missing*mix(.45,1.,open)+thrown*BOUNCED;
    vec3 ratio=now/(whole+missing+.0001);
    ratio=mix(ratio,vec3(1.),smoothstep(45.,90.,z));
    gl_FragColor=vec4(clamp(ratio,0.,1.8),z);
  }
`

const settle=`
  ${lens}
  uniform sampler2D raw,held;
  uniform mat4 lastLens;
  uniform float fresh;
  void main(){
    vec2 texel=1./vec2(textureSize(raw,0));
    vec4 mid=textureLod(raw,coord,0.);
    float z=mid.a;
    if(z>90.){ gl_FragColor=mid; return; }
    vec2 bend=vec2(dFdx(z),dFdy(z));
    bend=clamp(bend,-.12*z,.12*z);
    vec3 total=mid.rgb,square=mid.rgb*mid.rgb;
    float weight=1.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
      if(x==0 && y==0) continue;
      vec2 off=vec2(x,y)*1.7;
      vec4 tap=textureLod(raw,coord+off*texel,0.);
      float gap=min(abs(tap.a-z),abs(tap.a-z-dot(bend,off)))/(.015+.018*z);
      float w=exp(-gap*gap)*(x==0||y==0?.8:.6);
      total+=tap.rgb*w;
      square+=tap.rgb*tap.rgb*w;
      weight+=w;
    }
    total/=weight;
    vec3 spread=sqrt(max(vec3(0.),square/weight-total*total));
    vec3 world=(eyeToWorld*vec4(rayAt(coord)*z,1.)).xyz;
    vec4 was=lastLens*vec4(world,1.);
    vec2 from=.5+.5*was.xy/was.w;
    float keep=0.;
    vec3 before=total;
    if(max(abs(from.x-.5),abs(from.y-.5))<.5 && was.w>0.){
      vec4 old=textureLod(held,from,0.);
      float miss=abs(old.a-was.w)/(.04+.03*was.w);
      keep=.9*exp(-miss*miss)*(1.-fresh);
      before=clamp(old.rgb,total-spread*1.6-.03,total+spread*1.6+.03);
    }
    gl_FragColor=vec4(mix(total,before,keep),z);
  }
`

// Air lit by the sun, through the same maps that shade the ground, and by
// whatever lamps are burning. Steps are short near the eye, where a beam
// through a doorway has edges.
const shafts=`
  #include <packing>
  ${lens}
  ${sunShadow}
  uniform vec3 sunDirection;
  uniform float spin,clock;
  uniform vec4 dust;
  uniform vec4 lamps[LAMPS];
  uniform vec4 lampTints[LAMPS];
  uniform int indoors;
  ${moonlight}
  float seenSun(vec3 p){
    vec3 c=(nearFromView*vec4(p,1.)).xyz;
    if(max(abs(c.x-.5),abs(c.y-.5))<.49 && c.z<1.) return texture(sunNear,vec3(c.xy,c.z-.0002));
    c=(farFromView*vec4(p,1.)).xyz;
    return max(abs(c.x-.5),abs(c.y-.5))<.5?texture(sunFar,vec3(c.xy,c.z-.0005)):1.;
  }
  void main(){
    float z=depthAt(coord);
    vec3 ray=rayAt(coord);
    float stretch=length(ray);
    vec3 heading=ray/stretch;
    float grain=noiseAt(gl_FragCoord.xy+spin*5.588238);
    float beams=0.;
    vec3 way=mat3(eyeToWorld)*heading,eye=eyeToWorld[3].xyz;
    if(indoors==1){
      float reach=min(26.,z*stretch);
      for(int i=0;i<MARCH;i++){
        float t=(float(i)+grain)/float(MARCH);
        vec3 p=eye+way*reach*t*t;
        // Dust hangs in the lower half of the beam and thins under the roof.
        beams+=moonShaft(p,.0)*(1.1-.2*p.y)*(.55+.45*sin(p.x*2.3+p.y*3.1+clock*.21)*sin(p.z*1.9-p.y*2.2-clock*.16)+.35)*exp(-reach*t*t*.045)*2.*t*reach;
      }
      float phase=.62+.38*pow(max(0.,dot(way,moonDirection(eye+way*3.))),3.);
      beams=min(1.,beams*phase*.34/float(MARCH));
    }else if(sunShape.w>0. && dust.x>0.){
      float reach=min(dust.y,z*stretch);
      for(int i=0;i<MARCH;i++){
        float t=(float(i)+grain)/float(MARCH);
        float s=reach*t*t;
        vec3 p=heading*s;
        float up=eye.y+way.y*s-dust.w;
        beams+=seenSun(p)*exp(-max(0.,up)*dust.z)*exp(-s*dust.x)*2.*t;
      }
      float front=dot(heading,sunDirection);
      // Fine dust throws most of the light onward and a little everywhere.
      float phase=.16+.5*pow(max(0.,front),5.)+.9*pow(max(0.,front),26.);
      beams*=reach*dust.x*phase/float(MARCH);
    }
    // A lamp in thin smoke has a closed form: the light that reaches each
    // point of the ray falls with the square of its distance.
    vec3 halo=vec3(0.);
    float far=z*stretch;
    for(int i=0;i<LAMPS;i++){
      if(lampTints[i].w<=0.) continue;
      vec3 to=lamps[i].xyz;
      float along=dot(to,heading);
      float away=sqrt(max(.0009,dot(to,to)-along*along));
      float sum=(atan((far-along)/away)+atan(along/away))/away;
      halo+=lampTints[i].rgb*sum*exp(-away*lampTints[i].w);
    }
    gl_FragColor=vec4(halo,beams);
  }
`

const compose=`
  ${lens}
  ${finite}
  uniform sampler2D image,contactMap,rays;
  uniform mat4 lensMatrix;
  uniform vec3 groundNormal,beamTint;
  uniform float eyeHeight,rayPower;
  uniform int indoors;
  ${moonlight}
  // Light arriving through the cell windows. Only the shaded colour is
  // available here, so recover a rough reflectance from it.
  vec3 windowLight(vec3 color,vec3 ray,float z){
    vec3 point=(eyeToWorld*vec4(ray*z,1.)).xyz;
    float lit=moonShaft(point,.004*z);
    if(lit<.004) return color;
    vec3 normal=mat3(eyeToWorld)*normalAt(coord,ray,z);
    float facing=max(0.,dot(normal,moonDirection(point)));
    float bright=dot(color,vec3(.2126,.7152,.0722));
    vec3 albedo=mix(vec3(bright),color,.45)/(bright+.055)*(.03+.95*bright);
    return color+albedo*vec3(.62,.83,1.12)*lit*facing*6.;
  }
  // Trace only on puddles. Misses and offscreen rays retain the sky already
  // shaded by the ground material.
  vec3 reflection(vec3 base,float weight,vec3 view,float z){
    vec3 point=view*z;
    if(abs(dot(point,groundNormal)+eyeHeight)>.035) return base;
    vec3 ray=reflect(normalize(point),groundNormal);
    float previous=0.;
    for(int i=0;i<14;i++){
      float stepSize=.09+.017*float(i*i);
      float travel=previous+stepSize;
      vec4 projected=lensMatrix*vec4(point+ray*travel,1.);
      vec2 uv=.5+.5*projected.xy/projected.w;
      vec2 edge=abs(uv-.5);
      if(projected.w<=0. || max(edge.x,edge.y)>.5) break;
      float gap=projected.w-depthAt(uv);
      if(gap>0.){
        if(gap>stepSize+.18) break;
        // Narrow the crossing to avoid streaks at the feet of actors.
        for(int j=0;j<3;j++){
          float mid=(previous+travel)*.5;
          projected=lensMatrix*vec4(point+ray*mid,1.);
          vec2 probe=.5+.5*projected.xy/projected.w;
          if(projected.w>=depthAt(probe)){
            travel=mid;
            uv=probe;
          }else previous=mid;
        }
        float fade=1.-smoothstep(.41,.5,max(edge.x,edge.y));
        fade*=1.-smoothstep(6.,14.,travel);
        vec2 spread=pixel*(1.+.24*travel);
        vec3 reflected=textureLod(image,uv,0.).rgb*.5+
          (textureLod(image,uv+spread,0.).rgb+textureLod(image,uv-spread,0.).rgb)*.25;
        return mix(base,finite(reflected,20.),weight*fade);
      }
      previous=travel;
    }
    return base;
  }
  void main(){
    vec4 surface=textureLod(image,coord,0.);
    float z=depthAt(coord);
    vec3 color=finite(surface.rgb,60.);
    vec3 ray=rayAt(coord);
    if(surface.a<.98 && z<24.) color=reflection(color,1.-surface.a,ray,z);
    if(z<90.){
      vec2 size=vec2(textureSize(contactMap,0));
      vec2 grid=coord*size-.5;
      vec2 base=floor(grid),f=grid-base;
      vec3 total=vec3(0.);
      float weight=0.;
      vec3 nearest=vec3(1.);
      float best=1e9;
      for(int i=0;i<4;i++){
        vec2 o=vec2(i&1,i>>1);
        vec4 tap=texelFetch(contactMap,ivec2(clamp(base+o,vec2(0.),size-1.)),0);
        vec2 b=mix(1.-f,f,o);
        float gap=abs(tap.a-z)/(.02+.02*z);
        float w=(b.x*b.y+.02)*exp(-gap*gap);
        if(gap<best){best=gap;nearest=tap.rgb;}
        total+=tap.rgb*w;
        weight+=w;
      }
      color*=weight>.004?total/weight:nearest;
    }
    if(indoors==1) color=windowLight(color,ray,z);
    // Hide the dither of the marching steps, but not past a silhouette.
    vec2 texel=1./vec2(textureSize(rays,0));
    vec4 air=textureLod(rays,coord,0.)*.25;
    for(int i=0;i<4;i++){
      vec2 o=vec2(i&1,i>>1)*2.-1.;
      air+=textureLod(rays,coord+o*texel*.9,0.)*.125;
      air+=textureLod(rays,coord+vec2(o.x+o.y,o.y-o.x)*texel*.9,0.)*.0625;
    }
    color+=air.rgb+beamTint*rayPower*air.a;
    gl_FragColor=vec4(color,1.);
  }
`

// Each frame looks through a slightly different corner of the pixel. Average
// them where the world stood still and start again where it didn't.
const hold=`
  ${lens}
  ${finite}
  uniform sampler2D now,held;
  uniform mat4 lastLens;
  uniform float fresh;
  // The people near the lens: where a head and a body are, how large, and
  // the way back to where they were in the last picture.
  uniform int movers;
  uniform vec4 headAt[MOVERS],bodyAt[MOVERS];
  uniform mat4 headWas[MOVERS],bodyWas[MOVERS];
  vec3 pack(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))); }
  vec3 unpack(vec3 c){ return c/max(.004,1.-max(c.r,max(c.g,c.b))); }
  vec3 toY(vec3 c){ return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); }
  vec3 fromY(vec3 c){ return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z); }
  void main(){
    vec3 mean=vec3(0.),square=vec3(0.),centre=vec3(0.);
    float z=1e9;
    vec2 nearest=coord;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
      vec2 uv=coord+vec2(x,y)*pixel;
      vec3 c=toY(pack(finite(textureLod(now,uv,0.).rgb,60.)));
      mean+=c; square+=c*c;
      if(x==0 && y==0) centre=c;
      if(x==0 || y==0 || x==y){
        float d=depthAt(uv);
        if(d<z){ z=d; nearest=uv; }
      }
    }
    mean/=9.;
    vec3 spread=sqrt(max(vec3(0.),square/9.-mean*mean));
    vec3 world=(eyeToWorld*vec4(rayAt(nearest)*z,1.)).xyz;
    // A face that turns takes its eyes with it. Blended with the place on the
    // screen where they were a moment ago, they would wash out.
    float limbs=0.;
    if(z<MOVED){
      bool own=false;
      for(int i=0;i<movers && !own;i++){
        vec3 off=world-headAt[i].xyz;
        if(!(dot(off,off)<headAt[i].w)) continue;
        world=(headWas[i]*vec4(world,1.)).xyz;
        own=true;
      }
      for(int i=0;i<movers && !own;i++){
        vec3 off=world-bodyAt[i].xyz;
        if(!(dot(off.xz,off.xz)<.2 && off.y>.05 && off.y<bodyAt[i].w)) continue;
        world=(bodyWas[i]*vec4(world,1.)).xyz;
        limbs=1.;
        own=true;
      }
    }
    vec4 was=lastLens*vec4(world,1.);
    vec2 from=coord+(.5+.5*was.xy/was.w)-nearest;
    // Written so that a place which is no number at all starts afresh as well.
    if(fresh>.5 || !(was.w>0. && max(abs(from.x-.5),abs(from.y-.5))<=.5)){
      gl_FragColor=vec4(unpack(fromY(centre)),1.);
      return;
    }
    // Five bilinear taps of a Catmull-Rom kernel. A plain fetch would soften
    // the picture a little more with every frame the camera moves.
    vec2 size=1./pixel;
    vec2 at=from*size,mid=floor(at-.5)+.5,f=at-mid;
    vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);
    vec2 w12=w1+w2,t0=(mid-1.)*pixel,t3=(mid+2.)*pixel,t12=(mid+w2/w12)*pixel;
    vec4 sum=vec4(0.);
    #define TAP(u,v,w) {float k=w;sum+=vec4(pack(textureLod(held,vec2(u,v),0.).rgb),1.)*k;}
    TAP(t12.x,t0.y,w12.x*w0.y)
    TAP(t0.x,t12.y,w0.x*w12.y)
    TAP(t12.x,t12.y,w12.x*w12.y)
    TAP(t3.x,t12.y,w3.x*w12.y)
    TAP(t12.x,t3.y,w12.x*w3.y)
    vec3 old=toY(finite(sum.rgb/sum.a,1.));
    float speed=length((from-coord)*size);
    vec3 box=spread*mix(1.35,.95,min(1.,speed*.25))+.0015;
    vec3 off=(old-mean)/box;
    float reach=max(1.,max(abs(off.x),max(abs(off.y),abs(off.z))));
    old=mean+(old-mean)/reach;
    // Take more of the new frame where the old one had to be bent to fit.
    float rate=mix(.07,.2,min(1.,(reach-1.)*.35))+min(.12,speed*.006);
    // Arms and hems have ways of their own.
    rate+=limbs*.06*min(1.,reach-1.);
    vec3 result=mix(old,centre,rate);
    gl_FragColor=vec4(unpack(fromY(result)),1.);
  }
`

const print=`
  ${lens}
  ${finite}
  uniform sampler2D image,glow,veil,meter;
  uniform vec2 swing;
  uniform vec4 focus;
  uniform int chapter;
  uniform float clock,grainPower;
  ${gradeShader}
  ${eyeAdaptation}
  float hash(vec3 p){
    p=fract(p*.1031);
    p+=dot(p,p.zyx+31.32);
    return fract((p.x+p.y)*p.z);
  }
  float blurAt(float z){
    // Signed circle of confusion in pixels. focus holds the distance in
    // sharp, the near and far strength and the widest circle.
    float miss=(z-focus.x)/max(z,.1);
    return clamp(miss<0.?miss*focus.y:miss*focus.z,-1.,1.)*focus.w;
  }
  void main(){
    vec3 color=finite(textureLod(image,coord,0.).rgb,60.);
    float still=noiseAt(gl_FragCoord.xy);
    if(focus.w>.5){
      float z=depthAt(coord);
      float mine=blurAt(z);
      vec3 total=color;
      float weight=1.;
      for(int i=0;i<18;i++){
        float r=sqrt((float(i)+.5)/18.);
        float a=float(i)*2.399963+still*6.2831853;
        vec2 uv=coord+vec2(cos(a),sin(a))*r*focus.w*pixel;
        float there=blurAt(depthAt(uv));
        // A sharp surface never bleeds into the blur behind it.
        float size=there<0.?-there:min(abs(mine),there);
        float w=smoothstep(-1.,1.,size-r*focus.w);
        total+=finite(textureLod(image,uv,0.).rgb,60.)*w;
        weight+=w;
      }
      color=total/weight;
    }else if(dot(swing,swing)>4e-6){
      vec3 total=color;
      for(int i=0;i<7;i++){
        float t=(float(i)+still)/7.-.5;
        total+=finite(textureLod(image,clamp(coord+swing*t,pixel,1.-pixel),0.).rgb,60.);
      }
      color=total/8.;
    }else{
      // Averaging frames costs a little bite. Give it back to cloth and
      // wood grain without drawing outlines round people.
      vec3 round=textureLod(image,coord+vec2(pixel.x,0.),0.).rgb+textureLod(image,coord-vec2(pixel.x,0.),0.).rgb+
        textureLod(image,coord+vec2(0.,pixel.y),0.).rgb+textureLod(image,coord-vec2(0.,pixel.y),0.).rgb;
      vec3 detail=color-finite(round*.25,60.);
      float bright=dot(color,vec3(.2126,.7152,.0722));
      color+=clamp(detail*.42,-.1*bright,.1*bright);
    }
    color=mix(color,finite(texture2D(glow,coord).rgb,60.),.028);
    color=mix(color,finite(texture2D(veil,coord).rgb,60.),.03);
    float opening=exp2(adaptation(texture2D(meter,vec2(.5)).r,chapter));
    color=chapterGrade(color,chapter,opening);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
    // Silver grain, strongest in the mid tones, at the pace of film. The
    // last term breaks up banding in fog and night skies.
    float tone=dot(gl_FragColor.rgb,vec3(.3,.6,.1));
    vec2 cell=gl_FragCoord.xy*GRAIN;
    float t=floor(clock*24.)*7.13;
    float speck=hash(vec3(floor(cell),t))+hash(vec3(floor(cell*.5+.25),t+3.1))-1.;
    gl_FragColor.rgb+=speck*grainPower*(.35+2.6*tone*(1.-tone));
    gl_FragColor.rgb+=(still-.5)/255.;
  }
`

const blurShader=`
  ${finite}
  uniform sampler2D image;
  uniform vec2 offset;
  varying vec2 coord;
  vec3 tap(vec2 uv){ return finite(textureLod(image,uv,0.).rgb,24.); }
  void main(){
    vec3 total=tap(coord)*.227;
    total+=(tap(coord+offset*1.385)+tap(coord-offset*1.385))*.3162;
    total+=(tap(coord+offset*3.231)+tap(coord-offset*3.231))*.0703;
    gl_FragColor=vec4(total,1.);
  }
`
const meterShader=`
  ${finite}
  uniform sampler2D image,previous;
  uniform vec2 rates;
  void main(){
    float total=0.,weight=0.;
    for(int y=0;y<11;y++) for(int x=0;x<15;x++){
      vec2 uv=(vec2(x,y)+.5)/vec2(15.,11.);
      vec2 off=(uv-vec2(.5,.45))*vec2(1.,1.15);
      float w=exp(-dot(off,off)*4.5);
      // A lamp or a patch of sky must not close the lens on a dark street.
      float bright=min(dot(finite(textureLod(image,uv,3.).rgb,4.),vec3(.2126,.7152,.0722)),1.2);
      total+=w*log2(.004+bright);
      weight+=w;
    }
    float before=textureLod(previous,vec2(.5),0.).r,now=total/weight;
    // The eye closes to light at once and takes its time in the dark.
    float rate=now>before?rates.x:rates.y;
    gl_FragColor=vec4(rate>=1.?now:mix(before,now,rate),0.,0.,1.);
  }
`

// Low has no picture in linear light to measure, only the finished one on the
// canvas. Average that, then ask which grey the grade would have printed so.
const glanceShader=`
  ${gradeShader}
  ${eyeAdaptation}
  uniform sampler2D image,previous;
  uniform float eyeReady;
  uniform int chapter;
  void main(){
    const vec3 luma=vec3(.2126,.7152,.0722);
    float total=0.,weight=0.;
    for(int y=0;y<22;y++) for(int x=0;x<30;x++){
      vec2 uv=(vec2(x,y)+.5)/vec2(30.,22.);
      vec2 off=(uv-vec2(.5,.45))*vec2(1.,1.15);
      float w=exp(-dot(off,off)*4.5);
      vec3 shown=pow(textureLod(image,uv,0.).rgb,vec3(2.2));
      total+=w*log2(.0004+dot(shown,luma));
      weight+=w;
    }
    float shown=exp2(total/weight),low=-10.,high=2.;
    float opening=eyeReady>.5?exp2(adaptation(textureLod(previous,vec2(.5),0.).r,chapter)):1.;
    for(int i=0;i<12;i++){
      float middle=(low+high)*.5;
      if(dot(chapterGrade(vec3(exp2(middle)),chapter,opening),luma)+.0004<shown) low=middle;
      else high=middle;
    }
    gl_FragColor=vec4(log2(.004+exp2(low)),0.,0.,1.);
  }
`
const easeShader=`
  uniform sampler2D image,previous;
  uniform vec2 rates;
  void main(){
    float before=textureLod(previous,vec2(.5),0.).r,now=textureLod(image,vec2(.5),0.).r;
    float rate=now>before?rates.x:rates.y;
    gl_FragColor=vec4(rate>=1.?now:mix(before,now,rate),0.,0.,1.);
  }
`

const LAMPS=6
// How many people are followed from one picture to the next, and how far off.
const MOVERS=6,MOVED=11
const jitter=Array.from({length:8},(_,i)=>{
  const halton=(n,base)=>{let r=0,f=1;while(n){f/=base;r+=f*(n%base);n=Math.floor(n/base)}return r}
  return [halton(i+1,2)-.5,halton(i+1,3)-.5]
})

// Work per level. samples: the multisampling under the temporal average.
const levels=[null,
  {samples:0,SLICES:1,STEPS:5,CONTACT:5,BOUNCE:0,MARCH:14,shaft:4},
  {samples:2,SLICES:1,STEPS:8,CONTACT:8,BOUNCE:1,MARCH:20,shaft:3},
  {samples:4,SLICES:3,STEPS:10,CONTACT:14,BOUNCE:1,MARCH:40,shaft:2}
]

export function lighting(renderer,camera){
  directGrade(renderer)
  const float={type:T.HalfFloatType,depthBuffer:false,generateMipmaps:false}
  const nearest={minFilter:T.NearestFilter,magFilter:T.NearestFilter}
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),type:T.HalfFloatType})
  const raw=new T.WebGLRenderTarget(1,1,{...float,...nearest})
  const soft=[0,1].map(()=>new T.WebGLRenderTarget(1,1,float))
  const air=new T.WebGLRenderTarget(1,1,float)
  const frame=new T.WebGLRenderTarget(1,1,float)
  const past=[0,1].map(()=>new T.WebGLRenderTarget(1,1,float))
  const wide=[0,1,2,3].map(()=>new T.WebGLRenderTarget(1,1,float))
  const meters=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{...float,...nearest}))
  // Keep every filter on the same pixel grid as the world. Only the last,
  // inexpensive copy runs at canvas resolution.
  const resolved=new T.WebGLRenderTarget(1,1,{depthBuffer:false,colorSpace:T.SRGBColorSpace})
  const glimpse=new T.WebGLRenderTarget(1,1,{...float,...nearest})
  const all=[target,raw,...soft,air,frame,...past,...wide,...meters,glimpse,resolved]
  const v=value=>({value})
  const uniforms={
    ...light,
    depthMap:v(target.depthTexture),image:v(null),raw:v(raw.texture),held:v(null),now:v(frame.texture),contactMap:v(null),rays:v(air.texture),
    glow:v(wide[1].texture),veil:v(wide[3].texture),meter:v(null),previous:v(null),
    pixel:v(new T.Vector2()),clip:v(new T.Vector2(camera.near,camera.far)),focal:v(1),offset:v(new T.Vector2()),rates:v(new T.Vector2(1,1)),
    lensMatrix:v(camera.projectionMatrix),inverseLens:v(camera.projectionMatrixInverse),eyeToWorld:v(camera.matrixWorld),lastLens:v(new T.Matrix4()),
    sunDirection:v(new T.Vector3()),sunLight:v(new T.Vector3()),groundNormal:v(new T.Vector3()),beamTint:v(new T.Vector3()),
    spin:v(0),clock:v(0),fresh:v(1),lampFill:v(0),eyeHeight:v(0),rayPower:v(1),indoors:v(0),dust:v(new T.Vector4()),
    lamps:v(Array.from({length:LAMPS},()=>new T.Vector4())),lampTints:v(Array.from({length:LAMPS},()=>new T.Vector4())),
    movers:v(0),...Object.fromEntries(['headAt','bodyAt'].map(name=>[name,v(Array.from({length:MOVERS},()=>new T.Vector4()))])),
    ...Object.fromEntries(['headWas','bodyWas'].map(name=>[name,v(Array.from({length:MOVERS},()=>new T.Matrix4()))])),
    swing:v(new T.Vector2()),focus:v(new T.Vector4()),chapter:v(0),grainPower:v(.02)
  }
  const pass=(fragmentShader,defines={})=>new FullScreenQuad(new T.ShaderMaterial({
    depthTest:false,depthWrite:false,toneMapped:false,uniforms,defines,vertexShader:fullscreen,fragmentShader
  }))
  const level=levels[2]
  const passes={
    gather:pass(gather,{SLICES:level.SLICES,STEPS:level.STEPS,CONTACT:level.CONTACT,BOUNCE:level.BOUNCE,RADIUS:'1.5',REACH:'2.6',BOUNCED:'.85',OFFSET:'vec2(0.)'}),
    settle:pass(settle),shafts:pass(shafts,{MARCH:level.MARCH,LAMPS}),compose:pass(compose),hold:pass(hold,{MOVERS,MOVED:MOVED.toFixed(1)}),
    blur:pass(blurShader),meter:pass(meterShader),glance:pass(glanceShader),ease:pass(easeShader),print:pass(print,{GRAIN:'1.'})
  }
  const present=new FullScreenQuad(new T.MeshBasicMaterial({map:resolved.texture,depthTest:false,depthWrite:false,toneMapped:false}))
  const draw=(name,to)=>{
    renderer.setRenderTarget(to)
    passes[name].render(renderer)
  }
  let upscale=false,warmed=false,adaptive=false,deep=null
  let last=-1,lastClock=0,guarded=null,count=0,turn=0,settled=0,measured=0
  let bulbs=[],canvasCopy=null,glanced=-1
  const before=new T.Matrix4(),eyeWas=new T.Vector3(),spare=new T.Vector3(),ahead=new T.Vector3()
  const clean=new T.Matrix4(),cleanInverse=new T.Matrix4()
  // The world matrices of the last picture are kept with each person.
  const known=new WeakMap(),centre=new T.Vector3()
  function follow(people){
    const near=[]
    for(const obj of people){
      const {head}=obj.userData
      if(!head || !obj.visible) continue
      const range=centre.setFromMatrixPosition(obj.matrixWorld).distanceToSquared(eyeWas)
      if(range<(MOVED+2)**2) near.push({obj,head,range})
    }
    near.sort((a,b)=>a.range-b.range).splice(MOVERS)
    uniforms.movers.value=near.length
    near.forEach(({obj,head},i)=>{
      let last=known.get(obj)
      if(!last) known.set(obj,last={frame:-1,head:new T.Matrix4(),body:new T.Matrix4()})
      const here=last.frame===count-1,{headAt,bodyAt,headWas,bodyWas}=uniforms
      const tall=obj.matrixWorld.getMaxScaleOnAxis()
      centre.set(0,.132,.012).applyMatrix4(head.matrixWorld)
      headAt.value[i].set(centre.x,centre.y,centre.z,(.185*tall)**2)
      centre.setFromMatrixPosition(obj.matrixWorld)
      bodyAt.value[i].set(centre.x,centre.y,centre.z,1.6*tall)
      for(const [way,kept,now] of [[headWas,last.head,head.matrixWorld],[bodyWas,last.body,obj.matrixWorld]]){
        if(here) way.value[i].copy(now).invert().premultiply(kept)
        else way.value[i].identity()
        kept.copy(now)
      }
      last.frame=count
    })
  }
  // Lamps and fires near enough to light the air around them.
  function lamplight(scene,power){
    if(bulbs.scene!==scene || count%90===0){
      bulbs=[]
      bulbs.scene=scene
      scene.traverse(node=>{if(node.isPointLight) bulbs.push(node)})
    }
    const near=bulbs.filter(b=>b.visible && b.intensity>.02 && !b.userData.bounce).map(bulb=>{
      const at=spare.setFromMatrixPosition(bulb.matrixWorld)
      at.y-=bulb.userData.above??0
      at.applyMatrix4(camera.matrixWorldInverse)
      return {bulb,x:at.x,y:at.y,z:at.z,range:at.length()}
    }).filter(b=>b.range<42).sort((a,b)=>a.range-b.range)
    uniforms.lamps.value.forEach((lamp,i)=>{
      const one=near[i],tint=uniforms.lampTints.value[i]
      if(!one){tint.w=0;return}
      const {color,intensity}=one.bulb
      lamp.set(one.x,one.y,one.z,1)
      const k=power*intensity*(1-T.MathUtils.smoothstep(one.range,28,42))
      tint.set(color.r*k,color.g*k,color.b*k,.45)
    })
    light.lampAt.value.forEach((lamp,i)=>{
      const one=near[i],glow=light.lampGlow.value[i]
      if(!one){glow.set(0,0,0);return}
      const {color,intensity,distance}=one.bulb,e=one.bulb.matrixWorld.elements
      lamp.set(e[12],e[13],e[14],1/(distance||12)**2)
      glow.set(color.r,color.g,color.b).multiplyScalar(intensity)
    })
  }
  return {
    // Every WebGL 2 browser in use can draw to half floats. One that can't
    // gets the direct path that Low uses.
    get capable(){
      return deep??=!!(renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'))
    },
    release(){
      warmed=false
      last=-1
      guarded=deep=null
      canvasCopy?.dispose()
      canvasCopy=null
      light.eyeReady.value=0
      for(const t of all) t.dispose()
      for(const quad of [...Object.values(passes),present]) quad.material.dispose()
    },
    resize(width,height,quality,auto){
      const canvas=renderer.domElement
      adaptive=auto
      last=-1
      if(!quality || !this.capable){
        for(const t of all){t.dispose();t.setSize(1,1)}
        light.eyeReady.value=0
        return
      }
      const set=levels[quality]
      if(target.samples!==set.samples){
        target.dispose()
        target.samples=set.samples
      }
      const {gather,shafts}=passes
      for(const quad of [gather,shafts]) for(const name of Object.keys(quad.material.defines)){
        if(!(name in set) || quad.material.defines[name]===set[name]) continue
        quad.material.defines[name]=set[name]
        quad.material.needsUpdate=true
        warmed=false
      }
      upscale=adaptive && (width!==canvas.width || height!==canvas.height)
      if(upscale) resolved.setSize(width,height)
      else resolved.setSize(1,1)
      const fit=(t,k)=>t.setSize(Math.max(1,Math.ceil(width/k)),Math.max(1,Math.ceil(height/k)))
      fit(target,1)
      fit(frame,1)
      past.forEach(t=>fit(t,1))
      fit(raw,2)
      soft.forEach(t=>fit(t,2))
      fit(air,set.shaft)
      wide.forEach((t,i)=>fit(t,i<2?4:16))
      uniforms.pixel.value.set(1/width,1/height)
      const {material}=passes.print,grain=height>1300?'.5':'1.'
      if(material.defines.GRAIN!==grain){
        material.defines.GRAIN=grain
        material.needsUpdate=true
        warmed=false
      }
    },
    // Low draws straight to the canvas and looks at it four times a second to
    // open or close the lens. True asks for the picture again: it was the
    // first of a scene and nobody had metered it.
    glance(index,clock){
      const {width,height}=renderer.domElement
      if(canvasCopy?.image.width!==width || canvasCopy.image.height!==height){
        canvasCopy?.dispose()
        canvasCopy=new T.FramebufferTexture(width,height)
      }
      const fresh=!light.eyeReady.value || last!==index || Math.abs(clock-lastClock)>2
      if(fresh || clock-glanced>.25 || clock<glanced){
        glanced=clock
        renderer.copyFramebufferToTexture(canvasCopy)
        uniforms.image.value=canvasCopy
        uniforms.previous.value=meters[measured].texture
        uniforms.chapter.value=Math.floor(renderer.toneMappingExposure)
        draw('glance',glimpse)
      }
      const step=Math.min(.1,Math.max(0,clock-lastClock))
      last=index
      lastClock=clock
      uniforms.rates.value.set(fresh?1:1-Math.exp(-step*3.2),fresh?1:1-Math.exp(-step*.9))
      uniforms.image.value=glimpse.texture
      uniforms.previous.value=meters[measured].texture
      measured=1-measured
      draw('ease',meters[measured])
      light.eyeMeter.value=meters[measured].texture
      light.eyeReady.value=1
      renderer.setRenderTarget(null)
      return fresh
    },
    // focus: metres to what the eye has settled on, or 0. seated: how far a
    // conversation has drawn it in, 0 to 1.
    render(scene,index,sun,{still=false,aim=0,seated=0,focus=0,dt=1/60,people=[]}={}){
      if(guarded!==scene){
        guardShades(scene)
        guarded=scene
      }
      const {clock=0,sunlight=1,look=index,night=0,fill=0}=scene.userData.air||{}
      count++
      turn=(turn+1)%64
      const cut=last!==index || eyeWas.distanceToSquared(spare.setFromMatrixPosition(camera.matrixWorld))>9
      last=index
      settled=cut?0:settled+1
      // Shift the lens by a fraction of a pixel. Everything after the world
      // pass reads the shifted lens, except the average itself.
      clean.copy(camera.projectionMatrix)
      cleanInverse.copy(camera.projectionMatrixInverse)
      const [jx,jy]=jitter[count%8]
      camera.projectionMatrix.elements[8]+=2*jx/target.width
      camera.projectionMatrix.elements[9]+=2*jy/target.height
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      light.sunGrain.value=uniforms.spin.value=turn
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene,camera)

      uniforms.clock.value=clock
      uniforms.indoors.value=index===2?1:0
      uniforms.fresh.value=cut?1:0
      uniforms.focal.value=target.height*camera.projectionMatrix.elements[5]*.5
      uniforms.groundNormal.value.set(0,1,0).transformDirection(camera.matrixWorldInverse)
      uniforms.sunDirection.value.subVectors(sun.position,sun.target.position).transformDirection(camera.matrixWorldInverse)
      uniforms.sunLight.value.set(sun.color.r,sun.color.g,sun.color.b).multiplyScalar(sun.intensity)
      uniforms.eyeHeight.value=camera.position.y+.015
      uniforms.lampFill.value=index===2?.5:fill*.8
      const {x,y}=light.airShape.value
      const thick=index===2?1:x*2.2+.004
      uniforms.dust.value.set(thick,index===2?26:46,y,light.airBase.value)
      uniforms.beamTint.value.copy(uniforms.sunLight.value).multiplyScalar(index===2?0:.05)
      uniforms.rayPower.value=1
      if(index===2) uniforms.beamTint.value.set(.37,.56,.8).multiplyScalar(.6)
      lamplight(scene,.0011+x*.16)

      uniforms.image.value=target.texture
      uniforms.lastLens.value.copy(before)
      draw('gather',raw)
      uniforms.held.value=soft[count%2].texture
      draw('settle',soft[1-count%2])
      uniforms.contactMap.value=soft[1-count%2].texture
      draw('shafts',air)
      draw('compose',frame)

      // The average lives on the unshifted grid.
      camera.projectionMatrix.copy(clean)
      camera.projectionMatrixInverse.copy(cleanInverse)
      const old=past[count%2],next=past[1-count%2]
      uniforms.held.value=old.texture
      follow(people)
      draw('hold',next)

      let input=next
      for(let i=0;i<4;i++){
        const output=wide[i]
        uniforms.image.value=input.texture
        uniforms.offset.value.set(i%2?0:1/output.width,i%2?1/output.height:0)
        draw('blur',output)
        input=output
      }
      // A new scene is metered afresh for its first few frames, and so is one
      // that went on for a while without being drawn.
      if(clock-lastClock>2) settled=0
      const step=settled<3?1:Math.min(.1,Math.max(0,clock-lastClock))
      lastClock=clock
      uniforms.rates.value.set(settled<3?1:1-Math.exp(-step*3.2),settled<3?1:1-Math.exp(-step*.9))
      uniforms.image.value=wide[1].texture
      uniforms.previous.value=meters[measured].texture
      measured=1-measured
      draw('meter',meters[measured])
      uniforms.meter.value=light.eyeMeter.value=meters[measured].texture
      light.eyeReady.value=1

      // A quarter-second of film holds what a 180 degree shutter let in.
      const swing=uniforms.swing.value.set(0,0)
      if(!still && !cut && dt>0){
        ahead.set(0,0,-10).applyMatrix4(camera.matrixWorld).applyMatrix4(before)
        const shutter=Math.min(1,1/(48*dt))
        swing.set(-ahead.x*.5,-ahead.y*.5).multiplyScalar(shutter)
        const speed=swing.length()
        // Only a quick turn smears. Slower ones stay readable.
        swing.multiplyScalar(speed>0?T.MathUtils.smoothstep(speed,.012,.03)*Math.min(1,.06/speed):0)
      }
      const deepFocus=Math.max(aim,seated)
      uniforms.focus.value.set(focus||6,aim>seated?1.6:1.2,aim>seated?.35:.8,still||deepFocus<.05||!focus?0:deepFocus*target.height*.0055)
      uniforms.chapter.value=look
      uniforms.grainPower.value=still?.006:.012+.008*night
      uniforms.image.value=next.texture
      before.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      eyeWas.setFromMatrixPosition(camera.matrixWorld)

      // Three compiles different output encodings for the canvas and a
      // texture. Exercise both on the first Auto frame so neither a drop
      // nor recovery has to compile in the middle of play.
      const warm=adaptive && !warmed
      if(upscale || warm) draw('print',resolved)
      renderer.setRenderTarget(null)
      renderer.clear()
      if(warm){
        ;(upscale?passes.print:present).render(renderer)
        warmed=true
      }
      ;(upscale?present:passes.print).render(renderer)
    }
  }
}
