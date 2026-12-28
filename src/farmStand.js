import {distance,point} from './field.js'
import {arrive} from './arrivals.js'
import {S,D,N,near,put,saved,says,steps} from './companyLife.js'
import {elder,yard} from './whistle.js'
import {bandage} from './wounded.js'

// They do come back, and more than three of them. The man with the letters is
// not over the hill yet. Whoever carries a lantern sees by it and is seen by
// it, so the first shots are for the lamps: in the dark the men behind them
// are as blind as anybody.
const C=says('Soldier'),G=says('Sergeant'),R=says('Courier'),O=says('Ok-bun')
const level=(ops,story,resistance,veteran)=>({story,resistance,veteran}[ops.game.difficulty]??resistance)
const gun=point(-84.7,-27.2),front=point(-75.7,-26.6),pile=point(-83.6,-31.1),back=point(-80.2,-9.2),eaves=point(-92.6,-14.4)
const hilltop=[[-86.8,-3],[-91,12],[-95,34],[-97,58]]
const units=['night','road','fire','last']
const all=ops=>units.flatMap(unit=>ops.standing(unit))
export const lamps=ops=>ops.people.filter(a=>a.lantern && a.hp>0 && !a.hidden && !a.retreating && units.includes(a.unit))

// ---- What a round can do besides hitting a man ------------------------------------
// True once for the player's last shot, if it went through a small thing here.
export function pierced(ops,at,radius=.3){
  const {p,field}=ops,ray=p.shotRay
  if(!ray || p.shotAt!==ops.clock && ops.clock-p.shotAt>.05) return false
  const dx=at.x-ray.x,dd=at.d-ray.d,dy=at.y+field.ground(at)-(ray.y+field.ground(ray))
  const t=dx*ray.vx+dd*ray.vd+dy*ray.vy
  if(t<=0 || t>ray.range+1.5) return false
  return Math.hypot(dx-ray.vx*t,dd-ray.vd*t,dy-ray.vy*t)<Math.max(radius,t*.0085) && field.visible(p,at,p.y,at.y)
}
const flame=a=>({x:a.x+.34*Math.cos(a.yaw)+.2*Math.sin(a.yaw),d:a.d-.34*Math.sin(a.yaw)+.2*Math.cos(a.yaw),y:.74})
// Glass, oil and a moment of fire on the snow. Then nothing.
function smash(ops,a){
  const at=flame(a),{facts}=ops
  Object.assign(a,{lantern:false,torch:false,unarmed:false,stun:.7,cooldown:2.2+.4*(a.seed%3)})
  ops.game.emit('impact-glass',at)
  ;(facts.oil??=[]).push([at.x,at.d,ops.clock])
  facts.smashed=(facts.smashed??0)+1
}
function spilt(ops){
  for(const [i,[x,d,at]] of (ops.facts.oil??[]).entries()){
    const age=ops.clock-at
    ops.prop('oil'+i,'light',x,d,{y:.12,size:1.5,hidden:!(age>=0 && age<3.4)})
  }
}
function lampsOut(ops){
  for(const a of lamps(ops)) if(pierced(ops,flame(a))) return smash(ops,a),true
  // One that falls with its owner goes out too.
  for(const a of ops.people) if(a.lantern && !(a.hp>0) && units.includes(a.unit)) smash(ops,a)
}

