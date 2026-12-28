import {bearing,clamp,distance,point} from './field.js'
import {inView} from './arrivals.js'
import {findCover,hidingPlaces} from './cover.js'
import {douse,takeLantern} from './dark.js'
import {nameOf} from './squadNames.js'
import {fetch} from './wounded.js'

// What people shout, and what a section does together. Nobody here reads
// anything a soldier on the ground could not have seen, heard or been told.
//
// emit('bark',actor,kind) is the only outlet. The mission or the HUD turns a
// kind into a voice and a subtitle. Left and right are the player's own, so a
// warning points at the side the danger will come from.
//   either side  contact cover reload down lost clear aid
//   enemy        heard flankLeft flankRight push fallback light fooled where
//   bystander    bump gun shot
//   ally         ack cannot noshot empty pinned ours gunUp gunOut
//   either side  grenade, enemy throw charge
const again={contact:7,chase:7,heard:7,cover:6,reload:5,down:4,lost:9,clear:12,flankLeft:4,flankRight:4,
  push:7,light:9,fooled:3,where:8,fallback:12,ack:.5,cannot:1.2,noshot:1.2,empty:1.2,pinned:1.2,aid:5,
  bump:6,gun:4,shot:90,grenade:1.4,throw:3,ours:2.5,charge:4,gunUp:40,gunOut:6}
const urgent=new Set(['flankLeft','flankRight','fallback','ack','cannot','noshot','empty','pinned','aid','grenade','throw','ours','charge','gunUp','gunOut'])

export function bark(game,a,kind){
  if(!a?.hp || a.hidden || distance(a,game.p)>48) return false
  const {clock}=game
  const calls=game.barks??={}
  const side=a.side<0?'-':'+'
  const line=side+kind
  if(clock<(calls[line]??-1) || clock<(a.barkUntil??-1) && !urgent.has(kind)) return false
  // Two men on one side don't talk over each other unless it matters.
  if(clock<(calls[side]??-1) && !urgent.has(kind)) return false
  // The same thing shouted all through one fight stops meaning anything.
  const count=urgent.has(kind) || clock-(calls[line+'at']??-99)>50?0:Math.min(5,(calls[line+'count']??0)+1)
  calls[line+'count']=count
  calls[line+'at']=clock
  calls[line]=clock+again[kind]*(1+.55*count)
  calls[side]=clock+1.1
  a.barkUntil=clock+2.4
  a.barked={kind,at:clock}
  game.emit('bark',a,kind)
  return true
}

// An order gets an answer. Whoever it was meant for says that he is going, or
// what keeps him, and the player can read it too.
const excuses={pinned:'Pinned down',empty:'Loading',noshot:'No clear shot',cannot:'No way through'}
export function hindrance(game,a){
  const m=a.mind
  if(m?.pressure>.62) return 'pinned'
  if(m && game.clock<m.reloadUntil) return 'empty'
}
export function refuse(game,a,why){
  bark(game,a,why)
  game.orderUntil=game.clock+2.2
  game.orderStatus=(nameOf(game,a).en??'Rifleman')+' · '+excuses[why]
}

// Seconds of waiting before a section tries something, by difficulty.
const patience={
  story:{flank:12,push:13,lost:5.2,gap:.24},
  resistance:{flank:7.5,push:8,lost:3.8,gap:.2},
  veteran:{flank:5,push:5.5,lost:3,gap:.45}
}
export const nerves=game=>patience[game.difficulty]??patience.resistance

// Rounds at one person come one after another, however many rifles there are.
// The rest of the section moves, loads or keeps its head down meanwhile.
export function takeTurn(game){
  if(game.clock<(game.nextRound??0)) return false
  game.nextRound=game.clock+nerves(game).gap*(.75+.5*Math.random())
  return true
}

// The first move of a fight belongs to the player. Companions take cover and
// call the target, then join in once he fires, someone shoots at them, or he
// has clearly decided to wait.
export function meeting(game){
  const {clock}=game
  if(!game.encounter || clock-game.encounter.last>11) game.encounter={at:clock,struck:null}
  game.encounter.last=clock
}
export function withhold(game,a){
  const {encounter:e,p,clock}=game
  // Any order is the player's own move.
  if(!e || game.ordered || game.covering || a.command?.until>clock || p.shotAt>=e.at-.6) return false
  return clock<(e.struck==null?e.at+3:e.struck+.7)
}

