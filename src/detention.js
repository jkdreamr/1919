import {bearing,distance,point} from './field.js'
import {setPage} from './book.js'
import {dots,read,same,timing} from './rhythm.js'
import {ahead,by,play,tail} from './cues.js'
import {Head} from './gestures.js'

// The ten days before the fire. Jun-seo learns what day it is, who is still
// alive, what he is called in here, and that Min-jae is in the last cell.
const say=name=>(ko,en)=>name+'|'+ko+'|'+en
const J=say('Jun-seo'),M=say('Min-jae'),P=say('Prisoner'),T=say('Printer'),S=say('Schoolmaster')
const K=say('Tae-sik'),I=say('Inspector')
const U=say('Student'),B=say('Boatman'),W=say('Porter'),G=say('Guard'),C=say('Clerk')

export const bunk=[-3.2,-.5,1.35,-.02]
export const tub=point(-1.95,16.35)
const under=point(2.62,.35)
const marks=point(-3.25,-2.3),pane=point(-3.95,.2),wall=point(-3.25,2.3),bars=point(-2.6,.25)
// Nobody in here has a face at night, so everybody has a knock.
export const knocks={old:'',printer:'LS',teacher:'LLL',brothers:'SLS',friend:'LL',warning:'S'}
const cells={old:point(3.12,0),printer:point(-3.12,5),teacher:point(3.12,10),brothers:point(-3.12,10),friend:point(-3.12,15)}

const shut=(ops,id,state)=>{if(ops.thing(id).state!==state) ops.set(id,state)}
// The block door opens for whoever is on his way through it and nobody else.
function doorway(ops){
  const through=['guard','clerk','taesik'].map(id=>ops.who(id)).some(a=>a?.hp && !a.hidden && a.path?.length && a.d>32.6 && a.d<40)
  const led=ops.game.step.event==='interpret' && (ops.p.d<37.4 && !(ops.who('guard').d<30))
  shut(ops,'corridor',through||led?'open':'barred')
}
function post(ops,x,d,yaw,props={}){
  const guard=ops.who('guard')
  return Object.assign(guard,{x,d,yaw,hidden:false,path:null,still:null,seated:false,lantern:false,dest:null,waypoint:null,watch:false},props)
}

// One person's knock, heard through the walls.
function heard(id,where,label,rhythm=knocks[id]){
  return (ops,dt)=>{
    if(ops.game.queue.length) return false
    const beats=timing(typeof rhythm==='function'?rhythm(ops):rhythm),key='heard'+id
    const before=ops.facts.time[key]??-.001,now=ops.elapsed(key,dt)
    const count=beats.filter(time=>time<=now).length
    for(const time of beats) if(before<time && now>=time) ops.game.emit('tap',where)
    ops.dots=(label?label+'   ':'')+dots(typeof rhythm==='function'?rhythm(ops):rhythm,count)
    if(now<beats.at(-1)+.85) return false
    delete ops.facts.time[key]
    ops.dots=''
  }
}
// The player's own knuckles. Hands back the rhythm once they pause.
function knocking(ops,label){
  const times=ops.taps??=[]
  if(ops.offer('knock',wall,label,{reach:2.1,front:.2})){
    times.push(ops.clock)
    ops.knuckle=ops.clock
    ops.game.emit('tap',wall)
  }
  if(times.length) ops.dots=dots(read(times),times.length)
  if(!times.length || ops.clock-times.at(-1)<1.25) return null
  ops.taps=[]
  ops.dots=''
  return read(times)
}

const night={
  hour:'night',
  skip(ops){shut(ops,'cellW0','open')},
  enter(ops){
    const {p}=ops
    if(p.x>-2.7 || Math.abs(p.d)>1.9) Object.assign(p,{x:bunk[0],d:bunk[1],yaw:bunk[2],pitch:bunk[3]})
    post(ops,.2,38.4,Math.PI,{lantern:true})
  },
  resume(ops){shut(ops,'cellW0','barred')},
  update(ops,dt){
    const {facts,game}=ops
    if(!facts.marks && !game.queue.length && ops.offer('marks',marks,'Look at the marks on the wall',{height:1.2})){
      facts.marks=1
      ops.talk([
        J('벽에 금이 마흔하나 있어요.','There are forty-one marks on this wall.'),
        P('그건 자네 앞사람 걸세.','The man before you made those.'),
        J('그분은 나갔어요?','Did he get out?'),
        P('…마흔두 번째가 없잖나.','…Well, there’s no forty-second.')
      ])
    }
    if(!facts.carts && !game.queue.length && ops.offer('carts',pane,'Listen at the window',{height:1.3})){
      facts.carts=1
      game.emit('wood',point(-9,1))
      ops.talk([
        J('소달구지가 지나가요. 한참 지나가요.','Ox carts going by. A lot of them.'),
        P('그럼 내일이 장날이구먼.','Then tomorrow’s market day.'),
        J('저 소리, 전에도 한 번 들었어요.','I’ve heard that once before.')
      ])
    }
    if(!facts.carts || !facts.marks){
      ops.aim(facts.marks?pane:marks,facts.marks?'Window':'Scratched wall','Work out how long you have been in here',
        '')
      return false
    }
    ops.aim(null,'','Find out where they put Min-jae','')
    return play(ops,'night',dt,[
      [P('두 장이면 오늘이 아흐레째네.','That’s two markets since you came. So today is your ninth day.'),
        J('사흘인 줄 알았는데.','I thought it was three.'),
        P('아흐레면 우리 씨감자가 싹이 이만큼은 났겠네.','Nine days. My seed potatoes will have sprouted this long.'),
        P('…묻어 줄 사람이 있어야지.','…If there were anyone to put them in the ground.')],
      .7,
      [J('저랑 같이 온 사람 못 보셨어요? 키는 저만 하고, 말이 빨라요.','Did you see the man they brought in with me? My height. Talks fast.'),
        P('여기선 사흘이면 다 말이 느려지네.','Three days in here and everyone talks slow.'),
        J('민재야! 박민재!','Min-jae! Park Min-jae!'),
        G('黙れ！','Quiet!')],
      ops=>{
        ops.send(ops.who('guard'),[[0,34],[-.3,20],[-.9,2.4],[-1.15,.9]],2.5)
        ops.save()
      },
      [P('소리 지르지 말고 벽에다 하게. 벽은 안 시끄러우니.','Don’t shout. Tell the wall. Walls don’t make noise.')]
    ])
  }
}

