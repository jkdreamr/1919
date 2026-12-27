import {bearing,clamp,distance,point} from './field.js'
import {inView} from './arrivals.js'
import {across,alley,hollow} from './hollowPlace.js'
import {play} from './cues.js'

// Spring Hollow has eleven houses and nobody in it is awake. A bell would
// carry to the ridge, so every door has to be knocked on, and no two of them
// open the same way. Jun-seo takes the right side of the lane, Dong-wook the
// left. The lanterns on the ridge are the clock: they come nearer with every
// house, and they stop and listen when somebody down here is loud.
const J=(ko,en)=>'Jun-seo|'+ko+'|'+en
const D=(ko,en)=>'Dong-wook|'+ko+'|'+en
const G=(ko,en)=>'Grandmother|'+ko+'|'+en
const P=(ko,en)=>'Potter|'+ko+'|'+en
const R=(ko,en)=>'Bride|'+ko+'|'+en
const U=(ko,en)=>'Groom|'+ko+'|'+en
const B=(ko,en)=>'Dol|'+ko+'|'+en
const T=(ko,en)=>'Mother|'+ko+'|'+en
const H=(ko,en)=>'Old man|'+ko+'|'+en
const W=(ko,en)=>'New mother|'+ko+'|'+en
const V=(ko,en)=>'Voice|'+ko+'|'+en

export const voices={Potter:'potter',Bride:'bride',Groom:'groom','Old man':'farmer','New mother':'birth',Voice:()=>null}
const everyone=['gran','boymother','dol','potter','groom','bride','farmer','birth']
// The people from the other side of the lane, and which house they sleep in.
export const flock=[['f0',0,'man',845],['f1',0,'woman',632],['f2',1,'man',204],['f3',2,'woman',311],['f4',2,'man',523],['f5',3,'child',12],['f6',3,'woman',967]]

export function villagers(ops){
  ops.cast('gran','woman',7.4,-122,{side:0,name:'Grandmother',seed:191,hidden:true,speed:2.45,elder:true})
  ops.cast('boymother','woman',-9.3,-93.2,{side:0,seed:77,activity:'unpinned',hidden:true,speed:2.8})
  ops.cast('dol','child',7.6,-89.2,{side:0,name:'Dol',hidden:true,speed:3})
  ops.cast('potter','man',8.4,-107.4,{side:0,name:'The potter',seed:851,hidden:true,speed:2.6,elder:true})
  ops.cast('groom','man',8.4,-98.4,{side:0,name:'The groom',seed:1181,hidden:true,speed:2.9})
  ops.cast('bride','woman',8.6,-96.4,{side:0,name:'The bride',seed:1290,hidden:true,speed:2.8})
  ops.cast('farmer','man',6.9,-80.4,{side:0,name:'Old Heo',seed:1399,hidden:true,speed:2.3,elder:true})
  ops.cast('birth','woman',-8,-79.2,{side:0,name:'Mal-sun',seed:1511,activity:'delivered',hidden:true,speed:1.2,pose:'cradle'})
  for(const [id,house,role,seed] of flock) ops.cast(id,role,across[house].behind.x+(seed%3)*.7,across[house].behind.d-(seed%2),{side:0,seed,hidden:true,speed:2.6})
}
// hollowArt.js draws these. The simulation only wants to know what is shut.
export function villageThings(ops){
  for(const [id,at] of [['granDoor',hollow.granDoor],['potDoor',hollow.potDoor],['wedDoor',hollow.wedDoor],['dolDoor',hollow.dolDoor],['birthDoor',hollow.birthDoor]])
    ops.put(id,'gate',at.x,at.d,{w:.3,l:1.7,look:'hollow'})
  ops.put('farmDoor','gate',hollow.farmDoor.x,hollow.farmDoor.d,{w:.3,l:1.7,look:'hollow',state:'open'})
  // Two posts and a straw rope. Nobody would dream of stepping over it.
  ops.put('strawRope','gate',hollow.rope.x,hollow.rope.d,{w:.3,l:2.8,look:'hollow'})
}

// ---- The ridge -------------------------------------------------------------
// How far down the string of lanterns has come, 0 to 1. Doors move it on, and
// so does standing about. A noise stops it: they listen. The second time they
// send somebody.
const houses=['jarUp','potter','wed','dolOut','mother','rope','laid']
export function ridge(ops,dt){
  const {facts}=ops
  if(!facts.ridge) return
  const r=facts.ridge
  if(r.hush>0){
    r.hush-=dt
    return
  }
  const done=houses.filter(id=>facts[id]).length
  const goal=facts.whistled?1:.1+.085*done+.2*(facts.carried??0)
  const patience={story:1500,resistance:1080,veteran:780}[ops.game.difficulty]??1080
  r.time=(r.time??0)+dt
  if(r.time>patience && !r.slow && !facts.whistled){
    r.slow=1
    r.sent=Math.min(2,r.sent+1)
    ops.talk([D('너무 오래 걸렸어. 몇 놈이 먼저 내려온다.','We’ve taken too long. Some of them are coming on ahead.')])
  }
  r.u+=(clamp(goal+Math.min(.14,r.time/patience*.14),0,1)-r.u)*(1-Math.exp(-dt*(facts.whistled?.5:.12)))
}
// Something loud. They stop, all of them at once, and that is worse than any shout.
export function noise(ops,from,heard=true){
  const {facts}=ops,r=facts.ridge
  if(!r || facts.whistled) return
  r.noise=(r.noise??0)+1
  r.hush=5
  if(r.noise%2===0 && r.sent<2) r.sent++
  ops.notice('The lanterns on the ridge have stopped')
  if(!heard) return
  const lines={1:[D('멈췄다. …듣고 있어.','They’ve stopped. …They’re listening.')],
    2:[D('두 놈 내려온다. …숨 쉬지 마.','Two of them are coming down. …Don’t breathe.')],
    3:[D('또 멈췄어.','They’ve stopped again.')],
    4:[D('이러다 다 내려오겠다.','Keep this up and they’ll all come.')]}[Math.min(4,r.noise)]
  ops.talk(lines,true)
}

// ---- Small tools -------------------------------------------------------------
const still=(ops,name,x,d,more={})=>{
  const a=ops.who(name)
  Object.assign(a,{still:{x,d,face:'player',...more},path:null,dest:null})
  return a
}
const near=(ops,at,range)=>distance(ops.p,at)<range
const quiet=ops=>!ops.game.queue.length
// A closed door is a wall as far as a path is concerned: mark the step in front.
const front=(at,far=.95)=>point(at.x-Math.sign(at.x)*far,at.d)
const show=(ops,...names)=>{for(const name of names) ops.who(name).hidden=false}
// Knuckles on a door frame. Too many of them and the whole valley knows.
function knock(ops,at,id,limit=3){
  const {facts,game}=ops
  if(!ops.offer('knock'+id,at,'Knock',{reach:2,height:1.2})) return 0
  const n=(facts.knocks??={})[id]=(facts.knocks[id]??0)+1
  ops.knuckle=ops.clock
  game.emit('knock',at)
  if(n>limit && (n-limit)%2===1) noise(ops,at)
  return n
}
// Up the lane, through the squeeze between the walls and out to the fields.
const out=[[0,-90],[0,-76],[0,-64.8],[3.2,-63.2],[4.5,-60.6],[4.5,-51]]
const waiting={gran:[-3.9,-93.7],potter:[-2.9,-94.6],groom:[-2.7,-92.7],bride:[-3.6,-92.4],farmer:[-.6,-47.6],
  f0:[-3.6,-47],f1:[-2.8,-47.8],f2:[-4.6,-47.6],f3:[-1.6,-46.9],f4:[-.7,-46.7],f5:[.6,-46.8],f6:[.9,-47.6]}
