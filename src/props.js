import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {random} from './field.js'
import {write} from './hangul.js'

// The small things the story keeps coming back to. One shape for each,
// wherever it is: on the ground (field.props), in somebody's hand
// (a.holding) or in Jun-seo's own (game.held).
//
// Metres. Every prop rests on y=0 with its front towards +z. Paper lies face
// up. Things made to be gripped have their grip at userData.grip.
const {PI,abs,sin,cos,sqrt,min,max}=Math
const vector=(...v)=>new T.Vector3(...v)
const at=(x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1)=>new T.Matrix4().compose(vector(x,y,z),
  new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),Array.isArray(s)?vector(...s):vector(s,s,s))
const tint=new T.Color()

export class Shape{
  parts=[]
  add(geometry,color,matrix,shade){
    const g=geometry.index?geometry.toNonIndexed():geometry
    if(matrix) g.applyMatrix4(matrix)
    const {position}=g.attributes
    const colors=new Float32Array(position.count*3)
    for(let i=0;i<position.count;i++){
      tint.set(typeof color==='function'?color(position.getX(i),position.getY(i),position.getZ(i),i):color)
      if(shade) tint.multiplyScalar(shade(position.getX(i),position.getY(i),position.getZ(i),i))
      tint.toArray(colors,i*3)
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    for(const name of Object.keys(g.attributes)) if(!['position','normal','color'].includes(name)) g.deleteAttribute(name)
    this.parts.push(g)
    return this
  }
  box(w,h,l,color,...where){return this.add(new T.BoxGeometry(w,h,l),color,at(...where))}
  rod(a,b,r,color,r2=r,sides=10){
    const from=vector(...a),to=vector(...b),along=to.clone().sub(from)
    const g=new T.CylinderGeometry(r2,r,along.length(),sides,1)
    const m=new T.Matrix4().compose(from.add(to).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(vector(0,1,0),along.normalize()),vector(1,1,1))
    return this.add(g,color,m)
  }
  // Rows of [radius, height], from the outside of the foot to the inside.
  turned(rows,color,sides=32,where){return this.add(new T.LatheGeometry(rows.map(([x,y])=>new T.Vector2(x,y)),sides),color,where)}
  ball(rx,ry,rz,color,where,shade){
    const m=(where??new T.Matrix4()).clone().multiply(new T.Matrix4().makeScale(rx,ry,rz))
    return this.add(new T.SphereGeometry(1,18,12),color,m,shade)
  }
  rope(points,r,color=0xbd9a62,closed=false,step=.014){
    const curve=new T.CatmullRomCurve3(points.map(p=>vector(...p)),closed,'centripetal')
    const length=curve.getLength(),steps=max(6,Math.round(length/step)),sides=7
    const g=new T.TubeGeometry(curve,steps,r,sides,closed)
    // Three strands laid to the right. Paint the grooves between them.
    const {position}=g.attributes,shade=new Float32Array(position.count)
    for(let i=0;i<position.count;i++){
      const ring=Math.floor(i/(sides+1)),side=i%(sides+1)
      shade[i]=.66+.42*Math.abs(sin(1.5*(side/sides*2*PI+ring*step/(r*2.1))))
    }
    const lookup=g.index.array
    return this.add(g,color,null,(x,y,z,i)=>shade[lookup[i]])
  }
  get geometry(){return mergeGeometries(this.parts)}
}

const wood=0x8a6443,dark=0x4e382a,pale=0xb58f61,iron=0x37383a,brass=0xb98b45,ink='#2b2320'
const grainy=(tone,k=90)=>(x,y,z)=>tint.set(tone).multiplyScalar(.86+.2*Math.abs(sin(x*k+3*sin(y*k*.3)+z*k*.7))).getHex()

export function page(width,height,draw){
  if(typeof document==='undefined') return null
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  draw(canvas.getContext('2d'),width,height,random(width+height))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return map
}
// Mulberry paper: long pale fibres, folds that have picked up dirt.
export function paper(ctx,w,h,rng,base='#e4d5b4',folds=[]){
  ctx.fillStyle=base
  ctx.fillRect(0,0,w,h)
  for(let i=0;i<w*h/90;i++){
    ctx.fillStyle=rng()<.5?'#8a6a3f14':'#fff6dd1c'
    ctx.fillRect(rng()*w,rng()*h,2+rng()*13,1)
  }
  for(let i=0;i<5;i++){
    const x=rng()*w,y=rng()*h,r=w*(.08+.2*rng()),stain=ctx.createRadialGradient(x,y,0,x,y,r)
    stain.addColorStop(0,'#7c572e1c')
    stain.addColorStop(1,'#7c572e00')
    ctx.fillStyle=stain
    ctx.fillRect(0,0,w,h)
  }
  for(const [x,y] of folds){
    ctx.fillStyle='#5b412430'
    if(x) ctx.fillRect(x*w-1.5,0,3,h)
    if(y) ctx.fillRect(0,y*h-1.5,w,3)
    ctx.fillStyle='#fff4d830'
    if(x) ctx.fillRect(x*w+2,0,2,h)
    if(y) ctx.fillRect(0,y*h+2,w,2)
  }
}
// One side of an old beam, with the fire coming along it from the right.
function hewn(ctx,w,h,rng){
  ctx.fillStyle='#7b6248'
  ctx.fillRect(0,0,w,h)
  const stroke=(x,y,l,thick,color)=>{
    ctx.strokeStyle=color
    ctx.lineWidth=thick
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.bezierCurveTo(x+l*.3,y+(rng()-.5)*6,x+l*.7,y+(rng()-.5)*6,x+l,y+(rng()-.5)*5)
    ctx.stroke()
  }
  for(let i=0;i<46;i++){
    const x=rng()*w,r=40+rng()*70,cut=ctx.createLinearGradient(x,0,x+r,0)
    cut.addColorStop(0,'#2d1f1450')
    cut.addColorStop(1,'#b7946a14')
    ctx.fillStyle=cut
    ctx.fillRect(x,rng()*h*.6,r,h*(.3+.5*rng()))
  }
  for(let i=0;i<1500;i++) stroke(rng()*w-80,rng()*h,60+rng()*520,.6+rng()*1.3,rng()<.62?'#36261a48':'#c9a67a38')
  for(let i=0;i<5;i++){
    const x=w*(.08+.17*i+.06*rng()),y=h*(.2+.6*rng())
    for(let k=6;k>0;k--){
      ctx.fillStyle=k%2?'#3a281a90':'#86684a80'
      ctx.beginPath()
      ctx.ellipse(x,y,k*3.4,k*2.1,0,0,7)
      ctx.fill()
    }
  }
  for(let i=0;i<13;i++) stroke(rng()*w*.8,h*(.08+.84*rng()),180+rng()*560,1.6+rng()*2,'#150e09d0')
  const burnt=ctx.createLinearGradient(w*.56,0,w*.84,0)
  burnt.addColorStop(0,'#15110e00')
  burnt.addColorStop(.6,'#15110ec8')
  burnt.addColorStop(1,'#15110ef6')
  ctx.fillStyle=burnt
  ctx.fillRect(0,0,w,h)
  // Charcoal cracks into scales, and ash settles on their edges.
  for(let x=w*.72;x<w;x+=9+rng()*9) for(let y=0;y<h;y+=9+rng()*7){
    ctx.fillStyle=rng()<.5?'#3b363280':'#060504a0'
    ctx.fillRect(x,y,7+rng()*7,5+rng()*6)
  }
}
// A sheet of paper is never flat. lift(u,v) gives its height in metres.
export function leaf(map,w,h,lift,segments=14,where){
  const g=new T.PlaneGeometry(w,h,segments,segments)
  g.rotateX(-PI/2)
  const {position}=g.attributes
  for(let i=0;i<position.count;i++) position.setY(i,lift(position.getX(i)/w+.5,position.getZ(i)/h+.5))
  g.computeVertexNormals()
  if(where) g.applyMatrix4(where)
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({map,color:map?0xffffff:0xe4d5b4,roughness:.93,side:T.DoubleSide}))
  mesh.userData.localTexture=!!map
  return mesh
}

