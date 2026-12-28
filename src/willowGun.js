import {arrive} from './arrivals.js'
import {bearing,distance,point} from './field.js'
import {explode,lobAt} from './grenades.js'
import {emplace,relieve} from './machineGun.js'
import {tags as riflemen} from './riflemen.js'
import {able} from './wounded.js'
import {has,say} from './willowCast.js'

// Three families are over and two people are left when they bring a machine
// gun round the last house. It fires down the road and through the gap in the
// flood bank, along the rope. Whoever wants to cross has to silence it first.
// It swings only a little: by the mill or through the east field he gets past
// it, to the zelkova or behind the long wall. Once it is quiet it can be
// turned round, and the lane they come up is narrow.
//
//   facts.gun   1 it is coming or firing   2 it is quiet, and they come for it   3 the road is held
const {J,S,N,K,M}=say
export const nest=point(.2,92)
const firing=.3,ours=.55
// Behind the zelkova, and behind the long wall in the east.
export const sides=[point(-6.8,104.6),point(4.7,109)]
const waitFor={story:95,resistance:72,veteran:60}
const theGun=ops=>ops.game.guns?.find(gun=>gun.id==='road')
const quiet=gun=>gun.out || gun.broken || !gun.strips && gun.rounds<=0
// As long as it hasn't had its say, three more run for it.
const crews=3,enough=14
const crew=ops=>ops.section('gunners',arrive(ops.game,[point(4.2,85),point(4.6,83.4),point(3.8,82)],{min:30}).map(({x,d})=>[x,d,0]))

export function bringGun(ops,column){
  const {facts,game}=ops
  facts.gun=1
  game.field.roadTries=0
  facts.crews=1
  facts.upFor=0
  emplace(game,{id:'road',...nest,yaw:0,arc:firing,side:-1,crew:crew(ops),strips:12})
  ;(facts.columns??={}).guard=1
  column(ops,'guard',5,[.4,74],[[0,86],[-1.6,97]])
  ops.talk([S('기관총이다! 저게 있으면 아무도 못 건넌다!','A machine gun! Nobody crosses while that’s there!'), // voice: shout
    ...has(ops,'deokjae')?[K('수류탄 두 개예요. 형이 가져가요.','Two grenades. You take them.')]:has(ops,'mansu')?[M('수류탄이 두 개 있네. 자네가 가져가.','I’ve got two grenades. You take them.')]:
      [S('수류탄 두 개다. 네가 가져가라.','Two grenades. Take them.')],
    has(ops,'namil')?N('길로 가면 안 돼! 옆으로 돌아! 담 뒤로!','Not up the road! Go round! Behind the walls!'): // voice: shout
      S('길로 가면 안 된다! 옆으로 돌아라! 담 뒤로!','Not up the road! Go round! Behind the walls!')],true) // voice: shout
  game.p.grenades=Math.max(2,game.p.grenades??0)
  game.emit('ready')
  ops.save()
}
// What is left in it, for a retry. One that never got there stays in the road.
function keep(facts,gun){
  facts.gunLeft=gun.state==='up'?{broken:gun.broken,strips:gun.strips,rounds:gun.rounds}:null
}
// Whoever has been killed here before meets fewer of them each time, down to
// a little over half. The field outlives the retry, the save doesn't.
const fewer=(ops,n)=>Math.round(n*Math.max(.55,1-.15*(ops.game.field.roadTries??0)))
// After a retry it stands where it stood, with whoever was left to serve it.
export function resumeGun(ops){
  const {facts,game}=ops,left=facts.gunLeft
  if(!facts.gun) return
  game.field.roadTries=(game.field.roadTries??-1)+1
  if(facts.gun>1) return void (left && emplace(game,{id:'road',...nest,yaw:Math.PI,arc:ours,side:-1,ready:true,out:true,...left}))
  emplace(game,{id:'road',...nest,yaw:0,arc:firing,side:-1,crew:ops.every('gunners').filter(a=>a.hp>0 && !a.retreating),strips:12})
}
// By evening somebody has taken it away.
export function clearGun(ops){
  const {game}=ops
  game.manning=null
  for(const stand of game.field.gunStands?.values()??[]) stand.destroyed=true
  game.field.grid.clear()
  game.guns=null
}

