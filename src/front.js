import {Battle} from './battle.js'
import {arrive} from './arrivals.js'
import {canSee,reachedPoint,routePastPlayer} from './attention.js'
import {bearing,clamp,distance,point} from './field.js'
import {spaceActors} from './spacing.js'

// Each objective has its own rally point and a separate encounter line.
// A retry starts at the preceding rally point, independent of the story save.
export const fronts=[
  {
    index:4,name:'The Broken Line',start:[0,1],action:'Raise the flag',prop:'flag',
    brief:'Choose a flag at each crossing. Hold E at the road flag for reinforcements or reach the farther flank flag to pin the enemy between two groups.',
    finish:'The three companies have regrouped.',
    steps:[
      {title:'Rally the tent camp',x:4,d:13,flank:{x:-5,d:17},line:19,waves:[7,6]},
      {title:'Reach the cookfire',x:-3.6,d:38,flank:{x:5,d:42},line:43,waves:[8,7]},
      {title:'Raise the last flag',x:3.7,d:63,flank:{x:-5,d:66},line:70,waves:[8,8]}
    ]
  },{
    index:5,name:'The Night Dispatch',start:[0,72],action:'Pass the dispatch',prop:'dispatch',
    brief:'Hold E beside each runner within 14 seconds. An early delivery sends the second patrol home and gives your squad five seconds to cover the escape.',
    finish:'All three runners got through with the orders.',
    steps:[
      {title:'Find the ridge runner',x:-4,d:55,line:51,waves:[8,6]},
      {title:'Deliver the valley orders',x:4,d:32,line:26,waves:[9,7]},
      {title:'Reach the lower pass',x:-3,d:10,line:6,waves:[10,8]}
    ]
  },{
    index:6,name:'The Lantern Road',start:[0,0],action:'Call the family out',prop:'assist',
    brief:'Thin the patrol first. Hold E beside the family or face them across the road and hold E to whistle. The whistle draws two guards and signals four seconds of squad fire. Reach shelter together before the second patrol comes.',
    finish:'All six villagers made it to shelter.',
    steps:[
      {title:'Find the gatehouse family',x:3.4,d:14,line:21,waves:[7,7],shelter:{x:-5.5,d:1.85},alley:22.5},
      {title:'Search the west courtyard',x:-4.5,d:34,line:42,waves:[8,7],shelter:{x:5.6,d:22.85},alley:51.5},
      {title:'Clear the road to the lanterns',x:4,d:59,line:67,waves:[9,8],shelter:{x:-6.5,d:48.55},alley:71.5}
    ]
  },{
    index:4,name:'The Rear Guard',start:[0,72],action:'Help the fighter up',prop:'aid',
    brief:'Hold E to revive each wounded fighter. Two hits during his retreat let him run for cover. Get him clear before the third patrol to lose the pursuit.',
    finish:'The rear guard has reached the tents.',
    steps:[
      {title:'Find the scout by the ridge',x:-3,d:57,line:47,waves:[5,5,6]},
      {title:'Reach the wounded courier',x:3.6,d:34,line:24,waves:[6,6,7]},
      {title:'Bring the last fighter home',x:-3,d:12,line:4,waves:[6,7,8]}
    ]
  },{
    index:5,name:'The Mountain Relay',start:[2.9,1],action:'Pass the signal',prop:'dispatch',relay:true,
    brief:'Sprint past each lookout holding E. On-time handoffs give speed and up to 18 HP. Land two hits (+1.5 s) or vault (+1 s) to raise that to 35 HP.',
    finish:'The signal reached the upper pass.',
    steps:[
      {title:'Warn the bridge lookout',x:3,d:13,line:17,waves:[4],par:4,trail:[[3,6.3]]},
      {title:'Cross to the west ledge',x:-4.1,d:32,line:36,waves:[5],par:5,trail:[[.1,22],[-2,28.5]]},
      {title:'Reach the east outcrop',x:3.2,d:52,line:56,waves:[5],par:5,trail:[[.42,40.3],[1.23,48.7]]},
      {title:'Signal the upper pass',x:0,d:72,line:75,waves:[6],par:5,trail:[[-.28,60.1],[0,66]]}
    ]
  }
]

export const fastBonus=2

