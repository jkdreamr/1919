import {bearing,clamp,distance,point} from './field.js'

// Small tools for scenes that are talked through rather than fought through.

// Run cues in order. Each one is
//   ['Speaker|…|…', …]   said once the last speaker has finished
//   2.5                  a silence of that many seconds
//   (ops,dt)=>…          called every frame until it returns something other than false
// True once the last cue is over and nobody is speaking. The place in the list
// is kept with the checkpoint, so a reload picks the scene up where it was.
export function play(ops,id,dt,cues){
  const at=ops.facts.cue??={}
  for(let i=at[id]??0;i<cues.length;i++,at[id]=i){
    const cue=cues[i]
    if(typeof cue==='function'){
      if(cue(ops,dt)===false) return false
      // What was just done may change what comes next. Ask for the list again.
      at[id]=i+1
      return i+1===cues.length && !ops.game.queue.length
    }
    if(ops.game.queue.length) return false
    if(typeof cue!=='number') ops.talk(cue)
    else if(ops.elapsed(id+i,dt)<cue) return false
  }
  return !ops.game.queue.length
}
export const cueOf=(ops,id)=>ops.facts.cue?.[id]??0

// Keep a few steps behind somebody without ever being in the way.
export function tail(ops,a,who,dt,{gap=3.4,pace=2.6}={}){
  if(!a?.hp || a.path?.length) return
  const range=distance(a,who)
  a.trailing=range>(a.trailing?gap:gap+1.4)
  if(a.trailing) return ops.game.walk(a,who,clamp(range*.7,1.6,pace),dt)
  const turn=Math.atan2(Math.sin(bearing(a,who)-a.yaw),Math.cos(bearing(a,who)-a.yaw))
  a.yaw+=clamp(turn,-dt*3,dt*3)
}

// Walk ahead of the player along a path. Look round and wait when they fall
// behind, so nobody has to match an awkward pace. True at the end of it.
export function ahead(ops,a,path,dt,{pace=2.4,gap=5}={}){
  const {p,game}=ops
  a.leg??=0
  while(a.leg<path.length-1 && distance(a,point(...path[a.leg]))<.6) a.leg++
  const goal=point(...path[a.leg]),left=distance(a,goal)
  const behind=distance(a,p)>gap && distance(p,goal)>left
  if(behind || left<.35){
    const turn=Math.atan2(Math.sin(bearing(a,p)-a.yaw),Math.cos(bearing(a,p)-a.yaw))
    a.yaw+=clamp(turn,-dt*3,dt*3)
    return !behind && a.leg===path.length-1
  }
  // Somebody close on his heels makes him walk faster.
  game.walk(a,goal,distance(a,p)<2.2?Math.max(pace,Math.min(4.6,p.speed+.3)):pace,dt)
  return false
}

export const by=(ops,at,range)=>distance(ops.p,at)<range
export const facing=(ops,at,cone=.5)=>Math.cos(bearing(ops.p,at)-ops.p.yaw)>cone
