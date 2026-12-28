import {bearing,clamp,distance,duckDrop,point} from './field.js'
import {rouse} from './contacts.js'
import {mindOf} from './fighters.js'
import {strike} from './objects.js'
import {bark} from './squads.js'
import {toppleGuns} from './machineGun.js'
import {shove} from './melee.js'
import {letGo} from './wounded.js'

// A grenade is mostly a way of making people move. Both sides throw the same
// one: it leaves the hand, falls, bounces and rolls, and four seconds after
// the pin it goes off. Anybody who sees it land knows how long that is.
export const fuse=4
const reachOf=8.2          // metres at which the last splinters still count
const gravity=9.8
const swing=.3             // seconds between letting go of the key and of the grenade
const small=.055           // half its height, lying down

const local=(field,g)=>g.h-field.ground(g)

// ---- Flight ---------------------------------------------------------------
// Off a wall it keeps a third of its speed, off the ground less. Which way a
// wall faces is read from where on the block it struck.
function bounce(g,block,y){
  let nx=0,nd=0,ny=0
  if(block){
    let least=Math.abs(y-(block.h??0))
    const side=(gap,x,d)=>{if(Math.abs(gap)<least){least=Math.abs(gap);nx=x;nd=d}}
    side(g.x-block.left,-1,0)
    side(block.right-g.x,1,0)
    side(g.d-block.start,0,-1)
    side(block.end-g.d,0,1)
    if(!nx && !nd) ny=1
  }else ny=1
  const into=g.vx*nx+g.vd*nd+g.vy*ny
  if(into>=0) return 0
  g.vx-=1.3*into*nx
  g.vd-=1.3*into*nd
  g.vy-=1.27*into*ny
  const keep=ny?.6:.8
  g.vx*=keep
  g.vd*=keep
  if(!ny) g.vy*=.8
  return -into
}
const impact={}
// One short step. Returns how hard it struck something, if it did.
function fly(field,g,dt){
  if(g.lying){
    // It rolls on until the ground stops it, and further on a slope.
    if(field.elevation){
      g.vx+=(field.elevation(g.x-.2,g.d)-field.elevation(g.x+.2,g.d))*10*dt
      g.vd+=(field.elevation(g.x,g.d-.2)-field.elevation(g.x,g.d+.2))*10*dt
    }
    const speed=Math.hypot(g.vx,g.vd),slower=Math.max(0,speed-3.4*dt)
    if(slower<.05) return g.vx=g.vd=0
    g.vx*=slower/speed
    g.vd*=slower/speed
    impact.block=null
    const reach=dt+.05/slower
    if(field.ray(g.x,g.d,.12,g.vx,g.vd,0,reach,0,impact)<reach && impact.block){
      bounce(g,impact.block,.12)
      return 0
    }
    g.x+=g.vx*dt
    g.d+=g.vd*dt
    g.h=field.ground(g)+small
    g.turn+=slower*dt/small*.5
    return 0
  }
  impact.block=null
  const t=field.ray(g.x,g.d,local(field,g),g.vx,g.vd,g.vy,dt,0,impact)
  const step=t<dt?t*.98:dt
  g.x+=g.vx*step
  g.d+=g.vd*step
  g.h+=g.vy*step
  g.vy-=gravity*dt
  g.turn+=dt*g.spin
  if(t<dt && impact.block) return bounce(g,impact.block,g.h-(impact.block.base??0))
  const floor=field.ground(g)
  if(g.h>=floor+small) return 0
  g.h=floor+small
  const struck=bounce(g,null)
  if(g.vy<1.1){
    g.vy=0
    g.lying=true
  }
  return struck
}

// The throw that a pair of arms and a look upward give. Running helps a little.
export function throwFrom(p){
  const lift=clamp(p.pitch+.33,-1.2,1.25)
  const speed=14.6-2.8*p.crouch
  const flat=Math.cos(lift)*speed+p.speed*.45*p.sprint
  const x=Math.sin(p.yaw),d=Math.cos(p.yaw)
  return {x:p.x+.28*d+.3*x,d:p.d-.28*x+.3*d,vx:x*flat,vd:d*flat,vy:Math.sin(lift)*speed}
}
const start=(game,{x,d,vx,vd,vy},height)=>({x,d,h:game.field.ground({x,d})+height,vx,vd,vy,turn:0,spin:9,lying:false})

