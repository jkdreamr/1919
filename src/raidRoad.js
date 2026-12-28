import {arrive} from './arrivals.js'
import {enough,wave} from './assault.js'
import {bearing,clamp,distance,point} from './field.js'
import {fireRifle} from './npcFire.js'
import {observe} from './contacts.js'
import {emplace,relieve} from './machineGun.js'
import {deafen,explode} from './grenades.js'
import {summon} from './squads.js'
import {able} from './wounded.js'
import {breath} from './raidLines.js'
import {camp,gateSpot,gunSpot,rush,shelter} from './raidLayout.js'

// The first telling: the two men behind the cart, the soldiers sent to finish
// them, and what came down the road when everybody thought it was over. Each
// beat ends because of something somebody did. Its name and its clock are saved.
const sides={hunter:[point(14,27),point(12.7,18.6),point(12,10.2)],flankEast:[point(15,27),point(12.7,18.6),point(12,10.2),point(4.6,4.6)],flankWest:[point(-13.6,30),point(-13.4,13),point(-9.4,10.6),point(-3.6,6)]}
// Where the riflemen go when the gun has made the front half of the road useless.
const campLine=[point(-3.4,7.1),point(5.4,9.4),point(6.3,3),point(-2.3,7),point(11.6,10.2),point(-6.4,1.6),point(1,2.6),point(3.4,9.6)]
const reservePosts=[point(-4.3,33.2),point(-5.6,33.2),point(-1.7,31.6),point(-3.2,31.4)]
const tentsAt=point(4.4,7)
const stormPosts=[point(-1.7,25.2),point(4.3,30.9),point(3.2,34.9),point(9,32.9),point(-10.7,32.8)]
// Seconds the hurt men in the tents can take of it.
const secondWind={story:Infinity,resistance:80,veteran:60}
// However hot it gets, he is good for this long behind the gun.
const standsFor=22
const spent=gun=>!gun.rounds && !gun.strips && !gun.feeding
const rowOf={story:3,resistance:4,veteran:5}

export class Road{
  constructor(game,saved){
    Object.assign(this,{game,beat:'rescue',t:0,upFor:0,rows:0},saved)
    // A gun that opens up the moment the picture is back is no second chance.
    this.hush=saved?game.clock+3:0
  }
  save(){
    const {beat,t,upFor,rows,second}=this
    return {beat,t:Math.round(t*10)/10,upFor,rows,second}
  }
  get gun(){return this.game.guns?.[0]}
  get silent(){return this.gun.out || this.gun.broken}
  go(beat){
    this.beat=beat
    this.t=0
    this.game.mark()
  }
  update(dt){
    const {game}=this
    this.t+=dt
    this[this.beat](dt)
    if(game.clock<this.hush && ['counter','tents'].includes(this.beat) && this.gun) this.gun.focus=tentsAt
  }

  // ---- What the player is told ---------------------------------------------
  get title(){
    return {rescue:this.game.objective.title,counter:this.fired?'Silence the machine gun':'Hold the camp',tents:'Silence the machine gun',turn:'Turn the gun on them',
      last:'Hold them off',spite:'Hold the camp',hold:'Hold them off'}[this.beat]??''
  }
  // Once it has been heard there is one thing to do, long before it finds the tents.
  get fired(){return this.beat==='counter' && this.upFor>.6 && !this.silent}
  get way(){
    const {game,gun}=this,{rescue,things,p}=game
    if(this.beat==='rescue' && rescue.unresolved){
      if(game.hauling) return {x:-2.6,d:7.2,y:1.4,label:'Cover'}
      if(p.x<-3.5 && p.d>9 && things.gate.state==='barred') return {...gateSpot,y:2.1,label:'Side gate'}
      return {...rescue.chest,y:1.1,label:rescue.hand?'Man-su & Deok-jae':'Deok-jae'}
    }
    const idle=this.beat==='last' && game.manning!==gun && !spent(gun)
    return idle || this.fired || ['tents','turn'].includes(this.beat)?{x:gun.x,d:gun.d,y:1.5,label:'Machine gun'}:null
  }
  get hint(){
    const {game}=this,{rescue,p}=game
    if(this.beat==='rescue'){
      if(game.hauling) return ''
      if(rescue.helper) return 'Dong-wook has him · Keep them busy'
      if(rescue.state==='moving') return 'Man-su is moving · Keep them busy'
      if(rescue.blood<40) return 'Deok-jae is fading'
      return this.t>26 && !game.shots && p.d<9?'Draw their fire, open the gate, or go and carry him':''
    }
    if(this.beat==='tents' && this.second<30) return 'Deok-jae is bleeding again'
    return p.grenades && this.beat==='counter' && this.t<9?'G  ·  Throw a grenade':''
  }

