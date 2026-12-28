// Plays the winter and spring of Chapter V with the shared Visit, no renderer.
//   node tools/play/valley.mjs [seed] [first|hurry|careless] [v]
//   env: DIFF, SKILL, RELOAD=1, FROM=save.json, CHOICES='{"praise":true}', LIMIT
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {Mission} from '../../src/mission.js'
import {build} from '../../src/world.js'
import {random} from '../../src/field.js'
import {deeds as known} from '../../src/story.js'
import {Visit} from './visit.mjs'

// What somebody can decide in the valley, and what a kind, careful player does.
export const careful={praise:false,quiet:true,tidy:true,cover:true,letter:true,go:true,tell:true,send:'father',
  clean:true,gentle:true,chalk:true,sly:true,doors:true,sweep:true,fetch:true,tie:true,
  steer:true,water:2,lids:true,duck:true,lie:true,strict:true,bind:true,rifle:false,share:true}
export const careless={praise:true,quiet:false,tidy:false,cover:false,letter:false,go:false,tell:false,send:'minjae',
  clean:false,gentle:false,chalk:false,sly:false,doors:false,sweep:false,fetch:false,tie:false,
  steer:false,water:1,lids:false,duck:false,lie:false,strict:false,bind:false,rifle:true,share:false}

// The hands that know what they want. A string, so the browser runs the same
// ones: it is rebuilt there with only the game, the bot and the plan.
export const act=(choices={})=>`(game,bot,plan)=>{
  const c=${JSON.stringify({...careful,...choices})}
  const {p,ops}=game,event=game.step?.event,a=game.action
  if(!game.step?.live || !ops) return
  const {facts}=ops
  const away=q=>Math.hypot(p.x-q.x,p.d-q.d)
  const at=(x,d)=>({x,d})
  const facing=(who,q)=>Math.cos(Math.atan2(q.x-who.x,q.d-who.d)-who.yaw)
  const tap=()=>{if(bot.time-(bot.lastTap??-9)>.5) plan.tap='KeyE',bot.lastTap=bot.time}
  const use=()=>{
    plan.go=null
    plan.face=a.at
    if(a.time){
      plan.interact=!ops.spent && !(a.until && c.clean && game.helpTime>a.until+.2)
      plan.back=!!a.pull && plan.interact
    }else tap()
    return true
  }
  // Walk over to one thing and leave everything else on the way alone.
  const want=(q,id)=>{
    if(a?.id===id) return use()
    plan.go=q
    plan.near=.6
    plan.face=q
    return true
  }
  bot.sloppy=event==='hide' && !c.tidy
  if(bot.scene!==event) bot.scene=event,bot.leg=0,bot.acted?.clear()
  // The rope in his hands: away from the side the next hole is on.
  if(event==='cart' && facts.reins){
    const next=[...ops.decor].filter(([id,h])=>/^hole/.test(id) && h.x<ops.cart.x+.3).map(([,h])=>h).sort((m,n)=>n.x-m.x)[0]
    const side=next?next.d-32:0,off=(next?side>0?side-1.4:side+1.4:0)-(facts.lane??0)
    plan.go=null
    plan.face=at(ops.cart.x-20,32)
    if(c.steer && Math.abs(off)>.12) plan.strafe=Math.sign(off)
    if(a?.id==='potato' && c.steer) tap()
    return true
  }
  // Holding on past the moment is what a careless hand does.
  if(!c.clean && ['wind','blow','loop'].includes(a?.id)) return use()
  // They stand side by side on the ground. He looks down at the one he means.
  const low=(x,d)=>({x,d,y:.2})
  if(event==='supper' && facts.pan && facts.at?.supper===1) return (facts.water??0)<c.water?want(low(-1.32,1.86),'water'):want(low(-2.66,1.84),'lid')
  if(a?.id==='peek'){
    plan.go=null
    plan.face=a.at
    if(c.lids && facts.boil.t>facts.boil.rest+.3) tap()
    return true
  }
  if(event==='supper' && ops.title==='Catch the bowls'){
    Object.assign(plan,{go:null,face:ops.who('lee')})
    if(a?.id==='catch' && c.clean) tap()
    return true
  }
  if(event==='watch' && ops.title==='Get your head down' && ops.seat){
    bot.lowUntil=0
    Object.assign(plan,{go:null,face:ops.who('lamp2'),crouch:c.duck})
    return true
  }
  if(event==='packet' && facts.whisper && !ops.said('called')){
    bot.lowUntil=0
    plan.crouch=c.duck && !!ops.hush
    plan.go=null
    if(ops.regard) plan.face=ops.who('lamp2')
    return true
  }
  if(event==='light' && facts.back && !facts.clear && ops.title.startsWith('Lie low')){
    bot.lowUntil=0
    plan.crouch=c.lie
    plan.go=c.lie?null:at(-86.5,-28.3)
    return true
  }
  if(event==='school' && facts.class && !facts.class.over && facts.class.up>0 && c.strict){
    const who=ops.who(['bonggu','cow','lee'][Math.min(2,facts.class.n)])
    return Object.assign(plan,{go:null,interact:false,face:who}),true
  }
  if(a?.id==='heave') return tap(),true
  // Goes after the whistle once he has heard it twice, as anybody with ears would.
  if(event==='tracks' && !a && facts.at?.tracks===7 && ops.clock>(bot.heard??=ops.clock+8)) return Object.assign(plan,{go:ops.who('namil'),near:2.6,face:ops.who('namil'),run:false}),true
  if(event==='register' && !facts.tied && facts.visit<0 && !facts.off){
    if(c.bind){
      const post=at(-64,71.1)
      if(ops.holding || away(post)<1.5 && ['loop','tie'].includes(a?.id)) return use()
      return Object.assign(plan,{go:post,near:1.1,face:post,run:true}),true
    }
    return Object.assign(plan,{go:at(-64,82),run:true}),true
  }
  if(event==='dawn' && a?.id?.startsWith('send-')){
    const id=c.rifle?'rifle':'supper',page=ops.decor.get(id)
    plan.go=null
    plan.face={x:page.x,d:page.d,y:.86}
    if(a.id==='send-'+id) tap()
    return true
  }
  if(event==='dawn' && ops.title==='See them off' && ops.who('deokjae').beside){
    const boy=ops.who('deokjae')
    plan.go=boy.pose==='wave' && !a?.id?.startsWith('wave') && ops.hint.includes('Step out')?at(p.x-.6,p.d+3):null
    plan.face=boy
    if(a?.id?.startsWith('wave')) tap()
    return true
  }
  if(event==='dawn' && ops.title.startsWith('Which one') && !a){
    plan.face=ops.decor.get(c.rifle?'rifle':'supper')??plan.face
    if(!ops.goal) return plan.go=null,true
  }
  if(event==='dawn' && ops.title.startsWith('Half for him')){
    if(c.share) return want(ops.who('lee'),'share')
    if(a?.id==='all') return use()
  }
  if(event==='range' && ops.title==='Answer him') return c.praise?want(ops.who('deokjae'),'truth'):want(ops.who('mansu'),'breeze')
  if(event==='lure' && c.quiet && !facts.alarm){
    const him=ops.who('elder')
    plan.crouch=true
    plan.fight=false
    if(ops.file.includes(him)){
      const way=[at(-70,-41),at(-78,-42),at(-86,-37),at(-86.5,-28.6)]
      if(away(way[bot.leg]??way[3])<1.6) bot.leg=Math.min(3,bot.leg+1)
      plan.go=way[bot.leg]
      plan.run=false
      return true
    }
    const way=[at(-47.4,-41.5),at(-56,-51),at(-67,-49)]
    if(bot.leg===0){
      if(away(way[0])<1.2){
        if(a?.id==='call') tap(),bot.leg=1
        plan.go=null
        plan.face=him
      }else plan.go=way[0],plan.near=.8
      return true
    }
    if(bot.leg<3){
      if(away(way[bot.leg])<1.5) bot.leg++,bot.waited=bot.time
      plan.go=way[Math.min(2,bot.leg)]
      return true
    }
    if(a?.id==='sleeve') return use()
    // Wait for the backs. Whistle again if they have all come home.
    const men=ops.enemies.filter(b=>b.calm && Math.hypot(b.x-him.x,b.d-him.d)<11)
    if(bot.leg===3 && men.some(b=>facing(b,p)>.35 && away(b)<17)){
      if(bot.time-bot.waited>9) bot.leg=0
      plan.go=null
      return true
    }
    bot.leg=4
    plan.go=him
    plan.near=1.2
    plan.face=him
    return true
  }
  if(event==='hide' && facts.stacked && !c.tidy && !facts.sat && !facts.caught && a?.id!=='sit') return want(at(-87.7,-21.6),'sit')
  if(event==='watch'){
    if(!c.letter && a?.id==='snow' || !c.cover && !facts.turned && ops.said('fire')){
      plan.go=null
      return true
    }
  }
  if(event==='light' && !c.go && !facts.passed && ops.goal && !ops.said('met')){
    plan.go=null
    return true
  }
  if(a?.id==='tell' && !c.tell){
    a.skip=true
    plan.face=ops.goal
    return true
  }
  if(event==='parting' && ops.courier) return want(c.send==='father'?at(-84.9,-19.2):at(-84.7,-20.8),c.send)
  if(event==='stand'){
    // Behind the field wall, and the lamps first. Then whoever is closest to the house.
    const step=facts.at?.stand??0
    if(step<3 || step>8) return
    const flames=game.people.filter(b=>b.lantern && (step!==6 || b.torch) && b.hp>0 && !b.hidden).map(b=>({x:b.x+.34*Math.cos(b.yaw)+.2*Math.sin(b.yaw),d:b.d-.34*Math.sin(b.yaw)+.2*Math.cos(b.yaw),y:.74}))
    const torch=step===6,post=torch?at(-84.6,-11.6):at(-75.9,-26.5)
    const near=flames.filter(f=>away(f)<(torch?40:34) && game.field.visible(p,f,1.5,.74)).sort((m,n)=>away(m)-away(n))[0]
    const hurt=p.hp<(bot.low?75:40)
    bot.low=hurt
    const reach=away(post)<1.2
    Object.assign(plan,{go:reach?null:post,near:1,run:true,crouch:reach && (hurt || game.reload>0),face:near??ops.goal,fight:hurt?false:'halt'})
    if(near && (reach || torch && away(near)<26) && !hurt) Object.assign(plan,{shoot:near,fight:false,go:null})
    return true
  }
  if(event==='press'){
    const i=facts.proof?facts.flips?.indexOf(1)??-1:-1
    if(i>=0 && a?.id?.startsWith('type')){
      const type=ops.decor.get('type'+i)
      plan.go=null
      plan.face={x:type.x,d:type.d,y:.93}
      if(a.id==='type'+i) tap()
      return true
    }
    if(a?.id==='pull'){
      plan.go=null
      plan.face=a.at
      const enough=c.clean?ops.bite+.35+.2*Math.sin(bot.time):3
      plan.interact=!ops.spent && ops.held<enough
      return true
    }
    if(a && ['ink','tell'].includes(a.id)) return use()
  }
  if(event==='hens' && ops.hens?.left.length){
    const hen=ops.hens.left.reduce((x,y)=>away(x)<away(y)?x:y)
    if(a?.id?.startsWith('hen')) return tap(),true
    plan.go=hen
    // Round the cart, when it stands between him and the hen.
    if(!(ops.clock<bot.look)){
      const held=bot.look>ops.clock-2 && away(bot.was)<.4 && away(hen)>1.5
      bot.round=held?(bot.round??0)+1:0
      bot.was={x:p.x,d:p.d}
      bot.look=ops.clock+1
    }
    if(bot.round){
      const to=Math.atan2(hen.x-p.x,hen.d-p.d),side=bot.round%4<2?2:-2
      plan.go=at(p.x+side*Math.cos(to),p.d-side*Math.sin(to))
    }
    plan.near=.8
    plan.face={x:hen.x,d:hen.d,y:.3}
    plan.run=!c.gentle
    plan.crouch=c.gentle && away(hen)<5
    return true
  }
  if(ops.title==='What will she write with?' && c.chalk){
    const her=ops.who('buni')
    if(a?.id==='break') return use()
    return Object.assign(plan,{go:away(her)>1.6?her:null,near:1.2,face:her}),true
  }
  if(a?.id==='break' && !c.chalk){
    plan.go=null
    return true
  }
  if(a?.id==='spoon' && c.sly){
    plan.go=null
    plan.face=a.at
    // Her head turns to whoever is talking, and her back to the bowls.
    const at=ops.who('granny').still?.face
    if(typeof at==='string' || at?.x===-70) tap()
    return true
  }
  if(event==='register' && !c.doors && !facts.alarm && (facts.warned?.length??0)>=2){
    // Goes to see what the soldiers want.
    const near=ops.enemies.reduce((x,y)=>!x || away(y)<away(x)?y:x,null)
    // Not into the middle of them. They can see him well enough from there.
    if(near) return Object.assign(plan,{go:near,near:17,face:near,run:true,crouch:false}),true
  }
  if(event==='flight' && !game.curtain){
    // Hands that know rice from cover: shoot, duck when hurt, tie what leaks.
    const wounded=p.hp<(bot.low?70:38)
    bot.low=wounded
    if(a?.id==='off' && !c.fetch) return Object.assign(plan,{fight:'halt',go:null}),true
    if(['off','up','climb','lift'].includes(a?.id)) return use()
    if(ops.riding && c.idle) return Object.assign(plan,{go:null,fight:false}),true
    if(ops.riding){
      plan.go=null
      plan.crouch=wounded || game.reload>0
      plan.fight=wounded?false:'halt'
      if(c.tie && a?.id?.startsWith('tie') && facts.leaks.length) return Object.assign(plan,{interact:!ops.spent,face:a.at,fight:false}),true
      if(c.tie && ops.todo?.length>1) plan.face=ops.todo[0],plan.fight=false
      return true
    }
    if(ops.goal) return Object.assign(plan,{go:ops.goal,near:.9,face:ops.goal,run:true,crouch:false,fight:false}),true
  }
  if(event==='lane' && facts.quiet && !c.sweep){
    plan.go=at(ops.cart.x+1.6,ops.cart.d)
    plan.face=ops.cart
    return true
  }
  // Sitting over something low, he looks at it and not over its head.
  if(ops.seat?.eyes?.y && !a && (ops.seat.fixed || !ops.goal || away(ops.goal)<3)) return Object.assign(plan,{go:null,face:ops.seat.eyes}),true
}`

