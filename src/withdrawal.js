import {workFor} from './handWork.js'
import {farewellSide,kneelBeside} from './coat.js'
import {Chapter} from './mission.js'
import {arrive,inView} from './arrivals.js'
import {bearing,clamp,distance,point} from './field.js'
import {alarm,noticing,tread} from './lanterns.js'
import {along,stepMarch} from './march.js'
import {change,place,restoreThings,saveThings} from './objects.js'
import {restorePlayer,savePlayer} from './roster.js'
import {spaceActors} from './spacing.js'
import {bounds,supplies as caches} from './mountains.js'
import {dress} from './mountainProps.js'
import {hollowPhases} from './mountainHollow.js'
import {narrowsPhases} from './mountainNarrows.js'
import {crossingPhases} from './mountainCrossing.js'
import {partingPhases} from './mountainParting.js'
import {tags as riflemen} from './riflemen.js'
import {called} from './squadNames.js'
import {restoreGuns,saveGuns} from './machineGun.js'

// One day and a night on the way north, told as named phases on ground nobody
// walks twice. A phase keeps its own small record (`now`). What later phases
// care about goes in `log`. Both are plain data, so a checkpoint is a copy of
// them and of where everybody stands.
export const phases=[...hollowPhases,...narrowsPhases,...crossingPhases,...partingPhases]
const order=new Map(phases.map((phase,i)=>[phase.id,i]))

const kept=new Set(['grandmother','dol','manSu','deokJae'])
const actorKeys=['tag','role','side','x','d','hp','yaw','down','wound','hidden','story','vital','downed','guardPoint','rally','exit',
  'unit','retreating','fled','activity','seed','escortSide','bandaged','seated','dest','speed','watch','support','supportWeight',
  'name','calm','beat','training','heel','watching','bowl','shot','lantern','path','waitFor','leaves','looted','blood','who','spent','borne','bears','lying','look','perch','held','waits','grenades']

// Everything on the way that can be built, felled or broken. Collision, sight,
// bullets, routes and the art all read the same state.
const works=[
  {id:'logs',kind:'barricade',look:'logs',x:0,d:121.6,w:6.4,l:.8,h:1.02,hp:Infinity,vaultable:true},
  {id:'pine',kind:'barricade',look:'pine',x:-.6,d:111.4,w:9.6,l:.8,h:.85,hp:Infinity,vaultable:true},
  {id:'pit-west',kind:'barricade',look:'bank',x:-17.6,d:125.5,w:3.8,l:.9,h:1.02,hp:Infinity,vaultable:true},
  {id:'pit-east',kind:'barricade',look:'bank',x:17.5,d:125.2,w:3.8,l:.9,h:1.02,hp:Infinity,vaultable:true},
  {id:'bank',kind:'barricade',look:'bank',x:0,d:128.6,w:7.4,l:.9,h:1.02,hp:Infinity,vaultable:true},
  {id:'timbers',kind:'barricade',look:'gate',x:30,d:226,w:.6,l:5,h:1.5,hp:9},
  // Knocked down behind the last man. The gap stops everybody.
  {id:'gap',kind:'barricade',look:'gap',x:30,d:226,w:9,l:5.4,h:.5,hp:Infinity}
]
const skies={rainy:{night:0,dawn:0},dusk:{night:.42,dawn:0},nightfall:{night:.64,dawn:0},night:{night:.88,dawn:0},predawn:{night:.72,dawn:.45},dawn:{night:.1,dawn:.8},sunup:{night:0,dawn:.3},evening:{night:.36,dawn:.1},morning:{night:0,dawn:.42}}
export const fighters=['lee','mentor','lookout','haeSu','giTae','chilBok','sunDal']
export const guests=['manSu','deokJae','namIl']

