import * as T from 'three'
import {SetArt,serif} from './setArt.js'
import {bearing,clamp,distance,point,random} from './field.js'
import {covered,edge,hole,reedbed,shore,thin,wreck} from './riverPlaces.js'
import {write} from './hangul.js'
import {Cords,inHand} from './cords.js'

// What makes it a river: ice you can read, a rope, a door and a lantern that
// comes looking. The white holds, the black doesn't, and the snow won't say.
const facts=game=>game.ops?.facts??{}
const during=(game,event)=>game.objective?.event===event

// Planks, two ledges and a ring, standing on its foot.
const planks=[
  ...[-2,-1,0,1,2].map(i=>[i*.166,.88,0,.158,1.74+.02*(i%2),.034,i%2?0x7d6446:0x8a7050]),
  [0,.3,.035,.8,.1,.035,0x5f4930],[0,1.42,.035,.8,.1,.035,0x5f4930],[0,.88,.03,.8,.07,.03,0x5f4930],
  [.3,.94,-.03,.035,.12,.02,0x24201d],[-.395,.88,0,.035,1.78,.05,0x54402b]
]
const flat=Math.PI/2
function door(game){
  const {way,slid=0,door,standing,hole:state}=facts(game),man=game.ops?.who('oldman')
  if(!man || man.hidden) return null
  if(standing===1) return {x:5.6,d:75.4,y:-.02,yaw:.12}
  if(way==='door'){
    if(state===2 && door===2) return null
    // Pushed out over the black until it reaches both edges of the hole.
    return {x:3.15+slid*(hole.x-.9-3.15)-.85,d:45+.2*slid,y:.06,yaw:flat+.1,pitch:flat-.02}
  }
  // On his back, also when he lies down under it.
  if(man.pose==='prone') return {x:man.x-.85*Math.sin(man.yaw),d:man.d-.85*Math.cos(man.yaw),y:.36,yaw:man.yaw,pitch:flat-.06}
  return {x:man.x-.25*Math.sin(man.yaw),d:man.d-.25*Math.cos(man.yaw),y:.2,yaw:man.yaw,pitch:-.13}
}
const crack=(c,w,h,level)=>{
  const rng=random(37),reach=w*(.18+.1*level)
  c.lineCap='round'
  for(let i=0;i<5+level*2;i++){
    let a=i/(5+level*2)*6.28+rng()*.7,x=w/2,y=h/2
    c.lineWidth=3.4-.2*level+rng()*1.6
    c.strokeStyle=i%3?'rgba(214,232,240,.92)':'rgba(6,14,22,.85)'
    c.beginPath()
    c.moveTo(x,y)
    for(let r=0;r<reach;r+=w*.045){
      a+=(rng()-.5)*.9
      x+=Math.cos(a)*w*.045
      y+=Math.sin(a)*w*.045
      c.lineTo(x,y)
    }
    c.stroke()
  }
}
const water=(c,w,h)=>{
  const rng=random(91),round=(r,rough)=>{
    c.beginPath()
    for(let i=0;i<22;i++){
      const a=i/22*6.283,q=w*r*(1-rough+rng()*rough*2)
      c.lineTo(w/2+Math.cos(a)*q,h/2+Math.sin(a)*q)
    }
    c.closePath()
  }
  c.fillStyle='#b9cad2'
  round(.44,.07)
  c.fill()
  c.fillStyle='#05090d'
  round(.36,.06)
  c.fill()
  for(let i=0;i<7;i++){
    // Pieces of it, floating.
    const a=rng()*6.3,q=w*(.1+rng()*.2)
    c.fillStyle=['#8fa6b1','#6f8793','#a9bcc4'][i%3]
    c.beginPath()
    for(let j=0;j<4;j++) c.lineTo(w/2+Math.cos(a)*q+(rng()-.5)*w*.13,h/2+Math.sin(a)*q+(rng()-.5)*w*.13)
    c.fill()
  }
}
const sets=[
  {id:'door',look:'wood',far:44,parts:planks,at:door},
  {id:'hole',far:46,shadow:false,at:game=>facts(game).hole?{...hole,y:.022,yaw:.4}:null,page:{w:2.7,l:2.4,px:384,clear:true,draw:water}},
  {id:'wreck',far:46,shadow:false,at:game=>facts(game).water?{...wreck,y:.022,yaw:1.9}:null,page:{w:2.9,l:2.5,px:384,clear:true,draw:water}},
  {id:'crack',far:9,shadow:false,level:game=>Math.ceil((game.ops?.strain??0)*4),at:game=>game.ops?.strain>.12?game.ops.cracked:null,
    page:{w:3,l:3,px:384,clear:true,draw:crack}},
  // The house he is going to have again: four lines and a door.
  {id:'house',far:22,shadow:false,at:game=>facts(game).ashore?{x:5.6,d:77,y:.02,yaw:.12}:null,page:{w:3.4,l:3.4,px:384,clear:true,draw(c,w,h){
    c.strokeStyle='rgba(38,52,66,.8)'
    c.lineWidth=7
    c.lineJoin='round'
    const k=w/3.4
    c.beginPath()
    for(const [x,y] of [[1.22,3.28],[.24,3.24],[.3,.3],[3.12,.24],[3.16,3.26],[2.2,3.3]]) c.lineTo(x*k,y*k)
    c.stroke()
  }}},
  // Written where he sat, for whoever comes past after him.
  {id:'name',far:16,shadow:false,level:game=>game.deeds?.has('lesson')?2:1,
    at:game=>during(game,'parting')?{x:-1.12,d:72.02,y:.02,yaw:-.64}:null,
    page:{w:1.05,l:.7,px:384,clear:true,draw(c,w,h,level){
      const rng=random(5)
      const mark=(text,y,size)=>write(c,text,w/2-size*1.02,y-size*.5,size,{rng,weight:.1})
      c.strokeStyle='rgba(34,48,62,.9)'
      mark('돌이',level>1?h*.32:h*.5,h*(level>1?.4:.55))
      if(level>1) mark('순덕',h*.74,h*.34)
    }}},
  // The bundles they have brought out of the reeds.
  {id:'bundle',far:20,parts:[[0,.14,0,.36,.26,.28,0x8e8268],[0,.27,0,.09,.07,.09,0x776b54],[.0,.14,0,.38,.05,.3,0x5d5340]],at:game=>during(game,'reeds')||during(game,'pay')||during(game,'rope')?{x:reedbed.x-1.2,d:reedbed.d+3.2,yaw:.5}:null}
]

