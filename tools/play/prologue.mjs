// Plays the day before market day with the shared Pilot, no renderer.
//   node tools/play/prologue.mjs [seed] [visit|hurry] ['{"rice":"own"}'] [v]
import {fileURLToPath} from 'node:url'
import {bench,drawers} from '../../src/places.js'
import {bed,stakes,toolbox} from '../../src/village.js'
import {hands,play,report} from './hands.mjs'

// What somebody can do differently. The other way round is the other choice.
export const choices={hurry:false,pull:true,grab:true,stare:true,slide:true,slow:false,pouch:true,tuck:true,
  beat:true,extra:true,rice:'mother',hide:true,low:true,leave:true}

const scenes=`({g,b,plan,ops,p,event,a,facts,away,who,tap,pick,goal})=>{
  const talking=!pick.hurry && g.queue.length>1
  const visit=(target,near=1.25)=>Object.assign(plan,{go:target,face:target,near})
  const grip=id=>{
    if(a?.id!==id) return false
    // Far enough forward to have somewhere to step back to.
    if(a.pull && !ops.active && away(a.at)>2) return visit(a.at,1.7)
    return Object.assign(plan,{go:null,face:a.at,interact:!ops.spent,back:!!a.pull && !ops.spent})
  }
  if(event==='stakes'){
    if(!facts.flight){
      if(pick.pull) visit(${JSON.stringify(stakes[5])},1.4),grip('pull')
      else Object.assign(plan,{go:null})
      return {special:true}
    }
    plan.run=!pick.slow
    if(goal) visit(goal,.4)
    if(!pick.grab) visit(p.x>22?{x:20.6,d:28.1}:p.x>14.8?{x:13.6,d:28.1}:p.x>3.5?{x:3.4,d:20.8}:who('father'),.6)
    else if(a?.id?.startsWith('grab')) tap(.2)
    if(pick.slide && p.x<19.2 && p.x>15.2) plan.crouch=true
    if(p.x<=14.8 && p.x>3.5) visit({x:p.x>4.6?4.4:2.4,d:20.8},.2),plan.jump=p.x<4.7
    return {special:true}
  }
  if(event==='fence'){
    if(!pick.pull) return Object.assign(plan,{go:null}),{special:true}
    // Look the man in the eye, or don't.
    if(!a && facts.knot>2) return Object.assign(plan,{go:null,face:pick.stare?who('surveyor'):{x:-3.3,d:17.3,y:.7}}),{special:true}
    if(a){visit(a.at,1.3);a.pull?grip(a.id):a.time && away(a.at)<1.5 && grip(a.id)}
    return {special:true}
  }
  if(event==='letter' && (facts.letter===2 || facts.letter===3)){
    if(facts.letter===2 && pick.pouch && !facts.given){
      visit(who('sister'),1.1)
      if(a?.id==='pouch' && !facts.eyes) plan.interact=!ops.spent && !!Object.assign(plan,{go:null})
    }else Object.assign(plan,{go:null,face:who('post')})
    return {special:true}
  }
  if(event==='press' && !facts.print){
    const drawer=${JSON.stringify(drawers.find(at=>at.letter==='선'))}
    Object.assign(plan,{go:{x:drawer.x+1.1,d:drawer.d},near:.3,face:drawer})
    if(a?.id==='type선' && !talking) tap()
    return {special:true}
  }
  if(event==='press' && facts.print===3){
    visit(${JSON.stringify(bench)},1.5)
    if(a?.id?.startsWith('run') && (pick.beat || facts.blots>4)) tap(.2)
    return {special:true}
  }
  if(event==='press' && facts.print>3){
    if(pick.extra && !g.deeds.has('eunjiSheet')){
      Object.assign(plan,{go:{x:-22.8,d:78.4},near:.4,face:${JSON.stringify(bench)}})
      if(!talking && (ops.active || p.x>-23.4)) grip('extra')
      return {special:true}
    }
    if(a?.id==='hang') grip('hang')
    else plan.near=.7
    return {special:true}
  }
  // He stays where he is, with the lamp burning.
  if(event==='hush' && !pick.hide && !facts.gone) return Object.assign(plan,{go:null}),{special:true}
  if(event==='home' && facts.minjaeHome===1){
    visit(who('friend'),1.1)
    if(a?.id==='tuck' && pick.tuck) grip('tuck')
    return {special:true}
  }
  if(event==='home'){
    plan.crouch=pick.low && (g.suspicion>.05 || g.people.some(a=>a.calm && away(a)<17))
    plan.run=!pick.low
    return {hold:true}
  }
  if(event==='mend' && !facts.mend){
    visit(${JSON.stringify(toolbox)},1.5)
    if(!talking) grip('box')
    return {special:true}
  }
  if(event==='supper' && facts.sat && !facts.ate){
    Object.assign(plan,{go:null,face:who(pick.rice==='own'?'father':pick.rice)})
    if(!talking && a?.id==='rice'+pick.rice[0].toUpperCase()+pick.rice.slice(1)) tap()
    return {special:true}
  }
  if(event==='threshold' && facts.door===1 && pick.leave && g.deeds.has('eunjiSheet') && !g.deeds.has('sheetLeft')){
    visit(${JSON.stringify(bed)},1.2)
    grip('leave')
    return {special:true}
  }
}`

export const act=(pick={})=>hands({...choices,...pick},scenes)

export function playPrologue({seed,difficulty,skill,reload,limit,watch,save,deeds,invited,until,mode,...pick}={}){
  return play(0,act({...pick,hurry:mode==='hurry'}),{seed,difficulty,skill,reload,limit,watch,save,deeds,invited,until})
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [,,seed='1',mode='visit',pick='{}',verbose]=process.argv
  let line
  report(playPrologue({seed:+seed,mode,...JSON.parse(pick),watch(g,run){
    if(!verbose || g.queue[0]===line) return
    line=g.queue[0]
    if(line) console.log(run.clock.toFixed(0).padStart(4),g.objective.event.padEnd(9),line)
  }}))
}
