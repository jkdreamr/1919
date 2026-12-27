import {bearing,distance,point} from './field.js'
import {press} from './places.js'
import {arrive} from './arrivals.js'
import {clearStreet,cower,flee} from './flight.js'
import {cart,flagTable,listed,streets} from './marketStreets.js'
import {between,bring,closest,gone,line,look,near,put,sees,send,speaking,stand} from './scenes.js'

// Market day. Everybody has come and nobody is buying anything. The player is
// a civilian from the first minute to the last: he hands out paper, reads,
// walks, pulls people out of the road and holds on to somebody's sleeve.
// What later chapters can read in game.deeds:
//   warned / listed     the people Tae-sik wrote down were sent home, or were taken
//   inkSpilled          his page was ruined, and he was hit for it
//   scarf               Min-jae's mother saw him before the march
//   kidsHome            the children took both rice balls and went home
//   readWell            the declaration was read without the voice breaking
//   (and flagRight, elderCame, shopSpared, pinnedOut, washersSafe, fatherKnot from marketStreets.js)
//   frontCleared        everybody in the first row went home before the third warning
//   grannySafe          Grandmother was walked out of the road
//   typeSaved           Ok-bun got away with her father's type
//   ledgerBurned        nobody will read who took the handbills
//   okbun               the player held on to the officer while she ran
const J=line('Jun-seo'),K=line('Min-jae'),O=line('Ok-bun'),T=line('Tae-sik')
const M=line('Schoolmaster'),G=line('Grandmother'),H=line('Min-jae’s mother'),Mi=line('Shopkeeper')
const Ma=line('Mak-dong'),C=line('Crowd'),F=line('Officer'),W=line('Old man')
const right=Math.PI/2

// Whoever pretends to be shopping between the gate and the well.
const buyers=[
  {id:'granny',role:'woman',x:-2.9,d:-20.4,yaw:1.2,seed:118,say:()=>[
    G('셋만 모여도 잡아간다며?','They say if even three people gather, they get arrested.'),
    G('그럼 모여야겠네.','Then we’d better gather.')
  ]},
  {id:'potter',role:'man',x:3.3,d:-18.2,yaw:-1.7,seed:88,say:()=>[
    line('Potter')('얼마야?','How much?'),
    J('그냥 드리는 거예요.','It’s free.')
  ]},
  {id:'weaver',role:'woman',x:2.3,d:-13.4,yaw:-2,seed:64,say:()=>[line('Weaver')('바구니 밑에. 빨리.','Under the basket. Quick.')]},
  {id:'shop',role:'woman',x:-2.5,d:-12.2,yaw:1.4,seed:191,say:()=>[
    Mi('여기 내 글자 있다. 이거. 자.','Here’s a letter out of my name. This one. “Ja.”')
  ]},
  {id:'oldman',role:'man',x:1.9,d:-7.4,yaw:-1.4,seed:141,say:()=>[
    W('눈이 어두워. 이따 큰 소리로 읽어라.','My eyes are gone. Read it out loud, later.'),
    J('제가 안 읽어요. 서 선생님이 읽으세요.','I’m not the one reading. Mr Seo is.')
  ]},
  {id:'student',role:'man',x:-2.4,d:-5.6,yaw:1.9,seed:33,say:({game})=>[game.deeds.has('cleanPrint')?
    line('Student')('글자가 하나도 안 뭉개졌네.','Not one smudged letter.'):
    line('Student')('여기 번져서 안 보여.','It’s smudged here. I can’t read it.')]},
  {id:'cloth',seller:true,x:2.8,d:-10.3,yaw:-1.8,say:()=>[
    line('Cloth seller')('난 글 몰라. 뭐라고 써 있어?','I can’t read. What does it say?'),
    J('우물가로 오세요. 읽어 드릴 거예요.','Come to the well. We’ll read it to you.')
  ]},
  {id:'rice',seller:true,x:-2.7,d:-16.2,yaw:1.5,say:()=>[
    line('Rice seller')('이거 갖고 있다 걸리면 어떻게 돼?','What happens if they catch me with this?'),
    J('… 모르겠어요.','…I don’t know.')
  ]}
]
// His walk down the stalls and back. He looks where he is going.
const rounds=[[.9,-8.4],[-1,-9.6],[-1.1,-17.4],[1,-19.2],[1.1,-12]]
const hide=point(2.7,-3.6)
const table=point(3.5,3.3)
const pulpit=point(0,6.4)
export const phrases=[
  ['오등은 이에 아 조선의 독립국임과 조선인의 자주민임을 선언하노라.','We hereby declare that Korea is an independent state and that Koreans are a free people.'],
  ['차로써 세계만방에 고하여, 인류평등의 대의를 극명하며,','We tell it to all the nations of the world, to make plain that all people are equal,'],
  ['차로써 자손만대에 고하여, 민족자존의 정권을 영유케 하노라.','and we tell it to our children’s children, so that they will always have the right to govern themselves.'],
  ['일체의 행동은 가장 질서를 존중하라.','Let everything we do be done in good order.']
]
// Four side streets. Each line that carries brings one of them out.
const lanes=[8,17,26,34.5]
const laneOf=a=>a.march.d<14.4?0:a.march.d<20?1:a.march.d<26.5?2:3
const court=point(-8.4,52.6)
const shop=point(press.x+1.6,press.d)
export const typeCase=point(-25.4,78.4)
export const ledger=point(-25.4,75.7)
const lookout=point(-18.9,74.4)
// In the first row, an arm's length from the bayonets.
const front=[
  {id:'elder',x:-1.7,d:36.2,yaw:0,label:'Take the flag from him',
    why:W('내가 빠지면 깃발은 누가 들어.','If I go, who holds the flag?'),
    go:[J('제가 들게요.','I will.')]},
  {id:'reader',x:1.1,d:36.8,yaw:0,label:'Give him your handbill',
    why:line('Student')('도망치라고요?','You want me to run away?'),
    go:[J('본 걸 적어 둘 사람이 있어야지.','Somebody has to write down what happens here.'),line('Student')('… 다 적을게요.','…I’ll write all of it.')]},
  {id:'young',x:1.9,d:34.6,yaw:0,label:'Tie the baby on tight',time:1.1,hands:'fence',sound:'grasp',
    why:line('Young mother')('띠가 풀려서 못 뛰어. 애 떨어진다.','The sash has come loose. If I run like this, I’ll drop him.'),
    go:[J('두 번 감고, 한 번은 네 쪽으로… 아니, 이쪽으로.','Twice around, then once toward you… no, toward me.')]},
  {id:'boy',x:-.4,d:38,yaw:0,label:'Take the stone out of his hand',sound:'soil',
    why:line('Boy')('던질 거예요. 말리지 마요.','I’m going to throw it. Don’t stop me.'),
    go:[J('질서를 존중하라. 방금 내가 읽었잖아.','“In order and in peace.” I just read it.')]}
]

