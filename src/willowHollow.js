import {arrive} from './arrivals.js'
import {clamp,distance,point} from './field.js'
import {crawlSpace,places} from './settlement.js'
import {raise} from './sentries.js'
import {carry,deed,has,idle,light,only,rest,say,settleAs,unload,walk,went,whereabouts,within} from './willowCast.js'

// The village half of the last chapter: finding whoever the paper forgot,
// getting an old woman to leave a clean kitchen, lying still under a floor,
// a man with a notebook, a school with its door barred, and a mother.
const {J,S,N,K,O,T,R,B,W,Y,A,P,Q,U,C,H,X,Z,I}=say
const pit=places.ladder

const descend={
  enter(ops){
    ops.talk([
      S('개 짖는 소리가 안 나는구나.','I don’t hear any dogs barking.'),
      ...ops.who('namil')?[N('밥때라 그렇죠. 개도 밥은 먹어야죠.','It’s mealtime. Dogs eat too.'),
        S('남일아. 한번 불어 봐라.','Nam-il. Give them the whistle.')]:
        [J('비가 와서 그럴 거예요.','It’s the rain.'),S('비 온다고 개가 안 짖든?','Since when does a dog mind rain?')]
    ])
  },
  update(ops,dt){
    const {facts,p}=ops,him=ops.who('namil')
    ops.aim(places.list,'Willow Hollow','See who is still in the village',p.d<-18?'WASD to walk. The others come with you':'')
    // Two short, one long. Nobody whistles back.
    if(him && !facts.whistled && idle(ops)){
      const t=ops.elapsed('whistle',dt)
      for(const at of [.2,.55,.9]) if(t>=at && t-dt<at) ops.game.emit(at<.9?'signal':'whistle',him)
      if(t>2.6){
        facts.whistled=1
        ops.talk([N('…귀가 먹었나.','…Maybe they’ve gone deaf.'),
          N('야, 내가 맡긴 편지. 안 젖었지?','Hey. That letter I gave you. Still dry?'),
          J('한 번도 안 꺼냈어요.','I never took it out.'),
          N('…어머니, 맞게 썼냐. 받침 같은 거.','…Did I spell “Mother” right? The hard bits?'),
          J('어머니엔 받침이 없어요.','There aren’t any hard bits in “Mother.”'),
          N('어쩐지 빨리 끝나더라.','I thought it went quickly.')])
      }
    }
    if(!facts.list){
      if(ops.offer('list',places.list,'Read the paper',{height:1.6,reach:2.2})){
        facts.list=1
        ops.game.emit('paper')
        ops.talk([J('버들골. 스물세 집.','Willow Hollow. Twenty-three houses.'),
          J('…세 집 빼고 다 줄을 그었어요.','…They’ve crossed off all but three.'),
          S('어디어디냐.','Which three?'),
          J('오만수네. 윤씨네. 학교.','Oh Man-su’s. The Yuns’. The school.'),
          ...only(ops,'deokjae',K('우리 누나가 맨 위네.','My sister’s at the top.')),
          S('떼어 와라. 우리도 그 순서로 간다.','Bring it. We’ll go in the same order.'),
          J('…글씨 참 예쁘게 쓴다.','…He always had nice handwriting.')],true)
      }
      return false
    }
    if(!idle(ops)) return false
    if(!facts.split){
      facts.split=1
      ops.game.emit('paper')
      const n=ops.squad.length
      ops.talk([S(['하나.','하나, 둘.','하나, 둘, 셋.','하나, 둘, 셋, 넷.'][n]??'하나, 둘, 셋, 넷, 다섯.',['One.','One, two.','One, two, three.','One, two, three, four.'][n]??'One, two, three, four, five.'),
        J('왜 맨날 자기는 빼고 세세요?','Why do you always leave yourself out?'),
        S('세는 사람은 안 센다.','The one counting doesn’t count.'),
        ...only(ops,'namil',N('난 물가로 돌아간다. 줄이라도 매 놔야지.','I’ll go round by the water. Somebody has to get a rope across.'))])
      walk(ops,'namil',[[-9,-9],[-24,-2],[-27,30],[-27,70],[-25,118],[-12,139],[-4.8,137]],4.6,{errand:true})
      return false
    }
    return idle(ops)
  },
  skip(ops){
    Object.assign(ops.facts,{whistled:1,list:1,split:1})
    rest(ops,'namil',-4.8,137,{yaw:Math.PI})
  }
}

