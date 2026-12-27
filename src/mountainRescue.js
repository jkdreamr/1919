import {distance,point} from './field.js'
import {register} from './mountains.js'
import {banks} from './mountainAmbush.js'

// Day two, with daylight against them: three places and three different
// jobs, then a line that gives ground on Jun-seo's signal, then the count.
const posts={west:point(23.6,74.6),east:point(36.6,74.6)}
export const ropeEnds=[posts.west,posts.east]
const handover=point(-27.4,56)
const jars=point(-9.6,79.4)

const sites=[
  {id:'ridge',who:[0,1,2],at:point(-30,75),name:'ridge',late:'lateRidge'},
  {id:'farm',who:[3,4,5],at:jars,name:'farm',late:'lateFarm'},
  {id:'ford',who:[6,7,8],at:point(38,75.4),name:'ford',late:'lateFord'}
]
const ways={
  ridge:[point(-32,49),point(-30,37),point(-22,24),point(-9,11.5)],
  farm:[point(-5,56),point(-2,38)],
  ford:[point(30,74.6),point(22.4,73.6),point(21.6,63),point(20,54.6),point(8,52.2),point(-1,42)]
}
const left=g=>sites.filter((_,i)=>!g.log.posts[i])
const inWater=(g,a)=>g.field.groundMaterial(a.x,a.d)==='water'

