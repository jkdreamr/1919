import {distance,point} from './field.js'
import {homecoming,letterSpot,onBoard,sheet,street} from './homecoming.js'
import {eunji} from './lesson.js'

// August 1945. He walks home along the street of the first morning, from the
// far end this time, and everybody he meets is somebody the player looked
// after or didn't. Nobody here freed Korea. They heard it on the radio.
const line=who=>(ko,en)=>who+'|'+ko+'|'+en
const J=line('Jun-seo'),Y=line('Yeong-i'),D=line('Dol'),O=line('Ok-bun'),L=line('Printer'),B=line('Min-jae’s mother'),
  M=line('Mi-ja'),W=line('Old woman'),F=line('Dae-hyun'),N=line('Mi-na'),S=line('Bong-gu’s son'),C=line('Children')
const deed=(ops,id)=>ops.game.deeds?.has(id)
const idle=ops=>!ops.game.queue.length
const north=0,south=Math.PI

// Our roster, as this player left it. `here` answers for himself, `away` is
// alive somewhere else, and for everybody else the children answer.
export function roster(ops){
  const {raid}=ops.game,list=[]
  const add=(ko,en,state,...answer)=>list.push({ko,en,state,answer})
  add('이봉구','Lee Bong-gu','away',S('우리 아버지예요! …네!','That’s my dad! …Here!'))
  add('임옥분','Im Ok-bun','here',O('…네.','…Here.'),Y('어른도 대답해요?','Do grown-ups have to answer too?'))
  if(raid) raid.manSu==='home'?
    add('오만수','Oh Man-su','away',N('국숫집 하세요. 신의주에서. 간판이 ‘동욱이네’래요.','He runs a noodle shop, up in Sinuiju. The sign says “Dong-wook’s.”')):
    add('오만수','Oh Man-su','lost',C('네!','Here!'))
  if(raid && raid.deokJae!=='home') add('김덕재','Kim Deok-jae','lost',C('네!','Here!'))
  add('장연이','Jang Yeon-i',deed(ops,'millSafe')?'away':'lost',deed(ops,'millSafe')?
    N('작년에 딸 낳았어요. 편지 왔어요.','She had a little girl last year. She wrote to us.'):C('네!','Here!'))
  deed(ops,'dolSafe')?add('차돌이','Cha Dol','here',D('네! …스물넷.','Here! …Twenty-four.')):add('차돌이','Cha Dol','lost',C('네!','Here!'))
  // A name somebody asked for in time, or the only thing they knew to write.
  deed(ops,'grandmotherSafe')?add('간난이','Gan-nan','lost',Y('아흔까지 사셨대요. 간장 할머니!','She lived to ninety. The soy sauce grandmother!'),C('네!','Here!')):
    add('샘골 할머니','The grandmother from Saemgol','lost',Y('이름이 없어요.','There’s no name.'),J('…아무도 안 여쭤봤어.','…Nobody asked her.'),C('네!','Here!'))
  add('순아','Sun-a','lost',Y('몇 살이에요?','How old is she?'),J('두 살.','Two.'),C('네!','Here!'))
  add('문남일','Mun Nam-il','lost',C('네!','Here!'),M('…저 봐. 대답도 잘하네.','…Listen to him. So polite.'))
  add('이동욱','Lee Dong-wook','lost',C('네!','Here!'))
  add('최성호','Choi Seong-ho','lost',C('네!','Here!'))
  ops.facts.told?add('박민재','Park Min-jae','lost',B('네.','Here.')):add('박민재','Park Min-jae','lost',Y('세 글자다!','Three letters!'),C('네!','Here!'))
  return list
}
// The printed sheet has the same names, and the printer's own.
const printed=ops=>[...roster(ops).map(({ko})=>[...ko.replace(' ','')].slice(0,3).join('')),'임덕수'].slice(0,14)

