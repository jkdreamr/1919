import {bearing,clamp,distance,point} from './field.js'
import {by,play} from './cues.js'
import {inView} from './arrivals.js'
import {Ox} from './ox.js'
import {barrier,boots,canvas,clear,climb,desk,door,fireAt,gap,heap,hurdles,kitchen,lane,length,lightAt,lookout,lures,medic,mouth,naps,onRun,post,ring,rubs,signs,stopAt,streamX,supper,tents,wheel} from './bivouacPlaces.js'

// The evening of the raid. Everybody who was fetched out of the road has been
// fetched, and it still doesn't come out right when Seong-ho counts, because
// the cart had somebody in front of it. Three men, no rifles, a bag of beans.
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
const coach=ops=>outcome(ops).manSu==='home'?['mansu',M]:outcome(ops).deokJae==='home'?['deokjae',K]:['okbun',O]
const three=ops=>['lee','mansu'].filter(id=>ops.who(id)?.hp && (id==='lee' || outcome(ops).manSu==='home'))
const captured=ops=>ops.facts.held===1
const spare=ops=>ops.facts.spare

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
// whenever somebody with a lamp is on this side of it. Dong-wook has the rope,
// for whatever a rope is worth.
function follow(ops,dt,gapTo=1.7){
  const {p,game}=ops,ox=ops.ox
  three(ops).forEach((id,i)=>{
    const a=ops.who(id)
    if(a.path?.length || a.pose || a.busy) return
    a.still=null
    const low=p.crouch>.6 || !!ops.watcher && !ox?.state.hiding
    a.duck=(a.duck||0)+(Number(low)-(a.duck||0))*(1-Math.exp(-dt*7))
    const side=i?-1:1
    let spot=ox && ops.facts.loose?ox.along(i?-1.1:ops.facts.pat===1?-.3:.7,(ops.lee??1)*(.95+.1*i)):
      point(p.x-gapTo*(1+i*.8)*Math.sin(p.yaw)+.3*side*Math.cos(p.yaw),p.d-gapTo*(1+i*.8)*Math.cos(p.yaw)-.3*side*Math.sin(p.yaw))
    if(!ops.field.open(spot.x,spot.d,.35)) spot=point(p.x-1.2*Math.sin(p.yaw),p.d-1.2*Math.cos(p.yaw))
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
  let sure=null
  for(const id of ids){
    const a=ops.who(id)
    if(!a?.hp || a.hidden || a.asleep) continue
    const range=distance(a,p),low=p.crouch>.6
    const lit=Math.max(lightAt(p),a.lantern?1.05-range/9:0)
    const reach=(low?8:14)*(.28+.72*clamp(lit,0,1))
    const cover=!!ox && ops.facts.loose && distance(p,ox.state)<2.7 && ox.hides(a,p)
    const seen=range<reach && Math.cos(bearing(a,p)-a.yaw)>.3 && !cover && !(a.fooled>clock) && !!field.exposedPlayer(a,p)
    const heard=!(a.fooled>clock) && range<(p.sprint>.4?8:p.speed>2.4 && !low?3.4:0)*(ops.muffled?.45:1)
    if(cover && range<9) ops.watcher=a
    a.notice=clamp((a.notice??0)+(seen?dt*(.5+1.6*(1-range/reach)):heard?dt*.7:-dt*.3),0,1)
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
// Once, and only once, Dong-wook is good at this.
function caught(ops,a){
  const {facts,game,p}=ops
  if(ops.sunk){
    if(!ops.black) return true
    ops.sunk=0
    back(ops)
    const L=three(ops).includes('mansu')?M:D
    ops.talk(ops.behind?[D('소 뒤로! 소 뒤로 숨어!','Behind the ox! Get behind her!')]:[[L('숨 쉬어. 저 사람 갔다.','Breathe. He’s gone.')],[D('아까보다 가까웠어. 냄새도 났어.','That was closer than last time. I could smell him.')],[L('급할 거 없어. 소는 안 급해.','No hurry. She isn’t in one.')]][Math.min(2,facts.late-1)],true)
    ops.unveil()
    ops.save()
    return true
  }
  if(!a) return false
  for(const id of guards) if(ops.who(id)) ops.who(id).notice=0
  a.fooled=ops.clock+9
  if(!facts.mooed && distance(ops.who('lee'),a)<16){
    facts.mooed=1
    ops.talk([C('誰だ。','Who’s there?'),D('…음머.','…Moo.'),C('…なんだ、牛か。','…Oh. The cow.')],true)
    ops.save()
    return false
  }
  facts.late=(facts.late??0)+1
  ops.behind=a.key==='sleepy'
  ops.sunk=1
  game.curtain={from:ops.clock}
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
  // He has gone back to sleep, and it was a dream.
  if(facts.loose && !facts.pat && ops.who('sleepy')) put(ops,'sleepy',-.7,111.75,2.4,{pose:'sleep',asleep:true})
  for(const id of guards) if(ops.who(id)) ops.who(id).notice=0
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

// ---- One: it doesn't come out right -------------------------------------------
const heads=ops=>['lee','okbun','deokjae','rifle1','rifle2','namil'].filter(id=>ops.who(id)?.hp && !ops.who(id).hidden && !(id==='namil' && captured(ops)))
// Where to look for somebody who is on his back: not at his feet.
const lies=a=>a.pose==='sleep'?point(a.x-Math.sin(a.yaw),a.d-Math.cos(a.yaw)):a
const answers={
  lee:[D('나 두 번 세지 마.','Don’t count me twice.')],
  deokjae:[K('못 일어나도 세요?','Do I count, if I can’t get up?'),J('너부터 셌어.','I started with you.')],
  okbun:[O('셌으면 손 좀 빌려줘. 이거 눌러.','If you’ve finished counting, press here.')],
  namil:[N('나는 둘로 쳐.','Count me as two.')]
}
const count={
  from:[2,-.7,-.42,-.1],
  enter(ops){
    const {facts}=ops
    Object.assign(facts,{night:.97,hour:null,counted:[]})
    evening(ops,...Object.keys(ring).filter(id=>id!=='namil' || !captured(ops)))
  },
  update(ops,dt){
    const {facts,p,game}=ops,went=outcome(ops),list=heads(ops)
    if(!facts.asked){
      ops.aim(ops.who('mentor'),'Seong-ho','Get warm','')
      if(!play(ops,'ask',dt,[
        1.2,
        [S('…스물하나, 스물둘.','…Twenty-one, twenty-two.')],
        1.5,
        [S('안 맞는군. 준서야, 네가 세 봐라.','That isn’t right. Jun-seo, you do it.'),J('세 번 세셨잖아요.','You’ve counted three times.'),S('세 번 다 달라.','And got three different answers.')]
      ])) return false
      facts.asked=1
    }
    if(facts.counted.length<list.length){
      const next=list.filter(id=>!facts.counted.includes(id)).sort((a,b)=>distance(ops.who(a),p)-distance(ops.who(b),p))[0]
      ops.aim(lies(ops.who(next)),'','Count them for Seong-ho','Look at each of them')
      ops.dots='●'.repeat(facts.counted.length)+'○'.repeat(list.length-facts.counted.length)
      for(const id of list){
        const a=ops.who(id)
        if(facts.counted.includes(id) || distance(a,p)>7 || ops.gaze(lies(a),a.seated || a.pose?.8:1.2)<.975) continue
        if(ops.elapsed('look'+id,dt)<.35) continue
        facts.counted=[...facts.counted,id]
        if(answers[id]) ops.chat('n'+id,answers[id])
      }
      return false
    }
    ops.dots=''
    const he=ops.who(coach(ops)[0]),lone=went.manSu==='home'
    if(!facts.short){
      ops.aim(ops.who('mentor'),'Seong-ho','Tell Seong-ho how many you count','')
      if(!play(ops,'short',dt,[
        ...captured(ops)?[[J('남일이 형이 없어요.','Nam-il isn’t here.'),S('…알아.','…I know.'),D('저 위에 있어. 묶인 채로 걷는 거 봤어.','He’s up there with the soldiers. I saw him walking with his hands tied.')]]:
          went.namIl==='lost'?[[J('남일이 형은…','Nam-il’s…'),S('그 이름은 적었다.','I’ve written that one down.')]]:[],
        ...went.orders==='intercepted'?[]:[[S('종이도 저놈들이 먼저 읽었고.','And they read that paper before we did.')]],
        ...captured(ops) || went.orders!=='intercepted'?[]:[[J('맞는데요. 다 있어요.','It’s right. Everybody’s here.')]],
        lone?[S('그런데 저 사람은 왜 저러고 섰냐.','Then why’s he standing over there like that?')]:[S('…그래도 하나가 비어.','…And there’s still one missing.')]
      ])) return false
      facts.short=1
      ops.save()
    }
    ops.aim(he,lone?'Man-su':coach(ops)[0]==='deokjae'?'Deok-jae':'Ok-bun',lone?'Ask Man-su what he’s looking at':'Find out who is still missing','')
    if(!by(ops,he,3) && !facts.told) return false
    facts.told=1
    if(!play(ops,'told',dt,[
      ...lone?[
        .8,
        [M('…누렁이가 저기 있어.','…They’ve got Nureongi up there. My ox.')],
        1.6,
        [M('수레 넘어갈 때 나는 덕재만 봤거든. 걔가 끌려가면서 한 번 돌아보더라.','When the cart went over I only looked at Deok-jae. They led her off, and she looked back. Once.')],
        1,
        ()=>{goes(ops,'lee',[[1.4,8.6]],2.6)},
        [D('형. 소 한 마리 때문에 쉰 명 자는 데를 가자고?','You want to walk in on fifty sleeping men. For one ox.'),M('나 혼자 가.','I’m going by myself.')]
      ]:coach(ops)[0]==='deokjae'?[
        [K('…누렁이요.','…Nureongi. The ox.'),K('매형 소예요. 그것까지 두고 오면 누나한테 뭐라고 해요.','She was Man-su’s ox. If I leave her there too, what do I tell my sister?')],
        ()=>{goes(ops,'lee',[[2.2,7]],2.6)},
        [D('…야, 거긴 쉰 명이 자고 있어.','…There are fifty men asleep up there.'),K('저 혼자 갈게요.','I’ll go by myself.'),D('일어서지도 못하면서.','You can’t even stand up.')]
      ]:[
        [O('소요. 만수 아저씨 소.','The ox. Man-su’s ox.')],
        ()=>{goes(ops,'lee',[[2.2,7]],2.6)},
        [D('…그 소가 뭘 잘못했다고.','…What did she ever do to anybody?')]
      ],
      1.3,
      [D('…콩은 있어?','…Have we got beans?')],
      ()=>{game.emit('cloth',p);facts.beans=14},
      [S('총은 두고 가라. 한 방이면 쉰 명이 깬다.','Leave the rifles here. One shot wakes all fifty.'),D('그럼 우린 뭘 들고 가요?','So what do we take?'),coach(ops)[1]('콩.','Beans.')]
    ])) return false
    return true
  },
  leave(ops){ops.dots=''},
  skip(ops){Object.assign(ops.facts,{night:.97,beans:14})}
}

// ---- Two: Dong-wook is the ox ---------------------------------------------------
// The whole of it, in a place where nobody minds: beans while she is close,
// the tune when she isn't, and feed her before the grass, not at it.
const sty=[{id:'supper',...supper,look:'rice',lasts:3.6}]
const school={
  enter(ops){
    const {facts}=ops,[id]=coach(ops)
    facts.pupil=null
    facts.lesson=0
    ops.who('lee').path=null
    if(id==='mansu') wait(ops,'mansu',2.2,8.4,'player',{holding:'rope'})
    wait(ops,'okbun',supper.x+.7,supper.d-.2,supper,{seated:true,pose:'mend'})
  },
  resume(ops){
    const lee=ops.who('lee')
    ops.man=new Ox(ops,'pupil',{x:lee.x,d:lee.d,yaw:lee.yaw},{reach:.35,girth:.3,lures:sty,pace:1.9,heeds:2.4})
  },
  update(ops,dt){
    const {facts,p,game}=ops,lee=ops.who('lee'),[id,L]=coach(ops),him=ops.who(id),man=ops.man,{state}=man
    if(!facts.volunteer){
      ops.aim(him,'','Learn to lead her','')
      man.hold()
      if(ops.stare) for(const other of ['mentor','okbun','rifle2','deokjae']) if(ops.who(other)) ops.who(other).gaze=lee
      if(!play(ops,'volunteer',dt,[
        ...id==='mansu'?[[M('나랑은 말 안 해. 수레 엎은 놈이라고.','She isn’t speaking to me. I’m the one who tipped the cart.'),J('…소가요?','…The ox isn’t speaking to you?'),M('그러니까 네가 끌어. 한번 해 보고.','So you’ll have to lead her. Try it once first.')]]:
          [[J('끌어 본 적이 없는데요.','I’ve never led one.'),L('한번 해 보고 가.','Then try it before you go.')]],
        [J('뭘로요?','Try it on what?')],
        ()=>{ops.stare=1},
        1.7,
        [D('…왜 다들 나를 봐.','…Why’s everybody looking at me?')]
      ])) return false
      facts.volunteer=1
      ops.stare=0
      Object.assign(state,{x:lee.x,d:lee.d,yaw:lee.yaw,keen:.42,held:0})
      man.trail=[]
    }
    // From here he is an ox.
    man.update(dt)
    Object.assign(lee,{still:null,path:null,yaw:state.yaw,walk:state.speed/2,busy:true})
    lee.x+=(state.x-lee.x)*Math.min(1,dt*12)
    lee.d+=(state.d-lee.d)*Math.min(1,dt*12)
    const did=man.offers({name:'him',hum:'Hum the tune'}),over=point(gap.x,gap.d+4)
    if(did==='bean') facts.fed=(facts.fed??0)+1
    if(did==='hum') facts.hummed=1
    if(state.at==='supper') facts.robbed=1
    if(facts.fed===1) ops.chat('raw',[D('…덜 볶았네.','…These are underdone.'),L('걔는 불평 안 해.','She never complains.')])
    if(facts.robbed && ops.once('robbed',[O('그거 내 저녁이야!','That’s my supper!'),D('…음머.','…Moo.')])) return false
    const {lesson}=facts
    if(!lesson){
      ops.aim(man.muzzle,'Dong-wook','Give Dong-wook a bean','')
      if(facts.fed) facts.lesson=1
      return false
    }
    if(lesson===1){
      // Two steps with him behind, and then without.
      ops.aim(gap,'Gap in the rocks','Walk to the gap',distance(man.state,p)<3?'He comes while he’s thinking about beans':'')
      if(ops.elapsed('walked',dt)>2.6) man.hold()
      if(state.held) ops.chat('alone',[L('거기 둬. 저 앞까지 혼자 가 봐.','Now leave him. Go on ahead by yourself.')])
      if(state.held && by(ops,gap,1.7)){
        facts.lesson=2
        man.hold(false)
        state.keen=0
      }
      return false
    }
    if(lesson===2){
      ops.aim(man.muzzle,'Dong-wook','Get him to come from there','Too far for a bean. Hum')
      ops.chat('tune',[L('멀면 노래를 불러. 음을 하나 틀려야 와.','Too far for beans? Sing. You have to get one note wrong or she won’t come.')])
      if(facts.hummed) facts.lesson=3
      return false
    }
    const through=man.d>gap.d+.4
    ops.aim(over,'Gap in the rocks','Lead Dong-wook through the gap',state.at?'He’s eating. Another bean, or the tune':man.lure && state.keen<.75?'There’s food beside him. A bean before he notices':'')
    if(facts.robbed) ops.chat('grass',[L('다음엔 지나가기 전에 먼저 줘.','Next time feed him before he gets to it.')])
    if(!through || !quiet(ops)) return false
    man.hold()
    return play(ops,'sound',dt,[
      [D('음머.','Moo.'),L('누렁이는 그렇게 안 울어.','That’s not how she sounds.'),D('그럼 어떻게 우는데?','How does she sound, then?')],
      .5,
      ()=>{game.emit('low',him)},
      2.6,
      [S('…다녀와라.','…Off you go.')],
      .7
    ])
  },
  leave(ops){
    ops.who('lee').busy=false
    ops.facts.pupil=null
    ops.man=null
    ops.dots=''
  },
  skip(ops){ops.facts.beans??=12}
}

// ---- Three: which way they took her -------------------------------------------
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
    follow(ops,dt,1.5)
    if(!facts.looked && quiet(ops)) ops.chat('gravel',mansu?[M('길로는 안 갔어. 자갈을 싫어하거든.','She didn’t go by the road. She hates gravel.'),D('쉰 명이 소 하나 때문에 돌아갔다고?','Fifty men went the long way round for an ox?'),M('아니. 줄 잡은 놈 하나만.','No. Just the one who had the rope.')]:
      [D('길은 군화 자국뿐인데.','There’s nothing on the road but boot prints.'),J('자갈을 싫어한대요. 만수 형이.','She hates gravel. Man-su told me.'),D('그럼 줄 잡은 놈만 고생했겠네.','Then whoever had her rope had a hard time of it.')])
    if(!at){
      ops.aim(mouth,'Stream','Get down to the water','')
      return by(ops,mouth,3) && quiet(ops)
    }
    const lost=ops.elapsed('sign'+n,dt)>(n?15:22)
    ops.aim(lost?at:null,lost?'Hoofprint':'','Find which way they led the ox',low?'':'Hold C to look closely at the ground')
    // Somebody is always sure it's this way.
    if(n<2 && p.x>4.6 && p.d>22) ops.chat('ruts',[D('여기 많다!','There’s lots of prints here!'),J('…소가 장화를 신었어요?','…Since when does she wear boots?')])
    if(!low || !quiet(ops) || distance(p,at)>2.5 || distance(p,at)>.7 && Math.cos(bearing(p,at)-p.yaw)<.4 || ops.elapsed('look'+n,dt)<.7) return false
    facts.sign=n+1
    facts.looked=1
    ops.save()
    game.emit('grass',at)
    const him=ops.who('mansu'),lee=ops.who('lee')
    if(n===0) ops.talk([J('여기요. 발굽이에요.','Here. A hoof.'),D('어떻게 알아?','How can you tell?'),J('…둘로 갈라졌잖아요.','…It’s in two halves.')])
    if(n===1){
      if(mansu) him.pose='tend',ops.talk([M('…아직 따뜻해.','…Still warm.'),D('그걸 왜 만져.','Why would you touch it?'),M('식었으면 못 따라잡아.','If it was cold we’d be too late.'),D('…그 손으로 콩 만지지 마.','…Then don’t touch the beans with that hand.')])
      else game.emit('step',lee),ops.talk([D('…밟았다.','…I’ve stepped in it.'),J('따뜻해요?','Is it warm?'),D('…어.','…Yes.'),J('그럼 맞게 왔네요.','Then we’re going the right way.')])
    }
    if(n===2) ops.talk(mansu?[M('여기서 섰네. 한참.','She stopped here. For a good long while.'),J('왜요?','What for?'),M('풀이 좋잖아. 쟤는 이런 자리를 안 잊어.','Look at that grass. She never forgets a place like this.')]:
      [D('싹 뜯어 먹었네. 여기서 한참 섰나 봐.','Eaten right down. She must have stood here for ages.'),J('풀이 좋네요.','It’s good grass.'),D('줄 잡은 놈 속 터졌겠다.','I bet the one with the rope was going mad.')])
    if(n===3) ops.talk([D('…불빛 봐. 쉰 명 맞네.','…Look at the lights. It’s fifty, all right.'),mansu?M('물로 가자. 물은 소리를 먹어.','We’ll go by the stream. Water swallows the noise.'):J('물로 가요. 발소리가 묻혀요.','We’ll go by the stream. It’ll cover the sound of our feet.')])
    return false
  },
  leave(ops){for(const id of ['mansu','lee']) if(ops.who(id)?.pose==='tend') ops.who(id).pose=null},
  skip(ops){Object.assign(ops.facts,{sign:4,looked:1})}
}

// ---- Four: up the stream ---------------------------------------------------------
const beat=[[-15.9,86.4],[-15.9,104.6]]
const ear=point(streamX(95.6)+.5,95.6)
const ditch={
  place:'The stream below the soldiers’ camp',
  from:[streamX(83)+.2,83,.02,0],
  enter(ops){
    const {facts}=ops
    facts.beans=Math.max(10,facts.beans??12)
    facts.station=[streamX(83)+.2,83,.02]
    three(ops).forEach((id,i)=>put(ops,id,streamX(81.4-i)+.3*(i?-1:1),81.4-i*1.3,0))
    late(ops)
    ops.talk([D('물이 발목까지 온다.','This water’s over my ankles.'),three(ops).includes('mansu')?M('좋지. 발소리가 안 나.','Good. It hides our footsteps.'):J('좋네요. 발소리가 안 나요.','Good. Nobody can hear our footsteps.')])
  },
  resume(ops){ops.muffled=true},
  update(ops,dt){
    const {facts,p,game}=ops
    round(ops,'bank',beat)
    follow(ops,dt)
    if(ops.sunk || caught(ops,awake(ops,dt,['bank','bucket','young','old']))) return caught(ops) && false
    const lamp=ops.who('bank'),close=distance(lamp,p)<10
    if(facts.letter===1) ops.aim(ear,'Under the bank','Keep still. They’re right above you','')
    else ops.aim(climb,'Picket line','Follow the stream up to where they keep the animals',facts.dip===1?'Don’t move':close && p.crouch<.6?'Down. The bank will hide you':'')
    if(p.d>89 && facts.station[1]<88) mark(ops,streamX(89)+.2,89,0)
    // A boy, a lamp, and a page with nothing true on it.
    if(p.d>92.6 && ops.once('letter')) facts.letter=1
    if(facts.letter===1){
      if(play(ops,'write',dt,[
        [Y('「お母さん、こちらは暖かいです」','“Dear Mother, it’s warm here.”'),V('靴に穴があいてるぞ。','There’s a hole in your boot.'),Y('それは書かない。','I’m not putting that in.')],
        .8,
        [Y('「毎日たくさん食べています」','“I’m eating plenty every day.”'),V('…俺のも書いてくれ。','…Would you write mine too?'),Y('なんて。','Saying what?'),V('同じでいい。','The same will do.')],
        1,
        [D('뭐래?','What are they saying?'),J('…따뜻하대요.','…That it’s warm.')],
        1.1,
        [D('…나도 집에 그렇게 썼는데.','…That’s what I wrote home, too.')]
      ])){
        facts.letter=2
        ops.save()
      }
    }
    // Two of them, upside down on sticks, belonging to somebody who is writing home.
    if(facts.letter===2 && !facts.boots && !facts.dip){
      if(by(ops,boots,9)) ops.chat('boots',[D('…저 장화, 나한테 맞겠는데.','…Those boots would fit me.'),J('구멍 났대요.','One’s got a hole in it.'),D('내 건 구멍에 신발이 조금 붙어 있는 거야.','Mine’s a hole with a bit of shoe round it.')])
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
          ops.send(him,[[-13,105.6],[-6.8,107.6]],1.7)
          ops.talk([C('…つめてえ。','…Cold.')])
        }
      }
      return false
    }
    if(facts.dip===2 && distance(him,p)>8) ops.chat('face',[D('내 얼굴에 튀었어.','It went all over my face.'),three(ops).includes('mansu')?M('세수했네.','Now your face is washed.'):J('세수했네요.','Now your face is washed.')])
    return facts.dip===2 && by(ops,climb,2) && quiet(ops)
  },
  leave(ops){ops.muffled=false},
  skip(ops){Object.assign(ops.facts,{letter:2,dip:2,station:[climb.x,climb.d,1]})}
}

// ---- Five: her, and whoever sits up with her ---------------------------------------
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
    // She sees him. She turns round and shows him the other end.
    if(!facts.met){
      ops.aim(ox.muzzle,'Nureongi','Get to Nureongi','')
      if(!by(ops,ox.state,5.6)) return false
      if(!play(ops,'met',dt,[
        ...mansu?[[M('누렁아.','Nureongi.')],
          ()=>{ops.turning=(ops.turning??0)+dt;state.yaw+=dt*1.05;return ops.turning>2.4},
          1.2,
          [D('진짜 말을 안 하네.','She really isn’t speaking to you.')]]:
          [[J('누렁아.','Nureongi.')],1.4,[D('뒤를 봐. 누구 또 오나 보는 거야.','She’s looking behind us. To see who else is coming.')],1.4]
      ])) return false
      facts.met=1
      ops.save()
    }
    if(!facts.straw){
      ops.aim(heap,'Straw','Find something to stop her bell','')
      if(ops.offer('straw',heap,'Take a handful of straw',{time:.5,reach:2.2,front:.1,height:1.05})){
        facts.straw=1
        game.emit('straw',p)
        game.held='straw'
      }
      return false
    }
    if(!state.stuffed){
      game.held='straw'
      ops.aim(ox.muzzle,'Nureongi','Stuff the bell','')
      if(ops.offer('stuff',ox.along(1.05),'Push the straw into her bell',{time:1.7,reach:2.2,front:.1,height:1.15,hands:'tend'})){
        state.stuffed=1
        game.held=null
        game.emit('straw',p)
        ops.save()
      }
      return false
    }
    if(!facts.lowed){
      ops.aim(ox.muzzle,'Nureongi','Wait','')
      if(!play(ops,'lowed',dt,[
        .5,
        [J('…조용하네요.','…There. Quiet.')],
        1.2,
        ()=>{game.emit('low',ox.muzzle);state.nod=-.5},
        1.6,
        ()=>{game.emit('low',point(-15.8,115))},
        .8,
        ()=>{game.emit('low',point(-17.6,117))},
        1.5,
        [D('…그건 뭘로 막아?','…And what do we stuff in that?')],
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
        1.5,
        [J('…오른쪽 어깨가 까졌대요.','…He says her right shoulder’s raw.'),mansu?M('…알아. 멍에가 안 맞아서.','…I know. The yoke never fitted.'):D('…그걸 왜 우리한테 말해.','…Why’s he telling us?')],
        [F('油、塗っといた。','I put some grease on it.'),J('기름 발라 줬대요.','He’s greased it.')],
        1.3,
        [J('…どうして。','…Why?'),F('うちにも一頭いる。ハナっていうんだ。','We’ve got one at home. Hana.')],
        [J('집에도 한 마리 있대요. 이름이 하나래요.','He has one at home. Called Hana.'),D('하나? 그럼 둘은 어디 있고?','Hana? As in “one”? So who’s Two?')],
        1.2,
        [F('…俺は寝てる。','…I’m asleep.')],
        ()=>{boy.still={x:boy.x,d:boy.d,yaw:-2.1,seated:true}},
        1.6
      ])) return false
      facts.boy=1
      ops.save()
    }
    if(!has(ops,'farmBoyTied') && !facts.loose){
      ops.chat('wrists',[D('쟤 왜 손을 뒤로 하고 앉았어?','Why’s he sitting with his hands behind him?'),F('…縛られてたほうが、ましなんだ。','…Better if I’d been tied up.'),J('자다가 뺏긴 거면 큰일 난대요.','If they find out he slept through it, he’s in real trouble.')])
      if(ops.said('wrists') && ops.offer('tie',boy,'Tie his hands the way Father does',{time:3.4,reach:2.1,front:.2,height:.8,hands:'fence',kneel:.45})){
        facts.tied=1
        boy.pose='bound'
        game.emit('wood',boy)
        done(ops,'farmBoyTied')
        ops.talk([F('…もっときつく。','…Tighter.')])
      }
    }
    // Whoever they led off with a rope round him is on the other side of the wagon.
    if(captured(ops) && !facts.freed && !facts.left){
      if(ops.once('heard',[N('셋이네. 나 데리러 온 거 아니지?','Three of you. It’s not me you’re here for, is it?'),D('…너도 있었네.','…Oh, you’re here too.')])) return false
      if(by(ops,wheel,3.2)) ops.chat('proud',[N('소나 챙겨. 난 걸어갈 수 있어.','See to the ox. I can walk.'),J('일어나 보세요.','Stand up, then.'),N('…조금 있다가.','…In a minute.')])
      if(ops.offer('free',him,'Untie Nam-il',{time:2.8,reach:2.2,front:.1,height:.8,hands:'fence',kneel:.5})){
        facts.freed=1
        game.emit('cloth',him)
        him.pose=null
        ops.save()
      }
    }
    if(facts.freed && !state.load){
      ops.aim(ox.muzzle,'Nureongi','Get Nam-il onto the ox','')
      if(!play(ops,'mount',dt,[
        ()=>{goes(ops,'namil',[[-14.6,113.9],[post.x-1.1,post.d-1.2]],1.05)},
        ()=>!him.path?.length,
        [mansu?M('태워.','Put him up.'):J('타세요.','Get on.'),N('소 타고는 안 가.','I’m not leaving here on an ox.'),D('그럼 내가 업을까?','Shall I carry you, then?')],
        1,
        [N('…어느 쪽이 앞이야.','…Which end’s the front?')]
      ])) return false
      state.load='namil'
      facts.time.up=0
      him.carriedBy=true
      game.emit('lift',him)
      ops.game.raid={...outcome(ops),namIl:'hurt'}
      done(ops,'namilFetched')
    }
    ops.aim(post,'Nureongi',captured(ops) && !facts.freed?'Untie the ox, or untie Nam-il first':'Untie her','')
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

// ---- Six: through the middle of them -------------------------------------------------
const cross=[[5.4,111.7],[7,107],[7,100.4]]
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
    if(ops.sunk || caught(ops,awake(ops,dt,facts.pat===1 || state.held?[]:['lane']))) return caught(ops) && false
    const busy=facts.tally===1 || facts.hook===1,did=busy?null:ox.offers()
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
      ops.talk([P('…便所、便所…','…Latrine, latrine…')],true)
    }
    if(facts.pat===1){
      const side=Math.sign(Math.sin(bearing(ox.state,sleepy)-ox.yaw))||1
      state.held=1
      ops.watcher=sleepy
      ops.lee=-side
      ops.aim(ox.along(-.2,-1.25*side),'Her far side','Get her between him and you',facts.beans>0?'A bean keeps her still':'')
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
          2.2,
          [P('便所、どっちだっけ…','Which way was the latrine…')]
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
    if(facts.pat===2 && ox.x>-4) ops.chat('sleeve',[D('얘가 내 소매 먹었어.','She’s eaten my sleeve.'),mansu?M('그러니까 콩을 제때 줘야지.','That’s what you get for being slow with the beans.'):J('반만 먹었어요.','Only half of it.')])
    if(facts.pat===2 && !facts.tally && ox.x>.4 && quiet(ops)) facts.tally=1
    if(facts.tally===1) return tally(ops,dt) && false
    if(facts.tally===2 && !facts.hook && ox.x>4.4){
      state.held=1
      if(quiet(ops)) facts.hook=1
      return false
    }
    if(facts.hook===1) return unhook(ops,dt) && false
    round(ops,'lane',cross,1.05,3)

    // ---- A hand, a brush and somebody else's voice ----
    const boss=ops.who('captain')
    if(facts.hook===2 && ox.d<105.1 && !facts.brush){
      state.held=1
      if(quiet(ops)) facts.brush=facts.itch=1
    }
    // The corner of the captain's tent is exactly the right height for an ox.
    if(facts.itch===1) itch(ops,dt)
    if(facts.brush===1 && ox.d<97 && quiet(ops)) facts.brush=2
    if(facts.brush===1){
      const read=outcome(ops).orders!=='intercepted'
      if(play(ops,'brush',dt,[
        1.1,
        [D('…또 왜 서.','…Now what?'),J('…가려운가 봐요.','…I think she’s got an itch.')],
        .9,
        ...read?[
          [W('次。','Next.'),I('…柿木谷。八戸。','…Persimmon Hill. Eight houses.'),W('急げ。夜明けまでに七通だ。','Faster. I want seven copies by dawn.'),I('…はい。','…Yes, sir.')]
        ]:[
          [W('命令書はまだか。','Where are my orders?'),I('…見つかりません。','…They haven’t been found, sir.'),W('お前が写したんだろう。思い出せ。','You copied them out. So remember them.')],
          1.6,
          [I('…思い出せません。','…I can’t remember.')],
          ()=>{game.emit('slap',desk)}
        ],
        1.4,
        ...facts.itch===1?[[W('…字が揺れているぞ。','…Your writing’s shaking.'),I('…風です。','…It’s the wind, sir.')],1.2]:[],
        read?[D('글씨 한번 곱다.','That’s lovely writing.')]:[D('방금 그거, 맞는 소리지?','Was that somebody being hit?')],
        1.2,
        [read?J('…네.','…Yes.'):J('…기억이 안 난대요.','…He says he can’t remember.')]
      ])) facts.brush=2
    }
    // The one time that he wants her to stop.
    ops.wantsHay=second(ops)==='case' && !facts.case && facts.stuck!==2 && ox.d<107.6 && ox.d>101
    if(ops.wantsHay && facts.brush===2) ops.chat('door',[D('서류통이 저 안에 있어. 대장도 저 안에 있고. 문은 하나고.','The case with the orders is in there. So’s the captain. And there’s only one door.'),mansu?M('…그 문 앞에 건초가 있네.','…With hay in front of it.'):J('…문 앞에 건초가 있어요.','…There’s hay in front of it.')])
    // She has found the captain's hay, and the captain's hay is by the captain's door.
    if(state.at==='hay' && !facts.stuck && (state.ate??0)>.6){
      facts.stuck=1
      facts.time.stuck=0
      ops.talk([W('…誰だ、ここに牛をつないだのは！','…Who tied an ox outside my door?'),mansu?M('밀어 봐라. 걔는 밀면 더 버텨.','Go on, push. She only pushes back.'):D('못 나온다. 소가 문이야.','He can’t get out. She’s the door.')])
    }
    if(facts.stuck===1){
      const left=22-ops.elapsed('stuck',dt)
      state.ate=Math.min(state.ate??0,7)
      if(second(ops)==='case' && !facts.case) ops.aim(canvas,'Loose canvas','He’s busy with the ox. Reach in for the orders','Or get her moving while you can')
      if(second(ops)==='case' && !facts.case && ops.offer('reach',canvas,'Reach in under the canvas',{time:3,reach:2.1,front:.1,height:.9,hands:'lay',kneel:.2,cost:-3})){
        facts.case=1
        game.emit('paper',canvas)
        ops.game.raid={...outcome(ops),orders:'intercepted',known:true}
        done(ops,'caseFetched')
        ops.talk([J('…손이 있었어요.','…There was a hand.'),D('뭐?','What?'),J('붓 든 손이요. 바로 옆에. …계속 썼어요.','Holding a brush. Right beside mine. …It went on writing.')])
      }
      if(state.at!=='hay' || left<0){
        facts.stuck=2
        if(left<0){
          Object.assign(state,{at:null,eaten:[...state.eaten,'hay'],keen:.5})
          facts.hurried=1
        }
        ops.talk([W('…やっとどいたか。','…At last.')])
      }
    }
    // Only if there was nothing else to put right, and only if he has beans to leave.
    if(second(ops)==='medicine' && !facts.box){
      if(by(ops,medic,6.6) && facts.brush===2) ops.chat('box',[outcome(ops).deokJae==='home'?D('저 약통. 덕재한테 필요한 거잖아.','That medicine tin. That’s what Deok-jae needs.'):D('저 약통. 우리 부상자들 줘야지.','That medicine tin. That’s what our wounded need.'),J('베고 자는데요.','He’s using it as a pillow.')])
      if((facts.beans??0)>0 && ops.said('box') && ops.offer('swap',medic,'Swap his pillow for the bag of beans',{time:3.2,reach:2.1,front:.1,height:.8,hands:'lay',kneel:.2,cost:-3})){
        facts.box=1
        facts.beans=0
        game.emit('cloth',medic)
        done(ops,'medicine')
        ops.talk([D('…콩은?','…And the beans?'),J('…베고 자요.','…He’s using them as a pillow.')])
      }
    }
    if(by(ops,kitchen,5.4) && facts.at>5) ops.chat('tin',[D('깡통 하나 챙겼어.','I got us a tin.'),J('뭔데요?','What is it?'),D('몰라. 읽어 봐.','No idea. You read it.'),J('…소고기요.','…Beef.')])
    if(ops.said('tin') && quiet(ops) && ops.elapsed('tin',dt)>1.5) ops.chat('tin2',[D('…쟤 앞에서는 까지 말자.','…We don’t open it in front of her.')])
    return ox.d<clear.d+3.6 && Math.abs(ox.x-clear.x)<3 && quiet(ops)
  },
  leave(ops){
    ops.watcher=null
    ops.facts.at=lane.length-1
  },
  skip(ops){Object.assign(ops.facts,{pat:2,tally:2,hook:2,itch:2,brush:2,stuck:2,at:lane.length-1})}
}

