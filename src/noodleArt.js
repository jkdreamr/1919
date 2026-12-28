import * as T from 'three'
import {SetArt,column,serif} from './setArt.js'
import {builders,holds,page,paper,propMesh} from './props.js'
import {clamp,point,random} from './field.js'
import {climate} from './nature.js'
import {groundMaterial} from './ground.js'
import {spacing} from './districts.js'
import {pitches,rise,town} from './marketTown.js'
import {seatOf,side,stations} from './noodleKitchen.js'
import {noodleStrokes} from './noodleStrokes.js'
import {form,marks} from './noodleForm.js'
import {plank,sheets} from './noodleEvening.js'

// Everything about the stall that changes while you look at it: the pot, the
// dough, the bowls, the board with one word on it, and the arm of the key.
const {PI,sin,cos,min,max,floor}=Math
const facts=game=>game.ops?.facts??{}
const during=(game,...events)=>events.includes(game.objective?.event)
const oak=0x7a573a,dark=0x4b3425,pale=0xb58f61,iron=0x2e2d2c,clay=0x8e5b3b,ware=0xe6dfcb
const at=(x=0,y=0,z=0,rx=0,ry=0,rz=0)=>new T.Matrix4().compose(new T.Vector3(x,y,z),
  new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new T.Vector3(1,1,1))

