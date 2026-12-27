// Give every line in the script a recording.
//
//   node tools/voices/fill.mjs           record whatever has no take yet
//   node tools/voices/fill.mjs --dry     list it, with who would speak
//   node tools/voices/fill.mjs --stale   list takes nobody says any more
//   node tools/voices/fill.mjs --prune   delete them
//   node tools/voices/fill.mjs --refresh also redo takes whose casting changed
//   node tools/voices/fill.mjs --check   fail if anything is missing (for CI)
//
// --only=text limits a run to a speaker, file or part of a line. --src=dir reads another checkout.
// Everything runs on this machine. See setup.sh for the model.
import {createHash} from 'node:crypto'
import {spawn,spawnSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {existsSync,mkdtempSync,readdirSync,readFileSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {homedir,tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createInterface} from 'node:readline'

const root=fileURLToPath(new URL('../../',import.meta.url))
const here=fileURLToPath(new URL('.',import.meta.url))
const args=process.argv.slice(2)
const flag=name=>args.includes('--'+name)
const option=name=>args.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3)
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const src=option('src')??join(root,'src')
const voices=join(root,'public/voices')
const mapPath=join(root,'src/voiceMap.json')
const castPath=join(here,'cast.json')
const madePath=join(here,'made.json')
const cast=read(castPath)
const map=read(mapPath)
const made=existsSync(madePath)?read(madePath):{}

const vite=createRequire(join(root,'node_modules/vite/package.json'))
const {parseAst}=await import(pathToFileURL(vite.resolve('rollup/parseAst')))

// Parse the modules instead of searching for quotes, so an apostrophe or an
// escape in the English never cuts a line short.
function strings(source,found){
  const visit=node=>{
    if(!node || typeof node!=='object') return
    if(Array.isArray(node)) return node.forEach(visit)
    if(node.type==='Literal' && typeof node.value==='string') found(node.value,node.start)
    else if(node.type==='TemplateLiteral'){
      if(!node.expressions.length) found(node.quasis[0].value.cooked,node.start)
      else found(node.quasis.map(q=>q.value.cooked).join('${}'),node.start,true)
    }
    for(const key in node) if(key!=='type') visit(node[key])
  }
  visit(parseAst(source))
}

const hangul=/[가-힣]/,japanese=/[\u3040-\u30ff\u3400-\u9fff]/
export function script(folder=src){
  const lines=new Map(),dynamic=[]
  for(const file of readdirSync(folder).filter(f=>f.endsWith('.js')).sort()){
    const text=readFileSync(join(folder,file),'utf8')
    if(!text.includes('|')) continue
    strings(text,(value,at,built)=>{
      const parts=value.split('|')
      if(parts.length!==3) return
      const [speaker,original,english]=parts
      if(!/^[A-Z][^{}<>]{0,40}$/.test(speaker) || !hangul.test(original) && !japanese.test(original)) return
      const line={speaker,original,english,file,row:text.slice(0,at).split('\n').length}
      if(built) return dynamic.push(line)
      const known=lines.get(original)
      if(!known) lines.set(original,line)
      else if(known.speaker!==speaker) (known.shared??=new Set()).add(speaker)
    })
  }
  return {lines:[...lines.values()],dynamic}
}

const hash=text=>createHash('sha256').update(text).digest('hex')
const number=text=>parseInt(hash(text).slice(0,8),16)

// Who is this? Trust what is written down first, then what the person is
// called by trade, then how they address others. A bare name says nothing.
function roleOf(speaker,spoken){
  if(cast.is[speaker]) return {role:cast.is[speaker],why:'cast.json'}
  const words=' '+speaker.toLowerCase().replace(/[^a-z]+/g,' ')+' '
  for(const [word,role] of Object.entries(cast.words)) if(words.includes(' '+word+' ')) return {role,why:'called '+word}
  const said=spoken.map(l=>l.original).join(' ')
  for(const [term,role] of Object.entries(cast.address)) if(new RegExp(term).test(said)) return {role,why:'says '+term}
  return {role:cast.unknown,why:'UNKNOWN, add to "is" in cast.json'}
}

// New speakers take the least used voice of their role and keep it. The
// choice is written back to cast.json, so later lines never change voice.
function enrol(lines){
  const by=new Map()
  for(const line of lines) by.set(line.speaker,[...by.get(line.speaker)??[],line])
  const added=[]
  for(const [speaker,spoken] of [...by].sort(([a],[b])=>a<b?-1:1)){
    if(cast.speakers[speaker]) continue
    const {role,why}=roleOf(speaker,spoken)
    const pool=cast.roles[role]
    const used=Object.values(cast.extras).filter(e=>e.role===role).map(e=>e.voice)
    if(!cast.extras[speaker] || cast.extras[speaker].role!==role && why==='cast.json'){
      const start=number(speaker)%pool.length
      const order=pool.map((_,i)=>pool[(start+i)%pool.length])
      const count=voice=>used.filter(v=>v===voice).length
      const voice=order.reduce((best,v)=>count(v)<count(best)?v:best)
      cast.extras[speaker]={role,voice}
      added.push({speaker,role,voice,why,example:spoken[0].original})
    }
  }
  return added
}

function delivery({original,speaker}){
  const own=cast.lines[original]
  if(own?.delivery) return own.delivery
  if(/[!！]/.test(original)) return cast.speakers[speaker]?.calm?'firm':'shout'
  if(/…$/.test(original.trim())) return 'quiet'
  return 'spoken'
}

export function direct(line){
  const extra=cast.extras[line.speaker]
  const voice=cast.speakers[line.speaker]??cast.voices[extra.voice]
  const own=cast.lines[line.original]??{}
  const manner=delivery(line)
  return {
    id:(line.file.replace(/\.js$/,''))+'-'+hash(line.original).slice(0,8),
    text:own.say??line.original,lang:hangul.test(line.original)?'ko':'ja',
    ...voice,...own.voice,delivery:manner,...cast.deliveries[manner],seed:number(line.original+(own.take??''))
  }
}
const signature=({id,...job})=>hash(JSON.stringify(job)).slice(0,10)
const stringify=()=>'{\n'+Object.entries(map).map(([text,[id,seconds]])=>
  '  '+JSON.stringify(text)+': ['+JSON.stringify(id)+', '+seconds.toFixed(2)+']').join(',\n')+'\n}\n'
const mb=bytes=>(bytes/1e6).toFixed(1)+' MB'
const weigh=()=>readdirSync(voices).reduce((sum,f)=>sum+statSync(join(voices,f)).size,0)

async function record(jobs){
  const home=process.env.VOICES_HOME??join(homedir(),'.cache/1919-voices')
  const python=join(home,'venv/bin/python')
  if(!existsSync(python)) throw Error('No local model in '+home+'. Run tools/voices/setup.sh first.')
  // Two single-threaded workers. More would starve whatever else is running.
  const count=Math.min(2,jobs.length,+(option('jobs')??2))
  const folder=mkdtempSync(join(tmpdir(),'voices-'))
  const failed=[]
  let done=0
  await Promise.all(Array.from({length:count},(_,n)=>new Promise((resolve,reject)=>{
    const list=join(folder,n+'.json')
    writeFileSync(list,JSON.stringify(jobs.filter((_,i)=>i%count===n)))
    const child=spawn(python,['-I',join(here,'speak.py'),home,list,voices],{stdio:['ignore','pipe','inherit']})
    createInterface({input:child.stdout}).on('line',text=>{
      if(!text.startsWith('{')) return console.log(text)
      const take=JSON.parse(text),job=jobs.find(j=>j.id===take.id)
      done++
      console.log(String(done).padStart(4)+'/'+jobs.length,take.id,take.seconds.toFixed(2)+' s',job.delivery,job.line.speaker,job.line.original,
        take.heard===undefined?'':Math.round(take.match*100)+'%',take.warn??'')
      if(take.warn) failed.push({...take,text:job.line.original})
      map[job.line.original]=[take.id,take.seconds]
      made[take.id]=job.sign
      // Keep what is finished if the run is cut short.
      writeFileSync(mapPath,stringify())
    })
    child.on('close',code=>code?reject(Error('speak.py stopped with '+code)):resolve())
  }))).finally(()=>rmSync(folder,{recursive:true}))
  return failed
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {lines,dynamic}=script()
  const spoken=new Set(lines.map(l=>l.original))
  const added=enrol(lines)
  const only=option('only')
  const wanted=line=>!only || [line.speaker,line.file,line.original].some(t=>t.includes(only))
  const jobs=[]
  for(const line of lines){
    if(!wanted(line)) continue
    const job=direct(line)
    job.sign=signature(job)
    job.line=line
    const take=map[line.original]
    const missing=!take || !existsSync(join(voices,take[0]+'.mp3'))
    // Hand-made recordings have no signature and are never touched.
    const changed=!missing && made[take[0]] && made[take[0]]!==job.sign
    if(missing || changed && flag('refresh')) jobs.push(job)
    else if(changed) line.changed=true
  }
  const keep=new Set(Object.values(map).map(([id])=>id+'.mp3'))
  const stale=Object.entries(map).filter(([text])=>!spoken.has(text))
  const orphans=readdirSync(voices).filter(f=>!keep.has(f) && !cast.keep.some(p=>f.startsWith(p)))

  for(const a of added) console.log('new speaker',a.speaker,'→',a.role,a.voice,'('+a.why+')',a.example)
  for(const l of dynamic) console.log('cannot voice, built at run time:',l.file+':'+l.row,l.original)
  for(const l of lines) if(l.shared) console.log('same words, one take:',l.speaker,'also',[...l.shared].join(', '),l.original)
  const changed=lines.filter(l=>l.changed).length
  if(changed) console.log(changed+' takes were cast differently. --refresh redoes them')

  if(flag('stale')||flag('prune')){
    for(const [text,[id]] of stale) console.log('stale',id,text)
    for(const file of orphans) console.log('orphan',file)
    if(flag('prune')){
      for(const [text,[id]] of stale){
        delete map[text]
        delete made[id]
        rmSync(join(voices,id+'.mp3'),{force:true})
      }
      for(const file of orphans) rmSync(join(voices,file))
      writeFileSync(mapPath,stringify())
      writeFileSync(madePath,JSON.stringify(made,null,1)+'\n')
    }
  }
  if(flag('dry')||flag('check')||flag('stale')||flag('prune')){
    if(!flag('prune')) for(const j of jobs) console.log('missing',j.id,j.delivery.padEnd(6),j.line.speaker,j.line.original)
    console.log(lines.length+' lines, '+jobs.length+' to record, '+stale.length+' stale. public/voices is '+mb(weigh()))
    process.exit(flag('check') && jobs.length?1:0)
  }
  const before=weigh()
  const failed=jobs.length?await record(jobs):[]
  writeFileSync(madePath,JSON.stringify(Object.fromEntries(Object.entries(made).sort(([a],[b])=>a<b?-1:1)),null,1)+'\n')
  writeFileSync(castPath,JSON.stringify(cast,null,2)+'\n')
  for(const f of failed) console.log('LISTEN',f.id,f.warn,f.text,f.heard?'heard: '+f.heard:'')
  console.log(jobs.length+' recorded, '+failed.length+' to check, '+stale.length+' stale. public/voices was '+mb(before)+', now '+mb(weigh()))
}
