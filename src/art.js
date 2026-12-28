import * as T from 'three'
import {Clearings,mow} from './clearings.js'
import {almanac} from './almanac.js'
import {reedClump,reedMaterial} from './reeds.js'
import {rickStraw,thatchEdges,tileRows} from './roofs.js'
import {groundMaterial} from './ground.js'
import {iceFloe,iceMaterial} from './iceFloe.js'
import {opens,barkMaterial,chamfered,clayMaterial,stoneMaterial,poleMaterial,thatchMaterial,tileMaterial,timberMaterial,foliageMaterial,pebbleMaterial,onggiMaterial,basketMaterial} from './surfaces.js'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {coverGranite} from './coverGranite.js'
import {random} from './field.js'
import {paintSlate,strokes} from './lesson.js'
import {passCliffs,rainfall,rainCover} from './nature.js'
import {riverX,spacing} from './districts.js'
import {fringe,lay} from './stream.js'
import {prisonFloor,prisonFinishes} from './prison.js'
import {campFinishes} from './camp.js'
import {ashfall} from './ashfall.js'
import {shaftCards,sharedFloorLight} from './moonlight.js'
import {light} from './shading.js'
import {daylight} from './tone.js'

export const looks=[
  // zenith, horizon, mist, ground, sun, sky light, sun strength, density
  ['#588199','#ffebbd',0xe6caae,0xc5aa84,0xffd9a5,0xc0dbfa,5,.014],
  ['#667989','#f3ddbf',0xcbbfb4,0xa99071,0xffdaaf,0xd4e1f2,3.9,.021],
  ['#101219','#343439',0x362f31,0x756858,0x9fc5ed,0x839fb5,.54,.045],
  ['#393944','#b7a397',0x968980,0x574e48,0xffb06c,0xacafbf,1.05,.039],
  ['#527f90','#f9e3b0',0xc3b9a3,0x938661,0xffdfa2,0xc6dff7,3.2,.021],
  ['#3b5065','#c7cfcb',0x94a6a8,0x847e72,0xffe1c1,0xdbe3ef,3.3,.02],
  ['#333846','#9b9892',0x838483,0x5b564f,0xd0c5bc,0xc5cce2,.95,.025]
]
const tone=new T.Color()
function canvas(w,h,draw){
  const c=document.createElement('canvas')
  c.width=w
  c.height=h
  draw(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace
  return t
}
function halo(ctx,x,y,r,stops){
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  stops.forEach(([i,color])=>g.addColorStop(i,color))
  ctx.fillStyle=g
  ctx.fillRect(x-r,y-r,2*r,2*r)
}
function noise(seed,scale=1){
  const rng=random(seed)
  return canvas(256,256,(ctx,w,h)=>{
    ctx.fillStyle='#eee'
    ctx.fillRect(0,0,w,h)
    for(let k=1;k<=16;k*=2) {
      for(let i=0;i<50000/k;i++){
        ctx.fillStyle=rng()>.5?'rgba(51,33,17,.065)':'rgba(255,251,240,.19)'
        ctx.fillRect(rng()*256,rng()*256,k*scale,k*.34)
      }
    }
  })
}
// Keep the dome in the scene even while its panorama is in flight. A flat
// clear colour behind fully fogged scenery would outline every distant roof.
function sky(index,scene,evening,night,dawn,overcast,image=index){
  const sphere=new T.SphereGeometry(175,96,48,Math.PI/2)
  const uv=sphere.attributes.uv
  for(let i=0;i<uv.count;i++) uv.setY(i,Math.max(0,2*uv.getY(i)-1))
  const mat=new T.MeshBasicMaterial({side:T.BackSide,fog:false,depthWrite:false})
  const dome=new T.Mesh(sphere,mat)
  dome.renderOrder=-10
  dome.rotation.y=index===0?-.18:.12
  mat.map=new T.TextureLoader().load('/skies/'+image+'.webp')
  mat.map.colorSpace=T.SRGBColorSpace
  mat.map.wrapS=T.RepeatWrapping
  const panorama={value:0}
  let first=true
  dome.userData.update=dt=>{
    if(mat.map.image) panorama.value=first?1:Math.min(1,panorama.value+dt*1.8)
    first=false
  }
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      panorama,evening,night,dawn,overcast,zenith:{value:scene.background},mist:{value:scene.fog.color},
      airTint:light.airTint,airGlow:light.airGlow,airSun:light.airSun
    })
    shader.vertexShader='varying vec3 skyward;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nskyward=mat3(modelMatrix)*position;')
    shader.fragmentShader=`
      uniform vec3 zenith,mist,airTint,airGlow,airSun;
      varying vec3 skyward;
      uniform float panorama,night,dawn,overcast;
      uniform bool evening;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float height=vMapUv.y;
      vec3 gradient=mix(mist,zenith,smoothstep(.06,.62,height));
      vec3 skyColor=mix(gradient,diffuseColor.rgb,panorama);
      if(evening){
        // Last light through rain over the ridge, aligned with the key.
        vec2 offset=(vMapUv-vec2(.5,.2))*vec2(9.,6.);
        float glow=exp(-dot(offset,offset));
        skyColor*=vec3(.49,.55,.68);
        skyColor+=vec3(.24,.091,.035)*glow*smoothstep(.05,.22,height);
        skyColor=mix(mist,skyColor,smoothstep(.045,.17,height));
      }
      if(night>0. || dawn>0.){
        float cloud=dot(skyColor,vec3(.33));
        vec3 dark=mix(vec3(.024,.034,.058),vec3(.004,.0075,.019),smoothstep(.02,.6,height));
        dark+=vec3(.05,.07,.12)*pow(cloud,2.2)*.42;
        // A gibbous moon stands where the key light comes from.
        vec2 at=(vMapUv-vec2(.5,.262))*vec2(cos(height*1.571),.25)*96.;
        float reach=length(at);
        float disc=1.-smoothstep(.31,.35,reach);
        dark+=vec3(.95,.98,1.)*disc*(.84+.2*sin(at.x*13.+at.y*6.)*sin(at.y*17.));
        dark+=vec3(.11,.14,.2)*exp(-reach*.42)+vec3(.035,.045,.07)*exp(-reach*.09);
        // Stars, thinned by cloud and by the glow around the moon.
        vec2 grid=vMapUv*vec2(620.,150.);
        vec2 cell=floor(grid);
        vec3 roll=fract(sin(vec3(dot(cell,vec2(12.99,78.23)),dot(cell,vec2(39.35,11.13)),dot(cell,vec2(73.16,52.24))))*43758.55);
        float star=step(.955,roll.x)*(1.-smoothstep(.03,.11+.15*roll.z*roll.z*roll.z,length(fract(grid)-.3-.4*roll.yz)));
        dark+=vec3(.72,.8,1.)*star*(.25+.75*roll.y)*smoothstep(.1,.42,height)*(1.-smoothstep(.36,.75,cloud))*(1.-exp(-reach*.2))*(1.-overcast);
        skyColor=mix(skyColor,dark,smoothstep(.0,1.,night));
        // First light comes up red behind the ridge before anything else has colour.
        vec2 low=(vMapUv-vec2(.5,.06))*vec2(3.4,7.);
        vec3 early=mix(vec3(.2,.235,.33),vec3(.075,.11,.2),smoothstep(.04,.6,height));
        early+=vec3(.72,.27,.13)*exp(-dot(low,low))+early*cloud*.5;
        skyColor=mix(skyColor,early,dawn);
      }
      if(!evening){
        // Far ground fades into lit haze. The sky has to come down to meet it,
        // or open country ends in a ruled line.
        float facing=.5+.5*dot(normalize(skyward),airSun);
        float front=facing*facing; front*=front;
        vec3 haze=mix(airTint,airGlow,.75*front*front+.25*facing);
        skyColor=mix(haze,skyColor,smoothstep(-.02,.1,height));
      }
      diffuseColor.rgb=skyColor;
    `)
  }
  return dome
}
// Restrict finishes to the two rows outside the Han home and their returns.
// The town gate and the house interior are on the centre line.
const streetExterior=`bool streetExterior(){
  vec2 centre=abs(instanceMatrix[3].xz+vec2(0.,32.));
  return centre.x>4. && centre.x<21. && centre.y<64.;
}\n`

// Hanji panels. Bake the joinery, bevels and their short contact shadows
// into a shared atlas so that a street of screens still draws in one batch.
function paperWindow(){
  const map=canvas(2048,512,ctx=>{
    const rng=random(357)
    for(let style=0;style<4;style++){
      const light=ctx.createRadialGradient(290,301,6,281,246,337)
      light.addColorStop(0,'#fff5dc')
      light.addColorStop(.63,'#ead9b6')
      light.addColorStop(1,'#8d7458')
      ctx.fillStyle=light
      ctx.fillRect(0,0,512,512)
      for(let i=0;i<13500;i++){
        ctx.fillStyle=i%2?'#602e161c':'#ffffff45'
        ctx.fillRect(rng()*512,rng()*512,1+rng()*7,.5+rng())
      }
      for(let i=0;i<126;i++){
        const x=rng()*512,y=rng()*512
        halo(ctx,x,y,8+rng()*47,[[0,'#ac75331a'],[1,'#87461d00']])
      }
      function batten(x,y,w,h){
        const vertical=h>w
        ctx.shadowColor='#2c1c0f97'
        ctx.shadowOffsetX=2
        ctx.shadowOffsetY=4
        ctx.shadowBlur=5
        ctx.fillStyle='#321e15'
        ctx.fillRect(x,y,w,h)
        ctx.shadowColor='transparent'
        ctx.fillStyle=style===2?'#604230':'#714732'
        ctx.fillRect(x+1,y+1,w-2,h-2)
        ctx.fillStyle='#b9855a'
        ctx.fillRect(x+1,y+1,vertical?1:w-2,vertical?h-2:1)
        for(let k=0;k<(vertical?w:h)*3;k++){
          ctx.fillStyle=k%2?'#fbd3ae24':'#250c082d'
          if(vertical) ctx.fillRect(x+rng()*w,y+rng()*h*.8,1,h*rng()*.2)
          else ctx.fillRect(x+rng()*w*.8,y+rng()*h,w*rng()*.2,1)
        }
      }
      const n=[12,16,10,14][style]
      for(let i=1;i<n;i++) batten(i*512/n-2.5,0,5,512)
      const rails=[[51,64,128,192,256,320,384,448,461],
        [69,80,245,256,267,432,443],[47,92,137,182,227,272,317,362,407,452],
        [48,61,164,268,372,385]]
      for(const y of rails[style]) batten(0,y-3,512,6)
      if(style===3){
        for(let i=0;i<12;i++) batten(i*43,388,43,112)
        for(const y of [381,467]) batten(0,y,512,16)
      }
      for(const x of [0,238,257,494]) batten(x,0,18,512)
      for(const y of [0,493]) batten(0,y,512,19)
      for(const x of [16,496]) for(const y of [72,427]){
        ctx.fillStyle='#392c25'
        ctx.fillRect(x-14,y-7,28,14)
        ctx.fillStyle='#b08b61'
        ctx.fillRect(x-11,y-2,3,3)
        ctx.fillRect(x+8,y-2,3,3)
      }
      for(const x of [247,266]){
        ctx.fillStyle='#291f1b'
        ctx.beginPath()
        ctx.arc(x,281,7,0,Math.PI*2)
        ctx.fill()
        ctx.lineWidth=2.5
        ctx.strokeStyle='#ae946b'
        ctx.beginPath()
        ctx.ellipse(x,291,5,10,0,0,Math.PI*2)
        ctx.stroke()
      }
      ctx.translate(512,0)
    }
  })
  // Ipchunchuk, the paired spring wishes pasted on a few street doors.
  // Wait for the bundled Hanja glyphs before inking the fourth pair of leaves.
  const font='42px "Noto Serif KR", serif'
  document.fonts.load(font,'立春大吉建陽多慶').then(()=>{
    const ctx=map.image.getContext('2d')
    const rng=random(318)
    for(const side of [-1,1]){
      ctx.save()
      ctx.setTransform(1,0,0,1,1792+side*89,83)
      ctx.rotate(-side*.24)
      ctx.shadowColor='#280f0799'
      ctx.shadowBlur=4
      ctx.shadowOffsetY=3
      ctx.fillStyle='#ecdcb9'
      ctx.fillRect(-29,0,58,242)
      ctx.shadowColor='transparent'
      ctx.fillStyle='#89532d23'
      for(let i=0;i<650;i++) ctx.fillRect(-29+rng()*54,rng()*242,4,.8)
      ctx.fillStyle='#33241d'
      ctx.font=font
      ctx.textAlign='center'
      const verse=side===1?'立春大吉':'建陽多慶'
      for(let j=0;j<4;j++) ctx.fillText(verse[j],rng()*4-2,49+j*55)
      ctx.restore()
    }
    map.needsUpdate=true
  }).catch(()=>{}) // Leave the lattice bare if the font fails to load.
  map.anisotropy=4
  return map
}

// Arching ferns and trailing vines share a cutout on the pass ledges.
function cliffPlants(){
  const rng=random(5662)
  return canvas(512,512,ctx=>{
    for(let i=0;i<18;i++){
      const start=163+rng()*186
      const length=124+rng()*323
      const dx=172*rng()+(start-256)*.37-86
      const arc=22+rng()*39
      const leaves=i%3?21:12
      let x=start,y=5
      for(let k=1;k<=leaves;k++){
        const t=k/leaves
        const u=start+dx*t+Math.sin(t*4+i)*arc*t,v=5+length*t
        ctx.lineWidth=1.8
        ctx.strokeStyle='#9b996d'
        ctx.beginPath()
        ctx.moveTo(x,y)
        ctx.lineTo(u,v)
        ctx.stroke()
        x=u
        y=v
        for(const side of [-1,1]){
          const w=side*(1.18-t)*(32+rng()*23)
          const h=i%3?7:24
          ctx.fillStyle=['#85955a','#cbce86','#f3ebae','#babe77'][Math.floor(rng()*4)]
          ctx.beginPath()
          ctx.moveTo(x,y)
          ctx.quadraticCurveTo(x+w*.68,y-h,x+w,y+h)
          ctx.quadraticCurveTo(x+w*.4,y+h,x,y)
          ctx.fill()
        }
      }
    }
  })
}

function ledgePlants({position,normal}){
  const items=[]
  const point=new T.Vector3(),size=new T.Vector3()
  const rng=random(Math.round(position.getZ(0)*871))
  for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i)
    const side=-Math.sign(point.x)
    if(point.y<.75||side*normal.getX(i)<.53||normal.getY(i)<.27||rng()>.083) continue
    const yaw=Math.atan2(normal.getX(i),normal.getZ(i))
    const pose=new T.Matrix4().makeRotationY(yaw)
    pose.scale(size.set(.64+rng()*.97,.52+rng()*1.05,.63+rng()*.51))
    point.x-=side*.084
    pose.setPosition(point)
    items.push([pose,rng()>.27?0x77845a:0x879550])
  }
  return items
}

