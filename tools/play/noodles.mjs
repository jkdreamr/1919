// Runs the noodle stall for a day with the shared Pilot, no renderer.
//   node tools/play/noodles.mjs [seed] ['{"pitch":"well","kids":0,…}'] [v]
import {fileURLToPath} from 'node:url'
import {Mission} from '../../src/mission.js'
import {build} from '../../src/world.js'
import {random} from '../../src/field.js'
import {form,marks} from '../../src/noodleForm.js'
import {pitches} from '../../src/marketTown.js'
import {stations} from '../../src/noodleKitchen.js'
import {quilts,stacks,walls,ways} from '../../src/noodleRun.js'
import {Pilot} from './headless.mjs'

// pitch: where the cart goes. kids: feed them. onion: leave it in Tae-sik's bowl.
// deaf: ignore the coin. form: leave, stroke or ten. clumsy: get things wrong
// first. listen: let people finish. quick: heave the cart before the joke.
export const usualDay={pitch:'gate',kids:1,onion:1,deaf:1,form:'stroke',clumsy:0,listen:1,quick:0,bump:0,slow:0,dodge:0,sneeze:0,limp:0}
// What a hand does, given what is on the counter, in the pot and in the prompt.
export const actNoodles=choices=>`(g,b)=>{
  const will=${JSON.stringify({...usualDay,...choices})},stations=${JSON.stringify(stations)},pitches=${JSON.stringify(pitches)}
  const form=${JSON.stringify(form)},marks=${JSON.stringify(marks)}
  const course=${JSON.stringify({quilts,stacks,walls,ways})}
  const {plan}=b,{ops,p}=g,a=g.action,event=g.objective?.event,{facts}=ops,k=facts.k
  const away=q=>Math.hypot(p.x-q.x,p.d-q.d)
  Object.assign(plan,{interact:false,fight:false,near:.8,crouch:false,run:false,back:false,face:null,go:ops.seat?null:ops.goal})
  const press=()=>{if(g.clock-(b.pressed??-1)>.3){b.pressed=g.clock;plan.tap='KeyE'}}
  if(ops.cutting || g.curtain || g.done) return g.done
  const talking=g.queue.length>0
  if(!will.listen && talking && Math.floor(g.clock*3)%2) plan.tap='KeyF'
  if(ops.goal) plan.face={...ops.goal,y:ops.goal.y??1}
  else if(ops.regard) plan.face={y:1,...ops.regard}
  if(g.lesson){
    plan.go=null
    plan.interact=true
    return false
  }
  const c=pitches[facts.pitch],at=n=>({x:c.x+stations[n][0],d:c.d+stations[n][1],y:stations[n][2]})
  // Look at a station, and do what the prompt says once it says the right thing.
  const use=(name,id,hold,stop)=>{
    plan.face=typeof name==='string'?at(name):name
    if(a?.id!==id || a.why) return
    if(!hold) return press()
    plan.interact=!ops.spent && !(stop && ops.held>=stop)
    plan.back=hold==='pull' && ops.active
  }
  const cook=(want={},guest,only)=>{
    const {pot,bowl,lifted}=k,raw=will.clumsy && (facts.bowls??0)===0 && event==='first'
    if(bowl && !only){
      if(!bowl.broth) return use('broth','ladle','hold',will.clumsy&&event==='rush'?9:.8)
      if(bowl.onion<(want.onion??1)) return use('onion','onion')
      if(bowl.chili<(want.chili??0)) return use('chili','chili')
      if(guest){
        const who=ops.who(guest)
        return use({x:who.x,d:who.d,y:guest==='jeom'?1:1.3},'give'+guest)
      }
      return
    }
    if(lifted && !only) return use('bowl','fill')
    if(pot){
      if(pot.rises>=(raw?1:3)) return use('pot','lift')
      if(will.clumsy && event==='rush' && !(k.spills>0)) return
      if(pot.foam>.4 || !talking) plan.face=at('water')
      if(pot.foam>.62 && a?.id==='cold') press()
      return
    }
    if(k.cut) return use('pot','drop')
    return k.roll?use('board','cut'):use('board','stretch','pull')
  }
  // Small work, for as long as somebody is talking: cut the next one, wash the last one.
  const potter=(...ids)=>{
    if(!a || a.why || !ids.includes(a.id)) return
    if(!a.time) return press()
    plan.interact=!ops.spent
    plan.back=a.id==='stretch' && ops.active
  }
  const tidy=()=>{
    const small=['scrub','stretch','cut','wipe'],it=ops.kitchen.list?.find(it=>small.includes(it.id))
    if(it) plan.face=it.at
    potter(...small)
  }
  if(event==='cart'){
    if(facts.pushing){
      plan.near=.3
      const y=ops.barrow.yaw,to=facts.through?pitches[will.pitch]:{x:0,d:-10}
      // He steers with his eyes: look at where the cart is to go.
      plan.go=facts.stuck?null:{x:to.x,d:to.d+(facts.through?1:0)}
      plan.face=plan.go
      if(facts.stuck){
        plan.face={...ops.barrow,y:1}
        if((will.quick || (facts.cue?.gate??0)>=5 && !talking) && a?.id==='heave') plan.interact=!ops.spent
        return false
      }
      if(a?.id==='set' && (Math.abs(p.d-pitches[will.pitch].d)<1.7 || p.d>pitches[will.pitch].d)) press()
      return false
    }
    if(!facts.hid){plan.go={x:.35,d:-36.7};plan.near=.5;plan.face={x:.07,d:-35.6,y:1};if(a?.id==='hide' && (!talking && (facts.cue?.road??0)>1 || !will.listen)) plan.interact=!ops.spent;return false}
    plan.go={x:.35,d:-37}
    plan.face={x:.35,d:-36.1,y:1}
    if(a?.id==='take') press()
    return false
  }
  if(event==='sign'){
    plan.go=null
    if(!facts.tuned && ops.kitchen.list?.length && (facts.cue?.tune??0)<4 && a?.id!=='chop') return tidy(),false
    if(!facts.tuned && a?.id===undefined && (facts.chops??0)>=6){
      // Long, short, long, short, long, long.
      if(ops.knocks && !talking && (facts.cue?.tune??0)>=6){
        const clumsy=will.clumsy && !facts.tries
        if(b.tapAt===undefined || g.clock-b.tapAt>6) b.tapAt=g.clock+.4
        const t=g.clock-b.tapAt,beats=clumsy?[[0,.1],[.5,.6]]:[[0,.4],[.65,.75],[1,1.4],[1.65,1.75],[2,2.4],[2.8,3.2]]
        plan.interact=beats.some(([u,v])=>t>=u && t<v)
      }
      return false
    }
    b.tapAt=undefined
    // He lets him finish the joke before he takes the board off him.
    if(a?.time) plan.interact=!ops.spent && !(a.id==='hang' && talking && will.listen)
    else if(a) press()
    return false
  }
  if(event==='first'){
    if((facts.good??0)<2 && (facts.bowls??0)<4) cook({onion:1},'bong')
    // The next pot, while she is telling them about her mother-in-law.
    else if(!facts.asked && !k.bowl) !k.lifted && (k.cut<3 || k.pot || k.dirty<1)?cook():tidy()
    else if(facts.asked && facts.kids===undefined){
      if(will.kids) cook({onion:0},'jeom')
      else{
        const who=ops.who('jeom')
        plan.face={x:who.x,d:who.d,y:1.1}
        if(a?.id==='price') press()
      }
    }else if(facts.kids!==undefined && !k.bowl) tidy()
    return false
  }
  if(event==='rush'){
    const next=facts.serve?.find(s=>s.s==='wait')?.id
    if(!next && !k.bowl && k.lifted) return tidy(),false
    cook({pyo:{onion:3},cop:{onion:1,chili:will.clumsy && !facts.said.mildcop?1:4},wang:{onion:1,chili:will.clumsy?1:0}}[next],next)
    return false
  }
  if(event==='glasses'){
    if(!facts.tsBowl) cook({onion:will.onion?1:0},facts.ordered?'taesik':undefined)
    else if(!k.bowl) tidy()
    return false
  }
  if(event==='wire'){
    const pane={x:4.98,d:33.6,y:1.5}
    if(facts.heard && !facts.counted) return plan.face=pane,false
    if(facts.heard && !facts.told){
      plan.face=at('board')
      if(talking) return b.tapAt=undefined,false
      if(b.tapAt===undefined || g.clock-b.tapAt>6) b.tapAt=g.clock+.4
      const t=g.clock-b.tapAt,beats=will.clumsy && !facts.wrong?[[0,.1],[.3,.4],[1.4,1.5]]:[[0,.1],[1.1,1.2],[1.5,1.6]]
      plan.interact=beats.some(([u,v])=>t>=u && t<v)
      return false
    }
    // Only what can be heard: long short long short long, long, then a number.
    const seen=(ops.dots??'').replaceAll(' ','')
    const wrong=will.clumsy && !facts.misses && seen.length>3
    if(!facts.heard && will.ears!==0 && (seen.startsWith('━●━●━━') || wrong)){
      plan.face=pane
      if(a?.id==='that') press()
      return false
    }
    if(facts.ten<10) cook({},null,1)
    else plan.face=pane
    return false
  }
  if(event==='tray'){
    if(!facts.tray){
      plan.go=ops.traySpot?{x:ops.traySpot.x,d:ops.traySpot.d-.9}:null
      plan.near=.5
      plan.face=ops.traySpot && {...ops.traySpot,y:.9}
      if(a?.id==='lift') plan.interact=!ops.spent
      return false
    }
    const door={x:4.7,d:39.95}
    if(!facts.inside){
      // Round the west end of the stall, not through it.
      plan.go=p.d<34 && p.x>1?{x:.4,d:p.d<30?29.6:34}:p.d<37?{x:1.6,d:38.5}:door
      plan.near=.6
      plan.face=plan.go
      if(away(door)<1.9){plan.go=null;plan.face={x:p.x*2-door.x,d:p.d*2-door.d,y:1.4};if(a?.id==='door') plan.interact=!ops.spent,plan.back=ops.active}
      return false
    }
    if(!facts.set10){
      if(!facts.tested && p.x>7.7){
        plan.go=null
        plan.face=ops.goal
        if(!will.deaf && (a?.id==='coin' || a?.id==='shake')) press()
        return false
      }
      plan.go=p.x<8.9 && p.d<40.6?{x:9.35,d:39.95}:{x:9.35,d:42.6}
      plan.near=.35
      plan.face=p.d>41.4?{x:9.4,d:43.3,y:.5}:plan.go
      if(a?.id==='down') plan.interact=!ops.spent
    }
    return false
  }
  if(event==='pencil'){
    if(facts.officeBowl===1){
      plan.go=p.d>41?{x:9.3,d:40.6}:p.d>39.7&&p.x>8.6?{x:8.2,d:39.9}:p.d>38.4?{x:8.2,d:37.6}:{x:6.9,d:34.4}
      plan.near=.3
      plan.face=p.d<36?{x:6.15,d:33.2,y:.8}:plan.go
      if(a?.id==='serve') press()
      return false
    }
    if(!facts.laid && (facts.cue?.ox??0)<12){
      plan.go=null
      potter('wipe')
      return false
    }
    if(facts.form) potter('pencil')
    if(!facts.laid || facts.form){plan.go=facts.form || p.d>36?null:{x:7.6,d:35.6};plan.near=.7;return false}
    if(!ops.seat){
      plan.go={x:8.3,d:34.6}
      plan.near=.4
      plan.face={x:form.x,d:form.d,y:.8}
      if(a?.id==='look') press()
      return false
    }
    const [u,v]=will.form==='ten'?marks.ten:will.form==='stroke'?marks.ones:[-.07,-.15]
    plan.go=null
    plan.face={x:form.x+v,d:form.d-u,y:.81}
    if(!talking && a?.id===will.form) plan.interact=!ops.spent
    return false
  }
  if(event==='out'){
    plan.near=.5
    if(facts.grab){plan.go=null;plan.interact=a?.id==='tear' && !ops.spent;plan.back=ops.active;return false}
    if(!facts.joined){plan.go=p.d<38.6 && p.x<9.5?{x:8.2,d:39.2}:p.x<14?{x:14.2,d:39.95}:{x:16.6,d:40.4};plan.face=null;return false}
    plan.face=null
    if(!facts.clear){
      const guard=ops.who('mess1')
      // Behind a sheet until his back is turned.
      const hot=g.suspicion>.25 && !will.bump
      plan.crouch=hot
      if(facts.kids){
        plan.go=facts.plank?p.x>13.6?{x:12.9,d:56.9}:{x:12.9,d:62}:p.d<54?{x:15.2,d:54.4}:{x:15.5,d:56.9}
        plan.near=.4
        if(a?.id==='plank') press(),plan.face={x:14.6,d:56.9,y:1}
        if(p.d>54 && !facts.plank) plan.face={x:14.6,d:56.9,y:1}
        return false
      }
      if(!facts.freed){
        plan.go=p.d<50?{x:15.4,d:51}:{x:19,d:51.6}
        plan.near=.5
        if(a?.id==='pull'){plan.go=null;plan.face={x:19.3,d:53.1,y:1.2};plan.interact=!ops.spent;plan.back=ops.active}
        return false
      }
      plan.go=p.d<54?{x:18.2,d:54.6}:p.d<58?{x:21.4,d:58.4}:{x:20.4,d:62}
      return false
    }
    plan.go=ops.goal
    plan.near=1.4
    plan.face=ops.goal
    return false
  }
  if(event==='chase'){
    // Along the way he is shown, over and under and pulling things down. slow:
    // he stops to look round now and then. dodge: straight past the policeman.
    // limp: how often he lets himself be taken.
    const run=ops.run
    if(facts.below){plan.go=null;plan.face=null;plan.interact=!will.sneeze && a?.id==='hush' && !ops.spent;return false}
    if(!run || ops.sunk) return plan.go=null,false
    if(ops.grabbed){
      const him=ops.who(ops.grabbed.id)
      Object.assign(plan,{go:null,face:{x:him.x,d:him.d,y:1.3},interact:a?.id==='tear' && !ops.spent && !(will.limp>(facts.lost??0)),back:ops.active})
      return false
    }
    const line=course.ways[will.dodge?'street':'lane']
    if(b.leg===undefined || run.s<(b.ran??0)-5) b.leg=line.reduce((best,[x,d],i)=>away({x,d})<away({x:line[best][0],d:line[best][1]})?i:best,0)
    b.ran=run.s
    while(b.leg<line.length-1 && away({x:line[b.leg][0],d:line[b.leg][1]})<1.7) b.leg++
    let [x,d]=line[b.leg]
    const cop=ops.who('cop')
    if(will.dodge && !facts.passed && p.d>cop.d-.5 && p.d<cop.d+7) x=cop.x>.2?-3.3:3.7,d=Math.min(d,cop.d-2)
    Object.assign(plan,{go:{x,d},near:.5,face:{x,d,y:1.35},run:!(will.slow && g.clock%6<1.1)})
    const wall=course.walls.find(w=>Math.abs(p.x-w.x)<1.35 && Math.abs(p.d-w.d)<w.l/2 && Math.sign(w.x-p.x)===Math.sign(x-p.x))
    if(wall) plan.go={x:wall.x+Math.sign(x-p.x)*2,d:p.d},plan.face={...plan.go,y:1.3}
    plan.jump=!!wall && !g.vault && Math.floor(g.clock*8)%2===0
    const under=course.quilts.some(q=>p.x>q.a && p.x<q.b && p.d>q.d-.3 && p.d<q.d+2) || run.timber.set && p.x<run.timber.x+.4 && p.d>25.6 && p.d<27.9
    plan.crouch=under
    if(a?.id?.startsWith('pull-')) press()
    if(a?.id==='under') press()
    return false
  }
  if(event==='hill'){
    plan.go=null
    plan.face=facts.cloth && {...facts.cloth,y:.1}
    potter('back','tally','recount','twist')
    return false
  }
  return g.done
}`

