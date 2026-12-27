import {bearing,clamp,distance,random} from './field.js'
import {spacing,districtKey} from './districts.js'
import {attention,canSee,reachedPoint} from './attention.js'

function turn(a,yaw,dt){
  const delta=yaw-a.yaw
  const angle=Math.atan2(Math.sin(delta),Math.cos(delta))
  const limit=(a.role==='child'||a.activity==='merchant'?8:5)*dt
  a.yaw+=clamp(angle,-limit,limit)
}

// These short routes keep named characters near the objects the player uses.
// A post has a position, a direction to face and time for the task there.
export function storyRoutines(game){
  const t=game.tags, routines=[]
  const left=-Math.PI/2,right=Math.PI/2
  function route(a,speed,posts,ready,variation=.29){
    const rng=random(5813+a.seed*137)
    let index=0,wait=rng()*1.1
    let deadline=0,pace=speed,offset=0
    let center
    function nextPost(){
      const step=rng()<.38?-1:1
      index=(index+step+posts.length)%posts.length
      wait=posts[index][3]*(.65+.75*rng())
      pace=speed*(.78+.41*rng())
      offset=(rng()-.5)*variation
      deadline=0
    }
    routines.push(dt=>{
      a.working=false
      const returning=a.dest && (a.dest===a.routineCenter || a===t.mentor && game.stage===6)
      if(returning && reachedPoint(game,a,a.dest,.25)) a.dest=null
      if(!a.hp || a.hidden || a.side || a.dest || a.seated || game.sit || ready && !ready()) return
      if(game.complete && game.objective?.event==='rest') return
      if(a===t.daughter && game.escorting) return
      if(center!==a.routineCenter){
        center=a.routineCenter
        deadline=0
        index=0
        offset=0
        wait=.6
      }
      const cell=game.index===2
      const showing=a===t.shop && game.showingSlate
      const answering=cell && a===t.cell3 && game.objective?.event==='answer' && !game.complete
      const range=distance(game.p,a)
      const speaking=game.speaker===a || game.playerTalking && a.listeningUntil>game.clock
      if(a===t.father && game.stage===2 && range<6 && !game.complete){
        const post=posts[0]
        const spot={x:post[0],d:post[1]}
        if(distance(a,spot)>.24) game.walk(a,spot,1.5,dt)
        else {
          turn(a,post[2],dt)
          a.working=true
          a.gaze=game.hold?null:game.p
        }
        return
      }
      // Stop the idle route before the interaction prompt comes into range.
      const offering=a===t.friend && (game.pickupSpot || game.objective?.event==='papers' && (game.complete || range<2.2))
      const selling=a===t.shop && game.objective?.event==='patrol' && (game.complete || range<2.2)
      const expecting=a.activity==='merchant' && game.carrying && !a.copy && range<3.8
      const greeting=offering || selling || expecting || game.handoff?.person===a || speaking || a===t.shop && game.lesson ||
        a===t.daughter && game.panic!==undefined
      if(game.speaker===a) a.listeningUntil=game.clock+4
      if(greeting && !showing && !answering && range<4.8 && canSee(game,a,game.p)){
        turn(a,bearing(a,game.p),dt)
        a.gaze=game.p
        deadline=0
        return
      }
      if(a.activity==='play' && game.pursuit && range<(a.alarmed?26:21)){
        // The children scatter to their own side of the lane.
        a.alarmed=true
        const refuge=posts[0]
        const target={x:refuge[0],d:refuge[1]}
        if(distance(a,target)>.25) game.walk(a,target,speed*1.35,dt)
        else if(canSee(game,a,game.p)) turn(a,bearing(a,game.p),dt)
        deadline=0
        return
      }
      a.alarmed=false
      const [x,d,yaw]=posts[answering?0:index]
      const target=showing?{x:2.02,d:36.15}:{x,d:answering?d:d+offset}
      if(center){
        target.x+=center.x-posts[0][0]
        target.d+=center.d-posts[0][1]
      }
      const gap=distance(a,target)
      if(!deadline) deadline=game.clock+gap/pace+1.6
      if(gap<.045 || !showing && !answering && game.clock>deadline){
        const watch=(answering || a.wave || a.gaze===game.p || range<1.8) && canSee(game,a,game.p)
        turn(a,showing?right:watch?bearing(a,game.p):yaw,dt)
        a.working=showing || !!a.activity && a.activity!=='play' && !watch && !a.copy && !game.pursuit && a.attention!=='rest'
        wait-=dt
        if(!showing && !answering && wait<=0) nextPost()
        return
      }
      const heading=bearing(a,target)
      const stride=Math.min(gap,dt*pace,dt*Math.sqrt(5*gap))
      const dx=Math.sin(heading)*stride,dd=Math.cos(heading)*stride
      const next={x:a.x+dx,d:a.d+dd}
      if(distance(next,game.p)<.94 && distance(next,game.p)<distance(a,game.p)){
        if(canSee(game,a,game.p)) turn(a,bearing(a,game.p),dt)
        if(game.clock>=deadline) nextPost()
        return
      }
      const approaching=a===t.friend && game.objective?.event==='papers' && range<3 && canSee(game,a,game.p)
      turn(a,approaching?bearing(a,game.p):heading,dt)
      if(!approaching && Math.cos(a.yaw-heading)<.45) return
      // The entire cell is blocked to players. Prisoners have a separate
      // strip between their bedding and the bars, clear of the water bowl.
      const oldX=a.x,oldD=a.d
      if(cell) a.d+=dd
      else game.field.move(a,dx,dd)
      a.walk=dt>0?Math.min(1,Math.hypot(a.x-oldX,a.d-oldD)/dt):0
    })
  }
  if(game.index===0){
    route(t.mother,.79,[[-1.75,1.99,2.36,1.6],[-2.54,2.22,left,2.8],[-2.36,.77,right,2.1]],()=>game.stage>=2)
    route(t.sister,1.35,[[1.35,5.4,Math.PI,1.2],[1.85,6.26,0,1.3],[.89,5.63,Math.PI,1.1]],()=>game.stage===1 && game.outside)
    route(t.father,.84,[[-2.67,15.85,left,3.1],[-2.48,17.05,left,2.3],[-2.2,16.35,0,1]])
    route(t.shop,.94,[[2.02,36,right,1.9],[2.02,37.25,right,2.4],[1.85,35.17,right,2.1]])
    route(t.friend,1.12,[[-2,42,Math.PI,1.4],[-1.68,43.15,0,1.7],[-1.87,41.35,Math.PI,1.2]])
    route(t.kid0,2.4,[[-2.04,27.2,right,1.7],[-.86,28.4,0,.6],[.65,27.1,0,1.1]])
    route(t.kid1,2.06,[[1.89,28.65,left,1.3],[.28,30.1,Math.PI,1.9],[-1.31,29.4,right,.5]])
    route(t.kid2,2.8,[[-1.78,31,right,.9],[1.59,30.68,left,2.2],[-.45,29.14,Math.PI,.7]])
    route(t.cloth,.84,[[3.55,48,0,1.8],[2.75,47.35,right,1.2],[2.15,48.25,left,2.5]])
    route(t.rice,1.05,[[-3.65,55,right,2.6],[-3.25,54.1,Math.PI,1.5],[-2.87,55.9,right,1.8]])
  }
  if(game.index===1){
    for(const id of game.invited){
      const a=t[id],side=Math.sign(a.x)
      route(a,.94,[[a.x,6.8,0,.8],[side*1.63,7.9,0,1.4],[side*1.18,6.37,0,.6]],
        ()=>game.panic===undefined)
    }
    route(t.friend,.88,[[-.86,12,Math.PI,1.8],[-.36,12.66,0,1.3],[-1,11.65,Math.PI,1.5]])
    route(t.printer,.75,[[-1.3,29,Math.PI,1.4],[-.58,29.62,left,1.2],[-1.72,29.36,0,2.1]])
    route(t.daughter,.83,[[2,38,left,2.2],[1.65,37.18,Math.PI,1.2],[2.2,38.79,0,1.9]])
  }
  if(game.index===2){
    for(let i=0;i<7;i++){
      const a=t['cell'+i],side=i%2?1:-1
      a.cellD=a.d
      const pace=a.wound?.36:.6+i*.04
      route(a,pace,[[a.x,a.d,a.yaw,2.4],[a.x,a.d+side*1.26,a.yaw,1.7],[a.x,a.d-side*.47,a.yaw,1.3]])
    }
  }
  if(game.index===3){
    route(t.shop,.69,[[2.02,36,right,2.2],[1.72,34.86,right,3.1],[2,37.23,right,1.9]])
  }
  if(game.index===4){
    route(t.mentor,.96,[[-1.2,3.6,right,1.4],[-1.83,4.5,0,1.9],[-1.45,3,Math.PI,1.5]])
    route(t.lee,1.18,[[1.16,3.3,left,1.6],[1.67,2.54,Math.PI,1.2],[1.22,4.26,0,1.7]])
    route(t.scout,1.38,[[1,9,0,1.2],[.56,10.28,Math.PI,1.1],[1.28,8.28,Math.PI,1.6]])
  }
  if(game.index===6){
    const waiting=()=>game.stage===0 && !game.complete
    route(t.officer,.88,[[-1.62,8.5,1.81,1],[-1.79,9.38,2.09,2],[-1.53,8.06,1.45,1.5]],waiting)
    // Their steps are short. Keep adjacent stops distinct even with jitter.
    route(t.bereaved,.64,[[.72,8.3,left,1.4],[.83,8.76,left,1.8],[.77,7.94,left,2.3]],waiting,.09)
    route(t.toddler,.52,[[-.04,8.04,right,2],[.04,8.63,right,1.8],[-.16,8.34,right,1.3]],waiting,.09)
    route(t.mentor,1.1,[[4.56,49,0,.8],[4.31,50.3,left,1.3],[4.21,48.22,0,1.1]],()=>game.stage===6)
    route(t.survivor,.91,[[-1.65,10,Math.PI,1.7],[-1.23,11.11,0,1.4],[-1.46,9.58,right,1.8]])
    route(t.child,.88,[[-.52,72.01,Math.PI,1.8],[-.57,71.54,left,1.7],[-1.17,71.81,left,1.6]])
    route(t.woman,.84,[[-2.87,72.05,Math.PI,1.6],[-3.15,71.25,right,2.4],[-3.44,70.86,right,1.8]])
  }
  return routines
}

