import {attention,onDuty} from './attention.js'
import {arrive} from './arrivals.js'
import {bandage,closeUp,dress,falls,goDown,hitAgain,lie,limp,losingHeart,stagger} from './wounded.js'
import {findCover} from './cover.js'
import {takeFright} from './bystanders.js'
import {rouse,underFire} from './contacts.js'
import {lowers,maneuver,recruit,yieldLane} from './fighters.js'
import {manners} from './manners.js'
import {fireRifle} from './npcFire.js'
import {strike} from './objects.js'
import {bark,hindrance,refuse} from './squads.js'
import {animalHit,fellAnimal,startleAnimals} from './animalHits.js'
import {considerLob,dodge,grenadesTick,handleGrenade,lobbing,stayPut} from './grenades.js'
import {gunNear,gunsTick,manGun,serve,sitAtGun} from './machineGun.js'
import {blowTick,considerRush,rushing,shovesTick,strikeOut} from './melee.js'
import {bearing,chestDrop,clamp,distance,duckDrop,point,rifleHeight,seatedDrop} from './field.js'

const props = {
  long: {capacity:6, delay:.55, duration:1.85, damage:110},
  short:{capacity:9, delay:.24, duration:1.18, damage:58}
}
function heightOf(a){
  const standing=a.small?.89:a.role==='child'?1.22:1.73
  if(a.seated) return standing-seatedDrop(a)
  return standing-1.35*(a.down||0)-duckDrop(a)
}

// Project the shot onto the posed head in ellipsoid space. The neutral
// pose also covers new arrivals before their first frame has been drawn.
function headContact(a,p,vx,vd,vy,rise=0){
  const offset=a.headOffset
  const x=a.x+(offset?.x??0)-p.x
  const d=a.d+(offset?.d??0)-p.d
  const y=(offset?.y??heightOf(a)-.13)+rise-p.y
  const vertical=(.105/.135)**2
  const t=(x*vx+d*vd+y*vy*vertical)/(vx*vx+vd*vd+vy*vy*vertical)
  const miss=(x-t*vx)**2+(d-t*vd)**2+vertical*(y-t*vy)**2
  return miss<=.105**2?t:Infinity
}

