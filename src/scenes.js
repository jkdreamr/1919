import {bearing,distance} from './field.js'
import {canSee,withinReach} from './attention.js'
import {village} from './village.js'
import {march} from './march.js'

// The quiet scenes of the story chapters, by map. Each tale is plain data
// and small functions, so a chapter can grow without touching the engine:
//
// steps     objectives in order. Besides {title,x,d,event,lines} a step may have
//           who     tag of the person to face, instead of a place
//           spots   several small tasks, each with its own prompt (see below)
//           need    how many spots finish the step, if not all of them
//           open    lines spoken as it begins
//           start   [x,d,yaw,pitch] after a cut to black, hour 'dusk'|'night'|'dawn'
//           listen  let the last exchange finish before moving on
//           label, prompt, hint   what the HUD says
// spot      {id,x,d,who,y,prompt,hold,lines,reach,after,until,deed,sound,walk,when}
//           after/until count finished spots. walk is done by arriving.
// asides    spots nobody has to do. {from,past} name the steps they live between.
// scenes    {event:{enter,update,spot,done}}. enter and done also run on restore.
// cast      adds the people. speakers maps a name in a line to a tag.
//
// Anything worth remembering in a later chapter goes in game.deeds.
const tales=[village,march]

export const play=(game,event,part,...rest)=>tales[game.index]?.scenes?.[event]?.[part]?.(game,...rest)

export function cast(game){
  const tale=tales[game.index]
  game.speakers={}
  if(!tale) return
  tale.cast?.(game,(id,role,x,d,more)=>{
    const a=game.add(role,x,d,0)
    a.story=true
    return game.tags[id]=Object.assign(a,more)
  })
  for(const [name,tag] of Object.entries(tale.speakers||{})){
    Object.defineProperty(game.speakers,name,{enumerable:true,get:()=>game.tags[tag]})
  }
}

const ready=(game,{after=0,until=Infinity,when})=>{
  const n=game.marks.size
  return n>=after && n<until && (!when || when(game))
}
export const open=game=>game.objective.spots.filter(spot=>!game.marks.has(spot.id) && ready(game,spot))

export function asides(game){
  return (tales[game.index]?.asides||[]).filter(({id,from,past,when})=>
    !game.deeds.has(id) && (game.at(from)||game.past(from)) && !game.past(past) && (!when || when(game)))
}

export function within(game,{who,x,d,y=1,reach,walk}){
  const {p,field}=game,person=game.tags[who]
  if(person && x===undefined || who && person){
    if(!person.hp || person.hidden) return false
    return withinReach(game,person,reach??2.2) || (person.down>.5 || person.seated) && distance(p,person)<(reach??2.2) &&
      Math.cos(bearing(p,person)-p.yaw)>.2 && field.visible(p,person,p.y,.5)
  }
  const spot={x,d},range=distance(p,spot)
  if(walk) return range<(reach??1.2)
  return !p.jump && !p.slide && range<(reach??1.8) &&
    (range<.45 || Math.cos(bearing(p,spot)-p.yaw)>.2) && field.visible(p,spot,p.y,y)
}

// Send somebody somewhere, or put them there when a save is restored.
export function send(game,tag,x,d,{speed=1.9,yaw,restore}={}){
  const a=game.tags[tag]
  if(!a) return
  a.waypoint=null
  if(restore) Object.assign(a,{x,d,dest:null,...yaw!==undefined&&{yaw}})
  else Object.assign(a,{dest:{x,d},speed,arrive:yaw})
  return a
}

// Walk ahead of the player along a path and look back when they fall behind,
// so nobody has to match an awkward pace. Returns true at the end.
export function lead(game,tag,path,{speed=3.1,gap=4.2}={}){
  const a=game.tags[tag],{p}=game
  a.leg??=0
  while(a.leg<path.length-1 && distance(a,{x:path[a.leg][0],d:path[a.leg][1]})<.5) a.leg++
  const goal={x:path[a.leg][0],d:path[a.leg][1]}
  const behind=distance(a,p)>gap && distance(p,goal)>distance(a,goal)
  if(behind || distance(a,goal)<.3){
    a.dest=null
    if(canSee(game,a,p)) a.yaw=bearing(a,p)
    return !behind && a.leg===path.length-1
  }
  a.dest=goal
  a.speed=Math.max(speed,Math.min(5.4,p.speed+.3))
  return false
}

// One remark, once, when the player is close enough to hear it.
export function remark(game,key,near,...lines){
  const said=game.remarks??=new Set()
  if(said.has(key) || game.queue.length || !near) return false
  said.add(key)
  game.say(lines)
  game.walkAndTalk=true
  return true
}
