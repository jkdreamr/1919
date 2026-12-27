import {bearing,clamp,distance,point} from './field.js'
import {read} from './rhythm.js'
import {setPage} from './book.js'
import {ahead,by,cueOf,play} from './cues.js'
import {along,cartAt,covered,edge,farm,hole,meet,onIce,passed,reedbed,shore,thin,way} from './riverPlaces.js'

// The winter after Ashes. Mi-ja sent him to somebody who takes people over a
// river, past soldiers with a lantern. On the ice people say as little as they
// can: walk, stop, down. What there is to say is said on the two banks.
const say=name=>(ko,en)=>name+'|'+ko+'|'+en
const J=say('Jun-seo'),N=say('Nam-il'),O=say('Old man'),D=say('Dol-i'),U=say('Sun-deok'),C=say('Soldier'),B=say('Corporal'),M=say('Man-su'),K=say('Deok-jae')
const has=(ops,name)=>ops.game.deeds.has(name)
const quiet=ops=>!ops.game.queue.length
const done=(ops,name)=>{
  ops.game.deeds.add(name)
  ops.save()
}

const wait=(ops,id,x,d,at='player',more={})=>{
  const a=ops.who(id)
  if(!a) return
  Object.assign(a,{path:null,pose:null,seated:!!more.seated,still:{x,d,face:at,...more}})
}
const goes=(ops,id,path,pace=2.2)=>{
  const a=ops.who(id)
  a.pose=null
  ops.send(a,path,pace)
}

// ---- Walking on it ----------------------------------------------------------
const behind=['dol','oldman']
// Who walks after him. Once the luck runs out that is everybody.
const line=facts=>facts.tossed?['namil',...facts.carried?[]:['dol'],'oldman']:behind
// Every step he has taken, so that whoever is behind him takes the same ones.
function lineTo(k){
  const list=[],points=[[-5.2,8.4],...way.slice(0,k+1)]
  for(let i=1;i<points.length;i++){
    const [ax,ad]=points[i-1],[bx,bd]=points[i],n=Math.ceil(Math.hypot(bx-ax,bd-ad)/.35)
    for(let j=0;j<n;j++) list.push(point(ax+(bx-ax)*j/n,ad+(bd-ad)*j/n))
  }
  list.push(point(...points.at(-1)))
  return list
}
const back=(trail,metres)=>{
  let i=trail.length-1
  for(let far=0;i>0 && far<metres;i--) far+=distance(trail[i],trail[i-1])
  return trail[i]
}
function file(ops,dt,names=line(ops.facts)){
  const {p,game}=ops,trail=ops.trail??=lineTo(ops.facts.station??0)
  if(distance(p,trail.at(-1))>.35) trail.push(point(p.x,p.d))
  if(trail.length>160) trail.shift()
  names.forEach((name,k)=>{
    const a=ops.who(name),spot=back(trail,1.75*(k+1)),left=distance(a,spot)
    if(a.path?.length || a.pose) return
    a.still=null
    a.going=left>(a.going?.3:.85)
    if(a.going) return game.walk(a,spot,clamp(left*1.5,.9,3.2),dt)
    const turn=Math.atan2(Math.sin(bearing(a,p)-a.yaw),Math.cos(bearing(a,p)-a.yaw))
    a.yaw+=clamp(turn,-dt*3,dt*3)
  })
}
function stand(ops,k){
  const {p,facts}=ops,trail=ops.trail=lineTo(k),here=along(k),next=along(k+1)
  Object.assign(p,here,{yaw:bearing(here,next),speed:0,crouch:0})
  line(facts).forEach((name,i)=>{
    // Not the one who is in it already.
    if(name==='dol' && facts.hole===1) return
    Object.assign(ops.who(name),back(trail,1.75*(i+1)),{pose:null,still:null,path:null,going:false,yaw:p.yaw})
  })
  if(!facts.tossed) Object.assign(ops.who('namil'),next,{leg:0,pose:null,still:null,path:null,yaw:bearing(next,here)})
  facts.station=k
  ops.strain=0
}
// Low and slow: walk. High and quick: stop. It is true of real ice as well.
// Running is no way round it: it's the metres that count, not the seconds.
// Out where nobody has been it doesn't mend while he stands on it, either, but
// it lets him back the way he came.
function tread(ops,dt,load=1,rest=.4){
  const {p,game}=ops,ice=onIce(p),t=ice?thin(p.x,p.d):0,low=p.crouch>.6
  ops.flat=ice && low
  if(t<=.42) ops.firm=point(p.x,p.d)
  const gone=ops.firm?distance(p,ops.firm):0,back=gone<(ops.gone??0)
  ops.gone=gone
  const moving=p.speed>.3,rate=t>.42 && moving?(t-.26)*1.15*(low?.3:Math.max(1,p.speed/2.3))*(back?.35:1)*load:0
  const before=ops.strain??0
  ops.strain=clamp(before+(rate||(moving?-.14:t>.42?-rest:-.4))*dt,0,1)
  if(!ice) return false
  ops.strode=(ops.strode??0)+p.speed*dt
  if(ops.strode>(t>.42?.55:1.5)){
    ops.strode=0
    game.emit(t>.3?'iceHigh':'iceLow',p)
  }
  if(before<.6 && ops.strain>=.6) game.emit('iceCrack',p)
  return ops.strain>=1
}
// In to the knee, out on the rope, and back to where it last held.
function under(ops,sound,lines){
  const {game,facts}=ops
  if(!ops.sunk){
    ops.sunk=1
    game.curtain={from:ops.clock}
    game.queue.splice(1)
    game.emit(sound,ops.p)
  }
  if(!ops.black) return true
  ops.sunk=0
  lines()
  stand(ops,facts.station??0)
  ops.unveil()
  ops.save()
  return true
}
const shoes=[
  [N('잡았다. 다시.','I’ve got you. Try again.')],
  [N('가늘게 울면 서야지.','When it squeaks, you stop.')],
  [N('내 발자국 있잖아. 거기다 발을 넣어.','See my footprints? Put your feet in them.')]
]
function through(ops){
  const {facts}=ops
  return under(ops,'plunge',()=>{
    facts.fell=(facts.fell??0)+1
    ops.talk(facts.fell>2 && facts.tossed?[N('돌부터 굴리고, 발은 그다음.','Stones first. Then feet.')]:shoes[Math.min(2,facts.fell-1)],true)
  })
}
// Every so often the whole river shifts under them. It squeaks, and whoever
// is still walking when it settles goes through. Nam-il stops. So should you.
function shift(ops,dt,every=7){
  const {p,game}=ops,song=ops.song??={t:0,on:false}
  if(!song.on){
    // It only bothers with people who are on their way somewhere.
    if(p.speed>.3 && onIce(p)) song.t+=dt
    if(song.t<every || !quiet(ops)) return
    ops.song={t:0,on:true,rung:0}
    return
  }
  song.t+=dt
  if(song.rung<3 && song.t>song.rung*.42){
    song.rung++
    game.emit('iceHigh',point(p.x+(song.rung-2)*3,p.d+2-song.rung))
    if(song.rung===2) ops.once('settling',[N('가만!','Hold still!')])
  }
  if(song.t>.95 && p.speed>.3) ops.strain=clamp((ops.strain??0)+1.35*dt,0,1)
  if(song.t<3.1) return
  game.emit('iceLow',p)
  ops.song={t:0,on:false}
  ops.once('settled',[N('됐어. 굵게 울지? 가자.','There. Hear it groan? Walk.')])
}
// He says it before it is too late, if you let him.
function warn(ops){
  if(ops.strain>.45 && ops.clock-(ops.warned??-9)>5){
    ops.warned=ops.clock
    const n=facts=>facts.warnings=(facts.warnings??0)+1
    ops.talk([[N('서.','Stop.')],[N('가늘게 울잖아. 서.','Hear it squeak? Stop.')],[N('거기 아니야.','Not there.')]][Math.min(2,n(ops.facts)-1)],true)
  }
}
const mark=ops=>{
  const k=passed(ops.p)
  if(k>(ops.facts.station??0) && thin(ops.p.x,ops.p.d)<.3) ops.facts.station=k
}

