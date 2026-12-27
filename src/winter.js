import {bearing,clamp,distance,point} from './field.js'
import {arrive} from './arrivals.js'
import {S,D,J,N,M,K,fire,west,south,ahead,face,hush,lines,names,near,put,saved,stage,steps} from './companyLife.js'

// The first night and the first morning with the company. Nobody shoots at
// anybody. A half-frozen man is brought in on an ox cart, written down, fed,
// and taught something he would rather not need.

// ---- One: Man-su's cart ----------------------------------------------------
const seat=[.12,-.5]
// Soft places under the snow: how far along the road, and which side of it.
// None of them is on the bridge.
const holes=[[89,.9],[81.5,-1],[74,.8],[66,-.1],[55,1],[45,-.9]]
const calls=[
  K('오른쪽! 구덩이요!','On the right! A hole!'),
  K('왼쪽이요!','Left side!'),
  // Wrong, and then right. Better to look.
  K('왼쪽! …아니, 숟가락 쥐는 쪽!','Left! …No, the hand you eat with!'),
  K('가운데! 한가운데!','In the middle! Right in the middle!'),
  K('또 오른쪽!','Right again!')
]
const bumps=[
  M('저게 구덩이다.','That was a hole.'),
  K('매형, 바퀴 하나 더 있어요?','Have we got a spare wheel?'),
  M('누렁이가 너보다 낫다.','The ox drives better than you do.')
]
// Somebody shouting doesn't wait for the end of the conversation.
const shout=(ops,line)=>{
  const {queue}=ops.game
  if(queue.length) queue.splice(1,0,line)
  else ops.talk([line])
}
function drive(ops,dt,input){
  const {facts,cart,game}=ops,{state}=cart
  const i=facts.hole??=0,[x,side=0]=holes[i]??[]
  // Left to herself she walks toward every soft place there is.
  const pull=input?.right||0
  state.tug=(state.tug??0)+(pull-(state.tug??0))*(1-Math.exp(-dt*8))
  // Looking back at the river, he lets his hands sink.
  game.held=Math.cos(ops.p.yaw-cart.yaw)>.25?'reins':null
  facts.lane=clamp((facts.lane??0)+dt*(pull?pull*1.7:clamp((side-(facts.lane??0))*4,-.3,.3)),-1.6,1.6)
  state.path=[[state.ox[0]-2.3,32+facts.lane]]
  state.pace=1.55
  facts.lurch=Math.max(0,(facts.lurch??0)-dt)
  state.sunk=Math.min(.8,facts.lurch)
  if(x===undefined) return
  if(cart.x-x<11 && calls[i] && ops.once('call'+i)) shout(ops,calls[i])
  if(cart.x>x) return
  facts.hole++
  if(Math.abs(cart.d-32-side)>.85){
    facts.missed=(facts.missed??0)+1
    if(facts.missed===3) ops.chat('driver',[M('…소 몰아 봤구먼.','…You’ve driven an ox before.'),J('논에서요.','In a paddy field.')])
    return
  }
  facts.bumps=(facts.bumps??0)+1
  facts.lurch=.8
  state.speed*=.3
  ops.p.pitch-=.05
  game.emit('wood',cart)
  if(bumps[facts.bumps-1]) shout(ops,bumps[facts.bumps-1])
}
function letGo({cart,game}){
  if(cart) delete cart.state.tug
  if(game.held==='reins') game.held=null
}
const ride=[
  lines('bank',
    N('이 강에서 내가 잃은 사람은 없어. 셋은 제 발로 빠졌고.','I’ve never lost anyone in this river. Three of them jumped.'),
    J('고맙…','Thank…'),
    N('그 말 또 하면 도로 건네준다.','Say that once more and I’ll take you back across.')),
  ops=>{
    ops.cart.go([[90,32]],1.2)
    Object.assign(ops.who('namil'),{leaving:true})
    ops.send(ops.who('namil'),[[118,38],[122,52],[121,74],[118,104]],2.7)
    return true
  },
  lines('reins',M('또 얼려 왔구먼. 고삐 잡아. 손을 놀려야 안 언다.','Another frozen one. Take the rope. Busy hands don’t freeze.')),
  ops=>{
    ops.facts.reins=1
    ops.save()
    return true
  },
  lines('knows',M('누렁이가 길을 안다. 구덩이도 알고. 꼭 그리로 가.','The ox knows the road. She knows the holes, too. Goes straight for them.')),
  lines('shoes',
    K('형, 총 쏴 봤어요?','Have you ever fired a gun?'),
    J('신발이 젖었어.','My shoes are wet.'),
    K('그게 쏴 봤다는 거예요, 아니라는 거예요?','Is that a yes or a no?'),
    M('젖었다는 거다.','It means they’re wet.')),
  (ops,dt)=>{
    if(ops.elapsed('far',dt)<.6) return false
    if(ops.once('heard')) ops.game.emit('namil',ops.who('namil').hidden?point(120,60):ops.who('namil'))
    return ops.elapsed('far')>2.2
  },
  lines('alive',M('저 휘파람 들리면 살아 있는 거야. 시끄러워도 참아.','Hear that whistle? It means he’s alive. So put up with it.')),
  lines('toes',M('짚 속에 발 넣어. 발가락 열 개 다 있나 세 보고.','Get your feet in the straw. Count your toes while you’re there.'),
    J('…아홉. 열.','…Nine. Ten.'),K('열 개면 붙었어요. 저번 사람은 여덟 개였는데.','Ten’s a pass. The last man only had eight.')),
  hush('look',1),
  lines('first',K('매형은 수레가 첫째, 누렁이가 둘째, 우리 누나가 셋째예요.','My brother-in-law loves his cart first, the ox second, and my sister third.'),
    M('수레는 말대꾸를 안 하거든.','The cart never answers back.')),
  lines('half',K('감자 먹어요. 반으로 쪼개면 두 개잖아요.','Have some potato. Break it in half and you’ve got two.')),
  (ops,dt)=>{
    // It is offered once. After that it is his own dinner.
    if(ops.offer('potato',ops.who('deokjae'),'Take the half',{reach:3.4,front:-1})) return true
    if(ops.elapsed('offered',dt)<8 && ops.cart.x>41) return false
    ops.facts.potato='his'
    return true
  },
  ops=>ops.facts.potato?ops.tell('his',[K('안 먹어요? …그럼 둘 다 내 거.','You don’t want it? …Then I’ve got two.')]):
    ops.tell('hot',[K('…왜요? 식었어요?','…What? Is it cold?'),J('아니. 뜨거워서.','No. It’s hot.')]),
  lines('home',K('집에는 누구 있어요?','Who’s at home?')),
  hush('nobody',2.2),
  lines('wheel',M('덕재야. 바퀴 봐라.','Deok-jae. Watch the wheel.')),
  (ops,dt)=>{
    // The road gives way under the off wheel once he has been told.
    const {state}=ops.cart
    if(ops.cart.x>42) return false
    ops.facts.reins=0
    if(ops.once('sank')) ops.game.emit('wood',ops.cart),ops.facts.rut=[ops.cart.x,ops.cart.d]
    state.path=null
    state.speed=0
    state.sunk=Math.min(1,(state.sunk||0)+dt*2.4)
    return state.sunk>=1
  },
  ops=>{
    ops.once('stuck',[M('보라니까.','I said watch it.'),K('봤어요. 빠지는 거 봤어요.','I did. I watched it go into the rut.')])
    ops.aim(null,'','Get down and help with the wheel','')
    if(!ops.offer('down',ahead(ops),'Climb down',{reach:3,front:-1})) return false
    ops.facts.ride=0
    ops.riding=null
    const spot=ops.cart.beside(1.5,-1.5)
    ops.glide(spot.x,spot.d,.8)
    ops.save()
    return true
  },
  ops=>{
    // A wheel doesn't want pushing. It wants rocking, and letting go in time.
    const {cart,facts,game}=ops,{state}=cart,wheel=cart.beside(.75,-1.15),n=facts.rocks??=0
    ops.aim(wheel,'Stuck wheel','Rock the wheel out of the rut','Push, and let go when it lifts')
    const heaved=ops.offer('push',wheel,'Put your shoulder to the wheel',{time:1.7,until:.5,reach:2.4,front:.1})
    const held=ops.holding==='push'?ops.held:0
    state.strain=!!held
    state.sunk=1-.2*n-.42*Math.sin(Math.min(1,held/.95)*Math.PI/2)*(held>1.35?.5:1)
    if(held>.85 && !ops.lifted) ops.lifted=1,game.emit('wood',cart)
    if(!held) ops.lifted=0
    if(!heaved) return false
    if(ops.spoiled && (facts.hung=(facts.hung??0)+1)<4){
      ops.chat('hang',[M('매달리지 말고 놔. 흔들어야 나온다.','Don’t hang on it, let go. You’ve got to rock it.')])
      return false
    }
    facts.rocks++
    if(n===0) ops.talk([M('그렇지. 한 번 더!','That’s it. Once more!')],true)
    if(n===1) ops.talk([M('누렁아! 밥값 해라!','Come on, old girl! Earn your dinner!')],true)
    if(n<2) return false
    Object.assign(state,{sunk:0,strain:false})
    game.emit('wood',cart)
    cart.go([[8,32],[1.4,29.5],[.5,24],[.35,15.6]],1.6)
    ops.save()
    return true
  },
  ops=>{
    const a=ops.who('deokjae')
    a.beside=null
    ops.guide(a,[[20,33.6],[5,33.2],[-1.2,28],[.9,20],[1.9,12],[1.3,6.6]],2.9)
    return true
  },
  lines('walk',M('이제 걸어. 땀 식으면 그땐 진짜 언다.','Now walk. Sit down in that sweat and you’ll freeze for good.')),
  lines('letter',K('형 글 써요?','Can you write?'),J('조금.','A little.'),
    K('우리 누나한테 편지 하나만 써 줘요. 나 총 받았다고.','Write to my sister for me? Say they gave me a rifle.'),
    M('받았냐?','Did they?'),K('편지 도착할 때쯤이면요.','They will have, by the time it gets there.'))
]
const camp={mentor:[-1.1,5,.4],lee:[-3.85,2.75,1.6,{seated:true,pose:'warm'}],rifle0:[-3,6.6,2.6,{seated:true}],rifle1:[2.3,3.9,-1.6],rifle2:[.4,.4,-.9,{seated:true}]}

