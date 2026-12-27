import {escape} from './escape.js'
import {nightMove} from './nightMove.js'
import {village} from './village.js'
import {march} from './march.js'
import {stageOf} from './story.js'

// Chapters whose fights run as live operations.
export const plans={0:village,1:march,2:escape,7:nightMove}

// Checkpoints made before these operations existed counted different steps.
// Send each one to the start of the scene it was standing in.
export function adapt(index,checkpoint){
  const plan=plans[index]
  if(!plan || !checkpoint) return checkpoint
  if(checkpoint.plan===plan.version) return checkpoint
  const {field,plan:old,...rest}=checkpoint
  const stage=plan.stages?plan.stages[checkpoint.stage]??0:Math.max(0,stageOf(checkpoint,index))
  return {...rest,stage,assumed:true,pose:plan.poses?.[stage]??checkpoint.pose}
}
