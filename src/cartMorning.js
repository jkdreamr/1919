import {distance,point} from './field.js'
import {S,D,J,N,M,K,fire,west,east,north,south,ahead,hush,lines,near,put,stage,steps} from './companyLife.js'

// It is his turn to make breakfast. There are more mouths than yesterday and
// a handful of rice, so two of them take the cart out for more.
const pot=point(-2,3),bin=point(-3.6,1.5),tub=point(1.35,6.2)
const guests=[['bokrye',1.9,1.6],['granny',1.5,3.2],['makmother',1.1,4.4],['makdong',2.2,4.2],['miller',-5.2,3.3],['millgirl',-5,2.2],['geumsun',3.4,2.6],['bonggu',3.6,3.6],['buni',2.8,3]]
const count=['없음','하나','둘','셋','넷','다섯','여섯','일곱','여덟','아홉']
const breakfast=[
  ops=>ops.tell('turn',[D('오늘 아침은 네 차례야.','It’s your turn to make breakfast.'),J('알아.','I know.'),D('나 아직 눈 안 떴다. 냄새 나면 뜰게.','My eyes are still shut. I’ll open them when I smell something.')]),
  ops=>{
    ops.aim(bin,'Rice sack','Make breakfast for everybody at the fire','')
    if(!ops.offer('sack',bin,'Look in the rice sack',{reach:2,height:.4})) return false
    ops.game.emit('cloth')
    return true
  },
  ops=>ops.game.deeds.has('riceKept')?ops.tell('theirs',[J('…쌀이 있는데요?','…But there’s rice.'),S('버들골 사람들 걸세. 샘골까지 사흘을 먹어야 해.','That’s for the Willow Hollow people. It has to last them three days, all the way to Spring Hollow.'),J('그럼 우리 건요?','Then where’s ours?')]):true,
  ops=>ops.tell('handful',[J('…한 줌.','…A handful.'),D('입은 서른하난데.','And thirty-one mouths.'),J('눈 감고 있다며.','I thought your eyes were shut.'),D('귀로 셌어.','I counted by ear.')]),
  ops=>{
    ops.aim(pot,'Pot','Make breakfast for everybody at the fire','')
    if(!ops.offer('pour',pot,'Put the handful in',{time:.6,reach:2.4,height:.6})) return false
    ops.game.emit('soil',pot)
    return true
  },
  ops=>{
    ops.aim(tub,'Water','Make it go round','')
    ops.prop('dipper','gourd',tub.x+.1,tub.d,{y:.36})
    if(!ops.offer('gourd',tub,'Fill the gourd',{reach:2,height:.4})) return false
    ops.game.emit('ceramic',tub)
    ops.facts.gourd=1
    return true
  },
  ops=>{
    ops.aim(pot,'Pot','Make it go round','')
    if(!ops.offer('water',pot,'Put all of it in',{time:.8,reach:2.4,height:.6})) return false
    ops.game.emit('soil',pot)
    return true
  },
  ops=>ops.tell('soup',[M('…밥이 헤엄을 치네.','…The rice is having a swim.'),D('국수라고 생각해.','Pretend it’s noodles.')]),
  hush('soup',1.2),
  ops=>{
    const {facts}=ops
    if(facts.robbed?.length) return ops.tell('robbed',[S('버들골에 '+(facts.robbed.length>1?count[facts.robbed.length]+' 집이':'한 집이')+' 쌀을 다 뺏겼네. 이름도 적혔고.',
      (facts.robbed.length>1?['','','Two','Three','Four'][facts.robbed.length]+' houses':'One house')+' in Willow Hollow lost all their rice. And had their names written down.'),M('그럼 우리가 갖다줘야지. 우리가 먹은 게 얼만데.','Then we should take them some. Think how much of theirs we’ve eaten.')])
    return ops.tell('nobody',[S('버들골은 네 집 다 나왔네. 쌀독은 못 나왔고.','All four houses got out of Willow Hollow. The rice jars didn’t.'),M('감나무골에 가면 좀 꿔 줄 거야. 닭 값은 해야지.','Persimmon Hill will lend us some. We still owe them for the hens.')])
  },
  ops=>{
    ops.once('up')
    const man=ops.who('mansu'),boy=ops.who('deokjae'),{cart}=ops
    if(ops.once('rise')){
      man.still=null
      boy.still=null
      const a=cart.beside(-1.25,2.4),b=cart.beside(1.6,.8)
      ops.send(man,[[-.6,8],[a.x,a.d]],2.2)
      // Round the tail of it: nobody walks through a cart.
      const tail=cart.beside(1.7,-2.2)
      ops.send(boy,[[1.2,8.4],[tail.x,tail.d],[b.x,b.d]],2.6)
    }
    for(const a of [man,boy]) if(!a.path && !a.still) put(ops,a.key,a.x,a.d,{face:'player'})
    return ops.tell('go',[M('누렁아, 가자. 덕재야, 너는 바퀴 보고.','Come on, old girl. Deok-jae, you watch the wheel.'),K('봤어요. 잘 있어요.','I’m watching it. It’s still there.')])
  },
  ops=>{
    const boy=ops.who('deokjae')
    ops.aim(boy,'Deok-jae','Give Deok-jae the letter he asked for','')
    if(boy.path) return false
    ops.game.held=near(ops,boy,6)?{kind:'letter',text:'누나 덕재는 밥 잘 먹고 있습니다'}:null
    if(!ops.offer('letter',boy,'Give him his letter',{reach:2.4})) return false
    ops.game.emit('paper',boy)
    ops.game.held=null
    boy.holding='letter'
    ops.save()
    return true
  },
  lines('read',K('어, 썼네? 뭐라고 썼어요?','Oh, you did it! What does it say?'),J('총 얘긴 안 썼어. 밥 잘 먹고 있다고 썼어.','I left out the rifle. I said you’re eating well.'),K('…그거 거짓말이잖아요.','…That’s a lie, though.'),J('가서 참말로 만들어 와.','Then go and make it true.')),
  hush('read',1),
  ops=>{
    const boy=ops.who('deokjae')
    boy.holding=null
    ops.once('ball',[K('이거 먹어요. 어제 것 남긴 거예요. 난 벌써 먹었죠.','Here, have this. I saved it from yesterday. I’ve already eaten.')])
    ops.aim(boy,'Deok-jae','See what he is holding out','')
    if(ops.game.queue.length>1 || !ops.offer('take',boy,'Take the rice ball',{reach:2.4})) return false
    ops.game.held='rice'
    return true
  },
  lines('when',J('…언제?','…When?'),K('형이 안 볼 때요.','When you weren’t looking.')),
  hush('when',1.8),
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
    // He turns round and waves. He does it three times, because he is that sort.
    const boy=ops.who('deokjae'),t=ops.elapsed('leaving',dt)
    ops.aim(null,'','See them off','')
    if(t>4) ops.chat('list',[M('쌀, 소금, 바늘. 또 뭐?','Rice, salt, needles. What else?'),D('국수!','Noodles!'),M('안 들려!','Can’t hear you!')])
    if(t>9 && !ops.said('tune')){
      ops.once('tune')
      ops.game.emit('namil',ops.who('namil'))
    }
    boy.pose=t>12 && t<17 || t>21 && t<30?'wave':null
    if(boy.pose) boy.yaw=Math.atan2(ops.p.x-boy.x,ops.p.d-boy.d)
    if(t>12 && !ops.facts.waved && ops.offer('wave',ahead(ops),'Wave back',{reach:3,front:-1})){
      ops.facts.waved=1
      ops.chat('back',[K('반만 먹어요! 반은 형 먹고, 반은 동욱이 형!','Only half! Half for you, half for Dong-wook!')])
    }
    return t>27
  },
  ops=>{
    ops.who('deokjae').pose=null
    return ops.tell('short',[S('…스물하나, 스물둘. 둘이 비네.','…Twenty-one, twenty-two. Two short.'),J('저녁이면 오겠죠.','They’ll be back by supper.')])
  },
  hush('short',3)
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
    ops.prop('lid','cauldron',pot.x,pot.d,{y:.28})
    ops.prop('rice','slack',bin.x,bin.d)
    ops.prop('tub','tub',tub.x,tub.d)
    return steps(ops,'dawn',breakfast,dt)
  },
  leave(ops){ops.game.held=null}
}
