import {arrive,inView} from './arrivals.js'
import {house,jars,lastGate,longWall,shopDoor,stand,yardGate} from './backLanes.js'
import {bearing,clamp,distance,point} from './field.js'
import {Guide,Hunt} from './hunt.js'
import {Riders,eye} from './riders.js'
import {bring,line,near,put,send,speaking} from './scenes.js'
import {victim} from './marketStreets.js'

// What happens after the volley. The crowd breaks, the mounted police come
// down the road and nobody has anything in his hands. From here to the washing
// place nobody stands still: out of the road, down the cloth lane, across the
// ox market under the horses, through somebody's house, between the jars,
// along a wall, and north with Ok-bun by the sleeve.
//   grannySafe, pinnedOut    whoever was helped out of the road
//   facts.taken              who was caught because of it, or instead of him
const J=line('Jun-seo'),K=line('Min-jae'),O=line('Ok-bun'),P=line('Printer'),G=line('Grandmother')
const V=line('Weaver'),X=line('Woman'),W=line('Old man')
const right=Math.PI/2
const running=['potter','student','cloth','oldman','rice','carter']
const patrolmen=['guard0','guard1','more0','more1','more2','more3','more4','more5']

// --- The people who run with him ------------------------------------------
const free=(ops,id)=>{
  const a=ops.who(id),{facts}=ops
  return a?.hp>0 && !(facts.taken??[]).includes(id) && !(facts.home??[]).includes(id) && !(facts.sheltered??[]).includes(id) && id!==facts.victim
}
const take=(ops,id)=>{(ops.facts.taken??=[]).includes(id) || ops.facts.taken.push(id)}
// Over rails and benches without looking for the way round.
function dash(game,a,to,dt){
  const {field}=game,open=field.visible(a,to,1.1,1.1,.3) && !field.visible(a,to,.1,.1,.339)
  if(!open && !a.lift) return game.walk(a,to,6.7,dt)
  a.waypoint=null
  a.yaw=bearing(a,to)
  a.walk=1
  a.x+=Math.sin(a.yaw)*6.2*dt
  a.d+=Math.cos(a.yaw)*6.2*dt
  const over=field.open(a.x,a.d,.3)?0:.95
  a.lift=over?Math.min(over,(a.lift||0)+dt*7):Math.max(0,(a.lift||0)-dt*5)
}
// The first time it is Min-jae. The second time it is whoever is nearest, and
// that is the end of the day for him.
function helpers(ops){
  const {hunt,game}=ops,{facts}=ops
  hunt.helper=held=>{
    const {n}=held,easy=game.difficulty==='story'
    if(n===1 || easy && n%2){
      held.by='friend'
      const a=ops.who('friend')
      if(distance(a,ops.p)>13){
        const [from]=arrive(game,[point(ops.p.x+6,ops.p.d+6)],{min:7})
        put(ops,'friend',from.x,from.d)
      }
      return true
    }
    if(n>2 && !easy) return false
    held.by=running.find(id=>free(ops,id))
    if(!held.by) return false
    const [from]=arrive(game,[point(ops.p.x-5,ops.p.d-5)],{min:7})
    put(ops,held.by,from.x,from.d,0,{hidden:false,seated:false,leaving:false,holding:null})
    return true
  }
  hunt.rescue=(held,dt)=>{
    const a=ops.who(held.by),{m}=held
    a.guided=true
    a.path=a.dest=null
    a.seated=false
    a.duckUntil=0
    if(a.dragging) Object.assign(a.dragging,{draggedBy:null,down:.9}),a.dragging=null
    if(held.t<.55) return false
    // Nobody can get here in time: then it is only a sleeve that tears.
    const alone=distance(a,m.a)>1.05
    if(alone && held.t<(near(ops,a,9)?3.4:2.4)) return void dash(game,a,m.a,dt)
    a.yaw=bearing(a,m.a)
    a.lift=0
    a.pose='snatch'
    held.pull=(held.pull??0)+(alone?1:dt)
    if(!held.said && !alone){
      held.said=true
      game.emit('grasp',a)
      ops.talk(held.by==='friend'?[K('놔! 놓으라고!','Let go! Let go of him!')]:[line(names[held.by])('뛰어! 뒤돌아보지 말고!','Run! Don’t look back!')],true)
    }
    if(held.pull<.5) return false
    a.pose=null
    if(held.by!=='friend') game.damage(ops.p,24,m.a)
    if(held.by!=='friend' && !alone){
      // He has hold of somebody. It isn't Jun-seo any more.
      take(ops,held.by)
      hunt.drop(m.a.key)
      Object.assign(m.a,{still:{x:m.a.x,d:m.a.d,face:held.by},hunting:false,pose:null})
      Object.assign(a,{pose:'yield',still:{x:a.x,d:a.d,face:m.a.key}})
    }
    return true
  }
}
const names={potter:'Potter',cloth:'Cloth seller',oldman:'Old man',student:'Student',rice:'Rice seller',carter:'Carter'}

