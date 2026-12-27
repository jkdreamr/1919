import {farewellSide,kneelBeside} from './coat.js'
import {Chapter} from './mission.js'
import {courier} from './story.js'
import {bearing,clamp,distance,point} from './field.js'
import {spaceActors} from './spacing.js'
import {routePastPlayer} from './attention.js'
import {supplies as caches,register} from './mountains.js'

const fork=point(0,8),camp=point(0,-32),draw=point(0,115),bridge=point(30,105)
const lanes=[point(-30,37),point(0,38),point(30,37)]
const names=['Pine ridge','Village road','Streambed']
const stations=[
  {x:-30,d:75,title:'Bind the scout’s wound',reward:'Scout rescued · Extra rifles on the ridge'},
  {x:0,d:80,title:'Move the patients out of the farmhouse',reward:'Patients on the road · Dressings and cartridges recovered'},
  {x:30,d:75,title:'Send the ferrymen downstream',reward:'Ford marked · A shorter way home'}
]
const patrolPosts=[[-38,60],[38,61],[-24,119],[36,122],[-38,22],[39,16],[-43,-6],[43,-8],[0,142]]
const relaySites=[point(-32,51),point(-3.8,56),point(39,56)]
const defences=[point(-28,86),point(7.4,92),point(40,87)]
const legs=['Secure the ridge descent','Clear the lane beside the old tree','Push past the high bank']
const isolated=[point(-30,104),point(20,122)]
const sections=['west slope','east ravine']
// The south face of the log breastwork overlooks the mill road.
const lookoutPost=point(36,96)
const bridgeOrders={
  bank:{
    trail:[[44,137],[46,139],[42,135],[42,131],[38,125],[46,119],[24,149]],
    posts:[[40,106],[36,99],[41,101],[38,110],[34,96]]
  },
  draw:{
    trail:[[2,131],[-8,125],[-6,129],[2,135],[-8,129],[4,141],[-15,122]],
    posts:[[17,109],[13,102],[20,100],[13,113],[9,106]]
  },
  mill:{
    trail:[[45,70],[43,62],[45,62],[43,60],[45,60],[43,48],[27,42]],
    posts:[[39,89],[28,81],[35,77],[40,84],[23,75]]
  },
  fork:{
    trail:[[-38,22],[39,16],[-43,-6],[43,-8],[-36,20],[37,16],[-40,-6]],
    posts:[[-5,13],[7,14],[9,8],[-3,8],[13,13]]
  }
}
const actorKeys=['x','d','role','side','hp','yaw','down','wound','hidden','story','guardPoint',
  'escortSide','bandaged','seated','dest','speed','watch','sent','released','safe','missing','arrived','retiring',
  'delay','pinned','training','flanking','support','supportWeight','rallied','section']