// Returns true while the last two have to wait for it.
export function roadGun(ops,dt,column){
  const {facts,game,p}=ops
  if(facts.gun>2) return false
  const gun=theGun(ops)
  if(!facts.gun){
    // A breath first. They have just watched the third family get out of the water.
    if(ops.elapsed('lull',dt)>2.4) bringGun(ops,column)
    return true
  }
  if(facts.gun===1){
    const up=gun.state==='up'
    const near=sides.reduce((a,b)=>distance(b,p)<distance(a,p)?b:a)
    // The way round while he is still at the bank, then the thing itself.
    const far=p.d>114 && Math.abs(p.x)<24
    ops.aim(far?near:gun,far?'Way round':'Machine gun','Silence the machine gun',"It can’t swing far. Come at it from the side")
    if(up && gun.men?.length) facts.upFor+=dt
    if(gun.out && !gun.broken && !facts.lobbed && facts.crews<crews && facts.upFor<enough){
      facts.crews++
      relieve(gun,crew(ops))
    }
    rake(ops,gun)
    if(!quiet(gun)){
      volunteer(ops,gun,ops.elapsed('raking',up?dt:0),dt)
      return true
    }
    facts.gun=2
    gun.focus=null
    facts.time.counter=0
    // Whoever is still beside it has only his rifle now.
    Object.assign(gun,{strips:4,rounds:30,feeding:0,crew:[],men:[],out:true})
    for(const a of ops.every('gunners')) if(a.gun===gun) Object.assign(a,{gun:null,serving:null})
    // They have lost it, and they go back to where the others are.
    for(const unit of ['road','fields','mill','gunners','guard']) if(ops.breakOff(unit,point(0,58))) facts['ran'+unit]=1
    keep(facts,gun)
    if(facts.went) ops.talk([S('…저 애가 너 대신 갔다.','…He went instead of you.')],true) // voice: low
    ops.talk([gun.broken || gun.state!=='up'?S('멎었다! 또 온다. 길을 막아라!','It’s stopped! More of them. Hold the road!'):S('멎었다! 그 총 돌려라! 길로 또 온다!','It’s stopped! Turn that gun round! More of them on the road!')],!facts.went) // voice: shout
    comeUp(ops)
    ops.save()
    return true
  }
  // Theirs until a moment ago, and pointing the wrong way.
  if(gun && game.manning===gun && gun.yaw<Math.PI){
    gun.yaw=Math.min(Math.PI,gun.yaw+dt*2.3)
    gun.arc=gun.yaw<Math.PI?.12:ours
  }else if(gun && game.manning!==gun && gun.arc!==ours) Object.assign(gun,{yaw:Math.PI,arc:ours})
  // The next ones don't show themselves before he has got this far for good.
  const held=ops.owed && !facts.columns?.last && ops.elapsed('unsafe',dt)<9
  const t=ops.elapsed('counter',held?0:dt)
  const ready=gun?.state==='up' && !gun.broken
  if(gun) keep(facts,gun)
  const sent=facts.columns??={}
  // Up the lane, then along the backs of the walls on both sides of it, then
  // whoever the officer has left.
  comeUp(ops)
  const spent=unit=>sent[unit] && ops.standing(unit).length<3
  // Never all of them at once on somebody who has stayed at the bank.
  const room=['last','more'].reduce((n,unit)=>n+ops.standing(unit).length,0)<7
  if(t>2.6 && !sent.last){
    sent.last=1
    column(ops,'last',fewer(ops,7),[-.6,56],[[-.8,76],[-.6,97]])
  }
  if(!sent.more && t>8 && (spent('last') || room && t>18)){
    sent.more=1
    column(ops,'more',fewer(ops,7),[-7,60],[[-6.6,74],[-.8,97]])
    ops.talk([S('담 뒤로도 온다! 옆을 봐라!','Behind the walls too! Watch the sides!')],true) // voice: shout
  }
  if(!sent.end && t>18 && (spent('more') || room && t>36)){
    // Never a checkpoint with men already at his throat, and never the last of
    // them on top of everybody who came before.
    const left=ops.standing('more').length
    if(left<3) ops.save()
    sent.end=1
    column(ops,'end',Math.max(4,fewer(ops,8)-left),[.4,54],[[.2,76],[-.4,97]],true)
  }
  const usable=ready && !game.manning && (gun.rounds>0 || gun.strips>0) && distance(gun,p)<30 && t<16
  ops.aim(usable?gun:null,'Machine gun',usable?'Turn the gun on the road':'Hold the road','')
  if(!(spent('end') && spent('more')) && t<80) return true
  facts.gun=3
  ops.talk([S('됐다! 강으로! 뛰어!','That’s enough! To the river! Run!')],true) // voice: shout
  for(const name of ['mentor','rifle0','rifle1']){
    const a=ops.who(name),home={mentor:[-3.5,134.3],rifle0:[-10.5,134.6],rifle1:[10.6,134.6]}[name]
    if(able(a??{hp:0})) Object.assign(a,{guardPoint:point(...home)})
  }
  ops.save()
  return false
}

