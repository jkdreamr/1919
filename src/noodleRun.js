import {bearing,clamp,distance,point} from './field.js'
import {play} from './cues.js'
import {B,C,D,G,J,K,L,M,P} from './noodleGuests.js'
import {engage,quiet,stallUp,wait} from './noodleCast.js'

// Ok-bun has the day and four hours to walk, and there is a policeman at the
// gate who has just seen who she was talking to. Whoever goes up the hill now
// takes him along. So they go the other way: once round the town, down the
// street and into the carters’ yard, with everybody after them.
//
// The police run where the player ran, step for step. What slows him slows them,
// and whatever he pulls down behind him is in their way and not in his.

// ---- The way ------------------------------------------------------------------
const back=[[20.4,56.5],[20.4,60.9],[15.6,61.3],[8,60.4],[2.4,59.4],[-1.4,59],[-6.6,58.4],[-12.2,56.2],[-15.2,51.4],[-15.6,46.6],[-15,41.4],[-12.8,39.3],[-5.8,39.15],[-2.6,37],[-.4,31],[-.6,26],[.2,21]]
export const ways={
  // Behind the houses, over the wall and under the quilts.
  lane:[...back,[3.6,18.1],[8.2,17.8],[10.6,17.8],[13.6,17.4],[15.2,13.4],[15.2,8],[14.8,-2.8],[12,-4.9],[3.6,-4.9],[-3.4,-6.2],[-6.8,-6],[-8.5,-4.9]],
  // Straight on, past the man with his arms out.
  street:[...back,[.6,16],[1.4,10],[1.6,2],[-.2,-4],[-3.4,-6.2],[-6.8,-6],[-8.5,-4.9]]
}
const measure=way=>{
  let s=0
  return way.map(([x,d],i)=>({x,d,s:s+=i?Math.hypot(x-way[i-1][0],d-way[i-1][1]):0}))
}
const lines=Object.fromEntries(Object.entries(ways).map(([id,way])=>[id,measure(way)]))
const place=(line,s)=>{
  let i=1
  while(i<line.length-1 && line[i].s<s) i++
  const a=line[i-1],b=line[i],k=clamp((s-a.s)/(b.s-a.s||1),0,1)
  return {x:a.x+(b.x-a.x)*k,d:a.d+(b.d-a.d)*k,yaw:Math.atan2(b.x-a.x,b.d-a.d)}
}
// How far along he is. He may cut a corner, but he is never a lap ahead.
const along=(line,p,from)=>{
  let best=from,least=Infinity
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i]
    if(b.s<from-6 || a.s>from+9) continue
    const w=b.s-a.s||1,k=clamp(((p.x-a.x)*(b.x-a.x)+(p.d-a.d)*(b.d-a.d))/(w*w),0,1)
    const gap=Math.hypot(a.x+(b.x-a.x)*k-p.x,a.d+(b.d-a.d)*k-p.d)
    if(gap<least-.01) least=gap,best=a.s+w*k
  }
  return best
}

// ---- What stands in it -----------------------------------------------------------
// Low walls to go over: along x or along d.
export const walls=[{x:.5,d:59.4,w:.42,l:7.6},{x:9.4,d:17.95,w:.42,l:2.1}]
// Quilts on a rope to go under: from a to b along x.
export const quilts=[{a:-18.6,b:-13.05,d:46.6},{a:13.3,b:17.9,d:10.6}]
// Things that come down when somebody pulls at them, and where.
export const stacks=[
  {id:'alley',x:-5.35,d:40.05,to:[-5.7,39],look:'crates',label:'Pull the crates down'},
  {id:'corner',x:4.35,d:19.75,to:[4.5,18.3],look:'crates',label:'Pull the crates down'},
  {id:'store',x:-3.6,d:7.3,to:[-1.4,6.6],look:'crates',label:'Tip the baskets over'},
  {id:'yard',x:-5.7,d:-9.1,to:[-5.1,-6.1],look:'barrow',label:'Let the handcart go'}
]
const beam={d:26.8,length:5.6}
export const wain=point(-10.2,-3.2)
const under={x:wain.x+.15,d:wain.d-.35,eye:.4,fixed:true,face:point(-5.2,-6.2)}
const starts=[
  {at:[17.2,63.8,-1.7],way:'lane',s:4.4},
  {at:[-14.2,40.4,2.2],way:'lane',s:null},
  {at:[-.4,23.4,Math.PI],way:'lane',s:null}
]
for(const start of starts) start.s=along(lines.lane,point(start.at[0],start.at[1]),start.s??(start===starts[1]?62:82))

