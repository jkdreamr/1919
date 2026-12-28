import {bearing,clamp,distance,point} from './field.js'
import {setPage} from './book.js'
import {dots,read,same,timing} from './rhythm.js'
import {ahead,by,play} from './cues.js'
import {Head} from './gestures.js'

// The days before the fire. A nail comes out of a wall, goes past two guards in
// a bucket of rice, and opens a door or a grating for somebody. What he gives,
// says and keeps back in here decides who is on his feet that night.
//   nail     1 in his hand, 2 in the rice, 3 given (nailTo), 0 lost
//   white    Min-jae's white rice: 1 in his hand, 3 given (fed), 0 gone
//   struck   {cell1:1} who was beaten for it
const say=name=>(ko,en)=>name+'|'+ko+'|'+en
const J=say('Jun-seo'),M=say('Min-jae'),P=say('Prisoner'),T=say('Printer'),S=say('Schoolmaster')
const K=say('Tae-sik'),I=say('Inspector')
const U=say('Student'),B=say('Boatman'),W=say('Porter'),G=say('Guard'),C=say('Clerk')

export const bunk=[-3.2,-.5,1.35,-.02]
export const tub=point(-1.95,16.35)
const nailed=point(-3.25,-2.3),wall=point(-3.25,2.3),bars=point(-2.6,.25)
// Nobody in here has a face at night, so everybody has a knock.
export const knocks={old:'',printer:'LS',teacher:'LLL',brothers:'SLS',friend:'LL',warning:'S'}
const cells={old:point(3.12,0),printer:point(-3.12,5),teacher:point(3.12,10),brothers:point(-3.12,10),friend:point(-3.12,15)}