// How often this save has been loaded without getting any further.
let tries={}
export class Mountains extends Chapter {
  constructor(field,emit,save,invited,destination,difficulty='resistance'){
    super(field,5,emit,save,invited,destination)
    this.mountain=true
    this.locals=[]
    this.difficulty=difficulty
    this.canInteract=true
    this.walkAndTalk=true
    this.supplies=caches.map(()=>true)
    this.reserve={long:difficulty==='veteran'?30:difficulty==='story'?72:48,short:27}
    this.dark=0
    this.nextThink=0
    this.log={jobs:[]}
    this.now={}
    this.shells=[]
    this.things=Object.fromEntries(works.map(spec=>[spec.id,place(field,{...spec,staged:true,state:spec.id==='timbers'?'whole':'absent'})]))
    if(save?.version>=2 && order.has(save.phase)) this.restore(save)
    else if(save?.mountain && !save.fresh) this.inherit(save)
    else this.enter('wade')
  }
  get difficultyScale(){return this.difficulty==='veteran'?1.25:this.difficulty==='story'?.7:1}
  // How far off the riflemen on each side shoot. Frightened men shoot wide.
  get drill(){return this.now.drill??1}
  get scatter(){return this.now.scatter??1}
  get phase(){return phases[this.stage]}
  get lines(){return this.chapter.scenes}
  get objective(){return this.goal}
  get parting(){return this.phase.id==='farewell'}
  // Weapons down, no reticle, no combat music.
  get quiet(){return !!this.phase.quiet}
  get atEase(){return !!(this.now.ease??this.phase.calm) || this.quiet}
  get light(){return this.now.light??this.phase.light}
  get rain(){return this.now.rain??this.phase.rain??0}
  get farewellSide(){return this.parting && this.tags.lee && farewellSide(this)}
  // It stays over him for as long as anybody is with him.
  get laidSide(){return this.phase.id==='name' && this.log.coat?this.coatSide??1:0}
  get locked(){return !!this.lesson}
  get near(){return this.action!=null}
  // Whoever has the other handle of what he is carrying.
  get pair(){return this.tags[this.now.pair]}
  get holdDuration(){return this.action?.time||1}
  get treating(){return this.hold && this.action?.patient && this.tags[this.action.patient]}
  get fighting(){
    return !this.quiet && this.people.some(a=>a.side<0 && a.hp && !a.calm && !a.retreating && !a.fled && !a.held && distance(a,this.p)<62)
  }
  // How far the evening, or the morning, has come.
  get sky(){return skies[this.light]??skies.rainy}
  // Dust and smoke stay where a shell came down.
  get smoke(){return this.shells.filter(s=>s.burst).map(({x,d,at})=>({x,d,radius:Math.max(0,2.4*(1-(this.clock-at)/8))}))}
  // Things worth walking to, when there is more than one of them.
  get waypoints(){return this.phase.ways?.(this)??null}
  actorFor(name){
    const t=this.tags
    return {'Dong-wook':t.lee,'Seong-ho':t.mentor,'Baek':t.lookout,'Hae-su':t.haeSu,'Gi-tae':t.giTae,'Chil-bok':t.chilBok,
      'Sun-dal':t.sunDal,'Man-su':t.manSu,'Deok-jae':t.deokJae,'Nam-il':t.namIl,Grandmother:t.grandmother,Chan:t.dol,'Tae-sik':t.taesik,Officer:t.officer,
      Villager:t.v0,Soldier:this.voice}[name]
  }

  // ---- talk
  // The dead and the absent take their lines with them.
  // What was said and done at the noodle stall changes how some of it goes.
  told(key){
    for(const [deed,ending] of [['noOnion','Onion'],['takings','Sold']]) if(this.deeds.has(deed) && this.lines[key+ending]) return key+ending
    return key
  }
  talk(...keys){
    for(const key of keys) for(const line of this.lines[this.told(key)]){
      const name=line.split('|')[0],a=this.actorFor(name)
      if(name==='Jun-seo' || a?.hp && !a.hidden) this.say([line])
    }
  }
  // Urgent words cut across small talk.
  shout(key){
    if(!this.once(key)) return
    this.queue.length=0
    this.talk(key)
  }
  once(key){
    const {did}=this.now
    if(did.includes(key)) return false
    did.push(key)
    return true
  }
  // Things said on the way, each at its own place on the path, never two at once.
  chat(list){
    const at=this.now.march?.at??0
    const next=list.find(([metres,key])=>at>=metres && !this.now.did.includes(key))
    if(next && !this.queue.length && this.once(next[1])) this.talk(next[1])
  }
  skip(){
    this.queue.shift()
    this.lineTime=this.voiceWait=0
    if(this.parting && this.coveredAt!=null && this.queue.length===1) this.tags.lee.hp=0
  }
  skipExchange(){while(this.queue.length) this.skip()}