// The bed is off the ground, but nobody walks through the wheels.
export function runThings(ops){ops.put('wain','table',wain.x,wain.d,{look:'stall',w:2.1,l:3.1,h:1.3})}
// What stands about the town all day. Every new scene clears the ground first.
export function litter(ops){
  if(ops.decor.has('wain')) return
  for(const s of stacks) if(!ops.decor.has('stack-'+s.id) && !ops.facts.pulled?.[s.id]) ops.prop('stack-'+s.id,s.look,s.x,s.d,{yaw:s.id==='yard'?0:.2})
  ops.prop('wain','wain',wain.x,wain.d,{yaw:.12})
  for(const [i,q] of quilts.entries()) ops.prop('quilts'+i,'quilts',(q.a+q.b)/2,q.d,{long:(q.b-q.a)/5})
}

const pace={story:4.55,resistance:5.1,veteran:5.45}
const grip={story:4.2,resistance:3,veteran:2.3}
const level=(table,game)=>table[game.difficulty]??table.resistance
const turn=(a,yaw,dt,rate=9)=>{a.yaw+=clamp(Math.atan2(Math.sin(yaw-a.yaw),Math.cos(yaw-a.yaw)),-dt*rate,dt*rate)}
const free=a=>Object.assign(a,{path:null,dest:null,still:null,pose:null,holding:null,seated:false,eating:false,lift:0,leaving:false,fright:null,easyUntil:Infinity})

class Run {
  constructor(ops,leg){
    const {p}=ops,start=starts[leg]
    this.ops=ops
    this.way='lane'
    this.s=start.s
    this.lee=this.s+2.4
    // The way he came, for whoever starts behind him.
    this.trail=[]
    this.length=0
    for(let s=Math.max(0,this.s-16);s<this.s-.3;s+=.5) this.mark(place(lines.lane,s))
    this.mark(p)
    this.pack=new Map()
    this.traps=[]
    this.timber=leg>1?{x:3.2,done:1}:{x:-3.4}
  }
  mark(p,how={}){
    const last=this.trail.at(-1)
    if(last) this.length+=Math.hypot(p.x-last.x,p.d-last.d)
    this.trail.push({x:p.x,d:p.d,s:this.length,...how})
  }
  at(s){
    const {trail}=this
    let i=trail.length-1
    while(i>1 && trail[i-1].s>s) i--
    const b=trail[i],a=trail[Math.max(0,i-1)],k=clamp((s-a.s)/(b.s-a.s||1),0,1)
    return {x:a.x+(b.x-a.x)*k,d:a.d+(b.d-a.d)*k,yaw:Math.atan2(b.x-a.x,b.d-a.d),over:b.over,under:b.under}
  }
  join(id,s){
    const a=this.ops.who(id)
    if(!a || this.pack.has(id)) return
    free(a)
    a.hidden=false
    this.pack.set(id,{id,a,s,mode:s===undefined?'join':'run',side:(this.pack.size%3-1)*.42,t:0})
  }
  get nearest(){return Math.min(99,...[...this.pack.values()].filter(m=>m.mode==='run').map(m=>this.length-m.s))}
  trap(x,d,r=1.5,men=2){this.traps.push({x,d,r,men})}
  fell(m,t=2.5){
    const {game}=this.ops
    m.mode='fall'
    m.t=t
    m.s=Math.max(m.s-.4,0)
    game.emit('fall',m.a)
  }
  move(dt){
    const {ops}=this,{p,game}=ops
    const last=this.trail.at(-1)
    if(Math.hypot(p.x-last.x,p.d-last.d)>.45) this.mark(p,{over:!!game.vault,under:p.crouch>.6})
    const base=level(pace,game)
    let ahead=null
    for(const m of [...this.pack.values()].sort((a,b)=>(b.s??-1)-(a.s??-1))){
      const {a}=m
      m.t-=dt
      if(m.mode==='fall'){
        // Down, and up again with his cap on back to front.
        a.down=m.t>.9?Math.min(.9,(a.down||0)+dt*3.4):Math.max(0,(a.down||0)-dt*1.4)
        a.walk=0
        if(m.t<0 && !a.down) m.mode='run'
        continue
      }
      a.down=0
      if(m.mode==='hold') continue
      if(m.mode==='join'){
        const to=this.at(Math.max(0,this.length-3.2)),near=this.trail.findLast(t=>t.s>this.length-30 && t.s<this.length-1.6 && distance(a,t)<1.1)
        if(near){
          m.mode='run'
          m.s=near.s
        }else{
          game.walk(a,to,5.9,dt)
          continue
        }
      }
      const gap=this.length-m.s
      let v=base+clamp((gap-5.4)*.2,-.5,gap>13?2.3:1.1)
      const step=this.at(m.s+.3)
      if(step.over) v=Math.min(v,1.5)
      else if(step.under) v=Math.min(v,2.6)
      // One behind the other, and nobody through anybody.
      if(ahead!==null && ahead-m.s<1.15) v=Math.min(v,base-1.4)
      if(this.held && gap<3.4) v=0
      if(m.t>0) v*=.4
      m.s=Math.min(this.length,m.s+Math.max(0,v)*dt)
      ahead=m.s
      const at=this.at(m.s),side=step.over||step.under?0:m.side
      let x=at.x+Math.cos(at.yaw)*side,d=at.d-Math.sin(at.yaw)*side
      if(!ops.field.open(x,d,.3)) x=at.x,d=at.d
      // Off his line by a hand’s breadth at a time.
      const far=Math.hypot(x-a.x,d-a.d),most=Math.max(v,2.2)*1.35*dt,k=far>most?most/far:1
      a.x+=(x-a.x)*k
      a.d+=(d-a.d)*k
      a.lift=(a.lift??0)+((at.over?.62:0)-(a.lift??0))*(1-Math.exp(-dt*12))
      a.walk=v>.3?1:0
      turn(a,at.yaw,dt)
      const trap=this.traps.find(t=>t.men>0 && distance(a,t)<t.r)
      if(trap){
        trap.men--
        this.fell(m)
      }
    }
  }
}

