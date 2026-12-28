import {bearing,clamp,distance,point} from './field.js'
import {shove} from './melee.js'

// One soldier has her by the wrist, and the player has the soldier. Every
// step back slides her arm a little further out of his fist. He has a rifle in
// the other one: when the butt goes up there is half a second to let go of
// him or to get under it. Two more are on their way, Min-jae gets in front of
// them, and that is all the time there is.
const temper={
  story:{windup:.95,again:3.2,pull:11.5,cost:.06,blow:9,time:26},
  resistance:{windup:.68,again:2.5,pull:14.5,cost:.12,blow:15,time:22},
  veteran:{windup:.54,again:2,pull:14.5,cost:.16,blow:20,time:20}
}
const {sin,cos,abs,min,max,PI}=Math
const around=angle=>Math.atan2(sin(angle),cos(angle))
const ease=(x,a,b)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)}
const armLength=.98,chestToChest=.88

export class Struggle{
  constructor(ops,{him,her,friend,second,third}){
    Object.assign(this,{ops,him,her,friend,second,third,t:0,loose:0,phase:'hold',at:ops.clock,next:ops.clock+2.4,numb:0,hits:0,dodged:0,brawl:'coming',since:ops.clock})
    for(const a of [him,her,friend,second,third]) Object.assign(a,{path:null,dest:null,waypoint:null,staged:true})
    him.pose='seize'
    him.clutch={left:[her,'palm',-1]}
    her.pose='resist'
    ops.game.emit('grasp',her)
  }
  get clock(){return this.ops.clock}
  get temper(){return temper[this.ops.game.difficulty]??temper.resistance}
  go(phase){Object.assign(this,{phase,at:this.clock})}
  // While he hangs on to somebody his feet go where that man goes.
  steer(input){return this.held?{...input,forward:0,right:0,run:false,jump:false}:input}

  // 'free' when her arm comes out of his hand, 'late' when nobody can help any more.
  step(dt,input){
    const {ops,him,temper:t}=this,{game,p}=ops,{clock}=this
    this.t+=dt
    const held=!!ops.active && ops.holding==='wrest',low=p.crouch>.5
    if(held && !this.held) game.emit('grasp',him)
    // Letting go with the butt in the air is a step back as well.
    if(!held && this.held && this.phase==='wind') this.away=true,this.back(p,.42)
    this.held=held
    this.pulling=held && !low && input.forward<0
    this.counter(dt,held,low)
    const rate=this.pulling?(this.phase==='open'?2.4:1)/t.pull:held?(low?-.02:.3/t.pull):-.05
    this.loose=clamp(this.loose+rate*dt,0,1)
    if(held && clock>(this.tugged??0)){
      this.tugged=clock+.8+.5*abs(sin(clock*3))
      game.emit(this.pulling?'cloth':'breath',him)
    }
    this.sway(dt,held)
    this.scuffle(dt)
    if(clock>this.numb && ops.offer('wrest',him,'Pull him off her',{time:10,reach:held?2.4:1.75,front:0,height:1.3,hands:'wrest'})) return 'free'
    // The ring round the key shows her arm coming loose, not the seconds.
    if(held) ops.held=max(.01,this.loose*10-dt)
    if(this.loose>=1) return 'free'
    return this.t>t.time || distance(p,him)>11?'late':null
  }
  back(a,metres){
    const yaw=bearing(this.him,a)
    shove(this.ops.game,a,metres*sin(yaw),metres*cos(yaw),.2)
  }
  counter(dt,held,low){
    const {ops,him,temper:t}=this,{game,p}=ops,{clock}=this,age=clock-this.at
    if(this.phase==='hold'){
      if(clock>this.next && distance(p,him)<1.35 && (held || this.crowded>.7)){
        this.go('wind')
        this.away=false
        game.emit('swing',him)
      }
      this.crowded=distance(p,him)<1.35?(this.crowded??0)+dt:0
    }else if(this.phase==='wind' && age>t.windup){
      if(!low && (held || !this.away && distance(p,him)<1.02)) this.struck()
      else{
        // It goes past with all his weight behind it.
        this.dodged++
        game.emit('swing',him)
        shove(game,him,.22*sin(bearing(him,p)),.22*cos(bearing(him,p)),.25)
        this.loose=min(1,this.loose+.05)
        this.go('open')
      }
    }else if(this.phase==='open' && age>1.5 || this.phase==='hit' && age>.6){
      this.go('hold')
      this.next=clock+t.again*(.8+.4*abs(sin(clock*7.3)))
    }
    const since=clock-this.at
    him.butt={
      raise:this.phase==='wind'?ease(since,0,t.windup*.6):0,
      blow:this.phase==='open'||this.phase==='hit'?ease(since,-.07,.05)*(1-ease(since,.22,this.phase==='open'?1.1:.6)):0,
      open:this.phase==='open'?1-ease(since,.9,1.5):0
    }
  }
  struck(amount=.6){
    const {ops,him,temper:t}=this,{game,p}=ops
    this.go('hit')
    this.hits++
    this.loose=max(0,this.loose-t.cost)
    this.numb=this.clock+.75
    this.held=false
    ops.spent=true
    this.blow(him,min(t.blow,p.hp-36),amount)
    this.back(p,.4)
  }
  // Nobody dies of it. They want him alive.
  blow(by,hurt,amount){
    const {game,p}=this.ops
    game.emit('butt',p)
    if(hurt>0) game.damage(p,hurt,by,by)
    p.landing=1
    game.shoved={at:this.clock,yaw:bearing(by,p),amount}
  }

