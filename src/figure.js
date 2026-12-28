// Clothed bodies baked by art/people. Every outfit is one mesh on the
// joints of the rig in cast.js: the cloth was sewn, hung and lit once, and
// follows the acting from there.
import * as THREE from 'three'

async function load(){
  if(typeof document==='undefined') return null
  const response=await fetch('/figures.bin?v=3')
  if(!response.ok) throw Error('Missing figures')
  const buffer=await response.arrayBuffer()
  const length=new DataView(buffer).getUint32(0,true)
  const head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)))
  const read=(Type,[start,size])=>new Type(buffer,4+length+start,size)
  for(const outfit of Object.values(head.outfits)){
    const attributes={
      position:[Int16Array,3,true],normal:[Int8Array,4,true],joints:[Uint8Array,4,false],
      share:[Uint8Array,4,true],uv:[Uint16Array,2,true],look:[Uint8Array,2,false]
    }
    outfit.attributes={}
    for(const [name,[Type,size,normalized]] of Object.entries(attributes))
      outfit.attributes[name]=new THREE.BufferAttribute(read(Type,outfit[name]),size,normalized)
    outfit.levels=outfit.index.map(list=>new THREE.BufferAttribute(read(Uint16Array,list),1))
    outfit.depth=read(Int16Array,outfit.depth)
  }
  head.unbind=head.unbind.map(m=>new THREE.Matrix4().fromArray(m))
  return head
}
// The procedural jacket and trousers stay for a failed request and for tests.
export const figures=await load().catch(()=>null)

// Elbow and palm lie the same distance along the arm, which keeps the reach
// solver exact. The sewn arms are a little shorter than the old tubes.
export const ARM=figures?.295:.31
export const SHOULDER=figures?[.168,.442]:null
// Positions are stored in 1.25 m units.
export const UNIT=1.25
export const RIG=23

const geometries=new Map()
function geometry(outfit,level){
  const key=outfit+level
  if(!geometries.has(key)){
    const {attributes,levels}=figures.outfits[outfit]
    const shape=new THREE.BufferGeometry()
    for(const [name,attribute] of Object.entries(attributes)) shape.setAttribute(name,attribute)
    shape.setIndex(levels[Math.min(level,levels.length-1)])
    // Wide enough for a stride, a raised arm or somebody lying down.
    shape.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,-.05,0),1.2)
    // Shared by everybody in this outfit for the whole session.
    shape.dispose=()=>{}
    geometries.set(key,shape)
  }
  return geometries.get(key)
}

let folds
const foldsReady={value:false}
export function foldTexture(){
  if(!folds && figures){
    folds=new THREE.TextureLoader().load('/figures.webp?v=3',()=>{foldsReady.value=true})
    folds.flipY=false
    folds.anisotropy=4
  }
  return folds
}

export function outfitOf(style){
  if(!figures) return null
  const {young,skirt,guard,tunic,kit,role,grey,robe,phase}=style
  const name=young?(skirt?'girl':'boy'):skirt?'woman':guard||tunic?'soldier':kit?'partisan':
    grey||robe||role==='father'?'elder':role==='prisoner'||phase>2.6?'villager':'worker'
  return figures.outfits[name]?name:null
}

// Depth of the cloth before and behind the spine, for what is worn over it.
export function clothSurface(name){
  const {depth}=figures.outfits[name]
  const wide=61,tall=depth.length/2/wide
  return (x,y,back=false)=>{
    const u=THREE.MathUtils.clamp((x+.3)*100,0,wide-1.001),v=THREE.MathUtils.clamp((y+.3)*100,0,tall-1.001)
    const i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j
    const at=(a,b)=>depth[(back?wide*tall:0)+a*tall+b]/1e4
    return (at(i,j)*(1-s)+at(i+1,j)*s)*(1-t)+(at(i,j+1)*(1-s)+at(i+1,j+1)*s)*t
  }
}

