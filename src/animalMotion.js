import {random,clamp,distance,bearing} from './field.js'
import {advanceFeet} from './animalRig.js'
import {districtKey,spacing} from './districts.js'

function animals(tile,index,field,people){
  const flock=[]
  if(index===3||index===6||!['village','market','story','farm'].includes(tile.kind)) return flock
  if(tile.kind==='story' && index!==0) return flock
  const rng=random(577+tile.key*719)
  const d=tile.kind==='story'?8:tile.d-5
  for(let i=0;i<6;i++){
    const dog=i===0
    const pattern=dog?Math.abs(tile.key)%3:[0,1,2,3,0][(i+Math.abs(tile.key))%5]
    const size=(dog?.93:pattern===3?1.04:.86)+rng()*.12
    let home
    for(let k=0;k<32;k++){
      const x=tile.x+(dog?-2.5:.8+rng()*2.9)
      const candidate=field.nearest(x,d+rng()*3.9)
      if(field.open(candidate.x,candidate.d,dog?.65:.41) &&
        people.every(person=>distance(candidate,person)>(dog?1.1:.83)) &&
        flock.every(other=>distance(candidate,other.home)>1.02)){
        home=candidate
        break
      }
    }
    if(!home) continue
    const phase=rng()*6
    const heading=rng()*6
    // Separate streams keep one bird's reactions from changing the whole flock.
    const individual=random(1733+tile.key*719+i*5197)
    flock.push({...home,home,dog,pattern,size,phase,heading,rng:individual,
      radius:dog?.63:.4,goal:home,next:individual()*2.4,callAfter:0,resting:true,foraging:!dog&&pattern!==3,
      boldness:individual(),speed:0,pace:0,stride:phase<3?0:Math.PI,stepLength:1,
      look:0,alert:0,feed:0,turn:0,attention:0})
  }
  return flock
}

const {sin,cos,abs,hypot,atan2}=Math
const angle=a=>atan2(sin(a),cos(a))
const space=(a,b)=>(a.dog||b.dog) ? .95 : .72

function rest(a){
  a.resting=true
  a.next=(a.dog?1.5:.86)+a.rng()*(a.dog?3.8:2.6)
  a.foraging=a.rng()<(a.dog?.62:a.pattern===3?.45:.84)
}

function chooseGoal(a,flock,game,flee){
  const {dog,home,rng,radius}=a
  // Hens drift towards a feeding bird or the cock, but keep their own
  // patch and break off on independent excursions.
  let center=home
  if(!dog && !flee && a.pattern!==3 && rng()>.23){
    const leader=flock.find(b=>b!==a && b.fellAt==null && !b.dog && (b.pattern===3||b.foraging) && distance(b,home)<4)
    if(leader) center=leader
  }
  const away=bearing(a.alarmUntil>game.clock?a.threat:game.p,a)
  for(let i=0;i<9;i++){
    const yaw=flee?away+(rng()-.5)*(.95+i*.46):rng()*6.28
    const reach=flee?3+rng()*2:dog?1.4+rng()*3:1+rng()*1.25
    const origin=flee?a:center
    const goal={x:origin.x+sin(yaw)*reach,d:origin.d+cos(yaw)*reach}
    const gap=distance(a,goal)
    if(gap<(dog?1:.52) || !flee && distance(goal,game.p)<2.35) continue
    if(flock.some(b=>b!==a && distance(b,goal)<space(a,b)+.25)) continue
    if(!game.field.open(goal.x,goal.d,radius+.12) || !game.field.visible(a,goal,.1,.1,radius)) continue
    a.goal=goal
    a.resting=false
    a.foraging=false
    a.cruise=flee?2.5:(dog?1.13:.61)*(.68+.43*rng()+.2*a.boldness)
    a.next=1.35+gap/a.cruise
    return
  }
  rest(a)
  a.next=.55+rng()*.4
}

