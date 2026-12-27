// npm test. Each file is independent, so run one per core.
import {spawn} from 'node:child_process'
import {readdirSync} from 'node:fs'
import {availableParallelism} from 'node:os'
import {order} from '../src/campaign.js'

const skip=new Set(['run.mjs','tactical-benchmark.mjs'])
// Start the long ones first so they don't finish alone at the end.
const slow=['campaign.mjs 4','campaign.mjs 5','campaign.mjs 6','campaign.mjs','raid.mjs','withdrawal.mjs']
const rank=job=>{
  const i=slow.findIndex(name=>job===name || job.startsWith(name+' '))
  return i<0?99:i
}
const wanted=process.argv.slice(2)
const files=readdirSync(new URL('.',import.meta.url)).filter(f=>f.endsWith('.mjs') && !skip.has(f) &&
  (!wanted.length || wanted.some(w=>f.startsWith(w))))
  // Each part of the story is a job of its own.
  .flatMap(f=>f==='campaign.mjs'?order.map(part=>f+' '+part):[f])
  .sort((a,b)=>rank(a)-rank(b))
let failed=0
const next=()=>{
  const file=files.shift()
  if(!file) return
  return new Promise(done=>{
    const started=Date.now()
    const [script,...args]=file.split(' ')
    const child=spawn(process.execPath,[new URL(script,import.meta.url).pathname,...args])
    let output=''
    child.stdout.on('data',data=>{output+=data})
    child.stderr.on('data',data=>{output+=data})
    child.on('close',code=>{
      if(code) failed++
      console.log((code?'FAIL ':'pass ')+file+' '+((Date.now()-started)/1000).toFixed(1)+' s')
      if(code || wanted.length) console.log(output.trimEnd())
      done()
    })
  }).then(next)
}
await Promise.all(Array.from({length:Math.max(1,availableParallelism())},next))
console.log(failed?failed+' failed':'All passed')
process.exitCode=failed?1:0