// Quilts stop nobody. They only want to know him better.
function cloth(ops,dt){
  const {p,facts,game}=ops,was=ops.wasD??p.d
  ops.wasD=p.d
  ops.tangled=Math.max(0,(ops.tangled??0)-dt)
  for(const q of quilts){
    if(p.x<q.a || p.x>q.b || (was-q.d)*(p.d-q.d)>0 || was===p.d) continue
    game.emit('cloth',p)
    if(p.crouch>.45 || p.slide) facts.slid=(facts.slid??0)+1
    else{
      ops.tangled=1
      ops.chat('tangled',[D('밑으로 가야지, 밑으로!','Under it! You go under it!')])
    }
  }
}
// Two men and one long timber, in nobody’s way until this minute.
function carriers(ops,dt){
  const {run,p,game}=ops,t=run.timber,front=ops.who('porter'),rear=ops.who('shopman')
  if(!front || !rear) return
  // They wait in the gap between two houses until somebody is in a hurry.
  if(!t.set){
    t.set=1
    for(const [a,x] of [[front,t.x],[rear,t.x-beam.length+.4]]){
      free(a)
      engage(ops,a.key)
      Object.assign(a,{x,d:beam.d+.21,yaw:Math.PI/2,walk:0,pose:'shoulder'})
    }
  }
  const moving=!t.done && run.s>56
  if(moving) t.x=Math.min(3.2,t.x+dt*1.65)
  if(t.x>=3.2) t.done=1
  for(const [a,x] of [[front,t.x],[rear,t.x-beam.length+.4]]) Object.assign(a,{x,d:beam.d+.21,yaw:Math.PI/2,walk:moving?1:0,path:null,still:null,pose:t.dipped?null:'shoulder'})
  // On their shoulders, until it slips.
  const fallen=t.dipped?ops.clock-t.dipped:0,dip=Math.max(.11,1.5-4.9*fallen*fallen)
  ops.prop('timber','timber',t.x-beam.length/2+.2,beam.d,{y:dip})
  // He has to go under it, or round the front of it.
  const from=t.x-beam.length,low=p.crouch>.45 || p.slide || game.vault
  if(p.x>from && p.x<t.x+.3 && !low && Math.abs(p.d-beam.d)<.42){
    const side=(ops.timberSide??1)
    p.d=beam.d+side*.42
    if(ops.clock-(ops.bumped??-9)>1){
      ops.bumped=ops.clock
      p.landing=1
      p.speed=0
      game.emit('wood',p)
    }
  }else if(Math.abs(p.d-beam.d)>.42) ops.timberSide=Math.sign(p.d-beam.d)
  if(p.d<beam.d-.8 && !t.passed){
    t.passed=1
    ops.talk([line('Porter')('아이고, 나리들! 이게 왜 이리 무겁지!','Oh dear, officers! This is so heavy!')],true)
  }
  // The end of it comes down just when somebody in uniform wants to go by.
  if(t.passed && !t.dipped && run.nearest<99 && [...run.pack.values()].some(m=>m.a.d<beam.d+2.2 && Math.abs(m.a.x)<5)){
    t.dipped=ops.clock
    run.trap(p.x,beam.d,3.4,2)
    game.emit('slam',point(0,beam.d))
  }
}
const line=name=>(ko,en)=>name+'|'+ko+'|'+en
const shouts=[C('待て!','Stop!'),C('そっちだ!','That way!'),C('逃がすな!','Don’t let him get away!'),C('止まれ!','Halt!')]

