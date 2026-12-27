import {bearing,clamp,distance,point} from './field.js'
import {by,play} from './cues.js'
import {town} from './marketTown.js'
import {C,D,G,J,M,O,S,T,W,X} from './noodleGuests.js'
import {engage,face,goes,has,quiet,speaking,stallUp,there,wait} from './noodleCast.js'
import {form,marks} from './noodleForm.js'

const {tray,desk,lines,exit}=town

// ---- Eight: a form in a tray ------------------------------------------------------
const spots=[
  {id:'stroke',label:'One more stroke: the thirteenth',u:marks.ones[0],v:marks.ones[1]},
  {id:'ten',label:'Two more: the twenty-second',u:marks.ten[0],v:marks.ten[1]},
  {id:'leave',label:'Leave it as it is',u:-.07,v:-.15}
].map(s=>({...s,at:point(form.x+s.v,form.d-s.u)}))
const upset=(ops,ids,path,pace=3.8)=>ids.forEach((id,i)=>{
  Object.assign(ops.who(id),{eating:false,seated:false,still:null})
  goes(ops,id,path.map(([x,d])=>[x+i*.25,d+i*.2]),pace-i*.3)
})
export const pencil={
  enter(ops){
    const lee=ops.who('lee')
    ops.facts.officeBowl=1
    wait(ops,'tele',desk.x+.25,desk.d,-Math.PI/2)
    goes(ops,'lee',[[9.3,41.2],[7.2,39.95],[3.4,39.95],[2.2,44]],2.5)
    lee.still=null
  },
  resume(ops){
    const {facts}=ops
    stallUp(ops)
    ops.game.held=facts.officeBowl===1?{kind:'stallBowl',turn:'21200'}:null
    if(facts.laid){
      const yard={tele:[21.6,40.6],mess0:[21.4,41.4],mess1:[21.65,41.6],mess2:[21.9,41.8],sarge:[22.1,42]}
      for(const [id,[x,d]] of Object.entries(yard)) Object.assign(ops.who(id),{x,d,eating:false}),wait(ops,id,x,d,1.6)
      if(!facts.form) lean(ops)
    }
  },
  update(ops,dt){
    const {facts,game,p}=ops,him=ops.who('taesik'),tele=ops.who('tele')
    if(facts.officeBowl===1){
      const table=point(desk.x-.2,desk.d-.5)
      ops.aim(table,'','Take the last bowl to the telegraph man','')
      if(!ops.offer('serve',table,'Put it by the key',{reach:2.3,front:.2,height:1})) return false
      facts.officeBowl=2
      game.held=null
      game.emit('bowl',table)
      tele.eating=true
      ops.save()
    }
    if(!facts.laid){
      // A deaf man with a cloth is part of the furniture.
      const desktop=point(desk.x-.2,desk.d-.5),alone=(facts.cue?.ox??0)>12
      ops.aim(alone?point(8.2,37.6):desktop,'',alone?'Wait':'Look busy','')
      if(!alone && ops.offer('wipe',desktop,'Wipe the table',{time:2.6,reach:3,front:.1,height:1,hands:'wipe'})) game.emit('cloth',desktop)
      if(!play(ops,'ox',dt,[
        [X('……熱い。うまい。','…Hot. Good.')],
        1.6,
        // Outside, at the top of his voice.
        [D('어? 어어! 그거 네 거 아니야! 그거 고추 들어간―','Hey? Hey! That’s not yours! That one’s got chili in―')],
        ()=>{game.emit('pottery',point(2,41))},
        1.1,
        [W('…고추?','…Chili?'),W('소! 고추!','Ox! Chili!')],
        ()=>{game.emit('splinter',point(12,46));game.emit('slam',point(3,42))},
        [M('牛だ!牛が中庭に入った!','The ox! There’s an ox in the yard!'),M('俺のシャツが!','My shirts!')],
        ()=>{
          tele.eating=false
          upset(ops,['tele'],[[7.4,36.6],[8.2,38.95],[12.6,39.95],[16.2,39.95],[21.6,40.6]])
          upset(ops,['mess0','mess1','mess2','sarge'],[[9.4,42],[9.4,40.95],[12.6,39.95],[16.4,39.95],[21.4,41.4]])
          ops.cart.place(...stray)
        },
        1.4,
        [M('通訳!筆談でもいい、誰かあの牛に説明しろ!','Interpreter! Write it down if you have to, but somebody explain it to that ox!')],
        // The clerk is the last to go. First he squares a sheet of paper in a tray.
        ()=>{him.pose=null;goes(ops,'taesik',[[8.5,35.3]],1.7)},
        ops=>there(ops,'taesik') && (wait(ops,'taesik',8.5,35.3,2.35,{pose:'tend'}),true),
        1.7,
        ()=>{facts.laid=1;game.emit('scrape',tray)},
        .9,
        ()=>{him.pose=null;him.still={x:8.5,d:35.3,face:'player'}},
        1.5,
        ()=>{goes(ops,'taesik',[[8.25,37.4],[8.2,39],[11.8,39.95]],1.5)}
      ])) return false
      ops.save()
    }
    if(!facts.form){
      if(!ops.seat){
        ops.aim(tray,'','See what he left','')
        if(there(ops,'taesik') && ops.offer('look',point(form.x,form.d),'Lean over it',{reach:2.1,front:.1,height:.9})) lean(ops)
        return false
      }
      ops.aim(null,'','Sixth month, twelfth day','His pencil is still behind your ear')
      ops.once('reads',[J('샘골로 간다. 열이틀, 새벽 네 시.','To Spring Hollow. The twelfth, four in the morning.'),J('…열. 둘.','…Ten. Two.')])
      const best=spots.map(s=>({s,g:ops.gaze(s.at,.81)})).sort((a,b)=>b.g-a.g)[0]
      const t=ops.elapsed('think',dt)
      if(t>16) ops.chat('steps',[M('桶だ!水の桶を持ってこい!','Buckets! Get some buckets!')])
      const {id,label,at}=best.s
      let done=quiet(ops) && ops.offer(id,at,label,{time:id==='leave'?.8:1.4,reach:1.6,front:-1,height:.9,hands:'papers'}) && id
      if(!done && t>70) done='leave'
      if(!done) return false
      facts.form=done
      if(done!=='leave') game.emit('scrape',form)
      game.deeds.add({stroke:'dayGained',ten:'tenDays',leave:'dateLeft'}[done])
      if(done==='ten') game.deeds.add('taesikBlamed')
      ops.save()
    }
    ops.aim({...him,y:1.4},'Tae-sik','','')
    return play(ops,'after'+facts.form,dt,[
      .7,
      ()=>{ops.seat=null;goes(ops,'taesik',[[8.2,39],[8.25,37],[8.35,36.1]],1.9)},
      ops=>there(ops,'taesik') && (wait(ops,'taesik',8.35,36.1),true),
      1.4,
      [T('…내 연필이다.','…That’s my pencil.')],
      ops=>{
        ops.aim(him,'Tae-sik','','')
        return !!ops.offer('pencil',him,'Give it back',{time:.7,reach:3.4,front:-.2,height:1.2,hands:'assist'}) || ops.elapsed('pencil',dt)>9
      },
      ()=>{facts.ear=0;him.pose='hold';him.holding='pencil'},
      ()=>{him.still={x:8.35,d:36.1,yaw:2.4}},
      1.4,
      ...reading[facts.form](ops,him),
      ()=>{him.pose=him.holding=null;him.still={x:8.35,d:36.1,face:'player'}},
      [T('뒷문. 뛰지 마. 넌 아무것도 못 들었어.','The back door. Don’t run. You haven’t heard a thing.')],
      1,
      [J('…파는 여전하네.','…You still don’t eat onion.'),...has(ops,'noOnion')?[T('…빼 줬잖아.','…You left it out for me.')]:[T('…먹었어. 오늘은.','…I ate it. Today.')]]
    ])
  },
  leave(ops){ops.seat=null},
  skip(ops){Object.assign(ops.facts,{officeBowl:2,laid:1,form:'leave',ear:0})}
}
function lean(ops){ops.seat={x:form.x-.62,d:form.d,eye:1.3,fixed:true,face:point(form.x,form.d)}}
const reading={
  leave:()=>[
    [T('…그대로네.','…You didn’t change it.'),J('…응.','…No.')],
    1.4,
    [T('……','……'),T('…그래. 잘했어.','…Good. That’s sensible.')],
    1.2
  ],
  stroke:()=>[
    1.2,
    [M('通訳!あの電報、何日だ!','Interpreter! That telegram, what date does it say?')],
    2,
    [T('……','……'),T('…十三日です。','…The thirteenth, Sergeant.')],
    1,
    [M('十二じゃなかったか。','Wasn’t it the twelfth?'),T('…十三と、書いてあります。','…It says thirteen.')],
    1.6,
    [T('하루야. 하루밖에 안 돼.','It gives them one day. Only one.'),J('알아.','I know.')]
  ],
  ten:()=>[
    1.6,
    [T('…이건 안 돼. 너무 멀어. 확인할 거야.','…That won’t do. It’s too far off. They’ll check.')],
    [M('通訳!あの電報、何日だ!','Interpreter! That telegram, what date does it say?')],
    2.6,
    [T('……','……'),T('…二十二日です。','…The twenty-second, Sergeant.')],
    [M('二十二?馬は十一日までだぞ。打ち返せ!確認だ!','The twenty-second? The horses have to be ready by the eleventh. Wire them back! Get it confirmed!')],
    1.6,
    [J('태식아.','Tae-sik.'),T('내가 잘못 적은 거야. 그런 날도 있어.','I copied it wrong. It happens.')]
  ]
}

