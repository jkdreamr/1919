import {arrive} from './arrivals.js'
import {bearing,clamp,distance,point} from './field.js'
import {crawlSpace,places,river} from './settlement.js'
import {raise} from './sentries.js'
import {Lesson} from './lesson.js'
import {carry,deed,has,idle,names,only,rest,say,unload,walk,went,within} from './willowCast.js'

// The river half of the last chapter. One rope, one family at a time, and
// then the only time in the game that he turns round and goes back.
const {J,S,N,K,M,O,R,B,W,Y,A,P,Q,C,H,V,G}=say
const {ford:shallows,north,bank}=places
const hill=point(0,175)

// --- Getting them over -------------------------------------------------------
const parties={
  pupils:{who:['teacher','geumsun','buni','bonggu'],label:'the schoolmaster and the pupils',pace:2.1,wait:[-5.6,139.6]},
  yuns:{who:['makmother','granny','makdong'],label:'the Yuns',pace:1.45,wait:[5.4,140.6]},
  rice:{who:['bokrye','millgirl','miller'],label:'Bok-rye and the rice',pace:1.8,wait:[-2.2,140.6]},
  last:{who:['bereaved','child'],label:'Sun-a’s mother',pace:2.1,wait:[1.6,141.2]}
}
const members=(ops,id)=>parties[id].who.map(name=>ops.who(name)).filter(a=>a?.hp && !a.hidden && !(a.lift<-1))
const across=(ops,id)=>ops.facts.over?.[id]==='over'
const riverside={
  mentor:[-4.3,134.3],namil:[4.6,134.3],deokjae:[-8.4,134.3],mansu:[8,134.4],scout:[12,134.4]
}
function post(ops){
  for(const [name,[x,d]] of Object.entries(riverside)){
    const a=ops.who(name)
    if(!a?.hp) continue
    a.still=null
    if(name==='mansu') Object.assign(a,{side:1,armed:true})
    ops.stay(a,x,d,Math.PI)
  }
}
const ford={
  enter(ops){
    const {facts,game}=ops
    facts.over={pupils:'waiting',yuns:'waiting',rice:'waiting',last:'waiting'}
    game.kind='long'
    game.ammo.long=6
    // They walk down behind him. The slow ones are already in front.
    for(const [id,{who,wait}] of Object.entries(parties)) who.forEach((name,i)=>{
      const a=ops.who(name)
      if(!a?.hp || a.lift<-1) return
      ops.leave(name)
      const [x,d]=[wait[0]+(i%2)*.9,wait[1]+(i>>1)*.9]
      ops.send(a,[[1.2*Math.sign(wait[0]||1),131],[wait[0]*.4,136],[x,d]],id==='yuns'?1.9:2.5)
    })
    walk(ops,'okbun',[[1,131],[-2.6,141.6]],3.2)
    for(const name of ['mentor','deokjae']) if(ops.who(name)) ops.release(ops.who(name))
  },
  resume(ops){
    const {facts}=ops
    if(facts.dugout) for(const name of ['miller','millgirl']) ops.who(name).lift=0
    if(facts.held) post(ops)
  },
  update(ops,dt){
    const {facts,p,game}=ops
    if(!facts.held){
      dugout(ops,dt)
      ops.aim(bank,'The ford','Bring them down to the river',deed(ops,'notebookTaken') && !facts.dugout?'The dugout is behind the mill, on the left':'')
      if(!within(ops,bank,6)) return false
      facts.held=1
      post(ops)
      const rifle=has(ops,'deokjae')?[K('여기요. 한 발도 안 쐈어요.','Here. Not one shot.'),K('세 번 참았어요.','I didn’t three times.')]:[S('받아라. 이제 손이 비었구나.','Here. You’ve got your hands back.')]
      ops.talk([...rifle,...crew(ops),
        ...has(ops,'namil')?[N('줄은 하나야. 한 번에 한 집씩.','There’s one rope. One family at a time.')]:[S('줄은 하나다. 한 번에 한 집씩.','There’s one rope. One family at a time.')],
        S('누구부터 보낼지는 네가 정해라.','You say who goes first.')])
      ops.save()
      return false
    }
    const order=['pupils','yuns','rice','last'],{over}=facts
    const waiting=order.filter(id=>over[id]==='waiting'),going=order.find(id=>over[id]==='going')
    const done=order.filter(id=>over[id]==='over').length
    if(!going && waiting.length){
      const free=waiting.filter(id=>id!=='last' || waiting.length===1)
      const t=ops.elapsed('choose'+done,dt)
      const lead=parties[free[0]].who.map(name=>ops.who(name)).find(a=>a?.hp)
      ops.aim(done?null:lead,done?'':'Who goes first','Choose who crosses next',free.map(id=>parties[id].label).join('  ·  '))
      for(const id of free){
        const a=members(ops,id)[0]
        if(a && ops.offer('send-'+id,a,'Send '+parties[id].label,{reach:2.5,height:.9})) start(ops,id)
      }
      // Nobody stands at the edge waiting for permission for long.
      if(!Object.values(over).includes('going') && t>(done?7:26) && idle(ops)){
        start(ops,free[0])
        ops.talk([S('다음! 가요!','Next! Go!')])
      }
      if(p.crouch>2) return false
    }
    if(going){
      const crossing=members(ops,going)
      ops.aim(ops.standing().some(a=>!a.calm)?null:crossing[0],'','Keep the soldiers off the bank until '+parties[going].label+' '+(going==='last'?'is':'are')+' over',
        facts.stuck?'They can’t move while the soldiers can see them':done+' of 4 across')
      wade(ops,going,dt)
    }
    waves(ops,dt)
    if(done<4) return false
    if(!facts.broken){
      facts.broken=1
      for(const unit of ['road','fields','mill','last']) ops.breakOff(unit,point(unit==='fields'?46:unit==='mill'?-46:0,unit==='road'||unit==='last'?58:104))
      ops.talk([S('다 건넜다. 너희도 가라.','They’re over. You go too.'),S('문은 내가 닫고 가마.','I’ll get the door.')],true)
      for(const name of ['namil','deokjae','mansu','scout','okbun']) if(ops.who(name)?.hp){
        ops.release(ops.who(name))
        walk(ops,name,[[0,141],[0,159],[{namil:4.4,deokjae:2.6,mansu:5.8,scout:7,okbun:-6}[name],167]],3,{errand:true})
      }
      ops.save()
    }
    ops.aim(north,'The far bank','Cross','')
    if(p.d>152 && !facts.lastman){
      facts.lastman=1
      ops.release(ops.who('mentor'))
      walk(ops,'mentor',[[0,141],[0,159],[-1.6,165]],3.2,{errand:true})
    }
    return p.d>160
  },
  leave(ops){
    if(ops.facts.walkedOver) return
  },
  skip(ops){
    const {facts}=ops
    Object.assign(facts,{held:1,broken:1,over:{pupils:'over',yuns:'over',rice:'over',last:'over'},slipped:1})
    for(const id of Object.keys(parties)) members(ops,id).forEach((a,i)=>Object.assign(a,{x:parties[id].wait[0]+i,d:166+i,still:null,path:null}))
    for(const name of [...Object.keys(riverside),'okbun']) if(ops.who(name)?.hp) Object.assign(ops.who(name),{x:riverside[name]?.[0]*.6||3,d:168,still:null,guardPoint:null})
    gone(ops)
  }
}
function crew(ops){
  if(!has(ops,'mansu')) return []
  const {deokJae}=went(ops)
  if(deokJae!=='home' && ops.game.raid) return [M('여보. 덕재는…','Love. Deok-jae…'),R('알아. 건너가서 울자.','I know. We’ll cry on the other side.')]
  return [M('수레 부서졌지, 소 뺏겼지. 그래도 마누라는 남았네.','Cart’s smashed. Ox is gone. Still got the wife.'),R('왜 마누라가 맨 끝이야?','Why does the wife come last?')]
}
// Tomorrow's page said there were two people here.
function dugout(ops,dt){
  const {facts,game}=ops,at=places.dugout
  if(!deed(ops,'notebookTaken')) return
  if(!facts.dugout){
    if(ops.offer('dugout',at,'Knock on the boards',{time:.9,reach:2.6,height:.4,hands:'answer'})){
      facts.dugout=1
      facts.climb=0
      game.emit('knock',at)
      ops.talk([J('장도식 씨. 장연이.','Jang Do-sik. Jang Yeon-i.'),V('…우리 이름을 어떻게 아시오?','…How do you know our names?'),J('어디 적혀 있었어요. 이제 나오세요.','They were written down somewhere. You can come out now.')])
      ops.save()
    }
    return
  }
  if(facts.climb<1){
    facts.climb=Math.min(1,facts.climb+dt/1.8)
    for(const [i,name] of ['millgirl','miller'].entries()) ops.who(name).lift=-1.8*(1-clamp(facts.climb*1.4-i*.4,0,1))
    if(facts.climb===1) for(const [i,name] of ['millgirl','miller'].entries()) walk(ops,name,[[-13.5,128+i],[-3.6,130.8+i*.4],[-1.4,135],[parties.rice.wait[0]-1-i,parties.rice.wait[1]]],2.4)
  }
}
function start(ops,id){
  const {facts}=ops
  facts.over[id]='going'
  facts.turns=(facts.turns??0)+1
  facts.stuck=0
  for(const a of members(ops,id)) Object.assign(a,{still:null,path:null,leg:0})
  if(id==='last') facts.time.last=0
  ops.save()
}
// The way over: into the shallows, along the rope, up the far side.
const trail=[[-.6,141.8],[-1.3,148],[-1.3,153],[-.6,159]]
const exposed=(ops,a)=>ops.enemies.filter(b=>!b.calm && distance(a,b)<44 && !(b.mind?.pressure>.5) && ops.field.visible(b,a,1.5,1.05)).length
const landing=(id,i)=>[parties[id].wait[0]*1.2+(i%2)*1.2,166+(i>>1)*1.2]
function wade(ops,id,dt){
  const {facts,game,clock}=ops,list=members(ops,id),{pace}=parties[id]
  const seen=list.some(a=>a.d>136 && a.d<158 && exposed(ops,a)>1)
  // Two rifles with a clear view are enough to stop a family in the water.
  if(seen && !(facts.dash>clock)){
    if(!facts.stuck) ops.chat('stuck'+id,[W('엎드려! 줄 놓지 마!','Get down! Don’t let go of the rope!')])
    facts.stuck=1
    if(ops.elapsed('stuck'+id,dt)>6+(facts.pins??0)*2){
      facts.pins=(facts.pins??0)+1
      facts.time['stuck'+id]=0
      facts.dash=clock+4
      // Left out there too long, somebody pays for it.
      const hurt=list.find(a=>a.role!=='child')
      if(facts.pins>1 && hurt && !facts.hurt){
        facts.hurt=hurt.key
        hurt.wound=1
        game.emit('hit',hurt)
        ops.talk([J('팔이에요! 계속 가요!','It’s the arm! Keep going!')],true)
      }
    }
  }else if(!seen) facts.stuck=0
  const held=facts.stuck && !(facts.dash>clock)
  let ahead=null
  for(const [i,a] of list.entries()){
    if(held && a.leg<trail.length){
      a.duckUntil=clock+.3
      a.walk=0
    }else if(!ahead || distance(a,ahead)>1.15 || a.d>ahead.d){
      if(a.leg>=trail.length) continue
      const goal=point(...trail[a.leg])
      if(a.leg===0 && !game.field.visible(a,goal,.25,.25,.3)) game.walk(a,goal,pace*1.2,dt)
      else game.walk(a,goal,pace*(a.d>river.south && a.d<river.north?.86:1.25),dt)
      if(distance(a,goal)<.55 && ++a.leg===trail.length) ops.send(a,[landing(id,i)],3)
    }
    ahead=a
  }
  // Near the far side somebody lets go of a hand.
  if(id==='last' && !facts.slipped) slip(ops,dt)
  if(!list.every(a=>a.leg>=trail.length || a.key==='child')) return
  facts.over[id]='over'
  facts.stuck=0
  if(id==='yuns') ops.talk([Y('아이고, 버선 다 젖었네.','Oh, now my socks are soaked.')])
  if(id==='pupils') ops.talk([P('선생님! 우리 건넜어요!','Teacher! We did cross!'),A('‘건넜습니다.’','“We have crossed.”')])
  if(id==='rice') ops.talk([R('쌀 안 젖었어!','The rice is dry!')])
  ops.save()
}
// She never crosses. While everyone looks south, she goes along the bank.
function slip(ops,dt){
  const {facts,p}=ops,girl=ops.who('child')
  if(ops.elapsed('last',dt)<.2) return
  facts.slipped=1
  Object.assign(girl,{leg:0,still:null})
  // Behind the bank to the mill, and home by the fields.
  walk(ops,'child',[[-9.6,140.4],[-18.6,137],[-20,128],[-19.6,96],[-17,64]],2.9)
}
function gone(ops){
  const girl=ops.who('child')
  Object.assign(girl,{hidden:true,path:null,still:null,x:places.hollow.x-1.4,d:places.hollow.d+1.6})
}
const strength={story:.62,resistance:1,veteran:1.2}
function column(ops,unit,n,from,way,officer){
  const count=Math.max(2,Math.round(n*(strength[ops.game.difficulty]??1)))
  const wanted=Array.from({length:count},(_,i)=>point(from[0]+(i%3-1)*1.5,from[1]-Math.floor(i/3)*1.8))
  const men=ops.section(unit,arrive(ops.game,wanted,{min:38}).map(({x,d})=>[x,d,0]),{officer:officer?0:undefined})
  for(const [i,a] of men.entries()){
    ops.send(a,way.map(([x,d])=>[x+(i%3-1)*1.7,d-Math.floor(i/3)*1.5]),3.5,{errand:true})
    a.cooldown=2.4+i*.3
    // Keep them near the ford. This is about the river, not about the hills.
    a.rally=point(way.at(-1)[0],way.at(-1)[1])
  }
  ops.game.emit('signal',men[0])
  return men
}
function waves(ops,dt){
  const {facts,p}=ops,turns=facts.turns??0
  const since=ops.elapsed('battle',facts.held?dt:0)
  const sent=facts.columns??={}
  const due=(id,ready)=>!sent[id] && ready && (sent[id]=1)
  if(due('road',turns>0 && since>8 || since>30)){
    column(ops,'road',6,[0,84],[[0,99],[.4,112]])
    ops.talk([S('길 쪽이다!','On the road!')],true)
  }
  const left=unit=>ops.standing(unit).length
  if(due('fields',turns>1 && (ops.elapsed('t2',dt)>7))){
    column(ops,'fields',5,[36,104],[[24,110],[15,119]])
    ops.talk([has(ops,'namil')?N('동쪽 밭! 돌아온다!','East field! They’re coming round!'):S('동쪽 밭이다!','The east field!')],true)
  }
  if(due('mill',turns>2 && (ops.elapsed('t3',dt)>7))){
    column(ops,'mill',5,[-34,104],[[-22,112],[-14.5,118]])
    ops.talk([has(ops,'mansu')?M('방앗간 쪽! 내 수레 또 맞네!','By the mill! There goes my cart again!'):S('방앗간 쪽!','By the mill!')],true)
  }
  if(due('last',turns>3 && ops.elapsed('t4',dt)>3)){
    column(ops,'last',6,[1,82],[[-1,97],[0,110]],true)
    ops.talk([S('마지막이다. 조금만 버텨라.','This is the last family. Just a little longer.')],true)
  }
  // A section that has lost most of its men doesn't come on again.
  for(const unit of ['road','fields','mill','last']){
    if(!sent[unit] || facts['ran'+unit]) continue
    const all=ops.every(unit).length
    if(left(unit) && left(unit)<=Math.floor(all*.34)){
      facts['ran'+unit]=1
      ops.breakOff(unit,point(unit==='fields'?46:unit==='mill'?-46:0,unit==='road'||unit==='last'?58:104))
    }
  }
}