const size={w:92,l:58},middle=(shore.south+shore.north)/2
// One photograph's worth of river, painted from the same numbers he falls by.
function surface(){
  const low=document.createElement('canvas'),nw=736,nh=464
  low.width=nw
  low.height=nh
  const lc=low.getContext('2d'),image=lc.createImageData(nw,nh),rng=random(5077)
  for(let j=0;j<nh;j++) for(let i=0;i<nw;i++){
    const x=(i+.5)/nw*size.w-size.w/2,d=middle+size.l/2-(j+.5)/nh*size.l
    const t=thin(x,d),snow=covered(d+.7*Math.sin(x*.7)+.4*Math.sin(x*2.1)),k=(j*nw+i)*4
    // Old white ice, blue where it starts to matter, black where it is a lid on the water.
    const dark=t*t*(3-2*t),grain=(rng()-.5)*9
    const mix=(a,b,s)=>a*(1-s)+b*s
    const near=clamp((dark-.12)*5,0,1)*(1-dark)
    image.data[k]=mix(mix(mix(196,12,dark),118,near*.35),206,snow)+grain
    image.data[k+1]=mix(mix(mix(212,22,dark),168,near*.35),216,snow)+grain
    image.data[k+2]=mix(mix(mix(222,34,dark),196,near*.35),226,snow)+grain
    image.data[k+3]=255
  }
  lc.putImageData(image,0,0)
  const canvas=document.createElement('canvas')
  canvas.width=2048
  canvas.height=1291
  const c=canvas.getContext('2d'),px=2048/size.w
  c.imageSmoothingQuality='high'
  c.drawImage(low,0,0,2048,1291)
  const at=(x,d)=>[(x+size.w/2)*px,(middle+size.l/2-d)*px]
  for(let i=0;i<1150;i++){
    // Stars underneath. They only show where there is nothing else to see.
    const x=(rng()-.5)*size.w,d=shore.south+rng()*(shore.north-shore.south)
    if(thin(x,d)<.9 || covered(d)>.1) continue
    const [u,v]=at(x,d)
    c.fillStyle=`rgba(210,226,255,${.25+.6*rng()**2})`
    c.beginPath()
    c.arc(u,v,.7+.8*rng()**3,0,7)
    c.fill()
  }
  for(let i=0;i<190;i++){
    // Old cracks, healed white.
    let x=(rng()-.5)*size.w*.9,d=shore.south+1+rng()*(shore.north-shore.south-2),a=rng()*6.28
    c.strokeStyle=`rgba(226,238,244,${.12+.4*rng()})`
    c.lineWidth=.6+rng()*1.3
    c.beginPath()
    for(let j=0;j<5+rng()*16;j++){
      if(covered(d)>.3) break
      c.lineTo(...at(x,d))
      a+=(rng()-.5)*.8
      x+=Math.cos(a)*.42
      d+=Math.sin(a)*.42
    }
    c.stroke()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return map
}

// How high a waist is, on a boy and on a man.
const girth=[.66,.92]
const up=new T.Vector3(0,1,0),from=new T.Vector3(),to=new T.Vector3(),matrix=new T.Matrix4(),turn=new T.Quaternion(),scale=new T.Vector3(),nowhere=new T.Matrix4().makeScale(0,0,0)
export class RiverArt extends SetArt {
  constructor(scene,tex){
    super(scene,tex,sets)
    const map=surface(),plane=new T.PlaneGeometry(size.w,size.l)
    plane.rotateX(-Math.PI/2)
    // Pale ice carries what light there is, so it reads by night as well.
    this.ice=new T.Mesh(plane,new T.MeshPhongMaterial({map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.05,specular:0x7f93a8,shininess:54,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
    this.ice.position.set(0,.012,-middle)
    this.ice.receiveShadow=true
    scene.add(this.ice)
    this.cords=new Cords(scene,{radius:.0105,links:9})
    const sole=new T.CircleGeometry(1,10)
    sole.rotateX(-Math.PI/2)
    this.prints=new T.InstancedMesh(sole,new T.MeshBasicMaterial({color:0x33424f,transparent:true,opacity:.42,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),420)
    this.prints.frustumCulled=false
    // What he has rolled: the line it drew in the snow, and the stone or the hole at the end.
    const strip=new T.PlaneGeometry(1,1)
    strip.rotateX(-Math.PI/2)
    const mark=color=>new T.MeshBasicMaterial({color,transparent:true,opacity:.6,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})
    this.lines=new T.InstancedMesh(strip,mark(0x43535f),40)
    this.holes=new T.InstancedMesh(sole,new T.MeshBasicMaterial({color:0x04080c,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),40)
    this.rolled=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshLambertMaterial({color:0x6a625a}),41)
    for(const mesh of [this.lines,this.holes,this.rolled]){
      mesh.count=0
      mesh.frustumCulled=false
      scene.add(mesh)
    }
    for(let i=0;i<420;i++) this.prints.setMatrixAt(i,nowhere)
    this.trod=Array(420).fill(null)
    this.nextPrint=0
    this.last=new Map()
    scene.add(this.prints)
    const glow=document.createElement('canvas')
    glow.width=glow.height=128
    const g=glow.getContext('2d'),fade=g.createRadialGradient(64,64,4,64,64,64)
    fade.addColorStop(0,'rgba(255,226,170,1)')
    fade.addColorStop(.55,'rgba(255,196,120,.62)')
    fade.addColorStop(1,'rgba(255,170,90,0)')
    g.fillStyle=fade
    g.fillRect(0,0,128,128)
    const light=new T.CanvasTexture(glow)
    light.colorSpace=T.SRGBColorSpace
    const pool=new T.PlaneGeometry(1,1)
    pool.rotateX(-Math.PI/2)
    this.pool=new T.Mesh(pool,new T.MeshBasicMaterial({map:light,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false,
      polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}))
    // A long thin cone with its point at the lantern.
    const cone=new T.CylinderGeometry(1,.02,1,20,1,true)
    cone.translate(0,.5,0)
    const tint=[]
    for(let i=0;i<cone.attributes.position.count;i++) tint.push(...cone.attributes.position.getY(i)>.5?[0,0,0]:[1,.8,.5])
    cone.setAttribute('color',new T.Float32BufferAttribute(tint,3))
    this.beam=new T.Mesh(cone,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.2,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false}))
    this.pool.visible=this.beam.visible=false
    this.pool.renderOrder=this.beam.renderOrder=3
    scene.add(this.pool,this.beam)
  }
  update(game,p,dt,view){
    const {ops}=game
    // The crack starts where he was standing when it started.
    if(ops && !(ops.strain>.12)) ops.cracked=point(p.x,p.d)
    if(ops?.cracked) Object.assign(ops.cracked,{y:.03,yaw:ops.cracked.x*9})
    super.update(game)
    this.tread(game,p,dt)
    this.tie(game,p,view)
    this.stones(game)
    this.seek(game)
  }
  // Fresh steps hold their shape. In the drift the wind has them in seconds.
  tread(game,p,dt){
    const walkers=[p,...['namil','dol','oldman'].map(id=>game.ops?.who(id))]
    let dirty=false
    for(const [n,a] of walkers.entries()){
      if(!a || a.hidden || a.pose || a.lift<-.2 || a===p && p.crouch>.6) continue
      const last=this.last.get(n)
      if(last && distance(last,a)<.37) continue
      const yaw=last?bearing(last,a):0,side=last?-last.side:1
      this.last.set(n,{x:a.x,d:a.d,side})
      if(!last || distance(last,a)>1.4 || a.d<shore.south-6 || a.d>shore.north+9) continue
      const i=this.nextPrint=(this.nextPrint+1)%this.trod.length
      this.trod[i]={age:0,x:a.x+side*.09*Math.cos(yaw),d:a.d-side*.09*Math.sin(yaw),yaw,size:n===2?.75:1}
      dirty=true
    }
    this.trod.forEach((t,i)=>{
      if(!t) return
      const was=t.age
      t.age+=dt*(covered(t.d)>.4?1:.12)
      if(t.age>16){this.trod[i]=null;this.prints.setMatrixAt(i,nowhere);dirty=true;return}
      if(was && Math.floor(was*2)===Math.floor(t.age*2)) return
      const s=t.size*clamp((16-t.age)/8,0,1)
      this.prints.setMatrixAt(i,matrix.compose(from.set(t.x,.03,-t.d),turn.setFromAxisAngle(up,-t.yaw),scale.set(.05*s,1,.125*s)))
      dirty=true
    })
    if(dirty) this.prints.instanceMatrix.needsUpdate=true
  }
  // Everybody's end is knotted round his waist, on the side the other one is.
  // Whatever nobody is pulling at lies on the ice.
  tie(game,p,view){
    const {ops}=game,f=facts(game),{cords}=this,who=id=>ops?.who(id)
    const him=who('namil'),dol=who('dol'),old=who('oldman'),mate=who('mate')
    const flatly=a=>a===p?p.crouch>.6:a.pose==='prone'
    const waist=a=>a.lift?Math.max(.09,girth[0]+a.lift):flatly(a)?.15:a.pose==='soaked'?.34:a===dol?girth[0]:girth[1]
    const end=(out,a,to)=>{
      if(a===p && inHand(view,out)) return out
      // The player's waist is behind his eyes when he lies down, the others' ahead of their feet.
      const turned=bearing(a,to),off=a.lift?.3:.15,lying=!flatly(a)?0:a===p?.62:-.15
      return out.set(a.x+off*Math.sin(turned)-lying*Math.sin(a.yaw),waist(a),-(a.d+off*Math.cos(turned)-lying*Math.cos(a.yaw)))
    }
    const link=(a,b,taut)=>{
      end(from,a,b)
      end(to,b,a)
      const span=from.distanceTo(to)
      cords.hang(from,to,span+(taut?.004:clamp(1.5/span,.24,.8)),.012)
    }
    const round=(a,turns)=>{
      if(flatly(a) || a.lift) return
      // The old man has his door on his back.
      const held=a===old && f.door!==1 && !f.way
      cords.loop({x:a.x-(held?.1*Math.sin(a.yaw):0),y:waist(a),z:-(a.d-(held?.1*Math.cos(a.yaw):0)),yaw:-a.yaw,wide:held?.46:a===dol?.155:.2,deep:held?.34:a===dol?.135:.19},turns)
    }
    // Untied when they step ashore: the player has it, for whoever needs it next.
    const ashore=!ops||f.home||during(game,'parting')||f.water!=null,pulling=!!view.knuckles && ops?.active
    cords.begin()
    if(f.water===2 && during(game,'lost')) link(p,mate,pulling)
    if(him && !ashore){
      const winding=ops.active && ops.holding?.startsWith('wind-') && who(ops.holding.slice(5))
      if(!f.rope) cords.hang(from.set(edge.x-.9,.03,-(edge.d-1.4)),to.set(edge.x+.7,.03,-(edge.d-1)),2,.02)
      else{
        // Whoever goes first, the rope goes the same way round.
        const line=[p,...f.tossed?[him,...f.carried?[]:[dol],old]:[dol,old]]
        const tied=a=>a===him || a===dol && f.dolTied || a===old && f.oldTied
        for(const [i,a] of line.entries()) if(i && tied(a)) link(line[i-1],a,a===dol && pulling && f.hole===1),round(a,2)
        if(!f.tossed && distance(p,him)<9 && distance(p,him)>1.6) link(p,him),round(him,2)
      }
      if(winding){
        // As far round him as it has got, and the end of it in his hand.
        const turns=ops.held/.95
        round(winding,turns)
        if(inHand(view,from)) to.set(winding.x+.16*Math.sin(bearing(winding,p)),waist(winding)+.02*turns,-(winding.d+.16*Math.cos(bearing(winding,p)))),cords.hang(from,to,from.distanceTo(to)*1.06)
      }
    }
    cords.end()
  }
  stones(game){
    const tossed=facts(game).tossed??[],stone=game.ops?.stone
    let lines=0,holes=0,rolled=0
    const draw=(x,d,u,v,ok,moving)=>{
      const long=Math.hypot(u-x,v-d)
      if(lines<40) this.lines.setMatrixAt(lines++,matrix.compose(from.set((x+u)/2,.028,-(d+v)/2),turn.setFromAxisAngle(up,-Math.atan2(u-x,v-d)),scale.set(.045,1,long)))
      if(!ok && holes<40) this.holes.setMatrixAt(holes++,matrix.compose(from.set(u,.034,-v),turn.identity(),scale.set(.17,1,.15)))
      if(ok) this.rolled.setMatrixAt(rolled++,matrix.compose(from.set(u,.045,-v),turn.setFromAxisAngle(up,moving?long*9:u*7),scale.set(.055,.042,.05)))
    }
    for(const [x,d,u,v,ok] of tossed.slice(-39)) draw(x,d,u,v,ok)
    if(stone) draw(stone.fx,stone.fd,stone.x,stone.d,1,true)
    this.lines.count=lines
    this.holes.count=holes
    this.rolled.count=rolled
    for(const mesh of [this.lines,this.holes,this.rolled]) mesh.instanceMatrix.needsUpdate=true
  }
  seek(game){
    const pool=game.ops?.pool,lamp=game.ops?.who('lamp')
    this.pool.visible=this.beam.visible=!!pool && !!lamp
    if(!this.pool.visible) return
    this.pool.position.set(pool.x,.05,-pool.d)
    this.pool.scale.set(5.6*(pool.size??1),1,5.4*(pool.size??1))
    this.pool.material.opacity=.62*pool.on
    from.set(lamp.x,1.25,-lamp.d)
    to.set(pool.x,.05,-pool.d).sub(from)
    const long=to.length()
    this.beam.position.copy(from)
    this.beam.quaternion.setFromUnitVectors(up,to.divideScalar(long))
    this.beam.scale.set(2.1,long,2.1)
    this.beam.material.opacity=.16*pool.on
  }
}
