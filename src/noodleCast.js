import {bearing,distance,point} from './field.js'
import {pitches,town} from './marketTown.js'

// Who is in the street, what they were doing there before anybody sold them
// noodles, and the few moves every scene of the day needs.
export const quiet=ops=>!ops.game.queue.length
export const has=(ops,name)=>ops.game.deeds.has(name)
export const at=ops=>pitches[ops.facts.pitch]

export const wait=(ops,id,x,d,yaw='player',{seated=false,pose=null,holding=null,lift=0,eating=false}={})=>{
  const a=ops.who(id)
  if(a) Object.assign(a,{path:null,pose,holding,eating,lift,seated,still:typeof yaw==='number'?{x,d,yaw,seated}:{x,d,face:yaw,seated}})
}
export const goes=(ops,id,path,pace=2.1,more={})=>{
  const a=ops.who(id)
  if(!a || a.hidden) return
  Object.assign(a,{pose:null,eating:false,seated:false,lift:0,leaving:false})
  ops.send(a,path,pace,more)
}
export const there=(ops,id)=>!ops.who(id)?.path?.length

// ---- The stall as something to walk into -------------------------------------
const parts=[['cart',0,.84,2.2,.9,.86],['stove',1.06,.42,.6,.6,.95],['jar',1.06,-.42,.4,.4,.55],['bench',0,1.78,3.1,.78,.4]]
export function stallUp(ops){
  const {field}=ops,{pitch,set}=ops.facts
  for(const name of Object.keys(pitches)) for(const [id,u,v,w,l,h] of parts){
    const key='stall-'+name+'-'+id,on=set && name===pitch
    if(on) ops.put(key,'table',pitches[name].x+u,pitches[name].d+v,{look:'stall',w,l,h})
    else{
      const thing=field.things?.get(key)
      if(thing) thing.cleared=true,thing.blocks.forEach(b=>{b.destroyed=true})
    }
  }
  field.grid.clear()
}
// Behind the counter he stands where he stands. Everything is within reach, and
// he is far enough back to have the board and a guest’s face in one look.
export function behind(ops){
  const c=at(ops)
  ops.seat={x:c.x,d:c.d-.3,eye:1.57,fixed:true}
}
// Whose line it is.
export const speaking=ops=>ops.voice(ops.game.queue[0]?.split('|')[0])
// Whoever he is being talked to by, over the counter.
export const talker=ops=>{
  const {pitch,set}=ops.facts
  if(quiet(ops) || !set || !pitch || !ops.seat) return ops.heard=null
  const c=at(ops),a=speaking(ops),here=a=>a && a.d>c.d+.8 && distance(a,c)<3.6
  if(here(a)) ops.heard=a
  return here(ops.heard)?ops.heard:null
}
export const face=a=>({x:a.x,d:a.d,y:(a.role==='child'?1.05:a.still?.seated?.86:1.5)+(a.lift??0)})
// Nobody talks to him with his head cut off by the picture. While he keeps his
// own still it comes up to whoever is speaking, but never so far that E would
// mean something else.
export function attend(ops,dt){
  const {p,kitchen}=ops,last=ops.eyes??={still:0}
  last.still=Math.abs(p.yaw-last.yaw)+Math.abs(p.pitch-last.pitch)<.0015?last.still+dt:0
  const a=talker(ops)
  if(a && last.still>.6 && !ops.active && !ops.game.lesson && Math.cos(bearing(p,a)-p.yaw)>.85){
    const at=face(a),want=Math.atan2(at.y-p.y,distance(p,a))-.36,was=p.pitch,aim=kitchen?.aimed()
    if(was<want){
      p.pitch+=(want-was)*(1-Math.exp(-dt*2.4))
      if(kitchen?.aimed()!==aim) p.pitch=was
    }
  }
  Object.assign(last,{yaw:p.yaw,pitch:p.pitch})
}
// What to do next, without a marker hanging over the soup.
export const see=(ops,place,title,hint='')=>{
  ops.aim(null,'',title,hint)
  const a=talker(ops)
  ops.regard=a?face(a):place
}
// Up on the bench in front of the stall, and down again: k from 0 to 1.
export function mount(ops,a,k,from){
  const c=at(ops),foot=from??point(c.x,c.d+2.72),x=foot.x+(c.x-foot.x)*k,d=foot.d+(c.d+1.64-foot.d)*k
  Object.assign(a,{x,d,lift:.4*Math.sin(Math.min(1,k*1.25)*Math.PI/2),yaw:Math.PI,path:null,walk:0,perched:k>.02,seated:false})
  a.still={x,d,yaw:Math.PI}
}
// Round the end of the bench where nobody queues.
export const round=c=>[[c.x-2.15,c.d+2.5]]
// By the end of the bench, where the cook has him and the guests in one look.
export const helperAt=ops=>point(at(ops).x-1.95,at(ops).d+1.95)

