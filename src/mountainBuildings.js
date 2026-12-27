import * as T from 'three'
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js'
import {random} from './field.js'
import {deck,groundHeight,waterHeight} from './relief.js'

const {lerp,smoothstep}=T.MathUtils
const noise=new ImprovedNoise()

// Static joinery. Every part of a material is merged into one mesh, with
// texture coordinates in metres so boards, beams and walls share a scale.
class Joinery{
  constructor(){this.parts={};this.frame=new T.Matrix4();this.rng=random(190)}
  at(x,y,d,yaw=0){this.frame.makeRotationY(yaw).setPosition(x,y,-d);return this}
  part(name){return this.parts[name]??={position:[],normal:[],uv:[],color:[],index:[]}}
  add(name,geometry,matrix,colour=0xffffff,shade){
    const part=this.part(name),first=part.position.length/3
    const m=matrix?this.frame.clone().multiply(matrix):this.frame
    const g=geometry.clone().applyMatrix4(m),tone=new T.Color(colour)
    part.position.push(...g.attributes.position.array)
    part.normal.push(...g.attributes.normal.array)
    part.uv.push(...g.attributes.uv.array)
    for(let i=0;i<g.attributes.position.count;i++){
      const k=shade?shade(geometry.attributes.position,i):1
      part.color.push(tone.r*k,tone.g*k,tone.b*k)
    }
    const index=g.index?.array??Array.from({length:g.attributes.position.count},(_,i)=>i)
    for(const i of index) part.index.push(first+i)
    g.dispose()
  }
  // Hewn timber: corners wander a few millimetres and the grain runs along
  // the longest side.
  box(name,x,y,z,w,h,l,colour,yaw=0,pitch=0,roll=0,rough=.012){
    const g=new T.BoxGeometry(w,h,l),p=g.attributes.position,uv=g.attributes.uv,n=g.attributes.normal
    const seed=x*7.1+y*3.7+z*5.3,offset=this.rng()*3
    for(let i=0;i<p.count;i++){
      const px=p.getX(i),py=p.getY(i),pz=p.getZ(i)
      const j=k=>Math.sin(seed+k*91.7+Math.sign(px)*3.1+Math.sign(py)*5.7+Math.sign(pz)*9.3)*rough
      const face=Math.abs(n.getX(i))>.5?[pz,py,l,h]:Math.abs(n.getY(i))>.5?[px,pz,w,l]:[px,py,w,h]
      uv.setXY(i,...(face[2]>face[3]?[face[1]+offset,face[0]]:[face[0]+offset,face[1]]).map(v=>v*.62))
      p.setXYZ(i,px+j(1),py+j(2),pz+j(3))
    }
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')).setPosition(x,y,z)
    this.add(name,g,m,colour)
  }
  round(name,x,y,z,r,length,colour,{yaw=0,pitch=0,roll=0,taper=.86,sides=9}={}){
    const g=new T.CylinderGeometry(r*taper,r,length,sides,3)
    const p=g.attributes.position,uv=g.attributes.uv
    for(let i=0;i<p.count;i++){
      const a=Math.atan2(p.getZ(i),p.getX(i)),k=1+.05*Math.sin(a*3+x*3)+.03*Math.sin(p.getY(i)*4+z)
      p.setXYZ(i,p.getX(i)*k,p.getY(i),p.getZ(i)*k)
      uv.setXY(i,uv.getX(i)*Math.max(1,Math.round(r*8)),uv.getY(i)*length*.6)
    }
    g.computeVertexNormals()
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')).setPosition(x,y,z)
    this.add(name,g,m,colour)
  }
  lathe(name,x,y,z,profile,w,h,colour){
    const g=new T.LatheGeometry(profile.map(([r,v])=>new T.Vector2(r*w,v*h)),18)
    this.add(name,g,new T.Matrix4().makeTranslation(x,y,z),colour)
  }
  meshes(materials){
    return Object.entries(this.parts).map(([name,part])=>{
      const g=new T.BufferGeometry()
      for(const [key,size] of [['position',3],['normal',3],['uv',2],['color',3]]) g.setAttribute(key,new T.Float32BufferAttribute(part[key],size))
      g.setIndex(part.index)
      const mesh=new T.Mesh(g,materials[name])
      mesh.castShadow=mesh.receiveShadow=true
      return mesh
    })
  }
}