  // ---- phases and checkpoints
  step(name){
    this.now.step=name
    this.now.since=this.clock
    this.nextThink=0
  }
  get since(){return this.clock-(this.now.since??this.now.began)}
  enter(id){
    this.stage=order.get(id)
    const {march:path}=this.now
    this.now={began:this.clock,did:[]}
    // Whoever is walking keeps walking until the next scene says otherwise.
    if(path && this.phase.walking) this.now.march=path
    this.hold=0
    this.action=this.goal=null
    this.phase.enter(this)
    this.armed()
    this.think()
    this.checkpoint()
  }
  next(){this.enter(phases[this.stage+1].id)}
  get age(){return this.clock-this.now.began}
  // Nobody holds a rifle in the face of somebody he is talking to.
  get slung(){
    const {slung}=this.phase
    return !!(typeof slung==='function'?slung(this):slung)
  }
  armed(){
    if(this.quiet || this.now.empty || this.slung) this.kind=''
    else if(!this.kind) this.kind='long'
  }
  // Bleeding, or with somebody aiming at him from close by, is no place to
  // come back to. It waits until he has got out of it.
  get cornered(){
    return !this.quiet && (this.p.hp<45 || this.hostile.some(a=>!a.calm && distance(a,this.p)<15 && this.field.visible(a,this.p,1.5,1)))
  }
  checkpoint(){
    this.owed=this.cornered
    if(this.owed) return
    const {x,d,yaw,pitch}=this.p,people=this.people.filter(a=>!a.fled)
    // `stage` keeps its old range, so older menus still accept the save.
    this.emit('save',structuredClone({
      index:5,mountain:true,version:2,phase:this.phase.id,stage:Math.min(9,this.stage),pose:[x,d,yaw,pitch],
      invited:this.remembered,destination:this.destination,raid:this.raid,valley:this.valley,
      player:savePlayer(this),log:this.log,now:this.now,clock:this.clock,supplies:this.supplies,
      shots:this.shots,hits:this.hits,resupply:this.resupply,supportReady:this.supportReady,
      things:saveThings(this.field),lean:this.lean?.tag,
      guns:saveGuns({guns:this.guns,people}),
      roster:people.map(a=>Object.fromEntries(actorKeys.filter(k=>a[k]!=null && a[k]!==false).map(k=>[k,a[k]])))
    }))
  }
  restore(save){
    const {roster,player,things,lean,...rest}=structuredClone(save)
    this.stage=order.get(save.phase)
    for(const key of ['log','now','clock','supplies','shots','hits','resupply','supportReady','valley','raid']){
      if(rest[key]!==undefined) this[key]=rest[key]
    }
    for(const record of roster){
      const a=this.add(record.role,record.x,record.d,record.side)
      Object.assign(a,record)
      if(a.tag) this.tags[a.tag]=a
      if(called[a.tag]) a.name=called[a.tag]
      if(!a.hp) a.down=1
      // The grenade he threw himself down for has gone off by now.
      else if(a.down && !a.downed && !a.lying) a.rising=true
      a.cooldown=(a.side<0?4.4:2.6)+Math.random()*1.4
    }
    restoreGuns(this,rest.guns)
    this.relent(save)
    // Whoever served it isn't coming this time.
    for(const gun of this.guns??[]) if(gun.side<0 && !gun.crew.some(a=>a.gun)) gun.out=true
    this.lean=this.tags[lean]
    if(this.lean) this.p.support=1
    restoreThings(this.field,things)
    restorePlayer(this,player)
    this.kind=player.kind||''
    this.p.hp=100
    this.armed()
    // Give a retry time to get behind something before the first shot.
    if(this.fighting){
      this.coverFire(8)
      // Nobody has to start again with an empty rifle.
      this.reserve.long=Math.max(this.reserve.long,18-this.ammo.long)
      Object.assign(this,{aimedAtPlayer:this.clock,warnings:30,warnUntil:this.clock+4})
    }
    this.phase.restore?.(this)
    this.think()
    this.checkpoint()
  }
  // Saves from before the valley was one journey. Start the phase that tells
  // the same part of the story, with everybody who should still be there.
  inherit(save){
    const id=['wade','wade','hamlet','narrows','overhang','ridge','ridge','bridge','descent','farewell'][save.stage]??'wade'
    if(save.state?.reserve) this.reserve={long:Math.max(24,save.state.reserve.long|0),short:Math.max(9,save.state.reserve.short|0)}
    this.begin(id)
  }
  // Start anywhere, as if the way there had been walked.
  // The third try at the same spot, and every one after it, meets fewer men.
  // They are taken from the back, before anybody has looked. Of those still
  // waiting out of sight to be sent in, two stay away for each of them.
  relent(save){
    const key=save.phase+save.clock
    tries=tries.key===key?{key,n:tries.n+1}:{key,n:1}
    const [x,d]=save.pose,here=point(x,d)
    const spare=this.hostile.filter(a=>!a.tag).sort((a,b)=>distance(b,here)-distance(a,here))
    for(const [men,each] of [[spare.filter(a=>!a.calm),1],[spare.filter(a=>a.calm && a.held),2]])
      for(const a of men.slice(0,Math.min(Math.max(0,tries.n-2)*2*each,Math.ceil(men.length*.6)))) this.remove(a)
  }
  begin(id){
    const phase=phases[order.get(id)]
    const [x,d,yaw=0]=phase.start
    this.people.length=0
    this.tags={}
    this.now={}
    Object.assign(this.p,this.field.nearest(x,d),{yaw,pitch:0,hp:100})
    if(order.get(id)>0) Object.assign(this.log,{shoe:'caught',jobs:['logs','pine'],dressed:'giTae',friends:!!this.raid})
    if(['hamlet','supper','search','dig'].includes(id)) this.log.jobs=[]
    phase.arrange?.(this)
    this.enter(id)
  }

