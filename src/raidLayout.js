import {distance,point} from './field.js'
import {place} from './objects.js'

// The camp road, seen from the tents looking north. The yard west of the road
// is walled off from the crossroads. Its side gate is barred from inside.
export const start=point(.5,4.4)
export const junction=point(0,32)
export const camp=point(2.2,3.4)
export const gateSpot=point(-4.35,16.4)
export const stoneWall=point(7.4,17.3)
export const bellApproach=point(-4.2,56.15)
export const runnerGate=point(37.2,39.6)
export const market=point(-37.5,33.2)
export const northRoad=point(31,59.2)
export const northPost=point(-13.6,61.6)
export const desk=point(-14.6,60.4)

export const cartAt=point(-1,17.2)
// Two behind the roadblock, two pairs with a rock each to start from, and one
// on the far left who can see round the house.
export const picketPosts=[point(1.4,34.9),point(3.2,34.9),point(-1.5,25.2),point(4.3,30.9),point(-10.7,32.8),point(5.9,30.9),point(9,32.9)]
// The road between the last rock and the cart, and round its wheel to the two
// men on the other side.
export const rush=[point(-1.7,25.2),point(1.1,19.7),point(.95,17)]
// The gap beside the roadblock, where a machine gun has the whole road in front
// of it: south to the tents, or north to the next village.
export const gunSpot=point(-.1,34.2)
// Behind the house on the corner, where nothing from the north can reach a man
// who can't run, and beside the gun, behind the roadblock.
export const corner=point(4.4,25)
export const beside=point(1.45,32.85)
// One in the open by the desk. The others have a rock, a house or a cart
// between them and the crossroads.
export const garrison=[point(-13.4,61.7),point(-10,61.6),point(-3.6,63.3),point(-12.9,67),point(-17,63)]
// The scout's guards. Nobody at the crossroads can see more than the first:
// one behind the tall stand, one behind the stall, two behind the low walls.
export const marketPosts=[point(-36.2,34.6),point(-28.7,35.1),point(-40.6,29.1),point(-39.8,42.8),point(-39.8,21.6)]
// A patrol on its way back, and the wall it reaches before anyone sees it.
export const patrol={from:point(-53,46),to:point(-41,44.2)}
// Where men sent to stop the bell come together before they look for it.
export const bellWest={from:point(-27,68),to:point(-13.4,66.4)}
export const bellEast={from:point(21,45),to:point(13.4,48.6)}

// Where the raid puts people, and where they have to be able to see out.
export const stands=()=>[start,junction,camp,gateSpot,stoneWall,corner,beside,...rush,bellApproach,runnerGate,market,northRoad,northPost,desk,...picketPosts,...garrison,...marketPosts,
  patrol.to,bellWest.to,bellEast.to,...shelter.approach,shelter.bed,shelter.vigil,runnerStart,runnerAhead,...runnerRoute,...marchRoute,...shortcut]
export function layRoad(field){
  for(const at of stands()) field.stand(at)
  const things={
    cart:place(field,{id:'cart',kind:'cart',...cartAt,w:2.6,l:1.3,hp:34}),
    yardSouth:place(field,{id:'yardSouth',kind:'wall',look:'yard',x:-3.4,d:14,w:.3,l:3.2,h:1.95,vaultable:false}),
    gate:place(field,{id:'gate',kind:'gate',x:-3.4,d:16.4,w:.14,l:1.6,barSide:-1,hinge:1}),
    yardNorth:place(field,{id:'yardNorth',kind:'wall',look:'yard',x:-3.4,d:19.45,w:.3,l:4.5,h:1.95,vaultable:false}),
    fence:place(field,{id:'fence',kind:'fence',x:-4.75,d:21.64,w:2.6,l:.14,h:1.7,slat:.43}),
    stones:place(field,{id:'stones',kind:'wall',x:7.4,d:18.4,w:3.8,l:.55,h:1.02}),
    roadblock:place(field,{id:'roadblock',kind:'barricade',x:2.5,d:33.7,w:3.2,l:.7,h:1.08,hp:40}),
    // What the two of them had on the cart, and what the gun is laid behind.
    rice:place(field,{id:'rice',kind:'barricade',look:'rice',x:-.1,d:32.75,w:1.9,l:.46,h:.58,hp:999,surface:'soil',vaultable:true}),
    jarA:place(field,{id:'jarA',kind:'jar',x:-5.55,d:19.8,w:.62,l:.62}),
    jarB:place(field,{id:'jarB',kind:'jar',x:-5.5,d:20.5,w:.56,l:.56}),
    jarC:place(field,{id:'jarC',kind:'jar',x:-4.7,d:20.7,w:.5,l:.5,h:.66}),
    // Low field walls where the runner gets his breath back out of sight.
    fieldWall:place(field,{id:'fieldWall',kind:'wall',x:35.9,d:39.6,w:.55,l:4.4,h:1.12}),
    reedWall:place(field,{id:'reedWall',kind:'wall',x:30.6,d:57.8,w:4.4,l:.55,h:1.12}),
    desk:place(field,{id:'desk',kind:'table',x:desk.x,d:desk.d,w:1.3,l:.7}),
    lamp:place(field,{id:'lamp',kind:'lantern',x:-13,d:58.2,y:1.75})
  }
  return things
}

const yard=a=>a.x<-3.55 && a.x>-6.2 && a.d>12.3 && a.d<21.6
const camped=a=>a.d<9.2 && Math.abs(a.x)<12

// Where the wounded man can go and how he gets there.
export const shelter={
  // From the crossroads side, round the cart's east wheel, into its lee.
  approach:[point(.95,18.7),point(.85,16.1),point(-.5,15.7),point(-1.9,15.72)],
  bed:{x:4.5,d:2.1,yaw:-.4},
  vigil:{x:3.4,d:3.1,yaw:.9},
  covered:a=>yard(a) || camped(a),
  close:game=>['open','broken'].includes(game.things.gate.state),
  cartSide:a=>a.d<16.6 && a.d>14.9 && Math.abs(a.x-cartAt.x)<1.5?{x:-5,d:15}:a,
  exits(game,wounded){
    const {gate}=game.things
    const inside=yard(wounded)
    // He walks past the bedding, so the body he is pulling comes to rest on it.
    const last=[point(-4.75,11.9),point(-4.55,8.9),point(-1,6),point(3.2,4),point(5.2,1.2)]
    if(inside) return last
    if(camped(wounded)) return last.slice(wounded.x<0?3:4)
    if(gate.state==='open' || gate.state==='broken') return [point(-2.6,16.3),point(-4.7,16.1),...last]
    // Behind the boulder, then the tents.
    return [point(-.6,13),point(-1.1,10.8),point(-1.1,6.8),point(3.2,4),point(5.2,1.2)].filter(p=>p.d<wounded.d+.6)
  }
}

// Out from behind the northeast rock, across the street, then the long way
// round by the fields. Every leg of it can be reached before he gets there.
export const runnerStart=point(11.8,42.7)
// By the time anybody has caught his breath the messenger is well on his way.
export const runnerAhead=point(23,35.4)
export const runnerRoute=[point(14.6,38.2),point(24,32.6),runnerGate,point(34.6,50),northRoad,point(8,60.6),point(-9,59.2),northPost]
export const marchRoute=[point(-37,44),point(-34.5,59.5),point(-20,61),northPost]
export const shortcut=[point(-36.6,40.4),point(-27,49),point(-17.5,57)]
export const nearest=(p,points)=>points.reduce((a,b)=>distance(p,b)<distance(p,a)?b:a)