// Measure velocity without writing any state to the actors or their routes.
function track(history,person,dt){
  let sample=history.get(person)
  if(!sample){
    sample={x:person.x,d:person.d,vx:0,vd:0}
    history.set(person,sample)
  }
  if(dt>0){
    const vx=(person.x-sample.x)/dt,vd=(person.d-sample.d)/dt
    const moved=hypot(vx,vd)<9
    sample.vx=moved?vx:0
    sample.vd=moved?vd:0
    sample.x=person.x
    sample.d=person.d
    sample.endX=person.x
    sample.endD=person.d
  }
  return sample
}

function steer(a,flock,people,field,dt){
  const {dog,x,d,heading}=a
  const gap=distance(a,a.goal)
  const drive=a.resting?0:Math.min(1,gap*2.5)/Math.max(.01,gap)
  let dx=(a.goal.x-x)*drive,dd=(a.goal.d-d)*drive
  let nearest=dog?6:4,focus,pressure=0
  let evadeX=0,evadeD=0
  for(const person of people){
    const rx=x-person.x,rd=d-person.d
    if(abs(rx)>7||abs(rd)>7) continue
    const range=hypot(rx,rd)
    if(range<nearest){
      nearest=range
      focus=person
    }
    // Yield to the projected crossing, before a runner reaches us.
    const {vx,vd}=person
    const lead=clamp((rx*vx+rd*vd)/(.01+vx*vx+vd*vd),0,.9)
    let nx=rx-vx*lead,nd=rd-vd*lead
    const miss=hypot(nx,nd)
    const margin=dog?1.63:1.38
    if(miss>=margin) continue
    if(lead>0 && miss<.95){
      // A pair of running children occupies a single wide lane.
      // Go around the pair instead of squeezing into the middle.
      let side=rx*vd-rd*vx
      if(vx*vx+vd*vd>4){
        const other=people.find(b=>b!==person && vx*b.vx+vd*b.vd>4 && distance(b,person)<2.5)
        if(other) side+=((x-other.x)*vd-(d-other.d)*vx)
      }
      const scale=(Math.sign(side)||1)/Math.max(.01,hypot(vx,vd))
      nx=vd*scale
      nd=-vx*scale
      if(lead>.38 && !canStep(a,x+nx*.92,d+nd*.92,flock,people,field)){
        nx=-nx
        nd=-nd
      }
    }
    const weight=(margin-miss)/margin
    const push=weight*4/Math.max(.01,hypot(nx,nd))
    dx+=nx*push
    dd+=nd*push
    if(weight>pressure){
      pressure=weight
      evadeX=nx*push
      evadeD=nd*push
    }
  }
  for(const b of flock){
    if(a===b) continue
    const range=distance(a,b)
    const margin=space(a,b)+.37
    if(range>=margin) continue
    const push=(margin-range)*3/range
    dx+=(x-b.x)*push
    dd+=(d-b.d)*push
  }
  // If opposing flows cancel, cut across the lane of the closest
  // encounter rather than getting pinned between two pedestrians.
  if(pressure>.36 && hypot(dx,dd)<1.5){
    dx=evadeX+evadeD*.68
    dd=evadeD-evadeX*.68
  }
  if(nearest<(dog?.95:.74)){
    // In a tight corner prioritise getting clear of actual contact.
    dx=(x-focus.x)/Math.max(.001,nearest)
    dd=(d-focus.d)/Math.max(.001,nearest)
    pressure=1
  }
  // Glances lead a turn. A nearby passer-by can interrupt a sniff or a peck.
  a.attention-=dt
  if(a.attention<=0){
    a.attention=.37+a.rng()*(dog?2.2:1.24)
    a.scan=(a.rng()-.5)*(dog?1.12:1.64)
    a.watch=a.rng()<.4+.4*a.boldness
  }
  // Mesh +X points west at heading zero. Avoid whipping the head from
  // side to side when somebody passes behind the animal.
  const toward=focus?angle(heading-bearing(a,focus)):0
  const watching=focus && abs(toward)<2.25 && (a.watch||pressure>.08||nearest<2.8)
  const strength=hypot(dx,dd)
  const yaw=strength>.14?angle(atan2(dx,dd)-heading):0
  const glance=watching?toward:a.resting?a.scan:-yaw*.63
  const alert=a.shy||pressure>.08||watching?1:0
  const response=1-Math.exp(-dt*(dog?7:14))
  a.alert+=(alert-a.alert)*response
  a.look+=(clamp(glance,-.98,.98)-a.look)*response
  const feeding=a.resting && a.foraging && !alert && strength<.22
  a.feed+=(Number(feeding)-a.feed)*(1-Math.exp(-dt*(dog?4:9)))
  const speed=Math.max(a.resting?0:a.cruise,Math.min(2.5,pressure*3.8),.54)
  return {yaw,pressure,speed:speed*clamp((strength-.14)*1.3,0,1)}
}

