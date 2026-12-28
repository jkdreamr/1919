import {bearing,clamp,distance,point} from './field.js'
import {bark} from './squads.js'

// Men on foot after somebody who has nothing in his hands. They only know
// what they have seen and heard: they run at him while they see him, along the
// way he went when they don't, and where that ends they stop and look. All of
// them share one last place, because they shout.
//
// Getting hold of him is not the end. The first time Min-jae pulls him loose.
// The second time somebody else does, and that person doesn't get away. After
// that nobody is left who could.
const {sin,cos,min,max,hypot,PI,abs}=Math
const around=a=>Math.atan2(sin(a),cos(a))
const turnTo=(a,yaw,dt,rate=7)=>{a.yaw+=clamp(around(yaw-a.yaw),-dt*rate,dt*rate)}
// How fast they are for how far behind they have fallen. Nobody is left
// behind for good and nobody is run down without a mistake of his own.
const pace=(gap,ease)=>(gap>17?6.7:gap>10?6.25:gap>6?5.85:gap>3.4?5.5:5.2)+ease
const eases={story:-.45,resistance:0,veteran:.22}

export class Hunt {
  constructor(ops){
    this.ops=ops
    this.game=ops.game
    this.men=[]
    this.trail=[]
    this.on=true
    this.heat=0
    this.shaken=-9
    this.brushes=0
    this.mercy=0
    this.spots=null
  }
  get level(){return this.glance>this.heat?this.glance:this.heat>.08?this.heat:0}
  get p(){return this.game.p}
  get clock(){return this.game.clock}
  get ease(){return (eases[this.game.difficulty]??0)-this.mercy}
  get grabs(){return this.ops.facts.grabs??0}
  // Anybody on his heels this moment, and whether they see him.
  get chased(){return this.men.some(m=>m.state==='chase')}
  get seen(){return this.men.some(m=>m.sees)}
  get nearest(){return this.men.reduce((best,m)=>min(best,distance(m.a,this.p)),Infinity)}

  // line: he keeps his place in a row and doesn't run after anybody yet.
  // state: chase, search, post (stands in the way until he sees something),
  // enter (comes round a corner along `path`, then post or chase).
  add(name,at,state='chase',more={}){
    const a=this.ops.who(name)
    if(!a) return
    if(at) Object.assign(a,point(at.x,at.d),{yaw:at.yaw??bearing(at,this.p)})
    Object.assign(a,{hidden:false,hunting:true,guided:true,story:true,side:0,path:null,dest:null,waypoint:null,routineCenter:null,seated:false,down:0,duck:0,lift:0,aim:0,
      hp:100,still:null,pose:null,activity:null,leaving:false,pursuing:false,post:null,shelter:null,flee:null,name:a.key==='guard4'?'Sergeant':(a.seed??0)%2?'Conscript':'Soldier'})
    let m=this.men.find(m=>m.a===a)
    if(!m) this.men.push(m={a})
    Object.assign(m,{state,since:this.clock,sure:0,sees:false,k:-1,stun:0,hop:null,lunge:0,rest:0,slow:0,at:null,spot:0,share:null,then:null,path:null,beat:null,line:false,hold:0,called:false,side:((this.men.length*37)%7-3)*.16,...more})
    if(state==='chase') this.know()
    return m
  }
  drop(name,exit,pace=3){
    const i=this.men.findIndex(m=>m.a.key===name)
    if(i<0) return
    const {a}=this.men[i]
    this.men.splice(i,1)
    Object.assign(a,{hunting:false,pose:null,lift:0,duck:0,waypoint:null})
    if(exit) this.ops.send(a,exit,pace,{leaving:true,guided:true})
  }
  clear(exit){for(const m of [...this.men]) this.drop(m.a.key,exit)}
  // Where he is, as of now.
  know(at=this.p){
    this.last=point(at.x,at.d)
    this.lastAt=this.clock
  }
  become(m,state){
    if(m.state===state) return
    Object.assign(m,{state,since:this.clock,at:null,sure:state==='chase'?1:0,k:-1})
    m.a.waypoint=null
  }

