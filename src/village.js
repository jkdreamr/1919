import {bearing,clamp,distance,point} from './field.js'
import {bench,drawers,fencePost,pressDoor} from './places.js'
import {arrive,inView} from './arrivals.js'
import {lure} from './dark.js'
import {setback} from './setback.js'
import {unaware} from './sentries.js'
import {hinder,hindered,hunt,runAhead,toss} from './chase.js'
import {tail} from './cues.js'
import {Hens} from './hens.js'
import {bring,closest,gone,line,look,near,put,sees,send,speaking} from './scenes.js'

// The day before market day. A family is about to lose its field. Min-jae wants
// to read the declaration of independence at the market, and Jun-seo prints it
// with him that night. He hides it from everybody at home, promises his sister
// to wake her, and leaves without doing it. Nobody dies of a mistake here, but
// every mistake is somebody's. What later chapters can read in game.deeds:
//   magpies / named            the surveyor saw nothing, or Father is in his book
//   laundry / eunjiCarried     who had the handbill when they were searched
//   riceMother / riceSister / riceOwn  who had his supper
//   tucked / motherKnows       whether Min-jae's mother saw the paper in his jacket
//   cleanPrint                 no blots at the press
//   pressSeen                  the officer saw enough to put the printer's name down
//   allSheets                  no bundle was dropped on the way home
//   eunjiSheet, sheetLeft      one more was printed for Eun-ji, and left by her hand
const J=line('Jun-seo'),E=line('Eun-ji'),D=line('Dae-hyun'),S=line('Sun-hee'),K=line('Min-jae')
const T=line('Tae-sik'),O=line('Ok-bun'),P=line('Printer'),F=line('Officer'),V=line('Surveyor'),R=line('Assistant')
const Do=line('Dol-i'),H=line('Min-jae’s mother'),Mi=line('Shopkeeper')

// The road somebody has measured across the Hans' far field, one stake at a time.
export const stakes=[[56.5,47.6],[53.5,46.5],[50.5,45.4],[47.5,44.3],[44.5,43.2],[41.5,42.1]].map(([x,d])=>point(x,d))
export const transit=point(62.4,50.1)
// The washing hangs across the alley between two houses, and somebody has
// stood his baskets at the end of it.
export const washing={x:16.6,d:38,w:2.4}
export const baskets=point(14.1,37.2)
const yard=point(-17,38)
// Eun-ji's letters, as big as a threshing mat, on the grass behind the school.
export const letters=[{letter:'ㅁ',x:21.4,d:32.4},{letter:'ㅅ',x:25.2,d:35.2},{letter:'ㄴ',x:29,d:32.4}]
export const board=point(3.15,31.3)
export const tree=point(24.1,26)
export const pressLamp={x:-24.9,d:76.5}
export const stack=point(-25.6,75.6)
export const jar=point(-25.5,80.7)
export const toolbox=point(-4.35,17.1)
export const basin=point(3.3,2.85)
export const shoes=point(.62,2.98)
export const parcel=point(-.72,3.02)
// Where each of them sleeps on the floor of the one room, feet to the door.
export const beds={father:point(-2.02,-.62),mother:point(-1.05,-.7),sister:point(.85,-.8)}
export const bed=point(beds.sister.x,beds.sister.d-.75)

// His own place at the table, across from everybody else's.
const table=point(-.9,1),place=point(.75,.72)
// The gap in the Hans' own fence, and how the stakes stand in it.
export const stakeRow=[0,1,2,3,4,5].map(i=>point(-3.3,16.3+i*.42))
const gap=point(-3.3,17.2),home=point(-1.7,16.9)
// Where Min-jae waits in front of Mi-ja's shop, and where Eun-ji asks for chalk.
const minjae=point(.1,35.9),counter=[1.25,35.7]
const minjaes=point(-22.5,46),doorstep=point(-20.1,46.4)
const right=Math.PI/2,sheets=24,bowlful={kind:'bowl',rice:true}
// One lantern before Min-jae's house and one behind it, and the dogs they listen to.
const watch=[
  [[-23,61,0],[-34.5,58.5,2],[-33.5,52.5,1.5],[-23.5,54.5,-1.4]],
  // At the end of the lane he turns up the hill, and behind his back the way down is open.
  [[-15.5,38.4,-1.6],[-4,38.3,1.4],[-1.4,44,0],[-4,38.3,-1.6]]
]
const kennels=[[-21.2,57.8],[-20.9,29.6]]

function family(ops,{abed=false,indoors=false}={}){
  // A hat stays by the door.
  ops.who('father').bare=true
  if(abed){
    for(const [name,{x,d}] of Object.entries(beds)) put(ops,name,x,d,0,{seated:false,pose:'sleep',still:{x,d,yaw:0}})
    return
  }
  if(!indoors) put(ops,'father',-2.45,.72,right,{seated:true})
  put(ops,'mother',-1.75,1.99,2.6,{seated:true})
  put(ops,'sister',-.5,-.25,.2,{seated:true})
}
// Beside him on the mat, close enough to whisper.
const beside=point(-.05,-.2)
const sit=(ops,face=table)=>{ops.seat={x:place.x,d:place.d,eye:1.05,face,fixed:true}}
// Whose face is he looking at, and does he look at the fence? How far the
// middle of the view is from a point, in radians.
const off=(p,at,height)=>{
  const range=distance(p,at),yaw=bearing(p,at),pitch=Math.atan2(height-p.y,range)
  return Math.acos(clamp(Math.cos(pitch)*Math.cos(p.pitch)*Math.cos(yaw-p.yaw)+Math.sin(pitch)*Math.sin(p.pitch),-1,1))
}
// He walks down the fence on the road side and raps on every post. The last
// one is his own.
const along=[23,21.5,20,18.5,17.6]

// While he has his eye to the instrument, while he straightens his back, and
// while he looks round.
const spell=[3.4,.8,1.7]
const glance=(t,cycle)=>{
  const [work,back,turn]=spell,long=work+1.1*Math.sin(cycle*2.3)
  return t<long?0:t<long+back?1:t<long+back+turn?2:3
}
// Round the back of the houses, because one of them is sitting in the lane.
const way=[[22.4,38.4],[13.6,38],[.8,38.6],[-12.8,38],[-21.9,38],[-23.7,34.2]]
const on=[[-21.7,28.4],[-12.8,28.2],[-6.2,24.5],[-4.5,19.4]]
const alley=point(20.9,28.3)
// Where the surveyor's man looks when he has lost them on the far side.
const behind=[[-21.4,28.4],[-21.2,37.6],[-14,38],[-21.2,38.4],[-21.3,47.6]].map(([x,d])=>point(x,d))
// Whoever has lost them runs on to where the way leads.
const trail=[...way.slice(0,5).map(([x,d])=>point(x,d)),...behind.slice(2)]
const onward=a=>trail[Math.min(trail.length-1,trail.indexOf(trail.reduce((m,n)=>distance(a,n)<distance(a,m)?n:m))+1)]


