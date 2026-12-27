import {point} from './field.js'
import {nameOf} from './squadNames.js'

// The men with rifles the story has no name for. The same three are in every
// fight after the raid. No later chapter needs them, so the rounds that hit
// them count.
const seeds=[8,9,10]
export const tags=seeds.map((_,i)=>'rifle'+i)
const look=i=>({seed:seeds[i],story:false,vital:null,activity:'rifleman'})

// In the mountains.
export function muster(g,places,props){
  return tags.flatMap((tag,i)=>places[i] && !g.log.lost?.includes(tag)?[g.person(tag,'ally',...places[i],1,{...look(i),...props})]:[])
}
// In a chapter of operations. They are at their post when it begins.
export function posted(ops,places,props){
  places.forEach(([x,d,yaw=Math.PI],i)=>ops.cast(tags[i],'ally',x,d,{...look(i),side:1,watch:false,still:{x,d,yaw},...props}))
}
export const standing=g=>tags.map(tag=>g.tags[tag]).filter(a=>a?.hp>0 && !a.hidden)
// Who fell since he last asked. Each is counted once.
export function newlyLost(g){
  const lost=tags.filter(tag=>g.tags[tag] && !g.tags[tag].hp && !g.log.lost?.includes(tag))
  for(const tag of lost) (g.log.lost??=[]).push(tag)
  return lost.map(tag=>nameOf(g,g.tags[tag]))
}
export const hold=(a,x,d,yaw=Math.PI)=>Object.assign(a,{still:null,path:null,guardPoint:point(x,d),postYaw:yaw})
