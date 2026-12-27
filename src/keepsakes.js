import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {random} from './field.js'

// Things the Han family uses every day. Each has one address in the yard and
// is drawn there again, broken or burnt, when Jun-seo comes back in Ashes.
// Nothing here touches the collision plan. Coordinates are metres.
export const homeplace={
  jars:{x:-5.15,d:3.75},        // Sun-hee's jangdokdae
  hearth:{x:5.05,d:3.3},        // the outdoor summer kitchen
  carrier:{x:4.03,d:3.98},      // Dae-hyun's A-frame, leaning on the wall
  letters:{x:2.84,d:3.668,y:.555},// Eun-ji's first letters below the window
  squares:{x:-2.35,d:7},        // her hopping squares in the yard
  notches:{x:-1.305,d:3.73}     // both children's heights on the door post
}

function sheet(width,height,draw){
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  draw(canvas.getContext('2d'),width,height)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return map
}
const decal=(art,map,...place)=>decals(art,map,[place])
// Copies of one print go up as a single mesh.
function decals(art,map,places){
  const material=new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  const pose=new T.Object3D()
  const mesh=new T.Mesh(mergeGeometries(places.map(([x,y,d,w,h,yaw,flat])=>{
    pose.position.set(x,y,-d)
    pose.rotation.set(flat?-Math.PI/2:0,yaw,0,'YXZ')
    pose.updateMatrix()
    return new T.PlaneGeometry(w,h).applyMatrix4(pose.matrix)
  })),material)
  mesh.userData.localTexture=true
  mesh.receiveShadow=true
  art.scene.add(mesh)
  return mesh
}
function writer(art){
  const put=(...args)=>art.shape(...args)
  // A stick between two points, for lashed frames and bundles.
  const stick=(a,b,r,color,type='pole')=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=a[2]-b[2]
    const length=Math.hypot(dx,dy,dz)
    put(type,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r*2,length,r*2,color,
      Math.atan2(dx,dz),Math.acos(dy/length))
  }
  return {put,stick}
}

function sauceJars(art,burnt){
  const {put,stick}=writer(art)
  const {x,d}=homeplace.jars
  const rng=random(77)
  // Two courses of fieldstone, packed with clay.
  for(let row=0;row<2;row++) for(let i=0;i<6;i++) for(let k=0;k<3;k++){
    put('rock',x-.42+k*.42+rng()*.05,.075+row*.12,d-1.12+i*.45+rng()*.06,.5,.2,.52,
      burnt?0x5c5650:[0xa39a89,0x8d8679,0xb4a996][(i+k)%3],rng()*6)
  }
  const top=.29
  put('foundation',x,top-.055,d,1.18,.1,2.55,burnt?0x564f49:0xa89c87)
  const pots=[[.22,-.86,1.12],[.24,-.1,1.24],[.2,.74,1.02],[-.3,-.98,.78],[-.32,-.4,.84],[-.3,.2,.72],[-.33,.76,.8],[-.3,1.12,.52]]
  pots.forEach(([dx,dd,s],i)=>{
    const u=x+dx,v=d+dd,color=burnt?0x40322b:[0x6b412c,0x4f3026,0x5d3a2b][i%3]
    if(burnt && ![1,4,7].includes(i)){
      // The foot of each jar stays where she set it. The walls fell outward.
      put('bowl',u,top,v,.5*s,.2*s,.5*s,color,i)
      for(let k=0;k<11;k++){
        const a=k*2.4+i,r=.18+.36*rng()
        put('rock',u+Math.cos(a)*r,k%3?top+.03:top+.05,v+Math.sin(a)*r,.2*s*rng()+.07,.026,.15*s,k%4?color:0x7b5542,a,.5*rng(),.3)
      }
      if(i===0||i===2) put('shade',u,top+.004,v,.9,.9,1,0x2a1a12,0,-Math.PI/2)
      return
    }
    put('pottery',u,top,v,.7*s,.78*s,.7*s,color)
    if(!burnt || i!==4) put('lid',u,top+.755*s,v,.55*s,.13*s,.55*s,burnt?0x372b26:0x76482f)
    if(i===1){
      // A left-laid straw rope guards this year's soy sauce, with red
      // peppers and charcoal tied into it.
      const y=top+.57*s,r=.347*s
      for(let k=0;k<20;k++){
        const a=k*.31416,b=a+.31416
        stick([u+r*Math.cos(a),y+.012*(k%2),v+r*Math.sin(a)],[u+r*Math.cos(b),y+.012*((k+1)%2),v+r*Math.sin(b)],.013,burnt?0x2b2320:0xc8a566)
        if(k%2===0 && !(burnt && k%3)) put('fruit',u+(r+.02)*Math.cos(a),y-.07,v+(r+.02)*Math.sin(a),.034,.12,.034,
          burnt?0x241d1b:k%4?0xb32418:0x1e1b1b)
      }
    }
  })
  art.shadow(x,d,2.1,3.5)
  // Gourd dipper on the smallest lid.
  if(!burnt) put('bowl',x-.3,top+.46,d+1.12,.2,.09,.17,0xd3aa65,.6)
}

