import {bearing,clamp,distance,point} from './field.js'
import {bench,drawers,fencePost} from './places.js'
import {arrive,inView} from './arrivals.js'
import {bring,closest,gone,line,look,near,put,send,speaking,stand} from './scenes.js'

// The day before market day. A family is about to lose its field. Min-jae wants
// to read the declaration of independence at the market, and Jun-seo prints it
// with him that night. He hides it from everybody at home, promises his sister
// to wake her, and leaves without doing it. Nobody dies of a mistake here, but
// every mistake is somebody's. What later chapters can read in game.deeds:
//   magpies / named            the surveyor saw nothing, or Father is in his book
//   laundry / eunjiCarried     who had the handbill when they were searched
//   riceMother / riceSister / riceOwn  who had his supper
//   tucked / motherKnows       whether Min-jae's mother saw the paper in his jacket
//   cleanPrint                 no blots at the press
//   pressSeen                  the officer saw enough to put the printer's name down
//   allSheets                  no bundle was dropped on the way home
//   eunjiSheet, sheetLeft      one more was printed for Eun-ji, and left by her hand
const J=line('Jun-seo'),E=line('Eun-ji'),D=line('Dae-hyun'),S=line('Sun-hee'),K=line('Min-jae')
const T=line('Tae-sik'),O=line('Ok-bun'),P=line('Printer'),F=line('Officer'),V=line('Surveyor')
const Do=line('Dol-i'),H=line('Min-jae’s mother'),Mi=line('Shopkeeper')

// The road somebody has measured across the Hans' far field, one stake at a time.
export const stakes=[[56.5,47.6],[53.5,46.5],[50.5,45.4],[47.5,44.3],[44.5,43.2],[41.5,42.1]].map(([x,d])=>point(x,d))
export const transit=point(58.4,48.6)
// The washing hangs across the lane between two houses.
export const washing={x:16.6,d:28.1,w:3}
// Eun-ji's letters, as big as a threshing mat, on the grass behind the school.
export const letters=[{letter:'ㅁ',x:21.4,d:32.4},{letter:'ㅅ',x:25.2,d:35.2},{letter:'ㄴ',x:29,d:32.4}]
export const board=point(3.15,31.3)
export const tree=point(24.1,26)
export const pressLamp={x:-24.9,d:76.5}
export const stack=point(-25.6,75.6)
export const jar=point(-25.5,80.7)
export const toolbox=point(-4.35,17.1)
export const basin=point(3.3,2.85)
export const shoes=point(.62,2.98)
export const parcel=point(-.72,3.02)
// Her corner of the room is closed off with a sliding door at night.
export const bedroom={x:1.62,d:-1.3,bed:point(2.95,-1.55)}

// His own place at the table, across from everybody else's.
const table=point(-.9,1),place=point(.75,.72)
// The gap in the Hans' own fence, and how the stakes stand in it.
export const stakeRow=[0,1,2,3,4,5].map(i=>point(-3.3,16.3+i*.42))
const gap=point(-3.3,17.2),home=point(-1.7,16.9)
// Where Min-jae waits in front of Mi-ja's shop, and where Eun-ji asks for chalk.
const minjae=point(.1,35.9),counter=[1.25,35.7]
const minjaes=point(-22.5,46),doorstep=point(-20.1,46.4)
const right=Math.PI/2,sheets=18

