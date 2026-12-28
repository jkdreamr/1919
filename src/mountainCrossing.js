import {bearing,distance,point} from './field.js'
import {mindOf} from './fighters.js'
import {emplace,relieve} from './machineGun.js'
import {march} from './march.js'
import {elders,villagers} from './mountainHollow.js'
import {onward,rake} from './mountainNarrows.js'
import {muster,standing} from './riflemen.js'
import {called} from './squadNames.js'

// Along the crest with the column on the valley road below, both of them on
// the way to the only bridge. Then everybody has to get over it.
const crest=[[-17,150],[-22,157],[-25.6,168],[-27.4,182],[-25.6,195],[-22,205],[-13,214],[-4.6,218.6]]
const road=[[21,104],[22,118],[20,134],[14,152],[11,172],[12.6,190]]
// The column halts where the rock hides it from the bridge. From there it
// comes on in turns, as many at a time as its officer can spare.
const halts={road:4,tail:3}
// Behind the bend, where nobody sees them from the rocks the walk begins at.
const waiting=[[-13.2,219.4],[-14.6,217.8],[-13.4,217],[-14.4,220.2],[-13.2,221.8],[-14.4,222.6]]
const over=[[9,222],[18,224.6],[22,226],[38.6,226],[41.2,234],[41,244]]
const perch=point(14.4,206.8)
const size=(g,story,resistance,veteran)=>({story,veteran}[g.difficulty]??resistance)
// The riflemen lie down with the others first. Then they hold the road.
const behind=[[-5.8,216],[-2.4,215.9],[-7.2,216.4]]
const roadside=[[16.4,218.8],[8.2,217.9],[13.2,221.9]]
// Behind the earth on the far side, out of everybody's way.
export const farbank=[[39.2,221.5],[41,221.4],[42.6,222]]
const lamed=g=>g.log.dressed!=='giTae'

const halt=i=>{
  const way=road.slice(0,halts[i<6?'road':'tail'])
  return way.map(([x,d],n)=>[x+(i%2)*1.3-.6,d-(n===way.length-1?Math.floor((i%6)/2)*1.7:0)])
}
// The next few men of the column, at a run: up the road, or round by the old
// terraces, where they come out beside the families.
const terraces=[[4,166],[-2,180],[-4,194],[-1,205]]
// The road takes only so many at once. The others come up as it empties.
const most=g=>size(g,6,11,14)
const awake=g=>g.hostile.filter(a=>!a.calm && !a.retreating).length
function release(g,unit,n,round=false,late=false){
  const all=g.people.filter(a=>a.held && a.unit===unit && a.side<0 && a.hp).sort((a,b)=>b.d-a.d).slice(0,n)
  const men=all.slice(0,Math.max(0,most(g)-awake(g)))
  if(!late && men.length<all.length) (g.now.behind??=[]).push([unit,all.length-men.length,round])
  for(const [i,a] of men.entries()) Object.assign(a,{held:false,grenades:i%3===1?1:0,waits:false,waitFor:false,calm:false,speed:3.3,cooldown:2.5,pause:g.clock+i*.8,
    rally:round?point(5+i,217):point(unit==='tail'?14:18,216),path:round?terraces.map(([x,d])=>g.field.nearest(x+i*.9,d-i)).map(({x,d})=>[x,d]):[...road.filter(([,d])=>d>a.d+2),[13.4,198]]})
  return late?men.length:all.length
}
function comeUp(g){
  const next=g.now.behind?.[0]
  if(!next || awake(g)>most(g)-2) return
  const n=release(g,...next,true)
  next[1]-=n
  if(!n || next[1]<=0) g.now.behind.shift()
}
// Three timbers wedged across the deck. Rounds and hands both count.
const beams=g=>g.things.timbers.state==='whole'?Math.ceil(g.things.timbers.hp/3):0
const byGate=(a,r)=>Math.abs(a.d-226)<2.9 && Math.abs(a.x-30)<r

// Nobody runs on up a road that is being shot at. He gets down, answers, and
// comes on from one bit of cover to the next, until they are at the wall.
const closer=i=>[[13,196],[14+i%2,203],[16.4-i%3,210],[18-(i%3)*2.4,215.4]],below=i=>[[-1,200],[2+i%2,206],[5+i%3,211.4]]
function deploy(g){
  const men=g.hostile.filter(a=>!a.held && !a.gun && !a.perch && !a.retreating && !a.calm && ['road','tail','rear'].includes(a.unit))
  onward(g,men.filter(a=>a.x>=8 || a.d<164),closer,a=>a.d>213,{range:22,rest:3})
  onward(g,men.filter(a=>a.x<8 && a.d>=164),below,a=>a.d>210,{range:22,rest:3})
}