// --- One short ----------------------------------------------------------------
const roll=ops=>['bonggu','geumsun','buni','teacher','makdong','makmother','granny','bokrye','millgirl','miller','okbun','bereaved'].filter(name=>{
  const a=ops.who(name)
  return a?.hp && !a.hidden && !(a.lift<-1) && a.x>-12
})
const spots=[[-5.2,167.2],[-4.1,168.1],[-2.9,168.8],[-1.6,169.2],[-.3,169.4],[1,169.2],[2.3,168.7],[3.4,168],[4.4,167.1],[5.2,166],[-6,166.1],[5.6,164.7]]
const numbers=[['하나','One'],['둘','Two'],['셋','Three'],['넷','Four'],['다섯','Five'],['여섯','Six'],['일곱','Seven'],['여덟','Eight'],['아홉','Nine'],['열','Ten'],
  ['열하나','Eleven'],['열둘','Twelve'],['열셋','Thirteen'],['열넷','Fourteen'],['열다섯','Fifteen']]
const count={
  enter(ops){
    const {facts,game}=ops
    // It took until dark to get everybody over.
    facts.dusk=1
    game.dusk=true
    game.duskAt=game.clock
    facts.counted=[]
    gone(ops)
    for(const a of ops.people) if(a.side<0 && a.hp) Object.assign(a,{hidden:true,fled:true,side:0,post:true,path:null})
    const list=roll(ops)
    list.forEach((name,i)=>rest(ops,name,...spots[i%spots.length],{face:point(0,163.6)}))
    const crew=['namil','deokjae','mansu','scout'].filter(name=>has(ops,name))
    crew.forEach((name,i)=>rest(ops,name,[7,7.8,8.4,9][i],[162.6,164,165.6,167][i],{face:point(0,163.6),seated:name==='mansu'}))
    const him=ops.who('mentor')
    ops.release(him)
    him.staged=true
    walk(ops,'mentor',[[0,159],[-1.4,164.2]],3)
  },
  resume(ops){
    ops.game.dusk=true
    if(ops.facts.gaveBook) ops.game.held='roster'
  },
  update(ops,dt){
    const {facts,p,game}=ops,him=ops.who('mentor'),list=roll(ops)
    const missing=numbers[list.length-1]
    if(!facts.told){
      ops.aim(him,'Seong-ho','Let him count','')
      if(him.path) return false
      him.still={x:him.x,d:him.d,face:point(0,169)}
      if(ops.elapsed('arrive',dt)<1.5) return false
      facts.told=1
      ops.talk([S('하나, 둘, 셋…','One, two, three…'),
        S('…'+missing[0]+'. 하나가 빈다.','…'+missing[1]+'. We’re one short.'),
        H('손을 잡고 있었는데… 자꾸 저쪽만 봤어요.','I had her by the hand… She kept looking back over there.'),
        R('엄마가 거기서 기다리랬나 봐.','Her mother must have told her to wait there.')])
      return false
    }
    if(!facts.gaveBook){
      ops.aim(him,'Seong-ho','Hear him out','')
      if(!idle(ops)) return false
      if(ops.once('book',[S('이거 들고 있어라.','Hold on to this.'),S('글씨는 네가 낫다.','You have the better hand.'),J('제가 갈게요.','I’ll go.'),
        S('너는 다시 세라. 다시 세면 맞을 때도 있다.','You count again. Sometimes it comes right the second time.')])) return false
      facts.gaveBook=1
      game.held='roster'
      game.emit('paper')
      him.still=null
      walk(ops,'mentor',[[-.8,159],[-1,142],[-10,140],[-18.4,136],[-20,120],[-19,88],[-18,60]],3.6)
      ops.save()
      return false
    }
    // Look at each of them. Say who it is.
    const left=list.filter(name=>!facts.counted.includes(name))
    const looked=left.map(name=>ops.who(name)).filter(a=>distance(a,p)<7.5)
      .map(a=>({a,off:Math.abs(Math.atan2(Math.sin(bearing(p,a)-p.yaw),Math.cos(bearing(p,a)-p.yaw)))})).sort((a,b)=>a.off-b.off)[0]
    if(left.length){
      ops.aim(looked?null:ops.who(left[0]),'','Count them again. Look at each face',facts.counted.length+' written down')
      if(looked && looked.off<.13 && idle(ops)){
        const name=looked.a.key,n=facts.counted.push(name)
        const [ko,en]=numbers[n-1]
        const [nameKo,nameEn]=names[name]
        const own={granny:[Y('조말순. 적어.','Jo Mal-sun. Write it down.')],bereaved:[H('…순아도 적어 주세요.','…Write Sun-a down too.'),J('네.','I will.')],
          bonggu:[P('저 아까 했는데요.','You did me already.'),J('다시 하는 거야.','We’re doing it again.')]}[name]??[]
        ops.talk([J(nameKo+'. '+ko+'.',nameEn+'. '+en+'.'),...own])
        looked.a.still={...looked.a.still,face:'player'}
      }
      if(facts.counted.length>=3 && ops.once('far')) game.emit('shot',point(-14,96))
      return false
    }
    if(!idle(ops)) return false
    if(!facts.roof){
      facts.roof=1
      game.emit('blast',point(-10,60))
      for(const fire of ops.field.flames?.store??[]) fire.lit=true
      // Whoever he found on the way is walking out of the smoke.
      if(!deed(ops,'notebookTaken')){
        const man=ops.who('miller')
        Object.assign(man,{lift:0,wound:1,x:-13.4,d:138.6,still:null})
        walk(ops,'miller',[[-3,141.6],[-1.3,148],[-1,158.6],[.4,163]],2.6)
      }
      ops.save()
    }
    if(!deed(ops,'notebookTaken')){
      const man=ops.who('miller')
      ops.aim(man,'','Somebody is in the water','')
      if(man.d<157 && man.path) return false
      if(ops.once('miller',[V('날 업고 나오셨어요. 그러곤 다시 들어가셨어요.','He carried me out. Then he went back in.'),V('지붕이 무너졌어요.','The roof came down.')])) return false
    }else if(ops.once('fell',[only(ops,'namil',N('…지붕 내려앉는 소리다.','…That was a roof.'))[0]??O('…지붕 내려앉는 소리야.','…That was a roof.')])) return false
    if(!idle(ops)) return false
    // He knows. So does the player.
    const teacher=ops.who('teacher')
    ops.aim(teacher,'The schoolmaster','Give somebody the book','')
    if(ops.offer('give',teacher,'Give him the roster',{reach:2.5,hands:'papers'})){
      facts.gone=1
      game.held=null
      game.kind='long'
      game.ammo={long:6,short:9}
      ops.talk([J('이어서 세 주세요. 두 자리 비워 놓고요.','Carry on for me. Leave two places.'),A('돌아와서 직접 쓰시오.','Come back and write them yourself.')])
      return true
    }
    return false
  },
  skip(ops){
    Object.assign(ops.facts,{dusk:1,gaveBook:1,roof:1,gone:1})
    ops.facts.counted=roll(ops)
    ops.game.dusk=true
    for(const fire of ops.field.flames?.store??[]) fire.lit=true
    ops.game.kind='long'
  }
}

