import {farewellSide,kneelBeside} from './coat.js'
import {Chapter} from './mission.js'
import {bearing,clamp,distance,point} from './field.js'
import {change,place,restoreThings,saveThings} from './objects.js'
import {restorePlayer,savePlayer} from './roster.js'
import {spaceActors} from './spacing.js'
import {routePastPlayer} from './attention.js'
import {supplies as caches} from './mountains.js'
import {ambushPhases} from './mountainAmbush.js'
import {rescuePhases} from './mountainRescue.js'
import {crossingPhases} from './mountainCrossing.js'

// Two days in one valley, told as named phases. A phase owns its own small
// record (`now`), and everything later phases care about goes in `log`. Both
// are plain data, so a checkpoint is a copy of them and of everyone's place.
export const phases=[...ambushPhases,...rescuePhases,...crossingPhases]
const order=new Map(phases.map((phase,i)=>[phase.id,i]))

export const camp=point(0,-32)
const actorKeys=['x','d','role','side','hp','yaw','down','wound','hidden','story','guardPoint','activity','seed',
  'escortSide','bandaged','seated','dest','speed','watch','released','safe','missing','arrived','retiring','rallied',
  'delay','pinned','training','support','supportWeight','name','calm','beat','leg','lantern','officer','section','follow','path','looted']

// Everything in the valley that can be built, felled or broken. Collision,
// sight, bullets, routes and the art all read the same state.
const works=[
  {id:'lane-logs',kind:'barricade',look:'logs',x:-1.2,d:45,w:5,l:.7,h:1.15,hp:9},
  {id:'lane-pine',kind:'barricade',look:'pine',x:-1,d:66.2,w:9,l:.8,h:.85,hp:Infinity,vaultable:true},
  {id:'pit-west',kind:'barricade',look:'pit',x:-19,d:50.4,w:.8,l:4.4,h:1.02,hp:Infinity,vaultable:true},
  {id:'pit-east',kind:'barricade',look:'pit',x:14.2,d:48.2,w:.8,l:3.6,h:1.02,hp:Infinity,vaultable:true},
  {id:'bridge',kind:'barricade',look:'gate',x:30,d:105,w:.48,l:5,h:1.55,hp:3}
]

export class Mountains extends Chapter {
  constructor(field,emit,save,invited,destination,difficulty='resistance'){
    super(field,5,emit,save,invited,destination)
    this.mountain=true
    this.locals=[]
    this.difficulty=difficulty
    this.canInteract=true
    this.walkAndTalk=true
    this.travelBlocked=true
    this.supplies=[true,true,true]
    this.reserve={long:difficulty==='veteran'?30:difficulty==='story'?72:48,short:27}
    this.smoke=[]
    this.dark=0
    this.nextThink=0
    this.evacuating=[]
    this.plans=[]
    this.log={jobs:[],posts:[false,false,false]}
    this.now={}
    this.things=Object.fromEntries(works.map(spec=>[spec.id,place(field,{...spec,state:'absent'})]))
    this.field.obscured=(a,b)=>this.inSmoke(a,b)
    if(save?.phase && order.has(save.phase)) this.restore(save)
    else if(save?.mountain) this.inherit(save)
    else this.enter('march')
  }
  get difficultyScale(){return this.difficulty==='veteran'?1.25:this.difficulty==='story'?.7:1}
  get phase(){return phases[this.stage]}
  get lines(){return this.chapter.scenes}
  get objective(){return this.goal}
  get parting(){return this.phase.id==='farewell'}
  // Weapons down, no reticle, no combat music.
  get quiet(){return !!this.phase.quiet}
  get atEase(){return !!this.phase.calm || this.quiet}
  get light(){return this.now.light??this.phase.light}
  get rain(){return this.now.rain??this.phase.rain??0}
  get farewellSide(){return this.parting && farewellSide(this)}
  get near(){return this.action!=null}
  get holdDuration(){return this.action?.time||1}
  get treating(){return this.hold && this.action?.patient && this.tags[this.action.patient]}
  get fighting(){return !this.quiet && this.people.some(a=>a.side<0 && a.hp && !a.calm && !a.retiring && distance(a,this.p)<42)}
  get patrolLimit(){return this.difficulty==='veteran'?18:this.difficulty==='story'?12:15}
  get sectionSize(){return this.difficulty==='veteran'?5:this.difficulty==='story'?3:4}
  get choosing(){return !!this.choices}
  get choices(){return this.queue.length?null:this.phase.choices?.(this)}
  get choiceText(){return this.choices?.map((text,i)=>'['+(i+1)+']  '+text).join('        ')}
  pick(i){
    if(!this.choices?.[i]) return
    this.phase.pick(this,i)
    this.describe()
  }
  actorFor(name){
    const t=this.tags
    if(name==='Fighter') return this.voice??t.casualty
    return {'Dong-wook':t.lee,'Seong-ho':t.mentor,'Baek Chun-sam':t.lookout,'Man-su':t.manSu,'Deok-jae':t.deokJae,
      'Nam-il':t.namIl,'Chil-bok':t.boy,Woman:t.woman,Ferryman:t.ferryman,Soldier:t.lanternman}[name]
  }
  skip(){
    this.queue.shift()
    this.lineTime=this.voiceWait=0
    if(!this.parting || !this.complete) return
    if(this.queue.length===4) this.coveredAt=this.clock
    if(this.queue.length===1) this.tags.lee.hp=0
  }
  skipExchange(){while(this.queue.length) this.skip()}
  talk(...keys){for(const key of keys) if(this.lines[key]) this.say(this.lines[key])}
  // Urgent words cut across small talk.
  shout(key){
    this.queue.length=0
    this.talk(key)
  }