  // ---- people
  spawnAt(role,x,d,side=0,props={}){
    const pos=this.field.open(x,d,.4)?point(x,d):this.field.nearest(x,d)
    return Object.assign(this.add(role,pos.x,pos.d,side),props)
  }
  // The one place a named person comes from. Anyone already in the valley
  // stays where they are, so a phase can ask for them again safely.
  person(tag,role,x,d,side=0,props={}){
    const {tags}=this
    if(!this.people.includes(tags[tag])) tags[tag]=this.spawnAt(role,x,d,side,{tag,story:true,...props})
    // Whoever he looks at is somebody he knows by name.
    if(called[tag]) tags[tag].name=called[tag]
    return tags[tag]
  }
  // Move someone while the screen is dark, or where nobody could have seen it.
  put(a,x,d,props={}){
    if(!a) return
    return Object.assign(a,this.field.nearest(x,d),{hidden:false,dest:null,path:null,guardPoint:null,waypoint:null,command:null,
      target:null,seated:false,duck:0,look:null,leaves:false},props)
  }
  remove(a){
    const i=this.people.indexOf(a)
    if(i>=0) this.people.splice(i,1)
    if(a?.gun) a.gun=null
    if(a?.tag) delete this.tags[a.tag]
  }
  company(x,d,gap=2){
    const role={lee:'lee',mentor:'mentor'}
    const kit={lee:{},mentor:{},lookout:{activity:'hunter',seed:12},haeSu:{seed:41},giTae:{seed:23},chilBok:{seed:37},sunDal:{seed:45,activity:'porter'}}
    for(const [i,tag] of fighters.entries()) if(!this.log.lost?.includes(tag)){
      this.person(tag,role[tag]??'ally',x+(i%2?.8:-.8),d-gap*(i-1),1,{vital:true,...kit[tag]})
    }
  }
  // Whoever came home from the raid is here because of it. Nothing is said
  // about anyone the player has no answer for. The outcome can arrive after
  // the chapter was built, so ask again until it is known.
  friends(){
    const {raid,log}=this
    if(!raid || log.friends || this.stage>2) return
    log.friends=true
    const lead=along(this.now.march?.path??[[this.p.x,this.p.d-9],[this.p.x,this.p.d]],0)
    if(raid.manSu==='home') this.person('manSu','man',lead.x-1,lead.d-3,0,{seed:31})
    if(raid.deokJae==='home') this.person('deokJae','man',lead.x+1,lead.d-3.6,0,{seed:19})
    if(['fighting','hurt'].includes(raid.namIl)) this.person('namIl','ally',lead.x,lead.d-3.4,1,{seed:26,vital:true})
    const m=this.now.march
    if(m) for(const [i,tag] of guests.entries()) if(this.tags[tag]) m.who[tag]=[-11-1.7*i,i%2?.5:-.5]
  }
  lose(tag){
    (this.log.lost??=[]).push(tag)
  }
  // Go somewhere and stay there.
  post(tag,x,d,props={}){
    const a=this.tags[tag]
    if(!a || !a.hp) return
    const pos=this.field.nearest(x,d)
    Object.assign(a,{dest:point(pos.x,pos.d),guardPoint:a.side>0?point(pos.x,pos.d):null,speed:3.2,path:null,command:null,look:null,seated:false},props)
    return a
  }
  // Follow a list of points. With `leaves`, they are gone once out of sight.
  sendOff(tag,path,props={}){
    const a=this.tags[tag]
    if(!a || !a.hp) return
    return Object.assign(a,{path:path.map(p=>[...p]),dest:null,guardPoint:null,seated:false,look:null,command:null},props)
  }
  // Soldiers who are wanted somewhere come from where the player can't see.
  soldiers(places,props={},hidden=true){
    const spots=hidden && this.clock>.5?arrive(this,places.map(([x,d])=>point(x,d)),{min:26,max:70}):places.map(([x,d])=>this.field.nearest(x,d))
    return spots.map((pos,i)=>this.spawnAt('enemy',pos.x,pos.d,-1,
      {yaw:pos.yaw??0,cooldown:1.5+Math.random(),...(typeof props==='function'?props(i):structuredClone(props))}))
  }
  unit(name){return this.people.filter(a=>a.unit===name && a.hp && !a.fled)}
  get hostile(){return this.people.filter(a=>a.side<0 && a.hp && !a.fled && !a.retreating)}
  // The rest have had enough and walk off the way they came.
  breakOff(list,exit){
    for(const a of list) Object.assign(a,{retreating:true,calm:false,path:null,guardPoint:null,dest:null,exit:exit?point(exit[0],exit[1]):null})
  }

