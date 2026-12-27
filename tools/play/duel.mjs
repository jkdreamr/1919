// How dangerous is it to be shot at? Plays the same encounters many times.
//   node tools/play/duel.mjs [checkout to compare] [--seeds 32]
// Everything the player does comes from input, except in the first table,
// which measures what happens to somebody who does nothing at all.
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const args=process.argv.slice(2)
const flag=args.indexOf('--seeds')
const seeds=flag<0?32:+args.splice(flag,2)[1]
const only=args.find(a=>a.startsWith('only='))?.slice(5)
const root=pathToFileURL(resolve(args.find(a=>!a.includes('='))??new URL('../..',import.meta.url).pathname)+'/')
const {Battle}=await import(new URL('src/battle.js',root))
const {Field,bearing,chestDrop,clamp,distance,random}=await import(new URL('src/field.js',root))
const {spaceActors}=await import(new URL('src/spacing.js',root))
const levels=['story','resistance','veteran']
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const mean=list=>list.length?list.reduce((a,b)=>a+b,0)/list.length:NaN
const middle=list=>list.slice().sort((a,b)=>a-b)[list.length>>1]
const show=(n,p=1)=>Number.isFinite(n)?n.toFixed(p):'—'

// A yard with low walls, crates and a cart shed. Enough to hide behind on
// both sides, and open ground between.
export function yard(){
  const field=new Field(26,70,-14)
  for(const [x,d,w,l,h] of [[0,2,3.4,.5,1.05],[-7,4,2.6,.5,1.05],[7,5,2.6,.5,1.05],[-3.5,11,1.4,1.4,1.05],
    [5,13,1.6,1.6,1.9],[-10,15,3,.5,1.05],[0,18,2.2,1.2,1.2],[10,19,2.6,.5,1.05],[-6,22,1.6,1.6,1.9],[4,24,3.2,.5,1.05],
    [-13,26,3,2.4,2.4],[-2,29,2.4,.5,1.05],[11,30,3.4,2.6,2.4],[6,34,2.4,.5,1.05],[-8,35,2.6,.5,1.05]]){
    field.block(x,d,w,l,h,h<1.1)
  }
  return field
}
function make(field,difficulty,enemies,allies=[]){
  const count={enemyShots:0,hurt:0,barks:{}}
  const game=new Battle(field,4,(name,a,b)=>{
    if(name==='enemy') count.enemyShots++
    if(name==='hurt') count.hurt++
    if(name==='bark') count.barks[b]=(count.barks[b]||0)+1
  })
  game.difficulty=difficulty
  for(const [x,d] of enemies){
    const pos=field.nearest(x,d)
    const a=game.add('enemy',pos.x,pos.d,-1)
    a.yaw=bearing(a,game.p)
  }
  for(const [x,d] of allies) game.add('ally',x,d,1)
  return {game,count}
}
const still={forward:0,right:0,run:false,crouch:false,aim:false,fire:false}
const line=(n,range)=>Array.from({length:n},(_,i)=>[(i-(n-1)/2)*2.4,range+i%2])

// 1. Somebody stands in the open and does nothing.
function exposed(difficulty,n,range,seed){
  Math.random=random(seed*907+n)
  const {game,count}=make(new Field(30,80,-14),difficulty,line(n,range))
  for(const a of game.people) a.seed+=seed*13
  let seen,first
  for(let i=0;i<60*60;i++){
    game.tick(1/60,still)
    spaceActors(Object.assign(game,{locals:[]}))
    if(seen==null && game.people.some(a=>a.target===game.p)) seen=game.clock
    if(seen!=null && first==null && game.clock-seen>=5) first=100-Math.max(0,game.p.hp)
    if(game.p.hp<=0) break
  }
  return {death:game.p.hp<=0?game.clock-seen:60,five:first??100,accuracy:count.hurt/Math.max(1,count.enemyShots)}
}

