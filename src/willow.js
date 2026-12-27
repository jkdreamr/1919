import {distance,point} from './field.js'
import {arrive} from './arrivals.js'
import {look} from './sentries.js'
import {S,D,J,N,M,K,ahead,hush,lines,names as strokes,near,put,says,stage,steps,west,east,north,south} from './companyLife.js'
import {teacher} from './whistle.js'

// Willow Hollow in spring. These are the people who gave the rice. He teaches
// a morning, eats what they say they don't want, mends a gate, and in the
// afternoon soldiers come with a list and read it out house by house.
const C=says('Soldier'),Z=says('Sergeant'),A=says('Schoolmaster')
const B=says('Mak-dong'),G=says('Old Mrs Yun'),Q=says('Geum-sun'),U=says('Bun-i'),P=says('Bong-gu'),R=says('Bok-rye'),W=says('Mak-dong’s mother'),Y=says('Miller'),V=says('Old farmer')
const board=point(-64,112.4),chair=point(-64,110.4)
const taught=ops=>ops.game.deeds.has('elderHome') && teacher(ops)

// ---- Who lives where. Each has a back way to the northern lane. -------------
export const homes={
  bokrye:{door:{x:-70,d:88,yaw:east},people:[['woman',{key:'bokrye',seed:88,speed:2.7}]],route:[[-68.3,90],[-68.2,99],[-68,110],[-65.6,117]]},
  yun:{door:{x:-70,d:103.9,yaw:east},people:[['woman',{key:'makmother',seed:140,speed:2.6}],['woman',{key:'granny',seed:219,speed:1.9,elder:true}],['child',{key:'makdong',seed:131,speed:3}]],
    route:[[-68.3,105],[-68,110],[-62.6,117.4]]},
  mill:{door:{x:-50.2,d:88.1,yaw:east},people:[['man',{key:'miller',seed:71,speed:2.1,elder:true}],['child',{key:'millgirl',seed:18,speed:2.8}]],
    route:[[-47.4,89.4],[-40.4,90],[-40.2,95.5],[-40.6,108.6],[-56,111],[-62,115.4]]},
  school:{door:{x:-50.2,d:103.9,yaw:east},people:[['child',{key:'geumsun',seed:89,speed:3}],['child',{key:'bonggu',seed:60,speed:2.9}],['child',{key:'buni',seed:32,speed:2.6}]],
    route:[[-48.2,105],[-48.5,109.6],[-58,111.4],[-64.6,115.6]]}
}
const people=ops=>['bokrye','makmother','granny','makdong','miller','millgirl','geumsun','bonggu','buni'].filter(key=>ops.who(key))
export function neighbours(ops){
  ops.cast('cow','man',-44.5,-62,{side:0,hidden:true,seed:23,elder:true,name:'Old farmer'})
  for(const [key,role,props] of Object.values(homes).flatMap(home=>home.people.map(([role,props])=>[props.key,role,props]))) ops.cast(key,role,-64,80,{side:0,hidden:true,watch:false,activity:'escape',...props})
}

