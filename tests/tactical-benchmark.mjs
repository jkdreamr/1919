// Run with node tests/tactical-benchmark.mjs on both revisions. Stress the
// Broken Line camp by sending both waves at once. Exclude map construction.
import {Front,fronts} from '../src/front.js'
import {random} from '../src/field.js'
import {build} from '../src/world.js'

function battle(difficulty){
  const field=build(4)
  let shots=0,hits=0,bounds=0,rays=0,frames=0
  const game=new Front(field,fronts[0],event=>{
    if(event==='enemy') shots++
    if(event==='hurt') hits++
  })
  game.difficulty=difficulty
  game.spawn()
  const enemies=game.alive
  const ray=field.ray
  field.ray=function(...args){
    rays++
    return ray.apply(this,args)
  }
  const start=performance.now()
  for(;frames<720 && game.p.hp;frames++){
    const forward=frames<150?1:0
    const right=forward?0:Math.sign(Math.cos(game.clock*1.4))
    game.update(1/60,{forward,right})
    for(const enemy of enemies){
      if(enemy.mind?.boundAt===game.clock) bounds++
    }
  }
  const ms=performance.now()-start
  return {frames,shots,hits,bounds,rays,ms}
}

const original=Math.random
try{
  for(const difficulty of ['story','resistance','veteran']){
    const totals={frames:0,shots:0,hits:0,bounds:0,rays:0,ms:0}
    for(let seed=0;seed<=96;seed++){
      Math.random=random(907*seed)
      const result=battle(difficulty)
      if(!seed) continue // warm up
      for(const key of Object.keys(totals)) totals[key]+=result[key]
    }
    console.log(difficulty,{
      ...totals,
      msPerFrame:totals.ms/totals.frames,
      raysPerFrame:totals.rays/totals.frames,
      hitsPerMinute:totals.hits*3600/totals.frames
    })
  }
}finally{
  Math.random=original
}