export const mouthSpots={gran:[1.6,-48.4],potter:[-1.8,-48.6],groom:[2.7,-49.3],bride:[1.8,-49.8],boymother:[.2,-48.8],dol:[.9,-49.3],...Object.fromEntries(Object.entries(waiting).filter(([,at])=>at[1]>-50))}
function toTree(ops,name){
  const [x,d]=waiting[name],a=ops.who(name)
  ops.send(a,[[1.2,a.d],[-.6,-95.6],[x,d]].filter(([,pd],i)=>i!==1||a.d<-97),name==='gran'?2:2.4,{errand:true})
}
function onward(ops,name,pace=2.4){
  const [x,d]=mouthSpots[name],a=ops.who(name)
  if(!a?.hp || a.hidden) return
  const way=out.filter(([,pd])=>pd>a.d+.5)
  ops.send(a,[...way,[x,d]],pace,{errand:true})
}
// Whoever has got where he was going gets down out of sight and waits.
function sitDown(ops){
  for(const name of [...everyone,...flock.map(([id])=>id)]){
    const a=ops.who(name)
    if(!a?.hp || a.hidden || a.path?.length || a.still || a.key==='birth' || (ops.facts.file??[]).includes(name)) continue
    a.still={x:a.x,d:a.d,face:point(-20,90),low:true}
  }
}
// Somebody comes round the end of the house, once nobody would see him appear.
function comeOut(ops,name){
  const a=ops.who(name)
  if(!a.hidden) return true
  if(inView(ops.game,a)) return false
  a.hidden=false
  const [,house]=flock.find(([id])=>id===name)
  const {door,behind}=across[house]
  const side=Math.sign(behind.d-door.d)
  ops.send(a,[[behind.x,door.d+side*4.6],[door.x,door.d+side*4.6],[house===4?0:-1.4,door.d+side*4.8],...out.filter(([,d])=>d>door.d+6),mouthSpots[name]],2.2+(a.seed%3)*.2,{errand:true})
  return true
}

// ---- Dong-wook’s side of the lane ------------------------------------------
// He is always one house behind. Nothing here waits for him or for itself.
const stops=[[-4.1,-123],[-4.6,-110],[-4.9,-101],[-7.4,-93.4],[-1.9,-82]]
function otherSide(ops,dt){
  const {facts,game}=ops,lee=ops.who('lee')
  const k=facts.side??=0
  const go=(next,x,d,face)=>{facts.side=next;facts.time.side=0;lee.still=null;ops.send(lee,[[-1.5,lee.d],[-1.5,d],[x,d]],2.6,{errand:true});facts.sideFace=face}
  if(!lee.path?.length && !lee.still) still(ops,'lee',lee.x,lee.d,{face:facts.sideFace?point(...facts.sideFace):'player'})
  if(lee.path?.length) return
  const t=ops.elapsed('side',dt)
  // He gets on with it even when there is no room for his side of the story.
  if(!quiet(ops) && (k===1 || k===3)) return void (t>(k===1?16:9) && (facts.side=k+1))
  if(k===1 && t>1.2 && facts.granUp){
    game.emit('knock',across[0].door)
    if(ops.chat('me',[D('계세요?','Hello?'),V('누구요.','Who is it?'),D('저요.','Me.'),V('저가 누군데.','Who’s me?'),D('…그러게요.','…Good question.')])) facts.side=2
  }else if(k===2){
    const [a,b]=[comeOut(ops,'f0'),comeOut(ops,'f1')]
    if(a && b && facts.jarUp) go(3,...stops[1],[-9,-107])
  }else if(k===3 && t>1){
    if(ops.chat('cow',[D('어르신, 일어나세요. …어르신, 등이 참 넓으시네요.','Sir, wake up. …My, sir. What a broad back you have.'),D('…소네.','…It’s a cow.')])) facts.side=4
  }else if(k===4 && facts.potter && comeOut(ops,'f2')) go(5,...stops[2],[-7,-101])
  else if(k===5 && facts.wedOut && comeOut(ops,'f3') && comeOut(ops,'f4')){
    facts.side=6
    facts.hat=1
  }else if(k===6 && near(ops,lee,8)){
    if(ops.chat('hat',[D('솥은 못 두고 간대.','They won’t leave without the pot.'),J('…쓰고 가시게요?','…So you’re wearing it?'),D('손이 모자라.','I ran out of hands.')])) go(7,...stops[3],[hollow.spring.x,hollow.spring.d])
  }else if(k===6 && ops.elapsed('hatless',dt)>9) go(7,...stops[3],[hollow.spring.x,hollow.spring.d])
}

// A save can be older than the houses these two live in now.
function indoors(ops){
  const {facts}=ops
  if(!facts.dolOut) Object.assign(still(ops,'dol',7.7,-89.6,{face:point(6,-90)}),point(7.7,-89.6))
  if(!facts.farmer) Object.assign(still(ops,'farmer',7,-80.5,{face:point(2,-80.6),seated:true}),point(7,-80.5))
}

// Nobody opens a door to a rifle. It stays on his back until the whistle.
function sling(ops,on=true){
  ops.game.kind=on?'':'long'
  ops.hands=null
}

// ---- One: the first three doors ------------------------------------------------
const wake={
  from:hollow.start,
  enter(ops){
    const {facts}=ops
    sling(ops)
    facts.night=1
    facts.woke=1
    facts.jar=0
    facts.side=0
    facts.ridge={u:.06,sent:0,noise:0,hush:0}
    // The company is on its way to the river with the cart.
    if(ops.cart){
      ops.cart.place(60,-70,0)
      ops.cart.state.away=true
    }
    for(const id of ['mentor','okbun','mansu','deokjae','namil']) if(ops.who(id)) Object.assign(ops.who(id),{hidden:true,path:null,still:null})
    show(ops,...everyone)
    still(ops,'lee',-1.3,-128.4)
    still(ops,'gran',7.3,-122,{face:point(0,-122)})
    still(ops,'potter',8.5,-107.2,{face:point(6,-107),low:true})
    still(ops,'groom',8.4,-98.6,{face:point(6,-97)})
    still(ops,'bride',8.7,-96.4,{face:point(6,-97)})
    still(ops,'dol',7.7,-89.6,{face:point(6,-90)})
    still(ops,'boymother',-9.3,-93.2,{face:hollow.spring})
    still(ops,'farmer',7,-80.5,{face:point(2,-80.6),seated:true})
    still(ops,'birth',-8.1,-79.3,{face:point(0,-79),seated:true})
    for(const id of ['gran','potter','groom','bride','dol','boymother','farmer','birth']) Object.assign(ops.who(id),point(ops.who(id).still.x,ops.who(id).still.d))
    Object.assign(ops.who('lee'),point(-1.3,-128.4))
    // What stands on the ridge, and what they have come to do about it.
    ops.talk([D('열한 집이다. 다 잔다.','Eleven houses. All asleep.'),J('종을 치면 한 번에 깨는데요.','One bell would wake them all.'),
      D('저기도 깨지. …능선 봐.','And the soldiers. …Look up at the ridge.')])
  },
  resume(ops){
    sling(ops)
    indoors(ops)
  },
  update(ops,dt){
    const {facts,p}=ops
    otherSide(ops,dt)
    sitDown(ops)
    if(!facts.split){
      ops.aim(point(0,-124),'Spring Hollow','Wake eleven houses without waking the ridge','')
      if(!quiet(ops)) return false
      ops.talk([J('…몇이에요?','…How many are there?'),D('세지 마. 셀 때마다 늘어.','Don’t count. There’s more every time.'),
        D('넌 오른쪽, 난 왼쪽. 살살.','You take the right. I’ll take the left. Softly.')])
      facts.split=1
      facts.sideFace=[-7,-123]
      ops.send(ops.who('lee'),[[-1.4,-125],[-3,-123],stops[0]],2.6,{errand:true})
      facts.side=1
    }
    gran(ops,dt)
    potter(ops,dt)
    packUp(ops)
    weds(ops,dt)
    return !!facts.jarUp && !!facts.string && facts.wedOut==='gone' && p.d>-101
  }
}

