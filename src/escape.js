import {bearing,clamp,distance,point} from './field.js'
import {corridorLamps,openCells} from './world.js'
import {keyHook,packetHook,doors} from './prisonYard.js'
import {look} from './sentries.js'
import {arrive} from './arrivals.js'

// The night of the fire. Most of the guards are upstairs with buckets. Two
// walk the block, one minds the keys and one stands at the gate. Nobody has to
// be shot, and nobody else has to be let out. Both are up to the player.
const G=(ko,en)=>'Guard|'+ko+'|'+en
const J=(ko,en)=>'Jun-seo|'+ko+'|'+en

// Who is behind which door, and what they can still do.
const inmates={
  cell0:{deed:'prisonerFreed',door:'cellE0',speed:2.3,line:'Prisoner|봄이오? 밖은 봄이오?|Is it spring? Is it spring out there?'},
  cell1:{deed:'printerFreed',door:'cellW1',speed:2.1,line:'Printer|손은 이래도 다리는 멀쩡해요. 갑시다.|My hands are ruined. My legs still work. Let’s go.'},
  cell2:{deed:'teacherFreed',door:'cellE2',speed:2.9,line:'Schoolmaster|저들 말은 내가 할 줄 아오. 쓸 데가 있을 거요.|I speak their language. It may be some use.'},
  cell4:{deed:'studentFreed',door:'cellE4',speed:2.2,line:'Student|진짜 열렸어요? 진짜예요?|Is it really open? Really?'},
  cell5:{deed:'boatmanFreed',door:'cellW5',speed:2.7,line:'Boatman|앞장서게. 난 발소리 안 내.|Lead on. I don’t make a sound.'},
  cell6:{deed:'porterFreed',door:'cellE6',speed:2.6,line:'Porter|빗장은 나한테 맡겨. 쌀가마보다 가벼워.|Leave the bar to me. It’s lighter than a sack of rice.'}
}
const rounds={
  // Down the block and back, looking into the cells.
  search1:[{x:-.55,d:33.5,wait:1.2},{x:-.6,d:24.2,wait:3.6,yaw:-2.6},{x:-.5,d:15,wait:2.2,yaw:-1.57},{x:-.5,d:5.5,wait:2.6,yaw:Math.PI}],
  search2:[{x:.6,d:35,wait:2.4},{x:.7,d:29.5,wait:2.6,yaw:-1.2},{x:.6,d:18.5,wait:2.6,yaw:1.57},{x:.55,d:8,wait:2,yaw:1.57}],
  yard1:[{x:-3.2,d:47.5,wait:3.2,yaw:Math.PI},{x:-11.6,d:50.2,wait:2.2,yaw:0},{x:-11.2,d:65.6,wait:3,yaw:1.57},{x:-2.6,d:64.2,wait:2.4,yaw:Math.PI}],
  yard2:[{x:12.4,d:48.2,wait:2.8,yaw:0},{x:12.2,d:56.6,wait:2.6,yaw:-1.57},{x:12.2,d:66.8,wait:3.4,yaw:Math.PI},{x:3.4,d:65.8,wait:2.2,yaw:-1.57}],
  keys:[{x:-3,d:43.2,wait:6.5,yaw:-2.3},{x:-5.7,d:41.2,wait:3,yaw:-1.57},{x:-2.2,d:40.4,wait:4,yaw:0}]
}
const outside=a=>a.d>72.7 || a.x>16.5
const trees=point(6,85)