// A bell, a whistle, a runner: these men have been told to go to a place and
// what they will find there. They run, and look around once they arrive.
export function summon(game,men,spot,{speed=3.9,at=spot}={}){
  for(const a of men){
    Object.assign(a,{rally:point(spot.x,spot.d),hurry:speed,tip:point(at.x,at.d),guardPoint:null,held:false,waypoint:null})
    if(a.mind) a.mind.rally=a.rally
  }
}

// Down behind the last wall until everybody is up. Then all of them go at
// once, each for a wall of his own that looks onto the place.
export function gather(game,a){
  const {clock}=game
  const {members}=a.mind.unit
  a.mind.gatherAt??=clock
  const ready=members.filter(b=>b.hp>0 && !b.fled && b.mind?.gatherAt)
  if(clock-a.mind.gatherAt<4 && members.some(b=>b.hp>0 && !b.fled && b.hurry && !ready.includes(b))) return
  const taken=[]
  for(const b of ready){
    const range=distance(b,b.tip)
    // They know where to look.
    Object.assign(b.mind,{gatherAt:null,watchUntil:clock+14,sound:b.tip,alertUntil:clock+7,
      evidence:{kind:'told',x:b.tip.x,d:b.tip.d,t:clock,confidence:.85}})
    b.hurry=0
    const cover=range>12 && findCover(game,b,b.tip,{reach:18,closer:range-1,want:clamp(range-9,10,16),keep:7.5,looks:18,
      clear:s=>!taken.some(other=>distance(other,s)<1.7)})
    if(!cover) continue
    taken.push(cover)
    order(b,{goal:'push',x:cover.x,d:cover.d,cover,until:clock+7})
  }
  if(taken.length) bark(game,ready[0],'push')
}

// Men who arrive together belong together. A mission can name a section with
// a.unit. Otherwise it is whoever stood near when they were first set moving.
function enlist(game,a){
  const {clock}=game
  const units=game.units??=[]
  let unit=units.find(u=>a.unit?u.name===a.unit:!u.name && clock-u.formedAt<1.5 &&
    u.members.some(b=>distance(a,b)<13))
  if(!unit) units.push(unit={name:a.unit,members:[],size:0,formedAt:clock,thinkAt:0,phase:'duty',
    seenAt:-Infinity,checkedAt:-Infinity,suppressUntil:0,spot:null,broken:false})
  unit.members.push(a)
  unit.size=unit.members.length
  // Someone who already ran before a reload is still running. One who left
  // with a wounded man, or gave up, says nothing about the others.
  if(a.retreating && !a.relieved && !a.yielded) unit.broken=true
  return unit
}

const standing=a=>a.hp>0 && !a.fled && !a.downed && !a.spent && a.mind
// He has the enemy in his eyes now, not just in his head.
const sees=(a,clock)=>a.target && clock-(a.mind.track?.t??-9)<.9
export const officer=a=>a.mind?.rank==='officer'

function order(a,task){
  a.mind.order=task
  a.mind.step=a.mind.cover=null
  a.mind.settled=a.mind.up=false
  a.waypoint=null
}

function breakOff(game,unit,left){
  unit.broken=true
  unit.phase='broken'
  for(const a of left){
    a.retreating=true
    order(a,null)
    Object.assign(a.mind,{shoulder:null,retreatUntil:0})
  }
  bark(game,left[0],'fallback')
}

// Go to where he was last credibly seen, then to the places beside it that
// could be hiding him. Two men look, one a few steps behind the other. The
// rest cover them.
function sweep(game,unit,left,e,goal){
  const {field,clock}=game
  let first=point(e.x,e.d)
  // He was running when he went out of sight. Start where that would end.
  if(e.vx || e.vd){
    const lead=point(e.x+clamp(e.vx,-4,4)*.9,e.d+clamp(e.vd,-4,4)*.9)
    if(field.open(lead.x,lead.d,.4) && field.visible(e,lead,.3,.3,.3)) first=lead
  }
  const reach=goal==='probe'?6:10
  const places=[first,...hidingPlaces(field,first,reach,goal==='probe'?1:3)]
  const free=left.filter(a=>!a.target && distance(a,first)<34 && (!a.guardPoint || distance(a.guardPoint,first)<11))
    .sort((a,b)=>distance(a,first)-distance(b,first))
  const pair=free.filter(a=>!officer(a) || free.length<3).slice(0,2)
  for(const [i,a] of pair.entries()){
    order(a,{goal,places:places.map(point=>({...point})),i:0,partner:pair[1-i],trail:i>0,until:clock+9+places.length*4.5})
    if(a.mind.evidence?.kind!=='saw') a.mind.evidence={kind:'told',x:e.x,d:e.d,t:e.t,confidence:.7}
  }
  for(const a of left) if(!pair.includes(a) && !a.target && !a.guardPoint){
    a.mind.order=null
    a.mind.watchUntil=clock+14
  }
  if(pair.length) takeLantern(game,pair)
  unit.hunters=pair
  return pair.length>0
}