export const cart={
  enter(ops){
    Object.assign(ops.facts,{snow:1,snowing:.75,night:.35,ride:1})
    ops.hitch({x:111,d:32,yaw:west,load:'straw'})
    stage(ops,{...camp,namil:[111.6,33.9,south],mansu:[107.6,30.7,west],deokjae:[109.6,33.6,west]},[111,32,west,-.1])
    ops.who('mansu').beside=[-1.25,2.75]
    ops.who('deokjae').beside=[1.5,1.35]
    face(ops,'namil')
  },
  resume(ops){
    ops.game.kind=''
    if(ops.facts.ride) ops.riding=seat
  },
  update(ops,dt,input){
    const {cart,p,facts}=ops
    for(const [i,[x,side]] of holes.entries()) ops.prop('hole'+i,'hole',x,32+side,{yaw:Math.PI/2+.2*Math.sin(i*2.3)})
    if(facts.rut) ops.prop('rut','hole',facts.rut[0]+.6*Math.sin(cart.yaw+Math.PI/2),facts.rut[1]+.6*Math.cos(cart.yaw+Math.PI/2),{hidden:!cart.moving && facts.ride})
    ops.perch=facts.ride?.16-.3*(cart.state.sunk||0):undefined
    if(facts.reins){
      ops.aim(null,'','Keep Man-su’s cart out of the holes','A and D to pull the rope')
      drive(ops,dt,input)
    }else if(cart?.state.tug!=null) letGo(ops)
    const over=steps(ops,'cart',ride,dt,input)
    if((ops.facts.at.cart??0)>=ride.length-3) ops.aim(p.d<16?ops.who('mentor'):ops.who('deokjae'),p.d<16?'Camp':'Deok-jae','Walk in with them before you freeze','')
    if(cart.arrived && !cart.moving && !ops.facts.ride && cart.d<19 && ops.once('parked')) put(ops,'mansu',-2.95,.95,{seated:true,face:fire})
    return distance(p,ops.who('mentor'))<9 && over
  },
  leave(ops){
    ops.perch=undefined
    letGo(ops)
  }
}

