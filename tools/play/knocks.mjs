// A visitor who hears people out, and who answers a wall the way it asked.
import {timing} from '../../src/rhythm.js'

export function listener({pick='S',own='SSL',brothers='SLS',wrong=false,dead=true,clumsy=false,more}={}){
  let queue=[],calledAt=null
  const done=new Map()
  return (game,bot,plan)=>{
    const {action,ops}=game
    if(more?.(game,bot,plan)===true) return true
    // An answer given with the head. `wrong` gives the other one.
    if(ops?.asking){
      const side=Math.floor(bot.time/.42)%2?1:-1,at=ops.goal
      const no=(ops.asking==='no')!==!!wrong
      plan.go=null
      plan.face={x:at.x+(no?side*.8:0),d:at.d,y:no?1.4:1.4+side*.55}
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
      if(!ops.facts.called) return true
      calledAt??=bot.time
      if(bot.time-calledAt>2 && bot.time-calledAt<2.3) plan.tap='KeyE'
      return true
    }
    // Nothing changes hands while the guard is looking, unless the hands are clumsy.
    if(!clumsy && ops?.eyed && (action?.id==='nail' || action?.title==='Slip him the white rice')){
      plan.go=null
      plan.interact=false
      return true
    }
    if(action?.id==='drop'){
      if(!clumsy) plan.tap='KeyE'
      plan.go=null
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