// They tire a little every time he has to run the same stretch again.
const tries={}
// Whoever is after him stays after him from one scene to the next. Only after
// a reload does everybody have to come round the corner again: then it is true.
function open(ops){
  const {game,facts,hunt}=ops
  ops.guide=ops.mate=null
  game.held=null
  facts.taken??=[]
  facts.sheltered??=[]
  for(const name of ['friend','daughter']) ops.who(name).ahead=false
  Object.assign(ops.who('friend'),{pose:null,seated:false,duckUntil:0,leaving:false,hidden:false,dragging:null})
  if(hunt?.on){
    // Those who are far behind and out of sight have lost him for good.
    for(const m of [...hunt.men]) if(distance(m.a,ops.p)>24 && !inView(game,m.a)) hunt.drop(m.a.key),m.a.hidden=true
    hunt.spots=null
    facts.grabs=Math.min(facts.grabs??0,1)
    return false
  }
  ops.hunt=new Hunt(ops)
  ops.cavalry=new Riders(ops,['rider0','rider1'])
  if(tries.at!==game.step.event) Object.assign(tries,{at:game.step.event,n:0})
  ops.hunt.mercy=Math.min(.9,.3*tries.n++)
  helpers(ops)
  // Whoever got him last time gave him one more chance, and then a fresh start.
  facts.grabs=ops.hunt.mercy?0:Math.min(facts.grabs??0,1)
  return true
}
// All that moves by itself, also in the breath between two scenes.
export function tick(ops,dt){
  if(!ops.hunt?.on || ops.game.curtain?.opens>ops.clock) return
  ops.hunt.update(dt)
  ops.cavalry.update(dt)
  ops.guide?.update(dt)
  ops.mate?.update(dt)
}
export function endChase(ops,exit){
  ops.hunt?.clear(exit)
  ops.hunt?.stop()
  ops.cavalry?.dismiss()
  for(const name of ['friend','daughter']) ops.who(name).ahead=false
  ops.hunt=ops.cavalry=ops.guide=ops.mate=null
}
// An old man who can't see what is coming, a child, somebody's grandmother.
const inTheRoad=[
  {id:'oldman',x:.2,d:26.2,label:'Pull him out of the road',out:[[-3.4,25.8],[-9,25.5],[-12,25.2]],say:[W('뭐야? 뭐가 오는 거야?','What is it? What’s coming?'),J('말이요. 이쪽으로요!','Horses. This way!')]},
  {id:'makdong',x:-1.9,d:23.6,label:'Pull him out of the road',out:[[-4.4,17],[-9.6,16.6]],say:[J('골목으로. 뒤돌아보지 말고.','Into the alley. Don’t look back.')]},
  {id:'granny',x:-1.5,d:29.4,label:'Take her arm',out:[[-4.4,25.6],[-9,25.5]],say:[G('너나 뛰어. 난 길 안다.','You run. I know the way.')]}
]
// Somebody nobody is looking at just now.
const spare=(ops,n)=>patrolmen.filter(name=>{
  const a=ops.who(name)
  return !ops.hunt.men.some(m=>m.a===a) && (a.hidden || distance(a,ops.p)>18 && !inView(ops.game,a)) && !a.still
}).slice(0,n)
// Never more of them than he can keep in his head. Whoever is furthest off and
// can't be seen gives up.
function thin(ops,n){
  const {men}=ops.hunt
  for(const m of [...men].sort((a,b)=>distance(b.a,ops.p)-distance(a.a,ops.p))){
    if(men.length<=n) return
    if(m.state==='held' || inView(ops.game,m.a)) continue
    ops.hunt.drop(m.a.key)
    m.a.hidden=true
  }
}
// Somebody comes round a corner: he is where nobody can see him, then he is on
// his way. The path starts in there.
function enter(ops,path,more,most=2){
  thin(ops,most)
  const [name]=spare(ops,1)
  if(name) ops.hunt.add(name,point(...path[0]),'enter',{path:path.slice(1).map(([x,d])=>point(x,d)),...more})
  return name
}
const lead=(ops,route,how)=>{
  ops.guide=new Guide(ops,'friend',route,how)
  ops.guide.place(ops.who('friend'))
}
// As many as this, wherever they can come from without being seen.
const behind=(ops,spots,state='chase',more)=>{
  const from=arrive(ops.game,spots.map(([x,d])=>point(x,d)),{min:9})
  return spare(ops,spots.length).map((name,i)=>ops.hunt.add(name,from[i],state,more?.(i)))
}
// People from the march, going the same way for the same reason.
function others(ops,list){
  const pool=ops.game.crowd.filter(a=>a.hp>0 && a.hidden && !a.down)
  const from=arrive(ops.game,list.map(({from})=>point(...from)),{min:6})
  for(const [i,{path,pace=4.9}] of list.entries()){
    const a=pool[(i*5+ops.game.stage*3)%pool.length]
    if(!a) continue
    Object.assign(a,from[i],{hidden:false,seated:false,down:0,dest:null,flee:null,away:false,shelter:null,guided:true,fear:1,wave:0})
    ops.send(a,path,pace,{leaving:true,guided:true})
  }
}
// Somebody from the march whom nobody has a name for.
const stray=(ops,role)=>ops.game.crowd.find(a=>a.role===role && a.hp>0 && a.hidden && !a.down && !a.still)
const placed=(ops,a,x,d,yaw,more)=>{
  if(!a || inView(ops.game,point(x,d))) return null
  return Object.assign(a,{x,d,yaw,hidden:false,guided:true,seated:false,down:0,path:null,dest:null,flee:null,shelter:null,leaving:false,away:false,wave:0,fear:1,still:null,pose:null},more)
}
// He gets his basket in and his door shut, and then he hasn't seen anything.
function shopkeeper(ops){
  const {lane}=ops.facts,{p,game}=ops
  if(!lane.shop && p.x>17 && p.d>5){
    ops.keeper=placed(ops,stray(ops,'man'),22.4,-5.4,right,{holding:'basket'})
    lane.shop=1
    ops.set('shopDoor','open')
  }
  const a=ops.keeper
  if(!a || lane.shop>2) return
  if(lane.shop===1 && p.d<4.5) lane.shop=2,ops.send(a,[[24,-6.4],[26.6,-6.5],[28.6,-7.2]],2.5,{guided:true})
  const clear=at=>Math.abs(at.d-shopDoor.d)>1.2 || at.x<shopDoor.x-.9
  if(lane.shop===2 && a.x>shopDoor.x+1 && clear(p) && ops.hunt.men.every(m=>clear(m.a))){
    lane.shop=3
    ops.set('shopDoor','barred')
    game.emit('slam',shopDoor)
    Object.assign(a,{holding:null,leaving:true})
  }
}
// One soldier has somebody already. That is why he isn't looking.
function caught(ops){
  const [name]=spare(ops,1),man=name && placed(ops,stray(ops,'man'),20.1,65.9,-right,{pose:'yield',still:{x:20.1,d:65.9,yaw:-right}})
  if(!man) return
  ops.hunt.drop(name)
  placed(ops,ops.who(name),21.2,65.5,-right,{side:0,hunting:false,still:{x:21.2,d:65.5,yaw:-1.4}})
  ops.captive=[man,ops.who(name)]
}
// A child has sat down in the middle of the road, and somebody who has never
// seen him before gets there first.
function inTime(ops){
  const {cross}=ops.facts,{game}=ops,[child,woman]=ops.rescued??[]
  if(!child) return
  if(cross.child===1 && ops.facts.time.road>.35) cross.child=2,ops.send(woman,[[1.6,78],[.9,74.8]],5.6,{guided:true})
  if(cross.child===2 && distance(woman,child)<1){
    cross.child=3
    game.emit('grasp',child)
    game.emit('panic',child)
    child.duckUntil=0
    for(const [i,a] of [woman,child].entries()) ops.send(a,[[4.6,74.2+.7*i],[9,74.3+.7*i],[21,73.9+.5*i],[22.2,68],[22.3,50]],i?4.7:4.6,{leaving:true,guided:true})
  }
}
// From jar to jar, always with one between him and whoever is looking.
const hides=jars.flatMap(([x,d])=>[[x-1,d],[x+1,d],[x,d-.95],[x,d+.95]].map(([x,d])=>point(x,d)))
function sneak(ops,dt){
  const {field,game,p,hunt,clock}=ops,f=ops.who('friend')
  f.guided=true
  f.path=f.dest=null
  f.duckUntil=clock+.3
  const danger=hunt.men.reduce((best,m)=>!best || distance(m.a,f)<distance(best,f)?m.a:best,null)
  if(!(f.looked>clock)){
    f.looked=clock+.4
    const shown=at=>hunt.men.some(m=>distance(m.a,at)<3 || distance(m.a,at)<15 && field.visible(m.a,at,1.5,.85))
    const cost=at=>Math.abs(distance(at,p)-2.6)+.55*distance(at,yardGate)+.3*distance(at,f)+(shown(at)?7:0)-(at===ops.hide?.9:0)
    ops.hide=distance(p,yardGate)<4?point(41.5,18.9):hides.filter(at=>field.open(at.x,at.d,.36)).reduce((best,at)=>cost(at)<cost(best)?at:best)
  }
  const gap=distance(f,ops.hide)
  if(gap>.22) return game.walk(f,ops.hide,clamp(gap*3,1.4,p.crouch>.5?2.5:4.4),dt)
  f.walk=0
  if(danger) f.yaw+=clamp(Math.atan2(Math.sin(bearing(f,danger)-f.yaw),Math.cos(bearing(f,danger)-f.yaw)),-dt*4,dt*4)
}
// A stall on its last leg. One pull and it is across the lane.
function pullDown(ops){
  const {id}=stand,spec=stand,thing=ops.thing(id),{game,p,hunt}=ops,at=ops.toppling
  if(thing.state==='whole' && at===undefined && ops.offer(id,spec,'Pull it down behind you',{reach:2.5,front:-.75,height:1.2,cost:-1})){
    ops.toppling=ops.clock
    game.emit('creak',spec)
    p.landing=.4
    ops.facts.pulled=(ops.facts.pulled??0)+1
    return
  }
  if(at===undefined || thing.state!=='whole' || ops.clock-at<.32) return
  ops.set(id,'down')
  game.emit('collapse',spec)
  const lies=point(spec.x+spec.dir*1.8,spec.d)
  // Nobody ends up inside it.
  const block=thing.blocks[1]
  if(p.x>block.left-.38 && p.x<block.right+.38 && p.d>block.start-.38 && p.d<block.end+.38){
    const side=Math.sign(p.d-spec.d)||-1
    ops.glide(p.x,side>0?block.end+.45:block.start-.45,.16)
  }
  const f=ops.who('friend')
  if(Math.abs(f.d-spec.d)<1.2 && Math.abs(f.x-lies.x)<2 && ops.guide) ops.guide.hop={from:point(f.x,f.d),to:point(f.x,block.start-.5),t:0,time:.3}
  hunt.tumble(lies,2.3,2.4)
}
const loose=(ops,name)=>Object.assign(ops.who(name),{hidden:false,leaving:false,seated:false,down:0,draggedBy:null,still:null,pose:null})
// Whoever runs with him is with him again after a reload.
const with_=(ops,name,x,d)=>{
  if(distance(ops.who(name),ops.p)<9 && !ops.who(name).hidden) return
  const at=ops.field.nearest(ops.p.x+x,ops.p.d+d)
  put(ops,name,at.x,at.d,ops.p.yaw)
  loose(ops,name)
}
// Somebody who ran this way too, and sat down because he couldn't any more.
const straggler=ops=>{
  const ox=ops.facts.ox??={}
  ox.prey??=['student','cloth','potter'].find(id=>free(ops,id))??null
  if(ox.prey) put(ops,ox.prey,37.4,-26.3,-1.2,{hidden:false,leaving:false,holding:null,pose:null,seated:true,fell:false})
}
const market=at=>at.x>29.5 && at.x<44.8 && at.d>-32.5 && at.d<-3.6
const hunting=r=>Object.assign(r,{mode:'hunt',phase:'round'})

