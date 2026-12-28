import {bearing,clamp,distance,point} from './field.js'

// Soldiers who have not noticed anybody yet. They walk a beat, look about
// them, and see a standing or running man long before one lying low.
export function noticing(game,dt){
  const {p,field}=game
  let most=0
  for(const a of game.people){
    if(a.side>=0 || !a.calm || !a.hp || a.hidden) continue
    if(game.phase?.overlooks?.(game,a)){
      a.wary=0
      continue
    }
    const range=distance(a,p)
    // Sitting beside somebody in the bushes is as hidden as anyone gets.
    const low=game.now.low?.28:p.crouch>.65?.52:1
    // Somebody with his eyes on his officer sees only what is under his nose.
    const reach=(a.rapt>game.clock?5.4:a.lantern?15:11.5)*low*(1+.35*p.sprint)*(game.phase.sight??1)
    const facing=Math.cos(bearing(a,p)-a.yaw)
    let rate=-.45
    if(range<reach && (facing>.15 || range<2.2) && field.exposedPlayer(a,p)) rate=1/(.35+range*.1*(low<1?1.5:1))
    else if(p.speed>4 && range<9) rate=.7
    const body=!a.found && game.people.find(b=>b.side<0 && !b.hp && distance(a,b)<7 && field.visible(a,b,1.5,.4))
    if(body) rate=Math.max(rate,.8)
    a.wary=clamp((a.wary||0)+rate*dt*game.difficultyScale,0,1)
    most=Math.max(most,a.wary)
    if(a.wary>=1) alarm(game,a)
  }
  game.wary=most
}

export function alarm(game,source,range=48){
  const roused=game.people.filter(a=>a.calm && a.hp && !a.hidden && distance(a,source)<=range)
  if(!roused.length) return
  for(const a of roused){
    Object.assign(a,{calm:false,beat:null,path:null,leaves:false,wary:0,cooldown:Math.max(a.cooldown,1.1+Math.random()*.8),
      rally:point(game.p.x,game.p.d)})
    if(a!==source) a.guardPoint=null
  }
  game.emit('patrol',source)
  game.phase.alarmed?.(game,source)
}

// Walk a list of points, then stop, or start over if it is a beat.
export function tread(game,a,dt){
  if(a.pause>game.clock){
    a.yaw+=Math.sin(game.clock*1.1+a.seed)*dt*.55
    return
  }
  const next=a.path[0]
  // Nobody can stand inside a rock, and nobody waits beside one for ever.
  if(!next.checked){
    const spot=game.field.nearest(next[0],next[1])
    next[0]=spot.x
    next[1]=spot.d
    next.checked=true
  }
  const [x,d,wait]=next
  if(Math.hypot(x-a.x,d-a.d)<.7){
    if(a.waitFor && a.path.length===1) return
    const done=a.path.shift()
    if(a.beat) a.path.push(done)
    if(wait) a.pause=game.clock+wait
    a.waypoint=null
    return
  }
  game.walk(a,point(x,d),a.speed||1.6,dt)
}
