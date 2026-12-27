// Plays the evening after the raid with the shared Pilot, no renderer.
//   node tools/play/night.mjs [seed] [fighting|hurt|alone] [careful|rush] [v]
import {fileURLToPath} from 'node:url'
import {Mission} from '../../src/mission.js'
import {chapters} from '../../src/story.js'
import {build} from '../../src/world.js'
import {distance,point,random} from '../../src/field.js'
import {Pilot} from './headless.mjs'

// How the raid can have ended, as far as this evening is concerned.
export const endings={
  fighting:{manSu:'home',deokJae:'home',namIl:'fighting',orders:'intercepted',losses:0},
  hurt:{manSu:'home',deokJae:'lost',namIl:'hurt',orders:'delivered',losses:1},
  alone:{manSu:'lost',deokJae:'lost',namIl:'hurt',orders:'intercepted',losses:2}
}

// Go where the marker is, do what the prompt says. A string, so the browser
// can run the same hands: it is rebuilt there with only the game and brain.
export const act=(mode='careful')=>`(g,b)=>{
  const {plan}=b,{ops,p}=g,a=g.action,event=g.objective?.event
  const away=(q)=>q?Math.hypot(p.x-q.x,p.d-q.d):Infinity
  plan.interact=false
  plan.fight=ops.tension?'move':false
  plan.near=a && !a.why?1.25:.95
  plan.crouch=false
  plan.run=undefined
  const goal=ops.goal??(a?a.at:null)
  if(event==='grove' && ops.facts.there){
    plan.crouch=true
    plan.go=null
    plan.face={x:0,d:20}
    return false
  }
  if(event==='lanterns'){
    plan.crouch=${mode==='careful'} && g.suspicion>.12
    plan.run=${mode!=='careful'}
  }
  if(event==='bait'){
    plan.run=true
    if(ops.facts.lantern===1) plan.fight=false
  }
  plan.go=goal
  plan.face=goal
  if(a && !a.why && (!goal || away(goal)<2.6) && g.clock-(b.pressed??-1)>.4 && a.id!=='wait'){
    if(a.time) plan.interact=!ops.spent
    else{b.pressed=g.clock;plan.tap='KeyE'}
  }
  return g.done
}`

export function playNight({seed=1,ending='fighting',mode='careful',difficulty='resistance',skill=.55,reload=false,limit=1200,watch}={}){
  Math.random=random(seed*977)
  const field=build(4,null,chapters[7].ground)
  const run={clock:0,deaths:0,per:{},saves:[],conjured:[]}
  const hands=(0,eval)(act(mode))
  const make=save=>{
    const g=run.game=new Mission(field,7,(event,data)=>{if(event==='save') run.saves.push(JSON.stringify(data))},
      save??{index:7,stage:0,fresh:true,raid:endings[ending]},[])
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
  let g=make(),stage=0
  while(!g.done && run.clock<limit && run.deaths<8){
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
