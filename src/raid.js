import {Battle} from './battle.js'
import {bearing,distance,point} from './field.js'
import {alarmBell} from './world.js'
import {spaceActors} from './spacing.js'
import {routePastPlayer} from './attention.js'

const junction=point(0,32)
const market=point(-62,33)
const fields=point(59,32)
const gate=point(65,49)
const tents=point(3,4)
const bellApproach=point(-4.2,56.15)
const west=point(-12,32),east=point(12,32)
const posts=[point(-8,31),point(8,31),point(-5,28),point(6,28)]
const reserves=[point(-4,6),point(4,6),point(-4,3),point(4,3)]

// The cross street runs through three districts. Both assignments matter:
// the scout knows the signal and the dispatch names the approaching column.
export const raid={
  index:4,name:'The Stolen Orders',prop:'aid',barricades:true,
  roads:[west,east],
  steps:[
    {title:'Break through to the crossroads',waves:[8]},
    {title:'Choose your first target',waves:[7,6,4]},
    {title:'Break the roadblock',waves:[8]},
    {title:'Reach the other post',waves:[7,6,4]},
    {title:'Warn the camp',waves:[7,7]},
    {title:'Cover the withdrawal',waves:[8,6]},
    {title:'Carry the orders to the tents',waves:[8,5]}
  ]
}

