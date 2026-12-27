import {distance,point,rifleHeight} from './field.js'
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

// People who are needed in a later chapter. They are hit like anybody and lie
// there like anybody, but they don't die of it.
const needed=a=>a.vital || a.side>0 && !!a.story && !a.mortal && a.vital!==false

// He would be dead now. Does he fall where he can still be helped?
export function falls(game,a){
  if(needed(a)) return true
  // The story has decided about this one.
  if(a.side<=0 || a.spent || a.vital===false) return false
  if(!a.name && !a.mortal && Math.random()<.55) return false
  a.blood=(a.name?52:25)*(bleeding[game.difficulty]??1)
  return true
}

export function goDown(game,a){
  Object.assign(a,{downed:true,downedAt:game.clock,target:null,waypoint:null,alone:0,hurtAt:game.clock+2.5})
  bark(game,a,'hit')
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
  const squads=game.lines??=new Map()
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

// On the ground. He holds the wound himself for as long as he can.
export function lie(game,a,dt){
  a.down=Math.min(1,a.down+dt*1.8)
  const {clock}=game
  const tended=clock-(a.tendedAt??-9)<.25
  if(!tended && clock>=(a.hurtAt??0)){
    a.hurtAt=clock+6+4*Math.random()
    bark(game,a,'hit')
  }
  if(a.blood!=null){
    if(!tended) a.blood=Math.max(0,a.blood-dt)
    if(a.blood) return
    Object.assign(a,{hp:0,downed:false})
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
// behind something and sits down there. The others only until they have
// their breath back.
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
  if(!a || !input.interact || input.fire || !game.handsOff && !game.dressing){
    game.dressing=0
    return
  }
  a.tendedAt=game.clock
  game.dressing=Math.min(1,game.dressing+dt/dressTime)
  if(game.dressing<1) return
  game.dressing=0
  game.handsOff=false
  game.helped=(game.helped||0)+1
  bandage(a)
  game.emit('ready')
}

export function bandage(a,hp=45){
  if(a.downed) Object.assign(a,dressed(a,hp))
}
function dressed(a,hp){
  const spent=unnamed(a) && !a.mortal
  return {downed:false,rising:!spent,spent,bandaged:true,blood:null,alone:0,seated:false,haven:null,limping:0,mending:spent?0:9,
    hp:Math.max(a.hp,spent?30:hp),cooldown:Math.max(a.cooldown,1.6)}
}