// Somebody is under all this. They stop knocking when they hear boots run.
const listen={
  enter(ops){
    ops.stay(ops.who('mentor'),-1.8,1.6,0)
    ops.talk([S('부르지 마라. 군인도 부르면서 다닌다.','Don’t call out. Soldiers call out too.'),S('가만히 서서 들어 봐라.','Stand still and listen.')])
  },
  update(ops,dt){
    const {facts,p,game}=ops,near=distance(p,pit)
    const label=facts.lid?'':'Find whoever is left at Man-su’s house'
    if(!facts.lid){
      const long=ops.elapsed('listen',p.d>2?dt:0)
      // The rain on a cooking pot sounds like a hand on a lid, from far enough.
      const sound=near<13 || long>24?pit:places.knocks[0]
      if(p.sprint>.4 && near<15){
        if(!(facts.hush>0) && facts.heard) ops.notice('The knocking stopped')
        facts.hush=4.5
      }
      facts.hush=Math.max(0,(facts.hush??0)-dt)
      facts.still=p.speed<.5?(facts.still??0)+dt:0
      const t=ops.elapsed('knock',facts.hush?0:dt)
      if(t>2.9 && p.d>1){
        facts.time.knock=0
        const clear=facts.still>.7
        game.emit('knock',sound)
        if(clear){
          facts.heard=1
          ops.notice((sound===pit?'Two dull knocks, ':'Something taps on iron, ')+whereabouts(p,sound))
        }
      }
      ops.aim(long>30 || near<4?pit:p.d<2?point(-1.5,8):null,near<4?'':'The carter’s yard',label,
        facts.hush?'They heard you run. Wait':'Stand still to hear better')
      if(within(ops,places.knocks[0],3)) ops.chat('pot',J('…솥이네.','…It’s only a pot.'))
      if(long>9 && has(ops,'deokjae')) ops.chat('sis',[K('누나!','Sis!'),J('쉿.','Shh.'),K('…누나.','…Sis.')])
      if(ops.offer('lid',pit,'Lift the straw',{time:1.1,reach:2.3,height:.5,hands:'bury'})){
        facts.lid=1
        facts.climb=0
        game.emit('wood',pit)
        ops.save()
      }
      return false
    }
    ops.aim(pit,'','Get them out of the pit','')
    const woman=ops.who('bokrye'),boy=ops.who('makdong')
    if(facts.climb<1){
      facts.climb=Math.min(1,facts.climb+dt/1.6)
      for(const [i,a] of [woman,boy].entries()) a.lift=-1.7*(1-clamp(facts.climb*1.4-i*.4,0,1))
      if(facts.climb===1){
        for(const a of [woman,boy]) a.lift=0
        rest(ops,'bokrye',-7.2,16.7,{face:'player'})
        rest(ops,'makdong',-6.9,17.8,{face:'player'})
      }
      if(ops.once('lid')) ops.talk(reunion(ops))
      return false
    }
    if(!idle(ops)) return false
    if(ops.once('rice',[
      B('엉덩이 시려요.','My bottom’s frozen.'),
      R('쌀가마 깔고 앉으랬지.','I told you to sit on the rice.'),
      J('쌀이요?','Rice?'),
      R('두 섬. 댁들 거요. 그 휘파람이 맡기고 갔잖아.','Two sacks. Yours. That whistler of yours left it with me.'),
      J('다른 집은요?','Where’s everybody else?'),
      R('그저께 다 건넜지. 난 이걸 업고 못 건너서.','They all crossed the river two days ago. I couldn’t cross with this on my back.'),
      J('저놈들이 그거 찾으러 온 건데요.','That rice is what the soldiers came for.'),
      R('그러니까 안 줬지.','Well, they didn’t get it.')])) return false
    if(ops.once('grandma',[
      B('할머니가 안 간대요. 그래서 엄마도 안 간대요. 그래서 나만 왔어요.','Grandma won’t leave. So Mama won’t leave. So I came by myself.')])) return false
    return true
  },
  leave(ops){
    ops.release(ops.who('mentor'))
    for(const name of ['bokrye','makdong']) Object.assign(ops.who(name),{still:null}),ops.join(name)
  },
  skip(ops){
    Object.assign(ops.facts,{lid:1,climb:1})
    for(const [i,name] of ['bokrye','makdong'].entries()) Object.assign(ops.who(name),{lift:0,x:1+i,d:19.5+i,still:null}),ops.join(name)
  }
}
// What Man-su's wife is told depends on who came back from the road.
function reunion(ops){
  const {manSu,deokJae}=went(ops)
  const first=R('문 닫아요. 김치 쉬어요.','Shut that lid. The kimchi will turn.')
  if(!ops.game.raid) return [first,J('…만수 형 댁이죠? 나오세요.','…This is Man-su’s house, isn’t it? Come out.'),R('그 양반은 왜 안 오고 총각이 와?','Why did my husband send you and not come himself?'),J('강에서 수레 봐요.','He’s with the cart, at the river.')]
  if(deokJae==='home') return manSu==='home'?
    [first,K('누나!','Sis!'),R('…이 웬수. 신발 어쨌어.','…You pest. Where are your shoes?'),K('수레에. 매형이 끌고 강으로 갔어.','On the cart. Man-su took it to the river.'),
      R('마누라는 구덩이에 두고?','And left his wife down in a hole?')]:
    [first,K('누나… 매형이…','Sis… Man-su, he…'),R('신발부터 신어. 발 시리다.','Put your shoes on. Your feet are cold.'),K('누나.','Sis.'),R('들었어.','I heard you.')]
  if(manSu==='home') return [first,R('덕재는요? 데리고 온댔는데.','Where’s Deok-jae? He said he’d bring him home.'),
    J('…만수 형은 강에 있어요.','…Man-su’s at the river.'),R('덕재는 물었어요.','I asked about Deok-jae.'),J('…쌀은 제가 들게요.','…I’ll carry the rice.')]
  return [first,R('둘은 뒤에 오지요?','The other two are behind you?'),J('…쌀은 제가 들게요.','…I’ll carry the rice.'),R('…그래요. 무거워요.','…All right. It’s heavy.')]
}