// How much light falls on someone, 0 to 1. A lantern carried close finds
// anyone in front of it, including people inside the cells.
function light(ops,p,a){
  const {game}=ops
  if(a?.lantern){
    const range=distance(a,p)
    if(range<4.6 && Math.cos(bearing(a,p)-a.yaw)>.5) return 1
  }
  const now=game.p===p && game.clock-(p.shotAt??-9)<.6
  if(now) return 1
  if(Math.abs(p.x)>2.62 && p.d<36) return .1
  let value=p.d>36 && p.d<45?(p.x<-1.2?.75:.08):p.d<36?.18:.12
  for(const lamp of corridorLamps){
    if(game.brokenLamps?.has(lamp.d) || Math.abs(lamp.d-p.d)>7) continue
    // Walls keep the light of a room or a corridor to itself.
    if((lamp.d<36)!==(p.d<36) || p.d<45.1 && lamp.d>45.1) continue
    value=Math.max(value,1-Math.max(0,distance(lamp,p)-1.7)/4.4)
  }
  return clamp(value,0,1)
}

// A bucket crew comes in from the pump road. The gate has to open for them.
const crew=[['crew1',-.8,86,1.2],['crew2',.8,87.4,.2]]
function buckets(ops,dt){
  const {facts,p}=ops,time=ops.elapsed('crew',dt)
  if(!facts.crew){
    if(time<16 || facts.alarm || outside(p) || ops.passable('gate')) return
    facts.crew=1
    for(const [name,x,d,wait] of crew) ops.cast(name,'enemy',x,d,{side:-1,unit:'crew',calm:true,lantern:name==='crew1',yaw:Math.PI,pace:2.5,leg:0,
      round:[{x:x*.6,d:74.2,wait:1.6},{x:x*.8,d:69.6,wait},{x:x<0?-1.3:1.3,d:55.6,wait:7,yaw:Math.PI},{x:-3.6+x*.4,d:47,wait:.4},{x:-3.2,d:42.6+x,wait:60,yaw:Math.PI}]})
    ops.talk([G('開けろ！ 水を運んで来た！','Open up! We’ve brought the buckets!')])
    return
  }
  const men=crew.map(([name])=>ops.who(name)).filter(a=>a?.hp>0)
  if(facts.crew===1 && men.some(a=>a.d<75.4)){
    facts.crew=2
    ops.set('gate','open',men[0])
    ops.game.emit('door',point(0,72))
    ops.chat('gap',J('문이 열렸다. 지금이면…','The gate’s open. If we’re quick…'))
  }
  // The man at the gate shuts it behind them, unless somebody gives him
  // something else to look at.
  const gateman=ops.who('gateman')
  if(facts.crew===2 && gateman?.hp && gateman.calm && distance(gateman,point(0,72))<5 && ops.elapsed('open',dt)>13 &&
    ![p,...ops.people].some(a=>a.hp && !a.hidden && Math.abs(a.x)<1.9 && Math.abs(a.d-72)<1.6)){
    facts.crew=3
    ops.set('gate','barred',gateman)
    ops.game.emit('door',point(0,72))
  }
}

function free(ops,id,word){
  const a=ops.who(id),{door,speed,line}=inmates[id]
  ops.set(door,'open',ops.p)
  Object.assign(a,{cellD:null,guided:true,speed,seated:false,dest:null,freed:true})
  ops.join(id)
  ops.once('free'+id,[word??line])
  ops.save()
}
const freed=ops=>Object.keys(inmates).filter(id=>ops.who(id).freed)
const locked=ops=>Object.keys(inmates).filter(id=>!ops.who(id).freed)

function patrol(ops,name,x,d,round,props={}){
  return ops.cast(name,'enemy',x,d,{side:-1,unit:'watch',calm:true,lantern:true,yaw:Math.PI,round:rounds[round],leg:0,fixed:false,...props})
}
// The watch of the yard. Whoever fell inside stays fallen.
function manYard(ops){
  for(const [name,round,x,d] of [['watch1','yard1',-3,48],['watch2','yard2',12,50]]){
    const a=ops.who(name)
    if(a){
      if(a.hp>0 && !a.fled) Object.assign(a,{round:rounds[round],leg:0,waitFrom:null,waypoint:null})
    }else patrol(ops,name,x,d,round)
  }
  gatekeeper(ops)
}
// He has been out there all night, not since somebody opened a door.
function keeper(ops){
  if(!ops.who('keeper')) ops.cast('keeper','enemy',-3,43.2,{side:-1,unit:'keeper',calm:true,yaw:-2.3,round:rounds.keys,leg:0})
}
function gatekeeper(ops){
  if(!ops.who('gateman')) ops.cast('gateman','enemy',1.7,69.6,{side:-1,unit:'watch',calm:true,yaw:Math.PI,fixed:true,keeps:true})
}
const watch=ops=>['watch1','watch2'].map(id=>ops.who(id)).filter(a=>a?.hp>0 && !a.fled)

