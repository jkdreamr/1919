import {bearing,clamp,distance} from './field.js'
import {bark} from './squads.js'

// Arm's length. The player has the butt of his rifle, the soldier has fifteen
// inches of steel on the end of his, and each of them can see the other's
// coming if he looks.
const reach=1.9
const landsAt=.15,swingTime=.6
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))

export function strikeTarget(game,far=reach,wide=.8){
  const {p,field}=game
  let near=null,least=far
  for(const a of game.alive){
    const range=distance(p,a)
    if(a.hidden || range>=least || range>.4 && Math.abs(wrap(bearing(p,a)-p.yaw))>wide || !field.visible(p,a,1.2,.9)) continue
    least=range
    near=a
  }
  return near
}
// False when there is nobody to hit, so that the key can mean something else.
export function strikeOut(game){
  const {p}=game
  if(game.index<4 || p.hp<=0 || game.occupied || game.hauling || game.locked || !['long','short'].includes(game.kind) || !strikeTarget(game,2.3)) return false
  game.reload=game.buffered=0
  game.blow={at:game.clock,landed:false}
  game.strikes=(game.strikes??0)+1
  game.emit('swing',p)
  return true
}
export function blowTick(game){
  const {blow,clock,p}=game
  if(!blow) return
  const age=clock-blow.at
  if(!blow.landed && age>=landsAt){
    blow.landed=true
    const a=strikeTarget(game,2.15,.95)
    if(a){
      const caught=!!a.rush
      a.rush=a.lob=null
      const yaw=bearing(p,a)
      shove(game,a,.55*Math.sin(yaw),.55*Math.cos(yaw))
      game.damage(a,game.kind==='long'?55:40,{x:a.x,d:a.d,y:1.3,blunt:true},p)
      a.stun=Math.max(a.stun,caught?1.5:1)
      a.cooldown=Math.max(a.cooldown,1.6)
      if(a.mind) a.mind.rushAt=clock+3.5
      game.emit('butt',a)
    }
  }
  if(age>=swingTime) game.blow=null
}

// Nobody is somewhere else from one frame to the next, however hard he is hit.
export function shove(game,a,x,d,time=.24){
  (game.shoves??=[]).push({a,x,d,time,age:0})
}
export function shovesTick(game,dt){
  const {shoves}=game
  if(!shoves?.length) return
  const gone=k=>1-(1-k)*(1-k)
  for(let i=shoves.length-1;i>=0;i--){
    const s=shoves[i],before=gone(s.age/s.time)
    s.age=Math.min(s.time,s.age+dt)
    const part=gone(s.age/s.time)-before
    if(!s.a.hidden) game.field.move(s.a,s.x*part,s.d*part)
    if(s.age>=s.time) shoves.splice(i,1)
  }
}

const temper={story:{again:16,from:7,bold:.55,run:4.3,draw:.55},resistance:{again:9,from:9,bold:.35,run:4.75,draw:.44},veteran:{again:6,from:10,bold:.2,run:5.2,draw:.36}}
const temperOf=game=>temper[game.difficulty]??temper.resistance

// He goes in when the other man's rifle is open, or when there is no room
// left for anything else. One at a time, or nobody could answer it.
export function considerRush(game,a){
  const {p,clock,field}=game,m=a.mind
  if(a.target!==p || a.gun || clock<(game.nextRush??0) || clock<(m.rushAt??0)) return false
  m.rushAt=clock+.3
  const range=distance(a,p),t=temperOf(game)
  const helpless=game.reload>0 || game.kind && !game.ammo[game.kind] || game.binding || game.hauling
  if(m.pressure>.5 || a.hp<50 || a.stun>0 || m.reloadUntil>clock && range>3.2) return false
  if(!(range<3 || helpless && range<t.from && m.bold>t.bold) || Math.abs(field.rise(a,p))>1.2) return false
  // Straight at him, with nothing to climb and nobody of his own in between.
  if(!field.visible(a,p,.35,.35,.34)) return false
  if(game.people.some(b=>b!==a && b.hp>0 && !b.hidden && between(a,p,b))) return false
  a.rush={at:clock,phase:'set',near:range<3,yaw:a.yaw,draw:t.draw}
  a.waypoint=null
  game.nextRush=clock+t.again
  bark(game,a,'charge')
  return true
}
function between(a,p,b){
  const x=p.x-a.x,d=p.d-a.d,l=x*x+d*d||1
  const t=((b.x-a.x)*x+(b.d-a.d)*d)/l
  return t>.05 && t<.9 && Math.hypot(a.x+t*x-b.x,a.d+t*d-b.d)<.55
}

export function rushing(game,a,dt){
  const {rush,mind:m}=a
  if(!rush) return false
  const {p,clock,field}=game,t=temperOf(game)
  const age=clock-rush.at,range=distance(a,p)
  const stop=wait=>{
    a.rush=null
    m.rushAt=clock+wait
    m.stepAt=m.decideAt=clock
    return false
  }
  if(a.stun>0 || p.hp<=0 || a.retreating) return stop(4)
  a.duck=(a.duck||0)*Math.exp(-dt*12)
  m.goal='charge'
  Object.assign(m,{cover:null,settled:false,up:false,order:null,step:null})
  const next=phase=>Object.assign(rush,{phase,at:clock})
  if(rush.phase==='set'){
    a.yaw+=clamp(wrap(bearing(a,p)-a.yaw),-dt*7,dt*7)
    if(age>(rush.near?.32:.6)) next('run')
    return true
  }
  if(rush.phase==='run'){
    if(range<1.55){
      rush.yaw=bearing(a,p)
      next('thrust')
      return true
    }
    if(age>3 || range>13 || !field.visible(a,p,.35,.35,.3)) return stop(3)
    const x=a.x,d=a.d
    game.walk(a,p,t.run,dt)
    // Somebody or something has got in his way.
    rush.slow=Math.hypot(a.x-x,a.d-d)<dt*1.2?(rush.slow??0)+dt:0
    return rush.slow>.35?stop(3):true
  }
  // Back with the elbow, and then all of his weight behind it. He can't turn
  // any more once it has begun, and a step to the side is enough.
  a.yaw=rush.yaw
  if(age<t.draw) return true
  if(!rush.done){
    rush.done=true
    const lunge=Math.min(.55,Math.max(0,range-.9))
    shove(game,a,lunge*Math.sin(rush.yaw),lunge*Math.cos(rush.yaw),.12)
    const met=range-lunge<1.55 && Math.abs(wrap(bearing(a,p)-rush.yaw))<.42
    game.emit(met?'stab':'swing',a)
    if(met){
      shove(game,p,.3*Math.sin(rush.yaw),.3*Math.cos(rush.yaw))
      game.damage(p,game.difficulty==='veteran'?50:42,a,a)
      game.shoved={at:clock,yaw:rush.yaw,amount:.5}
    }
  }
  if(age<t.draw+1) return true
  if(range<1.9){
    rush.done=false
    rush.yaw=bearing(a,p)
    next('thrust')
    return true
  }
  return stop(2.5)
}
