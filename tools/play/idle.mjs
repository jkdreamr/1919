// Where does a chapter leave the player standing there with nothing to do but
// listen? The player here does everything as soon as it can be done, and lets
// nobody be cut short, with the voices at full length.
//   node tools/play/idle.mjs <part>… [longest stretch worth naming, 12]
import {fileURLToPath} from 'node:url'
import {distance} from '../../src/field.js'
import {playPart} from './campaign.mjs'

export function idle(part,{seed=1,carry={raid:{manSu:'home',deokJae:'home',namIl:'fighting',orders:'delivered',losses:0},known:[]}}={}){
  const beats=new Map(),stretches=[]
  let from=null,done=0,now=0,spoken=-9
  const close=(g,time)=>{
    if(from && time-from.time>2) stretches.push({...from,long:time-from.time})
    from=null
  }
  const run=playPart(part,{seed,carry,hurry:true,look(g,time,dt){
    g.hearsOut=true
    now=time
    const event=g.step?.event??g.objective?.event??g.stage,beat=beats.get(event)??{time:0,still:0}
    beats.set(event,beat)
    beat.time+=dt
    const {p,ops}=g
    // Danger, a held key, a load, a seat on a moving cart, a pot about to boil over: all of that is something.
    // A press counts for as long as the hands are seen doing it.
    if(ops && !ops.idled){
      const {press}=ops
      ops.idled=true
      ops.press=function(){
        const did=press.call(this)
        if(did && !this.game.action.why) done=now+.8
        return did
      }
    }
    const busy=time<done || ops?.active || ops?.stealth || ops?.carrying || ops?.facts?.k?.pot || g.suspicion>.05 || g.fighting || g.helpTime>0 || g.hold>0 || p.speed>.4 || p.reload ||
      g.people?.some(a=>a.side<0 && a.hp && !a.hidden && !a.calm && !a.retreating && distance(a,p)<45)
    // A breath between two speeches doesn't give him anything to do either.
    if(g.queue.length) spoken=time
    if(busy || time-spoken>2.5 || !g.queue.length && g.action && !g.action.why || from && (from.event!==event || distance(p,from)>1.2)) return close(g,time)
    beat.still+=dt
    from??={time,event,x:p.x,d:p.d,line:g.queue[0]?.split('|').at(-1)??'…'}
  }})
  return {run,beats,stretches}
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const parts=process.argv.slice(2)
  for(const part of parts.map(p=>isNaN(p)?p:+p)){
    const {run,beats,stretches}=idle(part),all=[...beats.values()],sum=key=>all.reduce((n,b)=>n+b[key],0)
    console.log(part,(sum('time')/60).toFixed(1)+' min, listening without anything to do '+Math.round(sum('still')/sum('time')*100)+'%',run.done?'':'STOPPED')
    console.log('  ',[...beats].map(([event,b])=>event+' '+Math.round(b.time)+(b.still>4?'/'+Math.round(b.still):'')).join(' · '))
    for(const s of stretches.filter(s=>s.long>(+process.env.OVER||11)).sort((a,b)=>b.long-a.long).slice(0,+process.env.TOP||8)) console.log('  ',Math.round(s.long)+' s',s.event,'“'+s.line+'”')
  }
}
