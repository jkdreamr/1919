// Plays market day with the shared Pilot, no renderer.
//   node tools/play/march.mjs [seed] [visit|hurry] ['{"arm":false}'] [v]
import {fileURLToPath} from 'node:url'
import {jars} from '../../src/backLanes.js'
import {corners,signs} from '../../src/marketStreets.js'
import {hands,play,report} from './hands.mjs'

// What somebody can do differently. The other way round is the other choice.
export const choices={hurry:false,flag:true,stand:false,warn:true,ink:false,feed:['makdong','sundeok'],push:false,shield:true,bills:6,
  topple:true,up:true,door:true,arm:true,wrist:true,call:true,clear:true,pull:true,early:false,granny:true,beat:true,first:'type',hold:true,shut:true}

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
    const names=facts.written.filter(id=>!facts.home.includes(id)),{mother}=facts
    plan.run=pick.hurry && (!talking || p.d>-14)
    // Between the two of them, a little ahead of her.
    if(mother>0 && mother<3 && pick.shield){
      const her=who('minmother'),him=who('friend')
      visit({x:her.x*.45+him.x*.55,d:her.d*.45+him.d*.55},.25)
      plan.face=her
      return {special:true}
    }
    const kid=pick.feed.find(id=>!facts.fed.includes(id) && who(id).asking)
    if(kid && facts.said.hungry && away(who(kid))<2.6) return visit(who(kid)),press('feed'+kid),{special:true}
    if(facts.said.stay && pick.ink && !facts.ink && names.length) return visit({x:3.5,d:3.3}),press('ink'),{special:true}
    if(facts.said.stay && names.length && pick.warn && !facts.ink){
      const next=names.reduce((x,y)=>away(who(x))<away(who(y))?x:y)
      return visit(who(next)),press('warn'+next),{special:true}
    }
    if(talking && !pick.stand && p.d<-20) return {special:true}
    const next=facts.given.length<pick.bills && g.people.filter(q=>q.key && ${JSON.stringify(['granny','potter','weaver','shop','oldman','student','cloth','rice'])}.includes(q.key) && !facts.given.includes(q.key) && q.d>p.d-1.5 && q.d<0).sort((x,y)=>away(x)-away(y))[0]
    if(next){
      visit({x:next.x*.6,d:next.d+.3},pick.stand?1.1:.5)
      if(away(next)<1.7) plan.face=next,plan.go=pick.stand?null:{x:next.x*.3,d:next.d+1.4}
    }else visit({x:0,d:6.4},.8)
    if(a?.id.startsWith('hand') && (!pick.stand || (b.stood=(b.stood??0)+1)%80===79)) tap()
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
  // --- Running. A beginner stops to look behind him, and finds things late.
  const lapse=4+14*b.skill,gaping=g.clock%lapse<Math.max(0,1.9*(1-b.skill)-.62)
  const {hunt,cavalry}=ops,hot=hunt?.chased
  const follow=(id,list,near=.85)=>{
    if(b.trail?.id!==id || Math.hypot(p.x-b.trail.x,p.d-b.trail.d)>3) b.trail={id,i:list.reduce((best,[x,d],i)=>Math.hypot(p.x-x,p.d-d)<Math.hypot(p.x-list[best][0],p.d-list[best][1])-.4?i:best,0)}
    Object.assign(b.trail,{x:p.x,d:p.d})
    let at=list[b.trail.i]
    if(Math.hypot(p.x-at[0],p.d-at[1])<near && b.trail.i<list.length-1) at=list[++b.trail.i]
    const to={x:at[0],d:at[1]}
    Object.assign(plan,{go:to,face:to,near:.3,run:true})
    if(at[2]==='hop') Object.assign(plan,{go:null,ahead:true,jump:true})
    if(gaping && hot && !g.vault) Object.assign(plan,{go:null,ahead:false,jump:false,face:hunt.men[0].a})
    return {special:true}
  }
  if(event==='trample'){
    plan.run=true
    if(facts.out===1) return visit({x:12,d:17}),{special:true}
    if(ops.holding==='pull') return Object.assign(plan,{go:{x:7.4,d:16.7},near:.4,run:false,interact:true}),{special:true}
    const time=facts.time.crush
    // The nearest of those who are still in the way, while there is time.
    const lost=pick.granny && time<8+4*b.skill && ['granny','makdong','oldman'].filter(id=>!facts.sheltered.includes(id) && !who(id).down && away(who(id))<11).sort((x,y)=>away(who(x))-away(who(y)))[0]
    if(pick.pull && !facts.sheltered.includes(facts.victim) && time<6 && away(who(facts.victim))<5) return visit(who(facts.victim)),grip('lift'),{special:true}
    if(lost) return visit(who(lost)),press('out'+lost),{special:true}
    visit(who('printer'))
    if(a?.id==='pull') plan.interact=true
    return {special:true}
  }
  if(event==='lanes'){
    if(a?.id==='up' && pick.up) return grip('up'),{special:true}
    if(pick.topple && a?.id.startsWith('stand') && hot) tap(.3)
    return follow('lanes',[[8,16.6],[10.6,16.8],[13.2,17.7],[16.4,18],[20.6,18],[21.9,16.1],[21.9,13,'hop'],[21.9,8.6],[22,3.6],[22.7,2.6],[22.8,-.4,'hop'],[21.6,-1.4],[21.4,-5,'hop'],[22.6,-8.6],[22.2,-15],[23.4,-19],[23.4,-22.4,'hop'],[22.8,-27],[24.6,-30],[28,-30.4],[31.4,-30]])
  }
  if(event==='horses'){
    if(pick.up && !facts.ox.done && away(who(facts.ox.prey))<7) return visit(who(facts.ox.prey)),plan.run=true,press('prey'),{special:true}
    // The door is shut: keep away from the wall, where a horse can’t get at him.
    if(facts.ox.knock<3 && p.d>-7.6) Object.assign(plan,{go:{x:34.6,d:-6.4},near:.5,run:true,face:cavalry.about[0]??{x:36,d:-3}})
    const out=facts.ox.knock<3 && p.d>-7.6?{special:true}:follow('horses',[[28,-30],[31.6,-28.6],[33.6,-26.3],[Math.max(34,Math.min(38,p.x)),-23.4,'hop'],[36,-20],[36,-17.2,'hop'],[35,-14.6],[34.9,-8],[36,-5],[36,-1.4],[35.6,1]])
    const r=cavalry?.about.find(r=>r.phase==='charge' && away(r)<9)
    if(r && !gaping && !g.vault && b.skill>.25 && !(facts.ox.knock>=3 && p.d>-8)){
      const side=(p.x-r.x)*Math.cos(r.yaw)-(p.d-r.d)*Math.sin(r.yaw)>0?1:-1
      const to={x:p.x+side*2.5*Math.cos(r.yaw),d:p.d-side*2.5*Math.sin(r.yaw)}
      Object.assign(plan,{go:to,face:to,ahead:false,jump:false,near:.2})
    }
    return out
  }
  if(event==='yard'){
    if(!facts.yard.around){
      return follow('house',[[36,-1.6],[35.4,1],[35,2.8],[35,5.2]])
    }
    if(hot) return follow('out',[[35,5.2],[36.6,9.5],[42.2,13.4],[42.2,18],[42.2,21.6]])
    plan.crouch=b.skill>.25
    const men=hunt.men,seen=(m,at)=>Math.hypot(at.x-m.a.x,at.d-m.a.d)<13 && ops.field.visible(m.a,at,1.5,.95)
    const out=follow('sneak',[[35,5.2],[36.8,9.6],[40.9,9.7],[42.9,12.6],[43.3,17],[42.4,19.4],[42.2,21.8]],.6)
    // Whoever looks round gets behind the nearest jar, and stays there while they look his way.
    if(b.skill>.25 && men.some(m=>m.sure>.5-.4*b.skill || seen(m,plan.go??p) && away(m.a)<9) && (b.froze=(b.froze??0)+1)<1500){
      const spot=${JSON.stringify(jars)}.flatMap(([x,d])=>men.map(({a})=>{const r=Math.hypot(x-a.x,d-a.d)||1;return {x:x+(x-a.x)/r*.95,d:d+(d-a.d)/r*.95}}))
        .filter(at=>ops.field.open(at.x,at.d,.34) && !men.some(m=>seen(m,at))).sort((x,y)=>away(x)-away(y))[0]
      if(spot) Object.assign(plan,{go:spot,near:.2,face:men[0].a,ahead:false})
    }
    plan.run=b.skill<=.25
    return out
  }
  if(event==='longwall'){
    if(pick.door && a?.id==='gate') tap(.3)
    const {gone}=facts.wall,off=hot || gone===3 || gone===2 && cavalry.list[0].d<p.d-3.5
    if(off) return follow('north',[[42.4,22],[41.4,24.6],[40.4,26.5],[40.4,36],[39.6,41]])
    if(p.x<41.2 && p.x>40.7 && p.d>27.4 && p.d<30) return Object.assign(plan,{go:null,face:{x:40.6,d:40},crouch:b.skill>.25}),{special:true}
    const out=follow('hide',[[42.4,22],[41.5,24.6],[40.6,26],[40.85,28]],.3)
    if(p.x<41.3) plan.crouch=b.skill>.25,plan.run=false
    return out
  }
  if(event==='blue'){
    if(!facts.blue.held){
      if(away(who('daughter'))>5) return follow('north1',[[39.6,41],[36,40.2],[33.4,41],[32.4,43.8],[31.6,49.6]])
      return visit(who('daughter'),.9),press('hold'),plan.run=true,{special:true}
    }
    if(pick.topple && a?.id.startsWith('stand') && hot) tap(.3)
    if(facts.blue.cut && b.skill>.05) return follow('round',[[39.6,41],[36,40.6],[33.4,41.4],[31,43],[25,43.2],[22.8,45],[22.4,52],[22.6,59.4],[24.8,61],[31,61],[32,63.6],[32,71]])
    return follow('north2',[[39.6,41],[36,40.2],[33.4,41],[32.4,43.8],[31.6,49.6],[31.8,54.8],[31.8,58,'hop'],[32,61],[32,64.4],[32,71]])
  }
  if(event==='crossing'){
    if(p.x>5 && p.x<8 && b.skill>.25 && cavalry.about.some(r=>Math.abs(r.d-72.8)<15 && Math.sign(72.8-r.d)===Math.sign(Math.cos(r.yaw))) && hunt.nearest>4) return Object.assign(plan,{go:null,face:{x:0,d:80}}),{special:true}
    return follow('cross',[[32,66],[31.4,71.6],[26,73.4],[16,73],[6.4,72.8],[-4,72.8],[-9,73.2]])
  }
  if(event==='wash'){
    if(facts.wash===1 && !talking) press('sit')
    const phase=facts.time.beat%1.3/1.3
    if(a?.id==='strike' && pick.beat && phase>.4 && phase<.6) tap(.6)
    if(facts.wash===2||facts.wash===3) plan.face={x:-9.1,d:71.7,y:.45}
    return {special:facts.wash!==1 || !!a}
  }
  if(event==='typecase' && facts.shop){
    const type={x:-25.4,d:78.4},ledger={x:-25.4,d:75.7},done=facts.type>3
    if(facts.ledger && done || pick.early && facts.boots>14) return visit(who('daughter')),press('leave'),{special:true}
    const next=pick.first==='ledger'?facts.ledger?type:ledger:done?ledger:type
    visit(next,1.05)
    if(a && a.id!=='leave' && (a.at.d>77)===(next.d>77)) grip(a.id)
    return {special:true}
  }
  if(event==='arrest'){
    const {struggle}=ops
    plan.run=true
    if(facts.end!==1) return Object.assign(plan,{go:null}),{special:true}
    if(!struggle) return visit(who('daughter'),2.2),plan.run=away(who('daughter'))>3,{special:true}
    if(!pick.hold) return Object.assign(plan,{go:{x:-40,d:104}}),{special:true}
    visit(who('guard4'),1.1)
    // He sees the butt go up, and then his hands have to hear about it.
    const danger=struggle.phase==='wind' && g.clock-struggle.at>.75-.45*b.skill
    if(grip('wrest')) plan.back=plan.interact=!danger && !ops.spent
    return {special:true}
  }
  if(event==='rope'){
    visit(who('friend'),1.5)
    plan.run=false
    if(facts.knot===1) Object.assign(plan,{go:null,face:who('father')})
    const her=who('minmother'),him=who('friend')
    if(facts.salt===1 && pick.shield && Math.hypot(her.x-him.x,her.d-him.d)<8) Object.assign(plan,{go:{x:him.x*.5+her.x*.5,d:him.d*.5+her.d*.5},near:.2,face:her,run:true})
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