// The joints of one person, or a row of a texture for each of a crowd.
const ONE=`
  uniform mat4 bones[${RIG}];
  uniform vec4 ground;
  mat4 bone(float i){return bones[int(i)];}
`
const MANY=`
  attribute float row;
  uniform highp sampler2D rows;
  const vec4 ground=vec4(0.,1.,0.,0.);
  mat4 bone(float i){
    ivec2 at=ivec2(int(i)*3,int(row));
    vec4 x=texelFetch(rows,at,0),y=texelFetch(rows,at+ivec2(1,0),0),z=texelFetch(rows,at+ivec2(2,0),0);
    return mat4(x.x,y.x,z.x,0.,x.y,y.y,z.y,0.,x.z,y.z,z.z,0.,x.w,y.w,z.w,1.);
  }
`
const SKIN_PARS=`
  attribute vec4 joints,share;
  attribute vec2 look;
  mat4 clothPose(){
    mat4 worn=bone(joints.x)*share.x;
    if(share.y>0.) worn+=bone(joints.y)*share.y;
    if(share.z>0.) worn+=bone(joints.z)*share.z;
    if(share.w>0.) worn+=bone(joints.w)*share.w;
    return worn;
  }
  // Cloth that reaches the ground heaps up a little, lies down in folds and
  // spreads. x: how much of it is down, y: the folds, z: how steep they are.
  vec3 heaped(vec3 p,float under){
    float a=atan(p.x,p.z),b=a*11.+1.7*sin(a*3.+.6);
    return vec3(smoothstep(0.,.05,under)*(1.-.6*smoothstep(.1,.38,under)),sin(b),cos(b)*(11.+5.1*cos(a*3.+.6)));
  }
  float buried(vec3 p){return .008-dot(ground.xyz,p)-ground.w;}
  vec3 settle(vec3 p){
    float under=buried(p);
    if(under>0.){
      vec3 heap=heaped(p,under),out_=p-ground.xyz*dot(ground.xyz,p);
      p+=ground.xyz*(under+heap.x*(.026+.021*heap.y))+normalize(out_+vec3(1e-4))*under*(.34+.07*heap.y);
    }
    return p;
  }
  // Which way it faces once it lies there.
  vec3 upturned(vec3 p,vec3 n){
    float under=buried(p);
    if(under<=0.) return n;
    vec3 heap=heaped(p,under),out_=p-ground.xyz*dot(ground.xyz,p);
    float r=max(length(out_),.12);
    vec3 round_=cross(ground.xyz,out_/r);
    return mix(n,normalize(ground.xyz+out_/r*.35-round_*heap.x*.021*heap.z/r)*length(n),smoothstep(0.,.04,under));
  }
`
function skinned(shader,uniforms){
  Object.assign(shader.uniforms,uniforms)
  shader.vertexShader=(uniforms.rows?MANY:ONE)+SKIN_PARS+shader.vertexShader
    .replace('#include <skinbase_vertex>','mat4 worn=clothPose();')
    .replace('#include <skinnormal_vertex>',`objectNormal=upturned((worn*vec4(position*${UNIT.toFixed(2)},1.)).xyz,mat3(worn)*objectNormal);`)
    .replace('#include <begin_vertex>',`vec3 transformed=position*${UNIT.toFixed(2)};`)
    .replace('#include <skinning_vertex>','transformed=settle((worn*vec4(transformed,1.)).xyz);')
}

const normalStart=THREE.ShaderChunk.normal_fragment_begin.replace('vec3 normal = normalize( vNormal );','vec3 normal = folded( normalize( vNormal ) );')