  // ---- phases and checkpoints
  enter(id){
    this.stage=order.get(id)
    this.now={began:this.clock}
    this.hold=0
    this.action=this.goal=null
    this.choicesAt=null
    this.phase.enter(this)
    this.armed()
    this.think()
    this.checkpoint()
  }
  next(){this.enter(phases[this.stage+1].id)}
  get age(){return this.clock-this.now.began}
  armed(){
    if(this.quiet || this.now.empty) this.kind=''
    else if(!this.kind) this.kind='long'
  }
  checkpoint(){
    const index=a=>this.people.indexOf(a)
    const {x,d,yaw,pitch}=this.p
    // `stage` keeps its old range, so older menus still accept the save.
    this.emit('save',structuredClone({
      index:5,mountain:true,version:2,phase:this.phase.id,stage:Math.min(9,this.stage),pose:[x,d,yaw,pitch],
      invited:[...this.invited],destination:this.destination,raid:this.raid,valley:this.valley,
      player:savePlayer(this),log:this.log,now:this.now,clock:this.clock,supplies:this.supplies,smoke:this.smoke,
      shots:this.shots,hits:this.hits,resupply:this.resupply,supportReady:this.supportReady,
      plans:this.plans,evacuees:this.evacuating.map(index),things:saveThings(this.field),lean:index(this.lean),
      tags:Object.fromEntries(Object.entries(this.tags).filter(([,a])=>index(a)>=0).map(([name,a])=>[name,index(a)])),
      roster:this.people.map(a=>Object.fromEntries(actorKeys.filter(k=>a[k]!=null && a[k]!==false).map(k=>[k,a[k]])))
    }))
  }
  restore(save){
    const {roster,tags,evacuees,player,things,...rest}=structuredClone(save)
    this.stage=order.get(save.phase)
    for(const key of ['log','now','clock','supplies','smoke','shots','hits','resupply','supportReady','plans','valley','raid']){
      if(rest[key]!==undefined) this[key]=rest[key]
    }
    for(const record of roster){
      const a=this.add(record.role,record.x,record.d,record.side)
      Object.assign(a,record)
      if(!a.hp) a.down=1
      a.cooldown=2.6+Math.random()*1.4
    }
    for(const [key,index] of Object.entries(tags)) this.tags[key]=this.people[index]
    this.evacuating=evacuees.map(i=>this.people[i])
    if(rest.lean>=0) this.lean=this.people[rest.lean]
    restoreThings(this.field,things)
    restorePlayer(this,player)
    this.kind=player.kind||''
    this.armed()
    // Give a retry time to get behind something before the first shot.
    if(this.fighting) this.coverFire(5)
    this.phase.restore?.(this)
    this.think()
    this.checkpoint()
  }
  // Saves from before the valley was told as two days. Keep who was already
  // saved or lost, and start the nearest phase from its beginning.
  inherit(save){
    const old=save.state??{},{log}=this
    const id=['march','march','march','wounded','withdraw','draw','bridge','crossing','carry','farewell'][save.stage]??'march'
    this.party()
    save.evacuees?.forEach((n,i)=>{
      const was=save.roster?.[n],a=this.evacuating[i]
      if(!was || !a) return
      if(was.safe) this.home(a,i)
      else if(was.missing && id!=='march') Object.assign(a,{missing:true,hidden:true})
    })
    log.posts=[0,1,2].map(i=>!!old.posts?.[i])
    log.bank=old.route===2?2:0
    log.jobs=['pit','logs']
    log.register=old.rosterSaved?'saved':old.aidBurning?'burnt':undefined
    log.gathered=old.gathered?.slice()
    if(old.savedFighter) this.home(this.evacuating[0],0)
    if(old.reserve) this.reserve={long:Math.max(24,old.reserve.long|0),short:Math.max(9,old.reserve.short|0)}
    this.cold=true
    this.enter(id)
  }

