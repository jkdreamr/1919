import {bearing,distance,point} from './field.js'
import {setPage} from './book.js'
import {dots,read,same,timing} from './rhythm.js'
import {ahead,by,play,tail} from './cues.js'
import {Head} from './gestures.js'

// The ten days before the fire. Jun-seo learns what day it is, who is still
// alive, what they want from him, and that Min-jae is five doors down.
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
        P('자네 앞사람이 그은 걸세. 하루에 하나씩.','The man before you made them. One for each day.'),
        J('그분은 나갔어요?','Did he get out?'),
        P('…마흔두 번째가 없잖나.','…There is no forty-second.')
      ])
    }
    if(!facts.carts && !game.queue.length && ops.offer('carts',pane,'Listen at the window',{height:1.3})){
      facts.carts=1
      game.emit('wood',point(-9,1))
      ops.talk([
        J('소달구지가 지나가요. 한참 지나가요.','Ox carts going by. A lot of them.'),
        P('그럼 내일이 장날이구먼. 닷새마다 서니까.','Then tomorrow’s market day. It’s every five days.'),
        J('저 소리, 전에도 한 번 들었어요.','I’ve heard that once before.')
      ])
    }
    if(!facts.carts || !facts.marks){
      ops.aim(facts.marks?pane:marks,facts.marks?'Window':'Scratched wall','Find out how long you have been here','')
      return false
    }
    ops.aim(ops.who('cell0'),'The old man',facts.cue?.night>3?'Find out where Min-jae is':'Find out how long you have been here','')
    return play(ops,'night',dt,[
      [P('두 장이면 오늘이 아흐레째네.','That’s two markets since you came. Today is your ninth day.'),
        J('사흘인 줄 알았는데.','I thought it was three.')],
      1.6,
      [P('자네도 곧 불려 갈 걸세. 이름을 대라고 할 거야.','They’ll come for you soon. They’ll want names.'),
        J('무슨 이름요?','What names?'),
        P('같이 만세 부른 사람들 이름이지.','Everyone who marched with you.')],
      1.8,
      [J('민재… 제 친구 민재도 같이 묶여 왔어요.','Min-jae… My friend Min-jae was tied to the same rope.'),
        J('민재야! 박민재!','Min-jae! Park Min-jae!'),
        G('黙れ！','Quiet!')],
      ops=>{
        ops.send(ops.who('guard'),[[0,34],[-.3,20],[-.9,2.4],[-1.15,.9]],2.5)
        ops.save()
      },
      [P('소리 지르지 말게. 여기선 벽을 두드려서 말하네.','Don’t shout. In here, we talk by knocking on the wall.')]
    ])
  }
}

