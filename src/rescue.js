import {bearing,clamp,distance,point} from './field.js'
import {routePastPlayer} from './attention.js'

// Two men caught in the open: one hit in the thigh, the other refusing to
// leave him. They are saved by being moved, metre by metre, by whoever has
// hold of him. Nothing here checks how close the player is standing.
//
// state: 'dragging' into cover at the start, 'pinned' behind the cart,
// 'moving' toward safety, 'safe' off the road, 'home' beside the fire,
// 'lost' once he has bled out.
const speeds={drag:1.12,carry:2.35}
const bleeding={story:.62,resistance:1.02,veteran:1.4}
const bodyLength=1.35

// The body follows whoever has it by the collar.
export function trail(field,carrier,wounded){
  const gap=distance(carrier,wounded)
  if(gap<bodyLength) return
  // Whoever got ahead of him takes up the slack first. He is hauled, not thrown.
  const scale=Math.min(gap-bodyLength,.14)/gap
  field.move(wounded,(carrier.x-wounded.x)*scale,(carrier.d-wounded.d)*scale,.2)
  if(distance(carrier,wounded)>bodyLength+.5){
    // A corner has caught his boots. Follow the carrier's own footsteps.
    const way=field.route(wounded,carrier)
    const angle=bearing(wounded,way)
    field.move(wounded,Math.sin(angle)*.05,Math.cos(angle)*.05,.3)
  }
  wounded.yaw=bearing(carrier,wounded)
}

