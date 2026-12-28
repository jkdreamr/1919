import {bearing,clamp,distance,point} from './field.js'
import {by,play} from './cues.js'
import {inView} from './arrivals.js'
import {Ox} from './ox.js'
import {barrier,boots,canvas,clear,climb,desk,fireAt,heap,hurdles,lane,length,lightAt,lures,medic,mouth,naps,onRun,post,ring,rubs,signs,stopAt,streamX,tents,wheel} from './bivouacPlaces.js'

// The evening of the raid. The soldiers have led Man-su's ox away. She is what
// his family lives on, and nobody else can bring the company its rice. So three
// of them go up without rifles and fetch her, and hear on the way out, through
// the wall of the captain's tent, where the soldiers are going at dawn.
//
// What he can bring back besides the ox, and only one of them:
//   namil      if they took him. He'll be hurt, and she can't carry two.
//   case       if they got the orders. They'll know by morning that it's known.
//   medicine   if there was nothing left to put right. It costs the beans.
const say=name=>(ko,en)=>name+'|'+ko+'|'+en
const J=say('Jun-seo'),D=say('Dong-wook'),M=say('Man-su'),K=say('Deok-jae'),S=say('Seong-ho'),O=say('Ok-bun'),N=say('Nam-il')
const F=say('Farm boy'),Y=say('Young soldier'),V=say('Older soldier'),C=say('Soldier'),P=say('Sleepy soldier'),W=say('Captain'),I=say('Clerk'),G=say('Sergeant'),T=say('Man in the tent')

const outcome=ops=>ops.game.raid??{manSu:'home',deokJae:'home',namIl:'fighting',orders:'intercepted',losses:0}
const has=(ops,name)=>ops.game.deeds.has(name)
const quiet=ops=>!ops.game.queue.length
const done=(ops,name)=>{
  ops.game.deeds.add(name)
  ops.save()
}
// Whoever knows her best and is still there to say so.
const coach=ops=>outcome(ops).manSu==='home'?'mansu':outcome(ops).deokJae==='home'?'deokjae':'okbun'
const three=ops=>['lee','mansu'].filter(id=>ops.who(id)?.hp && (id==='lee' || outcome(ops).manSu==='home'))
const captured=ops=>ops.facts.held===1

const wait=(ops,id,x,d,at='player',more={})=>{
  const a=ops.who(id)
  const {pose=null,holding=null,...rest}=more
  if(a) Object.assign(a,{path:null,pose,holding,seated:!!more.seated,duck:0,still:{x,d,face:at,...rest}})
}
const goes=(ops,id,path,pace=2.4)=>{
  const a=ops.who(id)
  if(!a) return
  a.pose=a.holding=null
  ops.send(a,path,pace)
}
const put=(ops,id,x,d,yaw,more={})=>{
  const a=ops.who(id)
  if(a) Object.assign(a,{x,d,yaw,path:null,still:null,pose:null,holding:null,seated:false,duck:0,hidden:false,...more})
}
// What each of them does with an evening. The rifles are stacked, so everybody
// has two hands, and nobody sits there waiting to be spoken to.
const chore=(ops,id)=>{
  const went=outcome(ops),{x,d,yaw,...does}=ring[id],lying=went.deokJae==='home'
  // The bowl needs two of them, and she needs somebody to look after.
  if(id==='rifle2' && went.namIl==='lost') does.pose=lying?'mend':'warm'
  if(id==='okbun' && !lying) does.pose='mend'
  // With Man-su still up on the road he won't lie down, whatever she says.
  if(id==='deokjae' && went.manSu!=='home') return {x:4.24,d:4.9,yaw,seated:true,pose:'warm'}
  if(id==='okbun' && lying && went.manSu!=='home') return {x:3.52,d:5.26,yaw,pose:'tend'}
  return {x,d,yaw,...does}
}
// Later on the bowl is empty. One of them has lain down and the other minds the
// fire. She has gone back to whoever needs her, and Seong-ho is on his feet.
const late=ops=>{
  const lying=ops.who('deokjae')?.hp
  evening(ops,...lying?['okbun','deokjae']:[])
  if(!captured(ops) && ops.who('namil')?.hp) put(ops,'namil',1.49,4.67,ring.namil.yaw,{seated:true,pose:'mend',still:{x:1.49,d:4.67,yaw:ring.namil.yaw,seated:true}})
  put(ops,'rifle1',ring.rifle1.x,ring.rifle1.d,ring.rifle1.yaw,{pose:'warm',seated:true,still:{...ring.rifle1,seated:true}})
  put(ops,'rifle2',.75,5.35,-2.376,{pose:'feed',still:{x:.75,d:5.35,yaw:-2.376}})
  put(ops,'mentor',-1.4,6.1,.1,{holding:'notebook',still:{x:-1.4,d:6.1,yaw:.1}})
}
const settled=(ops,id)=>{
  const {x,d,yaw,seated,...does}=chore(ops,id)
  return {x,d,yaw,seated:!!seated,...does,still:{x,d,yaw,seated:!!seated}}
}
const evening=(ops,...ids)=>{for(const id of ids) if(ops.who(id)?.hp) Object.assign(ops.who(id),{path:null,holding:null,duck:0},settled(ops,id))}

// ---- Being quiet --------------------------------------------------------------
// The others do as he does: low when he is low, and on the far side of the ox
// whenever somebody with a lamp is on this side of it. Dong-wook has the rope.
// Whoever has something to say comes round to where it can be seen who says it.
const speaks=(ops,a)=>ops.game.queue.slice(0,2).some(line=>line.startsWith(a.name+'|'))
function follow(ops,dt,gapTo=1.7){
  const {p,game}=ops,ox=ops.ox
  three(ops).forEach((id,i)=>{
    const a=ops.who(id)
    if(a.path?.length || a.pose || a.busy) return
    a.still=null
    const low=p.crouch>.6 || !!ops.watcher && !ox?.state.hiding
    a.duck=(a.duck||0)+(Number(low)-(a.duck||0))*(1-Math.exp(-dt*7))
    const side=i?-1:1
    const word=!ops.watcher && speaks(ops,a)
    let spot=word?point(p.x+2.4*Math.sin(p.yaw+.48*side),p.d+2.4*Math.cos(p.yaw+.48*side)):ox && ops.facts.loose?ox.along(i?-1.1:ops.facts.pat===1?-.3:.7,(ops.lee??1)*(.95+.1*i)):
      point(p.x-gapTo*(1+i*.8)*Math.sin(p.yaw)+.3*side*Math.cos(p.yaw),p.d-gapTo*(1+i*.8)*Math.cos(p.yaw)-.3*side*Math.sin(p.yaw))
    if(!ops.field.open(spot.x,spot.d,.35)) spot=point(p.x+(word?1.7:-1.2)*Math.sin(p.yaw),p.d+(word?1.7:-1.2)*Math.cos(p.yaw))
    const left=distance(a,spot)
    a.going=left>(a.going?.35:.9)
    if(a.going) return game.walk(a,spot,clamp(left*1.4,.8,4.4),dt)
    const turn=Math.atan2(Math.sin(bearing(a,p)-a.yaw),Math.cos(bearing(a,p)-a.yaw))
    a.yaw+=clamp(turn,-dt*3,dt*3)
  })
}
// What a man who ought to be awake makes of it. Returns whoever is certain.
function awake(ops,dt,ids){
  const {p,game,field,clock}=ops,ox=ops.ox
  ops.watcher=null
  if(quiet(ops)) ops.heardBy=null
  let sure=null
  for(const id of ids){
    const a=ops.who(id)
    if(!a?.hp || a.hidden || a.asleep) continue
    const range=distance(a,p),low=p.crouch>.6
    const lit=Math.max(lightAt(p),a.lantern?1.05-range/9:0)
    const reach=(low?8:14)*(.28+.72*clamp(lit,0,1))
    // Down in the bed of the stream the bank hides him from anybody who isn't on the edge of it.
    const under=low && range>2.4 && p.d<106 && Math.abs(p.x-streamX(p.d))<2.3
    const cover=under || !!ox && ops.facts.loose && distance(p,ox.state)<2.7 && ox.hides(a,p)
    const seen=range<reach && Math.cos(bearing(a,p)-a.yaw)>.3 && !cover && !(a.fooled>clock) && !!field.exposedPlayer(a,p)
    const heard=!(a.fooled>clock) && range<(p.sprint>.4?8:p.speed>2.4 && !low?3.4:0)*(ops.muffled?.45:1)
    if(cover && !under && range<9) ops.watcher=a
    a.notice=clamp((a.notice??0)+(seen?dt*(.35+1.1*(1-range/reach)):heard?dt*.5:-dt*.35),0,1)
    if(a.notice>.35 && !a.path?.length){
      const turn=Math.atan2(Math.sin(bearing(a,p)-a.yaw),Math.cos(bearing(a,p)-a.yaw))
      a.yaw+=clamp(turn,-dt*1.4,dt*1.4)
    }
    // Something rang or somebody sang. He looks that way.
    if(ops.noise && clock-ops.noise.at<.1 && distance(a,ops.noise)<ops.noise.r && !(a.fooled>clock)) a.notice=Math.min(.8,a.notice+.24)
    if(a.notice>=1) sure=a
  }
  return sure
}
// The first time it is let go as a noise in the night. But nobody sleeps through
// a tent that shakes.
function caught(ops,a){
  const {facts,game,p}=ops
  if(ops.sunk){
    if(!ops.black) return true
    ops.sunk=0
    back(ops)
    if(ops.behind) ops.talk([D('소 뒤로! 소 뒤로 숨어!','Behind the ox! Get behind her!')],true)
    else if(facts.late===1) ops.talk([(three(ops).includes('mansu')?M:D)('숨 쉬어. 저 사람 갔다.','Breathe. He’s gone.')],true) // voice: whisper
    ops.unveil()
    ops.save()
    return true
  }
  if(!a) return false
  for(const id of guards) if(ops.who(id)) ops.who(id).notice=0
  a.fooled=ops.clock+9
  if(!facts.spared && a.key!=='rouse2' && distance(ops.who('lee'),a)<16){
    facts.spared=1
    ops.heardBy=a.key
    ops.talk([C('誰だ。','Who’s there?'),
      D('숨어!','Hide!'), // voice: whisper
      C('…気のせいか。','…Must be nothing.')],true)
    ops.save()
    return false
  }
  facts.late=(facts.late??0)+1
  ops.behind=a.key==='sleepy'
  ops.sunk=1
  game.curtain={from:ops.clock,title:'They lie still until it is quiet again'}
  ops.talk([C('誰だ！','Who’s there!')],true)
  return true
}
const guards=['bank','bucket','young','old','farm','sleepy','lane','cook']
// They lay flat until it was over, and started again from the last safe place.
function back(ops){
  const {p,facts}=ops,[x,d,yaw]=facts.station,ox=ops.ox
  Object.assign(p,{x,d,yaw,speed:0,crouch:0})
  for(const [i,id] of three(ops).entries()) put(ops,id,...Object.values(ops.field.nearest(x-(1+i)*Math.sin(yaw)+.6*i,d-(1.2+i)*Math.cos(yaw))),yaw)
  if(facts.loose && facts.oxAt) ox.place(...facts.oxAt)
  if(ox.state.load) mountMan(ops)
  // He has gone back to sleep, and it was a dream.
  if(facts.loose && !facts.pat && ops.who('sleepy')) put(ops,'sleepy',-.7,111.75,2.4,{pose:'sleep',asleep:true})
  for(const id of guards) if(ops.who(id)) ops.who(id).notice=0
  // The man with the lamp is at the far end of his round, and stays there a little longer every time.
  if(facts.loose) put(ops,'lane',...cross[0],1.5,{turn:0,wait:-2.5*Math.min(5,facts.late)})
}
const mark=(ops,x,d,yaw)=>{
  const {facts}=ops
  facts.station=[x,d,yaw]
  if(facts.loose) facts.oxAt=[+ops.ox.x.toFixed(2),+ops.ox.d.toFixed(2),+ops.ox.yaw.toFixed(2)]
  ops.save()
}
// A round with a lamp on it, there and back.
function round(ops,id,path,pace=1.15,rest=2.4){
  const a=ops.who(id)
  if(!a?.hp || a.hidden || a.path?.length || a.notice>.35) return
  a.wait=(a.wait??0)+1/60
  if(a.wait<rest) return
  a.wait=0
  a.turn=((a.turn??0)+1)%2
  ops.send(a,a.turn?path:[...path].reverse(),pace)
}

