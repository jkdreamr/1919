import weights from './fighterWeights.json' with {type:'json'}
import strideWeights from './strideWeights.json' with {type:'json'}
import {strideCost} from './stride.js'
import {bearing,chestDrop,clamp,distance,duckDrop,point,random,rifleHeight} from './field.js'
import {observe} from './contacts.js'
import {leadTime} from './npcFire.js'
import {campBeat} from './acting.js'
import {bark,fallBack,section} from './squads.js'

const training={
  story:{spread:1.36,lead:.34,cycle:1.16,reaction:1.4,voice:6,flank:.35},
  resistance:{spread:1,lead:.65,cycle:1,reaction:1,voice:10,flank:.65},
  veteran:{spread:.78,lead:.95,cycle:.91,reaction:.78,voice:13,flank:.9},
  ally:{spread:.81,lead:.81,cycle:1,reaction:.9,voice:11,flank:.72}
}

// A shared movement model with private memory, preferences and timing per actor.
export function recruit(a){
  const roll=random(Math.imul(1931+a.seed,2654435761))
  const officer=a.role==='general' || a.role==='officer' || a.side<0 && a.seed%9===0
  const rank=a.training??(officer?'officer':a.seed%4===0?'recruit':'regular')
  const nerve=rank==='officer'?.84:rank==='recruit'?1.25:1
  return {
    rank,nerve,home:point(a.x,a.d),goal:'duty',evidence:null,heardAt:-Infinity,alertUntil:0,lossUntil:0,retreatUntil:0,retreatAt:0,flinchAt:0,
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
    if(mate===a || !mate.hp || mate.hidden || mate.side!==a.side) continue
    space=Math.min(space,distance(pos,mate))
    if(mate.mind?.step) space=Math.min(space,distance(pos,mate.mind.step))
  }
  if(a.side>0) space=Math.min(space,distance(pos,game.p))
  return 1-space/2.8
}

