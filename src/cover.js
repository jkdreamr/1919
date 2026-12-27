import {clamp,distance,point,rifleHeight} from './field.js'

// Where a man can put something solid between himself and a rifle. The spots
// come from the same blocks that stop feet, eyes and rounds, so nobody hides
// behind a decoration, and a broken cart stops being cover when it breaks.
const spots=new WeakMap()
const headroom=1.3

// Behind something low he folds down and rises to fire over it. Behind
// something tall he stands at the end and leans out past the corner.
function around(b){
  const low=b.h<headroom
  const list=[]
  const w=b.right-b.left,l=b.end-b.start
  const x=(b.left+b.right)/2,d=(b.start+b.end)/2
  for(const [nx,nd,length,depth] of [[0,-1,w,l],[0,1,w,l],[-1,0,l,w],[1,0,l,w]]){
    if(length<.68) continue
    const out=depth/2+(low?1.02:.52)
    if(low){
      const steps=Math.max(0,Math.floor((length-.5)/2.3))
      for(let i=-steps;i<=steps;i++){
        const along=i*1.15
        list.push({x:x+nx*out+nd*along,d:d+nd*out+nx*along,nx,nd,low,block:b})
      }
    }else for(const side of length<1?[1]:[-1,1]){
      const along=side*(length/2-.34)
      list.push({x:x+nx*out+nd*along,d:d+nd*out+nx*along,nx,nd,tx:nd*side,td:nx*side,low,block:b})
    }
  }
  return list
}

// Everything worth hiding behind within reach, without testing any of it.
export function nearbySpots(field,a,reach){
  const found=[]
  const from=(v,s)=>Math.floor((v+s*reach)/16)
  for(let i=from(a.x,-1);i<=from(a.x,1);i++) for(let j=from(a.d,-1);j<=from(a.d,1);j++){
    for(const b of field.sectors.get(j*128+i)??[]){
      if(b.destroyed || b.floor || b.h<.78) continue
      // A long wall is listed in every square it crosses.
      if(Math.floor(clamp(a.x,b.left,b.right)/16)!==i || Math.floor(clamp(a.d,b.start,b.end)/16)!==j) continue
      if(Math.abs(a.x-clamp(a.x,b.left,b.right))>reach || Math.abs(a.d-clamp(a.d,b.start,b.end))>reach) continue
      let list=spots.get(b)
      if(!list) spots.set(b,list=around(b))
      for(const s of list) if(distance(a,s)<=reach) found.push(s)
    }
  }
  return found
}

// Does this place hide him from there, and can he fight back from it?
function test(field,s,threat){
  const eye=threat.y??1.5
  if(!field.open(s.x,s.d,.36)) return null
  if(s.low){
    if(field.visible(s,threat,.74,eye) || !field.visible(s,threat,rifleHeight,eye-.15)) return null
    return {x:s.x,d:s.d,low:true}
  }
  if(field.visible(s,threat,rifleHeight,eye)) return null
  for(const step of [.86,1.25]){
    const peek=point(s.x+s.tx*step,s.d+s.td*step)
    if(field.open(peek.x,peek.d,.35) && field.visible(peek,threat,rifleHeight,eye-.15)) return {x:s.x,d:s.d,low:false,peek}
  }
  return null
}

// a.mind.cover of everyone on his side is taken. want is the range he would
// like to fight at and keep the closest he may go. Returns null when open
// ground is all there is.
export function findCover(game,a,threat,{reach=12,want=17,keep=7,within,inside=Infinity,closer=Infinity,clear,looks=5}={}){
  const {field}=game
  const taken=[]
  for(const other of [...game.people,...game.locals??[]]){
    if(other!==a && other.hp && !other.hidden && other.side!==-a.side) taken.push(other.side && other.mind?.cover||other)
  }
  if(a.side>0) taken.push(game.p)
  const ranked=[]
  for(const s of nearbySpots(field,a,reach)){
    const x=threat.x-s.x,d=threat.d-s.d
    const range=Math.hypot(x,d)
    if(range<keep || range>closer) continue
    const facing=-(s.nx*x+s.nd*d)/range
    if(facing<.34) continue
    if(within && distance(within,s)>inside) continue
    if(taken.some(b=>Math.abs(b.x-s.x)<1.25 && Math.abs(b.d-s.d)<1.25)) continue
    const travel=distance(a,s)
    // Running across the muzzle to reach a wall is worse than a farther one.
    const across=travel>2?Math.max(0,((s.x-a.x)*(threat.x-a.x)+(s.d-a.d)*(threat.d-a.d))/(travel*distance(a,threat))):0
    ranked.push([travel*.5+Math.abs(range-want)*.22-facing*1.4-(s.low?.7:0)+across*1.1*Math.min(3,travel*.3),s])
  }
  ranked.sort((u,v)=>u[0]-v[0])
  for(const [,s] of ranked.slice(0,looks)){
    const spot=test(field,s,threat)
    if(spot && (!clear || clear(spot.peek??spot)) && (distance(a,s)<.6 || field.visible(a,s,.25,.25,.34) || distance(field.route(a,s),a)>.1)) return spot
  }
  return null
}

// Places within reach of a last sighting that nobody standing on it can see.
// That is where somebody who vanished must have gone.
export function hidingPlaces(field,spot,reach,count){
  const list=[]
  const ranked=nearbySpots(field,spot,reach).map(s=>[distance(spot,s),s]).sort((u,v)=>u[0]-v[0])
  let looks=0
  for(const [,s] of ranked){
    if(list.length===count || looks>8) break
    if(list.some(b=>distance(b,s)<3.2) || distance(spot,s)<1.6 || !field.open(s.x,s.d,.36)) continue
    looks++
    if(!field.visible(spot,s,1.55,.7)) list.push(point(s.x,s.d))
  }
  return list
}
