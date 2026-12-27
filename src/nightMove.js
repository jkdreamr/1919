import {bearing,clamp,distance,point} from './field.js'
import {arrive,inView} from './arrivals.js'
import {look,regroup,settle,unaware} from './sentries.js'
import {lure} from './dark.js'
import {play} from './cues.js'
import {doli} from './lesson.js'
import {hold,posted,tags} from './riflemen.js'
import {bearers,burden,flock,hollowBeats,ridge,villageThings,villagers,voices} from './springHollow.js'

// The evening after the raid. The stolen orders are a list of everybody who
// fed the company, so the camp has to be empty by morning and must not look
// it. Everything here goes one way: from the cookfire, out over the fields,
// across the river, to a shrine at dawn.
const S=(ko,en)=>'Seong-ho|'+ko+'|'+en
const D=(ko,en)=>'Dong-wook|'+ko+'|'+en
const J=(ko,en)=>'Jun-seo|'+ko+'|'+en
const N=(ko,en)=>'Nam-il|'+ko+'|'+en
const M=(ko,en)=>'Man-su|'+ko+'|'+en
const K=(ko,en)=>'Deok-jae|'+ko+'|'+en
const G=(ko,en)=>'Grandmother|'+ko+'|'+en
const B=(ko,en)=>'Dol|'+ko+'|'+en
const O=(ko,en)=>'Ok-bun|'+ko+'|'+en
const T=(ko,en)=>'Mother|'+ko+'|'+en
const P=(ko,en)=>'Potter|'+ko+'|'+en
const R=(ko,en)=>'Bride|'+ko+'|'+en
const U=(ko,en)=>'Groom|'+ko+'|'+en
const H=(ko,en)=>'Old man|'+ko+'|'+en
const W=(ko,en)=>'New mother|'+ko+'|'+en
const C=(ja,en)=>'Soldier|'+ja+'|'+en

export const start=[1.5,.4,-.75,-.06]
const fire=point(-2,3),pot=point(-1.35,2.55)
export const posts=[{id:'coat0',x:.9,d:17.4,yaw:.2},{id:'coat1',x:-7.6,d:13.4,yaw:-.5},{id:'coat2',x:11.6,d:17.2,yaw:.45}]
export const lamps=[{id:'fire0',x:4.6,d:9.8,label:'Light the tent lamp'},{id:'fire1',x:-4.5,d:8.1,label:'Feed the stove'}]
// Behind the last field wall south of the tents, low enough to look over.
export const ditch={x:.6,d:-20.2,w:8.4,l:.55}
const lookout=point(.6,-21.6)
export const hedge=point(85.2,-38.6)
export const lanternPost=point(88.6,31.4)
export const shrine=point(127.5,-34.5)
const covers=[[17.5,-33.6,4.4,.55],[31.5,-27.2,.55,4.2],[37.6,-41.4,4.6,.55],[52.4,-33.2,.55,4.6],[60.2,-44.6,4.2,.55],[76.4,-36.8,.55,4.4],[85.4,-36.6,4.8,.55],
  [86.4,-12,.55,4.2],[87.2,8.6,.55,4.2],[104.8,14,.55,4],[106.4,-9,.55,4]]

const alive=(ops,...names)=>names.map(name=>ops.who(name)).filter(a=>a?.hp>0)
const outcome=ops=>ops.game.raid??{manSu:'home',deokJae:'home',namIl:'fighting',orders:'intercepted',losses:0}
const say=(ops,name,...lines)=>ops.who(name)?.hp?lines:[]
// The one who needs a bandage and doesn't want one.
const patient=ops=>outcome(ops).namIl==='hurt'?'namil':outcome(ops).deokJae==='home'?'deokjae':outcome(ops).manSu==='home'?'mansu':outcome(ops).namIl==='lost'?'lee':'namil'

// How well somebody can be made out. A lamp in the hand settles the matter.
function light(ops,p,a){
  const {facts}=ops
  if(facts.lantern===1 && p===ops.p) return 3.4
  if(ops.clock-(p.shotAt??-9)<.7) return 1.5
  if(a?.lantern && distance(a,p)<5.5 && Math.cos(bearing(a,p)-a.yaw)>.4) return 1.15
  let value=.34
  for(const at of [fire,...lamps]) value=Math.max(value,1-Math.max(0,distance(at,p)-3)/9)
  return value
}

function face(ops,name,x,d,at,props){
  const a=ops.who(name)
  if(!a) return
  const spot=ops.field.nearest(x,d)
  Object.assign(a,{still:{x:spot.x,d:spot.d,face:at,...props},path:null,guardPoint:null})
  // They are found sitting where they sit. After that they get up and walk.
  if(ops.clock<.3) Object.assign(a,spot,{yaw:bearing(spot,at==='player'?ops.p:at)})
}
function camp(ops){
  const {game}=ops,went=outcome(ops)
  game.tags.lee??=game.add('lee',-3.6,2.3,1)
  Object.assign(game.tags.lee,{key:'lee',name:'Dong-wook',story:true,vital:true})
  Object.assign(game.tags.mentor,{key:'mentor',name:'Seong-ho',story:true,vital:true})
  if(went.namIl!=='lost') ops.cast('namil','ally',.2,4.4,{side:1,name:'Nam-il',vital:true})
  if(went.manSu==='home') ops.cast('mansu','man',5.3,-1.6,{side:0,name:'Man-su'})
  if(went.deokJae==='home') ops.cast('deokjae','ally',-.7,1.15,{side:0,name:'Deok-jae'})
  ops.cast('okbun','woman',3.3,5.4,{side:0,name:'Ok-bun',seed:58})
  // These three went over the river first, to hold the shrine.
  posted(ops,tags.map(tag=>seats[tag]),{hidden:true})
  villagers(ops)
}
const round=(ops,names)=>{for(const name of names) if(ops.who(name)) ops.who(name).still=null}

