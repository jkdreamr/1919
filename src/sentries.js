import {bearing,clamp,distance,point} from './field.js'
import {inspect,noticed} from './dark.js'
import {arrive} from './arrivals.js'

// Soldiers who do not know yet. A sentry walks his round, looks where he is
// walking, turns toward a noise and goes to see. What he knows comes from his
// own eyes and ears, never from where the player really is.
//
// calm      he has seen nothing
// curious   {x,d,until} something to go and look at
// notice    0..1, how sure he is about the shape in the dark
const skill={story:{sight:.72,ear:.75,rate:.62},resistance:{sight:1,ear:1,rate:1},veteran:{sight:1.18,ear:1.15,rate:1.5}}

const turn=(a,yaw,dt,rate=2.6)=>{
  const delta=Math.atan2(Math.sin(yaw-a.yaw),Math.cos(yaw-a.yaw))
  a.yaw+=clamp(delta,-dt*rate,dt*rate)
  return Math.abs(delta)
}

export function sight(ops,a,p=ops.p){
  const {game}=ops
  const {sight}=skill[game.difficulty]??skill.resistance
  // Light falls on the player, not on the man who is looking.
  const light=ops.plan.light?.(ops,p,a)??1
  const base=(ops.plan.sight??26)*sight*(.3+.7*light)
  const shape=(p.crouch??p.duck)>.6?.58:p.sprint>.4?1.2:1
  return Math.max(2.4,base*shape*(a.wary?1.15:1))
}

function watch(ops,a,dt){
  const {game,p,field}=ops
  const {rate}=skill[game.difficulty]??skill.resistance
  const range=distance(a,p)
  const reach=sight(ops,a)
  const ahead=Math.cos(bearing(a,p)-a.yaw)
  const seen=range<reach && (ahead>.42 || range<1.5 && ahead>-.2) && !game.unseenBy?.(a) && !!field.exposedPlayer(a,p)
  if(!seen){
    // Whoever follows the player can be caught just as easily.
    const other=ops.file.find(b=>distance(a,b)<sight(ops,a,b)*.8 && Math.cos(bearing(a,b)-a.yaw)>.5 && field.visible(a,b,1.5,b.duck>.5?.8:1.3))
    a.notice=other?(a.notice||0)+dt*rate*.45:Math.max(0,(a.notice||0)-dt*.22)
    if(other && a.notice>.45 && !a.curious) look(ops,a,other,3.5)
    return a.notice>=1
  }
  const close=1-range/reach
  const moving=.55+.45*Math.min(1,p.speed/3)
  a.notice=(a.notice||0)+dt*rate*moving*(a.wary?1.5:1)*(.32+2.6*close*close)
  if(a.notice>.45 && !a.curious) look(ops,a,p,3.5)
  return a.notice>=1
}

export function look(ops,a,at,seconds=6){
  a.curious={x:at.x,d:at.d,until:ops.clock+seconds}
  a.waypoint=null
}

// Footsteps carry a few metres. A shot carries across the valley.
function listen(ops,a){
  const {p,game,clock}=ops
  const {ear}=skill[game.difficulty]??skill.resistance
  const range=distance(a,p)
  if(clock-(p.shotAt??-9)<.3 && (a.heardShot??-1)<p.shotAt){
    a.heardShot=p.shotAt
    if(range<(ops.plan.shotRange??46)) return range<24?'shot':'far'
  }
  for(const b of ops.people){
    if(b.side!==1 || clock-(b.shotAt??-9)>.2 || distance(a,b)>38) continue
    return 'shot'
  }
  const steps=p.jump?3:p.speed*1.5*(1-.9*p.crouch)*ear*(ops.plan.muffled?.(ops)??1)
  if(range<steps && clock>(a.heardStep??-9)+1.2){
    a.heardStep=clock
    return 'step'
  }
}

export function raise(ops,a,cause,at=ops.p){
  if(!a.calm) return
  const {game,clock}=ops
  const p=at
  Object.assign(a,{calm:false,notice:0,curious:null,path:null,waypoint:null,rally:point(p.x,p.d),yaw:bearing(a,p),aware:clock})
  a.cooldown=Math.max(a.cooldown,1.1+.5*(a.seed%3))
  a.guardPoint=a.keeps?point(a.x,a.d):null
  if(a.mind) a.mind.rally=a.rally
  if(!ops.facts.alarm){
    ops.facts.alarm=1
    game.emit('signal',a)
    ops.beat?.alarm?.(ops,a,cause)
  }
  // The call reaches the men within earshot, a breath later.
  for(const b of ops.people){
    if(b===a || !b.calm || !b.hp || b.side>=0) continue
    const gap=distance(a,b)
    if(gap<(ops.plan.shout??24) || b.unit && b.unit===a.unit && gap<40) b.wakeAt??=clock+.5+gap*.04
  }
}