  update(dt){
    const {game,p,clock}=this
    this.crumbs()
    if(this.held) this.hold(dt)
    let heat=0,known=false
    for(const m of this.men){
      this.sense(m,dt)
      known||=m.sees && m.state==='chase'
    }
    if(known) this.know()
    // Whoever has him in sight tells the others, and Jun-seo hears how close.
    if(known && clock-max(this.found??-9,this.blown??-9)>5.5) this.blown=clock,this.game.emit('whistle',this.men.find(m=>m.sees && m.state==='chase').a)
    for(const m of this.men){
      this.act(m,dt)
      heat=max(heat,m.state==='chase'?m.sees?1:.72:m.sure)
    }
    this.apart()
    this.heat+=(heat-this.heat)*(1-Math.exp(-dt*(heat>this.heat?9:2.2)))
    // What it says under the bar. How full it is, operations.js asks for.
    this.ops.watched=this.held?'They have hold of you':known?'They see you':this.chased?'They are right behind you':this.glance?'He is looking over the wall':'They are looking for you'
    if(this.chased!==this.loud && (this.chased || clock-(this.loudAt??-9)>3.5)){
      this.loud=this.chased
      game.emit('combat',this.loud)
    }
    if(this.loud && this.chased) this.loudAt=clock
  }
  stop(){
    this.on=false
    this.ops.watched=null
    if(this.loud) this.game.emit('combat',false)
    this.loud=false
  }

  // Where he has been. A vault is written down as one, or nobody could follow.
  crumbs(){
    const {trail,game,p,clock}=this,end=trail.at(-1)
    if(game.vault){
      if(this.vaulting!==game.vault){
        this.vaulting=game.vault
        const {from,to}=game.vault
        trail.push({x:from.x,d:from.d,t:clock},{x:to.x,d:to.d,t:clock,hop:true})
      }
    }else if(!end || distance(end,p)>.75) trail.push({x:p.x,d:p.d,t:clock})
    if(trail.length>160) trail.splice(0,60),this.men.forEach(m=>m.k=-1)
  }

  sense(m,dt){
    const {p,game}=this,{a}=m,{field}=game
    m.sees=false
    if(m.stun>0 || m.state==='held' || game.curtain && !(game.curtain.opens<this.clock)) return
    const gap=distance(a,p),front=cos(bearing(a,p)-a.yaw)
    const range=m.state==='chase'?30:p.crouch>.6?13:24
    if(gap<range && front>(m.state==='chase'?-.1:.3) || gap<1.6) m.sees=!!field.exposedPlayer(a,p)
    let gain=0
    if(m.sees) gain=m.state==='chase'?9:(gap<5?3.4:gap<9?1.7:.8)*(p.crouch>.6?.62:1)
    else{
      // Running feet, and somebody who stands up next to him.
      const loud=game.vault?11:p.speed>4.4?10:p.speed>2 && p.crouch<.5?4.2:0
      const wall=loud && !field.visible(a,p,1.4,1.4)
      if(gap<loud*(wall?.72:1)){
        gain=wall?.5:.9
        if(m.state!=='chase') m.share=point(p.x+sin(this.clock)*.8,p.d+cos(this.clock)*.8)
      }
    }
    if(m.state==='chase' || m.line || m.hold>0) return
    m.sure=clamp(m.sure+(gain?gain*dt*(1+this.ease):-dt*.34),0,1)
    if(m.sure>=.45 && !m.heard && !m.sees){
      m.heard=true
      bark(game,a,'heard')
    }
    if(m.sure<.2) m.heard=false
    if(m.sure<1 || !m.sees) return
    this.spot(m)
  }
  spot(m){
    this.know()
    // He comes the whole way round the corner before he turns on anybody.
    if(m.state==='enter'){
      if(!m.called) m.called=true,m.then='chase',bark(this.game,m.a,'chase')
      return
    }
    bark(this.game,m.a,'chase')
    this.game.emit('whistle',m.a)
    this.found=this.clock
    for(const other of this.men) if(other===m || distance(other.a,m.a)<19 && other.state!=='post' && other.state!=='enter') this.become(other,'chase')
  }

  act(m,dt){
    const {a}=m,{game,p}=this
    a.walk=0
    m.rest=max(0,m.rest-dt)
    m.slow=max(0,m.slow-dt)
    if(m.stun>0){
      m.stun-=dt
      a.duck=clamp(a.duck+dt*(m.stun>.5?5:-2.4),0,1)
      a.pose=null
      if(m.stun<=0) a.duck=0,a.waypoint=null,m.k=-1
      return
    }
    a.duck=max(0,a.duck-dt*3)
    if(m.state==='held') return
    if(m.hop) return this.hop(m,dt)
    if(m.state==='enter') return this.enter(m,dt)
    if(m.state==='post') return this.stand(m,dt)
    if(m.state==='chase') return this.chase(m,dt)
    this.search(m,dt)
  }
  enter(m,dt){
    const at=m.path[0]
    if(!at) return m.line=false,this.become(m,m.then??'chase')
    if(distance(m.a,at)<.5) return void m.path.shift()
    this.game.walk(m.a,at,m.pace??5.4,dt)
    this.reach(m,dt)
  }
  stand(m,dt){
    const {a}=m,{p,clock}=this,{post}=m
    if(m.hold>0 && (m.hold-=dt)<=0) return this.spot(m)
    if(post && distance(a,post)>.4) return this.game.walk(a,post,3.4,dt)
    turnTo(a,m.sure>.12?bearing(a,p):(post?.yaw??a.yaw)+(m.sweep??.5)*sin(clock*.9+m.side*9),dt,2.6)
    this.reach(m,dt)
  }