// ---- One: two short, one long ----------------------------------------------
const call=(ops,dt,every=6.4)=>{
  if(!quiet(ops) || ops.taps?.length) return
  if(ops.elapsed('call',dt)<every) return
  delete ops.facts.time.call
  ops.game.emit('namil',ops.who('namil'))
  ops.heardAt=ops.clock
}
function whistle(ops){
  const times=ops.taps??=[]
  if(ops.offer('answer',reedbed,'Whistle back',{reach:4.6,front:.1})){
    times.push(ops.clock)
    ops.game.emit(times.length>2?'replyLong':'reply',ops.p)
  }
  // Somebody hammering at it has said all he's going to say.
  if(!times.length || times.length<6 && ops.clock-times.at(-1)<1.15) return null
  ops.taps=[]
  return read(times)
}
const reeds={
  from:[.8,-8.6,-.36,-.03],
  enter(ops){
    Object.assign(ops.facts,{snow:1,snowing:.5,night:.84,hour:null})
    ops.facts.time.call=4.6
  },
  update(ops,dt){
    const {facts}=ops,heard=ops.clock-(ops.heardAt??-9)<2.4
    if(!facts.met){
      call(ops,dt)
      const close=by(ops,meet,4.4)
      ops.aim(meet,'Reeds',close?'Whistle back the way he does':'Find the ferryman in the reeds',close?'':'His whistle is two short, one long')
      ops.dots=ops.taps?.length?'●'.repeat(ops.taps.length):heard?'●●  ━━':''
      if(ops.elapsed('looking',dt)>1.6) ops.chat('looking',[J('짧게 두 번, 길게 한 번. 저 사람이다.','Two short, one long. That’s him.')])
      if(!close) return false
      let said=whistle(ops)
      if(said===null){
        // He'd rather be found by a bad whistler than sit in the reeds all night.
        if(ops.taps?.length || !quiet(ops) || ops.elapsed('coy',dt)<14) return false
        said=''
      }
      delete facts.time.coy
      facts.tries=(facts.tries??0)+1
      const right=said==='SL'
      if(!right && facts.tries<3){
        ops.talk([[N('그거 아니야. 다시.','That’s not it. Again.')],[N('짧게 두 번, 길게 한 번.','Two short, one long.')]][facts.tries-1])
        return false
      }
      facts.met=1
      ops.dots=''
      ops.talk([right?N('…맞네. 이리 들어와. 누가 보냈어?','…That’s right. Come in here. Who sent you?'):
        N('됐어, 들어와. 다 같이 잡혀가겠다.','All right, get in here. You’ll have us all arrested.')])
      goes(ops,'namil',[[-7,10.4],[-6.9,8.7]])
      goes(ops,'dol',[[-6.6,11],[-5.1,9.9]])
      goes(ops,'sundeok',[[-7.2,11.4],[-5.9,10.3]])
      goes(ops,'oldman',[[-7.6,11.8],[-7.1,10.6]],1.5)
      ops.save()
    }
    for(const id of ['namil','dol','sundeok','oldman']) if(!ops.who(id).path?.length && !ops.who(id).still){
      const a=ops.who(id)
      wait(ops,id,a.x,a.d)
    }
    ops.aim(ops.who('namil'),'Nam-il','Ask Nam-il to take you over the river','')
    return play(ops,'met',dt,[
      [has(ops,'boatmanFreed')?J('감옥에 있던 사공 아저씨랑, 국밥집 미자 아주머니요.','The boatman from the prison, and Mi-ja from the soup stall.'):J('국밥집 미자 아주머니요.','Mi-ja, from the soup stall.'),
        J('강을 건너게 해 주세요. 독립군에 들어가려고요.','Please take me over the river. I want to join the independence army.')],
      ...has(ops,'boatmanFreed')?[[N('그 사공이 살아 있어? …다행이네.','The boatman’s alive? …That’s good.')]]:[],
      [N('집에서는 알아?','Does your family know?'),J('…이제 아무도 없어요.','…There’s nobody left.')],
      1.8,
      [N('…이 셋도 오늘 밤 건너. 같이 가자.','…These three are crossing tonight as well. We’ll go together.')],
      [has(ops,'lesson')?U('떡 오빠다.','It’s the rice-cake boy.'):U('선생님 오빠다.','That’s Teacher’s brother.'),J('…그래. 은지 오빠야.','…Yes. I’m Eun-ji’s brother.')],
      1.2,
      [N('이름은 됐어. 안 들으면 안 불거든.','No names. What I haven’t heard, I can’t tell the police.')],
      [N('그 문은 왜 지고 가요?','Why are you carrying a door?'),has(ops,'doorHung')?O('집은 다 탔고 이것만 남았소. 이 총각이 달아 준 문이오.','It’s all they left of my house. This lad hung it for me.'):
        O('집은 다 탔고 이것만 남았소.','It’s all they left of my house.')],
      .8,
      [N('강이 얼었으니 걸어서 건넌다. 둑에 군인들이 있어. 조용히.','The river’s frozen, so we walk. There are soldiers on the bank. Quiet.')]
    ])
  },
  skip(ops){ops.facts.met=1}
}

