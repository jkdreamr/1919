import {arrive} from './arrivals.js'
import {clamp,distance,point} from './field.js'
import {able} from './wounded.js'
import {gunSpot} from './raidLayout.js'

// Men sent across open ground at a machine gun. They come round the houses
// west and east of the road, turn about, and cross it a few strides at a time,
// one half down and firing while the other is up. All of it happens where the
// man behind the gun can see it. The last two figures of a key are his group
// and his place in it, so a retry knows them too.
const gates=[point(-7,60),point(11.4,56.4)]
const line=[57.5,54]
const lanes=[[-5,-7.4,-2.8,-9.6,-.8,-11.4],[3.4,1.2,5.4,-.9,7,-2.8]]
const sides=[[point(-12.4,50),point(-9.6,41.5),point(-6.2,38)],[point(6,51.6),point(5.2,44),point(4.6,39)]]
const away=[point(-10,74),point(13,57)]

export function wave(game,unit,row,count,name=unit){
  const gate=gates[row%2],from=arrive(game,Array.from({length:count},(_,i)=>point(gate.x+(row%2?.8:-.8)*(i%2),gate.d+i*.9)),{min:20})
  return from.map((at,i)=>game.enemy(at,unit,{key:name+row+i,leg:0,face:gunSpot}))
}

// `home` lets them come all the way. Until then they stay down short of him.
export function assault(game,a,dt,home=true){
  const {clock,p}=game,m=a.mind
  if(a.past || a.hurry || a.stun>0 || distance(a,p)<8) return false
  const row=+a.key.at(-2),i=+a.key.at(-1),side=row%2
  m.pressure=Math.max(0,m.pressure-dt*.5)
  const stay=()=>{
    a.guardPoint??=point(a.x,a.d)
    if(!game.dugIn(a,dt)) a.duck=(a.duck||0)+(.9-(a.duck||0))*(1-Math.exp(-dt*9))
    return true
  }
  const run=(goal,speed)=>{
    a.guardPoint=null
    a.duck=(a.duck||0)*Math.exp(-dt*10)
    a.aim=.3
    game.walk(a,goal,speed,dt)
    return distance(a,goal)<.7
  }
  // Two of them are down. The others drop where they are, or look for a way
  // round, and whoever lay there long enough crawls out of it again.
  if(a.shaken==null && game.people.filter(b=>b.unit===a.unit && b.key.slice(0,-1)===a.key.slice(0,-1) && !able(b)).length>1){
    a.shaken=i%4===3 && distance(a,gunSpot)>9?1:0
    Object.assign(a,{leg:0,guardPoint:null,restUntil:clock+1.4+1.4*m.roll()})
  }
  if(a.shaken===0){
    if(clock>a.restUntil) game.leave(a,away[side])
    return stay()
  }
  if(a.shaken){
    const goal=sides[side][a.leg]
    if(!goal) return false
    if(run(goal,4.7)) a.leg++
    return true
  }
  a.startAt??=clock+.2*i+.9*(i%2)
  if(clock<a.startAt) return true
  if(clock<(a.restUntil??0) || a.leg>(home?3:2)) return stay()
  const lane=lanes[side][i%6]
  if(run(point(lane*(1-.13*a.leg),line[side]-5.6*a.leg+.8*Math.sin(a.seed)),4.7+.4*(i%2))) Object.assign(a,{leg:a.leg+1,restUntil:clock+1.25+.8*m.roll()})
  return true
}