const seats=[[-3.7,6.5],[-3.05,7.1],[-1.35,6.45],[-.75,7.2],[-3.5,8.1],[-1.2,8]]
const people=[
  ['girl','child',1.5,60.2,{seed:47,speed:4.1}],
  ['okbun','woman',-.9,50,{activity:'daughter',still:{x:-.9,d:50,face:'player'}}],
  ['minmother','woman',-5.4,38.4,{elder:true,seed:88,still:{x:-5.4,d:38.4,yaw:Math.PI/2,seated:true}}],
  ['mija','woman',street.shop.x,street.shop.d,{elder:true,seed:191,still:{...street.shop,face:'player'}}],
  ['tmother','woman',street.bench.x,street.bench.d,{elder:true,seed:133,still:{...street.bench,yaw:-.7,seated:true}}],
  ['father','father',street.father.x,street.father.d,{elder:true,still:{...street.father,yaw:south}}],
  ['mina','woman',-1.7,5.05,{seed:14,still:{x:-1.7,d:5.05,yaw:north}}],
  ['boy','child',...seats[0],{seed:60}],['pupil0','child',...seats[1],{seed:89}],['pupil1','child',...seats[2],{seed:21}],
  ['pupil2','child',...seats[3],{seed:32}],['pupil3','child',...seats[4],{seed:131}]
]
function cast(ops){
  for(const [name,role,x,d,props] of people) ops.cast(name,role,x,d,{fixed:true,watch:false,...props})
  for(const name of ['boy','pupil0','pupil1','pupil2','pupil3']){
    const a=ops.who(name)
    a.still={x:a.x,d:a.d,face:street.slate,seated:true}
  }
  if(deed(ops,'printerFreed')) ops.cast('printer','man',.4,48.5,{fixed:true,elder:true,seed:71,still:{x:.4,d:48.5,yaw:north,seated:true}})
  if(deed(ops,'dolSafe')) ops.cast('dol','man',street.lamps.x,street.lamps.d,{fixed:true,seed:44,still:{...street.lamps,yaw:-1.2}})
}
// Everybody he has spoken to follows him down the street, in their own time.
const yard={okbun:[1.9,11.1],printer:[2.4,11.9],dol:[1.1,11.4],mija:[-1.9,10.9],minmother:[-.9,11.2],father:[.6,10.2]}
function follow(ops,name){
  const a=ops.who(name)
  if(!a) return
  const [x,d]=yard[name]
  if(ops.clock<.3) Object.assign(a,{x,d})
  else ops.send(a,[[.7,Math.min(a.d,32)],[0,16],[0,12],[x,d]],2.1)
  a.settled={x,d}
}

