import {clamp,distance,point} from './field.js'
import {by,play} from './cues.js'
import {pitches,town} from './marketTown.js'
import {Kitchen,done,fresh} from './noodleKitchen.js'
import {B,D,G,J,K,S,Service,past,queues} from './noodleGuests.js'
import {Knocks,tune} from './noodleWire.js'
import {at,behind,engage,goes,has,helperAt,mount,quiet,round,see,stallUp,there,wait} from './noodleCast.js'
import {noodleStrokes} from './noodleStrokes.js'
import {setOut} from './noodlePost.js'

// ---- One: a pot, a cart and a gate --------------------------------------------
const park=point(.35,-35.4)
// What the day is for, before anything else happens in it.
const talkRoad=[
  [S('명령서에는 마을 이름만 있다. 군인들이 언제 오는지는 없어.','The stolen orders name the villages. They don’t say which day the soldiers will come.'),
    S('날짜는 전보로 온다. 저 읍내 일본 경찰서로.','The day comes by telegraph, to the Japanese police post in that town.')],
  [D('그 창문 밑에서 국수를 판다. 팔면서 엿듣고.','So we sell noodles under its window, and we listen.'),S('하루만이다. 들키면 우리 셋 다 죽는다.','For one day. If they find out who we are, all three of us die.')],
  [J('샘골 사람들은요?','What about the people of Spring Hollow?'),S('모를 내러 도로 들어갔다. 날짜만 알면 그날 밤은 집을 비운다.','They went home to plant rice. If we tell them the day, they’ll be gone that night.')],
  [S('나는 먼저 들어가서 짚신을 판다. 안에서는 모르는 사이다.','I’ll go in first and sell straw shoes. In there, we don’t know each other.')]
]
const talkPot=[
  [J('솥은 어디서 났는데?','Where’d you get the pot?'),D('샀지. 모아서. 겨울부터.','Bought it. I’ve been saving since winter.')],
  [J('우리 겨울에 굶었는데.','We starved in winter.'),D('그래서 오래 걸렸어.','That’s why it took so long.')]
]
// The cart goes where he looks, a little later than he does.
export function pushing(ops,input,dt=1/60){
  const {barrow}=ops,{p,field,facts}=ops
  if(!barrow || !facts.pushing) return input
  let forward=clamp(input.forward,-.5,1)
  const turn=Math.atan2(Math.sin(p.yaw-barrow.yaw),Math.cos(p.yaw-barrow.yaw))
  if(Math.abs(turn)>1.1) forward=0
  if(forward) barrow.yaw+=clamp(turn,-1.5*dt,1.5*dt)
  const nose=s=>point(p.x+1.65*Math.sin(barrow.yaw)+s*Math.cos(barrow.yaw),p.d+1.65*Math.cos(barrow.yaw)-s*Math.sin(barrow.yaw))
  if(forward>0 && (facts.stuck || ![-.5,.5].every(s=>{const q=nose(s);return field.open(q.x,q.d,.2)}))) forward=0
  return {...input,forward,right:0,run:false,jump:false,crouch:false,pace:(input.pace??1)*.72}
}
const follow=ops=>{
  const {p,barrow}=ops
  if(!barrow) return
  Object.assign(barrow,{x:p.x+.98*Math.sin(barrow.yaw),d:p.d+.98*Math.cos(barrow.yaw)})
  ops.facts.barrow={...barrow}
}
// What each place is good for.
const comments={
  gate:[D('성문 앞이야. 마차꾼들이 여기서 먹어.','Right by the gate. The carters eat here.')],
  well:[D('우물가야. 빨래하는 아주머니들은 다 알아.','By the well. The washerwomen know everything.')],
  window:[D('여기야. 전보 소리가 들려. …저쪽도 우릴 보고.','Here we can hear the telegraph. …And they can see us.')]
}
export const cart={
  from:[.35,-38.2,0,-.06],hour:'dawn',
  enter(ops){
    const {facts}=ops
    facts.barrow={x:park.x,d:park.d,yaw:0}
    // Half of the night is gone by the time they reach the wall.
    facts.dawn=.55
    // On the far side of the cart, so that he has them both in front of him.
    wait(ops,'lee',-1.1,-33.9)
    wait(ops,'mentor',1.5,-33.7)
  },
  resume(ops){
    ops.barrow={...ops.facts.barrow}
    if(ops.facts.pushing) ops.hands='carry'
  },
  update(ops,dt){
    const {facts,p,game}=ops,{barrow}=ops,sack=point(barrow.x-.28,barrow.d-.2)
    if(!facts.hid){
      ops.aim(barrow,'The cart','Hide your pistol before the gate','Under the flour')
      play(ops,'road',dt,talkRoad)
      if(!ops.offer('hide',sack,'Push the pistol down into the flour',{time:1.1,reach:2.3,front:.2,height:1})) return false
      facts.hid=1
      game.emit('cloth',sack)
      ops.save()
    }
    const told=play(ops,'road',dt,talkRoad)
    if(!facts.pushing){
      ops.aim(barrow,'The cart','Take the cart to the gate','')
      // Nobody walks off with the cart while he is being told what for.
      if(!told && (facts.cue?.road??0)<talkRoad.length || !ops.offer('take',point(barrow.x,barrow.d-.7),'Take the handles',{reach:1.9,front:.1})) return false
      facts.pushing=1
      ops.hands='carry'
      p.yaw=barrow.yaw
      ops.glide(barrow.x-.98*Math.sin(barrow.yaw),barrow.d-.98*Math.cos(barrow.yaw),.4)
      game.emit('creak',barrow)
      ops.save()
    }
    follow(ops)
    if(p.speed>.4 && (ops.rolled=(ops.rolled??0)+p.speed*dt)>2.6) ops.rolled=0,game.emit('creak',barrow)
    const lee=ops.who('lee')
    if(!facts.pitch && !facts.set){
      // A little ahead, where a man behind a cart can see who he is talking to.
      const side=point(p.x-1.5*Math.cos(barrow.yaw)+2.7*Math.sin(barrow.yaw),p.d+1.5*Math.sin(barrow.yaw)+2.7*Math.cos(barrow.yaw))
      // Through the gate there’s room for one cart and nobody beside it.
      if(Math.abs(side.d-town.gate)<2.4) side.x=-.9
      if(facts.stuck) Object.assign(side,point(-1.35,-14.9))
      lee.still=null
      lee.path=null
      const gap=distance(lee,side)
      if(gap>(lee.going?.2:.6)) lee.going=1,game.walk(lee,side,clamp(gap*2,1,3.4),dt)
      else{
        lee.going=0
        lee.walk=0
        lee.yaw+=clamp(Math.atan2(Math.sin(barrow.yaw-lee.yaw),Math.cos(barrow.yaw-lee.yaw)),-dt*3,dt*3)
      }
    }
    if(told && !facts.stuck && !facts.through) play(ops,'pot',dt,talkPot)
    if(told && !facts.shoes){
      facts.shoes=1
      goes(ops,'mentor',[[1.2,-17],[.6,-12],[-1.2,-6],[-1.4,12],[-3.2,26.5]],2.5)
    }
    // The sill of the gate has stopped better carts than this one.
    if(!facts.through){
      ops.aim(point(0,-13),'South gate','Take the cart through the gate','')
      if(p.d<-16.6) return false
      if(!facts.stuck){
        facts.stuck=1
        game.emit('wood',barrow)
        goes(ops,'keeper',[[1.55,-13]],1.4)
        engage(ops,'keeper')
      }
      if(there(ops,'keeper')) wait(ops,'keeper',1.42,-14.6,-2.6,{pose:(facts.cue?.gate??0)>=3?'tend':null})
      ops.aim(barrow,'The cart','Push the wheel over the sill','')
      play(ops,'gate',dt,[
        [K('站住。什么东西?','Stop. What’s all this?'),D('국수요. 국숫집이에요.','Noodles, sir. We’re a noodle shop.')],
        [K('口袋里是什么?','What’s in the sack?')],
        ()=>{game.emit('cloth',sack)},
        [D('밀가루요. …밑바닥까지 다 밀가루예요.','Flour. …All the way down, just flour.')],
        [D('밀어. 세게. 지금.','Push. Hard. Now.')],
        5,
        [K('…铁的。','…Iron.'),D('밀대요! 쇠밀대!','Rolling pin! Iron rolling pin!')]
      ])
      const deep=(facts.cue?.gate??0)>=3
      if(!ops.offer('heave',point(barrow.x,barrow.d),'Heave it over',{time:deep?1.3:1.9,reach:2.2,front:0,height:1})) return false
      Object.assign(facts,{stuck:0,through:1,white:deep?1:0})
      ops.glide(p.x,p.d+1.7,.7)
      game.emit('slam',barrow)
      game.queue.splice(1)
      // A sack thrown over a sill puts most of its flour into the nearest face.
      ops.talk(deep?[K('进去!进去!阿——嚏!','Go in! Go in! Ah— choo!'),D('…어르신, 갑자기 귀해 보이세요.','…Sir, you look so distinguished all of a sudden.')]:
        [K('慢点!…进去,进去。','Easy! …Go in, go in.')],true)
      ops.save()
      return false
    }
    if(there(ops,'keeper')) engage(ops,'keeper',false)
    if(p.d<-12) return ops.aim(point(1.4,-9),'The street','Take the cart into the street',''),false
    // Three places, one after the other up the street.
    const names=Object.keys(pitches),next=names.find(n=>pitches[n].d>p.d-1.6)??'window',spot=pitches[next]
    ops.aim(point(spot.x,spot.d),{gate:'By the gate',well:'By the well',window:'Under the wire'}[next],'Choose where to set up',next==='window'?'':'Set the cart down here, or push on up the street')
    if(by(ops,spot,6) && ops.game.queue.length<2) ops.once('at'+next,comments[next])
    if(!by(ops,spot,3)) return false
    if(!ops.offer('set',barrow,'Set the stall up here',{reach:2.2,front:0,height:1})) return false
    Object.assign(facts,{pitch:next,first:next,pushing:0})
    game.emit('wood',barrow)
    return true
  },
  leave(ops){ops.hands=null},
  skip(ops){Object.assign(ops.facts,{pitch:'gate',first:'gate',hid:1,through:1})}
}