// From a shelf above the road their machine gun looks straight along the deck.
const shelf=point(23,192.4)
const deckGun=g=>g.guns?.find(gun=>gun.id==='deck' && !gun.out && !gun.broken)
// As long as it can be fired somebody is sent to fire it.
function remanned(g){
  const {now,clock}=g,gun=g.guns?.find(gun=>gun.id==='deck')
  if(!gun || !gun.out || gun.broken || !(gun.rounds || gun.strips) || (now.relief??0)>=size(g,0,1,2)) return void(now.quietAt=null)
  if(clock<(now.quietAt??=clock)+size(g,9,9,7)) return
  const men=g.people.filter(a=>a.held && a.unit==='relief' && a.hp).sort((a,b)=>b.d-a.d).slice(0,2)
  if(men.length<2) return
  now.relief=(now.relief??0)+1
  for(const a of men) Object.assign(a,{held:false,waits:false,waitFor:false,calm:false,path:null})
  relieve(gun,men)
}
const swept=g=>{
  const gun=deckGun(g)
  return !!gun && gun.state==='up' && !!gun.men[0]?.serving
}

// Nobody drops a bridge with a friend on it.
const late=g=>['mentor','lee'].find(tag=>g.tags[tag]?.hp && g.tags[tag].x<37)
// For a rifleman who isn't on it yet they wait only so long.
const allOver=g=>!late(g) && !standing(g).some(a=>a.x<35.6 && (g.now.step!=='drop' || g.since<14 || a.x>24.5))

// Somebody who set out and is lying on the way.
const fallen=g=>['lee',...order(g)].find(tag=>g.tags[tag].downed && (tag==='lee' || g.now.sent?.includes(tag) && !g.now.crossed.includes(tag)))

function picket(g){
  const posts=[[19.6,223.4,-1.4],[20.6,228,-1.7],[26,225.4,-1.57],[34.6,226.6,-1.57]]
  posts.slice(0,size(g,3,4,4)).forEach(([x,d,yaw])=>g.spawnAt('enemy',x,d,-1,{calm:true,unit:'picket',yaw,watching:yaw,guardPoint:point(x,d),exit:point(20,190)}))
}

// The families, then the wounded, then the boy with Chil-bok by the hand.
function order(g){
  return ['v2','v4','v0','v3','v5','v1','manSu','sunDal','deokJae','haeSu','namIl','giTae','lookout','chilBok','dol'].filter(tag=>g.tags[tag]?.hp && !g.tags[tag].hidden)
}

