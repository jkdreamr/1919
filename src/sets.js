import {bowl,column,grains,shoes} from './setArt.js'
import {home} from './ashesArt.js'

// Where the small things of each scene are, by map. See SetArt.
const between=(game,...events)=>events.includes(game.step?.event)
const facts=game=>game.ops?.facts??{}

// 朝鮮人, laid the way a compositor lays it: each letter reversed, one below
// the other. Strokes are [x,y,x,y] in a square with y running down.
const letters=[
  [[.05,.12,.45,.12],[.25,0,.25,.25],[.1,.25,.4,.25],[.4,.25,.4,.6],[.1,.6,.4,.6],[.1,.25,.1,.6],[.1,.42,.4,.42],[.02,.78,.48,.78],[.25,.6,.25,1],
    [.6,.05,.6,.7],[.6,.7,.52,1],[.6,.05,.92,.05],[.92,.05,.92,1],[.6,.33,.92,.33],[.6,.62,.92,.62]],
  [[.2,0,.08,.15],[.2,.06,.36,.06],[.08,.2,.42,.2],[.42,.2,.42,.58],[.08,.58,.42,.58],[.08,.2,.08,.58],[.25,.2,.25,.58],[.08,.39,.42,.39],
    [.06,.72,.02,.9],[.18,.74,.2,.88],[.3,.74,.33,.88],[.42,.72,.47,.9],[.6,.02,.66,.14],[.88,.02,.8,.14],[.54,.2,.96,.2],[.58,.42,.92,.42],[.5,.66,1,.66],[.75,.2,.75,1]]
]
const person=[[.48,.06,.08,.95],[.46,.38,.93,.95]]
// Seen from the corridor, the top of the page is away from the bars.
const type=(strokes,row)=>grains(strokes.map(([x,y,u,v])=>[-.17+row*.118+y*.1,.05-x*.1,-.17+row*.118+v*.1,.05-u*.1]),row+5)
const board=[[0,.012,0,.4,.024,.17,0x6b4d33],[-.192,.03,0,.016,.03,.17,0x4a3322],[0,.03,.083,.4,.03,.012,0x4a3322]]
const typeset={x:-2.84,d:4.35,y:.12}

