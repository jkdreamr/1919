import {arrive} from './arrivals.js'
import {assault,wave} from './assault.js'
import {Battle} from './battle.js'
import {bearing,clamp,distance,point} from './field.js'
import {alarmBell} from './world.js'
import {spaceActors} from './spacing.js'
import {routePastPlayer} from './attention.js'
import {tend} from './fighters.js'
import {findCover} from './cover.js'
import {able,bandage,tyingTime} from './wounded.js'
import {fallen,nameOf,rearGuard,unnamed} from './squadNames.js'
import {gunfire,observe} from './contacts.js'
import {summon} from './squads.js'
import {fireRifle,trackContact} from './npcFire.js'
import {Rescue} from './rescue.js'
import {Road} from './raidRoad.js'
import {restoreGuns,saveGuns} from './machineGun.js'
import {restoreActor,restorePlayer,saveActor,savePlayer} from './roster.js'
import {change,reach,restoreThings,saveThings} from './objects.js'
import {bellApproach,bellEast,bellWest,beside,camp,corner,desk,garrison,gateSpot,gunSpot,junction,layRoad,market,marchRoute,marketPosts,patrol,northPost,picketPosts,runnerAhead,runnerRoute,runnerStart,
  shelter,shortcut,start} from './raidLayout.js'
import {breath,lines} from './raidLines.js'
import {airtime} from './takes.js'

// Two men are caught in the road, a scout is being led away, and a runner is
// carrying the order that closes the road home. All of it happens to people
// who walk where they are going. Nobody is saved by the player standing near.
export const raid={
  // The first words a new player reads, and the card a year of story later.
  opening:'Korea is under Japanese rule. You are fighting for its independence. Soldiers have trapped two of your own men in the road.',
  stakes:'Man-su and Deok-jae went out for rice, and soldiers caught them at the crossroads. You ran into the road to save them. It is spring 1920 again, and the fight isn’t over.',
  context:'Korean independence armies fought Japanese troops along the border in 1920. This raid and the people in it are fictional.',
  index:4,name:'The Stolen Orders',prop:'aid',barricades:true,
  steps:[
    {title:'Get your two men out of the road',waves:[34]},
    {title:'Free Nam-il and take the orders',waves:[8]},
    {title:'Ring the bell to call Seong-ho back',waves:[10]},
    {title:'Get everyone back to camp',waves:[6]}
  ]
}

// The far bounds of the rear guard's retreat down the north road.
const bounds=[98.8,80,66,52,41,30]
const outside=60
// Riflemen at the mouth of the camp road: behind the boulder, the crates and
// the tents. The last one looks up the way round on the right.
const roadPosts=[point(-3.2,6.9),point(3.1,14.5),point(6.3,3),point(4.7,14.6),point(11.6,10.2),point(-6.4,1.6),point(1,2.6),point(3.1,12.4)]
const crossroads=[point(-4.6,30.2),point(4.4,31.2),point(-1.7,31.6),point(-1.2,28.6),point(6.1,28.9),point(-2.6,26.4),point(3.4,26.6)]
// Where each of the rear guard runs, left and right of the middle of the road.
const lanes=[-1.6,1.9,-3,3.2]
const pairOf=a=>a.unit==='column'?Number(a.key.at(-1))%2:1
const across=a=>a.clear || a.d<41

// Lines that wait a few seconds for their speaker to come into the picture.
const patient=new Set(['main','through','short','missing','ox','oxToo'])

export class Raid extends Battle {
  // part: 'road' tells only the first stop, before the story goes back a year.
  // 'rest' picks it up again where he fell.
  constructor(field,emit,stage=0,elapsed=0,splits=[],world=splits.at(-1)?.world,part=world?.part){
    // Dead twice from the same moment: it was a bad one, and he gets the one before.
    if(world) world.tries=(world.tries??0)+1
    if(world?.tries>2 && world.before) world=world.before
    super(field,raid.index,(name,a,b)=>{
      if(name==='enemy') this.rescue?.pass(a,b)
      if(name==='object') this.changed(a,b)
      emit(name,a,b)
    })
    this.front=this.chapter=raid
    this.stage=stage
    this.part=part
    this.runTime=this.checkpointTime=elapsed
    this.splits=splits.slice(0,stage)
    this.tags={}
    this.queue=[]
    this.locals=[]
    this.talk=[]
    // The road comes up out of the dark before anybody speaks.
    this.callUntil=1.3
    this.canInteract=true
    this.shots=this.splits.at(-1)?.shots||0
    this.hits=this.splits.at(-1)?.hits||0
    this.checkpoints=0
    this.signalTime=this.helpTime=0
    this.holdGoal=.6
    this.beats=new Set(world?.beats)
    this.things=layRoad(field)
    if(world) this.restore(world)
    else this.open()
    this.road=new Road(this,world?.road??(stage?{beat:'over'}:undefined))
    this.saved=world??this.record()
    this.enter(!!world)
    spaceActors(this)
  }
  get objective(){return raid.steps[this.stage]}