// ---- Things other chapters may borrow --------------------------------------
// {kind:'coins',count:14} lies loose. {kind:'stallBowl',turn:'21100'} is
// how full (0-2), broth, onion, chili, and onion lined up along the rim.
const strand=(s,i,rng,y)=>{
  const a=rng()*7,r=.012+rng()*.044,points=[]
  for(let k=0;k<6;k++){
    const b=a+k*(.5+.5*rng()),q=min(.064,r+.012*sin(k*2+i))
    points.push(new T.Vector3(q*cos(b),y+.007*sin(k*1.4+i)+.0014*(i%6),q*sin(b)))
  }
  s.add(new T.TubeGeometry(new T.CatmullRomCurve3(points),14,.0027,5),[0xf0e2be,0xe4d2a4,0xf6ebcd][i%3])
}
Object.assign(builders,{
  coins(s,{count=14}){
    const rng=random(1920)
    for(let i=0;i<count;i++){
      const r=.021*Math.sqrt(i)+.004,a=i*2.4+rng(),up=i>8?.0035:0
      s.turned([[0,.0024],[.0092,.0024],[.0098,.0029],[.0114,.0029],[.0115,0],[0,0]],i%3?0x7d5433:0x94683d,20,
        at(r*cos(a),up,r*sin(a),up?.24*(rng()-.3):0,rng()*6))
    }
    return {grip:[0,0,0]}
  },
  stallBowl(s,{turn='21100'}){
    const [left,broth,onion,chili,rim]=[...String(turn)].map(Number),rng=random(41)
    const glaze=(x,y)=>y>.0615?0x59646c:y>.052&&y<.0555?0x46607a:ware
    s.turned([[0,.004],[.034,.004],[.036,0],[.041,0],[.042,.009],[.062,.022],[.079,.043],[.086,.064],[.0845,.0655],[.081,.063],[.073,.043],[.052,.024],[0,.018]],glaze,36)
    const y=left>1?.05:.034
    if(broth && left) s.turned([[0,y],[left>1?.077:.064,y]],chili>2?0xb4562c:chili?0xb9753c:0xc09a5c,26)
    if(left) for(let i=0;i<(left>1?14:5);i++) strand(s,i,rng,y+(broth?.002:-.006))
    if(left) for(let i=0;i<onion*9;i++) s.turned([[.0035,0],[.0045,.002],[.0035,.004]],[0x6f934a,0x93ad5c,0xcfd9a4][i%3],7,at(.1*(rng()-.5),y+.009+.003*rng(),.1*(rng()-.5),rng(),0,rng()))
    if(left && chili) s.ball(.012+.007*chili,.004,.012+.006*chili,0xa3301c,at(.02,y+.009,-.02))
    if(rim) for(let i=0;i<11;i++){
      const a=-1.35+i*.24
      s.box(.006,.004,.013,[0x6f934a,0x93ad5c][i%2],.083*sin(a),.0665,.083*cos(a),0,a)
    }
    if(!left) for(let i=0;i<3;i++) s.ball(.004,.0015,.004,0xb18a50,at(.03*(rng()-.5),.02,.03*(rng()-.5)))
    return {grip:[.08,.045,0]}
  },
  // Ten bowls on a door. Somebody counted, and it was still ten.
  stallTray(s,{turn='1111111111'}){
    s.box(.98,.022,.44,oak,0,0,0)
    for(const z of [-1,1]) s.box(.98,.034,.018,dark,0,.018,z*.22)
    for(const x of [-1,1]) s.box(.02,.034,.44,dark,x*.49,.018,0)
    for(let i=0;i<10;i++){
      const x=(i%5-2)*.188,z=(floor(i/5)-.5)*.205,full=[...String(turn)][i]!=='0'
      s.turned([[0,.004],[.034,.004],[.041,0],[.062,.022],[.079,.043],[.086,.064],[.081,.063],[.073,.043],[.052,.024],[0,.018]],(u,y)=>y>.0615?0x59646c:ware,24,at(x,.012,z))
      s.turned([[0,full?.052:.03],[full?.077:.056,full?.052:.03]],0xc09a5c,20,at(x,.012,z))
      if(full) for(let k=0;k<9;k++) s.box(.05,.004,.006,[0xf0e2be,0xe4d2a4][k%2],x+.05*sin(k*3),.068,z+.045*cos(k*2),0,k*.9)
    }
    return {grip:[0,0,0]}
  },
  // What Dong-wook has in front of him while somebody else is at the pot.
  stallPin(s){
    s.rod([-.2,0,0],[.2,0,0],.019,0xb08a5a,.019,12)
    for(const x of [-1,1]) s.rod([x*.2,0,0],[x*.255,0,0],.01,0x8a6538,.012,8)
    return {}
  },
  stallLump(s){
    s.ball(.105,.036,.085,0xeadfc2,at(0,.018,0,0,.4),(x,y,z)=>.94+.07*sin(x*60+z*41))
    return {}
  },
  stallSheet(s){
    s.ball(.21,.006,.145,0xefe5ca,at(0,.004,0),(x,y,z)=>.95+.06*sin(x*44+z*29))
    return {}
  },
  stallSlab(s){
    for(let i=0;i<4;i++) s.box(.3-.008*i,.009,.12-.004*i,i%2?0xe6dabb:0xf1e8cf,.003*i,.005+.0095*i,.002*i)
    return {}
  },
  stallNest(s){
    const rng=random(77)
    for(let i=0;i<13;i++) strand(s,i,rng,.006+.0022*i)
    return {}
  },
  // On its way to the board.
  stallSieve(s){
    const rng=random(78),cane=(x,y,z)=>Math.floor((x+4)*60)%2^Math.floor((z+4)*60)%2?0xb8935a:0xcba96d
    s.turned([[0,0],[.15,0],[.165,.03],[.157,.032],[.145,.008],[0,.008]],cane,24)
    for(let i=0;i<18;i++) strand(s,i,rng,.014+.0016*i)
    return {}
  },
  stallPot(s){
    // Black iron, two ears, soot halfway up.
    s.turned([[0,-.2],[.14,-.18],[.23,-.08],[.255,.02],[.262,.035],[.285,.04],[.285,.05],[.25,.05],[.235,-.02],[.15,-.13],[0,-.15]],(x,y)=>y<-.05?0x1d1b1a:iron,34)
    for(const x of [-1,1]) s.rope([[x*.27,.03,-.05],[x*.33,.04,-.03],[x*.33,.04,.03],[x*.27,.03,.05]],.011,iron)
    return {}
  },
  stallStove(s){
    // A clay ring somebody has carried from house to house.
    s.turned([[.3,0],[.33,.1],[.31,.34],[.275,.42],[.24,.42],[.26,.3],[.27,.04]],(x,y,z)=>z>.2&&Math.abs(x)<.11&&y<.24?0x1a1210:y>.33?0x5f4233:clay,30)
    s.box(.2,.17,.03,0x140d0b,0,.13,.312)
    for(let i=0;i<5;i++) s.rod([(i-2)*.035,.05+.02*(i%2),.42],[(i-2)*.02,.07,.1],.014,0x5d4230,.012)
    return {}
  },
  stallKettle(s){
    s.turned([[0,0],[.13,.005],[.17,.06],[.168,.2],[.15,.25],[.158,.26],[.146,.26],[.15,.2],[.15,.07],[0,.03]],(x,y)=>y<.08?0x23201f:0x5d5a52,30)
    s.turned([[0,.215],[.149,.215]],0xb98f52,26)
    s.rod([.05,.2,.02],[.21,.42,-.06],.007,oak,.006)
    s.ball(.032,.02,.032,0x9c7a44,at(.045,.21,.02))
    return {}
  },
  stallSack(s){
    // It has slumped, as flour does, on the side where nothing is hidden.
    const cloth=(x,y,z)=>.5+.5*sin(x*61+y*17)*sin(z*53-y*23)>.62?0xc6b894:0xd8ccb0
    s.turned([[0,0],[.15,0],[.205,.045],[.222,.15],[.205,.27],[.15,.36],[.075,.405],[.05,.42],[.085,.455],[.072,.48],[.03,.468],[0,.46]],cloth,26,at(0,0,0,.05,0,-.06))
    s.rope([[.052,.42,0],[0,.424,.054],[-.052,.42,0],[0,.417,-.054],[.054,.421,.004],[.1,.39,.03]],.006,0x7d6844)
    return {}
  },
  stallJar(s){
    s.turned([[0,0],[.15,0],[.21,.16],[.22,.3],[.17,.44],[.18,.46],[.155,.46],[.19,.3],[0,.28]],(x,y)=>.7+.1*sin(y*90)>.7?0x6b432e:0x5b3626,30)
    s.turned([[0,.4],[.166,.4]],0x6f8b90,26)
    s.turned([[0,0],[.055,.01],[.075,.05],[.07,.052],[.05,.018],[0,.01]],0xb8924f,18,at(.05,.42,.02,.4))
    return {}
  }
})
// For the next chapter: his pocket, and the bowl everybody else gets.
export const coins=(n=14)=>new T.Group().add(propMesh({kind:'coins',count:n}))
export const noodleBowl=(turn='21100')=>new T.Group().add(propMesh({kind:'stallBowl',turn}))
holds.stallBowl={...holds.bowl}
holds.stallTray={left:'grip',right:'grip',eye:[0,-.285,-.66],tilt:.16,leftAt:[-.44,.02,.12],rightAt:[.44,.02,.12],roll:.3}

