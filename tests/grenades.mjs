// Grenades, the machine gun and what happens at arm's length. All of it is
// played through input, the way the page does it.
import assert from 'node:assert/strict'
import {Battle} from '../src/battle.js'
import {Field,bearing,distance,random} from '../src/field.js'
import {place} from '../src/objects.js'
import {atFeet,blastDamage,explode,foresee,launch,ringing,threatening,throwFrom} from '../src/grenades.js'
import {emplace,relieve,restoreGuns,saveGuns} from '../src/machineGun.js'
import {restorePlayer,saveActor,savePlayer} from '../src/roster.js'

const still={forward:0,right:0,run:false,crouch:false,aim:false,fire:false,grenade:false}
function world({walls=[],difficulty='resistance'}={}){
  const events=[],field=new Field(40,90,-20)
  const game=new Battle(field,4,(name,a,b)=>events.push({name,a,b,at:game?.clock}))
  for(const [x,d,w,l,h] of walls) field.block(x,d,w,l,h,h<1.1)
  Object.assign(game,{difficulty,locals:[],queue:[],events})
  return game
}
const run=(game,seconds,input={},each)=>{
  for(let i=0;i<seconds*60;i++){
    game.tick(1/60,{...still,...typeof input==='function'?input(game):input})
    if(each?.(game)) return true
  }
}
const heard=(game,name)=>game.events.filter(e=>e.name===name)

