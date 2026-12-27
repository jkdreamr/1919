import {distance,point} from './field.js'
import {arrive} from './arrivals.js'
import {lengthOf,progress} from './march.js'
import {elders} from './mountainHollow.js'
import {ropes} from './mountainPlaces.js'
import {writeName} from './rosterNames.js'
import {muster,newlyLost} from './riflemen.js'

// The draw north of Spring Hollow. Two jobs before light, then a wait that is
// over when an old woman has walked up a hill, not when the road is empty.
// Nobody has to fire. Two ropes pulled at the right moment will do it.
const jobs={
  pine:{at:point(-6.2,112.8),title:'Cut the pine nearly through',by:'haeSu',label:'Cut the pine, for the first rope'},
  logs:{at:point(3.4,123.4),title:'Stack the logs above the lane',by:'lee',label:'Stack the logs, for the second rope'},
  bank:{at:point(9.6,127.6),title:'Bank up earth in front of Hae-su',by:'lee',label:'Bank up earth where Hae-su lies'}
}
const slope=[[-4.6,134.4],[-7,138],[-12,145],[-17,150],[-22,157]]
const climb=lengthOf(slope)
const upTheLane=[[-2.6,65],[0,72],[0,80],[7.4,84],[7.4,91]]
const rocks={mentor:[-14.8,149],lookout:[-19.6,154.6],lee:[-15.6,151.4],giTae:[-17.4,152.6],chilBok:[-19.2,151.6],sunDal:[-20,149.4],haeSu:[-16.2,154],
  namIl:[-21.8,155],manSu:[-21.4,157.6],deokJae:[-20.4,157.4],grandmother:[-21.6,152.6],dol:[-20.6,153.4],
  rifle0:[-18.2,156.6],rifle1:[-23.6,156.4],rifle2:[-24,158.6]}
// Where the riflemen lie, and the hill they have been watching from all night.
const line=[[-15.6,131.8],[5.4,130.6],[15.8,130.4]]
const hilltop=[[-25.4,166],[-26,168],[-26.6,170]]
const ropeOf=id=>ropes.find(rope=>rope.id===id)
// The first of the ropes that were laid is the one he waits beside.
const firstOf=jobs=>ropes.find(rope=>jobs.includes(rope.id))
const size=(g,story,resistance,veteran)=>({story,veteran}[g.difficulty]??resistance)
const carrier=g=>['manSu','deokJae','sunDal'].find(tag=>g.tags[tag]?.hp)
const place=(a,x,d)=>a?.hp && Object.assign(a,{path:[[x,d]]})