// What people say when somebody takes a knock that is already in use.
const taken=[
  ['old',P('그건 내 거네. 자네 건 아직 젊어야지.','That knock is mine. Yours ought to sound younger.')],
  ['warning',T('그건 간수라니까요.','I told you. That one means the guard’s coming.')],
  ['printer',T('어, 그건 전데요.','Hey. That’s my knock.')],
  ['teacher',S('그건 내가 쓰고 있소.','That one is in use.')],
  ['brothers',T('형제가 웃어요. 자기들 거래요.','The brothers are laughing. They say that one’s theirs.')]
]
const wallTalk={
  hour:'night',
  skip(ops){shut(ops,'cellW0','open')},
  enter(ops){
    const guard=ops.who('guard')
    if(guard.hidden) post(ops,.2,38.4,Math.PI,{lantern:true})
    if(!guard.path?.length && guard.d>30) ops.send(guard,[[0,34],[-.3,20],[-.9,2.4],[-1.15,.9]],2.5)
  },
  resume(ops){
    shut(ops,'cellW0','barred')
  },
  update(ops,dt){
    const {facts,game,p}=ops,guard=ops.who('guard')
    // Somebody lying down, or somebody standing up in the middle of the night?
    const here=guard.d<3 && !guard.path?.length
    if(here){
      guard.yaw+=(-Math.PI/2-guard.yaw)*Math.min(1,dt*5)
      if(p.crouch<.5 && ops.elapsed('stood',dt)>.9 && ops.once('stood')){
        game.emit('knock',bars)
        ops.talk([G('寝ろ！','Lie down!'),P('서서 자는 사람 처음 보나.','Never seen a man sleep standing up?')],true)
      }
    }
    const over=play(ops,'wall',dt,[
      heard('warning',wall,'The wall'),
      [J('벽이… 두드려요.','The wall’s… knocking.'),P('그럼 대답을 해야지. 버릇없이.','Then answer it. Where are your manners?')],
      ops=>{
        ops.aim(wall,'Wall','Answer whoever is behind the wall','')
        return knocking(ops,'Knock on the wall')!=null || ops.elapsed('shy',dt)>24
      },
      [T('아니, 따라 하면 어떡해요. 두 번은 ‘간수 온다’예요.','No, don’t repeat it! Two means the guard’s coming.'),
        J('…그럼 방금 제가…','…So I just…'),
        T('온 방에 간수 온다고 한 거죠.','Told the whole block the guard’s coming.'),
        P('오긴 오네.','Well. He is.')],
      ops=>{
        ops.aim(null,'','Look asleep before the guard gets here','Hold C to lie down')
        return here && ops.elapsed('look',dt)>3.4 && !game.queue.length
      },
      ops=>{
        if(!ops.said('stood')) ops.talk([G('…子供か。','…Just a kid.')])
        ops.send(guard,[[-.6,3],[0,34],[.2,38.4]],2.7)
        ops.save()
      },
      ops=>{
        ops.aim(null,'','Wait until he has gone','')
        return guard.d>9
      },
      [T('한 번은 ‘나 여기 있다’. 그거면 다예요.','One knock is “I’m here.” That’s all there is to it.'),
        T('밤마다 끝방까지 한 바퀴 돌아요. 누가 남았나.','Every night we knock, cell by cell, down to the last. To see who’s left.')],
      ops=>{ops.aim(null,'','Listen to who is still here','')},
      heard('old',cells.old,'The old man'),
      heard('printer',cells.printer,'The printer'),
      heard('teacher',cells.teacher,'The schoolmaster'),
      heard('brothers',cells.brothers,'?'),
      [T('형제예요. 한 방에 둘이.','Brothers. Two in one cell.')],
      2.2,
      [T('…끝방은 늘 이래요. 새로 왔는데, 대답을 안 해요.','…The last cell’s always like that. He’s new. He never answers.'),
        T('이제 그쪽 걸 정해요. 딴 사람이랑 안 겹치게.','Now pick a knock of your own. One nobody else is using.')],
      ops=>{
        ops.aim(wall,'Wall','Choose a knock that means you','Tap E in your own rhythm, then wait')
        const mine=knocking(ops,'Knock') ?? (ops.elapsed('choose',dt)>45?'LSSL':null)
        if(mine==null) return false
        ops.facts.time.choose=0
        const clash=taken.find(([id])=>same(knocks[id],mine))
        const wrong=clash?.[1]??(mine.length>7?T('그건 노래죠.','That’s not a knock. That’s a song.'):null)
        facts.tries=(facts.tries??0)+1
        if(wrong && facts.tries<4){
          ops.talk([wrong])
          return false
        }
        facts.mine=mine.slice(0,7)
        ops.save()
      },
      [T('좋네요. 넘길게요.','That’ll do. I’ll pass it on.')],
      ops=>{ops.aim(null,'','Listen','')},
      heard('mine1',cells.printer,'You',ops=>ops.facts.mine),
      heard('mine2',cells.teacher,'You',ops=>ops.facts.mine),
      heard('mine3',cells.friend,'You',ops=>ops.facts.mine),
      2.6,
      heard('mine4',cells.friend,'The last cell',ops=>ops.facts.mine),
      .7,
      heard('friend',cells.friend,'The last cell'),
      1,
      [J('세 번. …박, 민, 재.','Three knocks. …Park, Min, Jae.'),
        T('끝방이 대답했어요. 처음이에요.','The last cell answered. That’s the first time ever.')],
      1.2
    ])
    if(ops.dots) ops.hint=ops.dots
    return over
  }
}

