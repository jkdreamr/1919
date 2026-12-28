import {distance,point} from './field.js'
import {arrive} from './arrivals.js'
import {S,D,J,M,ahead,says,south} from './companyLife.js'
import {carry,shoulder,unload} from './willowCast.js'

// The families leave through the trees without a sound. The cart can't, so
// it takes the road and makes all the noise there is. He kneels in the back of
// it behind two bales of rice, which stop bullets and are somebody's winter.
// Every hole has to be tied while the shooting goes on, and half way up the
// road a girl gets down to fetch her name.
const C=says('Soldier'),Z=says('Sergeant')
const back=[0,-.12]
const road=[[-64,150],[-57,180],[-50,206],[-48,236],[-48,270]]
const cut=[-48,250]
const trot=1.55
// Where a bale can be hit: metres across the cart, and off the ground.
// What is left of two sacks, by the quarter.
const heap=['A few handfuls of rice left','A quarter of a sack left','Half a sack left','Not quite a sack left','One sack of rice left','A little over one sack left','A sack and a half left','Not quite two sacks left','Two sacks of rice']

export const holes=[[-.62,1.02],[.62,1.02],[-.62,1.38],[.62,1.38]]
const level=(ops,story,resistance,veteran)=>({story,resistance,veteran}[ops.game.difficulty]??resistance)
const men=ops=>ops.enemies.filter(a=>a.unit==='register')
const guard=ops=>ops.standing('cut')
const child=ops=>ops.facts.who && ops.who(ops.facts.who)

export function wall(ops){
  ops.put('cutWest','wall',cut[0]-5.2,cut[1],{w:5.8,l:.7,h:1.25})
  ops.put('cutEast','wall',cut[0]+5.2,cut[1]+.4,{w:5.8,l:.7,h:1.25})
}

// ---- The cart ------------------------------------------------------------------
// The two who can't run ride. They walk to the tail and are handed up.
const aboard=(ops,key)=>ops.facts.aboard?.includes(key)
function seated(ops,dt=0){
  const {cart,facts}=ops
  let all=true
  for(const [key,[x,z]] of [['granny',[-.34,.62]],...facts.child===1||facts.child===2?[]:[[facts.who,[.32,.55]]]]){
    const a=ops.who(key)
    if(!a || !facts.riders.includes(key)) continue
    const at=cart.beside(x,z)
    if(!aboard(ops,key)){
      all=false
      if(!dt) continue
      const tail=cart.beside(.35,-1.5)
      if(distance(a,tail)>.9 && !(a.lift>0)){
        a.brave=true
        if((a.turn=(a.turn??0)-dt)<0) a.turn=.5,ops.send(a,[[tail.x,tail.d]],a.elder?2.6:3.2)
        continue
      }
      // Up over the tail in one go, with somebody's hand in the back. Measured
      // along the cart: whoever sits there already would shove her off again.
      a.hop??={k:0,x:a.x-tail.x,d:a.d-tail.d}
      const {hop}=a,k=hop.k=Math.min(1,hop.k+dt*1.25),s=k*k*(3-2*k)
      Object.assign(a,{path:null,still:null,onCart:true,lift:Math.max(a.lift||0,.8*Math.min(1,k*1.6)),
        x:(tail.x+hop.x)*(1-s)+at.x*s,d:(tail.d+hop.d)*(1-s)+at.d*s})
      if(k===1) a.hop=null,facts.aboard=[...facts.aboard??[],key]
      continue
    }
    Object.assign(a,{x:at.x,d:at.d,yaw:cart.yaw+Math.PI,still:null,path:null,beside:null,seated:true,onCart:true,hidden:false,lift:.8,walk:0,brave:true,side:0})
  }
  return all
}
function climb(ops){
  const {facts}=ops
  facts.up=1
  ops.riding=back
  ops.armed=true
  ops.game.emit('wood',ops.cart)
}
function spill(ops){
  const {facts,game}=ops
  const free=holes.map((_,i)=>i).filter(i=>!facts.leaks.includes(i))
  game.emit('cloth',ops.cart)
  if(facts.leaks.length>=level(ops,2,3,4)) return
  facts.leaks=[...facts.leaks,free[Math.floor(Math.random()*free.length)]]
  ops.chat('hole',[M('쌀 샌다! 쌀 새!','The rice! It’s pouring out!')])
}
// Rice for cover. It works, and this is what it costs.
function bales(ops,dt){
  const {facts,cart,clock,field}=ops
  ops.spare=()=>{
    // Badly hurt, he keeps closer to the sacks than he thinks, and they pay for it.
    // One bullet at a time. The rest of a volley goes into the sacks.
    if(ops.riding && ops.game.sinceHit<level(ops,3.6,2.8,2)) return spill(ops),true
    if(!ops.riding || !(ops.p.crouch>.55 || Math.random()<(ops.p.hp<45?level(ops,.75,.55,.22):.22))) return false
    spill(ops)
    return true
  }
  for(const a of ops.enemies){
    if(!(clock-(a.shotAt??-9)<.2) || a.counted===a.shotAt) continue
    a.counted=a.shotAt
    if(distance(a,cart)<50 && field.visible(a,cart,1.5,1.3) && Math.random()<level(ops,.18,.3,.36)) spill(ops)
  }
  // What they counted at the top of the hill is what came over it.
  if(!facts.over) facts.rice=Math.max(4,facts.rice-facts.leaks.length*dt*level(ops,.8,1.5,1.9))
  Object.assign(cart.state,{rice:facts.rice,leaks:facts.leaks})
  if(!ops.riding) return
  for(const i of facts.leaks) if(ops.offer('tie'+i,cart.beside(holes[i][0],-.86),'Tie the hole shut',{time:.85,reach:2,front:.35,height:1.1,cost:-1})){
    facts.leaks=facts.leaks.filter(j=>j!==i)
    ops.game.emit('cloth')
    facts.tiedSacks=(facts.tiedSacks??0)+1
  }
}