// Which way they face him, seen from where he is, and who stands on which side.
function facing(unit,left){
  let x=0,d=0
  for(const b of left){x+=b.x/left.length;d+=b.d/left.length}
  return bearing(unit.spot,{x,d})
}
const sideOf=(unit,base,a)=>{
  const away=bearing(unit.spot,a)-base
  return Math.sign(Math.atan2(Math.sin(away),Math.cos(away)))||a.mind.favor
}
function flankSpot(game,a,unit,base){
  const {field}=game
  const at=unit.spot
  const near=sideOf(unit,base,a)
  for(const side of [near,-near]) for(const [turn,reach] of [[1.25,11],[1,13],[1.5,9],[.9,9.5]]){
    const yaw=base+side*turn
    const pos=point(at.x+reach*Math.sin(yaw),at.d+reach*Math.cos(yaw))
    if(!field.open(pos.x,pos.d,.45) || distance(a,pos)>30 || !field.visible(pos,at,1.3,1.15)) continue
    if(distance(field.route(a,pos),a)<.1) continue
    // Swing wide first instead of cutting across the fire.
    const wide=Math.min(20,distance(a,at)*.95)
    const via=point(at.x+wide*Math.sin(base+side*.72),at.d+wide*Math.cos(base+side*.72))
    return {...pos,side,via:distance(a,pos)>8 && field.open(via.x,via.d,.45)?via:null}
  }
}

function attack(game,unit,left){
  const {clock,p}=game
  const pace=nerves(game)
  if(left.length<3) return
  const free=left.filter(a=>!a.guardPoint && !officer(a) && a.hp>40 && !a.mind.order && a.mind.pressure<.5 &&
    !(a.mind.reloadUntil>clock) && distance(a,unit.spot)<42)
  if(clock>=unit.flankAt){
    unit.flankAt=clock+2.5
    const going=game.people.filter(a=>a.side<0 && a.hp && a.mind?.order?.goal==='flank').length
    // He was looking to the left last time. Now it's the right.
    const base=facing(unit,left)
    const wish=a=>a.mind.bold+(unit.went && sideOf(unit,base,a)!==unit.went?.6:0)
    const eager=free.sort((a,b)=>wish(b)-wish(a))[0]
    const spot=eager && going<2 && flankSpot(game,eager,unit,base)
    if(spot){
      order(eager,{goal:'flank',x:spot.x,d:spot.d,via:spot.via,until:clock+11})
      unit.went=spot.side
      // Nobody goes alone if there is somebody to go with him.
      const mate=!going && left.length>4 && free.filter(a=>a!==eager && distance(a,eager)<10).sort((a,b)=>distance(a,eager)-distance(b,eager))[0]
      const out=bearing(unit.spot,spot),beside=point(spot.x+3.2*Math.sin(out)-1.4*Math.cos(out),spot.d+3.2*Math.cos(out)+1.4*Math.sin(out))
      if(mate && game.field.open(beside.x,beside.d,.45)) order(mate,{goal:'flank',...beside,via:spot.via && {...spot.via},until:clock+12})
      unit.flankAt=clock+pace.flank*(.8+.5*eager.mind.roll())
      unit.pushAt=Math.max(unit.pushAt,clock+3.5)
      // The others hold him down while the man on the flank is running.
      unit.suppressUntil=clock+6
      const caller=left.find(a=>a!==eager && officer(a))??left.find(a=>a!==eager && a.target)??eager
      if(officer(caller) && !caller.mind.order) caller.directs={at:clock,yaw:bearing(caller,unit.spot),side:spot.side}
      bark(game,caller,spot.side<0?'flankLeft':'flankRight')
      return
    }
  }
  // While he is quiet, somebody works closer from one wall to the next.
  if(clock>=unit.pushAt && clock-(p.shotAt??-9)>1){
    unit.pushAt=clock+2.2
    const mover=free.filter(a=>distance(a,unit.spot)>12).sort((a,b)=>distance(b,unit.spot)-distance(a,unit.spot))[0]
    const range=mover && distance(mover,unit.spot)
    const cover=mover && findCover(game,mover,unit.spot,{reach:10,closer:range-2.5,want:range-6,keep:8.5})
    if(!cover) return
    order(mover,{goal:'push',x:cover.x,d:cover.d,cover,until:clock+7})
    unit.pushAt=clock+pace.push*(.8+.5*mover.mind.roll())
    unit.suppressUntil=Math.max(unit.suppressUntil,clock+3)
    bark(game,mover,'push')
  }
}

