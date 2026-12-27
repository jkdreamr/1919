import {distance,point} from './field.js'
import {courier} from './story.js'

// Day one and the ambush: rain, a crate for two, the choice of a bank, the
// last daylight, a night without fire, and a column in the mist.
const fork=point(0,8),tree=point(0,50),crateAt=point(2.9,-27.4)
// Where he fires from, where they sleep, and who else holds that bank.
export const banks={
  0:{name:'west ridge',post:point(-20.6,50.4),camp:point(-30.4,52.4),pit:'pit-west',
    mates:[[-21.4,47.4],[-21.6,53.4],[-23.4,49.2]],beds:[[-32.6,53.6],[-28.6,55.4],[-31.8,49.4]]},
  2:{name:'stream bank',post:point(15.4,47.6),camp:point(23.4,50.4),pit:'pit-east',
    mates:[[16.4,45.2],[15.6,51.6],[18,46.2]],beds:[[25,51.8],[21.4,53],[24.6,48]]}
}
const bank=g=>banks[g.log.bank??0]
const across=g=>banks[g.log.bank===2?0:2]
export const outOfTheDraw=[[0,115],[3,103],[7.4,92],[7.4,83],[0,79],[0,72],[-2.6,65],[-3.8,57],[-2.8,49]]

const jobs=[
  {id:'logs',at:point(-1.2,46.4),title:'Drag logs across the lane with Dong-wook',done:'The lane is blocked at the old tree'},
  {id:'pine',at:point(-5.2,64.9),title:'Notch the leaning pine for Baek',done:'The pine will fall behind the column'},
  {id:'pit',title:'Stack an earth wall in front of your post',done:'You have a wall to fire over'},
  {id:'patients',at:point(-10,77),title:'Lead the farm’s wounded out tonight',done:'Three people will sleep in camp tonight'}
]
const site=(g,job)=>job.at??bank(g).post
const open=g=>jobs.filter(job=>!g.log.jobs.includes(job.id))

function settle(g,people,spots,props={}){
  people.filter(Boolean).forEach((a,i)=>{
    const [x,d]=spots[i%spots.length]
    g.put(a,x,d,props)
  })
}
const others=g=>[g.tags.mentor,g.tags.r0,g.tags.r1,g.tags.r3,g.tags.namIl]
const mine=g=>[g.tags.lookout,g.tags.r2]

