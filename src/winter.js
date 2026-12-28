import {bearing,clamp,distance,point} from './field.js'
import {arrive} from './arrivals.js'
import {pierced} from './farmStand.js'
import {S,D,J,N,M,K,fire,west,south,ahead,hush,lines,names,near,put,saved,stage,steps} from './companyLife.js'

// The first night and the first morning with the company. Nobody shoots at
// anybody. A half-frozen man is brought in on an ox cart, written down, fed,
// and taught something he would rather not need.

// ---- One: Man-su's cart ----------------------------------------------------
const seat=[.12,-.5]
// Soft places under the snow: how far along the road, and which side of it.
// None of them is on the bridge.
const holes=[[89,.9],[81.5,-1],[74,.8],[66,-.1],[56.5,1],[48,-.9],[40.5,.9],[34,-1],[27.5,.8]]
const calls=[
  K('오른쪽! 구덩이요!','On the right! A hole!'),
  K('왼쪽이요!','Left side!'),
  K('또 오른쪽!','Right again!'),
  K('가운데! 한가운데!','In the middle! Right in the middle!'),
  K('오른쪽이요!','Right side!')
]
const bumps=[M('구덩이는 피해라. 바퀴 빠진다.','Keep out of the holes. We’ll lose a wheel.')]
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
  // From the bridge on she can smell her own shed.
  state.pace=cart.x>67?1.55:Math.min(2.5,(state.pace??1.55)+dt*.35)
  if(cart.x<65 && ops.once('home')) shout(ops,M('이놈이 집 냄새를 맡았다! 꽉 잡아!','She smells home! Hold on!'))
  facts.lurch=Math.max(0,(facts.lurch??0)-dt)
  state.sunk=Math.min(.8,facts.lurch)
  if(x===undefined) return
  if(cart.x-x<11 && calls[i] && ops.once('call'+i)) shout(ops,calls[i])
  if(cart.x>x) return
  facts.hole++
  if(Math.abs(cart.d-32-side)>.85){
    facts.missed=(facts.missed??0)+1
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
  lines('who',M('여기서부터 만주다. 난 만수다.','You’re in Manchuria now. My name’s Man-su.'),
    M('저놈은 덕재. 우리 집사람 막냇동생이다.','That’s Deok-jae, my wife’s little brother.')),
  ops=>{
    ops.cart.go([[90,32]],1.2)
    return true
  },
  lines('reins',M('또 얼려 왔구먼. 고삐 잡아. 손을 놀려야 안 언다.','Another frozen one. Take the rope. Busy hands don’t freeze.')),
  ops=>{
    ops.facts.reins=1
    ops.save()
    return true
  },
  lines('rice',M('이 쌀은 조선 마을들이 독립군한테 보내는 거다.','This rice comes from the Korean villages. It’s for our fighters.')),
  hush('road',2),
  lines('gun',
    K('총만 받으면 저도 독립군이에요.','Once they give me a rifle, I’ll be a fighter too.'),
    M('네 누나하고 약속했다. 넌 집에 데려간다.','I promised your sister I’d bring you home.')),
  (ops,dt)=>{
    if(ops.elapsed('far',dt)<.6) return false
    if(ops.once('heard')) ops.game.emit('namil',point(120,60))
    return ops.elapsed('far')>2.2
  },
  lines('alive',M('남일이 휘파람이다. 저 소리가 들리면 아무 일 없는 거야.','That’s Nam-il’s whistle. As long as you hear it, all is well.')),
  lines('first',K('매형은 수레가 첫째, 누렁이가 둘째, 우리 누나가 셋째예요.','My brother-in-law loves his cart first, the ox second, and my sister third.'),
    M('수레는 말대꾸를 안 하거든.','The cart never answers back.')),
  lines('half',K('감자 먹어요. 반으로 쪼개면 두 개잖아요.','Have some potato. Break it in half and you’ve got two.')),
  (ops,dt)=>{
    // It is offered once. After that it is his own dinner.
    if(ops.offer('potato',ops.who('deokjae'),'Take the half',{reach:3.4,front:-1})) return true
    if(ops.elapsed('offered',dt)<8 && ops.cart.x>27) return false
    ops.facts.potato='his'
    return true
  },
  (ops,dt)=>{
    // The road gives way under the off wheel in sight of the fire.
    const {state}=ops.cart
    if(ops.cart.x>17) return false
    ops.once('wheel',[M('어이쿠, 바퀴!','Whoa! The wheel!')])
    ops.facts.reins=0
    if(ops.once('sank')) ops.game.emit('wood',ops.cart),ops.facts.rut=[ops.cart.x,ops.cart.d]
    state.path=null
    state.speed=0
    state.sunk=Math.min(1,(state.sunk||0)+dt*2.4)
    return state.sunk>=1
  },
  ops=>{
    ops.once('stuck',[M('빠졌다. 내려서 같이 밀자.','We’re stuck. Get down and push with me.')])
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
    ops.guide(a,[[9,33.4],[4,32.6],[-1.2,28],[.9,20],[1.9,12],[1.3,6.6]],2.9)
    return true
  },
  lines('walk',M('이제 걸어. 땀 식으면 그땐 진짜 언다.','Now walk. Sit down in that sweat and you’ll freeze for good.')),
  lines('camp',K('저 불이 우리 부대예요. 성호 대장님이 이끄세요.','That fire is our camp. Seong-ho leads it.')),
  lines('letter',K('형, 글 써요? 우리 누나한테 편지 하나만 써 줘요.','Can you write? I want to send my sister a letter.'),J('그래. 뭐라고 쓸까?','All right. What should it say?'),
    K('나도 이제 총이 있다고요.','That I have a rifle now.'),J('아직 없잖아.','But you haven’t.'),K('곧 생겨요.','I will soon.'))
]
const camp={mentor:[-1.1,5,.4],lee:[-3.85,2.75,1.6,{seated:true,pose:'warm'}],rifle0:[-3,6.6,2.6,{seated:true}],rifle1:[2.3,3.9,-1.6],rifle2:[.4,.4,-.9,{seated:true}]}

