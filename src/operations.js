import {bearing,clamp,distance,point} from './field.js'
import {canSee,routePastPlayer} from './attention.js'
import {meets} from './contacts.js'
import {faced,followSpot} from './company.js'
import {change,place,restoreThings,saveThings} from './objects.js'
import {restoreActor,restorePlayer,saveActor,savePlayer} from './roster.js'
import {sentry} from './sentries.js'
import {inView} from './arrivals.js'
import {takeFright} from './bystanders.js'
import {Household} from './households.js'
import {manners} from './manners.js'
import {Lesson} from './lesson.js'
import {OxCart} from './oxcart.js'
import {workFor} from './handWork.js'

// It takes a second to go dark, and nobody leaves a scene on the last syllable.
const dusk=1.05,breath=1.2

// How to write a chapter that isn't a list of waves.
//
// 1. In story.js give the step `live:true` and an `event`. The step only names it.
// 2. In campaignFights.js map the chapter index to a plan:
//    {version, stages:[old stage → new stage], things(ops), cast(ops,restored), homes:{id:spec},
//     voices:{Speaker:key or ops=>person}, lines:{event:(ops,step)=>lines}, always(ops,dt), beats:{event:beat}}
// 3. A beat is {enter(ops) once, resume(ops) also after a reload, update(ops,dt,input) → true when over,
//    leave(ops), alarm(ops,who), skip(ops) for saves older than the plan}. Each beat starts a checkpoint.
// Everything to remember goes in ops.facts (plain JSON) or on people made with cast()/section(). Never keep a
// clock time in facts, use ops.elapsed(id,dt). Call ops.save() whenever somebody is safe or a door is open.
//   ops.aim(at,label,title,hint)      marker, objective and hint      ops.offer(id,at,label,{time}) → true when E was used
//   ops.talk(lines) ops.chat(id,line) ops.once(id,lines)              ops.send(person,[[x,d],...],pace,{errand})
//   ops.section(unit,spots) ops.breakOff(unit,exit)                   ops.put(id,kind,x,d,{look}) ops.set(id,'open')
//   ops.join(key) single file behind the player                       ops.stealth=true + calm:true,round:[{x,d,yaw,wait}] sentries
//   ops.beside(key,x,d) shoulder to shoulder while talking            ops.lead(key,[[x,d],...]) walks ahead and waits → true at the end
// A beat with from:[x,d,yaw,pitch] opens there after a cut to black that says place:'where'. hour:'dusk'|'night'|'dawn'|null sets the light from then on.
//   ops.cut('Title') → true once the screen is black: return it from update() and the next beat opens it again
//   ops.tell(id,lines) → true when they have finished talking       ops.guide(person,path,pace) walks ahead and waits
//   ops.prop(id,look,x,d,{y,yaw}) small things without collision    ops.write('보배') → true when the name is written
//   ops.seat={x,d,eye} sits the player down                         game.held='bowl' shows what he carries
//     firm: until when he stays, though he is still walking
// Families that leave a house together are in households.js, sentries in sentries.js, drawing in propArt.js.
const extras=['key','unit','calm','post','round','leg','path','pace','hidden','retreating','exit','fled','lantern',
  'emerge','watch','activity','seed','crouched','errand','house','captive','lost','still','watchPoint','loose','clumsy','quietly','escort',
  'guide','still','beside','leaving','pose','holding','eating','onCart','strain','afraid','glad','dummy','staged','chasing','elder','lift','small','name','partnerKey','far','carried','hostage','told','cellD','fixed','freed','guided','keeps','noted','wary','quietly','waitFrom']
// A person who comes up inside a record is only named in it. Written out
// whole, two who look at each other would never come to an end.
const plain=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value,(name,v)=>
  v?.role && v.hp!=null && Number.isFinite(v.x)?name==='face' && v.key!=null?v.key:{x:v.x,d:v.d}:v))
// Down behind something, or up again.
const stoop=({duck=0},low,dt)=>{
  const now=duck+(Number(low)-duck)*(1-Math.exp(-dt*6))
  return low || now>.005?now:0
}

