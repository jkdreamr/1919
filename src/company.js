import {bearing,clamp,distance,point,random} from './field.js'
import {canSee} from './attention.js'

const liftTime=.72
const graspRange=2.2
const chaseTime=8
// Two marchers run past the printer and go down in the road beyond him.
// Each leaves a different way of being useful once back on their feet.
const fallers=[{i:31,x:1.72,d:33.6,yaw:.5},{i:32,x:-.62,d:43.4,yaw:-.45}]
const leaderSpot=point(-.55,24)

// Someone lying on their back. Their position marks the feet.
export const chest=a=>point(a.x-.98*a.down*Math.sin(a.yaw),a.d-.98*a.down*Math.cos(a.yaw))

// Let a companion look around and change position while the player waits.
// Keep the next spot on the player's side of the walls and market stalls.
export function followSpot(game,person,x,d){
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

const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle))

// Physical contact between Jun-seo and the people walking with him. The
// campaign objectives never wait on any of this. An unfinished gesture ends
// when the scene needs his hands.
export class Company {
  constructor(game,restored=[]){
    this.game=game
    this.grip=null
    this.touch=null
    this.chase=null
    this.lift=null
    this.round=0
    this.fallen=[]
    this.helped=new Set(Array.isArray(restored)?restored.filter(i=>fallers.some(f=>f.i===i)):[])
    this.idle=0
    this.calls=0
    this.stage=game.stage
  }
  get progress(){
    return this.lift?this.lift.time/liftTime:0
  }
  get ready(){
    const {p,vault,lesson,handoff,done}=this.game
    return p.hp>0 && !p.jump && !p.slide && !vault && !lesson && !handoff && !done
  }
  within(person,range,angle=.1){
    const {p}=this.game
    if(person?.down>.3){
      const body=chest(person)
      return distance(p,body)<range && Math.cos(bearing(p,body)-p.yaw)>angle &&
        this.game.field.visible(p,body,p.y,.45)
    }
    return person?.hp && !person.hidden && distance(p,person)<range &&
      Math.cos(bearing(p,person)-p.yaw)>angle &&
      canSee(this.game,p,person)
  }
  // The single most useful gesture in reach. Objectives and merchants keep
  // the same key and always take priority.
  get offer(){
    const game=this.game,t=game.tags
    if(!this.ready || this.grip) return null
    if(game.index===1 && game.complete && game.objective.event==='arrest'){
      return !this.slipped && this.torn<1.7 && this.within(t.friend,graspRange,-.1)?
        {kind:'grasp',person:t.friend,hold:true,label:'Don’t let go'}:null
    }
    if(!game.canInteract || game.near || game.recipient || game.action || game.ops?.busy) return null
    if(game.index===1){
      const person=this.fallen.find(a=>this.within(a,1.85))
      if(person) return {kind:'lift',person,hold:true,label:'Pull '+(person.role==='woman'?'her':'him')+' to '+(person.role==='woman'?'her':'his')+' feet'}
      if(game.panic===undefined && this.within(t.friend,5)) return {kind:'sleeve',person:t.friend,label:'Hold Min-jae’s sleeve'}
      return null
    }
    // Keep Jun-seo's hand free until he has pocketed Min-jae's copies.
    if(game.receivedAt!=null && game.clock-game.receivedAt<.81) return null
    if(game.pursuit || game.suspicion>.2) return null
    const child=this.playmate
    const sister=!this.chase && game.follow && !game.race && game.past('fence') && this.within(t.sister,4) && t.sister
    if(child && (!sister || distance(game.p,child)<distance(game.p,sister))){
      return {kind:'tag',person:child,label:'Tag the '+(this.round?'next child':'child')}
    }
    return sister?{kind:'hand',person:sister,label:'Take Eun-ji’s hand'}:null
  }
  get playmate(){
    const game=this.game
    if(this.chase || game.carrying || !game.past('fence') || game.past('papers')) return
    const {kid0,kid1,kid2}=game.tags
    return [kid0,kid1,kid2].filter(a=>a!==this.caughtBy && this.within(a,1.65))
      .sort((a,b)=>distance(a,game.p)-distance(b,game.p))[0]
  }
  get hint(){
    const game=this.game
    if(this.chase) return 'You tagged one · Keep away for '+Math.max(0,this.chase.until-game.clock).toFixed(1)+' s'
    const fresh=this.grip && game.clock-this.grip.since<4.5
    if(fresh && this.grip.kind==='sleeve') return 'Min-jae is leading · Walk off or press E to let go'
    if(fresh && this.grip.kind==='hand') return 'Holding Eun-ji’s hand · E to let go'
    if(this.fallen.length && !this.lift && !game.near){
      const gap=Math.min(...this.fallen.map(a=>distance(a,game.p)))
      if(gap<9 && !(game.resultUntil>game.clock)) return 'Someone is down in the road · '+this.helped.size+' / '+fallers.length+' helped'
    }
    return ''
  }
  press(){
    const game=this.game
    if(this.grip){
      if(game.near) return false
      if(this.grip.kind!=='grasp') this.release()
      return true
    }
    const offer=this.offer
    if(!offer) return false
    if(offer.hold) return true
    if(offer.kind==='tag') this.tag(offer.person)
    else this.take(offer)
    return true
  }
  take({kind,person}){
    this.stopChase()
    this.grip={kind,person,since:this.game.clock,side:kind==='hand'?1:-1}
    person.waitNear=person.waypoint=null
    if(kind==='grasp') this.meet()
  }
  meet(){
    const {person,side}=this.grip
    this.grip.met=true
    this.reach(person,side,Infinity)
    this.game.emit('grasp',person)
  }
  release(){
    if(!this.grip) return
    const {person}=this.grip
    this.grip=null
    if(this.touch?.person===person) this.touch.until=this.game.clock
    if(person===this.game.tags.friend && this.game.index===1 && this.game.panic===undefined) this.sendLeader()
  }
  // Hands meet, hold while the grip lasts, then ease back to each body.
  reach(person,side,seconds){
    const weight=this.touch?.person===person?this.touch.weight:0
    this.touch={person,side,weight,until:this.game.clock+seconds}
  }
  get gathering(){
    return this.game.past('chant') || this.game.complete ? leaderSpot : this.game.chapter.steps[0]
  }
  sendLeader(){
    const {friend}=this.game.tags
    const spot=this.gathering
    friend.dest=friend.routineCenter=point(spot.x,spot.d)
    friend.speed=2.75
  }
  // The crowd is easier to read with someone out in front. Follow his
  // shoulder unless the player is steering.
  steer(input){
    if(this.lift) return {...input,forward:0,right:0,run:false,jump:false}
    const {game,grip}=this
    if(!grip || game.locked) return input
    const {p}=game
    if(grip.kind==='grasp') return {...input,forward:0,right:0,run:false,jump:false}
    if(grip.kind!=='sleeve' || input.forward || input.right) return input
    const gap=distance(p,grip.person)
    if(gap<.98) return input
    const angle=bearing(p,grip.person)-p.yaw
    return {...input,forward:Math.cos(angle),right:Math.sin(angle),pace:clamp((gap-.9)/.42,.2,1)}
  }
  update(dt,input){
    const {game}=this,{p}=game
    if(this.stage!==game.stage){
      this.stage=game.stage
      this.idle=this.calls=0
    }
    if(this.grip) this.updateGrip(dt,input)
    this.updateLift(dt,input)
    if(this.torn!==undefined) this.updateArrest(dt,input)
    else if(game.index===1 && game.complete && game.objective.event==='arrest'){
      // He starts back towards them while he calls.
      const {friend}=game.tags,gap=distance(friend,p)
      friend.dest=gap>1.45?point(p.x+(friend.x-p.x)*1.25/gap,p.d+(friend.d-p.d)*1.25/gap):null
      friend.speed=2.4
      if(!friend.dest) friend.yaw=bearing(friend,p)
    }
    if(this.chase) this.updateChase()
    for(const a of this.fallen) if(a.down<.92 && this.lift?.person!==a) a.down=Math.min(.92,a.down+(a.dest?0:dt*2.1))
    this.updateFallers()
    this.updateRising(dt)
    if(game.index===0 || game.panic===undefined) this.updateCalls(dt,input)
    if(this.touch){
      const active=game.clock<this.touch.until && distance(p,this.touch.person.down?chest(this.touch.person):this.touch.person)<2.5
      this.touch.weight=clamp(this.touch.weight+(active?dt/.3:-dt/.26),0,1)
      if(!this.touch.weight && !active) this.touch=null
    }
  }
  updateGrip(dt,input){
    const {game,grip}=this,{p}=game
    const {kind,person}=grip
    if(kind==='grasp') return
    if(!this.ready || p.hp<=0 || game.pursuit && kind==='hand' || game.race ||
        input.interact && game.holdDuration && game.near ||
        game.complete && ['papers','patrol','gate'].includes(game.objective.event)) return this.release()
    const gap=distance(p,person)
    grip.apart=gap>(kind==='hand'?2.15:2)?(grip.apart||0)+dt:0
    if(!grip.met){
      // He called from a few steps away. Let them come back for him.
      if(gap<1.35) this.meet()
      else{
        if(gap>6 || game.clock-grip.since>3.5) return this.release()
        person.dest=point(p.x,p.d)
        person.speed=3.4
        return
      }
    }
    if(grip.apart>.3) return this.release()
    if(kind==='hand'){
      const spot=this.handSpot(grip)
      person.dest=spot
      person.speed=clamp(p.speed+(distance(person,spot)-.16)*4,1.2,p.speed+1.9)
      person.waitNear=null
      person.wave=0
      if(!person.walk && p.speed<.4) person.yaw=bearing(person,p)
      return
    }
    const target=this.gathering
    person.dest=person.routineCenter=point(target.x,target.d)
    person.speed=gap>1.5?1.5:2.7
    if(game.at('chant') && game.canInteract && !game.complete && distance(person,target)<.7 && gap<2){
      game.finish()
    }
  }
  // A child leads slightly from one side. Keep that side while standing or
  // turning so she doesn't circle to match every glance.
  handSpot(grip){
    const {p,field,lastDirection=0}=this.game
    if(p.speed<.5 && grip.spot && distance(p,grip.spot)<1.6) return grip.spot
    const sin=Math.sin(lastDirection),cos=Math.cos(lastDirection)
    for(const [side,ahead] of [[.4,1.3],[-.4,1.3],[.95,.3],[-.95,.3],[.2,-1]]){
      const spot=point(p.x+side*cos+ahead*sin,p.d-side*sin+ahead*cos)
      if(field.open(spot.x,spot.d,.3) && field.visible(p,spot,.2,.2,.3)) return grip.spot=spot
    }
    return grip.spot=point(p.x,p.d)
  }
  tag(child){
    const game=this.game
    this.round=Math.min(5,this.round+1)
    this.caughtBy=null
    this.chase={child,from:game.clock,until:game.clock+chaseTime}
    this.reach(child,1,.32)
    child.working=false
    child.waypoint=null
    game.emit('grasp',child)
  }
  leave(){
    this.release()
    this.stopChase()
  }
  stopChase(){
    if(!this.chase) return
    this.chase.child.dest=null
    this.chase=null
  }
  updateChase(){
    const {game}=this,{p,clock}=game
    const {child,from,until}=this.chase
    if(game.carrying || game.lesson || game.pursuit || game.complete && game.objective.event==='patrol'){
      return this.stopChase()
    }
    const since=clock-from
    if(since<1.2){
      child.dest=null
      child.yaw=bearing(child,p)
      return
    }
    child.dest=point(p.x,p.d)
    // Faster than a walk and slower than a sprint. The child tires in bursts.
    child.speed=3.75+.16*this.round+.55*Math.sin(clock*2.2+child.seed)
    const caught=distance(p,child)<.92 && canSee(game,child,p)
    // Reaching the far end of the lane counts as an escape too.
    if(!caught && clock<until && distance(p,point(0,29))<13) return
    this.stopChase()
    if(caught){
      this.caughtBy=child
      this.reach(child,1,.4)
      p.landing=Math.max(p.landing,.4)
      game.emit('grasp',child)
      this.say('Tagged after '+since.toFixed(1)+' s · Your turn to catch another')
    }else{
      child.wave=1
      this.cheer={person:child,until:clock+1.6}
      this.say('Too quick for them · Round '+this.round+' won')
      game.emit('ready',child)
    }
  }
  say(text,seconds=2.8){
    this.game.raceResult=text
    this.game.resultUntil=this.game.clock+seconds
  }
  // Called with the crackdown, before anyone has reached shelter.
  shelterRescued(i,restore){
    const {game}=this
    if(i===fallers[0].i) game.seekShelter(game.crowd[i],-2.25,28.35,restore)
    else game.shelterMarcher(i,restore)
  }
  scatter(restore){
    const {game}=this
    this.release()
    if(!restore && this.touch){
      // The surge pulls the sleeve out of his fingers.
      game.p.landing=1
      this.touch.until=game.clock
    }
    for(const {i,x,d,yaw} of fallers){
      const a=game.crowd[i]
      if(this.helped.has(i)){
        this.shelterRescued(i,restore)
        continue
      }
      a.wave=0
      a.stumble={x,d,yaw}
      a.shelter=null
      a.marked=false
      this.fallen.push(a)
      if(restore) Object.assign(a,{x,d,yaw,down:.92,dest:null})
      else Object.assign(a,{dest:point(x,d),speed:4.3,waypoint:null})
    }
  }
  updateFallers(){
    const {game}=this
    for(const a of this.fallen){
      if(!a.dest) continue
      if(distance(a,a.stumble)>.3 && game.panic<6) continue
      Object.assign(a,{dest:null,walk:0,yaw:a.stumble.yaw})
      // 'fall' leaves blood behind. This is a stumble on the packed earth.
      game.emit('soil',a)
    }
  }
  updateLift(dt,input){
    const {game}=this
    const target=this.offer
    const person=this.lift?.person || target?.kind==='lift' && !target.person.dest && target.person
    const held=person && input.interact && this.ready && this.within(person,2.1,-.2)
    if(!held){
      if(this.lift){
        this.lift=null
        if(this.touch) this.touch.until=game.clock
      }
      return
    }
    if(!this.lift){
      this.lift={person,time:0}
      this.reach(person,1,Infinity)
      game.emit('grasp',person)
    }
    this.lift.time+=dt
    person.down=.92-.4*(this.lift.time/liftTime)**2
    if(this.lift.time<liftTime) return
    this.lift=null
    this.touch.until=game.clock+.12
    this.fallen.splice(this.fallen.indexOf(person),1)
    const i=game.crowd.indexOf(person)
    this.helped.add(i)
    this.rising={person,i}
    game.emit('breath')
    // Police turn toward the movement for a moment before taking aim again.
    game.nextVolley=Math.max(game.nextVolley||0,game.clock+2.4)
    const both=this.helped.size===fallers.length
    this.say(both?'Both back on their feet':i===fallers[0].i?'She is going to the printer':'He can make it from here')
    game.emit('save',game.saved)
  }
  updateRising(dt){
    const rising=this.rising
    if(!rising) return
    const {game}=this,{person}=rising
    person.down=Math.max(0,person.down-dt*1.35)
    person.yaw+=clamp(wrap(bearing(person,game.p)-person.yaw),-dt*5,dt*5)
    if(person.down) return
    this.rising=null
    this.shelterRescued(rising.i,false)
  }
  // Min-jae calls out and an officer pulls him away. Holding on slows them
  // for a moment. It cannot change what happens.
  arrest(restore){
    if(restore) return
    this.release()
    this.torn=0
    this.held=0
    this.game.wait=3.4
    // The officers were searching the road he just crossed. If they are
    // too far back to reach him in time, bring one in behind his shoulder.
    const {p,field,tags:{friend,guard3}}=this.game
    const behind=spot=>Math.cos(bearing(p,spot)-p.yaw)<-.2
    if(distance(guard3,friend)>5 && (behind(guard3) || !canSee(this.game,p,guard3))){
      const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
      for(const side of [-1.15,1.15]){
        const spot=point(p.x+side*cos-1.9*sin,p.d-side*sin-1.9*cos)
        if(!field.open(spot.x,spot.d,.35) || !behind(spot)) continue
        Object.assign(guard3,spot,{waypoint:null})
        break
      }
    }
  }
  updateArrest(dt,input){
    const {game}=this,{friend,guard3}=game.tags
    this.torn+=dt
    const seized=distance(guard3,friend)<1.15
    if(seized && this.seizedAt===undefined){
      this.seizedAt=this.torn
      this.guardSide=guard3.x<friend.x?-1:1
      game.emit('grasp',friend)
    }
    // Do not let a blocked guard leave the friends standing idle.
    const pulling=this.seizedAt!==undefined || this.torn>1.5
    const holding=input.interact && this.held<1.7 && this.torn<3.2 &&
      (this.grip?.kind==='grasp' || this.offer?.kind==='grasp')
    if(holding && !this.grip) this.take({kind:'grasp',person:friend})
    if(this.grip?.kind==='grasp'){
      this.held+=dt
      if(!holding || distance(game.p,friend)>graspRange){
        this.release()
        this.slipped=true
        if(this.held>.3) game.p.landing=.8
        game.emit('grasp',friend)
      }
    }
    const gripping=this.grip?.kind==='grasp'
    // Back away facing Jun-seo through the whole arrest. Turning to face
    // the exit swaps the seized sleeve to the far side of the body.
    friend.yaw=bearing(friend,game.p)
    if(!pulling){
      guard3.dest=point(friend.x-.1,friend.d+.72)
      guard3.speed=5.2
      friend.dest=null
      return
    }
    const away=game.field.nearest(friend.x-.4,friend.d+3)
    friend.routineCenter=friend.dest=away
    friend.speed=gripping?.4:1.7
    // Stay alongside the sleeve first seized, instead of circling to the
    // other side of him and stretching the officer's arm across his back.
    guard3.dest=point(friend.x+.63*(this.guardSide??-1),friend.d+.12)
    guard3.speed=gripping?1.5:2.6
    guard3.yaw=bearing(guard3,friend)
  }
  get caller(){
    const {index,objective,panic,tags:t}=this.game
    if(index===0) return {meal:t.mother,walk:t.sister,fence:t.father,fields:t.sister,patrol:t.shop,papers:t.friend,gate:t.sister}[objective.event]
    return panic===undefined?t.friend:null
  }
  // A long pause gets a glance and a wave. Repeat the invitation aloud
  // once, using the take that belongs to the scene.
  updateCalls(dt,input){
    const {game}=this,{p}=game
    if(this.cheer && game.clock>=this.cheer.until){
      this.cheer.person.wave=0
      this.cheer=null
    }
    if(this.beckon && game.clock>=this.beckon.until) this.beckon=null
    if(game.menuBackdrop) return
    const person=this.caller
    const settled=!input.forward && !input.right && !input.interact && !input.fire && p.speed<.2 && !this.grip && !this.chase
    if(!settled || !person?.hp || !game.canInteract || game.queue.length || game.near ||
        distance(p,person)>13 || !canSee(game,person,p)){
      this.idle=0
      return
    }
    this.idle+=dt
    if(this.idle<11 || this.calls>2) return
    this.idle=0
    this.calls++
    this.beckon={person,until:game.clock+1.9}
    const line=this.calls===1 && {
      '0,meal':game.chapter.intro[0],
      '0,fence':game.objective.lines?.[0],
      '1,chant':game.chapter.intro[0]
    }[game.index+','+game.objective.event]
    if(!line) return
    game.walkAndTalk=true
    game.say([line])
  }
}