// Where it would come to rest. `path` collects the first part of the flight.
export function foresee(game,from,height,path,seconds=fuse-swing){
  const g=start(game,from,height)
  let touched=false
  if(path) path.length=0
  for(let i=0;i<seconds*60;i++){
    if(path && !touched && i%2===0) path.push(g.x,g.h,g.d)
    if(fly(game.field,g,1/60)>0) touched=true
    if(g.lying && !g.vx && !g.vd) break
  }
  return g
}

// ---- The player -----------------------------------------------------------
const free=game=>!game.handsBusy && !game.swap && game.p.hp>0 && !game.manning && !game.hauling && !game.locked &&
  (game.kind==='long' || game.kind==='short')
export const canThrow=game=>game.p.grenades>0 && free(game)

// Somebody else's, lying at his feet. There may be time to send it back.
export function atFeet(game){
  if(!game.grenades?.length || !free(game)) return null
  return game.grenades.find(g=>g.lying && distance(g,game.p)<1.5 && g.until-game.clock>.45)
}

// Nobody of ours, and nobody who has nothing to do with it, where it lands.
function harmless(game,spot){
  const near=a=>a.side>=0 && a.hp>0 && !a.hidden && !a.dummy && distance(a,spot)<(a.side?4.2:6.5) &&
    game.field.visible(spot,a,.4,1)
  return !game.people.some(near) && !game.locals?.some(near)
}

export function handleGrenade(game,input){
  const {p,clock,arm}=game
  const down=!!input.grenade,pressed=down && !game.grenadeKey
  game.grenadeKey=down
  if(!arm){
    if(!pressed) return
    const back=atFeet(game)
    if(!back && !canThrow(game)) return
    // Loading can wait. What is lying there can't.
    game.reload=0
    game.arm={at:clock,back,path:[],lookAt:0}
    if(back) remove(game,back)
    game.emit(back?'grasp':'pin',p)
    return
  }
  if(p.hp<=0 || game.vault || game.manning){
    game.arm=null
    return
  }
  if(arm.back && arm.back.until-clock<.05){
    // He held on to it too long.
    game.arm=null
    explode(game,{x:p.x,d:p.d,y:1.2},{shooter:arm.back.shooter})
    return
  }
  if(arm.let!=null){
    if(clock-arm.let<swing) return
    game.arm=null
    launch(game,throwFrom(p),p.y+.08,{shooter:p,until:arm.back?.until??arm.let+fuse})
    if(!arm.back) p.grenades--
    p.threwAt=clock
    game.emit('throw',p)
    return
  }
  // Both hands back on the rifle: he has thought better of it.
  if(!arm.back && (input.aim || input.fire)){
    game.arm=null
    return
  }
  if(clock>=arm.lookAt){
    arm.lookAt=clock+.05
    arm.end=foresee(game,throwFrom(p),p.y+.08,arm.path)
    arm.safe=harmless(game,arm.end)
  }
  if(down && !arm.back) return
  if(arm.safe){
    arm.let=clock
    return
  }
  game.holdFireUntil=clock+1.1
  warn(game,arm.end)
  // One that is already burning can still go somewhere else.
  if(!arm.back) game.arm=null
}
// The nearest friend says why not.
function warn(game,spot){
  const mate=game.people.filter(a=>a.side===1 && a.hp>0 && !a.hidden && !a.downed && distance(a,game.p)<18)
    .sort((a,b)=>distance(a,spot)-distance(b,spot))[0]
  if(mate) bark(game,mate,'ours')
}

export function launch(game,from,height,{shooter,until=game.clock+fuse}){
  const g=Object.assign(start(game,from,height),{shooter,until,at:game.clock,spin:7+5*Math.random(),seen:new Set(),called:new Set()})
  ;(game.grenades??=[]).push(g)
  return g
}
function remove(game,g){
  g.done=true
  game.grenades.splice(game.grenades.indexOf(g),1)
}

// ---- The bang -------------------------------------------------------------
// What stands between counts for everything. Three heights of a body are
// asked after separately, so a low wall saves whoever is down behind it.
function share(game,spot,a){
  const {field,p}=game
  const top=a===p?p.y:1.6-duckDrop(a)-1.3*(a.down||0)
  let open=0
  for(const y of [.2,.55*top+.05,top]){
    if(field.ray(spot.x,spot.d,spot.y,a.x-spot.x,a.d-spot.d,Math.max(.12,y)-spot.y+field.rise(spot,a),1)===1) open++
  }
  return open/3
}
export const blastDamage=range=>150*clamp(1-(range-1.7)/(reachOf-1.7),0,1)**1.75