// Each job has a pair of work stations, a pace, and time spent at each end.
// Absolute chapter time keeps the routine continuous outside the drawing radius.
function residents(tile,game){
  const rng=random(7193+tile.key*7919)
  const people=[]
  const {kind,x,d}=tile
  const {field,index}=game
  function job(role,activity,x1,d1,x2,d2,pause=4,speed=1.25,phase=rng()){
    const start={x:x+x1,d:d+d1},end={x:x+x2,d:d+d2}
    if(!field.open(start.x,start.d)||!field.open(end.x,end.d)||!field.visible(start,end,.23,.23,.34)) return
    const duration=distance(start,end)/speed
    const seed=people.length+tile.key*37+5127
    const person={role,activity,seed,start,end,phase,pause,duration,hp:100,side:0,
      x:start.x,d:start.d,yaw:bearing(start,end),walk:0,ambient:true}
    people.push(person)
    return person
  }
  function meet(a,b,lines){
    if(!a||!b) return
    a.neighbor=b
    b.neighbor=a
    a.lines=lines
  }
  function neighbors(x,d){
    const phase=rng()
    const a=job('woman','talk',x,d-7,x,d,10,1.1,phase)
    const b=job('man','talk',x+.3,d+8.4,x+.3,d+1.4,10,1.1,phase)
    meet(a,b,[4,6,12,14])
  }
  function chase(x1,d1,x2,d2){
    const phase=rng()
    const a=job('child','play',x1,d1,x2,d2,1.4,2.75,phase)
    const b=job('child','play',x1,d1+.69,x2,d2+.69,1.4,2.75,phase)
    meet(a,b,[8])
  }
  function counter(u,v,side){
    const phase=rng()
    const vendor=job('woman','serve',u-1,v+side*1.35,u+1,v+side*1.35,11,.55,phase)
    const customer=job('man','basket',u-2.5,v-side*1.65,u+1,v-side*1.65,11,.96,phase+.035)
    meet(vendor,customer,[0,2,14])
  }
  const ruined=index===3||index===6
  if(kind==='story'){
    if(index===0){
      // Leave the strip along the fence free for Dae-hyun's repairs.
      job('woman','basket',-1.06,-25,-1.06,0,3)
      job('man','tend',4.25,-16.6,4.25,-6,6)
      job('woman','tend',-4.25,-13.5,-4.25,-9,5)
      job('official','read',1.3,14,1.3,28,6)
      job('soldier','inspect',-1.44,19,-1.44,31,5)
      neighbors(-1.63,-7)
      for(let n=0;n<4;n++){
        const lane=(n%2?1:-1)*(.53+.53*Math.floor(n/2))
        job(n%2?'man':'woman',n%3?'talk':'basket',lane,1+n,lane,21+n,3+n,1.08+n*.08)
      }
    }
    if(index===1){
      job('general','inspect',-1.9,10,1.83,10,4)
      job('official','read',1.87,15,1.87,21,5)
    }
    if(index===4){
      job('ally','inspect',-1.1,-31,-1.1,-25,4)
      job('man','basket',2.2,-30,2.2,-19,2)
      job('ally','inspect',-4,-27,-4,-18,3)
    }
    return people
  }
  if(ruined){
    if(kind==='grove'||rng()<.55) return people
    job('woman','mourn',-1.3,-19,-1.3,13,8,.65)
    job('man','search',1.2,-12,1.2,20,5,.89)
    return people
  }
  if(kind==='office'){
    job('general','inspect',-3,2,3,2,7,.92)
    job('official','read',2,-13,2,1,9,1.01)
    job('official','read',-2,-12,-2,1,4)
    for(const s of [-1,1]) job('soldier','inspect',6*s,-2.5,6*s,-10,5,1.45)
    job('official','read',-15,-4,-9,-4,15,1.18)
  }else if(kind==='camp'){
    for(const s of [-1,1]){
      job('ally','inspect',s*2,-21,s*2,21,4,1.6)
      job('ally','talk',s*7,9,s*7,16,7)
    }
    job('man','basket',-19,-1,19,-1,4)
  }else if(kind==='farm'){
    for(const s of [-1,1]){
      const phase=rng()
      const a=job('woman','tend',s*8,21,s*8,8,9,.95,phase)
      const b=job('man','tend',s*9.5,21,s*9.5,8,9,.95,phase)
      meet(a,b,[10])
      job('man','tend',s*17,-23,s*17,-7,6,.95)
    }
    job('woman','basket',-24,1,24,1,3)
  }else if(kind==='market'){
    for(const sign of [-1,1]){
      if(tile.name) counter(sign*9.5,sign*5.1,sign)
      for(const side of [-1,1]){
        const phase=rng()
        const vendor=job('woman','serve',sign*13,side*12.65,sign*16,side*12.65,10,.45,phase)
        const buyer=job('man','basket',sign*6,side*8.9,sign*16,side*8.9,10,1.5,phase+.028)
        meet(vendor,buyer,[0,2,14])
      }
      job('woman','talk',sign*2,-23,sign*2,21,3)
      job('man','talk',sign*15,7,sign*15,-7,6,1.1)
    }
    chase(-12,2,15,2)
  }else if(kind!=='grove'){
    if(tile.name==='Potters’ Row'){
      for(const s of [-1,1]) for(const t of [-1,1]) counter(s*8,t*6.8,t)
    }
    neighbors(-1,-6)
    job('woman','basket',-17,-1,21,-1,3)
    chase(-22,1,16,1)
  }else if(rng()<.28) job('man','basket',-1,-26,-1,24,3)
  if(index<=1 && (kind==='market'||kind==='village')){
    job('official','read',-20,.25,21,.25,8)
    job('soldier','inspect',-22,-1.1,19,-1.1,5)
  }
  return people
}

