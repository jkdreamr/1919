import {chestDrop,clamp,distance,duckDrop,point,rifleHeight} from './field.js'
import {bark} from './squads.js'
import {animalHit,fellAnimal} from './animalHits.js'
import {rifleHit} from './wounded.js'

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
    // The rifle still lies on the spot where he was, and the others have
    // called it out. Whoever comes up again in the same place comes up into
    // the sights. Whoever has moved a few steps starts afresh.
    const known=bead=>bead?.actor===b && t-bead.t<9?bead.amount*clamp(1.9-distance(b,bead),0,1):0
    const kept=Math.max(known(m.bead),.8*known(m.unit?.bead))
    m.track={actor:b,t,x:b.x,d:b.d,y,vx:0,vd:0,vy:0,since:t,calm:t-1.4*kept,bead:kept}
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
  // A bead is drawn on somebody who stands still in plain view. It grows
  // over a second or two and is lost as soon as they move or get down.
  const pace=Math.hypot(prev.vx,prev.vd)
  const still=1-clamp((pace-.5)/2.2,0,1)
  const settle=still>.4?still*dt/m.skill.bead:-dt*1.6
  prev.bead=clamp(prev.bead+settle*(b===game.p?1-.45*b.crouch:1-.45*(b.duck||0)),0,1)
  m.bead={actor:b,t,x:b.x,d:b.d,amount:prev.bead}
  const {unit}=m
  if(unit && (!unit.bead || unit.bead.amount<=prev.bead || t-unit.bead.t>1.5 || distance(unit.bead,b)>1.2)) unit.bead=m.bead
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
  const settling=clamp(1-(game.clock-track.calm)/1.4,0,1)
  const traverse=Math.abs(track.vx*dx+track.vd*dd)
  const shake=1+settling*.42+traverse*.08+m.pressure*(game.covering && a.side<0?1.65:1.05)
  // Angular error grows with range. Two independent triangular errors
  // form a continuous group around the sight, including on partial cover.
  let deviation=(.36+.059*range)*shake*skill.spread*m.nerve/calibration
  // In the dark they aim at the lamp, and he holds it well away from himself.
  // However well he has drawn it, a bead over open sights is worth less the
  // further off a man is.
  const steady=Math.min(skill.steady,1.07-.42*clamp((range-28)/24,0,1))
  if(b===game.p) deviation*=(1.2-steady*track.bead)*(game.held==='lantern'?1.8:1)
  // Between soldiers and fighters it is the same rifle in the same hands,
  // whichever side he is on. Being told whom to shoot steadies anybody.
  // A rifle resting on a wall or a rock shoots straighter than one held up on
  // the run, and that is worth more than numbers.
  else{
    const rested=m.cover?m.settled:a.guardPoint && distance(a,a.guardPoint)<.8
    deviation*=(game.ordered===b || a.command?.target===b?.62:.28+.0103*range)*(rested?.75:1)
    deviation*=(a.side<0?game.scatter:game.drill)??1
  }
  let side=lateral+deviation*(m.roll()-m.roll())
  // The round that opens a fight goes past his ear. It is meant to be heard.
  if(b===game.p && a.side<0 && game.clock<(game.warnUntil??0)){
    side=(m.roll()<.5?-1:1)*(.42+.36*m.roll())
    game.warnings--
    if(!game.warnings) game.warnUntil=0
  }
  const rise=clamp(lagY,-.7,.7)+deviation*.57*(m.roll()-m.roll())
  return {x:center.x+dx*side,d:center.d+dd*side,y:center.y+rise}
}