function canStep(a,x,d,flock,people,field){
  if(!field.open(x,d,a.radius) || !field.visible(a,{x,d},.1,.1,a.radius-1e-5)) return false
  for(const b of flock){
    if(b!==a && hypot(x-b.x,d-b.d)<space(a,b)) return false
  }
  for(const b of people){
    if(abs(x-b.x)>1||abs(d-b.d)>1) continue
    const gap=hypot(x-b.x,d-b.d)
    if(gap<(a.dog?.91:.69) && gap<distance(a,b)) return false
  }
  return true
}

function roam(a,flock,people,game,t,dt){
  const {dog}=a
  const range=distance(a,game.p)
  const gunfire=a.alarmUntil>game.clock
  const alarm=gunfire||game.panic!==undefined
  const shy=range<(a.shy?3.3:2.2)||alarm
  const flee=shy && (gunfire||!alarm||range<13) && distance(a,a.home)<12
  a.next-=dt
  if(!a.resting && distance(a,a.goal)<.12) rest(a)
  if((shy&&!a.shy) || a.next<=0 || (flee && a.resting && !a.fleeRetry)){
    if(flee||(!shy && a.resting)) chooseGoal(a,flock,game,flee)
    else rest(a)
    a.fleeRetry=flee && a.resting
    if(t>=a.callAfter && range<8 && !game.busy && !alarm){
      a.callAfter=t+4+a.rng()*5
      if(a.rng()<.26) game.emit('street',a,dog?'bark':'cluck')
    }
  }
  a.shy=shy
  const {yaw,pressure,speed}=steer(a,flock,people,game.field,dt)
  const turnRate=shy?6.5:dog?3.2:4.6
  const target=pressure>.35?speed:speed*(.36+.64*Math.max(0,cos(yaw)))
  a.speed+=(target-a.speed)*(1-Math.exp(-dt*(shy?12:8)))
  let travel=a.speed>.025?a.speed*dt:0
  const oldX=a.x,oldD=a.d
  let rotation=0
  if(travel){
    // Take short arcing steps into a turn. If that arc is blocked, step
    // aside or back out rather than sliding along a wall or spinning.
    const maxTurn=Math.min(turnRate*dt,travel*(dog?8:14))
    const turn=clamp(yaw,-maxTurn,maxTurn)
    const heading=a.heading+turn
    let moved=false
    const first=pressure>.35?a.heading+yaw:heading
    const side=Math.sign(yaw||1)
    const offset=pressure>.35?1.5:1.14
    for(const direction of [first,first+side*offset,first-side*offset,a.heading+yaw,first+Math.PI]){
      const x=a.x+travel*sin(direction),d=a.d+travel*cos(direction)
      if(canStep(a,x,d,flock,people,game.field)){
        a.x=x
        a.d=d
        rotation=turn
        a.heading=heading
        moved=true
        break
      }
      travel*=.76
    }
    if(!moved){
      travel=0
      a.speed=0
      a.next=Math.min(a.next,.28)
    }
  }
  const velocity=travel/dt
  const walking=Math.min(1,velocity/(dog?.72:.38))
  a.pace+=(walking-a.pace)*(1-Math.exp(-dt*15))
  a.turn+=(rotation/dt-a.turn)*(1-Math.exp(-dt*8))
  a.stepLength=1+(dog?.18:.38)*clamp(velocity-1,0,1)
  advanceFeet(a,a.x-oldX,a.d-oldD,rotation,dt)
}

