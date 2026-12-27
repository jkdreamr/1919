import {checkGaze} from './attention.js'
import {distance} from './field.js'

// Live actors share the same ground plane. Resolve contacts after both
// authored paths and free movement, keeping the scenery collision checks.
function radius(a){
  if(a.role==='player') return .46
  if(a.role==='child'||a.role==='sister') return .29
  return .385
}

function yieldWeight(a){
  // A passerby must go around a stationary reader or rescuer. If pinned
  // against scenery, the second push in separate still clears the contact.
  if(a.role==='player') return a.speed>.05?.45:0
  if(a.ambient||!a.story||a.side===1||a.activity==='escape') return 1
  return a.walk?.7:0
}

function shift(field,a,nx,nd,amount){
  const startX=a.x,startD=a.d
  field.move(a,nx*amount,nd*amount)
  return (a.x-startX)*nx+(a.d-startD)*nd
}

function separate(field,a,b){
  const dx=b.x-a.x,dd=b.d-a.d
  const paired=a.support && a.support===-b.support
  // Someone sitting by a fire leaves room for a leg, and a friend who has
  // the player penned in against something turns a shoulder.
  const friend=a.role==='player' && b.side>=0
  const limit=paired ? .52 : friend && a.squeeze>0 ? .12 : friend && b.seated ? .56 : radius(a)+radius(b)
  const squared=dx*dx+dd*dd
  if(squared>=limit*limit) return false
  // People on opposite sides of a thin fence cannot push one another.
  if(!field.visible(a,b,.25,.25)) return false
  const length=Math.sqrt(squared)
  const nx=length?dx/length:1,nd=length?dd/length:0
  const overlap=limit-length+.001
  const weightA=yieldWeight(a),weightB=yieldWeight(b)
  const amount=overlap*weightA/(weightA+weightB||1)
  let remaining=overlap
  if(amount>0) remaining-=shift(field,a,-nx,-nd,amount)
  // Nobody shoves the player aside to get through. A man with no room for a
  // step doesn't take it.
  if(remaining>.0001 && !weightA && a.role==='player' && b.stood){
    remaining-=shift(field,b,nx,nd,remaining)
    if(remaining>.0001 && distance(a,b.stood)>distance(a,b)){
      b.x=b.stood.x
      b.d=b.stood.d
      remaining=limit-distance(a,b)
    }
  }
  if(remaining>.0001){
    remaining-=shift(field,b,nx,nd,remaining)
    if(remaining>.0001) field.move(a,-nx*remaining,-nd*remaining)
  }
  return true
}

// A collision may have cancelled an entire stride. Keep a motion estimate
// across the tiny remainder step at the end of a rendered frame.
function finishStride(a,clock){
  const dt=clock-a.strideAt
  if(dt>1e-6 && dt<.3 && a.walk){
    const speed=Math.hypot(a.x-a.strideX,a.d-a.strideD)/dt
    a.walk=speed<.05?0:Math.min(a.walk,speed)
  }else if(dt>=0 && dt<=1e-6){
    a.walk=a.lastStride
    return
  }
  a.strideAt=clock
  a.strideX=a.x
  a.strideD=a.d
  a.lastStride=a.walk
}

// A shoulder can cancel the player's stride as completely as a wall can.
// Report the ground actually covered, not the ground the keys asked for.
function settle(game){
  const {p,clock,strideFrom:from}=game
  if(!from || !p.speed || p.jump || p.slide || game.vault) return
  const dt=clock-from.t
  if(dt<=1e-6) return
  const speed=distance(p,from)/(dt*from.scale)
  p.squeeze=Math.max(0,(p.squeeze??0)-dt)
  if(speed>p.speed-.05){p.penned=0;return}
  p.penned=speed<.35?(p.penned??0)+dt:0
  if(p.penned>.45 && [...game.people,...game.locals].some(a=>a.hp && a.side>=0 && !a.hidden && distance(a,p)<1)) p.squeeze=1.4
  p.speed=speed
  if(speed<.9) game.stalled=true
}

export function spaceActors(game){
  const actors=[game.p]
  for(const a of [...game.people,...game.locals]){
    // The dying man stays where he lies while his friend kneels against him.
    // A body being carried or dragged is part of whoever has hold of him.
    if(a.hp&&!a.hidden&&!a.carriedBy&&!a.carrying&&!a.draggedBy&&!(a.down&&a===game.tags?.lee&&game.farewellSide)) actors.push(a)
  }
  for(let pass=0;pass<5;pass++){
    let touching=false
    for(let i=0;i<actors.length;i++){
      const a=actors[i]
      for(let j=i+1;j<actors.length;j++){
        const b=actors[j]
        if(Math.abs(a.x-b.x)>1||Math.abs(a.d-b.d)>1) continue
        if(separate(game.field,a,b)) touching=true
      }
    }
    if(!touching) break
  }
  settle(game)
  for(const a of actors){
    if(a!==game.p){
      a.stood??={x:0,d:0}
      a.stood.x=a.x
      a.stood.d=a.d
    }
    if(a.gaze) checkGaze(game,a)
    if(!a.side && !a.march && !a.seated) finishStride(a,game.clock)
  }
}