// She leans on it and shuts her eyes. Inside, everything that hangs up swings.
function itch(ops,dt){
  const {facts,game}=ops,ox=ops.ox,{state}=ox,at=ox.along(.62)
  state.held=state.itch=1
  const t=ops.elapsed('itch',dt)
  if(Math.floor(t/1.7)>(facts.rubs??0)){
    facts.rubs=Math.floor(t/1.7)
    game.emit('creak',rubs)
  }
  if(t>3) ops.aim(at,'Nureongi','She’s leaning on the captain’s tent','')
  const eased=t>3 && ops.offer('scratch',at,'Scratch her neck',{time:2.4,reach:2.6,front:.05,height:1.2,hands:'lay',cost:-3})
  if(!eased && t<34) return
  facts.itch=2
  Object.assign(state,{held:0,itch:0,keen:Math.max(.5,state.keen)})
  ops.save()
}
// He counts them every hour, by ear, because it is cold and they are at the
// other end of the rope. There ought to be three.
function tally(ops,dt){
  const {facts,game}=ops,ox=ops.ox,{state}=ox,man=ops.who('bank'),mansu=three(ops).includes('mansu'),him=ops.who(mansu?'mansu':'lee')
  state.held=1
  state.chewing=Math.max(state.chewing,.4)
  const t=ops.elapsed('tally',dt),again=facts.tries>0
  ops.aim(him,mansu?'Man-su':'Dong-wook','The man at the rope is counting oxen',facts.counted2?'Two so far':'')
  if(!facts.hush){
    if(!play(ops,'hush',dt,[.4,[D('가만. 저 사람 저기서 뭐 해?','Wait. What’s that one doing over there?'),J('…세는데요. 소요.','…Counting. The oxen.')],.5])) return false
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
    mansu?game.emit('low',him):ops.talk([D('…음머.','…Moo.')])
    facts.tally=2
    state.held=0
    state.keen=Math.max(.55,state.keen)
    state.look=.6
    ops.talk(mansu?[C('…三。よし。','…Three. Good.'),D('…진짜보다 낫다.','…You’re better than the real one.'),M('…봤어? 방금 쟤가 나 봤어.','…Did you see that? She looked at me.')]:
      [C('…三。…三番目、風邪ひいてるな。','…Three. …That one’s catching a cold.'),J('…늘었어요.','…You’re getting better.')])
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
  ops.aim(at,'Tent rope','Lift the rope off her horn',facts.lift>.2?'Stop when somebody stirs':'')
  ops.offer('unhook',at,'Lift the rope off',{time:need,reach:2.5,front:-.1,height:1.4,hands:'pull'}) && (facts.lift=1)
  const pulls=ops.active && ops.holding==='unhook',listening=game.queue.length>0
  if(pulls){
    ops.held=Math.max(ops.held,(facts.lift??0)*need)
    facts.lift=Math.max(facts.lift??0,ops.held/need)
    ops.shaking=(ops.shaking??0)+(listening && ops.clock-(ops.stirred??0)>.9?dt:-dt)
    if(!listening) for(const [k,share,...line] of [[1,.24,'…地震か。','…Earthquake?'],[2,.5,'…牛だろ。','…It’ll be the ox.'],[3,.76,'牛が地震を起こすのか。','Since when does an ox do earthquakes?']]) if(facts.lift>share && !(facts.stirs>=k)){
      facts.stirs=k
      ops.stirred=ops.clock
      game.emit('cloth',tents.find(t=>t.id==='c'))
      ops.talk([T(...line)])
      break
    }
  }else ops.shaking=Math.max(0,(ops.shaking??0)-dt)
  if(ops.shaking>.9){
    ops.shaking=0
    Object.assign(facts,{lift:0,stirs:0})
    caught(ops,ops.who('rouse2'))
    return false
  }
  if(!(facts.lift>=1)) return false
  facts.hook=2
  Object.assign(state,{held:0,snag:0,keen:Math.max(.5,state.keen)})
  ops.talk([T('いいから寝ろ。','Just go to sleep.')])
  ops.save()
  return true
}

// ---- Seven: what she has been chewing ------------------------------------------------------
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
        [J('다 왔어요.','We’ve done it.'),D('쟤 아까부터 뭐 먹어?','What’s she been chewing?')],
        1.3,
        [J('…짚이요.','…Straw.'),D('무슨 짚?','What straw?')],
        1.6,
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
const reasons=ops=>ops.facts.case?[[W('ない！ 書類がないぞ！','Gone! The papers are gone!')]]:
  ops.facts.freed?[[C('捕虜がいない！','The prisoner’s got away!')]]:
  ops.facts.box?[[C('…豆？','…Beans?')],.9,[C('泥棒だ！','Thieves!')]]:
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

// ---- Eight: down ----------------------------------------------------------------------------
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
      ops.talk([D(['다시 타!','한 번만 더!','이번엔 내가 밀게!'][Math.min(2,r.falls-1)],['Back on!','Once more!','I’ll push this time!'][Math.min(2,r.falls-1)])],true)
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

    // ---- Halfway down she stops. There is grass ----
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
        game.curtain={from:ops.clock}
        game.emit('fall',p)
        ops.talk([D('떨어졌다! 준서 떨어졌어!','He’s off! Jun-seo’s off!')],true)
        return false
      }
    }
    seat(ops,dt)
    shouts(ops,dt)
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
const remarks=[
  [3,[D('발이 땅에 안 닿아!','My feet aren’t touching the ground!')]],
  [24,[D('왼쪽! 왼쪽! 네 왼쪽 말고!','Left! Left! Not your left!'),J('소한테 말해요!','Tell the ox!')]],
  [41,[D('누렁아, 왼쪽!','Nureongi! Left!')]],
  [80,[D('이게 뛰는 거야, 떨어지는 거야?','Are we running or falling?')]],
  [98,[D('세우는 법은 배웠어?','Did he teach you how to stop her?'),J('…아니요.','…No.')]],
  [138,[D('국수집은 안 되겠다. 나 이거 다시는 안 해!','The noodle shop’s off! I’m never doing this again!')]]
]
function shouts(ops){
  for(const [s,lines] of remarks) if(ops.facts.ride.s>s && quiet(ops) && ops.facts.ride.s<s+9) ops.once('r'+s,lines)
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
    ops.talk([F('…ハナによろしく。','…Say hello to Hana.')],true)
  }
}