// Seven bowls. It was nine yesterday.
const queue=['cell0','cell1','cell2','cell3','cell4','cell5','cell6']
const who={cell0:'the old man',cell1:'the printer',cell2:'the schoolmaster',cell3:'Min-jae',cell4:'the student',cell5:'the boatman',cell6:'the porter'}
const table={
  cell0:()=>[P('바닥을 긁게. 누룽지는 바닥에 있네.','Scrape the bottom. That’s where the crisp rice is.'),
    J('위부터 푸라던데요.','They told me to serve from the top.'),
    P('그러니까 누룽지가 남지.','That’s why there’s always some left.'),
    P('사발 밑에 못 하나 있네. 끝방 짐꾼한테. 문을 아는 사람이야.','There’s a nail under my bowl. It’s for the porter, last door. He understands doors.'),
    J('걸리면요?','And if they catch me with it?'),
    P('밥에서 나왔다고 하게. 여기 밥이면 믿을 걸세.','Say you found it in the rice. With this rice, they’ll believe you.')],
  cell1:()=>[T('바닥에 놔 줘요. 손이 아직 자고 있어서.','On the floor, please. My hands aren’t awake yet.'),
    J('그 쌀알은 뭐예요?','What are the grains for?'),
    T('조판요. 먹기 전에 한 줄씩 짜요. 안 잊어버리게.','Setting type. One line before I eat. So I don’t forget how.'),
    S('오늘도 거꾸로요.','Backwards again today.'),
    T('활자는 원래 거꾸로 짠다고 몇 번을 말해요!','Type goes in backwards! How many times?'),
    S('읽는 사람 생각도 하시오.','Do consider your readers.'),
    T('마지막 자가 비었어요. 손이 그건 못 집어서.','I’m one letter short. My fingers won’t do it.'),
    T('사람 인. 두 획이면 돼요.','“Person.” It’s only two strokes.')],
  cell2:()=>[J('밥이요.','Rice.'),
    S('온전한 문장으로 하시오.','In a full sentence, please.'),
    J('…이것은 식은 밥입니다.','…This is cold rice.'),
    S('좋소. 정확하기까지 하오.','Good. And accurate.'),
    S('밤에 서기가 이름을 부를 거요. 들리거든 바로 대답하시오.','Tonight a clerk reads out names. When you hear yours, answer at once.'),
    J('제 이름은 저도 알아요.','I know my own name.'),
    S('그건 두고 봅시다.','We shall see about that.')],
  cell3:()=>[M('어서 옵쇼. 처음 뵙는 분이네.','Welcome, sir, come in! I don’t believe we’ve met.'),
    K('육 년을 한 책상에 앉아 놓고.','You two shared a desk for six years.'),
    M('이 방은 벽도 말을 해.','In this cell, even the wall talks.'),
    K('…다 썼어? 걷어 오래.','…Finished writing? He wants the paper back.'),
    K('준서야. 밥은 먹었냐.','Jun-seo. Have you eaten?'),
    J('일곱 그릇이야. 네 건 없어.','Seven bowls. None of them’s yours.')],
  // Once the clerk has taken his paper and gone.
  alone:()=>[M('벽이 갔어?','Has the talking wall gone?'),
    J('갔어. …너 얼굴이…','It’s gone. …Your face…'),
    M('알아. 잘생겼지. 그만 봐.','I know. Handsome. Stop staring.'),
    J('저 종이는 뭐야?','What was all that paper?'),
    M('숙제.','Homework.'),
    J('…흰쌀밥은?','…And the white rice?'),
    M('숙제하면 줘.','You get it for doing your homework.'),
    J('누구 이름 썼어?','Whose names are you writing?'),
    M('밥 식는다. 이건 옆방 애 갖다줘. 밤새 울더라.','The rice is getting cold. Take this to the kid next door. He cried all night.'),
    M('그리고 너, 여기선 나 모르는 거다.','And in here, you’ve never met me.'),
    J('육 년을 한 책상에 앉았다던데.','I hear we shared a desk for six years.'),
    M('처음 듣는 얘기네.','First I’ve heard of it.')],
  cell4:ops=>[...ops.facts.white>0?[U('이거… 흰밥이에요?','Is this… white rice?'),
    J('옆방에서.','From next door.')]:[],
    U('형. 저 이름 댔어요. 세 개나.','I gave them names. Three of them.'),
    J('…누구?','…Whose?'),
    U('할아버지랑, 큰아버지 두 분요. 다 산소에 계세요.','My grandfather and two uncles. They’re all up in the graveyard.'),
    U('옆방 형이 그렇게 하랬어요.','The man next door told me to.')],
  cell5:()=>[B('밥에 물이 이만큼이면, 난 노부터 찾네.','With rice this watery, I start looking for my oar.'),
    J('내일은 되게 해 달라고 할게요.','I’ll ask for it thicker tomorrow.'),
    B('됐네. 뜨는 맛에 먹지.','Don’t. At least it floats.')],
  cell6:ops=>[...ops.facts.nail===3?[W('오늘 밥엔 건더기가 있구먼.','There’s something solid in today’s rice.'),
      J('씹지 마세요.','Don’t bite it.'),
      W('이만하면 빗장 핀이 빠지겠네. 며칠 밤만 주게.','This’ll work the pin out of that bolt. Give me a few nights.')]:[],
    W('자넨 먹었나?','And you? Have you eaten?'),
    J('전 벌써 먹었어요.','I already ate.'),
    W('언제?','When?'),
    J('…아까요.','…Before.'),
    W('어머니가 그러시지? 벌써 먹었다고.','Your mother says that, doesn’t she? That she already ate.')]
}
// He walks behind with his eyes on the boy's hands, and every few steps he looks
// into a cell instead. Whatever goes from one hand to another goes then.
function eyes(ops,guard,dt){
  const {p}=ops,turning=ops.facts.stern?2.2:3.1
  if(guard.trailing || guard.path?.length || ops.searching){
    ops.facts.time.eyes=0
    return ops.eyed=true
  }
  const time=ops.elapsed('eyes',dt)
  if(time>3.2+turning) ops.facts.time.eyes=0
  if(time<3.2) return ops.eyed=true
  const away=bearing(guard,p)+(p.x>guard.x?-1:1)*2.2
  guard.yaw+=Math.atan2(Math.sin(away-guard.yaw),Math.cos(away-guard.yaw))*Math.min(1,dt*7)
  return ops.eyed=time<3.45
}
// Seen once, somebody covers for him. Seen twice, it's gone.
function smuggle(ops,guard,dt){
  const {facts,game,p}=ops
  if(facts.nail===undefined && facts.served.includes('cell0') && game.queue.length<2){
    if(p.d>6.5){facts.nail=0;return}
    ops.aim(under,'Nail','Take the nail while the guard looks away',ops.eyed?'He is watching your hands':'He has looked away')
    if(ops.offer('nail',under,'Take the nail',{time:.6,height:.5,hands:'lay',cost:-1})){
      if(!ops.eyed){
        facts.nail=1
        game.emit('switch',under)
        ops.talk([P('넣어 두게. 짤랑거리지 않게.','Put it away. And don’t let it jingle.')],true)
        ops.save()
      }else if(!facts.stern){
        facts.stern=1
        ops.talk([G('何をしている。','What are you doing?'),J('사발이 미끄러졌어요.','The bowl slipped.')],true)
      }else{
        facts.nail=0
        game.emit('ceramic',under)
        ops.talk([G('出せ。','Hand it over.'),P('…아깝네. 벽에서 뽑는 데 석 달 걸렸는데.','…Pity. That took me three months to get out of the wall.')],true)
        ops.save()
      }
    }
    return true
  }
  // Between the empty cell and the last one he wants to see those hands.
  if(facts.nail===1 && p.d>11.6 && facts.served.includes('cell2') && (ops.searching || !game.queue.length)){
    if(!ops.searching){
      ops.searching=true
      facts.time.search=0
      ops.talk([G('待て。手を見せろ。','Wait. Show me your hands.')],true)
    }
    const time=ops.elapsed('search',dt),gap=distance(guard,p)
    if(gap>1.5 && !guard.path?.length) game.walk(guard,p,1.5,dt)
    else guard.yaw=bearing(guard,p)
    ops.aim(null,'','Get rid of the nail before he reaches you','Drop it in the rice')
    const below=point(p.x+Math.sin(p.yaw)*.7,p.d+Math.cos(p.yaw)*.7)
    if(ops.offer('drop',below,'Drop it in the rice',{reach:2,front:-1,height:.5,cost:-9})){
      facts.nail=2
      game.emit('tap',below)
      ops.searching=false
      ops.talk([G('…何の音だ。','…What was that noise?'),J('누룽지요.','The crisp part, sir.'),G('…行け。','…Move.')],true)
      ops.save()
    }else if(time>5.2 && gap<1.8 || time>9){
      facts.nail=0
      ops.searching=false
      game.p.pain=.35
      game.emit('fall',p)
      ops.talk([G('これは何だ。','And what’s this?'),J('밥에서 나왔어요.','It was in the rice.'),G('なら俺が食ってやる。行け。','Then I’ll have it. Move.')],true)
      ops.save()
    }
    return true
  }
}
const bucket={
  place:'Morning',
  hour:null,
  from:[-3.2,.35,1.5,-.04],
  skip(ops){shut(ops,'cellW0','open')},
  enter(ops){
    const {facts}=ops
    facts.served=[]
    post(ops,-1.05,-1.05,.9)
    shut(ops,'cellW0','open')
  },
  resume(ops){
    shut(ops,'cellW0','open')
  },
  update(ops,dt){
    const {facts,game,p}=ops,guard=ops.who('guard'),pail=point(-1.5,.55)
    if(!facts.pail){
      ops.aim(pail,'Rice bucket','Carry the rice round','')
      play(ops,'pail',dt,[
        [G('一〇四八番。出ろ。飯だ。','One-oh-four-eight. Out. Rice.'),
          P('자네 부르네. 번호표 안 봤나?','He means you. Haven’t you looked at your number?'),
          P('난 아흔둘일세. 나이랑 얼추 맞아.','I’m ninety-two. Close enough to my age.')]
      ])
      if(ops.offer('pail',pail,'Pick up the bucket',{height:.5})){
        facts.pail=1
        game.emit('wood',pail)
        ops.talk([G('七杯だ。','Seven bowls.'),P('어제는 아홉이었는데.','It was nine yesterday.')],true)
        ops.save()
      }
      return false
    }
    if(!ops.searching) tail(ops,guard,p,dt,{gap:3.6})
    eyes(ops,guard,dt)
    if(smuggle(ops,guard,dt)) return false
    const {served}=facts,left=queue.filter(id=>!served.includes(id))
    // Nobody has the ladle put in his hand while somebody is still talking.
    if(game.queue.length<2) for(const id of left){
      const a=ops.who(id),at=point(Math.sign(a.x)*2.6,a.d),treat=id==='cell4' && facts.white===1
      if(!ops.offer('serve'+id,at,treat?'Slip him the white rice':'Fill a bowl for '+who[id],{time:.9,reach:1.75,hands:'ladle'})) continue
      served.push(id)
      game.emit('ceramic',at)
      if(treat && ops.eyed){
        facts.white=0
        ops.talk([G('白米だと？ 誰にもらった。','White rice? Who gave you that?'),J('…제 거예요.','…It’s mine.'),G('もう違う。','Not any more.')],true)
      }
      if(id==='cell6' && facts.nail===2) facts.nail=3,game.deeds.add('nail')
      ops.talk(table[id](ops))
      ops.save()
    }
    typesetting(ops)
    collecting(ops)
    // They were on the round last night.
    if(Math.abs(p.d-10)<1.9 && served.includes('cell2')) ops.chat('brothers',[
      J('여긴 두 분이—','There were two of them in—'),
      S('그냥 지나가시오.','Walk on past.'),
      S('…빈 그릇은 두고.','…But leave their empty bowls.')])
    daughter(ops,dt)
    const next=left[0] && ops.who(left[0])
    const waiting=facts.asked && !facts.told && by(ops,ops.who('cell1'),3.2)
    if(waiting) ops.aim(ops.who('cell1'),'Printer','Tell him about his daughter, or go on','')
    else if(served.includes('cell1') && !(facts.strokes>1) && by(ops,ops.who('cell1'),3.6)) ops.aim(type,'Rice grains','Finish the printer’s line, or go on','')
    else if(served.length && game.queue.length>1 && by(ops,ops.who(served.at(-1)),3.6)) ops.aim(ops.who(served.at(-1)),'',
      left.includes('cell3')?'Take the rice down to the last cell':'Finish the round','')
    else if(next) ops.aim(point(Math.sign(next.x)*2.6,next.d),left[0]==='cell3'?'Last cell':'Next cell',
      left.includes('cell3')?'Take the rice down to the last cell':'Finish the round',(left.length===1?'One bowl':left.length+' bowls')+' left in the bucket')
    else ops.aim(null,'','','')
    if(left[0]==='cell4' && facts.white===1 && game.queue.length<2) ops.aim(point(Math.sign(next.x)*2.6,next.d),'Next cell','Slip the boy Min-jae’s white rice',ops.eyed?'The guard is watching your hands':'He has looked away')
    return !left.length && play(ops,'back',dt,[.8,[G('一〇四八番。来い。','One-oh-four-eight. This way.')]])
  }
}
// Tae-sik writes a beautiful hand, so he is the one they send for the paper.
const collect=point(-1.75,14.55)
function collecting(ops){
  const {facts,game,p}=ops,a=ops.who('taesik')
  if(!facts.collect){
    if(p.d<6.6 || facts.served.includes('cell3')) return
    facts.collect=1
    ops.send(a,[[-2.2,40],[-.3,40],[0,37.6],[0,34],[-.4,20],[collect.x,collect.d]],3.4)
  }else if(facts.collect===1){
    if(!a.path?.length) a.still={x:collect.x,d:collect.d,face:facts.served.includes('cell3')?'player':ops.who('cell3')}
    if(!facts.served.includes('cell3') || game.queue.length>1 || a.path?.length) return
    facts.collect=2
    game.emit('paper',a)
    ops.send(a,[[-.4,20],[0,34],[0,37.6],[-.3,40],[-2.2,40],[desk.x+1.7,desk.d+.3]],2.7)
  }else if(facts.collect===2 && a.d>19 && !game.queue.length){
    facts.collect=3
    if(by(ops,ops.who('cell3'),6)) ops.talk(table.alone()),facts.white=1
    else facts.collect=4
    ops.save()
  }
}
// 人 is two strokes that hold each other up, and reads the same from behind.
const type=point(-2.62,4.35)
function typesetting(ops){
  const {facts,game}=ops,done=facts.strokes??0
  if(done>1 || !facts.served.includes('cell1') || game.queue.length>1) return
  if(!ops.offer('stroke'+done,type,done?'Lean the second stroke on it':'Lay the first stroke for him',{time:1.1,height:.4,reach:1.9,front:.2,hands:'lay',cost:-.6,kneel:.04})) return
  facts.strokes=done+1
  game.emit('chalk',type)
  ops.talk(done?[
    T('하나 더. 거기 기대게.','One more. Lean it on that one.'),
    S('…그 자는 뒤집어 봐도 사람이구려.','…That letter says “person” even backwards.'),
    T('제 말이요.','That’s what I keep saying.')
  ]:[
    T('비스듬히. 좀 길게.','On a slant. Longer.'),
    S('그것도 거꾸로요.','Also backwards.')
  ])
  ops.save()
}
// He asks once. What there is to tell depends on what happened in March.
function daughter(ops,dt){
  const {facts,game}=ops,father=ops.who('cell1')
  if(!facts.served.includes('cell1') || facts.told) return
  if(!facts.asked){
    if(game.queue.length || !by(ops,father,4)) return
    if(!(facts.strokes>1) && ops.elapsed('linger',dt)<4) return
    facts.asked=1
    ops.talk([T('…저기, 장날에요. 파란 저고리 입은 애 못 봤어요?','…Listen. Market day. Did you see a girl in a blue jacket?'),
      T('열여섯인데, 성질이 저 닮았어요.','Sixteen. She’s got my temper.')])
    return
  }
  if(!by(ops,father,4.6)){
    facts.told='no'
    game.queue.splice(1)
    ops.talk([T('…아니에요. 밥 식겠어요.','…Never mind. The rice will get cold.')])
    return
  }
  if(game.queue.length>1 || !ops.offer('told',point(-2.6,5),'Tell him you saw her',{cost:-1})) return
  facts.told='yes'
  game.queue.length=0
  ops.talk(game.deeds.has('okbun')?[
    J('골목으로 뛰었어요. 저한테 욕하면서요.','She got away down an alley. Swearing at me.'),
    T('뭐라고 했는데요?','Swearing what?'),
    J('…선생님 앞에선 못 해요.','…Not in front of the schoolmaster.'),
    S('해 보시오. 맞춤법은 봐 드리겠소.','Go ahead. I shall check the spelling.'),
    T('됐어요. 우리 애 맞네.','No need. That’s my girl.')
  ]:[
    J('봤어요. …끝까지는 못 봤어요.','I saw her. …I didn’t see how it ended.'),
    T('못 봤으면, 아직 안 끝난 거죠.','Then it hasn’t ended.'),
    T('밥 고마워요.','Thanks for the rice.')
  ])
}

