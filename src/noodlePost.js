import {bearing,clamp,distance,point} from './field.js'
import {by,play} from './cues.js'
import {pitches,town} from './marketTown.js'
import {Kitchen,code,done,fresh} from './noodleKitchen.js'
import {D,J,M,O,S,Service,T,X} from './noodleGuests.js'
import {Knocks,Wire,number} from './noodleWire.js'
import {at,behind,engage,goes,has,helperAt,quiet,see,stallUp,there,wait} from './noodleCast.js'
import {seat} from './noodleMorning.js'

const cook=(ops,slow=.9)=>{
  stallUp(ops)
  behind(ops)
  ops.kitchen=new Kitchen(ops,at(ops))
  ops.kitchen.slow=slow
  ops.service=new Service(ops)
}
const steps=(ops,name)=>ops.facts.cue?.[name]??0

// ---- Five: round glasses ------------------------------------------------------------
// He knows the cook. The cook knows him. Nobody else at the counter may.
const second=(ops,dt)=>{
  const {facts}=ops,bare=!facts.tsBowl.onion
  return [
    1.4,
    [T('……','……')],
    ...bare?[
      [D('어, 파를 안 넣었네. 저희 주방장이 가끔 귀가…','Oh, he’s left out the onion. Our cook doesn’t always hear…'),T('…이대로가 좋소.','…I like it like this.')],
      1.6
    ]:[
      // Along the rim, one by one, like handwriting.
      ()=>{facts.rim=1},
      2.2,
      [D('파 싫어하세요?','Not fond of onion?'),T('…먹어 주던 친구가 있었는데.','…I used to have a friend who ate it for me.')],
      1,
      [D('그 친구는 요즘 뭐 합니까?','What’s he up to these days?')],
      2.6,
      ()=>{facts.rim=0;facts.ateOnion=1},
      1.4,
      [T('…맵네.','…It’s spicy.'),D('그건 파인데요.','That’s onion, sir.')]
    ],
    [T('…국물이 멸치군.','…This broth’s made with anchovies.'),D('저 친구 어머니 솜씨예요. 이상하죠?','That’s how his mother makes it. Odd, isn’t it?'),T('아니.','No.')],
    1.2,
    [T('가게 이름이 뭐요.','What’s this place called?'),D('동욱면옥이요!','Dong-wook’s!'),J('그냥 국수요.','Just “noodles”.')],
    [T('…둘 중에 어느 쪽이오.','…Which of the two?'),D('아직 재판 중입니다.','It’s still before the court.'),T('…그런 건 오래 걸리오.','…Those take a long time.')],
    1,
    [D('손에 먹물이… 글 쓰는 분이세요?','That’s ink on your hands. Are you a writer?'),T('…적기만 합니다.','…I only copy things down.')]
  ]
}
// Out of the front door, like anybody who has been smelling it all day.
export function setOut(ops){
  const c=at(ops)
  engage(ops,'taesik')
  Object.assign(ops.who('taesik'),{pose:null})
  goes(ops,'taesik',[[8.2,38.95],[7.2,39.95],[3.8,39.95],[c.d>25?.8:1,c.d>25?37:30],[c.x,c.d+3.4]],2.4)
}
export const glasses={
  enter(ops){
    const {facts}=ops,k=facts.k
    facts.table=[null,null,null]
    facts.guest=null
    facts.k={...fresh(),cut:k?.cut??0,made:k?.made??0,dirty:k?.dirty??0}
    if(!facts.setout) setOut(ops)
    ops.talk([D('한가하네. 이게 부자의 기분이구나.','It’s quiet. So this is how rich people feel.'),J('얼마 벌었는데?','How much have we made?'),D('장부에 있어.','It’s in the books.'),J('장부 어디 있냐니까.','And where are the books?'),D('머릿속에. 불이 나도 안 타.','In my head. Fireproof.')])
  },
  resume(ops){
    cook(ops)
    const g=ops.facts.guest
    if(g?.s==='on') ops.service.perch(ops.who('taesik'),1,1)
  },
  update(ops,dt){
    const {facts,game,kitchen,service}=ops,{k}=facts,him=ops.who('taesik'),sarge=ops.who('sarge')
    ops.dt=dt
    kitchen.boil(dt)
    const near=distance(him,at(ops))<9
    if(near && !facts.ordered) ops.chat('seen',[D('저기 안경. 순사네 서기야. …웃어.','Glasses, coming this way. The police clerk. …Smile.')])
    const on=facts.left?true:seat(ops,service,'taesik')
    if(!facts.ordered){
      see(ops,on?{...him,y:1.3}:kitchen.place(k.cut?'pot':'board'),on?'A customer':'Get the next pot ready','')
      kitchen.work(dt,{chores:true})
      if(!on || !play(ops,'sits',dt,[
        // The steam has got him. He takes them off and wipes them.
        ()=>{facts.fog=1;him.pose='tend'},
        1.1,
        [D('어서 오세요! 한 그릇 드릴까요?','Welcome! A bowl, sir?')],
        .6,
        ()=>{facts.fog=0;him.pose=null},
        1.4,
        [T('……','……'),T('…하나 주시오.','…One. Please.')],
        .8,
        [D('아는 사람이야?','You know him?'),J('…손님이야.','…A customer.')]
      ])) return false
      facts.ordered=1
      ops.save()
    }
    if(!facts.tsBowl){
      see(ops,k.bowl?{...him,y:1.3}:kitchen.place(k.lifted?'bowl':k.pot?'pot':'board'),'Make him a bowl','')
      const act=kitchen.work(dt,{guests:[{i:'taesik',label:'Put it in front of him',who:{x:him.x,d:him.d}}]})
      if(ops.elapsed('slowpoke',dt)>40) ops.chat('patient',[T('…천천히 하시오. 나도 급하지 않소.','…Take your time. I’m in no hurry to go back.')])
      if(act?.did!=='give') return false
      facts.tsBowl=act.bowl
      facts.k.bowl=null
      game.held=null
      if(!act.bowl.onion) game.deeds.add('noOnion')
      him.eating=true
      ops.save()
    }
    // Whoever is looked at and has nothing to hide goes on working.
    see(ops,{...him,y:1.3},facts.left?'':facts.came?'Keep working':'',facts.left||ops.active?'':k.dirty>0?'Bowls in the water, dough on the board':k.cut<6?'Dough on the board':'A cloth for the counter')
    kitchen.work(dt,{only:['board'],chores:true,ahead:6})
    if(!facts.left){
      if(facts.rim) facts.table[1]={code:code(facts.tsBowl,1,1)}
      else facts.table[1]=null
      him.eating=!facts.rim
      const c=at(ops),spot=point(c.x-1.7,c.d+2.6)
      const ate=play(ops,'eats',dt,second(ops,dt))
      // Somebody has noticed that the interpreter is taking a long time.
      if(!facts.came && steps(ops,'eats')>=(facts.tsBowl.onion?10:5)){
        facts.came=1
        engage(ops,'sarge')
        goes(ops,'sarge',[[9.4,41.6],[8.4,39.95],[3.8,39.95],[.2,c.d>25?37:30],[spot.x,spot.d+1]],3.3)
      }
      if(facts.came===1 && there(ops,'sarge')) facts.came=2,wait(ops,'sarge',spot.x,spot.d),ops.save()
      if(!ate || facts.came!==2) return false
      if(!play(ops,'permit',dt,[
        [M('おい。この屋台、許可はあるのか。','You there. Got a permit for this?')],
        [D('…뭐래?','…What’s he say?')],
        1,
        ()=>{him.eating=false;facts.table[1]={code:code(facts.tsBowl,1,0)}},
        // In the voice he keeps for work.
        [T('허가증을 보여라.','Show your permit.'),D('…국수는 있는데요.','…I’ve got noodles.')],
        [T('너, 여기서 뭐 하는 거야. 해 지기 전에 떠나.','You. What are you doing here. Be gone before dark.')],
        1.2,
        [M('なぜ返事をしない。','Why doesn’t he answer?'),T('……','……'),T('耳が聞こえないそうです。','They say he’s deaf, Sergeant.')],
        1.1,
        [M('ほう。聞こえない。','Is he. Deaf.'),M('ちょうどいい。十杯だ。そいつに運ばせろ。','Perfect. Ten bowls. Have him carry them in.')],
        [D('…열? 열 그릇이요? 십?','…Ten? Ten bowls? Ten?'),T('…저 창 밑으로 옮겨서 하시오. 식으면 화내니까.','…Move your cart under that window. He gets angry if his food’s cold.')],
        ()=>{goes(ops,'sarge',[[1,at(ops).d>25?37:30],[3.8,39.95],[7.2,39.95],[9.4,41.8],[town.table.x+1.6,42.4]],2.4)},
        1.4,
        ()=>{facts.permit=1;game.emit('scrape',him);him.pose='write'},
        2.4,
        ()=>{him.pose=null;him.eating=true;facts.table[1]=null},
        [T('하루짜리요.','A permit. It’s good for one day.'),D('글씨가… 우와.','That handwriting… wow.')],
        1
      ])) return false
      facts.left=1
      him.eating=false
      facts.table[1]={code:'00000'}
      const g=facts.guest
      g.s='up'
      g.t=0
      ops.save()
    }
    const g=facts.guest
    g.t+=dt
    if(g.s==='up'){
      service.perch(him,1,1-Math.min(1,g.t/.8))
      if(g.t<.9) return false
      g.s='off'
      Object.assign(him,{still:null,seated:false,lift:0})
      goes(ops,'taesik',[[at(ops).x-1,at(ops).d>25?37:30],[3.8,39.95],[7.2,39.95],[8.3,38.4],[9.05,36.4]],1.8)
    }
    return play(ops,'after',dt,[
      .6,
      [D('저기요! 이거 너무 많아요! 거스름돈!','Sir! This is far too much! Your change!'),T('…다음에.','…Next time.')],
      1.2,
      [D('다 먹었어. 국물까지.','He finished it. Even the broth.'),J('…응.','…Yes.')],
      [D('연필도 두고 갔네.','He’s left his pencil, too.'),J('…내가 가질게.','…I’ll take it.')],
      ()=>{facts.ear=1},
      ...facts.first==='window'?[[D('창 밑이면… 우린 벌써 창 밑인데.','Under the window… we’re already under the window.'),J('그러네.','So we are.')]]:[[D('창 밑이래. 하필.','Under the window, he says. Of all places.'),J('하필.','Of all places.')]]
    ])
  },
  skip(ops){Object.assign(ops.facts,{left:1,permit:1,ear:1})}
}

