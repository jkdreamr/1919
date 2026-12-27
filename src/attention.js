import weights from './residentWeights.json' with {type:'json'}
import strideWeights from './strideWeights.json' with {type:'json'}
import {strideCost} from './stride.js'
import {bearing,clamp,distance,duckDrop,random,seatedDrop} from './field.js'

// The network was trained on synthetic street encounters. Work routes and
// dialogue remain authored. Each actor has a separate decision clock and short-term memory.
const actions=['work','player','neighbor','passerby','rest','yield','listen','signal','alert']
function dot(row,values){
  let result=0
  for(let i=0;i<row.length;i++) result+=row[i]*values[i]
  return result
}
function decide(inputs){
  const hidden=weights[0].map(row=>Math.tanh(dot(row,inputs)))
  const scores=weights[1].map(row=>dot(row,hidden))
  return actions[scores.indexOf(Math.max(...scores))]
}

function eyes(a){
  if(a.role==='player') return a.y
  const height=a.small?.84:a.role==='child'||a.role==='sister'?1.13:1.54
  return height-(a.seated?seatedDrop(a):duckDrop(a))
}

// Prisoners stand inside the collision slab used for the bars. Sight can
// cross the bars of their own cell, but not the solid partitions between cells.
export function canSee(game,a,b){
  if(!b || b.hidden || !b.hp) return false
  if(b.cellD!=null && a.cellD==null) return canSee(game,b,a)
  let from=a
  if(a.cellD!=null){
    if(b.cellD!=null || a.x===b.x) return false
    const x=Math.sign(a.x)*2.54
    const d=a.d+(b.d-a.d)*(x-a.x)/(b.x-a.x)
    if(Math.abs(d-a.cellD)>2.2) return false
    from={x,d}
  }
  return game.field.visible(from,b,eyes(a),eyes(b))
}

// Use the actor's current post, including a moving merchant's hands.
// A clear view over a counter need not mean a clear path for the paper.
export function withinReach(game,person,range=1.9){
  const {p,field}=game
  return !p.jump && !p.slide && distance(p,person)<range &&
    Math.cos(bearing(p,person)-p.yaw)>.1 && canSee(game,p,person) &&
    field.visible(p,person,p.y-.35,1.05)
}

// Decisions are infrequent. Recheck the chosen glance after movement so
// someone walking behind a stall or passing a shoulder loses eye contact.
export function checkGaze(game,a){
  const b=a.gaze
  if(!b) return
  const signaling=a.attention==='signal'
  if(!a.seated && !a.alarmed && !a.pursuing && distance(a,b)<(signaling?19:8) &&
    Math.cos(bearing(a,b)-a.yaw)>.14 && canSee(game,a,b)) return
  a.gaze=null
  if(a.ambient && a.partner===b) a.partner=null
  if(signaling) a.attention='work'
}

function passing(a,game){
  const {p}=game
  if(!a.ambient || p.speed<.45) return
  // Use the lane the player is travelling in, including sideways movement.
  const yaw=p.slide?game.slideAngle:game.lastDirection
  if(yaw==null) return
  const dx=a.x-p.x,dd=a.d-p.d
  const ahead=dx*Math.sin(yaw)+dd*Math.cos(yaw)
  const lateral=dx*Math.cos(yaw)-dd*Math.sin(yaw)
  const lead=Math.min(4.2,.85+p.speed*.72)
  if(ahead<-.65 || ahead>lead || Math.abs(lateral)>1.2 || !canSee(game,a,p)) return
  const urgency=clamp(1.5-ahead/lead,0,1)
  return {yaw,lateral,ahead,urgency:urgency*(1-.5*Math.abs(lateral))}
}

// Compare continuing along the route with two reachable shoulders. In
// the player's moving frame the player stays fixed for the next .65 s.
function passingSide(a,game,people,path){
  const {field,p}=game
  const {yaw,lateral}=path
  const vx=Math.sin(yaw),vd=Math.cos(yaw)
  function risk(x,d){
    const relative={x:x-.65*p.speed*vx,d:d-.65*p.speed*vd}
    return strideCost(strideWeights.civilian,a,relative,p)
  }
  const stride=.65*a.walk
  let best=risk(a.x+stride*Math.sin(a.yaw),a.d+stride*Math.cos(a.yaw))
  let side=0
  const prefer=Math.sign(lateral) || (a.seed%2?1:-1)
  for(const sign of [prefer,-prefer]){
    const offset=clamp(sign*1.08-lateral,-1.2,1.2)
    const x=a.x+vd*offset,d=a.d-vx*offset
    const cost=risk(x,d)+.12+.18*Math.abs(offset)
    if(cost>=best) continue
    const dest={x,d}
    if(!field.open(x,d) || !field.visible(a,dest,.23,.23,.339)) continue
    const occupied=b=>b!==a && b.hp && !b.hidden &&
      distance(b,dest)<.77 && canSee(game,a,b)
    if(people.some(occupied) || game.people.some(occupied)) continue
    best=cost
    side=sign
  }
  return side
}