// ---- Two: somebody with big feet -------------------------------------------
const letter=ops=>has(ops,'letterSoft')?
  [[N('내 편지는 누가 읽어 드렸어?','Who read her my letter?'),J('제가요. 뒷장은 비었다고 했어요.','I did. I told her the last page was blank.')],1.7,
    [N('그럼 아직 기다리겠네.','So she’s still waiting.')]]:
  has(ops,'letterTrue')?
  [[N('내 편지는 누가 읽어 드렸어?','Who read her my letter?'),J('제가요. ‘찾지 마세요’까지 다요.','I did. All of it, down to “don’t look for me”.')],1.7,
    [N('…그래. 잘했어.','…All right. Good.')]]:[]
const pay={
  update(ops,dt){
    const {facts,game}=ops,him=ops.who('namil')
    ops.aim(him,'Nam-il',has(ops,'socks') && !facts.given?'Give Nam-il the socks from Mi-ja':'Go with Nam-il','')
    if(has(ops,'socks')){
      if(!facts.given){
        if(!quiet(ops) || !ops.offer('give',him,'Give him Mi-ja’s socks',{reach:2.7,height:1})) return false
        facts.given=1
        game.emit('cloth',him)
        ops.save()
      }
      return play(ops,'pay',dt,[
        [J('미자 아주머니가 보내셨어요. 발 큰 사람 주라고요.','Mi-ja sent these. For somebody with big feet, she said.')],
        1.9,
        [N('…우리 어머니야.','…She’s my mother.')],
        1.4,
        ...letter(ops),
        ()=>{
          game.emit('namilShort',him)
          facts.given=2
        },
        1.6,
        [J('안 신어요?','Aren’t you putting them on?'),N('젖어.','They’d get wet.')]
      ])
    }
    return play(ops,'pay',dt,[
      [N('…국밥집 아주머니는 우리 어머니야. 잘 계셔?','…The woman at the soup stall is my mother. Is she well?'),J('네. 버선을 보내려고 하셨는데, 제가 안 받았어요.','Yes. She wanted to send socks. I didn’t take them.')],
      1.4,
      [N('…그걸 왜 안 받아.','…Why wouldn’t you take them.'),J('누구 건지 말씀을 안 하셔서요.','She wouldn’t say who they were for.')],
      2,
      [N('…가자.','…Let’s go.')]
    ])
  },
  skip(ops){if(has(ops,'socks')) ops.facts.given=2}
}

// ---- Three: twice around, then toward you ------------------------------------
// Hold to wind, step back to pull. Two turns hold. One slips, and three will
// never come off again.
const turns=.95
function tie(ops,dt,input,id,label){
  const {facts,game,p}=ops,a=ops.who(id)
  const n=facts.badKnots??0
  const winding=ops.active && ops.holding==='wind-'+id,count=winding?Math.floor(ops.held/turns):0
  // Whoever never lets go runs out of rope.
  const all=ops.offer('wind-'+id,a,label,{time:9,reach:3.2,front:.25,height:.95,hands:'fence'})
  if(count!==(ops.wound??0)){
    if(count) game.emit('cloth',a)
    ops.wound=count
  }
  if(winding) ops.dots='●'.repeat(count)
  else if(ops.dots && !ops.taps?.length) ops.dots=''
  if(!all && !(winding && input.forward<0 && ops.held>.25)) return false
  ops.spent=true
  ops.dots=''
  if(count===2 || n>3){
    game.emit('wood',a)
    if(count!==2) ops.talk([N('됐어. 그만하면 돼.','That’ll do. It’ll hold.')],true)
    return true
  }
  facts.badKnots=n+1
  game.emit('cloth',a)
  ops.talk([all || count>2?J('…세 번 감으면 나도 못 푼다.','…Three turns and even I can’t undo it.'):J('…한 번 모자라.','…One turn short.')],true)
  return false
}
const rope={
  enter(ops){
    wait(ops,'namil',-4.1,11.7)
    wait(ops,'dol',-5.4,10.9)
    goes(ops,'oldman',[[-6.9,11]],1.6)
    goes(ops,'sundeok',[[-4.4,10]],1.8)
  },
  resume(ops){ops.facts.rope??=0},
  update(ops,dt,input){
    const {facts}=ops
    for(const id of ['oldman','sundeok']) if(!ops.who(id).path?.length && !ops.who(id).still) wait(ops,id,ops.who(id).x,ops.who(id).d)
    ops.aim(ops.who('namil'),'Nam-il','Tie everybody to one rope','')
    if(!facts.dolTied){
      if(!play(ops,'rope',dt,[
        [N('다 한 줄에 묶어. 하나가 빠져도 나머지가 잡게.','Everybody on one rope. If one falls in, the others hold him.')],
        ()=>{ops.game.emit('cloth',ops.who('dol'));ops.facts.rope=1},
        1.4,
        [D('풀렸는데요.','It came undone.'),J('제가 묶을게요. 아버지한테 배웠어요.','Let me do it. My father taught me how.')]
      ])) return false
      ops.aim(ops.who('dol'),'Dol-i','Tie it the way Father does',facts.badKnots?'Hold E for two turns, then step back':'Twice around, then once toward you')
      if(!tie(ops,dt,input,'dol','Wind the rope round Dol-i')) return false
      facts.dolTied=1
      ops.save()
    }
    if(!facts.oldTied){
      ops.aim(ops.who('oldman'),'Old man','Tie the old man to his door',facts.badKnots>1?'Hold E for two turns, then step back':'')
      if(!tie(ops,dt,input,'oldman','Wind it round the old man and the door')) return false
      facts.oldTied=1
      ops.save()
    }
    if(!facts.back){
      const small=ops.who('sundeok')
      ops.aim(small,'Sun-deok','Carry Sun-deok over the ice','')
      if(!ops.offer('lift',small,'Take her on your back',{reach:2.3,height:.8})) return false
      facts.back=1
      ops.game.emit('lift',small)
      ops.save()
    }
    return play(ops,'rules',dt,[
      [N('이 강에서 잃은 사람은 없어.','I’ve never lost anyone in this river.')],
      .8,
      [N('소리를 들어. 굵게 울면 걷고, 가늘게 울면 서.','Listen to the ice. If it groans, low, walk. If it squeaks, high, stop.')]
    ])
  },
  skip(ops){
    Object.assign(ops.facts,{rope:1,dolTied:1,oldTied:1,back:1})
    Object.assign(ops.who('sundeok'),{hidden:true,still:null,path:null})
  }
}