// ---- The cart -----------------------------------------------------------------
const wheel=x=>[[x,.34,0,.68,.055,0,dark,0,0,PI/2,18],[x,.34,0,.58,.06,0,oak,0,0,PI/2,18],[x*1.03,.34,0,.13,.09,0,iron,0,0,PI/2,10]]
const boards=(y,w,l,n,x=0,d=0)=>Array.from({length:n},(_,i)=>[x,y,d-l/2+(i+.5)*l/n,w,.045,l/n-.008,i%2?oak:0x86623f])
// [right, up, ahead] of the middle of the cart, which is .8 m ahead of the cook.
const cartParts=()=>[...boards(.84,1.16,.86,5),...wheel(-.66),...wheel(.66),
  [0,.36,0,1.3,.06,.06,iron],
  ...[-1,1].flatMap(s=>[[s*.5,.6,0,.06,.5,.8,dark],[s*.44,.8,-.62,.05,.05,.7,pale]]),
  [0,.62,.38,1.05,.4,.03,0x86623f],[0,.62,-.38,1.05,.4,.03,oak]]
const leaves=()=>[...boards(.845,.5,.7,4,-.86),...boards(.845,.34,.5,3,.8,.12),
  [-1.05,.42,.26,.05,.84,.05,dark],[-1.05,.42,-.26,.05,.84,.05,dark],[.92,.42,.3,.05,.84,.05,dark],
  // Two poles and a rail, and nothing yet to hang on them.
  [-.62,1.57,.42,.045,1.52,.045,dark],[.62,1.57,.42,.045,1.52,.045,dark],[0,2.31,.42,1.42,.05,.05,oak]]
// Somewhere to sit with your legs under you: a door on two trestles.
const bench=()=>[...boards(.375,3.1,.78,5),...[-1.35,0,1.35].flatMap(x=>[[x,.18,-.3,.07,.36,.07,dark],[x,.18,.3,.07,.36,.07,dark]]),[0,.3,-.33,2.9,.09,.04,dark],[0,.3,.33,2.9,.09,.04,dark]]
// And a small one of his own for Dong-wook.
const trestle=()=>[...boards(.765,.62,.42,3),[0,.783,.0,.4,.004,.3,0xe9dfc6],...[-1,1].flatMap(s=>[[s*.25,.37,-.15,.05,.75,.05,dark],[s*.25,.37,.15,.05,.75,.05,dark],[s*.25,.3,0,.035,.05,.3,dark]]),[0,.3,0,.5,.05,.035,dark]]
const loose=()=>[-3,-2,-1,0,1,2].flatMap(i=>[[0,.95,(i+.5)*.23,.035,1.86+.05*(i%2),.215,i%2?0x7f6a50:0x6f5b45]]).concat([[.03,.5,0,.04,.09,1.36,0x5d4a37],[.03,1.45,0,.04,.09,1.36,0x5d4a37]])
const board={w:1.12,l:.44}
function stallAt(game,u=0,v=.8,y=0){
  const f=facts(game),b=game.ops?.barrow
  if(b && !f.set) return {x:b.x+u*cos(b.yaw)+(v-.8)*sin(b.yaw),d:b.d-u*sin(b.yaw)+(v-.8)*cos(b.yaw),y,yaw:b.yaw}
  const c=f.pitch && pitches[f.pitch]
  return c?{x:c.x+u,d:c.d+v,y,yaw:0}:null
}
const unfolded=game=>facts(game).set?stallAt(game):null
const K=game=>facts(game).k
const grain=(c,w,h,base,seed=5)=>{
  const rng=random(seed)
  c.fillStyle=base
  c.fillRect(0,0,w,h)
  for(let i=0;i<240;i++){
    c.fillStyle=i%2?'#6b45221c':'#fff2d01a'
    c.fillRect(0,rng()*h,w,.6+rng()*2.2)
  }
  for(let i=0;i<4;i++){
    const x=rng()*w,y=rng()*h
    c.strokeStyle='#5b391c40'
    c.lineWidth=2
    for(let r=2;r<14;r+=3){c.beginPath();c.ellipse(x,y,r*2.4,r*.7,0,0,7);c.stroke()}
  }
}
// The same strokes the player writes, on the plank instead of a slate.
export const paint=(c,w,h,strokes,count)=>{
  grain(c,w,h,'#c59d68',7)
  c.strokeStyle='#1c140d'
  c.lineCap=c.lineJoin='round'
  strokes.slice(0,count).forEach(([,...p],i)=>{
    // Thick where the brush came down, dry where it left.
    for(let k=2;k<p.length;k+=2){
      c.lineWidth=h*(.095-.018*k/p.length)*(i%2?.92:1)
      c.beginPath()
      c.moveTo(p[k-2]/640*w,p[k-1]/280*h)
      c.lineTo(p[k]/640*w,p[k+1]/280*h)
      c.stroke()
    }
  })
}