const march={
  id:'march',light:'rain',rain:.8,calm:true,
  enter(g){
    Object.assign(g.p,point(0,-32),{yaw:.1})
    g.company()
    g.party()
    g.now.step='crate'
    g.crate={...crateAt}
    g.now.crate={...crateAt}
    // The rest of the company is already filing up to the fork.
    for(const [i,name] of ['r0','r1','r2','r3'].entries()) g.tags[name].dest=point([-3,3.4,-5,5][i],[9.4,10.6,7,8.6][i])
    g.tags.mentor.dest=point(-1.6,7)
    g.say(g.chapter.intro)
    g.talk('crate')
  },
  describe(g){
    const {step}=g.now,{lee}=g.tags
    if(step==='crate') g.mark(crateAt,'Help Dong-wook with the cartridges','Autumn rain · The company is moving up to the fork')
    else if(step==='slip') g.mark(g.now.shoe,'Pull his shoe out of the mud','He has gone in up to the ankle')
    else if(step==='fork') g.mark(g.tags.mentor,'Hear what the hunter has seen')
    else g.mark(fork,'Carry the crate up to the fork','Both of you, at one pace')
    if(step==='crate' && lee && distance(lee,crateAt)>1.6) lee.dest??=point(4,-27.6)
  },
  action(g){
    const {step}=g.now
    if(step==='crate' && g.at(crateAt,2.5)) return {title:'Take one end of the crate',time:.7}
    if(step==='slip' && g.at(g.now.shoe,2.3)) return {title:'Pull his shoe out of the mud',time:1.2}
  },
  use(g){
    if(g.now.step==='crate'){
      Object.assign(g.now,{step:'carry',empty:true,pace:.86})
      g.tags.lee.dest=null
      g.emit('wood',g.p)
    }else{
      Object.assign(g.now,{step:'again',empty:true,pace:.86,shoe:null})
      g.emit('soil',g.p)
      g.shout('shoeBack')
      g.checkpoint()
    }
  },
  update(g,dt){
    const {now,p}=g,{lee,mentor}=g.tags
    if(now.step==='carry' || now.step==='again'){
      // He has the other handle, a crate's length to the right.
      const spot=point(p.x+1.3*Math.cos(p.yaw)+.12*Math.sin(p.yaw),p.d-1.3*Math.sin(p.yaw)+.12*Math.cos(p.yaw))
      const side=g.field.open(spot.x,spot.d)?spot:point(p.x-1.2*Math.sin(p.yaw),p.d-1.2*Math.cos(p.yaw))
      if(distance(lee,side)>.12) g.walk(lee,side,Math.min(4.6,1+distance(lee,side)*4),dt)
      if(distance(lee,p)<2) lee.yaw=p.yaw
      now.crate=point((p.x+lee.x)/2,(p.d+lee.d)/2)
      now.crate.held=true
      now.crate.yaw=Math.atan2(lee.x-p.x,lee.d-p.d)
      if(now.step==='carry' && p.d>-15){
        Object.assign(now,{step:'slip',pace:0,empty:false,shoe:point(lee.x+.1,lee.d-.9),crate:{...point(now.crate.x,now.crate.d),yaw:now.crate.yaw}})
        lee.stun=.5
        g.emit('soil',lee)
        g.shout('shoe')
      }
    }
    if(now.step==='slip') g.now.look=now.shoe
    if(now.step==='again' && distance(p,fork)<4.2){
      Object.assign(now,{step:'fork',empty:false,pace:0,look:null,crate:{...point(now.crate.x,now.crate.d),yaw:now.crate.yaw}})
      g.log.crate=now.crate
      g.emit('wood',p)
      g.queue.length=0
      if(g.destination) g.say(courier[g.destination].reply)
      g.talk('hunter')
      if(g.tags.namIl) g.talk('namIl')
      if(g.tags.manSu) g.talk('manSu')
    }
    if(now.step==='fork' && !g.queue.length && distance(p,mentor)<9) g.next()
  }
}

const choose={
  id:'banks',light:'rain',rain:.5,calm:true,
  enter(g){
    if(g.cold) Object.assign(g.p,fork)
    g.company()
    const {mentor,lookout,r0,r1,r2,r3,namIl,manSu}=g.tags
    lookout.dest=point(-1.6,50.4)
    mentor.dest=point(1.6,51.4)
    for(const [i,a] of [r0,r1,r2,r3,namIl,manSu].entries()) if(a) a.dest=point([-3,3,-1,1.8,3.6,-4][i],[45,45.4,43.4,47,43.8,44][i])
    g.talk('village')
  },
  describe(g){
    if(!g.now.told) return g.mark(tree,'Follow Baek to the old tree','Look over both banks before you choose')
    const [west,east]=[banks[0].post,banks[2].post]
    const near=distance(g.p,west)-14*Math.cos(Math.atan2(west.x-g.p.x,west.d-g.p.d)-g.p.yaw)<
      distance(g.p,east)-14*Math.cos(Math.atan2(east.x-g.p.x,east.d-g.p.d)-g.p.yaw)?west:east
    g.mark(near,near===west?'Hold the west ridge':'Hold the stream bank',near===west?
      'High, far from the lane · Covers the scout’s ridge · The ford is left open':
      'Close, little cover · Covers the ford · The ridge is left open')
  },
  action(g){
    if(!g.now.told) return
    for(const i of [0,2]) if(g.at(banks[i].post,3.4)) return {title:i?'Hold the stream bank':'Hold the west ridge',bank:i}
  },
  use(g,{bank:i}){
    g.log.bank=i
    g.emit('ready')
    g.next()
  },
  update(g){
    const {now,p}=g
    if(!now.told && distance(p,tree)<7 && distance(g.tags.lookout,tree)<8){
      now.told=true
      g.shout('banks')
      g.checkpoint()
    }
  }
}

