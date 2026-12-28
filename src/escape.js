import {bearing,clamp,distance,point} from './field.js'
import {corridorLamps,openCells} from './world.js'
import {keyHook,packetHook,doors} from './prisonYard.js'
import {look,settle} from './sentries.js'
import {arrive} from './arrivals.js'
import {play} from './cues.js'
import {toss} from './chase.js'
import {blaze,tapping,warn} from './detention.js'
import {bear,bornBy,letGo,loadOf,take} from './shoulder.js'

// The night of the fire. Most of the guards are upstairs with buckets. Two
// walk the block, one minds the keys and one stands at the gate. Nobody has to
// be shot, and nobody else has to be let out. Both are up to the player.
// Whoever got the nail has done something with it (facts.nailTo). Whoever was
// beaten, or went hungry, has to be held up the whole way.
const G=(ko,en)=>'Guard|'+ko+'|'+en
const J=(ko,en)=>'Jun-seo|'+ko+'|'+en

// Who is behind which door, and what they can still do.
const inmates={
  cell0:{deed:'prisonerFreed',door:'cellE0',speed:2.3,line:'Prisoner|봄이오? 밖은 봄이오?|Is it spring? Is it spring out there?'},
  cell1:{deed:'printerFreed',door:'cellW1',speed:2.1,line:'Printer|손은 이래도 다리는 멀쩡하네. 가세.|My hands are ruined, but my legs still work. Let’s go.'},
  cell2:{deed:'teacherFreed',door:'cellE2',speed:2.9,line:'Schoolmaster|저들 말은 내가 할 줄 아오. 쓸 데가 있을 거요.|I can speak their language. That may help.'},
  cell4:{deed:'studentFreed',door:'cellE4',speed:2.2,line:'Student|진짜 열렸어요? 진짜예요?|Is it really open? Really?'},
  cell5:{deed:'boatmanFreed',door:'cellW5',speed:2.7,line:'Boatman|앞장서게. 난 발소리 안 내.|Lead on. I don’t make a sound.'},
  cell6:{deed:'porterFreed',door:'cellE6',speed:2.6,line:'Porter|빗장은 나한테 맡겨. 쌀가마보다 가벼워.|Leave the gate to me. That bar is lighter than a sack of rice.'}
}
const rounds={
  // Down the block and back, looking into the cells.
  search1:[{x:-.55,d:33.5,wait:1.2},{x:-.6,d:24.2,wait:3.6,yaw:-2.6},{x:-.5,d:15,wait:2.2,yaw:-1.57},{x:-.5,d:5.5,wait:2.6,yaw:Math.PI}],
  search2:[{x:.6,d:35,wait:2.4},{x:.7,d:29.5,wait:2.6,yaw:-1.2},{x:.6,d:18.5,wait:2.6,yaw:1.57},{x:.55,d:8,wait:2,yaw:1.57}],
  yard1:[{x:-3.2,d:47.5,wait:3.2,yaw:Math.PI},{x:-11.6,d:50.2,wait:2.2,yaw:0},{x:-11.2,d:65.6,wait:3,yaw:1.57},{x:-2.6,d:64.2,wait:2.4,yaw:Math.PI}],
  yard2:[{x:12.4,d:48.2,wait:2.8,yaw:0},{x:12.2,d:56.6,wait:2.6,yaw:-1.57},{x:12.2,d:66.8,wait:3.4,yaw:Math.PI},{x:3.4,d:65.8,wait:2.2,yaw:-1.57}],
  // Between the wash-house and the drain, so that corner is never quite empty.
  yard3:[{x:10.4,d:52.6,wait:3,yaw:.2},{x:13.2,d:60.4,wait:2.6,yaw:.9},{x:11.6,d:67.6,wait:3.6,yaw:Math.PI},{x:6.4,d:61.6,wait:3,yaw:-1.3}],
  // He listens to the shouting in the yard, with his back to the door.
  keys:[{x:-3,d:43.2,wait:6.5,yaw:-.5},{x:-5.7,d:41.2,wait:3,yaw:-1.57},{x:-2.2,d:40.4,wait:4,yaw:0}]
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
  if(p.d>78) return .03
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
    ops.chat('gap',J('문이 열렸다. 지금이면…','The gate’s open. If we go now…'))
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
  const down=lame(ops,id)
  Object.assign(a,{cellD:null,guided:true,speed:down?1.15:speed,seated:false,dest:null,freed:true,fugitive:true,limping:down?1:0})
  ops.join(id)
  ops.once('free'+id,[word??(down?hurtLine[id]:line)])
  ops.save()
}
// The oldest, the youngest, and whoever was beaten on account of something he
// did. One decent meal puts one of them back on his feet.
const lame=(ops,id)=>ops.facts.hitMan===id || ops.facts.fed!==id && (id==='cell0' || id==='cell4' || id==='cell1' && !!ops.facts.struck?.cell1)
const strong=(ops,id)=>['cell2','cell5','cell6'].includes(id) && ops.facts.hitMan!==id && !ops.facts.struck?.[id]
const hurtLine={
  cell0:'Prisoner|봄이오? …난 다리가 굳었네. 두고 가게.|Is it spring? …My legs have gone stiff. Leave me here.',
  cell1:'Printer|다리까지 이러네. 부축 좀 해 주게.|Now they’ve done my legs, too. Hold me up, will you?',
  cell4:'Student|발이 안 움직여요. 신발도 없고…|My feet won’t move. I haven’t got shoes…'
}
const called={cell0:'the old man',cell1:'the printer',cell2:'the schoolmaster',cell4:'the student',cell5:'the boatman',cell6:'the porter'}
const freed=ops=>Object.keys(inmates).filter(id=>ops.who(id).freed)
const locked=ops=>Object.keys(inmates).filter(id=>!ops.who(id).freed)