// Pull a man down from behind. Close, slow and silent.
function takedown(ops){
  for(const a of ops.enemies){
    if(!a.calm || a.notice>.6 || distance(a,ops.p)>1.7) continue
    if(Math.cos(bearing(a,ops.p)-a.yaw)>-.1) continue
    if(!ops.offer('down'+a.seed,a,'Drag him down from behind',{time:.85,reach:1.6})) continue
    Object.assign(a,{hp:0,calm:false,quietly:true,notice:0,noted:false})
    ops.game.emit('fall',a)
    ops.game.emit('breath')
    return true
  }
}

// Shots carry to the men in the yard. They come at a run, through the doors.
function answerAlarm(ops,dt){
  const {facts,clock}=ops
  if(!facts.alarm || facts.relief) return
  if(ops.elapsed('alarm',dt)<9) return
  facts.relief=1
  // In from the road while he is in the yard. Out after him once he isn't.
  const yard=ops.p.d>44 && ops.p.d<70,past=ops.p.d>=70
  const spots=arrive(ops.game,(yard?[[-1,79],[1.2,80.5]]:[[-3.2,48],[-4.6,49.2]]).map(at=>point(...at)),{min:9}).map(at=>[at.x,at.d])
  const men=ops.section('relief',spots,{lantern:true})
  if(ops.p.d>44) ops.set('gate','open',men[0])
  else ops.set('yard','open',men[0])
  const {p}=ops
  for(const [i,a] of men.entries()){
    ops.send(a,past?[[i?1:-1,64],[i?1:-1,69],[i?1.4:-1.4,75]]:yard?[[i?1:-1,74],[i?1.4:-1.4,69]]:[[-4,46.5],[-3,43],[-1.9,40],[0,38.6],[i?.6:-.6,34]],3.6,{errand:'bold'})
    a.rally=point(p.x,p.d)
  }
  ops.game.emit('signal',men[0])
  ops.talk([G('こっちだ！ 囚人が逃げるぞ！','Over here! Prisoners are getting out!')],true)
  ops.notice('Two more guards coming on foot')
}

const sweep={
  skip(ops){ops.set('corridor','open')},
  enter(ops){
    const {guard}=ops.game.tags
    // They have to find him before they understand anything.
    guard.noted=true
    ops.facts.alarm=0
    patrol(ops,'watch1',-.5,39.4,'search1')
    patrol(ops,'watch2',.5,41,'search2')
    keeper(ops)
  },
  resume(ops){
    ops.stealth=true
    if(ops.facts.time.sweep>.5) ops.set('corridor','open',ops.who('watch1'))
  },
  alarm(ops){ops.talk([G('誰だ！ 動くな！','Who’s there? Don’t move!')],true)},
  update(ops,dt){
    const {p,facts,game}=ops,[a,b]=['watch1','watch2'].map(id=>ops.who(id))
    const guards=watch(ops)
    // They are heard at the door before it opens.
    if(ops.elapsed('sweep',dt)>.5 && !ops.passable('corridor')) ops.set('corridor','open',a)
    if(a.calm && a.leg>=1 && ops.chat('find',[
      G('おい、しっかりしろ！ …駄目だ。','Hey, stay with me! …He’s gone.'),
      G('拳銃がない。中を探せ。','His pistol’s missing. Search the cells.')
    ])) ops.save()
    if(a.calm && a.leg>=2) ops.chat('warn','Printer|숨어요. 빈방으로. 등불만 피하면 돼요.|Hide. In an empty cell. Just keep out of the lantern light.')
    takedown(ops)
    answerAlarm(ops,dt)
    // Both men have walked past, or there is nobody left to walk.
    const clear=p.d>31.5 && guards.every(g=>g.calm && g.d<p.d-3)
    const beaten=!guards.length
    const over=!ops.tension && guards.every(g=>g.leg>=g.round.length-1 || g.d<12)
    ops.aim(p.d<30?point(0,33):packetHook,'Open door','Get past the guards',
      ops.tension?'Shoot out a lamp and move · More guards will come':
        light(ops,p)>.4?'You are in the light · Hold C to stay low, or use an open cell':'In the dark · Let the lanterns pass')
    return p.d>31 && (clear||beaten) || p.d>34.2 && over
  }
}

