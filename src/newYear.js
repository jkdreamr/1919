import {distance,point} from './field.js'
import {Hens} from './hens.js'
import {S,D,J,N,M,K,fire,west,ahead,face,hush,lines,near,put,saved,says,stage,steps} from './companyLife.js'

// New Year with the company: a notice to print, with one letter standing on
// its head, and three villages' worth of presents, of which three can run.
const O=says('Ok-bun'),P=says('Printer'),G=says('Grandmother')
const crate=point(3.8,16),bed=point(4.35,15.9)
const word=[...'버들골야학']
const block=i=>point(2.62+i*.23+(i>2?.1:0),15.72)
const freed=ops=>!!ops.who('printer')?.hp
const met=ops=>ops.game.deeds.has('metOkbun')

function table(ops){
  const flips=ops.facts.flips??=[0,0,1,0,0]
  ops.prop('press','press',bed.x,bed.d,{y:.9})
  word.forEach((text,i)=>ops.prop('type'+i,'slate',block(i).x,block(i).d,{y:.93+.004*i,yaw:flips[i]?Math.PI:0,scale:.62,spec:{text}}))
  for(let i=0;i<Math.min(8,ops.facts.sheets??0);i++) ops.prop('bill'+i,'handbill',3.05+.02*(i%3),16.3+.015*i,{y:.905+i*.004,yaw:.1*i,spec:{seed:i}})
}
// Ink, paper, and a bar that has to be let go at the right moment. An old
// screw never bites twice in the same place, so it has to be listened to.
const bites=[1.05,1.4,.9,1.55,1.15,.8,1.35]
const paper=bites.length
function sheet(ops,id){
  const {facts,game}=ops,job=facts.job??={at:0},bite=ops.bite=bites[(facts.used??0)%paper]
  if(!job.at){
    ops.aim(bed,'Hand press',facts.proof?'Print the notices':'Pull a proof',facts.proof?(facts.sheets??0)+' of 4 · '+(paper-(facts.used??1))+' sheets left':'Ink and paper, then the bar')
    if(ops.offer('ink',bed,'Ink it and lay a sheet on',{time:.5,reach:2.1,front:.3})) job.at=1,game.emit('paper',bed)
    return null
  }
  ops.aim(bed,'Hand press',facts.proof?'Print the notices':'Pull a proof','Three creaks and a bite. Let go when it bites')
  const full=ops.offer('pull',bed,'Pull the bar, let go when it bites',{time:2.5,reach:2.1,front:.3})
  const held=ops.holding==='pull'?ops.held:0
  for(const i of [0,1,2]) if(held>bite*(.25+.26*i) && !(job.creak>i)) job.creak=i+1,game.emit('creak',bed)
  if(held>bite && !job.bit) job.bit=1,game.emit('reload',bed)
  if(!held && !full && !(job.held>.12)) return null
  if(held){job.held=held; return null}
  const how=full||job.held>bite+.75?'black':job.held<bite-.06?'pale':'good'
  facts.job={at:0}
  facts.used=(facts.used??0)+1
  game.emit('paper',bed)
  return how
}
const printing=[
  ops=>{
    ops.once('hello',[...met(ops)?[O('책상으론 좀 낮네. 그래도 안 흔들려.','It’s low for a table. At least it doesn’t wobble.'),D('탄약 상자야.','It’s an ammunition crate.'),O('…비었죠?','…Empty, I hope?'),D('늘.','Always.')]:
      [O('저 남쪽 집에 불이 있던데요. 사람도 있고. 아무도 안 나오대요.','There was a house to the south with a fire. There were people. Nobody came out.'),J('…손은 괜찮아요?','…Are your fingers all right?'),
        O('여덟 개는요.','Eight of them are.'),D('탄약 상자라도 쓸래요? 비었어요.','You can have the ammunition crate. It’s empty.')],
      O('버들골에서 야학 연대요. 알림장 좀 찍어 달래서.','Willow Hollow’s opening a night school. They want notices.'),
      ...freed(ops)?[P('만세 찍던 활자로 시간표를 찍네.','This type used to print “Manse.” Now it’s printing a school timetable.')]:[O('만세만 찍다가 시간표는 처음이에요.','I’ve only ever printed “Manse.” Never a school timetable.')]])
    const how=sheet(ops,'proof')
    if(how) ops.facts.proof=1
    return !!how
  },
  (ops,dt)=>{
    ops.game.held={kind:'handbill',seed:3}
    return ops.elapsed('read',dt)>1.2
  },
  ops=>{
    ops.game.held=null
    const {flips,lostType}=ops.facts
    // What she threw at the patrol that night has turned out to be a letter.
    ops.once('misprint',[...lostType?[O('‘골’이 없었어요. 그날 밤 던진 게 그거였네요.','The “gol” was missing. That’s the one I threw, that night.'),D('그래서 내가 감자로 깎아 줬지.','So I carved her one out of a potato.')]:[],
      D('버들… 룬? 버들룬이 어디야?','Willow… Hollom? Where’s Willow Hollom?'),...freed(ops)?[P('한 놈이 거꾸로 서서 자네.','One of them’s asleep on its head.')]:[O('어디 하나가 거꾸로 섰는데. 아버지는 보지도 않고 찾았는데.','One’s in upside down. Father could find it without looking.')]])
    ops.aim(block(2),'Type','Find the letter that is standing on its head','')
    for(let i=0;i<word.length;i++) if(ops.offer('type'+i,block(i),'Turn this one round',{reach:1.75,front:.93,height:.95,cost:-ops.gaze(block(i),.93)*40})){
      flips[i]=flips[i]?0:1
      ops.game.emit('click')
      if(flips[i]) ops.talk([O('그건 멀쩡했는데요.','That one was fine.')])
    }
    return !flips.some(Boolean)
  },
  ops=>{
    ops.once('found',[...ops.facts.lostType?[D('감자는 글자를 배운 지 얼마 안 돼서.','It’s only been a letter since this morning.')]:[],freed(ops)?P('됐다. …간격은 내가 볼 테니.','That’s it. …I’ll see to the spacing.'):O('…됐다. 아버지 같으면 간격부터 트집 잡았을 거예요.','…There. Father would have started complaining about the spacing.')])
    ops.save()
    return true
  },
  ops=>{
    const {facts}=ops,{deeds}=ops.game
    if(!freed(ops) && !deeds.has('toldOkbun') && !ops.game.queue.length && !facts.job?.at && ops.offer('tell',ops.who('okbun'),'Tell her about her father',{time:.8,reach:2.6,cost:.4})){
      deeds.add('toldOkbun')
      ops.talk([J('감옥에서 봤어요. 옥분 씨 아버지.','I saw him in prison. Your father.'),J('문을 못 열었어요. 못 데리고 나왔어요.','I couldn’t get his door open. I couldn’t bring him out.'),O('…간격 얘기 하던가요?','…Did he go on about the spacing?'),
        J('활자는 다 외우고 있다고 했어요.','He said he knew every letter by heart.'),O('…네. 그 양반 맞네.','…Yes. That’s him.')])
    }
    const how=sheet(ops,'bill')
    if(how==='good') facts.sheets=(facts.sheets??0)+1
    if(how) ops.once(how,{good:[O('그거예요. 물릴 때 놓는 거.','That’s it. Let go when it bites.')],
      pale:[D('귀신이 찍었나. 아무것도 없는데.','Did a ghost print this? There’s nothing on it.')],
      black:[D('밤중이네. 글씨는 어디 갔어.','That’s the middle of the night. Where are the words?'),O('너무 오래 눌렀어요. 물리면 놓아요.','You leaned on it too long. When it bites, let go.')]}[how])
    if(facts.sheets===2) ops.chat('noodle',[D('밑에 ‘국수 없음’도 넣어 줘. 괜히 기대하면 안 되니까.','Put “No noodles” at the bottom. We don’t want to raise hopes.')])
    return facts.sheets>=4 || facts.used>=paper
  },
  ops=>ops.tell('enough',ops.facts.sheets>=4?[O('넉 장이면 온 마을이 봐요. 돌려 보니까.','Four will do the whole village. They pass them round.')]:
    [O('종이가 다 됐네. '+['한 장도 못 건졌네.','한 장이라도 어디야.','두 장이면 우물에 하나, 나무에 하나.','석 장이면 됐어요.'][ops.facts.sheets??0],
      'That’s the last of the paper. '+['Not one of them’s fit to hang.','One’s better than none.','Two. One for the well, one for the tree.','Three will have to do.'][ops.facts.sheets??0])])
]
const camp=ops=>({mentor:[-1.1,5,.4,{seated:true}],lee:[2.1,13.4,.6,{face:'player'}],namil:[-3.6,4.4,1.3,{seated:true}],rifle0:[-3,6.6,2.6,{seated:true}],rifle1:[.4,.4,-.9,{seated:true}],
  mansu:[34.6,31.6,west],deokjae:[35.4,34.2,west],okbun:[5.9,15.2,-1.5,{face:crate}],...freed(ops)?{printer:[1.35,15.7,1.3,{seated:true,face:crate}]}:{},gran:[38.4,33.8,west]})
