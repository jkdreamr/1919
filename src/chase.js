import {bearing,clamp,distance,point} from './field.js'
import {lure} from './dark.js'

// Unarmed men on foot after a boy. Each runs at what he sees, then to where he
// last saw it, then looks about him, and after that he has to guess. Nobody is
// told where the boy is.
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))

export function spots(ops,a,far=26){
  const {p,field}=ops,range=distance(a,p)
  if(range>far) return false
  // A boy lying still in the grass at his feet can still be missed. One who runs can't.
  const cone=range<2.2 && p.speed>1?-1:-.05
  return Math.cos(bearing(a,p)-a.yaw)>cone && !!field.exposedPlayer(a,p)
}
// Out of it for a while: a stake in his hands, hens round his ankles.
export function hinder(ops,a,seconds){
  a.hunt??={x:a.x,d:a.d,seenAt:ops.clock}
  a.hunt.until=ops.clock+seconds
  a.path=null
}
export const hindered=(ops,a)=>a.hunt?.until>ops.clock

// guess() names the next place to look. Says 'sees', 'lost', 'out' or 'grab'.
export function hunt(ops,a,dt,{pace=5,guess,far}={}){
  const {p,clock,game}=ops
  const h=a.hunt??={x:p.x,d:p.d,seenAt:clock,next:0}
  a.guided=true
  a.loud=true
  if(h.until>clock){a.path=null;return 'out'}
  const range=distance(a,p),sees=spots(ops,a,far)
  // Sure that they went the other way, unless he trips over them.
  if(h.away>clock && a.path?.length && !(sees && range<9)) return 'out'
  h.away=0
  if(sees) Object.assign(h,{x:p.x,d:p.d,seenAt:clock,goal:null})
  // Running feet are as good as seeing him, from close by.
  else if(p.speed>3 && range<8) Object.assign(h,{x:p.x+.8*Math.sin(clock),d:p.d+.8*Math.cos(clock),seenAt:Math.max(h.seenAt,clock-1)})
  const lost=clock-h.seenAt
  if(sees && range<1.35 && !p.jump && !game.vault) return 'grab'
  let to=h,speed=lost>1.2?pace*.8:pace
  if(lost>.3 && distance(a,h)<1){
    // He stops, blows, and looks round.
    h.lookAt??=clock
    if(clock-h.lookAt<1.9 && !h.goal){
      a.path=null
      a.yaw+=dt*1.9*Math.sin((clock-h.lookAt)*2.6+a.seed)
      return 'lost'
    }
    h.goal??=guess?.(a)
    if(h.goal) Object.assign(h,h.goal)
    h.goal=h.lookAt=null
  }
  if(sees) h.lookAt=null
  if(!sees && lost>3) speed=Math.min(speed,2.7)
  if(clock>=(h.next??0) || !a.path?.length){
    h.next=clock+.25
    ops.send(a,[[to.x,to.d]],speed,{guided:true})
  }
  a.pace=speed
  return sees?'sees':'lost'
}

// Somebody he knows, running in front of him and looking back.
export function runAhead(ops,a,path,{pace=5.2,gap=3.2}={}){
  const {p}=ops,range=distance(a,p)
  const legs=ops.facts.legs??={}
  let leg=legs[a.key]??0
  while(leg<path.length && distance(a,point(...path[leg]))<.7) leg++
  legs[a.key]=leg
  if(leg===path.length){a.path=null;return true}
  const goal=point(...path[leg]),ahead=distance(p,goal)>distance(a,goal)
  a.guided=true
  if(ahead && range>gap+6){
    a.path=null
    a.yaw+=clamp(angle(bearing(a,p)-a.yaw),-.12,.12)
    return false
  }
  const speed=clamp(pace+(ahead?(gap-range)*.6:1.2),2.8,6.4)
  if(!a.path?.length || a.onLeg!==leg) a.onLeg=leg,ops.send(a,path.slice(leg),speed,{guided:true})
  a.pace=speed
  return false
}

// Something small out of his pocket, thrown over their heads: facts[what] is how
// many are left. Offered to somebody who keeps low and has a man in front of him.
export function toss(ops,what,label,men){
  const {p,game,facts,field}=ops
  if(!facts[what] || p.crouch<.6 || ops.clock<(ops.threw??0) || !men.some(a=>a.hp>0 && distance(a,p)<22 && Math.cos(bearing(p,a)-p.yaw)>.3)) return
  const at=r=>point(p.x+r*Math.sin(p.yaw),p.d+r*Math.cos(p.yaw))
  if(!ops.offer(what+facts[what],{hp:1,...at(.8)},label+'  ·  '+facts[what]+' left',{height:1,cost:9})) return
  facts[what]--
  ops.threw=ops.clock+2
  const spot=[15,12.5,10,8,6,4].map(at).find(b=>field.open(b.x,b.d,.3) && field.visible(p,b,p.y,.6))??at(3)
  game.emit('stone',spot)
  lure(game,'thrown',spot,{heard:15})
}