export const cart={
  enter(ops){
    Object.assign(ops.facts,{snow:1,snowing:.75,night:.35,ride:1})
    ops.hitch({x:111,d:32,yaw:west,load:'straw'})
    stage(ops,{...camp,mansu:[107.6,30.7,west],deokjae:[109.6,33.6,west]},[111,32,west,-.1])
    ops.who('mansu').beside=[-1.25,2.75]
    ops.who('deokjae').beside=[1.5,2.1]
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
    if((ops.facts.at.cart??0)>=ride.length-5) ops.aim(p.d<16?ops.who('mentor'):ops.who('deokjae'),p.d<16?'Camp':'Deok-jae','Walk to the camp with Deok-jae','')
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
    ops.aim(him,'Seong-ho','Talk to Seong-ho, who leads the company','')
    if(!near(ops,him,4.2)) return false
    ops.once('why',[S('나는 최성호라고 하네. 이 부대를 맡고 있지. 자네는 왜 왔나?','I’m Choi Seong-ho. I lead this company. Why have you come?'),
      J('놈들이 우리 마을을 태웠습니다. 저도 싸우겠습니다.','They burned my village. I want to fight.'),
      S('…그럼 여기 이름을 적게.','…Then write your name here.')])
    return !ops.game.queue.length && ops.offer('brush',him,'Take the brush',{reach:2.8})
  },
  ops=>{
    // The hand is busy, so he can be told things.
    ops.once('order',[S('저녁마다 머릿수를 세네. 하나라도 비면 내가 찾으러 나가고.','I count heads every night. If one’s missing, I go out and look.')])
    return ops.write('한준서  ·  Han Jun-seo',names.junseo,'Write your name in Seong-ho’s book',{paper:true})
  },
  saved,
  lines('taught',S('획이 곧군. 누가 가르쳤나?','A steady hand. Who taught you?'),J('동생이…','My sister…')),
  hush('taught',1.8),
  lines('line',S('…한준서. 스물셋째 줄이네.','…Han Jun-seo. Line twenty-three.'),
    D('난 이동욱. 스물둘째 줄이야. 네 바로 위.','I’m Lee Dong-wook. Line twenty-two, right above you.')),
  lines('hired',S('밥은 할 줄 아나?','Can you cook rice?'),J('할 줄 압니다.','Yes, sir.'),
    D('그럼 따라와. 다들 굶고 있어.','Then come on. Everybody’s starving.'))
]
export const roster={
  // Whoever is going to be his friend stands where he can be seen saying so.
  enter(ops){put(ops,'lee',-2.75,5.3,{face:'player'})},
  resume(ops){ops.game.kind=''},
  update:(ops,dt,input)=>steps(ops,'roster',book,dt,input)
}

