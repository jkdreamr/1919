// A visitor who hears people out, and who answers a wall the way it asked.
import {timing} from '../../src/rhythm.js'

export function listener({pick='S',own='SSL',brothers='SLS',more}={}){
  let queue=[],calledAt=null
  const done=new Map()
  return (game,bot,plan)=>{
    const {action,ops}=game
    if(more?.(game,bot,plan)===true) return true
    if(action?.id==='here'){
      if(!ops.facts.called) return true
      calledAt??=bot.time
      if(bot.time-calledAt>2 && bot.time-calledAt<2.3) plan.tap='KeyE'
      return true
    }
    if(action?.id==='wash') return
    if(action?.id==='knock'){
      if(game.queue.length) return true
      plan.go=null
      plan.face=action.at
      if(!queue.length && bot.time>(done.get(action.title)??0)){
        const rhythm=/brothers/.test(action.title)?brothers:/wall/.test(action.title)?pick:own
        queue=timing(rhythm).map(t=>bot.time+.4+t*1.3)
        done.set(action.title,bot.time+9)
      }
      if(queue.length && bot.time>=queue[0]){
        queue.shift()
        plan.tap='KeyE'
      }
      return true
    }
    // Stand and listen, as long as nothing is coming.
    if(!bot.hurry && game.queue.length && !ops?.hush){
      plan.go=null
      return true
    }
  }
}