// ---- One: why they go ---------------------------------------------------------
const why=ops=>{
  const went=outcome(ops),id=coach(ops),him=ops.who(id)
  const going=()=>{goes(ops,'lee',[[-2.3,5.7]],2.4)}
  return [
    ...id==='mansu'?[
      [S('만수, 소 없이도 쌀을 실어 올 수 있겠나?','Man-su, can we fetch our rice without your ox?')],
      .5,
      [M('못 해요. 사람이 지고 오기엔 너무 멀어요.','No. It’s too far for men to carry it.'),M('우리 집도 누렁이 하나로 먹고살고요.','And that ox is all my family has to live on.')],
      ...went.deokJae==='home'?[]:[.9,[M('덕재는 못 지켰어요. 누렁이라도 데려와야죠.','I couldn’t save Deok-jae. I can at least bring her home.')]],
      .9,
      ()=>{him.still={x:him.x,d:him.d,yaw:.1}},
      [M('소를 끌고 간 놈들이 저 위에서 자요. 저 혼자라도 갈 거예요.','The men who took her are camped up there. I’ll go alone if I must.')]
    ]:[
      [S('만수네 소가 없으면 쌀을 실어 올 수가 없다.','Without Man-su’s ox we can’t fetch our rice.')],
      .5,
      ...id==='deokjae'?[
        [K('누나는 남편을 잃었어요. 소까지 없으면 굶어요.','My sister has lost her husband. Without the ox she’ll go hungry too.')],
        .9,
        [K('소를 끌고 간 놈들이 저 위에서 자요. 제가 갈게요.','The men who took her are camped up on that hill. I’ll go.'),J('넌 다쳤잖아. 내가 갈게.','You’re hurt. I’ll go.')]
      ]:[
        [O('만수 아저씨 식구들은 그 소로 먹고살아요.','That ox is all Man-su’s family has to live on.')],
        .9,
        [O('소를 끌고 간 놈들이 저 위에서 자고 있어요.','The men who took her are camped up on that hill.'),J('제가 데려올게요.','I’ll bring her back.')]
      ]
    ],
    ...captured(ops)?[[S('남일이도 저 위에 묶여 있다.','They’re holding Nam-il up there too.'),J('그럼 둘 다 데려올게요.','Then we’ll bring them both back.')]]:id==='mansu'?[[J('같이 가요, 형.','I’m coming with you.')]]:[],
    going,
    [D('쉰 명이 자는 데를… 알았어. 나도 가.','There are fifty men up there. …All right. I’m coming too.')],
    .6,
    [S('총은 두고 가라. 한 방이면 쉰 명이 깬다.','Leave the rifles here. One shot wakes all fifty.')],
    .5,
    // What the day was fought for. Up there he finds out what the names are.
    went.orders==='intercepted'?
      [J('오늘 뺏은 명령서는요?','What about the orders we took today?'),S('이름만 죽 적혀 있더라. 다녀와서 읽자.','It’s only a long list of names. We’ll read it when you’re back.')]:
      [D('놈들 명령서는 뭐가 적혔는지도 몰라요.','We still don’t know what’s in their orders.'),S('그럼 위에서 귀를 열어 둬라.','Then keep your ears open up there.')]
  ]
}
// How she is led: a bean while she is close, Man-su's tune when she isn't.
const count={
  from:ops=>outcome(ops).manSu==='home'?[2,-.7,-.42,-.06]:[2,-.7,-.16,-.08],
  enter(ops){
    Object.assign(ops.facts,{night:.97,hour:null})
    // Told again from an older save, it hasn't happened yet.
    for(const name of ['bootsTaken','bootsBack','farmBoyTied','farmBoyLeft','namilFetched','caseFetched','medicine','thirdOx','letterSaid','cleanAway']) ops.game.deeds.delete(name)
    evening(ops,...Object.keys(ring).filter(id=>id!=='namil' || !captured(ops)))
  },
  update(ops,dt){
    const {facts,game}=ops,id=coach(ops),him=ops.who(id),near={reach:2.4,front:.2,height:him.seated?.8:1.2}
    if(!facts.asked){
      ops.aim(ops.who('mentor'),'Seong-ho','Hear what Seong-ho has to say','')
      if(!play(ops,'why',dt,[1.4,...why(ops)])) return false
      facts.asked=1
      if(id==='mansu') him.still={x:him.x,d:him.d,face:'player'}
      ops.save()
    }
    if(!facts.beans){
      ops.aim(him,him.name,'Get ready to bring the ox back','')
      ops.chat('beans',[id==='mansu'?M('이름은 누렁이야. 콩 하나 주면 따라와.','Her name’s Nureongi. Give her a bean and she’ll follow you.'):(id==='deokjae'?K:O)('이름은 누렁이예요. 콩 하나 주면 따라와요.','Her name’s Nureongi. Give her a bean and she’ll follow you.')])
      if(ops.offer('beans',him,'Take the bag of beans',near) && ops.said('beans')){
        facts.beans=14
        game.emit('cloth',him)
      }
      return false
    }
    // He hums it, and then the player does.
    if(!facts.tune){
      ops.aim(him,him.name,'Learn the tune she comes to','')
      if(!play(ops,'tune',dt,[
        [id==='mansu'?M('안 오면 이 노래를 불러. 멀리서도 알아들어.','If she won’t come, hum this. She knows it from far away.'):id==='deokjae'?K('안 오면 이 노래를 불러요. 매형이 늘 부르던 거예요.','If she won’t come, hum this. Man-su always sang it to her.'):O('안 오면 이 노래를 불러요. 만수 아저씨 노래예요.','If she won’t come, hum this. It’s Man-su’s song.')],
        ()=>{game.emit('hum',him)},
        2.8
      ])) return false
      facts.tune=1
    }
    if(facts.tune===1){
      ops.aim(him,him.name,'Learn the tune she comes to','')
      if(ops.offer('tune',him,'Hum it back',{...near,time:2.2,reach:4})) facts.tune=2
      if(ops.active && ops.holding==='tune' && !ops.humming) game.emit('hum',ops.p)
      ops.humming=ops.active && ops.holding==='tune'
      return false
    }
    return play(ops,'off',dt,[.5,[id==='mansu'?M('그거야. 그거면 와.','That’s it. She’ll come to that.'):(id==='deokjae'?K:O)('맞아요. 그거면 와요.','That’s it. She’ll come to that.')]])
  },
  leave(ops){ops.humming=false},
  skip(ops){Object.assign(ops.facts,{night:.97,beans:14})}
}

// ---- Two: which way they took her -------------------------------------------
// Fifty pairs of boots went up the road. She didn't, because of the gravel.
// He has to get down on his heels to tell one from the other in the dark.
const tracks={
  enter(ops){
    const {facts}=ops
    facts.sign=0
    const {mansu}=ops.game.tags
    if(mansu && outcome(ops).manSu==='home') mansu.still=mansu.holding=null
  },
  update(ops,dt){
    const {facts,p,game}=ops,mansu=three(ops).includes('mansu'),n=facts.sign,at=signs[n],low=p.crouch>.6
    if(quiet(ops) && ops.who('mansu')?.pose==='tend') ops.who('mansu').pose=null
    follow(ops,dt,1.5)
    if(!facts.looked && ops.elapsed('out',dt)>1.6) ops.chat('gravel',[(mansu?M:D)('길에는 군화 자국뿐이야. 풀밭에서 소 발자국을 찾자.','There are only boot prints on the road. Look for hers in the grass.')])
    if(!at){
      ops.aim(mouth,'Stream','Go up along the stream, where nobody can hear you','')
      return by(ops,mouth,3) && quiet(ops)
    }
    const lost=ops.elapsed('sign'+n,dt)>(n?15:22)
    ops.aim(lost?at:null,lost?'Hoofprint':'','Follow the ox’s hoofprints',low?'':'Hold C to look closely at the ground')
    if(!low || !quiet(ops) || distance(p,at)>2.5 || distance(p,at)>.7 && Math.cos(bearing(p,at)-p.yaw)<.4 || ops.elapsed('look'+n,dt)<.7) return false
    facts.sign=n+1
    facts.looked=1
    ops.save()
    game.emit('grass',at)
    if(n===0) ops.talk([J('여기요. 소 발자국이에요.','Here. These are hers.')])
    if(n===1) mansu && (ops.who('mansu').pose='tend'),ops.talk([(mansu?M:D)('아직 따뜻해. 멀리 못 갔어.','It’s still warm. They can’t be far.')])
    if(n===3) ops.talk([D('…불빛 봐. 쉰 명 맞네.','…Look at the lights. It’s fifty, all right.'),mansu?M('물로 가자. 물은 소리를 먹어.','We’ll go by the stream. Water swallows the noise.'):J('물로 가요. 발소리가 묻혀요.','We’ll go by the stream. It’ll cover the sound of our feet.')])
    return false
  },
  leave(ops){for(const id of ['mansu','lee']) if(ops.who(id)?.pose==='tend') ops.who(id).pose=null},
  skip(ops){Object.assign(ops.facts,{sign:4,looked:1})}
}

