import {bearing,distance,point} from './field.js'

// A family leaving together. They open the door when somebody comes for them,
// walk at the pace of the slowest, drop when a round passes close, and get up
// again when it is over. Soldiers who reach the door first march them away.
//
// inside → leaving → pinned ⇄ leaving → safe
// inside → taken → (freed) leaving, or gone
const spacing=1.15

export class Household {
  // spec: {door:{x,d,yaw}, people:[[role,props]], pace, calls, thanks}
  constructor(ops,id,spec){
    Object.assign(this,{ops,id,spec})
    this.state=ops.facts.homes?.[id]??(ops.facts.homes??={},ops.facts.homes[id]={state:'inside',leg:0})
    this.people=spec.people.map(([role,props={}],i)=>{
      const name=props.key??id+i
      const known=ops.who(name)
      if(known) return known
      const {door}=spec
      return ops.cast(name,role,door.x-Math.sin(door.yaw)*.75,door.d-Math.cos(door.yaw)*.75,
        {hidden:true,activity:'escape',house:id,watch:false,yaw:door.yaw,...props})
    })
  }
  get at(){return this.state.state}
  get out(){return !['inside','gone'].includes(this.at)}
  get safe(){return this.at==='safe'}
  get lost(){return this.at==='gone'}
  get settled(){return this.safe || this.lost}
  get lead(){return this.people[0]}
  get door(){return this.spec.door}
  set(state,more={}){Object.assign(this.state,{state,...more})}
  // route: [[x,d],...] the last point is where they stop.
  open(route,by){
    const {ops,door}=this
    ops.set(this.spec.gate,'open',ops.p)
    this.set('leaving',{route,leg:0,by,quietFor:0})
    for(const [i,a] of this.people.entries()){
      Object.assign(a,{hidden:false,emerge:i*.7,seated:false,path:null,dest:null,captive:null})
      if(!a.placed) Object.assign(a,{x:door.x-Math.sin(door.yaw)*.55,d:door.d-Math.cos(door.yaw)*.55,yaw:door.yaw,placed:true})
    }
    ops.game.emit('door',door)
  }
  reroute(route){
    this.set(this.at==='pinned'?'pinned':'leaving',{route,leg:nearestLeg(this.lead,route)})
    for(const a of this.people) a.waypoint=null
  }
  take(soldiers,exit){
    const {ops}=this
    if(this.at!=='inside') return
    ops.set(this.spec.gate,'broken')
    this.set('taken',{exit,unit:soldiers[0].unit})
    for(const [i,a] of this.people.entries()){
      Object.assign(a,{hidden:false,emerge:.4+i*.6,captive:true,path:null})
      if(!a.placed) Object.assign(a,{x:this.door.x-Math.sin(this.door.yaw)*.55,d:this.door.d-Math.cos(this.door.yaw)*.55,placed:true})
    }
    ops.game.emit('door',this.door)
  }
  // Somebody who can see them and could still fire.
  threat(a){
    const {ops}=this,{field,clock}=ops
    return ops.enemies.find(b=>!b.calm && !b.captor && distance(a,b)<30 && !(b.mind?.pressure>.5) &&
      !(b.target && b.target!==a && clock-(b.shotAt??-9)<4 && distance(a,b)>13) && field.visible(b,a,1.5,1.1))
  }
  update(dt){
    const {ops,state}=this,{game,clock}=ops
    if(!this.out || this.at==='over') return
    if(this.at==='safe'){
      for(const [i,a] of this.people.entries()) this.settleIn(a,i,dt)
      return
    }
    // Out through the dark of the doorway, one after another.
    for(const a of this.people){
      if(a.emerge==null || a.emerge===false) continue
      a.emerge-=dt
      if(a.emerge>0) continue
      const {door}=this
      const step=2.1*dt
      a.x+=Math.sin(door.yaw)*step
      a.d+=Math.cos(door.yaw)*step
      a.yaw=door.yaw
      a.walk=1
      if(a.emerge<-.72 || a.emerge<-.4 && ops.field.open(a.x,a.d,.36)) a.emerge=null
    }
    if(this.at==='taken') return this.marched(dt)
    const ready=this.people.filter(a=>a.emerge==null)
    if(!ready.length || state.held) return
    const lead=ready[0]
    // Fear first. They run again as soon as somebody gives them the chance.
    const shot=ready.some(a=>a.duckUntil>clock)
    const danger=this.threat(lead)
    state.quietFor=danger||shot?0:(state.quietFor??0)+dt
    if(this.at==='leaving' && (shot || danger && distance(danger,lead)<22)){
      this.set('pinned',{pinnedFor:0})
      ops.beat?.pinned?.(ops,this)
    }
    if(this.at==='pinned'){
      state.pinnedFor=(state.pinnedFor??0)+dt
      for(const a of ready){
        a.duckUntil=Math.max(a.duckUntil||0,clock+.3)
        a.walk=0
      }
      const covered=clock<(game.coverUntil??0)
      if(state.quietFor>(covered?.3:1.1) || covered && state.pinnedFor>1.2 || state.pinnedFor>9){
        this.set('leaving',{quietFor:0,dash:clock+3.4})
        for(const a of ready) a.duckUntil=Math.min(a.duckUntil,clock)
      }else return
    }
    const {route}=state
    const goal=route[state.leg]
    const last=state.leg===route.length-1
    const slowest=Math.min(...this.people.map(a=>a.speed??3))*(clock<(state.dash??0)?1.18:1)
    for(const [i,a] of ready.entries()){
      if(a.down) continue
      // Nobody runs ahead of a child or a grandmother.
      const behind=Math.max(...ready.slice(i+1).map(b=>distance(a,b)),0)
      const ahead=i?ready[i-1]:null
      let target,pace=slowest
      if(!ahead){
        target=point(goal[0],goal[1])
        if(behind>3.4) pace*=.25
      }else{
        const gap=distance(a,ahead)
        target=gap>spacing+2.5 || last && distance(ahead,point(goal[0],goal[1]))<1.4?point(goal[0]+.8*(i%2?1:-1),goal[1]-.7*i):ahead
        if(target===ahead && gap<spacing) continue
        if(gap>2.4) pace*=1.25
      }
      if(target!==ahead && !ops.field.open(target.x,target.d,.36)) target=ops.field.nearest(target.x,target.d)
      this.walk(a,target,pace,dt)
    }
    if(distance(lead,point(goal[0],goal[1]))>(last?1.1:1.5) && !(lead.blockedFor>5)) return
    lead.blockedFor=0
    if(!last){
      state.leg++
      for(const a of ready) a.waypoint=null
      return
    }
    if(ready.length<this.people.length || ready.some(a=>distance(a,lead)>4.5)) return
    this.set('safe')
    for(const a of ready) a.waypoint=null
    ops.beat?.arrived?.(ops,this)
    ops.arrived=true
  }
  walk(a,target,pace,dt){
    const {ops}=this
    const x=a.x,d=a.d
    ops.game.walk(a,target,pace,dt)
    // A shoulder, a cart or a shut gate. Look for another way before giving up.
    const moved=Math.hypot(a.x-x,a.d-d)>pace*dt*.2
    a.blockedFor=moved?0:(a.blockedFor??0)+dt
    if(a.blockedFor>.8 && ops.clock>(a.pathTime??0)-.1){
      const side=Math.floor(a.blockedFor*1.3)%2?1:-1
      const yaw=bearing(a,target)+side*1.35
      const aside=point(a.x+Math.sin(yaw),a.d+Math.cos(yaw))
      if(ops.field.open(aside.x,aside.d,.36)) Object.assign(a,{waypoint:aside,pathTime:ops.clock+.55})
    }
  }
  marched(dt){
    const {ops,state}=this
    const guards=ops.people.filter(a=>a.unit===state.unit && a.hp>0 && !a.retreating && !a.fled)
    const holding=guards.filter(a=>distance(a,this.lead)<14 && !(a.target && a.mind?.pressure>.6))
    if(!guards.length || !holding.length){
      state.freeFor=(state.freeFor??0)+dt
      if(state.freeFor>1.2){
        for(const a of this.people) a.captive=null
        this.set('leaving',{route:this.spec.route,leg:nearestLeg(this.lead,this.spec.route),freed:true,quietFor:0})
        ops.beat?.freed?.(ops,this)
      }
      return
    }
    state.freeFor=0
    const exit=point(state.exit[0],state.exit[1])
    for(const [i,a] of this.people.entries()){
      if(a.emerge!=null) continue
      const ahead=i?this.people[i-1]:null
      if(ahead && distance(a,ahead)<spacing) continue
      this.walk(a,ahead?.emerge==null&&ahead?ahead:exit,1.35,dt)
    }
    if(distance(this.lead,exit)>2) return
    const {p,field}=ops
    if(this.people.some(a=>distance(a,p)<30 && field.visible(p,a,p.y,1.2))) return
    for(const a of this.people) Object.assign(a,{hidden:true,post:true})
    for(const a of guards) Object.assign(a,{fled:true,hidden:true,side:0,post:true})
    this.set('gone')
    ops.beat?.gone?.(ops,this)
    ops.save()
  }
  // Safe people sit down close together and stop being afraid.
  settleIn(a,i,dt){
    if(a.seated || a.path) return
    const {ops,state}=this
    const [x,d]=state.route.at(-1)
    const spot=this.seat??=ops.field.nearest(x,d)
    const own=ops.field.nearest(spot.x+(i%2?1:-1)*(.55+.35*Math.floor(i/2)),spot.d-.6*Math.floor(i/2))
    if(distance(a,own)>.5 && (a.settling=(a.settling??0)+dt)<4) ops.game.walk(a,own,1.7,dt)
    else{
      a.seated=!a.standing
      a.walk=0
      const other=this.people[i?0:1]
      if(other) a.yaw=bearing(a,other)
    }
  }
}

export function nearestLeg(a,route){
  let best=0,gap=Infinity
  for(const [i,[x,d]] of route.entries()){
    const range=distance(a,point(x,d))-i*.6
    if(range<gap){gap=range;best=i}
  }
  return best
}