export function explode(game,{x,d,y=.35},{shooter,power=1}={}){
  const {field,p,clock}=game
  const spot={x,d,y:Math.max(.25,y)}
  game.emit('blast',spot,{size:Math.sqrt(power)})
  const smokes=game.smokes??=[]
  smokes.push({x,d,r:2.5*Math.sqrt(power),at:clock,life:4.6})
  if(smokes.length>8) smokes.shift()
  veil(game)
  // Whoever has no rifle runs from this as he would from a shot.
  game.lastBlast={x,d,shotAt:clock,side:-1}
  const reached=new Set([p,...game.people,...game.locals??[]])
  for(const a of reached) if(a.hp>0 && !a.hidden && !a.inArms) struck(game,a,spot,shooter,power)
  for(const thing of field.things?.values()??[]) batter(game,thing,spot,shooter,power)
  toppleGuns(game,spot,power)
}
function struck(game,a,spot,shooter,power){
  const {p,clock,field}=game
  const range=distance(a,spot)
  if(a.side<0 && range<60) rouse(game,a,shooter)
  if(range>18) return
  const open=share(game,spot,a)
  let amount=blastDamage(range/power)*open
  // Flat on the ground most of it goes over him.
  if((a.down>.6 || a===p && p.crouch>.7) && range>2) amount*=.62
  if(a===p){
    deafen(game,clamp(1-(range-2)/11,0,1)*(.45+.55*open))
    if(range<9) game.shoved={at:clock,yaw:bearing(spot,p),amount:(1-range/9)*(.35+.65*open)}
  }else if(a.side && a.mind){
    a.mind.pressure=Math.min(1,a.mind.pressure+(range<reachOf?1:.5))
    a.mind.stepAt=clock
    a.mind.lowUntil=Math.max(a.mind.lowUntil,clock+.7)
  }
  if(amount<4) return
  if(!a.seated && !a.onCart && !a.carriedBy){
    const push=1.15*clamp(1-range/reachOf,0,1)*open/(range||1)
    shove(game,a,(a.x-spot.x)*push,(a.d-spot.d)*push,.32)
  }
  game.damage(a,amount,a===p?spot:{x:a.x,d:a.d,y:.9},shooter)
  if(a!==p && a.hp>0){
    a.stun=Math.max(a.stun,.5+.7*open)
    a.duck=Math.max(a.duck||0,.7)
  }
}

// Things take it as a handful of rounds each, whatever is nearest most of them.
function batter(game,thing,spot,shooter,power){
  if(thing.cleared) return
  const reach=4.2*power
  for(const block of thing.blocks){
    if(block.destroyed) continue
    const end={x:clamp(spot.x,block.left,block.right),d:clamp(spot.d,block.start,block.end),y:Math.min(block.h*.6,.6)}
    const rounds=Math.ceil(9*power*(1-distance(spot,end)/reach))
    for(let n=0;n<rounds && !block.destroyed;n++) strike(game,thing,end,{block,surface:block.surface},shooter)
  }
}

export function deafen(game,amount){
  if(amount<.08 || amount<=ringing(game)) return
  game.deaf={at:game.clock,amount}
  game.emit('ringing',amount)
}
// How much of his hearing is gone, 0 to 1.
export function ringing({deaf,clock}){
  return deaf?deaf.amount*clamp(1-(clock-deaf.at)/(1.6+3.4*deaf.amount),0,1):0
}

// ---- Smoke ----------------------------------------------------------------
// It stands a moment and nobody sees through it. A chapter may have its own.
const thickness=(s,clock)=>s.r*clamp((clock-s.at)/.35,0,1)*clamp((s.life-(clock-s.at))/1.4,0,1)
function veil(game){
  const {field}=game
  if(field.veil===game) return
  // Chapters are played again on the same field.
  if(!field.veil) field.chapterSmoke=field.obscured
  field.veil=game
  field.obscured=(a,b)=>game.smokes.some(s=>crosses(a,b,s,thickness(s,game.clock))) || !!field.chapterSmoke?.(a,b)
}
function crosses(a,b,s,r){
  if(r<.4) return false
  const x=b.x-a.x,d=b.d-a.d,l=x*x+d*d
  if(l<4) return false
  const t=clamp(((s.x-a.x)*x+(s.d-a.d)*d)/l,0,1)
  return Math.hypot(a.x+t*x-s.x,a.d+t*d-s.d)<r
}