const wounded={
  id:'wounded',light:'day',
  enter(g){
    const {log,now,tags}=g
    if(g.cold){
      g.company()
      const here=banks[log.bank??0]
      Object.assign(g.p,here.post)
      for(const a of [tags.lee,tags.mentor,tags.lookout]) g.put(a,here.post.x+1.5,here.post.d-2)
    }
    log.posts=[0,1,2].map(i=>log.posts[i] || sites[i].who.every(n=>g.evacuating[n].safe))
    Object.assign(now,{step:{},stage:null})
    tags.casualty.wound=1
    for(const a of g.people) if(a.side>0 && a!==tags.lee) a.guardPoint=null
    // Seong-ho's people hold the lane open behind them.
    const lane=[[-4,51],[3.6,50.4],[-2,46.8],[4.4,47],[-5,47]]
    ;[tags.mentor,tags.r0,tags.r1,tags.r2,tags.r3].filter(Boolean).forEach((a,i)=>{a.guardPoint=g.field.nearest(...lane[i])})
    tags.lookout.guardPoint=g.field.nearest(log.bank===2?16:-22,log.bank===2?52:58)
    if(tags.namIl) tags.namIl.guardPoint=g.field.nearest(0,49)
    if(tags.manSu) g.put(tags.manSu,-3,44)
    if(!log.posts[0] && log.bank===2) g.soldiers([[-27,86],[-32,88],[-29,91]],i=>({calm:true,beat:true,speed:1.2,section:'ridge',
      path:[[[-28,83,3],[-27,90,2]],[[-33,82,4],[-34,87,2]],[[-29,90,3],[-26,86,3]]][i]}))
    if(!log.posts[1]){
      const men=g.soldiers([[7,82],[5.4,78.4],[-3,82],[2.4,76]].slice(0,g.difficulty==='story'?3:4),i=>({calm:true,section:'farm',speed:1.15,
        path:[[[4,78,5],[0,81,5],[-3,78.6,6],[-6,81.4,5],[-8.4,79.6]],[[3,75,6],[8.6,77.6,5]],[[-4,83.6,5],[3.4,82,6]],[[-1,74.6,7],[4,79,6]]][i],beat:i>0}))
      tags.searcher=men[0]
    }
    if(!log.posts[2]) g.soldiers([[42.2,60.4],[45.4,62],[41,58.4]].slice(0,log.bank===2?1:g.difficulty==='story'?2:3),
      i=>({section:'mill',guardPoint:point([41.2,42.6,40.4][i],[62.2,61.8,59.4][i]),watch:true}))
    g.talk('scattered')
  },
  site(g){
    const list=left(g)
    if(g.now.stage!=null && !g.log.posts[g.now.stage]) return sites[g.now.stage]
    const score=s=>distance(g.p,s.at)-15*Math.cos(Math.atan2(s.at.x-g.p.x,s.at.d-g.p.d)-g.p.yaw)
    return list.reduce((best,s)=>score(s)<score(best)?s:best,list[0])
  },
  describe(g){
    const {now,log,tags}=g,s=this.site(g)
    if(!s) return
    const others=left(g).filter(a=>a!==s).map(a=>a.name)
    let hint=others.length?'Also waiting: '+others.join(' and '):''
    if(now.last && now.last.site===sites.indexOf(s)){
      const near=Math.min(...g.people.filter(a=>a.section==='late' && a.hp).map(a=>distance(a,s.at)))
      hint=Number.isFinite(near)?'A patrol is walking there · '+Math.round(near)+' m from them':'The way is clear'
    }
    const step=now.step[s.id]
    if(s.id==='ridge'){
      if(step==='carry') return g.mark(handover,'Help Gi-tae down to the gully','Pistol only · Dong-wook will cover you')
      return g.mark(tags.casualty,step==='bind'?'Bind Gi-tae’s leg':'Reach the scout on the ridge',hint)
    }
    if(s.id==='farm'){
      if(step==='lead') return g.mark(point(-4.6,57),'Lead them to the old tree',
        log.register?'They stop when you stop':'They stop when you stop · The register is still on the porch')
      const men=this.guards(g).length
      if(men && distance(g.p,jars)<52) hint=now.found?'They have been found':'Soldiers are searching the yard · '+(tags.searcher?.hp&&tags.searcher.calm?Math.max(1,Math.ceil(tags.searcher.path.length/1))+' places left before the jars':men+' left')
      return g.mark(jars,men?'Get the soldiers away from the jars':'Bring out the people behind the jars',hint)
    }
    if(!step) return g.mark(posts.west,'Take the ferry rope','The stream is in flood · They cannot cross without it')
    g.mark(posts.east,'Carry the rope to the far bank','You are slow in the water · Dong-wook is firing at the mill')
  },
  guards(g){return g.alive.filter(a=>a.section==='farm' && !a.retiring && distance(a,jars)<19)},
  action(g){
    const {now,log,tags}=g,{step}=now
    if(g.at(register,2.3) && !log.register) return {title:'Take the register of the wounded',time:1.2,register:true}
    if(g.lean) return g.at(handover,3.2)?{title:'Set Gi-tae down',job:'down'}:undefined
    if(!log.posts[0] && g.beside(tags.casualty,1.9)){
      if(!step.ridge) return distance(tags.lee,g.p)<6?{title:'Lift the trunk with Dong-wook',time:1.8,job:'lift'}:{title:'Wait for Dong-wook to take the other end'}
      if(step.ridge==='bind') return {title:'Bind his leg',time:2.2,patient:'casualty',job:'bind'}
      if(step.ridge==='up') return {title:'Get your shoulder under his arm',job:'carry'}
    }
    if(!log.posts[1] && !step.farm && !this.guards(g).length && sites[1].who.some(i=>g.beside(g.evacuating[i],3)))
      return {title:'Tell them to stay behind you',job:'lead'}
    if(!log.posts[2]){
      if(!step.ford && g.at(posts.west,2)) return {title:'Take the rope',time:.7,job:'rope'}
      if(step.ford && g.at(posts.east,2.2)) return {title:'Tie the rope to the mooring post',time:1.6,job:'tie'}
    }
  },
  use(g,{job,register:book}){
    const {now,log,tags}=g,{step}=now
    if(book){
      log.register='saved'
      g.emit('paper',g.p)
      g.reserve.long+=6
      g.talk('register')
      g.noticeFor('You have the names')
      return g.checkpoint()
    }
    if(job==='lift'){
      Object.assign(now,{stage:0,free:true})
      step.ridge='bind'
      g.emit('wood',tags.casualty)
      g.shout('lift')
    }
    if(job==='bind'){
      step.ridge='up'
      Object.assign(tags.casualty,{bandaged:true,wound:1})
      g.emit('ready')
      g.talk('name')
    }
    if(job==='carry'){
      step.ridge='carry'
      g.support(tags.casualty)
      for(const i of [1,2]) Object.assign(g.evacuating[i],{follow:true,seated:false})
      if(!now.chase){
        now.chase=true
        const men=g.soldiers(g.screened([[-30,97],[-27,99],[-33,100],[-24,97]],20).slice(0,2),{section:'ridge',guardPoint:point(-30,74),speed:3})
        if(men.length) g.talk('behind')
      }
      g.checkpoint()
    }
    if(job==='down'){
      g.lower({side:0})
      now.stage=null
      this.finish(g,0)
    }
    if(job==='lead'){
      now.stage=1
      step.farm='lead'
      for(const i of sites[1].who) Object.assign(g.evacuating[i],{follow:true,seated:false})
      g.talk('lead')
    }
    if(job==='rope'){
      now.stage=2
      step.ford='rope'
      g.shout('rope')
    }
    if(job==='tie'){
      now.stage=null
      log.rope=true
      g.emit('wood',posts.east)
      g.shout('tied')
      this.finish(g,2)
    }
  },
  finish(g,i,lost){
    const {log,now}=g,s=sites[i]
    log.posts[i]=true
    if(lost) for(const n of s.who) g.scatter(g.evacuating[n])
    else{
      g.release(s.who,ways[s.id])
      if(i===0) log.gitae=true
      g.p.hp=Math.max(g.p.hp,70)
      g.reserve.long+=8
      g.noticeFor(['Gi-tae is on his way down · Eight rounds from his pouch','The patients are on the road','They are crossing on the rope'][i])
    }
    const rest=left(g)
    // The enemy is on foot too. Whoever is left last has company coming.
    if(rest.length===1 && !now.last){
      const next=rest[0]
      const from=[[-14,103],[-11,106],[-17,101],[-15,107],[-12,101]].map(([x,d])=>next.id==='ford'?[x+50,d+14]:next.id==='farm'?[x+14,d+18]:[x-6,d+12])
      const men=g.soldiers(g.screened(from,30).slice(0,g.sectionSize-1),{section:'late',speed:1.25,calm:true})
      for(const [n,a] of men.entries()) a.path=[[(a.x+next.at.x)/2+n*.8,(a.d+next.at.d)/2+n],[next.at.x+n-1,next.at.d+4+n]]
      now.last={site:sites.indexOf(next)}
      g.talk(next.late)
    }
    g.checkpoint()
  },
  update(g){
    const {now,log,tags}=g
    now.pace=inWater(g,g.p)?.6:0
    // The search ends at the jars whether or not anyone is there to stop it.
    const {searcher}=tags
    if(!log.posts[1] && !now.found && !now.step.farm){
      if(distance(g.p,jars)>56 && searcher?.calm) searcher.pause=Math.max(searcher.pause||0,g.clock+1)
      if(!now.spotted && distance(g.p,jars)<34 && this.guards(g).some(a=>g.field.visible(g.p,a,g.p.y,1.3))){
        now.spotted=true
        g.talk('jars')
      }
      if(searcher?.hp && searcher.calm && !searcher.path?.length) this.discover(g)
    }
    if(!now.called && !log.posts[0] && distance(g.p,tags.casualty)<16){
      now.called=true
      g.voice=tags.casualty
      g.talk('trapped')
    }
    if(!now.hail && !log.posts[2] && distance(g.p,posts.west)<14){
      now.hail=true
      g.talk('flood')
    }
    if(now.last && !log.posts[now.last.site]){
      const s=sites[now.last.site]
      if(now.stage!==now.last.site && g.alive.some(a=>a.section==='late' && distance(a,s.at)<8)) this.finish(g,now.last.site,true)
    }
    if(now.step.farm==='lead' && g.p.d<60 && sites[1].who.every(i=>g.evacuating[i].d<66)){
      now.stage=null
      now.step.farm='done'
      this.finish(g,1)
    }
    if(!left(g).length && !g.lean && !inWater(g,g.p)) g.next()
  },
  discover(g){
    g.now.found=true
    g.alarm(g.tags.searcher,30)
    if(!g.log.posts[1]) this.finish(g,1,true)
    g.noticeFor('They were found · They are running for the trees')
  }
}

