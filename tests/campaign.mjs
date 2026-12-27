// The campaign as a player gets it: every part in order on keys and mouse
// alone, each opening on what the one before it left behind. Give a part to
// play only that one; tests/run.mjs plays them side by side.
import assert from 'node:assert/strict'
import {chapters} from '../src/story.js'
import {order} from '../src/campaign.js'
import {plans} from '../src/campaignFights.js'
import {playPart} from '../tools/play/campaign.mjs'
import {onlookers} from '../tools/play/onlookers.mjs'
import {posed} from '../tools/play/posed.mjs'
import {takeOf} from '../src/takes.js'

const asked=process.argv.slice(2).map(part=>isNaN(part)?part:+part)
const raid={manSu:'home',deokJae:'home',namIl:'fighting',orders:'intercepted',losses:0}
for(const part of asked.length?asked:order){
  if(typeof part==='number') assert.ok(plans[part] || part===5,'part '+part+' has no plan')
  const eyes=onlookers(),drawn=posed()
  let line
  const unseen=[]
  // Nobody starts to talk while the screen is black.
  const dark=g=>{
    if(g.withheld || g.queue[0]===line) return
    line=g.queue[0]
    if(line && g.ops?.black) unseen.push(line)
  }
  const run=playPart(part,{carry:{raid,known:[]},seed:3,limit:3000,look(g,t){eyes.look(g,t);drawn(g);dark(g)}})
  const name=typeof part==='number'?chapters[part].name:part
  // What was said is subtitled in two languages, and neither is the other.
  for(const [,line] of run.lines){
    const [who,said,english]=line.split('|')
    assert.ok(who && said && english,line)
    assert.ok(!/[가-힣ぁ-ん]/.test(english),line)
  }
  assert.ok(run.done,name+' stopped: '+JSON.stringify(run.stuck))
  assert.deepEqual(run.holes,[],name+': a word is missing on the screen')
  // Falling again and again from the same checkpoint is the checkpoint's fault.
  assert.ok(run.deaths<5,name+': fell '+run.deaths+' times')
  // One scene that never lets go looks like progress to everything above.
  for(const [scene,t] of run.stages) assert.ok(part===5 || t<480,name+': '+scene+' took '+Math.round(t/60)+' minutes')
  assert.deepEqual(run.conjured,[],name+': somebody appeared or vanished in plain sight')
  assert.deepEqual(eyes.standing,[],name+': somebody without a rifle stands about in the fighting')
  // Pacing a cell is not being sent back and forth.
  assert.ok(run.share<.2 || run.share*run.walked<80,name+' walks back over '+Math.round(run.share*100)+'% of its way')
  // Room to look, walk and think between the lines. The road is one shout for help.
  assert.deepEqual(unseen,[],name+': somebody speaks while the screen is black')
  const talk=run.lines.reduce((n,[,said])=>n+(takeOf(said)?.[1]??0),0)/run.time,pace=run.lines.length/run.time*60
  assert.ok(part==='road' || talk<.56,name+': somebody is talking '+Math.round(talk*100)+'% of the time')
  assert.ok(part==='road' || pace<21,name+': '+pace.toFixed(1)+' lines a minute')
  console.log(name+' '+(run.time/60).toFixed(1)+' min, '+run.deaths+' deaths, '+run.lines.length+' lines, talking '+Math.round(talk*100)+'%')
}
