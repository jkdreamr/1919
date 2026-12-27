// A save from an older version, or one whose details were lost, only knows the
// chapter and the scene. Every scene of every part has to open from that, run,
// and leave the player where he can move.
import assert from 'node:assert/strict'
import {chapters} from '../src/story.js'
import {mapOf,order} from '../src/campaign.js'
import {Mission} from '../src/mission.js'
import {Mountains} from '../src/withdrawal.js'
import {build} from '../src/world.js'
import {namesOf} from '../src/book.js'

const idle={forward:0,right:0,run:false,crouch:false,aim:false}
const failed=[]
let count=0
for(const part of order.filter(part=>typeof part==='number' && (!process.argv[2] || +process.argv[2]===part))){
  const field=build(mapOf(part),null,chapters[part].ground??false)
  for(const [stage,step] of chapters[part].steps.entries()) for(const save of [{index:part,stage,v:2},{index:part,stage,step:step.event}]){
    const label=part+':'+stage+' '+(step.event??step.title)+(save.v?'':' by name')
    try{
      const Part=part===5?Mountains:Mission
      const game=part===5?new Part(field,()=>{},save):new Part(field,part,()=>{},save)
      for(let i=0;i<30*4;i++) game.update(1/30,idle)
      assert.ok(Number.isFinite(game.p.x+game.p.d+game.p.y),'lost the player')
      assert.ok(game.p.hp>0,'dead within four seconds')
      count++
    }catch(e){failed.push(label+': '+e.message.split('\n')[0]+' '+(e.stack.match(/src\/[\w.]+:\d+/g)??[]).slice(0,2).join(' '))}
  }
}
assert.deepEqual(failed,[])
// From the prison on, there is a page in the book after every part, whatever
// the player did. The ox has one only if she came home.
for(const part of [2,3,9,4,'raid',7,10,5,6]) for(const known of [[],['yunsOut','haeSuHome','chilBokHome','oxHome','dolSafe']]){
  const names=namesOf(part,{known})
  assert.ok(names.length>1,'an empty page after '+part)
  for(const [name,state] of names) assert.ok(/^[가-힣 ]+$/.test(name) && ['here','gone','blank'].includes(state),part+': '+name+' '+state)
}
console.log(count+' openings ok')