// Three of them come up to the garden walls and hold the road with him. When he
// is on the gun itself, two of those watch the walls on either side of it.
const garden={mentor:[-6.6,117],rifle0:[6.4,119.9],rifle1:[-8.4,117]},beside={rifle0:[5.4,97.4],rifle1:[-5.6,97.6]}
function comeUp(ops){
  const forward=ops.p.d<104?1:0,{facts}=ops
  if(facts.flanks===forward) return
  facts.flanks=forward
  for(const name of Object.keys(garden)){
    const a=ops.who(name)
    if(able(a??{hp:0})) Object.assign(a,{still:null,path:null,guardPoint:point(...forward && beside[name]||garden[name])})
  }
}

// With nobody in front of it, it goes on hammering the gap in the bank and
// the road up to it. That is what keeps them all on the wrong side, and it is
// how he hears where it stands.
function rake(ops,gun){
  const a=gun.men?.[0],b=a?.target,{clock}=ops
  const facing=b?.hp>0 && Math.abs(Math.atan2(Math.sin(bearing(gun,b)-gun.yaw),Math.cos(bearing(gun,b)-gun.yaw)))<firing
  gun.focus=facing?null:{x:5.2*Math.sin(clock*.31),d:126+7*Math.sin(clock*.19+1),y:.55}
}

// He won't go, so somebody else does, and it costs him.
function volunteer(ops,gun,t,dt){
  const {facts,game}=ops
  if(t<(waitFor[game.difficulty]??72)) return
  // Nobody left to go. Their belts don't last for ever.
  const dry=()=>{
    gun.strips=0
    if(ops.elapsed('dry',dt)>7) gun.rounds=0
  }
  if(!facts.went){
    const a=riflemen.map(tag=>ops.who(tag)).filter(a=>able(a??{hp:0})).sort((a,b)=>distance(a,sides[0])-distance(b,sides[0]))[0]
    if(!a) return dry()
    facts.went=a.key
    ops.release(a)
    ops.talk([say.rifle('내가 간다! 엄호해!','I’ll go! Cover me!')],true) // voice: shout
    ops.send(a,[[-16,131.6],[-16.6,119],[-11,110.6],[sides[0].x,sides[0].d]],4.8,{errand:'bold'})
    return
  }
  const a=ops.who(facts.went)
  if(!able(a??{hp:0})) return dry()
  const out=ops.elapsed('went',dt)
  if(!facts.lobbed){
    if(distance(a,sides[0])>1.6 && out<18) return
    const from=lobAt(game,a,nest)
    if(!from) return dry()
    facts.lobbed=1
    ops.release(a)
    a.grenades=1
    a.guardPoint=point(a.x,a.d)
    a.lob={at:game.clock,from}
    return
  }
  // He has to stand up straight to throw it that far.
  const since=ops.elapsed('lobbed',dt)
  if(since>1.9 && a.hp){
    const by=ops.enemies.filter(b=>!b.calm).sort((b,c)=>distance(b,a)-distance(c,a))[0]
    if(by) game.emit('shot',by)
    game.damage(a,300,{x:a.x,d:a.d,y:1.2},by)
  }
  if(since>4.4) explode(game,nest,{shooter:a})
}
