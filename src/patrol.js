import {bearing,clamp,distance,rifleHeight} from './field.js'
import {districtAt} from './districts.js'

// Street patrols can threaten an unarmed player independently of battle waves.
export function patrol(game,dt){
  const {p,field,index}=game
  if(index!==0 && index!==1 && index!==3) return
  const office=districtAt(field,p)
  const restricted=office?.kind==='office' && p.d>office.d-6 && distance(p,office)<13
  const papers=game.papersVisible
  const village=index===0
  game.watched=false
  const march=game.panic!==undefined
  const safe=game.complete && ['gate','aid'].includes(game.objective.event) || !!game.ops?.beat?.truce
  const police=[...game.people,...game.locals].filter(a=>a.role==='enemy'||a.role==='soldier')
  let witness=null,nearest=Infinity
  for(const guard of police){
    guard.seesPlayer=false
    const range=distance(p,guard)
    if(safe||!guard.hp||guard.hidden||range>26) continue
    // A folded packet inside a coat is private. Only an exchange within
    // sight can draw the market patrol to the stall.
    const watching=village && game.carrying && range<10
    if(!watching && !restricted && !march) continue
    if(Math.cos(bearing(guard,p)-guard.yaw)<.22 || !field.exposedPlayer(guard,p)) continue
    if(watching){
      game.watched=true
      if(!papers && !restricted) continue
    }
    guard.seesPlayer=true
    if(range>nearest) continue
    nearest=range
    witness=guard
  }
  const alerted=game.pursuit>0
  if(witness){
    const rate=papers ? (p.crouch>.6?.8:2.1) : march ? 1.5 : .75
    game.suspicion=clamp(game.suspicion+dt*rate,0,1)
    if(game.suspicion===1){
      if(!alerted){
        if(!march) game.emit('whistle',witness)
        else{
          game.emit('panic',witness)
          game.nextVolley=Math.max(game.nextVolley||0,game.clock+.62)
        }
      }
      game.pursuit=4
      // Share the last sighting. Never pass the live player object to
      // pathfinding, which can hold on to the waypoint behind a wall.
      game.lastSighting={x:p.x,d:p.d}
    }
  }else{
    game.pursuit=safe?0:Math.max(0,game.pursuit-dt)
    if(!game.pursuit) game.suspicion=safe?0:Math.max(0,game.suspicion-dt*.85)
  }
  game.spotted=!!witness
  for(const guard of police){
    if(guard.ambient) guard.fire=Math.max(0,(guard.fire||0)-dt*6)
    const report=game.lastSighting
    const following=game.pursuit>0 && report && distance(guard,report)<29
    if(following && !guard.pursuing){
      guard.post??={x:guard.x,d:guard.d}
      guard.waypoint=null
    }
    guard.pursuing=following
    // A merchant can draw the sentry away, but a sighting takes priority.
    if(guard.diversion){
      const lure=guard.diversion
      if(following || guard.seesPlayer || safe || game.clock>=lure.until) guard.diversion=null
      else{
        const angle=bearing(guard,lure)-guard.yaw
        guard.yaw+=clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-dt*3.6,dt*3.6)
        if(distance(guard,lure)>2 && Math.cos(angle)>.7) game.walk(guard,lure,2.6,dt)
        continue
      }
    }
    if(!following && guard!==witness){
      guard.aim=0
      if(guard.post){
        if(!guard.returning){
          guard.returning=true
          guard.waypoint=null
        }
        if(distance(guard,guard.post)>.25) game.walk(guard,guard.post,2.2,dt)
        else guard.post=null
      }
      continue
    }
    guard.working=false
    guard.returning=false
    guard.walk=0
    if(following){
      if(!guard.seesPlayer){
        guard.aim=0
        if(distance(guard,report)>.65) game.walk(guard,report,2.85,dt)
        else guard.yaw+=Math.sin(game.clock*2+guard.seed)*dt*1.9
        continue
      }
      const range=distance(p,guard)
      if(range>4.55) game.walk(guard,report,3.15,dt)
      else{
        // A short side step while watching the player keeps a crowded line
        // from bunching up behind the first person to stop.
        const phase=game.clock*(.92+.16*Math.sin(guard.seed))+guard.seed*2.4
        const step=.59*Math.sin(phase)
        const angle=bearing(guard,p)
        const x=guard.x,d=guard.d
        field.move(guard,Math.cos(angle)*step*dt,-Math.sin(angle)*step*dt)
        guard.walk=dt?Math.min(.6,Math.hypot(guard.x-x,guard.d-d)/dt):0
      }
    }
    guard.yaw=bearing(guard,p)
    guard.aim=march?game.suspicion:0
  }
  if(!march||!witness||!game.pursuit||game.clock<game.nextVolley) return
  // The closest guard can see over a shoulder or a crate while his
  // muzzle is blocked. Another witness may have a clear angle.
  const ready=police.filter(guard=>guard.seesPlayer)
  ready.sort((a,b)=>distance(a,p)-distance(b,p))
  for(const guard of ready){
    const target=field.exposedPlayer(guard,p,rifleHeight)
    if(!target || !game.clearShot(target.x-guard.x,target.d-guard.d,target.y-rifleHeight,1,guard)) continue
    game.nextVolley=game.clock+1.85
    guard.fire=1
    guard.shotTarget=target
    game.emit('enemy',guard,target)
    game.warnBystanders(guard,target)
    game.damage(p,p.sprint>.5?14:22,guard)
    break
  }
}
