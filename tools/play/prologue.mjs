// Plays the day before market day with the shared Pilot, no renderer.
//   node tools/play/prologue.mjs [seed] [visit|hurry] ['{"rice":"own"}'] [v]
import {fileURLToPath} from 'node:url'
import {bench,drawers} from '../../src/places.js'
import {bed,stakes,toolbox} from '../../src/village.js'
import {hands,play,report} from './hands.mjs'

// What somebody can do differently. The other way round is the other choice.
export const choices={hurry:false,pull:true,greed:6,careful:true,tip:true,stare:true,slide:true,slow:false,pouch:true,duck:true,hush:true,tuck:true,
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
      const left=${JSON.stringify(stakes)}.map((at,i)=>({...at,i})).filter(at=>!facts.pulled.includes(at.i))
      plan.crouch=pick.careful || facts.glance>0
      plan.run=false
      // Somebody without patience goes on pulling while he looks.
      if(facts.have>=pick.greed) Object.assign(plan,{go:null})
      else if(pick.careful && (facts.glance || (facts.wary??0)>.5)) Object.assign(plan,{go:null})
      else visit(left.at(-1),1.4),grip('pull'+left.at(-1).i)
      return {special:true}
    }
    plan.run=!pick.slow
    if(p.x>38.2 && p.d>37) visit({x:p.x>39.3?39:36.5,d:p.d-.3},.2),plan.jump=p.x<39.6
    else visit(goal,facts.hide===1?1.4:.4)
    if(facts.hide===1 && away(who('sister'))<4) plan.crouch=pick.low
    if(pick.slide && p.x<18.8 && p.x>15.2) plan.crouch=true
    if(pick.tip && a?.id==='tip') tap(.2)
    if(facts.hide===2 && p.x<-3.3 && p.x>-13 && p.d<27) visit({x:p.x<-4.4?-4.2:-2.2,d:p.x<-4.4?20:p.d},.2),plan.jump=p.x>-4.9
    return {special:true}
  }
  if(event==='fence'){
    if(!pick.pull) return Object.assign(plan,{go:null}),{special:true}
    // Look the man in the eye, or don't.
    if(!a && facts.knot>2) return Object.assign(plan,{go:null,face:pick.stare?who('surveyor'):{x:-3.3,d:17.3,y:.7}}),{special:true}
    if(a){visit(a.at,1.3);a.pull?grip(a.id):a.time && away(a.at)<1.5 && grip(a.id)}
    return {special:true}
  }
  if(event==='letter' && facts.letter===2){
    // Behind the cloth, or out in the street with the paper in his hand.
    if(!pick.duck) return Object.assign(plan,{go:null,face:who('post')}),{special:true}
    const spot={x:-6,d:40.6},there=away(spot)<1
    Object.assign(plan,{go:there?null:p.d<38 && p.x>-4?{x:-1.5,d:38.7}:spot,near:.6,face:there?who('post'):spot,run:true,crouch:there})
    return {special:true}
  }
  if(event==='letter' && facts.letter===3){
    if(pick.pouch && !facts.given){
      visit(who('sister'),1.3)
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
  if(event==='press' && facts.print===1){
    visit(${JSON.stringify(bench)},1.5)
    const quiet=pick.hush && /Keep still/.test(ops.hint)
    if(!quiet && a?.id?.startsWith('run') && (pick.beat || facts.blots>4)) tap(.2)
    return {special:true}
  }
  if(event==='press' && facts.print===2){
    if(!pick.extra) return Object.assign(plan,{go:null}),{special:true}
    Object.assign(plan,{go:{x:-22.8,d:78.4},near:.4,face:${JSON.stringify(bench)}})
    if(ops.active || p.x>-23.4) grip('extra')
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
    plan.crouch=pick.low
    plan.run=!pick.low
    if(g.pursuit>0){
      Object.assign(plan,{run:true,crouch:false})
      if(a?.id==='drop' && pick.low && facts.bundles>1) tap(.2)
      return {hold:true}
    }
    if(!pick.low) return {hold:true}
    if(a?.id?.startsWith('pebble')) a=null
    if(a?.id?.startsWith('dog')) return grip(a.id),{special:true}
    // Let a lantern go by. Out of its light first, and then wait.
    const men=g.people.filter(m=>m.calm && m.lantern && m.hp>0 && !m.hidden && away(m)<17)
    const lit=q=>men.reduce((sum,m)=>{
      const x=q.x-m.x,d=q.d-m.d,r=Math.hypot(x,d)
      return sum+(r>13?0:r<4?3:Math.cos(Math.atan2(x,d)-m.yaw)>.2 && g.field.visible(m,{x:q.x,d:q.d},1.5,.9)?2*(1-r/14):r<7?.3:0)
    },0)
    const here=lit(p)
    if(here>.25 || b.waiting>g.clock){
      if(here>.25) b.waiting=g.clock+1.2
      let best=null,cost=here+.15
      for(let i=0;i<16;i++) for(const r of [1.5,3,5]){
        const q={x:p.x+r*Math.sin(i*Math.PI/8),d:p.d+r*Math.cos(i*Math.PI/8)}
        if(!g.field.open(q.x,q.d,.4) || !g.field.visible(p,q,.3,.3,.3)) continue
        const value=lit(q)+r*.02
        if(value<cost) cost=value,best=q
      }
      Object.assign(plan,{go:here>.25?best:null,near:.4,face:men[0]??goal})
    }
    return {hold:true}
  }
  if(event==='mend' && !facts.mend){
    visit(${JSON.stringify(toolbox)},1.5)
    grip('box')
    return {special:true}
  }
  if(event==='supper' && facts.sat && !facts.ate){
    Object.assign(plan,{go:null,face:who(pick.rice==='own'?'father':pick.rice)})
    if(g.queue.length<2 && a?.id==='rice'+pick.rice[0].toUpperCase()+pick.rice.slice(1)) tap()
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