const lines=[
  {at:point(0,51),name:'the old tree',posts:[[-4.2,50.6],[3.6,50.4],[-2,52.6],[5,52],[-6,48.6],[1.6,47.4],[-3.4,47]],smoke:point(0,60)},
  {at:point(0,13),name:'the log wall',posts:[[-5.4,14.2],[6.4,14.6],[-3.4,14.2],[4.2,14.6],[-12.8,13.2],[8.4,14.6],[-7.2,14.2]],smoke:point(0,24)}
]
const advance=[
  [[-3.6,69],[3,69.4],[6.8,75],[-5.4,74],[.4,66]],
  [[-4.4,36],[3.6,36.6],[-1,41],[3.8,43.4],[-5,43]]
]
const sides={
  west:{trail:[[-15,104],[-13,106],[-17,102],[-14,109]],via:[[-20,73],[-25,56]],posts:[[-20.4,51],[-22,49],[-18.8,53],[-21,54]]},
  east:{trail:[[22,99],[25,97],[20,101],[24,100]],via:[[21,84],[21.6,66]],posts:[[15,52.6],[17,49],[18.6,55],[14,55]]}
}
const withdraw={
  id:'withdraw',light:'day',
  enter(g){
    const {now,log,tags}=g
    if(g.cold){
      g.company()
      Object.assign(g.p,point(0,50))
      for(const [i,s] of sites.entries()) if(!log.posts[i]) g.release(s.who,ways[s.id].slice(-1))
      log.posts=[true,true,true]
    }
    Object.assign(now,{step:0,line:0,at:g.clock})
    g.drop(a=>a.side<0 && a.calm && !g.field.visible(g.p,a,g.p.y,1.5))
    this.fill(g,0)
    this.push(g,0,g.sectionSize+1)
    g.flag('farm',-1)
    g.shout('mainBody')
    if(!log.register){
      log.register='burnt'
      g.emit('blast',register)
    }
  },
  fill(g,line){
    const {tags}=g
    ;[tags.mentor,tags.r0,tags.r1,tags.r2,tags.r3,tags.lookout,tags.namIl].filter(Boolean).forEach((a,i)=>{
      a.guardPoint=g.field.nearest(...lines[line].posts[i])
      a.command=a.waypoint=null
    })
  },
  push(g,line,count){
    const from=line?[[-1,96],[2,99],[-4,99],[4,101],[0,103],[-3,104]]:[[0,112],[-3,113],[3,114],[-1,117],[2,118],[-4,118]]
    g.soldiers(g.screened(from,30).slice(0,count),i=>({section:'main',guardPoint:g.field.nearest(...advance[line][i%5]),speed:3}))
  },
  behind(g){
    const {at}=lines[g.now.line]
    return g.travelling.filter(a=>a.d>at.d+(g.now.line?-6:-2)).length
  },
  describe(g){
    const {now}=g,line=lines[now.line]
    if(now.step===2) return g.mark(point(0,-10),'Get back into the forest','They have stopped at the last houses')
    const north=this.behind(g)
    const lost=g.evacuating.some(a=>a.missing && !a.rallied && !a.hidden)
    g.mark(line.at,'Hold '+line.name,north?north+' of ours still in front of the line'+(lost?' · M shows who is scattered':''):
      'Everyone is behind you · Give the signal to fall back')
  },
  action(g){
    const {now}=g,line=lines[now.line]
    if(now.step<2 && g.clock-now.at>7 && g.at(line.at,8)) return {title:now.line?'Signal the last bound into the forest':'Signal the line back to the log wall',time:.8}
  },
  use(g){this.fallBack(g,true)},
  fallBack(g,signalled){
    const {now,log,tags}=g,line=lines[now.line]
    const north=this.behind(g)
    ;(log.bounds??=[]).push(north)
    if(signalled){
      g.emit('whistle',g.p)
      g.coverFire(7)
    }
    g.raiseSmoke(line.smoke)
    g.raiseSmoke(point(line.smoke.x+5,line.smoke.d+1))
    now.at=g.clock
    if(now.line===0){
      now.line=1
      now.step=1
      now.flank=null
      this.fill(g,1)
      g.flag('lane',-1)
      g.flag('fork',1)
      for(const [i,a] of g.alive.filter(a=>!a.retiring).entries()) a.guardPoint=g.field.nearest(...advance[1][i%5])
      this.push(g,1,Math.max(2,g.sectionSize-1))
      g.shout('bound')
    }else{
      now.step=2
      for(const name of ['mentor','r0','r1','r2','r3','lookout','namIl']) if(tags[name]){
        tags[name].guardPoint=null
        tags[name].dest=g.field.nearest((name.charCodeAt(1)%7)-3,-27-name.length)
        tags[name].speed=3.4
      }
      for(const a of g.alive) if(!a.retiring) a.guardPoint=g.field.nearest(a.x*.5,34+a.seed%8)
      g.shout('forest')
    }
    g.checkpoint()
  },
  update(g){
    const {now}=g
    if(now.step<2){
      const since=g.clock-now.at
      if(!now.flank && since>(now.line?26:34)){
        now.flank=g.clock
        const side=now.line?'east':g.log.bank===2?'west':'east'
        const {trail,via,posts}=sides[side]
        const men=now.line?[]:g.soldiers(g.screened(trail,28).slice(0,g.sectionSize-1),i=>({section:'side',speed:3,path:via.map(([x,d])=>[x+i%2,d+i*.7]),guardPoint:g.field.nearest(...posts[i])}))
        if(men.length){
          g.emit('patrol',point(...via[0]))
          g.talk(side==='west'?'sideWest':'sideEast')
        }
      }
      for(const a of g.alive) if(a.path?.length && a.section==='side' && (a.mind?.pressure>.3 || distance(a,g.p)<18)) a.path=null
      // Leaving the line without a word is also an order. Nobody covers it.
      if(g.p.d<lines[now.line].at.d-(now.line?17:21) && since>7) this.fallBack(g,false)
      return
    }
    if(!now.stopped && g.p.d<4){
      now.stopped=true
      g.talk('halted')
      g.emit('signal',point(0,40))
      g.rout(point(0,70))
    }
    if(g.p.d<-7 && !g.travelling.some(a=>a.d>-4) && !g.queue.length) g.next()
  }
}