export function playNoodles({seed=1,difficulty='resistance',skill=.55,reload=false,limit=1500,watch,hz=60,...choices}={}){
  Math.random=random(seed*977)
  const field=build(4,null,'town')
  const run={clock:0,deaths:0,per:{},saves:[],conjured:[],loads:0}
  const hands=(0,eval)(actNoodles(choices))
  const make=save=>{
    const g=run.game=new Mission(field,10,(event,data)=>{if(event==='save') run.saves.push(JSON.stringify(data))},save??{index:10,stage:0,fresh:true},choices.known??[])
    g.difficulty=difficulty
    if(run.pilot) run.conjured.push(...run.pilot.conjured)
    run.pilot=new Pilot(g,{seed:seed+run.loads,skill,hz})
    run.pilot.watch=g=>{
      run.clock+=1/hz
      run.per[g.objective?.event]=(run.per[g.objective?.event]||0)+1/hz
      watch?.(g,run)
    }
    return g
  }
  let g=make(),saved=0
  while(!g.done && run.clock<limit){
    // `reload`: every single checkpoint is loaded once, the moment it is made.
    run.pilot.play({fight:false},(g,b)=>hands(g,b) || reload && !g.done && run.saves.length>saved && !g.curtain && g.stage>=0,20)
    if(reload && !g.done && run.saves.length>saved){
      g=make(JSON.parse(run.saves.at(-1)))
      run.loads++
      saved=run.saves.length
    }
  }
  run.conjured.push(...run.pilot.conjured)
  return run
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [,,seed=1,options='{}',verbose]=process.argv
  const script=[]
  let line,step
  const track=[]
  const run=playNoodles({seed:+seed,limit:+(process.env.LIMIT??1500),...JSON.parse(options),watch(g,run){
    if(Math.floor(run.clock)!==track.length) track.push([g.p.x,g.p.d])
    if(g.objective && g.objective.event!==step) script.push('--- '+(step=g.objective.event)+' '+run.clock.toFixed(0))
    if(!g.queue[0] || g.queue[0]===line) return
    line=g.queue[0]
    const [who,ko,text]=line.split('|')
    script.push(run.clock.toFixed(1)+' '+who+' “'+text+'”'+(verbose==='ko'?'  '+ko:''))
  }})
  const {game:g}=run
  console.log(options,seed,g.done?'done':'stuck at '+g.objective.event+' '+g.p.x.toFixed(1)+','+g.p.d.toFixed(1)+' '+JSON.stringify({...g.ops.facts,said:0,time:0,rounds:0,table:0}).slice(0,900),run.clock.toFixed(0)+' s',
    Object.entries(run.per).map(([k,v])=>k+' '+v.toFixed(0)).join(' '),'saves',run.saves.length,'loads',run.loads,'deeds',[...g.deeds??[]].join(' '))
  if(run.conjured.length) console.log('  appeared or vanished in view:',run.conjured.map(c=>c.what+' '+c.who+' at '+c.range+' m stage '+c.stage+' t '+c.at).join('; '))
  if(verbose) console.log(script.join('\n'))
}
