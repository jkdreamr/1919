import {lure} from './dark.js'
import {clamp,distance} from './field.js'

// Physical things that can change during a mission. Each one keeps a single
// state, and that state is what collision, sight lines, bullet paths, routes,
// art, sound, prompts and saves all read. Nothing else may remember whether a
// gate is open.
//
// A thing owns ordinary Field blocks. Changing its state edits those blocks,
// so a rifleman's view, a shot and a walking route can't disagree about it.
//
// solid(state,thing) lists the footprint of each part, relative to the centre.
// Null marks a part that no longer stops anything.
const kinds={
  // A two-wheeled ox cart tipped across the road. It stops rifle rounds
  // until the wheel goes, then the bed drops and only covers someone lying down.
  cart:{
    hp:16,surface:'wood',
    solid:({state,w,l})=>[{x:0,d:0,w,l,h:state==='broken'?.55:1.24,vaultable:state==='broken'}],
    struck:thing=>{if(thing.hp<=0) return 'broken'}
  },
  // A plank gate, barred on one side. Open, the leaf lies back along the wall.
  gate:{
    hp:9,surface:'wood',
    // The open leaf is thin enough to walk past, so it stops nothing.
    solid:({state,w,l})=>[state==='open'||state==='broken'?null:{x:0,d:0,w,l,h:2.05}],
    struck:thing=>{if(thing.hp<=0) return 'broken'}
  },
  // Upright slats. A round goes through a slat it breaks, and two broken
  // side by side leave room to climb through.
  fence:{
    surface:'wood',
    parts:({w,l,slat=.5})=>Math.max(1,Math.round(Math.max(w,l)/slat)),
    solid({w,l,h=1.3,parts,vaultable=false}){
      const along=w>l,size=Math.max(w,l)/parts.length
      return parts.map((hp,i)=>{
        if(hp<=0) return null
        const offset=(i+.5)*size-Math.max(w,l)/2
        return along?{x:offset,d:0,w:size,l,h,vaultable}:{x:0,d:offset,w,l:size,h,vaultable}
      })
    }
  },
  // Dry stone. It never gives way, whatever is fired at it.
  wall:{surface:'stone',solid:({w,l,h=1.05,vaultable=true})=>[{x:0,d:0,w,l,h,vaultable}]},
  jar:{
    hp:1,surface:'pottery',
    solid:({state,w,l,h=.82})=>[state==='broken'?null:{x:0,d:0,w,l,h}],
    struck:()=>'broken'
  },
  // Somewhere to put papers. Low enough to see and shoot over.
  table:{surface:'wood',solid:({w,l,h=.76})=>[{x:0,d:0,w,l,h}]},
  lantern:{
    hp:1,surface:'glass',
    solid:({state,y=1.7,w=.3,l=.3})=>[state==='broken'?null:{x:0,d:0,w,l,h:y+.25,base:y-.25}],
    struck:()=>'broken'
  },
  // A market stand of poles and baskets. Pulled over, it lies across the lane:
  // `dir` is the side it falls to and `reach` how far.
  stand:{
    surface:'wood',
    solid:({state,w,l,dir=1,reach=2.7})=>[
      state==='whole'?{x:0,d:0,w,l,h:2}:null,
      state==='down'?{x:dir*(w+reach)/2,d:0,w:reach,l:l*.95,h:.62,vaultable:true}:null
    ]
  },
  // Absent until somebody builds it, or fells it, in front of the player.
  barricade:{
    hp:3,surface:'wood',
    solid:({state,w,l,h=1.55,vaultable=false})=>[state==='whole'?{x:0,d:0,w,l,h,vaultable}:null],
    struck:thing=>{if(thing.hp<=0) return 'broken'}
  }
}
const initial={gate:'barred'}

function shape(thing){
  const parts=kinds[thing.kind].solid(thing)
  parts.forEach((part,i)=>{
    const block=thing.blocks[i]
    if(!block) return
    block.destroyed=!part
    if(!part) return
    block.h=part.h
    block.vaultable=!!part.vaultable
  })
}

