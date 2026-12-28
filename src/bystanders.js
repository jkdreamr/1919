import {bearing,clamp,distance,point} from './field.js'
import {nearbySpots} from './cover.js'

// What people without a rifle do when the shooting starts. Nobody stands in a
// battle and watches it. It takes a moment to understand the noise; then they
// drop, look for something solid, run to it bent low and stay down until it
// has been quiet for a while. Children go where the nearest grown-up goes.
//
// They only go where feet can go, keep out of the line between the rifles and
// whoever the rifles are after, and move on when a soldier can see them.
const earshot=80,memory=6.5
const alarms=new WeakMap()
// The last shot too far away to run from and close enough to hear.
export function farShot(game,a){
  let last=null
  for(const s of alarm(game).shots.values()){
    const range=distance(a,s)
    if(game.clock-s.at<.3 && range>earshot && range<earshot*3 && !(last?.at>s.at)) last=s
  }
  return last
}
const roll=(a,n)=>{const v=Math.sin((a.seed||1)*12.9898+n*78.233)*43758.5453;return v-Math.floor(v)}
const small=a=>a.role==='child' || a.role==='sister' || a.small
const slow=a=>a.elder || a.activity==='elder' || a.activity==='halmoni' || a.wound>.3

function alarm(game){
  const {clock,p}=game
  let now=alarms.get(game)
  if(!now) alarms.set(game,now={clock:-1,shots:new Map(),hot:[]})
  if(now.clock===clock) return now
  now.clock=clock
  now.hot.length=0
  const heard=a=>{
    if(a.shotAt>clock-.12 && a.shotAt<=clock) now.shots.set(a,{at:clock,x:a.x,d:a.d,side:a===p?1:a.side})
  }
  heard(p)
  if(game.lastBlast) heard(game.lastBlast)
  for(const a of game.people){
    heard(a)
    if(a.side<0 && a.hp>0 && !a.hidden && !a.calm && !a.retreating && !a.captive) now.hot.push(a)
  }
  for(const [a,shot] of now.shots) if(clock-shot.at>memory || shot.at>clock) now.shots.delete(a)
  return now
}

// The nearest rifles that could hurt this person, or where the noise is.
function menace(game,a){
  const now=alarm(game),near=[]
  let shot=null
  for(const s of now.shots.values()){
    if(distance(a,s)<earshot && (!shot || s.side<shot.side || s.side===shot.side && distance(a,s)<distance(a,shot))) shot=s
  }
  for(const b of now.hot) if(distance(a,b)<(shot?earshot:42)) near.push(b)
  near.sort((u,v)=>distance(a,u)-distance(a,v))
  near.length=Math.min(near.length,3)
  if(!shot && !near.some(b=>distance(a,b)<9 || game.field.visible(b,a,1.5,1))) return null
  return near.length?near:shot?[shot]:null
}

// How far a place is from the line of fire.
function offLine(s,from,to){
  const x=to.x-from.x,d=to.d-from.d,l=x*x+d*d||1
  const t=clamp(((s.x-from.x)*x+(s.d-from.d)*d)/l,0,1)
  return Math.hypot(s.x-from.x-t*x,s.d-from.d-t*d)
}
const seenBy=(game,s,eyes)=>eyes.reduce((n,b)=>n+(game.field.visible(b,s,1.5,.62)?1:0),0)

function refuge(game,a,eyes){
  const {field,p}=game
  const others=[],marks=[p]
  for(const b of [...game.people,...game.locals??[]]){
    if(b===a || !b.hp || b.hidden) continue
    if(b.fright?.spot) others.push(b.fright.spot)
    else if(distance(a,b)<18 && !b.walk) others.push(b)
    if(b.side>0 && marks.length<3 && distance(a,b)<40) marks.push(b)
  }
  const reach=slow(a)?9:15
  const cost=s=>{
    const travel=distance(a,s)
    let value=travel*.55
    for(const b of eyes){
      const range=distance(b,s)
      // Toward the rifles is the wrong way, however good the wall is.
      if(range<9) value+=(9-range)*2
      value+=Math.max(0,distance(a,b)-range)*.8
    }
    for(const mark of marks) if(offLine(s,eyes[0],mark)<1.8) value+=5
    if(others.some(o=>Math.hypot(o.x-s.x,o.d-s.d)<.85)) value+=9
    return value
  }
  const list=[]
  for(const s of nearbySpots(field,a,reach)) if(field.open(s.x,s.d,.34)) list.push([cost(s),s])
  list.sort((u,v)=>u[0]-v[0])
  let best=null
  for(const [value,s] of list.slice(0,9)){
    const seen=seenBy(game,s,eyes)
    const score=value+seen*7
    if(!best || score<best.score) best={x:s.x,d:s.d,score,seen,solid:true}
    if(!seen) break
  }
  if(best && !best.seen) return best
  // Open ground. A dip or a corner will do, and otherwise he gets out of the
  // line of fire and presses himself into the dirt.
  const away=bearing(eyes[0],a)
  for(const turn of [0,.8,-.8,1.5,-1.5]) for(const far of [5,10]){
    const s=point(a.x+far*Math.sin(away+turn),a.d+far*Math.cos(away+turn))
    if(!field.open(s.x,s.d,.36) || !field.visible(a,s,.3,.3,.34)) continue
    const seen=seenBy(game,s,eyes),score=cost(s)+seen*7+1.5
    if(!best || score<best.score) best={...s,score,seen}
  }
  return best && best.score<seenBy(game,a,eyes)*7+(marks.some(m=>offLine(a,eyes[0],m)<1.8)?6:0)+3?best:{x:a.x,d:a.d,seen:1}
}

