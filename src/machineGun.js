import {bearing,chestDrop,clamp,distance,point} from './field.js'
import {keepWatch} from './fighters.js'
import {shootAlong} from './npcFire.js'
import {bark} from './squads.js'
import {able} from './wounded.js'

// One heavy machine gun on its tripod. It owns a strip of ground and nothing
// else: it can't look behind it, it swings slower than a man runs, and after
// thirty rounds somebody has to feed it. All three are there to be used.
//
//   carried   on the way, between two men
//   setting   the legs are being spread
//   up        serving
const strip=30
const boreHeight=.72
const seatBack=.86
const eyesBack={type3:.74,maxim:.86}
const settingTime=2.6
const pace={
  story:{swing:.19,rest:1.25,wound:.6},
  resistance:{swing:.26,rest:.85,wound:.85},
  veteran:{swing:.33,rest:.6,wound:.9}
}
const paceOf=game=>pace[game.difficulty]??pace.resistance
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const ahead=(from,yaw,far,side=0)=>point(from.x+far*Math.sin(yaw)+side*Math.cos(yaw),from.d+far*Math.cos(yaw)-side*Math.sin(yaw))

export function emplace(game,{x,d,yaw=0,arc=.75,side=-1,crew=[],kind=side<0?'type3':'maxim',strips=Infinity,rounds=strip,
  ready=false,out=false,broken=false,locked=false,jammed=false,handover=false,id}){
  const spot=point(x,d),lead=crew[0]
  const near=!lead || ready || distance(lead,spot)<2
  const gun={id,kind,x,d,yaw,arc,side,crew:[...crew],strips:strips??Infinity,rounds,out,broken,locked,jammed,handover,
    aim:yaw,pitch:0,spot,state:near?ready || !lead?'up':'setting':'carried',setAt:game.clock,feeding:0,heat:0,burst:false,
    left:0,next:0,restUntil:game.clock+1,focus:null,men:[],shotAt:-9,offset:0,recoil:0}
  if(gun.state==='carried') Object.assign(gun,{x:lead.x,d:lead.d,bearer:lead})
  for(const a of gun.crew) Object.assign(a,{gun,guardPoint:point(x,d)})
  ;(game.guns??=[]).push(gun)
  stand(game,gun)
  return gun
}
// Nobody walks through it. Fields are shared by every retry of a chapter, so
// the same place gets the same block back.
function stand(game,gun){
  const {field}=game
  const stands=field.gunStands??=new Map()
  for(const b of stands.values()) if(b.game!==game) b.destroyed=true
  if(gun.state!=='up') return
  const key=gun.x.toFixed(1)+' '+gun.d.toFixed(1)
  if(!stands.has(key)) stands.set(key,field.block(gun.x,gun.d,.42,.42,.6,false,'metal'))
  Object.assign(stands.get(key),{game,destroyed:false})
  field.grid.clear()
}

// More men for a gun that has lost its own.
export function relieve(gun,men){
  for(const a of men) Object.assign(a,{gun,guardPoint:point(gun.spot.x,gun.spot.d),waypoint:null})
  gun.crew.push(...men)
  gun.out=false
}

// Plain data. One that was still on its way goes on from where its crew is.
export const saveGuns=game=>(game.guns??[]).map(({state,id,kind,spot,yaw,arc,side,crew,strips,rounds,out,broken,locked,jammed,handover})=>({
  ready:state==='up',id,kind,x:spot.x,d:spot.d,yaw,arc,side,rounds,out,broken,locked,jammed,handover,strips:Number.isFinite(strips)?strips:null,
  crew:crew.filter(a=>a.gun && a.hp>0 && !a.downed).map(a=>game.people.indexOf(a))}))
export function restoreGuns(game,saved){
  for(const record of saved??[]) emplace(game,{...record,crew:record.crew.map(i=>game.people[i]).filter(Boolean)})
}

