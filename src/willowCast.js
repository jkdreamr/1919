import {bearing,distance,point} from './field.js'
import {places} from './settlement.js'
import {posted} from './riflemen.js'

// Who is in Willow Hollow, and what all its scenes share.
const line=who=>(ko,en)=>who+'|'+ko+'|'+en
export const say={
  J:line('Jun-seo'),S:line('Seong-ho'),N:line('Nam-il'),K:line('Deok-jae'),M:line('Man-su'),O:line('Ok-bun'),T:line('Tae-sik'),
  R:line('Bok-rye'),B:line('Gap-su'),W:line('Gap-su’s mother'),Y:line('Old Mrs Yun'),
  A:line('Schoolmaster'),P:line('Bong-gu'),Q:line('Geum-sun'),U:line('Bun-i'),
  C:line('Child'),H:line('Mother'),V:line('Survivor'),G:line('Grandmother'),
  X:line('Soldier'),Z:line('Sergeant'),I:line('Commander')
}
export const voices={
  'Seong-ho':'mentor','Nam-il':'namil','Deok-jae':'deokjae','Man-su':'mansu','Ok-bun':'okbun','Tae-sik':'taesik',
  'Bok-rye':'bokrye','Gap-su':'makdong','Gap-su’s mother':'makmother','Old Mrs Yun':'granny',
  Schoolmaster:'teacher','Bong-gu':'bonggu','Geum-sun':'geumsun','Bun-i':'buni',
  Child:'child','Mi-na':'child',Mother:'bereaved',Survivor:'miller',Grandmother:'gran',Commander:'officer',
  Sergeant:ops=>ops.who('sergeant')??nearest(ops),Soldier:nearest
}
function nearest(ops){
  return ops.people.filter(a=>a.side===-1 && a.hp && !a.hidden && !a.fled && a.key!=='taesik')
    .sort((a,b)=>distance(a,ops.p)-distance(b,ops.p))[0]
}
export const went=ops=>ops.game.raid??{manSu:'home',deokJae:'home',namIl:'fighting'}
export const has=(ops,name)=>ops.who(name)?.hp>0 && !ops.who(name).hidden
export const deed=(ops,id)=>ops.game.deeds?.has(id)
// Lines of somebody who may not have lived this long.
export const only=(ops,name,...lines)=>ops.who(name)?.hp>0?lines:[]

// Everybody from the village, in the order they are written into the book.
export const names={
  bonggu:['이봉구','Lee Bong-gu'],geumsun:['최금순','Choi Geum-sun'],buni:['강분이','Kang Bun-i'],teacher:['서승재','Seo Seung-jae'],
  makdong:['윤갑수','Yun Gap-su'],makmother:['이순임','Lee Sun-im'],granny:['조말순','Jo Mal-sun'],bokrye:['김복례','Kim Bok-rye'],
  miller:['장도식','Jang Do-sik'],millgirl:['장연이','Jang Yeon-i'],okbun:['임옥분','Im Ok-bun'],bereaved:['순아 어머니','Sun-a’s mother']
}

const people=[
  // The one who hid the rice, and the boy she sat on it.
  ['bokrye','woman',-8.7,17.5,{lift:-1.7,speed:2.7,seed:88}],
  ['makdong','child',-8.1,17.2,{lift:-1.7,speed:3,seed:131}],
  ['granny','woman',10.5,27.7,{elder:true,speed:1.7,seed:219,still:{x:10.5,d:27.7,yaw:-Math.PI/2,seated:true}}],
  ['makmother','woman',9.1,28.8,{speed:2.8,seed:140,still:{x:9.1,d:28.8,face:point(10.5,27.7)}}],
  ['child','child',-12.7,52.8,{speed:3,seed:47,still:{x:-12.7,d:52.8,yaw:1.9,seated:true}}],
  ['bonggu','child',13.3,75.3,{speed:2.9,seed:60}],
  ['geumsun','child',14.3,76,{speed:3,seed:89}],
  ['buni','child',12.4,76.6,{speed:2.6,seed:32}],
  ['teacher','man',14.7,79.6,{speed:2.6,seed:52}],
  ['bereaved','woman',places.mother.x,places.mother.d,{speed:2.5,seed:97}],
  ['suna','child',places.mother.x-.7,places.mother.d-.3,{small:true,seed:21}],
  ['miller','man',places.dugout.x-.4,places.dugout.d,{lift:-1.8,holding:'lantern',speed:2.4,elder:true,seed:71}],
  ['millgirl','child',places.dugout.x+.5,places.dugout.d+.2,{lift:-1.8,speed:2.8,seed:18}]
]
export function cast(ops){
  const {namIl,manSu,deokJae}=went(ops)
  const kin=(name,role,x,d,props)=>ops.cast(name,role,x,d,{watch:false,...props})
  kin('mentor','mentor',-1.5,-29,{side:1,vital:true})
  if(namIl!=='lost') kin('namil','ally',1.6,-29.8,{side:1,vital:true,seed:46})
  if(deokJae==='home') kin('deokjae','ally',-.2,-31,{side:1,vital:true,seed:53})
  // His cart and what is left of his luck are already at the water.
  if(manSu==='home') kin('mansu','man',2.4,135.6,{still:{x:2.4,d:135.6,yaw:Math.PI,seated:true},seed:64})
  if(ops.game.valley?.savedFighter) kin('scout','ally',10.4,136,{side:1,vital:true,bandaged:true,still:{x:10.4,d:136,yaw:Math.PI}})
  posted(ops,[[-12.6,134.4],[15.6,134.4],[1.2,134.2]])
  for(const [name,role,x,d,props] of people) kin(name,role,x,d,{fixed:true,...props})
  kin('okbun','woman',17.6,70.4,{activity:'daughter',speed:3.2,fixed:true,still:{x:17.6,d:70.4,yaw:-1.6}})
  kin('taesik','official',1.4,83,{side:-1,calm:true,staged:true,seed:38,hidden:true,vital:true})
  // People from the other villages crossed days ago. Some of them owe it to him.
  if(deed(ops,'grandmotherSafe')) kin('gran','woman',-4.6,189.6,{elder:true,seed:191,still:{x:-4.6,d:189.6,face:places.fire,seated:true}})
  if(deed(ops,'dolSafe')) kin('dol','child',-3.7,190.6,{seed:44,still:{x:-3.7,d:190.6,face:places.fire,seated:true}})
}