function kitchen(art,burnt){
  const {put,stick}=writer(art)
  const {x,d}=homeplace.hearth
  const clay=burnt?0x5a4d44:0xb28d66,dark=burnt?0x26211f:0x3d2b22
  put('plaster',x,.24,d,.98,.48,1.72,clay)
  put('plaster',x,.5,d,1.05,.07,1.8,burnt?0x4b423c:0xa98159)
  for(const z of [-.4,.42]){
    put('box',x-.496,.2,d+z,.012,.29,.36,0x15110f)
    stick([x-.505,.37,d+z-.2],[x-.505,.37,d+z+.2],.022,dark)
  }
  // Two iron cauldrons outlast the roof above them.
  for(const [z,s] of [[-.42,.68],[.42,.56]]){
    put('bowl',x,.4,d+z,s,.24,s,0x25262a)
    put('pole',x,.61,d+z,s*1.09,.03,s*1.09,0x303136)
    const thrown=burnt&&z<0
    put('lid',thrown?x-.86:x,thrown?.04:.63,d+z-(thrown?.35:0),s*1.02,.12,s*1.02,burnt?0x352f2c:0x2d2e33,0,0,thrown?.34:0)
    if(thrown){
      put('broth',x,.585,d+z,s*.86,.01,s*.86,0x57606a)
      for(let i=0;i<9;i++) put('rock',x+.21*Math.sin(i*2.1),.595,d+z+.2*Math.cos(i*2.1),.05,.012,.04,0x2b2725,i)
    }
  }
  if(!burnt){
    art.steam.push({x,d:d-.42,y:.78})
    put('lantern',x-.49,.13,d-.4,.03,.02,.24,0xff8c3a,0,0,Math.PI/2)
  }
  const rng=random(55)
  for(let row=0;row<4;row++) for(let i=0;i<6-row;i++){
    if(burnt && (row>1 || i%3===2)) continue
    const z=d+1.12+(i+row*.5)*.16,r=.062+.02*rng()
    stick([x-.38+.05*rng(),.09+row*.135,z],[x+.36+.08*rng(),.09+row*.135,z],r,burnt?0x211c1a:[0x8a6540,0x74513a,0x9b7650][i%3])
  }
  // Four posts and a brushwood lean-to over the stove.
  const posts=[[-.62,-1.02],[-.62,1.02],[.5,-1.02],[.5,1.02]]
  for(const [i,[u,v]] of posts.entries()){
    const h=(u<0?1.95:2.25)*(burnt?[.5,.92,.36,.74][i]:1)
    stick([x+u,0,d+v],[x+u+(burnt?.06*i:0),h,d+v],.048,burnt?0x1f1a18:0x6d4a31)
  }
  if(!burnt){
    for(let i=0;i<15;i++){
      const z=d-1.24+i*.177
      stick([x-.92,1.82+.02*(i%3),z],[x+.72,2.33+.02*(i%2),z+.04],.055,i%2?0xc09a5c:0xa98149)
    }
  }else for(let i=0;i<8;i++){
    const z=d-1.1+i*.31
    stick([x-1.05+.3*rng(),.03,z],[x+.1+.4*rng(),i%3?.07:.62,z+.5*(rng()-.5)],.032,i%3?0x231e1c:0x5d5650)
  }
  art.shadow(x,d,1.9,2.9)
}

