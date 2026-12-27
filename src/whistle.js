import {bearing,distance,point} from './field.js'
import {arrive} from './arrivals.js'
import {look} from './sentries.js'
import {S,D,J,N,ahead,face,hush,lines,near,put,saved,says,stage,steps,south} from './companyLife.js'

// Nam-il is overdue. He is found by his footprints and by a whistle with a
// piece missing. The old man who hid him has to be got away from four
// soldiers, and then everybody has to sit very still over a bowl of porridge.
// Nobody has to be shot in any of it. Anybody can be, by a careless player.
const C=says('Soldier'),G=says('Sergeant')
const teacher=ops=>ops.game.deeds.has('teacherFreed')
// The owner of the house at the end of the lane. The schoolmaster, if his cell
// was opened. Otherwise a neighbour who lives there now and hears nothing.
const elder=(ops,scholar,farmer)=>teacher(ops)?says('Schoolmaster')(...scholar):says('Old man')(...farmer)

const rock=point(-47.3,-48),lee=point(-48.6,-51.2)
export const yard={gate:point(-86.5,-28.3),fire:point(-86.6,-18.4),mat:point(-88.9,-21.6),straw:point(-89.7,-16),step:point(-90.4,-23)}
const walls=[['dyke0',-57.5,-39.2,5,.55],['dyke1',-59.6,-24.8,.55,4.6],['dyke2',-71.5,-40,4.6,.55],['dyke3',-74.6,-26.4,.55,4.2]]
export function layFarm(ops){
  for(const [id,x,d,w,l] of walls) ops.put(id,'wall',x,d,{w,l,h:1.05})
  const wall=(id,x,d,w,l)=>ops.put(id,'wall',x,d,{w,l,h:1.95,look:'yard',vaultable:false})
  // He sweeps it every morning, snow or no snow.
  ops.field.sweep(-87.1,-21.4,7.2,13)
  wall('farmS1',-89.4,-28.3,3,.3)
  wall('farmS2',-84.1,-28.3,2,.3)
  wall('farmE',-83.2,-21.4,.3,13.6)
  wall('farmN',-88.2,-14.6,5.8,.3)
  wall('farmW1',-91,-26.6,.3,3.4)
  wall('farmW2',-91,-15.8,.3,2.4)
  ops.put('farmGate','gate',-86.5,-28.3,{w:2.8,l:.16,look:'double',state:'open',hp:20})
}