// ---- And in the middle of it, supper ----
function still(ops,dt){
  const {facts,p,game}=ops,ox=ops.ox,{state}=ox,r=facts.ride,rides=!facts.freed
  if(!facts.standing){
    facts.standing=1
    facts.time.lamps=0
    r.v=0
    game.queue.splice(1)
    ops.save()
  }
  state.nod+=(1-state.nod)*(1-Math.exp(-dt*3))
  state.speed=0
  chaseSlow(ops,dt)
  ops.elapsed('lamps',dt)
  if(!facts.stood && !play(ops,'stands',dt,[
    1.4,
    [D('…왜 서.','…Why’s she stopped?')],
    1,
    [J('풀이요.','Grass.')],
    1.1,
    [D('지금?','Now?')],
    1,
    [C('どこだ！ 鈴が止まったぞ！','Where are they? The bell’s stopped!')],
    ()=>{facts.chew=1}
  ])) return false
  facts.stood=1
  const at=ox.along(1.1),near=point(p.x+.8*Math.sin(p.yaw),p.d+.8*Math.cos(p.yaw))
  ops.aim(at,'Nureongi','Get her moving','')
  if((facts.beans??0)>0 && !facts.tried){
    if(ops.offer('late',near,'Give her a bean',{reach:4,front:-1,height:p.y})){
      facts.beans--
      facts.tried=1
      game.emit('crunch',at)
      ops.talk([J('…콩도 싫대요.','…She doesn’t want it.'),D('걔도 양심이 있지. 열네 개째야.','She’s had thirteen. Even she has limits.')])
    }
    return false
  }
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
  ops.talk([D('간다! 간다, 간다, 간다!','She’s off! She’s off, she’s off!')],true)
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
    ops.talk([...lines,D('간다! 간다, 간다, 간다!','She’s off! She’s off, she’s off!')],true)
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
    ops.aim(a,'Lantern','Keep her quiet','')
    if(distance(a,ox.state)>10.5) return false
    // Somebody is walking up to her with a light. She'd like to say hello.
    state.nod+=(-.32-state.nod)*(1-Math.exp(-dt*4))
    if(ops.once('hello')) game.emit('snort',ox.muzzle)
    ops.aim(ox.muzzle,'','Keep her quiet','She’s going to say hello')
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
      [F('…牛の糞です！','…Only dung, Sergeant!')],
      away,
      1.6,
      [D('뭐래?','What did he say?'),J('…똥이래요.','…That we’re dung.')],
      1.3,
      [D('…나를 보고 그랬는데.','…He was looking at me.')],
      .8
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
      [D('…뭐래?','…What does he want?'),J('…자기 장화래요.','…He says they’re his.')]
    ]:[1.4,[Y('…あ。','…Oh.')],1])) return false
    a.still={x:a.x,d:a.d,face:'lee'}
    const boots=facts.boots===1,heard=facts.letter>=2
    ops.aim(a,'Young soldier',boots?'He’s standing there in his socks':'He’s about to shout','')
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
    [D('…구멍도 네 거다.','…The hole’s yours too.')],
    ()=>{game.emit('cloth',a)},
    1.4,
    shout,
    1.8,
    [Y('…誰もいません！','…Nobody here, Sergeant!')],
    away,
    1.8,
    [D('…발 시려.','…My feet are cold.')],
    .8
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