// Share of the walk that goes back over ground crossed more than 20 s ago.
function retraced(track){
  let walked=0,back=0
  for(let i=1;i<track.length;i++){
    const [ax,ad]=track[i-1],[bx,bd]=track[i],dx=bx-ax,dd=bd-ad,step=Math.hypot(dx,dd)
    // A cut to somewhere else isn't a walk.
    if(step>9) continue
    walked+=step
    if(step<.6) continue
    for(let j=1;j<i-20;j++){
      const [px,pd]=track[j-1],[qx,qd]=track[j],l=Math.hypot(qx-px,qd-pd)
      if(l<.6 || l>9 || Math.hypot(qx-bx,qd-bd)>2.2) continue
      if((dx*(qx-px)+dd*(qd-pd))/(step*l)<-.5){back+=step;break}
    }
  }
  return {walked:Math.round(walked),retraced:walked?+(back/walked).toFixed(3):0}
}

export function playValley({seed=1,mode='first',difficulty='resistance',skill=.5,reload=false,limit=2400,watch,from,deeds=[],hurry=mode==='hurry',...choices}={}){
  Math.random=random(seed*977)
  const field=build(4)
  const run={clock:0,deaths:0,shots:0,per:{},saves:[],conjured:[]}
  let save=from??{index:4,stage:0,fresh:true,deeds},shots=0
  const make=()=>{
    const g=run.game=new Mission(field,4,(event,data)=>{if(event==='save') run.saves.push(save=JSON.parse(JSON.stringify(data)))},save,[])
    g.difficulty=difficulty
    shots=0
    return g
  }
  const hands=(0,eval)(act({...mode==='careless'?careless:{},...choices}))
  const bot=new Visit(make(),{seed,skill,hurry,listen:mode==='first',choose:hands})
  const track=[]
  bot.watch=g=>{
    run.clock+=bot.dt
    const event=g.step?.event
    run.per[event]=(run.per[event]??0)+bot.dt
    if((g.shots??0)>shots) run.shots+=g.shots-shots,(run.fired??={})[event]=(run.fired[event]??0)+g.shots-shots
    shots=g.shots??0
    const last=track.at(-1)
    if(!last || Math.floor(run.clock)>track.length) track.push([g.p.x,g.p.d])
    watch?.(g,run)
  }
  while(!run.game.done && run.clock<limit){
    const {stage}=run.game
    bot.run({limit,reload:()=>{run.deaths++;return make()},until:g=>reload && !g.done && g.stage!==stage})
    if(run.game.done || run.clock>=limit || run.game.p.hp<=0 && run.deaths>20) break
    if(run.game.stage===stage && !reload) break
    // Turned off at the wall, and on again the next evening.
    bot.game=make()
    bot.shown=null
    bot.brain.seen.clear()
  }
  Object.assign(run,retraced(track),{conjured:bot.conjured})
  return run
}