const cells={
  enter(ops){
    ops.facts.packet=1
    ops.facts.alarm=0
    for(const a of watch(ops)){
      // They finish the block and go back out through the guardroom.
      a.round=[{x:.2,d:34.4,wait:.4},{x:0,d:38.6,wait:.2},{x:-2.2,d:40,wait:.2},{x:-4,d:43.9,wait:1.4,yaw:0},...rounds[a.key==='watch1'?'yard1':'yard2']]
      Object.assign(a,{leg:0,waitFrom:null,waypoint:null,pace:1.7})
    }
    gatekeeper(ops)
    keeper(ops)
  },
  resume(ops){
    ops.stealth=true
    // Ten nights with a nail. He has been standing behind an open door since the bell.
    if(ops.game.deeds.has('nail') && !ops.who('cell6').freed) free(ops,'cell6','Porter|핀이 빠졌네. 자네 못이 밥값은 했어.|The pin’s out. That nail of yours was worth its weight in rice.')
  },
  alarm(ops){ops.talk([G('鍵を守れ！','Guard the keys!')],true)},
  update(ops,dt){
    const {facts,p}=ops
    takedown(ops)
    answerAlarm(ops,dt)
    // Once they are back in the open air they walk the yard and nothing else.
    for(const a of watch(ops)) if(a.calm && a.d>46 && a.round.length>4){
      Object.assign(a,{round:rounds[a.key==='watch1'?'yard1':'yard2'],leg:0,pace:null,waitFrom:null})
    }
    if(a_near(ops,'keeper',9)) ops.chat('grumble',G('水だ、水を運べ！ …俺はここから動けん。','Water, bring water! …And I’m stuck in here.'))
    if(!facts.keys && ops.offer('keys',keyHook,'Take the cell keys',{time:.5,reach:1.8})){
      facts.keys=1
      ops.game.emit('switch')
      ops.talk([J('열쇠다. …다 데리고 갈 순 없을지도 몰라.','The keys. …I may not be able to bring everyone.')])
      ops.save()
    }
    if(facts.keys){
      for(const id of locked(ops)){
        const door=ops.thing(inmates[id].door)
        if(ops.offer(id,door,'Unlock the cell',{time:1,reach:1.9})) free(ops,id)
      }
      const his=ops.thing('cellW3')
      if(!facts.tried && ops.offer('his',his,'Try the keys in Min-jae’s door',{time:1.4,reach:1.9})){
        facts.tried=1
        ops.game.emit('wood',his)
        ops.talk([
          J('민재야. 열쇠 가져왔어. 민재야…','Min-jae. I’ve got the keys. Min-jae…'),
          'Schoolmaster|숨이 멎었소. 문틀도 휘었고.|He has stopped breathing. And the frame is bent.',
          'Schoolmaster|산 사람부터 데리고 가시오.|Take the ones who are still alive.'
        ],true)
        ops.save()
      }
    }
    for(const [id,x,label,time] of [['yard',-4,'Open the guardroom door',.5],['hatch',5,'Draw the bolt on the wash-house door',1.4],['wash',1.2,'Open the wash-house',.4]]){
      if(ops.passable(id)) continue
      const at=id==='wash'?point(1.2,42):point(x,45.1)
      if(ops.offer('open'+id,at,label,{time,reach:1.7})){
        ops.set(id,'open',p)
        ops.game.emit('door',at)
      }
    }
    const way=(id,x)=>point(x,ops.passable(id)?46.7:44.4)
    // Whichever room he walked through last is the way he is taking them.
    if(Math.abs(p.x)>1.4 && p.d>37) facts.out=p.x>0?1:0
    const out=facts.out ?? (ops.passable('hatch') && !ops.passable('yard'))?way('hatch',5):way('yard',-4)
    const waiting=locked(ops)
    if(!facts.keys) ops.aim(p.d<37.5?point(0,38.4):p.x>1.2?out:keyHook,p.x>1.2?'Bolted door':'Keys','Find a way out to the yard',
      p.d<37?'Lit guardroom on the left · Dark wash-house on the right':'The keys hang on the guardroom wall · The wash-house is unwatched')
    else{
      const next=waiting.length && (p.d<38 || !freed(ops).some(id=>id!=='cell6'))?nearest(ops,waiting):null
      ops.aim(next??out,next?'Locked cell':'Yard',
        waiting.length?'Open the cells, or leave with who you have':'Lead them out to the yard',
        freed(ops).length?'They follow you and stay as low as you do':'Hold E at a cell door')
    }
    return p.d>46
  }
}
const a_near=(ops,id,range)=>{const a=ops.who(id); return a?.hp>0 && a.calm && distance(a,ops.p)<range}
function nearest(ops,ids){
  const {p}=ops
  return ids.map(id=>ops.thing(inmates[id].door)).map(d=>point(d.x,d.d)).sort((a,b)=>distance(a,p)-distance(b,p))[0]
}