// Derive both ends of a leg from the chapter clock. The same turn is the
// previous leg's finish and the next leg's start, even after leaving the area.
function pairedLeg(a,time,half){
  const chase=a.activity==='play'
  const first=a.seed<a.neighbor.seed
  const seed=Math.min(a.seed,a.neighbor.seed)
  let turn=Math.floor(time/half)
  function departure(n){
    // Trade the lead on the way back. Field partners set off independently.
    const lead=(n%2===0)===first
    const delay=chase ? .37+.34*Math.sin(seed+2.37*n)+(lead?0:.69) :
      1.54+1.48*Math.sin(seed+2.17*n+(first?0:Math.PI))
    return n*half+delay
  }
  function inset(n){
    // Keep the field workers close enough for their exchange at the far end.
    const reach=chase ? .17 : (n%2===0 ? .21 : .035)
    const offset=chase ? .32 : 1.64
    return reach*(.5+.5*Math.cos(seed+n*1.74+(first?0:offset)))
  }
  if(time<departure(turn)) turn--
  const start=inset(turn),end=1-inset(turn+1)
  const pace=Math.sin(a.seed*2.74+turn*1.95)
  const depart=departure(turn)
  const travel=a.duration*(chase ? (end-start)*(.985+.025*pace) : .965+.076*pace)
  // Slow down on short legs instead of waiting at the turn for the next lap.
  const available=departure(turn+1)-depart
  const duration=clamp(travel,available-a.pause-1.2,available-.25)
  return {leg:time-depart,returning:turn%2!==0,start,end,duration}
}

