import {bearing,distance,point} from './field.js'
import {letterSpot,onBoard,street} from './homecoming.js'
import {eunji} from './lesson.js'

// August 1945. He walks home along the street of the day before market day,
// from the far end this time, and everybody he meets is somebody the player
// looked after or didn't. Nobody here freed Korea. They heard it on the radio.
//
// What it remembers, from game.deeds and from how the raid ended:
//   salt lesson pig kite magpies      the first chapters
//   printerFreed socks letterTrue letterSoft letterHeld
//   dolSafe grandmotherSafe haeSuHome chilBokHome
//   notebookTaken taesikShot taesikLeft millSafe
//   washersSafe typeSaved chalkShared yunsOut
const line=who=>(ko,en)=>who+'|'+ko+'|'+en
const J=line('Jun-seo'),Y=line('Yeong-i'),D=line('Dol'),O=line('Ok-bun'),L=line('Printer'),B=line('Min-jae’s mother'),
  M=line('Mi-ja'),W=line('Old woman'),F=line('Dae-hyun'),N=line('Mi-na'),S=line('Bong-gu’s son'),C=line('Children'),
  U=line('Sun-deok'),K=line('Mak-dong'),R=line('Dol-i'),Z=line('Washerwoman')
const deed=(ops,...ids)=>ids.some(id=>ops.game.deeds?.has(id))
const idle=ops=>!ops.game.queue.length
// The last line may still be sounding. Nobody has to stand and wait for the end of it.
const closing=ops=>ops.game.queue.length<2
const south=Math.PI,north=0
const near=(ops,at,r)=>distance(ops.p,at)<r
// Nam-il's letter reached Jun-seo's jacket, or never got written.
const letter=ops=>deed(ops,'letterHeld') || !!ops.game.raid && ops.game.raid.namIl!=='lost'

