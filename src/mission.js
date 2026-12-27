import {farewellSide,kneelBeside} from './coat.js'
import {Battle} from './battle.js'
import {Company} from './company.js'
import {neighborhood,storyRoutines} from './residents.js'
import {canSee,reachedPoint,routePastPlayer,withinReach} from './attention.js'
import {asides,cast,open,play as playScene,within} from './scenes.js'
import {patrol} from './patrol.js'
import {spaceActors} from './spacing.js'
import {Lesson} from './lesson.js'
import {chapters,courier,merchantNews,stageOf,stepOf} from './story.js'
import recordings from './voiceMap.json' with {type:'json'}
import {distance,point,random,bearing,clamp} from './field.js'
import {alarmBell,corridorLamps} from './world.js'

const fall=(a,still=false)=>Object.assign(a,{hp:0,wound:1,down:still?1:0,side:0})
const idle={aim:false,crouch:false,run:false,right:0,forward:0}
const knocks=[.51,.78,1.24]
const patrolSize=3
// Exchanges that have to finish before the next objective or battle begins.
const unhurried=new Set(['aid','escort','answer','report','rest','dispatch','defend','aftermath'])
const guardFall=point(-1.03,22)
const fenceFinish=point(-1.53,16)
export const fencePost=point(-3.3,15.5)
// Flag bearers closest to the gap in the procession, in walking order.
const signalRows=[7,14,21]
const runnerRoute=[point(5.9,32),point(8.6,42.5)]

