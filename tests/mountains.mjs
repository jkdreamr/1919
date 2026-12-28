// The valley itself, what its saves hold and what they give back.
import assert from 'node:assert/strict'
import {Group,Scene,Sprite} from 'three'
import {opening} from '../src/campaign.js'
import {distance,point,random} from '../src/field.js'
import {MountainStage} from '../src/mountainStage.js'
import {explode} from '../src/grenades.js'
import {bounds,deck,groundHeight,mountainHeight,streamX,waterHeight} from '../src/relief.js'
import {Mountains,phases} from '../src/withdrawal.js'
import {nameOf} from '../src/squadNames.js'
import {build} from '../src/world.js'

Math.random=random(1920)
const field=build(5,null,'mountains')
const {places,supplies}=field.scenery

for(const [x,d,surface] of [[streamX(75),75,'water'],[deck.x,deck.d,'wood'],[-30,37,'soil']]){
  const impact={}
  const drop=field.ray(x,d,1.57,0,0,-1,5,0,impact)
  assert.equal(impact.surface,surface)
  const expected=surface==='water'?mountainHeight(x,d)+1.57-waterHeight(d):1.57
  assert.ok(Math.abs(drop-expected)<.08)
}
// The original pass and the camp barricades keep their own maps.
for(const layout of [undefined,false,true]){
  const pass=build(5,null,layout)
  assert.ok(pass.districts?.size && !pass.elevation && !pass.scenery)
  assert.ok(pass.blocks.every(b=>b.base===undefined))
}
assert.equal(build(4,null,'mountains').scenery,undefined)
assert.ok(field.width===58 && field.start===bounds.start && field.end===bounds.end)
assert.ok(field.blocks.every(b=>Number.isFinite(b.base) && b.h>0))
for(const [name,{x,d}] of Object.entries(places)) assert.ok(field.open(x,d,.5),name+' is obstructed')

// From the stream to the bridge on foot, over ground a person can climb.
function walk(from,to){
  const a={...from}
  let travelled=0
  for(let i=0;i<4000 && distance(a,to)>.7;i++){
    const next=field.route(a,to),gap=distance(a,next)
    if(gap<.001) continue
    const stride=Math.min(.35,gap),{x,d}=a
    field.move(a,(next.x-x)/gap*stride,(next.d-d)/gap*stride)
    travelled+=Math.hypot(a.x-x,a.d-d)
    assert.ok(Math.abs(mountainHeight(a.x,a.d)-mountainHeight(x,d))<.5,`a step too high at ${a.x.toFixed(1)},${a.d.toFixed(1)}`)
  }
  assert.ok(distance(a,to)<=.7,`stuck at ${a.x.toFixed(1)},${a.d.toFixed(1)} on the way to ${to.x},${to.d}`)
  return travelled
}
const way=['ford','landing','lane','yard','mouth','shoulder','overhang','crest','nose','bank'].map(name=>places[name])
for(let i=1;i<way.length;i++) assert.ok(walk(way[i-1],way[i])<distance(way[i-1],way[i])*1.8+8)
for(const {x,d} of supplies) assert.ok(field.open(x,d-1.35,.5),'supplies at '+x+','+d)
for(let d=bounds.start;d<bounds.end;d++) assert.ok(waterHeight(d+1)>=waterHeight(d))
assert.equal(mountainHeight(deck.x,deck.d),deck.height)
assert.ok(groundHeight(-26,168)>groundHeight(12,168)+3,'the crest looks down on the road')

// Every scene can be left and come back to: the same people, as badly hurt.
const still={forward:0,right:0,interact:false}
const make=(save,known=[])=>{
  const kept=[]
  const game=new Mountains(build(5,null,'mountains'),(name,data)=>{if(name==='save') kept.push(JSON.stringify(data))},save,known)
  return Object.assign(game,{kept})
}
// What the valley's own things look like needs no browser, only a canvas that
// takes whatever is drawn on it.
const brush=new Proxy({},{get:(o,key)=>o[key]??(()=>({width:9,data:[],addColorStop(){}})),set:(o,key,value)=>(o[key]=value,true)})
globalThis.document={createElement:()=>({getContext:()=>brush})}
field.scenery.pine=new Group()
const stage=new MountainStage({scene:new Scene(),field,tex:{},art:{glow:()=>new Sprite(),overcast:{}},actors:new Map(),puff(){}})
const people=g=>g.people.filter(a=>a.hp>0 && !a.hidden).map(a=>a.tag||a.unit||a.role).sort().join()
for(const {id} of phases){
  const game=make({index:5,stage:0,fresh:true,mountain:true})
  game.begin(id)
  game.checkpoint()
  const save=JSON.parse(game.kept.at(-1)),again=make(save)
  assert.equal(again.phase.id,id)
  assert.equal(people(again),people(game),id)
  assert.ok(again.people.every(a=>a.side<=0 || nameOf(again,a).en),id+': somebody without a name')
  assert.deepEqual(Object.values(again.things).map(t=>t.state),Object.values(game.things).map(t=>t.state),id)
  for(let i=0;i<60;i++) again.update(1/30,still)
  for(const thing of [null,...Object.values(again.things)]){
    if(thing) again.build(thing.id,thing.id==='timbers'?'broken':undefined)
    for(const t of [0,1,3]) stage.update(again,t,1/30)
  }
  assert.ok(again.p.hp>0,id)
}
// Saves from before the valley was rebuilt land in the scene nearest to theirs.
for(let stage=0;stage<10;stage++) assert.ok(make({index:5,mountain:true,stage}).goal,'old stage '+stage)