const yard={
  enter(ops){
    ops.facts.relief=0
    ops.facts.alarm=ops.tension?1:0
    ops.facts.time.alarm=0
    manYard(ops)
  },
  resume(ops){
    manYard(ops)
    ops.stealth=true
  },
  alarm(ops){ops.talk([G('脱獄だ！ 門を閉めろ！','Escape! Keep that gate shut!')],true)},
  update(ops,dt){
    const {facts,p,game}=ops
    takedown(ops)
    answerAlarm(ops,dt)
    buckets(ops,dt)
    const gate=ops.thing('gate'),sluice=ops.thing('sluice')
    const gateman=ops.who('gateman')
    const porter=ops.who('cell6'),teacher=ops.who('cell2')
    const strong=porter.freed && porter.hp && distance(porter,p)<7
    if(gate.state==='barred' && ops.offer('gate',point(0,71.7),strong?'Lift the bar with the porter':'Lift the gate bar',{time:strong?1.1:2.6,reach:1.9})){
      ops.set('gate','open',p)
      game.emit('door',point(0,72))
      // One man alone drops it. Everybody in the yard turns round.
      if(!strong) for(const a of ops.enemies) if(a.calm && distance(a,p)<22) look(ops,a,point(0,71),8)
      ops.save()
    }
    if(sluice.state==='barred' && ops.offer('sluice',point(15.8,63),'Pull the drain grating out',{time:1.8,reach:1.9})){
      ops.set('sluice','open',p)
      game.emit('wood',point(16,63))
      ops.save()
    }
    // He reads their orders every morning. Tonight he gives one.
    if(!facts.called && teacher.freed && teacher.hp && gateman?.calm && gateman.hp && distance(teacher,p)<6 && p.d>46.5 &&
      ops.offer('call',teacher,'Ask him to call the gate guard away',{reach:2.6})){
      facts.called=1
      ops.talk(['Schoolmaster|おい、門番！ 洗い場へ水を運べ！|You, at the gate! Bring water to the wash-house!',
        G('はい！ ただいま！','Yes, sir! Right away!')],true)
      Object.assign(gateman,{fixed:false,keeps:false,home:null,round:[{x:4.4,d:66,wait:.2},{x:10.6,d:52,wait:.2},{x:10.4,d:46.8,wait:24,yaw:Math.PI},{x:1.7,d:69.6,wait:60,yaw:Math.PI}],leg:0,pace:2.6})
    }
    const open=[gate,sluice].filter(t=>ops.passable(t.id))
    const together=freed(ops).map(id=>ops.who(id))
    const left=together.filter(a=>a.hp && !outside(a))
    if(outside(p) && left.length) ops.elapsed('behind',dt)
    // Once the player is through, they no longer need to be led.
    if(outside(p)) for(const [i,a] of left.entries()) if(!a.path){
      const by=distance(a,gate)<distance(a,sluice) && ops.passable('gate') || !ops.passable('sluice')?[[0,70.4],[0,74],[6-i,84]]:[[14.6,63],[17.8,63],[18.4,77],[6-i,84]]
      ops.send(a,by,a.speed)
    }
    const calmGate=!gateman?.hp || !gateman.calm || distance(gateman,gate)>12
    const goal=open.length?(open.includes(gate)?point(0,73.6):point(17.4,63)):facts.called||calmGate?point(0,71):point(15.2,63)
    // He turns round for them, and there is the roof burning.
    if(outside(p)) ops.aim(!left.length?point(6,85):ops.passable('gate')?point(0,72):point(16,63),left.length?'The others':'Trees',
      left.length?'Cover them until they are through':'Get to the trees',left.length?'They are coming through the wall':'')
    else ops.aim(goal,goal.x>10?'Drain grating':'Main gate',together.length?'Get everyone over to the other side of the wall':'Get out of the yard',
      ops.tension?'They have seen you · Get to a way out':
        light(ops,p)>.45?'You are in the light · Shoot the lamp or stay low':'Gate ahead, watched · Old drain in the east wall, slow and dark')
    return outside(p) && (!left.length || ops.elapsed('behind')>26)
  }
}