function carrier(art,burnt){
  const {put,stick}=writer(art)
  const {x,d}=homeplace.carrier
  const wood=burnt?0x54443a:0x9a7046,lash=burnt?0x3e3631:0xc9a766
  // The same frame stands against the wall, or lies where it fell.
  const at=(u,y,z)=>burnt?[x-.35+u,.05+z*.6+.02*y,d+.18+y*.72]:[x+u,y,d+.4-.3*y+z]
  for(const s of [-1,1]){
    stick(at(s*.31,0,0),at(s*.13,1.32,0),.03,wood)
    stick(at(s*.25,.44,0),at(s*.22,.62,.44),.022,wood)
    stick(at(s*.16,1.12,.02),at(s*.2,.5,-.05),.017,lash)
  }
  for(const y of burnt?[.38,.98]:[.38,.68,.98]) stick(at(-.27+.13*y,y,0),at(.27-.13*y,y,0),.022,wood)
  if(!burnt) for(let i=0;i<13;i++){
    const u=(i%5-2)*.085,y=.62+Math.floor(i/5)*.09
    const [px,py,pd]=at(u,y,.2+.03*(i%3))
    stick([px-.3,py,pd],[px+.32,py+.03*Math.sin(i),pd+.05*Math.cos(i*2)],.02,i%2?0x7e5b3b:0xa58152)
  }
  // His long-handled hoe and sickle, on pegs beside the door frame.
  if(!burnt){
    stick([x-.2,2.02,d-.24],[x-.2,1.02,d-.2],.016,0xa67c4c)
    put('box',x-.27,1.0,d-.19,.19,.075,.016,0x4c4f52,0,0,.3)
  }else{
    put('box',x-.05,.03,d+.62,.19,.075,.016,0x5e4336,.7,1.5,.3)
    stick([x+.05,.03,d+.66],[x+.32,.03,d+.8],.016,0x241e1c)
  }
}

// Drawn stroke by stroke in charcoal, larger and less even toward the end.
function firstLetters(art,burnt){
  const {x,d,y}=homeplace.letters
  const glyphs=[
    [[[0,1],[5,1],[4,8]],[[7,0],[7,10]],[[7,4],[9,4]]],          // 가
    [[[0,1],[0,7],[5,6]],[[7,0],[7,10]],[[7,4],[9,4]]],          // 나
    [[[5,1],[0,1],[0,7],[5,7]],[[7,0],[7,10]],[[7,4],[9,4]]],    // 다
    null,
    [[[2,0],[4,0]],[[0,2],[6,2]],[[3,3],[1,4],[3,6],[5,4],[3,3]],[[8,0],[8,6]],[[8,3],[10,3]],[[2,7],[2,10],[9,10]]], // 한
    [[[4,0],[2,2],[4,4],[6,2],[4,0]],[[0,5.4],[9,5.4]],[[2,7],[2,10],[8,10]]],  // 은
    [[[0,1],[6,1],[3,5],[0,9]],[[3,5],[6,9]],[[8,0],[8,10]]]      // 지
  ]
  const map=sheet(1024,256,(c,w,h)=>{
    const rng=random(1211)
    c.lineCap=c.lineJoin='round'
    let u=34
    glyphs.forEach((strokes,i)=>{
      if(!strokes){u+=50;return}
      const s=11.4+(i>3?2.6:0)+rng()*1.5,top=52+rng()*34-(i>3?16:0)
      c.save()
      c.translate(u,top)
      c.rotate((rng()-.5)*.12)
      for(const line of strokes) for(let pass=0;pass<3;pass++){
        c.strokeStyle=`rgba(${burnt?'16,13,12':'43,34,31'},${burnt?.5:.56})`
        c.lineWidth=11-pass*2
        c.beginPath()
        line.forEach(([a,b],k)=>c[k?'lineTo':'moveTo'](a*s+(rng()-.5)*5,b*s+(rng()-.5)*5))
        c.stroke()
      }
      c.restore()
      u+=i>3?158:134
    })
    // Dry charcoal catches only the raised grain of the plaster.
    c.globalCompositeOperation='destination-out'
    for(let i=0;i<5200;i++){
      c.fillStyle=`rgba(0,0,0,${.25+rng()*.6})`
      c.fillRect(rng()*w,rng()*h,1+rng()*4,1+rng()*2)
    }
    if(burnt){
      c.globalCompositeOperation='destination-over'
      const soot=c.createLinearGradient(0,0,0,h)
      soot.addColorStop(0,'rgba(20,16,14,.34)')
      soot.addColorStop(1,'rgba(20,16,14,0)')
      c.fillStyle=soot
      c.fillRect(0,0,w,h)
      // Rain has rinsed the wall around her letters back to pale plaster.
      for(let i=0;i<46;i++){
        const x=60+rng()*(w-120),y=66+rng()*112,r=34+rng()*46
        const rinse=c.createRadialGradient(x,y,0,x,y,r)
        rinse.addColorStop(0,'rgba(205,184,154,.42)')
        rinse.addColorStop(1,'rgba(205,184,154,0)')
        c.fillStyle=rinse
        c.fillRect(x-r,y-r,r*2,r*2)
      }
    }
  })
  decal(art,map,x,y,d,1.12,.28,Math.PI).name='firstLetters'
}