// ---- Three: up the stream ---------------------------------------------------------
const beat=[[-15.9,86.4],[-15.9,104.6]]
const ear=point(streamX(95.6)+.5,95.6)
const ditch={
  enter(ops){
    const {facts}=ops
    facts.beans=Math.max(10,facts.beans??12)
    facts.station=[streamX(76)+.2,76,.02]
  },
  resume(ops){ops.muffled=true},
  update(ops,dt){
    const {facts,p,game}=ops
    // The man with the lamp comes down the bank towards them as they come up. But he
    // doesn't start on another round while there is somebody to listen to, or right in front.
    if(p.d>70 && facts.letter!==1 && facts.dip!==1) round(ops,'bank',beat,1.15,0)
    follow(ops,dt)
    // By the fire it gets late, now that nobody up here can see it.
    if(!facts.later && p.d>86 && !Object.keys(ring).some(id=>ops.who(id)?.hp && !three(ops).includes(id) && inView(game,ops.who(id)))){
      facts.later=1
      late(ops)
    }
    if(ops.sunk || caught(ops,awake(ops,dt,facts.letter===1?['bank']:facts.dip===1?['bucket']:['bank','bucket','young','old']))) return caught(ops) && false
    const lamp=ops.who('bank'),close=distance(lamp,p)<11
    if(facts.letter===1) ops.aim(ear,'Under the bank','Keep still. Two soldiers are right above you',close && p.crouch<.6?'Down. The bank will hide you':'')
    else ops.aim(p.d<77?point(streamX(80),80):p.d<91?ear:climb,p.d<91?'Stream':'Picket line','Follow the stream up to where they keep the oxen',facts.dip===1?'Don’t move':close && p.crouch<.6?'Down. The bank will hide you':'')
    if(p.d>89 && facts.station[1]<88) mark(ops,streamX(89)+.2,89,0)
    // A boy, a lamp, and a page with nothing true on it. And a day and an hour.
    if(p.d>92.6 && ops.once('letter')) facts.letter=1
    if(facts.letter===1){
      if(play(ops,'write',dt,[
        [V('夜明けに出発だ。もう寝ろ。','We march at dawn. Go to sleep.')],
        .7,
        [Y('「お母さん、こちらは暖かいです」','“Dear Mother, it’s warm here.”'),V('靴に穴があいてるぞ。','There’s a hole in your boot.'),Y('それは書かない。','I’m not putting that in.')],
        1,
        [V('…俺のも書いてくれ。','…Would you write mine too?'),Y('なんて。','Saying what?'),V('同じでいい。','The same will do.')],
        1.6,
        [J('새벽에 떠난대요. 소도 끌고 가겠죠.','They leave at dawn. They’ll take her with them.'),D('그럼 오늘 밤뿐이네.','Then it has to be tonight.')] // voice: whisper
      ])){
        facts.letter=2
        ops.save()
      }
    }
    // Two of them, upside down on sticks, belonging to somebody who is writing home.
    if(facts.letter===2 && !facts.boots && !facts.dip){
      if(by(ops,boots,9)) ops.chat('boots',[D('…저 장화, 나한테 맞겠는데.','…Those boots would fit me.'),J('저 애 거야.','They’re that boy’s.')]) // voice: whisper
      if(ops.said('boots') && ops.offer('boots',boots,'Take the boy’s boots',{time:.9,reach:2.1,front:.3,height:.5,hands:'lay',kneel:.35})){
        facts.boots=1
        game.emit('cloth',boots)
        done(ops,'bootsTaken')
      }
    }
    // Somebody wants water, and this is where the water is.
    const him=ops.who('bucket')
    if(p.d>99.4 && !facts.dip && facts.letter===2 && quiet(ops) && (facts.boots || ops.elapsed('bare',dt)>5 || p.d>102)){
      facts.dip=1
      facts.time.dip=0
      mark(ops,streamX(98)+.2,98,0)
      ops.send(him,[[-17.9,103.2]],2)
      ops.talk([C('水、水…','Water, water…')],true)
    }
    if(facts.dip===1){
      // Over his shoulder he would see anything that moves.
      if(!him.path?.length){
        him.pose='wash'
        if(ops.elapsed('dip',dt)>1.2) ops.once('splash') && game.emit('splash',him)
        if(p.speed>.35 && distance(him,p)<8) him.notice=Math.min(1,(him.notice??0)+dt*1.6)
        if(facts.time.dip>4.6){
          facts.dip=2
          him.pose=null
          him.fooled=ops.clock+9
          ops.send(him,[[-13,105.6],[-6.8,107.6]],1.7)
          ops.talk([C('…つめてえ。','…Cold.')])
        }
      }
      return false
    }
    return facts.dip===2 && by(ops,climb,2) && quiet(ops)
  },
  leave(ops){ops.muffled=false},
  skip(ops){Object.assign(ops.facts,{letter:2,dip:2,station:[climb.x,climb.d,1]})}
}

// ---- Four: her, and whoever sits up with her ---------------------------------------
const lines={
  enter(ops){
    const {facts}=ops
    ops.ox.state.held=1
    mark(ops,climb.x+.4,climb.d+.4,1.2)
  },
  resume(ops){ops.muffled=false},
  update(ops,dt){
    const {facts,p,game}=ops,ox=ops.ox,{state}=ox,boy=ops.who('farm'),mansu=three(ops).includes('mansu'),him=ops.who('namil')
    follow(ops,dt)
    if(ops.sunk || caught(ops,awake(ops,dt,['bank']))) return caught(ops) && false
    round(ops,'bank',beat)
    if(!facts.met){
      ops.aim(ox.muzzle,'Man-su’s ox','Get to the ox without waking anybody','')
      if(!by(ops,ox.state,5.6)) return false
      if(!play(ops,'met',dt,[
        [mansu?M('누렁아.','Nureongi.'):J('누렁아.','Nureongi.')],
        ()=>{state.nod=-.35;game.emit('snort',ox.muzzle)},
        1.4
      ])) return false
      facts.met=1
      ops.save()
    }
    if(!facts.straw){
      ops.aim(heap,'Straw','Find something to keep her bell quiet','')
      if(ops.offer('straw',heap,'Take a handful of straw',{time:.5,reach:2.2,front:.1,height:1.05})){
        facts.straw=1
        game.emit('straw',p)
        game.held='straw'
      }
      return false
    }
    if(!state.stuffed){
      game.held='straw'
      ops.aim(ox.muzzle,'Nureongi','Stuff the straw into her bell','')
      if(ops.offer('stuff',ox.along(1.05),'Push the straw into her bell',{time:1.7,reach:2.2,front:.1,height:1.15,hands:'tend'})){
        state.stuffed=1
        game.held=null
        game.emit('straw',p)
        ops.save()
      }
      return false
    }
    if(!facts.lowed){
      ops.aim(ox.muzzle,'Nureongi','Keep still','')
      if(!play(ops,'lowed',dt,[
        1.2,
        ()=>{game.emit('low',ox.muzzle);state.nod=-.5},
        1.6,
        ()=>{game.emit('low',point(-15.8,115))},
        .8,
        ()=>{game.emit('low',point(-17.6,117))},
        1.5,
        [C('うるせえなあ…','Pipe down…')]
      ])) return false
      facts.lowed=1
      ops.save()
      return false
    }
    // He has been there the whole time.
    if(!facts.boy){
      if(!facts.up){
        facts.up=1
        boy.asleep=false
        boy.pose=null
        boy.still={x:boy.x,d:boy.d,face:'player'}
      }
      ops.aim(boy,'','Don’t move','')
      if(!play(ops,'boy',dt,[
        1.8,
        [F('…その牛、右の肩が擦れてる。','…Her right shoulder’s rubbed raw.')],
        .9,
        [F('油、塗っといた。','I put some grease on it.')],
        1,
        [D('…뭐래?','…What’s he saying?'),J('누렁이 어깨에 기름을 발라 줬대요.','He put grease on her sore shoulder.')], // voice: whisper
        1.2,
        [J('…どうして。','…Why?'),F('うちにも牛がいる。','We have an ox at home, too.')],
        1.6,
        [F('…俺は寝てる。','…I’m asleep.')],
        ()=>{boy.still={x:boy.x,d:boy.d,yaw:-2.1,seated:true}},
        1.6
      ])) return false
      facts.boy=1
      ops.save()
    }
    if(!facts.tied && !facts.loose){
      ops.chat('wrists',[F('…縛ってくれ。寝てたと思われたら、殴られる。','…Tie my hands. If they think I slept, they’ll beat me.')]) // voice: whisper
      if(ops.said('wrists') && ops.offer('tie',boy,'Tie his hands, so that nobody blames him',{time:3.4,reach:2.1,front:.2,height:.8,hands:'fence',kneel:.45})){
        facts.tied=1
        boy.pose='bound'
        game.emit('wood',boy)
        done(ops,'farmBoyTied')
        ops.talk([F('…もっときつく。','…Tighter.')])
      }
    }
    // Whoever they led off with a rope round him is on the other side of the wagon.
    if(captured(ops) && !facts.freed && !facts.left){
      if(ops.once('heard',[N('…준서냐? 왔구나.','…Jun-seo? You came.')])) return false // voice: whisper
      if(by(ops,wheel,3.2)) ops.chat('proud',[N('소나 챙겨. 난 걸어갈 수 있어.','See to the ox. I can walk.'),J('일어나 보세요.','Stand up, then.'),N('…조금 있다가.','…In a minute.')])
      if(ops.offer('free',him,'Untie Nam-il',{time:2.8,reach:2.2,front:.1,height:.8,hands:'fence',kneel:.5})){
        facts.freed=1
        game.emit('cloth',him)
        him.pose=null
        ops.save()
      }
    }
    if(facts.freed && !state.load){
      ops.aim(ox.muzzle,'Nureongi','Get Nam-il onto the ox. He can’t walk','')
      if(!play(ops,'mount',dt,[
        ()=>{goes(ops,'namil',[[-14.6,113.9],[post.x-1.1,post.d-1.2]],1.05)},
        ()=>!him.path?.length,
        [mansu?M('태워.','Put him up.'):J('타세요.','Get on.'),N('…아무한테도 말하지 마.','…Don’t tell anybody about this.')] // voice: whisper
      ])) return false
      state.load='namil'
      facts.time.up=0
      him.carriedBy=true
      game.emit('lift',him)
      ops.game.raid={...outcome(ops),namIl:'hurt'}
      done(ops,'namilFetched')
    }
    ops.aim(post,'Nureongi',captured(ops) && !facts.freed?'Untie the ox, or untie Nam-il first':'Untie the ox','')
    if(ops.offer('untie',post,captured(ops) && !facts.freed?'Untie the ox and go':'Untie the ox',{time:1.5,reach:2.6,front:0,height:1.05,hands:'fence'})){
      Object.assign(state,{held:0,tied:0,keen:.55})
      facts.loose=1
      if(captured(ops) && !facts.freed){
        facts.left=1
        ops.talk([N('그래, 가. 걔가 나보다 쓸모 있지.','That’s right, go. She’s more use than me.')])
      }
      if(!facts.tied) done(ops,'farmBoyLeft')
      return true
    }
    return false
  },
  leave(ops){
    ops.game.held=null
    ops.save()
  },
  skip(ops){
    Object.assign(ops.facts,{loose:1,met:1,straw:1,lowed:1,boy:1})
    Object.assign(ops.ox.state,{held:0,tied:0,stuffed:1})
  }
}