// ---- The form -------------------------------------------------------------------
function telegram(c,w,h,level){
  const rng=random(12)
  paper(c,w,h,rng,'#e8dcc0',[[.5,.5]])
  c.strokeStyle='#8c3a2c'
  c.lineWidth=2.4
  c.strokeRect(w*.06,h*.05,w*.88,h*.9)
  c.beginPath()
  for(const y of [.16,.27]) c.moveTo(w*.06,h*y),c.lineTo(w*.94,h*y)
  for(const x of [.28,.5,.72]) c.moveTo(w*x,h*.27),c.lineTo(w*x,h*.95)
  c.stroke()
  c.fillStyle='#8c3a2c'
  c.font=serif(h*.062)
  c.textAlign='center'
  c.fillText('電 報',w*.5,h*.125)
  const ink='#20242c',size=h*.072
  column(c,'泉洞ニ向ヒ',w*.83,h*.34,size,ink,.5)
  // The date: ten, two, day. Level 1 adds a stroke to the two, 2 to the ten.
  const x=w*(.5+marks.ten[0]/form.w),y=h*(.5-marks.ten[1]/form.l),z=h*(.5-marks.ones[1]/form.l),r=h*.052
  c.strokeStyle=ink
  c.lineCap='round'
  c.lineWidth=h*.009
  const line=(a,b,u,v,wide=c.lineWidth,tone=ink)=>{c.strokeStyle=tone;c.lineWidth=wide;c.beginPath();c.moveTo(a,b);c.lineTo(u,v);c.stroke()}
  line(x-r,y,x+r,y-r*.08)
  if(level===2){
    // 廿: two uprights and a floor, where there was one upright.
    line(x-r*.42,y-r*.95,x-r*.42,y+r*.8,h*.009,'#2f3440')
    line(x+r*.42,y-r*.95,x+r*.42,y+r*.8)
    line(x-r*.42,y+r*.8,x+r*.42,y+r*.78,h*.009,'#2f3440')
  }else line(x,y-r*.95,x,y+r*.95)
  line(x-r*.62,z-r*.5,x+r*.62,z-r*.56)
  line(x-r*.92,z+r*.5,x+r*.92,z+r*.44)
  if(level===1) line(x-r*.5,z,x+r*.5,z-r*.05,h*.008,'#2f3440')
  column(c,'日',x,h*(.5-marks.ones[1]/form.l)+size*1.35,size,ink,.2)
  column(c,'午前四時',w*.61,h*.5+size*3.1,size*.62,ink,.4)
  column(c,'出發ス',w*.39,h*.34,size,ink,.5)
  column(c,'返電ヲ乞フ',w*.17,h*.34,size*.8,ink,.5)
}