const seats=[[-seatBack,0],[-.3,-.62],[-2,.9]]
const clearing=.8             // from its middle to where a man can stand beside it
export const seatOf=(gun,i)=>ahead(gun,gun.aim,...seats[Math.min(i,2)])
export const muzzle=gun=>({...ahead(gun,gun.aim,.72),side:gun.side})

// ---- The people round it --------------------------------------------------
function leave(a){
  a.gun=null
  a.guardPoint=null
  a.waypoint=null
}
// True while the gun is his whole job.
export function serve(game,a,dt){
  const {gun}=a
  if(!gun) return false
  if(gun.out || a.retreating || a.yielded || a.spent){
    leave(a)
    return false
  }
  const i=gun.men.indexOf(a)
  if(i<0) return false
  const m=keepWatch(game,a,dt)
  if(a.retreating) return true
  if(gun.state==='carried') return carry(game,gun,a,i,dt)
  if(i>1 && !gun.feeding) return false
  // Somebody is upon them, where the gun can't turn. Rifles.
  if(a.side<0 && !i && gun.state==='up' && a.target && distance(a,a.target)<11 && Math.abs(wrap(bearing(gun,a.target)-gun.yaw))>gun.arc+.15){
    for(const b of gun.men) leave(b)
    silence(game,gun)
    return false
  }
  const seat=seatOf(gun,i),gap=distance(a,seat)
  if(gap>.9) game.walk(a,seat,3.4,dt)
  else if(gap>.03){
    const step=Math.min(gap,dt*1.6),yaw=bearing(a,seat)
    a.x+=step*Math.sin(yaw)
    a.d+=step*Math.cos(yaw)
  }
  if(gap<.9) a.yaw=i===1?gun.aim+1.1:gun.aim
  a.serving=gap<.9?(i===1?'loader':'gunner'):null
  // Rounds round his ears put his head down, and the gun is quiet as long.
  const low=gap<.9?(m.pressure>.72 || gun.state==='setting'?1:.62):0
  a.duck=(a.duck||0)+(low-(a.duck||0))*(1-Math.exp(-dt*8))
  m.goal=a.serving??'to the gun'
  return true
}
function carry(game,gun,a,i,dt){
  const {spot}=gun
  // Bent double for the last few metres, in full view of the other side.
  a.duck=(a.duck||0)+((distance(gun,spot)<8?.55:0)-(a.duck||0))*(1-Math.exp(-dt*8))
  if(!i){
    // Somebody else had it before. He has to get to where it was dropped.
    if(gun.bearer!==a){
      if(distance(a,gun)>.8) game.walk(a,gun,3.6,dt)
      else if(game.clock>=(gun.pickAt??0)) gun.bearer=a
      return true
    }
    a.x+=(gun.x+.62*Math.sin(gun.aim)-a.x)*Math.min(1,dt*6)
    a.d+=(gun.d+.62*Math.cos(gun.aim)-a.d)*Math.min(1,dt*6)
    game.walk(a,spot,gun.men.length>1?2.7:1.3,dt)
    if(a.walk){
      gun.aim+=clamp(wrap(a.yaw-gun.aim),-dt*2.5,dt*2.5)
      gun.x=a.x-.62*Math.sin(gun.aim)
      gun.d=a.d-.62*Math.cos(gun.aim)
    }
    if(distance(gun,spot)<1.1){
      Object.assign(gun,{x:spot.x,d:spot.d,state:'setting',setAt:game.clock})
      game.emit('lower',a)
    }
  }else{
    const place=i===1?ahead(gun,gun.aim,-.75):ahead(gun,gun.aim,-2.2,.7)
    if(distance(a,place)>.12) game.walk(a,place,i===1?3.1:3,dt)
  }
  return true
}

