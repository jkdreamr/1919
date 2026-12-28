import {way} from '../../src/riverPlaces.js'

// The hands that get four people, a child and a door over the ice. Shared by
// tools/play/ashes.mjs and the browser, so it is a string and knows only what
// is on screen or can be heard: markers, whistles, the lantern and the ice.
// tune: answer the whistle properly. door: ask for the door instead of hauling.
// thrifty: roll no more stones than it takes.
// clumsy: get every new thing wrong once. brave: walk straight at the whistle.
export const usualRiver={tune:1,door:0,clumsy:0,brave:0,thrifty:0,listen:1,rope:1}
export const actRiver=choices=>`(g,b)=>{
  const will=${JSON.stringify({...usualRiver,...choices})},way=${JSON.stringify(way)}
  const {plan}=b,{ops,p}=g,a=g.action,event=g.objective?.event,{facts}=ops
  const away=q=>Math.hypot(p.x-q.x,p.d-q.d),at=i=>({x:way[Math.min(i,way.length-1)][0],d:way[Math.min(i,way.length-1)][1]})
  Object.assign(plan,{interact:false,fight:false,near:1.1,crouch:false,run:will.listen?false:undefined,back:false,face:null,go:ops.goal})
  const press=()=>{if(g.clock-(b.pressed??-1)>.4){b.pressed=g.clock;plan.tap='KeyE'}}
  if(ops.cutting || g.curtain || g.done) return g.done
  const talking=g.queue.length>0
  const waits=talking && !ops.active && ['reeds','pay','rope','parting'].includes(event)
  if(!will.listen && talking && Math.floor(g.clock*3)%2) plan.tap='KeyF'
  if(ops.goal) plan.face=ops.seat?.eyes??{...ops.goal,y:1}
  if(waits && will.listen){plan.go=null;return false}
  // Walk the line itself: always a step and a half further on along it.
  const path=[]
  let s0=0
  for(let i=1;i<way.length;i++){
    const [ax,ad]=way[i-1],[bx,bd]=way[i],n=Math.ceil(Math.hypot(bx-ax,bd-ad)/.25)
    for(let j=0;j<n;j++) path.push({x:ax+(bx-ax)*j/n,d:ad+(bd-ad)*j/n,bend:i-1+j/n})
  }
  path.push({...at(way.length-1),bend:way.length-1})
  path.forEach((q,i)=>{if(away(q)<away(path[s0])) s0=i})
  const follow=(end=99)=>{
    const q=path[Math.min(s0+7,path.length-1)]
    return q.bend>end?at(end):q
  }
  const held=()=>{
    // Stop when it squeaks, and start again when it has gone quiet.
    b.still=ops.strain>(b.still?.03:.3) || !!ops.song?.on && !will.brave && !(will.clumsy && !facts.fell)
    return b.still
  }
  if(event==='reeds' && facts.by===1){
    plan.go=null
    plan.crouch=!(will.clumsy && !b.ducked && g.curtain==null) || !!ops.pool?.near && (b.ducked=1)
    return false
  }
  if(event==='lost'){
    const reach={x:.9,d:62.4},over=q=>path.findIndex(at=>Math.hypot(at.x-q.x,at.d-q.d)<1.3)
    plan.near=.6
    if(held()){plan.go=null;return false}
    if(facts.water===1 && will.rope){
      plan.go=away(reach)<.8?null:p.d>67.6?{x:1,d:66.6}:path[Math.max(s0-7,over(reach))]??reach
      plan.face={x:3.3,d:57.2,y:.2}
      if(a?.id==='throw'){plan.go=null;plan.interact=!ops.spent}
      return false
    }
    if(facts.water===2){
      plan.go=null
      plan.face={x:3.3,d:57.2,y:.2}
      if(a?.id==='pull'){plan.interact=!ops.spent;plan.back=ops.active}
      return false
    }
    if(p.d<69) plan.go=follow()
    if(a?.id==='leave') plan.interact=!ops.spent
    return false
  }
  if(event==='reeds' && a?.id==='answer'){
    plan.go=null
    if(!b.tune){
      if(ops.taps?.length || talking) return false
      const right=will.tune && !(will.clumsy && !facts.tries)
      b.tune=(right?[0,.3,1.05]:[0,.3,.6]).map(t=>g.clock+.5+t)
    }
    if(b.tune.length && g.clock>=b.tune[0]){b.tune.shift();plan.tap='KeyE'}
    if(!b.tune.length) b.tune=null
    return false
  }
  if(event==='rope' && a?.id?.startsWith('wind-')){
    const want=will.clumsy && !facts.badKnots?1:2
    plan.go=null
    plan.interact=!ops.spent
    plan.back=ops.active && (ops.wound??0)>=want
    return false
  }
  if(event==='cross'){
    const near=facts.gone && will.brave && !facts.fell
    plan.near=.35
    plan.go=near?at(6):follow(facts.gone?6:3)
    // Behind him, not beside him.
    const him=ops.who('namil')
    if(!facts.gone && (away(him)<1.7 || p.d>him.d)) plan.go=null
    plan.face=null
    if(!near && held()) plan.go=null
    return false
  }
  if(event==='lamp'){
    plan.near=.35
    plan.face=null
    const care=!(will.clumsy && !facts.lit)
    if(ops.pool && ops.pool.near && care){plan.go=null;plan.crouch=true}
    else plan.go=ops.pool?follow(9):null
    if(held()) plan.go=null
    return false
  }
  if(event==='fallen'){
    const hole={x:5.6,d:45.2}
    if(facts.hole!==1){plan.go=null;return false}
    plan.crouch=!(will.clumsy && !facts.fell) && away(hole)<7
    if(will.door && !facts.way){
      const old=ops.who('oldman')
      plan.go=old
      plan.near=1.3
      plan.face={...old,y:1}
      if(a?.id==='door') press()
      return false
    }
    if(will.door){
      const s=facts.slid??0,to={x:3.15+1.55*s,d:45+.2*s}
      plan.go=to
      plan.near=1.7
      plan.face={...to,y:.2}
      if(a?.id==='push'){plan.interact=true;plan.go=null}
      return false
    }
    plan.go=hole
    plan.near=3.3
    plan.face={...hole,y:.2}
    if(a?.id==='haul'){plan.go=null;plan.interact=!ops.spent;plan.back=ops.active}
    return false
  }
  if(event==='sounding'){
    // Roll one every few steps, listen, and then go where it knocked.
    plan.near=.35
    plan.face=null
    const lost=will.brave && !facts.guessed
    plan.go=!facts.bagged?null:lost?{x:-6,d:76}:p.d>67.6?{x:.6,d:71.4}:follow()
    if(ops.stone) plan.go=null
    else if(facts.bagged && !lost && p.d<66 && !(s0-(b.rolled??-99)<(will.thrifty?20:12))){
      const to=path[Math.min(s0+12,path.length-1)],turn=Math.atan2(to.x-p.x,to.d-p.d)-p.yaw
      plan.go=null
      plan.face={x:to.x,d:to.d,y:1}
      if(a?.id==='roll' && Math.cos(turn)>.985){
        press()
        b.rolled=s0
      }
    }
    return false
  }
  if(!a || a.why || ops.goal && away(ops.goal)>2.9) return false
  if(a.time) plan.interact=!ops.spent
  else press()
  return g.done
}`