// ---- Nine: twenty-three ----------------------------------------------------------------------
// The place where the yoke rubs. Somebody has been there before them.
function shoulder(ops,dt){
  const {facts,game,p}=ops,ox=ops.ox,mansu=outcome(ops).manSu==='home',[id,L]=coach(ops),him=ops.who(id),sore=ox.along(.55,.42)
  if(!facts.sore){
    if(!play(ops,'sore',dt,[[mansu?M('어깨 좀 보자. 준서야, 불 좀 가져와 봐.','Let me see that shoulder. Jun-seo, bring a light.'):L('어깨 까졌다며. 불 좀 비춰 봐.','You said her shoulder was raw. Bring the light over.')]])) return false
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
  ops.aim(sore,'Her right shoulder','Hold the light to her shoulder','')
  if(!facts.lit){
    if(ops.offer('light',sore,'Hold the light up',{time:1.4,reach:2.3,front:.1,height:1.1})) facts.lit=1
    return false
  }
  if(!play(ops,'grease',dt,[
    1,
    [L('…누가 기름을 발라 놨네.','…Somebody’s greased it.')],
    1.2,
    [J('자고 있던 애요.','The boy who was asleep.')],
    2,
    [L('…꼼꼼하게도 발랐다.','…He’s done it properly, too.')],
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
    const {facts}=ops,[id]=coach(ops),mansu=outcome(ops).manSu==='home'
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
    const [id]=coach(ops),him=ops.who(id)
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
    ops.aim(him,'','Get your breath back','')
    if(mansu){
      him.still={x:.2,d:Math.min(7.1,ox.along(1.75).d),yaw:0}
      state.yaw+=clamp(Math.atan2(Math.sin(bearing(ox.state,him)-state.yaw),Math.cos(bearing(ox.state,him)-state.yaw)),-dt,dt)
    }
    return play(ops,'home',dt,[
      1.8,
      ...mansu?[
        [M('…늦었네.','…You’re late.')],
        1.6,
        ()=>{state.nod+=(.55-state.nod)*dt*2;return ops.elapsed('hat',dt)>1.6},
        ()=>{facts.hat=1;him.pose='pat';game.emit('cloth',him)},
        1.2,
        [D('형, 모자.','She’s got your hat.'),M('…먹어라. 네 거다.','…Go on, eat it. It’s yours.')]
      ]:kid?[[K('…매형 왔냐고 묻는 거 같은데요.','…I think she’s asking where Man-su is.')],1.8,[J('…콩 남았어.','…There are some beans left.')]]:
        [[O('…혼자 왔네.','…So you came by yourself.')],1.6],
      1.2,
      [S('…스물하나, 스물둘.','…Twenty-one, twenty-two.')],
      1.3,
      [S(facts.freed?'스물셋. 스물넷.':'스물셋.',facts.freed?'Twenty-three. Twenty-four.':'Twenty-three.'),D('소도 세요?','You’re counting the ox?'),S('그러니까 아까 안 맞았지.','That’s why it wouldn’t come out right.')],
      ...facts.freed?[[N('내가 소 다음이에요?','I come after the ox?'),S('온 순서대로다.','In order of arrival.')]]:[],
      ...facts.box?[[O('이거 어디서 났어? …아니, 말하지 마.','Where did you get this? …No, don’t tell me.')]]:[],
      ...facts.case?[[S('…저쪽도 아침이면 안다. 이게 없어진 걸.','…By morning they’ll know it’s gone.')]]:[],
      ()=>shoulder(ops,dt),
      1,
      ...kid?['Deok-jae|…형, 우리 진짜 왔네.|…We really made it back.'].map(line=>[line]):[],
      ...mansu && kid?[['Man-su|수레는 또 만들면 돼. 덕재는 하나뿐이고.|I can build another cart. There’s only one Deok-jae.'],[K('누렁이는요?','What about Nureongi?'),D('하나는 저 위에 있대.','“One” is an ox in Japan, apparently.')]]:
        mansu?[['Dong-wook|만수 형, 덕재는… 우리가 꼭 데려올게.|Man-su, we’ll… we’ll go back for Deok-jae. I promise.']]:[],
      1,
      ['Dong-wook|살아 있으니까 배고프네. 누구 국수 없어?|I’m alive, so I’m hungry. Anybody got noodles?'],
      1.2,
      ...facts.boots===2?[[D('…내 발은 내가 착한 줄 모른다.','…Nobody’s told my feet I’m a good man.')],1.6]:facts.boots?[[D('…구멍은 진짜네.','…He wasn’t lying about the hole.'),J('따뜻하다는 거는요?','And about being warm?')],1.6]:[],
      [J('깡통 있잖아요.','You’ve got the tin.'),D('…쟤가 보고 있잖아.','…She’s looking at me.')],
      1.4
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
  version:1,sight:0,shout:0,shotRange:0,watched:'Somebody is looking',
  voices:{'Nam-il':'namil','Man-su':'mansu','Deok-jae':'deokjae','Ok-bun':'okbun','Seong-ho':'mentor','Dong-wook':'lee','Farm boy':'farm','Young soldier':'young',
    'Older soldier':'old','Sleepy soldier':'sleepy',Captain:'captain',Clerk:'clerk',Sergeant:'rouse1','Man in the tent':'rouse2',Soldier:ops=>ops.sunk?ops.who('lane'):ops.facts.dip===1?ops.who('bucket'):ops.who('cook')},
  light:(ops,p)=>lightAt(p),
  steer(ops,input){
    if(ops.astride) return {...input,forward:0,right:0,run:false,jump:false}
    const {facts,p}=ops,led=ops.man&&facts.volunteer?ops.man.state:facts.loose && ops.ox?ops.ox.state:null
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
    if(event!=='school' && ops.dots && !['count','ride'].includes(event)) ops.dots=''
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
    soldier('bank',-15.9,86.4,0,{seed:3,lantern:true})
    soldier('bucket',-11.6,106.8,-2,{seed:21})
    soldier('young',-15.6,98.4,1.2,{seed:9,name:'Young soldier',still:{x:-15.6,d:98.4,yaw:1,seated:true},seated:true,pose:'write',unarmed:true})
    soldier('old',-13.7,100.1,-2.4,{seed:14,name:'Older soldier',still:{x:-13.7,d:100.1,yaw:-2.2,seated:true},pose:'mend',unarmed:true})
    soldier('farm',naps.farm.x,naps.farm.d,naps.farm.yaw,{seed:17,unarmed:true,name:'Farm boy',asleep:!facts.up,pose:facts.up?null:'sleep'})
    soldier('sleepy',naps.sleepy.x,naps.sleepy.d,naps.sleepy.yaw,{seed:26,unarmed:true,name:'Sleepy soldier',asleep:!facts.pat,pose:facts.pat?null:'sleep'})
    soldier('lane',5.4,111.7,3.1,{seed:5,lantern:true})
    soldier('cook',naps.cook.x,naps.cook.d,naps.cook.yaw,{seed:8,unarmed:true,asleep:!facts.awake,pose:facts.awake?null:'sleep'})
    soldier('captain',13.9,103.2,-1.6,{seed:4,unarmed:true,name:'Captain'})
    soldier('clerk',12.9,102.4,2.6,{seed:47,unarmed:true,side:0,name:'Clerk',pose:'write',still:{x:12.9,d:102.4,yaw:2.6,seated:true}})
    soldier('medic',medic.x,medic.d,naps.medic.yaw,{seed:33,unarmed:true,asleep:true,pose:'sleep'})
    for(const [i,[x,d]] of [[-3.6,114.2],[8.3,113],[2.8,103.6],[-9.4,103.2]].entries()) soldier('rouse'+(i+1),x,d+1.1,0,{seed:60+i,lantern:false,asleep:!facts.awake,pose:facts.awake?null:'sleep',name:i?'Soldier':'Sergeant'})
    ops.ox=new Ox(ops,'ox',{x:post.x-.4,d:post.d-1.1,yaw:-.9,bell:1,stuffed:0,held:1},{lures})
    if(facts.awake) ops.ox.state.held=1
  },
  beats:{count,school,tracks,ditch,lines,lead,wake,ride,home}
}