// ---- The men behind it -----------------------------------------------------------
const waves=[128,146,164,190,208]
function chase(ops,dt){
  const {facts,cart,p}=ops,all=men(ops)
  facts.next=(facts.next??0)-dt
  if(facts.next>0) return
  facts.next=1.2
  // With nobody shooting back they walk right up to the tail of it.
  const bold=ops.clock-Math.max(p.shotAt??-99,facts.since??(facts.since=ops.clock))>level(ops,16,9,7)
  for(const [i,a] of all.entries()){
    Object.assign(a,{calm:false,round:null,fixed:false,wary:false})
    const lane=(i%2?1:-1)*(1.8+1.5*(i%3)),gap=distance(a,cart)
    // Run until they are close, stop, fire, and run again.
    if(bold && gap>4) Object.assign(a,{errand:'bold',pace:3.6,path:[cart.beside(lane*.4,-3)]})
    else if(gap>level(ops,24,21,19)) Object.assign(a,{errand:true,pace:3.5+.12*(i%4),path:[cart.beside(lane,-12-i%3*2)]})
    else if(gap<13) a.path=null
  }
  // More of them hear it all the way up the road.
  const wave=facts.wave??0
  if(cart.d>(waves[wave]??Infinity) && all.length<level(ops,3,7,8)){
    facts.wave=wave+1
    const n=level(ops,2,5,6)-(wave>2?1:0),side=wave%2?1:-1
    const want=[...Array(n)].map((_,i)=>cart.beside(side*(15+i*2.2),-9-i*2.5))
    for(const spot of arrive(ops.game,want,{min:24})){
      const i=facts.more=(facts.more??0)+1
      ops.cast('chase'+i,'enemy',spot.x,spot.d,{side:-1,unit:'register',calm:false,hidden:false,yaw:0,aware:ops.clock,cooldown:1.4})
    }
  }
  if(p.hp<35) facts.next=1.8
}

