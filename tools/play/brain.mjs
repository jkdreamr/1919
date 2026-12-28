// A stand-in for a player's hands. It reads the same state a person sees on
// screen and answers only with keys, buttons and a limited turn rate. It never
// writes to the game. The headless and browser drivers share it.
import {bearing,chestDrop,clamp,distance,point} from '../../src/field.js'
import {foresee,threatening,throwFrom} from '../../src/grenades.js'

const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle))

export class Brain {
  // skill 0..1 sets reaction time and aiming error, not hidden bonuses.
  constructor({skill=.55,seed=1}={}){
    this.skill=skill
    this.plan={}
    this.seen=new Map()
    let state=seed*7919>>>0
    this.roll=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
    this.stuck=0
    this.side=1
    this.wobble=0
    this.travelled=0
  }
  // plan: {go:{x,d}, near, run, face:{x,d,y}, fight, crouch, keys:['interact'], hold}
  // fight: 'halt' stops to shoot, 'move' shoots on the way, false ignores enemies.
  set(plan){this.plan=plan;this.stuck=0}
  get arrived(){return !!this.done}
  target(game){
    const {p,field,clock}=game
    let best,cost=Infinity
    for(const a of game.people){
      if(a.side!==-1 || !a.hp || a.hidden || a.downed || a.yielded) continue
      const range=distance(p,a),height=1.3-chestDrop(a)
      if(range>(this.plan.range??40) || !field.visible(p,a,p.y,height)){this.seen.delete(a);continue}
      const off=Math.abs(wrap(bearing(p,a)-p.yaw))
      if(!this.seen.has(a)){
        if(off>1.1 && !(clock-(a.shotAt??-9)<.6)) continue
        this.seen.set(a,clock)
      }
      const value=range+off*6-(a.serving==='gunner'?14:0)
      if(value<cost){cost=value;best=a}
    }
    return best
  }
  // A machine gun owns what lies in front of it. Come at it from the side.
  roundGun(game,goal){
    if(!goal || this.skill<.3 || this.plan.direct) return goal
    const {p}=game
    const gun=game.guns?.find(g=>g.side<0 && !g.out && g.state==='up' && distance(p,g)<45 &&
      Math.abs(wrap(bearing(g,p)-g.yaw))<g.arc+.1 && distance(goal,g)<distance(p,g)+6)
    if(!gun) return goal
    const side=wrap(bearing(gun,p)-gun.yaw)<0?-1:1
    for(const s of [side,-side]) for(const far of [16,11,22]){
      const yaw=gun.yaw+s*(gun.arc+.35),at=point(gun.x+far*Math.sin(yaw),gun.d+far*Math.cos(yaw))
      if(game.field.open(at.x,at.d,.4)) return at
    }
    return goal
  }
  // At somebody who was there a moment ago and has got behind something.
  lob(game,out,dt,enemy){
    const {p,clock}=game,t=this.throwing
    if(t){
      out.aim=out.fire=false
      const turn=wrap(t.yaw-p.yaw),lift=t.pitch-p.pitch
      out.dyaw=clamp(turn*(1-Math.exp(-dt*11)),-7*dt,7*dt)
      out.dpitch=clamp(lift*(1-Math.exp(-dt*11)),-7*dt,7*dt)
      out.forward=out.right=0
      out.grenade=clock-t.at<.5 || Math.abs(turn)>.03 && clock-t.at<1.5
      if(!out.grenade && clock-t.at>1.1) this.throwing=null
      return
    }
    if(!(p.grenades>0) || enemy || this.skill<.3 || clock<(this.nextLob??0)) return
    this.nextLob=clock+.7
    const hidden=[...this.seen.entries()].map(([a])=>a).concat(game.people.filter(a=>a.serving==='gunner' && a.side<0))
      .find(a=>a.hp>0 && !a.downed && distance(a,p)>10 && distance(a,p)<24) ?? game.people.find(a=>a.side<0 && a.hp>0 && !a.hidden && !a.downed &&
        clock-(a.shotAt??-99)<4 && distance(a,p)>10 && distance(a,p)<24)
    if(!hidden) return
    const yaw=bearing(p,hidden)+(1-this.skill)*.08*(this.roll()-.5)
    let best=null,miss=3.2
    for(let pitch=-.25;pitch<.6;pitch+=.08){
      const gap=distance(foresee(game,throwFrom({...p,yaw,pitch}),p.y+.08),hidden)
      if(gap<miss) miss=gap,best=pitch
    }
    if(best===null) return
    this.throwing={at:clock,yaw,pitch:best}
    this.nextLob=clock+8
  }
  // What the hands do before the head has finished thinking.
  startled(game,out,dt){
    const {p,clock,field}=game,late=.75-.45*this.skill
    const g=threatening(game)
    if(g && g!==this.fearing?.g) this.fearing={g,at:clock}
    if(!g) this.fearing=null
    else if(clock-this.fearing.at>late && distance(g,p)<6.5){
      let best=0,value=-Infinity
      for(let i=0;i<8;i++){
        const yaw=bearing(g,p)+i*Math.PI/4,to=point(p.x+3*Math.sin(yaw),p.d+3*Math.cos(yaw))
        const worth=distance(g,to)-(field.visible(p,to,.3,.3,.34)?0:5)
        if(worth>value) value=worth,best=yaw
      }
      const turn=wrap(best-p.yaw)
      Object.assign(out,{forward:Math.round(Math.cos(turn)),right:Math.round(Math.sin(turn)),run:true,crouch:false,aim:false,fire:false,grenade:false})
      this.throwing=null
    }
    const rush=game.people.find(a=>a.rush && a.hp>0 && distance(a,p)<2.1)
    if(!rush) this.rushed=null
    else{
      this.rushed??=clock
      if(clock-this.rushed>late-.38 && !game.blow && clock-(this.struck??-9)>.7){
        out.dyaw=clamp(wrap(bearing(p,rush)-p.yaw),-7*dt,7*dt)
        out.tap.push('KeyF')
        this.struck=clock
      }
    }
  }
  think(game,dt){
    const {p,field}=game,{plan}=this
    const out={forward:0,right:0,run:false,crouch:!!plan.crouch,jump:false,aim:false,fire:false,interact:!!plan.interact,dyaw:0,dpitch:0,tap:[]}
    if(p.hp<=0) return out
    const covered=this.stood && dt>0?distance(p,this.stood)/dt:9
    this.stood={x:p.x,d:p.d}
    let goal=typeof plan.go==='function'?plan.go(game):plan.go
    this.done=!goal || distance(p,goal)<=(plan.near??.8)
    goal=this.roundGun(game,goal)
    const armed=game.kind==='long'||game.kind==='short'
    const enemy=plan.fight && armed?this.target(game):null
    let yaw=null,pitch=0
    if(goal && !this.done){
      const way=field.route(p,goal)
      const heading=bearing(p,distance(way,p)>.05?way:goal)
      const turn=wrap(heading-p.yaw)
      const engaged=enemy && (plan.fight==='halt' || p.aim>.4)
      if(engaged){
        // Keep moving toward the goal while the eyes stay on the target.
        if(plan.fight==='move'){out.forward=Math.round(Math.cos(turn));out.right=Math.round(Math.sin(turn))}
      }else if(plan.back){
        // Heels first, with his back to where he is going.
        yaw=heading+Math.PI
        if(Math.abs(wrap(yaw-p.yaw))<.5) out.forward=-1
      }else{
        yaw=heading
        if(Math.abs(turn)<.75) out.forward=1
        out.run=plan.run!==false && Math.abs(turn)<.4
      }
      // Ground covered, not legs moved: a cart pushes back.
      if((out.forward||out.right) && Math.min(p.speed,covered)<.5) this.stuck+=dt
      else this.stuck=Math.max(0,this.stuck-dt*2)
      if(this.stuck>.45){
        // What a person does at an obstruction: step aside, then try jumping it.
        out.right=this.side
        out.jump=this.stuck>1 && this.stuck%0.5<.1
        if(this.stuck>1.8){this.stuck=.5;this.side=-this.side}
      }
    }
    if(plan.jump) out.jump=game.clock%.4<.1
    if(plan.back) out.forward=-1
    // Straight at what he is facing, over it if need be.
    if(plan.ahead) out.forward=1,out.run=plan.run!==false
    if(plan.strafe) out.right=plan.strafe
    if(enemy){
      const height=1.27-chestDrop(enemy)
      const range=distance(p,enemy)
      this.wobble+=dt
      const error=(1-this.skill)*.03
      const sway=error*Math.sin(this.wobble*2.3)+error*.6*Math.sin(this.wobble*5.1+1)
      yaw=bearing(p,enemy)+sway
      pitch=Math.atan2(height-p.y+field.rise(p,enemy),range)+sway*.4
      out.aim=true
      const off=Math.hypot(wrap(yaw-p.yaw),pitch-p.pitch)
      const known=game.clock-this.seen.get(enemy)
      // Behind a machine gun the finger stays down and the eye walks the rounds in.
      if(game.manning) out.fire=known>.55-.3*this.skill && off<Math.max(.018,.5/range)
      else if(p.aim>.8 && known>.55-.3*this.skill && off<Math.max(.012,.2/range)) out.fire=!this.pressed
      if(game.reload && plan.fight==='halt') out.crouch=true
      // Behind a machine gun the trigger stays down while it points about right.
      if(game.manning){
        out.aim=out.crouch=false
        out.fire=known>.2 && Math.abs(wrap(yaw-p.yaw))<.06
      }
    }else if(plan.shoot){
      // Something that holds still. The hand still has to settle first.
      const at=plan.shoot,range=distance(p,at)
      this.wobble+=dt
      const error=(1-this.skill)*.022
      yaw=bearing(p,at)+error*Math.sin(this.wobble*2.3)
      pitch=Math.atan2((at.y??.4)+field.ground(at)-p.y-field.ground(p),range)+error*.4*Math.sin(this.wobble*3.1)
      out.aim=true
      if(p.aim>.9 && Math.hypot(wrap(yaw-p.yaw),pitch-p.pitch)<Math.max(.01,.16/range)) out.fire=!this.pressed
    }else if(plan.face){
      const at=typeof plan.face==='function'?plan.face(game):plan.face
      if(at && (this.done || !goal)){
        yaw=bearing(p,at)
        // What he is sitting on is not something to look at.
        pitch=Math.atan2((at.y??1.3)-p.y,at.y===undefined?Math.max(1,distance(p,at)):distance(p,at))
      }
    }
    if(yaw!==null){
      // A quick but human wrist: at most 7 rad/s, easing onto the target.
      const limit=7*dt
      out.dyaw=clamp(wrap(yaw-p.yaw)*(1-Math.exp(-dt*(9+8*this.skill))),-limit,limit)
      out.dpitch=clamp((pitch-p.pitch)*(1-Math.exp(-dt*10)),-limit,limit)
    }
    if(armed && plan.fight) this.lob(game,out,dt,enemy)
    this.startled(game,out,dt)
    this.pressed=out.fire
    if(plan.tap){out.tap.push(...[plan.tap].flat());plan.tap=null}
    return out
  }
}