export const chase={
  enter(ops){
    const {facts}=ops
    facts.leg=0
    facts.pulled={}
    facts.lost=0
    const ok=ops.who('okbun')
    if(ok && !ok.path?.length && !ok.hidden) ops.send(ok,[[22,70],[27,84],[33,97],[38,112]],3.4)
    if(ok) ok.leaving=true
  },
  resume(ops){
    stallUp(ops)
    begin(ops)
  },
  update(ops,dt){
    const {facts,p,game,run}=ops
    if(facts.below) return beneath(ops,dt)
    if(ops.sunk){
      // Fair is fair: from the last corner, with everybody where they were.
      if(!ops.black) return false
      ops.sunk=0
      const [x,d,yaw]=starts[facts.leg].at
      Object.assign(p,{x,d,yaw,pitch:0,speed:0,sprint:0,slide:0,crouch:0,jump:0,vy:0})
      begin(ops)
      ops.unveil()
      return false
    }
    const line=lines[run.way]
    run.s=Math.max(run.s,along(line,p,run.s))
    // Past the corner he has made up his mind.
    if(p.d<17.2 && p.d>9 && p.x<4.6 && run.s>80) run.way='street'
    else if(p.x>4.9 && p.d<20 && p.d>16) run.way='lane'
    cloth(ops,dt)
    carriers(ops,dt)
    helpers(ops,dt)
    blocker(ops,dt)
    run.move(dt)
    guide(ops,dt)
    pulls(ops)
    if(grabbed(ops,dt)) return false
    ops.burden=ops.tangled>0?.34:undefined
    if(!ops.burden) game.burden=1
    noise(ops,dt)
    // Two more come out of the front of the post when they have gone round through it.
    if(run.s>70 && !facts.round){
      facts.round=1
      for(const [i,id] of ['mess0','sarge'].entries()){
        const a=ops.who(id)
        free(a)
        Object.assign(a,point(8.6+i*.9,39.95),{yaw:-Math.PI/2,hidden:false})
        run.join(id)
      }
      ops.talk([M('表だ!表へ回れ!','The front! Round to the front!')],true)
    }
    if(facts.leg===0 && run.s>starts[1].s-1.5) facts.leg=1,ops.save()
    if(facts.leg===1 && run.s>starts[2].s-1) facts.leg=2,ops.save()
    // The next corner he has to get to.
    const goal=lines[run.way].find(q=>q.s>run.s+6)??line.at(-1)
    const next=nextUp(ops)
    ops.aim(run.s>line.at(-1).s-13?wain:goal,'','Lead the police away from Ok-bun',next)
    if(p.x<-6 && p.d<-1 && p.d>-10.4) return yard(ops,dt)
    return false
  },
  leave(ops){
    for(const b of ops.thing('wain').blocks) b.destroyed=false
    ops.field.grid.clear()
    ops.laid=0
    ops.burden=undefined
    ops.game.burden=1
    ops.seat=null
    ops.run=null
    for(const id of ['timber']) ops.unprop(id)
  },
  skip(ops){Object.assign(ops.facts,{below:1})}
}