// A mountain checkpoint records positions, supplies and outcomes. Sight, aim and
// route caches are rebuilt so a retry starts with time to get behind cover.
export class Mountains extends Chapter {
  constructor(field,emit,save,invited,destination,difficulty='resistance'){
    super(field,5,emit,save,invited,destination)
    this.mountain=true
    this.locals=[]
    this.difficulty=difficulty
    this.canInteract=true
    this.walkAndTalk=true
    this.travelBlocked=true
    this.posts=[false,false,false]
    this.supplies=[true,true,true]
    this.reserve={long:difficulty==='veteran'?24:difficulty==='story'?72:42,short:27}
    this.smoke=[]
    this.started=0
    this.nextRaid=24
    this.nextShell=12
    this.raidNumber=0
    this.nextThink=0
    this.evacuating=[]
    this.plans=[]
    this.stations=[]
    this.flanks=defences
    this.sections=isolated
    this.gathered=[false,false]
    this.lineHeld=0
    this.progress=[0,0,0]
    this.assaults=[false,false,false]
    this.queue=[]
    this.field.obscured=(a,b)=>this.inSmoke(a,b)
    if(save?.mountain){
      Object.assign(this,structuredClone(save.state))
      for(const actor of structuredClone(save.roster)){
        const a=this.add(actor.role,actor.x,actor.d,actor.side)
        Object.assign(a,actor)
      }
      for(const [key,index] of Object.entries(save.tags)) this.tags[key]=this.people[index]
      this.evacuating=save.evacuees.map(i=>this.people[i])
      this.stations=save.stations.map(i=>this.people[i])
      this.restoreBarrier()
      // Rebuild routes against the restored barricade while loading. Several
      // squads can otherwise start long path searches on the first input.
      for(const actor of this.people){
        const goal=actor.dest || actor.guardPoint
        if(actor.hp && goal) field.route(actor,goal)
      }
      if(this.stage>=9) this.kind=''
      if(this.stage<9) this.coverFire(6)
    }else{
      Object.assign(this.p,camp,{yaw:-.29})
      this.populate()
      this.raiseSmoke(point(9,28))
      this.say(this.chapter.intro)
    }
    this.describe()
    this.checkpoint()
  }
  checkpoint(){
    const state={}
    for(const key of ['clock','started','posts','supplies','reserve','ammo','smoke','nextRaid','nextShell',
      'raidNumber','lineHeld','route','shots','hits','savedFighter','deadline','cutOff',
      'plans','valley','breached','signal','warned','kind','runnerStarted','supportReady','rosterSaved','fireAt','aidBurning',
      'progress','assaults','relay','breachAt','gathered','crossed','rearguard','resupply','columnHome','leeStranded',
      'counterattack','reserveAt']){
      if(this[key]!==undefined) state[key]=this[key]
    }
    const index=a=>this.people.indexOf(a)
    const {x,d,yaw,pitch}=this.p
    this.emit('save',structuredClone({
      index:5,mountain:true,stage:this.stage,pose:[x,d,yaw,pitch],invited:[...this.invited],
      destination:this.destination,state,evacuees:this.evacuating.map(index),stations:this.stations.map(index),
      tags:Object.fromEntries(Object.entries(this.tags).map(([name,a])=>[name,index(a)])),
      roster:this.people.map(a=>Object.fromEntries(actorKeys.filter(k=>a[k]!=null).map(k=>[k,a[k]])))
    }))
  }
  spawnAt(role,x,d,side=0,props={}){
    const pos=this.field.nearest(x,d)
    return Object.assign(this.add(role,pos.x,pos.d,side),props)
  }
  populate(){
    const t=this.tags
    t.lee=this.spawnAt('lee',1.3,-30,1,{story:true,escortSide:1})
    t.mentor=this.spawnAt('mentor',-1.3,-30,1,{story:true,escortSide:-1})
    t.lookout=this.spawnAt('ally',-10,-9,0,{story:true,watch:true,dest:point(-4,-21),speed:2.7})
    for(const side of [-1,1]){
      this.spawnAt('ally',-6+side*.26,-12,0,{story:true,wound:side<0?1:0,support:side,
        dest:point(-2+side*.26,-36),speed:1.14,supportWeight:1})
    }
    t.casualty=this.spawnAt('ally',-30,75,0,{story:true,wound:1,down:1})
    t.runner=this.spawnAt('enemy',-7,108,-1,{guardPoint:point(-7,108),yaw:Math.PI})
    this.stations=[t.casualty,this.spawnAt('woman',0,80,0,{story:true,watch:true}),
      this.spawnAt('man',30,75,0,{story:true,watch:true})]
    for(const [i,lane] of lanes.entries()){
      for(const side of [-1,1]){
        this.spawnAt('ally',lane.x+side*2,lane.d-7,1,{guardPoint:point(lane.x,lane.d-5)})
        this.spawnAt('enemy',lane.x+side*3,lane.d+9,-1,{guardPoint:point(lane.x,lane.d+4)})
        this.spawnAt('enemy',lane.x+side*4,68,-1,{guardPoint:point(lane.x,63)})
        this.spawnAt('enemy',lane.x+side*2,101,-1,{guardPoint:point(lane.x,97)})
      }
      const post=stations[i]
      for(let n=0;n<3;n++){
        const a=this.spawnAt(n===1?'woman':'man',post.x+(n-1)*1.8,post.d+2,0,
          {story:true,wound:n===2?1:0,seated:n===2,watch:true})
        this.evacuating.push(a)
      }
    }
    for(const site of isolated){
      for(const side of [-1,1]){
        this.evacuating.push(this.spawnAt('ally',site.x+side,site.d,0,{story:true,seated:true,wound:1}))
      }
    }
    spaceActors(this)
  }
  get objective(){return this.goal}
  get farewellSide(){return this.stage===9 && farewellSide(this)}
  get near(){return this.action!=null}
  get holdDuration(){return this.action?.time||1}
  get treating(){return this.hold && this.action?.patient}
  get fighting(){return this.stage<9 && this.people.some(a=>a.side<0 && a.hp && distance(a,this.p)<38)}
  actorFor(name){
    if(name==='Fighter') return this.queue[0]===this.chapter.steps[4].lines[0]?this.tags.casualty:this.tags.lookout
    if(name==='Dong-wook') return this.tags.lee
    if(name==='Seong-ho') return this.tags.mentor
  }
  skip(){
    this.queue.shift()
    this.lineTime=this.voiceWait=0
    if(this.complete && this.queue.length===4) this.coveredAt=this.clock
    if(this.complete && this.queue.length===1) this.tags.lee.hp=0
  }
  skipExchange(){while(this.queue.length) this.skip()}
  call(step,actor){
    if(distance(this.p,actor)<(actor===this.tags.lookout?28:12)) this.say(this.chapter.steps[step].lines)
  }
  advance(stage){
    this.stage=stage
    this.started=this.clock
    this.lineHeld=this.hold=0
    this.action=null
    if(stage===5){
      this.reserve.long+=24
      this.p.hp=100
      this.noticeFor('Four rifles missing at roll call · Take the spare cartridges north')
      // The patrol moves on the abandoned aid post while the player is
      // counting the evacuees. The book is optional, even after a retry.
      this.fireAt=this.clock+(this.difficulty==='story'?90:this.difficulty==='veteran'?53:70)
      this.reinforce(register,4)
      this.raiseSmoke(point(3,84))
    }
    if(stage===6){
      this.counterattack='bank'
      this.deploySection('bank',this.signal?this.sectionSize:this.sectionSize-1)
      this.noticeUntil=0
    }
    if(stage===7){
      this.breachAt=this.clock
      this.counterattack='pincer'
      this.reserveAt=this.clock+(this.difficulty==='story'?26:this.difficulty==='veteran'?16:21)+(this.signal?0:8)
      this.deploySection('draw',this.sectionSize)
    }
    if(stage>=8) this.noticeUntil=0
    this.describe()
    this.checkpoint()
  }
  choose(points){
    const score=a=>distance(this.p,a)-15*Math.cos(bearing(this.p,a)-this.p.yaw)
    return points.reduce((best,a)=>score(a)<score(best)?a:best)
  }
  describe(){
    const {p,stage,tags:t}=this
    let hint='',goal
    const mark=(target,title,event)=>({x:target.x,d:target.d,title,event})
    switch(stage){
      case 0:
        goal=mark(t.lookout,'Meet the messenger coming down the track')
        hint='Find a way out for the wounded independence fighters'
        break
      case 1:
        goal=mark(fork,'Reach the fork with the messenger')
        hint='Move with him or scout ahead · Z to call for cover'
        break
      case 2:{
        const lane=this.route??lanes.indexOf(this.choose(lanes))
        goal=this.relay?mark(relaySites[lane],legs[lane]):mark(lanes[lane],'Open a route through the '+names[lane].toLowerCase())
        if(this.route==null) hint='West · Ridge     /     Road · Supplies     /     East · Shallows'
        else if(distance(p,goal)>=9) hint='Move within 9 m to cover the crossing'
        else{
          hint='Hold '+Math.ceil((this.relay?18:24)-this.lineHeld)+' s'
          if(this.squad.length) hint+=' or aim north and press V to push a rifle 6 m past the marker'
        }
        break
      }
      case 3:{
        const remaining=this.stations.filter((_,i)=>!this.posts[i])
        const next=this.choose(remaining)
        const index=this.stations.indexOf(next)
        goal=mark(next,stations[index].title)
        hint=stations.map((s,i)=>this.posts[i]?'✓ '+['Ridge','Farm','Ford'][i]:['West · Scout','Centre · Patients','East · Ford'][i]).join('    ')
        if(this.assaults[index] && this.progress[index]<1){
          goal=mark(next,['Silence the ridge patrol','Cover the farmhouse evacuation','Drive the patrol back from the ford'][index])
          const flank=defences[index]
          const direction=['N','NE','E','SE','S','SW','W','NW'][Math.round(bearing(p,flank)*4/Math.PI+8)%8]
          const gap=Math.ceil(distance(p,flank))
          hint='Hold within 14 m · '+Math.floor(this.progress[index]*100)+'% clear · Or take the post '+direction+' '+gap+' m (M)'
        }
        if(this.deadline) hint+='    '+Math.max(0,Math.ceil(this.deadline-this.clock))+' s to save the last party'
        break
      }
      case 4:
        goal=mark(this.straggler()||camp,'Cover the column all the way to camp')
        hint=this.convoyStatus()
        break
      case 5:{
        const targets=isolated.filter((_,i)=>!this.gathered[i])
        const site=this.choose(targets)
        goal=mark(site,'Reach the wounded on the '+sections[isolated.indexOf(site)])
        hint=targets.length===2?'Two on each flank · Choose either route on M':'First pair moving to the draw · Bring the others through'
        if(!this.rosterSaved && !this.aidBurning && this.fireAt){
          const left=Math.max(0,Math.ceil(this.fireAt-this.clock))
          hint='Optional · Save the names at the farmhouse before it burns · '+left+' s'
          if(!this.gathered.some(Boolean) && p.d<register.d+4 && Math.abs(p.x)<18){
            goal=mark(register,'Recover the register or head straight to the wounded')
          }
        }
        if(this.runnerStarted && t.runner.hp && !this.signal){
          goal=mark(t.runner,'Stop the runner or let him signal the east bank')
          hint='Optional · The wounded are still waiting on the '+sections[isolated.indexOf(site)]
        }
        break
      }
      case 6:{
        const hits=3-this.lineHeld
        goal=mark(bridge,'Break the roadblock at the timber crossing')
        hint=(this.signal?'East bank alerted':'Signal cut off · Fewer guards')+' · Shoot the braces ('+hits+' '+(hits===1?'hit':'hits')+') or hold E'
        break
      }
      case 7:{
        const last=this.straggler()
        goal=mark(last||camp,'Cover the wounded through the smoke')
        hint=this.convoyStatus()
        if(last && !last.pinned && !this.crossed){
          if(this.counterattack==='pincer'){
            goal=mark(lookoutPost,'Flank the east bank or guard the wounded')
            hint='Rear patrol closing · Hold E behind the log wall to stop reserves · '+Math.max(0,Math.ceil(this.reserveAt-this.clock))+' s'
          }else{
            goal=mark(last,'Guard the wounded across the bridge')
            hint=this.counterattack==='mill'?'Reserves advancing from the mill · Z for cover':'Stay within 8 m or call for cover with Z'
          }
        }
        if(this.crossed && this.counterattack==='mill' && last && !last.pinned && last.d>68){
          goal=mark(last,'Guard the wounded through the ford')
        }
        if(this.leeStranded && !last?.pinned) hint='Dong-wook is down · Help him now or get the column clear first'
        break
      }
      case 8:
        if(this.leeStranded){
          goal=mark(t.lee,'Go back for Dong-wook')
          hint='Call for cover with Z · Hold E beside him to bind the wound'
        }else{
          const behind=distance(t.lee,camp)>8 && distance(p,t.lee)>12
          goal=behind?mark(t.lee,'Cover Dong-wook and Seong-ho'):
            mark(camp,'Get Dong-wook and Seong-ho back to camp')
          hint=behind?'They are still on the road · Stay within 12 m to help them move':'Cover their retreat down the track'
        }
        break
      case 9:
        goal=mark(t.lee,'Stay with Dong-wook',this.complete?'goodbye':undefined)
        hint=this.complete?'':this.valley.safe+' reached camp · '+this.valley.missing+' missing'
        break
    }
    if(stage===2 && this.contested) hint='Patrol in the way · Drive them out or call for cover with Z'
    if((stage===4 || stage===7) && this.evacuating.some(a=>a.missing && !a.rallied)){
      if(!this.straggler()){
        goal=mark(camp,'Return to camp or search for the missing')
        hint='M shows the scattered parties · Reach camp to end the search'
      }else if(!this.straggler().pinned) hint+=' · M to find the missing'
    }
    // Keep the farewell objective stable while F is timing this exchange.
    if(this.goal?.event!=='goodbye') this.goal=goal
    this.hint=this.noticeUntil>this.clock?this.notice:hint
    if(!this.hold) this.action=this.interaction()
  }
  straggler(){
    const moving=this.evacuating.filter(a=>a.released&&!a.arrived)
    return moving.sort((a,b)=>Number(b.pinned)-Number(a.pinned) || (b.delay||0)-(a.delay||0) || b.d-a.d)[0]
  }
  convoyStatus(){
    const group=this.evacuating.filter(a=>a.released)
    const left=group.filter(a=>!a.arrived)
    if(!left.length) return 'Follow the last party to shelter'
    const pinned=left.filter(a=>a.pinned)
    if(pinned.length){
      const remaining=Math.ceil(32-Math.max(...pinned.map(a=>a.delay)))
      return 'Pinned · '+remaining+' s to reach them or call for cover within 36 m with Z'
    }
    if(this.stage===7 && !this.crossed) return 'Cover the far bank · Cross with the wounded'
    return group.filter(a=>a.safe).length+' safe · '+left.length+' on the road · Stay close to help them move'
  }
  interaction(){
    const {stage,p}=this
    const near=(a,r)=>distance(a,p)<r && this.field.visible(p,a,p.y,.8)
    if(stage===0 && near(this.tags.lookout,2.6)) return {title:'Hear the messenger'}
    if(stage===3){
      const index=this.stations.findIndex((a,i)=>!this.posts[i] && near(a,i?2.4:1.65))
      if(index>=0 && this.progress[index]>=1) return {title:stations[index].title,time:index?1.2:2.4,index,patient:index?null:this.tags.casualty}
    }
    if(stage>=5 && stage<9 && this.clock<this.fireAt && !this.rosterSaved && !this.aidBurning && near(register,2.3)){
      return {title:'Take the register of the wounded',time:1.3,register:true}
    }
    if(stage===5){
      const pair=isolated.findIndex((_,i)=>!this.gathered[i] && this.pair(i).some(a=>near(a,2.6)))
      if(pair>=0) return {title:'Send both fighters to the north draw',time:1.5,pair}
    }
    if(stage===6 && Math.abs(p.x-bridge.x)<2.6 && Math.abs(p.d-bridge.d)<2.32)
      return {title:'Pull down the timber braces',time:3}
    if(stage===7 && this.counterattack==='pincer' && this.clock<this.reserveAt && p.d<97.6 && distance(p,lookoutPost)<2.5)
      return {title:'Signal an ambush on the mill road',time:1.6,ambush:true}
    if(stage===9 && !this.complete && near(this.tags.lee,2)) return {title:'Cover him with his jacket'}
    if(stage>=9) return
    if(this.leeStranded && near(this.tags.lee,1.8)){
      return {title:'Bind Dong-wook’s wound and help him up',time:2.4,patient:this.tags.lee}
    }
    if(stage===4 || stage===7){
      const lost=this.evacuating.find(a=>a.missing && !a.rallied && near(a,3))
      if(lost) return {title:'Rally the scattered party',time:1.1,lost}
      const patient=this.evacuating.find(a=>a.wound && a.released && !a.arrived && near(a,2))
      if(patient) return {title:'Dress the wound to speed up the retreat',time:2,patient}
    }
    const cache=caches.findIndex((a,i)=>this.supplies[i] && distance(a,p)<2.5)
    if(cache>=0) return {title:'Take cartridges',cache}
    if(this.reserve.long<15){
      const soldier=this.people.find(a=>a.role==='enemy' && !a.hp && !a.sent && near(a,2))
      if(soldier) return {title:'Recover rifle rounds',soldier}
      if(this.reserve.long===0 && !this.ammo.long && this.clock>=(this.resupply||0) && near(this.tags.mentor,3))
        return {title:'Ask Seong-ho for his spare clip',share:true}
    }
  }
  noticeFor(text){
    this.notice=text
    this.noticeUntil=this.clock+4
  }
  interact(){
    this.action=this.interaction()
    if(this.action && !this.action.time) this.execute(this.action)
  }
  execute(action){
    this.action=null
    this.hold=0
    if(action.lost){
      // One call collects everyone within earshot. A second separation
      // is final, so a stranded party can never block the withdrawal.
      for(const [i,a] of this.evacuating.entries()){
        if(!a.missing || a.rallied || distance(a,action.lost)>10) continue
        Object.assign(a,{rallied:true,seated:false,missing:false,arrived:false,
          released:true,sent:this.clock,delay:0,pinned:false,waypoint:null,dest:null})
        // A party cut off en route still has its remaining waypoints.
        // Those who scattered at a station never received a route.
        if(!this.plans[i]?.length) this.release(i,1)
      }
      this.emit('whistle',this.p)
      this.coverFire(5)
      this.noticeFor('Party regrouped · Stay close on the way back')
      this.describe()
      this.checkpoint()
      return
    }
    if(action.share){
      this.reserve.long+=6
      this.resupply=this.clock+40
      this.emit('ready')
      return
    }
    if(action.patient===this.tags.lee){
      this.leeStranded=false
      const {lee,mentor}=this.tags
      Object.assign(lee,{side:1,bandaged:true,waypoint:null,support:-1,supportWeight:0})
      Object.assign(mentor,{target:null,waypoint:null,support:1,supportWeight:0})
      if(distance(lee,camp)>30 && !this.alive.some(a=>distance(lee,a)<26)){
        this.reinforce(lee,this.signal?3:2)
      }
      this.coverFire(6)
      this.emit('ready')
      this.noticeFor('Seong-ho will take him down the track · Cover them')
      this.describe()
      this.checkpoint()
      return
    }
    if(action.patient && action.index==null){
      Object.assign(action.patient,{wound:0,bandaged:true})
      this.emit('ready')
      return
    }
    if(action.cache!=null || action.soldier){
      if(action.soldier) action.soldier.sent=true
      else this.supplies[action.cache]=false
      this.reserve.long+=action.soldier?6:24
      this.reserve.short+=action.soldier?0:9
      this.emit('ready')
      return
    }
    const {lookout,mentor,lee}=this.tags
    if(action.ambush){
      this.counterattack='flanked'
      this.withdrawSection('bank')
      this.emit('whistle',this.p)
      this.emit('blast',defences[2])
      this.raiseSmoke(defences[2])
      this.coverFire(10)
      this.noticeFor('Mill road blocked · East bank falling back · Guard the wounded')
      this.describe()
      this.checkpoint()
      return
    }
    if(action.register){
      this.rosterSaved=true
      this.reserve.long+=12
      this.emit('ready')
      this.noticeFor('Names recovered · Twelve rounds in the satchel')
      this.describe()
      this.checkpoint()
      return
    }
    switch(this.stage){
      case 0:
        this.call(2,lookout)
        if(this.destination) this.say(courier[this.destination].reply)
        lookout.dest=fork
        lookout.speed=2.35
        this.advance(1)
        break
      case 3:{
        const i=action.index
        this.posts[i]=true
        if(i===0){
          this.savedFighter=true
          Object.assign(this.tags.casualty,{bandaged:true,wound:0,side:1,escortSide:1})
        }else if(i===1){
          this.reserve.long+=30
          this.p.hp=100
        }else{
          this.reserve.long+=12
          this.coverFire(10)
        }
        this.noticeFor(stations[i].reward)
        this.release(i*3,3)
        if(this.posts.every(Boolean)) this.advance(4)
        else{
          if(this.posts.filter(Boolean).length===2) this.deadline=this.clock+(this.difficulty==='story'?105:this.difficulty==='veteran'?54:69)
          this.describe()
          this.checkpoint()
        }
        break
      }
      case 5:{
        const pair=action.pair
        if(!Number.isInteger(pair) || !isolated[pair] || this.gathered[pair]) return
        this.gathered[pair]=true
        for(const [i,a] of this.pair(pair).entries()){
          a.seated=false
          a.speed=1.42
          a.dest=this.field.nearest(-3+4*pair+2*i,draw.d)
        }
        if(!this.gathered.every(Boolean)){
          this.reserve.long+=12
          this.coverFire(6)
          this.noticeFor('Pair on the move · Twelve rounds recovered')
          this.describe()
          this.checkpoint()
          break
        }
        // Once the road is cut, a late runner can only defend the draw.
        if(this.tags.runner.hp && !this.signal){
          this.tags.runner.guardPoint=draw
          this.tags.runner.waypoint=null
        }
        this.call(5,mentor)
        this.cutOff=true
        this.raiseSmoke(point(0,80))
        this.emit('blast',point(0,80))
        this.restoreBarrier()
        this.advance(6)
        break
      }
      case 6:
        this.breach()
        break
      case 9:
        this.complete=this.locked=true
        this.describe()
        this.say(this.chapter.steps[8].lines)
        break
    }
  }
  pair(index){
    return this.evacuating.slice(9+2*index,11+2*index)
  }
  restoreBarrier(){
    if(this.cutOff && !this.breached){
      this.barrier=this.field.block(bridge.x,bridge.d,.48,5,1.55,false,'wood')
      this.field.grid.clear()
    }
  }
  sceneryHit(end,impact,shooter=this.p){
    super.sceneryHit(end,impact,shooter)
    if(this.stage===6 && impact.block===this.barrier && ++this.lineHeld>=3) this.breach()
  }
  breach(){
    this.breached=this.barrier.destroyed=true
    this.field.grid.clear()
    this.emit('blast',bridge)
    this.raiseSmoke(bridge)
    this.reserve.long+=12
    this.reserve.short+=9
    this.noticeUntil=0
    this.coverFire(7)
    this.release(9,4)
    this.advance(7)
  }
  release(start,count){
    for(let i=start;i<start+count;i++){
      const a=this.evacuating[i]
      a.released=true
      a.seated=false
      a.sent=this.clock+(i-start)*1.25
      const via=i>=9?[point(21,105),bridge,point(39,105),point(40,87),stations[2]]:[lanes[Math.floor(i/3)]]
      if(i>=9){
        if(this.posts[2]) via.push(point(21,53),point(16,17))
        else via.push(point(39,56),lanes[2])
      }
      const shelter=this.field.nearest((i%5-2)*2.3,-31-Math.floor(i/5)*2.2)
      this.plans[i]=[...via,fork].map(pos=>this.field.nearest(pos.x+(i%3-1)*1.45,pos.d))
      this.plans[i].push(shelter)
    }
  }
  escort(dt){
    for(const [i,a] of this.evacuating.entries()){
      if(!a.released || a.arrived || a.sent>this.clock) continue
      if(a===this.treating){
        a.dest=null
        continue
      }
      const path=this.plans[i]
      // The whole camp is safe. Earlier arrivals can occupy a later
      // party's assigned spot, especially after a second trip north.
      const sheltered=path.length===1 && distance(a,camp)<6
      if(sheltered || distance(a,path[0])<(path.length===1?3.6:2.4)){
        path.shift()
        a.waypoint=null
        if(!path.length){
          a.safe=a.arrived=true
          a.dest=this.field.nearest((i%5-2)*2.3,-32-Math.floor(i/5)*2.2)
          a.speed=1.3
          continue
        }
      }
      const helper=distance(this.p,a)<8
      const exposed=this.people.some(b=>b.hp && b.side<0 && distance(b,a)<13 &&
        !(this.stage===7 && (b.retiring || b.mind?.pressure>.25)) && this.field.visible(b,a))
      a.pinned=exposed && !helper && !(this.covering && distance(this.p,a)<36)
      if(a.pinned){
        a.dest=null
        a.duckUntil=this.clock+.7
        a.delay=(a.delay||0)+dt
        if(a.delay>32){
          a.arrived=a.missing=true
          a.dest=this.field.nearest(a.x<0?-39:39,a.d)
          a.speed=2.5
          this.noticeFor('Cut off · A survivor fled into the trees')
        }
        continue
      }
      a.delay=0
      const injured=a.wound && i>=9
      a.speed=(injured?.74:a.wound?.81:1.38)*(helper?1.34:1)*(this.posts[2] && i>=6?1.14:1)
      a.dest=path[0]
      // A stationary bystander at the start of a narrow path can pin a
      // stretcher party. Go around their shoulder and resume the same path.
      if(!a.lastStep || distance(a,a.lastStep)>.65){
        a.lastStep=point(a.x,a.d)
        a.lastMoved=this.clock
      }else if(this.clock-a.lastMoved>2){
        const sign=(i+Math.floor(this.clock/2))%2?1:-1
        for(const side of [sign,-sign]){
          const around=point(a.x+1.65*side,a.d-.95)
          if(this.field.open(around.x,around.d) && this.field.visible(a,around,.2,.2,.34)){
            a.waypoint=around
            a.pathTime=this.clock+1.7
            break
          }
        }
        a.lastMoved=this.clock
      }
      if(distance(this.p,a)<2) routePastPlayer(this,a,a.dest)
    }
  }
  raiseSmoke(pos){
    this.smoke.push({...pos,born:this.clock})
  }
  inSmoke(a,b){
    const dx=b.x-a.x,dd=b.d-a.d,length=dx*dx+dd*dd
    if(length<25) return false
    return this.smoke.some(s=>{
      const t=clamp(((s.x-a.x)*dx+(s.d-a.d)*dd)/length,0,1)
      return Math.hypot(s.x-a.x-t*dx,s.d-a.d-t*dd)<s.radius
    })
  }
  get patrolLimit(){
    return this.difficulty==='veteran'?18:this.difficulty==='story'?12:15
  }
  get sectionSize(){
    return this.difficulty==='veteran'?5:this.difficulty==='story'?3:4
  }
  // Each section moves once, on a mission event. Fill posts from screened
  // trails or redirect soldiers already on the field when at the AI limit.
  deploySection(section,count){
    const {field,p}=this
    const {trail,posts}=bridgeOrders[section]
    const alive=this.alive
    let slots=this.patrolLimit-alive.length
    const reserves=alive.filter(a=>!a.section || section==='fork')
    let origin
    for(const [x,d] of posts.slice(0,count)){
      const post=field.nearest(x,d)
      const start=slots>0 && trail.find(([u,v])=>{
        const pos=point(u,v)
        return field.open(u,v,.39) && distance(pos,p)>24 && !field.visible(p,pos,p.y,1.7) &&
          !this.people.some(a=>a.hp && distance(a,pos)<1.5)
      })
      let soldier
      if(start){
        soldier=this.spawnAt('enemy',...start,-1)
        soldier.yaw=bearing(soldier,post)
        slots--
      }else{
        reserves.sort((a,b)=>distance(a,post)-distance(b,post))
        soldier=reserves.shift()
        if(!soldier) break
      }
      Object.assign(soldier,{section,guardPoint:post,waypoint:null,retiring:null})
      origin??=soldier
    }
    if(origin) this.emit('patrol',origin)
  }
  withdrawSection(section){
    const {trail}=bridgeOrders[section]
    let i=0
    for(const a of this.alive){
      if(a.section!==section) continue
      a.guardPoint=a.retiring=this.field.nearest(...trail[i++])
      a.waypoint=a.target=null
    }
  }
  // Send a section from the nearest screened trail. Its orders refer to a
  // position, so breaking contact doesn't tell the patrol where Jun-seo went.
  reinforce(target,count){
    const {p,field}=this
    if(this.stage>=6) count=Math.min(count,this.patrolLimit-this.alive.length)
    if(count<=0) return false
    const hidden=patrolPosts.map(([x,d])=>field.nearest(x,d)).filter(a=>
      distance(a,p)>24 && distance(a,target)<85 && (!field.visible(p,a,p.y,1.6)||distance(a,p)>92))
    hidden.sort((a,b)=>distance(a,target)-distance(b,target))
    if(!hidden.length) return false
    const origin=hidden[this.raidNumber++%Math.min(hidden.length,2)]
    let sent=0
    for(let i=0;i<count;i++){
      const pos=field.nearest(origin.x+(i-1)*1.5,origin.d+2*(i%2))
      if(distance(pos,p)<22 || distance(pos,p)<92 && field.visible(p,pos,p.y,1.6)) continue
      const post=field.nearest(target.x+(i-1)*2,target.d+(i%2?3:-2))
      this.spawnAt('enemy',pos.x,pos.d,-1,{guardPoint:post,yaw:bearing(pos,target),flanking:true})
      sent++
    }
    if(sent) this.emit('patrol',origin)
    return sent>0
  }
  frontLine(){
    const {clock,p}=this
    if(clock>=this.nextShell && this.stage>=2 && this.stage<8){
      const pos=this.field.nearest(p.x+(this.raidNumber%2?13:-13),p.d+(this.stage>=7?-12:14))
      this.emit('blast',pos)
      this.raiseSmoke(pos)
      this.nextShell=clock+18+Math.random()*14
    }
    // From the roadblock on, the column's progress drives all reinforcements.
    if(clock<this.nextRaid || this.stage<2 || this.stage>=6) return
    // Sections sweep fixed chokepoints. Individual soldiers have to spot
    // the column or hear a local call before pursuing a moving target.
    const lane=this.route??1
    let target
    if(this.stage===2) target=(this.relay?relaySites:lanes)[lane]
    if(this.stage===3){
      const remaining=defences.filter((_,i)=>!this.posts[i])
      target=remaining[this.raidNumber%remaining.length]
    }
    if(this.stage===4) target=this.raidNumber%2?fork:lanes[lane]
    if(this.stage===5) target=this.signal?bridge:draw
    if(!target) return
    const count=this.sectionSize-1
    const reserve=this.alive.filter(a=>a.flanking && distance(a,target)>50 && !a.target)
    for(const a of reserve.slice(0,count)){
      a.guardPoint=point(target.x,target.d)
    }
    const slots=this.patrolLimit-this.alive.length
    const sent=slots>0 && this.reinforce(target,Math.min(count,slots))
    this.nextRaid=clock+(sent?18+Math.random()*7:7)
  }
  coverStation(dt){
    for(const [i,post] of this.stations.entries()){
      if(this.posts[i] || this.progress[i]>=1) continue
      const flank=defences[i]
      if(this.assaults[i] && distance(this.p,flank)<4 && !this.alive.some(a=>distance(a,flank)<6)){
        this.progress[i]=1
        this.reserve.long+=12
        this.nextRaid=Math.max(this.nextRaid,this.clock+32)
        this.noticeFor('Patrol post taken · Return to the '+['scout','patients','ford'][i])
        this.emit('ready')
        continue
      }
      if(distance(this.p,post)>14) continue
      if(!this.assaults[i]){
        this.assaults[i]=true
        this.reinforce(post,this.difficulty==='story'?2:4)
        for(const a of this.alive){
          if(a!==this.tags.runner && distance(a,defences[i])<24) a.guardPoint=point(post.x,post.d+3)
        }
      }
      const threatened=this.alive.some(a=>distance(a,post)<17 && this.field.visible(a,post) && !(a.mind?.pressure>.25))
      const rate=threatened&&!this.covering?.32:1
      this.progress[i]=Math.min(1,this.progress[i]+dt*rate/[17,26,20][i])
      if(this.progress[i]===1) this.emit('ready')
    }
  }
  signalCrossing(){
    this.signal=true
    this.emit('signal',this.tags.runner)
    this.nextRaid=this.clock
    this.noticeFor('The runner signalled the east bank')
    for(const a of this.alive){
      if(distance(a,bridge)<42) a.guardPoint=point(38,105)
    }
  }
  escortWounded(a,dt){
    const {lee,mentor}=this.tags
    const gap=distance(lee,mentor)
    if(a===lee){
      const speed=distance(lee,this.p)<12?2.4:1.75
      if(distance(lee,camp)>2.5) this.walk(lee,camp,speed,dt)
      return
    }
    // Follow single file on narrow tracks. When the shoulder opens up,
    // catch up to the outside of the injured fighter and share his stride.
    const shoulder=point(lee.x+.54*Math.cos(lee.yaw),lee.d-.54*Math.sin(lee.yaw))
    const delta=distance(mentor,shoulder)
    if(gap>1.5 || !this.field.open(shoulder.x,shoulder.d) || !this.field.visible(mentor,shoulder,.35,.35)){
      this.walk(mentor,lee,3.65,dt)
      mentor.supportWeight=lee.supportWeight=0
      return
    }
    if(delta>.001){
      const step=Math.min(1,3.65*dt/delta)
      this.field.move(mentor,(shoulder.x-mentor.x)*step,(shoulder.d-mentor.d)*step)
      mentor.walk=1
    }
    mentor.yaw=lee.yaw
    mentor.supportWeight=lee.supportWeight=clamp(1-distance(mentor,shoulder)/.32,0,1)
  }
  ai(a,dt){
    // Finish pushing off the ground before taking a step or raising a rifle.
    if(a.bandaged && a.down){
      a.down=Math.max(0,a.down-dt*.85)
      return
    }
    if(this.stage===9){
      if(a.retiring && distance(a,a.retiring)>2) this.walk(a,a.retiring,3.1,dt)
      return
    }
    if(a.retiring){
      if(distance(a,a.retiring)<2) a.retiring=null
      else if(a.stun<=0) this.walk(a,a.retiring,3.5,dt)
      return
    }
    if(this.leeStranded && a===this.tags.lee) return
    if(this.stage===8 && this.leeStranded && a===this.tags.mentor){
      const lee=this.tags.lee
      if(distance(a,lee)>3) this.walk(a,lee,3.5,dt)
      else super.ai(a,dt)
      return
    }
    if((this.stage===8 || this.stage===7 && this.rearguard && !this.leeStranded) &&
      (a===this.tags.lee || a===this.tags.mentor)){
      // An old hold order or a pursuer behind the column must not strand
      // either companion at the crossing during the last withdrawal.
      this.escortWounded(a,dt)
      return
    }
    if(this.stage===5 && a===this.tags.runner && this.runnerStarted && !this.signal){
      if(a.stun<=0) this.walk(a,bridge,4.35,dt)
      return
    }
    if(a.guardPoint && !a.target && distance(a,a.guardPoint)>8){
      if(!a.scanAt || a.scanAt<this.clock){
        a.scanAt=this.clock+.35
        super.ai(a,dt)
      }else if(a.stun<=0) this.walk(a,a.guardPoint,2.6,dt)
      return
    }
    super.ai(a,dt)
  }
  aftermath(){
    const {lee}=this.tags
    this.kind=''
    this.reload=this.swap=0
    this.valley={safe:this.evacuating.filter(a=>a.safe).length,missing:this.evacuating.filter(a=>!a.safe).length,
      savedFighter:!!this.savedFighter,route:this.route,rosterSaved:!!this.rosterSaved}
    for(const a of this.alive) a.retiring=draw
    Object.assign(lee,{down:1,wound:1,side:0,escortSide:0,target:null,support:0})
    this.tags.mentor.support=0
    this.emit('combat',false)
    this.advance(9)
    this.call(0,this.tags.mentor)
  }
  update(dt,input){
    if(this.done || !this.p.hp) return
    const {p,tags:t,stage}=this
    this.tick(dt,this.locked?{forward:0,right:0}:input)
    this.dialogue(dt)
    if(!p.hp) return
    for(const a of this.evacuating){
      if(a.safe && a.dest && distance(a,a.dest)<.25){
        a.dest=null
        a.seated=true
      }
    }
    if(stage<9){
      this.escort(dt)
      this.frontLine()
    }
    spaceActors(this)
    if(stage<=2){
      const helper=this.people.find(a=>a.support===1)
      const wounded=this.people.find(a=>a.support===-1)
      const gap=distance(helper,wounded)
      const together=clamp((.88-gap)/.32,0,1)*Math.max(0,Math.cos(helper.yaw-wounded.yaw))
      helper.supportWeight=wounded.supportWeight=together
    }
    for(const s of this.smoke){
      const age=this.clock-s.born
      s.x+=dt*.39
      s.radius=Math.min(6,age*2,(25-age)*.75)
    }
    if(this.smoke[0]?.born<this.clock-25) this.smoke.shift()
    if(this.clock>=this.nextThink){
      this.nextThink=this.clock+.15
      this.describe()
      if(this.inCombat!==this.fighting){
        this.inCombat=this.fighting
        this.emit('combat',this.inCombat)
      }
    }
    if(stage===5 && t.runner.hp && !this.signal){
      if(!this.runnerStarted && distance(p,draw)<40){
        this.runnerStarted=true
        t.runner.waypoint=null
        t.runner.target=null
        this.emit('patrol',t.runner)
      }
      if(this.runnerStarted && t.runner.stun<=0 && distance(t.runner,bridge)<2) this.signalCrossing()
    }
    if(input.interact && !input.fire && !this.vault && this.action?.time){
      const now=this.interaction()
      if(now?.title===this.action.title && now.patient===this.action.patient && now.pair===this.action.pair && now.lost===this.action.lost){
        this.hold+=dt
        if(this.hold>=now.time) this.execute(now)
      }else this.hold=0
    }else this.hold=0
    if(stage!==this.stage) return
    if(stage===1 && distance(p,fork)<6 && distance(t.lookout,fork)<6){
      t.lookout.side=1
      t.lookout.guardPoint=fork
      this.advance(2)
    }
    if(stage===2){
      const lane=lanes.findIndex(a=>distance(p,a)<8)
      if(this.route==null && lane>=0){
        this.route=lane
        this.call(1,t.lee)
        if(lane===1) this.reserve.long+=18
        if(lane===0) this.coverFire(12)
        if(lane===2) this.raiseSmoke(point(29,46))
      }
      const position=(this.relay?relaySites:lanes)[this.route]
      this.contested=false
      if(position && distance(p,position)<9){
        // Patrols close on the crossing from both shoulders. Fire that
        // pins a patrol buys the column room to pass without a wipeout.
        this.contested=!this.covering && this.people.some(a=>a.side<0 && a.hp &&
          distance(a,position)<9 && !(a.mind?.pressure>.24) && this.field.visible(a,position))
        // Only an active advance order can secure the far side early.
        if(!this.contested){
          this.lineHeld+=dt
          const pushed=this.squad.some(a=>a.command?.advance && a.command.until>this.clock &&
            a.command.d>=position.d+6 && a.d>=position.d+6 && Math.abs(a.x-position.x)<9 &&
            a.stun<=0 && (a.mind?.pressure??0)<=.42)
          if(pushed){
            this.lineHeld=this.relay?18:24
            this.noticeFor(this.relay?'Rifles through · Reach the wounded':'First line clear · Move up with the rifles')
          }
        }
        if(this.clock>=(this.nextPush??0)){
          const patrol=this.alive.filter(a=>a!==t.runner && distance(a,position)<27)
          if(patrol.length){
            const leader=patrol[Math.floor(this.clock/6)%patrol.length]
            const side=leader.x>position.x?1:-1
            leader.guardPoint=this.field.nearest(position.x+side*5,position.d-2)
          }
          this.nextPush=this.clock+6
        }
        if(!this.relay && this.lineHeld>=24){
          this.relay=true
          this.lineHeld=0
          const post=relaySites[this.route]
          for(const a of this.people){
            if(a.side===1 && a.guardPoint && distance(a,p)<20) a.guardPoint=post
          }
          this.reinforce(post,4)
          this.checkpoint()
        }else if(this.relay && this.lineHeld>=18) this.advance(3)
      }
    }
    if(stage===3){
      this.coverStation(dt)
      if(!this.warned && !this.savedFighter && distance(p,t.casualty)<8){
        this.warned=true
        this.call(4,t.casualty)
      }
      if(this.deadline && this.clock>=this.deadline){
        const index=this.posts.indexOf(false)
        for(const a of this.evacuating.slice(index*3,index*3+3)){
          a.missing=true
          a.seated=false
          a.dest=this.field.nearest(index?39:-39,82)
        }
        this.noticeFor('The last party scattered into the forest')
        this.advance(4)
      }
    }
    if(stage===4){
      const home=this.evacuating.slice(0,9).filter(a=>a.arrived||a.missing).length
      if(home===9 && this.searchFinished()) this.advance(5)
      else if(home>=5 && !this.columnHome){
        this.columnHome=true
        this.checkpoint()
      }
    }
    if(this.fireAt && !this.aidBurning && stage<9 && this.clock>=this.fireAt){
      this.aidBurning=true
      this.emit('blast',register)
      this.raiseSmoke(register)
      if(!this.rosterSaved && stage===5) this.noticeFor('The register burned · Bring the wounded home')
    }
    if(stage===7){
      const last=this.evacuating.slice(9)
      if(this.counterattack==='pincer' && this.clock>=this.reserveAt){
        this.counterattack='mill'
        this.deploySection('mill',this.sectionSize)
        this.noticeFor('Reserves coming up the mill road · Watch the ford')
      }
      // Count the completed east abutment waypoint. The leader can already
      // be west of the stream again when the last stretcher crosses.
      if(!this.crossed && last.every((a,i)=>a.arrived || this.plans[9+i][0].d<100)){
        this.crossed=true
        this.withdrawSection('draw')
        if(this.counterattack!=='flanked') this.withdrawSection('bank')
        this.reserve.long+=12
        this.noticeFor('Across the bridge · Cover the retreat along the stream')
        this.checkpoint()
      }
      if(!this.rearguard && last.every(a=>a.arrived || a.d<49)){
        this.rearguard=true
        this.withdrawSection('mill')
        this.counterattack='clear'
        this.deploySection('fork',this.signal?this.sectionSize:this.sectionSize-1)
        const strike=point(t.lee.x+3,t.lee.d+3)
        this.emit('blast',strike)
        this.raiseSmoke(strike)
        this.leeStranded=true
        Object.assign(t.lee,{wound:1,down:1,side:0,target:null,dest:null,command:null})
        this.emit('impact',t.lee)
        this.call(6,t.lee)
        this.noticeFor('Dong-wook is hit · M marks his position · Patrol at the fork')
        this.checkpoint()
      }
    }
    if(stage===7 && !this.straggler() && this.searchFinished()){
      this.advance(8)
    }
    if(stage===8 && !this.leeStranded && !t.lee.down && distance(p,camp)<6){
      if(distance(camp,t.lee)<5 && distance(camp,t.mentor)<8) this.aftermath()
    }
    if(stage===9 && !t.mentor.dest){
      const turn=bearing(t.mentor,t.lee)-t.mentor.yaw
      t.mentor.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*3))
    }
    if(stage===9 && this.complete && !input.still) kneelBeside(this,dt)
    if(stage===9 && this.complete && !this.queue.length) this.done=true
  }
  searchFinished(){
    return distance(this.p,camp)<6 || !this.evacuating.some(a=>a.missing && !a.rallied)
  }
}
