import {distance,point,rifleHeight} from './field.js'
import {seatOf} from './machineGun.js'
import {inView} from './arrivals.js'
import {trail} from './rescue.js'
import {bark,hadEnough} from './squads.js'
import {unnamed} from './squadNames.js'

// What a rifle round does to a man, and who comes for him. It is the same
// round whoever fires it. The player, his friends and the soldiers all fall
// to it alike, and nobody is spared for being on the right side.

// One in three is killed or dropped where he stands. The rest take one more.
export const rifleHit=roll=>roll<.36?110:58

// Seconds until a man nobody comes for has bled out.
const bleeding={story:1.5,resistance:1,veteran:.8}
const dressTime=1.5
// On his feet, with his own two hands.
export const tyingTime=3.2

// People who are needed in a later chapter. They are hit like anybody and lie
// there like anybody, but they don't die of it.
const needed=a=>a.vital || a.side>0 && !!a.story && !a.mortal && a.vital!==false

// He would be dead now. Does he fall where he can still be helped?
export function falls(game,a,head){
  if(needed(a)) return true
  // The story has decided about this one.
  if(!a.side || a.spent || a.vital===false) return false
  if((a.side<0 || !a.name && !a.mortal) && (head || Math.random()<.55)) return false
  a.blood=(a.name?52:25)*(bleeding[game.difficulty]??1)
  return true
}

export function goDown(game,a){
  Object.assign(a,{downed:true,downedAt:game.clock,target:null,waypoint:null,alone:0})
  // Whatever counts on the soldiers can stop counting on this one.
  if(a.side<0) Object.assign(a,{retreating:true,held:false})
  letGo(a)
  callFor(game,a)
  closeUp(game,a)
}

// Whoever saw it says so.
function callFor(game,a){
  const near=game.people.filter(b=>b!==a && able(b) && b.side===a.side && distance(a,b)<18 && game.field.visible(a,b,1.2,1.5))
    .sort((b,c)=>distance(a,b)-distance(a,c))[0]
  if(near) bark(game,near,'down')
}

export const able=a=>a.hp>0 && !a.downed && !a.spent && !a.hidden && !a.fled

// A hole in the line. The nearest man who is only watching the rear takes it.
export function closeUp(game,a){
  const {guardPoint:gap}=a
  if(!gap || !unnamed(a) || a.thinned) return
  const front=game.alive.filter(b=>!b.held).sort((b,c)=>distance(gap,b)-distance(gap,c))[0]
  if(!front) return
  const range=distance(front,gap)
  const mate=game.people.filter(b=>able(b) && unnamed(b) && b.unit===a.unit && b.guardPoint && !b.command &&
    distance(front,b.guardPoint)>range+4 && distance(b,gap)<16).sort((b,c)=>distance(gap,b)-distance(gap,c))[0]
  if(mate) mate.guardPoint=point(gap.x+(mate.x>gap.x?.9:-.9),gap.d-.3)
}

// The same losses at which the soldiers have had enough. With nobody there to
// steady them, the last of a squad give up the open and hold from cover.
export function losingHeart(game,cover){
  if(game.clock<(game.heartAt??0)) return
  game.heartAt=game.clock+.7
  const squads=game.nerve??=new Map()
  for(const a of game.people){
    if(!unnamed(a) || a.hidden) continue
    const name=a.unit??'squad'
    if(!squads.has(name)) squads.set(name,{men:new Set()})
    squads.get(name).men.add(a)
  }
  for(const squad of squads.values()){
    squad.size=squad.men.size
    const left=[...squad.men].filter(able)
    if(!hadEnough(squad,left.length,game.clock)) continue
    for(const a of left){
      if(a.thinned || !a.mind || game.people.some(b=>needed(b) && able(b) && b.side>0 && distance(a,b)<9)) continue
      const threat=a.target??(a.mind.evidence?.kind==='saw' && a.mind.evidence)
      if(!threat || a.mind.pressure<.3) continue
      a.thinned=true
      const back=cover(game,a,threat,{reach:16,want:distance(a,threat)+6,keep:9})
      if(back) a.guardPoint=point(back.x,back.d)
    }
  }
}

