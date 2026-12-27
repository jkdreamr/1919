import {bearing,clamp,distance,point} from './field.js'

// People who walk with Jun-seo rather than after him. Everyone shares one
// path. Each keeps a few paces ahead of him or behind him along it, slows
// when he slows and stops when he stops, so nobody has to be waited for.
export function lengthOf(path){
  let total=0
  for(let i=1;i<path.length;i++) total+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])
  return total
}
export function along(path,s){
  let i=1
  for(;i<path.length-1;i++){
    const step=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])
    if(s<=step) break
    s-=step
  }
  const [x0,d0]=path[i-1],[x1,d1]=path[i]
  const step=Math.hypot(x1-x0,d1-d0)||1
  const t=clamp(s/step,0,1)
  return {x:x0+(x1-x0)*t,d:d0+(d1-d0)*t,yaw:Math.atan2(x1-x0,d1-d0)}
}
// How far along the path a place is. Look only a little way back and ahead,
// so a path that bends round on itself never skips a loop.
export function progress(path,pos,from=0,back=10,ahead=26){
  let best=Infinity,at=from,start=0
  for(let i=1;i<path.length;i++){
    const [x0,d0]=path[i-1],dx=path[i][0]-x0,dd=path[i][1]-d0
    const step=Math.hypot(dx,dd)||1
    if(start+step>from-back && start<from+ahead){
      const t=clamp(((pos.x-x0)*dx+(pos.d-d0)*dd)/step**2,0,1)
      const gap=Math.hypot(pos.x-x0-dx*t,pos.d-d0-dd*t)
      if(gap<best-.01){best=gap;at=start+step*t}
    }
    start+=step
  }
  return {at,off:best}
}

// who: tag -> [metres ahead of Jun-seo, metres to the right of the path]
export function march(game,path,who){
  game.now.march={path,who,at:0,end:lengthOf(path)}
  for(const tag of Object.keys(who)){
    const a=game.tags[tag]
    if(a) Object.assign(a,{guardPoint:null,seated:false,path:null,command:null})
  }
}
export function halt(game){
  const {march}=game.now
  if(!march) return
  for(const tag of Object.keys(march.who)) if(game.tags[tag]) game.tags[tag].dest=null
  game.now.march=null
}
export function stepMarch(game){
  const m=game.now.march
  if(!m) return
  const {p,field}=game
  const {at,off}=progress(m.path,p,m.at)
  if(off<14) m.at=Math.max(m.at,at)
  for(const [tag,[lead,side]] of Object.entries(m.who)){
    const a=game.tags[tag]
    if(!a || !a.hp || a.down || a.borne || a===game.lean) continue
    const spot=along(m.path,clamp(m.at+lead,0,m.end))
    const beside=point(spot.x+side*Math.cos(spot.yaw),spot.d-side*Math.sin(spot.yaw))
    const goal=field.open(beside.x,beside.d,.42)?beside:spot
    const gap=distance(a,goal)
    if(gap<(a.dest?.45:1.1)){
      a.dest=null
      // Someone ahead looks back for him now and then.
      if(p.speed<.4 && lead>2) a.look=bearing(a,p)
      continue
    }
    a.look=null
    a.dest=point(goal.x,goal.d)
    a.speed=clamp(p.speed*.96+(gap-.8)*.7,1.1,a.wound && !a.bandaged?3.1:4.9)
  }
}
