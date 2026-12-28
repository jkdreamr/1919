import * as THREE from 'three'
import {finish} from './tailoring.js'

// Dong-wook's coat as a woven sheet. It lies folded by his hip, hangs from
// Jun-seo's hands, then settles over whatever the body is doing beneath it.
// Coordinates are in the wounded man's frame: y up, his head towards -z.
const {sin,cos,abs,min,max,floor,PI}=Math
const smooth=THREE.MathUtils.smoothstep
const mix=THREE.MathUtils.lerp
const v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z)

const cell=.041, body=19, sleeve=11, columns=body+2*sleeve, rows=25
const first=sleeve, last=sleeve+body-1
const cuff=[1,5]
const step=1/100, thickness=.014
const middle=(columns-1)/2
const inside=(i,j)=>j>=0&&j<rows&&(i>=first&&i<=last||i>=0&&i<columns&&j>=cuff[0]&&j<=cuff[1])

export const beats={reach:.7,grasp:1,open:2.35,draw:3.95,lay:4.55,release:4.85,tug:5.75,spread:6.75,smooth:7.1,rest:8.1}
// Both hands hold the shoulders of the coat, just inside the collar.
const holds=[first+2,last-2]
const between=(beat,a,b)=>smooth(beat,a,b)

// Where each hand is while the coat is lifted, opened, drawn up to the chin,
// tucked, smoothed once and left. side is the flank Jun-seo kneels at.
export function handPath(age,hand,side,out=v(),hem){
  const near=hand===side
  const b=beats
  const spread=mix(.045,.285,between(age,b.grasp,b.open))
  // Fingers find the top fold by the hip.
  const base=v(side*.585+hand*.045,.115,-.05)
  const above=v(hand*spread-side*.05*between(age,b.grasp+.4,b.open),.86+.02*sin(age*3+hand),.04)
  const shoulder=v(hand*.27,near?.29:.31,-.71)
  out.copy(base)
  const opening=between(age,b.grasp,b.open)
  out.lerp(above,opening)
  out.y+=.1*sin(PI*opening)
  const drawing=between(age,b.open-.08,b.draw)
  // The near hand leads, the far one has to travel over his chest.
  const lag=between(age,b.open+(near?-.12:.05),b.draw+(near?-.08:.08))
  out.lerp(v(hand*.285,.56,-.65),drawing*.35+lag*.65)
  out.lerp(shoulder,between(age,b.draw-.08,b.lay))
  if(age>b.release-.02){
    if(near){
      // One slow stroke down the lapel. This hand stays on his chest.
      out.lerp(v(side*.12,.37,-.53),between(age,b.release,b.release+.5))
      out.z+=.13*between(age,b.release+.45,b.smooth)
    }else if(hem){
      // The other hand finds the loose edge and draws it over his far hip.
      out.lerp(hem,between(age,b.release,b.tug-.05))
      const pull=between(age,b.tug+.03,b.spread)
      out.lerp(v(-side*.35,.15,hem.z-.05),pull)
      out.y+=.13*sin(PI*pull)
    }
  }
  return out
}
export const gripStrength=age=>between(age,beats.reach-.08,beats.grasp)*(1-between(age,beats.lay-.02,beats.release+.1))
export const tugStrength=age=>between(age,beats.tug-.14,beats.tug)*(1-between(age,beats.spread-.03,beats.spread+.14))

// The same path in the lying man's yard, for the camera and the player.
export function bedside(friend,x,z){
  const s=sin(friend.yaw),c=cos(friend.yaw)
  return {x:friend.x-x*c+z*s,d:friend.d+x*s+z*c}
}
const across=(p,friend)=>-(p.x-friend.x)*cos(friend.yaw)+(p.d-friend.d)*sin(friend.yaw)

// The coat falls on the flank where his friend first comes to him, unless
// something stands where he has to kneel.
export function farewellSide(game){
  const {p,field,tags:{lee}}=game
  const near=across(p,lee)<0?-1:1
  const clear=side=>[[.66,.52],[.5,.04]].every(([x,z])=>{const seat=bedside(lee,side*x,z);return field.open(seat.x,seat.d)})
  return game.coatSide??=clear(near)||!clear(-near)?near:-near
}