// Whoever has been in there longest goes down first. He would rather be left.
const weak={cell0:'Prisoner',cell1:'Printer',cell4:'Student'}
const slope={
  enter(ops){
    const id=Object.keys(weak).find(id=>ops.who(id).freed && ops.who(id).hp && outside(ops.who(id)))
    for(const id of freed(ops)){
      const a=ops.who(id)
      ops.leave(id)
      if(a.hp && outside(a)) ops.send(a,[[4+Object.keys(inmates).indexOf(id)*.9,85.6]],a.speed)
    }
    if(!id) return
    ops.facts.weak=id
    const a=ops.who(id)
    Object.assign(a,{path:null,down:.6,still:{yaw:a.yaw}})
    const fell={
      cell0:['Prisoner|다리가… 먼저들 가시오. 난 여기도 좋소.|My legs… You all go on. Out here is good enough for me.'],
      cell1:['Printer|못 가겠어요. 가서 옥분이한테… 아니, 됐어요.|I can’t. Go tell my Ok-bun… no. Never mind.'],
      cell4:['Student|미안해요. 신발이 없어서… 발이 안 움직여요.|I’m sorry. I’ve got no shoes. My feet won’t move.']
    }
    ops.talk(fell[id],true)
  },
  alarm(){},
  update(ops,dt){
    const {facts,p}=ops,a=ops.who(facts.weak)
    answerAlarm(ops,dt)
    if(a && !facts.lifted){
      if(ops.offer('lift',a,'Get him up',{time:1.5,reach:1.9,height:.5})){
        facts.lifted=1
        Object.assign(a,{down:0,still:null})
        ops.send(a,[[5,84.4]],1.9)
        ops.talk([J('같이 가요. 이번엔 같이 가요.','Come on. Together, this time.')],true)
        ops.save()
      }else if(distance(p,a)>7 && ops.game.deeds.has('nail') && ops.who('cell6').hp){
        facts.lifted=1
        Object.assign(a,{down:0,still:null})
        ops.send(a,[[5,84.4]],1.9)
        ops.talk(['Porter|놔두게. 이 양반도 쌀가마보다 가볍네.|Leave him to me. He’s lighter than a sack of rice, too.'],true)
        ops.save()
      }else if(distance(p,trees)<4 && ops.once('leftWeak')) ops.talk([{cell0:'Prisoner',cell1:'Printer',cell4:'Student'}[facts.weak]+'|가요! 가!|Go! Go on!'])
    }
    ops.aim(a && !facts.lifted?a:trees,a && !facts.lifted?weak[facts.weak]:'Trees',a && !facts.lifted?'Someone has fallen behind':'Reach the trees',
      a && !facts.lifted?'Hold E to get him up, or go on without him':'')
    const near=distance(p,trees)<2.6
    return near && (!a || !facts.lifted || distance(a,p)<7 || ops.elapsed('wait',dt)>14)
  },
  leave(ops){
    const {deeds}=ops.game
    for(const id of freed(ops)){
      const a=ops.who(id)
      if(a.hp && (id!==ops.facts.weak || ops.facts.lifted)) deeds.add(inmates[id].deed)
      else if(a.hp && id==='cell1') deeds.add('printerLeft')
    }
  }
}