// ---- Five: through the middle of them -------------------------------------------------
// He comes up to the way out from the right, looks along it, and walks back.
const cross=[[18.6,107],[11,107.2]]
const second=ops=>ops.facts.freed?null:ops.facts.case?'case':outcome(ops).orders!=='intercepted'?'case':!captured(ops)?'medicine':null
const lead={
  enter(ops){
    const {facts}=ops
    facts.pat=0
    mark(ops,-9.4,111,2.2)
  },
  resume(ops){
    ops.lee=1
    ops.ox.state.held=0
  },
  update(ops,dt){
    const {facts,p,game}=ops,ox=ops.ox,{state}=ox,mansu=three(ops).includes('mansu')
    follow(ops,dt)
    ops.chat('start',[(mansu?M:D)('콩 하나 줘. 그래야 따라와.','Give her a bean. Then she’ll follow you.')]) // voice: whisper
    if(ops.sunk || caught(ops,awake(ops,dt,facts.pat===1 || state.held?[]:['lane']))) return caught(ops) && false
    // While he listens at the captain's wall, or has to reach under it, nothing else is asked of him.
    const busy=facts.tally===1 || facts.hook===1 || facts.brush===1 && !!facts.ear ||
      facts.stuck===1 && second(ops)==='case' && !facts.case,did=busy?null:ox.offers()
    if(did==='hum' && facts.pat===1) ops.who('sleepy').notice=1
    // Which side of her is the dark one just now?
    const eyes=ops.watcher
    if(eyes) ops.lee=Math.sign(Math.sin(bearing(ox.state,p)-ox.yaw))||1
    const k=lane.findIndex(([x,d],i)=>i>(facts.at??0) && (Math.hypot(ox.x-x,ox.d-d)<2.2 || i===(facts.at??0)+1 && Math.hypot(p.x-x,p.d-d)<1.3 && distance(ox.state,p)<4.5))
    if(k>0){
      facts.at=k
      mark(ops,...(([x,d])=>[x,d])(lane[k]),bearing(point(...lane[k]),point(...lane[Math.min(k+1,lane.length-1)])))
    }
    const next=point(...lane[Math.min((facts.at??0)+1,lane.length-1)])
    const says=state.at?'She’s eating. Another bean, or the tune':ox.lure && state.keen<.75?'She’s noticed something to eat. A bean before she gets there':''
    if(says) ops.tip=[says,ops.clock]
    const hungry=ops.clock-(ops.tip?.[1]??-9)<2.2?ops.tip[0]:''
    ops.aim(next,'Way out','Lead Nureongi out through the tents',eyes?'Keep her between you and the lamp':hungry)

    // ---- He only got up for a minute ----
    const sleepy=ops.who('sleepy')
    if(!facts.pat && ox.x>-5.4){
      facts.pat=1
      facts.cue={...facts.cue,pat:0}
      mark(ops,-8.2,111,1.9)
      facts.oxAt=[-6,110.4,1.8]
      Object.assign(sleepy,{asleep:false,pose:null,after:1.3})
      game.emit('cloth',sleepy)
      ops.talk([D('한 놈 일어난다. 소 뒤로 숨어!','One of them’s getting up. Get behind her!')],true) // voice: whisper
    }
    if(facts.pat===1){
      const side=Math.sign(Math.sin(bearing(ox.state,sleepy)-ox.yaw))||1
      state.held=1
      ops.watcher=sleepy
      ops.lee=-side
      ops.aim(ox.along(-.2,-1.25*side),'Her far side','Keep the ox between him and you',facts.beans>0?'A bean keeps her still':'')
      sleepy.after=Math.max(0,(sleepy.after??0)-dt)
      const want=ox.along(.1,side*1.05),there=!sleepy.path?.length && distance(sleepy,want)<.9
      if(!sleepy.after && !there && !sleepy.path?.length) ops.send(sleepy,[[want.x,want.d]],1.15)
      // While she has something to think about she stands. After that she walks off, and there they are.
      state.keen=Math.max(0,state.keen-dt*(there?.085:.02))
      const near=distance(sleepy,p),shown=near<3.6 && !ox.hides(sleepy,p) && Math.cos(bearing(sleepy,p)-sleepy.yaw)>.1
      sleepy.notice=clamp((sleepy.notice??0)+(state.keen<=0?dt*2:shown?dt*(there?.55:.38):-dt*.6),0,1)
      if(sleepy.notice>=1){
        facts.pat=0
        caught(ops,sleepy)
        return false
      }
      if(there){
        sleepy.yaw+=clamp(Math.atan2(Math.sin(bearing(sleepy,ox.state)-sleepy.yaw),Math.cos(bearing(sleepy,ox.state)-sleepy.yaw)),-dt*3,dt*3)
        sleepy.pose='pat'
        if(!play(ops,'pat',dt,[
          [P('おう…お前か。','Oh… it’s you.')],
          1.2,
          [P('国はどこだ。','Where are you from, then?')],
          2,
          [P('…遠いな。俺もだ。','…Long way. So am I.')],
          2.4,
          [P('…あったけえなあ、お前。','…You’re so warm.')],
          1.6
        ])) return false
        facts.pat=2
        sleepy.pose=null
        state.held=0
        state.keen=Math.max(.4,state.keen)
        sleepy.fooled=ops.clock+60
        ops.send(sleepy,[[-6.6,110.2],[-7,106.6],[-12.4,107.4]],1.3)
        ops.send(ops.who('bank'),[[-15.4,107],[-14.6,111.4]],1.5)
        ops.save()
      }
      return false
    }
    if(facts.pat===2 && !facts.tally && ox.x>.4 && quiet(ops)) facts.tally=1
    if(facts.tally===1) return tally(ops,dt) && false
    if(facts.tally===2 && !facts.hook && ox.x>4.4){
      state.held=1
      if(quiet(ops)) facts.hook=1
      return false
    }
    if(facts.hook===1) return unhook(ops,dt) && false
    if(facts.brush!==1) round(ops,'lane',cross,1.05,3)

    // ---- What is said inside the captain's tent ----
    if(facts.hook===2 && ox.d<105.1 && !facts.brush){
      state.held=1
      if(quiet(ops)) facts.brush=1
    }
    if(facts.brush===1){
      const read=outcome(ops).orders!=='intercepted'
      // Once he is there, what he should look at is the lit tent and the two shadows on it.
      // It goes on from then, wherever he takes another step to.
      if(!facts.ear && distance(rubs,game.p)<2.8) facts.ear=1
      ops.aim(facts.ear?{...desk,y:1.3}:rubs,'Captain’s tent',facts.ear?'Keep still and listen':'Listen at the captain’s tent','')
      if(play(ops,'brush',dt,[
        .6,
        [D('잠깐. 저 천막에 불이 켜져 있어.','Wait. There’s a light on in that tent.'),J('대장 천막이에요. 들어 볼게요.','That’s their captain’s. Let me listen.')], // voice: whisper
        ()=>!!facts.ear,
        .9,
        ...read?[
          [W('次。','Next.'),I('…柿木谷。八軒。','…Persimmon Hill. Eight houses.')],
          .8,
          [W('奴らに米をやった村は、全部だ。','I want every village that gave them rice.'),W('夜明けに出る。','We march at dawn.'),I('…はい。','…Yes, sir.')]
        ]:[
          [W('命令書はまだか。','Where are my orders?'),I('…見つかりません。','…They haven’t been found, sir.'),W('お前が写したんだろう。思い出せ。','You copied them out. So remember them.')],
          1.2,
          [I('…柿木谷。八軒。','…Persimmon Hill. Eight houses.'),W('奴らに米をやった村は、全部だ。','I want every village that gave them rice.')],
          1.4,
          [I('…思い出せません。','…I can’t remember.')],
          ()=>{game.emit('slap',desk)},
          .8,
          [W('夜明けに出る。それまでに思い出せ。','We march at dawn. Remember them by then.')]
        ],
        1.8,
        [J('…마을 이름이에요. 우리한테 쌀을 준 마을이요.','…They’re naming villages. The ones that gave us rice.')], // voice: whisper
        .7,
        [...read?[D('명령서가 그거였어?','So that’s what their orders are?')]:[D('우리가 뺏은 종이… 이름만 적혀 있던 거.','The orders we took… That list of names.')], // voice: whisper
          J('…새벽에 거기로 간대요.','…That’s where they’re marching at dawn.')], // voice: whisper
        1
      ])){
        facts.brush=2
        ops.who('lane').fooled=ops.clock+10
        Object.assign(state,{held:0,keen:Math.max(.5,state.keen)})
        ops.save()
      }
      return false
    }
    // The one time that he wants her to stop.
    ops.wantsHay=second(ops)==='case' && !facts.case && facts.stuck!==2 && ox.d<107.6 && ox.d>101
    if(ops.wantsHay && facts.brush===2){
      ops.chat('door',[D('저 안에 마을 명단이 있어. 대장을 문으로 불러내야 돼.','The list of villages is in there. We need the captain at the door.'),mansu?M('문 앞에 건초가 있네. 누렁이를 거기 세우자.','There’s hay by the door. Let her stop there.'):J('문 앞에 건초가 있어요. 누렁이를 거기 세워요.','There’s hay by the door. Let her stop there.')]) // voice: whisper
      if(!facts.stuck) ops.aim(ops.said('door')?lures.find(at=>at.id==='hay'):next,'Hay','Let the ox stop at the hay by the captain’s door','Or lead her past it')
    }
    // She has found the captain's hay, and the captain's hay is by the captain's door.
    // He doesn't shout before the others have said what the hay is for.
    const ready=!ops.wantsHay || ops.said('door') && quiet(ops)
    if(state.at==='hay' && !facts.stuck && !ready) state.ate=Math.min(state.ate??0,6)
    if(state.at==='hay' && !facts.stuck && ready && (state.ate??0)>.6){
      facts.stuck=1
      // Everybody who is up looks at the captain now.
      ops.who('lane').fooled=ops.clock+15
      facts.time.stuck=0
      ops.talk([W('…誰だ、ここに牛をつないだのは！','…Who tied an ox outside my door?'),...ops.wantsHay?[D('지금이야. 뒤로 돌아가!','Now. Go round the back!')]:[]])
    }
    // From his table to the flap, and back to it when she has gone.
    const captain=ops.who('captain'),inside=facts.stuck===1?point(11.35,102.62):point(13.9,103.2)
    captain.x+=(inside.x-captain.x)*Math.min(1,dt*2)
    captain.d+=(inside.d-captain.d)*Math.min(1,dt*2)
    if(facts.stuck===1){
      const left=22-ops.elapsed('stuck',dt)
      state.ate=Math.min(state.ate??0,7)
      if(second(ops)==='case' && !facts.case) ops.aim(canvas,'Loose canvas','Take the list while the captain is at the door','Reach in under the canvas at the back')
      if(second(ops)==='case' && !facts.case && ops.offer('reach',canvas,'Reach in under the canvas',{time:3,reach:2.1,front:.1,height:.9,hands:'lay',kneel:.2,cost:-3})){
        facts.case=1
        game.emit('paper',canvas)
        ops.game.raid={...outcome(ops),orders:'intercepted',known:true}
        done(ops,'caseFetched')
        ops.talk([J('…안에 있던 사람이 제 손을 봤어요.','…Somebody inside saw my hand.'),J('…보고도 계속 글만 썼어요.','…And he just went on writing.')]) // voice: whisper
      }
      if(state.at!=='hay' || left<0){
        facts.stuck=2
        if(left<0){
          Object.assign(state,{at:null,eaten:[...state.eaten,'hay'],keen:.5})
          facts.hurried=1
        }
      }
    }
    // Only if there was nothing else to put right, and only if he has beans to leave.
    if(second(ops)==='medicine' && !facts.box){
      if(by(ops,medic,6.6) && facts.brush===2) ops.chat('box',[outcome(ops).deokJae==='home'?D('저 약통. 덕재한테 필요한 거잖아.','That medicine tin. That’s what Deok-jae needs.'):D('저 약통. 우리 부상자들 줘야지.','That medicine tin. That’s what our wounded need.')])
      if((facts.beans??0)>0 && ops.said('box') && ops.offer('swap',medic,'Take the medicine, and leave him the beans',{time:3.2,reach:2.1,front:.1,height:.8,hands:'lay',kneel:.2,cost:-3})){
        facts.box=1
        facts.beans=0
        game.emit('cloth',medic)
        done(ops,'medicine')
      }
    }
    return ox.d<clear.d+3.6 && Math.abs(ox.x-clear.x)<3 && quiet(ops)
  },
  leave(ops){
    ops.watcher=null
    ops.facts.at=lane.length-1
  },
  skip(ops){Object.assign(ops.facts,{pat:2,tally:2,hook:2,brush:2,stuck:2,at:lane.length-1})}
}

