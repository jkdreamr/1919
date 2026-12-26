import weights from './fighterWeights.json' with {type:'json'}
import {bearing,chestDrop,clamp,distance,point,random,rifleHeight} from './field.js'
import {trackContact} from './npcFire.js'

const training={
  story:{spread:1.36,lead:.34,cycle:1.16,reaction:1.4},
  resistance:{spread:1,lead:.65,cycle:1,reaction:1},
  veteran:{spread:.78,lead:.95,cycle:.91,reaction:.78},
  ally:{spread:.81,lead:.81,cycle:1,reaction:.9}
}

// A shared movement model with private memory, preferences and timing per actor.
export function recruit(a){
  const roll=random(Math.imul(1931+a.seed,2654435761))
  return {
    roll,bold:roll(),favor:roll()<.5?-1:1,tempo:.76+.48*roll(),
    decideAt:0,stepAt:0,turnAt:0,pressure:0,seenUntil:0,rounds:5,reloadUntil:0,
    peripheral:.08+.28*roll(),blockedUntil:0
  }
}

// Trained to rank reachable steps on the prison, camp, pass and village maps.
function score(inputs){
  const [hidden,output]=weights
  let result=0
  for(let i=0;i<hidden.length;i++){
    const row=hidden[i]
    let sum=0
    for(let k=0;k<inputs.length;k++) sum+=row[k]*inputs[k]
    result+=output[i]*Math.tanh(sum)
  }
  return result
}

function crowding(game,a,pos){
  let space=2.8
  for(const mate of game.people){
    if(mate===a || !mate.hp || mate.side!==a.side) continue
    space=Math.min(space,distance(pos,mate))
    if(mate.mind?.step) space=Math.min(space,distance(pos,mate.mind.step))
  }
  if(a.side>0) space=Math.min(space,distance(pos,game.p))
  return 1-space/2.8
}

// Check the segment, so a companion behind the shooter or beyond the
// intended target never blocks the shot. Include civilians crossing the road.
function occupied(game,a,from,to){
  const dx=to.x-from.x,dd=to.d-from.d
  const length=dx*dx+dd*dd
  if(!length) return false
  function crossing(other){
    if(other===a || other===to || !other.hp || other.hidden || other.side===-a.side) return false
    const x=other.x-from.x,d=other.d-from.d
    const along=x*dx+d*dd
    return along>0 && along<length && (x*dd-d*dx)**2<.47**2*length
  }
  return crossing(game.p) || game.people.some(crossing) || game.locals?.some(crossing)
}

// A fighter can work the action below a rim, then stand to fire over it.
// Keep room for the barrel, including the forward reach of the reload.
function firingCover(field,pos,threat,height){
  const dx=threat.x-pos.x,dd=threat.d-pos.d
  const range=Math.hypot(dx,dd)
  if(range<4) return false
  const rise=(field.elevation?.(threat.x,threat.d)??0)-(field.elevation?.(pos.x,pos.d)??0)
  const depth=field.ray(pos.x,pos.d,.67,dx/range,dd/range,(height+rise-.67)/range,3.6)
  if(depth<=.92 || depth>=3.6) return false
  return depth>1.6 || field.ray(pos.x,pos.d,.94,dx/range,dd/range,0,1.6)===1.6
}

// Avoid stepping across a nearby player's sights between shots. Check
// the entire stride so crossing to the far shoulder also costs a step.
function crossesSights(p,a,pos){
  const x=Math.sin(p.yaw),d=Math.cos(p.yaw)
  const from=(a.x-p.x)*d-(a.d-p.d)*x
  const to=(pos.x-p.x)*d-(pos.d-p.d)*x
  const along=(pos.x-p.x)*x+(pos.d-p.d)*d
  if(along<=0 || along>8) return false
  if(from*to<0) return true
  return Math.abs(to)<.62 && Math.abs(to)<=Math.abs(from)
}