Math.random=random(19)
{ // A tap throws. It flies where the arc said, bounces, rolls and goes off
  // four seconds after the pin.
  const game=world()
  game.p.grenades=2
  const end=foresee(game,throwFrom(game.p),game.p.y+.08)
  run(game,1/60,{grenade:true})
  run(game,.6)
  assert.equal(game.p.grenades,1)
  assert.equal(game.grenades.length,1)
  const g=game.grenades[0]
  let top=0
  run(game,3.2,{},()=>{top=Math.max(top,g.h)})
  assert.ok(top>1.8,'it goes up before it comes down')
  assert.ok(distance(g,end)<.6,'the arc tells the truth: '+distance(g,end).toFixed(2))
  assert.ok(end.d>14 && end.d<30,'a man’s throw: '+end.d.toFixed(1)+' m')
  run(game,.6)
  const [blast]=heard(game,'blast')
  assert.ok(blast && !game.grenades.length)
  assert.ok(heard(game,'knocked').length>0,'you can hear it land')
  // The rifle is back in his hands.
  game.trigger()
  assert.equal(game.shots,1)
}
{ // Held, it stays in the hand and shows the arc. The right button puts it away.
  const game=world()
  game.p.grenades=1
  run(game,1,{grenade:true})
  assert.ok(game.arm && game.arm.path.length>12)
  game.trigger()
  assert.equal(game.shots,0,'no shot with a grenade in the hand')
  run(game,.1,{grenade:true,aim:true})
  assert.ok(!game.arm && game.p.grenades===1)
}
{ // It comes back off a wall, and doesn't go through one.
  const game=world({walls:[[0,8,6,.5,3]]})
  game.p.grenades=1
  run(game,1/60,{grenade:true})
  run(game,3)
  const [g]=game.grenades
  assert.ok(g.d<7.75,'off the wall: '+g.d.toFixed(2))
}
{ // Cover protects, distance protects, and lying flat helps.
  assert.ok(blastDamage(1)>=100 && blastDamage(4)>35 && blastDamage(4)<90 && blastDamage(9)===0)
  const hurt=(crouch,wall,range=3.5)=>{
    const game=world({walls:wall?[[0,1.2,3,.4,1.05]]:[]})
    run(game,.6,{crouch})
    explode(game,{x:0,d:range})
    return 100-game.p.hp
  }
  assert.ok(hurt(false,false)>40)
  assert.ok(hurt(true,false)<hurt(false,false))
  assert.equal(hurt(true,true),0)
  assert.ok(hurt(false,true)<hurt(false,false),'a low wall keeps the legs')
  assert.ok(hurt(false,false,1)>=100 && hurt(false,false,8.5)===0)
}
{ // Far enough off to live: thrown about, deaf for a moment, and blind.
  const game=world()
  const a=game.add('enemy',0,30,-1)
  explode(game,{x:0,d:5})
  assert.ok(ringing(game)>.3 && game.shoved.amount>.2)
  assert.ok(heard(game,'ringing').length)
  run(game,1)
  assert.ok(!game.field.visible(game.p,a),'smoke')
  run(game,5)
  assert.ok(game.field.visible(game.p,a) && !ringing(game))
}
{ // He is thrown, not put somewhere else.
  const game=world(),a=game.add('enemy',0,20,-1)
  Object.assign(a,{x:.4,d:21})
  explode(game,{x:0,d:20})
  let at={x:a.x,d:a.d},most=0,whole=0
  run(game,.6,{},()=>{
    const step=distance(a,at)
    most=Math.max(most,step)
    whole+=step
    at={x:a.x,d:a.d}
  })
  assert.ok(whole>.5 && most<.2,`${whole.toFixed(2)} m, at most ${most.toFixed(2)} in one frame`)
}
{ // It strikes the scenery through the same rules as a bullet.
  const game=world()
  const fence=place(game.field,{id:'f',kind:'fence',x:0,d:6,w:4,l:.2}),cart=place(game.field,{id:'c',kind:'cart',x:12,d:6,w:2,l:1.4})
  explode(game,{x:0,d:5})
  assert.ok(fence.parts.some(hp=>hp<=0))
  assert.equal(cart.hp,16)
}
{ // Whoever is behind a wall leaves it. That is what it is for.
  let left=0,men=0
  for(let seed=1;seed<=12;seed++){
    Math.random=random(seed*77)
    const game=world({walls:[[0,20,4,.5,1.05]]})
    const pair=[game.add('enemy',-1,20.8,-1),game.add('enemy',1,20.8,-1)]
    pair.forEach((a,i)=>{a.seed=seed*13+i;a.yaw=Math.PI})
    run(game,1.5,{crouch:true})
    launch(game,{x:0,d:22,vx:0,vd:0,vy:0},.4,{shooter:game.p})
    const from=pair.map(a=>({x:a.x,d:a.d}))
    run(game,3)
    men+=2
    left+=pair.filter((a,i)=>distance(a,from[i])>2.5 || a.down>.8).length
    assert.ok(heard(game,'bark').some(e=>e.b==='grenade'))
    run(game,2.5)
    assert.ok(pair.every(a=>!a.dodge),'and then they think of something else')
  }
  assert.ok(left/men>.9,left+' of '+men+' got away from it or lay flat')
}
{ // Never at people who have nothing to do with it, nor at his own.
  for(const side of [0,1]){
    const game=world()
    game.p.grenades=1
    const end=foresee(game,throwFrom(game.p),game.p.y+.08)
    const other=game.add(side?'ally':'woman',end.x+1.5,end.d,side)
    const mate=game.add('ally',2,0,1)
    run(game,1/60,{grenade:true})
    run(game,.5,{},g=>{Object.assign(other,{x:end.x+1.5,d:end.d})})
    assert.equal(game.p.grenades,1)
    assert.ok(!game.grenades?.length && game.holdFireUntil>0)
    assert.ok(heard(game,'bark').some(e=>e.b==='ours' && e.a.side>0),'a friend says so')
    assert.ok(mate.hp)
  }
}
{ // Theirs: for a man who won't come out. A shout first, time to run after.
  let thrown=0,escaped=0,stayed=0
  for(let seed=1;seed<=10;seed++) for(const runs of [true,false]){
    Math.random=random(seed*31)
    const game=world({walls:[[0,1,3,.5,1.05],[3,18,3,.5,1.05]]})
    const a=game.add('enemy',3,19,-1)
    Object.assign(a,{seed:seed*5+1,grenades:1})
    game.p.hp=100
    const steadfast=()=>{a.hp=100;if(!runs || !threatening(game)) game.p.hp=Math.max(game.p.hp,100)}
    let wind,land,bang=null
    run(game,30,g=>{
      const near=threatening(g)
      const go=runs && near && near.lying
      return go?{forward:-1,run:true}:{crouch:!(g.clock%4<.8)}
    },g=>{
      if(!heard(g,'blast').length) steadfast()
      if(a.lob) wind??=g.clock
      if(g.grenades?.length) land??=g.clock
      if(heard(g,'blast').length){bang=100-g.p.hp;return true}
    })
    if(bang===null) continue
    thrown++
    assert.ok(heard(game,'bark').some(e=>e.b==='throw' && e.at<land-1),'he shouts and winds up first')
    if(runs) escaped+=Number(bang<30)
    else stayed+=bang
  }
  assert.ok(thrown>=14,'thrown '+thrown)
  assert.ok(escaped>=thrown/2*.85,'whoever runs gets away: '+escaped)
}
{ // One of theirs at his feet can go back where it came from.
  const game=world()
  game.p.d=0
  launch(game,{x:.3,d:.6,vx:0,vd:0,vy:0},.1,{shooter:null})
  run(game,.4)
  assert.ok(atFeet(game))
  run(game,1/60,{grenade:true})
  run(game,.6)
  assert.ok(game.grenades[0].shooter===game.p && game.grenades[0].vd>1 && game.p.grenades===0)
}

