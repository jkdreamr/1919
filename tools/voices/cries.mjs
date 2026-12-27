// Record how everybody in a fight sounds when they are hurt.
//
//   node tools/voices/cries.mjs [--only=Man-su] [--refresh] [--tries=5] [--nice=10]
//   node tools/voices/cries.mjs --again=cry-man-su-moan1,cry-man-su-hit2 --seed=2
//
// The number behind each take is how sure the tagger is that somebody is hurt.
// Below .05 it is better to ask again with another seed, or leave the take out.
//
// Who has a throat of their own is the "cries" table in cast.json.
// Takes that exist are left alone. The words of a
// wounded man are ordinary lines in src/barks.js and belong to fill.mjs.
import {spawn} from 'node:child_process'
import {existsSync,mkdtempSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {homedir,tmpdir} from 'node:os'
import {join} from 'node:path'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'

const here=fileURLToPath(new URL('.',import.meta.url))
const voices=fileURLToPath(new URL('../../public/voices/',import.meta.url))
const mapPath=fileURLToPath(new URL('../../src/cries.json',import.meta.url))
const option=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1]
const {cries:table,...cast}=JSON.parse(readFileSync(join(here,'cast.json'),'utf8'))
const map=existsSync(mapPath)?JSON.parse(readFileSync(mapPath,'utf8')):{}
const slug=name=>name.toLowerCase().replace(/[^a-z]+/g,'-')

// What each cry is read from, and how many of each a person gets.
const texts={
  ko:{breath:['허억…','헉…'],hit:['윽!','억!','크윽!','으악!'],groan:['으으윽…','끄으윽…','으허억…'],moan:['으으…','아으으…','흐으윽…'],mouth:'으아아아악!'},
  ja:{breath:['はっ…','うっ…'],hit:['ぐっ！','うっ！','うあっ！','ぐはっ！'],groan:['ぐううっ…','うううっ…','ぐああ…'],moan:['うぅ…','ううう…','あぁ…'],mouth:'ぐああああっ！'}
}
// Real screams from public/sound, and how fast to play them for a man or a woman.
const men={call:1,cry:1,panic:.62},women={panic:1,cry:1.3,call:1.5}
const plan=[['breath','breath'],['hit','hit'],['hit','hit'],['death','scream','broken'],['death','scream','whole'],['death','groan'],['moan','moan'],['moan','moan']]

const jobs=[],again=option('again')?.split(',')
for(const [name,{as,lang='ko',few,only,...rest}] of Object.entries(table)){
  if(option('only') && !name.includes(option('only'))) continue
  const {mix,pitch}=cast.speakers[as??name]??cast.voices[as]
  const woman=Object.keys(mix).every(m=>m[0]==='F')
  const turn={}
  const seen=new Set()
  plan.forEach(([slot,kind,ends],i)=>{
    if(only && !only.includes(slot) || few && seen.has(kind)) return
    seen.add(kind)
    const n=turn[slot]=(turn[slot]??-1)+1
    const id='cry-'+slug(name)+'-'+slot+(n+1)
    const made=map[name]?.[slot]?.some(take=>take[0]===id) && existsSync(join(voices,id+'.mp3'))
    if(again?!again.includes(id):made && !process.argv.includes('--refresh')) return
    const seed=[...id].reduce((h,c)=>(Math.imul(h,31)+c.charCodeAt(0))>>>0,+(option('seed')??7))
    jobs.push({id,name,slot,kind,ends,lang,mix,pitch,lungs:woman?women:men,open:1.08,texts:texts[lang][kind]??[],'open mouth':texts[lang].mouth,seed:seed%100003,
      tries:+(option('tries')??5),enough:kind==='breath'?.05:.2,level:kind==='breath'?-22:-13,...rest})
  })
}
console.log(jobs.length+' cries to record')
if(jobs.length && !process.argv.includes('--dry')){
  const home=process.env.VOICES_HOME??join(homedir(),'.cache/1919-voices')
  const folder=mkdtempSync(join(tmpdir(),'cries-'))
  const count=Math.min(+(option('jobs')??2),jobs.length)
  await Promise.all(Array.from({length:count},(_,k)=>new Promise((resolve,reject)=>{
    const list=join(folder,k+'.json')
    writeFileSync(list,JSON.stringify(jobs.filter((_,i)=>i%count===k)))
    const child=spawn('nice',['-n',option('nice')??'10',join(home,'venv/bin/python'),'-I',join(here,'cry.py'),home,list,voices],{stdio:['ignore','pipe','ignore']})
    createInterface({input:child.stdout}).on('line',text=>{
      const take=JSON.parse(text),{name,slot}=jobs.find(j=>j.id===take.id)
      console.log(take.id.padEnd(28),take.seconds.toFixed(2)+' s',String(take.score).padStart(5),JSON.stringify(take.heard))
      const list=(map[name]??={})[slot]??=[]
      list.splice(0,Infinity,...[...list.filter(([id])=>id!==take.id),[take.id,take.seconds]].sort(([a],[b])=>a<b?-1:1))
      const order=Object.keys(table).filter(key=>map[key])
      writeFileSync(mapPath+'.new','{\n'+order.map(key=>'  '+JSON.stringify(key)+': '+JSON.stringify(map[key])).join(',\n')+'\n}\n')
      renameSync(mapPath+'.new',mapPath)
    })
    child.on('close',code=>code?reject(Error('cry.py stopped with '+code)):resolve())
  }))).finally(()=>rmSync(folder,{recursive:true}))
}