// The soldiers don't leave their wounded either, if they can help it. One man
// goes back, gets him by the collar, and both of them are out of this.
export function fetch(game,unit,left){
  const {clock}=game
  if(clock<(unit.fetchAt??0)) return
  unit.fetchAt=clock+1.2
  const {members}=unit
  if(members.some(a=>a.hauls)) return
  for(const hurt of members){
    if(!hurt.downed || !hurt.hp || hurt.hidden || hurt.draggedBy) continue
    const mate=left.filter(a=>a.mind.rank!=='officer' && !a.yielded && a.mind.pressure<.6 && !a.mind.order && distance(a,hurt)<(a.guardPoint?9:17))
      .sort((a,b)=>distance(a,hurt)-distance(b,hurt))[0]
    if(!mate) continue
    Object.assign(mate,{hauls:hurt,haulUntil:clock+9,waypoint:null})
    bark(game,mate,'aid')
    return
  }
}
// The man on his way there, and then walking backwards with the weight of him.
export function haul(game,a,dt,leave){
  const {hauls:hurt,mind:m}=a
  const {clock}=game
  if(!hurt.hp || !hurt.downed || hurt.hidden || hurt.draggedBy && hurt.draggedBy!==a) return letGo(a)
  if(!a.dragging){
    if(clock>a.haulUntil || m.pressure>.8) return letGo(a)
    m.goal='fetch'
    a.duck=(a.duck||0)*Math.exp(-dt*12)
    if(distance(a,hurt)>1.05){
      game.walk(a,hurt,3.9,dt)
      return true
    }
    Object.assign(a,{dragging:hurt,retreating:true,relieved:true,target:null,waypoint:null})
    Object.assign(hurt,{draggedBy:a,down:0})
    game.emit('grasp',hurt)
  }
  const {x,d}=a
  leave(game,a,dt)
  a.walk=dt?Math.hypot(a.x-x,a.d-d)/dt:0
  trail(game.field,a,hurt)
  if(a.fled) Object.assign(hurt,{fled:true,hidden:true})
  return true
}
export function letGo(a){
  if(a.dragging) Object.assign(a.dragging,{draggedBy:null,down:1})
  a.hauls=a.dragging=null
  a.waypoint=null
  return false
}

// Running, and somebody has caught up with him. About half of them have had
// enough by then: rifle down, hands up, and nobody shoots him for it.
const stubborn={story:.3,resistance:.45,veteran:.65}
export function cornered(game,a){
  const {p,field}=game
  const near=b=>distance(a,b)<8 && field.visible(a,b,1.4,1.2)
  if(a.mind.stands || !near(p) && !game.people.some(b=>b.side>0 && able(b) && near(b))) return false
  if(a.mind.roll()<(stubborn[game.difficulty]??.45)){
    a.mind.stands=true
    return false
  }
  Object.assign(a,{yielded:true,pose:'yield',target:null,waypoint:null,duck:0})
  a.mind.goal='yield'
  return true
}
export function giveUp(game,a,dt){
  a.target=null
  // He gets up and goes once nobody is there to see it.
  if(distance(a,game.p)>25 && !inView(game,a)) a.fled=a.hidden=true
  return false
}

// On the ground. He holds the wound himself for as long as he can.
export function lie(game,a,dt){
  const {clock}=game
  if(a.draggedBy){
    if(a.draggedBy.hp && !a.draggedBy.downed) return
    a.draggedBy=null
    a.down=1
  }
  if(a.down<1) stagger(game,a,dt)
  a.down=Math.min(1,a.down+dt*1.8)
  const tended=clock-(a.tendedAt??-9)<.25
  if(a.blood!=null){
    if(!tended) a.blood=Math.max(0,a.blood-dt)
    if(a.blood) return
    Object.assign(a,{hp:0,downed:false})
    if(a.side<0) return
    game.emit('grief',a)
    callFor(game,a)
    return
  }
  // It has been quiet a long time and there is nobody left to come. He ties
  // it off with his own teeth and gets up.
  if(tended || clock-(game.hostileShotAt??-99)<9 || clock<(a.lookAt??0)) return
  a.lookAt=clock+1
  a.alone=game.alive.some(b=>!b.held && !b.retreating && distance(a,b)<32) || distance(a,game.p)<3?0:(a.alone||0)+1
  if(a.alone>16) bandage(a)
}

export function hitAgain(game,a,amount){
  if(a.blood==null) return
  a.blood=Math.max(.01,a.blood-amount*.3)
}

