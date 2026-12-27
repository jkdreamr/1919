import {distance,point} from './field.js'
import {S,D,J,N,M,K,fire,west,east,north,south,ahead,hush,lines,near,put,stage,steps} from './companyLife.js'

// It is his turn to make breakfast. There are more mouths than yesterday and
// a handful of rice, so two of them take the cart out for more.
const pot=point(-2,3),bin=point(-3.6,1.5),bucket=point(-1.32,1.86),tub=point(1.35,6.2)
const guests=[['bokrye',1.9,1.6],['granny',1.5,3.2],['makmother',1.1,4.4],['makdong',2.2,4.2],['miller',-5.2,3.3],['millgirl',-5,2.2],['geumsun',3.4,2.6],['bonggu',3.6,3.6],['buni',2.8,3]]
const count=['없음','하나','둘','셋','넷','다섯','여섯','일곱','여덟','아홉']
// Two sheets he has written for Deok-jae's sister, side by side on the tail of the cart.
const sheets=ops=>[['supper',-.32],['rifle',.32]].map(([id,right])=>[id,ops.cart.beside(right,-.86)])
// He turns round to wave three times, because he is that sort.
const waves=[[5.5,9],[12,15.5],[18.5,22.5]]
const breakfast=[
  ops=>{
    ops.once('turn',[D('오늘 아침은 네 차례야.','It’s your turn to make breakfast.'),J('알아.','I know.'),D('나 아직 눈 안 떴다. 냄새 나면 뜰게.','My eyes are still shut. I’ll open them when I smell something.')])
    ops.aim(bin,'Rice sack','Make breakfast for everybody at the fire','')
    if(ops.game.queue.length>1 || !ops.offer('sack',bin,'Look in the rice sack',{reach:2,height:.4})) return false
    ops.game.emit('cloth')
    ops.talk(ops.game.deeds.has('riceKept')?[J('…쌀이 있는데요?','…But there’s rice.'),S('버들골 사람들 걸세. 샘골까지 사흘을 먹어야 해.','That’s for the Willow Hollow people. It has to last them three days, all the way to Spring Hollow.'),J('…그럼 우리 건 한 줌.','…Then ours is a handful.')]:
      [J('…한 줌.','…A handful.')])
    ops.talk([D('입은 서른하난데.','And thirty-one mouths.'),J('눈 감고 있다며.','I thought your eyes were shut.'),D('귀로 셌어.','I counted by ear.')])
    return true
  },
  ops=>{
    // Dong-wook names it by the sound. The number is the cook's to choose.
    const {facts,game}=ops
    facts.gourds??=0
    ops.aim(facts.gourds?pot:bucket,facts.gourds?'Pot':'Water','Make it go round',facts.gourds?'One gourd feeds five · Thirty-one mouths':'')
    if(facts.gourds<5 && game.queue.length<2 && ops.offer('gourd',bucket,'Add a gourd of water',{reach:2,front:.2,cost:-ops.gaze(bucket,.2)*6})){
      facts.gourds++
      game.emit('slosh',pot)
      ops.talk([[D('밥.','Rice.')],[D('죽.','Porridge.')],[D('세숫물.','Bathwater.')],[D('…강이네.','…That’s a river.')],[N('건너려면 나 불러라.','Call me if you want to get across.')]][facts.gourds-1],true)
    }
    if(!facts.gourds || !ops.offer('lid',pot,'Put the lid on',{reach:2.4,front:.2,cost:-ops.gaze(pot,.9)*6})) return false
    game.emit('wood',pot)
    ops.talk(facts.gourds>2?[M('…밥이 헤엄을 치네.','…The rice is having a swim.'),D('국수라고 생각해.','Pretend it’s noodles.')]:[M('다섯은 먹겠네. 나머지는 냄새 맡고.','That’ll feed five. The rest can smell it.'),D('난 벌써 맡았어.','I’ve already smelled mine.')])
    ops.save()
    return true
  },
  ops=>{
    // They are getting the cart ready while the news is told.
    const {facts}=ops,man=ops.who('mansu'),boy=ops.who('deokjae'),{cart}=ops
    if(ops.once('rise')){
      man.still=null
      boy.still=null
      const a=cart.beside(-1.25,2.4),b=cart.beside(1.6,.8)
      ops.send(man,[[-.6,8],[a.x,a.d]],2.2)
      // Round the tail of it: nobody walks through a cart.
      const tail=cart.beside(1.7,-2.2)
      ops.send(boy,[[1.2,8.4],[tail.x,tail.d],[b.x,b.d]],2.6)
      ops.talk(facts.robbed?.length?[S('버들골에 '+(facts.robbed.length>1?count[facts.robbed.length]+' 집이':'한 집이')+' 쌀을 다 뺏겼네. 이름도 적혔고.',
        (facts.robbed.length>1?['','','Two','Three','Four'][facts.robbed.length]+' houses':'One house')+' in Willow Hollow lost all their rice. And had their names written down.'),M('그럼 우리가 갖다줘야지. 우리가 먹은 게 얼만데.','Then we should take them some. Think how much of theirs we’ve eaten.')]:
        [S('버들골은 네 집 다 나왔네. 쌀독은 못 나왔고.','All four houses got out of Willow Hollow. The rice jars didn’t.'),M('감나무골에 가면 좀 꿔 줄 거야. 닭 값은 해야지.','Persimmon Hill will lend us some. We still owe them for the hens.')])
      ops.talk([M('누렁아, 가자. 덕재야, 너는 바퀴 보고.','Come on, old girl. Deok-jae, you watch the wheel.'),K('봤어요. 잘 있어요.','I’m watching it. It’s still there.'),
        (facts.bumps??0)<2?M('준서가 몰던 날은 바퀴 볼 일이 없었어.','The day Jun-seo drove, nobody had to watch it.'):M('준서가 몰고부터 덜컹거려. 꼭 봐.','It’s rattled ever since Jun-seo drove it. So watch it.')])
    }
    for(const a of [man,boy]) if(!a.path && !a.still) put(ops,a.key,a.x,a.d,{face:'player'})
    ops.aim(cart,'Cart','See them off','')
    return !boy.path && near(ops,cart,4.2)
  },
  ops=>{
    // Two letters, and both of them are what he asked for, more or less.
    const {game}=ops,boy=ops.who('deokjae')
    const [supper,rifle]=sheets(ops)
    ops.prop('supper','letter',supper[1].x,supper[1].d,{y:.86,yaw:.1,spec:{text:'누나 덕재는 밥 잘 먹고 있습니다'}})
    ops.prop('rifle','letter',rifle[1].x,rifle[1].d,{y:.86,yaw:-.08,spec:{text:'누나 덕재는 총 받았습니다'}})
    ops.once('two',[K('어, 편지 썼네? 두 장이에요?','Oh, you did it! There are two?'),J('하나는 네가 말한 대로고, 하나는 누나가 듣고 싶은 거.','One says what you told me to. The other says what she wants to hear.')])
    const tail=ops.cart.beside(0,-1.5)
    ops.aim(near(ops,tail,1.7)?null:tail,'Tail of the cart','Which one goes to his sister?','The rifle, or the supper')
    let sent=null
    for(const [id,at] of [supper,rifle]) if(ops.offer('send-'+id,at,id==='rifle'?'“They gave him a rifle.”':'“He is eating well.”',{reach:2.3,front:.2,height:.9,cost:-ops.gaze(at,.86)*20})) sent=id
    if(!sent) return false
    ops.facts.letter=sent
    ops.unprop(sent)
    game.emit('paper',boy)
    boy.holding='letter'
    ops.save()
    return true
  },
  ops=>ops.tell('read',ops.facts.letter==='rifle'?[K('총 얘기 썼네! 매형, 저 총 받았대요!','You wrote about the rifle! It says they gave me one!'),M('누나가 그거 읽으면 총 맞는 건 나다.','When your sister reads that, I’m the one who gets shot.'),K('…받침이 이렇게 많아요? 멋있다.','…Look at all those letters. It’s beautiful.')]:
    [J('밥 잘 먹고 있다고 썼어.','It says you’re eating well.'),K('…그거 거짓말이잖아요.','…That’s a lie, though.'),J('가서 참말로 만들어 와.','Then go and make it true.')]),
  ops=>{
    const boy=ops.who('deokjae')
    boy.holding=null
    ops.once('ball',[K('이거 먹어요. 어제 것 남긴 거예요. 난 벌써 먹었죠.','Here, have this. I saved it from yesterday. I’ve already eaten.')])
    ops.aim(boy,'Deok-jae','See what he is holding out','')
    if(ops.game.queue.length>1 || !ops.offer('take',boy,'Take the rice ball',{reach:2.6})) return false
    ops.game.held='rice'
    return true
  },
  lines('when',J('…언제?','…When?'),K('형이 안 볼 때요.','When you weren’t looking.')),
  hush('when',1.4),
  ops=>ops.tell('wind',ops.game.deeds.has('praised')?[K('가다가 꿩 있으면 잡아 올게요. 저 잘 쏘잖아요.','If there’s a pheasant on the road I’ll bring it. I’m a good shot, remember?'),M('…누가 그런 소릴 했냐.','…Who told him that?')]:
    [K('오늘은 제가 몰아요. 바람이 없으니까.','I’m driving today. There’s no wind.'),M('바람이랑 무슨 상관이냐.','What’s wind got to do with it?')]),
  ops=>{
    const man=ops.who('mansu'),boy=ops.who('deokjae')
    Object.assign(man,{beside:[-1.25,2.75],still:null})
    Object.assign(boy,{beside:[1.5,-.2],still:null})
    ops.cart.go([[2,30],[8,36],[14,62],[16,100]],1.35)
    ops.game.emit('wood',ops.cart)
    ops.save()
    return true
  },
  (ops,dt)=>{
    const boy=ops.who('deokjae'),{facts,game}=ops,t=ops.elapsed('leaving',dt),i=waves.findIndex(([from,to])=>t>from && t<to)
    const {p}=ops,clear=i<0 || ops.field.visible(p,point(p.x+(boy.x-p.x)*.94,p.d+(boy.d-p.d)*.94),p.y-.3,1)
    ops.aim(boy,'Deok-jae','See them off',i<0?'':clear?'He is waving':'He is waving. Step out where he can see you')
    if(t>3) ops.chat('list',[M('쌀, 소금, 바늘. 또 뭐?','Rice, salt, needles. What else?'),D('국수!','Noodles!'),M('안 들려!','Can’t hear you!')])
    if(t>10 && ops.once('tune')) game.emit('namil',ops.who('namil'))
    boy.pose=i>=0?'wave':null
    if(boy.pose) boy.yaw=Math.atan2(ops.p.x-boy.x,ops.p.d-boy.d)
    if(i>=0 && !(facts.waved&1<<i) && ops.offer('wave'+i,boy,'Wave back',{reach:70,front:.8})){
      facts.waved|=1<<i
      if(facts.waved===7) ops.talk([K('팔 떨어지겠어요! 들어가요!','Your arm’ll fall off! Go in!')])
      else ops.chat('back',[K('반만 먹어요! 반은 형 먹고, 반은 동욱이 형!','Only half! Half for you, half for Dong-wook!')])
    }
    if(t>20 && !facts.waved) ops.chat('back',[K('반만 먹어요! 반은 형 먹고, 반은 동욱이 형!','Only half! Half for you, half for Dong-wook!')])
    return t>24
  },
  ops=>{
    // Dong-wook hasn't opened his eyes yet. He needn't know there was one.
    ops.who('deokjae').pose=null
    const lee=ops.who('lee')
    ops.aim(lee,'Dong-wook','Half for him, half for Dong-wook','He hasn’t seen it')
    if(ops.offer('share',lee,'Give him half',{reach:2.3,height:.8})){
      ops.facts.ball='half'
      ops.talk([D('…덕재가 줬지.','…That’s from Deok-jae, isn’t it?'),J('눈 감고 어떻게 알아.','How do you know, with your eyes shut?'),D('네가 줬으면 다 줬겠지.','You’d have given me the whole thing.')])
      lee.eating=true
      return true
    }
    if(!near(ops,lee,2.3) && ops.offer('all',ahead(ops),'Eat all of it',{time:.9,reach:3,front:-1,cost:3})){
      ops.facts.ball='all'
      ops.talk([D('맛있냐.','Good, was it?'),J('…안 보고 있었잖아.','…You weren’t looking.'),D('두 번 씹고 삼키더라. 귀로 들었어.','You chewed twice and swallowed. I heard you.')])
      return true
    }
    return false
  },
  ops=>{
    ops.game.held=null
    return ops.tell('short',[S('…스물하나, 스물둘. 둘이 비네.','…Twenty-one, twenty-two. Two short.'),J('저녁이면 오겠죠.','They’ll be back by supper.')])
  },
  hush('short',2.4)
]
export const dawn={
  enter(ops){
    const {facts}=ops
    Object.assign(facts,{night:0,dawn:.75,alarm:0,snow:0})
    ops.hitch({x:2.4,d:13.4,yaw:north,load:null})
    const safe=[...facts.warned??[]].flatMap(id=>ops.homes[id].people.map(a=>a.key))
    stage(ops,{mentor:[-1.1,5,.4,{seated:true,face:fire}],lee:[-3.3,4.6,2.2,{seated:true,pose:'sleep'}],namil:[-6.8,7.8,1.9],mansu:[.2,5.2,-2.4,{seated:true,face:fire}],
      deokjae:[-.2,1.1,-.6,{seated:true,face:fire}],rifle0:[-5.4,6.4,2.4,{seated:true,pose:'sleep'}],okbun:[5.4,14.6,1.4],
      ...Object.fromEntries(guests.filter(([key])=>safe.includes(key)).map(([key,x,d])=>[key,[x,d,west,{seated:true,face:fire}]]))},[-3.4,-.6,.3,-.1])
    ops.game.kind=''
  },
  resume(ops){
    ops.game.kind=''
    for(const key of ['mansu','deokjae']) if(ops.who(key).beside) ops.cart.go(ops.cart.state.path??[[16,100]],1.35)
  },
  update(ops,dt){
    ops.prop('lid','lid',pot.x,pot.d,{y:1.04,hidden:(ops.facts.at?.dawn??0)<2})
    ops.prop('bucket','gourd',bucket.x,bucket.d)
    ops.prop('rice','slack',bin.x,bin.d)
    ops.prop('tub','tub',tub.x,tub.d)
    return steps(ops,'dawn',breakfast,dt)
  },
  leave(ops){ops.game.held=null}
}