// ---- Six: ten bowls and an iron finger ---------------------------------------------------
const misheard={rain:[J('비 온대.','The telegraph says rain.'),D('누가 물어봤어?','Who asked?')],persimmon:[J('…감 얘기야. 여드레에 온대.','…This one’s about persimmons. They’re coming on the eighth.'),D('전쟁하는 놈들이 감을 먹어?','They’re fighting a war and ordering persimmons?')],
  willow:[J('야나… 버들이다. 다른 동네야.','“Yana”… that means willow. That’s a different village.')]}
export const wire={
  place:'Under the telegraph window',
  from:[pitches.window.x,pitches.window.d,.35,-.1],
  enter(ops){
    const {facts}=ops,h=pitches.window
    facts.pitch='window'
    facts.table=[null,null,null]
    // Whatever he cut while he was being looked at.
    facts.k={...fresh(),cut:Math.max(3,Math.min(6,facts.k?.cut??0))}
    facts.ten=0
    wait(ops,'lee',h.x-1.34,h.d-.3)
    wait(ops,'mentor',-2.4,35.6,2.2,{seated:true})
    engage(ops,'taesik')
    engage(ops,'sarge')
    Object.assign(ops.who('taesik'),{x:9.05,d:36.4})
    wait(ops,'taesik',9.05,36.4,1.3,{pose:'note'})
    Object.assign(ops.who('sarge'),point(town.table.x+1.6,town.table.d+1))
    wait(ops,'sarge',town.table.x+1.6,town.table.d+1,Math.PI,{seated:true})
  },
  resume(ops){
    ops.barrow=null
    cook(ops,.8)
    ops.wire=new Wire(ops,town.window)
  },
  update(ops,dt,input){
    const {facts,game,kitchen,wire:w}=ops,{k}=facts,pane={...town.window,y:1.5}
    kitchen.boil(dt)
    w.update(dt)
    if(w.over) w.t=0,w.i=0,w.now=null,facts.loops=(facts.loops??0)+1
    // What has come down the wire so far, for whoever would rather look.
    const word=w.word
    ops.dots=word?marks(w):''
    ops.once('ten',[D('열 그릇. 한 솥에 셋이니까… 몇 솥이야?','Ten bowls. Three to a pot, so… how many pots?'),J('네 솥.','Four.'),D('장부 담당이 그걸 모르면 어떡해.','What kind of bookkeeper doesn’t know that?'),S('짚신 있소. …귀는 창에다 두고.','Straw shoes. …Keep an ear to that window.')])
    if(facts.ten<10){
      const act=kitchen.work(dt,{batch:3,finish:true,only:['board','pot','water']})
      if(act?.did==='lift'){
        const n=Math.min(10-facts.ten,k.lifted.n)
        facts.ten+=n
        facts.tenC=Math.min(facts.tenC??9,k.lifted.glue?1:k.lifted.c)
        k.lifted=null
        ops.talk([[D('셋! 고명은 내가 할게.','Three! I’ll put the toppings on.')],[D('여섯. 우리 진짜 가게 같다.','Six. We look like a real shop.')],[D('아홉. 하나 남았다.','Nine. One to go.')],[D('열! 두 그릇은 내 거고.','Ten! And two for me.')]][Math.min(3,Math.ceil(facts.ten/3)-1)])
        if(facts.ten>=10) facts.k.cut=0
        ops.save()
      }
    }
    if(!facts.heard){
      const looking=ops.gaze(pane,1.5)>.93
      see(ops,facts.ten>=10 || looking?pane:kitchen.place(k.pot?'pot':'board'),facts.ten<10?'Ten bowls, and listen for Spring Hollow':'Listen for Spring Hollow',ops.dots||'Look at the window when you hear   ━ ● ━ ● ━   ━')
      if(looking && word && ops.offer('that',pane,'That’s it',{reach:4.6,front:.2,height:1.4})){
        if(word.id==='spring') caught(ops)
        else if(quiet(ops)) facts.misses=(facts.misses??0)+1,ops.talk(misheard[word.id])
      }
      // Nobody has sung that tune as often as he has.
      if(!facts.heard && word?.id==='spring' && word.number && ((facts.loops??0)>0 || (facts.misses??0)>3) && quiet(ops)){
        ops.talk([D('야. …저거 내 노래 아니야?','Hey. …Isn’t that my song?'),J('……','……'),J('…맞아. 네 노래야.','…It is. It’s your song.')])
        caught(ops,true)
      }
      return false
    }
    // The number is still coming. Watch the arm, and count the short ones.
    if(!facts.counted){
      see(ops,pane,'Count the short ones in front of each number',ops.dots)
      if(word || !quiet(ops)) return false
      facts.counted=1
      ops.talk([D('며칠이래?','What day is it?'),S('짚신 있소.','Straw shoes.')])
      ops.save()
    }
    if(!facts.told) return telling(ops,dt,input),false
    if(facts.ten<10){
      see(ops,kitchen.place(k.pot?'pot':'board'),'Ten bowls for the post','')
      return false
    }
    return quiet(ops)
  },
  leave(ops){ops.dots='';ops.wire=null},
  skip(ops){Object.assign(ops.facts,{pitch:'window',ten:10,heard:1,counted:1,told:1})}
}
const marks=w=>{
  const now=w.now
  if(!now) return ''
  const seen=w.heard??={n:-1,list:[]}
  if(seen.n!==now.n) Object.assign(seen,{n:now.n,list:[]})
  if(seen.last!==now){
    seen.last=now
    if(now.number && !seen.list.includes('   ')) seen.list.push('   ')
    seen.list.push(now.span>.2?'━':'●')
  }
  return seen.list.join(' ')
}
function caught(ops,sung){
  ops.facts.heard=1
  ops.dots=''
  if(!sung) ops.talk([J('…샘골이다.','…That’s Spring Hollow.'),D('뭐? 어디?','What? Where?'),J('네 노래. 저기서 치고 있어.','Your song. They’re playing it in there.')],true)
  ops.save()
}
function telling(ops,dt,input){
  const {facts,game,kitchen}=ops,board=kitchen.place('board'),knocks=ops.knocks??=new Knocks()
  see(ops,board,'Chop the date for Seong-ho','Tap E: the first number, a pause, then the second')
  if(!quiet(ops)) return
  const said=knocks.update(input,dt,1.7)
  if(knocks.struck) game.emit('chop',board),kitchen.knife=ops.clock
  if(knocks.marks.length) ops.hint='●'.repeat(knocks.marks.length)
  // They send it again, for whoever was slow the first time.
  else if(ops.wire.word?.id==='spring') ops.hint=ops.dots
  if(!said) return
  const n=number(said)
  facts.wrong=(facts.wrong??0)+Number(n!==12)
  if(n!==12 && facts.wrong<3){
    ops.talk(n===3?[S('…사흘?','…The third?'),D('사흘은 지났는데.','The third’s been and gone.')]:n===21?[S('…스무하루?','…The twenty-first?'),J('거꾸로 쳤다.','I tapped it backwards.')]:
      facts.wrong===1?[S('뭐라고?','What was that?'),J('짧은 게 하나였고… 그다음은 둘.','One short one, it was… and then two.')]:[S('안 들려.','Can’t hear you.'),D('달구지 영감이 뭐랬더라. 새벽에 빈 달구지.','What did the carter say? Empty carts, before light.')])
    return
  }
  facts.told=1
  ops.talk(n===12?[S('열이틀. …신발 값 깎아 달라고? 안 돼.','The twelfth. …You want the shoes cheaper? No.'),D('귀도 밝으시네.','Nothing wrong with his ears.')]:
    [D('열두 켤레요! 열두 켤레 삼으셨다면서요!','Twelve pairs! You said you made twelve pairs!'),S('…열이틀.','…The twelfth.')])
  ops.save()
}