// ---- The gun --------------------------------------------------------------
function silence(game,gun){
  if(gun.out) return
  Object.assign(gun,{out:true,burst:false,left:0})
  game.emit('gunOut',gun)
  const near=game.people.filter(a=>a.side===-gun.side && able(a) && distance(a,game.p)<26).sort((a,b)=>distance(a,game.p)-distance(b,game.p))[0]
  if(near && gun.side<0) bark(game,near,'gunOut')
}
export function toppleGuns(game,spot,power=1){
  for(const gun of game.guns??[]){
    const range=distance(gun,spot)
    if(gun.broken || gun.state!=='up' || range>1.5*power) continue
    // It stands in its own way, so ask only as far as its legs.
    const reach=range>.4?1-.35/range:0
    if(reach && game.field.ray(spot.x,spot.d,spot.y,gun.x-spot.x,gun.d-spot.d,boreHeight-spot.y,reach)<reach) continue
    gun.broken=true
    if(game.manning===gun) game.manning=null
    silence(game,gun)
  }
}

// What it is laid on: where it was told, or what the gunner sees or has seen.
function laidOn(game,gun,a){
  if(gun.focus) return {...gun.focus,y:gun.focus.y??.9,seen:true}
  const b=a.target,e=a.mind.evidence
  if(b && b.hp>0) return {x:b.x,d:b.d,y:b===game.p?b.y-.42:1.1-chestDrop(b),seen:true,who:b}
  if(e?.kind==='saw' && game.clock-e.t<5) return {x:e.x,d:e.d,y:.8,seen:false}
}
export function gunsTick(game,dt,input){
  const {clock}=game
  for(const gun of game.guns??[]){
    gun.recoil*=Math.exp(-dt*22)
    gun.heat=Math.max(0,gun.heat-dt*.14)
    if(gun.broken) continue
    const before=gun.men[0]
    gun.men=gun.crew.filter(a=>a.gun===gun && able(a) && !a.retreating)
    const [first,second]=gun.men
    if(first!==before && before){
      // The next man has to get to it, and he isn't as good.
      gun.reliefUntil=clock+1.7
      gun.pickAt=clock+1.6
      Object.assign(gun,{second:true,burst:false,left:0})
    }
    if(gun.feeding && !gun.men.length && game.manning!==gun) gun.feeding=0
    if(gun.feeding){
      gun.feeding=Math.max(0,gun.feeding-dt)
      if(!gun.feeding) Object.assign(gun,{rounds:strip,restUntil:clock+.35})
    }
    if(game.manning!==gun){
      gun.trigger=false
      clearOf(game,gun,dt)
    }else{
      manned(game,gun,dt,input)
      continue
    }
    if(!first){
      if(gun.crew.length && gun.side<0) silence(game,gun)
      continue
    }
    if(gun.state==='setting' && distance(first,gun)<1.6){
      gun.aim+=clamp(wrap(gun.yaw-gun.aim),-dt*1.4,dt*1.4)
      if(clock-gun.setAt>settingTime){
        gun.state='up'
        gun.restUntil=clock+.5
        stand(game,gun)
        game.emit('gunReady',gun)
      }
    }
    if(gun.state==='up') work(game,gun,first,second,dt)
  }
}
function work(game,gun,a,mate,dt){
  const {clock}=game,m=a.mind,{swing,rest}=paceOf(game)
  if(!m?.skill) return
  const at=laidOn(game,gun,a)
  const slow=gun.second?.72:1
  const manned=distance(a,seatOf(gun,0))<.5 && clock>=(gun.reliefUntil??0) && !(a.stun>0)
  if(!at || !manned || gun.jammed || m.pressure>.72){
    gun.burst=false
    gun.left=0
    if(!at && manned) gun.aim+=clamp(wrap(gun.yaw+.7*gun.arc*Math.sin(clock*.23+gun.x)-gun.aim),-dt*.12,dt*.12)
    return
  }
  // The first burst at somebody new goes beside him and comes across.
  if(at.who && at.who!==gun.who || at.seen && clock-(gun.sawAt??-99)>6){
    gun.who=at.who
    gun.offset=(m.roll()<.5?-1:1)*(.1+.06*m.roll())
  }
  if(at.seen) gun.sawAt=clock
  gun.offset-=clamp(gun.offset,-dt*.075,dt*.075)
  const want=wrap(bearing(gun,at)-gun.yaw)
  const inside=Math.abs(want)<gun.arc+.02
  const goal=gun.yaw+clamp(want+gun.offset,-gun.arc,gun.arc)
  const rate=(gun.side<0?swing:.55)*slow
  gun.aim+=clamp(wrap(goal-gun.aim),-dt*rate,dt*rate)
  const range=distance(gun,at),field=game.field
  gun.pitch=Math.atan2(at.y-boreHeight+field.rise(gun,at),range)
  if(gun.feeding || !inside) return
  if(gun.rounds<=0){
    if(gun.strips<=0) return
    gun.strips--
    gun.burst=false
    gun.feeding=mate && distance(mate,seatOf(gun,1))<1?2.8:4.4
    game.emit('gunFeed',gun)
    return
  }
  if(!gun.left){
    gun.burst=false
    if(clock<gun.restUntil || Math.abs(wrap(goal-gun.aim))>.16 || clock-(gun.sawAt??-9)>4.5) return
    gun.left=Math.min(gun.rounds,5+Math.floor(5*m.roll()))
    gun.next=clock
    if(!gun.spoke){
      gun.spoke=true
      const friend=gun.side<0 && game.people.filter(b=>b.side>0 && able(b) && distance(b,game.p)<22).sort((b,c)=>distance(b,game.p)-distance(c,game.p))[0]
      if(friend) bark(game,friend,'gunUp')
    }
  }
  gun.burst=true
  while(gun.left && clock>=gun.next){
    gun.next+=.118/(gun.second?.9:1)
    const lateral=.011*Math.sin(clock*5.1)+.013*(m.roll()-m.roll())
    const height=(range*.012+.22)*(m.roll()-m.roll())
    if(!round(game,gun,gun.aim+lateral,range,height,a)){
      gun.left=0
      gun.restUntil=clock+.5
      break
    }
    if(!--gun.left) gun.restUntil=clock+(rest*(at.seen?1:1.7))*(.6+.8*m.roll())
  }
}
// One round down the bore. False when somebody who mustn't be hit is there.
function round(game,gun,yaw,range,height,shooter){
  const from=muzzle(gun),vx=Math.sin(yaw),vd=Math.cos(yaw),y=boreHeight+Math.tan(gun.pitch)*range+height
  const line={x:from.x+vx*range,d:from.d+vd*range,y:y+game.field.ground(from)}
  const end=shootAlong(game,{from,line,height:boreHeight,shooter,gun,wound:paceOf(game).wound})
  if(!end) return false
  gun.rounds--
  gun.shotAt=game.clock
  gun.recoil=1
  gun.heat+=.02
  game.emit('gun',gun,end)
  return true
}