// ---- Two: fire, fish, onion, tune, name -----------------------------------------
export const cry=[D('국―수. 국―수. 국―… 네―!','Nooo-dles. Nooo-dles. Nooo— yes!')]
// The boy who copied the stolen orders. If he sits in that police post, one look
// is enough.
const onion=[
  5,
  [J('학교 때 태식이는 파를 못 먹었어. 그 명령서 베낀 애.','Tae-sik couldn’t eat onion at school. The boy who copied those orders.'),
    J('국수에서 하나씩 건져서 그릇 가에 늘어놔. 글씨 쓰듯이.','He’d fish it out and lay it along the rim, bit by bit. Like handwriting.')],
  [D('그걸 누가 먹어.','And who eats that?'),J('민재가. 옆에 앉아서 다 먹어 줬어.','Min-jae did. He sat next to him and ate every bit.')],
  [D('걔가 저 경찰서에 있으면?','What if he’s in that police post?'),J('내 얼굴을 알아.','He knows my face.')]
]
export const sign={
  place:'An hour later',
  from:ops=>[at(ops).x,at(ops).d,0,-.42],hour:null,
  enter(ops){
    const {facts}=ops,{x,d}=at(ops),h=helperAt(ops)
    facts.set=1
    facts.dawn=null
    facts.k=fresh()
    facts.table=[null,null,null]
    ops.barrow=null
    engage(ops,'keeper',false)
    wait(ops,'lee',h.x,h.d)
    wait(ops,'mentor',x>0?-1.9:2.3,d+5.6,x>0?2.4:-2.4,{seated:true})
  },
  resume(ops){
    stallUp(ops)
    behind(ops)
    ops.kitchen=new Kitchen(ops,at(ops))
    // After a reload he is up there already, or back at the cook’s elbow.
    const {hoist}=ops.facts,lee=ops.who('lee')
    if(hoist>0 && hoist<4) mount(ops,lee,ops.climb=1),ops.facts.hoist=2
    else if(hoist>3) elbow(ops)
  },
  update(ops,dt,input){
    const {facts,game,kitchen}=ops,place=n=>kitchen.place(n),lee=ops.who('lee')
    ops.dt=dt
    const look=(name,title,hint='')=>{
      see(ops,place(name),title,hint)
    }
    if(!facts.lit){
      look('pot','Light the fire')
      if(!ops.offer('fire',place('pot'),'Strike a light',{time:1.3,reach:2.2,front:.3,height:1})) return false
      Object.assign(facts,{lit:1,filled:1})
      game.emit('scrape',place('pot'))
      ops.save()
      return false
    }
    if((facts.fish??0)<3){
      look('broth','Put the anchovies in')
      if(ops.offer('fish',place('broth'),['A handful of anchovies','Another','And one more'][facts.fish??0],{reach:2.2,front:.3,height:1})){
        facts.fish=(facts.fish??0)+1
        game.emit('slosh',place('broth'))
      }
      return false
    }
    if((facts.chops??0)<6){
      look('onion','Chop the spring onion')
      play(ops,'onion',dt,onion)
      if(ops.offer('chop',place('onion'),'Chop',{reach:2.2,front:.3,height:1})){
        facts.chops=(facts.chops??0)+1
        kitchen.knife=ops.clock
        game.emit('chop',place('onion'))
        if(facts.chops===6) facts.chopped=1,ops.save()
      }
      return false
    }
    if((facts.cue?.onion??0)>=1 && !facts.tuned) shoeman(ops)
    if(!facts.sliced && !play(ops,'onion',dt,onion)){
      // There is always more onion, and the story isn’t over.
      look('onion','Chop the spring onion')
      if(ops.offer('chop',place('onion'),'Chop it finer',{reach:2.2,front:.3,height:1})) kitchen.knife=ops.clock,game.emit('chop',place('onion'))
      return false
    }
    facts.sliced=1
    if(!facts.tuned) return tuning(ops,dt,input),false
    if(!facts.named){
      see(ops,lee,'Settle the name of the shop','')
      ink(ops)
      if(!play(ops,'name',dt,[
        [D('자. 간판. ‘동욱면옥’.','Right. The sign. “Dong-wook’s”.'),J('그냥 국수.','Just “noodles”.'),D('그건 이름이 아니라 음식이잖아.','That’s not a name, that’s a food.')]
      ])) return false
      facts.named=1
      facts.writing=1
      facts.strokes=0
      ops.save()
    }
    if(!facts.hung) hoist(ops,dt)
    if(!facts.written){
      facts.writing=1
      see(ops,point(at(ops).x,at(ops).d+.8),'Write the sign','')
      if(!ops.write('국수',noodleStrokes,'Write “noodles”',{wall:true,name:'국수  ·  Noodles'})){
        facts.strokes=game.lesson?.count??facts.strokes
        return false
      }
      facts.strokes=noodleStrokes.length
      facts.written=1
      ops.talk([D('이름은 저녁에 정하자.','We’ll settle the name tonight.')])
      ops.save()
    }
    if(!facts.hung){
      const c=at(ops),rail={...point(c.x,c.d+1.26),y:facts.hoist===3?1.62:.95}
      see(ops,rail,'Hang it up','')
      if(facts.hoist!==3 || !ops.offer('hang',rail,'Hang the sign',{time:1.1,reach:2.2,front:.2,height:1.62})) return false
      Object.assign(facts,{hung:1,writing:0,hoist:4})
      lee.pose=null
      game.emit('wood',rail)
      ops.save()
    }
    return down(ops,dt) && quiet(ops)
  },
  skip(ops){Object.assign(ops.facts,{set:1,lit:1,filled:1,fish:3,chops:6,chopped:1,sliced:1,tuned:1,named:1,written:1,hung:1,hoist:6,strokes:noodleStrokes.length,k:fresh(),table:[null,null,null]})}
}
// He gets up on their own bench and holds the board under the rail, with his chin
// on top of it, until the only other person in the firm hangs it.
function hoist(ops,dt){
  const {facts}=ops,lee=ops.who('lee'),c=at(ops)
  if(!facts.hoist) facts.hoist=1,goes(ops,'lee',[...round(c),[c.x,c.d+2.72]],2.6)
  if(facts.hoist===1 && there(ops,'lee')) facts.hoist=2,ops.climb=0,ops.foot=point(lee.x,lee.d)
  if(facts.hoist!==2) return
  mount(ops,lee,ops.climb=Math.min(1,(ops.climb??0)+dt/.7),ops.foot)
  if(ops.climb===1 && facts.written) facts.hoist=3,lee.pose='hoist',ops.game.emit('wood',lee)
}
// Down again, and back to where the helper stands. True once he is on the ground.
function down(ops,dt){
  const {facts}=ops,lee=ops.who('lee'),c=at(ops),h=helperAt(ops)
  if(facts.hoist===4){
    mount(ops,lee,ops.climb=Math.max(0,(ops.climb??1)-dt/.7))
    if(ops.climb>0) return false
    facts.hoist=5
    Object.assign(lee,{lift:0,perched:false})
    goes(ops,'lee',[...round(c).reverse(),[h.x,h.d]],2.4)
  }
  if(facts.hoist===5 && there(ops,'lee')) facts.hoist=6,wait(ops,'lee',h.x,h.d)
  return true
}
const elbow=ops=>{
  const h=helperAt(ops),lee=ops.who('lee')
  ops.facts.hoist=6
  if(distance(lee,h)>.6) Object.assign(lee,h)
  Object.assign(lee,{lift:0,perched:false})
  wait(ops,'lee',h.x,h.d)
}
const shoeman=ops=>{
  if(ops.facts.calling) return
  ops.facts.calling=1
  goes(ops,'mentor',[[at(ops).x-.5,at(ops).d+2.9]],2)
}
// Ink takes as long to grind as two people take to agree on a name.
function ink(ops){
  const stone=ops.kitchen.place('bowl')
  if(ops.active && ops.holding==='ink' && Math.floor(ops.held/.6)!==Math.floor((ops.held-ops.dt)/.6)) ops.game.emit('scrape',stone)
  ops.offer('ink',stone,'Grind the ink',{time:3,reach:2.4,front:-1,height:1,hands:'grind'})
}
// The name of a village, as an iron finger would knock it.
function tuning(ops,dt,input){
  const {facts,game,kitchen}=ops,board=kitchen.place('board')
  see(ops,board,'Learn how Spring Hollow sounds on the wire','')
  // Heads down, he says. There is dough to keep them down over, until he starts to knock.
  if((facts.cue?.tune??0)<4) kitchen.work(dt,{only:['board'],chores:true})
  if(!play(ops,'tune',dt,[
    ()=>{shoeman(ops)},
    ops=>there(ops,'mentor') && (wait(ops,'mentor',at(ops).x-.5,at(ops).d+2.9),true),
    [S('짚신 있소.','Shoes. Straw shoes.'),S('…고개 들지 말고 들어라.','…Keep your heads down and listen.')],
    [S('전보에서 샘골은 이런 소리가 난다.','This is how Spring Hollow sounds on the telegraph.')],
    ops=>knock(ops,'-.-.- -',dt),
    [D('국―수. 국―수. 국―… 네―?','Nooo-dles, nooo-dles, nooo— yes?'),S('…종일 해라. 그거면 된다.','…Do that all day. That’ll do nicely.')]
  ])) return
  const knocks=ops.knocks??=new Knocks()
  see(ops,board,'Knock it on the board','Hold E for long, tap for short:  ━ ● ━ ● ━   ━')
  if(!quiet(ops)) return
  const said=knocks.update(input,dt,1.15)
  if(knocks.struck) game.emit('knock',board),kitchen.knife=ops.clock
  ops.dots=knocks.marks.map(m=>m.long?'━':'●').join(' ')
  if(ops.dots) ops.hint=ops.dots
  if(!said) return
  const got=tune(said),right='-.-.--',near=got.length===6 && [...got].filter((c,i)=>c===right[i]).length>=5
  facts.tries=(facts.tries??0)+1
  if(got!==right && !near && facts.tries<4){
    ops.talk([[D('그건 엿장수고.','That’s the candy man coming down the street.')],[D('그건 장례식이고.','That’s a funeral.')],[D('…비슷하다. 뭐랑 비슷한진 모르겠는데.','…That’s close. I couldn’t tell you to what.')]][facts.tries-1])
    return
  }
  facts.tuned=1
  ops.dots=''
  ops.talk([got===right||near?S('됐다.','That’s it.'):S('…동욱이가 외치면 되겠지.','…Well, Dong-wook can shout it.'),
    S('그 뒤에 오는 게 날짜다. 숫자마다 앞에 짧은 게 몇 개인지만 세라.','What comes after it is the date. For each number, just count the short ones in front.'),
    D('하나면 일, 둘이면 이?','One short is one, two is two?')])
  const x=at(ops).x
  goes(ops,'mentor',[[x>0?-2.2:2.6,at(ops).d+6.4]],1.8)
  ops.save()
}
// Somebody else’s knuckles. True when he has finished.
function knock(ops,marks,dt){
  const t=ops.elapsed('rap',dt),before=t-dt
  let s=.3
  for(const m of marks){
    if(m!==' ' && before<s && t>=s) ops.game.emit(m==='-'?'dah':'dit',ops.who('mentor')),ops.beaten=(ops.beaten??'')+(m==='-'?'━ ':'● ')
    s+=m==='-'?.52:m==='.'?.27:.5
  }
  ops.hint=ops.beaten??''
  if(t<s+.5) return false
  ops.beaten=''
  return true
}