  // ---- people
  spawnAt(role,x,d,side=0,props={}){
    const pos=this.field.nearest(x,d)
    return Object.assign(this.add(role,pos.x,pos.d,side),props)
  }
  // The one place a named person comes from. Anyone already in the valley
  // stays where they are, so a phase can ask for them again safely.
  person(name,role,x,d,side=0,props={}){
    const {tags}=this
    if(!this.people.includes(tags[name])) tags[name]=this.spawnAt(role,x,d,side,{story:true,...props})
    return tags[name]
  }
  // Move someone while the screen is dark, or when nobody could have seen it.
  put(a,x,d,props={}){
    if(!a) return
    const pos=this.field.nearest(x,d)
    return Object.assign(a,{x:pos.x,d:pos.d,hidden:false,dest:null,path:null,guardPoint:null,waypoint:null,command:null,
      target:null,seated:false,follow:false,retiring:null,duck:0},props)
  }
  drop(filter){
    for(let i=this.people.length-1;i>=0;i--){
      const a=this.people[i]
      if(!filter(a)) continue
      if(this.evacuating.includes(a)) a.hidden=true
      else this.people.splice(i,1)
    }
    for(const [name,a] of Object.entries(this.tags)) if(!this.people.includes(a)) delete this.tags[name]
  }
  company(){
    this.person('lee','lee',1.6,-29.6,1,{escortSide:1})
    this.person('mentor','mentor',-1.4,-27.4,1)
    this.person('lookout','ally',2,5.4,1,{activity:'hunter',seed:12})
    for(let i=0;i<4;i++) this.person('r'+i,'ally',[-3.4,-5.2,4.4,-2.2][i],[-30,-32,-33,-35][i],1)
  }
  // Whoever came home from the raid is here because of it. Nothing is said
  // about anyone the player has no answer for. The outcome can arrive after
  // the chapter was built, so ask again until it is known.
  friends(){
    const {raid,log}=this
    if(!raid || log.friends) return
    log.friends=true
    const {x,d}=this.p
    if(raid.manSu==='home') this.person('manSu','man',x+4,d-2,0,{seed:31})
    if(raid.deokJae==='home') this.person('deokJae','man',5.2,-34,0,{seed:19,seated:true,wound:1,bandaged:true})
    if(raid.namIl==='fighting') this.person('namIl','ally',x-3,d-2,1,{seed:23})
  }
  // One strip of cloth per piece of ground, in the colour of whoever holds it.
  flag(id,side){(this.log.flags??={})[id]=side}
  // Nine wounded at three places and four more far up the draw.
  party(){
    if(this.evacuating.length) return
    const add=(role,x,d,props)=>this.evacuating.push(this.spawnAt(role,x,d,0,{story:true,watch:true,seated:true,...props}))
    add('ally',-30,75,{wound:1,down:1,seated:false,name:'서기태'})
    add('ally',-32.4,77,{wound:1})
    add('man',-31.6,73.6,{})
    add('woman',-10,78,{})
    add('ally',-10.6,80,{wound:1})
    add('man',-9.4,81.6,{wound:1})
    add('man',38,75.4,{})
    add('woman',39.4,77.2,{})
    add('ally',39.6,74,{wound:1})
    add('ally',-31,104.4,{wound:1})
    add('ally',-29.2,105.6,{wound:1})
    add('ally',20.8,122.6,{wound:1})
    add('ally',19.2,121.6,{wound:1,name:'박칠복'})
    Object.assign(this.tags,{casualty:this.evacuating[0],woman:this.evacuating[3],ferryman:this.evacuating[6],boy:this.evacuating[12]})
  }
  // Someone reached the camp. They sit by the shelters from here on.
  home(a,i=this.evacuating.indexOf(a)){
    this.put(a,(i%5-2)*2.3,-35-Math.floor(i/5)*2,{safe:true,arrived:true,released:true,missing:false,pinned:false,
      seated:true,down:0,bandaged:a.wound>0})
  }
  soldiers(places,props={}){
    const room=this.patrolLimit+3-this.alive.length
    return places.slice(0,Math.max(0,room)).map(([x,d],i)=>this.spawnAt('enemy',x,d,-1,
      {yaw:Math.PI,cooldown:1.5+Math.random(),...(typeof props==='function'?props(i):structuredClone(props))}))
  }
  // Nobody appears in front of the player. Take the first screened spot.
  screened(places,least=26){
    const {p,field}=this
    return places.filter(([x,d])=>{
      const pos=point(x,d)
      return distance(pos,p)>least && (distance(pos,p)>78 || !field.visible(p,pos,p.y,1.7)) &&
        !this.people.some(a=>a.hp && !a.hidden && distance(a,pos)<1.2)
    })
  }