// Bend a clear work lane around someone standing in it. Pick the free
// shoulder before contact and ease back to the route after passing.
function passPlayer(a,game,x,d){
  const {p,field}=game
  if(Math.abs(x-p.x)>2 || Math.abs(d-p.d)>2) return
  const horizontal=a.start.d===a.end.d
  const along=horizontal?x-p.x:d-p.d
  const across=horizontal?d-p.d:x-p.x
  const radius=a.role==='child'?.87:1.02
  if(Math.abs(across)>=radius || Math.abs(along)>=1.8) return
  const side=Math.sign(across) || (a.seed%2?1:-1)
  const ease=1-along*along/3.24
  for(const sign of [side,-side]){
    const offset=(radius*sign-across)*ease
    const pos=horizontal?{x,d:d+offset}:{x:x+offset,d}
    if(field.open(pos.x,pos.d) && field.visible(a,pos,.23,.23,.339)) return pos
  }
}

function nearestThreat(game,a){
  if(game.panic!==undefined) return game.tags.printer
  let threat=game.p
  let range=30
  for(const armed of game.people){
    if(!armed.hp || armed.hidden || !(armed.pursuing || armed.side===-1)) continue
    const gap=distance(a,armed)
    if(gap<range && (armed.fire || canSee(game,a,armed))){
      range=gap
      threat=armed
    }
  }
  return threat
}

