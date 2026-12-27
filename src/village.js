import {bearing,clamp,distance,point} from './field.js'
import {bench,desk,drawers,fencePost} from './places.js'
import {strokes} from './lesson.js'
import {arrive,inView} from './arrivals.js'
import {bring,closest,gone,line,look,near,put,send,speaking,stand} from './scenes.js'

// The day before market day. What is a game in the morning is meant in
// earnest by night: running, hiding, the letters, not being seen. Nobody dies
// of a mistake here, but every mistake is somebody's. What later chapters can
// read in game.deeds:
//   magpies / named            the surveyor saw nothing, or Father is in his book
//   kite                       Dol-i got his kite back
//   notice / pig               Grandmother heard the notice, or that there will be roast pig
//   letterTrue / letterSoft    what Mi-ja was told about her son's last page
//   laundry / eunjiCarried     who had the handbill when they were searched
//   riceMother / riceSister / riceOwn  who had his supper
//   tucked / motherKnows       whether Min-jae's mother saw the paper in his jacket
//   cleanPrint                 no blots at the press
//   pressSeen                  the officer saw enough to put the printer's name down
//   allSheets                  no bundle was dropped on the way home
//   eunjiSheet, sheetLeft      one more was printed for Eun-ji, and left by her hand
const J=line('Jun-seo'),E=line('Eun-ji'),D=line('Dae-hyun'),S=line('Sun-hee'),K=line('Min-jae')
const T=line('Tae-sik'),O=line('Ok-bun'),P=line('Printer'),M=line('Schoolmaster'),F=line('Officer')
const V=line('Surveyor'),Do=line('Dol-i'),Su=line('Sun-deok'),Ma=line('Mak-dong'),L=line('Washerwoman')
const G=line('Grandmother'),W=line('Old man'),H=line('Min-jae’s mother'),Mi=line('Shopkeeper')

// The road somebody has measured across the Hans' far field, one stake at a time.
export const stakes=[[56.5,47.6],[53.5,46.5],[50.5,45.4],[47.5,44.3],[44.5,43.2],[41.5,42.1]].map(([x,d])=>point(x,d))
export const transit=point(58.4,48.6)
// The washing hangs across the lane between two houses.
export const washing={x:16.6,d:28.1,w:3}
// Eun-ji's letters, as big as a threshing mat, on the grass behind the school.
export const letters=[{letter:'ㅁ',x:21.4,d:32.4},{letter:'ㅅ',x:25.2,d:35.2},{letter:'ㄴ',x:29,d:32.4}]
export const board=point(3.15,31.3)
export const tree=point(24.1,26)
export const pages=[point(2.72,35),point(2.72,34.45)]
export const pressLamp={x:-24.9,d:76.5}
export const stack=point(-25.6,75.6)
export const jar=point(-25.5,80.7)
export const toolbox=point(-4.35,17.1)
export const basin=point(3.3,2.85)
export const shoes=point(.62,2.98)
export const parcel=point(-.72,3.02)
// Her corner of the room is closed off with a sliding door at night.
export const bedroom={x:1.62,d:-1.3,bed:point(2.95,-1.55)}

const table=point(-.9,1)
// The gap in the Hans' own fence, and how the stakes stand in it.
export const stakeRow=[0,1,2,3,4,5].map(i=>point(-3.3,16.3+i*.42))
const gap=point(-3.3,17.2),home=point(-1.7,16.9)
const minjaes=point(-22.5,46),doorstep=point(-20.1,46.4)
const right=Math.PI/2,sheets=14
const mark=letter=>letters.find(at=>at.letter===letter)

function family(ops,{abed=false}={}){
  // A hat stays by the door.
  ops.who('father').bare=true
  put(ops,'father',-2.45,.72,right,{seated:true})
  put(ops,'mother',-1.75,1.99,2.6,{seated:true})
  put(ops,'sister',.52,1.32,-1.6,{seated:true})
  ops.set('screen',abed?'barred':'open')
  ops.set('screenSide',abed?'barred':'open')
  if(!abed) return
  put(ops,'father',-2.6,-1.05,-2.9,{down:1})
  put(ops,'mother',-1.5,-1.1,-2.9,{down:1})
  put(ops,'sister',bedroom.bed.x,bedroom.bed.d+.75,.05,{down:1})
}
// Come after somebody. Paths go stale quickly when the other one is running.
function chase(ops,name,at,pace){
  const a=ops.who(name)
  if(ops.clock<(a.next??0) && a.path?.length) return a.pace=pace
  a.next=ops.clock+.3
  send(ops,name,[[at.x,at.d]],pace)
}
// Whose face is he looking at, and does he look at the fence? How far the
// middle of the view is from a point, in radians.
const off=(p,at,height)=>{
  const range=distance(p,at),yaw=bearing(p,at),pitch=Math.atan2(height-p.y,range)
  return Math.acos(clamp(Math.cos(pitch)*Math.cos(p.pitch)*Math.cos(yaw-p.yaw)+Math.sin(pitch)*Math.sin(p.pitch),-1,1))
}
// Along the fence and back, on the road side of it.
const inspect=[[-2.15,18.9],[-2.2,17.7],[-1.7,19.2],[-2.2,18.2]]
const lost=facts=>(facts.drops??[]).filter(drop=>!drop.got).length

// Somebody at the roadside would like to know what it says. He can walk on.
function aside(ops,dt){
  const {facts,game,p}=ops,{granny}=game.tags
  if(!near(ops,granny,7)) return
  ops.chat('notice',[
    G('거기, 글 아는 총각!','You there! The one who can read!'),
    G('이거 뭐라고 써 있나?','What does this say?')
  ])
  for(const name of ['granny','oldman']) look(ops,name,facts.notice?p:board,dt)
  if(facts.notice) return
  if(ops.offer('aloud',granny,'Read her the notice',{reach:2.4})){
    facts.notice=1
    game.deeds.add('notice')
    ops.talk([
      J('셋 이상 모이면 잡아간대요.','Three people together, and they arrest you.'),
      W('둘이 사고 하나가 팔면? 그것도 셋인데.','Two buying and one selling? That’s three.'),
      G('장날에 오지 말라는 소리구먼.','So they don’t want us at the market.'),
      G('… 그럼 가야지.','…Then I’d better go.')
    ],true)
  }else if(ops.offer('tear',board,'Tear it down',{time:.5,reach:2.7,height:1.4,front:.6,hands:'papers'})){
    facts.notice=facts.torn=1
    game.deeds.add('pig')
    game.emit('paper',board)
    ops.talk([
      G('아니, 뭐라고 써 있었는데?','Now how will I know what it said?'),
      J('내일 장에서 돼지 잡는대요.','They’re roasting a pig at the market.'),
      G('돼지를? 누가 내는데?','A pig? Who’s paying?'),
      E('나라에서요.','The government.'),
      G('그릇 들고 가야겠다. 큰 걸로.','I’ll bring a bowl. The big one.')
    ],true)
  }
}