// ---- The player behind it -------------------------------------------------
const usable=gun=>gun.state==='up' && !gun.broken && !gun.locked && !gun.jammed && (gun.rounds>0 || gun.strips>0) &&
  (gun.handover || !gun.men.length)
export function gunNear(game){
  const {p}=game
  if(!game.guns || p.hp<=0 || p.jump || game.handsBusy || game.arm || game.hauling || game.locked) return null
  return game.guns.find(gun=>usable(gun) && (distance(p,gun)<1.35 || distance(p,seatOf(gun,0))<1.15))??null
}
export function manGun(game){
  if(game.manning){
    game.manning=null
    return true
  }
  const gun=gunNear(game)
  if(!gun) return false
  for(const a of gun.men) leave(a)
  Object.assign(gun,{men:[],crew:[],side:1,out:false,second:false,left:0,burst:false})
  Object.assign(game,{manning:gun,reload:0,buffered:0,manAt:game.clock})
  game.emit('gunReady',gun)
  return true
}
// Round the gun to the seat, whichever side he took it from, and not through it.
function settle(p,gun,seat,dt,ease){
  const at=Math.atan2(p.x-gun.x,p.d-gun.d),turn=wrap(Math.atan2(seat.x-gun.x,seat.d-gun.d)-at)
  if(Math.abs(turn)>.5){
    const out=Math.max(clearing,distance(p,gun)),next=at+clamp(turn,-dt*5,dt*5)
    p.x+=(gun.x+out*Math.sin(next)-p.x)*Math.min(1,ease*3)
    p.d+=(gun.d+out*Math.cos(next)-p.d)*Math.min(1,ease*3)
  }else{
    p.x+=(seat.x-p.x)*ease
    p.d+=(seat.d-p.d)*ease
  }
}
// However he came to be so close to it, he can always get away from it.
function clearOf({p,field},gun,dt){
  if(Math.abs(p.x-gun.x)>=clearing || Math.abs(p.d-gun.d)>=clearing || gun.state!=='up' || field.open(p.x,p.d)) return
  const out=distance(p,gun)>.02?bearing(gun,p):gun.aim+Math.PI
  p.x+=2.4*dt*Math.sin(out)
  p.d+=2.4*dt*Math.cos(out)
}
// Down behind it, with only the sights to look over.
export function sitAtGun(game,dt,input){
  const {p,manning:gun}=game
  game.backing=input.forward<0?(game.backing||0)+dt:0
  if(game.backing>.35 || input.jump || p.hp<=0 || gun.broken){
    game.manning=null
    game.jumpHeld=!!input.jump
    return false
  }
  p.yaw=gun.yaw+clamp(wrap(p.yaw-gun.yaw),-gun.arc,gun.arc)
  p.pitch=clamp(p.pitch,-.3,.24)
  const lag=1-Math.exp(-dt*11)
  gun.aim+=wrap(p.yaw-gun.aim)*lag
  gun.pitch+=(p.pitch-gun.pitch)*lag
  const ease=1-Math.exp(-dt*9)
  settle(p,gun,ahead(gun,gun.aim,-eyesBack[gun.kind]),dt,ease)
  p.y+=(boreHeight+.19-p.y)*ease
  p.crouch+=(.9-p.crouch)*ease
  for(const key of ['sprint','walk','speed','slide','lean','cover','aim']) p[key]*=1-ease
  game.atCover=false
  return true
}
function manned(game,gun,dt,input){
  const {clock,p}=game
  const pulled=input.fire && !gun.trigger
  gun.trigger=!!input.fire
  gun.burst=false
  if(!input.fire) gun.run=0
  if(clock-game.manAt<.45) return
  if(gun.overheated && gun.heat<.45) gun.overheated=false
  if(gun.rounds<=0 && !gun.feeding){
    if(gun.strips>0){
      gun.strips--
      const helper=game.people.some(a=>a.side===1 && able(a) && distance(a,gun)<2.4)
      gun.feeding=helper?1.7:2.5
      game.emit('gunFeed',gun)
    }else if(pulled){
      gun.empty=true
      game.emit('dry')
      game.emit('gunEmpty',gun)
    }
    return
  }
  if(!input.fire || gun.feeding) return
  if(gun.overheated || gun.jammed){
    if(pulled) game.emit('dry')
    return
  }
  gun.burst=true
  if(clock<gun.next) return
  gun.next=Math.max(gun.next+.118,clock)
  // Short bursts stay where they are put. A long one wanders off.
  gun.run=Math.min(1,(gun.run||0)+.07)
  const loose=.004+.016*gun.run
  const jitter=()=>loose*(Math.random()-Math.random())
  const lay=gun.pitch
  gun.pitch=lay+jitter()+.004*gun.run
  const shot=round(game,gun,gun.aim+jitter(),90,0,p)
  gun.pitch=lay
  if(!shot){
    game.holdFireUntil=clock+.35
    return
  }
  Object.assign(p,{shotAt:clock,shotKind:'gun',brace:.55})
  p.pitch+=.0011*(1+gun.run)
  p.yaw+=jitter()*.35
  if(gun.heat>=1){
    gun.overheated=true
    game.emit('gunHot',gun)
  }
}