function perform(a,game,dt){
  a.chatter=0
  a.partner=null
  if(a.post){
    a.lastSeen=game.clock
    a.walk=0
    return
  }
  const {start,end,pause,phase}=a
  const exchange=game.exchange
  if(game.clock<a.lastSeen){
    a.held=0
    a.nextSound=a.nextTalk=0
  }
  // Wait for the reply before either partner returns to work. Shift the
  // local clock instead of snapping back to a position on the next leg.
  if(exchange && (exchange.a===a || exchange.b===a) && a.activity!=='play'){
    a.held=(a.held||0)+dt
  }
  const half=a.duration+pause
  const time=game.clock-(a.held||0)+phase*2*half
  const pair=a.neighbor && (a.activity==='play'||a.activity==='tend'||a.activity==='talk') ? pairedLeg(a,time,half) : null
  const returning=pair?.returning ?? time%(2*half)>=half
  const leg=pair?.leg ?? time%half
  const duration=pair?.duration ?? a.duration
  const atWork=leg>=duration
  // Ease into each stop over the first and last few strides.
  const u0=Math.min(leg/duration,1)
  const ramp=Math.min(.18,.48/duration)
  const progress=u0<ramp?u0*u0/(2*ramp*(1-ramp)):
    u0>1-ramp?1-(1-u0)**2/(2*ramp*(1-ramp)):(u0-ramp/2)/(1-ramp)
  const along=pair ? pair.start+(pair.end-pair.start)*progress : progress
  const u=returning?1-along:along
  let x=start.x+(end.x-start.x)*u,d=start.d+(end.d-start.d)*u
  const returningToView=a.lastSeen===undefined||game.clock-a.lastSeen>.3||game.clock<a.lastSeen
  if(returningToView){
    a.x=x
    a.d=d
    a.refuge=null
    a.stepAside=0
    a.passUntil=game.clock
  }
  // Run along the worker's known clear lane, then crouch and look back.
  const range=distance(a,game.p)
  const alarm=(game.fighting || game.pursuit>0 || game.panic!==undefined) &&
    range<(a.alarmed?31:25) && a.activity!=='inspect'
  if(alarm){
    if(!a.refuge){
      const threat=nearestThreat(game,a)
      a.threat=threat
      const safety=spot=>distance(spot,threat)-.42*distance(spot,a)
      a.refuge=safety(start)>safety(end)?start:end
    }
    x=a.refuge.x
    d=a.refuge.d
  }else{
    a.refuge=null
    a.threat=null
  }
  const detour=passPlayer(a,game,x,d)
  if(detour){
    x=detour.x
    d=detour.d
  }
  const gap=Math.hypot(x-a.x,d-a.d)
  const oldX=a.x,oldD=a.d
  a.seated=alarm && gap<(a.seated?1.2:.52)
  // A sidestep owns the feet until the player passes. Don't pull the
  // resident back to work between frames or turn them away mid-stride.
  const yielding=!alarm && a.stepAside && game.clock<a.passUntil
  if(!returningToView && !a.seated && !yielding){
    const limit=dt*(alarm?3.25+a.phase:a.activity==='play' ? 3.6 : 2.1)
    const follow=Math.min(1,limit/Math.max(.001,gap))
    game.field.move(a,(x-a.x)*follow,(d-a.d)*follow)
  }
  a.lastSeen=game.clock
  let yaw=returning?bearing(end,start):bearing(start,end)
  const catchingUp=!returningToView && gap>.5
  if(a.seated) yaw=canSee(game,a,a.threat)?bearing(a,a.threat):a.yaw
  else if(yielding) yaw=a.pathYaw+Math.PI
  else if(alarm || catchingUp || detour && !atWork) yaw=bearing(a,{x,d})
  else if(atWork){
    if(a.neighbor && (!returning || a.activity==='play') && canSee(game,a,a.neighbor)) yaw=bearing(a,a.neighbor)
    else if(a.activity==='serve') yaw=Math.sin((a.d-32)*Math.PI/32)>0?Math.PI:0
    else if(a.activity==='tend') yaw+=Math.PI/2
    else if(a.activity==='inspect') yaw+=Math.sin(leg*1.3)*1.1
  }
  const delta=yaw-a.yaw
  a.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(dt*8,1)
  const speed=Math.hypot(a.x-oldX,a.d-oldD)/dt
  a.walk=speed<.05?0:Math.min(1,speed*.78)
  a.working=atWork&&!alarm&&!yielding&&!catchingUp&&!a.walk
  a.alarmed=alarm
  a.visiting=a.working&&!returning
}

