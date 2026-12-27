// Render sound cues to WAV files without playing them.
//
//   npm run dev
//   node tools/sound/render.mjs calls.json out.wav --url=http://localhost:5173/
//
// calls.json is {seconds,index,calls:[[time,method,...args]]}, or a list of
// those with a name each, in which case the last argument is a folder.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

function playwright(){
  for(const base of [import.meta.url,'/opt/node22/lib/node_modules/']){
    try{return createRequire(base)('playwright')}catch{ /* Try the global install. */ }
  }
  throw Error('Install playwright to render sound')
}

export function writeWav(path,pcm,rate){
  const head=Buffer.alloc(44)
  head.write('RIFF');head.writeUInt32LE(36+pcm.length,4);head.write('WAVEfmt ',8)
  head.writeUInt32LE(16,16);head.writeUInt16LE(1,20);head.writeUInt16LE(2,22)
  head.writeUInt32LE(rate,24);head.writeUInt32LE(rate*4,28);head.writeUInt16LE(4,32);head.writeUInt16LE(16,34)
  head.write('data',36);head.writeUInt32LE(pcm.length,40)
  writeFileSync(path,Buffer.concat([head,pcm]))
}

// list: [{name,seconds,index,calls}]. Returns [{name,pcm,stats,rate}].
export async function render(list,url='http://localhost:5173/',done=()=>{}){
  const {chromium}=playwright()
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage()
    page.on('pageerror',error=>console.error(error.message))
    page.on('console',message=>{if(message.type()==='error'||message.type()==='warning') console.error(message.text())})
    // Any page of the site will do, as long as it isn't the game itself.
    await page.goto(new URL('credits.txt',url).href)
    const results=[]
    for(const {name,calls,...options} of list){
      const {pcm,stats,rate}=await page.evaluate(async([calls,options])=>
        (await import('/tools/sound/offline.js')).wav(calls,options),[calls,options])
      const result={name,pcm:Buffer.from(pcm,'base64'),stats,rate}
      await done(result)
      results.push(result)
    }
    return results
  }finally{await browser.close()}
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [from,to]=process.argv.slice(2).filter(a=>!a.startsWith('--'))
  const url=process.argv.find(a=>a.startsWith('--url='))?.slice(6)
  const job=JSON.parse(readFileSync(from,'utf8')),many=Array.isArray(job)
  if(many) mkdirSync(to,{recursive:true})
  await render(many?job:[job],url,({name,pcm,stats,rate})=>{
    writeWav(many?join(to,name+'.wav'):to,pcm,rate)
    console.log(name??to,JSON.stringify(stats))
  })
}
