import {bearing,distance,point} from './field.js'
import {arrive} from './arrivals.js'
import {emplace} from './machineGun.js'
import {meets} from './contacts.js'
import {elders} from './mountainHollow.js'
import {ropes} from './mountainPlaces.js'
import {writeName} from './rosterNames.js'
import {muster,newlyLost,standing} from './riflemen.js'
import {able,goDown} from './wounded.js'

// The draw north of Spring Hollow. An hour before light to get it ready, the
// column walking in under them, and then a fight in three places at once.
const slope=[[-4.6,134.4],[-7,138],[-12,145],[-17,150],[-22,157]]
const upTheLane=[[7.4,84],[7.4,91]]
const rocks={mentor:[-14.8,149],lookout:[-19.6,154.6],lee:[-15.6,151.4],giTae:[-17.4,152.6],chilBok:[-19.2,151.6],sunDal:[-20,149.4],haeSu:[-16.2,154],
  namIl:[-21.8,155],manSu:[-21.4,157.6],deokJae:[-20.4,157.4],grandmother:[-21.6,152.6],dol:[-20.6,153.4],
  rifle0:[-18.2,156.6],rifle1:[-23.6,156.4],rifle2:[-24,158.6]}
// The hill the riflemen have been watching from all night.
const hilltop=[[-25.4,166],[-26,168],[-26.6,170]]

// The gun goes on one knoll. A rifle pit, if there is time for one, guards the
// other, because that is the side they will come round.
const knolls={
  west:{gun:point(-13.6,127.3),beside:[[-12.6,128.4],[-14.6,128.2]],pit:point(-17.4,127.3),spots:[[-16.9,127.4],[-18.3,127.4],[-15.8,130.6],[-11.4,127]],label:'West knoll',
    round:[[-25,96],[-23.6,94],[-26,92.6],[-24.4,91],[-26.6,90],[-25,88.6]],way:i=>[[-24.6,108],[-22.6,119-i],[-19.4,124.4-i]],exit:point(-24,84)},
  east:{gun:point(11.6,129.6),beside:[[10.6,130.8],[12.6,130.8]],pit:point(17.4,127),spots:[[16.9,127.2],[18.2,127.2],[14.6,130.2],[9.4,128.6]],label:'East knoll',
    round:[[21,99],[22.4,97],[20,95.6],[21.6,94],[23,93],[21.4,91.6]],way:i=>[[21,106],[21.4,117-i],[19.2,123-i]],exit:point(21,88)}
}
// Where they set up their own gun: the corner of the last house, a few steps
// from where it was carried in. The east knoll can't see it.
const nest=point(6.6,93.2)
// Whatever stops a round at the mouth of the draw.
const behind=[[-4.8,97.6],[4.6,101.6],[9,97.4],[-8.2,101.2],[2.4,96.8],[-2.6,96.4],[6.6,99.4]]
const inTheDraw=i=>[[3,100],[(i%4-1.5)*2.4,108-(i%3)],[(i%4-1.5)*2.8,115],[(i%4-1.5)*2.6,124]]
const across=side=>side==='west'?'east':'west'
const gunSide=g=>g.log.gun??'west'
const gunAt=g=>knolls[gunSide(g)].gun
const flank=g=>knolls[across(gunSide(g))]
// One old Maxim, with Seong-ho behind it and Sun-dal feeding. It says nothing
// before the first shot, and anybody may take it over after that.
const ours=g=>g.guns?.find(gun=>gun.id==='ours')
const laidOn=point(.4,104)
// Where the man who fires it sits.
const seatOf=g=>{
  const at=gunAt(g),yaw=bearing(at,laidOn)
  return point(at.x-.95*Math.sin(yaw),at.d-.95*Math.cos(yaw))
}
function setUp(g,ready=false){
  const {tags}=g,at=gunAt(g)
  const gun=ours(g)??emplace(g,{id:'ours',side:1,kind:'maxim',...at,yaw:bearing(at,laidOn),arc:.8,strips:size(g,14,9,7),ready:true,
    crew:[tags.mentor,tags.sunDal].filter(a=>a && able(a))})
  Object.assign(gun,{jammed:!ready,handover:ready})
}
// Nobody carries fifty pounds of iron up that slope under a cannon.
function leaveGuns(g){
  for(const gun of g.guns??[]){
    Object.assign(gun,{out:true,locked:true})
    for(const a of gun.crew) if(a.gun===gun) Object.assign(a,{gun:null,serving:null})
  }
  g.manning=null
}
const flankName=g=>across(gunSide(g))==='west'?'left':'right'

const works={
  pine:{at:()=>point(-6.2,112.8),need:42,title:'Saw the pine nearly through',label:'Pine',use:'It will fall on the first men in',done:'The pine is ready to fall'},
  logs:{at:()=>point(3.4,123.4),need:42,title:'Stack the logs',label:'Logs',use:'They will stop a rush up the lane',done:'The logs are ready to roll'},
  pit:{at:g=>flank(g).pit,need:39,title:'Dig the rifle pit',label:'Rifle pit',use:'It guards the side the gun can’t reach',done:'The rifle pit is deep enough'},
  bank:{at:()=>point(0,130.2),need:39,title:'Bank up earth across the gap',label:'Earth bank',use:'Cover for whoever crosses between the knolls',done:'There’s cover across the gap'}
}
const pairs=[['haeSu','chilBok'],['giTae','lookout']]
const both={haeSu:'Hae-su and Chil-bok',giTae:'Gi-tae and Baek'}
const size=(g,story,resistance,veteran)=>({story,veteran}[g.difficulty]??resistance)
const carrier=g=>['manSu','deokJae'].find(tag=>g.tags[tag]?.hp)
const ropeOf=id=>ropes.find(rope=>rope.id===id)
// Where he lies: by the first rope, or by the gun if nobody cut the pine.
const placeOf=g=>g.log.jobs.includes('pine') || gunSide(g)==='west'?ropeOf('pine').pegs:ropeOf('logs').pegs
const standsIn=(a,x0,x1,d0,d1)=>a.x>x0 && a.x<x1 && a.d>d0 && a.d<d1