// What people say when somebody takes a knock that is already in use.
const taken=[
  ['old',P('그건 내 걸세. 다르게 해 보게.','That one is mine. Try another.')],
  ['warning',T('그건 간수가 온다는 뜻이네.','That one means a guard is coming.')],
  ['printer',T('그건 내 걸세. 다르게 해 보게.','That one is mine. Try another.')],
  ['teacher',S('그건 내 것이오.','That one is mine.')],
  ['brothers',T('그건 형제 걸세.','That one belongs to the brothers.')]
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
        ops.talk([G('寝ろ！','Lie down!')],true)
      }
    }
    const over=play(ops,'wall',dt,[
      heard('warning',wall,'The next cell'),
      [P('옆방일세. 자네도 두드려 보게.','That’s the next cell. Knock back.')],
      ops=>{
        ops.aim(wall,'Wall','Knock back to the next cell','')
        return knocking(ops,'Knock on the wall')!=null || ops.elapsed('shy',dt)>24
      },
      [T('준서, 자넨가? 나 인쇄소 임 씨일세.','Jun-seo, is that you? It’s Im, from the print shop.'),
        T('두 번은 간수가 온다는 뜻이네. 얼른 눕게!','Two knocks mean a guard is coming. Lie down, quick!')], // voice: whisper
      ops=>{
        ops.aim(null,'','Lie down before the guard gets here','Hold C to lie down')
        return here && ops.elapsed('look',dt)>3.4 && !game.queue.length
      },
      ops=>{
        ops.send(guard,[[-.6,3],[0,34],[.2,38.4]],2.7)
        ops.save()
      },
      ops=>{
        ops.aim(null,'','Wait until he has gone','')
        return guard.d>9
      },
      [T('그날 자네가 묶어 줘서 내가 살았네.','I’m alive because you bandaged me at the march.'),
        T('우린 밤마다 두드리네. 누가 아직 살아 있는지.','We knock every night, to hear who is still alive.'),
        T('두드리는 법은 다 다르네. 들어 보게.','Everyone has a different knock. Listen.')],
      ops=>{ops.aim(null,'','Listen to who is still alive','')},
      heard('old',cells.old,'The old man'),
      heard('printer',cells.printer,'The printer'),
      heard('teacher',cells.teacher,'The schoolmaster'),
      heard('brothers',cells.brothers,'The two brothers'),
      2.2,
      [T('그다음 방은 늘 대답이 없네. 장날에 들어온 젊은이야.','The cell after that never answers. A young man, from the march.'),
        J('…민재일지도 몰라요.','…It could be Min-jae.'),
        T('그럼 자네 것을 하나 정하게. 내가 넘겨주지.','Then choose a knock of your own. I’ll pass it on to him.')],
      ops=>{
        ops.aim(wall,'Wall','Choose your own knock, and see if Min-jae answers','Tap E in any rhythm, then wait')
        const mine=knocking(ops,'Knock') ?? (ops.elapsed('choose',dt)>45?'LSSL':null)
        if(mine==null) return false
        ops.facts.time.choose=0
        const clash=taken.find(([id])=>same(knocks[id],mine))
        const wrong=clash?.[1]??(mine.length>7?T('너무 기네. 짧게 하게.','That’s too long. Make it short.'):null)
        facts.tries=(facts.tries??0)+1
        if(wrong && facts.tries<4){
          ops.talk([wrong])
          return false
        }
        facts.mine=mine.slice(0,7)
        ops.save()
      },
      [T('좋네. 넘기겠네.','Good. I’ll pass it on.')],
      ops=>{ops.aim(null,'','Listen for Min-jae','')},
      heard('mine1',cells.printer,'Your knock',ops=>ops.facts.mine),
      heard('mine2',cells.teacher,'Your knock',ops=>ops.facts.mine),
      heard('mine3',cells.friend,'Your knock',ops=>ops.facts.mine),
      2.6,
      heard('mine4',cells.friend,'The silent cell',ops=>ops.facts.mine),
      .7,
      heard('friend',cells.friend,'The silent cell'),
      1,
      [J('세 번. …박, 민, 재.','Three knocks. …Park, Min, Jae.'),
        J('민재예요! 살아 있어요!','It’s Min-jae! He’s alive!')],
      1.6,
      ops=>{ops.aim(ops.who('cell0'),'The old man','Hear how to get to Min-jae','')},
      [P('내일 아침엔 자네가 밥을 나르게. 그럼 볼 수 있네.','Carry the rice tomorrow morning. Then you can see him.')]
    ])
    if(ops.dots) ops.hint=ops.dots
    return over
  }
}

