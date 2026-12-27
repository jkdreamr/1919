import {bearing,distance,point} from './field.js'
import {arrive} from './arrivals.js'
import {S,D,J,N,M,K,fire,west,south,ahead,face,hush,lines,names,near,put,saved,stage,steps} from './companyLife.js'

// The first night and the first morning with the company. Nobody shoots at
// anybody. A half-frozen man is brought in on an ox cart, written down, fed,
// and taught something he would rather not need.

// ---- One: Man-su's cart ----------------------------------------------------
const seat=[.12,-.5]
const rut=30.4
const ride=[
  lines('bank',
    N('이 강에서 내가 잃은 사람은 없어. 셋은 제 발로 빠졌고.','I’ve never lost anyone in this river. Three of them jumped.'),
    J('고맙…','Thank…'),
    N('그 말 또 하면 도로 건네준다.','Say that once more and I’ll take you back across.'),
    M('또 얼려 왔구먼. 산 사람 좀 데려와, 산 사람.','Another frozen one. Bring me a live one for a change.')),
  ops=>{
    ops.cart.go([[rut-3,32]],1.5)
    Object.assign(ops.who('namil'),{leaving:true})
    ops.send(ops.who('namil'),[[118,38],[122,52],[121,74],[118,104]],2.7)
    return true
  },
  lines('shoes',
    K('형, 총 쏴 봤어요?','Have you ever fired a gun?'),
    J('신발이 젖었어.','My shoes are wet.'),
    K('그게 쏴 봤다는 거예요, 아니라는 거예요?','Is that a yes or a no?'),
    M('젖었다는 거다.','It means they’re wet.')),
  (ops,dt)=>{
    if(ops.elapsed('far',dt)<1.4) return false
    if(ops.once('heard')) ops.game.emit('namil',ops.who('namil').hidden?point(120,60):ops.who('namil'))
    return ops.elapsed('far')>3.2
  },
  lines('alive',M('저 휘파람 들리면 살아 있는 거야. 시끄러워도 참아.','Hear that whistle? It means he’s alive. So put up with it.'),
    M('짚 속에 발 넣어. 발가락 열 개 다 있나 세 보고.','Get your feet in the straw. Count your toes while you’re there.')),
  ops=>{
    ops.aim(null,'','Stay awake on Man-su’s cart','')
    return ops.offer('straw',ahead(ops),'Push your feet into the straw',{time:.7,reach:3,front:-1}) || ops.cart.x<72
  },
  lines('toes',J('…아홉. 열.','…Nine. Ten.'),K('열 개면 붙었어요. 저번 사람은 여덟 개였는데.','Ten’s a pass. The last man only had eight.')),
  hush('look',1.6),
  lines('first',K('매형은 수레가 첫째, 누렁이가 둘째, 우리 누나가 셋째예요.','My brother-in-law loves his cart first, the ox second, and my sister third.'),
    M('수레는 말대꾸를 안 하거든.','The cart never answers back.')),
  hush('steam',1.8),
  lines('half',K('감자 먹어요. 반으로 쪼개면 두 개잖아요.','Have some potato. Break it in half and you’ve got two.')),
  ops=>ops.offer('potato',ops.who('deokjae'),'Take the half',{reach:3.4,front:-1}) || ops.cart.x<44,
  hush('hot',1.3),
  lines('hot',K('…왜요? 식었어요?','…What? Is it cold?'),J('아니. 뜨거워서.','No. It’s hot.')),
  hush('bite',1.4),
  lines('home',K('집에는 누구 있어요?','Who’s at home?')),
  hush('nobody',2.2),
  lines('wheel',M('덕재야. 바퀴 봐라.','Deok-jae. Watch the wheel.')),
  (ops,dt)=>{
    // The road gives way under the off wheel once he has been told.
    const {state}=ops.cart
    if(ops.cart.x>rut+3.4) return false
    if(ops.once('sank')) ops.game.emit('wood',ops.cart)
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
    const {cart}=ops,wheel=cart.beside(.75,-1.15)
    ops.aim(wheel,'Stuck wheel','Get the wheel out of the rut','')
    const free=ops.offer('push',wheel,'Put your shoulder to the wheel',{time:3.4,reach:2.4,front:.1})
    const pushing=ops.holding==='push'
    cart.state.strain=pushing
    cart.state.sunk=pushing?1-.35*Math.abs(Math.sin(ops.held*2.6)):1
    if(pushing && ops.held>1.5) ops.once('earn',[M('누렁아! 밥값 해라!','Come on, old girl! Earn your dinner!')])
    if(!free) return false
    Object.assign(cart.state,{sunk:0,strain:false})
    ops.game.emit('wood',cart)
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
    const over=steps(ops,'cart',ride,dt,input)
    const {cart,p}=ops
    if((ops.facts.at.cart??0)>=ride.length-3) ops.aim(p.d<16?ops.who('mentor'):ops.who('deokjae'),p.d<16?'Camp':'Deok-jae','Walk in with them before you freeze','')
    if(cart.arrived && !cart.moving && !ops.facts.ride && cart.d<19 && ops.once('parked')) put(ops,'mansu',-2.95,.95,{seated:true,face:fire})
    return distance(p,ops.who('mentor'))<9 && over
  }
}

