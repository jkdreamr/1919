// Plays market day with the shared Pilot, no renderer.
//   node tools/play/march.mjs [seed] [visit|hurry] ['{"arm":false}'] [v]
import {fileURLToPath} from 'node:url'
import {corners,signs} from '../../src/marketStreets.js'
import {hands,play,report} from './hands.mjs'

// What somebody can do differently. The other way round is the other choice.
export const choices={hurry:false,flag:true,stand:false,warn:true,ink:false,feed:['makdong','sundeok'],push:false,
  arm:true,wrist:true,call:true,clear:true,pull:true,early:0,granny:true,beat:true,first:'type',hold:true,shut:true}

const scenes=`({g,b,plan,ops,p,event,a,facts,away,who,tap,pick,goal})=>{
  const corners=${JSON.stringify(corners)},right=${JSON.stringify(signs.map(sign=>sign.at))}
  const talking=!pick.hurry && g.queue.length>1
  const visit=(target,near=1.25)=>Object.assign(plan,{go:target,face:target,near})
  const press=id=>{if(a?.id===id) tap()}
  const grip=id=>{
    if(a?.id!==id) return false
    return Object.assign(plan,{go:null,face:a.at,interact:!ops.spent})
  }
  if(event==='flag'){
    const n=facts.flag.length,at=(pick.flag?right:[1,2,0,3])[n]
    if(at===undefined || talking) return {special:n>3}
    Object.assign(plan,{go:{x:1.5,d:-25.3},near:.3,face:{...corners[at],y:.79}})
    if(a?.id==='paint'+at) plan.interact=!ops.spent
    return {special:true}
  }
  if(event==='market'){
    if(talking && !pick.stand) return {special:true}
    plan.near=pick.stand?1.1:.7
    plan.run=pick.hurry
    if(a && (!pick.stand || (b.stood=(b.stood??0)+1)%80===79)) tap()
    return {special:!(g.clock<1.4)}
  }
  if(event==='mother') return visit(goal,.25),{special:true}
  if(event==='share'){
    const next=pick.feed.find(id=>!facts.fed.includes(id))
    if(!next) return {hold:true}
    visit(who(next))
    if(!talking) press('feed'+next)
    return {special:true}
  }
  if(event==='notebook'){
    const names=facts.written.filter(id=>!facts.home.includes(id))
    if(!facts.said.stay || talking) return visit(goal),{special:true}
    if(pick.ink && !facts.ink) return visit({x:3.5,d:3.3}),press('ink'),{special:true}
    if(names.length && pick.warn && !facts.ink){
      const next=names.reduce((x,y)=>away(who(x))<away(who(y))?x:y)
      visit(who(next));press('warn'+next)
    }else visit({x:0,d:6.4})
    return {special:true}
  }
  if(event==='chant') visit(who('friend'),1)
  if(event==='street'){
    const elder=who('elder'),boy=who('boy')
    if(pick.arm && !facts.elder && !talking) return visit(elder),press('arm'),{special:true}
    if(pick.wrist && !facts.boy && p.d>15.5 && facts.said.stone) return visit(boy),press('wrist'),{special:true}
    const waits=pick.wrist && !facts.boy || pick.call && !facts.young
    const next=pick.wrist && !facts.boy?{x:2.4,d:18.8}:pick.call && !facts.young?{x:-1.6,d:25.7}:{x:0,d:33}
    Object.assign(plan,{go:next,face:next,near:.6})
    if(!pick.call && facts.calls>1) return {special:true}
    if(a?.id==='call' && (pick.over?ops.echo>.8:ops.echo>2.7) && !talking && (!waits || away(next)<9)) tap(.8)
    return {special:true}
  }
  if(event==='standoff'){
    if(!pick.clear) return Object.assign(plan,{go:{x:0,d:29},face:{x:0,d:40}}),{special:true}
    const front=[['elder'],['reader'],['young'],['boy']].map(([id])=>id).filter(id=>!facts.cleared.includes(id))
    const next=front.reduce((x,y)=>!x||away(who(y))<away(who(x))?y:x,null)
    if(!next) return {special:true}
    visit(who(next))
    if(facts.said['why'+next] && !(talking && g.queue.length>2)) grip('front'+next) && !a.time && (plan.interact=false,tap())
    return {special:true}
  }
  if(event==='cart'){
    if(!pick.pull) return visit({x:0,d:38}),{special:true}
    if(a?.id==='take' && !talking) tap()
    if(a?.id==='pull' && (g.queue[0]?.includes('|셋!|') || (facts.early??0)<pick.early && g.queue[0]?.includes('|둘.|'))) tap(.3)
    return {special:true}
  }
  if(event==='escort'){
    if(pick.granny && !facts.okbun>1 && !g.deeds.has('grannySafe')) return visit(who('granny')),press('granny'),{special:true}
    if(pick.granny && facts.okbun<2 && !facts.kid && !g.deeds.has('kidsHome') && away(who('makdong'))<9) return visit(who('makdong')),grip('kid'),{special:true}
    plan.run=true
    if(facts.okbun<2) visit(who('daughter')),grip('hold')
    return {special:true}
  }
  if(event==='column') return plan.run=true,plan.near=.5,{special:true}
  if(event==='wash'){
    if(facts.wash===1 && !talking) press('sit')
    const phase=facts.time.beat%1.3/1.3
    if(a?.id==='strike' && pick.beat && phase>.4 && phase<.6) tap(.6)
    if(facts.wash===2||facts.wash===3) plan.face={x:-9.1,d:72.6,y:1}
    return {special:facts.wash!==1 || !!a}
  }
  if(event==='typecase' && facts.shop){
    const type={x:-25.4,d:78.4},ledger={x:-25.4,d:75.7},done=facts.type>3
    const next=pick.first==='ledger'?facts.ledger?type:ledger:done?ledger:type
    visit(next,1.05)
    if(a && (a.at.d>77)===(next.d>77)) grip(a.id)
    return {special:true}
  }
  if(event==='arrest'){
    if(facts.end===1){
      plan.run=true
      if(!pick.hold) return Object.assign(plan,{go:null,face:who('guard4')}),{special:true}
      visit(who('guard4'),1.2);grip('grip')
    }else if(facts.end===2){
      const {company}=g
      Object.assign(plan,{go:null,face:who('friend'),interact:company?.offer?.kind==='grasp'||company?.grip?.kind==='grasp'})
    }
    return {special:true}
  }
  if(event==='rope'){
    visit(who('friend'),1.5)
    plan.run=false
    if(facts.knot===1) Object.assign(plan,{go:null,face:who('father')})
    if(a?.id==='wrists') grip('wrists')
    if(a?.id==='shut' && pick.shut) plan.interact=true
    return {special:true}
  }
}`

export const act=(pick={})=>hands({...choices,...pick},scenes)

export function playMarch({seed,difficulty,skill,reload,limit,watch,save,deeds,invited,until,mode,...pick}={}){
  return play(1,act({...pick,hurry:mode==='hurry'}),{seed,difficulty,skill,reload,limit,watch,save,deeds,invited,until})
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [,,seed='1',mode='visit',pick='{}',verbose]=process.argv
  let line,time=0
  report(playMarch({seed:+seed,mode,...JSON.parse(pick),watch(g,run){
    if(!verbose || g.queue[0]===line) return
    line=g.queue[0]
    if(line) console.log(run.clock.toFixed(0).padStart(4),g.objective.event.padEnd(9),line)
  }}))
}
