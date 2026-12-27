import {chestDrop,clamp,distance,duckDrop,point,rifleHeight} from './field.js'
import {bark} from './squads.js'
import {animalHit,fellAnimal} from './animalHits.js'

const ground=(field,pos)=>field.elevation?.(pos.x,pos.d)??0

// Sample only at sight checks. Extrapolate the last measured velocity, so
// a steady runner is easier to follow than someone changing direction.
export function trackContact(game,a,b){
  const m=a.mind
  const prev=m.track
  const height=b===game.p?b.y-.17:1.23-chestDrop(b)
  const y=height+ground(game.field,b)
  const t=game.clock
  if(!prev || prev.actor!==b || t-prev.t>.65){
    m.track={actor:b,t,x:b.x,d:b.d,y,vx:0,vd:0,vy:0,since:t}
    return
  }
  const dt=t-prev.t
  if(dt<=0) return
  const weight=1-Math.exp(-dt*5)
  const blend=(speed,delta)=>speed+(clamp(delta/dt,-6,6)-speed)*weight
  prev.vx=blend(prev.vx,b.x-prev.x)
  prev.vd=blend(prev.vd,b.d-prev.d)
  prev.vy=blend(prev.vy,y-prev.y)
  Object.assign(prev,{x:b.x,d:b.d,y,t})
}

export function leadTime(m,clock,range){
  return m.skill.lead*clamp(clock-m.track.t+range/720,0,.4)
}

function aim(game,a,sight,range,calibration){
  const {mind:m,target:b}=a
  const {track,skill}=m
  const elevation=ground(game.field,b)
  const dx=(b.d-a.d)/range,dd=-(b.x-a.x)/range
  const center={x:sight.x,d:sight.d,y:sight.y+elevation}
  // Preserve authored perfect/zero calibration for scripted sight checks.
  if(calibration===Infinity) return center
  if(calibration===0) return {x:center.x+.34*dx,d:center.d+.34*dd,y:center.y}

  const lead=leadTime(m,game.clock,range)
  const lagX=track.x-b.x+track.vx*lead
  const lagD=track.d-b.d+track.vd*lead
  const lagY=track.y-elevation-(b===game.p?b.y-.17:1.23-chestDrop(b))+track.vy*lead
  const lateral=clamp(lagX*dx+lagD*dd,-1.8,1.8)
  const settling=clamp(1-(game.clock-track.since)/1.4,0,1)
  const traverse=Math.abs(track.vx*dx+track.vd*dd)
  const shake=1+settling*.42+traverse*.08+m.pressure*(game.covering && a.side<0?1.65:1.05)
  // Angular error grows with range. Two independent triangular errors
  // form a continuous group around the sight, including on partial cover.
  const deviation=(.36+.059*range)*shake*skill.spread*m.nerve*(b===game.p?1:.77)/calibration
  const side=lateral+deviation*(m.roll()-m.roll())
  const rise=clamp(lagY,-.7,.7)+deviation*.57*(m.roll()-m.roll())
  return {x:center.x+dx*side,d:center.d+dd*side,y:center.y+rise}
}

// Heights at the API boundary are local. Along the ray, interpolate in
// world space, including when the ground rises and falls between actors.
function trace(game,a,point){
  const {field,p}=game
  const y=rifleHeight+ground(field,a)
  const range=distance(a,point)
  const vx=(point.x-a.x)/range,vd=(point.d-a.d)/range,vy=(point.y-y)/range
  const limit=range+12
  const floor=!field.elevation && vy<0?-rifleHeight/vy:Infinity
  const impact={surface:game.index===2?'stone':'soil'}
  let stop=field.ray(a.x,a.d,rifleHeight,vx,vd,vy,Math.min(floor,limit),0,impact)
  let hit=null
  const passes=[]
  function inspect(b){
    if(b===a || !b.hp || b.hidden) return
    const x=b.x-a.x,d=b.d-a.d
    const t=x*vx+d*vd
    const offset=Math.abs(x*vd-d*vx)
    if(t<=0 || t>stop || offset>1.1) return
    const h=y+t*vy-ground(field,b)
    const feet=b===p?p.jump:0
    const top=b===p?p.y+.16:1.73-duckDrop(b)-1.35*b.down
    if(h<feet || h>top+.65) return
    const radius=h>top-.25?.115:.225
    if(h<=top && offset<=radius){
      hit=b
      stop=t
    }else if(b.side===-a.side){
      const miss=Math.hypot(offset,Math.max(0,h-top))
      if(miss<1.1) passes.push({actor:b,t,miss,h})
    }
  }
  inspect(p)
  game.people.forEach(inspect)
  game.locals?.forEach(inspect)
  const wildlife=animalHit(game,a,rifleHeight,vx,vd,vy,stop)
  if(wildlife){
    hit=null
    stop=wildlife.range
  }
  function at(t){
    const pos={x:a.x+t*vx,d:a.d+t*vd}
    pos.y=y+t*vy-ground(field,pos)
    return pos
  }
  return {hit,stop,end:at(stop),wildlife,impact:stop<limit && !hit && !wildlife?impact:null,passes,at}
}