function patrol(ops,name,x,d,round,props={}){
  return ops.cast(name,'enemy',x,d,{side:-1,unit:'watch',calm:true,lantern:true,yaw:Math.PI,round:rounds[round],leg:0,fixed:false,...props})
}
// The watch of the yard. Whoever fell inside stays fallen.
function manYard(ops){
  for(const [name,round,x,d] of [['watch1','yard1',-3,48],['watch2','yard2',12,50],['watch3','yard3',10.4,53]]){
    const a=ops.who(name)
    if(a){
      if(a.hp>0 && !a.fled) Object.assign(a,{round:rounds[round],leg:0,waitFrom:null,waypoint:null})
    }else patrol(ops,name,x,d,round)
  }
  gatekeeper(ops)
}
// He has been out there all night, not since somebody opened a door.
function keeper(ops){
  if(!ops.who('keeper')) ops.cast('keeper','enemy',-3,43.2,{side:-1,unit:'keeper',calm:true,yaw:-.5,round:rounds.keys,leg:0})
}
function gatekeeper(ops){
  if(!ops.who('gateman')) ops.cast('gateman','enemy',1.7,69.6,{side:-1,unit:'watch',calm:true,yaw:Math.PI,fixed:true,keeps:true,round:[{x:1.7,d:69.6,wait:60,yaw:Math.PI}],leg:0})
}
// Those of the two who are still on their feet.
const watch=ops=>ops.enemies.filter(a=>a.key==='watch1' || a.key==='watch2')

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

// A bullet meant for the player goes on. Whoever is on his feet behind him may
// stop it. It happens to one man at most.
const shotLine={
  cell1:'Printer|다리에 맞았네! 먼저 가게!|My leg! Go on without me!',
  cell2:'Schoolmaster|다리에 맞았소. 먼저 가시오!|It’s my leg. Go on ahead!',
  cell5:'Boatman|다리에 맞았네. 먼저 가!|They got my leg. Go!',
  cell6:'Porter|다리에 맞았어! 먼저 가!|My leg’s hit! Go on!'
}
function stray(ops){
  const {facts,game,p,clock}=ops
  if(facts.hitMan) return
  for(const a of ops.enemies){
    if(a.calm || a.shotAt==null || a.shotAt===a.strayAt) continue
    a.strayAt=a.shotAt
    if(clock-a.shotAt>.3 || a.target!==p) continue
    const line=bearing(a,p)
    const b=ops.file.find(b=>shotLine[b.key] && b.hp && (b.duck<.5 || b.going) && !lame(ops,b.key) && !loadOf(ops,b.key) && facts.crawl?.id!==b.key &&
      distance(a,b)<26 && distance(a,b)*Math.abs(Math.sin(bearing(a,b)-line))<1.5 && Math.cos(bearing(a,b)-line)>0 && ops.field.visible(a,b,1.5,1.2))
    if(!b || Math.random()>.5) continue
    facts.hitMan=b.key
    game.damage(b,30,{x:b.x,d:b.d,y:.6},a)
    Object.assign(b,{limping:1,speed:1.15})
    ops.talk([shotLine[b.key]],true)
    return
  }
}

// Somebody has to hold up whoever can't walk. It can be the player, who then
// has no way of keeping low, or anybody strong who has been let out.
function shoulders(ops,dt){
  const {p,facts}=ops,mine=loadOf(ops,'me')
  bear(ops,dt)
  if(mine){
    const at=point(p.x+.7*Math.sin(p.yaw),p.d+.7*Math.cos(p.yaw))
    if(ops.offer('down'+mine,{hp:1,...at},'Let him down',{height:1,front:-1,cost:12})) letGo(ops,mine),ops.join(mine)
  }
  const near=freed(ops).filter(id=>lame(ops,id) && !bornBy(ops,id) && facts.crawl?.id!==id && !outside(ops.who(id)))
    .map(id=>ops.who(id)).filter(a=>a.hp>0 && !a.path?.length).sort((a,b)=>distance(a,p)-distance(b,p))[0]
  if(!near || mine) return near
  if(ops.offer('hold'+near.key,near,'Give him your shoulder',{time:.7,reach:1.8,cost:-.3})) take(ops,near.key)
  for(const id of freed(ops)) if(strong(ops,id) && !loadOf(ops,id)){
    const a=ops.who(id)
    if(!(a.hp>0) || a.path?.length || distance(a,near)>7) continue
    if(ops.offer('ask'+id,a,'Have '+called[id]+' help '+called[near.key],{reach:2.2,cost:.4})){
      take(ops,near.key,id)
      a.speed=1.9
    }
  }
  return near
}