export class Raid extends Battle {
  constructor(field,emit,stage=0,elapsed=0,splits=[]){
    super(field,raid.index,emit)
    this.front=this.chapter=raid
    this.stage=stage
    this.runTime=elapsed
    this.splits=splits.slice(0,stage)
    this.first=this.splits[1]?.side
    this.intercepted=this.splits.some(s=>s.intercepted)
    this.stopped=this.splits[5]?.stopped
    this.tags={}
    this.queue=[]
    this.locals=[]
    this.canInteract=this.travelBlocked=true
    this.shots=this.splits.at(-1)?.shots||0
    this.hits=this.splits.at(-1)?.hits||0
    const start=this.splits.at(-1)?.position||point(0,1)
    Object.assign(this.p,start)
    for(const side of [-1,1]){
      const pos=field.nearest(start.x+side*1.6,start.d)
      const mate=this.add('ally',pos.x,pos.d,1)
      mate.story=true
      mate.escortSide=side
    }
    const rescued=this.splits.some(s=>s.side===-1)
    const pos=rescued?field.nearest(start.x,start.d-2):market
    this.contact=this.add('ally',pos.x,pos.d,rescued?1:0)
    Object.assign(this.contact,{story:true,down:rescued?0:1,wound:rescued?0:1,bandaged:rescued,escortSide:rescued?1:0})
    // The rear guard shelters behind the eastern crates until the bell.
    // On the final checkpoint they have already cleared the crossroads.
    this.column=[0,1,2].map(i=>{
      const shelter=point(-21-i*2,32)
      const pos=stage===6?shelter:point(4+i,58+i*1.4)
      const fighter=this.add('ally',pos.x,pos.d,1)
      Object.assign(fighter,{story:true,shelter,clear:stage===6,yaw:0})
      return fighter
    })
    // The two pairs hold the crossing on both return trips. Keep losses
    // and positions on retry, including a team still running up the road.
    const saved=this.splits.at(-1)?.defenders
    this.defenders=posts.map((post,i)=>{
      const pos=saved?.[i] || (stage?post:reserves[i])
      const fighter=this.add('ally',pos.x,pos.d,1)
      fighter.hp=pos.hp??100
      if(!fighter.hp) fighter.down=1
      fighter.yaw=pos.yaw??0
      fighter.guardPoint=stage?post:reserves[i]
      return fighter
    })
    this.start()
    this.p.yaw=this.choosingSide?0:bearing(this.p,this.marker)
    spaceActors(this)
  }
  get objective(){return raid.steps[this.stage]}
  get choosingSide(){return this.stage===1 && !this.side}
  get onAssignment(){return this.stage===1 || this.stage===3}
  get marker(){
    if(this.choosingSide){
      return Math.cos(bearing(this.p,west)-this.p.yaw)>Math.cos(bearing(this.p,east)-this.p.yaw)?west:east
    }
    if(this.onAssignment) return this.side<0?this.contact:this.runner||fields
    if(this.stage===4) return this.crossed?bellApproach:junction
    if(this.stage===5) return this.callers.find(a=>a.hp)||this.target||junction
    if(this.stage===6) return this.waitingForScout?this.contact:tents
    return junction
  }
  get near(){
    return this.onAssignment && this.side<0 && !this.contact.side && this.canAid(this.contact)
  }
  get waitingForScout(){
    return distance(this.p,tents)<3 && distance(this.contact,tents)>9
  }
  get closeToBonus(){
    if(!this.bonus || this.vault) return false
    const gap=distance(this.p,alarmBell)
    const angle=bearing(this.p,alarmBell)
    return gap<1.7 && Math.cos(this.p.yaw-angle)>.35 &&
      this.field.ray(this.p.x,this.p.d,1.4,Math.sin(angle),Math.cos(angle),0,gap)>=gap-.4
  }
  get knockMotion(){return Math.sin(this.helpTime*2*Math.PI)**4}
  get objectiveTitle(){
    if(this.choosingSide) return 'Take the west or east road'
    if(this.onAssignment){
      if(this.side<0) return 'Rescue the scout at West Market'
      if(!this.runner) return 'Ambush the dispatch patrol'
      return this.runner.hp?'Stop the dispatch runner':'Pick up the sealed orders'
    }
    if(this.stage===4 && !this.crossed) return 'Fight back to the crossroads'
    if(this.stage===5 && !this.resolved) return 'Stop the signal patrol'
    if(this.stage===6 && this.waitingForScout) return 'Cover the scout until he reaches camp'
    return this.objective.title
  }
  get hint(){
    if(this.noticeUntil>this.clock) return this.notice
    if(this.stage===0 && !this.openingCover && this.fighting){
      return this.hits?'One more hit to launch the advance':'Mark a soldier with X or land two hits to start the advance'
    }
    if(this.choosingSide) return 'West · Rescue a rifleman first    /    East · Catch the smaller escort'
    if(this.stage===2 && this.fighting) return 'Aim at a soldier · B to flank · X for squad fire'
    if(this.onAssignment){
      if(this.side<0) return 'Get close and face him · Your squad can cover the rescue'
      if(!this.runner) return 'Watch the field road · The runner will turn north'
      if(!this.runner.hp) return this.covering?'Squad covering · Move to the fallen runner':
        this.clock>=this.supportReady || !this.supportReady?'Z for covering fire · Reach the fallen runner':'Pick up the packet · Watch the road behind you'
      return this.alarm?'The post was warned · Reinforcements incoming':'Stop him before he reaches the north post'
    }
    if(this.stage===5 && !this.resolved){
      if(this.pinned) return 'Signal delayed · Keep them pinned until the rear guard crosses'
      return 'Stop or pin the marked soldiers · '+this.callers.filter(a=>a.hp).length+' left · '+(this.signalAt-this.clock).toFixed(1)+' s'
    }
    if(this.stage===5) return 'Rear guard across · '+this.column.filter(a=>a.clear).length+' / 3 · Cover the road'
    if(this.stage===6) return 'Get through the pickets · Leave the pursuit behind'
    return 'Keep moving · Aim at an enemy and press X for squad fire'
  }
  tell(text,seconds=2.4){
    this.notice=text
    this.noticeUntil=this.clock+seconds
  }
  // Send patrols in from the road ahead, never directly on top of a
  // player who took a shortcut. Stagger entries along the road shoulder.
  patrol(center,dx,dd,count){
    const group=[]
    let rally=junction
    if(this.stage===0 || this.stage===6) rally=tents
    if(this.stage===5) rally=bellApproach
    if(this.onAssignment && this.post) rally=this.side<0?market:fields
    for(let i=0;i<count;i++){
      const lane=(i%4-1.5)*1.75+(Math.random()-.5)*.7
      let pos
      for(let rank=Math.floor(i/4)*3;rank<64;rank++){
        const candidate=point(center.x+dx*rank+dd*lane,center.d+dd*rank-dx*lane)
        if(distance(this.p,candidate)<14 || !this.field.open(candidate.x,candidate.d,.42)) continue
        if(this.people.some(a=>a.hp && distance(candidate,a)<1.1)) continue
        pos=candidate
        break
      }
      if(!pos) continue
      const guard=this.add('enemy',pos.x,pos.d,-1)
      guard.rally=rally
      guard.yaw=bearing(guard,rally)
      guard.cooldown+=.5+i*.08
      if(this.stage===0) guard.cooldown=Math.max(guard.cooldown,4+i*.16)
      group.push(guard)
    }
    if(group.length && this.clock>0) this.emit('patrol',group[0])
    return group
  }
  start(){
    this.checkpointTime=this.runTime
    this.focus=1
    this.signalTime=this.helpTime=0
    this.side=0
    this.crossed=false
    this.noticeUntil=0
    switch(this.stage){
      case 0:
        this.patrol(point(0,19),0,1,6)
        for(const side of [-1,1]){
          for(const a of this.patrol(point(side*9,32),side,0,2)){
            a.guardPoint=point(a.x,a.d)
          }
        }
        break
      case 2:
        this.patrol(point(this.first*25,32),-this.first,0,6)
        this.coverFire(4)
        break
      case 3: this.choose(-this.first); break
      case 4: this.patrol(point(-this.first*28,32),this.first,0,7); break
      case 5: {
        this.bellTime=this.clock
        const column=this.patrol(point(0,76),0,1,8)
        this.callers=[column[0],column[3],column[6]].filter(Boolean)
        this.signalWindow=this.intercepted?8:5
        this.signalAt=this.clock+this.signalWindow
        this.coverFire(3)
        break
      }
      case 6:
        this.patrol(point(0,24),0,-1,this.stopped?4:8)
        this.coverFire(5)
        break
    }
  }
  choose(side){
    this.side=side
    if(this.stage===1) this.first=side
    this.patrol(point(side*33,32),side,0,7)
  }
  advanceStage(){
    const split={position:point(this.p.x,this.p.d),seconds:this.runTime-this.checkpointTime,
      shots:this.shots,hits:this.hits,title:this.objectiveTitle}
    split.defenders=this.defenders.map(({x,d,hp,yaw})=>({x,d,hp,yaw}))
    if(this.stage===5) split.stopped=this.stopped
    if(this.onAssignment){
      split.side=this.side
      split.title=this.side<0?'Scout rescued':'Orders captured'
      if(this.side>0) split.intercepted=this.intercepted
    }
    this.splits.push(split)
    this.emit('ready')
    if(this.stage===raid.steps.length-1){
      this.done=true
      this.emit('combat',false)
      return
    }
    this.stage++
    this.start()
  }
  ai(a,dt){
    if(a.shelter){
      if(this.stage<5 || this.clock-this.bellTime<this.column.indexOf(a)*.55 || a.stun>0) return
      if(a.d<39) a.clear=true
      const goal=a.clear?a.shelter:junction
      routePastPlayer(this,a,goal)
      this.walk(a,goal,4.15,dt)
      return
    }
    if(a!==this.runner || this.alarm) return super.ai(a,dt)
    if(a.stun>0) return
    const goal=this.turned?gate:fields
    routePastPlayer(this,a,goal)
    this.walk(a,goal,4.55,dt)
    if(distance(a,goal)>1) return
    if(!this.turned) this.turned=true
    else{
      this.alarm=true
      this.emit('signal',a)
      this.patrol(point(64,60),0,1,4)
    }
  }
  assignment(dt,input){
    if(this.choosingSide){
      if(Math.abs(this.p.x)<7) return
      this.choose(Math.sign(this.p.x))
    }
    if(!this.post && this.p.x*this.side>27){
      this.post=true
      if(this.side<0) this.patrol(point(-64,32),-1,0,6)
      else{
        const escort=this.patrol(point(53,32),1,0,this.stage===1?4:6)
        this.runner=escort[0]
      }
    }
    if(this.side<0){
      if(this.near && input.interact && !input.fire) this.signalTime+=dt
      else this.signalTime=0
      if(this.signalTime<1) return
      Object.assign(this.contact,{side:1,wound:0,bandaged:true,stun:.75,escortSide:1})
      this.coverFire(5)
      this.post=false
      this.advanceStage()
      this.tell('Scout back in the fight · Two rings warn the camp')
    }else{
      if(!this.runner || this.runner.hp || this.vault || distance(this.p,this.runner)>1.65 ||
        !this.field.visible(this.p,this.runner,this.p.y,.32)) return
      this.intercepted=!this.alarm
      this.runner=null
      this.post=false
      this.advanceStage()
      this.tell(this.intercepted?'Orders secured · Three extra seconds to stop the signal':'Orders secured · The patrol is on your trail')
    }
  }
  sceneryHit(end,impact){
    super.sceneryHit(end,impact)
    if(!this.bonus || impact.surface!=='metal' || end.y<1.6 || end.y>2.22 || distance(end,alarmBell)>.36) return
    this.ring()
  }
  ring(){
    if(this.clock-this.bellAt<=3) this.warned=true
    this.bellAt=this.bellShotAt=this.clock
    this.emit('bell',alarmBell)
  }
  update(dt,input){
    if(this.done || !this.p.hp) return
    this.tick(dt,input)
    spaceActors(this)
    if(!this.p.hp || this.vault) return
    if(this.contact.side) this.contact.down=Math.max(0,this.contact.down-1.4*dt)
    if(this.onAssignment) return this.assignment(dt,input)
    if(this.stage===0 || this.stage===2){
      if(!this.stage){
        if(!this.openingCover && (this.hits>=2 || this.ordered || !this.fighting)){
          this.openingCover=true
          this.coverFire(5)
          this.tell('Rifles advancing · Push up the road')
        }
        // One fighter on each shoulder covers the first pair until
        // Jun-seo breaks past the tents, even on a sprint without firing.
        for(const [i,fighter] of this.defenders.entries()){
          if(this.p.d>11 || (this.openingCover && i<2)) fighter.guardPoint=posts[i]
        }
      }
      if(distance(this.p,junction)<4) this.advanceStage()
    }else if(this.stage===4){
      if(!this.crossed && distance(this.p,junction)<6){
        this.crossed=true
        this.patrol(point(0,56),0,1,7)
        this.bonus={...alarmBell,bell:true}
      }
      if(this.closeToBonus && input.interact && !input.fire){
        const before=this.helpTime
        this.helpTime+=dt
        for(const beat of [.25,.75]) if(before<beat && this.helpTime>=beat) this.ring()
      }else this.helpTime=0
      if(this.warned && (!this.helpTime || this.helpTime>=1)){
        this.bonus=null
        this.advanceStage()
      }
    }else if(this.stage===5){
      const clear=this.column.every(a=>a.clear)
      if(!this.resolved){
        const caller=this.callers.find(a=>a.hp && a.stun<=0 && !(a.mind?.pressure>.42))
        this.pinned=!caller && this.callers.some(a=>a.hp)
        this.stopped=!caller && (!this.pinned || clear)
        if(!this.stopped && (!caller || this.clock<this.signalAt)) return
        this.resolved=true
        if(!this.stopped){
          this.emit('signal',caller)
          this.patrol(point(0,30),0,-1,6)
        }
        this.tell(this.stopped?'Signal stopped · Cover the retreat':'Enemy patrol coming up the south road')
      }
      if(clear){
        this.advanceStage()
        this.tell(this.stopped?'Signal stopped · Only a half patrol guards the south road':'Rear guard clear · Take the orders south')
      }
    }else if(this.stage===6){
      if(!this.pursued && this.p.d<22){
        this.pursued=true
        this.patrol(point(0,42),0,1,5)
        this.tell('Pursuit behind you · Run for the tents')
      }
      if(distance(this.p,tents)<3 && !this.waitingForScout) this.advanceStage()
    }
  }
}