// ---- Four: what the ice says ------------------------------------------------
const cross={
  enter(ops){
    ops.facts.station=0
    ops.who('namil').leg=0
  },
  resume(ops){
    ops.trail=null
    ops.strain=0
  },
  update(ops,dt){
    const {facts,p,game}=ops,him=ops.who('namil')
    if(ops.sunk || tread(ops,dt)) return through(ops) && false
    shift(ops,dt,facts.gone?5.5:facts.far && !ops.said('settled')?0:99)
    if(!ops.song?.on) file(ops,dt)
    warn(ops)
    mark(ops)
    him.still=null
    if(!facts.gone){
      // Two bends in plain sight, and then the snow.
      if(!ops.song?.on) ahead(ops,him,way.slice(0,4),dt,{pace:2.1,gap:4.6})
      ops.aim(him,'Nam-il','Walk where Nam-il walks',ops.strain>.25 || ops.song?.on && ops.song.t>.4?'Stand still until it goes quiet':'')
      if(p.d>19) facts.far=1
      if(!by(ops,along(3),2.6) || !quiet(ops) || !ops.said('settled')) return false
      if(ops.once('drift')){
        game.emit('iceLow',him)
        ops.talk([N('여기부턴 눈이 덮었네. 하얗다고 다 믿지 마.','From here there’s snow on top. White doesn’t mean safe.'),N('내가 먼저 가서 부를게. 귀로 와.','I’ll go ahead and call you. Follow your ears.')])
        return false
      }
      facts.gone=1
      him.leg=0
      ops.save()
    }
    // He goes over on his own. All there is to follow is the whistle.
    const over=ahead(ops,him,[...way.slice(4,7),[-4.2,36.4]],dt,{pace:3.3,gap:facts.fell>2?5:99})
    // Not everybody can hear him. After a while there is something to see as well.
    ops.aim(facts.fell>2 || ops.elapsed('ear',dt)>40?him:null,'','Follow Nam-il’s whistle over the ice',ops.strain>.25?'Stand still until it goes quiet':p.d<24 && facts.fell?'Low and slow holds. High and quick doesn’t':'')
    if(him.d>30) call(ops,dt,4.6)
    return over && by(ops,along(6),2.3)
  },
  leave(ops){ops.facts.station=6},
  skip(ops){ops.facts.station=6}
}

// ---- Five: snow, as far as anybody knows -------------------------------------
const slow=.62
function search(ops,dt){
  const {p}=ops,t=ops.elapsed('sweep',dt),lamp=ops.who('lamp')
  const pool=ops.pool??={x:-13,d:p.d,on:0}
  // Something knocks, and the light comes back to see what it was.
  if(ops.stare>0){
    ops.stare-=dt
    ops.facts.time.sweep=t-dt
    pool.x+=(p.x+Math.sin(ops.clock*1.7)*1.1-pool.x)*(1-Math.exp(-dt*3))
    pool.near=true
    return true
  }
  pool.on=Math.min(1,pool.on+dt)
  pool.x=12*Math.sin(t*slow-1.35)
  pool.d+=(p.d-.3-pool.d)*(1-Math.exp(-dt*.9))
  lamp.yaw=bearing(lamp,pool)
  // How long until it is here, near enough.
  const pace=12*slow*Math.cos(t*slow-1.35),gap=p.x-pool.x
  pool.near=Math.abs(gap)<2.7 || gap*pace>0 && Math.abs(gap)<6.4
  return Math.hypot(pool.x-p.x,(pool.d-p.d)*1.2)<2.35
}
const flatten=(ops,names,on)=>{
  for(const name of names){
    const a=ops.who(name)
    // Somebody who is still taking a step can't be lying down.
    if(on) Object.assign(a,{pose:'sleep',going:false,walk:0,still:{x:a.x,d:a.d,yaw:a.yaw}})
    else if(a.pose==='sleep') Object.assign(a,{pose:null,still:null})
  }
}
const lampSpots=way.slice(7,10)
const lamp={
  enter(ops){
    ops.facts.station=6
    ops.who('namil').leg=0
    ops.facts.time.sweep=0
    // They have been on the bank all along. They come this way when they hear him.
    ops.send(ops.who('lamp'),[[-24,10.6],[-12.4,13.4],[-2.4,12.4]],2.6)
    ops.send(ops.who('mate'),[[-25,9.4],[-14.4,13.2],[-4,11.8]],2.6)
  },
  resume(ops){
    ops.trail=null
    ops.pool=null
    ops.strain=0
  },
  update(ops,dt){
    const {facts,p,game}=ops,him=ops.who('namil'),there=!ops.who('lamp').path?.length
    if(ops.seen>.35 && !ops.sunk){
      ops.seen=0
      ops.caught=true
      ops.talk([C('誰だ！','Who’s there!')],true)
    }
    if(ops.caught){
      under(ops,'signal',()=>{
        ops.caught=false
        facts.lit=(facts.lit??0)+1
        facts.time.sweep=0
        ops.pool=null
        ops.stare=0
        ops.chirped=false
        ops.talk([N('불빛이 지나갈 때까지 움직이지 마.','Don’t move until the light has gone past.')],true)
      })
      return false
    }
    if(ops.sunk || tread(ops,dt)) return through(ops) && false
    mark(ops)
    if(!there){
      ops.aim(ops.said('down')?null:him,'Nam-il',ops.said('down')?'Soldiers. Get down when the light comes':'Catch up with Nam-il','')
      file(ops,dt)
      him.still={face:'lamp'}
      if(ops.who('lamp').x>-21 && ops.once('down')) ops.talk([N('군인들이다. 엎드려.','Soldiers. Down.'),N('불빛이 오면 움직이지 마.','When the light comes, don’t move.')],true)
      return false
    }
    him.still=null
    const lit=search(ops,dt),{pool}=ops,time=facts.time.sweep
    const low=p.crouch>.6 && p.speed<.3
    ops.seen=clamp((ops.seen??0)+(lit && !low?dt:-dt),0,1)
    ops.aim(null,'',pool.near?'Lie flat and don’t move':'Go on while the light is away',ops.said('taught')||pool.near?'Hold C to lie down':'')
    if(low && pool.near) ops.once('taught')
    flatten(ops,['namil','dol','oldman'],pool.near)
    if(!pool.near){
      ahead(ops,him,lampSpots,dt,{pace:2.3,gap:4.2})
      file(ops,dt)
    }
    if(time>9.5) ops.chat('seek',[U('숨바꼭질이에요?','Is it hide-and-seek?'),J('응.','Yes.'),U('우리가 이기고 있어요?','Are we winning?'),J('…응.','…Yes.')])
    if(!facts.bird && !ops.stare && quiet(ops) && (time>11 || p.d>39) && Math.abs(pool.x-p.x)<1){
      ops.stare=9.5
      game.emit('wood',ops.who('oldman'))
      ops.talk([B('今の音は？','What was that?')])
    }
    if(ops.stare>0 && ops.stare<6.6 && !ops.chirped){
      ops.chirped=true
      game.emit('namilShort',him)
    }
    if(ops.stare>0 && ops.stare<5 && ops.once('bird')) ops.talk([B('…鳥か。','…A bird.')])
    if(ops.stare<0){
      ops.stare=0
      facts.bird=1
    }
    // Somebody who can lie still for a minute has won as well.
    if(time>64) facts.bored=1
    return (p.d>43 && by(ops,along(9),2.4) && !!facts.bird || !!facts.bored) && !pool.near && quiet(ops)
  },
  leave(ops){
    ops.pool=null
    ops.facts.station=facts9(ops)
    flatten(ops,['namil','dol','oldman'],false)
    ops.send(ops.who('lamp'),[[12,12],[24,10.4],[41,8]],2.1)
    ops.send(ops.who('mate'),[[10,11.4],[22,9.4],[39,7]],2.1)
  },
  skip(ops){ops.facts.station=9}
}
const facts9=ops=>Math.max(8,passed(ops.p))

