// Play a whole part in the browser with keys and mouse, and take a picture now
// and then. Only the pictures are drawn, so a chapter takes a minute or two.
//
//   node tools/play/film.mjs <part> <folder> [--every=20] [--from=event] [--to=event] [--at=12,40.5]
//     [--size=960x540] [--quality=0..3] [--seed=1] [--hurry] [--url=…] [--save=file.json] [--limit=2700]
//
// --stage opens the chapter at that number. --from skips drawing (not playing) until that scene. --at counts seconds from there.
import {build as bundle} from 'esbuild'
import {mkdirSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {open} from './browser.mjs'

const [part,folder='film',...flags]=process.argv.slice(2)
const option=(name,value)=>{
  const found=flags.find(f=>f===name || f==='--'+name || f.startsWith('--'+name+'='))
  return found?found.includes('=')?found.split('=').slice(1).join('='):true:value
}
const [width,height]=option('size','960x540').split('x').map(Number)
const quality=+option('quality',2),every=+option('every',20),at=option('at')?.split(',').map(Number)
const hurry=!!option('hurry',false),limit=+option('limit',2700)
const index=isNaN(part)?part:+part
mkdirSync(folder,{recursive:true})

// The hands that play each chapter in the tests, rolled up for the page.
const here=fileURLToPath(new URL('.',import.meta.url))
const {outputFiles:[{text}]}=await bundle({
  stdin:{contents:`import {hands} from './campaign.mjs';import {Visit} from './visit.mjs';import {act as mountain} from './mountains.mjs';window.cast={hands,Visit,mountain}`,resolveDir:here},
  bundle:true,write:false,format:'esm',logLevel:'error',
  define:{'process.argv':'[]','process.env':'{}'},
  plugins:[{name:'no-node',setup(b){
    b.onResolve({filter:/^node:/},({path})=>({path,namespace:'none'}))
    b.onLoad({filter:/.*/,namespace:'none'},()=>({contents:'export const readFileSync=()=>{},writeFileSync=readFileSync,fileURLToPath=()=>"";export default ()=>{}'}))
  }}]
})
const save=option('save')?JSON.parse(readFileSync(option('save'),'utf8')):
  {index,stage:+option('stage',0),v:2,...!option('stage') && {fresh:true},raid:{manSu:'home',deokJae:'home',namIl:'fighting',orders:'delivered',losses:0},...index===5 && {mountain:true}}
const s=await open({url:option('url','http://localhost:5173/'),width,height,seed:+option('seed',1),
  storage:{save,checkpoint:save},settings:{quality:Math.min(2,quality),ultra:quality===3,scale:1,difficulty:'resistance'}})
const shots=[]
try{
  await s.click('continue')
  await s.ready()
  // The crowd along the march moves as it is drawn, so walk it on in the dark, and
  // let smoke and dust grow old.
  await s.page.evaluate(()=>{
    window.__1919.skip=()=>{
      if(window.play.draw) return false
      const {game,view}=window.__1919
      view.field.procession?.crowd.step(game)
      for(const e of view.effects) e.age+=1/30
      view.art.dated=false
      return true
    }
  })
  await s.page.addScriptTag({content:text,type:'module'})
  await s.page.waitForFunction(()=>window.cast,null,{polling:100})
  await s.page.evaluate(({index,seed,hurry})=>{
    const {cast,__1919:{game}}=window
    const visit=window.visit=new cast.Visit(game,{seed,skill:.45,listen:index<2,hurry,choose:cast.hands[index]?.(hurry)})
    window.play.brain=visit.brain
    // The mountains decide for themselves. They count five frames between
    // decisions, and here every call is one.
    if(index===5){
      const act=(0,eval)(cast.mountain(hurry?'sprint':'first'))
      visit.decide=()=>{Object.assign(visit.brain,{plan:{fight:false},beat:4});act(visit.game,visit.brain);return visit.brain.plan}
    }
  },{index,seed:+option('seed',1),hurry})
  let time=0,from=option('from')?null:0,next=from===null?Infinity:at?at.shift():2,deaths=0,last=''
  while(time<limit){
    const info=await s.page.evaluate(batches=>{
      const v=window.visit
      let info
      for(let n=0;n<batches;n++){
        const {game,mode,options}=window.__1919
        info={mode,event:game?.step?.event??game?.objective?.event??game?.phase?.id,line:game?.queue?.[0],title:game?.objective?.title,
          hp:game?.p.hp,x:game?.p.x,d:game?.p.d,done:game?.done}
        if(mode!=='play' || !game || game.done || game.p.hp<=0) return info
        v.game=game
        v.brain.plan=v.decide()
        for(let i=0;i<6;i++){
          window.play.drive(game,options,1/30)
          window.play.step()
          v.time+=1/30
        }
        info.took=n+1
      }
      return info
    },from===null?20:Math.max(1,Math.min(20,Math.round((next-time+from)/.2))))
    time+=(info.took??0)*.2
    if(info.event!==last) console.log(time.toFixed(0).padStart(5),info.event),last=info.event
    if(info.done || info.mode==='memorial') break
    if(info.mode!=='play' || info.hp<=0){
      // He fell. Wait for the page to say so, and go back as anybody would.
      if(info.hp<=0) deaths++
      for(let i=0;i<200;i++){
        const mode=await s.page.evaluate(()=>{for(let i=0;i<10;i++) window.play.step();return window.__1919.mode})
        if(mode==='play') break
        if(mode==='dead') await s.click('continue')
      }
      continue
    }
    if(from===null && info.event===option('from')) from=time,next=at?at.shift():1
    if(option('to') && info.event===option('to')) break
    if(from===null || time-from<next) continue
    const name=String(Math.round(time)).padStart(4,'0')+'-'+info.event+'.png'
    // A few frames, so that everything that eases or accumulates has settled.
    await s.page.evaluate(()=>{window.play.draw=true;for(let i=0;i<4;i++) window.play.step();window.play.draw=false})
    await s.shot(folder+'/'+name)
    shots.push(name)
    console.log('     ',name,info.x.toFixed(1),info.d.toFixed(1),'hp',Math.round(info.hp),'·',info.title??'','·',info.line?.split('|')[2]??'')
    if(at && !at.length) break
    next=at?at.shift():time-from+every
  }
  console.log(part,'played',(time/60).toFixed(1)+' min,',deaths,'deaths,',shots.length,'pictures')
}catch(e){console.log('failed',String(e).slice(0,600))}
if(s.errors.length) console.log(s.errors.slice(0,6))
await s.close()