// ---- Seven: hot, full, and through a door --------------------------------------------------
export const doorway=point(4.7,39.95)
const load=(ops)=>{
  const {facts}=ops
  let s=''
  for(let i=0;i<10;i++) s+=i<10-(facts.lost??0)?'1':'0'
  ops.carry({kind:'stallTray',turn:s},.74)
}
// Ten bowls lean the other way from every turn and every start.
function balance(ops,dt,input){
  const {p,facts,game}=ops,b=ops.tray??={x:0,vx:0,yaw:p.yaw,speed:0,calm:0}
  const turn=Math.atan2(Math.sin(p.yaw-b.yaw),Math.cos(p.yaw-b.yaw))/Math.max(dt,.001),jolt=((p.speed||0)-b.speed)/Math.max(dt,.001)
  b.yaw=p.yaw
  b.speed=p.speed||0
  const push=clamp(turn,-4,4)*.62*(.35+b.speed*.4)+clamp(jolt,-9,9)*.03+.3*Math.sin(ops.clock*2.1)*Math.min(1,b.speed)
  b.vx+=(push-b.x*15-b.vx*3.2)*dt
  b.x+=b.vx*dt
  ops.tilt=b.x*1.5
  b.calm-=dt
  if(Math.abs(b.x)>.13 && b.calm<0) b.calm=.7,game.emit('slosh',p)
  if(Math.abs(b.x)<.27 || (facts.lost??0)>=3 || b.spilt>ops.clock-3) return
  b.spilt=ops.clock
  facts.lost=(facts.lost??0)+1
  game.emit('ceramic',p)
  load(ops)
  ops.talk([[D('아홉 그릇도 많아.','Nine’s still a lot.')],[D('여덟… 여덟은 복이 있는 숫자래.','Eight… I hear eight’s lucky.')],[D('준서야. 국수는 그릇에 담는 거야.','Jun-seo. Noodles go in the bowls.')]][facts.lost-1],true)
}
export const tray={
  enter(ops){
    const {facts}=ops
    ops.seat=null
    ops.set('postdoor','closed')
    facts.lost=0
    facts.tray=0
    ops.talk([D('기억해. 넌 귀가 안 들려.','Remember, you’re deaf.'),J('응.','Right.'),D('방금 들었잖아.','You just heard me.'),J('……','……'),D('그래. 그거야.','There. That’s it.')])
  },
  resume(ops){
    const {facts}=ops
    stallUp(ops)
    ops.tray=null
    if(facts.tray===1) load(ops)
    // There is just room to come out from behind it.
    if(!facts.tray) ops.seat=null
  },
  update(ops,dt,input){
    const {facts,p,game}=ops,lee=ops.who('lee'),sarge=ops.who('sarge'),{table}=town
    if(!facts.tray){
      const on=point(at(ops).x-1.05,at(ops).d-.75)
      ops.aim({...on,y:.9},'','Pick up the tray','')
      ops.traySpot=on
      if(!ops.offer('lift',on,'Lift the tray',{time:.9,reach:2.2,front:.2,height:.9})) return false
      facts.tray=1
      load(ops)
      game.emit('bowl',p)
      goes(ops,'lee',[[.9,31],[1.4,37.6],[3.2,41.6]],2.3)
      ops.save()
      return false
    }
    if(facts.tray===1) balance(ops,dt,input)
    if(there(ops,'lee') && lee.d>41 && !lee.still) wait(ops,'lee',3.3,41.6)
    if(!facts.inside){
      ops.aim(doorway,'Police post','Take the ten bowls in',p.speed>2 || Math.abs(ops.tilt??0)>.16?'Slowly. Let the broth settle':'')
      if(!by(ops,doorway,2.1)) return false
      // Both hands are full. There is another end to him.
      const away=Math.cos(bearing(p,doorway)-p.yaw)<-.45
      ops.aim(doorway,'','Open the door with your back',away?'Hold E and step back':'Turn round first')
      if(!away || !ops.offer('door',doorway,'Lean on it',{time:.6,pull:true,reach:2.3,front:-1,height:1})) return false
      facts.inside=1
      ops.set('postdoor','open')
      game.emit('door',doorway)
      ops.save()
      return false
    }
    const mess=point(9.35,42.35)
    if(!facts.set10){
      ops.aim(point(table.x,table.d),'','Put the tray on the long table','')
      // A man in a corridor with a coin and an idea.
      if(!facts.tested){
        if(!facts.sargeOut && p.x>4.4){
          facts.sargeOut=1
          sarge.still=null
          goes(ops,'sarge',[[9.6,42],[10.5,39.95]],1.7)
        }
        if(there(ops,'sarge') && facts.sargeOut && !sarge.still) wait(ops,'sarge',10.6,39.95)
        if(p.x>7.6 && facts.sargeOut) return deaf(ops,dt),false
        return false
      }
      if(!quiet(ops) && !facts.turned){}
      if(!ops.offer('down',point(table.x,table.d-.4),'Set it down',{time:.8,reach:2.2,front:.1,height:.5})) return false
      facts.set10=1
      facts.tray=2
      ops.carry(null,0)
      game.emit('bowl',table)
      ops.tilt=0
      goes(ops,'lee',[[3.6,39.95],[7.2,39.95],[9.3,41.2],[7.4,42.2]],2.6)
      for(let i=0;i<3;i++) ops.who('mess'+i).eating=true
      ops.save()
      return false
    }
    if(there(ops,'lee') && !lee.still) wait(ops,'lee',7.4,42.2)
    ops.aim(lee,'Dong-wook','','')
    return play(ops,'served',dt,[
      ops=>!!lee.still || ops.elapsed('late',dt)>9,
      [D('맛있게들 드세요! …뭐라고 하든 웃어.','Enjoy, gentlemen! …Whatever they say, smile.')],
      ...facts.lost?[[M('……七つか、八つしかないぞ。','…There aren’t ten here.'),D('열 그릇 맞습니다! 나머지는 문 앞에 있어요!','All ten, sir! The rest are by the door!')]]:[[M('……うまい。くそ。','…It’s good. Damn it.')]],
      [D('이건 전신 기사님 거. 방에서 드신대.','This one’s for the telegraph man. He eats at his desk.')],
      ()=>{facts.officeBowl=1;ops.game.held={kind:'stallBowl',turn:'21200'};ops.game.emit('bowl',p)}
    ])
  },
  leave(ops){ops.tray=null;ops.tilt=0},
  skip(ops){Object.assign(ops.facts,{tray:2,inside:1,tested:1,set10:1,lost:0})}
}
// Everything in him wants to turn round. Every key on the board says the same.
function deaf(ops,dt){
  const {facts,game,p}=ops,test=ops.test??={s:0,t:0},sarge=ops.who('sarge'),behind=point(p.x-1.6,39.95)
  test.t+=dt
  const flinch=line=>{
    facts.turned=1
    ops.talk(line,true)
  }
  if(test.s===0){
    ops.aim(sarge,'Sergeant','','')
    if(quiet(ops)) ops.once('oi',[M('おい。耳の悪いの。','Hey. You, the deaf one.')])
    if(test.t>2.6 && quiet(ops)){
      Object.assign(test,{s:1,t:0,yaw:p.yaw})
      game.emit('coin',behind)
      ops.coin={...behind}
      ops.prop('coin','coins',behind.x,behind.d,{y:.02,spec:{count:1}})
    }
  }else if(test.s===1){
    // A silver yen, rolling. It takes a long time to stop.
    ops.aim(sarge,'Sergeant','','')
    const turn=Math.abs(Math.atan2(Math.sin(p.yaw-test.yaw),Math.cos(p.yaw-test.yaw)))
    if(!facts.turned && (turn>1.15 || ops.offer('coin',{...behind},'Pick up the coin',{reach:4,front:-1,height:.1}))) flinch([M('……ほう。','…Well, well.')])
    if(test.t>3 && quiet(ops)) Object.assign(test,{s:2,t:0}),ops.talk([M('毒は入れたか。','Did you poison it?')])
  }else if(test.s===2){
    ops.aim(sarge,'Sergeant','','')
    if(!facts.turned && ops.offer('shake',sarge,'Shake your head',{reach:7,front:-1,height:1.3})) flinch([M('……聞こえてるじゃないか。','…So you can hear.')])
    if(test.t>3.6 && quiet(ops)){
      facts.tested=1
      ops.talk(facts.turned?[M('ははは！…あとで話そう。食ってからだ。','Ha! …We’ll have a talk, you and I. After I’ve eaten.')]:[M('……つまらん。','…How dull.'),M('通れ。冷める。','Go on. It’s getting cold.')])
      goes(ops,'sarge',[[9.7,41],[11.9,42.2],[12.1,44.4],[town.table.x+1.6,town.table.d+1]],2)
      ops.unprop('coin')
      ops.save()
    }
  }
}