const people=['최성호','이동욱','윤남일','오만수','김덕재','한준서']
export const builders={
  // Half of the stick they broke in two. One end is worn, the other is a break.
  chalk(s,{whole}){
    const long=whole?.088:.046,r=.0072
    const g=new T.CylinderGeometry(r*.97,r,long,14,5)
    const {position}=g.attributes
    for(let i=0;i<position.count;i++){
      const end=position.getY(i)/long
      if(end>.49) position.setY(i,position.getY(i)+.0032*sin(position.getX(i)*760)+.0026*cos(position.getZ(i)*610))
      if(end<-.49) position.setX(i,position.getX(i)*.78),position.setZ(i,position.getZ(i)*.78)
    }
    g.computeVertexNormals()
    s.add(g,(x,y,z)=>y>.49*long?0xfffdf0:sin(x*4000+y*900)>.86?0xd9d3bf:0xf3eedd,at(0,r,0,0,0,PI/2-.02))
    return {grip:[0,r,0]}
  },
  // Square iron, hammered by hand and bent a little on the way out.
  nail(s){
    s.rod([0,.012,-.062],[.004,.012,.02],.0028,0x6f675d,.0055,5)
    s.rod([.004,.012,.02],[0,.012,.074],.0055,0x857b6e,.0062,5)
    s.box(.022,.02,.008,0x9a9083,0,.012,.077)
    return {grip:[0,.012,.03]}
  },
  // Coiled, with Father's knot in it: twice round, once towards yourself.
  rope(s){
    const points=[]
    for(let i=0;i<=54;i++){
      const a=i/54*3*2*PI,r=.135+.013*sin(a*1.7)+.008*(i/54)
      points.push([r*cos(a),.011+.019*(i/18)*.5+.006*sin(a*2.3),r*sin(a)])
    }
    points.push([.17,.03,.05],[.21,.012,.1],[.2,.011,.17],[.13,.011,.21])
    s.rope(points,.0105)
    knot(s,at(-.137,.034,.01,0,.2,0,.62),.03,.012)
    return {grip:[-.137,.034,0]}
  },
  // The two ends of the ox's rope, each through a fist with its tail hanging.
  // reins.js moves them with the hands and draws the rest of the way to her nose.
  reins(){
    const extra=[-1,1].map(s=>{
      const end=new Shape()
      end.rope([[s*.03,-.2,.05],[s*.012,-.13,.025],[0,-.06,-.02],[0,0,-.027],[0,.045,-.032],[0,.066,-.06],reinsLead],.0082,0xa98a58)
      return new T.Mesh(end.geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.95}))
    })
    return {extra}
  },
  // The same knot where it does its work: round a post, a shaft or a bar.
  knot(s,{r=.05,turn=0}){
    knot(s,at(0,0,0,0,turn),r)
  },
  // As much as a hand can hold.
  straw(s){
    for(let i=0;i<26;i++){
      const a=i*2.4,r=.004+.0055*Math.sqrt(i),x=r*cos(a),z=r*sin(a)
      s.rod([x,-.09-.03*sin(i*1.7),z],[x*3.4+.01*sin(i),.12+.05*cos(i*2.3),z*3.4],.0016,i%3?0xc9a45c:0xb18b48)
    }
    return {grip:[0,0,0],tool:true}
  },
  // A very small grave: turned earth, patted down, and stones laid along it.
  mound(s){
    const soil=(x,y,z)=>(Math.floor(x*38)+Math.floor(z*31)+Math.floor(y*44))%3?0x5a4633:0x6d5640
    s.ball(.36,.2,.6,soil,at(0,.02,0),(x,y,z)=>.8+.22*sin(x*31+z*17)*cos(z*43))
    for(let i=0;i<13;i++){
      const a=i/13*2*PI+.1*sin(i*5),r=.045+.022*Math.abs(sin(i*3.1))
      s.ball(r*1.3,r*.8,r,i%3?0x8d867b:0xa39b8e,at(.4*sin(a),.03,.64*cos(a),0,i))
    }
    return {}
  },
  // Wrists tied in front.
  cord(s){
    for(const y of [-.014,0,.014]) s.rope([...Array(10)].map((_,i)=>[.062*cos(i/10*2*PI),y+.004*sin(i),.034*sin(i/10*2*PI)]),.0052,0xa98a58,true)
    s.rope([[0,.01,.036],[.012,-.01,.05],[.006,-.05,.052],[.02,-.09,.047]],.005,0xa98a58)
  },
  letter(s,{text='어머니 저는 잘 있습니다'}){
    const map=page(384,544,(ctx,w,h,rng)=>{
      paper(ctx,w,h,rng,'#e6d8b8',[[0,.34],[0,.67]])
      ctx.strokeStyle=ink
      const words=text.split(' ')
      let x=w-78,y=52
      for(const word of words){
        if(y+word.length*42>h-40) y=52,x-=62
        y=write(ctx,word,x,y,42,{rng,down:true})+18
      }
    })
    return {extra:[leaf(map,.155,.22,(u,v)=>.003+.006*Math.abs(((v*3)%1)-.5)*2+.004*u*u)],grip:[0,.004,.1]}
  },
  // 독립선언서, run off in a hurry. Heavy columns and a hand-cut flag.
  handbill(s,{seed=1}){
    const map=page(384,544,(ctx,w,h,rng)=>{
      paper(ctx,w,h,rng,'#ddd0ae',[[.5,.5]])
      ctx.strokeStyle='#201a18'
      write(ctx,'독립선언서',w-96,40,56,{rng,down:true,weight:.15})
      for(let c=0;c<5;c++) write(ctx,['오등은 자에 아 조선의','독립국임과 조선인의','자주민임을 선언하노라','차로써 세계만방에','고하야 인류평등의'][c],w-150-c*44,48,31,{rng,down:true,weight:.1})
    })
    const curl=.011*random(seed)()
    return {extra:[leaf(map,.17,.24,(u,v)=>.003+curl*(u*2-1)**2+.008*max(0,v-.8)*5*u)],grip:[0,.004,.11]}
  },
  // Two pages folded shut. What it says outside is only a name.
  packet(s,{name='박민재'}){
    const map=page(320,448,(ctx,w,h,rng)=>{
      paper(ctx,w,h,rng,'#cfb888',[[0,.5]])
      ctx.strokeStyle='#7d2f25'
      ctx.lineWidth=4
      ctx.strokeRect(22,24,w-44,h-48)
      ctx.strokeStyle=ink
      write(ctx,name,w/2-36,h/2-name.length*39,76,{rng,down:true,weight:.11})
    })
    for(let i=0;i<3;i++) s.box(.142+.003*i,.0016,.2-.004*i,[0xd9c69b,0xcbb487,0xe2d2aa][i],.001*i,.0012+.0022*i,.001*(i%2),0,.012*i)
    s.rod([-.075,.0076,.03],[.075,.0076,.03],.0016,0x7a3f2c)
    return {extra:[leaf(map,.142,.2,(u,v)=>.0078+.0014*sin(u*3)+.002*max(0,v-.9)*10)],grip:[0,.005,.09]}
  },
  // Seong-ho's 명부. Open at the page that still has room on it.
  roster(s,{names=people}){
    const draw=side=>page(448,608,(ctx,w,h,rng)=>{
      paper(ctx,w,h,rng,side?'#e8dabb':'#e2d3b1')
      const inner=ctx.createLinearGradient(side?0:w,0,side?70:w-70,0)
      inner.addColorStop(0,'#3f2c1c66')
      inner.addColorStop(1,'#3f2c1c00')
      ctx.fillStyle=inner
      ctx.fillRect(0,0,w,h)
      ctx.strokeStyle='#8f3b2e70'
      ctx.lineWidth=1.6
      for(let c=0;c<=4;c++) ctx.strokeRect(38+c*93,34,.1,h-68)
      ctx.strokeRect(38,34,w-76,h-68)
      const list=side?names.slice(0,8):names.slice(8)
      ctx.strokeStyle=ink
      for(let i=0;i<min(8,list.length);i++){
        const c=3-Math.floor(i/2)
        write(ctx,list[i],38+c*93+18,48+i%2*272,56,{rng,down:true,weight:.085+.03*rng()})
      }
    })
    const lift=side=>(u,v)=>{
      const from=side?u:1-u
      return .011+.013*sin(min(1,from*2.2)*PI*.72)-.006*from+.0012*sin(v*9)
    }
    s.box(.318,.005,.222,0x3c4a52,0,.0025,0)
    for(const side of [-1,1]) s.box(.146,.009,.206,(x,y,z,i)=>i%4?0xd8c69f:0xc3ae82,side*.076,.008,0)
    for(let i=0;i<5;i++) s.rod([-.004,.007,-.085+i*.0425],[.004,.007,-.085+i*.0425],.0022,0x8c3e30)
    return {extra:[-1,1].map((x,side)=>leaf(draw(side),.148,.206,lift(side),14,at(x*.075,0,0))),grip:[0,.004,.1]}
  },
  slate(s,{text='은지'}){
    const map=page(384,288,(ctx,w,h,rng)=>{
      ctx.fillStyle='#283331'
      ctx.fillRect(0,0,w,h)
      for(let i=0;i<260;i++){
        ctx.fillStyle='#dfe4d80b'
        ctx.beginPath()
        ctx.ellipse(rng()*w,rng()*h,20+rng()*60,3+rng()*9,rng()*.5-.4,0,7)
        ctx.fill()
      }
      ctx.strokeStyle='#f0ead5'
      write(ctx,text,w/2-text.length*78,h/2-72,150,{rng,weight:.075})
    })
    s.box(.24,.012,.178,0x25302e,0,.007,0)
    for(const x of [-1,1]) s.box(.018,.017,.198,grainy(pale),x*.121,.0085,0)
    for(const z of [-1,1]) s.box(.26,.017,.018,grainy(wood),0,.0085,z*.09)
    return {extra:[leaf(map,.224,.162,()=>.0142,1)],grip:[-.121,.008,.02]}
  },
  // Noodles in a market bowl. `empty` is the same bowl waiting to be washed.
  bowl(s,{empty,rice,count=1}){
    const glaze=(x,y)=>y>.0615?0x5a6470:y>.052&&y<.0555?0x3f5a76:0xe6dfcb
    // Rinsed ones go one inside the other.
    for(let k=0;k<count;k++) s.turned([[0,.004],[.034,.004],[.036,0],[.041,0],[.042,.009],[.062,.022],[.079,.043],[.086,.064],[.0845,.0655],[.081,.063],[.073,.043],[.052,.024],[0,.018]],glaze,40,at(.004*sin(k*3),.024*k,.004*sin(k*2),.03*sin(k*5)))
    if(empty) return {grip:[.08,.045,0]}
    if(rice){
      s.ball(.076,.03,.076,0xf4ead3,at(0,.052,0),(x,y,z)=>.86+.16*Math.abs(sin(x*620)*cos(z*540+y*300)))
      grains(s,.07,.056,.026,120,[0xfff8e6,0xf2e4c8,0xe2cfa6])
      return {grip:[.08,.045,0]}
    }
    s.turned([[0,.05],[.077,.05]],0xb98a4e,28)
    const rng=random(77)
    for(let i=0;i<15;i++){
      const a=rng()*7,r=.012+rng()*.046,points=[]
      for(let k=0;k<6;k++){
        const b=a+k*(.5+.5*rng()),q=min(.066,r+.012*sin(k*2+i))
        points.push([q*cos(b),.052+.007*sin(k*1.4+i)+.0016*(i%6),q*sin(b)])
      }
      s.add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>vector(...p))),16,.0026,5),[0xf0e2be,0xe4d2a4,0xf6ebcd][i%3])
    }
    for(let i=0;i<7;i++) s.box(.012,.002,.004,[0x5f7d3e,0x86984e,0xa8402c][i%3],.05*(rng()-.5)*1.6,.062+.002*rng(),.05*(rng()-.5)*1.6,rng()*.3,rng()*6)
    s.turned([[0,.058],[.016,.059],[.017,.056]],0xf3ead2,18,at(.03,0,-.024))
    for(const x of [-.006,.006]) s.rod([-.075+x,.074,.075],[.055+x*2,.066,-.115],.0026,brass,.0019,7)
    return {grip:[.08,.045,0]}
  },
  // 주먹밥, millet and salt, pressed by hand and wrapped in a gourd leaf.
  rice(s){
    const green=(x,y,z)=>{
      const a=Math.atan2(z,x),vein=Math.abs(sin(a*3.5))<.1
      return vein?0x9aa35f:0x66753f
    }
    const g=new T.CircleGeometry(.112,42)
    g.rotateX(-PI/2)
    const {position}=g.attributes
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),z=position.getZ(i),a=Math.atan2(z,x),r=Math.hypot(x,z)
      const lobe=1+.1*cos(a*5+.4)-.16*max(0,cos(a-PI/2))**8
      position.setXYZ(i,x*lobe,.003+(r>.01?.017*(r/.112)**3*(1+.7*sin(a*3)):0),z*lobe)
    }
    g.computeVertexNormals()
    s.add(g.clone(),green)
    // The underside, for a leaf seen from below in the hand.
    const under=g.clone()
    under.index.array.reverse()
    s.add(under,0x7f8a58,at(0,-.0006,0))
    for(const [x,z,k] of [[-.037,.006,.4],[.036,-.012,1.7]]){
      const ball=new T.SphereGeometry(1,20,14)
      const p=ball.attributes.position
      for(let i=0;i<p.count;i++){
        const a=p.getX(i),b=p.getY(i),c=p.getZ(i),n=1+.05*sin(a*7+k*9)*cos(c*6)+.03*sin(b*11+k)
        p.setXYZ(i,a*n,b*n,c*n)
      }
      ball.computeVertexNormals()
      s.add(ball,(x,y,z)=>sin(x*830)*cos(z*770+y*500)>.62?0xd8b25a:0xefe3c6,at(x,.034,z,0,k,0,[.037,.03,.033]),(a,b,c)=>.8+.2*Math.abs(sin(a*610)*cos(c*560+b*380)))
      grains(s,.03,.043,.02,70,[0xfbf3dd,0xf0e0bd,0xd6aa4c,0xf4ead0],x,z)
    }
    return {grip:[.1,.012,0]}
  },
  // A full soy jar, tied down with cloth. Heavy, round and in the way.
  // With `salt` it stands open, that many measures full.
  jar(s,{size=1,salt}){
    const k=size,clay=(x,y,z)=>tint.set(y>.29*k?0x4a3024:0x5a392a).multiplyScalar(.82+.26*Math.abs(sin(x*31+4*sin(y*19)+z*23))).getHex()
    s.turned([[0,.002],[.1,.002],[.105,.012],[.15,.09],[.178,.18],[.172,.25],[.14,.305],[.122,.318],[.128,.332],[.134,.338],[.126,.342]].map(([x,y])=>[x*k,y*k]),clay,40)
    for(const [y,r] of [[.23,.1765],[.245,.1735]]) s.add(new T.TorusGeometry(r*k,.0022*k,5,44),0x6d4835,at(0,y*k,0,PI/2))
    if(salt!==undefined){
      s.turned([[.126,.342],[.117,.337],[.109,.322],[.124,.3],[.158,.25],[.164,.18],[0,.14]].map(([x,y])=>[x*k,y*k]),0x3a251b,40)
      if(salt) s.ball(.15*k,.014*k,.15*k,(x,y,z)=>sin(x*410+z*130)*sin(z*370)>.45?0xd5d0c2:0xf0ece0,at(0,(.17+.055*salt)*k,0),(x,y,z)=>.86+.1*sin(x*31)*cos(z*27))
      return {grip:[.17*k,.17*k,0]}
    }
    s.ball(.128*k,.022*k,.128*k,(x,y,z)=>sin(x*240)*sin(z*240)>.3?0xcdbd9b:0xded0b0,at(0,.342*k,0),(x,y,z)=>.84+.16*sin(Math.atan2(x,z)*9))
    for(let i=0;i<14;i++){
      const a=i/14*2*PI
      s.box(.045*k,.05*k,.003,0xd3c4a2,.131*k*sin(a),.31*k-.004*(i%3),.131*k*cos(a),-.16,a,.1*sin(i*3))
    }
    s.rope(Array.from({length:16},(_,i)=>[.132*k*cos(i/16*2*PI),(.322+.002*sin(i))*k,.132*k*sin(i/16*2*PI)]),.0045*k,0xb08c55,true)
    s.rope([[0,.322*k,.135*k],[.02,.3*k,.15*k],[.012,.26*k,.166*k]],.004*k,0xb08c55)
    return {grip:[.17*k,.17*k,0]}
  },
  // Police issue, black cloth boards, folded back on itself. The names are
  // in here, in the nicest handwriting of his year.
  notebook(s,{names=people}){
    const sheet=page(256,384,(ctx,w,h,rng)=>{
      paper(ctx,w,h,rng,'#ece2c8')
      ctx.strokeStyle='#4a6a8050'
      ctx.lineWidth=1.4
      for(let c=0;c<=5;c++) ctx.strokeRect(20+c*43,18,.1,h-36)
      ctx.strokeStyle='#20242c'
      for(const [i,name] of names.slice(0,9).entries()) write(ctx,name,20+(4-Math.floor(i/2))*43+7,26+i%2*170,29,{rng,down:true,weight:.075})
    })
    s.box(.106,.004,.162,0x17191d,0,.002,0).box(.1,.01,.156,(x,y,z,i)=>i%5?0xe6dcc1:0xcdbf9d,0,.009,0)
    s.box(.106,.016,.007,0x17191d,0,.008,-.081).box(.106,.003,.03,0x17191d,0,.0155,-.068)
    return {extra:[leaf(sheet,.099,.142,(u,v)=>.0148+.004*v*v*u,8,at(0,0,.006))],grip:[0,.005,.03]}
  },
  pencil(s){
    s.rod([0,.018,0],[0,.142,0],.0036,0x7d2420,.0036,6).rod([0,.006,0],[0,.018,0],.0011,0xd9b684,.0035,6)
    s.rod([0,0,0],[0,.007,0],.0003,0x222225,.0012,6).rod([0,.142,0],[0,.147,0],.0034,0x2a1b18,.0034,6)
    return {grip:[0,.05,0],tool:true}
  },
  // Rolled out of office paper. It makes him louder and not any taller.
  megaphone(s){
    const sheet=(x,y,z)=>tint.set(0xe2d8bd).multiplyScalar(.84+.12*sin(Math.atan2(z,x)*2+y*14)+.05*sin(y*160)).getHex()
    s.turned([[.021,0],[.04,.09],[.068,.2],[.102,.335],[.099,.335],[.065,.2],[.037,.09],[.018,0]],sheet,28)
    s.box(.004,.3,.018,0xbfb08c,-.061,.17,.004,0,0,.245)
    s.rope([[-.062,.12,0],[-.1,.11,0],[-.1,.17,0],[-.07,.185,0]],.005,0x8c7752)
    return {grip:[-.05,.12,0],tool:true}
  },
  // Quilted for somebody with bad feet. Tied together so neither gets lost.
  socks(s){
    const cloth=(x,y,z)=>tint.set(0xe9dfc8).multiplyScalar(.8+.2*abs(sin(x*170))*abs(sin(z*170+y*60))).getHex()
    for(const side of [-1,1]){
      const m=at(side*.058,0,0,0,-side*.09,0)
      s.add(new T.CapsuleGeometry(.041,.15,6,16).rotateX(PI/2).scale(1,.72,1),cloth,m.clone().multiply(at(0,.03,.03)))
      s.add(new T.CylinderGeometry(.043,.039,.1,18,3).translate(0,.05,0).rotateX(-1.25),cloth,m.clone().multiply(at(0,.034,-.04)))
      s.rope(Array.from({length:10},(_,i)=>[side*.058+.042*cos(i/10*2*PI),.045+.036*sin(i/10*2*PI),-.1]),.0035,0x6f3337,true)
    }
    s.rope([[-.05,.08,-.1],[-.02,.05,-.12],[.02,.055,-.12],[.05,.08,-.1]],.0035,0x6f3337)
    return {grip:[0,.03,.05]}
  },
  // 등사기. A flat box, a silk frame on hinges, one roller. A hundred an hour
  // if nobody knocks on the door.
  press(s){
    s.box(.37,.075,.5,grainy(0x8b5e3a),0,.0375,0).box(.345,.012,.47,0x2b2a2c,0,.078,0)
    for(const x of [-1,1]) s.box(.026,.026,.49,grainy(0x6d472c),x*.168,.095,0)
    for(const z of [-1,1]) s.box(.36,.026,.026,grainy(0x6d472c),0,.095,z*.234)
    s.box(.31,.003,.44,(x,y,z)=>abs(x)<.11 && abs(z)<.16?0x24262b:0xbdb393,0,.098,0)
    for(const x of [-.12,.12]) s.box(.034,.012,.02,brass,x,.1,-.25)
    s.rod([-.115,.128,.05],[.115,.128,.05],.021,0x1b1c20,.021,14).rod([0,.128,.05],[0,.142,.2],.011,grainy(pale),.013)
    s.box(.24,.03,.3,(x,y,z,i)=>i%6?0xe7dec6:0xcabd9c,0,-.016,0)
    for(const x of [-.1,.1]) s.rope([[x,-.034,-.255],[x,.1,-.262],[x,.115,0],[x,.1,.262],[x,-.034,.255]],.006,0x9a7a45)
    return {grip:[0,.05,.2]}
  },
  harness(s){
    for(const x of [-.1,.1]) s.rope([[x,.4,-.215],[x,.505,-.09],[x*1.05,.518,.015],[x*1.12,.45,.125],[x*1.25,.31,.172],[x*1.75,.17,.1],[x*1.95,.09,-.03],[x*1.5,.05,-.215]],.011,0xb9a77f)
    return {}
  },
  // What is left of the jar, in what is left of the soy sauce.
  shards(s){
    const wet=new T.CircleGeometry(.34,40).rotateX(-PI/2),{position}=wet.attributes
    for(let i=1;i<position.count;i++){
      const a=Math.atan2(position.getZ(i),position.getX(i)),k=.72+.2*sin(a*3+1)+.13*sin(a*7)
      position.setXYZ(i,position.getX(i)*k,.006,position.getZ(i)*k)
    }
    s.add(wet,0x150a06)
    const rng=random(57),clay=(x,y,z)=>tint.set(0x5a392a).multiplyScalar(.75+.4*abs(sin(x*41+y*30+z*27))).getHex()
    for(let i=0;i<17;i++){
      const r=.1+.08*rng(),arc=.35+.75*rng(),h=.04+.09*rng(),a=i*2.4,reach=.05+.27*sqrt(rng())
      const piece=new T.LatheGeometry([[r,0],[r*1.07,h*.5],[r,h],[r-.009,h],[r*1.07-.009,h*.5],[r-.009,0]].map(([x,y])=>new T.Vector2(x,y)),6,-arc/2,arc)
      piece.translate(0,-h/2,-r)
      s.add(piece,clay,at(reach*cos(a),.02+.012*rng(),reach*sin(a),-PI/2+(i%4?.5*(rng()-.5):1.5),a,.5*(rng()-.5)))
    }
    s.ball(.1,.012,.1,0xcfc09c,at(.2,.014,.13),(x,y,z)=>.8+.2*sin(Math.atan2(x,z)*9))
    return {}
  },
  // Oiled paper on split bamboo, carried by a loop. The candle is a light.
  lantern(s){
    for(let i=0;i<6;i++){
      const a=i/6*2*PI
      s.rope([[.052*cos(a),-.33,.052*sin(a)],[.088*cos(a),-.245,.088*sin(a)],[.052*cos(a),-.16,.052*sin(a)]],.0022,0x6a4a2d)
    }
    s.turned([[0,-.336],[.058,-.336],[.058,-.324],[0,-.324]],grainy(dark),20).turned([[.03,-.166],[.06,-.166],[.058,-.15],[.03,-.15]],grainy(dark),20)
    s.rod([-.05,-.152,0],[0,-.03,0],.0022,0x33302c).rod([.05,-.152,0],[0,-.03,0],.0022,0x33302c)
    s.rod([-.055,0,.0],[.16,.012,0],.0085,grainy(pale),.008)
    s.rod([0,-.03,0],[0,0,0],.0026,0x33302c)
    const g=new T.LatheGeometry([[.052,-.324],[.078,-.29],[.0885,-.245],[.078,-.2],[.052,-.166]].map(([x,y])=>new T.Vector2(x,y)),24)
    const {position}=g.attributes,glow=new Float32Array(position.count*3)
    for(let i=0;i<position.count;i++){
      const y=(position.getY(i)+.255)/.09
      tint.set(0xffb65c).multiplyScalar(1.05-.42*y*y-.1*Math.abs(sin(Math.atan2(position.getX(i),position.getZ(i))*3))).toArray(glow,i*3)
    }
    g.setAttribute('color',new T.BufferAttribute(glow,3))
    const shade=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
    return {extra:[shade],grip:[0,0,0],flame:[0,-.25,0],tool:true}
  },
  // Folded in three with the sleeves laid across, collar up.
  jacket(s,{color=0x6f6853}){
    const tone=k=>(x,y,z)=>tint.set(color).multiplyScalar(k*(.86+.13*Math.abs(sin(x*520)*sin(z*520))+.08*sin(x*24+z*17))).getHex()
    const fold=(w,h,l,...where)=>{
      const g=new T.BoxGeometry(1,1,1,10,3,8),p=g.attributes.position
      for(let i=0;i<p.count;i++){
        // Soft edges, and cloth that sags between them.
        const x=p.getX(i)*2,y=p.getY(i)*2,z=p.getZ(i)*2
        const edge=1-.16*max(0,Math.abs(y))**3
        const sag=.0035*sin(x*4+z*2.6)+.0025*sin(z*7-x*3)
        p.setXYZ(i,x*w/2*edge*(1-.02*z*z),y*h/2*(1-.18*(x*x*x*x+z*z*z*z))+sag,z*l/2*edge)
      }
      g.computeVertexNormals()
      return g.applyMatrix4(at(...where))
    }
    for(const [i,k] of [.84,1,.92].entries()) s.add(fold(.33-.008*i,.027,.25-.006*i,.003*(i%2),.014+.024*i,-.002*i),tone(k))
    for(const x of [-1,1]) s.add(fold(.235,.02,.082,x*.052,.083+.007*(x>0),.05+.012*x,0,x*.34),tone(x>0?1.06:.98)).add(fold(.03,.024,.088,x*.163,.082,.012+.012*x,0,x*.34),tone(.72))
    // A stand collar and the button side of the breast.
    s.rope([[-.075,.079,-.088],[-.05,.1,-.098],[0,.106,-.101],[.05,.1,-.098],[.075,.079,-.088]],.013,tint.set(color).multiplyScalar(.8).getHex())
    s.box(.016,.004,.12,tone(.78),.012,.079,-.03)
    for(let i=0;i<3;i++) s.ball(.0062,.0036,.0062,0x3a332a,at(.004,.082,-.07+i*.033))
    return {grip:[0,.04,.12]}
  },
  // 가마니, a woven straw sack with corners that stand out where it is sewn.
  sack(s,{color=0xc6a970}){
    const g=new T.SphereGeometry(1,28,18),p=g.attributes.position
    const square=v=>Math.sign(v)*Math.abs(v)**.52
    for(let i=0;i<p.count;i++){
      const x=square(p.getX(i)),y=square(p.getY(i)),z=square(p.getZ(i))
      p.setXYZ(i,x*.235*(1-.06*y*y),.115+y*.112*(1-.24*x*x)+.007*sin(x*9+z*5),z*.15*(1-.1*x*x))
    }
    g.computeVertexNormals()
    s.add(g,(x,y,z)=>(Math.floor(x*105)+Math.floor((y+z*.6)*105))%2?color:0xa98a52,null,(x,y,z)=>.82+.2*Math.abs(sin(x*330)))
    for(const x of [-.1,.1]) s.rope(Array.from({length:14},(_,i)=>{
      const a=i/14*2*PI
      return [x,.115+square(sin(a))*.113,square(cos(a))*.147]
    }),.0065,0x8d6d41,true)
    return {grip:[0,.12,.14]}
  },
  // 가마솥 on a ring of stones, with the fire under it.
  cauldron(s,{lid}){
    const rng=random(5)
    for(let i=0;i<8;i++){
      const a=i/8*2*PI+.2
      if(i===2) continue
      s.ball(.085+.02*rng(),.075+.02*rng(),.07,[0x77706a,0x655f5b,0x867d72][i%3],at(.235*cos(a),.06,.235*sin(a),0,-a))
    }
    for(let i=0;i<5;i++) s.rod([.05*cos(i*1.3),.03,.05*sin(i*1.3)],[.24*cos(i*1.3+.4),.045,.24*sin(i*1.3+.4)],.014,i%2?0x3a2a22:0x5b412f)
    s.turned([[0,.1],[.13,.105],[.205,.16],[.225,.235],[.222,.262],[.245,.268],[.246,.276],[.214,.277],[.205,.235],[.18,.17],[0,.13]],(x,y)=>y>.26?0x4a4a49:iron,36)
    s.turned([[0,.236],[.206,.236]],0xe6d7b4,30)
    if(lid) s.turned([[0,.33],[.02,.33],[.022,.306],[.16,.292],[.235,.276]],0x424242,36)
    return {glow:[0,.13,.17,.4],steam:[0,.3,0],extra:[flames(.7,.12)]}
  },
  kettle(s){
    s.turned([[0,.42],[.17,.425],[.205,.47],[.215,.62],[.21,.72],[.225,.726],[.225,.736],[.2,.736],[.198,.62],[.185,.5],[0,.45]],iron,32)
    s.turned([[0,.665],[.2,.665]],0xcfa968,28)
    for(const x of [-1,1]) s.rod([x*.4,0,.0],[x*.36,.98,0],.018,grainy(dark)).rod([x*.46,0,.12],[x*.34,.98,0],.015,grainy(dark))
    s.rod([-.42,.96,0],[.42,.96,0],.02,grainy(wood))
    for(const x of [-1,1]) s.rod([0,.95,0],[x*.2,.73,0],.006,0x2f2f30)
    for(let i=0;i<6;i++) s.rod([.05*cos(i*1.1),.02,.05*sin(i*1.1)],[.3*cos(i*1.1),.045,.3*sin(i*1.1)],.02,i%2?0x33251f:0x5b412f)
    return {glow:[0,.2,0,.56],steam:[0,.76,0],extra:[flames(1.15,.02)]}
  },
  basin(s){
    s.turned([[0,.012],[.15,.012],[.156,0],[.17,0],[.2,.105],[.193,.108],[.162,.02],[0,.02]],grainy(wood,60),32)
    for(const [r,y] of [[.177,.03],[.193,.085]]) s.add(new T.TorusGeometry(r,.0045,6,36),0x6b5a45,at(0,y,0,PI/2))
    s.turned([[0,.074],[.182,.074]],(x,y,z)=>sin(x*70+4*sin(z*40))>.55?0xa9b8b8:0x7f9192,30)
    return {}
  },
  desk(s){
    s.box(.52,.024,.3,grainy(0x7a4f35),0,.2,0)
    for(const x of [-1,1]) s.box(.026,.19,.26,grainy(0x68422d),x*.225,.095,0).box(.03,.02,.29,grainy(0x68422d),x*.225,.01,0)
    s.box(.43,.05,.018,grainy(0x68422d),0,.162,-.12)
    s.box(.075,.018,.05,0x2c2b2c,.2,.221,-.085).box(.05,.004,.03,0x0f0f12,.2,.231,-.082)
    return {top:.212}
  },
  basket(s){
    const weave=(x,y,z)=>(Math.floor((Math.atan2(x,z)/PI+1)*22)+Math.floor(y/.013))%2?0xc19559:0x9d7440
    s.turned([[0,.006],[.105,.006],[.12,0],[.155,.1],[.163,.104],[.152,.1],[.112,.012],[0,.012]],weave,44)
    for(let i=0;i<6;i++) s.ball(.03,.028,.072,[0xf1ead6,0xe8dfc4,0xe3e7c8][i%3],at(.045*(i%3-1),.05+.022*(i%2),.03*(i%2?1:-1),0,i*1.1))
    return {}
  },
  post(s){
    s.rod([0,0,0],[0,.8,0],.05,grainy(wood),.044,8)
    s.box(.5,.075,.028,grainy(pale),0,.74,.05).box(.5,.075,.028,grainy(wood),0,.5,.05)
    for(const y of [.72,.76,.5]) s.ball(.007,.007,.005,iron,at(.012*(y*50%2),y,.067))
    return {}
  },
  // Hewn with an adze, split along the grain, and burnt through at one end.
  beam(s){
    const long=2.7,g=new T.BoxGeometry(long,.2,.19,54,4,4),p=g.attributes.position,{uv}=g.attributes
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),end=max(0,(x-.72)/.63),round=1-.09*(abs(y)>.09&&abs(z)>.09)
      const chip=.004*sin(x*21+y*30)+.003*sin(x*47+z*60),eaten=1-.5*end*end-.1*end*abs(sin(x*31+y*40+z*25))
      if(abs(p.getX(i))>long/2-1e-4) uv.setX(i,x>0?.99:.004+.02*uv.getX(i))
      else uv.setX(i,.5+x/long)
      p.setXYZ(i,x+(end>.9?.07*sin(y*60+z*37):0),.1+.012*sin(x*1.5)+(y*round+chip)*eaten,(z*round+chip)*eaten)
    }
    g.computeVertexNormals()
    const map=page(2048,128,hewn)
    const timber=new T.Mesh(g,new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:2.4,color:map?0xffffff:0x7a5f45,roughness:.94}))
    timber.userData.localTexture=true
    // What is left of the boards that were nailed to it.
    s.box(.17,.028,.62,grainy(0x5d4a39,40),-.82,.216,-.12,.1,.5,.04).box(.15,.026,.44,grainy(0x4c3c30,40),.31,.22,-.05,-.13,-.34,-.05)
    s.rod([-.78,.2,.03],[-.77,.245,.034],.004,iron).rod([.28,.2,.02],[.29,.25,.012],.004,iron)
    return {extra:[timber]}
  },
  // Tools are modelled upright with the hand at the origin.
  hammer(s){
    s.rod([0,-.06,0],[0,.235,0],.0125,grainy(pale),.0115)
    s.box(.034,.034,.105,0x4a4b4d,0,.24,.008).box(.028,.012,.05,0x3b3c3e,0,.243,-.062,-.3)
    return {tool:true}
  },
  ladle(s){
    s.rod([0,-.05,0],[0,.3,.012],.007,grainy(pale),.0065)
    s.turned([[0,-.02],[.026,-.014],[.036,.004],[.033,.005],[.023,-.01],[0,-.014]],grainy(wood),20,at(0,-.075,.02,.25))
    return {tool:true}
  },
  paddle(s){
    s.rod([0,-.6,0],[0,.34,0],.0135,grainy(pale))
    s.ball(.045,.13,.011,grainy(pale),at(0,-.66,0))
    return {tool:true}
  },
  // 빨랫방망이, as wide as a hand and worn round at the edges.
  beater(s){
    s.turned([[0,-.072],[.0145,-.07],[.0155,.07],[.024,.12],[.038,.18],[.041,.29],[.037,.38],[.022,.415],[0,.425]],grainy(pale,60),28,at(0,0,0,0,0,0,[1,1,.5]))
    return {tool:true}
  },
  // A flat stone from the river with somebody's wet clothes folded on it.
  washstone(s,{color=0xd9d2c0}){
    const rough=(x,y,z)=>.84+.16*sin(x*31+4*sin(z*23))*sin(z*37+y*19)
    s.ball(.3,.115,.215,0x77756f,at(0,.045,0),rough).ball(.23,.07,.16,0x8b8982,at(.02,.105,.01),rough)
    s.ball(.17,.034,.115,color,at(0,.178,0,0,.2),(x,y,z)=>.72+.24*Math.abs(sin(x*41+3*sin(z*27))))
    s.ball(.125,.03,.075,color,at(-.035,.2,.02,.05,-.5),(x,y,z)=>.66+.26*Math.abs(sin(x*47+2*sin(z*33))))
    s.ball(.05,.016,.13,color,at(.14,.13,.09,.75,.7),(x,y,z)=>.68+.24*Math.abs(sin(z*39)))
    return {}
  },
  // Staves, two hoops, and water with a sleeve floating in it.
  tub(s,{color=0xcfc7b4}){
    const stave=(x,y,z)=>tint.set(wood).multiplyScalar(.74+.3*Math.abs(sin(Math.atan2(x,z)*9)))
    s.turned([[0,.015],[.225,.015],[.232,0],[.25,0],[.285,.25],[.268,.25],[.24,.03],[0,.03]],(x,y,z)=>stave(x,y,z).getHex(),40)
    for(const [r,y] of [[.258,.055],[.279,.19]]) s.add(new T.TorusGeometry(r,.0075,6,44),0x54463a,at(0,y,0,PI/2))
    s.turned([[0,.2],[.264,.2]],(x,y,z)=>sin(x*52+4*sin(z*31))>.6?0xaab6b5:0x71807f,40)
    s.ball(.15,.022,.07,color,at(-.03,.2,.05,0,.6),(x,y,z)=>.7+.24*Math.abs(sin(x*39+z*21)))
    return {}
  },
  brush(s){
    s.rod([0,-.035,0],[0,.16,0],.0045,0x9c6b3e,.0045,8).rod([0,-.052,0],[0,-.035,0],.0052,0x3a2d28,.0052,8)
    s.rod([0,-.084,0],[0,-.052,0],.0006,0x1a1718,.0056,8)
    return {tool:true}
  },
  knife(s){
    s.rod([0,-.055,0],[0,.05,0],.011,grainy(dark),.0095,8)
    s.box(.0025,.14,.028,0x9fa3a3,0,.12,.004).box(.0014,.13,.008,0xd5d8d6,0,.116,.02)
    return {tool:true}
  },
  radish(s){
    s.ball(.027,.085,.027,(x,y)=>y>.05?0xc9d49a:0xf4efdf,at(0,.02,0))
    for(let i=0;i<4;i++) s.rod([0,.1,0],[.03*cos(i*1.6),.17+.01*i,.03*sin(i*1.6)],.004,0x6d8b45,.002,6)
    return {tool:true}
  },
  // Firewood, as thick as a thumb, with the bark still on it.
  stick(s){
    s.rod([0,-.16,0],[.012,.2,.004],.0125,grainy(dark),.0115,7).rod([.012,.2,.004],[-.006,.47,.012],.0115,grainy(dark),.007,7)
    s.rod([.01,.24,.004],[.07,.33,.01],.006,grainy(wood),.003,6)
    return {tool:true}
  },
  axe(s){
    s.rod([0,-.12,0],[0,.52,0],.015,grainy(pale),.013)
    s.box(.02,.07,.12,0x54565a,0,.49,.05).box(.008,.095,.03,0xa4a8aa,0,.49,.115)
    return {tool:true}
  }
}
function grains(s,r,y,dome,count,colors,cx=0,cz=0){
  const g=[]
  for(let i=0;i<count;i++){
    const q=r*Math.sqrt(i/count),a=i*2.4
    const grain=new T.OctahedronGeometry(1,0)
    grain.applyMatrix4(at(cx+q*cos(a),y+dome*(1-(q/r)**2)-.001,cz+q*sin(a),sin(i*7)*.4,i*1.6,cos(i*3)*.5,[.0042,.0014,.0016]))
    g.push(grain)
  }
  g.forEach((grain,i)=>s.add(grain,colors[i%colors.length]))
}
// Tongues of fire over the sticks. They only change height and lean.
function flames(size,z){
  const group=new T.Group()
  for(let i=0;i<5;i++){
    const g=new T.ConeGeometry(.026,.17,7,4,true)
    g.translate(0,.085,0)
    const p=g.attributes.position,colors=new Float32Array(p.count*3)
    for(let k=0;k<p.count;k++){
      const y=p.getY(k)/.17
      p.setX(k,p.getX(k)*(1+.9*sin(PI*y))+.012*sin(y*5+i))
      tint.set(y<.35?0xffe29a:y<.7?0xff9a3c:0xe2521d).toArray(colors,k*3)
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    const tongue=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.86,side:T.DoubleSide,depthWrite:false}))
    tongue.position.set(.075*cos(i*2.4)*size,.035,z+.06*sin(i*2.4)*size)
    tongue.scale.setScalar(size*(i?.8:1.1))
    group.add(tongue)
  }
  group.userData.fire=size
  return group
}
export function flicker(mesh,clock,lit=true){
  for(const group of mesh.children) if(group.userData.fire){
    group.visible=lit
    group.children.forEach((tongue,i)=>{
      const size=group.userData.fire*(i?.8:1.1)
      tongue.scale.set(size,size*(.75+.34*Math.abs(sin(clock*(6.1+i)+i*2))+.12*sin(clock*17+i)),size)
      tongue.rotation.set(.12*sin(clock*5+i),clock*.6+i,.14*sin(clock*4.1+i*3))
    })
  }
}
// Two turns round the wood, a third towards yourself and under both.
function knot(s,where,r,ground=-1){
  const k=r+.011,points=[]
  for(let i=0;i<=34;i++){
    const a=PI/2+i/34*2*2*PI
    points.push([k*cos(a),-.02+.0225*(i/34)*1.8,k*sin(a)])
  }
  points.push([k*.55,.012,k*1.02],[.006,-.006,k+.026],[-.014,-.044,k+.02],[-.02,-.1,k+.012],[-.012,-.155,k+.02])
  const start=[[.075,-.09,k*.9],[.04,-.05,k+.012],[.012,-.024,k+.014]]
  const all=[...start,...points].map(p=>vector(...p).applyMatrix4(where).toArray())
  const scale=where.getMaxScaleOnAxis()
  s.rope(all.map(([x,y,z])=>[x,max(ground,y),z]),.0098*scale)
}

