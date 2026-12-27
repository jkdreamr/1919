import {Battle} from './battle.js'
import {bearing,distance,point} from './field.js'
import {alarmBell} from './world.js'
import {spaceActors} from './spacing.js'
import {routePastPlayer} from './attention.js'
import recordings from './voiceMap.json' with {type:'json'}

const calls={
  pinned:'Rifleman|앞에 두 명이 갇혔어! 도와줘!|Two men pinned down ahead! Help them!',
  advance:'Rifleman|좋아, 사거리까지 뛰어!|Go! Run to the crossroads!',
  fork:'Rifleman|정찰병은 서쪽에 있어! 전령은 동쪽이야!|Scout to the west! Runner to the east!',
  runner:'Rifleman|전령이다! 놓치지 마!|The runner! Don’t let him get away!',
  help:'Scout|여기야! 살려 줘!|Over here! Help me!',
  turn:'Rifleman|북쪽 길로 돌아가자!|Let’s go around by the north road!',
  bell:'Scout|종을 두 번 쳐!|Ring the bell twice!',
  signal:'Scout|신호를 막아! 저놈들을 막아!|Cut off the signal! Stop those men!',
  withdraw:'Scout|다들 철수해! 야영지로!|Everyone fall back to camp!',
  loss:'Rifleman|한 명 당했다! 엄호해!|Man down! Cover us!',
  left:'Rifleman|왼쪽을 맡아!|Take the left!',
  right:'Rifleman|오른쪽을 맡아!|Take the right!',
  contact:'Soldier|敵だ！ 伏せろ！|Enemy! Get down!',
  support:'Soldier|援護しろ！|Cover me!'
}

const junction=point(0,32)
const market=point(-62,33)
const fields=point(59,32)
const gate=point(65,49)
const northMarket=point(-62,65)
const riverBend=point(60,58)
const northernScout=point(31,57)
const northernRunner=point(-32,65)
const northPost=point(-14,63)
const tents=point(3,4)
const bellApproach=point(-4.2,56.15)
const west=point(-12,32),east=point(12,32)
const posts=[point(-8,31),point(8,31),point(-5,28),point(6,28)]
const reserves=[point(-4,14),point(5,14),point(-4,3),point(4,3)]