// ---- One: what is in the packet ------------------------------------------
// The army's own sheet, in the hand he knows. Not the packet with a name on it
// that he carries for somebody else.
const orders={kind:'letter',text:'버들골 스물세집 쌀두섬 감나무골 여덟집 닭세마리 샘골 열한집 솜옷네벌 간장한단지'}
// What the villages gave is still lying about the camp. He reads each line with
// the thing itself in his arms.
const wagon={x:8.4,d:-3.6,yaw:Math.PI,load:'straw'}
const things=[
  {id:'rice',x:-9.6,d:1.2,label:'Rice',title:'Pick up the rice from Willow Hollow',held:'sack',look:'bale',spec:{kind:'sack'},pace:.55,to:'wagon',
    lines:()=>[J('버들골. 스물세 집. 쌀 두 섬.','Willow Hollow. Twenty-three houses. Two sacks of rice.'),D('그 쌀로 설 쇠었지.','We had our New Year on that rice.')]},
  {id:'soy',x:11.4,d:6.2,label:'Soy sauce jar',title:'Pick up the jar from Spring Hollow',held:'jar',look:'jar',pace:.72,to:'wagon',
    lines:ops=>[J('샘골. 열한 집. 솜옷 네 벌, 간장 한 단지.','Spring Hollow. Eleven houses. Four padded coats, a jar of soy sauce.'),
      ...say(ops,'deokjae',K('이거… 그 집 할머니가 꿰매 준 건데요.','This coat… a grandmother there sewed it for me.'))]},
  {id:'hens',x:2.2,d:12,label:'Feathers',title:'Pick up the feathers from Persimmon Hill',held:'basket',look:'basket',pace:.9,to:'fire',
    lines:()=>[J('감나무골. 여덟 집. 닭 세 마리.','Persimmon Hill. Eight houses. Three hens.'),D('…나 그 닭 먹었어. 맛있었는데.','…I ate those hens. They were good.')]}
]
const list={
  enter(ops){
    // Last light goes while he reads, and it is full dark by the fires.
    // The evening they went for the ox is over by the time he gets to it.
    ops.facts.night=ops.game.deeds.has('oxHome')?.88:.62
    ops.hitch({...wagon})
  },
  resume(ops){
    ops.facts.cleared??=[]
    // Rifles stay slung until there is somebody to point them at.
    ops.game.kind=''
    face(ops,'mentor',-2.2,4.55,'player',{seated:!ops.facts.bottom})
    face(ops,'lee',-3.55,2.5,fire,{seated:true})
    face(ops,'namil',-.35,4.2,fire,{seated:true})
    face(ops,'deokjae',-1.05,1.35,fire,{seated:true})
    face(ops,'mansu',6.4,-5.9,wagon)
    face(ops,'okbun',3.3,5.2,point(3.6,6.4))
  },
  update(ops){
    const {facts,game}=ops
    const him=ops.who('mentor'),left=things.filter(({id})=>!facts.cleared.includes(id)),load=left.find(({id})=>id===facts.load)
    for(const {id,x,d,look,spec} of left) id===facts.load?ops.unprop(id):ops.prop(id,look,x,d,{spec})
    if(!facts.open){
      ops.aim(him,'Seong-ho','See what the messenger was carrying','')
      if(distance(ops.p,him)<5) ops.chat('eyes',S('읽어 봐라. 내 눈엔 이제 작은 글씨가 안 보인다.','Read it to me. Small print’s beyond my eyes now.'))
      if(ops.offer('read',him,'Take the papers',{time:.5,reach:2.6,height:.7})){
        facts.open=1
        game.emit('paper')
        ops.talk([J('명단이에요. 마을 이름하고… 쌀이요.','It’s a list. Villages, and… rice.'),
          S('적힌 건 다 치워라. 하나라도 나오면 그 마을은 끝이다.','Then clear it all away. If they find one thing here, that village is finished.')],true)
      }
      return false
    }
    if(load){
      ops.carry(load.held,load.pace)
      const to=load.to==='fire'?fire:ops.cart?.beside(0,-.7)??wagon
      ops.aim(to,load.to==='fire'?'Fire':'Cart',load.to==='fire'?'Burn the feathers':'Put it on the cart','')
      if(ops.offer('down',to,load.to==='fire'?'Throw it all on the fire':'Put it on the cart',{reach:2.4,height:.8})){
        facts.load=null
        facts.cleared.push(load.id)
        ops.carry(null,0)
        game.emit(load.to==='fire'?'ignite':load.id==='soy'?'pottery':'wood',to)
        if(load.id==='rice' && ops.cart) ops.cart.state.load='all'
        ops.save()
      }
      return false
    }
    game.held=orders
    if(left.length){
      const next=[...left].sort((a,b)=>distance(a,ops.p)-distance(b,ops.p))[0]
      ops.aim(next,next.label,'Clear away everything on the list',left.length===things.length?'Whatever a village gave them':left.length+' left')
      // One village at a time, so that everybody hears what it gave.
      if(game.queue.length>1) return false
      for(const it of left) if(ops.offer('take'+it.id,it,it.title,{time:.7,reach:2.1,height:.3,kneel:.2})){
        facts.load=it.id
        game.emit(it.id==='soy'?'pottery':'cloth',it)
        ops.talk(it.lines(ops))
      }
      return false
    }
    if(!facts.bottom){
      ops.aim(him,'Seong-ho','Read him the last line','')
      // He gets up for this one.
      if(ops.chat('bottom',S('맨 밑에는.','And at the bottom?'))) face(ops,'mentor',-2.4,5,'player')
      if(ops.offer('last',him,'Read him the last line',{reach:3,height:.7})){
        facts.bottom=1
        ops.talk([J('…“전부 태울 것.”','…“Burn all of it.”')])
      }
      return false
    }
    if(game.queue.length) return false
    if(!facts.quiet) return void (ops.elapsed('hush',1/60)>1.8 && (facts.quiet=1)),false
    // The best handwriting in the class.
    if(ops.once('hand',[J('…이 글씨, 알아요.','…I know this handwriting.'),D('누군데.','Whose?'),
      J('같은 반이었어요. 우리 반에서 제일 예뻤어요.','A boy from my class. He had the nicest handwriting of us all.'),
      S('글씨가 무슨 죄냐.','It isn’t the handwriting’s fault.')])) return false
    return true
  },
  leave(ops){ops.carry(null,0)}
}
// The jar rides on the cart for as long as the cart is there.
function jarOnCart(ops){
  const {facts,cart}=ops
  if(!cart || cart.state.away || !facts.cleared?.includes('soy')) return ops.unprop('soy on cart')
  const at=cart.beside(.26,-.5)
  ops.prop('soy on cart','jar',at.x,at.d,{y:.8,yaw:cart.yaw})
}
// Said over the bandage: what they are going to do about it.
const tonight=ops=>{
  const went=outcome(ops),hurry=went.orders!=='intercepted' || went.known
  return [S('오늘 밤에 다 깨워야겠구나.','Then we wake all seven tonight.'),
    S('샘골은 너희 둘이 가라.','You two take Spring Hollow.'),D('제가 밥 먹은 집이 거기 다섯이에요.','I’ve had supper in five houses there.'),
    ...hurry?[S('놈들도 이걸 읽었다. 벌써 떠났을 거야.','They’ve read it too. They’ll be on the road already.')]:[],
    ...went.namIl==='lost'?[S('다리 성한 애들은 다 보내라.','Send everyone who can still run.')]:went.namIl==='hurt'?[N('내가 간다. 휘파람 불 줄 아는 놈이 나밖에 더 있어?','I’ll go. Who else here can whistle?')]:
      [N('내가 간다. 휘파람 한 번이면 다 나와.','I’ll go. One whistle and they’re all out of bed.')]]
}

// ---- Two: Father's knot ----------------------------------------------------
const bind={
  enter(ops){
    const {facts}=ops
    facts.patient=patient(ops)
    // An older save has had this conversation already.
    ops.talk([...before[facts.patient],...ops.said('tonight')?[]:tonight(ops)])
  },
  resume(ops){
    list.resume(ops)
    const a=ops.who(ops.facts.patient)
    if(ops.facts.patient==='mansu') face(ops,'mansu',-.35,4.2,fire,{seated:true})
    if(a) a.wound=1
    if(outcome(ops).namIl!=='hurt' && ops.facts.scout) round(ops,['namil'])
  },
  update(ops){
    const {facts,game}=ops,a=ops.who(facts.patient)
    scout(ops)
    gone(ops)
    if(!a?.hp) return true
    const name=a.name,turns=facts.turns??0
    ops.aim(a,name,'Bandage '+name+'’s arm','')
    // They make the plans over his head while he winds.
    if(turns<2){
      if(ops.offer('wind'+turns,a,turns?'And round again':'Wind it round',{time:3.8,reach:2.2,height:.6,kneel:.6,hands:'aid'})) facts.turns=turns+1
      return false
    }
    if(!facts.tied && game.queue.length<2 && ops.offer('tie',a,'Pull the knot toward him',{time:1.3,reach:2.2,height:.6,kneel:.6,hands:'tie'})){
      facts.tied=1
      a.wound=0
      a.bandaged=true
      ops.talk([J('두 번 감고, 한 번은 네 쪽으로.','Twice around, then once toward you.'),...after[facts.patient]])
      game.emit('ready')
    }
    return !!facts.tied && game.queue.length<2
  }
}
const before={
  namil:[N('놔. 이 정도는 걸어 다니면 나아.','Leave it. I’ll walk it off.')],
  deokjae:[K('형, 저 이제 총 못 쏴요?','I can still shoot, can’t I?'),J('젓가락질부터 해 봐.','Start with chopsticks.')],
  lee:[D('내 피 아니야. 아마.','It’s not my blood. Probably.')],
  mansu:[M('나 말고 소부터 봐 주게.','See to the ox first. I can wait.')]
}
const after={
  namil:[N('누구한테 배웠냐.','Who taught you that?'),J('아버지요. 대문 달 때.','My father. Hanging our gate.')],
  deokjae:[K('그거 수레 묶는 매듭인데요.','That’s a cart knot.'),J('대문 매듭이야.','It’s a gate knot.')],
  lee:[D('안 떨리네, 네 손은.','Your hands don’t shake at all.')],
  mansu:[M('…그 매듭은 안 풀리겠구먼.','…Well, that’s not coming undone.')]
}
// He goes as soon as he has said that he will.
function scout(ops){
  const {facts,game}=ops,n=ops.who('namil')
  if(facts.scout || outcome(ops).namIl!=='fighting' || !n || game.queue.some(line=>line.startsWith('Nam-il|'))) return
  facts.scout=1
  n.still=null
  ops.send(n,[[3.4,9.6],[3.2,24],[8,58]],3.8,{errand:true})
}
// Nam-il is out of sight before he stops being drawn.
function gone(ops){
  const n=ops.who('namil')
  if(!n || n.path?.length || outcome(ops).namIl==='hurt' || n.hidden || distance(n,ops.p)<34) return
  n.hidden=true
}