  // ---- shared world state
  build(id,state='whole'){change(this,this.things[id],state,this.p)}
  sceneryHit(end,impact,shooter=this.p){
    super.sceneryHit(end,impact,shooter)
    const thing=impact.block?.thing
    if(thing) this.phase.struck?.(this,thing,shooter)
  }
  noticeFor(text,seconds=4){
    this.notice=text
    this.noticeUntil=this.clock+seconds
  }
  // Fade out, do something nobody should see, fade back in.
  fade(act,title){
    if(this.curtain) return
    this.curtain={from:this.clock,title}
    this.behind=act
  }
  // Nobody walks, talks to anyone or gets on with the scene in the dark.
  get veiled(){return !!this.curtain && !(this.curtain.opens<this.clock)}
  drapes(){
    const {curtain,clock}=this
    if(!curtain) return
    if(curtain.opens==null){
      this.dark=Math.min(1,(clock-curtain.from)/.9)
      if(clock-curtain.from<1.05) return
      const act=this.behind
      this.behind=null
      act()
      curtain.opens=this.clock+(curtain.title?2:.6)
    }else if(clock>curtain.opens){
      this.dark=Math.max(0,1-(clock-curtain.opens)/1.1)
      if(!this.dark){
        this.curtain=null
        this.lifted=clock
      }
    }
  }
  // A mountain gun back down the valley. The report comes first, then the
  // shell, and it lands where he was, not where he has got to.
  shell(at,spread=2.2){
    const angle=Math.random()*Math.PI*2,off=Math.random()*spread
    const x=at.x+off*Math.sin(angle),d=at.d+off*Math.cos(angle)
    this.shells.push({x,d,at:this.clock+2.1})
    this.emit('far',{x:4,d:Math.max(bounds.start,at.d-90)})
  }
  // Timber gives way with a crack and arrives with a thump.
  crash(thing,after){
    this.emit('impact-wood',thing)
    this.thump={thing,at:this.clock+after}
  }
  fallOfShot(){
    if(this.thump?.at<this.clock){
      this.emit('impact-wood',this.thump.thing)
      this.emit('fall',this.thump.thing,{animal:true})
      this.thump=null
    }
    for(const s of this.shells) if(!s.burst && this.clock>=s.at){
      s.burst=true
      this.emit('blast',point(s.x,s.d))
      const sheltered=['pit-west','pit-east','bank'].some(id=>this.things[id].state==='whole' && distance(this.p,this.things[id])<2.6)
      for(const a of [this.p,...this.people]){
        if(!a.hp || a.hidden) continue
        const range=distance(a,s)
        if(range>5.2 || !this.field.visible(s,a,.7,.7)) continue
        if(a.mind) a.mind.pressure=1
        const low=(a===this.p?a.crouch:a.duck||0)>.5?.45:1
        const hurt=Math.max(0,62*(1-range/5.2))*low*(a===this.p && sheltered?.35:1)
        if(a===this.p?hurt>4:a.side<0 && hurt>4) this.damage(a,hurt,{x:a.x,d:a.d,y:1},s)
      }
      this.phase.burst?.(this,s)
    }
    this.shells=this.shells.filter(s=>this.clock-s.at<9)
  }