// ---- Six: Dol-i --------------------------------------------------------------
const edgeOf=point(3.15,45)
const fallen={
  enter(ops){
    const {facts}=ops
    facts.hole=0
    ops.who('dol').pose=null
    goes(ops,'dol',[[hole.x-.2,hole.d]],3.6)
    ops.talk([B('帰るぞ。凍える。','Let’s go. I’m freezing.'),D('저기 불이에요! 집이에요!','There’s a light! It’s a house!')],true)
  },
  resume(ops){
    ops.trail=null
    ops.strain=0
    if(ops.facts.hole===1) Object.assign(ops.who('dol'),hole,{lift:-1.02,path:null,afraid:true})
  },
  update(ops,dt,input){
    const {facts,p,game}=ops,dol=ops.who('dol'),him=ops.who('namil'),old=ops.who('oldman')
    if(!facts.hole){
      ops.aim(dol,'Dol-i','Stop him','')
      if(dol.path?.length) return false
      facts.hole=1
      Object.assign(dol,hole,{lift:-1.02,afraid:true,still:{...hole,face:'player'}})
      facts.station=facts9(ops)
      game.emit('plunge',hole)
      game.emit('iceCrack',hole)
      ops.talk([N('서지 마! 엎드려! 넷이 서면 다 가!','Don’t stand! Get down! It won’t hold four of us!'),U('돌이 오빠!','Dol-i!'),N('…줄은 안 풀렸다. 매듭이 물었어.','…The rope’s held. Your knot’s got him.')],true)
      ops.save()
      return false
    }
    if(ops.sunk) return through(ops) && false
    if(facts.hole===1){
      // Standing up near the hole is the one thing nobody may do.
      const close=distance(p,hole)<5,low=p.crouch>.6
      const gone=tread(ops,dt,.55)
      if(close && !low) ops.strain=clamp(ops.strain+dt*.5,0,1)
      if(gone || ops.strain>=1 || distance(p,hole)<1.15){
        ops.strain=1
        return through(ops) && false
      }
      wait(ops,'namil',.7,46.6,'dol')
      him.pose='sleep'
      if(distance(old,point(1.1,43.3))>1 && !old.path?.length) goes(ops,'oldman',[[1.1,43.3]],2)
      const t=ops.elapsed('cold',dt)
      if(t>3 && !facts.way) ops.chat('there',[O('내 문을 쓰게.','Use my door.')])
      if(t>9) ops.chat('feet',[D('발에 감각이 없어요.','I can’t feel my feet.')])
      if(t>19) ops.chat('longer',[D('…따뜻해요.','…It’s warm now.'),N('저 소리 하면 안 돼. 빨리.','That’s bad. Hurry.')])
      if(!facts.way){
        ops.aim(close && !low?null:dol,'Dol-i',close && !low?'Lie down before it goes':'Get Dol-i out of the water',close && !low?'Hold C':'Haul on the rope, or push the old man’s door out to him')
        if(ops.offer('door',old,'Ask for his door',{reach:2.6,front:.35})){
          facts.way='door'
          facts.door=1
          ops.talk([O('밀어. 넓은 건 얼음이 받쳐 줘.','Push it out. The ice will carry something wide.')],true)
          game.emit('scrape',old)
          ops.save()
          return false
        }
        if(low && ops.offer('haul',hole,'Haul him in',{time:1.35,reach:ops.active?6.4:4.4,front:.3,height:.2,pull:true,hands:'pull'})) heave(ops)
        // Nobody drowns while the player makes up their mind.
        if(t>42){
          facts.way='haul'
          facts.late=1
          facts.heaves=3
          ops.talk([N('비켜! 내가 간다!','Out of the way! I’m going!')],true)
          out(ops)
        }
        return false
      }
      if(facts.way==='haul'){
        // Once the rope is in his hands he needs no arrow to it.
        ops.aim(ops.active||facts.heaves?null:dol,'Dol-i','Haul him in','Hold E and drag yourself back, then again')
        if(low && ops.offer('haul',hole,'Again',{time:1.35,reach:ops.active?6.4:4.8,front:.3,height:.2,pull:true,hands:'pull'})) heave(ops)
        if(facts.heaves>2) out(ops)
        return false
      }
      const at=point(edgeOf.x+(hole.x-.9-edgeOf.x)*(facts.slid??0),edgeOf.d+(hole.d-edgeOf.d)*(facts.slid??0))
      ops.aim(at,'Door',low?'Push the door out to him':'Lie down before it goes',low?'Hold E and crawl forward':'Hold C')
      if(!low) return false
      ops.offer('push',at,'Push the door',{time:30,reach:2.7,front:.3,height:.15,hands:'pull'})
      if(ops.active && ops.holding==='push'){
        facts.slid=Math.min(1,(facts.slid??0)+dt*(input.forward>0?.42:.16))
        if((ops.scraped=(ops.scraped??0)+dt)>.7){ops.scraped=0;game.emit('scrape',at)}
      }
      if(facts.slid>=1) out(ops)
      return false
    }
    // Out. What it cost is lying on the ice.
    ops.strain=0
    ops.flat=onIce(p) && p.crouch>.6
    ops.aim(dol,'Dol-i','Get him to the bank','')
    if(him.pose==='sleep') him.pose=null
    if(facts.way==='door' && facts.door===1 && ops.elapsed('sink',dt)>1.6){
      facts.door=2
      game.emit('plunge',hole)
      ops.save()
    }
    return play(ops,'out',dt,facts.way==='door'?[
      2.6,
      [D('할아버지, 문…','Your door, sir…'),O('괜찮다. 네가 나왔잖니.','Never mind the door. You got out.')]
    ]:[
      [N('안 풀렸네, 이 매듭.','It never slipped, that knot.'),J('아버지 매듭이에요.','It’s my father’s knot.')]
    ])
  },
  leave(ops){
    const {facts}=ops
    ops.game.deeds.add(facts.way==='door'?'doorGiven':'dolHauled')
    ops.flat=false
  },
  skip(ops){Object.assign(ops.facts,{hole:2,way:'haul'})}
}
function heave(ops){
  const {facts,game}=ops,dol=ops.who('dol')
  facts.way='haul'
  facts.heaves=(facts.heaves??0)+1
  dol.lift=[-1.02,-.72,-.36,0][Math.min(3,facts.heaves)]
  game.emit('scrape',dol)
  if(facts.heaves<3) ops.talk([[N('한 번 더!','Again!')],[N('나온다!','He’s coming!')]][facts.heaves-1],true)
}
function out(ops){
  const {facts,game}=ops,dol=ops.who('dol')
  facts.hole=2
  Object.assign(dol,{lift:0,still:null})
  goes(ops,'dol',facts.way==='door'?[[edgeOf.x,edgeOf.d],[2.1,46.6]]:[[2.3,46.4]],1.5)
  facts.time.sink=0
  game.emit('lower',dol)
  ops.save()
}