// ---- Five: tracks ----------------------------------------------------------
const prints=[[-15.5,-13.8,-20,-20.6],[-20,-20.6,-26.6,-28.6],[-26.6,-28.6,-33,-36.8]]
function trail(ops){
  for(const [i,[x,d,u,v]] of prints.entries()) for(const k of [.25,.75]){
    const yaw=bearing(point(x,d),point(u,v)),px=x+(u-x)*k,pd=d+(v-d)*k
    ops.prop('run'+i+k,'runner',px,pd,{yaw})
    if(i>1 || i===1 && k>.5) ops.prop('boot'+i+k,'boots',px+1.3*Math.cos(yaw),pd-1.3*Math.sin(yaw),{yaw})
  }
  ops.prop('fell','fall',-33.6,-37.8,{yaw:.4})
  for(const [i,[x,d]] of [[-36.6,-41],[-40.6,-45.2],[-44.4,-50.4]].entries()) ops.prop('hop'+i,'hobble',x,d,{yaw:-2.35+.1*i})
  for(const [i,[x,d]] of [[-38,-37.2],[-44,-36],[-51,-35]].entries()) ops.prop('after'+i,'boots',x,d,{yaw:-1.45})
}
const party=ops=>{
  // Rifles stay down and heads stay low until somebody opens fire.
  for(const key of ['mentor','lee']) Object.assign(ops.who(key),{side:1,still:null,path:null,holding:null,pose:null})
  ops.stealth=true
}
const find=[
  ops=>{
    const at=point(-20.6,-21.4)
    ops.aim(at,'Footprints','Find out why Nam-il hasn’t whistled','')
    return ops.offer('one',at,'Look at the prints',{reach:3,front:.2,height:.4})
  },
  lines('one',S('뭐가 보이나?','What do you see?'),J('한 사람이요. 앞꿈치가 깊어요. 뛰었습니다.','One man. Deep at the toes. He was running.'),
    D('저 형이? 밥 먹으래도 안 뛰는데.','Nam-il? He doesn’t run for dinner.')),
  ops=>{
    const at=point(-27.4,-29.4)
    ops.aim(at,'More prints','Find out what he was running from','')
    return ops.offer('two',at,'Look at the prints',{reach:3,front:.2,height:.4})
  },
  lines('two',J('못 박은 신발이 따라왔어요. 넷.','Boots with nails in the soles came after him. Four men.'),D('우리 중에 못 박은 신발 신는 부자 있어?','Is anybody in our company rich enough for boots like that?'),S('없네.','Nobody.')),
  ops=>{
    const at=point(-33.6,-37.8)
    ops.aim(at,'Trampled snow','Find out what he was running from','')
    return ops.offer('three',at,'Look at the snow',{reach:3,front:.2,height:.4})
  },
  lines('three',J('여기서 넘어졌어요. 그 뒤로는 한쪽 발만 찍혔고.','He fell here. After this there’s only one foot.')),
  saved,
  (ops,dt)=>{
    // No marker. He can be heard, and the drag of one foot shows the way.
    const t=ops.elapsed('listen',dt)
    if(Math.floor(t/6.5)!==ops.beatCount){
      ops.beatCount=Math.floor(t/6.5)
      ops.game.emit('namilShort',lee)
      const side=Math.sin(bearing(ops.p,lee)-ops.p.yaw),front=Math.cos(bearing(ops.p,lee)-ops.p.yaw)
      ops.notice('Two short whistles · '+(front>.8?'ahead':side<0?'to the left':'to the right'),2.4)
    }
    if(t>2.6) ops.chat('missing',[D('둘… 긴 게 없는데?','Two short… Where’s the long one?'),S('쉿.','Shh.')])
    ops.aim(t>34?lee:null,'Whistle','Follow the whistle','He whistles every few seconds')
    return near(ops,'namil',3.4) && ops.field.visible(ops.p,ops.who('namil'),1.2,.7)
  },
  lines('found',N('두 번만 불면 오지 말라는 거잖아!','Two short and no long means stay away!'),D('그걸 언제 말했는데!','When did you ever tell us that?'),N('지금!','Now!')),
  ops=>{
    ops.aim(ops.who('namil'),'Nam-il','See what is wrong with his foot','')
    return ops.offer('ankle',ops.who('namil'),'Look at his ankle',{time:.9,reach:2.3,height:.6})
  },
  lines('ankle',J('발목은요.','Your ankle.'),N('안 아파. 금만 갔어.','It doesn’t hurt. It’s only cracked.')),
  ops=>ops.tell('elder',[N('나보다 저 너머 봐라. 넷이 노인 하나를 붙들고 있어. 날 숨겨 준 양반이야.','Never mind me. Look over there. Four of them have got the old man who hid me.'),
    ...teacher(ops)?[N('옥에서 나온 선생이라던데. 말끝마다 고쳐 줘.','A schoolmaster, out of some prison. Corrects every word you say.'),J('…서 선생님.','…Mr Seo. My schoolmaster.')]:[]]),
]
export const tracks={
  enter(ops){
    Object.assign(ops.facts,{snow:1,snowing:.15,night:0})
    for(const key of ['mansu','deokjae']) if(ops.who(key)){
      Object.assign(ops.who(key),{leaving:true,still:null})
      ops.send(ops.who(key),[[-4,-2],[3,14],[6,24]],2.2)
    }
    const n=ops.who('namil')
    Object.assign(n,{x:lee.x,d:lee.d,yaw:.4,hidden:false,wound:1})
    put(ops,'namil',lee.x,lee.d,{seated:true,yaw:.4})
    hunters(ops)
  },
  resume:party,
  update(ops,dt,input){
    trail(ops)
    gather(ops)
    return steps(ops,'tracks',find,dt,input)
  }
}

// ---- Six: one long note -------------------------------------------------------
const stood=point(-66.4,-33)
const posts={snow0:[-68.1,-34.1,.9,{fixed:true}],snow1:[-64.7,-32.5,-1.7],
  snow2:[-60.2,-30.4,1.5,{round:[{x:-60.2,d:-30.4,yaw:1.57,wait:3.4},{x:-60,d:-36,yaw:2.4,wait:3}]}],
  snow3:[-71.4,-29.2,-.8,{round:[{x:-71.4,d:-29.2,yaw:-.8,wait:4},{x:-71.6,d:-35.6,yaw:-2.4,wait:3}]}]}
