// Plays the day before market day with the shared Pilot, no renderer.
//   node tools/play/prologue.mjs [seed] [visit|hurry] ['{"letter":"soft"}'] [v]
import {fileURLToPath} from 'node:url'
import {bench,drawers,signs} from '../../src/places.js'
import {hands,play,report} from './hands.mjs'

// What somebody can do differently. The other way round is the other choice.
export const choices={hurry:false,cover:true,kite:true,notice:'read',letter:'true',pouch:false,tuck:true,
  push:false,extra:true,hide:true,low:true,leave:true}

const scenes=`({g,b,plan,ops,p,event,a,facts,away,who,tap,pick,goal})=>{
  const talking=!pick.hurry && g.queue.length>1
  const visit=(target,near=1.25)=>Object.assign(plan,{go:target,face:target,near})
  const grip=id=>{
    if(a?.id!==id) return false
    // Far enough forward to have somewhere to step back to.
    if(a.pull && !ops.active && away(a.at)>2) return visit(a.at,1.7)
    return Object.assign(plan,{go:null,face:a.at,interact:!ops.spent,back:!!a.pull && !ops.spent})
  }
  // A chore at a time, the nearest first.
  if(ops?.todo?.length && event!=='hush'){
    const chore=ops.todo.reduce((x,y)=>away(x)<away(y)?x:y)
    if(!(a?.time && away(a.at)<1.5)) visit({...chore,y:.4},.9)
  }
  if(event==='tread'){
    plan.near=.4
    plan.run=!pick.cover
    if(!pick.cover) visit({x:16.5,d:17.6},.6)
    return {special:p.d>14}
  }
  if(event==='class' && (facts.class===1||facts.class===2) && g.queue.length<2){
    const sign=${JSON.stringify(signs)}[facts.class]
    Object.assign(plan,{go:{x:sign.x,d:sign.d+1},face:sign,near:.3})
    if(a?.id==='sign'+sign.letter) tap(.7)
    return {special:true}
  }
  if(event==='jegi'){
    if(!pick.kite) return Object.assign(plan,{go:{x:8,d:28},face:{x:8,d:28}}),{special:true}
    if(ops.toss) return Object.assign(plan,{go:null}),a?.id?.startsWith('kick') && tap(.3),{special:true}
  }
  if(event==='notice' && facts.read && pick.notice==='tear'){
    visit({x:3.15,d:31.3},1.6)
    grip('tear')
    return {special:!!a}
  }
  if(event==='letter' && a?.id==='page2'){
    if(talking) return {special:true}
    if(pick.letter==='true') return grip('page2'),{special:true}
  }
  if(event==='letter' && pick.letter==='soft' && facts.letter===2 && !talking) return visit(who('shop')),a?.id==='give' && tap(),{special:true}
  if(event==='checkpoint' && facts.check===1){
    if(pick.pouch && !facts.given){
      visit(who('sister'),1.1)
      if(a?.id==='pouch' && !facts.eyes) plan.interact=!ops.spent && Object.assign(plan,{go:null}) && true
    }else Object.assign(plan,{go:null,face:who('post')})
    return {special:true}
  }
  if(event==='salt' && facts.salt===1){
    visit(who('friend'),1.1)
    if(a?.id==='tuck' && pick.tuck) grip('tuck')
    return {special:true}
  }
  if(event==='press' && facts.met && !facts.print){
    const drawer=${JSON.stringify(drawers.find(at=>at.letter==='선'))}
    Object.assign(plan,{go:{x:drawer.x+1.1,d:drawer.d},near:.3,face:drawer})
    if(a?.id==='type선' && !talking) tap()
    return {special:true}
  }
  if(event==='press' && facts.print>9 && !pick.extra){
    if(a?.id==='hang') grip('hang')
    else plan.near=.7
    return {special:true}
  }
  if(event==='press' && facts.print>9 && pick.extra && !g.deeds.has('eunjiSheet')){
    Object.assign(plan,{go:{x:-22.8,d:78.4},near:.4,face:${JSON.stringify(bench)}})
    if(!talking && (ops.active || p.x>-23.4)) grip('extra')
    return {special:true}
  }
  // He stays where he is, with the lamp burning.
  if(event==='hush' && !pick.hide && !facts.gone) return Object.assign(plan,{go:null}),{special:true}
  if(event==='home'){
    plan.crouch=pick.low && (g.suspicion>.05 || g.people.some(a=>a.calm && away(a)<17))
    plan.run=!pick.low
    return {hold:true}
  }
  if(event==='mend' && a?.id?.startsWith('hit')) return tap(.3),{special:true}
  if(event==='threshold' && facts.door===1 && pick.leave && g.deeds.has('eunjiSheet') && !g.deeds.has('sheetLeft')){
    visit({x:1.62,d:-1.3},1.1)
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