// He counts them every hour, by ear, because it is cold and they are at the
// other end of the rope. There ought to be three.
function tally(ops,dt){
  const {facts,game}=ops,ox=ops.ox,{state}=ox,man=ops.who('bank'),mansu=three(ops).includes('mansu'),him=ops.who(mansu?'mansu':'lee')
  state.held=1
  state.chewing=Math.max(state.chewing,.4)
  const t=ops.elapsed('tally',dt),again=facts.tries>0
  ops.aim(him,mansu?'Man-su':'Dong-wook','Nod to '+(mansu?'Man-su':'Dong-wook')+' when the guard has counted two oxen',facts.counted2?'Now':'')
  if(!facts.hush){
    if(!play(ops,'hush',dt,[.4,[J('소를 세고 있어요. 하나가 비면 들켜요.','He’s counting the oxen. He’ll see that one is gone.'),(mansu?M:D)('내가 소 소리를 낼게. 둘 다음에 신호 줘.','I’ll moo for her. Give me a nod after two.')],.5])) return false // voice: whisper
    facts.hush=1
    facts.time.tally=0
    ops.save()
    return false
  }
  // One. Two. And a gap where the third should be.
  if(t>.6 && !facts.counted1){facts.counted1=1;ops.talk([C('一…','One…')])}
  if(t>2.6 && !facts.counted2){facts.counted2=1;game.emit('snort',man);ops.talk([C('二…','Two…')])}
  const reset=()=>{
    facts.tries=(facts.tries??0)+1
    facts.counted1=facts.counted2=0
    facts.time.tally=-2.4
  }
  if(ops.offer('moo',him,mansu?'Give Man-su the nod':'Give Dong-wook the nod',{reach:10,front:-1,height:1.2,cost:-3})){
    if(!facts.counted2 || t<2.9){
      game.emit('low',him)
      reset()
      ops.talk([C('…四？ もう一回。','…Four? Start again.'),...facts.tries>1?[]:[D('너무 빨랐어. 둘 다음이야.','Too soon. After two.')]])
      return false
    }
    game.emit('low',him)
    facts.tally=2
    state.held=0
    state.keen=Math.max(.55,state.keen)
    state.look=.6
    ops.talk([C('…三。よし。','…Three. Good.')])
    ops.send(man,[[-15.4,107],[-15.9,103]],1.2)
    done(ops,'thirdOx')
    return true
  }
  if(t>7.4){
    ops.talk([C('…二？ おい、一頭足りないぞ！','…Two? Hey, there’s one missing!')],true)
    man.notice=1
    facts.time.tally=-1.4
    facts.counted1=facts.counted2=0
    facts.tries=(facts.tries??0)+1
    caught(ops,man)
  }
  return false
}
// Her horn, somebody's guy rope, and everybody who is asleep on the other end.
function unhook(ops,dt){
  const {facts,game}=ops,ox=ops.ox,{state}=ox,at=ox.along(1.05),need=3.4
  state.held=1
  state.snag=1
  if(ops.once('snag')) game.emit('creak',at),ops.talk([D('…뿔에 걸렸어. 천막 줄.','…Her horn’s caught. It’s a tent rope.')])
  ops.aim(at,'Tent rope','Lift the rope off her horn','Stop whenever somebody in the tent speaks')
  ops.offer('unhook',at,'Lift the rope off',{time:need,reach:2.5,front:-.1,height:1.4,hands:'pull'}) && (facts.lift=1)
  const pulls=ops.active && ops.holding==='unhook',listening=game.queue.length>0
  if(pulls){
    ops.held=Math.max(ops.held,(facts.lift??0)*need)
    facts.lift=Math.max(facts.lift??0,ops.held/need)
    ops.shaking=(ops.shaking??0)+(listening && ops.clock-(ops.stirred??0)>.9?dt:-dt)
    if(!listening) for(const [k,share,...line] of [[1,.24,'…なんの音だ。','…What was that noise?'],[2,.5,'…牛だろ。','…It’ll be the ox.'],[3,.76,'いいから寝ろ。','Just go to sleep.']]) if(facts.lift>share && !(facts.stirs>=k)){
      facts.stirs=k
      ops.stirred=ops.clock
      game.emit('cloth',tents.find(t=>t.id==='c'))
      ops.talk([T(...line)])
      break
    }
  }else ops.shaking=Math.max(0,(ops.shaking??0)-dt)
  if(ops.shaking>.6){
    ops.shaking=0
    Object.assign(facts,{lift:0,stirs:0})
    caught(ops,ops.who('rouse2'))
    return false
  }
  if(!(facts.lift>=1)) return false
  facts.hook=2
  // Time enough to get as far as the captain's tent.
  ops.who('lane').fooled=ops.clock+8
  Object.assign(state,{held:0,snag:0,keen:Math.max(.5,state.keen)})
  ops.save()
  return true
}

// ---- Six: what she has been chewing ------------------------------------------------------
const wake={
  enter(ops){
    const {facts}=ops
    ops.ox.hold()
    mark(ops,-1.6,89.2,0)
    if(three(ops).includes('mansu')) goes(ops,'mansu',[[-6.6,88.8],[-13.8,82],[-18,70],[-16,58],[-14.5,42],[-8,26],[.2,16.5],[.2,6.8]],3.6)
  },
  resume(ops){ops.ox.hold()},
  update(ops,dt){
    const {facts,p,game}=ops,ox=ops.ox,{state}=ox,lee=ops.who('lee')
    if(!facts.awake) follow(ops,dt)
    ops.aim(ox.muzzle,'Nureongi',facts.awake?'Get on':'Get your breath back','')
    if(!facts.awake){
      state.chewing=1
      if(!play(ops,'wake',dt,[
        three(ops).includes('mansu')?[M('먼저 내려가 있을게. 부르면 와.','I’ll go on down. Come when I sing.')]:[outcome(ops).deokJae==='home'?D('밑에서 덕재가 불러 줄 거야. 우린 따라만 가면 돼.','Deok-jae will sing for her from down there. We just follow.'):D('밑에서 옥분이가 불러 준댔어. 우린 따라만 가면 돼.','Ok-bun says she’ll sing for her from down there. We just follow.')],
        1.4,
        [J('다 왔어요.','We’ve done it.')],
        1.2,
        [D('쟤 지금 뭐 먹어?','What’s she eating?'),J('…짚이야. 워낭에 넣은 짚.','…Straw. The straw from her bell.')], // voice: whisper
        1.2,
        ()=>{state.stuffed=0;game.emit('oxbell',ox.muzzle)},
        1.1,
        ()=>{game.emit('oxbell',ox.muzzle)},
        .7,
        ...reasons(ops),
        ()=>{facts.awake=1;rouse(ops)}
      ])) return false
    }
    // He is at the other end of her by the time it matters.
    const tail=facts.freed?ox.along(-1.7,-.75):ox.along(-1.75,.1)
    if(!lee.path?.length && distance(lee,tail)>.5) ops.send(lee,[[tail.x,tail.d]],4)
    ops.talking??=ops.talk([facts.freed?D('꼬리 잡아! 꼬리!','Her tail! Grab her tail!'):D('타! 타라고!','Get on! Get on!')],true)??1
    const at=facts.freed?ox.along(-1.25):ox.along(0)
    ops.aim(at,'Nureongi',facts.freed?'Grab her tail':'Get on','')
    if(!ops.offer('mount',at,facts.freed?'Grab her tail':'Get on her back',{reach:3.2,front:-1,height:1.2}) && ops.elapsed('mount',dt)<9 || distance(lee,tail)>1.6 && ops.elapsed('late',dt)<3) return false
    game.emit('low',ox.muzzle)
    return true
  },
  leave(ops){ops.watcher=null},
  skip(ops){
    ops.facts.awake=1
    ops.ox.state.stuffed=0
  }
}
// Whatever he did, or didn't get round to, is what they find first.
const reasons=ops=>ops.facts.case?[[W('ない！ 名簿がないぞ！','Gone! The list is gone!')]]:
  ops.facts.freed?[[C('捕虜がいない！','The prisoner’s got away!')]]:
  ops.facts.box?[[C('泥棒だ！','Thieves!')]]:
  ops.facts.tied?[[G('おい、誰に縛られた！','You! Who tied you up?')],.6,[C('牛だ！ 牛が逃げるぞ！','The ox! The ox is getting away!')]]:
  [[G('貴様、寝てたのか！','You were asleep?')],()=>{ops.game.emit('slap',ops.who('farm'))},.8,[C('牛だ！ 牛が逃げるぞ！','The ox! The ox is getting away!')]]
