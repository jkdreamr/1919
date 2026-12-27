// Stills of staged bodies and objects, from three sides and over time.
//   node tools/play/pose.mjs <scene[,scene]> <folder> [url] [--part=1] [--quality=0..2]
// The page loads the raid, the simulation stops, and the scene moves its own
// people. What the camera sees is therefore only the art and its inputs.
import {mkdirSync} from 'node:fs'
import {open} from './browser.mjs'
import {scenes} from './scenes.mjs'

const flags=Object.fromEntries(process.argv.filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('=')))
const [list='drag',folder='poses',url='http://localhost:5173/']=process.argv.slice(2).filter(a=>!a.startsWith('--'))
const names=list.split(',')
for(const name of names) if(!scenes[name]) throw Error('Scenes: '+Object.keys(scenes).join(', '))
mkdirSync(folder,{recursive:true})
const size=scenes[names[0]]
const save={index:+flags.part,stage:0,v:2,fresh:true,raid:{manSu:'home',deokJae:'home',namIl:'fighting',orders:'delivered',losses:0}}
const session=await open({url,width:size.width??640,height:size.height??360,fps:30,
  settings:{quality:+(flags.quality??1)},storage:flags.part?{save,checkpoint:save}:{}})
try{
  // Straight to the raid's map, without the chapter card in between.
  for(const button of flags.part?['continue']:['fronts','deploy0']) await session.click(button)
  await session.ready()
  for(const name of names){
    const count=await session.page.evaluate(async name=>{
      const {stage}=await import('/tools/play/scenes.mjs')
      window.stage=await stage(name,window.__1919)
      return window.stage.shots
    },name)
    for(let i=0;i<count;i++){
      const label=await session.page.evaluate(i=>window.stage.shot(i),i)
      await session.shot(folder+'/'+name+'-'+String(i).padStart(2,'0')+(label?'-'+label:'')+'.png')
    }
    const report=await session.page.evaluate(()=>window.stage.report?.())
    if(report) console.log(name,JSON.stringify(report))
  }
  if(session.errors.length) console.log([...new Set(session.errors)].join('\n'))
}finally{
  await session.close()
}