// She will not have thieves say she keeps a dirty kitchen.
const dishes={
  enter(ops){
    ops.facts.bowls=0
  },
  update(ops,dt){
    const {facts,p,game}=ops,her=ops.who('granny')
    const there=distance(p,her)
    ops.aim(facts.bowls<3?there<6?places.basin:places.grannyDoor:her,facts.bowls<3?'The kitchen':'Old Mrs Yun','Get the Yuns out of the house',
      facts.asked && facts.bowls<3?'Or pick her up and be shouted at':'')
    if(!facts.quarrel && there<11){
      facts.quarrel=1
      ops.talk([W('어머님, 제발요. 업히세요.','Mother, please. Get on my back.'),
        Y('네 허리로? 둘 다 못 가지.','With your back? Then neither of us gets there.'),
        Y('먼저들 가. 설거지해 놓고 가마.','You go on. I’ll come when the dishes are done.')])
    }
    if(there<4.2 && !facts.asked && idle(ops)){
      facts.asked=1
      for(const name of ['bokrye','makdong']) ops.leave(name)
      rest(ops,'bokrye',8.7,29.6,{face:her})
      rest(ops,'makdong',9.8,29.2,{face:her})
      ops.talk([J('할머니, 지금 가셔야 돼요.','Grandmother, we have to go now.'),
        Y('또 왔네. 또 굶은 얼굴이야.','You again. And you haven’t eaten again.'),
        J('할머니도요.','Neither have you.'),
        Y('…그럼 그릇이나 하나 씻어.','…Then you can wash a bowl.'),
        J('…지금요?','…Now?'),
        Y('도둑이 들어도 부엌 더럽단 소린 못 듣는다.','I won’t have thieves saying I keep a dirty kitchen.')])
    }
    if(facts.asked && !facts.taken){
      if(facts.bowls<3 && ops.offer('bowl'+facts.bowls,places.basin,['Wash her bowls','Wash the next one','Dry the last one'][facts.bowls],{time:1.5,reach:2,height:.5,hands:'meal'})){
        facts.bowls++
        game.emit('ceramic',places.basin)
        ops.talk([
          [B('아저씨 설거지 잘하네.','You’re good at that, mister.'),J('…밀린 게 있어서.','…I’ve got some to catch up on.')],
          [S('준서야! 뭐 하냐!','Jun-seo! What are you doing in there?'),J('설거지요!','The dishes!'),S('…그래.','…Right.')],
          [Y('엎어 놔라. 그래야 마르지.','Upside down. Or they won’t dry.'),Y('됐다. 등 대라.','There. Now give me your back.')]
        ][facts.bowls-1])
        if(facts.bowls===3) ops.save()
      }
      if(facts.bowls<3 && idle(ops) && ops.offer('grab',her,'Just pick her up',{time:.5,cost:1.2,height:.7,hands:'assist'})){
        // It works. The whole valley hears it.
        facts.loud=1
        facts.taken=1
        carry(ops,'granny')
        game.emit('ceramic',places.basin)
        ops.talk([Y('내려놔! 내 부엌이야!','Put me down! This is my kitchen!')],true)
      }
      if(facts.bowls===3 && ops.offer('back',her,'Take her on your back',{time:.7,height:.7,hands:'assist'})){
        facts.taken=1
        carry(ops,'granny')
      }
      if(facts.taken){
        ops.save()
        for(const name of ['bokrye','makdong','makmother']) Object.assign(ops.who(name),{still:null}),ops.join(name)
        ops.talk([...has(ops,'deokjae')?[K('총은 제가 들게요.','I’ll take your rifle.'),J('쏘지 마.','Don’t fire it.'),K('…한 번도요?','…Not even once?')]:
          [S('총은 이리 다오. 그 손으론 못 쏜다.','Give me the rifle. You can’t shoot with her on your back.')]])
      }
      return false
    }
    if(!facts.taken) return false
    // Her door, his father's knot.
    if(!facts.tied){
      const out=point(6.8,27.8)
      ops.aim(out,'Her door','Tie the door shut behind her','')
      if(p.x<8 && ops.offer('knot',places.grannyDoor,'Tie the door for her',{time:1.4,reach:1.9,hands:'fence'}) || p.x<1.5){
        facts.tied=p.x<1.5?-1:1
        if(facts.tied>0){
          game.emit('wood',places.grannyDoor)
          ops.talk([J('두 번 감고… 한 번은 내 쪽으로.','Twice around… then once toward me.'),Y('네가 봄에 묶은 대문. 여태 안 열린다.','That gate you tied in spring. It hasn’t opened since.'),J('…제가 와서 풀게요.','…I’ll come back and undo it.')])
        }
      }else if(p.x<8) ops.chat('wind',Y('문 묶어라. 바람 들면 장판 운다.','Tie the door. The wind gets in under the floor mats.'))
      return false
    }
    return idle(ops) || ops.elapsed('go',dt)>5
  },
  skip(ops){
    Object.assign(ops.facts,{bowls:3,quarrel:1,asked:1,taken:1,tied:1})
    ops.join('makmother')
    ops.who('makmother').still=null
    carry(ops,'granny')
  }
}