// Seven bowls. It was nine yesterday.
const queue=['cell0','cell1','cell2','cell3','cell4','cell5','cell6']
const who={cell0:'the old man',cell1:'the printer',cell2:'the schoolmaster',cell3:'Min-jae',cell4:'the student',cell5:'the boatman',cell6:'the porter'}
const table={
  cell0:()=>[P('사발 밑에 못이 하나 있네.','There is a nail under my bowl.'),
    P('끝방 짐꾼한테 갖다주게. 그걸로 문을 열 사람일세.','Take it to the porter in the last cell. He can open a door with it.')],
  cell1:()=>[T('바닥에 놔 주게. 손을 못 쓰네.','Put it on the floor. I can’t use my hands.'),
    J('손이… 왜 그래요?','Your hands… What did they do?'),
    T('전단을 누가 받아 갔는지 대라고 하더군.','They wanted the name of everyone who took a handbill.'),
    T('한 사람도 안 댔네. 자네한테도 물을 걸세.','I gave them nobody. They’ll ask you, too.')],
  cell2:()=>[S('오늘 밤 서기가 이름을 부를 거요.','Tonight a clerk will call out our names.'),
    S('일본말로 읽소. 자네는 ‘칸 슌즈이’요.','He reads them in Japanese. You will be “Kan Shunzui.”'),
    S('들리면 바로 대답하시오. 안 그러면 맞소.','Answer at once when you hear it, or they will beat you.')],
  cell3:()=>[M('…준서야.','…Jun-seo.'),
    K('박민재, 다 썼어? 종이 걷어 오래.','Park Min-jae. Finished writing? He wants the paper.'),
    J('태식아. 너 아직도 저놈들 통역이냐.','Tae-sik. You still interpret for them.'),
    K('준서야. 밥은 먹었냐.','Jun-seo. Have you eaten?'),
    J('일곱 그릇이야. 네 건 없어.','Seven bowls. None of them is yours.')],
  // Once the interpreter has taken his paper and gone.
  alone:()=>[J('너 얼굴이…','Your face…'),
    M('이름을 쓰래. 만세 부른 사람들 다.','They want names. Everyone who marched.'),
    M('쓰면 흰쌀밥을 줘.','If I write, they give me white rice.'),
    J('누구 이름 썼어?','Whose names did you write?'),
    M('밥 식는다. 이건 옆방 애 갖다줘. 밤새 울더라.','The rice is getting cold. Give this to the kid next door. He cried all night.'),
    M('그리고 나 모르는 척해. 안 그러면 너도 맞아.','And act like you don’t know me. Or they’ll beat you too.')],
  cell4:ops=>[...ops.facts.white>0?[U('이거… 흰밥이에요?','Is this… white rice?'),
    J('옆방 형이 주는 거야.','It’s from the man next door.')]:[],
    U('형. 저 이름을 세 개나 댔어요.','I gave them names. Three of them.'),
    U('다 돌아가신 분들이에요. 그럼 아무도 안 잡혀가요.','They’re all dead already. So nobody gets arrested.')],
  cell5:()=>[B('난 두만강 뱃사공일세.','I’m a boatman, from the Tumen River.'),
    B('북쪽으로 달아날 일이 생기면, 날 부르게.','If you ever have to run north, call on me.')],
  cell6:ops=>[...ops.facts.nail===3?[W('못을 가져왔군. 이틀 밤이면 이 문을 열겠네.','You brought the nail. In two nights I’ll have this door open.')]:[],
    W('열쇠는 간수 방에 걸려 있네. 저 문 밖일세.','The keys hang in the guardroom, just past that door.'),
    J('민재도 데리고 나갈 거예요.','I’m taking Min-jae out of here with me.')]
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
    ops.aim(under,'Nail','Take the nail for the porter while the guard looks away',ops.eyed?'He is watching your hands':'He has looked away')
    if(ops.offer('nail',under,'Take the nail',{time:.6,height:.5,hands:'lay',cost:-1})){
      if(!ops.eyed){
        facts.nail=1
        game.emit('switch',under)
        ops.talk([P('넣어 두게. 짤랑거리지 않게.','Put it away. Don’t let it jingle.')],true)
        ops.save()
      }else if(!facts.stern){
        facts.stern=1
        ops.talk([G('何をしている。','What are you doing?'),J('사발이 미끄러졌어요.','The bowl slipped.')],true)
      }else{
        facts.nail=0
        game.emit('ceramic',under)
        ops.talk([G('出せ。','Hand it over.'),P('…뽑는 데 여드레 걸린 못일세.','…That nail took me eight nights to pull out.')],true)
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
      ops.talk([G('…何の音だ。','…What was that noise?'),J('그릇입니다.','Just the bowls, sir.'),G('…行け。','…Move.')],true)
      ops.save()
    }else if(time>5.2 && gap<1.8 || time>9){
      facts.nail=0
      ops.searching=false
      game.p.pain=.35
      game.emit('fall',p)
      ops.talk([G('これは何だ。','What’s this?'),J('밥에서 나왔어요.','It was in the rice.'),G('…行け。','…Move.')],true)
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
      ops.aim(pail,'Rice bucket','Carry the rice, so you can reach Min-jae','')
      play(ops,'pail',dt,[
        [G('一〇四八番。出ろ。飯だ。','One-oh-four-eight. Out. Rice.'),
          P('자네 번호일세. 어서 가 보게.','That’s your number. Go on.')]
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
      J('여긴 형제가 있었는데요.','This cell held two brothers.'),
      S('새벽에 끌려갔소.','They were taken away at dawn.'),
      S('…빈 그릇은 두고 가시오.','…Leave their empty bowls.')])
    const next=left[0] && ops.who(left[0])
    if(served.includes('cell1') && !(facts.strokes>1) && by(ops,ops.who('cell1'),3.6)) ops.aim(type,'Rice grains','Finish the printer’s letter for him, or go on','')
    else if(served.length && game.queue.length>1 && by(ops,ops.who(served.at(-1)),3.6)) ops.aim(ops.who(served.at(-1)),'',
      left.includes('cell3')?'Take the rice down to Min-jae':'Take the rice to the others','')
    else if(next) ops.aim(point(Math.sign(next.x)*2.6,next.d),left[0]==='cell3'?'Min-jae':'Next cell',
      left.includes('cell3')?'Take the rice down to Min-jae':'Take the rice to the others',(left.length===1?'One bowl':left.length+' bowls')+' left in the bucket')
    else ops.aim(null,'','Go with the guard','')
    if(left[0]==='cell4' && facts.white===1 && game.queue.length<2) ops.aim(point(Math.sign(next.x)*2.6,next.d),'Next cell','Give the boy Min-jae’s white rice while the guard looks away',ops.eyed?'The guard is watching your hands':'He has looked away')
    return !left.length && play(ops,'back',dt,[.8,[G('一〇四八番。来い。取り調べだ。','One-oh-four-eight. Come. You’re going to be questioned.')]])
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
// 人 is two strokes that hold each other up. His own fingers can't lay them.
const type=point(-2.62,4.35)
function typesetting(ops){
  const {facts,game}=ops,done=facts.strokes??0
  if(done>1 || !facts.served.includes('cell1') || game.queue.length>1) return
  if(!ops.offer('stroke'+done,type,done?'Lean the second stroke on it':'Lay the rice grains for him',{time:1.1,height:.4,reach:1.9,front:.2,hands:'lay',cost:-.6,kneel:.04})) return
  facts.strokes=done+1
  game.emit('chalk',type)
  ops.talk(done?[
    T('사람 인 자일세. 하나가 기대면, 하나가 받쳐 주지.','It’s the letter for “person.” One leans, and the other holds it up.')
  ]:[
    T('하나 더. 거기 기대게.','One more. Lean it on that one.')
  ])
  ops.save()
}

// Tae-sik turns the inspector's questions into other questions, and Jun-seo's
// answers into other answers. The inspector follows none of it, but anybody
// can read a head that nods or shakes.
const desk=point(-4.1,42.1),seat=point(-4.1,40.95)
const sheet=point(desk.x,41.82),given=point(desk.x+.5,41.86)
const questions=[
  {ask:[I('旗を渡したのは、ボク・ビンザイだな。','Park Min-jae gave you the flags. Didn’t he?'),
      K('여기 밥이 맛있냐고 물으셔.','He asks if you like the food here.')],right:'no',
    good:[I('…違うのか。','…No?'),K('違うそうです。','No, he says.')],
    bad:[I('あの男だな。','So it was him.'),K('寒くて震えているだけです。','He’s only shivering, sir.'),I('…余計なことを言うな。','…Keep your remarks to yourself.')]},
  {ask:[I('じゃあ、一人でやったのか。','Then you did it all by yourself?'),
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
      ops.aim(ahead(ops,guard,[[.2,33],[.1,37.8],[-.3,40],[-2.6,39.9],[-3,38.3]],dt,{pace:2.7})?seat:guard,'','Go with the guard to be questioned','')
      if(p.d<40.2 || p.x>-2.6 || clerk.path?.length || game.queue.length) return false
      facts.arrived=1
      ops.aim(null,'','Hear what Tae-sik has to say','')
      ops.save()
    }
    guard.still??={x:-2.2,d:38.4,face:'player'}
    // The yard door is his way in and out.
    shut(ops,'yard',boss.path?.length && boss.d>43.9 && boss.d<47.6?'open':'closed')
    return play(ops,'desk',dt,[
      [K('준서야. 오늘은 내가 통역이야. 내 말대로 해.','Jun-seo. I’m translating today. Do what I tell you.'),
        J('왜 저놈들 일을 하냐.','Why do you work for them?'),
        K('우리 밭을 돌려준대. 내년에.','They say we’ll get our field back. Next year.'),
        J('작년에도 내년이라며.','They said “next year” last year, too.')],
      1.4,
      [K('…이건 네 거야. 얼른 넣어.','…This is yours. Put it away, quick.')],
      ops=>{
        if(game.queue.length>1) return false
        ops.aim(given,'Chalk','Take back Eun-ji’s chalk','')
        if(!facts.slid){facts.slid=1;game.emit('chalk',given)}
        if(!ops.offer('chalk',given,'Take the chalk',{height:1.05,front:.2})) return ops.elapsed('slow',dt)>16 && !!(facts.chalk=1)
        facts.chalk=1
        game.emit('chalk',given)
      },
      [J('은지 분필이야. …깨워 준다고 약속했는데.','It’s Eun-ji’s chalk. …I promised to wake her that morning.')],
      1.2,
      ()=>{ops.send(boss,[[-4,46.6],[-4,44.4],[desk.x-.1,43.25]],2.3)},
      [K('온다. 저 사람은 우리말을 몰라. 네 고개만 봐.','He’s coming. He knows no Korean. He only watches your head.'),
        K('내가 묻는 말에 고개로만 대답해. 그래야 민재가 살아.','Just nod or shake your head. It’s the only way Min-jae lives.')],
      ()=>{
        if(boss.path?.length) return false
        boss.still={x:desk.x-.1,d:43.25,face:'player'}
      },
      ...questions.flatMap((q,i)=>[q.ask,ops=>answer(ops,dt,q,i)]),
      [I('名前を書かせろ。一緒にいた奴も、全部だ。','Have him write his name. And the name of everyone with him.'),
        K('네 이름만 써. 다른 건 내가 못 본 걸로 할게.','Write only your own name. I’ll say I never saw the others.')],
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
        [I('誰だ、これは。','Who is this?'),K('…年寄りです。山の上に住んでいます。','…An old man, sir. He lives up on the hill.')]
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
      [K('민재는 내일 밤에 또 불려 와.','They’ll question Min-jae again tomorrow night.'),
        K('…걔, 더는 못 버텨.','…He can’t take any more.')],
      1.8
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
  ops.aim(sheet,'Statement','They want three more names','')
  if(!facts.dead && ops.offer('dead',sheet,'Write your dead grandfather’s name',{time:4.2,height:1.05,front:.93,hands:'write'})){
    facts.dead=1
    ops.talk([K('…너희 할아버지는 돌아가셨잖아.','…Your grandfather is dead.'),J('응. 그러니까 아무도 못 잡아가.','Yes. So nobody can arrest him.')])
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
  [15.4,[C('ボク・ビンザイ。','Boku Binzai.'),M('…하이.','…Here.')]],
  [10.8,[C('ジョ・ショウサイ。','Jo Shosai.'),S('はい。','Here.')]],
  [9.6,[C('リ・ダイショク。','Ri Daishoku.')],'gone'],
  [9.6,[C('リ・ショウショク。','Ri Shoshoku.')],'gone'],
  [9.6,[G('あの兄弟は死にました。','Those two brothers are dead, sir.')],'stroke'],
  [5,[C('リン・セイカン。','Rin Seikan.'),T('하이.','Here.')]],
  [.9,[C('サイ・ラクフク。','Sai Rakufuku.'),P('하이, 하이. 아직 있소.','Yes, yes. I’m still here.')]]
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
    if(!facts.answered) ops.aim(null,'','Answer when you hear “Kan Shunzui”',stop?'':'The clerk is looking at you')
    if(reply && !called && facts.stop>0){
      facts.eager=(facts.eager??0)+1
      if(facts.eager<3){
        game.queue.splice(1)
        ops.talk([J('하이!','Here!'),G('貴様じゃない！','Not you!'),
          ...facts.eager>1?[S('…남의 이름이오.','…That is somebody else’s name.')]:[]])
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
      if(waited>4.2) ops.once('hint1',[S('자네요. 한준서를 저렇게 읽소.','That is you. It is how they read “Han Jun-seo.”')])
      if(reply || waited>11){
        facts.answered=reply?'self':'other'
        game.queue.splice(1)
        ops.talk(reply?[J('하이…?','Here…?')]:[P('여기 있소! 이 사람은 귀가 먹었소!','He’s here! The boy is deaf!')])
      }
      return false
    }
    if(guard.d<14 && !facts.kept) ops.aim(null,'','Wait until they have gone','')
    const quiet=play(ops,'after',dt,[
      1,
      ()=>{
        ops.send(clerk,[[-.3,4],[-.2,34.4],[-.4,39.4]],2.6)
        ops.send(guard,[[.6,5],[.3,33],[.4,38.4]],2.6)
        ops.save()
      },
      ()=>guard.d>14,
      ()=>{ops.aim(ops.who('cell0'),'The old man','Listen to who is still alive','')},
      [P('외워 두게. 딴 데서 저렇게 부르거든, 그땐 대답하지 말고.','Remember that name. If they call it outside, don’t answer.')],
      ()=>{ops.aim(null,'','Listen to who is still alive','')},
      heard('old',cells.old,'The old man'),
      heard('printer',cells.printer,'The printer'),
      heard('teacher',cells.teacher,'The schoolmaster'),
      // The round has come to a cell with nobody in it. Everyone waits.
      2.6,
      [T('…형제 차례네.','…It’s the brothers’ turn.')],
      ()=>{
        const time=ops.elapsed('gap',dt)
        ops.aim(wall,'Wall','Knock for the two brothers, so they aren’t forgotten',time>3?'Their knock was ●●  ●●':'')
        const knock=knocking(ops,'Knock for the brothers')
        if(knock==null) return time>19
        facts.kept=same(knock,knocks.brothers)?1:2
        if(facts.kept===1) game.deeds.add('namesKept')
      },
      // If nobody else remembers it right, the printer does.
      facts.kept===1?()=>{}:(ops,dt)=>facts.kept===1 || heard('brothers',cells.printer,'The two brothers')(ops,dt),
      ()=>{ops.aim(null,'','Listen to who is still alive','')},
      heard('friend',cells.friend,'Min-jae'),
      1.4,
      ops=>{ops.aim(ops.who('cell0'),'The old man','Hear how to get to Min-jae','')},
      [P('내일 밤엔 자네가 설거지일세. 민재 방 바로 앞이야.','You wash the bowls tomorrow night. Right outside Min-jae’s cell.'),
        J('그때 말할게요. 같이 나가자고.','Then I can tell him. We’re getting out together.')]
    ])
    if(ops.dots) ops.hint=ops.dots
    return quiet
  }
}

// The guard can't hear anything over running water, so they can talk for as
// long as he keeps washing.
const suds=[
  [1,ops=>[M('준서야, 물소리 크게 내. 간수가 못 듣게.','Jun-seo, splash the water. So the guard can’t hear us.'),
    ops.facts.nail===3?J('오늘 밤에 끝방 문이 열려. 같이 나가자.','The porter will have his door open tonight. We’re getting out.'):
      J('열쇠가 어디 있는지 알아. 같이 나가자.','I know where the keys are. We’re getting out together.'),
    M('난 못 걸어. 다리가 안 움직여.','I can’t walk. My legs won’t move.'),
    J('내가 업고 갈게.','I’ll carry you.')]],
  [2.6,()=>[M('어머니한텐 장에 간다고 했어.','I told Mother I was going to market.'),
    M('소금 한 되 사는 데 열흘 걸리는 놈이 어딨냐.','Who takes ten days to buy a measure of salt?'),
    J('바다까지 갔다고 해.','Tell her you went to the sea for it.'),
    M('…그럼 한 되 갖곤 안 되겠네. 두 되.','…Then one isn’t enough. I’d better bring two.')]],
  [2.2,()=>[M('네가 먼저 나가면 좀 사다 드려. 갚을게.','If you get out first, buy it for her. I’ll pay you back.'),
    J('같이 나가서 네가 사.','We’ll go together, and you’ll buy it.')]],
  [2.4,()=>[J('그 종이에 누구 이름 썼어?','Whose names did you write on that paper?'),
    M('…잡혀갈 사람은 없어. 걱정하지 마.','…Nobody will be arrested. Don’t worry.')]],
  [3,()=>[M('준서야. 나 너무 무서워.','Jun-seo. I’m so scared.')]],
  [5,()=>[M('누가 물으면 내가 시켰다고 해.','If they ask, say I made you march.'),
    J('내가 간 거야.','I went because I wanted to.'),
    M('준서야.','Jun-seo.'),
    J('내가 간 거야. 내가.','I wanted to go. Me.')]]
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
      if(scrubbing && !game.queue.length && suds[facts.topic] && ops.elapsed('topic',dt)>suds[facts.topic][0]){
        facts.time.topic=0
        ops.talk(suds[facts.topic++][1](ops))
        ops.save()
      }
      // Two seconds of silence, and the man on the stool looks up.
      ops.hush=ops.dry>2 && game.queue.length>0 && facts.topic>0
      guard.still.face=ops.hush?'player':point(1.72,22)
      ops.aim(tub,'Washtub',facts.topic?'Keep washing, so the guard can’t hear you talk':'Wash the bowls, and tell Min-jae you’re getting out',
        ops.hush?'The guard is listening · Hold E and keep the water moving':scrubbing?'':'Hold E')
      return false
    }
    ops.hush=false
    ops.aim(friend,'Min-jae','Stay with Min-jae','')
    return play(ops,'smoke',dt,[
      2.2,
      [M('…무슨 냄새 안 나?','…Do you smell something?'),
        J('연기야. 등잔이 넘어졌나 봐.','Smoke. A lamp must have gone over.')],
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
    ops.aim(door,'Min-jae’s door','Get Min-jae out before the fire comes','')
    return ops.offer('door',door,'Pull at the door',{time:1.4,reach:1.9,hands:'pull'})
  }
}

export const detention={
  voices:{Clerk:'clerk','Tae-sik':'taesik',Inspector:'inspector'},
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