const finish={nail:[.55,.45],cauldron:[.6,.35],kettle:[.55,.4],hammer:[.6,.3],bowl:[.28,0],basin:[.7,0],tub:[.55,0],washstone:[.5,0],shards:[.42,0]}
// Asked each time, because a chapter can bring builders of its own.
export const propKinds={includes:kind=>Object.hasOwn(builders,kind)}
const shared=new Map()
// `spec` may be a kind or a field.props entry with options of its own.
export function propMesh(spec){
  const options=typeof spec==='string'?{}:spec
  const kind=typeof spec==='string'?spec:spec.kind
  const make=builders[kind]
  if(!make) return null
  const root=new T.Group()
  root.name=kind
  const {lid,whole,empty,rice,color,r,turn,size,small,open,torn,count,burnt,spilled}=options
  // Same shape, same buffer. Only paper is written fresh.
  const key=[kind,lid,whole,empty,rice,color,r,turn,size,small,open,torn,count,burnt,spilled].join()
  let entry=shared.get(key)
  const plain=!['letter','handbill','packet','roster','slate','notebook','lantern','stake','jamo','tally','kite','notice','drying','flame','beam','piled'].includes(kind)
  if(!entry || !plain){
    const shape=new Shape(),info=make(shape,options)??{}
    entry={geometry:shape.parts.length?shape.geometry:null,info}
    if(plain) shared.set(key,entry)
  }
  const {geometry,info}=entry
  if(geometry){
    const [roughness,metalness]=finish[kind]??[.88,0]
    const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness,metalness}))
    mesh.userData.shared=plain
    root.add(mesh)
  }
  for(const sheet of info.extra??[]) root.add(sheet)
  root.traverse(node=>{if(node.isMesh) node.castShadow=node.receiveShadow=!node.material.isMeshBasicMaterial})
  Object.assign(root.userData,{kind,grip:vector(...(info.grip??[0,0,0])),tool:!!info.tool,glow:info.glow,flame:info.flame,steam:info.steam,top:info.top})
  return root
}