// Under the grain store. The one thing that will give them away is a child.
const entry=places.crawl
// Where each of them sits under the floor, and which way they look.
const seats={bokrye:[-9.2,52.4,2.6],makdong:[-10.4,52.6,2.95],makmother:[-9.1,50.2,-2.5],granny:[-10.6,51.2,3.5]}
const boots={
  enter(ops){
    const {facts}=ops,quick=facts.loud
    ops.talk([S('북쪽이다. 다섯. 되돌아온다.','North. Five of them, coming back.'),S('창고 밑으로 들어가. 나는 담 뒤에 있으마.','Get them under the grain store. I’ll be behind the wall.')],true)
    ops.game.emit('signal',point(0,70))
    // They come down from the school end, where they have been the whole time.
    const spots=arrive(ops.game,[[0,78],[1.4,79],[-1.2,80],[.6,81.6]].map(([x,d])=>point(x,d)),{min:34})
    const men=ops.section('patrol',spots.map(({x,d})=>[x,d]),{calm:true,officer:0})
    ops.game.tags.sergeant=Object.assign(men[0],{key:'sergeant',story:true})
    Object.assign(men[3],{lantern:true})
    const last=ops.who('taesik')
    Object.assign(last,arrive(ops.game,[point(-.4,83)],{min:34})[0],{hidden:false})
    // They stop at the well by the school before they come on.
    for(const [i,a] of [...men,last].entries()){
      a.round=[{x:1.6-i*.5,d:71+i*1.1,wait:quick?0:13},{x:.4-i*.3,d:64+i*1.3,wait:quick?0:3},{x:-5.4,d:60+i*1.2},{x:-5.8+(i%2),d:50+i*1.1,wait:60}]
      a.pace=quick?2.9:1.8
      a.wary=!!quick
    }
    ops.stay(ops.who('mentor'),-14.9,36,0)
    if(has(ops,'deokjae')) ops.stay(ops.who('deokjae'),-13.4,35.4,0)
    facts.noise=0
  },
  resume(ops){
    ops.stealth=true
    ops.game.unseenBy=()=>crawlSpace(ops.p) && ops.p.crouch>.4
  },
  update(ops,dt,input){
    const {facts,p,game}=ops,girl=ops.who('child'),him=ops.who('taesik')
    const men=ops.every('patrol').filter(a=>a.hp && !a.fled)
    if(ops.tension) return caught(ops,dt)
    if(!facts.under){
      ops.aim(within(ops,entry,1.6)||crawlSpace(p)?places.hollow:entry,'Grain store','Hide them under the grain store',within(ops,entry,4)?'C to crouch':'They are slow. Go ahead and they will follow')
      if(crawlSpace(p) && p.d>47){
        facts.under=1
        if(facts.back) unload(ops,...seats.granny)
        for(const [name,at] of Object.entries(seats)){
          ops.leave(name)
          Object.assign(ops.who(name),{still:{x:at[0],d:at[1],yaw:at[2],seated:true},path:null,speed:3.4})
        }
        ops.talk([B('누가 있어요.','There’s somebody in here.'),J('…괜찮아. 우리도 숨으러 왔어.','…It’s all right. We’re hiding too.')])
        ops.save()
      }
      return false
    }
    const seat=point(-12,51.7)
    const search=facts.search??0
    if(!search){
      ops.aim(seat,'The girl','Keep the children quiet','Stay low')
      // Everybody is in. The soldiers may come and look.
      const settled=Object.keys(seats).every(name=>crawlSpace(ops.who(name)))
      for(const a of [...men,him]) if(settled && a.round) Object.assign(a,{round:null,staged:true})
      const spots=[[-10.4,43.9],[-8,43.6],[-6.2,47.6],[-9.4,42.8],[-11.6,43.2]]
      if(settled && !facts.sent){
        facts.sent=1
        for(const [i,a] of [...men,him].entries()) walk(ops,a.key??(a.key='patrol'+i,game.tags[a.key]=a,a.key),[[-5.6,56],[-5.4,46.5],spots[i]],2.4)
      }
      if(facts.sent && men.every(a=>!a.path) && !him.path){
        facts.search=1
        facts.time.search=0
        ops.talk([X('ここは線が引いてあります。','This one’s crossed off already.'),Z('床下は見たのか。','Did you look under the floor?'),
          X('…狭いですよ。','…It’s a tight fit.'),Z('通訳。お前が見ろ。','Interpreter. You look.')],true)
      }
      return false
    }
    if(search<3){
      // Her hand is the only thing he can do anything about.
      const t=ops.elapsed('search',dt),holding=ops.holding==='hand'
      ops.aim(girl,'The girl','Hold her hand until they go',holding?'Keep holding':'Hold E. She is about to make a sound')
      ops.offer('hand',girl,'Hold her hand',{time:99,reach:2.4,front:-.2,height:.6,hands:'company'})
      facts.noise=clamp((facts.noise??0)+dt*(holding?-.4:t>1.2?.2:0),0,1.02)
      him.notice=facts.noise
      if(facts.noise>.5) ops.chat('breath',B('…아저씨, 얘 숨소리.','…Mister. They’ll hear her breathing.'))
      if(facts.noise>1){
        facts.found=1
        ops.talk([Z('…今のは何だ。','…What was that?')],true)
        for(const a of men) Object.assign(a,{staged:false}),raise(ops,a,'heard',p)
        return false
      }
      if(search===1 && idle(ops)){
        facts.search=2
        facts.time.look=0
        walk(ops,'taesik',[[-11,45.2]],1.4)
      }
      if(search===2 && !him.path){
        him.still={x:-11,d:45.2,face:'player',seated:true}
        // The lantern is down on the ground in front of him. It lights them,
        // and it lights his face.
        light(ops,'hatch')
        ops.prop('hatch','lantern',-10.45,45.75)
        const look=ops.elapsed('look',dt)
        // He sees them. All of them, one after the other.
        if(look>3.4 && ops.once('rats',[T('…鼠だけです。','…Only rats.'),Z('次は学校だ。帳簿ごと焼け。','The school next. Burn it, books and all.'),
          T('靴紐が。すぐ行きます。','My bootlace. I’ll catch up.')])){
          him.still.seated=false
        }
        if(ops.said('rats') && idle(ops)){
          facts.search=3
          facts.burns.hatch=0
          ops.unprop('hatch')
          for(const [i,a] of men.entries()) walk(ops,a.key,[[-5.6,46],[-5.4,58],[.6,65],[2,92],[26,97+i*1.3],[66,100+i]],2.9)
          him.still={x:-5.2,d:48.6,yaw:0}
          ops.save()
        }
      }
      return false
    }
    ops.aim(girl,'The girl','Show her how to say “I’m here”','')
    if(!facts.whose && men.every(a=>a.d>58)){
      facts.whose=1
      ops.talk([B('쥐래요, 우리 보고.','He called us rats.'),R('누구야, 저 사람.','Who was that?'),J('…아는 사람이요.','…Somebody I know.'),
        J('이름이 뭐야?','What’s your name?'),C('…','…'),
        R('지난달에 이사 온 집 애야. 말을 안 해.','They only moved in last month. She won’t say a word.'),
        J('안 해도 돼. 이건 할 수 있지?','You don’t have to. Can you do this?')])
    }
    if(facts.whose && !facts.taught && idle(ops) && ops.offer('tap',girl,'Tap twice on the boards',{reach:2.6,front:-.2,height:.6})){
      facts.taught=1
      facts.time.tap=0
      game.emit('knock',p)
    }
    if(facts.taught===1){
      const t=ops.elapsed('tap',dt)
      if(t>=1.6 && t-dt<1.6) game.emit('knock',girl)
      if(t>2.6){
        facts.taught=2
        ops.talk([J('그래. 그게 ‘나 여기 있어’야.','That’s it. That means “I’m here.”')])
      }
    }
    return facts.taught===2 && idle(ops)
  },
  leave(ops){
    ops.game.unseenBy=null
    for(const name of ['bokrye','makdong','makmother','granny','child']) Object.assign(ops.who(name),{still:null,seated:false,speed:name==='granny'?2:2.8})
    for(const name of ['bokrye','makdong','child','makmother','granny']) ops.join(name)
    for(const name of ['mentor','deokjae']) if(ops.who(name)) ops.release(ops.who(name))
  },
  skip(ops){
    const {facts}=ops
    Object.assign(facts,{under:1,search:3,whose:1,taught:2})
    facts.back=null
    Object.assign(ops.who('taesik'),{hidden:false,x:-5.2,d:48.6})
    for(const [i,name] of ['bokrye','makdong','child','makmother','granny'].entries()) Object.assign(ops.who(name),{hidden:false,still:null,lift:0,x:-10.4+(i%2),d:48+i*.8}),ops.join(name)
  }
}
// Found. The two behind the wall open fire and the floor is no place to be.
function caught(ops,dt){
  const {facts,p,game}=ops
  if(!facts.fought){
    facts.fought=1
    ops.stealth=false
    game.unseenBy=null
    if(facts.back) unload(ops,...seats.granny)
    game.kind='short'
    game.ammo.short=9
    ops.release(ops.who('mentor'))
    const him=ops.who('taesik')
    walk(ops,'taesik',[[-5.4,58],[-16,60]],4)
    him.calm=true
    ops.talk([J('엎드려!','Get down!')],true)
  }
  ops.aim(null,'','Keep them away from the store','They are aiming at you, not at the children')
  if(ops.standing('patrol').length<2) ops.breakOff('patrol',point(30,98))
  if(ops.elapsed('fight',dt)<2 || ops.enemies.some(a=>!a.calm)) return false
  Object.assign(facts,{search:3,under:1,whose:1,taught:2})
  const him=ops.who('taesik')
  him.still={x:-5.2,d:48.6,yaw:0}
  return true
}