// ---- Fifteen: half a stick of chalk --------------------------------------------
const desk=[[-65.9,107.5,'makdong'],[-64.9,107.9,'geumsun'],[-63.8,107.4,'buni'],[-62.8,107.8,'bonggu'],[-61.6,106.9,'millgirl'],[-66.7,106.2,'cow']]
const morning=[
  ops=>ops.tell('feet',[P('선생님, 발 냄새 나요.','Teacher, your feet smell.'),J('강을 건너면 다 그래.','Everybody’s do, after the river.'),
    ...taught(ops)?[A('‘발에서 냄새가 납니다.’','“There is an odour about your feet.”'),P('발에서 냄새가 납니다.','There is an odour about your feet.')]:[Q('저는 안 건넜는데 나요.','Mine do, and I never crossed it.')]]),
  ops=>ops.tell('cow',[J('소는 찾으셨어요, 어르신?','Did you find your cow, sir?'),V('소가 날 찾았지. 이름은 쓸 줄 알아야 또 안 잃어버린대서.','She found me. They say if I can write my name I won’t get lost again.')]),
  ops=>{
    ops.game.held='chalk'
    ops.aim(board,'Board','Teach the first lesson','')
    if(!ops.offer('letter',board,'Write ㄱ on the board',{time:.9,reach:2.6,height:1.1})) return false
    ops.facts.board='ㄱ'
    ops.game.emit('chalk')
    return true
  },
  ops=>ops.tell('sickle',[P('낫이다!','It’s a sickle!'),J('…맞아. 낫 놓고 기역 자.','…Yes. That’s how you remember it.'),Q('선생님. 분필이 왜 반밖에 없어요?','Teacher. Why have you only got half a chalk?')]),
  hush('half',1.4),
  lines('two',J('반으로 부러뜨리면 두 개니까.','Break it in half and you’ve got two.'),Q('그럼 나머지 하나는요?','Where’s the other one, then?')),
  hush('other',2.8),
  lines('better',J('…나보다 잘 쓰는 사람한테.','…With somebody who writes better than me.')),
  hush('better',1.6),
  ops=>{
    const her=ops.who('buni')
    ops.once('small',[U('저는 제 이름도 몰라요. 쓰는 거요.','I don’t know my name. Not how to write it.')])
    ops.aim(her,'Bun-i','Sit down by Bun-i and write it with her','')
    return ops.offer('sit',her,'Hold the slate for her',{reach:2.1,height:.6})
  },
  ops=>ops.write('분이',strokes.buni,'Write Bun-i’s name with her'),
  lines('flat',U('…이게 나예요?','…Is that me?'),J('그게 너야.','That’s you.'),U('납작하네.','I’m very flat.')),
  hush('flat',1.2),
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
  hush('chalk',1),
  ops=>ops.tell('hungry',[B('밥 먹고 가요. 할머니가 끌고 오랬어요.','Come and eat. Granny said to drag you if I had to.')])
]
export const school={
  enter(ops){
    Object.assign(ops.facts,{snow:0,snowing:0,night:0,dawn:0})
    ops.cart=null
    ops.facts.cart=null
    if(teacher(ops) && ops.who('elder')) Object.assign(ops.who('elder'),{seed:52})
    const seats=Object.fromEntries(desk.slice(0,Math.max(4,Math.min(5,2+(ops.facts.sheets??3)))).concat([desk[5]]).map(([x,d,key])=>[key,[x,d,north,{seated:true,face:'player'}]]))
    stage(ops,{...seats,lee:[-68.6,108.4,1.2,{seated:true}],namil:[-58.9,109.2,-1.4],granny:[-68.2,104.2,1.4],makmother:[-68,102,-.6],...taught(ops)?{elder:[-61.7,111.6,-2.2,{face:point(-64,107.5)}]}:{}},[chair.x,chair.d,south,-.12])
  },
  resume(ops){ops.game.kind=''},
  update(ops,dt){
    ops.prop('board','board',board.x,board.d,{yaw:0})
    ops.prop('on','slate',board.x,board.d-.06,{y:1.2,yaw:0,spec:{text:ops.facts.board??' '},hidden:true})
    return steps(ops,'school',morning,dt)
  },
  leave(ops){ops.game.held=null}
}