// Two in five of them left, or half of them when the others all went down in a
// few seconds. Men on either side will only stand so much of that.
// Without the man they looked to it takes less.
export function hadEnough(unit,left,clock){
  unit.falls=(unit.falls??[]).filter(t=>clock-t<14)
  for(let i=left;i<(unit.left??left);i++) unit.falls.push(clock)
  unit.left=left
  return unit.size>=3 && left>0 && left<=unit.size*((unit.falls.length>=unit.size*.4?.5:.4)+(unit.leaderless?.15:0))
}

// He is down, and for a moment nobody knows what they are supposed to do.
function loseLeader(game,unit,left){
  const {clock}=game,pace=nerves(game)
  unit.leaderless=true
  unit.suppressUntil=0
  unit.flankAt=Math.max(unit.flankAt??0,clock+pace.flank*1.4)
  unit.pushAt=Math.max(unit.pushAt??0,clock+pace.push*1.4)
  for(const a of left){
    // They look round at him, and at each other, with their heads down.
    const stunned=1.4+1.8*a.mind.roll()
    a.mind.pressure=Math.min(1,a.mind.pressure+.5*a.mind.nerve)
    a.mind.downUntil=Math.max(a.mind.downUntil??0,clock+stunned)
    a.cooldown=Math.max(a.cooldown,stunned)
    if(a.mind.order) order(a,null)
  }
}

function think(game,unit){
  const {clock}=game
  unit.thinkAt=clock+.3
  const left=unit.members.filter(standing)
  if(left.length) fetch(game,unit,left)
  if(!left.length || unit.broken) return
  if(left.some(officer)) unit.led=true
  else if(unit.led && !unit.leaderless) loseLeader(game,unit,left)
  if(hadEnough(unit,left.length,clock) && !game.steadfast &&
      (left.length===1 || !left.some(officer))) return breakOff(game,unit,left)
  const pace=nerves(game)
  let seer,seen,noise
  for(const a of left){
    const e=a.mind.evidence
    if(sees(a,clock)) seer??=a
    if(!e) continue
    if(e.kind==='saw'){if(!(seen?.t>=e.t)) seen=e}
    else if(e.t>unit.checkedAt && !(noise?.t>=e.t)) noise=e
  }
  if(seer){
    if(unit.phase!=='fight'){
      unit.flankAt=clock+pace.flank*.6
      unit.pushAt=clock+pace.push*.75
      douse(left)
      for(const a of left) if(a.mind.order?.places) a.mind.order=null
    }
    unit.phase='fight'
    unit.seenAt=unit.checkedAt=clock
    unit.spot=point(seen?.x??seer.target.x,seen?.d??seer.target.d)
    attack(game,unit,left)
    return
  }
  if(unit.phase==='fight'){
    if(clock-unit.seenAt<pace.lost) return
    unit.phase='search'
    const caller=left.slice().sort((a,b)=>distance(a,unit.spot)-distance(b,unit.spot))[0]
    bark(game,caller,'lost')
    if(!seen || !sweep(game,unit,left,seen,'search')) unit.phase='duty'
    unit.checkedAt=clock
    return
  }
  // A sound sends two men to look. Everybody else turns and gets down.
  if(noise && (unit.phase==='duty' || unit.phase==='search' && clock-unit.checkedAt>1.5)){
    if(!(unit.alertAt>unit.checkedAt)) unit.alertAt=clock
    // Footsteps are worth a look. A rifle is worth staying down for a while.
    if(clock-unit.alertAt<(noise.shot?4.6:.75)) return
    unit.checkedAt=clock
    bark(game,left.slice().sort((a,b)=>distance(a,noise)-distance(b,noise))[0],'heard')
    if(sweep(game,unit,left,noise,'probe')) unit.phase='search'
    return
  }
  if(unit.phase==='search' && unit.hunters.some(a=>standing(a) && a.mind.order)){
    if(clock-unit.checkedAt>5) bark(game,unit.hunters.find(a=>standing(a) && a.mind.order),'where')
    return
  }
  if(unit.phase==='search'){
    unit.phase='duty'
    douse(left)
    bark(game,left[0],'clear')
    for(const a of left) Object.assign(a.mind,{evidence:null,cover:null,settled:false,up:false,watchUntil:0})
  }
}

