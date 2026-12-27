import {bearing,clamp,distance,point} from './field.js'
import {arrive} from './arrivals.js'
import {S,D,J,N,ahead,hush,lines,names,near,put,saved,says,stage,steps} from './companyLife.js'
import {elder,teacher,yard} from './whistle.js'

// The night at the end of the lane. Two men keep watch and count lights. A
// third can't sleep. Somebody comes over the snow with a printing press, and
// before it is light a man leaves who can only stop at one house.
const O=says('Ok-bun'),P=says('Printer'),C=says('Soldier')
const wall=point(-84.9,-29.9),lane=point(-44,-31)
// Seong-ho sits against the yard wall, where the woodpile ends. His face can be
// seen from there, and the road past his shoulder.
const beside=point(-83.6,-29.15),half=3.55,round=[-81,-28.95]
const lit=ops=>ops.who('elder')?.hp && !ops.facts.taken

function hearth(ops,bowls=3){
  // Lanterns that have gone over the hill.
  for(const key of ['lamp0','lamp1','lamp2']){
    const a=ops.who(key)
    if(a && !a.path && a.d>10 && !a.hidden) Object.assign(a,{lantern:false,hidden:true,fled:true,side:0,post:true})
  }
  ops.prop('mat','mat',yard.mat.x,yard.mat.d)
  ops.prop('table','table',yard.mat.x,yard.mat.d)
  for(let i=0;i<bowls;i++) ops.prop('bowl'+i,'rice',yard.mat.x-.24+.24*i,yard.mat.d-.1,{y:.3})
  ops.prop('straw','heap',yard.straw.x,yard.straw.d)
}

// ---- Eight: his foot -------------------------------------------------------
// He is dragged out by the sleeve to where there is room to look at his foot.
const out=point(-89.15,-17.3),kneeling={...point(-88.35,-18.3),eye:.98,fixed:true,eyes:{...out,y:.5}}
// After a fight in the yard he may be lying anywhere. Then he stays there, and
// whoever binds him kneels where he stood.
function hauled(ops){
  const him=ops.who('namil'),{x,d}=him,from=bearing(him,ops.p)
  if(distance(him,yard.straw)<1.4) return {x,d,to:out,at:kneeling}
  return {x,d,to:{x,d},at:{x:x+1.25*Math.sin(from),d:d+1.25*Math.cos(from),eye:.98,fixed:true,eyes:{x,d,y:.5}}}
}
const foot=[
  ops=>{
    const him=ops.who('namil'),{facts}=ops
    const inside=!!facts.dragged || distance(him,yard.straw)<1.4
    ops.aim(him,'Nam-il',inside?'Get Nam-il out of the straw':'Get to Nam-il','')
    // He backs away as he pulls, so the reach has to go with him.
    const over=ops.offer('out',him,inside?'Pull him out':'Pull him up',{time:1.3,reach:ops.holding==='out'?4.2:2.6,front:ops.holding==='out'?-1:.42,height:.6})
    if(ops.holding==='out' && !facts.dragged && !ops.seat) facts.haul=hauled(ops)
    if(ops.holding==='out') ops.seat??={...facts.haul?.at??kneeling}
    else if(!over && ops.seat?.fixed) ops.seat=null
    const k=facts.dragged=over?1:Math.max(facts.dragged??0,ops.holding==='out'?Math.min(1,ops.held/1.3):0)
    if(k){
      const {x,d,to}=facts.haul??=hauled(ops)
      Object.assign(him,{x:x+(to.x-x)*k,d:d+(to.d-d)*k})
      ops.settle(him,him.x,him.d,{seated:true,face:'player'})
    }
    return over
  },
  ops=>{
    ops.facts.pulled=1
    return ops.tell('out',[N('갔냐? 코에 지푸라기 들어갔어.','Are they gone? I’ve got straw up my nose.')])
  },
  ops=>{
    const him=ops.who('namil')
    ops.aim(him,'Nam-il','Bind his ankle before it swells','Twice around, and stop before it is too tight')
    if(!ops.offer('wind',him,'Wind the cloth round, twice',{time:2.2,until:.5,reach:2.6,height:.6})) return false
    if(ops.spoiled){
      ops.facts.tight=1
      ops.game.emit('hurt',him)
      ops.talk([N('야! 피는 통하게 해라!','Hey! Leave some room for the blood!')])
    }
    return true
  },
  lines('taught',J('두 번 감고…','Twice around…'),N('누구한테 배웠냐?','Who taught you that?')),
  ops=>{
    const him=ops.who('namil')
    ops.aim(him,'Nam-il','Bind his ankle before it swells','Once toward you')
    return ops.offer('pull',him,'Pull it once toward you',{hands:'tie',time:.8,reach:2.3,height:.6})
  },
  ops=>{
    Object.assign(ops.who('namil'),{pose:null,wound:0})
    return ops.tell('gates',[J('대문 다는 사람한테.','A man who hangs gates.'),N('고맙단 말은 안 할 거다.','I’m not going to thank you, you know.'),
      J('그 말 하면 도로 건네줄 거야.','Thank me and I’ll take you back across the river.'),N('…이 자식 봐라.','…Listen to him.')])
  },
  hush('after',.8),
  ops=>ops.tell('brother',ops.facts.caught?[D('…하나였어. 그거 하나 때문에.','…It was one thing. All that, because we missed one thing.'),S('다음엔 하나도 안 남기면 되네.','Next time we leave nothing out.')]:
    [D('처남, 연기 좋던데.','Good acting, brother-in-law.'),J('연기 아니었어.','I wasn’t acting.')]),
  ops=>ops.tell('porridge',ops.facts.taken?[S('이 집 주인 이름을 아나?','The man who lived here. Do you know his name?'),N('…못 물어봤어요.','…I never asked.'),
    S('버들골에 가서 묻지. 이름은 있어야 하네.','We’ll ask at Willow Hollow. He has to have a name.')]:
    [elder(ops,['쌀은 가져갔고 죽은 남았소. 앉으시오.','They took the rice and left the porridge. Sit down.'],['죽 먹고 가. 탄 데가 맛있어.','Stay for porridge. The burnt part’s the best.']),
      S('오늘 밤만 신세 지겠습니다.','One night, if you’ll have us.')])
]
export const ankle={
  enter(ops){
    for(const key of ['mentor','lee']) Object.assign(ops.who(key),{side:0,target:null,seated:false})
    if(ops.facts.caught){
      put(ops,'lee',yard.mat.x+1.3,yard.mat.d+.5,{face:'player'})
      put(ops,'namil',-90.3,-15.5,{seated:true,face:'player'})
    }
    ops.send(ops.who('mentor'),[[-84.3,-13],[-84.4,-17.4],[-87.6,-17.2]],2)
    for(const a of ops.standing('search')) Object.assign(a,{staged:false,retreating:true,exit:point(-34,-31)})
    ops.game.kind=''
  },
  resume(ops){ops.game.kind=''},
  update(ops,dt){
    hearth(ops,ops.facts.taken?2:3)
    const now=ops.facts.at?.ankle??0
    // The rifles are still in the straw, and all that is wrong with him is his foot.
    Object.assign(ops.who('namil'),{unarmed:true,wound:0})
    ops.who('lee').unarmed=!ops.facts.caught
    if(now>0 && now<6) ops.seat??={...ops.facts.haul?.at??kneeling}
    else if(now>=6 && ops.seat?.fixed) ops.seat.fixed=false
    const over=steps(ops,'ankle',foot,dt)
    const him=ops.who('mentor')
    if(!him.path && !him.still) put(ops,'mentor',-87.6,-17.2,{face:'player'})
    return over && ops.cut('That night')
  }
}

