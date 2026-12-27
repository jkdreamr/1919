import {distance,point} from './field.js'
import {canSee} from './attention.js'
import {raise} from './sentries.js'
import {cueOf,play} from './cues.js'
import {setPage} from './book.js'
import {basin,bed,board,notices,counter,desk,doorway,grave,knot,lesson,pouch,signs,step,table,tally} from './ashesPlaces.js'

// Home, a month late. One way through the village, past every place where
// something happened the day before market day, with the same people doing
// what they can with what is left. Nobody here says what happened. They talk
// about shoes, soup and salt. What later chapters can read in game.deeds:
//   doorHung    the old man's door is back on its pins
//   salt        Min-jae's mother gets her salt, on Min-jae's account
//   lesson      Eun-ji's class had its lesson
//   socks       he is carrying Mi-ja's padded socks
//   noticeTorn  the notice with his face on it is gone
//   answered    he said "here" to the wrong voice once
const say=name=>(ko,en)=>name+'|'+ko+'|'+en
const J=say('Jun-seo'),W=say('Old man'),Mi=say('Shopkeeper')
const Do=say('Dol-i'),Su=say('Sun-deok'),Ma=say('Mak-dong')
const T=say('Tae-sik'),I=say('Inspector'),R=say('Rice seller'),C=say('Cloth seller')

const letters=['letterTrue','letterSoft']
const had=(ops,...ids)=>ids.some(id=>ops.game.deeds.has(id))
const near=(ops,at,range)=>distance(ops.p,at)<range
const done=(ops,id)=>{
  ops.game.deeds.add(id)
  ops.save()
}
const stand=(ops,name,x,d,face,props)=>{
  const a=ops.who(name)
  return a && Object.assign(a,{still:{x,d,face,...props},path:null})
}
const quiet=ops=>ops.game.queue.length<2

// A man hanging a door on a house that isn't there. The pins only catch at
// one height, and he is no help.
const doorstep={
  skip(ops){ops.facts.hung=1},
  update(ops,dt){
    const {facts,game,p}=ops,old=ops.who('oldman')
    if(p.d<45){
      if(!facts.hung) ops.once('hurry',[W('바쁜 모양이구먼. 문은 어디 안 가네.','In a hurry, I see. Well, the door’s not going anywhere.')])
      return true
    }
    ops.aim(doorway,'Doorstep',facts.wiped?'Help the old man hang his door':'Go home to Eun-ji','')
    if(!facts.wiped){
      if(!near(ops,doorway,8)) return false
      ops.once('door',[W('신 털고 들어와.','Wipe your feet before you come in.'),J('…집이 없는데요.','…There’s no house.'),W('문턱은 있잖나.','There’s a doorstep.')])
      ops.aim(doorway,'Doorstep','See to your shoes','')
      if(!quiet(ops) || !ops.offer('wipe',doorway,'Wipe your feet',{height:.3})) return false
      facts.wiped=1
      game.emit('soil',doorway)
      ops.talk([W('우리 할멈이 흙 묻은 신은 못 봐.','My wife can’t stand muddy shoes.'),
        W('온 김에 그쪽 좀 들게. 문짝이 빠졌어.','While you’re here, take that end. The door’s come off.')],true)
      ops.save()
      return false
    }
    if(!facts.hung){
      ops.aim(doorway,'Door',undefined,ops.active?'Let go when the pins line up':'Hold E to lift')
      const before=ops.lift??0
      ops.offer('lift',doorway,'Lift your end',{time:3.4,height:1,hands:'pull'})
      const lifting=ops.active && ops.holding==='lift'
      ops.lift=lifting?ops.held:0
      facts.raised=lifting?Math.min(1,ops.held/3.4):0
      if(before>.35 && !lifting){
        // The pins catch a little over half way up. He tells you which way you were wrong.
        const share=before/3.4
        if(share>.5 && share<.8 || (facts.lifts??0)>3){
          facts.hung=1
          game.emit('wood',doorway)
          game.deeds.add('doorHung')
          ops.talk([W('…됐네. 이제 잠글 수 있겠구먼.','…There. Now I can lock up.'),
            ...had(ops,'pig')?[J('그 그릇은…','That bowl…'),W('돼지 잡는다더니. 그릇만 왔네.','They promised her roast pig. Only the bowl came home.')]:
            had(ops,'notice')?[J('할머니는요?','Where’s your wife?'),W('오지 말란다고 안 갈 사람인가. 제일 큰 그릇을 들고 가더니.','Tell that woman to stay home and she’s first out the door. With the biggest bowl we had.')]:
            [W('그 그릇 밟지 말게. 할멈 거야.','Mind the bowl. It’s my wife’s.')],
            W('자네 집은 안쪽이지.','Your house is further in, isn’t it?'),
            J('네. 동생 깨워 주기로 해서요.','Yes. I promised to wake my sister.'),
            W('…어서 가 보게.','…Hurry along, then.'),
            W('아니. 천천히 가.','No. Take your time.')],true)
          ops.save()
        }else{
          facts.lifts=(facts.lifts??0)+1
          game.emit('wood',doorway)
          ops.talk([share>=.8?W('높네. 하늘에 달 건가?','Too high. Are we hanging it in the sky?'):
            W('낮아. 할멈 키에 맞추지 말고.','Too low. Don’t go by my wife’s height.')],true)
        }
      }
      return false
    }
    ops.aim(point(1.7,38),'Mi-ja’s shop','Go home to Eun-ji','')
    return !game.queue.length || p.d<47
  },
  leave(ops){ops.facts.raised=0}
}