// Let a companion look around and change position while the player waits.
// Keep the next spot on the player's side of the walls and market stalls.
function followSpot(game,person,x,d){
  const {p,field,clock}=game
  // Stop beside a waiting player and occasionally change footing. Keeping
  // the same destination between changes avoids chasing a moving sine wave.
  const waiting=person.waitNear
  if(waiting && clock<waiting.until && distance(p,waiting)<.45 && p.speed<.5) return waiting.spot
  const rng=person.followRandom??=random(Math.imul(person.seed,7919))
  const resting=waiting && distance(p,waiting)<.45 && p.speed<.5
  if(resting){
    x+=rng()-.5
    d+=Math.sign(d)*(rng()-.5)*1.2
  }
  const yaw=p.slide?game.slideAngle:game.lastDirection??0
  const sin=Math.sin(yaw),cos=Math.cos(yaw)
  let spot
  // Follow the direction of travel, including strafing and doubling back.
  // Try the shoulders and the opposite end of the lane before falling in.
  for(const [side,ahead] of [[x,d],[-x,d],[x,0],[-x,0],[0,-d],[0,d]]){
    const nearby=point(p.x+side*cos+ahead*sin,p.d-side*sin+ahead*cos)
    if(field.open(nearby.x,nearby.d) && field.visible(p,nearby,.2,.2,.34)){
      spot=nearby
      break
    }
  }
  spot??=point(p.x,p.d)
  if(p.speed<.5) person.waitNear={x:p.x,d:p.d,spot,until:clock+2.7+2.8*rng()}
  else person.waitNear=null
  return spot
}
// Each family has a different courtyard and a place behind the lanterns.
const crossings=[
  {x:-5.3,d:64,shelter:-4.5},
  {x:5.3,d:60,shelter:4.35},
  {x:-5.4,d:65.5,shelter:-2.2}
]
const merchants=[
  {id:'cloth',name:'cloth seller',role:'woman',seed:516,x:3.55,d:48},
  {id:'rice',name:'rice seller',role:'man',seed:625,x:-3.65,d:55}
]
// Loose pairs, with openings for Min-jae and the printer. Keep the inner
// and outer places on each side in the same order as the escape routes.
// Each entry gives the role, resting spot and whether they carry a flag.
const procession=[
  ['woman',-.97,9.48],['woman',-2.06,9.63,true],
  ['man',1.19,9.52,true],['man',2.22,10.41],
  ['man',-1.94,11.37],['man',-2.82,12.21,true],
  ['woman',.95,12.62],['man',1.93,12.15],
  ['man',-1.35,14.51,true],['woman',-2.31,13.87],
  ['man',1.03,14.14],['woman',2.49,15.45,true],
  ['woman',-1.35,16.08],['man',-2.17,16.83],
  ['man',.94,17.56,true],['man',2.63,17.01],
  ['woman',-.98,19.97,true],['man',-1.83,19.33],
  ['man',.92,19.42],['woman',2.54,20.51,true],
  ['man',-1.13,21.68],['woman',-2.24,21.85],
  ['woman',1.06,22.64],['man',1.95,22.07,true],
  ['man',-1.68,24.33,true],['man',-2.58,23.61],
  ['woman',.95,24.41],['man',1.84,25.29],
  ['man',-.97,26.93],['man',-2.23,26.28,true],
  ['man',1.12,27.56,true],['woman',2.17,27.35],
  ['man',-1.91,28.07],['man',-2.76,29.42],
  ['woman',1.09,30.11,true],['man',2.21,29.55],
  ['man',-1.18,32.25]
]
function stepProcession(game,dt){
  const {clock,p,field}=game
  const forward=Math.cos(game.lastDirection??p.yaw)
  const passing=p.speed>.5 && Math.abs(forward)>.6 && Math.abs(p.x)<1.25
  for(const a of game.crowd){
    if(a.shelter) continue
    const m=a.march
    m.lastX=a.x
    m.lastD=a.d
    m.halted=game.speaker===game.tags.guard4 && game.lineTime>m.delay
    if(m.halted) continue
    // Give someone coming through the middle a little extra room. Wait
    // for them to pass rather than trying to spring back to a fixed spot.
    const ahead=(a.d-p.d)*Math.sign(forward)
    if(passing && ahead>0 && ahead<2.25 && Math.abs(a.x-p.x)<1.16 &&
      Math.abs(m.x)<1.6 && clock>m.yieldUntil){
      m.toX=Math.sign(m.x)*Math.max(Math.abs(m.x)+.32,Math.abs(p.x)+.6)
      m.toD=a.d
      m.start=clock
      m.yieldUntil=clock+1.6
      m.next=m.yieldUntil+m.rand()
    }else if(clock>=m.next){
      // Replant a foot or take a half step within the same little group.
      m.toX=Math.sign(m.x)*Math.max(.88,Math.abs(m.x)+.56*(m.rand()-.5))
      m.toD=m.d+.94*(m.rand()-.5)
      m.start=m.next
      m.next+=2.4+4.2*m.rand()
      if(Math.hypot(m.toX-a.x,m.toD-a.d)<.16) m.start=m.next
    }
    const elapsed=clock-m.start
    if(elapsed<=0 || elapsed>1.55) continue
    const dx=m.toX-a.x,dd=m.toD-a.d
    const gap=Math.hypot(dx,dd)
    if(gap<.015) continue
    if(distance(a,p)<1.03 && dx*(p.x-a.x)+dd*(p.d-a.d)>0) continue
    const pace=Math.min(m.pace,elapsed*4,Math.sqrt(4*gap))
    const step=Math.min(1,dt*pace/gap)
    field.move(a,dx*step,dd*step)
  }
}
export class Chapter extends Battle {
  constructor(field,index,emit,checkpoint,invited=[],destination){
    super(field,index,emit)
    const known=checkpoint?.invited??invited
    const route=checkpoint?.destination??destination
    if(Object.hasOwn(courier,route)) this.destination=route
    const kept=[...Array.isArray(known)?known:[],...Array.isArray(checkpoint?.deeds)?checkpoint.deeds:[]]
    this.invited=new Set(merchants.map(m=>m.id).filter(id=>kept.includes(id)))
    // What Jun-seo did for people along the way. Later chapters read it.
    this.deeds=new Set(kept.filter(id=>typeof id==='string' && !this.invited.has(id)))
    this.chapter=chapters[index]
    if(index===5 && checkpoint?.leeAt){
      const {x,d}=checkpoint.leeAt
      if(Number.isFinite(x) && Number.isFinite(d) && field.open(x,d)) this.leeAt=point(x,d)
    }
    this.stage=Math.max(0,stageOf(checkpoint,index))
    const [x,d,yaw,pitch]=checkpoint?.pose||this.chapter.start
    Object.assign(this.p,{x,d,yaw,pitch,cooldown:0})
    // Earlier checkpoints could place Jun-seo inside a cookfire.
    if(checkpoint && !field.open(x,d)) Object.assign(this.p,field.nearest(x,d))
    this.queue=[]
    this.lineTime=0
    this.voiceWait=0
    this.wait=0
    this.hold=0
    this.suspicion=0
    this.pursuit=0
    this.tags={}
    this.crowd=[]
    this.families=[]
    this.earlyCrossings=0
    this.helpTime=0
    this.valley=checkpoint?.valley
    // Parts of the current step that are finished, and the time of day.
    this.marks=new Set(Array.isArray(checkpoint?.marks)?checkpoint.marks:[])
    this.hour=null
    this.cut=null
  }
  // Everything to hand to the next chapter.
  get remembered(){return [...this.invited,...this.deeds]}
  at(event){return this.objective?.event===event}
  past(event){return this.stage>this.chapter.steps.findIndex(step=>step.event===event)}
  say(lines=[]){
    if(!this.queue.length) this.lineTime=0
    this.queue.push(...lines)
  }
  dialogue(dt){
    if(!this.queue.length) return
    if(this.loadingVoice && this.voiceWait<1.5) this.voiceWait+=dt
    else this.lineTime+=dt
    const [,original,line]=this.queue[0].split('|')
    const length=recordings[original]?.[1]||0
    const pause=original.endsWith('…')?.48:original.endsWith('?')?.06:.12
    // Hold an unrecorded line for as long as it would take to say.
    const duration=Math.max(length?length+pause:Math.max(1.9,.5+original.length*.15),.36+line.length*.038)
    const playing=this.playingLine===this.queue[0]
    if(this.lineTime>duration && (!playing || this.lineTime>duration+5)) this.skip()
  }
}
export class Mission extends Chapter {
  constructor(field,index,emit,checkpoint,invited,destination){
    super(field,index,emit,checkpoint,invited,destination)
    this.savedFighter=!!checkpoint?.savedFighter
    this.warned=!!checkpoint?.warned
    this.orders=!!checkpoint?.orders
    if(index===2) this.brokenLamps=new Set(Array.isArray(checkpoint?.brokenLamps)?checkpoint.brokenLamps:[])
    this.populate()
    if(index===1){
      this.bearers=signalRows.map(i=>this.crowd[i])
      for(const i of signalRows){
        if(Array.isArray(checkpoint?.guided) && checkpoint.guided.includes(i)) this.shelterMarcher(i,true)
      }
    }
    if(index<4) cast(this)
    if(index<2) this.company=new Company(this,checkpoint?.helped)
    this.routines=storyRoutines(this)
    this.locals=neighborhood(this,.2)
    for(const step of this.chapter.steps.slice(0,this.stage)) this.event(step.event,true)
    this.restored=!!checkpoint
    // A saved supper starts beside the cookfire. The companions would
    // otherwise have to cross the entire camp before joining the dialogue.
    if(this.objective.event==='rest'){
      for(const companion of [this.tags.lee,this.tags.mentor]){
        Object.assign(companion,this.supperSeat(companion))
      }
    }else if(checkpoint && this.index>=4 && this.stage) this.rejoinSquad()
    if(this.objective.event==='fence' && checkpoint?.race){
      const {x,d,elapsed}=checkpoint.race
      if([x,d,elapsed].every(Number.isFinite)) this.startRace(x,d,elapsed)
    }
    if(!this.stage){
      this.say(this.chapter.intro)
      this.walkAndTalk=true
    }
    this.activate()
    this.restored=false
    spaceActors(this)
  }
  get objective(){
    const step=this.chapter.steps[this.stage]
    return step?.event==='goodbye' && this.farewell ? this.farewell : this.refuge||step
  }
  actorFor(speaker){
    const t=this.tags
    return {
      ...this.speakers,
      'Sun-hee':t.mother,'Eun-ji':t.sister,'Dae-hyun':t.father,'Min-jae':t.friend||t.cell3,
      'Seong-ho':t.mentor,'Dong-wook':t.lee,Shopkeeper:t.shop,Commander:t.officer,
      Officer:t.guard4,Mother:t.bereaved,Child:t.child,Guard:t.guard,Printer:t.printer||t.cell1,
      Fighter:this.queue[0]===this.chapter.steps[4]?.lines?.[0]?t.casualty:t.lookout,
      Schoolmaster:t.cell2,Prisoner:t.cell0,Woman:t.daughter,Survivor:this.stage>=7?t.rescued:t.survivor,Scout:t.scout
    }[speaker]
  }
  get busy(){ return this.wait>0||this.queue.length>0 }
  get marching(){ return this.index===1 && this.panic===undefined && (this.at('crackdown')||this.complete&&this.at('chant')) }
  // One step can hold several small tasks. This is the one in hand.
  get spot(){
    if(!this.objective?.spots || this.complete || this.p.jump || this.p.slide) return
    return open(this).filter(spot=>within(this,spot)).sort((a,b)=>distance(this.p,a)-distance(this.p,b))[0]
  }
  // Where the marker points while a step still has work in several places.
  get guide(){
    if(!this.objective?.spots || this.complete) return
    return open(this).map(spot=>({...spot,x:(this.tags[spot.who]??spot).x,d:(this.tags[spot.who]??spot).d}))
      .sort((a,b)=>distance(this.p,a)-distance(this.p,b))[0]
  }
  // Somebody who could use a hand and isn't part of the errand.
  get aside(){
    if(this.index>3 || !this.canInteract || this.near || this.recipient || this.pursuit) return
    return asides(this).find(spot=>within(this,spot))
  }
  // How far the hands are through a task made of several holds.
  get worked(){
    const {spots,need}=this.objective||{}
    return spots?(this.marks.size+(this.hold?this.hold/this.holdDuration:0))/(need??spots.length):0
  }
  take(spot){
    const step=this.objective
    this.marks.add(spot.id)
    this.hold=0
    if(spot.deed) this.deeds.add(spot.deed)
    this.queue.splice(1)
    this.say(spot.lines)
    this.walkAndTalk=true
    if(spot.sound) this.emit(spot.sound,this.tags[spot.who]??point(this.p.x,this.p.d))
    playScene(this,step.event,'spot',spot)
    if(this.marks.size>=(step.need??step.spots.length)) this.finish()
    else this.emit('save',this.saved)
  }
  help(aside){
    this.deeds.add(aside.id)
    this.hold=0
    this.queue.splice(1)
    this.say(aside.lines)
    this.walkAndTalk=true
    if(aside.sound) this.emit(aside.sound,this.tags[aside.who]??point(aside.x,aside.d))
    playScene(this,aside.id,'spot',aside)
    this.emit('save',this.saved)
  }
  get holdDuration(){
    const spot=this.spot||this.aside
    if(spot) return spot.hold||0
    if(this.objective?.spots) return 0
    if(this.objective?.hold) return this.objective.hold
    if(this.objective?.event==='answer') return 1.55
    if(this.objective?.event==='aid') return .95
    return 0
  }
  get knockMotion(){
    if(this.bonus?.bell && this.helpTime) return Math.sin(this.helpTime*2*Math.PI)**4
    if(this.objective?.event!=='answer'||this.complete) return 0
    const time=this.hold||this.knockTime
    const gap=Math.min(...knocks.map(beat=>Math.abs(time-beat)))
    return Math.max(0,1-gap/.135)**2
  }
  get escortBehind(){
    if(this.refuge) return distance(this.p,this.tags.elder)>4.5
    return this.index===1 && this.objective?.event==='arrest' &&
      (distance(this.p,this.tags.daughter)>4.5 || !canSee(this,this.p,this.tags.daughter))
  }
  get canInteract(){
    return !this.vault && !this.complete && this.cut==null && (!this.busy||this.walkAndTalk)
  }
  get atBreakfast(){
    return this.index===0 && this.at('meal') && this.complete
  }
  get canShare(){
    return this.atBreakfast && this.bite && this.queue.length===2 && this.shareAt==null
  }
  shareBowl(){
    this.shareAt=this.clock
    this.emit('ceramic',point(-1.3,1.5))
  }
  get canPush(){
    // Leave time for families to cross, and keep the last chance to reach
    // an optional objective until its normal deadline.
    return this.pending>0 && this.p.hp>0 && !this.vault && !this.helpTime && !this.rearPatrol &&
      this.objective.event!=='sacrifice' && (!this.bonus || this.pending>1) &&
      this.alive.length<=2
  }
  push(){
    if(!this.canPush) return
    // New arrivals move under covering fire before lining up their first shot.
    const supported=this.coverFire(5)
    this.spawn(supported?3:0)
    this.focus=1
    this.pushUntil=this.clock+1.6
    this.emit('ready')
  }
  get travelRestriction(){
    if(this.panic!==undefined) return 'Follow the escape route on foot.'
    if(this.fighting) return 'Travel resumes after the battle.'
    if(this.refuge) return 'Lead the survivor to shelter on foot.'
    if(this.carrying) return 'Deliver the papers on foot.'
    if(this.race) return 'Finish the race with Eun-ji first.'
    if(this.pursuit>0 || this.suspicion>0) return 'Close the map and wait for the police alert to clear.'
    if(this.vault!=null) return 'Finish the vault before travelling.'
    if(this.queue.length) return 'Close the map to finish the conversation.'
    if(this.wait>0 || this.locked) return 'Close the map to finish this scene.'
    return ''
  }
  get travelBlocked(){ return !!this.travelRestriction }
  get near(){
    const target=this.objective
    if(target?.spots) return !!this.spot
    if(target?.who) return within(this,target)
    if(!target||target.waves||this.escortBehind||distance(this.p,target)>=2.75) return false
    const {p,tags:t}=this
    const facing=spot=>Math.cos(bearing(p,spot)-p.yaw)>=0
    const talkingTo=person=>distance(p,person)<2.55 && facing(person) && canSee(this,p,person)
    if(this.index===0){
      if(target.event==='meal') return !p.jump && !p.slide && distance(p,target)<1.85 &&
        facing(target) && this.field.visible(p,target,p.y,.5) && canSee(this,p,t.mother)
      if(target.event==='walk') return t.sister.d>3.55 && talkingTo(t.sister)
      if(target.event==='patrol') return withinReach(this,t.shop)
      if(target.event==='papers') return withinReach(this,t.friend)
      if(target.approach || target.event==='gate') return distance(p,t.sister)<5.5 && canSee(this,p,t.sister)
    }
    if(this.index===1){
      if(target.event==='chant') return talkingTo(t.friend)
      if(target.event==='escort') return talkingTo(t.daughter)
      if(target.event==='arrest') return distance(p,t.friend)<4.5 && canSee(this,p,t.friend)
    }
    if(target.cell){
      const prisoner=t[target.cell]
      if(target.event==='answer'){
        const bars=point(-2.54,target.d)
        return !p.jump && !p.slide && distance(p,bars)<1.15 && facing(bars) && canSee(this,p,prisoner)
      }
      return talkingTo(prisoner)
    }
    if(target.event==='scouted' && distance(p,t.scout)>5) return false
    if(target.event==='statement' && distance(p,t.mentor)>5.5) return false
    if(target.event==='defend' && distance(p,t.survivor)>4) return false
    if(target.event==='arm') return !t.guard.hp && !p.jump && !p.slide &&
      (facing(target) || distance(p,target)<.35) && distance(p,target)<1.42 &&
      this.field.visible(p,target,p.y,.04)
    if(target.event==='door') return !p.jump && !p.slide && facing(target) && distance(p,target)<1.25 &&
      this.field.visible(p,target,p.y,1.2)
    if(target.event==='goodbye') return this.field.visible(this.p,this.tags.lee,this.p.y,.45)
    if(target.event==='rescue') return canSee(this,this.p,this.tags.elder)
    if(target.event==='aid') return this.canAid(this.tags.printer)
    if(target.event==='report') return canSee(this,this.p,this.tags.shop)
    if(this.index===3 && ['pouch','meal','bury'].includes(target.event)){
      return this.field.visible(this.p,target,this.p.y,.7)
    }
    return true
  }
  get saved(){
    const position=this.vault?.to||this.p
    const pose=this.cut!=null?this.objective.start.slice():[position.x,position.d,this.p.yaw,this.p.pitch]
    const save={index:this.index,stage:this.stage,pose,invited:[...this.invited]}
    if(this.index<4) Object.assign(save,{v:2,step:this.objective.event})
    if(this.deeds.size) save.deeds=[...this.deeds]
    if(this.marks.size) save.marks=[...this.marks]
    if(this.destination) save.destination=this.destination
    if(this.valley) save.valley=this.valley
    if(this.savedFighter) save.savedFighter=true
    if(this.leeAt) save.leeAt=this.leeAt
    if(this.warned) save.warned=true
    if(this.orders) save.orders=true
    if(this.brokenLamps?.size) save.brokenLamps=[...this.brokenLamps]
    if(this.bearers) save.guided=signalRows.filter(i=>this.crowd[i].shelter)
    if(this.company?.helped.size) save.helped=[...this.company.helped]
    if(this.race){
      const {x,d}=this.tags.sister
      save.race={x,d,elapsed:this.clock-this.raceStart}
    }
    return save
  }
  get papersVisible(){
    // Giving a copy lifts it out of the fold of Jun-seo's coat.
    return this.carrying && !!this.handoff && this.clock-this.handoff.at<.56
  }
  get recipient(){
    if(!this.carrying || !this.canInteract || this.near || this.handoff) return
    return merchants.find(({id})=>{
      const person=this.tags[id]
      return !this.invited.has(id) && withinReach(this,person)
    })
  }
  get lookout(){
    if(!this.carrying || !this.canInteract || this.handoff || this.pursuit || this.p.jump || this.p.slide) return
    const guard=this.tags.post
    return merchants.find(({id})=>{
      const seller=this.tags[id]
      return seller.copy && !seller.signaled && distance(seller,guard)<19 &&
        distance(seller,this.p)<12 && Math.cos(bearing(this.p,seller)-this.p.yaw)>.74 &&
        canSee(this,seller,this.p)
    })
  }
  distractPost(){
    const merchant=this.lookout
    if(!merchant) return
    const seller=this.tags[merchant.id]
    seller.signaled=true
    seller.wave=1
    this.emit('wood',seller)
    const guard=this.tags.post
    guard.diversion={x:seller.x,d:seller.d,until:this.clock+6}
    guard.post??=point(guard.x,guard.d)
    guard.waypoint=null
    guard.returning=false
  }
  travel(key){
    const region=this.field.districts?.get(key)
    if(!region||this.travelBlocked) return
    this.company?.leave()
    const destination=key?region:this.objective
    const home=!key && destination.d<4 && [0,3].includes(this.index)
    const shops=region.kind==='market'||region.name==='Potters’ Row'
    const office=region.kind==='office'
    let pos=this.field.nearest(destination.x,destination.d-(office?14:4))
    if(home) pos=point(0,-1.66)
    if(shops) pos=this.field.nearest(region.x+7.4,region.d-.5)
    let focus=destination
    if(region.kind==='market') focus=point(region.x+9.5,region.d+5.1)
    if(region.name==='Potters’ Row') focus=point(region.x+8,region.d+6.8)
    Object.assign(this.p,pos,{yaw:bearing(pos,focus),pitch:home?-.2:office?.16:0,y:1.55,vy:0,jump:0,speed:0,slide:0})
    for(const a of this.people){
      if(a.hp && (a.side===1 || (this.follow && a===this.tags.sister))){
        const offset=a===this.tags.mentor?-1.6:1.6
        Object.assign(a,this.field.nearest(pos.x+offset,pos.d-1),{waypoint:null,dest:null})
      }
    }
  }
  // Continuing a late checkpoint used to leave the squad at the chapter
  // entrance, sometimes too far away to provide covering fire.
  rejoinSquad(){
    const {p,field,people}=this
    const forward=this.objective.d<p.d?-1:1
    const offsets=[[1.65,1],[-1.65,1],[0,2.3],[2.7,0],[-2.7,0],[1.2,-.6],[-1.2,-.6],[0,-1.3]]
    for(const a of people){
      if(a.side!==1 || !a.hp || a.down || a.hidden) continue
      if(distance(a,p)<4 && field.visible(p,a,.22,.22,.34)) continue
      const side=a===this.tags.mentor?-1:1
      const clear=pos=>field.open(pos.x,pos.d,.4) && field.visible(p,pos,.22,.22,.34) &&
        !people.some(b=>b!==a && b.hp && !b.hidden && distance(pos,b)<.95)
      const spot=offsets.map(([x,d])=>point(p.x+x*side,p.d-d*forward)).find(clear)
      const landing=spot||field.nearest(p.x+side*1.6,p.d-forward)
      Object.assign(a,landing,{yaw:forward>0?0:Math.PI,waypoint:null,dest:null})
    }
  }
  populate(){
    const rand=random(8734)
    const add=(id,role,x,d,side=0)=>{
      const a=this.add(role,x,d,side)
      if(id){
        this.tags[id]=a
        a.story=true
      }
      return a
    }
    if(this.index<2){
      for(const {id,role,seed,x,d} of merchants){
        const joined=this.invited.has(id)
        if(this.index===1 && !joined) continue
        const person=this.index===0?add(id,role,x,d):add(id,role,Math.sign(x)*1.42,6.8)
        Object.assign(person,{seed,activity:'merchant',flag:this.index===1,copy:this.index===0&&joined})
      }
    }
    if(this.index===0){
      add('mother','mother',-1.75,1.99)
      add('sister','sister',.52,1.32)
      add('father','father',-2.61,16)
      add('friend','friend',-2.02,42)
      add('shop','woman',2.02,36).seed=191
      add('guard','enemy',1.6,53)
      add('post','enemy',-2.2,58)
      this.tags.mother.activity='serve'
      this.tags.father.activity='tend'
      this.tags.shop.activity='serve'
      for(let j=0;j<3;j++) add('kid'+j,'child',j-1,28+j).activity='play'
    }
    if(this.index===1){
      const friend=add('friend','friend',-.86,12)
      // Start within sleeve reach, then lead Jun-seo into the procession.
      if(!this.stage && distance(this.p,this.chapter.steps[0])>6){
        friend.dest=friend.routineCenter=point(friend.x,friend.d)
        Object.assign(friend,{x:-.86,d:3.1,speed:2.75})
      }
      add('printer','man',-1.3,29)
      add('daughter','woman',2.02,38).activity='daughter'
      let pair
      for(const [role,x,d,flag=false] of procession){
        if(this.crowd.length%2===0) pair={start:rand()*3,call:-rand()*3,next:rand()*3}
        const a=add('',role,x,d-.36-rand()*.55)
        const yaw=(rand()-.5)*.78-Math.sign(x)*.13
        const start=pair.start+rand()*.56
        const low=flag?.31+rand()*.19:0
        const high=.72+rand()*.28
        const delay=rand()*.48,hold=.95+rand()*1.4
        const wave=-pair.call>=delay && -pair.call<delay+hold?high:low
        const march={
          x,d,yaw,pair,low,high,delay,hold,start,toX:x,toD:d,walk:0,
          next:start+2.1+rand()*3,yieldUntil:0,pace:.68+rand()*.38,rand:random(rand()*2**32)
        }
        Object.assign(a,{watch:false,wave,flag,yaw,march})
        this.crowd.push(a)
      }
      for(let i=0;i<5;i++) add('guard'+i,'enemy',i*1.06-2.12,45)
    }
    if(this.index===2){
      for(let i=0;i<7;i++){
        const a=add('cell'+i,i===3?'friend':'prisoner',i%2?-3.12:3.12,5*i)
        a.yaw=i%2?Math.PI/2:-Math.PI/2
        if(i===1||i===4) a.wound=1
      }
      add('guard','enemy',guardFall.x,guardFall.d).hidden=true
    }
    if(this.index===3){
      Object.assign(add('shop','woman',2.02,36),{yaw:0,seed:191,activity:'search'})
      for(const [x,d] of [[-1.1,42],[3,32],[-2,10],[-3,49]]) fall(add('','man',x,d),true)
    }
    if(this.index>=4){
      const side=this.index===4?0:1
      add('mentor','mentor',-.88,3.6,side).story=true
      if(this.index<6) add('lee','lee',1.16,3.3,side).story=true
      if(this.index===5) this.tags.lee.escortSide=1
      if(this.index===4) add('scout','ally',1,9).hidden=true
      if(this.index===5){
        fall(add('casualty','ally',-1,44),true)
        // The lookout calls across the valley on both passes. The wounded
        // man's plea comes from the aid station farther up the road.
        Object.assign(add('lookout','ally',-4.1,27.7),{yaw:0,watch:true})
      }
      if(this.index===6){
        this.kind=''
        add('survivor','woman',-1.7,1.6)
        Object.assign(add('rescued','woman',4.9,50),{hidden:true,wound:1})
        // Rifles on the road keep Seong-ho and the unarmed Jun-seo back.
        this.escort=[[-1.9,11],[-.4,10.4],[2.3,9.5]].map(([x,d])=>
          Object.assign(add('','enemy',x,d),{yaw:Math.PI,watch:false,post:true}))
        Object.assign(add('bereaved','woman',.66,8.3),{watch:false,yaw:-1.54})
        Object.assign(add('toddler','child',-.04,8.1),{small:true,partner:this.tags.bereaved,yaw:Math.PI/2})
        this.tags.bereaved.partner=this.tags.toddler
        Object.assign(add('officer','general',-1.62,8.5),{yaw:1.81,watch:false,activity:'commander'})
        this.tags.officer.partner=this.tags.toddler
        Object.assign(add('elder','man',1.6,44.1),{wound:1,activity:'injured'})
        // Stay behind the west house until the road is clear.
        Object.assign(add('child','child',-9,72.12),{seated:true,yaw:-Math.PI/2})
        Object.assign(add('woman','woman',-10.1,72.12),{seated:true,yaw:Math.PI/2})
        for(let j=0;j<4;j++) fall(add('','man',j%2?3:-2,13+j*12),true)
      }
    }
  }
  trace(key){
    if(this.lesson?.trace(key)) this.emit('chalk')
  }
  get choosing(){
    // Wait until Seong-ho has mentioned the courier.
    return this.complete && this.objective?.event==='rest' && !this.destination && this.queue.length<=2
  }
  sendCourier(destination){
    if(!this.choosing || !Object.hasOwn(courier,destination)) return
    this.destination=destination
    // An early decision lets the current speaker finish before the request.
    this.queue.splice(1)
    this.say(courier[destination].request)
    this.emit('save',this.saved)
  }
  get showingSlate(){
    if(this.index!==3 || !['report','homeward'].includes(this.objective.event) || distance(this.p,this.tags.shop)>4) return false
    const lines=stepOf(3,'report').lines
    return this.queue[0]===lines.at(-2) || this.queue[0]===lines.at(-1)
  }
  get readingPacket(){
    return this.complete && this.objective.event==='statement'
  }
  skipExchange(){
    // Advance through each cue in order, including the arrest and final lesson.
    while(this.queue.length) this.skip()
    if(!this.complete) return
    if(this.objective.event==='pouch'){
      this.kind='pouch'
      this.foundPouch=true
    }
    if(this.objective.event!=='aftermath') this.wait=0
  }
  skip(){
    if(!this.queue.length) return
    this.queue.shift()
    this.lineTime=0
    this.voiceWait=0
    // The scout can reach the fire before the player finishes listening.
    if(this.index===4 && this.queue[0]===this.chapter.steps[0].lines[2] &&
      distance(this.tags.scout,this.chapter.steps[1])<5) this.queue.shift()
    if(this.index===3 && this.queue[0]===stepOf(3,'report').lines[4]) this.emit('sobs',this.tags.shop)
    if(this.index===2 && this.queue[0]===stepOf(2,'answer').lines.at(-3)) this.emit('breath')
    if(!this.complete) return
    const event=this.objective.event
    const remaining=this.queue.length
    if(this.atBreakfast && remaining===1){
      if(this.shareAt==null) this.shareBowl()
      this.wait=Math.max(this.wait,.86)
    }
    if(event==='remember' && !remaining) this.lesson=new Lesson(true)
    if(this.chalkPending && this.queue[0]===this.objective.lines[1]){
      this.chalkPending=false
      if(!this.pursuit) this.lesson=new Lesson()
    }
    if(event==='goodbye'){
      if(remaining===4) this.coveredAt=this.clock
      if(remaining===1) fall(this.tags.lee,true)
    }
    if(event==='statement' && remaining===3){
      this.stow()
      this.statementAt=this.clock
      this.emit('paper')
    }
    if(event==='statement' && remaining===2){
      this.unfoldAt=this.clock
      this.emit('paper')
    }
    if(event==='road'&&remaining===4){
      this.roadAftermath(false)
    }
    if(event==='road'&&remaining===3) this.emit('sobs',this.tags.bereaved)
    if(event==='crackdown'&&remaining===1) this.event('panic',false)
    if(event==='arrest' && this.queue[0]===this.objective.lines[1]) this.event('arrest',false)
  }
  roadAftermath(restore){
    const {toddler,officer,bereaved}=this.tags
    this.roadTime=restore?10:0
    Object.assign(bereaved,{watch:false,yaw:-1.83,partner:toddler,seated:restore})
    if(restore){
      fall(toddler,true)
      officer.hidden=true
      for(const soldier of this.escort) soldier.hidden=true
      return
    }
    this.wait=2.35
    officer.fire=1
    this.emit('enemy',officer)
    this.damage(toddler,100,{x:toddler.x,d:toddler.d,y:.58})
  }
  activate(){
    this.complete=false
    this.bonus=null
    this.hold=0
    if(this.objective.event==='remember' && this.duskAt!=null){
      // The cut at the collapsed house separates the battle from the lesson.
      for(const a of this.people){
        if(a.side===-1 && !a.hp && a.d>61) a.hidden=true
      }
      this.emit('nightfall')
    }
    if(this.index<4) this.beginScene()
    if(this.objective.event==='answer') this.knockTime=0
    if(this.objective.event==='defend') this.event('return',false)
    if(this.carrying){
      this.gateStart=this.saved.pose
      // A checkpoint already carrying merchant credit can finish the story,
      // but a timed run needs both deliveries in one uninterrupted trip.
      if(!this.invited.size) this.deliveryStart=this.clock
    }
    this.emit('save',this.saved)
    if(this.objective.waves){
      this.emit('combat',true)
      if(this.index===6 && this.valley?.savedFighter && !this.tags.ridgeScout){
        const spot=this.field.nearest(this.p.x-2,this.p.d-3)
        this.tags.ridgeScout=Object.assign(this.add('ally',spot.x,spot.d,1),{
          bandaged:true,escortSide:1,yaw:this.p.yaw
        })
      }
      this.begin(this.objective)
      if(this.index===4 && this.stage===2) this.roadHold=0
      if(this.objective.event==='blast') this.bonus={x:-2,d:38,aid:false}
      if(this.objective.event==='relief') this.bonus={x:-1,d:44,aid:true}
      if(this.objective.event==='intercept'){
        this.runner=this.alive[0]
        Object.assign(this.runner,point(-7,32),{yaw:Math.PI/2})
        this.runnerLeg=0
      }
      if(this.objective.event==='warning'){
        this.bonus={...alarmBell,bell:true}
        if(this.orders && this.coverFire(7)){
          for(const enemy of this.alive) enemy.cooldown+=3
        }
      }
    }
  }
  spawn(firstShotDelay,positions){
    if(this.index===2){
      // Once Jun-seo has passed the high crates, the next pair follows
      // from the cells instead of appearing beside him at the packet.
      const rear=this.p.d>27
      const guards=this.alive
      const approach=Array.from({length:this.wave[0]},(_,i)=>{
        const lane=(i%2?1:-1)*(.65+Math.random()*.64)
        // Pressing G may bring the relief pair in while both lanes are occupied.
        const depths=rear?[17,15,13]:[33,35,31]
        return depths.map(d=>point(lane,d)).find(rank=>guards.every(a=>distance(a,rank)>=.95))
      })
      if(rear) this.pursuersAt=this.clock
      return super.spawn(rear?1:firstShotDelay,approach)
    }
    if(this.index===4 && this.stage===2 && this.round===1){
      // The second patrol tries to cut Jun-seo off from the farmhouse.
      const flank=this.p.x<0?1:-1
      const approach=Array.from({length:this.wave[0]},(_,i)=>{
        const x=flank*(16+2*Math.floor(i/3))
        return this.field.nearest(x,29+i%3*2)
      })
      return super.spawn(firstShotDelay,approach)
    }
    if(this.objective.event==='loss' && (this.round===1 || this.rearCalled)){
      const start=this.people.length
      super.spawn(firstShotDelay,positions,patrolSize)
      if(this.round===2){
        this.rearPatrol=this.people.slice(start,start+patrolSize)
        const warned=this.tags.casualty.hp>0
        this.signalWindow=warned?9:7
        this.signalAt=this.clock+this.signalWindow
        if(warned) this.coverFire(5)
      }else{
        this.raceResult='Patrol closing from both sides'
        this.resultUntil=this.clock+3
      }
      return
    }
    if(!this.objective.columns) return super.spawn(firstShotDelay,positions)
    // The two patrols enter on opposite sides of the road beyond the
    // courtyards. Alternate the larger group and stagger the rear ranks.
    let lead=this.round%2===0?1:-1
    if(this.round>=2 && Math.abs(this.p.x)>2) lead=-Math.sign(this.p.x)
    const count=this.wave[0]
    // If the player has run beyond the entry road, let the patrol cut
    // back toward the village instead of chasing them to the map edge.
    const passed=this.p.d>=this.line+12
    const direction=passed?-1:1
    const entry=passed?this.line:Math.max(this.line,this.p.d+12)
    const ranks=[]
    const occupied=this.people.filter(a=>a.hp && !a.hidden)
    for(let i=0;i<count;i++){
      const side=i<Math.ceil(count*.6)?lead:-lead
      const x=side*(1.1+i%4*1.22)
      const rank=point(x,entry+Math.floor(i/2)*1.5*direction)
      // Stay in the same lane when a crate or survivor blocks the rank.
      for(let step=0;step<12;step++){
        if(this.field.open(x,rank.d,.4) && !occupied.some(a=>distance(a,rank)<.9)) break
        rank.d+=direction
      }
      const pos=this.field.nearest(x,rank.d)
      ranks.push(pos)
      occupied.push(pos)
    }
    super.spawn(firstShotDelay,ranks)
  }
  updateRearPatrol(){
    const caller=this.rearPatrol.find(a=>a.hp)
    if(caller && this.clock<this.signalAt) return
    this.rearPatrol=null
    this.rearCalled=!!caller
    if(caller){
      this.emit('signal',caller)
      this.raceResult='Signal sent · Watch both approaches'
    }else{
      this.wave[0]-=patrolSize
      this.raceResult='Signal stopped · Rear approach clear'
      this.emit('ready')
    }
    this.resultUntil=this.clock+3
  }
  ai(a,dt){
    if(a!==this.runner) return super.ai(a,dt)
    if(a.stun>0) return
    const goal=runnerRoute[this.runnerLeg]
    routePastPlayer(this,a,goal)
    this.walk(a,goal,3.65,dt)
    if(reachedPoint(this,a,goal,.45)) this.runnerLeg++
  }
  updateRunner(){
    const runner=this.runner
    if(!runner.hp){
      if(this.vault || distance(this.p,runner)>2.1 || !this.field.visible(this.p,runner,this.p.y,.35)) return
      this.orders=true
      this.raceResult='Orders recovered · Your squad will cover the bell'
      this.emit('ready')
    }else{
      if(this.runnerLeg<runnerRoute.length) return
      if(this.pending){
        // The runner reaches the farmhouse. The two patrols converge
        // immediately, even if the original guard is still fighting.
        const flanks=[]
        for(const side of [-1,1]){
          for(let i=0;i<4;i++){
            const pos=this.field.nearest(side*(10+i%2*1.6),25+2*i)
            flanks.push(distance(pos,this.p)>6?pos:this.field.nearest(pos.x,40+i))
          }
        }
        this.spawn(1.5,flanks)
        this.raceResult='Runner got through · Soldiers on both flanks'
      }else this.raceResult='The runner delivered his orders'
      runner.waypoint=null
      runner.cooldown=1
    }
    this.resultUntil=this.clock+3
    this.runner=null
  }
  get corridorShade(){
    if(!this.brokenLamps?.size) return 0
    // Fade out at the edge of the next pool of light. Two adjacent
    // broken lamps leave the entire stretch between them in shadow.
    let lit=Infinity,broken=Infinity
    for(const lamp of corridorLamps){
      const range=distance(this.p,lamp)
      if(this.brokenLamps.has(lamp.d)) broken=Math.min(broken,range)
      else lit=Math.min(lit,range)
    }
    return clamp(Math.min(lit-3,5-broken),0,1)
  }
  get inShadow(){return this.corridorShade>.3}
  get shadowRecovery(){
    const age=this.p.shotAt==null?1:this.clock-this.p.shotAt
    return clamp((age-.09)/.28,0,1)
  }
  playerHitChance(range){
    const chance=super.playerHitChance(range)
    // Close guards and guards who just saw a muzzle flash can still aim.
    if(range<=3 || !this.brokenLamps?.size) return chance
    const shadow=this.shadowRecovery*clamp((range-3)/4,0,1)
    return chance*(1-.68*shadow*this.corridorShade)
  }
  sceneryHit(end,impact,shooter=this.p){
    if(impact.lamp && !this.brokenLamps.has(impact.lamp)){
      this.brokenLamps.add(impact.lamp)
      impact.surface='glass'
      for(const guard of this.alive){
        const gap=Math.hypot(guard.x,guard.d-impact.lamp)
        if(gap>3.8) continue
        guard.cooldown=Math.max(guard.cooldown,1.9-.23*gap)
        if(guard.mind){
          guard.mind.pressure=1
          guard.mind.stepAt=this.clock
        }
      }
    }
    super.sceneryHit(end,impact,shooter)
    // Only a friendly shot is a signal. A stray enemy round still sounds.
    if(shooter.side<0 || !this.bonus?.bell || !this.pending || impact.surface!=='metal' ||
      end.y<1.6 || end.y>2.22 || distance(end,alarmBell)>.36) return
    const second=this.clock-this.bellShotAt<=3
    this.bellAt=this.bellShotAt=this.clock
    this.emit('bell',alarmBell)
    if(second) this.warnSettlement()
  }
  warnSettlement(){
    this.evacuateSettlement()
    this.raceResult='The villagers heard the bell · No more waves here'
    this.completeBonus()
  }
  // Some steps open somewhere else, or hours later. The screen is black
  // while people change places.
  beginScene(){
    if(this.objective.start && !this.restored) this.cut=this.duskAt=this.clock
    else this.setScene(this.restored)
  }
  setScene(restore){
    const step=this.objective,{steps}=this.chapter
    this.hour=steps.slice(0,this.stage+1).findLast(({hour})=>hour!==undefined)?.hour||null
    if(step.start && !restore){
      const [x,d,yaw,pitch=0]=step.start
      this.company?.leave()
      Object.assign(this.p,{x,d,yaw,pitch,speed:0,slide:0,jump:0,vy:0,sprint:0,crouch:0})
    }
    playScene(this,step.event,'enter',restore)
    if(restore) return
    this.say(step.open)
    if(this.queue.length) this.walkAndTalk=true
  }
  stow(){
    this.stowed=this.kind
    this.kind=''
    this.swap=this.reload=0
  }
  interact(){
    if(this.canShare){
      this.shareBowl()
      return
    }
    if(this.readingPacket){
      // The player can unfold the statement themselves, then rejoin the fight.
      if(this.unfoldAt==null){
        while(this.queue.length>2) this.skip()
      }else if(this.clock-this.unfoldAt>=.8) this.skipExchange()
      return
    }
    const merchant=this.recipient
    if(merchant && !this.vault){
      this.invited.add(merchant.id)
      this.handoff={person:this.tags[merchant.id],at:this.clock}
      this.emit('paper',this.handoff.person)
      // Keep the gate checkpoint's starting pose even when a delivery is made during a chase.
      this.emit('save',{...this.saved,pose:this.gateStart})
      return
    }
    const {aside,spot}=this
    if(aside){
      if(!aside.hold) this.help(aside)
      return
    }
    if(this.company?.press()) return
    if(!this.near||!this.canInteract||this.holdDuration) return
    if(spot) return this.take(spot)
    if(this.objective.event==='rescue'){
      this.say(this.objective.lines)
      this.walkAndTalk=true
      this.stow()
      this.offeredAt=this.clock
      this.refuge={title:'Lead him to the lanterns',x:-2.6,d:54,lines:[],approach:true,event:'shelter'}
    }else this.finish()
  }
  linesForStep(step){
    if(step.event==='arrest' && this.friendCalled) return step.lines.slice(1)
    if(step.event==='warning' && this.warned) return []
    if(step.event==='dispatch' && this.destination) return [...courier[this.destination].reply,...step.lines]
    if(step.event==='rest' && this.destination) return [...step.lines,...courier[this.destination].request]
    if(step.event==='report' && this.invited.size){
      const source=this.invited.size===2?'both':[...this.invited][0]
      return [...step.lines.slice(0,-2),merchantNews[source],...step.lines.slice(-2)]
    }
    // Fast players reach the next speaker before the previous exchange ends.
    // Use shorter, self-contained takes so speech stays near its source.
    if(this.index===0 && step.event==='walk'){
      this.queue.splice(1)
      return this.challenged?[step.lines[1]]:step.lines.slice(0,2)
    }
    if(step.event==='fence') return step.lines.slice(1)
    if(!this.queue.length) return step.lines
    const current=this.queue[0]
    // If Jun-seo runs ahead, the returning scout interrupts the camp
    // introductions before Seong-ho can say the patrol is missing.
    if(step.event==='alarm' || step.event==='scouted') this.queue.splice(1)
    if(step.cell){
      const question=stepOf(2,'knock').lines.at(-2)
      this.queue.splice(current===this.chapter.intro[0]||current===question?2:1)
      if(step.event==='knock') return step.lines.slice(-2)
    }
    if(this.index===0){
      const fields=stepOf(0,'fields'),market=stepOf(0,'patrol')
      if(step===fields){
        this.queue.splice(1)
        return step.lines
      }
      if(step===market){
        if(!fields.lines.includes(current)) this.queue.splice(1)
        else if(current===fields.lines[0]) this.queue.splice(2)
        return market.lines
      }
      if(step.event==='papers'){
        this.queue.splice(current===fields.lines[0]?2:1)
      }
    }
    return step.lines
  }
  finish(){
    const step=this.objective
    // A quick arrival can overlap the last exchange. Finish the active
    // take even during pursuit and let the next speaker follow it.
    if(this.panic===undefined && this.pursuit && step.event!=='gate') this.queue.splice(1)
    this.walkAndTalk=false
    this.hold=0
    this.complete=true
    this.interactionTime=0
    if(step.waves){
      this.runner=null
      this.coverUntil=0
      this.pushUntil=0
      this.emit('combat',false)
    }
    // The arrest happens on the officer's order, after Min-jae calls out.
    // The half-second handoff finishes before the walk to the gate.
    if(!['arrest','papers'].includes(step.event)) this.event(step.event,false)
    if(this.index<4) playScene(this,step.event,'done',false)
    const lines=this.linesForStep(step)
    this.say(this.chalkPending?lines.slice(0,-1):lines)
    if(step.event==='arrest' && this.queue[0]===step.lines[1]) this.event('arrest',false)
    this.wait=Math.max(this.wait,.5)
  }
  startRace(x,d,elapsed){
    this.race=true
    this.raceStart=this.clock-elapsed
    Object.assign(this.tags.sister,{x,d,speed:3.65,dest:fenceFinish,waypoint:null})
  }
  supperSeat(person){
    return point(person===this.tags.lee?-.8:-3.3,39.2)
  }
  event(id,restore){
    const t=this.tags
    if(restore && this.index<4) playScene(this,id,'done',true)
    const play=(name,a)=>{ if(!restore) this.emit(name,a) }
    const move=(a,x,d,speed=1.85)=>{
      const dest=point(x,d)
      if(a===t.survivor || a===t.friend || a===t.child || a===t.woman) a.routineCenter=dest
      if(restore) Object.assign(a,{x,d,dest:null})
      else Object.assign(a,{dest,speed,waypoint:null})
    }
    switch(id){
      case 'meal':
        if(t.sister){
          if(restore){
            move(t.sister,1.35,5.4)
            this.sharedRice=true
          }
          else {
            play('ceramic',point(-.9,1))
          }
        }
        else if(!restore){
          this.wait=1.8
          this.say([stepOf(0,'meal').lines[4]])
          this.emit('ceramic',point(-.9,1))
        }
        break
      case 'walk':
        this.follow=true
        if(restore){
          const spot=followSpot(this,t.sister,1.32,2.1)
          move(t.sister,spot.x,spot.d)
        }
        else this.startRace(t.sister.x,t.sister.d,0)
        break
      case 'fence':
        this.race=false
        play('wood')
        break
      case 'patrol':
        if(restore) move(t.guard,-1.2,30)
        else if(!this.suspicion && !this.pursuit) this.chalkPending=true
        else move(t.guard,-1.2,30)
        break
      case 'papers':
        this.carrying=true
        if(!restore){
          this.receivedAt=this.clock
          this.pickupSpot=point(this.p.x,this.p.d)
          play('paper',t.friend)
        }
        move(t.guard,1.2,43,2.8)
        break
      case 'gate':
        this.carrying=false
        if(!restore && this.invited.size===2 && this.deliveryStart!=null){
          this.emit('delivery',this.clock-this.deliveryStart)
        }
        break
      case 'chant':
        move(t.friend,-.55,24,2.25)
        play('crowd')
        break
      case 'crackdown':
        if(restore) this.event('panic',true)
        break
      case 'panic':
        this.panic=restore?100:0
        for(const id of this.invited){
          const person=t[id]
          person.wave=0
          this.seekShelter(person,Math.sign(person.x)*3.5,.2,restore)
        }
        for(let i=0;i<this.crowd.length;i++){
          const a=this.crowd[i]
          a.wave=0
          if(a.shelter) continue
          if(i%7===0){
            fall(a,restore)
            play('blood',a)
            play('fall',a)
            a.marked=!restore
          }else this.shelterMarcher(i,restore)
        }
        fall(t.printer,restore)
        play('blood',t.printer)
        play('fall',t.printer)
        t.printer.marked=!restore
        move(t.friend,-.52,51,4)
        // The line sweeps into the crowd, leaving the road behind it open.
        for(const [i,[x,d]] of [[-2,31],[-1,31],[-2.7,36],[-1.6,40],[2.8,44.5]].entries()) move(t['guard'+i],x,d)
        this.company.scatter(restore)
        play('enemy',t.guard0)
        play('panic',t.printer)
        if(!restore){
          const count=this.bearers.filter(a=>a.shelter).length
          if(count){
            this.raceResult=count+(count===1?' marcher turned back':' marchers turned back')
            this.resultUntil=this.clock+2.5
          }
        }
        break
      case 'aid':
        t.printer.bandaged=true
        play('breath')
        break
      case 'escort':
        this.escorting=true
        if(restore) move(t.daughter,2.02,38)
        break
      case 'arrest':
        this.escorting=false
        move(t.guard4,this.p.x+.55,this.p.d+.8,3)
        move(t.guard3,t.friend.x-.8,t.friend.d+.5,3.6)
        this.company.arrest(restore)
        play('hurt')
        break
      case 'knock': play('cry',t.cell4); break
      case 'alarm':
        play('blast',point(0,28))
        play('bell')
        t.guard.hidden=false
        if(restore) this.dropGuard(true)
        else{
          Object.assign(t.guard,{x:-.6,d:29.5,wound:1})
          move(t.guard,guardFall.x,guardFall.d,3.1)
          this.guardAt=this.clock
        }
        break
      case 'arm':
        this.kind='short'
        if(restore) Object.assign(t.cell3,{hp:0,down:1})
        play('switch')
        break
      case 'door':
        if(!restore){
          this.stow()
          this.statementAt=this.clock
          this.wait=2.1
          play('paper')
        }
        break
      case 'pouch':
        if(restore){
          this.kind='pouch'
          this.foundPouch=true
        }
        if(!restore){
          this.wait=2
          this.say([stepOf(0,'gate').lines[0]])
        }
        play('breath')
        break
      case 'bury':
        this.kind=''
        if(!restore){
          this.wait=5
          this.burialAngle=bearing(this.p,this.objective)
        }
        play('ceramic')
        break
      case 'join':
        t.lee.side=t.mentor.side=1
        t.scout.hidden=false
        if(!restore){
          Object.assign(t.scout,this.field.nearest(.8,30))
          move(t.scout,1,9,4.6)
        }
        break
      case 'scouted': t.scout.side=1; break
      case 'rest':
        if(!restore){
          this.stow()
          for(const a of [t.mentor,t.lee]){
            a.side=0
            a.dest=this.supperSeat(a)
            a.speed=3.6
            a.waypoint=null
          }
          this.wait=3.4
          play('ceramic')
        }
        break
      case 'blast': play('blast',point(-3,47)); break
      case 'warning':
        if(restore && this.warned) this.evacuateSettlement(true)
        break
      case 'relief':
        if(restore && this.savedFighter) this.revive(true)
        break
      case 'loss':
        // Keep the blast and the next interaction where he actually fought.
        // Old checkpoints used a fixed spot on the valley road.
        this.leeAt=restore?this.leeAt||point(1.44,35):point(t.lee.x,t.lee.d)
        this.farewell={...this.chapter.steps.find(step=>step.event==='goodbye'),...this.leeAt}
        Object.assign(t.lee,this.leeAt,{side:0,wound:1,down:restore?.88:0,watch:false,dest:null,target:null,duck:0})
        if(!restore) this.blastAt=this.clock
        this.kind=''
        this.swap=this.reload=0
        play('blast',t.lee)
        break
      case 'goodbye':
        if(restore){
          fall(t.lee,true)
          this.coveredAt=-2
        }
        break
      case 'road':
        if(restore){
          this.roadAftermath(true)
          move(t.survivor,-1.65,10)
        }
        else {
          Object.assign(this.p,{x:-.32,d:5.57,yaw:-.035,pitch:-.32})
        }
        break
      case 'return': move(t.survivor,-1.65,10,2.4); break
      case 'defend':
        this.kind='long'
        move(t.survivor,-3.1,4,2.6)
        break
      case 'rescue':
      case 'shelter':
        if(this.refuge) this.kind=this.stowed
        this.refuge=null
        move(t.elder,-1.75,50.25,1.55)
        this.event('depart',restore)
        if(restore) this.carryOut(true)
        break
      case 'depart':
        t.mentor.side=0
        move(t.mentor,4.56,49,3)
        break
      case 'sacrifice':
        if(restore){
          for(const route of crossings) this.evacuate(route,true)
        }
        play('blast',t.mentor)
        play('call',t.mentor)
        fall(t.mentor,restore)
        this.carryOut(restore)
        this.swap=this.reload=0
        this.kind=''
        break
      case 'aftermath':
        if(!restore){
          this.duskAt=this.clock
          this.wait=.75
        }
        // Approach from behind the fire, away from the hot stones.
        t.child.seated=t.woman.seated=false
        move(t.child,-.52,72.01,2.55)
        move(t.woman,-2.87,72.05,2.23)
        break
      case 'remember':{
        this.kind='pouch'
        this.sit=true
        const {x,d,y,yaw,pitch}=this.p
        this.seatStart={x,d,y,yaw,pitch}
        t.woman.partner=t.child
        play('memory')
        break
      }
    }
  }
  dropGuard(restore=false){
    const {guard}=this.tags
    this.guardAt=null
    Object.assign(guard,guardFall,{dest:null})
    fall(guard,restore)
    if(!restore) this.emit('fall',guard)
  }
  // Seong-ho brings one more person out before returning to the house.
  carryOut(restore=false){
    const {rescued}=this.tags
    if(!rescued.hidden && !restore) return
    const spot=point(3.5,49)
    rescued.hidden=false
    rescued.routineCenter=spot
    if(restore) Object.assign(rescued,spot,{dest:null})
    else Object.assign(rescued,{dest:spot,speed:1.4,waypoint:null})
  }
  evacuate(route,restore=false){
    const pair=[]
    for(const [i,role] of ['woman','man'].entries()){
      const shelter=point(route.shelter+i*.89,51.6+i*.68)
      const from=restore?shelter:point(route.x,route.d+1.25*i)
      const person=this.add(role,from.x,from.d,0)
      Object.assign(person,{
        seed:303+this.families.length*17+i,
        activity:'escape',watch:false,story:true,crossed:restore,seated:restore,
        yaw:restore?0:bearing(from,shelter),
        dest:restore?null:shelter,speed:3.93-i*.19
      })
      pair.push(person)
    }
    if(restore) for(const person of pair) person.yaw=bearing(person,person===pair[0]?pair[1]:pair[0])
    this.families.push(pair)
    if(!restore) this.emit('step',pair[0])
  }
  get courtyard(){
    if(this.objective?.event==='sacrifice' && this.families.length<this.round) return crossings[this.round-1]
  }
  get coveringCourtyard(){
    const route=this.courtyard
    return route && this.p.x*Math.sign(route.x)>=2 && this.p.d>=53
  }
  get firingPosition(){
    // Aim through the gap between the lanterns on the west. On the
    // east side, keep the player on the sheltered side of the crates.
    if(this.courtyard && !this.coveringCourtyard) return point(this.courtyard.x<0?-2.4:3.5,53.95)
  }
  damage(a,amount,at,shooter){
    super.damage(a,amount,at,shooter)
    if(shooter!==this.p || a.side!==-1 || !this.coveringCourtyard) return
    this.earlyCrossings++
    this.focus=1
    this.emit('ready')
    this.evacuate(this.courtyard)
    this.raceResult='Family running · Cover their crossing'
    this.resultUntil=this.clock+3
  }
  updateCrossings(){
    if(this.courtyard && this.respite) this.evacuate(this.courtyard)
    for(const pair of this.families){
      for(const person of pair){
        if(person.d<54) person.crossed=true
        if(!person.dest || !reachedPoint(this,person,person.dest,.4)) continue
        person.dest=null
        person.seated=true
        person.walk=0
        person.yaw=bearing(person,pair[0]===person?pair[1]:pair[0])
      }
    }
    if(this.pending && this.earlyCrossings===crossings.length &&
      this.families.every(pair=>pair.every(person=>person.crossed))){
      this.shortenEncounter()
      this.raceResult='All three families through early · Last wave avoided'
      this.resultUntil=this.clock+3
    }
  }
  shelterMarcher(i,restore){
    const column=i%4
    const x=(column<2?-1:1)*(1.52+column%2*1.08)
    this.seekShelter(this.crowd[i],x,.3+Math.floor(i/4)*1.02,restore)
    this.crowd[i].wave=0
  }
  seekShelter(person,x,d,restore){
    const spot=this.field.nearest(x,d)
    person.shelter=spot
    if(restore) Object.assign(person,spot)
    else Object.assign(person,{dest:spot,speed:3.1+.8*(person.seed%11)/10,waypoint:null})
  }
  updateVillage(dt){
    this.locals=neighborhood(this,dt)
    for(const routine of this.routines) routine(dt)
    for(const a of this.people){
      // Keep his torso turned toward the rail even as he speaks to Jun-seo.
      if(a===this.tags.father && a.working && this.objective.event==='fence') continue
      if(a.partner && !a.seated && !a.walk && a.hp && a.partner.hp && canSee(this,a,a.partner)){
        a.yaw=bearing(a,a.partner)
      }
      if(a.side || !a.hp || a.hidden || a.walk || a.down || a.seated || a.march || a.partner) continue
      if(a===this.tags.bereaved || a===this.tags.officer || a.role==='enemy') continue
      const companion=a===this.tags.sister && this.follow || a===this.tags.elder && this.refuge ||
        a===this.tags.daughter && this.escorting || this.sit && a===this.tags.child
      const meal=this.index===0 && !this.past('walk') && a===this.tags.mother
      if((companion || meal || a===this.speaker && !a.listeningUntil) &&
        distance(a,this.p)<4.5 && canSee(this,a,this.p) && !this.showingSlate){
        a.yaw=bearing(a,this.p)
        a.gaze=this.p
      }
    }
    if(!this.menuBackdrop) patrol(this,dt)
    spaceActors(this)
  }
  revive(restore=false){
    this.savedFighter=true
    const fighter=this.tags.casualty
    Object.assign(fighter,{hp:70,side:1,watch:false,bandaged:true,wound:0})
    if(restore){
      Object.assign(fighter,this.field.nearest(this.p.x-1.6,this.p.d-1),{down:0})
    }else{
      fighter.stun=.75
      this.risingAt=this.clock
    }
  }
  evacuateSettlement(restore=false){
    this.warned=true
    this.settlers=[]
    for(const [i,role] of ['woman','man','woman'].entries()){
      const refuge=this.field.nearest(4+i*.82,50.6+i*.66)
      const start=restore?refuge:this.field.nearest(-4.5+i*.98,64.5+i*.75)
      const villager=this.add(role,start.x,start.d)
      Object.assign(villager,{activity:'escape',speed:3.42+i*.18,dest:refuge,watch:false})
      this.settlers.push(villager)
    }
    if(restore) this.settleVillagers()
  }
  settleVillagers(){
    for(const [i,person] of this.settlers.entries()){
      if(!person.dest || !reachedPoint(this,person,person.dest,.2)) continue
      const neighbor=this.settlers[i===0?1:i-1]
      person.yaw=bearing(person,neighbor.dest || neighbor)
      person.dest=null
      person.seated=true
      person.walk=0
    }
    if(this.settlers.every(person=>person.seated)) this.settlers=null
  }
  get closeToBonus(){
    if(!this.bonus||this.vault) return false
    if(this.bonus.bell){
      const gap=distance(this.p,this.bonus)
      if(gap>=2) return false
      // Stop short of the bell itself, but reject reaches through either post.
      const angle=bearing(this.p,this.bonus)
      return this.field.ray(this.p.x,this.p.d,1.4,Math.sin(angle),Math.cos(angle),0,gap)>=gap-.4
    }
    if(this.bonus.aid) return this.canAid(this.tags.casualty)
    return distance(this.p,this.bonus)<3
  }
  advanceBonus(dt,input){
    if(!this.pending){
      this.bonus=null
      this.helpTime=0
      return
    }
    if(!this.closeToBonus || (this.bonus.aid||this.bonus.bell) && (!input.interact || input.fire)){
      this.helpTime=0
      return
    }
    if(this.bonus.bell){
      const before=this.helpTime
      this.helpTime+=dt
      for(const beat of [.25,.75]){
        if(before<beat && this.helpTime>=beat){
          this.bellAt=this.clock
          this.emit('bell',alarmBell)
        }
      }
      if(this.helpTime<1) return
      return this.warnSettlement()
    }else if(this.bonus.aid){
      this.helpTime+=dt
      if(this.helpTime<1) return
      this.revive()
      this.raceResult='The wounded fighter is back on his feet'
    }else this.raceResult='Valley crossed · No more waves here'
    this.completeBonus()
  }
  completeBonus(){
    this.resultUntil=this.clock+2.8
    this.shortenEncounter()
    this.bonus=null
    this.helpTime=0
  }
  holdRoad(dt){
    if(!this.pending || this.round!==2){
      this.roadHold=null
      return
    }
    const near=distance(this.p,this.chapter.steps[3])<5
    if(near && !this.vault && !this.p.jump) this.roadHold+=dt
    else this.roadHold=Math.max(0,this.roadHold-dt)
    if(this.roadHold<4) return
    this.roadHold=null
    this.shortenEncounter()
    this.raceResult='Farmhouse secured · The reserve patrol turned back'
    this.resultUntil=this.clock+3
  }
  update(dt,input=idle){
    if(this.done||this.p.hp<=0) return
    if(this.lesson){
      if(this.lesson.update(dt,input.interact)) this.emit('chalk')
      if(this.lesson.finale){
        if(this.lesson.finished) this.lesson=null
      }else if(this.lesson.finished||this.pursuit){
        this.lesson=null
        if(!this.pursuit) this.say(this.objective.lines.slice(-1))
        this.tags.guard.dest=point(-1.2,30)
        this.emit('wood')
      }
    }
    if(this.complete){
      this.interactionTime+=dt
      if(this.objective.event==='bury'){
        const elapsed=this.interactionTime
        for(const beat of [1.38,3.1]){
          if(elapsed>=beat&&elapsed-dt<beat) this.emit('soil')
        }
        if(!input.still){
          const x=this.objective.x-.83*Math.sin(this.burialAngle)
          const d=this.objective.d-.83*Math.cos(this.burialAngle)
          const ease=1-Math.exp(-dt*5)
          this.field.move(this.p,(x-this.p.x)*ease,(d-this.p.d)*ease)
        }
      }
      if(this.objective.event==='goodbye' && !input.still){
        kneelBeside(this,dt)
      }
      if(this.atBreakfast && this.interactionTime>=1.65 && !this.bite){
        this.bite=true
        this.emit('ceramic',point(-.9,1))
      }
      if(this.atBreakfast && this.clock-this.shareAt>=.5) this.sharedRice=true
      if(this.objective.event==='pouch' && this.interactionTime>=1.7){
        this.kind='pouch'
        this.foundPouch=true
      }
    }
    if(this.roadTime!=null && !this.tags.officer.hidden){
      this.roadTime+=dt
      const {officer,bereaved}=this.tags
      if(this.roadTime>.42) bereaved.seated=true
      if(this.roadTime>2.2 && officer.partner){
        officer.partner=null
        for(const [i,soldier] of [officer,...this.escort].entries()){
          // Take the alley between the two houses, then turn out of sight.
          Object.assign(soldier,{post:false,dest:point(-13-i,12+i*.4),speed:2.35,waypoint:null})
        }
      }
      if(!officer.partner){
        for(const a of [officer,...this.escort]){
          if(a.x < -12 && a.dest?.d>10) a.dest=point(a.dest.x,4)
        }
        if([officer,...this.escort].every(a=>a.d<8 && !this.field.visible(this.p,a,this.p.y,1.8))){
          for(const a of [officer,...this.escort]) a.hidden=true
        }
      }
    }
    if(this.bonus) this.advanceBonus(dt,input)
    // Stay with the people Jun-seo is answering, with free look and skip
    // available throughout both exchanges.
    if(this.complete && ['aid','escort'].includes(this.objective.event)) input=idle
    if(this.company && !this.locked) input=this.company.steer(input)
    super.tick(dt,this.locked?idle:input)
    if(this.roadHold!=null && this.round>=2) this.holdRoad(dt)
    if(this.rearPatrol) this.updateRearPatrol()
    if(this.runner) this.updateRunner()
    if(this.blastAt!=null){
      const friend=this.tags.lee
      friend.down=Math.min(.88,(this.clock-this.blastAt)*1.65)
      if(friend.down===.88) this.blastAt=null
    }
    if(this.settlers) this.settleVillagers()
    if(this.complete && this.objective.event==='road'){
      const raise=this.roadTime==null?Math.min(1,this.interactionTime*.8):Math.max(0,1-this.roadTime)
      this.tags.officer.aim=raise
    }
    if(this.index===6 && !this.stage) for(const soldier of this.escort) soldier.aim=Number(!!soldier.post)
    if(this.guardAt!=null && !this.queue[0]?.startsWith('Guard|') &&
      (distance(this.tags.guard,guardFall)<.25 || this.clock-this.guardAt>4)) this.dropGuard()
    if(this.index===2 && this.past('arm') && this.tags.cell3.hp && !this.queue.some(line=>line.startsWith('Min-jae|'))){
      // He doesn't answer when Jun-seo calls after the fight.
      Object.assign(this.tags.cell3,{hp:0,down:1})
    }
    if(this.index===6 && this.stage===6 && !this.complete && distance(this.tags.mentor,point(4.56,49))<1.8) this.carryOut()
    if(this.risingAt!=null){
      const fighter=this.tags.casualty
      fighter.down=Math.max(0,1-(this.clock-this.risingAt)/.75)
      if(!fighter.down) this.risingAt=null
    }
    if(this.index===6) this.updateCrossings()
    if(this.index===1 && this.panic===undefined) stepProcession(this,dt)
    this.updateVillage(dt)
    if(this.p.hp<=0) return
    if(this.objective.approach && this.canInteract && this.near) this.finish()
    if(this.objective.event==='arrest' && !this.complete && !this.friendCalled &&
      distance(this.p,this.tags.friend)<10 && canSee(this,this.p,this.tags.friend)){
      this.friendCalled=true
      this.walkAndTalk=true
      this.say(this.objective.lines.slice(0,1))
    }
    if(this.objective.event==='answer'&&!this.complete){
      const answering=input.interact&&this.near&&this.canInteract
      const time=answering?this.hold:this.knockTime
      if(knocks.some(beat=>time<beat && time+dt>=beat)){
        this.emit('knock',answering?null:this.tags.cell3)
      }
      if(answering&&!input.still){
        const target=this.objective
        const ease=1-Math.exp(-dt*8)
        this.field.move(this.p,(target.x-this.p.x)*ease,(target.d-this.p.d)*ease)
      }
      this.knockTime=answering?0:(time+dt)%4.8
    }
    if(this.objective.event==='fence' && !this.complete && !this.fatherCalled &&
        distance(this.p,fencePost)<5 && canSee(this,this.p,this.tags.father)){
      this.fatherCalled=true
      this.walkAndTalk=true
      this.queue.splice(1)
      this.say(this.objective.lines.slice(0,1))
    }
    const aside=this.aside,spot=this.spot
    if(this.holdDuration && this.canInteract && (this.near||aside) && input.interact){
      if(this.objective.event==='fence' && !this.hold) this.emit('wood',fencePost)
      this.hold+=dt
      if(this.hold>=this.holdDuration){
        if(aside) this.help(aside)
        else if(spot) this.take(spot)
        else this.finish()
      }
    }else this.hold=0
    if(spot?.walk && this.canInteract) this.take(spot)
    if(this.sit){
      const from=this.seatStart
      const t=input.still?1:Math.min(1,this.interactionTime/.92)
      const step=1-(1-t)**3
      const lower=t*t*(3-2*t)
      const p=this.p
      p.x=from.x+(-.97-from.x)*step
      p.d=from.d+(69.78-from.d)*step
      p.y=from.y+(1.04-from.y)*lower
      const turn=bearing(p,this.tags.child)-from.yaw
      p.yaw=from.yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*step
      p.pitch=from.pitch+(-.13-from.pitch)*lower
    }
    if(this.cut!=null && this.clock-this.cut>.6){
      this.cut=null
      this.setScene(false)
      this.emit('save',this.saved)
    }
    if(this.index<4) playScene(this,this.objective.event,'update',dt,input)
    if(this.index===0){
      const t=this.tags
      for(const {id} of merchants){
        const person=t[id]
        const wave=this.carrying && !this.invited.has(id) && distance(this.p,person)<15 &&
          canSee(this,person,this.p) && Math.cos(bearing(person,this.p)-person.yaw)>0
        person.wave=wave?.72:Math.max(0,person.wave-dt*1.7)
      }
      if(this.handoff && this.clock-this.handoff.at>=.56){
        this.handoff.person.copy=true
        if(this.clock-this.handoff.at>1) this.handoff=null
      }
      if(this.at('walk') && !this.complete){
        if(!this.outside){
          this.outside=distance(t.sister,this.objective)<=.2
          t.sister.dest=this.outside?null:this.objective
        }
        // Call the race as she reaches the door. Save the longer chalk
        // exchange for players who linger outside.
        if(!this.challenged && !this.queue.length && t.sister.d>2.25 &&
            distance(t.sister,this.p)<4.5 && canSee(this,this.p,t.sister)){
          this.challenged=true
          this.walkAndTalk=true
          this.say(this.objective.lines.slice(0,1))
        }else if(this.challenged && !this.askedForChalk && !this.queue.length && this.near){
          this.askedForChalk=true
          this.say(this.objective.lines.slice(2))
        }
      }
      if(this.past('walk')) this.sharedRice=true
      // Min-jae can finish his warning on the way to the gate. Keep the
      // other shoulder free for Eun-ji, then stop at the end of the lane.
      if(this.carrying){
        const friend=t.friend
        if(this.pickupSpot && distance(this.p,this.pickupSpot)<4 && this.p.d>=this.pickupSpot.d-.45){
          // Head up the street first so he doesn't cut across the player
          // to reach his usual position just behind the left shoulder.
          if(input.forward || input.right){
            friend.dest=point(-2.15,46)
            friend.speed=3.6
          }else friend.dest=null
        }else{
          this.pickupSpot=null
          friend.dest=followSpot(this,friend,-1.15,-.95)
          friend.speed=clamp(distance(friend,friend.dest)*2,2.4,6)
        }
      }else if(this.objective.event==='gate' && this.complete && !t.friend.routineCenter){
        t.friend.routineCenter=point(t.friend.x,t.friend.d)
        t.friend.dest=null
      }
      if(this.race){
        // She eases up if he falls behind and digs in when he passes her.
        t.sister.speed=clamp(3.65+.55*(this.p.d-t.sister.d),3.15,5.1)
        const playerAtFence=distance(this.p,stepOf(0,'fence'))<2.75
        if(playerAtFence || distance(t.sister,fenceFinish)<.65){
          this.race=false
          const seconds=(this.clock-this.raceStart).toFixed(1)
          this.raceResult=(playerAtFence?'You reached the fence first':'Eun-ji beat you to the fence')+' · '+seconds+' s'
          this.resultUntil=this.clock+2.3
          t.sister.wave=1
          t.sister.dest=null
        }
      }else if(this.follow){
        const s=t.sister
        s.wave=Math.max(0,s.wave-dt)
        s.dest=this.at('fence') && this.raceResult?fenceFinish:followSpot(this,s,1.32,2.1)
        s.speed=clamp(distance(s,s.dest)*2,2.8,6)
      }
    }
    if(this.escorting){
      const woman=this.tags.daughter
      woman.speed=distance(woman,this.p)>2?6:3.2
      woman.dest=followSpot(this,woman,.99,-1.13)
    }
    if(this.refuge){
      const man=this.tags.elder
      const gap=distance(man,this.p)
      man.speed=gap>3?3.6:2.5
      man.dest=gap>1.3?point(this.p.x,this.p.d):null
    }
    if(this.complete && this.objective.event==='rest'){
      for(const a of [this.tags.mentor,this.tags.lee]){
        if(a.dest && distance(a,a.dest)<.25) a.dest=null
        if(!a.dest && canSee(this,a,this.p)) a.yaw=bearing(a,this.p)
      }
    }
    if(this.index===1 && this.panic===undefined){
      for(const id of this.invited) this.tags[id].wave=1
      const raise=this.marching && (input.fire||this.chanting)
      this.flagLift=(this.flagLift||0)+(Number(!!raise)-(this.flagLift||0))*(1-Math.exp(-dt*6))
      if(this.marching && input.fire && !this.raised && !(this.cheerUntil>this.clock)){
        this.emit('crowd')
        this.cheerUntil=this.clock+2.5
      }
      this.raised=input.fire
      if(this.marching && input.fire && this.flagLift>.55){
        for(const i of signalRows){
          const bearer=this.crowd[i]
          if(bearer.shelter || distance(this.p,bearer)>=2.55 || !canSee(this,bearer,this.p)) continue
          this.shelterMarcher(i,false)
          this.emit('ready',bearer)
          if(this.at('crackdown')) this.emit('save',this.saved)
        }
      }
      const echo=this.queue[0]===stepOf(1,'crackdown').lines[0]
      for(const a of this.crowd){
        if(a.shelter) continue
        const m=a.march
        // Measure after contact resolution. An exact multiple of 1/60 can
        // leave a rounding-sized final substep that would erase the stride.
        if(dt>1e-6) m.walk=Math.min(1,Math.hypot(a.x-m.lastX,a.d-m.lastD)/dt)
        a.walk=m.walk
        const pair=m.pair
        if(this.clock>=pair.next){
          pair.call=pair.next
          pair.next+=3.2+m.rand()*3.4
        }
        const since=this.clock-pair.call-m.delay
        const joins=this.cheerUntil>this.clock && this.clock>this.cheerUntil-2.5+distance(this.p,a)*.06
        let lift=since>=0 && since<m.hold?m.high:m.low
        if(m.halted) lift=m.low
        else if(this.chanting){
          // Take a breath before the second "Manse!" at the gathering.
          const beat=this.lineTime-m.delay*.7
          if(beat>0) lift=m.high
          if(beat>2.04 && (!echo||beat<2.44)) lift=(m.low+m.high)*.5
        }
        if(joins) lift=1
        a.wave+=clamp(lift-a.wave,-dt*1.45,dt*(joins?3.8:2.1))
        let focus=a.gaze
        if(m.halted) focus=this.speaker
        else if(joins||this.clock<m.yieldUntil) focus=this.p
        let yaw=m.yaw
        if(focus && focus.d>a.d-.6 && canSee(this,a,focus)) yaw+=.48*clamp(bearing(a,focus)-yaw,-1.3,1.3)
        a.yaw+=clamp(yaw-a.yaw,-dt*1.55,dt*1.55)
      }
    }
    if(this.index===1){
      for(const a of this.people){
        if(!a.shelter || !a.hp || a.seated || !reachedPoint(this,a,a.shelter,.65)) continue
        a.dest=null
        a.seated=true
        a.walk=0
        a.gaze=null
        a.yaw=bearing(a,this.tags.printer)
      }
    }
    if(this.panic!==undefined && this.panic<12) {
      const n=Math.floor(this.panic*1.7)
      this.panic+=dt
      if(n!==Math.floor(this.panic*1.7)){
        const a=this.tags['guard'+n%5]
        a.fire=1
        this.emit('enemy',a)
        if(n===8) this.emit('cry',this.tags.printer)
      }
    }
    this.company?.update(dt,input)
    this.dialogue(dt)
    this.wait=Math.max(0,this.wait-dt)
    if(!this.complete&&this.objective.waves&&!this.fighting) this.finish()
    if(this.complete && !this.wait && !this.lesson && !this.choosing){
      // Keep the voice queue alive across objective changes and combat.
      // A packet occupies both hands until put away, and the final exchanges
      // of a chapter need to finish before switching scenes.
      const next=this.chapter.steps[this.stage+1]
      const moving=next && !this.locked && !this.readingPacket && !next.start &&
        !unhurried.has(this.objective.event) && !this.objective.listen &&
        (this.objective.event!=='crackdown'||this.panic!==undefined)
      if(!moving && this.queue.length) return
      if(this.objective.event==='door') this.emit('door')
      if(this.objective.event==='papers') this.event('papers',false)
      if(this.objective.event==='statement'||this.objective.event==='rest'){
        this.kind=this.stowed
        this.statementAt=null
      }
      if(this.objective.event==='rest'){
        for(const a of [this.tags.mentor,this.tags.lee]){
          a.side=1
          a.dest=null
        }
      }
      this.walkAndTalk=this.queue.length>0
      this.marks.clear()
      this.stage++
      if(this.objective) this.activate()
      else this.done=true
    }
  }
  get farewellSide(){return this.farewell && farewellSide(this)}
  get locked(){
    return this.cut!=null||!!this.lesson||!!this.chalkPending||this.sit||this.complete&&(['road','goodbye'].includes(this.objective?.event)||
      this.objective?.event==='rest' && (!this.destination || this.wait>0) ||
      this.atBreakfast && (this.wait>0 || this.queue.length>1) ||
      this.index===3&&['meal','pouch','bury'].includes(this.objective?.event)&&this.wait>0)
  }
}