export function sentry(ops,a,dt){
  const {game,p,field,clock}=ops
  if(a.stun>0){
    raise(ops,a,'hit')
    return true
  }
  if(a.wakeAt!=null && clock>=a.wakeAt){
    a.wakeAt=null
    raise(ops,a,'call')
    return false
  }
  if(watch(ops,a,dt)){
    raise(ops,a,'seen')
    return false
  }
  const noise=listen(ops,a)
  if(noise==='shot'){
    raise(ops,a,'shot')
    return false
  }
  if(noise) look(ops,a,point(p.x+(a.seed%3-1)*1.3,p.d+(a.seed%2?.9:-.9)),noise==='far'?9:4.5)
  // A mate on the ground needs no explanation.
  if(clock>(a.glanceAt??0)){
    a.glanceAt=clock+.4
    const bait=noticed(game,a)
    if(bait) look(ops,a,bait,7+distance(a,bait)/1.4)
    if(inspect(game,a)){
      a.curious=null
      a.wary=true
    }
    const body=ops.people.find(b=>b!==a && b.role==='enemy' && !b.hp && !b.fled && !b.noted && distance(a,b)<(a.lantern?11:7) &&
      Math.cos(bearing(a,b)-a.yaw)>.2 && field.visible(a,b,1.5,.4))
    if(body && !body.noted){
      // He knows that somebody is here. He doesn't know where.
      body.noted=true
      raise(ops,a,'body',body)
      return false
    }
  }
  a.aim=a.notice>.45?.7:a.curious?.42:.08
  if(a.curious){
    const {curious}=a
    if(clock>curious.until){
      a.curious=null
      a.wary=true
      a.waypoint=null
      return true
    }
    const gap=distance(a,curious)
    const off=turn(a,bearing(a,curious),dt,3.2)
    // He looks first. Then he comes over.
    if(a.fixed || off>.5 || clock<curious.until-3.2 && noise==='step') return true
    if(gap>1.4 && a.notice<.6){
      const yaw=a.yaw
      game.walk(a,curious,1.5,dt)
      a.yaw=yaw+clamp(Math.atan2(Math.sin(a.yaw-yaw),Math.cos(a.yaw-yaw)),-dt*4,dt*4)
    }
    return true
  }
  // {x,d,yaw,wait} posts, walked in order and back again.
  const round=a.round
  if(!round?.length){
    const home=a.home??={x:a.x,d:a.d,yaw:a.yaw}
    if(distance(a,home)>.6) game.walk(a,home,1.5,dt)
    else turn(a,home.yaw+.62*Math.sin(clock*.42+a.seed*1.7),dt,.9)
    return true
  }
  a.leg??=0
  const spot=round[a.leg%round.length]
  if(distance(a,spot)>.45){
    const yaw=a.yaw
    game.walk(a,spot,a.pace??1.35,dt)
    a.yaw=yaw+clamp(Math.atan2(Math.sin(a.yaw-yaw),Math.cos(a.yaw-yaw)),-dt*3.4,dt*3.4)
    a.waitFrom=null
    return true
  }
  a.waitFrom??=clock
  const wait=spot.wait??2.2
  turn(a,(spot.yaw??a.yaw)+.5*Math.sin((clock-a.waitFrom)*1.3),dt,1.7)
  if(clock-a.waitFrom>wait){
    a.leg=(a.leg+1)%round.length
    a.waitFrom=null
    a.waypoint=null
  }
  return true
}

// Men who have lost him go back to their round. They look harder after that.
export function settle(ops,seconds=11){
  const {clock}=ops
  for(const a of ops.people){
    if(a.side!==-1 || !a.hp || a.calm || a.retreating || !a.round) continue
    if(a.target || a.stun>0) a.lostAt=clock
    a.lostAt??=clock
    if(clock-a.lostAt>seconds) Object.assign(a,{calm:true,wary:true,notice:0,lostAt:null,waypoint:null,path:null})
  }
}

// A checkpoint taken while they were on top of him. As many of them as before,
// but nobody wakes up in front of ten rifles. Men who were searching search
// again, from the far end of their round. The others have to come up once more.
export function regroup(ops){
  const {game,p,field}=ops,close=ops.enemies.filter(a=>!a.calm && !a.staged && distance(a,p)<42)
  if(!close.length) return
  const hunting=close.filter(a=>{
    const far=(a.round??[]).map((post,leg)=>({post,leg,range:distance(post,p)})).sort((m,n)=>n.range-m.range)[0]
    if(!(far?.range>18)) return true
    const {x,d}=field.nearest(far.post.x,far.post.d)
    unaware(a,{x,d,yaw:far.post.yaw??a.yaw,leg:far.leg})
  })
  const back=arrive(game,hunting.map(a=>point(a.x+.5*(a.x-p.x),a.d+(a.d>p.d?26:-26))),{min:44})
  for(const [i,a] of hunting.entries()){
    const {x,d}=a.rally??a
    Object.assign(a,back[i]&&{x:back[i].x,d:back[i].d},{wallAt:null,cooldown:3+i*.3})
    a.yaw=bearing(a,p)
    ops.send(a,[[x,d]],4,{errand:'bold'})
  }
  if(!ops.tension) ops.facts.alarm=0
  p.hp=Math.max(p.hp,game.difficulty==='veteran'?80:100)
}
export const unaware=(a,post)=>Object.assign(a,{calm:true,wary:true,notice:0,wakeAt:null,curious:null,target:null,path:null,waypoint:null,lostAt:null,waitFrom:null,guardPoint:null,aim:0},post)