// Mi-ja has one bowl of soup, one measure of salt, and a great many things
// she would rather talk about than the one he asks.
const shop={
  enter(ops){ops.facts.shop=0},
  skip(ops){ops.facts.shop=9},
  update(ops,dt){
    const {facts,game,p}=ops,mi=ops.who('shop')
    if(!facts.met){
      ops.aim(mi,'Mi-ja','Go home to Eun-ji','')
      if(!near(ops,mi,5.4)) return false
      facts.met=1
    }
    if(mi.still) mi.still.face='player'
    const paid=facts.bill?[J('박, 민, 재. 세 글자요.','Park, Min, Jae. Three syllables.'),
        Mi('…갚으러 온대?','…Is he coming in to pay?'),J('…두 되 산댔어요.','…He said he’d buy two.'),
        Mi('나도 적자. 판 사람 이름도 있어야지.','I’ll sign as well. A sale needs the seller’s name, too.')]:
      [Mi('이거 봐라. 나 이제 외상 장부 쓴다.','Look at this. I can write down who owes me now.')]
    const spoon=()=>{
      if(!quiet(ops)) return false
      ops.aim(counter.bowl,'Soup','Ask about home','She talks while you eat')
      if(ops.elapsed('hungry'+cueOf(ops,'shop'),dt)>14) return
      if(!ops.offer('spoon',counter.bowl,'Eat a spoonful',{height:1.05,front:.2,time:.55,hands:'ladle'})) return false
      ops.spent=true
      game.emit('ceramic',counter.bowl)
    }
    return play(ops,'shop',dt,[
      [Mi('거기 서. 한 바퀴 돌아 봐.','Stop there. Turn around for me.'),J('…왜요?','…Why?'),
        Mi('그림자 있나 보게.','I’m looking for your shadow. Ghosts don’t have one.'),
        Mi('있네. 앉아. 국부터 먹어.','You’ve got one. Sit. Soup first.'),
        J('집에 먼저 가 볼게요.','I’ll go home first.'),Mi('국 식어.','The soup will get cold.')],
      ()=>{
        if(!quiet(ops)) return false
        ops.aim(counter.bowl,'Soup','Do as Mi-ja says','')
        if(!ops.offer('soup',counter.bowl,'Take the bowl',{height:1.05,front:.2})) return false
        facts.soup=1
        game.emit('ceramic',counter.bowl)
        ops.aim(null,'','Ask Mi-ja about home','')
      },
      // She only talks while he eats. Every spoonful gets him one more answer.
      spoon,
      [J('아버지는요?','Where’s my father?'),
        Mi('끌려가셨어. 걸어서 가시더라. 당신 발로.','They took him. He was walking. On his own feet.')],
      spoon,
      [J('어머니는요. 은지는요.','And Mother? And Eun-ji?'),Mi('…국 식는다.','…Your soup’s getting cold.')],
      spoon,
      [J('…싱겁네요.','…It needs salt.'),
        Mi('소금은 임자 있어. 민재 어머니가 장날부터 찾아. 한 되만 달라고.','The salt’s spoken for. Min-jae’s mother has been asking for a measure since market day.'),
        Mi('오다가 만났니?','Did you see her on your way in?'),J('…뒷길로 왔어요.','…I came the back way.')],
      ()=>{
        if(!quiet(ops) && !ops.active) return false
        // What Min-jae went to market for. It takes three syllables.
        ops.aim(counter.ledger,'Ledger','Settle Min-jae’s errand, or say nothing','')
        const time=ops.elapsed('bill',dt)
        if(ops.offer('bill',counter.ledger,'Put the salt on Min-jae’s account',{time:4.2,height:1.05,front:.5,hands:'write'})){
          facts.bill=1
          facts.signed=3
          done(ops,'salt')
          return
        }
        if(ops.active && ops.holding==='bill'){
          facts.signed=Math.max(facts.signed??0,Math.min(3,Math.floor(ops.held/1.35)))
          if(Math.floor(ops.held/.7)!==Math.floor((ops.held-dt)/.7)) game.emit('brush',counter.ledger)
          return false
        }
        if(time>1 && time<3) ops.chat('credit',[Mi('외상도 돼. 이름만 달아 놓으면.','You can have it on credit. I only need a name to put down.')])
        facts.signed=0
        return time>15 || !near(ops,counter.ledger,5)
      },
      paid,
      ()=>{
        if(facts.mine>2) return
        const time=ops.elapsed('mine',dt)
        facts.mine=Math.min(3,Math.floor(time/.8))
        if(time-dt<.2 || Math.floor(time/.8)!==Math.floor((time-dt)/.8)) game.emit('brush',counter.ledger)
        return facts.mine>2
      },
      ()=>{
        if(!quiet(ops)) return false
        ops.aim(counter.ledger,'Ledger','See how she signs','')
        if(!ops.offer('signed',counter.ledger,'Read it',{height:1.05,front:.2})) return ops.elapsed('signed',dt)>14
      },
      [J('‘미자’. …안 잊으셨네요.','“Mi-ja.” …You haven’t forgotten.'),
        Mi('분필값 대신 받았다. 한 번 쓰니까 손이 안 잊더라.','It’s what I took for the chalk. I wrote it once, and now my hand won’t forget.'),
        Mi('그럼 이것도 읽어 봐. 순사 책 맨 위에 있던 글자야. 모양만 베꼈어.','Read me this one, then. It was at the top of the policeman’s book. I only copied the shape.')],
      ()=>{
        if(!quiet(ops)) return false
        ops.aim(counter.ledger,'Scrap of paper','Read what she copied','')
        facts.scrap=1
        if(!ops.offer('scrap',counter.ledger,'Read it',{height:1.05,front:.2})) return ops.elapsed('scrap',dt)>22
        game.emit('paper',counter.ledger)
      },
      ()=>{ops.aim(null,'','Hear Mi-ja out','')},
      [J('…제 이름이에요.','…That’s my name.'),
        Mi('…글자가 하도 예뻐서 좋은 건 줄 알았지.','…It was such a handsome shape. I took it for something good.'),
        Mi('태식이가 앞장서 왔어. 집집마다 이름을 부르더라.','Tae-sik walked in front. He read out the names, house by house.'),
        ...had(ops,'taesikHurt')?[Mi('안경 한쪽에 금이 갔던데.','One side of his glasses was cracked.')]:[],
        Mi('그러고는 우리 가게 뒤에서 토하더라.','Then he was sick behind my shop.'),
        Mi('저녁마다 다시 온다. 해 지기 전에 떠나.','They come back every evening. Be gone before dark.'),
        J('어디로요.','Gone where?'),
        Mi('강 건네주는 놈이 있어. 휘파람을 불어. 짧게 두 번, 길게 한 번.','There’s a fellow up north who takes people over the river. He whistles. Two short, one long.')],
      // The signal that gets him over the river. She makes him prove he has it.
      ()=>{
        if(!quiet(ops) && !ops.active) return false
        ops.aim(mi,'Two short, one long','Learn the whistle','')
        if(!facts.pips){
          if(ops.offer('pips',mi,'Whistle twice, short',{height:1.3,front:.2,reach:3})){
            facts.pips=1
            game.emit('namilShort',p)
          }
        }else if(ops.offer('long',mi,'Once more, and hold it',{height:1.3,front:.2,reach:3,time:.8,hands:'none'})){
          facts.pips=2
          game.emit('namilCall',p)
          return
        }
        return ops.elapsed('tune',dt)>18
      },
      facts.pips===2?1.1:.1,
      [...facts.pips===2?[Mi('됐다. 밖에서는 불지 마.','That’ll do. Not outside, though.')]:[],
        ...had(ops,...letters)?[J('…그 편지요?','…The one who wrote you that letter?'),Mi('그냥 아는 애.','Just a boy I know.')]:[],
        Mi('가거든 이거나 갖다줘.','If you go, take him these.')],
      ()=>{
        if(!quiet(ops)) return false
        facts.sewn=1
        ops.aim(counter.socks,'Padded socks','Take them for her, or leave them','')
        if(ops.offer('socks',counter.socks,'Take the socks',{height:1.05,front:.35})){
          facts.took=1
          game.emit('cloth',counter.socks)
          done(ops,'socks')
          return
        }
        return ops.elapsed('socks',dt)>16 || !near(ops,counter.socks,5)
      },
      facts.took?[J('누구 주라고요?','Who are they for?'),Mi('아무나. 발 큰 놈.','Anybody. Whoever’s got big feet.'),
        ...had(ops,'letterTrue')?[Mi('찾지 말라니까 안 찾아. 버선만 보내는 거야.','He says not to look for him, so I’m not looking. I’m only sending socks.')]:
        had(ops,'letterSoft')?[Mi('뒷장이 비었다며. 할 말이 남았나 보지.','You said the last page was blank. I suppose there’s something he hasn’t said yet.')]:[]]:
      [Mi('…그래. 짐 되지.','…No. They’d only weigh you down.')],
      [Mi('가는 길에 학교 뒤에 좀 들러. 애들이 집에를 안 가.','Stop behind the school on your way. The children won’t go home.'),
        J('왜요?','Why not?'),Mi('선생님 온다고.','They say their teacher’s coming.')]
    ])
  }
}