// ---- Sixteen: somebody else's rice ---------------------------------------------------
const mat=point(-67.4,103.4),seat=point(-66.2,103.4)
// She looks at the pot, then at the table. Between the two there is time.
const away=ops=>{
  const t=ops.elapsed('granny')%5.4
  return t>2.4
}
const table=[
  ops=>{
    const boy=ops.who('makdong')
    if(ops.once('lead')) boy.still=null,ops.send(boy,[[-67.9,105.2]],2.6)
    ops.aim(seat,'Mak-dong’s house','Eat with Mak-dong’s family','')
    if(!boy.path && !boy.still) put(ops,'makdong',-67.9,104.6,{seated:true,face:mat})
    if(ops.offer('sit',seat,'Sit down',{reach:1.8,front:0,height:.5}) || near(ops,seat,.7)){
      ops.seat={...seat,eye:1,fixed:true,eyes:{...mat,y:.3}}
      return true
    }
    return false
  },
  ops=>{
    if(ops.once('others')) for(const [key,x,d] of [['lee',-66.4,104.7],['granny',-68.7,103],['makmother',-68,102]]) if(ops.who(key)){
      const a=ops.who(key)
      a.hidden=false
      if(distance(a,point(x,d))>3) ops.send(a,[[x,d]],2.4)
      put(ops,key,x,d,{seated:true,face:mat})
    }
    return ops.tell('plenty',[G('많이 먹어라. 난 벌써 먹었다.','Eat up. I’ve already eaten.')])
  },
  hush('already',1.6),
  ops=>ops.tell('caught',[J('…언제요?','…When?'),G('너 안 볼 때.','When you weren’t looking.')]),
  (ops,dt)=>{
    // He knows that trick. It works both ways.
    const {facts}=ops
    ops.elapsed('granny',dt)
    const gran=ops.who('granny'),free=away(ops)
    if(gran.still) gran.still.face=free?point(-70,101.4):mat
    ops.aim(null,'','Fill her bowl when she isn’t looking',(facts.spoons??0)+' of 3 spoonfuls')
    if(ops.offer('spoon',mat,'Slip her a spoonful',{reach:2.4,front:-1,height:.4,cost:-1})){
      if(free){
        facts.spoons=(facts.spoons??0)+1
        ops.game.emit('ceramic',mat)
        if(facts.spoons===1) ops.chat('saw',[B('할머니, 저…','Granny, he…'),D('막동아, 저기 새 있다.','Mak-dong, look, a bird.')])
      }else{
        facts.slaps=(facts.slaps??0)+1
        facts.spoons=Math.max(0,(facts.spoons??0)-1)
        ops.talk([[G('어른 앞에서 장난치지 마라.','No tricks in front of your elders.')],[G('손 치워라. 나 아직 눈 밝다.','Hands off. There’s nothing wrong with my eyes.')],[G('…한 숟갈 더 먹어라. 벌이다.','…Have another spoonful. That’s your punishment.')]][Math.min(2,facts.slaps-1)],true)
      }
    }
    if(facts.spoons>=3) return true
    return ops.elapsed('eating',dt)>46
  },
  ops=>{
    if(ops.facts.spoons>=3) ops.once('full',[G('…이게 언제 찼노.','…When did this fill up?'),D('버들골 쌀이 원래 그래요. 자랍니다.','That’s Willow Hollow rice, ma’am. It grows.')]),ops.game.deeds.add('grannyAte')
    else ops.once('empty',[W('어머니, 또 안 드셨어요?','Mother, you haven’t eaten again, have you?'),G('먹었다니까.','I told you, I did.')])
    return !ops.game.queue.length
  },
  ops=>ops.tell('hands',[B('아저씨는 왜 손을 떨어요?','Why do your hands shake, mister?'),D('제 손이 아직 봄인 줄 모르나 봐요.','Nobody’s told them it’s spring.')]),
  hush('hands',1),
  ops=>ops.tell('rumour',[W('강 건너온 아낙이 하나 있어요. 건너는 사람마다 붙잡고 물어봐요.','There’s a woman come over the river. She stops everybody who crosses.'),W('우리 태식이 못 봤냐고. 글씨 잘 쓰는 애라고.','Have you seen my Tae-sik, she says. He has such nice handwriting.')]),
  hush('pen',2.8),
  ops=>ops.tell('cap',[D('아는 사람이야?','Somebody you know?'),J('…같은 반이었어.','…We were at school together.'),G('순사 모자 쓴 걸 봤다는 사람이 있는데, 그 말은 차마 못 해 줬다.','Somebody saw him in a policeman’s cap. I hadn’t the heart to tell her.')]),
  hush('cap',2.2)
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
    return steps(ops,'dinner',table,dt) && ops.cut('That afternoon')
  },
  leave(ops){ops.seat=null}
}

