// The evening after the raid: seven villages, one camp to empty and a river
// to cross. Played by keys only: once with every kindness, once with none,
// and from the village on with every line of talk skipped.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {playNight} from '../tools/play/night.mjs'
import {retraced} from '../tools/play/campaign.mjs'
import {idle} from '../tools/play/idle.mjs'
import * as T from 'three'
import {build} from '../src/world.js'
import {chapters} from '../src/story.js'
import {Mission} from '../src/mission.js'

const play=options=>{
  // One step a second, and five clocks that start apart: where a step begins
  // and ends decides by itself whether it counts as walked twice.
  const heard=new Set(),clocks=[0,.2,.4,.6,.8].map(late=>({late,second:-1,track:[]})),label=JSON.stringify({...options,from:!!options.from})
  const run=playNight({...options,watch(g,run){
    if(g.queue[0]) heard.add(g.queue[0])
    if(['hollow','doors','carry'].includes(g.objective?.event)) for(const c of clocks){
      const second=Math.floor(run.clock+c.late)
      if(second!==c.second) c.second=second,c.track.push({x:g.p.x,d:g.p.d})
    }
  }})
  assert.ok(options.until || run.game.done,label+' stopped at '+run.game.objective?.event)
  assert.deepEqual(run.conjured.map(c=>c.what+' '+c.who+' '+c.range+' m, step '+c.stage),[],label)
  return {...run,label,tracks:clocks.map(c=>c.track),facts:run.game.ops?.facts,deeds:run.game.deeds,
    said:text=>[...heard].some(line=>line.includes(text)),spoke:name=>[...heard].some(line=>line.startsWith(name+'|'))}
}
const only=(run,list)=>{for(const [name,on] of Object.entries(list)) assert.equal(run.deeds.has(name),!!on,run.label+' '+name)}
const spots={}

// --- Somebody patient ---
const kind=play({seed:1,ending:'fighting'})
only(kind,{springHollow:1,chilSeong:1,egg:1,clock:1})
assert.equal(kind.deaths,0)
assert.equal(kind.facts.ridge.sent,0,'nobody came down for a quiet village')
assert.equal(kind.deeds.has('grandmotherSafe'),kind.said('You’re the first who ever asked'))
assert.ok(kind.said('It’s two hens') && kind.said('I’m small') && !kind.said('More lanterns behind us'))
const village=['hollow','doors','carry'].reduce((sum,id)=>sum+kind.per[id],0)
assert.ok(village>180 && village<420,'the village took '+village.toFixed(0)+' s')
// In at the last gate with empty hands and out with a door is all he walks twice.
const back=kind.tracks.map(track=>retraced(track).share),twice=back.reduce((a,b)=>a+b)/back.length
assert.ok(twice<.06,'walked the village twice over: '+back)
for(const save of kind.saves) spots[JSON.parse(save).step]??=save

// --- A soldier out cold watches nobody ---
const lying=new Mission(build(4,null,chapters[7].ground),7,()=>{},JSON.parse(spots.dawn),[])
const sentry=lying.ops.cast('sentry','enemy',lying.p.x+3,lying.p.d+3,{side:-1,calm:true,staged:true})
const eyed=props=>{
  Object.assign(sentry,{hp:100,notice:.6,hidden:false,...props})
  lying.update(1/60,{})
  return lying.suspicion
}
assert.ok(eyed({down:0})>.2,'he sees him')
assert.equal(eyed({down:1}),0,'he is out cold')

// --- Nobody stands about listening for long ---
const {stretches,beats}=idle(7)
const dull=stretches.filter(({event,long})=>long>10.5).map(({event,long,line})=>event+' '+long.toFixed(1)+' s “'+line+'”')
assert.deepEqual(dull,[],'nothing to do but listen')
const opening=beats.get('list'),end=beats.get('dawn')
assert.ok(end.time>45 && end.time<85 && end.still<end.time*.8,'dawn is '+end.still.toFixed(0)+' s of listening in '+end.time.toFixed(0))
assert.ok(opening.still<opening.time*.5,'the first scene is '+opening.still.toFixed(0)+' s of listening in '+opening.time.toFixed(0))

// --- Somebody who isn't, and who stops playing at every step ---
const rough={old:0,hen:'no',clock:'no',lamp:0,hush:0,tuck:0,swing:0,patient:0,low:0,gentle:0}
const rude=play({seed:2,ending:'hurt',mode:'rush',reload:true,will:rough})
only(rude,{springHollow:1,chilSeong:0,egg:1,clock:1})
assert.ok(rude.facts.ridge.sent>0 && rude.said('More lanterns behind us') && rude.said('WHO’S THAT?'),'noise brought nobody')
assert.ok(rude.said('I can’t see Grandfather Heo’s lamp') && rude.said('That’s four o’clock') && !rude.said('It’s two hens'))
assert.ok(rude.spoke('Man-su') && !rude.spoke('Deok-jae'))

// --- Somebody who doesn't listen to a word of it ---
const deaf=play({seed:3,ending:'fighting',from:spots.hollow,will:{hen:'out',clock:'leave',listen:0,swing:0}})
only(deaf,{springHollow:1,egg:0,clock:0})

// --- A save from before there was a village ---
const before=play({seed:4,from:readFileSync(new URL('./saves/night-before-spring-hollow.json',import.meta.url),'utf8')})
only(before,{springHollow:0,chilSeong:0,egg:0,clock:0})
assert.ok(!before.spoke('Potter') && !before.spoke('Bride'))

// --- The village can be drawn at every step, and nothing in it is nowhere ---
const nothing=new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true})
globalThis.document={createElement:()=>({getContext:()=>nothing}),createElementNS:()=>({style:{},addEventListener(){}})}
const {HollowArt}=await import('../src/hollowArt.js')
const ground=build(4,null,chapters[7].ground),glow=(x,y,d,size)=>{
  const sprite=new T.Sprite()
  sprite.position.set(x,y,-d)
  sprite.scale.setScalar(size)
  return sprite
}
for(const save of kind.saves.filter((_,i)=>i%2)){
  const game=new Mission(ground,7,()=>{},JSON.parse(save),[]),scene=new T.Scene(),actors=new Map()
  const hollow=new HollowArt(scene,{glow},ground,{glow:new T.Texture()})
  for(const a of game.people){
    const obj=new T.Group(),[head,back]=[1.5,1].map(y=>{const part=new T.Object3D();part.position.y=y;obj.add(part);return part})
    obj.position.set(a.x,0,-a.d)
    obj.userData={head,back,palm:(side,y,out)=>back.localToWorld(out.set(side*.2,y,.3))}
    actors.set(a,{obj})
  }
  for(let i=0;i<8;i++) game.update(1/30,{forward:0,right:0}),hollow.sync(game,1/30,false,actors)
  scene.updateMatrixWorld(true)
  scene.traverse(({matrixWorld:{elements},type})=>assert.ok(elements.every(Number.isFinite),JSON.parse(save).step+' draws a '+type+' nowhere'))
}

console.log('night ok',[kind,rude,deaf,before].map(run=>run.clock.toFixed(0)+' s').join(', '))