// 2. Hands that peek, fire, work the bolt low and change position. They
// aim with the same error and reaction a middling player has.
class Hands {
  constructor(game,seed,{move=true}={}){
    this.game=game
    this.roll=random(seed*7919+3)
    this.up=false
    this.until=.4
    this.move=move
    this.seen=new Map()
    this.wobble=this.roll()*6
  }
  target(){
    const {p,field}=this.game
    let best,cost=Infinity
    for(const a of this.game.alive){
      const height=1.3-chestDrop(a)
      if(!field.visible(p,a,p.y,height)){this.seen.delete(a);continue}
      if(!this.seen.has(a)) this.seen.set(a,this.game.clock)
      const value=distance(p,a)+Math.abs(wrap(bearing(p,a)-p.yaw))*9+(a.retreating?30:0)
      if(value<cost){cost=value;best=a}
    }
    return best
  }
  step(dt){
    const {game}=this,{p,clock}=game
    const out={...still}
    this.wobble+=dt
    const enemy=this.target()
    if(clock>=this.until){
      this.up=!this.up && !game.reload
      this.until=clock+(this.up?1.7+.8*this.roll():.8+.7*this.roll())
      this.shots=game.shots
    }
    // Hit while up: get down. Two rounds away: get down.
    if(this.up && (game.sinceHit<.12 || game.shots-this.shots>=2 || game.reload)){
      this.up=false
      this.until=clock+1+.6*this.roll()
    }
    out.crouch=!this.up
    let yaw=p.yaw,pitch=0
    const look=enemy??this.last
    if(enemy) this.last={x:enemy.x,d:enemy.d}
    if(look) yaw=bearing(p,look)
    if(enemy && this.up){
      const range=distance(p,enemy)
      const sway=.013*Math.sin(this.wobble*2.3)+.008*Math.sin(this.wobble*5.1)
      yaw+=sway
      pitch=Math.atan2(1.27-chestDrop(enemy)-p.y,range)+sway*.4
      out.aim=true
      if(p.aim>.8 && clock-this.seen.get(enemy)>.38 && Math.hypot(wrap(yaw-p.yaw),pitch-p.pitch)<Math.max(.012,.2/range) && !this.pressed){
        out.fire=true
      }
    }
    const limit=7*dt
    p.yaw+=clamp(wrap(yaw-p.yaw)*(1-Math.exp(-dt*13)),-limit,limit)
    p.pitch=clamp(p.pitch+clamp((pitch-p.pitch)*(1-Math.exp(-dt*10)),-limit,limit),-1.4,1.4)
    if(out.fire && !this.pressed) game.trigger()
    this.pressed=out.fire
    return out
  }
}
const cover=[0,.7]
function sheltered(difficulty,n,seed,allies=0){
  Math.random=random(seed*613+n)
  const posts=[[-6,24],[4,25.5],[-13,28],[11,33],[-2,30.5],[6,35.5],[-8,36.5],[0,38],[9,38],[-4,40],[4,41],[12,40]].slice(0,n)
  const {game,count}=make(yard(),difficulty,posts,[[-7,2.7],[7,3.7],[-1.6,.5]].slice(0,allies))
  for(const a of game.people) a.seed+=seed*13
  Object.assign(game.p,{x:cover[0],d:cover[1]})
  const hands=new Hands(game,seed)
  let mine=0,theirs=0
  const damage=game.damage
  game.damage=function(a,amount,at,shooter){
    const alive=a.hp>0,doing=a.mind?.goal??'—'
    damage.call(this,a,amount,at,shooter)
    if(alive && !a.hp && a.side<0){
      shooter===this.p?mine++:theirs++
      count.barks['†'+doing]=(count.barks['†'+doing]||0)+1
    }
  }
  while(game.p.hp>0 && game.fighting && game.clock<120){
    game.tick(1/60,hands.step(1/60))
    spaceActors(Object.assign(game,{locals:[]}))
  }
  return {won:Number(game.p.hp>0 && !game.fighting),time:game.clock,hits:count.hurt,mine,theirs,
    lost:game.people.filter(a=>a.side>0 && !a.hp).length,barks:count.barks}
}

if(!only || only==='open'){
  console.log('Standing in the open. Seconds from being seen to dead, health lost after 5 s, hits per shot')
  for(const difficulty of levels) for(const n of [1,3,6]){
    const cells=[10,20,30].map(range=>{
      const runs=Array.from({length:seeds},(_,i)=>exposed(difficulty,n,range,i+1))
      return range+' m: '+show(middle(runs.map(r=>r.death))).padStart(5)+' s  −'+
        String(Math.round(mean(runs.map(r=>r.five)))).padStart(3)+'  '+show(mean(runs.map(r=>r.accuracy)),2)
    })
    console.log(difficulty.padEnd(11),n+' rifles  ',cells.join('    '))
  }
}
if(!only || only==='cover') for(const allies of [0,3]){
  console.log('Fighting from behind a wall'+(allies?' with '+allies+' companions':' alone'))
  for(const difficulty of levels) for(const n of [4,8,12]){
    const runs=Array.from({length:seeds},(_,i)=>sheltered(difficulty,n,i+1,allies))
    const kills=runs.reduce((a,r)=>[a[0]+r.mine,a[1]+r.theirs],[0,0])
    const barks={}
    for(const r of runs) for(const [k,v] of Object.entries(r.barks)) barks[k]=(barks[k]||0)+v
    console.log(difficulty.padEnd(11),String(n).padStart(2)+' rifles   won '+show(100*mean(runs.map(r=>r.won)),0).padStart(3)+' %   '+
      show(mean(runs.map(r=>r.time)))+' s   hits taken '+show(mean(runs.map(r=>r.hits)))+
      (allies?'   player’s share of kills '+show(100*kills[0]/(kills[0]+kills[1]),0)+' %   companions lost '+show(mean(runs.map(r=>r.lost))):''),
      args.includes('barks=1')?JSON.stringify(barks):'')
  }
}
