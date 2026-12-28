import {distance,point} from './field.js'

// Somebody who can't walk, with an arm round somebody who can. facts.borne says
// who has whom. 'me' is the player, who is upright and slow as long as he does.
const beside=(by,gap,back=0)=>point(by.x-gap*Math.cos(by.yaw)-back*Math.sin(by.yaw),by.d+gap*Math.sin(by.yaw)-back*Math.cos(by.yaw))
const bearer=(ops,who)=>who==='me'?ops.p:ops.who(who)
export const bornBy=(ops,id)=>ops.facts.borne?.[id]
export const loadOf=(ops,who)=>Object.keys(ops.facts.borne??{}).find(id=>ops.facts.borne[id]===who)

export function take(ops,id,who='me'){
  const {game}=ops
  ;(ops.facts.borne??={})[id]=who
  ops.leave(id)
  grip(ops,id)
  game.emit('lift',ops.who(id))
}
function grip(ops,id){
  const {game}=ops,who=ops.facts.borne[id],a=ops.who(id),by=bearer(ops,who)
  Object.assign(a,{path:null,still:null,down:0,duck:0,carriedBy:[by]})
  if(who==='me') Object.assign(game,{hauling:a,haulSpeed:2})
  else Object.assign(by,{carrying:a,carrySide:-1})
}
export function letGo(ops,id){
  const {game,facts}=ops,who=facts.borne?.[id],a=ops.who(id)
  if(!who) return
  delete facts.borne[id]
  a.carriedBy=null
  if(who==='me') game.hauling=null
  else bearer(ops,who).carrying=null
  game.emit('lower',a)
}
// Every frame. Holds survive a checkpoint by name.
export function bear(ops,dt){
  for(const [id,who] of Object.entries(ops.facts.borne??{})){
    const a=ops.who(id),by=bearer(ops,who)
    if(!(a?.hp>0) || !(by?.hp>0) || by.hidden){letGo(ops,id);continue}
    if(!a.carriedBy) grip(ops,id)
    const {field}=ops,spot=[beside(by,.5),beside(by,.2,.5),beside(by,0,.7)].find(s=>field.open(s.x,s.d,.26))??point(by.x,by.d)
    const gap=distance(a,spot),step=Math.min(1,Math.max(3,(by.speed??2)*1.6)*dt/Math.max(gap,.001))
    a.x+=(spot.x-a.x)*step
    a.d+=(spot.d-a.d)*step
    a.yaw=by.yaw
    a.walk=by.walk??0
  }
}