// They push the old man along in front of them, from somewhere he can't see.
function hunters(ops){
  const file=Object.entries(posts),from=arrive(ops.game,[stood,...file.map(([,[x,d]])=>point(x,d))],{min:30})
  if(!ops.who('elder')) ops.cast('elder','man',from[0].x,from[0].d,{side:0,hidden:false,seed:teacher(ops)?31:44,yaw:from[0].yaw,name:teacher(ops)?'Schoolmaster':'Old man'})
  ops.who('elder').afraid=true
  for(const [i,[key,[,,yaw,more]]] of file.entries()) if(!ops.who(key)){
    const {x,d}=from[i+1]
    ops.cast(key,'enemy',x,d,{side:-1,unit:'snow',calm:true,yaw,leg:0,pace:1.2,...more})
  }
}
function gather(ops){
  const him=ops.who('elder')
  if(!him || ops.facts.stood) return
  const men=Object.entries(posts).map(([key,post])=>[ops.who(key),post]).filter(([a])=>a?.hp && a.calm)
  if(ops.facts.alarm){
    for(const [a] of men) a.staged=false
    ops.facts.stood=1
    return
  }
  if(!him.path && !him.still){
    if(distance(him,stood)<1) put(ops,'elder',him.x,him.d,{yaw:1.4})
    else ops.send(him,[[stood.x,stood.d]],2)
  }
  for(const [a,[x,d,yaw]] of men){
    if(distance(a,{x,d})<1) Object.assign(a,{staged:false,path:null,yaw:a.staged?yaw:a.yaw})
    else if(!a.curious && !a.path && (a.staged || a.staged===undefined)){
      a.staged=true
      ops.send(a,[[x,d]],2)
    }
  }
  if(him.still && men.every(([a])=>!a.staged)) ops.facts.stood=1
}
const asking=(ops)=>teacher(ops)?[C('この足跡は誰だ！','Whose tracks are these!'),says('Schoolmaster')('「誰だ」ではなく「どなたですか」。三年で習うことだ。','Not “whose”. “May I ask whose.” You learn that in third year.'),
  C('何だと。','What did you say?')]:[C('この足跡は誰だ！','Whose tracks are these!'),says('Old man')('소금? 소금 없어.','Salt? I haven’t any salt.'),C('足跡だ！ 足！','Tracks! Feet!'),says('Old man')('글쎄, 없다니까.','I told you, we’re out.')]
