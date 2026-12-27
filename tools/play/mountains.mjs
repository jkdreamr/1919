// A first visit to the mountains, or a hurried one. Same rules as Visit: it
// reads what is on screen and answers with input.
import {build} from '../../src/world.js'
import {Mountains,phases} from '../../src/withdrawal.js'
import {distance,point} from '../../src/field.js'
import {Visit} from './visit.mjs'

const calmFoes=(g,r)=>g.people.filter(a=>a.side<0 && a.hp && a.calm && !a.hidden && !a.fled && distance(a,g.p)<r)
export const start=(save,difficulty='resistance',extra={})=>new Mountains(build(5,null,'mountains'),()=>{},save??{index:5,stage:0,fresh:true,mountain:true,...extra},[],undefined,difficulty)

export class Journey extends Visit {
  // pull: how many metres past the stone he is before the rope is pulled.
  constructor(game,options={}){
    super(game,options)
    Object.assign(this,{pull:1,dress:'giTae',jobs:['pine','logs'],spare:'back',bills:true,sign:true,...options})
    this.track=[]
    this.listen=0
  }
  look(at,plan){
    plan.face=at
    return plan
  }
  decide(){
    const g=this.game,{p,now}=g
    if(!this.track.length || this.time-this.track.at(-1).t>=1) this.track.push({x:p.x,d:p.d,t:this.time})
    const id=g.phase.id
    const hot=g.people.some(a=>a.side<0 && a.hp && !a.hidden && !a.calm && !a.retreating && distance(a,p)<50)
    const plan={near:.6,fight:false,crouch:false,interact:false,run:this.hurry||(this.time+this.pace)%13<3}
    if(this.hurry && g.queue.length && !hot) plan.tap='KeyF'
    if(g.lesson){
      plan.interact=true
      return plan
    }
    if(g.veiled) return plan
    const goal=point(g.objective?.x??p.x,g.objective?.d??p.d)
    plan.go=goal
    const {action}=g
    if(id==='narrows' && !now.sprung && now.step!=='pull') return this.atTheRopes(plan)
    if(hot && !g.quiet) return super.decide()
    const wanted=action && this.wants(g,action)
    if(wanted){
      if(action.time){
        plan.interact=true
        plan.go=null
      }else if(!(this.time-this.lastTap<.7)){
        plan.tap='KeyE'
        this.lastTap=this.time
      }
      return plan
    }
    const special=this[id]?.(g,plan,goal)
    if(special) return special
    // Stand still and listen when there is nowhere to go yet.
    if(distance(p,goal)<2.2){
      plan.go=null
      plan.face=goal
    }
    return plan
  }
  wants(g,action){
    if(action.job && !this.jobs.includes(action.job)) return false
    if(action.dress && action.dress!==this.dress) return false
    if(action.how && action.how!==this.spare) return false
    if(action.bill!=null && (!this.bills || g.now.step==='greet')) return false
    if(action.lifted && this.bills && g.now.bills.some(Boolean)) return false
    if(action.swap && !this.sign) return false
    if(action.letter && this.refuse) return false
    return true
  }
  atTheRopes(plan){
    const g=this.game,{now,p}=g
    const pegs=point(-8,127.4)
    plan.go=distance(p,pegs)>1.2?pegs:null
    plan.crouch=true
    plan.run=false
    if(!plan.go) plan.face=point(0,108)
    if(now.step==='advance' && g.action?.pull){
      const men=g.unit(now.round===1?'first':'second').filter(a=>a.calm && a.tag!=='officer')
      const lead=Math.max(...men.map(a=>a.d))
      if(lead>=(now.ropes[0]==='pine'?107.4:116.4)+this.pull && !(this.time-this.lastTap<1.2)){
        plan.tap='KeyE'
        this.lastTap=this.time
      }
    }
    return plan
  }
  hamlet(g,plan){
    const left=g.now.bills?.findIndex(Boolean)??-1
    if(this.bills && g.now.step==='pot' && left>=0 && g.now.did.includes('tear')){
      plan.go=[point(-6,28.6),point(5.2,38.4),point(-7.4,41.4)][left]
      return plan
    }
  }
  dig(g,plan){
    if(g.now.step!=='work') return
    const next=this.jobs.find(job=>!g.log.jobs.includes(job))
    if(next) plan.go={pine:point(-6.2,112.8),logs:point(3.4,123.4),bank:point(9.6,127.6)}[next]
    return plan
  }
  overhang(g,plan){
    if(g.now.step!=='choose') return
    plan.go=point(g.tags[this.dress].x,g.tags[this.dress].d)
    plan.near=1.4
    return plan
  }
  supper(g,plan){
    if(g.now.step!=='share') return
    plan.near=1.6
    return plan
  }
  search(g,plan,goal){
    const {now,p}=g
    if(now.step==='talk'){
      plan.go=null
      const {grandmother}=g.tags
      plan.face=this.spare==='bowls'?point(grandmother.x+.8,grandmother.d+.2):grandmother
      return plan
    }
    const near=calmFoes(g,19)
    plan.run=false
    if(near.length || g.wary>0){
      plan.crouch=true
      // Wait while one of them faces this way.
      const facing=near.some(a=>distance(a,p)<15 && Math.cos(Math.atan2(p.x-a.x,p.d-a.d)-a.yaw)>.1 && g.field.visible(a,p,1.5,1))
      this.held=facing?(this.held??0)+.2:0
      if(facing && this.held<14) plan.go=null
    }
    return plan
  }
  ridge(g,plan){
    if(g.now.step==='hide'){
      plan.crouch=true
      plan.near=1
    }
    return plan
  }
  bridge(g,plan){
    // Fire from cover on the ones who haven't noticed.
    const {now}=g
    if(now.step==='picket' && !this.creep && (g.log.lure?now.lured && g.since>22:g.since>8)){
      plan.go=point(12.4,219.2)
      plan.near=1.4
      plan.crouch=distance(g.p,plan.go)<4
      plan.fight='halt'
      plan.range=30
      return plan
    }
    if(now.step==='picket'){
      plan.go=point(8.4,217.4)
      plan.crouch=true
      plan.run=false
      return plan
    }
    plan.fight='halt'
    return plan
  }
  // Play on until the chapter ends. After a death, carry on from the last save.
  journey({limit=3600,until,trace=false,difficulty}={}){
    const {game}=this
    let saved
    const keep=g=>{
      const {emit}=g
      g.emit=(name,...args)=>{
        if(name==='save'){
          saved=structuredClone(args[0])
          this.savedAt=this.time
        }
        emit?.call(g,name,...args)
      }
      return g
    }
    keep(game)
    game.checkpoint()
    this.deaths=0
    this.legs=[]
    this.lost=0
    let id='',from=0,step=''
    while(this.time<limit){
      const g=this.game
      if(g.phase.id!==id){
        if(id) this.legs.push([id,Math.round(this.time-from)])
        id=g.phase.id
        from=this.time
      }
      if(trace && step!==id+':'+g.now.step){
        step=id+':'+g.now.step
        console.log(this.time.toFixed(0).padStart(5),step.padEnd(22),'at',g.p.x.toFixed(1),g.p.d.toFixed(1),'hp',Math.round(g.p.hp),'|',g.objective?.title,'|',g.hint)
      }
      this.brain.plan=this.decide()
      for(let i=0;i<6 && !g.done && g.p.hp>0;i++) this.frame()
      if(g.p.hp<=0){
        this.deaths++
        this.lost=Math.max(this.lost,this.time-this.savedAt)
        if(trace) console.log(this.time.toFixed(0).padStart(5),'DIED',step,'lost',Math.round(this.time-this.savedAt),'s')
        if(this.deaths>30) return false
        this.time+=5
        this.game=keep(start(saved,difficulty??g.difficulty))
        this.shown=null
        this.sheltering=false
        this.brain.seen.clear()
        this.brain.stuck=0
        continue
      }
      if(until?.(g)) return true
      if(g.done){
        this.legs.push([id,Math.round(this.time-from)])
        return true
      }
    }
    return false
  }
}
export {phases}