// Nobody knows yet what this knot is for.
const knots=[
  J('왜 꼭 제 쪽이에요?','Why toward me?'),
  D('그래야 푸는 것도 네 손이지.','So that you’re the one who can undo it.'),
  E('저도 할 줄 알아요. 세 번 감으면 더 세요!','I can do it too. Three times is stronger!'),
  D('세 번 감으면 아무도 못 푼다. 너도.','Three times and nobody gets it open. You either.')
]
const beats={
  // Five stakes out, one to go, and the man they belong to has looked round.
  stakes:{
    enter(ops){
      Object.assign(ops.facts,{pulled:[0,1,2,3,4],drops:[],flight:0,seen:0,sheet:'up'})
      put(ops,'sister',42,40.9,.9)
      put(ops,'surveyor',57.7,48.2,1.05)
      put(ops,'taesik',59.6,47.4,-1.2)
      put(ops,'father',-2.45,16.6,-right)
    },
    update(ops,dt){
      const {facts,p,game,clock}=ops,{sister,surveyor,taesik}=game.tags,last=stakes[5]
      if(!facts.flight){
        const time=ops.elapsed('pull',dt)
        look(ops,'sister',time%3<1.4?surveyor:last,dt)
        ops.aim(last,'Stake',undefined,'')
        const pulled=ops.offer('pull',last,'Pull',{time:.9,reach:2.1,front:0,height:.5,hands:'fence',kneel:.55})
        // He looks round whether they are ready or not.
        if(!pulled && time<9) return false
        if(pulled) facts.pulled.push(5)
        facts.flight=1
        game.held=ops.who('sister').holding='armful'
        game.emit('soil',last)
        game.emit('wood',last)
        ops.talk([V('おい！ その杭を返せ！','Hey! Give those stakes back!'),E('오빠, 뛰어!','Jun-seo, run!')],true)
        ops.send(sister,[[37.6,36.8],[33,31.8],[26.2,29.4],[20.4,28.1],[14.4,28.1],[4.25,20.8]],5,{guided:true,guide:true})
      }
      if(clock-(ops.outAt??-9)>4.5 && !facts.tangled) chase(ops,'surveyor',p,distance(surveyor,p)>24?5.5:distance(surveyor,p)>9?4.9:4.5)
      if(!taesik.path?.length || clock>(taesik.next??0)) chase(ops,'taesik',point(surveyor.x+2,surveyor.d+1.2),Math.min(4.6,distance(taesik,surveyor)))
      // She stays a few steps in front, whoever is the faster today.
      const lead=distance(p,home)-distance(sister,home)
      sister.pace=clamp(5.2+(3-lead)*.7,2.6,6.1)
      for(const [i,x] of [35.5,23,9.4].entries()) if(facts.drops.length===i && sister.x<x){
        facts.drops.push({x:sister.x+.5,d:sister.d+.3,number:i+1,yaw:i*2.1})
        game.emit('wood',sister)
        ops.talk([[E('앗! 떨어졌다!','Oh no, I dropped one!')],[E('또 떨어졌어!','There goes another!')],[E('오빠, 그거!','Get that one!')]][i],true)
      }
      const left=facts.drops.filter(drop=>!drop.got && !drop.taken)
      for(const drop of left){
        if(distance(surveyor,drop)<1.1) drop.taken=1
        if(!ops.offer('grab'+drop.number,drop,'Grab it',{reach:2.5,front:-.15,height:.2})) continue
        drop.got=1
        game.emit('wood',drop)
      }
      // Under the washing, or straight through it.
      const before=facts.x??p.x
      facts.x=p.x
      if(facts.sheet==='up' && before>washing.x && p.x<=washing.x && Math.abs(p.d-washing.d)<1.7){
        if(p.crouch>.4 || p.slide>0) facts.sheet='clear'
        else{
          facts.sheet='down'
          ops.wrapped=clock+.8
          game.emit('cloth',p)
          game.emit('cloth',washing)
          ops.talk([L('내 빨래!','My washing!')],true)
        }
      }
      // The surveyor is not a man who ducks.
      if(facts.sheet!=='down' && !facts.tangled && distance(surveyor,washing)<1.3){
        facts.tangled=1
        facts.sheet='down'
        surveyor.path=null
        game.emit('cloth',washing)
        ops.talk([L('아이고, 이 양반아! 다 빤 걸!','Look where you’re going! I just washed that!')])
      }
      if(distance(surveyor,p)<1.7 && !facts.seen){
        facts.seen=1
        ops.outAt=clock
        surveyor.path=null
        game.emit('grasp',p)
        ops.talk([V('… 顔は覚えたぞ。','…I know your face now.'),E('물어 버려!','Bite him!')],true)
      }
      if(sister.x<4.4 && Math.abs(sister.d-20.8)<1 && !facts.under) facts.under=.001
      if(facts.under>0 && facts.under<1){
        facts.under=Math.min(1,facts.under+dt/.55)
        Object.assign(sister,{x:4.2-1.7*facts.under,walk:1,path:null,yaw:-right,duck:1})
        if(facts.under===1) sister.duck=0,send(ops,'sister',[[-1.5,17.8]],4.4)
      }
      const father=ops.who('father')
      if(near(ops,father,18)) look(ops,'father',p,dt)
      // Somebody that angry isn't quiet about it.
      if(!facts.tangled && !game.queue.length) for(const [i,x] of [33,18].entries()) if(p.x<x) ops.once('shout'+i,[i?V('子供だと思うな！ 捕まえろ！','Never mind that they’re children! Catch them!'):V('待て！ 泥棒！','Stop! Thieves!')])
      const next=left.find(drop=>near(ops,drop,11) && drop.x<p.x+2.5)
      ops.aim(next??(p.x>22?point(20.6,28.1):p.x>14.4?point(14,28.1):p.x>3.5?point(3.4,20.4):father),
        next?'Stake':p.x>14.4?'Lane':p.x>3.5?'Fence':'Father','Run! Get the stakes home',
        next?'':p.x>27?'Hold Shift to run':p.x>14.4?'Under the washing   ·   Hold C as you run':p.x>3.5?'Over the fence   ·   Space':'')
      return p.x<3 && distance(p,father)<3.3
    },
    leave(ops){
      ops.outAt=ops.wrapped=null
    },
    skip(ops){Object.assign(ops.facts,{pulled:[0,1,2,3,4,5],drops:[],sheet:'down'})}
  },
  // Where do you hide a fence post? Father ties the last of them in while the
  // surveyor comes round the corner.
  fence:{
    enter(ops){
      const {facts}=ops,few=lost(facts)
      Object.assign(facts,{pulled:[0,1,2,3,4,5],knot:0,hid:0,sheet:'down'})
      ops.talk([
        D('몇 개냐.','How many?'),
        few?E('흘렸어. 그래도 거의 다야.','I dropped some. But that’s most of them.'):E('여섯 개! 다!','Six! That’s all of them!'),
        D('… 참나무네.','…It’s oak.'),
        D('우리 울타리보다 낫다.','Better than what’s in our fence.')
      ],true)
    },
    resume(ops){
      const {facts,game}=ops,{surveyor}=game.tags
      put(ops,'father',-2.45,16.6,-right)
      if(distance(ops.who('sister'),home)>4) put(ops,'sister',-1.4,17.9,-right)
      game.held=ops.who('sister').holding=facts.hid?null:'armful'
      facts.time.hunt=0
      delete facts.said.birds
      Object.assign(facts,{coming:0,kick:0,sweat:0,told:0,leg:-1})
      if(surveyor.d<26.5 && surveyor.x<12) put(ops,'surveyor',14,28.1,-right),put(ops,'taesik',15.2,28.4,-right)
    },
    update(ops,dt){
      const {facts,game,p}=ops,{surveyor,taesik,father}=game.tags
      const time=ops.elapsed('hunt',dt),busy=facts.knot<3
      // He has lost sight of them. He takes the long way round, out of breath.
      if(!facts.coming){
        const way=distance(surveyor,point(2.4,28.4))+9
        if(time>Math.max(2.5,14-way/2.3)){
          facts.coming=1
          send(ops,'surveyor',[...surveyor.x>12?[[12.6,28.1]]:[],[2.4,28.4],[-.35,19.9]],2.3)
          send(ops,'taesik',[...taesik.x>12?[[12.6,28.1]]:[],[2.9,27.6],[.9,19]],2.3)
        }
      }
      const here=facts.coming && !surveyor.path?.length
      // Stand them in the gap, turn the numbers to the wall, tie them in.
      if(busy){
        const range=distance(surveyor,father)
        ops.hint=here?'He’s right behind you':facts.coming?'They’re '+Math.round(range)+' metres away':'They’ll be here any moment'
        const done=facts.hid===0?ops.offer('stand',gap,'Stand them in the gap',{time:.7,reach:2.2,height:.6,hands:'fence'}):
          facts.hid===1?ops.offer('turn',gap,'Turn the numbers in',{time:.6,reach:2.2,height:.8,hands:'fence'}):
          facts.knot<2?ops.offer('knot'+facts.knot,fencePost,facts.knot?'Round again':'Wrap the rope',{front:.2,reach:2,time:.6,hands:'fence'}):
          ops.offer('knot2',fencePost,'Pull it toward you',{front:.2,time:.45,reach:3.4,pull:true,hands:'fence'})
        ops.aim(facts.hid<2?gap:fencePost,facts.hid<2?'Gap in the fence':'Rope',undefined,facts.knot===2?'Hold E and step back with S   ·   '+ops.hint:ops.hint)
        if(done){
          game.emit('wood',fencePost)
          if(facts.hid<2){
            facts.hid++
            game.held=ops.who('sister').holding=null
            ops.talk(facts.hid===1?[D('번호가 안 보이게.','Turn the numbers in.'),E('오 번부터네. 일 번은 누구네 밭이야?','These start at five. Whose field has number one?'),D('강 씨네. 거긴 벌써 길이다.','The Kangs’. That’s a road already.')]:
              [D('두 번 감고, 한 번은 네 쪽으로.','Twice around, then once toward you.')],facts.hid===2)
          }else{
            facts.knot++
            if(facts.knot===1) ops.talk([J('못 박으면 금방인데요.','A nail would be quicker.'),D('못은 녹슬지. 한 번 더.','Nails rust. Once more.')],true)
            if(facts.knot===2) ops.talk([D('이제 네 쪽으로. 물러서면서.','Now toward you. Step back with it.')],true)
          }
        }
      }else if(!here){
        ops.aim(null,'','Keep a straight face',facts.coming?'Here he comes':'')
        // There is time to ask, if the rope is tight before he is here.
        if(!facts.asked && !game.queue.length){
          facts.asked=1
          ops.talk(knots)
        }
      }
      if(!here) return false
      for(const name of ['surveyor','taesik']) if(!facts.kick) look(ops,name,father,dt)
      for(const name of ['father','sister']) look(ops,name,surveyor,dt)
      if(ops.once('birds')) ops.talk([
        E('태식 오빠! 모자 멋있다.','Tae-sik! Nice hat.'),
        V('杭はどこだ。昨日、六本打った。','Where are my stakes? I put in six yesterday.'),
        T('말뚝 여섯 개가 어디 갔냐고 하십니다.','He wants to know where his six stakes went.'),
        D('글쎄다. 까치가 집 지을 때라.','Hard to say. Magpies, maybe. They’re building nests.'),
        T('… カササギだそうです。','…Magpies, he says.'),
        E('큰 까치요.','Big ones.')
      ],true)
      if(!facts.kick){
        // Whoever lies with his mouth shut lies with his eyes. The surveyor
        // walks along the fence and watches what the boy is looking at.
        if(!busy && !facts.told){
          const fence=Math.min(...stakeRow.map(at=>off(p,at,.75))),face=off(p,surveyor,1.55)
          const down=fence<face && fence<.3
          facts.sweat=clamp((facts.sweat??0)+dt*(down?.62:face<.34?-.3:.2),0,1)
          ops.watched='He’s watching your eyes'
          game.suspicion=facts.sweat>.1?facts.sweat:0
          ops.aim(surveyor,'Surveyor','Keep a straight face',down?'He’s looking where you’re looking':'Look at him. Don’t look at the stakes')
          if(!surveyor.path?.length && ops.elapsed('stroll',dt)>1.1){
            facts.time.stroll=0
            facts.leg=(facts.leg??-1)+1
            send(ops,'surveyor',[inspect[facts.leg%inspect.length]],.9)
          }
          if(facts.sweat>=1){
            facts.told=1
            surveyor.path=null
            game.emit('grasp',surveyor)
          }
        }
        if(!facts.told && speaking(ops,'Surveyor','Tae-sik','Eun-ji','Dae-hyun')) return false
        facts.kick=1
        send(ops,'surveyor',[[-2.35,18.5]],1.6)
        return false
      }
      // He gives the fence a kick. It holds, or it doesn't.
      if(surveyor.path?.length) return false
      look(ops,'surveyor',gap,dt)
      if(ops.elapsed('boot',dt)<.55) return false
      game.emit('impact-wood',gap)
      if(busy) facts.fell=1
      const named=busy || facts.seen || facts.told
      game.deeds.add(named?'named':'magpies')
      ops.talk(named?[
        busy || facts.told?V('これは何だ。','And what is this?'):V('この子だ。','It was this one.'),
        T('… 이름을 적으랍니다.','…He says to write down your name.'),
        D('네가 내 이름을 몰라 묻냐.','You know my name, Tae-sik.')
      ]:[
        V('… 明日、また打つ。','…I’ll put them in again tomorrow.'),
        T('내일 또 박으신답니다.','He’ll be back with more tomorrow.'),
        D('그러시라고 해라. 까치도 또 올 텐데.','Tell him to go ahead. The magpies will be back too.')
      ],true)
      return true
    },
    leave(ops){
      Object.assign(ops.facts,{knot:3,hid:2,coming:0})
      ops.watched=null
      ops.game.held=ops.who('sister').holding=null
      send(ops,'surveyor',[[1.3,28],[1.2,64],[2,97],[17,98]],2.1)
      send(ops,'taesik',[[.5,27],[.45,58.2]],2)
    },
    skip(ops){Object.assign(ops.facts,{knot:3,hid:2})}
  },
  // Eun-ji's school is round the back of the other one. The letters are as
  // big as a room, and you run to them.
  class:{
    place:'Behind the school',
    from:[25.2,28.4,0,-.09],
    enter(ops){
      Object.assign(ops.facts,{class:0,round:0,score:0,rubbed:[],calling:0})
      ops.talk([
        E('한준서 학생. 지각이에요.','Han Jun-seo. You’re late.'),
        E('부르면 뛰어요! 꼴찌가 다 지우기!','When I call one, run to it! Last one there has to rub them all out!')
      ])
    },
    resume(ops){
      const {facts}=ops
      put(ops,'father',-2.61,16,-right)
      put(ops,'sister',25.2,32,Math.PI)
      put(ops,'dol',23.6,30.6,.3)
      put(ops,'sundeok',26.4,30.3,-.2)
      put(ops,'makdong',27.4,30.9,-.5)
      if(facts.class<4) put(ops,'master',25.2,20,-right)
      facts.calling=0
      if(facts.class===2) facts.spelt=0
    },
    update(ops,dt){
      const {facts,p,game}=ops,{sister,master}=game.tags,kids=['dol','sundeok','makdong']
      if(!facts.class){
        for(const name of kids) look(ops,name,sister,dt)
        look(ops,'sister',p,dt)
        ops.aim(null,'','Join Eun-ji’s class','Three letters on the grass. Each one is somebody')
        if(game.queue.length) return false
        facts.class=1
      }
      if(facts.class===1){
        const call=['ㅅ','ㄴ','ㅁ','ㅅ','ㄴ'][facts.round],spot=mark(call)
        const words={ㅅ:['선 사람!','Man standing!'],ㅁ:['입!','Mouth!'],ㄴ:['앉은 사람!','Man sitting!']}[call]
        const id='call'+facts.round,limit=[4.4,3.6,3.3,2.9,2.7][facts.round]
        if(!facts.calling){
          // The questions come between two calls, while everybody is out of breath.
          if(game.queue.length || ops.elapsed('breath',dt)<.55) return false
          facts.calling=1
          facts.time.breath=facts.time[id]=0
          ops.talk([E(...words)],true)
          // Mak-dong always has an answer. It is always the other one.
          for(const [i,name] of kids.entries()){
            const wrong=mark(call==='ㅁ'?'ㄴ':'ㅁ')
            const round=[[-.9,.5],[.9,.3],[0,-.9]][i]
            send(ops,name,[...i===2?[[wrong.x,wrong.d]]:[],[spot.x+round[0],spot.d+round[1]]],[4.1,3.3,3.9][i])
          }
        }
        const time=ops.elapsed(id,dt),there=distance(p,spot)<1.7
        look(ops,'sister',spot,dt)
        ops.aim(null,'','Run to the letter she calls',call+'   ·   “'+words[1].slice(0,-1)+'”')
        if(time<limit && !there) return false
        facts.calling=0
        facts.round++
        facts.score+=there
        if(facts.round===2) ops.talk([Ma('앉아서 뭐 해요?','What’s he sitting down for?'),E('쉬어요.','Resting.')],true)
        if(there) game.emit('chalk',spot)
        else{
          facts.missed=(facts.missed??0)+1
          if(facts.missed===1) ops.talk([E('다리를 봐요, 다리.','Look at the legs. The legs.')],true)
          if(facts.missed===3) ops.talk([Do('형 막동이보다 못해!','He’s worse than Mak-dong!')],true)
        }
        if(facts.round<5) return false
        facts.class=2
        ops.talk([
          ...facts.score>3?[E('상으로 떡 하나.','You win one rice cake.'),Ma('떡 있어요?','There’s rice cake?'),E('… 말이 그렇다고.','…It’s just something you say.')]:[],
          E('붙이면 말이 돼요. 선 사람 위에, 앉은 사람 밑에.','Put them together and they say something. Standing man on top, sitting man below.')
        ],there)
        facts.spelt=0
      }
      // Two letters make a word, and here a word is something you run.
      if(facts.class===2 && facts.spelt<2){
        const next=['ㅅ','ㄴ'][facts.spelt],spot=mark(next)
        look(ops,'sister',p,dt)
        ops.aim(null,'','Run the word',facts.spelt?'ㅅ + …   ·   Now the man sitting below':'Standing man first, then the man sitting below')
        if(distance(p,spot)>1.7) return false
        facts.spelt++
        game.emit('chalk',spot)
        if(facts.spelt<2) return false
        for(const [i,name] of kids.entries()) send(ops,name,[[spot.x+[-1.2,1.2,.2][i],spot.d+[1,.7,1.7][i]]],3.6)
        ops.talk([Su('… 선!','…“Seon”!'),Do('조선 할 때 선! 우리나라!','“Seon,” like in “Joseon”! That’s our country!')],true)
      }
      if(facts.class===2){
        for(const name of kids) if(!ops.who(name).path?.length) look(ops,name,sister,dt)
        ops.aim(null,'','Join Eun-ji’s class','')
        if(game.queue.length) return false
        // They were loud, and the word was that one.
        facts.class=3
        facts.time.wall=0
        send(ops,'master',[[21,20.2],[20.8,24],[22.7,28.6]],2.5)
        ops.talk([E('쉿! 누가 와. 지워! 발로!','Shh! Somebody’s coming. Rub them out! Use your feet!')],true)
      }
      if(facts.class===3){
        const left=letters.filter(at=>!facts.rubbed.includes(at.letter)),time=ops.elapsed('wall',dt)
        ops.aim(closest(ops,left)??null,left.length?'Letter':'',left.length?'Rub out the letters':'Keep still',left.length?'Walk over them   ·   '+(3-left.length)+' of 3':'')
        for(const at of left){
          if(distance(p,at)<1.05 && p.speed>.4 && ops.elapsed('rub'+at.letter,dt)>.42) facts.rubbed.push(at.letter),game.emit('soil',at)
        }
        // One of the others takes the one he leaves till last.
        const far=[...left].sort((a,b)=>distance(b,p)-distance(a,p))[0]
        if(time>1 && !facts.helper && far) facts.helper=far.letter,send(ops,'dol',[[far.x,far.d]],3.4)
        const his=facts.helper && mark(facts.helper)
        if(his && !facts.rubbed.includes(facts.helper) && distance(ops.who('dol'),his)<.6 && ops.elapsed('dolrub',dt)>1) facts.rubbed.push(facts.helper),game.emit('soil',his)
        if(master.path?.length || time<1) return false
        facts.class=4
        ops.talk([
          M('거기 누가 있소?','Is somebody back there?'),
          M('… 아무도 없구려.','…Nobody, I see.'),
          ...left.length?[M('헌데 ‘아무도’가 글자를 덜 지웠소.','And yet Nobody forgot to rub this one out.')]:[],
          M('앞마당에 순사가 와 있소. 바람도 살살 부는 게 좋겠소.','There’s a policeman out in front. The wind had better blow quietly.'),
          M('내 점심을 두고 가겠소. 바람이 먹겠지.','I’ll leave my lunch here. For the wind.'),
          Ma('떡 있어요?','There’s rice cake?')
        ],true)
      }
      if(facts.class===4){
        ops.aim(null,'','Keep still','')
        look(ops,'master',point(24.6,60),dt)
        for(const name of [...kids,'sister']) if(!ops.who(name).path?.length) look(ops,name,master,dt)
        if(speaking(ops,'Schoolmaster')) return false
        Object.assign(facts,{class:5,lunch:1,rubbed:['ㅁ','ㅅ','ㄴ']})
        send(ops,'master',[[20.8,24],[21,20.2],[25.2,20]],1.8)
        send(ops,'makdong',[[23.4,28.8]],2.6)
        send(ops,'dol',[[25.6,27.6]],2.8)
        ops.talk([
          E('분필 다 썼다. 내일은 새 거로 해요!','That’s the last of the chalk. We’ll have more tomorrow!'),
          J('돈은 누가 내는데?','Who’s paying for that?'),
          E('오빠.','You are.'),
          Do('형! 가기 전에 제 연 좀 꺼내 줘요!','Hey! Get my kite down before you go!')
        ])
        ops.save()
      }
      // One more thing on the way, or not.
      if(speaking(ops,'Eun-ji','Jun-seo')) return false
      ops.aim(tree,'Kite','Shake Dol-i’s kite out of the tree','')
      if(!ops.who('dol').path?.length) look(ops,'dol',tree,dt)
      if(ops.offer('kite',tree,'Shake the tree',{time:1.2,reach:2.1,hands:'fence'})){
        game.deeds.add('kite')
        ops.talk([
          Do('살았다! 아버지가 만들어 준 거예요.','You saved it! My father made this.'),
          J('아버지는 어디 가셨는데?','Where’s he gone?'),
          Do('철도 놓으러요. 연 보고 집 찾아오시라고요.','To build the railway. He’ll look for my kite when he comes back, to find the house.')
        ],true)
        return true
      }
      if(distance(p,tree)<9.5 || distance(p,ops.who('dol'))<9.5) return false
      ops.talk([Do('… 치사해.','…No fair.')])
      return true
    },
    leave(ops){
      send(ops,'makdong',[[21.4,28.4],[17,28.2],[-1.31,29.4]],2.2)
      if(ops.game.deeds.has('kite')) send(ops,'dol',[[26.8,30],[27,36]],3)
      else send(ops,'dol',[[21.6,28.6]],2.2)
    },
    skip(ops){Object.assign(ops.facts,{class:5,lunch:1,rubbed:['ㅁ','ㅅ','ㄴ']})}
  },
  // Mi-ja has mislaid a pair of glasses she never owned, Min-jae has a sheet
  // of paper, and there is a policeman coming down the road.
  letter:{
    enter(ops){ops.facts.letter=0},
    resume(ops){
      const {facts}=ops
      if(!ops.who('sister').path?.length) bring(ops,'sister',1.3)
      ops.game.held=null
      facts.eyes=0
      if(facts.letter>1 && facts.letter<5) put(ops,'friend',.5,35.9,right)
      if(facts.letter===3||facts.letter===4){
        facts.letter=2
        facts.time.pat=0
        facts.given=0
        put(ops,'post',1,53,Math.PI)
        put(ops,'taesik',.1,54,Math.PI)
        for(const id of ['paper','shh','search']) delete facts.said[id]
      }
    },
    update(ops,dt){
      const {facts,game,p}=ops,{shop,sister,friend,post,taesik}=game.tags,[first,last]=pages
      if(!facts.letter){
        if(game.company.grip?.person!==sister) ops.beside('sister',1.3,1.5)
        ops.aim(shop,'Mi-ja',undefined,'')
        if(distance(p,tree)>6) ops.chat('dinner',[
          E('오빠, 우리나라를 되찾으면 뭐 할 거야?','What will you do when we get our country back?'),
          J('너랑 밥 먹어야지.','Have dinner with you.'),
          E('그럼 설거지는 오빠가 해!','Then you’re doing the dishes!')
        ])
        aside(ops,dt)
        look(ops,'shop',p,dt)
        if(!near(ops,shop,3.4)) return false
        facts.letter=1
        send(ops,'sister',[[1.75,33.2]],2)
        ops.talk([
          Mi('분필을 또? 그걸 먹니?','More chalk? What do you do, eat it?'),
          E('학생이 셋이에요. 오빠까지 넷.','I have three students. Four, with him.'),
          Mi('준서야, 이것 좀 봐 줘. 안경을 두고 왔네.','Jun-seo, read me this. I left my glasses at home.'),
          E('아줌마 안경 없잖아요.','You don’t have any glasses.')
        ],true)
        ops.save()
      }
      look(ops,'shop',facts.letter>1&&facts.letter!==4?first:p,dt)
      look(ops,'sister',facts.letter===4?post:p,dt)
      if(facts.letter===1){
        ops.aim(first,'Letter','Read Mi-ja her letter','')
        if(!ops.offer('page1',first,'Read the first page',{time:1,reach:2.1,height:.9,hands:'papers'})) return false
        facts.letter=2
        game.emit('paper',first)
        send(ops,'friend',[[-1.1,40.2],[.5,35.9]],2.7)
        ops.talk([
          J('‘강 건너는 일을 합니다. 돈은 못 보냅니다.’','“I take people over a river. I can’t send money.”'),
          Mi('누가 돈 달래. … 또?','Who asked for money? …What else?')
        ],true)
        ops.save()
      }
      // There is a second page. Min-jae has something he can't wait with.
      if(facts.letter===2){
        ops.aim(friend,'Min-jae','See what Min-jae wants','')
        if(!friend.path?.length) look(ops,'friend',p,dt)
        if(friend.path?.length || game.queue.length>1) return false
        if(ops.once('paper')){
          game.held={kind:'handbill',seed:3}
          game.emit('paper',friend)
          send(ops,'post',[[.95,44],[.1,37.7]],1.75)
          send(ops,'taesik',[[.1,45],[-.9,38.3]],1.75)
          ops.talk([
            K('준서야. 이거 봐.','Jun-seo. Look at this.'),
            K('서울에선 벌써 읽었대. 독립 선언서. 몇천 명이 모여서.','They’ve read it out in Seoul. The declaration of independence. Thousands of people.'),
            K('내일이 장날이잖아. 여기서도 읽자.','Tomorrow’s market day. Let’s read it here.'),
            J('아버지가 아시면 난리 나.','If my father finds out, he’ll have a fit.')
          ])
        }
        // Whoever is still reading when they get here is reading it to them.
        const range=distance(post,p)
        if(range>8.5) return false
        facts.letter=3
        facts.time.pat=0
        if(ops.once('shh')) ops.talk([Mi('쉿, 순사다.','Shh! A policeman.')],true)
      }
      if(facts.letter===3){
        const time=ops.elapsed('pat',dt),there=!post.path?.length
        // Min-jae is searched first. The guard looks up every few seconds.
        if(there && ops.once('search')){
          facts.time.pat=0
          ops.talk([
            F('止まれ。上着を開けろ。','Stop there. Open your jackets.'),
            T('멈추라고 하십니다. 저고리 풀고, 한 명씩.','He says stop. Jackets open, one at a time.'),
            K('간지러워요.','That tickles.'),
            T('… くすぐったいそうです。','…He’s ticklish, sir.')
          ],true)
        }
        facts.eyes=there?Number(time%3.5>2.3):Number(distance(post,p)<4.5)
        if(there) look(ops,'post',facts.eyes?p:friend,dt)
        look(ops,'taesik',there?friend:p,dt)
        look(ops,'friend',post,dt)
        ops.aim(facts.given?null:sister,facts.given?'':'Eun-ji',facts.given?'Keep still':'Get rid of the handbill',
          facts.given?'':facts.eyes?'He’s looking':'Eun-ji has a chalk pouch   ·   Or keep it in your jacket')
        const looking=facts.eyes && game.helpTime>.15 && !facts.given
        if(looking) ops.talk([F('おい。何をしている。','Hey. What are you doing?')],true)
        if(!facts.given && !looking && ops.offer('pouch',sister,'Slip it into Eun-ji’s pouch',{time:.8,reach:2.1,height:.8,front:.3,hands:'papers'})){
          facts.given=1
          game.held=null
          game.emit('paper',sister)
          ops.talk([E('이거 뭐야?','What’s this?'),J('숙제.','Homework.')],true)
        }
        if(!there || !(looking || time>10.5 || facts.given && !game.queue.length && time>5)) return false
        facts.letter=4
        game.held=null
        send(ops,'post',[[clamp(p.x-1.1,-1,1.2),clamp(p.d+.9,33,39)]],1.6)
        ops.talk([T('다음.','Next.')],true)
        game.deeds.add(facts.given?'eunjiCarried':'laundry')
        ops.talk(facts.given?[
          F('この子の袋は。','What’s in the girl’s pouch?'),
          T('… チョークです。先生ごっこを。','…Chalk, sir. She plays teacher.'),
          E('놀이 아닌데.','I’m not playing.'),
          F('行け。','Go on.')
        ]:[
          F('その膨らみは何だ。','What’s that bulge?'),
          T('… 洗濯物です。','…Laundry, sir.'),
          E('오빠 빨래 한 번도 안 했는데.','He’s never done laundry in his life.'),
          F('何と言った。','What did she say?'),
          T('… よく手伝う兄だと。','…That he’s a great help at home.')
        ])
        ops.talk([
          ...facts.torn?[T('게시판 종이, 네가 뗐지. 내가 쓴 거야.','You tore down that notice. I wrote it.'),J('글씨 보고 알았어.','I knew the handwriting.')]:[],
          T('내일은 장에 나오지 마. 둘 다.','Stay away from the market tomorrow. Both of you.')
        ])
      }
      if(facts.letter===4){
        ops.aim(null,'','Keep still','')
        look(ops,'post',facts.given?sister:p,dt)
        for(const name of ['taesik','friend']) look(ops,name,name==='friend'?post:p,dt)
        if(speaking(ops,'Officer','Tae-sik')) return false
        facts.letter=5
        send(ops,'post',[[.6,31],[1,8],[.9,-20]],1.7)
        send(ops,'taesik',[[-.5,30],[0,8],[0,-21]],1.7)
        ops.talk([
          K('나 어젯밤에 세 번 토했어. 그래도 갈 거야.','I threw up three times last night. I’m still going.'),
          K('해 지면 인쇄소로 와.','Come to the print shop when it gets dark.')
        ])
        ops.save()
      }
      if(facts.letter===5){
        if(!friend.path?.length && !speaking(ops,'Min-jae') && friend.d<44) send(ops,'friend',[[-1.4,40],[-1.7,60]],2.2)
        if(speaking(ops,'Min-jae')) return false
        ops.aim(closest(ops,[last,shop]),'','Tell Mi-ja how it ends','The second page has one line: “Don’t look for me.”')
        const read=ops.offer('page2',last,'Read her the last line',{time:.8,reach:2.1,height:.9,front:.8,hands:'papers'})
        if(!read && !ops.offer('give',shop,'Say that was all',{reach:2.3,front:.8})) return false
        game.deeds.add(read?'letterTrue':'letterSoft')
        facts.letter=6
        game.emit('paper',last)
        ops.talk([
          ...read?[
            J('… ‘찾지 마세요.’','…“Don’t look for me.”'),
            Mi('… 종이 아깝게. 한 줄 쓰고 한 장을.','…A whole page for one line. What a waste of paper.')
          ]:[
            J('그게 다예요.','That’s all.'),
            Mi('뒷장은?','And the second page?'),
            J('… 비었어요.','…It’s blank.'),
            Mi('빈 종이를 부쳐? 헤픈 건 여전하네.','He mailed a blank page? Wasteful as ever.')
          ],
          Mi('답장을 하려면 내 이름은 쓸 줄 알아야지. 분필값은 그걸로 하자.','If I’m going to write back, I’ll need to know how to write my name. Teach me that, and the chalk is yours.')
        ],true)
        ops.save()
      }
      ops.aim(null,'','Teach Mi-ja to write her name','')
      if(!ops.lesson && game.queue.length>1) return false
      ops.lesson=1
      // She asks while he has his hands full, and he says yes the way one does.
      if(!game.queue.length) ops.once('promise',[
        E('오빠, 내일 꼭 깨워 줘. 나도 갈래.','Wake me tomorrow, please. I want to go too.'),
        J('알았어, 한 선생님.','Yes, Teacher Han.')
      ])
      if(!ops.write('미자  ·  Mi-ja',strokes,'Write Mi-ja’s name with Eun-ji')) return false
      return true
    },
    leave(ops){ops.game.held=ops.lesson=null},
    skip(ops){ops.facts.letter=6}
  },
  // Dusk. One letter is missing, and then there are fourteen sheets to pull.
  press:{
    place:'The print shop, that night',
    from:[-20.4,77.7,-right,-.05],hour:'dusk',
    enter(ops){Object.assign(ops.facts,{print:0,run:0,blots:0,sheets:0,lamp:1,hid:[]})},
    resume(ops){
      const {facts}=ops
      put(ops,'friend',...facts.print?[-23.1,80.1,2.6]:[-20.9,79,-right])
      put(ops,'printer',-25.2,77.7,1.2)
      put(ops,'okbun',-23.7,76.1,1.3)
      for(const name of ['post','guard','taesik','shop']) ops.who(name).hidden=true
      ops.beat0=null
    },
    update(ops,dt){
      const {facts,game,p,clock}=ops,n=facts.print
      for(const name of ['okbun','printer']) look(ops,name,n?bench:p,dt)
      if(ops.once('password')){
        ops.talk([
          O('누구야. 암호 대.','Who’s there? Password.'),
          K('우리 암호 있었어?','We have a password?'),
          O('없어. 들어와.','No. Get in here.'),
          P('마침 잘 왔네. 글자 하나가 누웠어.','Good timing. One of my letters is lying on its side.'),
          O('순사가 누운 글자는 못 읽는대요? 그냥 찍어요!','You think the police can’t read it sideways? Just print it!'),
          P('‘선’ 자 하나 찾아 주게. 저 서랍에 있네.','Find me the syllable “seon.” It’s in those drawers.'),
          J('선 사람 위에, 앉은 사람 밑에…','Standing man on top, sitting man below…')
        ])
        send(ops,'friend',[[-21.7,79.9],[-23.1,80.1]],1.7)
      }
      if(!ops.who('friend').path?.length) look(ops,'friend',bench,dt)
      const work=(id,label,time,more)=>ops.offer(id,bench,label,{time,reach:1.9,height:1.2,front:.3,hands:'fence',...more})
      const next=()=>{facts.print++;ops.save()}
      if(n===0){
        ops.aim(point(-25.3,78.4),'Drawers of type','Find the letter “seon”','A man standing, over a man sitting down')
        for(const {letter,sound,...at} of drawers){
          if(!ops.offer('type'+letter,at,'Take  '+letter,{reach:1.75,front:.8,height:1.3})) continue
          game.emit('wood',at)
          if(letter==='선'){
            ops.talk([P('그렇지. 세워 놓게.','That’s him. Stand him up.')],true)
            next()
          }else ops.talk([P('그건 ‘'+letter+'’일세.','That’s a “'+sound+'.”'),
            ...ops.once('eyes')?[O('우리 아버지보다 눈이 나쁘네.','Your eyes are worse than my father’s.')]:[]],true)
        }
        return false
      }
      if(n<3){
        ops.aim(bench,'Press','Print the declaration',n>1?'Hold E and step back with S':'')
        if(n===1 && work('paper','Lay the paper',.6,{hands:'papers'})){
          game.emit('paper',bench)
          ops.talk([O('귀 맞춰. 비뚤면 다시 찍으래, 저 양반.','Match the corners. He’ll make us do it over.')],true)
          next()
        }
        if(n===2 && work('pull','Pull it toward you',.45,{pull:true,reach:3.3})){
          game.emit('wood',bench)
          game.emit('paper',bench)
          facts.sheets=1
          ops.talk([
            P('네 쪽으로. 그렇지.','Toward you. That’s it.'),
            J('우리 아버지랑 똑같은 말씀을 하시네.','My father says exactly the same thing.'),
            O('종이는 내가 놓을게. 놓을 때마다 당겨.','I’ll lay the paper. Every time I do, you pull.')
          ],true)
          next()
        }
        return false
      }
      if(n===3){
        // Ok-bun lays, he pulls, and she gets faster.
        ops.aim(bench,'Press','Keep up with Ok-bun',facts.run+' of '+sheets+'   ·   Press E as the paper goes down')
        if(!near(ops,bench,2.4)) return ops.beat0=null,false
        const beat=ops.beat0??=clock+(facts.run?1:2.6),age=clock-beat,window=Math.max(.52,.86-.026*facts.run)+.12*Math.min(5,facts.blots)
        if(age>0 && ops.rung!==beat){
          ops.rung=beat
          game.emit('paper',bench)
        }
        if(age>0 && age<window && ops.offer('run'+facts.run+'-'+facts.blots,bench,'Pull',{reach:2.4,front:.1,height:1.2})){
          facts.run++
          facts.sheets=1+facts.run
          game.emit('wood',bench)
          ops.beat0=clock+Math.max(.3,.62-.025*facts.run)
          if(facts.run===2) ops.talk([K('조선의 독립국임과, 조선인의 자주민임을 선언하노라.','We declare Korea independent, and her people free.'),O('소리 내지 마. 벽 얇아.','Not out loud. The walls are thin.')])
          if(facts.run===6) ops.talk([
            O('너는 왜 해, 이거?','So why are you doing this?'),
            J('민재가 하자고 해서.','Min-jae asked me to.'),
            O('쟤가 강에 뛰어들라면 뛰어들어?','If he told you to jump in the river, would you?'),
            K('얘는 뛰어들었어. 작년에.','He did. Last year.')
          ])
        }else if(age>=window){
          facts.blots++
          game.emit('paper',bench)
          ops.beat0=clock+.7
          if(facts.blots===1) ops.talk([P('번졌네. 닦고 다시.','It’s blotted. Wipe it and start again.')],true)
          if(facts.blots===3) ops.talk([O('먹이 공짜인 줄 알아?','You think ink’s free?')],true)
        }
        if(facts.run<sheets) return false
        if(facts.blots<2) game.deeds.add('cleanPrint')
        next()
      }
      // The type is still wet. One more, or leave it.
      ops.aim(stack,'Drying line','Hang up the last ones','The type still has ink on it')
      if(!game.deeds.has('eunjiSheet') && work('extra','Print one for Eun-ji',.45,{pull:true,reach:3.4,front:.5})){
        game.deeds.add('eunjiSheet')
        game.emit('wood',bench)
        game.emit('paper',bench)
        ops.talk([
          O('그건 누구 거야?','Who’s that one for?'),
          J('동생. 선생이야. 학생이 셋이고.','My sister. She’s a teacher. Three students.'),
          O('… 그건 번졌어. 깨끗한 걸로 줘.','…That one’s smudged. Give her a clean one.')
        ],true)
      }
      if(!ops.offer('hang',stack,'Hang them up',{time:.7,reach:2,height:.8,hands:'papers'})) return false
      game.emit('paper',stack)
      return true
    },
    leave(ops){ops.beat0=null},
    skip(ops){ops.facts.print=4}
  },
  // Nobody has knocked yet. There is a lantern on the road.
  hush:{
    enter(ops){Object.assign(ops.facts,{sheets:60,lamp:1,hid:[],walking:0,gone:0,heard:0})},
    resume(ops){
      const {facts}=ops
      if(facts.gone) return
      put(ops,'printer',-25.2,77.7,1.2)
      put(ops,'okbun',-23.7,76.1,1.3)
      put(ops,'friend',-23.1,80.2,2.6)
      facts.walking=0
    },
    update(ops,dt){
      const {facts,game,p}=ops,{guard}=game.tags
      const shop=point(-22,77.5)
      if(!facts.walking && ops.elapsed('hush',dt)>1.2 && !speaking(ops,'Ok-bun')){
        facts.walking=1
        const [a,b]=arrive(game,[point(1.1,66),point(-.3,65)],{min:18})
        put(ops,'guard',a.x,a.d,-right,{post:null,lantern:true,hidden:false})
        put(ops,'taesik',b.x,b.d,-right,{hidden:false})
        send(ops,'guard',[[-3,73.4],[-13,73.6],[-18.2,77.3]],2.4)
        send(ops,'taesik',[[-4,72.5],[-14,72.6],[-18,75.8]],2.4)
        ops.talk([O('누가 와. 불. 종이. 판. 빨리!','Somebody’s coming. Lamp. Paper. Press. Quick!')],true)
      }
      const walking=facts.walking,distant=walking?distance(guard,shop):40
      if(!facts.gone){
        const {hid}=facts
        const things=[
          ['lamp',pressLamp,'Blow out the lamp',{reach:2.2},'breath'],
          ['paper',jar,'Put the sheets in the jar',{time:.8,reach:1.9,height:.6,hands:'papers'},'ceramic'],
          ['press',bench,'Throw the cloth over the press',{time:.7,reach:1.8,height:1.2,front:.2,hands:'aid'},'paper']
        ].filter(([id])=>!hid.includes(id))
        const here=walking && !guard.path?.length && distant<6
        if(walking && !ops.said('cats')) for(const [id,at,label,how,sound] of things) if(ops.offer('hide'+id,at,label,how)){
          hid.push(id)
          if(id==='lamp') facts.lamp=0
          game.emit(sound,at)
        }
        const busy=things.length && !here
        for(const name of ['printer','okbun','friend']) ops.who(name).seated=!busy
        const next=closest(ops,things.map(([,at])=>at))
        ops.aim(busy?next:null,'',busy?'Hide everything':'Keep still',
          busy?3-things.length+' of 3 hidden':p.speed>1.5?'They can hear you':'')
        if(!busy && p.speed>1.5 && distant<12 && ops.elapsed('noise',dt)>.5) facts.heard=1
        if(here){
          if(ops.once('cats')){
            if(things.length) game.deeds.add('pressSeen')
            ops.talk(facts.lamp?[
              F('あの明かりは何だ。','What’s that light?'),
              T('… 年寄りの内職です。','…Only an old man doing piecework at home, sir.'),
              F('名前を書いておけ。','Put his name down.'),
              T('영감님, 불 끄세요. … 이름 적었습니다.','Put the lamp out, sir. …I’ve written your name down.')
            ]:things.length?[
              F('あれは印刷機か。','Is that a printing press?'),
              T('… 壊れています。','…It’s broken, sir.'),
              F('名前を書いておけ。','Put his name down.'),
              T('… 적었습니다.','…I’ve written it down.')
            ]:[
              F('誰かいるのか。','Is somebody in there?'),
              T('… 猫です。','…Cats, sir.'),
              F('何匹だ。','How many?'),
              T('四匹です。','Four, sir.'),
              ...facts.heard?[F('大きな猫だな。','Big cats.')]:[],
              F('… 行くぞ。','…Move along.')
            ],true)
          }
          if(!speaking(ops,'Officer','Tae-sik')){
            facts.gone=1
            send(ops,'guard',[[-17,84],[-6,84.4],[0,97]],1.9)
            send(ops,'taesik',[[-16,83],[-7,83.4],[1,96]],1.9)
            ops.talk(things.length?[
              O('… 이름을 적었어. 아버지 이름을.','…He wrote it down. Your name.'),
              P('철자는 맞게 썼겠지. 그 애가 글씨는 좋아.','At least it’ll be spelled right. That boy writes well.')
            ]:[
              K('나는 무슨 고양이야?','What kind of cat am I?'),
              O('겁 많은 고양이.','The scared kind.')
            ])
          }
        }
        return false
      }
      for(const name of ['printer','okbun','friend']) ops.who(name).seated=distant<9
      if(distant<9) return false
      const hidden=facts.hid.includes('paper'),at=hidden?jar:stack
      ops.aim(at,hidden?'Jar':'Dry sheets','Take the sheets home to fold','')
      if(!ops.offer('sheets',at,'Take the sheets',{reach:2,height:.6})) return false
      facts.sheets=20
      game.emit('paper',at)
      ops.talk([
        O('내일 안 오면 집으로 찾아간다.','Don’t show up tomorrow and I’ll come and get you.'),
        K('해 뜨기 전에. 장터 입구에서.','Before sunrise. Where the market starts.')
      ],true)
      return true
    }
  },
  // After curfew. Round the back of the village, where nobody has a lantern
  // who isn't looking for somebody.
  home:{
    place:'After curfew',
    from:[-21.6,72.6,Math.PI,-.04],hour:'night',
    enter(ops){
      const {facts}=ops
      Object.assign(facts,{dropped:0,alarm:0,minjaeHome:0})
      const men=ops.section('curfew',[[-24,58.5,-1.6],[-33,38,1.4],[-26,27,-1.4]],{calm:true,lantern:true,pace:1.45})
      const rounds=[
        [[-23,59,0],[-34.5,56.5,2],[-33.5,50.5,1.5],[-23.5,52.5,-1.4]],
        [[-35,38,1.5],[-22.5,37,-1.6]],
        [[-24,29.5,-1.4],[-34,27,1.2],[-33,21.5,.6],[-24.5,22.5,-.6]]
      ]
      for(const [i,a] of men.entries()) a.round=rounds[i].map(([x,d,yaw])=>({x,d,yaw,wait:2.4}))
      ops.talk([
        K('순사들 등불이 세 개야.','The police have three lanterns out there.'),
        J('등불 있는 쪽이 못 보는 쪽이야.','Whoever’s holding the lantern can’t see past it.')
      ])
    },
    resume(ops){
      const {facts}=ops
      facts.alarm=0
      put(ops,'father',-2.62,16,-right)
      for(const name of ['taesik','guard']) if(!inView(ops.game,ops.who(name))) ops.who(name).hidden=true
      if(facts.minjaeHome<2){
        facts.minjaeHome=0
        put(ops,'minmother',doorstep.x,doorstep.d,-right,{lantern:true})
        put(ops,'friend',-20.9,73.6,Math.PI)
        if(distance(ops.p,ops.who('friend'))>6) bring(ops,'friend')
        ops.join('friend')
      }else for(const name of ['friend','minmother']) ops.who(name).hidden=true
    },
    alarm(ops,a){
      const {facts,game,p,clock}=ops
      // He finds paper on the ground, and that is what he stops for.
      facts.alarm=0
      facts.dropped++
      Object.assign(a,{calm:true,notice:0,wary:false,path:null,curious:{x:p.x,d:p.d,until:clock+8}})
      for(const b of ops.every('curfew')) b.dazed=clock+(a===b?9:4.5)
      game.emit('whistle',a)
      ops.notice('You dropped a bundle')
      ops.talk([F('誰だ！ 止まれ！','Who’s there? Stop!'),
        facts.minjaeHome?J('… 한 묶음 흘렸다.','…I dropped a bundle.'):K('놔둬! 뛰어!','Leave it! Run!')],true)
      ops.save()
    },
    update(ops,dt){
      const {facts,game,p}=ops,{friend,minmother}=game.tags
      ops.stealth=true
      // While one of them is picking up paper he sees nobody, Min-jae included.
      for(const a of ops.every('curfew')) if(a.dazed>ops.clock || facts.minjaeHome===1) Object.assign(a,{notice:0,wakeAt:null})
      ops.follow(dt)
      if(!facts.minjaeHome){
        ops.aim(minjaes,'Min-jae’s house','Get the handbills home in the dark',p.crouch>.6?'':'Stay out of the lanterns   ·   Hold C to keep low')
        look(ops,'minmother',p,dt)
        if(distance(p,minjaes)>3.4) return false
        // He is a poor liar, and she has known him all his life.
        facts.minjaeHome=1
        facts.corner=1
        facts.time.basket=0
        ops.leave('friend')
        send(ops,'friend',[[-21.3,46.6]],2)
        ops.talk([
          H('민재야! 이 밤중에 어디 갔다 와?','Min-jae! Where have you been at this hour?'),
          K('준서네 농기구 고쳐 주고 왔어요.','Fixing some tools for Jun-seo’s father.'),
          H('네가? 못 하나 못 박는 애가?','You? You can’t hit a nail.'),
          J('못은 제가 박고, 민재는 들고 있었어요.','I hit the nails. He held them.')
        ],true)
        return false
      }
      if(facts.minjaeHome===1){
        if(facts.corner){
          // The corner of a handbill hangs out behind him. She only turns her
          // back while she is digging in the basket.
          const time=ops.elapsed('basket',dt),turned=time>6 && time%6>1.6
          look(ops,'minmother',turned?point(minmother.x+3,minmother.d+.4):friend,dt)
          if(!friend.path?.length) look(ops,'friend',minmother,dt)
          ops.aim(friend,'Min-jae','Hide the paper sticking out of Min-jae’s jacket',turned?'':'She’s looking')
          const tuck=turned && ops.offer('tuck',friend,'Tuck it in',{time:.7,reach:2.1,front:.3,hands:'papers'})
          if(!tuck && time<20 && !(!turned && game.helpTime>.3)) return false
          facts.corner=0
          game.deeds.add(tuck?'tucked':'motherKnows')
          game.emit('paper',friend)
          if(!tuck) send(ops,'minmother',[[friend.x+.55,friend.d+.5]],1.6)
          ops.talk([
            ...tuck?[K('… 뭐 해, 간지럽게.','…What are you doing? That tickles.')]:
              [H('옷이 이게 뭐니. 다 나왔네.','Look at the state of you. It’s all hanging out.'),K('… 고마워요.','…Thanks.')],
            H('내일 장에 가면 소금 한 되만 사 와.','If you go to market tomorrow, bring me back a measure of salt.'),
            K('… 네. 장에 갈게요.','…Yes. I’ll go to market.'),
            H('이건 준서 거다. 큰 거.','This one’s for Jun-seo. The big one.'),
            K('제가 아들인데요.','I’m your son.'),
            H('넌 집에 오면 또 먹잖아.','You get to eat again when you come home.')
          ],true)
        }
        ops.aim(null,'','Say good night','')
        look(ops,'minmother',p,dt)
        if(!friend.path?.length) look(ops,'friend',p,dt)
        if(speaking(ops,'Min-jae','Min-jae’s mother') && distance(p,minjaes)<9) return false
        facts.minjaeHome=2
        send(ops,'minmother',[[-20.6,48.2],[-17.2,48.4],[-13.4,48.8]],1.7)
        send(ops,'friend',[[-20.6,47.7],[-17.2,48.4],[-13.4,48.4]],1.8)
        ops.save()
      }
      gone(ops,'friend','minmother')
      ops.aim(point(-5.4,17.6),'Home','Get the handbills home in the dark',p.crouch>.6?'':'Stay out of the lanterns   ·   Hold C to keep low')
      return p.x>-7 && p.d<21 && p.d>12
    },
    leave(ops){
      ops.stealth=false
      if(!ops.facts.dropped) ops.game.deeds.add('allSheets')
      // Their rounds end at the last house.
      for(const [i,a] of ops.every('curfew').entries()) ops.send(a,[[-24-i*2,46],[-26-i*2,96]],1.5,{side:0,calm:false,guided:true,curious:null,notice:0})
    }
  },
  // This morning they were only tied in. They have to stand like a fence
  // before it gets light.
  mend:{
    enter(ops){Object.assign(ops.facts,{mend:0,struck:0,missed:0,nerve:0})},
    resume(ops){
      const {facts,game}=ops
      put(ops,'father',-2.62,16,-right)
      ops.beat0=null
      Object.assign(facts,{nerve:0,box:0})
      if(facts.mend<2) return
      const [a,b]=arrive(game,[point(-.4,40),point(.7,41)],{min:18})
      put(ops,'guard',a.x,a.d,Math.PI,{lantern:true,hidden:false})
      put(ops,'taesik',b.x,b.d,Math.PI,{hidden:false})
      facts.mend=1
    },
    update(ops,dt){
      const {facts,game,p,clock}=ops,{father,guard,taesik}=game.tags
      const posts=Math.max(3,6-lost(facts)),all=Math.min(5,posts)*2
      // Nobody mends a fence and stops to listen. As long as they are being
      // asked, there is one more stake to see to.
      const asked=facts.mend===2 && !guard.path?.length
      if(facts.mend<3) look(ops,'father',fencePost,dt)
      if(!facts.mend){
        ops.aim(toolbox,'Toolbox','See what Father is doing out here','')
        if(near(ops,father,5.5)) ops.once('late',[
          D('늦었다.','You’re late.'),
          J('민재네 농기구 고치느라요.','We were fixing Min-jae’s tools.'),
          D('연장통 여기 있는데.','The toolbox is right here.'),
          D('… 저고리에 든 거, 거기 넣어라.','…Whatever’s in your jacket, put it in there.')
        ])
        if(!ops.said('late') || speaking(ops,'Jun-seo')) return false
        if(!ops.offer('box',toolbox,'Put the handbills in the toolbox',{time:.8,height:.4,reach:2,hands:'papers'})) return false
        facts.mend=1
        game.emit('wood',toolbox)
        ops.talk([D('온다. 이거 잡아라. 말뚝 박던 거다.','They’re coming. Take this. We’ve been putting in posts.')],true)
        ops.save()
      }
      if(facts.mend===1){
        facts.mend=2
        const [a,b]=arrive(game,[point(-.4,40),point(.7,41)],{min:18})
        put(ops,'guard',a.x,a.d,Math.PI,{lantern:true,hidden:false})
        put(ops,'taesik',b.x,b.d,Math.PI,{hidden:false})
        send(ops,'guard',[[-.4,30],[-1,18.6]],1.8,{hidden:false})
        send(ops,'taesik',[[.8,30],[.5,17.7]],1.8,{hidden:false})
      }
      // Father strikes, then the player. Two hammers, one stake.
      const at=stakeRow[Math.floor(facts.struck/2)%6]
      ops.aim(at,'Stake',asked?'Don’t stop hammering':'Drive in the stakes with Father',facts.mend<3?asked && facts.missed?'He’s looking at the toolbox':'Strike after Father does':'')
      const beat=ops.beat0??=clock+1.4,age=clock-beat
      if(facts.mend<3 && (asked || facts.struck<all) && near(ops,at,3.2)){
        if(age>0 && ops.rung!==beat){
          ops.rung=beat
          game.emit('wood',at)
        }
        if(age>.28 && age<1.02 && ops.offer('hit'+facts.struck+'-'+facts.missed,at,'Strike',{reach:3.2,front:.2,height:.8})){
          facts.struck++
          facts.missed=0
          facts.nerve=Math.max(0,(facts.nerve??0)-.12)
          ops.strike=clock
          game.emit('wood',at)
          ops.beat0=clock+.62
        }else if(age>1.3){
          facts.missed++
          if(asked) facts.nerve=Math.min(1,(facts.nerve??0)+.3)
          ops.beat0=clock+.3
        }
      }
      const here=!guard.path?.length && facts.mend===2
      if(!here) return facts.mend>2 && !game.queue.length
      for(const name of ['guard','taesik']) look(ops,name,at,dt)
      if(ops.once('hammer')) ops.talk([
        F('夜中に何をしている。','What are you doing at this hour?'),
        D('보면 모르냐. 울타리 고친다.','What does it look like? Mending my fence.'),
        T('… 낮에 하시지 그러셨어요.','…You could do it in the daytime, sir.'),
        D('낮에는 자꾸 누가 재러 와서.','In the daytime somebody keeps coming to measure it.'),
        T('… 말뚝에 번호가 있네요.','…These stakes have numbers on them.'),
        D('세다가 까먹을까 봐.','So I don’t lose count.')
      ],true)
      ops.watched='He’s watching your hands'
      game.suspicion=facts.nerve>.1?facts.nerve:0
      if(facts.nerve>=1) facts.box=1
      if(!facts.box && speaking(ops,'Officer','Tae-sik','Dae-hyun') || facts.struck<all/2 && !facts.box && ops.elapsed('stare',dt)<12) return false
      facts.mend=3
      ops.watched=null
      game.suspicion=0
      game.queue.length=Math.min(game.queue.length,1)
      ops.talk(facts.box || facts.struck<all/2?[
        F('その箱を開けろ。','Open that box.'),
        T('… 釘だけです。','…Only nails, sir.'),
        F('… 行くぞ。','…Move along.'),
        D('태식아. 밤길 조심해라.','Tae-sik. Mind how you go in the dark.')
      ]:[
        T('垣根の修理です。几帳面な人で。','He’s fixing his fence, sir. He’s a careful man.'),
        F('… 行くぞ。','…Move along.'),
        D('태식아. 밥은 먹고 다니냐.','Tae-sik. Are they feeding you?'),
        T('… 네.','…Yes, sir.')
      ],true)
      return false
    },
    leave(ops){
      send(ops,'guard',[[.4,8],[1.1,-24]],1.6)
      send(ops,'taesik',[[1.2,8],[1.9,-24]],1.6)
    }
  },
  // Four people, three bowls, and nobody says so. His own is the only one he
  // can do anything about.
  supper:{
    place:'Home',
    from:[.25,-.2,-1.24,-.3],hour:'night',
    resume(ops){
      family(ops)
      ops.game.held=ops.facts.ate?null:'rice'
      ops.counted=false
      for(const a of ops.every('curfew')) Object.assign(a,{hidden:true,hp:0,down:1,calm:false})
    },
    enter(ops){
      Object.assign(ops.facts,{lamp:2,ate:0})
      ops.talk([
        S('웬 먹이야? 손에.','Where’s that ink from? On your hands.'),
        J('은지 글씨 봐 주다가요.','I was helping Eun-ji with her letters.'),
        E('나 먹 안 쓰는데. 분필 쓰는데.','I don’t use ink. I use chalk.'),
        S('… 밥 식는다.','…Your rice is getting cold.'),
        J('어머니는요?','What about you, Mother?'),
        S('난 벌써 먹었지.','I’ve already eaten.'),
        E('또!','Again!')
      ])
    },
    update(ops,dt){
      const {facts,game,p}=ops,{mother,sister}=game.tags
      if(!facts.ate){
        ops.aim(null,'','Give your rice away, or eat it','Three bowls for four people')
        if(game.queue.length>2) return false
        const own={hp:1,...point(p.x+.7*Math.sin(p.yaw),p.d+.7*Math.cos(p.yaw))}
        const who=ops.offer('riceMother',mother,'Give it to Mother',{reach:3.4,height:.6,front:.93})?'mother':
          ops.offer('riceSister',sister,'Give it to Eun-ji',{reach:3.4,height:.6,front:.93})?'sister':
          ops.offer('riceOwn',own,'Eat it yourself',{height:.8,cost:9})?'own':null
        if(!who) return false
        facts.ate=who
        game.deeds.add({mother:'riceMother',sister:'riceSister',own:'riceOwn'}[who])
        game.held=null
        game.emit('ceramic',table)
        ops.talk([
          ...{
            mother:[
              J('그럼 저랑 나눠 먹어요.','Then share mine, Mother.'),
              S('… 한 숟갈만이다.','…One spoonful. No more.')
            ],
            sister:[
              E('오빠는 안 먹어?','Aren’t you having any?'),
              J('선생님 먼저.','Teachers first.'),
              E('… 어머니, 저 배불러요.','…Mother, I’m full.'),
              S('이 집엔 배부른 사람만 사네.','Nobody in this house is ever hungry.')
            ],
            own:[
              D('그래, 먹어 둬라. 내일 많이 걸을 텐데.','Good. Eat up. You’ll be doing a lot of walking tomorrow.'),
              J('… 내일요?','…Tomorrow?'),
              D('여보, 이것 좀 먹어. 난 배불러.','Have mine, dear. I’m full.'),
              S('당신까지 왜 이래요.','Oh, not you too.')
            ]
          }[who],
          E('설거지는 오빠.','Jun-seo’s doing the dishes.'),
          J('나라 찾으면 한댔지.','I said when we get the country back.'),
          E('그럼 적어 놔야지. 하나!','Then I’m writing it down. That’s one!'),
          E('해 뜨기 전에 깨워. 뜬 다음 말고.','Wake me before the sun’s up. Not after.')
        ],true)
        ops.save()
      }
      ops.aim(null,'','Say good night','')
      // One chalk mark under the window for every wash he owes. The wall
      // holds thirty-one of them when he comes back to it.
      if(!facts.tally && !ops.counted && game.queue.length<3){
        ops.counted=true
        send(ops,'sister',[[1.6,2.4],[2.2,2.8]],1.8,{seated:false})
      }
      if(!facts.tally && distance(sister,point(2.2,2.8))<.5){
        sister.duckUntil=game.clock+1.6
        facts.tally=1
        game.emit('chalk',sister)
      }
      look(ops,'sister',facts.tally && !(sister.duckUntil>game.clock)?p:point(2.31,3.4),dt)
      return !game.queue.length && !!facts.tally
    },
    leave(ops){ops.game.held=null}
  },
  // Sun-hee has known since the ink. She sits down and folds.
  fold:{
    place:'Later that night',
    from:[2.1,1.15,1,-.42],hour:'night',
    enter(ops){Object.assign(ops.facts,{folded:0,lamp:3,tally:1})},
    resume(ops){
      family(ops,{abed:true})
      if(ops.facts.folded>1) put(ops,'mother',3.05,2.62,Math.PI,{seated:true})
    },
    update(ops,dt){
      const {facts,game}=ops,n=facts.folded,{mother}=game.tags
      ops.aim(desk,'Handbills',undefined,n?n+' of 3 bundles':'')
      if(n && !mother.path?.length){
        mother.seated=n>1
        look(ops,'mother',desk,dt)
      }
      // What she has to say is not said over the paper.
      if(n && game.queue.length>1) return false
      if(!ops.offer('fold'+n,desk,'Fold',{time:1,reach:1.9,height:.5,hands:'papers'})) return false
      facts.folded++
      game.emit('paper',desk)
      // She was never asleep.
      if(n===0){
        put(ops,'mother',-1.5,-.4,.8)
        send(ops,'mother',[[.6,.2],[1.5,2.55],[3.05,2.62]],1.2)
      }
      ops.talk([
        [S('눈 버린다.','You’ll ruin your eyes.'),S('귀퉁이를 이렇게 눌러야 안 펴져.','Press the corner like this or it opens up.')],
        [S('내일 장에 가니?','Are you going to market tomorrow?'),J('… 네.','…Yes.'),
          S('주먹밥 싸 놓을게. 두 개.','I’ll leave rice balls by the door. Two.'),J('저 혼자 가는데요.','It’s just me going.'),
          S('민재도 먹어야지.','Min-jae has to eat too.')],
        [S('은지가 깨워 달라더라.','Eun-ji asked me to wake her.'),J('저한테도 그랬어요.','She asked me too.'),
          S('… 난 내일 늦잠을 잘 것 같구나.','…I think I’ll oversleep tomorrow.')]
      ][n])
      ops.save()
      return facts.folded>2
    },
    skip(ops){ops.facts.folded=3}
  },
  // He promised. The player has to be the one who doesn't knock.
  threshold:{
    place:'Before sunrise',
    from:[-1.4,.1,1.9,-.1],hour:'dawn',solemn:true,
    enter(ops){Object.assign(ops.facts,{lamp:0,door:0})},
    resume(ops){family(ops,{abed:true})},
    update(ops){
      const {facts,game,p}=ops
      const door=point(bedroom.x,bedroom.d)
      if(facts.door===0){
        ops.aim(door,'Eun-ji’s door','Wake Eun-ji','')
        if(near(ops,door,2)) ops.chat('dream',[E('… 덕은… 디귿 하나…','…“Deok”… one D…')])
        // His hand goes up. Nothing knocks.
        if(ops.offer('knock',door,'Knock',{time:1.9,reach:1.7,height:1.3,hands:'answer'})){
          facts.door=1
          game.emit('breath')
          ops.save()
        }
        return false
      }
      if(game.deeds.has('eunjiSheet') && !game.deeds.has('sheetLeft') &&
        ops.offer('leave',door,'Leave her the page',{time:.8,reach:1.5,height:.4,hands:'papers'})){
        game.deeds.add('sheetLeft')
        game.emit('paper',door)
        ops.save()
      }
      if(facts.door===1){
        ops.aim(shoes,'Shoes','Go before it gets light','')
        if(!ops.offer('shoes',shoes,'Put on your shoes',{height:.3,reach:1.8})) return false
        facts.door=2
        game.emit('chalk')
        ops.talk([J('… 깨워 주면 준다더니.','…You said I’d only get my half if I woke you.')])
        ops.save()
      }
      if(facts.door===2){
        ops.aim(parcel,'Rice balls','Go before it gets light','')
        if(!ops.offer('parcel',parcel,'Take the rice balls',{height:.3,reach:1.8})) return false
        facts.door=3
        game.emit('paper',parcel)
        ops.talk([S('… 해 지기 전에 와.','…Be home before dark.')])
        ops.save()
      }
      ops.aim(point(0,9),'Road','Go before it gets light','')
      return p.d>6.4
    }
  }
}

