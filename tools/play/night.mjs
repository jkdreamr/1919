// Plays the evening after the raid with the shared Pilot, no renderer.
//   node tools/play/night.mjs [seed] [fighting|hurt|alone] [careful|rush] [v]
import {fileURLToPath} from 'node:url'
import {Mission} from '../../src/mission.js'
import {chapters} from '../../src/story.js'
import {build} from '../../src/world.js'
import {distance,point,random} from '../../src/field.js'
import {alley,hollow} from '../../src/hollowPlace.js'
import {Pilot} from './headless.mjs'

// How the raid can have ended, as far as this evening is concerned.
export const endings={
  fighting:{manSu:'home',deokJae:'home',namIl:'fighting',orders:'intercepted',losses:0},
  hurt:{manSu:'home',deokJae:'lost',namIl:'hurt',orders:'delivered',losses:1},
  alone:{manSu:'lost',deokJae:'lost',namIl:'hurt',orders:'intercepted',losses:2}
}

// Go where the marker is, do what the prompt says. A string, so the browser
// can run the same hands: it is rebuilt there with only the game and brain.
// Everything that can be done or left alone in Spring Hollow. A run may ask for
// any of it: old (read the farmer his line), hen (button|out|look|no),
// clock (hold|leave|no), lamp, hush, tuck, swing, patient at the doors, low
// under the branch, gentle with the pins, listen (or skip every line).
export const usual={old:1,hen:'button',clock:'hold',lamp:1,hush:1,tuck:1,swing:1,patient:1,low:1,gentle:1,listen:1}
export const act=(mode='careful',will={})=>`(g,b)=>{
  const will=${JSON.stringify({...usual,...will})}
  const {plan}=b,{ops,p}=g,a=g.action,event=g.objective?.event
  const away=(q)=>q?Math.hypot(p.x-q.x,p.d-q.d):Infinity
  plan.interact=false
  plan.fight=ops.tension?'move':false
  plan.near=a && !a.why?1.25:.95
  plan.crouch=false
  plan.run=undefined
  if(!will.listen && g.queue.length && Math.floor(g.clock*3)%2 && g.clock-(b.skipped??-1)>.3){
    b.skipped=g.clock
    plan.tap='KeyF'
    return false
  }
  if(g.lesson) return plan.interact=true,plan.go=null,false
  let goal=ops.goal??(a?a.at:null)
  const {facts}=ops
  if(event==='grove' && ops.facts.there){
    plan.crouch=true
    plan.go=null
    // Anybody turns round when it gets light behind him.
    plan.face=ops.facts.looked && !ops.said('search')?{x:.4,d:-40}:{x:0,d:20}
    return false
  }
  if(event==='lanterns'){
    // Somebody careful looks over his shoulder, and gets low before a lamp does.
    const lag=Math.max(0,...ops.file.map(a=>Math.hypot(a.x-p.x,a.d-p.d)))
    const lamp=Math.min(99,...ops.enemies.filter(a=>a.calm).map(a=>Math.hypot(a.x-p.x,a.d-p.d)))
    plan.crouch=${mode==='careful'} && (g.suspicion>.12 || lamp<23)
    plan.run=${mode!=='careful'}
    b.waits=${mode==='careful'} && !ops.tension && lag>(b.waits?9:13)
    // Two men and a lamp coming this way: lie low and let them go by.
    if(g.clock-(b.looked??-9)>.5) b.closing=lamp<(b.lampWas??99)-.2,b.lampWas=lamp,b.looked=g.clock
    b.lying=${mode==='careful'} && !ops.tension && b.closing && lamp<25 ? (b.lying||g.clock) : 0
    if(b.waits || b.lying && g.clock-b.lying<14) goal=null
  }
  if(event==='bait'){
    plan.run=true
    if(ops.facts.lantern===1) plan.fight=false
  }
  plan.go=goal
  plan.face=goal??ops.goal
  // Nobody marks the old man's lamp. It is just the only light there is.
  const old=g.tags.farmer
  if(will.old && !facts.farmer && (event==='doors' && facts.mother || event==='carry' && facts.released) && !old.hidden) plan.go=plan.face=goal={x:old.x-.9,d:old.d}
  if(facts.clock==='seen' && will.clock==='leave' && facts.wedOut!=='gone') plan.face={x:5.3,d:-99.2},plan.go=goal={x:3.9,d:-99.9}
  if(event==='carry' && facts.up && !facts.down){
    // He looks where the far end has to go, and the far end goes there.
    const way=${JSON.stringify(alley)},f=facts.front
    while((b.leg??=1)<way.length-1 && Math.hypot(f.x-way[b.leg][0],f.d-way[b.leg][1])<1.1) b.leg++
    plan.near=.3
    plan.go=facts.crying>0?null:{x:way[b.leg][0],d:way[b.leg][1]}
    plan.face=null
    const mid=(p.d+f.d)/2
    plan.crouch=!!will.low && mid>${hollow.bough.d-2.4} && mid<${hollow.bough.d+.2}
    plan.interact=a?.id==='step' && !ops.spent
    return g.done
  }
  if(facts.hen===1.5 && will.hen==='out' && facts.henGo && !facts.whistled) plan.face=facts.henGo
  const no=a && (a.id==='line' && event!=='dawn' && !will.old || a.id==='dark' && !will.lamp || a.id==='hush' && !will.hush || a.id==='tuck' && !will.tuck || a.id==='swing' && !will.swing ||
    a.id==='bundle' && will.clock==='no' || a.id==='pendulum' && will.clock!=='hold' || a.id==='leaveClock' && will.clock!=='leave' ||
    a.id==='coat' && will.hen==='no' || a.id==='button' && will.hen!=='button' || a.id==='henout' && will.hen!=='out' || a.id==='tug')
  // Somebody patient knocks once and listens. Somebody in a hurry doesn't.
  const patient=a && a.id.startsWith('knock') && g.queue.length && will.patient
  if(a && !a.why && !patient && (!goal || away(goal)<(a.id==='line'?3.1:2.6)) && g.clock-(b.pressed??-1)>.4 && a.id!=='wait' && !no){
    // A pin that catches: lift, and let go once it is free.
    if(a.time) plan.interact=!ops.spent && !(a.until && will.gentle && g.helpTime>a.until+.12)
    else{b.pressed=g.clock;plan.tap='KeyE'}
  }
  return g.done
}`

