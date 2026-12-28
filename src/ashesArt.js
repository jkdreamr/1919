import {bowl,column,shoes} from './setArt.js'
import {write} from './hangul.js'
import {random} from './field.js'
import {basin,board,counter,desk,doorway,grave,knot,left,notices,pouch,signs,step,table,tally} from './ashesPlaces.js'

// What the fire left, and what people have put back. See SetArt. Everything
// stands where Jun-seo saw or used it the day before market day.
const facts=game=>game.ops?.facts??{}
const has=(game,id)=>!!game.deeds?.has(id)
const before=(game,event)=>!game.past?.(event) && game.objective?.event!==event
const during=(game,event)=>game.objective?.event===event

const sheet=(c,w,h,tone='#d9c9a3')=>{
  const rng=random(w+h)
  c.fillStyle=tone
  c.fillRect(0,0,w,h)
  for(let i=0;i<500;i++){
    c.fillStyle=rng()>.5?'rgba(110,82,46,.1)':'rgba(255,248,222,.12)'
    c.fillRect(rng()*w,rng()*h,2+rng()*22,1)
  }
}
// Chalk skips over the raised grain of whatever it is on.
function chalk(c,w,h,draw,{seed=3,colour='#efe9da',wear=.3}={}){
  const rng=random(seed)
  c.strokeStyle=colour
  c.lineCap=c.lineJoin='round'
  draw(c,w,h,rng)
  c.globalCompositeOperation='destination-out'
  for(let i=0;i<w*h/40;i++){
    c.fillStyle=`rgba(0,0,0,${wear+rng()*.5})`
    c.fillRect(rng()*w,rng()*h,1+rng()*3,1+rng()*2)
  }
  c.globalCompositeOperation='source-over'
}
const sign=(id,strokes,at,extra={})=>({id,shadow:false,far:26,at,page:{w:.46,l:.46,upright:true,clear:true,draw(c,w,h,level){
  chalk(c,w,h,()=>{
    c.lineWidth=17
    for(const line of extra.level?strokes.slice(0,level):strokes){
      c.beginPath()
      for(const [x,y] of line) c.lineTo(x*w,y*h)
      c.stroke()
    }
  },{seed:id.length+strokes.length})
}},...extra})
// The ring is drawn in three pulls, each starting where the last one stopped.
const ring=[0,1,2].map(k=>Array.from({length:13},(_,i)=>{
  const a=-(k*12+i)/36*6.6-1.2
  return [.5+.33*Math.cos(a),.5+.35*Math.sin(a)]
}))
const mouth=[[[.18,.16],[.2,.84]],[[.18,.16],[.84,.14],[.82,.86],[.2,.84]]]
const standing=[[[.52,.12],[.4,.52],[.12,.88]],[[.46,.42],[.7,.66],[.9,.86]]]
const sitting=[[[.18,.12],[.2,.82],[.88,.78]]]

// The house went. Its doorway is where it always was.
const char=0x2f2825,pale=0x8d6a45
const frame=[
  [0,.11,.5,.2,.22,.2,0x6f675c],[0,.11,-.5,.2,.22,.2,0x6f675c],[0,.17,0,.17,.12,1.04,char],
  [0,1.02,.5,.13,1.78,.13,char],[0,1.0,-.5,.13,1.72,.13,char],[0,1.93,0,.14,.13,1.26,char,0,.03],
  [.07,.5,-.5,.05,.05,.05,0x151313],[.07,1.5,-.5,.05,.05,.05,0x151313]
]
const door=[
  [0,.81,0,.045,1.56,.045,pale],[0,.81,.84,.045,1.56,.045,pale],[0,.05,.42,.045,.06,.88,pale],[0,1.58,.42,.045,.06,.88,pale],[0,.62,.42,.04,.05,.84,pale],
  [0,.33,.42,.02,.52,.8,0x7a5a3c],...[0,1,2,3].map(i=>[0,1.1,.17+i*.17,.018,.92,.018,0x74573b]),...[0,1].map(i=>[0,.92+i*.33,.42,.018,.018,.8,0x74573b]),
  [-.006,1.1,.42,.008,.92,.8,0xd8c9a4],[.05,.86,.76,.035,.035,.035,0x17181a]
]
const stones=Array.from({length:17},(_,i)=>{
  const side=i%2?1:-1,t=(i*7%17)/17
  return i<9?[-.4-2.6*t,.09,side*1.55,.42,.2,.36,0x6c6459,i]:[-3,.09,-1.4+2.8*t,.4,.2,.4,0x5d564d,i]
}).concat([[-.5,.35,-1.5,.17,.72,.17,char,.2],[-2.9,.62,1.45,.17,1.26,.17,char,0,.05],[-1.7,.13,.3,2.1,.13,.15,0x241f1d,.7,.02],[-2.1,.2,-.4,1.8,.12,.14,0x1d1918,-.5,0,.09]])

