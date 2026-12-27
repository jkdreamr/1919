import * as T from 'three'
import {random} from './field.js'
import {districtAt,riverX,spacing} from './districts.js'
import {roadLayout} from './ground.js'
import {leafLight} from './surfaces.js'

// Real blades around the player's feet. Cards take over where a blade is
// thinner than a pixel. Positions are found once per four-metre square and
// kept; whether anything grows there is read from the ground's own layout.
const cell=4
export function turf(scene,index,wind,textures){
  // The burnt street and the passes have ground covers of their own.
  if(index===2||index===3||index===5||!textures.weathering) return ()=>{}
  const winter=index===4,dead=index===6
  const rng=random(4417)
  const position=[],normal=[],along=[],faces=[]
  for(let blade=0;blade<11;blade++){
    const a=rng()*6.283,far=rng()**.6*.13,x=Math.cos(a)*far,z=Math.sin(a)*far
    const lean=a+(rng()-.5)*2.4,dx=Math.cos(lean),dz=Math.sin(lean)
    const height=.45+.55*rng(),fall=height*(.18+.62*rng()),width=.0017+.0016*rng()
    const turn=rng()*3.14,wx=Math.cos(turn)*width,wz=Math.sin(turn)*width,tone=rng()
    const first=position.length/3
    for(let i=0;i<=3;i++){
      const t=i/3,out=fall*t*t,y=height*(t-.24*t*t*fall/height),w=1-t**2.4
      for(const side of i<3?[-1,1]:[0]){
        position.push(x+dx*out+wx*w*side,y,z+dz*out+wz*w*side)
        // Lit mostly as a mat, with enough of the blade's own turn to glitter.
        normal.push(dx*.35+wz/width*side*.3,1,dz*.35-wx/width*side*.3)
        along.push(t,tone)
      }
      if(i<2) faces.push(...[0,1,2,1,3,2].map(k=>first+i*2+k))
    }
    faces.push(first+4,first+5,first+6)
  }
  const clump=new T.BufferGeometry()
  clump.setAttribute('position',new T.Float32BufferAttribute(position,3))
  clump.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  clump.setAttribute('along',new T.Float32BufferAttribute(along,2))
  clump.setIndex(faces)
  const reach={value:10},wetness={value:0},spring=scene.userData.spring??{value:1}
  const material=new T.MeshLambertMaterial({side:T.DoubleSide})
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{wind,reach,wetness,spring,weathering:{value:textures.weathering}})
    shader.vertexShader=`
      attribute vec2 along;
      uniform float wind,reach;
      uniform sampler2D weathering;
      varying vec3 blade;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 metres=vec2(instanceMatrix[3].x,-instanceMatrix[3].z);
      ${roadLayout(index,spacing)}
      float seed=fract(dot(metres,vec2(.731,.293))*7.);
      // Sparse and short where feet still reach, thick at the back of the verge.
      float grown=smoothstep(.12,.7,turf*(1.-.75*worn)+.25*(seed-.5));
      grown*=1.-smoothstep(reach*.62,reach,distance(cameraPosition.xz,instanceMatrix[3].xz)+seed*1.5);
      float tall=mix(.045,.17,smoothstep(1.4,3.4,brokenEdge)*(.45+.75*patchy.g))*(.75+.6*seed);
      transformed*=vec3(.75+.5*seed,tall,.75+.5*seed)*vec3(step(.02,grown),grown,step(.02,grown));
      float gust=sin(wind+metres.x*.8-metres.y*.51),flutter=sin(wind*2.35-metres.y*4.6+metres.x*3.1+along.y*5.);
      transformed.xz+=along.x*along.x*tall*vec2(gust*.3+flutter*.12,flutter*.16);
      blade=vec3(along.x,along.y,patchy.g+.5*grit.r);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_lambert_pars_fragment>',`
      #include <lights_lambert_pars_fragment>
      uniform float wetness,spring;
      varying vec3 blade;
      ${leafLight}
    `).replace('#include <map_fragment>',`
      float straw=smoothstep(.62,.36,blade.z+.55*(blade.y-.5));
      ${dead?'straw=1.;':winter?'straw=max(straw,1.-spring);':''}
      vec3 green=mix(vec3(.085,.115,.026),vec3(.17,.2,.055),blade.y);
      vec3 dry=mix(vec3(.2,.145,.075),vec3(.36,.285,.165),blade.y);
      diffuseColor.rgb=mix(green,dry,straw*.9)*mix(.28,1.15,smoothstep(0.,.75,blade.x))${dead?'*vec3(.42,.4,.4)':''};
      thin=.75-.4*straw;
    `).replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')
  }
  const capacity=6500
  const mesh=new T.InstancedMesh(clump,material,capacity)
  mesh.count=0
  mesh.frustumCulled=false
  mesh.receiveShadow=true
  scene.add(mesh)
  const squares=new Map(),pose=new T.Object3D()
  function survey(field,i,j){
    const rand=random(Math.imul(83492791,i)^Math.imul(50331653,j)),found=[]
    for(let k=0;k<210;k++){
      const x=(i+rand())*cell,d=(j+rand())*cell,yaw=rand()*6.283
      const tile=districtAt(field,{x,d})
      if(!tile||Math.abs(x-riverX)<4||(Math.abs(x)<4.4&&Math.abs(d)<3.9)||!field.open(x,d,.04)) continue
      pose.position.set(x,-.018,-d)
      pose.rotation.y=yaw
      pose.updateMatrix()
      found.push(...pose.matrix.elements)
    }
    return new Float32Array(found)
  }
  let atX,atD,atQuality,field,waiting=true
  return (now,p,quality)=>{
    mesh.visible=quality>0
    if(!mesh.visible) return
    const x=Math.floor(p.x/2),d=Math.floor(p.d/2)
    if(now!==field) squares.clear(),waiting=true
    if(!waiting&&x===atX&&d===atD&&quality===atQuality) return
    atX=x;atD=d;atQuality=quality;field=now
    reach.value=[0,8.5,12][quality]
    const span=Math.ceil(reach.value/cell)+1,near=[]
    for(let i=-span;i<=span;i++) for(let j=-span;j<=span;j++){
      const u=Math.floor(p.x/cell)+i,v=Math.floor(p.d/cell)+j
      const away=Math.hypot((u+.5)*cell-p.x,(v+.5)*cell-p.d)
      if(away<reach.value+cell) near.push([away,u,v])
    }
    near.sort((a,b)=>a[0]-b[0])
    // A few squares a frame, nearest first, so that a sprint never stalls.
    let budget=squares.size?3:near.length,count=0
    waiting=false
    for(const [,u,v] of near){
      const name=u+','+v
      let plot=squares.get(name)
      if(!plot){
        if(!budget){waiting=true;continue}
        budget--
        squares.set(name,plot=survey(field,u,v))
      }
      const room=Math.min(plot.length/16,capacity-count)
      mesh.instanceMatrix.array.set(room*16<plot.length?plot.subarray(0,room*16):plot,count*16)
      count+=room
    }
    if(squares.size>240) squares.clear()
    mesh.count=count
    mesh.instanceMatrix.needsUpdate=true
  }
}
