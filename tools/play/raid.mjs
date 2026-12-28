// Plays The Stolen Orders with the shared Pilot, without a renderer.
//   node tools/play/raid.mjs [wall|yard|carry] [west|east] [seeds] [v]
import {fileURLToPath} from 'node:url'
import {Raid} from '../../src/raid.js'
import {build} from '../../src/world.js'
import {distance,point,random} from '../../src/field.js'
import {Pilot} from './headless.mjs'

// The three ways to get two men off the road, and what the bot does after.
const ways={
  // Work forward along the broken wall and shoot the pickets.
  wall(play){
    play({go:point(7.4,17.2),run:true,near:.5},null,10)
    play({go:point(7.4,17.2),crouch:true,near:.8,fight:'halt'},g=>!g.rescue.unresolved,110)
  },
  // Through the yard, lift the bar on the gate and call them in.
  yard(play){
    play({go:point(-4.7,12.2),run:true,near:.6},null,10)
    play({fight:'halt',face:{x:-5.1,d:19}},g=>!g.find('yard').hp,8)
    play({go:point(-4.25,16.3),near:.5},null,8)
    play({face:{x:-3.4,d:16.4},interact:true},g=>g.things.gate.state!=='barred',4)
    play({go:point(-5,13.4),near:.5,fight:'halt'},g=>!g.rescue.unresolved,90)
  },
  // Run out, take the wounded man by the collar and never fire.
  carry(play){
    play({go:g=>g.rescue.chest,run:true,near:1.2,fight:false},null,12)
    play({go:g=>g.rescue.chest,near:.7,face:g=>({...g.rescue.chest,y:.4}),interact:true,fight:false},g=>g.hauling,6)
    play({go:point(-3,6.6),near:.7,fight:false},g=>!g.rescue.unresolved,30)
  }
}
// Standing room in front of the desk, or wherever the packet has fallen.
const packet=g=>!g.packet?g.p:g.orders.state==='delivered'?point(g.packet.x,g.packet.d-1.1):g.packet
const release=play=>play({tap:[]},()=>true,.1)
const forks={
  west(g,play){
    if(g.captive.state==='free') return
    play({go:g=>g.scout,near:9,run:true,fight:'halt'},g=>g.captive.state==='free',22)
    play({fight:'halt',go:g=>g.scout,near:6},g=>!g.alive.some(a=>distance(a,g.scout)<14&&!a.held),35)
    play({go:g=>g.scout,near:.9,run:true,face:g=>({...g.scout,y:1}),interact:true},g=>g.captive.state==='free',14)
    release(play)
    play({go:g=>g.scout,near:.9,face:g=>({...g.scout,y:1}),interact:true},g=>g.captive.state==='free',5)
  },
  east(g,play){
    if(g.orders.state==='taken') return
    play({go:g=>g.packet||g.runner,near:4,run:true,fight:'halt'},g=>g.packet||g.orders.state==='taken',60)
    play({go:packet,near:.5,run:true,fight:'halt'},null,25)
    release(play)
    play({go:packet,near:.6,face:g=>g.packet&&({...g.packet}),interact:true},g=>g.orders.state==='taken',6)
  }
}
// What the player does about the machine gun: from the side, as soon as they
// are busy with a new strip.
function road(g,play,way){
  const beat=(...names)=>g=>!names.includes(g.road.beat)
  if(g.rescue.unresolved) ways[way]?.(play)
  play({go:point(-3.3,7),near:.6,run:true,fight:'halt',crouch:true},beat('rescue','spite','breath'),60)
  play({fight:'halt',crouch:true},beat('counter'),60)
  if(g.road.beat==='tents'){
    // First whoever has come round, then the rifle, then the gun.
    const busy=g=>g.alive.some(a=>a.side<0 && !a.gun && !a.retreating && distance(a,g.p)<24 && g.field.visible(g.p,a,g.p.y,1.4))
    play({fight:'halt',crouch:true},g=>g.road.beat!=='tents' || !busy(g),16)
    play({tap:'KeyR',crouch:true},g=>!g.reload,3)
    play({go:point(9.4,28.2),near:.8,run:true,fight:'move'},beat('tents'),30)
    play({fight:'halt',crouch:true},beat('tents'),20)
  }
  if(g.road.beat==='turn'){
    play({go:point(-.8,33.5),near:.45,run:true,fight:false},g=>g.gunNear || g.road.beat!=='turn',14)
    play({tap:'KeyE'},g=>g.manning,.4)
  }
  play({fight:'halt'},g=>g.stage>0||g.done,60)
}
// Go to a man on the ground and hold the key until he is bandaged.
function bind(play,a){
  play({go:a,near:1,run:true,fight:'halt'},g=>!a.downed || distance(g.p,a)<1.05,25)
  release(play)
  play({go:a,near:1.05,face:{x:a.x,d:a.d,y:.4},interact:true,fight:false},()=>!a.downed,4)
}
// With help, whatever he is doing waits while somebody near him is bleeding
// and nobody is aiming at him.
const helping=play=>(plan,until,limit=60)=>{
  const skip=new Set()
  const hurt=g=>!g.hauling && g.sinceHit>2 && !g.alive.some(a=>!a.held && a.target===g.p) &&
    g.people.find(a=>a.downed && a.side>0 && a.blood!=null && !skip.has(a) && distance(a,g.p)<24)
  let a
  for(let i=0;i<4;i++){
    a=null
    const done=play(plan,(g,b)=>(until?until(g,b):b.arrived) || !!(a=hurt(g)),limit)
    if(!a || !done) return done
    skip.add(a)
    bind(play,a)
  }
  return play(plan,until,limit)
}
export function act(g,play,{way='wall',side='west'}={}){
  if(g.stage===0) road(g,play,way)
  else if(g.stage===1 && g.road.beat!=='over'){
    play({fight:'halt',crouch:true},g=>g.road.beat==='over',70)
  }else if(g.stage===1){
    for(const go of side==='west'?['west','east']:['east','west']) forks[go](g,play)
  }else if(g.stage===2){
    if(!g.warned){
      play({go:point(-4.2,56.15),near:.35,run:true,fight:'halt'},null,40)
      release(play)
      play({go:point(-4.2,56.15),near:.6,face:{x:-4.8,d:57,y:1.5},interact:true},g=>g.warned,5)
    }
    const down=g=>g.mentor?.downed,back=g.beats.has('field')
    play({go:back?point(1.9,32.3):point(-5.8,53.5),near:1,run:back,fight:'halt',crouch:true},g=>g.stage>2 || g.gunReady || g.manning || !back && g.beats.has('field') || down(g) && g.clock-g.mentor.downedAt>25,60)
    if(g.gunReady && !g.manning){
      play({go:point(-.8,33.5),near:.45,run:true,fight:false},g=>g.gunNear,12)
      play({tap:'KeyE'},g=>g.manning,.4)
    }
    if(g.manning) play({fight:'halt'},g=>g.stage>2 || !g.manning || g.manning.empty,40)
    if(g.stage<3 && down(g)) bind(play,g.mentor)
  }else{
    play({go:point(0,26),near:2,fight:'halt',run:true},null,30)
    play({go:point(2,4),near:2,fight:'halt',run:true},g=>g.done||g.arrivedAt!=null,60)
    play({go:point(2,4),near:2,fight:'halt'},g=>g.done,45)
  }
}