// An occupied destination is reachable from beside the player on the
// same side of cover, even when their collision radius blocks the exact spot.
export function reachedPoint(game,person,spot,radius){
  const gap=distance(person,spot)
  return gap<=radius || gap<1 && distance(game.p,spot)<.85 &&
    game.field.visible(person,spot,.25,.25,.339)
}

// The scenery route doesn't include the player. Choose a clear shoulder
// before a runner or evacuee gets pinned against a stationary observer.
export function routePastPlayer(game,a,destination){
  return routePast(game,a,destination,game.p)
}

export function routePast(game,a,destination,p){
  const {field,clock}=game
  if(p.speed>.5 || p.walk>.3 && p!==game.p || distance(a,p)>2.6 || distance(p,destination)<.8) return
  const goal=a.waypoint && a.pathTime>=clock && distance(a,a.waypoint)>.24 ?
    a.waypoint : field.route(a,destination)
  const length=distance(a,goal)
  if(length<.25) return
  const dx=(goal.x-a.x)/length,dd=(goal.d-a.d)/length
  const ahead=(p.x-a.x)*dx+(p.d-a.d)*dd
  const lateral=(a.x-p.x)*dd-(a.d-p.d)*dx
  if(ahead<.1 || ahead>length+.84 || Math.abs(lateral)>.91) return
  const side=Math.sign(lateral) || (a.seed%2?1:-1)
  // At a corner, a clear step on one side can lead into a dead end
  // between the observer and a wall. Check the onward route as well.
  let detour
  for(const sign of [side,-side]){
    const bend={x:p.x+dd*sign*1.12,d:p.d-dx*sign*1.12}
    if(!field.open(bend.x,bend.d) || !field.visible(a,bend,.2,.2,.339)) continue
    detour??=bend
    if(field.visible(bend,destination,.2,.2,.339)){
      detour=bend
      break
    }
  }
  if(detour){
    a.waypoint=detour
    a.pathTime=clock+.48
  }
  return detour
}

function consider(a,people,game,path){
  const {clock,p}=game
  const rng=a.personality
  const facing=b=>Math.cos(bearing(a,b)-a.yaw)
  const nearby=(b,limit)=>{
    if(!b || distance(a,b)>=limit || facing(b)<.14 || !canSee(game,a,b)) return 0
    return 1-distance(a,b)/limit
  }
  let passerby,interest=0
  for(const b of people){
    if(b===a || b===a.neighbor || b.alarmed) continue
    const score=nearby(b,5)
    if(score>interest){
      passerby=b
      interest=score
    }
  }
  const range=distance(a,p)
  const player=nearby(p,6)
  const neighbor=nearby(a.neighbor,7)
  const crossing=path?.urgency||0
  const fatigue=clamp((clock-a.lastBreak)/18,0,1)
  const recent=clamp(1-(clock-a.lookedAt)/3,0,1)
  const exchange=game.exchange
  const speaking=game.playerTalking?p:game.speaker
  const speaker=speaking || (exchange?.answered?exchange.b:exchange?.a)
  // A passing conversation is less salient than a story line. Workers
  // with occupied hands are less likely to turn away from their task.
  const earshot=speaking?1:.38+.56*a.curiosity
  const voice=speaker!==a?earshot*nearby(speaker,8):0
  const waiting=(a===game.contact || a===game.flank) && !game.signaled && game.front.prop!=='aid'
  const canCall=waiting && range<19 && !(clock<a.callAgain) && facing(p)>.14 && canSee(game,a,p)
  const request=canCall?clamp(1.16-range*.026,.72,1):0
  const engaged=Number(!!(a.working||a.copy||a.flag||a.activity==='basket'))
  const tension=a.pursuing || game.panic!==undefined || game.fighting && (a.side || range<26)
  const guard=a.role==='enemy'||a.role==='soldier'
  const stress=tension ? .78+.22*rng() : guard ? .58+.4*rng() : 0
  const choice=decide([Number(!a.walk),player,neighbor,interest,crossing,fatigue,
    a.curiosity,a.diligence,recent,rng(),1,voice,request,engaged,stress])
  a.attention=choice==='signal'&&!request?'work':choice
  a.gaze=null
  a.nextDecision=clock+.48+.72*rng()
  a.scan=(rng()-.5)*(stress?1.48:.75)
  if(choice==='listen' && voice) a.gaze=speaker
  else if(choice==='signal' && request){
    a.gaze=p
    a.nextDecision=clock+1.1+.5*rng()
    a.callAgain=clock+2.4+1.8*rng()
  }
  else if(choice==='alert' && player) a.gaze=p
  else if(choice==='rest' && !a.walk){
    a.lastBreak=clock
    a.nextDecision+=.6
  }else if(choice==='yield' && crossing){
    a.gaze=p
    a.nextDecision=clock+.42
  }else if(choice==='neighbor' && neighbor) a.gaze=a.neighbor
  else if(choice==='passerby' && interest) a.gaze=passerby
  else if(choice==='player' && player) a.gaze=p
  if(a.gaze) a.lookedAt=clock
}