// The one man in the market who can read has his face on the notice.
const notice={
  skip(ops){ops.facts.notice=1},
  update(ops,dt){
    const {facts,game,p}=ops
    if(p.x>9 || p.d<25) return true
    if(!near(ops,notices,8)){
      ops.aim(notices,'Notice board','See why the children won’t go home','')
      if(near(ops,notices,13)) ops.chat('argue',[R('뻔하지. 또 세금이야.','It’s taxes. It’s always taxes.'),
        C('네가 읽을 줄이나 알아?','How would you know? You can’t read.')])
      return false
    }
    return play(ops,'notice',dt,[
      [C('준서 왔네! 이거 뭐라고 써 있니?','Jun-seo’s here! What does this say?'),
        ...game.invited.has('cloth')?[C('일찍 걷으라고 했지? 네 말 듣고 반은 건졌다.','I packed up early, like you told me. Saved half the cloth.')]:[],
        R('글 읽는 사람은 다 잡혀갔으니.','They’ve arrested everybody who can read.')],
      ()=>{
        if(!quiet(ops)) return false
        ops.aim(notices,'Notice','Read it to them','')
        if(!ops.offer('read',notices,'Read the notice',{reach:2.4,height:1.3,front:.3})) return false
        game.emit('paper',notices)
        ops.aim(null,'','Tell them what it says','')
      },
      1.8,
      [J('…세금이래요.','…It’s taxes.'),R('내 뭐랬어!','What did I tell you!'),
        C('세금에 웬 얼굴이야?','Since when do taxes have a face?'),
        R('걷으러 다니는 놈이겠지.','That’ll be the man who collects them.'),
        C('…귀가 꼭 너 닮았다.','…He’s got your ears.'),J('…흔한 귀예요.','…Lots of people have ears like mine.')],
      ()=>{
        if(!quiet(ops)) return false
        ops.aim(notices,'Notice','Take it down, or leave it up','')
        if(ops.offer('tear',notices,'Tear it down',{time:.55,reach:3.4,height:1.3,front:.3,pull:true,hands:'papers'})){
          facts.torn=1
          game.emit('paper',notices)
          done(ops,'noticeTorn')
          return
        }
        ops.hint=ops.active?'Step back with it':''
        return ops.elapsed('tear',dt)>12
      },
      [...facts.torn?[R('잘 뗐다. 불쏘시개나 하자.','Good. That’ll start a fire.'),C('불은 됐어.','I’ve had enough fires.')]:[],
        C('준서야. 우리 까막눈이다.','Jun-seo. We can’t read a word.'),
        J('…네?','…Sorry?'),
        R('누가 물어도. 한 글자도 못 읽어.','Whoever asks us. Not one word.')]
    ])
  }
}