// Our roster, as this player left it. Whoever is there answers for himself.
// For everybody else the children do.
export function roster(ops){
  const {raid}=ops.game,list=[],valley=deed(ops,'letterHeld','legBound','armBound','heldFire','haeSuHome','chilBokHome')
  const add=(ko,en,state,...answer)=>list.push({ko,en,state,answer})
  const us=C('네!','Here!')
  add('이봉구','Lee Bong-gu','away',S('우리 아버지예요! …네!','That’s my dad! …Here!'))
  add('임옥분','Im Ok-bun','here',O('네.','Here.'),Y('어른도 대답해요?','Grown-ups have to answer too?'))
  deed(ops,'printerFreed')?add('임성관','Im Seong-gwan','here',L('네. 아직 서 있네.','Here. Still on my feet.')):add('임성관','Im Seong-gwan','lost',us)
  // On the prison register they were Go Tokushu, Cho Sui and Kin Eiki.
  if(raid || deed(ops,'porterFreed','boatmanFreed','studentFreed','namesKept')){
    deed(ops,'porterFreed')?add('고덕수','Go Deok-su','away',N('서울역에 계세요. 쌀가마가 그 빗장보다 무겁대요.','He’s a porter at Seoul Station. He says a sack of rice weighs more than that prison bar.')):add('고덕수','Go Deok-su','lost',us)
    deed(ops,'boatmanFreed')?add('조수','Jo Su','away',N('아직 배 저으세요. 이젠 낮에 건넌대요.','He still rows his boat. He crosses in daylight now.')):add('조수','Jo Su','lost',us)
    deed(ops,'studentFreed')?add('김영기','Kim Yeong-gi','away',N('편지 왔어요. 이름을 맞게 적었느냐고.','He wrote. He wants to know if he spelled your name right.')):add('김영기','Kim Yeong-gi','lost',us)
    add('날짜 묻던 어른','The old man who asked what day it was','lost',C('장날이요!','Market day!'))
    // Nobody ever learned what they were called. They had a knock.
    if(deed(ops,'namesKept')) list.push({ko:'',en:'Knock for the two brothers',state:'lost',knock:true,answer:[Y('그건 이름이 아니잖아요.','That’s not a name.'),J('그 형제 거야.','It was how the two brothers knocked.')]})
  }
  if(raid) raid.manSu==='home' && !deed(ops,'manSuFell')?
    add('오만수','Oh Man-su','away',N('신의주에 계세요. 아직도 수레가 첫째래요.','He’s up in Sinuiju. The cart still comes first.')):
    add('오만수','Oh Man-su','lost',us)
  if(raid) raid.deokJae==='home' && !deed(ops,'deokJaeFell')?
    add('김덕재','Kim Deok-jae','away',N('손자 보셨대요. 총은 안 사 준대요.','He’s a grandfather. He won’t buy the boy a gun.')):
    add('김덕재','Kim Deok-jae','lost',us)
  if(valley) deed(ops,'haeSuHome')?
    add('정해수','Jeong Hae-su','away',N('방앗간 하세요. 편지도 직접 쓰셨어요.','He has his mill back. He wrote to us himself.')):
    add('정해수','Jeong Hae-su','lost',us)
  add('장연이','Jang Yeon-i',deed(ops,'millSafe')?'away':'lost',deed(ops,'millSafe')?
    N('작년에 딸 낳았어요.','She had a little girl last year.'):us)
  // Two children from Willow Hollow, and what each of them took from him.
  if(deed(ops,'chalkShared')) add('강분이','Kang Bun-i','away',N('용정에서 선생님 해요. 분필은 꼭 반으로 잘라 쓴대요.','She’s a teacher in Yongjeong. She still breaks every piece of chalk in half.'))
  if(deed(ops,'yunsOut')) add('윤갑수','Yun Gap-su','away',N('의원 차렸대요. 누가 와도 발부터 본대요.','He’s a doctor now. Whoever comes in, he looks at their feet first.'))
  // There are two of them, and always were.
  const doli=[...deed(ops,'kite')?[J('돌아. 연을 아직도 띄우냐.','Dol-i. Still flying that kite?'),R('지붕은 고쳤는데, 아버지가 아직 못 찾으셔서요.','I fixed the roof. Father still hasn’t found us.')]:[],
    ...deed(ops,'doorGiven')?[Y('진짜 문 타고 강 건넜어요?','Did you really cross a river on a door?'),R('…반쯤.','…Halfway.')]:[]]
  deed(ops,'dolSafe')?add('돌이','Dol','here',D('네!','Here!'),R('네!','Here!'),Y('둘이에요?','There are two?'),...doli):
    add('돌이','Dol','lost',R('…그건 제가 할게요. 이름이 같으니까.','…I’ll take that one. It’s my name too.'),R('네!','Here!'),...doli)
  // A name somebody asked for in time, or the only thing they knew to write.
  deed(ops,'grandmotherSafe')?add('간난이','Gan-nan','lost',Y('간장 할머니!','The soy sauce grandmother!'),us):
    add('샘골 할머니','The grandmother from Spring Hollow','lost',Y('이름이 없어요.','There’s no name.'),J('…아무도 안 여쭤봤어.','…Nobody asked her.'),us)
  add('순아','Sun-a','lost',Y('몇 살이에요?','How old is she?'),J('두 살.','Two.'),us)
  add('서승재','Seo Seung-jae','lost',us,N('“여기 있습니다.”','“I am present.”'),C('여기 있습니다!','We are present!'))
  add('남일','Nam-il','lost',us,M('…대답도 잘하네.','…Listen to that. So polite.'))
  add('이동욱','Lee Dong-wook','lost',C('네!','Here!'))
  add('최성호','Choi Seong-ho','lost',C('네!','Here!'))
  // She has known for a long time. Today she says it for him.
  add('박민재','Park Min-jae','lost',...ops.facts.told||ops.game.destination==='minjae'?[B('네.','Here.')]:[Y('세 글자다!','Three syllables!'),us])
  return list
}
// What Ok-bun has set in type, with her father at the end of the line.
// Ok-bun has type for names. For the grandmother she set the village she came from.
const set={'샘골 할머니':'샘골댁','날짜 묻던 어른':'','임성관':''}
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