  chase(m,dt){
    const {a}=m,{game,p,trail,clock}=this,{field}=game
    if(this.held) return this.close(m,dt)
    const gap=distance(a,p)
    let speed=pace(gap,this.ease)
    if(m.slow) speed=min(speed,3.2)
    if(this.wary && gap<14) speed=min(speed,gap<8?this.wary:5)
    // Whoever has just been thrown off has to get going again.
    const fresh=clock-this.shaken
    if(fresh<6) speed=min(speed,fresh<1.6?3.4:gap<9?5:5.8)
    if(this.reach(m,dt)) return
    // Straight at him if the ground allows it.
    if(m.sees && field.visible(a,p,.1,.1,.339)){
      m.k=-1
      const aside=gap>4?m.side:0
      return this.run(m,point(p.x+aside*cos(a.yaw),p.d-aside*sin(a.yaw)),speed,dt)
    }
    // Along the way he went, as far as they can have seen or heard it.
    if(m.k<0){
      let best=Infinity
      for(let i=max(0,trail.length-46);i<trail.length;i++){
        const score=distance(a,trail[i])-(trail.length-i<30?i*.12:0)
        if(score<best && field.visible(a,trail[i],.1,.1,.2)) best=score,m.k=i
      }
      if(m.k<0) m.k=max(0,trail.length-10)
    }
    while(m.k<trail.length-1 && distance(a,trail[m.k])<.65 && !trail[m.k+1].hop) m.k++
    // He cuts the corners that can be cut.
    if(!(m.cut>clock)){
      m.cut=clock+.12
      for(let j=m.k+1;j<min(m.k+7,trail.length) && !trail[j].hop;j++) if(field.visible(a,trail[j],.1,.1,.3)) m.k=j
    }
    const crumb=trail[m.k],next=trail[m.k+1]
    if(!crumb) return
    if(crumb.t>this.lastAt+1.5) return this.lose(m)
    if(next?.hop && distance(a,crumb)<.8){
      m.hop={from:point(a.x,a.d),to:next,t:0,time:.5+distance(a,next)/3.6}
      m.k++
      return
    }
    if(m.k===trail.length-1 && distance(a,crumb)<.8) return this.lose(m)
    this.run(m,crumb,speed,dt)
  }
  // The same few metres that he has just come round, or not getting anywhere.
  run(m,at,speed,dt){
    const {a}=m,{x,d}=a,{field}=this.game
    // Where somebody has just run, there is room to run. The map is coarser.
    if(field.visible(a,at,.1,.1,.2) && !field.visible(a,at,.1,.1,.339)){
      const step=min(speed*dt,distance(a,at))
      a.waypoint=null
      a.yaw=bearing(a,at)
      a.walk=1
      field.move(a,sin(a.yaw)*step,cos(a.yaw)*step)
    }else this.game.walk(a,at,speed,dt)
    const moved=hypot(a.x-x,a.d-d)
    m.stuck=moved<speed*dt*.25?(m.stuck??0)+dt:0
    if(m.stuck>.5){
      m.stuck=0
      a.waypoint=null
      m.side=-m.side
      if(m.k>=0 && m.k<this.trail.length-2 && !this.trail[m.k+1].hop) m.k++
      else m.k=-1
    }
  }
  // Over whatever he went over, a little later and not as well.
  hop(m,dt){
    const {a}=m,h=m.hop
    h.t+=dt
    const k=min(1,h.t/h.time),e=k*k*(3-2*k)
    a.x=h.from.x+(h.to.x-h.from.x)*e
    a.d=h.from.d+(h.to.d-h.from.d)*e
    a.lift=.86*4*k*(1-k)
    a.walk=.8
    a.yaw=bearing(h.from,h.to)
    if(k<1) return
    a.lift=0
    a.waypoint=null
    m.hop=null
    m.slow=.6
    this.game.emit('fall',a)
  }
  lose(m){
    bark(this.game,m.a,'lost')
    this.become(m,'search')
    m.share=this.last && point(this.last.x,this.last.d)
    this.lostAt=this.clock
  }
  search(m,dt){
    const {a}=m,{game,clock}=this,{field}=game
    if(m.share){
      if(distance(a,m.share)>1.1 && clock-m.since<14) return this.run(m,m.share,m.sure>.4?3.4:2.7,dt)
      m.share=null
      m.look=clock+1.5
    }
    if(m.look>clock){
      a.yaw+=dt*1.5*sin((m.look-clock)*2.2+m.side*8)
      return
    }
    if(!m.at){
      const list=m.beat??this.spots??this.guess(m)
      m.at=list[(m.spot+(m.beat?0:this.men.indexOf(m)*2))%list.length]
      m.spot=(m.spot+1)%list.length
      if(clock-(this.asked??-9)>6) this.asked=clock,bark(game,a,['where','clear','heard'][Math.floor(clock)%2])
    }
    if(distance(a,m.at)<.7){
      m.look=clock+(m.at.wait??1.3)
      m.at=null
      return
    }
    const {x,d}=a
    game.walk(a,m.at,m.stroll??1.9,dt)
    m.stuck=hypot(a.x-x,a.d-d)<dt*.4?(m.stuck??0)+dt:0
    if(m.stuck>1.2) m.at=null,m.stuck=0
  }
  guess(m){
    const {last,game,p}=this,out=[]
    const from=last??p
    for(let i=0;i<8;i++){
      const spot=point(from.x+(3+i%3*2)*sin(i*2.4),from.d+(3+i%3*2)*cos(i*2.4))
      if(game.field.open(spot.x,spot.d,.4)) out.push(spot)
    }
    return out.length?out:[from]
  }

