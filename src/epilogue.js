import {bearing,distance,point} from './field.js'
import {play} from './cues.js'
import {letterSpot,onBoard,street} from './homecoming.js'
import {eunji} from './lesson.js'
import {festivities,guests} from './feast.js'

// August 1945. He walks home along the street of the day before market day,
// from the far end this time, with what his friends asked him to carry: a shop
// sign, a bag of salt, two pages, a letter and a book of names. Every stop is
// one of them handed over. Nobody here freed Korea. They heard it on the radio.
//
// What it remembers, from game.deeds and from how the raid ended:
//   salt lesson kite            the first chapters
//   printerFreed porterFreed boatmanFreed studentFreed namesKept   the prison
//   socks letterHeld dolSafe grandmotherSafe haeSuHome
//   notebookTaken taesikShot taesikLeft millSafe typeSaved chalkShared yunsOut
const line=who=>(ko,en)=>who+'|'+ko+'|'+en
const J=line('Jun-seo'),Y=line('Yeong-i'),D=line('Chan'),O=line('Ok-bun'),L=line('Printer'),B=line('Min-jae’s mother'),
  M=line('Mi-ja'),W=line('Old woman'),F=line('Dae-hyun'),N=line('Mi-na'),S=line('Bong-gu’s son'),C=line('Children'),
  U=line('Sun-deok'),K=line('Mak-dong'),R=line('Dol-i')
const deed=(ops,...ids)=>ids.some(id=>ops.game.deeds?.has(id))
const idle=ops=>!ops.game.queue.length
// The last line may still be sounding. Nobody has to stand and wait for the end of it.
const closing=ops=>ops.game.queue.length<2
const south=Math.PI,north=0
const near=(ops,at,r)=>distance(ops.p,at)<r
// Nam-il's letter reached Jun-seo's jacket, or never got written.
const letter=ops=>deed(ops,'letterHeld') || !!ops.game.raid && ops.game.raid.namIl!=='lost'

// Our roster, as this player left it. Whoever is there answers for himself, the
// teacher says where the others are, and the children answer for the dead.
// `who` is only for the player, who has met a great many people by now.
export function roster(ops){
  const {raid}=ops.game,list=[],valley=deed(ops,'letterHeld','legBound','armBound','heldFire','haeSuHome','chilBokHome')
  const add=(ko,en,who,...answer)=>list.push({ko,en,who,answer})
  const us=C('네!','Here!')
  add('이봉구','Lee Bong-gu','the smallest boy in the burning school',S('우리 아버지예요! …네!','That’s my dad! …Here!'))
  add('임성관','Im Seong-gwan','the printer',deed(ops,'printerFreed')?L('네. 아직 서 있네.','Here. Still on my feet.'):us)
  // On the prison register they were Go Tokushu, Cho Sui and Kin Eiki.
  if(raid || deed(ops,'porterFreed','boatmanFreed','studentFreed','namesKept')){
    add('고덕수','Go Deok-su','the porter from the prison',deed(ops,'porterFreed')?N('서울역에서 짐 나르세요.','He carries bags at Seoul Station.'):us)
    add('조수','Jo Su','the boatman from the prison',deed(ops,'boatmanFreed')?N('아직 배 저으세요. 이젠 낮에 건넌대요.','He still rows his boat. He crosses in daylight now.'):us)
    add('김영기','Kim Yeong-gi','the student from the prison',deed(ops,'studentFreed')?N('편지 왔어요. 살아 계세요.','He wrote to us. He’s alive.'):us)
    // Nobody ever learned what they were called. They had a knock.
    if(deed(ops,'namesKept')) list.push({ko:'',en:'Knock for the two brothers',knock:true,answer:[Y('그건 이름이 아니잖아요.','That’s not a name.'),J('그 형제 거야.','It was how the two brothers knocked.')]})
  }
  if(raid){
    add('오만수','Oh Man-su','the cart driver',raid.manSu==='home' && !deed(ops,'manSuFell')?raid.deokJae==='home' && !deed(ops,'deokJaeFell')?N('신의주에 계세요. 덕재 아저씨랑 아직도 수레를 끄세요.','He’s up in Sinuiju with Deok-jae. They still have the cart.'):N('신의주에 계세요. 아직도 수레를 끄세요.','He’s up in Sinuiju. He still has his cart.'):us)
    if(raid.deokJae!=='home' || deed(ops,'deokJaeFell')) add('김덕재','Kim Deok-jae','from the company',us)
  }
  if(valley) add('정해수','Jeong Hae-su','the miller’s son from the company',deed(ops,'haeSuHome')?N('방앗간 하세요. 편지도 직접 쓰셨어요.','He has his mill back. He wrote to us himself.'):us)
  add('장연이','Jang Yeon-i','the miller’s girl from Willow Hollow',deed(ops,'millSafe')?N('작년에 딸 낳았어요.','She had a little girl last year.'):us)
  // Two children from Willow Hollow, and what each of them took from him.
  if(deed(ops,'chalkShared')) add('강분이','Kang Bun-i','who has a piece of Eun-ji’s chalk',N('용정에서 선생님 해요. 그 분필, 아직 갖고 있대요.','She teaches in Yongjeong. She still has that piece of chalk.'))
  if(deed(ops,'yunsOut')) add('윤갑수','Yun Gap-su','the boy you warned in time',N('의원 차렸대요. 아저씨 덕분이래요.','He’s a doctor now. He says it’s thanks to you.'))
  // The other one has the same name, and has come through a river.
  if(!deed(ops,'dolSafe')) add('찬이','Chan','the boy from Spring Hollow',R('…그건 제가 할게요. 저도 강을 건넜으니까.','…I’ll take that one. I crossed a river too.'),R('네!','Here!'))
  // A name somebody asked for in time, or the only thing they knew to write.
  deed(ops,'grandmotherSafe')?add('간난이','Gan-nan','the grandmother with the soy sauce',us):
    add('샘골 할머니','The grandmother from Spring Hollow','',Y('이름이 없어요.','There’s no name.'),J('…아무도 안 여쭤봤어.','…Nobody asked her.'),us)
  add('순아','Sun-a','from Willow Hollow',Y('몇 살이에요?','How old is she?'),J('두 살.','Two.'),us)
  add('남일','Nam-il','the ferryman, Mi-ja’s son',us)
  add('이동욱','Lee Dong-wook','who wanted a noodle shop',us)
  add('최성호','Choi Seong-ho','who counted everybody but himself',us)
  // She has known for a long time. Today she says it for him.
  add('박민재','Park Min-jae','your friend',ops.facts.told||ops.game.destination==='minjae'?B('네.','Here.'):us)
  return list
}
// What Ok-bun has set in type, with her father at the end of the line. For the
// grandmother she only had the village she came from.
const set={'샘골 할머니':'샘골댁','임성관':''}
// The open page of the book, with his finger on the name he is reading.
const book=(list,at)=>{
  const page=Math.min(Math.floor(at/16),Math.floor((list.length-1)/16))*16
  return {kind:'roster',names:list.slice(page,page+16).map(({ko})=>ko==='임성관'?ko:set[ko]??ko),finger:at<list.length?at-page:null}
}
const marks={...point(street.tally.x,4.1),y:.55}
// Empty, one measure, two.
const saltjar=ops=>{
  const n=ops.facts.measures??0
  for(let i=0;i<3;i++) if(i!==n) ops.unprop('saltjar'+i)
  ops.prop('saltjar'+n,'jar',street.platform.x+.6,street.platform.d+.42,{y:.42,spec:{size:.8,salt:n}})
}
const printed=ops=>[...roster(ops).map(({ko})=>set[ko]??ko).filter(Boolean),'임성관']