// Dogs on a rope behind the houses. They hear feet long before a man does, and
// they tell the whole street. One who knows the smell of a hand keeps quiet.
function watchdogs(ops,dt){
  const {p,game,facts}=ops
  for(const dog of facts.dogs){
    const range=distance(p,dog)
    dog.wait=Math.max(0,dog.wait-dt)
    if(range<9) dog.heading+=clamp(Math.atan2(Math.sin(bearing(dog,p)-dog.heading),Math.cos(bearing(dog,p)-dog.heading)),-dt*3,dt*3)
    if(dog.friend) continue
    const heard=p.speed>.4 && range<(p.crouch>.6?2.2:p.speed>3.6?12:6)
    dog.up=clamp(dog.up+dt*(heard?1.5:-.3),0,1)
    if(dog.up>=1 && !dog.wait){
      Object.assign(dog,{up:.4,wait:6})
      game.emit('street',dog,'bark')
      lure(game,'door',dog,{heard:24})
    }
    if(p.crouch>.6 && ops.offer('dog'+dog.i,dog,'Let him smell your hand',{time:1,reach:2.6,front:.3,height:.4,hands:'answer'})){
      dog.friend=1
      dog.up=0
    }
  }
}
// Men with lanterns who have seen somebody run. They want him, but they stop
// for paper. With the last bundle gone there is nothing to take home.
function lose(ops,what){
  const {facts,p,game}=ops
  facts.dropped++
  game.emit('paper',p)
  if(--facts.bundles) return ops.notice(what+'   ·   '+facts.bundles+' left')
  setback(ops,'Back to Mr Im for more paper',()=>{
    const safe=facts.minjaeHome>2
    Object.assign(p,safe?{x:-20.6,d:47.6}:{x:-21.6,d:73.4},{yaw:Math.PI,speed:0})
    Object.assign(facts,{bundles:3,pebbles:4,trips:(facts.trips??0)+1})
    for(const b of ops.every('curfew')) unaware(b,{x:b.round.at(-1).x,d:b.round.at(-1).d,leg:0,staged:false,hunt:null})
    // Later at night there are fewer of them about.
    if(facts.trips>1) for(const b of ops.every('curfew').slice(0,facts.trips-1)) Object.assign(b,{hidden:true,hp:0,down:1,calm:false})
    if(!safe) put(ops,'friend',-20.6,74.2,Math.PI)
    ops.save()
  })
}
function runners(ops,dt){
  const {game,p,clock}=ops,after=ops.every('curfew').filter(a=>a.staged)
  game.pursuit=after.length?clamp(4.2-Math.min(...after.map(a=>distance(a,p)))/5,1,4):0
  if(!after.length) return
  const close=after.filter(a=>!hindered(ops,a) && distance(a,p)<9)
  if(close.length && ops.offer('drop',{hp:1,...point(p.x+.5*Math.sin(p.yaw),p.d+.5*Math.cos(p.yaw))},'Drop a bundle',{height:1,cost:-2})){
    for(const a of after) hinder(ops,a,5),a.hunt.seenAt=-9
    lose(ops,'He stops to pick it up')
  }
  for(const a of after){
    const how=hunt(ops,a,dt,{pace:5.2+clamp((distance(a,p)-5)*.15,0,1.1),far:15})
    if(how==='grab' && clock>(ops.freeAt??0)){
      ops.freeAt=clock+2.8
      ops.wrapped=clock+.8
      hinder(ops,a,4)
      game.emit('grasp',p)
      lose(ops,'He tore a bundle out of your jacket')
    }
    if(clock-a.hunt.seenAt<(hindered(ops,a)?99:4.5)) continue
    resign(a)
  }
}
// He gives up and goes back to the nearest corner of his round.
const resign=a=>unaware(a,{leg:a.round.indexOf(a.round.reduce((m,n)=>distance(a,n)<distance(a,m)?n:m)),staged:false,hunt:null})
// A pebble lands where he is looking, and whoever hears it goes to see.
const beats={
  // Six stakes across the field, and a man with his eye to an instrument. How
  // many is Jun-seo good for before he looks round? After that everybody runs.
  stakes:{
    enter(ops){
      Object.assign(ops.facts,{pulled:[5],have:1,flight:0,seen:0,grabs:0,sheet:'up',glance:0,cycle:0,tipped:null,hide:0,under:0,legs:{},
        flock:Hens.loose(yard,[[-16,37.9],[-17.4,38.5],[-18.6,37.6],[-15.2,38.4]],6)})
      put(ops,'sister',36.8,40.4,1.2)
      put(ops,'surveyor',61.7,49.7,1.05)
      put(ops,'taesik',64,48.6,-1.2)
      put(ops,'rodman',alley.x,alley.d,right,{seated:true})
      put(ops,'father',-2.45,16.6,-right)
    },
    resume(ops){
      const {facts,game,p}=ops
      ops.hens=new Hens(ops,facts.flock)
      if(!facts.flight) return
      game.held=ops.who('sister').holding='armful'
      // They are as far behind as they were, not on top of him.
      for(const [name,far] of [['surveyor',15],['taesik',19],['rodman',18]]){
        const a=ops.who(name)
        a.hunt=null
        if(distance(a,p)>far) continue
        const spot=ops.field.nearest(p.x+(p.x>-13?far:-1),p.d+(p.x>-13?1:far))
        put(ops,name,spot.x,spot.d,bearing(spot,p))
      }
    },
    update(ops,dt){
      const {facts,p,game,clock}=ops,{sister,surveyor,taesik,rodman}=game.tags
      ops.hens.update(dt,facts.flight?[surveyor,rodman]:[])
      if(!facts.flight){
        const time=ops.elapsed('eye',dt),now=glance(time,facts.cycle)
        if(now===3) facts.time.eye=0,facts.cycle++
        facts.glance=now%3
        surveyor.pose=facts.glance?null:'write'
        look(ops,'surveyor',facts.glance===2?p:point(70,54),dt)
        look(ops,'sister',surveyor,dt)
        const left=stakes.map((at,i)=>({...at,i})).filter(at=>!facts.pulled.includes(at.i))
        const next=left.at(-1),range=distance(p,surveyor),low=p.crouch>.6
        // The wind in the barley hides a boy who lies still. Nothing hides one who gets up.
        const seen=facts.glance===2 && ops.field.exposedPlayer(surveyor,p)
        const rate=seen?low?p.speed>.4||game.helpTime>0?.75:.1:2.1:low||p.speed<1||range>13?-.5:.7
        facts.wary=clamp((facts.wary??0)+dt*rate*(seen?clamp(1.7-range/20,.7,1.5):1),0,1)
        ops.watched='Surveyor'
        game.suspicion=facts.wary>.04?facts.wary:0
        ops.aim(next,'Stake',undefined,facts.glance===2?'Keep still':low?'':'Hold C to keep low')
        for(const at of left) if(ops.offer('pull'+at.i,at,'Pull',{time:.75,reach:2,front:0,height:.4,hands:'fence',kneel:.55})){
          facts.pulled.push(at.i)
          facts.have++
          game.held='armful'
          game.emit('soil',at)
          game.emit('wood',at)
          if(facts.have===2) ops.chat('more',E('하나 더! 아직 안 봐!','One more! He isn’t looking!'))
        }
        if(facts.glance===1) ops.chat('down',E('오빠, 숙여!','Get down!'))
        if(facts.wary<1 && facts.pulled.length<6 && ops.elapsed('field',dt)<46) return false
        facts.flight=1
        facts.wary=0
        surveyor.pose=null
        ops.watched=null
        ops.chased='The surveyor’s men are after you'
        game.held=sister.holding='armful'
        surveyor.hunt={x:p.x,d:p.d,seenAt:clock,until:clock+1}
        taesik.hunt={x:p.x,d:p.d,seenAt:clock,until:clock+1.6}
        rodman.hunt={x:p.x,d:p.d,seenAt:clock-5,until:clock+1.8}
        ops.talk([V('おい！ その杭を返せ！','Hey! Give those stakes back!'),E('오빠, 뛰어!','Jun-seo, run!')],true)
        ops.save()
      }
      if(clock>surveyor.hunt?.until) surveyor.seated=rodman.seated=false
      // Three men, and each of them runs the way he is built.
      const gap=Math.min(...[surveyor,rodman].map(a=>distance(a,p)))
      const quick=(base,a)=>base+clamp((distance(a,p)-9)*.09,0,1.5)
      const hunts={
        surveyor:hunt(ops,surveyor,dt,{pace:quick(4.7,surveyor),guess:()=>onward(surveyor)}),
        // He was sitting in the lane, so he runs to cut them off instead.
        rodman:hunt(ops,rodman,dt,{pace:quick(5,rodman),guess:()=>{
          if(p.x>13) return alley
          if(p.x>-12) return point(p.x*.5,p.d)
          facts.round=((facts.round??-1)+1)%behind.length
          return behind[facts.round]
        }})
      }
      tail(ops,taesik,surveyor,dt,{gap:3,pace:4.2})
      const seen=Object.values(hunts).includes('sees')
      game.pursuit=seen?clamp(4.4-gap/6,1.5,4):Math.max(.5,(game.pursuit??0)-dt*.6)
      for(const name of ['surveyor','rodman']){
        const a=game.tags[name]
        // What the runner left behind him gets under their feet.
        const {tipped}=facts
        if(tipped && !tipped.spent && distance(a,tipped)<1.2) tipped.spent=1,hinder(ops,a,2.4),a.pose='cower',game.emit('fall',a)
        const hen=!a.henned && ops.hens.left.find(b=>b.fright && distance(a,b)<.9)
        if(hen) a.henned=1,hinder(ops,a,1.5),game.emit('street',hen,'cluck')
        // The surveyor is not a man who ducks.
        if(name==='surveyor' && facts.sheet!=='down' && distance(a,washing)<1.3) facts.sheet='down',hinder(ops,a,2.2),game.emit('cloth',washing)
        if(!hindered(ops,a) && a.pose==='cower') a.pose=null
        if(hunts[name]!=='grab' || clock<(ops.freeAt??0)) continue
        // He gets hold of a stake, not of the boy.
        ops.freeAt=clock+2.6
        ops.wrapped=clock+.7
        hinder(ops,a,2.7)
        facts.grabs++
        facts.seen=1
        facts.have=Math.max(1,facts.have-1)
        game.emit('grasp',p)
        game.emit('wood',a)
        ops.notice('He tore a stake out of your arms')
        ops.once('caught',[V('顔は覚えたぞ！','I know your face now!'),E('놔! 그냥 뛰어!','Let go of it! Just run!')])
      }
      // One hen under a running boy's feet is enough.
      if(p.speed>3.4 && clock>(ops.trod??0) && ops.hens.left.some(b=>distance(b,p)<.6)) ops.trod=clock+3,ops.wrapped=clock+.35
      if(!facts.tipped && ops.offer('tip',baskets,'Pull the baskets down',{reach:2.1,front:-.3,height:.8})){
        facts.tipped={x:baskets.x+.5,d:baskets.d+.9}
        game.emit('straw',baskets)
        game.emit('pottery',baskets)
      }
      // Under the washing, or straight through it.
      const before=facts.x??p.x
      facts.x=p.x
      if(facts.sheet==='up' && before>washing.x && p.x<=washing.x && Math.abs(p.d-washing.d)<1.7){
        if(p.crouch>.4 || p.slide>0) facts.sheet='clear'
        else{
          facts.sheet='down'
          ops.wrapped=clock+.9
          game.emit('cloth',p)
          game.emit('cloth',washing)
        }
      }
      sister.duck=Number(facts.sheet!=='down' && Math.abs(sister.x-washing.x)<1.3 || facts.hide===1 && !sister.path?.length)
      if(facts.hide<2){
        const there=runAhead(ops,sister,way)
        if(sister.x<30) ops.chat('round',E('저기 또 있어! 뒤로 돌아!','There’s another one! Round the back!'))
        if(sister.x<3 && sister.x>-9) ops.chat('west',E('이쪽!','This way!'))
        if(there && !facts.hide) facts.hide=1,ops.once('hide',[E('숙여! 담 뒤로!','Down! Behind the wall!')])
        // They are both looking for him, and he is lying behind a wall.
        const hid=facts.hide===1 && !seen && near(ops,sister,6) && p.crouch>.6
        if(hid && ops.elapsed('hid',dt)>6 && ops.once('where',[V('どこへ行った。','Where did they go?'),R('あっちだ！','That way!')])){
          for(const [name,x] of [['surveyor',-21.2],['rodman',-22.4]]){
            const a=game.tags[name]
            Object.assign(a.hunt,{until:0,away:clock+9})
            ops.send(a,[[x,39],[x,48],[-12.8,48.2],[-1,48]],4.4,{guided:true})
          }
        }
        const past=p.x<-12 && p.d<32 || p.x>-8 && p.x<2 && p.d<30
        if(past || hid && ops.said('where') && ops.elapsed('after',dt)>1.6 || facts.hide===1 && seen){
          facts.hide=2
          facts.legs={}
          ops.chat('now',E('지금이야!','Now!'))
        }
      }else if(!facts.under && runAhead(ops,sister,on)) facts.under=.001
      if(facts.under>0 && facts.under<1){
        facts.under=Math.min(1,facts.under+dt/.55)
        Object.assign(sister,{x:-4.4+1.9*facts.under,walk:1,path:null,yaw:right,duck:1})
        if(facts.under===1) sister.duck=0,send(ops,'sister',[[-1.5,17.8]],4.4)
      }
      const father=ops.who('father')
      if(near(ops,father,18)) look(ops,'father',p,dt)
      const hiding=facts.hide===1 && near(ops,sister,9)
      ops.aim(facts.hide<2?sister:p.x<-5?point(-3.4,20):father,facts.hide<2?'Eun-ji':p.x<-5?'Fence':'Father',
        hiding?'Hide behind the wall':'Run! Get the stakes home',
        hiding?p.crouch>.6?'':'Hold C':p.x>30?'Hold Shift to run   ·   Space over the fence':p.x>washing.x?'Hold C to slide under':p.x<-3 && facts.hide===2?'Over the fence   ·   Space':facts.have+(facts.have>1?' stakes':' stake'))
      return p.x<3 && p.x>-3.2 && distance(p,father)<3.6
    },
    leave(ops){
      ops.freeAt=ops.wrapped=ops.chased=null
      ops.game.pursuit=0
      for(const name of ['surveyor','rodman','taesik']) Object.assign(ops.who(name),{hunt:null,loud:false,pose:null})
      ops.who('sister').duck=0
    },
    skip(ops){Object.assign(ops.facts,{pulled:[0,1,2,3,4,5],have:6,sheet:'down'})}
  },
  // Where do you hide a fence post? Father ties the last of them in while the
  // surveyor comes round the corner.
  fence:{
    enter(ops){
      const {facts}=ops
      Object.assign(facts,{knot:0,hid:0,sheet:'down'})
      ops.talk([
        facts.have>5?E('여섯 개! 다!','Six! That’s all of them!'):E('다는 못 뽑았어. 그래도 이만큼!','We couldn’t get them all. But look!'),
        D('울타리에 섞어 세워라. 못 찾게.','Stand them in with our fence posts. He won’t find them there.')
      ],true)
    },
    resume(ops){
      const {facts,game}=ops,{surveyor,rodman,taesik}=game.tags
      put(ops,'father',-2.45,16.6,-right)
      if(ops.clock<.6){
        put(ops,'sister',-1.4,17.9,-right)
        for(const [i,a] of [surveyor,rodman,taesik].entries()) put(ops,a.key,[-1.4,.4,1.6][i],44+i,Math.PI)
      }else if(distance(ops.who('sister'),home)>3) send(ops,'sister',[[-2.2,21],[-1.4,17.9]],5)
      game.held=ops.who('sister').holding=facts.hid?null:'armful'
      facts.time.hunt=0
      delete facts.said.birds
      Object.assign(facts,{coming:0,kick:0,sweat:0,told:0,leg:0})
    },
    update(ops,dt){
      const {facts,game,p}=ops,{surveyor,taesik,rodman,father}=game.tags
      const time=ops.elapsed('hunt',dt),busy=facts.knot<3
      // They come up the lane, from wherever they lost him.
      if(!facts.coming && time>Math.max(1.2,11-distance(surveyor,home)/2.5)){
        facts.coming=1
        send(ops,'surveyor',[[-.8,30],[-2.3,24.4]],2.5)
        send(ops,'taesik',[[1.4,30],[.9,19]],2.5)
        send(ops,'rodman',[[.6,31],[.4,21.6]],2.5)
      }
      const here=facts.coming && !surveyor.path?.length
      // Stand them in the gap, turn the numbers to the wall, tie them in.
      if(busy){
        const range=distance(surveyor,father)
        ops.hint=here?'He’s right behind you':facts.coming?'They’re '+Math.round(range)+' metres away':'They’ll be here any moment'
        const done=facts.hid===0?ops.offer('stand',gap,'Stand them in the gap',{time:.7,reach:2.2,height:.6,hands:'fence'}):
          facts.hid===1?ops.offer('turn',gap,'Turn the numbers in and rub mud on them',{time:.9,reach:2.2,height:.8,hands:'fence'}):
          facts.knot<2?ops.offer('knot'+facts.knot,fencePost,facts.knot?'Round again':'Wrap the rope',{front:.2,reach:2,time:.6,hands:'fence'}):
          ops.offer('knot2',fencePost,'Pull it toward you',{front:.2,time:.45,reach:3.4,pull:true,hands:'fence'})
        ops.aim(facts.hid<2?gap:fencePost,facts.hid<2?'Gap in the fence':'Rope',undefined,facts.knot===2?'Hold E and step back with S   ·   '+ops.hint:ops.hint)
        if(done){
          game.emit('wood',fencePost)
          if(facts.hid<2){
            facts.hid++
            game.held=ops.who('sister').holding=null
            if(facts.hid===2) ops.talk([D('두 번 감고, 한 번은 네 쪽으로.','Twice around, then once toward you.')],true)
          }else{
            facts.knot++
            if(facts.knot===2) ops.talk([
              J('왜 꼭 제 쪽이에요?','Why toward me?'),
              D('그래야 푸는 것도 네 손이지.','So that you’re the one who can undo it.')
            ],true)
          }
        }
      }else if(!here){
        ops.aim(null,'','Keep a straight face',facts.coming?'Here he comes':'')
      }
      if(!here) return false
      for(const name of ['taesik','rodman']) if(!facts.kick) look(ops,name,father,dt)
      for(const name of ['father','sister']) look(ops,name,surveyor,dt)
      // He asks while he walks along the fence, and he watches what the boy looks at.
      if(ops.once('birds')) ops.talk([
        V('私の杭をどこへやった。','Where are my stakes?'),
        T('말뚝을 어디다 뒀냐고 하십니다.','He wants to know where his stakes are.'),
        D('글쎄다. 까치가 집 지을 때라.','Hard to say. Magpies, maybe. They’re building nests.'),
        T('… カササギだそうです。','…Magpies, he says.')
      ],true)
      if(!facts.kick){
        const walking=facts.leg<=along.length && ops.elapsed('along',dt)<16
        if(walking && !surveyor.path?.length){
          look(ops,'surveyor',point(-3.3,surveyor.d),dt)
          if(ops.elapsed('rap',dt)>.6){
            facts.time.rap=0
            if(facts.leg) game.emit('wood',point(-3.3,surveyor.d))
            if(facts.leg<along.length) send(ops,'surveyor',[[-2.35,along[facts.leg]]],1.15)
            facts.leg++
          }
        }
        if(!busy && !facts.told){
          const fence=Math.min(...stakeRow.map(at=>off(p,at,.75))),face=off(p,surveyor,1.55)
          const down=fence<face && fence<.3
          facts.sweat=clamp((facts.sweat??0)+dt*(down?.62:face<.34?-.3:.2),0,1)
          ops.watched='He’s watching your eyes'
          game.suspicion=facts.sweat>.1?facts.sweat:0
          ops.aim(surveyor,'Surveyor','Keep a straight face',down?'He’s looking where you’re looking':'Look at him. Don’t look at the stakes')
          if(facts.sweat>=1){
            facts.told=1
            surveyor.path=null
            game.emit('grasp',surveyor)
          }
        }
        if(!facts.told && (walking || speaking(ops,'Surveyor','Tae-sik','Dae-hyun'))) return false
        facts.kick=1
        send(ops,'surveyor',[[-2.4,17.7]],1.6)
        return false
      }
      // He gives the fence a kick. It holds, or it doesn't.
      if(facts.kick>1) return !speaking(ops,'Surveyor','Tae-sik','Dae-hyun')
      if(surveyor.path?.length) return false
      look(ops,'surveyor',gap,dt)
      if(ops.elapsed('boot',dt)<.55) return false
      game.emit('impact-wood',gap)
      if(busy) facts.fell=1
      const named=busy || facts.seen || facts.told
      game.deeds.add(named?'named':'magpies')
      ops.talk([
        ...named?[
          V('名前を書け。','Take down his name.'),
          T('… 이름을 적으랍니다.','…He says to write down your name.'),
          D('네가 내 이름을 몰라 묻냐.','You know my name, Tae-sik.')
        ]:[V('… 明日、また打つ。','…I’ll put them in again tomorrow.')],
        T('아저씨. 이 밭은 벌써 길로 정해졌어요.','It’s already decided, sir. This field will be a road.')
      ],true)
      facts.kick=2
      ops.aim(taesik,'Tae-sik','Hear what they want','')
      return false
    },
    leave(ops){
      Object.assign(ops.facts,{knot:3,hid:2,coming:0})
      ops.watched=null
      ops.game.held=ops.who('sister').holding=null
      send(ops,'surveyor',[[1.3,28],[1.2,64],[2,97],[17,98]],2.1)
      send(ops,'rodman',[[2,28],[2,64],[3,97],[18,98]],2.1)
      send(ops,'taesik',[[.5,27],[.45,58.2]],2.4)
    },
    skip(ops){Object.assign(ops.facts,{knot:3,hid:2})}
  },
  // Father has no answer. Min-jae has a sheet of paper and can't stand still,
  // so they read it walking. There is a policeman coming down the same street.
  letter:{
    enter(ops){
      Object.assign(ops.facts,{letter:0,legs:{}})
      send(ops,'friend',[[-1,27],[-1,23.2]],3.4)
    },
    resume(ops){
      const {facts}=ops
      if(!ops.who('sister').path?.length) bring(ops,'sister',1.3)
      if(ops.clock<.6) bring(ops,'friend')
      ops.game.held=facts.letter>0 && facts.letter<4?{kind:'handbill',seed:3}:null
      Object.assign(facts,{eyes:0,eyed:0})
      if(facts.letter>1 && facts.letter<4){
        Object.assign(facts,{letter:2,given:0,legs:{}})
        for(const id of ['patrol','shh','search']) delete facts.said[id]
      }
    },
    update(ops,dt){
      const {facts,game,p}=ops,{sister,friend,post,taesik}=game.tags
      look(ops,'shop',facts.letter===3?post:p,dt)
      if(!facts.letter){
        look(ops,'sister',p,dt)
        ops.aim(friend,'Min-jae',undefined,'')
        if(!near(ops,friend,4)) return false
        facts.letter=1
        ops.talk([
          K('다 봤어! 말뚝 들고 뛰는 거!','I saw you! Running off with his stakes!'),
          K('걸으면서 읽어. 서울에선 벌써 읽었대. 몇천 명이 모여서.','Read this while we walk. They’ve read it out in Seoul already. Thousands came.'),
          K('내일이 장날이잖아. 여기서도 읽자.','Tomorrow’s market day. Let’s read it here.'),
          J('그러다 잡혀가.','They’d arrest us.'),
          K('나 어젯밤에 세 번 토했어. 그래도 갈 거야.','I threw up three times last night. I’m still going.')
        ],true)
        ops.save()
      }
      if(facts.letter===1){
        if(!game.held && ops.elapsed('hand',dt)>1.6) game.held={kind:'handbill',seed:3},game.emit('paper',friend)
        ops.beside('sister',1.3,-.7)
        ops.lead('friend',[[-.9,30],[-.8,36.4]],{pace:2,gap:5})
        ops.aim(friend,'Min-jae','Walk with Min-jae','')
        if(p.d<30.5 || game.queue.length>1) return false
        facts.letter=2
      }
      if(facts.letter===2){
        // He searches whoever is in the street. Behind the cloth nobody is.
        if(ops.once('patrol')){
          send(ops,'post',[[.7,44],[.4,37],[.6,22],[1,8],[.9,-20]],1.75)
          send(ops,'taesik',[[.2,Math.max(49,taesik.d)],[-.2,45],[-.5,38],[-.4,23],[0,8],[0,-21]],1.75)
          ops.talk([Mi('쉿, 순사다.','Shh! A policeman.'),K('이쪽으로!','Over here!')],true)
          facts.legs={}
          send(ops,'friend',[[-1.4,38.7],[-6.1,39.4],[-6.2,41.4]],4.2)
          send(ops,'sister',[[-1.2,38.4],[-5.8,38.9],[-6.1,40.3]],4.2)
        }
        for(const a of [friend,sister]) a.duck=Number(!a.path?.length)
        const low=p.crouch>.6,seen=sees(ops,post,p,17,.25) && !!ops.field.exposedPlayer(post,p)
        facts.eyed=clamp((facts.eyed??0)+dt*(seen?low && p.x<-4?.35:distance(post,p)<9?1.4:.55:-.4),0,1)
        game.suspicion=facts.eyed>.05?facts.eyed:0
        const safe=p.x<-4.9 && p.d>38
        ops.aim(safe?null:point(-6,40.6),'Behind the cloth','Hide before he sees you',safe?low?'':'Hold C':'')
        if(facts.eyed>=1){
          facts.letter=3
          facts.time.pat=0
          facts.given=0
          for(const a of [friend,sister]) a.duck=0
          send(ops,'post',[[clamp(p.x+1.2,-4.6,2),p.d-1.3]],2.6)
          send(ops,'taesik',[[clamp(p.x+1.9,-4.2,2.6),p.d-.2]],2.6)
          if(distance(friend,p)>3) send(ops,'friend',[[p.x-1.1,p.d+.5]],3.4)
          if(distance(sister,p)>2.4) send(ops,'sister',[[p.x-.9,p.d-.6]],3.8)
          ops.talk([F('止まれ。上着の前を開けろ。','Stop there. Open your jackets.')],true)
          return false
        }
        if(post.d>33 || facts.eyed>.3 && post.d>27) return false
        for(const a of [friend,sister]) a.duck=0
        facts.letter=4
        game.held=null
      }
      if(facts.letter===3){
        const time=ops.elapsed('pat',dt),there=!post.path?.length
        // Min-jae is searched first. The policeman looks up every few seconds.
        if(there && ops.once('search')) facts.time.pat=0
        facts.eyes=there?Number(time%3.5>2.3):Number(distance(post,p)<4.5)
        if(there) look(ops,'post',facts.eyes||facts.given>1?p:friend,dt)
        look(ops,'taesik',there?friend:p,dt)
        for(const name of ['friend','sister']) look(ops,name,post,dt)
        if(!(facts.given>1)){
          ops.aim(facts.given?null:sister,facts.given?'':'Eun-ji',facts.given?'Keep still':'Hide the handbill before he searches you',
            facts.given?'':facts.eyes?'He’s looking':'In Eun-ji’s chalk pouch   ·   Or keep it in your jacket')
          const looking=facts.eyes && game.helpTime>.15 && !facts.given
          if(!facts.given && !looking && ops.offer('pouch',sister,'Slip it into Eun-ji’s pouch',{time:.8,reach:2.4,height:.8,front:.3,hands:'papers'})){
            facts.given=1
            game.held=null
            game.emit('paper',sister)
          }
          if(!there || !(looking || time>9 || facts.given && time>3)) return false
          game.deeds.add(facts.given?'eunjiCarried':'laundry')
          ops.talk([
            ...facts.given?[
              F('この子の袋は。','What’s in the girl’s pouch?'),
              T('… チョークです。先生ごっこを。','…Chalk, sir. She plays teacher.')
            ]:[
              F('その膨らみは何だ。','What’s that bulge?'),
              T('… 洗濯物です。','…Laundry, sir.')
            ],
            T('나 다 봤어, 준서야.','I saw it, Jun-seo.'),
            T('내일은 장에 나오지 마. 둘 다.','Stay away from the market tomorrow. Both of you.')
          ],true)
          facts.given=2
          game.held=null
        }
        ops.aim(null,'','Keep still','')
        if(speaking(ops,'Officer','Tae-sik')) return false
        facts.letter=4
        send(ops,'post',[[.6,31],[1,8],[.9,-20]],1.7)
        send(ops,'taesik',[[-.5,30],[0,8],[0,-21]],1.7)
      }
      // She has read every word of it, and now she wants to go.
      ops.aim(friend,'Min-jae','Walk with Min-jae','')
      if(distance(post,p)<6 && ops.elapsed('gone',dt)<3){
        for(const name of ['friend','sister']) look(ops,name,post,dt)
        return false
      }
      if(ops.once('on')) facts.legs={}
      ops.beside('sister',1.3,-.7)
      ops.lead('friend',[[-1.5,41.5],[-.9,49],[-.8,60]],{pace:1.9,gap:5})
      ops.once('asked',[
        E('오빠, 나 그거 다 읽었어. 나도 장에 갈래.','I read the whole thing, Jun-seo. I want to come, too.'),
        J('안 돼. 넌 집에 있어.','No. You’re staying home.'),
        K('오늘 밤에 찍을 거야. 인쇄소로 와. 집에는 말하지 말고.','We’re printing it tonight. Come to the print shop, and don’t tell your family.')
      ])
      return !game.queue.length
    },
    leave(ops){for(const name of ['friend','sister']) ops.who(name).duck=0},
    skip(ops){ops.facts.letter=4}
  },
  // One letter is missing, and then there are twenty-four sheets to pull. The
  // press thumps, the walls are thin, and somebody walks past outside.
  press:{
    place:'The print shop, that night',
    from:[-19.9,77.3,-right,-.05],hour:'night',
    enter(ops){Object.assign(ops.facts,{shut:0,print:0,run:0,blots:0,clean:0,sheets:0,lamp:1,hid:[],passes:0,noise:0,early:0})},
    resume(ops){
      const {facts}=ops
      ops.set('pressDoor',facts.shut?'barred':'open')
      put(ops,'friend',...facts.shut?[-23.1,80.1,2.6]:[-20.7,77.9,-right])
      put(ops,'printer',-25.2,77.7,1.2)
      put(ops,'okbun',-23.7,76.1,1.3)
      for(const name of ['post','guard','taesik','shop','rodman','surveyor']) ops.who(name).hidden=true
      put(ops,'minmother',doorstep.x,doorstep.d,-right)
      family(ops,{indoors:true})
      ops.beat0=null
      facts.noise=0
      facts.outside=0
    },
    update(ops,dt){
      const {facts,game,p,clock}=ops,{guard}=game.tags
      for(const name of ['okbun','printer']) look(ops,name,facts.print?bench:p,dt)
      if(ops.once('welcome')){
        ops.talk([
          K('준서야, 여긴 임 씨 아저씨. 이쪽은 딸 옥분이.','Jun-seo, this is Mr Im, the printer. And Ok-bun, his daughter.'),
          P('선언서에 ‘선’ 자가 하나 모자라네. 저 서랍에서 찾아 주게.','The declaration is one letter short. Find me a “seon” in those drawers.'),
          J('은지가 그랬지. 선 사람 위에, 앉은 사람 밑에.','Eun-ji taught me that one. A man standing, over a man sitting down.')
        ])
        send(ops,'friend',[[-21.6,77.3],[-22.3,78.2]],1.7)
      }
      const friend=ops.who('friend')
      if(!friend.path?.length){
        look(ops,'friend',facts.shut?bench:pressDoor,dt)
        // Last one in shuts the door.
        if(!facts.shut && p.x<-22.6 && friend.x<-22){
          facts.shut=1
          ops.set('pressDoor','barred')
          game.emit('wood',pressDoor)
          send(ops,'friend',[[-22.6,79.4],[-23.1,80.1]],1.7)
        }
      }
      if(!facts.print){
        ops.aim(point(-25.3,78.4),'Drawers of type','Find the letter “seon”','A man standing, over a man sitting down')
        for(const {letter,sound,...at} of drawers){
          if(!ops.offer('type'+letter,at,'Take  '+letter,{reach:1.75,front:.8,height:1.3})) continue
          game.emit('wood',at)
          if(letter==='선'){
            facts.print=1
            ops.talk([O('종이는 내가 놓을게요. 놓을 때마다 당겨요.','I’ll lay the paper. Every time I do, you pull.')],true)
            ops.save()
          }else ops.talk([P('그건 ‘'+letter+'’일세.','That’s a “'+sound+'.”')],true)
        }
        return false
      }
      if(facts.print===1){
        // Somebody with a lantern goes by, once near the start and once when
        // it is going well. The first time Ok-bun says so.
        if(facts.shut && !facts.outside && facts.passes<2 && facts.run>=[5,15][facts.passes]){
          facts.outside=1
          // Nobody in here can see the lane.
          put(ops,'guard',-1,73.2,-right,{post:null,lantern:true,hidden:false})
          // Across the paper front, and then along the window over the lane.
          send(ops,'guard',[[-9,74],[-18.7,77.4],[-20,73.4],[-27,72.9],[-39.6,70.6]],2.1)
        }
        const range=facts.outside?distance(guard,point(-23,75.5)):99,close=range<11.5
        if(close && ops.once('steps')) ops.talk([O('발소리. 멈춰요.','Footsteps. Stop.')],true),facts.hold=1
        if(facts.outside && !close && guard.x<-28){
          facts.outside=0
          facts.passes++
          facts.hold=0
          guard.hidden=true
          ops.chat('go',O('갔어요. 다시.','He’s gone. Go on.'))
        }
        // Every pull is a thump that goes through the wall.
        facts.noise=Math.max(0,facts.noise-dt*(close?.06:.4))
        ops.watched='He can hear the press'
        game.suspicion=close?Math.max(.06,facts.noise):0
        ops.aim(bench,'Press','Keep up with Ok-bun',close?'Keep still until he has gone':facts.run+' of '+sheets+(facts.clean>2?'   ·   '+facts.clean+' clean in a row':'   ·   Press E as the paper goes down'))
        if(!near(ops,bench,2.4)) return ops.beat0=null,false
        // Ok-bun lays, he pulls, and the better it goes the faster she gets.
        const fast=Math.min(facts.clean,12),window=Math.max(.42,.84-.034*fast)
        const beat=ops.beat0??=clock+(facts.run?.8:2.2),age=clock-beat
        if(age>0 && ops.rung!==beat){
          ops.rung=beat
          game.emit('paper',bench)
        }
        if(age>0 && age<window && ops.offer('run'+facts.run+'-'+facts.blots,bench,'Pull',{reach:2.4,front:.1,height:1.2})){
          facts.run++
          facts.clean++
          facts.sheets=1+facts.run
          game.emit('wood',bench)
          ops.beat0=clock+Math.max(.26,.62-.036*fast)
          if(close) facts.noise+=.4
          if(facts.run===2) ops.talk([K('조선의 독립국임과, 조선인의 자주민임을 선언하노라.','We declare Korea independent, and her people free.'),O('소리 내지 말아요. 벽 얇아요.','Not out loud. The walls are thin.')])
          if(facts.run===11) ops.talk([
            O('준서 씨는 왜 해요, 이거?','So why are you doing this?'),
            J('우리 밭에 길을 낸대요. 가만있기 싫어서요.','They’re putting a road through our field. I’m done keeping quiet.')
          ])
        }else if(age>=window){
          // With a policeman under the window she lets him off.
          if(close) return ops.beat0=clock+.55,false
          facts.blots++
          facts.clean=0
          game.emit('paper',bench)
          ops.beat0=clock+.7
          if(facts.blots===1) ops.talk([P('번졌네. 닦고 다시.','It’s blotted. Wipe it and start again.')],true)
        }
        if(facts.noise>=1){
          facts.early=1
          facts.sheets=60
          return true
        }
        if(facts.run<sheets) return false
        if(facts.blots<2) game.deeds.add('cleanPrint')
        facts.print=2
        ops.save()
      }
      // The type is still wet. One more, or leave it.
      game.suspicion=0
      ops.aim(bench,'Press','The type still has ink on it','Hold E and step back with S')
      if(ops.offer('extra',bench,'Print one for Eun-ji',{time:.45,pull:true,reach:3.4,height:1.2,front:.3,hands:'fence'})){
        game.deeds.add('eunjiSheet')
        game.emit('wood',bench)
        game.emit('paper',bench)
        ops.talk([J('이건 내 동생 거요. 내일은 못 데려가니까요.','This one’s for my sister. I can’t take her with me tomorrow.')],true)
        return true
      }
      return ops.elapsed('wet',dt)>7
    },
    leave(ops){
      ops.beat0=ops.watched=null
      const {guard}=ops.game.tags
      if(ops.facts.early) return
      guard.hidden=true
      guard.path=null
    },
    skip(ops){Object.assign(ops.facts,{print:2,hour:'night'})}
  },
  // Nobody has knocked yet. There is a lantern on the road.
  hush:{
    hour:'night',
    enter(ops){Object.assign(ops.facts,{shut:1,sheets:60,lamp:1,hid:[],walking:0,gone:0,heard:0,outside:0})},
    resume(ops){
      const {facts}=ops
      ops.set('pressDoor',facts.shut?'barred':'open')
      ops.thing('pressDoor').ajar=0
      if(facts.gone) return
      put(ops,'printer',-25.2,77.7,1.2)
      put(ops,'okbun',-23.7,76.1,1.3)
      put(ops,'friend',-23.1,80.2,2.6)
      facts.walking=0
    },
    update(ops,dt){
      const {facts,game,p}=ops,{guard,friend}=game.tags
      const shop=point(-22,77.5),door=ops.thing('pressDoor')
      if(!facts.walking && (facts.early || ops.elapsed('hush',dt)>1.2 && !speaking(ops,'Ok-bun'))){
        facts.walking=1
        // Whoever heard the press is at the wall already.
        if(!facts.early || guard.hidden) put(ops,'guard',3,67,-right,{post:null,lantern:true,hidden:false})
        put(ops,'taesik',4.4,66,-right,{hidden:false})
        send(ops,'guard',guard.x<-13?[[-19.8,73.2],[-19.5,77.9]]:[[-3,73.4],[-13,73.6],[-19.5,77.9]],facts.early?1.15:2.4)
        send(ops,'taesik',[[-4,72.5],[-14,72.6],[-20.8,76.7]],facts.early?3.6:2.4)
        if(facts.hid.length<3) ops.talk([O('누가 와. 불. 종이. 판. 빨리!','Somebody’s coming. Lamp. Paper. Press. Quick!')],true)
      }
      const walking=facts.walking,distant=walking?distance(guard,shop):40
      if(!facts.gone){
        const {hid}=facts
        const things=[
          ['lamp',pressLamp,'Blow out the lamp',{reach:2.2},'breath'],
          ['paper',jar,'Put the sheets in the jar',{time:.8,reach:1.9,height:.6,hands:'papers'},'ceramic'],
          ['press',bench,'Throw the cloth over the press',{time:.7,reach:1.8,height:1.2,front:.2,hands:'aid'},'paper']
        ].filter(([id])=>!hid.includes(id))
        const here=walking && !guard.path?.length && distant<6
        if(walking && !ops.said('door')) for(const [id,at,label,how,sound] of things) if(ops.offer('hide'+id,at,label,how)){
          hid.push(id)
          if(id==='lamp') facts.lamp=0
          game.emit(sound,at)
        }
        const busy=things.length && !here
        for(const name of ['printer','okbun','friend']) ops.who(name).seated=!busy
        // The lamp last. Nobody finds a jar in the dark.
        const next=closest(ops,(things.length>1?things.filter(([id])=>id!=='lamp'):things).map(([,at])=>at))
        ops.aim(busy?next:null,'',busy?'Hide everything':'Keep still',
          busy?3-things.length+' of 3 hidden':p.speed>1.5?'They can hear you':'')
        if(!busy && p.speed>1.5 && distant<12 && ops.elapsed('noise',dt)>.5) facts.heard=1
        if(here){
          for(const name of ['printer','okbun','friend']) look(ops,name,pressDoor,dt)
          look(ops,'taesik',p,dt)
          // He holds his lantern up to the paper before he asks. Then the door
          // is pushed a hand's breadth, or as far as there is something to see.
          if(ops.elapsed('peer',dt)<3.5) return false
          if(ops.once('door')){
            if(things.length || facts.heard) game.deeds.add('pressSeen')
            door.ajar=things.length && !facts.lamp?.7:.27
            game.emit('wood',pressDoor)
            ops.talk(facts.lamp?[
              F('あの明かりは何だ。','What’s that light?'),
              T('… 年寄りの内職です。','…Only an old man doing piecework at home, sir.'),
              F('名前を書いておけ。','Put his name down.'),
              T('영감님, 불 끄세요. … 이름 적었습니다.','Put the lamp out, sir. …I’ve written your name down.')
            ]:things.length?[
              F('あれは印刷機か。','Is that a printing press?'),
              T('… 壊れています。','…It’s broken, sir.'),
              F('名前を書いておけ。','Put his name down.'),
              T('… 적었습니다.','…I’ve written it down.')
            ]:facts.heard?[
              F('誰かいるのか。','Is somebody in there?'),
              T('… 年寄りの内職です。','…Only an old man doing piecework at home, sir.'),
              F('名前を書いておけ。','Put his name down.'),
              T('… 적었습니다.','…I’ve written it down.')
            ]:[
              F('誰かいるのか。','Is somebody in there?'),
              T('… 誰もいません。','…Nobody, sir.')
            ],true)
          }
          if(!speaking(ops,'Officer','Tae-sik')){
            facts.gone=1
            door.ajar=0
            game.emit('wood',pressDoor)
            send(ops,'guard',[[-17,84],[-6,84.4],[0,97]],1.9)
            send(ops,'taesik',[[-16,83],[-7,83.4],[1,96]],1.9)
            ops.talk(things.length || facts.heard?[
              O('… 이름을 적었어. 아버지 이름을.','…He wrote it down. Your name.')
            ]:[
              O('… 방금 통역하던 놈, 우리 봤어요.','…The one who was interpreting. He saw us.')
            ])
          }
        }
        return false
      }
      for(const name of ['printer','okbun','friend']) ops.who(name).seated=distant<9
      if(distant<9 || game.queue.length) return false
      if(facts.shut && ops.once('leave')) send(ops,'friend',[[-22.5,78.8],[-22.3,77]],1.7)
      if(facts.shut && !friend.path?.length){
        facts.shut=0
        ops.set('pressDoor','open')
        game.emit('wood',pressDoor)
      }
      const hidden=facts.hid.includes('paper'),at=hidden?jar:stack
      ops.aim(at,hidden?'Jar':'Dry sheets','Take the sheets home to fold','')
      if(!ops.offer('sheets',at,'Take the sheets',{reach:2,height:.6})) return false
      facts.sheets=20
      game.emit('paper',at)
      return true
    }
  },
  // Round the back of the village with twenty sheets each, where nobody has a
  // lantern who isn't looking for somebody, and every other house has a dog.
  home:{
    hour:'night',
    enter(ops){
      const {facts}=ops
      Object.assign(facts,{dropped:0,bundles:3,alarm:0,minjaeHome:0,pebbles:4,dogs:kennels.map(([x,d],i)=>({x,d,i,heading:-right,up:0,wait:0,friend:0}))})
      const men=ops.section('curfew',watch.map(round=>[...round[0]]),{calm:true,lantern:true,pace:1.45})
      for(const [i,a] of men.entries()) a.round=watch[i].map(([x,d,yaw])=>({x,d,yaw,wait:2.4}))
      ops.talk([
        J('등불만 피하면 돼. 따라와.','Just stay out of their lanterns. Follow me.')
      ])
    },
    resume(ops){
      const {facts}=ops
      facts.alarm=0
      ops.dogs=facts.dogs
      ops.set('pressDoor',facts.minjaeHome?'barred':'open')
      for(const a of ops.every('curfew')) if(a.staged) unaware(a,{x:a.round.at(-1).x,d:a.round.at(-1).d,leg:0,staged:false})
      put(ops,'father',-2.62,16,-right)
      family(ops,{indoors:true})
      for(const name of ['taesik','guard']) if(!inView(ops.game,ops.who(name))) ops.who(name).hidden=true
      if(facts.minjaeHome<2){
        facts.minjaeHome=0
        put(ops,'minmother',doorstep.x,doorstep.d,-right)
        ops.who('friend').seated=false
        bring(ops,'friend')
        ops.join('friend')
      }else for(const name of ['friend','minmother']) ops.who(name).hidden=true
    },
    alarm(ops,a){
      // He runs, and so does whoever is close enough to hear him shout.
      ops.facts.alarm=0
      for(const b of ops.every('curfew')){
        if(b!==a && !(distance(a,b)<22)) {b.wakeAt=null;continue}
        Object.assign(b,{calm:true,notice:0,wakeAt:null,curious:null,staged:true,
          hunt:{x:ops.p.x,d:ops.p.d,seenAt:ops.clock,until:ops.clock+(a===b?.7:1.4)}})
      }
      ops.game.emit('whistle',a)
      if(!ops.once('who',[F('誰だ！ 止まれ！','Who’s there? Stop!'),...ops.facts.minjaeHome?[]:[K('뛰어!','Run!')]])) ops.chat('who2',F('そこだ！','There!'))
    },
    update(ops,dt){
      const {facts,game,p}=ops,{friend,minmother}=game.tags
      ops.stealth=true
      if(setback(ops)) return false
      // Nobody is caught on a doorstep with his hands in somebody's jacket.
      if(facts.minjaeHome===1 || facts.minjaeHome===2) for(const a of ops.every('curfew')) a.staged?resign(a):Object.assign(a,{notice:0,wakeAt:null})
      else runners(ops,dt)
      ops.follow(dt)
      gone(ops,'taesik','guard')
      watchdogs(ops,dt)
      toss(ops,'pebbles','Throw a pebble',ops.every('curfew'))
      const hint=p.crouch>.6?'':'Stay out of the lanterns   ·   Hold C to keep low'
      if(!facts.minjaeHome){
        ops.aim(minjaes,'Min-jae’s house','Get the handbills home in the dark',hint)
        look(ops,'minmother',p,dt)
        // Nobody comes to the door with a lantern running at it.
        if(distance(p,minjaes)>3.4 || game.pursuit) return false
        // He is a poor liar, and she has known him all his life.
        facts.minjaeHome=1
        facts.corner=1
        facts.time.basket=0
        ops.leave('friend')
        send(ops,'friend',[[-21.3,46.6]],2)
        ops.talk([
          H('민재야! 이 밤중에 어디 갔다 와?','Min-jae! Where have you been at this hour?'), // voice: whisper
          K('준서네 농기구 고쳐 주고 왔어요.','Fixing some tools for Jun-seo’s father.') // voice: whisper
        ],true)
        return false
      }
      if(facts.minjaeHome===1){
        if(facts.corner){
          // The corner of a handbill hangs out behind him. She only turns her
          // back while she is digging in the basket.
          const time=ops.elapsed('basket',dt),turned=time>3 && time%5>1.7
          look(ops,'minmother',turned?point(minmother.x+3,minmother.d+.4):friend,dt)
          if(!friend.path?.length) look(ops,'friend',minmother,dt)
          ops.aim(friend,'Min-jae','Hide the paper sticking out of Min-jae’s jacket',turned?'':'She’s looking')
          const tuck=turned && ops.offer('tuck',friend,'Tuck it in',{time:.7,reach:2.1,front:.3,hands:'papers'})
          if(!tuck && time<15 && !(!turned && game.helpTime>.3)) return false
          facts.corner=0
          game.deeds.add(tuck?'tucked':'motherKnows')
          game.emit('paper',friend)
          if(!tuck) send(ops,'minmother',[[friend.x+.55,friend.d+.5]],1.6)
          ops.talk([
            ...tuck?[]:
              [H('옷이 이게 뭐니. 다 나왔네.','Look at the state of you. It’s all hanging out.'),K('… 고마워요.','…Thanks.')],
            H('내일 장에 가면 소금 한 되만 사 와.','If you go to market tomorrow, bring me back a measure of salt.'), // voice: whisper
            K('… 네. 장에 갈게요.','…Yes. I’ll go to market.') // voice: whisper
          ],!tuck)
        }
        facts.minjaeHome=2
        ops.save()
      }
      if(facts.minjaeHome===2 && !speaking(ops,'Min-jae','Min-jae’s mother')){
        facts.minjaeHome=3
        send(ops,'minmother',[[-20.6,48.2],[-17.2,48.4],[-13.4,48.8]],1.7)
        send(ops,'friend',[[-20.6,47.7],[-17.2,48.4],[-13.4,48.4]],1.8)
      }
      if(facts.minjaeHome>2) gone(ops,'friend','minmother')
      ops.aim(point(-5.4,17.6),'Home','Get the handbills home in the dark',hint)
      // Past the last lantern it is his own field.
      return p.x>-12 && p.d<34 && !game.pursuit
    },
    leave(ops){
      ops.stealth=false
      ops.dogs=ops.wrapped=null
      ops.game.pursuit=0
      if(!ops.facts.dropped) ops.game.deeds.add('allSheets')
      // Their rounds end at the last house.
      for(const [i,a] of ops.every('curfew').entries()) ops.send(a,[[-24-i*2,46],[-26-i*2,96]],1.5,{side:0,calm:false,guided:true,curious:null,notice:0})
    }
  },
  // Father has driven the stakes in by himself. He asks one question, and it
  // isn't about the paper.
  mend:{
    hour:'night',
    enter(ops){ops.facts.mend=0},
    resume(ops){
      put(ops,'father',-2.62,16,-right)
      family(ops,{indoors:true})
    },
    update(ops,dt){
      const {facts,game,p}=ops,{father}=game.tags
      look(ops,'father',p,dt)
      const told=ops.said('late') && !facts.mend
      ops.aim(told?toolbox:father,told?'Toolbox':'Father',told?'Put the handbills in the toolbox':undefined,'')
      if(!facts.mend){
        if(near(ops,father,5.5)) ops.once('late',[
          J('민재네 농기구 고치느라요.','We were fixing Min-jae’s tools.'),
          D('연장통 여기 있는데.','The toolbox is right here.'),
          D('… 저고리에 든 거, 거기 넣어라.','…Whatever’s in your jacket, put it in there.')
        ])
        if(!ops.said('late')) return false
        if(!ops.offer('box',toolbox,'Put the handbills in the toolbox',{time:.8,height:.4,reach:2,hands:'papers'})) return false
        facts.mend=1
        game.emit('wood',toolbox)
        ops.talk([
          D('은지는 끌어들이지 마라.','Just keep Eun-ji out of it.'),
          D('들어가자. 밥 식는다.','Come inside. Your supper’s getting cold.')
        ],true)
        ops.save()
      }
      return true
    }
  },
  // Four people, three bowls, and nobody says so. His own is the only one he
  // can do anything about. Then he promises something.
  supper:{
    hour:'night',
    enter(ops){
      Object.assign(ops.facts,{ate:0,tally:0,vow:0})
      send(ops,'father',[[-1.9,11],[-.5,5],[-.1,2.5],[-2.5,2.1],[-2.45,.72]],2.1)
    },
    resume(ops){
      const {facts,game}=ops
      ops.counted=false
      for(const a of ops.every('curfew')) Object.assign(a,{hidden:true,hp:0,down:1,calm:false})
      const coming=!!ops.who('father').path?.length
      family(ops,{indoors:coming})
      if(coming) return
      if(facts.sat) sit(ops)
      game.held=facts.sat && !facts.ate?bowlful:null
    },
    update(ops,dt){
      const {facts,game,p}=ops,{father,mother,sister}=game.tags
      if(!father.path?.length && distance(father,point(-2.45,.72))<.8 && !father.seated) Object.assign(father,{seated:true,yaw:right})
      if(!facts.sat){
        ops.aim(place,'Your place','Eat supper with your family','')
        if(!near(ops,place,2.4) || !father.seated || !ops.offer('sit',place,'Sit down',{reach:2.4,height:.3,front:-.4})) return false
        facts.sat=1
        sit(ops)
        game.held=bowlful
        ops.once('ink',[
          S('웬 먹이야? 손에.','Where’s that ink from? On your hands.'),
          J('은지 글씨 봐 주다가요.','I was helping Eun-ji with her letters.'),
          E('나 먹 안 쓰는데. 분필 쓰는데.','I don’t use ink. I use chalk.'),
          J('… 어머니는 안 드세요?','…Aren’t you eating, Mother?'),
          S('난 벌써 먹었지.','I’ve already eaten.')
        ])
        ops.save()
      }
      if(!facts.ate){
        ops.aim(null,'','Give your rice away, or eat it','Three bowls for four people')
        if(!ops.said('ink')) return false
        const own={hp:1,...point(p.x+.7*Math.sin(p.yaw),p.d+.7*Math.cos(p.yaw))}
        const who=ops.offer('riceMother',mother,'Give it to Mother',{reach:3.4,height:.6,front:.955})?'mother':
          ops.offer('riceSister',sister,'Give it to Eun-ji',{reach:3.4,height:.6,front:.955})?'sister':
          ops.offer('riceOwn',own,'Eat it yourself',{height:.8,cost:9})?'own':null
        if(!who) return false
        facts.ate=who
        game.deeds.add({mother:'riceMother',sister:'riceSister',own:'riceOwn'}[who])
        game.held=null
        game.emit('ceramic',table)
        ops.talk([
          ...{
            mother:[
              J('그럼 저랑 나눠 먹어요.','Then share mine, Mother.'),
              S('… 한 숟갈만이다.','…One spoonful. No more.')
            ],
            sister:[
              E('오빠는 안 먹어?','Aren’t you having any?'),
              J('선생님 먼저.','Teachers first.')
            ],
            own:[S('그래, 많이 먹어라.','That’s right. Eat up.')]
          }[who]
        ],true)
        ops.save()
      }
      // For a moment there are only spoons.
      if(!ops.said('dishes')){
        ops.aim(null,'',' ','')
        if(game.queue.length || ops.elapsed('spoons',dt)<2.6) return false
        ops.once('dishes',[
          E('설거지는 오빠.','Jun-seo’s doing the dishes.'),
          J('나라 찾으면 한댔지.','I said I’d do them when Korea’s free.'),
          E('그럼 날마다 적어 놔야지. 하나!','Then I’ll make a mark every day. That’s one!')
        ])
      }
      // One chalk mark under the window for every wash he owes. The wall
      // holds thirty-one of them when he comes back to it.
      if(!facts.tally){
        ops.aim(null,'',' ','')
        if(!ops.counted && game.queue.length<2){
          ops.counted=true
          send(ops,'sister',[[1.2,-.35],[1.75,2.3],[2.2,2.8]],2.3)
        }
        if(distance(sister,point(2.2,2.8))<.5){
          sister.duckUntil=game.clock+1.2
          facts.tally=1
          game.emit('chalk',sister)
        }
        return false
      }
      // Back beside him, where the others can't hear.
      if(!facts.vow){
        if(sister.duckUntil>game.clock) return look(ops,'sister',point(2.31,3.4),dt),false
        facts.vow=1
        send(ops,'sister',[[1.75,2.3],[1.25,-.35],[beside.x,beside.d]],2.3)
      }
      if(facts.vow===1){
        if(sister.path?.length || game.queue.length) return false
        facts.vow=2
        sister.seated=true
        sit(ops,point(sister.x,sister.d))
        ops.talk([
          E('내일 나도 갈 거야. 해 뜨기 전에 깨워.','I’m coming tomorrow. Wake me before the sun’s up.'), // voice: whisper
          E('분필 반은 오빠 거야. 안 깨우면 안 줘. 약속해.','Half of my chalk is yours. But only if you wake me. Promise.') // voice: whisper
        ])
      }
      if(!sister.path?.length) look(ops,'sister',p,dt)
      if(facts.vow===2){
        ops.aim(sister,'Eun-ji','Promise to wake Eun-ji','')
        if(game.queue.length || !ops.offer('vow',sister,'Promise her',{time:.8,reach:2.4,height:.7,front:.3,hands:'assist'})) return false
        facts.vow=3
        ops.talk([J('… 약속할게.','…I promise.')],true) // voice: whisper
        ops.save()
      }
      return !game.queue.length && ops.elapsed('promised',dt)>2.4
    },
    leave(ops){ops.game.held=null},
    skip(ops){ops.facts.tally=1}
  },
  // He promised. The player has to be the one whose hand stops.
  threshold:{
    place:'Before sunrise',
    from:[-1.4,.1,2.15,-.2],hour:'dawn',solemn:true,
    enter(ops){Object.assign(ops.facts,{door:0,tally:1})},
    resume(ops){family(ops,{abed:true})},
    update(ops,dt){
      const {facts,game}=ops
      if(facts.door===0){
        ops.aim(bed,'Eun-ji','Wake Eun-ji','')
        // His hand goes out, and it doesn't touch her.
        if(!facts.raised && ops.offer('wake',bed,'Wake Eun-ji',{time:1.9,reach:1.7,height:.3,kneel:.6,hands:'assist'})){
          facts.raised=1
          game.emit('breath')
        }
        if(!facts.raised || ops.elapsed('raised',dt)<2.2) return false
        facts.door=1
        ops.talk([J('… 미안해, 은지야. 오늘은 너무 위험해.','…I’m sorry, Eun-ji. It’s too dangerous today.')]) // voice: whisper
        ops.save()
        return false
      }
      if(game.deeds.has('eunjiSheet') && !game.deeds.has('sheetLeft') &&
        ops.offer('leave',bed,'Leave her the page',{time:.8,reach:1.7,height:.3,hands:'papers'})){
        game.deeds.add('sheetLeft')
        game.emit('paper',bed)
        ops.save()
      }
      if(facts.door===1){
        ops.aim(shoes,'Shoes','Leave without her','')
        if(!ops.offer('shoes',shoes,'Put on your shoes',{height:.3,reach:1.8})) return false
        facts.door=2
        game.emit('chalk')
        ops.talk([J('… 깨워 주면 준다더니.','…You said I’d only get my half if I woke you.')])
        ops.save()
      }
      if(facts.door===2){
        ops.aim(parcel,'Rice balls','Leave without her','')
        if(!ops.offer('parcel',parcel,'Take the rice balls',{height:.3,reach:1.8})) return false
        facts.door=3
        game.emit('paper',parcel)
        ops.talk([S('… 해 지기 전에 와.','…Be home before dark.')])
        ops.save()
      }
      // Everybody in that house has known since supper. Father has tied the
      // handbills up for him.
      ops.aim(toolbox,'Toolbox','Fetch the handbills','')
      if(facts.door===3){
        if(!ops.offer('bundles',toolbox,'Take the handbills',{time:.8,height:.4,reach:2,hands:'papers'})) return false
        facts.door=4
        game.emit('paper',toolbox)
        ops.talk([J('… 아버지가 묶어 놓으셨네.','…Father has tied them up for me.')]) // voice: quiet
      }
      return !game.queue.length
    }
  }
}

