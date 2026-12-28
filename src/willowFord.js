import {arrive} from './arrivals.js'
import {bearing,clamp,distance,point} from './field.js'
import {crawlSpace,places,river} from './settlement.js'
import {look,raise,regroup,settle} from './sentries.js'
import {Lesson} from './lesson.js'
import {hold as takePost,tags as riflemen} from './riflemen.js'
import {falls,goDown} from './wounded.js'
import {clearGun,resumeGun,roadGun} from './willowGun.js'
import {carry,closing,deed,has,idle,light,lit,rest,say,settleAs,unload,walk,went,whereabouts,within} from './willowCast.js'

// The river half of the last chapter. One rope, one family at a time, and
// then the only time in the game that he turns round and goes back.
const {J,S,N,K,M,O,R,B,W,Y,A,P,Q,U,C,H,V,G,X}=say
const {ford:shallows,north,bank}=places
const hill=point(0,175)
// Where whoever held the near bank comes ashore.
const landed={namil:4.4,deokjae:2.6,mansu:5.8,scout:7,okbun:-6,rifle0:-8.6,rifle1:9.4,rifle2:-10}

// --- Getting them over -------------------------------------------------------
// Where each family lies while it waits: right behind the bank.
const parties={
  pupils:{who:['teacher','geumsun','buni','bonggu'],label:'the schoolmaster and the pupils',pace:2.1,
    wait:[[-4.9,134.3],[-5.7,134.7],[-6.4,134.2],[-5.5,135.5]]},
  yuns:{who:['makmother','granny','makdong'],label:'the Yuns',pace:1.45,
    wait:[[5.7,134.3],[6.5,134.6],[5.9,135.2]]},
  rice:{who:['bokrye','millgirl','miller'],label:'Bok-rye and the rice',pace:1.8,
    wait:[[-9.7,134.3],[-10.6,134.6],[-9.9,135.3]]},
  last:{who:['bereaved','child'],label:'Sun-a’s mother and the girl',pace:2.1,wait:[[9.7,134.3],[10.3,134.9]]}
}
const members=(ops,id)=>parties[id].who.map(name=>ops.who(name)).filter(a=>a?.hp && !a.hidden && !(a.lift<-1))
const across=(ops,id)=>ops.facts.over?.[id]==='over'
// Beside the first stake, with the rope along her left hand.
const rope=point(-3.72,142.5)
const riverside={
  mentor:[-3.5,134.3],namil:[2.9,134.3],deokjae:[8,134.4],mansu:[-8.2,134.3],scout:[12,134.4]
}
function post(ops){
  for(const [name,[x,d]] of Object.entries(riverside)){
    const a=ops.who(name)
    if(!a?.hp) continue
    Object.assign(a,{still:null,guide:false})
    if(name==='mansu') Object.assign(a,{side:1,armed:true})
    // Nobody down here is safe because the story likes him.
    if(mates[name]) Object.assign(a,{mortal:true,vital:null})
    ops.stay(a,x,d,Math.PI)
  }
  for(const name of riflemen){
    const a=ops.who(name)
    if(a?.hp && !a.guardPoint) takePost(a,a.x,a.d)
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
      const [x,d]=wait[i]
      ops.send(a,[[1.2*Math.sign(x),131],[x*.35,135.8],[x,d]],id==='yuns'?1.9:2.5)
    })
    walk(ops,'okbun',[[1,131],[-1.8,136],[rope.x,rope.d]],3.2)
    for(const name of ['mentor','deokjae']) if(ops.who(name)) ops.release(ops.who(name))
    // He goes ahead with the rifle and waits at the bank.
    if(has(ops,'deokjae')) ops.guide(ops.who('deokjae'),[[.6,128],[.8,133.6]],3.4)
  },
  resume(ops){
    const {facts}=ops
    if(facts.dugout) for(const name of ['miller','millgirl']) ops.who(name).lift=0
    if(!facts.held) return
    post(ops)
    regroup(ops)
    resumeGun(ops)
  },
  update(ops,dt){
    const {facts,p,game}=ops
    if(!facts.held){
      dugout(ops,dt)
      ops.aim(bank,'The ford','Bring them down to the river',deed(ops,'notebookTaken') && !facts.dugout?'The dugout is behind the mill, on the left':'')
      if(!within(ops,bank,6)) return false
      facts.held=1
      post(ops)
      const rifle=has(ops,'deokjae')?[K('여기요. 한 발도 안 쐈어요.','Here. Not one shot.')]:[S('받아라. 이제 손이 비었구나.','Here. Your hands are free now.')]
      ops.talk([...rifle,...crew(ops),
        ...has(ops,'namil')?[N('줄은 하나야. 한 번에 한 집씩.','There’s one rope. One family at a time.')]:[S('줄은 하나다. 한 번에 한 집씩.','There’s one rope. One family at a time.')],
        S('곧 군인들이 온다. 누구부터 보낼지는 네가 정해라.','The soldiers will be here soon. You say who goes first.')])
      ops.save()
      return false
    }
    const order=['pupils','yuns','rice','last'],{over}=facts
    // The bank is chest high. Behind it they get down and stay together.
    for(const id of order) if(over[id]==='waiting') for(const a of members(ops,id)){
      a.brave=true
      if(a.path) continue
      const [x,d]=parties[id].wait[parties[id].who.indexOf(a.key)]
      a.still??={x,d,yaw:Math.PI+.5*Math.sin(x*5),low:true}
      a.pose=null
      if(ops.tension) a.duckUntil=game.clock+.4
    }
    // Over there they each have a place on the grass.
    // While there is shooting they lie low in it, together, where he can see them.
    for(const id of order) if(over[id]==='over') for(const [i,a] of members(ops,id).entries()){
      if(a.leg===trail.length && !a.path && !a.still) a.still={x:landing(a)[0],d:landing(a)[1],yaw:Math.PI+.4*Math.sin(i*3+a.x),low:true}
      a.brave=!!ops.tension
      if(ops.tension && !a.path) a.duckUntil=game.clock+.4
    }
    // Ok-bun has the near end of the rope. She holds it down there, not up here.
    const holder=ops.who('okbun')
    if(holder?.hp && !facts.broken){
      holder.brave=true
      if(!holder.path && distance(holder,rope)>.6){
        holder.pose=null
        walk(ops,'okbun',[[rope.x,rope.d]],3.2)
      }else if(!holder.path){
        holder.still??={...rope,yaw:Math.PI}
        holder.pose='cling'
        if(ops.tension) holder.duckUntil=game.clock+.4
      }
    }
    const waiting=order.filter(id=>over[id]==='waiting'),going=order.find(id=>over[id]==='going')
    const done=order.filter(id=>over[id]==='over').length
    // The last two can't go while there is a gun laid on the rope.
    if(!going && waiting.length===1 && waiting[0]==='last' && roadGun(ops,dt,column)){
      waves(ops,dt)
      if(facts.down && !facts.tended) down(ops,going,dt)
      toll(ops)
      return false
    }
    // He is still up the road, and nobody goes without him.
    if(!going && waiting.length===1 && waiting[0]==='last' && p.d<124){
      ops.aim(bank,'The ford','Get back to the river','')
      waves(ops,dt)
      toll(ops)
      return false
    }
    if(!going && waiting.length){
      const free=waiting.filter(id=>id!=='last' || waiting.length===1)
      const t=ops.elapsed('choose'+done,dt)
      const lead=parties[free[0]].who.map(name=>ops.who(name)).find(a=>a?.hp)
      ops.aim(done?null:lead,done?'':'Who goes first','Choose who crosses next',free.map(id=>parties[id].label.replace(/^./,c=>c.toUpperCase())).join('  ·  '))
      for(const id of free){
        const a=members(ops,id)[0]
        if(a && ops.offer('send-'+id,a,'Send '+parties[id].label,{reach:6.5,front:.9,height:.7})) start(ops,id)
      }
      // Nobody stands at the edge waiting for permission for long.
      if(!Object.values(over).includes('going') && t>(done?7:26) && idle(ops)){
        start(ops,free[0])
        ops.talk([S('다음! 가요!','Next! Go!')])
      }
      if(p.crouch>2) return false
    }
    if(going && facts.rope<3) retie(ops,going,dt)
    else if(going==='last'){
      ops.aim(north,'The far bank','Take Sun-a’s mother and the girl across','')
      wade(ops,going,dt)
    }else if(going){
      const crossing=members(ops,going)
      ops.aim(ops.standing().some(a=>!a.calm)?null:crossing[0],'','Keep the soldiers off the bank until '+parties[going].label+' are over',
        facts.stuck?'They can’t move while the soldiers can see them':done+' of 4 across')
      wade(ops,going,dt)
    }
    waves(ops,dt)
    if(going!=='last' && facts.rope!==1 && facts.rope!==2) down(ops,going,dt)
    toll(ops)
    if(done<4) return false
    // They may be over before he has stopped shooting.
    ops.aim(north,'The far bank','Cross','')
    if(p.d<152) return false
    if(!facts.broken){
      facts.broken=1
      for(const unit of units) ops.breakOff(unit,retreat(unit))
      for(const [name,x] of Object.entries(landed)) if(ops.who(name)?.hp && !ops.who(name).downed && ops.who(name).d<150){
        ops.release(ops.who(name))
        walk(ops,name,[[0,141],[0,159],[x,167]],3,{errand:true,pose:null,brave:false})
      }
      ops.save()
    }
    if(!facts.lastman){
      facts.lastman=1
      ops.release(ops.who('mentor'))
      walk(ops,'mentor',[[0,141],[0,159],[-1.6,165]],3.2,{errand:true})
    }
    // It takes until dark to get everybody dry and into one place.
    return p.d>160 && ops.cut('Across the river, that evening')
  },
  skip(ops){
    const {facts}=ops
    Object.assign(facts,{held:1,broken:1,over:{pupils:'over',yuns:'over',rice:'over',last:'over'},slipped:1})
    for(const id of Object.keys(parties)) members(ops,id).forEach(a=>Object.assign(a,{x:landing(a)[0],d:landing(a)[1],still:null,path:null}))
    for(const name of [...Object.keys(riverside),'okbun']) if(ops.who(name)?.hp) Object.assign(ops.who(name),{x:riverside[name]?.[0]*.6||3,d:168,still:null,guardPoint:null})
    gone(ops)
  }
}
// Whoever holds the bank with him. Each of them can be hit, and each of them
// can be lost: it takes a man to go out there and bind him.
const mates={
  deokjae:{name:'Deok-jae',deed:'deokJaeFell',hit:K('누나한테… 말하지 마요.','Don’t… tell my sister.'),up:[R('다 봤다. 이리 와.','I saw. Come here.')]},
  mansu:{name:'Man-su',deed:'manSuFell',hit:M('수레는… 놔둬.','Leave… the cart.'),up:[R('여보! 이쪽이야! 줄 잡아!','Dear! Over here! Hold the rope!')]},
  scout:{name:'Your friend',hit:null,up:[]}
}
function down(ops,going,dt){
  const {facts,game}=ops,crewmen=Object.keys(mates).map(key=>ops.who(key)).filter(Boolean)
  if(!facts.down){
    let a=crewmen.find(a=>a.hp && a.downed)
    // The men in the east field have a clear view along the bank.
    if(!a && facts.turns===2 && going){
      const foe=ops.standing('fields').find(e=>!e.calm && e.x<30)
      a=foe && crewmen.find(a=>a.hp && a.guardPoint)
      if(!a || !falls(game,a)) return
      game.emit('shot',foe)
      game.emit('hit',a)
      goDown(game,a)
      // Long enough to run to him, not long enough to think it over.
      a.blood*=1.3
    }
    if(!a) return
    facts.down=a.key
    ops.talk([...mates[a.key].hit?[mates[a.key].hit]:[],has(ops,'namil')?N('난 줄 못 놔! 준서야, 네가 가!','I can’t let go of the rope! Jun-seo, you go!'):S('난 길을 봐야 한다. 네가 가라!','I have to watch the road. You go!')],true)
  }
  if(facts.tended) return
  const a=ops.who(facts.down),{name,up}=mates[facts.down]
  if(!a.hp) return void (facts.tended=1)
  // The others have their hands full, one with the rope and one with the road.
  for(const key of Object.keys(riverside)){
    const m=ops.who(key)?.mind
    if(m) m.aiding=null,m.aidAt=ops.clock+2
  }
  if(a.downed) return ops.aim(a,name,'Get to '+(facts.down==='scout'?'him':name)+' before he bleeds to death','Kneel beside him and hold E')
  // One arm still works. That is enough for a rope, not for a rifle.
  facts.tended=1
  Object.assign(a,{mending:0,haven:null,down:0,wound:.6})
  ops.release(a)
  walk(ops,facts.down,[[0,137],...trail,[4.2,166.4]],1.9,{errand:true})
  ops.talk(up,true)
  ops.save()
}
// Who didn't get off the bank. The book has to know.
function toll(ops){
  if(riflemen.some(name=>ops.who(name) && !ops.who(name).hp)) ops.game.deeds.add('riflemenFell')
  for(const [key,{deed}] of Object.entries(mates)){
    const a=ops.who(key)
    if(deed && a && !a.hp && !a.hidden) ops.game.deeds.add(deed)
  }
}
// His wife, and somebody's sister.
function mourning(ops){
  const {facts}=ops,lines=[]
  if(deed(ops,'deokJaeFell') && !facts.askedBrother && (facts.askedBrother=1)) lines.push(R('덕재는.','Where’s Deok-jae?'),J('…','…'),R('…신발도 안 신은 애가.','…And him with no shoes on.'))
  if(deed(ops,'manSuFell') && !facts.askedHusband && (facts.askedHusband=1)) lines.push(R('그 양반, 수레 옆에 있지?','He’s with his cart, isn’t he?'),J('…네.','…Yes.'))
  if(deed(ops,'riflemenFell') && !facts.askedBank && (facts.askedBank=1)) lines.push(O('강둑 지키던 애들, 다 안 건너왔어요.','The boys on the bank. They didn’t all come over.'),S('…안다. 적어 뒀다.','…I know. They’re written down.'))
  return lines
}
function crew(ops){
  if(!has(ops,'mansu')) return []
  const {deokJae}=went(ops)
  if(deokJae!=='home' && ops.game.raid) return [M('여보. 덕재는…','Dear. Deok-jae…'),R('알아. 건너가서 울자.','I know. We’ll cry on the other side.')]
  return [M('여보. …무사했구먼.','Dear. …You’re safe.'),R('당신도.','So are you.')]
}
// Tomorrow's page said there were two people here.
function dugout(ops,dt){
  const {facts,game}=ops,at=places.dugout
  if(!deed(ops,'notebookTaken')) return
  if(!facts.dugout){
    if(ops.offer('dugout',at,'Knock on the boards',{time:.9,reach:2.6,height:.4,hands:'answer'})){
      facts.dugout=1
      facts.climb=0
      game.deeds.add('millSafe')
      game.emit('knock',at)
      ops.talk([J('연이야. 준서 선생님이야.','Yeon-i. It’s Teacher Jun-seo.'),V('…여기 있는 줄은 어떻게 아셨소?','…How did you know we were here?'),J('누가 적어 놨어요. 이제 나오세요.','Somebody wrote it down. You can come out now.')])
      ops.save()
    }
    return
  }
  if(facts.climb<1){
    facts.climb=Math.min(1,facts.climb+dt/1.8)
    for(const [i,name] of ['millgirl','miller'].entries()) ops.who(name).lift=-1.8*(1-clamp(facts.climb*1.4-i*.4,0,1))
    if(facts.climb===1) ops.who('miller').holding=null
    if(facts.climb===1) for(const [i,name] of ['millgirl','miller'].entries()) walk(ops,name,[[-13.5,128+i],[-3.6,130.8+i*.4],[-1.4,135],parties.rice.wait[i+1]],2.4)
  }
}
function start(ops,id){
  const {facts}=ops
  facts.over[id]='going'
  facts.turns=(facts.turns??0)+1
  facts.stuck=0
  // Up from behind the bank and down to the water, bent low, as fast as the
  // slowest of them can.
  for(const a of members(ops,id)){
    Object.assign(a,{still:null,leg:0})
    ops.send(a,[trail[0]],id==='yuns'?2.5:3.5)
  }
  if(id==='last'){
    facts.time.last=0
    ops.talk([S('마지막이다. 순아 어머니, 저 애 손을 잡으시오. 준서야, 데리고 건너라.','The last two. Sun-a’s mother, take the girl’s hand. Jun-seo, get them across.'),S('나는 맨 뒤에 건너마.','I’ll come over last.')],true)
  }
  // Nobody comes back to this with one round in the rifle.
  if(!ops.standing().length) ops.game.ammo.long=6
  ops.save()
}
// The way over: into the shallows, along the rope, up the far side.
const trail=[[-1.9,141.7],[-2.8,144.6],[-2.8,153.8],[-1.2,159]]
const exposed=(ops,a)=>ops.enemies.filter(b=>!b.calm && distance(a,b)<44 && !(b.mind?.pressure>.5) && ops.field.visible(b,a,1.5,1.05)).length
const landing=a=>camp[a.key]?.at??[0,167]
// Down in the water to the chin, both hands on the rope, until it is safe to go on.
function brace(ops,a){
  Object.assign(a,{brave:true,walk:0,duckUntil:ops.clock+.3})
  if(a.pose!=='carry') a.pose='cling'
}
function wade(ops,id,dt){
  const {facts,game,clock}=ops,list=members(ops,id),{pace}=parties[id]
  const seen=id!=='last' && list.some(a=>a.d>136 && a.d<158 && exposed(ops,a)>1)
  // Two rifles with a clear view are enough to stop a family in the water.
  if(seen && !(facts.dash>clock) && !(facts.rope<3)){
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
        ops.talk([J('팔이에요! 계속 가요!','It’s only my arm! Keep going!')],true)
      }
    }
  }else if(!seen) facts.stuck=0
  const held=facts.stuck && !(facts.dash>clock) || facts.rope>0 && facts.rope<3
  let ahead=null
  for(const [i,a] of list.entries()){
    // Whoever has hold of the rope keeps hold of it, whatever is flying about.
    a.brave=a.leg<trail.length
    if(a.path?.length && !a.leg){
      a.duckUntil=clock+.2
      continue
    }
    a.leg||=1
    // One hand after the other along the rope. She won't put the rice down.
    a.pose=a.leg>=trail.length?null:a.key==='bokrye' && !facts.riceLost?'carry':'cling'
    if(held && a.leg<trail.length) brace(ops,a)
    else if(!ahead || distance(a,ahead)>1.15 || a.d>ahead.d){
      a.queued=0
      if(a.leg>=trail.length) continue
      const goal=point(...trail[a.leg])
      // Short arms have to stay closer to it.
      if(a.role==='child' && goal.x<-2.5) goal.x-=.12
      game.walk(a,goal,pace*(a.d>river.south && a.d<river.north?.52:1.25),dt)
      if(distance(a,goal)<.55 && ++a.leg===trail.length) ops.send(a,[landing(a)],3)
    }else if((a.queued=(a.queued??0)+dt)>.7){
      // Somebody in front has stopped. He doesn't stand up straight and wait.
      brace(ops,a)
    }
    ahead=a
  }
  // The third family is in the middle when a bullet finds the near stake.
  if(!facts.rope && Object.values(facts.over).filter(at=>at==='over').length===2 && list.some(a=>a.d>151)){
    facts.rope=1
    game.emit('wood',stake)
    ops.talk([has(ops,'namil')?N('줄 풀렸다! 준서야, 말뚝!','The rope’s come off! Jun-seo, the stake!'):S('줄이 풀렸다! 준서야, 말뚝!','The rope’s come off! Jun-seo, the stake!')],true)
    ops.save()
  }
  // Near the far side somebody lets go of a hand.
  if(id==='last' && !facts.slipped) slip(ops,dt)
  if(!list.every(a=>a.leg>=trail.length || a.key==='child')) return
  facts.over[id]='over'
  // Nobody has the rope in their hands now. They get down like anyone else.
  for(const a of list) a.brave=false
  facts.stuck=0
  if(id==='yuns') ops.talk([B('할머니 건넜어요!','Grandma’s across!')])
  if(id==='pupils') ops.talk([P('선생님! 우리 건넜어요!','Teacher! We made it across!')])
  if(id==='rice') ops.talk([facts.riceLost?R('…반 가마 남았어.','…Half a sack left.'):R('쌀 안 젖었어!','The rice is dry!')])
  ops.save()
}
// Father's knot, with wet hands: twice round, and the end toward yourself.
const stake=point(-3.3,142)
function retie(ops,id,dt){
  const {facts,game}=ops,t=ops.elapsed('rope',dt)
  // They are standing in it with a loose rope for as long as he takes.
  for(const a of members(ops,id)){
    if(a.path?.length) a.duckUntil=ops.clock+.3
    else if((a.leg??0)<trail.length) brace(ops,a)
  }
  ops.prop('loose','rope',stake.x+.25,stake.d-.3,{y:.05})
  ops.aim(stake,'The stake','Tie the rope before they let go',facts.rope===2?(facts.wrong?'Toward yourself, not away':'Which way does the end go?'):'')
  if(facts.rope===1 && ops.offer('wind'+(facts.turn??0),stake,facts.turn?'Wind it round twice':'Wind it round once',{time:1.4,reach:2.2,height:.8,hands:'fence'})){
    facts.turn=facts.turn?0:1
    if(!facts.turn) facts.rope=2
    game.emit('wood',stake)
  }else if(facts.rope===2){
    // Away from yourself is quicker, and the river pulls it straight out.
    if(ops.offer('toward',stake,'Bring the end toward you',{time:.9,reach:2.2,height:.8,front:.5,hands:'fence'})) tied(ops)
    else if(ops.offer('away',point(-3.3,143.1),'Push the end through',{time:.5,reach:2.6,height:.8,front:.86,hands:'fence'})){
      facts.rope=1
      facts.wrong=(facts.wrong??0)+1
      game.emit('wood',stake)
      if(facts.wrong<2) ops.talk([J('…아니야. 내 쪽으로.','…No. Toward me.')],true)
    }
  }
  if(facts.rope===3) return
  if(t>9) ops.chat('numb',[W('손에 감각이 없어요!','I can’t feel my hands!')])
  if((t>26 || facts.wrong>1) && !facts.swept) lose(ops,id)
  // They can't stand in that water all evening. Somebody else sees to it.
  if((t>38 || facts.wrong>1) && idle(ops)) tied(ops,true)
}
// The river takes something for every rope that is tied too late.
function lose(ops,id){
  const {facts,game}=ops
  facts.swept=1
  game.emit('splash',members(ops,id)[0])
  if(id==='rice'){
    facts.riceLost=1
    ops.talk([R('쌀! 쌀 떠내려간다!','The rice! There goes the rice!'),J('놔요! 줄 잡아요!','Let it go! Hold the rope!')],true)
    return
  }
  const a=members(ops,id).find(a=>a.role!=='child')
  if(a) a.wound=1
  ops.talk([J('조금만 더 버텨요!','Hold on! Just a bit longer!')],true)
}
function tied(ops,helped){
  const {facts,game}=ops
  facts.rope=3
  ops.unprop('loose')
  ops.prop('tied','knot',stake.x,stake.d,{y:1.02})
  game.emit('wood',stake)
  ops.talk([!helped?J('됐어요! 건너요!','It’ll hold! Go!'):has(ops,'namil')?N('비켜, 내가 묶었어! 총 잡아!','Move, I’ve got it! Get your rifle!'):
    S('됐다, 내가 묶었다. 총 잡아라.','I’ve tied it. Pick up your rifle.')],true)
  if(!facts.swept) game.deeds.add('ropeHeld')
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
const strength={story:.62,resistance:1.25,veteran:1.5}
// Two garden walls and what's left of a house, twenty metres from the bank.
// Each column makes for the ones on its own side.
const west=[[-8.7,114.8],[-7,114.8],[-5.3,114.8]],east=[[5.6,117.8],[7.3,117.8],[9,117.8]],yard=[[10.5,121],[12.4,121]]
const units=['road','fields','mill','gunners','guard','last','more','end','late']
const retreat=unit=>unit==='fields'?point(46,104):unit==='mill'?point(-46,104):point(0,58)
const covers={road:[...west,...east],fields:[...yard,...east],mill:[...west,[-9.2,111.8],[-7.6,111.8]],late:[...east,...west,...yard],guard:[[-6.2,99.4],[4.3,101],[-5.2,87.6],[3.6,88]],last:[],more:[[-5.6,91],[-5.4,86.4],[-5.4,82],[3.7,87.4],[-6.4,95.6]],end:[[1.6,79],[-3.4,79]]}
function column(ops,unit,n,from,way,officer){
  const {game}=ops
  const count=Math.max(2,Math.round(n*(strength[game.difficulty]??1)))
  const wanted=Array.from({length:count},(_,i)=>point(from[0]+(i%3-1)*1.5,from[1]-Math.floor(i/3)*1.8))
  const men=ops.section(unit,arrive(game,wanted,{min:38}).map(({x,d})=>[x,d,0]),{officer:officer?0:undefined})
  const taken=game.people.filter(a=>a.side<0 && a.hp>0 && !a.retreating && a.wallAt).map(a=>a.wallAt)
  const free=covers[unit].filter(at=>!taken.includes(at))
  // One in three goes to ground where it can see the river and fires. The
  // others run for a wall, and stop for nothing until they're behind it.
  for(const [i,a] of men.entries()){
    const wall=i%3===1?null:free.shift()
    const road=way.map(([x,d])=>[x+(i%3-1)*1.7,d-Math.floor(i/3)*1.5])
    ops.send(a,wall?[...road.slice(0,-1),wall]:road,wall?4.3:3.5,{errand:wall?'bold':'wary'})
    a.wallAt=wall
    a.cooldown=2.4+i*.3
    // Keep them near the ford. This is about the river, not about the hills.
    a.rally=wall?point(...wall):point(way.at(-1)[0],way.at(-1)[1])
  }
  game.emit('signal',men[0])
  return men
}
// They haven't come to look at a river from behind a wall. Whoever has got his
// breath back leaves it for the open ground in front of the bank, one at a time.
const shingle=[[-6.4,125],[-2.6,126.4],[1.4,125.6],[5,126.6],[-4.4,122.6],[3.4,122.8]]
function rush(ops,dt){
  const {facts,game}=ops,often={story:15,resistance:7.5,veteran:5.5}[game.difficulty]??7.5
  const foes=units.flatMap(unit=>ops.standing(unit)).filter(a=>!a.retreating && !a.downed)
  const near=foes.filter(a=>a.d>121.5 && Math.abs(a.x)<9)
  facts.breath=(facts.breath??often)-dt
  if(facts.breath>0 || near.length>=({story:1,resistance:2,veteran:3}[game.difficulty]??2)) return
  const a=foes.filter(a=>a.wallAt && !a.path && distance(a,point(...a.wallAt))<3).sort((a,b)=>b.d-a.d)[0]
  if(!a) return
  facts.breath=often*(.75+.5*Math.random())
  const spot=shingle.filter(at=>!near.some(b=>distance(b,point(...at))<2.6)).sort((l,r)=>Math.abs(l[0]-a.x)-Math.abs(r[0]-a.x))[0]
  if(!spot) return
  a.wallAt=null
  a.rally=point(...spot)
  a.cooldown=Math.max(a.cooldown??0,1.6)
  ops.send(a,[spot],4.5,{errand:'bold'})
  game.emit('signal',a)
}
function waves(ops,dt){
  const {facts,p}=ops,turns=facts.turns??0
  const since=ops.elapsed('battle',facts.held?dt:0)
  const sent=facts.columns??={}
  const due=(id,ready)=>!sent[id] && ready && (sent[id]=1)
  if(due('road',turns>0 && since>6 || since>22)){
    column(ops,'road',9,[0,84],[[0,99],[.4,118.5]])
    ops.talk([S('길 쪽이다!','On the road!')],true)
  }
  const left=unit=>ops.standing(unit).length
  if(due('fields',turns>1 && (ops.elapsed('t2',dt)>2))){
    column(ops,'fields',8,[36,104],[[24,112],[7.2,120.5]])
    ops.talk([has(ops,'namil')?N('동쪽 밭! 돌아온다!','East field! They’re coming round!'):S('동쪽 밭이다!','The east field!')],true)
  }
  if(due('mill',turns>2 && (ops.elapsed('t3',dt)>1))){
    column(ops,'mill',8,[-34,104],[[-22,114],[-7,120.5]])
    ops.talk([S('방앗간 쪽!','By the mill!')],true)
  }
  if(due('late',turns>3 && ops.elapsed('t4',dt)>1.5)){
    column(ops,'late',7,[1,82],[[-1,97],[0,117]],true)
    ops.talk([S('돌아보지 마라! 건너!','Don’t look round! Cross!')],true)
  }
  rush(ops,dt)
  // A section that has lost most of its men doesn't come on again.
  for(const unit of units){
    if(!sent[unit] || facts['ran'+unit]) continue
    const all=ops.every(unit).length
    if(left(unit) && left(unit)<=Math.floor(all*.34)){
      facts['ran'+unit]=1
      ops.breakOff(unit,retreat(unit))
    }
  }
}

// --- One short ----------------------------------------------------------------
const roll=ops=>['bonggu','geumsun','buni','teacher','makdong','makmother','granny','bokrye','millgirl','miller','okbun','bereaved'].filter(name=>{
  const a=ops.who(name)
  // Whoever is still in the dugout by the mill has not come over.
  return a?.hp && !a.hidden && !(a.lift<-1) && (a.d>150 || a.x>-12)
})
// Where they end up on the far bank, by family, and what each of them does
// once somebody has stopped shooting at them.
const water=point(1,150)
const camp={
  teacher:{at:[2.4,168.5],seated:true,face:'player'},geumsun:{at:[1.95,167.7],pose:'tend',face:'teacher'},bonggu:{at:[3.5,168.8],holding:'slate',face:'teacher'},
  buni:{at:[1.2,169.4],pose:'shiver',face:places.camp},
  makmother:{at:[-5.4,167.1],pose:'pat',face:'makdong'},makdong:{at:[-4.8,166.5],holding:'jacket',face:water},granny:{at:[-6.3,168.2],seated:true,face:'makdong'},
  bokrye:{at:[2,166.2],pose:'wring',face:water},miller:{at:[5.9,166.6],seated:true,face:'bokrye'},millgirl:{at:[-1.2,170.1],pose:'warm',face:places.camp},
  okbun:{at:[-2.9,169.6],pose:'warm',face:places.camp},bereaved:{at:[.5,166],pose:'shiver',face:water},
  namil:{at:[-2,161.6],holding:'rope',face:water},deokjae:{at:[8.1,165],seated:true,face:'mansu'},mansu:{at:[8.9,164.1],seated:true,face:'deokjae'},scout:{at:[-7.9,164.6],face:water},
  // Somebody goes on watching the river.
  rifle0:{at:[-9.6,162.4],face:water},rifle1:{at:[10.6,161.8],face:water},rifle2:{at:[-11.4,164],face:water}
}
const numbers=[['하나','One'],['둘','Two'],['셋','Three'],['넷','Four'],['다섯','Five'],['여섯','Six'],['일곱','Seven'],['여덟','Eight'],['아홉','Nine'],['열','Ten'],
  ['열하나','Eleven'],['열둘','Twelve'],['열셋','Thirteen'],['열넷','Fourteen'],['열다섯','Fifteen'],['열여섯','Sixteen'],['열일곱','Seventeen'],['열여덟','Eighteen'],['열아홉','Nineteen']]
// Where each of them has settled down while it got dark.
function ashore(ops,name){
  const a=ops.who(name)
  if(!a?.hp) return
  ops.release(a)
  settleAs(ops,name,camp[name])
  const [x,d]=camp[name].at,{face}=camp[name]
  // Nobody is still frightened of what happened hours ago.
  Object.assign(a,{fright:null,afraid:false,easyUntil:ops.clock+30,x,d,yaw:bearing(point(x,d),(typeof face==='string' && ops.who(face))||(face?.d?face:ops.p))})
}
// One family after the other, and how many that makes.
const families=[['bonggu','geumsun','buni','teacher'],['makdong','makmother','granny'],['bokrye'],['millgirl','miller'],['okbun'],['bereaved']]
const called={bonggu:['봉구','Bong-gu'],geumsun:['금순이','Geum-sun'],buni:['분이','Bun-i'],teacher:['선생님','the schoolmaster'],
  makdong:['갑수','Gap-su'],makmother:['갑수 어머니','his mother'],granny:['할머니','his grandmother'],bokrye:['복례 아주머니','Bok-rye'],
  millgirl:['연이','Yeon-i'],miller:['방앗간 아저씨','the miller'],okbun:['옥분이','Ok-bun'],bereaved:['순아 어머니','Sun-a’s mother']}
const count={
  from:[0,161.6,0,0],hour:'dusk',place:'Across the river, that evening',
  enter(ops){
    const {facts}=ops
    facts.counted=[]
    clearGun(ops)
    ops.p.grenades=0
    gone(ops)
    for(const a of [...Object.keys(parties).flatMap(id=>members(ops,id)),ops.who('okbun')]) if(a) a.brave=false
    for(const a of ops.people) if(a.side<0 && a.hp) Object.assign(a,{hidden:true,fled:true,side:0,post:true,path:null})
    for(const name of [...roll(ops),'namil','deokjae','mansu','scout',...riflemen]) ashore(ops,name)
    ops.prop('bundle','sack',camp.granny.at[0],camp.granny.at[1],{y:.02})
    light(ops,'camp')
    const him=ops.who('mentor')
    ops.release(him)
    Object.assign(him,{staged:true,x:-.8,d:164.7,yaw:1.2,still:{x:-.8,d:164.7,face:point(1.6,167)}})
  },
  resume(ops){
    if(ops.facts.gaveBook) ops.game.held='roster'
  },
  update(ops,dt){
    const {facts,p,game}=ops,him=ops.who('mentor'),list=roll(ops)
    const missing=numbers[list.length-1]
    if(!facts.told){
      ops.aim(him,'Seong-ho','Hear how many got across','')
      if(ops.elapsed('arrive',dt)<1.2) return false
      facts.told=1
      ops.talk([...mourning(ops),S('하나, 둘, 셋…','One, two, three…'),
        S('…'+missing[0]+'. 하나가 빈다.','…'+missing[1]+'. We’re one short.'),
        H('그 애예요. 손을 잡고 있었는데… 자꾸 저쪽만 봤어요.','It’s the girl. I had her by the hand… She kept looking back.'),
        R('엄마가 거기서 기다리랬나 봐.','Her mother must have told her to wait there.')])
      return false
    }
    if(!facts.gaveBook){
      ops.aim(him,'Seong-ho','Hear him out','')
      if(!idle(ops)) return false
      him.still={x:him.x,d:him.d,face:'player'}
      if(ops.once('book',[S('곡식 창고로 돌아간 거다. 내가 데려오마.','She’s gone back to the grain store. I’ll fetch her.'),J('제가 갈게요.','I’ll go.'),
        S('이거 들고 있어라.','Hold on to this.'),S('너는 다시 세라. 다시 세면 맞을 때도 있다.','You count again. Sometimes it comes right the second time.')])) return false
      facts.gaveBook=1
      game.held='roster'
      game.emit('paper')
      him.still=null
      walk(ops,'mentor',[[-.8,159],[-1,142],[-10,140],[-18.4,136],[-20,120],[-19,88],[-18,60]],3.6)
      ops.save()
      return false
    }
    // Look at them, one family after the other. Say who it is.
    const family=families.map(all=>all.filter(name=>list.includes(name) && !facts.counted.includes(name))).find(all=>all.length)
    if(family){
      const faces=family.map(name=>ops.who(name)),mark=faces.at(-1),near=faces.filter(a=>distance(a,p)<7.5)
      ops.aim(mark,'','Count them again. Look at each family',facts.counted.length+' counted')
      // Up close a face fills more of what he sees.
      const seen=near.some(a=>Math.abs(Math.atan2(Math.sin(bearing(p,a)-p.yaw),Math.cos(bearing(p,a)-p.yaw)))<Math.max(.13,Math.min(1.2,.5/distance(a,p))))
      if(seen && idle(ops)){
        const [ko,en]=numbers[facts.counted.push(...family)-1],names=i=>family.map(name=>called[name][i]).join(', ').replace(/^./,c=>c.toUpperCase())
        ops.talk([J(names(0)+'.',names(1)+'.'),J(ko+'.',en+'.'),
          ...family[0]==='bereaved'?[H('…순아도 적어 주세요.','…Write Sun-a down too.'),J('네.','I will.')]:[]])
        // Whoever isn't busy with somebody else looks up.
        for(const a of faces) if(!a.pose) a.still={...a.still,face:'player'}
      }
      if(facts.counted.length>=3 && ops.once('far')) game.emit('shot',point(-14,96))
      return false
    }
    if(!idle(ops)) return false
    if(!facts.roof){
      facts.roof=1
      game.emit('blast',point(-10,60))
      light(ops,'camp','store')
      // Whoever he found on the way is walking out of the smoke.
      if(!facts.dugout){
        const man=ops.who('miller')
        Object.assign(man,{lift:0,wound:1,still:null})
        walk(ops,'miller',[[-15.6,126],[-13.4,138.6],[-3,141.6],[-1.3,148],[-1,158.6],[.4,163]],2.6)
      }
      ops.save()
    }
    if(!facts.dugout){
      const man=ops.who('miller')
      ops.aim(man,'','Somebody is in the water','')
      if(man.d<157 && man.path) return false
      if(ops.once('miller',[V('날 업고 나오셨어요. 그러곤 다시 들어가셨어요.','He carried me out. Then he went back in.'),
        ...deed(ops,'notebookTaken')?[J('…두 사람이라고 적혀 있었는데.','…The notebook said two people.'),V('연이는 물 뜨러 갔어요. 안 왔어요.','Yeon-i went for water. She didn’t come back.')]:[],
        V('지붕이 무너졌어요.','The roof came down.'),both])) return false
    }else{
      // Give him time to turn round and see the fire over there.
      ops.aim(point(-2.6,159),'','Look back over the river','')
      if(ops.elapsed('crash',dt)<1.8) return false
      if(ops.once('fell',[has(ops,'namil')?N('…지붕 내려앉는 소리다. 곡식 창고 쪽이야.','…That was a roof coming down. By the grain store.'):
        O('…지붕 내려앉는 소리예요. 곡식 창고 쪽이에요.','…That was a roof coming down. By the grain store.'),both])) return false
    }
    if(!idle(ops)) return false
    if(facts.gone) return true
    // He knows. So does the player.
    const teacher=ops.who('teacher')
    ops.aim(teacher,'The schoolmaster','Leave the roster with the schoolmaster','')
    if(ops.offer('give',teacher,'Give him the roster',{reach:2.5,hands:'papers'})){
      facts.gone=1
      game.held=null
      game.kind='long'
      game.ammo={long:6,short:9}
      ops.talk([J('이어서 세 주세요. 두 자리 비워 놓고요.','Carry on counting for me. Leave two places empty.'),A('돌아와서 직접 쓰시오.','Come back and write them yourself.')])
      return false
    }
    return false
  },
  skip(ops){
    Object.assign(ops.facts,{hour:'dusk',gaveBook:1,roof:1,gone:1})
    ops.facts.counted=roll(ops)
    light(ops,'camp','store')
    ops.game.kind='long'
  }
}

const both=J('…최 선생님이랑 그 애가 저 안에 있어요.','…Seong-ho and the girl are in there.')

// --- Back in --------------------------------------------------------------------
// The road is watched. The mill path and the fields behind the houses are not,
// or not by as many.
const watchers=[
  {at:[1.2,113],round:[[1.2,113,Math.PI,6],[-3.4,117,-.8,4]],lantern:true},
  {at:[-1.4,111.6],round:[[-1.4,111.6,0,9]]},
  {at:[-9.6,96],round:[[-9.6,96,-1.4,3],[-13.4,100,-1.2,4],[-7,105,.4,5]],lantern:true},
  {at:[-4,79],round:[[-4,79,-1.6,4],[-14,79.6,-1.2,4]],lantern:true},
  {at:[4.4,71],round:[[4.4,71,-1.2,8]]},
  {at:[-7.4,61.4],round:[[-7.4,61.4,-2,4],[-16.8,61,0,4],[-12,62.6,1.6,2]],lantern:true},
  {at:[-3.6,48],round:[[-3.6,48,-1.5,5],[-4.4,56,0,3]]}
]
const store=places.hollow,mouth=places.crawl,under=point(-11,47.3)
// Wood that answers when he knocks on it, all of it along the way round.
const boards=[point(-14.6,56.6),point(-14.6,44.2),point(-5.6,57.5),point(-7.4,70)]
const back={
  enter(ops){
    // The fallen from this afternoon are no news to anybody.
    for(const a of ops.people) if(a.side<=0 && !a.hp) a.noted=true
    const spots=arrive(ops.game,watchers.map(({at})=>point(...at)),{min:40})
    watchers.forEach(({round,lantern},i)=>{
      const [a]=ops.section('night',[[spots[i].x,spots[i].d,Math.PI]],{calm:true})
      Object.assign(a,{key:'night'+i,lantern:!!lantern,pace:1.7,round:round.map(([x,d,yaw,wait])=>({x,d,yaw,wait}))})
      ops.game.tags[a.key]=a
    })
    // He got as far as the hatch before the roof came down on it.
    Object.assign(ops.who('mentor'),{hidden:false,path:null,staged:true,x:mouth.x,d:46.6,yaw:Math.PI,still:null,duck:.9})
    hide(ops)
    Object.assign(ops.facts,{taps:0,heard:0,hush:0})
  },
  resume(ops){
    ops.stealth=true
    ops.game.held=null
    hold(ops)
    hide(ops)
  },
  update(ops,dt){
    const {facts,p,game}=ops,gap=distance(p,store)
    const loud=ops.tension
    if(p.d<164 && has(ops,'namil')) ops.chat('warned',[N('준서야! 저쪽엔 아직 군인들이 있어!','Jun-seo! There are still soldiers over there!'),J('알아요. 줄 잡고 있어요.','I know. Hold the rope for me.')])
    hold(ops)
    settle(ops,10)
    // The river can only be waded here. The far side of it, away from the lamps on the road.
    ops.aim(p.d>158?point(2.5,157.4):p.d>142.6?point(2.5,141.6):p.d>139 && p.x>-12?point(-15.6,138.2):p.d>120?point(-19.4,118):p.d>92?point(-19.6,90):gap>16?point(-17.4,63):mouth,p.d>142.6?'The shallows':p.d>120?'The mill path':'The grain store',facts.heard>2?'Tap back, or she won’t stop':'Go back for Seong-ho and the girl',
      loud?'They know somebody is here':facts.hush>0?'She has stopped. They are looking where you knocked. Move':gap<34?'Two taps mean “I’m here.” The soldiers can hear her too':
        p.d>150?'':'The road is watched. Lanterns see a long way, and see badly past their own light')
    facts.hush=Math.max(0,facts.hush-dt)
    // Two taps. He taught her that, and now she won't stop.
    if(gap<44 && !facts.hush){
      const t=ops.elapsed('taps',dt)
      if(t>5.5){
        facts.time.taps=0
        facts.taps++
        game.emit('knock',store)
        ops.notice(gap<20?'Two taps, under the store':'Two taps, somewhere ahead')
        if(gap<32 && !loud) overheard(ops)
      }
    }
    // Answer, and she knows. So does whoever is listening, but he comes here.
    if(gap<30) for(const [i,at] of boards.entries()) if(!facts.hush && ops.offer('answer'+i,at,'Tap twice',{reach:2.3,height:.7,front:.2})){
      facts.hush=26
      facts.heard=0
      facts.time.taps=0
      game.emit('knock',at)
      ops.once('hear',[J('…여기 있어. 나도 여기 있어.','…I’m here. I’m here too.')])
      for(const a of ops.enemies) if(a.calm && distance(a,at)<24) look(ops,a,point(at.x+(at.x<-14?1.2:0),at.d+.8),11)
    }
    return gap<8.4 && p.d<48.5 || distance(p,mouth)<2.6
  },
  skip(ops){
    Object.assign(ops.who('mentor'),{hidden:false,x:mouth.x,d:46.6,staged:true})
    Object.assign(ops.who('child'),{hidden:false,x:hiding.x,d:hiding.d})
  }
}
// Each time she taps and nobody answers, the man with the lantern is surer.
function overheard(ops){
  const {facts,game}=ops,n=++facts.heard
  const man=ops.enemies.filter(a=>a.calm && distance(a,store)<24).sort((a,b)=>distance(a,store)-distance(b,store))[0]
  if(!man || n<3) return
  if(n===3) ops.talk([X('…何の音だ。','…What’s that noise?')],true)
  if(n<8) return look(ops,man,point(-8.6,55.4),5.6)
  ops.talk([X('床の下だ！','Under the floor!')],true)
  raise(ops,man,'heard',store)
}
// He stands in the hatch with the floor on his back, lower with every number.
function hold(ops){
  const him=ops.who('mentor')
  lit(ops,true)
  Object.assign(him,{burden:Math.min(1,(ops.facts.n??0)/22),activity:'bareheaded',side:0,staged:true,duck:.72,yaw:Math.PI,x:-10.55,d:46.55,walk:0,aim:0,hidden:false,pose:'prop',unarmed:true,still:{x:-10.55,d:46.55,yaw:Math.PI}})
}
// Where she has got to, away from the heat.
const hiding=point(-12.6,52.7)
// Her mother told her to stay there. She doesn't run from a shot in the street,
// and least of all into the beam that shuts her in.
function hide(ops){
  const {x,d}=hiding
  Object.assign(ops.who('child'),{hidden:false,brave:true,path:null,dest:null,waypoint:null,still:{x,d,yaw:2.4,seated:true},x,d})
}
const roof={
  enter(ops){
    ops.set('hatchBeam','whole')
    ops.set('crawlWest','whole')
    Object.assign(ops.facts,{pulled:0,n:0})
  },
  resume(ops){
    ops.stealth=true
    ops.set('hatchBeam','whole')
    ops.set(ops.facts.has?'crawlEast':'crawlWest','whole')
    hold(ops)
    if(!ops.facts.has) hide(ops)
    ops.game.unseenBy=()=>crawlSpace(ops.p)
  },
  update(ops,dt){
    const {facts,p,game}=ops,him=ops.who('mentor'),girl=ops.who('child')
    hold(ops)
    if(!facts.spoke){
      ops.aim(him,'Seong-ho','Get to him','')
      if(distance(p,him)>3.2) return false
      facts.spoke=1
      ops.talk([J('최 선생님!','Seong-ho!'),S('…왔냐.','…There you are.'),S('애부터. 안쪽에 있다.','The girl first. She’s at the back.'),
        S('스물까지 센다. 그 안에 나와라.','I’ll count to twenty. Be out by then.')],true)
      ops.save()
      return false
    }
    if(!facts.out) counting(ops,dt)
    if(p.hp<=0) return false
    if(!facts.lifted){
      if(idle(ops) && ops.offer('beam',him,'Lift the beam off him',{time:2.6,reach:2.3,cost:.8,height:.9,hands:'aid'})){
        facts.lifted=1
        game.emit('wood',him)
        ops.talk([S('그만둬라. 내가 놓으면 다 무너진다.','Leave it. If I let go, it all comes down.')])
      }
    }
    if(!facts.has){
      // It is too dark to look for her. She can only be heard.
      const close=distance(p,girl)<2.7 && facts.answered
      // Whoever has tapped twice and still can't place her gets shown.
      ops.aim(facts.answered && (close || facts.taps>1 && facts.reply===undefined)?girl:crawlSpace(p)?null:under,'',facts.answered?'Go to the tapping':'Crawl in. Tap, and listen','C to crouch')
      if(facts.reply!==undefined){
        facts.reply+=dt
        if(facts.reply>1.1){
          facts.reply=undefined
          facts.answered=1
          game.emit('knock',girl)
          ops.notice('Two taps, '+whereabouts(p,girl),4)
        }
      }else if(!close && crawlSpace(p) && ops.offer('tap',point(p.x+Math.sin(p.yaw),p.d+Math.cos(p.yaw)),'Tap twice',{reach:3,front:-1,height:.5})){
        facts.reply=0
        facts.taps=(facts.taps??0)+1
        game.emit('knock',p)
      }
      if(!close) return false
      if(ops.once('told to stay',[C('엄마가 여기 있으랬어요.','Mama said to stay here.'),J('알아. 잘 기다렸어.','I know. You waited very well.'),
        C('엄마가 늦어요.','Mama’s late.'),J('…난 안 늦었지?','…I’m not, though. Am I?'),C('…조금요.','…A little.')])) return false
      if(ops.game.queue.length>1) return false
      if(ops.offer('take',girl,'Hold out your hand',{time:1,reach:2.6,front:-.1,height:.6,hands:'assist'})){
        facts.has=1
        girl.brave=false
        ops.talk([J('엄마한텐 내가 말할게. 데리고 간다고.','I’ll tell your mama myself. That you’re with me.')])
        carry(ops,'child')
        game.kind='short'
        game.ammo.short=9
        // The way he came is gone. The boards on the other side have burnt through.
        ops.set('crawlEast','whole')
        ops.set('crawlWest','burnt')
        game.emit('blast',point(-9,49.8))
        ops.save()
      }
      return false
    }
    ops.solemn=true
    ops.aim(p.d>44.9?point(-11.2,44.1):him,'','Get her out','')
    if(p.d<49 && ops.once('last',[S('…그래. '+numbers[total(ops)-1][0]+'. 다 됐다.','…There. '+numbers[total(ops)-1][1]+'. That’s everybody.'),J('하나 더 있어요. 선생님이요.','There’s one more. You.'),
      S('…세는 사람은 안 센다니까.','…I told you. The one counting doesn’t count.')])) facts.out=1
    if(p.d>44.9 || !facts.out) return false
    if(!idle(ops) && ops.elapsed('bye',dt)<9) return false
    // The number he has been keeping back.
    if(ops.once('twenty',[S('스물.','Twenty.')])) return false
    return ops.elapsed('let go',dt)>1.5
  },
  leave(ops){
    const him=ops.who('mentor'),{game}=ops
    game.unseenBy=null
    Object.assign(him,{staged:false,hp:0,down:1,vital:false,still:null,pose:null})
    lit(ops,false)
    game.emit('blast',point(-10.4,48))
    ops.set('hatchFall','whole')
    ops.talk([C('…아저씨.','…Mister.'),J('보지 마. 꽉 잡아.','Don’t look. Hold on tight.')],true)
  },
  skip(ops){
    Object.assign(ops.facts,{has:1,spoke:1})
    lit(ops,false)
    Object.assign(ops.who('mentor'),{hp:0,down:1,vital:false,pose:null})
    ops.set('hatchFall','whole')
    ops.set('crawlWest','burnt')
    carry(ops,'child')
    ops.game.kind='short'
  }
}
// He counts as fast as he said he would, up to nineteen. Then he stays there
// for as long as his back does.
function counting(ops,dt){
  const {facts,p,game}=ops,t=ops.elapsed('count',dt)
  if(t<2.1) return
  facts.time.count=0
  const n=facts.n=(facts.n??0)+1
  if(n===9) game.emit('blast',point(-9.6,51))
  if(n>26){
    p.hp=0
    game.emit('blast',point(p.x,p.d))
    game.emit('hurt',null)
    return
  }
  if(!idle(ops) || n%2 && n<14) return
  if(n===22) ops.talk([S('…아직 열아홉이다.','…Still nineteen.')])
  else ops.talk([S('…'+numbers[Math.min(n,19)-1][0]+'.','…'+numbers[Math.min(n,19)-1][1]+'.')])
}
const total=ops=>roll(ops).length+1

// Every lantern in the village runs toward that noise, and the road is empty
// for as long as they stand looking at it. He goes out by the other side, and
// the girl nobody could get a word out of tells him where they are.
const inward=[
  [[1.2,99],[1.4,84],[-1,66],[-6.4,58.6,16],[-6.4,66,6]],
  null,
  [[-14,84],[-15.8,66],[-9.6,58.4,18],[-9.6,64,6]],
  [[-6.4,70],[-8,59.4,18],[-12,62,5]],
  [[1,64],[-4.6,59,18],[-4.6,64,6]],
  [[-11,59,18],[-14,62,5]],
  [[-4.6,55.4],[-4.4,58.4,18],[-3.4,62,6]]
]
const friends=['namil','deokjae','mansu','scout',...riflemen]
const school=point(17.6,70.4),corner=point(17.7,84.6)
const after=[C('아저씨. 스물 다음은 뭐예요?','Mister. What comes after twenty?'),J('…스물하나.','…Twenty-one.')]
const run={
  enter(ops){
    const {game,facts}=ops
    for(const [i,way] of inward.entries()){
      const a=ops.who('night'+i)
      if(!a?.hp || !a.calm || !way) continue
      Object.assign(a,{round:way.map(([x,d,wait=0])=>({x,d,yaw:Math.PI,wait})),leg:0,pace:3.5,curious:null,waypoint:null,waitFrom:null,notice:0})
    }
    // Four more come up from the pines to see what fell.
    const spots=arrive(game,[[-4,14],[-2,13],[0,15],[2,13.4]].map(([x,d])=>point(x,d)),{min:28})
    const men=ops.section('hunt',spots.slice(0,game.difficulty==='story'?2:4).map(({x,d})=>[x,d,0]),{calm:true})
    for(const [i,a] of men.entries()) Object.assign(a,{lantern:!i,pace:3.1,round:[{x:-4.6+i*.7,d:22,yaw:0,wait:3+i*.4},{x:-6+i,d:37,yaw:0,wait:1},{x:-9+i*1.2,d:43,yaw:0,wait:9},{x:-2+i,d:47,yaw:0,wait:3},{x:0+i,d:70,yaw:0,wait:9}]})
    game.emit('signal',men[0])
    facts.step=0
    ops.save()
  },
  resume(ops){
    ops.stealth=true
    ops.facts.warn=0
  },
  update(ops,dt){
    const {facts,p,game}=ops,loud=ops.tension
    settle(ops,9)
    toll(ops)
    for(const name of friends){
      const a=ops.who(name)
      if(a?.hp && !a.path && !a.guardPoint && a.d<140) ops.stay(a,a.x,a.d,Math.PI)
    }
    // The others come back over to the near side, as far as the bank.
    if((p.d>100 || loud) && !facts.called){
      facts.called=1
      for(const [name,x] of [['namil',4.6],['deokjae',8],['mansu',-4.6],['scout',-8],['rifle0',-12.4],['rifle1',12.4],['rifle2',.8]]) if(ops.who(name)?.hp){
        const a=ops.who(name)
        a.still=null
        ops.send(a,[[0,159],[0,142],[x,134.4]],4.4,{errand:true})
      }
    }
    const ahead=p.d>=144?north:p.d>=131?point(-2.2,146):p.d>=118?point(-2.2,134):p.d>=104?point(4.2,121):p.d>=90?point(11.4,111):
      p.x>13 && p.d>66?facts.clear||loud?point(17.4,93):corner:p.x>-5?school:point(-3.6,44.6)
    const waiting=ahead===corner
    ops.aim(ahead,p.d>118?'The river':p.d>90?'The crossroads':'Behind the school',waiting?'Wait until she taps':'Get her to the river',
      loud?'Don’t stop. Shoot only to make them duck':waiting?'She can see behind you':p.d>118?'Run':'They are all looking at the fire. Stay low')
    if(!facts.patrol && p.x>13 && p.d>73 && p.d<90){
      facts.patrol=1
      const at=arrive(game,[point(3,103),point(4.4,104.4)],{min:22})
      for(const [i,a] of ops.section('fence',at.map(({x,d})=>[x,d,Math.PI]),{calm:true}).entries())
        Object.assign(a,{lantern:!i,pace:1.9,round:[{x:8+i*1.4,d:95.6,yaw:1.9,wait:.4},{x:13.2+i*1.5,d:92.8,yaw:1.8,wait:3.4},{x:6+i*1.4,d:96.4,yaw:-1.6,wait:.4},{x:-3+i*1.4,d:92,yaw:-1.6,wait:4},{x:-4+i*1.4,d:74,yaw:-1.6,wait:14}]})
    }
    if(facts.patrol && !facts.clear && !loud){
      const pair=ops.standing('fence')
      if(pair.some(a=>a.d<99) && idle(ops)) ops.once('hush',[C('…와요.','…Someone’s coming.')])
      if(waiting && ops.said('hush') && idle(ops) && ops.elapsed('hush',dt)>2.6) ops.once('after twenty',after)
      if(!pair.length || pair.every(a=>a.leg===3 || a.leg===4 || a.leg===2 && a.x<10)){
        facts.clear=1
        game.emit('knock',p)
        ops.notice('Two taps on your shoulder',4)
        ops.save()
      }
    }
    // Once he is on the open bank somebody sees him, and then everybody does.
    if(p.d>124 && !facts.seen){
      facts.seen=1
      const chase=arrive(game,[point(-1.6,98),point(.4,97),point(2.2,98.6),point(-3.4,99.4),point(4,97.6)],{min:24}).slice(0,game.difficulty==='story'?3:5)
      const men=ops.section('chase',chase.map(({x,d})=>[x,d,0]))
      for(const [i,a] of men.entries()) ops.send(a,[[-3+i*1.6,110],[-2.6+i*1.3,122]],4,{errand:'wary'}),a.cooldown=1.6+i*.5
      for(const a of ops.enemies) if(a.calm && a.d>80) raise(ops,a,'call',p)
      game.emit('signal',men[0])
      ops.talk([X('川だ！川へ行ったぞ！','The river! They’re at the river!')],true)
    }
    // She can see behind him. He can't.
    if(ops.elapsed('warn',dt)>3.2 && idle(ops)){
      const foe=ops.enemies.filter(a=>distance(a,p)<(a.calm?17:30) && game.field.visible(a,p,1.5,1.2)).map(a=>{
        const off=Math.atan2(Math.sin(bearing(p,a)-p.yaw),Math.cos(bearing(p,a)-p.yaw))
        return {a,off}
      }).filter(({off})=>Math.abs(off)>.75).sort((u,v)=>distance(u.a,p)-distance(v.a,p))[0]
      if(foe){
        facts.time.warn=0
        const [ko,en]=Math.abs(foe.off)>2.3?['뒤에요!','Behind us!']:foe.off<0?['왼쪽!','Left!']:['오른쪽!','Right!']
        ops.talk([C(ko,en)],true)
      }
    }
    // No time to ask it behind the fence. Then she asks it in the river.
    if(p.d>145 && idle(ops)) ops.once('after twenty',after)
    // Two short, one long. That is where the rope is.
    const w=ops.elapsed('call',dt),him=ops.who('namil')
    if(w>7 && p.d>92){
      facts.time.call=0
      game.emit('whistle',him?.hp?him:point(0,135))
    }
    if(p.d>129) ops.chat('rope',[has(ops,'namil')?N('여기다! 줄 잡아!','Over here! Grab the rope!'):O('여기예요! 줄 잡아요!','Over here! Grab the rope!')])
    if(p.d<159.6) return false
    for(const unit of ['night','hunt','fence','chase']) ops.breakOff(unit,point(0,60))
    return true
  },
  leave(ops){
    ops.talk([C('…다 왔어요?','…Are we there?'),J('응. 다 왔어.','Yes. We’re there.')])
    for(const name of friends) if(ops.who(name)?.hp){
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
// The player sits on the north log. The child is on the ground between him and
// the fire, and Sun-a's mother beside her: all three are in front of him.
const ring={teacher:[-.2,190.4],bonggu:[-4.6,187.2],geumsun:[-5,186.3],buni:[-4,186.4],makdong:[-3.2,185.7],makmother:[-2.2,185.4],granny:[-4.15,188.2],
  bokrye:[-.6,186.8],millgirl:[.8,187.6],miller:[1.6,188.5],okbun:[.7,190.2],bereaved:[-3.25,189.3],namil:[2.6,187.2],deokjae:[1.8,186.2],mansu:[.6,185.8],scout:[3.2,188.6]}
const seat=point(-1.15,190.2),hers=point(-2.45,189.1)
// Nobody does the same thing at a fire.
const doing={
  bonggu:{pose:'warm'},geumsun:{holding:'bowl',seated:true},buni:{pose:'warm'},makdong:{pose:'sleep'},bokrye:{pose:'stir'},
  millgirl:{holding:'bowl',seated:true},miller:{pose:'warm'},namil:{holding:'rope',seated:true},okbun:{holding:'jacket',seated:true}
}
const hearth={
  enter(ops){
    const {facts,game}=ops
    for(const [name,[x,d]] of Object.entries(ring)) if(ops.who(name)?.hp && ops.who(name).d>150){
      Object.assign(ops.who(name),{pose:null,holding:null})
      walk(ops,name,[[x*.5,178],[x,d]],3)
    }
    if(facts.back) game.kind=''
  },
  resume(ops){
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
      ops.talk([...mourning(ops),A('두 자리 비어 있소.','There are still two empty places.')])
      ops.save()
      return false
    }
    const teacher=ops.who('teacher')
    if(!facts.wrote){
      ops.aim(teacher,'The schoolmaster','Write down who didn’t come','')
      if(closing(ops) && ops.offer('write',teacher,'Take the roster and write his name',{time:2.4,reach:2.6,height:.8,hands:'papers'})){
        facts.wrote=1
        game.held='roster'
        game.emit('chalk')
        // Whoever of them has already come up from the bank.
        const crew=['namil','deokjae','mansu'].find(name=>has(ops,name) && within(ops,ops.who(name),5))
        ops.talk([J('최성호.','Choi Seong-ho.'),...crew?[{namil:N,deokjae:K,mansu:M}[crew]('…형님은 자기는 안 세는데.','…He never counts himself.')]:[A('…자기는 안 세는 사람이라 들었소.','…I heard he never counted himself.')],
          J('이제 제가 세니까요.','I’m the one counting now.')])
        ops.save()
      }
      return false
    }
    // Somebody has to keep the fire going while people talk.
    const n=facts.branches??0,far=!!facts.sat
    if(n<(far?6:2) && !(ops.clock-ops.fed<3.5) && !idle(ops) && !game.lesson && (far || distance(p,fire)<3.4) && ops.offer('branch'+n,fire,'Put a branch on the fire',{time:1.6,reach:4.6,front:far?-1:.2,height:.4,cost:2,hands:'feed'})){
      facts.branches=n+1
      ops.fed=ops.clock
      game.emit('wood',fire)
    }
    if(!facts.ate && ops.said('rice2')) ops.aim(ops.who('bokrye'),'','Sit down and eat something','')
    if(facts.ate?!idle(ops):!closing(ops)) return false
    if(!facts.ate){
      game.held=null
      if(ops.once('rice2',[facts.riceLost?R('강이 반 먹었어. 나머진 드셔.','The river had half. You have the rest.'):R('댁들 쌀이라니까. 다 먹어요.','I told you, it’s your rice. Eat up.'),
        ...has(ops,'gran')&&deed(ops,'jarCarried')?[G('간장도 있다. 네가 지고 온 거다.','There’s soy sauce too. You carried it here yourself.')]:[]])) return false
      game.held='rice'
      ops.aim(girl,'','There is one rice ball left','')
      if(ops.offer('feed',girl,'Give it to her',{reach:2.5,height:.5,hands:'assist'})){
        facts.ate=1
        game.held=null
        girl.holding='rice'
        ops.talk([J('난 벌써 먹었지.','I’ve already eaten.'),C('…반으로 나누면 두 개예요.','…If you break it, there are two.')])
        ops.save()
      }
      return false
    }
    if(!facts.sat){
      // He has heard that before. It takes him a moment.
      if(ops.elapsed('half',dt)<2.6) return false
      facts.sat=1
      ops.seat={...seat,eye:1.04,fixed:true,face:point(-2.3,188.7)}
      girl.still={x:hers.x,d:hers.d,face:'player',seated:true}
      ops.talk([J('이름이 뭐야?','What’s your name?'),
        C('말하면 잡아간댔어요. 적어 간댔어요.','Mama said if I tell, they’ll take us. They’ll write it down.'),
        J('그건 저 사람들 종이고.','That was their paper.'),C('이건요?','And this one?'),
        J('여기 적힌 사람은, 없어지면 내가 찾으러 가.','If anybody written in this one goes missing, I go and look for them.'),
        // A quarter from the spring, and the quarter he kept.
        ...deed(ops,'chalkShared') && ops.who('buni')?.hp?[U('이것도 써요. 붙이면 도로 반이에요.','Use mine too. Put them together and it’s half a stick again.')]:[],
        J('분필이 반 토막 남았네. 네 이름부터 써 볼까?','Half a stick of chalk left. Shall we start with your name?'),
        C('미나예요. 제 이름은 미나예요.','Mi-na. My name’s Mi-na.')])
      return false
    }
    if(!facts.lesson){
      facts.lesson=1
      game.lesson=new Lesson(true)
      // He says what each stroke is while they draw it.
      ops.talk([J('이건 입. 이건 선 사람. 이건 앉은 사람.','This is a mouth. A man standing. A man sitting down.'),
        C('앉아서 뭐 해요?','What’s he doing down there?'),J('…쉬어.','…Resting.')])
      return false
    }
    if(game.lesson) return false
    if(ops.once('after',[C('아저씨, 우리나라도 언젠가 독립해요?','Mister, will Korea ever be free?'),J('언제일진 나도 몰라.','I don’t know when.'),
      J('내 동생이 선생님이 되고 싶어 했어.','My little sister wanted to be a teacher.'),C('이름이 뭔데요?','What’s her name?'),J('…은지.','…Eun-ji.'),
      C('써 봐요.','Write it.'),J('…다음에.','…Next time.')])) return false
    if(!idle(ops) || ops.elapsed('end',dt)<2.4) return false
    if(ops.once('promise',[J('깨워 준다고 해 놓고, 자는 걸 두고 떠났어.','I promised to wake her. Then I left while she was asleep.'),
      C('…저는 깨워 줄 거죠?','…You’ll wake me, won’t you?'),J('응. 깨워 줄게.','Yes. I’ll wake you.')])) return false
    return ops.elapsed('night',dt)>1.5 && ops.cut('Before dawn')
  }
}

// --- Before it gets light ----------------------------------------------------------
// He left one child asleep, once. Nobody is left asleep this time.
const asleep=[['makdong',J('갑수야. 일어나.','Gap-su. Wake up.')],['buni',J('분이야.','Bun-i.')],['geumsun',J('금순아.','Geum-sun.')],['bonggu',J('봉구야.','Bong-gu.')],
  ['millgirl',J('연이야.','Yeon-i.')]]
// What she has seen over there: men with lanterns, going along the far bank.
const lanterns=[[-20.5,135],[-25,136],[-31,135]]
const searching=ops=>lanterns.forEach(([x,d],i)=>ops.prop('search'+i,'light',x+1.4*Math.sin(ops.clock*.12+i*2),d,{y:1.05,size:2}))
const wake={
  from:[-1.1,185.6,-2.8,-.05],hour:'dawn',place:'Before dawn',
  enter(ops){
    for(const [name,[x,d]] of Object.entries(ring)){
      const a=ops.who(name)
      if(!a?.hp || a.d<150) continue
      Object.assign(a,{x,d})
      settleDown(ops,name,x,d)
    }
    const girl=ops.who('child')
    for(const a of [...asleep.map(([name])=>ops.who(name)),girl]) if(a?.hp && a.d>150) Object.assign(a,{pose:'sleep',holding:null,still:{...a.still,seated:false}})
    ops.facts.woken=[]
  },
  resume(ops){
    ops.game.kind=''
  },
  update(ops,dt){
    const {facts,p}=ops,girl=ops.who('child')
    searching(ops)
    if(!facts.leaving){
      facts.leaving=1
      const her=ops.who('okbun')
      her.pose=her.holding=null
      her.still={x:-1.7,d:183,face:'player'}
      ops.talk([O('강 건너에 등불이 보여요. 지금 떠나야 돼요.','There are lanterns across the river. We have to leave now.'),
        O('애들은 곤히 자요. 그냥 업고 갈까요?','The children are fast asleep. Shall we just carry them?'),
        J('아뇨. 깨워야 돼요. 한 명도 빼지 말고요.','No. We wake them. Every single one.')])
    }
    if(!idle(ops) && !facts.woken.length) return ops.aim(ops.who('okbun'),'','Hear what Ok-bun has seen',''),false
    const left=asleep.filter(([name])=>ops.who(name)?.hp && ops.who(name).d>150 && !facts.woken.includes(name))
    if(left.length){
      ops.aim(left.map(([name])=>ops.who(name)).sort((a,b)=>distance(a,p)-distance(b,p))[0],'','Wake all the children',left.length+1+' still asleep')
      for(const [name,line] of left) if(ops.offer('wake-'+name,ops.who(name),'Wake '+called[name][1],{time:.5,reach:2.1,front:.3,height:.3,hands:'assist'})){
        facts.woken.push(name)
        rouse(ops,name)
        ops.talk([line])
      }
      return false
    }
    if(!facts.up){
      ops.aim(girl,'Mi-na','Wake Mi-na','')
      if(idle(ops) && ops.offer('wake',girl,'Wake Mi-na',{time:.7,reach:2.1,front:.3,height:.3,hands:'assist'})){
        facts.up=1
        rouse(ops,'child')
        ops.talk([J('미나야. 일어나. 같이 가자.','Mi-na. Wake up. We’re going together.')])
      }
      return false
    }
    ops.aim(girl,'Mi-na',undefined,'')
    if(!idle(ops) || ops.elapsed('yawn',dt)<1.6) return false
    if(ops.once('kept',[C('…진짜 깨워 줬네.','…You really did wake me.'),J('약속했잖아.','I promised.')])) return false
    return ops.elapsed('dawn',dt)>3
  }
}
function rouse(ops,name){
  const a=ops.who(name)
  Object.assign(a,{pose:null,still:{x:a.x,d:a.d,face:'player'}})
}
function settleDown(ops,name,x,d){
  settleAs(ops,name,{at:[x,d],face:fire,...doing[name]??{seated:true}})
}
export const waterside={ford,count,back,roof,run,hearth,wake}
export {hill,shallows}
