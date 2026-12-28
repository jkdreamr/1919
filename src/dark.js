import {bearing,distance} from './field.js'
import {bark} from './squads.js'

// Night, and what a player can do with it besides shooting.
//
// A chapter says how well a body shows with plan.light(ops,body,looker), or
// sets game.dark={ambient,lamps:[{x,d}]} and leaves the rest to this file.
// From there on soldiers see as far as the light lets them, look for a lost
// man in pairs with a lantern, and go to see about anything that is lured:
//
//   lure(game,'lantern',spot)   a light hung where nobody ought to be
//   lure(game,'thrown',spot)    a stone, a jar, a bottle landing
//   lure(game,'horse',spot)     lure(game,'door',spot)     lure(game,'fire',spot)
//   a.dummy=true                a coat on a stick, on side 0
//
// Two men go to look. Whoever gets there and finds nothing says so, and that
// thing never works on anybody again.
export const isDark=game=>!!(game.ops?.plan.light || game.dark)

// How well somebody can be made out: .3 in an open field, 1 under a lamp.
export function lit(game,b,a){
  const {ops,clock,dark}=game
  if(!isDark(game)) return 1
  let value=ops?.plan.light?.(ops,b,a) ?? dark.ambient??.3
  // The flash gives a rifle away for a moment, whoever holds it.
  if(clock-(b.shotAt??-9)<.6) value=Math.max(value,1.5)
  if(b.lantern) value=Math.max(value,1.6)
  // A lantern shows whoever is near it to everyone, not just to its owner.
  for(const c of game.people){
    if(!c.lantern || c===b || !c.hp || c.hidden) continue
    const range=distance(b,c)
    if(range<6.5) value=Math.max(value,1.15-range/7)
  }
  for(const at of dark?.lamps??[]) if(!at.out) value=Math.max(value,1-Math.max(0,distance(at,b)-2)/7)
  return value
}

// How far each thing is seen and heard, and for how long it is still news.
const kinds={
  lantern:{seen:62,heard:0,lasts:60},
  fire:{seen:75,heard:0,lasts:60},
  thrown:{seen:0,heard:16,lasts:1.2},
  horse:{seen:22,heard:30,lasts:2},
  door:{seen:0,heard:19,lasts:1.2}
}
export function lure(game,kind,spot,rest){
  const {clock}=game
  const list=game.lures=(game.lures??[]).filter(b=>clock<b.until || kinds[b.kind].seen)
  const bait={kind,x:spot.x,d:spot.d,y:spot.y??1.3,...kinds[kind],by:[],...rest}
  bait.until??=clock+bait.lasts
  list.push(bait)
  game.emit('lure',bait)
  return bait
}

// What a man has just noticed that he ought to go and see about. Two of them
// go. The others know that somebody has it in hand.
export function noticed(game,a){
  const {clock,field}=game
  for(const bait of game.lures??[]){
    if(bait.done || clock>bait.until || bait.by.includes(a)) continue
    const going=bait.by.filter(b=>b.hp>0 && !b.fled)
    if(going.length>1) continue
    const range=distance(a,bait)
    const heard=range<bait.heard*(field.visible(a,bait,1.55,1.4)?1:.6)
    const seen=!heard && range<bait.seen && Math.cos(bearing(a,bait)-a.yaw)>.1 && field.visible(a,bait,1.55,bait.y)
    if(!heard && !seen) continue
    bait.by.push(a)
    a.bait=bait
    bark(game,a,seen?'light':'heard')
    return bait
  }
}

// He stands in front of it. There is nobody here.
export function inspect(game,a){
  const {bait}=a
  if(!bait || distance(a,bait)>2.6) return false
  a.bait=null
  if(!bait.done){
    bait.done=true
    bark(game,a,kinds[bait.kind].seen?'fooled':'clear')
  }
  return true
}

// Close enough to see the stick, or he has put enough holes in it.
export function seeThrough(game,a,b){
  if(b.known || !(distance(a,b)<(isDark(game)?6:9) || b.holes>5)) return
  b.known=true
  for(const c of game.people) if(c.target===b) c.target=null
  if(distance(a,b)<40) bark(game,a,'fooled')
}

// One of a pair takes the light. He holds it out and away from the other man.
export function takeLantern(game,men){
  if(!isDark(game) || !men.length || men.some(a=>a.lantern)) return
  const a=men[0]
  a.lantern=a.borrowed=true
}
export function douse(men){
  for(const a of men) if(a.borrowed) a.lantern=a.borrowed=false
}
