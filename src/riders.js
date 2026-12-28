import {bounce,saddle,strideOf} from './gait.js'
import {inView} from './arrivals.js'
import {bearing,clamp,distance,point} from './field.js'

// Mounted police. A rider is a plain record {x,d,yaw,speed,rolled,turn} that
// propArt.js draws as a horse, with one of the game's own people in the saddle.
//
// A horse at a gallop is ten times as heavy as a man and can't turn. That is
// all there is to know about it: get out of its line, or put something in
// between that it won't jump.
const {sin,cos,max,min,abs,hypot,PI}=Math
const around=a=>Math.atan2(sin(a),cos(a))
// How far above his soles a standing man would touch the saddle.
const hips=.77
export const eye=2.3

export function seatRider(r){
  const {man,yaw,speed,rolled}=r,up=bounce(speed,rolled),rear=r.rear??0
  if(!man) return
  const gallop=clamp((speed-3)/4,0,1)
  Object.assign(man,{x:r.x-(.06+.5*rear)*sin(yaw),d:r.d-(.06+.5*rear)*cos(yaw),yaw,hidden:!!r.hidden,
    lift:saddle-hips+up+.34*rear,pose:'ride',walk:0,path:null,dest:null,waypoint:null,seated:false,duck:0,
    riding:{gallop,pull:max(r.pull??0,rear),beat:rolled*2.4,reach:r.reach??0}})
}

export class Riders {
  constructor(ops,names){
    this.ops=ops
    this.game=ops.game
    this.list=names.map((name,i)=>{
      const man=ops.who(name)
      Object.assign(man,{hidden:true,hunting:true,guided:true,story:true,side:0,hp:100,name:i?'Conscript':'Sergeant',seated:false,down:0,path:null,dest:null,post:null,shelter:null})
      return {man,x:0,d:-300,yaw:0,speed:0,rolled:0,turn:0,hidden:true,rear:0,rest:0}
    })
    ops.riders=this.list
  }
  // Comes along a path and rides on out of it. calm keeps him from hitting
  // anybody, and away means that nobody will miss him at the end of it.
  send(i,path,speed=8.6,more={}){
    const r=this.list[i],[x,d]=path[0]
    Object.assign(r,{x,d,yaw:Math.atan2(path[1][0]-x,path[1][1]-d),path:path.slice(1).map(([x,d,pace])=>({x,d,pace})),pace:speed,speed:speed*.8,hidden:false,rear:0,mode:'path',passed:false,rest:0,calm:false,away:false,...more})
    seatRider(r)
    return r
  }
  gone(i){Object.assign(this.list[i],{hidden:true,mode:null,speed:0});seatRider(this.list[i])}
  dismiss(){
    for(const [i,r] of this.list.entries()) this.gone(i),Object.assign(r.man,{pose:null,lift:0,riding:null,hunting:false})
    this.ops.riders=null
  }
  get about(){return this.list.filter(r=>!r.hidden)}

