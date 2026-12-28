// Play a whole part in the browser with keys and mouse, and take a picture now
// and then. Only the pictures are drawn, so a chapter takes a minute or two.
//
//   node tools/play/film.mjs <part> <folder> [--every=20] [--from=event] [--to=event] [--at=12,40.5]
//     [--settle=4] [--size=960x540] [--quality=0..3] [--seed=1] [--hurry] [--url=…] [--save=file.json] [--limit=2700] [--clean]
//
// --clean leaves out everything written on the screen.
// --video=file.mp4 takes every second frame instead, uncut from --from to --to or --limit. Silent. Needs ffmpeg.
// --bodies takes no pictures. It only looks for people whose pose isn't a number, who would be missing a part.
// --minds writes over everybody's head what he wants, why, and what is in his way.
// 'raid' is The Stolen Orders from Front Lines and 'road' the opening of a new game, with --way=wall|yard|carry and --side=west|east.
// 'f0' to 'f4' are the five Front Lines battles. Their scenes are called crossing0, crossing1 and so on.
// --stage opens the chapter at that number. --from skips drawing (not playing) until that scene. --at counts seconds from there.
import {build as bundle} from 'esbuild'
import {spawn} from 'node:child_process'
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
const settle=+option('settle',4),hurry=!!option('hurry',false),limit=+option('limit',2700)
const index=isNaN(part)?part:+part
const video=option('video'),reel=video && spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate','15','-c:v','mjpeg','-i','-',
  '-c:v','libx264','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',video],{stdio:['pipe','inherit','inherit']})
mkdirSync(folder,{recursive:true})

