import {bearing,clamp,distance,point} from './field.js'
import {inView} from './arrivals.js'

// Market day, from the first volley until the street is empty. Everybody in
// the march has something to do and nobody watches: they throw themselves
// down, run for the gaps between the houses, pull somebody along by the arms,
// beat on doors that open or don't. Whoever was hit stays where he fell.
const {sin,cos,sign,abs,floor,hypot}=Math
const right=Math.PI/2
// The gaps between the houses, on both sides. The last one lies behind the
// rifles, so nobody chooses it.
const gaps=[7.4,16.5,25.5,34.5]
// One of them belongs to somebody Jun-seo stopped a stone for.
const doors=[
  {who:5,x:-6.12,d:12,opens:()=>true},
  {who:17,x:-5.55,d:21,opens:()=>false},
  {who:18,x:5.72,d:21,opens:game=>game.deeds.has('shopSpared')}
]
// The first number is the one who was hit, the second goes back for him.
const pairs=[[33,29,-1,25.5],[23,22,1,25.5],[10,11,1,16.5]]
// Low things a person can get behind.
export const low={36:{x:-3.85,d:30.75},34:{x:4.4,d:30}}
const flat=[1,8,13,20,25,27,30]
const bodyLength=1.02
// The people with names. Some hide where they are until they are needed.
const named={
  master:{path:[[3.9,7.6],[9.6,7.4]],pace:3.4},
  taesik:{path:[[2.4,43.9],[5.4,43.6],[9.4,43.5]],pace:3.6},
  friend:{path:[[.4,23.6]],pace:5,wait:'trample'},
  daughter:{path:[[3.4,33],[4.3,25.6],[7.6,25.5],[11.9,25.2]],pace:4.6},
  granny:{path:[[-1.6,29.4]],pace:1.6,wait:'trample'},
  makdong:{path:[[-2.7,23.2]],pace:2.6,wait:'trample'}
}
const roll=(i,n)=>{const v=sin(i*12.9898+n*78.233+4.1)*43758.5453;return v-floor(v)}
const old=a=>a.role==='woman'?.86:1

function wayOut(a,i,load){
  let best=null
  for(const d of gaps) for(const side of [-1,1]){
    // A stall and a cart stand in front of this one.
    if(side>0 && d===34.5) continue
    const key=side+'/'+d
    const cost=abs(a.d-d)+abs(a.x-side*4.5)*.9+(d>a.d+1.5?6+d-a.d:0)+(load[key]??0)*1.7+roll(i,3)*2
    if(!best || cost<best.cost) best={cost,key,side,d}
  }
  load[best.key]=(load[best.key]??0)+1
  const n=load[best.key]
  return [[best.side*4.3,best.d+.35*(n%3-1)],[best.side*7.6,best.d+.3*(n%3-1)],[best.side*(11.9-.75*floor(n/2)),best.d+(n%2?.45:-.45)]]
}
export const drop=(a,ops,kind,more)=>{
  const {facts,clock}=ops
  const litter=facts.litter??=[]
  if(litter.length>25) return
  litter.push({kind,x:+(a.x+.3*sin(clock*9)).toFixed(2),d:+(a.d+.3*cos(clock*7)).toFixed(2),yaw:+(clock*3%6).toFixed(2),...more})
}

export function scatter(ops,restore=false){
  const {game}=ops,{crowd}=game,load={}
  const spoken=new Set([31,32,...pairs.flatMap(pair=>pair.slice(0,2))])
  for(const [i,a] of crowd.entries()){
    Object.assign(a,{path:null,wave:0,called:false,away:false,watch:false,gaze:null})
    if(a.shelter){a.flee={kind:'gone'};continue}
    if(!a.hp || spoken.has(i)) continue
    const door=doors.find(door=>door.who===i)
    a.flee={kind:door?'door':low[i]?'low':flat.includes(i)?'flat':'run',at:.08+.55*roll(i,1),path:wayOut(a,i,load),pace:(4.1+.9*roll(i,2))*old(a),door,i}
  }
  for(const [w,h,side,d] of pairs){
    const wounded=crowd[w],helper=crowd[h]
    if(wounded.shelter || helper.shelter) continue
    wounded.flee={kind:'hit',at:.1,by:helper,i:w}
    helper.flee={kind:'drag',at:.5,who:wounded,i:h,path:[[side*4.2,d],[side*7.6,d],[side*10.6,d]].map(([x,d])=>point(x,d))}
  }
  if(!restore) return
  // Coming back to it later, only those who could not run are still here.
  for(const a of crowd) if(a.hp && a.flee && a.flee.kind!=='low') Object.assign(a,{hidden:true,path:null,dest:null,flee:null})
  for(const [i,at] of Object.entries(low)) if(crowd[i].hp) Object.assign(crowd[i],ops.field.nearest(at.x,at.d))
}