  // ---- shared world state
  build(id,state='whole'){
    const thing=this.things[id]
    if(state==='whole') thing.hp=works.find(work=>work.id===id).hp
    change(this,thing,state,this.p)
  }
  sceneryHit(end,impact,shooter=this.p){
    super.sceneryHit(end,impact,shooter)
    const thing=impact.block?.thing
    if(thing) this.phase.struck?.(this,thing,shooter)
  }
  raiseSmoke(pos){this.smoke.push({x:pos.x,d:pos.d,born:this.clock})}
  inSmoke(a,b){
    const dx=b.x-a.x,dd=b.d-a.d,length=dx*dx+dd*dd
    if(length<25) return false
    return this.smoke.some(s=>{
      const t=clamp(((s.x-a.x)*dx+(s.d-a.d)*dd)/length,0,1)
      return Math.hypot(s.x-a.x-t*dx,s.d-a.d-t*dd)<s.radius
    })
  }
  noticeFor(text,seconds=4){
    this.notice=text
    this.noticeUntil=this.clock+seconds
  }
  // Fade out, do something nobody should see, fade back in.
  fade(act){
    if(!this.veil) this.veil={act,at:this.clock}
  }
  curtain(dt){
    const {veil}=this
    if(veil?.act){
      this.dark=Math.min(1,this.dark+dt/1.1)
      if(this.dark<1) return
      this.veil={act:null,at:this.clock}
      veil.act()
    }else if(veil && this.clock-veil.at<.9) return
    else{
      this.veil=null
      this.dark=Math.max(0,this.dark-dt/1.2)
    }
  }