// Her class is waiting in the places she gave them. The oldest one knows.
const schoolyard={
  skip(ops){ops.facts.taught=1},
  update(ops,dt){
    const {facts,game,p}=ops
    const seat=point(26.2,24.6)
    for(const id of ['dol','sundeok','makdong']) ops.who(id).still.face=facts.taught?'player':near(ops,seat,7)?'player':lesson
    if(!near(ops,seat,7.5) && !facts.late){
      ops.aim(seat,'Behind the school','See why the children won’t go home','')
      if(near(ops,seat,13)) ops.chat('chant',[Su('입! 선 사람!','Mouth! Man standing!'),Ma('앉은 사람!','Man sitting down!')])
      return false
    }
    facts.late=1
    return play(ops,'class',dt,[
      [Ma('지각이에요.','You’re late.'),J('…미안.','…Sorry.'),
        Su('선생님은요?','Where’s Teacher?'),Do('…형.','…Jun-seo.'),
        J('오늘은 내가 대신 왔어. 어디까지 했어?','I’m filling in today. Where did you get to?'),
        Ma('선생님보다 못하면 어떡해요?','What if you’re not as good as her?'),J('못하지.','I’m not.'),
        Do('…동그라미요. 동그라미 할 차례예요.','…The round letter. We’re up to the round letter.')],
      ()=>{
        if(!quiet(ops)) return false
        ops.aim(lesson,'Wall','Teach the class, or send them home','')
        const {active,holding,held}=ops
        if(ops.offer('teach',lesson,'Write the round letter',{time:3.2,height:1.05,front:.3,hands:'write'})){
          facts.taught=1
          facts.round=4
          game.emit('chalk',lesson)
          done(ops,'lesson')
          return
        }
        facts.round=active && holding==='teach'?1+Math.min(2,Math.floor(held)):0
        if(facts.round && Math.floor(held/.5)!==Math.floor((held-dt)/.5)) game.emit('chalk',lesson)
        if(ops.offer('dismiss',ops.who('dol'),'Tell them to go home',{height:.6,front:.6})) facts.taught=2
        return facts.taught===2 || ops.elapsed('blank',dt)>30 || !near(ops,seat,9) && !!(facts.taught=2)
      },
      facts.taught===1?[Su('이건 뭐예요?','What’s it a picture of?'),J('…문고리.','…A door ring.'),Ma('떡인데요.','That’s a rice cake.'),
        J('…떡이라고 하자.','…Let’s call it a rice cake.'),
        Su('선생님도 떡이래요?','Is that what Teacher calls it?'),Do('…응. 선생님도 떡이래.','…Yes. Teacher says rice cake too.'),
        Su('숙제는요?','What’s our homework?'),J('…이름 쓰기.','…Write your name.'),
        Su('저 벌써 쓸 줄 아는데. 어디다 써요?','I can already do mine. Where should I write it?'),J('아무 데나. 많이.','Anywhere. Lots.')]:
      [J('오늘은 쉬는 날이래.','There’s no school today.'),Ma('누가요?','Who says?'),
        J('…선생님이.','…Teacher.'),Su('그럼 내일은요?','What about tomorrow?')],
      ()=>{
        if(facts.taught!==1) return ops.elapsed('tomorrow',dt)>2.2
      },
      ...facts.taught===1?[]:[[Do('…내일 되면 알지. 가자, 순덕아.','…We’ll see tomorrow. Come on, Sun-deok.')]],
      ...had(ops,'kite')?[[Do('형. 연은 안 탔어요. 더 높이 띄웠어요.','Jun-seo. My kite didn’t burn. I’m flying it higher now.'),
        Do('지붕이 없으니까 아버지가 못 찾으실까 봐.','There’s no roof any more. Father might not know which house is ours.')]]:[]
    ])
  },
  leave(ops){
    if(ops.facts.taught===1) ops.send(ops.who('sundeok'),[[24.4,25.8],[21.4,28.6]],1.8,{seated:false})
  }
}