export class Operations {
  constructor(game,plan,saved){
    Object.assign(this,{game,plan})
    this.facts=plain(saved?.facts)??{}
    this.facts.said??={}
    this.facts.time??={}
    this.homes={}
    this.candidates=[]
    this.held=0
    this.goal=null
    this.title=this.hint=''
    this.stealth=false
    // With `scoped` two scenes may both call something 'look'.
    this.scope=''
    this.decor=new Map()
    if(this.facts.cart) this.cart=new OxCart(this,this.facts.cart)
    plan.things?.(this)
    restoreThings(game.field,saved?.things)
    plan.cast?.(this,!!saved)
    if(saved?.people) this.recall(saved.people)
    for(const [id,home] of Object.entries(plan.homes??{})) this.homes[id]=new Household(this,id,home)
    // A checkpoint from before this version knows only how far the story was.
    if(!saved) for(const step of game.chapter.steps.slice(0,game.stage)) plan.beats[step.event]?.skip?.(this)
    if(saved?.player) restorePlayer(game,saved.player,game.difficulty==='veteran'?55:70)
  }
  get p(){return this.game.p}
  get field(){return this.game.field}
  get clock(){return this.game.clock}
  get beat(){return this.plan.beats[this.game.step?.event]}
  // Nobody has seen anything yet, so nobody opens fire before the player does.
  get quiet(){return this.stealth && !this.tension}
  get live(){return !!this.game.step?.live && !this.game.complete}
  get people(){return this.game.people}

  // --- People -------------------------------------------------------------
  who(name){return this.game.tags[name]}
  // Named people exist once. A checkpoint finds them again by key.
  cast(name,role,x,d,props={}){
    const {side=0,...rest}=props
    const spot=rest.hidden||rest.fixed?point(x,d):this.field.nearest(x,d)
    const a=this.who(name)??this.game.add(role,spot.x,spot.d,side)
    this.game.tags[name]=a
    return Object.assign(a,{key:name,story:true,side},spot,rest)
  }
  // Soldiers arrive as a named section and keep that name when they break.
  section(unit,spots,props={}){
    return spots.map(([x,d,yaw=Math.PI],i)=>{
      const spot=this.field.nearest(x,d)
      const a=this.game.add(props.officer===i?'officer':'enemy',spot.x,spot.d,-1)
      const {officer,...rest}=props
      return Object.assign(a,{unit,yaw,rally:point(spot.x,spot.d)},plain(rest))
    })
  }
  every(unit){return this.people.filter(a=>a.unit===unit)}
  standing(unit){return this.people.filter(a=>(!unit||a.unit===unit) && a.side===-1 && a.hp>0 && !a.retreating && !a.fled)}
  get enemies(){return this.standing()}
  get squad(){return this.people.filter(a=>a.side===1 && a.hp && !a.hidden && !a.down)}
  // Walk a list of points. Used by everyone who is going somewhere on purpose.
  send(a,path,pace,props={}){
    if(!a) return
    if(path.length) this.field.stand(point(...path.at(-1)))
    Object.assign(a,{path:path.map(([x,d])=>point(x,d)),dest:null,waypoint:null,still:null,seated:false,headway:null},pace?{pace}:null,props)
  }
  // Somebody showing the way walks ahead, looks back and waits.
  guide(a,path,pace=2.5,props={}){this.send(a,path,pace,{guide:true,...props})}
  // Walk next to the cart: metres to the right of it and ahead of its axle.
  keepUp(a,dt){
    const at=this.cart.beside(...a.beside),gap=distance(a,at)
    a.seated=false
    if(gap>.25) this.game.walk(a,at,clamp(gap*2.4,.4,3.6),dt)
    if(gap<.6) a.yaw+=clamp(Math.atan2(Math.sin(this.cart.yaw-a.yaw),Math.cos(this.cart.yaw-a.yaw)),-dt*3,dt*3)
  }
  // Stand, sit or work somewhere until told otherwise.
  settle(a,x,d,{yaw=a.yaw,...rest}={}){
    Object.assign(a,{path:null,dest:null,waypoint:null,guide:false,still:{x,d,yaw,...rest}})
  }
  stay(a,x,d,yaw){
    Object.assign(a,{guardPoint:point(x,d),path:null,waypoint:null})
    if(yaw!==undefined && a.mind) a.mind.watch=yaw
    if(yaw!==undefined) a.postYaw=yaw
  }
  release(a){Object.assign(a,{guardPoint:null,command:null,path:null,waypoint:null})}
  // Broken men leave the way they came, on foot, and stop counting.
  breakOff(unit,exit){
    const left=this.standing(unit)
    for(const [i,a] of left.entries()){
      const way=exit??a.exit
      Object.assign(a,{retreating:true,calm:false,captive:null,guardPoint:null,waypoint:null,target:null,
        path:way?[point(way.x+(i%3-1)*1.2,way.d+(i%2)*1.4)]:null})
    }
    if(left.length) this.game.emit('signal',left[0])
    return left.length
  }
  recall(records){
    const {game}=this
    for(const record of records){
      const known=record.key && game.tags[record.key]
      if(known){
        const {role,...rest}=record
        // What the record leaves out was over by then, like the seat he had in the first scene.
        for(const name of extras) if(known[name] && record[name]===undefined) known[name]=null
        Object.assign(known,{dest:null,guardPoint:null,path:null,wound:0,hidden:false,seated:false,down:0},rest)
        if(!known.hp) known.down=1
        known.cooldown=2.5+Math.random()*1.5
        continue
      }
      const a=restoreActor(game,record)
      if(a && record.key) game.tags[record.key]=a
    }
  }
  record(){
    const {game}=this
    const people=game.people.map(a=>{
      const record=saveActor(a)
      // Who has spoken, who has gone and who is on whose side must survive too.
      if(a.key===undefined && !a.unit && !a.loose) return null
      for(const name of extras) if(a[name]!=null && a[name]!==false) record[name]=plain(a[name])
      record.side=a.side
      record.hp=Math.ceil(a.hp)
      return record
    }).filter(Boolean)
    return {v:1,facts:plain(this.facts),people,things:saveThings(game.field),player:savePlayer(game)}
  }
  // Bleeding, or with somebody aiming at him from close by, is no place to
  // come back to. It waits until he has got out of it.
  get cornered(){
    const {p,field}=this
    return p.hp<45 && this.tension || this.enemies.some(a=>!a.calm && !a.staged && !a.captive && distance(a,p)<15 && field.visible(a,p,1.5,1))
  }
  save(){
    const {game}=this
    if(game.p.hp<=0 || game.menuBackdrop) return
    this.owed=!!game.kind && this.cornered
    if(this.owed) return
    game.emit('save',game.saved)
    this.savedAt=game.clock
  }