// ---- Nine: washing ------------------------------------------------------------------
// Shirts and sheets. They stop eyes and not feet, which is all he asks of them.
export const sheets=[[16,20,0],[20.7,24.7,1],[16,20,2],[20.7,24.7,3],[21,23.4,0],[16,17.4,1],[18.6,20,3]].map(([a,b,n],i)=>({id:'sheet'+i,a,b,d:lines[n]}))
const veiled=(ops,a,b)=>sheets.some((s,i)=>{
  if(ops.facts.fallen===i) return false
  if((a.d-s.d)*(b.d-s.d)>=0) return false
  const x=a.x+(b.x-a.x)*(s.d-a.d)/(b.d-a.d)
  return x>s.a && x<s.b
})
export const plank=point(14.6,56.9)
// The ox came in at one end of the washing and means to leave by the other.
const stray=[24,51.4,-Math.PI/2]
const beat0=[[16.4,41.8],[24,41.8],[24,48.2],[17,48.2]],beat1=[[16.8,51.4],[16.8,45.2],[20.6,45.2],[20.6,48.4]]
export const out={
  enter(ops){
    const {facts}=ops,kids=facts.kids
    ops.seat=null
    stallUp(ops)
    facts.count=facts.turned||facts.form==='ten'?2:1
    for(const id of ['mess0','sarge','tele']) wait(ops,id,...{mess0:[22.7,50.35,-1.2],sarge:[24.6,50.2,-.9],tele:[21.3,50.3,.2]}[id],{pose:id==='sarge'?null:'drag'})
    ops.cart.place(...stray)
    engage(ops,'wang')
    Object.assign(ops.who('wang'),point(22.4,52.5))
    wait(ops,'wang',22.4,52.5,'player',{seated:true})
    Object.assign(ops.who('lee'),point(17.2,40.6))
    wait(ops,'lee',17.2,40.6)
    for(const id of ['jeom','bau']) engage(ops,id)
    engage(ops,'okbun')
    Object.assign(ops.who('okbun'),point(18,65.4),{still:{x:18,d:65.4,yaw:Math.PI}})
    if(kids){
      Object.assign(ops.who('jeom'),point(13.6,56.9))
      wait(ops,'jeom',13.6,56.9,1.57)
      Object.assign(ops.who('bau'),point(12.7,57.6))
      wait(ops,'bau',12.7,57.6,1.57)
    }else{
      Object.assign(ops.who('jeom'),point(21.8,61.2))
      wait(ops,'jeom',21.8,61.2,Math.PI)
      Object.assign(ops.who('bau'),point(20.9,57.4))
      wait(ops,'bau',20.9,57.4,-1.6)
    }
    Object.assign(ops.who('mess2'),point(20.2,57.6))
    wait(ops,'mess2',20.2,57.6,kids?Math.PI:1.5)
    // He is out here already, wherever the ox left him.
    const mess1=ops.who('mess1')
    if(mess1.x<15) Object.assign(mess1,point(21.6,41.6))
    Object.assign(mess1,{still:null,path:null})
  },
  resume(ops){
    stallUp(ops)
    ops.hunt={mess1:{leg:0,see:0}}
    ops.facts.freed??=0
  },
  update(ops,dt,input){
    const {facts,p,game}=ops,lee=ops.who('lee'),kids=facts.kids
    if(facts.grab) return wrestle(ops,dt,input),false
    if(!facts.joined){
      ops.aim(point(15.4,39.95),'Back door','Go out by the back door','')
      if(distance(p,lee)<3.6){
        facts.joined=1
        ops.talk([D('준서야. 소는 내 잘못이 아니야.','Jun-seo. The ox wasn’t my fault.'),J('누가 고추를 줬는데?','Who gave him the chili?'),D('…반은 내 잘못이야.','…Half my fault.'),J('솥은?','Where’s the pot?'),D('…두고 가야지.','…We’ll have to leave it.')])
        ops.save()
      }
      return false
    }
    if(!facts.clear) hunt(ops,dt)
    // He keeps one sheet behind.
    if(!lee.path?.length){
      const gap=distance(lee,p)
      lee.still=null
      if(gap>(lee.going?1.5:2.4)) lee.going=1,game.walk(lee,p,clamp(gap*1.4,1.2,4.6),dt)
      else lee.going=0,lee.walk=0
    }
    if(!facts.clear){
      if(kids) return byPlank(ops,dt)
      return byGate(ops,dt,input)
    }
    const ok=ops.who('okbun')
    ops.aim(ok,'Ok-bun',facts.date?'Up the hill':'Tell Ok-bun the day','')
    if(!facts.date){
      if(!by(ops,ok,3)) return false
      wait(ops,'okbun',ok.x,ok.d)
      facts.date=1
      const day={leave:['열이틀. 새벽 네 시.','The twelfth. Four in the morning.'],stroke:['열사흘. …그래도 열이틀 전에 비우라고 해.','The thirteenth. …But tell them to be out before the twelfth.'],ten:['열이틀. 종이에 뭐라고 적혀 있든.','The twelfth. Whatever the paper says.']}[facts.form]
      ops.talk([J(...day),O('열이틀.','The twelfth.'),D('국수 한 그릇 싸 줄걸.','I should’ve packed you some noodles.'),O('흘려요.','I’d spill them.')])
      ops.save()
      return false
    }
    if(!quiet(ops)) return false
    if(!ok.leaving) goes(ops,'okbun',[[22,70],[27,84],[33,97],[38,112]],3.2),ok.leaving=true
    ops.aim(point(17.4,69.6),'The hill','Up the hill','')
    return p.d>67.4
  },
  skip(ops){Object.assign(ops.facts,{joined:1,clear:1,date:1})}
}
function byPlank(ops,dt){
  const {facts,game}=ops,jeom=ops.who('jeom')
  if(ops.p.d>43 && quiet(ops)) ops.once('here',[G('아저씨! 여기요!','Mister! Over here!'),G('여기 판자 하나 가짜예요.','One of these boards is a fake.')])
  ops.aim(plank,ops.said('here')?'Loose board':'','Get out of the yard',ops.said('here')?'':'Keep the washing between you and them')
  if(!facts.plank){
    if(!ops.offer('plank',plank,'Push the board',{reach:2,front:.2,height:1})) return false
    facts.plank=1
    ops.set('plank','open')
    game.emit('wood',plank)
    goes(ops,'jeom',[[12.4,58.4],[12.8,62.6],[16,64.6]],3)
    goes(ops,'bau',[[12,58.6],[12.4,62.8],[15.2,65.2]],3)
    ops.save()
    return false
  }
  ops.aim(point(13.2,61.6),'','Round the back','')
  if(ops.p.x>14 && ops.p.d<59.8) return false
  if(ops.p.d<60.4) return false
  facts.clear=1
  ops.talk([G('빚 갚은 거예요. 그릇이요.','Now we’ve paid you back. For the bowl.'),D('돌도 줬잖아.','You gave us a stone.'),G('그건 바우 거였고요.','That was Bau’s.')])
  ops.save()
  return false
}
function byGate(ops,dt,input){
  const {facts,game,p}=ops,guard=ops.who('mess2'),bau=ops.who('bau'),line=point(19.3,lines[3]+.1)
  if(!facts.freed){
    if(p.d>45 && quiet(ops)) ops.once('caught',[G('놔요! 남은 거 먹은 거예요! 버린 거잖아요!','Let him go! It was leftovers! You’d thrown it out!'),D('…바우다. 냄새값 안 받는다고 한 애.','…That’s Bau. The one who only wanted the smell.')])
    ops.aim(line,'','Get Bau away from him',by(ops,line,3)?'Hold E and step back':'Keep the washing between you and them')
    if(!ops.offer('pull',{...line},'Pull the washing down on him',{time:1.1,pull:true,reach:2.2,front:-.2,height:1.2})) return false
    facts.freed=1
    facts.fallen=6
    game.emit('cloth',guard)
    game.emit('splinter',line)
    wait(ops,'mess2',20.2,57.6,0,{seated:true,pose:'hide'})
    goes(ops,'bau',[[21.2,59],[21.6,61.4],[22.4,64.4]],3.4)
    goes(ops,'jeom',[[22,62],[22.8,65]],3)
    ops.talk([C('な、なんだ!暗い!','Wh— what! It’s gone dark!'),D('실례합니다! 풀 먹인 겁니다!','Excuse us! It’s freshly starched!')],true)
    ops.save()
    return false
  }
  ops.aim(exit,'','Out of the gate','')
  if(p.d<60.6) return false
  facts.clear=1
  ops.talk([G('…오 전 없어요.','…We haven’t got five jeon.'),J('알아. 미안해.','I know. I’m sorry.'),G('바우가 맛있었대요. 식은 것도.','Bau says it was good. Even cold.')])
  ops.save()
  return false
}
// One man who is supposed to be looking for them and would rather look at the ox.
function hunt(ops,dt){
  const {p,game,facts}=ops
  const walkers=facts.count>1?[['mess1',beat0],['tele',beat1]]:[['mess1',beat0]]
  let most=0
  for(const [id,round] of walkers){
    const a=ops.who(id),h=ops.hunt[id]??={leg:0,see:0}
    a.still=null
    a.path=null
    a.pose=null
    const [x,d]=round[h.leg%round.length],goal=point(x,d)
    if(distance(a,goal)<.6) h.rest=(h.rest??1.6)-dt,h.rest<0 && (h.leg++,h.rest=1.6)
    else if(h.see<.35) game.walk(a,goal,1.35,dt)
    else a.yaw+=clamp(Math.atan2(Math.sin(bearing(a,p)-a.yaw),Math.cos(bearing(a,p)-a.yaw)),-dt*2.4,dt*2.4),a.walk=0
    const gap=distance(a,p),faces=Math.cos(bearing(a,p)-a.yaw)
    const sees=!facts.let && gap<9 && faces>(gap<2?-.2:.55) && !veiled(ops,a,p) && ops.field.visible(a,p,1.5,p.y-.2)
    h.see=clamp(h.see+(sees?dt*(p.crouch>.6?.5:1)*(1.5-gap/9):-dt*.5),0,1.1)
    most=Math.max(most,h.see)
    if(h.see>.4) ops.chat('hey',[C('おい。そこのそば屋。','Hey. Noodle man.'),D('들은 척하지 마.','You didn’t hear that.')])
    if(h.see>=1){
      facts.grab=id
      ops.talk([C('待て!','Stop right there!')],true)
    }
  }
  game.suspicion=most>.12?most:0
}
// He has hold of an apron. It was never a very good apron.
function wrestle(ops,dt,input){
  const {facts,p,game}=ops,a=ops.who(facts.grab)
  if(distance(a,p)>1.05){
    a.still=null
    game.walk(a,p,4.6,dt)
    ops.gripped=0
    return
  }
  a.yaw=bearing(a,p)
  a.walk=0
  ops.aim(a,'','Tear loose','Hold E and step back')
  if(!ops.offer('tear',a,'Tear loose',{time:1.1,pull:true,reach:2.4,front:-1,height:1.2})) return
  facts.torn=(facts.torn??0)+1
  // Three times is a hobby. He has had his bowl and it was a good one.
  if(facts.torn>2) facts.let=1
  game.emit('cloth',a)
  ops.hunt[facts.grab]={leg:0,see:-1.6-facts.torn}
  goes(ops,facts.grab,[[a.x+.8,a.d-1.2]],1)
  facts.grab=null
  ops.talk([[C('……前掛け?','…An apron?'),D('앞치마는 값에서 깎자.','We’ll take the apron out of the profits.')],[C('……袖?','…A sleeve?'),D('소매도.','And the sleeve.')],[C('……もういい。そばはうまかった。','…Oh, go on. The noodles were good.'),D('이러다 벗고 가겠다.','One more and I’d have gone home naked.')]][Math.min(2,facts.torn-1)],true)
  ops.save()
}