// Tae-sik turns the inspector's questions into other questions, and Jun-seo's
// answers into other answers. The inspector follows none of it, but anybody
// can read a head that nods or shakes.
const desk=point(-4.1,42.1),seat=point(-4.1,40.95)
const sheet=point(desk.x,41.82),given=point(desk.x+.5,41.86)
const questions=[
  {ask:[I('旗を渡したのは、奥の房の男だな。','The man in the last cell gave you the flags. Yes?'),
      K('여기 밥이 맛있냐고 물으셔.','He asks if you like the food here.')],right:'no',
    good:[I('…違うのか。','…No?'),K('違うそうです。','No, he says.')],
    bad:[I('あの男だな。','So it was him.'),K('寒くて震えているだけです。','He’s only shivering, sir.'),I('…余計なことを言うな。','…Keep your remarks to yourself.')]},
  {ask:[I('じゃあ、一人でやったのか。','Then you did it all on your own?'),
      K('어머니 보고 싶냐.','Do you miss your mother?')],right:'yes',
    good:[I('一人か。…子供のくせに。','On his own. …At his age.')],
    bad:[I('ほかに誰がいた。','Who else was there?'),K('…意味が分からなかったようです。','…I don’t think he understood, sir.'),I('お前の訳が悪い。','Then you translated it badly.')]}
]
const name=['韓','俊','瑞']
const interpret={
  hour:null,
  skip(ops){shut(ops,'cellW0','open')},
  enter(ops){
    const {facts}=ops
    facts.slips=0
    facts.written=0
    const a=ops.who('taesik'),guard=ops.who('guard')
    if(!a.path?.length && a.d<36) Object.assign(a,{x:desk.x+1.7,d:desk.d+.3})
    guard.leg=0
    ops.cast('inspector','official',-4,48.2,{side:0,yaw:Math.PI,fixed:true})
  },
  resume(ops){
    ops.head=new Head()
    shut(ops,'cellW0','open')
  },
  leave(ops){ops.hush=false},
  update(ops,dt){
    const {facts,game,p}=ops,guard=ops.who('guard'),clerk=ops.who('taesik'),boss=ops.who('inspector')
    if(!clerk.path?.length) clerk.still??={x:desk.x+1.35,d:desk.d+.35,face:desk}
    if(!facts.arrived){
      ops.aim(ahead(ops,guard,[[.2,33],[.1,37.8],[-.3,40],[-2.6,39.9],[-3,38.3]],dt,{pace:2.7})?seat:guard,'','Go with the guard','')
      if(p.d>25 && p.d<34) ops.chat('chair',[W('거긴 의자가 없네. 찾지 말게.','There’s no chair in there. Don’t go looking for one.')])
      if(p.d<40.2 || p.x>-2.6 || clerk.path?.length || game.queue.length) return false
      facts.arrived=1
      ops.aim(null,'','See what they want','')
      ops.save()
    }
    guard.still??={x:-2.2,d:38.4,face:'player'}
    // The yard door is his way in and out.
    shut(ops,'yard',boss.path?.length && boss.d>43.9 && boss.d<47.6?'open':'closed')
    return play(ops,'desk',dt,[
      [K('앉아.','Sit down.'),J('의자가 없는데.','There’s no chair.'),K('…그럼 서 있어.','…Then stand.'),
        J('뭐 쓰냐.','What are you writing?'),K('봉투. 들어올 때 뺏은 거 넣어 두는 거.','Packets. For what they take off people at the door.'),
        J('저건 민재 거네.','That one’s Min-jae’s.'),
        K('네 것도 있어. 허리끈 하나, 분필 반 토막.','There’s one for you. One belt cord. Half a stick of chalk.')],
      ops=>{
        if(game.queue.length>1) return false
        ops.aim(given,'Desk','Take back what is yours','')
        if(!facts.slid){facts.slid=1;game.emit('chalk',given)}
        if(!ops.offer('chalk',given,'Take the chalk',{height:1.05,front:.2})) return ops.elapsed('slow',dt)>16 && !!(facts.chalk=1)
        facts.chalk=1
        game.emit('chalk',given)
      },
      [K('분필은 적을 칸이 없더라.','There’s no column on the form for chalk.'),
        J('…밭은 찾았냐.','…Did you get your field back?'),K('내년에 준대.','Next year, they say.'),
        J('작년에도 내년이라며.','They said next year last year.')],
      ()=>{ops.send(boss,[[-4,46.6],[-4,44.4],[desk.x-.1,43.25]],2.3)},
      [K('온다. 고개 함부로 젓지 마. 말은 몰라도 그건 알아봐.','He’s coming. Don’t shake your head. He can’t follow our words, but he can follow that.')],
      ()=>{
        if(boss.path?.length) return false
        boss.still={x:desk.x-.1,d:43.25,face:'player'}
      },
      ...questions.flatMap((q,i)=>[q.ask,ops=>answer(ops,dt,q,i)]),
      [I('名前を書かせろ。一緒にいた奴も、全部だ。','Have him write his name. And everyone who was with him.'),
        K('네 이름만 써. 다른 건 내가 못 본 걸로 할게.','Just your own name. I’ll say I never saw the rest.')],
      ops=>{
        if(game.queue.length>1) return false
        ops.aim(sheet,'Statement','Write your own name','Hold E')
        if(!ops.offer('name',sheet,'Write your name',{time:5.4,height:1.05,front:.2,hands:'write'})){
          if(ops.active) brush(ops,dt)
          return false
        }
        facts.written=3
        ops.save()
      },
      [I('続けろ。まだ三行ある。','Go on. There are three more lines.')],
      ops=>rest(ops,dt),
      ...facts.dead?[
        [I('誰だ、これは。','Who is this?'),K('…年寄りです。よく寝ます。','…An old man, sir. He sleeps a great deal.'),
          J('뭐래?','What did he say?'),K('산 이름 썼냐고.','He asked if that’s a living man’s name.'),
          I('住所は。','Where does he live?'),K('山の上です。眺めのいい所です。','Up on the hill, sir. It has a fine view.')]
      ]:[
        [I('一人だと？ 訳したのか、お前。','One name? Did you translate what I said?'),K('はい。一人だと。','Yes, sir. He says there is only one.')],
        ()=>{
          game.emit('strike',clerk)
          clerk.stun=.7
        },
        .9,
        [I('…眼鏡を拾え。','…Pick up your glasses.')]
      ],
      ()=>{
        boss.still=null
        ops.send(boss,[[-4,44.4],[-4,46.6],[-5.2,50]],2.4)
        game.deeds.add(facts.dead?'deadNames':'taesikHurt')
        ops.save()
      },
      1.2,
      [K('…글씨는 여전하네.','…Your handwriting hasn’t changed.'),J('네 것도.','Neither has yours.')],
      .9
    ])
  }
}
// The brush makes the same small sound for every name.
function brush(ops,dt){
  if(Math.floor(ops.held/.7)!==Math.floor((ops.held-dt)/.7)) ops.game.emit('brush',sheet)
  ops.facts.written=Math.max(ops.facts.written,Math.min(name.length,Math.floor(ops.held/1.75)))
}
function answer(ops,dt,question,i){
  const {facts,game,p}=ops
  // Whatever he did with his head while they were still talking doesn't count.
  if(game.queue.length>1){
    ops.head.clear()
    return false
  }
  ops.asking=question.right
  ops.aim(ops.who('inspector'),'Inspector','Answer with your head','Look side to side to shake it · up and down to nod')
  const said=ops.head.read(p,ops.clock),waited=ops.elapsed('head'+i,dt)
  if(waited>9) ops.chat('head'+i,K('고개라도 움직여.','Move your head, at least.'))
  if(!said && waited<20) return false
  ops.asking=null
  game.queue.splice(1)
  if(said===question.right) ops.talk(question.good)
  else{
    if(said) facts.slips++
    ops.talk(said?question.bad:[I('口がないのか、首がないのか。','Has he lost his tongue, or his neck?')])
  }
}
// The student next door knew a kind of name that can't be hurt any more.
function rest(ops,dt){
  const {facts,game}=ops
  if(game.queue.length>1) return false
  ops.aim(sheet,'Statement','Three more lines','')
  if(!facts.dead && ops.offer('dead',sheet,'Write your grandfather’s name',{time:4.2,height:1.05,front:.93,hands:'write'})){
    facts.dead=1
    ops.talk([K('…그 어른은 좀 멀리 계시지 않냐.','…Doesn’t he live rather far away?'),J('산소에.','In the graveyard.')])
    ops.save()
    return
  }
  if(ops.active && ops.holding==='dead') brush(ops,dt)
  if(ops.offer('down',point(desk.x-.55,41.86),'Put the brush down',{height:1.05,front:.93})) return void game.emit('wood',desk)
  if(ops.elapsed('blank',dt)>9) ops.chat('blank',I('書け。','Write.'))
  return ops.facts.time.blank>22
}