  // --- Objects ------------------------------------------------------------
  put(id,kind,x,d,props={}){
    this.things??={}
    return this.things[id]=place(this.field,{id,kind,x,d,...props})
  }
  thing(id){return this.field.things?.get(id)}
  passable(id){return ['open','broken'].includes(this.thing(id)?.state)}
  set(id,state,cause){
    const thing=this.thing(id)
    return !!thing && change(this.game,thing,state,cause)
  }

  // --- Talking to the player ----------------------------------------------
  once(id,lines){
    id=this.scope+id
    if(this.facts.said[id]) return false
    this.facts.said[id]=1
    if(lines) this.talk(lines)
    return true
  }
  said(id){return !!this.facts.said[this.scope+id]}
  // Banter never talks over a line that matters. Urgent lines clear the way.
  talk(lines,urgent=false){
    const {game}=this
    const list=[lines].flat()
    if(urgent) game.queue.splice(1)
    game.say(list)
    game.walkAndTalk=true
  }
  chat(id,lines){
    if(this.said(id) || this.game.queue.length) return false
    return this.once(id,lines)
  }
  notice(text,seconds=3.2){
    this.game.raceResult=text
    this.game.resultUntil=this.clock+seconds
  }
  // What the HUD, the map and a guide marker read during a live step.
  view(step){
    if(this.seenStep!==step){
      this.seenStep=step
      this.shown=Object.create(step)
    }
    const at=this.goal??this.p
    return Object.assign(this.shown,{title:this.title||step.title,x:at.x,d:at.d})
  }
  voice(speaker){
    const id=this.plan.voices?.[speaker]
    return typeof id==='function'?id(this):this.who(id)
  }
  aim(at,label,title,hint){
    this.goal=at?point(at.x,at.d):null
    if(at && at.hp==null) this.field.stand(at)
    this.mark=this.regard=null
    this.label=label
    if(title!==undefined) this.title=title
    this.hint=hint??''
  }
  // A load on his back or in his arms sets the pace: 1 is none.
  carry(kind,pace){
    this.game.held=kind
    this.burden=pace
  }
  elapsed(id,dt=0){
    id=this.scope+id
    return this.facts.time[id]=(this.facts.time[id]??0)+dt
  }