// Choga roof: overlapping courses of rice straw over a low hip, netted with
// straw rope. A shell hole leaves the rafters showing.
function thatch(kit,w,l,y,rise,hole){
  const nx=44,nz=34,hw=w/2+.62,hl=l/2+.62,long=hl>hw
  const height=(u,v)=>{
    const a=Math.abs(long?u:v),b=Math.max(0,(Math.abs(long?v:u)-.34)/.66)
    const t=Math.min(1,(a**3+b**3)**(1/3))
    const sag=.05*noise.noise(u*2.1+w,v*2.1+l,rise)*3
    return rise*(1-t**1.32)+sag*(1-t)-.022*((t*7)%1)
  }
  const positions=[],uv=[],index=[],shades=[]
  for(let j=0;j<=nz;j++) for(let i=0;i<=nx;i++){
    const u=i/nx*2-1,v=j/nz*2-1,edge=Math.max(Math.abs(u),Math.abs(v))
    // Round the corners in plan.
    const pull=1-.055*(Math.abs(u*v))**3
    const lip=smoothstep(edge,.93,1)
    positions.push(u*hw*pull,y+height(u,v)-lip*.17,v*hl*pull)
    const face=Math.abs(u*hw)*1.1>Math.abs(v*hl)?[v*hl,u*hw]:[u*hw,v*hl]
    uv.push(face[0]*.75,face[1]*.75)
    shades.push(.82+.25*noise.noise(u*5,v*5,rise)+.1*edge)
    if(j<nz&&i<nx){
      const x=(i+.5)/nx*2-1,z=(j+.5)/nz*2-1
      if(hole&&Math.hypot((x-hole[0])*1.5,(z-hole[1])*1.25)+.16*noise.noise(x*7,z*7,2)<hole[2]) continue
      const a=j*(nx+1)+i,b=a+1,c=a+nx+1
      index.push(a,c,b,b,c,c+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  kit.add('straw',g,null,0xb29a72,(_,i)=>shades[i])
  // Cut straw ends hang below the eaves in an uneven fringe.
  const fringe=[],fuv=[],find=[]
  const loop=[]
  const n=150
  for(let i=0;i<=n;i++){
    const t=i/n*4,side=Math.floor(t)%4,f=(t%1)*2-1
    const [u,v]=[[f,1],[1,-f],[-f,-1],[-1,f]][side],pull=1-.055*Math.abs(u*v)**3
    loop.push([u*hw*pull,y+height(u,v)-.17,v*hl*pull])
  }
  loop.forEach(([x,top,z],i)=>{
    fringe.push(x,top+.01,z,x*.985,top-.17-.05*Math.sin(i*2.7)-.03*Math.sin(i*7.1),z*.985,x*.86,top-.1,z*.86)
    const run=i/n*(hw+hl)*4*.75
    fuv.push(run,0,run,.17,run,.7)
    if(i<n) for(let k=0;k<2;k++){const a=i*3+k;find.push(a,a+1,a+3,a+1,a+4,a+3)}
  })
  const f=new T.BufferGeometry()
  f.setAttribute('position',new T.Float32BufferAttribute(fringe,3))
  f.setAttribute('uv',new T.Float32BufferAttribute(fuv,2))
  f.setIndex(find)
  f.computeVertexNormals()
  kit.add('straw',f,null,0x8d7654)
  if(!hole) for(const across of [true,false]) for(let k=-3;k<=3;k++){
    const fixed=k/3.6,points=[]
    for(let i=0;i<=16;i++){
      const s=(i/16*2-1)*.97,[u,v]=across?[s,fixed]:[fixed,s]
      points.push(new T.Vector3(u*hw,y+height(u,v)+.018,v*hl))
    }
    kit.add('rope',new T.TubeGeometry(new T.CatmullRomCurve3(points),24,.016,4),null,0x8f7a54)
  }
}

function house(kit,{x,d,w,l,rise,state,face,y,base}){
  const span=face?l:w,depth=face?w:l,ruined=state==='burnt',yaw=face*Math.PI/2
  kit.at(x,Math.max(y,base+.1),d,yaw)
  const wood=ruined?0x2a2320:0x8a6a50,dark=ruined?0x1c1816:0x63493a,clay=ruined?0x6c5d50:0xc9b08c
  const front=depth/2,room=front-1.05,back=-depth/2+.12,left=-span/2+.12,right=-left
  const top=ruined?2.1:2.42,rng=random(Math.round(x*31+d*7)),low=base-Math.max(y,base+.1)-.2
  // Stone footing carries the floor above the mud.
  kit.box('stone',0,(low+.3)/2,0,span+.16,.3-low,depth+.16,0x9b948a,0,0,0,.04)
  const wall=(x0,z0,x1,z1,h)=>{
    const length=Math.hypot(x1-x0,z1-z0),turn=Math.atan2(-(z1-z0),x1-x0),bays=Math.max(1,Math.round(length/1.5))
    for(let i=0;i<bays;i++){
      const t=(i+.5)/bays,cut=ruined?h*(.45+.5*rng()):h
      kit.box('plaster',lerp(x0,x1,t),.3+cut/2,lerp(z0,z1,t),length/bays,cut,.16,clay,turn,0,0,.02)
    }
    for(let i=0;i<=bays;i++) kit.box('timber',lerp(x0,x1,i/bays),.3+h/2,lerp(z0,z1,i/bays),.15,h*(ruined?.7+.35*rng():1),.2,dark,turn,0,ruined?(rng()-.5)*.12:0)
    if(!ruined) for(const v of [.42,h*.55,h]) kit.box('timber',(x0+x1)/2,.3+v,(z0+z1)/2,length,.12,.19,wood,turn)
  }
  wall(left,back,right,back,top);wall(left,back,left,room,top);wall(right,back,right,room,top);wall(left,room,right,room,top)
  // Open porch: planked floor on posts, with papered doors behind it.
  if(!ruined){
    for(let i=0;i<Math.round(span/.24);i++) kit.box('timber',-span/2+.14+i*.24,.5,room+.52,.225,.06,1,i%3?0x91704f:0x7d5e45)
    for(let i=0;i<=3;i++){
      const u=lerp(-span/2+.18,span/2-.18,i/3)
      kit.round('timber',u,1.42,front-.13,.085,2.4,dark)
      kit.box('stone',u,.14,front-.13,.36,.3,.36,0x8d877e,0,0,0,.04)
    }
    kit.box('timber',0,2.62,front-.13,span+.3,.17,.17,wood)
    const doors=Math.max(2,Math.round(span/2.2))
    for(let i=0;i<doors;i++){
      const u=(i+.5)/doors*span-span/2,torn=state==='shelled'&&i%2
      for(const side of [-1,1]){
        kit.box('paper',u+side*.33,1.43,room+.1,.6,1.62,.03,torn?0x77705f:0xd9cdb0,torn?side*.3:0)
        for(let k=0;k<4;k++) kit.box('timber',u+side*.33+(k-1.5)*.19,1.43,room+.13,.022,1.64,.03,dark)
        for(let k=0;k<6;k++) kit.box('timber',u+side*.33,.72+k*.29,room+.135,.62,.022,.03,dark)
      }
      for(const side of [-1,1]) kit.box('timber',u+side*.7,1.43,room+.12,.09,1.85,.11,wood)
      kit.box('timber',u,2.32,room+.12,1.5,.1,.12,wood)
    }
    const rafters=Math.round(span/.5)
    for(let i=0;i<=rafters;i++){
      const u=lerp(-span/2-.4,span/2+.4,i/rafters)
      for(const side of [-1,1]) kit.round('timber',u,2.78,side*(depth/2+.12),.05,1.2,0x7c5f48,{pitch:Math.PI/2+side*.26})
    }
    thatch(kit,span,depth,2.98,rise,state==='shelled'?[.3,.25,.55]:null)
    if(state==='shelled') for(let i=0;i<7;i++) kit.round('timber',-.4+i*.5,3.1+rise*.3,.3,.05,depth*.9,dark,{pitch:Math.PI/2+.22*(i%2?1:-1)})
    // What the household left on the porch and under the eaves.
    for(let i=0;i<4;i++) for(let k=0;k<5;k++) kit.lathe('dried',-span/2+.6+i*.17,2.2-k*.13,room+.2,[[0,0],[.5,.2],[.5,.7],[0,1]],.09,.14,i%2?0xb4541d:0x8a2413)
    kit.lathe('jar',span/2-.6,.3+.23,room+.4,[[.3,0],[.46,.3],[.5,.6],[.34,.93],[.38,1],[0,.98]],.52,.6,0x5a3423)
    kit.box('straw',-.2,.6,room+.5,1.3,.05,.7,0xa58a5c,.1)
  }else{
    for(let i=0;i<9;i++) kit.round('timber',(rng()-.5)*span,.5+rng()*1.2,(rng()-.5)*depth*.8,.07,1.6+rng()*2.4,dark,{yaw:rng()*3,pitch:.7+rng()*.9})
    kit.round('timber',0,2.2,0,.12,span*.8,dark,{roll:Math.PI/2-.18})
    for(let i=0;i<26;i++) kit.box('plaster',(rng()-.5)*span,.34,(rng()-.5)*depth,.2+rng()*.4,.16,.2+rng()*.3,0x51473f,rng()*3,rng()*.4)
  }
}

function sack(kit,x,y,z,yaw,tone){
  const g=new T.SphereGeometry(.5,10,7),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getY(i),w=p.getZ(i),flat=k=>Math.sign(k)*Math.abs(2*k)**.55/2
    p.setXYZ(i,flat(u)*.82,flat(v)*.3+.02*Math.sin(u*9+x*5),flat(w)*.46)
  }
  g.computeVertexNormals()
  kit.add('straw',g,new T.Matrix4().makeRotationY(yaw).setPosition(x,y,z),tone)
}

export function buildings(art,plan){
  const kit=new Joinery(),rng=random(77),stones=[]
  const ground=(x,d)=>groundHeight(x,d)
  const stone=(x,y,d,w,h,l)=>stones.push({x,y,d,w,h,l,yaw:rng()*6.28,tone:.7+rng()*.45})
  for(const item of plan.houses){
    house(kit,item)
    for(let i=0;i<46;i++){
      const t=rng()*4,s=(t%1)-.5,[u,v]=[[s,.5],[s,-.5],[.5,s],[-.5,s]][Math.floor(t)]
      const x=item.x+u*(item.w+.1),d=item.d+v*(item.l+.1)
      stone(x,Math.max(ground(x,d),item.y-.1)+.1,d,.34+rng()*.2,.26,.3)
    }
  }
  for(const {x,d,w,l,h} of plan.walls){
    const along=Math.max(w,l),thick=Math.min(w,l),wide=w>l
    for(let y=0;y<h;y+=.21) for(let s=-along/2+.14;s<along/2-.05;s+=.29) for(const side of [-1,1]){
      const top=y>h-.25,u=s+(rng()-.5)*.1+(Math.round(y/.21)%2)*.13,v=side*(thick*.24)
      const px=x+(wide?u:v),pd=d+(wide?v:u)
      stone(px,ground(px,pd)+y+.08,pd,.36+rng()*.1,(top?.2:.25)+rng()*.06,.34+rng()*.08)
    }
  }
  // Half the works are stacked logs, half are straw rice sacks filled with
  // earth. Both keep the exact .8 x .95 m profile of their cover block.
  plan.breastworks.forEach(({x,d,w,h},n)=>{
    const y=ground(x,d)
    kit.at(x,y,d)
    if(n%2){
      for(let row=0;row<4;row++) for(let i=0;i<Math.floor(w/.78);i++)
        for(const side of row<2?[-1,1]:[0]) sack(kit,-w/2+.42+i*.78+(row%2)*.2-(row%2&&i===Math.floor(w/.78)-1?.2:0),.12+row*.235,side*.2,(rng()-.5)*.16,[0x9b875f,0x8a7650,0xa8946c][Math.floor(rng()*3)])
    }else{
      for(let row=0;row<4;row++) kit.round('bark',0,.13+row*.235,(row%2?.06:-.05),.135,w,0x8a7565,{roll:Math.PI/2,taper:.93})
      for(const u of [-w/2+.4,0,w/2-.4]) for(const side of [-1,1]) kit.round('bark',u,.42,side*.24,.06,1.05,0x6f5c4e)
    }
    for(let i=0;i<14;i++) stone(x+(rng()-.5)*w,y+.02,d+.42+rng()*.2,.2+rng()*.2,.16,.2)
  })
  for(const {x,d,y,supply} of plan.crates){
    kit.at(x,y,d)
    for(let row=0;row<4;row++) for(const side of [-1,1]) kit.box('timber',0,.13+row*.2,side*.51,1.56,.19,.045,row%2?0xb08a5c:0x9c7750)
    for(const side of [-1,1]) for(let row=0;row<4;row++) kit.box('timber',side*.76,.13+row*.2,0,.045,.19,1,0xa17c54)
    for(const u of [-.62,.62]) for(const side of [-1,1]) kit.box('timber',u,.43,side*.545,.1,.84,.03,0x745238)
    // The lid stands open on the south side, over cartridge packets and lint.
    for(let i=0;i<5;i++) kit.box('timber',-.64+i*.32,.87,.14-(i%2)*.02,.3,.035,.78,0xb8925f,0,0,0,.006)
    kit.box('cloth',-.35,.82,-.36,.5,.1,.26,0xcfc3a5,.1);kit.box('cloth',.3,.82,-.36,.44,.12,.24,0x7a3029,-.06)
    kit.round('rope',0,.62,-.57,.02,.44,0xb79b68,{roll:Math.PI/2})
    if(supply===0) kit.round('timber',.98,.5,.1,.03,1.3,0x5c4030,{roll:.12})
  }
  for(const {kind,x,d,w,l,h,y} of plan.props){
    kit.at(x,y,d)
    if(kind==='rick'){
      kit.lathe('straw',0,-.1,0,[[.42,0],[.5,.1],[.5,.46],[.56,.5],[.34,.78],[.08,1],[0,1]],w*.94,h,0xb79a62)
      kit.round('rope',0,h*.5,0,w*.49,.05,0x7d663f,{taper:1,sides:18})
    }else if(kind==='woodpile'){
      for(let row=0;row<6;row++) for(let i=0;i<Math.floor(l/.21);i++) kit.round('bark',(rng()-.5)*.08,.1+row*.19,-l/2+.12+i*.21+(row%2)*.05,.095+rng()*.012,w*.94,0x97806c,{roll:Math.PI/2,taper:.97,sides:7})
    }else if(kind==='jars'){
      const along=Math.max(w,l),n=Math.floor(along/.55)
      for(let i=0;i<n;i++) for(const side of [-1,1]){
        const s=.74+rng()*.26,u=-along/2+.3+i*.55,v=side*.24
        const px=w>l?u:v,pz=w>l?v:u
        kit.lathe('jar',px,-.02,pz,[[.3,0],[.44,.2],[.5,.52],[.36,.86],[.4,.9],[.4,.93],[.16,1],[0,1.02]],.56*s,h*s,rng()>.5?0x55301f:0x3e2519)
      }
    }else if(kind==='cart'){
      const long=l>w,part=(a,py,b,aw,ph,bl,c,r=0)=>long?kit.box('timber',b,py,a,bl,ph,aw,c,0,r):kit.box('timber',a,py,b,aw,ph,bl,c,0,0,r)
      const run=Math.max(w,l),wide=Math.min(w,l)
      for(let i=0;i<7;i++) part(-run*.32+i*run*.105,.78,0,run*.1,.05,wide*.62,i%2?0x86664a:0x745640)
      for(const side of [-1,1]){
        part(0,.7,side*wide*.3,run*.98,.11,.09,0x5f4636);part(-run*.03,1.02,side*wide*.31,run*.7,.05,.05,0x5f4636)
        const ring=new T.TorusGeometry(.56,.05,6,26),m=new T.Matrix4().makeRotationY(long?Math.PI/2:0).setPosition(long?side*wide*.42:0,.6,long?0:side*wide*.42)
        kit.add('timber',ring,m,0x4c382c)
        for(let k=0;k<6;k++) kit.box('timber',long?side*wide*.42:0,.6,long?0:side*wide*.42,.05,1.06,.05,0x5c4334,long?Math.PI/2:0,0,k*Math.PI/6)
      }
      for(let i=0;i<4;i++) sack(kit,long?(i%2-.5)*.6:-.6+i*.4,.96,long?-.6+i*.4:(i%2-.5)*.4,i,0x9b875f)
    }else if(kind==='table'){
      for(let i=0;i<4;i++) kit.box('timber',0,.79,-l/2+.13+i*.25,w,.05,.24,0x8f6d4e)
      for(const u of [-1,1]) for(const v of [-1,1]) kit.round('timber',u*(w/2-.12),.38,v*(l/2-.12),.045,.78,0x664b39,{pitch:v*.1})
      kit.box('paper',.05,.823,.02,.95,.006,.62,0xcbb98e,.12,0,0,.002);kit.box('timber',-.5,.84,.1,.07,.03,.3,0x3b2d26,.5)
    }else if(kind==='shelter'){
      for(const side of [-1,1]){
        kit.round('bark',side*(w/2-.15),1,0,.05,2.2,0x7a6656)
        const g=new T.PlaneGeometry(w,1.95,12,6),p=g.attributes.position
        for(let i=0;i<p.count;i++) p.setZ(i,-.12*Math.sin((p.getX(i)/w+.5)*Math.PI)*(1-Math.abs(p.getY(i)))+.02*Math.sin(p.getX(i)*9))
        g.computeVertexNormals()
        kit.add('cloth',g,new T.Matrix4().makeRotationFromEuler(new T.Euler(-side*.84,0,0)).setPosition(0,1.22,side*.74),side>0?0x8a7f63:0x7d745c)
      }
      kit.round('bark',0,2,0,.045,w+.4,0x7a6656,{roll:Math.PI/2})
      for(let i=0;i<3;i++) kit.box('straw',-1+i,.09,.1,.8,.1,1.9,0x9c8558,.05*i)
    }else if(kind==='cairn'||kind==='well'){
      const hollow=kind==='well'
      for(let row=0;row<h/.2;row++){
        const t=row*.2/h,r=hollow?w*.42:w*.46*(1-.8*t)
        for(let k=0;k<Math.max(3,r*17);k++){
          const a=k/Math.max(3,r*17)*6.28+row*.3
          stone(x+Math.cos(a)*r,y+.08+row*.2,d+Math.sin(a)*r,.36,.26,.34)
        }
      }
      if(hollow) for(const side of [-1,1]) kit.round('timber',side*.8,.9,0,.06,1.9,0x5f4a3b)
      if(hollow) kit.round('timber',0,1.8,0,.05,1.8,0x5f4a3b,{roll:Math.PI/2})
    }
  }
  // Timber crossing: logs side by side on two stringers, with trestle piers.
  // The middle can fall, so mountainStage.js draws that.
  kit.at(deck.x,deck.height,deck.d)
  const run=deck.halfLength*2
  for(let i=0;i<run/.29;i++) if(Math.abs(i*.29+.15-deck.halfLength)>4.5) kit.round('timber',-deck.halfLength+.15+i*.29,-.1-(i%3)*.012,(rng()-.5)*.14,.135,deck.halfWidth*2+.44,[0x8c7560,0x7b6552,0x978270][i%3],{pitch:Math.PI/2,taper:.95,sides:8})
  for(const side of [-1,1]){
    const bank=deck.halfLength-4.5,middle=4.5+bank/2
    for(const end of [-1,1]){
      kit.round('bark',end*middle,-.38,side*1.9,.19,bank,0x77634f,{roll:Math.PI/2,taper:.96})
      for(const rail of [.52,.98]) kit.round('timber',end*middle,rail,side*(deck.halfWidth+.12),.055,bank,0x8d7763,{roll:Math.PI/2})
    }
    for(let i=0;i<=6;i++) if(i<2 || i>4) kit.round('bark',lerp(-deck.halfLength+.2,deck.halfLength-.2,i/6),.42,side*(deck.halfWidth+.12),.075,1.3,0x6d5a4a)
    for(const u of [-5.2,0,5.2]) kit.round('bark',u,-1.35,side*2,.17,2.4,0x5f4e42,{pitch:side*.08})
  }
  for(const u of [-5.2,0,5.2]) kit.round('bark',u,-.66,0,.14,5,0x5f4e42,{pitch:Math.PI/2})
  // The village zelkova, tied with a straw rope for the autumn rite.
  const {x,d}=plan.elder,ey=ground(x,d)
  kit.at(x,ey,d)
  const limb=(a,b,r0,r1)=>{
    const v=new T.Vector3().subVectors(b,a),g=new T.CylinderGeometry(r1,r0,v.length(),10,3),uv=g.attributes.uv
    for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*Math.max(1,Math.round(r0*6)),uv.getY(i)*v.length()*.5)
    kit.add('bark',g,new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize())).setPosition(a.clone().add(b).multiplyScalar(.5)),0x85766a)
  }
  const elder=[],o=(a,b,c)=>new T.Vector3(a,b,c)
  limb(o(0,-.5,0),o(.1,2.6,0),.98,.66)
  for(let k=0;k<6;k++){
    const a=k*1.05+.3,mid=o(Math.cos(a)*1.9,4.5+k%2*.8,Math.sin(a)*1.9),tip=o(Math.cos(a+.2)*3.7,7+k%3*.7,Math.sin(a+.2)*3.7)
    limb(o(.1,2.3,0),mid,.36,.21);limb(mid,tip,.21,.09)
    const root=o(Math.cos(a)*1.5,-.25,Math.sin(a)*1.5);limb(o(Math.cos(a)*.6,.5,Math.sin(a)*.6),root,.3,.1)
    elder.push({x:x+mid.x,y:ey+mid.y,d:d-mid.z,a})
    for(let j=0;j<4;j++){
      const turn=a+(j-1.5)*.75,from=mid.clone().lerp(tip,.35+j*.2)
      const end=from.clone().add(o(Math.cos(turn)*(1.5+j%2*.6),1+.45*j,Math.sin(turn)*(1.5+j%2*.6)))
      limb(from,end,.1,.025)
      elder.push({x:x+end.x,y:ey+end.y,d:d-end.z,a:turn,twig:true})
    }
  }
  kit.round('rope',.05,1.3,0,.84,.09,0xbfa673,{taper:1,sides:20})
  for(let k=0;k<9;k++) kit.box('paper',Math.cos(k*.7)*.86,1.13,Math.sin(k*.7)*.86,.09,.3,.01,0xd9d2c0,-k*.7+1.57)

  const surface=(map,colour,extra={})=>{
    const m=new T.MeshStandardMaterial({map,normalMap:map.userData.relief??null,color:colour,roughness:.88,vertexColors:true,...extra})
    m.normalScale.setScalar(1.15)
    m.onBeforeCompile=shader=>{
      shader.uniforms.weathering={value:art.tex.weathering};shader.uniforms.wetness=art.wetness
      shader.vertexShader='varying vec3 spot;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nspot=position;')
      shader.fragmentShader='uniform sampler2D weathering; uniform float wetness; varying vec3 spot;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec3 stain=texture2D(weathering,vec2(spot.x+spot.z,spot.y)*.31).rgb;
          float streak=texture2D(weathering,vec2((spot.x+spot.z)*.9,spot.y*.09)).g;
          diffuseColor.rgb*=(.62+.52*stain.r)*(.78+.34*streak)*(1.-.24*wetness);`)
        .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,roughness*.55,wetness*.8);')
    }
    m.customProgramCacheKey=()=>'mountain joinery'
    return m
  }
  const t=art.tex,cloth=surface(t.linen,0xffffff,{side:T.DoubleSide}),straw=surface(t.straw,0xffffff,{side:T.DoubleSide,roughness:1})
  const materials={timber:surface(t.timber,new T.Color(1.4,1.4,1.4)),plaster:surface(t.plaster,new T.Color(1.35,1.35,1.35),{roughness:1}),stone:surface(t.foundation,0xf4ecdf,{roughness:.95}),
    straw,rope:straw,cloth,bark:surface(t.bark,new T.Color(1.35,1.4,1.3)),paper:surface(t.linen,0xffffff),
    jar:surface(t.grain,0xffffff,{roughness:.24}),dried:surface(t.grain,0xffffff,{roughness:.5})}
  const group=new T.Group()
  group.add(...kit.meshes(materials))
  return {group,stones,elder:{root:{x,y:ey,d},tips:elder}}
}