function begin(ops){
  const {facts,p,game}=ops,{leg}=facts
  ops.grabbed=null
  ops.wasD=p.d
  ops.tangled=0
  ops.laid=0
  facts.round=leg>1?1:0
  const run=ops.run=new Run(ops,leg)
  if(facts.below){
    ops.seat={...under}
    return
  }
  const men=['mess1','mess2',...facts.count>1?['tele']:[],...leg>1?['mess0','sarge']:[]]
  for(const [i,id] of men.entries()){
    const a=ops.who(id)
    if(leg===0){
      // They are in the yard already, and the gate is open.
      if(!a.hidden && a.d>50 && a.d<61) run.join(id)
      else{
        Object.assign(a,point(20.2+i*.7,54.6-i*1.6))
        run.join(id)
      }
    }else{
      const s=Math.max(0,run.length-6.5-i*1.7)
      run.join(id,s)
      Object.assign(a,run.at(s))
    }
  }
  for(const id of ['mess0','sarge']) if(leg<2) Object.assign(ops.who(id),{hidden:true,path:null})
  if(ops.who('taesik')) ops.who('taesik').path=null
  const cop=ops.who('cop')
  free(cop)
  engage(ops,'cop')
  Object.assign(cop,point(.6,11.6),{yaw:0,hidden:false,down:0})
  facts.passed=0
  const lee=ops.who('lee')
  free(lee)
  Object.assign(lee,place(lines.lane,run.lee))
  // Whoever has a part in this is where the part is.
  const {pitch}=facts
  if(pitch==='well' && leg<2) free(ops.who('washer')),Object.assign(ops.who('washer'),point(-3.4,20.6)),wait(ops,'washer',-3.4,20.6,'player',{pose:'hold',holding:'jacket'}),engage(ops,'washer')
  if(pitch==='window' && leg<2) free(ops.who('pyo')),Object.assign(ops.who('pyo'),point(-1.2,38.8)),wait(ops,'pyo',-3.2,36.2,'player',{pose:'hold',holding:'jar'}),engage(ops,'pyo')
  if(facts.kids && leg<1) for(const [i,id] of ['jeom','bau'].entries()){
    const a=ops.who(id)
    free(a)
    engage(ops,id)
    Object.assign(a,point(-5.2-i*.9,42.2),{hidden:false})
  }
  for(const s of stacks) if(s.id==='yard' || !facts.pulled?.[s.id]) ops.prop('stack-'+s.id,s.look,s.x,s.d,{y:0,roll:0,hidden:false})
  if(leg===0) ops.once('seen',[C('いたぞ!あの男だ!','There he is! That’s the man!'),
    D('산으로 올라가면 옥분이까지 잡혀!','If we go up the hill, they’ll catch Ok-bun too!'),
    J('그럼 우리를 쫓아오게 하자. 시내로!','Then we’ll make them chase us. Through the town!')])
  game.emit('whistle')
  game.emit('combat',true)
}

// What his legs should do next, in as few words as it can be shouted.
function nextUp(ops){
  const {p,run}=ops
  const near=(x,d,r)=>Math.hypot(p.x-x,p.d-d)<r
  if(ops.grabbed) return 'Hold E and step back'
  if(run.s<48 && near(walls[0].x,p.d,6) && p.x>walls[0].x) return 'Space to go over'
  if(run.way==='lane' && near(walls[1].x,walls[1].d,5.5) && p.x<walls[1].x) return 'Space to go over'
  for(const q of quilts) if(p.x>q.a-1 && p.x<q.b+1 && p.d>q.d && p.d<q.d+6.5) return 'C to slide under'
  const t=run.timber
  if(t.set && p.d>beam.d && p.d<beam.d+7 && p.x<t.x) return 'C to slide under'
  return run.s<20?'Shift to run':''
}

// Dong-wook knows every back door in this town, for reasons he won’t go into.
function guide(ops,dt){
  const {run,p,game}=ops,a=ops.who('lee'),line=lines[run.way],lead=3.2
  if(!a) return
  const want=run.s+lead,v=clamp(5.3+(want-run.lee)*1.1,0,6.6)
  run.lee=Math.min(line.at(-1).s-.4,run.lee+v*dt)
  const at=place(line,run.lee),far=Math.hypot(at.x-a.x,at.d-a.d),most=7.4*dt,k=far>most?most/far:1
  // Not through him, but past his shoulder.
  a.x+=(at.x-a.x)*k
  a.d+=(at.d-a.d)*k
  a.walk=v>.4?1:0
  if(v>.4) turn(a,at.yaw,dt)
  else turn(a,bearing(a,p),dt,4)
  const over=walls.some(w=>Math.abs(a.x-w.x)<.75 && Math.abs(a.d-w.d)<w.l/2)
  const low=quilts.some(q=>a.x>q.a && a.x<q.b && Math.abs(a.d-q.d)<1) || run.timber.set && Math.abs(a.d-beam.d)<1 && a.x<run.timber.x
  a.lift=(a.lift??0)+((over?.66:0)-(a.lift??0))*(1-Math.exp(-dt*13))
  a.pose=low?'dash':null
  // Where there is a man with his arms out, there is also a side street.
  if(run.s>starts[2].s-7 && run.way==='lane' && !ops.facts.passed) ops.once('turnoff',[D('앞에 순사! 왼쪽 골목으로!','Policeman ahead! Left, down the alley!')])
}

