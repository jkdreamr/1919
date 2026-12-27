import {escape} from './escape.js'
import {nightMove} from './nightMove.js'
import {finalChapter} from './finalChapter.js'
import {epilogue} from './epilogue.js'

// Chapters whose fights run as live operations.
export const plans={2:escape,7:nightMove,6:finalChapter,8:epilogue}

// Checkpoints made before these operations existed counted different steps.
// Send each one to the start of the scene it was standing in.
export function adapt(index,checkpoint){
  const plan=plans[index]
  if(!plan || !checkpoint) return checkpoint
  if(checkpoint.plan===plan.version) return checkpoint
  const {field,plan:old,...rest}=checkpoint
  const stage=plan.stages[checkpoint.stage]??0
  return {...rest,stage,assumed:true,pose:plan.poses?.[stage]??checkpoint.pose}
}
