// Every checkpoint of every part, opened again, has to give everybody on the
// screen something he can really do. A pose that needs a thing in the hands
// that isn't there stops the picture, and nothing without a picture sees it.
import assert from 'node:assert/strict'
import {chapters} from '../src/story.js'
import {mapOf,order} from '../src/campaign.js'
import {Mission} from '../src/mission.js'
import {Mountains} from '../src/withdrawal.js'
import {build} from '../src/world.js'
import {playPart} from '../tools/play/campaign.mjs'
import {advanceAct} from '../src/staging.js'
import {direct} from '../src/acts.js'

const idle={forward:0,right:0,run:false,crouch:false,aim:false}
const failed=new Set()
let opened=0,posed=0
function pose(game,label){
  for(const a of game.people) if(!a.hidden){
    const state={walk:0},act=advanceAct(state,a,1/60)
    if(!act?.name) continue
    try{
      const stage={}
      direct(stage,act.name,1.3,{phase:1.3,hip:.84,size:a.small?.74:1,held:a.holding,moving:0,pace:0,at:null,also:null,sore:1,low:0})
      for(const spot of [stage.right,stage.left]) if(spot) assert.ok(spot.every(Number.isFinite),'a hand that is nowhere')
      posed++
    }catch(e){failed.add(label+' '+(a.key??a.role)+' '+act.name+': '+e.message)}
  }
}
const parts=(process.argv[2]?[+process.argv[2]]:order.filter(part=>typeof part==='number'))
for(const part of parts){
  const saves=[]
  playPart(part,{seed:7,hurry:true,keep:s=>saves.push(s)})
  assert.ok(saves.length>3,'nothing was saved in part '+part)
  const field=build(mapOf(part),null,chapters[part].ground??false)
  for(const text of new Set(saves)){
    const save=JSON.parse(text),label=part+' '+(save.step??save.stage)
    const game=part===5?new Mountains(field,()=>{},save):new Mission(field,part,()=>{},save)
    pose(game,label)
    for(let i=0;i<20;i++) game.update(1/30,idle)
    pose(game,label)
    opened++
  }
}
assert.deepEqual([...failed],[])
console.log(opened+' checkpoints, '+posed+' poses ok')
