import {bearing,clamp,distance,point} from './field.js'
import {inView} from './arrivals.js'
import {settle} from './sentries.js'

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
  ops.cast('gran','woman',-1.1,-21.8,{side:0,name:'Grandmother',seed:191,hidden:true,speed:2.45,elder:true})
  ops.cast('boymother','woman',1.5,-22.4,{side:0,seed:77,hidden:true,speed:2.8})
  ops.cast('dol','child',2.3,-21.7,{side:0,name:'Dol',hidden:true,speed:3})
}
const round=(ops,names)=>{for(const name of names) if(ops.who(name)) ops.who(name).still=null}

// ---- One: what is in the packet ------------------------------------------
const reading=[
  [J('명단이에요. 마을 이름하고… 쌀이요.','It’s a list. Villages, and… rice.')],
  [J('버들골. 스물세 집. 쌀 두 섬.','Willow Hollow. Twenty-three houses. Two sacks of rice.'),
    D('그 쌀로 설 쇠었지.','That was our New Year.')],
  [J('감나무골. 여덟 집. 닭 세 마리.','Persimmon Hill. Eight houses. Three hens.'),
    D('…나 그 닭 먹었어. 맛있었는데.','…I ate those hens. They were good.')],
  [J('샘골. 열한 집. 솜옷 네 벌, 간장 한 단지.','Spring Hollow. Eleven houses. Four padded coats, a jar of soy sauce.')]
]
const list={
  enter(ops){
    // Last light goes while he reads, and it is full dark by the fires.
    // The evening they went for the ox is over by the time he gets to it.
    ops.facts.night=ops.game.deeds.has('oxHome')?.88:.62
    ops.facts.read=0
  },
  resume(ops){
    face(ops,'mentor',-2.2,4.55,'player',{seated:true})
    face(ops,'lee',-3.55,2.5,fire,{seated:true})
    face(ops,'namil',-.35,4.2,fire,{seated:true})
    face(ops,'deokjae',-1.05,1.35,fire,{seated:true})
    face(ops,'mansu',5.3,-1.6,point(8,-2))
    face(ops,'okbun',3.3,5.2,point(3.6,6.4))
  },
  update(ops){
    const {facts,game,p}=ops
    const him=ops.who('mentor')
    if(!facts.open){
      ops.aim(him,'Seong-ho','See what the runner was carrying','')
      if(distance(p,him)<5) ops.chat('eyes',S('읽어 봐라. 내 눈엔 이제 작은 글씨가 안 보인다.','Read it to me. Small print’s beyond my eyes now.'))
      if(ops.offer('read',him,'Take the papers',{time:.5,reach:2.6,height:.7})){
        facts.open=1
        game.held='packet'
        game.emit('paper')
      }
      return false
    }
    game.held='packet'
    ops.aim(null,'',  'Read the orders out loud','')
    if(game.queue.length) return false
    if(facts.read<reading.length){
      // The player turns to the next name when he is ready to.
      if(!facts.read || ops.offer('line'+facts.read,point(p.x+.7*Math.sin(p.yaw),p.d+.7*Math.cos(p.yaw)),'Read on',{reach:3,front:-1,height:p.y})){
        const lines=[...reading[facts.read]]
        if(facts.read===3) lines.push(...say(ops,'deokjae',K('이거… 그 집 할머니가 꿰매 준 건데요.','This one… a grandmother there sewed it for me.')))
        ops.talk(lines)
        facts.read++
      }
      return false
    }
    if(ops.once('bottom',[S('맨 밑에는.','And at the bottom?'),J('…“전부 태울 것.”','…“Burn all of it.”')])) return false
    // The best handwriting in the class.
    if(facts.quiet && ops.once('hand',[J('…이 글씨, 알아요.','…I know this handwriting.'),D('누군데.','Whose?'),
      J('같은 반이었어요. 우리 반에서 제일 예뻤어요.','A boy from my class. He had the nicest hand of any of us.'),
      S('글씨가 무슨 죄냐.','It isn’t the handwriting’s fault.')])) return false
    if(!facts.quiet) return void (ops.elapsed('hush',1/60)>1.8 && (facts.quiet=1)),false
    const hurry=outcome(ops).orders!=='intercepted' || outcome(ops).known
    if(ops.once('tonight',[S('마을이 몇이냐.','How many villages?'),J('일곱이요.','Seven.'),
      S('오늘 밤에 다 깨워야겠구나.','Then we wake all seven tonight.'),
      O('백 장이면 돼요? 손으로 밀면 금방이에요.','Will a hundred do? I can pull them by hand before you’ve eaten.'),
      ...hurry?[S('놈들도 이걸 읽었다. 벌써 떠났을 거야.','They’ve read it too. They’ll be on the road already.')]:[],
      ...outcome(ops).namIl==='lost'?[S('다리 성한 애들은 다 보내라.','Send everyone who can still run.')]:outcome(ops).namIl==='hurt'?[N('내가 간다. 휘파람 불 줄 아는 놈이 나밖에 더 있어?','I’ll go. Who else here can whistle?')]:
        [N('내가 간다. 휘파람 한 번이면 다 나와.','I’ll go. One whistle and they’re all out of bed.')]])) return false
    game.held=null
    return true
  },
  leave(ops){ops.game.held=null}
}