const lower=(a,dt,to,rate=2.6)=>{a.down=clamp((a.down||0)+clamp(to-(a.down||0),-dt*rate,dt*rate),0,1)}
const run=(ops,a,f)=>{
  f.stage='run'
  a.down=0
  ops.send(a,f.path,f.pace,{leaving:true})
}

export function flee(ops,dt){
  const {game,clock}=ops,{crowd,field}=game,t=game.panic
  if(t===undefined) return
  for(const a of crowd){
    const f=a.flee
    if(!f || !a.hp || a.hidden) continue
    if(t<f.at) continue
    const age=t-f.at
    if(!f.stage){
      f.stage='shock'
      if(a.flag) drop(a,ops,'taegukgi',{crumpled:1+f.i%3})
      else if(roll(f.i,4)<.45) f.lose=.5+roll(f.i,5)*.9
    }
    if(f.lose && age>f.lose) f.lose=0,drop(a,ops,roll(f.i,6)<.4?'gat':'sandals',{single:true})
    // Bent double until he is round the corner.
    if(f.kind!=='hit' && !a.down) a.duckUntil=clock+.25
    if(f.kind==='gone'){
      if(a.dest) continue
      a.seated=true
      if(!inView(game,a)) a.hidden=true
    }else if(f.kind==='run'){
      if(f.stage==='shock' && age>.3+.5*roll(f.i,7)) run(ops,a,f)
    }else if(f.kind==='flat'){
      const stay=2.2+3.4*roll(f.i,8)
      if(f.stage==='shock'){
        a.yaw+=clamp(Math.atan2(sin(bearing(rifles,a)-a.yaw),cos(bearing(rifles,a)-a.yaw)),-dt*6,dt*6)
        lower(a,dt,age<stay?.9:0,age<stay?3.4:1.5)
        if(age>stay && !a.down) run(ops,a,f)
      }
    }else if(f.kind==='low') hideLow(ops,a,f,dt)
    else if(f.kind==='door') beatOn(ops,a,f,dt)
    else if(f.kind==='hit') hit(a,f,dt)
    else if(f.kind==='drag') haul(ops,a,f,dt,field)
  }
}
const rifles=point(0,47)

// Everybody else in the road when it starts. Whoever Jun-seo sent into the
// lanes doesn't stop there to watch.
export function clearStreet(ops){
  const {game,facts,clock}=ops
  if(game.past('trample')) return
  for(const [id,plan] of Object.entries(named)){
    const a=ops.who(id)
    if(!a || !a.hp || a.hidden || distance(a,point(...plan.path[0]))>24 || plan.wait && (game.past(plan.wait) || game.at(plan.wait))) continue
    if(!(facts.scared??=[]).includes(id)) facts.scared.push(id),ops.send(a,plan.path,plan.pace,{leaving:!plan.wait})
    a.duckUntil=clock+.3
  }
  for(const id of ['elder','reader','young','boy','inlaw','washer1','washer2','potter','weaver','oldman','student','cloth','rice','carter']){
    const a=ops.who(id)
    if(!a?.hp || a.hidden || a.down || a.under || a.lost || id===facts.victim) continue
    a.duckUntil=clock+.3
    if(!id.startsWith('washer') && !a.path?.length) a.leaving=true
  }
}

function hideLow(ops,a,f){
  if(f.stage==='shock'){
    f.stage='low'
    const {x,d}=low[f.i]
    ops.send(a,[[x,d]],4.2)
  }
  cower(ops,a)
}
// Head down behind whatever there is, and away once the rifles have gone past.
export function cower(ops,a){
  a.duckUntil=ops.clock+.3
  if(a.path?.length) return
  a.seated=true
  if(ops.game.past('trample') && !inView(ops.game,a)) a.hidden=true
}

