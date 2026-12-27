// Plays Ashes with the shared Pilot, no renderer.
//   node tools/play/ashes.mjs [seed] [listen|rush] [v] [salt=0 lesson=0 socks=0 wrong=1 reply=1 kite=1 …]
import {fileURLToPath} from 'node:url'
import {Mission} from '../../src/mission.js'
import {build} from '../../src/world.js'
import {chapters} from '../../src/story.js'
import {random} from '../../src/field.js'
import {Pilot} from './headless.mjs'
import {actRiver,usualRiver} from './river.mjs'

// salt, lesson, socks, notice: do it or walk past. wrong: get the door and the knot
// wrong first. reply: say "here" to the wrong voice. listen: hear people out.
const usual={salt:1,lesson:1,socks:1,notice:1,wrong:0,reply:0,listen:1}

// Go where the marker is, do what the prompt says. A string, so the browser
// can run the same hands: it is rebuilt there with only the game and brain.
export const act=choices=>`(g,b)=>{
  const will=${JSON.stringify({...usual,...choices})}
  const {plan}=b,{ops,p}=g,a=g.action,event=g.objective?.event,{facts}=ops
  const away=q=>q?Math.hypot(p.x-q.x,p.d-q.d):Infinity
  Object.assign(plan,{interact:false,fight:ops.tension?'move':false,near:a && !a.why?1.25:.8,crouch:false,run:will.listen?false:undefined,back:false})
  const goal=ops.goal??a?.at??null
  plan.go=goal
  plan.face=goal && {...goal,y:.9}
  const press=()=>{if(g.clock-(b.pressed??-1)>.4){b.pressed=g.clock;plan.tap='KeyE'}}
  if(ops.cutting || g.done) return g.done
  if(will.listen && g.queue.length && !ops.active && event!=='called'){
    // Stand still for as long as somebody is speaking to you.
    if(away(goal)<6 || !goal) plan.go=null
    return false
  }
  if(!will.listen && g.queue.length && event!=='called' && Math.floor(g.clock*3)%2) plan.tap='KeyF'
  if(event==='called'){
    if(a?.id==='here'){
      if(will.reply && !facts.reply){press();return false}
    }
    // Keep the house between him and whoever carries a lantern.
    plan.crouch=!ops.tension
    plan.run=!!ops.tension
    if(ops.tension || facts.away || will.dash){
      plan.go=ops.tension?{x:0,d:-30}:goal??{x:0,d:-30}
      return false
    }
    const spots=[[-1.9,-4.4],[1.9,-4.4],[4.75,-2],[4.75,1.2],[-4.75,-2],[-4.75,1.2]].map(([x,d])=>({x,d}))
    const men=g.people.filter(q=>q.calm && q.side<0 && q.hp && !q.hidden && Math.hypot(q.x-p.x,q.d-p.d)<24)
    // Where each of them is, and where he will be in a couple of seconds.
    const danger=(q,s)=>{
      const range=Math.hypot(q.x-s.x,q.d-s.d)
      return (range<13 && g.field.visible(q,s,1.5,.9)?9/Math.max(1,range):0)+(range<3?5:0)
    }
    const later=q=>({...q,x:q.x+Math.sin(q.yaw)*(q.walk||0)*5,d:q.d+Math.cos(q.yaw)*(q.walk||0)*5})
    const risk=s=>away(s)*.05+men.reduce((sum,q)=>sum+Math.max(danger(q,s),danger(later(q),s)),0)
    if(!(b.until>g.clock)){
      b.until=g.clock+.5
      b.spot=spots.sort((s,t)=>risk(s)-risk(t))[0]
    }
    plan.near=.35
    plan.go=b.spot
    plan.face=men.sort((s,t)=>away(s)-away(t))[0]
    return false
  }
  // The road side of the fence, not the end of it.
  if(event==='untie' && goal && goal.x<0){
    plan.go={x:goal.x+1.25,d:goal.d}
    plan.near=.45
    if(!ops.active && away(plan.go)>.5) return false
  }
  // Close enough to reach. Stop pushing against the counter and look at it.
  if(goal && away(goal)<1.75 && (a || g.clock%4<2.6)){
    plan.go=null
    plan.face={...goal,y:1}
  }
  if(!a || a.why) return false
  // Nobody lets go because he has stepped back with it.
  if(goal && away(goal)>2.6 && !ops.active) return false
  const no=a.id==='bill' && !will.salt || a.id==='teach' && !will.lesson || a.id==='socks' && !will.socks || a.id==='tear' && !will.notice
  if(no){
    // Look the other way until they give up on you.
    plan.go=null
    plan.face={x:p.x-(goal.x-p.x),d:p.d-(goal.d-p.d)}
    return false
  }
  if(a.id==='lift'){
    const share=g.helpTime,want=will.wrong && !facts.lifts?.3:will.wrong && facts.lifts===1?.9:.64
    plan.interact=!ops.spent && share<want
    return false
  }
  if(a.id==='tear'){
    plan.interact=!ops.spent
    plan.go=null
    plan.near=.5
    plan.back=!!ops.active
    return false
  }
  if(a.id==='slack'){
    plan.interact=!ops.spent
    plan.near=.35
    if(!ops.active) plan.go=null
    else if(will.wrong && !facts.tight) plan.go=null,plan.back=true
    return false
  }
  if(a.time) plan.interact=!ops.spent
  else press()
  return g.done
}`

