// What reaches Jun-seo's ears: direction, distance and which sound. The Web
// Audio half is replaced by a list of what it was asked to do.
import assert from 'node:assert/strict'
import {existsSync,readdirSync,statSync} from 'node:fs'
import {Hearing,level,place} from '../src/hearing.js'
import {barks,barkLine,cries,throatOf,voiceOf} from '../src/barks.js'
import {ahead,takeOf} from '../src/takes.js'
import {Battle} from '../src/battle.js'
import {Field,random} from '../src/field.js'

const heard=[]
const sound={play:(name,pan,gain,openBolt,metres,flight,where)=>heard.push({name,pan,gain,metres,flight:flight||0,...where}),
  loop:(name,key,pan,gain)=>heard.push({loop:name,pan,gain}),shout:(id,actor,pan,gain,where)=>heard.push({shout:id,actor,pan,gain,...where}),
  warm:ids=>heard.push({warm:ids.length}),track(){}}
const listen=fn=>{heard.length=0;fn();return [...heard]}
const person=(x,d,more)=>({x,d,hp:100,side:-1,seed:1,mind:{},down:0,...more})
const world=(more={})=>({p:{x:0,d:0,y:1.65,yaw:0,pitch:0,hp:100,effort:0,breath:0},clock:10,index:4,people:[],queue:[],tags:{},
  ammo:{long:5},kind:'long',field:new Field(200,200,-200),...more})