export const breakthrough={
  index:4,name:'Breakthrough',start:[0,1],prop:'flag',limit:40,
  steps:[
    {x:3,d:12,line:16,waves:[6],hits:3},
    {x:-3.7,d:26,line:31,waves:[7],hits:3,trail:[[1.3,14.8],[-4,21],[-4,24.9]]},
    {x:3.8,d:39,line:45,waves:[8],hits:4},
    {x:-3.5,d:54,line:60,waves:[8],hits:4,trail:[[0,40.1],[0,45],[-.6,50.8]]},
    {x:3.2,d:66,line:72,waves:[9],hits:5}
  ]
}

// Failed legs count once, separately from the successful checkpoint splits.
export function seriesTime(series){
  return series.results.reduce((sum,battle)=>sum+battle.time-fastBonus*battle.fast,series.lost)
}

// Enough of them to do a fair part of the shooting, and to pay for it.
const ranks=5

export class Front extends Battle {
  constructor(field,front,emit,stage=0,elapsed=0,splits=[],tries=0){
    super(field,front.index,emit)
    this.front=this.chapter=front
    for(const step of front.steps) for(const at of [step,step.flank,step.shelter]) if(at) field.stand(at)
    this.stage=stage
    this.runTime=elapsed
    this.splits=splits.slice(0,stage)
    this.tries=tries
    this.tags={}
    this.locals=[]
    this.queue=[]
    this.canInteract=true
    const previous=front.steps[stage-1]
    const last=this.splits.at(-1)?.flanked?previous.flank:previous
    const [x,d]=last?[last.x,last.d]:front.start
    Object.assign(this.p,field.nearest(x,d),{cooldown:0})
    this.p.yaw=bearing(this.p,this.objective)
    // Whoever keeps falling at the same crossing gets one more man for it, then two.
    for(const offset of [-3,-1.5,1.5,3,-4.5,4.5,6].slice(0,ranks+clamp(tries-1,0,2))){
      const pos=field.nearest(this.p.x+offset,this.p.d)
      const ally=this.add('ally',pos.x,pos.d,1)
      ally.yaw=this.p.yaw
      // Keep a close pair on the run while the outer two hold the road.
      if((front===breakthrough || this.objective.shelter) && Math.abs(offset)<2) ally.escortSide=Math.sign(offset)
    }
    this.hosts=[]
    for(let i=this.stage;i<front.steps.length;i++) this.host(i)
    this.startStage()
  }
  get objective(){return this.front.steps[this.stage]}
  // These men know the ground. They come up level with him and shoot straight,
  // and the soldiers answer them as they answer him.
  get forward(){return this.fighting}
  get drill(){return .8}
  get scatter(){return .6}
  get rallyPoint(){
    if(this.flank && distance(this.p,this.flank)<distance(this.p,this.contact)) return this.flank
    return this.contact
  }
  get near(){
    const target=this.rallyPoint
    if(this.front.prop==='aid') return !this.signaled && this.canAid(target)
    return !this.vault && !this.signaled && distance(this.p,target)<2.8 &&
      this.field.visible(this.p,target,this.p.y,target.down?.45:1.1)
  }
  get marker(){return this.signaled?this.target:this.rallyPoint}
  get canWhistle(){
    if(!this.objective.shelter || this.signaled || this.vault || !this.pending) return false
    const {p,contact}=this
    return Math.sign(this.objective.shelter.x)*p.x>1.5 && distance(p,contact)<16 &&
      Math.cos(p.yaw-bearing(p,contact))>.91 && canSee(this,p,contact)
  }
  get relayHits(){return this.hits-this.openingHits}
  get relayHealth(){return this.vaultBonus || this.relayHits>=2?35:18}
  get handoffWindow(){return this.objective.par+Number(this.vaultBonus)+(this.relayHits>=2?1.5:0)}
  get timeLeft(){return this.handoffWindow-(this.runTime-this.checkpointTime)}
  get chain(){return this.splits.at(-1)?.chain||0}
  get breathing(){return this.objective.shelter && !this.signaled?4.5:.6}
  get escapePoint(){return this.pending && this.shelter}
  get atShelter(){
    return this.shelter && !this.vault && distance(this.p,this.shelter)<2.6 &&
      this.field.visible(this.p,this.shelter,this.p.y,1.1)
  }
  // Whoever is waiting farther up the road is there from the start.
  host(stage){
    if(this.hosts[stage]) return this.hosts[stage]
    const {front,field,index}=this,{x,d,flank:side}=front.steps[stage]
    const spot=field.nearest(x,d),aid=front.prop==='aid'
    const back=bearing(spot,point(...front.start))
    const contact=this.add(aid?'ally':index===6?'woman':'man',spot.x,spot.d)
    Object.assign(contact,{yaw:back,story:true,flag:front.prop==='flag'},aid && {down:1,wound:1})
    const host=this.hosts[stage]={contact,family:[],flank:null}
    if(side){
      host.flank=this.add('man',side.x,side.d)
      Object.assign(host.flank,{yaw:bearing(host.flank,point(...front.start)),story:true,flag:true})
    }
    if(index===6){
      const second=field.nearest(spot.x,spot.d+1.2)
      host.family=[contact,this.add('man',second.x,second.d)]
      for(const person of host.family) person.activity='escape'
      host.family[1].neighbor=contact
    }
    return host
  }
  startStage(){
    // A checkpoint starts with the same momentum earned on the previous leg.
    this.sprintBonus=this.chain*.48
    this.signaled=false
    this.signalTime=0
    this.shelter=null
    this.whistled=false
    this.retreat=null
    this.extracted=false
    this.flanked=false
    if(this.front!==breakthrough) this.coverUntil=0
    this.checkpointTime=this.runTime
    this.deadline=this.index===5&&!this.front.relay?this.clock+14:null
    this.vaultBonus=false
    const {line,waves}=this.objective
    Object.assign(this,this.host(this.stage))
    if(this.flank) this.flank.yaw=bearing(this.flank,this.p)
    this.contact.yaw=this.front.prop==='aid'?this.p.yaw+Math.PI:bearing(this.contact,this.p)
    this.begin({d:line,waves},this.front.relay || this.front===breakthrough)
    this.fillRanks()
    spaceActors(this)
  }
  // Whoever fell stays behind on the road. Others from the company come up at
  // each crossing, from the rear, until the squad is whole again.
  fillRanks(){
    if(!this.stage || this.front.relay || this.front===breakthrough) return
    const {p,advance}=this
    const beside=this.people.filter(a=>a.side===1 && a.hp && !a.down && !a.hidden && !a.shelter)
    const places=[-1.5,1.5,-3,3,0].slice(0,Math.max(0,ranks-beside.length)).map(x=>point(x,p.d-16*advance))
    for(const pos of arrive(this,places,{min:12})){
      const ally=this.add('ally',pos.x,pos.d,1)
      ally.yaw=bearing(ally,p)
    }
  }
  signal(whistle=false){
    if(this.flank){
      this.flanked=this.rallyPoint===this.flank
      const other=this.flanked?this.contact:this.flank
      if(this.flanked) this.contact=this.flank
      other.dest=this.field.nearest(other.x,other.d-6)
      other.speed=3.2
      this.flank=null
    }
    this.signaled=true
    this.signalTime=this.breather=0
    if(whistle) this.emit('whistle')
    else this.emit(this.objective.shelter?'beckon':'bell',this.contact)
    const {x,d}=this.contact
    this.contact.signalAt=this.clock
    this.contact.gaze=null
    this.contact.attention='work'
    if(this.front.relay){
      this.healthRestored=0
      this.contact.dest=this.field.nearest(x+(x>0?-1:1)*2.8,d-3)
      this.contact.speed=3.5
      if(this.timeLeft>=0){
        this.healthRestored=Math.min(100-this.p.hp,this.relayHealth)
        this.p.hp+=this.healthRestored
        this.emit('ready')
      }
    }else if(this.front.prop==='aid'){
      Object.assign(this.contact,{side:1,hp:85,wound:0,stun:.74,bandaged:true})
      this.retreat=this.field.nearest(-Math.sign(x)*4,d+7)
      this.rescueHits=this.hits
      this.focus=1
    }else if(this.index===4){
      // The flag brings two more rifles up the road. They have to run for it.
      const spots=[-1,1].map(offset=>this.flanked && offset<0?this.objective:this.field.nearest(x+offset,d-2))
      for(const [i,pos] of arrive(this,spots.map(({x})=>({x,d:this.p.d-16})),{min:12}).entries()){
        const ally=this.add('ally',pos.x,pos.d,1)
        ally.rally=spots[i]
        ally.yaw=bearing(ally,spots[i])
      }
      if(this.flanked) this.coverFire(6)
    }else if(this.index===5){
      this.contact.copy=true
      // To the rear on his own side of the road, not out in front of the rifles.
      this.contact.dest=this.field.nearest(x,d-9*this.advance)
      this.contact.speed=4.5
      if(this.pending && this.clock<this.deadline){
        this.shortenEncounter()
        this.coverFire(5)
      }
    }else{
      this.shelter=this.objective.shelter
      const side=Math.sign(this.shelter.x)
      if(whistle){
        this.whistled=true
        this.coverFire(4)
        const whistleAt={x:this.p.x,d:this.p.d}
        // The pair breaks away from the next wave to investigate the sound.
        this.wave[0]-=2
        this.groupSize=2
        const lanes=[9,10.6].map(lane=>this.reinforcement(lane*side,Math.max(this.objective.alley,this.p.d+12),1))
        for(const entry of arrive(this,lanes)){
          const guard=this.add('enemy',entry.x,entry.d,-1)
          guard.rally=whistleAt
          guard.yaw=bearing(guard,whistleAt)
          guard.cooldown+=1
        }
      }
      // Keep the entrance clear for the player. The quicker runner takes
      // the deeper place, leaving room for the other to tuck in beside them.
      this.family.forEach((person,i)=>{
        person.neighbor=null
        person.dest=this.field.nearest(this.shelter.x+side*(2.85+i),this.shelter.d)
        person.speed=3.75+i*.49
      })
    }
  }
  fire(){
    const before=this.hits
    super.fire()
    if(this.front.relay && this.hits>before && this.relayHits===2) this.emit('ready')
  }
  get coverNeeded(){
    return this.retreat?Math.max(0,2-(this.hits-this.rescueHits)):0
  }
  // The wounded man limping back. He follows no squad orders on the way.
  get evacuee(){
    return this.retreat && this.contact
  }
  ai(a,dt){
    if(!this.retreat || a!==this.contact) return super.ai(a,dt)
    if(a.stun>0) return
    // He limps under fire. A clear lane or covering shots let him run.
    const underFire=this.coverNeeded && this.alive.some(enemy=>enemy.target===a || enemy.target===this.p)
    routePastPlayer(this,a,this.retreat)
    this.walk(a,this.retreat,underFire?1.15:3.7,dt)
  }
  finishRetreat(){
    // Check after separation. A stride into an occupied shelter can be
    // pushed back out by the player or another member of the squad.
    if(!reachedPoint(this,this.contact,this.retreat,.8)) return
    const covered=!this.coverNeeded
    this.retreat=null
    this.contact.waypoint=null
    if(!this.pending || !covered) return
    this.extracted=true
    // Keep the second patrol in play even for a very fast rescue.
    this.wave.pop()
    this.rounds--
    this.pending--
    if(!this.pending) this.respite=0
    this.emit('ready')
  }
  update(dt,input){
    if(this.done || this.p.hp<=0) return
    if(this.deadline && this.pending){
      // A fast delivery can avert the reinforcements even with enemies left.
      if(this.clock>=this.deadline) this.spawn()
      else this.respite=this.deadline-this.clock+dt
    }
    if(input.interact && !input.fire && (this.near || this.canWhistle)){
      if(this.front.relay && !this.signalTime) this.handoffStart=this.p.d
      const whistle=this.canWhistle
      const duration=whistle?.55:this.front.relay?.32:1
      this.signalTime+=dt/duration
      if(this.signalTime>=1) this.signal(whistle)
    }else this.signalTime=0
    const vaulting=!!this.vault
    this.tick(dt,input)
    if(this.front.relay && vaulting && !this.vault && !this.vaultBonus){
      this.vaultBonus=true
      this.emit('ready')
    }
    if(this.front.prop==='aid' && this.signaled && this.contact.hp){
      this.contact.down=Math.max(0,this.contact.down-dt*1.4)
    }
    spaceActors(this)
    if(!this.p.hp || !this.signaled) return
    if(this.retreat) this.finishRetreat()
    for(const person of this.family){
      if(!person.dest) continue
      // A player defending the doorway can occupy the intended path.
      // Let a villager settle beside them once safely behind the wall.
      const beside=distance(this.p,person)<1.08 &&
        Math.abs(person.x)>Math.abs(this.shelter.x)+.76 &&
        Math.abs(person.d-this.shelter.d)<1.2
      if(beside || reachedPoint(this,person,person.dest,.48)){
        person.dest=null
        person.seated=true
        person.walk=0
        person.gaze=null
        const relative=this.family.find(other=>other!==person)
        person.yaw=bearing(person,relative.dest||relative)
      }
    }
    if(this.family.some(a=>a.dest)) return
    if(this.escapePoint && this.atShelter) this.shortenEncounter()
    if(this.retreat || this.fighting && !this.front.relay) return
    const seconds=this.runTime-this.checkpointTime
    const early=this.front.relay?this.timeLeft>=0:seconds<=20+14*this.rounds || this.rounds===1 || this.extracted || this.flanked
    const split={seconds,early}
    if(this.flanked) split.flanked=true
    if(this.extracted) split.extracted=true
    // Count ground actually covered during the exchange. Holding sprint
    // against a crate, or standing beside a lookout, is a normal handoff.
    if(this.front.relay && early && input.run && this.p.sprint>.8 && this.p.d-this.handoffStart>1){
      split.chain=this.chain+1
    }
    this.splits.push(split)
    this.splitUntil=this.clock+2.25
    if(this.stage===this.front.steps.length-1){
      this.done=true
      this.emit('combat',false)
      return
    }
    this.stage++
    this.tries=0
    this.startStage()
  }
}