  // ---- Who is on the road ------------------------------------------------
  join(role,x,d,side,rest){
    const pos=this.field.nearest(x,d)
    return Object.assign(this.add(role,pos.x,pos.d,side),rest)
  }
  enemy(pos,unit,rest){
    const spot=this.field.nearest(pos.x,pos.d)
    const a=this.add('enemy',spot.x,spot.d,-1)
    Object.assign(a,{unit,rally:point(pos.x,pos.d)},rest)
    a.yaw=bearing(a,a.face||junction)
    return a
  }
  // The opening, and the landing place for saves made before the rebuild.
  open(){
    const {stage}=this
    const at=[start,point(0,28),point(-4,52),point(0,40)][stage]
    Object.assign(this.p,at)
    const beside=stage?point(at.x-1.7,at.d-.5):point(at.x-1.5,at.d+2.6)
    this.join('lee',beside.x,beside.d,1,{name:'Dong-wook',key:'dongwook',story:true,vital:true,escortSide:-1})
    for(const [i,pos] of roadPosts.entries()){
      this.join('ally',pos.x,pos.d,1,{key:'rifle'+i,guardPoint:pos,roam:4})
    }
    if(!stage) Object.assign(this.find('rifle7'),point(1.9,6.2),{yaw:0})
    const home=stage>0
    this.join('ally',home?4.1:.95,home?3.4:19.9,1,{name:'Man-su',key:'mansu'})
    this.join('ally',home?4.5:1,home?2.1:21.2,1,{name:'Deok-jae',key:'deokjae',yaw:0,training:'recruit'})
    this.join('ally',stage>1?at.x+1.6:market.x,stage>1?at.d-1:market.d,stage>1?1:0,{name:'Nam-il',key:'namil',story:true,mortal:true,
      wound:1,escortSide:stage>1?1:0,bandaged:stage>1})
    this.pairState=home?{state:'home',blood:80,savedBy:'squad'}:null
    this.orders={state:stage>1?'taken':'waiting',leg:0,rest:0,intercepted:stage>1}
    this.captive={state:stage>1?'free':'held',leg:0}
    this.tail={bound:0}
    if(stage) this.beats.add('told')
    if(!stage){
      picketPosts.forEach((pos,i)=>this.enemy(pos,'picket',{key:'picket'+i,guardPoint:pos,face:start}))
      for(const [i,x] of [22,24].entries()) this.enemy(point(x,29.6+i*1.4),'hunter',{key:'hunter'+i,held:true,leg:0})
      for(const i of [0,1,2,3]) this.enemy(point(-9.6-i*1.2,38.6+i%2),'picket',{key:'reserve'+i,held:true})
      this.enemy(point(-5.15,18.4),'yard',{key:'yard',guardPoint:point(-5.15,18.4),face:point(-6.4,19)})
    }
    if(stage<2) this.layTrap()
  }
  layTrap(){
    this.enemy(runnerStart,'runner',{key:'runner',held:true,waits:true})
    this.enemy(point(13.3,42.6),'escort',{key:'escort0',held:true,guardPoint:point(35,35.4)})
    this.enemy(point(13.4,44.2),'escort',{key:'escort1',held:true,guardPoint:point(38.4,43)})
    marketPosts.forEach((pos,i)=>this.enemy(pos,'market',{key:'market'+i,held:true,waits:true,guardPoint:pos,duck:i?.8:0}))
    garrison.forEach((pos,i)=>this.enemy(pos,'post',{key:'post'+i,held:true,waits:true,guardPoint:pos,face:point(-6,57),duck:i?.8:0}))
  }
  find(key){return this.people.find(a=>a.key===key)}
  unit(name){return this.people.filter(a=>a.unit===name && a.hp>0 && !a.fled)}
  standing(name){return this.unit(name).filter(a=>!a.retreating)}
  get column(){return this.unit('column')}
  get trap(){return this.people.filter(a=>['runner','escort','market','post'].includes(a.unit))}
  get rifles(){return this.people.filter(a=>a.key?.startsWith('rifle') && able(a))}
  get companions(){
    return [this.lee,this.scout,this.mentor,...this.unit('column').filter(able)].filter(a=>a?.hp && a.side===1)
  }
  gather(){
    this.lee=this.find('dongwook')
    // The messenger and his guards belong to the second telling. Nobody can
    // shoot them a year of story too early.
    if(!this.stage) for(const a of this.trap) a.hidden=true
    this.scout=this.contact=this.find('namil')
    this.mentor=this.find('seongho')
    const carrier=this.find('mansu'),wounded=this.find('deokjae')
    this.rescue=new Rescue(this,{carrier,wounded,shelter,saved:this.pairState})
    // He keeps his head down behind the cart, not at standing height.
    if(this.rescue.unresolved) wounded.duck=.55
    if(this.rescue.state==='home') this.settle(true)
  }
  enter(reloaded){
    if(!this.rescue) this.gather()
    this.focus=1
    this.helpTime=this.signalTime=0
    this.side=this.stage===1?0:this.first||0
    if(!reloaded && this.stage<2) this.p.yaw=0
    if(this.stage===0){
      if(!reloaded) this.tell('there','pull')
      this.alertAt=reloaded?0:13
    }
    if(this.stage===1){
      this.rifles.forEach((a,i)=>Object.assign(a,{guardPoint:crossroads[i%crossroads.length],base:null,roam:10,escortSide:0}))
      if(this.road.beat==='over') this.disperse()
      else this.road.rise()
    }
    if(this.stage===2){
      this.bonus={...alarmBell,bell:true}
      for(const a of this.unit('post')) a.held=false
      if(!reloaded) this.tell('main',this.scout.hp && !this.scout.downed?'bell':'bellToo')
      if(this.beats.has('rung')){
        this.warned=true
        this.bonus=null
      }
    }
    if(this.stage===3) this.homeward(reloaded)
  }
  disperse(){
    const party=this.trap.filter(a=>a.hidden && !a.fled)
    for(const [i,at] of arrive(this,party.map((a,i)=>point(runnerAhead.x+i,runnerAhead.d+i)),{min:14}).entries()) Object.assign(party[i],{x:at.x,d:at.d,hidden:false})
    if(party.length && !this.orders.leg) this.orders.leg=1
    // Until now the shooting at the crossroads was somebody else's business.
    for(const a of this.trap) if(a!==this.runner) a.waits=false
    if(this.once('fork')){
      const {state}=this.orders
      this.tell('scout','held',...state==='taken'?[]:[['waiting','running'].includes(state)?'messenger':'dropped','need'])
      this.mark()
    }
    this.release()
    // Three of them come along. The others hold the crossroads.
    this.rifles.forEach((a,i,{length})=>{
      if(i<Math.min(3,length-1)) Object.assign(a,{guardPoint:null,escortSide:[2,-2,3][i]})
    })
    for(const a of this.unit('market')) a.held=false
  }
  // The officer sends the packet off the moment his line starts to go.
  release(){
    if(this.orders.state!=='waiting') return
    this.orders.state='running'
    for(const unit of ['runner','escort']) for(const a of this.unit(unit)) a.held=false
  }
  // The dispatch decides who is waiting on the last stretch.
  homeward(reloaded){
    this.manning=null
    for(const gun of this.guns??[]) gun.locked=true
    const intercepted=this.orders.intercepted
    if(!this.beats.has('south')){
      this.beats.add('south')
      const posts=intercepted?[point(.4,15.2),point(7.2,17.2),point(-1.9,21)]:
        [point(-1,15.2),point(.9,15.2),point(7.6,17.2),point(-1.9,21),point(4,14.6)]
      const from=arrive(this,posts.map((_,i)=>point(i%2?25+i:-24-i,24+i%3)),{min:22})
      posts.forEach((pos,i)=>this.enemy(from[i],'south',{key:'south'+i,guardPoint:pos,face:pos}))
      this.follow((intercepted?4:6)+(this.difficulty==='story'?0:2))
      this.tell(intercepted?'few':'many')
      if(this.rescue.state==='home' && this.rescue.hand && !this.rescue.carrier.feeding){
        const {fence}=this.things
        // He has pulled two slats out so there's a way in from the road.
        fence.parts[2]=fence.parts[3]=0
        fence.blocks[2].destroyed=fence.blocks[3].destroyed=true
        this.field.grid.clear()
        this.tell('mansu')
      }
    }else if(!reloaded) this.tell(intercepted?'few':'many')
  }

  // The rear guard was followed down the road. Whoever is short is made up
  // from the men who were held back at the pass.
  get followers(){return ['tail','alley','field','main','chase'].flatMap(name=>this.standing(name))}
  follow(count){
    const short=count-this.followers.length
    if(short<=0) return
    const from=arrive(this,Array.from({length:short},(_,i)=>point(i%3*2-2,this.p.d+38+i)),{min:36})
    for(const [i,at] of from.entries()) this.enemy(at,'chase',{key:'chase'+i,face:this.p})
  }
  // Losing sight of eight people on one road doesn't end a chase.
  pursue(){
    const {p,clock}=this
    if(clock<(this.chaseAt||0) || p.d<13) return
    this.chaseAt=clock+5
    const men=this.followers.filter(a=>!a.target && distance(a,p)>24)
    if(men.length) summon(this,men,this.field.nearest(p.x*.5,p.d+19),{speed:4.4,at:point(p.x*.5,p.d)})
  }

  // ---- Checkpoints -------------------------------------------------------
  record(){
    return {
      version:2,stage:this.stage,part:this.part,beats:[...this.beats],
      people:this.people.map(saveActor),player:savePlayer(this),things:saveThings(this.field),
      pair:this.rescue?.save()??null,road:this.road?.save(),guns:saveGuns(this),orders:{...this.orders},captive:{...this.captive},tail:{...this.tail},first:this.first
    }
  }
  restore(world){
    for(const record of world.people) restoreActor(this,record)
    restoreGuns(this,world.guns)
    restoreThings(this.field,world.things)
    restorePlayer(this,world.player)
    this.pairState=world.pair
    this.orders={...world.orders}
    this.captive={...world.captive}
    this.tail={...world.tail}
    this.first=world.first
  }
  // Only while nobody is on top of the player, and he isn't being shot at from
  // three sides, so a retry is never a trap.
  mark(){this.marking=true}
  checkpoint(){
    if(!this.marking || this.hauling || this.vault || this.sinceHit<1.2 || this.p.hp<=0) return
    if(this.alive.some(a=>!a.held && distance(a,this.p)<7)) return
    if(this.alive.filter(a=>!a.held && !a.retreating && a.target===this.p && distance(a,this.p)<28).length>1) return
    this.marking=false
    this.checkpointTime=this.runTime
    const {before,tries,...last}=this.saved
    this.saved=Object.assign(this.record(),last.stage===this.stage && last.road?.beat===this.road.beat && {before:last})
    this.checkpoints++
  }

