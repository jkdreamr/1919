import {bearing,chestDrop,distance,point} from './field.js'
import {trackContact} from './npcFire.js'
import {bark} from './squads.js'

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
    if(!mate.hp){
      if(gap<7 && mate.down<1 && clock>=m.lossUntil && field.visible(a,mate,1.55,.9)){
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
    if(a.side>0 && gap<9 && (mate.hp<50 || mate.stun>0 || mate.mind?.pressure>.7)) m.support=mate
    const report=mate.mind?.report
    if(!report || clock-report.t>1.8 || clock-report.t<.2 || report.t<=(call?.t??m.heardAt)) continue
    const range=m.skill.voice+(mate.mind.rank==='officer'?5:0)
    if(gap>range || gap>range*.55 && !field.visible(a,mate,1.55,1.55)) continue
    call=report
  }
  if(call){
    m.heardAt=call.t
    m.sound=call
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
  return true
}

function loseContact(game,a){
  const m=a.mind
  m.track=null
  if(!a.target?.hp || !m.lastSeen){
    m.seenUntil=0
    m.search=null
    return
  }
  const yaw=bearing(a,m.lastSeen)
  const stride=m.favor*(1.3+1.7*m.bold)
  const flank=point(m.lastSeen.x+stride*Math.cos(yaw),m.lastSeen.d-stride*Math.sin(yaw))
  m.search=game.field.open(flank.x,flank.d,.4)?flank:m.lastSeen
}

export function observe(game,a){
  const {clock,field,p}=game
  const m=a.mind
  listen(game,a)
  if(clock>=m.glanceUntil) m.glance=null
  let best=Infinity
  let target=null
  function consider(b){
    if(!b.hp || b.hidden || b.downed || b.side!==-a.side) return
    const range=distance(a,b)
    // Men who have thrown the fight away are left to go.
    if(b.retreating && a.side>0 && range>13) return
    const ordered=game.ordered===b && m.ordered===b || a.command?.target===b && a.command.until>clock
    const following=b===a.target || ordered
    const heard=!following && audible(game,a,b,range)
    if(range>38) return
    const alerted=(heard || clock<m.alertUntil) && distance(b,m.sound)<4
    const facing=Math.cos(bearing(a,b)-a.yaw)
    if(!following && !alerted && facing<m.peripheral && range>1.6) return
    const quiet=b===p && p.crouch>.65 && p.speed<2
    if(!following && !alerted && range>(quiet?19:34)) return
    if(b===p?!field.exposedPlayer(a,p):!field.visible(a,b,1.55,1.3-chestDrop(b))) return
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
    const priority=range+threat-aid-(b===a.target?2.1:0)-b.fire*3-(b===p?1+m.bold:0)+m.roll()*1.6-(ordered?65:0)
    if(priority<best){
      best=priority
      target=b
    }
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
      const delay=(.44+.24*turn+.012*distance(a,target))*m.tempo*m.skill.reaction*m.nerve
      m.raiseTime=delay
      a.cooldown=Math.max(a.cooldown,delay)
    }
  }
  a.target=target
  if(target){
    trackContact(game,a,target)
    m.lastSeen=point(target.x,target.d)
    m.seenUntil=clock+2.1+1.6*m.bold
    if(!m.report || clock-m.report.t>1.2){
      m.report={...m.lastSeen,t:clock}
    }
  }
  m.decideAt=clock+(.19+.14*m.roll())*m.tempo
}