// Put somebody at rest. When a scene is being restored they are simply there.
export function rest(ops,name,x,d,props={}){
  const a=ops.who(name)
  if(!a?.hp) return
  Object.assign(a,{still:{x,d,...props},path:null,guardPoint:null,dest:null,waypoint:null,headway:null})
  if(ops.clock<.3) Object.assign(a,{x,d,yaw:props.yaw??bearing(a,(typeof props.face==='string'?ops.who(props.face):props.face)??ops.p),lift:0})
}
// Set light to a place. It is still burning when he comes back to a save.
export const light=(ops,...stages)=>{
  const burns=ops.facts.burns??={}
  for(const stage of stages) burns[stage]=1
}
// The same, with something to do there. at: where, pose and holding: his hands.
export function settleAs(ops,name,{at:[x,d],pose=null,holding=null,...props}){
  const a=ops.who(name)
  if(!a?.hp) return
  rest(ops,name,x,d,props)
  Object.assign(a,{pose,holding})
}
export const walk=(ops,name,path,pace,props)=>ops.who(name)?.hp && ops.send(ops.who(name),path,pace,{staged:ops.who(name).side<0,...props})

// Whoever he carries goes round behind him first. After that they are out of
// sight, and their weight is not.
export function carry(ops,name){
  const a=ops.who(name),{game}=ops
  ops.leave(name)
  Object.assign(a,{still:null,path:null,seated:false})
  ops.facts.back=name
  if(ops.clock<.3) a.hidden=true
  ops.facts.hands=game.kind||'long'
  game.kind=''
}
export function shoulder(ops,dt){
  const a=ops.who(ops.facts.back),{p}=ops
  if(!a) return
  if(!a.hidden){
    const off=Math.atan2(Math.sin(bearing(p,a)-p.yaw),Math.cos(bearing(p,a)-p.yaw))
    // Take the shorter way round.
    const turn=p.yaw+off+(off<0?-1:1)*Math.min(1.1,Math.PI-Math.abs(off))
    const goal=point(p.x+.62*Math.sin(turn),p.d+.62*Math.cos(turn)),gap=distance(a,goal)
    const step=Math.min(gap,3.4*dt)
    if(gap>.01) Object.assign(a,{x:a.x+(goal.x-a.x)/gap*step,d:a.d+(goal.d-a.d)/gap*step})
    a.yaw=bearing(a,p)
    a.walk=.5
    if(Math.abs(off)>1.75 && gap<1.4) a.hidden=true
    return
  }
  Object.assign(a,{x:p.x,d:p.d,walk:0})
}
export function unload(ops,x,d){
  const {facts,p,game}=ops,a=ops.who(facts.back)
  if(!a) return
  // She slides down behind him and finds her own place from there.
  Object.assign(a,{hidden:false,x:p.x-.55*Math.sin(p.yaw),d:p.d-.55*Math.cos(p.yaw),yaw:p.yaw,seated:false})
  if(!ops.field.open(a.x,a.d,.3)) Object.assign(a,ops.field.nearest(a.x,a.d))
  if(x!==undefined) a.still={x,d,face:'player',seated:true}
  facts.back=null
  game.stowed=null
}
export const idle=ops=>!ops.game.queue.length
// The last line may still be sounding.
export const closing=ops=>ops.game.queue.length<2
export const within=(ops,at,r)=>distance(ops.p,at)<r
// Where something is, as he would say it: ahead, behind him, to the left.
export function whereabouts(p,at){
  const turn=Math.atan2(Math.sin(bearing(p,at)-p.yaw),Math.cos(bearing(p,at)-p.yaw))
  const side=turn<0?'left':'right',far=Math.abs(turn)
  return far<.4?'straight ahead':far<1.2?'ahead, to the '+side:far<2?'to the '+side:far<2.75?'behind, to the '+side:'behind you'
}