// Place a thing, or put an existing one back to its first state. Missions
// share one Field across retries, so placing twice must not add walls.
export function place(field,spec){
  field.things??=new Map()
  const kind=kinds[spec.kind]
  let thing=field.things.get(spec.id)
  if(!thing){
    thing={...spec,blocks:[]}
    field.things.set(spec.id,thing)
    if(kind.parts) thing.parts=Array(kind.parts(thing)).fill(spec.slatHp??2)
    // Whatever it can turn into has its place from the start.
    const parts=kind.solid({...thing,state:'whole'}),fallen=kind.solid({...thing,state:'down'})
    for(const part of parts.map((part,i)=>part??fallen[i])){
      const block=field.block(spec.x+part.x,spec.d+part.d,part.w,part.l,part.h,!!part.vaultable,spec.surface??kind.surface)
      block.thing=thing
      if(part.base) block.floor=part.base
      thing.blocks.push(block)
    }
  }
  thing.state=spec.state??initial[spec.kind]??'whole'
  thing.hp=spec.hp??kind.hp??Infinity
  if(thing.parts) thing.parts.fill(spec.slatHp??2)
  thing.changedAt=-Infinity
  thing.struckAt=-Infinity
  thing.scars=0
  thing.cleared=false
  shape(thing)
  field.grid.clear()
  return thing
}

export function clearThings(field){
  if(!field.things) return
  for(const thing of field.things.values()){
    // Only the art reads this. A broken block alone could be an open gate.
    thing.cleared=true
    for(const block of thing.blocks) block.destroyed=true
  }
  field.grid.clear()
}

export function change(game,thing,state,cause){
  if(thing.state===state) return false
  const from=thing.state
  thing.state=state
  thing.changedAt=game.clock
  shape(thing)
  game.field.grid.clear()
  // Everyone re-reads the way ahead instead of walking at the old opening.
  for(const a of game.people) a.waypoint=null
  game.emit('object',thing,{from,to:state,cause})
  // Hinges and breaking things carry at night. Soldiers go to see about it.
  if(cause===game.p) lure(game,thing.kind==='gate'?'door':'thrown',thing)
  return true
}

// One set of rules for a round from either side.
export function strike(game,thing,end,impact,shooter){
  const kind=kinds[thing.kind]
  thing.struckAt=game.clock
  thing.struckBy=shooter
  thing.strike={x:end.x,d:end.d,y:end.y}
  if(!kind.hp && !thing.parts) return
  thing.scars++
  if(thing.parts){
    const i=thing.blocks.indexOf(impact.block)
    if(i<0 || thing.parts[i]<=0) return
    if(--thing.parts[i]>0) return
    shape(thing)
    game.field.grid.clear()
    for(const a of game.people) a.waypoint=null
    thing.changedAt=game.clock
    game.emit('object',thing,{part:i,cause:shooter})
    return
  }
  if(!(thing.hp>0)) return
  thing.hp--
  const next=kind.struck?.(thing)
  if(next) change(game,thing,next,shooter)
}

// Opening room for a leaf is the one thing a doorway needs. Nobody gets
// shut inside a wall.
export function canShut(game,thing){
  const near=a=>a.hp && !a.hidden && Math.abs(a.x-thing.x)<thing.w/2+.4 && Math.abs(a.d-thing.d)<thing.l/2+.4
  return !near(game.p) && !game.people.some(near) && !game.locals?.some(near)
}

export const reach=(p,thing)=>distance({
  x:clamp(p.x,thing.x-thing.w/2,thing.x+thing.w/2),
  d:clamp(p.d,thing.d-thing.l/2,thing.d+thing.l/2)
},p)

export function saveThings(field){
  const saved={}
  for(const [id,{state,hp,parts,scars}] of field.things??[]){
    saved[id]={state,hp:Number.isFinite(hp)?hp:null,scars,...parts&&{parts:parts.slice()}}
  }
  return saved
}

export function restoreThings(field,saved){
  if(!saved) return
  for(const [id,thing] of field.things??[]){
    const record=saved[id]
    if(!record) continue
    if(typeof record.state==='string') thing.state=record.state
    if(Number.isFinite(record.hp)) thing.hp=record.hp
    if(Number.isFinite(record.scars)) thing.scars=record.scars
    if(thing.parts && record.parts?.length===thing.parts.length) thing.parts.splice(0,thing.parts.length,...record.parts)
    shape(thing)
  }
  field.grid.clear()
}