function rouse(ops){
  const {game}=ops
  game.emit('signal',ops.who('cook'))
  for(const [i,id] of ['cook','lane','bank','sleepy','rouse1','rouse2','rouse3','rouse4'].entries()){
    const a=ops.who(id)
    if(!a) continue
    Object.assign(a,{asleep:false,pose:null,still:null,notice:0})
    a.after=i*.35
  }
}

// ---- Seven: down ----------------------------------------------------------------------------
const low=kind=>['line','pole','branch'].includes(kind)
const ride={
  enter(ops){
    Object.assign(ops.facts,{ride:{s:0,o:0,v:1.5,grip:3,hit:[]},rung:0})
    ops.save()
  },
  resume(ops){
    ops.astride=true
    ops.ox.state.held=1
    ops.ducked=0
    const {x,d,yaw}=ops.ox.state
    ops.settling=ops.facts.ride.s?null:{x,d,yaw,t:0}
  },
  update(ops,dt,input){
    const {facts,p,game}=ops,ox=ops.ox,{state}=ox,r=facts.ride,rides=!facts.freed,lee=ops.who('lee'),him=ops.who('namil')
    if(ops.thrown===2){
      ops.thrown=0
      ops.unveil()
      ops.talk([D('다시 타!','Back on!')],true)
      ops.save()
      return false
    }
    if(ops.thrown){
      if(!ops.black) return false
      ops.thrown=2
      const from=r.s>stopAt?stopAt:r.s>66?66:0
      // After a couple of falls Dong-wook gets the idea and pushes from behind.
      const falls=(r.falls??0)+1,spared=h=>falls>4 || falls>2 && h.kind!=='pole' && Math.round(h.s)%2
      Object.assign(r,{s:from,o:0,v:1.5,grip:3,hit:hurdles.filter(h=>h.s<from || spared(h)).map(h=>h.s),falls})
      seat(ops,1)
      return false
    }
    ops.aim(point(...Object.values(onRun(length)).slice(0,2)),'Home',facts.standing===1?'Get her moving':rides?'Hold on':'Hold on to her tail',facts.standing===1?'':rides?'A and D to lean  ·  C to duck':'A and D to swing  ·  E to shout “Duck!”')
    ops.dots=facts.standing===1?'':'●'.repeat(r.grip)+'○'.repeat(3-r.grip)

    // ---- Halfway down she stops ----
    if(r.s>=stopAt && facts.standing!==2) return still(ops,dt) && false
    const down=clamp((r.s-60)/30,0,1)
    const pace=r.s<4?2.6:4.1+1.5*down-(r.slow>0?1.8:0)
    r.slow=Math.max(0,(r.slow??0)-dt)
    r.v+=(pace-r.v)*(1-Math.exp(-dt*1.5))
    r.s+=r.v*dt
    // She has ideas of her own about the line.
    const drift=.85*Math.sin(r.s*.21+1.2)+.5*Math.sin(r.s*.47)
    r.side=(r.side??0)+((input.right*2.7+drift*.62)-(r.side??0))*(1-Math.exp(-dt*4.5))
    r.o=clamp(r.o+r.side*dt,-2.1,2.1)
    // Out loud, or with his own neck.
    if(rides) ops.ducked=p.crouch>.45?1:0
    else{
      if(ops.offer('duck',ox.along(1),'Shout “Duck!”',{reach:9,front:-1,height:1.2})){
        ops.shouted=ops.clock
        ops.talk([J('숙여요!','Duck!')],true)
      }
      ops.ducked=Number(ops.clock-(ops.shouted??-9)<1.5)
      him.duck=ops.ducked
    }
    for(const h of hurdles){
      if(r.hit.includes(h.s) || r.s+1.1<h.s) continue
      r.hit.push(h.s)
      const at=onRun(h.s,low(h.kind)?0:h.o)
      if(low(h.kind)?ops.ducked:Math.abs(r.o-h.o)>h.r) continue
      r.grip--
      facts.hits=(facts.hits??0)+1
      game.emit({pots:'pottery',crate:'wood',line:'cloth',pole:'slam',branch:'cloth',stack:'straw',rocks:'thud',rope:'cloth'}[h.kind],at)
      if(h.kind==='pots' || h.kind==='stack') r.slow=1.2
      if(h.kind==='line') facts.shirt=1
      if(r.grip<=0){
        ops.thrown=1
        game.curtain={from:ops.clock,title:'Back on her, and on down the hill'}
        game.emit('fall',p)
        ops.talk([D('떨어졌다! 준서 떨어졌어!','He’s off! Jun-seo’s off!')],true)
        return false
      }
    }
    seat(ops,dt)
    shouts(ops)
    chase(ops,dt)
    if(r.s<length-.4) return false
    facts.home=1
    return true
  },
  leave(ops){
    ops.dots=''
    ops.astride=false
    ops.ducked=0
  },
  skip(ops){Object.assign(ops.facts,{home:1,standing:2,ride:{s:length,o:0,v:0,grip:3,hit:[]}})}
}
// Everybody who is on her, or holding on to some part of her.
function seat(ops,dt){
  const {facts,p}=ops,ox=ops.ox,{state}=ox,r=facts.ride,at=onRun(r.s,r.o),nose=onRun(r.s+1.4,r.o)
  let yaw=bearing(at,nose)
  // She starts from where she is standing, whatever the path says.
  const from=ops.settling
  if(from){
    from.t=Math.min(1,from.t+dt/2.2)
    const u=from.t*from.t*(3-2*from.t),off=Math.atan2(Math.sin(yaw-from.yaw),Math.cos(yaw-from.yaw))
    Object.assign(at,{x:from.x+(at.x-from.x)*u,d:from.d+(at.d-from.d)*u})
    yaw=from.yaw+off*u
    if(from.t===1) ops.settling=null
  }
  const k=dt===1?1:1-Math.exp(-dt*9),turned=Math.atan2(Math.sin(yaw-state.yaw),Math.cos(yaw-state.yaw))*k
  state.yaw+=turned
  // Where she looks, he looks, unless he'd rather not.
  p.yaw+=turned*.9
  if(dt===1) p.yaw=state.yaw,p.pitch=-.05
  Object.assign(state,{x:at.x,d:at.d,speed:r.v,rolled:state.rolled+r.v*(dt===1?0:dt),nod:-.1,look:0})
  if(state.rolled-(state.rung??0)>1.15){
    state.rung=state.rolled
    ops.game.emit('oxbell',ox.muzzle)
    if(ops.once('hooves') || Math.floor(state.rolled)%2) ops.game.emit('gallop',ox.state)
  }
  const mine=facts.freed?ox.along(-1.75,.15):ox.along(-.12)
  Object.assign(p,{x:mine.x,d:mine.d,speed:0})
  ops.mounted=facts.freed?0:1
  const lee=ops.who('lee'),tail=facts.freed?ox.along(-1.7,-.75):ox.along(-1.75,.1)
  // He catches it up rather than being on it.
  const reach=dt===1?1:Math.min(1,dt*(ops.settling?7:22))
  Object.assign(lee,{x:lee.x+(tail.x-lee.x)*reach,d:lee.d+(tail.d-lee.d)*reach,yaw:state.yaw,walk:1.6,still:null,path:null,pose:'tow',duck:0,carriedBy:true})
  if(facts.freed) mountMan(ops)
}
function mountMan(ops){
  const him=ops.who('namil'),ox=ops.ox,up=Math.min(1,(ops.facts.time.up??1)),at=ox.along(-.15)
  // Somebody gives him a leg up, so it takes a second.
  if(up<1) Object.assign(at,{x:him.x+(at.x-him.x)*up*.35,d:him.d+(at.d-him.d)*up*.35})
  Object.assign(him,{...at,yaw:ox.yaw,still:null,path:null,pose:'shiver',seated:true,lift:.82*up,carriedBy:true})
}
// Only what he needs to hear in time: the first three things to duck under.
function shouts(ops){
  if(ops.facts.freed) return
  for(const h of hurdles.filter(h=>low(h.kind)).slice(0,3)) if(ops.facts.ride.s>h.s-9 && ops.facts.ride.s<h.s-2) ops.once('duck'+h.s,[D('숙여!','Duck!')])
}
// They come out of the tents in their shirts and run after a bell.
function chase(ops,dt){
  const {facts,game}=ops,r=facts.ride
  for(const [i,id] of ['cook','lane','bank','sleepy','rouse1','rouse2','rouse3','rouse4'].entries()){
    const a=ops.who(id)
    if(!a?.hp || a.hidden) continue
    if(a.after>0){a.after-=dt;continue}
    const behind=onRun(clamp(r.s-9-2.6*i,0,stopAt-14-i*2),(i%3-1)*1.3)
    if(!a.running && distance(a,behind)>16 && r.s<60){
      if(!a.path?.length) ops.send(a,[[clear.x+(i%3-1)*2.2,clear.d+1.4-i]],3.6)
      continue
    }
    a.running=1
    a.path=null
    game.walk(a,behind,clamp(distance(a,behind),1,4.3),dt)
  }
  // One of them has better eyes than the rest, and more reason to look.
  if(r.s>64 && !facts.guest){
    const id=facts.tied && !facts.boots?'farm':'young',a=ops.who(id)
    facts.guest=id
    if(a){
      Object.assign(a,{pose:null,still:null,seated:false,asleep:false,lantern:true})
      ops.send(a,[...id==='farm'?[[-6,101.2]]:[[-12,98.8],[-8.4,99.6]],[-6.2,93.6],[-5.2,88],[barrier.x,barrier.d],[-3.4,72],[-6,60.5]],4.6)
    }
  }
  // Nobody can shoot at a bell in the dark, but some of them try.
  if(r.s>58 && r.s<stopAt-8 && ops.elapsed('shots',dt)>2.3){
    facts.time.shots=0
    const a=ops.who(['cook','lane','rouse1'][Math.floor(r.s)%3])
    if(a){
      a.shotAt=ops.clock
      game.emit('enemy',a)
    }
  }
  // The boy is on the pole. He has a rifle, a sergeant and about one second.
  const boy=ops.who('farm')
  if(!facts.tied && r.s>30 && !facts.gate && boy && !boy.sent){
    boy.sent=1
    Object.assign(boy,{pose:null,still:null,seated:false})
    ops.send(boy,[[-6,101.2],[-6,87.6],[barrier.x+barrier.w/2-.6,barrier.d+1]],5.2)
  }
  if(!facts.tied && r.s>58 && !facts.gate){
    facts.gate=1
    r.hit.push(67.6)
    game.emit('creak',barrier)
    ops.talk([F('行け！ 早く！','Go! Quick!')],true)
  }
}