// The register comes down the block, one cell at a time. Read aloud in
// Japanese, nobody's name is quite his own.
const roll=[
  [30,[C('ゴ・トクシュ。','Go Tokushu.'),W('하이.','Here.')]],
  [25,[C('チョウ・スイ。','Cho Sui.'),B('하이, 하이.','Yes, yes.')]],
  [20,[C('キン・エイキ。','Kin Eiki.'),U('하… 하이!','H-here!')]],
  [15.4,[C('ボク・ビンザイ。','Boku Binzai.'),M('하이. 글씨 예쁘죠?','Here. Nice handwriting, isn’t it?'),C('…次。','…Next.')]],
  [10.8,[C('ヨ・ショウサイ。','Yo Shosai.'),S('その字は「ジョ」と読みます。','That character is read “Jo.”'),
    C('…ジョ・ショウサイ。','…Jo Shosai.'),S('はい。','Present.')]],
  [9.6,[C('リ・ダイショク。','Ri Daishoku.')],'gone'],
  [9.6,[C('リ・ショウショク。','Ri Shoshoku.')],'gone'],
  [9.6,[G('昨日です。','Those two were yesterday, sir.')],'stroke'],
  [5,[C('リン・セイカン。','Rin Seikan.'),T('하이.','Here.')]],
  [.9,[C('サイ・ラクフク。','Sai Rakufuku.'),P('하이, 하이. 아직 있소.','Yes, yes. Still here.')]]
]
const register={
  place:'That night',
  hour:'night',
  from:[-3.2,.3,1.1,0],
  skip(ops){shut(ops,'cellW0','open')},
  enter(ops){
    post(ops,.75,33.6,Math.PI,{lantern:true})
    ops.cast('clerk','official',-.25,33,{side:0,yaw:Math.PI,fixed:true,register:true})
    ops.facts.stop=0
  },
  resume(ops){
    shut(ops,'cellW0','barred')
  },
  update(ops,dt){
    const {facts,game}=ops,clerk=ops.who('clerk'),guard=ops.who('guard')
    const stop=roll[facts.stop],called=facts.called
    // The answer is there to be given the whole time. Knowing when is the point.
    const reply=!facts.answered && ops.offer('here',bars,'Say you are here',{reach:2.4,front:-.2})
    if(!facts.answered) ops.aim(null,'','Answer when they call your name',stop?'':'The clerk is looking at you')
    if(reply && !called && facts.stop>0){
      facts.eager=(facts.eager??0)+1
      if(facts.eager<3){
        game.queue.splice(1)
        ops.talk([J('하이!','Here!'),G('貴様じゃない！','Not you!'),
          facts.eager>1?S('…남의 이름이오.','…That is somebody else’s name.'):P('남의 이름까지 챙기나. 욕심도 많네.','Answering for other people now? Greedy.')])
      }
    }
    if(stop){
      const [d,lines,what]=stop
      const gap=Math.abs(clerk.d-d)
      if(gap>.5){
        if(!clerk.path?.length && !game.queue.length){
          ops.send(clerk,[[-.3,d]],2.2)
          ops.send(guard,[[.8,d+.7]],2.2)
        }
        return false
      }
      clerk.yaw+=(((d%10<5.5 && d>1 && d!==9.6?1:-1)*Math.PI/2)-clerk.yaw)*Math.min(1,dt*4)
      if(!play(ops,'roll'+facts.stop,dt,[.35,lines,what==='gone'?2.4:.1,
        ...what==='stroke'?[()=>{game.emit('brush',clerk)},.7,()=>{game.emit('brush',clerk)},1,[C('…次。','…Next.')]]:[]])) return false
      facts.stop++
      return false
    }
    if(!facts.answered){
      clerk.yaw+=(-Math.PI/2-clerk.yaw)*Math.min(1,dt*4)
      if(!called){
        if(!play(ops,'mine',dt,[.6,[C('カン・シュンズイ。','Kan Shunzui.')]])) return false
        facts.called=1
        return false
      }
      const waited=ops.elapsed('called',dt)
      if(waited>4.2) ops.once('hint1',[S('자네요. 한준서를 저렇게 읽소.','That is you. It is how they read Han Jun-seo.')])
      if(reply || waited>11){
        facts.answered=reply?'self':'other'
        game.queue.splice(1)
        ops.talk(reply?[J('하이…?','Here…?'),...waited<4.2?[S('맞소. 그게 자네요.','Correct. That was you.')]:[],C('声が小さい。','Speak up.')]:
          [P('여기 있소! 이 사람은 귀가 먹었소!','He’s here! The boy’s deaf!'),C('…聞こえないのか。','…Deaf, is he.')])
      }
      return false
    }
    if(guard.d<14 && !facts.kept) ops.aim(null,'','Wait until they have gone','')
    const quiet=play(ops,'after',dt,[
      [J('…그게 저예요?','…That was me?'),
        P('외워 두게. 딴 데서 저렇게 부르거든, 그땐 대답하지 말고.','Learn it. And if anyone calls you that outside, don’t answer.')],
      ()=>{
        ops.send(clerk,[[-.3,4],[-.2,34.4],[-.4,39.4]],2.6)
        ops.send(guard,[[.6,5],[.3,33],[.4,38.4]],2.6)
        ops.save()
      },
      ()=>guard.d>14,
      ()=>{ops.aim(null,'','Listen to who is still here','')},
      heard('old',cells.old,'The old man'),
      heard('printer',cells.printer,'The printer'),
      heard('teacher',cells.teacher,'The schoolmaster'),
      // The round has come to a cell with nobody in it. Everyone waits.
      ()=>{
        const time=ops.elapsed('gap',dt)
        ops.aim(time>3?wall:null,'Wall','The brothers’ turn',time>8?'●●  ●●':'')
        const knock=time>2.4 && knocking(ops,'Knock for the brothers')
        if(knock==null || knock===false) return time>19
        facts.kept=same(knock,knocks.brothers)?1:2
        if(facts.kept===1) game.deeds.add('namesKept')
      },
      // If nobody else remembers it right, the printer does.
      facts.kept===1?()=>{}:(ops,dt)=>facts.kept===1 || heard('brothers',cells.printer,'')(ops,dt),
      ()=>{ops.aim(null,'','Listen to who is still here','')},
      heard('friend',cells.friend,'Min-jae'),
      1.4
    ])
    if(ops.dots) ops.hint=ops.dots
    return quiet
  }
}

