// npm test. Each file is independent, so run one per core.
import {spawn} from 'node:child_process'
import {readdirSync} from 'node:fs'
import {availableParallelism} from 'node:os'

const skip=new Set(['run.mjs','tactical-benchmark.mjs'])
// Start the long ones first so they don't finish alone at the end.
const slow=['story.mjs','campaign.mjs','company.mjs','withdrawal.mjs','farewell.mjs','raid.mjs']
const wanted=process.argv.slice(2)
const files=readdirSync(new URL('.',import.meta.url)).filter(f=>f.endsWith('.mjs') && !skip.has(f) &&
  (!wanted.length || wanted.some(w=>f.startsWith(w))))
  .sort((a,b)=>(slow.indexOf(a)+99)%99-(slow.indexOf(b)+99)%99)
let failed=0
const next=()=>{
  const file=files.shift()
  if(!file) return
  return new Promise(done=>{
    const started=Date.now()
    const child=spawn(process.execPath,[new URL(file,import.meta.url).pathname])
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
