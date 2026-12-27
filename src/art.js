import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {coverGranite} from './coverGranite.js'
import {random} from './field.js'
import {paintSlate,strokes} from './lesson.js'
import {passCliffs,rainfall,rainCover,rainSurface} from './nature.js'
import {spacing} from './districts.js'
import {prisonFloor,prisonFinishes} from './prison.js'
import {campFinishes} from './camp.js'
import {ashfall} from './ashfall.js'
import {dampMasonry,shaftCards,sharedFloorLight} from './moonlight.js'
import {skyProbes} from './skyProbes.js'
import {daylight} from './tone.js'

export const looks=[
  // zenith, horizon, mist, ground, sun, sky light, sun strength, density
  ['#588199','#ffebbd',0xe6caae,0xc5aa84,0xffd9a5,0xc0dbfa,5,.014],
  ['#667989','#f3ddbf',0xcbbfb4,0xa99071,0xffdaaf,0xd4e1f2,2.54,.021],
  ['#101219','#343439',0x362f31,0x756858,0x9fc5ed,0x839fb5,.54,.045],
  ['#393944','#b7a397',0x968980,0x574e48,0xffb06c,0xacafbf,1.05,.039],
  ['#527f90','#f9e3b0',0xc3b9a3,0x938661,0xffdfa2,0xc6dff7,3.2,.021],
  ['#3b5065','#c7cfcb',0x94a6a8,0x847e72,0xffe1c1,0xdbe3ef,2.15,.023],
  ['#333846','#9b9892',0x838483,0x514d48,0xd0c5bc,0xc5cce2,.83,.037]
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
function sky(index,scene,evening,night,dawn){
  const sphere=new T.SphereGeometry(175,96,48,Math.PI/2)
  const uv=sphere.attributes.uv
  for(let i=0;i<uv.count;i++) uv.setY(i,Math.max(0,2*uv.getY(i)-1))
  const mat=new T.MeshBasicMaterial({side:T.BackSide,fog:false,depthWrite:false})
  const dome=new T.Mesh(sphere,mat)
  dome.renderOrder=-10
  dome.rotation.y=index===0?-.18:.12
  mat.map=new T.TextureLoader().load('/skies/'+index+'.webp')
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
      panorama,evening,night,dawn,zenith:{value:scene.background},mist:{value:scene.fog.color}
    })
    shader.fragmentShader=`
      uniform vec3 zenith,mist;
      uniform float panorama,night,dawn;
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
        vec2 at=(vMapUv-vec2(.5,.262))*vec2(1.,.25)*96.;
        float reach=length(at*vec2(1.,1.));
        float disc=1.-smoothstep(.62,.7,reach);
        dark+=vec3(.8,.86,.95)*disc*(.86+.2*sin(at.x*7.+at.y*3.)*sin(at.y*9.));
        dark+=vec3(.11,.14,.2)*exp(-reach*.42)+vec3(.035,.045,.07)*exp(-reach*.09);
        // Stars, thinned by cloud and by the glow around the moon.
        vec2 grid=vMapUv*vec2(620.,150.);
        vec2 cell=floor(grid);
        vec3 roll=fract(sin(vec3(dot(cell,vec2(12.99,78.23)),dot(cell,vec2(39.35,11.13)),dot(cell,vec2(73.16,52.24))))*43758.55);
        float star=step(.955,roll.x)*(1.-smoothstep(.05,.2+.1*roll.z,length(fract(grid)-.3-.4*roll.yz)));
        dark+=vec3(.72,.8,1.)*star*(.25+.75*roll.y)*smoothstep(.1,.42,height)*(1.-smoothstep(.36,.75,cloud))*(1.-exp(-reach*.2));
        skyColor=mix(skyColor,dark,smoothstep(.0,1.,night));
        // First light comes up red behind the ridge before anything else has colour.
        vec2 low=(vMapUv-vec2(.5,.06))*vec2(3.4,7.);
        vec3 early=mix(vec3(.2,.235,.33),vec3(.075,.11,.2),smoothstep(.04,.6,height));
        early+=vec3(.72,.27,.13)*exp(-dot(low,low))+early*cloud*.5;
        skyColor=mix(skyColor,early,dawn);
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

// World alignment keeps the courses continuous over returns and buttresses.
function masonry(map,scale){
  const material=new T.MeshLambertMaterial({map,normalMap:map.userData.relief})
  material.normalScale.setScalar(.74)
  material.customProgramCacheKey=()=>'masonry'+scale
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying float heightAboveSoil;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 wall=(instanceMatrix*vec4(position,1.)).xyz;
      heightAboveSoil=wall.y;
      vec2 course=abs(normal.y)>.5?wall.xz:vec2(wall.x+wall.z,wall.y*1.32);
      vNormalMapUv=vMapUv=course*${scale};
    `)
    shader.fragmentShader='varying float heightAboveSoil;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float damp=1.-smoothstep(.03,.47,heightAboveSoil-.16*texture2D(map,vMapUv*.53).g);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.51,.47,.37),damp);
    `)
  }
  return material
}

// Four different sprays per atlas. The twig starts at the middle of the
// bottom edge, so its foot can be pinned to a real branch on the tree.
function branches(pine,bare=false,bloom=false){
  const rng=random(pine?613:843)
  const atlas=canvas(1024,1024,ctx=>{
    ctx.lineCap='round'
    function stroke(x,y,u,v,width,color){
      ctx.strokeStyle=color
      ctx.lineWidth=width
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(u,v)
      ctx.stroke()
    }
    const colors=['#e1efb4','#a0be80','#fff0a9','#657657','#c3deac','#fffae3']
    function leaf(x,y,angle){
      const dx=Math.sin(angle),dy=-Math.cos(angle)
      const length=9+rng()*17,width=2.4+rng()*6.3
      const u=x+length*dx,v=y+length*dy
      const mx=x+length*.37*dx,my=y+length*.37*dy
      ctx.fillStyle=colors[Math.floor(rng()*colors.length)]
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.quadraticCurveTo(mx+width*dy,my-width*dx,u,v)
      ctx.quadraticCurveTo(mx-width*dy*1.38,my+width*dx*1.38,x,y)
      ctx.fill()
      stroke(x,y,u-dx*3,v-dy*3,.8,'#fff5cc91')
    }
    function blossom(x,y){
      const angle=rng()*6.28,r=3.2+rng()*5.7
      const tint=['#fffef9','#ffdeda','#edada6','#fff9ed','#ca807e'][Math.floor(rng()*5)]
      ctx.fillStyle=tint
      ctx.beginPath()
      for(let p=0;p<5;p++){
        const a=angle+p*1.257
        const u=x+r*.61*Math.cos(a),v=y+r*.61*Math.sin(a)
        ctx.moveTo(u,v)
        ctx.ellipse(u,v,r*.72,r*.47,a,0,Math.PI*2)
      }
      ctx.fill()
      ctx.fillStyle='#ca7257'
      ctx.beginPath()
      ctx.arc(x,y,r*.32,0,Math.PI*2)
      ctx.fill()
    }
    // Needles grow all around each short shoot. Deeper, older needles
    // form its shaded core with finer new growth catching the light.
    function needles(x,y,a){
      const size=.53+rng()*.6
      const sunny=rng()<.53
      const highlight=sunny?'#fffbb4':'#b9d59d'
      for(const color of ['#4c5645',sunny?'#cee598':'#879f79',highlight]){
        ctx.strokeStyle=color
        ctx.lineWidth=color===highlight?1.36:2.38
        ctx.beginPath()
        for(let n=0;n<14;n++){
          const t=rng()
          const u=x+Math.sin(a)*t*24,v=y-Math.cos(a)*t*24
          const dir=a+(rng()-.5)*(3.8-1.42*t)
          const len=(11+rng()*21)*size
          ctx.moveTo(u,v)
          ctx.lineTo(u+Math.sin(dir)*len,v-Math.cos(dir)*len)
        }
        ctx.stroke()
      }
    }
    function spray(x,y,angle){
      if(bare) return
      // The gaps between the buds expose the forks when backlit.
      if(bloom&&rng()<.38) return
      const sides=pine?1:2
      for(let k=-sides;k<=sides;k++){
        const a=angle+k*(pine?.96:.62)+rng()*.48-.24
        const length=13+rng()*21
        const u=x+Math.sin(a)*length,v=y-Math.cos(a)*length
        stroke(x,y,u,v,1.5,'#81754e')
        if(bloom){
          for(let j=0;j<4;j++){
            const t=.27+j*.24
            blossom(x+(u-x)*t+rng()*15-8,y+(v-y)*t+rng()*17-9)
          }
        }else if(pine){
          needles(x+(u-x)*.46,y+(v-y)*.46,a)
        }else{
          for(let j=0;j<6;j++){
            const t=.18+j*.15
            leaf(x+(u-x)*t,y+(v-y)*t,a+(j%2?1:-1)*(.54+rng()*.88))
          }
          leaf(u,v,a)
        }
      }
    }
    function twig(x,y,u,v,depth){
      // Keep clearance for the outer needles, staggering the tips instead
      // of packing them along the same circular edge.
      const radius=Math.hypot(u-256,v-250)
      if(radius>135+37*rng()) return
      stroke(x,y,u,v,depth*1.11+1.12,bare?'#c7b6a2':'#715740')
      if(!depth||radius>118+rng()*23){
        spray(u,v,Math.atan2(u-x,y-v))
        return
      }
      for(let k=-1;k<=1;k++){
        const a=Math.atan2(u-x,y-v)+k*(.64+rng()*.73)+rng()*.59-.3
        const len=(depth===2?39:22)*(1+rng()*.82)
        const tx=u+Math.sin(a)*len,ty=v-Math.cos(a)*len
        twig(u,v,tx,ty,depth-1)
      }
    }
    for(let panel=0;panel<4;panel++){
      ctx.save()
      ctx.translate(panel%2*512,Math.floor(panel/2)*512)
      const lean=rng()*63-31
      let x=256,y=508
      for(let i=0;i<5;i++){
        const u=x+lean/5+rng()*19-9,v=y-(i===0?95:44)-rng()*13
        stroke(x,y,u,v,10-1.54*i,'#694e39')
        for(const side of [-1,1]){
          const spread=34+rng()*(i===4?31:77)
          twig(u,v,u+side*spread,v-22-rng()*55,2)
        }
        x=u
        y=v
      }
      twig(x,y,x+lean,y-60,2)
      ctx.restore()
    }
  })
  atlas.anisotropy=2
  return atlas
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
  oldPine:{seed:9345,count:11,base:3.06,top:5.58,span:t=>1.68-1.04*t*t,pine:true,spreading:true}
}
const treeParts=new Set([...Object.keys(crowns),'bark','oldBark','pineBark','oldPineBark','blossom','oldBlossom'])

// Radii are in metres. Trunk, roots and forks use continuous rings so the
// grain follows the wood around bends and tapers with the branch.
function crown(profile,quality){
  const {pine,spreading,count}=profile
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
    const length=reach*(.89+.22*sprays())
    const width=length*(1.18+.34*sprays())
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

function roofing(map,thatched,wear){
  const material=new T.MeshLambertMaterial({map,normalMap:map.userData.relief,side:T.DoubleSide})
  material.customProgramCacheKey=()=>(thatched?'straw':'tile')+(wear?'Street':'')
  material.onBeforeCompile=shader=>{
    if(wear) shader.uniforms.weathering={value:wear}
    const stain=wear?'varying vec3 roofPatch;\n':''
    shader.vertexShader=streetExterior+stain+'attribute float endSlope; varying vec2 slope;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec2 span=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
      ${wear?`
        vec2 origin=instanceMatrix[3].xz;
        roofPatch=vec3((origin+position.xz*span)*.143,float(streetExterior()));
      `:''}
      if(endSlope>.5) span=span.yx;
      slope=uv;
      vMapUv=uv*vec2(span.x,length(vec2(span.y*.48,length(instanceMatrix[1].xyz))))*.51;
      ${wear?'vMapUv.x+=roofPatch.z*floor(fract(origin.x*2.79)*8.)*.125;':''}
      vNormalMapUv=vMapUv;
    `)
    shader.fragmentShader=stain+'uniform sampler2D weathering; varying vec2 slope;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float weather=texture2D(map,vMapUv*.32).g;
      float fringe=1.-smoothstep(-.046,.024,slope.y+.034*weather);
      diffuseColor.rgb*=.8+.37*weather;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.48,.42,.39),fringe);
      ${wear?`
        // Damp courses collect darker patches and pale grey-green lichen.
        vec3 stain=texture2D(weathering,roofPatch.xy).rgb;
        float bloom=smoothstep(.66,.79,stain.r+.27*(weather-.5)+.18*stain.g);
        vec3 tint=mix(vec3(.64+.8*stain.b),vec3(1.22,1.35,1.02),bloom);
        diffuseColor.rgb*=mix(vec3(1.),tint,roofPatch.z);
      `:''}
    `)
  }
  return material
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

function marketWare(map,glaze,street=false){
  const surface=glaze?new T.MeshPhongMaterial({map,specular:0x65503e,shininess:46}):
    new T.MeshLambertMaterial({map,side:T.DoubleSide})
  surface.customProgramCacheKey=()=>street?'streetOnggi':glaze?'onggi':'reed'
  surface.onBeforeCompile=shader=>{
    if(street){
      const seed='varying float kiln;\n'
      shader.vertexShader=streetExterior+seed+shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vec2 centre=instanceMatrix[3].xz;
        kiln=-1.;
        if(streetExterior() && instanceMatrix[1].y>.31)
          kiln=fract(dot(centre,vec2(5.13,12.78)));
      `)
      shader.fragmentShader=seed+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        diffuseColor.rgb+=vec3(.137,.089,.052)*slipwork*step(0.,kiln);
      `).replace('#include <opaque_fragment>',`
        // A soft sky reflection along the shoulder of the dark glaze.
        float rim=1.-max(0.,dot(normal,normalize(vViewPosition)));
        outgoingLight+=vec3(.027,.031,.035)*rim*rim*step(0.,kiln)*smoothstep(.12,.39,vMapUv.y);
        #include <opaque_fragment>
      `)
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',glaze?`
      float slip=texture2D(map,vMapUv*vec2(3.,1.)).g;
      float grooves=cos(vMapUv.y*133.+slip*3.);
      float curl=.516+.044*sin(vMapUv.x*50.265)+slip*.004;
      float wave=1.-smoothstep(.004,.012,abs(curl-vMapUv.y));
      float band=1.-smoothstep(.004,.009,abs(.079-abs(.518-vMapUv.y)));
      float run=texture2D(map,vMapUv*vec2(1.,.016)).g;
      float shoulder=smoothstep(.269,.512,vMapUv.y+.177*run);
      float slipwork=(wave+band)*(1.-smoothstep(.002,.033,fwidth(vMapUv.y)));
      ${street?`
        // Some potters finger-wipe a wave in the slip, others leave plain rings.
        float turn=vMapUv.y-.371+.009*sin(12.566*vMapUv.x+kiln*7.);
        float curlLine=.037*sin(6.283*vMapUv.x*(5.+floor(5.*kiln)));
        float stroke=1.-smoothstep(.003,.012,abs(turn-curlLine));
        float rings=1.-smoothstep(.002,.008,abs(.06-abs(turn)));
        float pattern=stroke*step(.47,kiln)+rings*step(.21,kiln);
        slipwork=mix(slipwork,pattern*(1.-smoothstep(.01,.038,fwidth(turn))),step(0.,kiln));
      `:''}
      diffuseColor.rgb*=.53+.38*slip+.049*grooves+.31*shoulder;
      diffuseColor.rgb+=vec3(.168,.112,.057)*slipwork;
      diffuseColor.rgb*=1.-.82*smoothstep(.792,.89,vMapUv.y);
    `:`
      vec2 strand=vMapUv*vec2(37.,23.);
      float cane=sin(6.283*strand.x+floor(strand.y)*3.142);
      float weave=cos(6.283*strand.y);
      float rim=step(.348,vMapUv.y)*step(vMapUv.y,.628);
      float binding=cos(6.283*strand.x*3.);
      float fibre=mix(.91+.18*cane-.31*weave,1.16+.28*binding,rim);
      float fade=smoothstep(.15,.75,fwidth(strand.x));
      diffuseColor.rgb*=mix(fibre,1.,fade)*texture2D(map,vMapUv).rgb;
    `)
  }
  return surface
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
  function surface(name){
    // Start with the procedural surface while the local scan decodes.
    const map=new T.Texture(grain.image)
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.anisotropy=['wet_mud','ash_ground','crag','dirt_floor','rock_face_03'].includes(name)?8:4
    map.colorSpace=T.SRGBColorSpace
    map.needsUpdate=true
    const relief=loader.load('/surfaces/'+name+'_normal.webp')
    relief.wrapS=relief.wrapT=T.RepeatWrapping
    relief.anisotropy=2
    map.userData.relief=relief
    const applyScan=image=>{
      // The first frame can upload the 256px fallback before the scan
      // decodes. WebGL's immutable storage must be reallocated at full size.
      map.dispose()
      map.image=image
      map.needsUpdate=true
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
  const textures={grain,dirt,glow,cloud,flag,stain,splinter,skin,scatter,brick:surface('kiln_brick'),foundation:surface('fieldstone'),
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
    slate:loader.load('/surfaces/slate.webp'),fish:surface('pollock'),mat:surface('sedge'),ink:loader.load('/surfaces/ink.webp'),
    broth:surface('jjigae'),rice:surface('barley'),quilt:surface('nubi'),porcelain:surface('baekja'),
    giwa:surface('giwa'),straw:surface('rice_straw'),paint:dancheong(),
    paper:paperWindow(),pine:branches(true),leaves:branches(false),
    twigs:branches(false,true),weathering:weathering(),linen:surface('rough_linen'),cliff:surface('rock_face_03'),grass:surface('sparse_grass'),
    path:surface('dirt_floor'),mud:surface('wet_mud'),ash:surface('ash_ground'),crag:surface('crag'),gravel:surface('brown_mud_dry'),forest:surface('mud_forest'),
    timber:surface('rough_wood'),bark:surface('pine_bark'),plaster:surface('clay_plaster')}
  // Linear masks: chipped earth over laths, smoke and tears, checked charcoal.
  const firewear=loader.load('/surfaces/firewear.webp')
  firewear.wrapS=firewear.wrapT=T.RepeatWrapping
  textures.firewear=firewear
  return textures
}
// Raised planting beds taper back into soil at the sides and ends.
function furrow(quality){
  const g=new T.PlaneGeometry(1,1,4,quality>=2?10:5).rotateX(-Math.PI/2)
  const pos=g.attributes.position
  const rng=random(823)
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)
    const side=1-Math.abs(2*x)**4
    const end=1-Math.abs(2*z)**16
    pos.setXYZ(i,x*1.15+rng()*.041-.02,side*end*(1.05+rng()*.14)-.65,z*1.04)
  }
  g.computeVertexNormals()
  return g
}

// The gravel clusters share one draw with each other in each detail tile.
// The underside is buried, so spend the faces on two broken outlines.
function gravel(){
  const positions=[],colors=[]
  const rng=random(7841)
  for(const [x,z,scale,sides] of [[0,0,1,7],[.56,.22,.48,5]]){
    const rim=[]
    for(let i=0;i<sides;i++){
      const angle=(i+rng()*.36)*2*Math.PI/sides
      const r=scale*(.48+.24*rng())
      rim.push([x+Math.cos(angle)*r,-.12*scale,z+Math.sin(angle)*r*.82])
    }
    for(let i=0;i<sides;i++){
      positions.push(x-.14*scale,.43*scale,z+.12*scale,...rim[(i+1)%sides],...rim[i])
      const light=.68+.42*rng()
      colors.push(light,light*.98,light*.94,.34,.31,.27,.34,.31,.27)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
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
  constructor(scene,index,textures,quality){
    this.scene=scene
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
    this.fills=[]
    this.batches={}
    this.grass={positions:[],colors:[],indices:[]}
    this.bladeTint=new T.Color()
    this.rng=random(628)
    const [zenith,low,mist,ground,sun,ambient,strength,density]=looks[index]
    scene.fog=new T.FogExp2(mist,density)
    scene.background=new T.Color(index===2?low:zenith)
    const floorShape=index===2?new T.PlaneGeometry(13,44):new T.PlaneGeometry(1200,1200,32,32)
    const uv=floorShape.attributes.uv
    for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*285,uv.getY(i)*285)
    // Burnt soil after the raids, trodden mud in the mountains. Both scans
    // carry roughness in alpha, which drives the wet and dusty highlights.
    const scorched=index===3||index===6
    const track=index>=4&&!scorched?textures.mud:textures.path
    const earth=new T.MeshPhongMaterial({
      map:scorched?textures.ash:index>=4?textures.forest:textures.gravel,
      color:scorched?[,,,0x9b948c,,,0x68645f][index]:ground,specular:0x6a6a6a,shininess:26
    })
    earth.defines={TERRAIN_CHAPTER:index}
    earth.normalMap=earth.map.userData.relief
    earth.normalScale.setScalar(1.48)
    this.wetness={value:0}
    this.ripple={value:0}
    this.screenReflections={value:quality>0}
    if(index>=3) scene.userData.rainCover=rainCover()
    earth.onBeforeCompile=shader=>{
      shader.uniforms.weathering={value:textures.weathering}
      shader.uniforms.track={value:track}
      shader.uniforms.rutNormal={value:track.userData.relief}
      shader.uniforms.grassMat={value:textures.grass}
      shader.uniforms.grassNormal={value:textures.grass.userData.relief}
      shader.uniforms.scatter={value:textures.scatter}
      shader.uniforms.wetness=this.wetness
      shader.fragmentShader='uniform float wetness;\nuniform sampler2D rutNormal,grassMat,grassNormal,weathering,scatter;\n'+shader.fragmentShader
      shader.fragmentShader=shader.fragmentShader.replace('#include <specularmap_fragment>',`
        float specularStrength=gloss;
      `).replace('#include <normal_fragment_maps>',`
        vec3 soilN=texture2D(normalMap,soilUV).xyz;
        vec3 trackN=texture2D(rutNormal,pathUV).xyz;
        vec3 mapN=mix(soilN,trackN,worn)*2.-1.;
        mapN=mix(mapN,texture2D(grassNormal,turfUV).xyz*2.-1.,turf*.84);
        mapN.xy*=normalScale;
        mapN.xy+=grooveNormal;
        normal=normalize(tbn*mapN);
      `)
      shader.fragmentShader='uniform sampler2D track;\n'+shader.fragmentShader
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 metres=(vMapUv-142.5)*4.210526+vec2(0.,35.);
        vec3 broad=texture2D(weathering,metres*.039).rgb;
        vec3 grit=texture2D(weathering,metres*.34).rgb-.5;
        vec2 warp=(broad.gb-.5)*.095;
        vec2 soilUV=vMapUv+warp;
        vec2 pathUV=vMapUv*1.33-warp;
        vec4 soilScan=texture2D(map,soilUV);
        vec4 trackScan=texture2D(track,pathUV);
        vec3 soil=soilScan.rgb,packed=trackScan.rgb;

        // District centres are at (i, j + .5) in grid units. The story
        // district has a single north-south lane. Taper its side roads.
        const float grid=${spacing.toFixed(1)};
        vec2 road=(fract(metres/grid+vec2(.5,0.))-.5)*grid;
        float sideRoad=1.-(1.-smoothstep(.43,.54,abs(metres.x)/grid))
          *(1.-smoothstep(.43,.5,abs(metres.y/grid-.5)));
        // Carts wander together. Small-scale washouts eat into the banks,
        // but the wheel spacing stays steady even in broken ground.
        vec2 bend=.34*sin(metres.yx*.205)+.18*sin(metres.yx*.431);
        vec2 line=road-bend*${index>=4?'1.':'.37'}+(broad.rg-.5)*.35+grit.gb*.052;
        float width=min(abs(line.x),abs(line.y)+5.*(1.-sideRoad));
        float brokenEdge=width+1.06*grit.r+.91*(soil.r-.48)+1.24*(broad.g-.5);
        float verge=smoothstep(1.04,2.95,brokenEdge);
        vec2 trackDist=abs(line)-.79-.044*grit.r;
        vec2 tracks=(1.-smoothstep(.015,.14+.067*grit.b,abs(trackDist)))*vec2(1.,sideRoad);
        float pressed=smoothstep(.19,.67,broad.b+grit.b*.83+.37*(packed.r-.72));
        float rut=max(tracks.x,tracks.y)*(.12+.88*pressed);
        vec2 grooveNormal=-.52*tracks*pressed*sign(line)*clamp(trackDist*23.,-1.,1.);
        float crown=(1.-smoothstep(.11,.55,width+.22*grit.g))*smoothstep(.29,.7,broad.r+.72*grit.r);
        float wear=.8+.61*grit.g+.61*(broad.r-.5)+.3*rut-.35*crown;
        float worn=(1.-verge)*clamp(wear,.14,.99);
        vec3 loose=soil*mix(vec3(.42,.36,.31),vec3(1.08,.97,.87),broad.b);
        // Dark compacted earth, with dry dust catching along the rut edges.
        vec2 shoulder=smoothstep(.06,.14,abs(trackDist))*(1.-smoothstep(.14,.26,abs(trackDist)));
        float dust=max(shoulder.x,shoulder.y*sideRoad)*max(0.,grit.r+.3)*pressed;
        diffuseColor.rgb*=mix(loose,packed,worn)*(1.-.52*rut+.81*dust);
        diffuseColor.rgb*=.62+.79*broad.g+grit.b*.62;
        vec2 turfUV=soilUV*1.34+vec2(.23,.59);
        float grassEdge=verge+.71*(broad.r-.5)+.83*grit.g+.82*(soil.g-.5);
        float turf=smoothstep(.34,.92,grassEdge)*smoothstep(.16,.61,broad.g+.71*grit.r);
        turf=max(turf,.48*crown)*(1.-rut);
        #if TERRAIN_CHAPTER == 2 || TERRAIN_CHAPTER == 3 || TERRAIN_CHAPTER == 6
          turf=0.;
        #endif
        vec3 meadow=texture2D(grassMat,turfUV).rgb;
        meadow*=mix(vec3(.41,.57,.38),vec3(1.41,1.28,.89),broad.b+.52*grit.b);
        #if TERRAIN_CHAPTER == 4
          meadow*=vec3(1.39,.94,.71);
        #endif
        diffuseColor.rgb=mix(diffuseColor.rgb,meadow,turf*.85);

        // Leaves collect beyond the wheel paths. Use a different repeat
        // and a slow warp to keep these drifts out of phase with the soil.
        #if TERRAIN_CHAPTER != 2
        vec4 litter=texture2D(scatter,metres*.277+warp*.55);
        float bank=smoothstep(1.02,1.75,brokenEdge);
        float drift=smoothstep(.12,.66,broad.r+.89*grit.b);
        float cover=(.17+.71*bank+.47*crown)*(.42+.89*drift)*(1.-rut);
        #if TERRAIN_CHAPTER == 4
          litter.rgb*=.79;
        #elif TERRAIN_CHAPTER == 6 || TERRAIN_CHAPTER == 3
          litter.rgb=vec3(.16,.15,.14)*dot(litter.rgb,vec3(.3,.6,.1));
        #else
          litter.rgb=mix(litter.rgb,vec3(dot(litter.rgb,vec3(.3,.6,.1))),.49)*.64;
          cover*=.72;
        #endif
        diffuseColor.rgb=mix(diffuseColor.rgb,litter.rgb,litter.a*min(1.,cover));
        #endif
        float polish=1.-(mix(soilScan.a,trackScan.a,worn)-.4)/.6;
        #if TERRAIN_CHAPTER == 3 || TERRAIN_CHAPTER == 6
          // Pale ash lies in drifts away from the feet. Rain and traffic
          // grind it into the char, leaving black tracks through grey ground.
          float settled=smoothstep(.36,.68,broad.r+.62*grit.g+.3*verge-.55*rut);
          diffuseColor.rgb*=mix(vec3(.42,.4,.39),vec3(1.34,1.33,1.31),settled*(1.-.55*worn));
        #endif
        float gloss=(.02+.2*polish+.05*rut)*(1.-.8*turf)*(1.+3.2*wetness);
      `)
      if(index<3) return
      shader.uniforms.wetness=this.wetness
      shader.uniforms.ripple=this.ripple
      shader.uniforms.evening=this.evening
      shader.uniforms.screenReflections=this.screenReflections
      Object.assign(shader.uniforms,scene.userData.rainCover.uniforms)
      shader.fragmentShader=rainSurface+`
        uniform float ripple;
        uniform bool evening,screenReflections;
      `+shader.fragmentShader
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        // Mud collects water in the ruts. The sky is brightest at grazing angles.
        float basin=.57*broad.b+.43*broad.r+.39*grit.g+.24*(soil.r-.48);
        float distanceToEye=length(vViewPosition);
        float sheltered=rainShadow(metres*vec2(1.,-1.)+.16*grit.rg,.01)*(1.-smoothstep(9.,12.,distanceToEye));
        float pool=smoothstep(.56,.69,basin+.32*rut-.46*turf-.13*crown-.09*verge)*wetness*(1.-sheltered);
        float sheen=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
        // Scatter impacts anew each cycle. A dark trough follows the crest,
        // breaking up both the sky highlight and reflected silhouettes.
        vec2 patchUV=metres*1.88;
        vec2 seed=textureLod(weathering,floor(patchUV)*.073,0.).rb;
        float cycle=ripple*(.72+.63*seed.x)+dot(seed,vec2(4.343,8.181));
        float age=fract(cycle);
        vec2 offset=fract(seed*6.17+floor(cycle)*vec2(.75488,.56984))-.5;
        float radius=length(fract(patchUV)-.5-offset*.39);
        float widthRing=clamp(fwidth(radius),.014,.064);
        float crest=radius-.279*sqrt(age);
        float wave=1.-smoothstep(.0,widthRing,abs(crest));
        float trough=1.-smoothstep(.0,widthRing,abs(crest+.034));
        float fade=(1.-age)*(1.-smoothstep(5.,11.,distanceToEye));
        float ring=wave*fade;
        outgoingLight*=1.-.23*wetness*(1.-.78*sheltered);
        float reflection=pow(max(0.,1.-abs(dot(normalize(vNormal),normalize(vViewPosition)))),2.);
        vec3 skyTint=${index===3||index===6?'vec3(.18,.175,.19)':'vec3(.31,.36,.4)'};
        if(evening) skyTint=vec3(.12,.134,.18);
        outgoingLight=mix(outgoingLight,skyTint,pool*(.37*reflection+.22*sheen+.39*ring));
        outgoingLight*=1.-pool*.36*trough*fade;
        #include <opaque_fragment>
        // Only the offscreen lighting pass reads reflection weight from
        // alpha. Low draws straight to the canvas and needs opaque ground.
        if(screenReflections) gl_FragColor.a=1.-pool*(.28+.54*reflection)*(1.-.67*ring);
      `)
    }
    const floor=new T.Mesh(floorShape,index===2?sharedFloorLight(prisonFloor(textures),this.painted={value:quality?0:1}):earth)
    floor.rotation.x=-Math.PI/2
    floor.position.set(0,-.015,index===2?-17:-35)
    if(index===2) floor.userData.localTexture=true
    floor.receiveShadow=true
    scene.add(floor)
    if(index!==2){
      this.sky=sky(index,scene,this.evening,this.night,this.dawn)
      scene.add(this.sky)
      this.road()
    }
    // The clear-sky chapters have a cooler, more directional sky fill.
    // Keep warm reflected earth light on downward facing surfaces.
    const clear=index===0||index===1||index===4
    const dome=new T.HemisphereLight(ambient,index===2?0x4b3832:0x795c49,[.2,.26,.95,.44,.3,.3,.42][index])
    scene.add(dome)
    const fill=new T.DirectionalLight(index===2?0xbdd1ec:0xe0edff,index===0?.34:index===2?.27:.39)
    if(clear) fill.position.set(6,4,2)
    else fill.position.set(3,3,5)
    scene.add(fill)
    this.fills.push({light:dome,power:dome.intensity,moon:.62},{light:fill,power:fill.intensity,moon:.1})
    const light=new T.DirectionalLight(sun,strength)
    const altitude=[.38,.636,0,.17,.353,.405,.307][index]
    const angle=this.sky?.rotation.y
    this.sunDirection=index===2?new T.Vector3(-24,27,-30):new T.Vector3(-Math.sin(angle),Math.tan(altitude),-Math.cos(angle)).multiplyScalar(40)
    light.target.position.set(0,0,-16)
    light.position.copy(light.target.position).add(this.sunDirection)
    scene.add(light,light.target)
    light.castShadow=quality!==0
    const size=[1536,1536,2048,4096][quality]
    light.shadow.mapSize.set(size,size)
    Object.assign(light.shadow.camera,{left:-28,right:28,top:25,bottom:-25,near:.5,far:92})
    light.shadow.normalBias=.011
    light.shadow.bias=-.00013
    this.sun=light
    if(index===0) {
      const bounce=new T.PointLight(0xffe1bd,11.5,7)
      bounce.position.set(-.55,2.29,-.33)
      scene.add(bounce)
      this.fills.push({light:bounce,power:11.5,moon:.02})
    }
    this.quality=quality
    // Directional skylight measured from the panorama. Shaded walls pick up
    // the bright side of the sky instead of one flat fill.
    if(skyProbes[index]){
      const probe=new T.LightProbe(undefined,[.4,.52,0,.62,.58,.72,.56][index])
      probe.sh.fromArray(skyProbes[index])
      scene.add(probe)
      this.fills.push({light:probe,power:probe.intensity,moon:.055})
    }
    // Low and the first-person hands read the chapter grade from here.
    scene.userData.air={clock:0,look:index,evening:false,night:0,dawn:0,sunlight:1}
    scene.onBeforeRender=renderer=>{
      renderer.toneMappingExposure=scene.userData.air.look+.5
    }
  }
  road(){
    const rand=this.rng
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
  blade(x,d,h,crop=false){
    const {positions,colors,indices}=this.grass
    const start=positions.length/3
    const angle=this.rng()*Math.PI*2
    const dx=Math.cos(angle),dz=Math.sin(angle)
    const spread=.5+.5*Math.sin(x*73+d*91)
    const width=.0031+.0043*spread
    const base=crop?.077:-.022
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
  crop(x,d,burnt){
    for(let i=0;i<360;i++){
      let offset=this.rng()*1.55-.775
      if(!burnt && Math.abs(x)===4){
        const side=Math.sign(x)
        offset=side*(offset<.22 ? -.17+.51*(offset-.22) : .62+.43*(offset-.22))
      }
      this.blade(x+offset,d+this.rng()*12-6,(.25+this.rng()*.32)*(burnt?.23:1),true)
    }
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
    // Keep the lower forks along the street, clear of the eaves.
    const street=Math.abs(x)<6
    const yaw=street?(x<0?0:Math.PI)+rng()*1.06-.45:rng()*Math.PI*2
    const lean=(rng()-.5)*.24
    const width=size*(.71+rng()*.54)
    const depth=size*(.69+rng()*.56)
    const height=Math.max(street?1.21:0,size*(.84+rng()*.36))
    const bark=burnt?0x574b45:pine?0x99684b:0x928371
    const tones=pine?[0x596f4b,0x708858,0x486957,0x5c7951]:
      autumn?[0xbe7936,0xc2542d,0xd89e43,0x99502f]:
      bloom?[0xf8bfb4,0xffdfd3,0xfff1e9,0xf2d3cc]:
      [0x9fbd72,0x79a563,0xa5b051,0x658b54]
    const spreading=!pine && rng()>.48
    const leaves=burnt?0x514f40:tones[Math.floor(rng()*tones.length)]
    const pitch=(rng()-.5)*(street?.13:.26)
    const flowering=bloom&&!burnt
    let wood=spreading?'oldBark':'bark'
    let foliage=spreading?'oldLeaves':'leaves'
    if(pine){
      foliage=rng()<.38?'oldPine':'pine'
      wood=foliage+'Bark'
    }else if(flowering) foliage=spreading?'oldBlossom':'blossom'
    this.shape(wood,x,baseY,d,width,height,depth,bark,yaw,pitch,lean)
    this.shape(foliage,x,baseY,d,width,height,depth,leaves,yaw,pitch,lean)
    if(!burnt&&!pine&&(bloom||autumn)&&Math.abs(x)<15&&d>4&&d<80){
      this.fallen(x,d,size,bloom,rng)
    }
  }
  shape(type,x,y,d,w,h,l,color,yaw=0,pitch=0,roll=0){
    // The district grid's road network is blended directly into the floor.
    if(type==='road') return
    // The farm and the village plots use two sizes of raised planting rows.
    if(type==='box' && ((w===1.53&&h===.26&&l===19)||(w===1.6&&h===.09&&l===13))){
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
    // Street trees lean out from under the eaves, with roots fixed in place.
    if(tree && Math.abs(x)<6) obj.matrix.elements[4]=-Math.sign(x)*h*(.277+.05*Math.cos(d+x))
    const trim=trimmings.has(type)
    const detail=(litter||(!tree&&Math.max(w,l,h)<1) || (type==='cone' && h<2.6) ||
      ((type==='box'||type==='timber') && Math.min(w,h,l)<.095) || (type==='pole' && w<.18))
    const size=trim?16:detail?12:32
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
    const map=canvas(512,128,ctx=>{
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
    })
    const plate=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0x999999}))
    plate.position.set(x,y,-d)
    plate.rotation.y=yaw
    plate.userData.localTexture=true
    this.signs.push(plate)
    this.scene.add(plate)
  }
  wire(x,y,d){
    for(let i=0;i<10;i++){
      const angle=Math.cos((i+.5)*Math.PI/10)
      this.shape('box',x,y-.64*Math.sin((i+.5)*Math.PI/10),d+i+.5,.027,.027,1.04,0x201923,0,-.2*angle)
    }
  }
  glow(x,y,d,size,color,opacity){
    const obj=new T.Sprite(new T.SpriteMaterial({map:this.tex.glow,color,opacity,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}))
    obj.scale.setScalar(size)
    obj.position.set(x,y,-d)
    this.scene.add(obj)
    return obj
  }
  lamp(x,y,d,color){
    // Six lights serve every lamp. See lightLamps().
    const light=(this.lamps?.length??0)<6?new T.PointLight(color,7,7):null
    light?.position.set(x,y,-d)
    if(light) this.scene.add(light)
    const halo=this.glow(x,y,d,.74,color,.42)
    const pool=this.glow(x,y-.17,d,2.25,color,.14)
    const bulb=new T.Mesh(new T.SphereGeometry(.079,16,10),new T.MeshBasicMaterial({color:0xffedb2}))
    bulb.scale.y=1.29
    bulb.position.set(x,y,-d)
    this.scene.add(bulb)
    this.lamps??=[]
    this.lamps.push({x,d,light,bulb,halo,pool})
  }
  finish(){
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
    function treeShapes(quality){
      const deciduous=crown(crowns.leaves,quality),evergreen=crown(crowns.pine,quality)
      const spreading=crown(crowns.oldLeaves,quality),oldPine=crown(crowns.oldPine,quality)
      return {
        bark:deciduous.bark,pineBark:evergreen.bark,leaves:deciduous.foliage,pine:evergreen.foliage,
        oldPineBark:oldPine.bark,oldPine:oldPine.foliage,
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
      pottery:turn(potProfile,12),basket:turn(trayProfile,12),
      box:new T.BoxGeometry(),pole:new T.CylinderGeometry(.5,.47,1,8),
      cone:new T.ConeGeometry(.5,1,8),rock:new T.IcosahedronGeometry(.5),fruit:new T.SphereGeometry(.5,6,4),
      litter:new T.OctahedronGeometry(.5),shade:new T.PlaneGeometry(),
      furrow:furrow(this.quality),gravel:gravel(),water:new T.BoxGeometry(),linen:hangingCloth(),
      ...trees,
      pan:roofEdge(false),stalk:roofEdge(true),tile:hipRoof(false),thatch:hipRoof(true)
    }
    const mat=new T.MeshLambertMaterial({map:this.tex.grain,flatShading:true})
    const paper=new T.MeshLambertMaterial({map:this.tex.paper})
    if(this.quality>0){
      paper.bumpMap=this.tex.paper
      paper.bumpScale=-.009
    }
    paper.customProgramCacheKey=()=>'paper'+this.index
    paper.onBeforeCompile=shader=>{
      shader.uniforms.dayLeft=daylight
      if(charred) shader.uniforms.firewear={value:this.tex.firewear}
      shader.vertexShader=streetExterior+'varying vec3 screen;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        screen=vec3(uv,fract(dot(instanceMatrix[3].xyz,vec3(.972,5.13,.357))));
        float style=mod(floor(dot(instanceMatrix[3].xz,vec2(11.3,7.1))),3.);
        ${this.index<2?`
          if(streetExterior() && instanceMatrix[1].y>1.8 && screen.z>.74) style=3.;
        `:''}
        vMapUv.x=(style+.003+.994*uv.x)/4.;
        #ifdef USE_BUMPMAP
          vBumpMapUv=vMapUv;
        #endif
      `)
      shader.fragmentShader='varying vec3 screen; uniform float dayLeft; uniform sampler2D firewear;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        // An occasional patched pane and the shadow of a brace behind it.
        float stain=sin(screen.y*13.+screen.z*61.)*.31+sin(screen.x*25.+screen.z*12.)*.16;
        float shade=1.-smoothstep(.028,.113,abs(screen.y-screen.z*.41-screen.x*.33));
        float mend=step(.84,screen.z)*step(abs(screen.x-.248),.076)*step(abs(screen.y-.337),.065);
        float fade=smoothstep(.14,.64,screen.y+.051*stain);
        float occlusion=mix(.67,1.,fade)*(.78+.22*screen.z)-.14*shade-.12*mend;
        // Transmitted daylight through the thin paper between the slats.
        float daylight=smoothstep(.23,.76,diffuseColor.r);
        outgoingLight+=diffuseColor.rgb*dayLeft*daylight*${this.index===0?'.255':this.index===1?'.105':'.045'};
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
    const brick=masonry(this.tex.brick,.52)
    const foundation=masonry(this.tex.foundation,.47)
    const awningCloth=canopyFabric(this.tex.linen)
    const shade=new T.MeshBasicMaterial({map:this.tex.glow,transparent:true,color:0x18110b,opacity:.67,depthWrite:false})
    const chips=new T.MeshLambertMaterial({vertexColors:true})
    const bed=new T.MeshLambertMaterial(charred?{map:this.tex.ash,color:0x6f6a65}:{map:this.tex.forest})
    bed.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vec3 point=(instanceMatrix*vec4(position,1.)).xyz;
        vMapUv=vec2(point.x,-point.z)*.52;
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
    const foliage=map=>new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.225,alphaToCoverage:this.quality>0})
    const burnt=this.index===3||this.index===6
    const leaves=foliage(burnt?this.tex.twigs:this.tex.leaves),pine=foliage(burnt?this.tex.twigs:this.tex.pine)
    const blossom=this.index<=1?foliage(this.tex.blossoms??=branches(false,false,true)):leaves
    const vines=this.index===5&&this.quality?foliage(this.tex.vines??=cliffPlants()):null
    const spray=vines?trailingSpray():null
    const fabric=new T.MeshLambertMaterial({map:this.tex.linen,side:T.DoubleSide,color:0xffffff})
    for(const material of new Set([leaves,pine,blossom,fabric,vines])){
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
        shader.uniforms.dayLeft=daylight
        shader.fragmentShader='uniform float dayLeft;\n'+shader.fragmentShader
          .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')
          .replace('#include <map_fragment>',`
            #include <map_fragment>
            diffuseColor.rgb/=max(.51,diffuseColor.a);
          `)
          .replace('#include <opaque_fragment>',`
            float skyLight=${trailing?'vMapUv.y':'fract(vMapUv.y*2.)'};
            float transmission=pow(max(0.,dot(normalize(-vViewPosition),directionalLights[0].direction)),4.);
            outgoingLight+=diffuseColor.rgb*dayLeft*(.07+.15*skyLight+transmission*(.14+.39*skyLight));
            #include <opaque_fragment>
          `)
      }
    }
    const bowl=new T.MeshPhongMaterial({map:this.tex.grain,specular:0x9d9283,shininess:29})
    const brass=new T.MeshPhongMaterial({map:this.tex.grain,specular:0xf9d89e,shininess:38})
    const ware=(map,shine,specular)=>new T.MeshPhongMaterial({
      map,normalMap:map.userData.relief,specular,shininess:shine
    })
    const porcelain=ware(this.tex.porcelain,39,0x827f74)
    const rice=ware(this.tex.rice,24,0x514938)
    rice.normalScale.setScalar(1.35)
    const broth=ware(this.tex.broth,38,0xe1bb8a)
    broth.normalScale.setScalar(1.28)
    // Occlusion around the inside wall and warmer, translucent chilli oil.
    broth.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float rim=smoothstep(.34,.5,length(vMapUv-.5));
        diffuseColor.rgb*=vec3(.83,.58,.45)*(1.-.54*rim);
      `)
    }
    const kimchi=ware(this.tex.broth,23,0x9f6246)
    kimchi.vertexColors=true
    kimchi.side=T.DoubleSide
    const fish=ware(this.tex.fish,13,0x302e27)
    const woven=ware(this.tex.mat,6,0x151109)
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
    const quilt=ware(this.tex.quilt,9,0x1b1511)
    // Project each face in metres, with the grain running along the long axis.
    const timber=new T.MeshPhongMaterial({map:this.tex.timber,specular:0x6a6a6a,shininess:24})
    const plaster=new T.MeshPhongMaterial({map:this.tex.plaster,specular:0x6a6a6a,shininess:9})
    if(this.index<2 || charred) plaster.defines={STREET_PLASTER:1}
    timber.onBeforeCompile=plaster.onBeforeCompile=shader=>{
      shader.uniforms.weathering={value:this.tex.weathering}
      shader.uniforms.firewear={value:this.tex.firewear}
      const wear='varying float wallHeight; varying vec4 faceUv;\n#ifdef STREET_PLASTER\nvarying vec3 clay;\n#endif\n'
      shader.vertexShader=streetExterior+wear+shader.vertexShader
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        wallHeight=(instanceMatrix*vec4(position,1.)).y;
        vec3 spans=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 face=abs(normal.y)>.5 ? spans.xz : (abs(normal.x)>.5 ? spans.zy : spans.xy);
        faceUv=vec4(uv,face);
        vec2 local=uv*face;
        vMapUv=(face.x>face.y ? local.yx : local)*.62+instanceMatrix[3].xz*.17;
        #ifdef STREET_PLASTER
          clay=vec3(local+instanceMatrix[3].xz,float(streetExterior()));
        #endif
      `)
      shader.fragmentShader=wear+'uniform sampler2D weathering,firewear;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float mottling=texture2D(map,vMapUv*.37).g;
        #ifdef WOOD_GRAIN
          float grain=texture2D(map,vMapUv*vec2(2.6,1.32)).g;
          diffuseColor.rgb*=.70+.89*grain+.35*mottling;
        #endif
        float base=1.-smoothstep(.19,.98,wallHeight-.46*mottling);
        float eaves=smoothstep(2.04,3.,wallHeight);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.45,.33),base);
        diffuseColor.rgb*=1.-.36*eaves;
        // Old planed surfaces catch a thin worn edge on the raised grain.
        vec2 edgeDistance=min(faceUv.xy,1.-faceUv.xy)*faceUv.zw;
        float dist=min(edgeDistance.x,edgeDistance.y);
        float bevel=1.-smoothstep(.001,.005+.007*mottling,dist);
        float chip=smoothstep(.17,.59,mottling)*bevel;
        diffuseColor.rgb+=vec3(.078,.057,.034)*chip;
        #ifdef STREET_PLASTER
          // Rain washes the clay under the cap. Coarser earth shows through
          // worn limewash around the sill and over the fieldstone footing.
          vec3 wash=texture2D(weathering,clay.xy*.42).rgb;
          vec3 wear=texture2D(firewear,clay.xy*.34).rgb;
          float run=texture2D(weathering,clay.xy*vec2(1.7,.17)).g;
          float underCap=1.-smoothstep(.22,.89,faceUv.w*(1.-faceUv.y)+.27*(wash.g-.5));
          float splash=1.-smoothstep(.41,1.32,wallHeight+.53*(wash.b-.5));
          float seep=underCap*smoothstep(.42,.82,run+.19*wash.r);
          float chipMask=.66*wash.r+.28*mottling+.23*splash+.16*seep;
          vec3 clayTint=mix(vec3(1.08,1.09,1.12),vec3(.66,.44,.28),smoothstep(.75,.82,chipMask));
          clayTint*=.83+.36*wash.g-.39*seep-.23*splash*run;
          float flake=1.-smoothstep(.38,.65,wear.r);
          vec3 earth=mix(vec3(1.),vec3(.78,.55,.38),flake)*(.27+1.1*wear.r);
          clayTint*=mix(vec3(1.),earth,${charred?'1.':'.47'});
          ${charred?`
            // Smoke pools under the missing roof, rain carries it down the wall.
            float soot=smoothstep(.53,.96,wear.g+.41*eaves+.22*run-.11*wash.b);
            clayTint*=mix(vec3(1.18,1.22,1.29),vec3(.077,.091,.107),soot);
            clayTint*=1.-wetness*(.11+.24*seep);
          `:''}
          diffuseColor.rgb*=mix(vec3(1.),clayTint,clay.z);
        #endif
        ${charred?`
          float smoke=texture2D(map,vMapUv*vec2(1.79,.21)).r;
          float scorch=smoothstep(.18,.43,mottling*.47+smoke*.46+.22*eaves);
          vec3 carbon=mix(vec3(1.),vec3(.32,.326,.342),scorch);
          #ifdef WOOD_GRAIN
            // streetFinishes gives the ashy frames a neutral tint. Keep the
            // warm colour of other timber, including bullet cover and props.
            float ash=1.-step(.0001,abs(vColor.r-vColor.b)+abs(vColor.r-vColor.g));
            vec3 coal=texture2D(firewear,vMapUv*vec2(1.83,.84)).rgb;
            float split=smoothstep(.22,.76,coal.b);
            float burnt=smoothstep(.27,.91,coal.g+.26*eaves+.22*scorch);
            vec3 patina=mix(vec3(1.,.61,.37),vec3(.36,.385,.421),burnt);
            patina*=(.4+1.12*split+.46*bevel)*(1.-.54*eaves);
            diffuseColor.rgb*=mix(carbon,patina,ash);
          #else
            diffuseColor.rgb*=mix(carbon,vec3(1.),clay.z);
          #endif
        `:''}
      `)
      // Hand-rubbed grain keeps a dull sheen. Rain adds a film over it.
      shader.fragmentShader=shader.fragmentShader.replace('#include <specularmap_fragment>',`
        #ifdef WOOD_GRAIN
          float specularStrength=(.1+.42*grain*grain+.5*chip)*(1.-.6*base)${this.index<3?'':'*(1.+1.6*wetness)'};
        #else
          float specularStrength=.12*mottling;
        #endif
      `)
      if(this.index<3) return
      shader.uniforms.wetness=this.wetness
      Object.assign(shader.uniforms,this.scene.userData.rainCover.uniforms)
      shader.fragmentShader=rainSurface+'uniform float wetness;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        #ifdef WOOD_GRAIN
          vec3 board=cameraPosition-vViewPosition*mat3(viewMatrix);
          float up=max(0.,(normalize(vNormal)*mat3(viewMatrix)).y);
          vec3 stain=texture2D(weathering,board.xz*.91).rgb;
          float sheltered=rainShadow(board.xz+.23*(stain.rg-.5),board.y+.075);
          float film=wetness*(1.-smoothstep(9.,12.,length(vViewPosition)))*(1.-smoothstep(.12,1.,sheltered));
          // Dark pores below a broken sky reflection. Raised fibres and
          // end grain interrupt the water film on planks and crate lids.
          float coat=smoothstep(.43,.98,stain.b+.46*grain-.31*chip);
          float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          outgoingLight*=1.-film*(.12+.24*up);
          vec3 overcast=${this.index===3||this.index===6?'vec3(.18,.175,.19)':'vec3(.31,.36,.4)'};
          outgoingLight=mix(outgoingLight,overcast,film*up*(.17+.83*coat)*(.035+.46*grazing*grazing));
          ${charred?`
            outgoingLight+=overcast*ash*wetness*split*coat*(.014+.31*grazing*grazing);
          `:''}
        #endif
        #include <opaque_fragment>
      `)
    }
    timber.defines={WOOD_GRAIN:1}
    const bark=new T.MeshLambertMaterial({map:this.tex.bark})
    bark.onBeforeCompile=shader=>{
      shader.uniforms.weathering={value:this.tex.weathering}
      shader.uniforms.wetness=this.wetness
      shader.uniforms.evening=this.evening
      shader.vertexShader='varying vec3 barkPoint;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        barkPoint=position+vec3(instanceMatrix[3].x,0.,instanceMatrix[3].z);
        vMapUv=uv+instanceMatrix[3].xz*.35;
      `)
      shader.fragmentShader=`
        varying vec3 barkPoint;
        uniform sampler2D weathering;
        uniform float wetness;
        uniform bool evening;
      `+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float groove=texture2D(map,vMapUv*vec2(1.9,1.25)).r;
        vec2 local=vec2(barkPoint.x+barkPoint.z,barkPoint.y);
        vec3 mottling=texture2D(weathering,local*.94).rgb;
        float root=1.-smoothstep(.02,.43,barkPoint.y);
        float moss=smoothstep(.66,.93,mottling.g+.34*root+.29*(groove-.5));
        float lichen=smoothstep(.71,.79,mottling.r+.24*(groove-.5));
        diffuseColor.rgb*=.28+groove*1.42+.37*mottling.b;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.29,.194),lichen*.77);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.57,.84,.34),moss);
        diffuseColor.rgb*=1.-.55*root-.18*wetness;
      `).replace('#include <opaque_fragment>',`
        if(evening){
          // Wet branches catch the last skylight at glancing angles.
          vec3 eye=normalize(vViewPosition);
          float grazing=1.-clamp(dot(normal,eye),0.,1.);
          float up=dot(reflect(-eye,normal),viewMatrix[1].xyz);
          float sheen=(.085+.48*wetness)*grazing*grazing;
          outgoingLight+=vec3(.09,.11,.16)*sheen*smoothstep(-.4,.6,up);
        }
        #include <opaque_fragment>
      `)
    }
    geometries.timber=geometries.plaster=geometries.box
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
    const granite=new T.MeshPhongMaterial({map:this.tex.cliff,specular:0x6a6a6a,shininess:19})
    if(this.index>=4){
      // Linear data. Green carries cavity shading, red and blue the two
      // slopes of the same fracture field. Reuse it across mountain scenes.
      const cut=this.tex.fracture??=new T.TextureLoader().load('/surfaces/fracture.webp')
      cut.wrapS=cut.wrapT=T.RepeatWrapping
      granite.defines={MOUNTAIN:1,DETAIL:this.quality>=2?1:0}
    }
    granite.onBeforeCompile=shader=>{
      shader.uniforms.weathering={value:this.tex.weathering}
      shader.uniforms.lichen={value:this.tex.grass}
      shader.uniforms.fracture={value:this.tex.fracture}
      shader.uniforms.crag={value:this.tex.crag}
      shader.uniforms.cragNormal={value:this.tex.crag.userData.relief}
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
    for(const surface of [timber,plaster,bark,granite,bed]){
      surface.normalMap=surface.map.userData.relief
      surface.normalScale.setScalar(surface===granite?1.45:surface===bark?1.24:surface===timber?1.03:.72)
      const project=surface.onBeforeCompile
      surface.customProgramCacheKey=()=>project.toString()
      surface.onBeforeCompile=shader=>{
        project(shader)
        shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',
          '#include <color_vertex>\nvNormalMapUv=vMapUv;')
      }
    }
    const wear=this.index<2?this.tex.weathering:null
    const tile=roofing(this.tex.giwa,false,wear),thatch=roofing(this.tex.straw,true,wear)
    const pottery=marketWare(this.tex.grain,true,this.index<2)
    const basket=marketWare(this.tex.grain,false)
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
    const surfaces={
      coverGranite:granite,
      pan:edge(this.tex.giwa),stalk:edge(this.tex.straw),lantern,
      tent:awningCloth,tentEnd:awningCloth,fish,herb,slate,scroll,mat:woven,brass,ring:brass,
      porcelain,bottle:porcelain,broth,scallion:bowl,kimchi,rice,quilt,lid:pottery,
      paint,pane,fruit,pottery,basket,foundation,awning:awningCloth,shortAwning:awningCloth,window:paper,brick,tile,thatch,
      blossom,oldBlossom:blossom,oldPine:pine,oldPineBark:bark,
      shade,furrow:bed,gravel:chips,water,linen:fabric,leaves,pine,bowl,bark,pineBark:bark,oldBark:bark,oldLeaves:leaves,timber,plaster,granite,cobble:granite
    }
    if(this.index===4){
      campFinishes(geometries,surfaces,this.tex)
      for(const type of ['leaves','oldLeaves']) if(surfaces[type]) surfaces[type].userData.leaf=true
    }
    // Thin details already sit on a casting roof, façade or piece of furniture.
    const sheltered=new Set([paper,pane,paint,fruit,rice,broth,kimchi,porcelain,brass,fish,quilt,bowl,slate,herb,scroll,woven])
    if(this.index===2){
      prisonFinishes(geometries,surfaces,this.tex,canvas)
      surfaces.cellWall=dampMasonry(surfaces.cellWall)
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
    // Both LODs share the same skeleton, foliage placement and materials.
    // Release any geometry currently swapped out of the scene on chapter exit.
    if(this.quality) bark.addEventListener('dispose',()=>{
      const detached=new Set([...Object.values(trees),...Object.values(distant)])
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
        const mesh=batch(geometries[name],surfaces[name]||mat,items,!['shade','water','gravel','furrow','litter','stalk','pan','lid'].includes(name),group)
        if(name==='cellNumber') mesh.userData.localTexture=true
        if(name==='timber') this.timber.push({mesh,x,d,radius:detail?9:20})
        const shelter=name==='campCanvas'?'tent':name==='coverGranite'?'granite':name
        this.scene.userData.rainCover?.add(shelter,mesh,x,d)
        if(distant[name]) lod.push({mesh,near:trees[name],far:distant[name]})
      }
      if(cliffs){
        const wall=new T.Mesh(passCliffs(cliffs,Math.min(2,this.quality)),granite)
        wall.castShadow=wall.receiveShadow=true
        group.add(wall)
        if(vines){
          const cover=batch(spray,vines,ledgePlants(wall.geometry.attributes),false,group)
          if(cover) cover.receiveShadow=true
        }
      }
    }
    this.batches={}
    if(this.grass.positions.length){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(this.grass.positions,3))
      g.setAttribute('color',new T.Float32BufferAttribute(this.grass.colors,3))
      g.setIndex(this.grass.indices)
      this.grass=null
      const grass=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
      grass.onBeforeCompile=s=>{
        s.uniforms.wind=this.wind
        s.vertexShader='uniform float wind;\n'+s.vertexShader
          .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,0.);')
          .replace('#include <begin_vertex>',`
            #include <begin_vertex>
            float gust=sin(wind+position.x*.8+position.z*.51);
            float flutter=sin(wind*2.35+position.z*4.6+position.x*3.1);
            float flex=max(0.,position.y-.078);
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
      fire.y=fire.size===1.45 && !indoors?2.92:.025
    }
    const count=[260,850,850,1100][this.quality]
    const points=new T.BufferGeometry()
    const coords=Float32Array.from({length:count*3},(_,j)=>(this.rng()-.5)*(j%3===1?15:39))
    points.setAttribute('position',new T.BufferAttribute(coords,3))
    this.dust=new T.Points(points,new T.PointsMaterial({size:this.index===6?.075:.044,map:this.tex.glow,transparent:true,opacity:.83,depthWrite:false,color:this.index>=5?0xc6d8e8:0xffeda6}))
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
    for(const {light,power,moon} of this.fills) light.intensity=power*(1+(moon-1)*dark)*(1-.45*early)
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
    const sunlight=this.index===5?.86+.3*Math.sin(clock*.11+.6)+.12*Math.sin(clock*.047):1
    this.sun.intensity=looks[this.index][6]*(1-.28*this.wetness.value)*sunlight*this.moonlight
    const look=this.dawn.value>.5?9:this.night.value>.5?8:evening?7:this.index
    Object.assign(this.scene.userData.air,{clock:t,look,night:this.night.value,dawn:this.dawn.value,evening,sunlight:sunlight*(1-.3*this.wetness.value)})
    if(this.blades) this.blades.visible=Math.abs(p.x)<40 && p.d>-45 && p.d<120 && (this.quality>0||p.d>2)
    // District visibility depends only on position and quality. Revisit
    // the static tiles once per step instead of on every camera turn.
    if(this.tileQuality!==this.quality || (p.x-this.tileX)**2+(p.d-this.tileD)**2>.16){
      this.tileX=p.x
      this.tileD=p.d
      this.tileQuality=this.quality
      const range=[57,94,120,150][this.quality]
      const near=[18,31,45,58][this.quality]
      const trimRange=[16,22,28,36][this.quality]
      const treeRange=[39,39,46,62][this.quality]
      for(const plate of this.signs){
        plate.visible=Math.hypot(p.x-plate.position.x,p.d+plate.position.z)<near+11
      }
      for(const {x,d,detail,trim,group,lod} of this.tiles){
        const dist=(x-p.x)**2+(d-p.d)**2
        group.visible=dist<(trim?trimRange:detail?near:range)**2
        if(group.visible && lod.length){
          const close=dist<treeRange**2
          for(const item of lod) item.mesh.geometry=close?item.near:item.far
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