export function playNight({seed=1,ending='fighting',mode='careful',difficulty='resistance',skill=.55,reload=false,limit=1500,will={},from,until,watch}={}){
  Math.random=random(seed*977)
  const field=build(4,null,chapters[7].ground)
  const run={clock:0,deaths:0,per:{},saves:[],conjured:[]}
  const hands=(0,eval)(act(mode,will))
  const make=save=>{
    const g=run.game=new Mission(field,7,(event,data)=>{if(event==='save') run.saves.push(JSON.stringify(data))},
      save??(from?JSON.parse(from):{index:7,stage:0,fresh:true,raid:endings[ending]}),[])
    g.difficulty=difficulty
    if(run.pilot) run.conjured.push(...run.pilot.conjured)
    run.pilot=new Pilot(g,{seed:seed+run.deaths,skill})
    run.pilot.watch=g=>{
      run.clock+=1/60
      run.per[g.objective?.event]=(run.per[g.objective?.event]||0)+1/60
      watch?.(g,run)
    }
    return g
  }
  let g=make(),stage=g.stage
  while(!g.done && run.clock<limit && run.deaths<8 && !(until && g.objective?.event===until)){
    run.pilot.play({fight:false},(g,b)=>hands(g,b) || reload && !g.done && g.stage!==stage,20)
    if(g.p.hp<=0 || reload && !g.done && g.stage!==stage){
      if(g.p.hp<=0) run.deaths++
      g=make(JSON.parse(run.saves.at(-1)))
      stage=g.stage
    }
  }
  run.conjured.push(...run.pilot.conjured)
  return run
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [,,seed=1,ending,mode,verbose]=process.argv
  const script=[]
  let line
  const run=playNight({seed:+seed,ending,mode,difficulty:process.env.DIFF,watch(g,run){
    if(!g.queue[0] || g.queue[0]===line) return
    line=g.queue[0]
    const [who,,text]=line.split('|')
    script.push(run.clock.toFixed(1)+' '+who+' “'+text+'”')
  }})
  const {game:g}=run
  console.log(ending??'fighting',seed,g.done?'done':'stuck at '+g.objective.event,run.clock.toFixed(0)+' s','deaths',run.deaths,
    Object.entries(run.per).map(([k,v])=>k+' '+v.toFixed(0)).join(' '),'shots',g.shots,'deeds',[...g.deeds??[]].join(' '))
  if(run.conjured.length) console.log('  appeared or vanished in view:',run.conjured.map(c=>c.what+' '+c.who+' at '+c.range+' m').join('; '))
  if(verbose) console.log(script.join('\n'))
}