// ---- What she got down for ------------------------------------------------------------
const U=says('Bun-i'),B=says('Gap-su')
function errand(ops,dt){
  const {facts,cart,p,game}=ops,her=child(ops)
  if(!her || facts.child===3) return
  const lost=facts.lost && point(...facts.lost)
  const mine=facts.who==='buni'
  if(!facts.child){
    if(cart.d<186) return
    const at=cart.beside(1.2,-13)
    Object.assign(facts,{child:1,lost:[at.x,at.d],wait:0})
    facts.aboard=facts.aboard.filter(key=>key!==facts.who)
    Object.assign(her,{seated:false,brave:true})
    ops.send(her,[[at.x,at.d]],3.1)
    ops.talk([mine?U('내 이름! 내 이름 떨어졌어요!','My name! I dropped my name!'):B('할머니 사발! 할머니 거예요!','Granny’s bowl! That’s Granny’s!')],true)
    ops.save()
    return
  }
  if(facts.child<3) ops.prop('lost',mine?'slate':'bowl',lost.x+.3,lost.d,{y:.03,hidden:facts.child===2,spec:mine?{text:'분이',flat:true}:undefined})
  if(facts.child===1){
    her.lift=Math.max(0,(her.lift||0)-dt*2.4)
    if(!her.lift) her.onCart=false
    facts.wait+=dt
    if(!her.path && !facts.fetching) Object.assign(her,{seated:true})
    if(facts.fetching) return friend(ops,her,dt)
    ops.aim(her,her.name??'',mine?'Go back for Bun-i':'Go back for Gap-su',ops.riding?'':'Pick her up'.replace('her',mine?'her':'him'))
    if(ops.riding && ops.offer('off',ahead(ops),'Jump down',{reach:3,front:-1,cost:-3})){
      ops.riding=null
      ops.armed=false
      facts.up=0
      const at=cart.beside(0,-1.75)
      ops.glide(at.x,at.d,.45)
      ops.chat('stop',[M('세우면 다시 못 가! 뛰어!','If I stop her she won’t start again! Run!')])
    }
    if(!ops.riding && ops.offer('lift',her,mine?'Pick her up':'Pick him up',{time:.45,reach:1.9,height:.6,cost:-3})){
      carry(ops,facts.who)
      facts.child=2
      ops.talk([mine?U('이름 찾았어요.','I’ve got my name back.'):B('안 깨졌어요.','It isn’t broken.'),J('꽉 잡아.','Hold on tight.')],true)
      ops.save()
      return
    }
    // Somebody always goes. It needn't be him.
    if(facts.wait>level(ops,16,11,10) && ops.riding && ops.who('lee').hp>1){
      facts.fetching=1
      ops.talk([D('내가 간다! 쏴 줘!','I’ll go! Cover me!')],true)
    }
    return
  }
  // Twenty kilos, a road going uphill, and a cart that won't wait.
  shoulder(ops,dt)
  ops.burden=.86
  const tail=cart.beside(0,-1.5)
  ops.aim(tail,'Cart',mine?'Get Bun-i back to the cart':'Get Gap-su back to the cart','')
  if(ops.offer('up',tail,'Put '+(mine?'her':'him')+' up and climb on',{reach:2.6,front:-.2,cost:-3})){
    // Picked up right beside the cart, she is still in front of him, and stays there.
    const seen=!her.hidden && {x:her.x,d:her.d}
    unload(ops)
    if(seen) Object.assign(her,seen)
    game.kind='long'
    Object.assign(facts,{child:3})
    game.deeds.add('nameKept')
    climb(ops)
    ops.burden=0
    ops.talk(mine?[J('…이름은 또 쓰면 돼.','…We can always write another one.'),U('이건 선생님이 쓴 거잖아요.','But you wrote this one.')]:
      [J('…사발은 또 있어.','…There are other bowls.'),B('할머니는 이걸로 먹었어요. 진짜로 먹었어요.','This is the one she ate from. She really ate.')])
    ops.save()
  }
}
function friend(ops,her,dt){
  const {facts,cart}=ops,lee=ops.who('lee')
  lee.side=0
  lee.brave=true
  ops.aim(null,'','Cover Dong-wook','')
  // Knocked off his feet he lies there for a breath, and then he is up again.
  if(lee.downed){
    facts.fell=(facts.fell??0)+dt
    if(facts.fell<1.8) return
    ops.game.revive(lee,45)
    Object.assign(lee,{mending:0,path:null})
    facts.fell=0
  }
  facts.turn=(facts.turn??0)-dt
  if(facts.fetching===1){
    if(facts.turn<0) facts.turn=.6,ops.send(lee,[[her.x,her.d]],4.4)
    if(distance(lee,her)>1.3) return
    facts.fetching=2
    her.seated=false
    lee.wound=1
    facts.leeHurt=1
    ops.game.emit('hurt',lee)
    ops.talk([D('…맞았어. 괜찮아, 스쳤어.','…I’m hit. It’s all right, it only grazed me.')],true)
  }
  const tail=cart.beside(.3,-1.7)
  if(facts.turn<0 || !lee.path){
    facts.turn=.5
    ops.send(her,[[tail.x,tail.d]],3.5)
    ops.send(lee,[[tail.x+.8,tail.d-.8]],3.5)
  }
  if(distance(her,tail)>1.6) return
  Object.assign(facts,{child:3,fetching:0})
  lee.side=1
  lee.path=null
  ops.release(lee)
  ops.talk([facts.who==='buni'?U('이름 찾았어요.','I’ve got my name back.'):B('안 깨졌어요.','It isn’t broken.')])
  ops.save()
}