const held=ops=>ops.standing('snow')
const whistle=(ops,dt)=>{
  // Everybody looks where a whistle comes from. The trick is not to be there.
  ops.breath=Math.max(0,(ops.breath??0)-dt)
  if(!held(ops).some(a=>a.calm) || ops.breath) return
  if(!ops.offer('call',ahead(ops),'Whistle one long note',{reach:3,front:-1,cost:6})) return
  ops.breath=7
  ops.game.emit('namilCall',ops.p)
  for(const a of held(ops)) if(a.calm && distance(a,ops.p)<46){
    look(ops,a,point(ops.p.x+(a.seed%3-1),ops.p.d+(a.seed%2?.8:-.8)),a.fixed?9:13)
    a.waitFrom=null
  }
  ops.facts.called=(ops.facts.called??0)+1
  if(ops.facts.called===1) ops.talk([C('…口笛？ 見て来い。','…A whistle? Go and look.')],true)
  else if(ops.facts.called===3) ops.talk([C('また鳥か。','That bird again?')],true)
}
const fetch=[
  ops=>{
    ops.once('split',[S('동욱이. 업게.','Dong-wook. On your back.'),N('업히느니 여기 눕는다.','I’d sooner lie down here than be carried.'),D('그럼 누울 데까지만 업혀.','Then I’ll only carry you to somewhere you can lie down.'),
      N('야, 글 쓰는 놈. 저것들은 길게 한 번 불면 다 그쪽을 봐. 불고, 거기 있지 마.','You, the one who can write. One long note, and they’ll all look that way. Blow it. Then don’t be there.')])
    for(const [key,path,pace] of [['lee',[[-52,-55.5],[-64,-60],[-80,-54],[-86.4,-38],[-86.5,-29],[-87.6,-24]],1.75],['namil',[[-51,-54.6],[-63,-59.2],[-79,-53.4],[-86,-37],[-86.2,-28],[-88.2,-17.6]],1.75]]){
      Object.assign(ops.who(key),{side:0,still:null,seated:false})
      ops.send(ops.who(key),path,pace)
    }
    ops.save()
    return true
  },
  (ops,dt)=>{
    const {facts,p}=ops,him=ops.who('elder'),men=held(ops)
    if(near(ops,him,24)) ops.chat('asking',asking(ops))
    whistle(ops,dt)
    const time=ops.elapsed('held',dt)
    const follows=ops.file.includes(him)
    if(!follows){
      ops.aim(him,him.name,'Get the old man away from the soldiers',facts.alarm?'They know somebody is here':'Stay low · Whistle, then go round the other side')
      // The one who stands over him only turns his head. The rest go and look.
      if(ops.offer('sleeve',him,'Take his sleeve',{time:.7,reach:1.9})){
        Object.assign(him,{still:null,afraid:false,speed:2.7})
        ops.join('elder')
        ops.talk([J('이쪽으로요. 낮게.','This way. Keep low.')],true)
        ops.save()
      }
      if(time>175 && !facts.led && men.length>1){
        facts.led=1
        ops.talk([C('もういい。連れて行け。','That’s enough. Bring him along.')],true)
        put(ops,'elder',-34,-32,{})
        for(const [i,a] of men.entries()) Object.assign(a,{fixed:false,round:[{x:-35+i,d:-31-i%2*2,wait:30}],leg:0,pace:1.25})
        him.pace=1.2
      }
      if(facts.led && him.x>-37 && !men.some(a=>near(ops,a,24))){
        Object.assign(him,{hidden:true,still:null})
        for(const a of men) Object.assign(a,{fled:true,hidden:true,side:0,post:true})
        facts.taken=1
        ops.talk([S('…하나가 모자라네. 가세. 여기 서 있으면 다 모자라져.','…We’re one short. Come. If we stand here, we’ll all be missing.')])
        return true
      }
    }else{
      ops.aim(yard.gate,'His gate','Bring him home before they miss him',facts.alarm?'Lose them among the walls':'Keep a wall between you and them')
      if(!facts.missed2 && men.some(a=>a.calm && !a.curious && distance(a,him)>5) && ops.elapsed('gone',dt)>5){
        facts.missed2=1
        ops.talk([C('…爺さんがいないぞ！','…The old man’s gone!')])
        for(const a of men) if(a.calm) Object.assign(a,{wary:true,fixed:false},look(ops,a,point(him.x+(a.seed%5-2)*2,him.d+(a.seed%3-1)*3),8)??{})
      }
    }
    if(men.length<=1 && facts.alarm && !facts.ran && men.length){
      facts.ran=1
      ops.breakOff('snow',point(-30,-31))
    }
    const clear=!men.some(a=>distance(a,p)<(facts.alarm?26:13))
    if(!follows && !men.length) him.afraid=false
    if(follows && distance(p,yard.gate)<3.4 && clear){
      ops.leave('elder')
      return true
    }
    // With nobody left to hold him he only needs telling.
    return false
  }
]
export const lure={
  resume(ops){
    party(ops)
    ops.beatCount=null
  },
  alarm(ops){
    const {facts}=ops,him=ops.who('elder')
    facts.shots=1
    ops.stealth=false
    ops.talk([C('敵だ！ 撃て！','Enemy! Fire!')],true)
    // The one who stands over him uses the butt first. He carries that mark.
    if(!ops.file.includes(him) && ops.who('snow0').hp && distance(him,ops.who('snow0'))<4){
      facts.struck=1
      Object.assign(him,{wound:1,afraid:true})
      ops.game.emit('hurt',him)
    }
  },
  update(ops,dt,input){
    ops.stealth=!ops.facts.alarm
    trail(ops)
    gather(ops)
    return steps(ops,'lure',fetch,dt,input)
  },
  leave(ops){
    if(!ops.facts.taken) ops.game.deeds.add('elderHome')
    ops.stealth=false
  }
}