export function attention(game,people,dt){
  const {clock,p}=game
  for(const a of people){
    if(a.duckUntil){
      const low=clock<a.duckUntil && !a.seated && !a.down
      a.duck=(a.duck||0)+(Number(low)-(a.duck||0))*(1-Math.exp(-dt*(low?12:4)))
      if(!low && a.duck<.005) a.duck=a.duckUntil=0
    }
    if(!a.hp || a.hidden || a.seated || a.down || a.partner || a.alarmed || a.post || distance(a,p)>45){
      a.gaze=null
      a.stepAside=0
      a.passUntil=0
      continue
    }
    if(a.dest && !a.side) routePastPlayer(game,a,a.dest)
    if(!a.personality || a.lastDecision>clock || clock-a.lastDecision>2){
      const rng=a.personality=random(Math.imul(a.seed+53,2654435761))
      a.curiosity=rng()
      a.diligence=a.activity==='talk'?.1:.4+.6*rng()
      a.lastBreak=clock-rng()*17
      a.lookedAt=clock-5
      a.nextDecision=clock
      a.passUntil=clock
    }
    const path=passing(a,game)
    const approaching=path && path.urgency>.55 && !a.stepAside && clock-a.lastDecision>.17
    if(clock>=a.nextDecision || approaching){
      consider(a,people,game,path)
      a.lastDecision=clock
    }
    checkGaze(game,a)
    if(!a.ambient) continue
    if(a.attention==='rest' && !a.walk) a.working=false
    if(a.gaze && distance(a,a.gaze)<6) a.partner=a.gaze
    if(!path){
      a.stepAside=0
      a.passUntil=0
      continue
    }
    if(clock>=a.passUntil || Math.cos(path.yaw-a.pathYaw)<.8){
      a.stepAside=path.ahead>0?passingSide(a,game,people,path):0
      a.pathYaw=path.yaw
      a.passUntil=clock+(a.stepAside?.65:.16)
    }
    if(a.stepAside){
      // Hold the shoulder until the player has cleared it. Otherwise a
      // work route can pull us across their last half-stride.
      if(path.ahead<.85) a.passUntil=Math.max(a.passUntil,clock+.16)
      const offset=clamp(1.08*a.stepAside-path.lateral,-dt*1.9,dt*1.9)
      game.field.move(a,offset*Math.cos(path.yaw),-offset*Math.sin(path.yaw))
      if(Math.abs(offset)>.001) a.walk=Math.max(.47,a.walk)
    }
  }
}

// Keep a handoff within reach even if the player stops to observe the lookout.
export function onDuty(game,a,dt){
  const {clock,p,field}=game
  const lookout=(a===game.contact || a===game.flank) && !game.signaled && game.front.prop!=='aid'
  const officer=a.role==='enemy' && !a.side && game.panic===undefined
  const runner=game.front?.prop==='dispatch' && a.signalAt!=null
  const waitingFamily=game.front?.prop==='assist' && !game.signaled && game.family[1]===a
  // A scene in operations.js tells its own people where to stand.
  if(a.seated || a.down || a.guided || a.key && game.ops || !lookout && !officer && !runner && !waitingFamily) return
  const range=distance(a,p)
  const watching=range<(lookout?19:3.6) && canSee(game,a,p) &&
    (range<2.8 || Math.cos(bearing(a,p)-a.yaw)>0 || a.pursuing || a===game.speaker)
  if(watching && (a.pursuing || a===game.speaker || (lookout && game.signalTime>0))){
    a.yaw=bearing(a,p)
    return
  }
  const line=officer && game.index===1
  const anchor=a.station??={x:a.x,d:a.d,yaw:a.yaw}
  const period=3.4+1.6*a.curiosity
  const phase=clock/period+a.diligence*4+.12*Math.sin(.47*clock+a.seed)
  const leg=Math.floor(phase)
  const amount=Math.min(1,(phase-leg)*(1.4+.55*a.curiosity))
  const step=(leg%2?1:-1)*Math.cos(amount*Math.PI)
  const space=clamp((range-1.3)/2.3,0,1)
  const reach=.36+.64*space
  const x=anchor.x+(line?0:officer?1.26:.48)*step*reach
  const d=anchor.d+(line?.72:officer?.4:.24)*step*reach
  const dx=x-a.x,dd=d-a.d
  const gap=Math.hypot(dx,dd)
  if(gap>.012 && dt>0){
    const scale=Math.min(1,dt*1.15/gap)
    const oldX=a.x,oldD=a.d
    field.move(a,dx*scale,dd*scale)
    a.walk=Math.min(.82,Math.hypot(a.x-oldX,a.d-oldD)/dt)
  }
  const heading=waitingFamily && canSee(game,a,game.contact)?bearing(a,game.contact):
    watching?bearing(a,p):anchor.yaw
  const turn=(lookout?.47:.89)*step+.18*Math.sin(clock+a.seed)
  a.yaw=heading+turn*space
  // A sentry takes a backward step without spinning around. Blending
  // opposite vectors flips sides as soon as the watch angle crosses pi.
  if(a.walk && !lookout && !line){
    const delta=Math.atan2(dx,dd)-a.yaw
    a.yaw+=Math.sin(delta)*a.walk*space
  }
}
