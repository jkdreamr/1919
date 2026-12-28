import weights from './fighterWeights.json' with {type:'json'}
import strideWeights from './strideWeights.json' with {type:'json'}
import {strideCost} from './stride.js'
import {bearing,chestDrop,clamp,distance,duckDrop,point,random,rifleHeight} from './field.js'
import {credence,gunfire,observe} from './contacts.js'
import {findCover} from './cover.js'
import {leadTime} from './npcFire.js'
import {campBeat} from './acting.js'
import {inspect} from './dark.js'
import {routePast} from './attention.js'
import {bark,fallBack,gather,section,takeTurn,withhold} from './squads.js'
import {bandage,cornered,giveUp,haul} from './wounded.js'

const training={
  story:{spread:1.08,bead:.9,steady:.84,lead:.34,cycle:.85,reaction:1,voice:6,flank:.35},
  resistance:{spread:.78,bead:.66,steady:.86,lead:.7,cycle:.63,reaction:.72,voice:10,flank:.65},
  veteran:{spread:.72,bead:1,steady:1.07,lead:.95,cycle:1.25,reaction:1.1,voice:13,flank:.9},
  ally:{spread:.81,bead:1.4,steady:.8,lead:.88,cycle:.62,reaction:.9,voice:11,flank:.72}
}

// Whoever gives the orders. The view hangs a sabre on him for the same reason.
export const leads=a=>a.training?a.training==='officer':a.role==='general' || a.role==='officer' || a.side<0 && a.seed%9===0