// ---- The street -----------------------------------------------------------------
// [x, d, yaw, seconds, how]. Nobody is anywhere without a reason.
const rounds={
  keeper:[[2.7,-11.5,-1.7,60,{seated:true}]],
  washer:[[-7.5,21.4,Math.PI,34,{pose:'wash',seated:true}],[-6.2,24.7,.2,12,{pose:'hold',holding:'jacket'}]],
  aunt:[[-6.1,22.5,Math.PI,46,{pose:'wash',seated:true}],[-6.2,19.6,-1.6,9,{pose:'hold',holding:'jar'}]],
  wang:[[-9.8,-10.2,Math.PI,22,{pose:'tend'}],[-7,-8.3,.2,26,{pose:'tend'}]],
  pyo:[[3.7,38,1.2,24,{pose:'drag'}],[3.6,42.4,1.6,22,{pose:'drag'}],[2.6,40.2,-1.5,6]],
  cop:[[3.4,36.8,-1.6,16],[-2.1,24.4,Math.PI,9],[1.7,9.6,Math.PI,11],[-1.6,-6.6,1.4,10],[1.8,18.2,.2,8]],
  bong:[[4.02,.9,-1.57,99,{pose:'peel',seated:true,lift:.12}]],
  okbun:[[4.1,13.2,-1.57,40,{pose:'stir'}],[4.05,15.1,1.57,16,{pose:'hold',holding:'handbill'}]],
  shopman:[[-3.7,32.2,1.57,44,{seated:true,pose:'hold',holding:'packet'}],[-3.7,35.8,1.2,18,{pose:'tend'}]],
  porter:[[-6.2,18.2,-1.9,9,{pose:'hold',holding:'jar'}],[-1.6,8,Math.PI,2],[-3.7,-7.8,-1.6,12],[-1.2,6,0,2]],
  piper:[[-3.75,2.9,1.57,99,{seated:true}]],
  jeom:[[-2.2,20.4,2.2,12,{seated:true}],[1.6,16.2,Math.PI,3],[-1.9,11.4,.3,14,{seated:true}]],
  bau:[[-2.9,20.9,1.8,14,{seated:true}],[2.4,16.9,-2,3],[-2.6,12,.8,14,{seated:true}]]
}
// Whoever is eating, talking or being chased has better things to do.
export function streetLife(ops,dt){
  const {facts}=ops,legs=facts.rounds??={},serve=facts.serve
  for(const [id,list] of Object.entries(rounds)){
    const a=ops.who(id)
    if(!a || a.hidden || a.leaving || a.fright || facts.engaged?.[id]) continue
    if(serve?.some(g=>g.id===id && !['home','gone'].includes(g.s))) continue
    const leg=legs[id]??=[0,0],[x,d,yaw,seconds,how]=list[leg[0]]
    if(a.path?.length) continue
    if(distance(a,point(x,d))>.5){
      if(a.still) Object.assign(a,{still:null,pose:null,seated:false,holding:how?.holding??null,lift:0})
      ops.send(a,[[x,d]],a.role==='child'?2.6:a.elder?1.2:1.7)
      continue
    }
    if(a.still?.yaw!==yaw) wait(ops,id,x,d,yaw,how)
    leg[1]+=dt
    if(leg[1]>seconds && list.length>1) legs[id]=[(leg[0]+1)%list.length,0]
  }
}
export const engage=(ops,id,on=true)=>{(ops.facts.engaged??={})[id]=on?1:0}

export function populate(ops){
  const person=(id,role,x,d,props)=>ops.cast(id,role,x,d,{side:0,guided:true,fixed:true,watch:false,...props})
  const first=(id,role,props)=>{
    const [x,d,yaw]=rounds[id][0]
    return person(id,role,x,d,{yaw,...props})
  }
  person('lee','lee',-1,-37.6,{name:'Dong-wook',activity:'vendor',vital:true})
  person('mentor','mentor',1.9,-36.2,{name:'Seong-ho',activity:'vendor',vital:true})
  first('keeper','man',{seed:214,elder:true})
  first('washer','woman',{seed:66})
  first('aunt','woman',{seed:71})
  first('wang','man',{seed:83,activity:'porter'})
  first('pyo','man',{seed:52})
  first('cop','official',{seed:4})
  first('bong','woman',{seed:88,activity:'halmoni',elder:true})
  first('okbun','woman',{seed:27,name:'Ok-bun'})
  first('shopman','man',{seed:35})
  first('porter','man',{seed:19,activity:'porter'})
  first('piper','man',{seed:132,elder:true})
  first('jeom','child',{seed:23})
  first('bau','child',{seed:12,small:true})
  const {table,desk}=town
  person('sarge','official',table.x+1.6,table.d+1,{seed:9,name:'Sergeant',still:{x:table.x+1.6,d:table.d+1,yaw:Math.PI,seated:true}})
  for(const [i,x] of [-1.5,-.4,.7].entries()) person('mess'+i,'official',table.x+x,table.d+1,{seed:14+i*5,still:{x:table.x+x,d:table.d+1,yaw:Math.PI,seated:true}})
  person('tele','official',desk.x+.25,desk.d,{seed:31,still:{x:desk.x+.25,d:desk.d,yaw:-Math.PI/2}})
  person('taesik','clerk',9.05,36.4,{seed:121,name:'Tae-sik',vital:true,pose:'note',still:{x:9.05,d:36.4,yaw:1.3}})
  if(!ops.cart) ops.hitch({x:-9.2,d:-6.2,yaw:Math.PI/2})
}