// The guard can't hear anything over running water, so they can talk for as
// long as he keeps washing.
const suds=[
  [M('설거지도 하냐. 출세했네.','Dishes, now. You’ve come up in the world.'),
    M('집에선 한 개 씻고 만다며. 은지가 그러던데.','Eun-ji says you wash one and stop.'),
    J('적어 놓는대. 벽에다.','She keeps a count. On the wall.'),
    M('지금쯤 벽이 모자라겠다.','She’ll be running out of wall by now.')],
  [J('일어나 봐. 얼굴 좀 보자.','Get up. Let me see you.'),
    M('누워서도 잘 들려.','I hear you fine from here.'),
    J('민재야.','Min-jae.'),
    M('다리가 먼저 잠들었어. 깨우지 마.','My legs went to sleep first. Don’t wake them.')],
  [M('어머니한텐 장에 간다고 했어.','I told Mother I was going to market.'),
    J('알아.','I know.'),
    M('소금 한 되 사는 데 열흘 걸리는 놈이 어딨냐.','Who takes ten days to buy a measure of salt?'),
    J('바다까지 갔다고 해.','Tell her you went to the sea for it.'),
    M('…그럼 한 되 갖곤 안 되겠네. 두 되.','…Then one won’t do. I’d better bring two.')],
  [M('네가 먼저 나가면 좀 사다 드려. 갚을게.','If you’re out first, get it for her. I’ll pay you back.'),
    J('같이 나가서 네가 사.','We’ll both go, and you’ll buy it.'),
    M('응. 그러니까, 만약에.','Sure. So, just in case.')],
  [J('그 종이. 누구 이름 썼어?','The paper. Whose name did you write?'),
    M('세 글자.','Three syllables.'),
    J('누구.','Whose?'),
    M('우리 동네에 세 글자 아닌 사람 있냐?','Does anybody at home have a name that isn’t three syllables?'),
    J('장난하지 마.','This isn’t funny.'),
    M('…글씨는 예쁘게 썼어. 그것만 알아.','…I wrote it nicely. That’s all you need to know.')],
  [M('준서야. 나 너무 무서워.','Jun-seo. I’m so scared.')],
  [M('물. 물소리 내.','The water. Keep the water going.'),
    M('누가 물으면 내가 시켰다고 해.','If they ask, say I made you march.'),
    J('네가 나한테 뭘 시켜 본 적이나 있어?','When did you ever make me do anything?'),
    M('있어. 참외 훔칠 때.','Yes. When we stole the melons.'),
    J('그건 내가 하자고 했지.','That was my idea.'),
    M('그럼 이건 내 거야. 약속해.','Then the march was my idea. Promise me.'),
    J('내가 간 거야.','I went because I wanted to.'),
    M('준서야.','Jun-seo.'),
    J('내가 간 거야. 내가.','I wanted to go. Me.')]
]
const bowls={
  place:'The next night',
  hour:'night',
  from:[-1,15.5,-.9,-.3],
  skip(ops){shut(ops,'cellW0','open')},
  enter(ops){
    const {facts}=ops
    facts.washed=facts.topic=0
    post(ops,1.72,18.7,-2.2,{lantern:true,still:{x:1.72,d:18.7,face:'player',seated:true}})
    const clerk=ops.who('clerk')
    if(clerk) Object.assign(clerk,{x:-.4,d:39.4,path:null})
    // He was on his feet two days ago.
    Object.assign(ops.who('cell3'),{x:-3.12,d:15,seated:true,wound:1})
  },
  resume(ops){
    shut(ops,'cellW0','open')
  },
  leave(ops){ops.hush=false},
  update(ops,dt){
    const {facts,game}=ops,guard=ops.who('guard'),friend=ops.who('cell3')
    const scrubbing=ops.active && game.action?.id==='wash'
    ops.dry=scrubbing?0:(ops.dry??0)+dt
    if(scrubbing && Math.floor(ops.held/.62)!==Math.floor((ops.held-dt)/.62)) game.emit('slosh',tub)
    if(facts.topic<suds.length || game.queue.length && !ops.facts.cue?.smoke){
      if(ops.offer('wash',tub,scrubbing?'Keep washing':'Wash a bowl',{time:7,height:.4,hands:'wash',kneel:.42})){
        game.emit('ceramic',tub)
        facts.washed++
        ops.spent=false
      }
      if(scrubbing && !game.queue.length && ops.elapsed('topic',dt)>.7){
        facts.time.topic=0
        ops.talk([...!facts.topic && facts.kept===1?[
          M('어젯밤에 형제 차례, 네가 쳤지.','Last night, when it was the brothers’ turn to knock. That was you.'),
          J('맞게 쳤어?','Did I get it right?'),
          M('동생이 들었으면 웃었을 거야. 늦었다고.','The younger one would have laughed. You came in late.')]:[],...suds[facts.topic++]])
        ops.save()
      }
      // Two seconds of silence, and the man on the stool looks up.
      ops.hush=ops.dry>2 && game.queue.length>0 && facts.topic>0
      guard.still.face=ops.hush?'player':point(1.72,22)
      ops.aim(tub,'Washtub',facts.topic?'Keep washing so you can talk':'Wash up where Min-jae can hear you',
        ops.hush?'The guard is listening · Hold E and keep the water moving':scrubbing?'':'Hold E')
      return false
    }
    ops.hush=false
    ops.aim(friend,'Min-jae','Stay with Min-jae','')
    return play(ops,'smoke',dt,[
      .6,
      [M('…무슨 냄새 안 나?','…Do you smell something?'),
        J('누가 밥 태우나 봐.','Somebody’s burned the rice.'),
        M('저 정도면 잔치지.','That much smoke? They must be cooking a feast.')],
      ()=>{
        game.emit('bell',point(0,40))
        ops.send(guard,[[.4,24],[-.5,30.5]],3.4,{lantern:true})
        ops.save()
      },
      1.4
    ])
  }
}