function duck(a,clock){
  if(!a.side && !a.down && !a.seated && a.role!=='enemy'){
    a.duckUntil=clock+.8+((a.seed||0)%7)*.09
  }
}
export function person(role,x,d,side=0) {
  return {role,x,d,side,hp:100,yaw:Math.PI,walk:0,down:0,wound:0,fire:0,aim:0,wave:0,
    cooldown:1+Math.random(),stun:0}
}
export class Battle {
  constructor(field,index,emit) {
    this.field=field
    this.index=index
    this.emit=emit
    this.people=[]
    this.p={...person('player',0,0,1),cooldown:0,yaw:0,pitch:0,y:1.57,vy:0,jump:0,sprint:0,crouch:0,
      pace:0,speed:0,lean:0,slide:0,landing:0,cover:0,turnLag:0,pitchLag:0,
      breath:0,effort:0,sightLift:0,sightDrift:0,grenades:0}
    this.clock=0
    this.steps=0
    this.shots=0
    this.hits=0
    this.sinceHit=10
    this.kind=index>=4?'long':''
    this.ammo={long:6,short:9}
    this.reload=0
    this.swap=0
    this.binding=0
    this.kick=0
    this.focus=1
    this.slow=false
    this.air=1
    this.steady=0
    this.focusDelay=0
    this.buffered=0
    this.wave=[]
    this.pending=0
    this.elapsed=0
  }
  add(role,x,d,side) {
    const a=person(role,x,d,side)
    a.seed=this.people.length+7
    this.people.push(a)
    return a
  }
  get alive(){return this.people.filter(a=>a.side===-1&&a.hp>0&&!a.fled&&!a.downed&&!a.yielded)}
  // Every enemy still on the field has broken and is leaving it.
  get retreating(){
    const left=this.alive
    return left.length>0 && left.every(a=>a.retreating)
  }
  get inHouse(){
    const {x,d}=this.p
    return (this.index===0 || this.index===3) && Math.abs(x)<4 && d>-2.85 && d<3.55
  }
  get fighting(){return this.pending>0||this.people.some(a=>a.side===-1 && a.hp>0 && !a.retreating && !a.fled)}
  get handsBusy(){return !!(this.vault || this.signalTime || this.helpTime || this.hold || this.binding)}
  // Everything that keeps a hand off the trigger.
  get occupied(){return this.handsBusy || !!(this.arm || this.blow || this.manning)}
  // A machine gun nobody serves, within reach.
  get gunNear(){return gunNear(this)}
  manGun(){return manGun(this)}
  strikeOut(){return strikeOut(this)}
  canAid(person){
    const {p}=this
    return !this.vault && !p.jump && !p.slide && distance(p,person)<1.5 &&
      Math.cos(bearing(p,person)-p.yaw)>.1 && this.field.visible(p,person,p.y,.35)
  }
  get treating(){
    if(this.binding) return this.patient
    if(this.signalTime && this.front.prop==='aid') return this.contact
    if(this.helpTime && this.bonus?.aid) return this.tags.casualty
  }
  get aidProgress(){return this.binding || this.signalTime || this.helpTime || (this.hold?this.hold/this.holdDuration:0)}
  get covering(){return this.clock<this.coverUntil && this.fighting}
  get arcade(){return this.front && !this.opening}
  requestCover(){
    if(this.index<4 || !this.fighting || this.handsBusy) return
    const men=this.people.filter(a=>a.side===1 && a.hp && !a.hidden && !a.down && !a.spent && !a.shelter && distance(a,this.p)<20)
    if(!men.length) return this.outOfCall()
    // They have just fired everything they had.
    if(this.clock<this.supportReady) return refuse(this,this.nearest(men),hindrance(this,this.nearest(men))??'empty')
    this.coverFire(5)
    this.supportReady=this.clock+(this.difficulty==='story'?12:this.difficulty==='veteran'?32:21)
    this.emit('whistle')
  }
  get squad(){
    return this.people.filter(a=>a.side===1 && a.hp && !a.hidden && !a.shelter &&
      !a.down && !a.spent && a!==this.evacuee && distance(this.p,a)<24 && !a.guardPoint)
  }
  rally(hold){
    if(this.index<4 || this.handsBusy) return
    const {p,clock,squad}=this
    if(!squad.length) return this.outOfCall()
    const fighters=squad.filter(a=>hindrance(this,a)!=='pinned')
    if(!fighters.length) return refuse(this,this.nearest(squad),'pinned')
    // A short push toward the sight line, or a defensive line on this shoulder.
    const reach=hold?0:Math.min(12,this.field.ray(p.x,p.d,p.y,Math.sin(p.yaw),Math.cos(p.yaw),0,13)-1)
    for(const [i,a] of fighters.entries()){
      const offset=(i%2?1:-1)*(1.45+Math.floor(i/2)*1.25)
      const x=p.x+Math.sin(p.yaw)*reach+Math.cos(p.yaw)*offset
      const d=p.d+Math.cos(p.yaw)*reach-Math.sin(p.yaw)*offset
      a.command={...this.field.nearest(x,d),until:clock+(hold?15:9),advance:!hold}
      a.waypoint=null
    }
    const stuck=squad.length-fighters.length
    this.orderStatus=(hold?'Squad holding here':'Squad advancing')+(stuck?' · '+stuck+' pinned down':'')
    this.orderUntil=clock+1.2
    bark(this,this.nearest(fighters),'ack')
    this.emit('whistle')
  }
  nearest(men){return [...men].sort((a,b)=>distance(this.p,a)-distance(this.p,b))[0]}
  // Nobody came. The player is told whether anybody could have.
  outOfCall(){
    const men=this.people.filter(a=>a.side===1 && a.hp && !a.hidden && !a.down && !a.spent && !a.shelter)
    if(!men.length) return
    this.orderStatus=distance(this.p,this.nearest(men))<24?'They have a post to hold':'Too far to hear you'
    this.orderUntil=this.clock+1.6
  }
  sightedEnemy(){
    const {p}=this
    let chosen, best=.105
    for(const enemy of this.alive){
      const range=distance(p,enemy)
      const height=1.35-chestDrop(enemy)
      if(enemy.hidden || range>36 || !this.field.visible(p,enemy,p.y,height)) continue
      const angle=bearing(p,enemy)-p.yaw-p.sightDrift
      const vertical=Math.atan2(height-p.y+this.field.rise(p,enemy),range)-p.pitch-p.sightLift
      const error=Math.hypot(Math.atan2(Math.sin(angle),Math.cos(angle)),vertical*.6)
      if(error<best){
        best=error
        chosen=enemy
      }
    }
    return chosen
  }
  flankTarget(){
    if(this.index<4 || !this.fighting || this.handsBusy || this.flanker) return
    const target=this.sightedEnemy()
    this.orderUntil=this.clock+1
    this.orderStatus='Aim at a visible soldier'
    if(!target) return
    // Send one rifle around the near shoulder. Keep the others with the
    // player. They can still receive a fire order during the manoeuvre.
    const {p,field,clock}=this
    const angle=bearing(p,target)
    const ahead=clamp(distance(p,target)-6,0,11)
    const fighters=this.squad.filter(a=>!a.support && !a.dest && distance(a,p)<15)
    if(!fighters.length){
      this.orderStatus='No free rifle nearby'
      return
    }
    const free=fighters.filter(a=>!hindrance(this,a))
    if(!free.length) return refuse(this,this.nearest(fighters),hindrance(this,this.nearest(fighters)))
    let best
    for(const side of [-1,1]){
      for(const width of [9,6]){
        const spot=point(p.x+Math.sin(angle)*ahead+Math.cos(angle)*side*width,
          p.d+Math.cos(angle)*ahead-Math.sin(angle)*side*width)
        if(!field.open(spot.x,spot.d,.48) || !field.visible(spot,target,1.5,1.25-chestDrop(target))) continue
        if(this.alive.some(a=>distance(a,spot)<4)) continue
        for(const fighter of free){
          const cost=distance(fighter,spot)+(field.visible(fighter,spot,.35,.35,.34)?0:5)-width
          if(!best || cost<best.cost) best={fighter,spot,side,cost}
        }
      }
    }
    if(!best) return refuse(this,this.nearest(free),'cannot')
    const {fighter,spot,side}=best
    if(fighter.mind) fighter.mind.ordered=null
    fighter.command={...spot,until:clock+12,target}
    fighter.waypoint=null
    this.flanker=fighter
    this.orderStatus=side<0?'Flanking left · Cover him':'Flanking right · Cover him'
    this.orderUntil=clock+2
    this.emit('whistle')
    bark(this,fighter,'ack')
  }
  directFire(){
    if(this.index<4 || !this.fighting || this.handsBusy || this.ordered) return
    const {p}=this
    const chosen=this.sightedEnemy()
    this.orderUntil=this.clock+.8
    this.orderStatus='Aim at a visible soldier'
    if(!chosen) return
    const asked=[],responding=[]
    for(const a of this.people){
      if(a.side!==1 || !a.hp || a.hidden || a.shelter || a===this.evacuee || distance(a,p)>15) continue
      if(a===this.flanker && a.command?.target?.hp && a.command.target!==chosen) continue
      if(!a.down && !a.spent) asked.push(a)
      if(distance(a,chosen)>30 || !this.field.visible(a,chosen,1.55,1.3-chestDrop(chosen))) continue
      a.mind??=recruit(a)
      a.mind.ordered=chosen
      a.mind.decideAt=this.clock+.12*a.mind.tempo
      responding.push(a)
    }
    if(!responding.length){
      const man=this.nearest(asked)
      if(man) return refuse(this,man,hindrance(this,man)??'noshot')
      return this.outOfCall()
    }
    this.ordered=chosen
    this.orderUntil=this.fireUntil=this.clock+4
    this.orderStatus=responding.length===1?'One rifle on target':responding.length+' rifles on target'
    this.emit('whistle')
    bark(this,this.nearest(responding),'ack')
  }
  coverFire(seconds){
    const squad=this.people.filter(a=>a.side===1 && a.hp)
    if(!squad.length) return false
    this.coverUntil=this.clock+seconds
    for(const a of squad){
      if(!a.mind || this.clock<a.mind.reloadUntil) continue
      a.mind.decideAt=this.clock
      a.cooldown=Math.min(a.cooldown,.55*a.mind.tempo)
    }
    return true
  }
  get target(){return this.alive.sort((a,b)=>distance(a,this.p)-distance(b,this.p))[0]}
  begin(step,continuous=false) {
    this.wave=step.waves.slice()
    this.line=step.d
    this.patrolObjective=point(0,this.p.d)
    this.advance=this.line>=this.p.d?1:-1
    this.pending=this.wave.length
    this.elapsed=0
    this.respite=0
    this.round=0
    this.openingHits=this.hits
    this.rounds=this.wave.length
    // A relay leg starts while the previous chase is still in progress.
    if(!continuous){
      this.focus=1
      this.buffered=0
      this.p.hp=100
      this.ammo={long:6,short:9}
      this.reload=0
    }
    this.spawn()
  }
  shortenEncounter(){
    this.wave.length=0
    this.pending=0
    this.rounds=this.round
    this.respite=0
    this.focus=1
    this.emit('ready')
  }
  // Aiming with Shift down he stops breathing. The sights stand still for as
  // long as his air lasts, and shake for a moment when he has to let it go.
  holdBreath(dt,input){
    const {p,clock}=this
    const wants=input.aim && input.run && p.aim>.45 && !!props[this.kind] && !this.reload && !this.swap && !this.occupied && p.hp>0
    // Once he has let go of it the key has to be let go of too.
    if(!wants) this.winded=false
    const active=!!wants && !this.winded && this.air>0 && (this.airless || this.air>.4)
    if(active && !this.airless){
      this.emit('inhaled')
      this.beatAt=clock+.35
    }
    if(!active && this.airless){
      this.emit('released')
      if(!this.air){
        p.effort=Math.max(p.effort,.85)
        this.winded=true
      }
    }
    this.airless=active
    this.air=clamp(this.air+(active?-dt/2.6:dt/3.4),0,1)
    this.steady+=(Number(active)-this.steady)*(1-Math.exp(-dt*(active?7.5:5)))
    if(this.steady<.002) this.steady=0
    if(active && clock>=this.beatAt){
      this.beatAt=clock+.74+.2*this.air
      this.emit('heartbeat')
    }
    // Somebody is shooting at him, and he sees everything.
    return active && (clock-(this.aimedAtPlayer??-99)<2.5 || this.sinceHit<2)?dt*.7:dt
  }
  focusTime(dt,input){
    if(!this.arcade) return this.holdBreath(dt,input)
    const held=this.arcade && input.aim && input.run && this.fighting && !this.reload && !this.swap && !this.handsBusy
    const active=held && this.focus>0 && (this.slow||this.focus>.32)
    if(active && !this.slow) this.emit('breath')
    this.slow=!!active
    if(active){
      this.focus=Math.max(0,this.focus-dt/2.65)
      this.focusDelay=1.1
      return dt*.44
    }
    this.focusDelay=Math.max(0,this.focusDelay-dt)
    if(!this.focusDelay) this.focus=Math.min(1,this.focus+dt*.18)
    return dt
  }
  // The next men set out while the last of this group still hold the road, and
  // sooner if the fight drags. Nobody waits to be asked.
  reinforcing(dt){
    const left=this.holding.length
    this.lull=(this.lull||0)+dt
    // Whatever the player is in the middle of at an empty road, he gets a
    // few seconds to finish.
    this.breather=left?0:(this.breather||0)+dt
    if(!left) return this.breather>this.breathing
    const patience={story:Infinity,resistance:52,veteran:36}[this.difficulty]??52
    return left<=Math.floor(this.groupSize*.34) || this.lull>patience && left<this.groupSize*.75
  }
  // The enemies still in the fight. Men who are running for it don't count.
  get holding(){return this.alive.filter(a=>!a.retreating && !a.held)}
  get arrivalRange(){return 13}
  get breathing(){return .6}
  reinforcement(x,d,forward){
    // Keep a patrol on its approach even when the player has pushed
    // through the original line. Look past obstructions along the road.
    for(let row=0;row<18;row++){
      for(const lane of [x,x*.6,x*.3]){
        const pos=point(lane,d+row*forward)
        if(!this.field.open(pos.x,pos.d,.4)) continue
        if(this.people.some(a=>a.hp && !a.hidden && distance(pos,a)<.95)) continue
        return pos
      }
    }
    return this.field.nearest(x,d)
  }
  spawn(firstShotDelay=0,positions,rearCount=0) {
    const rally=this.patrolObjective??point(0,this.p.d)
    const count=this.wave.shift()
    this.pending--
    this.round++
    this.respite=0
    this.lull=this.breather=0
    this.groupSize=count
    const span=this.index===2?2.3:9
    // The first men of a chapter are already on the ground when it opens.
    // Anyone after that has to walk in from out of sight.
    const walking=this.clock>.5
    const reinforcements=this.index>=4 && this.round>1 && !positions
    const gap=(this.line-this.p.d)*this.advance
    const forward=gap<=-10?-this.advance:this.advance
    const entry=reinforcements && Math.abs(gap)<10?this.p.d+10*forward:this.line
    let caller
    const places=[]
    for(let i=0;i<count;i++) {
      const rear=i<rearCount
      const rank=rear?i:i-rearCount
      const size=rear?rearCount:count-rearCount
      const offset=(rank+.5)/size*2-1
      const x=offset*span+(Math.random()-.5)*1.8
      const direction=rear?-forward:forward
      // Leave room for the first stride before the patrol becomes visible.
      const line=rear?this.p.d+13.4*direction:entry
      const d=line+direction*(Math.random()*5+i%2*2)
      places.push(positions?.[i] || (reinforcements?this.reinforcement(x,d,direction):this.field.nearest(x,d)))
    }
    for(const [i,pos] of (walking?arrive(this,places,{min:this.arrivalRange}):places).entries()){
      const rear=i<rearCount
      const a=this.add('enemy',pos.x,pos.d,-1)
      // Let the call come from the unexpected flank on a split wave.
      if(!caller || (rear || !rearCount) && distance(a,this.p)<distance(caller,this.p)) caller=a
      a.cooldown+=firstShotDelay+(rear?1.5:0)
      a.rally=rally
      a.yaw=bearing(a,rally)
    }
    this.emit('wave',this.round,caller)
  }
  switch(){
    if(this.index<4||this.swap>0||this.occupied||!props[this.kind]) return
    this.next=this.kind==='long'?'short':'long'
    this.buffered=0
    this.reload=0
    this.swap=1
    this.emit('switch')
  }
  refill(){
    if(this.reserve && !this.reserve[this.kind]) return
    if(!props[this.kind]||this.reload||this.swap||this.occupied||this.ammo[this.kind]===props[this.kind].capacity) return
    this.reload=.001
    // If R arrives during extraction, finish that stroke and load directly
    // into the open action instead of closing and reopening the bolt.
    this.loadOnStroke=this.kind==='long' && this.p.shotKind==='long' &&
      this.clock-this.p.shotAt<.31
    this.quickStart=0
    this.quickAttempt=false
    this.emit('reload')
  }
  reloadKey(){
    if(this.occupied) return
    if(!this.reload) return this.refill()
    if(!this.arcade || this.quickAttempt) return
    this.quickAttempt=true
    if(this.reload>=.48 && this.reload<=.7){
      this.quickStart=this.reload
      this.reload=.91
      this.focus=Math.min(1,this.focus+.32)
      this.quickUntil=this.clock+.9
      this.emit('ready')
    }
  }
  get reloadPose(){
    // Catch up to the faster finish without skipping the closing motion.
    if(!this.quickStart || this.reload<.91) return this.reload
    return this.quickStart+(1-this.quickStart)*(this.reload-.91)/.09
  }
  trigger(){
    if(!props[this.kind]) return
    this.buffered=.145
    this.fire()
  }
  // Check the narrow line of the barrel up to the first hit. The wider
  // targeting tolerance for enemies would also catch people beside it.
  clearShot(vx,vd,vy,range,shooter=this.p){
    const p=shooter===this.p?shooter:{x:shooter.x,d:shooter.d,y:rifleHeight}
    const horizontal=vx*vx+vd*vd
    const obstructs=a=>{
      if(a===shooter || a.side<0 || !a.hp || a.hidden) return false
      const dx=a.x-p.x,dd=a.d-p.d
      const t=(dx*vx+dd*vd)/horizontal
      // A leaning ally's face can be well outside the standing silhouette.
      const rise=this.field.rise(p,a)
      const head=a.headOffset?headContact(a,p,vx,vd,vy,rise):Infinity
      if(head<=0 || head>=range){
        if(t<=0 || t>=range) return false
        const lateral=Math.hypot(dx-vx*t,dd-vd*t)
        const height=p.y+vy*t-rise
        const top=a.headOffset?a.headOffset.y+.135:heightOf(a)
        if(height<0 || height>top || lateral>.21) return false
        if(height>top-.22 && (a.headOffset || lateral>.12)) return false
      }
      duck(a,this.clock)
      if(shooter===this.p && a.side===1 && !a.down) yieldLane(this,a,vx,vd)
      return true
    }
    return !this.people.some(obstructs) && !this.locals?.some(obstructs)
  }
  // A close pass from either side makes people fold down mid-stride.
  // Limit the reaction to the segment the round actually travelled.
  warnBystanders(from,end){
    startleAnimals(this,from,end)
    const dx=end.x-from.x,dd=end.d-from.d
    const length=dx*dx+dd*dd
    if(!length) return
    const y=from===this.p?from.y:rifleHeight
    const nearby=a=>{
      if(a.side || !a.hp || a.hidden || a.down || a.seated) return
      const x=a.x-from.x,d=a.d-from.d
      const t=(x*dx+d*dd)/length
      if(t<=0 || t>1 || (x*dd-d*dx)**2>1.15**2*length) return
      const height=y+t*(end.y-y+this.field.rise(from,end))
      const h=height-this.field.rise(from,a)
      if(h>heightOf(a)+.65) return
      const pass=point(from.x+t*dx,from.d+t*dd)
      if(this.field.visible(pass,a,height-this.field.rise(from,pass),Math.min(h,heightOf(a)))) duck(a,this.clock)
    }
    this.people.forEach(nearby)
    this.locals?.forEach(nearby)
  }
  fire(){
    const p=this.p, spec=props[this.kind]
    if(!spec||p.cooldown>0||this.reload||this.swap||this.occupied||p.hp<=0) return
    // A tapped trigger stays buffered while the stock comes up from a sprint.
    if(p.sprint>.2) return
    if(!this.ammo[this.kind]) return this.refill()
    this.buffered=0
    const pitch=p.pitch+p.sightLift,yaw=p.yaw+p.sightDrift
    const vx=Math.sin(yaw)*Math.cos(pitch),vd=Math.cos(yaw)*Math.cos(pitch),vy=Math.sin(pitch)
    const max=vy<0 && !this.field.elevation?Math.min(90,-p.y/vy):90
    const impact={surface:this.index===2?'stone':'soil'}
    const obstruction=this.field.ray(p.x,p.d,p.y,vx,vd,vy,max,0,impact)
    let range=obstruction, hit, contact, direct=false, headshot=false
    for(const a of this.alive){
      if(a.hidden) continue
      const rise=this.field.rise(p,a)
      const head=headContact(a,p,vx,vd,vy,rise)
      if(head>0 && head<(direct?range:obstruction)){
        hit=a
        range=head
        contact={x:p.x+vx*head,d:p.d+vd*head,y:p.y+vy*head-rise}
        direct=true
        headshot=true
        continue
      }
      const t=((a.x-p.x)*vx+(a.d-p.d)*vd)/(vx*vx+vd*vd)
      const h=p.y+vy*t-rise
      if(t<=0||t>obstruction||h<0) continue
      const dx=p.x+vx*t-a.x,dd=p.d+vd*t-a.d
      const offset=Math.hypot(dx,dd)
      const top=a.headOffset?a.headOffset.y+.135:heightOf(a)
      const radius=h>top-.22?.12:.21
      // A sighted Veteran shot must intersect the posed head or torso.
      // Keep the wider hip-fire tolerance while the sights come up.
      const veteran=this.difficulty==='veteran'
      const story=this.difficulty==='story'
      const tolerance=(veteran?.22:story?.5:.4)+Math.min(.22,t*.007)
      const aim=story?0:clamp(p.aim/.95,0,1)
      const margin=(tolerance-radius)*(1-aim*(veteran?1:.75))
      if(offset>radius+margin || h>top+.055*(1-aim)) continue
      if(veteran && aim===1 && h>top-.22) continue
      // A nearer soldier beside the sights must not steal a direct hit.
      const onBody=h<=top-.22 && offset<=.21
      if(direct && !onBody || direct===onBody && t>=range) continue
      const scale=offset>radius?radius/offset:1
      const point={x:a.x+dx*scale,d:a.d+dd*scale,y:Math.min(top,h)}
      if(this.field.ray(p.x,p.d,p.y,point.x-p.x,point.d-p.d,point.y-p.y+rise,1)<1) continue
      hit=a
      direct=onBody
      headshot=false
      contact=point
      range=t
    }
    const wildlife=animalHit(this,p,p.y,vx,vd,vy,direct?range:obstruction)
    if(wildlife){
      range=wildlife.range
      hit=contact=null
    }
    const end=contact || {x:p.x+vx*range,d:p.d+vd*range,y:p.y+vy*range}
    if(!contact) end.y-=this.field.rise(p,end)
    if(!this.clearShot(vx,vd,vy,range) ||
       (contact && !this.clearShot(end.x-p.x,end.d-p.d,end.y-p.y+this.field.rise(p,end),1))){
      this.holdFireUntil=this.clock+.35
      return
    }
    this.holdFireUntil=0
    this.ammo[this.kind]--
    p.cooldown=spec.delay
    p.fire=1
    p.shotAt=this.clock
    p.shotOrigin=point(p.x,p.d)
    p.shotRay={x:p.x,d:p.d,y:p.y,vx,vd,vy,range}
    p.shotKind=this.kind
    this.shots++
    const brace=1-.29*p.aim-.16*p.crouch-.21*p.cover*p.aim
    p.brace=brace
    this.kick=0
    p.shotEnd=point(end.x,end.d)
    this.warnBystanders(p,end)
    this.suppressAlong(end,hit)
    this.emit(this.kind==='long'?'shot':'pistol',p,end)
    const flight=range/(this.kind==='long'?720:330)
    if(wildlife){
      fellAnimal(this,wildlife.animal,end,flight)
    }else if(hit){
      this.hits++
      end.flight=flight
      this.damage(hit,headshot?props.long.damage:spec.damage,end,p)
      this.emit('hit',hit,{flight})
      if(!hit.hp || hit.downed) this.emit('resolve',hit,{flight})
    } else if(range<90){
      impact.flight=flight
      this.sceneryHit(end,impact)
    }
    if(!this.ammo[this.kind] && this.index===2 && !this.alive.length) p.cooldown=.5
  }
  suppressAlong(end,hit){
    const {field,p}=this
    const dx=end.x-p.x,dd=end.d-p.d
    const length=dx*dx+dd*dd
    if(!length) return
    const dy=end.y+field.rise(p,end)-p.y
    for(const a of this.alive){
      if(!a.mind && !a.held || a===hit || a.hidden) continue
      const t=((a.x-p.x)*dx+(a.d-p.d)*dd)/length
      if(t<=0 || t>=1) continue
      const x=p.x+dx*t,d=p.d+dd*t
      const lateral=(a.x-x)**2+(a.d-d)**2
      if(lateral>=1.6**2) continue
      const height=p.y+dy*t
      const chest=rifleHeight-chestDrop(a)
      const miss=Math.sqrt(lateral+(height-field.rise(p,a)-chest)**2)
      if(miss>=1.6) continue
      const pass=point(x,d)
      if(!field.visible(pass,a,height-field.rise(p,pass),chest)) continue
      if(a.held) rouse(this,a,p)
      if(!a.mind) continue
      a.mind.pressure=Math.min(1,a.mind.pressure+.77*(1-miss/2.6))
      underFire(this,a,p)
      a.mind.stepAt=this.clock
    }
  }
  // Rounds from either side land here, so an enemy volley chews through the
  // same fence, lamp or cart wheel as the player's rifle.
  // One rifle round. On Resistance a fifth hit in the open ends the run,
  // so crossing a watched road without cover or smoke is a real decision.
  get rifleWound(){return this.index===2?12:this.difficulty==='veteran'?25:20}
  sceneryHit(end,impact,shooter=this.p){
    this.emit('impact',end,impact)
    const thing=impact.block?.thing
    if(thing) strike(this,thing,end,impact,shooter)
  }
  damage(a,amount,at=a,shooter) {
    // Straw doesn't bleed.
    if(a.dummy){
      a.holes=(a.holes||0)+1
      this.emit('cloth',a)
      return
    }
    // Something he is lying behind took it.
    if(a===this.p && this.ops?.spare?.(shooter)) return
    if(a===this.p && this.difficulty==='story') amount*=.58
    if(a.downed) return hitAgain(this,a,amount)
    const head=at!==a && at.y>(a.headOffset?a.headOffset.y-.09:heightOf(a)-.22)
    const fallen=a!==this.p && a.hp<=amount && falls(this,a,head)
    a.hp=Math.max(fallen?1:0,a.hp-amount)
    if(a===this.p){
      this.sinceHit=0
      this.emit('hurt',at,shooter?{flight:distance(shooter,a)/720}:undefined)
      return
    }
    a.stun=.26
    rouse(this,a,shooter)
    if(a.mind){
      a.mind.pressure=1
      a.mind.stepAt=this.clock
    }
    a.wound=fallen || !a.hp?1:Math.max(a.bandaged?0:a.wound||0,.4)
    if(fallen){
      goDown(this,a)
      this.emit('cry',a,{kind:'down',flight:at.flight})
    }else if(a.hp) this.emit('cry',a,{kind:'hit',flight:at.flight})
    if(shooter){
      const yaw=bearing(shooter,a)
      const lateral=(at.x-a.x)*Math.cos(a.yaw)-(at.d-a.d)*Math.sin(a.yaw)
      a.impact={yaw,side:clamp(lateral*3+Math.sin(yaw-a.yaw),-1,1),height:at.y}
      if(!at.blunt) this.emit('blood',at,a.impact)
    }else this.emit('blood',at)
    if(!a.hp || fallen){
      for(const mate of this.people){
        if(!mate.hp || !mate.mind || mate.side!==a.side || distance(a,mate)>5) continue
        mate.mind.pressure=Math.min(1,mate.mind.pressure+.52)
        mate.mind.stepAt=this.clock+.16*mate.mind.tempo
      }
    }
    if(!a.hp){
      this.emit('fall',a,{flight:at.flight})
      // A man shot through the head makes no sound, whoever fired.
      this.emit('cry',a,{kind:head?'instant':'death',flight:at.flight})
      a.marked=true
      if(a.side>0) closeUp(this,a)
    }
  }
  // Someone has reached a downed companion, or the shooting is long over.
  revive(a,hp){bandage(a,hp)}
  walk(a,dest,speed,dt){
    if(distance(a,dest)<.18) return
    if(!a.waypoint||a.pathTime<this.clock||distance(a,a.waypoint)<.24){
      a.waypoint=this.field.route(a,dest)
      a.pathTime=this.clock+.28
    }
    // No way out of where he stands: he has a shoulder a hair's breadth in a wall.
    if(a.waypoint===a) this.field.shed(a,.05)
    const yaw=bearing(a,a.waypoint)
    a.yaw=yaw
    a.walk=1
    const stride=Math.min(speed*dt,distance(a,a.waypoint))
    this.field.move(a,Math.sin(yaw)*stride,Math.cos(yaw)*stride)
  }
  playerHitChance(range){
    const base=this.p.sprint>.5?.21:this.p.crouch>.5?.26:.39
    return this.index<4?base:base*Math.min(1,10/range)
  }
  get exposedAtCover(){
    return this.atCover && this.people.some(a=>a.hp && a.target===this.p &&
      !a.hidden && this.field.exposedPlayer(a,this.p))
  }
  ai(a,dt) {
    if(a.stun>0 || a.hidden) return
    if(a.side<0 && a.mind?.skill && this.index>=4 && !a.retreating && !a.yielded && (considerLob(this,a) || considerRush(this,a))) return
    const ready=maneuver(this,a,dt)
    if(lowers(this,a)) return void (a.aim=Math.min(a.aim,.12))
    if(!ready || a.cooldown>0) return
    // Keep mission light and pursuit modifiers as sight calibration.
    let calibration=1
    if(a.target===this.p){
      const range=distance(a,this.p)
      const baseline=Battle.prototype.playerHitChance.call(this,range)
      const adjusted=this.playerHitChance(range,a)
      calibration=adjusted>=1?Infinity:Math.sqrt(adjusted/baseline)
    }
    fireRifle(this,a,calibration)
  }
  vaultStep(dt,crouch){
    const {p,vault}=this
    vault.time+=dt
    const t=Math.min(1,vault.time/vault.duration)
    p.x=vault.from.x+(vault.to.x-vault.from.x)*t
    p.d=vault.from.d+(vault.to.d-vault.from.d)*t
    const arc=4*t*(1-t)
    p.jump=.98*arc*(.52+.48*arc)
    // The guard and the camera use the same eye height throughout the
    // arc. Unfold from cover on takeoff and tuck into a crouched landing.
    p.crouch+=(Number(crouch)-p.crouch)*(1-Math.exp(-dt*11))
    const rise=Math.max(0,1-2*t)
    const fall=Math.max(0,2*t-1)
    p.y=1.57+p.jump+(vault.eye-1.57)*rise*rise*(3-2*rise)-.56*p.crouch*fall*fall*(3-2*fall)
    p.walk=0
    p.sprint=0
    if(t===1){
      p.landing=1
      this.vault=null
      this.emit(this.index===2?'stone':'step')
    }
  }
  vaultLanding(angle){
    // Allow one extra stride of lead time at full sprint in the timed relay.
    const approach=this.front?.relay && this.p.speed>4.6?8:0
    const landing=this.field.vaultLanding(this.p,angle,approach)
    if(!landing) return null
    // Whoever runs ahead of him will be gone by the time he lands.
    const occupied=a=>a.hp&&!a.hidden&&!a.ahead&&distance(a,landing)<.85
    if(this.people.some(occupied)||this.locals?.some(occupied)) return null
    return landing
  }
  facingCover(){
    const p=this.p
    const x=Math.sin(p.yaw),d=Math.cos(p.yaw)
    const reach=1.15
    // A crouched player can tuck below a crate and sight over its rim.
    // Require a clear upper ray so tall stacks never trigger a peek.
    return this.field.ray(p.x,p.d,.77,x,d,0,reach)<reach &&
      this.field.ray(p.x,p.d,1.17,x,d,0,reach)===reach
  }
  movePlayer(dt,input){
    const p=this.p
    const moving=Math.hypot(input.forward,input.right)
    const angle=p.yaw+Math.atan2(input.right,input.forward)
    const helping=this.treating
    const jumpPressed=input.jump&&!this.jumpHeld&&!this.locked&&!helping&&!this.hauling
    this.jumpHeld=input.jump
    if(jumpPressed && !p.jump && !p.slide && !input.crouch){
      const to=this.vaultLanding(angle)
      if(to){
        this.vault={from:point(p.x,p.d),to,eye:p.y,time:0,duration:.26+distance(p,to)/8}
        this.atCover=false
        p.cover=0
        this.lastDirection=angle
        this.emit('wood')
      }
    }
    if(this.vault){
      this.wasCrouched=input.crouch
      return this.vaultStep(dt,!!input.crouch)
    }
    if(input.crouch && !helping && !this.wasCrouched && p.sprint>.8 && !p.jump && p.speed>4.6 && moving){
      p.slide=.55
      this.slideAngle=this.lastDirection??angle
      this.emit('soil')
    }
    this.wasCrouched=input.crouch
    if(this.locked) p.speed=p.slide=0
    p.slide=Math.max(0,p.slide-dt)
    const low=!this.hauling && !!(input.crouch||p.slide||helping)
    const shooting=props[this.kind] && (input.fire || this.buffered>0)
    // Running is something the legs do. Leaning on a wall with the keys held
    // is an intention, and nobody should see, hear or aim at a sprint.
    const running=!!input.run&&!this.hauling&&!input.aim&&!shooting&&!low&&moving>0&&!this.stalled
    const smooth=1-Math.exp(-dt*14)
    p.sprint+=(Number(running)-p.sprint)*(running?1-Math.exp(-dt*9):smooth)
    // Accelerate into a slide instead of dropping the head on the first tick.
    const crouchRate=p.slide?Math.min(21,3+200*(.55-p.slide-dt*.5)):11
    p.crouch+=(Number(low)-p.crouch)*(1-Math.exp(-dt*crouchRate))
    // A man's weight on your shoulder sets the pace, whatever the keys say.
    const speed=!moving?0:this.hauling?this.haulSpeed:
      (3.25+(2.65+(this.sprintBonus||0))*p.sprint-1.6*p.crouch-1.1*p.aim)*(input.pace??1)*(this.burden??1)
    // Blend horizontal velocity so a strafe reversal passes through a
    // weight transfer. Keep mouse aim and the direction of a vault direct.
    const airborne=p.jump>0
    if(moving){
      const turn=angle-(this.lastDirection??angle)
      // A turn in the air can trim the landing, but looking back doesn't
      // reverse the momentum of a running jump.
      const response=airborne?.58:15+9*(1-Math.cos(turn))
      const ease=1-Math.exp(-dt*response)
      const forward=speed*ease+p.speed*(1-ease)*Math.cos(turn)
      const lateral=-p.speed*(1-ease)*Math.sin(turn)
      this.lastDirection=angle+Math.atan2(lateral,forward)
      p.speed=Math.hypot(forward,lateral)
    }else if(!airborne) p.speed*=Math.exp(-dt*24)
    if(p.speed<.04) p.speed=0
    if(jumpPressed&&!airborne&&!low) p.vy=4.1
    const gravity=16
    p.jump=Math.max(0,p.jump+dt*(p.vy-.5*gravity*dt))
    p.vy-=dt*gravity
    p.landing*=Math.exp(-dt*9)
    if(!p.jump){
      if(airborne){
        p.landing=1
        this.emit(this.index===2?'stone':'step')
      }
      p.vy=0
    }
    const yaw=p.slide?this.slideAngle:this.lastDirection
    const stride=dt*(p.slide?1.75+8*p.slide:p.speed)
    const {x,d}=p
    const slopeScale=stride?this.field.move(p,Math.sin(yaw)*stride,Math.cos(yaw)*stride,moving?.3:0):1
    this.strideFrom={x,d,t:this.clock-dt,scale:slopeScale}
    this.atCover=low && !p.slide && !p.jump && !!props[this.kind] && this.facingCover()
    p.cover+=(Number(this.atCover)-p.cover)*smooth
    p.y=1.57-.56*p.crouch+p.jump+p.cover*p.crouch*(.51*p.aim-.26)
    const travel=Math.hypot(p.x-x,p.d-d)
    this.stalled=!airborne && moving>0 && travel<stride*slopeScale*.3
    if(travel<stride*slopeScale-.0001){
      // Lose the component that hit the obstacle, including on a glancing
      // slide. Don't store up speed to launch out of a wall on the next tick.
      if(travel>0) this.lastDirection=Math.atan2(p.x-x,p.d-d)
      // The next move applies the slope again to this base velocity.
      p.speed=travel/(dt*slopeScale)
      p.slide=0
    }
    // Bank with actual lateral travel. Braking against a wall, crossing a
    // diagonal, and pushing off in the opposite direction carry different
    // weight even when the same strafe key stays down.
    const lateral=(p.x-x)*Math.cos(p.yaw)-(p.d-d)*Math.sin(p.yaw)
    const across=travel>0 && !p.slide?lateral/Math.max(travel,dt*2.4):0
    p.lean+=(across-p.lean)*(1-Math.exp(-dt*11))
    const stepping=travel>dt*.25&&!p.jump&&!p.slide
    const gait=stepping?Math.min(1,travel/(dt*2.65)):0
    p.walk+=(gait-p.walk)*smooth
    if(!stepping) return
    const fraction=travel/(1.13+.45*p.sprint-.35*p.crouch-.13*across*across)
    p.pace+=fraction*Math.PI
    this.steps-=fraction
    if(this.steps<=0){
      this.steps+=1
      this.emit(this.index===2?'stone':this.inHouse?'wood':'step')
    }
  }
  // Advance breathing on the simulation clock. The camera and shot use
  // the same small deviations, so steadying the sights steadies the shot.
  steadyAim(dt,still){
    const p=this.p
    const exertion=Math.max(p.sprint*p.walk,clamp(1-p.hp/65,0,1))
    p.effort+=(exertion-p.effort)*(1-Math.exp(-dt*(exertion>p.effort?1.8:.57)))
    if(!this.airless) p.breath+=dt*(2.19+2.46*p.effort)
    const weight=still?0:p.aim*(1-.36*p.crouch-.3*p.cover)*(this.kind==='long'?1:1.25)*(1-.94*this.steady)
    // The chest lifts the sights and the arms let them wander.
    const rise=.0016+.0034*p.effort,wander=Math.sin(.41*p.breath+1.3)
    p.sightLift=weight*(rise*(Math.sin(p.breath)+.3*wander)-.002*p.walk*Math.cos(2*p.pace))
    p.sightDrift=weight*(.7*rise*(Math.sin(.67*p.breath)-.4*wander)+.0016*p.walk*Math.sin(p.pace))
  }
  tick(dt,input){
    const p=this.p
    this.clock+=dt
    if(this.flanker){
      const a=this.flanker
      const post=a.command
      if(!post?.target?.hp || post.target.hidden || !a.hp || a.down || a.hidden || a.shelter || this.clock>=post.until){
        if(post?.target) a.command=null
        this.flanker=null
      }else if(!post.arrived && distance(a,post)<1.5){
        post.arrived=true
        this.orderStatus='Rifle in position · Push now'
        this.orderUntil=this.clock+1.6
      }
    }
    if(this.ordered && (!this.ordered.hp || this.clock>=this.fireUntil)){
      if(!this.ordered.hp){
        this.orderStatus='Target down'
        this.orderUntil=this.clock+.65
      }
      this.ordered=null
    }
    this.sinceHit+=dt
    const recoverAfter=this.difficulty==='story'?2.5:this.difficulty==='veteran'?6:4.4
    if(!this.iron && this.sinceHit>recoverAfter && !this.pursuit && this.clock>=(this.recoverAt||0)){
      p.hp=Math.min(100,p.hp+dt*12)
    }
    p.cooldown-=dt
    p.fire=Math.max(0,p.fire-dt*5)
    // Sample the impulse on the shot clock. A short rise, shoulder catch
    // and damped return leave the mouse angles and the next shot exact.
    if(p.shotAt!=null){
      const rifle=p.shotKind==='long'
      const age=(this.clock-p.shotAt)/(rifle?.34:.21)
      this.kick=age>=1?0:p.brace*(rifle?.052:.029)*
        (1-Math.exp(-age*27))*(1-age)**3*Math.cos(age*3.9)
    }
    const smooth=1-Math.exp(-dt*14)
    // Let the stock trail a fast turn, then settle back onto the sight line.
    const turn=p.yaw-(this.lastYaw??p.yaw)
    const tilt=p.pitch-(this.lastPitch??p.pitch)
    this.lastYaw=p.yaw
    this.lastPitch=p.pitch
    const settle=Math.exp(-dt*(this.kind==='long'?13:18))
    p.turnLag=clamp(p.turnLag*settle+Math.atan2(Math.sin(turn),Math.cos(turn)),-.16,.16)
    p.pitchLag=clamp(p.pitchLag*settle+tilt,-.12,.12)
    p.aim+=(Number(!!input.aim&&!this.reload&&!this.swap&&!this.occupied&&!!props[this.kind])-p.aim)*smooth
    if(!this.manning || !sitAtGun(this,dt,input)) this.movePlayer(dt,input)
    this.steadyAim(dt,input.still)
    // Resume the interrupted motion when the hands return to the weapon.
    if(this.swap && !this.occupied){
      this.swap=Math.max(0,this.swap-dt*2)
      if(this.swap<.5) this.kind=this.next
    }
    // Whoever put the rifle down for something heavier stopped loading it.
    if(!props[this.kind]) this.reload=0
    if(this.reload && !this.occupied){
      this.reload+=dt/props[this.kind].duration
      if(this.reload>=1){
        const missing=props[this.kind].capacity-this.ammo[this.kind]
        const rounds=this.reserve?Math.min(missing,this.reserve[this.kind]):missing
        if(this.reserve) this.reserve[this.kind]-=rounds
        this.ammo[this.kind]+=rounds
        this.reload=0
      }
    }
    if(props[this.kind]&&!this.ammo[this.kind]&&p.cooldown<=0) this.refill()
    if(input.fire || this.buffered>0) this.fire()
    this.buffered=Math.max(0,this.buffered-dt)
    this.elapsed+=dt
    if(this.pending && this.reinforcing(dt)) this.spawn()
    handleGrenade(this,input)
    blowTick(this)
    shovesTick(this,dt)
    stayPut(this,p)
    grenadesTick(this,dt)
    gunsTick(this,dt,input)
    attention(this,this.people,dt)
    dress(this,dt,input)
    losingHeart(this,findCover)
    for(const a of this.people) {
      a.fire=Math.max(0,a.fire-dt*6)
      a.cooldown-=dt
      a.stun-=dt
      a.walk=0
      a.aim=0
      if(!a.hp) {
        if(a.side && a.down<1) stagger(this,a,dt)
        a.down=Math.min(1,a.down+dt*1.8)
      }else if(a.downed) lie(this,a,dt)
      // Done with fighting, but not left behind: in the mountains he goes on
      // with the others when they are sent on, and only sits down between.
      else if(a.spent && this.mountain && !a.down && (a.dest || a.path?.length)) a.seated=false,this.ai(a,dt)
      else if(a.spent || a.mending && !this.rescue?.holds(a)) limp(this,a,dt)
      else if(a.rising){
        a.down=Math.max(0,a.down-dt*.9)
        a.rising=a.down>0
      }else if(a.dodge && dodge(this,a,dt) || a.gun && serve(this,a,dt) || a.lob && lobbing(this,a) || a.rush && rushing(this,a,dt)) continue
      else if(a.side){
        stayPut(this,a)
        this.ai(a,dt)
      }
      else if(a.post) continue
      // Whoever has reached shelter in a standalone front stays sat down there.
      else if(!this.ops && !(this.front && a.seated) && (takeFright(this,a,dt) || manners(this,a,dt))) continue
      else if(a.dest && distance(a,a.dest)>=.18){
        a.station=null
        this.walk(a,a.dest,a.speed||1.8,dt)
      }else{
        if(a.dest && ((a.role==='enemy' && this.panic===undefined) ||
          (this.front?.prop==='dispatch' && a.signalAt!=null))) a.dest=null
        if(a.watch && distance(a,p)<6) a.yaw=bearing(a,p)
        if(a.personality) onDuty(this,a,dt)
      }
    }
  }
}