// The hands that play each chapter in the tests, rolled up for the page.
const here=fileURLToPath(new URL('.',import.meta.url))
const {outputFiles:[{text}]}=await bundle({
  stdin:{contents:`import {hands} from './campaign.mjs';import {Visit} from './visit.mjs';import {act as mountain} from './mountains.mjs';import {act as raid,helping} from './raid.mjs';import {Brain} from './brain.mjs';window.cast={hands,Visit,mountain,raid,helping,Brain}`,resolveDir:here},
  bundle:true,write:false,format:'esm',logLevel:'error',
  define:{'process.argv':'[]','process.env':'{}'},
  plugins:[{name:'no-node',setup(b){
    b.onResolve({filter:/^node:/},({path})=>({path,namespace:'none'}))
    // The raid is played one order after another. In the page every order has
    // to wait for the frames in between.
    b.onLoad({filter:/raid\.mjs$/},({path})=>({loader:'js',contents:readFileSync(path,'utf8')
      .replace('const release=play=>play(','const release=play=>PLAY(')
      .replace('function bind(play,a)','async function BIND(play,a)').replace('function road(g,play,way)','async function ROAD(g,play,way)').replace('export function act(','export async function act(').replace('export function playRaid(','export async function playRaid(')
      .replace('const helping=play=>(','export const helping=play=>async (')
      .replace(/^  (wall|yard|carry|west|east)\(/gm,'  async $1(')
      .replace(/(^|[ ;)])(play\((?:\{|plan)|release\(play\)|bind\(play|road\(g|ways\[way\]\?\.\(|forks\[go\]\()/gm,'$1await $2')
      .replace('done=play(','done=await play(')
      .replaceAll('PLAY(','play(').replace('BIND(','bind(').replace('ROAD(','road(')}))
    b.onLoad({filter:/.*/,namespace:'none'},()=>({contents:'export const readFileSync=()=>{},writeFileSync=readFileSync,fileURLToPath=()=>"";export default ()=>{}'}))
  }}]
})
const save=option('save')?JSON.parse(readFileSync(option('save'),'utf8')):
  {index,stage:+option('stage',0),v:2,...!option('stage') && {fresh:true},raid:{manSu:'home',deokJae:'home',namIl:'fighting',orders:'delivered',losses:0},...index===5 && {mountain:true}}
const s=await open({url:option('url','http://localhost:5173/'),width,height,seed:+option('seed',1),
  storage:isNaN(index) && !option('save')?{}:{save,checkpoint:save},settings:{quality:Math.min(2,quality),ultra:quality===3,scale:1,difficulty:'resistance'}})
const shots=[],broken=new Set()
let frames=0
try{
  for(const button of option('save') && isNaN(index)?['continue']:{raid:['fronts','raid','launchRaid'],road:['new']}[index]??(/^f\d$/.test(index)?['fronts','deploy'+index[1]]:['continue'])) await s.click(button)
  await s.ready()
  // The crowd along the march moves as it is drawn, so walk it on in the dark, and
  // let smoke and dust grow old.
  await s.page.evaluate(()=>{
    window.__1919.skip=()=>{
      if(window.play.draw) return false
      const {game,view}=window.__1919
      view.field.procession?.crowd.step(game)
      for(const e of view.effects) e.age+=1/30
      view.air.pass?.(1/30)
      view.burstLight.intensity*=.74
      view.art.dated=false
      return true
    }
  })
  if(option('minds')) await s.page.keyboard.press('Backquote')
  if(option('clean')) await s.page.addStyleTag({content:'#hud,#dialogue,#advance,#mark{visibility:hidden!important}#hud *,#dialogue *{visibility:hidden!important}'})
  await s.page.addScriptTag({content:text,type:'module'})
  await s.page.waitForFunction(()=>window.cast,null,{polling:100})
  await s.page.evaluate(({index,seed,hurry,way,side})=>{
    const {cast,__1919:{game}}=window
    if(/^f\d$/.test(index)){
      const visit=window.visit={time:0,game,brain:new cast.Brain({seed,skill:.35}),decide(){
        const g=this.game,relay=g.front.relay,sought=g.alive.filter(a=>a.target===g.p).length
        return {go:g.escapePoint||g.marker,near:1.4,fight:relay?'move':'halt',run:relay || sought<2,interact:!g.signaled,crouch:!relay && sought>0,face:null}
      }}
      window.play.brain=visit.brain
      return
    }
    if(isNaN(index)){
      const visit=window.visit={time:0,brain:new cast.Brain({seed,skill:.55}),decide(){return this.brain.plan},
        play(plan,until,limit=60){
          this.brain.set({...plan})
          return new Promise(heard=>this.wait={until,end:this.time+limit,heard})
        },
        // After every frame: has the order been carried out?
        async heed(){
          const {wait}=this,{game}=window.__1919
          if(!wait || !game) return
          const over=game.p.hp<=0?false:(wait.until?wait.until(game,this.brain):this.brain.arrived)?true:game.done || this.time>wait.end?false:null
          if(over===null) return
          this.wait=null
          wait.heard(over)
          for(let i=0;i<40 && !this.wait;i++) await null
        }}
      const play=cast.helping((...order)=>visit.play(...order))
      ;(async()=>{
        for(;;){
          await visit.play({fight:'halt'},()=>true,1)
          if(window.__1919.game.p.hp>0) await cast.raid(window.__1919.game,play,{way,side})
        }
      })()
      window.play.brain=visit.brain
      return
    }
    const visit=window.visit=new cast.Visit(game,{seed,skill:.45,listen:index<2,hurry,choose:cast.hands[index]?.(hurry)})
    window.play.brain=visit.brain
    // The mountains decide for themselves. They count five frames between
    // decisions, and here every call is one.
    if(index===5){
      const act=(0,eval)(cast.mountain(hurry?'sprint':'first'))
      visit.decide=()=>{Object.assign(visit.brain,{plan:{fight:false},beat:4});act(visit.game,visit.brain);return visit.brain.plan}
    }
  },{index,seed:+option('seed',1),hurry,way:option('way','wall'),side:option('side','west')})
  let time=0,from=option('from')?null:0,next=from===null?Infinity:at?at.shift():2,deaths=0,last=''
  while(time<limit){
    const rolling=!!video && from!==null
    const info=await s.page.evaluate(async ({batches,rolling,think})=>{
      const v=window.visit
      let info
      for(let n=0;n<batches;n++){
        const {game,mode,options}=window.__1919
        info={mode,event:game?.step?.event??game?.objective?.event??game?.phase?.id??(game?.front && 'crossing'+game.stage),line:game?.queue?.[0],title:game?.objective?.title,
          hp:game?.p.hp,x:game?.p.x,d:game?.p.d,done:game?.done}
        if(mode!=='play' || !game || game.done || game.p.hp<=0) return info
        // Here the game runs faster than its loudspeakers. No line waits for them.
        if(v.game!==game || !v.deaf) v.deaf=Object.defineProperty(game,'playingLine',{get:()=>null,set(){},configurable:true})
        v.game=game
        if(think) v.brain.plan=v.decide()
        for(let i=0;i<(rolling?2:6);i++){
          window.play.drive(game,options,1/30)
          window.play.draw=rolling && i===1
          window.play.step()
          v.time+=1/30
          await v.heed?.()
        }
        info.took=n+1
      }
      return info
    },{batches:rolling?1:from===null?20:Math.max(1,Math.min(20,Math.round((next-time+from)/.2))),rolling,think:!rolling || frames%3===0})
    time+=(info.took??0)*(rolling?1/15:.2)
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
      // The game has forgotten which keys are down, so press them afresh.
      await s.page.evaluate(()=>window.play.hold())
      continue
    }
    if(from===null && info.event===option('from')) from=time,next=at?at.shift():1
    if(option('to') && info.event===option('to')) break
    if(rolling){
      reel.stdin.write(await s.page.screenshot({type:'jpeg',quality:92,timeout:60000}))
      if(++frames%150===0) console.log('     ',(frames/15).toFixed(0)+' s of film',info.event,'hp',Math.round(info.hp))
      continue
    }
    if(from===null || time-from<next) continue
    const name=String(Math.round(time)).padStart(4,'0')+'-'+info.event+'.png'
    // A few frames, so that everything that eases or accumulates has settled.
    await s.page.evaluate(n=>{window.play.draw=true;for(let i=0;i<n;i++) window.play.step();window.play.draw=false},settle)
    for(const who of await s.page.evaluate(()=>[...window.__1919.view.actors].flatMap(([a,{obj}])=>{
      let odd
      obj.traverse(part=>{odd??=part.matrixWorld.elements.every(Number.isFinite)?undefined:part.name||part.type})
      return odd?[[a.key??a.name??a.role,a.pose,a.act,'('+odd+')'].filter(Boolean).join(' ')]:[]
    }))) broken.add(info.event+': '+who)
    shots.push(name)
    if(option('bodies')){
      next=time-from+every
      continue
    }
    await s.shot(folder+'/'+name)
    console.log('     ',name,info.x.toFixed(1),info.d.toFixed(1),'hp',Math.round(info.hp),'·',info.title??'','·',info.line?.split('|')[2]??'')
    if(at && !at.length) break
    next=at?at.shift():time-from+every
  }
  if(broken.size) console.log('not a number —',[...broken].join(' · '))
  console.log(part,'played',(time/60).toFixed(1)+' min,',deaths,'deaths,',shots.length,'pictures')
}catch(e){console.log('failed',String(e).slice(0,600))}
if(s.errors.length) console.log(s.errors.slice(0,6))
if(reel) await new Promise(done=>{reel.on('close',done);reel.stdin.end()})
await s.close()