const prepare={
  id:'dig',calm:true,rain:.35,light:'late',
  enter(g){
    g.now.jobs=[]
    g.now.light='late'
    g.log.jobs=[]
    const far=across(g)
    others(g).filter(Boolean).forEach((a,i)=>{a.dest=point(...far.mates[i%3]);a.guardPoint=null})
    g.tags.lookout.dest=point(bank(g).post.x*.4,54)
    g.talk(g.log.bank?'east':'west','jobs')
  },
  describe(g){
    const {now}=g
    if(now.dark) return g.mark(bank(g).camp,'Get in under the pines','No fire tonight')
    const list=open(g)
    const score=job=>{
      const at=site(g,job)
      return distance(g.p,at)-12*Math.cos(Math.atan2(at.x-g.p.x,at.d-g.p.d)-g.p.yaw)
    }
    const next=list.reduce((best,job)=>score(job)<score(best)?job:best)
    g.mark(site(g,next),next.title,(g.log.jobs.length?'One more':'Two jobs')+' before dark · Turn to see the others')
  },
  action(g){
    if(g.now.dark) return g.at(bank(g).camp,2.8)?{title:'Sit down beside Dong-wook',rest:true}:undefined
    const job=open(g).find(job=>g.at(site(g,job),2.9))
    return job && {title:job.title,time:job.id==='patients'?1.2:2.6,job:job.id}
  },
  use(g,{job,rest}){
    if(rest) return g.fade(()=>g.next())
    const {log,now}=g
    log.jobs.push(job)
    if(job==='logs') g.build('lane-logs')
    if(job==='pit') g.build(bank(g).pit)
    if(job==='pine') log.notch=true
    if(job==='patients') g.release([3,4,5],[point(-7.4,70),point(-4,56),point(-2,38)])
    g.emit(job==='patients'?'ready':'wood',g.p)
    g.shout(job)
    g.noticeFor(jobs.find(a=>a.id===job).done)
    if(log.jobs.length===2){
      now.dark=true
      now.light='dusk'
      g.talk('dusk')
    }
    g.checkpoint()
  }
}