export const escape={
  version:2,
  sight:24,
  shout:17,
  shotRange:60,
  poses:{door:[.4,34,0,0]},
  voices:{Printer:'cell1',Schoolmaster:'cell2',Prisoner:'cell0',Student:'cell4',Boatman:'cell5',Porter:'cell6',Guard:ops=>ops.enemies.find(a=>a.key!=='gateman')},
  light,
  things(ops){
    for(const spec of Object.values(doors)) ops.put(spec.id,spec.kind,spec.x,spec.d,spec)
    for(let i=0;i<8;i++) for(const [s,name] of [[-1,'W'],[1,'E']]){
      ops.put('cell'+name+i,'gate',s*2.59,i*5,{hp:Infinity,w:.08,l:1.12,look:'cell',state:openCells.has(name+i)?'open':'barred'})
    }
  },
  cast(ops){
    // They already stand in their cells. Give each one a name a checkpoint can find.
    for(let i=0;i<7;i++) ops.who('cell'+i).key='cell'+i
    ops.who('guard').key='guard'
  },
  always(ops,dt){
    for(const a of ops.people) if(a.role==='enemy' && !a.hp && a.key==='guard') a.noted=true
    ops.follow(dt)
  },
  lines:{
    // The packet and the morning he promised belong to the next chapter.
    over(ops){
      const {deeds}=ops.game
      const out=id=>deeds.has(inmates[id].deed)
      const says=[]
      if(out('cell5')) says.push('Boatman|강 건널 일 생기면 남일이를 찾게. 휘파람 부는 놈이야.|If you ever need to cross the river, up north, ask for Nam-il. He’s the one who whistles.')
      if(out('cell0')) says.push('Prisoner|흙냄새가 나네. 봄이 맞구먼.|I can smell earth. It is spring.')
      if(out('cell1')) says.push('Printer|손은 이래도 활자는 다 외우고 있어요.|My hands are ruined, but I still know every letter by heart.')
      if(out('cell4')) says.push('Student|이름이 뭐예요? 잊어버리지 않게 써 둘게요.|What’s your name? I’ll write it down so I don’t forget.')
      if(!out('cell2')) return [...says.slice(0,2),J('집에 가야 해. 은지 깨워 주기로 했어.','I have to get home. I promised I’d wake Eun-ji.')]
      return [...says.slice(0,1),
        'Schoolmaster|그 봉투, 안 열어 보시오?|That packet. You are not going to open it?',
        J('집에 가야 해요. 동생 깨워 주기로 했어요.','I have to get home. I promised I’d wake my sister.'),
        'Schoolmaster|…나는 북쪽으로 가오. 강 건너에 빈집이 하나 있소.|…I am going north. There is an empty house across the river.']
    }
  },
  beats:{sweep,cells,yard,over:slope}
}