  // Ask every frame. True on the frame the player has done it.
  // pull: the hold only counts while stepping back. until: let go after this share of
  // it, or it is spoiled (ops.spoiled). hands: what they are seen doing.
  // kneel: how high the work is. He goes down to it and keeps his eyes on it.
  offer(id,at,label,{time=0,reach=1.95,front=.42,height=1,why,cost=0,pull=false,until,hands,kneel}={}){
    if(this.fired===id){
      this.fired=null
      return true
    }
    const {game,p,field}=this
    if(at.hp==null) field.stand(at)
    if(game.complete || p.jump || p.slide || game.vault || at.hidden) return false
    const gap=distance(p,at)
    const facing=gap<.45?1:Math.cos(bearing(p,at)-p.yaw)
    // What he already has hold of comes with him when he steps back.
    if(gap>(pull && this.holding===id?reach+1.4:reach) || facing<front) return false
    // Stop short of the thing itself, but never reach through a wall.
    const near=Math.max(0,1-.75/Math.max(gap,.76))
    const edge=point(p.x+(at.x-p.x)*near,p.d+(at.d-p.d)*near)
    if(!field.visible(p,edge,p.y-.3,height)) return false
    this.candidates.push({id,at,label,time,why,pull,until,hands:hands??(time?workFor(label):undefined),kneel,cost:cost+gap*(1.6-facing)})
    return false
  }
  // How straight the player is looking at something y metres off the ground.
  gaze(at,y=1){
    const {p}=this,pitch=Math.atan2(y-p.y,Math.max(.1,distance(p,at)))
    return Math.cos(pitch)*Math.cos(p.pitch)*Math.cos(bearing(p,at)-p.yaw)+Math.sin(pitch)*Math.sin(p.pitch)
  }
  press(){
    const action=this.game.action
    if(!action?.id || action.time) return false
    if(action.why){
      this.game.orderStatus=action.why
      this.game.orderUntil=this.clock+2
    }else this.fired=action.id
    return true
  }
  resolve(dt,input){
    const {game}=this
    const best=this.candidates.sort((a,b)=>a.cost-b.cost)[0]
    this.candidates=[]
    game.action=best?{id:best.id,title:best.label,time:best.time,why:best.why,at:best.at,pull:best.pull,until:best.until,hands:best.hands,kneel:best.kneel}:null
    if(!input.interact) this.spent=false
    const holding=best?.time && input.interact && !input.fire && !this.spent && !best.why
    if(!holding){
      if(best?.until && best.id===this.holding && this.held>=best.until*best.time){
        this.fired=best.id
        this.spoiled=false
      }
      this.held=0
      this.holding=null
      if(this.active) game.helpTime=0
      this.active=false
      return
    }
    if(this.holding!==best.id) this.held=0
    this.holding=best.id
    this.active=true
    if(!best.pull || input.forward<0) this.held+=dt
    game.helpTime=Math.min(.999,this.held/best.time)
    if(this.held<best.time) return
    this.fired=best.id
    this.spoiled=!!best.until
    this.held=game.helpTime=0
    this.active=false
    this.spent=true
  }

