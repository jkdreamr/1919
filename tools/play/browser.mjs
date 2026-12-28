// Shared browser driver for playtests. Start `npm run dev` first.
// The page runs on a virtual clock, so a software renderer still produces
// footage at true game speed. Bots act through DOM key and mouse events only.
import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {renameSync} from 'node:fs'

function playwright(){
  for(const base of [import.meta.url,'/opt/node22/lib/node_modules/']){
    try{return createRequire(base)('playwright')}catch{ /* Try the global install. */ }
  }
  throw Error('Install playwright to run browser playtests')
}

export async function open({url='http://localhost:5173/',width=960,height=540,fps=30,settings={},storage={},draw=1,seed=1}={}){
  const {chromium}=playwright()
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--mute-audio']})
  const page=await browser.newPage({viewport:{width,height}})
  const errors=[]
  page.on('pageerror',error=>errors.push((error.stack||error.message).split('\n').slice(0,5).join('\n')))
  page.on('console',message=>{if(message.type()==='error') errors.push(message.text())})
  await page.addInitScript(({fps,settings,storage,seed})=>{
    // A fixed seed makes a failed run repeatable.
    let state=seed>>>0
    Math.random=()=>{
      state=state+0x6d2b79f5|0
      let t=Math.imul(state^state>>>15,1|state)
      t=t+Math.imul(t^t>>>7,61|t)^t
      return ((t^t>>>14)>>>0)/4294967296
    }
    if(!sessionStorage.seeded){
      sessionStorage.seeded=1
      localStorage.setItem('forgotten-1-settings',JSON.stringify({quality:1,scale:1,difficulty:'resistance',...settings}))
      for(const [key,value] of Object.entries(storage)) localStorage.setItem('forgotten-1-'+key,JSON.stringify(value))
    }
    const queue=[]
    let now=0,id=0
    performance.now=()=>now
    window.requestAnimationFrame=callback=>{queue.push([++id,callback]);return id}
    window.cancelAnimationFrame=target=>{const i=queue.findIndex(([n])=>n===target);if(i>=0) queue.splice(i,1)}
    const held=new Set()
    const key=(type,code)=>document.dispatchEvent(new KeyboardEvent(type,{code,key:code==='Escape'?'Escape':code,bubbles:true}))
    window.play={
      frame:0,log:[],
      step(){now+=1000/fps;this.frame++;for(const [,callback] of queue.splice(0)) callback(now)},
      hold(...codes){
        for(const code of [...held]) if(!codes.includes(code)){held.delete(code);key('keyup',code)}
        for(const code of codes) if(!held.has(code)){held.add(code);key('keydown',code)}
      },
      tap(code){if(!held.has(code)){key('keydown',code);key('keyup',code)}},
      mouse(button,down){
        const film=document.getElementById('film')
        if(down) film.dispatchEvent(new MouseEvent('mousedown',{button,bubbles:true}))
        else window.dispatchEvent(new MouseEvent('mouseup',{button,bubbles:true}))
      },
      // buttons:1 matches a drag, which the game accepts without pointer lock.
      drive(game,options,dt){
        const out=this.brain.think(game,dt)
        const codes=[]
        if(out.forward) codes.push(out.forward>0?'KeyW':'KeyS')
        if(out.right) codes.push(out.right>0?'KeyD':'KeyA')
        if(out.run) codes.push('ShiftLeft')
        if(out.crouch) codes.push('KeyC')
        if(out.jump) codes.push('Space')
        if(out.interact) codes.push('KeyE')
        if(out.grenade) codes.push('KeyG')
        this.hold(...codes)
        for(const code of out.tap) this.tap(code)
        const rate=.0022*options.sensitivity*(1-game.p.aim*.48)
        if(out.dyaw||out.dpitch) this.look(out.dyaw/rate,-out.dpitch/rate)
        if(out.aim!==!!this.aiming){this.mouse(2,out.aim);this.aiming=out.aim}
        if(out.fire!==!!this.firing){this.mouse(0,out.fire);this.firing=out.fire}
      },
      look(dx,dy){document.dispatchEvent(new MouseEvent('mousemove',{movementX:dx,movementY:dy,buttons:1,bubbles:true}))}
    }
  },{fps,settings,storage,seed})
  await page.goto(url)
  const session={browser,page,errors,
    // Advance the clock n frames. Yield so textures and speech can load.
    step:async(n=1)=>{
      for(let i=0;i<n;i+=10){
        await page.evaluate(count=>{for(let j=0;j<count;j++) window.play.step()},Math.min(10,n-i))
      }
    },
    state:fn=>page.evaluate(fn),
    // Let the shared Brain work the keyboard and mouse inside the page.
    // plan is serialised, so give points and flags, or strings such as
    // 'g=>g.marker' where the goal has to follow something that moves.
    // Each frame is one step of the virtual clock. onFrame runs outside.
    async play(plan,until,{limit=60,onFrame,skill}={}){
      await page.evaluate(async({plan,skill})=>{
        const {Brain}=await import('/tools/play/brain.mjs')
        const live=value=>typeof value==='string' && value.includes('=>')?(0,eval)(value):value
        const brain=window.play.brain??=new Brain({skill:skill??.55})
        brain.set({...plan,go:live(plan.go),face:live(plan.face)})
      },{plan,skill})
      const frames=limit*fps
      for(let i=0;i<frames;){
        const batch=onFrame?1:6
        const result=await page.evaluate(({until,batch,fps})=>{
          const test=until?window.play.tests?.[until]??((window.play.tests??={})[until]=(0,eval)(until)):null
          for(let i=0;i<batch;i++){
            const {game,mode,options}=window.__1919
            if(mode!=='play' || !game) return {mode}
            window.play.drive(game,options,1/fps)
            window.play.step()
            const brain=window.play.brain
            if(game.p.hp<=0) return {dead:true}
            if(test?test(game,brain):brain.arrived) return {ok:true}
            if(game.done) return {done:true}
          }
          return null
        },{until:until?String(until):null,batch,fps})
        i+=batch
        if(onFrame) await onFrame()
        if(result) return result
      }
      return {timeout:true}
    },
    async until(fn,limit=60){
      const end=Date.now()+limit*1000
      while(Date.now()<end){
        await page.evaluate(()=>window.play.step())
        if(await page.evaluate(fn)) return true
      }
      throw Error('Timed out waiting for '+fn)
    },
    async click(action){
      await page.evaluate(name=>document.querySelector('[data-do="'+name+'"]').click(),action)
    },
    async ready(){
      await session.until(()=>window.__1919?.mode==='play',90)
      // Render one frame in every `draw` when nobody needs to see the run.
      await page.evaluate(n=>{window.__1919.skip=()=>n===0||window.play.frame%n!==0},draw)
    },
    shot:path=>page.screenshot({path,timeout:60000}),
    close:()=>browser.close()
  }
  await session.until(()=>!!document.querySelector('[data-do=new]'),60)
  return session
}