// The porter has been standing behind an open door since the bell, and the man
// with the lantern has just stopped with his back to it.
function ambush(ops,dt){
  const {facts,game,p}=ops,man=ops.who('watch2'),porter=ops.who('cell6')
  if(facts.nailTo!=='cell6' || porter.freed) return
  if(!facts.ambush){
    if(!(man?.hp>0 && man.calm) || man.leg!==1 || man.waitFrom==null) return
    facts.ambush=1
    ops.set('cellE6','open',porter)
    Object.assign(porter,{cellD:null,guided:true,seated:false})
    ops.send(porter,[[man.x+.75,man.d+.1]],2.6)
  }else if(facts.ambush===1){
    if(!(man.hp>0 && man.calm)) return void(facts.ambush=3)
    if(distance(porter,man)>1.05 && ops.elapsed('ambush',dt)<2.4) return
    Object.assign(man,{hp:0,calm:false,quietly:true,notice:0,noted:true})
    game.emit('fall',man)
    game.emit('breath',man)
    porter.path=null
    porter.staged=true
    facts.ambush=2
  }else if(facts.ambush===2){
    // Out of the light with him, before the other one looks round.
    porter.yaw=bearing(porter,man)
    porter.dragging=man
    const to=porter.x<2.9?point(3.15,30):point(3.15,31.75),gap=distance(porter,to)
    const step=1.4*dt/Math.max(gap,.01)
    if(gap>.2 && ops.elapsed('drags',dt)<6){
      porter.x+=(to.x-porter.x)*step
      porter.d+=(to.d-porter.d)*step
      porter.walk=.5
      const body=Math.max(0,distance(man,porter)-1)
      man.x+=body*Math.sin(bearing(man,porter))
      man.d+=body*Math.cos(bearing(man,porter))
      return
    }
    Object.assign(porter,{dragging:null,staged:false,still:{low:true,yaw:-Math.PI/2}})
    facts.ambush=3
  }else if(distance(p,porter)<5.5 && !ops.tension){
    porter.still=null
    free(ops,'cell6','Porter|문이 열렸네. 자네가 준 못 덕일세.|My door is open. The nail you brought me did it.')
  }
}

// Shots carry to the men in the yard. They come at a run, through the doors:
// first whoever was nearest, then the ones who have put their buckets down.
// Quiet costs time. Noise costs this.
const level=(ops,story,resistance,veteran)=>({story,resistance,veteran}[ops.game.difficulty]??resistance)
const coming=['','','Two more guards coming on foot','Three more guards coming','Four more guards coming','Five more guards coming']
function answerAlarm(ops,dt){
  const {facts,p}=ops,sent=facts.relief||0
  const waves=level(ops,[[9,2],[34,2]],[[6,3],[24,4],[48,4]],[[5,4],[20,4],[40,5]])
  // Whoever lost them once has the whole wait again.
  if(!facts.alarm) facts.time.alarm=Math.min(facts.time.alarm??0,sent?waves[sent-1][0]:0)
  if(!facts.alarm || sent>=waves.length || ops.elapsed('alarm',dt)<waves[sent][0]) return
  // Nobody sends for more while this many are after him already.
  if(ops.enemies.filter(a=>!a.calm).length>level(ops,1,3,4)) return
  facts.relief=sent+1
  // In from the road while he is in the yard. Out after him once he isn't.
  const yard=p.d>44 && p.d<70,past=p.d>=70
  // Nobody can come round through a door that is still shut.
  if(p.d<=44) ops.set('yard','open'),facts.pulled=0,ops.game.emit('door',point(-4,45.1))
  const spots=arrive(ops.game,(yard?[[-1,79],[1.2,80.5],[0,82],[-1.4,83.4],[1.4,84]]:[[-3.2,48],[-4.6,49.2],[-3.8,50.6],[-5.4,50.4],[-2.6,51.6]]).slice(0,waves[sent][1]).map(at=>point(...at)),{min:9}).map(at=>[at.x,at.d])
  const men=ops.section('relief'+sent,spots,{lantern:true})
  if(p.d>44) ops.set('gate','open',men[0])
  for(const [i,a] of men.entries()){
    const side=i%2?1:-1
    // Every other man stops as soon as he can see something to shoot at.
    ops.send(a,past?[[side,64],[side,69],[side*1.4,75]]:yard?[[side,74],[side*1.4,69]]:[[-4,46.5],[-3,43],[-1.9,40],[0,38.6],[side*.6,34]],3.6,{errand:i%2?true:'bold'})
    a.rally=point(p.x,p.d)
    a.round=past?null:rounds[(yard?'yard':'search')+(i%2+1)]
  }
  ops.game.emit('signal',men[0])
  ops.talk([G('こっちだ！ 囚人が逃げるぞ！','Over here! Prisoners are getting out!')],true)
  ops.notice(coming[men.length])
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
    if(a.calm && a.leg>=2) ops.chat('warn','Printer|빈방으로 숨게. 등불을 피하고.|Hide in an empty cell. Keep out of the light.') // voice: whisper
    takedown(ops)
    ambush(ops,dt)
    answerAlarm(ops,dt)
    // Both men have walked past, or there is nobody left to walk.
    const clear=p.d>31.5 && guards.every(g=>g.calm && g.d<p.d-3)
    const beaten=!guards.length
    const over=!ops.tension && guards.every(g=>g.leg>=g.round.length-1 || g.d<12)
    ops.aim(p.d<30?point(0,33):packetHook,'Open door','Get past the guards to the guardroom',
      ops.tension?'Shoot out a lamp and move · More guards will come':
        light(ops,p)>.4?'You are in the light · Hold C to stay low, or use an open cell':'In the dark · Let the lanterns pass')
    return p.d>31 && (clear||beaten) || p.d>34.2 && over
  }
}