// ---- Three: noodles ----------------------------------------------------------
const mouths=ops=>['mentor','lee',...['deokjae','mansu','namil'].filter(id=>id!=='namil'||outcome(ops).namIl==='hurt')].filter(id=>ops.who(id)?.hp).slice(0,4)
const thanks={
  lee:[D('간이 짜. 그래도 줄은 서겠다.','Too salty. People would still line up for it.')],
  mentor:[S('나는 됐다. 애들 먼저 줘라.','Not me. See to the young ones first.')],
  deokjae:[K('이거 다 제 거예요? 진짜요?','All of this is mine? Really?')],
  mansu:[M('우리 집사람 국수보다… 아니, 못 들은 걸로 하게.','It’s better than my wife’s… You didn’t hear that.')],
  namil:[N('고맙다는 말 할 줄 알았으면 먹지 마.','If you’re waiting for a thank you, I’ll give it back.')]
}
const supper={
  enter(ops){
    ops.facts.night=1
    ops.facts.fed=[]
    ops.talk([D('국수 끓여 준다며. 나 아직 기억한다.','You promised me noodles. I haven’t forgotten.')])
  },
  resume(ops){
    bind.resume(ops)
    face(ops,'mansu',.2,3.6,fire,{seated:true})
  },
  update(ops){
    const {facts,game}=ops
    scout(ops)
    gone(ops)
    const left=mouths(ops).filter(id=>!facts.fed.includes(id)),hungry=left.filter(id=>id!=='mentor')
    // There is always one bowl fewer than there are people.
    if(!facts.bowl && hungry.length){
      game.held=null
      ops.aim(pot,'Pot','Dish out what there is','')
      if(ops.offer('scoop',pot,'Fill a bowl',{time:.8,reach:2.2,height:.8})){
        facts.bowl=1
        game.emit('bowl',pot)
      }
      return false
    }
    if(facts.bowl){
      game.held='bowl'
      const near=hungry.map(id=>ops.who(id)).sort((a,b)=>distance(a,ops.p)-distance(b,ops.p))[0]
      ops.aim(near,near.name,'Dish out what there is',hungry.length>1?'Whoever you like':'')
      for(const id of left) if(ops.offer('give'+id,ops.who(id),'Give it to '+ops.who(id).name,{reach:2.3,height:.7})){
        facts.fed.push(id)
        ops.talk(thanks[id])
        // Seong-ho hands it straight back.
        if(id==='mentor') continue
        facts.bowl=0
        ops.who(id).eating=true
        game.emit('bowl',ops.who(id))
      }
      return false
    }
    game.held=null
    // He looks for one more. There isn't one.
    if(!facts.scraped){
      ops.aim(pot,'Pot','Fill one for yourself','')
      if(ops.offer('scrape',pot,'Scrape out the pot',{time:1.6,reach:2.2,height:.8,hands:'ladle'})){
        facts.scraped=1
        game.emit('bowl',pot)
      }
      return false
    }
    if(game.queue.length) return false
    const asks=ops.who('deokjae')?.hp?K('형 그릇은요?','Where’s yours?'):S('네 그릇은.','And yours?')
    if(ops.once('ate',[asks,J('난 벌써 먹었지.','I already ate.'),D('…거짓말도 할 줄 아네.','…So you can lie after all.')])) return false
    return true
  },
  leave(ops){ops.game.held=null}
}

// ---- Four: a camp that looks lived in ----------------------------------------
const talkOf={
  coat0:ops=>[D('이 친구는 만수 형 닮았네. 어깨가 없어.','This one looks like Man-su. No shoulders.'),
    ...say(ops,'mansu',M('다 들린다.','I can hear you.'))],
  coat1:()=>[D('야, 모자는 삐딱하게 써야지. …그래, 이제 나네.','Tilt the hat. …There. Now he’s me.')],
  coat2:()=>[J('이건 누구예요?','Who’s this one?'),D('신병. 불평을 안 해. 마음에 들어.','New recruit. Never complains. I like him.')],
  fire0:()=>[S('더 넣어라. 새벽까지 타야 한다.','More than that. It has to last till dawn.')],
  fire1:()=>[J('아버지는 나갈 때 꼭 아궁이부터 봤는데.','Father always checked the stove before he left the house.'),
    D('우린 거꾸로 하네.','And here we are doing it backwards.')]
}
const coats={
  enter(ops){
    ops.facts.night=1
    ops.facts.done=[]
    ops.talk([S('불은 끄지 마라.','Leave the fires burning.'),D('빈집에 불을 왜 때요?','Fires? For an empty camp?'),
      S('저쪽에서 보면 안 비었다.','From over there it won’t look empty.')])
  },
  resume(ops){
    ops.game.kind=''
    round(ops,['mentor','lee','deokjae','mansu','namil','okbun'])
    face(ops,'okbun',4.4,-3.8,point(9,-5))
    for(const id of ops.facts.done) if(id.startsWith('coat')) dress(ops,id)
    face(ops,'mansu',5.9,-4.4,point(9,-5))
    face(ops,'deokjae',3.7,-5.2,point(6,-6))
    for(const id of mouths(ops)) ops.who(id).eating=false
    if(outcome(ops).namIl==='hurt') face(ops,'namil',4.6,-6.6,point(0,-20),{seated:true})
  },
  update(ops,dt){
    const {facts,p,game}=ops
    gone(ops)
    const left=[...posts,...lamps].filter(at=>!facts.done.includes(at.id))
    const lee=ops.who('lee'),mentor=ops.who('mentor')
    // Dong-wook carries the coats and has an opinion about each of them.
    const by=point(p.x-1.5*Math.cos(p.yaw),p.d+1.5*Math.sin(p.yaw))
    lee.still=distance(lee,p)>3?{x:by.x,d:by.d,face:'player'}:{face:'player'}
    mentor.still??={x:-.4,d:5.4,face:'player'}
    const near=[...left].sort((a,b)=>distance(a,p)-distance(b,p))[0]
    if(distance(p,ops.who('okbun'))<6) ops.chat('bills',O('백 장이면 돼요? 손으로 밀면 금방이에요.','Will a hundred handbills do? I can print them by hand in no time.'))
    if(near){
      const n=left.filter(at=>at.id.startsWith('coat')).length
      ops.aim(near,near.id.startsWith('coat')?'Post':'Fire','Make the camp look lived in',
        n?n+(n===1?' coat to hang':' coats to hang')+(left.length>n?' · '+(left.length-n)+' to light':''):left.length+' to light')
      for(const at of left){
        const coat=at.id.startsWith('coat')
        if(!ops.offer(at.id,at,coat?'Hang a coat on it':at.label,{time:coat?1.1:.8,reach:2.1,height:1.1})) continue
        facts.done.push(at.id)
        if(coat) dress(ops,at.id)
        game.emit(coat?'cloth':'ignite',at)
        ops.talk(talkOf[at.id](ops))
        ops.save()
      }
      const hurry=outcome(ops).orders!=='intercepted' || outcome(ops).known
      if(hurry && ops.elapsed('column',dt)>75 && left.length<4) return leaveNow(ops)
      return false
    }
    return leaveNow(ops)
  }
}
// Somebody has to say it. Then nobody runs, because runners get looked at.
function leaveNow(ops){
  const {game,cart}=ops
  if(ops.once('count',[
    ...ops.who('mansu')?.hp?[M('누렁이가 밤눈은 나보다 낫습니다.','Nureongi sees better in the dark than I do.')]:[],
    S('하나, 둘, 셋… 됐다. 앞사람 등만 보고 가라.','One, two, three… Good. Keep your eyes on the back of whoever’s in front.')])){
    const way=[[8,-14],[30,-34],[62,-33],[92,-32],[104,-32],[124,-33]]
    for(const [i,id] of ['mansu','deokjae','okbun',...outcome(ops).namIl==='hurt'?['namil']:[],'mentor'].entries()){
      const a=ops.who(id)
      if(!a?.hp) continue
      a.still=null
      ops.send(a,way.map(([x,d])=>[x+(i%2)*1.2,d-i*1.6]),2.9,{errand:true})
    }
    cart?.go(way,1.5)
    return false
  }
  // Slowly, behind the ox. Whoever looks back sees a camp with people in it.
  if(cart) ops.aim(cart.beside(-1.1,-2),'','Walk out behind the cart','Don’t run')
  else ops.aim(null,'','Get ready to leave','')
  if(game.queue.length || ops.elapsed('away',1/60)<2.5) return false
  // The cart goes to the river. The two of them have eleven doors to knock on.
  return ops.cut('Spring Hollow')
}
// A coat on a stick, as far as anybody across the field can tell.
export function dress(ops,id){
  const at=posts.find(post=>post.id===id)
  if(!at) return
  return ops.cast(id,'ally',at.x,at.d,{side:0,dummy:true,fixed:true,yaw:at.yaw,watch:false,still:{yaw:at.yaw},story:false,hp:100})
}