// He is waiting for them, with the book open.
const notebook={
  enter(ops){
    const {game}=ops
    game.kind='short'
    game.ammo.short=9
    light(ops,'school')
  },
  resume(ops){
    ops.stealth=true
    light(ops,'school')
  },
  update(ops,dt,input){
    const {facts,p,game}=ops,him=ops.who('taesik'),gap=distance(p,him)
    if(facts.answer){
      if(!idle(ops)) return false
      return true
    }
    ops.aim(him,'Kang Tae-sik','Hear what he wants','')
    if(!facts.met){
      if(gap>5 || crawlSpace(p)) return false
      facts.met=1
      him.still={x:him.x,d:him.d,face:'player'}
      ops.talk([T('준서야.','Jun-seo.'),
        T('학교로 갔어. 문에 빗장부터 지를 거야.','They’ve gone to the school. They’ll bar the door first.'),
        J('안에 누가 있는데.','Who’s inside?'),
        T('애들 셋. 선생 하나.','Three children. One teacher.'),
        J('네가 그걸 어떻게 알아.','How do you know that?'),
        T('…난 적기만 했어.','…I only wrote it down.'),
        J('…나도 적어.','…I write things down too.')])
      return false
    }
    ops.hint='Take his notebook, leave him, or don’t'
    ops.title='Decide about Tae-sik'
    if(input.aim && gap<9 && Math.cos(Math.atan2(him.x-p.x,him.d-p.d)-p.yaw)>.985)
      ops.chat('aimed',T('쏴. 내 이름은 네가 적고.','Shoot me. You can write my name down.'))
    if(him.hp<=0 || him.wound>0 && him.stun>0){
      // Nobody says anything about it. The shot has said enough.
      Object.assign(him,{hp:0,down:1,vital:false})
      facts.answer='shot'
      game.deeds.add('taesikShot')
      ops.talk([S('…가자. 총소리 들었을 거다.','…Come on. They’ll have heard that.')],true)
      ops.save()
      return false
    }
    if(idle(ops) && ops.offer('take',him,'Take the notebook',{time:.6,reach:2.1,hands:'papers'})){
      facts.answer='taken'
      game.deeds.add('notebookTaken')
      game.emit('paper',him)
      him.side=0
      ops.talk([T('…뒤쪽에 내일 게 있어. 먼저 써 놨어.','…Tomorrow’s list is at the back. I’d already written it.'),
        J('방앗간 뒤 움집. 두 식구.','The dugout behind the mill. Two people.'),
        T('그건 아직 아무도 안 봤어.','Nobody’s seen that page yet.')])
      walk(ops,'taesik',[[-5,38],[-6.4,33],[-20,26],[-44,14]],2.1)
      ops.save()
      return false
    }
    if(gap>10.5 || p.d>63){
      facts.answer='left'
      game.deeds.add('taesikLeft')
      him.side=0
      ops.talk([T('준서야. …우리 어머니 보면,','Jun-seo. …If you see my mother,')])
      ops.save()
    }
    return false
  },
  skip(ops){
    ops.facts.answer??='left'
    Object.assign(ops.who('taesik'),{side:0,staged:false})
  }
}