const turns=[0,.84,-.84,Math.PI/2,-Math.PI/2,2.5,-2.5,Math.PI]
function chooseStep(game,a,b){
  const {field,clock,p}=game
  const m=a.mind
  if(clock>=m.turnAt){
    m.favor=-m.favor
    m.turnAt=clock+2.4+3*m.roll()
  }
  const range=distance(a,b)
  const heading=bearing(a,b)
  const ready=clamp(1-a.cooldown/2,0,1)
  const height=b===p?p.y-.17:1.3-chestDrop(b)
  const watchSights=a.side>0 && (p.aim>.25 || clock-p.shotAt<1.4)
  let best=-Infinity
  m.step=null
  for(const turn of turns){
    const stride=1.2+m.roll()
    const pos=point(a.x+stride*Math.sin(heading+turn),a.d+stride*Math.cos(heading+turn))
    if(!field.open(pos.x,pos.d,.36)||!field.visible(a,pos,.22,.22,.34)) continue
    const lane=b===p?field.exposedPlayer(pos,p,rifleHeight):field.visible(pos,b,rifleHeight,height)
    let value=score([
      range/24,(range-distance(pos,b))/stride,Math.sin(turn)*m.favor,
      Number(!!lane),Number(!field.visible(pos,b,.68,height)),
      crowding(game,a,pos),m.bold,m.pressure,ready,Number(a.side>0),1
    ])
    if(lane && firingCover(field,pos,b,height)) value+=.45+.8*m.pressure+.4*(1-m.bold)
    if(watchSights && crossesSights(p,a,pos)) value-=4
    if(m.blockedUntil>clock && occupied(game,a,pos,b)) value-=2
    if(m.blockedUntil>clock && !lane) value-=2
    if(value>best){
      best=value
      m.step=pos
    }
  }
  m.stepAt=clock+(.85+.53*m.roll())*m.tempo
  a.waypoint=null
}

function observe(game,a){
  const {clock,field,p}=game
  const m=a.mind
  let best=Infinity
  let target=null
  function consider(b){
    if(!b.hp || b.hidden || b.side!==-a.side) return
    const range=distance(a,b)
    if(range>36) return
    // Footsteps, gunfire and a previously tracked opponent can draw a
    // fighter's attention outside their ordinary field of view.
    const noise=b===p?b.speed*(1-b.crouch*.87):b.walk*2
    const facing=Math.cos(bearing(a,b)-a.yaw)
    const ordered=game.ordered===b && m.ordered===b
    if(!ordered && b!==a.target && facing<m.peripheral && range>1.7+noise && !(clock-b.shotAt<.68)) return
    if(b===p?!field.exposedPlayer(a,p):!field.visible(a,b,1.55,1.3-chestDrop(b))) return
    // Stick with a contact unless a nearer threat or a shot draws attention.
    // The two escorts listen for fire around the runner, while the rest
    // of the squad can finish the fight on the previous stretch of road.
    const threat=a.escortSide?distance(b,p)*.62+(b.target===p?-3:0):0
    const priority=range+threat-(b===a.target?2.1:0)-b.fire*3-(b===p?1+m.bold:0)+m.roll()*1.6-(ordered?65:0)
    if(priority<best){
      best=priority
      target=b
    }
  }
  for(const other of game.people) consider(other)
  if(a.side<0) consider(p)
  if(target!==a.target){
    if(!target && a.side<0 && m.lastSeen){
      // Keep searching where contact was lost. Pick a shoulder of the
      // obstacle independently, without tracking a hidden player's turn.
      const yaw=bearing(a,m.lastSeen)
      const stride=m.favor*(1.3+1.7*m.bold)
      const flank=point(m.lastSeen.x+stride*Math.cos(yaw),m.lastSeen.d-stride*Math.sin(yaw))
      m.search=field.open(flank.x,flank.d,.4)?flank:m.lastSeen
      a.waypoint=null
    }
    m.step=null
    m.blockedUntil=0
    m.stepAt=clock
    a.waypoint=null
    if(target){
      const turn=1-Math.cos(bearing(a,target)-a.yaw)
      a.cooldown=Math.max(a.cooldown,(.44+.24*turn+.012*distance(a,target))*m.tempo*m.skill.reaction)
    }
  }
  a.target=target
  if(target){
    trackContact(game,a,target)
    m.lastSeen=point(target.x,target.d)
    m.seenUntil=clock+2.1+1.6*m.bold
    if(target===p) game.report=m.lastSeen
  }
  m.decideAt=clock+(.19+.14*m.roll())*m.tempo
}