// ---- Three: an old woman ---------------------------------------------------------
export const seat=(ops,service,id,i=1)=>{
  const g=ops.facts.guest??={s:'come',t:0},a=ops.who(id),front=service.front(i)
  g.t+=ops.dt
  if(g.s==='come' && distance(a,front)<.8) g.s='sit',g.t=0,a.path=null
  else if(g.s==='come' && !a.path?.length) ops.send(a,[[front.x,front.d]],a.elder?1.5:2.2)
  if(g.s==='sit') service.perch(a,i,Math.min(1,g.t/.8)),g.t>.9 && (g.s='on')
  return g.s==='on'
}
const verdict=(ops,bowl)=>{
  const n=ops.facts.bowls=(ops.facts.bowls??0)+1,state=bowl.glue?'soft':done(bowl.c),good=state==='right'
  if(good) ops.facts.good=(ops.facts.good??0)+1
  const noodles=good?(ops.facts.good>1?B('…이번엔 우연이 아니네.','…That one wasn’t luck.'):B('면은 됐어. …우연이겠지.','The noodles are right. …Luck, I expect.')):
    state==='raw'?B('면이 아직 살아 있어.','These noodles are still alive.'):state==='firm'?B('한 번 덜 끓었어. 이가 먼저 알아.','You took them out one boil too soon. My teeth can tell.'):B('이건 면이 아니라 후회야.','This isn’t noodles. This is regret.')
  if(n===1) return [B('…이게 뭐야.','…What is this.'),J('멸치 국물이요. 저희 어머니가…','Anchovy broth. My mother…'),B('국수에 바다를 왜 넣어.','Why would you put the sea in noodles?'),noodles]
  return bowl.broth>1?[B('국물이 넘치네. 물장수야?','The broth’s slopping over. Do you sell noodles or water?'),noodles]:bowl.chili?[B('누가 고추 달랬어.','Did I ask for chili?'),noodles]:[noodles]
}
export const first={
  enter(ops){
    engage(ops,'bong')
    const c=at(ops)
    goes(ops,'bong',[...past(c,ops.who('bong'),[c.x,c.d+4]),[c.x,c.d+4]],1.6)
    ops.facts.guest=null
    ops.talk([D('이제 진짜로 끓여야 해. 장사꾼으로 보여야 돼.','Now we really have to cook. We must look like real noodle sellers.')])
  },
  resume(ops){
    stallUp(ops)
    behind(ops)
    ops.kitchen=new Kitchen(ops,at(ops))
    ops.kitchen.slow=.72
    ops.service=new Service(ops)
    if(ops.facts.guest?.s==='on') ops.service.perch(ops.who('bong'),1,1)
    if(ops.facts.hoist===5 && !ops.who('lee').path?.length) elbow(ops)
  },
  update(ops,dt){
    const {facts,game,kitchen,service}=ops,{k}=facts,bong=ops.who('bong')
    ops.dt=dt
    down(ops,dt)
    kitchen.boil(dt)
    // A mouthful, a face, and the rest of it while she thinks of something to say.
    bong.eating=!!facts.bowls && facts.guest?.s==='on' && (!quiet(ops) || facts.good>=2 || facts.bowls>=4)
    if(facts.good>=2 || facts.bowls>=4) return children(ops,dt)
    const on=seat(ops,service,'bong')
    see(ops,kitchen.place(k.bowl?'bowl':k.lifted?'bowl':k.pot?'pot':'board'),!facts.bowls?'Make the first bowl':'Make her another','')
    if(on) play(ops,'order',dt,[[B('국수 하나 줘 봐. 문 여는 집은 한 번은 먹어 봐야지.','One bowl. When a new place opens, you have to try it once.')]])
    // She has been boiling water for sixty years and can’t watch this.
    const {pot}=k
    if(pot && on){
      if(pot.foam>.62 && pot.rises<3 && !pot.told){
        pot.told=1
        ops.talk([pot.rises===1?B('찬물!','Cold water!'):B('또 찬물! 넘친다!','Cold water again! It’s boiling over!')],true)
      }
      if(pot.foam<.3) pot.told=0
      if(pot.rises>=3 && !pot.last){
        pot.last=1
        ops.talk([B('지금! 건져!','Now! Lift them out!')],true)
      }
      if(pot.foam<.2 && pot.rises===1) ops.chat('three',[B('세 번 끓어오르면 건진다. 할머니가 안 가르쳐 줬어?','Let it boil up three times, then lift them out. Didn’t your grandmother teach you?')])
    }
    const act=kitchen.work(dt,{guests:on && quiet(ops)?[{i:'bong',label:'Put it in front of her',who:{x:bong.x,d:bong.d}}]:[]})
    if(act?.did==='cut' && k.cuts===1) ops.chat('thick',[B('굵어. …그것도 굵어.','Too thick. …So is that one.')])
    if(act?.did!=='give') return false
    ops.talk(verdict(ops,act.bowl),true)
    k.dirty=(k.dirty??0)+1
    if(facts.good>=2 || facts.bowls>=4){
      facts.k.bowl=null
    }else {
      // What is left over has gone cold.
      k.lifted=null
      ops.talk([B(facts.bowls===1?'다시. 처음부터.':'한 그릇 더. 우연인지 보게.',facts.bowls===1?'Again. From the beginning.':'One more. Let’s see if it was luck.')])
    }
    ops.save()
    return false
  },
  leave(ops){engage(ops,'jeom',false);engage(ops,'bau',false)},
  skip(ops){ops.facts.good=2}
}
// What does the smell cost?
function children(ops,dt){
  const {facts,game,kitchen,service}=ops,{k}=facts,jeom=ops.who('jeom'),bau=ops.who('bau'),{x,d}=at(ops)
  const lee=ops.who('lee'),spot=point(x+.95,d+2.75)
  if(!facts.asked){
    see(ops,kitchen.place('board'),'Get the next pot ready','')
    if(!facts.called){
      facts.called=1
      for(const [id,u] of [['jeom',0],['bau',-.8]]) engage(ops,id),goes(ops,id,[...past(at(ops),ops.who(id),[spot.x,spot.d+1.2]),[spot.x+u,spot.d+1.2],[spot.x+u*.7,spot.d+u*-.1]],2.4)
    }
    kitchen.work(dt,{chores:true})
    if(there(ops,'jeom')) wait(ops,'jeom',spot.x,spot.d)
    if(there(ops,'bau')) wait(ops,'bau',spot.x-.5,spot.d+.15)
    if(!quiet(ops) || !there(ops,'jeom')) return false
    facts.asked=1
    ops.talk([G('냄새는 얼마예요?','How much is it just to smell?'),D('냄새는 공짜지.','The smell’s free.'),G('그럼 여기 서 있어도 돼요?','Then can we stand here and smell it?')])
    ops.save()
    return false
  }
  if(facts.kids===undefined){
    see(ops,k.bowl?{...jeom,y:1.1}:kitchen.place('board'),'Two children, no money','Give them a bowl, or tell them the price')
    const busy=!quiet(ops)
    // Looking her in the face is not looking at the dough underneath it.
    const facing=!k.bowl && !busy && !ops.active && ops.gaze(jeom,1.1)>.95
    const act=kitchen.work(dt,{only:facing?[]:undefined,guests:busy?[]:[{i:'jeom',label:'Give it to them',who:{x:jeom.x,d:jeom.d,y:1},reach:4}]})
    const t=ops.elapsed('hungry',dt)
    if(t>14) ops.chat('brother',[G('바우는 말을 안 해요. 배고프면 더 안 해요.','Bau doesn’t talk. When he’s hungry he doesn’t talk even more.')])
    const shoo=!k.bowl && !busy && (facing || ops.fired==='price') && ops.offer('price',jeom,'“It’s five jeon.”',{reach:4,front:.2,height:1.1})
    if(act?.did==='give'){
      facts.kids=1
      game.deeds.add('fedKids')
      jeom.holding='bowl'
      jeom.pose='hold'
      const right=done(act.bowl.c)==='right' && !act.bowl.glue
      ops.talk([G('바우 먼저.','Bau first.'),...right?[]:[G('…바우가 이상하대요.','…Bau says it tastes funny.')],
        G('돈은 없고 이건 있어요. 제일 예쁜 거예요.','We’ve no money, but we’ve got this. It’s my best one.'),D('돌 하나. …장부에 적었다.','One stone. …It’s in the books.')],true)
    }else if(shoo || t>95){
      facts.kids=0
      ops.talk([...shoo?[J('…오 전이야.','…It’s five jeon.')]:[],G('가자, 바우야. 냄새 많이 먹었다.','Come on, Bau. We’ve had plenty of smell.')],true)
    }else return false
    ops.save()
    return false
  }
  see(ops,lee,'','')
  kitchen.work(dt,{chores:true})
  if(!quiet(ops)) return false
  if(!facts.kidsGone){
    facts.kidsGone=1
    jeom.pose=jeom.holding=null
    goes(ops,'jeom',[[x-2.2,d+4.4]],2.6)
    goes(ops,'bau',[[x-2.8,d+4.8]],2.6)
    // She stays for the pay, and to keep an eye on them.
    const g=facts.guest
    g.s='up'
    g.t=0
  }
  const g=facts.guest,bong=ops.who('bong')
  g.t+=dt
  if(g.s==='up'){
    service.perch(bong,1,1-Math.min(1,g.t/.8))
    if(g.t<.9) return false
    g.s='off'
    Object.assign(bong,{still:null,seated:false,lift:0})
    ops.talk([B('내일 또 올게.','I’ll be back tomorrow.'),J('네. 오세요.','Yes. Please do.')])
    goes(ops,'bong',[...past(at(ops),bong,[0,town.porch.d]),[town.porch.x-.6,town.porch.d]],1.3)
    engage(ops,'bong',false)
  }
  return quiet(ops)
}

