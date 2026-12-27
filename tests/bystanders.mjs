// Nobody without a rifle stands about in the middle of a battle. Play the
// night in the fields and the last crossing, and watch everyone's hands and feet.
import assert from 'node:assert/strict'
import {playPart} from '../tools/play/campaign.mjs'
import {distance} from '../src/field.js'

for(const part of [7,6]){
  const upright=new Map(),since=new Map(),fired=new Map()
  let shot=-9,next=0,watched=0
  const run=playPart(part,{seed:1,skill:.45,limit:1500,look(g,t){
    for(const a of [g.p,...g.people]) if(a.shotAt!==undefined && a.shotAt!==fired.get(a)) fired.set(a,a.shotAt),shot=t
    if(t<next) return
    next=t+.25
    const armed=g.people.filter(a=>a.hp && !a.hidden && a.side<0 && !a.calm && !a.retreating)
    const battle=armed.length && t-shot<3
    for(const a of [...g.people,...g.locals??[]]){
      // Whoever is still under the floor of the mill is out of sight.
      const bold=battle && a.hp && !a.hidden && !a.side && a.role!=='enemy' && !(a.down>.4) && !(a.lift<-1) &&
        (a.duck||0)<.4 && !a.seated && !(a.walk>.15) && distance(a,g.p)<45 && g.field.visible(g.p,a,g.p.y,1.2) &&
        armed.some(b=>distance(a,b)<60 && g.field.visible(b,a,1.5,1.4))
      if(!bold) since.delete(a)
      else{
        watched++
        if(!since.has(a)) since.set(a,t)
        const name=a.key??a.activity??a.role
        upright.set(name,Math.max(upright.get(name)??0,t-since.get(a)))
      }
    }
  }})
  assert.ok(run.done,'part '+part+' stopped at '+JSON.stringify(run.stuck))
  const worst=[...upright].sort((a,b)=>b[1]-a[1])[0]
  assert.ok(!worst || worst[1]<3,`part ${part}: ${worst?.[0]} stood in the line of sight for ${worst?.[1].toFixed(1)} s`)
}
console.log('bystanders ok')