export class Rescue {
  constructor(game,{carrier,wounded,shelter,saved}){
    Object.assign(this,{game,carrier,wounded,shelter})
    this.helper=null
    this.state='dragging'
    this.blood=100
    this.path=shelter.approach.map(p=>({...p}))
    this.heatAt=-9
    this.lookedAt=0
    this.drawn=0
    this.lift=0
    this.ducking=0
    if(saved) this.load(saved)
    this.pose()
  }
  get people(){return [this.carrier,this.wounded]}
  // Whether his friend still has the use of his hands.
  get hand(){return this.carrier.hp>0 && !this.carrier.downed}
  get unresolved(){return ['dragging','pinned','moving'].includes(this.state)}
  // Whose legs and hands belong to this, and not to the fighting AI.
  holds(a){
    if(a===this.wounded || a===this.helper) return true
    return a===this.carrier && !(this.state==='home' && this.game.clock-this.homeAt>2.5)
  }
  get chest(){
    const {wounded:w}=this
    return w.carriedBy?w:point(w.x-.98*Math.sin(w.yaw),w.d-.98*Math.cos(w.yaw))
  }
  get condition(){
    return this.blood>62?'bleeding':this.blood>30?'getting weak':'fading fast'
  }
  // The player can take the free arm wherever the two of them happen to be.
  get reachable(){
    const {game,wounded,carrier}=this,{p}=game
    if(!this.unresolved || !wounded.hp || game.hauling || p.jump || p.slide || game.vault || this.helper?.carrying) return false
    const body=this.chest
    return distance(p,body)<1.75 && Math.cos(bearing(p,body)-p.yaw)>.05 && game.field.visible(p,body,p.y,.4)
  }
  // Any round that lands or passes close enough makes them drop.
  pass(from,end){
    for(const a of this.people){
      const dx=end.x-from.x,dd=end.d-from.d,length=dx*dx+dd*dd||1
      const t=clamp(((a.x-from.x)*dx+(a.d-from.d)*dd)/length,0,1)
      if(Math.hypot(from.x+dx*t-a.x,from.d+dd*t-a.d)<1.5) this.heatAt=this.game.clock
    }
  }
  take(){
    const {game,wounded,carrier}=this
    this.dismiss()
    game.hauling=wounded
    wounded.carriedBy=this.hand?[game.p,carrier]:[game.p]
    carrier.dragging=null
    if(this.hand) Object.assign(carrier,{carrying:wounded,carrySide:-1})
    wounded.draggedBy=null
    this.state='moving'
    game.emit('lift',wounded)
  }
  release(){
    const {game,wounded,carrier}=this
    if(!game.hauling) return
    game.hauling=null
    this.setDown()
    if(this.unresolved) this.state=this.sheltered(wounded)?'moving':'pinned'
    Object.assign(carrier,{carrying:null})
    game.emit('lower',wounded)
  }
  setDown(){
    const {wounded,carrier}=this
    wounded.carriedBy=null
    // He is laid back with his head toward whoever still has him.
    wounded.yaw=distance(carrier,wounded)>.2?bearing(carrier,wounded):wounded.yaw
  }
  dismiss(){
    if(!this.helper) return
    Object.assign(this.helper,{carrying:null,waypoint:null})
    if(this.wounded.carriedBy?.includes(this.helper)) this.setDown()
    this.carrier.carrying=null
    this.helper=null
  }
  sheltered(a){return this.shelter.covered(a)}
  // The way out follows the open gate as soon as there is one.
  plan(){
    const {shelter,game}=this
    const route=shelter.exits(game,this.wounded)
    this.path=route.map(p=>({...p}))
  }
  // Are the rifles that were on the cart now on the player? Standing at the
  // tents and being shot at doesn't count. Somebody has to pick the fight.
  attention(dt){
    const {game}=this
    const busy=game.p.d>10 || game.clock-(game.p.shotAt??-99)<9
    let awake=0,away=0
    for(const a of game.alive){
      if(a.unit!=='picket' || a.retreating) continue
      awake++
      if(busy && a.target===game.p) away++
    }
    const free=!awake || away/awake>=.6
    this.drawn=clamp(this.drawn+(free?dt:-dt*1.5),0,4)
  }
  update(dt){
    const {game,carrier,wounded}=this
    if(this.state==='home' || this.state==='lost') return this.after(dt)
    if(!this.hand && carrier.dragging!==null){
      // With nobody holding the wound he has very little time.
      if(game.hauling) this.release()
      this.dismiss()
      Object.assign(carrier,{dragging:null,carrying:null})
      wounded.draggedBy=null
    }
    const rate=(bleeding[game.difficulty]??bleeding.resistance)*(this.hand?1:2.4)*(this.state==='safe'?.25:1)
    this.blood=Math.max(0,this.blood-rate*dt)
    if(!this.blood){
      if(game.hauling) this.release()
      this.dismiss()
      wounded.hp=0
      wounded.down=1
      carrier.dragging=null
      this.state='lost'
      this.lostAt=game.clock
      game.emit('grief',wounded)
      return
    }
    if(game.hauling) this.carryWithPlayer(dt)
    else if(this.helper) this.carryWithHelper(dt)
    else if(this.hand) this.alone(dt)
    if(this.unresolved && this.sheltered(wounded) && this.state!=='dragging'){
      this.state='safe'
      this.savedBy=game.hauling?'player':this.helper?'squad':'gate'
      game.emit('rescued',wounded)
    }
    if(this.state==='safe' && distance(wounded,this.shelter.bed)<1.3){
      if(game.hauling) this.release()
      this.dismiss()
      this.state='home'
      this.homeAt=game.clock
      // He is bandaged where they put him down.
      Object.assign(wounded,{draggedBy:null,carriedBy:null,bandaged:true})
      Object.assign(carrier,{dragging:null,ducking:0,duck:0,waypoint:null})
      game.emit('settled',wounded)
    }
    this.pose()
  }
  alone(dt){
    const {game,carrier,wounded}=this
    const {clock}=game
    // Left behind on the way, he runs to catch up before he takes hold again.
    if(distance(carrier,wounded)>2.2){
      game.walk(carrier,wounded,4.6,dt)
      return
    }
    carrier.dragging=wounded
    wounded.draggedBy=carrier
    if(this.state==='dragging'){
      if(this.follow(speeds.drag*1.25,dt)){
        this.state='pinned'
        this.pinnedAt=clock
      }
      return
    }
    const quiet=clock-this.heatAt
    if(this.state==='pinned'){
      this.attention(dt)
      this.duck(1,dt)
      if(clock<this.lookedAt) return
      this.lookedAt=clock+.35
      this.plan()
      // Three metres to an open gate is worth a dash between shots. The
      // long way home needs somebody else to be holding their attention.
      const near=this.shelter.close(game)
      const open=game.things.cart.state==='broken'
      if(quiet>(near?.7:open?.4:1.6) && (near || !game.road?.threatened && (open || this.drawn>=2.2 && !game.lee.hp))) this.state='moving'
      return
    }
    // A close round puts him over the boy for a moment, then on again.
    const hit=quiet<.75 && !this.sheltered(carrier)
    this.duck(hit?1:.25,dt)
    if(hit){
      if(!this.exposedFor) this.exposedFor=0
      this.exposedFor+=dt
      if(this.exposedFor>4 && this.shelter.covered(this.shelter.cartSide(carrier))) this.exposedFor=0
      return
    }
    if(!this.path.length) this.plan()
    this.follow(speeds.drag*(this.sheltered(wounded)?1.25:1),dt)
  }
  duck(value,dt){
    const a=this.carrier
    this.ducking+=(value-this.ducking)*(1-Math.exp(-dt*9))
    a.ducking=this.ducking
    a.duck=this.ducking*.96
  }
  // Walk the carrier along the path and let the body trail behind him.
  follow(speed,dt){
    const {game,carrier}=this
    const goal=this.path[0]
    if(!goal) return true
    const last=this.path.length===1
    // Someone standing on the next mark has only covered it, not closed it.
    const blocked=!last && distance(game.p,goal)<1
    if(distance(carrier,goal)<(last?.3:blocked?1.8:.55)){
      this.path.shift()
      carrier.waypoint=null
      return !this.path.length
    }
    const x=carrier.x,d=carrier.d
    routePastPlayer(game,carrier,goal)
    game.walk(carrier,goal,speed,dt)
    carrier.walk=distance(carrier,point(x,d))/dt
    this.trail()
    return false
  }
  trail(){trail(this.game.field,this.carrier,this.wounded)}
  carryWithPlayer(dt){
    const {game,carrier,wounded}=this,{p,field}=game
    this.duck(0,dt)
    this.state=this.state==='safe'?'safe':'moving'
    // He hangs on the player's left shoulder with his friend beyond him.
    // Through a gap for two the friend falls in behind.
    const side=(gap,back)=>point(p.x-gap*Math.cos(p.yaw)-back*Math.sin(p.yaw),p.d+gap*Math.sin(p.yaw)-back*Math.cos(p.yaw))
    const place=(a,spots,speed)=>{
      const spot=spots.find(s=>field.open(s.x,s.d,.3) && field.visible(p,s,.25,.25,.2))??spots.at(-1)
      const gap=distance(a,spot)
      if(gap<.02) return
      const step=Math.min(gap,Math.max(speed,p.speed*1.5)*dt)
      const angle=bearing(a,spot)
      const x=a.x,d=a.d
      a.x+=Math.sin(angle)*step
      a.d+=Math.cos(angle)*step
      // A body hanging on two shoulders brushes past a corner that would stop
      // a man walking on his own. Never let one snag and tear the pair apart.
      if(!field.open(a.x,a.d,.16) && gap<.9){a.x=x;a.d=d;field.move(a,Math.sin(angle)*step,Math.cos(angle)*step,.3)}
    }
    place(wounded,[side(.5,.1),side(.34,.34),side(.05,.6)],3.4)
    if(this.hand) place(carrier,[side(1.02,.16),side(.55,.85),side(.1,1.25)],3.6)
    for(const a of [wounded,carrier]){
      if(!a.hp || a.downed) continue
      a.yaw=p.yaw
      a.walk=p.speed
    }
    if(distance(p,wounded)>2.2) this.release()
  }
  // Someone from the squad runs out to take the other arm.
  send(helper){
    const {game,wounded,state}=this
    if(this.helper || game.hauling || !wounded.hp || !['pinned','moving','safe'].includes(state)) return false
    this.helper=helper
    helper.waypoint=null
    helper.carrying=null
    this.helperSince=this.game.clock
    return true
  }
  carryWithHelper(dt){
    const {game,helper,carrier,wounded}=this
    if(!helper.hp || helper.downed){
      this.dismiss()
      return
    }
    if(!helper.carrying){
      if(this.hand){
        carrier.dragging=wounded
        wounded.draggedBy=carrier
        this.duck(1,dt)
      }
      const body=this.chest
      if(distance(helper,body)>1.05){
        game.walk(helper,body,5.1,dt)
        if(game.clock-this.helperSince>22) this.dismiss()
        return
      }
      helper.carrying=wounded
      helper.carrySide=1
      if(this.hand) Object.assign(carrier,{carrying:wounded,carrySide:-1,dragging:null})
      wounded.draggedBy=null
      wounded.carriedBy=this.hand?[helper,carrier]:[helper]
      this.plan()
      this.state=this.state==='safe'?'safe':'moving'
      game.emit('lift',wounded)
    }
    this.duck(0,dt)
    if(!this.path.length) this.plan()
    const goal=this.path[0]
    const blocked=distance(game.p,goal)<1
    if(distance(wounded,goal)<(blocked?1.8:.6) && this.path.length>1){
      this.path.shift()
      wounded.waypoint=null
      return
    }
    const x=wounded.x,d=wounded.d
    routePastPlayer(game,wounded,this.path[0])
    game.walk(wounded,this.path[0],this.hand?speeds.carry:speeds.carry*.7,dt)
    const speed=distance(wounded,point(x,d))/dt
    const yaw=wounded.yaw
    const abreast=[helper,carrier].map((a,i)=>{
      const side=i?-1:1
      return point(wounded.x+side*.5*Math.cos(yaw)-.06*Math.sin(yaw),wounded.d-side*.5*Math.sin(yaw)-.06*Math.cos(yaw))
    })
    for(const [i,a] of [helper,carrier].entries()){
      if(!a.hp) continue
      const spot=game.field.open(abreast[i].x,abreast[i].d,.2)?abreast[i]:
        point(wounded.x-(.55+.4*i)*Math.sin(yaw),wounded.d-(.55+.4*i)*Math.cos(yaw))
      const gap=distance(a,spot),angle=bearing(a,spot),step=Math.min(gap,4.4*dt)
      a.x+=Math.sin(angle)*step
      a.d+=Math.cos(angle)*step
      a.yaw=yaw
      a.walk=speed
    }
  }
  after(dt){
    const {game,carrier,wounded}=this
    if(this.state==='home'){
      carrier.ducking=0
      this.shelter.settled?.(this,dt)
      return
    }
    if(!this.hand) return
    // He stays with the body until it is quiet, then goes home alone.
    this.duck(1,dt)
    carrier.pose='grieve'
    if(game.clock-this.lostAt<9 || game.clock-this.heatAt<3){
      if(distance(carrier,this.chest)>.75) game.walk(carrier,this.chest,1.4,dt)
      else carrier.yaw=bearing(carrier,this.chest)
      return
    }
    carrier.pose=null
    this.duck(0,dt)
    const goal=this.shelter.vigil
    if(distance(carrier,goal)>.5) game.walk(carrier,goal,1.5,dt)
    else{
      carrier.seated=true
      carrier.yaw=goal.yaw
    }
  }
  pose(){
    const {wounded}=this
    wounded.down=wounded.carriedBy?0:1
    wounded.duck=wounded.carriedBy?.12:this.unresolved?.55:0
    wounded.wound=1
  }
  save(){
    const {state,blood,savedBy}=this
    return {state,blood:Math.round(blood*10)/10,savedBy}
  }
  // Time may have been lost, but a retry never starts beyond saving him.
  load(saved){
    this.state=saved.state
    this.blood=saved.state==='lost'?0:Math.max(35,saved.blood??100)
    this.savedBy=saved.savedBy
    if(this.state==='moving') this.state='pinned'
    if(this.state==='lost') this.lostAt=-99
    if(this.state==='home') this.homeAt=-99
    this.path=[]
    this.pinnedAt=0
    if(this.unresolved || this.state==='safe'){
      this.carrier.dragging=this.wounded
      this.wounded.draggedBy=this.carrier
      if(this.state==='safe') this.plan()
    }
  }
}
