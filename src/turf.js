import * as T from 'three'
import {random} from './field.js'
import {districtAt,riverX,spacing} from './districts.js'
import {roadLayout} from './ground.js'
import {leafLight,opens} from './surfaces.js'

// Real blades and loose litter around the player's feet. Cards and the painted
// ground take over where a blade is thinner than a pixel. Positions are found
// once per four-metre square and kept; what lies or grows there is read from
// the ground's own layout.
export function turf(scene,index,wind,textures){
  // The prison has a stone floor and the passes a ground cover of their own.
  if(index===2||index===5||!textures.weathering) return ()=>{}
  // Nothing green has come up through the ash of the burnt village.
  const covers=[...(index===3?[]:[blades(scene,index,wind,textures)]),litter(scene,index,textures)]
  return (...at)=>{for(const cover of covers) cover(...at)}
}

function blades(scene,index,wind,textures){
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
    opens(shader)
    Object.assign(shader.uniforms,{wind,reach,wetness,spring,weathering:{value:textures.weathering}})
    shader.vertexShader=`
      attribute vec2 along;
      uniform float wind,reach,spring;
      uniform sampler2D weathering;
      varying vec3 blade;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 metres=vec2(instanceMatrix[3].x,-instanceMatrix[3].z);
      ${roadLayout(index,spacing)}
      float seed=fract(dot(metres,vec2(.731,.293))*7.);
      // Sparse and short where feet still reach, thick at the back of the verge.
      float grown=smoothstep(.12,.7,turf*(1.-.75*worn)+.25*(seed-.5));
      ${winter?'// Under snow, all but a few of the longest.\n      grown*=max(spring,step(.94,seed)*.8);':''}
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
  return patches(scene,clump,material,reach,{each:210,capacity:6500,reaches:[0,6.5,12],sunk:.018,thin:[0,30]})
}

// Pebbles, snapped twigs, chaff and curled leaves. Each instance carries one of
// everything and the shader keeps what belongs at that spot.
function litter(scene,index,textures){
  const position=[],normal=[],kind=[],faces=[],rng=random(2213)
  const point=(p,n,k,tone)=>{position.push(...p);normal.push(...n);kind.push(k,tone);return position.length/3-1}
  const winter=index===4,burnt=index===3||index===6
  // Five stones, from a thumbnail to half a fist, sunk to their waists.
  for(let s=0;s<5;s++){
    const x=(rng()-.5)*.62,z=(rng()-.5)*.62,size=.007+.02*rng()**2.2,tone=rng(),sides=6
    const rings=[[1,-.35],[.98,.2],[.6,.62]].map(([wide,high])=>Array.from({length:sides},(_,i)=>{
      const angle=i/sides*6.283+tone*5,r=size*wide*(.8+.4*rng())
      return point([x+Math.cos(angle)*r*1.25,size*high*.8,z+Math.sin(angle)*r],[Math.cos(angle)*wide,high+.25,Math.sin(angle)*wide],0,tone)
    }))
    const top=point([x,size*.62,z],[0,1,0],0,tone)
    for(let i=0;i<sides;i++){
      const j=(i+1)%sides
      for(let r=0;r<2;r++) faces.push(rings[r][i],rings[r+1][i],rings[r][j],rings[r][j],rings[r+1][i],rings[r+1][j])
      faces.push(rings[2][i],top,rings[2][j])
    }
  }
  // Two twigs with a knee and a side shoot, three-sided.
  const stick=(from,to,thick,tone,k)=>{
    const axis=to.clone().sub(from).normalize(),side=new T.Vector3(-axis.z,0,axis.x).normalize(),up=side.clone().cross(axis)
    const rim=[from,to].map((c,e)=>[0,1,2].map(i=>{
      const a=i*2.094+.5,n=side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up,Math.sin(a))
      return point(c.clone().addScaledVector(n,thick*(e?.72:1)).toArray(),n.toArray(),k,tone)
    }))
    for(let i=0;i<3;i++){const j=(i+1)%3;faces.push(rim[0][i],rim[0][j],rim[1][i],rim[0][j],rim[1][j],rim[1][i])}
  }
  for(let s=0;s<2;s++){
    const from=new T.Vector3((rng()-.5)*.5,.004,(rng()-.5)*.5),a=rng()*6.283,length=.05+.1*rng(),tone=rng()
    const knee=from.clone().add(new T.Vector3(Math.cos(a)*length,.004+.01*rng(),Math.sin(a)*length))
    const b=a+(rng()-.5)*1.3,end=knee.clone().add(new T.Vector3(Math.cos(b)*length*.7,-.004,Math.sin(b)*length*.7))
    stick(from,knee,.0026+.002*rng(),tone,1);stick(knee,end,.002,tone,1)
    stick(knee,knee.clone().add(new T.Vector3(Math.cos(b+.9)*.03,.012,Math.sin(b+.9)*.03)),.0014,tone,1)
  }
  // Nine stalks of chopped straw and three dry leaves cupped by the frost.
  for(let s=0;s<9;s++){
    const x=(rng()-.5)*.7,z=(rng()-.5)*.7,a=rng()*3.14,l=.015+.05*rng(),w=.0013,u=Math.cos(a),v=Math.sin(a),y=.003+.007*rng(),tone=rng()
    const q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>point([x+u*l*i-v*w*j,y*(i>0?1:.3),z+v*l*i+u*w*j],[-v*j*.6,1,u*j*.6],2,tone))
    faces.push(q[0],q[2],q[1],q[0],q[3],q[2])
  }
  for(let s=0;s<3;s++){
    const x=(rng()-.5)*.7,z=(rng()-.5)*.7,a=rng()*6.283,l=.019+.012*rng(),u=Math.cos(a),v=Math.sin(a),tone=rng()
    const at=(i,j,y)=>point([x+u*l*i-v*l*j,y*l,z+v*l*i+u*l*j],[-u*i*.5+v*j*.8,1,-v*i*.5-u*j*.8],3,tone)
    const spine=[at(-1,0,.35),at(-.2,0,.06),at(.6,0,.12),at(1.15,0,.5)],left=[at(-.3,.55,.42),at(.45,.42,.4)],right=[at(-.3,-.55,.5),at(.45,-.42,.36)]
    for(const [A,B,C] of [[spine[0],left[0],spine[1]],[spine[1],left[0],left[1]],[spine[1],left[1],spine[2]],[spine[2],left[1],spine[3]]]) faces.push(A,B,C)
    for(const [A,B,C] of [[spine[0],spine[1],right[0]],[spine[1],right[1],right[0]],[spine[1],spine[2],right[1]],[spine[2],spine[3],right[1]]]) faces.push(A,B,C)
  }
  const scrap=new T.BufferGeometry()
  scrap.setAttribute('position',new T.Float32BufferAttribute(position,3))
  scrap.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  scrap.setAttribute('kind',new T.Float32BufferAttribute(kind,2))
  scrap.setIndex(faces)
  const reach={value:8},wetness={value:0}
  const material=new T.MeshLambertMaterial({side:T.DoubleSide})
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{reach,wetness,weathering:{value:textures.weathering}})
    shader.vertexShader=`
      attribute vec2 kind;
      uniform float reach;
      uniform sampler2D weathering;
      varying vec3 scrap;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 metres=vec2(instanceMatrix[3].x,-instanceMatrix[3].z);
      ${roadLayout(index,spacing)}
      float seed=fract(dot(metres,vec2(.731,.293))*7.+kind.y*3.7);
      float bank=smoothstep(.9,1.9,brokenEdge)*(1.-smoothstep(3.,7.,brokenEdge)*.6);
      // Wheels throw stones to the sides. Wind leaves the light things there too.
      float room=kind.x<.5?.35+.75*(1.-verge)-.5*rut+.4*berm:
        kind.x<1.5?.12+.6*bank:kind.x<2.5?.22+.6*bank*patchy.g+.3*crown:.1+.75*bank*patchy.r;
      ${winter?'room*=kind.x<.5?.7-.6*turf:.35;':''}
      ${burnt?'room*=kind.x>1.5?.25:1.35;':''}
      float kept=step(seed,room)*(1.-smoothstep(reach*.7,reach,distance(cameraPosition.xz,instanceMatrix[3].xz)+kind.y));
      transformed*=kept;
      scrap=vec3(kind,seed);
    `)
    shader.fragmentShader='uniform float wetness;varying vec3 scrap;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 stone=mix(vec3(.13,.115,.095),vec3(.31,.27,.22),scrap.y)*mix(vec3(1.),vec3(1.12,.95,.78),step(.6,fract(scrap.y*7.)));
      vec3 twig=mix(vec3(.075,.052,.036),vec3(.21,.16,.115),scrap.y);
      vec3 chaff=mix(vec3(.3,.22,.12),vec3(.55,.45,.28),scrap.y);
      vec3 leaf=mix(vec3(.12,.065,.03),vec3(.3,.18,.085),scrap.y);
      diffuseColor.rgb=scrap.x<.5?stone:scrap.x<1.5?twig:scrap.x<2.5?chaff:leaf;
      ${burnt?'diffuseColor.rgb=mix(diffuseColor.rgb,scrap.y>.72?vec3(.12,.115,.105):vec3(.035,.032,.03),.78);':''}
      diffuseColor.rgb*=1.-.4*wetness;
    `)
  }
  return patches(scene,scrap,material,reach,{each:26,capacity:900,reaches:[0,5.5,9],sunk:0,thin:[90,138]})
}