// Play it through and hold it to its word: whatever he chose is written down,
// somebody says so later, and nobody comes out of nowhere.
export function check(options){
  const label=JSON.stringify(options),heard=new Set(),ghosts=[]
  const run=playValley({hurry:true,limit:1500,...options,watch(g){
    const line=g.queue[0]
    if(!line || heard.has(line)) return
    heard.add(line)
    if(g.speaker?.hp<=0) ghosts.push(line)
  }})
  const {game}=run,{deeds:done}=game,{facts}=game.ops
  const said=text=>[...heard].some(line=>line.includes(text)),same=(id,want)=>assert.equal(done.has(id),want,id+' '+label)
  assert.ok(game.done,label+' stopped at '+game.step?.event+' '+game.objective?.title)
  assert.deepEqual(run.conjured.map(c=>c.what+' '+c.who+' '+c.range+' m, stage '+c.stage),[],label)
  assert.deepEqual(ghosts,[],label)
  for(const id of done) assert.ok(known[id],id+' is not in the list')
  const c={...careful,...options.mode==='careless'?careless:{},...options},carried=options.deeds??[]
  same('praised',c.praise)
  assert.equal(said('I’m a good shot, remember?'),c.praise,label)
  same('namilWrote',c.letter)
  // What went wrong one evening is what somebody mentions the next morning.
  const says=(text,want)=>assert.equal(said(text),!!want,text+' '+label)
  says('That was my stomach',facts.water===3 || facts.unfed.includes('lee'))
  says('like a jar of honey',!c.clean)
  says('shocking sore throat',facts.cat>0)
  assert.equal(facts.cat>0,!c.duck,label+' cats '+facts.cat)
  says('carved her one out of a potato',c.go && !c.lie)
  // The first line of it. A bot that runs on to the next door cuts off the last.
  says('We haven’t finished our homework',c.strict && facts.warned?.includes('school'))
  says('nobody had to watch it',c.steer)
  says('You’d have given me the whole thing',c.share)
  assert.equal(facts.unfed.length,Math.max(0,5-facts.helpings),label)
  assert.equal(facts.letter,c.rifle?'rifle':'supper',label)
  assert.equal(!!facts.tied,c.bind,label)
  same('metOkbun',c.go)
  same('chalkShared',c.chalk)
  same('grannyAte',c.sly)
  same('threeBowls',!facts.caught)
  assert.equal(!!facts.leeHurt,!c.fetch,label)
  same('riceKept',facts.rice>=50)
  assert.equal(said('But there’s rice.'),done.has('riceKept'),label)
  // Behind these doors is whoever got out of the prison, and nobody else.
  assert.equal(!!game.ops.who('printer'),carried.includes('printerFreed'),label)
  assert.equal(said('You learn that in third year'),carried.includes('teacherFreed'),label)
  if(c.go && !carried.includes('printerFreed')) same('toldOkbun',c.tell)
  // Three fights at most, and the first is his to avoid. Jars don't count.
  const fought=Object.keys(run.fired??{}).filter(event=>event!=='range')
  assert.ok(fought.every(event=>['lure','hide','stand','flight'].includes(event)),label+' fired in '+fought)
  // Everybody who has to be on the road tomorrow is alive.
  for(const key of ['mansu','deokjae','namil','lee','mentor']) assert.ok(game.ops.who(key).hp>0,key+' '+label)
  return run
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [,,seed=1,mode='first',verbose]=process.argv,{env}=process
  let line
  const run=playValley({seed:+seed,mode,difficulty:env.DIFF,skill:env.SKILL?+env.SKILL:undefined,reload:!!env.RELOAD,limit:env.LIMIT?+env.LIMIT:undefined,
    from:env.FROM?JSON.parse(readFileSync(env.FROM)):undefined,...JSON.parse(env.CHOICES??'{}'),watch(g,run){
      if(!verbose || !g.queue[0] || g.queue[0]===line) return
      line=g.queue[0]
      const [who,,text]=line.split('|')
      console.log(run.clock.toFixed(1).padStart(7),g.step.event.padEnd(9),who+' “'+text+'”')
    }})
  const {game:g}=run
  console.log(mode,seed,g.done?'done':'stopped at '+g.step?.event+' ('+g.objective?.title+') '+g.p.x.toFixed(1)+' '+g.p.d.toFixed(1),(run.clock/60).toFixed(1)+' min','deaths',run.deaths,'shots',run.shots,JSON.stringify(run.fired??{}))
  console.log(' ',Object.entries(run.per).map(([k,v])=>k+' '+v.toFixed(0)).join(' · '))
  console.log('  walked',run.walked,'m, back over',(run.retraced*100).toFixed(1)+'%','· deeds',[...g.deeds??[]].join(' '))
  if(run.conjured.length) console.log('  appeared or vanished in view:',run.conjured.map(c=>c.what+' '+c.who+' at '+c.range+' m, stage '+c.stage+' '+c.at).join('; '))
}