// She has been up since the first crow, and she knows everybody.
const spadefuls=5
function gran(ops,dt){
  const {facts,game,p}=ops,a=ops.who('gran'),door=hollow.granDoor
  if(facts.jarUp) return
  if(!facts.granUp){
    ops.aim(front(door),'First house','Wake eleven houses without waking the ridge','')
    // Nobody has ever got as far as knocking.
    if(!near(ops,door,2.5) || !ops.field.visible(p,point(door.x-.5,door.d),1.4,1.2)) return
    facts.granUp=1
    ops.set('granDoor','open')
    still(ops,'gran',6.3,-122)
    ops.talk([G('왜 이제 오냐.','You took your time.'),J('…안 주무셨어요?','…You were awake?'),
      G('밤에 까마귀가 운다. 누가 깨웠겠냐.','Crows calling in the middle of the night. Somebody woke them.'),
      J('할머니, 지금 나가셔야 돼요.','Grandmother, you have to leave. Now.'),G('간장은.','And my soy sauce?')],true)
    ops.save()
    return
  }
  const jar=hollow.jar,dug=facts.dug??0
  ops.aim(jar,'The yard','Dig up her soy sauce',dug?'':'She won’t go without it')
  if(!a.path?.length && !facts.toYard && quiet(ops)){
    facts.toYard=1
    ops.talk([J('두고 가셔야죠.','You’ll have to leave it.'),G('그럼 나도 두고 가라.','Then leave me here with it.')])
    ops.send(a,[[4.2,-121.4],[4.3,-117.4],[6.2,-116.7]],2.2,{errand:true})
  }
  if(facts.toYard && !a.path?.length && distance(a,point(6.2,-116.7))<1.5) a.still={x:6.2,d:-116.7,face:'player'}
  if(dug<spadefuls){
    // She talks to whoever is digging, and it is a deep hole.
    if(game.queue.length>(dug?1:2)) return
    if(!ops.offer('dig'+dug,jar,dug?'Dig deeper':'Dig',{time:2,reach:1.9,height:.3,kneel:.2,hands:'hoe'})) return
    facts.dug=dug+1
    game.emit('hoe',jar)
    ops.talk([
      [G('한 단지는 너희가 다 먹었지. 이건 말 안 한 거다.','You boys ate the other jar. This is the one I never mentioned.'),
        G('옆집 독쟁이는 귀가 먹었어. 창문에 끈이 있다.','The potter next door is deaf. There’s a string at his window.')],
      [J('끈이요?','A string?'),G('당겨 보면 안다. 나오면 입부터 막고.','Pull it and see. Then hush him, quick. He’s loud.')],
      [G('그 옆은 새로 혼인한 집이다. 불부터 켤 게다. 못 켜게 해.','Next to him they’re just married. They’ll reach for the lamp. Don’t let them.')],
      [G('돌이는 호랑이 얘기를 너무 많이 들었어. 손을 보여 줘라.','And there’s a boy, Dol, who’s heard too many tiger stories. Show him your hand.')],
      [J('할머니, 이거 돌이에요?','Grandmother, is this a rock?'),G('그게 간장이다.','That’s the soy sauce.')]
    ][dug])
    // 1: she has mentioned the string. 2: and the boy.
    facts.told=dug<3?1:2
    return
  }
  if(game.queue.length>1 || !ops.offer('jarUp',jar,'Lift out the jar',{time:1.2,reach:1.9,height:.3,kneel:.2,hands:'grab'})) return
  facts.jarUp=1
  delete facts.jar
  game.emit('pottery',jar)
  ops.talk([G('뚜껑은 열지 마라. 달 들어간다.','Keep the lid on. You’ll let the moon in.')])
  a.still=null
  toTree(ops,'gran')
  ops.save()
}

// He has slept through two fires. Knocking does nothing at all.
function potter(ops,dt){
  const {facts,game}=ops,a=ops.who('potter'),door=hollow.potDoor
  if(facts.potter) return
  if(!facts.jarUp && !near(ops,door,5)) return
  if(!facts.pulled){
    ops.aim(front(facts.told?hollow.string:door),'The potter','Wake the potter',facts.told?'He’s deaf':'')
    const n=knock(ops,door,'pot',2)
    if(n===1) ops.talk([J('계세요?','Hello?')])
    if(n===2) ops.talk([J('…아무도 없나.','…Nobody home?')])
    if(n>2) ops.chat('through',[J('안에서 코 고는 소리가 나는데.','I can hear him snoring.')])
    if(game.queue.length>1 || !ops.offer('string',hollow.string,'Pull the string',{time:.6,reach:2.1,height:1.1,hands:'pull'})) return
    facts.pulled=1
    facts.tug=ops.clock
    game.emit('lower',a)
    ops.talk([P('아야!','Ow!')],true)
    return
  }
  const t=ops.elapsed('potter',dt)
  if(!facts.potOpen){
    if(t<1.3) return
    facts.potOpen=1
    ops.set('potDoor','open')
    still(ops,'potter',5.3,-108.4)
    return
  }
  // He wakes up at the top of his voice, unless somebody stops him.
  ops.aim(a,'The potter',facts.hushed?'Point him at the lanterns on the ridge':'Hush him','')
  if(!facts.hushed){
    if(ops.offer('hush',a,'Finger to your lips',{reach:3.4,front:.2,height:1.3})){
      facts.hushed=1
      facts.time.potter=0
      ops.talk(facts.shouted?[P('…밤인가?','…Is it night?')]:[P('…','…')],true)
    }else if(t>4.4 && !facts.shouted){
      facts.shouted=1
      ops.talk([P('누구야! 이 오밤중에!','WHO’S THAT? IN THE MIDDLE OF THE NIGHT!')],true)
      noise(ops,a,false)
    }else if(facts.shouted && t>10 && quiet(ops)){
      // Left to himself he looks up, and finds the answer there.
      facts.hushed=1
      facts.time.potter=0
      ops.talk([P('…밤이네.','…So it is.')])
    }
    return
  }
  if(!facts.shown){
    if(quiet(ops)) ops.once('lips',[J('나가셔야 돼요. 능선에—','You have to leave. On the ridge—'),P('어두워서 입이 안 보인다. 크게 말해.','Too dark to read your lips. Speak up.')])
    if(!ops.offer('point',a,'Point at the ridge',{reach:3.4,front:.2,height:1.3})) return
    facts.shown=1
    a.still={x:4.9,d:-108.2,face:point(-20,60)}
    ops.talk([P('…많네.','…That’s a lot of them.'),P('끈은 가져가자. 집사람이 생각해 낸 거야. 발가락에 묶으라고.','I’ll bring the string. It was my wife’s idea. Tie it to your toe, she said.'),
      J('한 번도 안 놓치셨어요?','And it always woke you?'),P('뭐라고?','What?')],true)
    // He winds up his string and talks. Nobody has to stay for all of it.
    facts.potter=1
    ops.save()
  }
}
function packUp(ops){
  const {facts}=ops,a=ops.who('potter')
  if(!facts.potter || facts.string || ops.game.queue.some(line=>line.startsWith('Potter|'))) return
  facts.string=1
  a.still=null
  toTree(ops,'potter')
}

