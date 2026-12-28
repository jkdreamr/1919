import {clamp,distance,point,random} from './field.js'

// The frozen Tumen on one winter night. South is where he comes from. The
// collision map, the ice on screen and the ice under his feet all read this.
export const shore={south:13,north:69}
export const reedbed=point(-7.6,8.4),meet=point(-6.1,7.2),edge=point(-5,11.6)
export const farm=point(-15,89),cartAt=point(8.2,83.5)
// Nam-il's way over. He is the only one who thinks it is a straight line.
export const way=[[-5,13.4],[-4.4,17],[-.8,20.4],[3.4,23],[4.8,27.4],[1.6,31.2],[-3.2,33.8],[-5,38],[-2,42],[1.8,44.6],[2.4,48.6],[-.8,52],[-5.2,54.2],[-5.6,58.6],[-1.4,61.2],[2.6,63.4],[1,68.6]]
// As far as he has ever led anybody without needing luck.
export const known=10
// Between these two bends the wind has swept snow over everything.
export const drift={from:21.4,to:32.4},unknown={from:50,to:68}
export const hole=point(5.6,45.2)
// Where the corporal leaves the way, and where somebody could stand to reach him.
export const wreck=point(3.3,57.2),firm=point(.9,62.4)
// Dead ends that look every bit as white as the way over.
const shelves=[[1.8,18,1.6,2.1],[8.2,31.5,2,2.4],[-7.6,30.2,1.7,2.3],[1.4,37.4,1.6,1.9],[-7.2,45.4,1.8,1.7],[5.6,53.4,2.1,2.2],[-1.6,57,1.2,1.5],[-9.8,61.6,2,2.3],[7.6,60.6,1.9,2.6]]

const grid=new Map(),seeds=random(4471),table=Array.from({length:512},()=>seeds())
const at=(i,j)=>table[(i*37+j*113&511)]
function noise(x,d){
  const i=Math.floor(x),j=Math.floor(d),u=x-i,v=d-j,s=u*u*(3-2*u),t=v*v*(3-2*v)
  return (at(i,j)*(1-s)+at(i+1,j)*s)*(1-t)+(at(i,j+1)*(1-s)+at(i+1,j+1)*s)*t
}
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
// Metres from the line he walks.
export function stray(x,d){
  let best=Infinity
  for(let i=1;i<way.length;i++){
    const [ax,ad]=way[i-1],[bx,bd]=way[i],vx=bx-ax,vd=bd-ad
    const t=clamp(((x-ax)*vx+(d-ad)*vd)/(vx*vx+vd*vd),0,1)
    best=Math.min(best,Math.hypot(x-ax-t*vx,d-ad-t*vd))
  }
  return best
}
// How thin the ice is: 0 would carry an ox, 1 is black and carries nobody.
export function thin(x,d){
  if(d<=shore.south || d>=shore.north) return 0
  const key=Math.round(x*8)*4096+Math.round(d*8)
  if(grid.has(key)) return grid.get(key)
  const rough=(noise(x*.75+9,d*.75)-.5)*1.7+(noise(x*2.3,d*2.3)-.5)*.6
  let value=smooth(1.5,2.9,stray(x,d)+rough)
  for(const [sx,sd,rx,rd] of shelves) value*=smooth(.75,1.25,Math.hypot((x-sx)/rx,(d-sd)/rd)+rough*.22)
  // Against either bank it is frozen to the stones.
  value*=smooth(0,2.4,Math.min(d-shore.south,shore.north-d)-.6+rough*.5)
  grid.set(key,value)
  return value
}
const under=({from,to},d)=>smooth(from-1.4,from+.8,d)*(1-smooth(to-.8,to+1.4,d))
export const covered=d=>Math.max(under(drift,d),under(unknown,d))
export const onIce=p=>p.d>shore.south && p.d<shore.north
export const along=i=>point(...way[clamp(i,0,way.length-1)])
// The last bend of the way somebody has already come past.
export function passed(p){
  let k=0
  for(let i=0;i<way.length;i++) if(distance(p,along(i))<2.2) k=i
  return k
}