// Twice round, then once toward you. To get it undone, do that backwards.
const untie={
  enter(ops){ops.facts.loose=0},
  skip(ops){ops.facts.loose=3},
  update(ops,dt,input){
    const {facts,game,p}=ops,n=facts.loose
    ops.aim(p.x>11?point(9.4,17.8):knot,p.x>11?'Barley field':'Father’s knot',n||near(ops,knot,4)?'Untie Father’s knot':'Go home to Eun-ji',n===0 && ops.said('tight')?'It was pulled tight toward you. Go the other way':'')
    if(p.x<12 && p.x>4) ops.chat('barley',[J('밟은 데는 싹이 났네.','The barley’s come up where we trampled it.')])
    if(near(ops,knot,4.2)) ops.chat('nails',[J('못 박은 데는 다 무너졌는데.','Everything we nailed has come down.')])
    if(!quiet(ops)) return false
    if(n===0){
      const from=ops.active && ops.holding==='slack'?ops.slack??=distance(p,knot):ops.slack=null
      if(ops.offer('slack',knot,'Work the last turn loose',{time:3.6,reach:3.1,front:.2,hands:'fence'}) || from && input.forward<0 && ops.held>.06){
        ops.spent=true
        game.emit('wood',knot)
        facts.tight=(facts.tight??0)+1
        ops.facts.said.tight=1
        ops.talk([facts.tight>1?J('두 번 감고, 한 번은 네 쪽으로… 거꾸로.','Twice around, then once toward you… Backwards.'):J('…당기니까 더 조이네.','…Pulling only makes it tighter.')],true)
        return false
      }
      // Step in with it, the opposite of the step he was taught.
      if(!(from && input.forward>0 && ops.held>.45) && !((facts.tight??0)>3 && from)) return false
      ops.spent=true
      facts.loose=1
      game.emit('cloth',knot)
      ops.save()
    }else if(n<3){
      if(!ops.offer('turn'+n,knot,n===1?'Unwind it once':'And once more',{time:.9,reach:2.2,front:.2,hands:'fence'})) return false
      facts.loose++
      game.emit(n===2?'wood':'cloth',knot)
      ops.save()
    }
    return facts.loose>2
  }
}