const count=g=>g.evacuating.slice(0,9).filter(a=>a.safe||a.released&&!a.missing).length
const rollcall={
  id:'rollcall',light:'late',calm:true,
  enter(g){
    const {tags,log}=g
    if(g.cold) g.company()
    g.drop(a=>a.side<0)
    if(g.cold) Object.assign(g.p,point(0,-14))
    for(const [i,a] of g.evacuating.entries()) if(i<9 && a.released && !a.missing && !a.safe) a.setOff=0
    tags.mentor.dest=point(.4,-29.4)
    tags.lookout.dest=point(-3.6,-22)
    for(const a of g.people) if(a.side>0) a.guardPoint=null
    if(tags.manSu) tags.manSu.dest=point(4,-29)
    g.now.step='count'
    log.home=count(g)
  },
  describe(g){
    const {step}=g.now,{tags}=g
    if(step==='count') g.mark(tags.mentor,'Hear the count','')
    else if(step==='shoe') g.mark(tags.lee,'Mend Dong-wook’s shoe','The cord has snapped again')
    else g.mark(tags.lookout,'Go back for the four with Baek','Leave when you are ready')
  },
  action(g){
    const {step}=g.now,{tags}=g
    if(step==='count' && g.beside(tags.mentor,3)) return {title:'Hear the count'}
    if(step==='shoe' && !g.queue.length && g.beside(tags.lee,2.4)) return {title:'Tie the cord twice round, like Eun-ji’s',time:1.8}
    if(step==='go' && tags.deokJae && !g.now.rice && g.beside(tags.deokJae,2.2)) return {title:'Take the rice ball',rice:true}
    if(step==='go' && !g.queue.length && g.beside(tags.lookout,3)) return {title:'Set out for the north draw',leave:true}
  },
  use(g,{rice,leave}){
    const {now,log}=g
    if(rice){
      now.rice=true
      g.p.hp=100
      g.shout('rice')
    }else if(leave) g.fade(()=>g.next())
    else if(now.step==='count'){
      now.step='shoe'
      g.talk(log.home===9?'nine':'fewer',log.register==='saved'?'names':'noNames','volunteer')
      g.reserve.long+=24
      g.reserve.short+=9
      g.noticeFor('Seong-ho filled your pouches')
    }else{
      now.step='go'
      log.tied=true
      g.shout('tie')
      g.checkpoint()
    }
  },
  update(g){
    if(g.now.step==='shoe' && !g.queue.length){
      const {lee}=g.tags
      lee.guardPoint??=point(1.8,-26.6)
      if(distance(lee,lee.guardPoint)<1.4) lee.seated=true
    }else if(g.now.step==='go' && g.tags.lee.guardPoint) Object.assign(g.tags.lee,{guardPoint:null,seated:false})
  }
}
export const rescuePhases=[wounded,withdraw,rollcall]
