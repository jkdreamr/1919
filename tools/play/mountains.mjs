// Plays the way north through the mountains with the shared Pilot, no renderer.
//   node tools/play/mountains.mjs [seed] [first|sprint|careless] [json choices] [v]
import {fileURLToPath} from 'node:url'
import {Mountains,phases} from '../../src/withdrawal.js'
import {build} from '../../src/world.js'
import {random} from '../../src/field.js'
import {Pilot} from './headless.mjs'

export {phases}
// What a player can choose with hands or feet, and what this one does unless
// told otherwise. back: walks into the pines heels first. scuff: rubs out the
// sign. gun: the knoll the machine gun goes on. jobs: what gets done before
// light, first things first. pull: metres past the white stone when the fight
// is opened. creep: tries the picket at the bridge unseen.
export const choices={back:true,scuff:false,gun:'east',jobs:['pine','logs','pit','bank'],pull:1,dress:'giTae',spare:'back',bills:true,sign:true,letter:true,creep:false,shootFirst:false}

// Go where the marker is, do what the prompt says. A string, so the browser
// can run the same hands: it is rebuilt there with only the game and brain.
// first: reads, strolls, runs a third of the way. sprint: skips every line.
// careless: runs through the dark and shoots whatever it sees.
export const act=(mode='first',picked={})=>`(g,b)=>{
  const me=${JSON.stringify({...choices,...picked})},hurry=${mode==='sprint'},wild=${mode==='careless'}
  if(g.done) return true
  b.beat=(b.beat??0)+1
  if(b.beat%5) return false
  const {p,now,clock,field}=g,id=g.phase.id,{plan}=b
  const gap=(a,c)=>Math.hypot(a.x-c.x,a.d-c.d),at=(x,d)=>({x,d})
  const foes=g.people.filter(a=>a.side<0 && a.hp && !a.hidden && !a.retreating && !a.fled)
  const hot=foes.filter(a=>!a.calm && gap(a,p)<50)
  const sees=(a,h=p.y-.3)=>field.visible(a,p,1.5,h)
  Object.assign(plan,{go:null,face:null,near:.8,fight:false,range:40,crouch:false,interact:false,run:hurry||wild||(clock+3)%12<4})
  if(hurry && g.queue.length && !hot.length) plan.tap='KeyF'
  if(g.lesson){plan.interact=true;return false}
  if(g.veiled || !g.goal) return false
  const goal=at(g.goal.x,g.goal.d),a=g.action
  const press=()=>{
    if(a.time){plan.interact=true;plan.go=null;plan.face=a.dress?at(g.tags[a.dress].x,g.tags[a.dress].d):goal}
    else if(clock-(b.pressed??-9)>.6){b.pressed=clock;plan.tap='KeyE'}
  }
  plan.go=goal
  // There is only one way over the bridge, gun or no gun.
  plan.direct=id==='bridge'
  if(gap(p,goal)<2){plan.go=null;plan.face=goal}
  // Hurt, or loading in the open: get behind something first.
  const shelter=()=>{
    plan.fight='halt'
    const hurt=p.hp<(b.hiding?82:52),watched=hot.some(a=>gap(a,p)<42 && sees(a))
    b.hiding=hurt
    if(wild || !watched && !hurt || !hurt && !g.reload) return false
    let spot=null,cost=Infinity
    const weigh=(c,r)=>{
      const value=r+9*hot.filter(a=>field.visible(a,c,1.5,1)).length
      if(value<cost){cost=value;spot=c}
    }
    // Where he holds he knows the logs, the parapet, and the ground behind them.
    const known={narrows:[[-10,126.8],[-11.6,126.8],[10,127.6],[11.4,127.6],[-6.6,134.4],[7.6,133.4]],bridge:[...now.step==='drop'?[]:[[26,222],[17,223.4],[28,226]],[39.4,229],[42.4,222]]}[id]
    if(known && (id!=='bridge' || now.step!=='picket')) for(const [x,d] of known) weigh(at(x,d),.7*gap(p,at(x,d)))
    else for(let i=0;i<16;i++) for(const r of [1.2,2.4,4,6.5,9]){
      const c=at(p.x+r*Math.sin(i*Math.PI/8),p.d+r*Math.cos(i*Math.PI/8))
      if(field.open(c.x,c.d,.4) && field.visible(p,c,.3,.3,.3)) weigh(c,r)
    }
    if(!spot) return false
    const there=gap(p,spot)<.8
    Object.assign(plan,{go:spot,near:.4,run:true,crouch:there,fight:hurt && !there?false:'halt'})
    return true
  }
  const fromTheWall=()=>Object.assign(plan,{go:gap(p,at(24.2,222.4))>1.4?at(24.2,222.4):null,near:.8,face:goal})
  const fight=()=>{
    if(shelter()) return
    if(g.goal.title==='Stop the machine gun') fromTheWall()
    // Whatever has to be done under fire is done when nobody is looking.
    // With the bridge gone it doesn't matter who is left on the other bank.
    const near=a?.wedge?24:38
    if(a && !a.cache && !a.loot && !(a.time>.8 && hot.some(a=>gap(a,p)<near && sees(a)) && !a.raise)) press()
  }
  // Low and slow. If one of them could see him, out of his sight until he
  // looks somewhere else, but not all night.
  const quietly=()=>{
    const near=foes.filter(a=>a.calm && gap(a,p)<22)
    if(wild || !near.length && !(g.wary>0)) return
    Object.assign(plan,{crouch:true,run:false})
    const danger=near.some(a=>gap(a,p)<14 && Math.cos(Math.atan2(p.x-a.x,p.d-a.d)-a.yaw)>-.1 && !(a.pause>clock+1) && field.visible(a,p,1.5,.8))
    if(!danger && !(clock<b.lowUntil) || b.hid>24 || gap(p,goal)<2.4) return
    if(danger) b.lowUntil=clock+1.4
    b.hid=(b.hid??0)+.083
    if(!danger) return void(plan.go=null)
    let spot=null,cost=Infinity
    for(let i=0;i<16;i++) for(const r of [0,1.5,3,5,7.5]){
      const c=at(p.x+r*Math.sin(i*Math.PI/8),p.d+r*Math.cos(i*Math.PI/8))
      if(!field.open(c.x,c.d,.4) || !field.visible(p,c,.3,.3,.3)) continue
      const value=r+7*near.filter(a=>field.visible(a,c,1.5,.8)).length+9*near.filter(a=>gap(a,c)<8).length
      if(value<cost){cost=value;spot=c}
    }
    Object.assign(plan,{go:spot,near:.5})
  }
  const wanted=a && !(a.job || a.send || a.side && a.side!==me.gun || a.dress && a.dress!==me.dress || a.how && a.how!==me.spare ||
    a.bill!=null && (!me.bills || now.step==='greet') || a.lifted && me.bills && now.bills.some(Boolean) || a.swap && !me.sign || a.scuff && !me.scuff ||
    a.letter && !me.letter)
  // A shell on its way to where he stands. He has two seconds to be elsewhere.
  const shell=!wild && g.shells.find(s=>!s.burst && gap(s,p)<5.4)
  if(shell && !g.quiet){
    const way=gap(shell,p)<.5?p.yaw:Math.atan2(p.x-shell.x,p.d-shell.d)
    const spots=[0,.7,-.7,1.4,-1.4,2.4].map(turn=>at(p.x+5.5*Math.sin(way+turn),p.d+5.5*Math.cos(way+turn))).filter(c=>field.open(c.x,c.d,.4))
    if(spots[0]) Object.assign(plan,{go:spots[0],near:.5,run:true,fight:false})
    return false
  }
  if(id==='dig'){
    if(wanted){press();return false}
    if(now.step==='carry') plan.go={west:at(-13.6,127.3),east:at(11.6,129.6)}[me.gun]
    if(now.step!=='work') return false
    const spots={pine:at(-6.2,112.8),logs:at(3.4,123.4),pit:me.gun==='west'?at(17.4,127):at(-17.4,127.3),bank:at(0,130.2)}
    const left=me.jobs.filter(job=>!g.log.jobs.includes(job)),manned=job=>now.crews.some(c=>c.job===job)
    // Send whoever is free to the next job, then help with the first.
    const next=now.crews.some(c=>!c.job) && left.find(job=>!manned(job)),here=next||left.find(manned)||left[0]
    if(!here) return false
    plan.go=gap(p,spots[here])>(next?18:1.8)?spots[here]:null
    plan.face=spots[here]
    if(a?.send===next && next) press()
    else if(a?.job===here && !next) press()
    return false
  }
  if(id==='narrows' && now.step==='wait'){
    const stone=at(1.9,107.4),lying=g.goal.d<109
    if(wild || me.shootFirst && now.did.includes('forward')){
      Object.assign(plan,{fight:'halt',range:46})
      return false
    }
    Object.assign(plan,{go:lying?null:goal,crouch:lying || foes.length>0,run:false,face:stone})
    const lead=Math.max(-1,...g.unit('first').map(a=>a.d))
    if(lead<107.4+me.pull) return false
    if(!a?.pull) Object.assign(plan,{fight:'halt',range:46})
    else if(clock-(b.pressed??-9)>1.2){b.pressed=clock;plan.tap='KeyE'}
    return false
  }
  // Behind the gun he stays there until he is told to run.
  if(id==='turns' && now.step==='cover'){
    const rest=p.hp<(b.resting?85:42)
    b.resting=rest
    if(g.manning && !rest){Object.assign(plan,{go:null,fight:true,range:60});return false}
    if(rest && !g.manning){fight();return false}
    if(g.manning || g.gunNear){
      if(clock-(b.pressed??-9)>.6){b.pressed=clock;plan.tap='KeyE'}
      return false
    }
    Object.assign(plan,{go:goal,near:.6,run:true,fight:false})
    return false
  }
  if(hot.length && !g.quiet){
    fight()
    // Behind the logs he puts his head up to shoot, and down again.
    if(!wild && id==='narrows' && !plan.go && plan.fight==='halt' && now.did.includes('spread')){
      if(gap(p,goal)<2.4) Object.assign(plan,{go:gap(p,goal)>.7?goal:null,near:.6})
      if(hot.filter(a=>gap(a,p)<44 && sees(a)).length>1 && clock%4.4<1.5) plan.crouch=true
    }
    return false
  }
  if(wanted){press();return false}
  if(id==='wade' && now.step==='shoe') plan.near=1.6
  if(id==='hamlet' && me.bills && now.step==='pot' && now.did.includes('tear') && now.bills.some(Boolean))
    plan.go=[at(-6,28.6),at(5.2,38.4),at(-7.4,41.4)][now.bills.findIndex(Boolean)]
  if(id==='supper'){
    if(now.step==='share') plan.near=1.6
    plan.back=me.back && now.step==='walk'
  }else plan.back=false
  if(id==='search'){
    if(now.step==='talk'){
      const {grandmother:old}=g.tags
      Object.assign(plan,{go:null,face:me.spare==='bowls' && now.bundle?at(old.x+now.bundle[0],old.d+now.bundle[1]):old})
    }else{
      if(me.scuff && !g.log.scuffed && g.age<9) plan.go=at(-27.4,84)
      // Nobody looks round while an officer is asking questions.
      if(!now.heardOut || now.did.includes('clerkGoes')) quietly()
      else if(!wild){
        Object.assign(plan,{crouch:true,run:false})
        // Let them get to him first.
        if(clock-now.heardOut<7 && g.unit('patrol').some(o=>o.calm && gap(o,p)<14 && o.d>97)) plan.go=null
      }
    }
  }
  if(id==='overhang' && now.step==='choose'){
    plan.go=plan.face=at(g.tags[me.dress].x,g.tags[me.dress].d)
    plan.near=1.4
  }
  if(id==='bridge'){
    if(now.step==='picket'){
      // Lie down behind the bank, wait for the whistle, then fire first. Or
      // don't, and see whether they can be got round.
      if(me.creep) quietly()
      else if(g.log.lure?now.lured && g.since>22:g.since>8 || wild) Object.assign(plan,{go:at(12.4,219.2),near:1.4,crouch:gap(p,at(12.4,219.2))<4,fight:'halt',range:30})
      else Object.assign(plan,{go:at(8.4,217.4),crouch:true,run:false})
    }else plan.fight='halt'
    // A man on a rock is shot at from where you are, not walked up to.
    if(now.step==='shield' && now.shooter && !plan.crouch) fromTheWall()
  }
  return false
}`