// Nobody speaks in here. Everything is where it was put down.
const home={
  enter(ops){ops.facts.bowl=0},
  update(ops,dt){
    const {facts,game,p}=ops
    if(!facts.barefoot){
      ops.aim(step,'Home',near(ops,step,5)?'Take off your shoes':'Go home to Eun-ji','')
      if(!ops.offer('barefoot',step,'Take off your shoes',{height:.2,front:.1})) return false
      facts.barefoot=1
      game.emit('cloth',step)
      ops.save()
      return false
    }
    if(!facts.cover){
      ops.aim(table,'Table','Sit down to breakfast','')
      if(!ops.offer('cover',table,'Lift the cloth off your bowl',{height:.5,front:.2,hands:'lay',time:.8,kneel:.5})) return false
      facts.cover=1
      game.emit('ceramic',table)
      ops.talk([J('…식었네.','…It’s gone cold.')])
      ops.save()
      return false
    }
    if(!facts.counted){
      ops.aim(tally,'Chalk marks','Look at what she wrote','')
      if(!quiet(ops) || !ops.offer('tally',tally,'Count the marks',{reach:1.9,height:.5,front:.2})) return false
      facts.counted=1
      ops.talk([J('…서른하나.','…Thirty-one.'),J('밥그릇 하나 씻는 게 뭐 그렇게…','It’s only a bowl. Why couldn’t I just…')])
      ops.save()
      return false
    }
    if(!facts.washed){
      ops.aim(basin,'Dishes','Do the dishes','')
      if(ops.active && ops.holding==='wash' && Math.floor(ops.held/.62)!==Math.floor((ops.held-dt)/.62)) game.emit('slosh',basin)
      if(!ops.offer('wash',basin,'Wash one bowl',{time:6.5,height:.4,front:.2,hands:'wash',kneel:.2})) return false
      facts.washed=1
      game.emit('ceramic',basin)
      ops.save()
      return false
    }
    if(!facts.rubbed){
      ops.aim(tally,'Chalk marks','Thirty to go','')
      if(!ops.offer('rub',tally,'Rub one out',{reach:1.9,height:.5,front:.2,time:.7,kneel:.3,hands:'lay'})) return false
      facts.rubbed=1
      game.emit('cloth',tally)
      ops.save()
      return false
    }
    // The one thing she asked him for.
    if(!facts.woke){
      ops.aim(bed,'Her corner','Wake Eun-ji before the sun’s up','')
      if(!ops.offer('wake',bed,'Wake her',{height:.2,front:.1,reach:2.1,time:1.6,hands:'lay',kneel:.12})) return false
      facts.woke=1
      game.emit('breath')
      ops.save()
      return false
    }
    if(!facts.late1){
      if(ops.elapsed('wake',dt)<2.2) return false
      facts.late1=1
      ops.talk([J('…해 떴어.','…The sun’s up.')])
      return false
    }
    if(!facts.pouch){
      ops.aim(pouch,'Red pouch','Pick up Eun-ji’s pouch','')
      if(!ops.offer('pouch',pouch,'Pick it up',{height:.2,front:.1})) return false
      facts.pouch=1
      game.foundPouch=true
      game.emit('cloth',pouch)
      ops.save()
      return false
    }
    ops.aim(desk,'Her desk','See if the two halves still fit','')
    if(!facts.halves){
      if(!ops.offer('halves',desk,'Lay your half next to hers',{height:.4,front:.1,time:1.6,hands:'lay',kneel:.32})) return false
      facts.halves=1
      game.emit('chalk',desk)
      ops.save()
      return false
    }
    // Long enough to see that they do.
    if(ops.elapsed('fit',dt)<2.4) return false
    if(!ops.offer('half',desk,'Take your half back',{height:.4,front:.1})) return false
    facts.halves=2
    game.emit('chalk',desk)
    return true
  },
  leave(ops){ops.save()}
}

const burial={
  place:'That evening',
  from:[-1.9,-4.75,Math.PI,-.42],
  hour:'dusk',
  enter(ops){Object.assign(ops.facts,{dug:0,grave:0,earth:0})},
  update(ops,dt){
    const {facts,game}=ops,n=facts.grave
    ops.aim(grave,n?'':'Behind the house',n>3?'Write their names':'Put their things in the ground','')
    if(facts.dug<3){
      if(!ops.offer('dig'+facts.dug,grave,'Dig',{time:1.5,height:.3,front:.1,reach:2.1,hands:'pull',kneel:0})) return false
      facts.dug++
      game.emit('soil',grave)
      ops.save()
      return false
    }
    if(n<4){
      const label=['Set down Mother’s shoes','Set down Eun-ji’s shoes','Put her half of the chalk in the pouch','Cover them'][n]
      if(ops.active && ops.holding==='earth'){
        facts.earth=Math.max(facts.earth,Math.min(1,ops.held/5))
        if(Math.floor(ops.held/1.2)!==Math.floor((ops.held-dt)/1.2)) game.emit('soil',grave)
      }
      if(!ops.offer(n===3?'earth':'lay'+n,grave,label,{time:n===3?5:.9,height:.3,front:.1,reach:2.1,hands:n===3?'pull':'lay',kneel:.05})) return false
      facts.grave++
      if(n===3) facts.earth=1
      else game.emit(n===2?'chalk':'cloth',grave)
      ops.save()
      return false
    }
    // The chalk touches the board and stays there.
    ops.aim(board,'','Write their names','')
    if(ops.offer('names',board,'Write their names',{time:4.5,height:.5,reach:2.4,front:.2,hands:'write',kneel:.5})) return true
    if(ops.active && ops.holding==='names' && ops.held>=.9 && ops.held-dt<.9){
      facts.touched=1
      game.emit('chalk',board)
    }
    return ops.elapsed('names',dt)>26
  },
  leave(ops){
    ops.facts.grave=5
    ops.save()
  }
}

