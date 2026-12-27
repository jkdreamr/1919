// Runs in the page. Plays a list of sound calls through the game's own mixer
// into an OfflineAudioContext, faster than real time and always the same way.
//
// calls: [[seconds,method,...args]] on Sound. A method that isn't one, such as
// 'heat', sets that property.
import {Sound} from '/src/audio.js'

const tick=.05

export async function render(calls,{seconds,index=5,levels=[.78,.75,.85,1],rate=44100,bed=true,mute=[],seed=1}={}){
  const offline=new OfflineAudioContext(2,Math.ceil(seconds*rate),rate)
  const real=globalThis.AudioContext,random=Math.random
  let state=seed>>>0
  Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  // The game asks for a live context. Hand it this one instead.
  globalThis.AudioContext=function(){return offline}
  const sound=new Sound()
  sound.index=index
  sound.volume(...levels)
  sound.pump=()=>{}
  sound.start()
  delete sound.pump
  globalThis.AudioContext=real
  clearInterval(sound.timer)
  sound.stopped=false
  // Recorded footsteps and voices arrive on their own time in the game.
  const loaded=()=>['foley','walla','manse'].every(name=>sound.bank[name]) && Object.keys(sound.voices).length>3
  for(let i=0;i<500 && !loaded();i++) await new Promise(done=>setTimeout(done,20))
  // Take one bus out of the mix without changing how the others react to it.
  for(const name of mute) sound[name==='speech'?'speech':'presence'].disconnect()
  // Without the bed there is no score, wind or distant battle, only the cues.
  if(!bed) sound.nextNote=sound.nextAir=Infinity
  const queue=[...calls].sort((a,b)=>a[0]-b[0])
  // Decode what is going to be said first. The clock doesn't wait here.
  await Promise.all(queue.filter(([,name])=>['speak','shout','cry'].includes(name)).map(([,,id])=>sound.cacheLine(id)))
  const stats={sources:0,voices:0,mean:0,ticks:0}
  const work=async at=>{
    while(queue.length && queue[0][0]<=at+tick/2){
      const [,name,...args]=queue.shift()
      if(typeof sound[name]!=='function') sound[name]=args[0]
      else if(name==='track') sound.track(actor=>args[0][actor]??[0,0])
      else await sound[name](...args)
    }
    sound.pump()
    const live=sound.mix?.sources.size??0
    stats.sources=Math.max(stats.sources,live)
    stats.voices=Math.max(stats.voices,sound.mix?.voices??0)
    stats.mean+=live
    stats.ticks++
  }
  for(let at=tick;at<seconds;at+=tick) offline.suspend(at).then(()=>work(at)).then(()=>offline.resume())
  await work(0)
  const began=Date.now()
  const out=await offline.startRendering()
  stats.mean/=stats.ticks
  stats.took=(Date.now()-began)/1000
  Math.random=random
  return {out,stats,rate}
}

// 16-bit PCM as base64, which is what fits through the driver.
export async function wav(calls,options){
  const {out,stats,rate}=await render(calls,options)
  const [left,right]=[out.getChannelData(0),out.getChannelData(1)]
  const pcm=new Int16Array(left.length*2)
  for(let i=0;i<left.length;i++){
    pcm[i*2]=Math.max(-1,Math.min(1,left[i]))*32767
    pcm[i*2+1]=Math.max(-1,Math.min(1,right[i]))*32767
  }
  const bytes=new Uint8Array(pcm.buffer)
  let text=''
  for(let i=0;i<bytes.length;i+=32768) text+=String.fromCharCode(...bytes.subarray(i,i+32768))
  return {pcm:btoa(text),stats,rate}
}