// The fire. From here on the block belongs to escape.js.
const alarm={
  resume(ops){shut(ops,'cellW0','open')},
  update(ops){
    const door=ops.thing('cellW3')
    ops.aim(door,'Min-jae’s door','Get Min-jae’s door open','')
    return ops.offer('door',door,'Pull at the door',{time:1.4,reach:1.9,hands:'pull'})
  }
}

export const detention={
  voices:{Clerk:'clerk'},
  things(ops){ops.thing('cellW0').state='open'},
  cast(ops){
    // He lives in the building too, in a way.
    if(['night','wall','bucket','interpret'].includes(ops.game.step?.event)) ops.cast('taesik','man',-3.2,42.6,{side:0,name:'Tae-sik',seed:47,activity:'interpreter'})
  },
  always(ops){
    if(['night','wall','bucket','interpret','register','bowls'].includes(ops.game.step?.event)) doorway(ops)
  },
  beats:{night,wall:wallTalk,bucket,interpret,register,bowls,alarm}
}

// Whoever he got as far as the reeds with, by the only names they had there.
setPage(2,({known})=>{
  const way=deed=>known.has(deed)?'here':'gone'
  return [['민재','gone'],['두 형제','gone'],['임씨',known.has('printerLeft')?'gone':way('printerFreed')],['훈장님',way('teacherFreed')],['사공',way('boatmanFreed')],['학생',way('studentFreed')]]
})