// ---- Two: a line in the book -----------------------------------------------
const book=[
  ops=>{
    const him=ops.who('mentor')
    him.still.face='player'
    him.holding='roster'
    ops.chat('count',[S('스물하나, 스물둘… 하나가 늘었군.','Twenty-one, twenty-two… One more than this morning.')])
    if(near(ops,him,4)) ops.once('feet',[S('발은?','How are the feet?'),J('열 개 다 있습니다.','All ten toes, sir.')])
    ops.aim(him,'Seong-ho','See what the old soldier wants','')
    // He asks after the feet first.
    return ops.game.queue.length<2 && ops.offer('brush',him,'Take the brush',{reach:2.8})
  },
  ops=>{
    // The hand is busy, so he can be told things.
    ops.once('order',[S('여기 이름을 적게. 손이 녹거든.','Write your name here. When your hand thaws.'),
      D('얼른 적어. 여기 적힌 순서대로 밥 준다.','Hurry up. They feed us in the order we’re written down.'),
      S('저녁마다 머리를 세네. 하나라도 비면 내가 찾으러 나가고.','I count heads every night. If one’s missing, I go out and look.')])
    return ops.write('한준서  ·  Han Jun-seo',names.junseo,'Write your name in Seong-ho’s book',{paper:true})
  },
  saved,
  lines('taught',S('획이 곧군. 누가 가르쳤나?','A steady hand. Who taught you?'),J('동생이…','My sister…')),
  hush('taught',1.8),
  lines('line',S('…한준서. 스물셋째 줄이네.','…Han Jun-seo. Line twenty-three.'),
    D('난 스물둘째 줄. 바로 위니까 형님이라고 불러.','I’m line twenty-two. Right above you, so call me “sir”.')),
  lines('hired','Seong-ho|한준서. 스무 살. 농사 말고 또 뭘 할 줄 아나?|Han Jun-seo. Twenty. What do you do besides farming?',
    'Jun-seo|밥은 할 줄 압니다.|I can cook rice.','Dong-wook|합격이네.|You’re in.')
]
export const roster={
  resume(ops){ops.game.kind=''},
  update:(ops,dt,input)=>steps(ops,'roster',book,dt,input)
}