export const start=(save,emit=()=>{},difficulty='resistance',extra={})=>
  new Mountains(build(5,null,'mountains'),emit,save??{index:5,stage:0,fresh:true,mountain:true,...extra},[],undefined,difficulty)

// raid, valley and deeds are what the chapters before this one hand over.
export function playMountains({seed=1,mode='first',difficulty='resistance',skill=.45,reload=false,limit=2400,from,until,watch,raid,valley,deeds,...picked}={}){
  Math.random=random(seed*977)
  const run={clock:0,deaths:0,per:{},saves:[],conjured:[],track:[],lost:0}
  const hands=(0,eval)(act(mode,picked))
  let kept=0
  const make=save=>{
    const g=run.game=start(save,(event,data)=>{
      if(event!=='save') return
      run.saves.push(JSON.stringify(data))
      kept=run.clock
    },difficulty,{raid,valley,deeds})
    if(run.pilot) run.conjured.push(...run.pilot.conjured)
    run.pilot=new Pilot(g,{seed:seed+run.deaths,skill})
    run.pilot.watch=g=>{
      run.clock+=1/60
      run.per[g.phase.id]=(run.per[g.phase.id]||0)+1/60
      if(run.clock-(run.track.at(-1)?.t??-1)>=1) run.track.push({x:g.p.x,d:g.p.d,t:run.clock})
      watch?.(g,run)
    }
    return g
  }
  let g=make()
  if(from) g.begin(from)
  let {stage}=g
  const over=()=>g.done || until?.(g)
  // A save can lag a scene that opens under fire.
  const saved=()=>JSON.parse(run.saves.at(-1)).phase===g.phase.id
  while(!over() && run.clock<limit && run.deaths<25){
    run.pilot.play({},(g,b)=>hands(g,b) || until?.(g) || reload && g.stage!==stage && saved(),20)
    if(g.p.hp>0 && (over() || !reload || g.stage===stage || !saved())) continue
    if(g.p.hp<=0){
      run.deaths++
      run.lost=Math.max(run.lost,run.clock-kept)
    }
    g=make(JSON.parse(run.saves.at(-1)))
    stage=g.stage
  }
  run.conjured.push(...run.pilot.conjured)
  return run
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [,,seed=1,mode='first',json='{}',verbose]=process.argv
  const script=[],options=JSON.parse(json)
  let line,step
  const run=playMountains({seed:+seed,mode,...options,watch(g,run){
    const [last]=g.queue,here=g.phase.id+':'+g.now.step
    if(here!==step && verbose){
      step=here
      script.push(run.clock.toFixed(0).padStart(5)+'  ['+here+'] '+(g.goal?.title??'')+(g.hint?' · '+g.hint:'')+'   hp '+g.p.hp.toFixed(0)+' at '+g.p.x.toFixed(0)+' '+g.p.d.toFixed(0))
    }
    if(!last || last===line) return
    line=last
    const [who,,text]=last.split('|')
    if(verbose) script.push(run.clock.toFixed(0).padStart(5)+'  '+who+' “'+text+'”')
  }})
  const {game:g}=run
  if(verbose) console.log(script.join('\n'))
  console.log(mode,seed,g.done?'done':'stuck at '+g.phase.id+':'+g.now.step,(run.clock/60).toFixed(1)+' min','deaths',run.deaths,'longest replay',run.lost.toFixed(0)+' s',
    'shots',g.shots,'\n ',Object.entries(run.per).map(([k,v])=>k+' '+v.toFixed(0)).join(' '),g.done?'':'\n  Dong-wook '+JSON.stringify(['x','d','hp','dest','path','support','downed','hidden'].map(k=>g.tags.lee?.[k]))+' player '+g.p.x.toFixed(1)+' '+g.p.d.toFixed(1),'\n  deeds',[...g.deeds].join(' '),'· lost',(g.log.lost??[]).join(' '))
  if(run.conjured.length) console.log('  appeared or vanished in view:',run.conjured.map(c=>c.what+' '+c.who+' at '+c.range+' m, '+phases[c.stage].id).join('; '))
}