// The door is barred from outside, and then there is no door.
const inside=p=>p.x>8.2 && p.x<15.9 && p.d>73.2 && p.d<86.9
const door=places.schoolDoor,sill=places.schoolWindow
const pupils=['bonggu','geumsun','buni']
const school={
  enter(ops){
    ops.facts.saved=[]
  },
  resume(ops){
    light(ops,'school')
    if(ops.facts.beam) ops.set('schoolBeam','whole')
    // Nobody wakes up again in smoke that kills in seconds.
    ops.facts.time.smoke=Math.min(ops.facts.time.smoke??0,12)
  },
  update(ops,dt){
    const {facts,p,game}=ops
    const room=inside(p),low=room && p.y>1.2?'C to keep low':''
    if(!facts.fire){
      facts.fire=1
      light(ops,'school')
      game.kind=''
      if(facts.answer!=='shot') ops.once('smoke',[S('저 연기, 학교다.','That smoke. It’s the school.')])
    }
    // Hot smoke gathers under the roof first. Down on the floor there is air.
    if(room){
      const thick=clamp((facts.time.smoke??0)/60,0,1)
      ops.elapsed('smoke',dt)
      if(p.y>1.2) p.hp=Math.max(0,p.hp-dt*(4+7*thick))
      if(p.y>1.2 && ops.once('low')) ops.notice('The air is at the bottom. C to keep low')
      if(p.hp<=0) game.emit('hurt',null)
    }
    if(distance(p,door)<17) ops.chat('grammar',[P('선생님! 나 먼저 나갈래!','Teacher! I want to go first!'),A('‘제가 먼저 나가겠습니다.’','“May I please go first.”'),
      P('제가 먼저 나가겠습니다!','May I please go first!')])
    if(!facts.open){
      ops.aim(door,'The schoolhouse','Get them out of the school','')
      if(distance(p,door)<9) parkFamilies(ops)
      if(ops.offer('bar',door,'Pull the bar out of the door',{time:1.6,reach:2.1,hands:'aid'})){
        facts.open=1
        ops.set('schoolDoor','open',p)
        game.emit('door',door)
        ops.talk([A(...deed(ops,'teacherFreed')?['그 목소리, 아는 목소리요.','I know that voice.']:['…조선 사람이오?','…You are Korean?']),J('엎드려서 나와요!','Get down and come out!'),P('발 냄새 선생님이다!','It’s the teacher with the smelly feet!')])
      }
      return false
    }
    if(!facts.beam){
      ops.aim(point(11.6,77),'','Go in and find them','C to keep low')
      if(p.x>10.3 && room){
        facts.beam=1
        facts.time.wait=0
        ops.set('schoolBeam','whole')
        light(ops,'schoolFloor')
        game.emit('blast',point(8.8,77.4))
        ops.talk([Q('문이…!','The door!'),J('문은 틀렸어. 창문!','Forget the door. The window!')],true)
        pupils.forEach((name,i)=>rest(ops,name,11.1+i*.95,75.1+(i%2)*.5,{face:sill}))
        ops.save()
      }
      return false
    }
    if(!facts.shutter){
      ops.aim(sill,'The window','Break the window open',low)
      if(ops.offer('shutter',sill,'Kick the boards out',{time:1.2,reach:2.1,hands:'aid'})){
        facts.shutter=1
        ops.set('schoolShutter','broken',p)
        const girl=ops.who('okbun')
        rest(ops,'okbun',12.5,71.7,{face:sill})
        ops.talk([O('여기! 이리 줘! 나 힘세!','Here! Give them to me! I’m strong!'),
          Q('봉구부터요. 제일 작아요.','Bong-gu first. He’s the smallest.'),P('제일 작은 건 분이지!','Bun-i’s the smallest!')])
        ops.save()
      }
      return false
    }
    const wait=ops.elapsed('wait',room?dt:0)
    const left=pupils.filter(name=>!facts.saved.includes(name))
    lifting(ops,dt)
    if(left.length){
      ops.aim(facts.lift?sill:ops.who(left[0]),facts.lift?'The window':'','Decide who goes first',[left.length+' still inside',low].filter(Boolean).join('  ·  '))
      // The ones who wait longest have to be carried the whole way.
      if(wait>26 && !facts.faint && left.length){
        facts.faint=left.at(-1)
        const a=ops.who(facts.faint)
        a.still={...a.still,seated:true}
        ops.talk([line(facts.faint,'…졸려요.','…I’m sleepy.'),J('안 돼. 눈 떠.','No. Eyes open.')],true)
      }
      if(!facts.lift) for(const name of left){
        const a=ops.who(name)
        if(ops.offer('lift-'+name,a,'Lift '+label[name]+' out',{time:name===facts.faint?1.7:.75,reach:2.6,front:.35,height:.8,hands:'assist'})){
          facts.lift={name,t:0}
          a.still=null
          ops.chat('out-'+name,[line(name,...{bonggu:['내 도시락!','My lunch!'],geumsun:['저는 맨 나중에 갈게요… 네.','I can wait till last… all right.'],buni:['신발 한 짝이 없어요.','I’ve only got one shoe.']}[name])])
          break
        }
      }
      return false
    }
    if(facts.lift) return false
    const teacher=ops.who('teacher')
    if(!facts.register){
      ops.aim(teacher,'The schoolmaster','Get him to leave the book',low)
      if(distance(p,teacher)<4) ops.once('sums',[A('두면 저들이 읽고, 태우면 아무도 못 읽소.','If I leave it, they read it. If I burn it, nobody can.'),
        J('들고 나가면요?','What if you carry it out?'),A('…산수는 하는구려.','…You can do sums, I see.')])
      if(ops.said('sums') && idle(ops)){
        // He gets up at last, and the roof comes down on his foot.
        facts.register=1
        facts.dragged=0
        teacher.still=null
        teacher.down=1
        teacher.wound=.6
        game.emit('blast',teacher)
        ops.talk([A('…발이 말을 안 듣는구려.','…My foot won’t do as it’s told.'),J('책 꼭 잡으세요.','Hold on to the book.')],true)
        ops.save()
      }
      return false
    }
    if(!facts.masterOut){
      ops.aim(teacher,'The schoolmaster','Drag him to the window',low||'Hold E and step back toward the window')
      if(facts.slide>0){
        // He comes along the floor toward whoever has him by the collar.
        const gap=distance(p,teacher),far=distance(sill,teacher)
        facts.slide-=dt*2.1
        // Whoever has got him between himself and the window shoves instead of
        // pulling. Nobody drags him deeper into the smoke.
        const wrong=(p.x-teacher.x)*(sill.x-teacher.x)+(p.d-teacher.d)*(sill.d-teacher.d)<0
        const to=wrong?sill:p,go=Math.min(dt*2.1,wrong?far:Math.max(0,gap-1.1))
        teacher.x+=(to.x-teacher.x)/(wrong?far:gap)*go
        teacher.d+=(to.d-teacher.d)/(wrong?far:gap)*go
        return false
      }
      if(distance(teacher,sill)<2.9){
        teacher.down=0
        facts.masterOut=1
        facts.lift={name:'teacher',t:0}
        return false
      }
      // Take hold up close. The step back must not count as letting go of him.
      const reach=ops.held>0?3.6:2.3
      if(ops.offer('drag',teacher,facts.dragged?'Again':'Take him by the collar',{time:.8,reach,front:.2,height:.35,pull:true,hands:'pull'})){
        facts.dragged++
        facts.slide=1.9
        game.emit('cloth',teacher)
        if(facts.dragged===2) ops.chat('heavy',[A('무겁소?','Am I heavy?'),J('책이요.','The book is.')])
      }
      return false
    }
    // Halfway over the sill he is neither inside nor out. Finish climbing.
    if(room || facts.climbing<1){
      ops.aim(sill,'The window','Climb out','')
      if(facts.climbing===undefined && ops.offer('climb',sill,'Climb out',{reach:2.1,height:1})) facts.climbing=0
      if(facts.climbing!==undefined) climb(ops,dt)
      return false
    }
    if(!facts.rollcall){
      facts.rollcall=1
      crossroads(ops)
      facts.climbing=undefined
      game.emit('blast',point(13,82))
      gather(ops)
      ops.talk([A('이봉구.','Lee Bong-gu.'),P('네!','Here!'),A('최금순.','Choi Geum-sun.'),Q('네.','Here.'),A('강분이.','Kang Bun-i.'),U('네… 신발 한 짝이 없어요.','Here… I’ve lost a shoe.'),...deed(ops,'chalkShared')?[U('분필은 있어요.','I’ve still got the chalk.')]:[],
        A('저 아이는 지난주에 왔소. 연필을 줬는데 이름을 안 쓰더이다.','That one came last week. I gave her a pencil. She would not write her name.'),
        ...deed(ops,'teacherFreed')?[A('그 봉투는, 열어 보았소?','That packet. Did you ever open it?'),J('…네. 두 장이었어요.','…Yes. It was two pages.')]:[],
        O('종이 붙이고 다녔는데. 하루 늦었어.','I put my notices up in every village. I was a day late here.')])
      ops.save()
    }
    ops.aim(point(0,90),'','Catch your breath','')
    return idle(ops) || p.d>90
  },
  leave(ops){
    ops.set('schoolBeam','burnt')
    for(const name of ['bokrye','makdong','makmother','granny','child']) ops.leave(name)
    ops.talk([S('강까지 붙어서 가. 어른이 애 손 잡고.','To the river, and keep close. Every grown-up takes a child’s hand.')])
  },
  skip(ops){
    Object.assign(ops.facts,{fire:1,open:1,shutter:1,saved:[...pupils],register:1,masterOut:1,rollcall:1})
    ops.facts.file=[]
    ops.set('schoolDoor','open')
    ops.set('schoolShutter','broken')
    gather(ops)
  }
}
const label={bonggu:'Bong-gu',geumsun:'Geum-sun',buni:'Bun-i'}
const line=(name,ko,en)=>({bonggu:P,geumsun:Q,buni:U})[name](ko,en)
// Over the sill and into Ok-bun's arms.
function lifting(ops,dt){
  const {facts}=ops,{lift}=facts
  if(!lift) return
  const a=ops.who(lift.name),from=lift.from??={x:a.x,d:a.d}
  lift.t=Math.min(1,lift.t+dt/1.1)
  const t=lift.t,end=point(sill.x+.3,sill.d-1.1)
  a.x=from.x+(end.x-from.x)*Math.min(1,t*1.6)
  a.d=from.d+(end.d-from.d)*t
  a.lift=.85*Math.sin(Math.PI*clamp(t*1.15-.08,0,1))
  a.yaw=Math.PI
  a.still=a.path=null
  if(t<1) return
  a.lift=0
  facts.lift=null
  const n=facts.saved.push(lift.name)
  rest(ops,lift.name,9.6+n*.9,69.8-(n%2)*.8,{face:'player'})
  // Whoever is left moves up to the window.
  pupils.filter(name=>!facts.saved.includes(name)).forEach((name,i)=>rest(ops,name,11.7+i*.9,75+i*.3,{face:sill,seated:name===facts.faint}))
  if(lift.name!=='teacher') ops.talk([S(...[['하나.','One.'],['둘.','Two.'],['셋.','Three.']][n-1])])
  ops.save()
}
function climb(ops,dt){
  const {facts,p}=ops
  const from=facts.climbFrom??={x:p.x,d:p.d}
  const t=facts.climbing=Math.min(1,facts.climbing+dt/.9)
  p.x=from.x+(sill.x-from.x)*Math.min(1,t*2)
  p.d=from.d+(sill.d-1.2-from.d)*t
}
function parkFamilies(ops){
  if(ops.facts.parked) return
  ops.facts.parked=1
  const spots={bokrye:[4.4,70],makdong:[5.4,69.6],makmother:[6.6,69.4],granny:[7.4,68.6],child:[3.6,69.2]}
  for(const [name,[x,d]] of Object.entries(spots)){
    ops.leave(name)
    rest(ops,name,x,d,{face:places.school,seated:name==='granny'})
  }
}
// Behind the school. What each of them brought out is what they had in their
// hands, and they still have it when they get to the river.
const yard={
  teacher:{at:[9.2,70.2],holding:'slate',face:'player'},geumsun:{at:[10.1,69.3],pose:'shiver',face:'teacher'},
  bonggu:{at:[8.1,69.5],face:'teacher'},buni:{at:[8.5,68.3],pose:'shiver',face:'teacher'},okbun:{at:[11.2,70.1],holding:'basket',face:point(9.4,69.4)},
  bokrye:{at:[4.2,70.2],pose:'carry',face:point(8.4,69.2)},makmother:{at:[6,69.7],pose:'pat',face:'makdong'},makdong:{at:[5.4,69],holding:'bowl',face:point(9,70)},
  granny:{at:[6.9,68],seated:true,face:'makmother'},child:{at:[3.5,69.1],face:'player'}
}
function gather(ops){
  for(const [name,spot] of Object.entries(yard)) settleAs(ops,name,spot)
}

