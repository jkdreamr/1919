// What soldiers and companions know, say and do when a plan fails.
import assert from 'node:assert/strict'
import {Battle} from '../src/battle.js'
import {bearing,distance,Field,point,random} from '../src/field.js'
import {spaceActors} from '../src/spacing.js'

const idle={forward:0,right:0,crouch:false,aim:false,run:false}
const original=Math.random
Math.random=random(1919)
const run=(game,seconds,input=idle,each)=>{
  for(let i=0;i<Math.round(seconds*60);i++){
    game.tick(1/60,typeof input==='function'?input(game):input)
    if(each?.(game)) return true
  }
  return false
}
function scene(field=new Field(30,90,-20)){
  const barks=[],cries=[]
  const game=new Battle(field,4,(name,actor,kind)=>{
    if(name==='bark') barks.push([kind,actor])
    if(name==='cry') cries.push(kind.kind)
  })
  return {game,barks,cries,kinds:()=>barks.map(([kind])=>kind)}
}

// A companion the story needs goes down wounded, is left alone on the
// ground, and gets up again once somebody helps him.
{
  const {game,cries}=scene()
  const friend=game.add('lee',2,1,1)
  friend.vital=true
  for(let i=0;i<9;i++) game.damage(friend,40)
  assert.equal(friend.hp,1)
  assert.ok(friend.downed && friend.wound===1)
  assert.equal(cries.at(-1),'down','He cries out himself, there is nobody to do it for him')
  run(game,1)
  assert.equal(friend.down,1)
  const enemy=game.add('enemy',2,14,-1)
  game.p.hp=0
  run(game,2)
  assert.notEqual(enemy.target,friend,'Nobody shoots a man on the ground')
  enemy.hp=0
  game.revive(friend)
  run(game,2)
  assert.ok(!friend.downed && !friend.down && friend.hp>=45)
}

// A named man who isn't spared by the story goes down like anybody. Nobody
// comes, and he bleeds to death. Somebody comes, and he lives.
for(const helped of [false,true]){
  const {game}=scene()
  const friend=game.add('ally',12,1,1)
  Object.assign(friend,{name:'Nam-il',mortal:true})
  game.damage(friend,110)
  assert.ok(friend.downed && friend.hp===1)
  run(game,20)
  if(helped) game.revive(friend)
  run(game,50)
  assert.equal(friend.hp>0,helped)
}

// The soldiers have wounded too. One of them goes back, takes his man by the
// collar and gets him out, and neither of them is in the fight any more.
{
  const {game}=scene()
  game.p.hp=0
  const men=[0,1,2,3].map(i=>game.add('enemy',i*3-4,20,-1))
  for(const a of men) a.unit='patrol'
  const [hurt,...rest]=men
  run(game,1)
  let tries=0
  while(!hurt.downed && tries++<30){hurt.hp=100;hurt.down=0;game.damage(hurt,110)}
  assert.ok(hurt.downed && !game.alive.includes(hurt),'He is out of it')
  run(game,14,idle,()=>rest.some(a=>a.dragging===hurt))
  const mate=rest.find(a=>a.dragging===hurt)
  assert.ok(mate,'Nobody went back for him')
  const {x,d}=hurt
  run(game,5)
  assert.ok(distance(hurt,{x,d})>3 && distance(hurt,mate)<2.2,'He is dragged along the ground')
}

// Two thirds of a section are gone and no officer is left. The rest run,
// on foot, and the fight is over before they are out of sight.
{
  const {game,kinds}=scene()
  const squad=[-4,-2,0,2,4,6].map(x=>game.add('enemy',x,20,-1))
  for(const [i,a] of squad.entries()) a.seed=11+i // no officers among them
  run(game,1)
  assert.ok(game.fighting && !game.retreating)
  for(const a of squad.slice(0,4)) game.damage(a,200)
  run(game,.5)
  let hop=0
  const last=squad.slice(4).map(a=>({a,x:a.x,d:a.d}))
  assert.ok(game.retreating && !game.fighting)
  assert.ok(kinds().includes('fallback'))
  run(game,20,idle,()=>{
    for(const s of last){
      if(!s.a.fled) hop=Math.max(hop,Math.hypot(s.a.x-s.x,s.a.d-s.d))
      s.x=s.a.x
      s.d=s.a.d
    }
    return !game.alive.length
  })
  assert.ok(last.every(({a})=>distance(a,game.p)>30))
  assert.ok(hop<.12,'They run, they are never moved')
}

// A friend told to hold a bank ducks behind it, and comes up again to shoot
// at whoever is still walking about in front of him.
{
  const field=new Field(40,90,-20)
  field.block(0,9,14,.6,1.05)
  const {game}=scene(field)
  const friend=game.add('ally',2,8,1),enemy=game.add('enemy',2,30,-1)
  friend.guardPoint=point(2,8)
  let shots=0,up=0
  run(game,30,idle,()=>{
    enemy.hp=100
    if(friend.shotAt!==shots) shots=friend.shotAt,up++
  })
  assert.ok(up>3,'He came up to shoot '+up+' times')
}