// ---- Ten: fourteen ---------------------------------------------------------------------
const cloth=point(9.05,99.5)
const who={gate:'keeper',well:'washer',window:'pyo'}
export const hill={
  from:[9.1,98.6,Math.PI,-.1],hour:'dusk',
  enter(ops){
    const {facts}=ops
    facts.cloth=point(9.1,97.75)
    // One on either side of the town, a little way down the slope.
    Object.assign(ops.who('lee'),point(9.98,97.2))
    wait(ops,'lee',9.98,97.2,'player',{seated:true})
    Object.assign(ops.who('mentor'),point(7.75,97))
    wait(ops,'mentor',7.75,97,'player',{seated:true})
    for(const id of ['okbun','jeom','bau','mess0','mess1','mess2','sarge','tele','wang','cop']) Object.assign(ops.who(id),{hidden:true,path:null})
    Object.assign(ops.who('taesik'),point(3.9,39.95))
    wait(ops,'taesik',3.9,39.95,-1.6)
    ops.who('taesik').far=120
    ops.cart.place(-9.2,-6.2,Math.PI/2)
    facts.tallied=0
  },
  resume(ops){
    stallUp(ops)
    ops.seat={x:9.1,d:98.7,eye:1.0,fixed:true}
  },
  update(ops,dt){
    const {facts,game}=ops,lee=ops.who('lee'),pile=facts.cloth
    ops.aim(null,'','','')
    // The one who is talking, then the money, and in the end the town.
    const says=speaking(ops),last=facts.cue?.last??0
    ops.regard=last>=5 && last<8?{...point(3,32),y:1}:says===lee || says===ops.who('mentor')?face(says):facts.pocketed?{...point(6,60),y:0}:pile
    if(!facts.tallied){
      // He has the books in his head. Somebody else has the coins.
      if(ops.active && ops.holding==='tally' && Math.floor(ops.held/.55)!==Math.floor((ops.held-dt)/.55)) game.emit('coin',pile)
      if(ops.offer('tally',pile,'Count the coins',{time:2.3,reach:2.4,front:-1,height:.3,hands:'lay'})) facts.coins=(facts.coins??0)+1
      if(!play(ops,'books',dt,[
        1.2,
        [D('자. 장부.','Right. The books.'),J('장부가 어디—','Where are the—'),D('여기.','In here.')],
        [D('어른 열한 그릇, 순사 하나 외상, 소 한 그릇.','Eleven grown-ups, one policeman who still owes us, one ox.'),J('소도 받았어?','You charged the ox?'),D('…소는 울타리로 냈지.','…The ox paid by knocking the fence down.')],
        [...facts.kids?[D('애들 둘에 돌 하나.','Two children, one stone.')]:[D('냄새 두 사람. 공짜.','Two people for the smell. Free.')],D('빼기 밀가루, 멸치, 고추, 앞치마, 또 고추.','Minus flour, anchovies, chili, one apron, more chili.'),S('신발 두 켤레.','Two pairs of shoes.'),D('…빼기 신발 두 켤레.','…Minus two pairs of shoes.')],
        [J('그래서 얼마?','So how much?')],
        1.2
      ])) return false
      facts.tallied=1
      game.emit('coin',pile)
      ops.save()
    }
    if(!facts.split){
      if(!play(ops,'fourteen',dt,[
        [D('십사 전.','Fourteen jeon.')],
        1.8,
        [J('…하루 종일 해서?','…For the whole day?'),D('하루 만에!','In one day!'),D('십사 전이 어디야. 나는 평생 십사 전 벌어 본 적이 없어.','Fourteen! I’ve never made fourteen jeon in my life.')],
        [S('짚신은 다 팔았다. 육십 전.','I sold all my shoes. Sixty jeon.'),D('……','……'),D('아저씨는 빠지세요.','You stay out of this.')],
        [D('일곱은 네 거. 일곱은 내 거.','Seven for you. Seven for me.')],
        ()=>{game.emit('coin',pile)}
      ])){
        // Perhaps it is more the second time.
        if(ops.offer('recount',pile,'Count them again',{time:2.3,reach:2.4,front:-1,height:.3,hands:'lay'})) game.emit('coin',pile)
        return false
      }
      // A finger still counting is not a hand giving it away.
      if(ops.holding==='recount') ops.spent=true
      ops.aim({...pile,y:.1},'','Seven of them are yours','')
      ops.goal=null
      ops.regard=pile
      if(!ops.offer('back',pile,'Push them back to him',{time:.8,reach:2.4,front:-1,height:.3})) return false
      facts.split=1
      game.emit('coin',pile)
      ops.save()
    }
    if(!facts.pocketed){
      if(!play(ops,'keep',dt,[
        [J('네가 맡아 둬. 돈은 네가 세잖아.','You hold on to it. You count the money.'),D('…그럼 이건 가게 돈이다. 내 돈 아니고.','…Then it’s the shop’s. Not mine.')],
        [D('전쟁이 문을 닫으면, 우리가 문을 열자.','When the war shuts up shop, we’ll open ours.')],
        1.2,
        [S('손이 놀면 이거나 꼬아라. 신발이 다 나갔다.','If your hands are free, twist this for me. I’m out of shoes.')]
      ])) return false
      facts.pocketed=1
      game.deeds.add('takings')
      lee.pose='tend'
      game.emit('coin',lee)
      ops.save()
    }
    // Straw for tomorrow’s shoes. His hands are the last thing anybody looks at today.
    const straw=point(8.62,97.95)
    ops.prop('straw','armful',straw.x,straw.d,{y:.03,yaw:.7})
    ops.offer('twist',straw,'Twist the straw',{time:3.4,reach:2.6,front:-1,height:.3,hands:'twist'})
    const clerk=ops.who('taesik')
    if(!facts.taken && (facts.cue?.last??0)>=4 && !facts.fetch) facts.fetch=1,goes(ops,'taesik',[[3.2,37.2],[1,32.4],[2.4,32.7]],2.4)
    if(facts.fetch===1 && there(ops,'taesik')) facts.fetch=2,facts.taken=1,goes(ops,'taesik',[[1,33.4],[3.2,37.2],[4,39.95],[7.4,39.95]],1.9)
    if(!clerk.walk && facts.fetch===2 && there(ops,'taesik')) clerk.hidden=true
    return play(ops,'last',dt,[
      .8,
      ()=>{lee.pose=null},
      [S(...{gate:['문지기 영감이 순사들한테 반대쪽을 가리키더라. 재채기하면서.','The old gatekeeper sent them the wrong way. Sneezing.'],well:['빨래하던 아주머니가 순사들한테 반대쪽을 가리키더라. 단추 달라면서.','The washerwoman sent them the wrong way. Told them to sew on their own buttons.'],window:['표 서방이 순사들한테 반대쪽을 가리키더라. 입막음 값은 받았다고.','That orderly sent them the wrong way. Said he’d been paid to keep his mouth shut.']}[facts.first??'gate']),
        S('솥은 그 할머니가 끌고 갔다. 내일 또 온댔다고.','The old woman dragged the pot home. She says she told you she’d be back tomorrow.')],
      .8,
      [D('어. 저기 봐. 안경이 우리 간판 뗀다.','Hey. Look down there. That clerk with the glasses is taking our sign.')],
      3.2,
      [D('…안 부수네. 들고 들어가는데?','…He’s not breaking it up. He’s carrying it in.'),J('…비 올까 봐 그런가 보지.','…Maybe he thinks it’ll rain.')],
      1.1,
      [D('이름을 못 정했다.','We never settled the name.'),J('저녁에 정하자며.','You said tonight.'),D('졸려. 내일 아침밥 당번 너다.','I’m sleepy. You’re on breakfast.'),J('어제도 나였다니까.','I did it yesterday.')],
      2,
      // All day long they held a knife, a ladle and ten bowls.
      [D('준서야.','Jun-seo.'),J('응.','Mm.'),D('네 손 말이야. 오늘 하루 종일…','Your hands. All day today, they…')],
      2.2,
      [J('뭐?','What?')],
      1.4,
      [D('…밀가루 묻었어.','…You’ve got flour on them.')],
      3.2
    ])
  },
  skip(ops){Object.assign(ops.facts,{tallied:1,split:1,pocketed:1})}
}