// Play from the start, or from `resume`, through every death to the end.
// Dying rebuilds the raid from its own checkpoint, as the page does.
export function playRaid({way,side,help,back,seed=1,skill=.55,difficulty='resistance',part='whole',resume,carry,lives=8,until,watch,emit=()=>{}}={}){
  Math.random=random(seed*977)
  const field=build(4,null,true)
  const run={deaths:0,kills:0,took:0,clock:0,saves:[],conjured:[],reloads:[],back:[]}
  let last=100
  const make=old=>{
    const args=old?[old.saved.stage??old.stage,old.checkpointTime,old.splits.slice(0,old.stage),old.saved]:[undefined,undefined,undefined,undefined]
    const g=run.game=new Raid(field,(event,data,more)=>{
      if(event==='save') run.saves.push(structuredClone(data))
      emit(event,data,more)
    },...args,old?.part??part)
    if(carry) g.carry=carry
    g.difficulty=difficulty
    run.pilot=new Pilot(g,{seed:seed+run.deaths*50,skill})
    last=g.p.hp
    run.pilot.watch=g=>{
      run.clock+=1/60
      if(g.p.hp<last-1) run.took+=last-g.p.hp
      last=g.p.hp
      watch?.(g,run)
    }
    return g
  }
  let g=resume?make(resume):make()
  for(let guard=0;!g.done && guard<30 && run.deaths<lives && !until?.(g);guard++){
    const play=(...a)=>run.pilot.play(...a)
    // Somebody who lets the others start it.
    if(back) play({fight:false,crouch:true},()=>false,back)
    act(g,help?helping(play):play,{way,side})
    if(g.p.hp>0) continue
    run.deaths++
    run.back.push(g.runTime-g.checkpointTime)
    run.conjured.push(...run.pilot.conjured)
    const asked=g.saved,saved=structuredClone(asked)
    g=make(g)
    // After two deaths from one moment the raid goes back to the one before.
    run.reloads.push({saved:g.saved===asked?saved:saved.before,loaded:g.record()})
  }
  run.conjured.push(...run.pilot.conjured)
  return run
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [,,way='wall',side='west',seeds='3',verbose]=process.argv
  for(let seed=1;seed<=+seeds;seed++){
    const stages=[0,1,2,3].map(()=>({t:0,took:0,aimed:0}))
    const script=[]
    let line,hp=100
    const run=playRaid({way,side,seed,skill:+(process.env.SKILL||.55),difficulty:process.env.DIFF,watch(g){
      const s=stages[Math.min(3,g.stage)]
      s.t+=1/60
      s.aimed+=g.alive.filter(a=>a.target===g.p && !a.held).length/60
      if(g.p.hp<hp-1) s.took+=hp-g.p.hp
      hp=g.p.hp
      if(g.queue[0] && g.queue[0]!==line){
        line=g.queue[0]
        const [who,,text]=line.split('|')
        script.push(g.clock.toFixed(1)+' '+who+' “'+text+'”')
      }
    }})
    console.log(way,side,seed,run.game.done?'done':'stuck at stage '+run.game.stage,run.clock.toFixed(0)+' s','deaths',run.deaths,JSON.stringify(run.game.outcome))
    console.log('  '+stages.map((s,i)=>i+': '+s.t.toFixed(0)+' s, hurt '+s.took.toFixed(0)+', aimed at by '+(s.aimed/s.t).toFixed(1)).join(' | '))
    if(run.conjured.length) console.log('  appeared or vanished in view:',run.conjured.map(c=>c.what+' '+c.who+' at '+c.range+' m').join('; '))
    if(verbose) console.log(script.join('\n'))
  }
}