  // Three people leaning on each other. She stays at the end of his left arm
  // and the player on his right, with his face in between.
  sway(dt,held){
    const {ops,him,her}=this,{p,field}=ops,{clock}=this
    const to=bearing(him,p),close=distance(him,p)<1.9
    const push=held?(this.pulling?.2:0):this.phase==='open'?0:.26
    const yaw=held?to:bearing(him,this.road)
    const lurch=(.42*sin(clock*2.3)+.12)*Number(held)
    field.move(him,(sin(yaw)*push+cos(yaw)*lurch)*dt,(cos(yaw)*push-sin(yaw)*lurch)*dt)
    if(held){
      const gap=distance(him,p)-chestToChest,k=clamp(gap,-1.6*dt,1.6*dt)
      field.move(p,-sin(to)*k,-cos(to)*k)
      // His eyes go where his hands are, unless the mouse says otherwise.
      const look=around(bearing(p,point(him.x*.72+her.x*.28,him.d*.72+her.d*.28))-p.yaw)
      p.yaw+=look*(1-Math.exp(-dt*2.4))
      p.pitch+=(-.1-p.pitch)*(1-Math.exp(-dt*1.6))
    }
    let out=bearing(him,her)
    if(close){
      // Her on his left, so that nobody stands in front of anybody.
      const wide=around(out-to),want=-1.85
      out+=clamp(around(want-wide),-1.5*dt,1.5*dt)
    }
    const arm=armLength+.1*this.loose+.03*sin(clock*5.1)
    const x=him.x+arm*sin(out)-her.x,d=him.d+arm*cos(out)-her.d,step=min(1,2.6*dt/max(.001,Math.hypot(x,d)))
    field.move(her,x*step,d*step)
    const mid=close?out+around(to-out)/2:out+.4
    him.yaw+=clamp(around(mid-him.yaw),-6*dt,6*dt)
    her.yaw+=clamp(around(bearing(her,him)+.55-her.yaw),-5*dt,5*dt)
    her.slack=this.loose
  }
  get road(){return this.from??=point(this.him.x+9,this.him.d-6)}