export function playAshes({seed=1,index=3,save,deeds=[],invited=[],until,reload=false,limit=1500,skill=.55,watch,...choices}={}){
  Math.random=random(seed*977)
  const chapter=chapters[index]
  const field=()=>build(chapter.map??index,null,chapter.ground??true)
  const run={clock:0,deaths:0,per:{},saves:[],conjured:[],track:[]}
  const hands=(0,eval)((index===9?actRiver:act)(choices))
  const make=save=>{
    const g=run.game=new Mission(field(),index,(event,data)=>{if(event==='save') run.saves.push(JSON.stringify(data))},save,invited)
    if(run.pilot) run.conjured.push(...run.pilot.conjured)
    run.pilot=new Pilot(g,{seed:seed+run.deaths,skill})
    let second=-1
    run.pilot.watch=g=>{
      run.clock+=1/60
      run.per[g.objective?.event]=(run.per[g.objective?.event]||0)+1/60
      if(Math.floor(run.clock)!==second){
        second=Math.floor(run.clock)
        run.track.push({x:g.p.x,d:g.p.d})
      }
      watch?.(g,run)
    }
    return g
  }
  let g=make(save??{index,stage:0,v:2,deeds}),stage=g.stage
  const over=()=>g.done || until && g.objective?.event===until
  while(!over() && run.clock<limit && run.deaths<8){
    run.pilot.play({fight:false},(g,b)=>hands(g,b) || over() || reload && g.stage!==stage,20)
    if(g.p.hp<=0 || reload && !over() && g.stage!==stage){
      if(g.p.hp<=0) run.deaths++
      g=make(JSON.parse(run.saves.at(-1)))
      stage=g.stage
    }
  }
  run.conjured.push(...run.pilot.conjured)
  return run
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [,,seed=1,mode='listen',...rest]=process.argv
  const pairs=Object.fromEntries(rest.filter(a=>a.includes('=')).map(a=>a.split('=')))
  const {index=3,until,step,reload,...flags}=pairs
  const deeds=Object.keys(flags).filter(k=>flags[k]==='1' && (!(k in usual) || +index===9) && !(k in usualRiver) && k!=='dash')
  const choices=Object.fromEntries(Object.entries(flags).filter(([k])=>k in usual || k in usualRiver || k==='dash').map(([k,v])=>[k,+v]))
  const script=[],verbose=rest.includes('v')
  let line,task,hint
  const run=playAshes({seed:+seed,index:+index,until,reload:!!reload,deeds,...choices,listen:mode==='listen',
    save:step?{index:+index,v:2,step,stage:0,deeds}:undefined,watch(g,run){
      const at=run.clock.toFixed(1).padStart(6)
      const now=g.objective?.title+' ['+(g.ops?.label??'')+']'
      if(verbose && now!==task) script.push(at+' >> '+(task=now))
      if(verbose && g.ops?.hint!==hint && (hint=g.ops?.hint)) script.push(at+'  .. '+hint)
      if(!g.queue[0] || g.queue[0]===line) return
      line=g.queue[0]
      const [who,ko,text]=line.split('|')
      script.push(at+' '+who+' “'+ko+'” '+text)
    }})
  const {game:g}=run
  if(verbose) console.log(script.join('\n'))
  console.log(seed,g.done?'done':'stopped at '+g.objective?.event+' '+g.p.x.toFixed(1)+','+g.p.d.toFixed(1),run.clock.toFixed(0)+' s','deaths',run.deaths,
    Object.entries(run.per).map(([k,v])=>k+' '+v.toFixed(0)).join(' '),'deeds',[...g.deeds??[]].join(' '))
  if(run.conjured.length) console.log('  appeared or vanished in view:',run.conjured.map(c=>c.what+' '+c.who+' at '+c.range+' m '+c.at).join('; '))
}