  update(dt){
    for(const r of this.list) if(!r.hidden){
      const yaw=r.yaw,before=r.rolled
      if(r.mode==='path') this.follow(r,dt)
      else if(r.mode==='hunt'){
        const {x,d}=r,{field}=this.game
        this.hunt(r,dt)
        // His shoulder slides along what he has run into.
        if(!field.open(r.x,r.d,.3) && field.open(x,d,.3)){
          if(field.open(r.x,d,.3)) r.d=d
          else if(field.open(x,r.d,.3)) r.x=x
          else Object.assign(r,{x,d})
          Object.assign(r,{speed:min(r.speed,1.8),phase:'round'})
        }
      }
      else this.pace(r,0,dt)
      r.turn=dt?around(r.yaw-yaw)/dt:0
      r.rolled+=r.speed*dt
      // Three beats and a gap, or two, or four. The ground says which.
      const stride=strideOf(r.speed),step=r.speed<4.5?stride/2:stride
      if(r.speed>.6 && Math.floor(r.rolled/step)!==Math.floor(before/step)) this.game.emit(r.speed<4.5?'hoof':'gallop',r)
      this.trample(r)
      seatRider(r)
    }
  }
  pace(r,to,dt,rate=6){
    r.speed+=clamp(to-r.speed,-dt*rate*1.6,dt*rate)
    const step=r.speed*dt
    r.x+=sin(r.yaw)*step
    r.d+=cos(r.yaw)*step
  }
  steer(r,yaw,dt,rate){r.yaw+=clamp(around(yaw-r.yaw),-dt*rate,dt*rate)}
  follow(r,dt){
    const at=r.path[0]
    if(!at){
      if(r.end) return r.end(r)
      if(r.away && !inView(this.game,r)) r.hidden=true
      return this.pace(r,0,dt)
    }
    const gap=distance(r,at)
    if(gap<max(1.1,r.speed*.22)) return void r.path.shift()
    this.steer(r,bearing(r,at),dt,2.3)
    // He slows down for a corner he couldn't take.
    const off=abs(around(bearing(r,at)-r.yaw))
    this.pace(r,(at.pace??r.pace)*(off>.7?.55:1),dt)
  }
  // Room at the end of it, and nothing on the way there: a rail is thin.
  clear(r,ahead,wide=.62){
    const {field}=this.game,at=(s,wide)=>field.open(r.x+s*sin(r.yaw),r.d+s*cos(r.yaw),wide)
    for(let s=.6;s<ahead;s+=.6) if(!at(s,.3)) return false
    return at(ahead,wide)
  }
  // After him by himself: line up, go, overshoot, come round again.
  hunt(r,dt){
    // Whoever he has picked out: usually Jun-seo, sometimes somebody slower.
    const {game}=this,{field}=game,p=r.prey??game.p
    const gap=distance(r,p),yaw=bearing(r,p),off=around(yaw-r.yaw),within=!r.pen || r.pen(p)
    if(r.rear>0 && r.halt){
      r.rear=clamp(r.rear+dt*(r.halt>.55?3.4:-2.6),0,1)
      r.halt-=dt
      r.speed=0
      if(r.halt<=0) r.halt=0,r.rear=0,r.turnBack=.9
      return
    }
    if(r.turnBack>0){
      // Away from whatever stopped him, on the spot.
      r.turnBack-=dt
      this.steer(r,r.yaw+(off>0?1:-1),dt,2.6)
      return this.pace(r,this.clear(r,1.7)?1.6:0,dt)
    }
    const line=field.visible(r,p,.95,.95,.45),to=r.roam && !line?r.roam:p
    if(r.phase==='charge'){
      if(!this.clear(r,1.5+r.speed*.12)){
        if(r.speed>3){
          Object.assign(r,{phase:'round',halt:1.05,rear:.05})
          game.emit('snort',r)
          return
        }
        r.phase='round'
      }
      // He can bend his line a little and no more.
      if(gap>2.2 && cos(off)>.2) this.steer(r,yaw,dt,r.keen??.85)
      this.pace(r,r.top??9.2,dt,7.5)
      if(cos(off)<0 && gap>4.5 || !within && gap>7) r.phase='round'
      return
    }
    // Round in a curve at a canter, never closer to a wall than he can see over.
    if(!this.clear(r,2.6,.8)){
      // Nearly on the spot, to whichever side has room.
      if(!(r.wayUntil>this.ops.clock)){
        const want=bearing(r,to)
        r.wayUntil=this.ops.clock+.6
        r.way=[0,.4,-.4,.8,-.8,1.2,-1.2,1.6,-1.6,2.1,-2.1,2.6,-2.6,PI].map(k=>want+k).find(yaw=>this.clear({...r,yaw},2.4,.55))??r.yaw+PI
      }
      this.steer(r,r.way,dt,2.9)
      return this.pace(r,abs(around(r.way-r.yaw))>.5?.8:this.clear(r,1.5,.55)?3.4:.4,dt)
    }
    this.steer(r,bearing(r,to),dt,1.75)
    this.pace(r,abs(around(bearing(r,to)-r.yaw))>.9?4.4:5.6,dt)
    if(line && abs(off)<.24 && gap>6.5 && within){
      r.phase='charge'
      r.passed=false
      game.emit('panic',r)
    }
  }
  // Anybody else who is standing where he rides. Tells whoever asked.
  ride(r,a){
    const dx=a.x-r.x,dd=a.d-r.d,along=dx*sin(r.yaw)+dd*cos(r.yaw),across=dx*cos(r.yaw)-dd*sin(r.yaw)
    return !r.hidden && r.speed>3.5 && along>-.7 && along<1.3 && abs(across)<.85
  }
  // Shoulder and knee. It throws him down, it doesn't kill him.
  trample(r){
    const {game,ops}=this,{p}=game
    if(r.calm || r.speed<3.5 || game.vault || ops.clock-(this.struck??-9)<2.6 || ops.hunt?.held || p.hp<=0) return
    const dx=p.x-r.x,dd=p.d-r.d,along=dx*sin(r.yaw)+dd*cos(r.yaw),across=dx*cos(r.yaw)-dd*sin(r.yaw)
    r.reach=along>-.4 && along<3.4 && abs(across)<2.3?min(1,(r.reach??0)+.14):max(0,(r.reach??0)-.08)
    if(along<-.7 || along>1.25) return
    if(abs(across)>.78){
      if(abs(across)<1.5 && !r.passed){
        r.passed=true
        p.landing=.55
        this.close=(this.close??0)+1
      }
      return
    }
    // At a trot he is only pushed out of the way.
    const hard=r.speed>6.6
    this.struck=ops.clock
    r.passed=true
    if(hard) this.hits=(this.hits??0)+1,game.damage(p,34,r)
    if(p.hp<=0) game.fate='The horses ran you down'
    p.landing=1
    const side=Math.sign(across)||1,to=point(p.x+side*1.5*cos(r.yaw)+.8*sin(r.yaw),p.d-side*1.5*sin(r.yaw)+.8*cos(r.yaw))
    const at=game.field.nearest(to.x,to.d)
    if(distance(at,p)<3) ops.glide(at.x,at.d,.45)
    game.emit('fall',p)
  }
}
