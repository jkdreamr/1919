import {bearing,clamp,distance} from './field.js'
import {farShot} from './bystanders.js'
import {bark} from './squads.js'

// Ordinary people and the stranger in front of them. They mind being stared
// at, walked into and aimed at, and they stop and listen when somebody shoots
// a long way off. What the shooting does to them up close is in bystanders.js.
const wrap=turn=>Math.atan2(Math.sin(turn),Math.cos(turn))
const off=(from,to)=>Math.abs(wrap(bearing(from,to)-from.yaw))
function face(a,yaw,dt,rate=5){a.yaw+=clamp(wrap(yaw-a.yaw),-dt*rate,dt*rate)}

// Whoever has a part in a scene keeps his words for it, and nobody talks
// over somebody else's or gives away a man who is hiding.
const mayTalk=(game,a)=>!a.story && !a.key && !game.queue?.length && !game.fighting && !game.lesson && !game.ops?.stealth
const busy=a=>a.path?.length || a.dest || a.staged || a.carried || a.carriedBy || a.onCart || a.captive || a.hostage || a.seated || a.march ||
  a.pose && a.pose!=='palms' && a.pose!=='yield'

// Lets go of whatever this file has made him do.
function ease(a,m){
  if(!m.scared) return
  m.scared=false
  a.afraid=m.before
  if(a.pose==='palms' || a.pose==='yield') a.pose=null
}
// True while it owns his feet and which way he looks.
export function manners(game,a,dt){
  const {p,clock,field}=game
  if(a.side || !a.hp || a.hidden || a.down || a.fright || a.yielded || a.dummy) return false
  const m=a.manners??={gun:0,stare:0,bored:0,look:0,seen:false}
  const range=distance(a,p)
  const heard=farShot(game,a)
  if(heard && clock>(m.heard??0)){
    m.heard=clock+14
    m.listen={x:heard.x,d:heard.d,until:clock+2.2+.8*(a.seed%3)}
    a.duckUntil=clock+.45
    if(mayTalk(game,a)) bark(game,a,'shot')
  }
  if(range>9 && !m.scared && !m.listen) return false
  if(clock>=m.look){
    m.look=clock+.2
    m.seen=range<9 && field.visible(p,a,p.y,a.role==='child'?.9:1.3)
  }
  const facing=m.seen?off(p,a):9,still=busy(a)
  // The rifle is always in his hands. It is the sights that frighten people.
  const comrade=['ally','mentor','lee','friend'].includes(a.role)
  const aimed=p.aim>.6 && !comrade && game.kind && !game.held && !game.quiet && facing<Math.atan2(.32,range)+.02 && Math.abs(p.pitch)<.5
  m.gun=clamp(m.gun+(aimed?dt:-dt),0,3)
  if(m.gun>.4 || m.scared && m.gun>0){
    if(!m.scared && mayTalk(game,a)) bark(game,a,'gun')
    if(!m.scared) m.before=!!a.afraid
    m.scared=a.afraid=true
    m.gun=Math.max(m.gun,aimed?1.2:0)
    if(still) return false
    a.working=false
    face(a,bearing(a,p),dt)
    m.held=aimed?(m.held??0)+dt:0
    a.pose=m.held>2.4?'yield':'palms'
    // Back, out of reach, without turning round.
    if(a.pose==='palms' && range<3.6){
      const {x,d}=a,yaw=bearing(p,a)
      field.move(a,Math.sin(yaw)*.95*dt,Math.cos(yaw)*.95*dt)
      a.walk=dt?Math.min(.6,Math.hypot(a.x-x,a.d-d)/dt):0
    }
    return true
  }
  ease(a,m)
  if(a.bumped>clock-.1 && !(clock<m.sore)){
    m.sore=clock+4
    m.turn=clock+1.5
    if(mayTalk(game,a)) bark(game,a,'bump')
  }
  if(still) return m.listen=null,false
  if(clock<m.turn){
    face(a,bearing(a,p),dt,7)
    a.working=false
    return true
  }
  if(m.listen){
    if(clock>m.listen.until) m.listen=null
    else{
      face(a,bearing(a,m.listen),dt,3.5)
      a.working=false
      return true
    }
  }
  // Being looked at from close by, by somebody who doesn't say anything.
  const stared=facing<.16 && range<3 && p.speed<.3 && !game.queue?.length && !game.action && clock>m.bored
  m.stare=clamp(m.stare+(stared?dt:-dt*2),0,8)
  if(m.stare<2.4) return false
  a.working=false
  if(m.stare<6.2) face(a,bearing(a,p),dt,3)
  else face(a,bearing(a,p)+(a.seed%2?1.5:-1.5),dt,2.4)
  if(m.stare>3.2 && !m.asked && mayTalk(game,a)) m.asked=bark(game,a,'stare')
  if(m.stare>7.4) Object.assign(m,{stare:0,asked:false,bored:clock+25})
  return true
}
