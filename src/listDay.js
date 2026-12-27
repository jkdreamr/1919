import {bearing,distance,point} from './field.js'
import {arrive} from './arrivals.js'
import {look} from './sentries.js'
import {D,J,ahead,hush,lines,names as strokes,near,put,says,stage,steps,east,north,south,west} from './companyLife.js'
import {homes} from './willow.js'
import {teacher} from './whistle.js'

// Willow Hollow, the day the list came. In the morning he has a class that
// makes faces behind his back, then a grandmother who says she has eaten, then
// a gate off its hinge. In the afternoon there are soldiers on the road.
const C=says('Soldier'),Z=says('Sergeant'),A=says('Schoolmaster')
const B=says('Gap-su'),G=says('Old Mrs Yun'),Q=says('Geum-sun'),U=says('Bun-i'),P=says('Bong-gu'),R=says('Bok-rye'),W=says('Gap-su’s mother'),Y=says('Miller'),V=says('Old farmer')
const board=point(-64,112.4),chair=point(-64,110.4)
const taught=ops=>ops.game.deeds.has('elderHome') && teacher(ops)

// ---- Fifteen: the back of the teacher's head ----------------------------------
const desk=[[-65.9,107.5,'makdong'],[-64.9,107.9,'geumsun'],[-63.8,107.4,'buni'],[-62.8,107.8,'bonggu'],[-61.6,106.9,'millgirl'],[-66.7,106.2,'cow']]
const letters=[['ㄱ','Write ㄱ on the board'],['ㄴ','Write ㄴ next to it'],['ㄷ','Write ㄷ next to it']]
const marks=[[[-.5,.5,.5,.5],[.5,.5,.3,-.5]],[[-.5,.5,-.5,-.5],[-.5,-.5,.5,-.5]],[[-.5,.5,.5,.5],[-.5,.5,-.5,-.5],[-.5,-.5,.5,-.5]]]
// The chalk follows the hand, so a letter is on the board as far as he has got.
function chalk(ops,n,part){
  marks.forEach((list,i)=>list.forEach(([x,y,u,v],k)=>{
    const id='chalk'+i+k,size=.36,done=i<n?1:i>n?0:Math.max(0,Math.min(1,part*list.length-k))
    if(!done) return ops.unprop(id)
    const cx=board.x+(i-1)*.46+size*(x+(u-x)*done/2)
    ops.prop(id,'chalk',cx,board.d-.028,{y:1.19+size*(y+(v-y)*done/2),yaw:0,roll:Math.atan2(v-y,u-x),long:size*Math.hypot(u-x,v-y)*done+.018})
  }))
}
// Who gets up while he writes which letter, and what is said when he turns round.
const clowns=[
  ['bonggu',1.02,.5,[P('…파리요. 파리가 있었어요.','…A fly. There was a fly.'),J('파리는 내려놓고 앉아.','Put the fly down and sit.')]],
  ['cow',1.5,.8,[V('…쟤가 시켰소.','…The boy put me up to it.'),J('어르신.','Sir.')]],
  ['lee',1.6,.4,[D('…표정 수업이야.','…I’m teaching faces.'),Q('선생님, 저 아저씨 벌세워요.','Teacher, make that man stand in the corner.')]]
]
const giggle=[Q('킥킥.','Hee hee.'),U('푸흡.','Pfff.'),B('크크크.','Heh heh heh.')]
function writing(ops,dt){
  const {facts,game,p}=ops,c=facts.class??={n:0,held:0,up:0,over:0,caught:0},{n}=c
  const [key,tall,start,caught]=clowns[Math.min(2,n)],clown=ops.who(key)
  const facing=!!clown && Math.cos(bearing(p,clown)-p.yaw)>.62
  ops.prop('gourd','gourd',clown?.x??0,clown?.d??0,{y:tall+.05,yaw:ops.clock,hidden:!(c.up>0 && !c.over)})
  if(c.up>0 && !c.over){
    c.up+=dt
    const seen=facing && c.up>.15
    if(seen || c.up>({story:3.2,resistance:2.3,veteran:1.7}[game.difficulty]??2.3)){
      c.over=1
      if(clown.still) clown.still.seated=true
      if(seen) c.caught++,ops.talk(caught,true)
      else if(n<2) ops.talk([[Q('선생님만 못 봤대요.','Teacher’s the only one who missed it.')],[P('선생님, 방금 거 진짜 웃겼는데.','Teacher, that was a really good one.')]][n],true)
    }
  }
  if(n>2) return c.over>0
  if(c.done){
    // The letter stands there. Whoever is still up gets his moment.
    if(!c.over && c.up>0) return false
    Object.assign(c,{n:n+1,up:n<2?0:c.up,over:n<2?0:1,done:0})
    if(n===0) ops.talk([P('낫이다!','It’s a sickle!'),J('…맞아. 낫 놓고 기역 자.','…Yes. It’s shaped like a sickle. That’s how you remember it.')])
    if(n===1) ops.talk([Q('선생님. 분필이 왜 반밖에 없어요?','Teacher. Why have you only got half a stick of chalk?'),J('반으로 부러뜨리면 두 개니까.','Break it in half and you’ve got two.')])
    return false
  }
  ops.aim(board,'Board','Teach the first lesson',c.up>0 && !c.over?'Somebody is up to something behind you':'')
  const wrote=ops.offer('letter',board,letters[n][1],{time:1.9,reach:2.7,front:.3,height:1.1})
  const held=ops.holding==='letter'?ops.held:0
  if(Math.floor(held/.45)>(c.scratch??0)) game.emit('chalk')
  c.scratch=Math.floor(held/.45)
  if(!c.up && held>start && clown?.still){
    c.up=.01
    clown.still.seated=false
    ops.talk([giggle[n]])
  }
  if(!wrote) return false
  facts.board=letters.slice(0,n+1).map(([letter])=>letter).join('')
  c.done=1
  return false
}
const morning=[
  ops=>{
    ops.game.held='chalk'
    ops.once('feet',[P('선생님, 발 냄새 나요.','Teacher, your feet smell.'),J('강을 건너면 다 그래.','Everybody’s do, after the river.'),
      ...taught(ops)?[A('‘발에서 냄새가 납니다.’','“There is an odour about your feet.”'),P('발에서 냄새가 납니다.','There is an odour about your feet.')]:[Q('저는 안 건넜는데 나요.','Mine do, and I never crossed it.')],
      J('소는 찾으셨어요, 어르신?','Did you find your cow, sir?'),V('소가 날 찾았지. 이름은 쓸 줄 알아야 또 안 잃어버린대서.','She found me. They say if I can write my name I won’t get lost again.')])
    return true
  },
  writing,
  ops=>{
    // A class that has been caught twice knows how to be quiet. That comes in useful.
    const {class:{caught}}=ops.facts
    ops.facts.tamed=caught>1
    return ops.tell('eyes',caught>1?[P('선생님 뒤통수에 눈 있어요?','Have you got eyes in the back of your head?'),J('동생이 있으면 생겨.','You grow them. When you’ve got a little sister.')]:
      [Q('여기서 제일 시끄러운 게 어른들이에요.','The noisiest ones in here are the grown-ups.'),J('…그러게.','…So they are.')])
  },
  lines('other',Q('그럼 분필 나머지 반은요?','So where’s the other half of the chalk?')),
  hush('other',2.4),
  lines('better',J('…나보다 잘 쓰는 사람한테.','…With somebody who writes better than me.')),
  hush('better',1),
  ops=>{
    const her=ops.who('buni')
    ops.once('small',[U('저는 제 이름도 몰라요. 쓰는 거요.','I don’t even know my name. How to write it, I mean.')])
    ops.aim(her,'Bun-i','Sit down by Bun-i and write it with her','')
    return ops.offer('sit',her,'Hold the slate for her',{reach:2.1,height:.6})
  },
  ops=>ops.write('분이',strokes.buni,'Write Bun-i’s name with her'),
  lines('flat',U('…이게 나예요?','…Is that me?'),J('그게 너야.','That’s you.'),U('납작하네.','I’m very flat.')),
  (ops,dt)=>{
    // Half of a half. He can keep what he has; nobody would say a word.
    const her=ops.who('buni')
    ops.aim(null,'','What will she write with?','')
    if(ops.offer('break',her,'Break the chalk again and give her half',{time:.9,reach:2.3,height:.6})){
      ops.game.deeds.add('chalkShared')
      ops.game.emit('chalk')
      ops.talk([U('이제 세 개네요.','That makes three, then.'),J('…그러네.','…So it does.')])
      ops.save()
      return true
    }
    return ops.elapsed('keep',dt)>11 || ops.elapsed('keep')>3 && !near(ops,her,3.4)
  },
  hush('chalk',.6),
  ops=>ops.tell('hungry',[B('밥 먹고 가요. 할머니가 끌고 오랬어요.','Come and eat. Granny said to drag you if I had to.')])
]
export const school={
  enter(ops){
    Object.assign(ops.facts,{snow:0,snowing:0,night:0,dawn:0})
    ops.cart=null
    ops.facts.cart=null
    if(teacher(ops) && ops.who('elder')) Object.assign(ops.who('elder'),{seed:52})
    // As many have come as there were notices to read.
    const seats=Object.fromEntries(desk.slice(0,Math.max(4,Math.min(5,2+(ops.facts.sheets??3)))).concat([desk[5]]).map(([x,d,key])=>[key,[x,d,north,{seated:true,face:'player'}]]))
    stage(ops,{...seats,lee:[-68.6,108.4,1.2,{seated:true,face:'player'}],namil:[-58.9,109.2,-1.4],granny:[-68.2,104.2,1.4],makmother:[-68,102,-.6],...taught(ops)?{elder:[-61.7,111.6,-2.2,{face:point(-64,107.5)}]}:{}},[chair.x,chair.d,.1,-.05])
  },
  resume(ops){ops.game.kind=''},
  update(ops,dt){
    ops.prop('board','board',board.x,board.d,{yaw:0})
    const over=steps(ops,'school',morning,dt)
    chalk(ops,(ops.facts.board??'').length,ops.holding==='letter'?ops.held/1.9:0)
    return over
  },
  leave(ops){ops.game.held=null}
}