// ---- Seventeen: a gate -----------------------------------------------------------------
const gate=point(-64,70),post=point(-64,71.1)
const hanging=[
  ops=>ops.tell('sag',[D('이 대문은 밤마다 혼자 열린대. 귀신이 산대.','They say this gate opens by itself at night. They say it’s haunted.'),J('돌쩌귀가 빠졌어.','It’s off its hinge.'),D('귀신이 뺐겠지.','The ghost did that.')]),
  ops=>{
    const at=point(-66.9,71)
    ops.aim(at,'Gate','Hang the village gate the way Father does','')
    if(ops.offer('lift',at,'Lift the leaf onto its pin',{time:2.2,reach:2.2,front:.2})){
      ops.game.emit('wood',at)
      return true
    }
    if(ops.holding==='lift' && ops.held>1) ops.once('heavy',[D('하나, 둘… 셋에 드는 거야, 셋 다음에 드는 거야?','One, two… Do we lift on three, or after three?')])
    return false
  },
  ops=>{
    ops.aim(post,'Gate','Hang the village gate the way Father does','Twice round, then once toward you')
    if(!ops.offer('tie',post,'Tie it with Father’s knot',{time:1.6,reach:2.2,front:.2})) return false
    ops.facts.tied=1
    ops.game.emit('cloth')
    return true
  },
  lines('who',D('그건 무슨 매듭이야?','What sort of knot is that?'),J('우리 집 매듭.','Ours.'),D('풀 땐 어떻게 풀어?','How do you undo it?'),J('…안 물어봤어.','…I never asked.')),
  hush('knot',1),
  (ops,dt)=>{
    if(ops.once('short')) ops.game.emit('namilShort',point(-70,60))
    return ops.elapsed('short',dt)>2.4
  },
  lines('long',D('…긴 게 없네.','…There’s no long one.'))
]
export const knot={
  enter(ops){
    stage(ops,{lee:[-62.4,72.2,south,{face:gate}]},[-64.2,74,south,-.05])
    ops.set('willowGate','shut')
    ops.hitch({x:-64,d:119,yaw:0,load:'bundles'})
    for(const [key,x,d,yaw] of [['mansu',-65.4,121.6,.3],['deokjae',-62.4,121,-.3],['mentor',-66.4,115.6,south],['rifle1',-60.8,117.2,south]]){
      Object.assign(ops.who(key),{x,d,hidden:false})
      put(ops,key,x,d,{yaw})
    }
  },
  resume(ops){ops.game.kind=''},
  update(ops,dt){
    ops.prop('cord','knot',post.x,gate.d+.16,{y:1.05,hidden:!ops.facts.tied})
    return steps(ops,'knot',hanging,dt)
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
  bokrye:[J('군인들이에요. 뒤로요. 지금요.','Soldiers. Out the back. Now.'),R('쌀독은? 두 섬 줬으면 됐지, 저것들한테까지?','What about my rice jar? I gave you two sacks. They’re not having the third.'),J('독은 못 뛰어요.','The jar can’t run.')],
  yun:[G('난 놔두고 가라. 벌써 살 만큼 살았다.','Leave me. I’ve already lived long enough.'),J('거짓말이 서투르시네요.','You’re a poor liar, ma’am.'),G('…이놈 봐라.','…Listen to him.')],
  mill:[Y('방아가 돌고 있는데.','The mill’s still turning.'),J('놔두세요. 사람 있는 줄 알게.','Leave it. They’ll think you’re in.'),Y('…머리 좋네.','…That’s not stupid.')],
  school:[Q('숙제 안 끝났는데요.','We haven’t finished our homework.'),J('오늘은 숙제 없어.','There’s no homework today.'),P('진짜요?!','Really?!'),J('쉿.','Shh.')]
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
export const register={
  enter(ops){
    const {facts}=ops
    // The order they are written in. It is read out once, at the gate.
    const orders=[['mill','bokrye','school','yun'],['bokrye','school','yun','mill'],['yun','mill','bokrye','school']]
    Object.assign(facts,{alarm:0,order:orders[Math.floor(ops.clock)%3],visit:-1,notes:0})
    const spots=arrive(ops.game,ranks.map(([x,d])=>point(-64+x,46+d)),{min:18})
    for(const [i,spot] of spots.entries()) ops.cast('reg'+i,i?'enemy':'officer',spot.x,spot.d,{side:-1,unit:'register',calm:true,yaw:0,leg:0})
    go(ops,'gate')
    ops.send(ops.who('lee'),[[-68,80],[-68.2,99],[-67.6,112],[-67,116.4]],3.6)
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
    if(!lee.path && !lee.still) put(ops,'lee',-67,116.4,{yaw:south})
    ops.prop('cord','knot',post.x,gate.d+.16,{y:1.05,hidden:!facts.tied || facts.visit>=0})
    ops.once('whistled',[D('준서야, 총은 수레에 있어. 북쪽.','Jun-seo, the rifles are on the cart. North end.'),J('집집마다 알려야 돼.','Somebody has to tell the houses.')])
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
      ops.talk(knocks[id],true)
      // Bong-gu has never whispered in his life.
      if(id==='school') for(const a of unit(ops)) if(a.calm && distance(a,p)<34) look(ops,a,point(p.x,p.d),7)
      facts.warned=[...facts.warned??[],id]
      ops.save()
    }
    // Three spoonfuls of rice would have been enough to walk on.
    const gran=ops.who('granny'),yun=ops.homes.yun.state
    if(yun.state==='leaving' && !facts.risen && !ops.game.deeds.has('grannyAte') && gran.d>107){
      Object.assign(yun,{held:true})
      gran.seated=true
      ops.once('legs',[G('다리가 말을 안 듣네.','My legs have stopped listening.')])
      ops.aim(gran,'Old Mrs Yun','Help the old lady up','')
      if(ops.offer('arm',gran,'Take her arm',{time:1.3,reach:2.2,height:.6,cost:-1})){
        facts.risen=1
        yun.held=false
        gran.seated=false
        ops.talk([J('드셨다면서요.','You said you’d eaten.'),G('…거짓말이었다.','…I lied.')],true)
      }
    }else if(yun.state==='leaving' && ops.game.deeds.has('grannyAte') && gran.d>107) ops.chat('legs',[G('밥값은 해야지.','I had my rice. I can walk.')])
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

// ---- Nineteen: as far as the bend ----------------------------------------------------------------
// They have found the cart, or the marks it left.
function pursue(ops){
  const {facts}=ops
  facts.alarm=1
  ops.stealth=false
  for(const key of ['mentor','lee','rifle1']) Object.assign(ops.who(key),{side:1,path:null}),ops.stay(ops.who(key),ops.who(key).x,ops.who(key).d,south)
  for(const a of unit(ops)) Object.assign(a,{calm:false,round:null,path:null,aware:ops.clock,cooldown:1.5+.4*(a.seed%3)})
  const more=arrive(ops.game,[point(-84,109),point(-85,111),point(-83.6,112)],{min:16}).slice(0,{story:1,resistance:3,veteran:3}[ops.game.difficulty]??3)
  for(const [i,spot] of more.entries()) ops.cast('late'+i,'enemy',spot.x,spot.d,{side:-1,unit:'register',calm:false,yaw:east,path:[point(-74,110+i)],pace:3})
  ops.talk([Z('荷車だ！ 止めろ！','A cart! Stop it!'),S('수레가 고개를 넘을 때까지만. 한 발도 아껴 쓰게.','Only until the cart is over the rise. Make every round count.')],true)
}
// Nobody fires. A pine branch does it, if every mark is gone in time.
const marks=[point(-64.7,118.4),point(-63.3,123.6),point(-64.6,129.4)]
function softly(ops,dt){
  const {facts,cart,p}=ops,time=ops.elapsed('soft',dt)
  const dirty=[0,1,2].filter(i=>!(facts.swept&1<<i))
  for(const i of [0,1,2]) ops.prop('mark'+i,'boots',marks[i].x,marks[i].d,{hidden:!dirty.includes(i) || cart.d<marks[i].d+1.5})
  const next=dirty.map(i=>[i,marks[i]]).find(([,at])=>cart.d>at.d+1.5)
  ops.aim(next?.[1]??cart,next?'Wheel marks':'Cart',next?'Brush over the wheel marks before they come':'Walk with the cart','')
  if(next && ops.offer('brush'+next[0],next[1],'Brush them out with a pine branch',{time:1.2,reach:2.3,height:.3})){
    facts.swept|=1<<next[0]
    ops.game.emit('soil',next[1])
  }
  for(const home of Object.values(ops.homes)) if(home.at==='safe' && home.state.route.at(-1)[1]<140) home.set('leaving',{route:[[-65.5,126],[home.id.length%2?-60.4:-67.8,150]],leg:0,quietFor:3})
  if(ops.once('rear')) for(const [i,key] of ['mentor','lee','rifle1'].entries()) ops.send(ops.who(key),[[-62.4-i*1.4,134],[-62-i*1.6,147]],1.5)
  // The list goes on without them. When it is finished they look at the road.
  if(time>({story:62,resistance:44,veteran:34}[ops.game.difficulty]??44) && dirty.length && !facts.found){
    facts.found=1
    ops.talk([C('軍曹、車の跡です！ 新しい！','Sergeant, wheel marks! Fresh ones!')],true)
    facts.quiet=false
    pursue(ops)
  }
  if(!facts.quiet) return false
  if(!dirty.length && cart.d>marks[2].d+8) ops.chat('listen',[K('…안 따라와요.','…They aren’t following.'),D('쉿. 그 말 하면 따라와.','Shh. That’s how you make them.')])
  const over=!dirty.length && cart.d>bend[1]-9 && near(ops,cart,9)
  if(over && ops.once('clear')) ops.game.deeds.add('noShot'),ops.game.emit('namil',point(-70,170)),ops.talk([D('…긴 거다. 긴 거까지 불었어.','…There’s the long one. He whistled the long one.')])
  return over && ops.elapsed('clear',dt)>4 && ops.cut('Before light')
}

const bend=[-64,152]
export const lane={
  enter(ops){
    const {facts}=ops
    ops.set('willowGate','open')
    // Nobody has seen anything yet. It can stay that way.
    facts.quiet=!facts.alarm
    Object.assign(facts,{swept:0,routed:0,found:0,balk:0,press:0})
    for(const key of ['mentor','lee','rifle1']) Object.assign(ops.who(key),{side:facts.quiet?0:1,still:null,path:null,seated:false,holding:null,pose:null})
    const spots=[[-66.6,117.6],[-61.4,117.8],[-67.4,122.6]]
    for(const [i,key] of ['mentor','lee','rifle1'].entries()) ops.stay(ops.who(key),...spots[i],south)
    Object.assign(ops.who('mansu'),{beside:[-1.25,2.75],still:null})
    Object.assign(ops.who('deokjae'),{beside:[1.5,1.35],still:null})
    for(const home of Object.values(ops.homes)) if(home.at==='safe') for(const a of home.people) a.seated=false
    if(facts.quiet){
      for(const [i,key] of ['mentor','lee','rifle1'].entries()) ops.settle(ops.who(key),...spots[i],{yaw:south})
      ops.talk([M('누렁아, 오늘은 울지 마라.','Not a sound today, old girl.'),S('바큇자국을 쓸게. 저자들이 따라올 걸세.','Brush over the wheel marks. They’ll follow them.')],true)
    }else pursue(ops)
  },
  resume(ops){
    ops.stealth=!!ops.facts.quiet
    ops.cart.go([[-64,126],bend],ops.facts.quiet?1.5:.8)
  },
  alarm(ops){
    if(!ops.facts.quiet) return
    ops.facts.quiet=false
    pursue(ops)
  },
  update(ops,dt){
    const {facts,cart,p,game}=ops,men=unit(ops)
    if(facts.quiet) return softly(ops,dt)
    if(!game.kind){
      const at=cart.beside(1.1,-1.2)
      ops.aim(at,'Rifles','Take a rifle off the cart','')
      if(ops.offer('gun',at,'Take a rifle',{reach:2.6,front:.1})) game.kind='long',ops.save()
    }else ops.aim(cart.d<bend[1]-4?cart:point(...bend),'Cart',facts.balk?'Make them keep their heads down':'Stay between them and the cart',men.length?'The ox stops when somebody shoots at her':'')
    if(!facts.routed && (facts.press=(facts.press??0)-dt)<0){
      facts.press=3
      for(const [i,a] of men.entries()) onto(a,cart.x-6+i*2.4,Math.max(104,cart.d-15-i%3*4))
    }
    // She has a mind of her own about being shot at.
    const shot=men.some(a=>ops.clock-(a.shotAt??-9)<.25 && distance(a,cart)<52 && ops.field.visible(a,cart,1.5,1.4))
    if(shot && cart.d<bend[1]-9) facts.balk=2.2,ops.chat('ox',[M('누렁이가 섰다! 저놈들 좀 어떻게 해 봐!','She’s stopped! Do something about that lot!')])
    facts.balk=Math.max(0,(facts.balk??0)-dt)
    cart.state.pace=facts.balk?0:.8
    for(const home of Object.values(ops.homes)) if(home.at==='safe' && home.state.route.at(-1)[1]<140) home.set('leaving',{route:[[-65.5,126],[home.id.length%2?-60.4:-67.8,150]],leg:0,quietFor:3})
    if(!facts.routed && (men.length<=(facts.robbed?.length?3:2) || cart.d>bend[1]-8)){
      facts.routed=1
      ops.breakOff('register',point(-64,58))
      ops.talk([S('물러간다. 쫓지 말게. 수레로.','They’re pulling back. Don’t follow. To the cart.')],true)
    }
    if(facts.routed && ops.once('follow')) for(const [i,key] of ['mentor','lee','rifle1'].entries()) ops.release(ops.who(key)),ops.send(ops.who(key),[[-64+i,140]],3.6)
    const over=facts.routed && near(ops,cart,9) && cart.d>bend[1]-9 && !men.some(a=>near(ops,a,30))
    return over && ops.cut('Before light')
  },
  leave(ops){ops.game.kind=''}
}