// ---- Seven: what a stone knows -------------------------------------------------
// From here it has always been luck, and it's his turn to go first. A stone
// rolled over good ice knocks. Over bad ice it sings, and then it's gone.
const purse=[
  {n:8,label:'Roll one of Sun-deok’s stones'},
  {n:6,label:'Roll a button',line:[O('돌은 다 썼네. 내 단추를 굴리게.','That’s all the stones. Roll my buttons.')]},
  {n:99,label:'Roll a coin',line:[N('동전 있어. 이거 굴려.','I’ve got some coins. Roll these.')]}
]
function roll(ops,dt){
  const {facts,p,game}=ops,stone=ops.stone
  if(stone){
    const step=Math.min(dt*(7.5-stone.run*.75),6.2-stone.run)
    stone.run+=step
    stone.x+=step*Math.sin(stone.yaw)
    stone.d+=step*Math.cos(stone.yaw)
    const t=onIce(stone)?thin(stone.x,stone.d):0,gone=t>.86
    if(stone.run>stone.next || gone){
      stone.next=stone.run+.72
      game.emit(t>.42?'tockHigh':'tockLow',stone)
    }
    if(!gone && stone.run<6.1 && ops.field.open(stone.x,stone.d,.05)) return
    if(gone) game.emit('drip',stone)
    facts.tossed.push([stone.fx,stone.fd,stone.x,stone.d,gone?0:1].map(n=>+n.toFixed(2)))
    ops.stone=null
    ops.save()
    return
  }
  const bag=purse[facts.bag]
  if(facts.stones<1){
    if(!quiet(ops)) return
    facts.bag++
    facts.stones=purse[facts.bag].n
    ops.talk(purse[facts.bag].line)
    return
  }
  const at=point(p.x+1.1*Math.sin(p.yaw),p.d+1.1*Math.cos(p.yaw))
  if(!ops.offer('roll',at,bag.label+(bag.n<99?' · '+facts.stones+' left':''),{front:.2,height:1.3})) return
  facts.stones--
  game.emit('cloth',p)
  ops.stone={x:at.x,d:at.d,fx:at.x,fd:at.d,yaw:p.yaw,run:0,next:.3}
}
const sounding={
  enter(ops){
    const {facts}=ops
    facts.station=facts9(ops)
    Object.assign(facts,{bag:0,stones:purse[0].n,tossed:[]})
    ops.who('namil').leg=0
  },
  resume(ops){
    ops.trail=null
    ops.strain=0
    ops.stone=null
  },
  update(ops,dt){
    const {facts,p,game}=ops,him=ops.who('namil'),dol=ops.who('dol'),wet=facts.way!=='door'
    if(ops.sunk || tread(ops,dt,1,.02)){
      if(!ops.sunk) facts.lost=(facts.lost??0)+1
      return through(ops) && false
    }
    mark(ops)
    if(wet && !facts.carried){
      ops.aim(dol,'Dol-i',undefined,'')
      if(!him.path?.length && distance(him,dol)>.9) goes(ops,'namil',[[dol.x-.6*Math.sin(dol.yaw),dol.d-.6*Math.cos(dol.yaw)]],2)
      if(distance(him,dol)>1 || !quiet(ops)) return false
      facts.carried=1
      game.emit('lift',dol)
      ops.save()
    }
    file(ops,dt)
    const told=play(ops,'luck',dt,[
      wet?[N('업혀.','Up you come.'),N('네가 앞에 서. 애 업으면 발밑이 안 보여.','You go in front. I can’t see my feet with him on.')]:
        [N('네가 앞에 서. 난 뒤를 볼게.','You go in front. I’ll watch the back.')],
      [J('길은 형이 알잖아요.','You’re the one who knows the way.'),N('…여기까지만 알아.','…Only as far as here.'),J('나머지는요?','And the rest?'),N('…운.','…Luck.')],
      1.4,
      [U('돌 있어요.','I’ve got stones.')],
      ()=>{facts.bagged=1},
      [N('굴려 봐. 좋은 얼음은 둔하게 울리고, 나쁜 얼음은 가늘게 울어.','Roll one. Good ice knocks. Bad ice sings.')]
    ])
    if(facts.bagged) roll(ops,dt)
    const lit=wet?'Get Dol-i to the lit house':'Get everybody to the lit house'
    ops.aim(farm,'Lit window',facts.bagged?lit:'Find a safe way over the last stretch',!facts.bagged?'':ops.strain>.2?'Step back the way you came':
      facts.tossed.length<3?'Roll a stone first · A dull knock is good ice':'')
    if(!told) return false
    if(ops.strain>.3) ops.chat('backup',[N('거긴 서 있지 마. 뒤로. 뒤로!','Don’t stop on that. Back. Back!')])
    // He can't lead, but he can worry out loud.
    if((facts.lost??0)>1 && quiet(ops) && ops.elapsed('guess',dt)>5.5){
      delete facts.time.guess
      const next=along(passed(p)+1),side=Math.sin(bearing(p,next)-p.yaw),ahead=Math.cos(bearing(p,next)-p.yaw)
      const sure=facts.guessed?'':' …아마.',also=facts.guessed?'':' …Probably.'
      facts.guessed=1
      ops.talk([side<-.35?N('왼쪽.'+sure,'Left.'+also):side>.35 || ahead<0?N('오른쪽.'+sure,'Right.'+also):N('곧장.'+sure,'Straight on.'+also)])
    }
    if(wet && p.d>50.4) ops.chat('awake2',[N('자지 마. 이름 대 봐.','Don’t go to sleep. What’s your name?'),D('이름은 됐다면서요.','You said no names.'),N('지금은 필요해.','I need one now.'),D('…돌이요.','…Dol-i.')])
    return p.d>shore.north+.9
  },
  leave(ops){
    ops.stone=null
    ops.flat=false
  },
  skip(ops){Object.assign(ops.facts,{station:way.length-1,tossed:[]})}
}

