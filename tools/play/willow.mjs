// Plays Willow Hollow and the walk home in 1945 with the shared Pilot.
//   node tools/play/willow.mjs [seed] [json] [v]
//   json: part 'final'|'home'|'both', tae 'take'|'leave'|'shoot', hurry, patient, raid, deeds, destination ...
import {fileURLToPath} from 'node:url'
import {Mission} from '../../src/mission.js'
import {build} from '../../src/world.js'
import {distance,random} from '../../src/field.js'
import {carried,opening} from '../../src/campaign.js'
import {Pilot} from './headless.mjs'

export const endings={
  home:{manSu:'home',deokJae:'home',namIl:'fighting',orders:'delivered',losses:0},
  hurt:{manSu:'home',deokJae:'lost',namIl:'hurt',orders:'delivered',losses:1},
  alone:{manSu:'lost',deokJae:'lost',namIl:'lost',orders:'intercepted',losses:3}
}

// One pair of hands for both parts. It reads what a person sees: the marker,
// the prompt, who is shooting. Nothing outside the function, because the
// browser gets it as a string.
function hands(g,b,o){
  const {plan}=b,{ops,p,field}=g,{facts}=ops,a=g.action,event=g.objective?.event,now=g.clock
  const me=b.memo??={tapped:-9,acted:{},rest:0}
  if(me.stage!==g.stage) me.stage=g.stage,me.acted={}
  // A checkpoint turns the clock back.
  if(me.tapped>now) me.tapped=-9,me.rest=0
  const at=(x,d)=>({x,d}),gap=(u,v=p)=>u?Math.hypot(u.x-v.x,u.d-v.d):Infinity
  const who=name=>ops.who(name)
  const foes=ops.enemies,hot=foes.filter(e=>!e.calm),danger=hot.some(e=>gap(e)<50)
  Object.assign(plan,{interact:false,fight:false,crouch:false,near:.55,run:o.hurry||(now+(o.seed??1)*3)%12<4,face:null,shoot:null,back:false,go:ops.goal})
  const tap=key=>{if(now-me.tapped>.6) plan.tap=key,me.tapped=now}
  const press=()=>{
    if(!a || a.why) return false
    if(a.time) Object.assign(plan,{interact:!ops.spent,go:null,face:a.at,back:!!a.pull})
    else tap('KeyE'),plan.go=null
    return true
  }
  const talking=g.queue.length>0
  if(g.lesson) return plan.interact=true,plan.go=null,false
  if(ops.goal){
    plan.face=ops.goal
    if(!field.open(ops.goal.x,ops.goal.d,.3)) plan.near=1.3
  }
  if(talking && o.hurry && !danger) tap('KeyF')
  // Somebody who came for the story stops walking while people talk.
  if(o.patient && talking && !danger && !ops.stealth && event!=='path') return plan.go=null,false

  // ---- What these scenes ask for that a prompt doesn't spell out.
  let done=false
  if(event==='listen'){
    plan.run=false
    // Walk a bit, stop, listen.
    if(now%9<3.5 && !facts.lid) plan.go=null
    if(!ops.goal && !facts.lid) plan.go=now%9<3.5?null:at(facts.time.listen<14?0:-7,16.6)
    if(a?.id==='lid') done=press()
  }
  if(event==='dishes' && a?.id==='grab' && !o.rude) done=true
  if(event==='boots'){
    plan.run=false
    if(p.d>44) plan.crouch=true
    if(facts.search>0 && facts.search<3) done=o.hold!==false && a?.id==='hand'?press():true
  }
  if(event==='notebook'){
    const him=who('taesik')
    if(o.tae==='leave' || o.tae==='shoot'){
      if(facts.met && !facts.answer && !talking){
        if(o.tae==='leave') plan.go=at(-1,66),plan.face=null
        else Object.assign(plan,{go:null,face:him,fight:'halt',shoot:him})
      }
      if(a?.id==='take') done=true
    }
  }
  if(event==='school'){
    if(p.x>9.4 && p.d>73) plan.crouch=true
    const next=['bonggu','buni','geumsun'].find(name=>facts.shutter && !facts.saved.includes(name))
    if(next && !facts.lift){
      Object.assign(plan,{go:gap(at(12,74.2))>.8?at(12,74.2):null,near:.5})
      if(!plan.go) plan.face=who(next)
      if(a?.id?.startsWith('lift-')) done=press()
    }
  }
  if(event==='school' && facts.register && !facts.masterOut){
    // Between him and the window first, then backwards.
    const him=who('teacher'),far=gap(him,at(12.2,73.6)),
      // Straight down the aisle until they are clear of the desks.
      spot=him.d>77.6?at(him.x,him.d-1.4):at(him.x+(12.2-him.x)/far*1.3,him.d+(73.6-him.d)/far*1.3)
    plan.crouch=true
    if(!ops.active && gap(spot)>.7) Object.assign(plan,{go:spot,near:.3})
    else plan.go=null,plan.face=him,done=a?.id==='drag'?press():true
  }
  if(event==='late' && o.dig===false && facts.beside) plan.go=at(0,123)
  if(event==='ford'){
    const order=[...o.order??['pupils','yuns','rice'],'last'],next=order.find(id=>facts.over?.[id]==='waiting')
    if(facts.rope===1 || facts.rope===2){
      // The stake first, whoever is shooting.
      const stake=at(-3.3,142)
      Object.assign(plan,{go:gap(stake)>1.3?at(-2.4,141.2):null,near:.4,face:o.wrongEnd && !b.memo.wrong?at(-3.3,143.1):stake,run:true})
      if(a?.id==='away') b.memo.wrong=1
      if(a?.id?.startsWith('wind') || a?.id==='toward' || a?.id==='away' && o.wrongEnd) press()
      return g.done
    }
    // The last ones he doesn't watch from the bank.
    if(['going','over'].includes(facts.over?.last)) return Object.assign(plan,{go:ops.goal,near:.6,run:true,fight:false}),g.done
    const hurt=facts.down && !facts.tended && who(facts.down)
    if(hurt?.downed && hurt.hp && o.tend!==false){
      // Out to him along the bank, and stay down there until it is tied.
      Object.assign(plan,{go:gap(hurt)>1.15?hurt:null,near:1,face:hurt,run:gap(hurt)>3,crouch:gap(hurt)<3,interact:gap(hurt)<1.4,fight:false})
      return g.done
    }
    // Badly hit, he gets down behind the bank until his breath is back.
    b.memo.low=facts.held && hot.length>0 && p.hp<(b.memo.low?85:45)
    if(b.memo.low && p.d<126){
      // Out there he lies low where he is.
      Object.assign(plan,{go:null,crouch:true,fight:hot.some(e=>gap(e)<14)?'halt':false})
      return g.done||true
    }
    if(b.memo.low){
      const down=at(-1.2,138.4)
      Object.assign(plan,{go:gap(down)>.6?down:null,near:.4,run:true,crouch:gap(down)<2,fight:false})
      return g.done||true
    }
    if(facts.gun===3 && g.manning) tap('KeyE')
    if(facts.gun===1 || facts.gun===2){
      // Round by the mill or the east field, two grenades, and then behind it.
      const gun=g.guns?.find(u=>u.id==='road'),east=o.side==='east',me=b.memo
      if(facts.gun===1 && gap(at(0,136))<12 || me.there>now) me.leg=0,me.there=null
      const way=east?[at(13.6,131),at(15.4,119),at(9.6,111),at(4.8,108.6)]:[at(-16,131.4),at(-16.6,119),at(-11,110.8),at(-6.9,104.6)]
      if(o.stay){
        // He won't leave the bank. Somebody else has to go.
        const spot=at(now%40<20?-6:-11,135.4)
        return Object.assign(plan,{go:gap(spot)>1.5?spot:null,run:true,crouch:hot.length>0,fight:'halt'}),g.done
      }
      if(facts.gun===1){
        me.leg=Math.min(me.leg??0,way.length-1)
        if(gap(way[me.leg])<1.3 && me.leg<way.length-1) me.leg++
        // Once he has gone for it he doesn't turn back to the tree.
        if(!me.there && gap(way.at(-1))<1.3) me.there=now
        const there=!!me.there,late=there && now-me.there>6
        // The first grenade as soon as he is there, and he shoots at whoever is near.
        Object.assign(plan,{go:there?p.grenades>0 && !late?null:gun:way[me.leg],near:.6,run:true,direct:true,
          fight:late?'move':there || me.leg>1?'halt':'move',crouch:there && !late,face:there?gun:null})
        return g.done
      }
      if(g.manning) return Object.assign(plan,{go:null,fight:'halt',face:hot.length?null:at(-.6,66)}),g.done
      if(gun && !gun.broken && gun.state==='up' && gap(gun)<30 && (gun.rounds||gun.strips)){
        Object.assign(plan,{go:g.gunNear?null:at(gun.x,gun.d+.9),near:.3,run:true,fight:'move'})
        if(g.gunNear) tap('KeyE')
      }else plan.fight='halt'
      return g.done
    }
    if(a?.id?.startsWith('send-') && !hot.length) done=a.id==='send-'+next?press():true
    else if(facts.held && !hot.length){
      const lead={pupils:'teacher',yuns:'makmother',rice:'bokrye',last:'bereaved'}[next]
      if(next && !Object.values(facts.over).includes('going')) plan.go=plan.face=at(who(lead).x,who(lead).d)
      // Somebody who follows the marker walks over with them.
      else if(!facts.broken && !o.follow) plan.go=at(0,135.4)
    }
  }
  if(event==='count' && facts.gaveBook && !facts.roof){
    const next=['bonggu','geumsun','buni','teacher','makdong','makmother','granny','bokrye','millgirl','miller','okbun','bereaved'].map(who)
      .find(x=>x?.hp && !x.hidden && x.d>155 && !(x.lift<-1) && !facts.counted.includes(x.key))
    if(next) Object.assign(plan,{go:gap(next)>4?at(next.x,next.d):null,near:3.6,face:next}),done=true
  }
  if(event==='ford' && !facts.held && facts.time?.battle===undefined && o.mill!==false && g.deeds.has('notebookTaken') && !facts.dugout){
    // The page said there were two people here.
    plan.go=at(-15.9,124.6)
    plan.near=.5
    if(gap(plan.go)<.8) plan.face=at(-17.4,123.6)
  }
  if(event==='back'){
    if(p.d>136) plan.run=true
    else plan.crouch=!danger,plan.run=danger
    // Tap back on whatever wood is nearest, then get away from it.
    if(o.answer!==false && facts.heard>0 && !facts.hush && !danger){
      const wall=p.d>50?at(-14.6,56.6):at(-14.6,44.2)
      if(gap(wall)<9) Object.assign(plan,{go:gap(wall)>1.5?at(-15.7,wall.d):null,near:.5,face:wall})
      if(a?.id?.startsWith('answer')) press()
      if(a?.id?.startsWith('answer')) done=true
    }else if(a?.id?.startsWith('answer')) done=true
  }
  // Let a lantern go by before crossing in front of it.
  if((event==='back' || event==='run') && !danger && !o.rash){
    const near=foes.find(e=>e.calm && gap(e)<13 && Math.cos(Math.atan2(p.x-e.x,p.d-e.d)-e.yaw)>.1 && field.visible(e,p,1.5,.8))
    if(near) me.held=(me.held??now)
    else me.held=undefined
    if(near && now-me.held<9) return Object.assign(plan,{go:null,crouch:true,face:near,interact:false}),g.done
  }
  if(event==='roof'){
    plan.crouch=!facts.spoke || p.d>45.9 || facts.has
    const inside=p.d>46.4
    if(facts.spoke && !facts.has && !talking){
      const girl=who('child')
      if(!inside) plan.go=at(-11,47.4),plan.near=.4
      else if(facts.answered) Object.assign(plan,{go:gap(girl)>1.6?girl:null,near:1.4,face:girl})
      else plan.go=null
      if(a?.id==='tap' && facts.answered || a?.id==='beam') done=true
    }
    // Nobody can see him under there. Let them look, and get on with it.
    if(inside && ['tap','take'].includes(a?.id) && (a.id==='take' || !facts.answered && !talking)) done=press()
    if(a?.id==='beam') done=true
    if(o.dawdle && facts.has) plan.go=null
  }
  if(event==='run'){
    const seen=danger || p.d>123
    plan.run=seen
    plan.crouch=!seen
    if(!seen && ops.title==='Wait until she taps' && gap(ops.goal)<.7) plan.go=null
    if(o.rash) plan.crouch=false,plan.run=true,plan.go=ops.goal && ops.title==='Wait until she taps'?at(17.4,93):ops.goal
    done=true
  }
  if(event==='sign' && facts.ropes && !facts.hung){
    // Pull the lower side up, a little at a time, until both are high enough.
    const [l,r]=facts.ropes,side=me.rope??(l<=r?0:1),up=facts.ropes[side]
    me.rope=side
    const rope=[at(3.95,54.1),at(2.15,54.1)][side]
    const aim=Math.min(.98,facts.ropes[1-side]+(o.hurry?.6:.3))
    Object.assign(plan,{go:gap(rope)>1.5?rope:null,near:1.4,face:rope})
    if(up>=aim) me.rope=1-side,me.rest=now+.5
    else if(a?.id==='rope'+side && now>me.rest) plan.interact=true
    done=true
  }
  if(event==='print' && facts.asked && !facts.found && !talking){
    const spot=o.letter===false?{x:-2.5,d:48.2,y:1.5}:ops.letter
    plan.go=gap({x:spot.x,d:spot.d+1.7})>.5?at(spot.x,spot.d+1.7):null
    plan.near=.4
    if(plan.go===null){
      plan.face=spot
      me.look??=now
      if(now-me.look>1.4 && a?.id==='this') tap('KeyE'),me.look=undefined
    }
    if(o.letter===false && (facts.wrong??0)>2) plan.go=at(.4,42)
    done=true
  }
  if(event==='table' && facts.measures>0 && !facts.sat && g.destination!=='minjae' && gap(who('minmother'))<2.9){
    // Look at her, or at the empty place beside her.
    const pages=o.pages!==false && !facts.told
    Object.assign(plan,{go:null,face:pages?who('minmother'):at(-4.1,37.7)})
    if(a?.id===(pages?'pages':'sit')) press()
    done=true
  }
  if(event==='asked' && o.answer===false) plan.go=at(.2,16),done=a?.id==='answer'
  if(a?.id==='knock'){
    // Short, long, short, and then listen.
    const n=ops.taps?.length??0
    if(n<3 && now-(ops.taps?.at(-1)??-9)>(n===1?.3:.8)) plan.tap='KeyE'
    done=true
  }
  if(event==='gate' && facts.turns===2){
    // The far end is just over the gate. Pushing it through is the first thing one tries.
    const far=o.wrong && !me.far
    Object.assign(plan,{go:gap(at(1,14.5))>.4?at(1,14.5):null,near:.3,face:far?at(.7,12.4):at(1.3,13.85)})
    if(g.queue[0]?.includes('from outside')) me.far=1
    done=a?.id===(far?'far':'near')?press():true
  }
  if(event==='write' && facts.chalk && !ops.goal) plan.go=null,plan.face=at(25.2,23.44)
  if(event==='arrive' && a?.id==='bundle' && o.hurry) done=true
  if(done) return g.done

  // ---- Everybody's common sense.
  if(danger){
    plan.fight='halt'
    // Somebody shouts where they are, and everybody looks round.
    plan.face=hot.reduce((u,v)=>gap(v)<gap(u)?v:u)
    const near=hot.filter(e=>gap(e)<45),hurt=p.hp<(me.hiding?82:52)
    me.hiding=hurt
    const watching=near.some(e=>gap(e)<40 && field.visible(e,p,1.5,p.y-.3))
    if((hurt||g.reload>0) && (hurt||watching)){
      let best=null,cost=Infinity
      for(let i=0;i<16;i++) for(const r of [1.2,2.4,4,6.5,9]){
        const spot=at(p.x+r*Math.sin(i*Math.PI/8),p.d+r*Math.cos(i*Math.PI/8))
        if(!field.open(spot.x,spot.d,.4) || !field.visible(p,spot,.3,.3,.3)) continue
        const value=near.filter(e=>field.visible(e,spot,1.5,1)).length*9+r
        if(value<cost) cost=value,best=spot
      }
      if(best) Object.assign(plan,{go:best,near:.4,run:true,crouch:gap(best)<.8,face:null})
      plan.fight=hurt && !plan.crouch?false:'halt'
      return g.done
    }
    if(a?.time>.8 && watching) return g.done
  }
  if(g.kind==='long' && g.ammo?.long<5 && !g.reload && !ops.stealth) tap('KeyR')
  const calm=foes.some(e=>e.calm && gap(e)<22)
  if(calm){
    if(!o.hurry) plan.crouch=true
    plan.run=false
  }
  if(a && a.id!=='wait' && !(me.acted[a.id]>=(a.time?9:4))){
    const before=me.tapped
    press()
    if(me.tapped!==before) me.acted[a.id]=(me.acted[a.id]??0)+1
  }
  return g.done
}
export const act=(o={})=>'(g,b)=>('+hands+')(g,b,'+JSON.stringify(o)+')'