// Props that lie in the world. Missions fill field.props with
// {kind,x,d,y,yaw,pitch,roll,scale,hidden} and may move or hide any of them
// at any time. y is measured from the ground.
export function propArt(scene,art,field){
  const shown=new Map()
  function show(prop){
    const mesh=propMesh(prop)
    const entry={mesh,kind:prop.kind}
    shown.set(prop,entry)
    if(!mesh) return entry
    mesh.rotation.order='YXZ'
    scene.add(mesh)
    if(mesh.userData.glow && !prop.cold){
      const [x,y,z,size]=mesh.userData.glow
      entry.fire=art.glow(prop.x+x,field.ground(prop)+(prop.y??0)+y,prop.d-z,size,0xff8a35,.6)
    }
    return entry
  }
  return {
    shown,
    sync(clock){
      const props=field.props
      if(!props?.length && !shown.size) return
      const live=new Set(props)
      for(const [prop,{mesh,fire}] of shown) if(!live.has(prop)){
        if(mesh) scene.remove(mesh)
        if(fire) fire.visible=false
        shown.delete(prop)
      }
      for(const prop of live){
        const {mesh,fire}=shown.get(prop)??show(prop)
        if(!mesh) continue
        mesh.visible=!prop.hidden
        if(fire){
          fire.visible=mesh.visible && !prop.cold
          fire.material.opacity=.5+.1*sin(clock*9.7)+.07*sin(clock*23)
        }
        flicker(mesh,clock,!prop.cold)
        if(prop.hidden) continue
        mesh.position.set(prop.x,field.ground(prop)+(prop.y??0),-prop.d)
        mesh.rotation.set(prop.pitch??0,PI-(prop.yaw??PI),prop.roll??0)
        mesh.scale.setScalar(prop.scale??1)
      }
    }
  }
}

