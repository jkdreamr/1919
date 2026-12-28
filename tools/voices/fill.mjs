// Give every line in the script a recording.
//
//   node tools/voices/fill.mjs           record whatever has no take yet
//   node tools/voices/fill.mjs --dry     list it, with who would speak
//   node tools/voices/fill.mjs --stale   list takes nobody says any more
//   node tools/voices/fill.mjs --prune   delete them
//   node tools/voices/fill.mjs --refresh also redo takes whose casting changed
//   node tools/voices/fill.mjs --check   fail if anything is missing (for CI)
//   node tools/voices/fill.mjs --fast    don't listen back to the takes
//
// --only=text limits a run to a speaker, file or part of a line. --src=dir reads another checkout.
// Everything runs on this machine. See setup.sh for the model. A run that is
// cut short carries on where it stopped.
//
// cast.json says who sounds like what. How a line is said follows from its
// punctuation. Where that is wrong, say so behind the line in the script:
//   'Min-jae|가지 마.|Don’t go.', // voice: whisper
// The words are the keys of "deliveries" in cast.json.
import {createHash} from 'node:crypto'
import {spawn,spawnSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {existsSync,mkdtempSync,readdirSync,readFileSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs'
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
// escape in the English never cuts a line short. Scripts also build lines with
// small helpers, const D=(ko,en)=>'Dong-wook|'+ko+'|'+en, so follow those too.
//
// Every string an expression can turn into. undefined where only the running
// game knows.
function values(node,scope,helpers,depth=0){
  if(!node || depth>8) return [undefined]
  const again=child=>values(child,scope,helpers,depth+1)
  const join=(a,b)=>a.flatMap(x=>b.map(y=>x===undefined||y===undefined?undefined:x+y))
  switch(node.type){
    case 'Literal': return [typeof node.value==='string'||typeof node.value==='number'?String(node.value):undefined]
    case 'Identifier': return scope[node.name]??[undefined]
    case 'ConditionalExpression': return [...again(node.consequent),...again(node.alternate)]
    case 'BinaryExpression': return node.operator==='+'?join(again(node.left),again(node.right)):[undefined]
    case 'TemplateLiteral': return node.quasis.reduce((all,q,i)=>
      join(join(all,[q.value.cooked]),node.expressions[i]?again(node.expressions[i]):['']),[''])
    case 'CallExpression':{
      const helper=node.callee.type==='Identifier' && helpers.get(node.callee.name)
      if(!helper) return [undefined]
      const inner=Object.fromEntries(helper.params.map((p,i)=>[p.name,again(node.arguments[i])]))
      return values(helper.body,inner,helpers,depth+1)
    }
  }
  return [undefined]
}

function strings(source,found){
  const helpers=new Map(),parsed=parseAst(source)
  const each=(node,visit)=>{
    if(!node || typeof node!=='object') return
    if(Array.isArray(node)) return node.forEach(child=>each(child,visit))
    if(node.type && visit(node)===false) return
    for(const key in node) if(key!=='type') each(node[key],visit)
  }
  each(parsed,node=>{
    const make=node.type==='VariableDeclarator'?node.init:node.type==='FunctionDeclaration'?node:null
    if(!make || !/Function/.test(make.type) || !make.params.every(p=>p.type==='Identifier')) return
    const body=make.body.type==='BlockStatement'?make.body.body.length===1 && make.body.body[0].argument:make.body
    if(body && ['BinaryExpression','TemplateLiteral','ConditionalExpression'].includes(body.type)) helpers.set(node.id.name,{params:make.params,body})
  })
  const bodies=new Set([...helpers.values()].map(h=>h.body))
  each(parsed,node=>{
    if(bodies.has(node)) return false
    if(!['Literal','TemplateLiteral','BinaryExpression','CallExpression'].includes(node.type)) return
    const all=values(node,{},helpers).filter(text=>text?.includes('|'))
    for(const text of all) found(text,node)
    if(all.length) return false
    // A template with a hole still deserves a complaint.
    if(node.type==='TemplateLiteral' && node.expressions.length) found(node.quasis.map(q=>q.value.cooked).join('${}'),node,true)
  })
}

// Most chapters give everybody a pen of their own,
//   const M=line('Mi-ja')   …   M('집 있어?','Have you got a house?')
// or keep the pens in an object that another file imports. This finds each
// call of a pen and who holds it. The closest declaration around a call wins.
const makers=new Set(['line','says','say'])
const pens=new Map()
function pensOf(file){
  if(pens.has(file)) return pens.get(file)
  const list=[],text=existsSync(join(src,file))?readFileSync(join(src,file),'utf8'):''
  const known={list,parsed:parseAst(text)}
  pens.set(file,known)
  const named=node=>node?.type==='CallExpression' && makers.has(node.callee.name) && node.arguments.length===1 && node.arguments[0].value
  const add=(name,who,{start,end})=>{if(who) list.push({name,who,start,end})}
  const imports=new Map()
  const visit=(node,scope)=>{
    if(!node || typeof node!=='object') return
    if(Array.isArray(node)) return node.forEach(child=>visit(child,scope))
    if(['Program','BlockStatement'].includes(node.type)) scope=node
    if(node.type==='ImportDeclaration') for(const spec of node.specifiers) if(spec.imported) imports.set(spec.local.name,[node.source.value.replace('./',''),spec.imported.name])
    if(node.type==='VariableDeclarator' && node.init){
      const {id,init}=node
      if(id.type==='Identifier'){
        add(id.name,named(init),scope)
        if(init.type==='ObjectExpression') for(const q of init.properties) if(q.key) add(id.name+'.'+(q.key.name??q.key.value),named(q.value),scope)
      }else if(id.type==='ArrayPattern' && init.type==='CallExpression' && init.callee.object?.type==='ArrayExpression' && makers.has(init.arguments[0]?.name)){
        // const [S,D]=['Seong-ho','Dong-wook'].map(says)
        id.elements.forEach((name,i)=>add(name.name,init.callee.object.elements[i]?.value,scope))
      }else if(id.type==='ObjectPattern' && init.type==='Identifier') for(const q of id.properties) if(q.key){
        for(const found of lookup(known,init.name+'.'+q.key.name,node,imports)) add(q.value.name,found,scope)
      }
    }
    for(const key in node) if(key!=='type') visit(node[key],scope)
  }
  known.imports=imports
  visit(known.parsed,known.parsed)
  return known
}
function lookup(known,name,node,imports=known.imports){
  const near=known.list.filter(pen=>pen.name===name && pen.start<=node.start && pen.end>=node.end).sort((a,b)=>a.end-a.start-b.end+b.start)
  if(near.length) return [near[0].who]
  const [first,...rest]=name.split('.'),from=imports.get(first)
  return from && from[0].endsWith('.js')?lookup(pensOf(from[0]),[from[1],...rest].join('.'),{start:0,end:0}):[]
}
function holders(known,node){
  if(!node) return []
  if(node.type==='Identifier') return lookup(known,node.name,node)
  if(node.type==='CallExpression') return makers.has(node.callee.name) && node.arguments[0]?.value?[node.arguments[0].value]:[]
  if(node.type==='ConditionalExpression') return [...holders(known,node.consequent),...holders(known,node.alternate)]
  if(node.type==='LogicalExpression') return [...holders(known,node.left),...holders(known,node.right)]
  if(node.type==='MemberExpression'){
    if(node.object.type==='ObjectExpression') return node.object.properties.flatMap(q=>holders(known,q.value))
    if(node.object.type==='Identifier' && !node.computed) return lookup(known,node.object.name+'.'+node.property.name,node)
  }
  return []
}
function spoken(file,found){
  const known=pensOf(file)
  const visit=node=>{
    if(!node || typeof node!=='object') return
    if(Array.isArray(node)) return node.forEach(visit)
    if(node.type==='CallExpression' && node.arguments.length>1){
      const [ko,en]=node.arguments.map(arg=>values(arg,{},new Map()))
      const texts=ko.filter(text=>text && (hangul.test(text) || japanese.test(text)))
      if(texts.length) for(const who of new Set(holders(known,node.callee))) for(const text of texts) found(who+'|'+text+'|'+(en.find(Boolean)??'?'),node)
    }
    for(const key in node) if(key!=='type') visit(node[key])
  }
  visit(known.parsed)
}
// Names called from a list, counting, a text he reads out: said by the game,
// never written down as a whole line. These were heard in play.
const heard=join(here,'heard.txt')

const hangul=/[가-힣]/,japanese=/[\u3040-\u30ff\u3400-\u9fff]/
export function script(folder=src){
  const lines=new Map(),dynamic=[]
  for(const file of readdirSync(folder).filter(f=>f.endsWith('.js')).sort()){
    const text=readFileSync(join(folder,file),'utf8')
    const take=(value,{start,end},built)=>{
      const parts=value.split('|')
      if(parts.length!==3) return
      const [speaker,original,english]=parts
      if(!/^[A-Z][^{}<>]{0,40}$/.test(speaker) || !hangul.test(original) && !japanese.test(original)) return
      const line={speaker,original,english,file,row:text.slice(0,start).split('\n').length}
      if(built) return dynamic.push(line)
      line.hint=/^[^\n]*\/\/.*\bvoice: *(\w+)/.exec(text.slice(end))?.[1]
      const key=speaker+'|'+original
      if(!lines.has(key)) lines.set(key,line)
      else lines.get(key).hint??=line.hint
    }
    if(text.includes('|')) strings(text,take)
    spoken(file,take)
  }
  if(folder===src && existsSync(heard)) for(const text of readFileSync(heard,'utf8').split('\n')){
    const [speaker,original,english]=text.split('|')
    if(english && !lines.has(speaker+'|'+original)) lines.set(speaker+'|'+original,{speaker,original,english,file:'heard.txt',row:0})
  }
  return {lines:[...lines.values()],dynamic}
}

const hash=text=>createHash('sha256').update(text).digest('hex')
const number=text=>parseInt(hash(text).slice(0,8),16)

const slug=speaker=>speaker.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')

// The map is looked up by the words alone. When two people say the same thing,
// one of them keeps that entry and the other gets 'Speaker|words' (takes.js).
function keys(lines){
  const by=new Map()
  for(const line of lines) by.set(line.original,[...by.get(line.original)??[],line])
  for(const [original,said] of by){
    const holder=said.find(l=>map[original]?.[0]===idOf(l))??said[0]
    for(const line of said) line.key=line===holder?original:line.speaker+'|'+original
  }
}
const idOf=line=>slug(line.speaker)+'-'+hash(line.original).slice(0,8)

// Who is this? Trust what is written down first, then what the person is
// called by trade, then how they address others. A bare name says nothing.
function roleOf(speaker,spoken){
  if(cast.is[speaker]) return {role:cast.is[speaker],why:'cast.json'}
  for(const [word,role] of Object.entries(cast.words)){
    const found=new RegExp('\\b('+word+')\\b','i').exec(speaker)
    if(found) return {role,why:'called '+found[0]}
  }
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

const person=name=>{
  const known=cast.speakers[name]
  return known?.as?cast.speakers[known.as]:known??cast.voices[cast.extras[name].voice]
}

// An exclamation mark is a shout in a fight and only high spirits at home.
function delivery({original,speaker,file,hint}){
  const own=hint??cast.lines[original]?.delivery
  if(own){
    if(!cast.deliveries[own]) throw Error('No delivery called '+own+' for '+original)
    return own
  }
  if(/[!！]/.test(original)) return person(speaker).calm?'firm':new RegExp(cast.loud).test(file)?'shout':'lively'
  if(/…$/.test(original.trim())) return 'quiet'
  // Some files take place where nobody would raise their voice.
  return Object.entries(cast.files).find(([name])=>new RegExp(name).test(file))?.[1]??'spoken'
}

export function direct(line){
  const own=cast.lines[line.original]??{}
  const manner=delivery(line)
  return {
    id:idOf(line),
    text:own.say??line.original,lang:hangul.test(line.original)?'ko':'ja',
    ...person(line.speaker),...own.voice,delivery:manner,...cast.deliveries[manner],seed:number(line.original+(own.take??''))
  }
}
const signature=({id,...job})=>hash(JSON.stringify(job)).slice(0,10)
// Known entries keep their place and new ones follow the script, whichever
// worker finishes first.
const places=new Map(Object.keys(map).map((key,i)=>[key,i]))
const stringify=()=>'{\n'+Object.entries(map).sort(([a],[b])=>places.get(a)-places.get(b)).map(([text,[id,seconds]])=>
  '  '+JSON.stringify(text)+': ['+JSON.stringify(id)+', '+seconds.toFixed(2)+']').join(',\n')+'\n}\n'
// Swap whole files in, so a run cut short never leaves half a map behind.
function put(path,text){
  writeFileSync(path+'.new',text)
  renameSync(path+'.new',path)
}
function save(){
  put(mapPath,stringify())
  put(madePath,JSON.stringify(Object.fromEntries(Object.entries(made).sort(([a],[b])=>a<b?-1:1)),null,1)+'\n')
}
// One person a line, so a casting change is easy to read in a diff.
const castText=()=>'{\n'+Object.entries(cast).map(([name,value])=>'  '+JSON.stringify(name)+': '+
  (value?.constructor===Object && Object.keys(value).length?'{\n'+Object.entries(value).map(([key,entry])=>
    '    '+JSON.stringify(key)+': '+JSON.stringify(entry,null,1).replace(/\n\s*/g,' ').replace(/([{[]) /g,'$1').replace(/ ([}\]])/g,'$1')).join(',\n')+'\n  }'
    :JSON.stringify(value))).join(',\n')+'\n}\n'
const mb=bytes=>(bytes/1e6).toFixed(1)+' MB'
const weigh=()=>readdirSync(voices).reduce((sum,f)=>sum+statSync(join(voices,f)).size,0)

async function record(jobs){
  const home=process.env.VOICES_HOME??join(homedir(),'.cache/1919-voices')
  const python=join(home,'venv/bin/python')
  if(!existsSync(python)) throw Error('No local model in '+home+'. Run tools/voices/setup.sh first.')
  // Two single-threaded workers. More would starve whatever else is running.
  const count=Math.min(2,jobs.length,+(option('jobs')??2))
  const folder=mkdtempSync(join(tmpdir(),'voices-'))
  // One voice after another keeps the worker's cache warm and its log readable.
  jobs.sort((a,b)=>a.lang===b.lang?a.line.speaker<b.line.speaker?-1:a.line.speaker>b.line.speaker?1:0:a.lang<b.lang?-1:1)
  const failed=[]
  let done=0
  await Promise.all(Array.from({length:count},(_,n)=>new Promise((resolve,reject)=>{
    const list=join(folder,n+'.json')
    writeFileSync(list,JSON.stringify(jobs.filter((_,i)=>i%count===n)))
    const child=spawn('nice',['-n','10',python,'-I',join(here,'speak.py'),home,list,voices,...flag('fast')?['deaf']:[]],{stdio:['ignore','pipe','inherit']})
    createInterface({input:child.stdout}).on('line',text=>{
      if(!text.startsWith('{')) return console.log(text)
      const take=JSON.parse(text),job=jobs.find(j=>j.id===take.id)
      done++
      console.log(String(done).padStart(4)+'/'+jobs.length,take.id,take.seconds.toFixed(2)+' s',job.delivery,job.line.speaker,job.line.original,
        take.match===undefined?'':Math.round(take.match*100)+'%',take.warn??'')
      if(take.warn) failed.push({...take,text:job.line.original})
      map[job.line.key]=[take.id,take.seconds]
      made[take.id]=job.sign
      save()
    })
    child.on('close',code=>code?reject(Error('speak.py stopped with '+code)):resolve())
  }))).finally(()=>rmSync(folder,{recursive:true}))
  return failed
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {lines,dynamic}=script()
  keys(lines)
  const spoken=new Set(lines.map(l=>l.key))
  for(const {key} of lines) if(!places.has(key)) places.set(key,places.size)
  const added=enrol(lines)
  const only=option('only')
  const wanted=line=>!only || [line.speaker,line.file,line.original].some(t=>t.includes(only))
  const jobs=[]
  for(const line of lines){
    if(!wanted(line)) continue
    const job=direct(line)
    job.sign=signature(job)
    job.line=line
    const take=map[line.key]
    const missing=!take || !existsSync(join(voices,take[0]+'.mp3'))
    // Hand-made recordings have no signature and are never touched.
    const changed=!missing && made[take[0]] && made[take[0]]!==job.sign
    if(missing || changed && flag('refresh')) jobs.push(job)
    else if(changed) line.changed=true
  }
  const keep=new Set(Object.values(map).map(([id])=>id+'.mp3'))
  // Words that still stand somewhere in the source may be put together with a
  // speaker at run time. Their takes stay, whether or not a line was found.
  const src=fileURLToPath(new URL('../../src/',import.meta.url))
  const source=readdirSync(src).filter(f=>f.endsWith('.js')).map(f=>readFileSync(join(src,f),'utf8')).join('\n').replaceAll("\\'","'")
  const stale=Object.entries(map).filter(([text])=>!spoken.has(text) && !source.includes(text.split('|')[text.includes('|')?1:0]))
  const orphans=readdirSync(voices).filter(f=>!keep.has(f) && !cast.keep.some(p=>f.startsWith(p)))

  for(const a of added) console.log('new speaker',a.speaker,'→',a.role,a.voice,'('+a.why+')',a.example)
  for(const l of dynamic) console.log('cannot voice, built at run time:',l.file+':'+l.row,l.original)
  for(const l of lines) if(l.key!==l.original) console.log('same words, own take:',l.key)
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
      save()
    }
  }
  if(flag('dry')||flag('check')||flag('stale')||flag('prune')){
    if(!flag('prune')) for(const j of jobs) console.log('missing',j.id,j.delivery.padEnd(6),j.line.speaker,j.line.original)
    console.log(lines.length+' lines, '+jobs.length+' to record, '+stale.length+' stale. public/voices is '+mb(weigh()))
    process.exit(flag('check') && jobs.length?1:0)
  }
  const before=weigh(),began=Date.now()
  // Write the casting down first, so a second run agrees with this one.
  if(added.length) put(castPath,castText())
  const failed=jobs.length?await record(jobs):[]
  for(const f of failed) console.log('LISTEN',f.id,f.warn,f.text)
  const taken=(Date.now()-began)/1000
  const size=jobs.reduce((sum,j)=>sum+statSync(join(voices,j.id+'.mp3')).size,0)
  console.log(jobs.length+' recorded, '+failed.length+' to check, '+stale.length+' stale. public/voices was '+mb(before)+', now '+mb(weigh()))
  if(jobs.length) console.log((taken/jobs.length).toFixed(2)+' s a line, '+(size/jobs.length/1e4).toFixed(2)+' MB per 100 lines')
}