function family(ops,{abed=false,indoors=false}={}){
  // A hat stays by the door.
  ops.who('father').bare=true
  if(!indoors) put(ops,'father',-2.45,.72,right,{seated:true})
  put(ops,'mother',-1.75,1.99,2.6,{seated:true})
  put(ops,'sister',-.5,-.25,.2,{seated:true})
  ops.set('screen',abed?'barred':'open')
  ops.set('screenSide',abed?'barred':'open')
  if(!abed) return
  put(ops,'father',-2.6,-1.05,-2.9,{down:1})
  put(ops,'mother',-1.5,-1.1,-2.9,{down:1})
  put(ops,'sister',bedroom.bed.x,bedroom.bed.d+.75,.05,{down:1})
}
// Beside him on the mat, close enough to whisper.
const beside=point(-.05,-.2)
const sit=ops=>{ops.seat={x:place.x,d:place.d,eye:1.05,face:table,fixed:true}}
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
        if(!i) ops.talk([E('앗! 떨어졌다!','Oh no, I dropped one!')])
      }
      // Her pupils are where they always are at this hour.
      if(sister.x<29.5) ops.once('class',[
        E('얘들아, 오늘 수업 없다!','No class today, everybody!'),
        Do('선생님! 빨래 밑으로 가요!','Teacher! Go under the washing!')
      ])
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
        }
      }
      // The surveyor is not a man who ducks.
      if(facts.sheet!=='down' && !facts.tangled && distance(surveyor,washing)<1.3){
        facts.tangled=1
        facts.sheet='down'
        surveyor.path=null
        game.emit('cloth',washing)
      }
      if(distance(surveyor,p)<1.7 && !facts.seen){
        facts.seen=1
        ops.outAt=clock
        surveyor.path=null
        game.emit('grasp',p)
        ops.talk([V('… 顔は覚えたぞ。','…I know your face now.')],true)
      }
      if(sister.x<4.4 && Math.abs(sister.d-20.8)<1 && !facts.under) facts.under=.001
      if(facts.under>0 && facts.under<1){
        facts.under=Math.min(1,facts.under+dt/.55)
        Object.assign(sister,{x:4.2-1.7*facts.under,walk:1,path:null,yaw:-right,duck:1})
        if(facts.under===1) sister.duck=0,send(ops,'sister',[[-1.5,17.8]],4.4)
      }
      const father=ops.who('father')
      if(near(ops,father,18)) look(ops,'father',p,dt)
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
        D('울타리에 섞어 세워라. 못 찾게.','Stand them in with our fence posts. He won’t find them there.')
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
          facts.hid===1?ops.offer('turn',gap,'Turn the numbers to the wall',{time:.6,reach:2.2,height:.8,hands:'fence'}):
          facts.knot<2?ops.offer('knot'+facts.knot,fencePost,facts.knot?'Round again':'Wrap the rope',{front:.2,reach:2,time:.6,hands:'fence'}):
          ops.offer('knot2',fencePost,'Pull it toward you',{front:.2,time:.45,reach:3.4,pull:true,hands:'fence'})
        ops.aim(facts.hid<2?gap:fencePost,facts.hid<2?'Gap in the fence':'Rope',undefined,facts.knot===2?'Hold E and step back with S   ·   '+ops.hint:ops.hint)
        if(done){
          game.emit('wood',fencePost)
          if(facts.hid<2){
            facts.hid++
            game.held=ops.who('sister').holding=null
            if(facts.hid===2) ops.talk([D('두 번 감고, 한 번은 네 쪽으로.','Twice around, then once toward you.')],true)
          }else{
            facts.knot++
            if(facts.knot===2) ops.talk([
              J('왜 꼭 제 쪽이에요?','Why toward me?'),
              D('그래야 푸는 것도 네 손이지.','So that you’re the one who can undo it.')
            ],true)
          }
        }
      }else if(!here){
        ops.aim(null,'','Keep a straight face',facts.coming?'Here he comes':'')
      }
      if(!here) return false
      for(const name of ['surveyor','taesik']) if(!facts.kick) look(ops,name,father,dt)
      for(const name of ['father','sister']) look(ops,name,surveyor,dt)
      if(ops.once('birds')) ops.talk([
        J('태식이네. 저쪽 통역한다더니.','That’s Tae-sik with him. So he does interpret for them now.'),
        V('杭はどこだ。昨日、六本打った。','Where are my stakes? I put in six yesterday.'),
        T('말뚝 여섯 개가 어디 갔냐고 하십니다.','He wants to know where his six stakes went.'),
        D('글쎄다. 까치가 집 지을 때라.','Hard to say. Magpies, maybe. They’re building nests.'),
        T('… カササギだそうです。','…Magpies, he says.')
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
      if(facts.kick>1) return !speaking(ops,'Surveyor','Tae-sik','Dae-hyun')
      if(surveyor.path?.length) return false
      look(ops,'surveyor',gap,dt)
      if(ops.elapsed('boot',dt)<.55) return false
      game.emit('impact-wood',gap)
      if(busy) facts.fell=1
      const named=busy || facts.seen || facts.told
      game.deeds.add(named?'named':'magpies')
      ops.talk([
        ...named?[
          busy || facts.told?V('これは何だ。','And what is this?'):V('この子だ。','It was this one.'),
          T('… 이름을 적으랍니다.','…He says to write down your name.'),
          D('네가 내 이름을 몰라 묻냐.','You know my name, Tae-sik.')
        ]:[V('… 明日、また打つ。','…I’ll put them in again tomorrow.')],
        T('아저씨. 이 밭은 벌써 길로 정해졌어요.','It’s already decided, sir. This field will be a road.'),
        D('… 너희 밭처럼 말이냐.','…Like your family’s field.')
      ],true)
      facts.kick=2
      ops.aim(taesik,'Tae-sik','Hear what they want','')
      return false
    },
    leave(ops){
      Object.assign(ops.facts,{knot:3,hid:2,coming:0})
      ops.watched=null
      ops.game.held=ops.who('sister').holding=null
      send(ops,'surveyor',[[1.3,28],[1.2,64],[2,97],[17,98]],2.1)
      send(ops,'taesik',[[.5,27],[.45,58.2]],2)
      send(ops,'friend',[[-1.1,40.2],[minjae.x,minjae.d]],2.2)
    },
    skip(ops){Object.assign(ops.facts,{knot:3,hid:2})}
  },
  // Father has no answer. Min-jae has a sheet of paper, and there is a
  // policeman coming down the road.
  letter:{
    enter(ops){ops.facts.letter=0},
    resume(ops){
      const {facts}=ops
      if(!ops.who('sister').path?.length) bring(ops,'sister',1.3)
      if(!ops.who('friend').path?.length) stand(ops,'friend',minjae.x,minjae.d,Math.PI)
      ops.game.held=facts.letter===1?{kind:'handbill',seed:3}:null
      facts.eyes=0
      if(facts.letter>0) put(ops,'sister',...counter,-2.4)
      if(facts.letter===2||facts.letter===3){
        facts.letter=1
        facts.time.pat=0
        facts.given=0
        put(ops,'post',1,53,Math.PI)
        put(ops,'taesik',.1,54,Math.PI)
        for(const id of ['patrol','shh','search']) delete facts.said[id]
      }
    },
    update(ops,dt){
      const {facts,game,p}=ops,{shop,sister,friend,post,taesik}=game.tags
      look(ops,'shop',facts.letter===3?post:p,dt)
      look(ops,'sister',facts.letter===2||facts.letter===3?post:p,dt)
      if(!facts.letter){
        if(!game.queue.length && ops.elapsed('pause',dt)>3) ops.once('call',[K('준서야! 이리 와 봐! 빨리!','Jun-seo! Come here! Quick!')])
        look(ops,'friend',p,dt)
        const counted=ops.said('chalk')
        if(!counted && game.company.grip?.person!==sister) ops.beside('sister',1.3,1.5)
        ops.aim(friend,'Min-jae',undefined,'')
        if(near(ops,shop,5) && ops.once('chalk',[
          E('저 분필 주세요! 학생이 셋이에요!','Some chalk, please! I’ve got three pupils!'),
          Mi('돈은 됐다. 내 이름 쓰는 거나 또 봐 줘.','Keep your money. Just help me with writing my name again.')
        ])){
          game.company.release()
          send(ops,'sister',[counter],3)
        }
        if(!near(ops,friend,2.6) || speaking(ops,'Eun-ji','Shopkeeper')) return false
        facts.letter=1
        game.held={kind:'handbill',seed:3}
        game.emit('paper',friend)
        ops.talk([
          K('준서야. 이거 봐.','Jun-seo. Look at this.'),
          K('서울에선 벌써 읽었대. 독립 선언서. 몇천 명이 모여서.','In Seoul, thousands came to hear it. The declaration of independence.'),
          K('내일이 장날이잖아. 여기서도 읽자.','Tomorrow’s market day. Let’s read it here.'),
          J('그러다 잡혀가.','They’d arrest us.'),
          K('나 어젯밤에 세 번 토했어. 그래도 갈 거야.','I threw up three times last night. I’m still going.'),
          K('가만있어도 밭은 뺏기잖아. 그럼 소리라도 질러야지.','They’ll take your field even if we keep quiet. We may as well shout.')
        ],true)
        ops.save()
      }
      // Whoever is still reading when they get here is reading it to them.
      if(facts.letter===1){
        look(ops,'friend',p,dt)
        ops.aim(friend,'Min-jae','Hear what Min-jae wants to do','')
        if(game.queue.length<3 && ops.once('patrol')){
          send(ops,'post',[[.95,44],[.1,37.7]],1.75)
          send(ops,'taesik',[[.1,45],[-.9,38.3]],1.75)
        }
        if(!ops.said('patrol') || distance(post,p)>8.5) return false
        facts.letter=2
        facts.time.pat=0
        ops.once('shh',[Mi('쉿, 순사다.','Shh! A policeman.')])
      }
      if(facts.letter===2){
        const time=ops.elapsed('pat',dt),there=!post.path?.length
        // Min-jae is searched first. The guard looks up every few seconds.
        if(there && ops.once('search')){
          facts.time.pat=0
          ops.talk([F('止まれ。上着を開けろ。','Stop there. Open your jackets.')],true)
        }
        facts.eyes=there?Number(time%3.5>2.3):Number(distance(post,p)<4.5)
        if(there) look(ops,'post',facts.eyes?p:friend,dt)
        look(ops,'taesik',there?friend:p,dt)
        look(ops,'friend',post,dt)
        ops.aim(facts.given?null:sister,facts.given?'':'Eun-ji',facts.given?'Keep still':'Hide the handbill before he searches you',
          facts.given?'':facts.eyes?'He’s looking':'In Eun-ji’s chalk pouch   ·   Or keep it in your jacket')
        const looking=facts.eyes && game.helpTime>.15 && !facts.given
        if(!facts.given && !looking && ops.offer('pouch',sister,'Slip it into Eun-ji’s pouch',{time:.8,reach:2.1,height:.8,front:.3,hands:'papers'})){
          facts.given=1
          game.held=null
          game.emit('paper',sister)
          ops.talk([J('아무 말도 하지 마.','Don’t say a word.')],true)
        }
        if(!there || !(looking || time>10.5 || facts.given && !game.queue.length && time>4)) return false
        facts.letter=3
        game.held=null
        send(ops,'post',[[clamp(p.x-1.1,-1,1.2),clamp(p.d+.9,33,39)]],1.6)
        game.deeds.add(facts.given?'eunjiCarried':'laundry')
        ops.talk([
          ...facts.given?[
            F('この子の袋は。','What’s in the girl’s pouch?'),
            T('… チョークです。先生ごっこを。','…Chalk, sir. She plays teacher.')
          ]:[
            F('その膨らみは何だ。','What’s that bulge?'),
            T('… 洗濯物です。','…Laundry, sir.')
          ],
          T('나 다 봤어, 준서야.','I saw it, Jun-seo.'),
          T('내일은 장에 나오지 마. 둘 다.','Stay away from the market tomorrow. Both of you.')
        ],true)
      }
      if(facts.letter===3){
        ops.aim(null,'','Keep still','')
        look(ops,'post',facts.given?sister:p,dt)
        for(const name of ['taesik','friend']) look(ops,name,name==='friend'?post:p,dt)
        if(speaking(ops,'Officer','Tae-sik')) return false
        facts.letter=4
        send(ops,'post',[[.6,31],[1,8],[.9,-20]],1.7)
        send(ops,'taesik',[[-.5,30],[0,8],[0,-21]],1.7)
        ops.save()
      }
      // She has read every word of it, and now she wants to go.
      ops.aim(friend,'Min-jae','Hear what Min-jae wants to do','')
      look(ops,'friend',p,dt)
      if(distance(post,p)<5 && ops.elapsed('gone',dt)<4) return false
      ops.once('asked',[
        E('오빠, 나 그거 다 읽었어. 나도 장에 갈래.','I read the whole thing, Jun-seo. I want to come, too.'),
        J('안 돼. 넌 집에 있어.','No. You’re staying home.'),
        K('오늘 밤에 찍을 거야. 인쇄소로 와. 집에는 말하지 말고.','We’re printing it tonight. Come to the print shop, and don’t tell your family.'),
        J('… 갈게.','…I’ll be there.')
      ])
      return !game.queue.length
    },
    skip(ops){ops.facts.letter=4}
  },
  // One letter is missing, and then there are fourteen sheets to pull.
  press:{
    place:'The print shop, that night',
    from:[-20.4,77.7,-right,-.05],hour:'night',
    enter(ops){Object.assign(ops.facts,{print:0,run:0,blots:0,sheets:0,lamp:1,hid:[]})},
    resume(ops){
      const {facts}=ops
      put(ops,'friend',...facts.print?[-23.1,80.1,2.6]:[-20.9,79,-right])
      put(ops,'printer',-25.2,77.7,1.2)
      put(ops,'okbun',-23.7,76.1,1.3)
      for(const name of ['post','guard','taesik','shop']) ops.who(name).hidden=true
      put(ops,'minmother',doorstep.x,doorstep.d,-right,{lantern:true})
      family(ops,{indoors:true})
      ops.beat0=null
    },
    update(ops,dt){
      const {facts,game,p,clock}=ops,n=facts.print
      for(const name of ['okbun','printer']) look(ops,name,n?bench:p,dt)
      if(ops.once('welcome')){
        ops.talk([
          K('준서야, 여긴 임 씨 아저씨. 이쪽은 딸 옥분이.','Jun-seo, this is Mr Im, the printer. And Ok-bun, his daughter.'),
          P('선언서에 ‘선’ 자가 하나 모자라네. 저 서랍에서 찾아 주게.','The declaration is one letter short. Find me a “seon” in those drawers.'),
          J('은지가 그랬지. 선 사람 위에, 앉은 사람 밑에.','Eun-ji taught me that one. A man standing, over a man sitting down.')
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
          if(letter==='선') next()
          else ops.talk([P('그건 ‘'+letter+'’일세.','That’s a “'+sound+'.”')],true)
        }
        return false
      }
      if(n<3){
        ops.aim(bench,'Press','Print the declaration',n>1?'Hold E and step back with S':'')
        if(n===1 && work('paper','Lay the paper',.6,{hands:'papers'})){
          game.emit('paper',bench)
          next()
        }
        if(n===2 && work('pull','Pull it toward you',.45,{pull:true,reach:3.3})){
          game.emit('wood',bench)
          game.emit('paper',bench)
          facts.sheets=1
          ops.talk([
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
          if(facts.run===3) ops.talk([K('조선의 독립국임과, 조선인의 자주민임을 선언하노라.','We declare Korea independent, and her people free.'),O('소리 내지 마. 벽 얇아.','Not out loud. The walls are thin.')])
          if(facts.run===10) ops.talk([
            O('너는 왜 해, 이거?','So why are you doing this?'),
            J('우리 밭에 길을 낸대. 가만있기 싫어서.','They’re putting a road through our field. I’m done keeping quiet.')
          ])
        }else if(age>=window){
          facts.blots++
          game.emit('paper',bench)
          ops.beat0=clock+.7
          if(facts.blots===1) ops.talk([P('번졌네. 닦고 다시.','It’s blotted. Wipe it and start again.')],true)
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
          J('내 동생. 내일은 못 데려가니까.','My sister. I can’t take her with me tomorrow.')
        ],true)
      }
      if(!ops.offer('hang',stack,'Hang them up',{time:.7,reach:2,height:.8,hands:'papers'})) return false
      game.emit('paper',stack)
      return true
    },
    leave(ops){ops.beat0=null},
    skip(ops){Object.assign(ops.facts,{print:4,hour:'night'})}
  },
  // Nobody has knocked yet. There is a lantern on the road.
  hush:{
    hour:'night',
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
        if(walking && !ops.said('door')) for(const [id,at,label,how,sound] of things) if(ops.offer('hide'+id,at,label,how)){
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
          // He holds his lantern up and looks before he asks.
          if(ops.elapsed('peer',dt)<3.5) return false
          if(ops.once('door')){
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
              T('… 誰もいません。','…Nobody, sir.')
            ],true)
          }
          if(!speaking(ops,'Officer','Tae-sik')){
            facts.gone=1
            send(ops,'guard',[[-17,84],[-6,84.4],[0,97]],1.9)
            send(ops,'taesik',[[-16,83],[-7,83.4],[1,96]],1.9)
            ops.talk(things.length?[
              O('… 이름을 적었어. 아버지 이름을.','…He wrote it down. Your name.'),
              P('내일까지는 안 오겠지. 자네들은 어서 가게.','They won’t come before tomorrow. Go home, you two.')
            ]:[
              O('… 방금 통역하던 놈, 우리 봤어.','…The one who was interpreting. He saw us.'),
              J('태식이야. 오늘만 두 번 봐줬어.','That was Tae-sik. That’s twice today he’s let us go.')
            ])
          }
        }
        return false
      }
      for(const name of ['printer','okbun','friend']) ops.who(name).seated=distant<9
      if(distant<9 || game.queue.length) return false
      ops.once('share',[O('이거 가져가. 내일 장에서 나눠 줄 거야.','Take these home. We’ll hand them out at the market tomorrow.')])
      const hidden=facts.hid.includes('paper'),at=hidden?jar:stack
      ops.aim(at,hidden?'Jar':'Dry sheets','Take the sheets home to fold','')
      if(!ops.offer('sheets',at,'Take the sheets',{reach:2,height:.6})) return false
      facts.sheets=20
      game.emit('paper',at)
      ops.talk([
        K('해 뜨기 전에. 장터 입구에서.','Before sunrise. Where the market starts.')
      ],true)
      return true
    }
  },
  // Round the back of the village with twenty sheets each, where nobody has a
  // lantern who isn't looking for somebody.
  home:{
    hour:'night',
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
        J('등불만 피하면 돼. 따라와.','Just stay out of their lanterns. Follow me.')
      ])
    },
    resume(ops){
      const {facts}=ops
      facts.alarm=0
      put(ops,'father',-2.62,16,-right)
      family(ops,{indoors:true})
      for(const name of ['taesik','guard']) if(!inView(ops.game,ops.who(name))) ops.who(name).hidden=true
      if(facts.minjaeHome<2){
        facts.minjaeHome=0
        put(ops,'minmother',doorstep.x,doorstep.d,-right,{lantern:true})
        ops.who('friend').seated=false
        bring(ops,'friend')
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
      gone(ops,'taesik','guard')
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
            ...tuck?[]:
              [H('옷이 이게 뭐니. 다 나왔네.','Look at the state of you. It’s all hanging out.'),K('… 고마워요.','…Thanks.')],
            H('내일 장에 가면 소금 한 되만 사 와.','If you go to market tomorrow, bring me back a measure of salt.'),
            K('… 네. 장에 갈게요.','…Yes. I’ll go to market.')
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
  // Father has driven the stakes in by himself. He asks one question, and it
  // isn't about the paper.
  mend:{
    hour:'night',
    enter(ops){ops.facts.mend=0},
    resume(ops){
      put(ops,'father',-2.62,16,-right)
      family(ops,{indoors:true})
    },
    update(ops,dt){
      const {facts,game,p}=ops,{father}=game.tags
      look(ops,'father',p,dt)
      const told=ops.said('late') && !facts.mend
      ops.aim(told?toolbox:father,told?'Toolbox':'Father',told?'Put the handbills in the toolbox':undefined,'')
      if(!facts.mend){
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
        ops.talk([
          D('뭔지는 안 묻겠다.','I won’t ask what it is.'),
          D('은지는 끌어들이지 마라.','Just keep Eun-ji out of it.'),
          J('… 네, 아버지.','…Yes, Father.'),
          D('들어가자. 밥 식는다.','Come inside. Your supper’s getting cold.')
        ],true)
        ops.save()
      }
      return !speaking(ops,'Jun-seo')
    }
  },
  // Four people, three bowls, and nobody says so. His own is the only one he
  // can do anything about. Then he promises something.
  supper:{
    hour:'night',
    enter(ops){
      Object.assign(ops.facts,{ate:0,tally:0,vow:0})
      send(ops,'father',[[-1.9,11],[-.5,5],[-.1,2.5],[-2.5,2.1],[-2.45,.72]],2.1)
    },
    resume(ops){
      const {facts,game}=ops
      ops.counted=false
      for(const a of ops.every('curfew')) Object.assign(a,{hidden:true,hp:0,down:1,calm:false})
      if(ops.who('father').path?.length) return
      family(ops)
      if(facts.sat) sit(ops)
      game.held=facts.sat && !facts.ate?'rice':null
    },
    update(ops,dt){
      const {facts,game,p}=ops,{father,mother,sister}=game.tags
      if(!father.path?.length && distance(father,point(-2.45,.72))<.8 && !father.seated) Object.assign(father,{seated:true,yaw:right})
      if(!facts.sat){
        ops.aim(place,'Your place','Eat supper with your family','')
        if(!near(ops,place,2.4) || !father.seated || !ops.offer('sit',place,'Sit down',{reach:2.4,height:.3,front:-.4})) return false
        facts.sat=1
        sit(ops)
        game.held='rice'
        ops.talk([
          S('웬 먹이야? 손에.','Where’s that ink from? On your hands.'),
          J('은지 글씨 봐 주다가요.','I was helping Eun-ji with her letters.'),
          E('나 먹 안 쓰는데. 분필 쓰는데.','I don’t use ink. I use chalk.'),
          J('… 어머니는 안 드세요?','…Aren’t you eating, Mother?'),
          S('난 벌써 먹었지.','I’ve already eaten.')
        ],true)
        ops.save()
      }
      if(!facts.ate){
        ops.aim(null,'','Give your rice away, or eat it','Three bowls for four people')
        if(game.queue.length>1) return false
        const own={hp:1,...point(p.x+.7*Math.sin(p.yaw),p.d+.7*Math.cos(p.yaw))}
        const who=ops.offer('riceMother',mother,'Give it to Mother',{reach:3.4,height:.6,front:.955})?'mother':
          ops.offer('riceSister',sister,'Give it to Eun-ji',{reach:3.4,height:.6,front:.955})?'sister':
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
              J('선생님 먼저.','Teachers first.')
            ],
            own:[S('그래, 많이 먹어라.','That’s right. Eat up.')]
          }[who]
        ],true)
        ops.save()
      }
      // For a moment there are only spoons.
      if(!ops.said('dishes')){
        ops.aim(null,'',' ','')
        if(game.queue.length || ops.elapsed('spoons',dt)<5) return false
        ops.once('dishes',[
          E('설거지는 오빠.','Jun-seo’s doing the dishes.'),
          J('나라 찾으면 한댔지.','I said when we get the country back.'),
          E('그럼 적어 놔야지. 하나!','Then I’m writing it down. That’s one!')
        ])
      }
      // One chalk mark under the window for every wash he owes. The wall
      // holds thirty-one of them when he comes back to it.
      if(!facts.tally){
        ops.aim(null,'',' ','')
        if(!ops.counted && game.queue.length<2){
          ops.counted=true
          send(ops,'sister',[[1.2,-.35],[1.75,2.3],[2.2,2.8]],2.3)
        }
        if(distance(sister,point(2.2,2.8))<.5){
          sister.duckUntil=game.clock+1.2
          facts.tally=1
          game.emit('chalk',sister)
        }
        return false
      }
      // Back beside him, where the others can't hear.
      if(!facts.vow){
        if(sister.duckUntil>game.clock) return look(ops,'sister',point(2.31,3.4),dt),false
        facts.vow=1
        send(ops,'sister',[[1.75,2.3],[1.25,-.35],[beside.x,beside.d]],2.3)
      }
      if(facts.vow===1){
        if(sister.path?.length || game.queue.length) return false
        facts.vow=2
        sister.seated=true
        ops.talk([
          E('내일 나도 갈 거야. 해 뜨기 전에 깨워.','I’m coming tomorrow. Wake me before the sun’s up.'), // voice: whisper
          E('분필 반은 오빠 거야. 안 깨우면 안 줘. 약속해.','Half of my chalk is yours. But only if you wake me. Promise.') // voice: whisper
        ])
      }
      if(!sister.path?.length) look(ops,'sister',p,dt)
      if(facts.vow===2){
        ops.aim(sister,'Eun-ji','Promise to wake Eun-ji','')
        if(game.queue.length || !ops.offer('vow',sister,'Promise her',{time:.8,reach:2.4,height:.7,front:.3,hands:'assist'})) return false
        facts.vow=3
        ops.talk([J('… 약속할게.','…I promise.')],true) // voice: whisper
        ops.save()
      }
      return !game.queue.length && ops.elapsed('promised',dt)>2.4
    },
    leave(ops){ops.game.held=null},
    skip(ops){ops.facts.tally=1}
  },
  // He promised. The player has to be the one who doesn't knock.
  threshold:{
    place:'Before sunrise',
    from:[-1.4,.1,1.9,-.1],hour:'dawn',solemn:true,
    enter(ops){Object.assign(ops.facts,{door:0,tally:1})},
    resume(ops){family(ops,{abed:true})},
    update(ops,dt){
      const {facts,game}=ops
      const door=point(bedroom.x,bedroom.d)
      if(facts.door===0){
        ops.aim(door,'Eun-ji’s door','Wake Eun-ji','')
        // His hand goes up. Nothing knocks.
        if(!facts.raised && ops.offer('knock',door,'Knock',{time:1.9,reach:1.7,height:1.3,hands:'answer'})){
          facts.raised=1
          game.emit('breath')
        }
        if(!facts.raised || ops.elapsed('raised',dt)<2.2) return false
        facts.door=1
        ops.talk([J('… 미안해, 은지야. 오늘은 너무 위험해.','…I’m sorry, Eun-ji. It’s too dangerous today.')]) // voice: whisper
        ops.save()
        return false
      }
      if(game.deeds.has('eunjiSheet') && !game.deeds.has('sheetLeft') &&
        ops.offer('leave',door,'Leave her the page',{time:.8,reach:1.5,height:.4,hands:'papers'})){
        game.deeds.add('sheetLeft')
        game.emit('paper',door)
        ops.save()
      }
      if(facts.door===1){
        ops.aim(shoes,'Shoes','Leave without her','')
        if(!ops.offer('shoes',shoes,'Put on your shoes',{height:.3,reach:1.8})) return false
        facts.door=2
        game.emit('chalk')
        ops.talk([J('… 깨워 주면 준다더니.','…You said I’d only get my half if I woke you.')])
        ops.save()
      }
      if(facts.door===2){
        ops.aim(parcel,'Rice balls','Leave without her','')
        if(!ops.offer('parcel',parcel,'Take the rice balls',{height:.3,reach:1.8})) return false
        facts.door=3
        game.emit('paper',parcel)
        ops.talk([S('… 해 지기 전에 와.','…Be home before dark.')])
        ops.save()
      }
      // Everybody in that house has known since supper. Father has tied the
      // handbills up for him.
      ops.aim(toolbox,'Toolbox','Fetch the handbills','')
      if(facts.door===3){
        if(!ops.offer('bundles',toolbox,'Take the handbills',{time:.8,height:.4,reach:2,hands:'papers'})) return false
        facts.door=4
        game.emit('paper',toolbox)
        ops.talk([J('… 아버지가 묶어 놓으셨네.','…Father has tied them up for me.')]) // voice: quiet
      }
      return !game.queue.length
    }
  }
}

export const village={
  version:3,beats,
  // Where somebody stands who comes back from an older save.
  poses:{stakes:[39.75,41.4,1.2,-.24],fence:[-1.5,19.6,-2.5,-.1],letter:[-.6,21,0,-.04],hush:[-22.8,77.6,-right,-.1],
    home:[-21.6,73.4,Math.PI,-.04],mend:[-5.6,21,2.4,-.1],supper:[0,6,Math.PI,-.1]},
  voices:{
    'Dol-i':'dol','Sun-deok':'sundeok','Mak-dong':'makdong',
    Surveyor:'surveyor','Tae-sik':'taesik',
    'Min-jae’s mother':'minmother',Printer:'printer','Ok-bun':'okbun',
    Officer:ops=>ops.who(ops.game.past('letter')?'guard':'post')
  },
  lines:{
    fence:()=>[E('밭이 없어지면 우린 뭐 먹고 살아요?','What will we live on if they take the field?')],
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