export const chase={
  // --- Out of the road ----------------------------------------------------
  // Two people drag faster than one. While he is somewhere else, Min-jae has
  // the printer to himself.
  trample:{
    truce:true,
    enter(ops){
      const {facts,game}=ops
      Object.assign(facts,{hauled:0,out:0,grabs:0,pulled:0,taken:[],sheltered:[],ox:undefined})
      facts.time.crush=0
      ops.talk([K('준서야! 옥분이 아버지야!','Jun-seo! It’s Ok-bun’s father!')],true)
      victim(ops)
      for(const {id} of inTheRoad) if(!free(ops,id) || ops.who(id).hidden && id!=='oldman') facts.sheltered.push(id)
      if(game.deeds.has('grannySafe') && !facts.sheltered.includes('granny')) facts.sheltered.push('granny')
    },
    resume(ops){
      const {facts,game}=ops,{printer}=game.tags
      open(ops)
      facts.time.crush=Math.min(facts.time.crush??0,2)
      Object.assign(facts,{riders:0,hauled:0,out:0})
      // He lies where he fell. Only a reload has to say where that was.
      const fell=ops.clock<1?point(1.5,20.4):printer
      put(ops,'printer',fell.x,fell.d,2.4,{down:.9,hp:Math.max(printer.hp,20),wound:1,hidden:false,draggedBy:null})
      if(ops.clock<1) put(ops,'friend',.4,24,2.6)
      for(const {id,x,d} of inTheRoad) if(!facts.sheltered.includes(id)){
        const a=loose(ops,id)
        a.guided=a.lost=true
        if(ops.clock<1) put(ops,id,x,d,Math.PI)
        else send(ops,id,[[x,d]],2.6)
      }
      // Bayonets, all the way across, at a walk.
      for(const [i,x] of [-1.9,-.65,.65,1.75].entries()){
        const a=ops.who('guard'+i)
        ops.hunt.add('guard'+i,ops.clock<1?point(x,42+i%2):null,'enter',{path:[[x,36],[x*1.2,26],[x*1.2,14]].filter(([,d])=>d<a.d).map(at=>point(...at)),pace:1.35,line:true})
      }
    },
    update(ops,dt){
      const {facts,game,p,cavalry}=ops,{printer,friend}=game.tags
      const time=ops.elapsed('crush',dt),man=ops.who(victim(ops))
      // They can be heard before anybody sees them.
      if(!facts.riders && time>1.4){
        facts.riders=1
        cavalry.send(0,[[.5,116],[.4,60],[.9,34],[-.2,20],[-.4,-4],[0,-46]],9.4,{away:true})
        cavalry.send(1,[[-1.9,123],[-1.6,62],[-1.7,36],[-2.1,18],[-1.2,-6],[-1.4,-46]],9,{away:true})
      }
      if(facts.riders===1 && time>4.6) facts.riders=2,ops.talk([line('Crowd')('말이다! 비켜! 말 온다!','Horses! Get out of the road! Horses!')],true)
      if(facts.riders===2 && time>25){
        facts.riders=3
        cavalry.send(0,[[0,-46],[.6,-6],[1.4,18],[.6,30],[0,60],[0,120]],9,{away:true})
        cavalry.send(1,[[-1.8,-52],[-1.5,-6],[-.8,18],[-1.6,30],[-1.6,60],[-1.6,120]],8.6,{away:true})
      }
      // Min-jae takes him under the arms and doesn't let go again.
      const way=[[4.2,17.5],[6.6,16.7],[9.6,16.6]],goal=point(...way[Math.min(facts.hauled,2)])
      friend.guided=true
      friend.path=null
      if(!friend.dragging){
        if(distance(friend,printer)>1.15) game.walk(friend,printer,5.2,dt)
        else friend.dragging=printer,printer.draggedBy=friend,printer.down=0,game.emit('grasp',printer)
      }else{
        const {x,d}=friend
        game.walk(friend,goal,ops.pulling?2:.62,dt)
        const gap=distance(friend,printer)
        if(gap>1.02) game.field.move(printer,(friend.x-printer.x)*(gap-1.02)/gap,(friend.d-printer.d)*(gap-1.02)/gap,.2)
        printer.yaw=bearing(friend,printer)
        friend.walk=dt?Math.hypot(friend.x-x,friend.d-d)/dt:0
        if(distance(friend,goal)<.5 && facts.hauled<2) facts.hauled++
      }
      const clear=printer.x>6.4
      const between=friend.dragging?point((friend.x+printer.x)/2,(friend.d+printer.d)/2):printer
      ops.offer('pull',between,'Pull him out of the road',{time:90,reach:2.6,front:ops.pulling?-1:-.2,height:.6,hands:'assist',cost:.6})
      ops.pulling=!!friend.dragging && ops.holding==='pull' && ops.active
      game.burden=ops.pulling?.62:1
      // Whoever is still standing in the road and doesn't know which way.
      for(const {id,label,out,say} of inTheRoad){
        const a=ops.who(id)
        if(facts.sheltered.includes(id) || a.down) continue
        if(!a.path?.length) a.yaw+=Math.sin(ops.clock*1.7+a.seed)*dt*1.4
        if(ops.offer('out'+id,a,label,{reach:2.3,height:.8,front:.1,cost:-.6})){
          facts.sheltered.push(id)
          a.lost=false
          if(id==='granny') game.deeds.add('grannySafe')
          game.emit('grasp',a)
          p.landing=.6
          send(ops,id,out,id==='granny'?3.2:4.2,{leaving:true})
          ops.talk(say,true)
        }else if(cavalry.about.some(r=>cavalry.ride(r,a))){
          // He never saw it. They go over him and don't look back.
          a.path=null
          a.fell=true
          game.emit('fall',a)
          game.emit('panic',a)
          if(id==='oldman') take(ops,id)
        }
      }
      for(const {id} of inTheRoad) if(ops.who(id)?.fell) ops.who(id).down=Math.min(.9,(ops.who(id).down||0)+dt*3.4)
      if(!facts.sheltered.includes(facts.victim) && man?.hp>0 && ops.offer('lift',man,'Lift the cart off him',{time:1.3,reach:2.3,height:.6,hands:'assist',cost:-.3})){
        game.deeds.add('pinnedOut')
        facts.sheltered.push(facts.victim)
        man.seated=man.pinned=false
        game.emit('wood',man)
        send(ops,facts.victim,[[3.4,27.4],[5.2,25.6],[10.4,25.4]],3,{leaving:true})
      }
      const horses=cavalry.about.some(r=>r.path?.length && Math.abs(r.d-p.d)<62 && Math.sign(p.d-r.d)===Math.sign(Math.cos(r.yaw)))
      ops.aim(ops.pulling?point(6.6,16.7):printer,ops.pulling?'Alley':'Printer','Get the printer out of the road',
        horses && Math.abs(p.x)<3.4?'Horses! Off the road!':ops.pulling || p.d>25?'':'Hold E and pull')
      if(facts.hauled && !facts.out) ops.once('blue',[P('옥분이가… 저쪽에… 파란 저고리…','Ok-bun… she went that way… blue jacket…')])
      if(clear && !facts.out){
        facts.out=1
        ops.talk([
          P('활자 챙기라고 해. 그래야 여길 떠나.','Tell her to save the type. It’s the only way she’ll leave.')
        ])
        // They have seen which way he went.
        for(const m of ops.hunt.men.slice(2)) Object.assign(m,{line:false,pace:3.6,path:[point(3.6,18.4),point(5.6,17)]})
      }
      // They get to him wherever he is.
      const boots=ops.hunt.men.reduce((best,m)=>Math.min(best,distance(m.a,printer)),Infinity)
      if(!facts.out && (boots<1.5 || time>32)){
        facts.out=2
        ops.talk([P('가! 옥분이한테… 활자 챙기라고 해!','Go! Tell Ok-bun… tell her to save the type!')],true) // voice: shout
      }
      if(!facts.out) return false
      if(facts.out===1) ops.aim(point(12.4,17),'','Run into the alley','')
      return ops.elapsed('pushed',dt)>(facts.out===2?1:7) || facts.out===1 && (p.x>10.6 || !speaking(ops,'Printer'))
    },
    leave(ops){
      const {friend,printer}=ops.game.tags
      friend.dragging=printer.draggedBy=null
      printer.down=.9
      ops.pulling=false
      ops.game.burden=1
    },
    skip(ops){Object.assign(ops.facts,{out:1,grabs:0,pulled:0,taken:[],sheltered:['granny','makdong','oldman'],victim:ops.facts.victim??'carter'})}
  },

  // --- The cloth lane ------------------------------------------------------
  lanes:{
    truce:true,
    enter(ops){
      ops.facts.lane={}
      ops.talk([K('이쪽! 뛰어!','This way! Run!')])
    },
    resume(ops){
      const {facts,p}=ops,{hunt}=(open(ops),ops),{printer}=ops.game.tags,{lane}=facts
      if(!hunt.men.length) for(const i of [0,1,2,3]) hunt.add('guard'+i,p.x>6?point(p.x-7-i%2,16.6+(i-1.5)*.7):point(p.x+(i-1.5)*.9,p.d+8+i%2),'enter',{path:[]})
      Object.assign(printer,{hidden:false,down:.9})
      const men=hunt.men.filter(m=>m.a.key.startsWith('guard')).sort((m,n)=>distance(m.a,printer)-distance(n.a,printer))
      // Two of them stay with the printer. The others don't.
      if(p.x<14) for(const [i,m] of men.entries()){
        if(i<2){
          hunt.drop(m.a.key)
          m.a.guided=true
          m.a.leaving=false
          send(ops,m.a.key,[[printer.x+(i?.9:-.9),printer.d+(i?.35:-.35)]],4.2,{still:{x:printer.x+(i?.9:-.9),d:printer.d+(i?.35:-.35),face:'printer'}})
        }else hunt.become(m,'chase')
      }
      else for(const m of men.slice(0,2)) hunt.drop(m.a.key),Object.assign(m.a,point(printer.x-.9+m.a.d%2,printer.d),{still:{x:printer.x-.9,d:printer.d,face:'printer'}})
      hunt.know()
      with_(ops,'friend',1.4,.4)
      lead(ops,[[8,16.6],[10.6,16.8],[13.2,17.7],[16.4,18],[20.4,18],[21.9,16],[21.9,13.2,'hop'],[22.4,8.6],[22,3.6],[22.6,2.5],[22.8,-.1,'hop'],[21.6,-1.6],[21.4,-4.6,'hop'],[22.6,-8],[22.2,-15],[23.4,-19.3],[23.4,-22,'hop'],[22.8,-27],[24.6,-30],[28,-30.4],[31.4,-30]])
      if(p.d>10) others(ops,[
        {from:[22.6,9],path:[[22.4,2.8],[21,1],[23.6,-3],[22.4,-14],[22.6,-30],[22.6,-46]],pace:4.7},
        {from:[21.6,5],path:[[20.8,1],[23.8,-4],[22.6,-16],[21,-22],[22.6,-46]],pace:4.4},
        {from:[23,1.6],path:[[21,-.6],[23.6,-4],[22.4,-14],[22.2,-46]],pace:4.2}
      ])
      if(ops.clock<1) lane.shop=0,ops.keeper=null
      if(!lane.fallen && p.d>-4 && free(ops,'weaver')) put(ops,'weaver',22.2,-7.6,2.6,{hidden:false,down:.55,seated:false,holding:null,pose:null,leaving:false})
    },
    update(ops,dt){
      const {facts,game,p,hunt}=ops,{lane}=facts,weaver=ops.who('weaver')
      // The first bench is there to learn on.
      hunt.wary=p.d>13.2 && p.x>12?4:false
      // One comes out of the next alley just as he gets there.
      if(!lane.first && p.x>18 && p.d<14.2){
        lane.first=1
        const name=enter(ops,[[12.7,7.7],[16,8],[19.6,8.1],[21.2,7.2]],{pace:5.6})
        if(name) game.emit('whistle',ops.who(name))
      }
      // Up the lane from the south, head on. There is only one way out of it.
      if(!lane.horse && p.d<-11.5){
        lane.horse=1
        ops.cavalry.send(0,[[46,-63],[28,-62.6],[23.6,-58],[22.7,-46],[22.7,-35],[24.4,-31],[29.4,-30.2]],8.4,{pen:market,end:hunting})
      }
      if(p.d<-15) ops.once('head',[K('말이다! 시장으로!','A horse! Into the market!')])
      // Just behind him, never into his arms.
      if(!lane.second && p.d<-10.4) lane.second=1,straggler(ops),enter(ops,[[13.4,-15.3],[18.4,-15.2],[21.6,-15.4]],{pace:5.4})
      // Somebody has gone down in front of him.
      if(!lane.fallen && weaver && !weaver.hidden && free(ops,'weaver')){
        if(near(ops,weaver,7)) ops.once('down',[V('발이… 발목이…','My ankle… I can’t…')]) // voice: weak
        const m=hunt.men.find(m=>m.state==='chase' && distance(m.a,weaver)<1.3)
        if(ops.offer('up',weaver,'Pull her to her feet',{time:.55,reach:2.3,height:.5,front:.1,hands:'assist',cost:-.5})){
          lane.fallen=1
          facts.sheltered.push('weaver')
          weaver.down=0
          game.emit('grasp',weaver)
          send(ops,'weaver',[[23.4,-13],[22.4,-20],[21.4,-24.4],[22.6,-31],[22.6,-46]],5.2,{leaving:true})
        }else if(m){
          // He has somebody. That is what he came for.
          lane.fallen=2
          take(ops,'weaver')
          hunt.drop(m.a.key)
          m.a.still={x:m.a.x,d:m.a.d,face:'weaver'}
          Object.assign(weaver,{down:0,pose:'yield'})
          game.emit('grasp',weaver)
        }
      }
      pullDown(ops)
      shopkeeper(ops)
      if(p.x<18) ops.aim(point(21.4,18),'','Run through the lanes','')
      else if(p.d>-25) ops.aim(distance(ops.who('friend'),p)>3?ops.who('friend'):point(22.4,Math.max(-29,p.d-9)),'Min-jae','Run after Min-jae',p.d>14 && !game.vault?'Space to go over a bench':'')
      else ops.aim(point(30.5,-30),'Ox market','Run to the ox market')
      return p.x>28.4 && p.d<-20
    },
    leave(ops){
      ops.hunt.wary=false
      for(const a of ops.people) if(a.still?.face==='printer' && a.role==='enemy') a.still=null,a.leaving=true
      if(!inView(ops.game,ops.who('printer'))) ops.who('printer').hidden=true
    },
    skip(ops){ops.facts.lane={first:1,second:1,fallen:1}}
  },

  // --- The ox market --------------------------------------------------------
  // Open ground, and a horse on it. Rails stop the one and not the other.
  horses:{
    truce:true,
    enter(ops){ops.facts.ox??={}},
    resume(ops){
      if(open(ops)) behind(ops,[[22.4,-19],[23.4,-16]])
      const {ox}=ops.facts
      Object.assign(ox,{second:0,done:0,knock:0})
      ops.set('houseFront','barred')
      if(ox.prey===undefined || ops.clock<1) straggler(ops)
      with_(ops,'friend',1.6,.4)
      lead(ops,[[28,-30],[31.6,-28.6],[33.6,-26.2],[34,-23.6,'hop'],[36,-19.8],[36,-17.4,'hop'],[35,-14.6],[34.9,-8],[36,-4.4]],{lead:5})
      const [r]=ops.cavalry.list
      if(r.hidden || !r.mode) ops.cavalry.send(0,[[22.7,-58],[22.7,-37],[24.4,-31],[29.4,-30.2]],8.4,{pen:market,end:hunting})
      // Where the ones in front of him went.
      others(ops,[{from:[37,-29],path:[[40,-20],[41,-16],[46.5,-15.2],[62,-15]]},{from:[41,-20],path:[[42.6,-15.6],[47,-15.2],[62,-14]],pace:5.1}])
      mistress(ops)
    },
    update(ops,dt){
      const {facts,game,p,cavalry,hunt}=ops,{ox}=facts,[r]=cavalry.list,prey=ox.prey && ops.who(ox.prey)
      if(!ox.second && p.d>-22){
        ox.second=1
        cavalry.send(1,[[66,-15.6],[50,-15.2],[44.5,-15.2],[41.6,-16.6]],8.2,{pen:market,end:hunting,top:8.6})
      }
      // Nobody on foot cares to be in there with a horse going round.
      hunt.wary=cavalry.about.some(r=>r.mode==='hunt' || r.path?.length && near(ops,r,26)) && (p.d>-10?2:4.2)
      // Between the south end and the house there is one gap wide enough for a horse.
      for(const r of cavalry.about) r.roam=r.d<-25.5 && r.x<39.2?point(40,-26):r.d<-17.6?point(40.2,-16.6):null
      // The first one goes for somebody who isn't fast enough.
      if(prey && !ox.done){
        r.prey=prey
        if(near(ops,prey,11)) ops.once('slow',[line(names[ox.prey])('다리가… 안 움직여…','My legs… they won’t…')])
        if(ops.offer('prey',prey,'Pull him to his feet',{reach:2.4,height:.6,front:0,cost:-.5})){
          ox.done=1
          facts.sheltered.push(ox.prey)
          prey.seated=false
          game.emit('grasp',prey)
          p.landing=.5
          send(ops,ox.prey,[[40.6,-22],[41.2,-16.4],[46.5,-15.2],[62,-14.6]],5,{leaving:true})
        }else if(cavalry.ride(r,prey)){
          ox.done=2
          prey.fell=true
          take(ops,ox.prey)
          game.emit('fall',prey)
          game.emit('panic',prey)
        }
        if(ox.done) r.prey=null,r.phase='round'
      }
      if(prey?.fell) prey.down=Math.min(.9,(prey.down||0)+dt*3.4),prey.seated=false
      if(game.silence>.4) ops.once('rails',[K('울타리 넘어! 말은 못 넘어!','Over the rails! The horses can’t follow!')])
      // The door is shut, and the woman behind it has to make up her mind.
      const f=ops.who('friend'),door=point(house.front.x,house.front.d-.75)
      if(distance(f,house.front)<2.6 && hunt.held?.by!=='friend' && ox.knock<3){
        ops.guide=null
        if(distance(f,door)>.25) game.walk(f,door,3.4,dt)
        f.yaw=0
        f.pose='pound'
        ox.knock+=dt
        if(Math.floor(ox.knock/.42)!==Math.floor((ox.knock-dt)/.42)) game.emit('wood',house.front)
        if(ox.knock>.3) ops.once('door',[K('문 좀 열어 줘요! 제발!','Open the door! Please!')]) // voice: shout
        if(ox.knock>=3 || ox.knock>1.6 && p.d>-6){
          ox.knock=3
          f.pose=null
          ops.set('houseFront','open')
          lead(ops,[[36,-4],[36,-1.4],[35.2,1.4],[35,2.4]],{lead:3})
        }
      }
      ops.aim(p.d<-24?point(Math.max(33.4,Math.min(38,p.x)),-22):house.front,'',p.d<-24?'Get over the rails':ox.knock<3 && p.d>-8?'Keep out of the ox’s way':'Get to the house',
        cavalry.about.some(r=>r.phase==='charge')?'Out of its way!':'')
      return p.d>house.front.d+.5 && Math.abs(p.x-house.x)<4.2
    },
    leave(ops){
      ops.hunt.wary=false
      ops.set('houseFront','open')
    }
  },

  // --- Through the house, and what is behind it -----------------------------
  yard:{
    truce:true,
    enter(ops){
      ops.facts.yard={}
      ops.talk([X('뒷문! 뒷문으로 가!','The back door! Go out the back!')],true)
    },
    resume(ops){
      const {facts}=ops,{yard}=facts
      const fresh=open(ops)
      // Out of their sight for the first time: Min-jae has his breath back.
      facts.grabs=0
      mistress(ops)
      for(const r of ops.cavalry.about) Object.assign(r,{mode:'path',calm:true,path:[point(41.5,-15.4),point(50,-15.2),point(78,-15.4)],pace:5,away:true,end:null})
      with_(ops,'friend',-.4,1.2)
      if(!yard.shut) ops.set('houseFront','open')
      if(fresh && !yard.shut) behind(ops,[[35.4,-12],[37,-14]])
      if(yard.shut) batter(ops,'houseFront',house.front)
      if(yard.around) seekers(ops)
      else lead(ops,[[36,-2],[35.3,.6],[35,2.6],[35,4.9],[34.4,6.3]],{lead:3})
    },
    update(ops,dt){
      const {facts,game,p,hunt}=ops,{yard}=facts,f=ops.who('friend')
      const inside=p.d<house.back.d-.3
      // She shuts it behind him, unless one of them has a foot in it already.
      if(!yard.shut && p.d>house.front.d+1 && f.d>house.front.d+.9 && hunt.men.every(m=>distance(m.a,house.front)>1.1 && !(m.a.d>house.front.d-.4 && m.a.d<4 && Math.abs(m.a.x-house.x)<4.2))){
        yard.shut=1
        ops.set('houseFront','barred')
        game.emit('slam',house.front)
        batter(ops,'houseFront',house.front)
        ops.save()
      }
      if(ops.siege?.t>1) ops.once('round',[line('Soldier')('裏へ回ります！','I’ll go round the back!')])
      siege(ops,dt,18,[35,2.6])
      // Once he is out at the back there is somebody there as well.
      if(!yard.around && p.d>house.back.d-1){
        yard.around=1
        seekers(ops)
        ops.guide=null
        ops.save()
      }
      if(yard.around){
        if(hunt.chased){
          f.guided=true
          ops.beside('friend',-.5,-1.25)
          if(f.dest) f.speed=clamp(distance(f,f.dest)*2.2,1.4,6)
        }else{
          if(hunt.held?.by!=='friend') sneak(ops,dt)
          ops.once('low',[K('… 앉아. 저 앞에 있어.','…Get down. They’re in front of us.')]) // voice: whisper
        }
      }
      ops.aim(inside?house.back:point(42.2,20.4),inside?'Back door':'Way out',inside?'Get out through the back door':'Get across the yard',
        p.d<jars[0][1]-1.4 || hunt.chased || hunt.held || p.crouch>.4?'':'C to stay low behind the jars')
      return p.d>20.7 && p.x>40.6
    },
    leave(ops){
      if(ops.siege) relieve(ops),ops.set('houseFront','open')
    }
  },

  // --- The long wall --------------------------------------------------------
  // It is as high as his chest. A man on a horse looks over it.
  longwall:{
    truce:true,
    enter(ops){
      ops.facts.wall={}
      ops.talk([K('말이다. 벽 뒤로. 숨도 쉬지 마.','A horse. Behind the wall. Don’t even breathe.')],true) // voice: whisper
    },
    resume(ops){
      const {facts}=ops
      open(ops)
      Object.assign(facts.wall,{sure:0,gone:0})
      ops.set('yardGate',facts.wall.shut?'barred':'open')
      if(facts.wall.shut) batter(ops,'yardGate',yardGate)
      ops.hunt.spots=[[43.4,31],[43.1,36.4],[43.6,24.4],[42.9,28]].map(([x,d])=>({x,d,wait:1.4}))
      ops.cavalry.send(0,[[53,64.6],[46,64.6],[43.2,62.4],[42.6,55],[42.6,40],[42.7,34,2.6]],5,{calm:true})
      with_(ops,'friend',.2,.9)
    },
    update(ops,dt){
      const {facts,game,p,hunt,cavalry}=ops,{wall}=facts,f=ops.who('friend'),r=cavalry.list[0]
      const hidden=p.x<longWall.x && p.d>longWall.from-.6
      // One hand on the gate as he goes through it.
      if(!wall.shut && p.d>yardGate.d+.8 && p.d<yardGate.d+4 && f.d>yardGate.d+.8 && hunt.men.every(m=>m.a.d<yardGate.d && distance(m.a,yardGate)>1.1) &&
        ops.offer('gate',yardGate,'Slam the gate',{reach:2.8,front:-1,height:1.1})){
        wall.shut=1
        ops.set('yardGate','barred')
        game.emit('slam',yardGate)
        batter(ops,'yardGate',yardGate)
      }
      siege(ops,dt,11,[43.2,27])
      f.guided=true
      f.path=f.dest=null
      const spot=hidden?point(40.95,Math.min(p.d+1.25,37)):point(41.4,24.6)
      if(hunt.held?.by!=='friend' && distance(f,spot)>.3) game.walk(f,spot.x<41.2 && f.x>41.75?point(41.4,24.6):spot,wall.gone>1?5.4:3.6,dt)
      if(hidden && !hunt.chased) f.duckUntil=ops.clock+.3
      // He rides down it at a walk and stops where he thinks he heard something.
      if(wall.gone<3){
        if(!wall.gone && !r.path.length){
          wall.gone=1
          facts.time.over=0
          r.path=[{x:42.55,d:clamp(p.d+.5,27.4,36),pace:1.5}]
        }
        if(wall.gone===1 && !r.path.length){
          const t=ops.elapsed('over',dt)
          if(t<dt*1.5) game.emit('snort',r)
          r.yaw+=clamp(Math.atan2(Math.sin(-right*.8-r.yaw),Math.cos(-right*.8-r.yaw)),-dt*.8,dt*.8)
          if(t>3.4){
            wall.gone=2
            r.path=[{x:43.1,d:24,pace:1.5},{x:42.6,d:19.6,pace:2.2},{x:42.2,d:14,pace:2.6},{x:37,d:9.4,pace:2.4}]
          }
        }
        // Over the top of the wall, or round the end of it.
        const gap=distance(r,p),seen=gap<17 && Math.cos(bearing(r,p)-r.yaw)>-.1 && ops.field.visible(r,p,eye,(p.y??1.6)*.94)
        // They have been shouting at him to look.
        wall.sure=clamp(wall.sure+(seen?dt*(gap<5?1.5:gap<10?1:.6)*(hunt.chased?2.4:1):-dt*.4),0,1)
        if(wall.sure>=1){
          Object.assign(wall,{sure:0,gone:3})
          game.emit('whistle',r.man)
          ops.talk([line('Soldier')('いたぞ！ 逃がすな！','There! Don’t let him get away!')],true)
          if(ops.siege) ops.siege.t=99,siege(ops,0,0,[p.x,p.d]),hunt.men.forEach(m=>hunt.become(m,'chase')),hunt.know()
          else if(!hunt.chased) thin(ops,2),behind(ops,[[42.4,16],[40.8,15]])
          Object.assign(hunting(r),{calm:false,pen:at=>at.x<45 && at.d>20.4 && at.d<69 && (at.x>41.5 || at.x>38.8 && at.d>37.6)})
        }
      }
      hunt.glance=wall.sure>.06?wall.sure:0
      const off=wall.gone===2 && r.d<p.d-3.5 || wall.gone===3 || hunt.chased
      ops.aim(off?point(39.6,41):hidden?null:point(41.4,24.6),off?'':'Wall',off?'Follow the wall north':'Hide behind the wall',off || !hidden?'':p.crouch<.5?'C to get down':wall.sure>.06?'Closer to the wall':'')
      return p.d>39.4 || p.x<39 && p.d>37
    },
    leave(ops){
      ops.hunt.glance=0
      ops.hunt.spots=null
      relieve(ops)
      for(const r of ops.cavalry.about) Object.assign(r,{mode:'path',calm:true,away:true,pace:4.6,end:null,path:[[43,43],[43,61],[46.4,64.6],[62,64.6],[90,64.6]].map(([x,d])=>point(x,d))})
    }
  },

  // --- North, with Ok-bun ---------------------------------------------------
  blue:{
    truce:true,
    enter(ops){ops.facts.blue={}},
    resume(ops){
      const {facts}=ops,{blue}=facts,fresh=open(ops)
      with_(ops,'friend',1.4,-.8)
      ops.set('lastGate','open')
      facts.okbun=blue.held?2:0
      if(blue.held){
        with_(ops,'daughter',-1,.8)
        north(ops)
        if(fresh) behind(ops,[[36,40],[40,40]])
      }else{
        put(ops,'daughter',32.2,47.4,Math.PI)
        loose(ops,'daughter')
        send(ops,'daughter',[[32,42.6],[39.5,40.6]],3.9)
      }
    },
    update(ops,dt){
      const {facts,game,p,hunt}=ops,{blue}=facts,{daughter}=game.tags,f=ops.who('friend')
      if(!blue.held){
        if(hunt.held?.by!=='friend') ops.beside('friend',-1.2,-.9)
        if(near(ops,daughter,13)) ops.once('father',[O('저기 우리 아버지 있어! 비켜!','My father’s down there! Get out of my way!')])
        ops.aim(daughter,'Ok-bun','Stop Ok-bun','')
        if(!ops.offer('hold',daughter,'Hold her back',{reach:2.6,front:-.1}) && distance(daughter,p)>1.1) return false
        blue.held=1
        facts.okbun=2
        daughter.path=null
        game.emit('grasp',daughter)
        ops.talk([
          O('놔! 저것들이 아버지를 밟았어!','Let go! They trampled him!'),
          J('살아 계세요. 활자 챙겨서 여길 떠나래요.','He’s alive. He says get the type and get out of here.'),
          O('… 뛰어!','…Run!')
        ],true)
        thin(ops,2)
        if(hunt.men.length<2) behind(ops,[[38.6,41.4],[40.2,38.2]].slice(hunt.men.length))
        const [m]=hunt.men
        if(m) game.emit('whistle',m.a)
        north(ops)
        ops.save()
        return false
      }
      // The way north is shut in front of them. Straight on, between two houses,
      // there is another lane.
      if(!blue.cut && p.x<37.4 && p.d<45){
        blue.cut=1
        thin(ops,1)
        for(const [i,x] of [32.9,31.3].entries()){
          const name=enter(ops,[[36+i,51.5],[33.4,51.2],[x,47.6]],{pace:5.6,then:'post',post:Object.assign(point(x,47.6),{yaw:Math.PI}),hold:1.5},3)
          if(name && !i) game.emit('whistle',ops.who(name))
        }
        caught(ops)
        north(ops)
        ops.talk([K('이쪽! 뛰어!','This way! Run!')],true)
      }
      const gate=ops.thing('lastGate')
      if(p.d>lastGate.d+.9 && gate.state==='open' && daughter.d>lastGate.d+.9 && f.d>lastGate.d+.9 && hunt.men.every(m=>distance(m.a,lastGate)>1.2 && m.a.d<lastGate.d)){
        ops.set('lastGate','barred')
        game.emit('slam',lastGate)
        blue.shut=1
        batter(ops,'lastGate',lastGate)
      }
      siege(ops,dt,9,[32,66])
      const round=blue.cut && p.d<60 && (p.x>24.4?point(23.2,43.2):point(22.6,60.6))
      ops.aim(round || (p.d<lastGate.d?lastGate:point(32,70)),round || p.d>lastGate.d?'':'Gate',round?'Run round the other way':p.d<lastGate.d?'Run for the gate':'Run for the road')
      return p.d>68
    },
    leave(ops){
      for(const a of ops.captive??[]) Object.assign(a,{leaving:true})
    },
    skip(ops){Object.assign(ops.facts,{okbun:2,blue:{held:1}})}
  },

  // --- Across the road before it is shut ------------------------------------
  crossing:{
    truce:true,
    enter(ops){ops.facts.cross={}},
    resume(ops){
      const {facts,game}=ops,{cross,blue}=facts,fresh=open(ops)
      Object.assign(cross,{wave:0,shut:0,child:0})
      const kid=['sundeok','makdong'].map(ops.who,ops).find(a=>a?.hp>0 && a.hidden)
      const woman=!game.deeds.has('kidsHome') && kid && placed(ops,stray(ops,'woman'),3.1,85,Math.PI)
      ops.rescued=woman && placed(ops,kid,.3,74.7,Math.PI,{holding:null,asking:false,still:{x:.3,d:74.7,yaw:.4,low:true}})?[kid,woman]:null
      if(ops.rescued) cross.child=1
      else if(woman) woman.hidden=true
      facts.time.road=0
      with_(ops,'friend',1.2,-1)
      with_(ops,'daughter',-1.2,-1)
      if(blue?.shut && fresh) ops.set('lastGate','barred'),batter(ops,'lastGate',lastGate)
      else if(fresh) behind(ops,[[32,56],[31.4,54]])
      const way=[[32,66],[31.4,71.6],[26,73.4],[16,73],[7,72.8],[-4,72.8],[-9,73.4]]
      ops.guide=new Guide(ops,'daughter',way,{lead:3.6})
      ops.guide.place(ops.who('daughter'))
      ops.mate=new Guide(ops,'friend',way,{lead:1.2})
      ops.mate.place(ops.who('friend'))
    },
    update(ops,dt){
      const {facts,game,p,hunt,cavalry}=ops,{cross}=facts
      const wait=p.x>5 && cavalry.about.some(r=>Math.abs(r.d-72.8)<18 && Math.sign(72.8-r.d)===Math.sign(Math.cos(r.yaw)))
      ops.guide.how.lead=wait && p.x<14?1.2:3.6
      siege(ops,dt,9,[30,71])
      // The road between him and the washing place, with horses on it.
      if(p.x<27){
        const t=ops.elapsed('road',dt)
        if(!cross.wave){
          cross.wave=1
          cavalry.send(0,[[.6,118],[.5,84],[.4,60],[0,10]],9.2,{away:true})
          ops.once('top',[K('위에서 더 온다! 건너가야 돼!','More of them, from the top of the road! We have to get across!')])
        }
        if(cross.wave===1 && t>4.6) cross.wave=2,cavalry.send(1,[[-1.2,10],[-1,50],[-1.2,84],[-1,150]],8.8,{away:true})
        if(cross.wave===2 && t>15) cross.wave=3,cavalry.send(0,[[1,10],[.8,52],[.6,84],[0,150]],8.8,{away:true})
        if(!cross.shut && t>3){
          cross.shut=1
          for(const [i,[x,d]] of [[-3.2,74.8],[3.2,75.2],[-1,70.6],[1.2,71]].entries())
            enter(ops,[[i%2?.65:-.65,150+i*1.5],[i%2?1:-1,90],[x,d]],{pace:3.4,then:'post',post:Object.assign(point(x,d),{yaw:i%2?right:-right}),sweep:1.1})
        }
      }
      inTime(ops)
      const clear=p.x>5.5
      ops.aim(clear?point(5.2,72.6):point(-8,72.8),clear?'Road':'Washing place',clear?'Get across the road':'Get out of sight',wait && p.x<13?'Let the horses go past':'')
      return p.x<-6.6
    },
    leave(ops){
      for(const name of ['friend','daughter']) Object.assign(ops.who(name),{pose:null,lift:0})
      const men=ops.hunt.men.map(m=>m.a)
      relieve(ops)
      endChase(ops)
      for(const a of men) inView(ops.game,a)?send(ops,a.key,[[2,60],[.6,30]],3.4,{leaving:true}):a.hidden=true
    }
  }
}