const seats=[[23.4,26.2],[24.5,26.9],[26.3,26.4],[28.1,26.6],[25.5,27.6]],girlSeat=[24.5,28.2]
// Where each of them ends up, behind the school.
const yard={okbun:[22.6,28.4],printer:[23.4,28.9],dol:[21.9,27.4],mija:[27.8,29],minmother:[28.4,28],father:[21,26.2]}
const sits=new Set(['printer','mija','minmother','father'])
const toSchool=[[.6,29.4],[8.8,29.2],[11.6,18.6],[19.6,18.2],[20.7,24.4]]
function cast(ops){
  const add=(name,role,x,d,props)=>ops.cast(name,role,x,d,{fixed:true,watch:false,...props})
  guests(add)
  add('girl','child',1.5,60.2,{seed:47,speed:4.1,still:{x:1.5,d:60.2,face:'player'}})
  add('okbun','woman',-3.95,48.6,{activity:'daughter',seed:52,still:{x:-3.95,d:48.6,face:'player'}})
  if(deed(ops,'printerFreed')) add('printer','man',.6,48.3,{elder:true,seed:93,still:{x:.6,d:48.3,yaw:north,seated:true}})
  if(deed(ops,'dolSafe')) add('dol','man',street.lamps.x,street.lamps.d,{seed:44,yaw:.4,pose:'clap',glad:true,still:{...street.lamps,yaw:.4}})
  add('minmother','woman',-5.4,38.8,{elder:true,seed:205,still:{x:-5.4,d:38.8,yaw:Math.PI/2,seated:true}})
  add('mija','woman',street.shop.x,street.shop.d,{elder:true,seed:191,still:{...street.shop,face:'player'}})
  add('tmother','woman',street.bench.x,street.bench.d,{elder:true,seed:133,still:{...street.bench,yaw:-.7,seated:true}})
  add('father','father',street.father.x,street.father.d,{elder:true,still:{...street.father,yaw:south}})
  // The teacher stands among her class, where he sees her when he reads to them.
  add('mina','woman',26.8,27.7,{seed:14,still:{x:26.8,d:27.7,face:'player'}})
  for(const [i,name] of ['pupil0','pupil1','pupil2','pupil3','boy'].entries()){
    const [x,d]=seats[i]
    add(name,'child',x,d,{seed:[89,21,32,131,60][i],still:{x,d,face:street.slate,seated:true}})
  }
  // Eun-ji's three students, who still have not been let out.
  add('sundeok','woman',26.5,29.7,{seed:23,still:{x:26.5,d:29.7,face:street.slate}})
  add('makdong','man',25.4,30,{seed:31,still:{x:25.4,d:30,face:street.slate}})
  add('doli','man',24.2,29.9,{seed:12,still:{x:24.2,d:29.9,face:street.slate}})
}
// Everybody he has spoken to walks over to the school, in their own time.
function follow(ops,...names){
  for(const name of names){
    const a=ops.who(name)
    if(!a) continue
    ;(ops.facts.gone??=[]).push(name)
    a.holding=null
    if(ops.clock<.3) Object.assign(a,{x:yard[name][0],d:yard[name][1]})
    else ops.send(a,[...toSchool.filter(([x,d])=>d<a.d+4),yard[name]],a.elder?1.75:2.2)
  }
}

