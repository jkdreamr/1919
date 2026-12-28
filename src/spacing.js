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

function separate({field,clock},a,b,aside){
  // Whoever is up on a cart, or being handed up over its tail, has his place there.
  if(a.onCart || b.onCart) return false
  const dx=b.x-a.x,dd=b.d-a.d
  const paired=a.support && a.support===-b.support
  // Someone sitting by a fire leaves room for a leg, and a friend who has
  // the player penned in against something turns a shoulder.
  const friend=a.role==='player' && b.side>=0
  // In a gate too narrow for two, people who have stood chest to chest for a
  // moment turn sideways and go past each other. The same with a man who
  // stays in the doorway, only that they give him longer.
  const slim=a.role==='player' ? friend && b.slim : a.side*b.side>=0 && Math.max(a.slim||0,b.slim||0)
  const room=friend && b.seated ? .56 : radius(a)+radius(b)
  const limit=paired ? .52 : friend && a.squeeze>0 ? .12 : slim ? room+(.32-room)*slim : room
  const squared=dx*dx+dd*dd
  // Each of them keeps to his own right.
  if(aside && slim && squared<1 && Math.cos(a.yaw-b.yaw)<0){
    for(const c of [a,b]) if(c.role!=='player') shift(field,c,Math.cos(c.yaw),-Math.sin(c.yaw),aside)
  }
  if(squared>=limit*limit) return false
  // People on opposite sides of a thin fence cannot push one another.
  if(!field.visible(a,b,.25,.25)) return false
  if(a.role==='player' && !b.side && a.speed>1.7) b.bumped=clock
  const length=Math.sqrt(squared)
  const nx=length?dx/length:1,nd=length?dd/length:0
  const overlap=limit-length+.001
  const weightA=yieldWeight(a),weightB=yieldWeight(b)
  const amount=overlap*weightA/(weightA+weightB||1)
  let remaining=overlap
  if(amount>0) remaining-=shift(field,a,-nx,-nd,amount)
  // Nobody shoves the player aside to get through. A man with no room for a
  // step doesn't take it. A hair's breadth is only the ground being uneven:
  // whoever is stopped for that marches on the spot at his shoulder.
  if(remaining>.0001 && !weightA && a.role==='player' && b.stood){
    remaining-=shift(field,b,nx,nd,remaining)
    if(remaining<.004) return true
    if(distance(a,b.stood)>distance(a,b)){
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

// Whoever walks for a second and is still in the same place is stuck behind
// somebody. It stays true for a while after he has got going again.
function jam(a,clock,dt){
  // Turning a shoulder takes a moment, and so does turning back.
  a.slim=Math.max(0,Math.min(1,(a.slim||0)+(a.jam>0?dt*2.5:-dt)))
  const from=a.setOut
  if(!a.walk || !from || clock-from.t>1.3) return a.setOut={x:a.x,d:a.d,t:clock},a.jam=a.walk?a.jam:0
  if(clock-from.t<1) return
  const stuck=distance(a,from)<.3
  a.setOut={x:a.x,d:a.d,t:clock}
  a.jam=stuck?(a.jam||0)+1:Math.max(0,(a.jam||0)-.5)
}

export function spaceActors(game){
  const actors=[game.p]
  for(const a of [...game.people,...game.locals]){
    // The dying man stays where he lies while his friend kneels against him.
    // A body being carried or dragged is part of whoever has hold of him.
    // Nor can a rider be pushed out of his saddle.
    if(a.hp&&!a.hidden&&!a.riding&&!a.carriedBy&&!a.carrying&&!a.draggedBy&&!(a.down&&a===game.tags?.lee&&game.farewellSide)) actors.push(a)
  }
  const dt=Math.max(0,Math.min(.05,game.clock-(game.spacedAt??game.clock)))
  game.spacedAt=game.clock
  for(let pass=0;pass<5;pass++){
    let touching=false
    for(let i=0;i<actors.length;i++){
      const a=actors[i]
      for(let j=i+1;j<actors.length;j++){
        const b=actors[j]
        if(Math.abs(a.x-b.x)>1||Math.abs(a.d-b.d)>1) continue
        if(separate(game,a,b,pass?0:dt*.7)) touching=true
      }
    }
    if(!touching) break
  }
  settle(game)
  for(const a of actors){
    if(a!==game.p){
      jam(a,game.clock,dt)
      a.stood??={x:0,d:0}
      a.stood.x=a.x
      a.stood.d=a.d
    }
    if(a.gaze) checkGaze(game,a)
    if(!a.side && !a.march && !a.seated) finishStride(a,game.clock)
  }
}