const scratches=Array.from({length:41},(_,i)=>{
  const group=Math.floor(i/5),row=Math.floor(group/3),fifth=i%5===4 && i<40
  return [(group%3)*.17+(fifth?.037:(i%5)*.022)-.2,-row*.13+(i%3)*.004,.002,fifth?.115:.0055,fifth?.0055:.085,.004,0xcbc4b4,0,0,fifth?.32:.05*((i*7)%5-2)/2]
})
// The interpreter's desk. Everything on it is in one beautiful hand, except
// for the lines the prisoner fills in.
const desk={y:.795}
const paper=(c,w,h,tone)=>{
  c.fillStyle=tone
  c.fillRect(0,0,w,h)
}
const label=text=>({w:.17,l:.24,draw(c,w,h){
  paper(c,w,h,'#c9b48a')
  c.strokeStyle='#6d5636'
  c.lineWidth=3
  c.strokeRect(10,10,w-20,h-20)
  column(c,text,w/2,h*.24,h*.21)
}})
const form={w:.36,l:.26,draw(c,w,h,level){
  paper(c,w,h,'#e9dfc6')
  c.strokeStyle='#7a2f27'
  c.lineWidth=1.6
  for(let i=0;i<=5;i++){
    c.beginPath()
    c.moveTo(w*(.08+i*.168),h*.08)
    c.lineTo(w*(.08+i*.168),h*.94)
    c.stroke()
  }
  c.strokeRect(w*.08,h*.08,w*.84,h*.86)
  column(c,'陳述',w*.836,h*.24,h*.16,'#7a2f27')
  column(c,'韓俊瑞'.slice(0,Math.min(3,level)),w*.668,h*.24,h*.19,'#171412',1)
  if(level>3) column(c,'韓洪植',w*.5,h*.24,h*.19,'#171412',1)
}}
const prison=[
  {id:'packets',look:'matte',parts:[0,1,2].map(i=>[.03*(i%2),.012+.026*i,.012*(i%3),.2,.024,.27,[0xb39b6c,0xbfa779,0xc9b48a][i],.05*(i-1)]),at:game=>between(game,'bucket','interpret','register')?{...desk,x:-3.62,d:42.3}:null},
  {id:'label',page:label('朴敏在'),at:game=>between(game,'bucket','interpret','register')?{x:-3.6,d:42.31,y:.878,yaw:Math.PI-.1}:null,far:14},
  {id:'form',page:form,level:game=>(facts(game).written??0)+(facts(game).dead?1:0),at:game=>between(game,'interpret')?{...desk,x:-4.1,d:41.84,y:.803}:null,far:12},
  {id:'ink',look:'glaze',parts:[[0,.012,0,.09,.024,.13,0x26231f],[0,.026,-.02,.06,.004,.07,0x090909]],at:game=>between(game,'interpret')?{...desk,x:-4.46,d:41.86}:null,far:12},
  {id:'chalk',parts:[[0,.007,0,.0125,.0125,.034,0xf4f1e6,.5,0,.4]],at:game=>between(game,'interpret') && !facts(game).chalk?{...desk,x:facts(game).slid?-3.72:-3.3,d:facts(game).slid?41.8:42.1}:null,far:12},
  {id:'marks',parts:scratches,at:()=>({x:-3.22,y:1.42,d:-2.318,flat:true}),shadow:false},
  {id:'nail',parts:[[0,0,.03,.013,.013,.1,0x7d6f60],[0,0,.08,.034,.034,.01,0x9b8d7c]],at:game=>between(game,'night') && !facts(game).nail?{x:-3.25,y:1.2,d:-2.33+.012*(facts(game).turned??0)}:null,shadow:false},
  {id:'crate',look:'wood',parts:[[0,.06,0,.44,.12,.22,0x54402c]],at:game=>game.stage>0?{...typeset,y:0}:null},
  {id:'type',look:'wood',parts:board,at:game=>game.stage>0?typeset:null},
  {id:'line',parts:()=>letters.flatMap(type),at:game=>game.stage>0?typeset:null,shadow:false,far:9},
  {id:'stroke1',parts:()=>type([person[0]],2),at:game=>facts(game).strokes>0||game.stage>1?typeset:null,shadow:false,far:9},
  {id:'stroke2',parts:()=>type([person[1]],2),at:game=>facts(game).strokes>1||game.stage>1?typeset:null,shadow:false,far:9},
  // Two brothers, two bowls, two pairs of shoes set straight.
  {id:'shoes1',parts:shoes(1),at:game=>game.stage>0?{x:-3.06,d:9.45,yaw:1.57}:null},
  {id:'shoes2',parts:shoes(.86,0xa88b56),at:game=>game.stage>0?{x:-3.06,d:9.8,yaw:1.57}:null},
  {id:'empty1',look:'glaze',parts:bowl(0x8f8672,true),at:game=>game.stage>0?{x:-2.95,d:10.3}:null},
  {id:'empty2',look:'glaze',parts:bowl(0x857a64,true),at:game=>game.stage>0?{x:-2.95,d:10.5}:null},
  // What they gave Min-jae, and what they wanted for it.
  {id:'white',look:'glaze',parts:bowl(0xd8d2c2,false,0xfaf6ea),at:game=>{
    const {white,fed}=facts(game)
    if(!between(game,'bucket') || white===1 || white===0) return null
    return fed?{x:fed==='cell1'?-2.95:2.95,d:Number(fed[4])*5-.55}:{x:-2.94,d:15.42}
  }},
  {id:'paper',parts:[[0,.006,0,.21,.012,.29,0xe9dfc6],[.014,.014,.01,.21,.004,.29,0xf2ead4,.08],[.03,.021,.02,.006,.006,.16,0x3a2a1e,.7]],
    at:game=>game.stage>0?{x:-2.93,d:14.62,yaw:1.5}:null},
  {id:'pail',look:'wood',parts:[[0,.14,0,.26,.28,.26,0x7a5636,0,0,0,14],[0,.07,0,.275,.03,.275,0x3d2b1f,0,0,0,14],[0,.23,0,.275,.03,.275,0x3d2b1f,0,0,0,14],[0,.272,0,.23,.02,.23,0xe7dcc2,0,0,0,14]],
    at:game=>between(game,'bucket') && !facts(game).pail?{x:-1.5,d:.55}:null},
  {id:'stool',look:'wood',parts:[[0,.34,0,.34,.05,.3,0x6d4a35],...[-1,1].flatMap(x=>[-1,1].map(d=>[x*.13,.16,d*.11,.045,.32,.045,0x4e3527]))],at:game=>between(game,'bucket','interpret')?{x:-1.72,d:33.5}:{x:1.72,d:18.7}},
  {id:'dirty',look:'glaze',parts:[0,1,2,3].flatMap(i=>bowl(i%2?0x8f8672:0x857a64).map(([x,y,d,...rest])=>[x+.01*(i%2),y+i*.042,d,...rest])),at:game=>between(game,'bowls') && facts(game).topic<4?{x:-1.42,d:16.62}:null},
  {id:'clean',look:'glaze',parts:[0,1,2].flatMap(i=>bowl(0xa39880,true).map(([x,y,d,...rest])=>[x,y+i*.036,d,...rest])),at:game=>between(game,'bowls') && facts(game).topic>2 || game.stage>3?{x:-1.98,d:16.95}:null}
]
export const sets={2:prison,3:home}