function together(game,a,b){
  if(a.alarmed || b.alarmed || !canSee(game,a,b)) return false
  if(a.activity==='play') return distance(a,b)<5
  return a.visiting && b.visiting && distance(a,b)<4.2
}

function converse(a,b){
  // Children call out while running. Leave their bodies facing their path.
  if(a.activity==='play') return
  for(const person of [a,b]){
    const other=person===a?b:a
    person.partner=other
    person.working=false
    person.yaw=bearing(person,other)
  }
}

function streetLife(game,people){
  const {clock,p}=game
  const quiet=game.busy||game.fighting||game.pursuit>0||game.panic!==undefined||game.index===3||game.index===6
  for(const a of people){
    if(a.alarmed) continue
    const range=distance(p,a)
    const b=a.neighbor
    const meeting=b && people.includes(b) && !quiet && together(game,a,b)
    if(!quiet && !meeting && range<5 && clock>(a.nextSound??0)){
      const sound=a.walk?'step':!a.working?null:a.activity==='tend'?'hoe':a.activity==='serve'?'ceramic':null
      if(sound) game.emit('street',a,sound)
      a.nextSound=clock+(a.walk?(a.activity==='play'?.29:.54):2.5+(a.seed%5)*.21)
    }
    if(!meeting || !a.lines) continue
    if(range>10 || game.exchange || clock<(game.nextTalk??0) || clock<(a.nextTalk??0)) continue
    const turn=a.turn??0
    const line=a.lines[turn%a.lines.length]
    a.turn=turn+1
    a.nextTalk=clock+42
    game.nextTalk=clock+12
    // Fall back to a timed turn if speech is muted or unavailable.
    game.exchange={a,b,line,replyAt:clock+4.25,endAt:clock+8.2,answered:false}
    game.emit('street',a,'town'+line)
  }
  const exchange=game.exchange
  if(!exchange) return
  const {a,b,line}=exchange
  if(quiet || clock>exchange.endAt || !people.includes(a) || !people.includes(b) ||
    distance(p,a)>14 || !together(game,a,b)){
    game.exchange=null
    return
  }
  converse(a,b)
  if(clock>=exchange.replyAt && !exchange.answered){
    exchange.answered=true
    game.emit('street',b,'town'+(line+1))
  }
}

export function neighborhood(game,dt){
  const {field,p}=game
  if(!field.districts) return []
  const i=Math.round(p.x/spacing),j=Math.round((p.d-32)/spacing)
  const local=[]
  for(let dx=-1;dx<=1;dx++) for(let dd=-1;dd<=1;dd++){
    const tile=field.districts.get(districtKey(i+dx,j+dd))
    if(!tile || distance(p,tile)>78) continue
    tile.residents??=residents(tile,game)
    for(const a of tile.residents){
      perform(a,game,clamp(dt,.001,.2))
      if(distance(a,p)<38) local.push(a)
    }
  }
  streetLife(game,local)
  attention(game,local,dt)
  return local
}