export const crossingPhases=[
  {
    id:'ridge',start:[-17.4,150.6,-.6],light:'rainy',rain:.7,sight:.8,
    arrange(g){
      Object.assign(g.log,{lost:['haeSu'],pot:'sunDal',jacket:'boy',hand:true,dressed:'giTae'})
      g.company(-17,151)
      elders(g,-21.6,152.6)
    },
    enter(g){
      const {tags,now}=g
      now.ease=true
      for(const tag of ['giTae','sunDal','chilBok']) Object.assign(tags[tag],{seated:false,vital:true})
      villagers(g,waiting)
      for(const i of waiting.keys()) Object.assign(g.tags['v'+i],{seated:i%2>0,activity:'bundle'})
      // Whoever wasn't bandaged leans on somebody all the way.
      if(tags.manSu) g.bear('manSu','grandmother')
      // Those who have something to say on the way go ahead of him.
      march(g,crest,{lookout:[8.6,-.6],mentor:[6.8,.8],lee:[2.4,1],grandmother:[4.6,-.7],...tags.manSu&&{manSu:[4.6,-.7]},dol:[-3.2,.7],
        ...!lamed(g)&&{giTae:[-6.4,-.5]},sunDal:[-7.8,.6],chilBok:[-9.2,-.3],...tags.haeSu?.hp&&{haeSu:[-10.6,.5]},...tags.deokJae&&{deokJae:[-8.8,.6]},...tags.namIl&&{namIl:[11,.6]},
        rifle0:[10.4,-.6],rifle1:[-12,.5],rifle2:[-13.4,-.4]})
      const at=[[21.4,107],[22.8,107.4]]
      g.soldiers(Array.from({length:12},(_,i)=>[at[i%2][0],at[i%2][1]-Math.floor(i/2)*1.7]),i=>({calm:true,held:true,speed:1.36,unit:i<6?'road':'tail',
        waitFor:true,waits:true,path:halt(i),exit:point(20,120)}))
      picket(g)
      g.step(lamed(g)?'lift':'climb')
    },
    describe(g){
      const {step}=g.now
      if(step==='lift') return g.mark(g.tags.giTae,'Give Gi-tae your shoulder','He can’t put weight on that leg')
      if(step==='letter') return g.mark(g.tags.namIl,g.queue.length?'Hear what Nam-il wants':'Take Nam-il’s letter','')
      if(step==='climb') return g.markPath('Catch up with the villagers from Spring Hollow','',14,20.6)
      g.markPath('Reach the bridge before the soldiers do','',18)
    },
    action(g){
      const {step}=g.now
      if(step==='lift' && !g.queue.length && g.beside(g.tags.giTae,2.3)) return {title:'Give him your shoulder',lift:true}
      if(step==='letter' && !g.queue.length && g.beside(g.tags.namIl,2.8)) return {title:'Put his letter inside your jacket',time:1.4,letter:true}
    },
    use(g,{lift,letter}){
      if(lift){
        g.support(g.tags.giTae)
        g.step('climb')
      }else if(letter){
        g.deeds.add('letterHeld')
        g.talk('mother')
        this.away(g)
      }
    },
    // Two short, one long. He means to be heard by the men on the bridge.
    away(g){
      delete g.now.march.who.namIl
      g.sendOff('namIl',[...crest.slice(3),[2,217],[7.6,211.4]],{speed:4.4})
      g.log.lure=true
      g.step('race')
      g.checkpoint()
    },
    fired(g){
      if(g.once('fired')) g.shout('loud')
      this.hurry(g)
    },
    // Firing gives the race away. The men below stop looking about them.
    hurry(g){
      g.log.heard=true
      for(const a of g.people) if(a.held && a.side<0) Object.assign(a,{speed:2.7})
    },
    alarmed(g){
      for(const a of g.people) if(a.held && a.side<0) a.calm=true
    },
    update(g){
      const {now,p,tags}=g
      if(now.step==='climb'){
        g.chat([[4,'voice'],[11,'roof']])
        if(now.march.at>17.4 && g.once('below')){
          g.talk('twelve')
          g.step(tags.namIl?.hp?'letter':'race')
          g.checkpoint()
        }
      }else if(now.step==='letter'){
        if(g.queue.length) return
        if(g.once('ahead')){
          const {x,d}=g.field.nearest(p.x+1.6*Math.sin(p.yaw),p.d+1.6*Math.cos(p.yaw))
          delete now.march.who.namIl
          Object.assign(tags.namIl,{dest:point(x,d),speed:3})
          return g.talk('ahead')
        }
        // He can take a hint. He keeps it himself, and it rains.
        if(g.since>24) this.away(g)
      }else if(now.step==='race'){
        if(now.march.at>now.march.end-6) g.next()
      }
    },
    // Saves from when they hid from a patrol up here.
    restore(g){
      if(['count','hide'].includes(g.now.step)) g.begin('ridge')
    }
  },
  {
    id:'bridge',start:[-6,217.6,1.3],light:'rainy',rain:.9,sight:.85,
    arrange(g){
      Object.assign(g.log,{lost:['haeSu'],pot:'sunDal',jacket:'boy',hand:true,dressed:'giTae'})
      g.company(-9,217,1.4)
      elders(g,-10,218)
      Object.assign(g.tags.chilBok,{wound:1,bandaged:true,activity:'blind'})
      villagers(g,waiting)
      picket(g)
      for(let i=0;i<12;i++) g.spawnAt('enemy',...halt(i).at(-1),-1,{calm:true,held:true,waits:true,unit:i<6?'road':'tail',speed:1.4,exit:point(20,120)})
    },
    enter(g){
      const {tags,now}=g
      now.crossed=[]
      if(g.lean) g.lower({dest:g.field.nearest(-6,219.4),speed:1.4})
      if(tags.manSu?.bears) g.unbear('manSu')
      const back={grandmother:[-7.4,219.6],dol:[-6,220],chilBok:[-5.4,218.8],sunDal:[-8.6,217.4],giTae:[-6.4,217.4],lookout:[-3.4,217.2],manSu:[-9.6,218],deokJae:[-7.6,217],haeSu:[-10.4,216.8]}
      const path=point(-21,203)
      for(const [tag,[x,d]] of Object.entries(back)) if(tags[tag]?.hp){
        const a=tags[tag]
        // Whoever was left behind in the trees comes down the same path a little later.
        if(distance(a,point(x,d))>40 && !g.watched(a) && !g.watched(path)) Object.assign(a,g.field.nearest(path.x,path.d),{path:null,waypoint:null})
        g.post(tag,x,d,{guardPoint:null,speed:2.4})
      }
      g.post('mentor',-.4,216.6)
      // One of the families comes to meet them.
      g.post('v0',-2.8,219.4,{speed:2.2})
      for(const [i,a] of muster(g,behind).entries()) g.post(a.tag,...behind[i])
      // He can't see to shoot. He keeps down with the families.
      if(tags.chilBok) Object.assign(tags.chilBok,{side:0})
      Object.assign(tags.lee,{dest:null,guardPoint:null,escortSide:1})
      now.ease=false
      now.waiting=true
      // “More behind.” These are the ones behind.
      const men=size(g,3,9,11)
      g.soldiers(Array.from({length:men+size(g,0,2,4)},(_,i)=>[20.4+(i%2)*1.2,124-Math.floor(i/2)*1.7]),i=>({calm:true,held:true,waits:true,unit:i<men?'rear':'relief',training:i?undefined:'officer',exit:point(20,104)}))
      if(g.log.lure && tags.namIl?.hp){
        g.post('namIl',7.6,211.4,{guardPoint:null,speed:4})
        now.whistleAt=g.clock+7
      }
      g.step('picket')
    },
    describe(g){
      const {now,things,tags}=g,{step,frozen}=now
      const men=g.unit('picket').length
      // Said when somebody has got there, and not all the time.
      const across=g.clock<(now.countedAt??-9)+3?now.crossed.length+' of '+now.total+' across':''
      if(step==='picket') return g.mark(point(20,225),men>1?'Clear the bridge for the villagers. '+men+' soldiers hold it':'Clear the bridge for the villagers. One soldier is left',g.unit('picket').some(a=>a.calm)?now.lured?'Nam-il has drawn two of them off':'They haven’t seen you':'')
      if(step==='timbers'){
        const n=beams(g)
        return g.mark(point(29,226),n>1?'Clear the timbers off the bridge. '+n+' left':'One more timber. This one takes two','Pull them out, or cover Dong-wook while he does')
      }
      if(step==='cross' && swept(g)) return g.mark(deckGun(g),'Stop the machine gun','Nobody can cross under it')
      const hurt=(step==='cross'||step==='shield') && !now.shooter && fallen(g)
      if(hurt) return g.mark(tags[hurt],'Get '+tags[hurt].name+(tags[hurt].x>25.5?' over the bridge':' to the bridge'),'Get over there, or cover Seong-ho while he goes')
      if(step==='cross') return g.mark(frozen?tags.dol:point(23.4,221.8),frozen?'Fetch Chan. He has stopped on the bridge':'Hold the road until everyone is over',across)
      if(step==='shield') return g.mark(g.now.shooter && tags.marksman?.hp?tags.marksman:tags.lee,g.now.shooter?'Stop the man on the rock':'Hold on until they’re over',across)
      if(step==='last' && swept(g) && g.p.x<27) return g.mark(deckGun(g),'Stop the machine gun','Then run')
      if(step==='last') return g.mark(point(41.2,230),'They’re over. Cross the bridge yourself')
      if(things.gap.state!=='whole') return g.mark(point(39.8,226.6),'Drop the bridge behind you',allOver(g)?'':'Not yet. '+(late(g)==='lee'?'Dong-wook is':late(g)?'Seong-ho is':'Our own men are')+' still on it')
      g.mark(point(41,243.4),'Go after them')
    },
    action(g){
      const {step}=g.now,{timbers,gap}=g.things
      if((step==='picket'||step==='timbers') && timbers.state==='whole' && byGate(g.p,3.4)) return beams(g)>1?{title:'Heave it over the side',time:2.4,timber:true}:{title:'Pull with Dong-wook',time:3.2,hands:'pull',timber:true,both:true}
      if(step==='drop' && gap.state!=='whole' && allOver(g) && g.at([39.8,226.6],2.6)) return {title:'Knock out the wedge',time:2,wedge:true}
    },
    working(g,part,{both}){
      if(both && part>.05 && g.once('onThree')) g.talk('onThree')
    },
    // They have seen what he is doing, and come over the planks at a run.
    storm(g){
      g.soldiers(Array.from({length:size(g,3,5,7)},(_,i)=>[16.6+(i%2)*1.4,205-Math.floor(i/2)*1.6]),i=>({unit:'storm',grenades:i<2?1:0,speed:4.3+(i%3)*.2,pause:g.clock+i*.5,rally:point(39,227),exit:point(20,190),
        path:[[20,219],[22.4,226],[30,225.4+(i%3)*.6],[36.6,225.4+(i%3)*.6]]}))
    },
    use(g,{timber,wedge}){
      if(timber) this.heave(g)
      if(wedge){
        g.build('gap')
        g.crash(g.things.gap,.5)
        g.log.bridge='down'
        for(const a of g.people) if(a.side<0 && a.hp && Math.abs(a.x-30)<5 && Math.abs(a.d-226)<3){
          // Nobody comes back up out of that water.
          Object.assign(a,{vital:false,downed:false})
          g.damage(a,200,{x:a.x,d:a.d,y:.6},g.p)
          g.emit('impact-water',point(a.x,a.d))
        }
        // Whoever is over already can't go back. He fights where he is.
        for(const a of g.hostile) if(a.x<34) Object.assign(a,{path:null,guardPoint:g.field.nearest(Math.min(a.x,17+Math.random()*4),219+Math.random()*3)})
        g.now.dropped=g.clock
        g.talk('flood')
        g.checkpoint()
      }
    },
    alarmed(g){
      g.now.waiting=false
      for(const a of g.people) if(a.held && a.side<0) a.calm=true
      // The first few set off at the first shot.
      if(g.now.step==='picket') g.now.vanguardAt??=g.clock+1.5
    },
    heave(g){
      const {timbers}=g.things
      timbers.hp=(beams(g)-1)*3
      g.emit('impact-wood',timbers)
      if(!timbers.hp) g.build('timbers','broken')
    },
    // Dong-wook pulls whether anybody helps him or not. It goes quicker when
    // nobody is shooting at him, and quicker still with four hands.
    clearing(g){
      const {now,tags,clock,p}=g,{lee}=tags,left=beams(g)
      if(now.left!==left){
        if(now.left) (g.log.beams??=[]).push(clock)
        now.left=left
        now.tugged=0
        now.leftAt=clock
        if(left===2) g.shout('oneGone')
        g.checkpoint()
      }
      // Nobody fired and still the bridge is empty. Somebody comes to see.
      if(now.vanguardAt===undefined) now.vanguardAt=clock+4
      if(now.vanguardAt!==null && clock>now.vanguardAt){
        now.vanguardAt=null
        release(g,'road',size(g,2,3,4))
        now.seenAt=clock+6
      }
      if(now.seenAt && clock>now.seenAt && (!g.queue.length || clock>now.seenAt+3)){
        now.seenAt=null
        g.shout('vanguard')
      }
      const spot=point(28.7,p.d>226 && byGate(p,3.4)?224.9:227.1)
      if(!byGate(lee,2.4)) Object.assign(lee,{dest:g.field.nearest(spot.x,spot.d),guardPoint:null,path:null,speed:3.6})
      else{
        lee.dest=null
        lee.guardPoint=point(lee.x,lee.d)
        const hot=g.hostile.some(a=>!a.calm && a.shotAt>clock-1.6 && distance(a,lee)<45)
        now.tugged+=clock-(now.tugAt??clock)<.5?(clock-(now.tugAt??clock))*(hot?.45:1):0
        lee.look=point(31,226)
        // The last one is jammed. He shouts for a second pair of hands first.
        if(left===1 && !byGate(p,3.4) && clock-now.leftAt>4 && !g.queue.length && g.once('twoMen')) g.talk('twoMen')
        if(now.tugged>(left===1?21:11)) this.heave(g)
      }
      now.tugAt=clock
    },
    // Nobody is left lying on the road. Seong-ho goes back for whoever it is,
    // unless the player is quicker, and then they carry on across.
    fetch(g){
      const {now,tags,clock}=g,{mentor}=tags,tag=fallen(g),a=tags[tag]
      if(a){
        now.fell??=clock
        const near=mentor?.hp && !mentor.downed && distance(mentor,a)<2
        if(near || clock-now.fell>22) g.revive(a,60)
        else if(clock-now.fell>4 && mentor?.hp && !mentor.downed) Object.assign(mentor,{guardPoint:null,path:null,command:null,dest:point(a.x,a.d),speed:4})
      }else if(now.fell){
        now.fell=null
        if(mentor?.hp && !mentor.downed) Object.assign(mentor,{dest:null,guardPoint:g.field.nearest(23.4,224.4)})
      }
      for(const tag of now.sent??[]){
        const b=tags[tag]
        if(b?.hp && !b.downed && !b.borne && !b.path && !b.pinned && !b.hidden && !now.crossed.includes(tag)) g.sendOff(tag,over.filter(([x])=>x>b.x+1),{speed:2})
      }
    },
    // Three of them carry it up the road while the others are shooting. Whoever
    // is on the planks runs, and whoever isn't yet gets down and waits.
    sweep(g){
      const {now,tags,clock}=g,gun=deckGun(g)
      if(!gun || !swept(g)) return false
      if(g.once('swept')) now.sweptAt=clock
      // The whole deck, until Dong-wook lies on it. Then it keeps to the near end.
      const all=now.step==='cross',at=all?point(31+4*Math.sin(clock*.9),226):point(23.6+3*Math.sin(clock*.7),226)
      if(all && (clock-now.sweptAt)%8<5) gun.focus={...at,y:.9}
      else rake(gun,at)
      for(const tag of now.sent??[]){
        const a=tags[tag]
        if(a?.hp && a.path && a.x>16 && a.x<26.4) Object.assign(a,{pause:clock+.4+Math.random(),duckUntil:clock+.6})
      }
      // Belts are heavy, and they came a long way with these.
      if(!gun.rounds && !gun.strips && !gun.feeding) gun.out=true
      return true
    },
    // Where the next person in the file has got to.
    file(g){
      const {now,tags,clock,p}=g
      this.fetch(g)
      const waits=this.sweep(g)
      for(const tag of order(g)){
        const a=tags[tag]
        if(now.crossed.includes(tag)){
          // Whoever is over stays over, however loud it gets behind them.
          if(a.side>0 && !a.path && !a.guardPoint) a.guardPoint=point(a.x,a.d)
          continue
        }
        if(!now.sent?.includes(tag)){
          const last=now.sentAt??-Infinity
          const wait=tag==='dol'?.2:3
          if(waits || clock-last<wait) break
          ;(now.sent??=[]).push(tag)
          now.sentAt=clock
          if(tag==='manSu' && tags.grandmother?.hp) g.bear('manSu','grandmother')
          if(tag==='lookout' && tags.giTae?.hp && lamed(g) && !tags.giTae.borne) g.bear('lookout','giTae')
          g.sendOff(tag,over.map(([x,d],i)=>[x+(i===5?(now.sent.length%4)*1.1-1.6:0),d+(i===5?(now.sent.length%3)*1.1:0)]),
            {speed:tag==='dol'||tag==='chilBok'?1.75:a.role==='child'?2.1:tag==='manSu'||tag==='lookout'?2.1:2.5,watch:false})
          if(tag==='chilBok' && !tags.manSu) g.sendOff('grandmother',over,{speed:1.7})
          break
        }
        if(a.x>38.2){
          now.crossed.push(tag)
          now.countedAt=clock
          const n=now.crossed.length
          if(!g.queue.length && n===3) g.talk('tallyA')
          if(n===5 || n===9) g.checkpoint()
        }
      }
    },
    update(g){
      const {now,p,tags,things,clock}=g
      const {lee,dol,chilBok,mentor}=tags
      const enemies=g.hostile
      // Nobody gives himself up to people who are running away.
      for(const a of g.people) if(a.side<0 && a.hp) mindOf(a).stands=true
      if(now.step==='picket'){
        if(g.age>1.4 && g.once('stuck')) g.talk('stuck')
        if(now.whistleAt<clock && g.unit('picket').every(a=>a.calm)){
          // A bird that can't whistle, somewhere down by the old terraces.
          if(g.once('whistled')){
            now.lured=true
            g.emit('namil',tags.namIl)
            if(!g.queue.length) g.talk('lure')
            const two=g.unit('picket').slice(0,2)
            for(const [i,a] of two.entries()) Object.assign(a,{path:[[17+i,218],[14+i,211.6-i]],waitFor:true,guardPoint:null,speed:1.35,watching:null})
            g.sendOff('namIl',[[2,217.4],[-3,218.6],[-8.6,217]],{speed:4.2,pause:clock+6})
          }
        }
        if(!g.unit('picket').some(a=>!a.retreating && !(a.calm && a.waitFor))){
          now.waiting=false
          g.step('timbers')
          if(things.timbers.state==='whole') g.shout('boards')
          for(const a of standing(g)) g.post(a.tag,...roadside[a.tag.at(-1)])
          g.checkpoint()
        }
      }
      if(now.step!=='picket'){
        deploy(g)
        // Wet hands, wet cartridges, and three nights without sleep.
        now.drill=size(g,1.6,2.8,3.2)
      }
      if(now.step==='timbers') this.clearing(g)
      if(now.step==='timbers' && things.timbers.state!=='whole'){
        now.total=order(g).length
        g.shout('open')
        g.post('mentor',20.2,222.6)
        Object.assign(lee,{guardPoint:null,dest:null,look:null})
        g.step('cross')
        g.checkpoint()
      }
      if(['cross','shield','last'].includes(now.step)){
        comeUp(g)
        if(now.step==='cross') remanned(g)
        if(now.step==='cross' && g.once('column')){
          // The rest of them close up behind the ones who go.
          for(const [units,to] of [[['tail'],152],[['rear','relief'],134]]) for(const [i,a] of g.people.filter(a=>a.held && units.includes(a.unit) && a.hp).entries())
            Object.assign(a,{path:[...road.filter(([,d])=>d>a.d+2 && d<to-1),[road.find(([,d])=>d===to)[0]+(i%2)*1.3-.6,to-Math.floor(i/2)*1.7]],speed:3.2,pause:clock+.4*i})
          release(g,'road',size(g,2,3,4))
          const crew=g.people.filter(a=>a.held && a.unit==='tail' && a.side<0 && a.hp).sort((a,b)=>b.d-a.d).slice(0,size(g,2,3,3))
          for(const a of crew) Object.assign(a,{held:false,waits:false,waitFor:false,calm:false,path:null})
          if(crew.length>1) emplace(g,{id:'deck',...shelf,yaw:bearing(shelf,point(31,226)),arc:.6,crew,strips:size(g,2,3,4)})
          now.roadAt=clock+5
        }
        // The second party comes from two sides at once.
        if(now.sent?.length>2 && g.once('second') && release(g,'tail',3,true)){
          now.secondAt=clock+5
          release(g,'rear',size(g,1,3,4))
        }
        // The blind man and the boy go last, but they start early. They wait
        // behind the last rock before the road.
        if(now.sent?.length>4 && g.once('lastRock')) for(const [a,x] of [[dol,13.4],[chilBok,12.2]]) if(a?.hp) g.sendOff(a.tag,[[4,222],[x,222.4]],{speed:2})
        if(now.sent?.length>6 && g.once('third')) release(g,'rear',9)
        if(clock>now.roadAt && !g.queue.length){
          now.roadAt=null
          g.shout('road')
        }
        if(clock>now.secondAt && !g.queue.length){
          now.secondAt=null
          g.shout('again')
        }
        // A pot makes a big target.
        const {sunDal}=tags
        if(sunDal?.hp && g.log.pot==='sunDal' && now.sent?.includes('sunDal') && sunDal.x>25 && sunDal.x<36 && g.hostile.some(a=>!a.calm && distance(a,sunDal)<60) && g.once('pot')){
          g.emit('impact-metal',sunDal)
          g.log.holed=true
        }
        this.file(g)
      }
      // The boy has Chil-bok by the hand. Halfway, he looks down.
      if(now.step==='cross' && dol.x>28.6 && dol.path){
        now.frozen=true
        for(const a of [dol,chilBok]) if(a?.hp) Object.assign(a,{pinned:true,staged:true,duckUntil:clock+1})
        if(g.once('frozen')){
          g.queue.length=0
          g.talk('frozen','run')
          // He comes up in front of Jun-seo to say it, and then he is gone.
          const way=bearing(p,dol)
          Object.assign(lee,{command:null,guardPoint:null,dest:g.field.nearest(p.x+2.4*Math.sin(way),p.d+2.4*Math.cos(way)),speed:4.6})
        }
        if(/동욱아|누룽지/.test(g.queue[0]??'') || !g.queue.length) now.go=true
        if(now.go && !now.ran){
          now.ran=clock
          g.sendOff('lee',[...lee.x<20?[[21,226]]:[],[dol.x-1,226.2]],{speed:5.4})
        }
        if(now.ran && (lee.x>dol.x-2.4 && Math.abs(lee.d-226)<3 && !g.queue.length || clock-now.ran>9)) this.shield(g)
      }
      if(now.step==='shield') this.shielding(g)
      if(now.step==='last'){
        if(g.once('last')){
          g.talk('last')
          if(mentor?.hp){
            if(mentor.downed) g.revive(mentor,60)
            g.sendOff('mentor',[[24,226],[39.4,226],[41,233],[40.4,243]],{speed:4.4})
          }
          for(const [i,a] of standing(g).entries()){
            if(a.downed) g.revive(a,60)
            g.sendOff(a.tag,[[22,226],[38.8,226]],{speed:3.8,pause:clock+i*.7})
          }
        }
        if(p.x>37.6 && p.d>222){
          g.shout('wedge')
          g.step('drop')
          this.storm(g)
        }
      }
      // Whoever is hit on the last few steps is pulled up and pushed on, and so
      // is whoever has stopped on the bridge.
      if(['last','drop'].includes(now.step)) for(const a of [lee,mentor,...standing(g)]) if(a?.hp && a.x<38.2){
        // Nobody holds the whole company up for long, whatever he has caught on.
        const stuck=now.step==='drop' && g.since>20 && !(a.nudged>clock-8)
        if(a.downed?clock-(a.downedAt??0)<3:now.step==='last' || a.path?.length && !stuck || g.since<3) continue
        if(stuck) Object.assign(a,{nudged:clock,spent:false,mending:0,stun:0,waypoint:null})
        if(a.downed) g.revive(a,60)
        g.sendOff(a.tag,over.filter(([x,d])=>x>a.x+1 || d>a.d+3 && d>230),{speed:3})
      }
      if(now.step==='drop'){
        this.sweep(g)
        for(const [i,a] of standing(g).entries()) if(a.x>34 && !a.path && !a.guardPoint) g.post(a.tag,...farbank[i])
        if(now.dropped && clock-now.dropped>9 || p.d>238) g.breakOff(enemies.filter(a=>a.x<34),[18,190])
        if(now.dropped && g.at([41,243],5)) g.next()
      }
    },
    // One of the column gets up on a rock where he can see along the deck.
    shield(g){
      const {now,tags,clock}=g,{lee,dol,chilBok}=tags
      release(g,'tail',size(g,1,2,3))
      let a=g.hostile.filter(a=>a.unit!=='picket' && !a.held).sort((a,b)=>distance(a,perch)-distance(b,perch))[0]
      a??=g.soldiers([[13,196]],{unit:'road',exit:point(18,190)})[0]
      now.shooter=true
      Object.assign(a,{tag:'marksman',perch:true,path:null,calm:false,guardPoint:point(a.x,a.d),dest:null})
      tags.marksman=a
      g.shout('rock')
      now.shotAt=clock+1.1
      Object.assign(lee,{path:null,dest:point(dol.x-.7,225.6),guardPoint:null,vital:true})
      for(const b of [dol,chilBok]) if(b?.hp) Object.assign(b,{pinned:true})
      g.step('shield')
    },
    shielding(g){
      const {now,tags,clock}=g,{lee,dol,chilBok,marksman}=tags
      if(now.shotAt && clock>now.shotAt){
        now.shotAt=null
        const shooter=marksman?.hp?marksman:g.hostile[0]
        if(shooter) g.strikeDown(shooter,lee,40)
        Object.assign(lee,{wound:1,hp:60,downed:false,down:0,shot:true})
        g.log.lee='hit'
        now.second=clock+size(g,11,8,6)
      }
      if(!now.second && !now.freed) return
      const quiet=!marksman?.hp || marksman.retreating
      if(!now.freed && (quiet || clock>now.second)){
        if(!quiet && chilBok?.hp){
          // Nobody made him keep his head down.
          Object.assign(chilBok,{vital:false,downed:false})
          g.strikeDown(marksman,chilBok,200)
          g.lose('chilBok')
          g.talk('chilBok')
        }
        now.freed=true
        now.shooter=false
        const rest=[[34,226],[38.6,226],[41.2,234],[41,243]]
        for(const [i,b] of [dol,chilBok,lee].entries()) if(b?.hp) Object.assign(b,{pinned:false,staged:false,dest:null,path:rest.map(([x,d])=>[x+(d>240?i*1.2:0),d]),speed:2.5,pause:clock+i*.5})
        g.talk('wet')
      }
      // Once he is over he stays over. Knocked down on the way, he sets out again.
      if(now.freed && lee.hp && !lee.downed && !lee.path && !lee.guardPoint){
        if(lee.x>37.5) lee.guardPoint=point(lee.x,lee.d)
        else g.sendOff('lee',over.filter(([x])=>x>lee.x+1),{speed:2.5})
      }
      if(now.freed && order(g).every(tag=>now.crossed.includes(tag)) && lee.x>37.5) g.step('last')
    }
  }
]
