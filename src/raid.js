import {arrive} from './arrivals.js'
import {Battle} from './battle.js'
import {bearing,clamp,distance,point} from './field.js'
import {alarmBell} from './world.js'
import {spaceActors} from './spacing.js'
import {routePastPlayer} from './attention.js'
import {tend} from './fighters.js'
import {findCover} from './cover.js'
import {able,bandage} from './wounded.js'
import {fallen,unnamed} from './squadNames.js'
import {gunfire,observe} from './contacts.js'
import {summon} from './squads.js'
import {fireRifle,trackContact} from './npcFire.js'
import {Rescue} from './rescue.js'
import {restoreActor,restorePlayer,saveActor,savePlayer} from './roster.js'
import {change,reach,restoreThings,saveThings} from './objects.js'
import {bellApproach,bellEast,bellWest,camp,desk,garrison,gateSpot,junction,layRoad,market,marchRoute,marketPosts,patrol,northPost,picketPosts,runnerRoute,runnerStart,
  shelter,shortcut,start,stoneWall} from './raidLayout.js'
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
    {title:'Get your two men out of the road',waves:[12]},
    {title:'Free Nam-il and take the orders',waves:[8]},
    {title:'Ring the bell to call Seong-ho back',waves:[10]},
    {title:'Get everyone back to camp',waves:[6]}
  ]
}

// The far bounds of the rear guard's retreat down the north road.
const lull=34
const bounds=[98.8,80,66,52,41,30]
const outside=60
// Riflemen at the mouth of the camp road: behind the boulder, the crates and
// the tents. The last one looks up the way round on the right.
const roadPosts=[point(-3.2,6.9),point(3.1,14.5),point(6.3,3),point(4.7,14.6),point(11.6,10.2),point(-6.4,1.6),point(1,2.6)]
const crossroads=[point(-4.6,30.2),point(4.4,31.2),point(-1.7,31.6),point(-1.2,28.6),point(6.1,28.9),point(-2.6,26.4),point(3.4,26.6)]
// Where each of the rear guard runs, left and right of the middle of the road.
const lanes=[-1.6,1.9,-.5,-3,3.2,.4]

// Lines that wait a few seconds for their speaker to come into the picture.
const patient=new Set(['back','main','through','short','missing','ox','oxToo'])