const sets=[
  {id:'cart',look:'wood',far:60,parts:cartParts,at:game=>stallAt(game)},
  {id:'leaves',look:'wood',far:60,parts:leaves,at:unfolded},
  {id:'bench',look:'wood',far:60,parts:bench,at:game=>facts(game).set?stallAt(game,0,1.78):null},
  {id:'trestle',look:'wood',far:60,parts:trestle,at:game=>facts(game).set?stallAt(game,...side):null},
  ...[-.05,.075].map((z,i)=>({id:'nest'+i,far:20,shadow:false,prop:'stallNest',at:game=>facts(game).set?{...stallAt(game,side[0]+.22,side[1]+z,.782),yaw:i*2}:null})),
  {id:'loose',look:'wood',far:60,parts:loose,at:game=>facts(game).plank?{x:plank.x-.66,d:plank.d+.68,yaw:PI/2-.12}:{x:plank.x,d:plank.d}},
  {id:'pot',far:40,prop:'stallPot',at:game=>facts(game).set?stallAt(game,stations.pot[0],stations.pot[1],.62):stallAt(game,.22,.82,1.07)},
  {id:'stove',far:40,prop:'stallStove',at:game=>facts(game).set?stallAt(game,stations.pot[0],stations.pot[1]):null},
  {id:'kettle',far:40,prop:'stallKettle',at:game=>facts(game).set?stallAt(game,stations.broth[0],stations.broth[1],.86):stallAt(game,-.3,1,.86)},
  {id:'jar',far:40,prop:'stallJar',at:game=>facts(game).set?stallAt(game,stations.water[0],stations.water[1]):stallAt(game,.3,1.12,.62)},
  // A sack that weighs a little more than flour does.
  {id:'sack',far:40,prop:'stallSack',at:game=>{
    const a=facts(game).set?stallAt(game,-1.3,.05):stallAt(game,-.28,.62,.86)
    return a && {...a,yaw:a.yaw+.2}
  }},
  {id:'onions',far:26,parts:()=>{
    const parts=[[0,.014,0,.24,.028,0,0x8a6a45,0,0,0,18],[0,.03,0,.2,.012,0,0x5a402b,0,0,0,18]],rng=random(4)
    for(let i=0;i<70;i++){
      const r=.085*Math.sqrt(rng()),a=rng()*7
      parts.push([r*cos(a),.04+.03*(1-r/.09)+.006*rng(),r*sin(a),.011,.009,.013,[0x6f934a,0x8fae56,0xd3ddaa][i%3],a,rng()])
    }
    return parts
  },at:game=>facts(game).chopped?stallAt(game,stations.onion[0],stations.onion[1],.87):null},
  {id:'chilis',far:26,parts:[[0,.02,0,.15,.04,0,0x5d6066,0,0,0,18],[0,.043,0,.13,.012,0,0xa3301c,0,0,0,18],[.02,.052,.01,.07,.02,0,0xb53a20,0,0,0,12],[.05,.07,-.04,.012,.012,.13,pale,.7,.3]],at:game=>facts(game).set?stallAt(game,stations.chili[0],stations.chili[1],.87):null},
  {id:'stackA',far:30,parts:()=>[0,1,2,3,4,5].flatMap(i=>[[.004*(i%2),.03+i*.036,0,.11,.05,0,ware,0,0,0,18],[.004*(i%2),.058+i*.036,0,.165,.016,0,i%2?0x59646c:ware,0,0,0,20]]),
    at:game=>facts(game).set?stallAt(game,.18,1.12,.86):stallAt(game,-.02,1.12,.86)},
  {id:'stackB',far:30,parts:()=>[0,1,2,3].flatMap(i=>[[.004*(i%2),.03+i*.036,0,.11,.05,0,ware,0,0,0,18],[.004*(i%2),.058+i*.036,0,.165,.016,0,i%2?0x59646c:ware,0,0,0,20]]),
    at:game=>facts(game).set?stallAt(game,.4,1.14,.86):null},
  // The board: bare, then written on, then hung up.
  {id:'plank',look:'wood',far:60,parts:[[0,0,0,1.2,.5,.045,0x5b3a24]],at:game=>signAt(game,-.004)},
  {id:'sign',far:60,shadow:false,level:game=>facts(game).strokes??0,page:{w:board.w,l:board.l,px:768,upright:true,draw:(c,w,h,level)=>paint(c,w,h,noodleStrokes,level)},at:game=>signAt(game,.026,1)},
  // Written on both sides, because people come from both sides.
  {id:'signBack',far:60,shadow:false,level:game=>facts(game).strokes??0,page:{w:board.w,l:board.l,px:768,upright:true,draw:(c,w,h,level)=>paint(c,w,h,noodleStrokes,level)},
    at:game=>facts(game).hung || facts(game).hoist===3?signAt(game,-.03,-1):null},
  {id:'permit',far:14,shadow:false,at:game=>facts(game).permit?stallAt(game,-.12,1.1,.874):null,page:{w:.15,l:.21,px:256,draw(c,w,h){
    paper(c,w,h,random(8),'#e9e0c8',[[.5,.5]])
    column(c,'許可證',w*.76,h*.2,h*.12,'#20242c',.2)
    column(c,'聾者',w*.48,h*.3,h*.1,'#20242c',.2)
    column(c,'一日限リ',w*.24,h*.22,h*.1,'#20242c',.2)
    c.strokeStyle='#a3261ccc'
    c.lineWidth=4
    c.strokeRect(w*.12,h*.74,w*.2,w*.2)
  }}},
  {id:'pencil',far:14,prop:'pencil',at:game=>facts(game).permit && !facts(game).ear?{...stallAt(game,.08,1.02,.876),yaw:1.1,pitch:-PI/2}:null},
  {id:'form',far:9,shadow:false,level:game=>({stroke:1,ten:2})[facts(game).form]??0,at:game=>facts(game).laid?{x:form.x,d:form.d,y:.806,yaw:-PI/2}:null,page:{w:form.w,l:form.l,px:700,draw:telegram}},
  {id:'takings',far:14,prop:{kind:'coins',count:14},at:game=>facts(game).cloth && !facts(game).pocketed?{...facts(game).cloth,y:.055,yaw:.4}:null},
  ...[0,1,2].map(i=>({id:'straw'+i,far:14,prop:'straw',at:game=>facts(game).pocketed && facts(game).cloth?{x:8.6+.03*i,d:97.93+.045*i,y:.035+.012*(i%2),yaw:.9+.22*i,pitch:-PI/2}:null})),
  {id:'cloth',far:20,parts:[[0,.012,0,.5,.012,.42,0xcfc3a4,.3],[.02,.02,.03,.42,.008,.32,0xd9cfb4,.24]],at:game=>facts(game).cloth?{...facts(game).cloth,y:.028}:null}
]
function signAt(game,forward,face=1){
  const f=facts(game)
  if(!f.set || f.taken) return null
  // Lying in front of him to be written on, then up on the rail.
  if(!f.hung && f.hoist!==3) return f.writing?{...stallAt(game,0,.78+forward*-.3,.915+forward),pitch:-PI/2+.16,y:.925+(forward>0?.022:0)}:null
  // Dong-wook has it in front of his chest, and it goes up as it is taken off him.
  const up=f.hung?1:game.ops.holding==='hang'?clamp(game.ops.held/1.1,0,1):0,k=up*up*(3-2*up)
  const a=stallAt(game,0,1.29-.07*k+forward,1.47+.56*k)
  return {...a,yaw:face>0?PI:0}
}
export class NoodleArt extends SetArt {
  constructor(scene,tex,field,art){
    super(scene,tex,sets)
    Object.assign(this,{field,art,rows:new Map()})
    this.floor=art.floor
    this.earth(art,tex)
    this.slope()
    const {pot}=stations
    // The water, what floats in it, and the foam that keeps the time.
    const disc=new T.CircleGeometry(1,40).rotateX(-PI/2)
    this.water=new T.Mesh(disc,new T.MeshPhongMaterial({color:0xb9b59c,specular:0x9a988c,shininess:80,transparent:true,opacity:.88}))
    this.foam=new T.Mesh(new T.SphereGeometry(1,40,14,0,PI*2,0,PI/2),new T.MeshLambertMaterial({map:froth(),color:0xfbf6e6}))
    this.foam.castShadow=true
    this.bubbles=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshPhongMaterial({color:0xf3eedb,specular:0xffffff,shininess:60}),46)
    this.bubbles.frustumCulled=false
    const flour=new T.MeshLambertMaterial({color:0xeee3c9})
    this.dough=new T.Mesh(new T.CapsuleGeometry(.05,1,8,18).rotateZ(PI/2),flour)
    this.dough.castShadow=true
    this.dust=new T.Mesh(disc,new T.MeshLambertMaterial({color:0xf3ead6,map:floury(),transparent:true,opacity:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
    this.stream=new T.Mesh(new T.CylinderGeometry(.012,.018,1,8),new T.MeshPhongMaterial({color:0xc99f5e,transparent:true,opacity:.8}))
    this.gourd=new T.Mesh(new T.SphereGeometry(.085,18,10,0,PI*2,PI/2,PI/2),new T.MeshLambertMaterial({color:0xb8924f,side:T.DoubleSide}))
    this.knife=new T.Mesh(new T.BoxGeometry(.008,.075,.2),new T.MeshPhongMaterial({color:0x8d9094,specular:0xffffff,shininess:70}))
    this.knife.add(new T.Mesh(new T.CylinderGeometry(.014,.014,.11,10).rotateX(PI/2).translate(0,.018,.15),new T.MeshLambertMaterial({color:0x4b3425})))
    this.nests=[0,1,2,3,4,5].map(i=>nest(i))
    this.basket=new T.Group()
    this.lifted=[0,1,2].map(i=>nest(i+7))
    this.lifted.forEach((m,i)=>{m.position.set((i-1)*.1,.03,.02*(i%2));this.basket.add(m)})
    this.basket.add(new T.Mesh(new T.CylinderGeometry(.2,.17,.035,24),new T.MeshLambertMaterial({color:0xa98553})))
    this.pane()
    this.washing()
    scene.add(this.water,this.foam,this.bubbles,this.dough,this.dust,this.stream,this.gourd,this.knife,this.basket,...this.nests)
    const c=pitches.gate
    // A flame cannot walk up the street, so there is one waiting at each place.
    this.fires=Object.entries(pitches).map(([id,at])=>({id,x:at.x+pot[0],d:at.d+pot[1]-.06,y:.2,size:.34,lit:false}))
    art.fires.push(...this.fires)
    this.vapour={x:c.x+pot[0],d:c.d+pot[1],y:-20,size:.17,life:1.15,opacity:.26}
    art.steam.push(this.vapour)
    this.crown=new T.Object3D()
    this.bowls=new Map()
  }
  // The map it stands on lies under snow. This town has dry loam and turf, and
  // a second kind of ground with neither rain nor winter in it.
  earth(art,tex){
    const {floor}=this
    if(!floor || !tex.ground_turf?.userData.relief) return
    floor.material.dispose()
    floor.material=groundMaterial({index:2,quality:art.quality,textures:tex,spacing,wetness:art.wetness,ripple:art.ripple,
      evening:art.evening,screenReflections:art.screenReflections,cover:art.year.cover})
    // Green right up to the wall, and hardly a blade where the town walks.
    const {onBeforeCompile:compile,customProgramCacheKey:key}=floor.material
    floor.material.onBeforeCompile=(shader,renderer)=>{
      compile.call(floor.material,shader,renderer)
      shader.fragmentShader=shader.fragmentShader.replace('float raw0=',`
        float country=max(1.-smoothstep(-19.,-14.,metres.y),smoothstep(57.,64.,metres.y));
        turf=clamp(turf*(.5+.6*country)+.34*country*verge,0.,1.2);
        float raw0=`)
    }
    floor.material.customProgramCacheKey=()=>key()+'town'
  }
  // A second sheet of the same earth, laid up the hill.
  slope(){
    const {floor}=this
    if(!floor) return
    const w=92,l=62,g=new T.PlaneGeometry(w,l,72,64).rotateX(-PI/2),cd=67+l/2
    const {position,uv}=g.attributes
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),d=cd-position.getZ(i)
      position.setY(i,rise(x,d)-.02)
      uv.setXY(i,(x/1200+.5)*285,((d-35)/1200+.5)*285)
    }
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,floor.material)
    mesh.position.set(0,0,-cd)
    mesh.receiveShadow=true
    this.scene.add(mesh)
  }
  // Lamplight on paper, and the shadow of an arm that goes down and up.
  pane(){
    const canvas=document.createElement('canvas')
    canvas.width=256
    canvas.height=192
    const c=canvas.getContext('2d'),glow=c.createRadialGradient(150,120,8,128,96,170)
    glow.addColorStop(0,'#ffe2a4')
    glow.addColorStop(1,'#b88a4e')
    c.fillStyle=glow
    c.fillRect(0,0,256,192)
    c.fillStyle='#3b2d24'
    for(let i=0;i<=4;i++) c.fillRect(i*63-2,0,6,192)
    for(const y of [0,94,187]) c.fillRect(0,y-2,256,6)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    const {window:w}=town
    this.paper=new T.Mesh(new T.PlaneGeometry(1.42,1.04),new T.MeshLambertMaterial({map,emissive:0xffc67a,emissiveMap:map,emissiveIntensity:.55}))
    this.paper.position.set(4.9,1.6,-w.d)
    this.paper.rotation.y=-PI/2
    const shade=new T.MeshBasicMaterial({color:0x2b1a10,transparent:true,opacity:.78,depthWrite:false})
    const flat=(w,h,x,y,parent)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h).translate(x,y,0),shade);parent.add(m);return m}
    this.arm=new T.Group()
    this.arm.position.set(4.885,1.42,-w.d-.12)
    this.arm.rotation.y=-PI/2
    // Post, base, and the lever he hears it with.
    flat(.5,.05,0,-.2,this.arm)
    flat(.035,.24,.13,-.08,this.arm)
    flat(.035,.17,-.15,-.12,this.arm)
    this.lever=new T.Group()
    this.lever.position.set(.13,.03,.002)
    flat(.42,.04,-.14,0,this.lever)
    flat(.05,.09,-.3,-.02,this.lever)
    this.arm.add(this.lever)
    this.scene.add(this.paper,this.arm)
  }
  // Sheets and army shirts on four lines, and wind enough to look round them.
  washing(){
    const {lines}=town,rope=new T.MeshLambertMaterial({color:0x8d7c5e})
    this.linen=new T.Group()
    for(const d of lines) for(const [a,b] of [[15.6,20.3],[20.3,25]]){
      const curve=new T.QuadraticBezierCurve3(new T.Vector3(a,2.02,-d),new T.Vector3((a+b)/2,1.93,-d),new T.Vector3(b,2.02,-d))
      this.linen.add(new T.Mesh(new T.TubeGeometry(curve,14,.008,5),rope))
    }
    const rng=random(63)
    this.hung=sheets.map((s,i)=>{
      const wide=s.b-s.a,g=new T.PlaneGeometry(wide,1.5,Math.ceil(wide*6),7)
      const m=new T.Mesh(g,new T.MeshLambertMaterial({color:[0xe9e5d8,0xdfdccf,0xece6d2,0xd9dad2][i%4],side:T.DoubleSide}))
      m.position.set((s.a+s.b)/2,1.2,-s.d)
      m.castShadow=m.receiveShadow=true
      m.userData={wide,rest:Float32Array.from(g.attributes.position.array),phase:rng()*7}
      this.linen.add(m)
      return m
    })
    // The one that came down, with a policeman in it.
    const g=new T.SphereGeometry(1,40,22,0,PI*2,0,PI*.56),{position}=g.attributes
    for(let i=0;i<position.count;i++){
      const y=position.getY(i),a=Math.atan2(position.getZ(i),position.getX(i)),fold=(1-max(0,y))*(.11*sin(a*7)+.07*sin(a*13+1))
      position.setXYZ(i,position.getX(i)*(1+fold)*(1+.35*(1-max(0,y))**3),y,position.getZ(i)*(1+fold)*(1+.35*(1-max(0,y))**3))
    }
    g.computeVertexNormals()
    this.heap=new T.Mesh(g,new T.MeshLambertMaterial({color:0xe9e5d8,side:T.DoubleSide}))
    this.heap.castShadow=true
    this.scene.add(this.linen,this.heap)
  }
  blow(game,p){
    const near=p.d>30 && p.d<70,fallen=facts(game).fallen
    this.linen.visible=p.d>24
    this.heap.visible=fallen!==undefined
    if(this.heap.visible){
      const who=game.ops.who('mess2')
      this.heap.position.set(who.x,.02,-who.d)
      this.heap.scale.set(.46,1.02+.012*sin(game.clock*9),.46)
    }
    if(!near) return
    for(const [i,m] of this.hung.entries()){
      m.visible=fallen!==i
      const {rest,phase,wide}=m.userData,{position}=m.geometry.attributes,t=game.clock*1.3+phase
      for(let k=0;k<position.count;k++){
        const x=rest[k*3],y=rest[k*3+1],free=(.75-y)/1.5,edge=2*x/wide
        position.setXYZ(k,x,y-.055*(1-edge*edge),(.03+.17*free*free)*sin(x*2.6+t)+.1*free*sin(t*.53)+.018*sin(x*11+phase))
      }
      position.needsUpdate=true
      m.geometry.computeVertexNormals()
    }
  }
  // One dry June day. The map it stands on belongs to a wet October.
  weather(){
    const {art,scene}=this,early=art.dawn.value,noon=art.evening.value?0:1-early
    climate.rain=0
    scene.fog.density=.021*(1+.35*early-.46*noon)
    art.sun.intensity*=1+.34*noon
  }
  update(game,p,dt=1/60){
    super.update(game)
    this.weather()
    holds.stallTray.list=-(game.ops?.tilt??0)*.6
    this.blow(game,p)
    const {ops}=game,f=facts(game),k=f.k,open=!!f.set,t=game.clock
    const c=f.pitch && pitches[f.pitch],kitchen=ops?.kitchen
    const spot=(name,y=0)=>{const [u,v,h]=stations[name];return [c.x+u,h+y,-(c.d+v)]}
    const show=(m,on)=>{m.visible=!!on;return on}
    // The fire goes with the stall, and burns low when the pot has been over it.
    for(const fire of this.fires) fire.lit=!!f.lit && open && fire.id===f.pitch,fire.size=k?.pot?.weak>0?.14:.34
    Object.assign(this.vapour,c && f.lit && open?{x:c.x+stations.pot[0],d:c.d+stations.pot[1],y:1.02}:{y:-20})
    if(show(this.water,open && f.filled)) this.water.position.set(...spot('pot',-.29)),this.water.scale.setScalar(.226)
    const pot=k?.pot,foam=open && pot?clamp(pot.foam,0,1.25):0
    if(show(this.foam,foam>.06)){
      const rise=foam*foam*.15+.012
      this.foam.position.set(...spot('pot',-.292))
      this.foam.scale.set(.228+.05*max(0,foam-.9),rise,.228+.05*max(0,foam-.9))
      this.foam.rotation.y=t*.3
    }
    // Rolling bubbles while it is only water.
    let n=0
    if(open && f.lit && f.filled) for(let i=0;i<46;i++){
      const life=(t*(.8+.4*(i%5)/5)+i*.37)%1,a=i*2.4,r=.19*Math.sqrt((i*.61)%1),s=(.006+.011*((i*.37)%1))*sin(life*PI)*(foam>.3?.4:1)
      this.crown.position.set(c.x+stations.pot[0]+r*cos(a),.632+.006*life,-(c.d+stations.pot[1])+r*sin(a))
      this.crown.scale.setScalar(s)
      this.crown.updateMatrix()
      this.bubbles.setMatrixAt(n++,this.crown.matrix)
    }
    this.bubbles.count=n
    this.bubbles.instanceMatrix.needsUpdate=true
    // Dough: a fat roll that gets long, then a row of cuts, then nests.
    const pull=k?.roll?1:clamp(kitchen?.stretching??0,0,1)
    show(this.dust,open && f.lit)
    const kneads=open && f.lit && k && (k.cut<(kitchen?.ahead??3) || k.roll)
    if(c) this.dust.position.set(...spot('board',-.026)),this.dust.scale.set(.235,1,.3)
    if(show(this.dough,kneads)){
      const long=.09+.17*pull-(k.roll?k.cuts*.055:0),fat=1.25-.62*pull
      this.dough.position.set(...spot('board',.0))
      this.dough.position.x+=k.roll?-.03*k.cuts:0
      this.dough.scale.set(max(.06,long)/.55,fat*.8,fat)
      this.dough.rotation.y=.12*sin(t*9)*(kitchen?.stretching?1:0)
    }
    const since=ops?t-(kitchen?.knife??-9):9
    if(show(this.knife,open && k?.roll && f.lit)){
      const chop=since<.24?sin(since/.24*PI):1
      this.knife.position.set(...spot('board',.05+.07*chop))
      this.knife.position.x+=.09-.05*(k.cuts??0)
      this.knife.rotation.set(.15*chop,0,0)
    }
    this.nests.forEach((m,i)=>{
      if(!show(m,open && k && i<k.cut)) return
      m.position.set(...spot('board',-.01))
      m.position.x+=-.17+(i%3)*.12
      m.position.z+=.2-(floor(i/3)*.13)
    })
    if(show(this.basket,open && k?.lifted)){
      this.basket.position.set(...spot('pot',.1))
      this.basket.position.x-=.34
      this.basket.position.z+=.04
      this.lifted.forEach((m,i)=>{m.visible=i<k.lifted.n})
    }
    if(show(this.stream,open && kitchen?.pouring>0)){
      const [x,y,z]=spot('broth',.1)
      this.stream.position.set(x-.32,y-.02,z+.02)
      this.stream.scale.y=.2
    }
    // A gourd of cold water goes over the pot and tips.
    const pour=ops?t-(kitchen?.poured??-9):9
    if(show(this.gourd,open && pour<.7)){
      const s=pour/.7,[x,y,z]=spot('pot',.16)
      this.gourd.position.set(x+.42*(1-min(1,s*2.4)),y+.1*sin(s*PI),z+.3*(1-min(1,s*2.4)))
      this.gourd.rotation.z=1.5*clamp((s-.35)*3,0,1)
    }
    // The key goes down, and the lamp behind it trembles with every stroke.
    const down=ops?.wire?.down?1:0
    this.lift=(this.lift??0)+(down-(this.lift??0))*(1-Math.exp(-dt*42))
    this.lever.rotation.z=.17*this.lift-.03
    this.paper.material.emissiveIntensity=.5+.42*this.lift*(ops?.wire?1:0)
    this.served(game,c,open)
  }
  // Bowls in front of people get emptier. Nobody carries one away.
  served(game,c,open){
    const list=open?facts(game).table??[]:[],kept=new Set()
    for(const [i,it] of list.entries()){
      if(!it) continue
      const code=it.code,key=i+code
      kept.add(key)
      let mesh=this.bowls.get(key)
      if(!mesh){
        mesh=propMesh({kind:'stallBowl',turn:code})
        mesh.rotation.order='YXZ'
        this.scene.add(mesh)
        this.bowls.set(key,mesh)
      }
      const s=seatOf(c,i)
      mesh.position.set(s.x,.868,-(s.d-.62))
      mesh.rotation.y=PI*.9
    }
    for(const [key,mesh] of this.bowls) if(!kept.has(key)){this.scene.remove(mesh);this.bowls.delete(key)}
  }
}
// Flour, thrown by hand: thick in the middle and nothing at the edge.
function floury(){
  return page(128,128,(c,w,h,rng)=>{
    c.clearRect(0,0,w,h)
    for(let i=0;i<2600;i++){
      const r=w*.48*(1-(1-rng())**1.7),a=rng()*7,s=.6+rng()*2.2
      c.fillStyle='rgba(255,250,238,'+(.5*(1-r/(w*.5))).toFixed(2)+')'
      c.fillRect(w/2+r*cos(a),h/2+r*sin(a),s,s)
    }
  })
}
// Suds, seen from above.
function froth(){
  const map=page(256,256,(c,w,h,rng)=>{
    c.fillStyle='#efe6cf'
    c.fillRect(0,0,w,h)
    for(let i=0;i<900;i++){
      const r=1.5+rng()**3*11,x=rng()*w,y=rng()*h
      c.strokeStyle=i%2?'#cdbf9c80':'#fffaea'
      c.lineWidth=1
      c.beginPath()
      c.arc(x,y,r,0,7)
      c.stroke()
    }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(3,2)
  return map
}
function nest(seed){
  const rng=random(seed*31+7),parts=[]
  const group=new T.Group(),mat=new T.MeshLambertMaterial({color:0xeee0bd})
  for(let i=0;i<12;i++){
    const a=rng()*7,r=.012+rng()*.034,points=[]
    for(let k=0;k<6;k++){
      const b=a+k*(.6+.5*rng()),q=r+.012*sin(k*2+i)
      points.push(new T.Vector3(q*cos(b)*1.25,.008+.0028*i+.004*sin(k+i),q*sin(b)))
    }
    parts.push(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),14,.0032,5),mat))
  }
  group.add(...parts)
  return group
}