// Somebody always comes back for a last look. Two knocks on the wall are all the
// warning there is, as they were every night.
// Room for six in an empty cell, and for two between the bars and a plank bed.
const corners=ops=>[...openCells].flatMap(id=>[[3.3,1.6],[4.3,1.6],[3.3,-1.6],[4.3,-1.6],[5.1,.8],[5.1,-.8]].map(at=>({id,at})))
  .concat(Object.values(inmates).map(({door})=>door.slice(4)).filter(id=>ops.passable('cell'+id)).flatMap(id=>[[3.15,1.75],[3.15,-1.75]].map(at=>({id,at}))))
  .map(({id,at:[x,d]})=>{
    const side=id[0]==='W'?-1:1,cell=Number(id[1])*5
    return {x:side*x,d:cell+d,door:[side*2.1,cell]}
  })
function lastLook(ops,dt){
  const {facts,p}=ops,loud=tapping(ops,dt)
  if(facts.check===3) return loud
  const man=facts.checker && ops.who(facts.checker)
  if(!facts.check){
    const next=watch(ops).find(a=>a.calm && a.d>46)
    if(!next || !facts.tried || ops.game.held || p.d>31 || ops.tension || ops.elapsed('block',dt)<7) return loud
    Object.assign(facts,{check:1,checker:next.key,hid:[]})
    Object.assign(next,{leg:0,waitFrom:null,waypoint:null,curious:null,pace:2.1,round:[{x:-4,d:46.4,wait:.1},{x:-3.2,d:43.4,wait:.1},{x:-2,d:40,wait:.1},{x:0,d:38.4,wait:1.4,yaw:Math.PI},
      {x:.1,d:32.6,wait:.8,yaw:Math.PI},{x:-.3,d:20,wait:1.2,yaw:Math.PI},{x:-.3,d:11.5,wait:2,yaw:Math.PI},{x:.2,d:33,wait:.1},{x:0,d:38.6,wait:.1},{x:-2,d:40,wait:.1},{x:-4,d:46.6,wait:.4}]})
  }else if(!(man?.hp>0 && man.calm) || man.leg>=8){
    for(const id of facts.hid) ops.who(id).still=null,ops.join(id)
    facts.check=3
    if(man?.hp>0 && man.calm) ops.save()
  }else if(facts.check===1 && man.d<41.5 && man.leg>=2){
    facts.check=2
    warn(ops,point(Math.sign(p.x||1)*2.6,p.d))
    ops.chat('checks',G('誰かいるのか。','Is somebody in there?'))
    // Everybody makes for the nearest open door and gets down.
    const free=corners(ops)
    for(const a of ops.file){
      const at=free.sort((m,n)=>distance(m,a)-distance(n,a)).shift()
      facts.hid.push(a.key)
      ops.leave(a.key)
      ops.send(a,[at.door,[at.x,at.d]],Math.max(a.speed??2.6,2.6))
      a.still={low:true}
    }
  }
  return loud
}