// The cross street runs through three districts. Both assignments matter:
// the scout knows the signal and the dispatch names the approaching column.
export const raid={
  index:4,name:'The Stolen Orders',prop:'aid',barricades:true,
  roads:[west,east],
  steps:[
    {title:'Cover the two riflemen ahead',waves:[12]},
    {title:'Choose your first target',waves:[7,6,4]},
    {title:'Flank the patrol on the north road',waves:[5]},
    {title:'Cut across the north road',waves:[6]},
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
    const checkpoint=this.splits.at(-1)
    function restore(fighter,saved){
      if(!saved) return
      fighter.hp=saved.hp
      if(!fighter.hp) Object.assign(fighter,{x:saved.x,d:saved.d,yaw:saved.yaw,down:1})
    }
    this.escorts=[-1,1].map((side,i)=>{
      const pos=field.nearest(start.x+side*1.6,start.d)
      const mate=this.add('ally',pos.x,pos.d,1)
      mate.escortSide=side
      restore(mate,checkpoint?.escorts?.[i])
      return mate
    })
    const rescued=this.splits.some(s=>s.side===-1)
    const pos=rescued?field.nearest(start.x,start.d-2):this.first>0?northernScout:market
    this.contact=this.add('ally',pos.x,pos.d,rescued?1:0)
    Object.assign(this.contact,{story:true,down:rescued?0:1,wound:rescued?0:1,bandaged:rescued,escortSide:rescued?1:0})
    // The rear guard shelters behind the eastern crates until the bell.
    // On the final checkpoint they have already cleared the crossroads.
    this.column=[0,1,2].map(i=>{
      const shelter=point(-21-i*2,32)
      const pos=stage===6?shelter:point(4+i,58+i*1.4)
      const fighter=this.add('ally',pos.x,pos.d,stage>=5?1:0)
      Object.assign(fighter,{shelter,clear:stage===6,yaw:0})
      restore(fighter,checkpoint?.column?.[i])
      return fighter
    })
    // The two pairs hold the crossing during the flanking run. Keep losses
    // and positions on retry, including a team still running up the road.
    const saved=checkpoint?.defenders
    this.defenders=posts.map((post,i)=>{
      const pos=saved?.[i] || (stage?post:reserves[i])
      const fighter=this.add('ally',pos.x,pos.d,1)
      restore(fighter,saved?.[i])
      fighter.yaw=pos.yaw??0
      fighter.guardPoint=stage?post:reserves[i]
      return fighter
    })
    this.start()
    this.p.yaw=this.choosingSide?0:bearing(this.p,this.marker)
    spaceActors(this)
  }
  get objective(){return raid.steps[this.stage]}
  call(key){
    if(!key || this.clock<this.callUntil) return
    const line=calls[key]
    const role=line.split('|')[0]
    const pool=role==='Scout'?[this.contact]:role==='Soldier'?this.alive:[...this.escorts,...this.defenders]
    const actor=pool.filter(a=>a.hp && distance(a,this.p)<26 && (role!=='Soldier'||a.fire))
      .sort((a,b)=>distance(a,this.p)-distance(b,this.p))[0]
    if(!actor) return
    this.caller=actor
    this.queue[0]=line
    this.callUntil=this.clock+(recordings[line.split('|')[1]]?.[1]??2)+.35
  }
  actorFor(){return this.caller}
  get losses(){
    return this.escorts.concat(this.defenders,this.column).filter(a=>!a.hp).length
  }
  damage(actor,amount,at,shooter){
    // Unnamed fighters carry their wounds for the whole raid.
    if(shooter?.side===-1 && actor.side===1 && actor!==this.p){
      amount=this.difficulty==='story'?26:38
    }
    super.damage(actor,amount,at,shooter)
    if(actor.side===1 && actor!==this.p && !actor.hp && distance(this.p,actor)<18){
      this.call('loss')
    }
  }
  get choosingSide(){return this.stage===1 && !this.side}
  get onAssignment(){return this.stage===1 || this.stage===3}
  get guideLabel(){
    if(this.stage===0) return 'Crossroads'
    if(this.stage===2) return this.first<0?'Market exit':'River bend'
    if(this.stage===4) return 'Warning bell'
    if(this.stage===6) return this.waitingForScout?'Scout':'Camp'
    if(this.onAssignment && this.side<0) return 'Wounded scout'
    if(this.onAssignment && this.side>0) return !this.runner?'Field road':this.runner.hp?'Runner':'Orders'
    return ''
  }
  get marker(){
    if(this.choosingSide){
      return Math.cos(bearing(this.p,west)-this.p.yaw)>Math.cos(bearing(this.p,east)-this.p.yaw)?west:east
    }
    if(this.onAssignment) return this.side<0?this.contact:this.runner||fields
    if(this.stage===2) return this.first<0?northMarket:riverBend
    if(this.stage===4) return bellApproach
    if(this.stage===5) return !this.resolved && this.callers.find(a=>a.hp) || junction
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
    if(this.stage===0 && this.advancing) return 'Take the crossroads'
    if(this.choosingSide) return 'Choose a road'
    if(this.onAssignment){
      if(this.side<0) return this.stage===1?'Rescue the scout at West Market':'Rescue the scout by the river'
      if(!this.runner) return 'Ambush the dispatch patrol'
      return this.runner.hp?'Stop the dispatch runner':'Pick up the sealed orders'
    }
    if(this.stage===5 && !this.resolved) return 'Stop the signal patrol'
    if(this.stage===6 && this.waitingForScout) return 'Cover the scout until he reaches camp'
    return this.objective.title
  }
  get advancing(){
    return this.openingCover || this.p.d>11 || !this.defenders.slice(0,2).some(a=>a.hp)
  }
  get hint(){
    if(this.noticeUntil>this.clock) return this.notice
    if(this.stage===0){
      if(this.fighting && !this.advancing){
        if(!this.shots && this.p.aim<.1) return 'Right mouse to aim at the patrol · Left click to fire'
        if(this.hits) return 'One more hit or move up with W'
        return 'Left click to fire · Aim at a soldier and press X for squad fire'
      }
      return 'W to move · Hold Shift to sprint to the crossroads'
    }
    if(this.choosingSide) return 'Run west for the scout or east for the orders'
    if(this.stage===2) return this.first<0?'Intercept the runner beyond the market':'Find the wounded scout beyond the bend'
    if(this.onAssignment){
      if(this.side<0) return 'Face the scout up close · Hold E to bandage him'
      if(!this.runner) return 'Follow the east road to intercept the runner'
      if(!this.runner.hp) return this.covering?'Squad covering · Move to the fallen runner':
        this.clock>=this.supportReady || !this.supportReady?'Z for covering fire · Reach the fallen runner':'Pick up the packet · Watch the road behind you'
      return this.alarm?'Reinforcements alerted · Recover his orders':'Shoot the marked runner before he signals'
    }
    if(this.stage===5 && !this.resolved){
      if(this.pinned) return 'Signal delayed · Keep them pinned until the rear guard crosses'
      return 'Stop or pin the marked soldiers · '+this.callers.filter(a=>a.hp).length+' left · '+(this.signalAt-this.clock).toFixed(1)+' s'
    }
    if(this.stage===5) return 'Cover the crossing · '+this.column.filter(a=>a.clear && a.hp).length+' / '+this.column.filter(a=>a.hp).length+' across'
    if(this.stage===6) return 'Get through the pickets · Leave the pursuit behind'
    return 'Shoot the warning bell twice or hold E beside it'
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
    if(this.stage===2) rally=this.marker
    if(this.stage===3 || this.stage===4) rally=bellApproach
    if(this.onAssignment && this.post) rally=this.side<0?this.contact:this.stage===1?fields:northernRunner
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
    this.stageCall=['pinned','fork','turn',null,'bell','signal','withdraw'][this.stage]
    this.noticeUntil=0
    switch(this.stage){
      case 0:
        this.patrol(point(0,22),0,1,6)
        for(const side of [-1,1]){
          for(const a of this.patrol(point(side*12,32),side,0,3)) a.rally=reserves[side<0?0:1]
        }
        break
      case 2:
        this.patrol(this.marker,0,1,5)
        this.coverFire(4)
        break
      case 3:
        this.side=-this.first
        this.deployPost()
        break
      case 4:
        this.bonus={...alarmBell,bell:true}
        this.patrol(point(0,56),0,1,7)
        break
      case 5: {
        this.bellTime=this.clock
        for(const fighter of this.column) fighter.side=1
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
    if(side>0) Object.assign(this.contact,northernScout)
    this.call(side<0?'left':'right')
    this.patrol(point(side*36,32),side,0,6)
  }
  deployPost(){
    this.post=true
    if(this.side<0){
      this.patrol(this.contact,-1,0,6)
    }else{
      const north=this.stage===3
      this.runner=this.patrol(north?northernRunner:point(53,32),1,0,north?6:4)[0]
      this.stageCall='runner'
    }
  }
  advanceStage(){
    const split={position:point(this.p.x,this.p.d),seconds:this.runTime-this.checkpointTime,
      shots:this.shots,hits:this.hits,title:this.objectiveTitle}
    const snapshot=({x,d,hp,yaw})=>({x,d,hp,yaw})
    split.defenders=this.defenders.map(snapshot)
    split.escorts=this.escorts.map(snapshot)
    split.column=this.column.map(snapshot)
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
    const goal=this.stage===3?northPost:this.turned?gate:fields
    routePastPlayer(this,a,goal)
    this.walk(a,goal,4.55,dt)
    if(distance(a,goal)>1) return
    if(!this.turned && this.stage===1) this.turned=true
    else{
      this.alarm=true
      this.emit('signal',a)
      this.patrol(this.stage===3?point(-11,79):point(64,60),0,1,4)
    }
  }
  assignment(dt,input){
    if(this.choosingSide){
      if(Math.abs(this.p.x)<7) return
      this.choose(Math.sign(this.p.x))
    }
    if(!this.post && this.p.x*this.side>27) this.deployPost()
    if(this.side<0){
      if(this.near && input.interact && !input.fire) this.signalTime+=dt
      else this.signalTime=0
      if(this.signalTime<1) return
      Object.assign(this.contact,{side:1,wound:0,bandaged:true,stun:.75,escortSide:1})
      this.coverFire(5)
      this.post=false
      this.advanceStage()
      this.tell('Scout rescued · He’ll fight beside you')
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
  sceneryHit(end,impact,shooter=this.p){
    super.sceneryHit(end,impact,shooter)
    if(shooter.side<0 || !this.bonus || impact.surface!=='metal' || end.y<1.6 || end.y>2.22 || distance(end,alarmBell)>.36) return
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
    if(this.queue.length && (this.clock>=this.callUntil || !this.caller.hp)){
      this.queue.length=0
      this.caller=null
      this.callUntil=this.clock+.25
    }
    if(this.stageCall==='runner' && !this.runner?.hp) this.stageCall=null
    if(this.stageCall && !(this.clock<this.callUntil)){
      this.call(this.stageCall)
      this.stageCall=null
    }
    if(this.side<0 && !this.heardScout && distance(this.p,this.contact)<15){
      this.heardScout=true
      this.stageCall='help'
    }
    if(this.clock>=(this.nextReply??3.5) && !this.queue.length && this.alive.some(a=>a.fire && distance(this.p,a)<24)){
      this.call(this.nextReply?'support':'contact')
      this.nextReply=this.clock+30
    }
    if(!this.p.hp || this.vault) return
    if(this.contact.side) this.contact.down=Math.max(0,this.contact.down-1.4*dt)
    if(this.onAssignment) return this.assignment(dt,input)
    if(this.stage===0 || this.stage===2){
      if(!this.stage){
        if(!this.openingCover && (this.hits>=2 || this.ordered || !this.fighting || this.advancing)){
          this.openingCover=true
          this.stageCall='advance'
          this.coverFire(5)
          this.tell('Advance with your squad · Hold W + Shift to sprint')
        }
        // One fighter on each shoulder covers the first pair until
        // Jun-seo breaks past the tents, even on a sprint without firing.
        for(const [i,fighter] of this.defenders.entries()){
          if(this.p.d>11 || (this.openingCover && i<2)) fighter.guardPoint=posts[i]
        }
      }
      if(distance(this.p,this.marker)<4 || this.stage===2 && this.p.d>=this.marker.d-2) this.advanceStage()
    }else if(this.stage===4){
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
      const clear=this.column.every(a=>a.clear || !a.hp)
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
        this.tell(this.stopped?'Signal stopped · Only a half patrol guards the south road':'Take the orders south to the tents')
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