// ---- Three: twelve suppers -------------------------------------------------
// Water and lid on the open side of the frame, where the cook sees into the pot.
const pot=point(-2,3),bucket=point(-1.32,1.86),lid=point(-2.66,1.84)
// The tub is in the firelight, and the dry bowls go down three metres from it.
const tub=point(1.05,4.35),dry=point(.75,1.2)
const eaters=['namil','mansu','lee','deokjae','mentor']
// How many bowls a handful makes, by how much water goes on it.
const shares=[0,3,5,7]
const plenty=ops=>ops.facts.helpings>eaters.length
const thanks={
  namil:ops=>[(ops.facts.water??0)>1?N('사공이 먼저지. 어라, 물에 밥이 놀러 왔네.','Boatman first. Oh, look. Some rice has come to visit the water.'):
    N('사공이 먼저지. 고봉이네? 너 나 좋아하냐?','Boatman first. That’s a full bowl. Are you sweet on me?')],
  mansu:()=>[M('누렁이는 먹었나?','Has the ox eaten?'),D('우리보다 먼저요.','Before any of us.')],
  lee:()=>[D('고맙다, 스물셋째 줄.','Much obliged, line twenty-three.')],
  deokjae:ops=>plenty(ops)?[K('형 건요?','Where’s yours?'),J('여기. 물 밑에.','Here. Under the water.')]:
    [K('형 건요?','Where’s yours?'),J('난 벌써 먹었지.','I’ve already eaten.'),K('언제요?','When?'),J('식기 전에 먹어.','Eat it while it’s hot.')],
  mentor:ops=>plenty(ops)?[S('밥알을 셀 수 있겠군. 나는 세는 게 일이네만.','I could count the rice in this. Counting is my job, mind you.')]:[S('거짓말이 서투르군.','You’re a poor liar.')]
}
// What they say when the pot is empty and they have had nothing.
const nothing={
  namil:N('난 강에서 먹었어. 이만한 놈으로.','I ate at the river. A fish this big.'),
  mansu:M('난 누렁이랑 먹었다.','I ate with the ox.'),
  lee:D('난 냄새로 배불러.','The smell was plenty.'),
  deokjae:K('난 벌써 먹었죠.','I’ve already eaten.'),
  mentor:S('늙은이는 밤에 적게 먹네.','Old men don’t eat much at night.')
}
const halves={
  mentor:S('늙은이는 밤에 적게 먹네. 반은 자네가 들게.','Old men don’t eat much at night. You take half.'),
  deokjae:K('반으로 쪼개면 두 개잖아요.','Break it in half and you’ve got two.'),
  lee:D('반 먹어. 이자는 붙는다.','Take half. I charge interest.'),
  namil:N('반 먹어. 고맙단 말만 하지 마.','Take half. Just don’t thank me.'),
  mansu:M('누렁이도 반은 남긴다. 먹어.','Even the ox leaves half. Eat.')
}
// A pot has its own clock. Lift the lid when it jumps, not before, not after.
function boil(ops,dt){
  const {facts,game}=ops,b=facts.boil??={n:0,t:0,rest:3.2,peeks:0,lost:0}
  const patience={story:3,resistance:2.2,veteran:1.7}[game.difficulty]??2.2
  b.t+=dt
  const up=b.t-b.rest
  ops.prop('lid','lid',pot.x,pot.d,{y:1.04+(up>0?.035*Math.abs(Math.sin(up*17)):0),yaw:up>0?.2*Math.sin(up*9):0})
  if(up>0 && Math.floor(up/.24)!==ops.rattle) ops.rattle=Math.floor(up/.24),game.emit('ceramic',pot)
  if(ops.offer('peek',pot,'Lift the lid',{reach:2.4,front:.2})){
    if(up>0){
      Object.assign(b,{n:b.n+1,t:0,rest:[0,4.4,2.6][b.n+1]??3})
      game.emit('hiss',pot)
    }else{
      // Every look lets the heat out.
      b.t=Math.max(0,b.t-1.2)
      if(++b.peeks<3) ops.talk([[D('자꾸 열면 설어.','Keep opening it and it’ll never cook.')],[D('밥 도망 안 간다.','The rice isn’t going to run away.')]][b.peeks-1])
    }
  }
  if(up>patience){
    Object.assign(b,{n:b.n+1,t:0,rest:4,lost:b.lost+1})
    game.emit('hiss',pot)
    if(b.lost<3) ops.talk([[D('넘쳤다. 불이 먼저 먹네.','Over it goes. The fire’s eating before we do.')],[D('불이 두 그릇째야.','That’s the fire’s second helping.')]][b.lost-1])
  }
  return b.n>=3
}
// Bowls come through the air one at a time, each a little sooner than the last.
const flights=[1.05,.95,.85,.8,.7]
function toss(ops,dt,input){
  const {facts,game,p}=ops,lee=ops.who('lee'),t=facts.toss??={n:0,caught:0,t:-1.6}
  const pressed=input?.interact && !ops.pressing
  ops.pressing=!!input?.interact
  const there=distance(p,dry)<1.5
  ops.aim(there?lee:dry,there?'Dong-wook':'Dry bowls',there?'Catch the bowls':'Stand where he can throw to you',there?t.n?t.caught+' of '+t.n+' caught':'E as it reaches your hands':'')
  for(let i=0;i<t.caught;i++) ops.prop('dry'+i,'bowl',dry.x,dry.d-.55,{y:.045*i})
  if(t.n>=flights.length) return true
  if(lee.path || !there && !t.up || t.t<0 && game.queue.length>1) return false
  t.t+=dt
  if(t.t<0) return false
  const k=t.t/flights[t.n]
  if(!t.up) t.up=1,t.fumbled=0,ops.fired=null,game.emit('cloth',lee)
  if(pressed && k<.6) t.fumbled=1
  // It comes to his chest wherever he is standing.
  const hands=point(p.x+.45*Math.sin(p.yaw),p.d+.45*Math.cos(p.yaw)),q=Math.min(1.12,k)
  const bowl=point(lee.x+(hands.x-lee.x)*q,lee.d+(hands.d-lee.d)*q)
  ops.prop('fly','bowl',bowl.x,bowl.d,{y:1.05+3.1*q*(1-q)*(q>1?3:1),yaw:k*7})
  const got=k>.6 && !t.fumbled && ops.offer('catch',bowl,'Catch it',{reach:4,front:-1,height:1.1,cost:-3})
  if(!got && k<1.12) return false
  ops.unprop('fly')
  game.emit(got?'ceramic':'soil',p)
  if(got) t.caught++
  else ops.prop('snow'+t.n,'bowl',hands.x-.2+.1*t.n,hands.d+.2,{y:-.02,yaw:t.n})
  if(!got && t.n-t.caught===0) ops.chat('snow',[D('괜찮아. 눈이 받았어.','It’s all right. The snow caught it.')])
  Object.assign(t,{n:t.n+1,up:0,t:-.9})
  // He stops with the next one in his hand.
  if(t.n===2) t.t=-2.4,ops.talk([J('누가 시켰어. 전에.','Somebody told me to. A while ago.'),D('그래서 아직도 해?','And you’re still doing it?')])
  return false
}
const meal=[
  ops=>{
    const told=ops.tell('only',['Seong-ho|저 웃는 녀석이 이동욱이다. 늘 저래.|The grinning one is Lee Dong-wook. He’s always like that.',
      'Dong-wook|안 웃으면 이가 부딪히거든.|If I stop smiling my teeth start chattering.',
      D('쌀은 그게 다야. 오늘 저녁 입이 열둘이고.','That’s all the rice there is. Twelve mouths tonight.')])
    if(ops.facts.pan) return told
    ops.aim(pot,'Cookfire','Make supper for everybody at the fire','')
    if(ops.offer('rice',pot,'Pour in the rice',{reach:2.3})) ops.facts.pan=1,ops.game.emit('soil',pot)
    return false
  },
  ops=>{
    const {facts}=ops
    facts.water??=0
    ops.aim(facts.water?lid:bucket,facts.water?'Lid':'Water','Make it go round',
      facts.water?shares[facts.water]+' bowls, and '+eaters.length+' at this fire besides you':'More water, more bowls. Less supper in each')
    if(facts.water<3 && ops.offer('water',bucket,'Add a gourd of water',{reach:2,cost:-ops.gaze(bucket,.2)*6})){
      facts.water++
      ops.game.emit('slosh',pot)
      ops.talk([[D('밥.','Rice.'),D('죽.','Porridge.'),D('세숫물.','Bathwater.')][facts.water-1]],true)
    }
    if(!facts.water || !ops.offer('lid',lid,'Put the lid on',{reach:1.9,cost:-ops.gaze(lid,.2)*6})) return false
    ops.game.emit('wood',lid)
    ops.save()
    return true
  },
  (ops,dt)=>{
    // He comes in by the road while the pot has to be watched.
    const n=ops.who('namil')
    ops.once('jumps',[D('뚜껑이 들썩이면 열어. 늦으면 불이 먹는다.','When the lid jumps, lift it. Too late and the fire gets it.')])
    if(ops.once('comes')){
      const spot=arrive(ops.game,[point(-1.2,31)],{min:22})[0]
      Object.assign(n,{x:spot.x,d:spot.d,hidden:false,still:null,leaving:false})
      ops.send(n,[[-1.6,24],[1,17],[1.2,9.4],[-2.6,5.6]],3.4)
      ops.game.emit('namil',n)
    }
    if(!n.path && !n.still) put(ops,'namil',-3.45,4.35,{seated:true,face:fire})
    if(near(ops,n,9)) ops.chat('smell',[N('강에서부터 밥 냄새가 나더라. 거짓말이야. 이거 무슨 냄새냐?','I could smell rice from the river. I’m lying. What is that smell?'),
      D('스물셋째 줄이 한 거야.','Line twenty-three made it.')])
    if((ops.facts.boil?.n??0)<3){
      ops.aim(pot,'Pot','Lift the lid when it jumps','')
      boil(ops,dt)
      return false
    }
    return near(ops,n,9) && !n.path
  },
  ops=>{
    ops.facts.helpings=Math.max(2,shares[ops.facts.water]-(ops.facts.boil?.lost??0))
    ops.facts.fed=[]
    ops.unprop('lid')
    ops.game.emit('ceramic',pot)
    return true
  },
  ops=>{
    const {facts,game}=ops
    const left=eaters.filter(key=>!facts.fed.includes(key)),bowls=facts.helpings-facts.fed.length
    game.held=bowls>0 && left.length?{kind:'bowl',rice:true}:null
    if(!left.length || bowls<1){
      facts.unfed=left
      return true
    }
    const next=left.find(key=>key!=='mentor')??'mentor'
    ops.aim(ops.who(next),ops.who(next).name,left.length>bowls?'Decide who eats':'Get the bowls round while it’s hot',
      (bowls>1?bowls+' bowls':'One bowl')+' left · '+left.length+' without')
    for(const key of left){
      const a=ops.who(key)
      if(game.queue.length>1) break
      const early=key==='mentor' && left.length>1
      if(!ops.offer(early?'early':'give'+key,a,'Give '+a.name+' his supper',{reach:2.1,height:.8,cost:early?1:0})) continue
      if(early && ops.once('early',[S('나는 끝에 주게.','Serve me last.')])) continue
      facts.fed.push(key)
      a.eating=true
      game.emit('ceramic',a)
      ops.talk(thanks[key](ops))
    }
    return false
  },
  ops=>{
    const {unfed}=ops.facts
    return !unfed.length || ops.tell('nothing',[...unfed.slice(0,3).map(key=>nothing[key]),J('…다들 거짓말이 서투르네요.','…You’re all poor liars.')])
  },
  ops=>{
    // Whoever got a bowl gives him half of it.
    const {facts}=ops
    if(plenty(ops)) return true
    const key=facts.fed.includes('mentor')?'mentor':facts.fed.at(-1),him=ops.who(key)
    ops.aim(him,him.name,'See what he is holding out','')
    ops.once('old',[halves[key]])
    if(!ops.offer('half',him,'Take the half bowl',{reach:2.4,height:.8})) return false
    ops.game.emit('ceramic')
    if(key==='mentor') ops.talk([D('저 양반도 서툴러.','He’s no better at lying than you are.')])
    return true
  },
  saved,
  ops=>{
    // Nobody rinses bowls with a rifle in his hands.
    ops.who('lee').unarmed=true
    put(ops,'lee',tub.x-.1,tub.d+.55,{face:'player'})
    ops.aim(dry,'Wash tub','Wash up','')
    return ops.tell('dishes',[D('자, 설거지는 누가…','Right. Who’s washing the…'),J('내가 할게.','I’ll do it.'),
      D('첫날부터? 뭐 잘못했어?','On your first day? What did you do?'),D('그럼 받아. 난 헹구고 넌 쌓고.','Catch, then. I rinse, you stack.')]) && near(ops,'lee',4.8)
  },
  toss,
  ops=>{
    ops.game.held=null
    const {toss:{caught}}=ops.facts
    return ops.tell('owe',[caught===flights.length?D('하나도 안 떨어뜨렸네. 재미없게.','Not one dropped. You’re no fun.'):D('그릇은 멀쩡해. 설거지는 다시 하자.','The bowls are fine. The washing-up isn’t.'),
      D('…좋아. 아침밥은 내가 할게. 모레.','…All right. Breakfast’s on me. Day after tomorrow.'),
      N('난 새벽에 남쪽 숲 한 바퀴 돌고 온다. 휘파람 들리면 밥 안쳐.','I’ll walk the south woods before light. When you hear me whistle, put the rice on.'),
      D('들었지? 저 형이 안 불면 굶는 거야.','Hear that? If he doesn’t whistle, we don’t eat.')])
  },
  hush('night',.8),
  ops=>ops.cut('Next morning')
]
export const supper={
  enter(ops){
    put(ops,'deokjae',-1.05,1.2,{seated:true,face:fire})
    put(ops,'mansu',-2.95,.95,{seated:true,face:fire})
    put(ops,'mentor',-1.45,4.95,{seated:true,face:fire})
  },
  resume(ops){ops.game.kind=''},
  update(ops,dt,input){
    ops.facts.night=Math.min(1,(ops.facts.night??.35)+dt/60)
    ops.prop('bag','slack',-.35,1.55)
    ops.prop('bucket','gourd',bucket.x,bucket.d)
    ops.prop('tub','tub',tub.x,tub.d)
    return steps(ops,'supper',meal,dt,input)
  },
  leave(ops){
    ops.game.held=null
    ops.who('lee').unarmed=false
  }
}