// ---- Eight: the other side ----------------------------------------------------
const spot=point(-1.4,72.4),sill=point(1.9,74.6)
const bank={
  enter(ops){
    const {facts}=ops,dol=ops.who('dol')
    facts.ashore=1
    ops.who('namil').leg=0
    goes(ops,'namil',[[spot.x-.9,spot.d+.2]],2)
    if(!facts.carried) goes(ops,'dol',[[spot.x,spot.d]],2)
    goes(ops,'oldman',[[1,71.4],[sill.x,sill.d+.8]],1.7)
  },
  resume(ops){ops.trail=null},
  update(ops,dt){
    const {facts,game}=ops,him=ops.who('namil'),dol=ops.who('dol')
    if(facts.carried){
      ops.aim(him,'Nam-il','Get Dol-i’s feet warm','')
      if(him.path?.length) return false
      facts.carried=0
      Object.assign(dol,{carriedBy:null,lift:0,pose:null})
      goes(ops,'dol',[[spot.x,spot.d]],1.4)
      game.emit('lower',dol)
      ops.save()
    }
    if(!dol.path?.length && !dol.still) wait(ops,'dol',spot.x,spot.d,'namil',{seated:true})
    if(!him.path?.length && !him.still) wait(ops,'namil',spot.x-.9,spot.d+.2,'dol')
    if(!ops.who('oldman').path?.length && !ops.who('oldman').still) wait(ops,'oldman',sill.x,sill.d+.8)
    if(!facts.dry){
      ops.aim(dol,'Dol-i','Get Dol-i’s feet warm','')
      if(!by(ops,spot,3.4) || !dol.still) return false
      const wet=facts.way!=='door',sock=facts.given
      if(!play(ops,'feet',dt,[
        ...wet && sock?[
          [N('신발 벗어.','Shoes off.')],
          ()=>{him.pose='tend';facts.given=3;game.emit('cloth',dol)},
          1.8,
          [J('젖는다면서요.','You said they’d get wet.'),N('…벌써 젖은 발이잖아.','…His feet already are.')]
        ]:wet?[
          [N('신발 벗어. …마른 거 가진 사람?','Shoes off. …Anybody got anything dry?'),U('내 거 줘요. 난 업혔으니까.','Give him mine. I’m being carried.')],
          ()=>{him.pose='tend';game.emit('cloth',dol)}
        ]:[
          [N('발은?','Feet?'),D('말랐어요.','Dry.')],
          ()=>{him.pose='tend';if(sock) facts.given=4;game.emit('cloth',him)},
          ...sock?[2,[N('…딱 맞네.','…They fit.')]]:[]
        ],
        1.6,
        // He has carried hundreds of people over. He can't have looked at them all.
        [N('돌이야. 누구 찾아가?','Dol-i. Who’s waiting for you?'),D('…아버지요. 봄에 나갔는데 안 와요.','…Father. He went out in the spring and he hasn’t come back.')],
        1.4,
        [N('…키 작고, 말 없고?','…Short? Doesn’t say much?'),D('네!','Yes!'),N('봤어. 내가 건네줬어.','I’ve seen him. I took him over.'),D('제 얘기 했어요?','Did he talk about me?')],
        1.3,
        [has(ops,'kite')?N('…연을 잘 띄운다던데.','…He said you’re good with a kite.'):N('…밥을 잘 먹는다던데.','…He said you’re a good eater.'),D('…네. 잘해요.','…I am. I’m good at it.')],
        ()=>{facts.told=1},
        1.2
      ])) return false
      facts.dry=1
      him.pose=null
      if(facts.given===3) game.deeds.add('socksGiven')
      ops.save()
    }
    if(!facts.swept){
      const kept=facts.way!=='door'
      ops.aim(sill,'Old man','Get the others together','')
      if(kept && by(ops,sill,9) && !facts.standing){
        facts.standing=1
        game.emit('wood',sill)
      }
      if(!kept) facts.standing=2
      if(!by(ops,sill,3.6) || !quiet(ops)) return false
      facts.swept=1
      ops.talk([kept?O('이만한 집을 다시 지을 걸세. 문은 있으니까.','I’ll build a house this size again. I have the door for it.'):
        O('이만한 집을 다시 지을 걸세. 문은 나중에 달고.','I’ll build a house this size again. The door can wait.')])
      ops.save()
    }
    return quiet(ops)
  },
  skip(ops){Object.assign(ops.facts,{ashore:1,dry:1,swept:1,standing:1})}
}