// ---- The road -----------------------------------------------------------------------------
export const flight={
  enter(ops){
    const {facts,cart}=ops
    ops.stealth=false
    Object.assign(facts,{alarm:1,rice:100,leaks:[],up:0,child:0,fetching:0,more:0,wave:0,next:0,since:null,over:0,front:0,held:0,flanked:0,waitUp:0,leeHurt:0,aboard:[]})
    const gone=facts.robbed??[]
    facts.who=!gone.includes('school')?'buni':!gone.includes('yun')?'makdong':null
    facts.riders=[!gone.includes('yun') && 'granny',facts.who].filter(Boolean)
    cart.state.load='rice'
    // Everybody with legs goes east through the trees while the cart makes a noise.
    for(const [id,home] of Object.entries(ops.homes)) if(home.out){
      home.set('over')
      if(gone.includes(id)) continue
      for(const [i,a] of home.people.entries()) if(!facts.riders.includes(a.key)){
        Object.assign(a,{hidden:false,emerge:null,seated:false,brave:true,leaving:true})
        ops.send(a,[[-52+i,Math.max(a.d+8,132)],[-30+i,168],[-16+i*1.3,197]],Math.min(a.speed??3,3))
      }
    }
    for(const [i,key] of ['mentor','lee','rifle1'].entries()){
      const a=ops.who(key)
      Object.assign(a,{side:i===1?1:0,still:null,path:null,seated:false,holding:null,pose:null})
      if(i===1) ops.release(a)
      // Somebody has to count the ones in the trees.
      else a.brave=true,ops.send(a,[[-54+i,Math.max(a.d+6,130)],[-33+i,168],[-19+i,199],[-22+i,222]],3)
    }
    // Two came round by the other road and are waiting where it narrows.
    for(const [i,x] of [-3.6,3.9].entries()) if(!ops.who('cut'+i)) ops.cast('cut'+i,'enemy',cut[0]+x,cut[1]+1.5,{side:-1,unit:'cut',calm:true,yaw:south,crouched:true})
    if(facts.quiet){
      ops.game.emit('street',cart.ox,'low')
      ops.talk([M('…울지 말라니까.','…I told you not to make a sound.'),S('사람들은 숲으로! 수레가 저놈들을 끌고 간다!','People into the trees! The cart will draw them off!'),C('あっちだ！ 牛の声だ！','Over there! That was an ox!')],true)
      // Every mark he brushed away is a man who went to look somewhere else.
      const swept=[0,1,2].filter(i=>facts.swept&1<<i).length
      for(const a of men(ops).slice(6-swept)) Object.assign(a,{retreating:true,calm:false,round:null,exit:point(-120,96)})
    }else ops.talk([Z('荷車だ！ 止めろ！','A cart! Stop it!'),S('사람들은 숲으로! 수레가 저놈들을 끌고 간다!','People into the trees! The cart will draw them off!')],true)
  },
  resume(ops){
    const {facts}=ops
    ops.cart.state.load='rice'
    if(facts.up) ops.riding=back,ops.armed=true,ops.game.kind='long'
    for(const key of ['mansu','deokjae']) Object.assign(ops.who(key),{brave:true,still:null,path:null,beside:key==='mansu'?[-1.25,2.75]:[1.5,1.7]})
    seated(ops)
  },
  update(ops,dt){
    const {facts,cart,p,game}=ops
    const ready=seated(ops,dt)
    chase(ops,dt)
    if(!facts.off) facts.waitUp+=dt
    // Nobody waits long for him, and an ox at a trot is no faster than a man.
    if(!facts.up && !facts.child){
      const tail=cart.beside(0,-1.6)
      ops.aim(tail,'Cart','Get up behind the rice and hold them off','')
      if(ops.offer('climb',tail,'Climb up',{reach:2.6,front:-.1})){
        game.kind='long'
        climb(ops)
        ops.talk([D('받아! 쌀가마 뒤에 숨어!','Catch! Stay behind the rice!')],true)
        ops.save()
      }
    }
    if((facts.up || facts.waitUp>9) && ready || facts.waitUp>22 || facts.child) facts.off=1
    const slow=facts.child===1&&!facts.fetching||facts.child===2?.62:facts.child===1?.7:1
    // They step out and stand in front of her, and an ox won't walk over a man.
    const barred=guard(ops).length && facts.front && (cart.d>cut[1]-17 || facts.off && !cart.moving && cart.d>cut[1]-30)
    cart.state.pace=facts.off && !barred?trot*slow:0
    if(facts.off && !cart.moving && !cart.state.path?.length && cart.d<cut[1]) cart.go(road.filter(([,d])=>d>cart.ox.d+1),trot)
    bales(ops,dt)
    if(facts.up && facts.child!==1){
      const sacks=facts.rice/50
      ops.aim(null,'','Keep the soldiers off the cart',(facts.leaks.length?'A sack is leaking · ':'')+heap[Math.round(sacks*4)])
      if(facts.leaks.length) ops.todo=facts.leaks.map(i=>cart.beside(holes[i][0],-.86))
      else ops.todo=null
    }else ops.todo=null
    errand(ops,dt)
    // The two in the trees wait where they were sent to.
    for(const key of ['mentor','rifle1']){
      const a=ops.who(key)
      if(!a.side && !a.path && !a.still) ops.settle(a,a.x,a.d,{face:'player'})
    }
    // --- Where the road goes between two walls.
    if(!facts.front && cart.d>cut[1]-46){
      facts.front=1
      for(const a of guard(ops)) Object.assign(a,{calm:false,aware:ops.clock,cooldown:1.6+.5*(a.seed%3),post:true})
      for(const [i,key] of ['mentor','rifle1'].entries()) ops.send(ops.who(key),[[-30,238+i*2],[-35.5,257+i*2]],3.4)
      ops.talk([M('앞에! 앞에도 있다!','In front! There’s more in front!')],true)
      ops.save()
    }
    // He has walked round them through the trees, as slow old men do.
    if(barred && (facts.held=(facts.held??0)+dt)>level(ops,9,15,20) && !ops.who('mentor').path && !facts.flanked){
      facts.flanked=1
      for(const key of ['mentor','rifle1']) Object.assign(ops.who(key),{side:1,brave:false,still:null})
      ops.talk([S('뒤가 비었네. 지금이야, 가!','They’ve left their backs open. Go!')],true)
    }
    if(facts.flanked && (facts.held+=dt)>level(ops,16,26,34)) ops.breakOff('cut',point(-20,300))
    if(facts.front && !facts.over && cart.d>cut[1]+3 && facts.up){
      facts.over=1
      ops.breakOff('register',point(-64,120))
      ops.breakOff('cut',point(-20,300))
      const n=facts.rice
      ops.talk([S('고개 넘었네. …스물일곱. 스물여덟. 다 있어.','We’re over the hill. …Twenty-seven. Twenty-eight. All here.'),
        ...n>=62?[M('두 섬 다 있다! …거의.','Both sacks! …More or less.')]:n>=28?[M('한 섬은 길에 심었네.','We’ve sown one of them all along the road.')]:
          facts.who==='buni'?[U('쌀자루가 나처럼 납작해요.','The sacks are flat. Like me.')]:[M('…자루만 남았네.','…Only the sacks are left.')]],true)
      if(n>=50) game.deeds.add('riceKept')
    }
    return !!facts.over && ops.elapsed('over',dt)>6.5 && !game.queue.length && ops.cut('Before light')
  },
  leave(ops){
    ops.riding=null
    ops.armed=false
    ops.spare=null
    ops.burden=0
    ops.todo=null
    ops.game.kind=''
    ops.facts.back=null
    ops.game.stowed=null
    for(const a of ops.people) if(a.onCart) Object.assign(a,{onCart:false,lift:0})
    for(const a of ops.enemies) Object.assign(a,{hidden:true,fled:true,side:0,post:true})
  }
}