// Birds that a scene moves itself. Only the feet and the feathers are ours.
const shells=new WeakMap()
function herd(game,t,dt,quality,rigs){
  for(const b of [...game.ops?.hens?.birds??[],...game.ops?.penned??[],...game.ops?.dogs??[]]){
    if(b.caught || b.gone) continue
    let a=shells.get(b)
    if(!a) shells.set(b,a={x:b.x,d:b.d,heading:b.heading,dog:b.up!=null,pattern:[0,1,2][b.i%3],size:.92+.05*b.i,phase:b.i*1.9,
      stride:0,stepLength:1,pace:0,turn:0,look:0,alert:0,feed:0,speed:0})
    const dx=b.x-a.x,dd=b.d-a.d,rotation=Math.atan2(Math.sin(b.heading-a.heading),Math.cos(b.heading-a.heading))
    const range=distance(b,game.p),ease=1-Math.exp(-dt*9)
    Object.assign(a,{x:b.x,d:b.d,heading:b.heading,speed:b.speed??0,y:game.field.ground(b)+(b.lift??0)})
    a.pace+=(Math.min(1,(b.speed??0)/.38)-a.pace)*ease
    a.alert+=(Number(b.fright>0 || b.up>.3)-a.alert)*ease
    a.feed+=(Number(!!b.feeding)-a.feed)*ease
    a.turn+=((dt?rotation/dt:0)-a.turn)*ease
    a.stepLength=1+.38*clamp((b.speed??0)-1,0,1)
    if(dt) advanceFeet(a,dx,dd,rotation,dt)
    if(range<28) rigs.draw(a,t,range<(quality?9:4),range,game.clock)
  }
}

export function animalMotion(index,rigs){
  const history=new WeakMap()
  return (game,t,dt,quality,tile)=>{
    rigs.reset()
    game.animals??=[]
    game.animals.length=0
    herd(game,t,dt,quality,rigs)
    if(!tile) return
    const {p,field}=game
    // Hens roost at dusk. Only the dogs are up.
    const dark=game.ops?.facts.hour==='night'
    const people=[p,...game.people,...game.locals].filter(a=>a===p||a.hp&&!a.hidden)
      .map(person=>track(history,person,dt))
    // Short substeps keep the sweep smaller than even a chicken's radius.
    const steps=Math.ceil(dt*30)
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){
      const area=field.districts.get(districtKey(tile.i+i,tile.j+j))
      if(!area || distance(area,p)>spacing+10) continue
      const flock=area.animals??=animals(area,index,field,people)
      if(!flock.some(a=>distance(a,p)<35)) continue
      for(let step=0;step<steps;step++){
        // Match the same point in each walker's last frame on slow devices.
        if(steps>1){
          const remaining=dt*(steps-1-step)/steps
          for(const b of people){
            b.x=b.endX-b.vx*remaining
            b.d=b.endD-b.vd*remaining
          }
        }
        for(const a of flock) if(a.fellAt==null && (a.dog || !dark)) roam(a,flock,people,game,t,dt/steps)
      }
      for(const a of flock){
        if(dark && !a.dog) continue
        const range=distance(p,a)
        const detailRange=quality===0?4:quality===1?7:10
        a.near=range<detailRange+(a.near?.45:0)
        if(range<28){
          game.animals.push(a)
          rigs.draw(a,t,a.near,range,game.clock)
        }
      }
    }
  }
}