// Where the rope leaves the fist.
export const reinsLead=[0,.07,-.125]
const palm=vector(),other=vector(),axis=vector(),lean=new T.Euler(),grip=vector(),upright=vector(0,1,0)
// What an actor is using. `list` comes from the stage directions in acts.js.
export function handProps(state,obj,list,weight,clock=0){
  const props=state.props??=new Map()
  const used=new Set()
  if(list) for(const [i,spec] of list.entries()){
    const key=i+spec.kind+(spec.color??'')
    used.add(key)
    if(!props.has(key)){
      const mesh=propMesh(spec)
      props.set(key,mesh)
      if(mesh) mesh.visible=false
    }
    const mesh=props.get(key)
    if(!mesh || !spec.back && !obj.userData.palm) continue
    if(!spec.back && mesh.parent!==obj) obj.add(mesh)
    // Brought out of a sleeve or a basket as the work begins.
    mesh.visible=weight>.45
    flicker(mesh,clock)
    mesh.scale.setScalar(min(1,.25+weight*.75))
    if(spec.at){
      mesh.position.fromArray(spec.at)
      mesh.rotation.set(spec.tilt??0,spec.turn??0,0,'YXZ')
      continue
    }
    if(spec.back){
      // Rides on the shoulders, whichever way they are bent.
      const {back}=obj.userData
      if(back && mesh.parent!==back) back.add(mesh)
      mesh.position.fromArray(spec.back)
      if(obj.userData.distant) mesh.position.y+=.82
      mesh.rotation.set(spec.kind==='harness'?0:spec.tilt??-PI/2,0,0)
      mesh.scale.setScalar(1)
      mesh.visible=true
      continue
    }
    const side=(spec.hand??spec.from)==='right'?-1:1
    obj.worldToLocal(obj.userData.palm(side,-.365,palm))
    if(spec.to){
      obj.worldToLocal(obj.userData.palm(-side,-.365,other))
      mesh.quaternion.setFromUnitVectors(upright,axis.subVectors(palm,other).normalize())
    }else mesh.quaternion.setFromEuler(lean.set(spec.lean??0,spec.turn??0,spec.roll??0,'YXZ'))
    grip.copy(mesh.userData.grip)
    grip.x*=side
    mesh.position.copy(palm).sub(grip.applyQuaternion(mesh.quaternion))
  }
  for(const [key,mesh] of props) if(!used.has(key)){
    mesh?.removeFromParent()
    props.delete(key)
  }
}

