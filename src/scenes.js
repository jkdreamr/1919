import {bearing,clamp,distance,point} from './field.js'
import {inView} from './arrivals.js'

// Stage directions shared by the two chapters before the prison.
export const line=who=>(ko,en)=>who+'|'+ko+'|'+en

export const send=(ops,name,path,pace=2,props)=>ops.send(ops.who(name),path,pace,{guided:true,...props})
export const put=(ops,name,x,d,yaw,props)=>{
  const a=ops.who(name)
  return a && Object.assign(a,{x,d,yaw,path:null,dest:null,waypoint:null,routineCenter:null,seated:false,down:0,guided:true,...props})
}
export const look=(ops,name,at,dt)=>{
  const a=ops.who(name)
  if(!a || a.path?.length || a.dest) return
  const turn=bearing(a,at)-a.yaw
  a.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*4,dt*4)
}
export const near=(ops,at,range)=>distance(ops.p,at)<range
export const closest=(ops,spots)=>[...spots].sort((a,b)=>distance(a,ops.p)-distance(b,ops.p))[0]
export const speaking=(ops,...names)=>ops.game.queue.some(text=>names.some(name=>text.startsWith(name+'|')))
// After a reload, companions stand where they were walking.
export const bring=(ops,name,side=-1.2)=>{
  const a=ops.who(name),{p}=ops
  if(distance(a,p)<6) return
  const spot=ops.field.nearest(p.x+side*Math.cos(p.yaw),p.d-side*Math.sin(p.yaw))
  put(ops,name,spot.x,spot.d,p.yaw)
}
// Be somewhere for the next scene: already there after a reload, on foot
// if the player could be looking.
export function stand(ops,name,x,d,yaw,props){
  const a=ops.who(name),spot=point(x,d)
  if(ops.clock<.6 || ops.black || !inView(ops.game,a) && !inView(ops.game,spot)) return put(ops,name,x,d,yaw,props)
  if(distance(a,spot)>.6) send(ops,name,[[x,d]],2.6,props)
  return a
}
// Whoever walks off keeps walking until nobody could be watching.
export const gone=(ops,...names)=>{
  for(const name of names){
    const a=ops.who(name)
    if(a && !a.hidden && !a.path?.length && !inView(ops.game,a)) a.hidden=true
  }
}
// Is somebody turned this way with nothing in between?
export const sees=(ops,a,at,range,cone=.45)=>distance(a,at)<range &&
  Math.cos(bearing(a,at)-a.yaw)>cone && ops.field.visible(a,at,1.55,at.y??1.3)
// How far a point is from the straight line between two people.
export function between(at,a,b){
  const dx=b.x-a.x,dd=b.d-a.d,size=dx*dx+dd*dd||1
  const t=clamp(((at.x-a.x)*dx+(at.d-a.d)*dd)/size,0,1)
  return distance(at,point(a.x+dx*t,a.d+dd*t))
}
