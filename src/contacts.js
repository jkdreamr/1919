import {bearing,chestDrop,distance,duckDrop,point} from './field.js'
import {isDark,lit,noticed,seeThrough} from './dark.js'
import {recruit} from './fighters.js'
import {trackContact} from './npcFire.js'
import {bark,meeting} from './squads.js'

// What somebody goes on: kind is 'saw', 'heard' or 'told', with the place,
// the moment and how sure they are. Belief fades. A shout doesn't replace
// something a man has just seen for himself.
export const credence=(e,clock)=>e?e.confidence*Math.exp((e.t-clock)/9):0
export function believe(m,kind,spot,t,confidence){
  const e=m.evidence
  if(kind==='saw' && e?.kind==='saw'){
    // The same sighting carried on. This runs several times a second.
    e.x=spot.x
    e.d=spot.d
    e.t=t
    e.confidence=confidence
    e.vx=e.vd=0
    return
  }
  if(kind!=='saw' && credence(e,t)>confidence) return
  m.evidence={kind,x:spot.x,d:spot.d,t,confidence}
}

// A local call carries a position, never a live reference to an unseen
// opponent. Only first-hand observations can generate another call.
function listen(game,a){
  const {clock,field}=game
  const m=a.mind
  let call,nearest=Infinity
  m.support=null
  m.wing=null
  for(const mate of game.people){
    if(mate===a || mate.hidden || mate.side!==a.side) continue
    const gap=distance(a,mate)
    if(gap>18) continue
    if(!mate.hp || mate.downed){
      if(gap<7 && mate.down<1 && !mate.draggedBy && clock>=m.lossUntil && field.visible(a,mate,1.55,.9)){
        m.lossUntil=clock+3
        m.pressure=Math.max(m.pressure,.62)
        m.flinchAt=clock
        m.stepAt=clock
        bark(game,a,'down')
      }
      continue
    }
    if(gap<nearest && gap<8){
      m.wing=mate
      nearest=gap
    }
    // Somebody who is being shot at. A man who sits bandaged behind a wall
    // doesn't need the whole squad round him.
    if(a.side>0 && gap<9 && !mate.spent && (mate.stun>0 || mate.mind?.pressure>(mate.hp<50?.25:.7))) m.support=mate
    const report=mate.mind?.report
    if(!report || clock-report.t>1.8 || clock-report.t<.2 || report.t<=(call?.t??m.heardAt)) continue
    const range=m.skill.voice+(mate.mind.rank==='officer'?5:0)
    if(gap>range || gap>range*.55 && !field.visible(a,mate,1.55,1.55)) continue
    call=report
  }
  // Whoever stands beside the player looks where he is shooting.
  const {p}=game
  if(a.side>0 && p.shotEnd && clock-p.shotAt<1.6 && p.shotAt>(m.saidAt??-9) && distance(a,p)<15 && distance(p,p.shotEnd)>5){
    m.saidAt=p.shotAt
    m.sound=p.shotEnd
    believe(m,'told',p.shotEnd,clock,.75)
    m.alertUntil=clock+2.8
  }
  if(call){
    m.heardAt=call.t
    m.sound=call
    believe(m,'told',call,call.t,.8)
    m.alertUntil=clock+2.8
  }
}

function audible(game,a,b,range){
  const {clock,p}=game
  const m=a.mind
  const shot=clock-b.shotAt<.58
  const origin=shot && b.shotOrigin || b
  if(shot) range=distance(a,origin)
  const movement=b===p?b.speed*(1-b.crouch*.92):b.walk*2
  const radius=shot?38:movement*1.65
  if(range>radius || !shot && clock<m.footstepAt) return false
  const obscured=range>radius*.54 && !game.field.visible(a,origin,1.55,1.4)
  if(obscured && !shot) return false
  // A gunshot is one clue. It cannot follow the shooter around a wall.
  if(shot && b.shotAt<=m.heardAt) return false
  if(!shot && m.alertUntil>clock+1.4) return false
  if(shot) m.heardAt=b.shotAt
  else m.footstepAt=clock+.72
  const error=range*(obscured?.19:shot?.075:.16)
  m.sound=point(origin.x+error*(2*m.roll()-1),origin.d+error*(2*m.roll()-1))
  m.alertUntil=clock+(shot?3.8:1.5)
  believe(m,'heard',m.sound,clock,(shot?.7:.5)*(obscured?.7:1))
  if(shot && m.evidence.kind==='heard') m.evidence.shot=true
  return true
}