export class Raid extends Battle {
  // part: 'road' tells only the first stop, before the story goes back a year.
  // 'rest' picks it up again from the crossroads.
  constructor(field,emit,stage=0,elapsed=0,splits=[],world=splits.at(-1)?.world,part=world?.part){
    super(field,raid.index,(name,a,b)=>{
      if(name==='enemy') this.rescue?.pass(a,b)
      if(name==='object') this.changed(a,b)
      emit(name,a,b)
    })
    this.unseenUntil=-9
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
    // He is the first thing the player sees, half turned to the road.
    const beside=stage?point(at.x-1.7,at.d-.5):point(at.x-.95,at.d+2.35)
    this.join('lee',beside.x,beside.d,1,{name:'Dong-wook',key:'dongwook',story:true,vital:true,escortSide:-1})
    for(const [i,pos] of roadPosts.entries()){
      this.join('ally',pos.x,pos.d,1,{key:'rifle'+i,guardPoint:pos,roam:15})
    }
    const home=stage>0
    this.join('ally',home?4.1:1.55,home?3.4:20.4,1,{name:'Man-su',key:'mansu'})
    this.join('ally',home?4.5:1.5,home?2.1:21.7,1,{name:'Deok-jae',key:'deokjae',yaw:0,training:'recruit'})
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
      for(const [i,x] of [-25,-27].entries()) this.enemy(point(x,30+i*2),'reserve',{key:'reserve'+i,held:true,leg:0})
      this.enemy(point(-5.15,18.4),'yard',{key:'yard',guardPoint:point(-5.15,18.4),face:point(-6.4,19)})
    }
    if(stage<2) this.layTrap()
  }
  layTrap(){
    this.enemy(runnerStart,'runner',{key:'runner',held:true,waits:true})
    this.enemy(point(13.3,42.6),'escort',{key:'escort0',held:true,guardPoint:point(35,35.4)})
    this.enemy(point(13.4,44.2),'escort',{key:'escort1',held:true,guardPoint:point(38.4,43)})
    marketPosts.forEach((pos,i)=>this.enemy(pos,'market',{key:'market'+i,held:true,guardPoint:pos,duck:i?.8:0}))
    garrison.forEach((pos,i)=>this.enemy(pos,'post',{key:'post'+i,held:true,guardPoint:pos,face:point(-6,57),duck:i?.8:0}))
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
    if(this.part==='road') for(const a of this.trap) a.hidden=true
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
      if(!reloaded) this.tell('there','ours','pull')
      else if(this.rescue.unresolved) this.tell('pull')
      this.alertAt=reloaded?0:45
    }
    if(this.stage===1){
      // Back at the crossroads, there is a breath before the whistle.
      this.prelude=this.part==='rest' && !this.beats.has('fork')
      this.rifles.forEach((a,i)=>Object.assign(a,{guardPoint:crossroads[i],base:null,roam:10,escortSide:0}))
      if(!this.prelude) this.disperse()
      if(!this.beats.has('fork')){
        this.beats.add('fork')
        const {state}=this.orders
        this.tell(...this.prelude?['back','who','name','good']:[],'scout','held',
          ...state==='taken'?[]:[['waiting','running'].includes(state)?'messenger':'dropped','need'])
      }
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
    // Whoever dies from here on doesn't have to listen to all of it again.
    // They need a moment to see what is going on, and so does he.
    if(this.prelude){
      this.mark()
      this.unseenUntil=this.clock+7
    }
    this.prelude=false
    this.raise()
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
    const intercepted=this.orders.intercepted
    if(!this.beats.has('south')){
      this.beats.add('south')
      const posts=intercepted?[point(.4,15.2),point(7.2,17.2),point(-1.9,21)]:
        [point(-1,15.2),point(.9,15.2),point(7.6,17.2),point(-1.9,21),point(4,14.6)]
      const from=arrive(this,posts.map((_,i)=>point(i%2?25+i:-24-i,24+i%3)),{min:22})
      posts.forEach((pos,i)=>this.enemy(from[i],'south',{key:'south'+i,guardPoint:pos,face:pos}))
      this.follow((intercepted?4:6)+(this.difficulty==='story'?0:2))
      this.tell(intercepted?'few':'many')
      if(this.rescue.state==='home' && this.rescue.hand){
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
  get followers(){return ['tail','alley','field'].flatMap(name=>this.standing(name))}
  follow(count){
    const short=count-this.followers.length
    if(short<=0) return
    const from=arrive(this,Array.from({length:short},(_,i)=>point(i%3*2-2,this.p.d+38+i)),{min:36})
    for(const [i,at] of from.entries()) this.enemy(at,'tail',{key:'tail'+(6+i),face:this.p})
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
      people:this.people.map(saveActor),player:{...savePlayer(this),kind:this.stowed||this.kind},things:saveThings(this.field),
      pair:this.rescue?.save()??null,orders:{...this.orders},captive:{...this.captive},tail:{...this.tail},first:this.first
    }
  }
  restore(world){
    for(const record of world.people) restoreActor(this,record)
    restoreThings(this.field,world.things)
    restorePlayer(this,world.player)
    this.pairState=world.pair
    this.orders={...world.orders}
    this.captive={...world.captive}
    this.tail={...world.tail}
    this.first=world.first
  }
  // Only while nobody is on top of the player, so a retry is never a trap.
  mark(){this.marking=true}
  checkpoint(){
    if(!this.marking || this.hauling || this.vault || this.sinceHit<1.2 || this.p.hp<=0) return
    if(this.alive.some(a=>!a.held && distance(a,this.p)<7)) return
    this.marking=false
    this.checkpointTime=this.runTime
    this.saved=this.record()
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
    const mine=this.closing!=null || this.queue.length && this.caller===a || this.talk.length && lines[this.talk[0].key].startsWith(a.name)
    if(!mine || this.hauling || this.leaning || a.stun>0 || a.mind.pressure>.4) return false
    if(this.noticed && this.closing==null && this.alive.some(b=>!b.held && !b.retreating && b.target && distance(a,b)<45)) return false
    const close=this.closing!=null,gap=distance(a,p)
    a.target=null
    a.guardPoint=null
    if(gap>1.5 && this.faces(a,close?.3:.62,close?2.7:5.5)){
      // Half turned to the road at first, down a little with the rounds going over.
      const road=Math.sin(bearing(a,this.rescue.chest)-bearing(a,p)),low=this.stage || close?0:.24
      const turn=bearing(a,p)+(this.stage || close?0:.35*Math.sign(road))-a.yaw
      a.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*6,dt*6)
      a.duck=low+((a.duck||0)-low)*Math.exp(-dt*8)
      return true
    }
    // A spot in front of his eyes, on the side he is coming from.
    const side=Math.sin(bearing(p,a)-p.yaw)<0?-1:1,range=close?2.1:p.speed>1?3.4:2.5
    for(const angle of close?[-.16,.16,-.3]:[side*.4,-side*.4,side*.8]){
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
    if(['there','ours','pull'].includes(key)) return !rescue.unresolved || this.hauling
    if(['leave','hush','fading','wheel','going','now'].includes(key)) return !rescue.unresolved || !!rescue.helper?.carrying
    if(key==='hunters') return !this.standing('hunter').length
    if(key==='reserves') return !this.standing('reserve').length
    if(key==='whistle') return this.orders.state!=='running'
    if(key==='messenger') return !['waiting','running'].includes(this.orders.state)
    if(key==='dropped') return this.orders.state!=='dropped'
    if(key==='need') return ['taken','fetched'].includes(this.orders.state) || this.captive.state==='free'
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
    if(rescue.reachable) return {kind:'lift',label:rescue.hand?'Take his other arm':'Pull him out',time:.45}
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
  // Nobody talks over a levelled rifle. It comes up again when it is wanted.
  lower(){
    if(!this.stowed && this.kind) Object.assign(this,{stowed:this.kind,next:'',swap:1,reload:0})
  }
  raise(){
    if(this.stowed) Object.assign(this,{kind:this.stowed,stowed:null,swap:0})
  }
  trigger(){
    if(this.stowed) return this.prelude && this.disperse()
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
    if(this.stage===1) return this.clock<this.unseenUntil && !(this.p.shotAt>this.unseenUntil-7) && distance(this.p,junction)<11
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
    // He is quick and it is a long shot. Stopping him is left to the player,
    // at least as far as the field gate.
    if(actor===this.runner && shooter?.side===1 && shooter!==this.p && this.orders.leg<3) return
    super.damage(actor,amount,at,shooter)
    // From now on he leans on somebody, today and tomorrow.
    if(actor===this.scout && actor.side===1) actor.hurt=true
    if(actor.side!==1 || actor===this.p || actor.hp) return
    if(actor===rescue.carrier && rescue.wounded.hp) this.shout('widow')
    // Everybody hears it the first time. After that they can see it.
    else if(distance(this.p,actor)<26 && this.once('loss'+this.stage)) this.shout('loss')
  }
  leave(a,exit){
    if(a.retreating) return
    Object.assign(a,{retreating:true,exit,guardPoint:null,held:false,waypoint:null})
  }
  breakPicket(){
    if(!this.once('broken')) return
    for(const a of [...this.unit('picket'),...this.unit('hunter'),...this.unit('reserve'),...this.unit('yard')]){
      this.leave(a,point(a.x<0?-outside:outside,34))
    }
    this.tell('withdraw')
    // A year of story goes by before the messenger sets off.
    if(this.part!=='road') this.release()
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
  // his friends are out on an open road.
  get scatter(){return 1.05}
  // Rifles rested on the roadblock carry further than a man firing on the run.
  playerHitChance(range,a){
    const base=super.playerHitChance(range)
    // From the far side of the crossroads he is only a coat in the smoke.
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
  // A quiet minute. They stay where they are and watch the roads.
  standEasy(a,dt){
    const post=a.guardPoint??this.p
    if(distance(a,post)>(a.guardPoint?.6:4)) return this.walk(a,post,2.4,dt)
    a.duck=(a.duck||0)*Math.exp(-dt*4)
    a.yaw+=.22*dt*Math.cos(this.clock*.7+a.seed)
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
    if(a.unit==='picket' && this.harass(a,dt)) return
    if(a.unit==='hunter' && this.patrol(a,[point(14,27),point(12.7,18.6),point(12,10.2)],3.4,dt)) return
    if(a.unit==='reserve' && this.patrol(a,[point(-12.6,34),point(-4.6,33.4)],3.8,dt)) return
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
    if(a.unit==='south' && a.guardPoint && distance(a,a.guardPoint)>2.2 && !(a.target===this.p && distance(a,this.p)<11)){
      this.walk(a,a.guardPoint,4.4,dt)
      if(this.clock>=a.mind.decideAt) observe(this,a)
      return
    }
    // At the end of the day everybody who has something to say comes over.
    if((a===this.lee || this.stage===3 && a.name) && this.comeRound(a,dt)) return
    if(this.prelude && a.side===1) return this.standEasy(a,dt)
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
      orders.rest=12
      this.emit('runnerWhistle',a)
      if(this.once('whistle')) this.tell('whistle')
    }
    if(orders.leg===5) orders.rest=9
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
    if(distance(a,a.guardPoint)<1) return false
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
      if(a.hp && !a.fled) return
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
    this.tell(...hurt?['bruised','lean']:[this.orders.state==='running'?'untied':'guarded'])
    this.mark()
  }
  // Hurt, he keeps up as best he can. Fit, he knows the way round.
  lag(a,dt){
    const {captive}=this
    if(captive.state!=='free') return true
    if(a.hurt){
      a.aim=0
      if(this.leaning) return true
      const gap=distance(a,this.p)
      if(gap>2.4) this.walk(a,this.p,gap>14?3:2.5,dt)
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
  get leaning(){
    const {lee,scout}=this
    return !!scout?.hurt && scout.hp && !scout.downed && lee?.hp && !lee.downed && !lee.mind?.aiding && this.rescue.helper!==lee && this.stage>=2 && this.captive.state==='free'
  }
  support(dt){
    const {lee,scout,p}=this
    const gap=distance(lee,p)
    const together=distance(lee,scout)
    if(together>1.3) this.walk(lee,scout,4.4,dt)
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
    for(const [i,at] of men.entries()) this.join('ally',at.x,at.d,1,{unit:'column',key:'column'+i,leg:-1})
    this.join('mentor',last.x,last.d,1,{name:'Seong-ho',key:'seongho',story:true,vital:true,leg:-1,yaw:0})
    this.mentor=this.find('seongho')
    const behind=arrive(this,Array.from({length:this.difficulty==='story'?5:8},(_,i)=>point((i%3-1)*2.6,bounds[0]+32+3*Math.floor(i/3))),{min:70})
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
    const movers=a===this.mentor?1:this.column.indexOf(a)%2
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
  // It takes them a while to come down off the pass. That is the time there is
  // to bandage somebody, fill a magazine and get behind a wall. Nobody waits
  // it out once all of that is done.
  retreatStep(dt){
    const {tail,mentor,column}=this
    if(!mentor){
      const ready=this.ammo.long===6 && !this.reload && !this.people.some(a=>a.downed && a.side>0)
      tail.quiet=(tail.quiet??lull)-dt*(ready && lull-(tail.quiet??lull)>7?3:1)
      if(tail.quiet>0) return
      this.callRearGuard()
      return this.mark()
    }
    tail.time=(tail.time||0)+dt
    const moving=[...column,mentor].filter(a=>able(a) && !a.clear && (a===mentor?1:column.indexOf(a)%2)===tail.bound%2)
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
    if(tail.bound>=2 && this.once('alley')){
      this.call('alley',3,bellWest)
      this.shout('alley')
    }
    if(tail.bound>=3 && this.once('field')) this.call('field',this.intercepted?3:5,bellEast)
    if((mentor.d<62 || distance(mentor,this.p)<14) && this.once('last')) this.tell('last')
    const all=[...column.filter(able),mentor]
    if(!all.every(a=>a.clear || a.d<41)) return
    this.emit('ready')
    const missing=this.people.filter(a=>a.unit==='column' && !a.hp).length
    this.tell(missing?missing>1?'missing':'short':'through')
    this.advanceStage()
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
  // Up to three things worth walking to, named where they stand.
  get waypoints(){
    const {rescue,captive,orders,scout,things}=this
    if(this.stage===0 && rescue.unresolved){
      const men={...rescue.chest,y:1.1,label:rescue.hand?'Man-su & Deok-jae':'Deok-jae'}
      if(this.hauling) return [{x:-2.6,d:7.2,y:1.4,label:'Cover'}]
      const ways=[men]
      if(!rescue.helper && this.clock<24 || distance(this.p,men)>9 && !this.committed){
        if(things.gate.state==='barred') ways.push({...gateSpot,y:2.1,label:'Side gate'})
        ways.push({...stoneWall,y:1.3,label:'Stone wall'})
      }
      return ways
    }
    if(this.stage===1){
      const list=[]
      if(this.resting) return list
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
    if(this.stage===0) return this.rescue.unresolved?this.rescue.chest:this.part==='road'?this.lee:junction
    if(this.stage===1) return this.waypoints[0]||(this.resting?this.lee:junction)
    if(this.stage===2) return this.warned?this.mentor??bellApproach:bellApproach
    return this.waitingFor??camp
  }
  get guideLabel(){
    if(this.stage===0) return this.part==='road'?'Dong-wook':'Crossroads'
    if(this.resting) return 'Dong-wook'
    if(this.stage===2) return this.warned?'Seong-ho’s men':'Warning bell'
    if(this.stage===3) return this.waitingFor?this.waitingFor.name||'Seong-ho’s men':'Camp'
    return ''
  }
  get waitingFor(){
    if(this.stage!==3 || distance(this.p,camp)>7) return null
    return this.companions.filter(a=>a.d>12).sort((a,b)=>b.d-a.d)[0]??null
  }
  get objectiveTitle(){
    const {rescue}=this
    if(this.stage===0) return rescue.unresolved?this.objective.title:this.part==='road'?'':'Take the crossroads'
    if(this.stage===1){
      if(this.resting) return ''
      const free=this.captive.state==='free',taken=this.orders.state==='taken'
      if(free) return 'Take the orders from the messenger'
      if(taken) return 'Free Nam-il'
    }
    if(this.stage===2 && this.warned) return this.mentor?'Hold the road so Seong-ho can get away':'Get ready. Seong-ho’s men are coming'
    if(this.stage===3 && this.waitingFor) return 'Cover them while they get in'
    return this.objective.title
  }
  get hint(){
    const {rescue,p}=this
    if(this.stage===0 && rescue.unresolved){
      if(this.hauling) return 'Behind the boulder or through the gate'
      if(rescue.helper) return 'Dong-wook has him · Keep them busy'
      if(rescue.state==='moving') return 'Man-su is moving · Keep them busy'
      if(rescue.blood<40) return 'Deok-jae is fading'
      if(this.clock<5) return ''
      if(rescue.drawn>.3) return 'They’re shooting at you'
      if(this.clock>26 && !this.shots && distance(p,start)<6) return 'Draw their fire, open the gate, or go and carry him'
      return ''
    }
    if(this.stage===2 && !this.warned) return this.closeToBonus?'':'Shoot the bell twice or ring it by hand'
    if(this.stage===2 && !this.mentor) return this.people.some(a=>a.downed && a.side>0)?'Get to the wounded while it’s quiet':'Fill your rifle and find a wall'
    if(this.stage===2) return this.people.filter(a=>(a.unit==='column'||a===this.mentor)&&able(a)&&(a.clear||a.d<41)).length+' / '+(this.column.filter(able).length+1)+' across'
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
    carrier.guardPoint=gateSpot
    // Only somebody near enough to see it hears him.
    if(!quiet && distance(this.p,carrier)<14){
      this.relieved=true
      this.tell('safe')
    }
  }
  atRoad(dt){
    const {rescue,things,p,clock}=this
    const pickets=this.standing('picket').length+this.standing('reserve').length+this.standing('hunter').length
    if(rescue.unresolved){
      const beside=rescue.hand && (this.hauling || rescue.state==='pinned' && distance(p,rescue.chest)<6.5)
      if(beside && this.once('banter')) this.tell('leave','hush')
      if(things.cart.hp<16 && this.once('wheel')) this.shout('wheel')
      if(rescue.blood<38 && this.once('fading')) this.shout('fading')
      // Everybody is shooting at the player. That is the moment to run out.
      const {lee}=this
      const near=shelter.close(this)
      if(!near && rescue.state==='pinned' && !this.hauling && rescue.drawn>=1.2 && lee.hp && !lee.downed && distance(lee,rescue.chest)<34 &&
          distance(p,rescue.chest)>3 && rescue.send(lee)){
        this.committed=true
        this.shout(this.standing('picket').length?'going':'now')
      }
      if(p.d>25 && rescue.state==='pinned' && this.once('past')) this.shout('past')
    }else if(!this.beats.has('resolved')){
      this.beats.add('resolved')
      if(rescue.state==='lost') this.tell('gone',...this.part==='road'?[]:['late'])
      else if(this.part!=='road') this.tell('forward')
      if(rescue.state!=='safe') this.mark()
    }
    if((this.noticed && this.clock-this.noticedAt>20 || clock>50) && this.once('hunters')){
      for(const a of this.unit('hunter')) a.held=false
      this.shout('hunters')
    }
    // Nobody is left lying at the edge of the tents because one man fell.
    if(rescue.state==='safe' && !rescue.hand && !this.hauling && this.lee.hp) rescue.send(this.lee)
    if(this.noticed) this.noticedAt??=clock
    // The plan has been chosen with the feet. Nobody needs it explained.
    if(p.d>10 && Math.abs(p.x)>2.6) this.committed=true
    if(this.unit('picket').length<=3 && rescue.unresolved && this.once('reserves')){
      for(const a of this.unit('reserve')) a.held=false
      this.shout('reserves')
    }
    const first=this.part==='road'
    if(first && this.beats.has('resolved') && rescue.state!=='safe') return this.close()
    if(p.x<-3.5 && p.d>11.4 && p.d<17 && this.find('yard')?.hp && this.once('yard')) this.shout('yard')
    if(!this.beats.has('broken') && (pickets<=2 || !rescue.unresolved && pickets<=4 && p.d>21)) this.breakPicket()
    // The first telling is about these two men and ends with them.
    if(first) return
    // The crossroads is only taken when whoever held it has gone, unless the
    // player has already run on and left it behind them.
    const beyond=Math.abs(p.x)>15 && p.d>26 || p.d>43
    if(this.beats.has('broken') && distance(p,junction)<4.5 || beyond){
      this.advanceStage()
    }
  }
  // The first telling stops here, on a question nobody answers for a year.
  // The shooting dies down, his friend walks up to him and says it to his face,
  // and then nobody says anything for a while.
  close(){
    const {rescue,clock,lee}=this
    if(!this.beats.has('broken')) this.breakPicket()
    if(this.closing==null){
      if(this.talk.length || this.queue.length) return
      this.closing=clock
    }
    if(!this.asked){
      const long=clock-this.closing,near=this.faces(lee,.5,3.4)
      if(near) this.lower()
      if(long<1.8 || !near && long<9) return
      this.asked=true
      const boy=rescue.state==='home',man=rescue.carrier.hp>0
      return this.tell(...boy && man?[...this.relieved?[]:['both'],'first','behind']:
        [man?'boyGone':boy?'manGone':'bothGone','fault','again','left'])
    }
    if(this.talk.length || this.queue.length) return
    this.hushed??=clock
    if(clock-this.hushed<2.6) return
    // The crossroads is put in order for next year while the screen is black.
    this.curtain??={from:clock}
    if(clock-this.curtain.from<.9) return
    this.advanceStage(true)
    this.done=true
    this.emit('combat',false)
  }
  // Write the crossroads down as they will be found again.
  regroup(){
    this.raise()
    for(const unit of ['picket','hunter','reserve','yard']) for(const a of this.unit(unit)) if(a.hp) Object.assign(a,{fled:true,hidden:true,retreating:false})
    for(const a of this.trap) Object.assign(a,{hidden:false,held:true})
    Object.assign(this.p,{x:1.4,d:27.6,yaw:0,pitch:0,hp:100,y:1.62})
    this.rifles.forEach((a,i)=>Object.assign(a,crossroads[i],{yaw:0,guardPoint:crossroads[i]}))
    // The hurt have been seen to by then, or it is too late for them.
    for(const a of this.people) if(a.side>0 && a.downed){
      bandage(a,60)
      Object.assign(a,{rising:false,mending:0,down:0})
    }
    Object.assign(this.lee,point(2.1,30),{yaw:-2.86,duck:0})
    this.part='rest'
  }
  // The two of them are only talking. Nothing has been asked of anybody yet.
  get resting(){return !!this.prelude && [undefined,'back','who','name','good'].includes(this.saying)}
  atFork(dt){
    const {p,orders,captive}=this
    if(this.prelude){
      if(this.resting) this.lower()
      else this.raise()
      const quiet=this.clock-(p.shotAt??-9)>1 && this.sinceHit>1 && distance(p,junction)<11
      if(this.talk.length>1 && this.clock<30 && quiet) return
      this.disperse()
    }
    // Neither thread waits while the player follows the other.
    if(captive.state==='held' && distance(p,this.scout)>24 && (p.x>13 || p.d>44 || this.clock-(this.forkAt??=this.clock)>30)){
      captive.state='marching'
      this.shout('marched')
    }
    // The shooting brings back a patrol that was out on the west road.
    if(p.x<-17 && this.once('patrol')){
      this.call('patrol',3,patrol,market)
      this.shout('patrol')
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
      if(p.d>8.6 || Math.abs(p.x)>12 || waiting && this.lingering<14) return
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
    this.handle(dt,input)
    if(this.rescue.state==='home' && this.once('home')) this.settle()
    if(this.scout.side) this.scout.down=Math.max(0,this.scout.down-1.4*dt)
    this[['atRoad','atFork','atBell','onWayHome'][this.stage]](dt,input)
    this.checkpoint()
  }
}