// The beat policeman, in the middle of the only street there is.
function blocker(ops,dt){
  const {run,p,game,facts}=ops,a=ops.who('cop')
  if(facts.passed || run.pack.has('cop')) return
  if(run.s<starts[2].s-16) return
  if(run.way==='lane' && p.x>6){
    facts.passed=1
    return run.join('cop')
  }
  const gap=distance(a,p)
  a.pose=gap>2.4?'announce':null
  if(gap<13){
    // Whoever cooked for him properly gets half a second for it.
    const guest=facts.serve?.find(g=>g.id==='cop'),fond=guest && !guest.flaw
    ops.once('arms',fond?[C('……そば屋?','…The noodle man?')]:[C('止まれ!','Halt!')])
    if(!(fond && ops.elapsed('fond',dt)<1.4)){
      const x=clamp(p.x,-3.4,3.8)-a.x,step=Math.min(Math.abs(x),dt*level({story:1.7,resistance:2.4,veteran:3},game))
      a.x+=Math.sign(x)*step
      a.walk=step>.004?1:0
    }
    turn(a,bearing(a,p),dt,6)
    if(gap<1.2 && !ops.grabbed){
      facts.passed=1
      run.join('cop',run.length)
      return seize(ops,'cop')
    }
  }
  if(p.d<a.d-1.2){
    facts.passed=1
    run.join('cop',Math.max(0,run.length-2.6))
    run.pack.get('cop').t=.8
  }
}

function pulls(ops){
  const {facts,run,p,game}=ops
  for(const s of stacks){
    if(facts.pulled[s.id]){
      const age=ops.clock-(ops.fall?.[s.id]??-9),k=clamp(age/.55,0,1),e=k*k
      if(s.id==='yard') ops.prop('stack-yard',s.look,s.x+(s.to[0]-s.x)*e,s.d+(s.to[1]-s.d)*e,{roll:.5*Math.max(0,k-.8)*5*.4})
      else ops.prop('stack-'+s.id,k<1?s.look:'strewn',s.x+(s.to[0]-s.x)*e,s.d+(s.to[1]-s.d)*e,{roll:k<1?(s.to[0]>s.x?-1:1)*1.2*e:0})
      continue
    }
    if(!ops.offer('pull-'+s.id,point(s.x,s.d),s.label,{reach:2.7,front:-.75,height:1,cost:-2})) continue
    facts.pulled[s.id]=1
    ;(ops.fall??={})[s.id]=ops.clock
    game.emit(s.id==='yard'?'wheel':'splinter',point(s.x,s.d))
    game.emit('slam',point(...s.to))
    run.trap(...s.to,s.id==='yard'?3:1.7,s.id==='yard'?4:2)
    facts.felled=(facts.felled??0)+1
  }
}

// Everybody who had a bowl this morning, and one old woman who had two.
function helpers(ops,dt){
  const {facts,run,game,p}=ops
  const behind=(x,d,r)=>[...run.pack.values()].some(m=>m.mode==='run' && Math.hypot(m.a.x-x,m.a.d-d)<r)
  // The two children have been waiting behind the corner for something like this.
  if(facts.kids && !facts.rope && run.s>starts[1].s+3){
    if(p.x>-9.5) ops.once('kids',[G('아저씨, 뛰어요!','Run, mister!')])
    if(p.x>-6.4 && run.s>starts[1].s+6){
      facts.rope=1
      for(const [i,id] of ['jeom','bau'].entries()) free(ops.who(id)),ops.send(ops.who(id),[[-4.6,40.9-i*.5],[-3.6,43+i]],3.4)
      run.trap(-7.4,39.1,1.6,1)
      ops.said('beans')||game.emit('pottery',point(-6.6,39.6))
    }
  }
  if(facts.pitch==='well' && !facts.wrung && run.s>starts[2].s-8){
    const a=ops.who('washer')
    if(p.d<21.6 && behind(a.x+2,21.4,4.2)){
      facts.wrung=1
      a.pose=null
      game.emit('cloth',a)
      game.emit('slosh',a)
      run.trap(p.d<21?.2:-1,21,3.2,2)
      ops.talk([L('어머, 내 빨래!','Oh no, my washing!')],true)
    }
  }
  if(facts.pitch==='window' && !facts.spilled && run.s>starts[1].s+13){
    const a=ops.who('pyo')
    if(behind(-2.6,37,3.6)){
      facts.spilled=1
      a.pose=null
      game.emit('pottery',a)
      run.trap(-1.8,36.4,2.6,2)
      ops.talk([P('아이고, 내 물통!','Oh no, my bucket!')],true)
    }
  }
  const granny=ops.who('bong')
  if(run.way==='street' && granny && !facts.stick && p.d<1.8){
    if(p.d<1) ops.once('cane',[B('총각, 뛰어!','Run, boy!')])
    if(behind(2.6,1,2.6)){
      facts.stick=1
      run.trap(1.8,.9,2.8,2)
      ops.talk([B('아이고, 내 지팡이!','Oh! My poor old stick!')],true)
    }
  }
}

