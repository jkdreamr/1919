import {raid} from './raid.js'

export const version=2
// The first raid had seven stops. Each old one lands on the part of the
// new raid that tells the same piece of the story.
const old=[0,1,1,1,2,3,3]

export const raidSave=(game,elapsed=game.checkpointTime)=>({opening:true,version,part:game.part,stage:game.stage,elapsed,carry:game.carry,
  splits:game.splits.map(({world,...split})=>split),world:game.saved})

// Read whatever an earlier visit left behind. Anything that can't be
// trusted starts the raid from the road, never from an empty one.
export function readRaidSave(save){
  if(!save?.opening || !Array.isArray(save.splits)) return null
  const elapsed=Number.isFinite(save.elapsed)?Math.max(0,save.elapsed):0
  if(save.version!==version){
    const stage=old[save.stage]
    if(stage===undefined) return null
    return {opening:true,version,stage,elapsed,splits:Array.from({length:stage},(_,i)=>({seconds:save.splits[i]?.seconds||0}))}
  }
  if(!raid.steps[save.stage] || save.splits.length!==save.stage) return null
  const world=save.world?.version===version && save.world.stage===save.stage?save.world:undefined
  return {...save,part:['road','rest'].includes(save.part)?save.part:undefined,elapsed,world}
}