// How Jun-seo holds each of them in front of himself. Wrists are relative to
// the prop, and the prop to the eye.
const paperHold=(w,y=-.065)=>({left:'pinch',right:'pinch',eye:[0,-.155,-.4],tilt:1.12,leftAt:[-w/2,y,.03],rightAt:[w/2,y,.03],roll:.35})
export const holds={
  chalk:{right:'grip',eye:[.055,-.115,-.31],inHand:[-.058,.032,-.066],lie:[0,0,1.95],rightTurn:[.1,-.25,.12]},
  nail:{right:'grip',eye:[.045,-.125,-.3],inHand:[-.05,.02,-.066],lie:[0,1.2,.3],rightTurn:[.1,-.25,.12]},
  letter:paperHold(.15),handbill:paperHold(.165),packet:paperHold(.142),
  roster:{...paperHold(.3,-.075),eye:[0,-.15,-.42]},
  notebook:paperHold(.11,-.05),socks:{left:'cup',right:'open',eye:[0,-.19,-.38],tilt:.7,leftAt:[-.1,-.03,.05],rightAt:[.1,-.03,.05],roll:.3},
  slate:{left:'grip',eye:[.02,-.13,-.42],tilt:1.2,leftAt:[-.128,-.05,.02],roll:.45},
  bowl:{left:'cup',eye:[-.1,-.17,-.38],inHand:[.099,-.036,-.036]},
  rice:{left:'cup',eye:[-.1,-.165,-.37],inHand:[.092,.002,-.036],lie:[.18,.35,0]},
  // Both arms round it. The lid is under his chin and hides the road.
  jar:{left:'open',right:'open',eye:[0,-.445,-.41],tilt:.12,leftAt:[-.205,.235,.03],rightAt:[.205,.2,.04],roll:.55},
  lantern:{right:'grip',eye:[.24,.0,-.52],inHand:[0,0,-.025],lie:[0,0,0],scale:.86,hang:true},
  rope:{left:'grip',right:'grip',eye:[0,-.3,-.5],tilt:.8,leftAt:[-.105,-.11,.03],rightAt:[.137,-.01,.03],roll:.5},
  reins:{left:'grip',right:'grip',eye:[0,-.19,-.46],tilt:0,leftAt:[-.15,0,0],rightAt:[.15,0,0],roll:.45},
  jacket:{left:'open',right:'open',eye:[0,-.215,-.45],tilt:.4,leftAt:[-.185,.035,.09],rightAt:[.185,.035,.09],roll:.4},
  tool:{right:'grip',eye:[.17,-.24,-.42],inHand:[0,0,-.025],lie:[-.25,0,0],rightTurn:[0,0,-.12]},
  // Under the left arm, points first.
  armful:{left:'grip',eye:[-.3,-.33,-.5],tilt:.1,leftAt:[.025,.045,.1],roll:.2},
  load:{left:'grip',right:'grip',eye:[0,-.34,-.52],tilt:.2,leftAt:[-.225,.115,.08],rightAt:[.225,.115,.08],roll:.45}
}
export const holdOf=kind=>holds[kind]??(propKinds.includes(kind)?propMesh(kind).userData.tool?holds.tool:holds.load:null)