function hoppingSquares(art,burnt){
  const {x,d}=homeplace.squares
  const map=sheet(384,768,(c,w,h)=>{
    const rng=random(90)
    c.lineCap='round'
    const line=(points)=>{
      for(let i=1;i<points.length;i++) for(let k=0;k<26;k++){
        if(burnt && rng()<.43) continue
        const t=k/26,[a,b]=points[i-1],[p,q]=points[i]
        c.strokeStyle=burnt?`rgba(150,138,124,${.13+.24*rng()})`:`rgba(246,226,186,${.13+.27*rng()})`
        c.lineWidth=4+rng()*5
        c.beginPath()
        c.moveTo(a+(p-a)*t+rng()*3,b+(q-b)*t+rng()*3)
        c.lineTo(a+(p-a)*(t+.045)+rng()*3,b+(q-b)*(t+.045)+rng()*3)
        c.stroke()
      }
    }
    const l=60,r=w-60,m=w/2,rows=[h-40,h-200,h-350,h-500,h-640]
    line([[l,rows[0]],[l,rows[4]],[r,rows[4]],[r,rows[0]],[l,rows[0]]])
    for(const y of rows.slice(1,4)) line([[l,y],[r,y]])
    line([[m,rows[1]],[m,rows[2]]])
    line([[l,rows[3]],[r,rows[4]]])
    line([[r,rows[3]],[l,rows[4]]])
    const arc=[]
    for(let i=0;i<=10;i++) arc.push([m-Math.cos(i*.314)*(r-m),rows[4]-Math.sin(i*.314)*70])
    line(arc)
  })
  decal(art,map,x,.024,d,1.55,3.1,.05,true)
  const {put}=writer(art)
  // The five pebbles for gonggi, and one small straw shoe left behind.
  for(let i=0;i<5;i++) put('rock',x+.98+.12*Math.cos(i*2.2),.035,d-1.1+.13*Math.sin(i*1.9),.065,.05,.055,burnt?0x6b645d:0xd8cdbb,i)
  if(burnt){
    const u=x+.42,v=d-.58
    put('fruit',u,.03,v,.095,.05,.2,0x8d7350,.7)
    put('fruit',u-.018,.056,v-.022,.066,.03,.11,0x1f1916,.7)
    put('ring',u-.02,.066,v-.03,.1,.15,.09,0xa48a60,.7,Math.PI/2)
  }
}

