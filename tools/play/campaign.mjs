// Play the campaign the way it is handed to a player: chapter by chapter, on
// input alone, each one opening on what the last one left behind.
//   node tools/play/campaign.mjs                     the whole story in order
//   node tools/play/campaign.mjs 2 6                 only these parts
//   env: SEED, DIFF, SKILL, HURRY=1 (skip and sprint), V=1 (the script),
//        CARRY=file (what the part opens on), LIMIT (seconds per part)
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {carried,mapOf,opening,order} from '../../src/campaign.js'
import {chapters} from '../../src/story.js'
import {Mission} from '../../src/mission.js'
import {build} from '../../src/world.js'
import {distance,random} from '../../src/field.js'
import {callName} from '../../src/squadNames.js'
import {Visit} from './visit.mjs'
import {listener} from './knocks.mjs'
import {finalPlayer} from './willow.mjs'
import {playMountains} from './mountains.mjs'
import {act as nightHands} from './night.mjs'
import {act as valleyHands} from './valley.mjs'
import {actRiver} from './river.mjs'
import {act as drover} from './ox.mjs'
import {actNoodles} from './noodles.mjs'
import {act as villager} from './prologue.mjs'
import {act as marcher} from './march.mjs'
import {playRaid} from './raid.mjs'
import {Hearing} from '../../src/hearing.js'

// Share of a walk that goes back over ground crossed more than 20 s ago.
export function retraced(track){
  let walked=0,back=0
  for(let i=1;i<track.length;i++){
    const a=track[i-1],b=track[i],dx=b.x-a.x,dd=b.d-a.d,step=Math.hypot(dx,dd)
    // A cut to somewhere else isn't a walk.
    if(step>9) continue
    walked+=step
    if(step<.6) continue
    for(let j=1;j<i-20;j++){
      const p=track[j-1],q=track[j],px=q.x-p.x,pd=q.d-p.d,l=Math.hypot(px,pd)
      if(l<.6 || l>9 || Math.hypot(q.x-b.x,q.d-b.d)>2.2) continue
      if((dx*px+dd*pd)/(step*l)<-.5){back+=step;break}
    }
  }
  return {walked:Math.round(walked),share:walked?+(back/walked).toFixed(2):0}
}
// Everything is listened to as well, so that an ear that can't make sense of an
// event trips here and not in the middle of somebody's evening.
const deaf=new Proxy({},{get:()=>()=>undefined})
// Hands written for the chapter itself press the keys. Visit keeps the time.
const borrowed=text=>{
  const play=(0,eval)(text)
  return (game,bot,plan)=>{
    game.frames??=0
    bot.brain.plan={fight:false}
    play(game,bot.brain)
    Object.assign(plan,{go:null,near:undefined,run:undefined},bot.brain.plan)
    return true
  }
}
export const hands={0:hurry=>borrowed(villager({hurry})),1:hurry=>borrowed(marcher({hurry})),2:()=>listener(),3:()=>listener(),4:()=>(0,eval)(valleyHands()),6:()=>finalPlayer({patient:true}),8:hurry=>finalPlayer(hurry?{hurry}:{patient:true}),
  7:()=>borrowed(nightHands('careful')),9:hurry=>borrowed(actRiver({listen:!hurry})),10:hurry=>borrowed(actNoodles({listen:!hurry})),11:hurry=>borrowed(drover({listen:!hurry}))}

