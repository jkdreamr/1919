import {point} from './field.js'
import {S,M,near,says,south,east} from './companyLife.js'

// Who lives in Willow Hollow, the village that gave the rice, and the quiet
// walk out of it. The day itself is in listDay.js.
const C=says('Soldier')

// ---- Who lives where. Each has a back way to the northern lane. -------------
export const homes={
  bokrye:{door:{x:-70,d:88,yaw:east},people:[['woman',{key:'bokrye',seed:88,speed:2.7}]],route:[[-68.3,90],[-68.2,99],[-68,110],[-65.6,117]]},
  yun:{door:{x:-70,d:103.9,yaw:east},people:[['woman',{key:'makmother',seed:140,speed:2.6}],['woman',{key:'granny',seed:219,speed:1.9,elder:true}],['child',{key:'makdong',seed:131,speed:3}]],
    route:[[-68.3,105],[-68,110],[-62.6,117.4]]},
  mill:{door:{x:-50.2,d:88.1,yaw:east},people:[['man',{key:'miller',seed:71,speed:2.1,elder:true}],['child',{key:'millgirl',seed:18,speed:2.8}]],
    route:[[-47.4,89.4],[-40.4,90],[-40.2,95.5],[-40.6,108.6],[-56,111],[-62,115.4]]},
  school:{door:{x:-50.2,d:103.9,yaw:east},people:[['child',{key:'geumsun',seed:89,speed:3}],['child',{key:'bonggu',seed:60,speed:2.9}],['child',{key:'buni',seed:32,speed:2.6}]],
    route:[[-48.2,105],[-48.5,109.6],[-58,111.4],[-64.6,115.6]]}
}
export function neighbours(ops){
  ops.cast('cow','man',-44.5,-62,{side:0,hidden:true,seed:23,elder:true,name:'Old farmer'})
  for(const [key,role,props] of Object.values(homes).flatMap(home=>home.people.map(([role,props])=>[props.key,role,props]))) ops.cast(key,role,-64,80,{side:0,hidden:true,watch:false,activity:'escape',...props})
}

// ---- As far as the bend ----------------------------------------------------------------
// Nobody fires. A pine branch does it, if every mark is gone in time.
const marks=[point(-64.7,118.4),point(-63.3,123.6),point(-64.6,129.4)]
function softly(ops,dt){
  const {facts,cart,p}=ops,time=ops.elapsed('soft',dt)
  const dirty=[0,1,2].filter(i=>!(facts.swept&1<<i))
  for(const i of [0,1,2]) ops.prop('mark'+i,'boots',marks[i].x,marks[i].d,{hidden:!dirty.includes(i) || cart.d<marks[i].d+1.5})
  const next=dirty.map(i=>[i,marks[i]]).find(([,at])=>cart.d>at.d+1.5)
  ops.aim(next?.[1]??cart,next?'Wheel marks':'Cart',next?'Brush over the wheel marks before they come':'Get the cart away without a sound','')
  if(next && ops.offer('brush'+next[0],next[1],'Brush them out with a pine branch',{time:1.2,reach:2.3,height:.3})){
    facts.swept|=1<<next[0]
    ops.game.emit('soil',next[1])
  }
  for(const home of Object.values(ops.homes)) if(home.at==='safe' && home.state.route.at(-1)[1]<140) home.set('leaving',{route:[[-65.5,126],[home.id.length%2?-60.4:-67.8,150]],leg:0,quietFor:3})
  if(ops.once('rear')) for(const [i,key] of ['mentor','lee','rifle1'].entries()) ops.send(ops.who(key),[[-62.4-i*1.4,134],[-62-i*1.6,147]],1.5)
  // The list goes on without them. When it is finished they look at the road.
  if(time>({story:62,resistance:44,veteran:34}[ops.game.difficulty]??44) && dirty.length){
    ops.talk([C('軍曹殿、車の跡です！ 新しいです！','Sergeant, wheel marks! Fresh ones!')],true)
    facts.quiet=false
    return true
  }
  return cart.d>bend[1]-6 && near(ops,cart,9) && !ops.game.queue.length
}

const bend=[-64,152]
export const lane={
  enter(ops){
    const {facts}=ops
    ops.set('willowGate','open')
    // Nobody has seen anything yet. It can stay that way for a while.
    facts.quiet=!facts.alarm
    Object.assign(facts,{swept:0,found:0})
    Object.assign(ops.who('mansu'),{beside:[-1.25,2.75],still:null})
    Object.assign(ops.who('deokjae'),{beside:[1.5,1.35],still:null})
    for(const home of Object.values(ops.homes)) if(home.at==='safe') for(const a of home.people) a.seated=false
    if(!facts.quiet) return
    for(const [i,key] of ['mentor','lee','rifle1'].entries()){
      Object.assign(ops.who(key),{side:0,still:null,path:null,seated:false,holding:null,pose:null})
      ops.settle(ops.who(key),...[[-66.6,117.6],[-61.4,117.8],[-67.4,122.6]][i],{yaw:south})
    }
    ops.talk([M('누렁아, 오늘은 울지 마라.','Not a sound today, old girl.'),S('바큇자국을 쓸어 내게. 저자들이 따라올 걸세.','Brush over the wheel marks. They’ll follow them.')],true)
  },
  resume(ops){
    ops.stealth=!!ops.facts.quiet
    if(ops.facts.quiet) ops.cart.go([[-64,126],bend],1.5)
  },
  alarm(ops){ops.facts.quiet=false},
  update(ops,dt){return !ops.facts.quiet || softly(ops,dt)},
  leave(ops){ops.stealth=false}
}