function heights(art,burnt){
  const {put}=writer(art)
  const {x,d}=homeplace.notches
  // Pale cuts, one pair each New Year. Jun-seo's stop well above Eun-ji's.
  for(const [y,side] of [[.86,-1],[.95,-1],[1.04,-1],[1.11,-1],[1.17,-1],[1.02,1],[1.13,1],[1.27,1],[1.41,1],[1.55,1],[1.63,1]]){
    put('box',x+side*.034,y,d,.05,.011,.006,burnt?0xb49878:0xf0cf9a,0,0,side*.05)
    put('box',x+side*.034,y-.009,d,.05,.006,.006,0x1e1714,0,0,side*.05)
  }
}

function eaves(art,burnt){
  const {put,stick}=writer(art)
  // Fermenting soybean blocks and red peppers tied up to dry.
  for(let i=0;i<3;i++){
    const x=-2.05-i*.42,y=2.42,d=4.07
    stick([x,2.84,d],[x,burnt?2.42-.1*i:1.98,d],.009,burnt?0x2a2320:0xbd9a5c)
    if(burnt) continue
    for(const k of [0,1]) put('quilt',x,y-.05-k*.27,d,.2,.17,.14,k?0xa7713c:0x946033,.2*i)
  }
  for(let i=0;i<2;i++){
    const x=2.2+i*.5,d=4.06
    stick([x,2.84,d],[x,burnt?2.36:1.72,d],.009,burnt?0x2a2320:0xbd9a5c)
    for(let k=0;k<(burnt?5:22);k++){
      const a=k*2.4,y=2.42-k*.03
      put('fruit',x+.055*Math.cos(a),y,d+.045*Math.sin(a),.036,.13,.036,burnt?0x1e1816:k%5?0xb5281a:0x8a1d15,a,.7)
    }
  }
}

export function familyYard(art,burnt){
  sauceJars(art,burnt)
  kitchen(art,burnt)
  carrier(art,burnt)
  heights(art,burnt)
  eaves(art,burnt)
  if(typeof document==='undefined' || !art.scene) return
  firstLetters(art,burnt)
  hoppingSquares(art,burnt)
}

// The March First declaration, as set by the Boseongsa press: the title and
// the opening sentence, read top to bottom from the right.
export function declarations(art,walls){
  if(typeof document==='undefined' || !art.scene) return
  const text=['吾等은玆에我朝鮮의獨立國임과','朝鮮人의自主民임을宣言하노라','此로써世界萬邦에告하야','人類平等의大義를克明하며','此로써子孫萬代에誥하야','民族自存의正權을永有케하노라']
  const map=sheet(512,360,(c,w,h)=>{
    c.fillStyle='#dccfae'
    c.fillRect(0,0,w,h)
    const rng=random(33)
    for(let i=0;i<900;i++){
      c.fillStyle=`rgba(${rng()>.5?'120,92,54':'250,242,218'},${rng()*.12})`
      c.fillRect(rng()*w,rng()*h,2+rng()*26,1)
    }
    c.fillStyle='#211b18'
    c.textAlign='center'
    c.font='700 54px "Noto Serif KR","Noto Serif CJK KR",serif'
    ;[...'宣言書'].forEach((letter,i)=>c.fillText(letter,w-50,86+i*92))
    c.font='600 22px "Noto Serif KR","Noto Serif CJK KR",serif'
    text.forEach((line,i)=>[...line].forEach((letter,k)=>c.fillText(letter,w-124-i*42,38+k*21)))
    c.globalAlpha=.8
    for(let i=0;i<4;i++) for(let k=0;k<13;k++) c.fillRect(w-388-i*24,32+k*22,11,13)
  })
  const loose=random(301)
  decals(art,map,[
    ...walls.map(([x,y,d,yaw])=>[x,y,d,.62,.44,yaw]),
    ...Array.from({length:16},(_,i)=>[(loose()-.5)*5,.021+i*.0004,6+loose()*36,.34,.24,loose()*6.28,true])
  ])
}