// ---- Who comes, and from where ------------------------------------------------------
// The first of them walk up the lane into the open. The rest hang back at the
// road, and come round by the south once they know where the rifles are.
function company(ops){
  const lead=level(ops,4,5,6),rest=level(ops,3,5,6)
  const want=[...Array(lead)].map((_,i)=>point(-46-i%2*2.4,-35+i*2.6)).concat([...Array(rest)].map((_,i)=>point(-43-i%2*2,-52-i*2)))
  for(const [i,at] of arrive(ops.game,want,{min:36}).entries()){
    const second=i>=lead,k=second?i-lead:i
    const a=ops.cast('night'+i,k===1 && second?'officer':'enemy',at.x,at.d,{side:-1,unit:second?'road':'night',calm:true,staged:true,hidden:false,yaw:-Math.PI/2,lantern:k%2===0,far:90})
    a.unarmed=a.lantern
    ops.send(a,second?[[-47+k%2*2,-45-k*1.6]]:[[-58.5+i%2*2.2,-36.5+i*3.1]],1.5)
  }
}
const men=ops=>all(ops).filter(a=>!a.staged)
function wake(ops,unit,rally,wait=1.2){
  for(const [i,a] of ops.standing(unit).entries()) if(a.staged) Object.assign(a,{staged:false,calm:false,path:null,cooldown:wait+.4*(i%4),aware:ops.clock,rally})
}
function rouse(ops){
  wake(ops,'night',point(-79,-29))
  ops.stealth=false
  ops.facts.alarm=1
}
// Whoever went down gets up again, with a rag round it, before the next of it.
function mend(ops){
  for(const key of ['mentor','lee','namil']){
    const a=ops.who(key)
    bandage(a,62)
    a.hp=Math.max(a.hp,62)
  }
}
function torches(ops){
  const n=level(ops,2,3,4),want=[...Array(n)].map((_,i)=>point(-64+i*1.4,-3+i%2*2))
  for(const [i,at] of arrive(ops.game,want,{min:22}).entries()){
    const a=ops.cast('torch'+i,'enemy',at.x,at.d,{side:-1,unit:'fire',calm:false,staged:true,hidden:false,yaw:-Math.PI/2,lantern:true,torch:true,unarmed:true,far:90})
    ops.send(a,[[-74-i,-6.6+i%2],[-84,-6.4+i%2],[eaves.x+i*1.1,eaves.d+1]],2.35)
  }
}
function rush(ops){
  const n=level(ops,2,4,5),want=[...Array(n)].map((_,i)=>point(-52,-36+i*3))
  for(const [i,at] of arrive(ops.game,want,{min:26}).entries())
    ops.cast('rush'+i,'enemy',at.x,at.d,{side:-1,unit:'last',calm:false,staged:false,hidden:false,yaw:-Math.PI/2,aware:ops.clock,rally:point(-80,-29),cooldown:1.5})
}