// ---- Nine: counting lights -----------------------------------------------------
// He has to look straight at a light for a moment before he can be sure of it.
function sees(ops,a,dt){
  const {p,field}=ops
  const off=Math.abs(Math.atan2(Math.sin(bearing(p,a)-p.yaw),Math.cos(bearing(p,a)-p.yaw)))
  const clear=off<.085 && Math.abs(p.pitch)<.22 && field.visible(p,a,p.y,1)
  const looked=ops.looked??={}
  if(!(looked[a.key]>.55)) ops.regard??=a
  looked[a.key]=clear?(looked[a.key]??0)+dt:Math.max(0,(looked[a.key]??0)-dt*.5)
  return looked[a.key]>.55
}
// He walks back to his place himself. Nobody is lifted across a yard.
const settled=(ops,then='Keep him company')=>{
  if(ops.seat) return true
  ops.aim(wall,'Seong-ho','Get back behind the woodpile','')
  if(!near(ops,wall,1.3)) return false
  ops.seat={...wall,eye:1.02,firm:ops.game.clock+.8}
  ops.aim(null,'',then,'')
  return true
}
const walkers=ops=>['lamp0','lamp1','lamp2'].map(key=>ops.who(key))
const watching=[
  lines('rule',S('등불이 보이거든 세게. 하나면 사람이고, 셋이면 군대야.','If you see lights, count them. One is a person. Three is an army.'),
    J('둘이면요?','And two?'),S('내외가 싸우는 거네.','A husband and wife having a quarrel.')),
  (ops,dt)=>{
    const man=ops.who('cow')
    ops.aim(null,'','Watch the far road and count','Look at a light until you are sure')
    if(ops.once('cow')){
      man.lantern=true
      ops.send(man,[[-44.5,-31],[-43.5,-4],[-40,22]],1.25)
    }
    return sees(ops,man,dt) || ops.elapsed('cow',dt)>40
  },
  lines('one',J('…하나.','…One.'),S('소 찾는 영감이네. 사흘째야.','Old fellow looking for his cow. Third night running.'),J('찾아 드릴까요?','Should we help him look?'),
    S('소는 어제 왔네. 영감이 아직 안 왔지.','The cow came home yesterday. He’s the one who hasn’t.')),
  hush('cow2',2.4),
  ops=>{
    const him=ops.who('namil')
    if(ops.once('hop')){
      him.still=null
      ops.send(him,[[-87.4,-24.6],[-86.4,-28],[-86.2,-30.6]],1.1)
    }
    if(him.path) return false
    if(!him.still) put(ops,'namil',-86.2,-30.6,{seated:true,yaw:1.5})
    return true
  },
  ops=>ops.tell('loud',[S('자라니까.','I told you to sleep.'),
    ops.facts.tight?N('누가 발을 조청 단지처럼 묶어 놔서요.','Somebody tied my foot up like a jar of honey.'):N('발이 시끄러워서요.','My foot’s too loud.')]),
  hush('loud',1.2),
  lines('fellow',N('야. 너 글 좀 쓴다며.','You. They say you can write.'),J('조금.','A little.'),
    N('강 건네준 놈 하나가 묻더라고. ‘어머니’는 어떻게 쓰냐고.','Some fellow I took across was asking. How you’d write “Mother”.'),J('…그 사람이.','…Some fellow.'),N('그래. 그 사람이.','That’s right. Some fellow.')),
  (ops,dt)=>{
    const at=point(-85.7,-31)
    ops.aim(at,'Snow','Show him how to write “Mother”','')
    ops.prop('stroke','stick',at.x+.3,at.d,{yaw:.7})
    if(ops.facts.snowed) return true
    if(ops.offer('snow',at,'Write it in the snow',{reach:2.6,front:.1,height:.3})) ops.facts.snowed=1
    // Nobody makes him. The moment passes, and it was for some fellow anyway.
    if(ops.elapsed('asked',dt)>45){
      ops.facts.refused=1
      return true
    }
    return false
  },
  ops=>ops.facts.refused || ops.write('어머니',names.mother,'Write it for some fellow',{paper:true}),
  ops=>ops.facts.refused?ops.tell('never',[N('…됐어. 그놈이 알아서 하겠지.','…Forget it. He’ll manage.')]):
    (ops.game.deeds.add('namilWrote'),ops.tell('long',[N('…생각보다 기네.','…It’s longer than I thought.'),J('세 글자야.','It’s three syllables.'),N('그러니까.','That’s what I said.')])),
  hush('trace',2.6),
  ops=>ops.facts.refused || ops.tell('missed',[J('획 하나 빠졌어.','You’ve missed a stroke.'),N('그놈이 알아서 하겠지.','He can sort that out himself.')]),
  saved,
  hush('quiet',1.8),
  (ops,dt)=>{
    const men=walkers(ops),lead=men[0]
    if(ops.once('patrol')) for(const [i,a] of men.entries()){
      a.lantern=true
      ops.send(a,[[-44,-33-i*.2]],1.3)
    }
    const seen=men.filter(a=>sees(ops,a,dt)).length
    ops.aim(null,'','Watch the far road and count','')
    if(seen===3 || ops.elapsed('three',dt)>13) return true
    return lead.d>-37
  },
  (ops,dt)=>{
    const {facts}=ops,men=walkers(ops)
    ops.once('fire',[J('하나… 둘… 셋.','One… two… three.'),S('불.','The fire.')])
    if(facts.doused && !facts.close) settled(ops,'Watch the far road and count')
    else ops.aim(yard.fire,'Fire','Cover the fire before they see it','They are nearly at the turn')
    ops.prop('wetmat','slack',yard.fire.x+.9,yard.fire.d-.5)
    if(!facts.doused && ops.offer('douse',yard.fire,'Throw the wet mat over the fire',{time:.9,reach:2.6,height:.4})){
      facts.doused=[yard.fire.x,yard.fire.d]
      ops.game.emit('soil',yard.fire)
      if(!facts.close) ops.talk([D('…누구야. 춥잖아.','…Who did that? It’s cold.')])
    }
    if(!men[0].path && !facts.turned){
      // They stand at the turn and look about, as men do who would rather not.
      const wait=ops.elapsed('turn',dt)
      for(const a of men) a.yaw=-1.5
      if(facts.doused && wait>1.5) facts.turned='on'
      else if(wait>({story:14,resistance:7,veteran:4.5}[ops.game.difficulty]??7)){
        facts.turned='in'
        facts.close=1
        ops.talk([C('…あそこ、火じゃないか。','…Isn’t that a fire over there?')])
      }
      if(facts.turned) for(const [i,a] of men.entries()) if(facts.close || i<2) ops.send(a,facts.close?[[-60,-31.4-i%2],[-78.6+i*1.7,-31.6+i%2*.9]]:[[-43.6,-4],[-41,30]],1.6)
      // One of them has business of his own, and does it without a light.
      if(facts.turned==='on') men[2].lantern=false
    }
    return !!facts.turned && (facts.close?!men[0].path:men[0].d>-22)
  },
  (ops,dt)=>{
    // Too late for the fire. Somebody has to be the reason for it.
    const {facts}=ops,men=walkers(ops),him=ops.who('mentor')
    if(!facts.close) return true
    ops.aim(null,'','Stay where you are','')
    if(ops.once('out')) ops.send(him,[round,[-80.6,-32]],1.5)
    if(!him.path && !him.still) put(ops,'mentor',him.x,him.d,{face:men[0]})
    return ops.tell('cowman',[S('이보시오들. 소 못 봤소?','You there. Have you seen a cow?'),C('牛だと？','A cow, he says.'),S('누런 소요. 사흘째라오.','A brown one. This is my third night.'),
      C('…帰れ、じじい。火を消せ。','…Go home, old man. And put that fire out.')])
  },
  (ops,dt)=>{
    const {facts}=ops,men=walkers(ops),him=ops.who('mentor')
    if(!facts.close) return true
    if(ops.once('butt')){
      ops.game.emit('hurt',him)
      him.wound=1
      facts.lip=1
      for(const [i,a] of men.slice(0,2).entries()) ops.send(a,[[-60,-31.4-i%2],[-43.6,-20],[-41,30]],1.7)
      ops.send(men[2],[[-62,-33],[-57,-33.4]],1.5)
      men[2].lantern=false
      him.still=null
      ops.send(him,[round,[beside.x,beside.d]],1.2)
    }
    return ops.elapsed('butt',dt)>4 && ops.tell('nocow',[S('…소는 없다는군.','…They haven’t seen it.')])
  },
  (ops,dt)=>{
    return walkers(ops).slice(0,2).every(a=>a.hidden || distance(a,ops.p)>40) && ops.elapsed('dark',dt)>1
  }
]
export const watch={
  enter(ops){
    Object.assign(ops.facts,{night:1,snowing:0,doused:null})
    stage(ops,{mentor:[beside.x,beside.d,1.9,{seated:true}],namil:[-88.8,-20.2,.3,{seated:true}],lee:[-88.3,-17.6,2.2,{seated:true,pose:'sleep'}],
      ...lit(ops)?{elder:[-90.2,-22.4,1.2,{seated:true}]}:{}},[wall.x,wall.d,1.45,-.02])
    for(const key of ['namil','lee']) ops.who(key).unarmed=false
    ops.cast('cow','man',-44.5,-62,{side:0,hidden:false,seed:23,far:90,still:null})
    for(const [i,d] of [-62,-65,-68].entries()) ops.cast('lamp'+i,'enemy',-44,d,{side:-1,unit:'lamps',staged:true,calm:true,far:90,yaw:0})
    ops.cast('okbun','woman',-46,-52,{side:0,hidden:false,seed:27,far:90,name:'Ok-bun',still:null})
    if(freed(ops)) ops.cast('printer','man',-44.6,-53,{side:0,hidden:false,seed:33,name:'Printer',still:null})
    ops.cast('courier','man',-30,-31,{side:0,hidden:true,seed:52,name:'Courier'})
    ops.game.kind=''
  },
  resume(ops){
    ops.game.kind=''
    ops.seat={...wall,eye:1.02}
  },
  update(ops,dt){
    hearth(ops,0)
    woodpile(ops)
    return steps(ops,'watch',watching,dt)
  }
}