  // ---- orders and prompts
  mark(at,title,hint='',event){
    this.goal={x:at.x,d:at.d,title,event}
    this.hint=hint
  }
  // The next bend of the path rather than the far end of it.
  markPath(title,hint='',lead=16,until=Infinity){
    const m=this.now.march
    this.mark(along(m.path,Math.min(m.end,until,m.at+lead)),title,hint)
  }
  describe(){
    // Keep the farewell objective stable while F is timing this exchange.
    if(this.goal?.event==='goodbye' && this.complete) return
    this.phase.describe(this)
    // With a man at his feet there is one thing to do, and E says what.
    const fallen=this.action?.raise
    if(fallen) this.mark(this.tags[fallen],'',this.hint)
    if(this.noticeUntil>this.clock) this.hint=this.notice
    if(!this.hold) this.action=this.interaction()
  }
  think(){
    if(this.owed && !this.cornered) this.checkpoint()
    this.friends()
    this.armed()
    this.describe()
    dress(this)
    this.nextThink=this.clock+.15
    if(this.inCombat===this.fighting) return
    this.inCombat=this.fighting
    this.emit('combat',this.inCombat)
  }
  beside(a,r=2.2){
    return !!a && a.hp>0 && !a.hidden && distance(a,this.p)<r && this.field.visible(this.p,a,this.p.y,a.down?.35:.8)
  }
  at(pos,r=2.4){return Math.hypot((pos.x??pos[0])-this.p.x,(pos.d??pos[1])-this.p.d)<r}
  interaction(){
    if(this.veiled || this.locked) return
    const own=this.phase.action?.(this)
    if(own) own.id=this.phase.id+':'+own.title
    if(own?.time) own.hands??=workFor(own.title)
    if(own || this.quiet || this.phase.calm) return own
    const {p}=this
    const hurt=['lee','giTae','sunDal','chilBok','lookout','haeSu','namIl','mentor',...riflemen].find(tag=>this.tags[tag]?.downed && this.beside(this.tags[tag],2))
    if(hurt) return {title:'Get him back on his feet',time:1.8,raise:hurt,patient:hurt}
    const cache=caches.findIndex((a,i)=>this.supplies[i] && distance(a,p)<2.5)
    if(cache>=0) return {title:'Take cartridges',cache}
    if(this.reserve.long>=15) return
    if(this.fallen()) return {title:'Recover rifle rounds',loot:true}
    if(this.reserve.long===0 && !this.ammo.long && this.clock>=(this.resupply||0) && this.beside(this.tags.mentor,3))
      return {title:'Ask Seong-ho for his spare clip',share:true}
  }
  fallen(){return this.people.find(a=>a.role==='enemy' && !a.hp && !a.looted && distance(a,this.p)<2)}
  interact(){
    this.action=this.interaction()
    if(this.action && !this.action.time) this.execute(this.action)
  }
  execute(action){
    this.action=null
    this.hold=0
    if(action.raise) this.revive(this.tags[action.raise],60)
    else if(action.cache!=null || action.loot){
      if(action.loot) this.fallen().looted=true
      else this.supplies[action.cache]=false
      this.reserve.long+=action.loot?6:24
      this.reserve.short+=action.loot?0:9
    }else if(action.share){
      this.reserve.long+=6
      this.resupply=this.clock+40
    }else this.phase.use(this,action)
    this.emit('ready')
    this.think()
  }
  holdAction(dt,input){
    if(input.interact && !input.fire && !this.vault && this.action?.time){
      const now=this.interaction()
      if(now?.title===this.action.title){
        this.hold+=dt
        this.phase.working?.(this,this.hold/now.time,now)
        if(this.hold>=now.time) this.execute(now)
      }else this.hold=0
    }else this.hold=0
  }
  trace(key){if(this.lesson?.trace(key)) this.emit('chalk')}
  write(lesson,done){
    this.lesson=lesson
    this.written=done
  }