// Whoever has a job, a guide or somebody's arms round him keeps to that.
const spokenFor=a=>a.staged || a.carried || a.carriedBy || a.onCart || Math.abs(a.lift||0)>.05 || a.house || a.brave ||
  a.downed || a.down>.3 || a.march
// Tied hands, a soldier's fist in the collar, or somebody on a stretcher
// between two of them. All they can do is get down.
const held=(game,a)=>a.pose==='bear' || a.pose==='bearBack' || a.captive || a.hostage || game.scout===a && game.captive?.state!=='free'

// Runs a frightened person. True while the fright owns the feet.
export function takeFright(game,a,dt){
  const {clock}=game
  let {fright}=a
  if(fright && fright.at>clock+1) fright=a.fright=null
  if(!fright && clock<(a.easyUntil??0)) return false
  // Brave enough to stay, but not to stand there and be a target.
  if(a.brave && !a.path?.length && !a.dest && !a.onCart && !a.carried && !a.carriedBy && !a.pose && !(clock<a.lookUp)){
    a.lookUp=clock+.25
    if(menace(game,a)) a.duckUntil=clock+.6
  }
  const eyes=spokenFor(a)?null:fright && clock<fright.look?fright.eyes:menace(game,a)
  if(!eyes && !fright) return false
  if(spokenFor(a)){
    a.fright=null
    return false
  }
  if(held(game,a)){
    if(eyes) a.duckUntil=clock+.3
    return false
  }
  if(!fright){
    // Half the street needs a second to believe it.
    fright=a.fright={at:clock+.15+.75*roll(a,1),look:clock+.3,last:clock,eyes,spot:null,stay:6+4*roll(a,2)}
  }
  if(clock>=fright.look){
    fright.look=clock+.35+.2*roll(a,3)
    if(eyes) Object.assign(fright,{eyes,last:clock})
  }
  if(clock<fright.at) return false
  // Men who carry a rifle themselves take cover without losing their nerve.
  a.afraid=!['ally','mentor','lee','friend'].includes(a.role)
  // Somebody on the way out of here keeps going, bent low.
  if(a.path?.length || !game.ops && a.dest && distance(a,a.dest)>=.18){
    a.duckUntil=clock+.1
    fright.spot=null
    if(clock-fright.last>1.5) calm(a,clock)
    return false
  }
  a.working=false
  a.partner=null
  if(clock-fright.last>fright.stay){
    // A look round first. Then up, and back to where he was.
    fright.up??=clock
    if(clock-fright.up<1.3){
      face(a,bearing(a,fright.eyes[0]),dt,2.4)
      return true
    }
    calm(a,clock)
    return false
  }
  fright.up=undefined
  a.seated=false
  const child=small(a) && leader(game,a)
  if(child?.fright?.spot){
    // Tucked in on the far side of a grown-up.
    const from=child.fright.spot,yaw=bearing(fright.eyes[0],from),side=roll(a,4)<.5?-.5:.5
    const spot=point(from.x+.75*Math.sin(yaw)+side*Math.cos(yaw),from.d+.75*Math.cos(yaw)-side*Math.sin(yaw))
    fright.spot=game.field.open(spot.x,spot.d,.3)?spot:from
    fright.by??=clock+7
    if(clock>fright.by+3 && distance(a,fright.spot)>1.6) fright.by=clock+5,fright.gap=undefined
  }else if(!fright.spot || clock>fright.again && (fright.arrived || clock>fright.by)){
    const seen=fright.spot && seenBy(game,a,fright.eyes)
    if(!fright.spot || seen){
      const spot=refuge(game,a,fright.eyes)
      if(!fright.spot || distance(spot,a)>1.2) Object.assign(fright,{spot,arrived:false,gap:undefined,by:clock+2+distance(a,spot)/2.4})
    }
    // Once behind something he stays there, unless somebody comes round it.
    fright.again=clock+2.6+1.8*roll(a,5)
  }
  const {spot}=fright,gap=distance(a,spot)
  if(gap>(fright.arrived?1.1:.42) && clock<fright.by){
    if(fright.arrived) fright.gap=undefined
    fright.arrived=false
    // The first thing is always down. Then he runs.
    if(clock<fright.at+.45+.5*roll(a,6)){
      a.duckUntil=clock+.12
      return true
    }
    // Somebody or something is in the way. This is where he gets down then.
    if(!(gap>fright.gap-.25)) fright.gap=gap,fright.moved=clock
    if(clock-fright.moved<.6){
      game.walk(a,spot,slow(a)?2.3:small(a)?3.6:3.9+.7*roll(a,7),dt)
      return true
    }
    if(!child) fright.spot={x:a.x,d:a.d}
    fright.by=clock
  }
  fright.arrived=true
  a.duckUntil=clock+.3
  // Face the wall, not the guns. A child faces whoever holds it.
  if(child) face(a,bearing(a,child),dt,5)
  else face(a,bearing(a,fright.eyes[0])+(roll(a,8)-.5)*1.1,dt,3)
  return true
}
function leader(game,a){
  let best=null,range=9
  for(const b of [...game.people,...game.locals??[]]){
    if(b===a || b.side || !b.hp || b.hidden || small(b) || spokenFor(b) || held(game,b)) continue
    const gap=distance(a,b)
    if(gap<range) range=gap,best=b
  }
  return best
}
function calm(a,clock){
  a.fright=null
  a.afraid=false
  a.waypoint=null
  a.easyUntil=clock+.6
}
function face(a,yaw,dt,rate){
  const turn=Math.atan2(Math.sin(yaw-a.yaw),Math.cos(yaw-a.yaw))
  a.yaw+=clamp(turn,-dt*rate,dt*rate)
}