// He knocks, as they all did through the wall at night, and the class knocks
// back whatever he knocked.
function knocked(ops,at,label,dt){
  const taps=ops.taps??=[],{game}=ops
  if(ops.echo===undefined){
    if(ops.offer('knock',at,label,{front:-1,height:1.4,reach:3})){
      taps.push(ops.clock)
      game.emit('tap',at)
    }
    if(taps.length && ops.clock-taps.at(-1)>1.3) ops.echo=0
    return false
  }
  const from=ops.echo
  ops.echo+=dt
  for(const time of taps) if(from<=time-taps[0] && ops.echo>time-taps[0]) game.emit('tap',ops.who('pupil1'))
  if(ops.echo<taps.at(-1)-taps[0]+1.2) return false
  ops.taps=ops.echo=undefined
  return true
}
const beats={
  arrive:{
    resume(ops){ops.field.hang?.()},
    update(ops,dt){
      const {p,facts}=ops
      ops.aim(point(0,58),'','Walk home','')
      if(p.d<67.4 && ops.once('pig',[Y('빨리요! 오늘 돼지 잡아요!','Come on! They’re roasting a pig!'),J('돼지를? 누가 내는데?','A pig? Who’s paying?'),Y('나라에서요!','The government!'),
        J('…어느 나라?','…Whose government?'),Y('우리나라요.','Ours.')])) return false
      // He has opened his bundle here a hundred times.
      const free=Y('할아버지, 거기선 이제 안 서도 돼요.','You don’t have to stop there for the police any more, mister.')
      if(near(ops,street.post,4.4) && idle(ops) && !facts.bundle && ops.offer('bundle',street.post,'Open your bundle for the police',{time:.8,reach:3,hands:'papers'})){
        facts.bundle=1
        ops.talk([...ops.said('stop')?[]:[free],J('…손이 먼저 그러네.','…My hands did it by themselves.')])
        ops.once('stop')
      }else if(p.d<61.6 && idle(ops)) ops.once('stop',[free])
      return p.d<59.4 && idle(ops)
    }
  },
  sign:{
    enter(ops){
      // She waits on the far side of the stall, where he sees her while he works.
      ops.guide(ops.who('girl'),[[.9,57],[1.1,54.6],[1.5,52.4]],2.6)
    },
    resume(ops){ops.field.hang?.(ops.facts.ropes)},
    update(ops,dt){
      const {facts,p,game}=ops,{noodles,ropes}=street
      if(!facts.ropes){
        ops.aim(point(noodles.x-.6,noodles.d+1),'An empty stall','Hang up Dong-wook’s shop sign, as you promised','')
        if(ops.elapsed('girl',dt)>1.6 && ops.once('whose',[J('그런데 넌 아버지가 누구냐?','Who’s your father, then?'),Y('돌이요. 할아버지가 강에서 건져 주셨대요.','Dol-i. He says you pulled him out of the river.'),
          J('…네가 돌이 딸이구나.','…So you’re Dol-i’s girl.')])) return false
        if(!ops.said('whose')) return p.d<50
        if(closing(ops) && ops.offer('unwrap',noodles,'Unwrap the sign',{time:1.2,reach:3,hands:'papers'})){
          facts.ropes=[.12,.12]
          ops.field.hang?.(facts.ropes)
          game.emit('wood',noodles)
          ops.talk([Y('이, 준, 면, 옥.','Lee. Jun. Noodles.'),J('이는 이동욱, 준은 나. 둘이 국숫집 하기로 했거든.','Lee is Lee Dong-wook. Jun is me. We were going to have a noodle shop.')])
          ops.save()
        }
        return p.d<50
      }
      if(facts.hung){
        // Two knots, in silence, and then what he has to say to a friend.
        const n=facts.knots??0
        if(n>1) return play(ops,'late',dt,[.8,[J('…내일 단다고 했는데. 내가 늦었지.','…I told him I’d hang it tomorrow. I’m the one who’s late.')],2.4]) || p.d<50
        ops.aim(ropes[n],'','Tie it off','')
        if(closing(ops) && ops.offer('knot'+n,ropes[n],'Tie this side',{time:1.5,reach:2.1,front:.1,height:1.6,hands:'fence'})) facts.knots=n+1,game.emit('cloth',ropes[n]),ops.save()
        return p.d<50
      }
      ops.aim(point(noodles.x,noodles.d+1),'',undefined,'Hold E on a rope to pull that side up')
      const [a,b]=facts.ropes,tilt=a-b
      for(const [i,rope] of ropes.entries()) ops.offer('rope'+i,rope,'Pull this side up',{time:9,reach:2.1,front:.1,height:1.6,hands:'fence'})
      const pulling=ops.active && ops.holding?.startsWith('rope')
      if(pulling){
        const i=+ops.holding.slice(4)
        facts.ropes[i]=Math.min(1.16,facts.ropes[i]+dt*.34)
        facts.pulling=1
        ops.field.hang?.(facts.ropes)
        return false
      }
      if(facts.pulling){
        facts.pulling=0
        game.emit('wood',noodles)
        const high=Math.max(...facts.ropes)
        if(high>1.1){
          facts.ropes[a>b?0:1]=.86
          ops.field.hang?.(facts.ropes)
          ops.talk([Y('너무 높아요!','Too high!')],true)
        }else if(Math.min(...facts.ropes)>.88 && Math.abs(tilt)<.09){
          facts.hung=1
          ops.save()
          ops.talk([Y('됐다! 그 아저씨는 언제 와요?','That’s it! When’s he coming?'),J('…못 와. 스물다섯 해 전에 죽었어.','…He isn’t. He died twenty-five years ago.')],true)
        }else if(high>.8 && idle(ops)) ops.talk([tilt>0?Y('왼쪽이 높아요!','Left side’s too high!'):Y('오른쪽이 높아요!','Right side’s too high!')])
      }
      return p.d<50
    }
  },
  print:{
    enter(ops){
      ops.guide(ops.who('girl'),[[.6,51.6],[.3,50.2],[.7,46.4]],3)
    },
    resume(ops){ops.field.print?.(printed(ops),[printed(ops).length-1,0],!ops.facts.corner)},
    update(ops,dt){
      const {p,facts,game}=ops,dol=ops.who('dol')
      if(dol?.pose==='clap') Object.assign(dol,{pose:null,still:{...street.lamps,face:'player'}})
      if(dol && distance(p,dol)<5.6 && idle(ops)) ops.once('lamps',[D('저 샘골 찬이예요. 등불 세던 애요.','I’m Chan, from Spring Hollow. I’m the boy who counted the lanterns.'),
        J('…오늘은 몇 개냐?','…How many today?'),D('스물둘이요. 이젠 소리 내도 되잖아요.','Twenty-two. And I can say it out loud now.')])
      const range=distance(p,street.board)
      ops.aim(range<3.4?null:point(street.board.x+.3,street.board.d+1.7),'Ok-bun',facts.asked?'Find her father’s name':'See what Ok-bun, the printer’s daughter, has printed',
        facts.asked&&!facts.found?'One letter lies on its side. Look at it and press E':'')
      if(p.d<43) return true
      if(!facts.asked){
        if(range<4.6 && idle(ops)){
          facts.asked=1
          ops.talk([...ops.who('printer')?[O('아버지, 준서 씨예요. 감옥에서 꺼내 준.','Father, it’s Jun-seo. He got you out of prison.'),L('…덕분에 아직 서 있네.','…Still on my feet, thanks to you.')]:[],
            O('준서 씨. 책에 적힌 이름, 다 찍었어요.','Jun-seo. I’ve printed every name in your book.'),
            ...deed(ops,'typeSaved')?[O('그날 빼낸 활자예요. 하나도 안 잃어버렸어요.','It’s the type we carried out that day. I never lost a piece.')]:[],
            O('우리 아버지 이름 찾아봐요. 한 글자가 누웠어요.','Find my father’s name. One letter is lying down.')])
        }
        return false
      }
      if(facts.found){
        // Father and daughter don't need him for the rest of it.
        ops.aim(null,'',undefined,'')
        const corner=point(street.board.x+.62,street.board.d+.1)
        if(!facts.corner && ops.offer('corner',corner,'Press the loose corner down',{time:2.4,reach:3.2,front:.4,height:1.1,hands:'lay'})){
          facts.corner=1
          game.emit('cloth',corner)
          ops.field.print?.(printed(ops),[printed(ops).length-1,0],false)
        }
        return !!facts.corner || closing(ops)
      }
      const at=ops.letter=letterSpot(printed(ops).length-1,0)
      const turn=bearing(p,at)-p.yaw,rise=Math.atan2(at.y-p.y,distance(p,at))-p.pitch
      const off=Math.hypot(Math.atan2(Math.sin(turn),Math.cos(turn)),rise)
      const long=ops.elapsed('letter',closing(ops)?dt:0)
      if(long>15) ops.chat('hint',[O('맨 끝 이름이요.','Try the very last name.')])
      if(closing(ops) && ops.offer('this',street.board,'This one',{reach:3.4,front:.55,height:1.5})){
        if(off<.085 || long>36){
          facts.found=1
          ops.save()
          ops.talk(ops.who('printer')?[J('…여기. 선 사람이 누웠네.','…Here. The standing man’s lying down.'),O('아버지 이름이에요. 좀 누우시라고요.','It’s your name. I’m telling you to lie down.'),L('…세워 놔라.','…Stand him up.')]:
            [J('임, 성, 관. …선 사람이 누웠네.','Im Seong-gwan. …The standing man’s lying down.'),O('평생 서서 일하셨잖아요. 좀 누우시라고.','He worked on his feet all his life. He can lie down now.')])
        }else{
          facts.wrong=(facts.wrong??0)+1
          ops.talk([facts.wrong%2?O('그건 서 있어요.','That one’s standing.'):O('다리를 봐요, 다리.','Look at the legs. The legs.')])
        }
      }
      return false
    },
    leave(ops){follow(ops,'okbun','printer','dol')}
  },
  table:{
    enter(ops){ops.guide(ops.who('girl'),[[.4,42],[.3,34]],3)},
    resume(ops){
      ops.prop('table','table',street.platform.x,street.platform.d,{y:.43})
      for(const i of [0,1]) ops.prop('bowl'+i,ops.facts.eaten&&i?'bowl':'rice',street.platform.x-.22+i*.44,street.platform.d,{y:.73})
      saltjar(ops)
      if(ops.facts.salted) ops.prop('salt','sack',street.platform.x+.55,street.platform.d-.5,{y:.42})
    },
    update(ops,dt){
      const {p,facts,game}=ops,her=ops.who('minmother'),knows=game.destination==='minjae'
      if(facts.done) return closing(ops)
      ops.aim(facts.sat?null:street.meal,'Min-jae’s mother',undefined,'')
      if(!ops.said('min')){
        if(near(ops,street.meal,4.6) && closing(ops)) ops.once('min',[B('민재냐?','Min-jae?'),J('준서예요.','It’s Jun-seo.'),B('알아. 그냥 불러 본 거야.','I know. I just like saying it.')])
        return p.d<33
      }
      if(!facts.salted){
        ops.title='Give her the salt'
        if(closing(ops) && ops.offer('salt',her,'Give her the salt Min-jae went for',{time:.8,reach:3.2,height:.7,front:.2,hands:'lay'})){
          facts.salted=1
          ops.prop('salt','sack',street.platform.x+.55,street.platform.d-.5,{y:.42})
          ops.save()
          ops.talk([J('민재가 사 온다던 소금이에요.','This is the salt Min-jae said he’d bring you.'),
            ...deed(ops,'salt')?[B('소금은 그때 네가 갖다줬잖니.','But you brought me salt that spring.'),J('이건 민재가 내는 거예요.','This is from Min-jae.')]:[],
            B('이놈이 어디까지 갔다 온 거야.','How far did that boy go for it?'),J('바다까지요.','All the way to the sea.'),B('…그럼 좋은 소금이네.','…Then it’s good salt.')])
        }
        return p.d<33
      }
      // She talks about how far it is while he fills it.
      const n=facts.measures??0,jar=point(street.platform.x+.6,street.platform.d+.42)
      if(n<1){
        ops.aim({...jar,y:.75},'','Fill her salt jar','')
        if(ops.offer('measure'+n,jar,'Fill the salt jar',{time:2,reach:3.2,front:.1,height:.7,hands:'ladle'})) facts.measures=n+1,saltjar(ops),game.emit('cloth',jar)
        return p.d<33
      }
      if(!facts.sat){
        // The bowl waits until she has finished about the salt.
        if(!ops.said('second') && !closing(ops)) return p.d<33
        if(ops.once('second',knows?[B('거기 앉아. 이제 네 자리야.','Sit there. It’s your place now.')]:[B('거긴 민재 자리다. 오늘 장날이잖니.','That’s Min-jae’s place. It’s market day.')])) return false
        ops.title=knows||facts.told?'Have something to eat':'Give her Min-jae’s two pages'
        if(!knows && !facts.told) ops.aim(her,'Min-jae’s mother',ops.title,'Or only sit down with her')
        if(!closing(ops)) return p.d<33
        // Two pages, with nothing on them but his own name.
        if(!knows && !facts.told && ops.offer('pages',her,'Give her Min-jae’s two pages',{time:.9,reach:3.2,height:.7,front:.2,hands:'papers'})){
          facts.told=1
          ops.save()
          ops.talk([J('감옥에서 쓴 거예요. 이름 대라고 했을 때.','He wrote this in prison. They’d told him to give them names.'),B('…박민재. 박민재. 박민재.','…Park Min-jae. Park Min-jae. Park Min-jae.'),
            J('남의 이름은 하나도 안 적었어요.','He didn’t write down one name but his own.')])
          return false
        }
        if(ops.offer('sit',street.place,knows?'Sit in Min-jae’s place':'Sit down beside his place',{reach:2.6,height:.5,front:.1,
          // Looking at the empty place is choosing it.
          cost:Math.cos(bearing(p,her)-p.yaw)>Math.cos(bearing(p,street.place)-p.yaw)?1.25:0})){
          facts.sat=1
          if(!knows && !facts.told) ops.talk([J('장이 멀어요.','It’s a long way to market.'),B('그러게. 멀더라.','So it is.')])
        }
        return p.d<33
      }
      ops.seat??={x:-3.62,d:38.45,eye:1.12,fixed:true,face:her}
      if(!facts.eaten){
        game.held='rice'
        if(ops.offer('eat',her,'Eat',{time:1.7,reach:4,front:-1,height:.7})){
          facts.eaten=facts.finished=1
          ops.prop('bowl1','bowl',street.platform.x+.22,street.platform.d,{y:.73})
        }
        return false
      }
      if(!facts.finished){
        game.held='rice'
        if(ops.offer('rest',her,'Eat it all',{time:2.6,reach:4,front:-1,height:.7})) facts.finished=1
        return false
      }
      if(knows && !facts.washed){
        game.held='bowl'
        if(ops.offer('wash',her,'Wash the bowls',{time:2.2,reach:4,front:-1,height:.7})){
          facts.washed=1
          game.emit('ceramic',p)
          ops.talk([B('손님이 무슨 설거지야.','Guests don’t do the dishes.'),J('약속했어요.','I promised.')])
        }
        return false
      }
      game.held=null
      facts.done=1
      return false
    },
    leave(ops){
      ops.seat=null
      ops.game.held=null
      if(ops.facts.told || ops.game.destination==='minjae') follow(ops,'minmother')
    }
  },
  letter:{
    update(ops,dt){
      const {p,facts}=ops,her=ops.who('mija'),kept=letter(ops)
      ops.aim(facts.read?null:her,'Mi-ja',undefined,'')
      if(!facts.greeted){
        if(!near(ops,her,4.2) || !closing(ops)) return p.d<28
        facts.greeted=1
        ops.talk([M('봐라. 내가 썼다.','Look. I wrote that myself.')])
        return false
      }
      if(!closing(ops)) return facts.read && p.d<28
      if(!facts.given){
        if(kept){
          ops.title='Give her the letter from her son Nam-il'
          if(!ops.offer('give',her,'Give her Nam-il’s letter',{time:.8,reach:2.8,hands:'papers'})) return p.d<28
          her.holding='letter'
          ops.talk([J('남일이 형이 맡겼어요. 자기가 못 오면 드리라고.','Nam-il left it with me, in case he couldn’t come himself.'),M('…이젠 내가 읽는다.','…I can read it myself now.')])
        }else ops.talk([J('남일이 형이 저도 강을 건네줬어요.','Your Nam-il took me over the river, too.'),M('…많이도 건네줬더라.','…He took a great many of them.')])
        facts.given=1
        ops.save()
        return false
      }
      if(!facts.read){
        // Slowly, with her finger under the line. She doesn't want help.
        if(kept && !play(ops,'reading',dt,[1.4,[M('어, 머, 니.','Mo. Ther.')],...deed(ops,'socks')?[[M('버선은. 딱. 맞습니다.','The socks. Fit. Just right.')]]:[],
          [M('찾아와도. 됩니다.','You can come. And find me.')],2.4,[M('…틀린 데가 하나도 없네.','…Not one mistake in it.')]])) return p.d<28
        facts.read=1
        ops.save()
      }
      return closing(ops)
    },
    leave(ops){follow(ops,'mija')}
  },
  asked:{
    enter(ops){ops.guide(ops.who('girl'),[[.2,24],[-.2,17],[-.7,15]],3)},
    update(ops,dt){
      const {p,facts,game}=ops,her=ops.who('tmother')
      ops.aim(facts.answered?point(-.2,17):facts.asking?her:point(.9,25.4),facts.asking&&!facts.answered?'Tae-sik’s mother':'','Go home to Father','')
      if(near(ops,her,4.4) && idle(ops) && p.d<29) ops.once('asks',[W('준서냐. 나 태식이 에미다.','Jun-seo? I’m Tae-sik’s mother.'),W('그 책에 우리 태식이도 있나?','Is my Tae-sik in that book of yours?')])
      // A checkpoint in the middle of her answer would lose the rest of it.
      if(p.d<17.5 && idle(ops)) return true
      if(!ops.said('asks') || !idle(ops)) return false
      facts.asking=1
      if(facts.answered) return true
      game.held='roster'
      ops.hint='Or walk on'
      if(ops.offer('answer',her,'Open the book and look',{time:1.3,reach:4.8,height:.7,front:.1,hands:'papers'})){
        facts.answered=1
        game.held=null
        ops.talk(deed(ops,'taesikShot')?[J('…없어요. 버들골에서 죽었어요. 저도 거기 있었어요.','…No. He died in Willow Hollow. I was there.'),W('…혼자는 아니었구나.','…Then he wasn’t alone.')]:
          deed(ops,'notebookTaken')?[J('…없어요. 버들골에서 헤어지고는 못 봤어요. 그래도 태식이 수첩 덕에 산 사람들이 있어요.','…No. I never saw him again after Willow Hollow. But his notebook saved people’s lives.'),W('…그럼 됐다.','…That’ll do.')]:
            [J('…없어요. 마지막에 어머니 얘기를 했어요.','…No. The last time I saw him, he talked about you.'),W('…그럼 됐다.','…That’ll do.')])
      }
      return false
    }
  },
  gate:{
    resume(ops){if(!ops.facts.met) ops.who('father').still={...street.father,yaw:south}},
    update(ops,dt){
      const {p,facts,game}=ops,him=ops.who('father'),post=point(1.3,13.2)
      const word=game.destination==='father'
      if(!facts.met){
        ops.aim(him,'Home',undefined,'')
        if(!near(ops,him,3.4) || !idle(ops)) return false
        facts.met=1
        him.still={...street.father,face:'player'}
        return false
      }
      // Twenty-six years, and neither of them is a talker.
      if(!play(ops,'home',dt,[1.2,[F('왔냐.','You’re back.'),J('…네.','…Yes.')],2.2,
        [J('어머니가 해 지기 전에 오랬는데.','Mother said to be home before dark.'),F('아직 안 졌다. 여기 좀 잡아라.','It isn’t dark yet. Hold this for me.')]])) return false
      ops.aim(facts.turns===3?null:post,'','Hang the gate with Father',facts.turns===2?'The last turn has a side. Stand where you want the end':'')
      if(!facts.turns){
        // He takes the weight and Father looks for the pin. That takes as long as it takes.
        if(ops.active && ops.holding==='hold' && Math.floor(ops.held/.9)!==Math.floor((ops.held-dt)/.9)) game.emit('wood',post)
        if(ops.offer('hold',post,'Hold the gate up',{time:2.4,reach:2.4,hands:'fence'})){
          facts.turns=.5
          game.emit('wood',post)
          ops.talk([word?F('대문부터 달자는 기별은 받았다.','I got your message. The gate first, you said.'):F('혼자 다니까 자꾸 기울더라.','On my own it kept coming out crooked.')])
        }
        return false
      }
      if(facts.turns<2){
        const once=facts.turns<1
        if(ops.offer('turn'+facts.turns,post,once?'Wind it round once':'Wind it round twice',{time:1.7,reach:2.4,hands:'fence'})){
          facts.turns=once?1:2
          game.emit('wood',post)
          if(!once) ops.talk([F('한 번은?','And the last turn?')])
        }
        return false
      }
      if(facts.turns===2){
        // The end nearer to him, or the end nearer to the house.
        // Whichever one he looks straight at.
        if(!closing(ops)) return false
        const mine=point(1.3,13.85),far=point(.7,12.4),off=q=>Math.cos(bearing(p,q)-p.yaw)
        // Twice is enough of a joke: after that there is only one way to do it.
        const beyond=(facts.through??0)<2 && off(far)>off(mine)
        if(!beyond && ops.offer('near',mine,'Bring the end toward you',{time:.9,reach:2.6,front:.2,hands:'fence'})){
          facts.turns=3
          facts.tied=1
          ops.set('homeGate','barred')
          game.emit('wood',post)
          ops.save()
          ops.talk([F('그래. 그래야 네 손으로 풀지.','That’s it. So yours is the hand that can undo it.')])
        }else if(beyond && ops.offer('far',far,'Push the end through',{time:.6,reach:3,front:.9,hands:'fence'})){
          facts.through=(facts.through??0)+1
          ops.talk([F('그럼 밖에서 못 연다. 너도.','Then nobody gets in from outside. You either.')])
        }
        return false
      }
      if(!facts.opened){
        ops.aim(point(0,13.2),'','Open it','')
        if(ops.offer('open',point(0,13.2),'Untie it and go in',{reach:2.4,time:.7,hands:'fence'})){
          facts.opened=1
          ops.set('homeGate','open',p)
          game.emit('door',post)
          ops.send(him,[[.2,13.6],[.1,11.4],[.9,7.2],[1.2,4.6]],1.7)
          ops.guide(ops.who('girl'),[[-.3,13.6],[-.4,11],[-1.4,7]],3)
        }
        return false
      }
      ops.aim(point(0,10.4),'','Go in','')
      return p.d<12 && closing(ops)
    },
    leave(ops){ops.set('homeGate','open')}
  },
  dishes:{
    resume(ops){
      const {basin}=street
      ops.field.marks?.(ops.facts.rubbed?1:0)
      ops.field.props=[{kind:'basin',x:basin.x,d:basin.d,y:.4}]
      if(!ops.facts.clean) for(let i=ops.facts.washedUp??0;i<4;i++) ops.prop('mine'+i,'bowl',basin.x+.52+(i%2)*.18,basin.d+.1+(i>>1)*.2,{y:.02})
    },
    update(ops,dt){
      const {facts,game}=ops,him=ops.who('father')
      if(him && !him.path && him.still?.x!==1.2) him.still={x:1.2,d:4.6,face:'player'}
      if(!facts.clean){
        ops.aim(street.basin,'','','')
        if(near(ops,street.basin,4.5) && closing(ops) && !him.path) ops.once('four',[J('…왜 네 개예요?','…Why are there four bowls?'),F('네 식구니까.','There are four of us.')])
        // One at a time. There are four, and it was only ever one he owed her.
        const n=facts.washedUp??0
        if(ops.active && ops.holding?.startsWith('dish') && Math.floor(ops.held/.62)!==Math.floor((ops.held-dt)/.62)) game.emit('slosh',street.basin)
        if(ops.offer('dish'+n,street.basin,['Wash a bowl','And the second','And the third','And the last'][n],{time:1.9,reach:2.2,height:.5,front:.1,hands:'wash'})){
          facts.washedUp=n+1
          ops.unprop('mine'+n)
          game.emit('ceramic',street.basin)
          if(n===2) ops.talk([F('은지가 시키디?','Did Eun-ji put you up to it?'),J('…나라 찾으면 한다고 했거든요.','…I told her I’d do them when we got the country back.')])
          if(n===3) facts.clean=1,ops.save()
        }
        return false
      }
      if(!facts.counted){
        ops.aim(marks,'','Look at the wall','')
        // They are on the yard side of it.
        if(!closing(ops) || ops.p.d<3.9) return false
        // Six times five, with his finger on the wall.
        if(ops.offer('count',street.tally,'Count the marks',{time:3.6,reach:1.6,height:.55,front:.2,hands:'lay',kneel:.3})){
          facts.counted=1
          ops.save()
        }
        return false
      }
      if(!facts.rubbed){
        // The marks are hers. What they told him is said once, and left alone.
        if(!play(ops,'marks',dt,[[J('…서른.','…Thirty.')],.8,[F('은지가 그은 건 서른하나였다.','Eun-ji made thirty-one.'),F('감옥에서 와 보니 하나가 없어.','I came home from prison and one was gone.'),
          F('그래서 네가 살아 있는 줄 알았다.','That’s how I knew you were alive.')],4])) return void ops.aim(ops.facts.cue.marks?him:null,'Father','Look at the wall','')
        ops.aim(marks,'','Rub one out','')
        if(ops.p.d<3.9) return false
        if(ops.offer('rub',street.tally,'Rub one out',{reach:1.6,height:.55,front:.2,time:.8,hands:'lay',kneel:.3})){
          facts.rubbed=1
          game.emit('cloth',street.tally)
          ops.field.marks?.(1)
          ops.save()
          ops.talk([J('…스물아홉.','…Twenty-nine.'),F('급할 거 없다. 하나씩.','No hurry. One at a time.')])
        }
        return false
      }
      return closing(ops)
    },
    leave(ops){
      const him=ops.who('father')
      ops.facts.gone=[...ops.facts.gone??[],'father']
      ops.send(him,[[4.6,9],[5.4,13.4],[9.6,17.9],[19.6,18.2],[20.7,24.4],yard.father],1.75)
    }
  },
  path:{
    enter(ops){
      ops.guide(ops.who('girl'),[[2,9.6],[4.8,13.2],[8.2,16.8],[12.4,18],[16,18.1],[19.6,18.2],[20.6,24.6],girlSeat],3.4)
    },
    update(ops,dt){
      const {p}=ops
      ops.aim(p.x<8?point(9.4,17.8):p.x<19?point(20.4,18.4):point(21.4,24.8),p.x<8?'Barley field':'School','Walk to school with Yeong-i','')
      if(ops.elapsed('off',dt)>2.6) ops.once('late',[Y('늦겠다! 오늘 이름 부르는 날이에요.','We’ll be late! Today’s the day we read the names.')])
      if(p.x>7 && idle(ops)) ops.once('then',[Y('나라는 할아버지가 찾았어요?','Was it you who got our country back?'),J('아니. 나도 라디오에서 들었어.','No. I heard it on the radio, like everybody else.'),
        Y('그럼 할아버지는 뭐 했어요?','Then what did you do?'),J('…이름을 적었어. 안 잊어버리게.','…I wrote down names. So nobody would forget them.')])
      return p.x>19 && p.d>22.6 && idle(ops)
    }
  },
  names:{
    enter(ops){ops.facts.name=0},
    update(ops,dt){
      const {facts,game,p}=ops,list=roster(ops),close=near(ops,street.front,1.4)
      // He came in along the wall. Whoever answers sits on his left.
      const all=point(25.3,26.9),turned=Math.cos(bearing(p,all)-p.yaw)>.9
      if(!facts.hello){
        const her=ops.who('mina')
        ops.aim(her,'Mi-na','Say hello to the teacher','')
        if(!near(ops,her,5.4) || !idle(ops)) return false
        facts.hello=1
        ops.talk([N('저예요, 미나. 무너진 창고에서 업고 나오셨잖아요.','It’s me, Mi-na. You carried me out from under the grain store.'),J('…선생님이 됐구나.','…You became a teacher.')])
        return false
      }
      ops.aim(close?turned?null:all:street.front,close?'The class':'In front of the class','Read the names in your book to the class','')
      if(close && turned && closing(ops) && !facts.name) ops.once('class',[R('형. 저 돌이예요. 순덕이하고 막동이도 왔어요.','Jun-seo. It’s Dol-i. Sun-deok and Mak-dong are here, too.'),J('…은지 학생 셋이 다 왔구나.','…All three of Eun-ji’s pupils.'),
        N('자, 이름 부르자. 대답 못 하시는 분은?','All right, names. And if somebody can’t answer?'),C('우리가 해요!','We do it for them!')])
      if(!ops.said('class')) return false
      // The finger stays on a name until somebody has answered for it.
      if(close) game.held=book(list,Math.max(0,facts.name-(closing(ops)?0:1)))
      // A name, an answer, a breath, and then the next one.
      if(!idle(ops)) return void (ops.breath=0)
      if((ops.breath=(ops.breath??0)+dt)<.5) return false
      const next=list[facts.name],ahead=point(p.x+Math.sin(p.yaw),p.d+Math.cos(p.yaw))
      if(next){
        if(next.knock){
          if(close && knocked(ops,ahead,next.en,dt)) facts.name++,ops.save(),ops.talk(next.answer)
          return false
        }
        if(close && ops.offer('name'+facts.name,all,next.en+(next.who && ', '+next.who),{front:.35,height:1.1,reach:4,cost:-2})){
          facts.name++
          if(facts.name%5===0) ops.save()
          ops.talk([J(next.ko+'.',next.en+'.'),...next.answer])
        }
        return false
      }
      // Whoever counts does not count himself. She has never heard of that rule.
      if(!idle(ops)) return false
      if(!facts.called){
        if(ops.elapsed('names',dt)<1.2) return false
        facts.called=1
        ops.talk([Y('할아버지 이름은 안 불렀어요.','You didn’t read your own.'),J('세는 사람은 안 세.','The one counting doesn’t count.'),Y('그런 게 어딨어요. 한준서!','That’s not a rule. Han Jun-seo!')])
        return false
      }
      if(!facts.here){
        const waited=ops.elapsed('here',dt)
        if(waited>7) ops.once('again',[C('한! 준! 서!','Han! Jun! Seo!')])
        if(ops.offer('here',ahead,'“Here.”',{front:-1,height:1.4,reach:3})){
          facts.here=1
          ops.save()
          ops.talk([J('…네.','…Here.')])
        }
        return false
      }
      return ops.elapsed('after',dt)>2.4
    }
  },
  write:{
    enter(ops){
      const her=ops.who('mina')
      ops.send(her,[[27.2,26.6],[26.9,25.3]],1.4)
    },
    update(ops,dt){
      const {facts,game,p}=ops,her=ops.who('mina')
      if(!facts.chalk){
        ops.aim(her,'Mi-na','Hear what Mi-na has to say','')
        if(!her.path && ops.clock<.3) Object.assign(her,{x:26.9,d:25.3})
        if(!her.path && her.still?.x!==26.9) her.still={x:26.9,d:25.3,face:'player'}
        if(!play(ops,'next',dt,[1,[N('한 분 빠졌는데요.','There’s somebody missing.'),J('…다 불렀어.','…That’s everyone.'),N('‘다음에’라고 하셨잖아요. 스물다섯 해 전에.','You said “next time.” Twenty-five years ago.')]])) return false
        ops.title='Take the chalk'
        if(ops.offer('chalk',her,'Take the chalk',{reach:3,time:.5,front:.2,hands:'assist'})){
          facts.chalk=1
          game.held='chalk'
          ops.save()
          ops.talk([N('그때 주신 반 토막이에요. 아껴 썼어요.','It’s the half you gave me. I made it last.')])
        }
        return false
      }
      if(!facts.written){
        ops.aim(near(ops,street.writing,1.5)?null:street.writing,'','Write Eun-ji’s name on the board','')
        game.held='chalk'
        if(!facts.begun){
          if(near(ops,street.writing,1.7) && closing(ops) && ops.offer('begin',street.slate,'Write on the board',{reach:3,height:1.4})) facts.begun=1
          return false
        }
        ops.seat??={...street.writing,eye:1.57,fixed:true,face:street.slate}
        p.pitch+=(-.09-p.pitch)*(1-Math.exp(-dt*5))
        if(ops.elapsed('settle',dt)<1) return false
        const over=ops.write('은지',eunji,'Write Eun-ji’s name')
        if(game.lesson) game.lesson.wall=true
        const count=over?eunji.length:game.lesson?.count??0
        if(facts.count!==count){
          facts.count=count
          ops.field.chalk?.(eunji,count)
          // They were up to the round one when school stopped.
          if(count===1) ops.once('ring',deed(ops,'lesson')?[K('…떡이다.','…It’s the rice cake.')]:[R('…동그라미. 할 차례였는데.','…The round letter. That one was next.')])
        }
        if(!over) return false
        facts.written=1
        // They answer behind his back. He can turn round to them.
        ops.seat=null
        return false
      }
      game.held=null
      // They wait until he has turned round to them.
      const all=point(25.3,27.4)
      if(!ops.said('last')){
        ops.aim(all,'The class','Turn round to the class','')
        const turned=Math.cos(bearing(p,all)-p.yaw)>.75
        if(ops.elapsed('turn',dt)>(turned?1.4:7)) ops.once('last',[Y('은, 지. 누구예요?','Eun. Ji. Who’s that?'),U('우리 선생님.','Our teacher.'),J('한은지.','Han Eun-ji.'),C('네!','Here!')])
        return false
      }
      ops.aim(null,'','','')
      return idle(ops) && ops.elapsed('end',dt)>5
    }
  }
}