// The same voice, the same book and the same way of saying his name. The only
// thing he has to do is what the schoolmaster told him not to in prison. The
// house is all there is to hide behind, so he keeps it between himself and
// the lanterns until the man with the book has decided what he found.
const south=point(.4,-19.5),fled=-25
// They take turns round the back, so the safe side of the house keeps moving.
const west=[{x:-4.4,d:6.8,wait:4,yaw:.5},{x:-6,d:4.4,wait:0},{x:-6.3,d:-2.6,wait:0},{x:-5,d:-5.2,wait:3.5,yaw:1.57},{x:-6.3,d:-2.6,wait:0},{x:-6,d:4.4,wait:0}]
const east=[{x:4.4,d:7,wait:15,yaw:-.3},{x:6.6,d:4.6,wait:0},{x:6.6,d:-2.6,wait:0},{x:5,d:-5.2,wait:3.5,yaw:-1.57},{x:6.6,d:-2.6,wait:0},{x:6.6,d:4.6,wait:0}]
const leave=(ops,id,round)=>Object.assign(ops.who(id),{round,leg:0,waypoint:null,waitFrom:null})
const called={
  place:'Before sunrise',
  from:[-1.9,-4.85,Math.PI,-.2],
  hour:'dawn',
  skip(){},
  enter(ops){
    const {facts}=ops,busy=had(ops,'lesson')
    Object.assign(facts,{alarm:0,reply:0,name:0,away:0})
    const lantern={side:-1,calm:true,watch:false,unit:'search',pace:1.7,leg:0,lantern:true,yaw:Math.PI}
    ops.cast('inspector','official',.7,30,{side:0,yaw:Math.PI,pace:2})
    ops.cast('taesik','man',-.5,29.2,{side:0,yaw:Math.PI,name:'Tae-sik',seed:47,activity:'interpreter',pace:2})
    ops.send(ops.who('inspector'),[[.7,12],[.6,6]],2.5)
    ops.send(ops.who('taesik'),[[-.4,12],[-.7,5.4]],2.5)
    ops.cast('search1','enemy',-2.4,28,{...lantern,round:west})
    // One of them stays with the little girl who is writing on the fence.
    ops.cast('search2','enemy',2.6,28.6,{...lantern,round:busy?[{x:-1.9,d:17,wait:90,yaw:-1.57}]:east})
    ops.cast('search3','enemy',south.x,south.d,{...lantern,yaw:0,round:[{...south,wait:200,yaw:0}]})
    if(busy) stand(ops,'sundeok',-2.75,18.3,point(-3.3,18.3),{seated:false})
  },
  resume(ops){ops.stealth=true},
  alarm(ops){ops.talk([say('Soldier')('いたぞ！ 逃がすな！','There he is! Don’t let him go!')],true)},
  update(ops,dt){
    const {facts,game,p}=ops,clerk=ops.who('taesik'),boss=ops.who('inspector')
    const here=!clerk.path?.length && clerk.d<9
    if(ops.tension || facts.away) ops.aim(p.d>-9?point(-.6,-14):point(0,fled-2),'South road',ops.tension?'Run':'Get out of the village',ops.tension?'':'Stay low')
    else ops.aim(null,'','Don’t answer',facts.name?'Keep the house between you and the lanterns':'')
    // The inspector has eyes too.
    if(!ops.tension && p.d>2.4 && distance(p,boss)<13 && canSee(game,boss,p) && ops.elapsed('stared',dt)>.7) raise(ops,ops.who('search1'),'seen')
    // It worked last time.
    if(facts.name && !facts.reply && !facts.away && !ops.tension && ops.offer('here',point(p.x+Math.sin(p.yaw),p.d+Math.cos(p.yaw)),'Say you are here',{reach:3,front:-1})){
      facts.reply=1
      game.deeds.add('answered')
      ops.talk([J('하이—','Here—')],true)
      for(const id of ['search1','search2']) raise(ops,ops.who(id),'seen')
    }
    if(!ops.tension) play(ops,'called',dt,[
      1.2,
      [I('一軒ずつ回れ。名前を呼べ。','House by house. Call the names.'),T('…カン・シュンズイ。','…Kan Shunzui.')],
      ()=>{facts.name=1},
      2.4,
      had(ops,'deadNames')?[T('カン・コウショク。','Kan Koshoku.'),I('返事がないぞ。','Nobody’s answering.'),T('墓におります。','He’s in the graveyard, sir.'),
        I('では、呼んでこい。','Then go and fetch him.'),T('…はい。','…Yes, sir.')]:
      [I('聞こえん。もっと大きく。','I can’t hear you. Louder.'),T('カン・シュンズイ！','Kan Shunzui!')],
      ()=>here,
      ...had(ops,'noticeTorn')?[[I('貼り紙はどうした。','What happened to the notice?'),T('…風です。','…Wind, sir.')]]:[],
      ...had(ops,'lesson')?[[I('あの子供は何をしている。','What’s that child doing?'),T('字を書いています。','Writing, sir.'),
        I('何と書いてある。','Writing what?'),T('…餅です。','…Rice cake, sir.')]]:[],
      ()=>{ops.send(clerk,[[0,3.6],[.9,2.6],[2.5,2.62]],1.7)},
      ()=>!clerk.path?.length,
      // The bowl he washed is the only wet thing in the village.
      1.6,
      [T('…그릇이 젖었네.','…This bowl’s wet.')],
      1.4,
      [I('何かあったか。','Found something?')],
      1.1,
      ()=>{game.emit('slosh',basin);facts.poured=1},
      [T('…雨です。','…Rain, sir.'),
        ...had(ops,'noticeTorn')?[I('風の次は雨か。','First wind. Now rain.')]:[I('雨だと？','Rain?')],
        T('屋根がありませんので。','There’s no roof, sir.')],
      1.5,
      // In Korean, and not loudly.
      [T('…한준서.','…Han Jun-seo.')],
      3.4,
      [T('…없네.','…Not here.')],
      ()=>{
        game.emit('brush',clerk)
        // Everybody goes back the way they came.
        ops.send(clerk,[[.9,2.6],[0,4.6],[-.4,14],[-.4,34]],1.9)
        ops.send(boss,[[.6,14],[.7,34]],1.9)
        leave(ops,'search1',[{x:-4.4,d:7.4,wait:0},{x:-1.6,d:14,wait:0},{x:-1.2,d:36,wait:90,yaw:0}])
        if(!had(ops,'lesson')) leave(ops,'search2',[{x:4.4,d:7.4,wait:0},{x:1.6,d:14,wait:0},{x:1.4,d:36,wait:90,yaw:0}])
      },
      ()=>['search1','search2'].every(id=>ops.who(id).d>9),
      ()=>{
        // The man on the south road comes up past the house to join them.
        leave(ops,'search3',[{x:-1.6,d:-8.4,wait:0},{x:-6.3,d:-3.4,wait:0},{x:-6,d:4.4,wait:0},{x:-4.2,d:7.4,wait:0},{x:-1.2,d:14,wait:0},{x:-.4,d:35,wait:90,yaw:0}])
      },
      ()=>ops.who('search3').d>2,
      ()=>{facts.away=1}
    ])
    return p.d<fled
  }
}