  // ---- orders and prompts
  mark(at,title,hint='',event){
    this.goal={x:at.x,d:at.d,title,event}
    this.hint=hint
  }
  describe(){
    // Keep the farewell objective stable while F is timing this exchange.
    if(this.goal?.event==='goodbye' && this.complete) return
    this.phase.describe(this)
    if(this.noticeUntil>this.clock) this.hint=this.notice
    if(!this.hold) this.action=this.interaction()
  }
  think(){
    this.friends()
    this.describe()
    this.nextThink=this.clock+.15
    if(this.inCombat===this.fighting) return
    this.inCombat=this.fighting
    this.emit('combat',this.inCombat)
  }
  beside(a,r=2.2){
    return !!a && a.hp>0 && !a.hidden && distance(a,this.p)<r && this.field.visible(this.p,a,this.p.y,a.down?.35:.8)
  }
  at(pos,r=2.4){return distance(pos,this.p)<r}
  interaction(){
    if(this.veil || this.locked) return
    const own=this.phase.action?.(this)
    if(own || this.quiet || this.phase.calm) return own
    const {p}=this
    const lost=this.evacuating.find(a=>a.missing && !a.rallied && !a.hidden && this.beside(a,3))
    if(lost) return {title:'Call the scattered party together',time:1.1,lost:true}
    const patient=this.evacuating.find(a=>a.wound && a.released && !a.bandaged && !a.arrived && this.beside(a,2))
    if(patient) return {title:'Dress the wound so they can walk faster',time:2,dress:this.evacuating.indexOf(patient)}
    const cache=caches.findIndex((a,i)=>this.supplies[i] && distance(a,p)<2.5)
    if(cache>=0) return {title:'Take cartridges',cache}
    if(this.reserve.long>=15) return
    if(this.fallen()) return {title:'Recover rifle rounds',loot:true}
    if(this.reserve.long===0 && !this.ammo.long && this.clock>=(this.resupply||0) && this.beside(this.tags.mentor,3))
      return {title:'Ask Seong-ho for his spare clip',share:true}
  }
  fallen(){return this.people.find(a=>a.role==='enemy' && !a.hp && !a.looted && distance(a,this.p)<2)}
  interact(){
    if(this.choosing) return
    this.action=this.interaction()
    if(this.action && !this.action.time) this.execute(this.action)
  }
  execute(action){
    this.action=null
    this.hold=0
    if(action.cache!=null || action.loot){
      if(action.loot) this.fallen().looted=true
      else this.supplies[action.cache]=false
      this.reserve.long+=action.loot?6:24
      this.reserve.short+=action.loot?0:9
      this.emit('ready')
    }else if(action.share){
      this.reserve.long+=6
      this.resupply=this.clock+40
      this.emit('ready')
    }else if(action.dress!=null){
      Object.assign(this.evacuating[action.dress],{wound:0,bandaged:true})
      this.emit('ready')
    }else if(action.lost) this.rallyParty()
    else this.phase.use(this,action)
    this.think()
  }
  holdAction(dt,input){
    if(input.interact && !input.fire && !this.vault && this.action?.time){
      const now=this.interaction()
      if(now?.title===this.action.title){
        this.hold+=dt
        if(this.hold>=now.time) this.execute(now)
      }else this.hold=0
    }else this.hold=0
  }

