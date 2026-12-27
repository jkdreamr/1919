// Ground surface of the 1920 mountain battlefield. Pure arithmetic, so the
// simulation, the renderer and tests all stand on the same hill.
// x is metres east, d is metres north, the result is metres up.
const smooth=(a,b,t)=>{
  const s=Math.max(0,Math.min(1,(t-a)/(b-a)))
  return s*s*(3-2*s)
}
const bump=(offset,width)=>Math.exp(-((offset/width)**2))
const mix=(a,b,t)=>a+(b-a)*t

export const bounds={width:58,start:-42,end:330}
export const deck={x:30,d:226,halfLength:8,halfWidth:2.6,height:3.8}
// The stream rises among the rocks here. North of it lies another valley.
export const spring=252

export const streamX=d=>30+3.4*Math.sin((d-37)*Math.PI/38)
export const waterHeight=d=>-1.02+.004*(d+42)+2.4*smooth(108,155,d)
// The bed opens out where people cross on foot. Past the spring the width
// turns negative, so everything asking for the bank finds it a long way off.
export const streamHalfWidth=d=>3.1+1.7*bump(d-75,9)+.8*bump(d-37,7)-26*smooth(spring,spring+12,d)

export const ridgeX=d=>-31+2.6*Math.sin(d*.052+.4)
export const ridgeHeight=d=>
  (7*smooth(6,33,d)+1.7*bump(d-56,11))*(1-.74*smooth(82,108,d))

export function groundHeight(x,d){
  // The approach forest stands above the valley. The stream leaves past it.
  let h=4.2*(1-smooth(-30,-3,d))*(1-smooth(10,25,x))
  // Broad west ridge, with a shoulder climbing from the command post.
  h+=ridgeHeight(d)*(1-smooth(3,21,x-ridgeX(d)))
  // Low terraces between the village lane and the stream, open at d=8, 55, 95.
  h+=2.5*bump(x-16.5,5)*(smooth(16,26,d)*(1-smooth(44,51,d))+.9*smooth(60,68,d)*(1-smooth(83,92,d)))
  // The lane is worn below the house plots.
  h-=.32*(1-smooth(2.4,5.2,Math.abs(x)))*smooth(12,20,d)*(1-smooth(66,74,d))
  // The lane narrows into a draw between two knolls.
  h+=2.8*smooth(86,122,d)*(1-smooth(12,24,x))+.9*smooth(108,150,d)*smooth(2,10,x)
  // Both banks keep above the water as the stream bed rises.
  h+=2.7*smooth(104,150,d)*smooth(14,24,x)
  h+=2.9*bump(Math.hypot(x+12,d-128.5),5.4)+2.3*bump(Math.hypot(x-12,d-129.5),5)
  // West of it a shoulder climbs to a second crest above the valley floor.
  h+=6.6*smooth(9,25,-x)*smooth(124,152,d)*(1-smooth(204,224,d))
  // Beyond the crossing the ground rises to a saddle, then falls away north.
  h+=6*smooth(233,264,d)-13.5*smooth(268,320,d)
  h+=12*smooth(46,68,Math.abs(x))*(1-.7*smooth(300,345,d))
  h+=.11*Math.sin(x*.43+d*.17)+.09*Math.sin(x*.21-d*.39+1.7)+.05*Math.sin(x*.93+d*.71)
  const half=streamHalfWidth(d),across=Math.abs(x-streamX(d))
  const bed=waterHeight(d)-.17-.13*bump(across,Math.max(.1,half*.7))
  h=mix(bed,h,smooth(half*.72,Math.max(half*.72+.5,half+4.8),across))
  // Earth abutments carry the road up to either end of the crossing.
  const along=Math.abs(x-deck.x)
  const bank=smooth(4.8,6.8,along)*(1-smooth(8.2,13,along))*(1-smooth(2.9,6.6,Math.abs(d-deck.d)))
  return mix(h,deck.height,bank)
}

// Walkable surface. The timber crossing carries people above the stream, so
// its height steps at the rails. Everywhere else it equals the bare ground.
export function mountainHeight(x,d){
  const ground=groundHeight(x,d)
  const above=Math.abs(x-deck.x)<=deck.halfLength && Math.abs(d-deck.d)<=deck.halfWidth
  return above?Math.max(ground,deck.height):ground
}
