// Drive a real game object at a fixed rate with the shared Brain. Used by the
// acceptance tests: every metre, shot and rescue has to come from input.
import {Brain} from './brain.mjs'
import {bearing,clamp,distance} from '../../src/field.js'
import {inView} from '../../src/arrivals.js'

const taps={KeyZ:g=>g.requestCover(),KeyX:g=>g.directFire(),KeyV:g=>g.rally(false),KeyH:g=>g.rally(true),KeyB:g=>g.flankTarget(),
  KeyR:g=>g.reloadKey(),KeyQ:g=>g.switch(),KeyE:g=>{if(!((g.manning || !(g.ops && g.action)) && g.manGun?.())) g.interact?.()},
  KeyF:g=>{if(!g.strikeOut?.() && !g.hearsOut && !g.front && (g.queue.length || g.complete && g.wait>0)) g.skip?.()}}

export class Pilot {
  constructor(game,{hz=60,...skill}={}){
    this.game=game
    this.dt=1/hz
    this.brain=new Brain(skill)
    this.time=0
    this.wasFiring=false
    this.conjured=[]
  }
  frame(){
    const {game,brain,dt}=this,p=game.p
    const out=brain.think(game,dt)
    p.yaw+=out.dyaw
    p.pitch=clamp(p.pitch+out.dpitch,-1.42,1.42)
    if(out.fire && !this.wasFiring) game.trigger()
    this.wasFiring=out.fire
    for(const code of out.tap) taps[code]?.(game)
    const {forward,right,run,aim,crouch,jump,interact,fire,grenade}=out
    if(game.front) game.runTime+=dt
    game.update(dt,{forward,right,run,aim,crouch,jump,interact:interact && !game.manning,fire,grenade,still:false})
    this.time+=dt
    this.lookAround()
    this.watch?.(game)
  }
  // Nobody may pop into the world, or out of it, or jump across it, in
  // front of the player. Whoever does is written down in `conjured`.
  lookAround(){
    const {game}=this,seen=this.shown,now=new Map()
    // His eyes are shut between two scenes.
    if(game.ops?.cutting || !game.ops && game.curtain && game.clock-game.curtain.from>.7){
      this.shown=null
      return
    }
    for(const a of game.people) if(!a.hidden && !a.dummy) now.set(a,{x:a.x,d:a.d})
    this.shown=now
    const last=this.eye??game.p
    this.eye={x:game.p.x,d:game.p.d,y:game.p.y,yaw:game.p.yaw}
    // Nobody sees who moves while the screen is black.
    if(game.ops?.black) return
    // What was there when the scene opened was simply there.
    if(!seen || this.time<.5) return
    const watched=(spot,eye=game.p)=>!(game.dark>.97) && Math.abs(Math.atan2(Math.sin(bearing(eye,spot)-eye.yaw),Math.cos(bearing(eye,spot)-eye.yaw)))<.95 &&
      distance(eye,spot)<80 && inView({p:eye,field:game.field},spot)
    const note=(what,a,spot)=>this.conjured.push({what,who:a.key||a.name||a.role,side:a.side,stage:game.stage,
      at:+this.time.toFixed(1),range:Math.round(distance(game.p,spot))})
    for(const [a,at] of now){
      const before=seen.get(a)
      if(!before){if(watched(at)) note('appeared',a,at)}
      else if(distance(before,at)>1 && (watched(before) || watched(at))) note('jumped',a,at)
    }
    // He can't miss somebody he couldn't see a moment before.
    // Somebody lifted into another's arms is drawn there.
    for(const [a,at] of seen) if(!now.has(a) && !a.inArms && watched(at) && watched(at,last)) note('vanished',a,at)
  }
  // Follow one plan until it is satisfied. Returns false on death or timeout.
  play(plan,until,limit=60){
    this.brain.set({...plan})
    const end=this.time+limit
    while(this.time<end){
      this.frame()
      if(this.game.p.hp<=0) return false
      if(until?until(this.game,this.brain):this.brain.arrived) return true
      if(this.game.done) return !until || !!until(this.game,this.brain)
    }
    return false
  }
}