// One moment, please.
function weds(ops,dt){
  const {facts,game}=ops,door=hollow.wedDoor,groom=ops.who('groom'),bride=ops.who('bride')
  if(facts.wedOut==='gone') return
  if(!facts.potter && !near(ops,door,5)) return
  if(!facts.wed){
    ops.aim(front(door),'The newly-weds','Knock for a while','')
    const n=knock(ops,door,'wed',4)
    if(n!==0 && n<2) ops.talk([U('…누구세요?','…Who is it?'),J('일어나세요. 떠나셔야 돼요.','Get up, please. You have to leave.')])
    if(n>=2){
      facts.wed=1
      ops.talk([U('잠깐만요.','One moment.')],true)
      game.emit('cloth',groom)
    }
    return
  }
  const t=ops.elapsed('wed',dt)
  if(!facts.wedLamp){
    ops.aim(front(door),'The newly-weds','Wait','')
    if(t>2.2){
      facts.wedLamp=1
      facts.time.lamp=0
      game.emit('ignite',point(8,-96))
    }
    return
  }
  if(facts.wedLamp===1){
    const lit=ops.elapsed('lamp',dt)
    ops.aim(front(hollow.wedWindow),'Their window','Get that lamp put out','It shows from the ridge')
    if(ops.offer('dark',hollow.wedWindow,'Rap on the window',{reach:3,front:.1,height:1.4})){
      facts.wedLamp=2
      ops.knuckle=ops.clock
      game.emit('knock',hollow.wedWindow)
      ops.talk([J('불 꺼요!','Lamp out!'),U('아, 예.','Oh. Yes.')],true)
    }else if(lit>6.5){
      facts.wedLamp=2
      noise(ops,hollow.wedWindow,false)
      ops.talk([D('불! 불 꺼!','The lamp! Put it out!'),U('아이고.','Oh, help.')],true)
    }
    return
  }
  // Getting dressed in the dark, two people and one heap of clothes.
  if(!facts.wedOut){
    ops.aim(front(door),'The newly-weds','Give them a moment','')
    if(!play(ops,'wedding',dt,[1.1,(ops)=>void ops.game.emit('cloth',bride),[R('그거 제 거예요.','That’s mine.'),U('이건요?','And this?'),R('…그것도요.','…So is that.')],
      (ops)=>void ops.game.emit('cloth',groom),.8])) return
    facts.wedOut=1
    ops.set('wedDoor','open')
    // Side by side in the doorway he is waiting at, with the ash off the coals.
    still(ops,'groom',7.2,-98.2)
    still(ops,'bride',7.4,-97.3)
    ops.save()
    return
  }
  // Both jackets are on inside out. There is nothing to say about it.
  ops.aim(facts.clock?null:groom,'The newly-weds',facts.clock?'':'See them off','Don’t mention the jackets')
  if(facts.wedOut===1){
    if(!play(ops,'jackets',dt,[1.7,[J('…저쪽 감나무 밑으로 가세요.','…If you’d wait under the persimmon tree.'),U('이거 하나만 들고 갈게요.','We’re only taking the one thing.')]])) return
    facts.wedOut=2
    facts.time.linger=0
  }
  const linger=ops.elapsed('linger',dt)
  if(!facts.clock){
    if(ops.offer('bundle',groom,'Look in the bundle',{reach:2.6,height:1})){
      facts.clock='seen'
      ops.talk([J('…시계예요?','…Is that a clock?'),R('혼수예요. 시간마다 쳐요.','It was a wedding present. It strikes the hour.'),J('지금 몇 신데요?','What time is it now?'),U('네 시 십 분 전이요.','Ten to four.'),U('…아.','…Oh.')])
      return
    }
    if(linger<9 && near(ops,groom,6)) return
  }else if(facts.clock==='seen'){
    ops.aim(groom,'The clock','Stop the clock, or have them leave it','It strikes in ten minutes')
    if(ops.offer('pendulum',groom,'Hold the pendulum still',{time:1.5,reach:2.6,height:1,hands:'fence'})){
      facts.clock='held'
      ops.talk([R('첫날밤부터 한 번도 안 멈췄는데.','It hasn’t stopped once since the wedding.'),J('이따 다시 가게 하세요.','You can start it again later.')])
      return
    }
    if(ops.offer('leaveClock',point(5.3,-99.2),'Have them leave it on the step',{reach:2.4,front:.55,height:.6})){
      facts.clock='left'
      ops.talk([U('…밥은 줘 놨어요. 이레는 갈 거예요.','…I wound it yesterday. It’ll run all week.'),R('빈집에서요?','In an empty house?')])
      return
    }
    if(linger<26 && near(ops,groom,7) || !quiet(ops)) return
  }else if(game.queue.length>1) return
  facts.wedOut='gone'
  for(const id of ['groom','bride']) toTree(ops,id)
  ops.save()
}

// ---- Two: a boy who counts, something white, and a man with his lamp lit ----------
const doors={
  enter(ops){
    for(const id of ['groom','bride']) if(ops.who(id).still) toTree(ops,id)
  },
  resume(ops){
    sling(ops)
    indoors(ops)
  },
  update(ops,dt){
    const {facts,game}=ops
    otherSide(ops,dt)
    sitDown(ops)
    dog(ops,dt)
    dol(ops,dt)
    ghost(ops,dt)
    farmer(ops,dt)
    if(facts.mother && !facts.moving && quiet(ops)){
      facts.moving=1
      facts.time.moving=0
    }
    // Those who are ready go on up the lane, a few at a time.
    if(facts.moving){
      const t=ops.elapsed('moving',dt)
      for(const [i,id] of ['potter','groom','bride','gran'].entries()) if(!facts['on'+id] && t>1.4*i){
        facts['on'+id]=1
        if(id!=='gran') onward(ops,id)
        else ops.send(ops.who('gran'),[[-.6,-90],[-1.3,-81.6]],2.1,{errand:true})
      }
    }
    if(!facts.mother) return false
    ops.aim(hollow.rope,'Last house','Go to the last house, across the lane',facts.heardOld && !facts.farmer?'The old man hasn’t moved':'')
    return near(ops,hollow.rope,3.4) && facts.ongran && game.queue.length<2
  }
}

function dol(ops,dt){
  const {facts,game}=ops,a=ops.who('dol'),door=hollow.dolDoor
  if(facts.dolOut) return
  ops.aim(front(facts.dolAsks?hollow.pane:door),'Next door',facts.dolAsks?'Talk to him through the paper':'Knock next door','Somebody small is up')
  if(!facts.dolAsks){
    const n=knock(ops,door,'dol',3)
    if(n===1) ops.talk([B('누구세요.','Who is it?'),J('준서라고 해. 나와야 돼.','My name’s Jun-seo. You have to come out.'),
      B('엄마가 아무한테도 열어 주지 말랬어요.','Mother said don’t open to anybody.'),...facts.told>1?[]:[J('급한 일이야.','It’s important.')]],true)
    if(n===2) ops.talk([B('호랑이도 그렇게 말했어요.','That’s what the tiger said in the story.')],true)
    const knocks=facts.knocks?.dol??0
    if(knocks>=(facts.told>1?1:2) && (quiet(ops) || knocks>4)){
      facts.dolAsks=1
      ops.talk([B('손 넣어 봐요. 종이에 구멍 있어요.','Put your hand in. There’s a hole in the paper.')])
    }
    return
  }
  if(!facts.handSeen){
    ops.aim(front(hollow.pane),'The hole in the paper','Hold your hand still and let him count','Tigers have fur')
    const done=ops.offer('hand',hollow.pane,'Put your hand through and keep it there',{time:5,reach:2,height:1.1,hands:'answer'})
    if(ops.holding==='hand' && ops.held>.7 && ops.once('five')){
      game.emit('paper',hollow.pane)
      ops.talk([B('하나, 둘, 셋, 넷, 다섯.','One, two, three, four, five.'),B('…털은 없네.','…No fur.'),B('근데 왜 하얘요? 호랑이도 하얗게 칠했는데.','Why’s it white, though? The tiger in the story painted his white.')],true)
    }
    if(done) facts.handSeen=1
    return
  }
  if(!play(ops,'chalky',dt,[[J('분필이야.','That’s chalk.'),B('분필이 뭔데요.','What’s chalk?'),J('나오면 보여 줄게.','Come out and I’ll show you.')]])) return
  facts.dolOut=1
  facts.hen=1
  ops.set('dolDoor','open')
  game.emit('door',door)
  still(ops,'dol',5,-88.7)
  // Dong-wook has met something at the spring.
  facts.side=8
  ops.send(ops.who('lee'),[[-3.4,-91.2],[.6,-90],[2.4,-89.9]],3.6,{errand:true})
  ops.talk([J('엄마는?','Where’s your mother?'),B('샘에요. 백 세면 온댔는데 지금 사백이에요.','At the spring. She said to count to a hundred and she’d be back. I’m on four hundred.')])
  ops.save()
}