// ---- Ten: two envelopes ----------------------------------------------------------
// Three came up the road and two went on. The third has come to smoke where his
// sergeant can't see, and an old man can only talk while that one's back is turned.
const third=ops=>ops.who('lamp2')
const smoking=point(-66.4,-33.2)
const woodpile=ops=>{
  ops.prop('logs','logs',wall.x+2.1,wall.d-.25,{yaw:.06})
  ops.prop('lamp','lantern',beside.x-.12,beside.d-.62,{y:.34,yaw:.7,lamp:.3,hidden:!ops.facts.lamp})
}
const told=[
  [S('군대를 해산하던 날, 봉투를 하나씩 주더군. 은사금이라고.','The day they disbanded the army, they gave every man an envelope. The Emperor’s gift, they called it.'),
    J('얼마였는데요?','How much was in it?'),S('안 열어 봤네.','I never opened it.')],
  [S('총소리가 나니까 누가 그러더군. 문은 자기가 붙들고 있겠다고.','When the shooting started somebody said he’d hold the gate for me.')],
  [S('상관이니까 먼저 나가시라고. 그래서 먼저 나갔네.','You’re the officer, he said. You go first. So I went first.')],
  [J('…몇 명이었어요?','…How many were there?'),S('열둘.','Twelve.')]
]
function whispers(ops,dt,input){
  const {facts,p,game}=ops,man=third(ops),w=facts.whisper??={part:0,t:3.4,seen:0,alarm:0}
  if(!ops.seat && distance(p,wall)>1.3){
    ops.hush=false
    settled(ops)
    return false
  }
  const hard={story:.75,resistance:1,veteran:1.3}[game.difficulty]??1
  // He turns round every few seconds, the way a man does who isn't allowed to be here.
  const back=4.6+1.3*(w.turns??0)%2.6
  w.t+=dt
  if(w.t>back+2.6) w.t=0,w.turns=(w.turns??0)+1
  const looking=w.t>back
  const yaw=looking?bearing(man,p):1.2
  man.yaw+=clamp(Math.atan2(Math.sin(yaw-man.yaw),Math.cos(yaw-man.yaw)),-dt*2.6,dt*2.6)
  const low=!!input?.crouch
  ops.seat={...wall,eye:low?.5:1.02}
  ops.hush=looking
  const off=Math.abs(Math.atan2(Math.sin(bearing(p,man)-p.yaw),Math.cos(bearing(p,man)-p.yaw)))
  if(looking){
    ops.aim(null,'','Get your head down','C to keep low')
    w.alarm=clamp(w.alarm+(low || w.t<back+.7?-dt*.5:dt*.8*hard),0,1)
    w.seen=0
  }else{
    ops.aim(null,'','Tell him when the man turns his back','Look over the woodpile at him')
    if(w.part<told.length && !game.queue.length) ops.regard=man
    w.alarm=Math.max(0,w.alarm-dt*.6)
    if(!low && off<.12) w.seen+=dt
  }
  man.notice=w.alarm
  if(w.alarm>=1){
    // An old soldier has more than one way of not being there.
    w.alarm=0
    w.t=0
    facts.cat=(facts.cat??0)+1
    ops.hush=false
    if(facts.cat===3) game.emit('snow',p)
    ops.talk([[C('誰だ？','Who’s there?'),S('야옹.','Miaow.'),C('…猫か。ひどい声だな。','…A cat. What a horrible voice.')],[S('야옹.','Miaow.'),C('…まだいるのか。','…Still there, are you.')],
      [S('야옹.','Miaow.'),C('うるさい！','Shut up!'),S('…눈덩이일세. 귀에 맞았어.','…A snowball. Right in the ear.')]][facts.cat-1]??[S('…야옹.','…Miaow.')])
    return false
  }
  if(w.seen<.45 || game.queue.length || looking) return false
  if(w.part===told.length) return true
  ops.talk(told[w.part++])
  w.seen=0
  return false
}
const envelopes=[
  hush('gone2',.5),
  ops=>settled(ops),
  ops=>{
    const him=ops.who('mentor')
    if(!him.path && him.holding!=='letter') put(ops,'mentor',beside.x,beside.d,{seated:true,yaw:half,holding:'letter'})
    ops.aim(null,'','Keep him company','')
    return ops.tell('year',[S('셋이었지?','There were three, weren’t there?'),J('네. 셋이요.','Yes. Three.'),S('둘이 갔네.','Two have gone.')])
  },
  (ops,dt)=>{
    const man=third(ops)
    if(ops.once('smoke')) ops.send(man,[[-57,-33],[smoking.x,smoking.d]],2.1)
    ops.aim(null,'','Find the third man','He has put his light out')
    const found=sees(ops,man,dt)
    return !man.path && (found || ops.elapsed('third',dt)>16)
  },
  lines('spark',J('저기요. 담뱃불.','There. A cigarette.'),S('고개 숙이게. 등 돌리면 말해 주고.','Head down. Tell me when he turns his back.')),
  ops=>ops.tell('since',[S('나는 늘 세네. 정미년부터.','I always count. Ever since nineteen-seven.')]),
  whispers,
  ops=>{
    const man=third(ops)
    ops.hush=false
    man.notice=0
    if(ops.once('called')){
      ops.talk([C('おい、置いていくぞ！','Oi! We’re going without you!')])
      ops.send(man,[[-57,-32.6],[-44,-31],[-43.4,-4],[-41,30]],3.4)
    }
    ops.aim(null,'','Count him out','Look at him until you are sure')
    return !ops.game.queue.length && (distance(man,ops.p)>30 || man.hidden)
  },
  lines('right',J('셋. 이제 다 갔어요.','Three. That’s all of them.'),S('…이제 맞네.','…Now it comes out right.')),
  // Now that nobody is left to see it, there can be a light. Under the mat the
  // embers are still alive.
  ops=>{
    const {facts,game}=ops
    if(facts.lamp) return true
    ops.aim(yard.fire,'Fire','Light the lantern','')
    if(!ops.offer('ember',yard.fire,facts.doused?'Light it at the embers under the mat':'Light it at the fire',{time:1.1,reach:2.5,height:.35,kneel:.35})) return false
    game.emit('breath',yard.fire)
    game.held='lantern'
    return true
  },
  ops=>{
    const {facts,game}=ops,at=point(beside.x-.12,beside.d-.62)
    if(facts.lamp) return true
    game.held='lantern'
    ops.aim(at,'Seong-ho','Take him the lantern','')
    if(!ops.offer('lantern',at,'Put it down between you',{reach:2.2,height:.4})) return false
    game.held=null
    facts.lamp=1
    game.emit('wood',at)
    return true
  },
  ops=>settled(ops),
  hush('mine0',1),
  lines('mine',J('저도…','I…')),
  hush('mine',2.4),
  lines('keeps',J('…아닙니다.','…No. Nothing.'),S('급할 거 없네. 봉투는 안 상해.','There’s no hurry. An envelope won’t spoil.')),
  hush('keeps',1),
  ops=>ops.tell('packet',lit(ops) && teacher(ops)?[says('Schoolmaster')('자네, 벽 두드리던 학생이지.','You’re the one who knocked on the wall.'),
      J('…민재도 보셨어요?','…Did you see Min-jae, sir?'),says('Schoolmaster')('봤네. 책상 앞에 앉혀 놓더군. 이름을 대라고.','I saw him. They sat him at a desk and told him to write down names.'),
      S('자네가 가져온 그 봉투, 아직도 안 열어 봤나?','That packet you brought with you… still haven’t opened it?')]:
    [S('자네는 잘 때도 그 봉투를 안고 자더군.','You sleep with that packet in your arms.'),J('…민재 겁니다.','…It’s Min-jae’s.')]),
  (ops,dt)=>{
    ops.game.held={kind:'packet',name:'박민재'}
    ops.aim(null,'','Open it, or don’t','')
    ops.once('afraid',[J('제 이름이 적혀 있을까 봐요.','I was afraid I’d find my name inside.')])
    if(ops.elapsed('open',dt)>18) ops.chat('notToday',[S('오늘 아니어도 되네.','It doesn’t have to be tonight.')])
    if(!ops.offer('open',ahead(ops),'Untie the string',{time:1.4,reach:3,front:-1})) return false
    ops.game.emit('paper')
    ops.save()
    return true
  },
  (ops,dt)=>{
    ops.game.held={kind:'letter',text:'박민재 박민재 박민재 박민재 박민재 박민재 박민재 박민재'}
    if(ops.elapsed('page',dt)<.8) return false
    if(!ops.offer('turn',ahead(ops),'Turn the page',{reach:3,front:-1}) && ops.elapsed('page')<9) return false
    ops.game.emit('paper')
    return true
  },
  lines('look',S('여기 보게. 박민재, 박민재… 두 장 다 제 이름만 썼어.','Look here. Park Min-jae, Park Min-jae… Two pages, and all he wrote was his own name.')),
  hush('look',1.2),
  lines('three',J('석 자면 된다더니.','He said three syllables would do.')),
  (ops,dt)=>{
    if(ops.elapsed('fold',dt)<1) return false
    if(!ops.offer('fold',ahead(ops),'Fold the pages again',{time:.8,reach:3,front:-1}) && ops.elapsed('fold')<12) return false
    ops.game.held={kind:'packet',name:'박민재'}
    ops.game.emit('paper')
    return true
  },
  lines('hand',S('글씨가 곧군.','He wrote a steady hand.'),J('…아뇨. 엉망이에요. 늘 급했거든요.','…No, he didn’t. It’s terrible. He was always in a hurry.')),
  ops=>{
    ops.game.held={kind:'roster',names:['한준서','이동욱','남일']}
    return ops.tell('book',[S('이 책에 적어도 되겠나?','May I put him in this book?'),J('우리 사람이 아닌데요.','He wasn’t one of the company.'),S('이제 그렇네. 자네가 쓰게.','He is now. You write it.')])
  },
  ops=>ops.write('박민재',names.minjae,'Write him in',{paper:true}),
  ops=>{
    ops.game.held={kind:'roster',names:['한준서','이동욱','남일','박민재']}
    return ops.tell('more',[S('…스물넷.','…Twenty-four.')])
  },
  hush('more',1.8),
  ops=>{
    ops.game.held=null
    ops.who('mentor').holding=null
    ops.facts.lamp=0
    return true
  },
  saved
]
export const packet={
  resume(ops){
    ops.game.kind=''
    if(distance(ops.p,wall)<1.3) ops.seat={...wall,eye:1.02}
  },
  update(ops,dt,input){
    hearth(ops,0)
    woodpile(ops)
    // All there is to see of him is what he is smoking.
    const man=third(ops)
    if(man) ops.prop('ember','light',man.x+.22*Math.sin(man.yaw),man.d+.22*Math.cos(man.yaw),{y:1.38,size:.3,hidden:man.hidden || !!man.path || !ops.said('smoke') || ops.said('called')})
    return steps(ops,'packet',envelopes,dt,input)
  },
  leave(ops){
    ops.hush=false
    ops.game.held=null
  }
}

