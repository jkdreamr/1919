// Somebody playing a chapter for the first time. Reads the objective, the
// marker and the prompt a person sees, walks, runs a third of the way, lets
// people finish talking, takes cover when hurt and tries again after dying.
// `hurry` is the opposite: sprint everywhere and skip every line.
import {Pilot} from './headless.mjs'
import {bearing,distance,point} from '../../src/field.js'

const enemies=game=>game.people.filter(a=>a.side===-1 && a.hp>0 && !a.hidden && !a.retreating)

// The near side of a thing, so that the thing itself doesn't hide it.
const short=(p,at)=>{
  const range=distance(p,at),k=Math.max(0,range-.8)/range
  return point(p.x+(at.x-p.x)*k,p.d+(at.d-p.d)*k)
}
export class Visit extends Pilot {
  // listen: hear people out during live steps too, before doing the next thing.
  constructor(game,{hurry=false,seed=1,skill=.45,choose,hz=30,bold=false,sloppy=false,listen=false}={}){
    super(game,{seed,skill,hz})
    this.met=new Set(['Jun-seo'])
    this.pause=0
    Object.assign(this,{hurry,choose,bold,sloppy,listen,pace:seed*3,acted:new Map(),log:[]})
  }
  // Somewhere close that nobody can see right now.
  refuge(){
    const {p,field}=this.game
    const near=enemies(this.game).filter(a=>!a.calm && distance(a,p)<45)
    let best=null,cost=Infinity
    for(let i=0;i<16;i++) for(const r of [1.2,2.4,4,6.5,9]){
      const spot=point(p.x+r*Math.sin(i*Math.PI/8),p.d+r*Math.cos(i*Math.PI/8))
      if(!field.open(spot.x,spot.d,.4) || !field.visible(p,spot,.3,.3,.3)) continue
      const seen=near.filter(a=>field.visible(a,spot,1.5,1)).length
      const value=seen*9+r
      if(value<cost){cost=value;best=spot}
    }
    return best
  }
  decide(){
    const {game}=this,{p,ops}=game
    const step=game.objective
    const plan={near:.55,fight:false,crouch:false,interact:false,run:this.hurry||(this.time+this.pace)%12<4}
    const foes=enemies(game),hot=foes.filter(a=>!a.calm)
    // Nobody with soldiers at his heels stops to hear somebody out.
    const danger=ops?.hunt?.chased || hot.some(a=>distance(a,p)<50)
    if(game.queue.length && !danger){
      if(this.hurry) plan.tap='KeyF'
      else if(!foes.length && !game.step?.live) return plan
    }
    if(this.hurry && game.complete && game.wait>0) plan.tap='KeyF'
    if(this.listen && !danger && !game.lesson){
      // Read a new objective, and look at somebody new when they speak.
      const speaker=game.queue[0]?.split('|')[0]
      if(speaker && !this.met.has(speaker)) this.met.add(speaker),this.pause=this.time+2.5
      if(step.title!==this.title) this.title=step.title,this.pause=Math.max(this.pause,this.time+1.4)
      if(this.time<this.pause) return Object.assign(plan,{face:game.speaker??point(step.x??p.x,step.d??p.d)})
    }
    const goal=point(step.x??0,step.d??p.d)
    plan.go=ops && step.live && !ops.goal?null:goal
    // Stand at the thing and look at it, the way anyone reads a prompt.
    if(ops?.goal) plan.face=ops.flat?{...goal,y:.6}:goal
    // Standing where he was sent, he looks at whoever is talking, not at his feet.
    const voice=ops?.goal && !game.action && distance(p,goal)<2 && game.queue[0] && ops.voice?.(game.queue[0].split('|')[0])
    if(voice && voice!==p && distance(p,voice)<9) plan.face={x:voice.x,d:voice.d}
    if(ops?.mark && step.live && distance(p,ops.mark)<16 && game.field.visible(p,short(p,ops.mark),p.y,.5)) Object.assign(plan,{go:null,shoot:game.wait>0||game.queue.length&&!this.hurry?null:ops.mark})
    // A chore at a time, the nearest first, as somebody would who looks round.
    const chore=!this.sloppy && ops?.todo?.length && ops.todo.reduce((a,b)=>distance(a,p)<distance(b,p)?a:b)
    if(chore) Object.assign(plan,{go:chore,face:{x:chore.x,d:chore.d,y:.4},near:.9})
    else if(ops?.regard && step.live) plan.go=null,plan.face={x:ops.regard.x,d:ops.regard.d}
    else if(ops?.seat && step.live && (ops.seat.fixed || !ops.goal)) plan.go=null,plan.face=ops.seat.eyes??plan.face
    if(ops?.goal && !game.field.open(goal.x,goal.d,.3)) plan.near=1.3
    // Do what it says on the screen.
    if(/C to (keep low|crouch)/.test(ops?.hint??'')) this.lowUntil=this.time+4
    if(this.time<this.lowUntil) plan.crouch=true
    const custom=this.choose?.(game,this,plan)
    if(custom===true) return plan
    if(danger && !(game.panic!==undefined)){
      plan.fight='halt'
      const hurt=p.hp<(this.sheltering?82:52)
      this.sheltering=hurt
      const spot=hurt||game.reload>0?this.refuge():null
      const watching=hot.some(a=>distance(a,p)<40 && game.field.visible(a,p,1.5,p.y-.3))
      if(spot && (hurt||watching)){
        plan.go=spot
        plan.near=.4
        plan.run=true
        plan.crouch=distance(p,spot)<.8
        plan.fight=hurt && !plan.crouch?false:'halt'
        plan.key='hide'
        return plan
      }
    }
    const calm=foes.filter(a=>a.calm && distance(a,p)<22)
    if(calm.length && !this.hurry) plan.crouch=true
    if(calm.length) plan.run=false
    // Walk while people talk, but let them finish before touching the next thing.
    const {action}=game,hearing=this.listen && step.live && game.queue.length>1
    if(action && !hearing && action.id!=='wait' && !(this.acted.get(action.id)>=(action.time?9:2)) && !game.complete){
      const watched=hot.some(a=>distance(a,p)<40 && game.field.visible(a,p,1.5,p.y-.3))
      if(watched && action.time>.8 && !this.bold) return plan
      if(action.time){
        // Some holds want a step back, and some want letting go in time.
        plan.interact=!ops?.spent && !(action.until && game.helpTime>action.until+.2)
        plan.back=!!action.pull && plan.interact
        plan.go=null
        plan.face=action.at
      }else if(this.lastTap===undefined || this.time-this.lastTap>.6){
        plan.tap='KeyE'
        this.lastTap=this.time
        this.acted.set(action.id,(this.acted.get(action.id)??0)+1)
      }
      return plan
    }
    if(!step.live && !step.waves && game.near && game.canInteract){
      if(game.holdDuration) plan.interact=true,plan.go=null,plan.face=goal
      else if(this.lastTap===undefined || this.time-this.lastTap>.5) plan.tap='KeyE',this.lastTap=this.time
    }else if(!step.live && distance(p,goal)<=.55) plan.face=goal
    if(game.recipient && (this.lastTap===undefined || this.time-this.lastTap>.6)) plan.tap='KeyE',this.lastTap=this.time
    if(game.choosing){game.sendCourier('home')}
    if(game.lesson) plan.interact=true
    return plan
  }
  // Play until `until(game)` or the chapter ends. `reload(save)` builds the
  // chapter again after a death, exactly as the menu does.
  run({until,limit=2400,reload,trace=false}={}){
    let stage=-1,label='',from=0
    this.deaths=0
    this.stages=[]
    while(this.time<limit){
      const {game}=this
      if(game.stage!==stage){
        if(stage>=0) this.stages.push([label,+(this.time-from).toFixed(1)])
        stage=game.stage
        label=game.step?.event??game.step?.title
        from=this.time
        if(trace) console.log(this.time.toFixed(0).padStart(5),stage,label,'hp',Math.round(game.p.hp))
      }
      const next=this.decide()
      const {tap,...rest}=next
      this.brain.plan={...rest,tap}
      for(let i=0;i<6 && !game.done && game.p.hp>0;i++) this.frame()
      if(game.p.hp<=0){
        this.deaths++
        if(trace) console.log(this.time.toFixed(0).padStart(5),'died at',game.p.x.toFixed(1),game.p.d.toFixed(1))
        if(!reload || this.deaths>25) return false
        this.time+=5
        this.game=reload()
        this.shown=null
        this.sheltering=false
        this.brain.seen.clear()
        this.brain.stuck=0
        stage=this.game.stage
        continue
      }
      if(until?.(this.game)) return true
      if(game.done){
        this.stages.push([label,+(this.time-from).toFixed(1)])
        return true
      }
    }
    return false
  }
}