  // ---- getting the wounded home
  // A second separation is final, so a stranded party can't block the way.
  rallyParty(){
    for(const [i,a] of this.evacuating.entries()){
      if(!a.missing || a.rallied || a.hidden || distance(a,this.p)>13) continue
      Object.assign(a,{rallied:true,missing:false,seated:false,arrived:false,delay:0,pinned:false,waypoint:null,dest:null})
      if(!this.plans[i]?.length) this.release([i])
      a.released=true
    }
    this.emit('whistle',this.p)
    this.coverFire(5)
    this.noticeFor('Together again · Stay close on the way back')
    this.checkpoint()
  }
  // Give people their own way home. Spread the files a little.
  release(who,via=[]){
    for(const [n,i] of who.entries()){
      const a=this.evacuating[i]
      if(!a || a.safe) continue
      Object.assign(a,{released:true,seated:false,missing:false,follow:false,dest:null,waypoint:null,setOff:this.clock+n*1.2,watch:false})
      this.plans[i]=[...via,point(0,8)].map(pos=>this.field.nearest(pos.x+(i%3-1)*1.2,pos.d))
      this.plans[i].push(this.field.nearest((i%5-2)*2.3,-33-Math.floor(i/5)*2))
    }
  }
  get travelling(){return this.evacuating.filter(a=>a.released && !a.arrived && !a.missing)}
  scatter(a){
    Object.assign(a,{missing:true,seated:false,pinned:false,follow:false})
    a.dest=this.field.nearest(a.x<14?-39:42,clamp(a.d,60,84))
    a.speed=2.5
  }
  escort(dt){
    for(const [i,a] of this.evacuating.entries()){
      if(!a.released || a.arrived || a.missing || a.setOff>this.clock || a===this.lean) continue
      if(this.hold && this.action?.dress===i){
        a.dest=null
        continue
      }
      const path=this.plans[i]
      if(!path) continue
      const sheltered=path.length===1 && distance(a,camp)<6
      if(!path.length || sheltered || distance(a,path[0])<(path.length===1?3.6:2.4)){
        path.shift()
        a.waypoint=null
        if(!path.length){
          a.safe=a.arrived=true
          a.dest=this.field.nearest((i%5-2)*2.3,-34-Math.floor(i/5)*2.2)
          a.speed=1.3
          continue
        }
      }
      const helper=distance(this.p,a)<8
      const exposed=this.people.some(b=>b.hp && b.side<0 && !b.calm && !b.retiring && distance(b,a)<14 &&
        !(b.mind?.pressure>.25) && this.field.visible(b,a))
      a.pinned=exposed && !helper && !(this.covering && distance(this.p,a)<36)
      if(a.pinned){
        a.dest=null
        a.duckUntil=this.clock+.7
        a.delay=(a.delay||0)+dt
        if(a.delay>28){
          this.scatter(a)
          this.noticeFor('Cut off · Someone ran for the trees')
        }
        continue
      }
      a.delay=0
      a.speed=(a.wound&&!a.bandaged?.98:a.wound?1.2:1.42)*(helper?1.3:1)*(this.tags.manSu && a.wound?1.12:1)
      a.dest=path[0]
      this.unstick(a,i)
      if(distance(this.p,a)<2) routePastPlayer(this,a,a.dest)
    }
  }
  // A stationary bystander at the start of a narrow path can pin a party.
  // Go around their shoulder and resume the same path.
  unstick(a,i){
    if(!a.lastStep || distance(a,a.lastStep)>.65){
      a.lastStep=point(a.x,a.d)
      a.lastMoved=this.clock
      return
    }
    if(this.clock-a.lastMoved<=2) return
    const sign=(i+Math.floor(this.clock/2))%2?1:-1
    for(const side of [sign,-sign]){
      const around=point(a.x+1.65*side,a.d-.95)
      if(!this.field.open(around.x,around.d) || !this.field.visible(a,around,.2,.2,.34)) continue
      a.waypoint=around
      a.pathTime=this.clock+1.7
      break
    }
    a.lastMoved=this.clock
  }
  // People told to stay behind Jun-seo stop when he stops and go to ground
  // when he does.
  shepherd(){
    let last=this.p
    for(const a of this.people){
      if(!a.follow || !a.hp || a.down) continue
      const gap=distance(a,last)
      const low=this.p.crouch>.6 && this.p.speed<1.2
      if(gap>(a.dest?1.9:3)){
        a.dest=point(last.x,last.d)
        a.speed=clamp(1.3+(gap-2)*.4,1.3,a.wound&&!a.bandaged?2:3)
      }else a.dest=null
      if(low && !a.dest) a.duckUntil=this.clock+.4
      last=a
    }
  }
  // One arm over the shoulder. The weight is in the slower step, the missing
  // rifle and in how close he is.
  support(a){
    this.lean=a
    this.p.support=1
    Object.assign(a,{support:-1,supportWeight:1,down:0,seated:false,dest:null,path:null,guardPoint:null,follow:false,command:null})
    if(this.kind==='long'){
      this.kind='short'
      this.reload=this.swap=0
    }
  }
  lower(props={}){
    const a=this.lean
    if(!a) return
    this.lean=null
    this.p.support=0
    Object.assign(a,{support:0,supportWeight:0,...props})
    if(this.kind==='short') this.kind='long'
    return a
  }
  carryAlong(dt){
    const a=this.lean,{p}=this
    if(!a) return
    const spot=point(p.x-.6*Math.cos(p.yaw)+.16*Math.sin(p.yaw),p.d+.6*Math.sin(p.yaw)+.16*Math.cos(p.yaw))
    const dx=spot.x-a.x,dd=spot.d-a.d,gap=Math.hypot(dx,dd)
    const step=Math.min(1,dt*7*Math.max(1,gap))
    this.field.move(a,dx*step,dd*step)
    // Pulled around a corner or through a gap, he ends up behind instead.
    if(gap>1.5) Object.assign(a,point(p.x-.5*Math.sin(p.yaw),p.d-.5*Math.cos(p.yaw)))
    a.yaw=p.yaw
    a.walk=p.walk
  }

