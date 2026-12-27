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
// Ink, paper, and a bar that has to be let go at the right moment.
const creaks=[.3,.62,.94]
function sheet(ops,id,dt){
  const {facts,game}=ops,job=facts.job??={at:0}
  if(job.at===0){
    ops.aim(bed,'Hand press',facts.proof?'Print the notices':'Pull a proof',facts.proof?(facts.sheets??0)+' of 4 · '+(8-(facts.used??1))+' sheets left':'Ink, paper, then the bar')
    if(ops.offer('ink',bed,'Ink the type',{time:.45,reach:2.1,front:.3})) job.at=1,game.emit('soil',bed)
  }else if(job.at===1){
    if(ops.offer('lay',bed,'Lay a sheet on it',{reach:2.1,front:.3})) job.at=2,game.emit('paper',bed)
  }else{
    // The screw creaks three times and then it bites. That is when.
    const full=ops.offer('pull',bed,'Pull the bar, let go when it bites',{time:2.3,reach:2.1,front:.3})
    const held=ops.holding==='pull'?ops.held:0
    for(const [i,at] of creaks.entries()) if(held>at && !(job.creak>i)) job.creak=i+1,game.emit('wood',bed)
    if(held>1.18 && !job.bit) job.bit=1,game.emit('reload',bed)
    if(!held && !full && !(job.held>.12)) return null
    if(held){job.held=held; return null}
    const how=full||job.held>1.95?'black':job.held<1.1?'pale':'good'
    facts.job={at:0}
    facts.used=(facts.used??0)+1
    game.emit('paper',bed)
    return how
  }
  return null
}
const printing=[
  ops=>ops.tell('hello',met(ops)?[O('책상으론 좀 낮네. 그래도 안 흔들려.','It’s low for a table. At least it doesn’t wobble.'),D('탄약 상자야.','It’s an ammunition crate.'),O('…비었죠?','…Empty, I hope?'),D('늘.','Always.')]:
    [O('저 남쪽 집에 불이 있던데요. 사람도 있고. 아무도 안 나오대요.','There was a house to the south with a fire. There were people. Nobody came out.'),J('…손은 괜찮아요?','…Are your fingers all right?'),
      O('여덟 개는요.','Eight of them are.'),D('탄약 상자라도 쓸래요? 비었어요.','You can have the ammunition crate. It’s empty.')]),
  ops=>ops.tell('school',[O('버들골에서 야학 연대요. 알림장 좀 찍어 달래서.','Willow Hollow’s opening a night school. They want notices.'),
    ...freed(ops)?[P('만세 찍던 활자로 시간표를 찍네.','This type used to print “Manse.” Now it’s printing a school timetable.')]:[O('만세만 찍다가 시간표는 처음이에요.','I’ve only ever printed “Manse.” Never a school timetable.')]]),
  (ops,dt)=>{
    const how=sheet(ops,'proof',dt)
    if(how) ops.facts.proof=1
    return !!how
  },
  (ops,dt)=>{
    ops.game.held={kind:'handbill',seed:3}
    return ops.elapsed('read',dt)>1.6
  },
  ops=>ops.tell('misprint',[D('버들… 룬? 버들룬이 어디야?','Willow… Hollom? Where’s Willow Hollom?'),...freed(ops)?[P('한 놈이 거꾸로 서서 자네.','One of them’s asleep on its head.')]:[O('어디 하나가 거꾸로 섰는데. 아버지는 보지도 않고 찾았는데.','One’s in upside down. Father could find it without looking.')]]),
  ops=>{
    ops.game.held=null
    const {flips}=ops.facts
    ops.aim(block(2),'Type','Find the letter that is standing on its head','')
    for(let i=0;i<word.length;i++) if(ops.offer('type'+i,block(i),'Turn this one round',{reach:1.75,front:.93,height:.95,cost:-ops.gaze(block(i),.93)*40})){
      flips[i]=flips[i]?0:1
      ops.game.emit('click')
      if(flips[i]) ops.talk([O('그건 멀쩡했는데요.','That one was fine.')])
    }
    return !flips.some(Boolean)
  },
  ops=>ops.tell('found',[freed(ops)?P('됐다. …간격은 내가 볼 테니.','That’s it. …I’ll see to the spacing.'):O('…됐다. 아버지 같으면 간격부터 트집 잡았을 거예요.','…There. Father would have started complaining about the spacing.')]),
  saved,
  (ops,dt)=>{
    const {facts}=ops,{deeds}=ops.game
    if(!freed(ops) && !deeds.has('toldOkbun') && !ops.game.queue.length && facts.job?.at===0 && ops.offer('tell',ops.who('okbun'),'Tell her about her father',{time:.8,reach:2.6,cost:.4})){
      deeds.add('toldOkbun')
      ops.talk([J('감옥에서 봤어요. 옥분 씨 아버지.','I saw him in prison. Your father.'),J('문을 못 열었어요. 못 데리고 나왔어요.','I couldn’t get his door open. I couldn’t bring him out.'),O('…간격 얘기 하던가요?','…Did he go on about the spacing?'),
        J('활자는 다 외우고 있다고 했어요.','He said he knew every letter by heart.'),O('…네. 그 양반 맞네.','…Yes. That’s him.')])
    }
    const how=sheet(ops,'bill',dt)
    if(how==='good') facts.sheets=(facts.sheets??0)+1
    if(how) ops.once(how,{good:[O('그거예요. 물릴 때 놓는 거.','That’s it. Let go when it bites.')],
      pale:[D('귀신이 찍었나. 아무것도 없는데.','Did a ghost print this? There’s nothing on it.')],
      black:[D('밤중이네. 글씨는 어디 갔어.','That’s the middle of the night. Where are the words?'),O('너무 오래 눌렀어요. 물리면 놓아요.','You leaned on it too long. When it bites, let go.')]}[how])
    if(facts.sheets===2) ops.chat('noodle',[D('밑에 ‘국수 없음’도 넣어 줘. 괜히 기대하면 안 되니까.','Put “No noodles” at the bottom. We don’t want to raise hopes.')])
    return facts.sheets>=4 || facts.used>=8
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
const arrival=[
  ops=>{
    ops.cart.go([[8,32],[1.4,29.5],[.6,24],[.4,19.6]],2.2)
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
    ops.game.emit('street',boy,'cluck')
    ops.game.emit('wood',boy)
    boy.beside=null
    ops.send(boy,[[ops.cart.x-3.4,ops.cart.d-1.2]],2.4)
    ops.save()
    return true
  },
  lines('were',K('…세 마리였어요.','…There were three.'),D('내가 잡는다!','I’ll get them!')),
  (ops,dt)=>{
    const {facts}=ops,{hens}=ops,lee=ops.who('lee'),boy=ops.who('deokjae'),t=ops.elapsed('chase',dt)
    if(!boy.path && !boy.still) put(ops,'deokjae',boy.x,boy.d,{face:'player'})
    ops.aim(hens.left[0]??ops.cart,'','Catch the hens before they are gone',hens.caught+' of 3 in the basket')
    ops.game.held='basket'
    // Dong-wook shows how it isn't done.
    if(t<9 && hens.left.length){
      const bird=hens.left[t<4?0:hens.left.length-1]
      if(ops.elapsed('turn',dt)>.5) facts.time['hens:turn']=0,ops.send(lee,[[bird.x,bird.d]],4.6)
    }else if(!facts.beaten){
      facts.beaten=1
      put(ops,'lee',lee.x,lee.d,{face:'player'})
      ops.talk([M('뛰지 마라. 닭은 뛰는 놈이 싫대.','Don’t run. Hens can’t stand a man who runs.'),D('…물렸어. 닭한테.','…It bit me. A hen bit me.')],true)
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
  (ops,dt)=>{
    const gran=ops.who('gran'),boy=ops.who('deokjae')
    if(ops.once('fit')){
      gran.beside=null
      // Away from the wheels, where there is room to stand round them.
      const {cart}=ops
      ops.send(gran,[[cart.x-2.2,cart.d+1.6],[boy.x+.2,boy.d+1]],2)
    }
    ops.aim(gran,'Grandmother','See who came with the cart','')
    if(gran.path && ops.elapsed('fit',dt)<9) return false
    gran.path=null
    put(ops,'gran',gran.x,gran.d,{face:boy})
    put(ops,'deokjae',boy.x,boy.d,{face:gran})
    return near(ops,gran,5)
  },
  lines('coat',G('팔 들어라.','Arms up.'),K('소매가 긴데요.','The sleeves are too long.'),G('클 거다.','You’ll grow.'),K('저 다 컸어요.','I’m fully grown.'),G('누가 그러든.','Who told you that?')),
  ops=>{
    const gran=ops.who('gran')
    face(ops,'gran')
    return ops.tell('jar',[G('샘골에서 솜옷 네 벌이다. 간장도 한 단지. 뚜껑 열 때마다 절해라.','Four padded coats from Spring Hollow. And a jar of soy sauce. Bow whenever you lift the lid.'),
      G('…너는 설거지 많이 한 손이구나.','…You’ve washed a lot of dishes with those hands.'),J('…좀요.','…A few.')])
  },
  ops=>{
    const him=ops.who('mentor')
    if(ops.once('up')){
      put(ops,'mentor',-1.1,5,{seated:true,face:'player',holding:'roster'})
      put(ops,'lee',.3,3.4,{seated:true,face:fire})
    }
    ops.aim(him,'Seong-ho','Write down who gave what','')
    return ops.offer('book',him,'Take the book and write',{time:1.6,reach:2.4})
  },
  ops=>{
    ops.game.held={kind:'roster',names:['버들골 쌀 두 섬','감나무골 닭 세 마리','샘골 솜옷 네 벌','간장 한 단지']}
    return ops.tell('debt',[J('이런 것도 적어요?','You write this down too?'),S('빚이니까. 누구한테 졌는지는 알아야지.','It’s a debt. We ought to know whom we owe.'),
      N('그런 거 적어 뒀다가 누가 보면요.','And if somebody else reads it?'),S('누가 보겠나.','Who would?')])
  },
  hush('who',2.2),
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