  // ---- weight on a shoulder
  // One arm over the shoulder. The weight is in the slower step, the missing
  // rifle and in how close he is.
  support(a){
    this.lean=a
    this.p.support=1
    Object.assign(a,{support:-1,supportWeight:1,down:0,seated:false,dest:null,path:null,guardPoint:null,command:null,lying:false,borne:null})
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
    this.besideOf(a,p,-.6,.16,dt)
    a.walk=p.walk
  }
  // Two hands on one pot. His friend keeps to the other handle.
  besideOf(a,b,right,ahead,dt){
    const spot=point(b.x+right*Math.cos(b.yaw)+ahead*Math.sin(b.yaw),b.d-right*Math.sin(b.yaw)+ahead*Math.cos(b.yaw))
    const dx=spot.x-a.x,dd=spot.d-a.d,gap=Math.hypot(dx,dd)
    const step=Math.min(1,dt*7*Math.max(1,gap),6*dt/(gap||1))
    const {x,d}=a
    this.field.move(a,dx*step,dd*step)
    // Caught on a corner, he comes round behind instead.
    if(gap>1.4 && Math.hypot(a.x-x,a.d-d)<.4*gap*step){
      const bx=b.x-.6*Math.sin(b.yaw)-a.x,bd=b.d-.6*Math.cos(b.yaw)-a.d
      const pace=Math.min(1,6*dt/(Math.hypot(bx,bd)||1))
      this.field.move(a,bx*pace,bd*pace)
    }
    a.yaw=b.yaw
  }
  // Someone else's shoulder. Only one arm is free, so the bearer can't shoot.
  bear(tag,burden){
    const a=this.tags[tag],b=this.tags[burden]
    if(!a?.hp || !b?.hp) return false
    Object.assign(a,{bears:burden,support:1,supportWeight:.8,command:null})
    Object.assign(b,{borne:tag,support:-1,supportWeight:.8,down:0,lying:false,seated:false,dest:null,path:null,guardPoint:null,command:null})
    return true
  }
  unbear(tag){
    const a=this.tags[tag],b=this.tags[a?.bears]
    if(a) Object.assign(a,{bears:null,support:0,supportWeight:0})
    if(b) Object.assign(b,{borne:null,support:0,supportWeight:0})
  }
  shoulders(dt){
    for(const a of this.people){
      if(!a.bears) continue
      const b=this.tags[a.bears]
      if(!a.hp || a.downed || !b?.hp) this.unbear(a.tag)
      else{
        this.besideOf(b,a,-.58,.14,dt)
        b.walk=a.walk
      }
    }
  }
  // Those who aren't soldiers walk where they are told and go to ground when
  // it gets close.
  errands(dt){
    for(const a of this.people){
      if(a.side<0 || !a.hp || a.down || a.borne || !a.path) continue
      if(a.pause>this.clock || a.pinned){
        a.dest=null
        continue
      }
      const next=a.path[0]
      if(!next){
        a.path=null
        a.dest=null
        continue
      }
      if(this.closeEnough(a,point(next[0],next[1]),.8,dt)){
        a.path.shift()
        if(next[2]) a.pause=this.clock+next[2]
        a.waypoint=null
      }else a.dest=point(next[0],next[1])
      this.unstick(a)
    }
    for(const a of this.people) if(a.leaves && !a.borne && !a.path?.length && !a.hidden){
      // Round the corner, and a breath longer.
      if(this.watched(a)) a.seenAt=this.clock
      if(this.clock-(a.seenAt??=this.clock)<.5) continue
      Object.assign(a,{hidden:true,leaves:false,dest:null})
      if(a.bears) Object.assign(this.tags[a.bears],{hidden:true})
    }
  }
  // Two people on one pair of legs are seen together or not at all.
  watched(a){return inView(this,a) || !!a.bears && inView(this,this.tags[a.bears])}
  // A bystander at the start of a narrow path can pin a file of people. Go
  // round their shoulder and pick the path up again.
  unstick(a){
    if(!a.lastStep || distance(a,a.lastStep)>Math.min(.65,.8*(a.speed||3)) || a.pause>this.clock){
      a.lastStep=point(a.x,a.d)
      a.lastMoved=this.clock
      return
    }
    if(this.clock-a.lastMoved<=2) return
    // Ahead and to one side, then straight across, then a step back first.
    const yaw=bearing(a,a.dest??this.p),first=Math.random()<.5?1:-1
    for(const turn of [1.13,1.7,2.3]) for(const side of [first,-first]){
      const around=point(a.x+1.65*Math.sin(yaw+side*turn),a.d+1.65*Math.cos(yaw+side*turn))
      if(distance(around,this.p)<.9 || !this.field.open(around.x,around.d) || !this.field.visible(a,around,.2,.2,.34)) continue
      a.waypoint=around
      a.pathTime=this.clock+1.4
      a.lastMoved=this.clock
      return
    }
    a.lastMoved=this.clock
  }