  // ---- Voices ------------------------------------------------------------
  tell(...keys){
    this.talk.push(...keys.map((key,i)=>({key,until:this.clock+7+i*5})))
  }
  // Something has just changed in front of everyone. It can't wait its turn.
  shout(key){
    // First he has to hear what this is about.
    if(['reserves','hunters','loss'].includes(key) && this.talk.some(line=>['pull','need'].includes(line.key))) return
    this.talk=this.talk.filter(line=>line.key!==key)
    this.talk.unshift({key,until:this.clock+4})
  }
  voice(name){
    if(name==='Jun-seo') return this.p
    if(name==='Rifleman' || name==='Soldier'){
      const near=this.people.filter(a=>a.hp && !a.hidden && !a.held && distance(a,this.p)<40 &&
        (name==='Soldier'?a.side<0:a.side===1 && !a.name && a!==this.p))
      return near.sort((a,b)=>distance(a,this.p)-distance(b,this.p))[0]
    }
    const actor=this.people.find(a=>a.name===name)
    return actor?.hp && distance(actor,this.p)<48?actor:null
  }
  actorFor(){return this.caller===this.p?null:this.caller}
  // Is somebody where the player would see his face without turning round?
  faces(a,angle=.6,far=7){
    const {p}=this,turn=bearing(p,a)-p.yaw
    return distance(p,a)<far && Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))<angle && this.field.visible(p,a,p.y,1.4)
  }
  // Whoever has something to tell the player comes round in front of him. On
  // the move he runs on ahead. In a fight he shouts it from where he is.
  comeRound(a,dt){
    const {p,clock}=this
    const mine=this.queue.length && this.caller===a || this.talk.length && lines[this.talk[0].key].startsWith(a.name)
    if(!mine || this.hauling || this.leaning || a.stun>0 || a.mind.pressure>.4) return false
    if(this.alive.some(b=>!b.held && !b.retreating && b.target && distance(a,b)<45)) return false
    const gap=distance(a,p)
    a.target=null
    a.guardPoint=null
    if(gap>1.9 && this.faces(a,.62,5.5)){
      // Half turned to the road at first, down a little with the rounds going over.
      const road=Math.sin(bearing(a,this.rescue.chest)-bearing(a,p)),low=this.stage?0:.24
      const turn=bearing(a,p)+(this.stage?0:.35*Math.sign(road))-a.yaw
      a.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*6,dt*6)
      a.duck=low+((a.duck||0)-low)*Math.exp(-dt*8)
      return true
    }
    return this.stepBefore(a,dt,p.speed>1?3.4:2.5)
  }
  // Hit and still on his feet: as soon as it is quiet he ties it up, before he
  // walks on or while he talks.
  tiesUp(a,dt){
    const mine=this.queue.length && this.caller===a
    if(a.side!==1 || !a.wound || a.bandaged && !a.impact || a.stun>0 || a.walk || this.hauling && a===this.lee || a===this.scout && this.leaning ||
      this.clock-(this.hostileShotAt??-99)<3 || this.alive.some(b=>!b.held && !b.retreating && b.target && distance(a,b)<45) ||
      mine && !this.faces(a,.62,5.5) || !mine && distance(a,this.p)>16){
      if(a.pose==='bind') a.pose=null
      return false
    }
    Object.assign(a,{pose:'bind',bandaged:false,impact:null,target:null,duck:(a.duck||0)*Math.exp(-dt*8),tying:(a.tying||0)+dt})
    if(a.tying>tyingTime) Object.assign(a,{pose:null,tying:0,bandaged:true})
    return true
  }
  // A spot in front of the player's eyes, on the side he is coming from.
  stepBefore(a,dt,range){
    const {p}=this,gap=distance(a,p)
    const side=Math.sin(bearing(p,a)-p.yaw)<0?-1:1
    for(const angle of [side*.4,-side*.4,side*.8]){
      const spot=point(p.x+range*Math.sin(p.yaw+angle),p.d+range*Math.cos(p.yaw+angle))
      if(!this.field.open(spot.x,spot.d,.36) || !this.field.visible(p,spot,p.y,1.4)) continue
      a.duck=(a.duck||0)*Math.exp(-dt*8)
      routePastPlayer(this,a,spot)
      this.walk(a,spot,Math.max(gap>6?5.4:3.2,Math.min(6.4,(p.speed||0)+1.3)),dt)
      return true
    }
    return false
  }
  speak(){
    if(this.queue.length){
      if(this.clock<this.callUntil && this.caller?.hp) return
      this.queue.length=0
      this.caller=null
      this.callUntil=this.clock+(breath[this.saying]??.2)
      return
    }
    if(this.clock<this.callUntil) return
    while(this.talk.length){
      const {key,until}=this.talk[0]
      const line=lines[key]
      const [name]=line.split('|')
      const actor=this.voice(name)
      // What matters is said to his face, if they can get there in time.
      if(patient.has(key) && actor && !this.faces(actor,.75,11)){
        if(this.awaited?.key!==key) this.awaited={key,at:this.clock}
        if(this.clock-this.awaited.at<4.5) return
        this.talk[0].until=Infinity
      }
      this.talk.shift()
      if(!actor || this.clock>until || this.stale(key)) continue
      this.caller=actor
      this.queue[0]=line
      this.saying=key
      this.callUntil=this.clock+airtime(line,lines[this.talk[0]?.key])
      return
    }
  }
  // A plan nobody needs any more isn't worth saying out loud.
  stale(key){
    const {rescue}=this
    if(['there','pull'].includes(key)) return !rescue.unresolved || this.hauling
    if(['leave','hush','fading','going','now'].includes(key)) return !rescue.unresolved || !!rescue.helper?.carrying
    if(key==='hunters') return !this.standing('hunter').length
    if(key==='messenger') return !['waiting','running'].includes(this.orders.state)
    if(key==='dropped') return this.orders.state!=='dropped'
    if(key==='need') return ['taken','fetched'].includes(this.orders.state) || this.captive.state==='free' || !!this.first
    return false
  }
  once(key){
    if(this.beats.has(key)) return false
    this.beats.add(key)
    return true
  }

  // ---- What the player can put a hand on ---------------------------------
  get reachable(){
    const {p,rescue,things,scout,orders}=this
    if(this.hauling || this.vault || p.jump || p.slide) return null
    const near=(spot,range)=>distance(p,spot)<range && Math.cos(bearing(p,spot)-p.yaw)>.1
    if(rescue.reachable) return {kind:'lift',label:rescue.hand?'Take Deok-jae’s other arm':'Pull Deok-jae out',time:.45}
    if(things.gate.state==='barred' && reach(p,things.gate)<1.15 && p.x<things.gate.x){
      return {kind:'gate',label:'Lift the bar',time:.4}
    }
    if(!scout.side && this.captive.state!=='free' && this.canAid(scout) && !this.guarded(scout)){
      return {kind:'free',label:'Cut Nam-il loose',time:.9}
    }
    const packet=this.packet
    if(packet && near(packet,1.75) && this.field.visible(p,packet,p.y,packet.y+.15)) return {kind:'orders',label:'Take the orders',time:.25}
    return null
  }
  guarded(a){return this.alive.some(b=>!b.retreating && distance(a,b)<2.4 && b.stun<=0)}
  // Where the sealed orders are lying, if anyone could pick them up.
  get packet(){
    const {state}=this.orders
    if(state==='dropped') return {x:this.orders.x,d:this.orders.d,y:.05,yaw:this.orders.yaw||0}
    if(state==='delivered') return {x:desk.x,d:desk.d,y:.78,yaw:.4}
    return null
  }
  get runner(){
    return ['waiting','running'].includes(this.orders.state)?this.find(this.orders.carrier||'runner'):null
  }
  get near(){return !!this.offer}
  get prompt(){
    if(this.hauling) return 'E  ·  Set him down'
    if(this.offer) return 'Hold E  ·  '+this.offer.label
    return ''
  }
  get treating(){return this.dressing?this.patient:this.signalTime && this.offer?.kind==='free'?this.scout:null}
  get aidProgress(){return this.dressing || this.signalTime || this.helpTime}
  // The first minutes have enough keys without that one.
  get arcade(){return this.stage>0}
  get handsBusy(){return !!(this.vault || this.signalTime || this.helpTime || this.dressing || this.hauling)}
  get haulSpeed(){return this.rescue.hand?1.98:1.3}
  get haulWeight(){return this.hauling?this.rescue.hand?.65:1:0}
  handle(dt,input){
    const pressed=input.interact && !this.pressing
    this.pressing=!!input.interact
    if(this.hauling){
      this.offer=null
      this.signalTime=0
      // Off the road his friend can manage alone, and hands go back to the rifle.
      const arrived=this.rescue.state==='safe' && this.rescue.hand
      if(pressed || input.aim || arrived) this.rescue.release()
      return
    }
    const offer=this.reachable
    if(!offer || offer.kind!==this.offer?.kind) this.heldFor=0
    this.offer=offer
    // The key has to go down on this, not still be held from the last thing.
    if(pressed) this.grasping=offer?.kind
    if(!input.interact || input.fire || !offer || this.grasping!==offer.kind){
      this.signalTime=this.heldFor=0
      return
    }
    this.heldFor+=dt
    this.signalTime=Math.min(1,this.heldFor/offer.time)
    if(this.signalTime<1) return
    this.signalTime=this.heldFor=0
    this.grasping=this.offer=null
    this.act(offer.kind)
  }
  act(kind){
    if(kind==='lift'){
      this.rescue.take()
      if(this.once('shoulder')) this.shout('shoulder')
    }
    if(kind==='gate') change(this,this.things.gate,'open',this.p)
    if(kind==='orders') this.takeOrders()
    if(kind==='free') this.free()
  }
  trigger(){
    // Reaching for the rifle lets go of him first.
    if(this.hauling) return this.rescue.release()
    super.trigger()
  }
  // Scenery that opened or broke is news to both sides.
  changed(thing,{to,part}={}){
    if(thing.id==='gate' && (to==='open' || to==='broken')){
      this.things.gate.openedAt=this.clock
      if(this.rescue.unresolved && this.once('gate')) this.shout('gate')
      this.gateSeen=this.clock+2.6
    }
    if(thing.id==='cart' && to==='broken' && this.rescue.unresolved && this.once('fallen')) this.shout('fallen')
    if(part!=null) this.field.grid.clear()
  }

  // ---- Bringing the world to the player ----------------------------------
  unseenBy(a){
    if(this.locked) return true
    if(a.unit==='yard' || this.stage) return false
    // Until they look past the cart there are only two men on that road.
    if(!this.noticed && (this.shots || this.p.d>9 || this.clock>this.alertAt || this.hauling || this.sinceHit<8)) this.noticed=true
    return !this.noticed
  }
  damage(actor,amount,at,shooter){
    const {rescue}=this
    if(actor===rescue.wounded && actor.hp){
      // A second wound costs blood, and blood is what he is running out of.
      rescue.blood=Math.max(0,rescue.blood-26)
      this.emit('blood',at)
      return
    }
    if(this.road.spares(actor,amount)) return
    // He is quick and it is a long shot. Stopping him is left to the player.
    if(actor===this.runner && shooter?.side===1 && shooter!==this.p) return
    // With that thing firing at them his friends don't aim, they only shoot.
    if(actor.unit==='crew' && shooter?.side===1 && shooter!==this.p && !this.road.bomber) return
    super.damage(actor,amount,at,shooter)
    if(actor.unit==='column' && !able(actor)) this.lose(actor)
    // From now on he leans on somebody, today and tomorrow.
    if(actor===this.scout && actor.side===1) actor.hurt=true
    if(actor.side!==1 || actor===this.p || actor.hp) return
    if(actor.unit==='column') return
    if(actor===rescue.carrier && rescue.wounded.hp) this.shout('widow')
    // Everybody hears it the first time. After that they can see it.
    else if(distance(this.p,actor)<26 && this.once('loss'+this.stage)) this.shout('loss')
  }
  // Seong-ho calls each of his four by name, once.
  lose(a){
    const {tail}=this
    if(tail.fell?.key!==a.key || !a.hp) tail.fell={key:a.key,name:nameOf(this,a).en.split(' ')[1],at:this.clock}
    if(this.once(a.key)) this.shout(a.key)
  }
  leave(a,exit){
    if(a.retreating) return
    Object.assign(a,{retreating:true,exit,guardPoint:null,held:false,waypoint:null})
  }
  breakPicket(){
    if(!this.once('broken')) return
    for(const a of [...this.unit('picket'),...this.unit('hunter'),...this.unit('yard')]){
      this.leave(a,point(a.x<0?-outside:outside,34))
    }
    this.tell('withdraw')
  }
  // The picket was sent to finish the two men behind the cart. Each man keeps
  // at it until somebody gives him a better reason to shift his rifle.
  harass(a,dt){
    const {rescue,clock,things}=this
    const m=a.mind
    if(a.stun>0) return false
    if(!rescue.unresolved) return this.dugIn(a,dt)
    const {cooldown,target:before}=a
    if(clock>=m.decideAt){
      if(before?.mark) a.target=null
      observe(this,a)
    }
    const {target}=a
    const pair=rescue.people.includes(target)
    // The first volley goes into the cart while the two of them get behind it.
    const caught=rescue.state!=='dragging' && target && (pair || target===rescue.helper)
    if(m.pressure>.42 || target===this.p || caught) return this.dugIn(a,dt)
    // The men on the wings trade shots with the rifles at the road mouth.
    if(target && !target.mark && !pair && ['picket3','picket4'].includes(a.key)) return this.dugIn(a,dt)
    const {cart}=things
    const mark=a.cartMark??={mark:true,hp:1,side:1,duck:.75,x:cart.x+(m.roll()-.5)*2,d:cart.d+cart.l/2+.1}
    a.target=mark
    // Glancing at the road costs him nothing. He was already on his aim.
    if(before?.mark) a.cooldown=cooldown
    trackContact(this,a,mark)
    const up=a.cooldown<.8 || clock-a.shotAt<.4
    a.duck=(a.duck||0)+(Number(!up)-(a.duck||0))*(1-Math.exp(-dt*8))
    const turn=bearing(a,mark)-a.yaw
    a.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*4,dt*4)
    a.aim=up?1:.4
    if(a.guardPoint && distance(a,a.guardPoint)>.5){
      this.walk(a,a.guardPoint,2.4,dt)
      return true
    }
    if(a.cooldown<=0 && a.duck<.12 && Math.abs(turn)<.2){
      fireRifle(this,a,1.15)
      a.cooldown=Math.max(a.cooldown,1.7)+2.1*m.roll()
    }
    return true
  }
  // A man behind the roadblock shows himself to fire and not before. A round
  // past his ear keeps him down longer, so pinning him buys a real crossing.
  dugIn(a,dt){
    const {clock}=this,{mind:m,target}=a
    if(!a.guardPoint || distance(a,a.guardPoint)>.7 || !target?.hp || distance(a,target)<9) return false
    if(clock>=m.decideAt) observe(this,a)
    if(!a.target?.hp || a.target.mark) return false
    m.pressure=Math.max(0,m.pressure-dt*.51)
    if(m.pressure>.3) a.cooldown=Math.max(a.cooldown,.75+1.3*m.pressure)
    const up=a.cooldown<.68 || clock-a.shotAt<.32
    a.duck=(a.duck||0)+(Number(!up)-(a.duck||0))*(1-Math.exp(-dt*9))
    const turn=bearing(a,a.target)-a.yaw
    const angle=Math.atan2(Math.sin(turn),Math.cos(turn))
    a.yaw+=clamp(angle,-dt*5,dt*5)
    a.aim=up?1:.5
    if(a.cooldown>0 || a.duck>.14 || Math.abs(angle)>.15) return true
    const range=distance(a,a.target)
    fireRifle(this,a,a.target===this.p?Math.sqrt(this.playerHitChance(range,a)/Battle.prototype.playerHitChance.call(this,range)):1)
    a.cooldown=Math.max(a.cooldown,1.9)
    return true
  }
  // How wide the soldiers shoot at anybody but the player. The raid is long and
  // his friends are out on an open road. At the rear guard they fire into the
  // haze until he is near enough to do something about it.
  get scatter(){
    if(this.stage===2 && this.mentor) return this.tail.seen?{story:1.8,veteran:1}[this.difficulty]??1.2:9
    // The men beside the gun pay for it: that is where everybody aims.
    return this.stage?1.05:this.road.beat==='last'?.8:1.5
  }
  // On the road most of them are firing at smoke. Later there are fewer men on
  // either side, and they know what they are doing.
  get drill(){return this.stage?1:3}
  // Whether they come on or give up is decided by what happens to the two men,
  // and not by counting heads.
  get steadfast(){return !this.stage}
  // Rifles rested on the roadblock carry further than a man firing on the run.
  playerHitChance(range,a){
    const base=super.playerHitChance(range)
    // From the far side of the crossroads he is only a coat in the smoke.
    // Whoever has just run half a mile up the road is out of breath.
    if(['mass','main'].includes(a?.unit)) return base*.5
    if(a?.unit!=='picket' || !a.guardPoint || this.difficulty==='story') return base*(range>30?.6:1)
    return base*clamp(range/13,1,1.8)
  }
  // Follow a set of points on foot, dropping the errand for a fight.
  patrol(a,path,speed,dt){
    const {clock}=this
    if(clock>=a.mind.decideAt) observe(this,a)
    if(a.target?.hp || a.stun>0) return false
    const goal=path[a.leg]
    if(!goal) return false
    if(distance(a,goal)<1.1) a.leg++
    else this.walk(a,goal,speed,dt)
    a.guardPoint=null
    return true
  }
  ai(a,dt){
    if(this.rescue.holds(a) || a.held || a.hidden) return
    // The first thought of the day sets his training and temper.
    if(!a.mind?.skill) return super.ai(a,dt)
    if(a.retreating) return super.ai(a,dt)
    if(a===this.runner){
      // Shooting at him is one way of telling him to go.
      if(this.orders.state==='waiting') this.release()
      return this.run(a,dt)
    }
    if(a.unit==='crew' && this.road.toGun(a,dt)) return
    // They keep their distance until the gun has had its say.
    if(['mass','main'].includes(a.unit) && assault(this,a,dt,this.stage===2?this.tail.across>16:!!this.stage || this.road.t>16)) return
    if(a.feeding && this.serve(a,dt)) return
    if(a===this.lee && (this.road.kneel(a,dt) || this.road.offer(a,dt))) return
    if(!this.stage && a.key?.startsWith('rifle') && (a.key==='rifle7' && this.road.ahead(a,dt) || this.road.volunteers(a,dt))) return
    if(a.unit==='picket' && (a.leg!=null && this.road.rush(a,dt) || this.harass(a,dt))) return
    if(a.unit?.startsWith('flank') && this.road.round(a,dt)) return
    if(a.unit==='hunter' && this.road.round(a,dt)) return
    if(a.unit==='yard' && this.rummage(a,dt)) return
    if(a.unit==='escort' && this.shield(a,dt)) return
    if(this.orders.state==='fetched' && a.key===this.orders.carrier){
      const goal=this.orders.picked?this.p:this.orders
      if(distance(a,goal)>.8){
        this.walk(a,goal,4.6,dt)
        return
      }
    }
    if(a.unit==='market' && this.captive.state==='marching' && this.march(a,dt)) return
    if(['south','storm'].includes(a.unit) && a.guardPoint && distance(a,a.guardPoint)>2.2 && !(a.target===this.p && distance(a,this.p)<11)){
      this.walk(a,a.guardPoint,4.4,dt)
      if(this.clock>=a.mind.decideAt) observe(this,a)
      return
    }
    if(a===this.lee && this.fetchScout(a,dt)) return
    // Talking can wait until he has got him round the corner.
    if(a===this.lee && this.leaning && this.sheltering) return this.support(dt)
    if(this.tiesUp(a,dt)) return
    // At the end of the day everybody who has something to say comes over.
    if((a===this.lee || this.stage===3 && a.name) && this.comeRound(a,dt)) return
    if(a===this.scout && this.lag(a,dt)) return
    if(a===this.lee && this.leaning) return this.support(dt)
    if((a.unit==='column' || a===this.mentor) && this.fallBackInPairs(a,dt)) return
    super.ai(a,dt)
  }
  // One man has gone in after the rice. His back is to the wall.
  rummage(a,dt){
    const m=a.mind
    // The shooting on the road is loud and constant. He only turns for a man
    // in the yard with him, or a round into it.
    const {p}=this
    const visitor=p.x<-3.5 && p.x>-9 && p.d>7 && p.d<23
    if(visitor && this.clock>=m.decideAt) observe(this,a)
    if(!visitor) a.target=null
    if(a.target===p || m.pressure>.2 || a.hp<100) return false
    a.target=null
    a.duck=.42+.1*Math.sin(this.clock*2.1)
    a.yaw=-2+.35*Math.sin(this.clock*.7)
    a.aim=0
    return true
  }

  // ---- The runner --------------------------------------------------------
  run(a,dt){
    const {orders,clock,p}=this
    if(a.stun>0 || orders.state!=='running') return
    const goal=runnerRoute[orders.leg]
    const chased=distance(a,p)<13 && this.field.visible(a,p,1.5,p.y)
    if(orders.rest>0 && !chased){
      orders.rest-=dt
      const turn=bearing(a,junction)+.7*Math.sin(clock*1.7)-a.yaw
      a.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*4,dt*4)
      a.duck=.97
      return
    }
    a.duck=0
    const base={story:3.7,resistance:4.15,veteran:4.45}[this.difficulty]??4.15
    routePastPlayer(this,a,goal)
    this.walk(a,goal,chased?base+.55:base,dt)
    if(distance(a,goal)>1) return
    orders.leg++
    if(orders.leg===3){
      orders.rest=8
      this.emit('runnerWhistle',a)
    }
    if(orders.leg===5) orders.rest=5
    if(orders.leg===runnerRoute.length) this.deliver(a)
  }
  // His two escorts hold the gate behind him, then follow him in.
  shield(a,dt){
    const {orders}=this
    if(this.clock>=a.mind.decideAt) observe(this,a)
    if(a.target?.hp || a.stun>0) return false
    if(orders.state==='delivered' || orders.leg>4){
      a.guardPoint=null
      const goal=orders.state==='running'?runnerRoute[Math.min(orders.leg,runnerRoute.length-1)]:northPost
      if(distance(a,goal)<3){
        a.guardPoint=point(a.x,a.d)
        return false
      }
      this.walk(a,goal,3.6,dt)
      return true
    }
    if(!a.guardPoint || distance(a,a.guardPoint)<1) return false
    this.walk(a,a.guardPoint,4.3,dt)
    return true
  }
  deliver(a){
    Object.assign(this.orders,{state:'delivered',carrier:null})
    a.guardPoint=northPost
    this.emit('signal',a)
    for(const b of this.unit('post')) b.held=false
    this.shout('delivered')
  }
  takeOrders(){
    this.orders.intercepted=this.orders.state==='dropped' && !this.beats.has('told')
    this.orders.state='taken'
    this.first??=1
    this.emit('ready')
    this.mark()
  }
  // Someone on his own side will pick the packet up if nobody stops them.
  chase(dt){
    const {orders}=this
    if(orders.state==='running'||orders.state==='waiting'){
      const a=this.find(orders.carrier||'runner')
      if(a.hp && !a.downed && !a.fled) return
      Object.assign(orders,{state:'dropped',x:a.x+.2,d:a.d,yaw:a.yaw,at:0})
      if(distance(a,this.p)<45) this.shout('caught')
    }
    if(orders.state==='fetched') return this.fetch(dt)
    if(orders.state!=='dropped') return
    orders.at=(orders.at||0)+dt
    const helper=this.alive.filter(a=>!a.retreating && !a.held && ['escort','runner','post','market'].includes(a.unit) &&
      distance(a,orders)<15).sort((a,b)=>distance(a,orders)-distance(b,orders))[0]
    // Shot down a long way from the player, with nobody left to pick it up:
    // one of the rifles brings it over instead of making him walk back.
    if(!helper && orders.at>5 && distance(this.p,orders)>26){
      const rifle=this.rifles
        .sort((a,b)=>distance(a,orders)-distance(b,orders))[0]
      if(rifle){
        Object.assign(orders,{state:'fetched',carrier:rifle.key,picked:false})
        return
      }
    }
    if(orders.at<4.5 || !helper || helper.mind?.pressure>.42 || helper.stun>0) return
    if(distance(helper,orders)>.8){
      this.walk(helper,orders,4.2,dt)
      return
    }
    Object.assign(orders,{state:'running',carrier:helper.key,rest:0,
      leg:runnerRoute.reduce((best,pos,i)=>i>=orders.leg && distance(helper,pos)<distance(helper,runnerRoute[best])?i:best,Math.min(orders.leg,runnerRoute.length-1))})
    Object.assign(helper,{guardPoint:null,target:null})
    this.shout('passed')
  }

  fetch(dt){
    const {orders,p}=this,a=this.find(orders.carrier)
    if(!a?.hp){
      Object.assign(orders,{state:'dropped',at:0},orders.picked && a && {x:a.x+.2,d:a.d,yaw:a.yaw})
      return
    }
    a.guardPoint=null
    if(!orders.picked){
      if(distance(a,orders)<.9) orders.picked=true
      return
    }
    if(distance(a,p)<2.4 && this.field.visible(a,p,1.5,p.y)){
      this.shout('fetched')
      orders.state='dropped'
      this.takeOrders()
      a.guardPoint=point(a.x,a.d)
    }
  }

  // ---- The scout ---------------------------------------------------------
  march(a,dt){
    const {scout,captive}=this
    const m=a.mind
    if(this.clock>=m.decideAt) observe(this,a)
    if(a.target?.hp && distance(a,a.target)<26 || a.stun>0) return false
    const i=this.unit('market').indexOf(a)
    // Three take him north. The rest stay to hold the market.
    if(i>2) return false
    const yaw=scout.yaw
    const [side,ahead]=[[.9,1.3],[-1,.2],[.3,-1.7]][i]||[0,-2]
    const spot=point(scout.x+ahead*Math.sin(yaw)+side*Math.cos(yaw),scout.d+ahead*Math.cos(yaw)-side*Math.sin(yaw))
    if(distance(a,spot)>.5) this.walk(a,spot,distance(a,spot)>3?3.4:2.15,dt)
    a.guardPoint=null
    a.aim=.2
    if(captive.leg===marchRoute.length) a.guardPoint=point(northPost.x+1.8*(i-1),northPost.d+1.4)
    return true
  }
  escortScout(dt){
    const {captive,scout}=this
    if(captive.state!=='marching') return
    const guards=this.unit('market').filter(a=>!a.retreating && distance(a,scout)<7)
    // He drags his feet, and stops the moment their eyes are off him.
    if(!guards.length || guards.some(a=>a.target?.hp && distance(a,a.target)<26)) return
    const goal=marchRoute[captive.leg]
    if(distance(scout,goal)<.9){
      captive.leg++
      scout.waypoint=null
      if(captive.leg<marchRoute.length) return
      captive.state='post'
      scout.yaw=2.2
      for(const [i,a] of this.unit('market').slice(0,3).entries()) a.guardPoint=point(northPost.x+1.8*(i-1),northPost.d+1.4)
      return
    }
    this.walk(scout,goal,1.85,dt)
  }
  free(){
    const {scout,captive}=this
    const hurt=captive.state!=='held'
    captive.state='free'
    this.first??=-1
    Object.assign(scout,{side:1,pose:null,down:0,bandaged:true,stun:.6,escortSide:1,hurt,seated:false,waypoint:null})
    this.emit('ready')
    if(!hurt) this.leadUntil=this.clock+26
    this.tell(hurt?'bruised':this.orders.state==='running'?'untied':'guarded')
    this.mark()
  }
  // Hurt, he keeps up as best he can. Fit, he knows the way round.
  lag(a,dt){
    const {captive}=this
    if(captive.state!=='free') return true
    if(a.hurt){
      a.aim=0
      if(this.leaning) return true
      const goal=this.sheltering?corner:this.p,gap=distance(a,goal)
      if(this.sheltering && gap<1.2){
        this.once('rested')
        a.yaw=0
        a.duck=(a.duck||0)+(.8-(a.duck||0))*(1-Math.exp(-dt*6))
      }else if(gap>(this.sheltering?.8:2.4)) this.walk(a,goal,gap>14?3:2.5,dt)
      else a.yaw=bearing(a,this.p)
      return true
    }
    if(this.clock>=(this.leadUntil||0) || this.orders.state!=='running' || a.stun>0) return false
    const i=a.leg??=0
    const goal=shortcut[i]
    if(!goal){
      this.leadUntil=0
      return false
    }
    if(distance(a,goal)<1.2) a.leg++
    // He looks back rather than running off alone.
    else if(distance(a,this.p)<13 || distance(this.p,goal)<distance(a,goal)) this.walk(a,goal,5.2,dt)
    else a.yaw=bearing(a,this.p)
    return true
  }
  // He didn't get him back only to leave him lying somewhere.
  fetchScout(a,dt){
    const {scout,clock}=this,{mind:m}=a
    if(!scout.downed || scout.side!==1) return false
    if(!m.aiding && clock>=(m.aidAt||0)) Object.assign(m,{aiding:scout,aidTime:0,step:null})
    return m.aiding===scout && tend(this,a,dt)
  }
  // Once the bell has gone he can't stay up there with one good leg.
  get sheltering(){return this.stage===2 && !!this.warned}
  get leaning(){
    const {lee,scout}=this
    return !(this.sheltering && this.beats.has('rested')) && !!scout?.hurt && scout.hp && !scout.downed && lee?.hp && !lee.downed && !lee.mind?.aiding && this.rescue.helper!==lee && this.stage>=2 && this.captive.state==='free'
  }
  support(dt){
    const {lee,scout,p}=this
    const gap=distance(lee,p)
    const together=distance(lee,scout)
    if(together>1.3) this.walk(lee,scout,4.4,dt)
    else if(this.sheltering){
      if(distance(lee,corner)>1.2) this.walk(lee,corner,3.3,dt)
      else this.once('rested')
    }
    else if(gap>3){
      const goal=this.stage===3 && !this.fightNear?camp:p
      this.walk(lee,distance(lee,goal)>1.5?goal:p,2.55,dt)
    }else lee.yaw=p.yaw
    const close=together<1.4
    // Down on one knee together while the rounds go over.
    const low=!lee.walk && gunfire(this,lee)?.58:0
    for(const a of [lee,scout]) a.duck=Math.max(0,(a.duck||0)+clamp(low-(a.duck||0),-dt*4,dt*4))
    Object.assign(lee,{support:close?1:0,supportWeight:close?1:0,aim:0})
    Object.assign(scout,{support:close?-1:0,supportWeight:close?1:0})
    if(!close) return
    const spot=point(lee.x-.52*Math.cos(lee.yaw),lee.d+.52*Math.sin(lee.yaw))
    const step=Math.min(distance(scout,spot),3.2*dt),angle=bearing(scout,spot)
    this.field.move(scout,Math.sin(angle)*step,Math.cos(angle)*step)
    scout.yaw=lee.yaw
    scout.walk=lee.walk
  }
  get fightNear(){return this.standing('south').some(a=>distance(a,this.lee)<16 && a.target)}

  // ---- The rear guard ----------------------------------------------------
  callRearGuard(){
    // They come out from behind the last houses on the north road, the old man
    // last of all, and the men hunting them come over the rise after that.
    const [last,...men]=arrive(this,[.6,...lanes].map((x,i)=>point(x,bounds[0]+(i?i%3:4)*1.1)),{min:34})
    for(const [i,at] of men.entries()) this.join('ally',at.x,at.d,1,{unit:'column',key:'column'+i,who:rearGuard[i],onward:true,leg:-1})
    this.join('mentor',last.x,last.d,1,{name:'Seong-ho',key:'seongho',story:true,vital:true,leg:-1,yaw:0})
    this.mentor=this.find('seongho')
    const behind=arrive(this,Array.from({length:this.difficulty==='story'?4:6},(_,i)=>point((i%3-1)*2.6,bounds[0]+32+3*Math.floor(i/3))),{min:70})
    for(const [i,at] of behind.entries()) this.enemy(at,'tail',{key:'tail'+i,face:point(0,60)})
    this.tell('coming')
  }
  // Where he runs to: the nearest thing to that line that will hide him from
  // the men behind, on his own side of the road if there is one.
  standFor(a,leg){
    if(a.stand?.leg===leg) return a.stand
    const at=this.field.nearest(a===this.mentor?.9:lanes[Number(a.key.at(-1))]??0,bounds[leg]+(a===this.mentor?2.5:0))
    const men=[...this.column,this.mentor]
    const spot=findCover(this,{...a,x:at.x,d:at.d},point(0,bounds[leg]+22),{reach:8,want:22,keep:9,
      clear:s=>!men.some(b=>b!==a && b.stand && distance(b.stand,s)<1.2)})
    return a.stand={leg,x:(spot??at).x,d:(spot??at).d}
  }
  // Two hold while two move, and the old man never goes ahead of anyone.
  fallBackInPairs(a,dt){
    if(this.stage!==2 || !this.warned) return false
    const {tail,clock}=this
    if(a.stun>0) return true
    // Nobody is left lying in the road while there is a hand free.
    if(tend(this,a,dt)) return true
    const movers=pairOf(a)
    const goal=this.standFor(a,Math.min(bounds.length-1,(a.leg??-1)+1))
    // Everybody gets behind something first. After that they take turns for as
    // long as there is somebody on their heels.
    const turn=a.leg<0 || tail.bound%2===movers || !this.standing('tail').some(b=>distance(a,b)<48)
    if(a.d<39 && a!==this.mentor) a.clear=true
    if(a.clear){
      const post=point(goal.x*2.2,29.5)
      if(distance(a,post)>1.2){
        this.walk(a,post,4.1,dt)
        return true
      }
      a.guardPoint=post
      return false
    }
    if(!turn || clock<(a.restUntil||0)){
      // Planted, facing north, covering the other two.
      a.guardPoint=point(a.x,a.d)
      return false
    }
    a.guardPoint=null
    if(distance(a,goal)>1.1){
      routePastPlayer(this,a,goal)
      this.walk(a,goal,4.5,dt)
      return true
    }
    a.leg=(a.leg??-1)+1
    a.restUntil=clock+.6
    return true
  }
  // The bell is what lets the rear guard get away. Whoever is near enough to
  // hear it comes round through the houses to stop it.
  call(unit,count,{from,to},at=bellApproach){
    const wanted=Array.from({length:count},(_,i)=>point(from.x+1.6*i,from.d+i%2))
    for(const [i,at] of arrive(this,wanted,{min:24}).entries()) this.enemy(at,unit,{key:unit+i,face:to})
    summon(this,this.unit(unit),to,{at})
  }
  // They were waiting for it behind the last rise. Time for one magazine.
  retreatStep(dt){
    const {tail,mentor,column}=this
    if(!mentor){
      tail.quiet=(tail.quiet??5)-dt
      if(tail.quiet>0) return
      this.callRearGuard()
      return this.mark()
    }
    tail.seen||=[...column,mentor].filter(able).every(a=>distance(a,this.p)<37)
    tail.time=(tail.time||0)+dt
    const moving=[...column,mentor].filter(a=>able(a) && !a.clear && pairOf(a)===tail.bound%2)
    const settled=moving.every(a=>!a.stand || a.leg>=a.stand.leg)
    if(tail.time>5.2 || settled && tail.time>3.4){
      tail.bound++
      tail.time=0
    }
    for(const a of this.unit('tail')){
      if(!a.mind) continue
      // They follow the men they are hunting, not the player's position.
      const last=[...column,mentor].filter(able).sort((u,v)=>v.d-u.d)[0]
      a.mind.rally=last?point(last.x+(a.x>0?2:-2),last.d+7):point(a.x>0?3:-3,67)
    }
    if(this.clock>(this.heelsAt??0)){
      this.heelsAt=this.clock+4
      const last=[...column,mentor].filter(able).sort((u,v)=>v.d-u.d)[0]
      const far=this.standing('tail').filter(a=>last && distance(a,last)>34)
      if(far.length) summon(this,far,point(last.x*.5,last.d+20),{speed:4.6,at:last})
    }
    // They come through where he is hobbling along, if he is that far behind.
    if(tail.bound>=(this.scout.hurt && this.scout.x<-12?5:2) && this.once('alley')){
      this.call('alley',3,bellWest)
      this.shout('alley')
    }
    if(tail.bound>=4 && this.once('field')) this.call('field',this.intercepted?2:4,bellEast)
    if(tail.bound>=6) this.bringBelts()
    // Nothing left in it: back to the rifle.
    if(this.manning?.empty) this.manning=null
    if(mentor.d<64) this.mainForce()
    if((mentor.d<62 || distance(mentor,this.p)<14) && this.once('last')) this.tell('last')
    if(![...column,mentor].every(across)) return
    // Everybody is across. The crossroads has to hold until they are down the road.
    tail.across=(tail.across??0)+dt
    if(tail.across<26 && (tail.rows<2 || this.standing('main').length>3)) return
    this.emit('ready')
    const missing=rearGuard.length-column.length
    this.tell(['through','short','missing','missing','alone'][missing])
    this.advanceStage()
  }

  // The gun they took this morning is as good as scrap without ammunition. The
  // man they pulled off the road knows where the crew dropped the rest of it.
  bringBelts(){
    const [gun]=this.guns??[],{rescue,tail}=this,manSu=able(rescue.carrier)
    if(!gun?.locked || manSu && rescue.state==='safe') return
    // Without him somebody else has to find it first.
    const a=manSu?rescue.carrier:tail.bound>8 && (this.rifles.find(b=>b.feeding) ?? this.rifles.sort((b,c)=>distance(b,beside)-distance(c,beside))[0])
    if(!a) return
    Object.assign(a,{feeding:true,guardPoint:beside,pose:null,seated:false})
    if(distance(a,beside)>.9) return
    Object.assign(gun,{locked:false,empty:false,strips:3,rounds:30})
    if(manSu) this.shout('belts')
    this.mark()
  }
  serve(a,dt){
    // When it is time to go home he runs with the rest of them.
    const goal=this.stage===2?beside:shelter.vigil,there=distance(a,goal)<.8
    if(there && this.stage>2){
      Object.assign(a,{feeding:false,guardPoint:goal})
      return false
    }
    if(!there) this.walk(a,goal,4.6,dt)
    else a.yaw=bearing(a,this.guns[0])
    a.target=null
    a.aim=0
    a.duck=(a.duck||0)+((there?.85:0)-(a.duck||0))*(1-Math.exp(-dt*7))
    return true
  }
  get gunReady(){
    const [gun]=this.guns??[]
    return this.stage===2 && gun && !gun.locked && !gun.broken && (gun.rounds || gun.strips || gun.feeding)?gun:null
  }
  // What the old man has been running from all day.
  mainForce(){
    const {tail}=this
    tail.rows??=0
    tail.next=(tail.next??0)-1/60
    if(tail.rows>1 || tail.next>0) return
    const row=tail.rows++,count={story:3,veteran:6}[this.difficulty]??4
    tail.next=8
    const men=wave(this,'main',row,count)
    if(this.p.d>42) summon(this,men,point(.6,44),{speed:4.4,at:junction})
  }

  // ---- Reading the situation ---------------------------------------------
  get losses(){
    return this.people.filter(a=>(unnamed(a) || ['mansu','deokjae','namil'].includes(a.key)) && !a.hp).length
  }
  get outcome(){
    const {rescue,captive,orders,scout}=this
    // Somebody still bleeding when it ends only comes home if there is
    // somebody beside him to carry him.
    const left=a=>!a.hp || a.downed && a.blood!=null && ![this.p,...this.people].some(b=>b!==a && (b===this.p || able(b) && b.side===1) && distance(a,b)<17)
    return {
      manSu:left(rescue.carrier)?'lost':'home',
      deokJae:rescue.wounded.hp && ['safe','home'].includes(rescue.state)?'home':'lost',
      savedBy:rescue.savedBy,
      namIl:captive.state!=='free' || left(scout)?'lost':scout.hurt || scout.downed?'hurt':'fighting',
      ...captive.state==='free' && left(scout) && {namIlFell:true},
      orders:orders.intercepted?'intercepted':'post',first:this.first??1,losses:this.losses,fallen:fallen(this)
    }
  }
  get intercepted(){return !!this.orders.intercepted}
  get choosingSide(){return false}
  // Up to three things worth walking to, named where they stand. On the road
  // one is enough.
  get waypoints(){
    const {rescue,captive,orders,scout}=this
    if(this.stage===0) return [this.road.way].filter(Boolean)
    if(this.stage===1){
      const list=[]
      if(this.road.beat!=='over') return list
      if(captive.state!=='free') list.push({x:scout.x,d:scout.d,y:2,label:'Nam-il'})
      if(orders.state!=='taken'){
        const at=this.packet||this.runner||junction
        // Somebody is already bringing it.
        if(orders.state!=='fetched') list.push({x:at.x,d:at.d,y:2,label:this.packet?'Orders':'Messenger'})
      }
      if(rescue.unresolved && rescue.hand) list.push({...rescue.chest,y:1.1,label:'Man-su & Deok-jae'})
      return list
    }
    return []
  }
  get marker(){
    if(this.stage<2) return this.waypoints[0]
    if(this.stage===2) return this.warned?this.manning?null:this.gunReady??(this.outflanked?beside:this.mentor)??bellApproach:bellApproach
    return this.waitingFor??camp
  }
  get guideLabel(){
    if(this.stage===2) return this.warned?this.gunReady?'Machine gun':this.outflanked?'Crossroads':'Seong-ho’s men':'Warning bell'
    if(this.stage===3) return this.waitingFor?this.waitingFor.name||'Seong-ho’s men':'Camp'
    return ''
  }
  // With men in the alley and in the field the bell is no place to stay.
  get outflanked(){return this.beats.has('field') && this.p.d>44}
  get waitingFor(){
    if(this.stage!==3 || distance(this.p,camp)>7) return null
    return this.companions.filter(a=>a.d>12).sort((a,b)=>b.d-a.d)[0]??null
  }
  get objectiveTitle(){
    if(this.stage<2 && this.road.beat!=='over') return this.road.title
    if(this.stage===1){
      const free=this.captive.state==='free',taken=this.orders.state==='taken'
      if(free) return 'Take the orders from the messenger'
      if(taken) return 'Free Nam-il'
    }
    if(this.stage===2 && this.warned) return this.mentor?'Hold the road so Seong-ho can get away':'Seong-ho’s men are coming'
    if(this.stage===3 && this.standAt) return 'Hold the camp'
    if(this.stage===3 && this.waitingFor) return 'Cover them while they get in'
    return this.objective.title
  }
  get hint(){
    if(this.stage<2) return this.road.hint
    if(this.stage===2 && !this.warned) return this.closeToBonus?'':'Shoot the bell twice or ring it by hand'
    if(this.stage===2 && this.mentor){
      const {fell}=this.tail,lost=fell && this.clock-fell.at<5
      return (lost?fell.name+(this.find(fell.key)?.hp?' is hit':' is dead')+'  ·  ':'')+[...this.column,this.mentor].filter(across).length+' / '+(rearGuard.length+1)+' across'
    }
    return ''
  }
  get closeToBonus(){
    if(!this.bonus || this.vault) return false
    const gap=distance(this.p,alarmBell)
    const angle=bearing(this.p,alarmBell)
    return gap<1.7 && Math.cos(this.p.yaw-angle)>.35 &&
      this.field.ray(this.p.x,this.p.d,1.4,Math.sin(angle),Math.cos(angle),0,gap)>=gap-.4
  }
  get knockMotion(){return Math.sin(this.helpTime*2*Math.PI)**4}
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

  // ---- The course of the raid --------------------------------------------
  advanceStage(regroup=false){
    this.splits.push({position:point(this.p.x,this.p.d),seconds:this.runTime-this.stageTime,
      shots:this.shots,hits:this.hits,title:this.objectiveTitle,side:this.first,intercepted:this.intercepted})
    this.stageTime=this.runTime
    this.stage++
    if(regroup) this.regroup()
    else this.enter(false)
    this.checkpointTime=this.runTime
    this.saved=this.splits.at(-1).world=this.record()
    this.checkpoints++
  }
  settle(quiet){
    const {rescue}=this,{carrier,wounded}=rescue
    Object.assign(wounded,{side:0,duck:0,down:1,bandaged:true})
    if(!rescue.hand) return
    carrier.guardPoint=this.stage?gateSpot:point(shelter.vigil.x,shelter.vigil.d)
    // Only somebody near enough to see it hears him.
    if(!quiet && distance(this.p,carrier)<14){
      this.tell('safe')
    }
  }
  // The second telling starts where he is lying. In the campaign there is a
  // year in between.
  pastRoad(){
    const only=this.part==='road'
    this.advanceStage(true)
    if(only) this.done=true
    else{
      this.curtain={from:-9,opens:this.clock+.7}
      this.enter(true)
    }
    this.emit('combat',!only)
  }
  // Write the crossroads down as they will be found again, a few seconds on.
  regroup(){
    for(const unit of ['picket','hunter','yard','storm','crew','mass','flankEast','flankWest']) for(const a of this.unit(unit)) Object.assign(a,{fled:true,hidden:true,retreating:false})
    for(const a of this.trap) Object.assign(a,{hidden:['runner','escort'].includes(a.unit),held:true})
    if(this.rescue.hand && this.rescue.state==='home') this.rescue.carrier.guardPoint=gateSpot
    const [gun]=this.guns
    Object.assign(gun,{...gunSpot,spot:gunSpot,state:'up',out:true,broken:false,rounds:0,strips:0,feeding:0,locked:true,crew:[],yaw:0,aim:0})
    this.locked=false
    Object.assign(this.p,{x:gunSpot.x+1.3,d:gunSpot.d-1.9,yaw:0,pitch:0,tilt:0,hp:70,y:1.57})
    Object.assign(this,{kind:'long',ammo:{long:4,short:9},reload:0,swap:0})
    this.rifles.forEach((a,i)=>Object.assign(a,crossroads[i%crossroads.length],{yaw:0,guardPoint:crossroads[i%crossroads.length]}))
    // The hurt have been seen to by then, or it is too late for them.
    for(const a of this.people) if(a.side>0 && a.downed){
      bandage(a,60)
      Object.assign(a,{rising:false,mending:0,down:0})
    }
    Object.assign(this.lee,this.field.nearest(this.p.x+.6,this.p.d+.5),{duck:.8})
    this.lee.yaw=bearing(this.lee,this.p)
    this.road=new Road(this,{beat:'rise'})
    this.road.charge()
    if(this.part==='road') this.part='rest'
  }
  atRoad(dt){this.road.update(dt)}
  atFork(dt){
    const {p,orders,captive}=this
    if(this.road.beat!=='over') return this.road.update(dt)
    // Neither thread waits while the player follows the other.
    if(captive.state==='held' && distance(p,this.scout)>24 && (p.x>13 || p.d>44 || this.clock-(this.forkAt??=this.clock)>20)){
      captive.state='marching'
      this.shout('marched')
    }
    // The shooting brings back a patrol that was out on the west road.
    if(p.x<-17 && this.once('patrol')){
      this.call('patrol',3,patrol,market)
      this.shout('reserves')
    }
    if(p.d>50 || Math.hypot(p.x-northPost.x,p.d-northPost.d)<26) for(const a of this.unit('post')) a.held=false
    if(!this.first && Math.abs(p.x)>14) this.first=Math.sign(p.x)
    if(captive.state==='post') this.scout.pose='bound'
    if(orders.state==='taken' && captive.state==='free') this.advanceStage()
  }
  atBell(dt,input){
    if(this.warned) return this.retreatStep(dt)
    if(this.closeToBonus && input.interact && !input.fire){
      const before=this.helpTime
      this.helpTime+=dt
      for(const beat of [.25,.75]) if(before<beat && this.helpTime>=beat) this.ring()
    }else this.helpTime=0
    if(!this.warned) return
    this.helpTime=0
    this.bonus=null
    this.beats.add('rung')
    this.tell('steady')
    this.mark()
  }
  // Those who came down the road together go home together. They keep between
  // him and the men behind, and move off again as soon as he does.
  bringUpRear(){
    const {p,clock}=this
    if(clock<(this.rearAt||0)) return
    this.rearAt=clock+.6
    const men=[...this.column,this.mentor,...this.rifles.filter(a=>!a.escortSide)].filter(a=>a && able(a) && !a.thinned)
    men.forEach((a,i)=>{
      const back=p.d<12?Math.max(3,p.d-3+2*(i%4)):p.d+4+3*(i%3)
      const post=a.guardPoint
      if(post && post.d-back<(i%2?5:8)) return
      a.guardPoint=this.field.nearest([-3.4,2.6,-1.2,4.4,.6][i%5],Math.min(back,29.5))
    })
  }
  onWayHome(dt){
    const {p}=this
    if(this.arrivedAt==null){
      this.pursue()
      this.bringUpRear()
      const south=this.standing('south')
      if(south.length && south.length<=1 && this.unit('south').length!==south.length) for(const a of south) this.leave(a,point(a.x<0?-outside:outside,26))
      const waiting=this.waitingFor
      this.lingering=(this.lingering||0)+(waiting?dt:0)
      if(!this.standAt && (p.d>8.6 || Math.abs(p.x)>12 || waiting && this.lingering<14)) return
      // They came after them right up to the tents.
      if(!this.standAt){
        this.standAt=this.clock
        this.follow(this.intercepted?5:7)
        // Half of them straight down the road, half round by the rocks.
        this.followers.forEach((a,i)=>summon(this,[a],i%2?point(11.8,13.4):point(.6,19),{speed:4.6,at:camp}))
        this.mark()
      }
      const stood=this.clock-this.standAt
      if(stood<45 && (stood<9 || this.followers.filter(a=>distance(a,p)<55).length>2)) return
      this.arrivedAt=this.clock
      for(const a of this.alive) this.leave(a,point(a.x<0?-outside:outside,a.d>40?90:34))
      this.homecoming()
      return
    }
    // Let the camp be a camp for a moment before the story moves on.
    const {clock}=this,said=!this.talk.length && !this.queue.length && clock>this.callUntil
    if(clock-this.arrivedAt>3 && said || clock-this.arrivedAt>24) this.done=true
    if(this.done) this.emit('combat',false)
  }
  homecoming(){
    // In the story the evening goes on in src/oxNight.js, and they are told there.
    const {deokJae,manSu,orders}=this.outcome
    if(this.campaign){
      this.tell(manSu==='home'?'ox':'oxToo')
      return this.emit('home')
    }
    const pair=deokJae==='home'?manSu==='home'?['alive','cart']:['alive']:manSu==='home'?['empty']:['neither']
    this.talk.length=0
    this.tell(...pair,orders==='intercepted'?'time':'hurry')
    this.emit('home')
  }
  update(dt,input){
    if(this.done || !this.p.hp) return
    this.stageTime??=this.runTime
    this.tick(dt,input)
    this.rescue.update(dt)
    this.chase(dt)
    this.escortScout(dt)
    spaceActors(this)
    this.speak()
    if(!this.p.hp) return
    if(this.clock>this.curtain?.opens+1.1) this.curtain=null
    this.handle(dt,input)
    if(this.rescue.state==='home' && this.once('home')) this.settle()
    if(this.scout.side) this.scout.down=Math.max(0,this.scout.down-1.4*dt)
    this[['atRoad','atFork','atBell','onWayHome'][this.stage]](dt,input)
    // Dying costs him seconds and never the road.
    if(this.road.beat!=='fell' && this.arrivedAt==null && this.runTime-this.checkpointTime>10) this.mark()
    this.checkpoint()
  }
}