// ---- Everybody else -------------------------------------------------------
const bound=a=>a.held || a.captive || a.carriedBy || a.draggedBy || a.onCart || a.inArms || a.staged || a.hostage || a.yielded || a.seated

// Whoever sees it, or is shouted at by somebody who does, gets away from it.
function warned(game,g){
  const {field,clock}=game
  let shout
  for(const a of game.people){
    if(g.seen.has(a) || !(a.hp>0) || a.hidden || a.downed || a.down>.4 || a.dummy || distance(a,g)>7.4) continue
    if(a===g.shooter && clock-g.at<1.2) continue
    const told=[...g.seen].some(b=>b.side===a.side && distance(a,b)<5)
    if(!told && !field.visible(g,a,.25,1.4)) continue
    g.seen.add(a)
    if(bound(a) || game.rescue?.holds(a)) continue
    const m=mindOf(a)
    a.dodge={g,from:clock+.16+.3*m.roll(),to:null}
    if(a.side && (!shout || distance(a,g)<distance(shout,g))) shout=a
  }
  if(shout && !g.called.has(shout.side)){
    g.called.add(shout.side)
    bark(game,shout,'grenade')
  }
}

// A place he can reach in time: out of the way, or round a corner from it.
function refuge(game,a,g,left){
  const {field}=game
  const away=bearing(g,a),far=Math.max(0,left-.25)*4.3
  let best,score=distance(g,a)+1.2
  for(let i=0;i<9;i++) for(const reach of [6.2,3.4]){
    const run=Math.min(reach,far)
    if(run<1.4) continue
    const yaw=away+(i%2?1:-1)*Math.ceil(i/2)*.42
    const spot=point(a.x+run*Math.sin(yaw),a.d+run*Math.cos(yaw))
    if(!field.open(spot.x,spot.d,.4) || !field.visible(a,spot,.25,.25,.34)) continue
    const value=Math.min(distance(g,spot),reachOf)+(field.visible(g,spot,.4,.7)?0:5)-run*.35
    if(value>score){
      score=value
      best=spot
    }
  }
  return best
}

// Drop every plan he had. The place he was holding is where it landed.
function forget(a,clock){
  a.waypoint=null
  if(a.mind) Object.assign(a.mind,{cover:null,settled:false,up:false,order:null,step:null,crawl:null,coverAt:clock+.3,decideAt:clock})
}

// True while a grenade is all he can think about.
export function dodge(game,a,dt){
  const t=a.dodge
  if(!t) return false
  const {clock}=game,{g}=t
  if(clock<t.from) return false
  const past=g.done?clock>g.until+.35 || clock<g.until-.1:distance(a,g)>9.5 && !t.flat
  if(past){
    a.dodge=null
    a.rising=a.down>0
    forget(a,clock)
    return false
  }
  a.target=null
  if(!t.tried){
    t.tried=true
    t.to=refuge(game,a,g,g.until-clock)
    a.lob=a.rush=null
    // Nobody runs from that with a man by the collar.
    if(a.hauls) letGo(a)
    forget(a,clock)
  }
  if(t.to && !t.flat && g.until-clock>.3 && distance(a,t.to)>.3){
    a.duck=(a.duck||0)*Math.exp(-dt*12)
    game.walk(a,t.to,4.9,dt)
    return true
  }
  // Too late for that. Down, with his arms over his head.
  t.flat=true
  a.down=Math.min(1,a.down+dt*3.4)
  a.rising=false
  return true
}

// ---- Theirs ---------------------------------------------------------------
const nerves={story:{still:10,between:24},resistance:{still:7,between:15},veteran:{still:5,between:10}}
export const windup=1.25