// The watch comes in and goes out by the yard door, and pulls it to behind it.
function yardDoor(ops){
  const door=point(-4,45.1),at=ops.enemies.some(a=>a.calm && distance(a,door)<1.7)
  const {state}=ops.thing('yard')
  if(at && state==='closed') ops.set('yard','open'),ops.facts.pulled=1,ops.game.emit('door',door)
  else if(!at && state==='open' && ops.facts.pulled && ![ops.p,...ops.people].some(a=>a.hp>0 && !a.hidden && distance(a,door)<1.6)){
    ops.set('yard','closed')
    ops.facts.pulled=0
    ops.game.emit('door',door)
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
    patrol(ops,'watch3',10.4,53,'yard3')
  },
  resume(ops){
    ops.stealth=true
    // Ten nights with a nail. He has been standing behind an open door since the bell.
    if(ops.facts.nailTo==='cell6' && !ops.who('cell6').freed) ops.who('cell6').still=null,free(ops,'cell6','Porter|문이 열렸네. 자네가 준 못 덕일세.|My door is open. The nail you brought me did it.')
  },
  alarm(ops){ops.talk([G('鍵を守れ！','Guard the keys!')],true)},
  update(ops,dt){
    const {facts,p}=ops,his=ops.thing('cellW3')
    takedown(ops)
    answerAlarm(ops,dt)
    yardDoor(ops)
    const loud=lastLook(ops,dt),weak=shoulders(ops,dt)
    // Once they are back in the open air they walk the yard and nothing else.
    for(const a of watch(ops)) if(a.calm && a.d>46 && a.round.length>4 && !(facts.checker===a.key && facts.check<3)){
      Object.assign(a,{round:rounds[a.key==='watch1'?'yard1':'yard2'],leg:0,pace:null,waitFrom:null})
    }
    if(a_near(ops,'keeper',9)) ops.chat('grumble',G('水だ、水を運べ！ …俺はここから動けん。','Water, bring water! …And I’m stuck in here.'))
    if(!facts.keys && ops.offer('keys',keyHook,'Take the cell keys',{time:.5,reach:1.8})){
      facts.keys=1
      ops.game.emit('keys',keyHook)
      ops.talk([J('열쇠다. 민재야, 조금만 기다려.','The keys. Hold on, Min-jae.')])
      ops.save()
    }
    if(facts.keys){
      // The key goes in, and gives once before the door does.
      const turn=ops.active && /^(cell|his)/.test(ops.holding)?ops.game.helpTime:0,was=ops.turned??0
      for(const [at,name] of [[.3,'keys'],[.62,'lock']]) if(turn>=at && was<at) ops.game.emit(name,ops.game.action.at)
      ops.turned=turn
      for(const id of locked(ops)){
        const door=ops.thing(inmates[id].door)
        if(ops.offer(id,door,'Unlock the cell',{time:1,reach:1.9})) free(ops,id)
      }
      if(!facts.tried && ops.offer('his',his,'Unlock Min-jae’s cell',{time:1.4,reach:1.9})){
        facts.tried=1
        ops.set('cellW3','open',p)
        ops.save()
      }
      // The schoolmaster has been looking across at that cell the whole time.
      // Nobody points a pistol at him.
      if(facts.tried) ops.game.held=play(ops,'his',dt,[
        [J('민재야. 열쇠 가져왔어. 민재야…','Min-jae. I’ve got the keys. Min-jae…')], // voice: quiet
        2.4,
        ['Schoolmaster|…아까 숨이 멎었소.|…He stopped breathing a while ago.'],
        3.4,
        ['Schoolmaster|산 사람부터 데리고 가시오.|Take the ones who are still alive.']
      ])?null:'nothing'
    }
    for(const [id,x,label,time] of [['yard',-4,'Open the guardroom door',.5],['hatch',5,'Draw the bolt on the wash-house door',1.4],['wash',1.2,'Open the wash-house',.4]]){
      if(ops.passable(id)) continue
      // Nobody walks out with the keys in his hand and his friend still inside.
      if(id!=='wash' && facts.keys && !facts.tried){
        if(distance(p,point(x,45.1))<2) ops.chat('leave',J('민재 방부터 열어야 해.','I have to open Min-jae’s cell first.'))
        continue
      }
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
    if(!facts.keys) ops.aim(p.d<37.5?point(0,38.4):keyHook,'Keys','Get the keys to Min-jae’s cell',
      p.d<37?'Lit guardroom on the left · Dark wash-house on the right':'Keys on the guardroom wall · Nobody in the wash-house')
    else if(!facts.tried) ops.aim(his,'Min-jae’s cell','Open Min-jae’s cell',ops.tension?'They have seen you':'')
    else if(facts.cue?.his<5) ops.aim(null,'','Open Min-jae’s cell','')
    else{
      const next=waiting.length && (p.d<38 || !freed(ops).some(id=>id!=='cell6'))?nearest(ops,waiting):null
      ops.aim(next??out,next?'Locked cell':'Yard',
        waiting.length?'Open the other cells, or leave with who you have':'Lead them out to the yard',
        weak && distance(weak,p)<5?'He can’t walk by himself':freed(ops).length?'They follow you and stay as low as you do':'Hold E at a cell door')
    }
    if(facts.check===2 && p.d<36) ops.aim(null,'','Hide until he has gone','Hold C in an open cell')
    if(loud) ops.hint='●●'
    // Chased out of the door is not the same as leaving him behind.
    return p.d>(facts.tried?46:60)
  }
}
const a_near=(ops,id,range)=>{const a=ops.who(id); return a?.hp>0 && a.calm && distance(a,ops.p)<range}
// First the doors further in, then the rest on the way back out.
function nearest(ops,ids){
  const {p}=ops,behind=a=>a.d>p.d+1?1:0
  return ids.map(id=>ops.thing(inmates[id].door)).map(d=>point(d.x,d.d)).sort((a,b)=>behind(a)-behind(b) || distance(a,p)-distance(b,p))[0]
}

// Out through the wall on their bellies, one after another, while the player
// keeps the lanterns off them. Whoever can't walk goes in front of his helper.
const hole=point(15.1,63),beyond=point(17.6,63)
const lit=ops=>ops.enemies.find(a=>a.calm && a.lantern && distance(a,hole)<9 && Math.cos(bearing(a,hole)-a.yaw)>.1 && ops.field.visible(a,hole,1.5,.8))
function drain(ops,dt){
  const {facts,p,game}=ops
  if(!ops.passable('sluice')) return
  const c=facts.crawl
  if(c){
    const a=ops.who(c.id)
    if(!(a?.hp>0)) return void(facts.crawl=null)
    if(!c.in){
      if(distance(a,hole)<.7) c.in=1
      else if(!a.path?.length || distance(a,hole)<1.4) a.path=null,ops.game.walk(a,hole,2,dt)
      return
    }
    Object.assign(a,{duck:1,yaw:Math.PI/2,path:null})
    if(c.t<.12 && lit(ops)) return
    c.t+=dt/(lame(ops,c.id)?3.6:2.3)
    const slip=Math.min(1,dt*6)
    a.x+=(hole.x+(beyond.x-hole.x)*Math.min(1,c.t)-a.x)*slip
    a.d+=(hole.d-a.d)*slip
    a.walk=.35
    if(Math.floor(c.t*3)!==Math.floor((c.t-dt/2.5)*3)) game.emit('grass',a)
    if(c.t<1) return
    a.duck=0
    facts.crawl=null
    // His helper is right behind him, and takes him up again on the other side.
    const load=facts.after?.[c.id]
    if(load) take(ops,load,c.id),delete facts.after[c.id]
    if(!Object.values(facts.after??{}).includes(c.id)) leaves(ops,c.id)
    ops.save()
    return
  }
  if(!outside(p) && distance(p,hole)>6.5) return
  const next=ops.file.filter(a=>distance(a,hole)<9 && !outside(a)).sort((a,b)=>distance(a,hole)-distance(b,hole))[0]
  if(!next) return
  const load=loadOf(ops,next.key)
  if(load){
    letGo(ops,load)
    ;(facts.after??={})[next.key]=load
    facts.crawl={id:load,t:0}
  }else{
    ops.leave(next.key)
    facts.crawl={id:next.key,t:0}
  }
}
// From the wall to the first trees, along the outside.
const place=id=>4+Object.keys(inmates).indexOf(id)*.9
function leaves(ops,id){
  const a=ops.who(id)
  ops.send(a,a.x>14?[[18.2,66],[18.2,76],[place(id),84.6]]:[[0,74.4],[place(id),84.6]],a.speed)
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
    drain(ops,dt)
    const loud=tapping(ops,dt),weak=shoulders(ops,dt),mine=loadOf(ops,'me')
    if(facts.coal===undefined && ops.offer('coal',point(5.5,49.6),'Pick up some coal',{height:.2,reach:1.9})) facts.coal=4,game.emit('stone',p)
    toss(ops,'coal','Throw a lump of coal',ops.enemies.filter(a=>a.calm))
    const gate=ops.thing('gate'),sluice=ops.thing('sluice')
    const gateman=ops.who('gateman')
    const porter=ops.who('cell6'),teacher=ops.who('cell2')
    const lifter=porter.freed && porter.hp && distance(porter,p)<7
    if(gate.state==='barred' && ops.offer('gate',point(0,71.7),lifter?'Lift the bar with the porter':'Lift the gate bar',{time:lifter?1.1:2.6,reach:1.9})){
      ops.set('gate','open',p)
      game.emit('door',point(0,72))
      // One man alone drops it. Everybody in the yard turns round.
      if(!lifter) for(const a of ops.enemies) if(a.calm && distance(a,p)<22) look(ops,a,point(0,71),8)
      ops.save()
    }
    // The boatman has had a nail and two mornings at it. Without them it comes
    // out a finger at a time, and loudly.
    const eased=facts.nailTo==='cell5'
    if(sluice.state==='barred'){
      if(ops.offer('sluice',point(15.8,63),eased?'Lift the loose grating out':'Pull the drain grating out',{time:eased?.7:lifter?2.6:4.2,reach:1.9})){
        ops.set('sluice','open',p)
        game.emit('wood',point(16,63))
        ops.save()
      }else if(!eased && ops.active && ops.holding==='sluice' && Math.floor(ops.held/1.3)!==Math.floor((ops.held-dt)/1.3)){
        game.emit('scrape',point(16,63))
        for(const a of ops.enemies) if(a.calm && distance(a,p)<13) look(ops,a,point(14.4,63),5)
      }
    }
    // On his shoulder one moment, through the wall the next.
    if(mine && ops.passable('sluice') && distance(p,hole)<2.4 && !facts.crawl && ops.offer('push',beyond,'Push him through',{time:1.1,reach:3.4,height:.5,cost:-1})){
      letGo(ops,mine)
      facts.crawl={id:mine,t:.12,in:1}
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
    // The one on his shoulder leaves when he does.
    const left=together.filter(a=>a.hp && a.key!==mine && !outside(a))
    if(facts.through && left.length) ops.elapsed('behind',dt)
    // Once the player is through, they no longer need to be led.
    if(facts.through) for(const a of left) if(!a.path?.length && !bornBy(ops,a.key) && facts.crawl?.id!==a.key){
      if(distance(a,gate)<distance(a,sluice) && ops.passable('gate') || !ops.passable('sluice')) ops.leave(a.key),ops.send(a,[[0,70.4],[0,74],[place(a.key),84.6]],a.speed)
      else if(distance(a,hole)>7) ops.send(a,[[13.4,63]],a.speed)
    }
    const calmGate=!gateman?.hp || !gateman.calm || distance(gateman,gate)>12
    const goal=open.length?(open.includes(gate)?point(0,73.6):point(17.4,63)):facts.called||calmGate?point(0,71):point(15.2,63)
    // He turns round for them, and there is the roof burning. Standing in the
    // gateway itself is still outside.
    facts.through=outside(p) || !!facts.through && (p.d>69 || p.x>14)
    if(facts.through) ops.aim(!left.length?point(6,85):ops.passable('gate')?point(0,73.6):point(17.4,63),left.length?'The others':'Trees',
      left.length?'Cover the others until they are out':'Get to the trees',left.length?'They are coming through the wall':'')
    else ops.aim(goal,goal.x>10?'Drain grating':'Main gate',together.length?'Get everyone out of the prison':'Get out of the prison',
      ops.tension?'They have seen you · Get to a way out':
        facts.crawl?lit(ops)?'A lantern is on the wall · Draw him away':'One at a time · Keep watch':
          weak && distance(weak,p)>4?'Somebody who can’t walk is still behind you':light(ops,p)>.45?'You are in the light · Shoot the lamp or stay low':'Gate ahead, watched · Old drain in the east wall, slow and dark')
    if(loud) ops.hint='●●'
    return outside(p) && (!left.length || ops.elapsed('behind')>45)
  }
}

// Whoever has been in there longest goes down first. He would rather be left.
const weak={cell0:'Prisoner',cell1:'Printer',cell4:'Student'}
const namil='Boatman|강 건널 일 생기면 남일이를 찾게. 휘파람 부는 놈이야.|If you ever have to cross the river, find Nam-il. He’s the one who whistles.'
const giveUp=(ops,near=0)=>{
  for(const b of ops.enemies) if(!b.calm && distance(b,ops.p)>near) Object.assign(b,{calm:true,wary:true,notice:0,wakeAt:null,target:null,waypoint:null,path:null,leg:0,waitFrom:null,
    round:[{x:b.seed%2?-3:3.4,d:74.4,wait:3,yaw:0},{x:b.seed%2?-9:12,d:74.8,wait:3,yaw:.4}]})
}
const slope={
  enter(ops){
    const id=Object.keys(weak).find(id=>lame(ops,id) && !bornBy(ops,id) && ops.who(id).freed && ops.who(id).hp && outside(ops.who(id)))
    for(const id of freed(ops)){
      const a=ops.who(id)
      ops.leave(id)
      if(a.hp && outside(a) && !bornBy(ops,id)) ops.send(a,[[place(id),85.6]],a.speed)
    }
    if(!id) return
    ops.facts.weak=id
    const a=ops.who(id)
    Object.assign(a,{path:null,down:.6,still:{yaw:a.yaw}})
    const fell={
      cell0:['Prisoner|다리가… 먼저들 가시오. 난 여기도 좋소.|My legs… Go on without me. Out here is good enough.'],
      cell1:['Printer|난 못 가겠네. 가서 옥분이한테… 아니, 됐네.|I can’t go on. Tell my daughter Ok-bun… no. Never mind.'],
      cell4:['Student|미안해요. 신발이 없어서… 발이 안 움직여요.|I’m sorry. I have no shoes. My feet won’t move.']
    }
    ops.talk(fell[id],true)
  },
  alarm(){},
  update(ops,dt){
    const {facts,p}=ops,a=ops.who(facts.weak)
    bear(ops,dt)
    // He says it on the way up, not when everybody has stopped.
    if(p.d>74 && !ops.tension && ops.who('cell5').freed && ops.who('cell5').hp && distance(ops.who('cell5'),p)<14) ops.chat('namil',namil)
    // Under the trees it is too dark to shoot at anybody. They search along the wall.
    if(p.d<79) answerAlarm(ops,dt)
    else giveUp(ops,5)
    if(a && !facts.lifted){
      if(ops.offer('lift',a,'Get him up',{time:1.5,reach:1.9,height:.5})){
        facts.lifted=1
        Object.assign(a,{down:0,still:null})
        ops.send(a,[[5,84.4]],1.9)
        ops.talk([J('같이 가요. 이번엔 같이 가요.','Come with me. This time we go together.')],true)
        ops.save()
      }else if(distance(p,a)>7 && ops.game.deeds.has('nail') && ops.who('cell6').hp){
        facts.lifted=1
        Object.assign(a,{down:0,still:null})
        ops.send(a,[[5,84.4]],1.9)
        ops.talk(['Porter|내가 업겠네. 먼저 가게.|I’ll carry him. You go ahead.'],true)
        ops.save()
      }else if(distance(p,trees)<4 && ops.once('leftWeak')) ops.talk([{cell0:'Prisoner',cell1:'Printer',cell4:'Student'}[facts.weak]+'|가요! 가!|Go! Go on!'])
    }
    ops.aim(a && !facts.lifted?a:trees,a && !facts.lifted?weak[facts.weak]:'Trees',a && !facts.lifted?'Somebody can’t go on':'Get to the trees',
      a && !facts.lifted?'Hold E to help him up, or go on without him':'')
    const near=distance(p,trees)<2.6
    return near && !ops.tension && (!a || !facts.lifted || distance(a,p)<7 || ops.elapsed('wait',dt)>14)
  },
  leave(ops){
    const {deeds}=ops.game
    ops.facts.away=1
    for(const id of freed(ops)){
      const a=ops.who(id)
      letGo(ops,id)
      if(!outside(a)) continue
      if(a.hp && (id!==ops.facts.weak || ops.facts.lifted)) deeds.add(inmates[id].deed)
      else if(a.hp && id==='cell1') deeds.add('printerLeft')
    }
  }
}

export const escape={
  night:1,
  version:3,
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
    for(const id of ['clerk','taesik','inspector','corporal']) if(ops.who(id)) ops.who(id).hidden=true
  },
  always(ops,dt){
    const {facts,game}=ops
    blaze(ops,dt)
    // Whatever is still said in there, nobody shoots at it any more.
    if(facts.away){
      for(const a of ops.enemies) Object.assign(a,{notice:0,wakeAt:null})
      giveUp(ops)
      return ops.follow(dt)
    }
    for(const a of ops.people) if(a.role==='enemy' && !a.hp && a.key==='guard') a.noted=true
    // Nobody calls the guard off because the last man who saw him is dead. A
    // shot fired at somebody rings on through the whole building.
    if(ops.tension && game.shots>(facts.fired??0)) facts.ringing=level(ops,15,35,50)
    facts.fired=game.shots
    if(facts.ringing>0) facts.ringing-=dt,facts.alarm=1
    else if(!ops.tension) facts.alarm=0
    // A man walking into a hunt joins it. Men who have lost him start looking
    // again with a lantern, and that is the way out of an alarm without a shot.
    const hunting=ops.enemies.filter(a=>!a.calm)
    if(!hunting.length) return ops.follow(dt)
    for(const a of ops.enemies) if(a.calm && !a.staged && hunting.some(b=>b.target && distance(a,b)<9 && ops.field.visible(a,b,1.5,1.5))) a.wakeAt??=ops.clock+.7
    settle(ops,12)
    stray(ops)
    ops.follow(dt)
  },
  lines:{
    // The packet and the morning he promised belong to the next chapter.
    over(ops){
      const {deeds}=ops.game
      const out=id=>deeds.has(inmates[id].deed)
      const river=out('cell5') && !ops.said('namil')?[namil]:[]
      // Somebody the player left behind may be the one who knew.
      const last=ops.facts.tried?[]:[J('민재는… 불러도 대답이 없었어.','Min-jae… I called him, and he never answered.')]
      if(!out('cell2')) return [...last,...river,J('집에 가야 해. 은지 깨워 주기로 했어.','I have to go home. I promised I’d wake Eun-ji.')]
      return [...last,...river,
        'Schoolmaster|그 봉투, 안 열어 보시오?|That packet. Are you not going to open it?',
        J('민재 거예요. …아직은 못 열겠어요.','It’s Min-jae’s. …I can’t open it yet.'),
        'Schoolmaster|나는 북쪽으로 가오. 강 건너에 빈집이 하나 있소.|I am going north. There is an empty house across the river.',
        J('전 집에 가야 해요. 동생 깨워 주기로 했어요.','I have to go home. I promised I’d wake my sister.')]
    }
  },
  beats:{sweep,cells,yard,over:slope}
}