const shutterVoice={x:5.6,d:20.6,hp:1,role:'woman',seed:3}
// He comes up beside him when he has something to say.
const along=(ops,side,back)=>ops.beside('friend',side,speaking(ops,'Min-jae')?1.7:back)
const buyer=(ops,id)=>buyers.find(b=>b.id===id && ops.who(id))

// A stall and a cart stand in front of the last lane on the right.
const blocked=(side,lane)=>side>0 && lane===3?2:lane
// The marchers wait in the side streets until somebody reads.
function waitInLanes(ops,woken=0){
  const {crowd}=ops.game,count=[0,0,0,0]
  for(const a of crowd){
    const lane=laneOf(a),side=Math.sign(a.march.x),n=count[lane]++
    a.march.north??=a.march.yaw
    if(lane<woken){
      a.away=false
      if(a.path) Object.assign(a,{x:a.march.x,d:a.march.d,path:null})
      continue
    }
    if(a.away) continue
    const spot=ops.field.nearest(side*(6.3+1.05*Math.floor(n/2)+(blocked(side,lane)<lane?3.6:0)),lanes[blocked(side,lane)]+(n%2?.55:-.45))
    Object.assign(a,spot,{away:true,path:null,wave:0,yaw:-side*right,watch:false})
  }
}
function comeOut(ops,lane){
  for(const [i,a] of ops.game.crowd.entries()) if(a.away && laneOf(a)===lane){
    const side=Math.sign(a.march.x)
    ops.send(a,[[side*(3.5+.3*(i%3)),lanes[blocked(side,lane)]+.5*(i%2)],[a.march.x,a.march.d]],2+.5*(i%4)/3)
    a.called=true
  }
}
function gather(ops){
  const {game}=ops,reading=game.step.event==='read' || game.step.event==='notebook'
  for(const a of game.crowd){
    if(a.called && !a.path?.length) a.called=a.away=false,Object.assign(a.march,{toX:a.x,toD:a.d,next:ops.clock+1})
    a.march.yaw=reading && !a.away?bearing(a,pulpit)*.96:a.march.north??a.march.yaw
  }
}

