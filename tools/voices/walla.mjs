// Mix a street full of people for public/sound: walla.mp3 is talk nobody can
// quite make out, manse.mp3 a whole road calling out together.
//
//   node tools/voices/walla.mjs
//
// Everybody is one of the minor voices in cast.json, so a crowd sounds like the
// people in it. Needs the same local model as fill.mjs.
import {spawnSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {homedir,tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const here=fileURLToPath(new URL('.',import.meta.url))
const cast=JSON.parse(readFileSync(join(here,'cast.json'),'utf8'))
const home=process.env.VOICES_HOME??join(homedir(),'.cache/1919-voices')
const folder=mkdtempSync(join(tmpdir(),'walla-'))
let state=1919
const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)

const talk=['오늘은 장이 크네, 사람이 많아.','쌀 한 되에 얼마요?','아이고, 그 값이면 안 사지.','어제 비가 와서 길이 엉망이야.',
  '저기 저 집 딸 시집간다며?','소가 말을 안 들어, 소가.','이거 하나만 더 얹어 주시오.','우리 애는 어디 갔나?','밥은 먹었어? 먹고 가.',
  '김 서방네는 벌써 다 팔았대.','조심해요, 지나갑시다.','글쎄, 그 사람이 그러더라니까.','무 한 단에 두 푼, 두 푼이요.','날이 아직 차네.','그럼 내일 또 보세.']
const people=Object.keys(cast.voices).filter(name=>!/soldier/.test(name))
const jobs=[]
const add=(id,name,text,delivery)=>jobs.push({id,text,lang:'ko',...cast.voices[name],delivery,...cast.deliveries[delivery],seed:jobs.length*37+5})
for(let i=0;i<44;i++) add('talk'+i,people[i%people.length],talk[Math.floor(random()*talk.length)],'spoken')
people.forEach((name,i)=>add('manse'+i,name,['만세!','만세! 만세!','대한 독립 만세!'][i%3],'shout'))
writeFileSync(join(folder,'jobs.json'),JSON.stringify(jobs))

const run=(command,...args)=>{
  const {status}=spawnSync(command,args,{stdio:['ignore','ignore','inherit']})
  if(status) throw Error(command+' stopped with '+status)
}
// Each voice gets a time, a side and a distance. Far ones lose their edge.
function mix(kind,seconds,spread,out){
  const list=jobs.filter(j=>j.id.startsWith(kind))
  const filters=list.map((_,i)=>{
    const at=Math.round((spread*(i+random()*.8)/list.length)*1000),pan=(random()*1.6-.8).toFixed(2),far=random()
    return '['+i+']lowpass=f='+Math.round(4200-2700*far)+',volume='+(1-.72*far).toFixed(2)+
      ',pan=stereo|c0='+Math.sqrt((1-pan)/2).toFixed(3)+'*c0|c1='+Math.sqrt((1- -pan)/2).toFixed(3)+'*c0,adelay='+at+'|'+at+'[v'+i+']'
  })
  // The end runs under the beginning, so a loop has no seam.
  const graph=filters.join(';')+';'+list.map((_,i)=>'[v'+i+']').join('')+'amix=inputs='+list.length+':normalize=0:duration=longest,'+
    'aecho=.8:.5:23|41|67:.3|.22|.14,highpass=f=140,asplit[a][b];[a]atrim=0:'+seconds+',asetpts=N/SR/TB[head];'+
    '[b]atrim='+seconds+':'+(seconds+4)+',asetpts=N/SR/TB[tail];[head][tail]amix=inputs=2:normalize=0:duration=first,'+
    'loudnorm=I=-22:TP=-3:LRA=11,aresample=32000'
  run('ffmpeg','-v','error','-y',...list.flatMap(j=>['-i',join(folder,j.id+'.mp3')]),'-filter_complex',graph,
    '-c:a','libmp3lame','-b:a','64k','-map_metadata','-1',out)
}
try{
  run('nice','-n','10',join(home,'venv/bin/python'),'-I',join(here,'speak.py'),home,join(folder,'jobs.json'),folder,'deaf')
  const sound=fileURLToPath(new URL('../../public/sound/',import.meta.url))
  mix('talk',18,18,join(sound,'walla.mp3'))
  mix('manse',5,1.5,join(sound,'manse.mp3'))
}finally{rmSync(folder,{recursive:true})}