// A single continuous fight. Runners can leave a wave behind, but the
// surviving enemies stay in pursuit and the clock never resets at a flag.
export class Breakthrough extends Front {
  constructor(field,emit,retry,iron=false){
    super(field,breakthrough,emit,retry?.stage,retry?.runTime,retry?.splits)
    this.iron=retry?.iron??iron
    this.practice=!!retry
    this.streak=0
    this.bestStreak=retry?.bestStreak||0
    if(retry){
      this.shots=retry.shots
      this.openingHits=this.hits=retry.hits
    }
  }
  continuePractice(){
    if(!this.done || this.timeLeft || !this.p.hp || this.splits.length===this.front.steps.length) return
    this.practice=true
    this.done=false
    this.emit('combat',true)
  }
  get timeLeft(){return Math.max(0,this.front.limit-this.runTime)}
  fire(){
    const {shots,hits}=this
    super.fire()
    if(this.shots===shots) return
    this.streak=this.hits>hits?this.streak+1:0
    this.bestStreak=Math.max(this.bestStreak,this.streak)
    if(this.streak && this.streak%3===0 && this.coverFire(3)){
      this.emit('whistle')
    }
  }
  get marker(){
    const {trail}=this.objective
    if(!trail || this.field.visible(this.p,this.contact,.2,.2,.339)) return this.contact
    // When a sprint overshoots a bend at a crate or boulder, point
    // sideways along the obstacle instead of back down the road.
    for(let i=trail.length-1;i>=0;i--){
      const [x,d]=trail[i]
      if(d<this.p.d-1.2) break
      const bend={x,d:Math.max(d,this.p.d)}
      if(this.field.visible(this.p,bend,.2,.2,.339)) return bend
    }
    return this.contact
  }
  get hitsNeeded(){
    const landed=this.hits-this.openingHits
    return this.fighting?Math.max(0,this.objective.hits-landed):0
  }
  playerHitChance(range,shooter){
    // Running past a position forces pursuers to turn and shoot up the road.
    const trailing=shooter.d<this.p.d-1.5
    const steady=trailing?.68:1
    return super.playerHitChance(range)*Math.min(.74,4.2/range)*.81*steady
  }
  update(dt,input){
    if(this.done || this.p.hp<=0) return
    if(!this.practice && !this.timeLeft){
      this.done=true
      this.emit('combat',false)
      return
    }
    const locked=this.hitsNeeded>0
    const {x,d}=this.p
    this.tick(dt,input)
    spaceActors(this)
    if(locked && !this.hitsNeeded && !this.near) this.emit('ready')
    if(this.p.hp<=0 || !this.near || this.hitsNeeded) return
    // A running slide can carry the last few metres across the flag.
    // Measure actual travel so pushing into cover never earns the boost.
    const movingFast=this.p.slide>0 || (input.run && this.p.sprint>.8)
    const rush=this.fighting && movingFast && Math.hypot(this.p.x-x,this.p.d-d)>dt*4.6
    const recovery=this.iron?0:rush?40:this.covering?22:0
    this.splits.push({seconds:this.runTime-this.checkpointTime,rush})
    this.contact.signalAt=this.clock
    this.contact.dest=this.field.nearest(this.contact.x*.5,this.contact.d-5)
    this.contact.speed=3.6
    this.emit('bell',this.contact)
    if(this.splits.length===this.front.steps.length){
      this.done=true
      this.emit('combat',false)
      return
    }
    this.stage++
    this.tries=0
    this.startStage()
    this.healthRestored=Math.min(100-this.p.hp,recovery)
    this.p.hp+=this.healthRestored
    if(rush){
      this.focus=1
      this.sprintBonus=1.4
      this.emit('ready')
    }
  }
}