// A shared movement model with private memory, preferences and timing per actor.
export function recruit(a){
  const roll=random(Math.imul(1931+a.seed,2654435761))
  const rank=a.training??(leads(a)?'officer':a.seed%4===0?'recruit':'regular')
  const nerve=rank==='officer'?.84:rank==='recruit'?1.25:1
  return {
    rank,nerve,home:point(a.x,a.d),goal:'duty',evidence:null,heardAt:-Infinity,alertUntil:0,lossUntil:0,retreatUntil:0,retreatAt:0,flinchAt:0,
    roll,lowUntil:0,restUntil:0,bold:roll(),favor:roll()<.5?-1:1,tempo:.76+.48*roll(),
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
// intended target never blocks the shot. Include civilians crossing the road,
// but nobody holds his fire for a prisoner who is running away.
function occupied(game,a,from,to){
  const dx=to.x-from.x,dd=to.d-from.d
  const length=dx*dx+dd*dd
  if(!length) return false
  function crossing(other){
    if(other===a || other===to || !other.hp || other.hidden || other.fugitive || other.side===-a.side) return false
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
  wing.mind.step=wing.mind.crawl=null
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

// How close to somebody a straight walk goes past.
function passes(who,from,to){
  const x=to.x-from.x,d=to.d-from.d
  const t=clamp(((who.x-from.x)*x+(who.d-from.d)*d)/(x*x+d*d||1),0,1)
  return Math.hypot(from.x+t*x-who.x,from.d+t*d-who.d)
}

// Between contacts, check different points around the player. Keep clear of
// the player's forward path and turn back toward the speaker during dialogue.
function regroup(game,a,dt,center){
  const {clock,field,p}=game
  const m=a.mind
  const hostile=a.side<0
  const calling=hostile && a.hurry
  // Once he has caught up he lets a few steps go by before he sets off again.
  const apart=distance(a,center)
  if(m.apart=apart>(m.apart || hostile?3.4:4.7)){
    game.walk(a,center,calling||(hostile?2.2:3.7),dt)
    m.step=null
    return
  }
  if(calling){
    a.duck=Math.min(1,(a.duck||0)+dt*6)
    turnTo(a,bearing(a,a.tip),dt,4)
    gather(game,a)
    return
  }
  // Nobody strolls about while rounds are going over. He gets down where he
  // is, unless somebody else is lying there already.
  const fight=!hostile && !game.speaker && gunfire(game,a)
  if(fight && !m.step && (clock<m.stepAt || crowding(game,a,a)<.5)){
    scan(game,a,dt,bearing(a,fight),.6)
    stayLow(game,a)
    a.aim=.5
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
      const path=hostile?0:.36*Math.cos(angle-p.yaw)+(passes(p,a,pos)<.95?2:0)
      const value=-crowding(game,a,pos)-path-.22*Math.abs(distance(a,pos)-1.8)
      if(value>best){
        best=value
        m.step=pos
      }
    }
    m.stepAt=clock+(m.step?2.7+2.8*m.roll():.38)
    a.waypoint=null
  }
  const gap=m.step && distance(a,m.step)
  if(gap>.2 && nearing(m,m.step,gap,clock,.8)) game.walk(a,m.step,1.12*m.tempo,dt)
  else{
    m.step=null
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

function turnTo(a,yaw,dt,rate=5){
  const delta=yaw-a.yaw
  a.yaw+=clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-dt*rate,dt*rate)
}

// The eyes go from one gap to the next and rest there. Nobody stares at the
// wall in front of him.
function scan(game,a,dt,center,spread,rate=2.4){
  const {clock,field}=game
  const m=a.mind
  if(clock>=(m.scanAt??0) || Math.cos(center-m.scanFrom)<.88){
    m.scanFrom=center
    m.scanAt=clock+1.3+2.1*m.roll()
    let best=-1
    for(let i=0;i<8;i++){
      const yaw=center+spread*(1+Math.max(0,i-3)*.6)*(2*m.roll()-1)
      const open=Math.min(9,field.ray(a.x,a.d,1.35,Math.sin(yaw),Math.cos(yaw),0,9))
      const value=open+2*m.roll()-i*.4
      if(value>best){
        best=value
        m.scan=yaw
      }
      if(i>2 && best>7) break
    }
  }
  turnTo(a,m.scan,dt,rate)
}

// False once he has been no nearer to the place for a while, because somebody
// is standing on it or in front of it.
function nearing(m,to,gap,clock,patience=.6){
  if(m.goingTo!==to) Object.assign(m,{goingTo:to,nearest:Infinity})
  if(gap<m.nearest-.2) Object.assign(m,{nearest:gap,nearestAt:clock})
  return clock-m.nearestAt<patience
}

// Nothing solid in reach and nobody in his sights. A man who hears the rounds
// goes down on one knee, and now and then puts his head up for a look.
function stayLow(game,a){
  const {clock}=game
  if(Math.sin(clock*1.3*a.mind.tempo+a.seed)<.62) a.mind.lowUntil=clock+.2
}

// Go round whoever is standing in the way instead of into them.
function steer(game,a,dest){
  if(routePast(game,a,dest,game.p)) return
  for(const b of game.people){
    if(b!==a && b.hp && !b.hidden && !b.walk && Math.abs(a.x-b.x)<1.7 && Math.abs(a.d-b.d)<1.7 && routePast(game,a,dest,b)) return
  }
}

// Walk there and notice when it isn't working. Someone in the way, a gate
// that has been shut and a corner that can't be rounded all look the same
// from inside: the ground has stopped going by.
function travel(game,a,dest,speed,dt){
  const {clock}=game
  const m=a.mind
  if(!m.legFrom || m.legTo!==dest || clock-m.legAt>1.2){
    m.legTo=dest
    m.legFrom=point(a.x,a.d)
    m.legAt=clock
  }else if(clock-m.legAt>.75){
    const stuck=distance(a,m.legFrom)<.3
    m.legFrom=point(a.x,a.d)
    m.legAt=clock
    m.blocks=stuck?(m.blocks||0)+1:0
    if(stuck){
      if(m.blocks>1){
        m.blocks=0
        m.legFrom=null
        return 'blocked'
      }
      // First try the other shoulder of whoever is standing there.
      const yaw=bearing(a,dest)+m.favor*1.3
      const aside=point(a.x+Math.sin(yaw),a.d+Math.cos(yaw))
      if(game.field.open(aside.x,aside.d,.36)){
        a.waypoint=aside
        a.pathTime=clock+.5
      }
      m.favor=-m.favor
    }
  }
  if(clock>=(m.steerAt||0)){
    m.steerAt=clock+.16
    steer(game,a,dest)
  }
  game.walk(a,dest,speed,dt)
  return 'moving'
}

// Orders from the section: go round, close in, or look where he was.
// A plan that can't be carried out is dropped, and the section thinks again.
function carryOut(game,a,dt){
  const {clock,field}=game
  const m=a.mind,task=m.order
  m.goal=task.goal
  const fail=()=>{
    m.order=null
    m.failed=task.goal
    m.failedAt=clock
    return false
  }
  if(clock>task.until) return fail()
  if(task.goal==='flank' || task.goal==='push'){
    if(m.pressure>.85 && a.hp<45) return fail()
    const goal=task.via??task
    if(distance(a,goal)<(task.via?1.6:.35)){
      if(task.via){
        task.via=null
        return true
      }
      m.order=null
      m.cover=task.cover??null
      m.settled=!!task.cover
      m.up=false
      m.downUntil=clock+.3
      m.checkAt=clock+1.4
      m.coverAt=clock+(task.cover?0:4)
      m.anchor={x:task.x,d:task.d,until:clock+9}
      m.decideAt=clock
      return false
    }
    if(travel(game,a,goal,(task.goal==='flank'?4.05:3.6)*(.93+.14*m.bold),dt)==='blocked'){
      if(!task.via) return fail()
      task.via=null
    }
    return true
  }
  // Looking for somebody. Any glimpse of him ends the search at once.
  if(a.target) return fail()
  const place=task.places[task.i]
  if(!place) return fail()
  a.aim=.62
  const lead=task.partner?.mind
  const waiting=task.trail && lead?.order?.places===undefined?false:task.trail && lead?.order?.i<task.i
  if(task.lookUntil){
    // Stand still and sweep the corners before moving on.
    turnTo(a,task.yaw+1.15*Math.sin((task.lookUntil-clock)*2.6)*m.favor,dt,3.2)
    if(clock<task.lookUntil || waiting) return true
    task.lookUntil=0
    task.i++
    return true
  }
  const near=task.trail?2.4:.7
  const arrived=distance(a,place)<near && (!task.trail || field.visible(a,place,1.4,.8))
  if(arrived || travel(game,a,place,task.goal==='probe'?2.1:2.45,dt)==='blocked'){
    if(arrived) inspect(game,a)
    task.lookUntil=clock+1+.5*m.roll()
    task.yaw=a.yaw
    m.decideAt=clock
  }
  return true
}

// How many of a side may be up out of cover at once to shoot at the player.
// The others stay down, load, and wait for the next gap.
const heads={story:4,resistance:5,veteran:3}
function gapFree(game,a){
  if(a.side>0) return true
  // Coming up only to wait for the others to finish gets a man killed.
  if((game.nextRound??0)-game.clock>.3) return false
  let up=0
  for(const b of game.people) if(b.side<0 && b.hp && b.mind?.up && b.mind.settled && !b.fled) up++
  return up<(heads[game.difficulty]??3)
}

// The moment after he fires is the safest one there is, and while he feeds a
// clip it is safer still. They can hear the shot. They have to see him load.
function bolting(game,a){
  const {p,clock}=game
  if(a.side>0 || a.mind.evidence?.kind!=='saw') return false
  return clock-p.shotAt>.05 && clock-p.shotAt<.3 || game.reload>0 && clock-a.mind.evidence.t<2.5 && distance(a,p)<30
}

// Behind something low he folds down and rises to fire over it. Behind
// something tall he steps out past the corner, levels the rifle, fires and
// steps back to work the bolt. Returns true while he is up and may shoot.
function holdCover(game,a,dt,threat){
  const {clock,field}=game
  const m=a.mind,{cover}=m
  const loading=m.reloadUntil>clock
  const pinned=m.pressure>.5
  const sees=!!a.target
  if(m.up){
    const fired=a.shotAt>m.upAt
    if(a.fire<.6 && (fired || loading || m.pressure>.62 || clock-m.upAt>(sees?3.2:.8+.6*m.bold))){
      m.up=false
      m.downAt=clock
      const rest=(.55+.65*(1-m.bold))*m.tempo*m.skill.cycle+(m.pressure>.3?1.15*m.pressure*m.nerve:0)
      m.downUntil=clock+rest*(a.vital?1.9:a.side>0?1:a.target===game.p?1.2:1.8)
      // He had a look and there was nobody. The next look can wait.
      m.looks=fired || sees?0:(m.looks||0)+1
      m.downUntil+=Math.min(3,m.looks)*(.5+.6*m.roll())+(cover.peek?.5+.7*m.roll():0)
      if(fired && clock>=m.pinUntil) shuffle(game,a,threat)
      if(pinned && m.roll()<.4) bark(game,a,'cover')
    }
  }else if(!loading && a.cooldown<.5 && gapFree(game,a) &&
      (clock>=(m.downUntil||0) && m.pressure<.42 || bolting(game,a) && m.pressure<.7 && clock-m.downAt>.5)){
    m.up=true
    m.upAt=clock
    m.decideAt=Math.min(m.decideAt,clock+.13)
  }
  if(m.crawl){
    // Along the foot of the wall, below the rim.
    const gap=distance(a,m.crawl)
    if(m.up || gap<.08) m.crawl=null
    else{
      const yaw=bearing(a,m.crawl),stride=Math.min(gap,dt*1.5)
      field.move(a,Math.sin(yaw)*stride,Math.cos(yaw)*stride)
      a.walk=.5
    }
  }
  if(cover.peek){
    const goal=m.up?cover.peek:cover
    const gap=distance(a,goal)
    if(gap>.05){
      const yaw=bearing(a,goal)
      const stride=Math.min(gap,dt*3.9)
      const x=a.x,d=a.d
      field.move(a,Math.sin(yaw)*stride,Math.cos(yaw)*stride)
      a.walk=dt?Math.min(1,Math.hypot(a.x-x,a.d-d)/(dt*2)):0
    }
    if(gap>.45 && m.up) m.upAt=Math.max(m.upAt,clock-.4)
  }
  turnTo(a,bearing(a,threat),dt,6.4/m.tempo)
  a.aim=m.up?.7:cover.low?.76:.35
  m.goal=loading?'load':m.up?'peek':pinned?'pinned':'cover'
  return m.up && (!cover.peek || distance(a,cover.peek)<.45) && (a.duck||0)<.35
}

// Nobody comes up twice in the same place if the wall is long enough.
function shuffle(game,a,threat){
  const m=a.mind,{field}=game
  const yaw=bearing(a,threat)
  if(m.cover.low) for(const step of [1.2,-1.2,.55,-.55]){
    const side=step*m.favor
    const pos=point(a.x+side*Math.cos(yaw),a.d-side*Math.sin(yaw))
    if(!field.open(pos.x,pos.d,.37) || !firingCover(field,pos,threat,1.35) ||
      !field.visible(a,pos,.25,.25,.34) || crowding(game,a,pos)>.6) continue
    m.crawl=pos
    m.cover={...m.cover,x:pos.x,d:pos.d}
    m.favor=Math.sign(side)
    return
  }
  // No room along this wall. After a few rounds from one spot they know
  // where he is, so it is time for another wall.
  m.cover.used=(m.cover.used||0)+1
  if(m.cover.used>1 && a.side<0) quit(m,game.clock)
}

// Leave a place and don't come straight back to it.
function quit(m,clock){
  m.stale={x:m.cover.x,d:m.cover.d,until:clock+8}
  leaveCover(m,clock)
}

function leaveCover(m,again){
  m.cover=m.crawl=null
  m.settled=m.up=false
  m.coverAt=again
}

// Something solid within a few steps, on the line between the two.
function shields(field,from,threat,depth){
  const dx=threat.x-from.x,dd=threat.d-from.d
  const length=Math.hypot(dx,dd)
  return field.ray(from.x,from.d,rifleHeight,dx/length,dd/length,0,depth)<depth
}

// A friend who has just got to a place stays there for a few breaths, unless
// the rounds land beside him. There is always a better wall somewhere.
const resting=(a,clock)=>a.side>0 && clock<a.mind.restUntil && a.mind.pressure<.35

// Caught in the open, find something solid before anything else.
function seekCover(game,a,threat,dt){
  const {clock,field,p}=game
  const m=a.mind
  const hostile=a.side<0
  if(m.cover){
    const {cover}=m
    if(!cover.here && !m.settled){
      if(distance(a,cover)<.3){
        m.settled=true
        m.up=false
        m.downUntil=clock+.3
        m.checkAt=clock+1.4
        m.stepAt=clock
        m.restUntil=clock+4
        a.waypoint=null
        return false
      }
      m.goal='cover'
      if(travel(game,a,cover,(a.vital?4.2:3.75)*(.92+.16*m.bold),dt)==='blocked') leaveCover(m,clock+1.2)
      return true
    }
    // The angle has changed. This wall no longer stands between them.
    if(clock>=m.checkAt){
      m.checkAt=clock+.9+.4*m.roll()
      const holds=cover.low?firingCover(field,a,threat,1.35):
        shields(field,cover,threat,2.4) && !shields(field,cover.peek,threat,3)
      const chased=hostile && range(a,threat)<5
      if((!holds || chased) && !resting(a,clock)) leaveCover(m,clock+.2)
    }
    return false
  }
  // He ran out to the side to get a shot. He takes it before he hides again.
  if(clock<(m.coverAt||0) || a.fire>.5 || clock<m.boundAt+boundTime+(m.boundAt>(a.shotAt??-9)?1.6:0) || clock<m.pinUntil) return false
  const gap=range(a,threat)
  if(gap<5.5 || resting(a,clock)) return false
  const stale=m.stale?.until>clock?m.stale:null
  if(!(stale && distance(a,stale)<1.4) && firingCover(field,a,threat,1.35)){
    m.cover={x:a.x,d:a.d,low:true,here:true}
    m.settled=m.up=true
    m.upAt=clock
    m.checkAt=clock+1.2
    return false
  }
  // Two of them drop where they are and shoot first, so the rest can run.
  if(hostile && a.target){
    if(m.base){
      if(a.shotAt>m.baseAt || clock-m.baseAt>2.4) m.base=false
      else return false
    }else if(!m.basedAt || clock-m.basedAt>14){
      const {members}=m.unit
      if(members.filter(b=>b.hp && b.mind.base).length<2){
        m.base=true
        m.baseAt=m.basedAt=clock
        return false
      }
    }
  }
  // One man looks for a wall per tick. The search is the expensive part.
  if(game.coverClock===clock) return false
  game.coverClock=clock
  const post=m.post
  const options=hostile?{reach:post?6:m.exposed?22:13,want:m.rank==='officer'?21:16.5,keep:7.5}:
    {reach:a.vital?11:7,want:a.vital?26:20,keep:a.vital?11:8}
  if(post){options.within=post;options.inside=hostile?5:2.6}
  else if(!hostile){options.within=p;options.inside=a.escortSide?8:11}
  options.clear=spot=>!(stale && distance(stale,spot)<2) && (hostile || !inFace(p,spot)) && !occupied(game,a,spot,threat)
  m.cover=findCover(game,a,{x:threat.x,d:threat.d,y:1.5},options)
  m.settled=m.up=false
  m.coverAt=clock+1.1+m.roll()
  // Nothing close. Next time look farther.
  m.exposed=!m.cover
  if(!m.cover) return false
  m.step=null
  a.waypoint=null
  if(distance(a,m.cover)>2) bark(game,a,'cover')
  return true
}
const range=distance

function react(game,a){
  const {clock}=game
  const m=a.mind
  if(m.pressure<.44 || clock<m.flinchAt) return
  m.flinchAt=clock+2.5
  m.stepAt=clock
  const shaken=m.pressure*m.nerve*m.skill.reaction
  a.cooldown=Math.max(a.cooldown,.15+.5*shaken)
  if(clock>=m.retreatAt && !(m.cover && m.settled) && (clock<m.lossUntil || a.hp<48 || shaken>.86)){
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

// He can hear the others fighting and sees nothing from where he is. Nobody
// stays behind a rock for that. He works forward to the next one that looks
// onto the place, no farther from his post than he was told.
function moveUp(game,a){
  const {clock}=game
  const {mind:m}=a
  const e=m.evidence && clock-m.evidence.t<6?m.evidence:gunfire(game,a)
  if(!e || clock<(m.upAt??0) || m.pressure>.3 || a.hp<50 || game.coverClock===clock || game.encounter?.struck==null) return
  if(distance(a,a.guardPoint)>1.6 || clock-(a.shotAt??-9)<5) return
  m.upAt=clock+2.5+3*m.roll()
  const range=distance(a,e)
  if(range<15) return
  const base=a.base??=point(a.guardPoint.x,a.guardPoint.d)
  game.coverClock=clock
  const spot=findCover(game,a,{x:e.x,d:e.d,y:1.5},{reach:13,want:Math.max(15,range-8),keep:12,closer:range+2,
    within:base,inside:a.roam,clear:s=>distance(a,s)>2 && !occupied(game,a,s,e)})
  if(spot) a.guardPoint=point(spot.x,spot.d)
}

// The player is shooting at somebody and all a man behind him can see is his
// back. Step out to where he can see it too, behind something if there is
// anything, and never across the muzzle.
function comeAbreast(game,a,dt,e){
  const {clock,p,field}=game
  const {mind:m}=a
  if(m.abreast){
    const gap=distance(a,m.abreast)
    const stopped=!nearing(m,m.abreast,gap,clock)
    if(gap<.3 || stopped || clock>m.abreast.until){
      m.abreastAt=clock+(gap<.3 || stopped?2.4:1)
      m.restUntil=clock+4
      m.abreast=null
      return false
    }
    m.goal='abreast'
    leaveCover(m,clock+.4)
    game.walk(a,m.abreast,3.9,dt)
    return true
  }
  if(!(game.forward || clock-p.shotAt<4) || clock<(m.abreastAt??0) || resting(a,clock) || m.pressure>.5 || game.coverClock===clock || field.visible(a,e,rifleHeight,1.2)) return false
  m.abreastAt=clock+.8
  game.coverClock=clock
  const yaw=bearing(p,e),side=Math.sign(a.escortSide||a.seed%2-.5)
  const spots=[]
  for(const out of [2.2,3.6,5.2,7]) for(const hand of [side,-side]) for(const ahead of game.forward?[3.4,1.6,0]:[0,1.6,-1.6]){
    const spot=point(p.x+hand*out*Math.cos(yaw)+ahead*Math.sin(yaw),p.d-hand*out*Math.sin(yaw)+ahead*Math.cos(yaw))
    if(!field.open(spot.x,spot.d,.4) || crowding(game,a,spot)>.6 || !field.visible(spot,e,rifleHeight,1.2)) continue
    spots.push([distance(a,spot)+.4*out-(firingCover(field,spot,e,1.35)?3:0),spot])
  }
  const best=spots.sort((u,v)=>u[0]-v[0])[0]?.[1]
  if(!best) return false
  a.waypoint=null
  m.abreast={...best,until:clock+3.5}
  return true
}

// Keep the assignment through loss of contact and while reloading.
// A move order temporarily overrides escort and sentry duties.
function holdPost(game,a,dt){
  const {clock}=game
  const {mind:m,target}=a
  // The wall he is shooting from is his post while there is somebody to shoot at.
  // With his head down he sees nobody, so what he saw a moment ago counts too.
  const lately=m.evidence?.kind==='saw' && clock-m.evidence.t<7
  if(m.cover && (target || lately) && distance(m.cover,m.post)<2.9) return false
  // Nobody left to hide from. He gets up and looks round.
  if(m.cover && !target) leaveCover(m,clock)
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
  const fight=lookout??gunfire(game,a)
  if(lookout) turnTo(a,bearing(a,lookout),dt,2.4)
  else scan(game,a,dt,fight?bearing(a,fight):m.watch,fight?.5:1.2)
  if(fight) stayLow(game,a)
  a.aim=lookout?.65:fight?.4:.15
  return true
}


// A civilian who picks up a rifle starts with the mind he had. Give him the
// rest of it here.
export function mindOf(a){
  return a.mind?.roll?a.mind:a.mind=recruit(a)
}

// Go to a companion on the ground, once it is quiet enough to kneel there.
export function tend(game,a,dt){
  const {clock,p}=game
  const m=a.mind
  if(m.aiding && (!m.aiding.downed || m.aiding.hidden)) m.aiding=null
  // Nobody has fired at him lately. Waiting for the whole road to go quiet
  // would mean waiting until the man is dead.
  const quiet=!game.fighting || game.covering || clock-(game.hostileShotAt??-9)>1.6 ||
    clock-(m.shotAtAt??-9)>2.5 && m.pressure<.2 && !(a.target && distance(a,a.target)<14)
  if(!m.aiding){
    if(clock<(m.aidAt||0)) return false
    m.aidAt=clock+.7
    if(!quiet || m.pressure>.3 || a.hp<30) return false
    const hurt=game.people.find(b=>b.downed && b.side>=0 && !b.hidden && b!==a && distance(a,b)<17 &&
      !game.people.some(c=>c!==a && c.hp && c.mind?.aiding===b))
    if(!hurt) return false
    m.aiding=hurt
    m.aidTime=0
    m.step=null
    leaveCover(m,clock)
    a.waypoint=null
    bark(game,a,'aid')
  }
  const hurt=m.aiding
  m.goal='aid'
  if(m.pressure>.62){
    // Not now. Try again when the rounds stop landing here.
    m.aiding=null
    m.aidAt=clock+2.5
    return false
  }
  if(distance(a,hurt)>1.05){
    a.duck=(a.duck||0)*Math.exp(-dt*12)
    if(travel(game,a,hurt,3.6,dt)==='blocked'){m.aiding=null;m.aidAt=clock+2}
    return true
  }
  a.duck=(a.duck||0)+(.86-(a.duck||0))*(1-Math.exp(-dt*7))
  turnTo(a,bearing(a,hurt),dt)
  m.aidTime+=dt
  hurt.tendedAt=clock
  if(m.aidTime>3.2){
    m.aiding=null
    m.aidAt=clock+3
    bandage(hurt)
  }
  return true
}

// Nobody fights with his back in the player's face or his rifle across it. He
// goes to the nearest place two metres off that is out of the middle.
const inFace=(p,spot)=>distance(p,spot)<2.2 && Math.cos(bearing(p,spot)-p.yaw)>.7
const muzzleAcross=(p,a,vx,vd)=>[.5,1.2].some(s=>{
  const x=a.x+s*Math.sin(a.yaw)-p.x,d=a.d+s*Math.cos(a.yaw)-p.d,ahead=x*vx+d*vd
  return ahead>0 && Math.abs(x*vd-d*vx)<.2*ahead
})
// Brushing past a friend who is firing: he takes the barrel down for a moment.
export function lowers(game,a){
  const {p,clock}=game,m=a.mind
  if(a.side<0 || distance(a,p)>2.6) return false
  if(clock>(m.loweredAt??-9)+5 && muzzleAcross(p,a,Math.sin(p.yaw),Math.cos(p.yaw))) m.loweredAt=clock
  return clock<(m.loweredAt??-9)+1.4
}
// How far somebody stands from the straight way between two places.
const offTrack=(b,from,to)=>{
  const x=to.x-from.x,d=to.d-from.d,k=clamp(((b.x-from.x)*x+(b.d-from.d)*d)/(x*x+d*d||1),0,1)
  return Math.hypot(b.x-from.x-k*x,b.d-from.d-k*d)
}
function giveRoom(game,a){
  const {p,clock,field}=game,m=a.mind
  const side=Math.sign(Math.sin(bearing(p,a)-p.yaw))||m.favor
  // Across his view only while he isn't looking down the barrel.
  for(const angle of [.95*side,1.35*side,...p.aim>.3?[]:[-.95*side]]) for(const far of [2.15,2.6]){
    const pos=point(p.x+far*Math.sin(p.yaw+angle),p.d+far*Math.cos(p.yaw+angle))
    if(!field.open(pos.x,pos.d) || !field.visible(a,pos,.2,.2,.339) || game.people.some(b=>b!==a && b.hp && !b.hidden && offTrack(b,a,pos)<.82) || a.target && occupied(game,a,pos,a.target)) continue
    Object.assign(m,{shoulder:pos,reactAt:clock+.1*m.tempo,yieldUntil:clock+.4+distance(a,pos)/1.9,stepAt:clock})
    leaveCover(m,clock+1)
    a.waypoint=null
    return true
  }
}

// Leave the player's sights and the way he is walking. In a doorway there is
// no shoulder to step onto, so go through it ahead of him.
function clearWay(game,a){
  const {p,clock}=game
  const x=a.x-p.x,d=a.d-p.d
  const range=Math.hypot(x,d)
  if(range>7 || clock<a.mind.yieldUntil) return
  const across=(vx,vd)=>x*vx+d*vd>0?Math.abs(x*vd-d*vx):Infinity
  const vx=Math.sin(p.yaw),vd=Math.cos(p.yaw)
  const aiming=p.aim>.3 && !game.speaker
  if(p.speed<.7 && !(a.duck>.5) && !game.hauling && (range<1.9 && across(vx,vd)<range*.75 || range<3.6 && a.target && muzzleAcross(p,a,vx,vd)) && giveRoom(game,a)) return
  if((aiming || range<2.4 && game.mountain) && across(vx,vd)<(aiming?.56:.61)) return yieldLane(game,a,vx,vd)
  if(p.speed>.7 && range<2.1){
    const yaw=game.lastDirection??p.yaw
    if(across(Math.sin(yaw),Math.cos(yaw))<.7) yieldLane(game,a,Math.sin(yaw),Math.cos(yaw))
  }
}

// Hold the rifle on the place somebody went out of sight. A man told to keep
// his head down fires at that place, and at nothing he can't see.
function watch(game,a,dt,e){
  const {clock,field}=game
  const m=a.mind
  turnTo(a,bearing(a,e)+(e.kind==='saw'?0:.35*Math.sin(clock*1.3+a.seed)),dt,e.kind==='saw'?5:3.4)
  a.aim=e.kind==='saw'?.82:.6
  m.goal=e.kind==='saw'?'watch':'listen'
  if(!m.cover && (a.side>0 || a.cooldown>.4)) stayLow(game,a)
  if(a.side>0 || e.kind!=='saw' || clock>=m.unit.suppressUntil && clock-e.t>2.4 || clock-e.t>6) return false
  const range=distance(a,e)
  if(range<5 || a.cooldown>0 || !field.visible(a,e,rifleHeight,1.2) || occupied(game,a,a,e)) return false
  if(Math.cos(bearing(a,e)-a.yaw)<.995 || !takeTurn(game)) return false
  m.goal='suppress'
  m.suppress={x:e.x,d:e.d,y:1.2}
  return true
}

const skillOf=(game,a)=>a.side>0?training.ally:training[game.difficulty]??training.resistance

// Eyes and nerves of somebody who has something else in his hands than a rifle.
export function keepWatch(game,a,dt){
  const m=mindOf(a)
  m.skill=skillOf(game,a)
  if(a.side<0) section(game,a)
  m.pressure=Math.max(0,m.pressure-dt*.51)
  if(game.clock>=m.decideAt || a.target && (!a.target.hp || a.target.hidden || a.target.downed)) observe(game,a)
  return m
}

export function maneuver(game,a,dt){
  const {p,clock}=game
  const m=mindOf(a)
  m.skill=skillOf(game,a)
  m.suppress=null
  const hostile=a.side<0
  const unit=hostile?section(game,a):null
  if(a.yielded || a.retreating && hostile && !a.hauls && cornered(game,a)) return giveUp(game,a,dt)
  if(a.hauls && haul(game,a,dt,fallBack)) return false
  if(a.retreating && hostile && !(a.target===p && distance(a,p)<6.5)){
    if(clock>=m.decideAt) observe(game,a)
    fallBack(game,a,dt)
    return false
  }
  const command=!hostile && !a.shelter && a.command?.until>clock
  const post=command?a.command:a.guardPoint
  if(post!==m.post){
    m.post=post
    m.watch=a.yaw
    m.step=null
    leaveCover(m,clock)
    m.stepAt=clock
    a.waypoint=null
  }
  if(hostile && !m.rally) m.rally=a.rally||point(a.x,a.d)
  m.pressure=Math.max(0,m.pressure-dt*.51)
  react(game,a)
  const down=m.cover?.low && m.settled && !m.up && !m.order
  if(!m.aiding){
    const low=down?1:clock<m.lowUntil?.62:0
    a.duck=(a.duck||0)+(low-(a.duck||0))*(1-Math.exp(-dt*(low?10:12)))
    if(!low && a.duck<.02) a.duck=0
  }
  // Nose in the dirt. What he last saw will have to do for a moment.
  const blind=down && clock-m.downAt<.8
  const looking=!blind && clock>=m.decideAt || (a.target && (!a.target.hp || a.target.hidden || a.target.downed))
  if(looking) observe(game,a)
  const target=a.target
  if(!hostile && !m.shoulder) clearWay(game,a)
  if(m.shoulder){
    if(clock<m.reactAt || a.fire>.62) return false
    const gap=distance(a,m.shoulder)
    if(clock<m.yieldUntil && gap>.045){
      m.goal='yield'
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
  if(hostile && m.order && carryOut(game,a,dt)) return false
  // One arm out, so that they all see which way.
  if(a.directs){
    if(clock-a.directs.at<1.25 && m.pressure<.6){
      turnTo(a,a.directs.yaw,dt,5)
      m.goal='direct'
      return false
    }
    a.directs=null
  }
  if(!hostile && !command && tend(game,a,dt)) return false
  // What he goes on: somebody in his sights, or the last good clue.
  const e=m.evidence
  // Men who were sent somewhere don't stop for a noise on the way there.
  const sent=hostile && a.rally && e?.kind!=='saw' && distance(a,m.rally)>3
  const fresh=e && !sent && clock-e.t<(e.kind==='saw'?7:4) && credence(e,clock)>.18
  // Sentries investigate nearby fire within a short radius of their post.
  // Once they see a threat they can use the same cover as a moving patrol.
  const responding=post && hostile && (target || clock<m.alertUntil || clock<m.seenUntil || fresh)
  if(a.roam && post===a.guardPoint && post && !target) moveUp(game,a)
  if(post && !responding && !(command && m.cover) && holdPost(game,a,dt)){
    m.goal=command?(a.command.target?'flank':a.command.advance?'advance':'hold'):'post'
    return false
  }
  if(!post && a.escortSide){
    const gap=distance(a,p)
    const leash=(m.cover || m.abreast) && fresh && p.speed<2?9.5:6.4
    // His place beside the player, by the way they are both walking.
    const yaw=game.lastDirection??p.yaw
    const flank=point(p.x+a.escortSide*1.55*Math.cos(yaw)-Math.sin(yaw),p.d-a.escortSide*1.55*Math.sin(yaw)-Math.cos(yaw))
    const goal=game.field.open(flank.x,flank.d) && game.field.visible(p,flank,.2,.2,.34)?flank:p
    if(gap>leash || m.catchingUp && gap>3.7 && distance(a,goal)>1.2){
      game.walk(a,goal,(gap>8?5.5:4.65)+.52*m.bold,dt)
      m.abreast=null
      m.goal='follow'
      m.catchingUp=true
      m.step=null
      leaveCover(m,clock)
      m.stepAt=clock
      return false
    }
    if(m.catchingUp){
      m.catchingUp=false
      a.waypoint=null
      m.decideAt=clock
    }
  }
  // Somebody running to where he was called doesn't stop to trade shots, unless
  // they are aimed at him or he has run into the enemy. The last few steps
  // into the lee of a house are always worth it.
  if(hostile && a.hurry && (distance(a,m.rally)<9?!(target && distance(a,target)<7):
      clock-(m.shotAtAt??-9)>3 && !(target && distance(a,target)<26))){
    regroup(game,a,dt,m.rally)
    leaveCover(m,clock)
    m.goal='run'
    return false
  }
  const retreat=clock<m.retreatUntil
  const threat=e?.kind==='saw' && fresh?e:target??(fresh?e:null)
  // Get behind something first. Shooting comes after.
  if(threat && !retreat && (!command || distance(a,post)<1.6) && (hostile || a.vital || game.encounter)){
    if(seekCover(game,a,threat,dt)) return false
    if(m.cover){
      const ready=holdCover(game,a,dt,threat)
      if(!target) return ready && fresh?watch(game,a,dt,e):false
      if(!ready) return false
    }
  }
  if(!target){
    if(m.cover && !fresh) leaveCover(m,clock)
    if(attendExchange(game,a,dt)) return false
    if(retreat) return false
    if(!hostile && (a.escortSide || game.forward) && fresh && comeAbreast(game,a,dt,e)) return false
    if(hostile && fresh) return watch(game,a,dt,e)
    if(hostile && clock<(m.watchUntil||0) && e){
      m.goal='watch'
      turnTo(a,bearing(a,e)+.5*Math.sin(clock*.9+a.seed),dt,3)
      a.aim=.5
      return false
    }
    if(!hostile && fresh && (m.cover || distance(a,p)<5)){
      watch(game,a,dt,e)
      return false
    }
    if(m.support && distance(a,m.support)>2.3 && (hostile || distance(a,p)<10)) game.walk(a,m.support,3,dt)
    else regroup(game,a,dt,hostile?m.anchor?.until>clock?m.anchor:m.rally:p)
    m.goal=hostile?'duty':'follow'
    return false
  }
  const range=distance(a,target)
  const gap=distance(a,p)
  const behind=!hostile && gap>10
  // Whoever goes with the player shoots from there. He doesn't run out to the
  // end of his leash and back again.
  const reach=hostile?34:gap<(a.escortSide?4.2:7)?24:Infinity
  m.goal=hostile && clock<unit.suppressUntil?'suppress':'fight'
  if(!post && !retreat && !m.cover && (behind || range>reach && !resting(a,clock) && (!hostile || clock-m.track.since>3))){
    game.walk(a,behind?p:m.lastSeen,hostile?2.6:3.5,dt)
    m.goal=behind?'follow':'close in'
    m.step=null
    m.stepAt=clock
    return false
  }
  if(a.cooldown<=.18 && clock>=m.blockedUntil &&
      (occupied(game,a,a,target) || target===p && !game.field.exposedPlayer(a,p,rifleHeight))){
    m.blockedUntil=clock+.48*m.tempo
    m.stepAt=clock
    // Somebody has settled in front of this wall. Give it up.
    if(m.cover && m.settled && !(m.cover.blocked=!m.cover.blocked)) quit(m,clock)
  }
  const shifting=clock<m.blockedUntil
  if(looking && hostile && game.index>=4 && !post && range>7 && range<=16) tryBound(game,a)
  const planted=m.cover && m.settled && !retreat
  if(command && !shifting && !retreat) m.step=null
  else if(planted) m.step=null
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
  // In the open he works the bolt on one knee.
  if(!a.walk && !m.cover && a.cooldown>1) stayLow(game,a)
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
  if(!aligned || shifting || retreat || a.cooldown>0) return false
  if(!hostile) return !withhold(game,a)
  return target!==p || takeTurn(game)
}