export function playPart(part,{carry={},seed=1,skill=.45,difficulty='resistance',hurry=false,limit=2700,patience=100,tell,look,keep}={}){
  Math.random=random(seed*977)
  const track=[],lines=[],holes=new Set()
  let time=0,second=-1,line,shots=0,last=0,mark='',since=0,stuck=null,fought=0
  const watch=(g,dt)=>{
    time+=dt
    g.listen?.(dt)
    look?.(g,time,dt)
    // Everything that gets printed, looked through for words that never arrived.
    const step=g.objective
    for(const text of [g.queue[0],step?.title,step?.text,step?.aim,g.action?.title,g.action?.why,g.ops?.title,g.ops?.hint,g.ops?.label,g.offer?.label,g.company?.offer?.label,g.prompt,g.hint,g.patient && 'Bandage '+callName(g,g.patient)]){
      if(typeof text==='string' && /undefined|null|NaN|\[object|Bandage (him|her)$/.test(text)) holes.add(text+' · '+(step?.event??g.stage))
    }
    if(Math.floor(time)!==second) second=Math.floor(time),track.push({x:g.p.x,d:g.p.d})
    if(g.shots<last) last=0
    if((g.shots??0)>last) shots+=g.shots-last,last=g.shots
    if(g.queue[0]!==line && (line=g.queue[0])){
      lines.push([+time.toFixed(1),line])
      tell?.(time,line)
    }
    if(g.people?.some(a=>a.side<0 && a.hp && !a.hidden && !a.calm && !a.retreating && distance(a,g.p)<55)) fought+=dt
    const now=[g.stage,line,Math.round(g.p.x/3),Math.round(g.p.d/3),g.action?.id,g.people?.filter(a=>a.hp>0).length].join()
    if(now!==mark) mark=now,since=time
    else if(!stuck && time-since>patience) stuck={at:Math.round(since),step:g.step?.event??g.objective?.event??g.stage,title:g.objective?.title,x:+g.p.x.toFixed(1),d:+g.p.d.toFixed(1)}
  }
  let game,deaths=0,stages=[],conjured=[]
  if(part==='road' || part==='raid'){
    const run=playRaid({seed,skill,difficulty,part:part==='road'?'road':'rest',carry,watch:g=>watch(g,1/60),until:()=>!!stuck,lives:25,
      ...part==='raid' && carry.road && {resume:carry.road}})
    ;({game,deaths,conjured}=run)
  }else{
    let saved
    const bind=g=>{
      const {emit}=g,ears=new Hearing(deaf)
      g.emit=(name,...args)=>{
        if(name==='save'){saved=JSON.stringify(args[0]);keep?.(saved)}
        else ears.event(g,name,...args)
        return emit?.call(g,name,...args)
      }
      g.listen=dt=>ears.follow(g,dt)
      return g
    }
    const first=opening(part,carry)
    if(part===5){
      const run=playMountains({...first,deeds:carry.known,seed,skill,difficulty,limit,mode:hurry?'sprint':'first',watch:g=>watch(g,1/60),until:()=>!!stuck})
      ;({game,deaths,conjured}=run)
      if(keep) run.saves.forEach(keep)
      stages=Object.entries(run.per)
    }else{
      const field=build(mapOf(part),null,chapters[part].ground??false)
      const make=save=>{
        const g=bind(new Mission(field,part,()=>{},save?JSON.parse(save):first,save?undefined:carry.known,carry.destination))
        g.difficulty=difficulty
        return g
      }
      const bot=new Visit(make(),{seed,skill,hurry,listen:part<2,choose:hurry && ![0,1,4,7,8,9,10,11].includes(part)?undefined:hands[part]?.(hurry)})
      if(part===7) bot.cautious=true
      bot.watch=g=>watch(g,bot.dt??1/30)
      bot.run({limit,until:()=>!!stuck,reload:()=>make(saved)})
      ;({game,deaths,stages,conjured}=bot)
    }
  }
  return {part,game,done:!!game.done && !stuck,stuck,time,deaths,shots,fought,lines,stages,conjured,holes:[...holes],...retraced(track),
    // The road knows nothing of the years around it. main.js hands them past it.
    carry:{...carried(game),...['road','raid'].includes(part) && {known:carry.known}}}
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {SEED=1,DIFF,SKILL=.45,HURRY,V,CARRY,LIMIT=2700,OUT}=process.env
  const asked=process.argv.slice(2).map(p=>isNaN(p)?p:+p)
  let carry=CARRY?JSON.parse(readFileSync(CARRY)):{raid:{manSu:'home',deokJae:'home',namIl:'fighting',orders:'delivered',losses:0},known:[]},total=0
  for(const part of asked.length?asked:order){
    const r=playPart(part,{carry,seed:+SEED,difficulty:DIFF,skill:+SKILL,hurry:!!HURRY,limit:+LIMIT,
      tell:V && ((t,line)=>{const [who,,text]=line.split('|');console.log(t.toFixed(0).padStart(6),who+' “'+text+'”')})})
    total+=r.time
    console.log(String(part).padEnd(5),r.done?'done':'STOPPED',(r.time/60).toFixed(1)+' min','deaths',r.deaths,'shots',r.shots,
      'fighting',Math.round(r.fought/r.time*100)+'%','lines',r.lines.length,'walked',r.walked,'retraced',Math.round(r.share*100)+'%','deeds',[...r.game.deeds??[]].join(' '))
    if(r.stages.length) console.log('     ',r.stages.map(([n,t])=>n+' '+Math.round(t)).join(' · '))
    if(r.stuck) console.log('      stuck',JSON.stringify(r.stuck))
    if(r.conjured.length) console.log('      seen appearing or vanishing:',r.conjured.length,r.conjured.slice(0,6).map(c=>c.what+' '+c.who+' '+c.range+' m @'+c.at).join('; '))
    if(!asked.length && !r.done) break
    if(part!=='road') carry={...r.carry,valley:r.carry.valley??carry.valley,raid:r.carry.raid??carry.raid}
    if(OUT) writeFileSync(OUT+'-'+part+'.json',JSON.stringify(carry))
  }
  if(!asked.length) console.log('whole campaign',(total/60).toFixed(0),'min')
}
