import {distance,point} from './field.js'
import {canSee} from './attention.js'
import {raise} from './sentries.js'
import {cueOf,play} from './cues.js'
import {setPage} from './book.js'
import {basin,bed,board,notices,counter,desk,doorway,grave,knot,left,lesson,pouch,step,table,tally} from './ashesPlaces.js'

// Home, a month late. One way through the village, past every place where
// something happened the day before market day, with the same people doing
// what they can with what is left. He puts off one question for as long as
// Mi-ja lets him. What later chapters can read in game.deeds:
//   doorHung    the old man's door is back on its pins
//   salt        Min-jae's mother gets her salt, on Min-jae's account
//   lesson      Eun-ji's class had its lesson
//   socks       he is carrying Mi-ja's padded socks
//   noticeTorn  the notice with his face on it is gone
const say=name=>(ko,en)=>name+'|'+ko+'|'+en
const J=say('Jun-seo'),W=say('Old man'),Mi=say('Shopkeeper')
const Do=say('Dol-i'),Su=say('Sun-deok'),Ma=say('Mak-dong')
const T=say('Tae-sik'),I=say('Inspector'),R=say('Rice seller'),C=say('Cloth seller')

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
    if(p.d<45) return true
    ops.aim(doorway,'Doorstep',facts.wiped?'Help the old man hang his door':'Go home to your family','')
    if(!facts.wiped){
      if(!near(ops,doorway,8)) return false
      ops.once('door',[W('신 털고 들어와.','Wipe your feet before you come in.'),J('…집이 없는데요.','…There’s no house.'),W('문턱은 있잖나.','There’s still a doorstep.')])
      ops.aim(doorway,'Doorstep','Do as the old man asks','')
      if(!quiet(ops) || !ops.offer('wipe',doorway,'Wipe your feet',{height:.3})) return false
      facts.wiped=1
      game.emit('soil',doorway)
      ops.once('wife',[W('우리 할멈이 흙 묻은 신은 못 봐.','My wife can’t stand muddy shoes.')])
      ops.save()
      return false
    }
    if(!facts.hung){
      if(!play(ops,'wife',dt,[
        1,
        [J('할머니는요?','Where is she?'),W('…불 날 때 안에 있었네.','…She was inside when it burned.')],
        3,
        [W('그쪽 좀 들게. 문이라도 달아 놔야지.','Take that end for me. I can at least hang our door.')]
      ])) return false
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
          ops.talk([W('…됐네. 이제 잠글 수 있겠구먼.','…There. Now I can lock it.'),
            W('자네 집은 안쪽이지.','Your house is further in, isn’t it?'),
            J('네. 동생 깨워 주기로 해서요.','Yes. I promised to wake my sister.'),
            W('…어서 가 보게.','…Hurry along, then.'),
            W('아니. 천천히 가.','No. Take your time.')],true)
          ops.save()
        }else{
          facts.lifts=(facts.lifts??0)+1
          game.emit('wood',doorway)
          if(facts.lifts<3) ops.talk([share>=.8?W('너무 높네.','That’s too high.'):
            W('너무 낮네.','That’s too low.')],true)
        }
      }
      return false
    }
    ops.aim(point(1.7,38),'Mi-ja’s shop','Go home to your family','')
    return !game.queue.length || p.d<47
  },
  leave(ops){ops.facts.raised=0}
}

