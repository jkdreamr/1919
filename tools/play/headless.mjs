// Drive a real game object at a fixed rate with the shared Brain. Used by the
// acceptance tests: every metre, shot and rescue has to come from input.
import {Brain} from './brain.mjs'
import {clamp} from '../../src/field.js'

const taps={KeyZ:g=>g.requestCover(),KeyX:g=>g.directFire(),KeyV:g=>g.rally(false),KeyH:g=>g.rally(true),KeyB:g=>g.flankTarget(),
  KeyR:g=>g.reloadKey(),KeyQ:g=>g.switch(),KeyE:g=>g.interact?.(),KeyG:g=>g.push?.(),
  KeyF:g=>{if(g.front) g.push?.(); else if(g.queue.length || g.complete && g.wait>0) g.skip?.()}}

export class Pilot {
  constructor(game,{hz=60,...skill}={}){
    this.game=game
    this.dt=1/hz
    this.brain=new Brain(skill)
    this.time=0
    this.wasFiring=false
  }
  frame(){
    const {game,brain,dt}=this,p=game.p
    const out=brain.think(game,dt)
    p.yaw+=out.dyaw
    p.pitch=clamp(p.pitch+out.dpitch,-1.42,1.42)
    if(out.fire && !this.wasFiring) game.trigger()
    this.wasFiring=out.fire
    for(const code of out.tap) taps[code]?.(game)
    const {forward,right,run,aim,crouch,jump,interact,fire}=out
    if(game.front) game.runTime+=dt
    game.update(dt,{forward,right,run,aim,crouch,jump,interact,fire,still:false})
    this.time+=dt
    this.watch?.(game)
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