function seize(ops,id){
  const {run,game,facts}=ops,m=run.pack.get(id)
  ops.grabbed={id,t:0}
  run.held=id
  m.mode='hold'
  facts.grabs=(facts.grabs??0)+1
  game.emit('cloth',m.a)
  ops.talk([C('捕まえた!','Got you!')],true)
}
function grabbed(ops,dt){
  const {run,p,game}=ops
  if(!ops.grabbed){
    // He can’t lay a hand on somebody who is in the air or on the ground.
    if(game.vault || p.slide || ops.clock<(ops.slippery??0)) return false
    for(const m of run.pack.values()) if(m.mode==='run' && run.length-m.s<1.25 && distance(m.a,p)<1.25){
      seize(ops,m.id)
      break
    }
    if(!ops.grabbed) return false
  }
  const g=ops.grabbed,m=run.pack.get(g.id),{a}=m
  g.t+=dt
  ops.burden=.12
  a.walk=0
  a.lift=0
  turn(a,bearing(a,p),dt,14)
  const gap=distance(a,p)
  if(gap>1){
    const k=Math.min(1,5*dt/gap)
    a.x+=(p.x-a.x)*k*(gap-.95)
    a.d+=(p.d-a.d)*k*(gap-.95)
  }
  ops.aim(a,'','Tear loose before the others get here','Hold E and step back')
  if(ops.offer('tear',a,'Tear loose',{time:.85,pull:true,reach:2.6,front:-1,height:1.2})){
    ops.grabbed=run.held=null
    ops.slippery=ops.clock+1.6
    m.s=Math.max(0,run.length-1.4)
    run.fell(m,3)
    for(const o of run.pack.values()) if(o!==m && o.mode==='run') o.s=Math.max(0,Math.min(o.s,run.length-4)),o.t=1.1
    ops.facts.torn=(ops.facts.torn??0)+1
    game.emit('cloth',a)
    ops.talk([[C('……袖?','…A sleeve?')],[C('また袖か!','Another sleeve!')],[C('服だけだ!','I’ve only got his clothes!')]][Math.min(2,(ops.facts.tears=(ops.facts.tears??0)+1)-1)],true)
    ops.burden=undefined
    game.burden=1
    return false
  }
  if(g.t>level(grip,game)+(ops.holding==='tear'?.6:0)){
    ops.grabbed=run.held=null
    ops.sunk=1
    ops.facts.lost=(ops.facts.lost??0)+1
    ops.burden=undefined
    game.curtain={from:ops.clock,title:'They had him. From the last corner'}
    ops.talk([D('준서야!','Jun-seo!')],true)
  }
  return true
}

function noise(ops,dt){
  const {run,game}=ops
  if(ops.elapsed('whistle',dt)>6.5){
    ops.facts.time.whistle=0
    game.emit('whistle')
    if(!game.queue.length) ops.talk([shouts[(ops.shout=(ops.shout??-1)+1)%shouts.length]])
  }
}