const seats=[[23.4,26.2],[24.5,26.9],[26.5,26.4],[27.5,27],[25.5,27.6]],girlSeat=[24.5,28.2]
// Where each of them ends up, behind the school.
const yard={okbun:[22.6,28.4],printer:[23.4,28.9],dol:[21.9,27.4],mija:[27.9,28.5],minmother:[28.8,27.6],father:[21,26.2]}
const sits=new Set(['printer','mija','minmother','father'])
const toSchool=[[.6,29.4],[8.8,29.2],[11.6,18.6],[19.6,18.2],[20.7,24.4]]
function cast(ops){
  const add=(name,role,x,d,props)=>ops.cast(name,role,x,d,{fixed:true,watch:false,...props})
  add('girl','child',1.5,60.2,{seed:47,speed:4.1,still:{x:1.5,d:60.2,face:'player'}})
  add('okbun','woman',-.9,49.7,{activity:'daughter',seed:52,still:{x:-.9,d:49.7,face:'player'}})
  if(deed(ops,'printerFreed')) add('printer','man',.6,48.3,{elder:true,seed:93,still:{x:.6,d:48.3,yaw:north,seated:true}})
  if(deed(ops,'dolSafe')) add('dol','man',street.lamps.x,street.lamps.d,{seed:44,still:{...street.lamps,yaw:-1.2}})
  add('minmother','woman',-5.4,38.8,{elder:true,seed:205,still:{x:-5.4,d:38.8,yaw:Math.PI/2,seated:true}})
  add('mija','woman',street.shop.x,street.shop.d,{elder:true,seed:191,still:{...street.shop,face:'player'}})
  add('tmother','woman',street.bench.x,street.bench.d,{elder:true,seed:133,still:{...street.bench,yaw:-.7,seated:true}})
  if(deed(ops,'washersSafe')) add('washer','woman',-2.6,28.3,{elder:true,seed:183,seated:true,pose:'wash',still:{x:-2.6,d:28.3,yaw:.9,seated:true}})
  add('father','father',street.father.x,street.father.d,{elder:true,still:{...street.father,yaw:south}})
  add('mina','woman',27,24.5,{seed:14,still:{x:27,d:24.5,face:'player'}})
  for(const [i,name] of ['boy','pupil0','pupil1','pupil2','pupil3'].entries()){
    const [x,d]=seats[i]
    add(name,'child',x,d,{seed:[60,89,21,32,131][i],still:{x,d,face:street.slate,seated:true}})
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
// What she asks on the way, whenever nobody else is talking.
function stroll(ops){
  const {facts,p}=ops
  if(!idle(ops) || p.d<41) return
  if(!facts.gun){
    facts.gun=1
    ops.talk([Y('할아버지, 총 있어요?','Mister, have you got a gun?'),J('없어.','No.'),Y('총도 없이 어떻게 이겼어요?','Then how did you win?'),
      J('내가 이긴 거 아니야. 라디오에서 들었어.','I didn’t win it. I heard it on the radio.'),Y('좋겠다. 우린 라디오도 없는데.','Lucky. We haven’t even got a radio.')])
  }
}
const beats={
  arrive:{
    resume(ops){ops.field.hang?.()},
    update(ops,dt){
      const {p,facts}=ops
      ops.aim(point(0,58),'','Walk home','')
      if(p.d<67 && ops.once('stop',[Y('할아버지, 거기선 이제 안 서도 돼요.','You don’t have to stop there for the police any more, mister.')])) return false
      if(near(ops,street.post,4.4) && !facts.bundle && ops.offer('bundle',street.post,'Open your bundle',{time:.8,reach:3,hands:'papers'})){
        facts.bundle=1
        ops.talk([Y('거기 아무도 없는데.','There’s nobody there.'),J('…손이 먼저 그러네.','…My hands did it by themselves.')])
      }
      if(p.d>59.4 || !idle(ops)) return false
      return true
    }
  },
  sign:{
    enter(ops){
      ops.guide(ops.who('girl'),[[.9,57],[.7,54.8]],2.6)
      ops.talk([Y('빨리요! 오늘 돼지 잡아요!','Come on! They’re roasting a pig!'),J('돼지를? 누가 내는데?','A pig? Who’s paying?'),
        Y('나라에서요!','The government!'),
        ...deed(ops,'pig')?[J('…그릇 들고 가야겠다. 큰 걸로.','…I’d better bring a bowl. The big one.')]:[J('…어느 나라?','…Whose government?'),Y('우리나라요.','Ours.')]])
    },
    resume(ops){ops.field.hang?.(ops.facts.ropes)},
    update(ops,dt){
      const {facts,p,game}=ops,{noodles,ropes}=street
      if(!facts.ropes){
        ops.aim(point(noodles.x-.6,noodles.d+1),'An empty stall','Hang up the sign you’ve been carrying','')
        if(ops.offer('unwrap',noodles,'Unwrap the sign',{time:1.2,reach:3,hands:'papers'})){
          facts.ropes=[.12,.12]
          ops.field.hang?.(facts.ropes)
          game.emit('wood',noodles)
          ops.talk([Y('이, 준, 면, 옥.','Lee. Jun. Noodles.'),J('잘 읽네.','You read well.'),Y('미나 선생님 반이거든요.','I’m in Miss Mi-na’s class.')])
          ops.save()
        }
        return p.d<50
      }
      if(facts.hung){
        // Two knots, and her questions while he has a rope in each hand.
        const n=facts.knots??0
        if(n>1) return true
        ops.aim(ropes[n],'','Tie it off','')
        if(ops.offer('knot'+n,ropes[n],'Tie this side',{time:2.8,reach:2.1,front:.1,height:1.6,hands:'fence'})) facts.knots=n+1,game.emit('cloth',ropes[n]),ops.save()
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
        if(Math.abs(tilt)>.42) ops.chat('spill',[Y('국수 다 쏟아지겠어요!','The noodles would slide right off!')])
        return false
      }
      if(facts.pulling){
        facts.pulling=0
        game.emit('wood',noodles)
        const high=Math.max(...facts.ropes)
        if(high>1.1){
          facts.ropes[a>b?0:1]=.86
          ops.field.hang?.(facts.ropes)
          ops.talk([Y('너무 높아요. 까치만 먹겠어요.','Too high. Only magpies could eat there.')],true)
        }else if(Math.min(...facts.ropes)>.88 && Math.abs(tilt)<.09){
          facts.hung=1
          ops.save()
          ops.talk([Y('됐다! 이준이 누구예요?','That’s it! Who’s Lee-Jun?'),J('두 사람이야.','That’s two people.'),
            Y('왜 이가 먼저예요?','Why does Lee go first?'),J('돈 세는 사람이 먼저래.','He said whoever counts the money goes first.'),
            Y('그 아저씨는 언제 와요?','When’s he coming?'),J('…내일 단다고 했는데. 내가 늦었지.','…I told him I’d hang it tomorrow. I’m the one who’s late.')],true)
        }else if(high>.8 && idle(ops)) ops.talk([tilt>0?Y('왼쪽이 높아요!','Left side’s too high!'):Y('오른쪽이 높아요!','Right side’s too high!')])
        else if(!ops.said('more')) ops.once('more',[Y('더요, 더!','More! More!')])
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
      if(dol && distance(p,dol)<5.6 && idle(ops)) ops.once('lamps',[D('스물하나. 스물둘.','Twenty-one. Twenty-two.'),J('속으로 세던 애가.','You used to do that in your head.'),
        D('이젠 소리 내도 되잖아요.','I can say it out loud now.')])
      const range=distance(p,street.board)
      if(range>5.4 && !facts.asked) stroll(ops)
      ops.aim(range<3.4?null:point(street.board.x+.3,street.board.d+1.7),'Ok-bun','See what Ok-bun has printed',facts.asked&&!facts.found?'Look at one letter and press E':'')
      if(p.d<43) return true
      if(!facts.asked){
        if(range<4.6){
          facts.asked=1
          ops.talk([...deed(ops,'typeSaved')?[O('그날 빼낸 활자예요. 하나도 안 잃어버렸어요.','It’s the type we carried out that day. I never lost a piece.')]:[],O('다 박았어요. 한 자도 안 빼고.','It’s all printed. Every last name.'),O('한 글자가 누웠어요. 찾아봐요.','One letter’s lying down. See if you can find it.')])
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
          ops.talk(ops.who('printer')?[J('…여기. 선 사람이 누웠네.','…Here. The standing man’s lying down.'),L('우리 집에서 누운 글자는 안 나간다.','Nothing leaves this shop lying down.'),
            O('아버지 이름이에요. 좀 누우시라고요.','It’s your name. I’m telling you to lie down.'),L('…세워 놔라.','…Stand him up.'),O('내일요.','Tomorrow.')]:
            [J('임, 성, 관. …선 사람이 누웠네.','Im Seong-gwan. …The standing man’s lying down.'),O('평생 서서 일하셨잖아요. 좀 누우시라고.','He worked on his feet all his life. He can lie down now.'),
              O('봤으면 다시 찍으라고 했을 텐데.','He’d have made me print it again.')])
        }else{
          facts.wrong=(facts.wrong??0)+1
          ops.talk([[O('그건 서 있어요.','That one’s standing.'),O('우리 아버지보다 눈이 나쁘네.','Your eyes are worse than my father’s.'),O('다리를 봐요, 다리.','Look at the legs. The legs.')][(facts.wrong-1)%3]])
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
        stroll(ops)
        // The old man's doorway, and where the door went.
        const rode=deed(ops,'doorGiven')
        if(idle(ops) && p.d>42 && (rode || deed(ops,'dolHauled'))) ops.once('door',[Y('저긴 왜 문이 없어요?','Why hasn’t that house got a door?'),...rode?
          [J('돌이가 타고 강을 건넜어.','Dol-i rode it across a river.'),Y('거짓말.','You’re making that up.'),J('학교 가서 물어봐.','Ask him at school.')]:
          [J('주인이 지고 강을 건넜어.','The owner carried it over a river.'),Y('집은요?','And the house?'),J('그건 무거워서.','Too heavy.')]])
        if(near(ops,street.meal,4.6) && closing(ops)) ops.once('min',[B('민재냐?','Min-jae?'),J('준서예요.','It’s Jun-seo.'),B('알아. 그냥 불러 본 거야.','I know. I just like saying it.')])
        return p.d<33
      }
      if(!facts.salted){
        ops.title='Give her what Min-jae went for'
        if(ops.offer('salt',her,'Give her the salt',{time:.8,reach:3.2,height:.7,front:.2,hands:'lay'})){
          facts.salted=1
          ops.prop('salt','sack',street.platform.x+.55,street.platform.d-.5,{y:.42})
          ops.save()
          ops.talk([J('소금이요. 두 되.','Salt. Two measures.'),
            ...deed(ops,'salt')?[B('그때 받았다. 민재 앞으로 달아서.','I had my salt. It came on Min-jae’s account.'),J('이건 갚는 거예요.','This is him paying it back.')]:
              [B('한 되랬는데.','I only asked for one.'),J('늦어서 두 되 산댔어요.','He said two. For being late.')],
            B('이놈이 어디까지 갔다 온 거야.','How far did that boy go for it?'),J('바다까지요.','All the way to the sea.'),B('…그럼 좋은 소금이네.','…Then it’s good salt.')])
        }
        return p.d<33
      }
      // Two measures, one gourd at a time, while they talk about how far it is.
      const n=facts.measures??0,jar=point(street.platform.x+.6,street.platform.d+.42)
      if(n<2){
        ops.aim({...jar,y:.75},'','Fill her salt jar','')
        if(ops.offer('measure'+n,jar,n?'Two measures':'One measure',{time:2.4,reach:3.2,front:.1,height:.7,hands:'ladle'})) facts.measures=n+1,saltjar(ops),game.emit('cloth',jar)
        return p.d<33
      }
      if(!facts.sat){
        if(ops.once('second',knows?[B('거기 앉아. 이제 네 자리야.','Sit there. It’s your place now.')]:[B('거긴 민재 자리다. 오늘 장날이잖니.','That’s Min-jae’s place. It’s market day.')])) return false
        ops.title='Have something to eat'
        if(!closing(ops)) return p.d<33
        // Two pages, with nothing on them but his own name.
        if(!knows && !facts.told && ops.offer('pages',her,'Give her Min-jae’s two pages',{time:.9,reach:3.2,height:.7,front:.2,hands:'papers'})){
          facts.told=1
          ops.save()
          ops.talk([J('감옥에서 쓴 거예요. 이름 대라고 했을 때.','He wrote this in prison. They’d told him to give them names.'),B('…박민재. 박민재. 박민재.','…Park Min-jae. Park Min-jae. Park Min-jae.'),
            B('…글씨는 참 못 쓴다.','…What terrible handwriting.')])
          return false
        }
        if(ops.offer('sit',street.place,knows?'Sit in Min-jae’s place':'Sit down beside his place',{reach:2.6,height:.5,front:.1,cost:1})){
          facts.sat=1
          if(!knows && !facts.told) ops.talk([J('장이 멀어요.','It’s a long way to market.'),B('그러게. 멀더라.','So it is.')])
        }
        return p.d<33
      }
      ops.seat??={x:-3.62,d:38.45,eye:1.12,fixed:true,face:her}
      if(!facts.eaten){
        game.held='rice'
        if(ops.offer('eat',her,'Eat',{time:1.7,reach:4,front:-1,height:.7})){
          facts.eaten=1
          ops.prop('bowl1','bowl',street.platform.x+.22,street.platform.d,{y:.73})
          ops.talk([J('…짜요.','…It’s salty.'),B('바다까지 갔다 온 거라 그래.','Well, it came all the way from the sea.')])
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
          ops.talk([B('손님이 무슨 설거지야.','Guests don’t do the dishes.'),J('약속했어요.','I promised.'),B('우리 민재는 한 번을 안 했다.','Min-jae never did. Not once.')])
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
        ops.talk([M('봐라. 내가 썼다.','Look. I wrote that myself.'),J('‘네’가 좀 큰데요.','The last letter’s a bit big.'),M('거기서부터 신이 나서.','That’s where I started enjoying it.')])
        return false
      }
      if(!closing(ops)) return facts.read && p.d<28
      if(!facts.given){
        if(kept){
          ops.title='Give Mi-ja the letter'
          if(!ops.offer('give',her,'Give her Nam-il’s letter',{time:.8,reach:2.8,hands:'papers'})) return p.d<28
          ops.talk([J('남일이 형이 맡긴 거예요. 비 오면 드리랬어요.','Nam-il left it with me. He said to give it to you when it rained.'),M('…안경 좀 가져오고.','…Let me get my glasses.'),
            J('안경 없으시잖아요.','You haven’t got any glasses.'),M('이젠 있다.','I have now.')])
        }else ops.talk([M('이거, 네가 읽어 줬던 거. 이젠 내가 읽는다.','You read me this once. I can do it myself now.')])
        facts.given=1
        her.holding='letter'
        ops.save()
        return false
      }
      if(!idle(ops)) return facts.read && p.d<28
      // Slowly, with her finger under the line. She doesn't want help.
      if(!facts.read && ops.elapsed('reads',dt)<1.4) return false
      if(ops.once('reading',kept?[M('어, 머, 니.','Mo. Ther.'),M('비가. 와서. 이 편지가. 갑니다.','It rained. So this letter. Is on its way.'),
        ...deed(ops,'socksGiven')?[M('버선은. 발 젖은 애. 줬습니다.','The socks. I gave. To a boy with wet feet.'),M('…한 켤레 더 떠야겠네.','…I’ll have to make another pair.')]:
          deed(ops,'socks')?[M('버선은. 딱. 맞습니다.','The socks. Fit. Just right.')]:[],
        ...deed(ops,'letterSoft')?[M('지난번 뒷장에. 찾지 말라고. 썼는데.','Last time. On the back page. I wrote. Don’t look for me.'),M('…비었다며?','…You told me it was blank.'),J('…글씨가 작아서요.','…The writing was very small.')]:
          deed(ops,'letterTrue')?[M('찾지 말라는. 그 말은. 지웁니다.','Don’t look for me. I’m crossing. That out.')]:[M('찾아와도. 됩니다.','You can come. And find me.')]]:
        [M('강. 건너는. 일을. 합니다.','I take. People. Over a river.'),M('…많이도 건네줬더라.','…He took a great many of them.')])) return false
      if(!facts.read){
        facts.read=1
        ops.save()
        ops.talk(kept?[M('…틀린 데가 하나도 없네.','…Not one mistake in it.'),J('세 번 고쳐 썼어요.','He wrote it out three times.')]:[M('글씨가 삐뚤어. 날 닮아서.','Crooked writing. He gets it from me.')])
        return false
      }
      return true
    },
    leave(ops){follow(ops,'mija')}
  },
  asked:{
    enter(ops){ops.guide(ops.who('girl'),[[.2,24],[-.2,17],[-.7,15]],3)},
    update(ops,dt){
      const {p,facts,game}=ops,her=ops.who('tmother'),washer=ops.who('washer')
      if(washer && near(ops,washer,6.6) && p.d>27 && idle(ops)) ops.once('flag',[Z('이거? 주재소 깃발. 천이 좋더라고.','This? It’s the police station’s flag. It’s good cloth.'),J('뭐 하시게요?','What’s it going to be?'),Z('기저귀.','Diapers.')])
      ops.aim(facts.answered?point(-.2,17):facts.asking?her:point(.9,25.4),facts.asking&&!facts.answered?'Old woman':'','Go home','')
      if(near(ops,her,4.4) && idle(ops) && p.d<29) ops.once('asks',[W('그 책 말이다. 우리 태식이도 있나?','That book of yours. Is my Tae-sik in it?'),W('강태식. 글씨 잘 쓰는 애.','Kang Tae-sik. The one with the nice handwriting.')])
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
        ops.talk([J('…있어요. 다른 책에요.','…He is. In another book.'),
          ...deed(ops,'taesikShot')?[W('어디서 갔는지는 들었고?','Did they say where he died?'),J('…버들골이요. 제가 있었어요.','…Willow Hollow. I was there.'),W('…혼자는 아니었구나.','…Then he wasn’t alone.')]:
            deed(ops,'notebookTaken')?[W('그 책은 어디 있는데?','And where’s that one?'),J('…그 덕에 산 사람들이 있어요.','…There are people alive because of it.'),W('그럼 글씨가 예뻤겠네.','Then his writing must have been good.'),J('제일 예뻤어요.','The best.')]:
              [J('어머니 얘기 하다가 말았어요.','He started to say something about you.'),W('…그럼 됐다.','…That’ll do.')]])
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
        ops.talk([F('왔냐.','You’re back.'),J('…네.','…Yes.'),F('밥은?','Have you eaten?'),J(facts.eaten?'먹고 왔어요.':'벌써 먹었어요.',facts.eaten?'I ate on the way.':'I’ve already eaten.'),
          J('어머니가 해 지기 전에 오랬는데.','Mother said to be home before dark.'),F('아직 안 졌다. 여기 좀 잡아라.','It isn’t dark yet. Hold this for me.')])
        return false
      }
      ops.aim(facts.turns===3?null:post,'','Hang the gate with Father',facts.turns===2?'The last turn has a side. Stand where you want the end':'')
      if(!facts.turns){
        // He takes the weight and Father looks for the pin. That takes as long as it takes.
        if(ops.active && ops.holding==='hold' && Math.floor(ops.held/.9)!==Math.floor((ops.held-dt)/.9)) game.emit('wood',post)
        if(ops.offer('hold',post,'Hold the gate up',{time:3.6,reach:2.4,hands:'fence'})){
          facts.turns=.5
          game.emit('wood',post)
          ops.talk([F('저 말뚝 여섯 개는 여태 섰다.','Those six stakes are still standing.'),deed(ops,'magpies')?J('까치가 박은 거니까요.','Well. Magpies put them in.'):J('참나무잖아요.','They’re oak.')])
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
        const mine=point(1.3,13.85),far=point(.7,12.4)
        if(ops.offer('near',mine,'Bring the end toward you',{time:.9,reach:2.6,front:.2,hands:'fence'})){
          facts.turns=3
          facts.tied=1
          ops.set('homeGate','barred')
          game.emit('wood',post)
          ops.save()
          ops.talk([F('그래. 그래야 네 손으로 풀지.','That’s it. So yours is the hand that can undo it.'),
            ...word?[F('대문부터 달자는 기별은 받았다.','I got your message. The gate first, you said.'),J('스물다섯 해 전인데요.','That was twenty-five years ago.'),F('혼자 다니까 자꾸 기울더라.','On my own it kept coming out crooked.')]:
              [F('혼자 다니까 자꾸 기울더라.','On my own it kept coming out crooked.')]])
        }else if((facts.through??0)<2 && ops.offer('far',far,'Push the end through',{time:.6,reach:3,front:.98,cost:-1.5,hands:'fence'})){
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
          ops.send(him,[[.2,13.6],[.1,11.4],[1,7.2],[3.2,6.4]],1.7)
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
      if(him && !him.path && him.still?.x!==3.2) him.still={x:3.2,d:6.4,face:'player'}
      if(!facts.clean){
        ops.aim(street.basin,'','Do the dishes','')
        if(near(ops,street.basin,4.5) && closing(ops)) ops.once('four',[J('…왜 네 개예요?','…Why are there four bowls?'),F('네 식구니까.','There are four of us.')])
        // One at a time. There are four, and it was only ever one he owed her.
        const n=facts.washedUp??0
        if(ops.active && ops.holding?.startsWith('dish') && Math.floor(ops.held/.62)!==Math.floor((ops.held-dt)/.62)) game.emit('slosh',street.basin)
        if(ops.offer('dish'+n,street.basin,['Wash a bowl','And the second','And the third','And the last'][n],{time:1.9,reach:2.2,height:.5,front:.1,hands:'wash'})){
          facts.washedUp=n+1
          ops.unprop('mine'+n)
          game.emit('ceramic',street.basin)
          if(n===1) ops.talk([F('은지가 시키디?','Did Eun-ji put you up to it?'),J('…내기했어요.','…We had a bet.')])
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
          ops.talk([J('…서른.','…Thirty.'),F('은지가 그은 건 서른하나였다.','Eun-ji made thirty-one.'),F('감옥에서 와 보니 하나가 없어.','I came home from prison and one was gone.'),
            F('그래서 네가 살아 있는 줄 알았다.','That’s how I knew you were alive.'),F('벽 새로 바를 때마다 다시 그었지. 서른 개로.','Every time I plastered, I drew them again. Thirty.')])
          ops.save()
        }
        return false
      }
      if(!facts.rubbed){
        ops.aim(marks,'','Rub one out','')
        if(ops.game.queue.length>2 || ops.p.d<3.9) return false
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
      ops.talk([Y('늦겠다! 오늘 이름 부르는 날이에요.','We’ll be late! Today’s the day we read the names.'),Y('학교까지 먼저 가기!','Race you to school!'),J('야, 같이 가!','Hey, wait for me!')])
      ops.guide(ops.who('girl'),[[2,9.6],[4.8,13.2],[9.6,17.9],[19.6,18.2],[20.6,24.6],girlSeat],4)
    },
    update(ops,dt){
      const {p,facts}=ops
      ops.aim(p.x<8?point(9.4,17.8):p.x<19?point(20.4,18.4):point(21.4,24.8),p.x<8?'Barley field':'School','Walk Yeong-i to school','')
      if(p.x>7.6 && idle(ops)) ops.once('then',[Y('나라 찾으면 뭐 하려고 했어요?','What were you going to do when we got the country back?'),J('밥 먹으려고.','Have dinner.'),Y('그게 다예요?','That’s all?'),
        J('설거지도.','And the dishes.'),Y('그럼 다 했네.','Then you’re done.'),J('…스물아홉 개 남았어.','…Twenty-nine to go.')])
      if(deed(ops,'kite') && p.x>17 && idle(ops)) facts.kite=1
      return p.x>19 && p.d>22.6 && idle(ops)
    }
  },
  names:{
    enter(ops){
      ops.facts.name=0
      ops.talk([N('한준서 학생. 지각이에요.','Han Jun-seo. You’re late.'),J('대문 다느라.','I was hanging a gate.'),N('말대꾸. 맨 앞줄.','Talking back. Front row.'),
        N('자, 이름 부르자. 대답 못 하시는 분은?','All right, names. And if somebody can’t answer?'),C('우리가 해요!','We do it for them!')])
    },
    update(ops,dt){
      const {facts,game,p}=ops,list=roster(ops),close=near(ops,street.front,1.4)
      // He came in along the wall. Whoever answers sits on his left.
      const all=point(25.3,26.9),turned=Math.cos(bearing(p,all)-p.yaw)>.6
      ops.aim(close?turned?null:all:street.front,close?'The class':'Front row','Read them the names','')
      // The finger stays on a name until somebody has answered for it.
      if(close) game.held=book(list,Math.max(0,facts.name-(closing(ops)?0:1)))
      // The next name comes when he is ready for it, not when the last answer has died away.
      if(!closing(ops)) return false
      const next=list[facts.name],ahead=point(p.x+Math.sin(p.yaw),p.d+Math.cos(p.yaw))
      if(next){
        if(next.knock){
          if(close && knocked(ops,ahead,next.en,dt)) facts.name++,ops.save(),ops.talk(next.answer)
          return false
        }
        if(close && ops.offer('name'+facts.name,all,next.en,{front:.35,height:1.1,reach:4,cost:-2})){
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
        ops.talk([Y('할아버지 이름은 안 불렀어요.','You didn’t read your own.'),J('세는 사람은 안 세.','The one counting doesn’t count himself.'),Y('그런 게 어딨어요. 한준서!','That’s not a rule. Han Jun-seo!')])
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
      return ops.elapsed('after',dt)>1.4
    }
  },
  write:{
    update(ops,dt){
      const {facts,game,p}=ops,her=ops.who('mina')
      if(!facts.chalk){
        ops.aim(her,'Mi-na',undefined,'')
        if(ops.once('next',[N('한 분 빠졌는데요.','There’s somebody missing.'),J('…다 불렀어.','…That’s everyone.'),N('‘다음에’라고 하셨잖아요. 스물다섯 해 전에.','You said “next time.” Twenty-five years ago.')])) return false
        if(closing(ops) && ops.offer('chalk',her,'Take the chalk',{reach:3,time:.5,front:.2,hands:'assist'})){
          facts.chalk=1
          game.held='chalk'
          ops.save()
          ops.talk([N('그때 주신 반 토막이에요. 아껴 썼어요.','It’s the half you gave me. I made it last.')])
        }
        return false
      }
      if(!facts.written){
        ops.aim(near(ops,street.writing,1.5)?null:street.writing,'','Write her name','')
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
        ops.talk([N('앉은 사람은 뭐 하고 있죠?','What’s the one sitting down doing?'),C('쉬어요!','Resting!'),Y('은, 지. 누구예요?','Eun. Ji. Who’s that?'),
          U('우리 선생님.','Our teacher.'),J('한은지.','Han Eun-ji.'),C('네!','Here!')])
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
  voices:{'Yeong-i':'girl',Dol:'dol','Ok-bun':'okbun',Printer:'printer','Min-jae’s mother':'minmother','Mi-ja':'mija','Old woman':'tmother',
    'Dae-hyun':'father','Mi-na':'mina','Bong-gu’s son':'boy',Children:'pupil1',Washerwoman:'washer','Sun-deok':'sundeok','Mak-dong':'makdong','Dol-i':'doli'},
  cast,
  things(ops){
    ops.put('homeGate','gate',0,street.gate.d,{w:2.4,l:.2,state:'open'})
    ops.game.kind=''
  },
  // Forty-six, and in no hurry on this street.
  steer(ops,input){return {...input,pace:(input.pace??1)*.86}},
  always(ops){
    const {field,facts,clock}=ops
    for(const name of facts.gone??[]){
      const a=ops.who(name),[x,d]=yard[name]
      if(a && !a.path && a.still?.x!==x) a.still={x,d,face:street.slate,seated:sits.has(name)}
    }
    const girl=ops.who('girl')
    if(!girl.path) girl.still=distance(girl,point(...girlSeat))<1.5?{x:girlSeat[0],d:girlSeat[1],face:street.slate,seated:!facts.written}:{x:girl.x,d:girl.d,face:'player'}
    field.flutter?.(clock)
    field.homework?.(deed(ops,'lesson'))
    field.fly?.(deed(ops,'kite')?ops.who('doli'):null,clock)
  },
  beats
}
export {onBoard}