// ---- Five: watching it happen --------------------------------------------------
const van=[[-6,46],[-3,47],[0,46],[3,47],[6,46],[-9,49],[9,49],[1.5,51]]
const line=[[-9,26],[-5.5,24.6],[-1.6,25.4],[2,24.4],[5.8,25.6],[-12.4,27.5],[9.8,27],[.6,28.6]]
// Who walks with him, and where each of them gets down behind the wall. The
// people from Spring Hollow come along; an older save finds three of them here.
const wall={gran:[-1.2,-21.6],boymother:[.3,-22.8],dol:[1.8,-21.8],potter:[-2.6,-22],farmer:[-3.4,-23.1]}
const mine=ops=>Object.keys(wall).filter(id=>ops.who(id)?.hp && (['gran','boymother','dol'].includes(id) || ops.facts.woke && (id!=='farmer' || ops.facts.farmer==='came')))
const village=point(0,-90)
const grove={
  enter(ops){
    const {facts}=ops
    facts.fell=0
    facts.volley=0
    for(const id of mine(ops)){
      const a=ops.who(id),[x,d]=wall[id]
      ops.leave(id)
      if(facts.woke) ops.send(a,[[3.6,-44.4],[2.4+x*.3,-34],[x,d]],{gran:2.2,farmer:2.1}[id]??2.5,{errand:true})
      else Object.assign(a,point(x,d),{hidden:false})
    }
    // They have come off the ridge. From here on they are men with rifles.
    facts.marched=1
    for(const [i,a] of ops.section('van',van.map(([x,d])=>[x*.7,d+16]),{calm:true,staged:true,officer:7}).entries()){
      ops.send(a,[van[i].slice(0,2),line[i]],1.9)
      a.lantern=i>4
    }
    if(facts.woke) ops.send(ops.who('lee'),[[3.9,-44],[3.4,-34],[3.6,-22]],2.9,{errand:true})
  },
  resume(ops){
    ops.stealth=true
    ops.game.kind='long'
    for(const at of posts) if(ops.facts.done.includes(at.id)) dress(ops,at.id)
    if(!ops.facts.woke) for(const id of mine(ops)) duck(ops,id)
    if(!ops.who('lee').path?.length) ops.stay(ops.who('lee'),3.6,-21.6,0)
    if(ops.facts.marched && !ops.every('van').length) ops.facts.marched=0
  },
  update(ops,dt){
    const {facts,p,game}=ops
    const there=distance(p,lookout)<4.6
    for(const id of mine(ops)) if(!ops.who(id).path?.length && !ops.who(id).still) duck(ops,id)
    const lee=ops.who('lee')
    if(!lee.path?.length && !lee.guardPoint){
      lee.still=null
      ops.stay(lee,3.6,-21.6,0)
    }
    if(!facts.there){
      ops.aim(lookout,'Field wall','Get out of the light',p.d>-6?'Walk. Runners get looked at.':'')
      if(facts.woke && p.d>-44) ops.chat('old woman',[G('늙은이 걸음 맞추지 말고 먼저들 가.','Don’t slow down for an old woman. Go on ahead.')])
      if(!there) return false
      facts.there=1
      ops.talk([...facts.woke?[]:[G('늙은이 걸음 맞추지 말고 먼저들 가.','Don’t slow down for an old woman. Go on ahead.')],
        J('할머니, 그건 저 주세요.','Grandmother, let me take that.'),
        G('이 간장이 너보다 나이가 많다.','This soy sauce is older than you are.')])
      ops.save()
    }
    offerJar(ops)
    jar(ops)
    wrist(ops)
    if(!facts.marched){
      facts.marched=1
      for(const [i,a] of ops.section('van',van,{calm:true,staged:true,officer:7}).entries()){
        ops.send(a,[line[i]],2.6)
        a.lantern=i>4
      }
    }
    ops.aim(p.crouch>.5&&there?null:lookout,'Field wall','Stay behind the wall',p.crouch>.5?'Look over the top':'Hold C to stay low')
    const men=ops.every('van').filter(a=>a.hp)
    const ready=men.every(a=>!a.path?.length)
    const standing=posts.filter(at=>ops.who(at.id)?.hp>0).map(at=>ops.who(at.id))
    if(!ready) return false
    const time=ops.elapsed('volley',dt)
    for(const [i,a] of men.entries()){
      const target=standing[i%standing.length]
      if(!target || time<1.4){
        if(target) a.yaw+=clamp(Math.atan2(Math.sin(bearing(a,target)-a.yaw),Math.cos(bearing(a,target)-a.yaw)),-dt*4,dt*4)
        a.aim=Math.min(1,(a.aim||0)+dt*2)
        continue
      }
      a.yaw=bearing(a,target)
      a.aim=1
      a.roundAt??=time+.13*i
      if(time<a.roundAt) continue
      a.roundAt=time+1.5+(a.seed%5)*.17
      Object.assign(a,{fire:1,shotTarget:target})
      game.emit('enemy',a)
      game.emit('hit',target)
      facts.volley++
      // Straw takes a good deal of killing.
      if(facts.volley%7===0){
        target.hp=0
        game.emit('cloth',target)
        const n=++facts.fell
        if(n===1) ops.talk([D('야, 내가 맞았다.','Hey. They got me.')],true)
        if(n===2) ops.talk([G('저 저고리 내가 꿰맨 건데.','I sewed that coat.')])
      }
    }
    // The other half of the string went to Spring Hollow.
    if(facts.woke && facts.fell && !facts.burning) torch(ops)
    if(standing.length) return false
    for(const a of men) a.aim=Math.max(0,a.aim-dt)
    if(game.queue.length || ops.elapsed('puzzled',dt)<2.4) return false
    if(ops.once('straw',[C('…案山子だ。','…It’s scarecrows.')])) return false
    if(facts.woke && !behind(ops,dt)) return false
    if(ops.once('search',[C('まだ近くにいるぞ！ 灯りを持て！ 捜せ！','They’re still close! Get lanterns! Search!')])) return false
    return true
  }
}
function duck(ops,id){
  const [x,d]=wall[id]
  ops.who(id).still={x,d,face:ops.facts.looked?village:point(0,0),low:true}
}
// Four men and a tin of lamp oil. How many of them come out into the fields
// afterwards depends on how much noise there was at the doors.
function torch(ops){
  const {facts}=ops
  facts.burning=1
  facts.burn=0
  const sent=facts.ridge?.sent??0
  for(const [i,a] of ops.section('burners',[[-1,-108],[.4,-109.4],[-.4,-111.4],[.8,-112.6]],{calm:true}).entries()){
    const out=i<sent*2
    Object.assign(a,{lantern:i%2===0,unit:'burners'+(i>>1),pace:out?2.5:1.6,out,
      round:(out?[[0,-72],[0,-64.4],[4.5,-62.4],[4.5,-52],[3.6,-45],[18+i,-45],[36+i,-48],[52+i,-49],[70+i,-47],[44+i,-48]]:[[0,-104],[-.4,-90],[0,-98]])
        .map(([x,d],k)=>({x:x+(i%2)*.8,d:d-(i%2)*1.5,wait:out&&k<5?.1:2.4,yaw:out?1.57:0}))})
  }
}
// It gets light behind them. Nobody has to be told what that is.
function behind(ops,dt){
  const {facts}=ops
  if(!facts.looked){
    facts.looked=1
    for(const id of mine(ops)) if(!ops.who(id).path?.length) duck(ops,id)
  }
  return play(ops,'behind',dt,[.8,[B('저기 우리 동네인데.','That’s our village.')],1.3,
    facts.farmer==='came'?[H('작년에 새로 이은 지붕이다.','I put new thatch on last autumn.'),D('그래도 다 나왔잖아요.','Everybody’s out, though.'),H('…그래. 다 나왔지.','…Yes. Everybody’s out.')]:
      [B('허 할아버지 불이 안 보여요.','I can’t see Grandfather Heo’s lamp.'),G('…이리 와라. 보지 말고.','…Come here. Don’t look.')],.9])
}
// Kiln twine from wrist to wrist: the only way to tell a deaf man to get down.
function wrist(ops){
  const {facts,game}=ops,a=ops.who('potter')
  if(!facts.string || facts.wrist || !a?.hp || a.path?.length) return
  if(!ops.offer('wrist',a,'Hold out your wrist',{time:1.1,reach:2.6,height:.7,hands:'fence'})) return
  facts.wrist=1
  game.emit('cloth',a)
  ops.talk([P('한 번 당기면 엎드리고, 두 번 당기면 간다.','One tug, we get down. Two tugs, we go.'),D('세 번은요?','And three?'),P('세 번은 집사람이 화났을 때고.','Three was my wife, angry.')])
}
// Anybody who can't see the player can still feel him.
function tug(ops,dt){
  const {facts,p,clock,game}=ops
  if(!facts.wrist || ops.tension || !ops.file.length) return
  const near=ops.enemies.some(a=>a.calm && distance(a,p)<27)
  if(near || facts.stay){
    const at=point(p.x+.7*Math.sin(p.yaw),p.d+.7*Math.cos(p.yaw))
    if(ops.offer('tug',at,facts.stay?'Tug twice · They come':'Tug the string · They get down',{reach:3,front:-1,height:p.y,cost:.4})){
      facts.stay=!facts.stay
      facts.time.angry=0
      game.emit('cloth',p)
    }
  }
  if(!facts.stay) return
  for(const a of ops.file) a.duckUntil=clock+.35
  if(ops.elapsed('angry',dt)>19) ops.chat('three tugs',[D('방금 세 번 당겼지.','That was three tugs.'),J('…화나셨네요.','…He’s angry.')])
}
// She has been very good until now.
function hen(ops,dt){
  const {facts,game}=ops,boy=ops.who('dol')
  if(facts.hen!==1 && facts.hen!==1.5 || !boy.hp || ops.tension) return
  if(!facts.cluck){
    const close=ops.enemies.some(a=>a.calm && distance(a,boy)>9 && distance(a,boy)<19)
    if(!close || ops.p.x<14 || distance(ops.p,boy)>9) return
    facts.cluck=1
    game.emit('street',boy,'cluck')
    ops.talk([B('제가 안 그랬어요.','That wasn’t me.'),...ops.who('gran').hp?[G('날개 밑에 머리를 넣어 줘라. 밤인 줄 알게.','Put her head under her wing. She’ll think it’s night.'),B('밤인데요.','It is night.')]:[]],true)
    return
  }
  if(facts.cluck!==1) return
  if(ops.offer('tuck',boy,'Tuck her head under her wing',{time:.8,reach:3.2,front:.1,height:.8,hands:'fence'})){
    facts.cluck=2
    facts.hen=2
    return
  }
  const t=ops.elapsed('cluck',dt)
  if(t<5.5) return
  facts.cluck=3
  game.emit('street',boy,'cluck')
  lure(game,'thrown',boy,{heard:24})
  ops.talk([D('쟤 입 좀 막아.','Shut that thing up.')],true)
}