// ---- Eleven: a light that sits down -------------------------------------------------
const rest0=point(-58.5,-33)
const press=ops=>{
  const at=ops.who('okbun')
  if(!ops.facts.lifted2) ops.prop('press','press',at.x+.75,at.d+.35,{yaw:.5})
}
const freed=ops=>ops.game.deeds.has('printerFreed')
// The three lights come back down the road while they are out on the snow.
const home=ops=>near(ops,yard.gate,2.8) || ops.p.d>-28.4 && ops.p.x<-83
function returning(ops){
  const from=arrive(ops.game,[0,1,2].map(i=>point(-41.5,5+i*2)),{min:40})
  for(const [i,a] of walkers(ops).entries()){
    Object.assign(a,{hidden:false,fled:false,retreating:false,post:false,side:-1,staged:true,calm:true,lantern:true,notice:0,x:from[i].x,d:from[i].d,yaw:Math.PI})
    ops.send(a,[[-41.4,0],[-43.6,-6-i],[-44,-34-i],[-44,-66-i*2]],2)
  }
}
function lights(ops,dt){
  const {facts,p}=ops,men=walkers(ops),lead=men[0]
  if(!facts.back || facts.clear) return false
  if(men[2].d<-47 || men.every(a=>a.hidden || !a.path)){
    facts.clear=1
    lead.notice=0
    for(const a of men) Object.assign(a,{staged:false,retreating:true,exit:point(-44,-84)})
    if(!home(ops)) ops.talk([O('갔어요.','They’ve gone.'),J('셋. 다 갔어요.','Three. All of them.')])
    return false
  }
  if(lead.d>-14 || home(ops)){
    lead.notice=0
    return false
  }
  if(ops.once('lights')) ops.talk([O('…불이요. 세 개.','…Lights. Three of them.')],true)
  // Nothing to hide behind but the snow. A man who creeps is seen more slowly.
  const low=p.crouch>.6,still=low && p.speed<.4
  facts.glimpse=clamp((facts.glimpse??0)+(still?-.7:(low?.3:1)/({story:3.4,resistance:2.4,veteran:1.7}[ops.game.difficulty]??2.4))*dt,0,1)
  lead.notice=facts.glimpse
  ops.aim(null,'','Lie low until the lights have gone by','C to keep low')
  if(still) ops.chat('heavy',[O('…무거워요?','…Is it heavy?'),J('안 무거워요.','No.'),O('거짓말.','Liar.')])
  if(facts.glimpse<1) return true
  facts.glimpse=0
  if(ops.once('thrown')){
    // She has nothing to throw but what she has carried over a mountain.
    facts.lostType=1
    ops.game.emit('impact-stone',point(-50,-46))
    for(const a of men) a.yaw=-2.6
    ops.talk([C('おい、何か動いたぞ。','Hey. Something moved.'),O('엎드려요!','Get down!'),C('…兎だ。行くぞ。','…A hare. Come on.'),O('활자 하나 던졌어요. 뭔지는 내일 알겠죠.','I threw a piece of type. We’ll find out tomorrow which one.')],true)
  }
  return true
}
const calling=[
  (ops,dt)=>{
    const her=ops.who('okbun')
    if(ops.once('comes')){
      her.lantern=true
      ops.send(her,[[-50,-32],[rest0.x,rest0.d]],2.3)
      if(freed(ops)) ops.send(ops.who('printer'),[[-48.6,-32.6],[rest0.x+1.4,rest0.d-.5]],2.2)
    }
    ops.aim(null,'','Watch the far road and count','')
    if(her.path) return false
    put(ops,'okbun',rest0.x,rest0.d,{seated:true,yaw:-1.5})
    if(freed(ops)) put(ops,'printer',rest0.x+1.4,rest0.d-.5,{seated:true,yaw:-1.9,holding:'handbill'})
    return sees(ops,her,dt) || ops.elapsed('sat',dt)>9
  },
  lines('sits',J('하나요. …앉았어요.','One light. …It’s sat down.'),S('군인은 안 앉네.','Soldiers don’t sit.'),J('다친 사람 아닐까요.','What if it’s somebody hurt?'),
    S('나가 보든지. 문은 내가 붙들고 있겠네.','Go and see, if you like. I’ll hold the gate.')),
  saved,
  (ops,dt)=>{
    // Going out into the dark is his to decide. The light won't wait all night.
    const her=ops.who('okbun'),t=ops.elapsed('go',dt)
    ops.aim(her,'A light','Go out to the light, or let it pass','')
    if(near(ops,her,4.6)) return true
    if(t>30) ops.chat('up',[J('…일어나려고 해요.','…It’s trying to get up.')])
    if(t<52 || near(ops,her,16)) return false
    ops.facts.passed=1
    her.still=null
    her.lantern=true
    ops.send(her,[[-50,-32],[-44,-20],[-40,40]],1.2)
    if(ops.who('printer')) ops.who('printer').still=null,ops.send(ops.who('printer'),[[-49,-33],[-43,-20],[-39,40]],1.2)
    return true
  },
  (ops,dt)=>{
    if(!ops.facts.passed) return true
    ops.aim(null,'','Watch the far road and count','')
    return ops.tell('passed',[J('…갔어요.','…It’s gone.'),S('누구였을지는 아침에 알겠지.','We’ll know in the morning who it was.')]) && ops.elapsed('passed',dt)>4
  },
  ops=>{
    if(ops.facts.passed) return true
    const her=ops.who('okbun')
    her.still.face='player'
    if(!ops.facts.back) ops.facts.back=1,returning(ops)
    return ops.tell('met',[O('한 발만 더 오면 이걸로 때려요.','One more step and I’ll hit you with this.'),J('…그게 뭔데요.','…What is it?'),O('활자 상자요. 무거워요.','A type case. It’s heavy.'),
      J('옥분 씨?','Ok-bun?'),O('…준서 씨? 그 준서 씨?','…Jun-seo? That Jun-seo?'),
      ...freed(ops)?[P('여기 띄어쓰기가 틀렸다.','The spacing’s wrong here.'),O('아버지, 얼어 죽어요.','Father, you’re freezing to death.'),P('얼어 죽어도 틀린 건 틀린 거야.','It’ll still be wrong when I’m dead.')]:[]])
  },
  ops=>{
    if(ops.facts.passed) return true
    const her=ops.who('okbun'),at=point(her.x+.75,her.d+.35)
    ops.game.deeds.add('metOkbun')
    ops.aim(at,'Hand press','Get them in out of the cold','')
    if(!ops.offer('lift',at,'Take the press on your back',{time:1,reach:2.4,height:.5})) return false
    ops.facts.lifted2=1
    ops.unprop('press')
    her.still=null
    ops.join('okbun')
    if(freed(ops)) ops.who('printer').still=null,ops.join('printer')
    ops.save()
    return ops.once('drop',[O('떨어뜨리면 죽어요.','Drop it and I’ll kill you.'),J('…이걸 지고 왔어요?','…You carried this here?'),O('굴려서요. 두 번 울었어요.','Rolled it. I only cried twice.')]) || true
  },
  (ops,dt)=>{
    if(ops.facts.passed) return true
    ops.carry({kind:'sack',color:0x3d3a37},.58)
    if(lights(ops,dt)) return false
    ops.aim(yard.gate,'Gate',freed(ops)?'Get them in out of the cold':'Get her in out of the cold','')
    if(!freed(ops)){
      const t=ops.elapsed('walk2',dt)
      if(t>2.5) ops.chat('ask',[O('준서 씨도 거기 있었다면서요. 우리 아버지 봤어요?','They say you were in that prison too. Did you see my father?')])
      if(ops.said('ask') && !ops.said('told') && !ops.game.queue.length && ops.offer('tell',ahead(ops),'Tell her',{reach:3,front:-1,time:.8})){
        ops.game.deeds.add('toldOkbun')
        ops.once('told',ops.game.deeds.has('printerLeft')?[J('봤어요. 담 밑에서… 못 데리고 나왔어요.','I saw him. At the wall. I didn’t get him out.'),J('옥분 씨한테 뭐라고 전하려다가, 됐다고 했어요.','He started to give me a message for you. Then he said never mind.'),
          O('…됐다고요.','…Never mind.'),O('…우리 아버지 맞네요. 평생 ‘됐다’예요.','…That’s him. His whole life it’s been “never mind”.')]:
          [J('봤어요. 문을 못 열었어요.','I saw him. I couldn’t get his door open.'),J('손을 다쳤어요. 활자는 다 외운다고 했고요.','His hands are hurt. He said he still knows all the type by heart.'),O('…외우겠죠. 남한테 안 맡겼으니까.','…He would. He never let anyone else pick the letters.')])
      }
    }
    if(!near(ops,yard.gate,2.6)) return false
    if(!freed(ops) && ops.said('ask') && !ops.said('told')) ops.once('untold',[O('…못 봤구나. 괜찮아요.','…You didn’t see him. That’s all right.')])
    return !ops.game.queue.length || near(ops,yard.fire,4)
  }
]
export const light={
  resume(ops){
    ops.game.kind=''
    if(distance(ops.p,wall)<1.2) ops.seat={...wall,eye:1.02}
  },
  update(ops,dt){
    hearth(ops,0)
    woodpile(ops)
    press(ops)
    return steps(ops,'light',calling,dt)
  },
  leave(ops){
    ops.carry(null,0)
    for(const key of ['okbun','printer']) ops.leave(key)
  }
}