  // ---- the enemy
  // Before the alarm, soldiers walk a beat and look about them. They notice
  // a standing or running man long before one lying low.
  unseenBy(enemy){return !!enemy.calm}
  noticing(dt){
    const {p,field}=this
    let most=0
    for(const a of this.people){
      if(a.side>=0 || !a.calm || !a.hp) continue
      const range=distance(a,p)
      const low=p.crouch>.65?.52:1
      const reach=(a.lantern?15:11.5)*low*(1+.35*p.sprint)*(this.phase.dusk??1)
      const facing=Math.cos(bearing(a,p)-a.yaw)
      let rate=-.45
      if(range<reach && (facing>.15 || range<2.2) && field.exposedPlayer(a,p)) rate=1/(.35+range*.1*(low<1?1.5:1))
      else if(p.speed>4 && range<9) rate=.7
      const body=!a.found && this.people.find(b=>b.side<0 && !b.hp && distance(a,b)<7 && field.visible(a,b,1.5,.4))
      if(body) rate=Math.max(rate,.8)
      a.wary=clamp((a.wary||0)+rate*dt*this.difficultyScale,0,1)
      most=Math.max(most,a.wary)
      if(a.wary>=1) this.alarm(a)
    }
    this.wary=most
  }
  alarm(source,range=48){
    if(!this.people.some(a=>a.calm)) return
    for(const a of this.people){
      if(!a.calm || distance(a,source)>range) continue
      Object.assign(a,{calm:false,beat:null,path:null,wary:0,cooldown:Math.max(a.cooldown,1.1+Math.random()*.8)})
      if(!a.officer && a!==source) a.guardPoint=null
      a.rally=point(this.p.x,this.p.d)
    }
    this.emit('patrol',source)
    this.phase.alarmed?.(this,source)
  }
  switch(){if(!this.lean) super.switch()}
  fire(){
    if(this.veil || this.locked) return
    const before=this.shots
    super.fire()
    if(this.shots===before) return
    this.phase.fired?.(this)
    if(this.people.some(a=>a.calm && distance(a,this.p)<60)) this.alarm(this.p,60)
  }
  damage(a,amount,at,shooter){
    // The first aimed volley of a prepared ambush is not a snap shot.
    if(shooter?.side>0 && shooter!==this.p && this.clock<this.volleyUntil && !shooter.volleyed){
      shooter.volleyed=true
      amount=110
    }
    super.damage(a,amount,at,shooter)
    if(a.side<0 && !a.hp) this.phase.felled?.(this,a)
  }
  // Walk a list of points, then stop, repeat it, or leave the valley.
  tread(a,dt,speed){
    if(a.pause>this.clock){
      a.yaw+=Math.sin(this.clock*1.1+a.seed)*dt*.55
      return
    }
    const [x,d,wait]=a.path[0]
    if(Math.hypot(x-a.x,d-a.d)<.7){
      const done=a.path.shift()
      if(a.beat) a.path.push(done)
      if(wait) a.pause=this.clock+wait
      a.waypoint=null
      return
    }
    this.walk(a,point(x,d),speed,dt)
  }
  retire(a,dest,stagger=1.6){
    a.retiring=this.field.nearest(dest.x+(Math.random()-.5)*5,dest.d)
    a.path=a.guardPoint=a.waypoint=a.target=a.dest=null
    a.leaving=this.clock+Math.random()*stagger
  }
  rout(dest,filter=()=>true){
    for(const a of this.alive) if(!a.calm && filter(a)) this.retire(a,dest)
  }
  // Out of sight and out of the fight.
  sweep(){
    for(const a of [...this.people]){
      if(a.side>=0 || !a.hp || !a.retiring || distance(a,a.retiring)>3) continue
      if(distance(a,this.p)<34 && this.field.visible(this.p,a,this.p.y,1.5)) continue
      this.people.splice(this.people.indexOf(a),1)
    }
  }
  ai(a,dt){
    // Finish pushing off the ground before taking a step or raising a rifle.
    if(a.down){
      if(a.bandaged && !a.lying) a.down=Math.max(0,a.down-dt*.85)
      return
    }
    if(a===this.lean) return
    if(a.stun>0) return
    if(a.path?.length) return this.tread(a,dt,a.speed||1.6)
    if(a.dest){
      if(distance(a,a.dest)<.5) a.dest=null
      else this.walk(a,a.dest,a.speed||3,dt)
      return
    }
    if(a.retiring){
      if(a.leaving>this.clock) return super.ai(a,dt)
      if(distance(a,a.retiring)>1.5) this.walk(a,a.retiring,4.1,dt)
      return
    }
    if(a.side<0 && a.calm){
      if(a.watching) a.yaw+=clamp(Math.sin(a.watching-a.yaw),-1,1)*dt*2
      else a.yaw+=Math.sin(this.clock*.7+a.seed)*dt*.5
      return
    }
    if(this.quiet) return this.attend(a,dt)
    if(a.side>0 && this.waiting) return this.lieLow(a,dt)
    if(a.guardPoint && !a.target && distance(a,a.guardPoint)>8){
      if(!a.scanAt || a.scanAt<this.clock){
        a.scanAt=this.clock+.35
        super.ai(a,dt)
      }else this.walk(a,a.guardPoint,a.side<0?3:3.8,dt)
      return
    }
    super.ai(a,dt)
  }
  // Allies who are hiding with him: near, low, and not shooting.
  get waiting(){return !!(this.now.waiting??this.phase.waiting)}
  lieLow(a,dt){
    const {p}=this
    const post=a.guardPoint
    const gap=distance(a,post||p)
    if(post?gap>.6:gap>(a.near??2.6)){
      const goal=post||point(p.x+(a.escortSide||1)*1.3*Math.cos(p.yaw)-1.2*Math.sin(p.yaw),p.d-(a.escortSide||1)*1.3*Math.sin(p.yaw)-1.2*Math.cos(p.yaw))
      this.walk(a,!post && !this.field.open(goal.x,goal.d)?p:goal,post?2.6:clamp(1.8+gap*.55,2,5.2),dt)
      a.duck=Math.max(0,(a.duck||0)-dt*3)
    }else{
      const low=this.now.upright?0:.85
      a.duck=(a.duck||0)+(low-(a.duck||0))*(1-Math.exp(-dt*5))
      const turn=bearing(a,this.now.look??p)-a.yaw
      a.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*2.4))
    }
  }
  attend(a,dt){
    const turn=bearing(a,this.now.look??this.p)-a.yaw
    a.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*3))
    a.duck=0
  }
  // He keeps an eye on how many rounds Jun-seo has left.
  spareClip(){
    const {lee}=this.tags
    if(this.quiet || this.waiting || !lee || lee.down || lee===this.lean || !this.fighting) return
    if(this.ammo.long+this.reserve.long>9 || this.clock<(this.log.clipAt??0) || distance(lee,this.p)>9) return
    this.log.clipAt=this.clock+50
    this.reserve.long+=10
    this.emit('ready')
    this.talk('clip')
    this.noticeFor('Dong-wook threw you ten rounds')
  }

  update(dt,input){
    if(this.done || !this.p.hp) return
    const {phase}=this
    const still=this.locked || this.veil
    if(still) input={...input,forward:0,right:0,jump:false,interact:false,fire:false}
    if(this.lean) input={...input,run:false,jump:false,pace:.5}
    else if(this.now.pace) input={...input,run:false,jump:false,pace:this.now.pace}
    this.tick(dt,input)
    this.dialogue(dt)
    this.curtain(dt)
    if(!this.p.hp) return
    for(const a of this.evacuating){
      if(a.safe && a.dest && distance(a,a.dest)<.25){
        a.dest=null
        a.seated=true
      }
    }
    this.carryAlong(dt)
    this.shepherd()
    this.escort(dt)
    this.noticing(dt)
    this.spareClip()
    this.sweep()
    spaceActors(this)
    for(const s of this.smoke){
      const age=this.clock-s.born
      s.x+=dt*.39
      s.radius=Math.min(6,age*2,(25-age)*.75)
    }
    if(this.smoke[0]?.born<this.clock-25) this.smoke.shift()
    if(this.clock>=this.nextThink) this.think()
    this.holdAction(dt,input)
    if(phase!==this.phase) return
    if(!this.veil) phase.update?.(this,dt,input)
    if(phase===this.phase) this.armed()
    if(this.parting && this.complete && !input.still) kneelBeside(this,dt)
  }
}