// ---- Six: through the search ---------------------------------------------------
// Pairs of men walking a field in the dark, looking where the light falls.
const searches=[
  [[-7,-14,0],[10,-15,2.6],[22,-20,2],[8,-27,-1.6],[-9,-26,-2.4]],
  [[13,-24,1.4],[26,-30,1.6],[24,-44,2.8],[10,-41,-1.6]],
  [[40,-22,2.4],[46,-31,2.8],[44,-46,3],[33,-38,-1.2]],
  [[56,-24,2],[68,-29,1.8],[67,-47,2.8],[55,-41,-1.4]]
]
const bridgehead=[[91.6,-30.6,-1.57],[91.4,-33.6,-1.57],[89.8,-31.8,-1.9],[93,-32.4,-1.57]]
const lanterns={
  enter(ops){
    const men=ops.every('van').filter(a=>a.hp)
    // Four pairs, one lamp to each. They walk out from where they stand.
    for(const [i,a] of men.entries()){
      const way=searches[i>>1]
      Object.assign(a,{staged:false,calm:true,aim:0,lantern:i%2===0,path:null,unit:'search'+(i>>1),wary:false,leg:0,home:null,pace:i>>1>1?2.1:1.7,
        round:way.map(([x,d,yaw],k)=>({x:x+(i%2)*2.2,d:d-(i%2)*1.6,yaw,wait:2.6+(k%2)*1.4}))})
    }
    ops.section('bridge',bridgehead,{calm:true,guard:true})
      .forEach((a,i)=>Object.assign(a,{lantern:i===0,fixed:i<2}))
    for(const id of mine(ops)){
      ops.who(id).still=null
      ops.join(id)
    }
    round(ops,['lee'])
    ops.release(ops.who('lee'))
    ops.talk([B('왜 쏴요? 저기 아무도 없는데.','Why are they shooting? There’s nobody there.'),
      J('등불이 몇 갠지 세어 볼래? 속으로만.','Can you count the lanterns for me? Only in your head.')])
  },
  resume(ops){
    ops.stealth=true
    // Those four go back to their bridge. The rest take up the search again.
    for(const [i,a] of ops.every('bridge').entries()) if(!a.calm && a.hp){
      const [x,d,yaw]=bridgehead[i]
      unaware(a,{x,d,yaw,home:null})
    }
    regroup(ops)
  },
  alarm(ops){ops.talk([C('いたぞ！ あそこだ！','There! Over there!')],true)},
  update(ops,dt){
    const {facts,p}=ops
    const gran=ops.who('gran')
    offerJar(ops)
    jar(ops)
    wrist(ops)
    tug(ops,dt)
    hen(ops,dt)
    if(facts.jar===undefined) gran.speed=2
    peril(ops,dt)
    settle(ops,9)
    const behind=ops.file.filter(a=>distance(a,p)>13)
    const low=p.crouch>.5
    ops.aim(hedge,'Hedge by the river',behind.length?'Wait for them':'Take them across the fields',
      ops.tension?'They have seen you · Break away or fight':
        facts.stay?'They’re waiting where you left them':low?'They stay as low as you do':'Keep out of the lanterns · C to stay low · Shots bring everyone')
    if(!ops.tension && !facts.stay){
      // Noise in the lane has turned into men in the field, and he says so.
      if(facts.woke && facts.ridge?.sent) ops.chat('extra',[D('뒤에 등불 더 있다. 아까 시끄러워서 내려온 놈들이야.','More lanterns behind us. That’s the lot we woke up with our noise.'),D('개울 쪽 말고 담 쪽으로 붙자.','Keep to the walls and stay ahead of them.')])
      if(p.x>28) ops.chat('steps',[B('다섯… 여섯…','Five… six…')])
      if(p.x>38 && facts.farmer==='came') ops.chat('field',[H('여긴 내 밭이다. 밟지 마— …아니다. 밟아라.','This is my field. Don’t tread on the— …No. Go on. Tread on it.')])
      if(p.x>53) ops.chat('shoes',[G('젊어선 이 길로 시집왔다. 신발도 없이.','I came down this road to be married. No shoes, either.')])
      if(p.x>67 && facts.woke) ops.chat('water',[B('아버지도 이 다리로 갔어요?','Did Father go over this bridge?'),T('…응. 손 흔들고 갔어.','…Yes. He waved.')])
    }
    const here=ops.file.filter(a=>distance(a,p)<8).length>=ops.file.length
    return distance(p,hedge)<3.4 && here && !facts.stay && !ops.tension
  }
}
// Forty years old, and somebody has to carry it.
function offerJar(ops){
  const {facts,p,game}=ops,gran=ops.who('gran')
  if(facts.jar!==undefined || !gran.hp || !ops.offer('jar',gran,'Carry her jar for her',{reach:2.1,height:.8})) return
  facts.jar=1
  facts.hp=p.hp
  facts.shots=game.shots
  gran.speed=2.9
  ops.talk([G('흔들지 마라. 사십 년 됐어.','Don’t shake it. That’s forty years in there.')])
}
// Rifles that can see her don't care who she is. Pin them, drop them or get
// her out of their sight. She can be hit twice.
function peril(ops,dt){
  const {facts,clock}=ops,gran=ops.who('gran')
  if(!gran.hp) return
  const shooter=ops.enemies.find(a=>!a.calm && !(a.stun>0) && !(a.mind?.pressure>.5) && distance(a,gran)<26 && ops.field.visible(a,gran,1.5,gran.duck>.5?.6:1.1))
  if(!shooter) return
  const limit={story:9,resistance:5.5,veteran:4}[ops.game.difficulty]??5.5
  const time=ops.elapsed('peril',dt)
  if(time>limit && !facts.hurt){
    facts.hurt=1
    Object.assign(gran,{wound:1,speed:1.7,stun:.8})
    ops.game.emit('hurt',gran)
    ops.talk([G('…긁힌 거다. 가자.','…It’s a scratch. Walk.')],true)
  }
  if(time>limit*2.1){
    gran.hp=0
    gran.diedAt=clock
    ops.leave('gran')
    ops.game.emit('fall',gran)
    ops.talk([B('할머니?','Grandmother?'),D('준서야. …애 데리고 가. 가!','Jun-seo. …Take the boy. Go!')],true)
    // Nothing is written down here, with them at his heels. If he falls as
    // well, he gets the whole field again, and her with it.
  }
}
// Being shot at, or shooting, with a full jar in both hands.
function jar(ops){
  const {facts,p,game}=ops
  if(facts.jar!==1) return
  game.held='jar'
  if(game.shots===facts.shots && p.hp>=facts.hp-1) return
  facts.jar=-1
  game.held=null
  game.emit('pottery',p)
  ops.talk([G('…괜찮다. 사람이 깨진 것도 아니고.','…Never mind. It isn’t a person that’s broken.')],true)
}

