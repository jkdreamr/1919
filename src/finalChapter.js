import {cast,shoulder,voices} from './willowCast.js'
import {village} from './willowHollow.js'
import {waterside} from './willowFord.js'
import {crawlSpace,places,river} from './settlement.js'
import {distance} from './field.js'
import {setPage} from './book.js'

// The page he fills by the fire. The last line is in his hand, not in Seong-ho's.
setPage(6,({known})=>[['이봉구','here'],['조말순','here'],['순아','gone'],['장연이',known.has('millSafe')?'here':'gone'],['미나','here'],
  ...known.has('deokJaeFell')?[['김덕재','gone']]:[],...known.has('manSuFell')?[['오만수','gone']]:[],['최성호','gone']])

// The last chapter: who is still in Willow Hollow, and who goes back.
const {schoolDoor,schoolWindow,start}=places
const onElbows=p=>crawlSpace(p) || Math.abs(p.x-places.crawl.x)<1.1 && p.d>44.9 && p.d<=46.2 && Math.cos(p.yaw)>.4
export const finalChapter={
  version:1,
  own:true,
  sight:27,
  shout:26,
  shotRange:60,
  // Where somebody stands who comes back from a checkpoint older than this plan.
  poses:{descend:[start.x,start.d,0,0],listen:[-1.6,-3,0,0],dishes:[-1.6,20,.9,0],boots:[5.6,27,-1.2,0],notebook:[-11,47.6,2.6,0],school:[-4.4,56,.4,0],
    late:[1.6,72,0,0],ford:[0,122,0,0],count:[0,162.6,0,0],back:[0,161,Math.PI,0],roof:[-13.6,44.6,.9,0],run:[-11.4,44.6,.6,0],hearth:[0,163,0,0],wake:[-1.1,185.6,-1.2,0]},
  voices,
  cast,
  things(ops){
    ops.put('schoolDoor','gate',schoolDoor.x,schoolDoor.d,{w:.2,l:1.7,look:'door'})
    ops.put('schoolShutter','barricade',schoolWindow.x,schoolWindow.d,{w:1.7,l:.26,h:2.1,look:'boards'})
    ops.put('schoolBeam','barricade',schoolDoor.x+1,schoolDoor.d,{w:.8,l:1.9,h:1.7,look:'rafters',state:'broken'})
    ops.put('ownCart','cart',0,133.1,{w:2.6,l:1.3})
    // What the roof brings down over the hatch.
    ops.put('hatchBeam','barricade',-8.6,45.2,{w:2.2,l:.7,h:1.2,look:'rafters',state:'broken'})
    // And inside, first across one side and then across the other.
    ops.put('crawlWest','barricade',-12.1,49.9,{w:2.7,l:.6,h:.8,look:'rafters',state:'broken'})
    ops.put('crawlEast','barricade',-9.2,49.9,{w:3,l:.6,h:.8,look:'rafters',state:'broken'})
    ops.put('hatchFall','barricade',-11,46.2,{w:1.9,l:.8,h:1.5,look:'rafters',state:'broken'})
  },
  // Dusk takes most of the light. A lantern lights its owner better than it
  // lights anybody else.
  light(ops,p,a){
    if(ops.facts.hour!=='dusk') return .9
    const fires=[[1.2,113],[-10.5,50]]
    let value=.3
    for(const [x,d] of fires) value=Math.max(value,1-Math.max(0,distance({x,d},p)-2.5)/7)
    if(a?.lantern && distance(a,p)<7) value=Math.max(value,1)
    return value
  },
  // One metre from the ground to the boards. He goes in on his elbows, and
  // nobody stands up in there.
  steer(ops,input){
    if(onElbows(ops.p) && !input.crouch) input={...input,crouch:true}
    const {p,facts}=ops
    let pace=input.pace??1
    if(facts.back) pace*=facts.back==='granny'?.8:.94
    if(p.d>river.south && p.d<river.north) pace*=.62
    return pace===(input.pace??1)?input:{...input,pace}
  },
  always(ops,dt){
    ops.flat=onElbows(ops.p) && ops.p.crouch>.5
    ops.follow(dt)
    shoulder(ops,dt)
    // He passes it again on the way back.
    if(ops.facts.dug>=3) ops.prop('grave','mound',places.grave.x,places.grave.d,{yaw:.5})
  },
  beats:{...village,...waterside}
}
export {crawlSpace}
