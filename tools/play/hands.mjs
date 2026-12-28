// What the players of the prologue and the march have in common. Reads the
// objective, the marker and the prompt, and answers with keys and a mouse.
import {Mission} from '../../src/mission.js'
import {build} from '../../src/world.js'
import {random} from '../../src/field.js'
import {Pilot} from './headless.mjs'

// The start of a pair of hands, as text: (g,b,choices) are in scope, and
// `special` holds what a scene needs beyond walking up and pressing E.
// hurry: sprint and skip. Otherwise look at new people and hear them out.
export const hands=(choices,special)=>`(g,b)=>{
  const pick=${JSON.stringify(choices)}
  const {plan}=b,{ops,p}=g,step=g.objective,event=step?.event,a=g.action,facts=ops?.facts??{}
  if(!event) return g.done
  if(!(b.now<=g.clock)) Object.assign(b,{pressed:-9,pause:0,title:'',met:b.met??['Jun-seo']})
  b.now=g.clock
  const away=q=>q?Math.hypot(p.x-q.x,p.d-q.d):Infinity
  const who=name=>g.tags[name]
  const tap=(gap=.5)=>{if(g.clock-b.pressed>gap){b.pressed=g.clock;plan.tap='KeyE'}}
  const goal=step.live?ops.goal:{x:step.x,d:step.d}
  Object.assign(plan,{go:goal,face:goal,fight:false,interact:false,crouch:false,jump:false,back:false,ahead:false,strafe:0,tap:null,near:a&&!a.why?1.2:.9,run:pick.hurry||(g.clock+3)%12<4})
  if(pick.hurry && (g.queue.length && !g.lesson || g.complete && g.wait>0) && g.frames++%4===0) plan.tap='KeyF'
  const {special,hold}=(${special})({g,b,plan,ops,p,event,a,facts,away,who,tap,pick,goal})??{}
  if(special) return g.done
  if(!pick.hurry && !g.lesson && !hold){
    // Somebody new is worth a look, and so is a new line at the top.
    const speaker=g.queue[0]?.split('|')[0]
    if(speaker && !b.met.includes(speaker)) b.met.push(speaker),b.pause=g.clock+2.5
    if(step.title!==b.title) b.title=step.title,b.pause=Math.max(b.pause,g.clock+1.4)
    if(g.clock<b.pause) return Object.assign(plan,{go:null,face:g.speaker??goal}),g.done
    if(g.queue.length>1 && a && !hold) return Object.assign(plan,{go:null,face:g.speaker??a.at}),g.done
  }
  if(g.lesson) plan.interact=true
  else if(!step.live){
    if(plan.go===goal) plan.near=.55
    if(g.near && g.canInteract){
      if(g.holdDuration) Object.assign(plan,{interact:true,go:null})
      else tap()
    }
  }else if(a && !a.why && a.id!=='wait' && (!goal || away(goal)<2.8 || a.pull && ops.active || a.at && away(a.at)<1.3)){
    // Room to step back in has to be made first.
    if(a.pull && !ops.active && away(a.at)>2) plan.near=1.6
    else if(a.time){
      Object.assign(plan,{go:null,face:a.at,interact:!ops.spent && !(a.until && g.helpTime>a.until+(pick.push?9:.12))})
      plan.back=!!a.pull && plan.interact
    }else tap(pick.hurry?.35:.6)
  }
  return g.done
}`

// Play one map from its first step to its last.
export function play(index,act,{seed=1,difficulty='resistance',skill=.55,reload=false,limit=1500,patience=90,watch,save,deeds,invited=[],until}={}){
  Math.random=random(seed*977)
  const field=build(index)
  const run={clock:0,deaths:0,per:{},saves:[],conjured:[],track:[]}
  const hand=(0,eval)(act)
  const make=save=>{
    const g=run.game=new Mission(field,index,(event,data)=>{if(event==='save') run.saves.push(JSON.stringify(data))},save,invited)
    for(const deed of deeds??[]) if(!save?.saved) g.deeds.add(deed)
    g.difficulty=difficulty
    g.frames=0
    if(run.pilot) run.conjured.push(...run.pilot.conjured)
    run.pilot=new Pilot(g,{seed:seed+run.deaths,skill})
    run.pilot.watch=g=>{
      const event=g.objective?.event
      if(Math.floor(run.clock+1/60)!==Math.floor(run.clock)) run.track.push({x:g.p.x,d:g.p.d})
      run.clock+=1/60
      run.per[event]=(run.per[event]||0)+1/60
      // The same step in the same place with nobody talking is a dead end.
      const now=[g.stage,g.queue[0],Math.round(g.p.x/2),Math.round(g.p.d/2),g.action?.id].join()
      if(now!==run.mark) Object.assign(run,{mark:now,since:run.clock})
      watch?.(g,run)
    }
    return g
  }
  let g=make(save),stage=g.stage
  while(!g.done && run.clock<limit && !(run.clock-run.since>patience) && run.deaths<8 && !until?.(g)){
    const at=run.clock
    run.pilot.play({fight:false},(g,b)=>hand(g,b) || until?.(g) || reload && !g.done && g.stage!==stage,20)
    if(g.p.hp<=0 || reload && !g.done && g.stage!==stage){
      if(g.p.hp<=0) run.deaths++
      g=make(JSON.parse(run.saves.at(-1)))
      stage=g.stage
    }
    if(run.clock===at) break
  }
  run.conjured.push(...run.pilot.conjured)
  return run
}
export function report(run){
  const {game,clock,per,deaths,conjured}=run
  console.log(game.done?'done':'stopped at '+game.objective?.event+' '+game.p.x.toFixed(1)+','+game.p.d.toFixed(1),(clock/60).toFixed(1)+' min',deaths+' deaths')
  console.log(Object.entries(per).map(([event,time])=>event+' '+time.toFixed(0)).join(' · '))
  console.log('deeds',[...game.deeds].join(' ')||'none')
  if(conjured.length) console.log('conjured',conjured.map(c=>c.what+' '+c.who+' '+c.at+'s '+c.range+'m').join(', '))
}