const north=ops=>{
  const way=ops.facts.blue.cut?[[36,40.6],[33.4,41.4],[31,43],[25,43.2],[22.8,45],[22.4,52],[22.6,59.4],[24.8,61],[31,61],[32,63.6],[32,71]]:
    [[33.4,41],[32.4,43.6],[31.8,49.6],[31.8,54.9],[31.8,57.8,'hop'],[32,61],[32,64.4],[32,71]]
  ops.guide=new Guide(ops,'daughter',way,{lead:4.4})
  ops.guide.place(ops.who('daughter'))
  ops.mate=new Guide(ops,'friend',way,{lead:1.7})
  ops.mate.place(ops.who('friend'))
}
// One man between the jars, on his round. Behind him there is always room, and
// not much time: the front door won't hold for ever.
function seekers(ops){
  const west=[[39,17.6],[33.7,17.4],[33.6,13.5],[35.9,13.4],[35.8,9.5],[41.4,9.6],[42.7,13.4],[42.2,17.4]]
  const south=[[42.8,13.4],[41.2,9.6],[35.9,9.5],[35.8,13.4],[38.8,13.5],[38.8,17.6]]
  behind(ops,ops.game.difficulty==='veteran'?[[42.6,24.6],[43.2,27.4]]:[[42.6,24.6]],'search',i=>({beat:(i?south:west).map(([x,d])=>({x,d,wait:.9})),share:point(42.2,18),stroll:1.75}))
}
// The woman whose house it is.
function mistress(ops){
  put(ops,'mistress',37.3,-1.7,-2.2,{hidden:false,still:{x:37.3,d:-1.7,face:'player'}})
  put(ops,'mistressKid',39.2,2.5,-2.4,{hidden:false,afraid:true,still:{x:39.2,d:2.5,face:'player'}})
}
// Two of them at a door that has just been shut. The rest go round by the road.
function batter(ops,id,at){
  const {hunt}=ops
  relieve(ops)
  const men=hunt.men.length?[...hunt.men].sort((m,n)=>distance(m.a,at)-distance(n.a,at)).slice(0,2).map(m=>m.a.key):spare(ops,2)
  for(const m of [...hunt.men]) if(!men.includes(m.a.key) && m.a.d<at.d) hunt.drop(m.a.key,[[43,-15.2],[60,-15]],4.4)
  ops.siege={id,at,men,t:0}
  for(const [i,name] of men.entries()){
    const a=ops.who(name),x=at.x-.35+i*.75,d=at.d-.75
    hunt.drop(name)
    if(ops.clock<1) Object.assign(a,point(x,d))
    Object.assign(a,{hidden:false,leaving:false})
    ops.send(a,[[x,d]],4.6,{guided:true,still:{x,d,yaw:0}})
    a.pose='pound'
  }
}
// It holds for a while. Then they are through, and look for him behind it.
function siege(ops,dt,hold,share){
  const s=ops.siege
  if(!s) return
  s.t+=dt
  if(s.t>.8 && Math.floor(s.t/.46)!==Math.floor((s.t-dt)/.46)) ops.game.emit('wood',s.at)
  if(s.t<hold) return
  ops.set(s.id,'broken')
  ops.siege=null
  for(const name of s.men) ops.hunt.add(name,null,'search',{share:point(...share)})
}
function relieve(ops){
  for(const name of ops.siege?.men ?? []) Object.assign(ops.who(name),{still:null,pose:null,leaving:true})
  ops.siege=null
}
