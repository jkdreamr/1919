import {escape} from './escape.js'
import {nightMove} from './nightMove.js'
import {finalChapter} from './finalChapter.js'
import {epilogue} from './epilogue.js'
import {manchuria} from './manchuria.js'
import {village} from './village.js'
import {marketDay} from './marketDay.js'
import {detention} from './detention.js'
import {ashes} from './ashes.js'
import {river} from './river.js'
import {oxNight} from './oxNight.js'
import {noodles} from './noodles.js'
import {chapters,stageOf} from './story.js'

// Two halves of one chapter share the map, the people and the checkpoint.
const together=(first,second,rest)=>({...second,
  voices:{...first.voices,...second.voices},
  lines:{...first.lines,...second.lines},
  things(ops){second.things?.(ops);first.things?.(ops)},
  cast(ops,saved){second.cast?.(ops,saved);first.cast?.(ops,saved)},
  always(ops,dt,input){second.always?.(ops,dt,input);first.always?.(ops,dt,input)},
  beats:{...first.beats,...second.beats},...rest})

// Chapters whose fights run as live operations.
export const plans={0:village,1:marketDay,2:together(detention,escape,{version:4}),3:ashes,4:manchuria,7:nightMove,6:finalChapter,8:epilogue,9:river,10:noodles,11:oxNight}

// Checkpoints made before these operations existed counted different steps.
// Send each one to the start of the scene it was standing in.
export function adapt(index,checkpoint){
  const plan=plans[index]
  if(!plan || !checkpoint) return checkpoint
  if(checkpoint.plan===plan.version) return checkpoint
  const {field,plan:old,...rest}=checkpoint
  const stage=Math.max(0,stageOf(checkpoint,index))
  return {...rest,stage,assumed:true,pose:plan.poses?.[chapterStep(index,stage)]??checkpoint.pose}
}
const chapterStep=(index,stage)=>chapters[index].steps[stage]?.event
