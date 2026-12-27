import {clamp,distance,point} from './field.js'
import {by,play} from './cues.js'
import {pitches,town} from './marketTown.js'
import {Kitchen,done,fresh} from './noodleKitchen.js'
import {B,C,D,G,J,K,O,S,Service,past,queues} from './noodleGuests.js'
import {Knocks,tune} from './noodleWire.js'
import {at,behind,engage,goes,has,helperAt,mount,quiet,round,see,stallUp,there,wait} from './noodleCast.js'
import {noodleStrokes} from './noodleStrokes.js'
import {setOut} from './noodlePost.js'

// ---- One: a pot, a cart and a gate --------------------------------------------
const park=point(.35,-35.4)
const talkRoad=[
  [S('샘골이 도로 들어갔단다.','The people of Spring Hollow have gone home.'),J('…다 탔는데요?','…Home? It burned down.'),S('논은 안 탔지. 사흘 전에 모를 냈다는구나.','The rice fields didn’t. They planted them three days ago.')],
  [D('모가 총알을 막아 준대요?','Does rice stop bullets?'),S('하룻밤만 더 비우라면 비운대. 어느 밤인지만 알려 달라고.','They’ll clear out for one more night. They only ask which night the soldiers are coming.')],
  [J('그걸 누가 알아요?','Who’d know that?'),S('저 안에 전깃줄이 하나 들어간다.','There’s a telegraph wire going into that town.')],
  .9,
  [D('그 밑에서 국수를 팔면 됩니까?','And we’d sell noodles underneath it?'),S('하루만.','For one day.'),D('하루면 돼요. 하루면 부자 돼요.','One day’s plenty. One day and we’re rich.')]
]
const talkPot=[
  [J('솥은 어디서 났는데?','Where’d you get the pot?'),D('샀지. 모아서.','Bought it. I’ve been saving.'),J('언제부터?','Since when?'),D('…겨울부터.','…Winter.')],
  [J('우리 겨울에 굶었는데.','We starved in winter.'),D('그래서 오래 걸렸어.','That’s why it took so long.')],
  [S('나는 먼저 들어간다. 안에서는 모르는 사이다.','I’ll go in first. We don’t know each other in there.'),D('아저씨는 짚신 장수죠?','You’ll be selling straw shoes, right?'),S('어젯밤에 열두 켤레 삼았다.','I made twelve pairs last night.'),D('…안 팔리면요?','…What if nobody buys any?'),S('너희가 신어.','Then you two will wear them.')]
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
const comments={
  gate:[D('여기 어때? 마차꾼들은 서서 먹고 선불이야.','How about here? Carters eat standing up and pay first.'),J('문지기가 아직 재채기해.','The gatekeeper’s still sneezing.')],
  well:[D('우물가는 아주머니들이지. 네가 누구 집 아들인지까지 물어볼걸.','The well means housewives. They’ll want to know whose son you are.'),J('누구 집 아들인데?','Whose am I?'),D('오늘은 솥집 아들이야.','Today? You’re the pot’s son.')],
  window:[J('여기선 들리겠다.','We’d hear the telegraph from here.'),D('저쪽도 우릴 듣지.','They’d hear us, too.')]
}
export const cart={
  from:[.35,-38.2,0,-.06],hour:'dawn',
  enter(ops){
    const {facts}=ops
    facts.barrow={x:park.x,d:park.d,yaw:0}
    // Half of the night is gone by the time they reach the wall.
    facts.dawn=.55
    wait(ops,'lee',-1.35,-35.2)
    wait(ops,'mentor',1.8,-35.4)
  },
  resume(ops){
    ops.barrow={...ops.facts.barrow}
    if(ops.facts.pushing) ops.hands='carry'
  },
  update(ops,dt){
    const {facts,p,game}=ops,{barrow}=ops,sack=point(barrow.x-.28,barrow.d-.2)
    if(!facts.hid){
      ops.aim(barrow,'The cart','Hide the pistol in the flour','')
      const told=play(ops,'road',dt,talkRoad)
      if(!ops.offer('hide',sack,'Push the pistol down into the flour',{time:1.1,reach:2.3,front:.2,height:1})) return false
      facts.hid=1
      game.emit('cloth',sack)
      ops.talk([D('밀가루에 총 넣고 국수 뽑는 집은 우리밖에 없을걸.','I bet we’re the only shop with a gun in the flour.'),...told?[]:[S('들어가기 전에 마저 듣고 가라.','Hear the rest before you go in.')]])
      ops.save()
    }
    const told=play(ops,'road',dt,talkRoad)
    if(!facts.pushing){
      ops.aim(barrow,'The cart','Take the cart to the gate','')
      if(!ops.offer('take',point(barrow.x,barrow.d-.7),'Take the handles',{reach:1.9,front:.1})) return false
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
      const side=point(p.x-1.5*Math.cos(barrow.yaw)+1.1*Math.sin(barrow.yaw),p.d+1.5*Math.sin(barrow.yaw)+1.1*Math.cos(barrow.yaw))
      // Through the gate there’s room for one cart and nobody beside it.
      if(Math.abs(side.d-town.gate)<2.4) side.x=-.9
      if(facts.stuck) Object.assign(side,point(-1.3,-17.4))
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
    if(told) play(ops,'pot',dt,talkPot)
    if(ops.said('pot') || (facts.cue?.pot??0)>=3 && quiet(ops)) if(!facts.shoes){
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
      if(there(ops,'keeper')) wait(ops,'keeper',1.42,-14.6,-2.6,{pose:(facts.cue?.gate??0)>=4?'tend':null})
      ops.aim(barrow,'The cart','Push the wheel over the sill','')
      play(ops,'gate',dt,[
        [K('站住。什么东西?','Stop. What’s all this?'),D('국수요. 국숫집이에요.','Noodles, sir. We’re a noodle shop.')],
        [K('面呢?','Where are the noodles?'),D('…아직 없어요. 먼저 들여보내 주셔야 있어요.','…There aren’t any yet. You have to let us in first.')],
        [K('没有面的面摊。','A noodle stall with no noodles.'),K('口袋里是什么?','What’s in the sack?')],
        ()=>{game.emit('cloth',sack)},
        [D('밀가루요. …밑바닥까지 다 밀가루예요.','Flour. …All the way down, just flour.')],
        [D('준서야.','Jun-seo.'),D('밀어. 세게. 지금.','Push. Hard. Now.')],
        5,
        [K('…铁的。','…Iron.'),D('밀대요! 쇠밀대!','Rolling pin! Iron rolling pin!')]
      ])
      const deep=(facts.cue?.gate??0)>=4
      if(!ops.offer('heave',point(barrow.x,barrow.d),'Heave it over',{time:deep?1.3:1.9,reach:2.2,front:0,height:1})) return false
      Object.assign(facts,{stuck:0,through:1,white:deep?1:0})
      ops.glide(p.x,p.d+1.7,.7)
      game.emit('slam',barrow)
      game.queue.splice(1)
      ops.talk(deep?[K('……','……'),D('…어르신, 갑자기 귀해 보이세요.','…Sir, you look so distinguished all of a sudden.'),K('进去!进去!阿——嚏!','Go in! Go in! Ah— choo!'),K('头一碗给我!','And the first bowl’s mine!')]:
        [K('慢点!…进去,进去。','Easy! …Go in, go in.'),K('头一碗给我。','First bowl’s mine.')],true)
      ops.save()
      return false
    }
    if(there(ops,'keeper')) engage(ops,'keeper',false)
    if(p.d<-12) return ops.aim(point(1.4,-9),'The street','Take the cart into the street',''),false
    // Three places, one after the other up the street.
    const names=Object.keys(pitches),next=names.find(n=>pitches[n].d>p.d-1.6)??'window',spot=pitches[next]
    ops.aim(point(spot.x,spot.d),{gate:'By the gate',well:'By the well',window:'Under the wire'}[next],'Choose where to set up',next==='window'?'':'Set the cart down here, or push on up the street')
    if(!by(ops,spot,3)) return false
    if(quiet(ops)) ops.once('at'+next,comments[next])
    if(!ops.offer('set',barrow,'Set the stall up here',{reach:2.2,front:0,height:1})) return false
    Object.assign(facts,{pitch:next,first:next,pushing:0})
    game.emit('wood',barrow)
    ops.talk({gate:[D('좋아. 서서 먹는 사람들로 시작하지.','Good. We’ll start with people who eat standing up.')],well:[D('좋아. 물도 가깝고.','Good. We’re close to the water, too.')],window:[D('좋아. …작게 말하자.','Good. …Let’s keep our voices down.')]}[next],true)
    return true
  },
  leave(ops){ops.hands=null},
  skip(ops){Object.assign(ops.facts,{pitch:'gate',first:'gate',hid:1,through:1})}
}

// ---- Two: fire, fish, onion, tune, name -----------------------------------------
export const cry=[D('국―수. 국―수. 국―… 네―!','Nooo-dles. Nooo-dles. Nooo— yes!')]
const setting={
  onion:[
    [J('학교 때 파를 못 먹는 애가 있었어.','There was a boy at school who couldn’t eat onion.'),D('파를? 왜?','Onion? Why not?'),J('국수에서 하나씩 건져서 그릇 가에 늘어놔. 글씨 쓰듯이.','He’d fish it out and lay it along the rim, bit by bit. Like handwriting.')],
    [D('그걸 누가 먹어.','And who eats that?'),J('민재가. 옆에 앉아서 다 먹어 줬어.','Min-jae did. He sat next to him and ate every bit.'),D('누군진 몰라도 좋은 놈이네, 민재.','Whoever he is, he’s all right, your Min-jae.'),J('…응.','…Yes.')]
  ],
  price:[
    [D('어른 오 전, 애들은 반값.','Five jeon a bowl. Half price for children.'),J('은지는 두 그릇 먹는데.','Eun-ji eats two.'),D('그럼 제값이네.','Then that’s full price.'),J('…깎아 달랠걸.','…She’ll haggle.'),D('얼마까지?','Down to what?'),J('공짜까지.','Free.')],
    [D('…무서운 손님이네.','…I’m scared of her already.')]
  ]
}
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
      play(ops,'fire',dt,[[D('첫 불은 사장이 붙이는 건데.','The boss lights the first fire.'),J('사장이 누군데.','Who’s the boss?'),D('돈 세는 사람.','Whoever counts the money.')]])
      if(!ops.offer('fire',place('pot'),'Strike a light',{time:1.3,reach:2.2,front:.3,height:1})) return false
      Object.assign(facts,{lit:1,filled:1})
      game.emit('scrape',place('pot'))
      ops.talk([J('그럼 난 뭔데.','So what am I?'),D('비싼 일꾼.','Expensive.')])
      ops.save()
      return false
    }
    if((facts.fish??0)<3){
      look('broth','Put the anchovies in')
      if(!facts.fish) play(ops,'fish',dt,[[D('이게 뭐야. 물고기?','What’s this. Fish?'),J('멸치. 국물은 멸치야.','Anchovies. That’s what you make broth with.'),D('누가 그래?','Says who?'),J('우리 어머니.','My mother.')],[D('…넣어. 듬뿍.','…Put them in. Plenty.')]])
      if(ops.offer('fish',place('broth'),['A handful of anchovies','Another','And one more'][facts.fish??0],{reach:2.2,front:.3,height:1})){
        facts.fish=(facts.fish??0)+1
        game.emit('slosh',place('broth'))
        if(facts.fish===3) ops.talk([D('…바다 맛이 나.','…It tastes of the sea.'),J('좋은 뜻이야?','Is that good?'),D('난 바다 본 적 없어.','I’ve never seen the sea.')])
      }
      return false
    }
    if((facts.chops??0)<6){
      look('onion','Chop the spring onion')
      play(ops,'onion',dt,setting.onion)
      if(ops.offer('chop',place('onion'),'Chop',{reach:2.2,front:.3,height:1})){
        facts.chops=(facts.chops??0)+1
        kitchen.knife=ops.clock
        game.emit('chop',place('onion'))
        if(facts.chops===6) facts.chopped=1,ops.save()
      }
      return false
    }
    if((facts.cue?.onion??0)>=1 && !facts.tuned) shoeman(ops)
    if(!facts.sliced && !play(ops,'onion',dt,setting.onion)){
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
        [D('자. 간판. ‘동욱면옥’.','Right. The sign. “Dong-wook’s”.'),J('네가 안 만드는데.','You’re not the one cooking.'),D('‘만주제일면옥’.','“Finest Noodles in Manchuria”.'),J('첫날인데.','It’s our first day.'),D('그러니까 아직 아무도 못 이겼지.','So nobody’s beaten us yet.')],
        [J('그냥 국수.','Just “noodles”.'),D('그건 이름이 아니라 음식이잖아.','That’s not a name, that’s a food.'),J('글씨 쓰는 사람이 정하는 거야.','Whoever holds the brush decides.'),D('…글을 배웠어야 했는데.','…I knew I should’ve learned to write.')]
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
      ops.talk([D('…근사하네. 뭐라고 썼어?','…That’s handsome. What does it say?'),J('국수.','Noodles.'),D('이름은 저녁에 정하자.','We’ll settle the name tonight.'),J('저녁이면 문 닫는데.','We close tonight.'),D('그럼 천천히 정해도 되겠네.','Then there’s no hurry.')])
      ops.save()
    }
    if(!facts.hung){
      const c=at(ops),rail={...point(c.x,c.d+1.26),y:facts.hoist===3?1.62:.95}
      see(ops,rail,'Hang it up','')
      if(facts.hoist!==3 || !ops.offer('hang',rail,'Hang the sign',{time:1.1,reach:2.2,front:.2,height:1.62})) return false
      Object.assign(facts,{hung:1,writing:0,hoist:4})
      lee.pose=null
      game.emit('wood',rail)
      ops.talk([D('열었다.','We’re open.')])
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
  see(ops,board,'Learn the sound of Spring Hollow','')
  // Heads down, he says. There is dough to keep them down over, until he starts to knock.
  if((facts.cue?.tune??0)<4) kitchen.work(dt,{only:['board'],chores:true})
  if(!play(ops,'tune',dt,[
    ()=>{shoeman(ops)},
    ops=>there(ops,'mentor') && (wait(ops,'mentor',at(ops).x-.5,at(ops).d+2.9),true),
    [S('짚신 있소.','Shoes. Straw shoes.'),D('안 사요.','No, thank you.'),S('…고개 들지 말고 들어라.','…Keep your heads down and listen.')],
    [S('저쪽은 마을 이름을 가나로 친다. 샘골은 ‘사무’.','They spell the village names in Japanese. Spring Hollow is “sa-mu.”')],
    ops=>knock(ops,'-.-.- -',dt),
    [S('길게, 짧게, 길게, 짧게, 길게. 쉬고, 길게.','Long, short, long, short, long. Pause. Long.')],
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
    D('하나면 일, 둘이면 이?','One short is one, two is two?'),S('국수 장수가 똑똑하네.','Clever man, for a noodle seller.')])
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
  if(n===1) return [B('……','……'),B('…이게 뭐야.','…What is this.'),J('멸치 국물이요. 저희 어머니가…','Anchovy broth. My mother…'),B('국수에 바다를 왜 넣어.','Why would you put the sea in noodles?'),noodles]
  return bowl.broth>1?[B('국물이 넘치네. 물장수야?','The broth’s slopping over. Do you sell noodles or water?'),noodles]:bowl.chili?[B('누가 고추 달랬어.','Did I ask for chili?'),noodles]:[noodles]
}
export const first={
  enter(ops){
    engage(ops,'bong')
    const c=at(ops)
    goes(ops,'bong',[...past(c,ops.who('bong'),[c.x,c.d+4]),[c.x,c.d+4]],1.6)
    ops.facts.guest=null
    ops.talk(setting.price.flat())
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
    if(!on) ops.once('comes',[D('손님이다. 웃어. …그만 웃어.','Customer. Smile. …Stop smiling.')])
    else if(!play(ops,'order',dt,[[B('국수 하나 줘 봐. 문 여는 집은 한 번은 먹어 봐야지.','One bowl. When a new place opens, you have to try it once.'),D('첫 손님이십니다!','You’re our very first customer!'),B('마지막일지도 모르지.','Maybe your last.')]])){}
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
      if(pot.glue) ops.chat('over',[B('불도 배고팠나 보네.','I suppose the fire was hungry, too.')])
    }
    const act=kitchen.work(dt,{guests:on && quiet(ops)?[{i:'bong',label:'Put it in front of her',who:{x:bong.x,d:bong.d}}]:[]})
    if(act?.did==='cut' && k.cuts===1) ops.chat('thick',[B('굵어. …그것도 굵어.','Too thick. …So is that one.')])
    if(act?.did!=='give') return false
    ops.talk(verdict(ops,act.bowl),true)
    k.dirty=(k.dirty??0)+1
    if(facts.good>=2 || facts.bowls>=4){
      ops.talk([J('누구한테 배우셨어요?','Who taught you?'),B('우리 시어머니. 국자로.','My mother-in-law. With a ladle.'),
        B('첫 그릇은 버리는 거고, 둘째는 남 주는 거야. 파는 건 그다음부터고.','The first bowl you throw out. The second you give away. After that you can charge.'),
        D('할머니는 그걸 다 드셨는데요.','You ate them all, though.'),B('…아까우니까.','…I hate waste.')])
      facts.k.bowl=null
    }else {
      // What is left over has gone cold, and there is somebody who minds waste more.
      if(k.lifted) ops.once('leftover',[D('남은 건 제가 치우겠습니다.','I’ll see to the leftovers.')]),k.lifted=null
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
  const lee=ops.who('lee'),spot=point(x-1.75,d+1.2)
  if(!facts.asked){
    see(ops,kitchen.place('board'),'Get the next pot ready','')
    if(!facts.called){
      facts.called=1
      for(const [id,u] of [['jeom',0],['bau',-.8]]) engage(ops,id),goes(ops,id,[...past(at(ops),ops.who(id),[spot.x,spot.d+1.6]),[spot.x+u,spot.d+1.6],[spot.x+u*.7,spot.d+u*-.3]],2.4)
    }
    kitchen.work(dt,{chores:true})
    if(there(ops,'jeom')) wait(ops,'jeom',spot.x,spot.d)
    if(there(ops,'bau')) wait(ops,'bau',spot.x-.56,spot.d+.24)
    if(!quiet(ops) || !there(ops,'jeom')) return false
    facts.asked=1
    ops.talk([G('냄새는 얼마예요?','How much is it just to smell?'),D('냄새는 공짜지.','The smell’s free.'),G('그럼 여기 서 있어도 돼요?','Then can we stand here and smell it?'),D('…준서야, 얘 장사시키자.','…Jun-seo, we should hire this one.')])
    ops.save()
    return false
  }
  if(facts.kids===undefined){
    see(ops,k.bowl?{...jeom,y:1.1}:kitchen.place('board'),'Two children, no money','Give them a bowl, or tell them the price')
    const busy=!quiet(ops)
    // Looking her in the face is not looking at the dough underneath it.
    const facing=!k.bowl && !busy && !ops.active && ops.gaze(jeom,1.1)>.95
    const act=kitchen.work(dt,{only:facing?[]:undefined,guests:busy?[]:[{i:'jeom',label:'Give it to them',who:{x:jeom.x,d:jeom.d,y:1}}]})
    const t=ops.elapsed('hungry',dt)
    if(t>14) ops.chat('brother',[G('바우는 말을 안 해요. 배고프면 더 안 해요.','Bau doesn’t talk. When he’s hungry he doesn’t talk even more.')])
    const shoo=!k.bowl && !busy && (facing || ops.fired==='price') && ops.offer('price',jeom,'“It’s five jeon.”',{reach:3.6,front:.2,height:1.1})
    if(act?.did==='give'){
      facts.kids=1
      game.deeds.add('fedKids')
      jeom.holding='bowl'
      jeom.pose='hold'
      const right=done(act.bowl.c)==='right' && !act.bowl.glue
      ops.talk([J('뜨거워. 불어서 먹어.','It’s hot. Blow on it.'),G('바우 먼저.','Bau first.'),...right?[]:[G('…바우가 이상하대요.','…Bau says it tastes funny.'),D('말 안 한다며.','You said he doesn’t talk.')],
        G('돈은 없고 이건 있어요. 제일 예쁜 거예요.','We’ve no money, but we’ve got this. It’s my best one.'),D('돌 하나. …장부에 적었다.','One stone. …It’s in the books.'),J('장부가 어디 있는데?','What books?'),D('여기.','In here.')],true)
    }else if(shoo || t>95){
      facts.kids=0
      ops.talk(shoo?[J('…오 전이야.','…It’s five jeon.'),G('바우야. 맛없대. 침 뱉는 거 봤지.','Come on, Bau. It’s no good anyway. You saw the old lady spit it out.'),D('…내가 다 창피하네.','…Now I’m embarrassed.')]:
        [G('가자, 바우야. 냄새 많이 먹었다.','Come on, Bau. We’ve had plenty of smell.')],true)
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
    ops.talk([B('내일 또 올게.','I’ll be back tomorrow.'),D('…내일은요…','…Tomorrow, we…'),J('네. 오세요.','Yes. Please do.')])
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
    ops.talk([D('온다. 준서야. 진짜로 온다.','They’re coming. Jun-seo. They’re really coming.')])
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
    see(ops,k.bowl && waiting[0]?{...waiting[0].who,y:1.3}:kitchen.place(k.bowl||k.lifted?'bowl':k.pot?'pot':'board'),n>1?'Feed them, the way they asked':n?'Make it the way they asked':'Get the next pot ready','')
    const spill=k.spills??0
    if(spill>(facts.spilt??0)){
      facts.spilt=spill
      ops.talk([[D('불은 안 먹어도 돼! 불은 공짜 손님이야!','Don’t feed the fire! It never pays!')],[D('찬물! 노래를 불러라, 찬물!','Cold water! Do I have to sing it? Cold water!')],[D('…괜찮아. 불도 단골이지.','…It’s fine. The fire’s a regular.')]][Math.min(2,spill-1)],true)
    }
    if(n===3) ops.chat('busy',[D('셋이야. 의자가 모자라. 의자가 모자란 집이라고!','That’s three. We’re out of seats. We’re a place that runs out of seats!')])
    if((facts.sold??0)===2 && !n) ops.chat('shoes',[D('아저씨 신발 다섯 켤레 팔았대.','Seong-ho’s sold five pairs of shoes already.'),J('우리는?','And us?'),D('…마음은 많이 얻었지.','…We’ve won a lot of hearts.')])
    const act=kitchen.work(dt,{guests:waiting.map(g=>({...g,i:g.i})),helper:!!k.bowl,chores:true,ahead:service.over?6:3})
    if(act?.did==='give') service.give(act.guest,act.bowl),ops.save()
    if(act?.did==='helper'){
      facts.fedLee=(facts.fedLee??0)+1
      ops.talk([[D('나? …먹어 보고 알려 줄게.','Me? …I’ll have to test it.'),D('손님한테는 비밀인데, 맛있다.','Don’t tell the customers. It’s good.')],[D('또? 사장이 다 먹으면 뭐가 남아.','Another? If the boss eats it all, what’s left?')]][Math.min(1,facts.fedLee-1)],true)
    }
    // The last customer of the day has been smelling this since dawn.
    if(service.over && !facts.setout) facts.setout=1,setOut(ops)
    if(!service.over || !quiet(ops)) return false
    return play(ops,'sum',dt,[
      [facts.first==='well'?D('말 열 마리, 셔츠 열 벌… 밥 먹을 손님이 열이네.','Ten horses, ten shirts… that’s ten customers.'):D('말이 열이면 사람도 열이고… 손님이 열이네.','Ten horses means ten men… that’s ten customers.'),J('빈 달구지 여섯.','Six empty carts.'),D('그건 손님 아니잖아.','Those aren’t customers.'),J('올 때는 안 비었대.','They won’t come back empty.')],
      .8,
      [J('어디로 가는지만 모르네.','What we don’t know is where they’re going.'),D('…내일 아침밥 당번 너지?','…Is breakfast your turn tomorrow?'),J('어제 내가 했잖아.','I did it yesterday.'),D('그랬나. 그럼 내일도 네가 잘하겠네.','Did you? Then you’ll be in practice.')]
    ])
  },
  leave(ops){ops.game.held=null},
  skip(ops){ops.facts.sold=5}
}