// ---- Three: twelve suppers -------------------------------------------------
// Water and lid on the open side of the frame, where the cook sees into the pot.
const pot=point(-2,3),bucket=point(-1.32,1.86),lid=point(-2.66,1.84)
// The tub is in the firelight, and the dry bowls go down three metres from it.
const tub=point(1.05,4.35),dry=point(.75,1.2)
const eaters=['namil','mansu','lee','deokjae','mentor']
const piles=[point(-5.3,1.4),point(-5.6,4.9)]
// How many bowls a handful makes, by how much water goes on it.
const shares=[0,3,5,7]
const plenty=ops=>ops.facts.helpings>eaters.length
const thanks={
  lee:()=>[],
  deokjae:ops=>[K('형 건요?','Where’s yours?'),plenty(ops)?J('여기 있어.','Right here.'):J('…난 됐어.','…I’m all right.')],
  mentor:ops=>plenty(ops)?[]:[S('거짓말이 서투르군.','You’re a poor liar.')]
}
// What they say when the pot is empty and they have had nothing.
const nothing={
  namil:N('난 강에서 먹었어.','I ate at the river.'),
  mansu:M('난 누렁이랑 먹었다.','I ate with the ox.'),
  lee:D('난 괜찮아. 내일 먹지, 뭐.','I’m fine. I’ll eat tomorrow.'),
  deokjae:K('난 배 안 고파요.','I’m not hungry.'),
  mentor:S('늙은이는 밤에 적게 먹네.','Old men don’t eat much at night.')
}
const halves={
  mentor:S('늙은이는 밤에 적게 먹네. 반은 자네가 들게.','Old men don’t eat much at night. You take half.'),
  deokjae:K('반으로 쪼개면 두 개잖아요.','Break it in half and you’ve got two.'),
  lee:D('반 먹어. 나 혼자 어떻게 먹냐.','Take half. I can’t eat it all by myself.'),
  namil:N('반은 네 거야. 먹어.','Half of it’s yours. Eat.'),
  mansu:M('반은 네 거다. 어서 먹어라.','Half of it’s yours. Eat up.')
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
      if(++b.peeks===1) ops.talk([D('자꾸 열면 설어.','Keep opening it and it’ll never cook.')])
    }
  }
  if(up>patience){
    Object.assign(b,{n:b.n+1,t:0,rest:4,lost:b.lost+1})
    game.emit('hiss',pot)
    if(b.lost===1) ops.talk([D('넘쳤다. 한 그릇 날아갔네.','It boiled over. That’s one bowl less.')])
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
  game.held=there && t.caught?{kind:'bowl',empty:true,count:t.caught}:null
  // Before the throw he is bent over the tub. See acts.fling.
  Object.assign(lee,{pose:lee.path || t.n>=flights.length?null:'fling',beatAt:game.clock-t.t})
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
  ops.prop('fly','bowl',bowl.x,bowl.d,{y:1.45-.4*q+3.1*q*(1-q)*(q>1?3:1),yaw:k*7,roll:.9*Math.sin(k*5),spec:{empty:true}})
  const got=k>.6 && !t.fumbled && ops.offer('catch',bowl,'Catch it',{reach:4,front:-1,height:1.1,cost:-3})
  if(!got && k<1.12) return false
  ops.unprop('fly')
  game.emit(got?'ceramic':'soil',p)
  if(got) t.caught++
  else ops.prop('snow'+t.n,'bowl',hands.x-.2+.1*t.n,hands.d+.2,{y:-.02,yaw:t.n,spec:{empty:true}})
  if(!got && t.n-t.caught===0) ops.chat('snow',[D('괜찮아. 눈이 받았어.','It’s all right. The snow caught it.')])
  Object.assign(t,{n:t.n+1,up:0,t:-.9})
  return false
}
const meal=[
  ops=>{
    const told=ops.tell('only',[D('쌀은 이게 다야. 마을에서 나눠 준 거. 이 불에서 먹는 입이 여섯이고.','This is all the rice the village could spare. And six of us eat at this fire.')])
    if(ops.facts.pan) return told
    ops.aim(pot,'Cookfire','Make supper for everybody at the fire','')
    if(ops.offer('rice',pot,'Pour in the rice',{reach:2.3})) ops.facts.pan=1,ops.game.emit('soil',pot)
    return false
  },
  ops=>{
    const {facts}=ops
    facts.water??=0
    ops.aim(facts.water?lid:bucket,facts.water?'Lid':'Water','Add water, so the rice is enough for everybody',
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
    if(near(ops,n,9)) ops.chat('smell',[N('강가는 조용해. 군인들은 건너편으로 돌아갔어.','It’s quiet at the river. The soldiers have gone back to their side.')])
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
    ops.aim(ops.who(next),ops.who(next).name,left.length>bowls?'Decide who eats':'Give everybody a bowl of rice',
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
      ops.talk(thanks[key]?.(ops)??[])
    }
    return false
  },
  ops=>{
    const {unfed}=ops.facts
    return !unfed.length || ops.tell('nothing',[...unfed.slice(0,2).map(key=>nothing[key]),J('…다들 거짓말이 서투르네요.','…You’re all poor liars.')])
  },
  ops=>{
    // Whoever got a bowl gives him half of it.
    const {facts}=ops
    if(plenty(ops)) return true
    const key=facts.fed.includes('mentor')?'mentor':facts.fed.at(-1),him=ops.who(key)
    ops.aim(him,him.name,'Take what he is holding out','')
    ops.once('old',[halves[key]])
    if(!ops.offer('half',him,'Take the half bowl',{reach:2.4,height:.8})) return false
    ops.game.emit('ceramic')
    return true
  },
  saved,
  ops=>{
    put(ops,'lee',tub.x-.1,tub.d+.55,{face:'player'})
    ops.aim(dry,'Wash tub','Wash up','')
    return ops.tell('dishes',[J('설거지는 내가 할게.','I’ll wash up.'),D('그럼 받아. 난 헹구고 넌 쌓고.','Catch, then. I rinse, you stack.')]) && near(ops,'lee',4.8)
  },
  toss,
  ops=>{
    ops.game.held=null
    Object.assign(ops.who('lee'),{pose:null,beatAt:null})
    if(ops.once('rises')) put(ops,'namil',-.35,4.25,{face:'player'})
    return ops.tell('why2',[D('첫날부터 왜 설거지를 해?','Why do the dishes on your first night?'),J('동생이 늘 시켰거든.','My sister always made me.')])
  },
  hush('sister',1.8),
  lines('owe',N('난 새벽에 남쪽 숲 한 바퀴 돌고 온다. 휘파람 들리면 밥 안쳐.','I’ll walk the south woods before light. When you hear me whistle, put the rice on.')),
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
    // Nobody eats or rinses bowls with a rifle in his hands. They stand by the tents.
    for(const key of eaters) ops.who(key).unarmed=true
    for(const [i,at] of piles.entries()) ops.prop('arms'+i,'piled',at.x,at.d,{yaw:i*1.3})
    return steps(ops,'supper',meal,dt,input)
  },
  leave(ops){
    ops.game.held=null
    ops.unprop('arms0','arms1')
    for(const key of eaters) ops.who(key).unarmed=false
  }
}

