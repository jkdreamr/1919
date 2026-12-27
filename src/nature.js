import * as T from 'three'
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js'
import {random,clamp} from './field.js'
import {daylight} from './tone.js'
import {districtAt,riverX} from './districts.js'

// The pass supplies successive sections of each buttress from the foot up.
// Skin them together, keeping the shoulder under the trees. Inward cuts
// follow near-vertical joints and a separate set of dipping bedding planes.
export function passCliffs(profiles,quality){
  const {lerp,smoothstep}=T.MathUtils
  const field=new ImprovedNoise()
  const sides=quality===2?42:32
  const steps=quality===2?5:4
  const positions=[],exposure=[],indices=[]
  for(const {centerZ,layers} of profiles){
    const base=layers[0],top=layers.at(-1)
    const height=top.y+top.h*.4
    const rows=steps*layers.length
    const start=positions.length/3
    for(let row=0;row<=rows;row++){
      // Pack the lowest rings around the sloping toe of the cliff.
      const y=row<2?row*.34-.24:lerp(.49,height,(row-2)/(rows-2))
      const t=y/height
      const section=clamp(y/(top.y||height),0,1)*(layers.length-1)
      const i=Math.floor(section)
      const a=layers[i],b=layers[i+1]??top,f=section-i
      const x=lerp(base.x,lerp(a.x,b.x,f),.76)
      const z=lerp(centerZ,lerp(a.z,b.z,f),.28)
      const width=lerp(a.w,b.w,f),depth=lerp(a.l,b.l,f)*.73
      const crown=smoothstep(t,.8,1.05)
      const overhang=smoothstep(y,2.41,6.31)
      for(let j=0;j<sides;j++){
        const angle=2*Math.PI*j/sides+base.yaw
        const dx=Math.cos(angle),dz=Math.sin(angle)
        const u=base.x+dx*base.w*.5,v=base.z+dz*base.l*.5
        const mass=field.noise(u*.25+y*.054,y*.083,v*.25)
        const fault=field.noise(u*.4+y*.077,y*.067,v*.44-y*.046)
        const joint=1-smoothstep(Math.abs(fault),.01,.23)
        const bed=field.noise(u*.13,(y+.15*u-.27*v)*.39,v*.18)
        const seam=1-smoothstep(Math.abs(bed),.01,.14)
        const grain=field.noise(u*1.24,y*.99,v*1.21)
        const cut=.067*joint+.031*seam
        const relief=.112*mass+.051*bed+.028*grain-cut
        // Keep eye-level faces inside the 9 x 6 m collision footprint
        // plus a fraction of the walking radius. Flare out above the trail.
        const skirt=(1-smoothstep(y,-.2,.48))*(.18+.16*mass+.11*grain)
        const foot=Math.min(1.046,1+relief*1.53)+skirt
        const footX=base.x+4.5*foot*dx*(1+.5*dz*dz)
        const footZ=centerZ+3*foot*dz*(1+.5*dx*dx)
        const radius=(.496+relief)*(1-.87*crown)
        const shoulder=x+dx*radius*width*(dx*x>0 ? .83 : 1)
        const lift=(.61*mass+.12*grain+(.52*dz+.31*dx)*t*t)*smoothstep(y,-.15,1)
        positions.push(lerp(footX,shoulder,overhang),y+lift,lerp(footZ,z+dz*radius*depth,overhang))
        exposure.push(Math.max(.11,.5+.16*mass+.08*grain-3.1*cut))
        const k=start+row*sides+j,next=start+row*sides+(j+1)%sides
        if(row<rows) indices.push(k,k+sides,next,next,k+sides,next+sides)
        else indices.push(k,start+(rows+1)*sides,next)
      }
    }
    positions.push(lerp(base.x,top.x,.76),height+.29,lerp(centerZ,top.z,.28))
    exposure.push(.48)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('exposure',new T.Float32BufferAttribute(exposure,1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// It doesn't rain while it snows. src/season.js sets this. A mission with
// weather of its own sets how hard it rains.
export const climate={snow:0,rain:null}
export function rainfall(index,time){
  if(index===5 && climate.rain!=null) return climate.rain
  if(climate.snow || ![3,4,5,6].includes(index)) return 0
  const front=Math.cos(time*.072+[0,0,0,-1.23,2.75,-.42,.61][index])
  return clamp((front+.55)*.81,0,1)*(index===4?.48:.95)
}

// A local, top-down height field shared by the falling drops and the wet
// surfaces. Rasterise static batches only when the player leaves the inner
// four metres. The 12 m shower always fits, including during a sprint.
export function rainCover(){
  const scale=12,size=32*scale
  const heights=new Float32Array(size*size)
  const map=new T.DataTexture(heights,size,size,T.RedFormat,T.FloatType)
  const origin=new T.Vector2()
  const batches=[]
  const matrix=new T.Matrix4(),points=[]
  const solids=new Set(['timber','plaster','granite','tile','thatch','tent','awning','shortAwning'])
  function add(name,mesh,x,d){
    if(solids.has(name)) batches.push({mesh,x,d,rock:name==='granite'})
  }
  function triangle(a,b,c){
    const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z
    const det=bx*cz-bz*cx
    if(Math.abs(det)<.0001) return
    const left=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)))
    const right=Math.min(size-1,Math.floor(Math.max(a.x,b.x,c.x)))
    const near=Math.max(0,Math.ceil(Math.min(a.z,b.z,c.z)))
    const far=Math.min(size-1,Math.floor(Math.max(a.z,b.z,c.z)))
    for(let z=near;z<=far;z++) for(let x=left;x<=right;x++){
      const u=((x-a.x)*cz-(z-a.z)*cx)/det
      const v=((z-a.z)*bx-(x-a.x)*bz)/det
      if(u<0 || v<0 || u+v>1) continue
      const i=z*size+x
      heights[i]=Math.max(heights[i],a.y+u*(b.y-a.y)+v*(c.y-a.y))
    }
  }
  // Most planks and wall panels are axis-aligned, including the ones
  // rotated by a quarter turn. Fill their footprints in contiguous rows.
  function panel(m){
    const halfW=.5*(Math.abs(m[0])+Math.abs(m[8]))
    const halfL=.5*(Math.abs(m[2])+Math.abs(m[10]))
    const x=m[12]-origin.x,z=m[14]-origin.y
    const left=Math.max(0,Math.ceil((x-halfW)*scale-.5))
    const right=Math.min(size,Math.ceil((x+halfW)*scale-.5))
    const near=Math.max(0,Math.ceil((z-halfL)*scale-.5))
    const far=Math.min(size,Math.ceil((z+halfL)*scale-.5))
    const top=m[13]+.5*Math.abs(m[5])
    for(let j=near;j<far;j++){
      for(let i=j*size+left;i<j*size+right;i++) heights[i]=Math.max(heights[i],top)
    }
  }
  function stamp(mesh,rock){
    const {attributes,index}=mesh.geometry
    const vertices=attributes.position
    const indices=index.array
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix)
      const m=matrix.elements
      // Only cover-sized boulders need the full deformed triangle mesh.
      if(rock && m[1]*m[1]+m[5]*m[5]+m[9]*m[9]<1.5*1.5) continue
      const x=m[12]-origin.x-16,z=m[14]-origin.y-16
      if(Math.abs(x)>16+.5*(Math.abs(m[0])+Math.abs(m[4])+Math.abs(m[8])) ||
         Math.abs(z)>16+.5*(Math.abs(m[2])+Math.abs(m[6])+Math.abs(m[10]))) continue
      if(mesh.geometry.type==='BoxGeometry' && !m[1] && !m[9] && Math.min(Math.abs(m[0]),Math.abs(m[2]))<.0001){
        panel(m)
        continue
      }
      for(let j=0;j<vertices.count;j++){
        const p=points[j]??=new T.Vector3()
        p.fromBufferAttribute(vertices,j).applyMatrix4(matrix)
        p.x=(p.x-origin.x)*scale-.5
        p.z=(p.z-origin.y)*scale-.5
      }
      for(let j=0;j<indices.length;j+=3){
        triangle(points[indices[j]],points[indices[j+1]],points[indices[j+2]])
      }
    }
  }
  function update(p){
    if(map.version && Math.abs(p.x-origin.x-16)<4 && Math.abs(-p.d-origin.y-16)<4) return
    origin.set(Math.round(p.x/4)*4-16,Math.round(-p.d/4)*4-16)
    heights.fill(0)
    for(const {mesh,x,d,rock} of batches){
      if(Math.abs(x-p.x)<48 && Math.abs(d-p.d)<48) stamp(mesh,rock)
    }
    map.needsUpdate=true
  }
  return {add,update,uniforms:{rainMap:{value:map},rainOrigin:{value:origin}}}
}