// Bandaged. A rifleman is done with fighting for today: he gets himself
// behind something and sits down there, unless there is nobody left there to
// fetch him. The others only until they have their breath back.
export function limp(game,a,dt){
  if(a.down){
    a.down=Math.max(0,a.down-dt*.9)
    return
  }
  if(a.mending){
    a.mending=Math.max(0,a.mending-dt)
    if(!a.mending || a.guardPoint==null && distance(a,game.p)>16){
      Object.assign(a,{mending:0,haven:null,waypoint:null})
      return
    }
  }
  if(a.seated) return
  a.haven??=haven(game,a)
  a.limping=(a.limping||0)+dt
  if(distance(a,a.haven)<.5 || a.limping>22){
    if(a.spent) a.seated=true
    else a.duck=.86
    return
  }
  a.duck=.35
  game.walk(a,a.haven,a.spent?1.5:2.6,dt)
}
function haven(game,a){
  const {field}=game
  const foes=game.alive.filter(b=>!b.held).sort((b,c)=>distance(a,b)-distance(a,c)).slice(0,6)
  let best=point(a.x,a.d),least=Infinity
  for(const reach of [0,3,6,10,14]) for(let i=0;i<(reach?10:1);i++){
    const angle=i*Math.PI/5+reach
    const x=a.x+reach*Math.sin(angle),d=a.d+reach*Math.cos(angle)
    if(!field.open(x,d,.4)) continue
    const spot=point(x,d)
    const cost=reach+5*foes.filter(b=>field.visible(b,spot,rifleHeight,.7)).length-(foes[0]?.3*distance(foes[0],spot):0)
    if(cost>=least || reach && !field.visible(a,spot,.3,.3,.3) && distance(field.route(a,spot),a)<.1) continue
    least=cost
    best=spot
  }
  return best
}

// Kneel beside whoever is bleeding and hold the key. Any other use of the key
// that is already on offer comes first.
function within(game){
  const {p}=game
  if(p.hp<=0 || game.hauling || game.vault || game.offer || game.action || game.near && game.canInteract!==false || game.closeToBonus) return null
  let best=null
  for(const a of game.people) if(a.downed && a.hp && !a.hidden && a.side>=0 && !a.lying && (!best || distance(p,a)<distance(p,best)) && game.canAid(a)) best=a
  return best
}
export function dress(game,dt,input){
  const a=game.patient=within(game)
  if(!input.interact) game.handsOff=true
  if(!a || !input.interact || input.fire || !game.handsOff && !game.binding){
    game.binding=0
    return
  }
  a.tendedAt=game.clock
  game.binding=Math.min(1,game.binding+dt/dressTime)
  if(game.binding<1) return
  game.binding=0
  game.handsOff=false
  game.helped=(game.helped||0)+1
  bandage(a)
  game.emit('ready')
}

export function bandage(a,hp=45){
  if(a.downed) Object.assign(a,dressed(a,hp))
}
function dressed(a,hp){
  const spent=unnamed(a) && !a.mortal && !a.onward
  return {downed:false,rising:!spent,spent,bandaged:true,impact:null,blood:null,alone:0,seated:false,haven:null,limping:0,mending:spent?0:9,
    hp:Math.max(a.hp,spent?30:hp),cooldown:Math.max(a.cooldown,1.6)}
}

// Nobody comes to lie exactly on top of somebody else, or where the next man
// has to sit to serve a gun. He staggers clear while he falls.
export function stagger(game,a,dt){
  a.lies??=clearOf(game,a)
  if(!a.lies) return
  const gap=distance(a,a.lies),step=Math.min(gap,dt*2.6)
  if(gap<.02) return void (a.lies=false)
  a.x+=(a.lies.x-a.x)/gap*step
  a.d+=(a.lies.d-a.d)/gap*step
}
function clearOf(game,a){
  // Somebody the story knows falls where the story wants him.
  if(a.side>0 && !unnamed(a)) return false
  const {field,people}=game
  const others=people.filter(b=>b!==a && !b.hidden && (!b.hp || b.downed) && distance(a,b)<2.4).map(b=>b.lies||b)
  const seats=(game.guns??[]).filter(gun=>!gun.broken && distance(a,gun)<3).map(gun=>({...seatOf(gun,0),wide:.35}))
  const room=at=>[...others,...seats].reduce((least,b)=>Math.min(least,distance(at,b)-(b.wide??0)),.95)
  const here=room(a)
  if(here>.6) return false
  let best=a,score=here
  for(const far of [.45,.8,1.15]) for(let i=0;i<12;i++){
    const angle=i*Math.PI/6+a.yaw,at=point(a.x+far*Math.sin(angle),a.d+far*Math.cos(angle))
    const value=room(at)-.28*far
    if(value>score+.05 && field.open(at.x,at.d,.24) && field.visible(a,at,.5,.5) && Math.abs(field.rise(a,at))<.35) best=at,score=value
  }
  return best===a?false:best
}