// With nobody in front of it, a machine gun goes on hammering the ground it
// wants to keep. That holds them there, and tells them where it stands.
export function rake(gun,at){
  const b=gun.men[0]?.target,off=b?.hp>0?bearing(gun,b)-gun.yaw:Math.PI
  gun.focus=Math.abs(Math.atan2(Math.sin(off),Math.cos(off)))<gun.arc?null:{...at,y:.9}
}
// He gets down when he is shot at. He doesn't stay there all morning: a few
// breaths, and on to the next bit of cover.
export function onward(g,men,way,there,{range,rest=5}={}){
  for(const [i,a] of men.entries()){
    a.stoppedAt??=g.clock
    if(a.pause>g.clock) continue
    if(a.path){
      if(there(a) || g.clock>a.stoppedAt && meets(g,a,range)){
        Object.assign(a,{path:null,stoppedAt:g.clock})
        // He looks for cover here, not back where he came from.
        if(a.mind) a.mind.rally=point(a.x,a.d)
      }
    }else if(!there(a) && g.clock>a.stoppedAt+rest+(i%5)*.9) Object.assign(a,{path:way(i%4).filter(([,d])=>d>a.d+2),stoppedAt:g.clock+2.4})
  }
}

export const narrowsPhases=[
  {
    id:'dig',start:[-3,130.6,3.1],light:'predawn',calm:true,
    arrange(g){
      g.company(-4,134)
      Object.assign(g.log,{pot:'sunDal',jacket:'boy'})
      elders(g,-4.6,134.4)
    },
    enter(g){
      const {tags,now,log}=g
      Object.assign(tags.lee,{dest:null,guardPoint:null})
      Object.assign(now,{crews:pairs.map(men=>({men,job:null})),work:{},ease:true})
      log.gun=null
      // The last lantern is whistled back down the lane before it gets light.
      const last=g.people.filter(a=>a.side<0 && a.hp && !a.hidden)
      if(last.length) g.emit('whistle',point(4,76))
      for(const [i,a] of last.entries()){
        if(!a.calm) g.breakOff([a],[0,56])
        else Object.assign(a,{beat:null,watching:null,leaves:true,speed:2.4,pause:g.clock+.5+i,path:[[4,94],[7.4,91],[7.2,83],[0,72],[-2.6,64],[1.6+i,50]]})
      }
      for(const [tag,x,d] of [['mentor',-1.6,132],['haeSu',1.4,133.6],['chilBok',2.8,133.8],['giTae',-6,132.6],['lookout',-7.2,133.4],['sunDal',-.2,133]])
        if(tags[tag] && distance(tags[tag],{x,d})>3) g.post(tag,x,d,{guardPoint:null})
      const hill=arrive(g,hilltop.map(([x,d])=>point(x,d)),{min:26,max:70}).map(({x,d})=>[x,d])
      for(const [i,a] of muster(g,hill).entries()) g.sendOff(a.tag,[[-22,157],[-17,150],[-9,141],[-4+i*1.5,136]],{speed:2.6,pause:g.clock+4+i*1.3})
      g.talk('reunion','gun')
      g.step('gun')
    },
    gunRests(g){
      const {x,d}=g.log.gun?gunAt(g):point(-2.4,131.2)
      return [x,d,{yaw:g.log.gun?bearing(gunAt(g),laidOn):2.6}]
    },
    // What is left to do, and whether somebody is at it.
    open:g=>Object.keys(works).filter(job=>!g.log.jobs.includes(job)),
    manned:(g,job)=>g.now.crews.some(crew=>crew.job===job),
    // The job he stands at, or the one he is looking at from further off.
    meant(g){
      const {p}=g
      return this.open(g).map(job=>{
        const at=works[job].at(g),range=distance(at,p),turn=bearing(p,at)-p.yaw
        return {job,range,off:range<2.8?0:Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))}
      }).filter(({range,off})=>range<30 && off<.2).sort((a,b)=>a.off-b.off || a.range-b.range)[0]
    },
    describe(g){
      const {now,p}=g,{step}=now
      if(step==='gun') return g.mark(point(-2.4,131.2),'Take one end of the machine gun','Dong-wook has the other')
      if(step==='carry'){
        const [near]=Object.values(knolls).sort((a,b)=>distance(a.gun,p)-distance(b.gun,p))
        return g.mark(near.gun,'Choose a knoll for the machine gun','They will try to get round the other side')
      }
      if(step==='work'){
        const left=now.lightAt-g.clock,free=now.crews.some(crew=>!crew.job)
        const next=this.open(g).map(job=>works[job].at(g)).sort((a,b)=>distance(a,p)-distance(b,p))[0],meant=this.meant(g)
        return g.mark(next??placeOf(g),left>40?'Get the pass ready. A minute until light':left>20?'Get the pass ready. Half a minute until light':'Finish what you can. It’s getting light',
          meant?works[meant.job].use:free?'Look at a job and send two men':'Lend a hand with one of them')
      }
      g.mark(placeOf(g),'Get down and lie still','They’re coming up the lane')
    },
    ways(g){
      const {step}=g.now
      if(step==='carry') return Object.values(knolls).map(({gun,label})=>({...gun,y:.9,label}))
      if(step==='work') return this.open(g).map(job=>({...works[job].at(g),y:.8,label:works[job].label}))
    },
    action(g){
      const {now}=g
      if(now.step==='gun' && g.at([-2.4,131.2],2.6)) return {title:'Take one end of the machine gun',lift:true}
      if(now.step==='carry') for(const [side,{gun}] of Object.entries(knolls)) if(g.at(gun,2.8)) return {title:'Set it down here',side}
      if(now.step!=='work') return
      const meant=this.meant(g)
      if(!meant) return
      const {job,range}=meant,crew=now.crews.find(crew=>!crew.job)
      if(!this.manned(g,job) && crew) return {title:'Send '+both[crew.men[0]]+': '+works[job].label.toLowerCase(),send:job}
      if(range<2.8) return {title:works[job].title,time:3,job}
    },
    // His friend takes the other end of whatever he is doing.
    working(g,part,{job}){
      if(!job) return
      if(!g.queue.length && g.once('morning')) g.talk('morning')
      const {lee}=g.tags,{p}=g,at=works[job].at(g),k=1.7/Math.max(.5,distance(at,p))
      if(distance(lee,at)>2.8 && !lee.dest) g.post('lee',at.x+(at.x-p.x)*k,at.d+(at.d-p.d)*k,{speed:4,guardPoint:null})
    },
    use(g,{lift,side,send,job}){
      const {now,log}=g
      if(lift){
        Object.assign(now,{pair:'lee',empty:true,pace:.74})
        g.step('carry')
      }else if(side){
        Object.assign(now,{pair:null,empty:false,pace:null,lightAt:g.clock+size(g,66,54,48)})
        log.gun=side
        for(const [i,tag] of ['mentor','sunDal'].entries()) g.post(tag,...knolls[side].beside[i],{guardPoint:null})
        g.talk('laid')
        g.step('work')
        g.checkpoint()
      }else if(send){
        const crew=now.crews.find(crew=>!crew.job),at=works[send].at(g)
        crew.job=send
        for(const [i,tag] of crew.men.entries()) g.post(tag,at.x+(i?1.3:-1.3),at.d+(i?.7:-.5),{speed:4.4,guardPoint:null})
      }else if(job) this.add(g,job,3*1.6)
    },
    add(g,job,seconds){
      const {now,log}=g
      if(log.jobs.includes(job)) return
      now.work[job]=Math.min(1,(now.work[job]||0)+seconds/works[job].need)
      if(now.work[job]<1) return
      log.jobs.push(job)
      if(job==='bank') g.build('bank')
      if(job==='pit') g.build('pit-'+across(gunSide(g)))
      const crew=now.crews.find(crew=>crew.job===job)
      if(crew) crew.job=null
      g.emit('ready')
      g.noticeFor(works[job].done+(crew?'. '+both[crew.men[0]]+' can do more':''),5)
      g.checkpoint()
    },
    update(g,dt){
      const {now,tags,clock}=g
      if(!g.queue.length && g.once('leaves')){
        const back=carrier(g)
        if(back) g.bear(back,'grandmother')
        for(const [i,tag] of [back??'grandmother','dol','deokJae'].entries()) if(tags[tag] && (tag!==back || !i))
          g.sendOff(tag,[...slope.slice(0,4),rocks[tag==='manSu'?'grandmother':tag]],{speed:1.5,pause:clock+i})
      }
      if(now.step==='work'){
        for(const {men,job} of now.crews) if(job && men.some(tag=>tags[tag]?.hp && distance(tags[tag],works[job].at(g))<3)) this.add(g,job,dt)
        if(now.lightAt-clock<24) now.light='dawn'
        if(clock<now.lightAt && this.open(g).length) return
        now.light='dawn'
        for(const crew of now.crews) crew.job=null
        g.shout('coming')
        g.step('down')
        for(const [tag,[x,d]] of Object.entries(lying(g))) g.post(tag,x,d,{speed:4.4})
      }else if(now.step==='down' && (g.at(placeOf(g),2.4) && g.since>3 || g.since>16)) g.next()
    },
    // A save from before there was a gun to carry.
    restore(g){if(!g.now.crews) g.begin('dig')}
  },
  {
    id:'narrows',start:[-7.2,127.6,2.6],light:'dawn',sight:.9,
    arrange(g){
      g.company(-3,134)
      Object.assign(g.log,{pot:'sunDal',jacket:'boy',gun:'east',jobs:['pine','logs','pit']})
      g.build('pit-west')
      elders(g,...rocks.grandmother)
    },
    enter(g){
      const {tags,log,now}=g
      for(const a of g.people.filter(a=>a.side<0 && a.hp && a.leaves && g.watched(a))) a.unit='gone'
      for(const a of g.people.filter(a=>a.side<0 && a.hp && (a.hidden || a.leaves) && a.unit!=='gone')) g.remove(a)
      Object.assign(tags.lee,{dest:null,guardPoint:null,escortSide:1})
      muster(g,flank(g).spots)
      for(const [tag,[x,d]] of Object.entries(lying(g))) g.post(tag,x,d)
      setUp(g)
      g.p.grenades=2
      Object.assign(now,{waiting:true,ropes:ropes.map(rope=>rope.id).filter(id=>log.jobs.includes(id))})
      // Two men in front, a section, the officer with a second, and three with
      // a machine gun on their shoulders.
      const file=(unit,n,d)=>Array.from({length:n},(_,i)=>({unit,i,x:-1+(i%2)*1.4,d:d-Math.floor(i/2)*1.6}))
      const men=[...file('point',2,80),...file('first',size(g,5,6,7),78),...file('second',size(g,4,5,5),72),...file('gunners',size(g,2,3,4),67)]
      const halts={point:i=>[.4+i*1.4,115.6],first:i=>[1.6+(i%2)*1.7,98.4-Math.floor(i/2)*1.8],second:i=>[4.4+(i%2)*1.7,93.4-Math.floor(i/2)*1.6],gunners:i=>[7.4+(i%2)*1.4,86.4-Math.floor(i/2)*1.5]}
      for(const [n,a] of g.soldiers(men.map(({x,d})=>[x,d]),n=>({calm:true,unit:men[n].unit,exit:point(0,60),rally:point(0,118),speed:men[n].unit==='point'?2.7:1.75})).entries()){
        const {unit,i}=men[n]
        a.path=[...upTheLane,...unit==='point'?[[3,100],[1.2+i,108]]:[],halts[unit](i)]
        if(unit==='second' && !i) tags.officer=Object.assign(a,{tag:'officer',training:'officer'})
      }
      const {officer}=tags
      if(tags.taesik?.hidden) g.remove(tags.taesik)
      Object.assign(g.person('taesik','man',officer.x+1.2,officer.d+.6,0,{seed:58,activity:'interpreter'}),{path:[...upTheLane,[-1.2,99.2]],speed:1.75,leaves:false,pause:0})
      g.step('wait')
    },
    restore(g){
      if(!g.log.gun) g.begin('dig')
      else if(!ours(g)) setUp(g,!!g.now.sprung)
    },
    // Lying still under their feet. The man who climbs up to look watches where
    // he puts them.
    overlooks:(g,a)=>g.now.step==='wait' && a.unit==='point' && g.p.crouch>.6 && g.p.speed<.5,
    describe(g){
      const {step,ropes:left}=g.now
      if(step==='wait'){
        const stone=point(1.9,107.4),rope=left.includes('pine')
        // Half a step further west the logs are between him and the lane.
        if(!g.at(placeOf(g),1.3)) return g.mark(placeOf(g),'Get down beside the logs')
        return g.mark(stone,this.lead(g)<stone.d-.3?'Lie still until the first man passes the white stone':rope?'Now. Pull the rope':'Now. Fire',
          g.wary>.25?'Don’t move':g.since>9?'':rope?'The rope is the signal':'Your shot is the signal')
      }
      if(step==='lull') return g.mark(point(-4.6,133.9),'Load. Get your breath back')
      const [worst]=this.troubles(g)
      if(worst) return g.mark(worst.at,worst.title)
      // Behind the logs on whichever side of the lane he is.
      g.mark(g.p.x<1?point(-10,126.8):point(10,127.6),'Hold the pass')
    },
    // Everything that is going wrong at this moment, worst first.
    troubles(g){
      const {now,tags}=g,{haeSu}=tags,{pit}=flank(g),list=[]
      if(now.ropes.includes('logs') && g.unit('rush').some(a=>!a.retreating && a.path)) list.push({at:ropeOf('logs').pegs,title:'Roll the logs down on them',label:'Log rope'})
      if(haeSu?.hp && haeSu.downed) list.push({at:haeSu,title:'Get Hae-su out of the open',label:'Hae-su'})
      if(!now.pitLost && this.round(g).some(a=>distance(a,pit)<17)) list.push({at:pit,title:'Stop them on the '+flankName(g),label:flankName(g)==='left'?'Left knoll':'Right knoll'})
      if(now.jammed) list.push({at:gunAt(g),title:'Clear the machine gun',label:'Jammed gun'})
      return list
    },
    ways(g){
      const list=g.now.step==='hold'?this.troubles(g):[]
      return list.length>1?list.map(({at,label})=>({x:at.x,d:at.d,y:.9,label})):null
    },
    action(g){
      const {now}=g
      if(now.step!=='wait' && now.step!=='hold') return
      // Nothing between his eyes and the lane until there is something to decide.
      for(const id of now.ropes) if((now.sprung || id==='pine' && (now.did.includes('forward') || g.wary>.4)) && g.at(ropeOf(id).pegs,2.8)) return {title:id==='pine'?'Pull the rope to the pine':'Pull the rope to the logs',pull:id}
      if(now.jammed && g.at(gunAt(g),2.4)) return {title:'Clear the jammed gun',time:2.4,clear:true}
    },
    use(g,{pull,clear}){
      const {now}=g
      if(clear){
        now.jammed=ours(g).jammed=false
        return g.checkpoint()
      }
      const after=pull==='pine'?1.7:1.2
      now.ropes=now.ropes.filter(id=>id!==pull)
      now[pull+'At']=g.clock+after
      g.build(pull)
      g.crash(g.things[pull],after)
      this.spring(g,true)
    },
    lead:g=>Math.max(-Infinity,...g.unit('first').map(a=>a.d)),
    round:g=>g.unit('round').filter(a=>!a.retreating),
    fired(g){this.spring(g,true)},
    alarmed(g){this.spring(g)},
    // Everybody fires at once, or everybody fires because somebody was seen.
    spring(g,own=false){
      const {now,tags,clock}=g
      if(now.sprung) return
      const held=own && this.lead(g)>=107.1
      // Full daylight comes up over the first volleys.
      Object.assign(now,{sprung:clock,waiting:false,held,light:'sunup'})
      if(held) g.deeds.add('heldFire')
      g.shout(held?'fire':own?'soon':'trapped')
      g.volleyUntil=clock+(held?3:.4)
      // Men who are shot at out of the leaves shoot back at the leaves.
      if(held) Object.assign(g,{aimedAtPlayer:clock,warnings:40,warnUntil:clock+size(g,8,6,4)})
      setUp(g,true)
      for(const a of g.people) if(a.side>0) a.cooldown=.15+.7*Math.random()
      // The section in the draw is caught standing. The one behind it is trained
      // for this, and is behind the rocks before the echo has died away.
      for(const a of g.hostile) Object.assign(a,{path:null,pause:0,waitFor:false,calm:false,rally:point(0,120),stun:held && ['point','first'].includes(a.unit)?.5+Math.random():0})
      for(const [i,a] of g.unit('second').entries()) Object.assign(a,{spread:true,speed:4.6,path:[behind[i]]})
      for(const a of g.unit('gunners')) a.spread=true
      if(tags.taesik) g.sendOff('taesik',[[5,93],[7.4,88],[7.4,84],[0,78],[0,66]],{speed:4.6,leaves:true})
      g.step('hold')
      g.checkpoint()
    },
    update(g,dt){
      const {step}=g.now
      // The last of the patrol, on their way down through the houses. If they
      // are still there when it starts, they turn round.
      for(const a of g.unit('gone')) if(a.hidden) g.remove(a)
      else if(!a.calm) Object.assign(a,{unit:'second',leaves:false,path:null,rally:point(0,112),exit:point(0,60)})
      this.falling(g)
      if(step==='wait') this.waits(g)
      else if(step==='hold') this.holds(g,dt)
      else if(g.since>7 && !g.queue.length) g.next()
    },
    // Whoever is under a tree when it comes down.
    falling(g){
      const {now,clock,p}=g
      for(const [id,...where] of [['pine',-5.6,4.6,109.4,113.4],['logs',-3.6,3.8,118.2,123.8]]){
        if(!now[id+'At'] || clock<now[id+'At']) continue
        now[id+'At']=null
        for(const a of g.hostile){
          if(standsIn(a,...where)) g.damage(a,200,{x:a.x,d:a.d,y:.8},p)
          else if(distance(a,g.things[id])<11) Object.assign(a,{stun:1+Math.random(),path:null,waypoint:null})
        }
      }
    },
    waits(g){
      const {now,clock,p,tags,field}=g
      const [scout]=g.unit('point').filter(a=>a.calm)
      const halted=[...g.unit('first'),...g.unit('second')].every(a=>!a.path?.length)
      if(this.lead(g)>121.4) return g.alarm(p,80)
      if(halted && g.once('call')){
        const {sign,scuffed}=g.log
        g.talk(!sign || scuffed?'callNobody':sign==='jun'?'callJun':'callLee','callA')
      }
      if(scout && !scout.path?.length && now.did.includes('call') && g.once('climb')){
        const way=bearing(p,point(0,117)),{x,d}=now.spot=field.nearest(p.x+1.9*Math.sin(way),p.d+1.9*Math.cos(way))
        Object.assign(scout,{path:[[(scout.x+x)/2,(scout.d+d)/2,.8],[x,d]],speed:1.5})
      }
      if(now.spot && scout && !now.lookedAt && distance(scout,now.spot)<1.2){
        now.lookedAt=clock
        Object.assign(scout,{path:null,watching:bearing(scout,p)+.5})
        g.voice=scout
        g.shout('who')
      }
      const looked=now.lookedAt?clock-now.lookedAt:0
      if(looked>3 && scout && !now.did.includes('goes')) scout.watching=bearing(scout,p)-.35
      if(looked>5.5 && g.once('goes')){
        g.talk('wind','callC')
        if(scout) Object.assign(scout,{watching:null,path:[[-3,120],[1,116.6]],speed:1.9})
      }
      // Whether or not anybody came back to say so, they come on in the end.
      if(halted && (looked>9 && !g.queue.length || g.since>70) && g.once('forward')){
        g.talk('forward')
        for(const [i,a] of g.unit('first').entries()) Object.assign(a,{path:[[1.4,103],[1.2,109.6],[.4,116],[0,124.5]].map(([x,d])=>[x+(i%2)*1.3-.6,d]),speed:1.45,pause:clock+1+Math.floor(i/2)*1.1+(i%2)*.4})
        for(const [i,a] of g.unit('second').entries()) Object.assign(a,{path:[[1.6+(i%2)*1.6,103.4-Math.floor(i/2)*1.8]],speed:1.45,pause:clock+4+i*.4})
        if(tags.taesik) tags.taesik.path=[[4.6,97.6]]
      }
    },
    // What trained soldiers do about it, and where that hurts.
    holds(g,dt){
      const {now,tags,clock}=g,t=clock-now.sprung,pace=size(g,1.3,1,.85)
      const {officer,haeSu}=tags
      // Three seconds of it go as planned. After that everybody is afraid.
      now.drill=t<3?1:size(g,1.8,2.3,2.6)
      now.scatter=t<14?size(g,2.4,1.9,1.5):size(g,1.7,1.4,1.15)
      if(t>7*pace && !g.queue.length && officer?.hp && !officer.retreating && g.once('spread')) g.talk('spread')
      // Without him it takes them longer to agree on anything.
      const late=officer?.hp?0:9
      if(t>15*pace+late && g.unit('gunners').length && g.once('gunners')){
        // Two carry it between them, and the third brings what it eats.
        const crew=g.unit('gunners')
        for(const a of crew) Object.assign(a,{path:null,rally:null})
        emplace(g,{id:'theirs',...nest,yaw:-.2,arc:.8,crew}).spoke=true
      }
      const theirs=g.guns.find(gun=>gun.id==='theirs' && gun.state==='up' && !gun.out)
      if(theirs){
        if(g.once('mg')) g.shout('mg')
        rake(theirs,point(11*Math.sin(clock*.4),127.4))
      }
      if(t>14*pace+late && g.once('third')) this.third(g,size(g,4,6,7))
      // A company has more sections than two. Another starts up the lane whenever
      // the draw goes quiet.
      if(t>26*pace && !now.rushAt && clock>(now.moreAt??0) && (now.sections??0)<3 && g.hostile.length<size(g,3,5,7)){
        now.sections=(now.sections??0)+1
        now.moreAt=clock+13*pace
        this.third(g,size(g,3,5,6))
      }
      if(t>20*pace+late && g.once('flank')) this.flank(g)
      if(now.flankAt<clock && g.once('called')){
        g.shout(across(gunSide(g))==='west'?'aroundWest':'aroundEast')
        if(g.p.grenades) g.noticeFor('G throws a grenade',7)
      }
      const {pit,way}=flank(g)
      onward(g,this.round(g),way,a=>distance(a,pit)<12)
      this.pit(g,dt)
      if(t>33*pace && g.once('jam')){
        Object.assign(now,{jammed:true,jamAt:clock})
        ours(g).jammed=true
        g.manning=null
        if(!g.queue.length) g.talk('jam')
      }
      // Seong-ho gets it going himself in the end.
      if(now.jammed && clock-now.jamAt>40) now.jammed=ours(g).jammed=false
      if(t>46*pace && haeSu?.hp && !haeSu.downed && g.once('runs')){
        const to=gunAt(g)
        g.sendOff('haeSu',[[to.x>0?-1.4:1.4,131],[to.x*.8,130]],{speed:3.8})
        now.runsAt=clock
      }
      this.haeSu(g)
      if(t>74*pace && !(this.round(g).length>2 && t<96*pace) && g.once('rush')) this.rush(g)
      this.rushing(g)
      if(now.rushAt && clock>now.rushAt+8 && (g.unit('rush').filter(a=>!a.retreating).length<3 || clock>now.rushAt+48)) this.lull(g)
    },
    // The rest of the company has heard it and comes up from rock to rock.
    third(g,n){
      g.soldiers(Array.from({length:n},(_,i)=>[2+(i%3)*1.5,80-Math.floor(i/3)*1.6]),i=>({unit:'third',speed:3.6,rally:point(0,118),exit:point(0,60),grenades:i===1?1:0,path:[...upTheLane,behind[(i+2)%behind.length]]}))
    },
    flank(g){
      const {round,way,pit,exit}=flank(g)
      g.soldiers(round.slice(0,size(g,4,5,6)),i=>({unit:'round',path:way(i),speed:3.1,rally:pit,exit,grenades:i%2}))
      g.now.flankAt=g.clock+5
      g.checkpoint()
    },
    // The knoll the gun can't cover. A shallow scrape doesn't hold long.
    pit(g,dt){
      const {now,tags,log,p}=g,{pit,exit}=flank(g),men=this.round(g)
      if(!now.did.includes('flank') || now.pitLost || now.did.includes('pitHeld')) return
      const near=men.filter(a=>distance(a,pit)<13)
      if(near.length && !log.jobs.includes('pit') && g.once('shallow')){
        const him=standing(g).find(a=>distance(a,pit)<8 && !a.downed)
        if(him) g.strikeDown(near[0],him,200)
      }
      const ours=['rifle0','rifle1','giTae','lookout'].filter(tag=>tags[tag] && able(tags[tag]) && distance(tags[tag],pit)<9).length+(distance(p,pit)<10?2:0)
      now.pressed=near.length>ours?(now.pressed||0)+dt:Math.max(0,(now.pressed||0)-dt)
      if(men.length<=size(g,2,1,1)){
        g.breakOff(men,[exit.x,exit.d])
        g.once('pitHeld')
        g.checkpoint()
      }else if(now.pressed>10){
        now.pitLost=true
        g.shout('pitLost')
        for(const a of men) Object.assign(a,{path:null,guardPoint:g.field.nearest(pit.x+(a.x-pit.x)*.4,pit.d+1)})
        for(const [i,tag] of ['giTae','lookout','rifle0','rifle1'].entries()) if(tags[tag] && able(tags[tag])) g.post(tag,-5+i*1.3,134,{speed:4.6})
      }
    },
    // With belts for the gun, across open ground.
    haeSu(g){
      const {now,tags,clock}=g,{haeSu}=tags
      if(!now.runsAt || !haeSu) return
      if(!now.did.includes('hit')){
        const out=clock-now.runsAt
        if(out>9){
          // The belts are where they were wanted.
          ours(g).strips+=6
          return void g.once('hit')
        }
        if(Math.abs(haeSu.x)>2.6) return
        const shooter=g.hostile.filter(a=>!a.calm && g.field.visible(a,haeSu,1.5,1.1)).sort((a,b)=>distance(a,haeSu)-distance(b,haeSu))[0]
        if(!shooter) return
        g.once('hit')
        Object.assign(haeSu,{vital:false,path:null,dest:null})
        g.strikeDown(shooter,haeSu,20)
        haeSu.blood=size(g,60,44,34)*(g.log.jobs.includes('bank')?1.4:1)
        goDown(g,haeSu)
        g.shout('haeSuHit')
        g.checkpoint()
      }else if(!haeSu.hp && !g.log.lost?.includes('haeSu')){
        g.lose('haeSu')
        g.shout('haeSu')
      }else if(haeSu.hp && haeSu.blood===null && !haeSu.downed && g.once('safe')){
        Object.assign(haeSu,{vital:true,wound:1})
        g.post('haeSu',-4.4,134,{speed:3})
        ours(g).strips+=6
        g.shout('haeSuSafe')
        g.checkpoint()
      }
    },
    rush(g){
      const {now,clock}=g
      g.emit('whistle',point(4,86))
      now.rushAt=clock
      g.soldiers(Array.from({length:size(g,5,7,9)},(_,i)=>[4+(i%3)*1.4,82-Math.floor(i/3)*1.5]),i=>({unit:'rush',speed:4.1+(i%3)*.15,rally:point(0,128),exit:point(0,60),
        path:[...upTheLane,[3,100],[1+(i%3-1)*1.4,108],[(i%3-1)*1.6,116],[(i%3-1)*2,125]]}))
      g.checkpoint()
    },
    rushing(g){
      const {now}=g,men=g.unit('rush').filter(a=>!a.retreating)
      if(!now.rushAt) return
      if(men.some(a=>a.d>97) && g.once('all')) g.shout(now.ropes.includes('logs')?'rushRope':'rush')
      for(const a of men) if(a.path && a.d>119) a.path=null
    },
    // They pull back, and that is worse.
    lull(g){
      g.emit('whistle',point(4,86))
      g.breakOff(g.hostile,[0,60])
      g.now.jammed=ours(g).jammed=false
      g.shout('lull')
      g.step('lull')
      g.checkpoint()
    }
  },
  {
    // Half of them shoot while the other half runs, up a slope that a mountain
    // gun has begun to find.
    id:'turns',start:[-6.4,132.4,2.9],light:'sunup',rain:.2,
    arrange(g){
      g.company(-3,134)
      Object.assign(g.log,{pot:'sunDal',jacket:'boy',gun:'east',jobs:['pine','logs','pit']})
      elders(g,...rocks.grandmother)
      muster(g,flank(g).spots)
    },
    enter(g){
      const {tags,now}=g
      Object.assign(now,{falls:0,shellAt:g.clock+9})
      for(const [i,tag] of upper(g).entries()){
        if(tags[tag].downed) g.revive(tags[tag],60)
        // Gi-tae is the last to get up from where he lay.
        g.sendOff(tag,tag==='giTae'?[[-6.4,136.6],[-8.6,140]]:[...slope.slice(1,3).map(([x,d])=>[x+(i%3)*.8,d]),perches[i%perches.length]],{speed:3.4,pause:g.clock+(tag==='giTae'?6:i*.7)})
      }
      // Seong-ho has a company to move. The gun is Jun-seo's.
      setUp(g,true)
      for(const a of ours(g).crew) if(a.gun) Object.assign(a,{gun:null,serving:null})
      Object.assign(ours(g),{crew:[],men:[],strips:Math.max(ours(g).strips,6)})
      for(const [i,tag] of lower(g).entries()){
        if(tags[tag].downed) g.revive(tags[tag],60)
        g.post(tag,...[[-5,134],[-2.6,134],[-8.4,129.4],[-6,130.4]][i],{speed:3.6})
      }
      Object.assign(tags.lee,{dest:null,guardPoint:null})
      g.soldiers(Array.from({length:size(g,6,10,12)},(_,i)=>[2+(i%3)*1.6,84-Math.floor(i/3)*1.6]),i=>({unit:'chase',grenades:i%4===1?1:0,speed:3+(i%3)*.3,rally:point(0,112),exit:point(0,62),
        path:[...upTheLane,...inTheDraw(i)]}))
      g.talk('turns')
      g.step('cover')
    },
    // A shell in the air isn't in a save. If it never came down it comes again.
    restore(g){
      const {now,log,tags}=g,landed={chilBok:tags.chilBok?.activity==='blind',giTae:now.gi,mentor:log.hand}
      now.did=now.did?.filter(id=>!['chilBok','giTae','mentor'].some(who=>id==='who'+who && !landed[who]))
    },
    describe(g){
      const {step,gi}=g.now
      const hint=g.shells.some(s=>!s.burst && distance(s,g.p)<7)?'Shell. Move':''
      if(step==='cover') return g.manning?g.mark(point(1,112),'Keep their heads down while Baek’s half climbs',hint):g.mark(seatOf(g),'Take the machine gun. Cover Baek’s half',hint)
      if(gi==='down') return g.mark(g.tags.giTae,'Get Gi-tae up the hill',hint)
      g.mark(point(-16.6,149.4),g.lean?'Up to the rocks with him':'Run for the rocks',hint)
    },
    action(g){
      if(g.now.gi==='down' && g.beside(g.tags.giTae,2.3)) return {title:'Get him on your shoulder',lift:true}
    },
    use(g){
      g.now.gi='carried'
      g.support(g.tags.giTae)
      g.checkpoint()
    },
    burst(g,s){
      const {chilBok,giTae,sunDal,mentor}=g.tags,{now}=g
      // Whoever was already down has to get up again as well.
      const hurt=(a,props)=>{
        if(a.downed) g.revive(a,60)
        Object.assign(a,{wound:1,vital:true,hp:Math.max(40,a.hp),...props})
      }
      if(s.who==='chilBok' && chilBok?.hp){
        hurt(chilBok,{activity:'blind'})
        g.talk('lights')
      }else if(s.who==='giTae' && giTae?.hp){
        hurt(giTae,{path:null,dest:null,down:1,rising:false,mending:0,lying:true,guardPoint:null})
        Object.assign(now,{gi:'down',giAt:g.clock})
        g.shout('leg')
      }else if(s.who==='mentor' && mentor?.hp){
        hurt(mentor)
        g.log.hand=true
        if(sunDal?.hp) hurt(sunDal)
        g.talk('hand')
      }
    },
    // One over, one short, and the third where he is. Whoever has counted them
    // is somewhere else by then.
    guns(g){
      const {now,p,tags,clock}=g
      if(clock<now.shellAt) return
      const n=now.falls++,turn=n%3
      if(turn===2) g.shell(p,.5)
      else g.shell(point(p.x+(turn?4:-3),p.d+(turn?-9:9)),1)
      now.shellAt=clock+(turn===2?size(g,5,3.8,3):2.2)
      if(n===1) g.shout('bracket')
      for(const [who,from,step] of [['chilBok',2,'cover'],['giTae',4,'run'],['mentor',7,'run']]){
        const a=tags[who]
        if(n<from || now.step!==step || !a?.hp || !g.once('who'+who)) continue
        g.shell(point(a.x+2,a.d-1),.3)
        g.shells.at(-1).who=who
        return
      }
    },
    update(g){
      const {now,p,tags,clock}=g,{giTae,lookout}=tags
      this.guns(g)
      onward(g,g.unit('chase').filter(a=>!a.retreating),inTheDraw,a=>a.d>(now.step==='cover'?112:122))
      if(now.step==='cover' && g.since>21 && !g.queue.length){
        g.shout('runUp')
        leaveGuns(g)
        for(const [i,tag] of lower(g).entries()) g.sendOff(tag,[...slope.slice(1,3).map(([x,d])=>[x+(i%3)*.8,d]),rocks[tag]],{speed:3.4,pause:clock+1+i*.8})
        g.step('run')
        g.checkpoint()
      }
      // Nobody is left on the hill.
      if(now.gi==='down' && clock-now.giAt>18 && distance(p,giTae)>4){
        now.gi='carried'
        g.bear('lookout','giTae')
        g.sendOff('lookout',[[-12,145],rocks.lookout],{speed:2.2})
      }
      if(now.step==='run' && now.gi==='carried' && g.at([-16.6,149.4],4) && !g.queue.length) g.next()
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
      // They share out what they have left.
      if(g.reserve.long<36){
        g.reserve.long=36
        g.emit('ready')
      }
      log.hand=true
      for(const tag of ['lookout','manSu','sunDal','deokJae']) if(tags[tag]?.bears) g.unbear(tag)
      for(const [tag,[x,d]] of Object.entries(rocks)) if(tags[tag]?.hp){
        const a=tags[tag]
        a.lying=false
        if(a.downed) g.revive(a,60)
        else if(a.down && !a.spent) a.rising=true
        Object.assign(a,{dest:g.field.nearest(x,d),path:null,guardPoint:null,pinned:false,speed:2.4})
      }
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
      if(step==='choose'){
        // They sit close together. It is the one he is looking at.
        const turn=tag=>Math.cos(bearing(g.p,tags[tag])-g.p.yaw)
        const [tag]=['giTae','sunDal'].filter(tag=>g.beside(tags[tag],2.1)).sort((a,b)=>turn(b)-turn(a))
        if(tag) return {title:tag==='giTae'?'Bandage Gi-tae’s leg':'Bandage Sun-dal’s arm',time:3.2,patient:tag,dress:tag}
      }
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

// Who lies where when the column comes up the lane.
function lying(g){
  const gun=knolls[gunSide(g)],{spots}=flank(g)
  return {mentor:gun.beside[0],sunDal:gun.beside[1],rifle2:gun.spots[2],rifle0:spots[0],rifle1:spots[1],lookout:spots[2],giTae:spots[3],haeSu:[-4.4,133.9],chilBok:[-2.4,133.9],namIl:[1.4,131.8]}
}
// The halves they fall back in.
const perches=[[-13,143.5],[-10,141.5],[-14.6,146.4],[-11.6,143]]
const here=(g,tags)=>tags.filter(tag=>g.tags[tag]?.hp)
const upper=g=>here(g,['lookout','haeSu','chilBok','namIl','rifle0','giTae'])
const lower=g=>here(g,['mentor','sunDal','rifle1','rifle2'])