{ // Left is left, whichever way he faces, and behind is behind.
  const p={x:3,d:-4,yaw:.7}
  for(let i=0;i<24;i++){
    const angle=i*Math.PI/12
    const at=place(p,{x:p.x+20*Math.sin(p.yaw+angle),d:p.d+20*Math.cos(p.yaw+angle)})
    assert.ok(Math.abs(at.pan-Math.sin(angle))<1e-9 && Math.abs(at.front-Math.cos(angle))<1e-9)
    assert.ok(Math.abs(at.metres-20)<1e-9)
  }
  assert.deepEqual(place(p,p),{pan:0,front:1,metres:0})
}
{ // Further is never louder. A whistle carries where a footstep doesn't.
  for(const kind of ['gun','blast','thing','impact','boot','whistle','call']){
    let last=1
    for(let m=0;m<200;m+=2){
      const now=level(kind,m)
      assert.ok(now<=last && now>=0,kind+' at '+m)
      last=now
    }
  }
  assert.ok(level('whistle',60)>4*level('boot',30))
  assert.ok(level('gun',10)/level('gun',80)>6,'a rifle across the field is not next to you')
}
{ // Walls take the edge off. Open ground doesn't.
  const open=world(),shut=world()
  shut.field.block(0,9.5,6,1,4)
  const shooter=person(0,20)
  const hearing=new Hearing(sound)
  const [clear]=listen(()=>hearing.event(open,'enemy',shooter,{x:50,d:20}))
  const [dull]=listen(()=>hearing.event(shut,'enemy',shooter,{x:50,d:20}))
  assert.ok(!clear.behind && dull.behind)
}
{ // A round that goes by cracks where it passes, long before the report.
  const hearing=new Hearing(sound),game=world(),shooter=person(0,120)
  const calls=listen(()=>hearing.event(game,'enemy',shooter,{x:4.2,d:-60}))
  const crack=calls.find(c=>c.name==='crack'),report=calls.find(c=>c.name==='enemy')
  assert.ok(crack && report)
  assert.ok(crack.pan>.8,'it passed on the right')
  const gap=report.flight+report.metres/343-crack.flight-crack.metres/343
  assert.ok(gap>.14 && gap<.24,'the thump follows '+gap)
  game.clock+=1
  assert.ok(!listen(()=>hearing.event(game,'enemy',shooter,{x:40,d:-60})).some(c=>c.name==='crack'))
}
{ // Every kind of thing in objects.js has a sound of its own.
  const hearing=new Hearing(sound),game=world()
  const said=(kind,change,surface='wood')=>listen(()=>hearing.event(game,'object',
    {kind,x:5,d:5,blocks:[{surface,left:4,right:6,start:5,end:5.2}]},change)).map(c=>c.name)
  assert.deepEqual(said('cart',{from:'whole',to:'broken'}),['wheel'])
  assert.deepEqual(said('gate',{from:'barred',to:'open'}),['bar','creak'])
  assert.deepEqual(said('gate',{from:'closed',to:'open'}),['creak'])
  assert.deepEqual(said('gate',{from:'open',to:'closed'}),['slam'])
  assert.deepEqual(said('fence',{from:'whole',to:'whole',part:0}),['slat'])
  assert.deepEqual(said('jar',{from:'whole',to:'broken'},'pottery'),['jar'])
  assert.deepEqual(said('lantern',{from:'whole',to:'broken'},'glass'),['lamp'])
  assert.deepEqual(said('barricade',{from:'whole',to:'broken'}),['collapse'])
  assert.deepEqual(said('trough',{from:'whole',to:'broken'},'stone'),['rubble'])
}
{ // Boots come from people who move, one step a stride, six pairs at most.
  const hearing=new Hearing(sound),people=Array.from({length:14},(_,i)=>person(4+i,3,{seed:i}))
  const game=world({people}),dt=1/60
  const steps=[]
  for(let i=0;i<240;i++){
    game.clock+=dt
    for(const a of people) a.x+=3.4*dt
    steps.push(listen(()=>hearing.follow(game,dt)).filter(c=>c.walker))
  }
  const count=steps.flat().length
  assert.ok(steps.every(s=>s.length<=6))
  assert.ok(count>40 && count<14*4*3.4/.7,'steps '+count)
  const still=[]
  for(let i=0;i<180;i++){
    game.clock+=dt
    const now=listen(()=>hearing.follow(game,dt)).filter(c=>c.walker)
    // The other foot still has to come down beside the first.
    if(i>60) still.push(...now)
  }
  assert.equal(still.length,0,'nobody walks on the spot')
}
{ // Dragging lasts as long as the body moves.
  const hearing=new Hearing(sound),body=person(0,2,{hp:20}),carrier=person(0,1,{side:1,dragging:body})
  const game=world({people:[carrier,body]})
  let on=0
  for(let i=0;i<60;i++){
    body.d+=.8/60;game.clock+=1/60
    if(listen(()=>hearing.follow(game,1/60)).some(c=>c.loop==='drag')) on++
  }
  assert.ok(on>50)
  for(let i=0;i<90;i++) hearing.follow(game,1/60)
  assert.ok(!listen(()=>hearing.follow(game,1/60)).some(c=>c.loop==='drag'))
}
{ // Breath is only heard when he works for it, in time with the sway.
  const breaths=effort=>{
    const hearing=new Hearing(sound),game=world()
    let n=0
    for(let i=0;i<600;i++){
      game.p.effort=effort
      game.p.breath+=(2.19+2.46*effort)/60
      n+=listen(()=>hearing.follow(game,1/60)).filter(c=>c.name==='inhale'||c.name==='exhale').length
    }
    return n
  }
  assert.equal(breaths(.1),0)
  assert.ok(breaths(.9)>=12 && breaths(.9)<=17)
}
{ // The valley answers a fight and then holds its breath.
  const hearing=new Hearing(sound),game=world(),shooter=person(10,30)
  for(let i=0;i<600;i++){
    game.clock+=1/60
    if(i%20===0) hearing.event(game,'enemy',shooter,{x:60,d:20})
    hearing.follow(game,1/60)
  }
  assert.ok(sound.heat>.6 && !sound.hush,'heat '+sound.heat)
  for(let i=0;i<240;i++){game.clock+=1/60;hearing.follow(game,1/60)}
  assert.ok(sound.hush>.9)
  for(let i=0;i<900;i++){game.clock+=1/60;hearing.follow(game,1/60)}
  assert.ok(!sound.hush && sound.heat<.05)
}
{ // One voice per person, every call recorded, and nobody shares a take.
  const owners=new Map()
  for(const [who,kinds] of Object.entries(barks)) for(const line of Object.values(kinds).flat()){
    const [name,original,english]=line.split('|')
    assert.ok(name===who && original && english,line)
    const id=takeOf(line)?.[0]
    assert.ok(id!==undefined && existsSync('public/voices/'+id+'.mp3'),'no recording: '+line)
    assert.ok(!owners.has(id) || owners.get(id)===who,line)
    owners.set(id,who)
  }
  for(const kind of ['contact','cover','reload','down','lost']) for(const who in barks) assert.ok(barks[who][kind],who+' '+kind)
  const a=person(0,0,{seed:7}),b=person(0,0,{side:1,role:'lee'})
  assert.equal(voiceOf(a),voiceOf(a))
  assert.equal(voiceOf(b),'Dong-wook')
  assert.notEqual(barkLine(a,'contact'),barkLine(a,'contact'),'the wording changes')
  assert.equal(barkLine(b,'push'),undefined)
}
{ // Four in ten of those who drop are heard on either side, whoever fired.
  const battle=new Battle(new Field(120,300,-300),5,()=>{})
  const run=(seed,options)=>{
    Math.random=random(seed)
    const tally={},screams=[],takes=[],mix={speak(){},play(){},shout(){},loop(){},cry(id,a,pan,gain,{kind,metres}){
      takes.push([id,kind])
      if(kind==='death'||kind==='words') tally[a.side]=(tally[a.side]??0)+1,screams.push({at:game.clock,x:a.x,d:a.d})
      assert.ok(gain>0 && gain<=1 && Math.abs(pan)<=1 && metres>=0)
    }}
    const hearing=new Hearing(mix,options),game=world()
    battle.emit=(name,a,b)=>name==='cry' && hearing.event(game,name,a,b)
    battle.people=[]
    const fallen={}
    for(let i=0;i<1200;i++){
      game.clock+=.35+Math.random()*2.2
      const a=person(Math.random()*70-35,Math.random()*70-35,{side:i%3?-1:1,seed:i%8,yaw:0,role:i%3?'enemy':'ally'})
      if(i%10===0) a.name='Man-su'
      const shot=y=>battle.damage(a,34,{x:a.x,d:a.d,y},{x:0,d:0,side:-a.side})
      // Some of ours go down alive. That is a man dropping like any other.
      while(a.hp && !a.downed) shot(1.1)
      fallen[a.side]=(fallen[a.side]??0)+1
    }
    return {share:side=>(tally[side]??0)/fallen[side],screams,takes}
  }
  const {share,screams,takes}=run(4)
  for(const side of [1,-1]) assert.ok(share(side)>.33 && share(side)<.46,'side '+side+' cries '+share(side))
  assert.ok(Math.abs(share(1)-share(-1))<.06,share(1)+' against '+share(-1))
  for(let i=1;i<screams.length;i++) for(let j=i-1;j>=0 && screams[i].at-screams[j].at<1.5;j--){
    assert.ok(Math.hypot(screams[i].x-screams[j].x,screams[i].d-screams[j].d)>=25,'two screams on top of each other')
  }
  const deaths=takes.filter(([,kind])=>kind==='death').map(([id])=>id)
  assert.ok(deaths.every((id,i)=>id!==deaths[i-1]),'the same scream twice running')
  assert.ok(new Set(deaths).size>18)
  const hits=takes.filter(([,kind])=>kind==='hit').length
  assert.ok(hits>900 && hits<1500,'grunts '+hits)
  // Reduced violence keeps the breath and nothing else.
  assert.deepEqual([...new Set(run(4,{reduced:true}).takes.map(([,kind])=>kind))],['breath'])
}
{ // Nobody screams with a bullet through the head, and straw never does.
  const heard=[],mix={cry:(id,a,pan,gain,{kind})=>heard.push(kind)}
  const hearing=new Hearing(mix),game=world()
  const battle=new Battle(new Field(120,300,-300),5,(name,a,b)=>name==='cry' && hearing.event(game,name,a,b))
  battle.people=[]
  for(let i=0;i<40;i++){
    const a=person(3,i,{seed:i,yaw:0})
    battle.damage(a,200,{x:a.x,d:a.d,y:1.66},{x:0,d:0})
    battle.damage(person(3,i,{dummy:true,yaw:0}),200,{x:3,d:i,y:1.1},{x:0,d:0})
  }
  assert.deepEqual(heard,[])
}
{ // Jun-seo grunts too, about every other time, and right in the middle.
  Math.random=random(9)
  const heard=[],mix={play(){},cry:(...args)=>heard.push(args)}
  const hearing=new Hearing(mix),game=world()
  for(let i=0;i<60;i++) hearing.event(game,'hurt',person(9,-20),{flight:.05})
  assert.ok(heard.length>20 && heard.length<46,'grunts '+heard.length)
  assert.ok(heard.every(([id,,pan,gain])=>id.startsWith('cry-jun-seo') && !pan && gain>.7))
}
{ // A man left lying calls for help until somebody kneels beside him.
  const heard=[],mix={play(){},loop(){},cry:(id,a,pan,gain,{kind})=>heard.push([a,kind,game.clock])}
  const hearing=new Hearing(mix),game=world()
  const down=person(12,14,{side:1,role:'lee',downed:true,down:1}),mate=person(30,30,{side:1})
  game.people=[down,mate]
  const wait=seconds=>{for(let i=0;i<seconds*20;i++){game.clock+=.05;hearing.follow(game,.05)}}
  wait(60)
  assert.ok(heard.length>=5 && heard.length<=11,'calls in a minute: '+heard.length)
  assert.ok(heard.every(([a])=>a===down) && heard.some(([,kind])=>kind==='words') && heard.some(([,kind])=>kind==='moan'))
  Object.assign(mate,{x:12.6,d:14.4})
  const before=heard.length
  wait(30)
  assert.equal(heard.length,before)
}
{ // Everybody who can be shot has a throat, and each take is there and short.
  const all=Object.entries(cries)
  assert.ok(all.length>=20)
  for(const [who,kinds] of all) for(const [kind,list] of Object.entries(kinds)) for(const [id,seconds] of list){
    assert.ok(existsSync('public/voices/'+id+'.mp3'),who+' '+kind)
    assert.ok(seconds>.15 && seconds<2.2,id+' '+seconds)
  }
  assert.equal(new Set([0,1,2,3].map(seed=>throatOf(person(0,0,{seed})))).size,4,'the enemy has more than one throat')
  assert.equal(throatOf(person(0,0,{side:1,role:'mentor'})),'Seong-ho')
}
{ // Only the next few lines are fetched, and each is small.
  const line='Dong-wook|저기 있다!|x'
  assert.ok(ahead({queue:Array(40).fill(line),objective:{lines:Array(30).fill(line)}}).length<=5)
  assert.deepEqual(ahead({queue:[]}),[])
  const folder='public/voices/'
  assert.ok(Math.max(...readdirSync(folder).map(f=>statSync(folder+f).size))<260e3)
}
console.log('Direction, distance, passing rounds, objects, boots, breath and calls pass')