// ---- Nine: somebody else has a cart -------------------------------------------
const scratch=point(.3,76.8)
const parting={
  enter(ops){
    const {facts}=ops
    facts.back=0
    Object.assign(ops.who('sundeok'),{hidden:false,carriedBy:null,...ops.field.nearest(ops.p.x-.8*Math.sin(ops.p.yaw),ops.p.d-.8*Math.cos(ops.p.yaw))})
    ops.game.emit('lower',ops.p)
    goes(ops,'sundeok',[[scratch.x-1,scratch.d-.2]],1.9)
    goes(ops,'dol',[[scratch.x+.1,scratch.d+.7]],2)
    goes(ops,'namil',[[2.4,78.6]],1.8)
  },
  update(ops,dt){
    const {facts,p,game}=ops,dol=ops.who('dol'),him=ops.who('namil')
    for(const [id,at] of [['dol',scratch],['sundeok',scratch],['namil','player']]) if(!ops.who(id).path?.length && !ops.who(id).still && !ops.who(id).leaving) wait(ops,id,ops.who(id).x,ops.who(id).d,at)
    if(!facts.home){
      ops.aim(dol,'Dol-i','Say goodbye to Dol-i and Sun-deok','')
      if(!by(ops,scratch,3.3)) return false
      if(!play(ops,'name',dt,[
        ()=>{dol.pose='write'},
        2.4,
        ()=>{facts.written=1},
        [has(ops,'lesson')?U('선생님이 가르쳐 준 글자다.','Those are the letters Teacher showed us.'):U('그게 이름이야?','Is that your name?'),D('아버지가 지나가면 보이게.','So Father sees it if he comes past.')],
        [has(ops,'kite')?D('아버지 또 보면, 연은 묶어 놓고 왔다고 해 줘요.','If you see Father again, tell him I left the kite tied up.'):
          D('아버지 또 보면, 저 밥 잘 먹는다고 해 줘요.','If you see Father again, tell him I’m eating.'),N('…그래.','…All right.')],
        1.4,
        ...facts.bag===0 && facts.stones>0?[[U('제일 예쁜 건 남았어요. 오빠 가져요.','I’ve still got the prettiest one. You have it.')],
          ()=>{done(ops,'lastStone')}]:
          [[U('돌 여덟 개. 갚아야 돼요.','Eight stones. You have to pay me back.'),J('…예쁜 걸로 갚을게.','…I will. Pretty ones.')],()=>{done(ops,'stonesOwed')}],
        [O('가자. 누이가 불을 켜 놨다.','Come on. My sister’s left a light on.')]
      ])) return false
      dol.pose=null
      facts.home=1
      const go=(id,path,pace)=>{goes(ops,id,path,pace);ops.who(id).leaving=true}
      if(facts.way!=='door') facts.standing=0
      go('oldman',[[-6,83],[farm.x+1,farm.d]],1.5)
      go('dol',[[-5,82],[farm.x+1.4,farm.d-.7]],1.6)
      go('sundeok',[[-4.4,81.4],[farm.x+2.2,farm.d-.4]],1.6)
      ops.save()
    }
    ops.aim(ops.cart,'Ox cart',facts.named?'Take the cart to the independence army':'Go to the cart','')
    const small=ops.who('sundeok')
    if(ops.elapsed('off',dt)>2.4) ops.once('won',[U('오빠! 우리가 이겼어요?','Did we win?'),J('…응!','…Yes!')])
    if(!small.hidden && !small.path) small.still??={face:'player'}
    if(!by(ops,him,3.4) && !facts.named && p.d<79) return false
    if(!facts.named && !play(ops,'named',dt,[
      [J('아까 그 사람, 정말 봤어요?','That man. Did you really see him?'),N('키 작고 말 없는 사람이야 많지.','There’s no shortage of short, quiet men.')],
      2,
      [N('저 수레를 타. 산속 독립군한테 쌀을 나르는 수레야.','Take that cart. It brings rice to the independence army in the hills.'),
        N('대장한테 네 이름을 말해. 나도 곧 따라갈게.','Tell their leader your name. I’ll come up soon.')],
      ()=>{goes(ops,'namil',[[4.6,81.4],[7,82.2]],2)}
    ])) return false
    if(!facts.named){
      facts.named=1
      ops.save()
    }
    if(by(ops,cartAt,7.5)) ops.once('ox',[M('남일이가 보냈지? 춥다. 어서 타.','Nam-il sent you, didn’t he? You’re frozen. Climb on.')])
    if(!quiet(ops)) return false
    return ops.offer('ride',ops.cart,'Climb on',{reach:2.7,front:.1,height:.9})
  }
}

// A boy on somebody's back is wherever that back is.
function ride(ops,dt){
  const dol=ops.who('dol'),him=ops.who('namil')
  if(!ops.facts.carried || !dol || !him) return
  const k=1-Math.exp(-dt*7),x=him.x-.24*Math.sin(him.yaw),d=him.d-.24*Math.cos(him.yaw)
  Object.assign(dol,{carriedBy:true,still:null,path:null,pose:'hold',yaw:him.yaw,x:dol.x+(x-dol.x)*k,d:dol.d+(d-dol.d)*k,lift:(dol.lift??0)+(.46-(dol.lift??0))*k})
}

export const river={
  version:2,sight:0,shout:0,shotRange:50,
  voices:{'Nam-il':'namil','Old man':'oldman','Dol-i':'dol','Sun-deok':'sundeok','Man-su':'mansu','Deok-jae':'deokjae',Soldier:'lamp',Corporal:'mate'},
  light:null,
  steer(ops,input){
    // One child on his back, one rope round his waist, and nothing to grip.
    const {facts,p}=ops
    if(!facts.back) return input
    return {...input,run:false,jump:false,pace:(input.pace??1)*(onIce(p)?(ops.pool?.42:.46):.72)}
  },
  always(ops,dt){
    const {facts,p}=ops,small=ops.who('sundeok')
    ops.hands=facts.back?'carry':null
    if(!onIce(p)) ops.flat=false
    // Her voice comes from just behind his ear.
    ride(ops,dt)
    if(!facts.back || !small) return
    const x=p.x-.25*Math.sin(p.yaw),d=p.d-.25*Math.cos(p.yaw)
    if(small.hidden) return Object.assign(small,{x,d})
    // Round behind him and up. Only then is she a voice and two sleeves.
    const k=1-Math.exp(-dt*9)
    Object.assign(small,{still:null,path:null,carriedBy:true,x:small.x+(x-small.x)*k,d:small.d+(d-small.d)*k})
    if(distance(small,point(x,d))<.12) small.hidden=true
  },
  cast(ops,saved){
    ops.game.kind=''
    // Where they wait at the start is only true at the start.
    const person=(id,role,x,d,{still,...props})=>ops.cast(id,role,x,d,{side:0,guided:true,fixed:true,watch:false,...props,...still && !(saved && 'namil oldman dol sundeok'.includes(id)) && {still}})
    person('namil','ally',-8.7,10.4,{name:'Nam-il',seed:13,vital:true,still:{x:-8.7,d:10.4,yaw:2.6}})
    person('oldman','man',-10.5,10.5,{seed:141,elder:true,still:{x:-10.5,d:10.5,yaw:1.2}})
    person('dol','child',-9.6,11.1,{seed:12,still:{x:-9.6,d:11.1,yaw:2.2}})
    person('sundeok','child',-10.4,11.6,{seed:23,small:true,still:{x:-10.4,d:11.6,yaw:2}})
    person('lamp','enemy',-41,8,{seed:3,staged:true,calm:true,lantern:true,side:-1,yaw:1.4,name:'Soldier'})
    person('mate','enemy',-42.6,7.2,{seed:5,staged:true,calm:true,side:-1,yaw:1.4,name:'Soldier'})
    person('mansu','ally',cartAt.x+4.2,cartAt.d+.9,{name:'Man-su',seed:11,still:{x:cartAt.x+4.2,d:cartAt.d+.9,yaw:-1.9}})
    person('deokjae','ally',cartAt.x-1.2,cartAt.d+1.5,{name:'Deok-jae',seed:12,still:{x:cartAt.x-1.2,d:cartAt.d+1.5,yaw:-2.6}})
    if(!ops.cart) ops.hitch({...cartAt,yaw:Math.PI/2,load:'straw'})
  },
  beats:{reeds,pay,rope,cross,lamp,fallen,sounding,bank,parting}
}

// Written on the cart, with cold hands, by somebody who was told no names.
setPage(9,({known})=>[['남일','here'],['돌이','here'],['순덕','here'],['문',known.has('doorGiven')?'gone':'here']])
