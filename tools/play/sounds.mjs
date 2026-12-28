// Make every sound there is, near and far, loud and faint, and see that none
// of them throws. A sound that never sounded counts as broken, too.
//   node tools/play/sounds.mjs [url]
import {readFileSync} from 'node:fs'
import {open} from './browser.mjs'

const source=readFileSync(new URL('../../src/audio.js',import.meta.url),'utf8')
const body=source.slice(source.indexOf('\nfunction effect('))
const names=[...new Set([...body.matchAll(/^ {4}case '(\w+)'/gm)].map(match=>match[1]))]
const run=await open({url:process.argv[2]??'http://localhost:5173/',width:320,height:180,settings:{quality:0}})
await run.click('new')
await run.step(1)
await run.ready()
run.errors.length=0
const broken=await run.page.evaluate(names=>{
  const {sound}=window.__1919,broken=[]
  if(!sound.mix || sound.stopped) return ['there is no sound to test']
  for(const name of names) for(const metres of [0,8,30,71,73,90,160]) for(const gain of [.001,1]){
    // With too much going on the faint ones are left out. Here nothing else is.
    sound.mix.sources.clear()
    try{
      sound.play(name,.3,gain,false,metres,0,{front:-.6,behind:metres>50})
      if(!sound.mix.sources.size) broken.push(name+' at '+metres+' m: silent')
    }catch(error){broken.push(name+' at '+metres+' m: '+error.message.slice(0,120))}
  }
  return broken
},names)
await run.close()
console.log(names.length+' sounds, '+broken.length+' broken\n'+[...new Set(broken)].slice(0,30).join('\n'))
process.exit(broken.length || names.length<40?1:0)