// Who hasn't moved for how long. Three steps start the count again.
export function stayPut(game,a){
  const s=a.stay
  if(!s || Math.hypot(a.x-s.x,a.d-s.d)>2.4) a.stay={x:a.x,d:a.d,at:game.clock}
}
// Up at half a right angle and over whatever he is hiding behind.
export function lobAt(game,a,spot,lift=.82){
  const rise=game.field.rise(a,spot)-1.75
  // It runs on a little after it lands, so it is thrown a little short.
  const fall=Math.max(2,distance(a,spot)-1.3)
  const speed=Math.sqrt(gravity*fall*fall/(2*Math.cos(lift)**2*Math.max(.5,fall*Math.tan(lift)-rise)))
  if(speed>17.5) return null
  const yaw=bearing(a,spot),x=Math.sin(yaw),d=Math.cos(yaw),flat=Math.cos(lift)*speed
  return {x:a.x+.35*x,d:a.d+.35*d,vx:x*flat,vd:d*flat,vy:Math.sin(lift)*speed}
}
// One of them has had enough of a man who won't come out.
export function considerLob(game,a){
  const {clock,p}=game,m=a.mind
  if(!(a.grenades>0) || a.lob || a.rush || a.gun || clock<(game.nextLob??0) || clock<(m.lobAt??0) || m.pressure>.5 || a.stun>0) return false
  m.lobAt=clock+.6+.5*m.roll()
  const pace=nerves[game.difficulty]??nerves.resistance
  const e=m.evidence,b=a.target??(e?.kind==='saw' && clock-e.t<9?p:null)
  if(!b?.stay || !(b.hp>0) || distance(a,b)<9 || distance(a,b)>23.5 || clock-b.stay.at<pace.still) return false
  const aim=point(b.stay.x+(m.roll()-.5)*2.2,b.stay.d+(m.roll()-.5)*2.2)
  const from=lobAt(game,a,aim)
  if(!from) return false
  const end=foresee(game,from,1.75)
  if(distance(end,b)>3.4 || distance(a,end)<7.5 || game.people.some(c=>c!==a && c.hp>0 && !c.hidden && c.side<=0 && distance(c,end)<7)) return false
  a.lob={at:clock,from}
  a.waypoint=null
  game.nextLob=clock+pace.between*(.8+.5*m.roll())
  bark(game,a,'throw')
  return true
}
export function lobbing(game,a){
  const {lob}=a
  if(!lob) return false
  const {clock}=game,age=clock-lob.at
  // Hit in the middle of it, and it is lying among them.
  if(a.stun>0){
    a.lob=null
    if(age>.45 && !lob.gone) fumble(game,a)
    return false
  }
  a.yaw=Math.atan2(lob.from.vx,lob.from.vd)
  a.duck=(a.duck||0)*.8
  if(!lob.gone && age>=windup){
    lob.gone=true
    a.grenades--
    launch(game,{...lob.from,x:a.x+.35*Math.sin(a.yaw),d:a.d+.35*Math.cos(a.yaw)},1.75,{shooter:a,until:clock+fuse-.35})
    game.emit('throw',a)
  }
  if(age>windup+.45) a.lob=null
  return true
}
function fumble(game,a){
  a.grenades--
  launch(game,{x:a.x+.3,d:a.d,vx:.4,vd:.3,vy:.5},1.1,{shooter:a,until:game.clock+fuse-1})
}

export function grenadesTick(game,dt){
  const {grenades,clock,field}=game
  for(const a of game.people) if(a.lob && (!a.hp || a.downed)){
    // It was already in his hand.
    if(!a.lob.gone && clock-a.lob.at>.45) fumble(game,a)
    a.lob=null
  }
  if(!grenades?.length) return
  for(const g of [...grenades]){
    for(let left=dt;left>0;left-=1/60){
      const hard=fly(field,g,Math.min(left,1/60))
      if(hard>1.2 && clock-(g.knockAt??-1)>.09){
        g.knockAt=clock
        game.emit('knocked',{x:g.x,d:g.d,y:local(field,g)},Math.min(1,hard/7))
      }
    }
    if(clock>=g.until){
      remove(game,g)
      explode(game,{x:g.x,d:g.d,y:local(field,g)+.12},{shooter:g.shooter})
    }else if(g.lying || clock-g.at>.9) warned(game,g)
  }
}
// The one the player has to know about.
export function threatening(game){
  let near=null,least=7.5
  for(const g of game.grenades??[]){
    const range=distance(g,game.p)
    if(range<least && (g.shooter!==game.p || g.lying)){
      least=range
      near=g
    }
  }
  return near
}