// whole: the mesh also carries head, hands, shoes and gear (src/afar.js).
// The sun is 5. A lamp at arm's length is several times that, and the eye that
// looks at the skin beside it narrows. The same limit as on the face.
export const narrowed=`
        float glare=besideLamp*max(0.,max(light.color.r,max(light.color.g,light.color.b))-5.);
        light.color*=(5.+glare/(1.+glare*.2))/(5.+glare);
`
export const skinLight=`
      #include <lights_physical_pars_fragment>
      float besideLamp;
      void shadeSkin(const in IncidentLight source, const in vec3 pos,
        const in vec3 n, const in vec3 v, const in vec3 coatNormal,
        const in PhysicalMaterial surface, inout ReflectedLight reflected){
        IncidentLight light=source;
        ${narrowed}
        RE_Direct_Physical(light,pos,n,v,coatNormal,surface,reflected);
      }
      #undef RE_Direct
      #define RE_Direct shadeSkin
`
function clothMaterial(source,uniforms,wound,whole){
  const material=new THREE.MeshStandardMaterial({roughness:.86,side:THREE.DoubleSide,shadowSide:THREE.BackSide,
    map:source.map,normalMap:source.normalMap})
  material.normalScale.setScalar(.5)
  material.customProgramCacheKey=()=>'clothes'+Number(!!wound)+Number(!!whole)+Number(!!uniforms.rows)
  material.onBeforeCompile=shader=>{
    skinned(shader,uniforms)
    if(whole) Object.assign(shader.uniforms,whole)
    shader.uniforms.folds={value:foldTexture()}
    shader.uniforms.foldsReady=foldsReady
    shader.vertexShader=`
      uniform vec3 dyes[6];
      varying vec3 dyed,clothPoint;
      varying vec4 piece; // place in the fold atlas, sky, kind
      varying mat3 turned;
      varying vec2 sleeve; // which arm, and how far down it
      ${whole?'attribute vec3 tint;':''}
    `+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      // One thread of the simulation is two texels and 9.5 mm.
      vMapUv=uv*vec2(12.2,12.2);
      #ifdef USE_NORMALMAP
        vNormalMapUv=vMapUv;
      #endif
      ${whole?`
        dyed=look.x>5.5 && look.x<9.5?tint*tint:dyes[int(min(5.,mod(look.x,10.)))];
        vMapUv=mix(vMapUv,position.xy*24.,step(5.5,look.x));
        #ifdef USE_NORMALMAP
          vNormalMapUv=vMapUv;
        #endif
      `:'dyed=dyes[int(look.x)];'}
      piece=vec4(uv,look.y/255.,look.x);
      clothPoint=position*${UNIT.toFixed(2)};
      float ofArm=0.;
      for(int i=0;i<4;i++) if(joints[i]>6.5 && joints[i]<10.5) ofArm+=share[i];
      sleeve=vec2(ofArm*sign(clothPoint.x),dot(vec2(abs(clothPoint.x)-${SHOULDER?.[0]??.168},${SHOULDER?.[1]??.442}-clothPoint.y),vec2(.149,.989)));
    `).replace('#include <defaultnormal_vertex>',`
      #include <defaultnormal_vertex>
      turned=normalMatrix*mat3(worn);
    `)
    shader.fragmentShader=`
      varying vec3 dyed,clothPoint;
      varying vec4 piece;
      varying mat3 turned;
      varying vec2 sleeve;
      uniform vec4 band,cuff; // colour, then the side and the width
      uniform float stripes;
      uniform vec3 dyes[6];
      uniform sampler2D folds;
      uniform bool foldsReady;
      uniform float dampness,grime;
      ${whole?`
        uniform sampler2D portraits,hairs;
        uniform bool atlasReady;
        uniform vec3 locks;
      `:''}
      ${wound?.declare??''}
      float openSky;
      vec3 folded(vec3 plain){
        openSky=piece.z;
        if(!foldsReady || piece.w>1.5) return plain;
        vec3 fold=(texture2D(folds,piece.xy,-.4).xyz-.50196)*2.0157;
        float seen=length(fold);
        openSky=clamp((seen-.3)/.7,0.,1.);
        return normalize(turned*fold);
      }
    `+shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',skinLight).replace('#include <map_fragment>',`
      float kind=floor(piece.w+.5);
      bool bare=kind==4.,hide=kind==5.;
      ${whole?`
        bool face=kind==7.,eye=kind==8.,strand=kind==9.;
        // Welded cloth has lost its place in the fold atlas, not its dye.
        if(kind>9.5) kind-=10.;
        bare=kind==4. || face;
        hide=kind==5. || kind==6.;
      `:''}
      besideLamp=float(bare);
      vec3 fibers=texture2D(map,vMapUv).rgb;
      vec3 broad=texture2D(map,vMapUv*.13+.31).rgb;
      diffuseColor.rgb=dyed;
      if(kind<.5 && abs(sleeve.x)>.45){
        // Edges that were cut by hand and tied or sewn on, never quite level.
        float along=sleeve.y+.004*sin(clothPoint.z*57.)+.002*sin(clothPoint.z*133.);
        if(band.a*sleeve.x>.1) diffuseColor.rgb=mix(diffuseColor.rgb,band.rgb,step(.135,along)*step(along,.205));
        if(cuff.a>0. && along>.55-cuff.a) diffuseColor.rgb=stripes>.5?dyes[int(1.+mod(floor((along-.35)*34.),3.))]:cuff.rgb;
      }
      // The tones of the head's own skin, from src/cast.js.
      if(bare) diffuseColor.rgb*=vec3(1.1,1.02,.95)*(.97+.2*(broad.r-.5));
      else if(hide) diffuseColor.rgb*=mix(1.,.7+.45*smoothstep(.5,.85,broad.r),.8);
      ${whole?`
        if(face && atlasReady){
          vec4 painted=texture2D(portraits,piece.xy,-.5);
          vec3 albedo=painted.rgb/vec3(.604,.37,.25);
          diffuseColor.rgb=mix(locks*(.55+.5*albedo.g),dyed/.9*albedo*vec3(1.1,1.02,.95),painted.a);
        }else if(eye){
          float ring=length(piece.xy-.5)/.066,soft=clamp(fwidth(ring),.05,1.);
          diffuseColor.rgb=mix(vec3(.4,.35,.31),vec3(.02,.012,.008),1.-smoothstep(1.-soft,1.+soft,ring));
        }else if(strand){
          vec4 hair=texture2D(hairs,piece.xy,-.5);
          if(hair.a<.4) discard;
          diffuseColor.rgb*=mix(hair.g*hair.g*2.,1.,.5);
        }else
      `:''}
      if(!bare && !hide){
        diffuseColor.rgb*=clamp(1.+1.35*(fibers-.678),.62,1.3);
        // Unbleached cotton is never one even white.
        diffuseColor.rgb*=1.+.16*(broad.g-.66)*vec3(.8,1.,1.25);
        // The road works its way up from the hem, and kneeling marks the knee.
        float low=smoothstep(-.42,-.8,clothPoint.y+.12*(broad.r-.6));
        float knee=smoothstep(.13,.02,length(vec2(clothPoint.y+.44,abs(clothPoint.x)-.1)))*step(0.,clothPoint.z);
        float dirt=grime*clamp(low*.85+knee*.45*step(.5,kind),0.,1.)*(.55+.9*(1.-fibers.r));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.083,.052),dirt*.62);
      }
      float damp=0.;
      if(dampness>.001 && !bare){
        damp=dampness*clamp(.62+.4*(.46-broad.r)+.3*smoothstep(.2,.5,clothPoint.y),.28,1.);
        diffuseColor.rgb*=1.-damp*.46;
      }
    `).replace('#include <color_fragment>',wound?.color??'#include <color_fragment>')
      .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=bare?.55:hide?.46:.9;
      roughnessFactor=mix(roughnessFactor,.42,damp);
      ${wound?'roughnessFactor=mix(roughnessFactor,.48,wet*wet);':''}
    `).replace('#include <normal_fragment_begin>',normalStart)
      .replace('#include <aomap_fragment>',`
      // Folds, armpits and the space between the legs see little sky. The
      // sun is shadowed by the real map, so it only loses the fine creases.
      if(bare) openSky=max(openSky,.86);
      ${whole?'if(floor(piece.w+.5)==7.) openSky=1.; // as open as the near head':''}
      reflectedLight.indirectDiffuse*=.16+.84*openSky*openSky;
      reflectedLight.indirectSpecular*=openSky;
      reflectedLight.directDiffuse*=.62+.38*openSky;
      // Cotton has no sheen. A low sun would put sparks along every pleat.
      if(!bare && !hide) reflectedLight.directSpecular*=mix(.18,1.,damp)*openSky;
    `).replace('#include <opaque_fragment>',`
      if(!bare && !hide){
        // Loose fibres catch light along the edge of a sleeve.
        float grazing=1.-saturate(dot(normal,normalize(vViewPosition)));
        outgoingLight+=grazing*grazing*(1.-.78*damp)*(.24*reflectedLight.directDiffuse+.32*reflectedLight.indirectDiffuse);
      }
      if(bare) outgoingLight+=reflectedLight.indirectDiffuse*vec3(.16,.12,.1);
      #include <opaque_fragment>
    `)
  }
  return material
}