// ---- Four: something that isn't a man ----------------------------------------
export const jars=[['jar0',-13.6,-18.5],['jar1',-10.4,-22],['jar2',-12.6,-26.5]]
export const farJars=[['jar3',-15.2,-36.4],['jar4',-9.6,-37.2]]
const line=point(-11.9,-9.2)
// Two more on ropes, that swing. Each one hit sets the other going harder.
const beam=point(-12.1,-28.4),ropes=[[-.72,0],[.72,1.7]]
const swing=(ops,i)=>{
  const [u,phase]=ropes[i],{facts}=ops,t=facts.swung===undefined?0:ops.clock-facts.swung
  const roll=t?(facts.hit?.length?.46:.34)*Math.min(1,t/.9)*Math.sin(2.35*t+phase):0
  return {roll,x:beam.x+u+1.2*Math.sin(roll),d:beam.d,y:2.42-1.2*Math.cos(roll)}
}
function hang(ops){
  const {facts}=ops
  if(facts.swung>ops.clock) facts.swung=ops.clock
  ops.prop('beam','beam',beam.x,beam.d)
  for(const [i,[u]] of ropes.entries()) ops.prop('rope'+i,facts.hit?.includes(i)?'rope':'hung',beam.x+u,beam.d,{y:2.38,roll:swing(ops,i).roll})
}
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
    ops.aim(him,'Man-su','Learn to shoot with Man-su','')
    him.still.face='player'
    if(near(ops,him,6)) ops.chat('jars',[M('이리 와. 오늘은 총 쏘는 법을 배우자. 저 빈 독을 맞혀 봐라.','Come here. Today you learn to shoot. Try and hit those empty jars.')])
    if(!ops.offer('gun',him,'Take the rifle',{time:.5,reach:2.4})) return false
    ops.game.kind='long'
    ops.game.ammo.long=6
    return true
  },
  lines('breath',M('들이쉬고, 반만 뱉고, 멈춰. 그때 쏴.','Breathe in. Let half of it out. Hold it. Then fire.')),
  ops=>{
    // Last night's supper hasn't been forgotten.
    const {unfed=[],water}=ops.facts
    if(unfed.includes('lee') || water===3) ops.once('belly',[D('방금 그거 천둥 아니야. 내 배야.','That wasn’t thunder. That was my stomach.')])
    return true
  },
  ops=>{
    const {facts,p}=ops,left=whole(ops,jars)
    const [id,x,d]=left[0]??[]
    facts.broke??=0
    if(3-left.length>facts.broke){
      facts.broke=3-left.length
      if(facts.broke===2) ops.talk([M('됐다. 이제 움직이는 놈이다. 동욱아, 흔들어!','Good. Now for one that moves. Dong-wook, set them swinging!')],true)
      facts.shots=p.shotAt
    }else if(p.shotAt!==undefined && p.shotAt!==facts.shots && ops.clock-p.shotAt>.5){
      facts.shots=p.shotAt
      facts.missed=(facts.missed??0)+1
      if(facts.missed===2) ops.talk([M('숨부터 멈추고.','Hold your breath first.')],true)
    }
    if(!id) return true
    ops.aim(point(x,d),'Empty jar','Break the three near jars',distance(p,line)>6?'Shoot from the line beside Man-su':'Aim · Stand still · Fire between two breaths')
    ops.mark={x,d,y:.35}
    return false
  },
  (ops,dt)=>{
    // He gives them a push and runs. Then they are Jun-seo's.
    const lee=ops.who('lee'),side=point(beam.x-2.2,beam.d+1.1)
    if(ops.once('hangs')) ops.send(lee,[[side.x-1.6,side.d+8],[side.x,side.d]],4.4)
    ops.aim(null,'','Wait for Dong-wook to set them swinging','')
    if(lee.path) return false
    ops.facts.swung=ops.clock
    ops.game.emit('wood',beam)
    ops.send(lee,[[side.x-2.4,side.d+8],[-14.8,-8.2]],4.6)
    return true
  },
  ops=>{
    const {facts,p,game}=ops,lee=ops.who('lee')
    facts.hit??=[]
    const clear=distance(lee,beam)>9
    if(!lee.path && !lee.still) put(ops,'lee',-14.6,-7.4,{yaw:2.6})
    for(const i of [0,1]){
      const at=swing(ops,i)
      if(facts.hit.includes(i) || !pierced(ops,at,.3)) continue
      facts.hit.push(i)
      game.emit('impact-pottery',at)
      if(facts.hit.length===1) ops.chat('one',[D('맞았다! 하나 더!','Got it! One more!')])
    }
    const left=[0,1].filter(i=>!facts.hit.includes(i))
    if(!left.length) return true
    const at=swing(ops,left[0])
    ops.aim(at,'Swinging jars','Break the two swinging jars','Aim · Shift holds your breath')
    ops.mark=clear?at:null
    if(clear && p.shotAt!==facts.shots && ops.clock-(p.shotAt??0)>.4){
      facts.shots=p.shotAt
      facts.wide=(facts.wide??0)+1
      if(facts.wide===2) ops.talk([M('독을 보지 말고, 독이 갈 자리를 봐라.','Don’t look at the jar. Look where it’s going to be.')],true)
    }
    return false
  },
  lines('well',M('됐다. 잘했다.','That’ll do. Well done.')),
  ops=>{
    ops.aim(ops.who('mansu'),'Man-su','Go back to Man-su','')
    return near(ops,'mansu',5.5) || ops.said('please')
  },
  ops=>{
    ops.aim(ops.who('deokjae'),'Deok-jae','Let Deok-jae have a turn','')
    return ops.tell('please',[K('저도요. 한 발만. 딱 한 발.','Let me. One shot. Just one.'),M('네 누나가…','Your sister…'),K('누나 여기 없잖아요.','She’s not here, is she?')])
  },
  (ops,dt)=>{
    const boy=ops.who('deokjae'),spot=point(line.x-1.3,line.d-.5)
    ops.aim(boy,'Deok-jae','Let Deok-jae have a turn','')
    if(ops.once('takes')) put(ops,'deokjae',spot.x,spot.d,{yaw:bearing(spot,point(-15.2,-36.4))})
    return distance(boy,spot)<.6 && fires(ops,'jar3',dt)
  },
  hush('far',1.1),
  lines('wind',M('…바람이 도왔네.','…The wind helped.')),
  (ops,dt)=>fires(ops,'jar4',dt),
  hush('again',1.6),
  ops=>{
    ops.aim(ops.who('mansu'),'Man-su','Talk to Man-su alone','')
    if(ops.once('aside')) put(ops,'mansu',-8.6,-6.4,{face:'player'})
    return near(ops,'mansu',3.2) && distance(ops.who('mansu'),point(-8.6,-6.4))<1.2
  },
  lines('never',M('잘 쏜다고 하지 마라. 그럼 저놈 집에 안 가.','Don’t tell him he’s good. He’d never go home.'),
    M('집사람한테 하나 남은 동생이야.','He’s the only brother my wife has left.')),
  ops=>{
    const boy=ops.who('deokjae')
    if(ops.once('comes over')) put(ops,'deokjae',-10.6,-5.6,{face:'player'})
    ops.aim(boy,'Deok-jae','Answer him','')
    return distance(boy,point(-10.6,-5.6))<1.4 && ops.tell('good',[K('형, 봤죠? 저 잘 쏘죠?','You saw that, didn’t you? I’m good, aren’t I?')])
  },
  ops=>{
    // Answered with the feet: walk over to one of them.
    const boy=ops.who('deokjae'),man=ops.who('mansu')
    boy.still.face='player'
    ops.aim(boy,'Deok-jae','Answer him','Tell him yourself, or leave it to Man-su')
    if(ops.offer('truth',boy,'“You’re good.”',{reach:2.6})){
      ops.game.deeds.add('praised')
      boy.glad=true
      ops.talk([J('…잘 쏘더라.','…You’re good.'),K('그쵸! 매형, 들었죠!','See! Did you hear that?')])
      return true
    }
    if(ops.offer('breeze',man,'“There was a bit of wind.”',{reach:2.6})){
      ops.talk([J('바람이 좀 불더라.','There was a bit of wind.'),K('형까지!','Not you too!')])
      return true
    }
    return false
  },
  ops=>{
    // Let the boy have his answer first.
    if(ops.game.queue.length && !ops.said('counts')) return false
    if(ops.once('counts')) put(ops,'mentor',-7.8,-3.4,{face:'player'}),put(ops,'lee',-9.4,-3.2,{face:'player'})
    ops.aim(ops.who('mentor'),'Seong-ho','See why Seong-ho is counting again','')
    return !ops.game.queue.length && near(ops,'mentor',5)
  },
  lines('short',S('스물하나, 스물둘… 하나가 비네.','Twenty-one, twenty-two… One short.'),
    D('남일이 형이요. 해 뜨고도 휘파람이 없었어요.','It’s Nam-il. Sun’s up, and nobody’s heard him whistle.'),
    S('내가 찾으러 가네. 자네 눈이 밝더군. 같이 가 주겠나?','I’m going to look for him. You have good eyes. Will you come with me?'))
]
export const range={
  enter(ops){
    Object.assign(ops.facts,{night:0,snowing:.12})
    ops.hitch({x:3.1,d:20.4,yaw:Math.PI/2,load:null})
    stage(ops,{mansu:[-10.7,-8.3,south],lee:[-14.6,-7.4,2.6],deokjae:[-9.3,-9.6,south],mentor:[-1,5,0],
      rifle0:[-3.3,1.6,.6,{seated:true}],rifle1:[1.8,4.4,-1.6]},[-6.2,-3.4,-2.35,-.03])
  },
  resume(ops){if((ops.facts.at?.range??0)<1) ops.game.kind=''},
  update(ops,dt,input){
    // It's practice. Nobody runs for cover from the man they are teaching.
    for(const a of ops.people) a.easyUntil=ops.clock+1
    hang(ops)
    return steps(ops,'range',shoot,dt,input)
  }
}