// Mi-ja has one bowl of soup and one measure of salt, and she talks about
// everything except what he asks. She tells him when there is nothing else left.
const shop={
  enter(ops){ops.facts.shop=0},
  skip(ops){ops.facts.shop=9},
  leave(ops){ops.hands=null},
  update(ops,dt){
    const {facts,game,p}=ops,mi=ops.who('shop')
    if(!facts.met){
      // Two of the answers are lying in the road. She only has to say what he walks past.
      const lies=(id,name,label,sound,said)=>{
        const at=left[id]
        if(facts[id] || p.d<at.d-1.5) return false
        ops.aim(at,name,'Go home to your family','')
        if(ops.offer(id,at,label,{height:.15,front:.1,reach:2.2})){
          facts[id]=1
          game.emit(sound,at)
          ops.talk([said])
          ops.save()
        }
        return true
      }
      if(!lies('can','Tin can','Smell the can','bowl',J('석유 냄새야. …만세 불렀다고.','Kerosene. …Because we marched.')) &&
        !lies('hat','Straw hat','Pick up the hat','straw',J('아버지 삿갓이야. …끌려가셨구나.','Father’s hat. …They took him away.'))) ops.aim(mi,'Mi-ja','Go home to your family','')
      if(!near(ops,mi,5.4)) return false
      facts.met=1
    }
    if(mi.still) mi.still.face='player'
    const spoon=()=>{
      if(!quiet(ops)) return false
      ops.aim(counter.bowl,'Soup','Eat what Mi-ja gives you','')
      if(ops.elapsed('hungry'+cueOf(ops,'shop'),dt)>14) return
      if(!ops.offer('spoon',counter.bowl,'Eat a spoonful',{height:1.05,front:.2,time:.8,hands:'meal'})) return false
      ops.spent=true
      game.emit('ceramic',counter.bowl)
    }
    ops.hands=facts.soup===1?'meal':null
    return play(ops,'shop',dt,[
      [Mi('준서야… 살아 있었구나.','Jun-seo… You’re alive.'),
        J('집에 먼저 가 볼게요.','I have to go home first.'),
        Mi('…국부터 먹고 가. 부탁이야.','…Eat something before you go. Please.')],
      ()=>{
        if(!quiet(ops)) return false
        ops.aim(counter.bowl,'Soup','Eat what Mi-ja gives you','')
        if(!ops.offer('soup',counter.bowl,'Take the bowl',{height:1.05,front:.2})) return false
        facts.soup=1
        game.emit('ceramic',counter.bowl)
        ops.aim(null,'','Ask Mi-ja what happened here','')
      },
      spoon,
      facts.can?[]:[J('마을이 왜 이래요?','What happened to the village?'),
        Mi('만세 부른 마을이라고, 밤에 와서 불을 질렀어.','Because we marched. They came at night and set fire to it.')],
      facts.hat?[]:[J('아버지는요?','Where’s my father?'),
        Mi('끌려가셨어. 걸어서 가시더라. 당신 발로.','They took him away. He was walking, on his own two feet.')],
      [J('어머니는요. 은지는요.','And Mother? And Eun-ji?')],
      1.8,
      [Mi('…국 식는다.','…Your soup’s getting cold.')],
      spoon,
      ()=>{
        facts.soup=2
        game.emit('ceramic',counter.bowl)
      },
      [Mi('민재 어머니가 날마다 소금을 찾아. 민재가 사 온댔다고.','Min-jae’s mother asks for salt every day. She says Min-jae is bringing it.'),
        Mi('민재는 같이 안 왔니?','Didn’t Min-jae come with you?'),
        J('…네.','…No.')],
      1,
      ()=>{
        if(!quiet(ops) && !ops.active) return false
        // What Min-jae went to market for. It takes three syllables.
        ops.aim(counter.ledger,'Ledger','Buy the salt Min-jae promised his mother, or say nothing','')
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
        if(time>1 && time<3) ops.chat('credit',[Mi('외상도 돼. 이름만 달아 놓으면.','You can pay later. Just write down a name.')])
        facts.signed=0
        return time>10 || !near(ops,counter.ledger,5)
      },
      facts.bill?[J('두 되요. 민재가 사는 거예요.','Two measures. Min-jae is buying them.'),
        Mi('…그래. 민재가 샀다고 할게.','…All right. I’ll tell her Min-jae bought them.')]:[],
      .6,
      ()=>{ops.aim(null,'','Hear Mi-ja out','')},
      [Mi('지금도 저녁마다 와. 넌 여기 있으면 안 돼.','They still come every evening. You can’t stay here.'),
        Mi('북쪽에 강을 건네주는 사람이 있어.','There’s a man up north who takes people over the river.'),
        Mi('휘파람으로 찾아. 짧게 두 번, 길게 한 번. 해 봐.','Find him by his whistle. Two short, one long. Try it.')],
      // The signal that gets him over the river. She makes him prove he has it.
      ()=>{
        if(!quiet(ops) && !ops.active) return false
        ops.aim(mi,'Two short, one long','Learn the ferryman’s whistle','')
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
      facts.pips===2?.8:.1,
      [Mi('그 사람 만나거든 이것 좀 전해 줘.','If you find him, take him these.')],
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
        return ops.elapsed('socks',dt)>10 || !near(ops,counter.socks,5)
      },
      facts.took?[Mi('강가는 추워. 발 큰 놈 신으라고 해.','It’s cold by that river. They’re for somebody with big feet.')]:
      [Mi('…그래. 짐 되지.','…No. They’d only weigh you down.')],
      .4,
      ()=>{ops.aim(mi,'Mi-ja','Ask about your mother and Eun-ji','')},
      [J('아주머니. 어머니랑 은지는요.','Mi-ja. Where are my mother and Eun-ji?')],
      2.4,
      [Mi('…둘 다 집에 있었어. 못 나왔어.','…They were both in the house. They never got out.')],
      ()=>{ops.aim(null,'','Hear Mi-ja out','')},
      3.2,
      [Mi('학교 애들은 아직 몰라. 뒤뜰에서 은지를 기다려.','Eun-ji’s class doesn’t know. They’re waiting for her behind the school.'),
        Mi('난 차마 말을 못 했어. …네가 좀 해 줘.','I couldn’t tell them. …Will you do it?')]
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
      ops.aim(notices,'Notice board','Tell the children Eun-ji isn’t coming','')
      return false
    }
    return play(ops,'notice',dt,[
      [C('준서구나. 이거 뭐라고 써 있니?','Jun-seo. What does this say?'),
        R('글 읽는 사람은 다 잡혀갔어.','They’ve arrested everybody who can read.'),
        ...game.invited.has('cloth')?[C('네가 일찍 가라고 해서, 우리 식구는 살았다.','You told me to go home early. My family is alive because of you.')]:[]],
      ()=>{
        if(!quiet(ops)) return false
        ops.aim(notices,'Notice','Read it to them','')
        if(!ops.offer('read',notices,'Read the notice',{reach:2.4,height:1.3,front:.3})) return false
        game.emit('paper',notices)
        ops.aim(null,'','Tell them what it says','')
      },
      1.8,
      [J('…제 이름이에요. 저를 찾아요.','…It’s my name. They’re looking for me.')],
      1.4,
      [J('숨겨 주는 집은 또 태운대요.','They’ll burn any house that hides me.')],
      1.4,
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
      [C('준서야. 우리 까막눈이다.','Jun-seo. None of us can read.'),
        R('누가 물어도. 한 글자도 못 읽어.','Whoever asks, we can’t read a word of it.')]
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
      ops.aim(seat,'Behind the school','Tell the children Eun-ji isn’t coming','')
      return false
    }
    facts.late=1
    return play(ops,'class',dt,[
      [Ma('지각이에요.','You’re late.'),J('…미안.','…Sorry.'),
        Su('선생님은요?','Where’s Teacher?')],
      2.6,
      // The oldest of them has understood, and does it for him.
      [Do('…오늘은 준서 형이 대신 한대.','…Jun-seo is teaching us today instead.'),
        J('…응. 어디까지 했어?','…Yes. Where did you get to?'),
        Do('…동그라미요. 동그라미 할 차례예요.','…The round letter. That one is next.')],
      ()=>{
        if(!quiet(ops)) return false
        ops.aim(lesson,'Wall','Teach Eun-ji’s class, or tell them she isn’t coming','')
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
        if(ops.offer('dismiss',ops.who('dol'),'Tell them she isn’t coming',{height:.6,front:.6})) facts.taught=2
        return facts.taught===2 || ops.elapsed('blank',dt)>30 || !near(ops,seat,9) && !!(facts.taught=2)
      },
      facts.taught===1?[Ma('떡인데요.','That’s a rice cake.'),
        J('…은지 이름이 이 글자로 시작해.','…Eun-ji’s name starts with this letter.')]:
      [J('…은지는 이제 못 와.','…Eun-ji can’t come any more.'),Su('내일은요?','What about tomorrow?')],
      ...facts.taught===1?[2,
        [Su('숙제는요?','What’s our homework?'),J('…이름 쓰기.','…Write your name.'),
          Su('저 벌써 쓸 줄 아는데. 어디다 써요?','I can already write mine. Where should I write it?'),J('아무 데나. 많이.','Anywhere. As often as you can.')]]:[2.4],
      ...facts.taught===1?[]:[[Do('…가자, 순덕아. 집에 가자.','…Come on, Sun-deok. Let’s go home.')]],
      ...had(ops,'kite')?[[Do('형. 연은 안 탔어요. 더 높이 띄웠어요.','Jun-seo. My kite didn’t burn. I fly it higher now.'),
        Do('지붕이 없으니까 아버지가 못 찾으실까 봐.','There’s no roof any more. Father might not find our house.')]]:[]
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
    ops.aim(p.x>11?point(9.4,17.8):knot,p.x>11?'Barley field':'Father’s knot',n||near(ops,knot,4)?'Untie Father’s knot':'Go home',n===0 && ops.said('tight')?'It was pulled tight toward you. Go the other way':'')
    if(near(ops,knot,4.2)) ops.chat('shut',[J('불난 뒤에 아버지가 묶으셨어.','Father tied it shut, after the fire.')])
    if(!quiet(ops)) return false
    if(n===0){
      const from=ops.active && ops.holding==='slack'?ops.slack??=distance(p,knot):ops.slack=null
      if(ops.offer('slack',knot,'Work the last turn loose',{time:3.6,reach:3.1,front:.2,hands:'fence'}) || from && input.forward<0 && ops.held>.06){
        ops.spent=true
        game.emit('wood',knot)
        facts.tight=(facts.tight??0)+1
        ops.facts.said.tight=1
        if(facts.tight<3) ops.talk([facts.tight>1?J('두 번 감고, 한 번은 네 쪽으로… 거꾸로.','Twice around, then once toward you… So, backwards.'):J('…당기니까 더 조이네.','…Pulling only makes it tighter.')],true)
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
      ops.aim(step,'Home',near(ops,step,5)?'Take off your shoes':'Go home','')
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
      ops.talk([J('…서른하나. 내가 설거지 안 한 날이야.','…Thirty-one. One for every day I didn’t do the dishes.'),J('밥그릇 하나 씻는 게 뭐 그렇게…','It’s only a bowl. Why couldn’t I just…')])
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
      ops.aim(tally,'Chalk marks','Rub out one mark','')
      if(!ops.offer('rub',tally,'Rub one out',{reach:1.9,height:.5,front:.2,time:.7,kneel:.3,hands:'lay'})) return false
      facts.rubbed=1
      game.emit('cloth',tally)
      ops.save()
      return false
    }
    // The one thing she asked him for.
    if(!facts.woke){
      ops.aim(bed,'Her corner','Wake Eun-ji, as you promised','')
      if(!ops.offer('wake',bed,'Wake her',{height:.2,front:.1,reach:2.1,time:1.6,hands:'lay',kneel:.12})) return false
      facts.woke=1
      game.emit('breath')
      ops.save()
      return false
    }
    if(!facts.late1){
      ops.aim(null,'','Wake Eun-ji, as you promised','')
      if(!play(ops,'wake',dt,[.8,[J('은지야. 일어나.','Eun-ji. Wake up.')],4,[J('…해 떴어.','…The sun’s up.')],2.4])) return false // voice: quiet
      facts.late1=1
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
    ops.aim(grave,n?'':'Behind the house',n>3?'Write their names':'Bury what they left behind','')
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
    if(facts.touched && ops.said('later')) return ops.elapsed('later',dt)>3 && quiet(ops)
    if(ops.offer('names',board,'Write their names',{time:4.5,height:.5,reach:2.4,front:.2,hands:'write',kneel:.5})){
      ops.once('later',[J('…못 쓰겠어. 다음에 쓸게.','…I can’t write it. Next time.')]) // voice: quiet
      return false
    }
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
  // Along the wall he is hiding behind, to the corner they will come round.
  from:[-1.9,-4.85,-1.2,-.03],
  hour:'dawn',
  skip(){},
  enter(ops){
    const {facts}=ops,busy=had(ops,'lesson')
    Object.assign(facts,{alarm:0,name:0,away:0})
    const lantern={side:-1,calm:true,watch:false,unit:'search',pace:1.7,leg:0,lantern:true,yaw:Math.PI}
    ops.cast('inspector','official',.7,30,{side:0,yaw:Math.PI,pace:2})
    ops.cast('taesik','man',-.5,29.2,{side:0,yaw:Math.PI,name:'Tae-sik',seed:47,activity:'interpreter',pace:2})
    ops.send(ops.who('inspector'),[[.7,12],[.6,6]],2.5)
    ops.send(ops.who('taesik'),[[-.4,12],[-.7,5.4]],2.5)
    ops.cast('search1','enemy',-2.4,28,{...lantern,round:west})
    // One of them stays with the little girl who is writing on the fence.
    ops.cast('search2','enemy',2.6,28.6,{...lantern,round:busy?[{x:-1.9,d:17,wait:90,yaw:-1.57}]:east})
    // He has the road behind him to mind, and hardly ever his back.
    ops.cast('search3','enemy',south.x,south.d,{...lantern,round:[[Math.PI,9],[1.75,4],[Math.PI,8],[-1.75,4]].map(([yaw,wait])=>({...south,yaw,wait}))})
    if(busy) stand(ops,'sundeok',-2.75,18.3,point(-3.3,18.3),{seated:false})
  },
  resume(ops){ops.stealth=true},
  alarm(ops){ops.talk([say('Soldier')('足跡だ！ 家の裏にいるぞ！','Footprints! He’s behind the house!')],true)},
  update(ops,dt){
    const {facts,game,p}=ops,clerk=ops.who('taesik'),boss=ops.who('inspector')
    const here=!clerk.path?.length && clerk.d<9
    if(ops.tension || facts.away) ops.aim(p.d>-9?point(-.6,-14):point(0,fled-2),'South road',ops.tension?'Run':'Go north, to the man at the river',ops.tension?'':'Stay low')
    else ops.aim(null,'','Don’t answer when they call your name',facts.name?'Keep the house between you and the lanterns':'')
    // The inspector has eyes too.
    if(!ops.tension && p.d>2.4 && distance(p,boss)<13 && canSee(game,boss,p) && ops.elapsed('stared',dt)>.7) raise(ops,ops.who('search1'),'seen')
    if(!ops.tension) play(ops,'called',dt,[
      1.2,
      [I('一軒ずつ回れ。名前を呼べ。','House by house. Call the names.'),T('…カン・シュンズイ。','…Kan Shunzui.')],
      ()=>{facts.name=1},
      2.4,
      [I('聞こえん。もっと大きく。','I can’t hear you. Louder.'),T('カン・シュンズイ！','Kan Shunzui!')],
      ...had(ops,'deadNames')?[1.2,[I('一緒に名前を書いた年寄りは。','And the old man whose name he wrote?'),T('…墓におります。','…He’s in the graveyard, sir.')]]:[],
      ()=>here,
      ...had(ops,'noticeTorn')?[[I('貼り紙はどうした。','What happened to the notice?'),T('…風です。','…Wind, sir.')]]:[],
      ...had(ops,'lesson')?[[I('あの子供は何をしている。','What’s that child doing?'),T('…自分の名前を書いています。','…She’s writing her own name, sir.')]]:[],
      ()=>{ops.send(clerk,[[0,3.6],[.9,2.6],[2.5,2.62]],1.7)},
      ()=>!clerk.path?.length,
      // The bowl he washed is the only wet thing in the village.
      1.6,
      [T('…그릇이 젖었네.','…This bowl’s wet.')],
      1.4,
      [I('何かあったか。','Found something?')],
      1.1,
      ()=>{game.emit('slosh',basin);facts.poured=1},
      [T('…雨です。','…Rain, sir.'),T('屋根がありませんので。','There’s no roof, sir.')],
      1.5,
      // In Korean, and not loudly.
      [T('…한준서.','…Han Jun-seo.')], // voice: quiet
      3,
      [T('…여기 있으면 너도 죽어. 강을 건너.','…If you stay, you’ll die too. Go across the river.')], // voice: quiet
      1.8,
      [T('ここにはいません。','He’s not here, sir.')],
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
      ()=>{facts.away=1},
      1.4,
      [J('어머니, 은지야. 다녀올게요.','Mother. Eun-ji. I’ll come back.')] // voice: quiet
    ])
    return p.d<fled
  }
}

export const ashes={
  version:2,
  sight:27,
  shout:26,
  shotRange:50,
  voices:{'Old man':'oldman',Shopkeeper:'shop','Dol-i':'dol','Sun-deok':'sundeok','Mak-dong':'makdong','Tae-sik':'taesik',
    Inspector:'inspector','Rice seller':'rice','Cloth seller':'cloth',Soldier:ops=>ops.enemies.find(a=>!a.calm)??ops.who('search1')},
  // It is getting light. Whoever they can see, they see, and only a man on his
  // belly in the ash is a little harder to make out.
  light(ops,p,a){
    if(a?.lantern && distance(a,p)<5.5) return 1
    return p.crouch>.5?.45:.8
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