const beats={...streets,
  flag:{...streets.flag,resume(ops){
    waitInLanes(ops)
    streets.flag.resume(ops)
  }},
  // Paper changes hands the way it does in a crowd: without anybody stopping.
  market:{
    enter(ops){
      const {game}=ops
      Object.assign(ops.facts,{given:[],written:[],home:[],turn:0})
      ops.talk([
        O('이거 나눠 줘요. 우물가로 오라고 하고요.','Hand these out. Tell everybody to come to the well.'),
        O('서지 말고 지나가면서 줘요. 태식이가 멈춘 사람 이름을 적어요.','Don’t stop. Tae-sik writes down the name of anybody who does.')
      ])
    },
    resume(ops){
      const {facts}=ops
      waitInLanes(ops)
      bring(ops,'friend')
      stand(ops,'daughter',1.7,-22.2,-2.6)
      ops.game.held='handbill'
    },
    update(ops,dt){
      const {facts,game,p}=ops,{friend,taesik}=game.tags
      const all=buyers.filter(b=>ops.who(b.id)),left=all.filter(b=>!facts.given.includes(b.id))
      const enough=Math.min(6,all.length)
      if(p.d>-20.5) along(ops,-1.2,-1.3)
      else look(ops,'friend',p,dt)
      if(!taesik.path?.length && ops.elapsed('round',dt)>1.6){
        facts.time.round=0
        facts.turn=(facts.turn+1)%rounds.length
        send(ops,'taesik',[rounds[facts.turn]],1.25)
      }
      const next=closest(ops,left.map(b=>ops.who(b.id)))
      ops.aim(facts.given.length<enough?next:point(0,-3),facts.given.length<enough?'Handbill':'Market street','Hand out the declaration',
        facts.given.length+' of '+all.length+(sees(ops,taesik,p,15)?'   ·   Tae-sik is looking this way':'   ·   Keep walking as you pass them'))
      for(const b of left){
        const a=ops.who(b.id)
        if(!ops.offer('hand'+b.id,a,'Pass a handbill',{reach:2,front:-.1,height:1.1})) continue
        facts.given.push(b.id)
        if(b.seller) game.invited.add(b.id)
        game.emit('paper',a)
        // A hand that brushes past is nothing. Two people standing are a meeting.
        const caught=sees(ops,taesik,p,p.speed>1.6?4.2:15)
        ops.talk(b.say(ops),true)
        if(caught){
          facts.written.push(b.id)
          taesik.path=null
          taesik.gaze=a
          ops.notice('Tae-sik wrote something down')
          if(facts.written.length<2) ops.talk([K('태식이가 봤어. 멈추지 말랬잖아.','Tae-sik saw. She told you not to stop.')])
        }
        ops.save()
      }
      return facts.given.length>=enough && p.d>-9 || p.d>-2.4 && facts.given.length>2
    },
    leave(ops){
      send(ops,'daughter',[[-.8,-14],[-1,-3],[1.4,8],[2,34],[2.02,38]],2.6)
    },
    skip(ops){Object.assign(ops.facts,{given:[],written:[],home:[],turn:0})}
  },
  // She only came to see whether he had taken his scarf.
  mother:{
    enter(ops){
      const {facts}=ops
      Object.assign(facts,{seen:0,mother:0})
      ops.talk([K('어머니다. 소금 사러 간다고만 했는데. 나 없다고 해!','It’s my mother! I only told her I was buying salt. Say I’m not here!')],true)
    },
    resume(ops){
      const {facts}=ops
      stand(ops,'taesik',2.6,1.4,.4)
      if(facts.mother) return
      const [from]=arrive(ops.game,[point(-17.5,-4.4)],{min:15})
      put(ops,'minmother',from.x,from.d,right,{hidden:false})
      send(ops,'friend',[[hide.x,hide.d]],3.6)
      send(ops,'minmother',[[-9,-4.6],[-3.4,-5.6]],1.7)
    },
    update(ops,dt){
      const {facts,game,p}=ops,{friend,minmother}=game.tags
      const knows=game.deeds.has('motherKnows')
      const hiding=distance(friend,hide)<1
      friend.crouched=hiding && facts.mother<3
      friend.seated=friend.crouched
      const gap=distance(minmother,friend),shielded=between(p,minmother,friend)<.62
      if(facts.mother<3){
        ops.aim(point((minmother.x+friend.x*2)/3,(minmother.d+friend.d*2)/3),'','Hide Min-jae from his mother',
          gap<8 && !shielded?'She can see him':'Stay in her way as she moves')
        if(hiding && gap<7.5 && !shielded && !knows) facts.seen+=dt
        if(facts.seen>1.6) facts.mother=3,facts.found=1
      }
      const there=!minmother.path?.length
      if(facts.mother<3) look(ops,'minmother',p,dt)
      if(!facts.mother && there){
        facts.mother=1
        ops.talk([
          H('준서야. 우리 민재 못 봤니? 소금 산다고 나갔는데.','Jun-seo. Have you seen Min-jae? He went out for salt.'),
          J('… 소금 가게에 있겠죠.','…At the salt seller’s, probably.')
        ],true)
        ops.save()
      }
      if(facts.mother===1 && game.queue.length<2 && !facts.crossing){
        // She walks round to the other side of him while she talks.
        facts.crossing=1
        send(ops,'minmother',[[-1.9,-1.6],[.2,-.9]],1.05)
      }
      if(facts.mother===1 && facts.crossing && there && !game.queue.length){
        facts.mother=2
        if(knows){
          game.deeds.add('scarf')
          ops.talk([
            H('뒤에 있는 놈한테 이거 줘라. 목도리 놓고 갔다고.','Give this to whoever’s behind you. He forgot his scarf.'),
            H('저녁은 먹으러 오라고 하고.','And tell him to be home for supper.')
          ])
        }else ops.talk([H('민재 보면 말해. 소금 한 되면 된다고.','If you see him, tell him one measure is enough.')])
      }
      if(facts.mother===2 && !speaking(ops,'Min-jae’s mother')){
        facts.mother=4
        if(knows) ops.talk([K('… 다 보셨네.','…She saw me.')])
      }
      if(facts.mother===3){
        facts.mother=4
        minmother.path=null
        game.deeds.add('scarf')
        ops.talk([
          H('소금 산다며.','You said you were buying salt.'),
          K('샀어요. 봐요.','I did. Look.'),
          H('… 목도리는 하고 봐. 저녁 먹으러 오고.','…Then wear your scarf. And be home for supper.')
        ],true)
      }
      return facts.mother>3 && !game.queue.length
    },
    leave(ops){
      const {friend}=ops.game.tags
      friend.seated=friend.crouched=false
      if(ops.game.deeds.has('scarf')) friend.scarf=true
      send(ops,'minmother',[[-3.4,-4.8],[-16,-4.4],[-34,-4.4]],1.5)
    }
  },
  // Two rice balls, and four people looking at them.
  share:{
    enter(ops){
      ops.facts.fed=[]
    },
    resume(ops){
      const {facts}=ops
      ops.game.held='rice'
      if(!facts.fed.includes('makdong')) stand(ops,'makdong',-1.75,.3,2.5)
      if(!facts.fed.includes('sundeok')) stand(ops,'sundeok',-2.5,.75,2.3)
      stand(ops,'taesik',2.6,1.4,.4)
      bring(ops,'friend')
    },
    update(ops,dt){
      const {facts,game,p}=ops,fed=facts.fed
      along(ops,1.3,-.7)
      for(const id of ['makdong','sundeok']) if(!fed.includes(id)) look(ops,id,p,dt)
      const hungry=['makdong','sundeok','friend'].filter(id=>!fed.includes(id))
      ops.aim(closest(ops,hungry.filter((id,i,all)=>all.length<2 || id!=='friend').map(id=>ops.who(id))),'','Give the children your rice and send them home',2-fed.length+(fed.length?' left':' rice balls'))
      for(const id of hungry) if(ops.offer('feed'+id,ops.who(id),id==='friend'?'Give one to Min-jae':'Give one away',{reach:2.1,height:id==='friend'?1.1:.6})){
        fed.push(id)
        game.emit('paper',ops.who(id))
        ops.who(id).holding='rice'
        if(id==='friend') ops.talk([K('어머니가 두 개 싸셨어? 하나는 내 거지?','She made two? One’s mine, right?')],true)
        else if(fed.filter(id=>id!=='friend').length<2) ops.talk([
          J('집에 가 있어. 오늘은 장 안 서.','Go home. There’s no market today.'),
          Ma('사람 이렇게 많은데요?','But look how many people!'),
          J('… 그래서.','…That’s why.')
        ],true)
        ops.save()
      }
      if(fed.length<2) return p.d>5.2 && fed.length>0
      return true
    },
    leave(ops){
      const {facts,game}=ops,both=facts.fed.includes('makdong') && facts.fed.includes('sundeok')
      game.held=null
      if(both){
        game.deeds.add('kidsHome')
        ops.talk([K('난 벌써 먹었지.','I’ve already eaten.')])
      }
      for(const [i,id] of ['makdong','sundeok'].entries()) if(both || facts.fed.includes(id)){
        send(ops,id,[[-3,-3.4],[-15-i,-4.4],[-34,-4.4]],2.4)
      }else send(ops,id,[[-1.9,8],[-2.2,24],[-2.4,33.5]],2)
    },
    skip(ops){ops.facts.fed=['makdong','sundeok']}
  },
  // Kang Tae-sik has the best handwriting in the village.
  notebook:{
    enter(ops){
      ops.facts.warnedAt=0
      ops.talk([
        K('태식이가 이름을 적고 있어. 가서 물어봐.','Tae-sik’s writing down names. Go and ask him what for.')
      ])
      for(const [i,id] of (ops.facts.written??[]).entries()) send(ops,id,[[i%2?-1.6:1.3,-1.5+i],[[-2.6,2.2,-3][i%3],[4.4,8.2,10.6][i%3]]],2)
    },
    resume(ops){
      const {facts}=ops
      stand(ops,'taesik',2.62,3.25,right)
      stand(ops,'master',.95,8,Math.PI)
      bring(ops,'friend')
      for(const [i,id] of listed(ops).entries()) if(!ops.who(id).path?.length) stand(ops,id,[-2.6,2.2,-3][i%3],[4.4,8.2,10.6][i%3],-1)
    },
    update(ops,dt){
      const {facts,game,p}=ops,{taesik}=game.tags,names=listed(ops)
      along(ops,-1.25,-.8)
      const met=ops.said('stay')
      if(near(ops,taesik,3.4) && !met){
        taesik.gaze=p
        ops.once('stay')
        ops.talk([
          T('오지 말라고 했잖아.','I told you not to come.'),
          J('거기 적힌 사람들 어떻게 되는데?','What happens to the people on that page?'),
          T('… 오늘 밤에 잡으러 가겠지.','…They’ll be arrested. Tonight.')
        ],true)
      }
      if(met && speaking(ops,'Tae-sik')) look(ops,'taesik',p,dt)
      else look(ops,'taesik',table,dt)
      ops.aim(met?names.length?closest(ops,names.map(id=>ops.who(id))):pulpit:taesik,met?names.length?'Written down':'Mr Seo':'Tae-sik',
        met && names.length?'They are in his notebook. Send them home':met?'Find Mr Seo at the well':'See what Tae-sik is writing',
        met && names.length?names.length+(names.length>1?' names':' name')+' on the page':'')
      if(met && !facts.ink && ops.offer('ink',table,'Knock over the ink',{reach:1.9,height:.8,front:.5})){
        facts.ink=1
        game.deeds.add('inkSpilled')
        game.emit('ceramic',table)
        ops.talk([
          T('야!','Hey!'),
          T('… 이걸 다 다시 써야 돼.','…I’ll have to write it all again.'),
          J('그럼 천천히 써.','Then write slowly.')
        ],true)
        ops.save()
      }
      for(const id of names) if(met && !speaking(ops,'Tae-sik') && ops.offer('warn'+id,ops.who(id),'Send '+(ops.who(id).role==='woman'?'her':'him')+' home',{reach:2.2})){
        facts.home.push(id)
        const she=buyer(ops,id),speaker=she.say(ops).find(text=>!text.startsWith('Jun-seo|')).split('|')[0]
        if(facts.home.length<2) ops.talk([
          J('이름 적혔어요. 지금 가세요.','He has your name. Go home now.'),
          line(speaker)('… 너는?','…And you?')
        ],true)
        else ops.talk([J('지금 가세요. 어서요.','Go home. Quickly.')],true)
        send(ops,id,[[-3.4,-1],[-15,-4.4],[-34,-4.8]],2.5)
        if(!listed(ops).length) game.deeds.add('warned')
        ops.save()
      }
      // The last of them may stand a little beyond the well.
      return near(ops,pulpit,2.6) && met && !game.queue.length || p.d>(listed(ops).length?13:9)
    },
    leave(ops){
      if(listed(ops).length) ops.game.deeds.add('listed')
    }
  },
  // Every comma is a breath. Push past it and the voice goes.
  read:{
    enter(ops){
      ops.facts.lines=0
      ops.facts.cracks=0
      ops.talk([
        M('마흔 번을 읽었소. 헌데 오늘은 글자가 가만있질 않는구려.','I have read it forty times. Today the letters will not hold still.'),
        M('한 군이 읽으시오.','You read it, Han.'),
        J('… 제가요?','…Me?'),
        M('쉼표에서 숨 쉬시오. 끝까지 밀면 목이 갈라지오.','Breathe at the commas. Read it all in one breath and your voice will crack.')
      ],true)
    },
    resume(ops){
      const {facts}=ops
      waitInLanes(ops,facts.lines)
      stand(ops,'master',.95,8,Math.PI)
      stand(ops,'taesik',2.62,3.25,right)
      bring(ops,'friend')
      ops.game.held='handbill'
    },
    update(ops,dt){
      const {facts,game,p}=ops,n=facts.lines,{friend}=game.tags
      along(ops,-1.3,.3)
      for(const name of ['master','taesik']) look(ops,name,p,dt)
      if(n>3) return !game.queue.length
      const at=point(p.x+.9*Math.sin(p.yaw),p.d+.9*Math.cos(p.yaw))
      ops.aim(speaking(ops,'Schoolmaster')?ops.who('master'):pulpit,'Well','Read the declaration aloud',near(ops,pulpit,2)?facts.streets?'':'Hold E to read   ·   Let go to breathe before the bar is full':'Stand by the well')
      if(!near(ops,pulpit,2) || speaking(ops,'Schoolmaster')) return false
      const [ko,en]=phrases[n]
      const read=ops.offer('read'+n,at,n?'Read on':'Read',{time:3.4,until:.62,front:-1,hands:'papers'})
      if(game.helpTime>.05 && ops.voiced!==n){
        ops.voiced=n
        ops.talk([J(ko,en)],true)
      }
      if(!read) return false
      ops.voiced=null
      if(ops.spoiled){
        facts.cracks++
        ops.talk(facts.cracks>2?[C('숨 쉬고! 천천히 해라!','Take a breath! Take your time!')]:
          [C('안 들려!','We can’t hear you!')],true)
        game.emit('breath')
        if(facts.cracks<4) return false
      }
      comeOut(ops,n)
      if(n===1) for(const [i,b] of buyers.filter(b=>ops.who(b.id) && !(facts.home??[]).includes(b.id)).entries()){
        const side=i%2?-1:1
        send(ops,b.id,[[side*2.2,-2],[side*(2.3+.5*(i%3)),1.4+Math.floor(i/2)*1.5]],1.9)
      }
      game.emit('crowd')
      facts.lines++
      ops.save()
      if(n===0) ops.talk([K('준서야. 저기 봐. 골목에서 나온다.','Jun-seo. Look. They’re coming out of the side streets.')])
      if(n===2 && game.deeds.has('cleanPrint')) ops.talk([C('일체의 행동은…','Let everything we do…')])
      if(n===3){
        if(!facts.cracks) game.deeds.add('readWell')
        ops.talk([C('만세!','Manse! Long live Korea!')])
      }
      return false
    },
    leave(ops){
      send(ops,'friend',[[-.86,12]],2.6)
      if(!(ops.facts.home??[]).includes('granny')) send(ops,'granny',[[2.9,12],[2.9,30],[1.5,33.4]],1.9)
      send(ops,'taesik',[[4.6,6],[3.5,24],[3.3,43.6]],2.4)
    },
    skip(ops){
      waitInLanes(ops,4)
      Object.assign(ops.facts,{lines:4})
    }
  },
  // Three warnings. The people in front each have a reason to stay, and each
  // of them will go for something else than being told to.
  standoff:{
    truce:true,
    enter(ops){
      // Whoever stayed at home is not standing here.
      Object.assign(ops.facts,{cleared:front.filter(f=>f.id==='elder' && !ops.game.deeds.has('elderCame') || f.id==='young' && !ops.facts.young).map(f=>f.id),warning:0})
      ops.facts.time.warning=0
      ops.talk([
        K('앞줄에 노인네랑 애들이야.','It’s old men and kids in the front row.'),
        J('뒤로 보내자.','Let’s move them back.')
      ])
    },
    resume(ops){
      const {game}=ops
      stand(ops,'taesik',.9,43.4,Math.PI)
      for(const {id,x,d,yaw} of front) if(!ops.facts.cleared.includes(id)) stand(ops,id,x,d,yaw)
      if(!near(ops,game.tags.friend,12)) put(ops,'friend',-1.2,26,0)
    },
    update(ops,dt){
      const {facts,game,p}=ops,{friend,taesik}=game.tags
      const left=front.filter(f=>!facts.cleared.includes(f.id))
      along(ops,-1.3,-.9)
      const time=ops.elapsed('warning',dt),every=facts.window?18:22
      const due=Math.min(3,Math.floor((time+14)/every))
      if(due>facts.warning){
        facts.warning=due
        game.emit('whistle',game.tags.guard4)
        ops.talk([[
          ...facts.window?[F('窓を割ったのは誰だ。','Who broke that window?')]:[],
          F('解散しろ。三度まで言う。','Disperse. I will say it three times.'),
          T('세 번 말한답니다. 그다음엔 쏩니다.','He’ll say it three times. After that, they shoot.')
        ],[
          F('二度目だ。','That is the second time.'),
          T('두 번째랍니다. … 제발.','That’s the second time. …Please.')
        ],[F('三度目だ。','That is the third time.')]][due-1],true)
        if(due===3) return true
      }
      ops.aim(closest(ops,left.map(f=>ops.who(f.id)))??point(0,24),'','Get them out of the front row',
        left.length?facts.warning+' of 3 warnings   ·   '+left.length+' still in front':'')
      for(const f of left){
        const a=ops.who(f.id)
        look(ops,f.id,near(ops,a,3)?p:taesik,dt)
        if(near(ops,a,2.4) && !ops.said('why'+f.id) && !speaking(ops,'Min-jae','Jun-seo')) ops.once('why'+f.id),ops.talk([f.why],game.queue.length>2)
        if(!ops.offer('front'+f.id,a,f.label,{reach:2.1,height:1,time:f.time,hands:f.hands})) continue
        facts.cleared.push(f.id)
        ops.talk(f.go,true)
        game.emit(f.sound??'paper',a)
        send(ops,f.id,[[Math.sign(a.x)*3.6,26],[Math.sign(a.x)*9,25.6]],2.4)
        if(f.id==='oldman') facts.flag=1
        ops.save()
      }
      if(facts.cleared.length===front.length){
        game.deeds.add('frontCleared')
        return !game.queue.length
      }
      return false
    }
  },
  // The blue jacket is walking towards the rifles.
  escort:{
    enter(ops){ops.facts.okbun=0},
    resume(ops){
      const {facts,game}=ops
      if(facts.okbun>1) return bring(ops,'daughter')
      facts.okbun=0
      stand(ops,'daughter',2.02,38,Math.PI)
      if(!game.deeds.has('grannySafe')) stand(ops,'granny',1.5,33.4,2.6)
      if(!game.deeds.has('kidsHome') && !facts.kid) stand(ops,'makdong',-2.4,41.3,.4,{seated:true})
    },
    update(ops,dt){
      const {facts,game,p}=ops,{daughter,granny,makdong}=game.tags
      game.tags.friend.duckUntil=ops.clock+.3
      // Anybody still in the road can be walked out of it.
      if(!game.deeds.has('grannySafe') && ops.offer('granny',granny,'Take her arm',{reach:2})){
        game.deeds.add('grannySafe')
        send(ops,'granny',[[2,42],[-1,43.8],[-8.6,44.2]],2.3)
        ops.talk([G('너나 뛰어. 난 길 안다.','You run. I know the way.')],true)
        ops.save()
      }
      if(!game.deeds.has('kidsHome') && !facts.kid && ops.offer('kid',makdong,'Get him up',{time:.6,reach:2,height:.5,hands:'assist'})){
        facts.kid=1
        send(ops,'makdong',[[-4.6,44],[-9.4,44.2]],3.2)
        ops.talk([J('골목으로. 뒤돌아보지 말고.','Into the alley. Don’t look back.')],true)
        ops.save()
      }
      if(facts.okbun<2){
        ops.aim(daughter,'Ok-bun','Stop Ok-bun before she reaches them','')
        if(!facts.okbun && near(ops,daughter,9.5) && !speaking(ops,'Printer','Jun-seo')){
          facts.okbun=1
          ops.talk([O('저기 우리 아버지 있어! 비켜!','My father’s down there! Get out of my way!')],true)
          send(ops,'daughter',[[1.2,33],[.6,30.5]],1.35)
        }
        if(facts.okbun && !daughter.path?.length) look(ops,'daughter',game.tags.printer,dt)
        if(!ops.offer('hold',daughter,'Hold her back',{time:1,reach:2.3,hands:'assist'})) return false
        facts.okbun=2
        daughter.path=null
        ops.talk([
          O('놔! 저것들이 아버지를 밟았어!','Let go! They trampled him!'),
          J('살아 계세요. 활자 챙겨서 여길 떠나래요.','He’s alive. He says get the type and get out of here.'),
          O('… 뛰어!','…Run!')
        ],true)
        ops.save()
      }
      ops.beside('daughter',1.1,-1.1)
      daughter.duckUntil=ops.clock+.3
      ops.aim(point(-.52,51),'Min-jae','Get Ok-bun away from the soldiers',game.spotted?'Break their line of sight':'')
      return near(ops,point(-.52,51),4.2) && !speaking(ops,'Ok-bun')
    },
    skip(ops){ops.facts.okbun=2}
  },
  // The road north is open until it isn't. Ok-bun can count.
  column:{
    enter(ops){
      Object.assign(ops.facts,{column:0,passed:0})
      ops.talk([
        K('준서야! 더 와! 위에서!','Jun-seo! More of them! From the top of the road!')
      ],true)
    },
    resume(ops){
      const {facts,game}=ops
      bring(ops,'daughter',1.2)
      if(!near(ops,ops.who('friend'),9)) bring(ops,'friend')
      for(const name of ['granny','makdong']) if(!ops.who(name).path?.length) ops.who(name).seated=true
      if(facts.column>1) return
      const from=arrive(game,[0,1,2,3,4].map(i=>point(i%2?.6:-.6,92+i*1.5)),{min:34})
      for(const [i,at] of from.entries()){
        put(ops,'more'+i,at.x,at.d,Math.PI,{hidden:false})
        send(ops,'more'+i,[[i%2?.65:-.65,76],[i%2?.65:-.65,44],[i%2?1.3:-1.3,22]],2.9)
      }
      const late=from[4]
      put(ops,'more5',late.x,late.d+1,Math.PI,{hidden:false})
      ops.who('more5').guided=true
    },
    update(ops,dt){
      const {facts,game,p}=ops,in_=p.x<-5.3 && Math.abs(p.d-court.d)<2.5
      const men=[0,1,2,3,4].map(i=>ops.who('more'+i)),last=ops.who('more5')
      for(const name of ['friend','daughter']){
        const a=ops.who(name)
        if(in_ || p.x<-3.2){
          a.dest=point(court.x+(name==='friend'?-1.2:.4),court.d+(name==='friend'?-.4:.5))
          a.speed=4.6
          a.duckUntil=ops.clock+.3
          if(distance(a,a.dest)<.5) a.dest=null,a.seated=true,look(ops,name,point(0,52.6),dt)
        }else ops.beside(name,name==='friend'?-1.2:1.2,-1)
      }
      if(!facts.late && men[4].d<74){
        facts.late=1
        send(ops,'more5',[[0,76],[-.3,55],[0,24]],2.7)
      }
      for(const a of [...men,last]) if(a.pursuing) a.path=null
      const five=men.every(a=>a.d<49.5),six=five && last.d<48
      ops.aim(six?point(-.6,60):court,six?'Road north':'Alley',six?'Get to the print shop':'Stay off the road until they have passed',
        six?'':in_?game.spotted?'Get back from the corner':'':'Get off the road')
      if(in_ && !five) ops.once('count',[
        O('둘… 넷… 여섯.','Two… four… six.'),
        K('… 소금 아직 있어.','…I’ve still got the salt.')
      ])
      if(five && !six) ops.once('sixth',[
        K('다 갔다. 가자.','They’ve gone. Come on.'),
        O('다섯 갔어요. 여섯이었어요.','That was five. There were six.')
      ])
      return six && (p.d>56 || p.x>-3 && p.d>54)
    },
    leave(ops){
      for(const name of ['friend','daughter']) ops.who(name).seated=false
      ops.facts.column=2
    },
    skip(ops){ops.facts.column=2}
  },
  // Lead is heavy and paper burns. There is not enough time for both.
  typecase:{
    truce:true,
    enter(ops){Object.assign(ops.facts,{type:0,ledger:0,boots:0,shop:0})},
    resume(ops){
      const {facts}=ops
      facts.boots=0
      for(const name of ['friend','daughter']) ops.who(name).seated=false,bring(ops,name,name==='friend'?-1.2:1.2)
      if(facts.shop) put(ops,'friend',lookout.x,lookout.d,right),put(ops,'daughter',-24.9,79.7,-right)
    },
    update(ops,dt){
      const {facts,game,p}=ops,{friend,daughter}=game.tags
      const time=game.deeds.has('pressSeen')?13:20
      if(!facts.shop){
        along(ops,-1.2,-1.1)
        ops.beside('daughter',1.2,-1)
        ops.aim(shop,'Print shop','Save what you can from the print shop','')
        if(p.d>70) ops.chat('salted',[K('난 여기서 볼게. 오면 소리 지를게.','I’ll keep watch out here. I’ll yell if they come.')])
        if(!near(ops,shop,4.2)) return false
        facts.shop=1
        send(ops,'friend',[[lookout.x,lookout.d]],3.4)
        send(ops,'daughter',[[-22.4,79.8],[-24.9,79.7]],3.6)
        ops.talk([
          O('활자 담아요. 그게 있어야 또 찍어요.','Pack the type. We can’t print again without it.'),
          O('장부! 누가 몇 장 가져갔는지 다 적혀 있어요.','The ledger! It says who took how many.')
        ],true)
        ops.save()
      }
      facts.boots+=dt
      look(ops,'daughter',typeCase,dt)
      look(ops,'friend',point(0,73),dt)
      const n=facts.type,full=n>=4
      ops.aim(full&&facts.ledger?daughter:full?ledger:facts.ledger?typeCase:closest(ops,[typeCase,ledger]),'',undefined,
        'Type '+n+' of 4   ·   '+(facts.ledger?'Ledger burned':'The ledger is by the lamp')+(facts.boots>time*.55?'   ·   They are close':''))
      if(!full && ops.offer('type'+n,typeCase,'Fill the type case',{time:1.55,reach:1.7,height:1.1,hands:'aid'})){
        facts.type++
        game.emit('ceramic',typeCase)
      }
      if(!facts.ledger && ops.offer('ledger',ledger,'Hold the ledger over the lamp',{time:2.7,reach:1.7,height:1.1,hands:'papers'})){
        facts.ledger=1
        game.deeds.add('ledgerBurned')
        game.emit('paper',ledger)
        ops.talk([O('… 아버지가 삼십 년 적은 건데.','…Father’s kept that book for thirty years.')],true)
      }
      if(facts.boots>time*.6) ops.once('coming',[K('온다! 넷! … 다섯!','They’re coming! Four! …Five!')])
      return facts.boots>time || full && facts.ledger && !game.queue.length
    },
    leave(ops){
      if(ops.facts.type>3) ops.game.deeds.add('typeSaved')
    }
  },
  // The last thing he does with his hands as a free man.
  arrest:{
    truce:true,
    enter(ops){
      Object.assign(ops.facts,{end:0,clear:0})
    },
    resume(ops){
      const {facts,game}=ops
      if(facts.end>2) return
      facts.end=0
      stand(ops,'daughter',-22.2,79.4,1.8)
      stand(ops,'friend',lookout.x,lookout.d,right)
      const from=arrive(game,[point(-13,73),point(-11.6,73.6),point(-10.4,72.6),point(-8.6,73)],{min:9})
      for(const [i,name] of ['guard4','guard3','guard2','taesik'].entries()) put(ops,name,from[i].x,from[i].d,-right,{hidden:false,pursuing:false,post:null,role:ops.who(name).role})
      send(ops,'guard4',[[-17.6,73.8]],3.9)
      send(ops,'guard3',[[-16.6,75.6]],3.7)
      send(ops,'guard2',[[-16.4,72.4]],3.5)
      send(ops,'taesik',[[-15.2,73.6]],2.6)
      ops.talk([F('動くな！','Don’t move!'),O('뒤로! 비켜!','Round the back! Move!')],true)
      send(ops,'daughter',[[-20.6,79],[-20.5,82.6],[-27.4,83.2],[-28.2,70],[-28.6,44]],facts.type>3?2.7:3.3)
      facts.end=1
    },
    update(ops,dt){
      const {facts,game,p}=ops,{daughter,friend,guard3,guard4,guard2,taesik}=game.tags
      const {company}=game
      if(facts.end===1){
        // The officer goes for her. Only a pair of hands can slow him down.
        if(!facts.held && (!guard4.path?.length || guard4.chase) && distance(guard4,daughter)>1.2){
          guard4.chase=true
          if(ops.elapsed('aimed',dt)>.25) facts.time.aimed=0,send(ops,'guard4',[[daughter.x,daughter.d]],4.5)
        }
        ops.aim(guard4,'Officer','Give Ok-bun time to get away',game.helpTime?'Don’t let go':'Hold on to the officer')
        const gripping=game.helpTime>.02 && ops.holding==='grip'
        if(gripping){
          guard4.path=null
          guard4.yaw=bearing(guard4,p)
          if(!ops.once('grip')) facts.gripped=1
        }
        if(ops.offer('grip',guard4,'Hold on to him',{time:2.6,reach:2.7,front:.1,hands:'assist'})){
          facts.held=1
          game.deeds.add('okbun')
        }
        const caught=distance(guard4,daughter)<1.25
        if(caught && !facts.held){
          // She loses the case and keeps running.
          facts.struck=1
          game.deeds.delete('typeSaved')
          game.emit('hurt',daughter)
          ops.talk([O('놔! 놓으라고!','Let go! Let go of me!')],true)
          daughter.pace=4
        }
        if(!facts.held && !facts.struck && distance(daughter,guard4)<16) return false
        facts.end=2
        guard4.path=null
        guard4.chase=false
        if(facts.held){
          game.p.landing=1
          game.emit('hurt')
          ops.talk([F('この野郎！','You little—!'),K('준서야!','Jun-seo!')],true)
        }else ops.talk([K('준서야! 뛰어!','Jun-seo! Run!')],true)
        send(ops,'friend',[[p.x+1.2,p.d-.4]],4.6)
        send(ops,'guard3',[[p.x+2.2,p.d-1]],4)
      }
      if(facts.end===2){
        ops.aim(friend,'Min-jae','Hold on to Min-jae','Hold E')
        if(company.torn===undefined && (distance(friend,p)<2 || ops.elapsed('reach',dt)>2.5)){
          friend.path=guard3.path=null
          friend.guided=guard3.guided=false
          company.arrest(false)
        }
        if(company.torn===undefined || company.torn<3.4) return false
        facts.end=3
        company.release()
        // The officer has him. Nobody goes on pulling at the sleeve after this.
        company.torn=company.seizedAt=undefined
        ops.talk([K('소금…','The salt…'),K('… 다 쏟았네.','…I’ve spilled it all.')],true)
        for(const a of [friend,guard3]) a.guided=true,a.dest=null,a.routineCenter=null
        send(ops,'friend',[[-17.2,75.4]],1.5)
        send(ops,'guard3',[[-16.6,76.2]],1.5)
        send(ops,'guard4',[[p.x+1.6*Math.sin(p.yaw)+.4,p.d+1.6*Math.cos(p.yaw)]],2.4)
        send(ops,'taesik',[[p.x+1.9*Math.sin(p.yaw)-.9,p.d+1.9*Math.cos(p.yaw)+.3]],1.7)
        ops.seat={x:p.x,d:p.d,eye:.92}
      }
      ops.aim(null,'',' ','')
      for(const name of ['guard4','taesik']) look(ops,name,p,dt)
      if(!friend.path?.length) look(ops,'friend',p,dt)
      // He looks up when they stand over him.
      if(!guard4.path?.length && !facts.looked){
        facts.looked=1
        ops.seat={x:p.x,d:p.d,eye:.92,face:point(guard4.x*.6+taesik.x*.4,guard4.d*.6+taesik.d*.4)}
      }
      if(!taesik.path?.length && !game.queue.length) ops.once('name',[
        F('名前は。','Name.'),
        T('カン・シュンズイ。','Han Jun-seo.'),
        F('知っているのか。','You know him?'),
        T('… 同じ学校でした。','…We were at school together.')
      ])
      return ops.said('name') && !game.queue.length
    }
  }
}