// ---- Sixteen: somebody else's rice ---------------------------------------------------
const mat=point(-67.4,103.4),seat=point(-66.2,103.4)
// What is said over the table, and where Granny is looking while it is.
const over=[
  [[G('많이 먹어라. 난 벌써 먹었다.','Eat up. I’ve already eaten.'),'mat'],[J('…언제요?','…When?'),'mat'],[G('너 안 볼 때.','When you weren’t looking.'),'mat']],
  [[B('아저씨는 왜 손을 떨어요?','Why do your hands shake, mister?'),'lee'],[D('제 손이 아직 봄인 줄 모르나 봐요.','Nobody’s told them it’s spring.'),'lee'],[G('손은 놔두고 입을 움직여라.','Never mind your hands. Move your mouth.'),'mat']],
  [[W('강 건너온 아낙이 하나 있어요. 건너는 사람마다 붙잡고 물어봐요.','There’s a woman who came over the river. She stops everybody who crosses.'),'makmother'],
    [W('우리 태식이 못 봤냐고. 글씨 잘 쓰는 애라고.','“Have you seen my Tae-sik?” she says. “He has such nice handwriting.”'),'makmother']],
  [[D('아는 사람이야?','Somebody you know?'),'mat'],[J('…같은 반이었어.','…We were at school together.'),'mat'],
    [G('순사 모자 쓴 걸 봤다는 사람이 있는데, 그 말은 차마 못 해 줬다.','Somebody saw him in a policeman’s cap. I hadn’t the heart to tell her.'),'down']]
]
const gaze=ops=>{
  const {queue,lineTime}=ops.game,now=queue[0] && over.flat().find(([line])=>line===queue[0])
  // Even in the middle of a good story she looks round once.
  if(now) return now[1]==='makmother' && lineTime>1.5 && lineTime<2.3?'mat':now[1]
  return ops.elapsed('granny')%5.4>2.4?'down':'mat'
}
// He knows that trick of hers. It works both ways. One spoonful each time she
// looks away, and none on top of a full bowl.
function spoon(ops,dt){
  const {facts,game}=ops,gran=ops.who('granny'),at=gaze(ops)
  if(!queueTalks(ops)) ops.elapsed('granny',dt)
  if(gran.still) gran.still.face=at==='mat'?mat:at==='down'?point(-70,101.4):at
  if(at==='mat' && ops.clock>(ops.spoonAt??0)) ops.sly=false
  const full=facts.spoons>=3
  ops.aim(null,'',full?'Eat with Gap-su’s family':'Fill her bowl when she isn’t looking',full?'':(facts.spoons??0)+' of 3 spoonfuls')
  if(full || ops.sly || ops.clock<(ops.spoonAt??0) || !ops.offer('spoon',mat,'Slip her a spoonful',{reach:2.4,front:-1,height:.4,cost:-1})) return
  ops.spoonAt=ops.clock+.9
  if(at!=='mat'){
    facts.spoons=(facts.spoons??0)+1
    ops.sly=true
    game.emit('ceramic',mat)
    if(facts.spoons===1) ops.shoutAt=[B('할머니, 저…','Granny, he…'),D('갑수야, 저기 새 있다.','Gap-su, look, a bird.')]
  }else{
    facts.slaps=(facts.slaps??0)+1
    facts.spoons=Math.max(0,(facts.spoons??0)-1)
    game.emit('slap',mat)
    const scold=[G('어른 앞에서 장난치지 마라.','No tricks in front of your elders.'),G('손 치워라. 나 아직 눈 밝다.','Hands off. There’s nothing wrong with my eyes.'),G('…한 숟갈 더 먹어라. 벌이다.','…Have another spoonful. That’s your punishment.')][Math.min(2,facts.slaps-1)]
    if(game.queue.length) game.queue.splice(1,0,scold)
    else ops.talk([scold])
  }
}
const queueTalks=ops=>over.flat().some(([line])=>line===ops.game.queue[0])
const course=(id,i)=>ops=>ops.tell(id,over[i].map(([line])=>line))
const table=[
  ops=>{
    const boy=ops.who('makdong')
    if(ops.once('lead')) boy.still=null,ops.send(boy,[[-67.9,105.2]],2.6)
    ops.aim(seat,'Gap-su’s house','Eat with Gap-su’s family','')
    if(!boy.path && !boy.still) put(ops,'makdong',-67.9,104.6,{seated:true,face:mat})
    if(ops.offer('sit',seat,'Sit down',{reach:1.8,front:0,height:.5}) || near(ops,seat,.7)){
      ops.seat={...seat,eye:1,fixed:true,eyes:{...mat,y:.3}}
      return true
    }
    return false
  },
  ops=>{
    for(const [key,x,d] of [['lee',-66.4,104.7],['granny',-68.7,103],['makmother',-68,102]]) if(ops.who(key)){
      const a=ops.who(key)
      a.hidden=false
      if(distance(a,point(x,d))>3) ops.send(a,[[x,d]],2.4)
      put(ops,key,x,d,{seated:true,face:mat})
    }
    return true
  },
  course('plenty',0),
  ops=>(ops.facts.eating=1,true),
  course('hands',1),
  course('rumour',2),
  hush('pen',1.8),
  course('cap',3),
  ops=>{
    const line=ops.shoutAt
    ops.shoutAt=null
    return !line || (ops.once('bird',line),true)
  },
  (ops,dt)=>ops.facts.spoons>=3 || ops.elapsed('eating',dt)>13,
  ops=>{
    ops.facts.eating=0
    if(ops.facts.spoons>=3) ops.game.deeds.add('grannyAte')
    ops.aim(null,'','Eat with Gap-su’s family','')
    return ops.tell('bowl',ops.facts.spoons>=3?[G('…이게 언제 찼노.','…When did this fill up?'),D('버들골 쌀이 원래 그래요. 자랍니다.','That’s Willow Hollow rice, ma’am. It grows.')]:
      [W('어머니, 또 안 드셨어요?','Mother, you haven’t eaten again, have you?'),G('먹었다니까.','I told you, I did.')])
  }
]
export const dinner={
  resume(ops){
    ops.game.kind=''
    if((ops.facts.at?.dinner??0)>0) ops.seat={...seat,eye:1,fixed:true,eyes:{...mat,y:.3}}
  },
  update(ops,dt){
    ops.prop('mat','mat',mat.x,mat.d)
    ops.prop('table','table',mat.x,mat.d)
    for(let i=0;i<4;i++) ops.prop('dish'+i,i===3 && !(ops.facts.spoons>=1)?'bowl':'rice',mat.x-.22+.15*i,mat.d-.12+.24*(i%2),{y:.3})
    if(ops.facts.eating) spoon(ops,dt)
    return steps(ops,'dinner',table,dt) && ops.cut('That afternoon')
  },
  leave(ops){ops.seat=null}
}