// ---- The fight ------------------------------------------------------------------------
const carrier=ops=>ops.who('courier')
const fight=[
  ops=>{
    // He got as far as the turn.
    const man=carrier(ops)
    if(ops.once('turns')){
      company(ops)
      Object.assign(man,{still:null,leaving:false})
      ops.send(man,[[-86.5,-29.2],[-86.2,-26.6]],3.2)
      ops.stealth=true
      ops.talk([R('길에 불이 깔렸어요. 열도 넘어요!','The road’s full of lights. More than ten!')],true)
    }
    if(ops.game.queue.length>1) return false
    return ops.tell('hill',[S('편지가 먼저 나가야 하네. 집 뒤로 해서 언덕을 넘게.','The letters come first. Go round the back and over the hill.'),
      S('우리는 그때까지 막고.','We’ll hold them until you’re over.')]) || ops.elapsed('told',0)>9
  },
  ops=>{
    ops.send(carrier(ops),[[-86.6,-24.5],[-85,-16],[-84,-12.8],[-82.8,-11.8]],3.4)
    return true
  },
  ops=>{
    const {game}=ops
    ops.prop('racks','rifles',gun.x,gun.d,{yaw:1.57,hidden:!!ops.facts.took})
    ops.aim(gun,'Rifle','Take your rifle','')
    if(!ops.offer('rifle',gun,'Take your rifle',{reach:2.3,height:.7})) return false
    ops.facts.took=1
    game.kind='long'
    game.ammo.long=6
    game.emit('reload')
    for(const [key,x,d,yaw] of [['mentor',-75.6,-24.9,1.57],['lee',-79.4,-34.2,1.57],['namil',-84.6,-29.5,1.5]]){
      const a=ops.who(key)
      Object.assign(a,{side:1,still:null,seated:false,path:null,pose:null,holding:null,unarmed:false,vital:true})
      ops.stay(a,x,d,yaw)
    }
    return true
  },
  saved,
  (ops,dt)=>{
    const {p,facts}=ops,left=lamps(ops),near2=left.reduce((a,b)=>!a || distance(b,p)<distance(a,p)?b:a,null)
    if(near(ops,'mentor',9)) ops.once('lamps',[S('등불부터 쏘게. 어두우면 저쪽도 못 보네.','Shoot the lanterns first. In the dark they can’t see us either.')])
    const there=distance(p,front)<3.2 || p.x>-80
    ops.aim(there?near2??front:front,there?'Lantern':'Field wall',there?'Shoot out their lanterns':'Get down behind the field wall',there?left.length+' still burning':'Seong-ho is there already')
    // They walk until somebody stops them. Then they know, whoever it was.
    const walking=ops.standing('night').some(a=>a.path?.length)
    if(ops.clock-(p.shotAt??-9)<.4 || facts.alarm || !walking && ops.elapsed('close',dt)>level(ops,16,10,7)){
      if(!facts.alarm){
        rouse(ops)
        ops.talk([C('あそこだ！ 撃て！','Over there! Fire!')],true)
      }
      return true
    }
    return false
  },
  (ops,dt)=>{
    const {facts}=ops,left=lamps(ops),alive=men(ops)
    const lamp=left.reduce((a,b)=>!a || distance(b,ops.p)<distance(a,ops.p)?b:a,null)
    if(!left.length) ops.chat('blind',[C('何も見えん！','I can’t see a thing!')])
    ops.aim(lamp??alive[0]??front,lamp?'Lantern':'',lamp?'Shoot out their lanterns':'Hold the road until the courier is away',lamp?left.length+' still burning':'They can’t see you until you fire')
    const time=ops.elapsed('held',dt)
    if(!facts.round && (time>16 || alive.length<=level(ops,1,2,3))){
      facts.round=1
      wake(ops,'road',point(-77,-37),.8)
      ops.talk([G('南から回れ！','Round by the south!'),D('오른쪽! 밭담 쪽!','On the right! By the dyke!')],true)
    }
    return facts.round && ops.elapsed('second',dt)>12 && (alive.length<=level(ops,2,3,4) || time>level(ops,44,58,64))
  },
  ops=>{
    torches(ops)
    mend(ops)
    ops.talk([G('裏へ回れ！ 家を焼け！','Round the back! Burn the house!'),N('뒤로 돌아간다! 횃불이야!','They’re going round the back! They’ve got fire!')],true)
    return true
  },
  saved,
  (ops,dt)=>{
    // The house, the people in it and the man with the letters are all on that side.
    const {facts}=ops,left=ops.standing('fire').filter(a=>a.torch),at=left.reduce((a,b)=>!a || distance(b,eaves)<distance(a,eaves)?b:a,null)
    ops.aim(at??back,at?'Torch':'','Stop them before they burn the house','Behind the yard, on the north side')
    for(const a of left){
      if(distance(a,eaves)>3.2 && a.path?.length) continue
      a.setting=(a.setting??0)+dt
      if(a.setting<1.6) continue
      Object.assign(a,{torch:false,lantern:false,unarmed:false,staged:false,aware:ops.clock})
      if(facts.burned) continue
      facts.burned=1
      ;(facts.burns??={}).farm=1
      ops.game.emit('hiss',eaves)
      ops.talk([O('지붕에 불이 붙었어요! 나오세요!','The roof’s on fire! Everybody out!')],true)
    }
    if(left.length) return false
    for(const a of ops.standing('fire')) if(a.staged) Object.assign(a,{staged:false,unarmed:false,path:null})
    return true
  },
  ops=>{
    const man=carrier(ops)
    ops.send(man,hilltop,3)
    rush(ops)
    mend(ops)
    ops.talk([D('지금이다! 가요!','Now! Go!')],true)
    return true
  },
  saved,
  (ops,dt)=>{
    const {facts}=ops,man=carrier(ops),alive=men(ops),away=man.d>26 || man.hidden,time=ops.elapsed('last',dt)
    ops.aim(alive[0]??front,'','Hold them until he is over the hill','')
    if(!away && alive.length) return false
    if(!facts.over){
      facts.over=1
      Object.assign(man,{leaving:true})
      ops.talk([N('넘었다! 언덕을 넘었어!','He’s over! He’s over the hill!')],true)
    }
    // Once the letters are gone there is nothing here worth dying for, on either side.
    if(alive.length>level(ops,2,3,4) && time<level(ops,40,60,75)) return false
    if(ops.once('broke')) for(const unit of units) ops.breakOff(unit,point(-44,-8))
    return all(ops).every(a=>distance(a,ops.p)>24) || ops.elapsed('running',dt)>9
  },
  ops=>{
    ops.stealth=false
    for(const key of ['mentor','lee','namil']) Object.assign(ops.who(key),{side:0,target:null,guardPoint:null,aim:0,duck:0,hp:Math.max(60,ops.who(key).hp),down:0,downed:false})
    put(ops,'mentor',-85.6,-22.6,{face:'player'})
    ops.game.kind='long'
    ops.save()
    return true
  },
  ops=>{
    const him=ops.who('mentor'),host=ops.facts.taken?null:ops.who('elder')
    ops.aim(him,'Seong-ho','Get back to the yard','')
    if(host?.hp && !host.still && !host.path) put(ops,'elder',-87.4,-22.2,{face:'player'})
    if(!near(ops,him,6) || him.path) return false
    return ops.tell('after',[S('…셋, 넷. 다 있군.','…Three, four. All here.'),
      ...host?.hp?[S(ops.facts.burned?'어르신, 집을 지켜 드리지 못했습니다. 저희와 가시지요.':'어르신, 여기는 이제 위험합니다. 저희와 가시지요.',
        ops.facts.burned?'Sir, we couldn’t save your house. Come with us.':'Sir, it isn’t safe here any more. Come with us.'),
        elder(ops,['책만 챙기겠소. …버들골에 아이들이 있다고 했소?','Let me fetch my books. …You said there are children in Willow Hollow?'],['씨앗만 챙기겠네. 봄은 어디나 오니까.','Let me fetch my seed corn. Spring comes everywhere.'])]:[]])
  }
]
// How much of him they can make out. Every lantern that still burns helps them.
export const glow=ops=>Math.min(1,.2+.15*lamps(ops).length+(ops.facts.burned && distance(ops.p,eaves)<13?.5:0))
export const stand={
  // Three old rifles and frozen fingers, at men who have stopped being lit.
  drill:3.4,
  enter(ops){
    const {facts}=ops
    Object.assign(facts,{alarm:0,smashed:0,oil:[],night:1,dawn:.2})
    ops.seat=null
    for(const key of ['okbun','printer','elder']){
      const a=ops.who(key)
      if(a?.hp && !a.hidden) put(ops,key,...{okbun:[-88.6,-26.3],printer:[-89.7,-26],elder:[-89.6,-24.7]}[key],{low:true,face:yard.gate})
    }
  },
  resume(ops){
    const at=ops.facts.at?.stand??0
    ops.stealth=!ops.facts.alarm
    ops.game.kind=at>2?'long':''
    // Whoever was running keeps running.
    if(at>1 && at<8 && !carrier(ops).path) ops.settle(carrier(ops),-82.8,-11.8,{low:true})
    if(at===8) ops.send(carrier(ops),hilltop,3)
  },
  alarm(ops){
    if(!ops.said('turns')) return
    rouse(ops)
  },
  update(ops,dt){
    lampsOut(ops)
    spilt(ops)
    // Their sergeant decides when it has cost enough.
    ops.game.steadfast=(ops.facts.at?.stand??0)<9
    const man=carrier(ops)
    if(!man.path && !man.still && (ops.facts.at?.stand??0)>1 && (ops.facts.at.stand??0)<8) ops.settle(man,-82.8,-11.8,{low:true})
    return steps(ops,'stand',fight,dt) && ops.cut('New Year, 1920')
  },
  leave(ops){
    ops.stealth=false
    ops.game.steadfast=false
    if(!ops.facts.burned) ops.game.deeds.add('farmKept')
  }
}