  // --- Quiet scenes -------------------------------------------------------
  cut(title){
    const {game}=this
    if(!game.curtain && game.silence<breath) return false
    game.curtain??={from:game.clock,title}
    if(game.clock-game.curtain.from<=dusk) return false
    this.mend(/\d{4}/.test(title))
    return true
  }
  // Nobody is left lying where the last scene ended, and by the next season
  // a hole has closed.
  mend(season){
    for(const a of this.people) if(a.hp>0 && a.side>=0){
      if(a.downed) this.game.revive(a,60)
      Object.assign(a,{down:0,mending:0,hp:Math.max(a.hp,season?100:60)})
      if(season) Object.assign(a,{wound:0,bandaged:false,limping:0})
    }
  }
  tell(id,lines,urgent){
    if(this.once(id)) this.talk(lines,urgent)
    id=this.scope+id
    this.telling??={}
    if(!this.telling[id]) this.telling[id]=[lines].flat().at(-1)
    return !this.game.queue.includes(this.telling[id])
  }
  // Decoration that belongs to a moment: bowls, tracks, a book on a knee.
  prop(id,look,x,d,more={}){
    const known=this.decor.get(id)
    if(known) return Object.assign(known,{look,x,d},more)
    this.decor.set(id,{look,x,d,y:0,yaw:0,...more})
  }
  unprop(...ids){for(const id of ids) this.decor.delete(id)}
  hitch(at){
    this.facts.cart=null
    return this.cart=new OxCart(this,at)
  }
  // Write somebody's name, stroke by stroke. True once it stands there.
  write(name,strokes,title,more){
    if(this.facts.said['wrote'+name]) return true
    if(this.writing!==name){
      this.writing=name
      this.game.lesson=new Lesson(false,{paths:strokes,title,name,...more})
    }else if(!this.game.lesson){
      this.writing=null
      this.facts.said['wrote'+name]=1
      return true
    }
    return false
  }
  // Nobody else moves the player's feet while he rides, sits or can't see.
  steer(input){
    const {game}=this
    // A plan may slow him down: a child on his back, water to the knee.
    input=this.plan.steer?.(this,input)??input
    // On his knees in the back of a moving cart, but with a rifle.
    if(this.riding && this.armed && !game.curtain && !this.gliding) return {...input,forward:0,right:0,jump:false,run:false}
    if(this.riding || game.curtain || this.gliding) return {...input,forward:0,right:0,jump:false,run:false,crouch:false,fire:false,aim:false}
    if(!this.seat) return this.burden?{...input,run:false,jump:false,pace:(input.pace??1)*this.burden}:input
    if((input.forward||input.right||input.jump) && !this.seat.fixed && !(this.seat.firm>this.game.clock)) this.seat=null
    return {...input,forward:0,right:0,jump:false,run:false,crouch:false}
  }
  glide(x,d,seconds=.6){
    const {p}=this
    this.gliding={from:point(p.x,p.d),to:point(x,d),t:0,seconds}
  }
  posture(dt){
    const {p,seat}=this
    if(this.gliding){
      const g=this.gliding
      g.t=Math.min(1,g.t+dt/g.seconds)
      const k=g.t*g.t*(3-2*g.t)
      p.x=g.from.x+(g.to.x-g.from.x)*k
      p.d=g.from.d+(g.to.d-g.from.d)*k
      if(g.t===1) this.gliding=null
    }else if(seat){
      const k=1-Math.exp(-dt*5)
      p.x+=(seat.x-p.x)*k
      p.d+=(seat.d-p.d)*k
      // Turn to whoever he sat down beside, then let him look around.
      const look=seat.eyes??seat.face
      if(look && (seat.turned=(seat.turned??0)+dt)<1.2){
        const turn=bearing(p,look)-p.yaw
        p.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*k
        // `eyes` with a height is something to look down at.
        if(look===seat.eyes && look.y!==undefined) p.pitch+=(Math.atan2(look.y-(seat.eye??1.05),Math.max(.3,distance(seat,look)))-p.pitch)*k
      }
    }
    if(this.riding) Object.assign(p,this.cart.beside(...this.riding))
    // `perch` is how high he sits on what is carrying him.
    const target=this.riding?this.armed?.34:this.perch??-.1:seat?(seat.eye??1.05)-1.57:this.flat?-.6:0
    this.lift=(this.lift??target)+(target-(this.lift??target))*(1-Math.exp(-dt*5))
    if(Math.abs(this.lift)>.004) p.y+=this.lift
  }