function suppress(game,b,amount){
  if(!b.mind) return
  b.mind.pressure=Math.min(1,b.mind.pressure+amount)
  b.mind.stepAt=game.clock
}

export function fireRifle(game,a,calibration){
  const {field,clock,p}=game
  const {target:b,mind:m}=a
  const range=distance(a,b)
  if(range<.01 || m.reloadUntil>clock || !b.hp || b.hidden) return
  const sight=b===p?field.exposedPlayer(a,p,rifleHeight):{x:b.x,d:b.d,y:1.23-chestDrop(b)}
  if(!sight || b!==p && !field.visible(a,b,rifleHeight,sight.y)){
    m.blockedUntil=clock+.42
    m.stepAt=clock
    return
  }
  const line=aim(game,a,sight,range,calibration)
  const shot=trace(game,a,line)
  const {hit,end}=shot
  if(hit && hit.side!==-a.side){
    // A crossing civilian or squadmate blocks the actual barrel line.
    m.blockedUntil=clock+.42
    m.stepAt=clock
    return
  }
  a.shotTarget=sight
  // Hold the firing direction through the flash, even if the target moves
  // or falls before the next rendered frame.
  a.shotYaw=Math.atan2(line.x-a.x,line.d-a.d)
  a.shotPitch=Math.atan2(line.y-ground(field,a)-rifleHeight,distance(a,line))
  a.fire=1
  a.shotAt=clock
  a.shotOrigin=point(a.x,a.d)
  const hostile=a.side<0
  a.cooldown=hostile?(1.35+m.roll()*1.4)*m.skill.cycle:1.2+m.roll()
  if(!hostile && game.covering) a.cooldown=.78*m.tempo+.32
  if(--m.rounds===0){
    m.rounds=5
    m.reloadUntil=clock+1.9*m.tempo
    bark(game,a,'reload')
    a.cooldown=Math.max(a.cooldown,m.reloadUntil-clock+.7)
  }
  m.stepAt=clock+.13
  game.emit(hostile?'enemy':'ally',a,end)
  game.warnBystanders(a,end)
  if(shot.impact){
    shot.impact.flight=shot.stop/720
    game.sceneryHit(end,shot.impact,a)
  }
  for(const {actor,t,miss,h} of shot.passes){
    if(t>=shot.stop) continue
    const pass=shot.at(t)
    if(!field.visible(pass,actor,pass.y,h)) continue
    if(actor===p && miss<.78 && clock>=(game.nextCrack||0)){
      game.nextCrack=clock+.23
      if(hostile && game.mountain && game.difficulty!=='story') game.recoverAt=clock+2.5
      game.emit('nearMiss',pass,a)
    }
    suppress(game,actor,.56*(1-miss/1.2))
  }
  if(shot.wildlife) fellAnimal(game,shot.wildlife.animal,end,shot.stop/720)
  if(!hit) return
  end.flight=shot.stop/720
  if(hit===p) game.damage(p,game.rifleWound,a,a)
  else if(hit.story){
    hit.stun=.45
    suppress(game,hit,1)
    game.emit('impact',end)
  }else game.damage(hit,hostile?21:32,end,a)
}
