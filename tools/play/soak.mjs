// Looks for places where the story stops: plays every part to its end on many
// different evenings, with different people alive and different things done.
//
//   node tools/play/soak.mjs 1 12            every part, twelve evenings each
//   node tools/play/soak.mjs 8 8 7 5         evening 8 of parts 7 and 5
import {pathToFileURL} from 'node:url'
import {order} from '../../src/campaign.js'
import {playPart} from './campaign.mjs'

const raids=[
  {manSu:'home',deokJae:'home',namIl:'fighting',orders:'intercepted',losses:0},
  {manSu:'dead',deokJae:'home',namIl:'hurt',orders:'post',losses:4},
  {manSu:'home',deokJae:'dead',namIl:'lost',orders:'post',losses:2},
  {manSu:'dead',deokJae:'dead',namIl:'fighting',orders:'intercepted',losses:3}]
const deeds=['letterHeld','legBound','armBound','heldFire','haeSuHome','chilBokHome','porterFreed','boatmanFreed','studentFreed','namesKept',
  'printerFreed','dolSafe','grandmotherSafe','warned','chalkShared','typeSaved','lesson','salt','socks']
export const evening=(part,n)=>playPart(part,{carry:{raid:raids[n%4],known:deeds.filter((_,i)=>(n*7+i*3)%5<3),destination:n%2?'father':'minjae'},
  seed:n*31+5,hurry:n%3===0,difficulty:n%3 && n%2?'veteran':'resistance'})

if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const [from=1,to=from,...parts]=process.argv.slice(2)
  let stuck=0
  for(const part of parts.length?parts.map(p=>isNaN(p)?p:+p):order) for(let n=+from;n<=+to;n++){
    const r=evening(part,n)
    if(!r.done) stuck++
    console.log(part,n,r.done?'ok':'STUCK '+JSON.stringify(r.stuck),(r.time/60).toFixed(1)+' min',r.deaths+' deaths',r.conjured.length?JSON.stringify(r.conjured.slice(0,3)):'')
  }
  process.exitCode=stuck?1:0
}