// Kneel by the coat, then shuffle up beside his chest while drawing it over.
export function kneelingAt(game){
  const {tags:{lee},farewellSide:side}=game
  const age=game.coveredAt==null?0:game.clock-game.coveredAt
  const follow=smooth(age,beats.open-.1,beats.draw)
  return bedside(lee,side*mix(.66,.5,follow),mix(.52,.04,follow))
}
export function kneelBeside(game,dt){
  const {p,tags:{lee},farewellSide:side}=game
  const lateral=across(p,lee)*side
  const target=lateral<.15?bedside(lee,side*.7,1.15):kneelingAt(game)
  const ease=1-Math.exp(-dt*4)
  game.field.move(p,(target.x-p.x)*ease,(target.d-p.d)*ease)
}

function dye(color,shade){
  return new THREE.Color(color).multiplyScalar(shade)
}

export class Coat {
  constructor(material,color){
    this.index=new Int16Array(columns*rows).fill(-1)
    const cells=[]
    for(let j=0;j<rows;j++) for(let i=0;i<columns;i++) if(inside(i,j)){
      this.index[j*columns+i]=cells.length
      cells.push([i,j])
    }
    this.cells=cells
    const n=cells.length
    this.points=new Float32Array(n*3)
    this.before=new Float32Array(n*3)
    this.normals=new Float32Array(n*3)
    const links=[]
    const link=(i,j,di,dj,give)=>{
      if(!inside(i+di,j+dj)) return
      links.push([this.at(i,j),this.at(i+di,j+dj),Math.hypot(di,dj)*cell,give])
    }
    for(const [i,j] of cells){
      link(i,j,1,0,1)
      link(i,j,0,1,1)
      link(i,j,1,1,.45)
      link(i,j,1,-1,.45)
      // Wool resists a tight crease but not a broad fold.
      link(i,j,2,0,.09)
      link(i,j,0,2,.09)
      link(i,j,4,0,.012)
      link(i,j,0,4,.012)
    }
    this.ends=Int32Array.from(links.flatMap(([a,b])=>[a*3,b*3]))
    this.spans=Float32Array.from(links.flatMap(([,,length,give])=>[length,give]))
    this.held=holds.map(center=>[[center-1,0],[center,0],[center+1,0],[center,1]])
    this.mesh=this.tailor(material,color)
    this.fold(1)
  }
  at(i,j){return this.index[j*columns+i]}
  // Halved down the back, sleeves turned in, then folded in four.
  fold(side){
    this.age=0
    this.side=side
    this.stillness=0
    this.anchor=this.hem=null
    this.dropped=false
    const layers=4,leaf=(rows-1)/layers
    this.cells.forEach(([i,j],n)=>{
      let across=(i-middle)*cell
      const half=across<0
      across=abs(across)
      const edge=(body-1)/2*cell
      let turned=0
      if(across>edge){
        turned=1
        across=2*edge-across
        if(across<.03){across=.06-across;turned=2}
      }
      const k=min(layers-1,floor(j/leaf)),along=j/leaf-k
      const z=(k%2?1-along:along)*leaf*cell
      const level=layers-1-k+(k%2?-1:1)*0
      const round=.004*sin(across*31+j)
      this.points.set([side*(.3+across),.022+.021*level+(half?.009:0)+.004*turned+round,-.06+z+.004*sin(across*23+k)],n*3)
    })
    this.before.set(this.points)
    this.moved=true
  }
  // A restored or reduced-motion scene needs the finished drape on its
  // first frame. Project the panels onto the posed body and ground directly.
  spread(age,limbs,ground){
    this.cells.forEach(([i,j],n)=>{
      const x=(i-middle)*cell,over=max(0,abs(x)-.3)
      const px=x-Math.sign(x)*over*.5,z=-.7+j*cell
      let y=ground(px,z)+thickness
      for(const [ax,ay,az,bx,by,bz,radius] of limbs){
        const dx=bx-ax,dz=bz-az
        const t=THREE.MathUtils.clamp(((px-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1)
        const gap=Math.hypot(px-ax-t*dx,z-az-t*dz)
        const r=radius+thickness
        // Taper the fabric down from the rounded side of each limb.
        const rise=gap<.8*r?Math.sqrt(r*r-gap*gap):1.8*r-1.5*gap
        y=max(y,mix(ay,by,t)+rise)
      }
      this.points.set([px,y,z],n*3)
    })
    this.before.set(this.points)
    this.dropped=true
    this.moved=true
    this.stillness=1
    this.age=age
  }
  // The loose corner within reach of the far hand, once the collar is laid.
  grip(age,hand,out){
    return handPath(age,hand,this.side,out,this.hem)
  }
  hold(age){
    if(this.dropped) return
    if(age<beats.release+.1) this.hem=null
    const edge=this.side>0?first+1:last-1
    if(age>=beats.release+.1&&!this.hem){
      const n=this.at(edge,17)*3
      this.hem=v(this.points[n],this.points[n+1]+.02,this.points[n+2])
    }
    if(age>=beats.tug&&age<beats.spread){
      const grip=this.grip(age,-this.side,this.reach??=v())
      for(const [i,j] of [[edge,16],[edge,17],[edge,18],[edge+this.side,17]]){
        const n=this.at(i,j)*3
        const ease=.25+.75*smooth(age,beats.tug,beats.tug+.15)
        const to=[grip.x+(i-edge)*cell*.8,grip.y-.01,grip.z+(j-17)*cell]
        for(let axis=0;axis<3;axis++) this.before[n+axis]=this.points[n+axis]=mix(this.points[n+axis],to[axis],ease)
      }
    }
    if(age<beats.grasp-.1||age>=beats.release) return
    for(const [h,nodes] of this.held.entries()){
      const hand=h?1:-1
      const grip=handPath(age,hand,this.side,this.reach??=v())
      const spread=smooth(age,beats.grasp,beats.open)
      nodes.forEach(([i,j],k)=>{
        const n=this.at(i,j)*3
        const x=grip.x+(k<3?(k-1)*cell*mix(.4,.95,spread):0)
        const y=grip.y-(j?.75*cell:0),z=grip.z+(j?.6*cell:0)
        const ease=smooth(age,beats.grasp-.1,beats.grasp+.12)
        for(const [axis,value] of [[0,x],[1,y],[2,z]]){
          this.points[n+axis]=mix(this.points[n+axis],value,max(.12,ease))
          this.before[n+axis]=this.points[n+axis]
        }
      })
    }
  }
  // Limbs are capsules [ax,ay,az,bx,by,bz,radius].
  advance(limbs,ground){
    const {points:p,before:q,ends,spans}=this,count=ends.length
    this.age+=step
    const gravity=9.8*step*step
    for(let n=0;n<p.length;n+=3){
      for(let axis=0;axis<3;axis++){
        const now=p[n+axis]
        // The sheet is light for its area, so the air holds it back.
        const travel=min(.03,max(-.03,(now-q[n+axis])*.984))
        q[n+axis]=now
        p[n+axis]=now+travel-(axis===1?gravity:0)
      }
    }
    const start=this.start??=new Float32Array(p.length)
    start.set(q)
    for(let pass=0;pass<(this.age>beats.rest+1?5:10);pass++){
      for(let l=pass%2?count-2:0,by=pass%2?-2:2;l>=0&&l<count;l+=by){
        const i=ends[l],j=ends[l+1],length=spans[l],give=spans[l+1]
        const x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2]
        const d=Math.sqrt(x*x+y*y+z*z)||1e-6
        // Bending only pushes back when folded, never pulls.
        if(give<.2&&d>length) continue
        const k=.5*give*(d-length)/d
        p[i]+=k*x;p[i+1]+=k*y;p[i+2]+=k*z
        p[j]-=k*x;p[j+1]-=k*y;p[j+2]-=k*z
      }
      this.hold(this.age)
      if(pass%3===2) this.collide(limbs,ground)
    }
    // Drag keeps a loose corner from whipping when a fold slips off him.
    for(let n=0;n<p.length;n++) p[n]=start[n]+min(.019,max(-.019,p[n]-start[n]))
    // Once it has settled the weave grips the clothes under it. Only his
    // breathing lifts it from here.
    const settled=beats.spread+.45
    if(this.age>settled){
      this.anchor??=p.slice()
      const weight=.02+.9*smooth(this.age,settled,settled+.9)
      for(let n=0;n<p.length;n+=3) for(const axis of [0,2]){
        p[n+axis]=mix(p[n+axis],this.anchor[n+axis],weight)
        q[n+axis]=mix(q[n+axis],this.anchor[n+axis],weight)
      }
    }
    let energy=0
    for(let n=0;n<p.length;n++) energy=max(energy,abs(p[n]-q[n]))
    this.stillness=energy<.00025?this.stillness+step:0
    this.moved=true
  }
  collide(limbs,ground){
    const {points:p,before:q}=this
    // The palm on his chest keeps the lapel from creeping.
    if(this.age>beats.release+.3){
      const palm=this.grip(this.age,this.side,this.reach??=v())
      for(let n=0;n<p.length;n+=3) if((p[n]-palm.x)**2+(p[n+2]-palm.z)**2<.01) this.rub(n,.93)
    }
    for(let n=0;n<p.length;n+=3){
      for(let l=0;l<limbs.length;l++){
        const limb=limbs[l],radius=limb[6]
        const ax=limb[0],ay=limb[1],az=limb[2],bx=limb[3],by=limb[4],bz=limb[5]
        const wide=radius+thickness,px=p[n],pz=p[n+2]
        if(px<min(ax,bx)-wide||px>max(ax,bx)+wide||pz<min(az,bz)-wide||pz>max(az,bz)+wide) continue
        const ux=bx-ax,uy=by-ay,uz=bz-az
        const x=p[n]-ax,y=p[n+1]-ay,z=p[n+2]-az
        const t=min(1,max(0,(x*ux+y*uy+z*uz)/(ux*ux+uy*uy+uz*uz)))
        const dx=x-t*ux,dy=y-t*uy,dz=z-t*uz
        const reach=radius+thickness
        const d2=dx*dx+dy*dy+dz*dz
        if(d2>=reach*reach) continue
        const d=Math.sqrt(d2)||1e-6
        const push=(reach-d)/d
        // Always resolve upwards from inside, so wool never slips under him.
        p[n]+=dx*push
        p[n+1]+=max(dy,0)*push+(dy<0?.006:0)
        p[n+2]+=dz*push
        this.rub(n,.45)
      }
      const floor=ground(p[n],p[n+2])+thickness*.7
      if(p[n+1]<floor){
        p[n+1]=floor
        q[n+1]=floor
        this.rub(n,.5)
      }
    }
  }
  rub(n,friction){
    // Wool on wool catches completely until something pulls at it.
    const x=this.points[n]-this.before[n],z=this.points[n+2]-this.before[n+2]
    const grab=this.age>beats.rest?.004:.0014
    if(x*x+z*z<grab*grab) friction=.985
    this.before[n]+=(this.points[n]-this.before[n])*friction
    this.before[n+2]+=(this.points[n+2]-this.before[n+2])*friction
  }
  update(age,side,limbs,ground){
    if(age==null){
      if(this.age||this.side!==side) this.fold(side)
    }else{
      if(this.side!==side) this.fold(side)
      if(this.age===0) this.age=beats.grasp-.1
      // A restored farewell or reduced motion starts with the coat in place.
      if(age-this.age>1.5&&this.age<beats.spread) this.spread(age,limbs,ground)
      let steps=floor(min(age-this.age,1.5)/step)
      if(age>beats.rest+2.5&&this.stillness>.5) steps=0
      for(let i=0;i<steps;i++) this.advance(limbs,ground)
      // Time skipped by a restore is not owed back to the cloth.
      if(age-this.age>.5&&this.age>beats.spread) this.age=age
    }
    if(this.moved) this.dress()
    this.moved=false
  }

    // Panels are sewn in cloth coordinates, then carried by the sheet.
  tailor(material,color){
    const binding=[],height=[],colors=[],uv=[],triangles=[]
    const panel=(across,along,place,tone,flip=false)=>{
      const start=height.length
      for(let b=0;b<=along;b++) for(let a=0;a<=across;a++){
        const [i,j,h,shade=1]=place(a/across,b/along)
        binding.push(i,j)
        height.push(h)
        const c=dye(color,tone*shade)
        colors.push(c.r,c.g,c.b)
        uv.push(i*cell*3,j*cell*3)
      }
      for(let b=0;b<along;b++) for(let a=0;a<across;a++){
        const n=start+b*(across+1)+a,m=n+across+1
        if(flip) triangles.push(n,n+1,m,n+1,m+1,m)
        else triangles.push(n,m,n+1,n+1,m,m+1)
      }
    }
    const rim=(s,t)=>min(1,min(s,1-s)*26,min(t,1-t)*34)**.5
    const wear=(i,j)=>.94+.05*sin(i*1.7+sin(j*.8))+.035*sin(j*2.3+i*.6)
    const placket=middle+.5
    const front=(s,t)=>{
      const i=first+s*(body-1),j=t*(rows-1)
      const lap=smooth(i,placket-.22,placket+.1)
      return [i,j,.006*rim(s,t)+.006*lap*rim(s,t),wear(i,j)*(1-.42*Math.exp(-(((i-placket+.1)/.16)**2)))*(.78+.22*rim(s,t))]
    }
    panel((body-1)*4,(rows-1)*3,front,1)
    panel(body-1,rows-1,(s,t)=>[first+s*(body-1),t*(rows-1),-.007*rim(s,t),.9+.1*sin(s*40)],.62,true)
    for(const side of [0,1]){
      const place=lift=>(s,t)=>{
        const along=side?last-1+s*(sleeve+1):s*(sleeve+1)
        const end=side?s:1-s
        const tube=Math.sqrt(max(0,1-(2*t-1)**2))
        const ring=Math.exp(-(((end-.9)/.018)**2))
        return [along,cuff[0]+t*(cuff[1]-cuff[0]),lift*(.021*tube*(1-.35*end))+.002*ring,
          wear(along,t*5)*(.66+.34*tube)*(1-.3*ring)]
      }
      panel(30,14,place(1),1.03)
      panel(sleeve+1,6,place(-.35),.8,true)
      const s=side?1:-1
      // Lapel, notch and the turned collar.
      panel(5,16,(a,t)=>{
        const roll=1-t
        const inner=placket+s*(.35+1.1*roll),outer=inner+s*(.25+2.5*roll**.75*(1-.35*smooth(roll,.86,1)))
        const i=mix(inner,outer,a)
        return [i,.25+8.2*t,.014+.011*sin(PI*min(1,a*1.02)),1+.12*a-.34*(1-smooth(a,0,.2))]
      },1.2,s<0)
      panel(6,4,(a,t)=>{
        const i=placket+s*mix(1.1,5.4,a)
        return [i,-.45+(1.9-.55*a)*t,.017+.013*sin(PI*min(1,t*.94))*(1-.4*a),.84+.26*t]
      },1.12,s<0)
      // A patch pocket with its flap standing a little proud.
      const pocket=middle+s*5.1
      panel(6,7,(a,t)=>[pocket+(a-.5)*3.5,14.2+4*t,.012*rim(a,t)**.5+.002,.72+.24*rim(a,t)],1,false)
      panel(6,3,(a,t)=>[pocket+(a-.5)*3.8,13.7+1.5*t+.12*sin(a*5+s),.013+.011*sin(t*2.2),.82+.3*t],1.08,false)
    }
    // A band behind the neck joins the collar tips.
    panel(8,3,(a,t)=>[placket+(a-.5)*2.6,-.45+1.4*t,.012+.01*sin(PI*t),.7+.2*t],1.1,false)
    const buttonStart=height.length
    for(const j of [9.4,12.6,15.8,19]){
      panel(9,2,(a,t)=>{
        const r=.32-.29*t
        return [placket+.55+r*cos(a*2*PI),j+r*sin(a*2*PI),.015+.005*smooth(t,0,.45),1]
      },1)
    }
    for(let n=buttonStart;n<height.length;n++) colors.splice(n*3,3,.14,.1,.066)

    const count=height.length
    this.height=Float32Array.from(height)
    this.taps=new Uint16Array(count*16)
    this.weights=new Float32Array(count*16)
    const spline=f=>[-.5*f+f*f-.5*f**3,1-2.5*f*f+1.5*f**3,.5*f+2*f*f-1.5*f**3,-.5*f*f+.5*f**3]
    for(let n=0;n<count;n++){
      const i=min(columns-1.001,max(0,binding[2*n])),j=min(rows-1.001,max(0,binding[2*n+1]))
      const a=floor(i),b=floor(j),wide=spline(i-a),tall=spline(j-b)
      const arm=i<first||i>last
      for(let k=0;k<16;k++){
        let x=min(columns-1,max(0,a-1+k%4)),y=min(rows-1,max(0,b-1+(k>>2)))
        if(arm) y=min(cuff[1],max(cuff[0],y))
        if(!inside(x,y)) x=min(last,max(first,x))
        this.taps[n*16+k]=this.at(x,y)
        this.weights[n*16+k]=wide[k%4]*tall[k>>2]
      }
    }
    const geometry=new THREE.BufferGeometry()
    geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    const sewing=new Float32Array(count*3)
    for(let n=0;n<count;n++) sewing[n*3+2]=8*finish.wool
    geometry.setAttribute('sewing',new THREE.BufferAttribute(sewing,3))
    geometry.setIndex(triangles)
    const mesh=new THREE.Mesh(geometry,material)
    mesh.name='Coat'
    mesh.frustumCulled=false
    mesh.castShadow=mesh.receiveShadow=true
    return mesh
  }
  dress(){
    const {points:p,normals:m,taps,weights,height}=this
    this.cells.forEach(([i,j],n)=>{
      const pick=(x,y,other)=>inside(x,y)?this.at(x,y):other
      const l=pick(i-1,j,n)*3,r=pick(i+1,j,n)*3,u=pick(i,j-1,n)*3,d=pick(i,j+1,n)*3
      const ax=p[r]-p[l],ay=p[r+1]-p[l+1],az=p[r+2]-p[l+2]
      const bx=p[d]-p[u],by=p[d+1]-p[u+1],bz=p[d+2]-p[u+2]
      const x=by*az-bz*ay,y=bz*ax-bx*az,z=bx*ay-by*ax
      const s=1/(Math.hypot(x,y,z)||1)
      m[n*3]=x*s;m[n*3+1]=y*s;m[n*3+2]=z*s
    })
    const {position}=this.mesh.geometry.attributes
    const out=position.array
    for(let n=0;n<height.length;n++){
      let x=0,y=0,z=0,nx=0,ny=0,nz=0
      for(let k=n*16;k<n*16+16;k++){
        const w=weights[k],c=taps[k]*3
        x+=w*p[c];y+=w*p[c+1];z+=w*p[c+2]
        nx+=w*m[c];ny+=w*m[c+1];nz+=w*m[c+2]
      }
      const s=height[n]/(Math.hypot(nx,ny,nz)||1)
      out[n*3]=x+nx*s;out[n*3+1]=y+ny*s;out[n*3+2]=z+nz*s
    }
    position.needsUpdate=true
    const {normal}=this.mesh.geometry.attributes,index=this.mesh.geometry.index.array
    const shade=normal.array
    shade.fill(0)
    for(let t=0;t<index.length;t+=3){
      const a=index[t]*3,b=index[t+1]*3,c=index[t+2]*3
      const ux=out[b]-out[a],uy=out[b+1]-out[a+1],uz=out[b+2]-out[a+2]
      const wx=out[c]-out[a],wy=out[c+1]-out[a+1],wz=out[c+2]-out[a+2]
      const x=uy*wz-uz*wy,y=uz*wx-ux*wz,z=ux*wy-uy*wx
      shade[a]+=x;shade[a+1]+=y;shade[a+2]+=z
      shade[b]+=x;shade[b+1]+=y;shade[b+2]+=z
      shade[c]+=x;shade[c+1]+=y;shade[c+2]+=z
    }
    for(let n=0;n<shade.length;n+=3){
      const s=1/(Math.sqrt(shade[n]**2+shade[n+1]**2+shade[n+2]**2)||1)
      shade[n]*=s;shade[n+1]*=s;shade[n+2]*=s
    }
    normal.needsUpdate=true
  }
}