// Heard over a wall, and then it is quiet. He is late, as he was before.
const {mother,grave}=places
// An officer and three men, on the far side of the wall the whole time. They
// take their places while the school is still between them and the player.
function crossroads(ops){
  if(ops.who('officer')) return
  const men=ops.section('column',[[8.2,109.4],[9.6,108],[8.6,111.4]],{calm:true,staged:true})
  for(const [i,a] of men.entries()){
    Object.assign(a,{key:'column'+i,yaw:-1.7,still:{x:a.x,d:a.d,face:mother}})
    ops.game.tags[a.key]=a
  }
  ops.cast('officer','general',7,107.6,{side:-1,calm:true,staged:true,yaw:-1.6,still:{x:7,d:107.6,face:mother}})
}
const late={
  enter(ops){
    const {game}=ops
    const line=['okbun','teacher','bonggu','geumsun','buni','bokrye','makdong','makmother','granny','child']
    // Whatever they carried out of the houses goes with them.
    for(const name of ['makmother','okbun']) ops.who(name).pose=null
    line.forEach((name,i)=>walk(ops,name,[[2.2,68-(i%2)],[-1.2+(i%3)*.8,78],[-1.5+(i%3),93],[-1.8+(i%4)*.9,97.5-(i>>2)]],name==='granny'?2:2.5-i*.04))
    game.kind='short'
    // The others have gone on to the next village on their paper.
    for(const a of ops.every('patrol')) if(a.hp) Object.assign(a,{retreating:true,calm:false,staged:false,path:a.path??[point(66,104)]})
    crossroads(ops)
  },
  resume(ops){
    ops.stealth=true
    if(ops.facts.shot) lay(ops)
  },
  update(ops,dt){
    const {facts,p,game}=ops,her=ops.who('bereaved'),child=ops.who('suna')
    if(!facts.voice){
      ops.aim(point(0,99),'','Take them to the river','')
      if(p.d<86) return false
      facts.voice=1
      ops.talk([H('순아야, 엄마 손 꼭 잡아.','Sun-a. Hold on to my hand.'),I('そこをどけ。','Step aside.'),
        H('제발요. 두 살이에요. 우리 딸은 이제 겨우 두 살이에요.','Please. She’s two. My little girl is only two.')],true)
      return false
    }
    if(!facts.shot){
      ops.aim(point(2,101),'Behind the wall','Get to her','Run')
      if(idle(ops) || p.d>101){
        facts.shot=1
        game.queue.length=0
        game.emit('shot',ops.who('officer'))
        lay(ops)
        // They don't look back. To them it was a door.
        const out=[[14,112],[30,116],[66,122]]
        for(const name of ['officer','column0','column1','column2']) walk(ops,name,out,2.6)
      }
      return false
    }
    hold(ops,dt)
    ops.aim(facts.beside && facts.dug<3?grave:her,facts.dug>=3?'':'Sun-a’s mother',facts.beside?'Stay with her':'Go to her','')
    if(distance(p,her)<5) ops.once('mama',[H('순아야. 엄마 여기 있어. 엄마 여기…','Sun-a. Mama’s here. Mama’s right…')])
    if(ops.said('mama') && idle(ops) && !facts.beside){
      if(!facts.hurry){
        facts.hurry=1
        facts.dug=0
        ops.talk([S('…준서야. 강까지 오 분이다.','…Jun-seo. It’s five minutes to the river.'),H('제발 혼자 두지 마세요.','Please don’t leave her alone.')])
        return false
      }
      facts.beside=1
      companions(ops)
    }
    if(!facts.beside) return false
    // Nobody will say so, but he is allowed to walk on.
    if(p.d>120){
      if(!facts.dug || facts.dug<3) facts.walked=1
      return true
    }
    if(facts.dug<3 && ops.offer('dig'+facts.dug,grave,['Dig','Keep digging','Dig a little deeper'][facts.dug],{time:2.1,reach:2.1,height:.2,hands:'bury'})){
      facts.dug++
      game.emit('soil',grave)
      if(facts.dug===1) ops.talk([W('…저기 돌 좀 치워 주세요. 제가 팔게요.','…Move that stone for me. I’ll dig this side.')])
      if(facts.dug===2) ops.talk([Y('이걸로 싸 줘. 솜 넣은 거야.','Wrap her in this. It’s the padded one.')])
      if(facts.dug===3){
        // Everybody has turned away by the time she is laid down.
        child.hidden=true
        game.emit('soil',grave)
        game.deeds.add('sunaBuried')
        ops.save()
      }
    }
    if(facts.dug<3) return false
    // The girl who doesn't talk goes and stands next to her.
    if(!facts.hand){
      facts.hand=1
      her.still={x:her.x,d:her.d,face:grave}
      rest(ops,'child',her.x-.75,her.d+.15,{face:grave})
    }
    const t=ops.elapsed('hush',dt)
    if(t>5.5) ops.once('come',[S('…강까지만 같이 갑시다.','…Come with us as far as the river.')])
    return ops.said('come') && idle(ops)
  },
  leave(ops){
    const {facts}=ops,buried=facts.dug>=3
    for(const name of ['officer','column0','column1','column2']){
      const a=ops.who(name)
      if(a?.hp) Object.assign(a,{retreating:true,calm:false,staged:false,still:null,path:a.path??[point(66,122)]})
    }
    if(buried) return
    // Somebody stayed. It wasn't him.
    ops.who('makmother').still={x:mother.x+.9,d:mother.d+.6,face:grave}
  },
  skip(ops){
    Object.assign(ops.facts,{voice:1,shot:1,beside:1,dug:3,hand:1})
    ops.game.deeds.add('sunaBuried')
    ops.who('suna').hidden=true
    for(const [i,name] of ['okbun','teacher','bonggu','geumsun','buni','bokrye','makdong','makmother','granny','child','bereaved'].entries())
      Object.assign(ops.who(name),{x:-2+(i%4)*1.1,d:122-(i>>2)*1.3,still:null,path:null})
  }
}
// She sits down in the road beside her.
function lay(ops){
  const her=ops.who('bereaved'),child=ops.who('suna')
  Object.assign(child,{hp:0,down:1})
  her.still={x:her.x,d:her.d,face:child,seated:true}
}
// And takes her into her lap, until somebody has dug deep enough. See willowArt.
function hold(ops,dt){
  const {facts}=ops,her=ops.who('bereaved'),child=ops.who('suna')
  if(facts.dug>=3){
    if(her.pose==='cradle') her.pose=null
  }else if(her.pose!=='cradle' && ops.elapsed('lap',dt)>.9){
    her.pose='cradle'
    Object.assign(child,{hidden:true,inArms:true})
  }
}
function companions(ops){
  rest(ops,'makmother',grave.x+1.1,grave.d+.4,{face:grave,seated:true})
  rest(ops,'granny',grave.x-1.6,grave.d+1.3,{face:grave})
  rest(ops,'teacher',grave.x-.4,grave.d+2.1,{face:grave})
  rest(ops,'okbun',grave.x+1.6,grave.d+1.8,{face:grave})
  rest(ops,'child',mother.x-1.8,mother.d-1.6,{face:mother})
}

export const village={descend,listen,dishes,boots,notebook,school,late}