// ---- Halfway down she has no breath left ----
function still(ops,dt){
  const {facts,p,game}=ops,ox=ops.ox,{state}=ox,r=facts.ride,rides=!facts.freed
  if(!facts.standing){
    facts.standing=1
    facts.time.lamps=0
    r.v=0
    game.queue.splice(1)
    ops.save()
  }
  state.nod+=(.7-state.nod)*(1-Math.exp(-dt*3))
  state.speed=0
  chaseSlow(ops,dt)
  ops.elapsed('lamps',dt)
  if(!facts.stood && !play(ops,'stands',dt,[
    1.4,
    [D('…왜 서.','…Why’s she stopped?')],
    1,
    [J('지쳤나 봐.','I think she’s worn out.')], // voice: whisper
    1.1,
    [C('どこだ！ 鈴が止まったぞ！','Where are they? The bell’s stopped!')],
    .6,
    [D('쉿. 워낭이 안 울리면 우릴 못 찾아.','Hush. They can’t find us without the bell.')] // voice: whisper
  ])) return false
  facts.stood=1
  const at=ox.along(1.1),near=point(p.x+.8*Math.sin(p.yaw),p.d+.8*Math.cos(p.yaw))
  ops.aim(at,'Nureongi',facts.near===3?'Hum Man-su’s tune to get her moving':'Keep still and quiet','')
  if(facts.near!==3) return visit(ops,dt)
  if(facts.sung!==1){
    if(ops.offer('sing',near,'Hum Man-su’s tune',{time:2.2,reach:4,front:-1,height:p.y})) facts.sung=1
    if(ops.active && ops.holding==='sing' && !ops.humming){
      ops.humming=true
      game.emit('hum',p)
    }
    if(!ops.active) ops.humming=false
    return false
  }
  // From the bottom of the hill, a long way off, somebody gets the same note wrong.
  if(!play(ops,'answer',dt,[
    1.3,
    ()=>{game.emit('humFar',point(.2,20))},
    1.8,
    ()=>{state.ears=1},
    1.3,
    ...outcome(ops).manSu==='home'?[]:[[outcome(ops).deokJae==='home'?D('…덕재다. 만수 형 노래야.','…That’s Deok-jae. He’s singing Man-su’s song.'):D('…만수 형 노래야. 누가 부르네.','…That’s Man-su’s song. Somebody’s singing it.')],.6],
    ()=>{game.emit('low',ox.muzzle)},
    .7
  ])) {
    if(facts.cue.answer>2) state.nod+=(-.3-state.nod)*(1-Math.exp(-dt*6))
    return false
  }
  facts.standing=2
  ops.talk([D('간다! 꽉 잡아!','She’s off! Hold on!')],true)
  ops.save()
  return false
}
// A lantern that comes all the way. What he sees when he gets here depends on
// what they did up there, and so does what he says about it.
function visit(ops,dt){
  const {facts,p,game}=ops,ox=ops.ox,{state}=ox,rides=!facts.freed,a=ops.who(facts.guest??'young'),mine=point(p.x+.8*Math.sin(p.yaw),p.d+.8*Math.cos(p.yaw))
  const spot=onRun(stopAt+3.1,2.5)
  const bolt=lines=>{
    facts.near=3
    facts.standing=2
    ops.facts.ride.grip=Math.max(1,ops.facts.ride.grip-1)
    Object.assign(state,{ears:1})
    game.emit('low',ox.muzzle)
    ops.talk([...lines,D('간다! 꽉 잡아!','She’s off! Hold on!')],true)
    ops.save()
    return false
  }
  if(!a?.hp){facts.near=3;return false}
  const far=distance(a,spot)
  if(!facts.near){
    facts.near=1
    facts.time.nose=0
    ops.talk([D('…하나 온다. 이쪽으로.','…One of them’s coming. This way.')])
  }
  if(facts.near===1){
    if(!a.path?.length && far>1) ops.send(a,[[spot.x,spot.d]],far>14?4.6:1.7)
    if(a.path?.length && distance(a,ox.state)<15) a.pace=1.7
    ops.aim(a,'Lantern','Keep still and quiet','')
    if(distance(a,ox.state)>10.5) return false
    // Somebody is walking up to her with a light. She'd like to say hello.
    state.nod+=(-.32-state.nod)*(1-Math.exp(-dt*4))
    if(ops.once('hello')) game.emit('snort',ox.muzzle)
    ops.aim(ox.muzzle,'','Hold her nose, so that she makes no sound','')
    const holds=ops.active && ops.holding==='nose'
    if(!holds) ops.elapsed('nose',dt)
    if(ops.offer('nose',mine,rides?'Lean over and hold her nose':'Tell Nam-il to hold her nose',{time:2.6,reach:4,front:-1,height:p.y})){
      facts.near=2
      ops.save()
      return false
    }
    if(facts.time.nose>4.2) return bolt([C('そこだ！ そこにいるぞ！','There! Down there!')])
    return false
  }
  state.nod+=(.1-state.nod)*(1-Math.exp(-dt*3))
  if(far>1 && !facts.seen){
    if(!a.path?.length) ops.send(a,[[spot.x,spot.d]],1.6)
    ops.aim(a,'','Don’t move','')
    return false
  }
  if(!facts.seen){
    facts.seen=1
    facts.time.says=0
    a.path=null
    a.still={x:a.x,d:a.d,face:ox.muzzle}
  }
  const away=()=>{ops.send(a,[[-6,60],[-4,76]],1.6)},shout=[G('何かいたか！','Anything down there?')]
  if(facts.guest==='farm'){
    ops.aim(a,'','Don’t move','')
    if(!play(ops,'guest',dt,[
      1.5,
      [F('…右、まだ痛いか。','…Does that shoulder still hurt?')],
      1.6,
      shout,
      2,
      [F('…何もいません！','…Nothing here, Sergeant!')],
      away,
      1.8,
      [D('…뭐래?','…What did he say?'),J('…여긴 아무것도 없대.','…That there’s nothing here.')], // voice: whisper
      1.2
    ])) return false
    facts.near=3
    return false
  }
  // The one who was writing home.
  if(!facts.answer){
    if(!play(ops,'guest',dt,facts.boots===1?[
      1.3,
      [Y('…それ、俺の靴。','…Those are my boots.')],
      1,
      [J('…자기 장화래요.','…He says they’re his.')]
    ]:[1.4,[Y('…あ。','…Oh.')],1])) return false
    a.still={x:a.x,d:a.d,face:'lee'}
    const boots=facts.boots===1,heard=facts.letter>=2
    ops.aim(a,'Young soldier',boots?'He has nothing on his feet':'He’s about to shout','')
    if(ops.offer('answer',mine,boots?'Give him his boots back':heard?'Say what he wrote to his mother':'Say something',{reach:4,front:-1,height:p.y})){
      facts.answer=1
      if(boots) facts.boots=2
      done(ops,boots?'bootsBack':'letterSaid')
      return false
    }
    if(ops.elapsed('says',dt)<9) return false
    a.after=0
    return bolt([Y('い、いたぞ！','H-here! They’re here!')])
  }
  ops.aim(a,'','Don’t move','')
  if(!play(ops,'reply',dt,facts.boots===2?[
    ()=>{game.emit('cloth',a)},
    1.8,
    shout,
    1.8,
    [Y('…誰もいません！','…Nobody here, Sergeant!')],
    away,
    1.8
  ]:[
    facts.letter>=2?[J('「お母さん、こちらは暖かいです」','“Dear Mother, it’s warm here.”')]:[J('…寒いですね。','…Cold, isn’t it.')],
    2.2,
    shout,
    2,
    [Y('…誰もいません！','…Nobody here, Sergeant!')],
    away,
    1.6,
    [D('…뭐라고 했길래?','…What did you say to him?'),facts.letter>=2?J('…따뜻하다고요.','…That it’s warm.'):J('…춥다고요.','…That it’s cold.')],
    .8
  ])) return false
  facts.near=3
  return false
}
function chaseSlow(ops,dt){
  // Lanterns, feeling their way down towards where the bell was.
  const {facts,game}=ops,near=clamp(17-(facts.time.lamps??0)*.35,7.5,17)
  for(const [i,id] of ['cook','lane','bank','rouse1','rouse2'].entries()){
    const a=ops.who(id)
    if(!a?.hp || a.hidden) continue
    const spot=onRun(stopAt-near-i*1.8,(i%3-1)*2.6)
    if(distance(a,spot)>1.2) game.walk(a,spot,clamp(distance(a,spot)*.6,.7,2.6),dt)
  }
}

