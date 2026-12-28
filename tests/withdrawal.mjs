// The way north in October 1920, played from the stream to the smoke with keys
// and mouse only. Four players, every choice both ways between them.
import assert from 'node:assert/strict'
import {random} from '../src/field.js'
import {act,phases,playMountains,start} from '../tools/play/mountains.mjs'
import recordings from '../src/voiceMap.json' with {type:'json'}

const together={manSu:'home',deokJae:'home',namIl:'fighting',orders:'delivered',losses:0}
const runs=[
  // Takes his time, waits for the white stone, and quits after every scene.
  {seed:1,mode:'first',reload:true},
  // Skips every line. He has been to the noodle stall and knows his friends.
  {seed:3,mode:'sprint',back:false,scuff:true,gun:'west',jobs:['bank','pine'],dress:'sunDal',spare:'bowls',bills:false,sign:false,
    raid:together,deeds:['takings','noOnion','grandmotherSafe']},
  // Runs, stands up in lantern light and shoots at whatever moves.
  {seed:2,mode:'careless',letter:false,raid:{...together,deokJae:'lost',namIl:'hurt'}},
  {seed:5,mode:'sprint',creep:true,jobs:['logs','bank'],raid:{...together,manSu:'lost',deokJae:'lost',namIl:'lost'}}
]
const names={manSu:'Man-su',deokJae:'Deok-jae',namIl:'Nam-il'}
const only=process.argv[2],answers=new Set()
for(const options of only?[runs[only]]:runs){
  const label=JSON.stringify(options),heard=[]
  let line
  const run=playMountains({...options,watch(g){
    if(!g.queue[0] || g.queue[0]===line) return
    line=g.queue[0]
    const [who,,text]=line.split('|'),a=g.actorFor(who)
    heard.push({who,text,phase:g.phase.id})
    if(who!=='Jun-seo') assert.ok(a?.hp>0 && !a.hidden,`${who} says “${text}” in ${g.phase.id} ${label}`)
  }})
  const {game:g}=run,said=text=>heard.some(l=>l.text.includes(text))
  assert.ok(g.done,`stopped at ${g.phase.id}:${g.now.step} ${label}`)
  assert.deepEqual(run.conjured.map(c=>`${c.what} ${c.who} ${c.range} m ${phases[c.stage].id}`),[],label)
  assert.ok(run.deaths<12 && run.lost<180,`${run.deaths} deaths, ${run.lost.toFixed()} s played again ${label}`)

  // The world agrees with what the hands did.
  const {deeds,log}=g,has=(deed,done)=>assert.equal(deeds.has(deed),!!done,deed+' '+label)
  const me={bills:true,sign:true,scuff:false,back:true,letter:true,dress:'giTae',...options}
  has('billsDown',me.bills)
  has('noTracks',me.back)
  has('leftNothing',me.scuff)
  has('legBound',me.dress==='giTae')
  has('letterHeld',options.raid && options.raid.namIl!=='lost' && me.letter)
  has('chilBokHome',!log.lost.includes('chilBok'))
  has('haeSuHome',!log.lost.includes('haeSu'))
  assert.ok(log.lost.includes('lee') && log.written.includes('lee'),label)

  // And people remember it, up to the end of the chapter.
  // Whoever fires first or runs past never hears the officer ask.
  assert.ok(!said(me.bills?'medicine, sir':'two days ago, sir'),label)
  for(const answer of ['two days ago, sir','medicine, sir']) if(said(answer)) answers.add(answer)
  assert.equal(said('fourteen jeon'),!!options.deeds,label)
  assert.equal(said('left out the onion'),!!options.deeds,label)
  if(me.scuff) assert.ok(!said('I saw your sign'),label)
  for(const [tag,name] of Object.entries(names)) if(!options.raid || options.raid[tag]==='lost') assert.ok(!heard.some(l=>l.who===name),name+' '+label)
  if(options.mode==='first') assert.ok(deeds.has('heldFire'),'a careful man lies still until the white stone')
  console.log(options.mode,options.seed,(run.clock/60).toFixed(1)+' min',run.deaths,'deaths',g.shots,'shots')
}
// Whoever is quick has found her before the officer comes up the lane. One who
// waits for him hears what became of the handbills left on the walls.
for(const bills of [true,false]) playMountains({seed:1,mode:'first',bills,from:'hamlet',until:g=>g.phase.id==='dig',watch(g){
  for(const answer of ['two days ago, sir','medicine, sir']) if(g.queue[0]?.includes(answer)){
    assert.equal(answer==='two days ago, sir',bills)
    answers.add(answer)
  }
}})
assert.equal(answers.size,2,'one of the two answers was never heard')
// A new recording is a little longer or shorter than the last one. What the
// searchers look at, and when, mustn't change with it.
const lengths=Object.values(recordings).map(take=>[take,take[1]]),watched=[]
for(const scale of [.7,1,1.4]){
  for(const [take,length] of lengths) take[1]=length*scale
  for(const seed of [1,2,3,4]){
    const {game:g,deaths}=playMountains({seed,from:'supper',until:g=>g.phase.id==='dig'})
    assert.ok(g.phase.id==='dig' && !g.log.warned && !g.shots && !deaths,`seed ${seed} was seen in the draw, voices x${scale}`)
  }
  // Somebody who lies at the edge of the trees and only looks on.
  Math.random=random(1)
  const g=start(),seen=[]
  g.begin('search')
  Object.assign(g.p,{x:-12.4,d:99.4})
  while(g.age<70){
    g.update(1/30,{forward:0,right:0,crouch:true})
    seen.push(g.people.filter(a=>a.side<0 && !a.hidden).map(a=>[a.x.toFixed(2),a.d.toFixed(2),a.rapt>g.clock]))
  }
  assert.ok(g.now.did.includes('clerkGoes') && !g.log.warned)
  watched.push(JSON.stringify(seen))
}
for(const [take,length] of lengths) take[1]=length
assert.ok(watched[0]===watched[1] && watched[1]===watched[2],'the patrol waits for the words')
// The browser is handed the same pair of hands as text.
assert.equal(typeof (0,eval)(act('first')),'function')
