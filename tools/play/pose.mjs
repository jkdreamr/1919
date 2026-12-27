// Stills of staged bodies and objects, from three sides and over time.
//   node tools/play/pose.mjs <scene[,scene]> <folder> [url]
// The page loads the raid, the simulation stops, and the scene moves its own
// people. What the camera sees is therefore only the art and its inputs.
import {mkdirSync} from 'node:fs'
import {open} from './browser.mjs'
import {scenes} from './scenes.mjs'

const [list='drag',folder='poses',url='http://localhost:5173/']=process.argv.slice(2)
const names=list.split(',')
for(const name of names) if(!scenes[name]) throw Error('Scenes: '+Object.keys(scenes).join(', '))
mkdirSync(folder,{recursive:true})
const size=scenes[names[0]]
const session=await open({url,width:size.width??640,height:size.height??360,fps:30})
try{
  // Straight to the raid's map, without the chapter card in between.
  await session.click('fronts')
  await session.click('deploy0')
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
