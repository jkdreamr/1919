// Ground surface of the 1920 mountain battlefield. Pure arithmetic, so the
// simulation, the renderer and tests all stand on the same hill.
// x is metres east, d is metres north, the result is metres up.
const smooth=(a,b,t)=>{
  const s=Math.max(0,Math.min(1,(t-a)/(b-a)))
  return s*s*(3-2*s)
}
const bump=(offset,width)=>Math.exp(-((offset/width)**2))
const mix=(a,b,t)=>a+(b-a)*t

export const bounds={width:58,start:-42,end:155}
export const deck={x:30,d:105,halfLength:8,halfWidth:2.6,height:.9}

export const streamX=d=>30+3.4*Math.sin((d-37)*Math.PI/38)
export const waterHeight=d=>-1.02+.004*(d+42)+2.4*smooth(108,155,d)
// The bed opens out where people cross on foot.
export const streamHalfWidth=d=>3.1+1.7*bump(d-75,9)+.8*bump(d-37,7)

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
  // North draw climbs between two shoulders to the pass.
  h+=2.8*smooth(86,122,d)*(1-smooth(12,24,x))
  h+=6.4*smooth(10,27,Math.abs(x))*smooth(115,142,d)+8*smooth(132,166,d)
  h+=12*smooth(46,68,Math.abs(x))
  h+=.11*Math.sin(x*.43+d*.17)+.09*Math.sin(x*.21-d*.39+1.7)+.05*Math.sin(x*.93+d*.71)
  const half=streamHalfWidth(d),across=Math.abs(x-streamX(d))
  const bed=waterHeight(d)-.17-.13*bump(across,half*.7)
  h=mix(bed,h,smooth(half*.72,half+4.8,across))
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