// The last rifle on the other side that he can hear from where he stands,
// whatever is in between. It says where the fight is and no more than that.
export function gunfire(game,a){
  const {clock,p}=game
  const last=game.gunfire?.[a.side<0?1:-1]
  const shot=a.side<0 && p.shotAt>(last?.at??-Infinity)?{x:p.x,d:p.d,at:p.shotAt}:last
  return shot && clock-shot.at<5 && clock>=shot.at && distance(a,shot)<130?shot:null
}

// Men a mission keeps waiting (a.held) are still men. A round past the ear,
// or a mate falling beside them, brings the whole group into the fight.
export function rouse(game,a,shooter){
  // Rounds that come down from across the valley are somebody else's fight.
  if(!shooter || distance(a,shooter)>45) return
  const group=a.unit
  for(const b of game.people){
    if(!b.held || b.waits || !b.hp || b.side!==a.side || b!==a && !(distance(a,b)<(group && b.unit===group?30:13))) continue
    b.held=false
    b.cooldown=Math.max(b.cooldown,.7+.3*(b.seed%3))
    b.duck=0
    b.yaw=bearing(b,shooter)
  }
}

// A round went past. The crack and the thump behind it say roughly where it
// came from, and that somebody there means him.
export function underFire(game,a,shooter){
  const {clock}=game
  const m=a.mind
  m.shotBy=shooter
  m.shotAtAt=clock
  if(a.target===shooter) return
  const from=shooter.shotOrigin??shooter
  const error=.07*distance(a,from)
  m.sound=point(from.x+error*(2*m.roll()-1),from.d+error*(2*m.roll()-1))
  m.alertUntil=clock+4
  believe(m,'heard',m.sound,clock,.85)
  if(m.evidence.kind==='heard') m.evidence.shot=true
  m.decideAt=Math.min(m.decideAt,clock+.22*m.tempo)
}

function loseContact(game,a){
  const m=a.mind
  // Remember which way they were going, not where they are now.
  if(m.track && m.evidence?.kind==='saw'){
    m.evidence.vx=m.track.vx
    m.evidence.vd=m.track.vd
  }
  m.track=null
  if(a.target?.hp && m.lastSeen) return
  // He is down. There is nobody there to look for.
  m.seenUntil=0
  if(m.evidence?.kind==='saw') m.evidence=null
}