// A lantern on the lane. Two soldiers follow the man who carries it.
const beat={
  0:[[1.6,72],[-1.6,63],[-2.6,54],[-10,51.6,1.2],[-15.6,51.2,4.4],[-8,52,.6],[-2,49],[0,36],[0,24]],
  2:[[1.6,72],[-1.6,63],[-1,54],[8,52,1.2],[13.6,51,4.4],[7,52.4,.6],[0,49],[0,36],[0,24]]
}
const night={
  id:'night',light:'night',rain:0,
  enter(g){
    const here=bank(g),{log,tags}=g
    if(g.cold){
      g.company()
      g.party()
    }
    // Whoever left the farm this afternoon has reached the camp by now.
    for(const i of [3,4,5]) if(g.evacuating[i].released) g.home(g.evacuating[i],i)
    g.put(g.p,here.camp.x,here.camp.d)
    Object.assign(g.p,{yaw:Math.atan2(here.beds[0][0]-here.camp.x,here.beds[0][1]-here.camp.d),pitch:-.12})
    g.put(tags.lee,here.camp.x+(here.beds[0][0]-here.camp.x)*.75,here.camp.d+(here.beds[0][1]-here.camp.d)*.75,{seated:true})
    settle(g,mine(g),here.beds.slice(1),{seated:true})
    settle(g,others(g),across(g).beds,{seated:true})
    if(tags.manSu) g.put(tags.manSu,3,-33,{seated:true})
    g.flag(log.bank?'east':'west',1)
    g.flag(log.bank?'west':'east',1)
    Object.assign(g.now,{step:'eat',waiting:true,empty:true,upright:true})
  },
  describe(g){
    const {step}=g.now,here=bank(g).camp
    if(step==='eat') g.mark(g.tags.lee,'Share the cold millet','A night without a fire')
    else if(step==='talk') g.mark(g.tags.lee,'Sit with Dong-wook','')
    else if(step==='patrol') g.mark(g.tags.lanternman??here,'Lie low until the lantern has passed',
      g.wary>.35?'He is looking this way · Stay down':g.p.crouch>.6?'Keep still · A shot will wake the whole valley':'C  Get down')
    else if(step==='fight') g.mark(g.target??here,'Hold the bank in the dark','They know you are here now')
    else g.mark(g.tags.lee,'Let Dong-wook take the watch','')
  },
  choices(g){
    return {shop:['“Dong-wook’s”','“Both our names”'],bowl:['Eun-ji','Min-jae']}[g.now.ask]
  },
  pick(g,i){
    const {now,log}=g
    if(now.ask==='shop'){
      log.shop=i+1
      now.ask='bowl'
      g.talk('shop'+(i+1),'first')
    }else{
      log.bowl=i+1
      now.ask=null
      now.fed=true
      g.talk('bowl'+(i+1),'hands')
      g.checkpoint()
    }
  },
  action(g){
    const {step}=g.now
    if(step==='eat' && g.beside(g.tags.lee,2.8)) return {title:'Share the cold millet'}
    if(step==='sleep' && g.beside(g.tags.lee,3) && !g.queue.length) return {title:'Lie down and close your eyes'}
  },
  use(g){
    if(g.now.step==='eat'){
      Object.assign(g.now,{step:'talk',ask:'shop'})
      g.emit('ceramic',g.p)
      g.talk('supper')
    }else g.fade(()=>g.next())
  },
  update(g){
    const {now}=g,{lee}=g.tags
    now.look=now.step==='patrol'?g.tags.lanternman:null
    if(now.step==='talk' && now.fed && !g.queue.length){
      Object.assign(now,{step:'patrol',empty:false,upright:false,light:'night'})
      lee.seated=false
      for(const a of [...mine(g),...others(g)]) if(a) a.seated=false
      const [first,...rest]=g.soldiers([[1.6,86],[.2,88],[2,89.4]],i=>({calm:true,path:beat[g.log.bank??0].slice(),speed:i?1.5:1.45,pause:g.clock+i*.9}))
      g.tags.lanternman=first
      first.lantern=true
      first.story=false
      for(const a of rest) a.path=a.path.map(([x,d,wait],i)=>[x+(x<0?1.6:-1.6)*(i<3||i>5?0:1),d+1.1,wait])
      g.shout('light')
      g.checkpoint()
    }
    if(now.step==='patrol'){
      const {lanternman:man}=g.tags
      if(man?.path?.length<=5 && !now.heard){
        now.heard=true
        g.talk('deer')
      }
      if(!man || man.path?.length<=1 && man.d<30){
        g.drop(a=>a.side<0)
        now.step='sleep'
        g.talk('passed','watch')
        g.checkpoint()
      }
    }
    if(now.step==='fight' && !g.fighting && !g.alive.length){
      Object.assign(now,{step:'sleep',waiting:true})
      g.talk('watch')
      g.checkpoint()
    }
    if(now.step==='sleep' && lee && !lee.dest) now.upright=false
  },
  alarmed(g){
    if(g.now.step!=='patrol') return
    Object.assign(g.now,{step:'fight',waiting:false})
    g.log.alarmed=true
    g.shout('seen')
    for(const a of g.alive) a.guardPoint=null
  }
}