export const rainSurface=`
  uniform sampler2D rainMap;
  uniform vec2 rainOrigin;
  float rainHeight(vec2 point){
    return texture2D(rainMap,(point-rainOrigin)/32.).r;
  }
  // Wind and runoff soften the rain shadow of narrow rafters. A roof or
  // awning blocks all five samples, even if there is furniture below it.
  float rainShadow(vec2 point,float height){
    vec2 a=vec2(.18,.09),b=vec2(-.09,.18);
    vec4 nearby=vec4(rainHeight(point+a),rainHeight(point-a),rainHeight(point+b),rainHeight(point-b));
    return .2*(step(height,rainHeight(point))+dot(step(vec4(height),nearby),vec4(1.)));
  }
`

function shower(scene,index){
  if(index<3) return ()=>{}
  // The first quad becomes a ripple on contact. Two smaller quads carry
  // rebound droplets, skipped on low quality and with reduced motion.
  const geometry=new T.InstancedBufferGeometry()
  const corners=[],indices=[]
  for(let part=0;part<3;part++){
    const i=part*4
    corners.push(-1,-1,part, 1,-1,part, 1,1,part, -1,1,part)
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(corners,3))
  geometry.setIndex(indices)
  const rng=random(321)
  const budget=[780,1940,2900]
  const seeds=Float32Array.from({length:4*budget[2]},rng)
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
  const cover=scene.userData.rainCover
  scene.userData.rainLight=new T.Vector4(0,0,0,0)
  const uniforms={
    ...cover.uniforms,
    time:{value:0},strength:{value:0},center:{value:new T.Vector2()},
    fire:{value:scene.userData.rainLight},quiet:{value:false}
  }
  const rain=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      ${rainSurface}
      attribute vec4 seed;
      uniform vec4 fire;
      uniform float time,strength;
      uniform vec2 center;
      uniform bool quiet;
      varying vec2 local;
      varying float alpha,ring,warmth;
      void main(){
        gl_Position=vec4(2.,2.,2.,1.);
        float speed=8.+seed.w*5.;
        float flight=9./speed;
        float period=flight+.44;
        float cycle=time/period+seed.z;
        float age=fract(cycle)*period-flight;
        float part=position.z;
        if(part>0. && (age<0. || age>.17)) return;

        // Tile the impact sites in world space. Only reseed between drops,
        // so the ring stays put when the camera moves or the wind changes.
        vec2 site=24.*fract(seed.xy+floor(cycle)*vec2(.75488,.56984));
        vec2 hit=center+mod(site-center+12.,24.)-12.;
        float range=length(hit-center);
        if(range>12.) return;
        alpha=(1.-smoothstep(8.,12.,range))*(.52+.48*strength);
        if(quiet) alpha*=.52;
        local=position.xy;
        ring=0.;
        float top=rainHeight(hit);
        vec3 world=vec3(hit.x,top+.004,hit.y);
        vec4 view;
        if(age<0.){
          float gust=1.25+.59*sin(time*.82+hit.y*.14)+.37*seed.z;
          vec3 drift=vec3(gust,-speed,.35*seed.x-.24);
          float len=.011+.009*seed.w;
          world+=drift*(age-len*(.5+.5*local.y));
          view=viewMatrix*vec4(world,1.);
          if(range<.64) return;
          vec3 v=mat3(viewMatrix)*drift;
          vec2 axis=v.xy-v.z*view.xy/min(-.1,view.z);
          vec2 side=normalize(vec2(-axis.y,axis.x)+.0001);
          view.xy+=side*local.x*(.0018+.0012*range);
          alpha*=(.15+.24*seed.w)*smoothstep(.64,2.5,range);
        }else if(part<.5 && top>.01){
          // A thin film on a lid or board throws a brief fan of spray,
          // instead of a broad horizontal ring that hangs over its edges.
          if(age>.12) return;
          float t=age/.12;
          float spread=(.023+.024*seed.w)*sqrt(t);
          world.y+=spread*(.5+.5*local.y);
          view=viewMatrix*vec4(world,1.);
          view.x+=spread*(local.x+(.48*seed.x-.16)*local.y);
          alpha*=.44*(1.-t);
          ring=-1.;
        }else if(part<.5){
          float t=age/.44;
          float radius=.014+(.055+.089*seed.w)*sqrt(t);
          world.xz+=local*radius;
          view=viewMatrix*vec4(world,1.);
          alpha*=(.063+.097*seed.x)*(1.-t)*(1.-t);
          ring=1.;
        }else{
          float t=age/.17;
          float angle=seed.z*6.28+part*2.63;
          world.xz+=vec2(cos(angle),sin(angle))*t*(.082+.082*seed.x);
          world.y+=t*(1.-t)*(.16+.17*seed.w)/part;
          view=viewMatrix*vec4(world,1.);
          view.xy+=local*vec2(.006,.011)*(1.-.5*t);
          alpha*=.49*(1.-t);
        }
        vec3 delta=world-fire.xyz;
        warmth=clamp(fire.w/(1.+dot(delta,delta)),0.,1.);
        alpha*=(1.+.45*warmth)*smoothstep(.18,.57,-view.z);
        gl_Position=projectionMatrix*view;
      }
    `,
    fragmentShader:`
      varying vec2 local;
      varying float alpha,ring,warmth;
      void main(){
        float shape;
        if(ring>.5){
          float wobble=sin(local.x*19.+local.y*5.)*cos(local.y*15.);
          float r=length(local)+.027*wobble;
          float width=clamp(fwidth(r),.044,.18);
          float wave=1.-smoothstep(.0,width,abs(r-.8));
          float echo=1.-smoothstep(.0,width,abs(r-.52));
          shape=(.64+.36*wobble)*(wave+.27*echo);
        }else if(ring<-.5){
          float rim=abs(local.x)-.43-.36*local.y;
          shape=(1.-smoothstep(.03,.34,abs(rim)))*(1.-local.y*local.y);
        }else{
          shape=(1.-local.x*local.x)*(1.-smoothstep(.0,1.,abs(local.y+.18)));
        }
        gl_FragColor=vec4(mix(vec3(.59,.72,.81),vec3(1.,.52,.19),warmth),alpha*shape);
        #include <colorspace_fragment>
      }
    `
  }))
  rain.frustumCulled=false
  rain.material.addEventListener('dispose',()=>uniforms.rainMap.value.dispose())
  scene.add(rain)
  const fog=scene.fog.density
  return ({clock,p},quality)=>{
    const weight=rainfall(index,clock)
    const quiet=!!scene.userData.reducedMotion
    scene.fog.density=fog*(1+weight*.21)
    rain.visible=weight>.01
    if(!rain.visible) return
    cover.update(p)
    geometry.instanceCount=Math.floor(budget[quality]*weight*(quiet?.48:1))
    geometry.setDrawRange(0,quality && !quiet?18:6)
    uniforms.center.value.set(p.x,-p.d)
    uniforms.time.value=clock
    uniforms.strength.value=weight
    uniforms.quiet.value=quiet
  }
}

// Folded leaves and open corollas hold up when viewed from overhead. A plant
// has one instance colour, applied to petals only. The roots stay stationary.
function wildflowers(scene,wind){
  const rng=random(9083)
  const positions=[],colors=[],normals=[],indices=[]
  function vertex(x,y,z,color,nx=0,nz=0){
    positions.push(x,y,z)
    normals.push(nx,1,nz)
    colors.push(...color)
    return positions.length/3-1
  }
  for(let k=0;k<10;k++){
    const a=k*2.4,dx=Math.cos(a),dz=Math.sin(a)
    const reach=.062+rng()*.156,tip=.046+rng()*.12
    const w=.009+rng()*.016
    const x=dx*reach*.57,z=dz*reach*.57,y=tip*.76+.033
    const i=vertex(0,-.014,0,[.018,.021,.004])
    vertex(x+w*dz,y,z-w*dx,[.078,.112,.024],dx*.3+dz,-dx+dz*.3)
    vertex(x,y+.012,z,[.28,.37,.072],dx,dz)
    vertex(x-w*dz,y,z+w*dx,[.126,.213,.046],dx*.3-dz,dx+dz*.3)
    vertex(dx*reach,tip,dz*reach,[.23,.31,.062],dx,dz)
    indices.push(i,i+1,i+2,i,i+2,i+3,i+1,i+4,i+2,i+2,i+4,i+3)
  }
  for(let k=0;k<3;k++){
    const a=k*2.4,dx=Math.cos(a),dz=Math.sin(a)
    const x=dx*(.09+k*.017),y=.34+k*.061,z=dz*(.083+k*.013)
    const stem=[.19,.25,.045]
    for(const [sx,sz] of [[.0026,0],[0,.0026]]){
      const start=vertex(-sx,-.01,-sz,stem)
      vertex(sx,-.01,sz,stem)
      vertex(x*.79-sx,y*.61,z*.79-sz,stem)
      vertex(x*.79+sx,y*.61,z*.79+sz,stem)
      vertex(x-sx,y,z-sz,stem)
      vertex(x+sx,y,z+sz,stem)
      for(let j=start;j<start+4;j+=2) indices.push(j,j+1,j+2,j+1,j+3,j+2)
    }
    for(const sign of [-1,1]){
      const base=vertex(x*.79,y*.61,z*.79,[.077,.114,.028])
      const u=x*.79+dz*.041*sign,v=z*.79-dx*.041*sign
      vertex(u-dx*.012,y*.69,v-dz*.012,[.091,.15,.031],dx,dz)
      vertex(u+dx*.012,y*.74,v+dz*.012,[.17,.215,.052],dx,dz)
      vertex(u+dz*.027*sign,y*.82,v-dx*.027*sign,[.21,.29,.056],dx,dz)
      indices.push(base,base+1,base+2,base+1,base+2,base+3)
    }
    const disk=vertex(x,y+.009,z,[1.1,.46,.012])
    const petals=k===0?6:9
    const rim=[]
    for(let j=0;j<petals;j++){
      const angle=2*Math.PI*j/petals
      const u=Math.cos(angle),v=Math.sin(angle)
      const r=.028+rng()*.008
      const lift=.007+.014*(u*dx+v*dz)+rng()*.007
      rim.push(vertex(x+.009*u,y+.003+.24*lift,z+.009*v,[.83,.22,.007]))
      const base=vertex(x+.004*u,y+.001,z+.004*v,[.74,.57,.53])
      const tint=[1.19,1.19,1.19]
      for(const side of [-1,1]){
        vertex(x+.62*u*r-.009*v*side,y+.52*lift,z+.62*v*r+.009*u*side,tint,u,v)
        vertex(x+.93*u*r-.005*v*side,y+lift,z+.93*v*r+.005*u*side,tint,u,v)
      }
      vertex(x+r*u,y+lift+.002,z+r*v,[1.36,1.33,1.29],u,v)
      indices.push(base,base+1,base+3,base+1,base+2,base+5,base+1,base+3,base+5,base+3,base+4,base+5)
    }
    for(let j=0;j<petals;j++) indices.push(disk,rim[j],rim[(j+1)%petals])
  }
  return nearPlants(scene,wind,{positions,normals,colors,indices},true)
}

// Curved blades in the camera's immediate vicinity break up the cutout
// edges, especially when looking down a steep bank or across a tuft.
function sedges(scene,wind){
  const rng=random(735)
  const positions=[],colors=[],normals=[],indices=[]
  for(let i=0;i<13;i++){
    const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a)
    const x=rng()*.28-.14,z=rng()*.28-.14
    const h=.31+rng()*.44,reach=.056+rng()*.21
    const w=.0025+rng()*.003
    const start=positions.length/3
    for(const [t,side] of [[0,-1],[0,1],[.58,-.71],[.58,.71],[1,0]]){
      positions.push(x+dx*reach*t*t+dz*w*side,h*(1.28*t-.38*t*t)-.036,z+dz*reach*t*t-dx*w*side)
      normals.push(dx+side*dz,.46+t,dz-side*dx)
      const shade=(.14+t*.98)*(side>0?.64:1.)
      colors.push(shade,shade*.99,shade*.78)
    }
    indices.push(start,start+1,start+2,start+1,start+3,start+2,start+2,start+3,start+4)
  }
  return nearPlants(scene,wind,{positions,normals,colors,indices},false)
}

function nearPlants(scene,wind,{positions,normals,colors,indices},flowering){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  if(flowering) mat.defines={FLOWERING:1}
  mat.onBeforeCompile=shader=>{
    shader.uniforms.wind=wind
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      #ifdef FLOWERING
        if(color.b<.5) vColor=color;
      #endif
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 root=instanceMatrix[3].xz;
      float sway=sin(wind+dot(root,vec2(.8,.51)));
      float dist=distance(cameraPosition.xz,root);
      float flex=position.y*position.y*length(instanceMatrix[1].xyz);
      transformed.xz+=flex*.18*sway*normalize(vec2(instanceMatrix[0].x,instanceMatrix[2].x));
      #ifdef FLOWERING
        transformed.y-=smoothstep(7.,11.,dist)*.54;
      #else
        transformed.y-=smoothstep(5.,7.,dist);
      #endif
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')
  }
  const mesh=new T.InstancedMesh(geo,mat,flowering?384:768)
  mesh.frustumCulled=false
  mesh.receiveShadow=true
  mesh.count=0
  mesh.setColorAt(0,new T.Color())
  scene.add(mesh)
  return mesh
}

// Fronds arch out of a dark rosette. Paint opposing, tapered leaflets along
// the local tangent so even the drooping outer stems have a light edge.
function bracken(ctx){
  const rand=random(8192)
  for(let i=-3;i<=3;i++){
    const reach=i*71+rand()*24-12
    const lift=372-21*i*i+rand()*46
    const bend=Math.abs(reach)*.97
    const x=249+rand()*18-9
    const shade=ctx.createLinearGradient(0,505,0,505-lift)
    shade.addColorStop(0,'#42391e')
    shade.addColorStop(.4,i%2?'#8d9d51':'#92ac67')
    shade.addColorStop(1,i%2?'#f5dd91':'#dbeea6')
    ctx.strokeStyle=shade
    ctx.lineWidth=3.6
    ctx.beginPath()
    ctx.moveTo(x,505)
    ctx.quadraticCurveTo(x+.18*reach,505-.5*lift-bend,x+reach,505-lift)
    ctx.stroke()
    for(let j=0;j<21;j++){
      const t=.19+j*.039
      const u=x+reach*t*(.36+.64*t),v=505-lift*t-2*bend*t*(1-t)
      const angle=Math.atan2(2*bend*(2*t-1)-lift,reach*(.36+1.28*t))
      const length=(24+23*Math.sin(t*3.8))*(1-.72*t*t)
      for(const side of [-1,1]){
        ctx.save()
        ctx.translate(u,v)
        ctx.rotate(angle+side*(1.24-.55*t+rand()*.12))
        ctx.fillStyle=shade
        ctx.beginPath()
        ctx.moveTo(-2,0)
        ctx.quadraticCurveTo(.48*length,-11,length,-4)
        ctx.quadraticCurveTo(.51*length,6,-2,0)
        ctx.fill()
        ctx.strokeStyle=side===1?'#fdf1a977':'#42382155'
        ctx.lineWidth=1.6
        ctx.beginPath()
        ctx.moveTo(0,0)
        ctx.lineTo(length,-4)
        ctx.stroke()
        ctx.restore()
      }
    }
  }
}

// A moving 16 m patch records footfalls at 8 samples per metre. Keep the
// old impressions in world space while the player moves across the grid.
function trampledGround(){
  const size=128
  let pressure=new Uint8Array(size*size),previous=new Uint8Array(size*size)
  const map=new T.DataTexture(pressure,size,size,T.RedFormat)
  map.magFilter=map.minFilter=T.LinearFilter
  const origin=new T.Vector2()
  const head=new T.Vector3()
  function press(x,z,radius){
    const u=(x-origin.x)*8-.5,v=(z-origin.y)*8-.5,r=radius*8
    for(let j=Math.max(0,Math.floor(v-r));j<=v+r && j<size;j++){
      for(let i=Math.max(0,Math.floor(u-r));i<=u+r && i<size;i++){
        const weight=2*(1-((i-u)**2+(j-v)**2)/(r*r))
        const k=j*size+i
        if(weight>0) pressure[k]=Math.max(pressure[k],255*Math.min(1,weight))
      }
    }
  }
  function update(p,actors,dt){
    const x=Math.round(p.x)-8,z=Math.round(-p.d)-8
    const dx=(x-origin.x)*8,dz=(z-origin.y)*8
    origin.set(x,z)
    const temp=pressure
    pressure=previous
    previous=temp
    const release=Math.exp(-dt*3.4)
    for(let j=0;j<size;j++){
      for(let i=0;i<size;i++){
        const valid=i+dx>=0 && i+dx<size && j+dz>=0 && j+dz<size
        pressure[j*size+i]=valid?previous[(j+dz)*size+i+dx]*release:0
      }
    }
    if(!p.jump) press(p.x,-p.d,.46)
    for(const {obj} of actors.values()){
      if(!obj.visible) continue
      const pos=obj.position
      if(Math.abs(pos.x-p.x)>9 || Math.abs(pos.z+p.d)>9) continue
      press(pos.x,pos.z,.48)
      if(!obj.userData.head) continue
      obj.userData.head.localToWorld(head.set(0,.13,0))
      if(head.y>.95) continue
      const steps=Math.ceil(Math.hypot(head.x-pos.x,head.z-pos.z)/.23)
      for(let i=1;i<=steps;i++){
        press(pos.x+(head.x-pos.x)*i/steps,pos.z+(head.z-pos.z)*i/steps,.63)
      }
    }
    map.image.data=pressure
    map.needsUpdate=true
  }
  function bind(material){
    const compile=material.onBeforeCompile
    material.onBeforeCompile=shader=>{
      compile(shader)
      shader.uniforms.printMap={value:map}
      shader.uniforms.printOrigin={value:origin}
      shader.vertexShader='uniform sampler2D printMap; uniform vec2 printOrigin;\n'+shader.vertexShader
        .replace('#include <project_vertex>',`
          vec2 footUV=((instanceMatrix*vec4(transformed,1.)).xz-printOrigin)/16.;
          vec2 edge=abs(footUV-.5);
          float imprint=texture2D(printMap,footUV).r*(1.-smoothstep(.41,.5,max(edge.x,edge.y)));
          transformed.y*=1.-.97*imprint;
          #include <project_vertex>
        `)
    }
  }
  return {update,bind,map}
}

// Reuse the same buffers as the player crosses the district grid.
function meadow(scene,wind,index){
  // The district simulation can run headlessly, without a rendering surface.
  if(typeof document==='undefined') return ()=>{}
  const burnt=index===3||index===6
  const flowers=burnt?null:wildflowers(scene,wind)
  const fine=burnt?null:sedges(scene,wind)
  // Each curved strip carries several clumps, with room between their roots.
  // Paint at leaf scale once, keeping the same mesh and draw call for every field.
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=1024
  const ctx=sheet.getContext('2d')
  const rng=random(982)
  function tuft(rootX,rootY,length,lean){
    const green=['#c3cb8e','#fbebb1','#889f68','#d5e5ae','#fffde2']
    for(let i=0;i<27;i++){
      const x=rootX+(rng()-.5)*38
      const fan=rng()*2-1
      const bend=fan*134+lean
      const h=length*(.36+rng()*.65)*(1-.29*fan*fan)
      const width=1.94+rng()*2.94
      const tipY=rootY-h+(39+rng()*70)*fan*fan
      const shade=ctx.createLinearGradient(0,rootY,0,tipY)
      shade.addColorStop(0,'#4c412a')
      shade.addColorStop(.48,green[Math.floor(rng()*green.length)])
      shade.addColorStop(1,rng()>.69?'#ffe8aa':'#eaefca')
      ctx.fillStyle=shade
      ctx.beginPath()
      ctx.moveTo(x-width,rootY)
      ctx.bezierCurveTo(x-width+fan*13,rootY-h*.54,x+.53*bend-width,rootY-h,x+bend,tipY)
      ctx.bezierCurveTo(x+.53*bend+width,rootY-h,x+width+fan*13,rootY-h*.54,x+width,rootY)
      ctx.fill()
      if(width>2.1){
        ctx.strokeStyle='#fffac387'
        ctx.lineWidth=.83
        ctx.beginPath()
        ctx.moveTo(x,rootY-h*.09)
        ctx.bezierCurveTo(x+fan*13,rootY-h*.54,x+.53*bend,rootY-h,x+bend,tipY)
        ctx.stroke()
      }
    }
  }
  function seedHead(x,y,h,lean){
    ctx.strokeStyle='#e9dab0'
    ctx.lineWidth=2.6
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.quadraticCurveTo(x+lean*.15,y-h*.61,x+lean,y-h)
    ctx.stroke()
    for(let i=0;i<18;i++){
      const t=i/18
      const spread=(1-t)*5*(i%2?1:-1)
      ctx.fillStyle=i%3?'#faebbb':'#ceb375'
      ctx.beginPath()
      ctx.ellipse(x+lean*(.77+.23*t)+spread,y-h+(1-t)*57,1.6,6+rng()*6,lean*.004+spread*.075,0,Math.PI*2)
      ctx.fill()
    }
  }
  function herb(x,y){
    for(let i=0;i<6;i++){
      const dx=45*(i-2.5),h=126+rng()*137
      ctx.strokeStyle='#acb077'
      ctx.lineWidth=3
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(x+dx,y-h)
      ctx.stroke()
      for(let k=1;k<8;k++){
        const u=x+dx*k/8,v=y-h*k/8
        const w=(k%2?1:-1)*(58-k*3),rise=16+rng()*32
        ctx.fillStyle=k%3?'#9fae76':'#e0e9b2'
        ctx.beginPath()
        ctx.moveTo(u,v)
        ctx.quadraticCurveTo(u+w,v-rise*.15,u+w,v-rise)
        ctx.quadraticCurveTo(u+w*.21,v-rise,u,v)
        ctx.fill()
        ctx.strokeStyle='#eff8b58a'
        ctx.lineWidth=1.2
        ctx.beginPath()
        ctx.moveTo(u,v)
        ctx.lineTo(u+w,v-rise)
        ctx.stroke()
      }
    }
  }
  for(let i=0;i<4;i++){
    ctx.save()
    ctx.translate(i%2*512,Math.floor(i/2)*512)
    if(i===3&&!burnt){
      bracken(ctx)
      ctx.restore()
      continue
    }
    tuft(164,504,202+rng()*122,-14)
    if(!burnt && i===1) herb(302,502)
    else tuft(342,505,192+rng()*180,12)
    tuft(245,506,280+rng()*104,21)
    tuft(283,506,128+rng()*71,17)
    if((i===2||i===0) && !burnt){
      for(let j=0;j<3;j++) seedHead(123+j*92,501,309+rng()*155,rng()*112-56)
    }
    ctx.restore()
  }
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=2
  const blades=new T.BufferGeometry()
  const positions=[],uv=[],normals=[],indices=[]
  for(let k=0;k<4;k++){
    const a=k*2.4,dx=Math.cos(a),dz=Math.sin(a)
    const size=.71+.28*rng(),height=.87+rng()*.21
    const offset=[.04,.16,-.11,.25][k]
    const start=positions.length/3
    for(let t=0;t<=1;t++) for(let col=0;col<=2;col++){
      const radius=offset+t*.087-(col===1?0:.147)
      const across=(col-1)*size*.5
      positions.push(dx*radius-dz*across,t*height-.082,dz*radius+dx*across)
      normals.push(dx*.52-dz*across,1,dz*.52+dx*across)
      uv.push(((k%2)+.012+.488*col)*.5,(1-Math.floor(k/2)+.012+.976*t)*.5)
      if(t===0 && col<2){
        const j=start+col
        indices.push(j,j+1,j+3,j+1,j+4,j+3)
      }
    }
  }
  blades.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  blades.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  blades.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  blades.setIndex(indices)
  const radius={value:24}
  const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.21})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.wind=wind
    shader.uniforms.radius=radius
    shader.uniforms.dayLeft=daylight
    shader.vertexShader='uniform float wind,radius;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 world=(instanceMatrix*vec4(position,1.)).xyz;
      float gust=sin(wind+world.x*.8+world.z*.51);
      float pulse=.71+.29*sin(.49*wind+.27*world.x-.18*world.z);
      float flutter=sin(wind*2.35+world.z*4.6+world.x*3.1);
      float bend=position.y*position.y*length(instanceMatrix[1].xyz);
      vec2 motion=vec2(gust*.18+flutter*.039,.057*gust+flutter*.041)*pulse;
      // Transform wind into each randomly rotated clump's local frame.
      transformed.xz+=bend*(motion*mat2(instanceMatrix[0].xz,instanceMatrix[2].xz))/length(instanceMatrix[0].xz);
      float seed=fract(dot(instanceMatrix[3].xz,vec2(.731,.293)));
      if(seed<.53) vMapUv.x=1.-vMapUv.x;
      if(seed<.31) vMapUv.y=fract(vMapUv.y+.5);
      if(seed>.71) vMapUv.y=fract(vMapUv.y*2.)*.5+.5;
      transformed.y*=.78+.36*fract(seed*6.4+floor(uv.y*2.)*.37);
      float range=distance(cameraPosition.xz,instanceMatrix[3].xz);
      float reach=length(instanceMatrix[1].xyz)<.25*length(instanceMatrix[0].xyz)?11.:radius;
      transformed.y-=1.22*smoothstep(reach-5.,reach,range);
      #if defined(USE_COLOR) || defined(USE_INSTANCING_COLOR)
        vColor.rgb*=.22+1.41*position.y;
      #endif
    `)
    shader.fragmentShader='uniform float dayLeft;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        // Recover leaf colour lost to clear texels in the smaller mip levels.
        diffuseColor.rgb/=max(.47,diffuseColor.a);
      `)
      .replace('#include <opaque_fragment>',`
        float backlit=pow(max(0.,dot(normalize(-vViewPosition),directionalLights[0].direction)),4.);
        outgoingLight+=diffuseColor.rgb*mix(vec3(.5,.62,.8),vec3(1.18,1.,.67),dayLeft)*(.12+.76*backlit)*dayLeft;
        #include <opaque_fragment>
      `)
  }
  const grass=new T.InstancedMesh(blades,mat,6200)
  const prints=trampledGround()
  prints.bind(mat)
  if(flowers) prints.bind(flowers.material)
  if(fine) prints.bind(fine.material)
  mat.addEventListener('dispose',()=>prints.map.dispose())
  grass.userData.localTexture=true
  grass.receiveShadow=true
  grass.frustumCulled=false
  scene.add(grass)
  // The ground between the roots receives less skylight.
  const shade=new T.MeshBasicMaterial({color:0x231908,transparent:true,opacity:.37,depthWrite:false})
  shade.onBeforeCompile=shader=>{
    shader.uniforms.radius=radius
    shader.vertexShader='varying vec2 patchUV;\nuniform float radius;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        patchUV=uv*2.-1.;
        float reach=length(instanceMatrix[1].xyz)<.25*length(instanceMatrix[0].xyz)?11.:radius;
        float range=distance(cameraPosition.xz,instanceMatrix[3].xz);
        transformed.xz*=1.-smoothstep(reach-5.,reach,range);
      `)
    shader.fragmentShader='varying vec2 patchUV;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        diffuseColor.a*=1.-smoothstep(.03,1.,dot(patchUV,patchUV));
        #include <opaque_fragment>
      `)
  }
  const contact=new T.InstancedMesh(new T.PlaneGeometry(1.25,1.25).rotateX(-Math.PI/2),shade,0)
  contact.instanceMatrix=grass.instanceMatrix
  contact.frustumCulled=false
  scene.add(contact)
  const transform=new T.Object3D()
  const tint=new T.Color()
  const forest=index===4||index===5
  // Irregular banks of low sedges occupy the gap between the tall meadow
  // and the ruts. Seed each eight-metre section independently of the player
  // and the main meadow, including when crossing a cell at a sprint.
  function verge(field,i,j,seed,quality,cellX,cellD){
    const tile=districtAt(field,{x:i*8+4,d:j*8+4})
    if(!tile) return
    const alongLane=Math.abs(i*8+4-tile.x)===4
    const acrossLane=tile.kind!=='story'&&Math.abs(j*8+4-tile.d)===4
    if(!alongLane&&!acrossLane) return
    const rand=random(seed^0x7ab8e5)
    const count=[12,34,48][quality]
    const side=Math.sign(alongLane?i*8+4-tile.x:j*8+4-tile.d)
    for(let k=0;k<count;k++){
      const t=((alongLane?j:i)+rand())*8
      // Follow the smooth bend used by the ground shader, leaving the
      // smaller washouts free to expose the roots.
      const bend=(.34*Math.sin(t*.205)+.18*Math.sin(t*.431))*(index>=4?1:.37)
      const patch=Math.sin(1.48*t+side*3.82)+.74*Math.sin(t*3.82-side)
      const center=forest&&k%11===0
      const edge=center?rand()*.18:1.84+rand()*1.67-patch*.23
      const offset=bend+side*edge
      const x=alongLane?tile.x+offset:t
      const d=alongLane?t:tile.d+offset
      if(patch<(center?.51:-1.07)||Math.abs(x-riverX)<4.4) continue
      if(Math.abs(x)<5&&Math.abs(d)<4&&!forest) continue
      if(acrossLane&&alongLane&&Math.abs(d-tile.d)<2) continue
      if(!field.open(x,d,.13)) continue
      const size=.48+.46*rand()+patch*.094
      const width=size*(center?.48:burnt?.66:1)
      const height=burnt?.136:center?.15:.21+.23*(edge-1.48)
      transform.position.set(x,-.014,-d)
      transform.rotation.y=rand()*6.28
      transform.scale.set(width,height*size,width)
      transform.updateMatrix()
      const dry=rand()+patch*.29>(index===4?.4:.9)
      const green=index===4?0x94915a:0x72895a
      tint.setHex(burnt?0x695648:dry?0xb69c65:green)
      tint.multiplyScalar(.59+.42*rand())
      const dist=(x-cellX*8-4)**2+(d-cellD*8-4)**2
      const reach=height*size<.25*width?11:radius.value
      if(dist>(reach+6)**2) continue
      if(grass.count>=grass.instanceMatrix.count) return
      grass.setMatrixAt(grass.count,transform.matrix)
      grass.setColorAt(grass.count++,tint)
    }
  }
  let lastX,lastD,lastQuality
  return (field,p,quality,actors,dt)=>{
    prints.update(p,actors,dt)
    const cellX=Math.floor(p.x/8),cellD=Math.floor(p.d/8)
    if(lastX===cellX&&lastD===cellD&&lastQuality===quality) return
    // Only the antialiased renderer has multisample coverage for leaf edges.
    if(mat.alphaToCoverage!==(quality>0)){
      mat.alphaToCoverage=quality>0
      mat.needsUpdate=true
    }
    lastX=cellX
    lastD=cellD
    lastQuality=quality
    grass.count=0
    if(flowers) flowers.count=0
    if(fine) fine.count=0
    const span=[2,3,4][quality]
    radius.value=span*8
    for(let i=cellX-span;i<=cellX+span;i++) for(let j=cellD-span;j<=cellD+span;j++){
      const seed=Math.imul(73856093,i)^Math.imul(19349663,j)
      const rng=random(seed)
      const detail=random(seed^386194)
      const count=[40,53,64][quality]
      for(let k=0;k<count;k++){
        const x=(i+rng())*8,d=(j+rng())*8
        const tile=districtAt(field,{x,d})
        if(!tile || Math.abs(x-riverX)<4.4 || !field.open(x,d,.12)) continue
        const u=Math.abs(x-tile.x),v=Math.abs(d-tile.d)
        const road=tile.kind==='story'?u:Math.min(u,v)
        if(road<2.9 || (u<4.8 && d<5 && d>-4 && Math.abs(x)<5)) continue
        const crop=tile.kind==='farm'&&u>6&&u<26&&v>6&&v<25.5
        const height=burnt?.15:crop?1.1:tile.kind==='grove'?.95:road<5?.49:.71
        const size=.55+rng()
        transform.position.set(x,crop?.17:0,-d)
        transform.rotation.y=rng()*6.28
        const spread=size*(burnt||crop?1.09:1.24)
        transform.scale.set(spread,height*size,spread)
        transform.updateMatrix()
        const strip=Math.cos(x*.8+d*.23)+Math.sin(x*.32-d*.79)
        const green=index===4?0xa49b5f:index===5?0x6d8a57:0x779850
        const straw=index===4?0xc69859:0xba9f5c
        tint.setHex(burnt?0x806c56:crop?0xe5bb64:rng()+strip*.31>.32?green:straw)
        tint.multiplyScalar(.66+rng()*.65)
        // Include a half-cell diagonal so plants finish fading before the
        // grid moves. Consume the usual cell RNG even for culled clumps.
        const dist=(x-cellX*8-4)**2+(d-cellD*8-4)**2
        const chance=detail()
        const scale=.78+detail()*.53
        if(dist>(radius.value+6)**2) continue
        grass.setMatrixAt(grass.count,transform.matrix)
        grass.setColorAt(grass.count++,tint)
        if(!flowers||dist>17**2) continue
        if(quality&&dist<13**2 && fine.count<768){
          fine.setMatrixAt(fine.count,transform.matrix)
          fine.setColorAt(fine.count++,tint)
        }
        if(crop) continue
        if(quality && strip>-.96){
          // A shorter, wider fringe grows where several tufts overlap.
          const skirt=size*(.89+.37*chance)
          transform.position.set(x+Math.sin(x+d)*.34,0,-d+.31*Math.cos(x-2*d))
          transform.scale.set(skirt,.246*skirt,skirt)
          transform.updateMatrix()
          grass.setMatrixAt(grass.count,transform.matrix)
          grass.setColorAt(grass.count++,tint.multiplyScalar(.84))
        }
        if(flowers.count>=384) continue
        if(chance>(road<5?.57:.22)*(quality?1:.29)||strip<-.85) continue
        const patch=Math.sin(x*.45+d*.17)+Math.cos(x*.22-d*.61)
        const hue=patch>.58?0xffc435:patch<-.34?0xb59be5:0xfff6d4
        transform.position.set(x,0,-d)
        transform.scale.set(scale,scale,scale)
        transform.updateMatrix()
        flowers.setMatrixAt(flowers.count,transform.matrix)
        flowers.setColorAt(flowers.count++,tint.setHex(hue))
      }
    }
    // Share the remaining meadow instances and their contact shadows.
    for(let i=cellX-span;i<=cellX+span;i++) for(let j=cellD-span;j<=cellD+span;j++){
      const seed=Math.imul(73856093,i)^Math.imul(19349663,j)
      verge(field,i,j,seed,quality,cellX,cellD)
    }
    contact.count=quality===0?0:grass.count
    grass.instanceMatrix.needsUpdate=true
    if(grass.instanceColor) grass.instanceColor.needsUpdate=true
    if(flowers){
      flowers.instanceMatrix.needsUpdate=true
      flowers.instanceColor.needsUpdate=true
      fine.instanceMatrix.needsUpdate=true
      fine.instanceColor.needsUpdate=true
    }
  }
}

import {animalMotion} from './animalMotion.js'
import {animalRig} from './animalRig.js'

export function countrysideLife(scene,index,wind,textures={grain:null,glow:null}){
  const grow=meadow(scene,wind,index)
  const weather=shower(scene,index)
  const pieces=new T.InstancedMesh(new T.IcosahedronGeometry(.5,1),new T.MeshLambertMaterial(),27)
  pieces.frustumCulled=false
  pieces.castShadow=pieces.receiveShadow=true
  scene.add(pieces)
  const shade=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:textures.glow,color:0x170f08,transparent:true,depthWrite:false,opacity:.79}),64)
  shade.frustumCulled=false
  scene.add(shade)
  const rigs=animalRig(scene,shade)
  const updateAnimals=animalMotion(index,rigs)
  const pose=new T.Object3D(),tint=new T.Color(),frame=new T.Matrix4()
  function part(color,x,y,z,w,h,l,pitch=0,roll=0){
    pose.position.set(x,y,z)
    pose.rotation.set(pitch,0,roll)
    pose.scale.set(w,h,l)
    pose.updateMatrix()
    pieces.setMatrixAt(pieces.count,pose.matrix.premultiply(frame))
    pieces.setColorAt(pieces.count++,tint.setHex(color))
  }
  const sin=Math.sin
  return (game,t,dt,quality,warm,actors)=>{
    const {p,field}=game
    weather(game,quality)
    grow(field,p,quality,actors,dt)
    pieces.count=0
    shade.count=0
    const tile=districtAt(field,p)
    updateAnimals(game,t,dt,quality,tile)
    if(warm && (index===4 || index===5)){
      // The first distant flock comes into range during the final sprint.
      // Warm its shared coat and shadow programs below the map.
      rigs.draw({dog:false,pattern:0,size:1,x:0,y:-100,d:0,heading:0,phase:0,stride:0,pace:0},t,false,30)
    }
    if(!tile) return
    for(let k=0;k<9;k++){
      const x=((t*5.1+k*1.75)%108)-54
      const y=12+sin(t*.54+k)+k*.27
      frame.makeRotationY(Math.PI/2).setPosition(p.x+x,y,-p.d-25+sin(k*5)*7)
      part(0x323332,0,0,0,.12,.11,.38)
      const flap=.24+.79*sin(t*6.1+k*.46)
      for(const s of [-1,1]) part(0x3a3836,s*.23,flap*.17,0,.55,.052,.18,0,s*flap)
    }
    pieces.instanceMatrix.needsUpdate=true
    shade.instanceMatrix.needsUpdate=true
    pieces.instanceColor.needsUpdate=true
  }
}