// --- Back in --------------------------------------------------------------------
// The road is watched. The mill path and the fields behind the houses are not,
// or not by as many.
const watchers=[
  {at:[1.2,113],round:[[1.2,113,Math.PI,6],[-3.4,117,-.8,4]],lantern:true},
  {at:[-1.4,111.6],round:[[-1.4,111.6,0,9]]},
  {at:[-9.6,96],round:[[-9.6,96,-1.4,3],[-16.4,100,-1.2,4],[-9,104,0,3]],lantern:true},
  {at:[-4,79],round:[[-4,79,-1.6,4],[-14,79.6,-1.2,4]],lantern:true},
  {at:[4.4,71],round:[[4.4,71,-1.2,8]]},
  {at:[-7.4,61.4],round:[[-7.4,61.4,-2,4],[-16.8,61,0,4],[-12,62.6,1.6,2]],lantern:true},
  {at:[-3.6,48],round:[[-3.6,48,-1.5,5],[-4.4,56,0,3]]}
]
const store=places.hollow,mouth=places.crawl
const back={
  enter(ops){
    const spots=arrive(ops.game,watchers.map(({at})=>point(...at)),{min:40})
    watchers.forEach(({round,lantern},i)=>{
      const [a]=ops.section('night',[[spots[i].x,spots[i].d,Math.PI]],{calm:true})
      Object.assign(a,{key:'night'+i,lantern:!!lantern,pace:1.7,round:round.map(([x,d,yaw,wait])=>({x,d,yaw,wait}))})
      ops.game.tags[a.key]=a
    })
    // He got as far as the hatch before the roof came down on it.
    Object.assign(ops.who('mentor'),{hidden:false,path:null,staged:true,x:mouth.x,d:46.6,yaw:Math.PI,still:null,duck:.9})
    Object.assign(ops.who('child'),{hidden:false,still:{x:-12.5,d:52.6,yaw:2.4,seated:true},x:-12.5,d:52.6})
    ops.talk([...only(ops,'namil',N('야! 너까지 가면 줄은 누가 잡아!','Hey! And who’s going to hold the rope?'),J('형이요.','You are.'))])
    ops.facts.taps=0
  },
  resume(ops){
    ops.stealth=true
    ops.game.dusk=true
    ops.game.held=null
    hold(ops)
  },
  update(ops,dt){
    const {facts,p,game}=ops,gap=distance(p,store)
    const loud=ops.tension
    hold(ops)
    ops.aim(p.d>139 && p.x>-12?point(-15.6,138.2):p.d>120?point(-19.4,118):gap>16?point(-17.4,63):mouth,p.d>120?'The mill path':'The grain store','Go back for them',
      loud?'They know somebody is here':p.d>150?'':'The road is watched. Lanterns see a long way, and see badly past their own light')
    // Two taps. He taught her that.
    if(gap<44){
      const t=ops.elapsed('taps',dt)
      if(t>5.5){
        facts.time.taps=0
        facts.taps++
        game.emit('knock',store)
        if(p.speed<1.5 || facts.taps%2) ops.notice(gap<20?'Two taps, under the store':'Two taps, somewhere ahead')
      }
      if(facts.taps===2) ops.chat('hear',J('…여기 있어. 나도 여기 있어.','…I’m here. I’m here too.'))
    }
    return gap<8.4 && p.d<48.5 || distance(p,mouth)<2.6
  },
  skip(ops){
    Object.assign(ops.who('mentor'),{hidden:false,x:mouth.x,d:46.6,staged:true})
    Object.assign(ops.who('child'),{hidden:false,x:-12.5,d:52.6})
  }
}
// He stands in the hatch with the floor on his back.
function hold(ops){
  const him=ops.who('mentor')
  Object.assign(him,{side:0,staged:true,duck:.72,yaw:Math.PI,x:-10.55,d:46.7,walk:0,aim:0,hidden:false,still:{x:-10.55,d:46.7,yaw:Math.PI}})
}
const roof={
  enter(ops){
    ops.set('hatchBeam','whole')
    ops.facts.pulled=0
  },
  resume(ops){
    ops.stealth=true
    ops.game.dusk=true
    ops.set('hatchBeam','whole')
    hold(ops)
    ops.game.unseenBy=()=>crawlSpace(ops.p)
  },
  update(ops,dt){
    const {facts,p,game}=ops,him=ops.who('mentor'),girl=ops.who('child')
    hold(ops)
    if(!facts.spoke){
      ops.aim(him,'Seong-ho','Get to him','')
      if(distance(p,him)>3.2) return false
      facts.spoke=1
      ops.talk([J('최 선생님!','Mr Choi!'),S('…왔냐.','…There you are.'),S('애부터. 안쪽에 있다.','The girl first. She’s at the back.')],true)
      ops.save()
      return false
    }
    if(!facts.lifted){
      if(idle(ops) && ops.offer('beam',him,'Lift the beam off him',{time:2.6,reach:2.3,cost:.8,height:.9,hands:'aid'})){
        facts.lifted=1
        game.emit('wood',him)
        ops.talk([S('그만둬라. 나무 이기는 사람 못 봤다.','Leave it. I never saw a man beat a tree.')])
      }
    }
    if(!facts.answered){
      ops.aim(girl,'','Crawl in and find her','C to crouch')
      if(crawlSpace(p) && ops.offer('tap',girl,'Tap twice',{reach:3.4,front:-.2,height:.6})){
        facts.answered=1
        facts.time.reply=0
        game.emit('knock',p)
      }
      return false
    }
    if(!facts.mama){
      const t=ops.elapsed('reply',dt)
      if(t>=1.1 && t-dt<1.1) game.emit('knock',girl)
      if(t<1.9) return false
      facts.mama=1
      ops.talk([C('엄마가 여기 있으랬어요.','Mama said to stay here.'),J('알아. 잘 기다렸어.','I know. You waited very well.'),J('엄마한텐 내가 말할게. 데리고 간다고.','I’ll tell her myself. That I took you.')])
      return false
    }
    if(!facts.has){
      ops.aim(girl,'','Take her on your back','')
      if(ops.offer('take',girl,'Hold out your hand',{time:1,reach:2.6,front:-.1,height:.6,hands:'assist'})){
        facts.has=1
        carry(ops,'child')
        game.kind='short'
        game.ammo.short=9
        ops.save()
      }
      return false
    }
    ops.aim(point(-11.4,44.4),'','Get her out','')
    if(p.d<49.4 && ops.once('last',[S('…'+numbers[total(ops)-1][0]+'. 다 됐다.','…'+numbers[total(ops)-1][1]+'. That’s everybody.'),J('하나 더 있어요. 선생님이요.','There’s one more. You.'),
      S('…세는 사람은 안 센다니까.','…I told you. The one counting doesn’t count.')])) return false
    if(p.d<45.6 && ops.said('last')){
      if(!idle(ops)) return ops.elapsed('bye',dt)>9
      return true
    }
    return false
  },
  leave(ops){
    const him=ops.who('mentor'),{game}=ops
    game.unseenBy=null
    Object.assign(him,{staged:false,hp:0,down:1,vital:false,still:null})
    game.emit('blast',point(-10.4,48))
    ops.set('hatchFall','whole')
    ops.talk([C('…아저씨.','…Mister.'),J('보지 마. 꽉 잡아.','Don’t look. Hold on tight.')],true)
  },
  skip(ops){
    Object.assign(ops.facts,{has:1,spoke:1})
    Object.assign(ops.who('mentor'),{hp:0,down:1,vital:false})
    ops.set('hatchFall','whole')
    carry(ops,'child')
    ops.game.kind='short'
  }
}
const total=ops=>roll(ops).length+1