// The same hands for somebody else's bot (tools/play/campaign.mjs).
export function finalPlayer(o){
  const play=(0,eval)(act(o))
  return (game,bot,plan)=>{
    bot.brain.plan={fight:false}
    play(game,bot.brain)
    Object.assign(plan,{go:null,near:undefined,run:undefined},bot.brain.plan)
    return true
  }
}

// part: 'final' is the chapter, 'home' the epilogue, 'both' one after the other
// with whatever the first hands on to the second.
export function playWillow({seed=1,part='both',difficulty='resistance',skill=.5,reload=false,limit=2400,watch,raid='home',deeds=[],destination='father',from,...choices}={}){
  Math.random=random(seed*977)
  const run={clock:0,deaths:0,per:{},saves:[],conjured:[],known:[]}
  const parts=part==='both'?[6,8]:[part==='home'?8:6]
  let carry={raid:typeof raid==='string'?endings[raid]:raid},known=deeds
  for(const index of parts){
    const field=build(index===8?0:6,null,index===8?'liberation':'settlement')
    const play=(0,eval)(act({seed,...choices}))
    const make=save=>{
      const g=run.game=new Mission(field,index,(event,data)=>{if(event==='save') run.saves.push(JSON.stringify(data))},save??opening(index,carry),known,destination)
      g.difficulty=difficulty
      if(run.pilot) run.conjured.push(...run.pilot.conjured)
      run.pilot=new Pilot(g,{seed:seed+run.deaths,skill})
      run.pilot.watch=g=>{
        run.clock+=1/60
        const step=g.objective?.event
        run.per[step]=(run.per[step]||0)+1/60
        watch?.(g,run)
      }
      return g
    }
    let g=make(from),stage=g.stage,sig='',since=0
    const stuck=g=>{
      const now=[g.stage,g.queue[0],Math.round(g.p.x/3),Math.round(g.p.d/3),g.action?.id,g.ops.enemies.filter(a=>!a.calm).length].join()
      if(now!==sig) sig=now,since=run.clock
      return run.clock-since>75
    }
    while(!g.done && run.clock<limit && run.deaths<12 && !run.stuck){
      let count=0
      run.pilot.play({fight:false},(g,b)=>{
        if(count++%2===0) play(g,b)
        if(stuck(g)) run.stuck=[g.objective.event,g.p.x.toFixed(1),g.p.d.toFixed(1),JSON.stringify(g.ops.goal),g.action?.id].join(' ')
        return g.done || run.stuck || reload && g.stage!==stage
      },20)
      if(g.p.hp<=0 || reload && !g.done && g.stage!==stage){
        if(g.p.hp<=0) run.deaths++
        g=make(JSON.parse(run.saves.at(-1)))
        stage=g.stage
      }
    }
    run.conjured.push(...run.pilot.conjured)
    run.pilot=null
    known=[...g.deeds??[]]
    destination=g.destination??destination
    carry=carried(g)
    from=undefined
    if(!g.done) break
  }
  return run
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [,,seed=1,json='{}',verbose]=process.argv
  const options=JSON.parse(json),script=[],track=[]
  let line,last=0
  const run=playWillow({seed:+seed,...options,watch(g,run){
    if(run.clock-last>=1) last=run.clock,track.push({x:g.p.x,d:g.p.d})
    if(!g.queue[0] || g.queue[0]===line) return
    line=g.queue[0]
    const [who,,text]=line.split('|')
    script.push(run.clock.toFixed(1).padStart(7)+' ['+g.objective?.event+'] '+who+': '+text)
  }})
  const {game:g}=run
  const walked=track.reduce((sum,at,i)=>sum+(i && distance(at,track[i-1])<12?distance(at,track[i-1]):0),0)
  if(verbose) console.log(script.join('\n'))
  console.log(seed,json,g.done?'done':'stuck: '+run.stuck,run.clock.toFixed(0)+' s',Math.round(walked)+' m','lines',script.length,'deaths',run.deaths,'shots',g.shots)
  console.log(' ',Object.entries(run.per).map(([k,v])=>k+' '+v.toFixed(0)).join(' | '))
  console.log('  deeds',[...g.deeds??[]].join(' '))
  if(run.conjured.length) console.log('  appeared or vanished in view:',run.conjured.map(c=>c.what+' '+c.who+' '+c.stage+'@'+c.at+' '+c.range+' m').join('; '))
}