  // --- Moving people --------------------------------------------------------
  // True while operations own this fighter. False hands him to the rifle AI.
  drive(a,dt){
    if(a.side<0){
      // A scene is moving him itself.
      if(a.staged) return a.path?.length?this.stride(a,dt):true
      if(a.retreating) return this.depart(a,dt)
      if(a.calm) return sentry(this,a,dt)
      if(a.path?.length && !(a.target?.hp && !a.errand)) return this.march(a,dt)
      return false
    }
    if(this.game.farewellSide) return false
    if(a.path?.length) return this.stride(a,dt)
    if(a.still){
      this.rest(a,dt)
      return true
    }
    if(this.quiet){
      this.shadow(a,dt)
      return true
    }
    return false
  }
  // Soldiers on an errand keep going until somebody gives them a reason to stop.
  march(a,dt){
    // A wary one gets off the road when it starts, and comes on by himself.
    if(a.errand==='wary' && meets(this.game,a)){
      Object.assign(a,{path:null,errand:null})
      return false
    }
    if(a.errand && a.target?.hp && distance(a,a.target)<(a.errand==='bold'?9:24)) return false
    return this.stride(a,dt)
  }
  stride(a,dt){
    if(a.stun>0) return true
    // Up from behind a wall first.
    if(a.side===0 && a.duck && !a.duckUntil) a.duck=stoop(a,false,dt)
    const goal=a.path[0]
    const last=a.path.length===1
    const gap=distance(a,goal)
    if(gap<(last?.35:.9)){
      a.path.shift()
      a.waypoint=null
      a.headway=null
      if(!a.path.length) a.path=null
      return true
    }
    // The same person cannot stand at a corner forever. Give the route a
    // fresh start, then a step aside, then the next point on the way.
    if(a.guide){
      const lost=distance(a,this.p),ahead=distance(this.p,goal)>gap-1
      a.waiting=ahead && lost>(a.waiting?4.6:8.5)
      if(a.waiting){
        a.walk=0
        a.headway=null
        const turn=Math.atan2(Math.sin(bearing(a,this.p)-a.yaw),Math.cos(bearing(a,this.p)-a.yaw))
        a.yaw+=clamp(turn,-dt*3,dt*3)
        return true
      }
    }
    const going=a.headway??={gap,at:this.clock,tries:0}
    if(gap<going.gap-.35) Object.assign(going,{gap,at:this.clock,tries:0})
    else if(this.clock-going.at>1.6){
      going.at=this.clock
      going.tries++
      a.waypoint=null
      const side=going.tries%2?1:-1
      const yaw=bearing(a,goal)+side*Math.PI/2
      const aside=point(a.x+1.1*Math.sin(yaw),a.d+1.1*Math.cos(yaw))
      if(this.field.open(aside.x,aside.d,.36) && this.field.visible(a,aside,.25,.25,.339)){
        a.waypoint=aside
        a.pathTime=this.clock+.7
      }
      if(going.tries>3 && !last) a.path.shift(),a.headway=null
      // Somebody is standing on the very spot. Beside it will do.
      if(last && gap<1.6 && going.tries>1) a.path=null,a.headway=null
      // Ten seconds of getting nowhere: where he is will have to do, and
      // whatever comes next comes to him.
      if(last && going.tries>6 && a.side>=0) a.path=null,a.headway=null
    }
    if(!a.side) routePastPlayer(this.game,a,goal)
    // Whoever leads never holds up somebody in a hurry.
    const hurry=a.guide && !(distance(this.p,goal)>gap+2)?4.4:0
    this.game.walk(a,goal,Math.max(hurry,a.pace??(a.side<0?2.4:3.2)),dt)
    if(a.captive) a.walk=Math.min(a.walk,.7)
    return true
  }
  depart(a,dt){
    if(!a.path?.length){
      const way=a.exit??this.wayOut(a)
      a.path=[point(way.x,way.d)]
    }
    const goal=a.path[0]
    a.duck=0
    if(distance(a,goal)>.8) this.stride(a,dt)
    if(!a.path) a.path=[goal]
    // He only stops existing once nobody could still be watching him go.
    const {p}=this
    const range=distance(a,p)
    a.unseen=range>25 && !inView(this.game,a) || range>84?(a.unseen??0)+dt:0
    if(a.unseen>1.2) Object.assign(a,{fled:true,hidden:true,side:0,post:true,path:null,target:null,walk:0})
    return true
  }
  wayOut(a){
    const away=bearing(this.p,a)
    for(const turn of [0,.5,-.5,1,-1,1.5,-1.5]){
      const spot=point(a.x+34*Math.sin(away+turn),a.d+34*Math.cos(away+turn))
      if(this.field.open(spot.x,spot.d,.4)) return spot
    }
    return point(a.x,a.d)
  }
  rest(a,dt){
    a.aim=0
    a.walk=0
    const {still}=a
    if(still.x!==undefined && distance(a,still)>.4){
      this.game.walk(a,still,2.6,dt)
      return
    }
    a.seated=!!still.seated
    if(still.low || a.duck && !a.duckUntil) a.duck=stoop(a,!!still.low,dt)
    // Name a person instead of handing them over: they move, and saves stay small.
    const at=still.face==='player'?this.p:typeof still.face==='string'?this.who(still.face):still.face
    const yaw=at?bearing(a,at):still.yaw??a.yaw
    a.yaw+=clamp(Math.atan2(Math.sin(yaw-a.yaw),Math.cos(yaw-a.yaw)),-dt*3,dt*3)
  }
  // People being led out walk in single file, as low and as slow as whoever
  // is in front. They lie flat when somebody could shoot at them.
  join(name){
    const file=this.facts.file??=[]
    if(!file.includes(name)) file.push(name)
  }
  leave(name){this.facts.file=(this.facts.file??[]).filter(id=>id!==name)}
  get file(){return (this.facts.file??[]).map(id=>this.who(id)).filter(a=>a?.hp>0 && !a.hidden && !a.path?.length)}
  follow(dt){
    const {p,clock,facts,game}=this
    const {file}=this
    if(!file.length) return
    const danger=this.tension
    if(!danger && this.offer('wait',file.reduce((a,b)=>distance(a,p)<distance(b,p)?a:b),facts.stay?'Come with me':'Wait here',{reach:1.7,cost:1.5})){
      facts.stay=!facts.stay
      this.notice(facts.stay?'They wait here for you':'They follow you')
    }
    let ahead=p
    for(const a of file){
      const seen=danger && this.enemies.some(b=>!b.calm && distance(a,b)<26 && this.field.visible(b,a,1.5,1))
      if(seen || p.crouch>.6 && !(distance(a,ahead)>5)) a.duckUntil=clock+.35
      const gap=distance(a,ahead)
      const room=ahead===p?1.75:1.3
      a.going??=false
      a.going=gap>(a.going?room:room+.5)
      if(a.going && !facts.stay && !(seen && (a.pinned=(a.pinned??0)+dt)<2.5)){
        routePastPlayer(game,a,ahead)
        game.walk(a,ahead,clamp(gap*1.5,1.3,p.crouch>.6?2.1:a.speed??2.6),dt)
        if(seen && a.pinned>4) a.pinned=0
      }else if(gap<4) a.yaw+=clamp(Math.atan2(Math.sin(bearing(a,p)-a.yaw),Math.cos(bearing(a,p)-a.yaw)),-dt*3,dt*3)
      ahead=a
    }
  }
  // Walk at the player's shoulder and stop when they stop.
  beside(name,x=-1.15,d=-.95){
    const a=this.who(name)
    if(!a?.hp) return
    a.guided=true
    a.path=null
    a.dest=faced(this.p,a)?null:followSpot(this.game,a,x,d)
    if(a.dest) a.speed=clamp(distance(a,a.dest)*2,2.4,6)
    if(!a.walk && canSee(this.game,a,this.p)) a.yaw=bearing(a,this.p)
  }
  // Show the way. Keep a few steps ahead, and wait when the player doesn't.
  lead(name,path,{pace=3.1,gap=5}={}){
    const a=this.who(name),{p}=this
    const legs=this.facts.legs??={}
    let leg=legs[name]??0
    const at=i=>point(path[i][0],path[i][1])
    while(leg<path.length-1 && distance(a,at(leg))<.6) leg++
    legs[name]=leg
    const goal=at(leg),there=distance(a,goal)<.35
    const behind=distance(a,p)>gap && distance(p,goal)>distance(a,goal)
    a.guided=true
    a.path=null
    a.dest=there||behind?null:goal
    a.speed=Math.max(pace,Math.min(5.4,(p.speed||0)+.4))
    if(!a.dest && canSee(this.game,a,p)) a.yaw=bearing(a,p)
    return there && leg===path.length-1
  }
  // On a quiet approach the others stay low, stay close and hold their fire.
  shadow(a,dt){
    const {p,field,game}=this
    a.target=null
    const mates=this.squad.filter(b=>!b.guardPoint && !b.path?.length && !b.still)
    const i=Math.max(0,mates.indexOf(a))
    const hold=a.guardPoint
    let spot=hold
    if(!hold){
      const side=(i%2?-1:1)*(.95+.35*Math.floor(i/2)),back=1.7+.85*i
      spot=point(p.x+side*Math.cos(p.yaw)-back*Math.sin(p.yaw),p.d-side*Math.sin(p.yaw)-back*Math.cos(p.yaw))
      // Leave a turned corner alone. Only move once the player has moved on.
      if(distance(a,p)<3.4+.8*i && !(a.moving && distance(a,p)>2.2+.6*i)) spot=null
    }
    const low=p.crouch>.6 || !!hold
    a.duck=(a.duck||0)+(Number(low)-(a.duck||0))*(1-Math.exp(-dt*7))
    a.moving=!!spot && distance(a,spot)>.5
    if(a.moving){
      if(!field.open(spot.x,spot.d,.36)) spot=p
      game.walk(a,spot,clamp(distance(a,spot)*1.6,1.6,low?3.1:5.2),dt)
    }else{
      const look=hold && a.postYaw!=null?a.postYaw:p.yaw
      const turn=Math.atan2(Math.sin(look-a.yaw),Math.cos(look-a.yaw))
      a.yaw+=clamp(turn,-dt*2,dt*2)
    }
  }