// Nobody is brought back to a place he can't get out of.
const bank=make({index:5,stage:0,fresh:true,mountain:true})
bank.begin('bridge')
const before=bank.kept.length
bank.p.hp=20
bank.checkpoint()
assert.equal(bank.kept.length,before,'no save while he is bleeding')
bank.p.hp=100
bank.think()
assert.equal(bank.kept.length,before+1,'the save that was owed')
const save=JSON.parse(bank.kept.at(-1))
for(const a of save.roster) if(a.unit==='picket') a.calm=false
const tries=[1,2,3,4].map(()=>make(structuredClone(save)).unit('picket').length)
assert.ok(tries[0]===tries[1] && tries[2]<tries[1] && tries[3]<=tries[2],'fewer men from the third try on: '+tries)

// Saved while the shell meant for Gi-tae was in the air. It has to come down
// after all, or nobody ever leaves the hill.
const hill=make({index:5,stage:0,fresh:true,mountain:true})
hill.begin('turns')
hill.step('run')
Object.assign(hill.now,{falls:7,did:['whochilBok','runUp','whogiTae']})
hill.checkpoint()
const held=make(JSON.parse(hill.kept.at(-1)))
for(let t=0;t<90 && held.phase.id==='turns';t+=1/30){
  Object.assign(held.p,{x:-18.6,d:151.4,hp:100})
  held.update(1/30,still)
}
assert.equal(held.phase.id,'overhang','a shell in the air when it was saved')
// Somebody else carried him up. He is on his feet again when they move on.
assert.ok(held.tags.giTae.hp && !held.tags.giTae.lying,'Gi-tae left lying')

// Hit again while he was already down. He can't be left behind for good.
const under=make({index:5,stage:0,fresh:true,mountain:true})
under.begin('turns')
under.step('run')
const {mentor}=under.tags
Object.assign(mentor,{downed:true,down:1,hp:1})
under.phase.burst(under,{who:'mentor',x:mentor.x,d:mentor.d})
for(let t=0;t<14;t+=1/30){
  under.p.hp=100
  under.update(1/30,still)
}
assert.ok(!mentor.down || mentor.downed,'Seong-ho lies where nobody can help him up')

// The man who climbs up to look stops where he can't make out who lies there.
// Whoever stands up in front of him is seen.
for(const lying of [true,false]){
  const pass=make({index:5,stage:0,fresh:true,mountain:true})
  pass.begin('narrows')
  let near=Infinity
  for(let t=0;t<70 && !pass.now.sprung && !pass.now.did.includes('forward');t+=1/30){
    Object.assign(pass.p,{x:-7.2,d:127.6,crouch:lying || !pass.now.lookedAt?1:0})
    pass.update(1/30,still)
    for(const a of pass.unit('point')) near=Math.min(near,distance(a,pass.p))
  }
  assert.ok(pass.now.lookedAt && near>=10,'he came as near as '+near.toFixed(1)+' m')
  assert.equal(!!pass.now.sprung,!lying,lying?'seen through the leaves':'he looked straight at him and saw nothing')
}

// Whoever loses heart on the bridge turns round there and then, and nobody is
// left standing in the air when it falls.
const river=make({index:5,stage:0,fresh:true,mountain:true})
river.begin('bridge')
river.build('timbers','broken')
river.step('drop')
const [coward,captive]=river.soldiers([[27,226],[32,226]],{unit:'storm',exit:point(20,190),path:[[36.6,226]]},false)
Object.assign(coward,{retreating:true})
Object.assign(captive,{retreating:true,yielded:true,path:null})
for(let t=0;t<2;t+=1/30){
  Object.assign(river.p,{x:41,d:232,hp:100})
  river.update(1/30,still)
}
assert.ok(coward.x<25,'he ran on towards the rifles, to '+coward.x.toFixed(1))
river.phase.use(river,{wedge:true})
assert.equal(captive.hp,0,'he stands where the bridge was')

// The story goes on with these. A round or a grenade meant for somebody else
// never takes them out of it, and nobody waits for them on the bridge for ever.
{
  const game=make(opening(5,{}))
  game.begin('bridge')
  const kept=['dol','grandmother'].map(tag=>game.tags[tag]),other=game.tags.v0
  for(let i=0;i<6;i++) for(const a of [...kept,other]){
    game.damage(a,110,{x:a.x,d:a.d,y:1.6},game.p)
    explode(game,{x:a.x+.4,d:a.d})
  }
  for(const a of kept) assert.ok(a.hp>0 && !a.downed && !a.down,(a.name??a.tag)+' was killed by a stray round')
  assert.ok(!other.hp,'a round goes through people')
}

// The noodle stall is remembered, and never mentioned by those who had none.
for(const [known,lines] of [[[],'voice'],[['takings'],'voiceSold'],[['takings','noOnion'],'voiceOnion']]){
  const game=make(opening(5,{}),known)
  assert.equal(game.told('voice'),lines)
  assert.equal(make(JSON.parse(game.kept.at(-1))).told('voice'),lines)
}
console.log(`Mountain valley passed: ${field.blocks.length} blocks, ${phases.length} scenes saved and restored`)