Math.random=original
// Whoever is given an order answers it, in his own voice, and says why when
// he can't.
{
  const {game,kinds}=scene(),field=game.field
  game.index=5
  const friend=game.add('lee',2,1,1),enemy=game.add('enemy',0,20,-1)
  Object.assign(enemy,{hp:1e4,cooldown:1e4})
  run(game,.5)
  game.rally(false)
  assert.ok(friend.command && kinds().at(-1)==='ack')
  friend.command=null
  const refused=(why,text)=>{
    assert.equal(kinds().at(-1),why)
    assert.match(game.orderStatus,text)
    assert.ok(!friend.command,'He says no and goes all the same')
    run(game,1.3)
  }
  friend.mind.pressure=.9
  game.rally(false)
  refused('pinned',/Pinned down/)
  Object.assign(friend.mind,{pressure:0,reloadUntil:game.clock+9})
  game.flankTarget()
  refused('empty',/Loading/)
  friend.mind.reloadUntil=0
  // Something between him and the man he is told to shoot at.
  field.visible=(see=>(a,b,...rest)=>a!==friend && see.call(field,a,b,...rest))(field.visible)
  game.directFire()
  refused('noshot',/No clear shot/)
  friend.d=-18
  Object.assign(game.p,{d:40})
  game.rally(true)
  assert.match(game.orderStatus,/Too far/)
}

// People in the street mind being aimed at and walked into, and
// they stop to listen when somebody shoots a long way off.
{
  const {game,kinds}=scene(new Field(200,400,-20))
  const {p}=game
  game.index=5
  const woman=game.add('woman',0,3,0)
  run(game,1)
  assert.equal(kinds().length,0)
  run(game,.8,{...idle,aim:true})
  assert.ok(kinds().at(-1)==='gun' && woman.afraid && woman.pose==='palms' && distance(woman,p)>3.1)
  run(game,4,{...idle,aim:true})
  assert.equal(woman.pose,'yield')
  run(game,5)
  assert.ok(!woman.afraid && !woman.pose,'She is still frightened of a rifle nobody points at her')
  p.yaw=0
  Object.assign(woman,{x:0,d:2.2,yaw:1})
  const before=kinds().length
  run(game,5)
  assert.ok(Math.abs(bearing(woman,p)-woman.yaw)<.3,'She looks back at whoever stares at her')
  assert.equal(kinds().length,before,'and says nothing')
  Object.assign(woman,{x:.1,d:4})
  game.locals=[]
  run(game,4,{...idle,forward:1},spaceActors)
  assert.ok(kinds().includes('bump'))
  const shooter=game.add('ally',0,190,1)
  shooter.shotAt=game.clock
  run(game,.1)
  assert.equal(kinds().at(-1),'shot')
  assert.ok(woman.duck>.05 && !woman.fright)
}

// Two groups meet in a gate that is wide enough for one, first by themselves
// and then with the player standing in it. Everybody gets through.
for(const blocked of [false,true]){
  const field=new Field(24,60,-20)
  for(const x of [-6.6,6.6]) field.block(x,12,12,.5,2.4)
  const {game}=scene(field)
  Object.assign(game.p,blocked?{x:0,d:12}:{x:9,d:2})
  const walkers=[]
  game.locals=[]
  for(let i=0;i<8;i++){
    const up=i<4,a=game.add(i%4?'man':'woman',(i%2-.5)*1.1,up?7-(i>>1)*1.3:17+((i-4)>>1)*1.3,0)
    walkers.push(Object.assign(a,{dest:point((i%2-.5)*1.4,up?18+(i>>1)*1.3:6-((i-4)>>1)*1.3),speed:1.8}))
  }
  const last=new Map()
  const through=()=>walkers.every(a=>!a.dest || distance(a,a.dest)<1.2)
  run(game,blocked?16:22,idle,()=>{
    spaceActors(game)
    for(const a of walkers){
      const was=last.get(a)
      assert.ok(!was || Math.hypot(a.x-was.x,a.d-was.d)<.2,'Somebody was thrown through the gate')
      last.set(a,point(a.x,a.d))
    }
    return through()
  })
  if(blocked){
    // He is in the way, so they wait or squeeze past. Then he moves on.
    Object.assign(game.p,{x:9,d:2})
    run(game,20,idle,()=>{
      spaceActors(game)
      return through()
    })
  }
  const stuck=walkers.filter(a=>a.dest && distance(a,a.dest)>=1.2)
  assert.equal(stuck.length,0,stuck.map(a=>[a.role,a.x.toFixed(2),a.d.toFixed(2)].join(' ')).join('; ')+(blocked?' with the player in the gate':''))
}

console.log('Wounded companions and broken sections passed')