// ---- The machine gun -------------------------------------------------------
const gunWorld=(walls=[],more={})=>{
  const game=world({walls,...more})
  const crew=[[0,31],[-.6,30.3],[1,32]].map(([x,d],i)=>Object.assign(game.add('enemy',x,d,-1),{seed:20+i,yaw:Math.PI,unit:'gun'}))
  const gun=emplace(game,{x:0,d:30,yaw:Math.PI,arc:.6,side:-1,crew,ready:true})
  return {game,gun,crew}
}
{ // Bursts, a strip, a pause to feed. Whoever stands there is hit, and
  // whoever is down behind stone isn't.
  const {game,gun}=gunWorld([[0,1.2,3,.5,1.05]])
  let feeding=0,bursts=0,was=false
  run(game,24,g=>({crouch:g.clock>.3 && g.clock%5>1}),g=>{
    g.p.hp=100
    feeding+=Number(gun.feeding>0)/60
    if(gun.burst && !was) bursts++
    was=gun.burst
  })
  assert.ok(heard(game,'gun').length>45 && bursts>7,heard(game,'gun').length+' rounds in '+bursts+' bursts')
  assert.ok(feeding>2.5 && feeding<12,'pauses '+feeding.toFixed(1)+' s')
}
{ // It is slower than a man who runs across.
  let caught=0,stood=0
  for(let seed=1;seed<=8;seed++) for(const runs of [true,false]){
    Math.random=random(seed*131)
    const {game,gun,crew}=gunWorld()
    for(const a of crew.slice(2)) a.hidden=true
    game.p.x=-14;game.p.d=9
    game.p.yaw=Math.PI/2
    let lost=0
    run(game,5,runs?{forward:1,run:true}:{},g=>{lost+=100-g.p.hp;g.p.hp=100})
    if(runs) caught+=lost
    else stood+=lost
  }
  assert.ok(stood>caught*2.2 && stood/8>40,'standing '+(stood/8).toFixed(0)+', running across '+(caught/8).toFixed(0))
}
{ // Gunner, then loader, then nobody.
  const {game,gun,crew}=gunWorld()
  Object.assign(game.p,{x:20,d:0})
  run(game,1.2)
  assert.equal(crew[0].serving,'gunner')
  assert.equal(crew[1].serving,'loader')
  game.damage(crew[0],300)
  assert.ok(!gun.out)
  run(game,3)
  assert.equal(crew[1].serving,'gunner')
  assert.ok(distance(crew[1],gun)<1.2)
  game.damage(crew[1],300)
  run(game,2)
  game.damage(crew[2],300)
  run(game,.1)
  assert.ok(gun.out && heard(game,'gunOut').length===1)
  // Now it is anybody's.
  Object.assign(game.p,{x:gun.x,d:gun.d+1,yaw:0})
  assert.equal(game.gunNear,gun)
  assert.ok(game.manGun() && game.manning===gun)
  const target=game.add('enemy',Math.sin(gun.yaw)*1,gun.d-14,-1)
  target.seed=3
  const pose=()=>{
    Object.assign(target,{x:Math.sin(gun.yaw),d:gun.d-14})
    game.p.yaw=bearing(game.p,target)
  }
  run(game,1,{},pose)
  gun.strips=1
  gun.rounds=8
  // The gun jolts the picture of somebody who has never fired anything else.
  let jolt=0
  run(game,2,{fire:true},()=>{pose();assert.ok(Number.isFinite(game.kick));jolt=Math.max(jolt,Math.abs(game.kick))})
  assert.ok(jolt>0)
  assert.ok(!target.hp || target.downed,'his own gun now')
  run(game,3,{fire:true})
  assert.ok(gun.rounds<30 && gun.strips===0,'a strip goes in by itself')
  run(game,9,{fire:true})
  assert.ok(gun.rounds===0)
  run(game,.1)
  run(game,.1,{fire:true})
  assert.ok(gun.empty && heard(game,'gunEmpty').length)
  assert.ok(game.manGun() && !game.manning)
  const before=game.shots
  game.trigger()
  run(game,.3)
  assert.equal(game.shots,before+1,'his own rifle again')
}
{ // A grenade settles it.
  const {game,gun}=gunWorld()
  Object.assign(game.p,{x:20,d:0})
  run(game,.5)
  explode(game,{x:.6,d:30.4})
  assert.ok(gun.broken && gun.out && !game.gunNear)
}
{ // From behind it can't turn, and they take to their rifles.
  const {game,gun,crew}=gunWorld()
  Object.assign(game.p,{x:3,d:38,yaw:Math.PI})
  crew[0].yaw=0
  run(game,6,{},g=>{g.p.hp=100})
  assert.ok(gun.out && crew.every(a=>!a.gun))
}
{ // Three men carry it up, set it down and only then fire.
  const game=world()
  Object.assign(game.p,{x:25,d:0})
  const crew=[[0,60],[0,61],[1,62]].map(([x,d])=>game.add('enemy',x,d,-1))
  const gun=emplace(game,{x:0,d:40,yaw:Math.PI,arc:.6,side:-1,crew})
  assert.equal(gun.state,'carried')
  run(game,3)
  assert.ok(gun.d<56 && gun.d>42,'on the way '+gun.d.toFixed(1))
  run(game,12)
  assert.equal(gun.state,'up')
  assert.ok(distance(gun,{x:0,d:40})<.1)
}
{ // Shot on the way. Others run to where it was dropped and bring it up.
  const game=world()
  Object.assign(game.p,{x:25,d:0})
  const add=([x,d])=>Object.assign(game.add('enemy',x,d,-1),{guardPoint:{x,d}})
  const crew=[[0,60],[0,61]].map(add)
  const gun=emplace(game,{x:0,d:40,yaw:Math.PI,arc:.6,side:-1,crew})
  run(game,2)
  for(const a of crew) Object.assign(a,{hp:0,down:1})
  run(game,1)
  assert.ok(gun.out)
  const dropped={x:gun.x,d:gun.d},more=[[9,68],[10,69]].map(add)
  relieve(gun,more)
  let last={...more[0]}
  run(game,3,{},()=>{
    assert.ok(distance(last,more[0])<.12,'he runs, he does not slide')
    last={x:more[0].x,d:more[0].d}
    if(distance(more[0],gun)>1.3) assert.ok(distance(gun,dropped)<.05,'nobody has hold of it yet')
  })
  assert.ok(!gun.out)
  run(game,18)
  assert.ok(gun.state==='up' && distance(gun,{x:0,d:40})<.1)
}
{ // A checkpoint keeps the gun, its crew, the strips and what he carries.
  const {game,gun,crew}=gunWorld()
  game.p.grenades=3
  run(game,1)
  gun.strips=2
  game.damage(crew[0],300)
  run(game,.1)
  const saved=JSON.parse(JSON.stringify({guns:saveGuns(game),player:savePlayer(game)}))
  const again=world()
  for(const a of game.people) Object.assign(again.add('enemy',a.x,a.d,-1),{hp:a.hp})
  restoreGuns(again,saved.guns)
  restorePlayer(again,saved.player)
  assert.equal(again.p.grenades,3)
  const [copy]=again.guns
  assert.equal(copy.strips,2)
  assert.ok(copy.state==='up' && copy.crew.length===2 && copy.crew[0]===again.people[1])
}