// ---- Two: a line in the book -----------------------------------------------
const book=[
  ops=>{
    const him=ops.who('mentor')
    ops.aim(him,'Seong-ho','See what the old soldier wants','')
    him.still.face='player'
    him.holding='roster'
    ops.chat('count',[S('스물하나, 스물둘… 하나가 늘었군.','Twenty-one, twenty-two… One more than this morning.')])
    return near(ops,him,2.7)
  },
  lines('feet',S('발은?','How are the feet?'),J('열 개 다 있습니다.','All ten toes, sir.'),
    S('여기 이름을 적게. 손이 녹거든.','Write your name here. When your hand thaws.'),
    D('얼른 적어. 여기 적힌 순서대로 밥 준다.','Hurry up. They feed us in the order we’re written down.')),
  ops=>{
    ops.aim(ops.who('mentor'),'Seong-ho','Write your name in his book','')
    return ops.offer('brush',ops.who('mentor'),'Take the brush',{reach:2.8})
  },
  ops=>ops.write('한준서  ·  Han Jun-seo',names.junseo,'Write your name in Seong-ho’s book',{paper:true}),
  saved,
  lines('taught',S('획이 곧군. 누가 가르쳤나?','A steady hand. Who taught you?'),J('동생이…','My sister…')),
  hush('taught',2.3),
  lines('line',S('…한준서. 스물셋째 줄이네.','…Han Jun-seo. Line twenty-three.'),
    D('난 스물둘째 줄. 바로 위니까 형님이라고 불러.','I’m line twenty-two. Right above you, so call me “sir”.'),
    S('저녁마다 머리를 세네. 하나라도 비면 내가 찾으러 나가고.','I count heads every night. If one’s missing, I go out and look.')),
  hush('snow',1),
  lines('hired','Seong-ho|한준서. 스무 살. 농사 말고 또 뭘 할 줄 아나?|Han Jun-seo. Twenty. What do you do besides farming?',
    'Jun-seo|밥은 할 줄 압니다.|I can cook rice.','Dong-wook|합격이네.|You’re in.')
]
export const roster={
  resume(ops){ops.game.kind=''},
  update:(ops,dt,input)=>steps(ops,'roster',book,dt,input)
}