// ---- Twelve: one house ----------------------------------------------------------------
const knot=point(-84.9,-19.2),page=point(-84.7,-20.8)
const goodbyes=[
  ops=>{
    const place=point(-86.3,-20.6)
    ops.aim(place,'Fire','Get the fire going again','Blow, and stop before the ash flies')
    if(ops.offer('blow',yard.fire,'Lift the mat and blow on the embers',{time:2,until:.45,reach:2.7,height:.4,kneel:.35})){
      ops.facts.doused=null
      ops.facts.ash=ops.spoiled?1:0
      ops.game.emit('breath',yard.fire)
      ops.seat={...place,eye:1.02,eyes:{...yard.fire,y:.35}}
      return true
    }
    return !ops.facts.doused && near(ops,place,1.4) && (ops.seat={...place,eye:1.02,eyes:{...yard.fire,y:.35}},true)
  },
  ops=>{
    const {facts}=ops,met=!facts.passed
    for(const [key,x,d,more] of [['lee',-88.2,-18.2,{face:yard.fire}],['mentor',-86.4,-16.4,{face:yard.fire}],['namil',-88.2,-19.9,{face:yard.fire}],
      ...met?[['okbun',-85,-17.2,{face:yard.fire,pose:'warm'}],['printer',-84.6,-18.3,{face:yard.fire}]]:[]]) if(ops.who(key) && !ops.said('sit'+key)){
      ops.once('sit'+key)
      ops.who(key).pose=null
      if(ops.who(key).d<-26) ops.send(ops.who(key),[[-86.5,-28.6],[-85.6,-23]],2)
      put(ops,key,x,d,{seated:true,...more})
    }
    if(met) ops.prop('press','press',-83.9,-22.6,{yaw:-1})
    return ops.tell('guests',[...met?[D('손님이 또 왔어? 사발 숨긴 거 도로 꺼내야겠네.','More guests? And I’d only just hidden the bowls.')]:[D('불 누가 껐냐. 꿈에서도 추웠어.','Who put the fire out? I was cold in my dream.')],
      ...facts.ash?[D('…나 지금 재 먹었다.','…I’ve just eaten ash.'),J('따뜻하지?','It’s warm, isn’t it?')]:[],
      ...facts.lip?[D('대장님, 입술이…','Sir, your lip…'),S('소한테 받혔네.','A cow did it.')]:[],
      ...facts.cat?[N('밤새 고양이가 울던데. 목이 단단히 쉬었더라.','There was a cat about last night. It had a shocking sore throat.'),S('…늙은 고양이겠지.','…An old one, I expect.')]:[]])
  },
  hush('settle',.6),
  ops=>{
    const man=ops.who('courier'),[spot]=arrive(ops.game,[point(-62,-31.4)],{min:14})
    Object.assign(man,{still:null,hidden:false,x:spot.x,d:spot.d})
    ops.send(man,[[-86.4,-31],[-86.4,-27.6],[-85.4,-22.4]],2)
    return true
  },
  lines('noodles',D('독립하면 국숫집 차릴 거야. 다시는 총 안 들어.','When we’re free I’ll open a noodle shop. Never carry a rifle again.'),J('국수 만들 줄 알아?','Do you know how to make noodles?'),
    D('네가 하잖아. 난 돈 세고.','That’s your job. I count the money.'),J('하하, 그럼 벌써 망했네.','Ha… We’re out of business already.')),
  hush('laugh',1),
  lines('laugh',S('처음 보네. 자네 웃는 거.','First time I’ve seen you laugh.')),
  hush('laugh2',1.4),
  ops=>{
    const man=ops.who('courier')
    ops.facts.dawn=.35
    ops.facts.night=.7
    if(man.path) return false
    put(ops,'courier',-85.4,-22.4,{face:'player'})
    return ops.tell('courier',[S('새벽에 고향으로 사람이 간다. 한 집만 들를 수 있대.','A courier leaves for home at dawn. He can only stop at one house.')])
  },
  ops=>{
    // What he puts in the man's hand is the address.
    ops.courier=true
    ops.seat=null
    ops.prop('cord','rope',knot.x,knot.d,{y:.02})
    ops.prop('sheet','letter',page.x,page.d,{y:.02,spec:{text:'박민재 박민재 박민재 박민재'}})
    ops.aim(ops.who('courier'),'Courier','Send word to one house','Father, or Min-jae’s mother')
    let to=null
    if(ops.offer('father',knot,'Tie Father’s knot for him to carry',{time:1,reach:1.9,height:.3})) to='father'
    if(ops.offer('minjae',page,'Give him one of Min-jae’s two pages',{time:1,reach:1.9,height:.3})) to='minjae'
    if(!to) return false
    ops.game.sendCourier(to)
    ops.courier=false
    ops.unprop(to==='father'?'cord':'sheet')
    ops.talk([to==='father'?J('이 매듭 보시면 아실 거예요.','When my father sees this knot, he’ll know.'):J('한 장은 제가 갖고 있을게요.','I’ll keep the other one.')])
    ops.save()
    return true
  },
  hush('sent',.8),
  ops=>{
    if(ops.facts.refused) return ops.tell('noLetter',[N('…그 동네면, 가게 하는 아주머니 있어. 별일 없나 보고만 와.','…If it’s that village, there’s a woman who keeps a shop. Just see that she’s all right.'),N('안부는 됐고.','No message.')])
    return ops.tell('dropped',[N('야. 가는 길이면 이것도. 누가 떨어뜨렸더라.','You. If you’re going that way, take this too. Somebody dropped it.'),says('Courier')('누구한테?','Who’s it for?'),
      N('장터에서 가게 하는 아주머니. 안경 잃어버렸다고 할 거야. 읽어 줘.','The woman who keeps the shop by the market. She’ll say she’s lost her glasses. Read it to her.')])
  },
  hush('knows',1.8),
  ops=>{
    const {deeds}=ops.game
    if(deeds.has('letterSoft')) return ops.tell('waiting',[J('…그분, 아직 기다리셔.','…She’s still waiting, you know.'),N('누가 물어봤냐.','Did I ask?')])
    if(deeds.has('letterTrue')) return ops.tell('told2',[J('…찾지 말란 말은 전했어.','…I read her the part where you said not to look for you.'),N('…잘했네.','…Good.')])
    return ops.tell('nobody2',[J('…나한테도 안경 잃어버렸다고 하셨어.','…She told me she’d lost her glasses too.'),N('원래 없어.','She never had any.')])
  },
  hush('out2',2),
  (ops,dt)=>{
    const man=ops.who('courier')
    if(ops.once('off')){
      man.still=null
      Object.assign(man,{leaving:true})
      ops.send(man,[[-86.4,-27.4],[-86.6,-31],[-60,-31.4],[-44,-20]],2.2)
    }
    ops.aim(null,'','Watch him as far as the turn','')
    return ops.elapsed('off',dt)>6
  }
]
export const parting={
  resume(ops){ops.game.kind=''},
  update(ops,dt){
    hearth(ops,3)
    return steps(ops,'parting',goodbyes,dt) && ops.cut('New Year, 1920')
  }
}