function trailingSpray(){
  const geo=new T.PlaneGeometry(1,1,6,4)
  const position=geo.attributes.position
  const normal=geo.attributes.normal
  const colors=[]
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),t=.5-position.getY(i)
    const reach=.33*(1-(1-t)**4)-.46*x*x+t*.104*Math.sin(28*x)
    position.setXYZ(i,x,.019-.59*t-.41*t*t+x*.26,reach)
    normal.setXYZ(i,x,1-t,.47+t)
    const light=.38+t*.62
    colors.push(light,light,light)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return geo
}

// One bark mesh and one cutout mesh per growth habit, shared by every district.
// Mature pines lose lower branches and spread out above a crooked trunk.
// Keep the same branch layout when the tile switches detail levels.
const crowns={
  leaves:{seed:1864,count:9,base:1.79,top:3.31,span:t=>1.5-.86*t},
  oldLeaves:{seed:5887,count:8,base:1.79,top:3.31,span:t=>2.02-.73*t,spreading:true},
  pine:{seed:4361,count:13,base:2.66,top:5.58,span:t=>1.55-1.15*t,pine:true},
  oldPine:{seed:9345,count:11,base:3.06,top:5.58,span:t=>1.68-1.04*t*t,pine:true,spreading:true},
  willow:{seed:7307,count:11,base:1.9,top:3.42,span:t=>1.42-.62*t,spreading:true,weeping:true}
}
const treeParts=new Set([...Object.keys(crowns),'bark','oldBark','pineBark','oldPineBark','willowBark','blossom','oldBlossom'])

// Radii are in metres. Trunk, roots and forks use continuous rings so the
// grain follows the wood around bends and tapers with the branch.
function crown(profile,quality){
  const {pine,spreading,weeping,count}=profile
  const rng=random(profile.seed)
  const wood=[],grain=[],woodIndex=[]
  const leaves=[],uv=[],normals=[],tints=[],leafIndex=[]
  const seam=[]
  function limb(nodes,radii,sides){
    let v=rng()
    let tangent=new T.Vector3(0,0,1)
    for(let k=0;k<nodes.length;k++){
      const p=nodes[k]
      const prev=nodes[Math.max(0,k-1)],next=nodes[Math.min(nodes.length-1,k+1)]
      const along=next.clone().sub(prev).normalize()
      // Transport the ring frame around the bend so bark doesn't twist at forks.
      const across=tangent.clone().cross(along).normalize()
      const front=along.clone().cross(across)
      tangent=front
      const start=wood.length/3
      seam.push([start,start+sides])
      v+=p.distanceTo(prev)*.65
      for(let i=0;i<=sides;i++){
        const a=i/sides*Math.PI*2
        const flare=k<3&&sides>6?.074:0
        const r=radii[k]*(1+(.075+flare)*Math.sin(5*a+k*.54)+.058*Math.cos(3*a+k*1.13))
        const point=p.clone().addScaledVector(across,r*Math.cos(a)).addScaledVector(front,r*Math.sin(a))
        wood.push(point.x,point.y,point.z)
        grain.push(i/sides,v)
        if(i<sides && k){
          const j=start+i,b=j-sides-1
          woodIndex.push(b,b+1,j,b+1,j+1,j)
        }
      }
    }
  }
  const sprays=random(pine?812:741)
  function fan(base,a,tilt,w,h,light,roll){
    const page=Math.floor(sprays()*4)
    const start=leaves.length/3
    const x=Math.sin(a),z=Math.cos(a)
    const tint=.82+sprays()*.34
    // Roll each spray about its stem. The sides can face the road even
    // when the stem itself grows horizontally out from a pine bough.
    const cos=Math.cos(tilt),sin=Math.sin(tilt)
    const across=Math.cos(roll),lift=Math.sin(roll)
    const rows=quality && h>(quality>=2?1:1.41)?2:1
    for(let row=0;row<=rows;row++) for(let side=-1;side<=1;side++){
      const t=row/rows
      const span=w*side*(.28+.15*t)
      const spread=span*across
      const bow=span*lift+w*(.075*Math.sin(Math.PI*t)-.052*side*side)
      const reach=h*t
      const radius=sin*reach-cos*bow
      const y=base.y+cos*reach+sin*bow
      leaves.push(base.x+x*radius+z*spread,y,base.z+z*radius-x*spread)
      // Shade a rounded tuft, independent of which side faces the eye.
      // Lower, inner growth receives less sky light and stays cooler.
      const outward=.54+sin*(t-.5)-cos*side*lift
      normals.push(x*outward+z*side*across,.21+t+sin*side*lift,z*outward-x*side*across)
      const exposure=Math.max(0,t+.35*sin*side*lift)
      const value=light*(.22+(pine?2.04:1.31)*exposure)*(1-.13*side*side)
      tints.push(value*tint*(.84+.35*exposure),value,value*(1.16-.31*exposure))
      uv.push((page%2+.5+side*.496)/2,(1-Math.floor(page/2)+.008+.984*t)/2)
      if(row<rows && side<1){
        const i=start+3*row+side+1
        leafIndex.push(i,i+1,i+3,i+1,i+4,i+3)
      }
    }
  }
  function cluster(base,a,tilt,reach,light,paired=true){
    const roll=(sprays()-.5)*1.7
    if(weeping){
      // Withes hang plumb from wherever they start, and stop at head height.
      const drop=Math.min(2.3,base.y-1.15)*(.72+.28*sprays())
      for(let k=0;k<(quality?paired?3:2:1);k++){
        const at=base.clone()
        at.x+=(sprays()-.5)*.7*k
        at.z+=(sprays()-.5)*.7*k
        fan(at,a+k*1.9,3.02-.1*sprays(),quality?.95:1.5,drop*(1-.16*k),light*1.05,roll)
      }
      return
    }
    const length=reach*(.89+.22*sprays())
    const width=length*(1.18+.34*sprays())
    if(quality){
      // Up close a bough is several hand-sized sprays along one stem, so that
      // leaves keep their true size and light gets in between.
      const out=Math.sin(tilt),up=Math.cos(tilt),part=length*(pine?.7:.62)
      const steps=quality>1?[[0,0],[.3,.75],[.36,-.8],[.55,.15]]:[[0,0],[.42,.6]]
      steps.forEach(([along,turn],k)=>{
        if(!paired&&k>2) return
        const foot=base.clone()
        foot.x+=Math.sin(a)*out*along*length
        foot.y+=up*along*length
        foot.z+=Math.cos(a)*out*along*length
        const size=part*(k?.82+.3*sprays():1)
        fan(foot,a+turn,tilt+(sprays()-.5)*.5,size*1.22,size,light*(1+.12*along),roll+k*1.13)
      })
      if(paired) fan(base,a+.21,tilt-.19,part*1.1,part,light*1.1,roll+1.49)
      return
    }
    fan(base,a,tilt,width,length,light,roll)
    // Cross the outer sprays for volume from either side. A single
    // layer suffices at inner forks where neighbouring sprays overlap.
    if(paired) fan(base,a+.21,tilt-.19,width*(pine?.69:.91),length*.94,light*1.14,roll+1.49)
  }
  const origin=new T.Vector3(0,-.09,0)
  const trunk=[origin,new T.Vector3(.03,.24,-.04),new T.Vector3(-.1,1.25,.025),
    new T.Vector3(.045,1.97,.12),new T.Vector3(.23,2.7,.03),new T.Vector3(.18,3.5,-.14)]
  if(!pine&&spreading){
    trunk[2].set(.11,1.24,-.11)
    trunk[3].set(.3,1.89,-.03)
    trunk[4].set(.32,2.71,.2)
    trunk[5].set(.54,3.52,.22)
  }
  if(pine){
    trunk[2].set(.22,1.19,-.08)
    trunk[3].set(.25,1.96,.04)
    trunk[4].set(.071,2.75,.11)
    if(spreading) trunk.push(new T.Vector3(-.24,4.51,-.21),new T.Vector3(-.59,5.71,.12))
    else trunk.push(new T.Vector3(.45,4.6,-.27),new T.Vector3(.28,5.71,.03))
  }
  const radius=pine?[.38,.216,.169,.145,.126,.102,.073,.022]:[.41,.241,.197,.163,.121,.041]
  if(quality){
    trunk.splice(2,0,trunk[1].clone().lerp(trunk[2],.33).add(new T.Vector3(.018,0,.047)))
    radius.splice(2,0,pine?.183:.211)
  }
  limb(trunk,radius,[6,10,14,18][quality])
  for(let i=0;i<5;i++){
    const a=i*1.26+rng()*.49
    const tip=new T.Vector3(Math.sin(a),0,Math.cos(a)).multiplyScalar(.64+rng()*.51)
    tip.y=-.095
    const mid=tip.clone().multiplyScalar(.44)
    mid.y=.074
    const knee=mid.clone().lerp(tip,.51)
    knee.x+=Math.cos(a)*.094
    knee.z-=Math.sin(a)*.094
    if(quality) limb([trunk[1],mid,knee,tip],[.154,.103,.05,.018],quality>=2?6:4)
    else limb([trunk[1],mid,tip],[.14,.09,.016],3)
  }
  const shoots=[]
  for(let i=0;i<count;i++){
    const t=i/(count-1)
    const a=i*2.4+rng()*.65
    const axis=new T.Vector3(Math.sin(a),0,Math.cos(a))
    const lateral=new T.Vector3(axis.z,0,-axis.x)
    const height=profile.base+t*(profile.top-profile.base)
    const k=trunk.findIndex(p=>p.y>height)
    const foot=trunk[k-1].clone().lerp(trunk[k],(height-trunk[k-1].y)/(trunk[k].y-trunk[k-1].y))
    const width=(.73+rng()*.54)*profile.span(t)
    const rise=pine?.04+rng()*.28+.14*t:(spreading?.73:1.01)+rng()*1.12
    const elbow=foot.clone().addScaledVector(axis,width*.61).addScaledVector(lateral,rng()*.4-.2)
    elbow.y+=rise*(pine?rng()*.42-.38:.37+rng()*.18)
    const end=foot.clone().addScaledVector(axis,width)
    end.y+=rise
    const joint=elbow.clone().lerp(end,.6).addScaledVector(lateral,rng()*.34-.17)
    joint.y-=.12
    const collar=foot.clone().lerp(elbow,.3)
    collar.y+=pine?-.043:.082
    if(quality) limb([foot,collar,elbow,joint,end],pine?[.077,.054,.033,.019,.008]:[.104,.069,.049,.025,.009],quality>=2?5:4)
    else limb([foot,elbow,end],pine?[.063,.033,.008]:[.09,.046,.01],3)
    const reach=(pine?1.38-.52*t*t:1.49)*(.85+.34*rng())
    const light=.71+.44*t
    // Older pine boughs form little shelves. Only the tip grows upright.
    const tilt=(pine?1.41-.44*t*t:1.01-t*.44)+rng()*.51-.255
    cluster(end,a,tilt,reach,light)
    const fork=elbow.clone().addScaledVector(lateral,reach*.47).addScaledVector(axis,.29)
    fork.y+=(pine?.04:.35)+rng()*.32
    limb([elbow,fork],[.038,.009],3)
    cluster(fork,a+1.16,tilt+.18,reach*.93,light*.94)
    cluster(joint,a-1.32,tilt+.14,reach*.84,light*.91,false)
    cluster(elbow,a+.37,tilt-.31,reach*.94,light*.83,false)
    const offshoot=joint.clone().addScaledVector(lateral,-reach*.32).addScaledVector(axis,.24)
    offshoot.y+=pine?.14:.27
    limb([joint,offshoot],[.025,.005],3)
    cluster(offshoot,a-.57,tilt+.22,reach*.84,light*.84)
    if(!pine) shoots.push({joint,offshoot,a,reach,light})
  }
  if(pine){
    const top=trunk[trunk.length-1]
    cluster(top,.2,.28,.89,1.14)
    cluster(top,3.55,.66,.94,1.07)
    cluster(top,4.97,.83,.82,1.04)
  }
  // Fill in the undersides with much shorter, hanging sprays. Generate them
  // last so the distant silhouette retains the same primary branch positions.
  if(quality) for(const {joint,offshoot,a,reach,light} of shoots){
    cluster(joint,a+.71,1.53,reach*.62,light*.8,false)
    cluster(offshoot,a+.32,1.32,reach*.69,light*.95,false)
  }
  const bark=new T.BufferGeometry(),foliage=new T.BufferGeometry()
  bark.setAttribute('position',new T.Float32BufferAttribute(wood,3))
  bark.setAttribute('uv',new T.Float32BufferAttribute(grain,2))
  bark.setIndex(woodIndex)
  bark.computeVertexNormals()
  const normal=bark.attributes.normal
  const left=new T.Vector3(),right=new T.Vector3()
  for(const [u,v] of seam){
    left.fromBufferAttribute(normal,u).add(right.fromBufferAttribute(normal,v)).normalize()
    normal.setXYZ(u,left.x,left.y,left.z)
    normal.setXYZ(v,left.x,left.y,left.z)
  }
  foliage.setAttribute('position',new T.Float32BufferAttribute(leaves,3))
  foliage.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  foliage.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  foliage.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  foliage.setIndex(leafIndex)
  return {bark,foliage}
}