// ---- Eight: home, and what they heard ------------------------------------------------------------
// The place where the yoke rubs. Somebody has been there before them.
function shoulder(ops,dt){
  const {facts,game,p}=ops,ox=ops.ox,id=coach(ops),mansu=id==='mansu',him=ops.who(id),sore=ox.along(.55,.42)
  if(!facts.sore){
    if(!play(ops,'sore',dt,[[mansu?M('어깨 좀 보자. 준서야, 불 좀 가져와 봐.','Let me see that shoulder. Jun-seo, bring a light.'):(id==='deokjae'?K:O)('어깨가 까졌다면서요. 불 좀 비춰 줘요.','You said her shoulder is sore. Bring a light, please.')]])) return false
    facts.sore=1
  }
  if(!facts.lamp){
    ops.aim(lampAt,'Lamp','Bring the lamp','')
    if(ops.offer('lamp',lampAt,'Take the lamp',{reach:2.1,front:.1,height:.3})){
      facts.lamp=1
      game.held='lantern'
    }
    return false
  }
  const to=ox.along(1,1.15)
  if(!mansu ? false : distance(him,to)>.5) him.still={x:to.x,d:to.d,face:sore}
  ops.aim(sore,'Her right shoulder','Hold the light to her sore shoulder','')
  if(!facts.lit){
    if(ops.offer('light',sore,'Hold the light up',{time:1.4,reach:2.3,front:.1,height:1.1})) facts.lit=1
    return false
  }
  if(!play(ops,'grease',dt,[
    1,
    [(id==='mansu'?M:id==='deokjae'?K:O)('…누가 기름을 발라 놨네.','…Somebody’s greased it.')],
    1.2,
    [J('거기 보초가요. 집에도 소가 있대요.','Their guard did. He has an ox at home, too.')],
    2,
    [(id==='mansu'?M:id==='deokjae'?K:O)('…꼼꼼하게도 발랐다.','…He’s done it properly, too.')],
    1.8,
    [mansu?M('멍에를 새로 깎아야겠다. 이번엔 맞게.','I’ll have to cut her a new yoke. One that fits.'):id==='deokjae'?K('매형도 알고 있었어요. 멍에 안 맞는 거. 맨날 내일 깎는댔어요.','Man-su knew the yoke was wrong. He was always going to cut a new one tomorrow.'):O('만수 아저씨가 맨날 내일 깎는댔는데. 새 멍에.','Man-su was always going to cut her a new yoke. Tomorrow.')],
    1
  ])) return false
  game.held=null
  return true
}
const lampAt=point(-3,6.2)
const home={
  enter(ops){
    const {facts}=ops,mansu=outcome(ops).manSu==='home'
    Object.assign(ops.ox.state,{held:1,load:null,speed:0})
    facts.station=[.2,9,3.1]
    if(mansu && ops.who('mansu').d>20) put(ops,'mansu',.2,6.8,0)
    wait(ops,'mentor',-1.4,6.1,'player',{holding:'notebook'})
    const lee=ops.who('lee')
    Object.assign(lee,{carriedBy:null,walk:0,pose:null})
    ops.glide(1.5,9.2,.8)
    goes(ops,'lee',[[-1.6,9]],2)
    ops.save()
  },
  resume(ops){
    ops.astride=false
    ops.mounted=0
    ops.ox.state.held=1
  },
  update(ops,dt){
    const {facts,p,game}=ops,ox=ops.ox,{state}=ox,went=outcome(ops),mansu=went.manSu==='home',kid=went.deokJae==='home'
    const him=ops.who(coach(ops))
    // He slides off sideways, which is the only way he knows.
    if(facts.freed && !facts.off){
      const man=ops.who('namil'),t=Math.min(1,ops.elapsed('off',dt)/1.3)
      Object.assign(man,{...ox.along(-.15,1.25*t),lift:.82*(1-t)})
      if(t===1){
        facts.off=1
        Object.assign(man,{carriedBy:null,lift:0,seated:false,pose:null})
        goes(ops,'namil',[[2.3,7.4],[1.9,5.7]],1)
      }
    }
    // The log by the fire has been kept for him. Dong-wook is wet to the knees.
    const man=ops.who('namil'),lee=ops.who('lee')
    if(facts.off && !man.path?.length && !man.still) wait(ops,'namil',1.49,4.67,fireAt,{seated:true,pose:'warm'})
    if(!lee.path?.length && !lee.still) wait(ops,'lee',lee.x,lee.d,point(.2,8),{pose:'shiver'})
    // Up on the hill they are looking for a bell that has stopped.
    for(const a of ops.people) if(a.side<0 && a.staged && !a.hidden){
      a.running=0
      if(!inView(game,a)) a.hidden=true
      else if(!a.path?.length && a.d<84) ops.send(a,[[a.x+3,Math.min(a.d+30,86)]],1.8)
    }
    const chief=ops.who('mentor')
    ops.aim(him,him.name,'Bring the ox to '+him.name,'')
    if(mansu){
      him.still={x:.2,d:Math.min(7.1,ox.along(1.75).d),yaw:0}
      state.yaw+=clamp(Math.atan2(Math.sin(bearing(ox.state,him)-state.yaw),Math.cos(bearing(ox.state,him)-state.yaw)),-dt,dt)
    }
    if(!facts.resting){
      if(!play(ops,'home',dt,[
        1.8,
        ...mansu?[
          [M('…늦었네.','…You’re late.')],
          1.6,
          ()=>{state.nod+=(.45-state.nod)*dt*2;return ops.elapsed('greet',dt)>1.4},
          ()=>{him.pose='pat'},
          [M('고생했다, 누렁아.','You’ve had a hard day, old girl.')]
        ]:kid?[[K('…매형 왔냐고 묻는 거 같은데요.','…I think she’s asking where Man-su is.')],1.8]:
          [[O('…혼자 왔네.','…So you came by yourself.')],1.6],
        1.2,
        ...facts.freed?[[S('살아 왔구나, 남일아.','You’re alive, Nam-il.'),N('소 덕분이죠.','Thanks to the ox.')],1]:[],
        ...facts.left?[[S('남일이는 어디 있느냐.','Where is Nam-il?'),J('…두고 왔어요.','…We left him behind.')],2.2]:[],
        ...facts.box?[[O('약이네요. 이걸로 살릴 수 있어요.','Medicine. This will keep them alive.')],1]:[],
        ()=>shoulder(ops,dt),
        1.4
      ])) return false
      facts.resting=1
      ops.save()
    }
    // The warm part is over. What they heard up there can't wait for the morning.
    ops.aim(chief,'Seong-ho','Tell Seong-ho what you heard in the camp','')
    if(!by(ops,chief,3.4) && !facts.telling) return false
    facts.telling=1
    return play(ops,'telling',dt,[
      .4,
      [J('놈들이 새벽에 떠나요. 우리한테 쌀을 준 마을을 다 찾아간대요.','They march at dawn. To every village that gave us rice.')],
      1.6,
      [facts.case?S('가져온 명단을 읽어 보자. 불 가까이 와라.','Then we read the list you brought. Come to the fire.'):went.orders==='intercepted'?
        S('그럼 그 이름들이… 오늘 뺏은 명령서를 읽어 보자. 불 가까이 와라.','Then those names… We’ll read the orders we took today. Come to the fire.'):S('전령이 흘린 종이가 있다. 불 가까이 와라.','Their messenger dropped a page. Come to the fire, and we’ll read it.')],
      1.2
    ])
  },
  leave(ops){
    const {facts}=ops
    ops.game.held=null
    if(!facts.freed && !facts.case && !facts.box && facts.boots!==1) ops.game.deeds.add('cleanAway')
    done(ops,'oxHome')
  }
}

export const oxNight={
  version:2,sight:0,shout:0,shotRange:0,watched:'Somebody is looking',
  voices:{'Nam-il':'namil','Man-su':'mansu','Deok-jae':'deokjae','Ok-bun':'okbun','Seong-ho':'mentor','Dong-wook':'lee','Farm boy':'farm','Young soldier':'young',
    'Older soldier':'old','Sleepy soldier':'sleepy',Captain:'captain',Clerk:'clerk',Sergeant:'rouse1','Man in the tent':'rouse2',Soldier:ops=>ops.who(ops.sunk?'lane':ops.heardBy?ops.heardBy:ops.facts.dip===1?'bucket':ops.facts.tally===1 || ops.game.queue[0]?.includes('三。')?'bank':'cook')},
  light:(ops,p)=>lightAt(p),
  steer(ops,input){
    if(ops.astride) return {...input,forward:0,right:0,run:false,jump:false}
    const {facts,p}=ops,led=facts.loose && ops.ox?ops.ox.state:null
    // Nobody hurries an ox. He finds his own feet slowing down.
    return led && distance(p,led)<5?{...input,pace:(input.pace??1)*.62}:input
  },
  always(ops,dt){
    const {facts}=ops,ox=ops.ox,event=ops.game.step?.event
    for(const a of ops.people) if(a.staged && a.hp && !a.hidden && !a.path?.length && !a.running){
      a.walk=0
      if(a.still) ops.rest(a,dt)
    }
    ops.rideLift=ops.mounted?.86-.5*(ops.ducked?1:0):0
    if(ox && !ops.astride && !ops.black){
      ox.update(dt)
      if(ox.state.load==='namil'){
        if(facts.time.up<1) facts.time.up+=dt/1.1
        mountMan(ops)
      }
    }
    if(ops.dots && event!=='ride') ops.dots=''
    if(ops.noise && ops.clock-ops.noise.at>.3) ops.noise=null
  },
  cast(ops,saved){
    const {game,facts}=ops,went=outcome(ops)
    game.kind=''
    facts.held??=went.namIl==='lost' && !went.namIlFell?1:0
    const person=(id,role,x,d,props={})=>ops.cast(id,role,x,d,{side:0,guided:true,watch:false,...props})
    // Their rifles stay where they are stacked, all night.
    const ours=(id,role,props)=>person(id,role,ring[id].x,ring[id].d,{unarmed:true,...settled(ops,id),...props})
    ours('mentor','mentor',{name:'Seong-ho',vital:true})
    ours('lee','lee',{name:'Dong-wook',vital:true})
    ours('okbun','woman',{name:'Ok-bun',seed:58})
    ours('rifle1','ally',{seed:31})
    ours('rifle2','ally',{seed:37})
    if(went.manSu==='home') ours('mansu','man',{name:'Man-su'})
    if(went.deokJae==='home') ours('deokjae','ally',{name:'Deok-jae',seed:12})
    if(facts.held) person('namil','ally',wheel.x,wheel.d,{name:'Nam-il',vital:true,fixed:true,unarmed:true,pose:'bound',seated:true,still:{x:wheel.x,d:wheel.d,yaw:2.6,seated:true}})
    else if(went.namIl!=='lost') ours('namil','ally',{name:'Nam-il',vital:true})
    const soldier=(id,x,d,yaw,props={})=>person(id,'enemy',x,d,{side:-1,staged:true,calm:true,fixed:true,yaw,name:'Soldier',...props})
    soldier('bank',...beat[1],3.1,{seed:3,lantern:true})
    soldier('bucket',-11.6,106.8,-2,{seed:21})
    soldier('young',-15.6,98.4,1.2,{seed:9,name:'Young soldier',still:{x:-15.6,d:98.4,yaw:1,seated:true},seated:true,pose:'write',unarmed:true})
    soldier('old',-13.7,100.1,-2.4,{seed:14,name:'Older soldier',still:{x:-13.7,d:100.1,yaw:-2.2,seated:true},pose:'mend',unarmed:true})
    soldier('farm',naps.farm.x,naps.farm.d,naps.farm.yaw,{seed:17,unarmed:true,name:'Farm boy',asleep:!facts.up,pose:facts.up?null:'sleep'})
    soldier('sleepy',naps.sleepy.x,naps.sleepy.d,naps.sleepy.yaw,{seed:26,unarmed:true,name:'Sleepy soldier',asleep:!facts.pat,pose:facts.pat?null:'sleep'})
    soldier('lane',...cross[0],-1.5,{seed:5,lantern:true})
    soldier('cook',naps.cook.x,naps.cook.d,naps.cook.yaw,{seed:8,unarmed:true,asleep:!facts.awake,pose:facts.awake?null:'sleep'})
    soldier('captain',13.9,103.2,-1.6,{seed:4,unarmed:true,name:'Captain'})
    soldier('clerk',12.9,102.4,2.6,{seed:47,unarmed:true,side:0,name:'Clerk',pose:'write',still:{x:12.9,d:102.4,yaw:2.6,seated:true}})
    soldier('medic',medic.x,medic.d,naps.medic.yaw,{seed:33,unarmed:true,asleep:true,pose:'sleep'})
    for(const [i,[x,d]] of [[-3.6,114.2],[8.3,113],[2.8,103.6],[-9.4,103.2]].entries()) soldier('rouse'+(i+1),x,d+1.1,0,{seed:60+i,lantern:false,asleep:!facts.awake,pose:facts.awake?null:'sleep',name:i?'Soldier':'Sergeant'})
    ops.ox=new Ox(ops,'ox',{x:post.x-.4,d:post.d-1.1,yaw:-.9,bell:1,stuffed:0,held:1},{lures})
    if(facts.awake) ops.ox.state.held=1
  },
  beats:{count,tracks,ditch,lines,lead,wake,ride,home}
}