// Something white, and a boy with his shoes in his hand.
function ghost(ops,dt){
  const {facts,game}=ops,boy=ops.who('dol'),mother=ops.who('boymother'),lee=ops.who('lee')
  if(!facts.dolOut || facts.mother) return
  if(!lee.path?.length && !facts.ghost) still(ops,'lee',2.4,-89.9)
  if(!lee.path?.length && ops.once('white')) ops.talk([D('준서야. 샘에… 하얀 거 있어.','Jun-seo. There’s something white… at the spring.'),
    ...facts.hat?[J('솥부터 벗으세요.','Take the pot off first.'),D('쓰고 있는 게 덜 무서워.','I’m less scared with it on.')]:[J('사람이겠죠.','It’ll be a person.')],
    D('머리를 풀었어. 물만 떠. 말도 없이.','Its hair is down. It just keeps drawing water.'),B('우리 엄만데요.','That’s my mother.'),D('…알고 있었어.','…I knew that.')])
  if(!facts.ghost){
    const shoes=facts.shoes??0
    ops.aim(boy,'Dol','Put his shoes on for him','')
    if(ops.offer('shoe'+shoes,boy,shoes?'And the other one':'Tie his shoe',{time:3,reach:2.3,height:.4,kneel:.2,hands:'tie'})){
      facts.shoes=shoes+1
      game.emit('cloth',boy)
    }
    if(facts.shoes!==2) return
    facts.ghost=1
    boy.still=lee.still=null
    ops.send(boy,[[0,-90.4],[-5.6,-91.4],[-7.2,-91.9]],2.6,{errand:true})
    ops.send(lee,[[1,-90.6],[-1.6,-91],[-3.6,-90.9]],2.2,{errand:true})
    ops.save()
    return
  }
  if(!boy.path?.length && !boy.still) still(ops,'dol',-7.2,-91.9,{face:mother})
  if(!lee.path?.length && !lee.still) still(ops,'lee',-3.6,-90.9,{face:mother})
  const filling=facts.filling??0
  ops.aim(mother,'The spring',filling?'Fill the bowl for her':'Go and see what is at the spring','')
  mother.still={x:-9.3,d:-93.2,face:hollow.spring,low:true}
  mother.holding=filling===1?null:{kind:'bowl',empty:true}
  if(!near(ops,mother,4.6)) return void(game.held=null)
  // It drips. Four hands get there sooner than two.
  if(!filling && quiet(ops) && ops.once('slow')){
    facts.filling=1
    ops.talk([B('사백서른둘.','Four hundred and thirty-two.'),T('…미안. 물이 늦게 고여서.','…I’m sorry. The water was slow to fill.')])
  }
  if(filling===1){
    const full=ops.offer('fill',mother,'Hold the bowl under the drip',{time:6.5,reach:2.6,height:.7,kneel:.35})
    if(ops.holding==='fill' && !ops.said('whose') && game.queue.length<2) ops.once('whose',[J('누구 주실 물이에요?','Who’s the water for?'),T('애 아버지요. 첫물이라야 돼서.','His father. It has to be the first of the day.'),J('언제 오시는데요?','When was he due back?'),T('재작년에요.','The year before last.')])
    game.held=full?null:{kind:'bowl',empty:true}
    if(full) facts.filling=2
    return
  }
  if(!play(ops,'four hundred',dt,[()=>quiet(ops),.7,[J('…지금 떠나셔야 돼요.','…You have to leave now.'),T('그릇은 두고 갈게요. 누가 마시겠죠.','I’ll leave the bowl. Somebody will drink it.')]])) return
  facts.mother=1
  mother.holding=null
  for(const [id,x,d] of [['boymother',-1.2,-89],['dol',-.4,-88]]){
    ops.who(id).still=null
    ops.join(id)
  }
  ops.send(lee,[[.4,-86],[-1.9,-82.4]],2.8,{errand:true})
  facts.sideFace=[-5,-79]
  ops.save()
}

// A yellow dog on a rope. It minds people who hurry.
function dog(ops,dt){
  const {facts,p,game}=ops,at=hollow.dog
  if(facts.dog==='calm' || facts.farmer) return
  const gap=distance(p,at)
  if(gap>7.5) return
  ops.chat('growl',[J('…쉿. 착하지.','…Shh. Nice dog.')])
  if(ops.offer('dog',at,'Let him smell your hand',{time:1.1,reach:2.6,front:.3,height:.4,kneel:.35,hands:'answer'})){
    facts.dog='calm'
    ops.talk([J('…그래. 냄새 맡아 봐.','…That’s it. Have a good sniff.')])
    return
  }
  const hasty=gap<5 && p.speed>2.6 && p.crouch<.5
  facts.temper=clamp((facts.temper??0)+dt*(hasty?.75:gap<2.4 && p.crouch<.5?.2:-.2),0,1)
  if(facts.temper>=1){
    facts.temper=0
    game.emit('street',at,'bark')
    noise(ops,at)
  }
}

// He has seen soldiers come and he has seen them go.
function farmer(ops,dt){
  const {facts,game}=ops,a=ops.who('farmer')
  if(facts.farmer || a.hidden) return
  if(!facts.heardOld && near(ops,a,9) && ops.field.visible(ops.p,a,1.5,1)) ops.chat('who goes',[H('거기 누구냐.','Who’s that out there?')])
  if(!near(ops,a,3.8)) return
  if(!facts.heardOld){
    facts.dog='calm'
    if(!play(ops,'old',dt,[[H('누룽지, 가만있어.','Nurungji. Hush.'),H('안 간다.','I’m not going.'),J('아직 아무 말도 안 했는데요.','I haven’t said anything yet.'),
      H('재작년에도 오고 작년에도 왔다. 닭 한 마리 잡아먹고 가더라.','They came two years ago. They came last year. They ate a hen and went home.')],
      ops=>quiet(ops)?void ops.talk([H('씨 뿌린 지 사흘이다. 내가 가면 새는 누가 쫓냐.','I sowed three days ago. Who’ll keep the birds off?')]):false]) && !(facts.cue?.old>1)) return
    facts.heardOld=1
    ops.save()
    return
  }
  if(!facts.line){
    if(ops.game.queue.length>1) return
    if(!ops.offer('line',a,'Read him his line on the list',{time:1,reach:2.7,height:.7,hands:'papers'})) return
    facts.line=1
    game.held='packet'
    game.emit('paper',a)
    ops.talk([J('이번엔 달라요.','It’s not like that this time.'),J('“샘골, 허칠성. 쌀 두 섬, 닭 세 마리.”','“Spring Hollow, Heo Chil-seong. Two sacks of rice, three hens.”'),H('…세 마리?','…Three?'),J('세 마리요.','Three.'),H('두 마리였다.','It was two.'),H('고쳐라.','Change it.')])
    return
  }
  if(!facts.fixed){
    // The packet comes up to be read, and down again so that he can be looked at.
    game.held=game.queue[0]?.startsWith('Jun-seo|“')?'packet':null
    ops.aim(a,'Old man','Put the hens right','')
    if(game.queue.length>2) return
    if(!ops.offer('fix',a,'Change the three to a two',{time:1.6,reach:2.7,height:.7,hands:'write'})) return
    facts.fixed=1
    game.emit('paper',a)
    ops.talk([J('고쳤어요. 두 마리.','Done. Two hens.'),H('이름은 맞게 썼고?','And my name. Did they get that right?'),J('…네.','…Yes.'),H('이름을 알면 닭으로 안 끝나지.','A man who knows my name hasn’t come for a hen.')])
    return
  }
  if(!quiet(ops)) return
  game.held=null
  facts.farmer='came'
  facts.dog='calm'
  a.still=null
  a.seated=false
  game.emit('cloth',a)
  ops.talk([H('누룽지, 가자.','Nurungji. Come on.')])
  ops.send(a,[[4.9,-80.7],[2,-80],[.4,-76],...out.slice(1),mouthSpots.farmer],2.1,{errand:true})
  ops.save()
}