export function section(game,a){
  const m=a.mind
  const unit=m.unit??=enlist(game,a)
  if(game.clock>=unit.thinkAt) think(game,unit)
  return unit
}

// Ground he can run to, best first by how it looks from here: away from the
// player, not back past him, and not where he has already got stuck.
function waysOut(game,a){
  const {field,p}=game
  const m=a.mind
  const away=bearing(p,a),range=distance(p,a)
  const list=[]
  const offer=(spot,bonus=0)=>{
    if(!field.open(spot.x,spot.d,.42) || m.shutWays?.some(b=>distance(b,spot)<5)) return
    const run=distance(a,spot)
    if(run<4) return
    const gain=distance(p,spot)-range
    list.push([bonus+Math.min(45,gain)-.45*run-(gain<0?14:0),spot])
  }
  if(a.mind.home && distance(m.home,p)>24) offer(point(m.home.x,m.home.d),8)
  for(let i=0;i<12;i++) for(const reach of [13,24,38,56]){
    const yaw=away+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/6
    offer(point(a.x+reach*Math.sin(yaw),a.d+reach*Math.cos(yaw)))
  }
  return list.sort((u,v)=>v[0]-u[0]).map(([,spot])=>spot)
}

// Prefer the first of them the player can't see into. On open ground that is
// whatever lies farthest off, and he keeps going from there.
function wayOut(game,a){
  const {field}=game
  const list=waysOut(game,a)
  const leads=spot=>distance(field.route(a,spot),a)>.1
  let looks=0
  for(const spot of list){
    if(++looks>16) break
    if(!inView(game,spot) && leads(spot)) return spot
  }
  return list.slice(0,4).find(leads)??list[0]
}

// They leave on foot. A man is only gone once nobody could still see him.
export function fallBack(game,a,dt){
  const {p,clock}=game
  const m=a.mind
  m.goal='fallback'
  if(!m.wayOut && clock>=(m.wayOutAt??0)){
    // An exit the mission named comes first, once.
    m.wayOut=!m.shutWays && a.exit || wayOut(game,a)
    m.wayOutAt=clock+1.5
    m.wayOutFrom=point(a.x,a.d)
    a.waypoint=null
  }
  const there=!m.wayOut || distance(a,m.wayOut)<.9
  if(m.wayOut && (there || clock>=m.wayOutAt)){
    // Arrived and still in plain sight, or not getting anywhere. Either way
    // this was no way out. Try the next one.
    if(there || distance(a,m.wayOutFrom)<1.6){
      (m.shutWays??=[]).push(point(m.wayOut.x,m.wayOut.d))
      if(m.shutWays.length>9) m.shutWays.splice(0,5)
      m.wayOut=null
      m.wayOutAt=there?clock:clock+.2
    }else{
      m.wayOutAt=clock+1.5
      m.wayOutFrom=point(a.x,a.d)
    }
  }
  if(m.wayOut){
    a.duck=(a.duck||0)*Math.exp(-dt*12)
    game.walk(a,m.wayOut,a.dragging?1.5:4.2,dt)
  }else{
    a.duck=(a.duck||0)+(1-(a.duck||0))*(1-Math.exp(-dt*6))
    a.yaw=bearing(a,p)
  }
  if(clock<(m.lookAt??0)) return
  m.lookAt=clock+.35
  m.unseen=distance(a,p)<25 || inView(game,a) || a.dragging && inView(game,a.dragging)?0:(m.unseen||0)+1
  const close=distance(a,p)<45
  if(m.unseen<(close?5:3)) return
  // Behind the trunk of a tree is not out of sight, and this close one step to
  // the side is enough to see round the corner of a house.
  const to=bearing(p,a),beside=(at,side)=>point(at.x+side*Math.cos(to),at.d-side*Math.sin(to))
  if([-.9,.9].some(side=>inView(game,beside(a,side)) ||
    close && game.field.visible(beside(p,side),a,1.62,1.7))) return
  a.fled=a.hidden=true
  a.target=null
}