// ---- Three: twelve suppers -------------------------------------------------
const pot=point(-2,3),bucket=point(.35,3.95),lid=point(-.85,2.2),tub=point(1.35,6.2)
const eaters=['namil','mansu','lee','deokjae','mentor']
const thanks={
  namil:ops=>[(ops.facts.water??0)>1?N('사공이 먼저지. 어라, 물에 밥이 놀러 왔네.','Boatman first. Oh, look. Some rice has come to visit the water.'):
    N('사공이 먼저지. 고봉이네? 너 나 좋아하냐?','Boatman first. That’s a full bowl. Are you sweet on me?')],
  mansu:()=>[M('누렁이는 먹었나?','Has the ox eaten?'),D('우리보다 먼저요.','Before any of us.')],
  lee:()=>[D('고맙다, 스물셋째 줄.','Much obliged, line twenty-three.')],
  deokjae:()=>[K('형 건요?','Where’s yours?'),J('난 벌써 먹었지.','I’ve already eaten.'),K('언제요?','When?'),J('식기 전에 먹어.','Eat it while it’s hot.')],
  mentor:()=>[S('거짓말이 서투르군.','You’re a poor liar.')]
}
const meal=[
  lines('only','Seong-ho|저 웃는 녀석이 이동욱이다. 늘 저래.|The grinning one is Lee Dong-wook. He’s always like that.',
    'Dong-wook|안 웃으면 이가 부딪히거든.|If I stop smiling my teeth start chattering.',
    D('쌀은 그게 다야. 오늘 저녁 입이 열둘이고.','That’s all the rice there is. Twelve mouths tonight.')),
  ops=>{
    ops.aim(pot,'Cookfire','Make supper for everybody at the fire','')
    if(!ops.offer('rice',pot,'Pour in the rice',{time:.6,reach:2.3})) return false
    ops.game.emit('wood',pot)
    return true
  },
  ops=>{
    const {facts}=ops
    facts.water??=0
    if(!facts.water) ops.aim(bucket,'Water','Make it go round','')
    else ops.aim(lid,'Lid','Make it go round','One gourd feeds five · More water, more bowls')
    if(facts.water<3 && ops.offer('water',bucket,'Add a gourd of water',{reach:2})){
      facts.water++
      ops.game.emit('ceramic',pot)
      ops.talk([[D('밥.','Rice.'),D('죽.','Porridge.'),D('세숫물.','Bathwater.')][facts.water-1]],true)
    }
    if(!facts.water || !ops.offer('lid',lid,'Put the lid on',{reach:1.9})) return false
    ops.game.emit('wood',lid)
    return true
  },
  ops=>{
    // He comes in by the road, and is heard before he is seen.
    const n=ops.who('namil')
    if(ops.once('comes')){
      const spot=arrive(ops.game,[point(-1.2,31)],{min:22})[0]
      Object.assign(n,{x:spot.x,d:spot.d,hidden:false,still:null,leaving:false})
      ops.send(n,[[-1.6,24],[1,17],[1.2,9.4],[-2.6,5.6]],3.4)
      ops.game.emit('namil',n)
    }
    ops.aim(pot,'Pot','Keep it from burning','')
    if(!ops.offer('stir',pot,'Stir so it doesn’t burn',{time:2.6,reach:2.3})) return false
    put(ops,'namil',-3.45,4.35,{seated:true,face:fire})
    return true
  },
  ops=>near(ops,'namil',9),
  lines('smell',N('강에서부터 밥 냄새가 나더라. 거짓말이야. 이거 무슨 냄새냐?','I could smell rice from the river. I’m lying. What is that smell?'),
    D('스물셋째 줄이 한 거야.','Line twenty-three made it.')),
  ops=>{
    ops.aim(pot,'Pot','Get the bowls round while it’s hot','')
    if(!ops.offer('ladle',pot,'Fill the bowls',{time:1,reach:2.3})) return false
    ops.game.emit('ceramic',pot)
    ops.facts.fed=[]
    return true
  },
  ops=>{
    const {facts,game}=ops
    game.held='bowl'
    const left=eaters.filter(key=>!facts.fed.includes(key))
    if(!left.length) return true
    const next=left.find(key=>key!=='mentor')??'mentor'
    ops.aim(ops.who(next),ops.who(next).name,'Get the bowls round while it’s hot','')
    for(const key of left){
      const a=ops.who(key)
      if(game.queue.length>1) break
      const early=key==='mentor' && left.length>1
      if(!ops.offer(early?'early':'give'+key,a,'Give '+a.name+' his supper',{reach:2.1,height:.8,cost:early?1:0})) continue
      if(early){
        ops.once('early',[S('나는 끝에 주게.','Serve me last.')])
        continue
      }
      facts.fed.push(key)
      a.eating=true
      game.emit('ceramic',a)
      ops.talk(thanks[key](ops))
    }
    return false
  },
  hush('liar',.4),
  ops=>{
    ops.game.held=null
    const him=ops.who('mentor')
    ops.aim(him,'Seong-ho','Sit down for a minute','')
    ops.chat('old',[S('늙은이는 밤에 적게 먹네. 반은 자네가 들게.','Old men don’t eat much at night. You take half.')])
    if(!ops.offer('half',him,'Take the half bowl',{reach:2.4,height:.8})) return false
    ops.game.emit('ceramic')
    return true
  },
  lines('both',D('저 양반도 서툴러.','He’s no better at lying than you are.')),
  saved,
  lines('dishes',D('자, 설거지는 누가…','Right. Who’s washing the…'),J('내가 할게.','I’ll do it.'),
    D('첫날부터? 뭐 잘못했어?','On your first day? What did you do?')),
  ops=>{
    ops.prop('stack','stack',tub.x+.62,tub.d+.1)
    ops.aim(tub,'Wash tub','Wash up','')
    ops.game.held=ops.holding==='wash'?'wash':null
    if(!ops.offer('wash',tub,'Wash the bowls',{time:3.4,reach:2.1,height:.3})) return false
    put(ops,'lee',2.5,7,{face:tub})
    ops.game.emit('ceramic',tub)
    return true
  },
  lines('told',J('누가 시켰어. 전에.','Somebody told me to. A while ago.'),D('그래서 아직도 해?','And you’re still doing it?')),
  hush('told',2.4),
  lines('owe',D('…좋아. 아침밥은 내가 할게. 모레.','…All right. Breakfast’s on me. Day after tomorrow.'),
    N('난 새벽에 남쪽 숲 한 바퀴 돌고 온다. 휘파람 들리면 밥 안쳐.','I’ll walk the south woods before light. When you hear me whistle, put the rice on.'),
    D('들었지? 저 형이 안 불면 굶는 거야.','Hear that? If he doesn’t whistle, we don’t eat.')),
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
  lines('please',K('저도요. 한 발만. 딱 한 발.','Let me. One shot. Just one.'),M('네 누나가…','Your sister…'),K('누나 여기 없잖아요.','She’s not here, is she?')),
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