// ---- Two: Father's knot ----------------------------------------------------
const bind={
  enter(ops){
    const who=patient(ops),went=outcome(ops)
    if(went.namIl==='fighting'){
      const n=ops.who('namil')
      n.still=null
      ops.send(n,[[3.4,9.6],[3.2,24],[8,58]],3.8,{errand:true})
    }else if(went.namIl==='hurt') ops.once('sit',[N('아야. …됐어. 아무것도 아니야.','Ow. …It’s fine. It’s nothing.')])
    ops.facts.patient=who
  },
  resume(ops){
    list.resume(ops)
    const a=ops.who(ops.facts.patient)
    if(ops.facts.patient==='mansu') face(ops,'mansu',-.35,4.2,fire,{seated:true})
    if(a) a.wound=1
    if(outcome(ops).namIl!=='hurt') round(ops,['namil'])
  },
  update(ops){
    const {facts}=ops,a=ops.who(facts.patient)
    gone(ops)
    if(!a?.hp) return true
    const name=a.name
    const first={
      namil:[N('놔. 이 정도는 걸어 다니면 나아.','Leave it. I’ll walk it off.')],
      deokjae:[K('형, 저 이제 총 못 쏴요?','I can still shoot, can’t I?'),J('젓가락질부터 해 봐.','Start with chopsticks.')],
      lee:[D('내 피 아니야. 아마.','It’s not my blood. Probably.')],
      mansu:[M('나 말고 소부터 봐 주게.','See to the ox first. I’ll keep.')]
    }[facts.patient]
    const after={
      namil:[J('두 번 감고, 한 번은 네 쪽으로.','Twice around, and once toward yourself.'),N('누구한테 배웠냐.','Who taught you that?'),J('아버지요. 대문 달 때.','My father. Hanging our gate.')],
      deokjae:[J('두 번 감고, 한 번은 네 쪽으로.','Twice around, and once toward yourself.'),K('그거 수레 묶는 매듭인데요.','That’s a cart knot.'),J('대문 매듭이야.','It’s a gate knot.')],
      lee:[J('두 번 감고, 한 번은 네 쪽으로.','Twice around, and once toward yourself.'),D('안 떨리네, 네 손은.','Your hands don’t shake at all.')],
      mansu:[J('두 번 감고, 한 번은 네 쪽으로.','Twice around, and once toward yourself.'),M('…그 매듭은 안 풀리겠구먼.','…Well, that’s not coming undone.')]
    }[facts.patient]
    ops.aim(a,name,'Look at '+name+'’s arm','')
    if(distance(ops.p,a)<4) ops.chat('leaveit',first)
    if(!facts.tied && ops.offer('tie',a,'Tie it the way Father did',{time:2.2,reach:2.2,height:.6})){
      facts.tied=1
      a.wound=0
      a.bandaged=true
      ops.talk(after)
      ops.game.emit('ready')
    }
    return !!facts.tied && !ops.game.queue.length
  }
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
  lee:[D('간이 짜. 그래도 줄은 서겠다.','Too salty. They’ll still queue for it.')],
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
    gone(ops)
    const left=mouths(ops).filter(id=>!facts.fed.includes(id))
    // There is always one bowl fewer than there are people.
    if(!facts.bowl && left.length){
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
      const near=left.map(id=>ops.who(id)).sort((a,b)=>distance(a,ops.p)-distance(b,ops.p))[0]
      ops.aim(near,near.name,'Dish out what there is',left.length>1?'Whoever you like':'')
      for(const id of left) if(ops.offer('give'+id,ops.who(id),'Give it to '+ops.who(id).name,{reach:2.3,height:.7})){
        facts.bowl=0
        facts.fed.push(id)
        ops.who(id).eating=true
        game.emit('bowl',ops.who(id))
        ops.talk(thanks[id])
      }
      return false
    }
    game.held=null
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
    round(ops,['mentor','lee','deokjae','mansu','namil','okbun'])
    face(ops,'okbun',4.4,-3.8,point(9,-5))
    for(const id of ops.facts.done) if(id.startsWith('coat')) dress(ops,id)
    face(ops,'mansu',5.6,-4.4,point(9,-5))
    face(ops,'deokjae',3.7,-5.2,point(6,-6))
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
    if(game.queue.length) return false
    return leaveNow(ops)
  }
}
// Somebody has to say it. Then nobody runs, because runners get looked at.
function leaveNow(ops){
  const {facts,game}=ops
  if(ops.once('count',[
    ...ops.who('mansu')?.hp?[M('누렁이가 밤눈은 나보다 낫습니다.','Nureongi sees better in the dark than I do.')]:[],
    S('하나, 둘, 셋… 됐다. 앞사람 등만 보고 가라.','One, two, three… Good. Watch the back in front of you.')])){
    const cart=[[8,-14],[30,-34],[62,-33],[92,-32],[104,-32],[124,-33]]
    for(const [i,id] of ['mansu','deokjae','okbun',...outcome(ops).namIl==='hurt'?['namil']:[],'mentor'].entries()){
      const a=ops.who(id)
      if(!a?.hp) continue
      a.still=null
      ops.send(a,cart.map(([x,d])=>[x+(i%2)*1.2,d-i*1.6]),2.9,{errand:true})
    }
    return false
  }
  if(game.queue.length || ops.elapsed('away',1/60)<2.5) return false
  if(ops.once('whistle')){
    game.emit('runnerWhistle',point(2,44))
    ops.talk(outcome(ops).namIl==='fighting'?[D('남일이다. …왔다.','That’s Nam-il. …They’re here.')]:[D('휘파람이다. …왔다.','That’s the whistle. …They’re here.')])
    return false
  }
  return !game.queue.length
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
const grove={
  enter(ops){
    for(const id of ['gran','boymother','dol']) ops.who(id).hidden=false
    ops.facts.fell=0
    ops.facts.volley=0
  },
  resume(ops){
    ops.stealth=true
    round(ops,['lee'])
    for(const at of posts) if(ops.facts.done.includes(at.id)) dress(ops,at.id)
    for(const [i,id] of ['gran','boymother','dol'].entries()) ops.who(id).still={x:-1.2+i*1.5,d:-21.4-(i%2)*.5,face:point(0,0),low:true}
    ops.stay(ops.who('lee'),3.6,-21.6,0)
    if(ops.facts.marched && !ops.every('van').length) ops.facts.marched=0
  },
  update(ops,dt){
    const {facts,p,game}=ops
    const there=distance(p,lookout)<4.6
    if(!facts.there){
      ops.aim(lookout,'Field wall','Get out of the light',p.d>-6?'Walk. Runners get looked at.':'')
      if(!there) return false
      facts.there=1
      ops.talk([G('늙은이 걸음 맞추지 말고 먼저들 가.','Don’t slow down for an old woman. Go on ahead.'),
        J('할머니, 그건 두고 가셔야 돼요.','Grandmother, you’ll have to leave that.'),
        G('이 간장이 너보다 나이가 많다.','This soy sauce is older than you are.')])
      ops.save()
    }
    offerJar(ops)
    jar(ops)
    if(!facts.marched){
      facts.marched=1
      for(const [i,a] of ops.section('van',van,{calm:true,staged:true,officer:7}).entries()){
        ops.send(a,[line[i]],2.6)
        a.lantern=i===5||i===6||i===7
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
    if(standing.length) return false
    for(const a of men) a.aim=Math.max(0,a.aim-dt)
    if(game.queue.length || ops.elapsed('puzzled',dt)<2.4) return false
    if(ops.once('straw',[C('…案山子だ。','…It’s scarecrows.'),C('まだ近くにいるぞ！ 灯りを持て！ 捜せ！','They’re still close! Get lanterns! Search!')])) return false
    return true
  }
}

// ---- Six: through the search ---------------------------------------------------
// Pairs of men walking a field in the dark, looking where the light falls.
const searches=[
  [[-7,-14,0],[10,-15,2.6],[22,-20,2],[8,-27,-1.6],[-9,-26,-2.4]],
  [[13,-24,1.4],[26,-30,1.6],[24,-44,2.8],[10,-41,-1.6]],
  [[40,-22,2.4],[46,-31,2.8],[44,-46,3],[33,-38,-1.2]],
  [[56,-24,2],[68,-29,1.8],[67,-47,2.8],[55,-41,-1.4]]
]
const lanterns={
  enter(ops){
    const men=ops.every('van').filter(a=>a.hp)
    // Four pairs, one lamp to each. They walk out from where they stand.
    for(const [i,a] of men.entries()){
      const way=searches[i>>1]
      Object.assign(a,{staged:false,calm:true,aim:0,lantern:i%2===0,path:null,unit:'search'+(i>>1),wary:false,leg:0,home:null,pace:i>>1>1?2.5:1.7,
        round:way.map(([x,d,yaw],k)=>({x:x+(i%2)*2.2,d:d-(i%2)*1.6,yaw,wait:1.6+(k%2)}))})
    }
    ops.section('bridge',[[91.6,-30.6,-1.57],[91.4,-33.6,-1.57],[89.8,-31.8,-1.9],[93,-32.4,-1.57]],{calm:true,guard:true})
      .forEach((a,i)=>Object.assign(a,{lantern:i===0,fixed:i<2}))
    for(const id of ['gran','boymother','dol']){
      ops.who(id).still=null
      ops.join(id)
    }
    round(ops,['lee'])
    ops.release(ops.who('lee'))
    ops.talk([B('왜 쏴요? 저기 아무도 없는데.','Why are they shooting? There’s nobody there.'),
      J('등불이 몇 갠지 세어 볼래? 속으로만.','Can you count the lanterns for me? Only in your head.')])
  },
  resume(ops){ops.stealth=true},
  alarm(ops){ops.talk([C('いたぞ！ あそこだ！','There! Over there!')],true)},
  update(ops,dt){
    const {facts,p,game}=ops
    const gran=ops.who('gran')
    offerJar(ops)
    jar(ops)
    if(facts.jar===undefined) gran.speed=2
    peril(ops,dt)
    settle(ops,9)
    const behind=ops.file.filter(a=>distance(a,p)>13)
    const low=p.crouch>.5
    ops.aim(hedge,'Hedge by the river',behind.length?'Wait for them':'Take them across the fields',
      ops.tension?'They have seen you · Break away or fight':
        facts.stay?'They’re waiting where you left them':low?'They stay as low as you do':'Keep out of the lanterns · C to stay low · Shots bring everyone')
    if(!ops.tension && p.x>28) ops.chat('steps',[B('다섯… 여섯…','Five… six…')])
    if(!ops.tension && p.x>50) ops.chat('shoes',[G('젊어선 이 길로 시집왔다. 신발도 없이.','I came down this road to be married. No shoes, either.')])
    const here=ops.file.filter(a=>distance(a,p)<8).length>=ops.file.length
    return distance(p,hedge)<3.4 && here && !ops.tension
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
    ops.save()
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
const bait={
  enter(ops){
    ops.facts.alarm=0
    ops.talk([D('다리에 넷. 다리 하나에 넷은 너무 많지.','Four on the bridge. That’s too many for one bridge.'),
      D('누가 저 위에서 좀 놀아 주면 되는데.','If somebody would just keep them company up there…'),
      J('등불 줘요.','Give me the lantern.')])
  },
  resume(ops){
    ops.stealth=true
    // The ones who went ahead with the cart are over there by now.
    seat(ops,40)
    for(const [i,id] of ['gran','boymother','dol'].entries()){
      ops.leave(id)
      ops.who(id).still={x:83.6+i*1.2,d:-38.2-(i%2)*.8,face:point(92,-32),low:true}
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
    if(!facts.lantern){
      ops.aim(lee,'Dong-wook','Draw them off the bridge','')
      if(!game.queue.length || ops.said('take')) if(ops.offer('lamp',lee,'Take the lantern',{reach:2.6})){
        if(facts.jar===1){
          facts.jar=2
          game.held=null
        }
        facts.lantern=1
        game.held='lantern'
        ops.talk([D('둘이 가면 둘이 놀아 줄 수 있는데.','Two of us could be twice the company.'),J('애가 넘어지면 누가 업어요.','And who carries the boy if he falls?'),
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
        ops.notice('They are watching the lamp, not you')
        ops.save()
      }
    }else{
      ops.aim(shrine,'Shrine','Cross over and come round in the dark',ops.tension?'Lose them on the far bank':p.x<100?'Over the bridge':'Down the far bank, out of the lantern')
      // They spend their first rounds on the lamp.
      const at=ops.elapsed('shots',dt)
      if(lamp && lamp.state!=='broken' && at>4 && ops.enemies.some(a=>distance(a,lanternPost)<16)){
        ops.set('lure','broken')
        game.emit('enemy',ops.enemies.sort((a,b)=>distance(a,lanternPost)-distance(b,lanternPost))[0])
        if(ops.once('empty',[C('…誰もいない。','…There’s no one here.')])) facts.fooled=1
      }
    }
    cross(ops,dt)
    settle(ops,9)
    if(p.x<112 || distance(p,shrine)>9 || ops.tension) return false
    return !!facts.over || ops.elapsed('late',dt)>10
  }
}
// The others go when the bridge is clear, whoever cleared it.
function cross(ops,dt){
  const {facts}=ops
  if(facts.over) return
  const clear=!ops.enemies.some(a=>distance(a,point(90,-32))<(facts.lantern?24:30))
  if(!clear || ops.elapsed('clear',dt)<1.2) return
  facts.over=1
  for(const [i,id] of ['gran','boymother','dol','lee'].entries()){
    const a=ops.who(id)
    if(!a?.hp) continue
    Object.assign(a,{still:null,guardPoint:null})
    ops.send(a,[[88,-33.6],[92,-32],[101,-32],[114,-33],[124.4+i*1.2,-35.6-(i%2)]],id==='lee'?3.4:2.9+i*.1,{errand:true})
  }
}

// ---- Eight: names --------------------------------------------------------------------
const seats={mentor:[128,-31.2],lee:[125.4,-33.6],gran:[129.7,-34.6],boymother:[131.2,-33.4],dol:[130.4,-32.6],namil:[126,-31.4],mansu:[133,-36.4],deokjae:[131.8,-37.2],okbun:[126.6,-36.4]}
// far: only people who are at least that far from the player's eyes.
function seat(ops,far=0){
  for(const [id,[x,d]] of Object.entries(seats)){
    const a=ops.who(id)
    if(!a?.hp || far && ['gran','boymother','dol','lee'].includes(id)) continue
    if(far?distance(a,ops.p)>far && !inView(ops.game,a) && !inView(ops.game,point(x,d)):ops.clock<.3 && distance(a,point(x,d))>6) Object.assign(a,ops.field.nearest(x,d),{hidden:false})
    Object.assign(a,{path:null,guardPoint:null,hidden:false,still:{x,d,face:id==='mansu'?point(136,-38):'player',seated:['gran','boymother','namil'].includes(id)}})
  }
}
const dawn={
  enter(ops){
    const {facts,game}=ops
    facts.night=0
    facts.dawn=1
    facts.lantern=2
    game.held=null
    // Whoever was still hunting has gone back to report an empty camp.
    for(const a of ops.enemies) Object.assign(a,{hp:a.hp,fled:true,hidden:distance(a,ops.p)>30||!ops.field.visible(ops.p,a,ops.p.y,1.4),side:0,calm:false,round:null})
  },
  resume(ops){seat(ops)},
  update(ops){
    const {facts,game,p}=ops,him=ops.who('mentor'),gran=ops.who('gran')
    const near=distance(p,him)<6
    if(!facts.counted){
      ops.aim(him,'Seong-ho','Let him count you','')
      if(!near) return false
      facts.counted=1
      ops.talk([gran.hp?S('…열둘, 열셋. 다 왔다.','…Twelve, thirteen. That’s everyone.'):S('…열하나, 열둘.','…Eleven, twelve.'),
        S('등불이 얼마나 되더냐.','How many lanterns did they have?'),D('많던데요.','A lot.'),
        B('다섯이요. 속으로 셌어요.','Five. I counted in my head.'),
        S('…이 애 이름 적어라.','…Write this boy’s name down.')])
      return false
    }
    if(game.queue.length) return false
    // The names nobody asked for in time are the ones he remembers.
    if(!facts.names && !gran.hp){
      const mother=ops.who('boymother')
      ops.aim(mother,'The boy’s mother','Write down who came','')
      if(ops.offer('ask',mother,'Ask what the old woman was called',{reach:2.6,height:.7})){
        facts.names=facts.fedAt=1
        game.held='roster'
        ops.talk(['Mother|…몰라요. 다들 그냥 할머니라고 불렀어요.|…I don’t know. Everybody just called her Grandmother.',
          B('간장은 여기 있는데.','Her soy sauce is here, though.'),
          J('샘골 할머니. …그렇게 적을게요.','The grandmother from Spring Hollow. …That’s what I’ll write.')].filter(line=>facts.jar>0||!line.startsWith('Dol|')))
      }
      return false
    }
    if(!facts.names){
      ops.aim(gran,'Grandmother','Write down who came','')
      if(ops.offer('ask',gran,'Ask her name',{reach:2.6,height:.7})){
        facts.names=1
        game.held='roster'
        ops.talk([J('할머니, 성함이 어떻게 되세요?','Grandmother, what’s your name?'),
          G('…그걸 물어본 사람은 네가 처음이다.','…You’re the first who ever asked.'),
          G('간난이. 받침은 네가 알아서 써라.','Gan-nan. You’ll have to see to the spelling.')])
      }
      return false
    }
    if(!facts.fedAt){
      facts.fedAt=1
      ops.talk([G(...facts.jar===-1?['간은 못 맞췄다. 그냥 먹어라.','There’s no salt in it. Eat it anyway.']:['간장 한 방울이면 찬밥도 밥이다. 먹어라.','One drop of this and cold rice is a meal. Eat.']),
        J('저는 벌써…','I already…'),G('거짓말 마라. 배에서 소리 난다.','Don’t lie to me. I can hear your stomach.')])
      return false
    }
    if(!facts.copied){
      ops.aim(him,'Seong-ho','Copy their list into the roster','')
      ops.chat('which',S('저쪽 명단은 어쩔까.','What about that list of theirs?'))
      if(ops.offer('copy',him,'Write in all seven villages',{time:3,reach:2.8,height:.8})){
        facts.copied=1
        game.emit('paper')
        ops.talk([J('버들골, 감나무골, 샘골… 다 옮겨 적었어요.','Willow Hollow, Persimmon Hill, Spring Hollow… That’s all of them copied.'),
          S('같은 걸 보고 썼는데 다르구나.','Same names. Doesn’t read the same, does it.')])
      }
      return false
    }
    if(!facts.burnt){
      game.held='packet'
      ops.aim(him,'','Burn theirs','')
      if(ops.offer('burn',him,'Burn theirs',{time:1,reach:3,height:.8})){
        facts.burnt=1
        game.held=null
        game.emit('ignite',p)
        ops.talk([S('같은 종이가 다른 부대에도 갔을 거다.','The other columns will be carrying the same paper.'),
          D('그럼 우리가 더 빨라야죠.','Then we’d better be faster.')])
      }
      return false
    }
    return true
  },
  leave(ops){
    const {deeds}=ops.game,{facts}=ops
    ops.game.held=null
    if(facts.jar>0) deeds?.add('jarCarried')
    if(ops.who('gran').hp) deeds?.add('grandmotherSafe')
    if(ops.who('dol').hp) deeds?.add('dolSafe')
  }
}

export const nightMove={
  version:1,
  sight:21,
  shout:20,
  shotRange:70,
  stages:[0,1,2,3,4,5,6,7],
  light,
  voices:{'Dong-wook':'lee','Seong-ho':'mentor','Nam-il':'namil','Man-su':'mansu','Deok-jae':'deokjae','Ok-bun':'okbun',Grandmother:'gran',Dol:'dol',Mother:'boymother',
    Soldier:ops=>ops.people.filter(a=>a.side===-1 && a.hp && !a.hidden && !a.fled).sort((a,b)=>distance(a,ops.p)-distance(b,ops.p))[0]},
  things(ops){
    covers.forEach(([x,d,w,l],i)=>ops.put('bank'+i,'wall',x,d,{w,l,h:1.02}))
    ops.put('ditch','wall',ditch.x,ditch.d,{w:ditch.w,l:ditch.l,h:1.06})
    ops.put('lure','lantern',lanternPost.x,lanternPost.d,{y:1.75,state:'broken'})
  },
  cast:camp,
  always(ops,dt){ops.follow(dt)},
  beats:{list,bind,supper,coats,grove,lanterns,bait,dawn}
}