// Four slopes share a short ridge. The outer corners lift above the
// rafters while the centre sags gently between the two end posts.
function hipRoof(thatched){
  const positions=[],uv=[],indices=[],sides=[]
  const cols=8,rows=4
  // Carry each slope down over the eave and along the underside. Both
  // slopes on either side of a hip use the same corner profile.
  for(let side=0;side<4;side++){
    for(let j=-2;j<=rows;j++){
      const t=Math.max(0,j/rows)
      const shrink=thatched?1-Math.cos(t*Math.PI/2):t
      const inset=j===-2?.029:0
      const x=.5-.295*shrink-inset,z=.5-.5*shrink-inset
      for(let i=0;i<=cols;i++){
        const u=i*2/cols-1
        const lift=(thatched?.056:.225)*u**4*(1-t)
        const rise=thatched?Math.sin(t*Math.PI/2):.55*t+.45*t*t
        const drop=j<0?(thatched?.18:.095):0
        const y=lift+rise-drop
        const sign=side<2?1:-1
        positions.push(sign*x*(side%2?1:u),y,sign*z*(side%2?-u:1))
        const run=thatched?shrink*.76+t*.24:t
        uv.push(u*(side%2?z:x),j<0?j*.053:run)
        sides.push(side%2)
        if(i&&j>-2){
          const d=positions.length/3-1,c=d-1,b=d-cols-1,a=b-1
          indices.push(a,b,c,b,d,c)
        }
      }
    }
  }
  // Barrel caps cover the four seams. Form each with a joined strip
  // matching the exact height samples of the two adjacent roof faces.
  function ridge(path,acrossX,acrossZ){
    const base=positions.length/3
    for(let j=0;j<path.length;j++){
      const [x,y,z]=path[j]
      for(let i=0;i<=3;i++){
        const a=Math.PI*i/3
        const offset=.017*Math.cos(a)
        positions.push(x+offset*acrossX,y-.017+.115*Math.sin(a),z+offset*acrossZ)
        uv.push(.014*Math.cos(a),j*.135)
        sides.push(0)
        if(i&&j){
          const k=base+j*4+i
          indices.push(k-5,k-4,k,k,k-1,k-5)
        }
      }
    }
  }
  if(!thatched){
    for(const a of [-1,1]) for(const b of [-1,1]){
      const hip=[]
      for(let j=0;j<=rows;j++){
        const t=j/rows
        hip.push([a*(.5-.295*t),.225*(1-t)+.55*t+.45*t*t,b*.5*(1-t)])
      }
      ridge(hip,.82*b,-.57*a)
    }
    ridge([[-.232,1.045,0],[-.196,1,0],[.196,1,0],[.232,1.045,0]],0,1)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('endSlope',new T.Float32BufferAttribute(sides,1))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// Extra detail on top of the district/street meshes. Independent cells keep
// the hardware, tableware and projecting tile ends out of distant batches.
const trimmings=new Set(['pan','stalk','ring','brass','lid','rice','broth','scallion','porcelain','bottle','fish','slate','herb'])

// The ends of the roof are visible from just below eye level on sloping
// streets. Bundle a whole eave into one instance so individual stalks and
// interlocking tiles never need matrices of their own.
function roofEdge(straw){
  const vertices=[],indices=[],colors=[],uv=[]
  const rng=random(81923)
  const columns=straw?156:34
  function vertex(u,v,z,light,s,t){
    const lift=(straw?.056:.225)*(2*u)**4
    vertices.push(u,v+lift,z)
    colors.push(light,light,light)
    uv.push(s,t)
  }
  for(let i=0;i<columns;i++){
    const u=(i+.5)/columns-.5
    const shade=.54+rng()*.46
    const base=vertices.length/3
    if(straw){
      const v=-.173-rng()*.029
      const tip=u+.004*rng()-.002
      const fall=rng()*.021
      vertex(u-.0038,.008,-.06,shade,u*4,.26)
      vertex(u+.0038,.008,-.06,shade,(u+.0076)*4,.26)
      vertex(tip-.002,v,.29,shade*.78,u*4,.062)
      vertex(tip+.003,v,.29,shade*.78,(u+.006)*4,.062)
      vertex(tip,v-fall,.31,shade*.48,(u+.003)*4,.036)
      indices.push(base,base+2,base+1,base+1,base+2,base+3,base+2,base+4,base+3)
    }else{
      // Curved pans alternating with the round ends of convex cover tiles.
      for(let j=0;j<=4;j++){
        const t=j/4
        const x=u+(t-.5)/columns
        const y=.025-.046*Math.sin(t*Math.PI)
        vertex(x,y,.321,shade,x*4,.02)
        vertex(x,y-.034,.321,.53*shade,x*4,0)
        vertex(x,y+.039,-1,shade,x*4,.15)
        const k=base+j*3
        if(j) indices.push(k-3,k-2,k,k,k-2,k+1,k-3,k,k+2,k+2,k-1,k-3)
      }
      const c=base+15,x=u-.5/columns
      vertex(x,.024,.519,shade,.002,.03)
      for(let j=0;j<=8;j++){
        const a=j*Math.PI*.25
        const t=Math.cos(a),h=Math.sin(a)
        vertex(x+.007*t,.024+.045*h,.48,shade*(.9+.21*h),t*.029,h*.031)
        vertex(x+.007*t,.068+.045*h,-.997,shade*(.54+.45*h),t*.029,.159)
        const k=c+1+j*2
        if(j) indices.push(c,k-2,k,k-2,k-1,k,k,k-1,k+1)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// A single piece of hemp stretched over two spars, with a loose front hem.
function awning(shortCorner=false){
  const mesh=new T.PlaneGeometry(1,1,32,5)
  const {position,uv}=mesh.attributes
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),v=uv.getY(i)
    const t=Math.min(1,v/.8)
    const hem=Math.max(0,v-.8)*5
    const fold=Math.sin(37*x)+.55*Math.sin(87*x+.73*t)
    const sag=Math.sin(Math.PI*t)
    const y=.414-.432*t-.096*sag-.526*hem+.033*fold*(sag+hem)
    // Pull the back corner up around the trunk at the blue awning.
    const gather=shortCorner?Math.min(1,Math.max(0,x*9))*(1-t):0
    position.setXYZ(i,x,y-gather*.277,t-.5+hem*.009*fold+gather*.599)
    uv.setXY(i,x+.5,1-v)
  }
  mesh.computeVertexNormals()
  return mesh
}

// The end panels taper to a peak. Long pieces of canvas sag between the supports.
function tentPanel(front){
  const mesh=new T.PlaneGeometry(1,1,front?8:12,front?3:8)
  const {position,uv}=mesh.attributes
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    if(front){
      const width=1-v
      position.setXYZ(i,(u-.5)*width,v-.5,.019*Math.sin(u*48+2*v)*width)
    }else{
      const slack=Math.sin(u*Math.PI)
      const pleats=.007*Math.sin(v*63+1.57*u)+.004*Math.sin(v*125-2*u)
      position.setZ(i,slack*(pleats-.036*Math.sin(v*Math.PI)))
    }
  }
  mesh.computeVertexNormals()
  return mesh
}

// Pin the top edge while the weave gathers into soft lengthwise folds.
function hangingCloth(){
  const mesh=new T.PlaneGeometry(1,1,13,4)
  const points=mesh.attributes.position
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),y=points.getY(i)
    const drop=.5-y
    const fold=Math.sin(18*x+drop)+.51*Math.sin(35*x-.79*drop)
    points.setXYZ(i,x,y+.029*drop*fold,drop*2.041*fold)
  }
  mesh.computeVertexNormals()
  return mesh
}

function canopyFabric(map){
  const cloth=new T.MeshLambertMaterial({map,side:T.DoubleSide})
  cloth.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 st=vMapUv;
      float selvedge=1.-smoothstep(.007,.01,abs(st.y-.053));
      selvedge+=1.-smoothstep(.002,.005,abs(st.y-.073));
      float seam=1.-smoothstep(.001,.006,abs(fract(st.x*5.+.5)-.5));
      vec3 flax=texture2D(map,st*vec2(2.7,1.8)).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.55,.3),selvedge);
      diffuseColor.rgb*=(.57+.94*flax)*(.98-.36*seam);
    `)
  }
  return cloth
}

// A folded cover is compressed at the corners and puckers along its seams.
// All three sizes (bolts, floor bedding and the family's pillows) share the mesh.
function paddedCloth(){
  const geometry=new T.BoxGeometry(1,1,1,6,4,4)
  const points=geometry.attributes.position
  const uv=geometry.attributes.uv
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
    const hem=Math.abs(y)>.45
    const compression=1-2.64*(x**4+z**4)
    const fold=.989-.303*y**2-.023*Math.cos(12*y)
    const loose=.023*Math.sin(13*x+9*z)+.019*Math.sin(18*z-11*x)
    points.setXYZ(i,x*fold*(1-1.16*z**4),y*compression+loose,z*fold*(1-1.27*x**4))
    if(!hem) uv.setY(i,.5+.31*y)
  }
  geometry.computeVertexNormals()
  return geometry
}

// Crimped cabbage leaves with a thick pale rib and curled, pepper-red edges.
function pickledCabbage(){
  const strip=new T.PlaneGeometry(1,1,8,6)
  const points=strip.attributes.position
  const colors=[]
  for(let i=0;i<points.count;i++){
    const u=points.getX(i),v=points.getY(i)
    const wrinkle=Math.sin(17*u+13*v)+.6*Math.sin(44*u-15*v)
    const rib=Math.max(0,1-4*Math.abs(v+.11))
    const curl=v*v*(1.8+Math.sin(12*u))
    const h=.24*wrinkle+.51*rib+curl
    points.setXYZ(i,u,h,v*(.833+.57*u+.153*wrinkle-.28*curl))
    colors.push(.84+.26*rib,.57+1.65*rib,.34+1.45*rib)
  }
  strip.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  strip.computeVertexNormals()
  return strip
}

// Dishes and heaped dry measures use planar UVs to avoid a seam at the centre.
function serving(flat){
  const rings=flat?3:7
  const geometry=new T.BufferGeometry()
  const vertices=[0,flat?0:.5,0],uv=[.5,.5],index=[]
  for(let j=1;j<=rings;j++){
    for(let i=0;i<20;i++){
      const angle=i*Math.PI/10
      const r=.5*j/rings
      const x=r*Math.sin(angle),z=r*Math.cos(angle)
      const folds=Math.sin(32*x+34*z)*Math.cos(18*z-23*x)
      const h=flat ? .095*folds : .5-3.97*r*r+.068*folds
      vertices.push(x,h,z)
      uv.push(x+.5,z+.5)
      const a=1+(j-1)*20+i,b=1+(j-1)*20+(i+1)%20
      if(j===1) index.push(0,a,b)
      else index.push(a-20,a,b,b,b-20,a-20)
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

// A lotus-and-scroll border for the painted lintels of temple halls.
function dancheong(){
  const texture=canvas(1024,128,ctx=>{
    const rng=random(9194)
    ctx.fillStyle='#34705f'
    ctx.fillRect(0,0,1024,128)
    for(const y of [0,105]){
      ctx.fillStyle='#792f22'
      ctx.fillRect(0,y,1024,23)
      ctx.fillStyle='#dfb262'
      ctx.fillRect(0,y+6,1024,3)
      ctx.fillStyle='#b3cf9b'
      ctx.fillRect(0,y+12,1024,6)
    }
    for(let centre=64;centre<1024;centre+=128){
      ctx.save()
      ctx.translate(centre,64)
      ctx.lineWidth=3
      ctx.strokeStyle='#e9c387'
      for(let i=0;i<8;i++){
        ctx.fillStyle=i%2?'#972e22':'#549693'
        ctx.beginPath()
        ctx.ellipse(21,0,22,10,0,0,2*Math.PI)
        ctx.fill()
        ctx.stroke()
        ctx.rotate(Math.PI/4)
      }
      ctx.beginPath()
      ctx.arc(0,0,13,0,Math.PI*2)
      ctx.fillStyle='#e39645'
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
    for(let n=0;n<6400;n++){
      ctx.fillStyle=n%2?'#2713073f':'#e9e0b94f'
      ctx.fillRect(rng()*1024,rng()*128,rng()*8,1.4)
    }
  })
  texture.anisotropy=4
  return texture
}

// Seamless, independent fields for large-scale staining, erosion and moisture.
// Reuse the same linear data texture for wood, stone and earth.
function weathering(){
  const size=256
  const rng=random(74093)
  const pixels=new Uint8Array(size*size*4).fill(255)
  const value=new Float32Array(size*size*3)
  for(let grid=4;grid<=128;grid*=2){
    const step=size/grid
    const points=Float32Array.from({length:grid*grid*3},()=>rng()-.5)
    const amplitude=182*(4/grid)**.57
    for(let y=0;y<size;y++){
      const row=Math.floor(y/step)
      const v=(y%step)/step
      const t=v*v*(3-2*v)
      for(let x=0;x<size;x++){
        const col=Math.floor(x/step)
        const u=(x%step)/step
        const s=u*u*(3-2*u)
        const a=3*(row*grid+col),b=3*(row*grid+(col+1)%grid)
        const c=(a+grid*3)%points.length,d=(b+grid*3)%points.length
        for(let k=0;k<3;k++){
          const top=points[a+k]*(1-s)+points[b+k]*s
          const bottom=points[c+k]*(1-s)+points[d+k]*s
          value[3*(x+y*size)+k]+=amplitude*((1-t)*top+t*bottom)
        }
      }
    }
  }
  for(let i=0;i<size*size;i++) for(let k=0;k<3;k++){
    pixels[4*i+k]=Math.min(255,Math.max(0,128+value[i*3+k]))
  }
  const texture=new T.DataTexture(pixels,size,size)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.generateMipmaps=true
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipMapLinearFilter
  texture.needsUpdate=true
  return texture
}

export function textureSet(){
  const grain=noise(381), dirt=noise(777,.7)
  for(const t of [grain,dirt]) t.wrapS=t.wrapT=T.RepeatWrapping
  dirt.repeat.set(43,65)
  dirt.anisotropy=4
  const glow=canvas(128,128,ctx=>halo(ctx,64,64,64,[[0,'#ffffff'],[.18,'#ffffffe0'],[.5,'#ffffff44'],[1,'#ffffff00']]))
  const splinter=canvas(128,128,ctx=>{
    const rng=random(145)
    halo(ctx,64,64,55,[[0,'#170e07'],[.52,'#28170bb0'],[1,'#30180400']])
    // Torn fibres are longer along the grain, with raw wood at the edges.
    for(let i=0;i<46;i++){
      const angle=rng()*Math.PI*2
      const x=Math.cos(angle),y=Math.sin(angle)
      const length=22+rng()*36
      ctx.fillStyle=['#edc68b','#c69359','#8f5830','#ffda94'][i%4]
      ctx.beginPath()
      ctx.moveTo(64-7*y,64+10*x)
      ctx.lineTo(64+x*length,64+y*length)
      ctx.lineTo(64+9*y,64-14*x)
      ctx.fill()
    }
    halo(ctx,64,64,32,[[0,'#0c0704'],[.54,'#1b0e07'],[.79,'#4c2915da'],[1,'#53250e00']])
  })
  const cloud=canvas(128,128,ctx=>{
    const rng=random(87)
    for(let i=0;i<58;i++) halo(ctx,34+rng()*60,34+rng()*60,8+rng()*24,[[0,'#ffffff60'],[1,'#ffffff00']])
  })
  const flag=canvas(768,512,ctx=>{
    ctx.save()
    ctx.scale(4,4)
    ctx.fillStyle='#efeadb'
    ctx.fillRect(0,0,192,128)
    ctx.translate(96,64)
    ctx.rotate(.588)
    for(const [a,color] of [[Math.PI,'#ba3034'],[0,'#29477b']]){
      ctx.beginPath()
      ctx.arc(0,0,32,a,a+Math.PI)
      ctx.fillStyle=color
      ctx.fill()
      ctx.beginPath()
      ctx.arc(a?-16:16,0,16,0,Math.PI*2)
      ctx.fill()
    }
    ctx.rotate(-.588)
    for(const [sx,sy,pattern] of [[-1,-1,0],[1,1,7],[1,-1,5],[-1,1,2]]){
      ctx.save()
      ctx.translate(sx*53,sy*35)
      ctx.rotate(sx*sy*.588)
      ctx.fillStyle='#252428'
      for(let i=0;i<3;i++){
        ctx.fillRect(i*7-9,-16,4.6,32)
        if(pattern&(1<<i)){
          ctx.fillStyle='#efeadb'
          ctx.fillRect(i*7-9,-1.5,5,3)
          ctx.fillStyle='#252428'
        }
      }
      ctx.restore()
    }
    ctx.restore()
    const rng=random(1919)
    for(let row=0;row<512;row++){
      ctx.fillStyle=row%2?'#6a452512':'#fff9de10'
      ctx.fillRect(0,row,768,1)
    }
    for(let x=0;x<768;x+=2){
      ctx.fillStyle=rng()>.45?'#fffdea16':'#71452212'
      ctx.fillRect(x,0,1,512)
    }
    ctx.lineWidth=3
    ctx.strokeStyle='#6951384d'
    ctx.strokeRect(7,7,754,498)
    ctx.setLineDash([5,4])
    ctx.strokeStyle='#fffcea99'
    ctx.strokeRect(9,9,750,494)
  })
  const stain=canvas(256,256,ctx=>{
    const rand=random(175)
    ctx.fillStyle='white'
    for(let i=0;i<96;i++){
      const radius=rand()**1.6*115, angle=rand()*Math.PI*2
      ctx.beginPath()
      ctx.arc(128+radius*Math.cos(angle),128+radius*Math.sin(angle),1+rand()**2*35*(1-radius/118),0,Math.PI*2)
      ctx.fill()
    }
  })
  const loader=new T.TextureLoader()
  // Packed, linear skin detail. The two slope channels and the diffuse
  // mottling use neutral grey until the local texture finishes decoding.
  const skin=canvas(2,2,ctx=>{
    ctx.fillStyle='#808080'
    ctx.fillRect(0,0,2,2)
  })
  skin.colorSpace=T.NoColorSpace
  skin.wrapS=skin.wrapT=T.RepeatWrapping
  skin.anisotropy=4
  loader.load('/surfaces/skin.webp',loaded=>{
    skin.dispose()
    skin.image=loaded.image
    skin.needsUpdate=true
  })
  const nothing=typeof ImageData==='undefined'?null:new ImageData(1,1)
  function surface(name){
    // Start with the procedural surface while the local scan decodes.
    // A leaf or a reed has to wait unseen, or its card would show.
    const map=new T.Texture(/^(spray_|meadow|reed)/.test(name)?nothing:grain.image)
    map.userData.waiting=true
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.anisotropy=/^ground|^spray|crag|rock_face|mud|dirt|ash/.test(name)?8:4
    map.colorSpace=T.SRGBColorSpace
    map.needsUpdate=true
    if(name!=='reed'){
      const relief=loader.load('/surfaces/'+name+'_normal.webp')
      relief.wrapS=relief.wrapT=T.RepeatWrapping
      relief.anisotropy=2
      map.userData.relief=relief
    }
    const applyScan=image=>{
      // The first frame can upload the 256px fallback before the scan
      // decodes. WebGL's immutable storage must be reallocated at full size.
      map.dispose()
      map.image=image
      map.needsUpdate=true
      map.userData.waiting=false
    }
    // Load plaster directly into the fallback. The wear map takes the place
    // of its staging Texture so Three's UUIDs consume the same random sequence.
    const url='/surfaces/'+name+'.webp'
    if(name==='clay_plaster') new T.ImageLoader().load(url,applyScan)
    else loader.load(url,loaded=>applyScan(loaded.image))
    return map
  }
  // Transparent, seamless scatter of split twigs, needles, leaves and scree.
  const scatter=loader.load('/surfaces/woodland_scatter.webp')
  scatter.colorSpace=T.SRGBColorSpace
  scatter.wrapS=scatter.wrapT=T.RepeatWrapping
  scatter.anisotropy=4
  // Original procedural WebPs made for 1919, paired with OpenGL normals.
  const textures={grain,dirt,glow,cloud,flag,stain,splinter,skin,scatter,
    rememberedSlate:canvas(640,280,ctx=>paintSlate(ctx,strokes.length,true)),
    herbs:canvas(512,512,ctx=>{
      const names=['甘草','當歸','川芎','白朮','桂皮','人蔘','黃芪','葛根',
        '桔梗','牡丹','陳皮','茯苓','生薑','芍藥','黃連','山藥',
        '半夏','大棗','薄荷','杏仁','五味','黃芩','地黃','麥門',
        '防風','山査','砂仁','柴胡','白芷','枸杞','藿香','連翹']
      ctx.fillStyle='#f9f1df'
      ctx.fillRect(0,0,512,512)
      ctx.font='44px "Noto Serif KR", serif'
      ctx.textAlign='center'
      ctx.fillStyle='#392414'
      names.forEach((text,i)=>ctx.fillText([...text].reverse().join(''),64+i%4*128,48+Math.floor(i/4)*64))
    }),
    slate:loader.load('/surfaces/slate.webp'),ink:loader.load('/surfaces/ink.webp'),
    paint:dancheong(),paper:paperWindow(),weathering:weathering()}
  // Each chapter sends only for what stands in it. A scan joins the list of
  // textures when something first asks for it.
  const scans={brick:'kiln_brick',foundation:'fieldstone',fish:'pollock',mat:'sedge',broth:'jjigae',rice:'barley',quilt:'nubi',
    porcelain:'baekja',giwa:'giwa',straw:'rice_straw',linen:'rough_linen',cliff:'rock_face_03',crag:'crag',timber:'rough_wood',
    bark:'pine_bark',plaster:'clay_plaster',pineWood:'pine',zelkova:'zelkova_bark'}
  for(const name of ['charcoal','ground_loam','ground_packed','ground_stones','ground_turf','ground_burnt','ground_mud','ground_snow',
    'spray_leaf','spray_pine','spray_blossom','spray_bare','spray_bud','spray_willow','spray_shrubs','meadow','reed']) scans[name]=name
  for(const [name,file] of Object.entries(scans)) Object.defineProperty(textures,name,{configurable:true,get(){
    const value=surface(file)
    Object.defineProperty(textures,name,{value,enumerable:true,writable:true})
    return value
  }})
  // Linear masks: chipped earth over laths, smoke and tears, checked charcoal.
  const firewear=loader.load('/surfaces/firewear.webp')
  firewear.wrapS=firewear.wrapT=T.RepeatWrapping
  textures.firewear=firewear
  // Also linear: face tone, light let through, and height of the paper fibres.
  const hanji=loader.load('/surfaces/hanji.webp')
  hanji.wrapS=hanji.wrapT=T.RepeatWrapping
  hanji.anisotropy=4
  textures.hanji=hanji
  return textures
}
// Raised planting beds taper back into soil at the sides and ends.
function furrow(quality){
  // Two drills to a bed, with a shallow channel between them, and nothing dead
  // straight: a man and an ox made this.
  const long=[12,48,110,150][quality]
  const g=new T.PlaneGeometry(1,1,quality>=2?12:8,long).rotateX(-Math.PI/2)
  const pos=g.attributes.position
  const rng=random(823)
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)
    const side=1-Math.abs(2*x)**3.2
    const end=1-Math.abs(2*z)**24
    const drill=.72+.28*Math.cos(2*Math.PI*(2*x-.5))
    const wander=.05*Math.sin(z*31)+.028*Math.sin(z*73+1)
    const clod=.62+.3*rng()+.2*Math.sin(z*97+x*11)*Math.sin(x*17-z*41)
    pos.setXYZ(i,x*1.25+wander*side+rng()*.03-.015,side*end*(.62*drill+.62*clod)-.5,z*1.04)
  }
  g.computeVertexNormals()
  return g
}

// A stack of last year's straw: sheaves laid round in courses, a cap of long
// straw tied at the top, and nothing quite round.
function rick(quality){
  const profile=[[.37,-.5],[.43,-.42],[.45,-.3],[.42,-.285],[.475,-.17],[.49,-.05],[.455,-.035],[.5,.05],[.53,.075],[.47,.13],[.375,.24],[.26,.35],[.13,.44],[.055,.47],[.075,.5],[0,.52]]
  const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),quality>1?26:14)
  const pos=g.attributes.position,uv=g.attributes.uv,rng=random(517)
  const rough=Array.from({length:pos.count},()=>rng())
  const across=profile.length,rows=pos.count/across
  for(let i=0;i<pos.count;i++){
    // The seam is one line of straw, whichever end it is counted from.
    const ring=Math.floor(i/across)%(rows-1),step=i%across,angle=ring/(rows-1)*Math.PI*2
    const lump=1+.05*Math.sin(angle*3+step*.4)+.035*Math.sin(angle*7+1.3)+.07*(rough[ring*across+step]-.5)
    pos.setXYZ(i,pos.getX(i)*lump+.03*(pos.getY(i)+.5),pos.getY(i)+(step>8?0:.02*Math.sin(angle*5+step)),pos.getZ(i)*lump)
    uv.setXY(i,uv.getX(i)*5,uv.getY(i)*2.6)
  }
  g.computeVertexNormals()
  return g
}

// Two worn stones, sunk to their waists. They share one draw with the others in
// each detail tile. The underside is buried and not drawn.
function gravel(quality){
  const positions=[],colors=[],index=[]
  const rng=random(7841)
  const rings=quality?[[1,-.14],[.96,.12],[.62,.36]]:[[1,-.12]]
  for(const [x,z,scale,sides] of [[0,0,1,quality?8:7],[.56,.22,.48,quality?6:5]]){
    const first=positions.length/3
    const rim=Array.from({length:sides},(_,i)=>[(i+rng()*.36)*2*Math.PI/sides,.42+.2*rng()])
    const lean=[(rng()-.5)*.3,(rng()-.5)*.3]
    for(const [wide,high] of rings) for(const [angle,r] of rim){
      const u=Math.cos(angle)*r*wide*(.94+.12*rng()),v=Math.sin(angle)*r*wide*.82
      positions.push(x+scale*(u+lean[0]*Math.max(0,high)),scale*(high+.1*u*wide),z+scale*(v+lean[1]*Math.max(0,high)))
      const light=high<0?.32:.72+.3*high+.12*rng()
      colors.push(light,light*.99,light*.97)
    }
    positions.push(x+scale*lean[0]*.45,.45*scale,z+scale*lean[1]*.45)
    colors.push(.95,.94,.92)
    for(let j=0;j<rings.length;j++) for(let i=0;i<sides;i++){
      const p=first+j*sides+i,q=first+j*sides+(i+1)%sides
      if(j===rings.length-1) index.push(p,first+rings.length*sides,q)
      else index.push(p,p+sides,q,q,p+sides,q+sides)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// The lid and body of each onggi share a location and a glaze. Scale the
// lid's offset with the body so it stays seated at the neck.
function dressJar(item,lid){
  const m=item[0].elements
  const rng=random(Math.round(m[12]*3929-m[14]*5167))
  const rise=.75+.4*rng()
  if(lid) m[13]*=rise
  else m[5]*=rise
  const width=.87+.13*rng()
  m[0]*=width
  m[10]*=width
  item[1]=[0x53372c,0x6b5140,0x865132,0x473432,0x825d46][Math.floor(rng()*5)]
}

// Match the roof, eave strip, posts and screens to the solid plaster shell.
// Work on the existing instances once, independent of build order or LOD.
function streetFinishes(batches,index){
  const charred=index===3||index===6
  const cells=Object.values(batches).filter(t=>Math.abs(t.x)<33 && Math.abs(t.d-32)<64)
  const houses=[]
  // The Han home uses separate walls. Match only the outer layer of joinery.
  if(index===3) houses.push({x:0,z:-.35,halfW:4,halfL:3.2,age:.54})
  for(const {groups} of cells) for(const shell of groups.plaster||[]){
    const m=shell[0].elements
    const x=m[12],z=m[14]
    if(m[0]<5 || m[10]<5 || Math.abs(x)<=4 || Math.abs(x)>=21 || Math.abs(z+32)>=64) continue
    const rng=random(Math.round(x*7713+z*3967))
    const age=rng()
    if(charred) shell[1]=new T.Color(0xe1cba6).lerp(new T.Color(0x917e72),age)
    const wood=new T.Color().setRGB(1.52-.89*age,1.28-.43*age,1.07+.13*age)
    houses.push({x,z,wood,halfW:m[0]*.5,halfL:m[10]*.5,
      pitch:rng()*.29-.16,age,light:.67+.55*rng()})
  }
  const finishes=charred?['timber','window']:['timber','window','pole','tile','pan','thatch','stalk','pottery','lid','linen']
  for(const {groups} of cells){
    for(const type of finishes){
      for(const item of groups[type]||[]){
        const m=item[0].elements
        if(type==='pole' && m[13]<4) continue
        const roofEdge=type==='pan'||type==='stalk'
        // The two roads share a few cross streets. Match each strip to
        // the inward-facing overhang, even where roof footprints overlap.
        const house=roofEdge?
          houses.find(h=>m[14]===h.z && Math.abs(h.x-Math.sign(h.x)*(h.halfW+.9)-m[12])<.001):
          houses.find(h=>Math.abs(m[12]-h.x)<h.halfW+1.1 && Math.abs(m[14]-h.z)<h.halfL+.3)
        if(!house) continue
        const {age,wood,pitch,light}=house
        if(charred){
          // Ash-grey heartwood and surviving paper share the shell's burn severity.
          if(house.x===0 && Math.abs(m[12])<house.halfW && Math.abs(m[14]-house.z)<house.halfL) continue
          if(type==='window') item[1]=new T.Color(0xd1bc96).lerp(new T.Color(0x827265),age)
          else if(m[13]>.34 && (item[1]===0x251f20 || item[1]===0x3d322c)){
            const ash=(item[1]===0x251f20 ? .084 : .138)*(1.28-.58*age)
            item[1]=new T.Color().setRGB(ash,ash,ash)
          }
        }else if(type==='timber'){
          item[1]=new T.Color(item[1]).multiply(wood)
        }else if(type==='window'){
          item[1]=new T.Color(item[1]).multiplyScalar(light)
        }else if(type==='pottery'||type==='lid'){
          // The small crocks on shelves and decks already have fitted lids.
          if(type==='lid'?m[5]>.075:m[13]===0) dressJar(item,type==='lid')
        }else if(type==='linen'){
          if(m[5]<.6) continue // Shop valance
          const rng=random(Math.round(m[14]*7693+m[12]*1489))
          const hem=.31*rng()
          m[5]-=hem
          m[13]+=hem*.5
          item[1]=[0x536672,0x904f33,0xc0ae8d,0x405257][Math.floor(rng()*4)]
        }else if(type==='pole'){
          // The straw ridge roll sits on top of the crown.
          if(m[12]===house.x && m[14]===house.z) m[13]+=pitch*1.18
        }else{
          const straw=type==='thatch'||type==='stalk'
          // Keep the bottom of the eave on the fascia as the pitch changes.
          m[5]+=pitch
          m[13]+=pitch*(straw?.18:.095)
          const fresh=straw?0xe0b36d:0x687080
          const worn=straw?0x9e8967:0x989084
          item[1]=new T.Color(fresh).lerp(new T.Color(worn),age)
        }
      }
    }
  }
}

export class Art {
  constructor(scene,index,textures,quality,place){
    this.scene=scene
    this.year=scene.userData.year=almanac(index,place)
    scene.userData.quality=quality
    this.clearings=new Clearings()
    this.index=index
    this.tex=textures
    this.fires=[]
    this.steam=[]
    this.chimneys=[]
    this.signs=[]
    this.wind={value:0}
    this.evening={value:false}
    // How dark it is, 0 to 1, and how far the next day has come.
    this.night={value:0}
    this.dawn={value:0}
    this.overcast={value:0}
    this.batches={}
    this.grass={positions:[],colors:[],indices:[],floors:[],wild:[]}
    this.bladeTint=new T.Color()
    this.rng=random(628)
    const [zenith,low,mist,ground,sun,ambient,strength,density]=looks[index]
    scene.fog=new T.FogExp2(mist,density)
    scene.background=new T.Color(index===2?low:zenith)
    const floorShape=index===2?new T.PlaneGeometry(13,44):new T.PlaneGeometry(1200,1200,32,32)
    const uv=floorShape.attributes.uv
    for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*285,uv.getY(i)*285)
    this.wetness={value:0}
    this.ripple={value:0}
    this.screenReflections={value:quality>0}
    if(index>=3) scene.userData.rainCover=rainCover()
    const earth=index===2?null:groundMaterial({
      index,quality,textures,spacing,wetness:this.wetness,ripple:this.ripple,evening:this.evening,
      screenReflections:this.screenReflections,rain:scene.userData.rainCover,cover:this.year.cover
    })
    const floor=new T.Mesh(floorShape,index===2?sharedFloorLight(prisonFloor(textures,quality),this.painted={value:quality?0:1}):earth)
    floor.rotation.x=-Math.PI/2
    floor.position.set(0,-.015,index===2?-17:-35)
    floor.receiveShadow=true
    scene.add(floor)
    this.floor=floor
    this.earth=earth
    if(index!==2){
      this.sky=sky(index,scene,this.evening,this.night,this.dawn,this.overcast)
      scene.add(this.sky)
      this.road()
    }
    const light=new T.DirectionalLight(sun,strength)
    const altitude=[.38,.636,0,.17,.353,.405,.307][index]
    const angle=this.sky?.rotation.y
    this.sunDirection=index===2?new T.Vector3(-24,27,-30):new T.Vector3(-Math.sin(angle),Math.tan(altitude),-Math.cos(angle)).multiplyScalar(40)
    light.target.position.set(0,0,-16)
    light.position.copy(light.target.position).add(this.sunDirection)
    // The sun comes first: shading.js gives the first directional light the
    // shadow maps. Its sky, ground and room light come from sunlight.js. Only
    // the prison, which has no sky, keeps a plain fill.
    scene.add(light,light.target)
    this.sun=light
    if(index===2){
      const vault=new T.HemisphereLight(ambient,0x4b3832,.95)
      const fill=new T.DirectionalLight(0xbdd1ec,.27)
      fill.position.set(3,3,5)
      scene.add(vault,fill)
      // Past the yard wall there is weather again, the same as everywhere else.
      const soil=new T.Mesh(new T.PlaneGeometry(420,420),groundMaterial({
        index,quality,textures,spacing,wetness:this.wetness,ripple:this.ripple,evening:this.evening,
        screenReflections:this.screenReflections,cover:this.year.cover
      }))
      const at=soil.geometry.attributes.uv
      for(let i=0;i<at.count;i++) at.setXY(i,at.getX(i)*100,at.getY(i)*100)
      soil.rotation.x=-Math.PI/2
      soil.position.set(0,-.024,-60)
      soil.receiveShadow=true
      const dome=sky(index,scene,this.evening,{value:1},{value:0},this.overcast,3)
      dome.rotation.y=.675
      dome.position.set(0,0,-60)
      dome.onBeforeRender=()=>dome.userData.update(.03)
      scene.add(soil,dome)
    }else scene.add(this.ambient=new T.AmbientLight(0xf0e2d0,0))
    this.quality=quality
    // Low and the first-person hands read the chapter grade from here.
    scene.userData.air={clock:0,look:index,evening:false,night:0,dawn:0,sunlight:1}
    scene.onBeforeRender=renderer=>{
      renderer.toneMappingExposure=scene.userData.air.look+.5
    }
  }
  // One stretch of the river, a district long.
  river(d){
    this.wetland=true
    fringe(this,d)
  }
  road(){
    const rand=this.rng,from=this.grass.indices.length
    for(let j=0;j<3200;j++){
      const x=rand()*26-13,d=rand()*86-5
      if(d<4&&Math.abs(x)<4) continue
      const s=rand()**3
      if(j%4===0) this.shape('gravel',x,-.014,d,.22*s,.125*s,.19*s,j%3?0xb8a488:0xd0b9a1,x+d)
      if(Math.abs(x)>2+rand()*3 && this.index!==1) {
        const h=(.12+s*.29)*(this.index===3?.33:1)
        for(let k=0;k<6;k++) this.blade(x+rand()*.27,d+rand()*.26,h*rand()+.067)
      }
    }
    this.grass.wild.push([from,this.grass.indices.length])
    // The ground shader supplies the mottling. Use the same four draws per
    // patch for loose stone along the lane so subsequent seeds stay aligned.
    for(let i=0;i<160;i++){
      const x=(i%2?1:-1)*(1.32+rand()*1.86),d=rand()*80
      const size=.034+rand()*.103,yaw=rand()*6.28
      if(d>4) this.shape('gravel',x,-.014,d,size,.32*size,.87*size,0xbdac88,yaw)
    }
    for(let i=0;i<2300;i++){
      const x=rand()*21-10.5,d=rand()*79
      if(d<4&&Math.abs(x)<4) continue
      const w=.024+rand()**2*.101,l=.021+rand()*.056,yaw=rand()*6
      const loose=Math.abs(x)>1.68
      if(!loose && i%3 || loose && i%2) continue
      this.shape('gravel',x,-.014,d,w,w*(loose?.46:.24),l,[0xa2967f,0xc7b393,0x8d7e6f][i%3],yaw)
    }
  }
  blade(x,d,h,crop=false,floor=0){
    const {positions,colors,indices,floors}=this.grass
    const start=positions.length/3
    // On a hillside the wind still has to know how tall a blade is.
    if(floor) for(let i=0;i<5;i++) floors[start+i]=floor
    const angle=this.rng()*Math.PI*2
    const dx=Math.cos(angle),dz=Math.sin(angle)
    const spread=.5+.5*Math.sin(x*73+d*91)
    const width=.0031+.0043*spread
    const base=floor+(crop?.077:-.022)
    const reach=h*(.16+spread*.48)
    const mid=h*.61+base
    positions.push(
      x-dz*width,base,-d+dx*width,x+dz*width,base,-d-dx*width,
      x+dx*reach*.29-dz*width*.61,mid,-d+dz*reach*.29+dx*width*.61,
      x+dx*reach*.29+dz*width*.61,mid,-d+dz*reach*.29-dx*width*.61,
      x+dx*reach,base+h*(1-.19*spread),-d+dz*reach
    )
    indices.push(start,start+1,start+2,start+1,start+3,start+2,start+2,start+3,start+4)
    const dry=crop||this.index===4||Math.sin(x*.91-d*.41)+spread>.98
    const scorched=this.index===3||this.index===6
    const tint=this.bladeTint.setHex(scorched?0x766251:dry?0xc8ad62:0x98a45d)
    tint.multiplyScalar(.65+.39*spread)
    for(const amount of [.19,.26,.85,.69,1.23]) colors.push(tint.r*amount,tint.g*amount,tint.b*amount)
  }
  // What a fire leaves of a bed of barley.
  crop(x,d){
    const from=this.grass.indices.length
    for(let i=0;i<360;i++) this.blade(x+this.rng()*1.55-.775,d+this.rng()*12-6,(.25+this.rng()*.32)*.23,true)
    this.grass.wild.push([from,this.grass.indices.length])
  }
  fallen(x,d,size,bloom,rng){
    const {positions,colors,indices}=this.grass
    const tones=bloom?[0xffdad4,0xf4b6a6,0xffefe1]:[0xbc6731,0xe6a94a,0x7f4e2d]
    for(let i=0;i<(bloom?161:68);i++){
      const a=rng()*6.28
      const distance=size*(.29+3.8*rng()**1.4)
      const u=x+.85+Math.cos(a)*distance,z=-d+.23+Math.sin(a)*distance*.81
      const rotation=rng()*6.28
      const dx=Math.cos(rotation),dz=Math.sin(rotation)
      const r=bloom?.014+rng()*.019:.026+rng()*.043
      const first=positions.length/3
      const color=this.bladeTint.setHex(tones[i%3]).multiplyScalar(.68+.43*rng())
      for(const [along,side,lift] of [[-1,0,.26],[0,-.59,.07],[0,0,.28],[0,.61,.13],[1,0,.39]]){
        positions.push(u+r*(along*dx-side*dz),-.01+r*lift,z+r*(along*dz+side*dx))
        const shade=.96+.31*side
        colors.push(shade*color.r,shade*color.g,shade*color.b)
      }
      indices.push(first,first+1,first+2,first,first+2,first+3,first+1,first+4,first+2,first+2,first+4,first+3)
    }
  }
  tree(x,d,size,pine,bloom=false,baseY=0){
    const rng=random(Math.imul(Math.round(97*x),73856093)^Math.imul(Math.round(97*d),19349663))
    const burnt=this.index===3||this.index===6
    const autumn=this.index===4
    // Mixed stands in the mountains, with a few deciduous trees among the pines.
    if(this.index>=4 && rng()<.21) pine=false
    // The fire took the village and some of the wood behind it, not all.
    if(burnt && pine && rng()<.4) pine=false
    // Keep the lower forks along the street, clear of the eaves.
    const street=Math.abs(x)<6
    const yaw=street?(x<0?0:Math.PI)+rng()*1.06-.45:rng()*Math.PI*2
    const lean=(rng()-.5)*.24
    const width=size*(.71+rng()*.54)
    const depth=size*(.69+rng()*.56)
    const height=Math.max(street?1.21:0,size*(.84+rng()*.36))
    const bark=burnt&&!pine?0x574b45:pine?0x99684b:0x928371
    const budding=this.year.trees[0]==='bud'
    const tones=pine?[0xe8ecd8,0xfff8dc,0xd4e4dc,0xe4f0d2]:
      budding&&!bloom?[0xfff4e4,0xf6f0d8,0xffffff,0xf2ecc8]:
      bloom?[0xfff2ee,0xffffff,0xfffaf2,0xf8ece8]:
      autumn?[0xfff4e4,0xf0ead8,0xffffff,0xe4dcd0]:
      [0xf6ffd8,0xe2f4cc,0xfff4c0,0xd6e6c8]
    const spreading=!pine && rng()>.48
    const leaves=burnt?pine?0xb9b59a:0x8a7c70:tones[Math.floor(rng()*tones.length)]
    const pitch=(rng()-.5)*(street?.13:.26)
    const flowering=bloom&&this.year.blossom
    let wood=spreading?'oldBark':'bark'
    let foliage=spreading?'oldLeaves':'leaves'
    if(pine){
      foliage=rng()<.38?'oldPine':'pine'
      wood=foliage+'Bark'
    }else if(flowering) foliage=spreading?'oldBlossom':'blossom'
    // Willows keep to the water. A few stand by a well or a gate.
    else if(this.year.willow && height>1.15 && rng()<(Math.abs(x-riverX)<16?.8:.13)){
      foliage='willow'
      wood='willowBark'
    }
    this.shape(wood,x,baseY,d,width,height,depth,bark,yaw,pitch,lean)
    this.shape(foliage,x,baseY,d,width,height,depth,leaves,yaw,pitch,lean)
    if(!burnt&&!pine&&(flowering||autumn)&&Math.abs(x)<15&&d>4&&d<80){
      this.fallen(x,d,size,flowering,rng)
    }
  }
  shape(type,x,y,d,w,h,l,color,yaw=0,pitch=0,roll=0){
    // The district grid's road network is blended directly into the floor.
    if(type==='road') return this.clearings.shape(type,x,y,d,w,h,l,yaw,pitch,roll)
    // The farm and the village plots use two sizes of raised planting rows.
    if(type==='box' && ((w===1.53&&h===.26&&l===19)||(h===.09&&l===13))){
      type='furrow'
      color=this.index===3||this.index===6?0x625446:0x997e5c
    }
    if(type==='granite' && w>8 && y===0){
      const cluster=random(Math.round(21*x+193*d))
      for(let i=0;i<[15,27,47,60][this.quality];i++){
        const size=.065+cluster()**3*.63
        const u=x-Math.sign(x)*(4+cluster()*2.78)
        const v=d+cluster()*10-5
        this.shape(size>.21?'cobble':'gravel',u,-.012,v,size,size*.8,size*.93,0xb5ac99,cluster()*6.28)
      }
    }
    if(type==='coverGranite'){
      // Scatter loose chips just outside the irregular foot of the slab.
      const chips=random(Math.round(482*x+337*d))
      for(let i=0;i<[9,19,26,34][this.quality];i++){
        const angle=chips()*Math.PI*2
        const dx=Math.cos(angle),dd=Math.sin(angle)
        const radius=.459+chips()**2*.23
        const size=.04+.19*chips()**2
        const u=dx*w*radius,v=dd*l*radius
        this.shape('gravel',x+u*Math.cos(yaw)-v*Math.sin(yaw),-.014,d+u*Math.sin(yaw)+v*Math.cos(yaw),
          size,.51*size,.87*size,i%3?0x998b79:0x766959,chips()*6.28)
      }
    }
    const obj=this.transform??=new T.Object3D()
    obj.position.set(x,y,-d)
    obj.rotation.set(pitch,yaw,roll,'YXZ')
    obj.scale.set(w,h,l)
    obj.updateMatrix()
    // The whole cell block fits one tile. Keep distant bars and windows in
    // the silhouette on Low, and batch each kind of fitting across all cells.
    if(this.index===2 && type.startsWith('cell')){
      const tile=this.batches.cells??={x:0,d:17,groups:{}}
      ;(tile.groups[type]??=[]).push([obj.matrix.clone(),color])
      return
    }
    const litter=type==='rock'&&h<.13
    const tree=treeParts.has(type)
    if(!tree&&!litter) this.clearings.shape(type,x,y,d,w,h,l,yaw,pitch,roll)
    // Street trees lean out from under the eaves, with roots fixed in place.
    if(tree && Math.abs(x)<6) obj.matrix.elements[4]=-Math.sign(x)*h*(.277+.05*Math.cos(d+x))
    const trim=trimmings.has(type)
    const detail=(litter||(!tree&&Math.max(w,l,h)<1) || (type==='cone' && h<2.6) ||
      ((type==='box'||type==='timber') && Math.min(w,h,l)<.095) || (type==='pole' && w<.18))
    // Larger squares mean fewer batches, which is what a small machine runs out of first.
    const size=trim?16:detail?this.quality>1?12:24:32
    const tileX=Math.floor(x/size),tileD=Math.floor(d/size)
    const key=size+','+tileX+','+tileD
    const tile=this.batches[key]??={x:(tileX+.5)*size,d:(tileD+.5)*size,detail,trim,groups:{}}
    if(type==='granite' && w>8 && this.cliff){
      // Keep the whole wall in the tile of its lowest section.
      if(y===0){
        const profiles=tile.cliffs??=[]
        profiles.push(this.cliff)
      }
      this.cliff.layers.push({x,y,z:-d,w,h,l,yaw})
      return
    }
    const boulder=type==='rock' && h>1.5
    const group=litter?'litter':boulder?'granite':type==='rock'&&h===.48?'cobble':type
    if(group==='cobble' && h===.48) color=this.index===3||this.index===6?0x574e45:0xa09881
    ;(tile.groups[group]??=[]).push([obj.matrix.clone(),color])
  }
  shadow(x,d,w,l,a=.7){
    // mountainPass centres each 15 x 13 contact shadow on a collision
    // block, then supplies five granite sections at staggered depths.
    if(this.index===5) this.cliff=w===15 && l===13?{centerZ:-d,layers:[]}:null
    const floor=this.index===0||this.index===3
    const inside=floor && Math.abs(x)<3.8 && d<3.45 && d>-2.7
    this.shape('shade',x,inside?.026:.009,d,w,l,1,new T.Color(a,a,a),0,-Math.PI/2)
  }
  sign(x,y,d,text,w,h,yaw=0){
    this.signs.push({x,y,d,text,w,h,yaw})
  }
  // Every board in the district hangs on one sheet, so a street of shops is
  // a single draw and no lettering is uploaded while somebody walks past it.
  hangSigns(){
    if(!this.signs.length) return
    const texts=[...new Set(this.signs.map(sign=>sign.text))]
    const across=texts.length>8?4:2,down=Math.ceil(texts.length/across)
    const map=canvas(512*across,128*down,ctx=>texts.forEach((text,n)=>{
      ctx.save()
      ctx.translate(512*(n%across),128*Math.floor(n/across))
      ctx.beginPath()
      ctx.rect(0,0,512,128)
      ctx.clip()
      this.letter(ctx,text)
      ctx.restore()
    }))
    const positions=[],normals=[],uvs=[],index=[]
    for(const {x,y,d,text,w,h,yaw} of this.signs){
      const first=positions.length/3,n=texts.indexOf(text),cos=Math.cos(yaw),sin=Math.sin(yaw)
      for(const [u,v] of [[0,1],[1,1],[0,0],[1,0]]){
        positions.push(x+(u-.5)*w*cos,y+(v-.5)*h,-d-(u-.5)*w*sin)
        normals.push(sin,0,cos)
        uvs.push((n%across+u)/across,1-(Math.floor(n/across)+1-v)/down)
      }
      index.push(first,first+2,first+1,first+2,first+3,first+1)
    }
    const g=new T.BufferGeometry()
    for(const [name,values,size] of [['position',positions,3],['normal',normals,3],['uv',uvs,2]]) g.setAttribute(name,new T.Float32BufferAttribute(values,size))
    g.setIndex(index)
    const boards=new T.Mesh(g,new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0x999999}))
    boards.name='signs'
    boards.userData.localTexture=true
    this.scene.add(boards)
  }
  letter(ctx,text){
    const rng=random(417)
    ctx.fillStyle='#352720'
    ctx.fillRect(0,0,512,128)
    for(let i=0;i<1380;i++){
      ctx.fillStyle=i%2?'#d8a57020':'#140a0730'
      ctx.fillRect(rng()*512,rng()*128,5+rng()*122,.3+rng())
    }
    ctx.strokeStyle='#ac8457'
    ctx.strokeRect(5,5,502,118)
    for(const x of [19,493]) for(const y of [16,112]){
      ctx.fillStyle='#191617'
      ctx.beginPath()
      ctx.arc(x,y,5,0,Math.PI*2)
      ctx.fill()
      ctx.fillStyle='#99734d'
      ctx.fillRect(x-3,y-3,5,2)
    }
    ctx.fillStyle='#e2c78e'
    ctx.shadowColor='#100a06'
    ctx.shadowOffsetX=3
    ctx.shadowOffsetY=4
    ctx.shadowBlur=4
    ctx.textAlign='center'
    ctx.font='96px "Noto Serif KR", serif'
    ctx.fillText([...text].reverse().join(' '),256,98,488)
  }
  wire(x,y,d){
    for(let i=0;i<10;i++){
      const angle=Math.cos((i+.5)*Math.PI/10)
      this.shape('box',x,y-.64*Math.sin((i+.5)*Math.PI/10),d+i+.5,.027,.027,1.04,0x201923,0,-.2*angle)
    }
  }
  // A hillside instead of a plain. The grid is fine underfoot and coarse at the horizon.
  terrain(height){
    const {floor}=this,shape=new T.PlaneGeometry(1200,1200,200,230),{position,uv}=shape.attributes
    const spread=u=>600*(.11*u+.89*u**7)
    for(let i=0;i<position.count;i++){
      const x=spread(position.getX(i)/600),d=35+spread(position.getY(i)/600)+25
      position.setXYZ(i,x,d-35,height(x,d))
      uv.setXY(i,(x/1200+.5)*285,((d-35)/1200+.5)*285)
    }
    shape.computeVertexNormals()
    floor.geometry.dispose()
    floor.geometry=shape
  }
  glow(x,y,d,size,color,opacity){
    const obj=new T.Sprite(new T.SpriteMaterial({map:this.tex.glow,color,opacity,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}))
    obj.scale.setScalar(size)
    obj.position.set(x,y,-d)
    this.scene.add(obj)
    return obj
  }
  lamp(x,y,d,color,size=1){
    // Six lights serve every lamp. See lightLamps().
    const light=(this.lamps?.length??0)<6?new T.PointLight(color,7,7):null
    light?.position.set(x,y,-d)
    if(light) this.scene.add(light)
    const halo=this.glow(x,y,d,.74,color,.42)
    const pool=this.glow(x,y-.17,d,2.25,color,.14)
    const bulb=new T.Mesh(new T.SphereGeometry(.079,16,10),new T.MeshBasicMaterial({color:0xffedb2}))
    bulb.scale.set(size,1.29*size,size)
    bulb.position.set(x,y,-d)
    this.scene.add(bulb)
    this.lamps??=[]
    this.lamps.push({x,d,light,bulb,halo,pool})
  }
  finish(){
    this.hangSigns()
    const charred=this.index===3||this.index===6
    if(this.index<2 || charred) streetFinishes(this.batches,this.index)
    const potProfile=[[.29,0],[.33,.04],[.46,.32],[.5,.56],[.43,.81],[.32,.9],[.35,.98],[.31,1],[.3,.94],[0,.78]]
    const trayProfile=[[.34,0],[.475,.75],[.5,.96],[.47,1],[.39,.21],[0,.19]]
    const turn=(profile,segments)=>new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),segments)
    const bowlProfile=[[.182,0],[.201,.034],[.201,.11],[.344,.265],[.445,.56],[.498,.939],
      [.5,.988],[.493,1],[.474,.986],[.462,.841],[.395,.53],[.272,.308],[.15,.248],[0,.235]]
    const bottleProfile=[[.236,0],[.27,.04],[.49,.28],[.495,.47],[.416,.602],[.182,.71],
      [.165,.91],[.202,.95],[.198,1],[.147,1],[.134,.933],[0,.819]]
    const jarLid=[[.48,0],[.5,.39],[.221,.674],[.217,.96],[.176,.81],[0,.81]]
    const weeps=Object.values(this.batches).some(({groups})=>groups.willow)
    function treeShapes(quality){
      const deciduous=crown(crowns.leaves,quality),evergreen=crown(crowns.pine,quality)
      const spreading=crown(crowns.oldLeaves,quality),oldPine=crown(crowns.oldPine,quality)
      const willow=weeps?crown(crowns.willow,quality):null
      return {
        bark:deciduous.bark,pineBark:evergreen.bark,leaves:deciduous.foliage,pine:evergreen.foliage,
        oldPineBark:oldPine.bark,oldPine:oldPine.foliage,...(willow?{willowBark:willow.bark,willow:willow.foliage}:{}),
        oldBark:spreading.bark,oldLeaves:spreading.foliage,blossom:deciduous.foliage,oldBlossom:spreading.foliage
      }
    }
    const trees=treeShapes(this.quality)
    const distant=this.quality?treeShapes(0):{}
    const geometries={
      bowl:turn(bowlProfile,this.index===2?12:24),porcelain:turn(bowlProfile,this.quality===0?14:22),
      bottle:turn(bottleProfile,14),lid:turn(jarLid,10),
      fish:turn([[.488,0],[.143,.133],[.291,.297],[.441,.504],[.5,.66],
        [.465,.793],[.399,.879],[.274,.964],[0,1]],8),
      herb:new T.PlaneGeometry(),slate:new T.PlaneGeometry(),scroll:new T.PlaneGeometry(),mat:new T.PlaneGeometry(),
      rice:serving(false),broth:serving(true),kimchi:pickledCabbage(),quilt:paddedCloth(),
      ring:new T.TorusGeometry(.423,.067,4,10),
      scallion:new T.TorusGeometry(.365,.134,4,10),
      brass:new T.SphereGeometry(.5,8,5),
      window:new T.BoxGeometry(),brick:new T.BoxGeometry(),
      tent:tentPanel(false),tentEnd:tentPanel(true),
      foundation:new T.BoxGeometry(),awning:awning(),shortAwning:awning(true),
      pottery:turn(potProfile,this.quality>1?28:this.quality?18:12),basket:turn(trayProfile,12),
      box:new T.BoxGeometry(),pole:new T.CylinderGeometry(.5,.47,1,this.quality>1?11:8),
      cone:new T.ConeGeometry(.5,1,8),rick:rick(this.quality),rock:new T.IcosahedronGeometry(.5),fruit:new T.SphereGeometry(.5,6,4),
      litter:new T.OctahedronGeometry(.5),shade:new T.PlaneGeometry(),
      furrow:furrow(this.quality),gravel:gravel(this.quality>1?this.quality:0),water:new T.BoxGeometry(),linen:hangingCloth(),
      ...trees,
      pan:roofEdge(false),stalk:roofEdge(true),tile:hipRoof(false),thatch:hipRoof(true)
    }
    const mat=new T.MeshLambertMaterial({map:this.tex.grain,flatShading:true})
    const paper=this.paper=new T.MeshLambertMaterial({map:this.tex.paper})
    if(this.quality>0){
      paper.bumpMap=this.tex.paper
      paper.bumpScale=-.009
    }
    paper.customProgramCacheKey=()=>'paper'+this.index
    paper.onBeforeCompile=shader=>{
      shader.uniforms.hanji={value:this.tex.hanji}
      if(charred) shader.uniforms.firewear={value:this.tex.firewear}
      shader.vertexShader=streetExterior+'varying vec3 screen; varying vec2 sheet;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        screen=vec3(uv,fract(dot(instanceMatrix[3].xyz,vec3(.972,5.13,.357))));
        sheet=uv*vec2(max(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz)),length(instanceMatrix[1].xyz))+screen.z*7.;
        float style=mod(floor(dot(instanceMatrix[3].xz,vec2(11.3,7.1))),3.);
        ${this.index<2?`
          if(streetExterior() && instanceMatrix[1].y>1.8 && screen.z>.74) style=3.;
        `:''}
        vMapUv.x=(style+.003+.994*uv.x)/4.;
        #ifdef USE_BUMPMAP
          vBumpMapUv=vMapUv;
        #endif
      `)
      shader.fragmentShader='varying vec3 screen; varying vec2 sheet; uniform sampler2D firewear,hanji;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        // Long mulberry fibres, seen on the face and again against the light.
        vec3 pulp=texture2D(hanji,sheet*1.35).rgb;
        float isPaper=smoothstep(.2,.45,sampledDiffuseColor.g);
        diffuseColor.rgb*=mix(1.,.62+.5*pulp.r,isPaper);
      `).replace('#include <opaque_fragment>',`
        // An occasional patched pane and the shadow of a brace behind it.
        float stain=sin(screen.y*13.+screen.z*61.)*.31+sin(screen.x*25.+screen.z*12.)*.16;
        float shade=1.-smoothstep(.028,.113,abs(screen.y-screen.z*.41-screen.x*.33));
        float mend=step(.84,screen.z)*step(abs(screen.x-.248),.076)*step(abs(screen.y-.337),.065);
        float fade=smoothstep(.14,.64,screen.y+.051*stain);
        float occlusion=mix(.67,1.,fade)*(.78+.22*screen.z)-.14*shade-.12*mend;
        // Transmitted daylight through the thin paper between the slats.
        float daylight=smoothstep(.23,.76,diffuseColor.r);
        daylight*=mix(1.,.35+1.05*pulp.g,isPaper);
        outgoingLight+=diffuseColor.rgb*daylight*throughPaper(geometryPosition,geometryNormal);
        ${charred?`
          // Hanji burns away before the heavier lattice and meeting stiles.
          // Keep an opaque, soot-dark backing at the existing collision plane.
          vec3 damage=texture2D(firewear,screen.xy*vec2(.83,.71)+screen.z*vec2(3.9,2.7)).rgb;
          float heat=damage.g+.31*screen.y+.32*screen.z-.26*vColor.r;
          float paperMask=smoothstep(.12,.29,sampledDiffuseColor.g);
          float stile=1.-smoothstep(.026,.05,min(min(screen.x,1.-screen.x),abs(screen.x-.5)));
          float tear=heat-.24*(1.-paperMask)-.29*stile;
          float feather=clamp(fwidth(heat),.019,.14);
          float edge=smoothstep(.61,.71,tear);
          float gone=smoothstep(.72-feather,.72+feather,tear);
          vec3 ash=mix(vec3(.9,.97,1.08),vec3(.39,.17,.075),edge);
          outgoingLight*=ash*(.62+.71*damage.b)*(1.-.66*smoothstep(.38,.83,heat));
          // Ragged ash fringe and the snapped ends of the slats catch light.
          outgoingLight+=vec3(.018,.015,.012)*smoothstep(.66,.71,tear)*damage.b;
          outgoingLight=mix(outgoingLight,vec3(.005,.005,.006)*damage.b,gone);
        `:''}
        outgoingLight*=occlusion;
        #include <opaque_fragment>
      `)
    }
    const awningCloth=canopyFabric(this.tex.linen)
    const shade=new T.MeshBasicMaterial({map:this.tex.glow,transparent:true,color:0x18110b,opacity:.67,depthWrite:false})
    const chips=pebbleMaterial({quality:this.quality,index:this.index,tex:this.tex,wetness:this.wetness})
    const bed=new T.MeshLambertMaterial(charred?{map:this.tex.ground_burnt,color:new T.Color(2.4,2.3,2.2)}:{map:this.tex.ground_loam,color:new T.Color(1.9,2.05,2.3)})
    bed.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vec3 point=(instanceMatrix*vec4(position,1.)).xyz;
        vMapUv=vec2(point.x,-point.z)*.52;
        crest=clamp(position.y+.5,0.,1.2);
        spot=point.xz;
      `)
      shader.vertexShader='varying float crest;\nvarying vec2 spot;\n'+shader.vertexShader
      // Dry and pale on the crests, damp and dark in the channels.
      shader.fragmentShader='varying float crest;\nvarying vec2 spot;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 far=texture2D(map,vMapUv*.31+.37).rgb;
        diffuseColor.rgb*=(.5+.62*smoothstep(.1,1.05,crest))*(.62+1.9*far.g);
        diffuseColor.rgb*=.9+.13*sin(spot.x*.9+spot.y*.23)*sin(spot.y*.61-spot.x*.17);
      `)
    }
    const water=new T.MeshPhongMaterial({map:this.tex.dirt,specular:0xa7becd,shininess:12})
    water.onBeforeCompile=shader=>{
      shader.uniforms.ripple=this.ripple
      shader.fragmentShader='uniform float ripple;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 drift=vec2(sin(vMapUv.y*26.+ripple)*.014,ripple*.17);
        diffuseColor.rgb*=.88+.55*texture2D(map,vMapUv*vec2(.14,.8)+drift).rgb;
      `)
    }
    // Trees in the camp stand bare until the thaw, when Season opens the buds.
    const {trees:spraysOf}=this.year,winter=spraysOf.length>1
    this.scene.userData.spring={value:winter?0:1}
    const spray=(name,later)=>foliageMaterial({quality:this.quality,map:this.tex['spray_'+name],later:later&&this.tex['spray_'+later],
      wind:this.wind,spring:this.scene.userData.spring,wetness:this.wetness,key:name,petals:/blossom|shrubs/.test(name)?2:1})
    const leaves=spray(...spraysOf)
    const pine=spray('pine')
    const blossom=this.year.blossom?spray('blossom'):leaves
    const willow=this.year.willow&&weeps?spray('willow'):leaves
    this.scene.userData.shrub=this.year.shrubs==='flower'?spray('shrubs'):leaves
    const foliage=map=>new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.225,alphaToCoverage:this.quality>0})
    const vines=this.index===5&&this.quality?foliage(this.tex.vines??=cliffPlants()):null
    const trailer=vines?trailingSpray():null
    const fabric=new T.MeshLambertMaterial({map:this.tex.linen,side:T.DoubleSide,color:0xffffff})
    for(const material of [fabric,vines]){
      if(!material) continue
      const cloth=material===fabric
      const trailing=material===vines
      material.customProgramCacheKey=()=>cloth?'drying':trailing?'vines':'canopy'
      material.onBeforeCompile=shader=>{
        shader.uniforms.wind=this.wind
        shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vec3 world=(instanceMatrix*vec4(position,1.)).xyz;
          float breeze=sin(wind+world.x*.8+world.z*.51);
          float pulse=.66+.33*sin(wind*.36+world.x*.11);
          ${cloth?'transformed.z+=(.5-position.y)*(4.*breeze*pulse+2.*sin(14.*position.x+wind));':`
            float bend=${trailing?'1.-uv.y':'fract(uv.y*2.)'};
            float flutter=sin(wind*2.4+world.y*3.9+world.z*4.8);
            vec2 motion=vec2(breeze*.108+flutter*.028,flutter*.037);
            transformed.xz+=bend*pulse*(motion*mat2(normalize(instanceMatrix[0].xz),normalize(instanceMatrix[2].xz)));
            transformed.y+=bend*flutter*.029;
          `}
        `)
        if(cloth) return
        shader.fragmentShader=shader.fragmentShader
          .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')
          .replace('#include <map_fragment>',`
            #include <map_fragment>
            diffuseColor.rgb/=max(.51,diffuseColor.a);
          `)
          .replace('#include <opaque_fragment>',`
            float skyLight=${trailing?'vMapUv.y':'fract(vMapUv.y*2.)'};
            float transmission=pow(max(0.,dot(normalize(-vViewPosition),directionalLights[0].direction)),4.);
            outgoingLight+=diffuseColor.rgb*sunSeen*directionalLights[0].color*(.02+.03*skyLight+transmission*(.05+.13*skyLight));
            #include <opaque_fragment>
          `)
      }
    }
    const bowl=new T.MeshPhongMaterial({map:this.tex.grain,specular:0x9d9283,shininess:29})
    const brass=new T.MeshPhongMaterial({map:this.tex.grain,specular:0xf9d89e,shininess:38})
    // Ask for a scan only if something in this chapter wears it.
    const scan=(name,...types)=>Object.values(this.batches).some(({groups})=>types.some(type=>groups[type]))?this.tex[name]:this.tex.grain
    const ware=(map,shine,specular)=>new T.MeshPhongMaterial({
      map,normalMap:map.userData.relief??null,specular,shininess:shine
    })
    const porcelain=ware(scan('porcelain','porcelain','bottle'),39,0x827f74)
    const rice=ware(scan('rice','rice'),24,0x514938)
    rice.normalScale.setScalar(1.35)
    const broth=ware(scan('broth','broth'),38,0xe1bb8a)
    broth.normalScale.setScalar(1.28)
    // Occlusion around the inside wall and warmer, translucent chilli oil.
    broth.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float rim=smoothstep(.34,.5,length(vMapUv-.5));
        diffuseColor.rgb*=vec3(.83,.58,.45)*(1.-.54*rim);
      `)
    }
    const kimchi=ware(scan('broth','kimchi'),23,0x9f6246)
    kimchi.vertexColors=true
    kimchi.side=T.DoubleSide
    const fish=ware(scan('fish','fish'),13,0x302e27)
    const woven=ware(scan('mat','mat'),6,0x151109)
    woven.side=T.DoubleSide
    this.tex.ink.colorSpace=this.tex.slate.colorSpace=T.SRGBColorSpace
    const slate=new T.MeshLambertMaterial({map:this.index===3?this.tex.rememberedSlate:this.tex.slate})
    const scroll=new T.MeshLambertMaterial({map:this.tex.ink})
    const herb=new T.MeshLambertMaterial({map:this.tex.herbs})
    herb.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        float col=mod(floor(instanceMatrix[3].z/.292),8.);
        float row=mod(floor(instanceMatrix[3].y/.233),4.);
        vMapUv=(vec2(row,col)+.02+.96*uv)/vec2(4.,8.);
      `)
    }
    const quilt=ware(scan('quilt','quilt'),9,0x1b1511)
    const finish={
      quality:this.quality,index:this.index,tex:this.tex,charred,
      wetness:this.wetness,evening:this.evening,rain:this.scene.userData.rainCover
    }
    const timber=timberMaterial(finish),plaster=clayMaterial(finish)
    const bark=barkMaterial(finish,this.tex.zelkova,false),pineBark=barkMaterial(finish,this.tex.bark,true)
    // Planed edges are for those who can afford them: they are the largest single cost in a street.
    const sawn=this.quality>1?chamfered():geometries.box
    for(const type of ['timber','plaster','foundation','brick']) geometries[type]=sawn
    // The stone is projected in world space. Weld the UV seams before
    // deforming the rock so the ridge normals continue across facets.
    const rockShape=new T.IcosahedronGeometry(.5,this.quality>=2?4:3)
    rockShape.deleteAttribute('uv')
    rockShape.deleteAttribute('normal')
    const outcrop=mergeVertices(rockShape)
    const vertices=outcrop.attributes.position
    for(let i=0;i<vertices.count;i++){
      const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i)
      const plane=22*x+8*y-16*z
      const split=.116*Math.exp(-Math.abs(Math.sin(plane*.41))*5)
      const ridge=1.03+.081*Math.cos(x*18+z*7)+.087*Math.sin(z*32-y*4)-split
      const slope=Math.min(.39,y)+.056*Math.sin(z*22+x*4)-.11*x
      vertices.setXYZ(i,x*ridge+y*.13,slope,z*ridge)
    }
    outcrop.computeVertexNormals()
    geometries.granite=outcrop
    geometries.cobble=new T.IcosahedronGeometry(.5,1)
    if(this.index>=4) geometries.coverGranite=coverGranite()
    for(const stone of [outcrop,geometries.cobble]){
      const values=new Float32Array(stone.attributes.position.count).fill(1.44)
      stone.setAttribute('exposure',new T.BufferAttribute(values,1))
    }
    const granite=new T.MeshPhongMaterial({map:scan('cliff','granite','cobble','coverGranite'),specular:0x6a6a6a,shininess:19})
    if(this.index>=4){
      // Linear data. Green carries cavity shading, red and blue the two
      // slopes of the same fracture field. Reuse it across mountain scenes.
      const cut=this.tex.fracture??=new T.TextureLoader().load('/surfaces/fracture.webp')
      cut.wrapS=cut.wrapT=T.RepeatWrapping
      granite.defines={MOUNTAIN:1,DETAIL:this.quality>=2?1:0}
    }
    granite.onBeforeCompile=shader=>{
      shader.uniforms.weathering={value:this.tex.weathering}
      shader.uniforms.lichen={value:this.tex.ground_turf}
      shader.uniforms.fracture={value:this.tex.fracture}
      if(this.index>=4){
        shader.uniforms.crag={value:this.tex.crag}
        shader.uniforms.cragNormal={value:this.tex.crag.userData.relief}
      }
      shader.uniforms.wetness=this.wetness
      shader.vertexShader=`
        varying vec3 cliffPoint;
        varying float openSky;
        attribute float exposure;
      `+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          cliffPoint=(instanceMatrix*vec4(position,1.)).xyz;
        #else
          cliffPoint=position;
        #endif
        openSky=exposure;
      `)
      shader.fragmentShader=`
        uniform sampler2D weathering,lichen,fracture,crag,cragNormal;
        uniform float wetness;
        varying vec3 cliffPoint;
        varying float openSky;
      `+shader.fragmentShader
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        // Three continuous projections share weights for albedo and relief.
        vec3 surface=inverseTransformDirection(normalize(vNormal),viewMatrix);
        vec3 weight=surface*surface;
        weight*=weight;
        weight/=dot(weight,vec3(1.));
        vec3 p=cliffPoint*.43;
        vec2 stainUV=vec2(p.x+p.z,p.y+.21*p.z);
        vec3 stain=texture2D(weathering,stainUV*.22).rgb;
        float fleck=texture2D(weathering,stainUV*1.97).g;
        #ifdef MOUNTAIN
          p+=.118*(stain-.5);
        #endif
        vec2 sideUV=p.zy;
        vec2 topUV=vec2(p.x,-p.z);
        vec2 faceUV=p.xy;
        vec3 stone=texture2D(map,sideUV).rgb*weight.x
          +texture2D(map,topUV).rgb*weight.y+texture2D(map,faceUV).rgb*weight.z;
        float gloss=.05+.12*wetness;
        #ifdef MOUNTAIN
        // A photographed cliff supplies the courses, ledges and open joints at
        // six metres a tile. The local rock remains as the close detail.
        vec2 sideCrag=sideUV*.37+vec2(.13,.4),faceCrag=faceUV*.37;
        vec4 bluff=(texture2D(crag,sideCrag)*weight.x+texture2D(crag,faceCrag)*weight.z)/max(.001,weight.x+weight.z);
        float sheer=1.-smoothstep(.3,.8,weight.y);
        stone*=mix(vec3(1.),bluff.rgb*3.3,sheer*.86);
        #if DETAIL
          float close=1.-smoothstep(3.,11.,length(vViewPosition));
          if(close>0.){
            vec3 grain=texture2D(map,sideUV*4.7).rgb*weight.x+texture2D(map,topUV*4.7).rgb*weight.y+texture2D(map,faceUV*4.7).rgb*weight.z;
            stone*=mix(vec3(1.),.45+grain*1.9,close*.8);
          }
        #endif
        // Coarser joints cross the grain of the local rock. Darken damp
        // channels and let moss collect on shelves and in protected cuts.
        vec3 sideCut=texture2D(fracture,sideUV*.35).rgb;
        vec3 topCut=texture2D(fracture,topUV*.35+.28).rgb;
        vec3 faceCut=texture2D(fracture,faceUV*.35+.51).rgb;
        float cavity=dot(weight,vec3(sideCut.g,topCut.g,faceCut.g));
        float grit=fleck-.5+.74*(stone.g-.31);
        float foot=1.-smoothstep(.025,.58,cliffPoint.y+.35*grit+.33*(stain.r-.5));
        float growth=.29*surface.y+.42*stain.g+.32*grit+.19*foot-.15*(cavity-.72);
        float moss=smoothstep(.34,.48,growth);
        vec3 cover=texture2D(lichen,stainUV*1.37).rgb;
        vec3 oxide=mix(vec3(.83,.93,1.03),vec3(1.22,1.03,.86),smoothstep(.26,.8,stain.r+grit*.49));
        vec3 rock=stone*oxide*(1.07+1.18*stain.b-.43*wetness);
        vec3 patina=mix(rock,cover*vec3(1.34,1.59,1.44),moss*.79);
        float shelter=.26+.98*cavity;
        diffuseColor.rgb=patina*shelter*openSky*(.93-.49*foot);
        // Water runs down the open faces and leaves the moss matt.
        float seepage=smoothstep(.5,.8,texture2D(weathering,stainUV*vec2(.9,.12)).g+.2*stain.r);
        diffuseColor.rgb*=1.-.4*seepage*wetness*sheer;
        gloss=(.05+.2*(1.-(bluff.a-.4)/.6)+wetness*(.17+.5*seepage))*(1.-.85*moss)*cavity;
        #else
        float band=sin(14.*(p.y+.25*p.x-.18*p.z)+5.*stain.r+fleck);
        float seam=smoothstep(.83,1.,band)*smoothstep(.25,.69,stain.g);
        float foot=1.-smoothstep(.0,.52,cliffPoint.y+.26*(fleck-.5));
        vec3 rock=stone*(1.28+.91*stain.b-.62*seam-.43*wetness);
        float growth=.27*surface.y+.45*stain.g+.22*fleck+.19*foot;
        float moss=smoothstep(.49,.66,growth+.34*(stone.g-.25));
        vec3 cover=texture2D(lichen,stainUV*1.37).rgb;
        vec3 patina=mix(rock,cover*vec3(1.47,1.63,1.26),moss*.83);
        diffuseColor.rgb=sqrt(diffuseColor.rgb)*patina*(.86-.53*foot);
        #endif
      `).replace('#include <specularmap_fragment>','float specularStrength=gloss;').replace('#include <normal_fragment_maps>',`
        vec2 nx=texture2D(normalMap,sideUV).xy*2.-1.;
        vec2 ny=texture2D(normalMap,topUV).xy*2.-1.;
        vec2 nz=texture2D(normalMap,faceUV).xy*2.-1.;
        #ifdef MOUNTAIN
          nx+=1.15*sheer*(texture2D(cragNormal,sideCrag).xy*2.-1.);
          nz+=1.15*sheer*(texture2D(cragNormal,faceCrag).xy*2.-1.);
          nx+=.82*(sideCut.rb-.5);
          ny+=.82*(topCut.rb-.5);
          nz+=.82*(faceCut.rb-.5);
        #endif
        vec3 bump=vec3(0.,nx.y,nx.x)*weight.x+vec3(ny.x,0.,-ny.y)*weight.y+vec3(nz,0.)*weight.z;
        bump-=surface*dot(bump,surface);
        normal=normalize(mat3(viewMatrix)*(surface+bump*(1.18-.51*moss)));
      `).replace('#include <opaque_fragment>',`
        #ifdef MOUNTAIN
          float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          float damp=wetness*(1.-moss*.87)*smoothstep(.33,.83,cavity);
          outgoingLight+=vec3(.021,.031,.042)*damp*rim*rim*smoothstep(-.6,.47,surface.y);
        #endif
        #include <opaque_fragment>
      `)
    }
    for(const surface of [granite,bed]){
      surface.normalMap=surface.map.userData.relief
      surface.normalScale.setScalar(surface===granite?1.45:.72)
      const project=surface.onBeforeCompile
      surface.customProgramCacheKey=()=>project.toString()
      surface.onBeforeCompile=shader=>{
        project(shader)
        shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',
          '#include <color_vertex>\nvNormalMapUv=vMapUv;')
      }
    }
    const wear=this.index<2?this.tex.weathering:null
    const coverTiles=this.quality>1?tileMaterial(finish,true):null
    const looseStraw=this.quality>1?thatchMaterial(finish,true):null
    const tile=tileMaterial(finish),thatch=thatchMaterial(finish)
    const foundation=stoneMaterial(finish,this.tex.foundation,{scale:'.42',mean:'.47,.442,.394',bump:1.35})
    const brick=stoneMaterial(finish,scan('brick','brick'),{scale:'.52',mean:'.439,.206,.154',mortar:1,bump:1})
    const pottery=onggiMaterial(finish)
    const basket=basketMaterial(finish)
    const fruit=new T.MeshPhongMaterial({map:this.tex.grain,specular:0x262014,shininess:12})
    fruit.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float dimple=smoothstep(.849,.955,vMapUv.y);
        float mottled=texture2D(map,vMapUv*vec2(.312,.216)).r;
        diffuseColor.rgb*=(.68+.4*mottled)*(.63+.6*vMapUv.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.089,.067,.014),dimple);
      `)
    }
    const pane=new T.MeshPhongMaterial({map:this.tex.grain,specular:0x55585c,shininess:86})
    pane.onBeforeCompile=shader=>{
      shader.uniforms.dayLeft=daylight
      shader.fragmentShader='uniform float dayLeft;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float highlight=smoothstep(-.15,.49,ray.y+.28*vMapUv.y-.13);
        outgoingLight+=vec3(.069,.086,.108)*highlight*dayLeft;
        #include <opaque_fragment>
      `)
    }
    const paint=new T.MeshLambertMaterial({map:this.tex.paint})
    geometries.paint=geometries.pane=geometries.box
    if(this.index===6) geometries.floe=iceFloe()
    geometries.lantern=geometries.pole
    const lantern=new T.MeshLambertMaterial({map:this.tex.grain,emissive:0xff9441,emissiveIntensity:1.35})
    const edge=map=>{
      const trim=new T.MeshLambertMaterial({map,side:T.DoubleSide,vertexColors:true})
      if(wear) trim.onBeforeCompile=shader=>{
        // Vary the darkened ends in small groups along the drip line.
        shader.vertexShader=streetExterior+shader.vertexShader.replace('#include <color_vertex>',`
          #include <color_vertex>
          if(streetExterior()){
            vec2 origin=instanceMatrix[3].xz;
            vec2 offset=fract(origin*vec2(2.37,.17));
            vMapUv+=offset;
            float course=position.x*64.+offset.y*61.;
            float wet=sin(course)*.21+sin(course*.39)*.25;
            vColor.rgb*=1.+vec3(1.,.92,.78)*wet;
          }
        `)
      }
      return trim
    }
    const straws=new T.MeshLambertMaterial({map:this.tex.straw,normalMap:this.tex.straw.userData?.relief??null,side:T.DoubleSide})
    const surfaces={
      coverGranite:granite,
      pan:edge(this.tex.giwa),stalk:edge(this.tex.straw),lantern,
      tent:awningCloth,tentEnd:awningCloth,fish,herb,slate,scroll,mat:woven,brass,ring:brass,
      porcelain,bottle:porcelain,broth,scallion:bowl,kimchi,rice,quilt,lid:pottery,
      paint,pane,fruit,pottery,basket,foundation,awning:awningCloth,shortAwning:awningCloth,window:paper,brick,tile,thatch,
      blossom,oldBlossom:blossom,oldPine:pine,oldPineBark:pineBark,willow,pole:poleMaterial(finish),willowBark:bark,...this.index===6&&{floe:iceMaterial()},
      shade,furrow:bed,rick:straws,gravel:chips,water,linen:fabric,leaves,pine,bowl,bark,pineBark,oldBark:bark,oldLeaves:leaves,timber,plaster,granite,cobble:granite
    }
    if(this.index===4){
      campFinishes(geometries,surfaces,this.tex)
    }
    // Thin details already sit on a casting roof, façade or piece of furniture.
    const sheltered=new Set([paper,pane,paint,fruit,rice,broth,kimchi,porcelain,brass,fish,quilt,bowl,slate,herb,scroll,woven])
    if(this.index===2){
      prisonFinishes(geometries,surfaces,this.tex,canvas,this.quality)
      this.shafts=shaftCards(this.scene)
      sheltered.add(surfaces.cellIron)
      sheltered.add(surfaces.cellGlass)
      sheltered.add(surfaces.cellNumber)
    }
    const batch=(geo,material,items,cast,parent=this.scene)=>{
      if(!items.length) return
      const m=new T.InstancedMesh(geo,material,items.length)
      m.matrixAutoUpdate=false
      m.matrixWorldAutoUpdate=false
      items.forEach(([matrix,color],i)=>{
        m.setMatrixAt(i,matrix)
        m.setColorAt(i,new T.Color(color))
      })
      m.castShadow=cast&&!sheltered.has(material)
      m.receiveShadow=cast||material===chips||material===bed
      parent.add(m)
      return m
    }
    // Far off, the planed edges are thinner than a pixel.
    const near={...trees}
    if(this.quality) for(const type of ['timber','plaster','foundation','brick']){
      near[type]=sawn
      distant[type]=geometries.box
    }
    if(this.quality){
      near.gravel=geometries.gravel
      distant.gravel=gravel(0)
    }
    if(Object.values(this.batches).some(({groups})=>groups.reed)){
      geometries.reed=near.reed=reedClump(this.quality,!this.quality)
      if(this.quality) distant.reed=reedClump(this.quality,true)
      surfaces.reed=reedMaterial({quality:this.quality,map:this.tex.reed,wind:this.wind,wetness:this.wetness})
    }
    // Both LODs share the same skeleton, foliage placement and materials.
    // Release any geometry currently swapped out of the scene on chapter exit.
    if(this.quality) bark.addEventListener('dispose',()=>{
      const detached=new Set([...Object.values(near),...Object.values(distant)])
      for(const tile of this.tiles) for(const item of tile.lod) detached.delete(item.mesh.geometry)
      for(const g of detached) g.dispose()
    })
    this.tiles=[]
    this.timber=[]
    for(const {x,d,detail,trim,groups,cliffs} of Object.values(this.batches)){
      const group=new T.Group()
      const lod=[]
      this.tiles.push({x,d,detail,trim,group,lod})
      group.matrixAutoUpdate=false
      group.matrixWorldAutoUpdate=false
      this.scene.add(group)
      for(const [name,items] of Object.entries(groups)){
        const mesh=batch(geometries[name],surfaces[name]||mat,items,!['shade','water','gravel','furrow','litter','stalk','pan','lid','floe'].includes(name),group)
        mesh.name=name
        if(name==='cellNumber') mesh.userData.localTexture=true
        if(name==='timber') this.timber.push({mesh,x,d,radius:detail?9:20})
        const shelter=name==='campCanvas'?'tent':name==='coverGranite'?'granite':name
        this.scene.userData.rainCover?.add(shelter,mesh,x,d)
        if(distant[name]) lod.push({mesh,near:near[name],far:distant[name],fine:!treeParts.has(name)})
        if((name==='tile'||name==='thatch'||name==='rick')&&this.quality>1){
          const rows=new T.Mesh(...(name==='tile'?[tileRows(items),coverTiles]:[(name==='rick'?rickStraw:thatchEdges)(items),looseStraw]))
          rows.receiveShadow=true
          group.add(rows)
          lod.push({mesh:rows,near:rows.geometry})
        }
      }
      if(cliffs){
        const wall=new T.Mesh(passCliffs(cliffs,Math.min(2,this.quality)),granite)
        wall.castShadow=wall.receiveShadow=true
        group.add(wall)
        if(vines){
          const cover=batch(trailer,vines,ledgePlants(wall.geometry.attributes),false,group)
          if(cover) cover.receiveShadow=true
        }
      }
    }
    this.batches={}
    if(this.wetland) lay(this,this.earth)
    if(this.grass.positions.length){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(this.grass.positions,3))
      g.setAttribute('color',new T.Float32BufferAttribute(this.grass.colors,3))
      g.setIndex(mow(this.grass,this.clearings))
      const {floors}=this.grass,hilly=floors.length>0
      if(hilly) g.setAttribute('floorHeight',new T.Float32BufferAttribute(Float32Array.from({length:this.grass.positions.length/3},(_,i)=>floors[i]??0),1))
      this.grass=null
      const grass=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
      grass.customProgramCacheKey=()=>hilly?'hillGrass':'grass'
      grass.onBeforeCompile=s=>{
        s.uniforms.wind=this.wind
        opens(s)
        s.vertexShader='uniform float wind;\n'+(hilly?'attribute float floorHeight;\n':'')+s.vertexShader
          .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,0.);')
          .replace('#include <begin_vertex>',`
            #include <begin_vertex>
            float gust=sin(wind+position.x*.8+position.z*.51);
            float flutter=sin(wind*2.35+position.z*4.6+position.x*3.1);
            float flex=max(0.,position.y-${hilly?'floorHeight-':''}.078);
            transformed.xz+=flex*flex*vec2(gust*.26+flutter*.064,flutter*.079);
          `)
        s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')
      }
      this.blades=new T.Mesh(g,grass)
      this.blades.receiveShadow=true
      this.scene.add(this.blades)
    }
    // Ruined houses have a solid shell up to the rafters. Only the open
    // family home (near the origin) has a furnished, walkable interior.
    for(const fire of this.fires){
      const indoors=this.index===3 && Math.abs(fire.x)<4 && Math.abs(fire.d)<4
      fire.y??=fire.size===1.45 && !indoors?2.92:.025
    }
    const count=[260,850,850,1100][this.quality]
    const points=new T.BufferGeometry()
    const coords=Float32Array.from({length:count*3},(_,j)=>(this.rng()-.5)*(j%3===1?15:39))
    points.setAttribute('position',new T.BufferAttribute(coords,3))
    this.dust=new T.Points(points,new T.PointsMaterial({size:this.index===6?.075:.044,map:this.tex.glow,transparent:true,opacity:.83,depthWrite:false,color:this.index>=5?0xc6d8e8:0xffeda6}))
    // A mote right in front of the eye is still a mote, and not a lamp.
    this.dust.material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <logdepthbuf_vertex>','gl_PointSize=min(gl_PointSize,scale*.013);\n#include <logdepthbuf_vertex>')
    }
    this.scene.add(this.dust)
    if(charred){
      this.dust.visible=false
      this.ash=ashfall(this.scene,this.rng,this.index===3?.05:.1)
    }
  }
  get skyReady(){
    return !this.sky || !!this.sky.material.map.image
  }
  // Dusk comes on slowly enough to be noticed late. A cut or a reload snaps.
  darken(night,dawn,dt){
    const step=this.dated?dt*.03:2
    const to=(uniform,target)=>{uniform.value+=T.MathUtils.clamp(target-uniform.value,-step,step)}
    to(this.night,night)
    to(this.dawn,dawn)
    this.dated=true
    const look=looks[this.index]
    const dark=this.night.value,early=this.dawn.value
    if(dark===this.shaded && early===this.lit) return
    this.shaded=dark
    this.lit=early
    const mix=(color,day,moon,morning)=>color.setHex(day).lerp(tone.setHex(moon),dark).lerp(tone.setHex(morning),early)
    mix(this.scene.fog.color,look[2],0x141c2b,0x6d7286)
    this.scene.fog.density=look[7]*(1-.2*dark+.35*early)
    mix(this.sun.color,look[4],0xa8c0ff,0xffa274)
    this.moonlight=(1+(.13-1)*dark)*(1-.72*early)
    daylight.value=(1-.93*dark)*(1-.6*early)
  }
  animate(t,p,dt,clock,evening=false,night=0,dawn=0){
    this.darken(night,dawn,dt)
    if(this.evening.value!==evening){
      this.evening.value=evening
      this.scene.fog.color.setHex(evening?0x626878:looks[this.index][2])
      this.sun.color.setHex(evening?0xffb482:looks[this.index][4])
    }
    this.ripple.value=t
    this.screenReflections.value=this.quality>0
    this.wetness.value=rainfall(this.index,clock)
    // Breaks in the cloud cross the pass slowly enough to read as weather.
    const sunlight=this.index===5?.86+.3*Math.sin(clock*.11+.6)+.12*Math.sin(clock*.047):
      // The farm yard at the end of the lane is white, and seen from under a dark porch.
      this.index===4?1-.36*T.MathUtils.smoothstep(14-Math.hypot(p.x+88.6,p.d+20.5),0,6):1
    this.sun.intensity=looks[this.index][6]*(1-.28*this.wetness.value)*sunlight*this.moonlight
    const look=this.dawn.value>.5?9:this.night.value>.5?this.moonlit?10:8:evening?7:this.index
    Object.assign(this.scene.userData.air,{clock:t,look,night:this.night.value,dawn:this.dawn.value,evening,sunlight:sunlight*(1-.3*this.wetness.value)})
    if(this.blades) this.blades.visible=Math.abs(p.x)<40 && p.d>-45 && p.d<120 && (this.quality>0||p.d>2)
    // District visibility depends only on position and quality. Revisit
    // the static tiles once per step instead of on every camera turn.
    if(this.tileQuality!==this.quality || (p.x-this.tileX)**2+(p.d-this.tileD)**2>.16){
      this.tileX=p.x
      this.tileD=p.d
      this.tileQuality=this.quality
      const range=[57,94,120,150][this.quality]
      const near=[23,36,45,58][this.quality]
      const trimRange=[16,22,28,36][this.quality]
      const treeRange=[39,39,46,62][this.quality],fineRange=[14,17,22,34][this.quality]
      for(const {x,d,detail,trim,group,lod} of this.tiles){
        const dist=(x-p.x)**2+(d-p.d)**2
        group.visible=dist<(trim?trimRange:detail?near:range)**2
        if(group.visible && lod.length){
          // Planed edges and pebbles lose their shape long before a tree does.
          const crownClose=dist<treeRange**2,fineClose=dist<(detail?fineRange:fineRange+9)**2
          for(const item of lod){
            const close=item.fine?fineClose:crownClose
            // Pieces without a distant shape are only there up close.
            if(item.far) item.mesh.geometry=close?item.near:item.far
            else item.mesh.visible=close
          }
        }
      }
    }
    this.sky?.position.set(p.x,p.y,-p.d)
    this.sky?.userData.update(dt)
    this.wind.value=t*1.75
    if(Math.abs(this.sun.target.position.z+p.d+5)>8||Math.abs(this.sun.target.position.x-p.x)>8){
      this.sun.target.position.x=p.x
      this.sun.target.position.z=-p.d-5
      this.sun.position.copy(this.sun.target.position).add(this.sunDirection)
      this.sun.shadow.needsUpdate=true
    }
    if(this.shafts){
      this.shafts.visible=!this.quality
      this.painted.value=this.quality?0:1
    }
    if(this.ash){
      this.ash(t,p,this.quality,this.wetness.value)
      return
    }
    this.dust.position.set(p.x,4,-p.d)
    const pos=this.dust.geometry.attributes.position
    for(let i=0;i<pos.count;i++){
      pos.array[i*3]=(pos.array[i*3]+dt*.54+19.5)%39-19.5
      const y=pos.array[i*3+1]-dt*(this.index===5?6:.23)
      pos.array[i*3+1]=y<-7.5?7.5:y
    }
    pos.needsUpdate=true
  }
}