  // Friends never plug a doorway. Walk at one and he takes a step to the side.
  makeWay(input,dt){
    const {p,field}=this
    if(!input.forward && !input.right) return
    const yaw=p.yaw+Math.atan2(input.right,input.forward)
    const vx=Math.sin(yaw),vd=Math.cos(yaw)
    for(const a of this.people){
      if(a.side<0 || !a.hp || a.hidden || a.seated || a.down || a.captive || a.hunting || a.carriedBy) continue
      const dx=a.x-p.x,dd=a.d-p.d,ahead=dx*vx+dd*vd
      if(ahead<.1 || ahead>1.35) continue
      const lateral=dx*vd-dd*vx
      if(Math.abs(lateral)>.88) continue
      const prefer=Math.sign(lateral)||(a.seed%2?1:-1)
      const side=[prefer,-prefer].find(s=>{
        const x=a.x+vd*(s*.95-lateral),d=a.d-vx*(s*.95-lateral)
        return field.open(x,d,.34) && field.visible(a,{x,d},.25,.25,.3)
      })
      const step=2.3*dt
      if(side) field.move(a,vd*side*step,-vx*side*step)
      // Nowhere to stand aside. Back out of the doorway ahead of the player.
      else if(ahead<1) field.move(a,vx*step,vd*step)
      a.walk=Math.max(a.walk||0,1.2)
    }
  }