export const ashes={
  version:1,
  sight:15,
  shout:26,
  shotRange:50,
  voices:{'Old man':'oldman',Shopkeeper:'shop','Dol-i':'dol','Sun-deok':'sundeok','Mak-dong':'makdong','Tae-sik':'taesik',
    Inspector:'inspector','Rice seller':'rice','Cloth seller':'cloth',Soldier:ops=>ops.enemies.find(a=>!a.calm)??ops.who('search1')},
  // A lantern finds a man on his feet. Dusk and a low wall hide the rest.
  light(ops,p,a){
    if(a?.lantern && distance(a,p)<5.5) return 1
    return p.crouch>.5?.18:.5
  },
  cast(ops,saved){
    const {game}=ops,seat=(id,x,d,seed,small)=>ops.cast(id,'child',x,d,{seed,small,seated:true,guided:true,still:{x,d,face:lesson,seated:true}})
    ops.cast('oldman','man',-4.55,50.1,{seed:141,elder:true,guided:true,still:{x:-4.55,d:50.1,face:'player'}})
    Object.assign(game.tags.shop,{key:'shop',story:true,guided:true,seed:191,activity:null,...saved?{}:{x:1.95,d:34.2}})
    stand(ops,'shop',1.95,34.2,counter.ledger)
    seat('dol',25.9,26.7,12)
    seat('sundeok',27.2,26.3,23,true)
    seat('makdong',28.3,25.8,31,true)
    ops.cast('rice','man',1.75,32.3,{seed:66,guided:true,still:{x:1.75,d:32.3,face:notices}})
    ops.cast('cloth','woman',1.55,30.5,{seed:58,guided:true,still:{x:1.55,d:30.5,face:notices}})
  },
  beats:{doorstep,shop,notice,schoolyard,untie,home,burial,called}
}

// He couldn't write on the board, and two of the lines stay empty here as well.
setPage(3,({known})=>[['어머니','gone'],['아버지','blank'],['은지','blank'],['미자 아주머니','here'],['문 할아버지','here'],
  ...known.has('salt')?[['민재 어머니','here']]:[]])