const dawn={
  id:'dawn',light:'mist',waiting:true,
  enter(g){
    const here=bank(g),{tags}=g
    if(g.cold){
      g.company()
      g.party()
    }
    g.drop(a=>a.side<0)
    g.put(g.p,here.camp.x,here.camp.d)
    Object.assign(g.p,{yaw:Math.atan2(here.beds[0][0]-here.camp.x,here.beds[0][1]-here.camp.d),pitch:-.45,crouch:1,hp:100})
    g.put(tags.lee,here.beds[0][0]*.8+here.camp.x*.2,here.beds[0][1]*.8+here.camp.d*.2,{seated:true})
    settle(g,mine(g),here.mates)
    settle(g,others(g),across(g).mates)
    for(const a of [...mine(g),...others(g)]) if(a) a.guardPoint=point(a.x,a.d)
    Object.assign(g.now,{step:'jacket',empty:true,upright:true,jacket:true})
    g.noticeFor('His jacket is over you',5)
  },
  describe(g){
    if(g.now.step==='jacket') g.mark(g.tags.lee,'Give Dong-wook his jacket back','He sat up all night in his shirt')
    else g.mark(bank(g).post,'Get into position before the mist lifts','')
  },
  action(g){
    if(g.now.step==='jacket' && g.beside(g.tags.lee,2.6)) return {title:'Put the jacket back on his shoulders',time:.9}
  },
  use(g){
    Object.assign(g.now,{step:'post',empty:false,jacket:false,upright:false})
    g.tags.lee.seated=false
    g.talk('jacket')
    g.checkpoint()
  },
  update(g){
    if(g.now.step==='post' && g.at(bank(g).post,2.6)) g.next()
  }
}