// ---- Three: a door, two men and a woman who can't walk --------------------------
const length=2.7
const carry={
  enter(ops){
    still(ops,'lee',-1.9,-80.6,{face:point(-5,-79)})
    for(const [id,x,d] of [['boymother',1.5,-83.4],['dol',.7,-82.6]]){
      ops.leave(id)
      still(ops,id,x,d)
    }
  },
  resume(ops){
    sling(ops,!ops.facts.whistled)
    indoors(ops)
  },
  update(ops,dt){
    const {facts,game,p}=ops,lee=ops.who('lee'),her=ops.who('birth'),granny=ops.who('gran')
    sitDown(ops)
    dog(ops,dt)
    farmer(ops,dt)
    if(facts.down) return leaveNow(ops,dt)
    if(facts.up) return porters(ops,dt)
    if(!granny.path?.length && !facts.rope) granny.still={x:-1.3,d:-81.4,face:hollow.rope}
    if(!facts.rope){
      ops.aim(hollow.rope,'Straw rope','Take down the rope','A baby was born here')
      play(ops,'taboo',dt,[[D('난 못 들어가.','I can’t go in there.'),J('왜요?','Why not?'),D('금줄이잖아. 애 난 지 사흘 됐대. 부정 타.','That rope means there’s a new baby. Three days old. We’d carry bad luck in.')],
        ops=>quiet(ops)?void ops.talk([G('내가 건 거다. 손이 없으니 네가 풀어라.','I hung that. My hands are full, so you take it down.'),G('버리지는 말고.','And don’t throw it away.')]):false])
      if(!(facts.cue?.taboo>1) || !ops.offer('untie',hollow.rope,'Untie the rope',{time:3.2,reach:2.2,height:1.3,hands:'fence'})) return false
      facts.rope=1
      ops.set('strawRope','open')
      game.emit('cloth',hollow.rope)
      granny.still=null
      ops.send(granny,[[-3.9,-79.6],[-5.2,-80.8]],1.9,{errand:true})
      ops.send(lee,[[-3.4,-79],[-5,-77.6]],2.4,{errand:true})
      ops.save()
      return false
    }
    // It stays over his shoulder until there is something to tie.
    game.held=facts.offDoor && !facts.lashed && !her.path?.length?'rope':null
    if(!facts.birthOpen){
      ops.aim(front(hollow.birthDoor),'Last house','Go in','')
      if(!ops.offer('openBirth',hollow.birthDoor,'Slide the door open',{reach:2.1,height:1.2})) return false
      facts.birthOpen=1
      ops.set('birthDoor','open')
      return false
    }
    if(!lee.path?.length && !facts.up) still(ops,'lee',-5,-77.6,{face:her})
    if(!granny.path?.length && !facts.offDoor) still(ops,'gran',-5.2,-80.8,{face:her})
    if(!facts.offDoor){
      if(!facts.idea){
        ops.aim(front(hollow.birthDoor),'','Find a way to carry her','')
        if(ops.once('awake')) ops.talk([W('살살요. 방금 잠들었어요.','Softly. She’s only just fallen asleep.'),J('나가셔야 돼요.','You have to come with us.'),W('못 걸어요. 아직.','I can’t walk. Not yet.'),
          D('업으면 되지.','I’ll take her on my back.'),G('사흘 된 산모를 업긴 뭘 업어.','Three days after a birth? You will not.')])
        // Nobody else has looked at what he has just slid open.
        if(game.queue.length>2 || !ops.offer('idea',hollow.birthDoor,'Take hold of the door',{reach:2.4,height:1.1})) return false
        facts.idea=1
        ops.talk([J('…문이요.','…The door.'),D('문이 왜.','What about it?'),J('떼면 돼요. 한 높이에서만 빠져요.','It lifts off. But only at one height.')])
      }
      ops.aim(front(hollow.birthDoor),'The door','Lift the door off its rail','')
      if(!ops.offer('pins',hollow.birthDoor,facts.caught>2?'Lift the door together':'Lift the door · Let go when it’s free',{time:1.5,until:facts.caught>2?undefined:.6,reach:2.2,height:1.1,hands:'bear'})) return false
      if(ops.spoiled){
        // After the third try there are four hands on it.
        facts.caught=(facts.caught??0)+1
        ops.talk([[D('너무 들었다. 걸렸어.','Too high. It’s caught.')],[D('이번엔 반만.','Only half as far this time.')],[D('비켜 봐. 위는 내가 잡을게.','Shift over. I’ll take the top.')]][Math.min(2,facts.caught-1)],true)
        game.emit('wood',hollow.birthDoor)
        return false
      }
      facts.offDoor=1
      game.emit('wood',hollow.birthDoor)
      ops.talk([D('…문이 빠지네.','…Well. It comes off.')],true)
      her.still=null
      ops.send(her,[[-6.7,-79],[-5.3,-79]],.8,{errand:true})
      granny.still=null
      ops.send(granny,[[-5.6,-80.1]],1.2,{errand:true})
      ops.talk([G('세 걸음만. 천천히.','Three steps. That’s all. Slowly.')])
      ops.save()
      return false
    }
    if(!facts.lashed){
      // He backs off with the door in his arms, and lays it down where he stood.
      const bed=point(-5.3,-79),off=distance(p,bed)
      if(off<1.2 && !(p.speed>.5)){
        const way=off>.1?bearing(bed,p):Math.PI/2
        ops.field.move(p,1.3*dt*Math.sin(way),1.3*dt*Math.cos(way))
      }
      ops.aim(her.path?.length?null:her,'New mother',her.path?.length?'Give them room':'Tie her in','')
      if(her.path?.length) return false
      her.still=null
      board(ops,-5.3,-79,Math.PI/2,.12,'ground')
      if(!ops.offer('lash',her,'Tie her in with the rope',{time:2,reach:2.4,height:.6,kneel:.5,hands:'tie'})) return false
      facts.lashed=1
      game.held=null
      game.emit('cloth',her)
      ops.talk([J('두 번 감고, 한 번은 네 쪽으로.','Twice around, then once toward you.'),W('…그거 금줄 아니에요?','…Isn’t that the rope from the gate?'),G('하던 일 마저 하는 거지.','It’s only finishing its job.')])
      granny.still=null
      ops.send(granny,[[-3,-79],[-.4,-77],...out.slice(2),mouthSpots.gran],1.9,{errand:true})
      for(const id of ['boymother','dol']) onward(ops,id,2.2)
      ops.save()
      return false
    }
    if(!facts.up){
      // He takes the front and walks backwards, so that he can see her.
      still(ops,'lee',-3.9,-79,{face:her})
      board(ops,-5.3,-79,Math.PI/2,.12,'ground')
      const end=point(-6.4,-79)
      ops.aim(end,'The door','Take the other end','')
      if(!play(ops,'three',dt,[[D('셋에 든다.','Up on three.'),J('셋에요, 셋 하고요?','On three, or after three?'),D('…넷에.','…On four.')]])) return false
      if(!ops.offer('up',end,'Lift',{time:.8,reach:1.5,front:-.2,height:.6,hands:'bear'})) return false
      facts.up=1
      facts.front={x:-3.7,d:-79}
      Object.assign(p,{yaw:Math.PI/2})
      lee.still=null
      ops.save()
      return false
    }
    return porters(ops,dt)
  }
}
// She sits on it, wherever it is. When it passes from one pair of hands to
// another it settles over instead of jumping.
function board(ops,x,d,yaw,lift,grip,dt=0){
  const {facts}=ops,her=ops.who('birth'),was=facts.door
  const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle))
  if(facts.grip!==grip){
    facts.slip=facts.grip?[was.x-x,was.d-d,wrap(was.yaw-yaw),was.lift-lift]:[0,0,0,0]
    facts.grip=grip
  }
  const [sx,sd,turn,rise]=facts.slip=facts.slip.map(v=>v*Math.exp(-dt*2.6))
  facts.door={x:x+sx,d:d+sd,yaw:yaw+turn,lift:lift+rise}
  Object.assign(her,{x:x+sx,d:d+sd,yaw:yaw+turn+Math.PI,seated:true,lift:lift+rise,path:null,still:{yaw:yaw+turn+Math.PI,seated:true}})
}
const steps={
  corner:{at:[0,-70],lines:[D('오른쪽.','Right.'),J('누구 오른쪽이요?','Whose right?'),D('…밥 먹는 쪽.','…The hand you eat with.')]},
  old:{at:[.1,-76.2],when:facts=>!facts.farmer,lines:[H('딸이냐.','A girl?'),W('네.','Yes.'),H('…살살 들고 가라.','…Go gently with her.')]},
  salt:{at:[-2.2,-78.4],lines:[W('애 아버지는 소금 사러 갔어요. 모레 와요.','Her father’s gone for salt. He’s back the day after tomorrow.'),D('왔는데 문이 없으면 놀라겠네.','He’ll come home and find no door.')]},
  name:{at:[2,-63.4],lines:[W('아들이면 지어 둔 이름이 있었는데.','We had a name ready for a boy.'),D('딸은요?','And for a girl?'),W('…아무도 안 물어봤어요.','…Nobody’s asked.')]}
}
// Two men and a door. The one in front goes wherever the one behind points
// him, and he can't see where that is.
function porters(ops,dt){
  const {facts,p,game,field}=ops,lee=ops.who('lee'),f=facts.front
  // The front end swings round after the player's eyes, no faster than a man can sidestep.
  const swing=bearing(p,f),want=Math.atan2(Math.sin(p.yaw-swing),Math.cos(p.yaw-swing))
  const yaw=swing+clamp(want,-dt*1.15,dt*1.15)
  const aim=point(p.x+length*Math.sin(yaw),p.d+length*Math.cos(yaw))
  const spot={x:f.x,d:f.d}
  field.move(spot,clamp(aim.x-f.x,-dt*2.4,dt*2.4),clamp(aim.d-f.d,-dt*2.4,dt*2.4))
  const moved=Math.hypot(spot.x-f.x,spot.d-f.d)
  Object.assign(f,{x:spot.x,d:spot.d})
  const back=bearing(f,p)
  Object.assign(lee,{x:f.x,d:f.d,yaw:back,path:null,still:{x:f.x,d:f.d,yaw:back},walk:dt?Math.min(1,moved/dt/1.1):0,pose:'bear'})
  ops.hands='bear'
  facts.gap=distance(p,f)
  const mid=point((p.x+f.x)/2,(p.d+f.d)/2),low=p.crouch>.5
  facts.sink=(facts.sink??0)+(Number(low)-(facts.sink??0))*(1-Math.exp(-dt*6))
  board(ops,mid.x,mid.d,bearing(p,f),.72-.32*facts.sink,'arms',dt)
  ops.aim(point(...alley.at(-1)),'The fields','Carry her out','')
  for(const [id,{at,lines,when}] of Object.entries(steps)) if((!when || when(facts)) && distance(mid,point(...at))<2.4) ops.chat(id,lines)
  // Walked into a wall, backwards.
  if(moved<dt*.25 && p.speed>.4 && facts.gap<length-.75) facts.bump=(facts.bump??0)+dt
  else facts.bump=0
  if(facts.bump>.5){
    facts.bump=-2
    jolt(ops,ops.once('wall1')?[D('아야. …거기 담이야.','Ow. …That’s a wall.')]:[D('담.','Wall.')])
  }
  // A stone across the lane: whoever is behind has to lift his end.
  const past=(at,who)=>who.d>at.d
  if(!facts.stepDone && past(hollow.step,f)){
    ops.chat('sill',[D('턱이다. 네 쪽 들어.','There’s a step. Lift your end.')])
    ops.aim(hollow.step,'Stone step','Lift your end over it','')
    if(ops.offer('step',hollow.step,'Lift your end',{time:.5,reach:2.6,front:-1,height:.4,hands:'bear'})) facts.stepDone=1
    else if(p.d>hollow.step.d+.15){
      facts.stepDone=1
      jolt(ops,[W('아.','Ah.')])
    }
  }
  if(!facts.boughDone && mid.d>hollow.bough.d-2.6){
    // He finds it first, backwards, with a pot on his head.
    if(facts.hat && ops.once('clang')) game.emit('bell',lee,.12)
    ops.chat('duck',facts.hat?[D('…가지다. 낮춰.','…That was a branch. Get low.')]:[D('가지. 낮춰.','Branch. Get low.')])
    ops.aim(hollow.bough,'Low branch','Take her under the branch','Hold C to stay low')
    if(mid.d>hollow.bough.d-.2){
      facts.boughDone=1
      if(facts.sink<.45) jolt(ops,[W('머리…','My head…')])
      else ops.chat('under',[W('…안 깼어요.','…She’s still asleep.')])
    }
  }
  facts.carried=clamp((mid.d+79)/30,0,1)
  // Somebody who has been shaken awake at three days old says so.
  if(facts.crying>0){
    facts.crying-=dt*(p.speed<.3?1.6:.35)
    ops.aim(null,'','Stand still','She’s crying')
    if(facts.crying<=0) ops.talk([W('…쉬. 쉬.','…Hush. Hush now.')])
  }
  if(distance(mid,point(...alley.at(-1)))>2.2 && !(mid.d>-48.6)) return false
  facts.down=1
  facts.stepDone=facts.boughDone=1
  facts.porters=.5
  ops.save()
  return false
}
function jolt(ops,lines){
  const {facts,game}=ops
  facts.jolts=(facts.jolts??0)+1
  game.emit('wood',ops.who('birth'))
  ops.talk(lines,true)
  if(facts.jolts<2) return
  // Once is a bump. Twice is an outrage.
  facts.crying=2.4
  game.emit('sobs',ops.who('birth'))
  noise(ops,ops.who('birth'))
}

