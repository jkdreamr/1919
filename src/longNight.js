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
    return ops.tell('out',[N('갔냐?','Are they gone?')])
  },
  ops=>{
    const him=ops.who('namil')
    ops.aim(him,'Nam-il','Bind Nam-il’s ankle','Twice around, and stop before it is too tight')
    if(!ops.offer('wind',him,'Wind the cloth round, twice',{time:2.2,until:.5,reach:2.6,height:.6})) return false
    if(ops.spoiled){
      ops.facts.tight=1
      ops.game.emit('hurt',him)
      ops.talk([N('아야! 너무 조였어!','Ow! That’s too tight!')])
    }
    return true
  },
  lines('taught',J('두 번 감고…','Twice around…')),
  ops=>{
    const him=ops.who('namil')
    ops.aim(him,'Nam-il','Bind Nam-il’s ankle','Once toward you')
    return ops.offer('pull',him,'Pull it once toward you',{hands:'tie',time:.8,reach:2.3,height:.6})
  },
  ops=>{
    Object.assign(ops.who('namil'),{pose:null,wound:0})
    return ops.tell('gates',[N('됐다. 난 원래 빨리 나아.','That’ll do. I always heal fast.')])
  },
  hush('after',.8),
  ops=>ops.tell('brother',ops.facts.caught?[D('…하나였어. 그거 하나 때문에.','…It was one thing. All that, because we missed one thing.'),S('다음엔 하나도 안 남기면 되네.','Next time we leave nothing out.')]:
    []),
  ops=>{
    const him=ops.who('mentor')
    if(ops.once('sits in')) put(ops,'mentor',-86.9,-20.4,{face:'player'})
    ops.aim(him,'Seong-ho','Hear what Seong-ho wants to do','')
    return !him.path && near(ops,him,5) && ops.tell('porridge',ops.facts.taken?[S('이 집 주인 이름을 아나?','The man who lived here. Do you know his name?'),N('…못 물어봤어요.','…I never asked.'),
      S('우리를 숨겨 준 값을 그 사람이 치렀네. 이름은 알아내야 하네.','He’s the one who paid for hiding us. We must find out his name.'),
      S('놈들이 돌아올지 몰라. 오늘 밤은 여기서 망을 보세.','They may come back. We’ll keep watch here tonight.')]:
      [elder(ops,['쌀은 가져갔고 죽은 남았소. 앉으시오.','They took the rice and left the porridge. Sit down.'],['쌀은 가져갔어도 죽은 남았네. 앉게.','They took the rice, but there’s porridge left. Sit down.']),
        S('면목 없습니다. 저희를 숨겨 주시다가 쌀까지 뺏기셨습니다.','I’m sorry. You lost your rice because you hid one of us.'),
        S('놈들이 돌아올지 모릅니다. 오늘 밤은 저희가 망을 보겠습니다.','They may come back. We’ll keep watch here tonight.')])
  }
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
  },
  // In his own clothes again.
  leave(ops){ops.who('lee').activity=null}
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
const settled=(ops,then='Watch the road for soldiers')=>{
  if(ops.seat) return true
  ops.aim(wall,'Seong-ho','Get back behind the woodpile','')
  if(!near(ops,wall,1.3)) return false
  ops.seat={...wall,eye:1.02,firm:ops.game.clock+.8}
  ops.aim(null,'',then,'')
  return true
}
const walkers=ops=>['lamp0','lamp1','lamp2'].map(key=>ops.who(key))
const watching=[
  lines('rule',S('등불이 보이거든 세어 보게. 하나면 사람이고, 셋이면 군대야.','If you see lights, count them. One is a person. Three is an army.')),
  (ops,dt)=>{
    const man=ops.who('cow')
    ops.aim(null,'','Watch the road for soldiers','Look at a light until you are sure')
    if(ops.once('cow')){
      man.lantern=true
      ops.send(man,[[-44.5,-31],[-43.5,-4],[-40,22]],1.25)
    }
    return sees(ops,man,dt) || ops.elapsed('cow',dt)>24
  },
  lines('one',J('…하나.','…One.'),S('소 찾는 영감이네. 사흘째야.','Old fellow looking for his cow. Third night running.')),
  ops=>{
    const him=ops.who('namil')
    if(ops.once('hop')){
      him.still=null
      ops.send(him,[[-87.4,-24.6],[-86.4,-28],[-86.2,-30.6]],1.35)
    }
    if(him.path) return false
    if(!him.still) put(ops,'namil',-86.2,-30.6,{seated:true,yaw:1.5})
    return true
  },
  ops=>ops.tell('loud',ops.facts.tight?[S('자라니까.','I told you to sleep.'),N('누가 발을 조청 단지처럼 묶어 놔서요.','Somebody tied my foot up like a jar of honey.')]:[]),
  hush('loud',.7),
  lines('fellow',N('야. 너 글 쓸 줄 알지. ‘어머니’는 어떻게 쓰냐?','You can write. How do you write “Mother”?'),J('어머니한테 편지하려고요?','Do you want to write to her?'),
    N('…그냥 물어보는 거야.','…I’m only asking.')),
  (ops,dt)=>{
    const at=point(-85.7,-31)
    ops.aim(at,'Snow','Show Nam-il how to write “Mother”','')
    ops.prop('stroke','stick',at.x+.3,at.d,{yaw:.7})
    if(ops.facts.snowed) return true
    if(ops.offer('snow',at,'Write it in the snow',{reach:2.6,front:.1,height:.3})) ops.facts.snowed=1
    // Nobody makes him. The moment passes, and he was only asking.
    if(ops.elapsed('asked',dt)>45){
      ops.facts.refused=1
      return true
    }
    return false
  },
  ops=>ops.facts.refused || ops.write('어머니',names.mother,'Write “Mother” in the snow',{paper:true}),
  ops=>ops.facts.refused?ops.tell('never',[N('…됐어. 다음에 배우지, 뭐.','…Forget it. Some other time.')]):
    (ops.game.deeds.add('namilWrote'),ops.tell('long',[N('…생각보다 기네.','…It’s longer than I thought.')])),
  hush('trace',1.6),
  ops=>ops.facts.refused || ops.tell('missed',[J('획 하나 빠졌어요.','You’ve missed a stroke.'),N('…알아보실 거야.','…She’ll know what it means.')]),
  saved,
  hush('quiet',.6),
  (ops,dt)=>{
    const men=walkers(ops),lead=men[0]
    if(ops.once('patrol')) for(const [i,a] of men.entries()){
      a.lantern=true
      ops.send(a,[[-44,-33-i*.2]],1.3)
    }
    const seen=men.filter(a=>sees(ops,a,dt)).length
    ops.aim(null,'','Watch the road for soldiers','')
    if(seen===3 || ops.elapsed('three',dt)>13) return true
    return lead.d>-37
  },
  (ops,dt)=>{
    const {facts}=ops,men=walkers(ops)
    ops.once('fire',[J('하나… 둘… 셋.','One… two… three.'),S('군인들이네. 불을 덮게.','Soldiers. Cover the fire.')])
    if(facts.doused && !facts.close) settled(ops,'Watch the road for soldiers')
    else ops.aim(yard.fire,'Fire','Cover the fire before they see it','They are nearly at the turn')
    ops.prop('wetmat','slack',yard.fire.x+.9,yard.fire.d-.5)
    if(!facts.doused && ops.offer('douse',yard.fire,'Throw the wet mat over the fire',{time:.9,reach:2.6,height:.4})){
      facts.doused=[yard.fire.x,yard.fire.d]
      ops.game.emit('soil',yard.fire)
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
    }
    return !!facts.turned && (!facts.close || !men[0].path)
  },
  (ops,dt,input)=>{
    // Smoke stays in the air when the fire is out. One of them comes to look,
    // with a lantern, as far as the woodpile.
    const {facts,p,game}=ops,men=walkers(ops),man=men[2]
    if(facts.close || facts.looked) return true
    if(ops.once('smell')){
      ops.talk([C('…煙の匂いがするな。見てくる。','…I can smell smoke. I’ll take a look.')])
      ops.send(man,[[-60,-31.6],[-73,-31.8]],2.3)
    }
    const low=!!input?.crouch,near=distance(man,p)
    if(!ops.seat && distance(p,wall)>1.3){
      if(!settled(ops,'Get your head down')) return false
    }else ops.seat={...wall,eye:low?.5:1.02}
    if(man.path && near>24){
      ops.aim(null,'','Watch the road for soldiers','')
      return false
    }
    if(ops.once('down')) ops.talk([S('…숙이게.','…Get down.')])
    ops.aim(null,'','Get your head down','C to keep low')
    if(!man.path){
      // He holds the lantern up, and looks from one end of the yard to the other.
      const t=ops.elapsed('look',dt)
      man.yaw=bearing(man,p)+.75*Math.cos(t*.85)
    }
    facts.shown=clamp((facts.shown??0)+(low?-dt*.7:dt/({story:3.4,resistance:2.1,veteran:1.4}[game.difficulty]??2.1)),0,1)
    man.notice=facts.shown
    if(facts.shown>=1){
      facts.close=1
      man.notice=0
      man.halted=0
      ops.talk([C('おい！ そこに誰かいるぞ！','Hey! There’s somebody there!')])
      for(const [i,a] of men.entries()) ops.send(a,[[-60,-31.4-i%2],[-78.6+i*1.7,-31.6+i%2*.9]],2.6)
      return false
    }
    if(ops.elapsed('look')<7.4) return false
    facts.looked=1
    man.notice=0
    // He has business of his own first, and does it without a light.
    man.lantern=false
    ops.talk([C('…何もない。','…Nothing.')])
    ops.send(man,[[-62,-33],[-57,-33.4]],1.8)
    return true
  },
  // Whoever showed himself has them all at the woodpile.
  ops=>!ops.facts.close || !walkers(ops)[0].path,
  (ops,dt)=>{
    // Too late for the fire. Somebody has to be the reason for it.
    const {facts}=ops,men=walkers(ops),him=ops.who('mentor')
    if(!facts.close) return true
    ops.aim(null,'','Stay where you are','')
    if(ops.once('out')) ops.send(him,[round,[-80.6,-32]],1.5)
    if(!him.path && !him.still) put(ops,'mentor',him.x,him.d,{face:men[0]})
    return ops.tell('cowman',[S('이보시오들. 소 못 봤소?','You there. Have you seen a cow?'),C('…帰れ、じじい。火を消せ。','…Go home, old man. And put that fire out.')])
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
    return ops.elapsed('butt',dt)>4 && ops.tell('nocow',[S('…괜찮네. 갔으면 됐어.','…I’m all right. They’re going.')])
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
    ops.cast('cow','man',-44.5,-47,{side:0,hidden:false,seed:23,elder:true,far:90,still:null})
    for(const [i,d] of [-62,-65,-68].entries()) ops.cast('lamp'+i,'enemy',-44,d,{side:-1,unit:'lamps',staged:true,calm:true,far:90,yaw:0})
    ops.cast('okbun','woman',-46,-44,{side:0,hidden:false,seed:27,far:90,name:'Ok-bun',still:null})
    if(freed(ops)) ops.cast('printer','man',-44.6,-45,{side:0,hidden:false,seed:33,name:'Printer',still:null})
    ops.cast('courier','man',-30,-31,{side:0,hidden:true,seed:52,name:'Courier'})
    ops.game.kind=''
  },
  resume(ops){
    ops.game.kind=''
    ops.seat={...wall,eye:1.02}
  },
  update(ops,dt,input){
    hearth(ops,0)
    woodpile(ops)
    return steps(ops,'watch',watching,dt,input)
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
  [S('정미년에 일본이 우리 군대를 해산했네. 나는 장교였어.','In 1907 Japan broke up our army. I was an officer.')],
  [S('총소리가 나니까 부하 하나가 문은 자기가 붙들고 있겠다고 하더군.','When the shooting started, one of my men said he’d hold the gate for me.')],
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
  if(w.t>back+(w.turns?2.6:3.5)) w.t=0,w.turns=(w.turns??0)+1
  const looking=w.t>back
  const yaw=looking?bearing(man,p):1.2
  man.yaw+=clamp(Math.atan2(Math.sin(yaw-man.yaw),Math.cos(yaw-man.yaw)),-dt*2.6,dt*2.6)
  const low=!!input?.crouch
  ops.seat={...wall,eye:low?.5:1.02}
  ops.hush=looking
  const off=Math.abs(Math.atan2(Math.sin(bearing(p,man)-p.yaw),Math.cos(bearing(p,man)-p.yaw)))
  if(looking){
    ops.aim(null,'','Get your head down','C to keep low')
    // The first time there is a line to read before there is a key to press.
    w.alarm=clamp(w.alarm+(low || w.t<back+(w.turns?.7:1.7)?-dt*.5:dt*.8*hard),0,1)
    w.seen=0
  }else{
    ops.aim(null,'','Tell Seong-ho when the soldier turns his back','Look over the woodpile at the soldier')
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
    ops.talk(facts.cat>1?[S('야옹.','Miaow.')]:[C('誰だ？','Who’s there?'),S('야옹.','Miaow.'),C('…猫か。','…A cat.')])
    return false
  }
  if(game.queue.length || looking) return false
  if(w.part===told.length) return true
  if(w.seen<.45) return false
  ops.talk(told[w.part++])
  w.seen=0
  return false
}
// She is on the road before anybody looks up from the page.
function coming(ops){
  if(ops.facts.coming) return
  ops.facts.coming=1
  ops.who('okbun').lantern=true
  ops.send(ops.who('okbun'),[[-50,-32],[rest0.x,rest0.d]],2.3)
  if(freed(ops)) ops.send(ops.who('printer'),[[-48.6,-32.6],[rest0.x+1.4,rest0.d-.5]],2.2)
}
const envelopes=[
  hush('gone2',.5),
  ops=>settled(ops,'Watch the road for soldiers'),
  ops=>{
    const him=ops.who('mentor')
    if(!him.path && him.holding!=='letter') put(ops,'mentor',beside.x,beside.d,{seated:true,yaw:half,holding:'letter'})
    ops.aim(null,'','Watch the road for soldiers','')
    return ops.tell('year',[S('셋이 왔는데 둘만 갔네. 하나가 남았어.','Three came, and only two have gone. One is still here.')])
  },
  (ops,dt)=>{
    const man=third(ops)
    if(ops.once('smoke')) ops.send(man,[[-57,-33],[smoking.x,smoking.d]],2.1)
    ops.aim(null,'','Find the third soldier','He has put his light out')
    const found=sees(ops,man,dt)
    return !man.path && (found || ops.elapsed('third',dt)>16)
  },
  lines('spark',J('저기요. 담뱃불.','There. A cigarette.'),S('손이 떨리는군. 저자 말고 내 얘기를 듣게.','Your hands are shaking. Don’t watch him. Listen to me.')),
  whispers,
  ops=>{
    const man=third(ops)
    ops.hush=false
    man.notice=0
    if(ops.once('called')){
      ops.talk([C('おい、置いていくぞ！','Oi! We’re going without you!')])
      ops.send(man,[[-57,-32.6],[-44,-31],[-43.4,-4],[-41,30]],3.4)
    }
    ops.aim(null,'','Make sure the last soldier goes','Look at him until you are sure')
    return !ops.game.queue.length && (distance(man,ops.p)>30 || man.hidden)
  },
  lines('right',J('셋. 이제 다 갔어요.','Three. That’s all of them.'),S('그날부터 나는 늘 세네. 하나도 두고 가지 않으려고.','Since that day I always count, so that nobody is left behind.')),
  // Now that nobody is left to see it, there can be a light.
  ops=>{
    if(ops.facts.lamp) return true
    ops.facts.lamp=1
    ops.game.emit('breath',point(beside.x-.12,beside.d-.62))
    return true
  },
  ops=>settled(ops,'Sit down with Seong-ho'),
  hush('mine0',1),
  lines('mine',J('저도 친구를 두고 왔어요. 감옥에요.','I left a friend behind too. In the prison.')),
  hush('mine',1.8),
  ops=>ops.tell('packet',[...lit(ops) && teacher(ops)?[says('Schoolmaster')('민재 말이지. 책상 앞에 앉혀 놓고 이름을 대라고 하더군.','You mean Min-jae. They sat him at a desk and told him to write down names.')]:[],
    S('자네는 잘 때도 그 봉투를 안고 자더군.','You sleep with that packet in your arms.'),J('…민재 겁니다.','…It’s Min-jae’s.')]),
  (ops,dt)=>{
    ops.game.held={kind:'packet',name:'박민재'}
    ops.aim(null,'','Open Min-jae’s packet','')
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
  lines('look',S('여기 보게. 박민재, 박민재… 두 장 다 자기 이름만 썼어.','Look here. Park Min-jae, Park Min-jae… Two pages, and all he wrote was his own name.')),
  hush('look',1.2),
  lines('three',J('…아무도 안 불었네요.','…He didn’t give them anybody.')),
  hush('nobody',1.6),
  (ops,dt)=>{
    if(ops.elapsed('fold',dt)<1) return false
    if(!ops.offer('fold',ahead(ops),'Fold the pages again',{time:.8,reach:3,front:-1}) && ops.elapsed('fold')<12) return false
    ops.game.held={kind:'packet',name:'박민재'}
    ops.game.emit('paper')
    return true
  },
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
    coming(ops)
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
    if(!home(ops)) ops.talk([O('갔어요.','They’ve gone.')])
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
  if(facts.glimpse<1) return true
  facts.glimpse=0
  if(ops.once('thrown')){
    // She has nothing to throw but what she has carried over a mountain.
    facts.lostType=1
    ops.game.emit('impact-stone',point(-50,-46))
    for(const a of men) a.yaw=-2.6
    ops.talk([C('おい、何か動いたぞ。','Hey. Something moved.'),O('엎드려요!','Get down!'),C('…兎だ。行くぞ。','…A hare. Come on.'),O('활자 하나를 던졌어요. 딴 데를 보게.','I threw a piece of type, so they’d look the other way.')],true)
  }
  return true
}
const calling=[
  (ops,dt)=>{
    const her=ops.who('okbun')
    coming(ops)
    ops.aim(null,'','Watch the road for soldiers','')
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
    ops.aim(null,'','Watch the road for soldiers','')
    return ops.tell('passed',[J('…갔어요.','…It’s gone.'),S('누구였을지는 아침에 알겠지.','We’ll know in the morning who it was.')]) && ops.elapsed('passed',dt)>4
  },
  ops=>{
    if(ops.facts.passed) return true
    const her=ops.who('okbun')
    her.still.face='player'
    if(!ops.facts.back) ops.facts.back=1,returning(ops)
    return ops.tell('met',[O('한 발만 더 오면 이걸로 때려요.','One more step and I’ll hit you with this.'),J('옥분 씨? 인쇄소 옥분 씨?','Ok-bun? From the print shop?'),O('…준서 씨?','…Jun-seo?'),
      ...freed(ops)?[P('준서구나. 감옥에서 꺼내 주더니, 여기서 또 만나네.','Jun-seo. You got me out of that prison, and here you are again.')]:[],
      O('인쇄기를 끌고 왔어요. 여기서도 찍어야 하니까요.','I’ve brought the press. We’ll go on printing over here.')])
  },
  ops=>{
    if(ops.facts.passed) return true
    const her=ops.who('okbun'),at=point(her.x+.75,her.d+.35)
    ops.game.deeds.add('metOkbun')
    ops.aim(at,'Hand press',freed(ops)?'Get them in out of the cold':'Get her in out of the cold','')
    if(!ops.offer('lift',at,'Take the press on your back',{time:1,reach:2.4,height:.5})) return false
    ops.facts.lifted2=1
    ops.unprop('press')
    her.still=null
    ops.join('okbun')
    if(freed(ops)) ops.who('printer').still=null,ops.join('printer')
    ops.save()
    return ops.once('drop',[O('떨어뜨리면 죽어요.','Drop it and I’ll kill you.')]) || true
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
          O('…우리 아버지 맞네요. 평생 ‘됐다’예요.','…That’s him. His whole life it’s been “never mind”.')]:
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
    ops.aim(place,'Fire','Light the fire again','Blow, and stop before the ash flies')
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
    return ops.tell('guests',[...facts.lip?[D('대장님, 입술이…','Sir, your lip…'),S('별거 아니네.','It’s nothing.')]:[],
      ...facts.cat?[N('밤새 고양이가 울던데. 목이 단단히 쉬었더라.','There was a cat about last night. It had a shocking sore throat.')]:[]])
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
  hush('laugh',2),
  ops=>{
    const man=ops.who('courier')
    ops.facts.dawn=.35
    ops.facts.night=.7
    if(man.path) return false
    put(ops,'courier',-85.4,-22.4,{face:'player'})
    return ops.tell('courier',[S('새벽에 고향 쪽으로 가는 사람이 있네. 한 마을만 들를 수 있다는군.','A courier leaves for home at dawn. He can only stop in one village.')])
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
    if(ops.facts.refused) return ops.tell('noLetter',[N('…장터 가겟집이 우리 어머니 가게야. 별일 없나 보고만 와.','…The village shop is my mother’s. Just see that she’s all right.')])
    return ops.tell('dropped',[N('가는 길이면 이것도 전해 줘. 장터 가겟집, 우리 어머니한테.','If you’re going that way, take this too. It’s for my mother, at the village shop.'),
      N('소리 내서 읽어 드리라고 해. …글을 모르셔.','Ask him to read it out loud to her. …She can’t read.')])
  },
  hush('out2',2),
  (ops,dt)=>{
    const man=ops.who('courier')
    if(ops.once('off')){
      man.still=null
      Object.assign(man,{leaving:true})
      ops.send(man,[[-86.4,-27.4],[-86.6,-31],[-60,-31.4],[-44,-20]],2.2)
    }
    ops.aim(null,'','See the courier off','')
    return ops.elapsed('off',dt)>6
  }
]
export const parting={
  resume(ops){ops.game.kind=''},
  update(ops,dt){
    hearth(ops,3)
    return steps(ops,'parting',goodbyes,dt)
  }
}