const run=(...args)=>new Promise((resolve,reject)=>spawn('ffmpeg',['-y','-loglevel','error',...args],{stdio:'inherit'})
  .on('close',code=>code?reject(Error('ffmpeg '+code)):resolve()))

// Pipe screenshots of a run straight into an H.264 file.
export function recorder(path,fps=30){
  const ffmpeg=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','-',
    '-c:v','libx264','-preset','veryfast','-crf','21','-pix_fmt','yuv420p','-movflags','+faststart',path],{stdio:['pipe','inherit','inherit']})
  const finished=new Promise((resolve,reject)=>ffmpeg.on('close',code=>code?reject(Error('ffmpeg '+code)):resolve()))
  return {
    async frame(page){
      const image=await page.screenshot({type:'jpeg',quality:88,timeout:60000})
      if(!ffmpeg.stdin.write(image)) await new Promise(resolve=>ffmpeg.stdin.once('drain',resolve))
    },
    // Give end() a WAV from tools/sound/record.mjs to put sound under it.
    async end(sound){
      ffmpeg.stdin.end()
      await finished
      if(!sound) return
      await run('-i',path,'-i',String(sound),'-c:v','copy','-c:a','aac','-b:a','160k','-shortest',path+'.mp4')
      renameSync(path+'.mp4',path)
    }
  }
}