  // ---- the enemy
  unseenBy(enemy){return !!enemy.calm}
  alarm(source=this.p,range){alarm(this,source,range)}
  switch(){if(!this.lean) super.switch()}
  fire(){
    if(this.veiled || this.locked || this.now.empty) return
    const before=this.shots
    super.fire()
    if(this.shots===before) return
    this.phase.fired?.(this)
    alarm(this,this.p,60)
  }
  damage(a,amount,at,shooter){
    // What happens to these is told, not rolled for. A child throws himself
    // down in time. The others are grazed, and go on.
    if(!a.side && a.hp && a.vital!==false && (a.role==='child' || kept.has(a.tag))){
      Object.assign(a,{duckUntil:this.clock+1.4,pause:Math.max(a.pause??0,this.clock+.7)})
      amount=a.role==='child'?0:Math.min(amount,a.hp-30)
      if(amount<=0) return
    }
    // The first aimed volley of a prepared ambush is not a snap shot.
    if(shooter?.side>0 && shooter!==this.p && this.clock<this.volleyUntil && !shooter.volleyed && !a.spread){
      shooter.volleyed=true
      amount=110
    }
    super.damage(a,amount,at,shooter)
    if(a.side<0 && !a.hp) this.phase.felled?.(this,a,shooter)
  }
  // A shot the story depends on, from a man who is really there.
  strikeDown(shooter,a,amount){
    shooter.yaw=bearing(shooter,a)
    shooter.fire=1
    shooter.cooldown=2.4
    const at={x:a.x,d:a.d,y:1.15}
    this.emit('enemy',shooter,at)
    this.damage(a,amount,at,shooter)
  }
  // Somebody may be standing on the very spot. Beside it will do.
  closeEnough(a,at,r,dt){
    const gap=distance(a,at)
    a.crowded=gap<1.9?(a.crowded||0)+dt:0
    if(gap>r && a.crowded<1.8) return false
    a.crowded=0
    return true
  }
  ai(a,dt){
    // Finish pushing off the ground before taking a step or raising a rifle.
    if(a.down){
      if(a.bandaged && !a.lying) a.down=Math.max(0,a.down-dt*.85)
      return
    }
    if(a===this.lean || a.borne || a===this.pair || a.stun>0) return
    if(a.side<0 && a.path?.length && !a.retreating) return tread(this,a,dt)
    if(a.dest){
      if(a.side>=0 && !a.path) this.unstick(a)
      if(this.closeEnough(a,a.dest,.5,dt)) a.dest=null
      else return this.walk(a,a.dest,a.speed||3,dt)
    }
    if(a.side<0 && a.calm){
      a.yaw+=a.watching?clamp(Math.sin(a.watching-a.yaw),-1,1)*dt*2:Math.sin(this.clock*.7+a.seed)*dt*.5
      return
    }
    if(a.side>0 && this.waiting) return this.lieLow(a,dt)
    if(a.side>0 && (a.bears || a.seated || this.atEase)) return this.attend(a,dt)
    super.ai(a,dt)
  }
  // Allies who are hiding with him: near, low, and not shooting.
  get waiting(){return !!(this.now.waiting??this.phase.waiting)}
  lieLow(a,dt){
    const {p}=this,post=a.guardPoint
    const side=a.escortSide||1,place=(right,ahead)=>point(p.x+side*right*Math.cos(p.yaw)+ahead*Math.sin(p.yaw),p.d-side*right*Math.sin(p.yaw)+ahead*Math.cos(p.yaw))
    // Whoever has something to say comes up to where he can be seen.
    const front=!post && a===this.tags.lee && this.queue[0]?.startsWith('Dong-wook') && place(1.1,1.4)
    const gap=distance(a,front||post||p)
    if(front?gap>.7:post?gap>.6:gap>(a.near??2.6)){
      const goal=front||post||place(1.3,-1.2)
      this.walk(a,!post && !this.field.open(goal.x,goal.d)?p:goal,post?2.6:clamp(1.8+gap*.55,2,5.2),dt)
      a.duck=Math.max(0,(a.duck||0)-dt*3)
    }else{
      const low=this.now.upright || !post && p.crouch<.4?0:.85
      a.duck=(a.duck||0)+(low-(a.duck||0))*(1-Math.exp(-dt*5))
      const turn=bearing(a,this.now.look??p)-a.yaw
      a.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*2.4))
    }
  }
  // Backwards over soft ground, so the prints tell the other story.
  walk(a,dest,speed,dt){
    super.walk(a,dest,speed,dt)
    if(a.heel) a.yaw+=Math.PI
  }
  attend(a,dt){
    const speaking=this.queue.length && this.actorFor(this.queue[0].split('|')[0])
    const turn=(a.look??bearing(a,speaking && speaking!==a?speaking:this.now.look??this.p))-a.yaw
    a.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*3))
    a.duck=0
  }
  // He keeps an eye on how many rounds Jun-seo has left.
  spareClip(){
    const {lee}=this.tags
    if(this.atEase || this.waiting || !lee || lee.down || lee===this.lean || !this.fighting) return
    if(this.ammo.long+this.reserve.long>9 || this.clock<(this.log.clipAt??0) || distance(lee,this.p)>9) return
    this.log.clipAt=this.clock+30
    this.reserve.long+=10
    this.emit('ready')
    this.talk('clip')
    this.noticeFor('Dong-wook threw you ten rounds')
  }

  update(dt,input){
    if(this.done || !this.p.hp) return
    const {phase}=this,tracing=input.interact
    if(this.locked || this.veiled) input={...input,forward:0,right:0,jump:false,interact:false,fire:false}
    if(this.lean) input={...input,run:false,jump:false,pace:.56}
    else if(this.now.pace) input={...input,run:false,jump:false,pace:this.now.pace}
    if(this.now.low) input={...input,crouch:true}
    this.tick(dt,input)
    this.dialogue(dt)
    this.drapes()
    if(!this.p.hp) return
    if(this.lesson){
      if(this.lesson.update(dt,tracing)) this.emit('chalk')
      if(this.lesson.finished){
        this.lesson=null
        this.written(this)
      }
    }
    this.carryAlong(dt)
    this.shoulders(dt)
    if(this.pair) this.besideOf(this.pair,this.p,.8,.95,dt)
    this.errands(dt)
    noticing(this,dt)
    this.fallOfShot()
    this.spareClip()
    spaceActors(this)
    if(this.clock>=this.nextThink){
      stepMarch(this)
      this.think()
    }
    this.holdAction(dt,input)
    if(phase!==this.phase) return
    if(!this.veiled) phase.update?.(this,dt,input)
    if(phase===this.phase) this.armed()
    if(this.parting && this.coveredAt!=null && !input.still) kneelBeside(this,dt)
  }
}