export const epilogue={
  version:2,
  own:true,
  reserves:0,
  voices:{'Yeong-i':'girl',Chan:'dol','Ok-bun':'okbun',Printer:'printer','Min-jae’s mother':'minmother','Mi-ja':'mija','Old woman':'tmother',
    'Dae-hyun':'father','Mi-na':'mina','Bong-gu’s son':'boy',Children:'pupil1','Sun-deok':'sundeok','Mak-dong':'makdong','Dol-i':'doli'},
  cast,
  things(ops){
    ops.put('homeGate','gate',0,street.gate.d,{w:2.4,l:.2,state:'open'})
    ops.game.kind=''
  },
  // Forty-six, and in no hurry on this street.
  steer(ops,input){return {...input,pace:(input.pace??1)*.86}},
  always(ops,dt){
    const {field,facts,clock}=ops
    // She sits up on her platform, and gets down before she walks anywhere.
    const mother=ops.who('minmother'),{platform}=street
    const up=Math.abs(mother.x-platform.x)<1.7 && mother.d<39.6
    if(up && mother.path) mother.d+=dt*1.3
    mother.lift=up?.42*Math.min(1,(39.6-mother.d)/.5):0
    for(const name of facts.gone??[]){
      const a=ops.who(name),[x,d]=yard[name]
      if(a && !a.path && a.still?.x!==x) a.still={x,d,face:street.slate,seated:sits.has(name)}
    }
    const girl=ops.who('girl')
    if(!girl.path) girl.still=distance(girl,point(...girlSeat))<1.5?{x:girlSeat[0],d:girlSeat[1],face:street.slate,seated:!facts.written}:{x:girl.x,d:girl.d,face:'player'}
    festivities(ops,dt)
    field.flutter?.(clock)
    field.homework?.(deed(ops,'lesson'))
    field.fly?.(deed(ops,'kite')?ops.who('doli'):null,clock)
  },
  beats
}
export {onBoard}
