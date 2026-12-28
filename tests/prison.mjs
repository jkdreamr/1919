// Ten days and one night in the prison, on keys and mouse alone: what he
// writes, whom he knocks for, who follows him out, and every way of doing it.
import assert from 'node:assert/strict'
import {playPrison} from '../tools/play/prison.mjs'

const freed=['prisonerFreed','printerFreed','teacherFreed','studentFreed','boatmanFreed','porterFreed']
const runs=[
  {seed:1,mode:'rush'},
  {seed:2,mode:'rush',quiet:false,dead:false,wrong:true},
  {seed:3,mode:'rush',reload:true,brothers:'SS',to:'cell5'},
  {seed:4,mode:'listen',dead:false},
  {seed:5,mode:'rush',quiet:false,reload:true,brothers:'SS'}
]
for(const options of runs){
  const label=JSON.stringify(options),heard=new Set()
  const run=playPrison({...options,watch(g){
    const line=g.queue[0]
    if(!line || heard.has(line)) return
    heard.add(line)
    // Nobody says a word after he has died.
    if(line.startsWith('Min-jae|')) assert.ok(g.tags.cell3.hp>0,label+' '+line)
  }})
  const {game}=run,{deeds}=game,has=name=>deeds.has(name)
  assert.ok(game.done,label+' stopped at '+game.objective?.event)
  assert.deepEqual(run.conjured.map(c=>c.what+' '+c.who+' '+c.range),[],label)
  assert.equal(has('deadNames'),options.dead!==false,label)
  assert.equal(has('taesikHurt'),options.dead===false,label)
  assert.equal(has('namesKept'),options.brothers!=='SS',label)
  assert.ok(freed.filter(has).length>=2,label)
  // The nail goes to one man. The porter loses it again if the player gives him away.
  assert.equal(has('nail'),options.to!=='cell5' && !options.wrong,label)
  assert.equal(new Set(game.people.map(a=>a.key).filter(Boolean)).size,game.people.filter(a=>a.key).length,label)
  if(options.seed===3) assert.equal(game.shots,0,label)
}
console.log('prison ok')