// One of the surveyor's six oak stakes, still with his number on it.
const stake=(i,x=0,d=0)=>[[x,.56,d,.075,1.16,.075,0x9a7a52,.05*(i%3-1),.02*(i%2),.025*(i%3-1)],[x,1.16,d,.05,.09,.05,0x8a6a45,.8]]
const stakes=[0,1,2,3,4,5]
const loop=Array.from({length:14},(_,i)=>{
  const a=i/14*6.283
  return [.079*Math.cos(a),.004*Math.sin(a*3),.079*Math.sin(a),.017,.017,.039,i%2?0xc3a067:0xae8b54,-a]
})
const dish=(size=1)=>bowl(0xa7a08c).map(([x,y,d,w,h,l,...rest])=>[x*size,y*size,d*size,w*size,h*size,l*size,...rest])
const sock=(s,yaw)=>[[s,.03,0,.085,.055,.2,0xe9e0cb,yaw],[s+.01,.04,.1,.075,.05,.07,0xe2d8c0,yaw],[s-.004,.055,-.085,.09,.05,.075,0xeee6d3,yaw],
  ...[-2,-1,0,1,2].map(i=>[s+(i%2)*.016,.0585,i*.03,.006,.003,.014,0x9a4638,yaw+.4*(i%2)])]