// Heights at the API boundary are local. Along the ray, interpolate in
// world space, including when the ground rises and falls between actors.
function trace(game,a,point,height=rifleHeight){
  const {field,p}=game
  const y=height+ground(field,a)
  const range=distance(a,point)
  const vx=(point.x-a.x)/range,vd=(point.d-a.d)/range,vy=(point.y-y)/range
  const limit=range+12
  const floor=!field.elevation && vy<0?-height/vy:Infinity
  const impact={surface:game.index===2?'stone':'soil'}
  let stop=field.ray(a.x,a.d,height,vx,vd,vy,Math.min(floor,limit),0,impact)
  let hit=null
  const passes=[]
  function inspect(b){
    if(b===a || !b.hp || b.hidden || b.fugitive) return
    const x=b.x-a.x,d=b.d-a.d
    const t=x*vx+d*vd
    const offset=Math.abs(x*vd-d*vx)
    if(t<=0 || t>stop || offset>1.1) return
    const h=y+t*vy-ground(field,b)
    const feet=b===p?p.jump:0
    const top=b===p?p.y+.16:1.73-duckDrop(b)-1.35*b.down
    if(h<feet || h>top+.65) return
    // Nobody pulls the trigger with a bystander this close to the line, whether
    // she is crossing it or lying beside it.
    const radius=!b.side?.55:h>top-.25?.115:.225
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
  const wildlife=animalHit(game,a,height,vx,vd,vy,stop)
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

// Nobody has fired at him for a while. Let him hear it before he feels it.
function announce(game){
  const {clock}=game
  if(clock-(game.aimedAtPlayer??-99)>9) Object.assign(game,{warnings:game.difficulty==='veteran'?1:2,warnUntil:clock+4})
  game.aimedAtPlayer=clock
}

// Rounds at a place, to keep somebody down there. Whoever has left it is
// safe, and whoever walks back into it is not.
function fireAt(game,a,spot){
  const m=a.mind
  if(m.reloadUntil>game.clock) return
  const range=distance(a,spot)
  const spread=.55+.035*range
  const line={x:spot.x+spread*(m.roll()-m.roll()),d:spot.d+spread*(m.roll()-m.roll()),
    y:.95+.5*m.roll()+ground(game.field,spot)}
  const shot=trace(game,a,line)
  if(shot.hit && shot.hit.side!==-a.side) return
  a.shotTarget=spot
  if(distance(game.p,spot)<2.5){
    // It cracks past just the same, so it counts as fair warning.
    announce(game)
    if(game.warnings && !--game.warnings) game.warnUntil=0
  }
  discharge(game,a,line,shot)
}

export function fireRifle(game,a,calibration){
  const {field,clock,p}=game
  const {target:b,mind:m}=a
  if(!b) return m.suppress && fireAt(game,a,m.suppress)
  const range=distance(a,b)
  if(range<.01 || m.reloadUntil>clock || !b.hp || b.hidden) return
  const sight=b===p?field.exposedPlayer(a,p,rifleHeight):{x:b.x,d:b.d,y:1.23-chestDrop(b)}
  if(!sight || b!==p && !field.visible(a,b,rifleHeight,sight.y)){
    m.blockedUntil=clock+.42
    m.stepAt=clock
    return
  }
  if(b===p && a.side<0) announce(game)
  const line=aim(game,a,sight,range,calibration)
  const shot=trace(game,a,line)
  const {hit}=shot
  if(hit && hit.side!==-a.side){
    // A crossing civilian or squadmate blocks the actual barrel line.
    m.blockedUntil=clock+.42
    m.stepAt=clock
    return
  }
  a.shotTarget=sight
  discharge(game,a,line,shot)
}

function discharge(game,a,line,shot){
  const {field,clock,p}=game
  const m=a.mind
  const {hit,end}=shot
  // Hold the firing direction through the flash, even if the target moves
  // or falls before the next rendered frame.
  a.shotYaw=Math.atan2(line.x-a.x,line.d-a.d)
  a.shotPitch=Math.atan2(line.y-ground(field,a)-rifleHeight,distance(a,line))
  a.fire=1
  a.shotAt=clock
  a.shotOrigin=point(a.x,a.d)
  const hostile=a.side<0
  ;(game.gunfire??={})[hostile?-1:1]={x:a.x,d:a.d,at:clock}
  a.cooldown=(1.2+m.roll()*1.05)*m.skill.cycle
  if(!hostile && game.covering) a.cooldown=.78*m.tempo+.32
  if(hostile){
    game.hostileShotAt=clock
    if(game.encounter) game.encounter.struck??=clock
  }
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
  crackPast(game,shot,a,.56,.23)
  if(shot.wildlife) fellAnimal(game,shot.wildlife.animal,end,shot.stop/720)
  if(!hit) return
  end.flight=shot.stop/720
  if(hit===p) game.damage(p,game.rifleWound,a,a)
  else game.damage(hit,rifleHit(m.roll()),end,a)
}
function crackPast(game,shot,a,weight,gap){
  const {field,clock,p}=game
  for(const {actor,t,miss,h} of shot.passes){
    if(t>=shot.stop) continue
    const pass=shot.at(t)
    if(!field.visible(pass,actor,pass.y,h)) continue
    if(actor===p && miss<.78 && clock>=(game.nextCrack||0)){
      game.nextCrack=clock+gap
      if(a.side<0 && game.mountain && game.difficulty!=='story') game.recoverAt=clock+2.5
      game.emit('nearMiss',pass,a)
    }
    suppress(game,actor,weight*(1-miss/1.2))
  }
}

// One round of a machine gun, from its muzzle along a line. Returns where it
// ended, or nothing if somebody stood there who mustn't be hit.
export function shootAlong(game,{from,line,height,shooter,gun,wound}){
  const {clock,p}=game
  const shot=trace(game,from,line,height)
  const {hit,end}=shot
  if(hit && hit.side!==-from.side) return
  game.gunfire??={}
  game.gunfire[from.side<0?-1:1]={x:from.x,d:from.d,at:clock}
  if(from.side<0) game.hostileShotAt=clock
  if(gun.rounds%3===0) game.warnBystanders({...from,y:height},end)
  if(shot.impact){
    shot.impact.flight=shot.stop/720
    // It eats its way through wood, only not thirty rounds as fast as a rifle.
    if(gun.rounds%5<2) game.sceneryHit(end,shot.impact,shooter)
    else game.emit('impact',end,shot.impact)
  }
  crackPast(game,shot,from,.4,.12)
  if(shot.wildlife) fellAnimal(game,shot.wildlife.animal,end,shot.stop/720)
  if(!hit) return end
  end.flight=shot.stop/720
  if(hit===p){
    // There is time to throw himself down between one round and the next.
    if(clock<(gun.hitAgain??0)) return end
    gun.hitAgain=clock+.24
    game.damage(p,game.rifleWound*wound,from,shooter)
  }else{
    game.damage(hit,rifleHit(Math.random()),end,shooter)
    if(shooter===p){
      game.emit('hit',hit,{flight:end.flight})
      if(!hit.hp || hit.downed) game.emit('resolve',hit,{flight:end.flight})
    }
  }
  return end
}
