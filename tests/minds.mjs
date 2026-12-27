// What soldiers and companions know, say and do when a plan fails.
import assert from 'node:assert/strict'
import {Battle} from '../src/battle.js'
import {distance,Field,point,random} from '../src/field.js'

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
  const barks=[]
  const game=new Battle(field,4,(name,actor,kind)=>{if(name==='bark') barks.push([kind,actor])})
  return {game,barks,kinds:()=>barks.map(([kind])=>kind)}
}

// A companion the story needs goes down wounded, is left alone on the
// ground, and gets up again once somebody helps him.
{
  const {game,kinds}=scene()
  const friend=game.add('lee',2,1,1)
  friend.vital=true
  for(let i=0;i<9;i++) game.damage(friend,40)
  assert.equal(friend.hp,1)
  assert.ok(friend.downed && friend.wound===1)
  assert.deepEqual(kinds(),['hit'],'He cries out himself, there is nobody to do it for him')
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
console.log('Wounded companions and broken sections passed')