export const home=[
  // The old man's doorstep.
  {id:'ruin',look:'wood',parts:stones,at:()=>({x:doorway.x-.45,d:doorway.d})},
  {id:'frame',look:'wood',parts:frame,at:()=>({x:doorway.x-.45,d:doorway.d})},
  {id:'door',look:'wood',parts:door,at:game=>{
    const {hung,raised=0}=facts(game)
    // Out of its frame it leans into his hands. The pins are at .2.
    return hung?{x:doorway.x-.45,d:doorway.d-.42,y:.225,yaw:.22}:{x:doorway.x-.33+.05*raised,d:doorway.d-.4,y:.01+.31*raised,yaw:.05,roll:-.05*(1-raised)}
  }},
  {id:'big',look:'glaze',parts:dish(1.9),at:()=>({x:doorway.x-.12,d:doorway.d+.86})},
  // Mi-ja's counter.
  {id:'soup',look:'glaze',parts:[...dish(1.05),[0,.078,0,.128,.004,.128,0xa37b45,0,0,0,14],[.02,.081,.01,.03,.004,.05,0x5d6b3a,.6]],
    at:game=>facts(game).soup===1?null:{...counter.bowl,x:3.02,y:.83}},
  // A kerosene tin nobody took home again, and Father's hat with a boot through it.
  {id:'oilcan',look:'matte',parts:[[0,.12,0,.36,.235,.24,0x5a5750],[.182,.12,0,.012,.215,.22,0x77736a],[-.182,.12,0,.012,.215,.22,0x4b4842],
    [.196,.19,.06,.03,.045,.045,0x2b2825,0,0,0,10],[-.03,.2385,.01,.15,.004,.1,0x6b3a2c],[-.03,.12,.1215,.15,.1,.004,0x6b3a2c],[.06,.2385,-.05,.12,.004,.09,0x3f342b,.5],
    [.36,.004,.04,.62,.004,.4,0x17140f,.3,0,0,18]],
    at:()=>({...left.can,yaw:.6})},
  {id:'fatherHat',look:'matte',parts:[[0,.014,0,.56,.016,.56,0xa88848,0,0,.05,22],[.01,.036,.01,.44,.03,.44,0xb8995a,0,0,.05,22],[.02,.07,.02,.31,.045,.31,0xb39352,0,.03,.07,20],[.035,.105,.03,.17,.04,.17,0xa88848,0,.06,.1,16],[.05,.075,-.12,.2,.05,.13,0x2a2119,.4,.1,.2]],
    // It always lay by the door.
    at:game=>!facts(game).hat?{...left.hat,yaw:.4}:facts(game).barefoot?{x:step.x+.72,d:step.d-.04,yaw:-.3}:null},
  {id:'ledger',far:14,level:game=>facts(game).signed??0,at:game=>before(game,'schoolyard')?{x:3.02,d:36.45,y:.842,yaw:1.5}:null,
    page:{px:384,w:.34,l:.42,draw(c,w,h,level){
      sheet(c,w,h)
      c.strokeStyle='#8d5f45'
      c.lineWidth=2
      for(let i=1;i<6;i++){
        c.beginPath()
        c.moveTo(w*i/6,h*.05)
        c.lineTo(w*i/6,h*.95)
        c.stroke()
      }
      c.strokeStyle='#241d1a'
      // Before she could write she kept accounts in circles and strokes.
      const rng=random(12)
      for(let i=0;i<9;i++){
        const x=w*(.91-.166*(i%3)),y=h*(.13+.17*Math.floor(i/3))
        c.lineWidth=4
        c.beginPath()
        if(i%4===1) c.arc(x,y,9,0,6.2)
        else for(let k=0;k<2+i%3;k++){
          c.moveTo(x-10+k*9,y-10)
          c.lineTo(x-12+k*9+rng()*3,y+11)
        }
        c.stroke()
      }
      write(c,[...'박민재'].slice(0,level).join(''),w*.36,h*.13,h*.15,{rng:random(4),down:true})
    }}},
  {id:'socks',parts:[...sock(-.055,.1),...sock(.055,-.12)],at:game=>facts(game).sewn && !facts(game).took && before(game,'schoolyard')?{x:2.98,d:35.12,y:.842,yaw:1.4}:null,far:16},

  // The notice board, and a drawing by somebody who only had his description.
  {id:'board31',look:'wood',parts:[[.05,.85,-.55,.09,1.7,.09,0x4a3a2e],[.05,.85,.55,.09,1.7,.09,0x4a3a2e],[.03,1.32,0,.04,.78,1.24,0x6a5340],[.03,1.76,0,.16,.05,1.42,0x3b2e26]],at:()=>({...notices})},
  {id:'poster',far:24,level:game=>facts(game).torn?1:0,at:()=>({x:notices.x+.006,d:notices.d,y:1.33,yaw:Math.PI/2}),page:{px:512,w:.46,l:.66,upright:true,clear:true,draw(c,w,h,level){
    c.save()
    if(level){
      // One corner stayed under its nail.
      c.beginPath()
      for(const [x,y] of [[0,0],[.55,0],[.47,.06],[.4,.05],[.31,.13],[.2,.12],[.13,.21],[0,.24]]) c.lineTo(x*w,y*h)
      c.clip()
    }
    sheet(c,w,h,'#d8c9a4')
    column(c,'韓俊瑞',w*.83,h*.17,h*.13,'#1c1613')
    column(c,'右ノ者ヲ見タル者ハ',w*.16,h*.1,h*.064,'#2a211c')
    column(c,'届ケ出ヅベシ',w*.29,h*.1,h*.064,'#2a211c')
    c.strokeStyle='#241c18'
    c.lineWidth=5
    c.lineCap='round'
    const x=w*.56,y=h*.62,arc=(u,v,a,b,from=0,to=6.3)=>{
      c.beginPath()
      c.ellipse(x+u*w,y+v*h,a*w,b*h,0,from,to)
      c.stroke()
    }
    arc(0,0,.15,.15)
    // The ears are the only thing they got right.
    arc(-.185,-.005,.055,.06,1.1,5.4)
    arc(.185,-.005,.055,.06,-2.2,2)
    arc(-.062,-.02,.026,.009)
    arc(.062,-.02,.026,.009)
    arc(0,.03,.014,.018,.2,3)
    arc(0,.085,.045,.01,.2,2.9)
    arc(0,.235,.24,.08,3.3,6.1)
    c.fillStyle='#241c18'
    c.beginPath()
    c.ellipse(x,y-.095*h,.15*w,.066*h,0,3.1,6.35)
    c.fill()
    c.restore()
  }}},

  // Her classroom wall, now somebody else's turn.
  sign('mouth',mouth,()=>({...signs[0],yaw:Math.PI})),
  sign('stand',standing,()=>({...signs[1],yaw:Math.PI})),
  sign('sit',sitting,()=>({...signs[2],yaw:Math.PI})),
  sign('ring',ring,game=>facts(game).round?{...signs[3],yaw:Math.PI}:null,{level:game=>Math.min(3,facts(game).round??0)}),
  // Sun-deok did her homework all along the fence.
  {id:'homework',far:20,at:game=>has(game,'lesson') && game.past?.('burial') || during(game,'called') && has(game,'lesson')?{x:-3.21,d:18.05,y:.52,yaw:-Math.PI/2}:null,
    page:{px:768,w:1.7,l:.34,upright:true,clear:true,draw(c,w,h){
      chalk(c,w,h,(c,w,h,rng)=>{for(let i=0;i<4;i++) write(c,'순덕',w*(.03+i*.245),h*(.1+.12*(i%2)),h*(.62-.05*i),{rng,weight:.13})},{seed:8,wear:.15})
    }}},

  // The fence. Everything nailed came down.
  {id:'stakes',look:'wood',parts:stakes.flatMap(i=>stake(i,0,i*.42)),at:()=>({x:-3.3,d:16.3})},
  {id:'numbers',far:9,shadow:false,at:()=>({x:-3.255,d:17.35,y:.86,yaw:-Math.PI/2}),page:{px:1024,w:2.2,l:.1,upright:true,clear:true,draw(c,w,h){
    // Tarred on in the surveyor's neat hand.
    for(const i of stakes) column(c,'一二三四五六'[i],w*(.0227+.191*i)+2,h*.5,h*.8,'#1d1712')
  }}},
  {id:'tie0',parts:loop,at:game=>untied(game)<3?{...knot,y:.74}:null,far:20},
  {id:'tie1',parts:loop,at:game=>untied(game)<2?{...knot,y:.765,yaw:.4}:null,far:20},
  {id:'tie2',parts:[...loop,[.09,0,.05,.05,.018,.1,0xc3a067,.7],[.12,-.05,.09,.016,.13,.016,0xae8b54,.2,.1,.2]],at:game=>untied(game)<1?{...knot,y:.793,yaw:.9}:null,far:20},

  // The step at home. Three pairs again, for the first time in a month.
  {id:'hers',parts:shoes(.98,0xa58a58),at:game=>facts(game).grave>0?{...grave,x:grave.x-.2,y:.02-.1*(facts(game).earth??0),yaw:Math.PI}:{x:step.x-.62,d:step.d-.03,yaw:0}},
  {id:'small',parts:shoes(.66,0xc2a468,.14),at:game=>facts(game).grave>1?{...grave,x:grave.x+.14,y:.02-.1*(facts(game).earth??0),yaw:Math.PI+.1}:{x:step.x-.28,d:step.d,yaw:.06}},
  {id:'his',parts:shoes(1.12,0x7d6847),at:game=>facts(game).barefoot && !game.past?.('home')?{x:step.x+.12,d:step.d-.02,yaw:Math.PI-.12}:null},
  // One bowl was put aside and covered.
  {id:'cover',parts:[[0,.03,0,.25,.012,.25,0x9b8f7c,.2],[.13,.0,.02,.012,.06,.22,0x91866f,.2,0,.3],[-.12,.0,-.02,.012,.06,.22,0x91866f,.2,0,-.3],[0,-.005,.13,.22,.06,.012,0x8b806b,.2]],
    at:game=>facts(game).cover?{x:table.x+.02,d:table.d+.06,y:.42,yaw:.7}:{x:table.x+.2,d:table.d+.02,y:.52}},
  {id:'bowl',look:'glaze',parts:bowl(0x9c9683,false,0x9a8d77),at:game=>facts(game).washed||facts(game).lifted?null:{x:table.x+.2,d:table.d+.02,y:.425}},
  {id:'washed',look:'glaze',parts:bowl(0xb3ad99,true),at:game=>facts(game).washed?{x:basin.x-.36,d:basin.d+.02,y:.02}:null},
  // Under the window, as high as she could reach sitting down.
  {id:'tally',far:12,shadow:false,level:game=>facts(game).rubbed?1:0,at:()=>({...tally,d:3.425,y:.44}),page:{px:1024,w:1.5,l:.4,upright:true,clear:true,draw(c,w,h,level){
    chalk(c,w,h,(c,w,h,rng)=>{
      write(c,'오빠',w*.012,h*.2,h*.46,{rng,weight:.1})
      c.lineWidth=8
      for(let i=0;i<31-level;i++){
        const group=Math.floor(i/5),k=i%5,x=w*(.295+group*.106)+k*19,y=h*(.18+.06*Math.sin(group*2.3))
        c.beginPath()
        if(k<4){
          c.moveTo(x+rng()*5,y+rng()*8)
          c.lineTo(x+rng()*8-3,y+h*.56+rng()*8)
        }else{
          c.moveTo(x-92,y+h*.47)
          c.lineTo(x-6,y+h*.12)
        }
        c.stroke()
      }
    },{seed:31,wear:.12})
    // A sleeve leaves a grey patch, not a clean wall.
    if(level){
      const x=w*.935,y=h*.46,smear=c.createRadialGradient(x,y,4,x,y,80)
      smear.addColorStop(0,'rgba(236,230,214,.34)')
      smear.addColorStop(1,'rgba(236,230,214,0)')
      c.fillStyle=smear
      c.fillRect(x-90,y-90,180,180)
    }
  }}},
  // She marked what he left by her hand, like any other homework.
  {id:'marked',far:10,at:game=>has(game,'sheetLeft') && !(facts(game).halves>1)?{x:desk.x+.12,d:desk.d+.12,y:.322,yaw:Math.PI+.1}:null,page:{w:.27,l:.36,draw(c,w,h){
    sheet(c,w,h,'#c2ae83')
    c.fillStyle='#2a221e'
    for(let i=0;i<5;i++) for(let k=0;k<11;k++) c.fillRect(w*(.8-.13*i),h*(.07+.074*k),w*.06,h*.052)
    c.strokeStyle='#efe9da'
    write(c,'참 잘했어요',w*.05,h*.52,h*.13,{rng:random(2),weight:.12})
    c.lineWidth=7
    c.beginPath()
    c.ellipse(w*.5,h*.3,w*.36,h*.2,.1,0,6.5)
    c.stroke()
  }}},
  {id:'half1',parts:[[0,.0063,0,.0125,.0125,.034,0xf4f1e6,.02]],at:game=>game.past?.('home') || facts(game).halves>2?null:{x:desk.x-.04,d:desk.d-.02,y:.318,yaw:1.5},far:8,shadow:false},
  {id:'half2',parts:[[0,.0063,0,.0125,.0125,.034,0xf4f1e6,.02]],at:game=>facts(game).halves===1?{x:desk.x-.0045,d:desk.d-.0185,y:.318,yaw:1.5}:null,far:8,shadow:false},

  // Behind the house.
  // It opens with every spadeful, and closes again.
  ...[1,2,3].map(n=>({id:'pit'+n,parts:[[0,.004,0,.34*n,.01,.25*n,0x2c231c,.05],...Array.from({length:4+6*n},(_,i)=>[(.1+.17*n)*Math.cos(i*2.4)+.05*Math.sin(i),.05,(.08+.125*n)*Math.sin(i*2.4),.13+.03*(i%4),.1,.12,[0x57432f,0x4b3a2a,0x624c36][i%3],i])],
    at:game=>(during(game,'burial')?facts(game).dug??0:game.past?.('burial')?3:0)===n?{...grave}:null})),
  {id:'redpouch',parts:[[0,.035,0,.12,.07,.1,0x9c2f2a,.3],[0,.08,0,.05,.03,.05,0x86261f,.3],[.05,.075,.03,.09,.008,.012,0xc9a45a,.9]],
    at:game=>facts(game).grave>2 && !(facts(game).earth>=1)?{x:grave.x-.02,d:grave.d+.18,y:.01}:null},
  {id:'board',look:'wood',parts:[[0,.44,0,.26,.88,.035,0xa07c55],[0,.89,0,.2,.06,.035,0xa07c55]],at:game=>during(game,'burial')||game.past?.('burial')?{...board,yaw:0,pitch:-.05}:null},
  // As far as he got.
  {id:'dot',far:8,shadow:false,at:game=>game.past?.('burial') || facts(game).touched?{...board,d:board.d+.024,y:.7,yaw:Math.PI,pitch:.05}:null,page:{w:.05,l:.05,upright:true,clear:true,draw(c,w,h){
    c.fillStyle='#f2eddf'
    c.beginPath()
    c.arc(w/2,h/2,w*.16,0,7)
    c.fill()
  }}}
]
const untied=game=>game.past?.('untie')?3:facts(game).loose??0
