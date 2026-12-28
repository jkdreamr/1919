// Play the whole prison, from the first night to the reeds outside, on keys and
// mouse alone.
//   node tools/play/prison.mjs [seed] [listen|rush] [v] [quiet=0 to=cell5 fed=cell1 own=LS wrong=1 dead=0 brothers=SS reload=1 until=sweep stage=9]
import {fileURLToPath} from 'node:url'
import {bearing,distance,point,random} from '../../src/field.js'
import {Mission} from '../../src/mission.js'
import {build} from '../../src/world.js'
import {listener} from './knocks.mjs'
import {Visit} from './visit.mjs'

// Out without a shot: an empty cell while they search, the keeper's back, and
// the dark side of the yard to the sluice.
export function sneak(game,bot,plan){
  const {p,ops}=game,event=game.step?.event
  if(!['sweep','cells','yard'].includes(event) || ops.tension) return
  Object.assign(plan,{fight:false,crouch:true,run:false})
  const act=()=>{
    const a=game.action
    if(!a || a.id==='wait' || (bot.acted.get(a.id)??0)>(a.time?400:2)) return
    if(a.time){
      // Knocked off it by a shot, he has to let go of the key before he can start again.
      Object.assign(plan,{interact:!ops.spent,go:null,face:a.at})
      bot.acted.set(a.id,(bot.acted.get(a.id)??0)+.2)
    }else if(bot.time-(bot.lastTap??-9)>.6){
      plan.tap='KeyE'
      bot.lastTap=bot.time
      bot.acted.set(a.id,(bot.acted.get(a.id)??0)+1)
    }
    return true
  }
  if(event==='sweep'){
    const lanterns=ops.enemies.filter(a=>a.unit==='watch')
    if(lanterns.length && !lanterns.every(a=>a.d<p.d-3.2)) Object.assign(plan,{go:point(-4.4,21.7),near:.3,face:point(-2.5,20)})
    return true
  }
  const watchmen=ops.enemies.filter(a=>a.unit==='watch' && !a.keeps && a.calm)
  // Two knocks: the nearest open cell, right at the back of it.
  if(event==='cells' && ops.facts.check===2 && p.d<36){
    const doors=[...ops.field.things.values()].filter(t=>/^cell[EW]\d$/.test(t.id) && t.state==='open')
    const near=doors.sort((a,b)=>distance(a,p)-distance(b,p))[0]
    return Object.assign(plan,{go:point(Math.sign(near.x)*4.5,near.d+1.5),near:.4,face:point(0,near.d)}),true
  }
  if(event==='cells'){
    const {facts}=ops
    // Somebody is on his way out through the guardroom. The wash-house is dark.
    const keeper=ops.who('keeper'),facing=keeper?.hp && keeper.calm && (keeper.leg===2 || Math.cos(bearing(keeper,point(.4,41))-keeper.yaw)>.3)
    if(p.d>35 && watchmen.some(a=>a.d>14 && a.d<46.5)){
      if(facing && p.d<41.4 && Math.abs(p.x)<1.2) return Object.assign(plan,{go:point(.5,37.4),near:.3,face:point(0,39)}),true
      if(!ops.passable('wash') && game.action?.id==='openwash') return act()
      return Object.assign(plan,{go:ops.passable('wash')?point(5.9,41.4):point(.5,42),face:point(1.2,42),near:.4}),true
    }
    if(act()) return true
    if(!facts.keys && keeper?.calm && keeper.hp){
      // He stands with his back to the door, and then he walks about.
      const busy=keeper.leg===0 && keeper.waitFrom!=null
      if(p.x>-1.2 && !(busy && ops.clock-keeper.waitFrom<2.5)) return Object.assign(plan,{go:point(.5,37.6),near:.4,face:point(-1.2,40)}),true
      if(!busy && distance(p,keeper)>2.5) return Object.assign(plan,{go:point(-6,37.4),near:.4,face:keeper}),true
      Object.assign(plan,{go:distance(keeper,p)<1.3?null:point(keeper.x-Math.sin(keeper.yaw),keeper.d-Math.cos(keeper.yaw)),near:.3,face:keeper})
      return true
    }
    if(facts.keys && ops.goal?.d>40){
      plan.go=p.d<41 && p.x<1?point(0,42):ops.passable('hatch')?point(5,47):point(4.9,44.2)
      plan.face=point(5,45.1)
    }
    return true
  }
  // The yard: the coal, then the dark side of it to the drain, one stop at a time.
  if(ops.facts.coal===undefined && p.d<52) return Object.assign(plan,{go:point(5.2,48.7),near:.5,face:point(5.5,49.6),interact:false,...game.action?.id==='coal' && {tap:'KeyE'}}),true
  if(act()) return true
  if(ops.enemies.some(a=>a.notice>.25)){plan.go=null;return true}
  if(p.x>16.5 || p.d>72){
    plan.go=point(18,63)
    return true
  }
  const drain=ops.thing('sluice').state==='open'
  if(drain && ops.facts.crawl || drain && ops.file.length){
    // Behind the woodpile, with an eye on the lantern.
    const man=watchmen.filter(a=>distance(a,p)<18).sort((a,b)=>distance(a,p)-distance(b,p))[0]
    Object.assign(plan,{go:point(13.8,62),near:.8,face:man??point(8,60)})
    if(ops.goal?.d===63 && /lantern/.test(ops.hint) && game.action?.id?.startsWith('coal') && !(bot.lastTap>bot.time-2)) plan.tap='KeyE',bot.lastTap=bot.time
    return true
  }
  const way=[point(5,52.4),point(7.6,56.8),point(8,61),point(11,63.2),point(15.1,63)]
  bot.leg??=0
  if(distance(p,way[bot.leg])<1) bot.leg=Math.min(4,bot.leg+1)
  plan.go=drain?point(17.8,63):p.d<47.5 && p.x<9?point(5,48):way[bot.leg]
  plan.face=point(16,63)
  if(ops.enemies.some(a=>a.calm && distance(a,plan.go)<8 && Math.cos(bearing(a,p)-a.yaw)>.2 && distance(a,p)<11)) plan.go=null
  return true
}