// Everybody is out who is coming out. Then the whistle.
function leaveNow(ops,dt){
  const {facts,game,p}=ops,came=facts.farmer==='came',boy=ops.who('dol'),lee=ops.who('lee')
  if(!facts.released){
    // Two others take the ends off them. Nobody has to put her down.
    ops.aim(null,'','Hold it there','')
    if(!handOver(ops,dt)) return false
    facts.released=1
    ops.hands=lee.pose=null
    still(ops,'lee',facts.front.x-1.3,facts.front.d+.9)
    ops.talk([U('이제 제가 들게요. 힘은 있어요.','Let me take that end. I’m strong enough.')],true)
    ops.save()
    return false
  }
  ops.aim(came || facts.counted2<2?boy:hollow.farmDoor,'Spring Hollow','See that everyone is here',came?'':'There’s still a light in the lane')
  farmer(ops,dt)
  if(!facts.counted2){
    if(!play(ops,'muster',dt,[came?[B('열한 집. 다 나왔어요.','Eleven houses. That’s all of them.')]:
      [B('열 집이에요. 허 할아버지는요?','That’s ten houses. Where’s Grandfather Heo?'),G('…불 켜져 있더라.','…His lamp’s still lit.')]])) return false
    facts.counted2=1
    facts.time.whistle=0
    game.emit('street',boy,'cluck')
    ops.talk([D('…방금 뭐야.','…What was that?'),B('배에서 난 소리예요.','That was my stomach.')])
    return false
  }
  coat(ops)
  // There is time to run back for one old man, if somebody wants to.
  const fetching=!came && p.d<-51.5 && ops.elapsed('fetch',dt)<75
  if(fetching && p.d<-53) ops.once('back',[D('야, 어디 가!','Hey! Where are you going?')])
  if(!facts.whistled){
    if(!quiet(ops) || fetching || ops.active || ops.elapsed('whistle',dt)<(facts.hen===1.5?10:4.4)) return false
    if(came && !ops.who('farmer').still && ops.elapsed('old legs',dt)<14) return false
    facts.whistled=1
    game.emit('runnerWhistle',point(2,44))
    const him=game.raid?.namIl
    ops.talk(him==='fighting'||him===undefined?[D('남일이다. …왔다.','That’s Nam-il’s whistle. …They’re here.')]:[D('휘파람이다. …왔다.','That’s the whistle. …They’re here.')],true)
    goAhead(ops)
    sling(ops,false)
    ops.save()
    return false
  }
  return quiet(ops)
}
// He says that nothing is moving under there. Something is.
function coat(ops){
  const {facts,game}=ops,boy=ops.who('dol')
  if(facts.hen===1 && !facts.whistled && ops.offer('coat',boy,'Look at his coat',{reach:2.8,height:.8})){
    facts.hen=1.5
    facts.time.whistle=0
    // The ground beside him, on the side where the player can see it.
    const line=bearing(ops.p,boy)
    facts.henGo={x:boy.x+.85*Math.cos(line),d:boy.d-.85*Math.sin(line)}
    ops.talk([J('배가 움직이는데.','Your stomach’s moving.'),B('…추워서요.','…It’s cold.')],true)
    return
  }
  if(facts.hen!==1.5 || facts.whistled) return
  ops.aim(boy,'Dol','Button her in, or let her go','She’ll be out in the fields with you')
  if(ops.offer('button',boy,'Button him up to the neck',{time:.9,reach:2.8,height:.9,hands:'fence'})){
    facts.hen=2
    game.emit('cloth',boy)
    ops.talk([G('어두우면 밤인 줄 안다. 닭은.','Keep it dark and she’ll think it’s night. Hens do.'),B('밤이잖아요.','It is night.')])
  }else if(ops.offer('henout',facts.henGo??=point(boy.x+.75,boy.d-.5),'Let the hen go',{time:.9,reach:2.9,front:.3,height:.3,hands:'lay'})){
    facts.hen=0
    facts.henAt={...facts.henGo}
    game.emit('street',boy,'cluck')
    ops.talk([J('여기가 쟤 집이야.','She lives here.'),B('…저도요.','…So do I.')],true)
  }
}
// The bridegroom has one end now and the man from the third house the other.
function handOver(ops,dt){
  const {facts,p}=ops,{door}=facts
  const [groom,man]=['groom','f2'].map(id=>ops.who(id))
  const dx=Math.sin(door.yaw),dd=Math.cos(door.yaw),side=.52
  const spots=[[groom,point(door.x-dx*length/2+dd*side,door.d-dd*length/2-dx*side)],[man,point(door.x+dx*length/2-dd*side,door.d+dd*length/2+dx*side)]]
  let there=true
  for(const [a,at] of spots){
    a.path=null
    a.hidden=false
    a.still={x:at.x,d:at.d,yaw:door.yaw}
    if(distance(a,at)>.6) there=false
  }
  return there || ops.elapsed('hand over',dt)>5
}
// She rides between them until they put her down on the far side.
export function bearers(ops,dt){
  const {facts,field}=ops
  // Both arms round the clock, until there is something heavier to carry.
  if(facts.woke && facts.wedOut && !(facts.porters>=.5)) ops.who('groom').pose=facts.clock==='left'?null:'clutch'
  if(facts.porters!==1) return
  const back=ops.who('groom'),front=ops.who('f2')
  if(!back?.hp || !front?.hp) return
  const gap=distance(front,back),step=clamp(gap-length,-dt*2,dt*3.4)
  const was=point(back.x,back.d),yaw=bearing(back,front)
  if(Math.abs(step)>.001) field.move(back,step*Math.sin(yaw),step*Math.cos(yaw))
  back.still={x:back.x,d:back.d,yaw}
  back.path=null
  back.yaw=yaw
  back.pose='bear'
  front.pose='bearBack'
  back.walk=dt?Math.min(1,distance(was,back)/dt/1.6):0
  // At the shrine they set it down, and her on it.
  if(facts.dawn && !front.path?.length && ops.elapsed('set down',dt)>1){
    facts.porters=2
    back.pose=front.pose=null
    back.still={x:back.x-.4,d:back.d-1,face:'player'}
    front.still={x:front.x+.5,d:front.d-.9,face:'player'}
    ops.who('birth').still={face:'player',seated:true}
    return
  }
  board(ops,(front.x+back.x)/2,(front.d+back.d)/2,yaw,front.path?.length?.62:Math.max(.12,(facts.door.lift??.62)-dt*.5),'pair',dt)
}
// The door has to be over the bridge before the lanterns are down in the fields.
function goAhead(ops){
  const {facts}=ops
  const cart=[[8,-44],[30,-35.4],[62,-35],[79,-39.6]]
  for(const [i,id] of ['f2',...flock.map(([id])=>id).filter(id=>id!=='f2'),'bride'].entries()){
    const a=ops.who(id)
    if(!a?.hp || a.hidden) continue
    a.still=null
    if(id==='f2') ops.send(a,cart.map(([x,d],k)=>k===3?[84.6,-41.4]:[x,d]),2.3,{errand:true})
    else if(id==='bride') ops.send(a,[...cart,[82.4,-43.4]],2.3,{errand:true})
    // They were quick enough to get across before anybody stood on the bridge.
    else ops.send(a,[...cart,[91,-32],[104,-32],[124,-33],[132+i%3,-32.4-i%4]].map(([x,d])=>[x+(i%3)*.8,d-(i%2)*.8]),2.9,{errand:true})
  }
  facts.porters=1
}
// Two men and a door can't hurry, whatever the keys say.
export function burden(ops,input){
  const {facts}=ops
  if(!facts.up || facts.released) return input
  if(facts.down) return {...input,forward:0,right:0,run:false,jump:false}
  return {...input,run:false,jump:false,fire:false,aim:false,pace:(input.pace??1)*(facts.crying>0?.3:.46)}
}

export const hollowBeats={hollow:wake,doors,carry}