  // An arm's length away he throws himself at him. Whoever is running flat out
  // gets away from that by a sleeve, and the man on the ground loses his stride.
  reach(m,dt){
    const {a}=m,{p,game,clock}=this
    if(this.held || clock-this.shaken<1.6 || p.hp<=0 || p.jump>.35) return false
    const gap=distance(a,p),face=cos(bearing(a,p)-a.yaw)
    if(m.lunge>0){
      m.lunge-=dt
      a.pose='snatch'
      const yaw=bearing(a,p)
      turnTo(a,yaw,dt,5)
      const step=7.6*dt
      game.field.move(a,sin(a.yaw)*step,cos(a.yaw)*step)
      a.walk=1
      if(distance(a,p)<.92 && game.field.visible(a,p,1.2,1.2)) return this.grab(m),true
      if(m.lunge<=0){
        m.slow=1.15
        m.rest=2.4
        a.pose=null
        if(gap<1.9){
          this.brushes++
          this.brushedAt=clock
          p.landing=.5
          game.emit('grasp',a)
        }
      }
      return true
    }
    if(gap<.85 && face>.1 && game.field.visible(a,p,1.2,1.2)) return this.grab(m),true
    if(gap<2.05 && face>.6 && !m.rest && !m.slow && game.field.visible(a,p,.6,.6,.2)){
      m.lunge=.38
      game.emit('breath',a)
      return true
    }
    return false
  }
  // Somebody has him by the coat.
  grab(m){
    const {ops,game,p}=this,{facts}=ops
    if(this.held) return
    facts.grabs=this.grabs+1
    this.held={m,t:0,n:facts.grabs}
    m.state='held'
    m.lunge=0
    m.a.pose='snatch'
    game.vault=null
    game.emit('grasp',m.a)
    p.landing=1
    p.speed=0
    ops.once('grab'+facts.grabs)
    if(!this.helper?.(this.held)) this.held.lost=true
  }
  close(m,dt){
    // The others come up and stand round him.
    const {a}=m,{p}=this,gap=distance(a,p)
    if(gap>2.5) this.game.walk(a,p,min(4.6,gap),dt)
    else turnTo(a,bearing(a,p),dt)
  }
  hold(dt){
    const {held,game,p}=this,{m}=held,{a}=m
    held.t+=dt
    const gap=distance(a,p),yaw=bearing(a,p)
    a.yaw=yaw
    a.pose='snatch'
    // He is dragged round and back.
    if(gap>.7) game.field.move(p,-sin(yaw)*dt*1.1,-cos(yaw)*dt*1.1)
    else if(gap<.6) game.field.move(a,-sin(yaw)*dt,-cos(yaw)*dt)
    const turn=around(bearing(p,a)-p.yaw)
    p.yaw+=clamp(turn,-1,1)*dt*(held.t<.5?2.6:.5)
    if(held.t%0.7<dt) game.emit('cloth',a),p.landing=.6
    if(held.lost){
      if(held.t>1.4) game.fate='They took you',p.hp=0
      return
    }
    if(this.rescue(held,dt)) this.loose(held.stun??3.2)
  }
  // Both of them reel, and he has a few steps.
  loose(stun){
    const {m}=this.held,{a}=m
    this.held=null
    this.shaken=this.clock
    this.become(m,'chase')
    Object.assign(m,{stun,rest:2,slow:0})
    a.pose=null
    a.stun=.26
    this.game.emit('fall',a)
    for(const other of this.men) if(other!==m && distance(other.a,this.p)<4.5) other.stun=max(other.stun,1.9)
  }
  // Something has come down between them.
  tumble(at,reach=1.6,time=2.6){
    let n=0
    for(const m of this.men) if(distance(m.a,at)<reach && !m.hop){
      m.stun=time
      m.lunge=0
      n++
      this.game.emit('fall',m.a)
    }
    return n
  }
  apart(){
    for(const [i,m] of this.men.entries()) for(const other of this.men.slice(i+1)){
      if(m.hop || other.hop) continue
      const dx=other.a.x-m.a.x,dd=other.a.d-m.a.d,gap=hypot(dx,dd)
      if(gap>.72 || gap<.001) continue
      const push=(.72-gap)/2/gap
      this.game.field.move(m.a,-dx*push,-dd*push)
      this.game.field.move(other.a,dx*push,dd*push)
    }
  }
}