// ---- Four: something that isn't a man ----------------------------------------
export const jars=[['jar0',-13.6,-18.5],['jar1',-10.4,-22],['jar2',-12.6,-26.5]]
export const farJars=[['jar3',-15.2,-36.4],['jar4',-9.6,-37.2]]
const line=point(-11.9,-9.2)
const whole=(ops,list)=>list.filter(([id])=>ops.thing(id)?.state!=='broken')
// A shot from somebody nobody expected it of.
function fires(ops,id,dt){
  const boy=ops.who('deokjae'),thing=ops.thing(id)
  if(thing.state==='broken') return true
  const [,x,d]=farJars.find(([name])=>name===id)
  boy.still.yaw=bearing(boy,point(x,d))
  boy.aim=1
  boy.taking=(boy.taking??0)+dt
  if(boy.taking<1.7) return false
  Object.assign(boy,{taking:0,fire:1,aim:0})
  ops.game.emit('ally',boy)
  ops.set(id,'broken',boy)
  return true
}
const shoot=[
  ops=>{
    const him=ops.who('mansu')
    ops.aim(him,'Man-su','See why Man-su is setting out jars','')
    him.still.face='player'
    if(near(ops,him,6)) ops.chat('jars',[M('이리 와. 김치 떨어진 독이 다섯 개 있다.','Come here. I’ve got five jars with no kimchi in them.')])
    if(!ops.offer('gun',him,'Take the rifle',{time:.5,reach:2.4})) return false
    ops.game.kind='long'
    ops.game.ammo.long=6
    return true
  },
  lines('breath',M('들이쉬고, 반만 뱉고, 멈춰. 마누라한테 대꾸하기 전처럼.','Breathe in. Let half of it out. Stop. Like before you answer your wife.'),
    D('얘 장가 안 갔어요.','He isn’t married.'),M('그러니까 지금 배워야지.','Then he’d better learn now.')),
  ops=>{
    // Last night's supper hasn't been forgotten.
    const {unfed=[],water}=ops.facts
    if(unfed.includes('lee') || water===3) ops.once('belly',[D('방금 그거 천둥 아니야. 내 배야.','That wasn’t thunder. That was my stomach.'),M('조용히 시켜. 독 놀란다.','Tell it to hush. You’ll frighten the jars.')])
    return true
  },
  ops=>{
    const {facts,p}=ops,left=whole(ops,jars)
    const [id,x,d]=left[0]??[]
    facts.broke??=0
    if(3-left.length>facts.broke){
      facts.broke=3-left.length
      ops.talk([[D('어. 맞았다. 저거 맞았어.','Oh. He hit it. He actually hit it.'),M('어깨에 힘 빼고. 총 도망 안 간다.','Loosen that shoulder. The rifle isn’t going anywhere.'),
        M('됐다. 이제 물 심부름은 못 시키겠네.','That’ll do. I can’t send you for water any more.')][facts.broke-1]],true)
      facts.shots=p.shotAt
    }else if(p.shotAt!==undefined && p.shotAt!==facts.shots && ops.clock-p.shotAt>.5){
      facts.shots=p.shotAt
      facts.missed=(facts.missed??0)+1
      if(facts.missed<4) ops.talk([[D('땅은 맞혔네.','You hit the ground.'),D('또 땅. 땅은 잘 맞혀.','Ground again. He’s very good at ground.'),
        M('독은 도망 안 가. 숨부터 멈추고.','The jar won’t run. Hold your breath first.')][facts.missed-1]],true)
    }
    if(!id) return true
    ops.aim(point(x,d),'Empty jar','Break the three near jars',distance(p,line)>6?'Shoot from the line beside Man-su':'Aim · Stand still · Fire between two breaths')
    ops.mark={x,d,y:.35}
    return false
  },
  ops=>ops.tell('please',[K('저도요. 한 발만. 딱 한 발.','Let me. One shot. Just one.'),M('네 누나가…','Your sister…'),K('누나 여기 없잖아요.','She’s not here, is she?'),
    ...ops.facts.unfed?.includes('deokjae')?[K('굶으면 눈이 밝아진대요.','They say you see better on an empty stomach.')]:[]]),
  (ops,dt)=>{
    const boy=ops.who('deokjae'),spot=point(line.x-1.3,line.d-.5)
    ops.aim(boy,'Deok-jae','Let him have his one shot','')
    if(ops.once('takes')) put(ops,'deokjae',spot.x,spot.d,{yaw:bearing(spot,point(-15.2,-36.4))})
    return distance(boy,spot)<.6 && fires(ops,'jar3',dt)
  },
  hush('far',1.1),
  lines('wind',M('…바람이 도왔네.','…The wind helped.')),
  (ops,dt)=>fires(ops,'jar4',dt),
  hush('again',.8),
  lines('busy',D('바람이 참 부지런하네요.','That’s a hard-working wind.')),
  ops=>{
    ops.aim(ops.who('mansu'),'Man-su','Hear what Man-su doesn’t want the boy to hear','')
    if(ops.once('aside')) put(ops,'mansu',-8.6,-6.4,{face:'player'})
    return near(ops,'mansu',3.2) && distance(ops.who('mansu'),point(-8.6,-6.4))<1.2
  },
  lines('never',M('잘 쏜다고 하지 마라. 그럼 저놈 집에 안 가.','Don’t tell him he’s good. He’d never go home.')),
  lines('good',K('형, 봤죠? 저 잘 쏘죠?','You saw that, didn’t you? I’m good, aren’t I?')),
  ops=>{
    // Answered with the feet: walk over to one of them.
    const boy=ops.who('deokjae'),man=ops.who('mansu')
    boy.still.face='player'
    ops.aim(boy,'Deok-jae','Answer him','Tell him yourself, or leave it to Man-su')
    if(ops.offer('truth',boy,'“You’re good.”',{reach:2.6})){
      ops.game.deeds.add('praised')
      boy.glad=true
      ops.talk([J('…잘 쏘더라.','…You’re good.'),K('그쵸! 매형, 들었죠!','See! Did you hear that?'),M('못 들었다.','No.')])
      return true
    }
    if(ops.offer('breeze',man,'“There was a bit of wind.”',{reach:2.6})){
      ops.talk([J('바람이 좀 불더라.','There was a bit of wind.'),K('형까지!','Not you too!'),M('…빚졌네.','…I owe you one.')])
      return true
    }
    return false
  },
  ops=>{
    if(ops.once('counts')) put(ops,'mentor',-7.8,-3.4,{face:'player'})
    ops.aim(ops.who('mentor'),'Seong-ho','Find out what is wrong with the count','')
    return !ops.game.queue.length && near(ops,'mentor',5)
  },
  lines('short',S('스물하나, 스물둘… 하나가 비네.','Twenty-one, twenty-two… One short.'),
    D('남일이 형이요. 해 뜨고도 휘파람이 없었어요.','It’s Nam-il. Sun’s up, and nobody’s heard him whistle.'),
    S('자네 눈이 밝더군. 같이 가 주겠나?','You have good eyes. Would you come with me?'))
]
export const range={
  enter(ops){
    Object.assign(ops.facts,{night:0,snowing:.12})
    ops.cart.place(3.1,20.4,Math.PI/2)
    ops.cart.state.load=null
    stage(ops,{mansu:[-10.7,-8.3,south],lee:[-14.6,-7.4,2.6],deokjae:[-9.3,-9.6,south],mentor:[-1,5,0],
      rifle0:[-3.3,1.6,.6,{seated:true}],rifle1:[1.8,4.4,-1.6]},[-6.2,-3.4,-2.35,-.03])
  },
  resume(ops){if((ops.facts.at?.range??0)<1) ops.game.kind=''},
  update:(ops,dt,input)=>steps(ops,'range',shoot,dt,input)
}