const shut=(ops,id,state)=>{if(ops.thing(id).state!==state) ops.set(id,state)}
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
const turnTo=(a,yaw,dt,rate=4)=>{a.yaw+=clamp(angle(yaw-a.yaw),-dt*rate,dt*rate)}
// The block door opens for whoever is on his way through it and nobody else.
function doorway(ops){
  const through=['guard','corporal','clerk','taesik'].map(id=>ops.who(id)).some(a=>a?.hp && !a.hidden && a.path?.length && a.d>32.6 && a.d<40)
  const led=ops.game.step.event==='interpret' && (ops.p.d<37.4 && !(ops.who('corporal')?.d<30))
  shut(ops,'corridor',through||led?'open':'barred')
}
function post(ops,x,d,yaw,props={}){
  return Object.assign(ops.who('guard'),{x,d,yaw,hidden:false,path:null,still:null,seated:false,lantern:false,dest:null,waypoint:null,watch:false,staged:false,calm:false,notice:0},props)
}
// A stick through the bars, or across the back.
function blow(ops,hurt=20){
  const {p,game}=ops
  p.hp=Math.max(35,p.hp-hurt)
  game.emit('slap',p)
  game.emit('hurt')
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
    if(now<beats.at(-1)+.7) return false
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
// Two quick knocks, from whoever is next to him: a guard.
export function warn(ops,at){
  ops.warnedAt=ops.clock
  ops.second={at,left:.25}
  ops.game.emit('tap',at)
}
export function tapping(ops,dt){
  const {second}=ops
  if(second && (second.left-=dt)<=0) ops.game.emit('tap',second.at),ops.second=null
  return ops.clock-(ops.warnedAt??-9)<1.9
}

// --- The first night ------------------------------------------------------
// The nail comes out a quarter of a turn at a time. Two knocks from next door
// are all the warning there is: get down, and leave it alone.
const turns=8
function round(ops,dt){
  const {facts,p,game}=ops,guard=ops.who('guard'),first=!facts.passes
  if(!facts.coming){
    // He comes back while there is still a nail to catch somebody at.
    if(first?!facts.turned:facts.turned>=turns && facts.passes>1 || ops.elapsed('again',dt)<6.5) return
    Object.assign(facts,{coming:1,knocked:0,rapped:0,hit:0})
    for(const id of ['again','up','there']) facts.time[id]=0
    ops.send(guard,[[-.3,20],[-.9,2.4],[-1.15,.9]],first?2.7:3.3)
  }else if(facts.coming===1){
    if(!facts.knocked && guard.d<(first?24:18)){
      facts.knocked=1
      warn(ops,wall)
      if(first) ops.talk([P('간수야. 얼른 눕게!','A guard. Get down, quick!')],true)
    }
    if(guard.path?.length || guard.d>3) return
    turnTo(guard,-Math.PI/2,dt,5)
    const there=ops.elapsed('there',dt)
    if(p.crouch<.5 || ops.active){
      const up=ops.elapsed('up',dt)
      if(up>.5 && !facts.rapped){
        facts.rapped=1
        game.emit('knock',bars)
        ops.talk([G('寝ろ！','Lie down!')],true)
      }
      if(up>1.7 && !facts.hit){
        facts.hit=1
        facts.turned=Math.max(0,facts.turned-1)
        blow(ops)
      }
    }
    if(there<(first?2.8:2.2)) return
    facts.coming=2
    ops.send(guard,[[-.6,3],[-.2,20],[0,33.4]],2.8)
    ops.save()
  }else if(guard.d>10) facts.coming=0,facts.passes++
}
// What people say when somebody takes a knock that is already in use.
const taken=[
  ['old',P('그건 내 걸세. 다르게 해 보게.','That one is mine. Try another.')],
  ['warning',T('그건 간수가 온다는 뜻이네.','That one means a guard is coming.')],
  ['printer',T('그건 내 걸세. 다르게 해 보게.','That one is mine. Try another.')],
  ['teacher',S('그건 내 것이오.','That one is mine.')],
  ['brothers',T('그건 형제 걸세.','That one belongs to the brothers.')]
]
const night={
  hour:'night',
  skip(ops){
    shut(ops,'cellW0','open')
    ops.facts.nail??=1
  },
  enter(ops){
    const {p}=ops
    Object.assign(ops.facts,{turned:0,passes:0,coming:0,answered:0})
    if(p.x>-2.7 || Math.abs(p.d)>1.9) Object.assign(p,{x:bunk[0],d:bunk[1],yaw:bunk[2],pitch:bunk[3]})
    post(ops,-.2,20,0,{lantern:true})
    ops.send(ops.who('guard'),[[0,33.4]],1.7)
  },
  resume(ops){shut(ops,'cellW0','barred')},
  leave(ops){
    ops.unprop('nail','hole')
    ops.game.held=null
  },
  update(ops,dt){
    const {facts,game,p}=ops,loud=tapping(ops,dt)
    round(ops,dt)
    const left=turns-facts.turned,danger=facts.coming===1 && facts.knocked
    if(left>0){
      if(ops.offer('pry',nailed,'Twist the nail loose',{time:1.9,height:1.2,reach:1.8,hands:'pry'})){
        facts.turned++
        ops.spent=false
        game.emit(facts.turned===turns?'switch':'scrape',nailed)
        ops.save()
      }else if(ops.active && ops.holding==='pry' && Math.floor(ops.held/.5)!==Math.floor((ops.held-dt)/.5)) game.emit('creak',nailed)
    }
    // It stands a little further out of the wall every time, until it is his.
    const out=ops.active && ops.holding==='pry'
    ops.prop('hole','rust',nailed.x-.12,-2.322,{y:1.49})
    if(left>0) ops.prop('nail','spike',nailed.x-.12,-2.33+.07*facts.turned/turns,{y:1.49,roll:.7*facts.turned,hidden:out})
    else ops.unprop('nail')
    game.held=left>0 || p.crouch>.5?null:{kind:'nail'}
    // He is told about the others while he works, or while he lies there.
    // Nobody whispers or knocks while he is at the bars.
    const told=!danger && play(ops,'night',dt,[
      ()=>facts.passes>0 && undefined,
      [T('우린 밤마다 두드리네. 누가 아직 살아 있는지.','We knock every night, to hear who is still alive.'),
        J('민재… 제 친구 민재도 같이 묶여 왔어요.','Min-jae… My friend Min-jae was tied to the same rope.')],
      heard('printer',cells.printer,'The printer'),
      heard('teacher',cells.teacher,'The schoolmaster'),
      heard('brothers',cells.brothers,'The two brothers'),
      [T('형제 다음 방은 늘 대답이 없네. 자네가 두드려 보게.','The cell past the brothers never answers. You try. Knock.')],
      ()=>{
        const mine=knocking(ops,'Knock on the wall') ?? (ops.elapsed('choose',dt)>30?'LSSL':null)
        if(mine==null) return false
        const wrong=taken.find(([id])=>same(knocks[id],mine))?.[1]
        facts.tries=(facts.tries??0)+1
        facts.time.choose=0
        if(wrong && facts.tries<3) return ops.talk([wrong]),false
        facts.mine=mine.slice(0,7)
        ops.save()
      },
      heard('mine1',cells.printer,'Your knock',ops=>ops.facts.mine),
      heard('mine3',cells.friend,'Your knock',ops=>ops.facts.mine),
      1.8,
      heard('friend',cells.friend,'The silent cell'),
      [J('세 번. …박, 민, 재.','Three knocks. …Park, Min, Jae.'),
        J('민재예요! 살아 있어요!','It’s Min-jae! He’s alive!')],
      ()=>{facts.answered=1}
    ])
    if(danger) ops.aim(null,'','Get down before the guard sees you','Hold C')
    else if(facts.cue?.night===6 && !game.queue.length) ops.aim(wall,'Wall','See if Min-jae answers','Tap E in any rhythm, then wait')
    else if(left>0) ops.aim(nailed,'Nail','Pull the nail out of the wall','')
    else ops.aim(null,'','Stay down until he has gone','')
    if(ops.dots) ops.hint=ops.dots
    if(loud) ops.hint='●●'
    if(left>0 || !told || facts.coming || facts.passes<2) return false
    facts.nail=1
    return play(ops,'out',dt,[
      [P('그건 끝방 짐꾼한테 주게. 그걸로 문을 열 사람일세.','Give that to the porter in the last cell. He can open a door with it.'),
        P('내일 아침엔 자네가 밥을 나르게. 그럼 볼 수 있네.','Carry the rice tomorrow morning. Then you can see him.')]
    ])
  }
}

// --- The rice -------------------------------------------------------------
// Seven bowls. It was nine yesterday.
const queue=['cell0','cell1','cell2','cell3','cell4','cell5','cell6']
const who={cell0:'the old man',cell1:'the printer',cell2:'the schoolmaster',cell3:'Min-jae',cell4:'the student',cell5:'the boatman',cell6:'the porter'}
const table={
  cell0:()=>[P('간수가 등을 보일 때만 움직이게.','Only do it while his back is turned.')],
  cell1:()=>[T('바닥에 놔 주게. 손을 못 쓰네.','Put it on the floor. I can’t use my hands.'),
    T('전단을 누가 받아 갔는지 대라고 하더군.','They wanted the name of everyone who took a handbill.'),
    T('한 사람도 안 댔네. 자네한테도 물을 걸세.','I gave them nobody. They’ll ask you, too.')],
  cell2:()=>[S('오늘 밤 서기가 이름을 부를 거요.','Tonight a clerk will call out our names.'),
    S('일본말로 읽소. 자네는 ‘칸 슌즈이’요.','He reads them in Japanese. You will be “Kan Shunzui.”')],
  cell3:()=>[M('…준서야.','…Jun-seo.'),
    K('박민재, 다 썼어? 종이 걷어 오래.','Park Min-jae. Finished writing? He wants the paper.'),
    M('쓰면 흰쌀밥을 줘.','If I write, they give me white rice.'),
    M('밥 식는다. 이건 옆방 애 갖다줘. 밤새 울더라.','The rice is getting cold. Give this to the kid next door. He cried all night.'),
    K('…난 못 봤다.','…I didn’t see that.')],
  cell4:()=>[U('형. 저 이름을 세 개나 댔어요.','I gave them names. Three of them.'),
    U('다 돌아가신 분들이에요. 그럼 아무도 안 잡혀가요.','They’re all dead already. So nobody gets arrested.')],
  cell5:({nail})=>[B('난 두만강 뱃사공일세.','I’m a boatman, from the Tumen River.'),
    ...nail===1||nail===2?[B('아침마다 마당 하수구를 치네. 못만 있으면 창살을 빼 놓지.','I clean the yard drain every morning. With a nail, I could work the grating loose.')]:[]],
  cell6:({nail})=>[W('열쇠는 간수 방에 걸려 있네. 저 문 밖일세.','The keys hang in the guardroom, just past that door.'),
    ...nail===1||nail===2?[W('못만 있으면 이틀 밤에 이 문을 여네.','With a nail, I’d have this door open in two nights.')]:[]]
}
// Who can do something with a nail, and who can't stay on his feet without a
// decent meal.
const handy={
  cell5:B('됐네. 마당에 나오거든 동쪽 담으로 오게.','Good. If you ever get out to the yard, come to the east wall.'),
  cell6:W('못을 가져왔군. 이틀 밤이면 이 문을 열겠네.','You brought the nail. In two nights I’ll have this door open.')
}
const hungry={
  cell0:P('흰쌀밥이라… 장가가던 날 먹고 처음일세.','White rice… I haven’t had that since my wedding day.'),
  cell1:T('이걸 나한테? …고맙네. 다리에 힘이 들어가네.','For me? …Thank you. I can feel my legs again.'),
  cell4:U('이거… 흰밥이에요?','Is this… white rice?')
}
const hatch=id=>point(Number(id[4])%2?-2.6:2.6,Number(id[4])*5)

// One man strolls the block and stops at the bars to look in. His boots go
// quiet before he turns round, and somebody always knocks. The other one sits
// at the far door with a newspaper, and now and then he puts it down.
const stops=[2.6,8,13.4,19,24.6,30.4]
function stroll(ops,guard,dt){
  const {p,facts}=ops,s=facts.stroll??={to:2,way:1,mode:'look',side:1,left:2.4}
  s.left-=dt
  const toward=way=>(p.d-guard.d)*way>0
  if(s.mode==='walk'){
    if(Math.abs(guard.d-stops[s.to])<.6){
      guard.path=null
      Object.assign(s,{mode:'look',side:Math.random()<.5?-1:1,left:1.7+2*Math.random()})
    }else if(s.left<0 && !toward(s.way)){
      guard.path=null
      Object.assign(s,{mode:'stop',left:.95})
      warn(ops,near(ops))
    }else if(!guard.path?.length) ops.send(guard,[[.35,stops[s.to]]],facts.stern?1.9:1.5)
  }else if(s.mode==='stop'){
    if(s.left<0) Object.assign(s,{mode:'back',left:1.5})
  }else if(s.mode==='back'){
    turnTo(guard,bearing(guard,p),dt,5)
    if(s.left<0) Object.assign(s,{mode:'walk',left:4+6*Math.random()})
  }else if(s.mode==='look'){
    turnTo(guard,s.side*Math.PI/2,dt)
    if(s.left>0) return
    if(s.to===0 || s.to===stops.length-1) s.way=s.to?-1:1
    else if(Math.random()<.2) s.way*=-1
    s.to+=s.way
    // Anybody he is about to walk toward gets a moment's notice.
    if(toward(s.way) && distance(guard,p)<17) Object.assign(s,{mode:'turn',left:.9}),warn(ops,near(ops))
    else Object.assign(s,{mode:'walk',left:4+6*Math.random()})
  }else if(s.left<0) Object.assign(s,{mode:'walk',left:4+6*Math.random()})
}
function near(ops){return hatch(queue.reduce((a,b)=>distance(hatch(a),ops.p)<distance(hatch(b),ops.p)?a:b))}
function newspaper(ops,a,dt){
  const t=ops.facts.paper??={reading:1,left:5}
  t.left-=dt
  if(t.left<0) Object.assign(t,t.reading?{reading:0,left:1.8+1.2*Math.random()}:{reading:1,left:4.5+3*Math.random()})
  a.holding=t.reading?'notebook':null
  turnTo(a,t.reading?Math.PI-.5:bearing(a,ops.p),dt,3)
}
// Whoever can see his hands. The closer, the sooner he is sure of it.
function watching(ops,dt,sly){
  const {p,field,facts}=ops
  let eyes=null
  for(const [id,far] of [['guard',15],['corporal',8.5]]){
    const a=ops.who(id),range=distance(a,p)
    const sees=!(id==='corporal' && facts.paper?.reading) && range<far && Math.cos(bearing(a,p)-a.yaw)>.4 && field.visible(a,p,1.55,1.1)
    if(sees) eyes=a
    a.notice=clamp((a.notice??0)+(sees && sly?dt/(.3+range*.075):-dt*.7),0,1)
    if(a.notice>=1) return eyes
  }
  ops.eyed=!!eyes
  return null
}
// He has seen something, or he only wants to. A few steps is all the time
// there is to have nothing in your hands.
function comes(ops,a,item,id){
  const {facts,game}=ops
  facts.comes={by:a.key,item,id,searched:!id}
  facts.time.comes=0
  a.notice=0
  if(a.path) a.path=null
  a.seated=false
  a.holding=null
  ops.talk([id?G('おい。今、何を渡した。','You. What did you just give him?'):G('待て。手を見せろ。','Wait. Show me your hands.')],true)
}
function confront(ops,dt){
  const {facts,game,p}=ops,{item,id,by}=facts.comes,a=ops.who(by),gap=distance(a,p)
  const time=ops.elapsed('comes',dt)
  if(gap>1.4) game.walk(a,p,1.9,dt)
  else turnTo(a,bearing(a,p),dt)
  const over=lines=>{
    facts.comes=null
    facts.stern=1
    if(facts.stroll) Object.assign(facts.stroll,{mode:'look',left:1.2})
    if(by==='corporal') a.back=true
    ops.talk(lines,true)
    ops.save()
  }
  const below=point(p.x+Math.sin(p.yaw)*.7,p.d+Math.cos(p.yaw)*.7)
  ops.aim(null,'',item==='nail'?'Get rid of the nail before he reaches you':'Get rid of the white rice before he reaches you',
    item==='nail'?'Drop it in the rice':'Eat it')
  if(time>.35 && ops.offer('drop',below,item==='nail'?'Drop it in the rice':'Eat it yourself',{reach:2,front:-1,height:.5,cost:-9})){
    facts[item]=item==='nail'?2:0
    game.emit(item==='nail'?'tap':'ceramic',below)
    over(item==='nail'?[G('…何の音だ。','…What was that noise?'),J('그릇입니다.','Just the bowls, sir.')]:
      [G('…食ったのか。','…You ate it?'),J('네.','Yes.')])
  }else if(time>.8 && gap<1.5 || time>9){
    facts[item]=0
    if(id) (facts.struck??={})[id]=1
    blow(ops,24)
    game.emit('ceramic',below)
    over(item==='nail'?[G('これは何だ。','What’s this?'),G('…行け。','…Move.')]:[G('白米だと？ 誰にもらった。','White rice? Who gave you that?'),J('…제 거예요.','…It’s mine.')])
  }
}
const seatAt={x:-1.72,d:33.5}
const bucket={
  place:'Morning',
  hour:null,
  from:[-3.2,.35,1.5,-.04],
  skip(ops){
    shut(ops,'cellW0','open')
    if(ops.facts.nail!==0) Object.assign(ops.facts,{nail:3,nailTo:'cell6'}),ops.game.deeds.add('nail')
  },
  enter(ops){
    const {facts}=ops
    Object.assign(facts,{served:[],nail:facts.nail??1,struck:{},comes:null,stroll:null})
    post(ops,.35,13.4,Math.PI/2)
    ops.cast('corporal','enemy',seatAt.x,seatAt.d,{yaw:Math.PI,seed:33})
  },
  resume(ops){
    shut(ops,'cellW0','open')
    ops.watched='He is watching your hands'
    for(const id of ['guard','corporal']) Object.assign(ops.who(id),{staged:true,calm:true})
  },
  leave(ops){
    ops.watched=ops.game.held=null
    for(const id of ['guard','corporal']) Object.assign(ops.who(id),{notice:0,holding:null})
    Object.assign(ops.who('guard'),{staged:false,calm:false,path:null})
  },
  update(ops,dt){
    const {facts,game}=ops,guard=ops.who('guard'),corporal=ops.who('corporal'),pail=point(-1.5,.55)
    const loud=tapping(ops,dt)
    if(facts.comes?.by!=='guard') stroll(ops,guard,dt)
    if(facts.comes?.by!=='corporal'){
      if(corporal.back && distance(corporal,seatAt)>.35) game.walk(corporal,seatAt,1.6,dt)
      else{
        Object.assign(corporal,{back:false,seated:true})
        newspaper(ops,corporal,dt)
      }
    }
    if(!facts.pail){
      ops.aim(pail,'Rice bucket','Carry the rice, so you can reach Min-jae','')
      ops.once('out',[G('一〇四八番。出ろ。飯だ。','One-oh-four-eight. Out. Rice.')])
      if(ops.offer('pail',pail,'Pick up the bucket',{height:.5})){
        facts.pail=1
        game.emit('wood',pail)
        ops.talk([G('七杯だ。','Seven bowls.'),P('어제는 아홉이었는데.','It was nine yesterday.')],true)
        ops.save()
      }
      return false
    }
    if(facts.comes) return void confront(ops,dt)
    const {served}=facts,left=queue.filter(id=>!served.includes(id))
    // The nail rides in his fist, or under the rice where nobody can see it.
    const carrying=facts.nail===1||facts.nail===2,sly=ops.active && (ops.holding?.startsWith('nail') && facts.nail===1 || ops.holding?.startsWith('white'))
    const caught=watching(ops,dt,sly)
    if(caught) return void comes(ops,caught,ops.holding.startsWith('nail')?'nail':'white','cell'+ops.holding.slice(-1))
    if(facts.nail===1 && !facts.searched && ops.p.d>11.4 && served.includes('cell2') && distance(guard,ops.p)>5 && !game.queue.length){
      facts.searched=1
      return void comes(ops,guard,'nail')
    }
    const busy=game.queue.length>1
    if(!busy) for(const id of left){
      if(!ops.offer('serve'+id,hatch(id),'Fill a bowl for '+who[id],{time:.9,reach:1.75,hands:'ladle'})) continue
      served.push(id)
      facts.time.idle=0
      game.emit('ceramic',hatch(id))
      ops.talk(table[id](facts))
      ops.save()
    }
    const watched=ops.eyed?'He can see your hands':''
    if(carrying) for(const id of Object.keys(handy)) if(served.includes(id) &&
      ops.offer('nail'+id,hatch(id),facts.nail===2?'Let the nail slide into his bowl':'Slip him the nail',{time:.8,reach:1.75,hands:'lay',cost:-.4})){
      Object.assign(facts,{nail:3,nailTo:id})
      if(id==='cell6') game.deeds.add('nail')
      game.emit('switch',hatch(id))
      ops.talk([handy[id]],true)
      ops.save()
    }
    if(facts.white===1) for(const id of Object.keys(hungry)) if(served.includes(id) &&
      ops.offer('white'+id,hatch(id),'Slip him the white rice',{time:.8,reach:1.75,hands:'lay',cost:-.5})){
      Object.assign(facts,{white:3,fed:id})
      game.emit('ceramic',hatch(id))
      ops.talk([hungry[id]],true)
      ops.save()
    }
    game.held=facts.white===1?{kind:'bowl',rice:true}:null
    typesetting(ops)
    collecting(ops)
    if(Math.abs(ops.p.d-10)<1.9 && served.includes('cell2')) ops.chat('brothers',[
      S('형제는 새벽에 끌려갔소. 빈 그릇은 두고 가시오.','They took the two brothers at dawn. Leave their empty bowls.')])
    // Where next, and what is still in his hands.
    const next=left.map(id=>({id,...hatch(id)})).sort((a,b)=>distance(a,ops.p)-distance(b,ops.p))[0]
    const boy=facts.white===1 && served.includes('cell4')?'cell4':null
    const give=boy??(carrying && !left.length?'cell6':null)
    if(give) ops.aim(hatch(give),who[give][0].toUpperCase()+who[give].slice(1),boy?'Give somebody Min-jae’s white rice':'Give somebody the nail',watched)
    else if(next) ops.aim(point(next.x,next.d),next.id==='cell3'?'Min-jae':'Next cell',left.includes('cell3')?'Take the rice down to Min-jae':'Take the rice to the others',
      carrying && next.id==='cell6' || facts.white===1?watched:(left.length===1?'One bowl':left.length+' bowls')+' left in the bucket')
    else ops.aim(null,'','Go with the guard','')
    if(loud) ops.hint='●●  He is turning round'
    if(left.length || (facts.white===1 || carrying) && ops.elapsed('idle',dt)<26) return false
    // The man at the door puts his paper down. It is his turn to walk.
    facts.fetched=1
    Object.assign(corporal,{seated:false,holding:null})
    return play(ops,'back',dt,[.8,[G('一〇四八番。来い。取り調べだ。','One-oh-four-eight. Come. You’re going to be questioned.')]])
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
    if(!facts.served.includes('cell3') || a.path?.length) return
    // He is holding a bowl out to somebody through the bars, and Tae-sik counts the pages.
    if(facts.white===undefined && game.queue[0]?.includes('옆방 애')) facts.white=1,game.emit('ceramic',hatch('cell3'))
    if(game.queue.length) return
    facts.white??=1
    facts.collect=2
    game.emit('paper',a)
    ops.send(a,[[-.4,20],[0,34],[0,37.6],[-.3,40],[-2.2,40],[desk.x+1.7,desk.d+.3]],2.7)
    ops.save()
  }
}
// 人 is two strokes that hold each other up. His own fingers can't lay them.
const type=point(-2.62,4.35)
function typesetting(ops){
  const {facts,game}=ops,done=facts.strokes??0
  if(done>1 || !facts.served.includes('cell1') || game.queue.length) return
  if(!ops.offer('stroke'+done,type,done?'Lean the second stroke on it':'Lay the rice grains for him',{time:1.1,height:.4,reach:1.9,front:.2,hands:'lay',cost:-.2,kneel:.04})) return
  facts.strokes=done+1
  game.emit('chalk',type)
  if(done) ops.talk([T('사람 인 자일세. 하나가 기대면, 하나가 받쳐 주지.','It’s the letter for “person.” One leans, and the other holds it up.')])
  ops.save()
}

// --- The table ------------------------------------------------------------
// Tae-sik turns the inspector's questions into other questions, and Jun-seo's
// answers into other answers. The inspector follows none of it, but anybody
// can read a head that nods, or shakes, or that ought not to have moved.
const desk=point(-4.1,42.1),seat=point(-4.1,40.95)
const sheet=point(desk.x,41.82),given=point(desk.x+.5,41.86)
const beaten=(ops,id)=>{(ops.facts.struck??={})[id]=1}
// The interpreter takes the blow for a bad translation.
function cuff(ops){
  const clerk=ops.who('taesik')
  ops.facts.cuffed=1
  ops.game.emit('slap',clerk)
  clerk.stun=.7
}
const questions=[
  {ask:[I('旗を渡したのは、ボク・ビンザイだな。','Park Min-jae gave you the flags. Didn’t he?'),
      K('여기 밥이 맛있냐고 물으셔.','He asks if you like the food here.')],right:'no',
    good:[I('…違うのか。','…No?')],
    bad:[I('あの男だな。','So it was him.'),K('寒くて震えているだけです。','He’s only shivering, sir.'),I('…余計なことを言うな。','…Keep your remarks to yourself.')],then:cuff},
  {ask:[I('印刷屋が、まだ誰かに刷り物を回しているな。','The printer is still passing handbills to somebody. Isn’t he?'),
      K('잠은 좀 자냐.','Are you sleeping at all?')],right:'no',
    good:[I('…ふん。','…Hm.')],
    bad:[I('やはりな。もう一度、手を見てやれ。','I thought so. Take another look at those hands of his.'),K('…인쇄소 아저씨를 끌고 간대.','…They’re taking the printer out.')],then(ops){beaten(ops,'cell1')}},
  // He knows no Korean, but he wonders what the boy knows.
  {ask:[I('この子の母親は、先週死んだそうだ。','I’m told the boy’s mother died last week.')],right:'still',
    good:[I('…本当に分からんらしい。','…He really doesn’t understand.'),K('거짓말이야. 어머니 잘 계셔.','That was a lie. Your mother is fine.')],
    bad:[I('…分かるのか。日本語が。','…So you do understand Japanese.')],then(ops){blow(ops,26)}},
  {ask:[I('端の房の人足が、戸をいじっているそうだな。','The porter in the last cell has been working at his door. Hasn’t he?'),
      K('어머니 보고 싶냐.','Do you miss your mother?')],right:'no',
    good:[I('…誰も何も知らんのだな。','…Nobody ever knows anything.')],
    bad:[I('房を調べろ。床の下もだ。','Search his cell. Under the floor, too.'),K('…짐꾼 방을 뒤진대.','…They’re going to search the porter’s cell.')],then(ops){
      beaten(ops,'cell6')
      if(ops.facts.nailTo==='cell6') ops.facts.nailTo=null,ops.game.deeds.delete('nail')
    }},
  {ask:[I('じゃあ、一人でやったのか。','Then you did it all by yourself?'),
      K('배고프지.','You’re hungry, aren’t you?')],right:'yes',
    good:[I('一人か。…子供のくせに。','On his own. …At his age.')],
    bad:[I('ほかに誰がいた。','Who else was there?'),I('お前の訳が悪い。','Then you translated it badly.')],then:cuff}
]
const patience=6.5
const name=['韓','俊','瑞']
// Whoever is questioned stays at the desk. The hand on his shoulder sees to that.
function held(ops,dt){
  const {p}=ops,range=distance(p,seat),over=range-.95
  if(over<=0) return void (ops.sat=true)
  const pull=Math.min(over,dt*5)/range
  p.x+=(seat.x-p.x)*pull
  p.d+=(seat.d-p.d)*pull
  if(ops.sat && over>.12) ops.chat('stay',G('動くな。','Don’t move.'))
}
const interpret={
  hour:null,
  skip(ops){shut(ops,'cellW0','open')},
  enter(ops){
    const {facts}=ops
    Object.assign(facts,{slips:0,written:0})
    const a=ops.who('taesik'),guard=ops.who('guard')
    if(!a.path?.length && a.d<36) Object.assign(a,{x:desk.x+1.7,d:desk.d+.3})
    if(!ops.who('corporal')) ops.cast('corporal','enemy',seatAt.x,seatAt.d,{yaw:Math.PI,seed:33})
    Object.assign(ops.who('corporal'),{staged:true,calm:true,notice:0,seated:false,back:false,holding:null,leg:0,path:null,still:null})
    // The other one goes on walking up and down.
    guard.staged=true
    ops.send(guard,[[.35,2.6]],1.4)
    ops.cast('inspector','official',-4,48.2,{side:0,yaw:Math.PI,fixed:true})
  },
  resume(ops){
    ops.head=new Head()
    ops.sat=false
    ops.watched='He is losing patience'
    shut(ops,'cellW0','open')
    Object.assign(ops.who('corporal')??{},{staged:true,calm:true,notice:0})
    // Coming back to this moment, he has the man behind the desk in front of him.
    if(ops.facts.arrived) Object.assign(ops.p,{yaw:bearing(ops.p,desk),pitch:0})
  },
  leave(ops){
    ops.watched=null
    ops.game.suspicion=0
    const {deeds}=ops.game,{facts}=ops
    deeds.add(facts.dead?'deadNames':'taesikHurt')
    if(facts.cuffed) deeds.add('taesikHurt')
  },
  update(ops,dt){
    const {facts,game,p}=ops,guard=ops.who('corporal'),clerk=ops.who('taesik'),boss=ops.who('inspector')
    if(!clerk.path?.length) clerk.still??={x:desk.x+1.35,d:desk.d+.35,face:desk}
    if(!facts.arrived){
      ops.aim(ahead(ops,guard,[[.2,33],[.1,37.8],[-.3,40],[-2.6,39.9],[-3,38.3]],dt,{pace:2.7})?seat:guard,'','Go with the guard to be questioned','')
      if(p.d<40.2 || p.x>-2.6 || clerk.path?.length || game.queue.length) return false
      facts.arrived=1
      ops.aim(null,'','Hear what Tae-sik has to say','')
      ops.save()
    }
    guard.still??={x:-2.9,d:39.3,face:'player'}
    held(ops,dt)
    // The yard door is his way in and out.
    shut(ops,'yard',boss.path?.length && boss.d>43.9 && boss.d<47.6?'open':'closed')
    return play(ops,'desk',dt,[
      [K('준서야. 저 사람은 우리말을 몰라. 네 고개만 봐.','Jun-seo. He knows no Korean. He only watches your head.'),
        K('…이건 네 거야. 얼른 넣어.','…This is yours. Put it away, quick.')],
      ()=>{ops.send(boss,[[-4,46.6],[-4,44.4],[desk.x-.1,43.25]],2)},
      ()=>{
        if(game.queue.length>1) return false
        ops.aim(given,'Chalk','Take back Eun-ji’s chalk','')
        if(!facts.slid) facts.slid=1,game.emit('chalk',given)
        if(!ops.offer('chalk',given,'Take the chalk',{height:1.05,front:.2})) return ops.elapsed('slow',dt)>9 && !!(facts.chalk=1)
        facts.chalk=1
        game.emit('chalk',given)
      },
      [J('은지 분필이야. …깨워 준다고 약속했는데.','It’s Eun-ji’s chalk. …I promised to wake her that morning.')],
      ()=>{
        ops.aim(boss,'Inspector','Answer the inspector with your head','')
        if(boss.path?.length) return false
        boss.still={x:desk.x-.1,d:43.25,face:'player'}
      },
      [K('내가 딴소리해도 저 사람 말에 대답해.','Whatever I say to you, answer his question.')],
      ...questions.flatMap((q,i)=>[q.ask,()=>answer(ops,dt,q,i),.3]),
      [I('名前を書かせろ。一緒にいた奴も、全部だ。','Have him write his name. And the name of everyone with him.')],
      ()=>{
        if(game.queue.length) return false
        ops.aim(sheet,'Statement','Write your own name','Hold E')
        if(!ops.offer('name',sheet,'Write your name',{time:3,height:1.05,front:.2,hands:'write'})){
          if(ops.active) brush(ops,dt)
          return false
        }
        facts.written=3
        ops.save()
      },
      [I('続けろ。まだ三行ある。','Go on. There are three more lines.')],
      ()=>rest(ops,dt),
      ...facts.dead?[
        [I('誰だ、これは。','Who is this?'),K('…年寄りです。山の上に住んでいます。','…An old man, sir. He lives up on the hill.')]
      ]:[
        [I('一人だと？ 訳したのか、お前。','One name? Did you translate what I said?')],
        ()=>cuff(ops),
        .9
      ],
      ()=>{
        boss.still=null
        ops.send(boss,[[-4,44.4],[-4,46.6],[-5.2,50]],2.4)
        ops.save()
      },
      [K('민재는 내일 밤에 또 불려 와.','They’ll question Min-jae again tomorrow night.'),
        K('…걔, 더는 못 버텨.','…He can’t take any more.')],
      .8
    ])
  }
}
// The brush makes the same small sound for every name.
function brush(ops,dt){
  if(Math.floor(ops.held/.55)!==Math.floor((ops.held-dt)/.55)) ops.game.emit('brush',sheet)
  ops.facts.written=Math.max(ops.facts.written,Math.min(name.length,Math.floor(ops.held)))
}
// Whatever he did with his head while they were still talking doesn't count.
// After that the inspector's patience runs, except when he is only watching.
function answer(ops,dt,question,i){
  const {facts,game,p}=ops,{right}=question
  if(game.queue.length>1){
    ops.head.clear()
    ops.calm=null
    return false
  }
  ops.asking=right
  const waited=ops.elapsed('head'+i,dt)
  let said
  if(right==='still'){
    ops.aim(ops.who('inspector'),'Inspector','Don’t let him see that you understand','Keep your head still')
    const at=ops.calm??={yaw:p.yaw,pitch:p.pitch}
    if(waited>.4 && Math.abs(angle(p.yaw-at.yaw))+Math.abs(p.pitch-at.pitch)>.14) said='moved'
    else if(waited>3.2) said='still'
  }else{
    ops.aim(ops.who('inspector'),'Inspector','Answer the inspector with your head','Look side to side to shake it · up and down to nod')
    // Nor does the end of a movement he had already begun.
    if(waited<.4) ops.head.clear()
    said=ops.head.read(p,ops.clock)
    game.suspicion=clamp(waited/patience,.13,1)
    if(!said && waited>patience) said='nothing'
  }
  if(!said) return false
  ops.asking=ops.calm=null
  game.suspicion=0
  game.queue.splice(1)
  if(said===right) return void ops.talk(question.good)
  facts.slips++
  if(said==='nothing'){
    cuff(ops)
    return void ops.talk([I('口がないのか、首がないのか。','Has he lost his tongue, or his neck?')])
  }
  question.then(ops)
  ops.talk(question.bad)
}
// Two things side by side on a desk: the one he looks at, not the nearer one.
function looked(ops,at){
  const facing=Math.cos(bearing(ops.p,at)-ops.p.yaw)
  return {height:1.05,front:.75,cost:6*(1-facing)-distance(ops.p,at)*(1.6-facing)}
}
// The student next door knew a kind of name that can't be hurt any more.
function rest(ops,dt){
  const {facts,game}=ops
  if(game.queue.length>1) return false
  ops.aim(sheet,'Statement','They want three more names','')
  if(!facts.dead && ops.offer('dead',sheet,'Write your dead grandfather’s name',{time:3,hands:'write',...looked(ops,sheet)})){
    facts.dead=1
    ops.talk([K('…너희 할아버지는 돌아가셨잖아.','…Your grandfather is dead.'),J('응. 그러니까 아무도 못 잡아가.','Yes. So nobody can arrest him.')])
    ops.save()
    return
  }
  if(ops.active && ops.holding==='dead') brush(ops,dt)
  const rest=point(desk.x-.55,41.86)
  if(ops.offer('down',rest,'Put the brush down',looked(ops,rest))) return void game.emit('wood',desk)
  if(ops.elapsed('blank',dt)>9) ops.chat('blank',I('書け。','Write.'))
  return facts.time.blank>22
}

// --- The register ---------------------------------------------------------
// It comes down the block, one cell at a time, and stops in front of him.
// Read aloud in Japanese, nobody's name is quite his own, and some of them
// belong to the dead. The one before his is the man who marked the wall.
const facing={x:-1.35,d:.3}
const roll=[
  [15.2,[C('ボク・ビンザイ。','Boku Binzai.'),M('…하이.','…Here.')]],
  [9.6,[C('リ・ダイショク。','Ri Daishoku.')],1.7],
  [9.6,[G('あの兄弟は死にました。','Those two brothers are dead, sir.')],1],
  [facing.d,[C('カン・シュンサク。','Kan Shunsaku.')],2.6],
  [facing.d,[G('先月、死にました。','He died last month, sir.')],.6]
]
const register={
  place:'That night',
  hour:'night',
  from:[-3.2,.3,1.1,0],
  skip(ops){shut(ops,'cellW0','open')},
  enter(ops){
    post(ops,.8,17.8,Math.PI,{lantern:true})
    if(ops.who('corporal')) Object.assign(ops.who('corporal'),{x:-3,d:43.4,seated:false,staged:true,hidden:true,holding:null})
    ops.cast('clerk','official',-.3,17.2,{side:0,yaw:Math.PI,fixed:true,register:true})
    Object.assign(ops.facts,{stop:0,wrong:0})
  },
  resume(ops){
    shut(ops,'cellW0','barred')
  },
  update(ops,dt){
    const {facts,game}=ops,clerk=ops.who('clerk'),guard=ops.who('guard')
    const stop=roll[facts.stop],loud=tapping(ops,dt)
    // He can answer from when they stand in front of him. Knowing when is the point.
    const reply=!facts.answeredRoll && distance(clerk,facing)<.7 && ops.offer('here',bars,'Say you are here',{reach:2.4,front:-.2})
    if(!facts.answeredRoll) ops.aim(null,'','Answer when you hear “Kan Shunzui”','')
    if(reply && stop){
      facts.wrong++
      facts.stop=roll.length
      game.queue.splice(1)
      blow(ops,24)
      ops.talk([J('하이!','Here!'),G('貴様じゃない。そいつは死んだ！','Not you! That one is dead!')])
      return false
    }
    if(stop){
      const [d,lines,pause=.1]=stop
      if(Math.abs(clerk.d-d)>.5){
        if(!clerk.path?.length && !game.queue.length){
          ops.send(clerk,d===facing.d?[[-.3,3],[facing.x,d]]:[[-.3,d]],2.5)
          ops.send(guard,[[.8,d+.8]],2.5)
        }
        return false
      }
      turnTo(clerk,-Math.PI/2,dt)
      if(!play(ops,'roll'+facts.stop,dt,[.3,lines,pause])) return false
      facts.stop++
      return false
    }
    if(!facts.answeredRoll){
      turnTo(clerk,-Math.PI/2,dt)
      if(play(ops,'mine',dt,[[C('カン・シュンズイ。','Kan Shunzui.')]])) facts.called=1
      const waited=facts.called?ops.elapsed('called',dt):0
      if(reply || waited>5){
        facts.answeredRoll=reply?'self':'other'
        game.queue.splice(1)
        if(reply) ops.talk([J('하이.','Here.')])
        else{
          // He says it for him, and pays for it.
          ops.talk([P('여기 있소! 이 사람은 귀가 먹었소!','He’s here! The boy is deaf!'),G('貴様には聞いとらん！','Nobody asked you!')])
          beaten(ops,'cell0')
        }
      }
      return false
    }
    if(facts.answeredRoll==='other' && !facts.fell && !game.queue.length){
      facts.fell=1
      game.emit('slap',cells.old)
      game.emit('fall',cells.old)
    }
    const kept=facts.kept===1
    const quiet=play(ops,'after',dt,[
      .6,
      ()=>{
        ops.send(clerk,[[-.3,4],[-.2,34.4],[-.4,39.4]],2.8)
        ops.send(guard,[[.6,5],[.3,33],[.4,38.4]],2.8)
        ops.aim(null,'','Listen to who is still alive','')
        ops.save()
      },
      ()=>guard.d>12 && undefined,
      heard('printer',cells.printer,'The printer'),
      heard('teacher',cells.teacher,'The schoolmaster'),
      // The round has come to a cell with nobody in it. Everyone waits.
      1.6,
      [T('…형제 차례네.','…It’s the brothers’ turn.')],
      ()=>{
        const time=ops.elapsed('gap',dt)
        ops.aim(wall,'Wall','Knock for the two brothers, so they aren’t forgotten',time>3?'Their knock was ●●  ●●':'')
        const knock=knocking(ops,'Knock for the brothers')
        if(knock==null) return time>16 && undefined
        facts.kept=same(knock,knocks.brothers)?1:2
        if(facts.kept===1) game.deeds.add('namesKept')
      },
      // If nobody else remembers it right, the printer does.
      kept?()=>{}:(ops,dt)=>facts.kept===1 || heard('brothers',cells.printer,'The two brothers')(ops,dt),
      heard('friend',cells.friend,'Min-jae'),
      .8,
      [P('내일 밤엔 자네가 설거지일세. 민재 방 바로 앞이야.','You wash the bowls tomorrow night. Right outside Min-jae’s cell.'),
        J('그때 말할게요. 같이 나가자고.','Then I can tell him. We’re getting out together.')]
    ])
    if(ops.dots) ops.hint=ops.dots
    if(loud) ops.hint='●●'
    return quiet
  }
}

// The guard can't hear anything over running water, so they can talk for as
// long as he keeps washing.
const suds=[
  [.8,ops=>[M('준서야, 물소리 크게 내. 간수가 못 듣게.','Jun-seo, splash the water. So the guard can’t hear us.'),
    ops.facts.nailTo==='cell6'?J('오늘 밤에 끝방 문이 열려. 같이 나가자.','The porter will have his door open tonight. We’re getting out.'):
      J('열쇠가 어디 있는지 알아. 같이 나가자.','I know where the keys are. We’re getting out together.'),
    M('난 못 걸어. 다리가 안 움직여.','I can’t walk. My legs won’t move.'),
    J('내가 업고 갈게.','I’ll carry you.')]],
  [.9,()=>[M('어머니한텐 장에 간다고 했어.','I told Mother I was going to market.'),
    M('소금 한 되 사는 데 열흘 걸리는 놈이 어딨냐.','Who takes ten days to buy a measure of salt?'),
    J('바다까지 갔다고 해.','Tell her you went to the sea for it.'),
    M('…그럼 한 되 갖곤 안 되겠네. 두 되.','…Then one isn’t enough. I’d better bring two.')]],
  [1.6,()=>[M('준서야. 나 너무 무서워.','Jun-seo. I’m so scared.')]],
  [1.4,()=>[M('누가 물으면 내가 시켰다고 해.','If they ask, say I made you march.'),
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
    // The ones with desks have gone home.
    for(const id of ['clerk','taesik','inspector','corporal']) Object.assign(ops.who(id)??{},{hidden:true,path:null})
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
      1.2,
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

// It has got into the loft over the block. The ceiling comes down at the far
// end, past Min-jae's cell, and it spreads from there for as long as anybody
// takes. facts.blaze is how far it is, from nothing to 1.
const fallenLoft=point(0,-1.7)
export function blaze(ops,dt){
  const {facts,game}=ops
  if(!game.past('bowls')) return
  if(facts.blaze===undefined) game.emit('collapse',fallenLoft)
  ops.set('rubble','whole')
  facts.blaze=Math.min(1,(facts.blaze??.08)+dt/170)
  ;(facts.burns??={}).block=1
  const fallen=facts.fallen=Math.min(1,(facts.fallen??0)+dt*1.6)
  ops.prop('rafter','timber',.25,-1.55,{y:3.02-1.5*fallen**2,roll:.62*fallen**2,yaw:-.12})
  ops.prop('rafter2','timber',-.5,-2.3,{y:3.02-1.86*fallen**3,roll:-.5*fallen**3,yaw:.1})
  // Nobody can see him from the guardroom. He can be heard there, further and
  // further apart, and then not any more.
  if(facts.silent) return
  const last=!!facts.packet && ops.p.d>37.5
  if(!last && ops.elapsed('cough',dt)<3.4+8*facts.blaze) return
  facts.time.cough=0
  game.emit(last?'coughLast':'cough',ops.who('cell3'))
  if(last || facts.blaze===1) facts.silent=1
}
const alarm={
  resume(ops){shut(ops,'cellW0','open')},
  update(ops){
    const door=ops.thing('cellW3')
    ops.aim(door,'Min-jae’s door','Get Min-jae out before the fire comes','')
    return ops.offer('door',door,'Pull at the door',{time:1.4,reach:1.9,hands:'pull'})
  }
}

export const detention={
  voices:{Clerk:'clerk','Tae-sik':'taesik',Inspector:'inspector',Guard:ops=>ops.who(ops.facts.fetched && ['bucket','interpret'].includes(ops.game.step?.event)?'corporal':'guard')},
  things(ops){ops.thing('cellW0').state='open'},
  cast(ops){
    // He lives in the building too, in a way.
    if(['night','bucket','interpret'].includes(ops.game.step?.event)) ops.cast('taesik','man',-3.2,42.6,{side:0,name:'Tae-sik',seed:47,activity:'interpreter'})
  },
  always(ops){
    if(['night','bucket','interpret','register','bowls'].includes(ops.game.step?.event)) doorway(ops)
  },
  beats:{night,bucket,interpret,register,bowls,alarm}
}

// Whoever he got as far as the reeds with, by the only names they had there.
setPage(2,({known})=>{
  const way=deed=>known.has(deed)?'here':'gone'
  return [['민재','gone'],['두 형제','gone'],['임씨',known.has('printerLeft')?'gone':way('printerFreed')],['훈장님',way('teacherFreed')],['사공',way('boatmanFreed')],['학생',way('studentFreed')]]
})
