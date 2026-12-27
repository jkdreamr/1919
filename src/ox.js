import {bearing,clamp,distance,point} from './field.js'

// Nureongi without her cart. She goes where the beans go, for as long as she
// is thinking about beans. Then she is thinking about grass. Man-su's tune
// brings her back from anywhere, but it can be heard from anywhere too.
//
// keen     1 she has just had a bean, 0 she can't remember why she was walking
// chewing  seconds left of the last mouthful
// at       what she has wandered off to eat
// Everything is plain data in ops.facts[key], so a checkpoint finds her again.
// A man can be led by the same rules. It has been tried.
const turnTo=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))

export class Ox {
  constructor(ops,key,at,{reach=1.3,girth=.5,lures=[],pace=1.55,heeds=5}={}){
    Object.assign(this,{ops,key,reach,girth,lures,pace,heeds})
    this.state=ops.facts[key]??={x:at.x,d:at.d,yaw:at.yaw,keen:.5,chewing:0,nod:0,look:0,speed:0,rolled:0,rung:0,eaten:[],...at}
    this.trail=[]
  }
  get x(){return this.state.x}
  get d(){return this.state.d}
  get yaw(){return this.state.yaw}
  get muzzle(){return this.along(this.reach)}
  along(forward,right=0){
    const {x,d,yaw}=this.state
    return point(x+forward*Math.sin(yaw)+right*Math.cos(yaw),d+forward*Math.cos(yaw)-right*Math.sin(yaw))
  }
  place(x,d,yaw){
    Object.assign(this.state,{x,d,yaw,speed:0,at:null,path:null,keen:.7})
    this.trail=[]
  }
  // Somebody else decides where she goes, or she does.
  go(path,pace=1.4){Object.assign(this.state,{path,going:pace,at:null})}
  hold(on=true){this.state.held=on}
  feed(){
    const {state}=this
    state.keen=Math.min(1,state.keen+.55)
    state.chewing=1.3
    if(state.keen>.7) state.at=null
    this.ops.game.emit('crunch',this.muzzle)
  }
  call(){
    const {state}=this
    state.keen=Math.max(state.keen,.62)
    state.at=null
    state.called=this.heeds
    this.trail=[point(this.ops.p.x,this.ops.p.d)]
  }
  // Does she stand between these two?
  hides(from,to){
    const vx=to.x-from.x,vd=to.d-from.d,span=vx*vx+vd*vd
    if(!span) return false
    return [-1,-.55,-.1,.35,.8].some(f=>{
      const q=this.along(f),t=((q.x-from.x)*vx+(q.d-from.d)*vd)/span
      return t>.03 && t<1 && Math.hypot(from.x+vx*t-q.x,from.d+vd*t-q.d)<this.girth+.08
    })
  }
  // The nearest thing she has noticed and not finished.
  get lure(){
    const {state}=this,nose=this.muzzle
    return this.lures.filter(at=>!state.eaten.includes(at.id) && distance(nose,at)<3.1 && Math.cos(bearing(this.state,at)-state.yaw)>-.1)
      .sort((a,b)=>distance(nose,a)-distance(nose,b))[0]
  }
  open(x,d,yaw,r=this.girth){
    const {field}=this.ops
    return field.open(x,d,r) && field.open(x+this.reach*.8*Math.sin(yaw),d+this.reach*.8*Math.cos(yaw),r*.72)
  }
  step(want,pace,dt){
    const {state}=this,off=turnTo(state.yaw,want)
    pace*=clamp(1.25-Math.abs(off),.3,1)
    state.speed+=(pace-state.speed)*(1-Math.exp(-dt*(pace>state.speed?1.7:4)))
    state.yaw+=clamp(off,-dt*(.55+.5*state.speed),dt*(.55+.5*state.speed))
    const far=state.speed*dt
    for(const r of [this.girth,.3]) for(const lean of [0,.5,-.5,1,-1]){
      const x=state.x+far*Math.sin(state.yaw+lean),d=state.d+far*Math.cos(state.yaw+lean)
      if(!this.open(x,d,state.yaw,r)) continue
      state.x=x
      state.d=d
      state.rolled+=far
      return true
    }
    // Stuck. She backs off a step, like anything with four legs.
    state.x-=far*.5*Math.sin(state.yaw)
    state.d-=far*.5*Math.cos(state.yaw)
    return false
  }
  stand(dt){
    const {state}=this
    state.speed*=Math.exp(-dt*4)
    if(state.speed<.02) state.speed=0
  }
  update(dt){
    const {ops,state}=this,{p,game,field}=ops
    state.chewing=Math.max(0,state.chewing-dt)
    state.called=Math.max(0,(state.called??0)-dt)
    const nose=this.muzzle
    let nod=.12+.3*(1-state.keen),look=0
    if(state.path?.length){
      const goal=point(...state.path[0])
      this.step(bearing(state,goal),state.going,dt)
      if(distance(state,goal)<.6) state.path=state.path.slice(1)
    }else if(state.held || state.tied){
      this.stand(dt)
      look=clamp(turnTo(state.yaw,bearing(state,p)),-.7,.7)*(distance(nose,p)<4?1:.2)
    }else if(state.at){
      const at=this.lures.find(l=>l.id===state.at),left=distance(nose,at)
      if(left>.55 && !(state.tried>5)){
        state.tried=(state.tried??0)+dt
        this.step(bearing(state,at),.9,dt)
      }else{
        this.stand(dt)
        nod=1
        state.ate=(state.ate??0)+dt
        // Finished, and pleased with herself.
        if(state.ate>(at.lasts??11)){
          state.eaten=[...state.eaten,at.id]
          Object.assign(state,{at:null,ate:0,keen:.45})
        }
      }
    }else{
      const lure=this.lure,trail=this.trail
      if(!trail.length || distance(p,trail.at(-1))>.4) trail.push(point(p.x,p.d))
      if(trail.length>120) trail.shift()
      state.keen=Math.max(0,state.keen-dt*(state.called?0:state.speed>.2?(lure?.15:.052):.022))
      const gap=distance(nose,p)
      if(lure && state.keen<.5 && !state.called) Object.assign(state,{at:lure.id,ate:0,tried:0})
      state.follows=state.keen>.04 && gap<(state.called?22:9) && gap>(state.follows?1.25:1.9)
      if(state.follows){
        // Go where he went, not where he is: he has already found the way round.
        let k=0
        for(let i=0;i<trail.length;i++) if(distance(trail[i],state)<this.reach+.35) k=i+1
        const goal=trail[Math.min(k,trail.length-1)]
        const moved=this.step(bearing(state,goal),clamp(.55+gap*.42,.8,this.pace)*(state.load?.8:1)*(.72+.28*state.keen),dt)
        // He got past there and she can't. She goes for the next place he walked.
        this.balked=Math.max(0,(this.balked??0)+(moved?-dt*.5:dt))
        if(this.balked>.5){
          this.balked=0
          if(trail.length>1) trail.splice(0,k+1)
        }
      }else this.stand(dt)
      look=clamp(turnTo(state.yaw,bearing(state,p)),-.7,.7)*state.keen
    }
    if(!state.held && !state.stuffed && state.bell && state.rolled-state.rung>.62){
      state.rung=state.rolled
      game.emit('oxbell',nose)
      ops.noise={x:nose.x,d:nose.d,r:9,at:ops.clock}
    }
    state.nod+=(nod-state.nod)*(1-Math.exp(-dt*2.4))
    state.look+=(look-state.look)*(1-Math.exp(-dt*2.4))
    // Nobody walks through half a ton of her.
    for(const a of [p,...ops.people]){
      if(!a.hp || a.hidden || a.carriedBy || a===p && ops.astride || distance(a,state)>3) continue
      for(const [f,r] of this.reach>1?[[-.75,.44],[-.2,.47],[.4,.45],[1,.3]]:[]){
        const c=this.along(f),near=distance(a,c),room=r+.27
        if(near>=room) continue
        const away=near?bearing(c,a):state.yaw+Math.PI/2
        field.move(a,(room-near)*Math.sin(away),(room-near)*Math.cos(away))
      }
    }
  }
  // What he can do about her. Beans if she is close enough to take one,
  // the tune if she isn't, or if there are none left.
  offers({name='her',hum='Hum Man-su’s tune'}={}){
    const {ops,state}=this,{p,facts,game}=ops,nose=this.muzzle
    const beans=facts.beans??0,close=distance(p,nose)<2.15
    if(beans>0 && close && state.chewing<.25 && ops.offer('bean',nose,'Give '+name+' a bean  ·  '+beans+' left',{reach:2.3,front:.05,height:1.25})){
      facts.beans--
      this.feed()
      return 'bean'
    }
    if((!close || !beans) && !state.called){
      const ahead=point(p.x+.8*Math.sin(p.yaw),p.d+.8*Math.cos(p.yaw))
      const done=ops.offer('hum',ahead,hum,{time:1.5,reach:3,front:-1,height:p.y,cost:3})
      if(ops.active && ops.holding==='hum' && !this.humming){
        game.emit('hum',p)
        ops.noise={x:p.x,d:p.d,r:7.5,at:ops.clock}
      }
      this.humming=ops.active && ops.holding==='hum'
      if(done){
        if(distance(this.state,p)<24) this.call()
        return 'hum'
      }
    }else this.humming=false
  }
}