// ---- Seven: the lantern ----------------------------------------------------------
const guards=ops=>ops.enemies.filter(a=>a.unit==='bridge')
// There may be shooting on the other bank all night. What counts is whether
// any of them is after him.
const hunted=ops=>ops.tension && ops.enemies.some(a=>!a.calm && (a.target===ops.p || distance(a,ops.p)<28))
const bait={
  enter(ops){
    const {facts}=ops
    facts.alarm=0
    facts.woken=null
    facts.stay=false
    ops.talk([...facts.woke?[U('앞사람들은 건넜는데요. 문이 무거워서 저희가 늦었어요.','The others got over. We were too slow with the door.')]:[],
      D('다리에 넷. 다리 하나에 넷은 너무 많지.','Four on the bridge. That’s too many for one bridge.'),
      ...facts.woke && ticking(ops)?[]:asking])
  },
  resume(ops){
    ops.stealth=true
    // The ones who went ahead with the cart are over there by now.
    seat(ops,40)
    for(const id of mine(ops)){
      const [x,d]={gran:[83.6,-38.2],boymother:[84.8,-39],dol:[86,-38.2],potter:[82.4,-38.6],farmer:[81.4,-39.6]}[id]
      ops.leave(id)
      ops.who(id).still={x,d,face:point(92,-32),low:true}
    }
    ops.stay(ops.who('lee'),87.4,-38.3,.7)
    if(!ops.standing('east').length && !ops.facts.over){
      ops.section('east',[[106,20,Math.PI],[107.4,18.6,Math.PI]],{calm:true}).forEach((a,i)=>Object.assign(a,{lantern:!i,pace:1.5,
        round:[{x:106+i,d:20,yaw:-1.57,wait:3},{x:103.4+i,d:-6,yaw:-1.57,wait:2.4},{x:112+i,d:-10,yaw:1.57,wait:2}]}))
    }
  },
  alarm(){},
  update(ops,dt){
    const {facts,p,game}=ops
    jar(ops)
    const lee=ops.who('lee')
    if(facts.woke) strike(ops,dt)
    if(facts.woke && ahead.some(id=>ops.who(id)?.hp && ops.who(id).hidden)) seat(ops,40)
    if(!facts.lantern){
      // Nobody picks out a face behind a hedge from the far end of the field.
      if(distance(p,lee)<5) for(const a of ops.enemies) if(distance(a,p)>14) Object.assign(a,{notice:0,target:null,calm:true})
      ops.aim(lee,'Dong-wook','Draw them off the bridge','')
      if(!game.queue.length || ops.said('take')) if(ops.offer('lamp',lee,'Take the lantern',{reach:2.6})){
        if(facts.jar===1){
          facts.jar=2
          game.held=null
        }
        facts.lantern=1
        game.held='lantern'
        ops.talk([D('둘이 가면 둘이 놀아 줄 수 있는데.','If we both went, they’d have two of us to play with.'),J('애가 넘어지면 누가 업어요.','And who carries the boy if he falls?'),
          D('…꼭 돌아와. 국수값 안 냈어.','…Come back. I still owe you for the noodles.')],true)
        ops.save()
      }
      return false
    }
    const lamp=ops.thing('lure')
    if(facts.lantern===1){
      game.held='lantern'
      ops.aim(lanternPost,'North bridge','Let them see the light',ops.tension?'Keep running · Hang it on the far post':'Head upriver with the lantern held high')
      // Everybody on this bank can see a lamp going the wrong way.
      if(ops.elapsed('lit',dt)>1.6 && distance(p,hedge)>7) for(const a of ops.enemies){
        if(a.unit==='east' || !a.calm || a.chasing || distance(a,p)>95) continue
        a.chasing=1
        a.fixed=false
        a.round=[{x:lanternPost.x-2-(a.seed%4),d:lanternPost.d-4-(a.seed%5),yaw:0,wait:30}]
        Object.assign(a,{leg:0,pace:4.1+(a.seed%3)*.2,curious:null,waypoint:null,waitFrom:null})
        if(ops.once('spotted')){
          game.emit('signal',a)
          ops.talk([C('灯りだ！ 川上だ！ 追え！','A light! Upriver! After it!')],true)
        }
      }
      if(ops.offer('hang',lanternPost,'Hang the lantern on the post',{time:.6,reach:2.2,height:1.5})){
        facts.lantern=2
        game.held=null
        ops.set('lure','whole',p)
        game.emit('wood',lanternPost)
        for(const a of ops.enemies) if(a.unit!=='east' && !a.calm) Object.assign(a,{calm:true,target:null,notice:0,wary:true,
          round:[{x:lanternPost.x-3-(a.seed%5)*1.4,d:lanternPost.d-9-(a.seed%4)*1.6,yaw:.3,wait:40}],leg:0,pace:3.6})
        ops.notice(facts.wrist && ops.who('potter').hp?'The potter’s string is on the lamp. Take the other end over':'They are watching the lamp, not you')
        ops.save()
      }
    }else{
      ops.aim(shrine,'Shrine','Cross over and come round in the dark',hunted(ops)?'Lose them on the far bank':p.x<100?'Over the bridge':'Down the far bank, out of the lantern')
      // They spend their first rounds on the lamp.
      const at=ops.elapsed('shots',dt)
      string(ops,dt)
      if(lamp && lamp.state!=='broken' && at>4 && ops.enemies.some(a=>distance(a,lanternPost)<16)){
        ops.set('lure','broken')
        game.emit('enemy',ops.enemies.sort((a,b)=>distance(a,lanternPost)-distance(b,lanternPost))[0])
        if(!facts.pulls && ops.once('empty',[C('…誰もいない。','…There’s no one here.')])) facts.fooled=1
      }
    }
    cross(ops,dt)
    downriver(ops)
    relief(ops,dt)
    marker(ops)
    settle(ops,9)
    if(p.x<112 || distance(p,shrine)>9 || hunted(ops)) return false
    return !!facts.over || ops.elapsed('late',dt)>10
  }
}
const asking=[D('누가 저 위에서 좀 놀아 주면 되는데.','If only somebody would play with them up there for a while…'),
  J('등불 줘요.','Give me the lantern.')]
const ticking=ops=>!['held','left'].includes(ops.facts.clock)
// Shots bring everyone. From this side that is whoever is searching upriver,
// and from the other the three at the shrine. They come down to the far end of
// the bridge and shoot, and what hits them there isn't undone.
const down=[[89.4,2],[90.2,-12],[90.6,-22]]
function downriver(ops){
  const {facts,game}=ops
  if(facts.woken==null && ops.tension && ops.clock-(ops.p.shotAt??-9)<1) facts.woken=ops.clock
  if(facts.woken==null || facts.sent || ops.clock-facts.woken<4) return
  facts.sent=1
  const n={story:3,resistance:5,veteran:7}[game.difficulty]??5
  const from=arrive(game,Array.from({length:n},(_,i)=>point(88+(i%2)*1.6,18+(i>>1)*1.8)),{min:40})
  ops.section('downriver',from.map(({x,d})=>[x,d,Math.PI])).forEach((a,i)=>{
    ops.send(a,down.map(([x,d])=>[x+(i%2)*1.7,d+(i>>1)*1.6]),3.6,{errand:'wary',lantern:i===1})
    a.cooldown=1.5+i*.3
    a.rally=point(90.6,-22)
    // With nobody to shoot at they go back to the water's edge and look about.
    a.round=[{x:89.6+(i%2)*1.6,d:-16-i*2.4,yaw:1.57,wait:14},{x:88.4+(i%2)*1.6,d:8+i*2,yaw:.4,wait:20}]
    // Every second one has heard the rifles on the other bank.
    if(i%2) a.tip=point(103.8,2)
  })
  ops.talk([D('위쪽에서 더 온다! 건너편에서 우리 애들이 붙었어!','More of them, from upriver! Our boys are fighting them on the far side!')],true)
}
const landing=[[103.2,-29.6],[103.4,-34.6],[106,-32.4]],upriver=[[103.6,3.4],[104.6,-6.8],[103.2,9.6]]
function relief(ops,dt){
  const {facts,p}=ops
  const men=tags.map(tag=>ops.who(tag)).filter(a=>a?.hp && !a.downed)
  const loud=ops.enemies.some(a=>!a.calm && (distance(a,p)<50 || distance(a,point(98,-32))<34))
  facts.lull=loud?0:(facts.lull??9)+dt
  if(loud){
    // They keep level with him, on their own side of the water.
    const posts=p.d>-12?upriver:landing
    if(men.some(a=>a.hidden)){
      const from=arrive(ops.game,landing.map(([x,d])=>point(x+9,d)),{min:26,max:60})
      for(const a of men) if(a.hidden) Object.assign(a,from[tags.indexOf(a.key)],{hidden:false})
    }
    for(const a of men){
      const [x,d]=posts[tags.indexOf(a.key)]
      if(a.guardPoint?.x===x) continue
      hold(a,x,d,-1.2)
      a.seated=false
    }
  }else if(facts.lull>5) for(const a of men) if(a.guardPoint){
    const [x,d]=seats[a.key]
    Object.assign(a,{guardPoint:null,still:{x,d,face:point(104,-32)}})
  }
}
// Ten to four was a while ago.
function strike(ops,dt){
  const {facts,game}=ops,groom=ops.who('groom')
  if(!ticking(ops) || facts.struck>=4 || !groom.hp || game.queue.length) return
  if(ops.elapsed('strike',dt)<.9*((facts.struck??0)+1)) return
  facts.struck=(facts.struck??0)+1
  game.emit('bell',groom,.3)
  if(facts.struck<4) return
  for(const a of ops.enemies) if(a.unit==='bridge' && a.calm) look(ops,a,point(85,-36),7)
  ops.talk([U('…네 시네요.','…That’s four o’clock.'),D('알아.','We know.'),...asking])
}
// Forty paces of kiln twine, and a lamp that won't hold still.
const twine=point(102.4,29.4)
function string(ops,dt){
  const {facts,game,p}=ops
  if(!facts.wrist || facts.pulls>2 || p.x<99) return
  facts.swing=Math.max(0,(facts.swing??0)-dt*.4)
  if(ops.offer('swing',twine,facts.pulls?'Again':'Pull the string',{time:.5,reach:3.2,front:-.4,height:.8,hands:'pull'})){
    facts.pulls=(facts.pulls??0)+1
    facts.swing=1
    game.emit('handle',lanternPost)
    // Everybody within sight of it looks at the lamp and at nothing else.
    for(const a of ops.enemies) if(a.calm && distance(a,lanternPost)<62) look(ops,a,point(lanternPost.x+1,lanternPost.d-2),11)
    const near=ops.enemies.filter(a=>distance(a,lanternPost)<26)[0]
    if(near) game.emit('enemy',near)
    if(facts.pulls===1) ops.talk([C('まだ動くぞ！ 撃て！','It’s still moving! Fire!')],true)
    if(facts.pulls===3) ops.talk([C('…しぶとい提灯だ。','…Stubborn little lantern.')],true)
  }
}
// The one pale thing on the far bank is a jacket with its lining out.
function marker(ops){
  const {facts,p}=ops,bride=ops.who('bride')
  if(!facts.woke || !facts.over || !bride.hp) return
  if(bride.path?.length || bride.still?.x===undefined) return
  bride.pose=p.x>100 && distance(p,bride)>5 && distance(p,bride)<40?'wave':null
  if(p.x>100 && distance(p,bride)<7) ops.chat('lining',[R('여기요.','Over here.'),J('…안 보일 뻔했어요.','…I nearly missed you.'),R('이래서 뒤집어 입은 거예요.','That’s why it’s inside out.'),J('…네.','…Of course.')])
}
// The others go when the bridge is clear, whoever cleared it.
function cross(ops,dt){
  const {facts}=ops
  if(facts.over) return
  const clear=!ops.enemies.some(a=>distance(a,point(90,-32))<(facts.lantern?24:30))
  if(!clear || ops.elapsed('clear',dt)<1.2) return
  facts.over=1
  // The door first. Everybody else can run.
  if(facts.woke){
    ops.send(ops.who('f2'),[[86.6,-41],[89.4,-35],[92,-32],[101,-32],[114,-33],[127,-35.6],[133.2,-35.6]],2.7,{errand:true})
    ops.send(ops.who('bride'),[[89,-34],[92,-31],[103,-31],[112,-28.4]],3,{errand:true})
  }
  for(const [i,id] of [...mine(ops),'lee'].entries()){
    const a=ops.who(id),[x,d]=seats[id]
    if(!a?.hp) continue
    Object.assign(a,{still:null,guardPoint:null})
    ops.send(a,[[88,-33.6],[92,-32],[101,-32],[114,-33],[x,d]],id==='lee'?3.4:id==='farmer'?2.6:2.9+(i%3)*.1,{errand:true})
  }
}