// Between contacts, check different points around the player. Keep clear of
// the player's forward path and turn back toward the speaker during dialogue.
function regroup(game,a,dt,center){
  const {clock,field,p}=game
  const m=a.mind
  const hostile=a.side<0
  if(distance(a,center)>3.8){
    game.walk(a,center,hostile?2.2:3.7,dt)
    m.step=null
    return
  }
  if(clock>=m.stepAt){
    m.step=null
    const start=m.roll()*Math.PI*2
    let best=-Infinity
    for(let i=0;i<8;i++){
      const angle=start+i*Math.PI/4
      const r=1.9+1.45*m.roll()
      const pos=point(center.x+r*Math.sin(angle),center.d+r*Math.cos(angle))
      if(!field.open(pos.x,pos.d,.4)||!field.visible(a,pos,.22,.22,.34)) continue
      const path=hostile?0:.36*Math.cos(angle-p.yaw)
      const value=-crowding(game,a,pos)-path-.22*Math.abs(distance(a,pos)-1.8)
      if(value>best){
        best=value
        m.step=pos
      }
    }
    m.stepAt=clock+(m.step?2.7+2.8*m.roll():.38)
    a.waypoint=null
  }
  if(m.step && distance(a,m.step)>.2) game.walk(a,m.step,1.12*m.tempo,dt)
  else{
    const watching=!hostile && game.speaker && game.speaker!==a?game.speaker:center
    const scan=game.speaker || game.playerTalking?0:.92*Math.sin(clock*m.tempo+a.seed)
    const turn=bearing(a,watching)+scan-a.yaw
    a.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*1.8,dt*1.8)
  }
}

// Choose an open shoulder of the actual shot, even when the squad is
// regrouping or the opponent is too far away for a normal combat step.
export function yieldLane(game,a,vx,vd){
  const {clock,field,p}=game
  const m=a.mind??=recruit(a)
  if(clock<m.yieldUntil) return
  const length=Math.hypot(vx,vd)
  const nx=vd/length,nd=-vx/length
  const offset=(a.x-p.x)*nx+(a.d-p.d)*nd
  const side=Math.sign(offset)||m.favor
  m.yieldUntil=clock+.22
  for(const width of [.76,.4]){
    for(const sign of [side,-side]){
      const step=sign*width-offset
      const pos=point(a.x+nx*step,a.d+nd*step)
      if(!field.open(pos.x,pos.d) || !field.visible(a,pos,.2,.2,.339)) continue
      if(distance(p,pos)<.85 || game.people.some(b=>b!==a && b.hp && !b.hidden && distance(b,pos)<.77)) continue
      m.shoulder=pos
      m.reactAt=clock+.18*m.tempo
      m.yieldUntil=m.reactAt+.64
      m.stepAt=clock
      a.waypoint=null
      return
    }
  }
}

function takeCover(game,a,dt){
  const {clock,field,p}=game
  const {mind:m,target}=a
  const loading=m.reloadUntil>clock
  if(target?.hp && !m.shoulder && a.fire<.36 && clock>=m.stepAt && a.cooldown>.84 &&
      (loading || m.pressure>.26 || clock-a.shotAt<.6)){
    const height=target===p?p.y:rifleHeight-chestDrop(target)
    if(firingCover(field,a,target,height)){
      m.lowUntil=clock+Math.min(a.cooldown-.42,loading?m.reloadUntil-clock:.56+.46*(1-m.bold))
      m.stepAt=m.lowUntil+.24
      m.step=null
      a.waypoint=null
    }
  }
  const low=clock<m.lowUntil && a.cooldown>.36 && !m.shoulder && target?.hp>0
  if(!low && !a.duck) return false
  a.duck=(a.duck||0)+(Number(low)-(a.duck||0))*(1-Math.exp(-dt*(low?10:12)))
  if(!low && a.duck<.025){
    a.duck=0
    m.decideAt=clock
    return false
  }
  // Keep facing the last contact until the eyes clear the rim again.
  a.aim=.76
  return true
}