export const village={
  version:4,beats,
  // Where somebody stands who comes back from an older save.
  poses:{stakes:[43.4,42.6,1.2,-.2],fence:[-1.5,19.6,-2.5,-.1],letter:[-.6,21,0,-.04],hush:[-22.8,77.6,-right,-.1],
    home:[-21.6,73.4,Math.PI,-.04],mend:[-5.6,21,2.4,-.1],supper:[0,6,Math.PI,-.1]},
  voices:{
    'Dol-i':'dol','Sun-deok':'sundeok','Mak-dong':'makdong',
    Surveyor:'surveyor',Assistant:'rodman','Tae-sik':'taesik',
    'Min-jae’s mother':'minmother',Printer:'printer','Ok-bun':'okbun',
    Officer:ops=>ops.who(ops.game.past('letter')?'guard':'post')
  },
  lines:{
    fence:()=>[E('밭이 없어지면 우린 뭐 먹고 살아요?','What will we live on if they take the field?')],
    supper:()=>[D('불 끄자.','Lamp out.')]
  },
  // Dry field walls, low enough to get over and high enough to lie behind.
  things(ops){
    for(const [i,[x,d,w,l]] of [[-22.7,34.4,.55,4.6],[-28,65.4,5,.55],[-29.6,46.4,.55,5],[-28.6,34.6,4.6,.55]].entries()) ops.put('dyke'+i,'wall',x,d,{w,l,h:1.02})
  },
  cast(ops){
    const add=(name,role,x,d,yaw,props)=>ops.cast(name,role,x,d,{yaw,guided:true,watch:false,fixed:true,...props})
    add('surveyor','official',61.7,49.7,1.05)
    add('taesik','official',64,48.6,-1.2,{seed:121,activity:'read'})
    add('rodman','official',alley.x,alley.d,right,{seed:18})
    add('washer','woman',21.6,36.6,2.6,{seed:172})
    add('master','man',25.2,20,-right,{seed:77})
    add('pupil0','child',22.32,18.3,right,{seated:true})
    add('pupil1','child',22.32,21.7,right,{seated:true})
    add('pupil2','child',23.82,18.3,right,{seated:true})
    add('dol','child',24.6,30.4,right,{seed:23})
    add('sundeok','child',26.2,31,right,{seed:12,small:true})
    add('makdong','child',27.3,30.2,right,{seed:31,small:true})
    add('granny','woman',1.55,30.2,.8,{seed:118})
    add('oldman','man',1.4,32.3,1.9,{seed:141})
    add('minmother','woman',2.6,74.6,Math.PI,{seed:205})
    add('printer','man',-25.2,77.7,1.2,{seed:93})
    add('okbun','woman',-23.7,76.1,-.4,{seed:52,activity:'daughter'})
  },
  // A sheet round his head, or a wet one across his chest.
  steer:(ops,input)=>ops.wrapped>ops.clock?{...input,run:false,pace:.4}:input,
  // A lantern shows whoever it falls on. Everything else is a shape.
  sight:15,
  light(ops,p,a){
    if(ops.facts.hour!=='night') return 1
    return a?.lantern && distance(a,p)<7 && Math.cos(bearing(a,p)-a.yaw)>.5?1:.2
  },
  always(ops,dt){
    const {game}=ops,{washer}=game.tags
    if(game.past('fence')) gone(ops,'surveyor','rodman')
    if(!game.past('letter')){
      if(game.at('stakes')||game.at('fence')) for(const name of ['dol','sundeok','makdong']) if(near(ops,ops.who(name),16)) look(ops,name,ops.p,dt)
      if(near(ops,washer,9)) look(ops,'washer',ops.p,dt)
    }
  }
}