// ---- Seven: three bowls -----------------------------------------------------------
const clean=(ops,id)=>!!ops.facts.clean?.[id]
const mess=['step','path','rifles','shoe','straw']
const sweep={step:point(-87.6,-24.4),path:point(-86.4,-20.6)}
const rifles=point(-90.6,-18)
const seat=point(-88.2,-22.4)
const shoe=point(-90.3,-23.4)
function scenery(ops){
  const {facts}=ops,bowls=facts.bowls??5
  ops.prop('mat','mat',yard.mat.x,yard.mat.d)
  ops.prop('table','table',yard.mat.x,yard.mat.d,{yaw:0})
  for(let i=0;i<5;i++) ops.prop('bowl'+i,'rice',yard.mat.x-.24+.24*(i%3),yard.mat.d-.13+.26*(i>2),{y:.3,hidden:i>=bowls})
  for(const id of ['step','path']) ops.prop(id,'boots',sweep[id].x,sweep[id].d,{yaw:.2,hidden:clean(ops,id) || facts.beat==='tracks'})
  ops.prop('rifles','rifles',rifles.x,rifles.d,{hidden:clean(ops,'rifles') || !facts.stacked})
  ops.prop('shoe','shoe',shoe.x,shoe.d,{hidden:clean(ops,'shoe') || !facts.stacked})
  ops.prop('straw','heap',yard.straw.x,yard.straw.d,{})
  ops.prop('over','heap',yard.straw.x-.5,yard.straw.d+.5,{yaw:1.3,hidden:!clean(ops,'straw')})
}
const tidy=(ops,id)=>{
  (ops.facts.clean??={})[id]=1
  ops.game.emit('soil',ops.p)
  ops.save()
}
const time=ops=>({story:115,resistance:82,veteran:62})[ops.game.difficulty]??82
// Three will be sitting there when they come in: him, Dong-wook and Jun-seo.
const sitters=ops=>ops.facts.taken?2:3
const come=ops=>ops.standing('search')
function searchers(ops){
  const spots=arrive(ops.game,[point(-58,-31),point(-57,-32.5),point(-56,-30.5),point(-54.6,-32),point(-53.6,-30.6)],{min:24})
  for(const [i,spot] of spots.entries()) ops.cast('search'+i,i?'enemy':'officer',spot.x,spot.d,{side:-1,unit:'search',calm:true,staged:true,yaw:bearing(spot,yard.gate)})
  for(const [i,[x,d]] of [[-86.6,-29.6],[-85.6,-30.4],[-87.6,-30.6],[-86,-31.6],[-87.2,-32]].entries()) ops.send(ops.who('search'+i),[[-72,-31+i%2],[x,d]],1.9)
}
const go=(ops,i,path)=>{const a=ops.who('search'+i); if(a?.hp) ops.send(a,path,1.5)}
const stands=(ops,i)=>!ops.who('search'+i)?.path?.length
const doubt=(ops,n=1)=>{ops.facts.doubt=(ops.facts.doubt??0)+n}
const answer=(ops,ja,ko,en)=>ops.facts.taken?D(ko,en):teacher(ops)?says('Schoolmaster')(ja,en):says('Old man')(ko,en)