export function playPrison({seed=1,mode='rush',difficulty='resistance',skill=.5,quiet=true,reload=false,until,limit=1500,stage=0,deeds=[],watch,...answers}={}){
  Math.random=random(seed*977)
  const field=build(2),run={clock:0,deaths:0,per:{},saves:[],conjured:[],track:[]}
  const make=save=>{
    const g=run.game=new Mission(field,2,(event,data)=>{if(event==='save') run.saves.push(JSON.stringify(data))},save??{index:2,stage:+stage,v:2,deeds})
    g.difficulty=difficulty
    return g
  }
  const hands=listener({...answers,more:quiet?sneak:undefined})
  const bot=run.pilot=new Visit(make(),{seed,skill,hurry:mode==='rush',choose:hands})
  let second=-1
  bot.watch=g=>{
    run.clock+=bot.dt
    run.per[g.objective?.event]=(run.per[g.objective?.event]??0)+bot.dt
    if(Math.floor(run.clock)!==second){
      second=Math.floor(run.clock)
      run.track.push({x:g.p.x,d:g.p.d})
    }
    watch?.(g,run)
  }
  const again=()=>make(JSON.parse(run.saves.at(-1)))
  while(!run.game.done && run.clock<limit){
    const {stage}=run.game
    const ok=bot.run({limit:bot.time+limit-run.clock,reload:again,until:g=>until && g.step?.event===until || reload && g.stage!==stage})
    run.deaths+=bot.deaths
    if(!ok || run.game.done || until && run.game.step?.event===until) break
    bot.game=again()
    bot.shown=null
  }
  run.conjured=bot.conjured
  return run
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [,,seed=1,mode='listen',...rest]=process.argv
  const flags=Object.fromEntries(rest.filter(a=>a.includes('=')).map(a=>a.split('=')))
  const {quiet='1',wrong='0',dead='1',reload='0',...choices}=flags
  const script=[]
  let line
  const started=Date.now()
  const run=playPrison({seed:+seed,mode,...choices,quiet:quiet==='1',wrong:wrong==='1',dead:dead==='1',reload:reload==='1',watch(g,run){
    if(!g.queue[0] || g.queue[0]===line) return
    line=g.queue[0]
    const [who,ko,text]=line.split('|')
    script.push(run.clock.toFixed(1).padStart(6)+' '+who+' “'+ko+'” '+text)
  }})
  const {game:g}=run
  if(rest.includes('v')) console.log(script.join('\n'))
  console.log(seed,g.done?'done':'stopped at '+g.objective?.event,run.clock.toFixed(0)+' s','deaths',run.deaths,'shots',g.shots,
    Object.entries(run.per).map(([k,v])=>k+' '+v.toFixed(0)).join(' '),'deeds',[...g.deeds??[]].join(' '),'('+((Date.now()-started)/1000).toFixed(0)+' s of work)')
  if(run.conjured.length) console.log('  appeared or vanished in view:',run.conjured.map(c=>c.what+' '+c.who+' at '+c.range+' m '+c.at).join('; '))
}