// ---- Seventeen: a gate -----------------------------------------------------------------
const gate=point(-64,70),post=point(-64,71.1),hinge=point(-66.9,71)
// Bent under his end of it, with Dong-wook at the other.
const under={x:-66.1,d:71.75,eye:1.22,fixed:true,eyes:{x:-63.1,d:71.7,y:1.1}}
// Three knocks on the wood, and both of them lift on the third.
const beat=.72
function heave(ops,dt,input){
  const {facts,game}=ops,c=facts.heave??={t:-1.2,k:0,tries:0}
  const pressed=input?.interact && !ops.pressing
  ops.pressing=!!input?.interact
  ops.aim(null,'','Hang the village gate the way Father does','Dong-wook knocks three times. Lift on the third')
  if(game.queue.length) return false
  c.t+=dt
  if(c.k<3 && c.t>=beat*c.k){
    game.emit('wood',hinge)
    ops.notice(['One…','One, two…','Three!'][c.k++],.9)
  }
  const due=beat*2,room=({story:.95,resistance:.65,veteran:.5}[game.difficulty]??.65)+.12*c.tries
  if(pressed && c.t>0 && c.t<due-.15) c.early=1
  if(c.t>due-.15 && c.t<due+room && !c.early && ops.offer('heave',hinge,'Lift!',{reach:2.6,front:-1,cost:-2})){
    game.emit('slam',hinge)
    return true
  }
  if(c.t<due+room+.15) return false
  ops.fired=null
  ops.talk([c.early?[D('셋이라며!','You said on three!')]:[D('…셋 다음이었어?','…So it was after three?')],[D('발! 내 발!','Foot! That’s my foot!')],[J('셋에.','On three.'),D('나도 셋에 들었어. 네가 늦은 거야.','I did lift on three. You were late.')]][Math.min(2,c.tries)])
  Object.assign(c,{t:-1,k:0,early:0,tries:c.tries+1})
  return false
}
const hanging=[
  ops=>{
    ops.aim(hinge,'Gate','Hang the village gate the way Father does','')
    ops.once('sag',[D('이 대문은 밤마다 혼자 열린대. 귀신이 산대.','They say this gate opens by itself at night. They say it’s haunted.'),J('돌쩌귀가 빠졌어.','It’s off its hinge.'),D('귀신이 뺐겠지.','The ghost did that.')])
    return near(ops,hinge,2.4)
  },
  lines('heavy',D('하나, 둘… 셋에 드는 거야, 셋 다음에 드는 거야?','One, two… Do we lift on three, or after three?'),J('셋에.','On three.')),
  heave,
  (ops,dt)=>{
    ops.aim(null,'','Hang the village gate the way Father does','')
    if(ops.elapsed('hung',dt)>.7 && ops.once('short')) ops.game.emit('namilShort',point(-70,60))
    return ops.elapsed('hung')>2.7
  },
  lines('long',D('…긴 게 없네.','…Only two short. There’s no long one.'))
]
export const knot={
  enter(ops){
    stage(ops,{lee:[-63.1,71.7,south,{face:'player'}]},[-64.2,74,south,-.05])
    ops.set('willowGate','shut')
    ops.hitch({x:-64,d:119,yaw:0,load:'bundles'})
    for(const [key,x,d,yaw] of [['mansu',-65.4,121.6,.3],['deokjae',-62.4,121,-.3],['mentor',-66.4,115.6,south],['rifle1',-60.8,117.2,south]]){
      Object.assign(ops.who(key),{x,d,hidden:false})
      put(ops,key,x,d,{yaw})
    }
  },
  resume(ops){ops.game.kind=''},
  update(ops,dt,input){
    const now=ops.facts.at?.knot??0
    // Up it goes on the third knock, and he straightens with it.
    ops.game.field.things.get('willowGate').sags=now<3
    if(now>0 && now<4) (ops.seat??={...under}).eye=now<3?under.eye:1.55
    return steps(ops,'knot',hanging,dt,input)
  },
  leave(ops){
    ops.seat=null
    ops.game.field.things.get('willowGate').sags=false
  }
}