export const cell=4
export function* roots(field,i,j,each){
  const rand=random(Math.imul(83492791,i)^Math.imul(50331653,j))
  for(let k=0;k<each;k++){
    const x=(i+rand())*cell,d=(j+rand())*cell,yaw=rand()*6.283
    const tile=districtAt(field,{x,d})
    if(!tile||Math.abs(x-riverX)<4.35||(Math.abs(x)<4.4&&Math.abs(d)<3.9)||!field.open(x,d,.04)) continue
    yield [x,d,yaw]
  }
}
function patches(scene,geometry,material,reach,{each,capacity,reaches,sunk,thin}){
  const mesh=new T.InstancedMesh(geometry,material,capacity)
  mesh.count=0
  mesh.frustumCulled=false
  mesh.receiveShadow=true
  scene.add(mesh)
  const squares=new Map(),pose=new T.Object3D()
  function survey(field,i,j){
    const found=[]
    for(const [x,d,yaw] of roots(field,i,j,each)){
      pose.position.set(x,-sunk,-d)
      pose.rotation.y=yaw
      pose.updateMatrix()
      found.push(...pose.matrix.elements)
    }
    return new Float32Array(found)
  }
  let atX,atD,atQuality,field,cleared,waiting=true
  return (now,p,quality)=>{
    mesh.visible=quality>0
    if(!mesh.visible) return
    const x=Math.floor(p.x/2),d=Math.floor(p.d/2)
    if(now!==field||now.clearings?.version!==cleared) squares.clear(),waiting=true
    if(!waiting&&x===atX&&d===atD&&quality===atQuality) return
    atX=x;atD=d;atQuality=quality;field=now;cleared=now.clearings?.version
    reach.value=reaches[quality]
    // Part of a clump is enough where every triangle counts.
    if(quality>1) geometry.setDrawRange(0,Infinity)
    else geometry.setDrawRange(...thin.map(k=>k*3))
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