export function observe(game,a){
  const {clock,field,p}=game
  const m=a.mind
  listen(game,a)
  if(clock>=m.glanceUntil) m.glance=null
  let best=Infinity
  let target=null
  const dark=isDark(game)
  function consider(b){
    // A coat on a stick is a man until somebody walks up to it.
    if(!b.hp || b.hidden || b.downed || b.spent || b.yielded || b.side!==-a.side && !(b.dummy && a.side<0 && !b.known)) return
    const range=distance(a,b)
    // Men who have thrown the fight away are left to go.
    if(b.retreating && a.side>0 && range>13) return
    const ordered=game.ordered===b && m.ordered===b || a.command?.target===b && a.command.until>clock
    const following=b===a.target || ordered
    const heard=!following && audible(game,a,b,range)
    const alerted=(heard || clock<m.alertUntil) && distance(b,m.sound)<4+range*.02
    // Past forty metres a man is only seen by somebody who knows where to look.
    if(range>(alerted || following?62:38)) return
    // On the way to a place he was sent to, only what is right in front of him.
    if(a.hurry && b!==p && range>11) return
    const facing=Math.cos(bearing(a,b)-a.yaw)
    if(!following && !alerted && facing<m.peripheral && range>1.6) return
    const quiet=b===p && p.crouch>.65 && p.speed<2
    let reach=quiet?19:34
    if(dark){
      // At night it depends on the light that falls on him. Someone already
      // seen is followed a little farther, and then he is gone.
      reach=Math.max(2.6,reach*Math.min(1.35,.2+.8*lit(game,b,a)))
      if(range>Math.max(5,reach*1.5)) return
    }
    if(!following && !alerted && range>reach) return
    if(b===p?!field.exposedPlayer(a,p):!field.visible(a,b,1.55-duckDrop(a),1.3-chestDrop(b))) return
    // Require a second look at an unannounced distant silhouette.
    if(!following && !alerted && range>21 && m.glance!==b){
      if(!m.glance || clock>=m.glanceUntil){
        m.glance=b
        m.glanceUntil=clock+.85
      }
      return
    }
    const threat=a.escortSide?distance(b,p)*.62+(b.target===p?-3:0):0
    const aid=m.support && b.target===m.support?7:0
    // Nobody singles out the man the story needs.
    const spare=b.vital?8:0
    // Sent to stop somebody at a certain place, they look for him there.
    const wanted=a.tip && distance(b,a.tip)<7?8:0
    const priority=range+threat+spare+(b===p?claim:0)-aid-(b===a.target?2.1:0)-b.fire*3-(b===p?1+m.bold:0)+m.roll()*1.6-(ordered?65:0)-wanted
    if(priority<best){
      best=priority
      target=b
    }
  }
  // In any real fight somebody has to answer the player, and not everybody
  // at once. Whoever is short of rifles on him turns that way.
  let claim=0
  if(a.side<0){
    let on=0
    for(const b of game.people) if(b!==a && b.side<0 && b.hp && b.target===p && !b.retreating) on++
    // With a squad up level with him there are others to answer as well.
    // On an open bank he is the one they can all see.
    const due=(game.forward?1:2)+(game.singled??0)
    claim=on<due?-9:on<due+1?-2:on>due+1?10:3
    // The man who is shooting at you comes first.
    if(clock-p.shotAt<2.5 && m.shotBy===p && clock-m.shotAtAt<4) claim-=10
  }
  for(const other of game.people) consider(other)
  // A mission can keep the player unnoticed while they read the scene.
  if(a.side<0 && !game.unseenBy?.(a)) consider(p)
  if(target!==a.target){
    if(!target) loseContact(game,a)
    else if(!a.target) bark(game,a,'contact')
    if(a.side<0){
      m.boundAt=-Infinity
      m.pinUntil=0
    }
    m.step=null
    m.blockedUntil=0
    m.stepAt=clock
    a.waypoint=null
    if(target){
      const turn=1-Math.cos(bearing(a,target)-a.yaw)
      const e=m.evidence
      // He was holding the rifle on this very spot. It takes less to fire.
      const waiting=e?.kind==='saw' && clock-e.t<7 && distance(e,target)<2.2
      const delay=(.44+.24*turn+.012*distance(a,target))*m.tempo*m.skill.reaction*m.nerve*(waiting?.3:1)
      m.raiseTime=delay
      a.cooldown=Math.max(a.cooldown,delay)
    }
  }
  a.target=target
  if(target?.dummy) seeThrough(game,a,target)
  if(!target && a.side<0 && game.lures?.length && !a.hurry){
    const bait=noticed(game,a)
    if(bait) believe(m,'heard',bait,clock,.65)
  }
  if(target){
    trackContact(game,a,target)
    m.lastSeen=point(target.x,target.d)
    m.seenUntil=clock+2.1+1.6*m.bold
    believe(m,'saw',target,clock,1)
    meeting(game)
    if(!m.report || clock-m.report.t>1.2){
      m.report={...m.lastSeen,t:clock}
    }
  }
  m.decideAt=clock+(.19+.14*m.roll())*m.tempo
}

// A man marching along a road looks where he is going. He notices the people
// in front of him, and the friend who falls beside him. From then on he knows
// about where they are, and he fights.
export function meets(game,a,range=42){
  const {clock,p,people,field}=game
  if(a.peerAt>clock) return false
  a.peerAt=clock+.3
  const near=[p,...people].filter(b=>(b===p || b.side>0 && !b.downed && !b.hidden) && b.hp>0 && distance(a,b)<range+20)
    .sort((b,c)=>distance(a,b)-distance(a,c))
  const seen=near.find(b=>distance(a,b)<range && field.visible(a,b,1.5,1.2))
  const hit=a.hp<100 || people.some(b=>b.side<0 && b!==a && (b.downed || !b.hp) && b.down<1 && distance(a,b)<12)
  const who=seen??(hit?near[0]:null)
  if(!who) return hit
  const m=a.mind??=recruit(a)
  m.sound=point(who.x,who.d)
  m.alertUntil=clock+6
  believe(m,seen?'saw':'heard',m.sound,clock,.9)
  return true
}