export const press={
  enter(ops){
    Object.assign(ops.facts,{night:0,dawn:0,snow:1,snowing:.3,doused:null})
    ops.cast('gran','woman',38.4,33.8,{side:0,name:'Grandmother',seed:191,speed:2.45,elder:true})
    if(!ops.who('okbun')) ops.cast('okbun','woman',5.9,15.2,{side:0,seed:27,name:'Ok-bun',activity:null})
    ops.hitch({x:36.4,d:32,yaw:west,load:'sacks'})
    stage(ops,camp(ops),[3.7,14.1,.25,-.16])
  },
  resume(ops){ops.game.kind=''},
  update(ops,dt){
    table(ops)
    return steps(ops,'press',printing,dt)
  },
  leave(ops){ops.game.held=null}
}

// ---- Presents ------------------------------------------------------------------
const pen=point(-.6,17.5)
// One of them always wants to see what is drying on the crate.
const landing=point(2.35,16.5)
function nosy(ops,dt){
  const {facts,hens}=ops
  if(!(facts.sheets>0) || facts.trod>=2) return
  const bird=hens.left.find(b=>b.i===facts.nosy)
  if(!bird){
    if(ops.elapsed('nosy',dt)<4) return
    facts.time['hens:nosy']=0
    facts.nosy=hens.left.filter(b=>!b.fright && !b.feeding).sort((a,b)=>distance(a,landing)-distance(b,landing))[0]?.i
    return
  }
  bird.nosy=!bird.fright && !bird.feeding
  if(!bird.nosy){
    facts.nosy=null
    return
  }
  bird.rest=2
  bird.to=[landing.x,landing.d]
  if(distance(bird,landing)>.5) return
  facts.nosy=null
  bird.nosy=false
  bird.to=[pen.x,pen.d]
  facts.sheets--
  facts.trod=(facts.trod??0)+1
  ops.game.emit('paper',landing)
  ops.talk(facts.trod===1?[O('내 종이! 발자국 찍혔어!','My sheets! She’s left a footprint on it!'),D('도장이네. 감나무골 도장.','That’s a seal. Persimmon Hill’s official seal.')]:[O('저 닭 글자를 싫어해.','That hen has something against letters.')])
}
// 빚, for the top of a page.
const debt=[['S',210,34,210,132],['S',306,34,306,132],['D',210,82,306,82],['D',210,132,306,132],['S',384,24,384,148],['D',220,178,372,178],['S',296,180,268,216,214,250],['S',296,202,330,230,378,250]]
const arrival=[
  ops=>{
    ops.cart.go([[8,32],[2.1,29.5],[1.3,24],[1.1,19.6]],2.2)
    Object.assign(ops.who('mansu'),{beside:[-1.25,2.75],still:null})
    Object.assign(ops.who('deokjae'),{beside:[1.5,1.35],still:null})
    Object.assign(ops.who('gran'),{beside:[.3,-2.3],still:null})
    return true
  },
  (ops,dt)=>{
    ops.aim(ops.cart,'Man-su','See what Man-su is bringing','')
    if(ops.elapsed('coming',dt)>3) ops.chat('singing',[D('저 형 노래하는데. 좋은 거 싣고 온다.','He’s singing. It must be something good.')])
    return ops.cart.d<25 && near(ops,'deokjae',9)
  },
  lines('rice',M('버들골에서 쌀 두 섬! 설 쇠란다!','Two sacks of rice from Willow Hollow! For New Year, they said!'),K('감나무골은 닭이요! 세 마리! 보세요, 얘가 제일…','Hens from Persimmon Hill! Three of them! Look, this one’s the…')),
  ops=>{
    const boy=ops.who('deokjae')
    ops.facts.flock=Hens.loose(pen,[[boy.x+.9,boy.d-.5],[boy.x+.3,boy.d-1.2],[boy.x+1.2,boy.d+.4]])
    ops.hens=new Hens(ops,ops.facts.flock)
    ops.game.emit('street',boy,'cluck')
    ops.game.emit('wood',boy)
    boy.beside=null
    ops.send(boy,[[ops.cart.x-3.4,ops.cart.d-1.2]],2.4)
    ops.save()
    return true
  },
  ops=>ops.once('were',[K('…세 마리였어요.','…There were three.'),D('내가 잡는다!','I’ll get them!')]) || true,
  (ops,dt)=>{
    const {facts}=ops,{hens}=ops,lee=ops.who('lee'),boy=ops.who('deokjae'),t=ops.elapsed('chase',dt)
    facts.flock.penned=t<22
    if(!boy.path && !boy.still) put(ops,'deokjae',boy.x,boy.d,{face:'gran'})
    nosy(ops,dt)
    // She has walked a day to see a coat on somebody, hens or no hens.
    const gran=ops.who('gran')
    if(t>1 && ops.once('fit')){
      const {cart}=ops
      gran.beside=null
      ops.send(gran,[[cart.x-2.2,cart.d+1.6],[boy.x+.2,boy.d+1]],2.6)
    }
    if(ops.said('fit') && !gran.path && !gran.still) put(ops,'gran',gran.x,gran.d,{face:'deokjae'})
    if(t>1.6) ops.chat('coat',[G('팔 들어라.','Arms up.'),K('닭이 도망가는데요!','The hens are getting away!'),G('팔 들어라.','Arms up.'),K('소매가 긴데요.','The sleeves are too long.'),G('클 거다.','You’ll grow.'),K('저 다 컸어요.','I’m fully grown.'),G('누가 그러든.','Who told you that?')])
    ops.aim(hens.left[0]??ops.cart,'','Catch the hens before they are gone',hens.caught+' of 3 in the basket'+(facts.sheets>0?' · Keep them off the notices':''))
    ops.game.held='basket'
    // Dong-wook shows how it isn't done.
    if(t<7 && hens.left.length){
      const bird=hens.left[t<4?0:hens.left.length-1]
      if(ops.elapsed('turn',dt)>.5) facts.time['hens:turn']=0,ops.send(lee,[[bird.x,bird.d]],4.6)
    }else if(!facts.beaten){
      facts.beaten=1
      put(ops,'lee',lee.x,lee.d,{face:'player'})
      ops.talk([M('뛰지 마라. 닭은 뛰는 놈이 싫대.','Don’t run. Hens can’t stand a man who runs.'),D('…물렸어. 닭한테.','…It bit me. A hen bit me.')])
    }
    if(t>24) ops.chat('grain',[M('쌀 한 줌 뿌려 봐라. 저것들도 설이다.','Try a handful of rice. It’s their New Year too.')])
    if(!facts.handful && ops.offer('take',ops.cart,'Take a handful of rice',{reach:2.5,front:.2})) facts.handful=3,ops.game.emit('cloth')
    else if(facts.handful && ops.offer('scatter',ahead(ops,1.6),'Scatter some rice',{reach:3,front:-1,cost:2})){
      facts.handful--
      hens.scatter(ahead(ops,1.6))
      ops.game.emit('soil',ahead(ops,1.6))
      ops.chat('first',[S('닭이 우리보다 먼저 먹는군.','The hens are eating before we do.')])
    }
    for(const b of hens.left) if(!b.fright && ops.offer('hen'+b.i,b,'Pick her up',{reach:1.6,front:.4,height:.3,cost:-1})){
      b.caught=1
      ops.game.emit('street',b,'cluck')
      ops.save()
    }
    if(t>75 && hens.left.length) for(const b of hens.left) if(!near(ops,b,t>100?0:4)) b.gone=1
    return !hens.left.length
  },
  ops=>{
    ops.game.held=null
    const n=ops.hens.caught
    ops.facts.hensKept=n
    if(n===3) ops.game.deeds.add('threeHens')
    return ops.tell('names',n===3?[K('이름도 지었어요.','I’ve given them names.'),D('…뭐라고.','…What names?'),K('점심, 저녁, 내일 아침.','Lunch, Supper and Breakfast.')]:
      n?[K('…'+['','한','두'][n]+' 마리네.','…'+['','One','Two'][n]+'.'),S('세 마리 받았다고 적게. 준 사람은 셋을 줬네.','Write down three. Three is what they gave.')]:[K('…깃털은 세 개 있어요.','…I’ve got three feathers.'),S('세 마리 받았다고 적게. 준 사람은 셋을 줬네.','Write down three. Three is what they gave.')])
  },
  ops=>{
    const him=ops.who('mentor')
    if(ops.once('up')){
      put(ops,'mentor',-1.1,5,{seated:true,face:'player',holding:'roster'})
      put(ops,'lee',.3,3.4,{seated:true,face:fire})
      if(ops.who('gran').still) face(ops,'gran')
      ops.talk([G('샘골에서 솜옷 네 벌이다. 간장도 한 단지. 뚜껑 열 때마다 절해라.','Four padded coats from Spring Hollow. And a jar of soy sauce. Bow whenever you lift the lid.'),
        ...near(ops,'gran',6)?[G('…너는 설거지 많이 한 손이구나.','…You’ve washed a lot of dishes with those hands.'),J('…좀요.','…A few.')]:[]])
    }
    ops.aim(him,'Seong-ho','Write down who gave what','')
    return ops.offer('book',him,'Take the book',{reach:2.4})
  },
  ops=>{
    ops.game.held={kind:'roster',names:['버들골 쌀 두 섬','감나무골 닭 세 마리','샘골 솜옷 네 벌','간장 한 단지']}
    return ops.tell('debt',[S('준 사람은 내가 적었네. 맨 위에는 자네가 ‘빚’이라고 쓰게.','I’ve put down who gave what. You write the heading. “Debt”.')])
  },
  ops=>{
    ops.once('owed',[J('이런 것도 적어요?','You write this down too?'),S('빚이니까. 누구한테 졌는지는 알아야지.','It’s a debt. We ought to know whom we owe.')])
    return ops.write('빚  ·  A debt',debt,'Write “Debt” at the top of the page',{paper:true})
  },
  ops=>ops.tell('reads',[N('그런 거 적어 뒀다가 누가 보면요.','And if somebody else reads it?'),S('누가 보겠나.','Who would?')]),
  hush('who',1.8),
  ops=>{
    ops.game.held=null
    return ops.tell('soup',[D('떡국은 내가 끓였으니까, 빚진 아침밥은 갚은 거다.','I made the New Year soup. So that’s the breakfast I owed you.'),J('네가 끓였어?','You made it?'),D('…저었지.','…I stirred it.')])
  },
  hush('soup',1)
]
export const hens={
  resume(ops){
    ops.game.kind=''
    if(ops.facts.flock) ops.hens=new Hens(ops,ops.facts.flock)
  },
  update(ops,dt){
    table(ops)
    if(ops.facts.flock) (ops.hens??=new Hens(ops,ops.facts.flock)).update(dt,[ops.who('lee')])
    return steps(ops,'hens',arrival,dt) && ops.cut('Spring 1920')
  },
  leave(ops){ops.hens=null;ops.game.held=null}
}
