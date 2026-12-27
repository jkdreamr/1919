// Sound for playtest footage. The page runs on a virtual clock, so nothing can
// be recorded live. Write down every call the game makes to its mixer, with the
// time on that clock, and render the list when the run is over.
//
//   const sound=await listen(session)
//   ...play, film.frame(session.page) once per step...
//   await film.end(await sound.save('out.wav'))
import {render,writeWav} from './render.mjs'

export async function listen({page}){
  await page.evaluate(()=>{
    const {sound}=window.__1919,began=performance.now()
    const log=window.play.sound={calls:[],index:sound.index,levels:[...sound.levels,sound.dialogueLevel??1],began}
    const at=()=>+((performance.now()-began)/1000).toFixed(3)
    const names=new Map()
    // People are only told apart. Everything else survives JSON.
    const plain=value=>{
      if(!value || typeof value!=='object' || value.constructor!==Object || value.x!==undefined){
        if(!value || typeof value!=='object') return value
        if(!names.has(value)) names.set(value,'who'+names.size)
        return names.get(value)
      }
      return value
    }
    log.calls.push([0,'combat',sound.battle],[0,'house',!!window.__1919.game?.inHouse])
    const watched=['play','shout','cry','loop','speak','stopLine','combat','house','scene','neighbor','stopNeighbor']
    for(const name of watched){
      const own=sound[name]
      sound[name]=function(...args){
        log.calls.push([at(),name,...args.map(plain)])
        return own.apply(this,args)
      }
    }
    // These are set every frame. Keep the changes.
    const last={}
    const step=window.play.step
    window.play.step=function(){
      step.call(this)
      for(const name of ['heat','hush','yaw','enclosure','hour','rain','river','riverPan','district']){
        const value=typeof sound[name]==='number'?Math.round(sound[name]*50)/50:sound[name]
        if(last[name]!==value) log.calls.push([at(),name,last[name]=value])
      }
    }
    log.stop=()=>{
      for(const name of watched) delete sound[name]
      window.play.step=step
      return {calls:log.calls,index:log.index,levels:log.levels,seconds:at()}
    }
  })
  return {
    async stop(){return page.evaluate(()=>window.play.sound.stop())},
    async save(path){
      const job=await this.stop()
      const [{pcm,rate,stats}]=await render([{name:path,...job}],new URL(page.url()).origin+'/')
      writeWav(path,pcm,rate)
      return Object.assign(new String(path),{stats,calls:job.calls})
    }
  }
}
