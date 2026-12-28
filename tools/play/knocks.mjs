// A visitor who hears people out, gets down when two knocks come, and waits for
// a turned back before anything changes hands.
import {bearing,distance} from '../../src/field.js'
import {timing} from '../../src/rhythm.js'

// to: who gets the nail. fed: who gets the white rice. clumsy: doesn't care who looks.
export function listener({own='SSL',brothers='SLS',to='cell6',fed='cell4',wrong=false,dead=true,clumsy=false,deaf=false,more}={}){
  let queue=[],calledAt=null
  const done=new Map(),at=id=>({x:Number(id[4])%2?-2.6:2.6,d:Number(id[4])*5})
  return (game,bot,plan)=>{
    const {action,ops,p}=game,facts=ops?.facts,event=game.step?.event
    if(more?.(game,bot,plan)===true) return true
    if(event==='night' && facts.coming===1 && facts.knocked && !clumsy) return Object.assign(plan,{go:null,crouch:true}),true
    // An answer given with the head. `wrong` gives the other one.
    if(ops?.asking){
      plan.go=null
      if(ops.asking==='still') return plan.face=wrong?{x:ops.goal.x+Math.sin(bot.time*4),d:ops.goal.d}:null,true
      const side=Math.floor(bot.time/.42)%2?1:-1,{goal}=ops
      const no=(ops.asking==='no')!==!!wrong
      const yaw=bearing(p,goal),range=distance(p,goal),off=no?side*.3*range:0
      plan.face={x:goal.x+off*Math.cos(yaw),d:goal.d-off*Math.sin(yaw),y:1.4+(no?0:side*.2*range)}
      return true
    }
    if(action?.id==='dead' || action?.id==='down'){
      if(game.queue.length) return true
      plan.go=null
      plan.face=action.at
      if(action.id!==(dead?'dead':'down')) plan.face={d:action.at.d,x:dead?-4.1:-5.2}
      else if(action.time) plan.interact=true
      else plan.tap='KeyE'
      return true
    }
    if(action?.id==='here'){
      // Somebody who isn't listening says it at the first thing he hears.
      if(deaf && facts.stop===3 && !facts.wrong) plan.tap='KeyE'
      if(!facts.called || deaf) return true
      calledAt??=bot.time
      if(bot.time-calledAt>1 && bot.time-calledAt<1.3) plan.tap='KeyE'
      return true
    }
    if(action?.id==='drop'){
      if(!clumsy) plan.tap='KeyE'
      plan.go=null
      return true
    }
    if(event==='bucket' && facts.pail){
      const give=facts.white===1 && facts.served.includes(fed)?fed:(facts.nail===1||facts.nail===2) && facts.served.includes(to)?to:null
      if(give && !game.queue.length){
        plan.go=at(give)
        plan.near=.9
        plan.face=at(give)
        const mine=action?.id===(give===fed && facts.white===1?'white':'nail')+give
        const coming=ops.enemies.some(a=>distance(a,p)<5 && a.path?.length)
        plan.interact=mine && (clumsy || facts.nail===2 && action.id.startsWith('nail') || !ops.eyed && !coming)
        if(mine) plan.go=null
        return true
      }
      if(action?.id?.startsWith('nail') || action?.id?.startsWith('white')) return true
    }
    if(action?.id==='wash') return
    if(action?.id==='knock' || event==='night' && facts.cue?.night===6 && !game.queue.length){
      if(game.queue.length) return true
      if(action?.id!=='knock') return
      plan.go=null
      plan.face=action.at
      if(!queue.length && bot.time>(done.get(action.title)??0)){
        queue=timing(/brothers/.test(action.title)?brothers:own).map(t=>bot.time+.4+t*1.3)
        done.set(action.title,bot.time+9)
      }
      if(queue.length && bot.time>=queue[0]){
        queue.shift()
        plan.tap='KeyE'
      }
      return true
    }
    // Stand and listen, as long as nothing is coming.
    if(!bot.hurry && game.queue.length && !ops?.hush && event!=='night' && event!=='bucket'){
      plan.go=null
      return true
    }
  }
}