// ---- Eighteen: the register ------------------------------------------------------------------
const listed={bokrye:['キム・ポンニェ','Kim Bok-rye'],yun:['イ・スニム','Lee Sun-im'],mill:['チャン・ドシク','Jang Do-sik'],school:['夜学','The night school']}
// Where they gather at each door, and how they walk there.
const visit={gate:[-64,66.4,[]],bokrye:[-67.8,88.2,[[-64.4,80]]],yun:[-67.8,103.6,[[-66,96]]],mill:[-46.6,89.2,[[-60,96],[-41,96],[-41,90.6]]],school:[-47.6,105.4,[[-60,96],[-41,96],[-41,106]]]}
const ranks=[[0,0],[1.3,-.6],[-1.2,-.9],[.7,-1.9],[-1.6,-2.3],[2,-2.2]]
const unit=ops=>ops.standing('register')
const left=ops=>Object.keys(homes).filter(id=>ops.homes[id].at==='inside')
function go(ops,stop){
  const [x,d,via]=visit[stop],from=ops.who('reg0')??unit(ops)[0]
  const path=!from || Math.abs(from.d-d)+Math.abs(from.x-x)<16?[]:via
  for(const [i,a] of unit(ops).entries()) Object.assign(a,{leg:0,waitFrom:null,waypoint:null,pace:1.9,wary:false,
    round:[...path.map(([u,v])=>({x:u+ranks[i][0]*.7,d:v+ranks[i][1]*.7,wait:0})),{x:x+ranks[i][0],d:d+ranks[i][1],yaw:stop==='gate'?north:i%2?south:west,wait:99}]})
}
const there=(ops,stop)=>unit(ops).some(a=>distance(a,point(visit[stop][0],visit[stop][1]))<3.2)
const knocks={
  bokrye:[J('군인들이에요. 뒤로요. 지금요.','Soldiers. Out the back. Now.'),R('쌀독은? 두 섬 줬으면 됐지, 저것들한테까지?','What about my rice jar? I’ve given you two sacks already. Now that lot gets the rest?'),J('독은 못 뛰어요.','The jar can’t run.')],
  yun:[G('난 놔두고 가라. 벌써 살 만큼 살았다.','Leave me. I’ve already lived long enough.'),J('거짓말이 서투르시네요.','You’re a poor liar, ma’am.'),G('…이놈 봐라.','…Listen to him.')],
  mill:[Y('방아가 돌고 있는데.','The mill’s still turning.'),J('놔두세요. 사람 있는 줄 알게.','Leave it. They’ll think you’re in.'),Y('…머리 좋네.','…Clever.')],
  school:[Q('숙제 안 끝났는데요.','We haven’t finished our homework.'),J('오늘은 숙제 없어.','There’s no homework today.'),P('진짜요?!','Really?!'),J('쉿.','Shh.')],
  tamed:[Q('숙제 안 끝났는데요.','We haven’t finished our homework.'),J('오늘은 숙제 없어.','There’s no homework today.'),P('…진짜요?','…Really?'),J('그래. 그렇게 조용히.','Yes. Just as quiet as that.')]
}
// Men who have somewhere to be keep going there after they lose sight of him.
function onto(a,x,d){
  a.rally=point(x,d)
  if(a.mind) Object.assign(a.mind,{rally:a.rally,anchor:null})
}
function whistle(ops,dt){
  const {facts}=ops
  ops.breath=Math.max(0,(ops.breath??0)-dt)
  if(ops.breath || facts.notes>=3 || !unit(ops).some(a=>a.calm && distance(a,ops.p)<46)) return
  if(!ops.offer('call',ahead(ops),'Whistle one long note',{reach:3,front:-1,cost:9})) return
  ops.breath=8
  facts.notes=(facts.notes??0)+1
  ops.game.emit('namilCall',ops.p)
  for(const a of unit(ops)) if(a.calm && distance(a,ops.p)<46) look(ops,a,point(ops.p.x,ops.p.d),10),a.waitFrom=null
  if(facts.notes===1) ops.talk([C('…誰か口笛を吹いたぞ。','…Somebody whistled.')],true)
}
// He can spend the first few seconds on the rope, or on the houses. Father's
// knot costs a few and buys a good many more.
function tying(ops){
  const {facts,game,p}=ops,lee=ops.who('lee'),men=unit(ops)
  const free=facts.visit<0 && !facts.alarm && !men.some(a=>distance(a,gate)<5)
  if(!facts.off && (facts.tied || !free || distance(p,post)>7.5)){
    facts.off=1
    ops.send(lee,[[-68,80],[-68.2,99],[-67.6,112],[-67,116.4]],3.6)
  }
  if(facts.tied || !free || distance(p,post)>6) return
  ops.aim(post,'Gate','Tie the gate shut, or run and warn them',facts.looped?'Once toward you':'Twice around, then once toward you')
  ops.todo=null
  if(!facts.looped){
    if(!ops.offer('loop',post,'Wind the rope round, twice',{time:1.7,hands:'tie',until:.5,reach:2.2,front:.1,cost:-2})) return
    if(ops.spoiled && ops.once('three',[D('그거 세 번이야! 풀어!','That’s three times! Undo one!')])) return
    facts.looped=1
    game.emit('cloth',post)
  }else if(ops.offer('tie',post,'Pull it once toward you',{time:.6,hands:'tie',pull:true,reach:3.4,front:.1,cost:-2})){
    facts.tied=1
    game.emit('cloth',post)
    ops.talk([D('그건 무슨 매듭이야?','What sort of knot is that?'),J('우리 집 매듭.','My family’s.'),D('풀 땐 어떻게 풀어?','How do you undo it?'),J('…안 물어봤어.','…I never asked.')])
    ops.save()
  }
}
export const register={
  enter(ops){
    const {facts}=ops
    // The order they are written in. It is read out once, at the gate.
    const orders=[['mill','bokrye','school','yun'],['bokrye','school','yun','mill'],['yun','mill','bokrye','school']]
    Object.assign(facts,{alarm:0,order:orders[Math.floor(ops.clock)%3],visit:-1,notes:0})
    const spots=arrive(ops.game,ranks.map(([x,d])=>point(-64+x,30+d)),{min:32})
    for(const [i,spot] of spots.entries()) ops.cast('reg'+i,i?'enemy':'officer',spot.x,spot.d,{side:-1,unit:'register',calm:true,yaw:0,leg:0})
    go(ops,'gate')
  },
  resume(ops){
    ops.game.kind=''
    ops.stealth=true
  },
  alarm(ops){
    const {facts}=ops
    ops.talk([C('いたぞ！ 逃がすな！','There! Don’t let them get away!')],true)
    facts.seen=1
    for(const [i,a] of unit(ops).entries()) a.round=null,onto(a,-66+i*1.3,98+i%3)
    // The whole village hears that. Whoever can still get out does it now.
    for(const id of left(ops)){
      const {door}=ops.homes[id]
      if(unit(ops).some(a=>distance(a,door)<9)) ops.homes[id].set('gone'),facts.robbed=[...facts.robbed??[],id]
      else ops.homes[id].open(homes[id].route,'noise')
    }
  },
  update(ops,dt){
    const {facts,p}=ops,lee=ops.who('lee')
    if(facts.off && !lee.path && !lee.still) put(ops,'lee',-67,116.4,{yaw:south})
    ops.prop('cord','knot',post.x,gate.d+.16,{y:1.05,hidden:!facts.tied || facts.visit>=0})
    ops.once('whistled',[D('준서야, 총은 수레에 있어. 북쪽.','Jun-seo, the rifles are on the cart. North end.'),J('집집마다 알려야 돼.','Somebody has to warn every house.')])
    whistle(ops,dt)
    // --- The soldiers.
    const men=unit(ops),stop=facts.visit<0?'gate':facts.order[facts.visit]
    if(!facts.alarm && men.length && stop){
      if(there(ops,stop)){
        const at=ops.elapsed('at'+facts.visit,dt)
        if(facts.visit<0){
          if(at>1) ops.once('read',[Z('開けろ！ 名簿の順に回る。','Open up! We go in the order of the register.'),Z(facts.order.map(id=>listed[id][0]).join('、')+'。',facts.order.map(id=>listed[id][1]).join('. ')+'.')])
          if(facts.tied && at>9) ops.chat('undo',[C('軍曹、結び目が… 解けません。','Sergeant, the knot… It won’t come undone.'),Z('切れ。','Cut it.')])
          if(at>(facts.tied?15:4)*({story:1.4,resistance:1,veteran:.85}[ops.game.difficulty]??1)){
            facts.visit=0
            ops.set('willowGate','open',men[0])
            ops.game.emit('door',gate)
            go(ops,facts.order[0])
          }
        }else{
          const home=ops.homes[stop]
          if(at>1.2 && ops.once('call'+stop,[Z(listed[stop][0]+'！ 出て来い！',listed[stop][1]+'! Come out!')])) ops.game.emit('knock',home.door)
          if(home.at==='inside' && at>5){
            home.set('gone')
            facts.robbed=[...facts.robbed??[],stop]
            ops.game.emit('door',home.door)
            ops.game.emit('panic',home.door)
            ops.talk([Z('米だ。それと名前を書け。','Take the rice. And write the name down.')])
          }else if(home.at!=='inside' && at>4) ops.once('empty'+stop,[C('…誰もいません。','…There’s nobody here.')])
          if(at>(facts.robbed?.includes(stop)?17:10)){
            facts.visit++
            if(facts.order[facts.visit]) go(ops,facts.order[facts.visit])
          }
        }
      }
    }
    // --- The player.
    const waiting=left(ops)
    ops.todo=waiting.map(id=>doorstep(id))
    const next=facts.order.find(id=>waiting.includes(id))
    const at=next && doorstep(next)
    ops.aim(at??ops.cart,at?listed[next][1]:'Cart',at?'Get to the houses before the list does':facts.alarm?'Get to the cart. The rifles are on it':'Get back to the cart',
      waiting.length?waiting.length+(waiting.length>1?' houses':' house')+' still to warn'+(facts.notes<3?' · A whistle turns their heads':''):'')
    for(const id of waiting) if(ops.offer('door'+id,doorstep(id),'Knock and call softly',{time:.7,reach:2.2,front:.2})){
      ops.homes[id].open(homes[id].route,'player')
      ops.talk(knocks[id==='school' && facts.tamed?'tamed':id],true)
      // Bong-gu has never whispered in his life, unless somebody has taught him.
      if(id==='school' && !facts.tamed) for(const a of unit(ops)) if(a.calm && distance(a,p)<34) look(ops,a,point(p.x,p.d),7)
      facts.warned=[...facts.warned??[],id]
      ops.save()
    }
    tying(ops)
    // Three spoonfuls of rice would have been enough to walk on.
    const gran=ops.who('granny'),yun=ops.homes.yun.state
    if(yun.state==='leaving' && !facts.risen && !ops.game.deeds.has('grannyAte') && gran.d>107){
      Object.assign(yun,{held:true})
      gran.seated=true
      ops.once('legs',[G('다리가 말을 안 듣네.','My legs won’t do as they’re told.')])
      ops.aim(gran,'Old Mrs Yun','Help the old lady up','')
      if(ops.offer('arm',gran,'Take her arm',{time:1.3,reach:2.2,height:.6,cost:-1})){
        facts.risen=1
        yun.held=false
        gran.seated=false
        ops.talk([J('드셨다면서요.','You said you’d eaten.'),G('…거짓말이었다.','…I lied.')],true)
      }
    }else if(yun.state==='leaving' && ops.game.deeds.has('grannyAte') && gran.d>107) ops.chat('legs',[G('밥값은 해야지.','You fed me. The least I can do is walk.')])
    const cartside=distance(p,ops.cart)<6.5
    const out=Object.values(ops.homes).every(home=>home.settled)
    if(facts.alarm && cartside) return true
    return cartside && !waiting.length && out
  },
  leave(ops){
    const {facts,game}=ops
    ops.stealth=false
    ops.homes.yun.state.held=false
    if(ops.homes.yun.at!=='inside') ops.who('granny').seated=false
    for(const id of left(ops)) ops.homes[id].set('gone'),facts.robbed=[...facts.robbed??[],id]
    if((facts.warned?.length??0)===4) game.deeds.add('willowAll')
    if(facts.warned?.includes('yun')) game.deeds.add('yunsOut')
  }
}
const doorstep=id=>{
  const {x,d,yaw}=homes[id].door
  return point(x+.75*Math.sin(yaw),d+.75*Math.cos(yaw))
}