const beats={
  arrive:{
    update(ops,dt){
      const {p,facts}=ops
      ops.aim(point(0,58),'','Walk home',p.d>68?'WASD to walk':'')
      if(p.d<67.5 && ops.once('girl')){
        ops.talk([J('…여기서 보따리를 풀어야 했는데.','…This is where you had to open your bundle.'),Y('누구한테요?','For who?')])
      }
      if(p.d>59 && !facts.bundle && ops.offer('bundle',street.post,'Open your bundle',{time:.8,reach:3,hands:'papers'})){
        facts.bundle=1
        ops.talk([Y('할아버지, 아무도 없어요.','Mister, there’s nobody there.'),J('…손이 먼저 그러네.','…My hands got there first.')])
      }
      if(p.d>59.5 || !idle(ops) && p.d>55) return false
      return true
    },
    leave(ops){
      ops.guide(ops.who('girl'),[[.9,54],[.2,45],[.4,40]],3)
    }
  },
  print:{
    enter(ops){
      ops.talk([Y('총 있어요?','Have you got a gun?'),J('없어.','No.'),Y('총도 없이 어떻게 이겼어요?','Then how did you win?'),
        J('내가 이긴 거 아니야. 라디오로 들었어.','I didn’t win it. I heard it on the radio.'),Y('좋겠다. 우리 집은 라디오도 없는데.','Lucky. We haven’t even got a radio.')])
    },
    resume(ops){ops.field.print?.(printed(ops),[13,0].map((v,i)=>i?0:printed(ops).length-1))},
    update(ops,dt){
      const {p,facts,game}=ops,near=distance(p,street.board)
      if(ops.who('dol') && distance(p,ops.who('dol'))<5.5) ops.chat('lamps',[D('스물하나. 스물둘.','Twenty-one. Twenty-two.'),J('속으로 세던 애가.','You used to do that in your head.'),
        D('이젠 소리 내도 되잖아요. …스물셋. 아저씨네까지요.','I can say it out loud now. …Twenty-three. With yours.')])
      ops.aim(near<4?null:point(street.board.x+.2,street.board.d+1.5),'Ok-bun','See what Ok-bun has printed',facts.asked?'Look at a letter and press E':'')
      if(near<4.4 && idle(ops) && !facts.asked){
        facts.asked=1
        ops.talk([O('다 박았어요. 한 자도 안 빼고.','It’s all set. Every last name.'),O('한 글자가 거꾸로예요. 찾아봐요.','One letter’s upside down. See if you can find it.')])
        return false
      }
      if(!facts.asked) return p.d<43
      if(!facts.found){
        const names=printed(ops),last=names.length-1,at=letterSpot(last,0)
        const look=Math.atan2(at.x-p.x,at.d-p.d)-p.yaw,rise=Math.atan2(at.y-p.y,distance(p,at))-p.pitch
        const off=Math.hypot(Math.atan2(Math.sin(look),Math.cos(look)),rise)
        const long=ops.elapsed('letter',idle(ops)?dt:0)
        if(long>16) ops.chat('hint',O('맨 끝줄이요. 맨 왼쪽.','Bottom row. All the way left.'))
        if(idle(ops) && ops.offer('this',street.board,'This one',{reach:3.2,front:.6,height:1.5})){
          if(off<.085 || long>34){
            facts.found=1
            ops.talk(ops.who('printer')?[L('거꾸로 박았다.','It’s upside down.'),O('알아요.','I know.'),L('다시 해라.','Do it again.'),O('싫어요. 아버지도 꼭 하나씩 그랬으면서.','No. You always left one yourself.'),
              L('…그건 실수였다.','…Those were mistakes.')]:
              [J('…여기. 임덕수.','…Here. Im Deok-su.'),O('아버지는 꼭 하나씩 거꾸로 박았어요. 실수라고 우겼는데.','Father always set one upside down. He swore it was an accident.'),
                O('봤으면 한마디 했을 텐데.','He’d have had something to say about it.')])
            ops.save()
          }else ops.talk([O(['그건 똑바로예요.','아니요.','그건 원래 그렇게 생겼어요.'][(facts.wrong=(facts.wrong??0)+1)%3],['That one’s fine.','No.','That’s just how it looks.'][facts.wrong%3])])
        }
        return p.d<43
      }
      return idle(ops) || p.d<43
    },
    leave(ops){for(const name of ['okbun','printer','dol']) follow(ops,name)}
  },
  table:{
    enter(ops){
      ops.guide(ops.who('girl'),[[.4,40],[.3,30]],3)
    },
    resume(ops){ops.prop('table','table',street.platform.x,street.platform.d,{y:.43});for(const [i,x] of [-.42,.42].entries()) ops.prop('bowl'+i,ops.facts.eaten&&i?'bowl':'rice',street.platform.x+x*.6,street.platform.d,{y:.73})},
    update(ops,dt){
      const {p,facts,game}=ops,her=ops.who('minmother'),knows=game.destination==='minjae'
      const near=distance(p,street.meal)
      ops.aim(facts.sat?null:street.meal,'Min-jae’s house','Say hello to Min-jae’s mother','')
      if(near<5 && ops.once('min',[B('민재냐?','Min-jae?'),J('준서예요.','It’s Jun-seo.'),B('알아. 그냥 불러 본 거야.','I know. I just like saying it.')])) return false
      if(!ops.said('min')) return p.d<33
      if(!idle(ops)) return false
      if(!facts.sat){
        if(ops.once('second',knows?[B('거기 앉아. 이제 네가 앉아도 돼.','Sit there. You can have that place now.')]:[B('거긴 민재 자리야. 장에 갔어. 좀 늦네.','That’s Min-jae’s place. He went to market. He’s running late.')])) return false
        if(!knows && !facts.told && ops.offer('pages',her,'Give her the two pages',{time:.7,reach:3,height:.7,hands:'papers',cost:.4})){
          facts.told=1
          ops.talk([J('민재가 쓴 거예요. 두 장 다.','Min-jae wrote this. Both pages.'),B('…박민재. 박민재. 박민재.','…Park Min-jae. Park Min-jae. Park Min-jae.'),B('이놈아. 엄마가 모를까 봐.','Silly boy. As if I’d forget.')])
          ops.save()
          return false
        }
        if(ops.offer('sit',street.meal,knows?'Sit in Min-jae’s place':'Sit down beside his place',{reach:2.2,height:.5,front:.2})){
          facts.sat=1
          ops.seat={x:-3.75,d:38.45,eye:1.12,fixed:true,face:her}
          if(!knows && !facts.told) ops.talk([J('…장이 멀어요.','…It’s a long way to market.'),B('그래. 멀더라.','Yes. It is.')])
        }
        return p.d<33
      }
      if(!facts.eaten){
        game.held='rice'
        if(ops.offer('eat',her,'Eat',{time:1.6,reach:4,front:-1,height:.7})){
          facts.eaten=1
          ops.talk([B('더 먹어.','Have some more.'),J('배불러요.','I’m full.'),B('민재도 꼭 그랬어. 그러고 부엌에서 또 먹지.','Min-jae always said that. Then I’d catch him in the kitchen.')])
        }
        return false
      }
      if(knows && !facts.washed){
        game.held='bowl'
        if(ops.offer('wash',her,'Wash the bowls',{time:2,reach:4,front:-1,height:.7})){
          facts.washed=1
          game.emit('ceramic',p)
          ops.talk([B('손님이 무슨 설거지야.','Guests don’t do the dishes.'),J('약속했어요.','I promised.'),B('민재는 한 번을 안 하더니.','Min-jae never did, not once.')])
        }
        return false
      }
      game.held=null
      return idle(ops)
    },
    leave(ops){
      ops.seat=null
      ops.prop('bowl1','bowl',street.platform.x+.25,street.platform.d,{y:.73})
      if(ops.facts.told || ops.game.destination==='minjae') follow(ops,'minmother')
    }
  },
  letter:{
    update(ops,dt){
      const {p,facts,game}=ops,her=ops.who('mija'),kept=game.raid?.namIl!=='lost'
      ops.aim(facts.read?null:her,'Mi-ja','See Mi-ja’s sign','')
      if(distance(p,her)>4.4 && !facts.greeted) return p.d<28
      if(!facts.greeted){
        facts.greeted=1
        ops.talk([M('봐라. 내가 썼다.','Look. I wrote that myself.'),J('‘네’가 좀 큰데요.','The last letter’s a bit big.'),M('기분이 좋아서.','I was enjoying it.')])
        return false
      }
      if(!idle(ops)) return facts.read && p.d<28
      if(!facts.given){
        if(kept){
          if(!ops.offer('give',her,'Give her Nam-il’s letter',{time:.7,reach:2.6,hands:'dispatch'})) return p.d<28
          ops.talk([J('남일이 형이 맡긴 거예요. 비 오면 드리랬어요.','Nam-il left this with me. For if it rained.'),M('…안경 좀 가져오고.','…Let me get my glasses.'),J('안경 없으시잖아요.','You haven’t got any glasses.'),M('이젠 있어.','I have now.')])
        }else ops.talk([M('이거, 네가 읽어 줬던 거. 이젠 내가 읽는다.','You read me this once. I can do it myself now.')])
        facts.given=1
        her.holding='letter'
        return false
      }
      // Slowly, with her finger under the line.
      const lines=kept?[M('어, 머, 니.','Mo. Ther.'),M('비가 와서. 이 편지가. 갑니다.','It rained. So this letter. Is on its way.'),
        ...deed(ops,'socks')?[M('양말은. 딱. 맞습니다.','The socks. Fit. Just right.')]:[],
        ...deed(ops,'letterSoft')?[M('찾지 말라고. 썼는데. 누가 안 읽어 줬지요. 잘했습니다.','I wrote. Don’t look for me. Somebody left that out. Good.')]:
          deed(ops,'letterTrue')?[M('찾지 마세요. 그 말은. 지웁니다.','Don’t look for me. I’m crossing. That out.')]:[M('찾아와도. 됩니다.','You can come. And find me.')]]:
        [M('강 건너는. 일을. 합니다.','I take people. Over. A river.'),M('…많이도 건네줬더라.','…He took a great many of them.')]
      if(ops.once('reading',lines)) return false
      if(!facts.read){
        facts.read=1
        ops.talk([M(kept?'…틀린 데가 하나도 없네.':'…글씨가 삐뚤어. 지 엄마 닮아서.',kept?'…Not one mistake in it.':'…Crooked writing. He gets it from me.'),...kept?[J('세 번 고쳐 썼어요.','He wrote it out three times.')]:[]])
        return false
      }
      return true
    },
    leave(ops){
      ops.who('mija').holding=null
      follow(ops,'mija')
      ops.guide(ops.who('girl'),[[.2,24],[0,15.5],[0,12.2],[-.4,9.2]],3)
    }
  },
  asked:{
    update(ops,dt){
      const {p,facts,game}=ops,her=ops.who('tmother')
      ops.aim(facts.asking?null:point(.9,25.6),'','Go home','')
      if(distance(p,her)<4.4) ops.once('asks',[W('그 책 말이야. 우리 태식이도 있나?','That book of yours. Is my Tae-sik in it?'),W('강태식. 글씨 잘 쓰는 애.','Kang Tae-sik. The one with the nice handwriting.')])
      if(p.d<17.5) return true
      if(!ops.said('asks') || !idle(ops)) return false
      facts.asking=1
      if(!facts.answered){
        game.held='roster'
        ops.hint='You can walk on'
        if(ops.offer('answer',her,'Open the roster and look',{time:1.2,reach:3,height:.7,hands:'papers'})){
          facts.answered=1
          game.held=null
          const tail=deed(ops,'taesikShot')?[W('어디서 갔는지는 들었고?','Did they say where he died?'),J('…버들골이요. 제가 있었어요.','…Willow Hollow. I was there.'),W('…혼자는 아니었구나.','…Then he wasn’t alone.')]:
            deed(ops,'notebookTaken')?[J('…그 책 덕에 산 사람도 있어요.','…Some people are alive because of that one.'),W('그럼 글씨는 예뻤겠네.','Then his writing must have been good.'),J('제일 예뻤어요.','The best.')]:
              [J('…어머니 보면, 하고는 말을 못 맺었어요.','…He said, “If you see my mother.” He didn’t finish.'),W('…그럼 됐다.','…That’ll do.')]
          ops.talk([J('…있어요. 다른 책에요.','…He is. In another book.'),...tail])
        }
        return false
      }
      return true
    }
  },
  gate:{
    resume(ops){if(!ops.facts.hung) ops.who('father').still={...street.father,yaw:south}},
    update(ops,dt){
      const {p,facts,game}=ops,him=ops.who('father'),post=point(1.3,13.2)
      const word=game.destination==='father'
      if(!facts.met){
        ops.aim(him,'Home','Go home','')
        if(distance(p,him)>3.6) return false
        facts.met=1
        him.still={...street.father,face:'player'}
        ops.talk([F('왔냐.','You’re back.'),J('…네.','…Yes.'),F('밥은?','Have you eaten?'),J('먹고 왔어요.','I ate on the way.'),F('여기 좀 잡아라.','Hold this for me.')])
        return false
      }
      if(!idle(ops)) return false
      ops.aim(facts.turns===3?null:post,'','Help Father hang the gate',facts.turns===2?'The last turn has a side. Look at the end you want':'')
      if(!facts.turns){
        if(ops.offer('hold',post,'Hold the gate up',{time:1.8,reach:2.3,hands:'fence'})){
          facts.turns=.5
          game.emit('wood',post)
          ops.talk(word?[F('기별은 받았다.','I got your message.'),J('스물다섯 해 전인데요.','That was twenty-five years ago.'),F('대문이 오래 걸렸다.','The gate took a while.')]:
            [F('기별이 없길래 산 사람 쪽에 적어 놨다.','No word came. So I put you down with the living.'),J('…맞게 적으셨네요.','…You got it right.')])
        }
        return false
      }
      if(facts.turns<2){
        const once=facts.turns<1
        if(ops.offer('turn'+facts.turns,post,once?'Wind it round once':'Wind it round twice',{time:1.1,reach:2.3,hands:'fence'})){
          facts.turns=once?1:2
          game.emit('wood',post)
          if(!once) ops.talk([F('한 번은?','And once more?')])
        }
        return false
      }
      if(facts.turns===2){
        // The end nearer the road, or the end nearer the house.
        const near=point(1.3,13.85),far=point(1.75,12.6)
        if(ops.offer('near',near,'Bring it back toward you',{time:.9,reach:2.6,front:.2,hands:'fence'})){
          facts.turns=3
          facts.hung=1
          ops.set('homeGate','barred')
          game.emit('wood',post)
          ops.save()
          ops.talk([F('…그래. 그래야 오는 사람이 열지.','…That’s it. So whoever comes home can open it.'),F('스물여섯 해를 고쳤는데 자꾸 주저앉더라.','Twenty-six years I’ve mended it. It kept sagging.'),F('둘이 하는 일이더라.','Turns out it takes two.')])
        }else if(ops.offer('far',far,'Push it through',{time:.6,reach:3,front:.2,cost:.35,hands:'fence'}))
          ops.talk([F('그럼 밖에서 못 연다.','Then nobody could open it from outside.')])
        return false
      }
      if(!facts.opened){
        ops.aim(point(0,13.2),'','Open it','')
        if(ops.offer('open',point(0,13.2),'Open the gate',{reach:2.4,time:.6,hands:'fence'})){
          facts.opened=1
          ops.set('homeGate','open',p)
          game.emit('door',post)
          follow(ops,'father')
        }
        return false
      }
      ops.aim(point(0,10.6),'','Go in','')
      return p.d<12.2
    },
    leave(ops){ops.set('homeGate','open')}
  },
  dishes:{
    resume(ops){
      const {basin}=street
      ops.field.props=[{kind:'basin',x:basin.x,d:basin.d,y:.4}]
      for(let i=0;i<4;i++) ops.prop('mine'+i,'bowl',basin.x-.62+(i%2)*.18,basin.d+.35+(i>>1)*.2,{y:.02})
    },
    update(ops,dt){
      const {facts,game,p}=ops,done=game.destination==='minjae'
      if(done){
        if(ops.once('washed',[F('설거지는?','And the dishes?'),J('민재네서 하고 왔어요.','I did them. At Min-jae’s.'),F('…잘했다.','…Good.')])) return false
        return idle(ops)
      }
      facts.clean??=0
      ops.aim(facts.clean<2?street.basin:null,'','Do the dishes','')
      ops.once('four',[J('…왜 네 개예요?','…Why are there four bowls?'),F('네 식구니까.','There are four of us.')])
      if(facts.clean<2){
        if(idle(ops) && ops.offer('dish'+facts.clean,street.basin,facts.clean?'Wash the small one':'Wash the bowls',{time:1.7,reach:2.2,height:.5,hands:'meal'})){
          facts.clean++
          game.emit('ceramic',street.basin)
          for(let i=0;i<(facts.clean===1?3:4);i++) ops.unprop('mine'+i)
          ops.talk(facts.clean===1?[F('은지가 시키디?','Did Eun-ji put you up to it?'),J('내기에서 졌어요.','I lost a bet.')]:[F('걔한텐 나도 못 이겼다.','I never beat her either.')])
        }
        return false
      }
      return idle(ops)
    }
  },
  names:{
    enter(ops){
      const girl=ops.who('girl'),[x,d]=seats[5]
      if(ops.clock<.3) Object.assign(girl,{x,d})
      else ops.send(girl,[[-.2,9],[x,d]],3)
      girl.settled={x,d,face:street.slate,seated:true}
      ops.facts.name=0
      ops.talk([N('늦으셨어요, 아저씨.','You’re late, mister.'),J('대문 다느라.','I was hanging a gate.'),N('자, 이름 부르자. 대답 못 하시는 분은?','All right, names. And if somebody can’t answer?'),C('우리가 해요!','We do it for them!')])
    },
    update(ops,dt){
      const {facts,game,p}=ops,list=roster(ops),at=point(-.1,8.9),near=distance(p,at)<2.6
      ops.aim(near?null:at,'Mi-na’s class','Read them the names',facts.name?facts.name+' of '+list.length:'')
      for(const a of ops.people) if(a.settled && !a.path && !a.still) a.still={x:a.settled.x,d:a.settled.d,face:a.settled.face??street.slate,seated:!!a.settled.seated}
      if(!idle(ops)) return false
      if(near) game.held='roster'
      const next=list[facts.name]
      if(!next) return ops.elapsed('names',dt)>1.6
      if(near && ops.offer('name'+facts.name,point(p.x+Math.sin(p.yaw),p.d+Math.cos(p.yaw)),next.en,{front:-1,height:1.4,reach:3})){
        facts.name++
        ops.talk([J(next.ko+'.',next.en+'.'),...next.answer])
      }
      return false
    }
  },
  write:{
    update(ops,dt){
      const {facts,game,p}=ops,her=ops.who('mina')
      if(!facts.chalk){
        ops.aim(her,'Mi-na','Take the chalk','')
        if(ops.once('next',[N('한 분이 빠졌는데요.','There’s somebody missing.'),J('…다 불렀어.','…That’s everyone.'),N('‘다음에’ 하셨잖아요. 스물다섯 해 됐어요.','You said “next time.” That was twenty-five years ago.')])) return false
        if(idle(ops) && ops.offer('chalk',her,'Take the chalk',{reach:2.8,time:.5,hands:'company'})){
          facts.chalk=1
          game.held='chalk'
          her.still={x:-.75,d:4.95,face:street.slate}
          ops.save()
          ops.talk([N('반 토막이에요.','It’s only half a stick.'),J('반으로 쪼개면 두 개야.','Break it in half and there are two.')])
        }
        return false
      }
      if(!facts.written){
        ops.aim(street.writing,'','Write her name','')
        game.held=game.lesson?null:'chalk'
        if(!facts.begun){
          if(distance(p,street.writing)<1.5 && idle(ops) && ops.offer('begin',street.slate,'Write on the board',{reach:3,height:1.4})) facts.begun=1
          return false
        }
        ops.seat??={...street.writing,eye:1.57,fixed:true,face:street.slate}
        p.pitch+=(-.02-p.pitch)*(1-Math.exp(-dt*5))
        if(ops.elapsed('settle',dt)<1) return false
        const over=ops.write('은지',eunji,'Write Eun-ji’s name')
        if(game.lesson) game.lesson.wall=onBoard
        ops.field.chalk?.(eunji.map(([,...points])=>[0,...points]),over?eunji.length:game.lesson?.count??0)
        if(!over) return false
        facts.written=1
        ops.talk([Y('은, 지.','Eun. Ji.'),Y('누구예요?','Who’s that?'),J('…한 선생님.','…Teacher Han.'),C('네!','Here!')])
        return false
      }
      game.held=null
      return idle(ops) && ops.elapsed('last',dt)>4.5
    }
  }
}

export const epilogue={
  version:1,
  own:true,
  reserves:0,
  poses:[[street.start.x,street.start.d,south,0],[.6,57,south,0],[.2,44,south,0],[.2,36.6,south,0],[.2,30,south,0],[.2,17,south,0],[0,11.8,south,0],[.2,10,south,0],[-.1,8.7,south,0]],
  voices:{'Yeong-i':'girl',Dol:'dol','Ok-bun':'okbun',Printer:'printer','Min-jae’s mother':'minmother','Mi-ja':'mija','Old woman':'tmother',
    'Dae-hyun':'father','Mi-na':'mina','Bong-gu’s son':'boy',Children:'pupil1'},
  cast,
  things(ops){
    ops.put('homeGate','gate',0,street.gate.d,{w:2.4,l:.2,state:'open'})
    ops.game.kind=''
  },
  // Forty-six, and in no hurry on this street.
  steer(ops,input){return {...input,pace:(input.pace??1)*.82}},
  always(ops){
    for(const a of ops.people) if(a.settled && !a.path && !a.still) a.still={...a.settled,face:a.settled.face??street.slate}
  },
  beats
}
export {homecoming}