  chase(a,at,pace){
    if(this.clock<(a.aimedAt??0)) return
    a.aimedAt=this.clock+.3
    this.ops.send(a,[[at.x,at.d]],pace,{guided:true})
  }
  become(state){Object.assign(this,{brawl:state,since:this.clock})}
  // Left of the officer, where the player has him in front of his eyes.
  stage(){
    const {ops,him,second}=this,{p,field}=ops,yaw=distance(p,him)<3?bearing(p,him):p.yaw
    for(const turn of [-.6,.6,-.95,.95]){
      const at=point(p.x+3*sin(yaw+turn),p.d+3*cos(yaw+turn))
      if(field.open(at.x,at.d,.7) && field.visible(p,at,1.4,.5)) return at
    }
    return point(second.x,second.d)
  }
  // Min-jae against two of them.
  scuffle(dt){
    const {ops,friend:K,second:a,third:b}=this,{game,p,field}=ops,{clock}=this,age=clock-this.since
    if(this.brawl==='coming'){
      const gap=distance(K,a)
      if(this.t>.7) this.chase(a,p,distance(a,p)>3?4.7:2.6)
      if(this.t>1.7) this.chase(K,a,clamp(gap,4.8,6.4))
      this.chase(b,distance(b,p)>5?p:b,3.9)
      if(gap<1.05 && this.t>1.7){
        for(const c of [K,a]) c.path=null
        K.pose='grapple'
        K.clutch={right:[a,'shoulder',1],left:[a,'shoulder',-1]}
        a.pose='buck'
        game.emit('grasp',K)
        game.emit('cloth',a)
        this.said?.('tackle')
        this.become('grapple')
      }
      return
    }
    if(this.brawl==='grapple' || this.brawl==='two'){
      const spot=this.stage(),yaw=bearing(a,spot),go=min(1.3,distance(a,spot)*2)
      field.move(a,sin(yaw)*go*dt,cos(yaw)*go*dt)
      a.yaw+=dt*(1.5*sin(clock*2.7)+.5)
      // On his back and not to be shaken off.
      const behind=a.yaw+PI+.45*sin(clock*1.9),x=a.x+.79*sin(behind)-K.x,d=a.d+.79*cos(behind)-K.d,step=min(1,3.4*dt/max(.001,Math.hypot(x,d)))
      field.move(K,x*step,d*step)
      K.yaw=bearing(K,a)
      if(clock>(this.rustle??0)) this.rustle=clock+.75,game.emit('cloth',a)
      if(this.brawl==='grapple'){
        if(age>1.2 || this.fallen) this.chase(b,K,4.6)
        if(distance(b,K)<1.15 && (age>2.6 || this.fallen)){
          b.path=null
          b.pose='grapple'
          b.clutch={right:[K,'shoulder',-1],left:[K,'shoulder',1]}
          game.emit('grasp',b)
          this.become('two')
        }
      }else{
        b.yaw=bearing(b,K)
        const gap=distance(b,K)-.78
        field.move(b,sin(b.yaw)*clamp(gap,-2*dt,2*dt),cos(b.yaw)*clamp(gap,-2*dt,2*dt))
        if(age>.95) this.drop()
      }
      return
    }
    if(this.brawl==='down'){
      K.down=min(.95,(K.down??0)+dt*1.9)
      // One of them on his back, the other with his hands free again.
      const s=sin(K.yaw),c=cos(K.yaw),knee=point(K.x-.74*s+.34*c,K.d-.74*c-.34*s)
      const gap=distance(a,knee),go=min(1,2.2*dt/max(.001,gap))
      field.move(a,(knee.x-a.x)*go,(knee.d-a.d)*go)
      a.yaw+=clamp(around(bearing(a,point(K.x-.72*s,K.d-.72*c))-a.yaw),-6*dt,6*dt)
      a.pose=gap<.35?'pin':null
      if(age>1.1) b.pose=b.clutch=null
      if(!this.fallen && this.t>this.temper.time-2.6) this.chase(b,p,3.2)
      else if(age>1.1 && !b.path?.length) b.yaw+=clamp(around(bearing(b,p)-b.yaw),-4*dt,4*dt)
    }
  }
  drop(){
    const {friend:K,second:a,ops}=this,{p,game}=ops,yaw=bearing(p,K)
    Object.assign(K,{pose:null,clutch:null})
    a.pose=null
    a.clutch=null
    // Across the line of sight, and his head towards the middle of the picture.
    K.yaw=yaw+(around(bearing(p,this.him)-yaw)>0?-1:1)*PI/2
    game.emit('fall',K)
    ops.facts.salt=point(K.x-.5*sin(K.yaw)+.42*sin(yaw+PI),K.d-.5*cos(K.yaw)+.42*cos(yaw+PI))
    this.become('down')
  }

  // Her arm is out of his hand, one way or the other. The rest is quick.
  end(){
    const {her,him}=this
    Object.assign(her,{pose:null,staged:false,slack:0})
    him.clutch=null
    him.butt={raise:0,blow:0,open:0}
    this.held=false
    this.t=max(this.t,2)
    this.go('last')
  }
  // The blow nobody can get out of the way of. True once it is all over.
  finish(dt){
    const {ops,him,third,friend}=this,{p,game,field}=ops,{clock}=this,age=clock-this.at
    this.scuffle(dt)
    if(this.phase==='last'){
      this.by??=distance(him,p)<3.4?him:distance(third,p)<distance(him,p) && this.brawl!=='two'?third:him
      const {by}=this,gap=distance(by,p)
      if(this.windAt===undefined){
        if(gap>1.15) this.chase(by,p,gap>4?6.7:4.4)
        else by.path=null,by.pose='seize',this.windAt=clock,game.emit('swing',by)
        if(age<9 || gap<2.5) return false
        by.path=null
        this.windAt=clock
      }
      const since=clock-this.windAt
      by.yaw+=clamp(around(bearing(by,p)+.5-by.yaw),-8*dt,8*dt)
      by.butt={raise:ease(since,0,.34),blow:0,open:0}
      if(since<.5) return false
      this.blow(by,p.hp-34,1)
      this.fallen=clock
      by.butt.blow=1
      this.by=by
      this.go('fallen')
      ops.seat={x:p.x,d:p.d,eye:.52,fixed:true}
      return false
    }
    const {by}=this
    by.butt={raise:0,blow:1-ease(age,.15,.6),open:0}
    if(age>.7 && by.pose==='seize') by.pose=null
    // He looks up, and there is only one thing to look at.
    if(!this.looked && age>.45){
      this.looked=true
      const at=friend.down?point(friend.x-.7*sin(friend.yaw),friend.d-.7*cos(friend.yaw)):friend
      ops.seat={x:p.x,d:p.d,eye:.62,fixed:true,eyes:{...point(at.x,at.d),y:friend.down?.35:1}}
    }
    if(this.brawl==='coming' && age>8) this.become('down')
    return this.brawl==='down' && clock-max(this.since,this.at)>2.4
  }
  release(){
    for(const a of [this.him,this.her,this.friend,this.second,this.third]) Object.assign(a,{pose:null,clutch:null,butt:null,staged:false,slack:0})
  }
}