// ---- Four: everybody at once --------------------------------------------------------
const homes={keeper:[[1.9,-10.4]],washer:[[-4.4,20.6]],pyo:[[1.6,34.8]],wang:[[-3.6,-8.6]],cop:[[.6,24]],okbun:[[2.6,13.4]]}
export const rush={
  enter(ops){
    ops.facts.serve=null
    ops.facts.table=[null,null,null]
    ops.talk([D('손님들이 온다. 먹으면서 다들 떠들 거야. 잘 들어.','Here they come. They’ll all talk while they eat. Listen to them.')])
  },
  resume(ops){
    stallUp(ops)
    behind(ops)
    ops.kitchen=new Kitchen(ops,at(ops))
    ops.kitchen.slow=.82
    ops.service=new Service(ops,queues[ops.facts.first])
    ops.service.restore()
  },
  update(ops,dt){
    const {facts,kitchen,service}=ops,{k}=facts
    kitchen.boil(dt)
    service.update(dt,id=>{engage(ops,id,false);goes(ops,id,[...past(at(ops),ops.who(id),homes[id][0]),...homes[id]],1.9)})
    const n=service.open,waiting=service.hungry
    see(ops,k.bowl && waiting[0]?{...waiting[0].who,y:1.3}:kitchen.place(k.bowl||k.lifted?'bowl':k.pot?'pot':'board'),n>1?'Feed them the way they asked, and listen':n?'Make it the way they asked, and listen':'Get the next pot ready','')
    const spill=k.spills??0
    if(spill>(facts.spilt??0)){
      facts.spilt=spill
      ops.once('spilt',[D('찬물! 노래를 불러라, 찬물!','Cold water! Do I have to sing it? Cold water!')])
    }
    const act=kitchen.work(dt,{guests:waiting.map(g=>({...g,i:g.i})),helper:!!k.bowl,chores:true,ahead:service.over?6:3})
    if(act?.did==='give') service.give(act.guest,act.bowl),ops.save()
    if(act?.did==='helper'){
      facts.fedLee=(facts.fedLee??0)+1
      ops.once('testing',[D('손님한테는 비밀인데, 맛있다.','Don’t tell the customers. It’s good.')])
    }
    // The last customer of the day has been smelling this since dawn.
    if(service.over && !facts.setout) facts.setout=1,setOut(ops)
    if(!service.over || !quiet(ops)) return false
    // What they know by now, and the one thing they still don’t.
    return play(ops,'sum',dt,[
      [D('군인 열 명. 빈 달구지 여섯. 마을 이름은 알고.','Ten soldiers. Six empty carts. And we know the villages.'),J('언제인지만 몰라. 다들 그 전보를 기다리는 거야.','We just don’t know when. They’re all waiting for that telegram.')]
    ])
  },
  leave(ops){ops.game.held=null},
  skip(ops){ops.facts.sold=5}
}