// Everybody heard that. Nothing is quiet on the way out.
const run={
  enter(ops){
    const {game}=ops
    for(const a of ops.every('night')) if(a.hp && a.calm) raise(ops,a,'crash',ops.p)
    const spots=arrive(game,[[-4,20],[-2,19],[0,21],[2,19.4]].map(([x,d])=>point(x,d)),{min:26})
    const men=ops.section('hunt',spots.slice(0,game.difficulty==='story'?2:4).map(({x,d})=>[x,d,0]))
    for(const [i,a] of men.entries()) ops.send(a,[[-6+i*.8,40],[-4+i,60]],3.9,{errand:true}),a.cooldown=3+i*.5
    game.emit('signal',men[0])
    // The others come back over to the near side, as far as the bank.
    for(const [name,x] of [['namil',4.6],['deokjae',-4.6],['mansu',8],['scout',-8]]) if(ops.who(name)?.hp){
      const a=ops.who(name)
      a.still=null
      ops.send(a,[[0,159],[0,142],[x,134.4]],4.4,{errand:true})
    }
  },
  resume(ops){
    ops.game.dusk=true
    ops.facts.warn=0
  },
  update(ops,dt){
    const {facts,p,game}=ops
    for(const name of ['namil','deokjae','mansu','scout']){
      const a=ops.who(name)
      if(a?.hp && !a.path && !a.guardPoint && a.d<140) ops.stay(a,a.x,a.d,Math.PI)
    }
    ops.aim(p.d<64?point(1,68):p.d<96?point(.6,99):p.d<131?point(0,134):p.d<144?point(0,146):north,p.d<131?'The river':'The far bank','Get her to the river','Don’t stop. Shoot only to make them duck')
    // She can see behind him. He can't.
    const t=ops.elapsed('warn',dt)
    if(t>3.2 && idle(ops)){
      const foe=ops.enemies.filter(a=>distance(a,p)<30 && game.field.visible(a,p,1.5,1.2)).map(a=>{
        const off=Math.atan2(Math.sin(bearing(p,a)-p.yaw),Math.cos(bearing(p,a)-p.yaw))
        return {a,off}
      }).filter(({off})=>Math.abs(off)>.75).sort((u,v)=>distance(u.a,p)-distance(v.a,p))[0]
      if(foe){
        facts.time.warn=0
        const [ko,en]=Math.abs(foe.off)>2.3?['뒤에요!','Behind us!']:foe.off<0?['왼쪽!','Left!']:['오른쪽!','Right!']
        ops.talk([C(ko,en)],true)
      }
    }
    // Two short, one long. That is where the rope is.
    const w=ops.elapsed('call',dt),him=ops.who('namil')
    if(w>7 && p.d>58){
      facts.time.call=0
      game.emit('whistle',him?.hp?him:point(0,135))
    }
    if(p.d>126) ops.chat('rope',[has(ops,'namil')?N('여기다! 줄 잡아!','Over here! Grab the rope!'):O('여기야! 줄 잡아!','Over here! Grab the rope!')])
    if(p.d<159.6) return false
    for(const unit of ['night','hunt']) ops.breakOff(unit,point(0,60))
    return true
  },
  leave(ops){
    ops.talk([C('…다 왔어요?','…Are we there?'),J('응. 다 왔어.','Yes. We’re there.')])
    for(const name of ['namil','deokjae','mansu','scout']) if(ops.who(name)?.hp){
      ops.release(ops.who(name))
      walk(ops,name,[[0,142],[0,159],[2,172]],3.6,{errand:true})
    }
  },
  skip(ops){
    unload(ops)
    Object.assign(ops.who('child'),{x:0,d:164})
  }
}

