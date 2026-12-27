// Gone to get the ox, on keys alone.
//   node tools/play/ox.mjs 1 listen v            seed, listen|careless, the script
//   node tools/play/ox.mjs 1 careless held=1 free=0 tie=0 case=0 step=lead
import {fileURLToPath} from 'node:url'
import {Pilot} from './headless.mjs'
import {Mission} from '../../src/mission.js'
import {build} from '../../src/world.js'
import {chapters} from '../../src/story.js'
import {random} from '../../src/field.js'
import {hurdles,signs} from '../../src/bivouacPlaces.js'

// What the player had left of the raid when he counted heads.
export const evenings={
  fine:{manSu:'home',deokJae:'home',namIl:'fighting',orders:'intercepted',losses:0},
  held:{manSu:'home',deokJae:'home',namIl:'lost',orders:'intercepted',losses:0},
  orders:{manSu:'home',deokJae:'lost',namIl:'fighting',orders:'post',losses:1},
  both:{manSu:'home',deokJae:'home',namIl:'lost',orders:'post',losses:0},
  alone:{manSu:'lost',deokJae:'home',namIl:'fighting',orders:'intercepted',losses:1},
  worst:{manSu:'lost',deokJae:'lost',namIl:'lost',namIlFell:true,orders:'post',losses:3}
}
// tie: do as the boy asks. free: untie Nam-il first. second: take the case or the tin.
// spare: beans before she needs them. lean: steer. listen: let people finish.
export const usualOx={tie:1,free:1,second:1,boots:0,nose:1,answer:1,spare:0,lean:1,listen:1,clumsy:0}
const hands=choices=>`(g,b)=>{
  const will=${JSON.stringify({...usualOx,...choices})},hurdles=${JSON.stringify(hurdles)},signs=${JSON.stringify(signs)}
  const {plan}=b,{ops,p}=g,a=g.action,event=g.objective?.event,{facts}=ops
  const away=q=>Math.hypot(p.x-q.x,p.d-q.d)
  Object.assign(plan,{interact:false,fight:false,near:1.1,crouch:false,run:false,back:false,face:null,go:ops.goal,strafe:0,tap:null})
  const press=()=>{if(g.clock-(b.pressed??-1)>.4){b.pressed=g.clock;plan.tap='KeyE'}}
  if(ops.cutting || g.curtain || g.done) return g.done
  const talking=g.queue.length>0
  if(!will.listen && talking && Math.floor(g.clock*3)%2) plan.tap='KeyF'
  if(ops.goal) plan.face={...ops.goal,y:1}
  // While people talk he looks at them, not at the ground they stand on.
  const says=talking && ops.voice(g.queue[0].split('|')[0])
  if(says && !a && away(says)<9 && (event==='count' || event==='school')) plan.face={x:says.x,d:says.d,y:says.seated?1:1.5}
  const hold=()=>{plan.interact=!ops.spent}
  // She doesn't move over for anybody. Walk round her.
  const round=()=>{
    const s=ops.ox.state,to=plan.go,long=to?away(to):0
    if(!to) return
    const ux=(to.x-p.x)/long,ud=(to.d-p.d)/long,along=(s.x-p.x)*ux+(s.d-p.d)*ud,side=(s.x-p.x)*ud-(s.d-p.d)*ux
    if(along<=0 || along>=Math.min(2.6,long-.9) || Math.abs(side)>=1.15) return
    const past=w=>({x:s.x+ud*w,d:s.d-ux*w}),post={x:-10.3,d:113.6}
    // Not on the side where the picket post is.
    const blocked=q=>{
      const l=away(q)||1,t=((post.x-p.x)*(q.x-p.x)+(post.d-p.d)*(q.d-p.d))/l
      return t>0 && t<l && Math.abs((post.x-p.x)*(q.d-p.d)-(post.d-p.d)*(q.x-p.x))/l<.5
    }
    const first=past(side>0?-1.9:1.9)
    plan.go=blocked(first)?past(side>0?1.9:-1.9):first
    plan.near=.4
  }
  if(event==='count'){
    if(facts.asked && facts.counted.length<ops.dots.length) plan.near=2.2
    return false
  }
  if(event==='school' || event==='lead'){
    const ox=event==='school'?ops.man:ops.ox
    if(!ox || event==='school' && !facts.volunteer) return false
    if(event==='school' && facts.lesson<3){
      if(facts.lesson===1) return false
      if(a?.id===(facts.lesson?'hum':'bean')){a.time?hold():press();plan.go=null}
      else plan.near=facts.lesson?9:1.6
      return false
    }
    const s=ox.state,gap=away(ox.muzzle)
    if(event==='lead' && facts.tally===1){
      plan.go=null
      if(facts.hush && a?.id==='moo' && (facts.counted2?(b.two??=g.clock,g.clock-b.two>.9):will.clumsy && !facts.tries)) press()
      if(!facts.counted2) b.two=null
      return false
    }
    if(event==='lead' && facts.hook===1){
      plan.go=away(s.snag?ox.muzzle:s)>1.9?ox.muzzle:null
      plan.near=1.6
      plan.face={...ox.muzzle,y:1.4}
      plan.interact=a?.id==='unhook' && !ops.spent && (!talking || !!will.clumsy && !facts.late)
      return false
    }
    if(event==='lead' && facts.itch===1){
      plan.go=away(s)>1.7?ox.muzzle:null
      plan.near=1.5
      plan.face={...ox.along(.62),y:1.2}
      plan.interact=a?.id==='scratch' && !ops.spent && (facts.brush===2 || !!will.clumsy)
      return false
    }
    // Beans before the grass, the tune when she has stopped listening.
    const lure=ox.lure,low=s.keen<(lure?.72:.34)
    plan.near=.5
    plan.run=false
    if(event==='lead' && facts.pat===1){
      const far=ox.along(-.2,1.25*ops.lee)
      plan.go=facts.beans>0 && s.keen<.45 && a?.id!=='bean'?ox.along(1.2,.9*ops.lee):far
      plan.near=.45
      plan.face={...ox.muzzle,y:1.2}
      if(a?.id==='bean' && s.keen<.5) press()
      return false
    }
    if(event==='lead' && will.second){
      if(facts.stuck===1 && a?.id==='reach'){hold();plan.go=null;return false}
      if(facts.stuck===1 && !facts.case && ops.goal && ops.label==='Loose canvas') return false
      if(a?.id==='swap'){hold();plan.go=null;plan.face={x:4.7,d:95,y:.3};return false}
      if(ops.said('box') && !facts.box && facts.beans>0 && away({x:4.7,d:95})<6){plan.go={x:4.7,d:95};plan.near=1.4;plan.face={x:4.7,d:95,y:.3};return false}
    }
    // For the case she has to stand in the captain's door.
    const wants=event==='lead' && will.second && ops.wantsHay && !facts.stuck
    if(wants && s.at==='hay'){plan.go=null;return false}
    if(low && !wants && s.at || s.at && !wants || low && !wants && gap<4){
      if(facts.beans>(will.spare??0) && gap<2.4){
        plan.go=null
        plan.face={...ox.muzzle,y:1.2}
        if(a?.id==='bean') press()
        return false
      }
      if(gap>=2.4 && facts.beans>0 && gap<6){plan.go=ox.muzzle;plan.near=1.5;return false}
      if(a?.id==='hum'){hold();plan.go=null}
      return false
    }
    if(gap>4.5 && s.keen<.1){
      if(a?.id==='hum'){hold();plan.go=null}
      return false
    }
    // Wait for her. She is in no hurry.
    if(gap>3.1) plan.go=null
    else if(event==='lead' && s.x<-8) round()
    return false
  }
  if(event==='tracks'){
    const at=signs[facts.sign]
    if(!at){plan.near=1.2;return false}
    // He follows the prints with his eyes. That is what they are there for.
    plan.go=at
    plan.near=1.1
    plan.face={...at,y:.05}
    plan.crouch=away(at)<2.2
    if(will.clumsy && facts.sign===1 && !ops.said('ruts')) Object.assign(plan,{go:{x:6,d:27},face:null,crouch:false})
    return false
  }
  if(event==='ditch'){
    plan.near=.5
    if(will.boots && ops.said('boots') && !facts.boots){
      const at={x:-18.7,d:95.4}
      plan.go=a?.id==='boots'?null:at
      plan.near=1.4
      plan.face={...at,y:.3}
      plan.crouch=true
      if(a?.id==='boots'){hold();plan.go=null}
      return false
    }
    const lamp=ops.who('bank')
    if(away(lamp)<11 && !(will.clumsy && !facts.late)) plan.crouch=true
    if(facts.dip===1) plan.go=null
    if(facts.dip===1 || p.d>97) plan.crouch=true
    return false
  }
  if(event==='lines'){
    plan.near=1.1
    if(facts.lowed && !facts.boy) plan.go=null
    const first=facts.boy && will.tie && !facts.tied?['tie',ops.who('farm'),.7]:
      facts.boy && will.free && facts.held && !facts.freed?['free',ops.who('namil'),.6]:null
    if(first){
      const [id,at,y]=first
      plan.go=a?.id===id?null:{x:at.x,d:at.d}
      plan.near=1.3
      plan.face={x:at.x,d:at.d,y}
      if(a?.id===id) hold()
      return false
    }
    if(!(a && a.id!=='tie' && a.id!=='free')) round()
    if(a && !a.why && !['tie','free'].includes(a.id)){
      plan.go=null
      plan.face={x:a.at.x,d:a.at.d,y:1.1}
      a.time?hold():press()
    }
    return false
  }
  if(event==='wake'){
    if(facts.awake && a) press()
    return false
  }
  if(event==='ride'){
    const r=facts.ride
    plan.go=null
    plan.face=null
    if(facts.standing===1){
      if(a && !(a.id==='nose' && !will.nose || a.id==='answer' && (!will.answer || talking))){plan.face={x:a.at.x,d:a.at.d,y:1.5};a.time?hold():press()}
      return false
    }
    if(!will.lean) return false
    const next=hurdles.find(h=>!r.hit.includes(h.s) && h.s>r.s && h.s<r.s+9)
    if(!next) return false
    if(next.r>5){
      plan.crouch=next.s-r.s<3.4
      if(facts.freed && next.s-r.s<4.6 && a?.id==='duck') press()
    }else{
      const want=next.o>0?next.o-next.r-.45:next.o+next.r+.45
      plan.strafe=Math.abs(want-r.o)<.12?0:Math.sign(want-r.o)
    }
    return false
  }
  if(event==='home'){
    if(a){a.time?hold():press();plan.go=null}
    else round()
    return false
  }
  if(a && !a.why && !(a.time && ops.goal && away(ops.goal)>2.9)) a.time?hold():press()
  return g.done
}`
export const act=hands
export function playOx({seed=1,evening='fine',raid=evenings[evening],save,deeds=[],until,reload=false,limit=1500,skill=.55,watch,...choices}={}){
  Math.random=random(seed*977)
  const chapter=chapters[11]
  const run={clock:0,deaths:0,per:{},saves:[],conjured:[],track:[]}
  const think=(0,eval)(hands(choices))
  const make=save=>{
    const g=run.game=new Mission(build(chapter.map,null,chapter.ground),11,(event,data)=>{if(event==='save') run.saves.push(JSON.stringify(data));else run.heard?.(event,data)},save,[])
    if(run.pilot) run.conjured.push(...run.pilot.conjured)
    run.pilot=new Pilot(g,{seed:seed+run.deaths,skill})
    let second=-1
    run.pilot.watch=g=>{
      run.clock+=1/60
      run.per[g.objective?.event]=(run.per[g.objective?.event]||0)+1/60
      if(Math.floor(run.clock)!==second) second=Math.floor(run.clock),run.track.push({x:g.p.x,d:g.p.d})
      watch?.(g,run)
    }
    return g
  }
  let g=make(save??{index:11,stage:0,v:2,deeds,raid}),stage=g.stage
  const over=()=>g.done || until && g.objective?.event===until
  while(!over() && run.clock<limit && run.deaths<8){
    run.pilot.play({fight:false},(g,b)=>think(g,b) || over() || reload && g.stage!==stage,20)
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
  const {evening='fine',step,until,reload,limit=900,...flags}=Object.fromEntries(rest.filter(a=>a.includes('=')).map(a=>a.split('=')))
  const script=[],verbose=rest.includes('v')
  let line,task,hint
  const run=playOx({seed:+seed,evening,until,limit:+limit,reload:!!reload,...Object.fromEntries(Object.entries(flags).map(([k,v])=>[k,+v])),listen:mode==='listen'?1:0,
    save:step?{index:11,v:2,step,stage:0,deeds:[],raid:evenings[evening]}:undefined,watch(g,run){
      const at=run.clock.toFixed(1).padStart(6),now=g.objective?.title+' ['+(g.ops?.label??'')+']'
      if(verbose && now!==task) script.push(at+' >> '+(task=now)+'  '+g.p.x.toFixed(1)+','+g.p.d.toFixed(1))
      if(verbose && g.ops?.hint!==hint && (hint=g.ops?.hint)) script.push(at+'  .. '+hint)
      if(!g.queue[0] || g.queue[0]===line) return
      line=g.queue[0]
      const [who,ko,text]=line.split('|')
      script.push(at+' '+who+' “'+ko+'” '+text)
    }})
  const {game:g}=run
  if(verbose) console.log(script.join('\n'))
  console.log(seed,g.done?'done':'stopped at '+g.objective?.event+' '+g.p.x.toFixed(1)+','+g.p.d.toFixed(1),run.clock.toFixed(0)+' s','late',g.ops.facts.late??0,'falls',g.ops.facts.ride?.falls??0,
    Object.entries(run.per).map(([k,v])=>k+' '+v.toFixed(0)).join(' '),'deeds',[...g.deeds??[]].join(' '),JSON.stringify(g.raid??{}))
  if(run.conjured.length) console.log('  appeared or vanished in view:',run.conjured.map(c=>c.what+' '+c.who+' at '+c.range+' m '+c.at).join('; '))
}