// One of ours on the run, a few steps ahead: he knows the way. route is a list
// of [x,d] or [x,d,'hop'] for the far side of something he goes over.
export class Guide {
  constructor(ops,name,route,how){
    Object.assign(this,{ops,name,route,how:{lead:5.4,top:7,...how},leg:0,hop:null})
    this.sum=[0]
    for(let i=1;i<route.length;i++) this.sum[i]=this.sum[i-1]+hypot(route[i][0]-route[i-1][0],route[i][1]-route[i-1][1])
  }
  get a(){return this.ops.who(this.name)}
  // How far along the way somebody is.
  along(at,from=0){
    const {route,sum}=this
    let best=Infinity,out=0
    for(let i=max(0,from);i<route.length-1;i++){
      const [x,d]=route[i],[u,v]=route[i+1],dx=u-x,dd=v-d,size=dx*dx+dd*dd||1
      const t=clamp(((at.x-x)*dx+(at.d-d)*dd)/size,0,1),gap=hypot(at.x-x-dx*t,at.d-d-dd*t)
      if(gap<best-.2) best=gap,out=sum[i]+t*(sum[i+1]-sum[i])
    }
    return out
  }
  place(at){
    const s=this.along(at)
    this.leg=max(1,this.sum.findIndex(sum=>sum>s+.4))
  }
  update(dt){
    const {ops,a,route,sum}=this,{game}=ops,{p}=game,{lead,top}=this.how
    // He has gone back for Jun-seo.
    if(ops.hunt?.held?.by===this.name) return void(this.off=true)
    if(this.off) this.off=false,this.hop=null,this.place(a)
    a.guided=a.ahead=true
    a.path=a.dest=null
    a.seated=false
    if(this.hop){
      const h=this.hop
      h.t+=dt
      const k=min(1,h.t/h.time)
      a.x=h.from.x+(h.to.x-h.from.x)*k
      a.d=h.from.d+(h.to.d-h.from.d)*k
      a.lift=.9*4*k*(1-k)
      a.walk=.8
      a.yaw=bearing(h.from,h.to)
      if(k===1) a.lift=0,this.hop=null,this.leg++,a.waypoint=null
      return false
    }
    if(this.leg>=route.length) return true
    const mine=this.along(a,this.leg-2),his=this.along(p),ahead=mine-his
    this.ahead=ahead
    const [x,d,how]=route[this.leg],to=point(x,d)
    let speed=clamp((p.speed||0)+(lead-ahead)*1.5,0,top)
    if(ahead<lead && speed<4.2) speed=4.2
    if(ahead>lead+1.2 && p.speed<1.2 || ahead>lead+4){
      a.walk=0
      turnTo(a,bearing(a,p),dt)
      a.pose=distance(a,p)<16?'wave':null
      return false
    }
    a.pose=null
    if(how==='hop' && distance(a,point(...route[this.leg-1]))<.7){
      this.hop={from:point(a.x,a.d),to,t:0,time:.22+distance(a,to)/9}
      game.emit('wood',a)
      return false
    }
    if(distance(a,to)<.55) this.leg++,a.waypoint=null
    else game.walk(a,to,speed,dt)
    return false
  }
}