// Keep a snapshot for this decision. Only nearby bodies in view can
// influence a stride. A teammate's facing is visible, their orders aren't.
function neighbors(game,a){
  const nearby=[]
  function consider(other){
    if(other===a || !other.hp || other.hidden || other.side===-a.side || distance(a,other)>5) return
    if(!game.field.visible(a,other,1.55,1.3-duckDrop(other))) return
    const watching=other.side && (other===game.p || other.aim>.25)
    const look=watching?point(other.x+8*Math.sin(other.yaw),other.d+8*Math.cos(other.yaw)):null
    nearby.push({other,look})
  }
  if(a.side>0) consider(game.p)
  game.people.forEach(consider)
  game.locals?.forEach(consider)
  return nearby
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
    if(along<=0 || along>=length || (x*dd-d*dx)**2>=.47**2*length) return false
    if(!game.field.elevation) return true
    const origin=game.field.elevation(from.x,from.d)+rifleHeight
    const end=game.field.elevation(to.x,to.d)+(to===game.p?to.y-.17:1.23-chestDrop(to))
    const height=origin+(end-origin)*along/length-game.field.elevation(other.x,other.d)
    return height>=0 && height<2.1+(other.jump||0)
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

const boundTime=1.65

// A nearby rifle's shot is the cue to move. Both fighters must have
// acquired the same contact themselves, with a clear view of each other.
function tryBound(game,a){
  const {clock,field,p}=game
  const {mind:m,target}=a
  const wing=m.wing
  if(!wing || wing.target!==target || wing.shotAt==null || wing.guardPoint || wing.stun>0) return
  const age=clock-wing.shotAt
  if(age<.12 || age>.5 || wing.shotAt<wing.mind.track.since || clock-a.shotAt<.9) return
  for(const mind of [m,wing.mind]){
    if(mind.pressure>.32 || clock<mind.retreatUntil || clock<mind.blockedUntil ||
        clock<mind.reloadUntil || clock<mind.pairAgainAt) return
  }
  if(distance(a,wing)>m.skill.voice || !field.visible(a,wing,1.55,1.55-duckDrop(wing))) return

  // Take the outside shoulder. Only consider two reachable strides,
  // reserving space for other fighters and favouring real firing cover.
  const heading=bearing(a,target)
  const offset=(a.x-wing.x)*Math.cos(heading)-(a.d-wing.d)*Math.sin(heading)
  const side=Math.sign(offset)||m.favor
  const height=target===p?p.y-.17:1.3-chestDrop(target)
  let flank,best=-Infinity
  for(const turn of [Math.PI/2,.84]){
    const yaw=heading+side*turn
    const pos=point(a.x+2.15*Math.sin(yaw),a.d+2.15*Math.cos(yaw))
    if(!field.open(pos.x,pos.d,.36) || !field.visible(a,pos,.22,.22,.34)) continue
    const crowd=crowding(game,a,pos)
    if(crowd>.5 || occupied(game,a,pos,target)) continue
    const lane=target===p?field.exposedPlayer(pos,p,rifleHeight):field.visible(pos,target,rifleHeight,height)
    if(!lane) continue
    const value=Number(firingCover(field,pos,target,height))-crowd
    if(value>best){
      best=value
      flank=pos
    }
  }
  if(!flank) return

  // Delay only the mover's shot. Leave time to plant and shoulder the
  // rifle, then stagger the pair if their next shots would coincide.
  a.cooldown=Math.max(a.cooldown,boundTime)
  if(Math.abs(a.cooldown-wing.cooldown)<.4) a.cooldown=wing.cooldown+.4
  m.step=flank
  a.waypoint=null
  m.boundAt=clock
  m.stepAt=clock+a.cooldown
  wing.mind.step=null
  wing.waypoint=null
  wing.mind.pinUntil=clock+1.3
  m.pairAgainAt=wing.mind.pairAgainAt=clock+4.8
}

const turns=[0,.84,-.84,Math.PI/2,-Math.PI/2,2.5,-2.5,Math.PI]
function chooseStep(game,a,b){
  const {field,clock,p}=game
  const m=a.mind
  // The pinning rifle can still duck, clear a blocked lane or retreat.
  if(clock<m.pinUntil && clock>=m.blockedUntil && clock>=m.retreatUntil && m.pressure<=.32){
    m.stepAt=m.pinUntil
    return
  }
  if(clock>=m.turnAt){
    m.favor=-m.favor
    m.turnAt=clock+2.4+3*m.roll()
  }
  const range=distance(a,b)
  const heading=bearing(a,b)
  const retreat=clock<m.retreatUntil
  const wing=m.wing
  // Split a pair across the target's sight line. A less experienced
  // soldier often stays with his file instead of taking the open flank.
  const split=wing?.target===b && range>5 && m.rank!=='officer' && m.bold*m.nerve<m.skill.flank
  if(split){
    const offset=(a.x-wing.x)*Math.cos(heading)-(a.d-wing.d)*Math.sin(heading)
    m.favor=Math.sign(offset)||m.favor
  }
  const ready=clamp(1-a.cooldown/2,0,1)
  const height=b===p?p.y-.17:1.3-chestDrop(b)
  const watchSights=a.side>0 && (p.aim>.25 || clock-p.shotAt<1.4)
  const nearby=neighbors(game,a)
  const policy=a.side>0?strideWeights.ally:strideWeights.enemy
  let best=-Infinity
  m.step=null
  for(const turn of turns){
    const stride=m.post && !retreat?.8+.45*m.roll():1.2+m.roll()
    const pos=point(a.x+stride*Math.sin(heading+turn),a.d+stride*Math.cos(heading+turn))
    if(!field.open(pos.x,pos.d,.36)||!field.visible(a,pos,.22,.22,.34)) continue
    const lane=b===p?field.exposedPlayer(pos,p,rifleHeight):field.visible(pos,b,rifleHeight,height)
    let value=score([
      range/24,(range-distance(pos,b))/stride,Math.sin(turn)*m.favor,
      Number(!!lane),Number(!field.visible(pos,b,.68,height)),
      crowding(game,a,pos),m.bold,m.pressure,ready,Number(a.side>0),1
    ])
    if(lane && firingCover(field,pos,b,height)) value+=1.1+1.6*m.pressure+.4*(1-m.bold)
    // The worst crossing matters even when the landing is clear. Bound
    // its influence so a crowd cannot drown out retreat or post orders.
    let risk=0
    for(const {other,look} of nearby){
      risk=Math.max(risk,strideCost(policy,a,pos,other,m.lastSeen,look))
    }
    value-=Math.min(4,risk)
    if(retreat){
      value-=4*Math.cos(turn)
      if(!lane) value+=3
      if(wing) value+=.5*(distance(a,wing)-distance(pos,wing))
    }else if(split){
      value+=2.2*Math.sin(turn)*m.favor+Math.cos(turn)
    }else if(m.rank==='officer' && range<13) value-=Math.cos(turn)
    if(m.post) value-=Math.max(0,distance(m.post,pos)-1.3)*2
    if(distance(pos,b)<1.6) value-=5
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

function react(game,a){
  const {clock}=game
  const m=a.mind
  if(m.pressure<.44 || clock<m.flinchAt) return
  m.flinchAt=clock+2.5
  m.stepAt=clock
  const shaken=m.pressure*m.nerve*m.skill.reaction
  a.cooldown=Math.max(a.cooldown,.23+.68*shaken)
  if(clock>=m.retreatAt && (clock<m.lossUntil || a.hp<48 || shaken>.86)){
    m.retreatUntil=clock+.87+.53*m.nerve
    m.retreatAt=clock+6
    a.cooldown=Math.max(a.cooldown,1.18)
  }
}

// A remembered shot can otherwise hold the rifle up after the road
// clears. A squad order still determines where the conversation happens.
function attendExchange(game,a,dt){
  if((a.role!=='mentor' && a.role!=='lee') || !campBeat(game)) return false
  const {p}=game
  a.mind.step=null
  if(!a.mind.post && distance(a,p)>=5){
    regroup(game,a,dt,p)
    return true
  }
  const other=a.role==='mentor'?game.tags.lee:game.tags.mentor
  const facing=bearing(a,p)
  const delta=bearing(a,other)-facing
  a.yaw=facing+.32*Math.atan2(Math.sin(delta),Math.cos(delta))
  return true
}

// Keep the assignment through loss of contact and while reloading.
// A move order temporarily overrides escort and sentry duties.
function holdPost(game,a,dt){
  const {clock}=game
  const {mind:m,target}=a
  const gap=distance(a,m.post)
  // Allow space to shoot around an obstruction before returning to
  // the exact mark. Sentries can use cover along their perimeter.
  const radius=target && m.post===a.guardPoint?2.6:target && m.blockedUntil>0?1.35:.48
  if(gap>radius && clock>=m.blockedUntil && (!target || (m.pressure<.42 && distance(a,target)>5))){
    if(a.fire<.62) game.walk(a,m.post,3.6,dt)
    m.watch=a.yaw
    return true
  }
  if(target) return false
  if(attendExchange(game,a,dt)) return true
  const lookout=clock<m.alertUntil?m.sound:clock<m.seenUntil?m.lastSeen:null
  const yaw=lookout?bearing(a,lookout):m.watch+1.2*Math.sin(clock*.63+a.seed)
  const turn=yaw-a.yaw
  a.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*2.4,dt*2.4)
  a.aim=lookout?.65:.15
  return true
}

export function maneuver(game,a,dt){
  const {p,clock}=game
  const m=a.mind??=recruit(a)
  m.skill=a.side>0?training.ally:training[game.difficulty]??training.resistance
  const hostile=a.side<0
  if(hostile){
    section(game,a)
    if(a.retreating && !(a.target===p && distance(a,p)<6.5)){
      if(clock>=m.decideAt) observe(game,a)
      fallBack(game,a,dt)
      return false
    }
  }
  const command=!hostile && !a.shelter && a.command?.until>clock
  const post=command?a.command:a.guardPoint
  if(post!==m.post){
    m.post=post
    m.watch=a.yaw
    m.step=null
    m.stepAt=clock
    a.waypoint=null
  }
  if(hostile && !m.rally) m.rally=a.rally||point(a.x,a.d)
  m.pressure=Math.max(0,m.pressure-dt*.51)
  react(game,a)
  if(takeCover(game,a,dt)) return false
  const looking=clock>=m.decideAt || (a.target && (!a.target.hp || a.target.hidden))
  if(looking) observe(game,a)
  const target=a.target
  if(game.mountain && !hostile && !m.shoulder && distance(p,a)<2.4){
    const x=a.x-p.x,d=a.d-p.d
    const vx=Math.sin(p.yaw),vd=Math.cos(p.yaw)
    if(x*vx+d*vd>0 && Math.abs(x*vd-d*vx)<.61) yieldLane(game,a,vx,vd)
  }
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
  // Sentries investigate nearby fire within a short radius of their post.
  // Once they see a threat they can use the same cover as a moving patrol.
  const responding=post && hostile && (target || clock<m.alertUntil || clock<m.seenUntil)
  if(post && !responding && holdPost(game,a,dt)) return false
  if(!post && a.escortSide){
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
    if(attendExchange(game,a,dt)) return false
    if(clock<m.retreatUntil) return false
    const search=clock<m.seenUntil?m.search:clock<m.alertUntil?m.sound:null
    if(search && responding && distance(a,post)>=7){
      a.aim=.7
      a.yaw=bearing(a,search)
    }else if(search && distance(a,search)>.5){
      game.walk(a,search,2.3,dt)
      if(hostile) a.aim=.55
    }
    else if(m.support && distance(a,m.support)>2.3) game.walk(a,m.support,3,dt)
    else regroup(game,a,dt,hostile?m.rally:p)
    return false
  }
  const range=distance(a,target)
  const behind=!hostile && distance(a,p)>10
  const reach=hostile?(m.rank==='officer'?22:16):24
  const retreat=clock<m.retreatUntil
  if(!post && !retreat && (behind || range>reach)){
    game.walk(a,behind?p:m.lastSeen,hostile?2.2:3.5,dt)
    m.step=null
    m.stepAt=clock
    return false
  }
  if(a.cooldown<=.18 && clock>=m.blockedUntil &&
      (occupied(game,a,a,target) || target===p && !game.field.exposedPlayer(a,p,rifleHeight))){
    m.blockedUntil=clock+.48*m.tempo
    m.stepAt=clock
  }
  const shifting=clock<m.blockedUntil
  if(looking && hostile && game.index>=4 && !post && range>7 && range<=16) tryBound(game,a)
  if(command && !shifting && !retreat) m.step=null
  else if(clock>=m.stepAt) chooseStep(game,a,target)
  const facing=a.yaw
  // Ease out of recoil, then shorten the last step before shouldering
  // the rifle. A fighter clearing a blocked lane keeps moving.
  if(m.step && a.fire<.62 && (shifting || retreat || a.cooldown>.38)){
    const recovery=clamp((.62-a.fire)/.62,0,1)
    const braking=shifting || retreat?1:clamp((a.cooldown-.38)/.2,0,1)
    const approach=clamp((distance(a,m.step)-.16)/.23,0,1)
    const speed=(1.32+.61*m.bold+.49*m.pressure)*m.tempo
    game.walk(a,m.step,speed*Math.min(recovery,braking,approach),dt)
  }
  const lead=leadTime(m,clock,range)
  const turn=Math.atan2(m.track.x+m.track.vx*lead-a.x,m.track.d+m.track.vd*lead-a.d)-facing
  const angle=Math.atan2(Math.sin(turn),Math.cos(turn))
  const limit=dt*6.4/m.tempo
  a.yaw=facing+clamp(angle,-limit,limit)
  const aligned=Math.abs(angle)<.14
  const raise=clamp((clock-m.track.since)/m.raiseTime,0,1)
  a.aim=clock<m.reloadUntil?.2:Math.min(a.walk||!aligned?.64:1,.24+.76*raise)
  if(hostile && clock<m.boundAt+boundTime){
    const settle=clamp((clock-m.boundAt-boundTime+.5)/.4,0,1)
    a.aim=Math.min(a.aim,.2+.8*settle)
  }
  return aligned && !shifting && !retreat
}
