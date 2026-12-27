import {bearing,distance,point} from './field.js'

// What people shout, and what a section does together. Nobody here reads
// anything a soldier on the ground could not have seen, heard or been told.
//
// emit('bark',actor,kind) is the only outlet. The mission or the HUD turns a
// kind into a voice and a subtitle. Left and right are the player's own, so a
// warning points at the side the danger will come from.
//   either side  contact cover reload down lost
//   enemy        heard flankLeft flankRight push fallback clear
//   ally         ack cannot aid
const again={contact:7,heard:7,cover:6,reload:5,down:4,lost:9,clear:12,flankLeft:4,flankRight:4,
  push:8,fallback:12,ack:.5,cannot:1.2,aid:5}
const urgent=new Set(['flankLeft','flankRight','fallback','ack','cannot','aid'])

export function bark(game,a,kind){
  if(!a?.hp || a.hidden || distance(a,game.p)>48) return false
  const {clock}=game
  const calls=game.calls??={}
  const side=a.side<0?'-':'+'
  const line=side+kind
  if(clock<(calls[line]??-1) || clock<(a.barkUntil??-1) && !urgent.has(kind)) return false
  // Two men on one side don't talk over each other unless it matters.
  if(clock<(calls[side]??-1) && !urgent.has(kind)) return false
  calls[line]=clock+again[kind]
  calls[side]=clock+1.1
  a.barkUntil=clock+2.4
  a.barked={kind,at:clock}
  game.emit('bark',a,kind)
  return true
}

// Men who arrive together belong together. A mission can name a section with
// a.unit. Otherwise it is whoever stood near when they were first set moving.
function enlist(game,a){
  const {clock}=game
  const units=game.units??=[]
  let unit=units.find(u=>a.unit?u.name===a.unit:!u.name && clock-u.formedAt<1.5 &&
    u.members.some(b=>distance(a,b)<13))
  if(!unit) units.push(unit={name:a.unit,members:[],size:0,formedAt:clock,thinkAt:0,contactAt:-Infinity,broken:false})
  unit.members.push(a)
  unit.size=unit.members.length
  // Someone who already ran before a reload is still running.
  if(a.retreating) unit.broken=true
  return unit
}

const standing=a=>a.hp>0 && !a.fled && !a.downed
export const officer=a=>a.mind?.rank==='officer'

function breakOff(game,unit,left){
  unit.broken=true
  for(const a of left){
    a.retreating=true
    a.waypoint=null
    a.exit??=null
    Object.assign(a.mind,{step:null,shoulder:null,retreatUntil:0})
  }
  bark(game,left[0],'fallback')
}

function think(game,unit){
  const {clock}=game
  unit.thinkAt=clock+.3
  const left=unit.members.filter(standing)
  if(left.some(a=>a.target)) unit.contactAt=clock
  // A third of the section left and nobody to rally it. They have had enough.
  if(!unit.broken && unit.size>=3 && left.length && left.length<=unit.size/3 && !game.steadfast &&
      (left.length===1 || !left.some(officer))) breakOff(game,unit,left)
}

export function section(game,a){
  const m=a.mind
  const unit=m.unit??=enlist(game,a)
  if(game.clock>=unit.thinkAt) think(game,unit)
  return unit
}

// Somewhere behind them, off the map's open ground and out of sight.
function wayOut(game,a){
  const {field,p}=game
  const away=bearing(p,a)
  const spots=[]
  const home=a.mind.home
  if(home && distance(home,p)>24) spots.push(home)
  for(const turn of [0,.45,-.45,.9,-.9,1.4,-1.4]) for(const reach of [36,24]){
    const pos=point(a.x+reach*Math.sin(away+turn),a.d+reach*Math.cos(away+turn))
    if(field.open(pos.x,pos.d,.4)) spots.push(pos)
  }
  const worth=pos=>distance(p,pos)+(field.visible(p,pos,p.y,1.2)?0:16)-.35*distance(a,pos)
  const ranked=spots.map(pos=>[worth(pos),pos]).sort((u,v)=>v[0]-u[0])
  for(const [,pos] of ranked.slice(0,3)){
    const step=field.route(a,pos)
    if(distance(step,a)>.1) return point(pos.x,pos.d)
  }
  return ranked[0]?.[1]??point(a.x,a.d)
}

// They leave on foot. A man is only gone once nobody could still see him.
export function fallBack(game,a,dt){
  const {field,p,clock}=game
  const m=a.mind
  m.goal='fallback'
  if(!m.wayOut || m.wayOutAt<clock && distance(a,m.wayOut)>1.2 && m.wayOutFrom && distance(a,m.wayOutFrom)<.8){
    m.wayOut=a.exit||wayOut(game,a)
    a.waypoint=null
  }
  if(!(m.wayOutAt>clock)){
    m.wayOutAt=clock+1.6
    m.wayOutFrom=point(a.x,a.d)
  }
  if(distance(a,m.wayOut)>.8){
    a.duck=(a.duck||0)*Math.exp(-dt*12)
    game.walk(a,m.wayOut,4.2,dt)
  }else{
    a.duck=(a.duck||0)+(1-(a.duck||0))*(1-Math.exp(-dt*6))
    a.yaw=bearing(a,p)
  }
  if(clock<(m.lookAt??0)) return
  m.lookAt=clock+.35
  const range=distance(a,p)
  const seen=range<75 && field.visible(p,a,p.y,1.4)
  m.unseen=seen || range<25?0:(m.unseen||0)+1
  if(m.unseen<3) return
  a.fled=a.hidden=true
  a.target=null
}