export function maneuver(game,a,dt){
  const {p,clock}=game
  const m=a.mind??=recruit(a)
  m.skill=a.side>0?training.ally:training[game.difficulty]??training.resistance
  m.pressure=Math.max(0,m.pressure-dt*.51)
  if(takeCover(game,a,dt)) return false
  if(clock>=m.decideAt || (a.target && !a.target.hp)) observe(game,a)
  const target=a.target
  const hostile=a.side<0
  if(m.shoulder){
    if(clock<m.reactAt || a.fire>.62) return false
    const gap=distance(a,m.shoulder)
    if(clock<m.yieldUntil && gap>.045){
      // Strafe without swinging the rifle ninety degrees across the squad.
      const yaw=bearing(a,m.shoulder)
      const weight=clamp(Math.min((clock-m.reactAt)/.1,gap/.2),0,1)
      const stride=Math.min(gap,dt*2.04*m.tempo*weight)
      game.field.move(a,Math.sin(yaw)*stride,Math.cos(yaw)*stride)
      a.walk=weight
      return false
    }
    m.shoulder=null
  }
  if(a.escortSide){
    const gap=distance(a,p)
    if(gap>6.4 || m.catchingUp && gap>3.7){
      const flank=point(p.x+a.escortSide*1.55,p.d-1)
      const goal=game.field.open(flank.x,flank.d) && game.field.visible(p,flank,.2,.2,.34)?flank:p
      game.walk(a,goal,4.65+.52*m.bold,dt)
      m.catchingUp=true
      m.step=null
      m.stepAt=clock
      return false
    }
    if(m.catchingUp){
      m.catchingUp=false
      a.waypoint=null
      m.decideAt=clock
    }
  }
  if(!target){
    const search=hostile && m.search?m.search:m.lastSeen
    if(clock<m.seenUntil && distance(a,search)>.5){
      game.walk(a,search,2.3,dt)
    }else regroup(game,a,dt,hostile?game.report||a:p)
    return false
  }
  const range=distance(a,target)
  const behind=!hostile && distance(a,p)>10
  if(behind || range>(hostile?16:24)){
    game.walk(a,behind?p:target,hostile?2.2:3.5,dt)
    m.step=null
    m.stepAt=clock
    return false
  }
  if(a.cooldown<=.18 && clock>=m.blockedUntil &&
      (occupied(game,a,a,target) || target===p && !game.field.exposedPlayer(a,p,rifleHeight))){
    m.blockedUntil=clock+.48*m.tempo
    m.stepAt=clock
  }
  if(clock>=m.stepAt) chooseStep(game,a,target)
  const shifting=clock<m.blockedUntil
  const facing=a.yaw
  // Ease out of recoil, then shorten the last step before shouldering
  // the rifle. A fighter clearing a blocked lane keeps moving.
  if(m.step && a.fire<.62 && (shifting || a.cooldown>.38)){
    const recovery=clamp((.62-a.fire)/.62,0,1)
    const braking=shifting?1:clamp((a.cooldown-.38)/.2,0,1)
    const approach=clamp((distance(a,m.step)-.16)/.23,0,1)
    const speed=(1.32+.61*m.bold+.49*m.pressure)*m.tempo
    game.walk(a,m.step,speed*Math.min(recovery,braking,approach),dt)
  }
  const turn=bearing(a,target)-facing
  const angle=Math.atan2(Math.sin(turn),Math.cos(turn))
  const limit=dt*6.4/m.tempo
  a.yaw=facing+clamp(angle,-limit,limit)
  const aligned=Math.abs(angle)<.14
  a.aim=clock<m.reloadUntil?.2:(a.walk||!aligned?.64:1)
  return aligned && !shifting
}