export const village={
  version:2,beats,
  // Where somebody stands who comes back from an older save.
  poses:{stakes:[39.75,41.4,1.2,-.24],fence:[-1.5,19.6,-2.5,-.1],letter:[20.6,28.1,-right,-.04],hush:[-22.8,77.6,-right,-.1],mend:[-5.6,21,2.4,-.1]},
  voices:{
    Schoolmaster:'master','Dol-i':'dol','Sun-deok':'sundeok','Mak-dong':'makdong',Washerwoman:'washer',
    Surveyor:'surveyor','Tae-sik':'taesik',Grandmother:'granny','Old man':'oldman',
    'Min-jae’s mother':'minmother',Printer:'printer','Ok-bun':'okbun',
    Officer:ops=>ops.who(ops.game.past('letter')?'guard':'post')
  },
  lines:{
    fence:({facts})=>[
      D('태식아. 너희 밭에도 까치가 있었으면 좋았을걸.','Tae-sik. I wish your family’s field had had some magpies.'),
      ...facts.asked?[]:knots
    ],
    // Whoever carried it, she can read.
    letter:({facts})=>[
      Mi('겨우 두 글자야? 이걸 평생 무서워했네.','Only two letters? I’ve been afraid of that my whole life.'),
      facts.given?E('여기. 읽어 봤어.','Here. I read it.'):E('그거 빨래 아니지.','That wasn’t laundry.'),
      E('안 깨우면 분필 반쪽 안 줘.','If you don’t wake me, you don’t get your half of the chalk.')
    ],
    mend:()=>[
      D('다 박았다. 들어가자.','That’s all of them. Let’s go in.'),
      J('아버지, 저…','Father, I…'),
      D('밥 식는다.','Your supper’s getting cold.')
    ],
    supper:()=>[D('불 끄자.','Lamp out.')]
  },
  things(ops){
    ops.put('screen','gate',bedroom.x,-1.525,{w:.08,l:2.65,look:'paper',state:'open'})
    ops.put('screenSide','gate',2.81,-.2,{w:2.38,l:.08,look:'paper',state:'open'})
  },
  cast(ops){
    const add=(name,role,x,d,yaw,props)=>ops.cast(name,role,x,d,{yaw,guided:true,watch:false,fixed:true,...props})
    add('surveyor','official',57.7,48.2,1.05)
    add('taesik','official',59.6,47.4,-1.2,{seed:121,activity:'read'})
    add('washer','woman',14.9,29.2,1.2,{seed:172})
    add('master','man',25.2,20,-right,{seed:77})
    add('pupil0','child',22.32,18.3,right,{seated:true})
    add('pupil1','child',22.32,21.7,right,{seated:true})
    add('pupil2','child',23.82,18.3,right,{seated:true})
    add('dol','child',24.6,30.4,right,{seed:12})
    add('sundeok','child',26.2,31,right,{seed:23,small:true})
    add('makdong','child',27.3,30.2,right,{seed:31,small:true})
    add('granny','woman',1.55,30.2,.8,{seed:118})
    add('oldman','man',1.4,32.3,1.9,{seed:141})
    add('minmother','woman',2.6,74.6,Math.PI,{seed:205})
    add('printer','man',-25.2,77.7,1.2,{seed:93})
    add('okbun','woman',-23.7,76.1,-.4,{seed:52,activity:'daughter'})
  },
  // A sheet round his head, or a wet one across his chest.
  steer:(ops,input)=>ops.wrapped>ops.clock?{...input,run:false,pace:.4}:input,
  // A lantern shows whoever it falls on. Everything else is a shape.
  sight:15,
  light(ops,p,a){
    if(ops.facts.hour!=='night') return 1
    return a?.lantern && distance(a,p)<7 && Math.cos(bearing(a,p)-a.yaw)>.5?1:.2
  },
  always(ops,dt){
    const {game}=ops,{washer}=game.tags
    if(game.past('fence')) gone(ops,'surveyor')
    if(!game.past('letter')){
      if(game.at('stakes')||game.at('fence')) for(const name of ['dol','sundeok','makdong']) if(near(ops,ops.who(name),16)) look(ops,name,ops.p,dt)
      if(near(ops,washer,9)) look(ops,'washer',ops.p,dt)
    }
  }
}