// ---- At arm's length -------------------------------------------------------
{ // The butt of the rifle: only at somebody, twice for most men.
  const game=world()
  assert.equal(game.strikeOut(),false,'nobody there: the key means something else')
  const a=game.add('enemy',0,1.5,-1)
  a.yaw=Math.PI
  game.reload=.3
  assert.ok(game.strikeOut())
  assert.equal(game.reload,0,'loading can wait')
  run(game,.25)
  assert.ok(a.hp<60 && a.hp>0 && a.stun>.5 && a.d>1.6)
  run(game,.5)
  a.d=1.5
  assert.ok(game.strikeOut())
  run(game,.3)
  assert.ok(!a.hp || a.downed)
}
{ // The bayonet comes when the rifle is open. He shouts, he runs, and a step
  // aside or a blow is enough.
  const meet=(answer,seed)=>{
    Math.random=random(seed*53)
    const game=world()
    const a=Object.assign(game.add('enemy',0,7.5,-1),{seed:2+seed*4,yaw:Math.PI})
    a.cooldown=30
    let rush,hurt=0
    run(game,9,g=>{
      if(!a.rush && !rush && g.clock>.6) g.reload=Math.max(g.reload,.05),g.reload=Math.min(g.reload,.5)
      if(a.rush) rush=true
      const close=a.rush && distance(a,g.p)<1.9
      if(answer==='strike' && close) g.strikeOut()
      return answer==='step' && a.rush?.phase==='thrust'?{right:1,run:true}:{}
    },g=>{hurt+=100-g.p.hp;g.p.hp=100;a.cooldown=9;return hurt>0 || answer==='strike' && a.stun>1})
    return {rush,hurt,warned:heard(game,'bark').some(e=>e.b==='charge')}
  }
  const runs={}
  for(const answer of ['none','step','strike']) runs[answer]=Array.from({length:8},(_,i)=>meet(answer,i+1))
  assert.ok(runs.none.filter(r=>r.rush).length>=5,'they do come: '+runs.none.filter(r=>r.rush).length)
  for(const r of Object.values(runs).flat()) if(r.rush) assert.ok(r.warned)
  const hits=list=>list.filter(r=>r.hurt).length
  assert.ok(hits(runs.none)>=5,'standing there hurts: '+hits(runs.none))
  assert.ok(hits(runs.step)<=2 && hits(runs.strike)<=1,'step '+hits(runs.step)+' strike '+hits(runs.strike))
}
{ // Taken from any side and left at any moment, it always lets him go again.
  for(const yaw of [0,.8,-2]) for(let side=0;side<8;side++) for(const stay of [.05,.15,.3,.5,1.2]){
    const game=world(),{p}=game,angle=yaw+side*Math.PI/4
    const gun=emplace(game,{x:0,d:20,yaw,arc:.7,side:1,ready:true})
    Object.assign(p,{x:1.05*Math.sin(angle),d:20+1.05*Math.cos(angle),yaw:angle+Math.PI})
    run(game,.05)
    assert.ok(game.manGun(),'from side '+side)
    let at={x:p.x,d:p.d},most=0
    const watch=()=>{most=Math.max(most,distance(p,at));at={x:p.x,d:p.d}}
    run(game,stay,{},watch)
    game.manning=null
    run(game,.4,{},watch)
    assert.ok(game.field.open(p.x,p.d),`yaw ${yaw}, side ${side}, after ${stay} s he is stuck in the gun`)
    assert.ok(most<.2,'no jump either: '+most.toFixed(2))
    const left={x:p.x,d:p.d}
    p.yaw=bearing(gun,p)
    run(game,1,{forward:1})
    assert.ok(distance(p,left)>.8,`yaw ${yaw}, side ${side}, after ${stay} s he can't walk away`)
  }
}
// Saved while he lay flat for one: after a retry he is on his feet. A wounded
// man stays where he fell.
assert.equal(saveActor({role:'ally',x:0,d:0,hp:80,down:.9,dodge:{}}).down,undefined)
assert.equal(saveActor({role:'ally',x:0,d:0,hp:80,down:.4,rising:true}).down,undefined)
assert.equal(saveActor({role:'ally',x:0,d:0,hp:20,down:1,downed:true}).down,1)
console.log('Grenades fall where they are thrown, cover counts, a machine gun can be timed and taken, and nobody is stabbed without warning')