// ---- Under the cart -------------------------------------------------------------
function yard(ops,dt){
  const {p,game,facts,run}=ops
  // Nobody hides in front of somebody who is looking at him.
  const seen=[...run.pack.values()].some(m=>m.mode==='run' && m.a.x<-1.5 && m.a.d<-1.5 && m.a.d>-11.5)
  if(seen && !facts.pulled.yard){
    ops.aim(point(stacks[3].x,stacks[3].d),'Handcart','They can see you. Block the gate','')
    return false
  }
  ops.aim(wain,'Straw cart','Get under the cart','')
  if(seen || !ops.offer('under',point(-9.4,-4.7),'Get under the cart',{reach:2.7,front:-.3,height:.6})) return false
  facts.below=1
  ops.seat={...under}
  Object.assign(p,{speed:0,sprint:0,crouch:0,slide:0})
  p.yaw=bearing(under,under.face)
  p.pitch=.02
  game.emit('cloth',p)
  game.emit('combat',false)
  ops.burden=undefined
  game.burden=1
  facts.time.under=0
  ops.save()
  return false
}
const boots={
  mess1:[[-4.4,-6.4],[-7.4,-5.2],[-8.5,-2.6],[-8.4,-4.6]],
  mess2:[[-4.2,-7],[-6.8,-8],[-7.6,-7]],
  cop:[[-3.4,-6],[1.2,-9.6]],
  mess0:[[-3.2,-7.2],[-1.4,-10]],
  sarge:[[-3,-5.4],[-3.9,-6.2]]
}
function beneath(ops,dt){
  const {facts,p,game}=ops,lee=ops.who('lee')
  ops.seat??={...under}
  const men=['mess1','mess2','cop','mess0','sarge'].map(id=>ops.who(id))
  if(!ops.laid){
    ops.laid=1
    for(const b of ops.thing('wain').blocks) b.destroyed=true
    ops.field.grid.clear()
    ops.run=null
    ops.grabbed=null
    ops.unprop('timber')
    free(lee)
    Object.assign(lee,point(wain.x+.9,wain.d+.75),{yaw:2.1})
    wait(ops,'lee',wain.x+.9,wain.d+.75,2.1,{pose:'sleep'})
  }
  if(!facts.boots){
    facts.boots=1
    // Whoever was still a street away comes round the corner of the wall now.
    for(const [i,a] of men.entries()){
      const down=a.down||0
      free(a)
      a.down=down
      a.sent=0
      if(a.x<-6 || a.hidden || distance(a,point(-2,-5))>14) Object.assign(a,point(1.6+i*.9,3.6+i*1.6),{hidden:false,down:0})
    }
    if(facts.kids && facts.pitch!=='gate') for(const [i,id] of ['jeom','bau'].entries()){
      const a=ops.who(id)
      free(a)
      Object.assign(a,point(2.6+i,5+i),{hidden:false})
      ops.send(a,[[-.8+i,-3],[-.9+i*1.1,-9.4]],3.8)
    }
  }
  for(const a of men){
    // The handcart had wheels on all sides of it.
    if(a.down>0) a.down=Math.max(0,a.down-dt*1.3)
    else if(!a.sent) a.sent=1,ops.send(a,boots[a.key],a.key==='mess1'?3:2.6)
  }
  ops.aim(null,'',facts.hushed===undefined && ops.said('ah')?'Keep him quiet':'Lie still','')
  ops.regard={...point(-6.6,-5.4),y:.4}
  if(!play(ops,'under',dt,[
    1.6,
    [C('どこだ!','Where did he go?')],
    1.8,
    [C('荷車の中を見ろ。','Look in the carts.')],
    ops=>!ops.who('mess1').path?.length || ops.elapsed('steps',dt)>7,
    .8,
    ()=>{ops.once('ah',[D('에… 에…','Ah… ah…')])}
  ])) return false
  if(facts.hushed===undefined){
    // There is a great deal of straw, and he has only one nose.
    const t=ops.elapsed('nose',dt)
    if(ops.offer('hush',lee,'Hold his nose',{time:1.5,reach:3,front:-1,height:.4,hands:'lay'})) facts.hushed=1
    else if(t>4.2 && ops.holding!=='hush' || t>7){
      facts.hushed=0
      ops.talk([D('에취!','Achoo!'),C('誰だ!','Who’s there!'),B('에취! 아이고, 이놈의 먼지!','Achoo! Oh, this dreadful dust!')],true)
    }
    return false
  }
  const told=facts.pitch==='gate'?[
    [C('おい!若い男を見たか!','You! Did you see a young man?')],
    .7,
    [K('出南门了。跑得很快。我没问。','Out of the gate. Running fast. I didn’t ask.')]
  ]:facts.kids?[
    [C('おい!若い男を見たか!','You! Did you see a young man?')],
    .7,
    [G('저쪽이요! 저 산으로 갔어요!','That way! Off to those hills!')]
  ]:[
    [C('いません!','Nobody here!')],
    .7,
    [M('門の外だ!急げ!','Outside the gate! Hurry!')]
  ]
  return play(ops,'gone',dt,[
    .8,
    ...told,
    ()=>{
      for(const [i,id] of ['mess1','mess2','cop','mess0','sarge'].entries()) ops.who(id).sent=1,ops.send(ops.who(id),[[-3.4,-6.2-i*.3],[-.2,-9.5],[.2,-16-i],[-3-i,-34]],3.6-i*.1)
      game.emit('whistle')
    },
    4.6,
    [D('…갔냐?','…Are they gone?'),J('…갔어. 옥분이는 벌써 고개를 넘었을 거야.','…They’re gone. Ok-bun must be over the hill by now.')],
    .8,
    [facts.torn?D('소매 값은 누가 주냐?','So who pays for the sleeves?'):D('나 벌레 삼켰다.','I swallowed a bug.')],
    1.2
  ])
}