// Cover the column runs for when the first shots land.
const refuges=[[-6.4,60.4],[4.8,59.4],[2.6,53.2],[-5.4,53.8],[4.2,66.6],[-6.2,70.4],[3.4,72],[-2.4,75],[2.6,62],[-4.8,66.4],[-1.4,59.4],[3.6,49.4]]
const flanks={
  0:{word:'flankWest',trail:[[-1,98],[-3,101],[2,99],[-6,104],[4,104]],via:[[-12,78],[-20,73],[-28,68]],posts:[[-27,60],[-24,59],[-29,63],[-22,61],[-26,65]]},
  2:{word:'flankEast',trail:[[8,99],[11,103],[6,101],[4,105],[13,105]],via:[[16,84],[20,73],[21.6,68]],posts:[[20,58],[17,57],[22,61],[18.6,61],[23,64]]}
}
const kill=a=>a.d>43 && a.d<70 && Math.abs(a.x)<9
const ambush={
  id:'ambush',light:'mist',
  enter(g){
    const {log,now,tags}=g
    if(g.cold){
      g.company()
      settle(g,mine(g),bank(g).mates)
      settle(g,others(g),across(g).mates)
      for(const a of [...mine(g),...others(g)]) if(a) a.guardPoint=point(a.x,a.d)
      Object.assign(g.p,bank(g).post)
    }
    Object.assign(now,{step:'wait',waiting:true,look:point(0,60)})
    // A company that lost a patrol overnight walks wider apart, with two
    // men out in front of it.
    const wide=log.alarmed,count=g.difficulty==='veteran'?16:g.difficulty==='story'?11:14
    const file=Array.from({length:count},(_,i)=>[(i%2?1:-1)*(wide?1.9:.7),96+Math.floor(i/2)*(wide?4.6:2.5)-(wide&&i<2?9:0)])
    now.total=count
    g.soldiers(file,i=>({calm:true,officer:i===4,speed:1.72,
      path:outOfTheDraw.map(([x,d])=>[x+(i%2?1:-1)*(wide?1.9:.75),d]).concat([[(i%2?.7:-.7),40],[(i%2?.7:-.7),22]])}))
    tags.captain=g.people.find(a=>a.officer)
    g.flag('farm',-1)
    g.talk('column')
  },
  describe(g){
    const {now}=g
    if(now.step==='wait'){
      const inside=g.alive.filter(kill).length
      const lead=Math.min(...g.alive.map(a=>a.d))
      const hint=lead>76?'Do not fire yet · They do not know you are here':
        inside<now.total*.55?'Not yet · '+inside+' of '+now.total+' past the pine':'Now · The first shot is yours'
      return g.mark(g.tags.captain??point(0,60),'Hold your fire until the column is in the lane',g.wary>.4?'Someone has stopped to look · Stay down':hint)
    }
    if(now.step==='fight') return g.mark(g.target??point(0,60),'Hold the '+bank(g).name,
      now.flank?'They are climbing round from the north':'Seong-ho is firing from the other bank')
    g.mark(point(0,58),'Let them go','They are pulling back up the lane')
  },
  // The first shot belongs to him, whether it comes too early or not at all.
  spring(g,ours=true){
    const {now,log}=g
    if(now.step!=='wait') return
    const enemy=g.alive,caught=enemy.filter(kill)
    Object.assign(now,{step:'fight',waiting:false,sprung:g.clock,caught:caught.length,look:null})
    log.caught=caught.length
    g.volleyUntil=g.clock+4.5
    for(const a of g.people) a.volleyed=false
    const spare=refuges.slice()
    for(const a of enemy){
      const trapped=kill(a)
      Object.assign(a,{calm:false,path:null,beat:null,cooldown:(trapped?2.6:1.6)+Math.random()*1.5})
      if(trapped) a.stun=.3+Math.random()*.5
      spare.sort((u,v)=>Math.hypot(u[0]-a.x,u[1]-a.d)-Math.hypot(v[0]-a.x,v[1]-a.d))
      a.guardPoint=g.field.nearest(...(spare.shift()??[a.x,a.d+3]))
    }
    g.coverFire(ours?9:5)
    g.shout(!ours?'forced':caught.length<now.total*.45?'early':'sprung')
    if(log.notch) now.fell=g.clock+1.5
    g.checkpoint()
  },
  fired(g){this.spring(g)},
  alarmed(g){this.spring(g,false)},
  felled(g,a){
    const {now}=g
    now.lost=(now.lost||0)+1
    if(a.officer) now.captain=true
  },
  update(g){
    const {now,log}=g
    if(now.step==='wait'){
      // Past the last house they would walk out of the trap.
      if(g.alive.some(a=>a.d<41)) this.spring(g,false)
      else if(g.things['lane-logs'].state==='whole'){
        for(const a of g.alive) if(a.path && a.d<48.6 && a.path[0]?.[1]<48) a.pause=g.clock+1
        if(!now.halted && g.alive.some(a=>a.d<48.8)) now.halted=g.clock+7
        if(now.halted<g.clock) this.spring(g,false)
      }
      return
    }
    if(now.fell && g.clock>now.fell){
      now.fell=null
      g.build('lane-pine')
      g.emit('blast',point(-1,66.2))
      g.noticeFor('The pine is down · Their way back is blocked')
    }
    if(now.step==='fight'){
      const since=g.clock-now.sprung
      if(!now.flank && since>20){
        const {word,trail,via,posts}=flanks[log.bank??0]
        const men=g.soldiers(g.screened(trail,30).slice(0,g.sectionSize+(log.alarmed?1:0)),i=>({section:'flank',speed:3.1,path:via.map(([x,d])=>[x+(i%2)*1.4,d+i*.8]),officer:false}))
        men.forEach((a,i)=>{a.guardPoint=g.field.nearest(...posts[i%posts.length])})
        now.flank=g.clock
        now.total+=men.length
        g.emit('patrol',point(...via[0]))
        g.talk(word)
        g.checkpoint()
      }
      // Men stop marching in file the moment they are shot at.
      for(const a of g.alive) if(a.path?.length && a.section && (a.mind?.pressure>.3 || distance(a,g.p)<19)) a.path=null
      const left=g.alive.length
      const broken=left<=Math.max(2,Math.round(now.total*(now.captain?.42:.3)))
      if(now.flank && since>32 && (broken || since>150)){
        now.step='broke'
        now.brokeAt=g.clock
        g.raiseSmoke(point(0,70))
        g.emit('signal',g.tags.captain?.hp?g.tags.captain:point(0,74))
        g.rout(point(0,140))
        g.flag('lane',1)
        g.shout('broke')
        g.reserve.long+=12
        g.checkpoint()
      }
    }
    if(now.step==='broke' && !g.queue.length && (!g.alive.some(a=>distance(a,g.p)<46) || g.clock-now.brokeAt>16)) g.next()
  }
}
export const ambushPhases=[march,choose,prepare,night,dawn,ambush]