function beatOn(ops,a,f,dt){
  const {game}=ops,{door}=f
  if(f.stage==='shock'){
    f.stage='to'
    ops.send(a,[[door.x-sign(door.x)*.78,door.d]],f.pace)
  }
  if(f.stage==='to'){
    if(a.path?.length) return
    f.stage='beat'
    f.since=ops.clock
    f.knocks=0
  }
  if(f.stage==='beat'){
    const age=ops.clock-f.since
    a.pose='pound'
    // Up on the step, close enough to reach.
    a.staged=true
    a.lift=Math.min(.42,(a.lift||0)+dt*1.7)
    a.x+=clamp(door.x-sign(door.x)*.42-a.x,-dt*1.4,dt*1.4)
    a.duckUntil=0
    a.yaw+=clamp(Math.atan2(sin(sign(door.x)*right-a.yaw),cos(sign(door.x)*right-a.yaw)),-dt*7,dt*7)
    if(age>f.knocks*.42) f.knocks++,game.emit('wood',a)
    if(age<2.6+roll(f.i,9)) return
    a.pose=null
    if(!door.opens(game)){
      f.stage='down'
      return
    }
    f.stage='in'
    f.since=ops.clock
    ops.facts.ajar=[...ops.facts.ajar??[],f.i]
    game.emit('door',a)
  }
  if(f.stage==='down'){
    // Nobody came. Off the step again and on.
    const off=door.x-sign(door.x)*.8
    a.lift=Math.max(0,a.lift-dt*2)
    a.x+=clamp(off-a.x,-dt*1.8,dt*1.8)
    if(a.lift || abs(off-a.x)>.05) return
    a.staged=false
    run(ops,a,f)
  }
  if(f.stage==='in'){
    // Up on the step and through. The wall is not in the way any more.
    const age=ops.clock-f.since
    if(age<.35) return
    a.staged=true
    a.walk=1
    a.x+=sign(door.x)*dt*1.5
    if(age<1.75) return
    Object.assign(a,{hidden:true,lift:0,walk:0,staged:false})
    ops.facts.ajar=ops.facts.ajar.filter(id=>id!==f.i)
    game.emit('door',point(door.x,door.d))
  }
}
// Which doors stand open just now, for whoever draws them.
export const ajar=ops=>(ops.facts.ajar??[]).map(id=>doors.find(door=>door.who===id)).filter(Boolean)

function hit(a,f,dt){
  if(a.draggedBy) return
  a.path=null
  a.wound=1
  lower(a,dt,.9,3)
}
function haul(ops,a,f,dt,field){
  const {game}=ops,{who}=f
  if(!who.hp || who.hidden){f.kind='run';return}
  if(f.stage==='shock'){
    f.stage='back'
    f.since=ops.clock
  }
  if(f.stage==='back'){
    const near=distance(a,who)
    if(near>1.05 && ops.clock-f.since<7){
      game.walk(a,who,3.7,dt)
      return
    }
    f.stage='drag'
    a.dragging=who
    who.draggedBy=a
    who.down=0
    game.emit('grasp',who)
  }
  const goal=f.path[0]
  if(!goal){
    a.walk=0
    if(!inView(game,a) && !inView(game,who)) for(const b of [a,who]) Object.assign(b,{hidden:true,dragging:null,draggedBy:null})
    return
  }
  if(distance(a,goal)<.5){
    f.path.shift()
    a.waypoint=null
    return
  }
  const {x,d}=a
  game.walk(a,goal,1.55,dt)
  a.walk=dt?hypot(a.x-x,a.d-d)/dt:0
  const gap=distance(a,who)
  if(gap>bodyLength){
    const k=(gap-bodyLength)/gap
    field.move(who,(a.x-who.x)*k,(a.d-who.d)*k,.2)
    if(distance(a,who)>bodyLength+.7) Object.assign(who,field.nearest(a.x+(who.x-a.x)*.7,a.d+(who.d-a.d)*.7))
  }
  who.yaw=bearing(a,who)
}
