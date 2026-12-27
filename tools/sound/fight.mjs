// Play The Stolen Orders without a picture and write down what it sounds like.
//
//   node tools/sound/fight.mjs [runs] [calls.json] [seconds]
//
// Prints who fell on each side and how many of them were heard. With a file name
// it also keeps the stretch with the most voices in it, ready for render.mjs.
import {writeFileSync} from 'node:fs'
import {playRaid} from '../play/raid.mjs'
import {listen} from './trace.mjs'
import {cries} from '../../src/barks.js'

const [,,runs=3,file,length=20]=process.argv,seconds=+length
const slot=new Map(Object.values(cries).flatMap(kinds=>Object.entries(kinds).flatMap(([kind,list])=>list.map(([id])=>[id,kind]))))
const total={us:{fell:0,cried:0,hit:0,grunts:0},them:{fell:0,cried:0,hit:0,grunts:0}}
let best
for(let seed=1;seed<=+runs;seed++){
  let game,time=0
  const {trace,hearing}=listen(()=>time)
  const moments=[]
  const cry=trace.cry
  trace.cry=(id,a,...rest)=>{
    const {kind}=rest[2],side=total[a.side<0?'them':'us']
    if(kind==='death'||kind==='words'&&!a.hp) side.cried++
    if(kind==='hit' && a!==game.p) side.grunts++
    if(kind!=='breath') moments.push([time,kind==='death'?rest[2].metres<28?4:2:1])
    return cry(id,a,...rest)
  }
  const run=playRaid({seed,way:['wall','yard','carry'][seed%3],side:seed%2?'west':'east',watch(g,{clock}){
    time=clock
    if(g!==game){
      game=g
      const {emit}=g
      g.emit=(name,a,b)=>{
        if(name==='combat') trace.combat(a)
        if(name==='cry'){
          const side=total[a.side<0?'them':'us']
          if(b.kind==='hit') side.hit++
          if(b.kind!=='hit') side.fell++
        }
        if(!['save','blood','street','wave','combat','nightfall','memory'].includes(name)) hearing.event(g,name,a,b)
        return emit.call(g,name,a,b)
      }
    }
    hearing.follow(g,1/60)
  }})
  console.log('raid',seed,run.clock.toFixed(0)+' s',JSON.stringify(total))
  for(const [at] of moments){
    const score=moments.filter(([t])=>t>=at && t<at+seconds-3).reduce((sum,[,n])=>sum+n,0)
    if(!best || score>best.score) best={score,from:Math.max(0,at-1.5),calls:trace.calls}
  }
}
for(const [side,{fell,cried,hit,grunts}] of Object.entries(total)){
  console.log(side+': '+cried+' of '+fell+' who dropped were heard ('+Math.round(100*cried/(fell||1))+'%), '+grunts+' grunts for '+hit+' wounds')
}
if(file){
  const {from,calls}=best,states={}
  // Settings made earlier still hold when the stretch begins.
  for(const [t,name,...args] of calls) if(t<from && args.length===1 && typeof args[0]!=='object') states[name]=args[0]
  const kept=calls.filter(([t])=>t>=from && t<from+seconds).map(([t,...rest])=>[+(t-from).toFixed(3),...rest])
  writeFileSync(file,JSON.stringify([{name:'fight',index:4,seconds:seconds+1,calls:[...Object.entries(states).map(([name,value])=>[0,name,value]),...kept]}]))
  console.log('kept '+kept.length+' calls from '+from.toFixed(0)+' s:',kept.filter(c=>c[1]==='cry').map(c=>c[0].toFixed(1)+' '+(slot.get(c[2])??'words')+' '+c[2]+' at '+c[6].metres.toFixed(0)+' m').join(', '))
}