// --- The fire ----------------------------------------------------------------------
const {fire}=places
const ring={teacher:[-.2,190.4],bonggu:[-4.6,187.2],geumsun:[-5,186.3],buni:[-4,186.4],makdong:[-3.2,185.7],makmother:[-2.2,185.4],granny:[-3.7,189.8],
  bokrye:[-.6,186.8],millgirl:[.8,187.6],miller:[1.6,188.5],okbun:[.7,190.2],bereaved:[-2.7,190.5],namil:[2.6,187.2],deokjae:[1.8,186.2],mansu:[.6,185.8],scout:[3.2,188.6]}
const seat=point(-1.15,190.2),hers=point(-2.05,190.75)
const hearth={
  enter(ops){
    const {facts,game}=ops
    for(const [name,[x,d]] of Object.entries(ring)) if(ops.who(name)?.hp && ops.who(name).d>150) walk(ops,name,[[x*.5,178],[x,d]],3)
    if(facts.back) game.kind=''
  },
  resume(ops){
    ops.game.dusk=true
    const left=ops.facts.back
    if(ops.clock<.3) for(const [name,[x,d]] of Object.entries(ring)) if(ops.who(name)?.hp && ops.who(name).d>150) settleDown(ops,name,x,d)
    if(left) ops.game.kind=''
  },
  update(ops,dt){
    const {facts,p,game}=ops,girl=ops.who('child')
    for(const [name,[x,d]] of Object.entries(ring)){
      const a=ops.who(name)
      if(a?.hp && a.d>150 && !a.path && !a.still) settleDown(ops,name,x,d)
    }
    if(!facts.warm){
      ops.aim(point(-1.6,186.8),'The fire','Carry her to the fire','')
      if(!within(ops,fire,4.6)) return false
      facts.warm=1
      unload(ops)
      girl.still={x:hers.x,d:hers.d,face:fire,seated:true}
      game.kind=''
      ops.talk([A('두 자리 비어 있소.','There are two places left.')])
      ops.save()
      return false
    }
    const teacher=ops.who('teacher')
    if(!facts.wrote){
      ops.aim(teacher,'The schoolmaster','Write down who didn’t come','')
      if(idle(ops) && ops.offer('write',teacher,'Take the roster and write his name',{time:2.4,reach:2.6,height:.8,hands:'papers'})){
        facts.wrote=1
        game.held='roster'
        game.emit('chalk')
        const crew=['namil','deokjae','mansu'].find(name=>has(ops,name))
        ops.talk([J('최성호.','Choi Seong-ho.'),...crew?[{namil:N,deokjae:K,mansu:M}[crew]('…형님은 자기는 안 세는데.','…He never counts himself.')]:[A('…자기는 안 세는 사람이라 들었소.','…I heard he never counted himself.')],
          J('이제 제가 세니까요.','I’m the one counting now.')])
        ops.save()
      }
      return false
    }
    if(!idle(ops)) return false
    if(!facts.ate){
      game.held=null
      if(ops.once('rice2',[R('댁들 쌀이라니까. 다 먹어요.','I told you, it’s your rice. Eat up.'),
        ...has(ops,'gran')&&deed(ops,'jarCarried')?[Y('이게 간장이야?','You call this soy sauce?'),G('사십 년 됐어.','It’s forty years old.'),Y('…조금만 줘 봐.','…Well. Give me a drop.')]:
          has(ops,'gran')?[G('간장이 있었으면 좋았을 걸.','Now, if I still had my soy sauce.'),Y('나도 있었어. 어제까진.','I had some too. Until yesterday.')]:[Y('싱겁네.','Needs salt.')]])) return false
      ops.aim(girl,'','There is one rice ball left','')
      if(ops.offer('feed',girl,'Give it to her',{reach:2.5,height:.5,hands:'assist'})){
        facts.ate=1
        ops.talk([J('난 벌써 먹었지.','I already ate.'),C('…반으로 나누면 두 개예요.','…If you break it, there are two.')])
        ops.save()
      }
      return false
    }
    if(!facts.sat){
      // He has heard that before. It takes him a moment.
      if(ops.elapsed('half',dt)<2.6) return false
      facts.sat=1
      ops.seat={...seat,eye:1.04,fixed:true,face:girl}
      girl.still={x:hers.x,d:hers.d,face:'player',seated:true}
      ops.talk([J('이름이 뭐야?','What’s your name?'),
        C('말하면 잡아간댔어요. 적어 간댔어요.','Mama said if I tell, they’ll take us. They’ll write it down.'),
        J('그건 저 사람들 종이고.','That was their paper.'),C('이건요?','And this one?'),
        J('여기 적힌 사람은, 없어지면 내가 찾으러 가.','Anybody in this one, if they get lost, I go and look.'),
        J('분필이 반 토막 남았네. 네 이름부터 써 볼까?','Half a stick of chalk left. Shall we start with your name?'),
        C('미나예요. 제 이름은 미나예요.','Mi-na. My name’s Mi-na.'),
        J('이건 입. 이건 선 사람. 이건 앉은 사람.','This is a mouth. A man standing. A man sitting down.'),
        C('앉아서 뭐 해요?','What’s he doing down there?'),J('…쉬어.','…Resting.')])
      return false
    }
    if(!facts.lesson){
      facts.lesson=1
      game.lesson=new Lesson(true)
      return false
    }
    if(game.lesson) return false
    if(ops.once('after',[C('아저씨, 우리나라도 언젠가 독립해요?','Mister, will Korea ever be free?'),J('언제일진 나도 몰라.','I don’t know when.'),
      J('내 동생이 선생님이 되고 싶어 했어.','My little sister wanted to be a teacher.'),C('이름이 뭔데요?','What’s her name?'),J('…은지.','…Eun-ji.'),
      C('써 봐요.','Write it.'),J('…다음에.','…Next time.')])) return false
    return idle(ops) && ops.elapsed('end',dt)>2.2
  }
}
function settleDown(ops,name,x,d){
  rest(ops,name,x,d,{face:fire,seated:name!=='bokrye'})
}
export const waterside={ford,count,back,roof,run,hearth}
export {hill,shallows}