  // --- One frame --------------------------------------------------------------
  enter(){
    const {game,beat}=this
    this.goal=null
    this.fired=null
    this.held=0
    this.stealth=false
    this.carry(null,0)
    this.hens=this.penned=null
    // How much of his pace somebody leaning on him leaves.
    this.game.burden=1
    this.seat=null
    this.todo=null
    this.decor.clear()
    if(!beat || !game.step.live) return
    const {event}=game.step
    this.scope=this.plan.scoped?event+':':''
    this.title=game.step.title
    this.hint=''
    // Set by a beat, anew every frame, while nobody would think of a gun.
    this.solemn=false
    if(this.facts.beat===event) beat.resume?.(this)
    // Some scenes open somewhere else, or hours later. People change places
    // while the screen is black.
    else if(beat.from){
      // A chapter that opens somewhere else is dark from its very first frame.
      game.curtain??=this.clock>.5?{from:this.clock,title:beat.place}:{from:-9}
      this.cutting=true
      return
    }else return this.open()
    if(game.curtain) this.unveil()
  }
  open(){
    const {beat,game}=this
    this.cutting=false
    this.facts.beat=game.step.event
    if(beat.from){
      // Where a scene opens may depend on where the last one was put down.
      const [x,d,yaw,pitch=0]=typeof beat.from==='function'?beat.from(this):beat.from
      game.company?.leave()
      Object.assign(this.p,{x,d,yaw,pitch,speed:0,sprint:0,walk:0,slide:0,jump:0,vy:0,crouch:0})
    }
    if(beat.hour!==undefined) this.facts.hour=beat.hour
    beat.enter?.(this)
    beat.resume?.(this)
    if(game.curtain) this.unveil()
    if(beat.from) this.save()
  }
  unveil(){
    const {curtain}=this.game
    curtain.opens=this.clock+(curtain.title?2:.6)
  }
  get black(){
    const {curtain}=this.game
    return !!curtain && this.clock-curtain.from>.9 && !(curtain.opens<=this.clock)
  }
  get busy(){return this.live && !!(this.cutting || this.beat?.solemn)}
  update(dt,input){
    const {game}=this
    if(this.cutting){
      game.action=null
      this.candidates=[]
      if(this.clock-game.curtain.from>dusk) this.open()
      return
    }
    if(this.owed && !this.cornered) this.save()
    this.plan.always?.(this,dt,input)
    this.makeWay(input,dt)
    for(const a of this.people){
      if(a.side || !a.hp || a.hidden || a.post || a.hunting) continue
      if(takeFright(game,a,dt) || manners(game,a,dt)) continue
      if(a.beside && this.cart) this.keepUp(a,dt)
      else if(a.path?.length) this.stride(a,dt)
      // Whoever leaves the scene is only gone once nobody can see him.
      else if(a.leaving){
        // Out of sight for a moment, not just behind the edge of a wall.
        a.away=inView(game,a)?0:(a.away??0)+dt
        if(a.away>.5) Object.assign(a,{hidden:true,leaving:false,still:null,away:0})
      }
      else if(a.still && !a.down) this.rest(a,dt)
    }
    this.cart?.update(dt)
    this.posture(dt)
    if(game.curtain && this.clock>game.curtain.opens+1.1){
      game.curtain=null
      game.lifted=this.clock
    }
    for(const home of Object.values(this.homes)) home.update(dt)
    let suspicion=0
    for(const a of this.people) if(a.calm && a.hp && a.side<0 && !a.down && !a.captive && !a.hidden) suspicion=Math.max(suspicion,a.notice||0)
    game.suspicion=this.hunt?.on?this.hunt.level:suspicion>.12?suspicion:0
    if(this.live && this.beat && !game.done && !(game.curtain?.opens>this.clock)){
      this.solemn=false
      if(this.beat.update(this,dt,input)){
        this.beat.leave?.(this)
        this.goal=null
        game.action=null
        game.finish()
      }
    }
    this.resolve(dt,input)
    const loud=this.enemies.some(a=>!a.calm && a.target)
    if(loud!==this.loud && (loud || this.clock-(this.loudAt??-9)>4)){
      this.loud=loud
      game.emit('combat',loud)
    }
    if(loud) this.loudAt=this.clock
  }
  get tension(){return this.enemies.some(a=>!a.calm)}
  near(a,b,range){return distance(a,b)<range}
}