export const narrowsPhases=[
  {
    id:'dig',start:[-3,130.6,3.1],light:'predawn',calm:true,slung:g=>g.now.step==='meet',
    arrange(g){
      g.company(-4,134)
      Object.assign(g.log,{pot:'sunDal',jacket:'boy'})
      elders(g,-4.6,134.4)
    },
    enter(g){
      const {tags}=g
      Object.assign(tags.lee,{dest:null,guardPoint:null})
      // The last lantern is whistled back down the lane before it gets light.
      const last=g.people.filter(a=>a.side<0 && a.hp && !a.hidden)
      if(last.length) g.emit('whistle',point(4,76))
      for(const [i,a] of last.entries()){
        if(!a.calm) g.breakOff([a],[0,56])
        else Object.assign(a,{beat:null,watching:null,leaves:true,speed:2.1,pause:g.clock+1+i,path:[[4,94],[7.4,91],[7.2,83],[0,72],[-2.6,64],[1.6+i,50]]})
      }
      // Anyone the lanterns held up is here by now, or will be in a moment.
      for(const [tag,x,d] of [['dol',-5.6,135.2],['mentor',-3.2,133.4],['haeSu',1.4,133.6]]) if(tags[tag] && distance(tags[tag],{x,d})>9) g.post(tag,x,d,{guardPoint:null})
      const hill=arrive(g,hilltop.map(([x,d])=>point(x,d)),{min:26,max:70}).map(({x,d})=>[x,d])
      for(const [i,a] of muster(g,hill).entries()) g.sendOff(a.tag,[[-22,157],[-17,150],[-9,141],line[i]],{speed:2.4,pause:g.clock+7+i*1.3})
      g.step('meet')
    },
    left(g){return Object.keys(jobs).filter(job=>!g.log.jobs.includes(job))},
    describe(g){
      const {step}=g.now
      if(step==='meet') return g.mark(g.now.did.includes('before')?g.tags.mentor:g.tags.grandmother,'')
      if(step==='ready') return g.mark(firstOf(g.log.jobs).pegs,g.log.jobs.includes('pine')?'Take the rope on the west knoll':'Take the rope on the east knoll','Wait there for the soldiers')
      const next=this.left(g).map(job=>jobs[job]).sort((a,b)=>distance(a.at,g.p)-distance(b.at,g.p))[0]
      g.mark(next.at,'Get the pass ready before the soldiers come',g.log.jobs.length?'One more job before light':'Do two of the three jobs')
    },
    ways(g){
      if(g.now.step==='work') return this.left(g).map(job=>({...jobs[job].at,y:.8,label:jobs[job].label}))
    },
    action(g){
      if(g.now.step==='ready' && !g.queue.length && g.now.did.includes('rope') && g.at(firstOf(g.log.jobs).pegs,2.6)) return {title:'Wind the rope round your hand',ropes:true}
      if(g.now.step!=='work') return
      const job=this.left(g).find(job=>g.at(jobs[job].at,2.5))
      if(job) return {title:jobs[job].title,time:6,job}
    },
    // The other pair of hands comes over, and the talk goes on over the work.
    working(g,part,{job}){
      if(!job) return
      const {by,at}=jobs[job],{p}=g
      g.now.job={name:job,part,by}
      if(g.once('go'+job)){
        // Across the work from him, where they can see each other.
        const k=1.7/Math.max(.5,distance(at,p))
        g.post(by,at.x+(at.x-p.x)*k,at.d+(at.d-p.d)*k,{speed:4,guardPoint:null})
      }
      // The first time the two of them work side by side.
      if(by==='lee' && (part>.6 || !g.tags.lee.dest) && g.once('morning')) g.talk('morning')
    },
    use(g,{job,ropes}){
      if(ropes) return g.next()
      g.log.jobs.push(job)
      if(job==='bank') g.build('bank-east')
      g.now.job=null
      g.now.light=g.log.jobs.length>1?'dawn':'predawn'
      if(g.log.jobs.length<2) return g.checkpoint()
      // He shows him the rope, so he stands beside it.
      const {pegs}=firstOf(g.log.jobs)
      g.post('mentor',pegs.x+1.7*Math.sign(pegs.x),pegs.d+1)
      g.step('ready')
      g.checkpoint()
    },
    update(g){
      const {now}=g
      if(now.step==='meet'){
        if(g.once('reunion')){
          g.post('dol',-3.7,131.8,{speed:3.6})
          g.post('manSu',-1.2,132.6,{speed:2.6})
          g.talk('reunion','upHill')
        }
        if(g.queue.length) return
        if(g.once('before')) return g.talk('until','before')
        g.post('grandmother',-4.6,134.6,{speed:1.2})
        g.post('dol',-5.6,135.4,{speed:1.6})
        g.step('work')
      }else if(now.step==='ready' && !g.queue.length && g.at(firstOf(g.log.jobs).pegs,4) && g.once('rope')) g.talk('rope')
    }
  },
  {
    id:'narrows',start:[-8.6,128.4,2.6],light:'dawn',sight:.9,
    arrange(g){
      g.company(-3,134)
      Object.assign(g.log,{pot:'sunDal',jacket:'boy',jobs:['pine','logs']})
      elders(g,-4.6,134.4)
    },
    enter(g){
      const {tags,log,now}=g
      for(const a of g.people.filter(a=>a.side<0 && a.hp && a.hidden)) g.remove(a)
      Object.assign(tags.lee,{dest:null,guardPoint:null,escortSide:1})
      g.post('mentor',-3.4,134)
      g.post('haeSu',10,127.8)
      g.post('giTae',12.6,128.6)
      g.post('chilBok',8.2,129.6)
      g.post('lookout',-12.8,130.6)
      g.post('namIl',-6.4,132.6)
      g.post('sunDal',-1.6,134.6)
      for(const [i,a] of muster(g,line).entries()) g.post(a.tag,...line[i])
      const back=carrier(g)
      if(back) g.bear(back,'grandmother')
      Object.assign(now,{waiting:true,climb:0,round:0,ropes:ropes.map(rope=>rope.id).filter(id=>log.jobs.includes(id))})
      for(const [i,tag] of [back,'dol','deokJae'].entries()) if(tags[tag] && (tag!==back || !i))
        g.sendOff(tag,slope.map(([x,d])=>[x+i*.7-1,d-i*.8]),{speed:.34,pause:g.clock+2+i*1.4})
      // Two sections, with the officer and the interpreter behind the first.
      const count=size(g,8,10,12)
      const at=i=>[-3.4+(i%2)*1.3,62-Math.floor(i/2)*1.8]
      const stand=i=>i<4?[1.6+(i%2)*2.2,97.4-Math.floor(i/2)*1.8]:i<8?[4+(i%2)*2,93.6-Math.floor((i-4)/2)*1.8]:[6.6+(i%2)*1.6,90.4-Math.floor((i-8)/2)*1.8]
      const men=g.soldiers(Array.from({length:count},(_,i)=>at(i)),i=>({calm:true,speed:1.8,unit:i<4?'first':i<8?'second':'rear',
        ...i===4&&{tag:'officer',training:'officer'},path:[...upTheLane,stand(i)],exit:point(0,60),rally:point(0,125)}))
      tags.officer=men[4]
      // The one who walked away in the night went out of sight.
      if(tags.taesik?.hidden) g.remove(tags.taesik)
      const pen=g.person('taesik','man',men[4].x+1.4,men[4].d-.6,0,{seed:58,activity:'interpreter'})
      Object.assign(pen,{path:[...upTheLane,[-1.2,97.8]],speed:1.55,leaves:false,pause:0})
      g.step('wait')
    },
    describe(g){
      const {step,climb:part,pinned,ropes:left}=g.now
      const far=part>.8?'She’s nearly at the top':part>.45?'She’s halfway up':'She has the whole hill still to climb'
      if(step==='wait') return g.mark(ropeOf(left[0]).pegs,'Keep still. Let them come','Nobody has to fire. If you do, they’ll fire back')
      if(step==='call') return g.mark(point(-1.2,97.8),'Keep still. Nobody answers him',far)
      if(step==='advance'){
        const rope=ropeOf(left[0])
        if(rope && !g.at(rope.pegs,2.8)) return g.mark(rope.pegs,'Get to the second rope','They’re already in the draw')
        return g.mark(rope?rope.stone:point(0,112),rope?'Pull when the first man passes the white stone':'No more ropes. Hold them off if they see you',far)
      }
      if(step==='back'){
        const rope=ropeOf(left[0])
        if(rope && !g.at(rope.pegs,2.8)) return g.mark(rope.pegs,'Cross to the second rope',g.p.crouch>.5?'They’re watching the lane. Go while they argue':'Get down. They’re watching the lane')
        return g.mark(point(0,100),'Wait. They will try again',far)
      }
      if(step==='hold') return g.mark(point(-9.6,127.3),pinned?'They’re shooting at the slope. Make them stop':'Keep their eyes off Grandmother',pinned?'She can’t move until those rifles look somewhere else':far)
      g.mark(point(-17,150),g.shells.length || !g.now.over?'Run for the rocks':'Get under the rocks','')
    },
    action(g){
      const {step,ropes:left}=g.now
      // The line at the top tells him to wait until they come. So does this.
      if(!left.length || step!=='advance' || !g.at(ropeOf(left[0]).pegs,2.8)) return
      return {title:ropeOf(left[0]).title,pull:left[0]}
    },
    use(g,{pull}){
      const {now}=g
      now.ropes.shift()
      g.build(pull)
      g.crash(g.things[pull],pull==='pine'?1.7:1.2)
      const rope=ropeOf(pull)
      const men=this.coming(g)
      const lead=Math.max(-Infinity,...men.map(a=>a.d))
      const falls=now.step==='advance' && lead>=rope.stone.d-.3 && lead<=rope.until
      if(falls) return this.stopped(g,men)
      // Too soon, or too late. They look at it and walk round it.
      if(now.step==='advance'){
        for(const a of men) a.pause=g.clock+4+Math.random()
        if(lead<rope.stone.d) g.shout('soon')
      }
      g.checkpoint()
    },
    coming:g=>g.unit(g.now.round===1?'first':'second').filter(a=>a.calm && a.tag!=='officer'),
    // Four men walk into the draw to see who isn't answering.
    forward(g){
      const {now}=g
      now.round++
      g.talk(now.round>1?'again4':'forward')
      for(const [i,a] of this.coming(g).entries())
        Object.assign(a,{path:[[1.4,103],[now.round>1?5.6:.6,109.6],[.4,116],[0,125.4]].map(([x,d])=>[x+(i%2)*1.1-.5,d]),speed:now.round>1?1.45:1.12,pause:g.clock+1.6+Math.floor(i/2)*1.5+(i%2)*.4})
      g.step('advance')
      g.checkpoint()
    },
    stopped(g,men){
      g.shout('felled')
      men.sort((a,b)=>b.d-a.d)
      for(const [i,a] of men.entries()) Object.assign(a,{stun:i?0:1.6,pause:0,speed:4.1,path:[[1.4+i*.5,103],[1+i*1.3,95-(i%2)*1.6]]})
      g.step('back')
      g.checkpoint()
    },
    alarmed(g){this.spring(g)},
    spring(g){
      const {now}=g
      if(now.sprung || now.step==='pull') return
      Object.assign(now,{sprung:g.clock,waiting:false})
      // Men who find their own dead on the way don't stop to ask.
      const found=g.shots===(now.shots??g.shots) && g.people.some(b=>b.side<0 && !b.hp && g.hostile.some(a=>distance(a,b)<8))
      if(g.shots===(now.shots??g.shots)) g.shout(found?'bodies':'trapped')
      else g.queue.length=0
      g.volleyUntil=g.clock+2.2
      for(const a of g.hostile) Object.assign(a,{path:null,pause:0,rally:point(0,122)})
      const {taesik}=g.tags
      if(taesik) g.sendOff('taesik',[[5,93],[7.4,88],[7.4,84],[0,78],[0,66]],{speed:4.4,leaves:true})
      const up=g.tags[carrier(g)]
      for(const a of [up,g.tags.dol,g.tags.deokJae]) if(a) a.speed=.42
      g.step('hold')
      g.checkpoint()
    },
    burst(g,s){
      const {chilBok,giTae,sunDal,mentor}=g.tags
      const hurt=(a,props)=>Object.assign(a,{wound:1,vital:true,hp:Math.max(40,a.hp),downed:false,...props})
      if(s.who==='chilBok' && chilBok?.hp){
        hurt(chilBok,{activity:'blind'})
        g.talk('lights')
      }else if(s.who==='giTae' && giTae?.hp){
        hurt(giTae,{leg:true})
        g.bear('lookout','giTae')
      }else if(s.who==='mentor' && mentor?.hp){
        hurt(mentor)
        g.log.hand=true
        if(sunDal?.hp) hurt(sunDal)
        g.talk('hand')
      }
    },
    update(g){
      const {now,p,tags,clock,log}=g
      const enemies=g.hostile
      // Up the hill behind them, at an old woman's pace.
      const lead=tags[tags.grandmother.borne]??tags.grandmother
      if(now.step!=='pull') now.climb=Math.max(now.climb,progress(slope,lead,now.climb*climb).at/climb)
      if(now.climb>.76 && now.step==='hold' && !g.queue.length && g.once('nearly')) g.talk('nearly')
      if(now.climb>.5 && !g.queue.length && ['hold','back'].includes(now.step) && g.once('halfway')) g.talk('halfway')
      if(now.step==='wait'){
        now.shots??=g.shots
        if([...g.unit('first'),...g.unit('second')].every(a=>!a.path?.length) && !g.queue.length){
          g.step('call')
          const {sign,scuffed}=g.log
          g.talk(!sign || scuffed?'callNobody':sign==='jun'?'callJun':'callLee','callA')
        }
      }else if(now.step==='call'){
        if(g.queue.length) now.quietAt=clock
        else if(clock-(now.quietAt??clock)>2.6){
          now.quietAt=clock
          const next=['callB','callC'].find(key=>!now.did.includes(key))
          if(next && g.once(next)) g.talk(next)
          else this.forward(g)
        }
      }else if(now.step==='advance'){
        const front=Math.max(-Infinity,...this.coming(g).map(a=>a.d))
        if(front>122.6) g.alarm(p,70)
        if(now.climb>.94) this.pull(g)
      }else if(now.step==='back'){
        // The officer wants a number, and there is one man who can give it.
        if(now.round>1 && g.since>5 && !g.queue.length && g.once('noRope')) g.talk('noRope')
        if(now.round>1 && g.since>11 && !g.queue.length && g.once('howMany')) g.talk('howMany')
        // Their officer talks for as long as it takes to crawl over a lane.
        const rope=ropeOf(now.ropes[0]),ready=!rope || g.at(rope.pegs,2.8)
        if(rope && !ready && g.since>1.5 && !g.queue.length && g.once('cross')) g.talk('cross')
        // Once he has asked his question, nobody sits and waits for the last few steps of it.
        if(now.climb>.94 || now.climb>.78 && now.did.includes('howMany') && !g.queue.length) this.pull(g)
        else if(now.round<2 && g.since>(ready?9:27) && this.coming(g).every(a=>!a.path?.length)) this.forward(g)
      }else if(now.step==='hold') this.holding(g,lead,enemies)
      else{
        // Shells walk up the slope behind them. Each lands where somebody was.
        if(now.falls<4 && clock>now.shellAt){
          const who=['chilBok','giTae','mentor'][now.falls]
          const a=tags[who]?.hp?tags[who]:p
          g.shell(who?point(a.x+2.4,a.d-1.2):p,who?.4:1.6)
          g.shells.at(-1).who=who
          now.falls++
          now.shellAt=clock+3.6
        }
        now.over=now.falls>3 && clock>now.shellAt
        if(p.d>142 && p.x<-8 && g.once('gone')) g.breakOff(enemies,[0,66])
        if(g.at([-17,150],7) && now.over && !g.queue.length) g.next()
      }
    },
    holding(g,lead,enemies){
      const {now,p,tags,clock}=g
      const t=clock-now.sprung
      const climbers=[tags.grandmother,lead,tags.dol,tags.deokJae].filter(a=>a && !a.hidden)
      // Anyone with a clear shot at the slope and a steady hand stops them.
      const watching=enemies.filter(a=>!a.calm && !(a.mind?.pressure>.3) && distance(a,lead)<44 && g.field.visible(a,lead,1.5,1.1)).length
      now.sight=watching>size(g,2,1,1)?(now.sight||0)+.0167:Math.max(0,(now.sight||0)-.03)
      now.pinned=now.sight>.5 && !(clock<now.freeUntil)
      // She doesn't lie there for ever. Somebody else draws their fire.
      if(now.pinned) now.pinnedAt??=clock
      else now.pinnedAt=null
      if(now.pinned && clock-now.pinnedAt>size(g,8,12,17)){
        now.freeUntil=clock+10
        g.coverFire(7)
        g.shout('draw')
      }
      for(const a of climbers){
        a.pinned=now.pinned
        if(now.pinned) a.duckUntil=clock+.6
      }
      // The gun ranges on whoever has been standing still.
      if(t>11 && !(now.shellAt>clock)){
        now.shellAt=clock+size(g,26,16,11)+Math.random()*4
        g.shell(p,g.once('gun')?6:2.6)
        g.shout('shell')
      }
      if(t>24 && g.once('round')){
        const east=now.east=p.x>1
        const spots=(east?[[21,99],[22.4,97],[20,95.6],[21.6,94],[23,93]]:[[-25,96],[-23.6,94],[-26,92.6],[-24.4,91],[-26.6,90]]).slice(0,size(g,3,4,5))
        g.soldiers(spots,i=>({unit:'round',path:east?[[21,106],[20.6,119+i],[17,127+i]]:[[-24.6,108],[-22.6,119-i],[-18.6,127-i]],speed:3,rally:point(p.x,p.d+3),exit:east?point(21,88):point(-24,84)}))
        now.shoutAt=clock+4.5
        g.checkpoint()
      }
      if(now.shoutAt<clock && g.once('called')) g.shout(now.east?'aroundEast':'aroundWest')
      for(const a of g.unit('round')) if(a.path && distance(a,p)<30 && g.field.visible(a,p,1.5,1.2)) a.path=null
      this.haeSu(g,t)
      if(now.climb>.94 || climbers.every(a=>a.borne || !a.path?.length)) this.pull(g)
    },
    // The earth is thin where he lies, unless somebody did something about it.
    haeSu(g,t){
      const {haeSu}=g.tags
      if(!haeSu?.hp || t<34 || g.log.jobs.includes('bank') || g.now.did.includes('haeSu')) return
      const shooter=g.hostile.find(a=>!a.calm && !a.path?.length && distance(a,haeSu)<40 && g.field.visible(a,haeSu,1.5,1.1))
      if(!shooter) return
      Object.assign(haeSu,{vital:false,downed:false})
      g.strikeDown(shooter,haeSu,200)
      g.lose('haeSu')
      g.shout('haeSu')
    },
    pull(g){
      const {tags,now}=g
      const quiet=!now.sprung && g.shots===(now.shots??g.shots)
      if(quiet) g.deeds.add('heldFire')
      g.step('pull')
      Object.assign(now,{climb:1,falls:0,shellAt:g.clock+5.5,waiting:quiet})
      g.shells.length=0
      g.shout(quiet?'overQuiet':'over')
      const up=slope.slice(1,3)
      for(const [i,tag] of ['chilBok','haeSu','giTae','sunDal','lookout','namIl','mentor','lee','rifle0','rifle1','rifle2'].entries()){
        const a=tags[tag]
        if(!a?.hp || a.bears) continue
        if(a.downed) g.revive(a,60)
        g.sendOff(tag,[...up.map(([x,d])=>[x+(i%3)*.8,d]),rocks[tag]],{speed:tag==='lee'||tag==='mentor'?3.1:2.4,pause:g.clock+(tag==='lee'?5:Math.floor(i/2)*1.6)})
      }
      for(const tag of ['grandmother','manSu','dol','deokJae',carrier(g)]) if(tags[tag]){
        Object.assign(tags[tag],{pinned:false,speed:1.8})
        if(!tags[tag].borne) place(tags[tag],...rocks[tag])
      }
      if(!quiet) g.coverFire(7)
      if(g.once('barrage')) g.talk('barrage')
      g.checkpoint()
    }
  },
  {
    id:'overhang',start:[-15.6,147,.2],quiet:true,light:'rainy',rain:.55,
    arrange(g){
      Object.assign(g.log,{pot:'sunDal',jacket:'boy',hand:true,lost:['haeSu']})
      g.company(-17,151)
      elders(g,-21.6,152.6)
    },
    enter(g){
      const {tags,log}=g
      for(const a of g.hostile) g.breakOff([a],[0,66])
      if(tags.taesik) g.remove(tags.taesik)
      g.shells.length=0
      log.hand=true
      for(const tag of ['lookout','manSu','sunDal','deokJae']) if(tags[tag]?.bears) g.unbear(tag)
      for(const [tag,[x,d]] of Object.entries(rocks)) if(tags[tag]?.hp) Object.assign(tags[tag],{dest:g.field.nearest(x,d),path:null,guardPoint:null,pinned:false,downed:false,speed:2.4})
      Object.assign(tags.giTae,{wound:1,vital:true,hp:60})
      Object.assign(tags.sunDal,{wound:1})
      Object.assign(tags.chilBok,{wound:1,activity:'blind'})
      g.step('count')
    },
    describe(g){
      const {step}=g.now
      if(step==='choose') g.mark(g.tags.giTae,'Bandage Gi-tae’s leg or Sun-dal’s arm','There is only one bandage left')
      else if(step==='eyes') g.mark(g.tags.chilBok,'Cover Chil-bok’s eyes')
      else g.mark(g.tags.mentor,step==='book'?this.home(g)?'Write Hae-su’s name in the book':'Write down Hae-su’s name':'')
    },
    home:g=>!!g.tags.haeSu?.hp,
    ways(g){
      if(g.now.step==='choose') return [['giTae','Gi-tae’s leg'],['sunDal','Sun-dal’s arm']].map(([tag,label])=>({x:g.tags[tag].x,d:g.tags[tag].d,y:.7,label}))
    },
    action(g){
      const {step}=g.now,{tags}=g
      if(g.queue.length && step!=='eyes') return
      if(step==='choose') for(const [tag,title] of [['giTae','Bandage Gi-tae’s leg'],['sunDal','Bandage Sun-dal’s arm']])
        if(g.beside(tags[tag],2.1)) return {title,time:3.2,patient:tag,dress:tag}
      if(step==='eyes' && g.beside(tags.chilBok,2.2)) return {title:'Tie your scarf over his eyes',time:2.8,patient:'chilBok',eyes:true}
      if(step==='book' && g.beside(tags.mentor,2.6)) return {title:'Take the book',book:true}
    },
    use(g,{dress,eyes,book}){
      if(dress){
        g.log.dressed=dress
        g.deeds.add(dress==='giTae'?'legBound':'armBound')
        Object.assign(g.tags[dress],{bandaged:true})
        g.talk(dress==='giTae'?'dressedGiTae':'dressedSunDal')
        g.step('eyes')
        g.checkpoint()
      }else if(eyes){
        Object.assign(g.tags.chilBok,{bandaged:true})
        g.log.eyes=true
        g.step('call')
      }else if(book) this.open(g)
    },
    open(g){
      g.step('writing')
      g.write(writeName('haeSu'),()=>{
        g.log.written=['haeSu']
        g.step('taught')
        g.talk(...this.home(g)?['long']:[],'taught')
      })
    },
    restore(g){if(g.now.step==='writing') g.step('book')},
    update(g){
      const {now,tags}=g
      for(const tag of ['giTae','chilBok','sunDal']) if(tags[tag] && !tags[tag].dest) tags[tag].seated=true
      if(g.queue.length) return
      if(now.step==='count'){
        if(g.age<2.2) return
        if(g.once('short')){
          const riflemen=newlyLost(g).length>0
          return g.talk(this.home(g)?riflemen?'countThem':'allHere':'short',...riflemen?['riflemen']:[])
        }
        g.talk('oneRoll')
        g.step('choose')
      }else if(now.step==='eyes'){
        if(distance(tags.chilBok,g.p)<4 && g.once('candles')) g.talk('candles')
      }else if(now.step==='call'){
        if(g.once('yourHand')) return g.talk(this.home(g)?'notYet':'yourHand')
        g.step('book')
      }else if(now.step==='taught'){
        if(g.once('onward')) return g.talk('onward')
        g.next()
      }
    }
  }
]