  // ---- The two behind the cart -------------------------------------------
  rescue(dt){
    const {game}=this,{rescue,p,lee}=game
    if(!rescue.unresolved) return this.resolve()
    const beside=rescue.hand && (game.hauling || rescue.state==='pinned' && distance(p,rescue.chest)<6.5)
    if(beside && game.once('banter')) game.tell('leave','hush')
    if(rescue.blood<38 && game.once('fading')) game.shout('fading')
    if(p.x<-3.5 && p.d>11.4 && p.d<17 && game.find('yard')?.hp && game.once('yard')) game.shout('yard')
    this.press()
    // The road is empty for a moment. That is when to run out.
    if(!shelter.close(game) && rescue.state==='pinned' && !game.hauling && !this.threatened &&
        (this.stopped>=4 && rescue.drawn>=1.2 || game.standing('picket').length<4) &&
        able(lee) && distance(lee,rescue.chest)<34 && distance(p,rescue.chest)>3 && rescue.send(lee)){
      game.shout(game.standing('picket').length?'going':'now')
    }
    // Nobody is left lying at the edge of the tents because one man fell.
    if(this.t>38 && game.once('hunters')){
      for(const a of game.unit('hunter')) a.held=false
      game.shout('hunters')
    }
    if((this.t>20 || game.standing('picket').length<9) && game.once('reserves')){
      game.unit('picket').filter(a=>a.held).forEach((a,i)=>Object.assign(a,{held:false,guardPoint:reservePosts[i]}))
      game.shout('reserves')
    }
  }
  // Two at a time come down the road to finish it, from one rock to the next.
  press(){
    const {game}=this
    if(this.t<8 || !this.running && this.t<(this.nextRush??0)) return
    const men=game.standing('picket')
    if(men.some(a=>a.leg!=null)){
      this.nextRush=this.t+5.5
      return
    }
    const pair=men.filter(a=>a.x>-6 && !a.held && !['picket0','picket1'].includes(a.key)).sort((a,b)=>distance(a,rush[0])-distance(b,rush[0])).slice(0,2)
    if(!pair.length) return
    pair.forEach((a,i)=>Object.assign(a,{leg:0,guardPoint:null,waypoint:null,restUntil:0,startAt:game.clock+i*1.5}))
    if(game.once('comeOn')) game.shout('comeOn')
  }
  get stopped(){return this.game.people.filter(a=>a.unit==='picket' && a.leg!=null && (!able(a) || a.retreating)).length}
  get threatened(){
    const {game}=this,{chest}=game.rescue
    return game.alive.some(a=>!a.held && !a.retreating && a.unit!=='yard' && distance(a,chest)<13)
  }
  rush(a,dt){
    const {game}=this,{clock,p,rescue}=game,m=a.mind
    if(!rescue.unresolved) return false
    m.goal='rush'
    if(a.stun>0 || clock<a.startAt) return true
    // A round past his ear puts him on his face, wherever he is.
    if(m.pressure>.6) a.flatUntil=clock+.9
    if(clock<(a.flatUntil??0)){
      m.pressure=Math.max(0,m.pressure-dt*.51)
      a.duck=(a.duck||0)+(1-(a.duck||0))*(1-Math.exp(-dt*12))
      return true
    }
    // Whoever is this close to him comes first.
    if(distance(a,p)<8 && game.field.visible(a,p,1.4,p.y)) return false
    const last=a.leg===rush.length-1
    const goal=a.leg?rush[a.leg]:point(rush[0].x+(a.seed%2?.6:-.7),rush[0].d)
    if(distance(a,goal)>(last?1:.5)){
      m.pressure=Math.max(0,m.pressure-dt*.51)
      a.duck=(a.duck||0)*Math.exp(-dt*9)
      game.walk(a,goal,a.leg?4.7:4.2,dt)
      a.aim=.3
      return true
    }
    if(last) return this.finish(a,dt)
    a.restUntil||=clock+(a.leg?.1:2.6+1.2*m.roll())
    if(clock<a.restUntil) return game.dugIn(a,dt) || true
    Object.assign(a,{leg:a.leg+1,restUntil:0,waypoint:null})
    return true
  }
  // Round the wheel, and he has them at his feet.
  finish(a,dt){
    const {game}=this,{wounded}=game.rescue
    a.duck=0
    a.aim=1
    a.target=wounded
    a.mind.decideAt=game.clock+.5
    const turn=bearing(a,wounded)-a.yaw
    a.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*5,dt*5)
    a.levelled??=game.clock+1.1
    if(game.clock<a.levelled) return true
    fireRifle(game,a,Infinity)
    a.levelled=game.clock+1.7
    return true
  }
  // The man in front of him, on the way to the first crate. It could have been
  // anyone.
  ahead(a,dt){
    const {game}=this
    if(game.beats.has('first')) return false
    a.duck=0
    if(a.d<11.4){
      game.walk(a,point(.5,14),5.1,dt)
      return true
    }
    const rifle=game.standing('picket').find(b=>b.mind && game.field.visible(b,a,1.45,1.2))
    if(!rifle) return false
    game.beats.add('first')
    Object.assign(a,{hp:40,vital:false})
    rifle.target=a
    fireRifle(game,rifle,Infinity)
    return true
  }

  // ---- A breath ------------------------------------------------------------
  resolve(){
    const {game}=this
    // Whatever was still to be said was about getting them out.
    game.talk.length=0
    if(game.rescue.state==='lost') game.tell('gone')
    // Whoever ran straight out and took him still has all of them to face.
    if(game.standing('picket').length>3) this.go('spite')
    else this.ease()
  }
  spite(dt){
    const {game}=this,men=game.standing('picket')
    for(const a of men) if(a.guardPoint || a.leg!=null || a.held) Object.assign(a,{held:false,guardPoint:null,leg:null,rally:camp})
    if(men.length<4 || this.t>32) this.ease()
  }
  // Those who were watching the other end of the camp come up as well.
  ease(){
    const {game}=this
    this.go('breath')
    game.breakPicket()
    for(const [i,at] of arrive(game,[-5,6,-7,8].map((x,i)=>point(x,-9-i)),{min:9}).entries()) game.join('ally',at.x,at.d,1,{key:'rifle'+(8+i),guardPoint:campLine[i],roam:4})
  }
  breath(dt){
    const {game}=this,{rescue,lee}=game
    if(rescue.state==='safe' && !rescue.hand && !game.hauling && able(lee)) rescue.send(lee)
    if(this.t>3 && game.once('storm')) this.storm()
    if(this.t>5) this.bringGun()
    const done=rescue.state!=='safe' && rescue.helper!==lee
    if(!this.told && (done && this.t>1.6 || this.t>14)){
      this.told=true
      const boy=rescue.state==='home',man=rescue.carrier.hp>0
      game.tell(...boy && man?['first','behind']:[man?'boyGone':boy?'manGone':'bothGone','again'])
    }
    if(this.told && (this.held || this.t>17) && game.once('grenades')) game.tell('grenades')
    if(game.saying==='grenades') this.asked??=this.t
    if(this.t-this.asked>.9) this.give()
    if(this.gave && game.once('horn')) game.emit('runnerWhistle',point(0,46))
    if(this.gave && !game.queue.length || this.t>21 || this.gun?.state==='up'){
      this.give()
      this.go('counter')
    }
  }
  give(){
    if(this.gave) return
    this.gave=this.t
    this.game.p.grenades=2
    this.game.emit('ready')
  }
  // They are held out to him on an open hand, from two steps off.
  offer(a,dt){
    const {game}=this,{p}=game
    const done=this.gave && this.t-this.gave>1.1
    if(this.beat!=='breath' || !this.told || done || game.hauling || a.stun>0 || a.mind.pressure>.5){
      if(a.pose==='offer') Object.assign(a,{pose:null,holding:null,ducking:0})
      return false
    }
    a.target=a.guardPoint=null
    const near=distance(a,p)
    if(near>1.6 && near<2.4 && game.faces(a,.75,2.4)){
      // On one knee to somebody who is crouching.
      Object.assign(a,{pose:'offer',ducking:Math.round(p.crouch)})
      a.holding=this.gave?null:'grenades'
      this.held??=this.t
      const turn=bearing(a,p)-a.yaw
      a.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*6,dt*6)
      a.duck=(a.duck||0)*Math.exp(-dt*8)
      return true
    }
    Object.assign(a,{pose:null,holding:null,ducking:0})
    return game.stepBefore(a,dt,p.speed>1?3.2:1.8)
  }
  bringGun(){
    const {game}=this
    if(this.gun) return
    emplace(game,{...gunSpot,yaw:Math.PI,arc:.55,side:-1,crew:this.crew('crew'),strips:14})
  }
  // They bring it round the last house and up behind the roadblock, out of sight
  // for as long as they can.
  crew(key){
    return arrive(this.game,[0,1,2].map(i=>point(13+i,51.5)),{min:22}).map((at,i)=>this.game.enemy(at,'crew',{key:key+i,face:camp}))
  }
  // The first crew never got a round off. Three more run for the thing, and
  // three after them. After that nobody wants it.
  relieve(){
    const {game,gun}=this,men=game.unit('crew').filter(a=>able(a) && !a.gun)
    if(!men.length) return this.crew('relief'+gun.crew.length)
    const first=men.sort((a,b)=>distance(a,gun)-distance(b,gun))[0]
    if(distance(first,gun)<1.5) this.serve(men)
  }
  serve(men){
    this.gun.crew=this.gun.crew.filter(a=>!men.includes(a))
    relieve(this.gun,men)
  }
  // Somebody lying near it takes the dead man's place. That costs them time,
  // and a rifle on the road.
  refill(){
    const {game,gun}=this
    if(gun.state!=='up' || gun.broken || gun.men.length>1) return
    const next=game.standing('storm').filter(a=>able(a) && !a.gun && distance(a,gun)<15).sort((a,b)=>distance(a,gun)-distance(b,gun))[0]
    if(next) this.serve([next])
  }
  toGun(a,dt){
    const {gun}=this
    if(!gun?.out || a.gun || this.beat!=='counter') return false
    this.game.walk(a,gun,4.6,dt)
    return true
  }
  storm(){
    const {game}=this
    const from=arrive(game,stormPosts.map((_,i)=>point(i%2?3:-3,60+i)),{min:36})
    stormPosts.forEach((post,i)=>game.enemy(from[i],'storm',{key:'storm'+i,guardPoint:post,face:camp,grenades:i%2}))
  }

  // ---- What nobody expected ------------------------------------------------
  counter(dt){
    const {game,gun}=this,{p}=game
    if(!gun) return this.bringGun()
    this.refill()
    if(this.t>14) this.flank('flankEast')
    if(this.t>24) this.flank('flankWest')
    // As long as it hasn't had its say, somebody else runs for it.
    if(this.silent) return !gun.broken && this.t<34 && this.upFor<10 && game.people.filter(a=>a.unit==='crew').length<9?this.relieve():this.taken()
    if(gun.state!=='up' || gun.men.length===0){
      const near=gun.crew.some(a=>distance(a,p)<44 && game.field.visible(p,a,p.y,1.2))
      if(near && game.once('gunSeen')) game.shout('gunSeen')
      return
    }
    this.upFor+=dt
    gun.focus=null
    this.feed()
    if(this.upFor>.6 && game.once('gunSeen')) game.shout('gunSeen')
    if(this.upFor>2 && game.once('campLine')) game.rifles.forEach((a,i)=>Object.assign(a,{guardPoint:campLine[i%campLine.length],base:null,roam:5}))
    if(this.upFor>26 && !gun.feeding) this.go('tents')
  }
  flank(name){
    const {game}=this
    if(!game.once(name)) return
    const [from]=sides[name]
    for(const [i,at] of arrive(game,[from,point(from.x,from.d+1.5)],{min:20}).entries()) game.enemy(at,name,{key:name+i,leg:0})
    if(name==='flankEast') game.shout('hunters')
  }
  // The strip runs out. For three seconds it is only a piece of iron.
  feed(){
    const {game,gun}=this
    if(!gun.feeding){
      this.fed=false
      return
    }
    if(this.fed || this.upFor<6) return
    this.fed=true
    if(game.once('feeding'+this.beat)) game.shout('feeding')
  }
  // They haven't come this far round to trade shots across a field.
  round(a,dt){
    const {game}=this,m=a.mind,goal=sides[a.unit][a.leg]
    if(game.clock>=m.decideAt) observe(game,a)
    if(!goal || a.stun>0 || m.pressure>.55 || a.target?.hp && distance(a,a.target)<15) return false
    m.pressure=Math.max(0,m.pressure-dt*.51)
    a.guardPoint=null
    a.duck=(a.duck||0)*Math.exp(-dt*9)
    if(distance(a,goal)<1.1) a.leg++
    else game.walk(a,goal,3.8,dt)
    return true
  }

  // ---- And then they turn it on the tents ----------------------------------
  tents(dt){
    const {game,gun}=this,{rescue}=game
    this.refill()
    if(this.silent) return this.taken()
    this.feed()
    this.flank('flankWest')
    const pair=rescue.state==='home'
    if(game.once('tents')) game.tell(...pair && rescue.hand?['tents','silence']:['silence'])
    // One belt for the canvas, one for whoever tries to do something about it.
    gun.focus=this.t%15<7?tentsAt:null
    if(pair){
      this.second=(this.second??secondWind[game.difficulty]??80)-dt
      if(this.second<30 && game.once('fading2')) game.shout('fading')
      if(this.second<=0) this.bledOut()
    }
    if(this.t>75) this.volunteer()
  }
  bledOut(){
    const {rescue}=this.game
    Object.assign(rescue,{state:'lost',lostAt:this.game.clock,savedBy:undefined})
    Object.assign(rescue.wounded,{hp:0,down:1})
    this.game.emit('grief',rescue.wounded)
    this.game.tell('gone')
  }
  // The player won't go. Somebody else does, and it costs him.
  volunteer(){
    const {game}=this
    this.bomber??=game.rifles.sort((a,b)=>distance(a,gunSpot)-distance(b,gunSpot))[0]?.key??'none'
    const a=game.find(this.bomber)
    if(able(a??{hp:0}) && distance(a,gunSpot)>12 && this.t<95) return
    explode(game,this.gun,{shooter:a??game.lee})
    for(const b of this.gun.crew) if(b.hp) game.damage(b,200,{x:b.x,d:b.d,y:1},a??game.lee)
  }
  volunteers(a,dt){
    if(this.beat!=='tents' || a.key!==this.bomber || a.stun>0) return false
    a.duck=0
    this.game.walk(a,point(-.6,25.6),5.3,dt)
    return true
  }

  // ---- The gun is theirs ---------------------------------------------------
  taken(){
    const {game,gun}=this
    this.go('turn')
    Object.assign(gun,{locked:true,crew:[],strips:3,rounds:30,feeding:0,spot:point(gun.x,gun.d)})
    for(const name of ['storm','flankEast','flankWest']) for(const a of game.unit(name)) game.leave(a,point(a.x<0?-60:60,44))
    game.shout('turn')
  }
  turn(dt){
    const {game,gun}=this
    if(this.t>3 && !this.rows || this.t>8 && this.rows<2) this.mass()
    game.rifles.forEach((a,i)=>{if(!a.sentUp) Object.assign(a,{sentUp:true,guardPoint:[point(3.2,32.6),point(-4.4,31.2),point(1.6,32.6),point(-1.9,25.2)][i%4],base:null,roam:3})})
    if(gun.locked) this.swing(dt)
    if(game.manning===gun || this.t>14) this.go('last')
  }
  // Whoever gets there first puts it back on its feet, facing the other way.
  swing(dt){
    const {game,gun}=this
    if(![game.p,game.lee,...game.rifles].some(a=>able(a) && distance(a,gun)<2.2)) return
    gun.aim-=Math.min(gun.aim,dt*2.6)
    if(gun.aim) return
    Object.assign(gun,{state:'up',broken:false,locked:false,yaw:0,arc:.75})
    game.emit('lower',game.lee)
  }
  mass(){
    const {game}=this
    wave(game,'mass',this.rows++,(rowOf[game.difficulty]??5)-(game.stage?1:0),game.stage?'late':'mass')
  }
  last(dt){
    const {game,gun}=this,{p}=game
    this.pass()
    if(this.rows<6 && this.t>(this.rows-1)*3.9 && game.standing('mass').length<13) this.mass()
    const near=game.unit('mass').some(a=>!a.retreating && distance(a,p)<8)
    this.dry??=spent(gun)?game.clock:undefined
    if(this.dry && game.once('dry')) game.shout('dry')
    const broken=(this.rows>5 || enough(game,'mass')) && game.standing('mass').length<5
    if(this.dry && game.clock-this.dry>1.5 || (near || broken) && this.t>standsFor || this.t>38) this.fall()
  }

  // With nobody at the gun they have no reason to stop there. They go on to
  // wherever he is.
  pass(){
    const {game}=this,{p}=game
    if(distance(p,gunSpot)<10) return
    const men=game.standing('mass').filter(a=>!a.past && !a.retreating && a.mind && !a.hurry && a.d<gunSpot.d+7)
    for(const a of men) a.past=true
    summon(game,men,point(p.x,p.d),{speed:4.2})
  }

  // The last stand always ends the same way, and never on a loading screen.
  spares(actor,amount){
    const {p}=this.game
    if(this.beat==='last' && actor===p && actor.hp-amount<22){
      if(this.t>standsFor) this.fall()
      return true
    }
    // He is the one who asks about her when it is over.
    if(this.beat==='hold' && actor===this.game.lee && actor.hp<=amount) return true
    return ['fell','rise'].includes(this.beat) && (actor===p || actor.side===1)
  }

  // ---- The ground ----------------------------------------------------------
  // It lands beside him before either of them has finished his sentence.
  fall(){
    const {game}=this,{p}=game
    this.beat='fell'
    this.t=0
    game.marking=false
    game.manning=null
    const at={x:p.x+1.6*Math.sin(p.yaw+.7),d:p.d+1.6*Math.cos(p.yaw+.7),y:.3}
    game.emit('blast',at)
    game.emit('hurt',at)
    deafen(game,1)
    Object.assign(game,{locked:true,kind:'',sinceHit:0})
    game.talk.length=game.queue.length=0
    game.callUntil=game.clock+2.6
    game.tell('wake','eunji')
    p.hp=Math.min(p.hp,34)
    this.eye=p.y
    this.yaw=p.yaw
    for(const a of game.alive) if(!a.held) Object.assign(a,{hurry:0,guardPoint:point(a.x,Math.max(a.d,41))})
  }
  fell(dt){
    const {game,t}=this,{p,lee}=game
    const down=1-(1-clamp(t/.55,0,1))**2
    p.hp=Math.min(p.hp,34)
    p.speed=0
    p.y=this.eye+(.3-this.eye)*down
    p.tilt=.62*down
    // Sky, and then a face in it.
    const face=clamp((t-2)/.9,0,1),turn=bearing(p,lee)-this.yaw
    p.yaw=this.yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*face*face*(3-2*face)
    p.pitch=.55*down-.12*face
    if(game.talk.length || game.queue.length || t<4) return
    this.quiet??=game.clock
    if(game.clock-this.quiet<(breath.eunji??1.4)) return
    game.curtain??={from:game.clock}
    if(game.clock-game.curtain.from<1) return
    game.pastRoad()
  }

  // ---- A year of story later, and a few seconds on -------------------------
  charge(){
    const {game}=this,count={story:3,veteran:6}[game.difficulty]??4
    for(let i=0;i<count;i++) game.enemy(point((i-1.5)*2.1,53+3*(i%2)),'mass',{key:'charge9'+i,leg:1,face:gunSpot})
  }
  rise(dt){
    const {game,t}=this,{p}=game
    if(dt===undefined){
      // The last thing he heard is the first thing he hears.
      Object.assign(this,{beat:'rise',t:0,yaw:p.yaw})
      // He has had a moment to tie himself up while he shouted.
      Object.assign(game.lee,{hp:100,...game.lee.wound && {bandaged:true,impact:null}})
      game.talk.length=0
      game.tell('up')
      game.locked=true
      return
    }
    const up=clamp((t-1.2)/1.1,0,1),k=up*up*(3-2*up)
    p.y=.32+(p.y-.32)*k
    p.tilt=.6*(1-k)
    if(up<1) p.pitch=.35*(1-k)
    if(up<.45) return
    game.locked=false
    if(up===1) this.go('hold')
  }
  // Four rounds, a rifle butt, and whoever is still on his feet.
  hold(dt){
    const {game}=this
    this.pass()
    if(this.rows<2 && this.t>5+8*this.rows) this.mass()
    const left=game.standing('mass')
    if((left.length>2 || this.rows<2) && this.t<45) return
    for(const a of left) game.leave(a,point(a.x<0?-20:20,90))
    this.go('talk')
    game.tell('who','name','good')
  }
  talk(dt){
    const {game}=this
    if((game.talk.length || game.queue.length) && this.t<11 && !game.alive.some(a=>!a.held && !a.retreating && a.target===game.p)) return
    this.beat='over'
    game.disperse()
  }
  // Dong-wook gets to him and goes down on his knees.
  kneel(a,dt){
    if(this.beat!=='fell') return false
    const {game}=this,{p}=game
    const spot=point(p.x+1.05*Math.sin(this.yaw-.5),p.d+1.05*Math.cos(this.yaw-.5))
    a.target=null
    a.guardPoint=null
    if(distance(a,spot)>.3 && this.t<6){
      game.walk(a,spot,6,dt)
      return true
    }
    a.yaw=bearing(a,p)
    a.duck=(a.duck||0)+(.8-(a.duck||0))*(1-Math.exp(-dt*8))
    return true
  }
}