function shadowMaterial(uniforms){
  const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking})
  depth.customProgramCacheKey=()=>'clothes'+Number(!!uniforms.rows)
  depth.onBeforeCompile=shader=>skinned(shader,uniforms)
  return depth
}

const matrix=new THREE.Matrix4(),spin=new THREE.Quaternion(),spare=new THREE.Quaternion(),one=new THREE.Vector3(1,1,1)
const close=new THREE.Vector3(),still=new THREE.Quaternion(),place=new THREE.Vector3(),euler=new THREE.Euler()
const hang=new THREE.Quaternion().setFromEuler(new THREE.Euler(.06,0,.15)),hangRight=new THREE.Quaternion().setFromEuler(new THREE.Euler(.06,0,-.15))
const {clamp,lerp}=THREE.MathUtils

const paint=mark=>{
  const {r,g,b}=new THREE.Color(mark?.color??0)
  return new THREE.Vector4(r,g,b,mark?.size??0)
}

// joints: torso, head and limbs [right,left] as cast.js builds them.
export class Figure{
  constructor(outfit,body,joints,source,dyes,{dampness,wound,grime=.6,band,cuff,stripes=false,whole,levels}){
    this.outfit=outfit
    this.body=body
    this.joints=joints
    this.bones=Array.from({length:RIG},()=>new THREE.Matrix4())
    this.ground=new THREE.Vector4(0,1,0,9)
    this.uniforms={bones:{value:this.bones},ground:{value:this.ground},dampness,grime:{value:grime},
      dyes:{value:dyes.map(dye=>new THREE.Color(dye))},band:{value:paint(band)},cuff:{value:paint(cuff)},
      stripes:{value:Number(stripes)},...wound?.uniforms}
    this.levels=levels
    this.cut=[source,wound,whole]
    this.mesh=new THREE.Mesh(levels?.(2)??geometry(outfit,0),clothMaterial(source,this.uniforms,wound,whole))
    this.mesh.name='Clothes'
    this.mesh.castShadow=this.mesh.receiveShadow=true
    this.mesh.customDepthMaterial=shadowMaterial(this.uniforms)
    body.add(this.mesh)
  }
  // The same clothes on many bodies: rows holds the joints of each.
  many(rows,all){
    const [source,wound,whole=all]=this.cut,uniforms={...this.uniforms,rows:{value:rows}}
    return [clothMaterial(source,uniforms,wound,whole),shadowMaterial(uniforms)]
  }
  level(value){
    this.mesh.geometry=this.levels?.(value)??geometry(this.outfit,value)
  }
  // Read the joints after the acting is done with them. root stands on the
  // ground at its own origin.
  update(root){
    const {bones,joints}=this
    const {torso,head,limbs}=joints
    const {unbind}=figures
    torso.updateMatrix()
    const set=(i,part,position,parent)=>{
      bones[i].compose(position,part,one)
      if(parent) bones[i].premultiply(parent)
      bones[i].multiply(unbind[i])
    }
    // The pelvis tips towards the hip that has been let go.
    const tilt=Math.atan2(limbs[1].leg.position.y-limbs[0].leg.position.y,.178)
    euler.set(0,0,tilt*.8)
    set(0,spin.slerpQuaternions(still,torso.quaternion,.35).multiply(spare.setFromEuler(euler)),torso.position)
    euler.z=tilt*.35
    set(1,spin.slerpQuaternions(still,torso.quaternion,.7).multiply(spare.setFromEuler(euler)),torso.position)
    set(2,torso.quaternion,torso.position)
    set(3,spin.slerpQuaternions(still,head.quaternion,.5),place.copy(head.position).setY(head.position.y-.091),torso.matrix)
    set(4,head.quaternion,head.position,torso.matrix)
    for(let k=0;k<2;k++){
      const {upper,lower,leg,shin,foot}=limbs[1-k]
      // The collarbone and the cap of the shoulder give a little with the arm.
      spin.slerpQuaternions(still,upper.quaternion,.3)
      spin.multiply(spare.slerpQuaternions(still,k?hangRight:hang,.3).invert())
      bones[5+k].makeRotationFromQuaternion(spin).setPosition(upper.position)
      bones[5+k].multiply(matrix.makeTranslation(-upper.position.x,-upper.position.y,-upper.position.z)).premultiply(torso.matrix)
      set(7+k,upper.quaternion,upper.position,torso.matrix)
      set(9+k,lower.quaternion,lower.position,torso.matrix)
      leg.updateMatrix(); shin.updateMatrix(); foot.updateMatrix()
      bones[11+k].copy(leg.matrix)
      bones[13+k].multiplyMatrices(bones[11+k],shin.matrix)
      bones[15+k].multiplyMatrices(bones[13+k],foot.matrix).multiply(unbind[15+k])
      bones[13+k].multiply(unbind[13+k])
      bones[11+k].multiply(unbind[11+k])
    }
    // The front of a skirt is pushed by whichever thigh leads, the back by the
    // one that trails, and past the knee the cloth hangs straight down.
    const left=limbs[1].leg,right=limbs[0].leg
    const forward=[-left.rotation.x,-right.rotation.x]
    for(let k=0;k<2;k++){
      const own=forward[k],other=forward[1-k]
      const ahead=Math.max(own,lerp(own,other,.62),0),behind=Math.min(own,lerp(own,other,.62),0)
      const out=(k?right:left).rotation.z*.7
      euler.set(-ahead*.94,0,out)
      place.set(k?-.089:.089,0,0)
      // The gathers close up over a raised thigh instead of standing off it.
      close.set(1,1,lerp(1,.42,smooth(ahead,.35,1.4)))
      spin.setFromEuler(euler)
      matrix.compose(place,spin,close)
      bones[17+k].multiplyMatrices(matrix,unbind[17+k])
      // Swing the knee end first, then let the rest fall from there.
      place.set(0,-.41,0).applyMatrix4(matrix)
      euler.x=-Math.min(ahead,lerp(ahead,.12,smooth(ahead,.45,1.25)))
      euler.z*=.5
      bones[21+k].compose(place,spin.setFromEuler(euler),close).multiply(unbind[21+k])
      euler.set(-clamp(behind*.86,-1.1,0),0,out)
      place.set(k?-.089:.089,0,0)
      set(19+k,spin.setFromEuler(euler),place)
    }
    // The plane under the feet, in the space of the body.
    this.body.updateMatrix()
    const e=this.body.matrix.elements
    const lift=root?.userData.floor??0
    this.ground.set(e[1],e[5],e[9],e[13]-lift)
    const size=Math.hypot(e[1],e[5],e[9])
    this.ground.divideScalar(size)
  }
  dispose(){
    this.mesh.material.dispose()
    this.mesh.customDepthMaterial.dispose()
  }
}
const smooth=(x,a,b)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t) }