const inspection=[
  ops=>{
    if(ops.once('open')){
      ops.set('farmGate','open',ops.who('search0'))
      ops.game.emit('door',yard.gate)
      go(ops,0,[[-86.6,-27.4],[-87.3,-23.2]])
      go(ops,1,[[-85.9,-27.4],[-85.3,-24.6]])
      go(ops,2,[[-87,-27.4],[-86.8,-25.4],[-89.9,-20],[-89.2,-17.9]])
      go(ops,3,[[-86.2,-27.2],[-84.7,-18.6]])
    }
    return stands(ops,0)
  },
  ops=>ops.tell('many',[G('この家は何人だ。','How many live in this house?'),answer(ops,'三人です。'.replace('三',sitters(ops)===2?'二':'三'),sitters(ops)===2?'둘이요, 둘.':'셋이오, 셋.',sitters(ops)===2?'Two.':'Three.')]),
  ops=>{
    const {facts}=ops,n=facts.bowls??5,want=sitters(ops)
    if(n>want){
      doubt(ops)
      ops.talk([G('椀が'+['','一','二','三','四','五'][n]+'つあるな。','I count '+['','one','two','three','four','five'][n]+' bowls.'),D('제가 좀 많이 먹어요.','I’m a big eater.')])
    }else if(n<want) ops.talk([G('それで椀が'+['','一','二'][n||1]+'つか。','And '+(n===1?'one bowl':'two bowls')+'?'),D('돌려 가며 먹어요. 식구끼리.','We take turns with them. We’re family.')])
    else ops.talk([G('…ふん。数は合う。','…Hm. The number’s right.')])
    return true
  },
  hush('counted',.5),
  ops=>!ops.facts.shots || ops.tell('shots',[G('銃声がした。聞いたな。','There was shooting. You heard it.'),
    ...ops.facts.taken?[D('저희 집 문이 원래 그래요.','Our door always sounds like that, sir.')]:teacher(ops)?[says('Schoolmaster')('雪で竹が折れたのでしょう。','Bamboo, I expect. It snaps under snow.'),C('この辺に竹はありません。','There’s no bamboo round here, Sergeant.')]:
      [says('Old man')('뭐?','What?'),G('銃声だ！','Shooting!'),says('Old man')('아, 들어오게. 들어왔구먼.','Ah, come in. You’re in.')],
    ...ops.facts.struck?[G('頭はどうした。','What happened to your head?'),D('얼음에요. 문 앞이 얼었어요.','The ice, sir. By the gate.')]:[]]),
  ops=>{
    const left=['step','path'].filter(id=>!clean(ops,id)).length
    if(!left) return true
    doubt(ops,left===2?1:.5)
    ops.talk([C('軍曹、足跡がたくさんあります。','Sergeant. There are a lot of footprints here.'),D('제가 왔다 갔다 했어요. 여러 번.','That was me. Back and forth. Many times.')])
    return true
  },
  ops=>{
    if(clean(ops,'shoe')) return true
    doubt(ops)
    ops.talk([G('片方だけの靴か。誰のだ。','One shoe. Whose is it?'),D('제 거요. 발이 하나라서. 아니, 둘이요.','Mine. I’ve only got the one foot. No. Two.')])
    return true
  },
  hush('shoe',.4),
  ops=>{
    if(clean(ops,'rifles')) return true
    ops.talk([C('銃だ！ 銃があるぞ！','Rifles! There are rifles here!')],true)
    ops.facts.caught=1
    return true
  },
  (ops,dt)=>ops.facts.caught || (go(ops,0,[[-88.1,-23]]),true),
  ops=>ops.tell('name',[G('お前。名は。','You. What’s your name?')]),
  // His name is on their list. The answer is to have none.
  hush('name',2.6),
  ops=>ops.tell('slow',[D('제 처남이에요. 좀 모자라요.','He’s my wife’s brother. Bit slow.'),G('…こいつ、口もきけんのか。','…Can’t he even speak?')]),
  ops=>{
    if(ops.once('spill')) ops.game.emit('ceramic',yard.mat),ops.facts.spilt=1
    return true
  },
  hush('spill',2.2),
  ops=>{
    // He goes over to the straw with his bayonet.
    if(ops.once('straw')) go(ops,2,[[-89.1,-17]])
    if(!stands(ops,2)) return false
    if(!clean(ops,'straw')){
      ops.talk([C('ここに一人いるぞ！','There’s a man in here!')],true)
      ops.facts.caught=1
    }
    return true
  },
  ops=>ops.facts.caught || ops.tell('sneeze',[C('…今、何か動いたか。','…Did something just move?')]),
  (ops,dt)=>{
    if(ops.facts.caught) return true
    ops.aim(null,'','Do something. Not much.','')
    if(ops.elapsed('hold',dt)<4 && !ops.offer('cough',ahead(ops),'Cough',{reach:3,front:-1})) return false
    ops.game.emit('breath')
    if(ops.elapsed('hold')<4) ops.talk([J('콜록. 콜록콜록.','Cough. Cough, cough.'),D('에취!','Achoo!'),G('病人だらけだ。うつるぞ。離れろ。','They’re all sick. You’ll catch it. Come away.')])
    else ops.talk([D('에취! …감기예요. 온 식구가.','Achoo! …It’s a cold. The whole family’s got it.'),G('…離れろ。うつるぞ。','…Come away. You’ll catch it.')])
    return true
  },
  hush('verdict',.6)
]
const hideout=[
  (ops,dt)=>{
    const {facts}=ops
    facts.bowls??=5
    ops.once('soon',[...facts.taken?[S('저 집은 비었네. 주인이 못 왔으니.','His house is empty. He isn’t coming back to it.')]:
      [elder(ops,['죽이 끓고 있소. 탔겠지만.','There’s porridge on. Burnt by now, I expect.'],['죽 올려놨는데. 탔겠네.','I left porridge on. It’ll be burnt.'])],
      S('저들이 발자국을 따라올 걸세. 여기 우리가 없었던 걸로 하세.','They’ll follow the tracks here. Let’s make it look as if we never came.')])
    const at=ops.elapsed('tidy',dt),left=time(ops)-at
    // Whoever sits down first is ready for them.
    if(facts.sat && left>28) facts.time['hide:tidy']=time(ops)-28
    if(at>5) ops.chat('bowls',[facts.taken?D('두 사람 앉아 있는데 사발이 다섯이면 이상하잖아.','Two people at a table with five bowls. That looks odd, doesn’t it?'):
      elder(ops,['셋이 먹는 상에 사발이 다섯이오. 산수가 안 맞소.','Three at the table and five bowls. The arithmetic is wrong.'],['셋이 먹는데 사발이 다섯이네.','Three of us eating, and five bowls out.'])])
    if(at>26) ops.chat('shoe',[N('내 신발 한 짝 어디 갔냐.','Where’s my other shoe?')])
    const todo=mess.filter(id=>!clean(ops,id))
    const extra=facts.bowls>sitters(ops)
    // Where the things are that give them away. Story counts them aloud.
    ops.todo=[...extra?[yard.mat]:[],...todo.map(id=>({step:sweep.step,path:sweep.path,rifles,shoe,straw:yard.straw})[id])]
    ops.aim(yard.mat,'Table','Make it look as if nobody came',left<25?'They are on the road · Sit down when you are ready':ops.game.difficulty==='story'?ops.todo.length?ops.todo.length+(ops.todo.length>1?' things':' thing')+' would give you away':'Sit down and eat':'What would you notice?')
    for(const id of ['step','path']) if(!clean(ops,id) && ops.offer('sweep'+id,sweep[id],'Sweep over the footprints',{time:1.5,reach:2.1,height:.3})) tidy(ops,id)
    if(!clean(ops,'rifles') && ops.offer('rifles',rifles,'Push the rifles into the straw',{time:1.4,reach:2.1})) tidy(ops,'rifles')
    if(!clean(ops,'shoe') && ops.offer('shoe',shoe,'Pick up the shoe',{reach:1.8,height:.4})) tidy(ops,'shoe')
    if(!clean(ops,'straw') && distance(ops.who('namil'),point(-90.3,-15.5))<1.4 && ops.offer('straw',yard.straw,'Heap the straw over Nam-il',{time:1.6,reach:2.2,height:.8})){
      tidy(ops,'straw')
      ops.talk([N('간지러워.','It tickles.')])
    }
    if(facts.bowls>0 && ops.offer('bowl',yard.mat,'Take a bowl off the table',{reach:1.7,height:.4,cost:.5})){
      facts.bowls--
      ops.game.emit('ceramic',yard.mat)
    }
    if(left<26 && !facts.party){
      facts.party=1
      searchers(ops)
      ops.talk([S('길에 나타났네. 나는 집 뒤에 있겠소.'.replace('있겠소','있겠네'),'They’re on the road. I’ll be behind the house.')],true)
      ops.send(ops.who('mentor'),[[-84.4,-16.4],[-84.3,-13],[-92,-12.6]],3.2)
    }
    if(ops.offer('sit',seat,'Sit down and eat',{reach:1.9,front:0,height:.4,cost:ops.todo.length?1.2:-1})) facts.sat=1
    if(!facts.party) return false
    const arrived=come(ops).filter(a=>!a.path?.length).length>2
    if(arrived && ops.once('knock',[G('開けろ！','Open up!')])) ops.game.emit('knock',yard.gate)
    return arrived && ops.elapsed('door',dt)>2.4
  },
  (ops,dt)=>{
    const {facts,p}=ops,sarge=ops.who('search0')
    // Eyes down. A man who looks a sergeant in the face has something to say.
    ops.aim(null,'','Say nothing',facts.sat?'Keep your eyes on your bowl':'Stand still')
    const stare=!facts.sat && p.speed>1 || distance(p,sarge)<7 && Math.cos(bearing(p,sarge)-p.yaw)>.9 && p.pitch>-.28
    if(stare && !ops.game.curtain && ops.elapsed('stare',dt)>2.4+2.6*(facts.stared??0)){
      facts.stared=(facts.stared??0)+1
      doubt(ops)
      ops.talk([G(facts.stared>1?'まだ見るか。':'何を見ている。',facts.stared>1?'Still looking?':'What are you looking at?')])
    }
    const over=facts.caught || (facts.doubt??0)>=3 || steps(ops,'inspect',inspection,dt)
    if(over && ((facts.doubt??0)>=2 || facts.caught)){
      facts.caught=1
      raiseAll(ops)
    }
    return over
  },
  (ops,dt)=>{
    const {facts}=ops
    if(!facts.caught){
      if(ops.once('rice',[G('米はもらっていく。','We’ll be taking the rice.'),D('…네, 네. 다 가져가세요.','…Yes, yes. Take it all.')])){
        for(const [i,path] of [[[-87,-26.6],[-86.5,-30],[-70,-31.4],[-40,-31]],[[-86,-27],[-86.4,-30.6],[-69,-32.4],[-38,-32]],[[-88.4,-20],[-87.2,-25.6],[-86.6,-30],[-71,-31],[-41,-32.6]],[[-85,-25],[-86.2,-28.6],[-72,-32],[-39,-30.4]],[[-84,-31],[-68,-31.6],[-37,-31]]].entries()) ops.send(ops.who('search'+i),path,1.9)
      }
      const left=come(ops)
      for(const a of left) if(!near(ops,a,26) || !a.path) Object.assign(a,{retreating:true,exit:point(-34,-31)})
      return left.every(a=>!near(ops,a,17))
    }
    // It went wrong. The rifles are wherever he put them.
    const men=come(ops)
    if(!ops.game.kind){
      const at=clean(ops,'rifles')?yard.straw:rifles
      ops.aim(at,'Rifles','Get to a rifle','')
      if(ops.offer('grab',at,clean(ops,'rifles')?'Pull a rifle out of the straw':'Take a rifle',{time:clean(ops,'rifles')?.7:.3,reach:2.2})) ops.game.kind='long'
    }else ops.aim(men[0]??yard.gate,'','Drive them out of the yard','They will run if enough of them fall')
    if(men.length<=2 && !facts.fledFarm){
      facts.fledFarm=1
      ops.breakOff('search',point(-40,-31))
    }
    return !men.length
  },
  hush('gone',1.2),
  saved
]
function raiseAll(ops){
  ops.seat=null
  for(const key of ['mentor','lee']) Object.assign(ops.who(key),{side:1,still:null,path:null,seated:false,eating:false})
  for(const a of come(ops)) Object.assign(a,{staged:false,calm:false,path:null,cooldown:1.3+.5*(a.seed%3),aware:ops.clock})
  ops.facts.alarm=1
  ops.game.emit('signal',ops.who('search0'))
  ops.talk([G('全員立て！ 撃て！','On your feet! Fire!')],true)
}
export const hide={
  enter(ops){
    const {facts}=ops
    Object.assign(facts,{alarm:0,stacked:1,clean:{},bowls:5,doubt:facts.shots?1:0})
    for(const key of ['mentor','lee']) ops.who(key).side=0
    put(ops,'mentor',-85.2,-22.4,{face:'player'})
    put(ops,'lee',yard.mat.x-.2,yard.mat.d+.95,{seated:true,face:yard.mat})
    put(ops,'namil',-90.3,-15.5,{seated:true,yaw:2.4})
    if(!facts.taken) put(ops,'elder',yard.mat.x-1.05,yard.mat.d-.1,{seated:true,face:yard.mat})
    for(const a of ops.every('snow')) if(a.hp && !a.fled) Object.assign(a,{retreating:true,exit:point(-34,-31)})
    ops.game.kind=''
  },
  resume(ops){
    // Somebody who was caught comes back to the yard as it stood.
    if(ops.facts.caught && ops.standing('search').some(a=>!a.calm)) return
    ops.game.kind=''
  },
  alarm(ops){ops.facts.caught=1; raiseAll(ops)},
  update(ops,dt,input){
    scenery(ops)
    // His went into the straw with the others.
    ops.who('lee').unarmed=clean(ops,'rifles') && !ops.facts.caught
    if(ops.facts.sat && !ops.facts.caught) ops.seat??={...seat,eye:.98,fixed:true,eyes:{...yard.mat,y:.3}}
    return steps(ops,'hide',hideout,dt,input)
  },
  leave(ops){
    ops.seat=null
    if(!ops.facts.caught) ops.game.deeds.add('threeBowls')
  }
}
export {scenery as farmProps,elder,teacher}