export const marketDay={
  version:1,beats,
  things(ops){ops.put('cart','cart',cart.x,cart.d,{w:1.5,l:2.5,facing:1})},
  voices:{
    'Ok-bun':'daughter',Schoolmaster:'master',Grandmother:'granny',Potter:'potter',Weaver:'weaver',
    Student:ops=>ops.who(ops.game.at('standoff')?'reader':'student'),'Young mother':'young',Boy:'boy',
    'Old man':ops=>ops.who(ops.game.at('flag') || ops.game.at('street')||ops.game.at('standoff')?'elder':'oldman'),'Cloth seller':'cloth','Rice seller':'rice',Shopkeeper:'shop','Tae-sik':'taesik',
    'Min-jae’s mother':'minmother','Mother-in-law':'inlaw',Washerwoman:'washer1','Older washerwoman':'washer2',Soldier:'search0','Dae-hyun':'father',
    Woman:()=>shutterVoice,'Mak-dong':'makdong','Sun-deok':'sundeok'
  },
  lines:{
    chant:()=>[
      J('은지였으면 벌써 다 셌어.','Eun-ji would have counted us by now.'),
      K('데려올 걸 그랬나?','Should we have brought her?'),
      J('… 아니.','…No.')
    ]
  },
  cast(ops){
    const {game}=ops
    ops.put('flagTable','table',flagTable.x,flagTable.d,{w:1.44,l:.68,h:.78})
    const add=(name,role,x,d,yaw,props)=>ops.cast(name,role,x,d,{yaw,guided:true,watch:false,...props})
    for(const b of buyers){
      if(b.role) add(b.id,b.role,b.x,b.d,b.yaw,{seed:b.seed})
      else if(ops.who(b.id)) Object.assign(ops.who(b.id),{key:b.id,flag:false},point(b.x,b.d),{yaw:b.yaw,guided:true})
    }
    for(const [id,role,x,d,yaw,seed] of [['elder','man',2.65,-23.55,-2.2,151],['reader','man',1.1,36.8,0,35],['young','woman',-6.6,26.05,1.57,71],
      ['boy','child',4.1,20.1,1.1,14],['inlaw','woman',-7.4,25.8,1.57,166],['father','father',2.45,83.6,-1.57,undefined],
      ['washer1','woman',-10.1,72.05,2.6,172],['washer2','woman',-8.05,72,-2.6,183]]) add(id,role,x,d,yaw,seed===undefined?{hidden:true}:{seed})
    for(const i of [0,1]) add('search'+i,'enemy',-60,73+i,right,{hidden:true,fixed:true})
    add('taesik','official',.9,-8.4,Math.PI,{seed:121,activity:'read'})
    // He has left his cart where he always leaves it, and himself beside it.
    add('carter','man',5.7,33.3,-1.7,{seed:47})
    add('minmother','woman',-17.5,-4.4,right,{seed:205,hidden:true})
    add('master','man',.95,8,Math.PI,{seed:77})
    if(ops.who('printer') && !game.past('aid')) Object.assign(ops.who('printer'),{key:'printer',yaw:Math.PI})
    add('makdong','child',-1.75,.3,2.5,{seed:31,small:true})
    add('sundeok','child',-2.5,.75,2.3,{seed:23,small:true})
    for(let i=0;i<6;i++) add('more'+i,'enemy',i%2?.6:-.6,140,Math.PI,{hidden:true,fixed:true})
  },
  always(ops,dt){
    const {game}=ops
    if(!ops.laned){
      ops.laned=true
      if(!game.past('read')) waitInLanes(ops,game.at('read')?ops.facts.lines??0:0)
    }
    gather(ops)
    // How much of the village has come out so far, for the crowd in the background.
    game.turnout=game.past('read')?1:game.at('read')?(ops.facts.lines??0)/4:0
    if(game.past('mother')) gone(ops,'minmother')
    if(game.past('share')) gone(ops,...(ops.facts.fed??[]).filter(id=>id!=='friend'))
    gone(ops,...ops.facts.home??[])
    if(game.panic!==undefined && !ops.facts.fled){
      // The buyers know every back door between here and the gate.
      ops.facts.fled=1
      for(const {id} of front) if(!(ops.facts.cleared??[]).includes(id)){
        const a=ops.who(id)
        if(id==='boy' && game.deeds.has('shopSpared')) send(ops,id,[[2.2,32],[4.9,21]],3.6),ops.talk([line('Woman')('早く、中へ！','Quick! Inside!')])
        // Under the stall there is room for one. She can't run with the sash loose.
        else if(id==='boy') send(ops,id,[[2.1,36.4]],3.8,{under:true})
        else if(id==='young') send(ops,id,[[2.15,33.5]],3.2,{under:true})
        else Object.assign(a,{path:null,down:1,hp:0,marked:true}),game.emit('fall',a)
      }
      const under=ops.who(ops.facts.victim)
      // He was making for the cart when somebody else's shoulder tipped it.
      if(under) send(ops,ops.facts.victim,[[3.15,30.6]],4.2,{pinned:true})
      for(const [i,{id}] of buyers.entries()) if(ops.who(id) && id!==ops.facts.victim && id!=='granny' && !(ops.facts.home??[]).includes(id)){
        send(ops,id,[[i%2?-2.6:2.4,-1],[i%2?-14:12,-4.4]],3.6+i%3*.3)
      }
    }
    flee(ops,dt)
    if(game.panic!==undefined){
      clearStreet(ops)
      const under=ops.who(ops.facts.victim)
      if(under?.pinned && !under.path?.length) under.pinned=false,under.seated=true,game.emit('wood',cart),game.emit('fall',under)
    }
    for(const id of ['boy','young']) if(ops.who(id)?.under) cower(ops,ops.who(id))
    if(game.past('column')) gone(ops,'more0','more1','more2','more3','more4','more5')
  }
}