// ---- Eight: names --------------------------------------------------------------------
const seats={mentor:[128,-31.2],lee:[125.4,-33.6],gran:[129.7,-34.6],boymother:[131.4,-33.2],dol:[130.4,-32.4],namil:[126,-31.4],mansu:[133,-36.4],deokjae:[131.8,-38.4],okbun:[126.6,-36.4],
  potter:[127.2,-37.6],farmer:[124.6,-36.8],groom:[130.4,-37.4],bride:[129,-36.6],birth:[132,-35.4],
  rifle0:[121.6,-31.4],rifle1:[121,-37.6],rifle2:[123,-28.4],
  f0:[134.4,-32.2],f1:[135.2,-33],f2:[134,-38.4],f3:[135.4,-37.2],f4:[134.8,-35],f5:[136,-34.2],f6:[136.2,-36]}
// Whoever has walked all night sits down where he stops. Rice goes round.
const sitting=['gran','boymother','namil','birth','farmer','potter','bride','f1','f3','f4','f5','f6']
const fed=['f1','f3','f4','f5','potter']
const ahead=['mentor','okbun','mansu','deokjae','namil']
const late=['gran','boymother','dol','lee','potter','farmer','groom','bride','birth','f2']
// far: only people who are at least that far from the player's eyes.
function seat(ops,far=0){
  const {facts}=ops
  for(const [id,[x,d]] of Object.entries(seats)){
    const a=ops.who(id)
    // Once the scene is running, only those who aren't there yet.
    if(!a?.hp || far && (late.includes(id) || ops.clock>.3 && !a.hidden)) continue
    if(!facts.woke && ['potter','farmer','groom','bride','birth',...flock.map(([id])=>id)].includes(id) || id==='farmer' && facts.farmer!=='came') continue
    // She stays where the door was put down, with a man at either end of it.
    if(['groom','f2','birth'].includes(id) && facts.porters===1 && ops.clock>.3) continue
    if(id==='birth' && facts.door && distance(facts.door,point(x,d))<9){
      Object.assign(a,{path:null,pose:'cradle',still:{face:'player',seated:true}})
      continue
    }
    const unseen=far?distance(a,ops.p)>far && !inView(ops.game,point(x,d)) && (a.hidden || !inView(ops.game,a)):ops.clock<.3 && distance(a,point(x,d))>6 || a.hidden
    if(far && a.hidden && !unseen) continue
    if(unseen) Object.assign(a,ops.field.nearest(x,d),{hidden:false})
    Object.assign(a,{path:null,guardPoint:null,hidden:false,pose:id==='birth'?'cradle':null,lift:0,still:{x,d,face:id==='mansu'?point(136,-38):'player',seated:sitting.includes(id)}})
  }
}
const tens=['','열','스물','서른'],ones=['','하나','둘','셋','넷','다섯','여섯','일곱','여덟','아홉']
const korean=n=>tens[Math.floor(n/10)]+ones[n%10]
const small=['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen']
const english=n=>n<20?small[n]:['twenty','thirty'][Math.floor(n/10)-2]+(n%10?'-'+small[n%10]:'')
const capital=word=>word[0].toUpperCase()+word.slice(1)
// Seong-ho counts the heads he can see. The smallest one is under a quilt.
export const heads=ops=>1+ops.people.filter(a=>a.side>=0 && a.hp>0 && !a.hidden && !a.dummy && !a.post).length
const given={dol:'Dol some rice',potter:'the potter some rice',bride:'the bride some rice',farmer:'Old Heo some rice',boymother:'his mother some rice',namil:'Nam-il some rice'}
// What is said at the shrine, in the order he goes about it. Most of them have
// one thing each, and not one of them the thing they thought they were saving.
const stories={
  count(ops){
    const {facts}=ops,n=heads(ops),lamps=5+(facts.woke?facts.ridge?.sent??0:0)
    const fell=tags.some(tag=>ops.who(tag) && !ops.who(tag).hp)
    return [[...fell?[S('…'+korean(n-1)+', '+korean(n)+'.','…'+capital(english(n-1))+', '+english(n)+'.'),
      O('다리로 뛰어간 사람이 안 왔어요.','The ones who ran down to the bridge haven’t come back.'),S('…봤다. 이름부터 적자.','…I saw. We’ll write their names down first.')]:
      [S('…'+korean(n-1)+', '+korean(n)+'. 다 왔다.','…'+capital(english(n-1))+', '+english(n)+'. That’s everyone.')],
      ...facts.woke?[W(korean(n+1)+'이요.',capital(english(n+1))+'.'),S('…'+korean(n+1)+'.','…'+capital(english(n+1))+'.')]:[],
      S('등불이 얼마나 되더냐.','How many lanterns did they have?'),D('많던데요.','A lot.'),
      B(ones[lamps]+'이요. 속으로 셌어요.',capital(english(lamps))+'. I counted in my head.'),
      S('…이 애 이름 적어라.','…Write this boy’s name down.')]]
  },
  chalk:()=>[[B('이게 분필이에요?','That’s chalk?'),J('이걸로 이름을 써. 봐.','It writes names. Watch.')]],
  small:()=>[[B('…이게 저예요?','…That’s me?'),J('응. 너야.','Yes. That’s you.'),B('…작다.','…I’m small.')]],
  name:ops=>[ops.who('gran').hp?[J('할머니, 성함이 어떻게 되세요?','Grandmother, what’s your name?'),
    G('…그걸 물어본 사람은 네가 처음이다.','…You’re the first who ever asked.'),
    G('간난이. 받침은 네가 알아서 써라.','Gan-nan. You’ll have to see to the spelling.')]:
    [T('…몰라요. 다들 그냥 할머니라고 불렀어요.','…I don’t know. Everybody just called her Grandmother.'),
      ...ops.facts.jar>0?[B('간장은 여기 있는데.','Her soy sauce is here, though.')]:[],
      J('샘골 할머니. …그렇게 적을게요.','The grandmother from Spring Hollow. …That’s what I’ll write.')]],
  dol:({facts})=>facts.hen?[ops=>void ops.game.emit('street',ops.who('dol'),'cluck'),.6,
    [J('또 배야?','Your stomach again?'),B('…배가 알 낳았어요.','…My stomach laid an egg.'),B('이건 아기 엄마 거예요.','This is for the baby’s mother.')]]:[],
  bride:({facts})=>facts.clock==='held'?[[R('네 시 십 분 전에서 멈췄어요.','It stopped at ten to four.'),J('다시 가게 할까요?','Shall I start it again?'),R('…아뇨. 아직 집에 있는 시간이잖아요.','…No. On that clock, we’re still at home.')]]:
    facts.clock==='left'?[[R('지금쯤 다섯 번 쳤겠다.','It’ll have struck five by now.'),U('…응.','…Yes.')]]:
      [...[1,2,3,4,5].flatMap(()=>[ops=>void ops.game.emit('bell',ops.who('groom'),.3),.75]),[D('…엎드릴 뻔했네.','…I nearly threw myself down.'),R('다섯 시예요. 이제 쳐도 돼요.','It’s five o’clock. It’s allowed to strike now.')]],
  // Out of the dark he can see what people say, so he doesn't have to shout.
  potter:()=>[[D('아저씨, 이제 크게 말해도 돼요.','You can speak up now, sir.'),P('안다. 이제 입이 보인다.','I know. I can see your lips.'),P('집사람도 적어 주나. 순임이.','Would you write my wife down too? Sun-im.')]],
  birth:()=>[[W('아직이요. 애 아버지 오면 지으려고요.','Not yet. I’m waiting for her father.'),J('그럼 자리 비워 둘게요.','Then I’ll leave the line open.'),W('…길게 비워 주세요.','…Leave a long one.')]],
  // He has given all of it away by now.
  eat:({facts})=>[[G(...facts.jar===-1?['간은 못 맞췄다. 그냥 먹어라.','There’s no salt in it. Eat it anyway.']:['간장 한 방울이면 찬밥도 밥이다. 먹어라.','One drop of this and cold rice is a meal. Eat.']),
    J('저는 벌써…','I already…'),G('거짓말 마라. 배에서 소리 난다.','Don’t lie to me. I can hear your stomach.')]],
  copy(ops){
    const {facts}=ops
    return [[J('버들골, 감나무골, 샘골… 다 옮겨 적었어요.','Willow Hollow, Persimmon Hill, Spring Hollow… That’s all of them copied.'),
      ...!facts.woke?[]:facts.farmer==='came'?[H('닭은 두 마리다.','It’s two hens.'),J('두 마리요. 고쳤어요.','Two. I’ve changed it.')]:
        [J('…“샘골, 허칠성. 닭 세 마리.”','…“Spring Hollow, Heo Chil-seong. Three hens.”'),...ops.who('gran').hp?[G('…그 영감 이름이 칠성이었냐.','…So his name was Chil-seong.'),G('사십 년을 옆에 살았는데.','Forty years next door.')]:[T('…그 할아버지, 이름이 있었네요.','…He had a name, then.')]],
      S('같은 걸 보고 썼는데 다르구나.','The same names. But it doesn’t read the same, does it?')]]
  },
  burn:()=>[[S('같은 종이가 다른 부대에도 갔을 거다.','The other columns will be carrying the same paper.'),
    D('그럼 우리가 더 빨라야죠.','Then we’d better be faster.')]]
}
const says=(ops,id)=>(ops.facts.spoken??=[]).push(id) && 1
// How many of them haven't finished yet.
function tell(ops,dt){
  const {facts}=ops,told=facts.spoken??=[]
  facts.tale??=0
  while(facts.tale<told.length && play(ops,'dawn'+told[facts.tale],dt,stories[told[facts.tale]](ops))) facts.tale++
  return told.length-facts.tale
}
const dawn={
  enter(ops){
    const {facts,game}=ops
    facts.night=0
    facts.dawn=1
    facts.lantern=2
    if(!facts.woke || !ops.who('f2').path?.length) facts.porters=2
    game.held=null
    if(ops.cart){
      ops.cart.place(137,-42.6,-Math.PI/2)
      ops.cart.state.away=false
    }
    // Whoever was still hunting has gone back to report an empty camp.
    for(const a of ops.enemies) Object.assign(a,{hp:a.hp,fled:true,hidden:distance(a,ops.p)>30||!ops.field.visible(ops.p,a,ops.p.y,1.4),side:0,calm:false,round:null})
  },
  resume(ops){
    if(ops.clock<.3 && ops.facts.porters===1) ops.facts.porters=2
    seat(ops)
  },
  update(ops,dt){
    const {facts,game,p}=ops,him=ops.who('mentor'),gran=ops.who('gran'),boy=ops.who('dol')
    const left=tell(ops,dt),round=facts.round??=[]
    for(const id of [...facts.fedAt && facts.woke?fed:[],...round]) if(ops.who(id)?.hp && ops.who(id).still?.seated) ops.who(id).eating=true
    if(!facts.counted){
      ops.aim(him,'Seong-ho','Let him count you','')
      if(distance(p,him)<11) facts.counted=says(ops,'count')
      return false
    }
    // Whatever he does next can be done while the last of it is still being said.
    const free=left<2 && game.queue.length<2
    // Chalk was promised through a hole in the paper.
    if(facts.woke && boy.hp && !facts.chalked){
      const step=point(129.6,-32)
      if(!facts.chalk){
        ops.aim(boy,'Dol','Show him what chalk is','')
        if(!free || !ops.offer('chalk',boy,'Show him the chalk',{reach:2.8,height:.7})) return false
        facts.chalk=says(ops,'chalk')
      }
      game.held='chalk'
      ops.aim(step,'','Write his name on the step','')
      if(!ops.write('돌이',doli,'Write Dol’s name on the step')) return false
      facts.chalked=says(ops,'small')
      game.held=null
      return false
    }
    // The names nobody asked for in time are the ones he remembers.
    const cook=gran.hp?gran:ops.who('boymother')
    if(!facts.names){
      ops.aim(cook,gran.hp?'Grandmother':'The boy’s mother','Write down who came','')
      if(free && ops.offer('ask',cook,gran.hp?'Ask her name':'Ask what the old woman was called',{reach:2.6,height:.7})){
        facts.names=says(ops,'name')
        game.held='roster'
      }
      return false
    }
    // The rice doesn't go round by itself. Who gets it next is up to him, and
    // so is who tells him something.
    if(!facts.fedAt){
      ops.aim(cook,gran.hp?'Grandmother':'The boy’s mother','Take the rice round','')
      if(ops.offer('basket',cook,'Take the basket of rice',{reach:2.6,height:.6})){
        facts.fedAt=1
        game.emit('paper',cook)
      }
      return false
    }
    const hungry=(facts.woke?['dol','potter','bride','birth','farmer']:['dol','boymother','namil']).filter(id=>ops.who(id)?.hp && !ops.who(id).hidden && ops.who(id)!==cook && !round.includes(id) && distance(ops.who(id),him)<14)
    if(!facts.copied && hungry.length){
      game.held='rice'
      ops.aim(ops.who(hungry.reduce((a,b)=>distance(ops.who(a),p)<distance(ops.who(b),p)?a:b)),'','Take the rice round',hungry.length+' left')
      if(left<2) for(const id of hungry) if(ops.offer('feed'+id,ops.who(id),id==='birth'?'Give her some and ask what the baby is called':'Give '+given[id],{reach:2.4,height:.6})){
        round.push(id)
        game.emit('paper',ops.who(id))
        ops.who(id).holding='rice'
        if(stories[id]) says(ops,id)
        if(hungry.length===1 && gran.hp) says(ops,'eat')
      }
      return false
    }
    if(!facts.copied){
      game.held='roster'
      ops.aim(him,'Seong-ho','Copy their list into the roster','')
      if(!left) ops.chat('which',[S('저쪽 명단은 어쩔까.','What about that list of theirs?')])
      if(free && ops.offer('copy',him,'Write in all seven villages',{time:3,reach:2.8,height:.8})){
        facts.copied=says(ops,'copy')
        game.emit('paper')
      }
      return false
    }
    if(!facts.burnt){
      game.held=orders
      ops.aim(him,'','Burn theirs','')
      if(free && ops.offer('burn',him,'Burn theirs',{time:1,reach:3,height:.8})){
        facts.burnt=says(ops,'burn')
        game.held=null
        game.emit('ignite',p)
      }
      return false
    }
    return !left && !game.queue.length
  },
  leave(ops){
    const {deeds}=ops.game,{facts}=ops
    ops.game.held=null
    if(facts.jar>0) deeds?.add('jarCarried')
    if(ops.who('gran').hp) deeds?.add('grandmotherSafe')
    if(ops.who('dol').hp) deeds?.add('dolSafe')
    if(!facts.woke) return
    deeds?.add('springHollow')
    if(facts.farmer==='came') deeds?.add('chilSeong')
    if(facts.hen) deeds?.add('egg')
    if(facts.clock!=='left') deeds?.add('clock')
  }
}
export const nightMove={
  version:1,
  sight:21,
  shout:20,
  shotRange:70,
  stages:[0,1,2,3,7,8,9,10],
  light,
  voices:{'Dong-wook':'lee','Seong-ho':'mentor','Nam-il':'namil','Man-su':'mansu','Deok-jae':'deokjae','Ok-bun':'okbun',Grandmother:'gran',Dol:'dol',Mother:'boymother',...voices,
    Soldier:ops=>ops.people.filter(a=>a.side===-1 && a.hp && !a.hidden && !a.fled).sort((a,b)=>distance(a,ops.p)-distance(b,ops.p))[0]},
  things(ops){
    covers.forEach(([x,d,w,l],i)=>ops.put('bank'+i,'wall',x,d,{w,l,h:1.02}))
    ops.put('ditch','wall',ditch.x,ditch.d,{w:ditch.w,l:ditch.l,h:1.06})
    villageThings(ops)
    ops.put('lure','lantern',lanternPost.x,lanternPost.d,{y:1.75,state:'broken'})
  },
  cast:camp,
  steer:burden,
  always(ops,dt){
    if(ops.facts.burning) ops.facts.burn=Math.min(1,(ops.facts.burn??0)+dt/26)
    ops.follow(dt)
    jarOnCart(ops)
    ridge(ops,dt)
    bearers(ops,dt)
  },
  beats:{list,bind,supper,coats,...hollowBeats,grove,lanterns,bait,dawn}
}
