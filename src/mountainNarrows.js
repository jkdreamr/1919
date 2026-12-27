import {distance,point} from './field.js'
import {lengthOf,progress} from './march.js'
import {writeName} from './rosterNames.js'

// The draw north of Pine Hollow. Two jobs before light, then a fight that is
// over when an old woman has walked up a hill, not when the road is empty.
const jobs={
  logs:{at:point(3.4,123.4),title:'Roll the logs across the lane',by:'lee',spot:[1.6,123.6],talk:'morning',label:'Logs across the lane'},
  pine:{at:point(-6.2,112.8),title:'Cut the pine nearly through',by:'haeSu',spot:[-7.6,113.8],talk:'mill',label:'Cut the pine'},
  west:{at:point(-9.4,126),title:'Bank up earth on the west knoll',by:'lee',spot:[-7.8,126.6],talk:'twigs',label:'Dig in on the west knoll'},
  east:{at:point(10,126.8),title:'Bank up earth on the east knoll',by:'lee',spot:[11.6,127.2],talk:'twigs',label:'Dig in on the east knoll'}
}
const slope=[[-4.6,134.4],[-7,138],[-12,145],[-17,150],[-22,157]]
const climb=lengthOf(slope)
const upTheLane=[[-2.6,65],[0,72],[0,80],[7.4,84],[7.4,92],[3,100],[0,108],[0,116],[0,124]]
const rocks={mentor:[-14.8,149],lookout:[-19.6,154.6],lee:[-15.6,151.4],giTae:[-17.4,152.6],chilBok:[-19.2,151.6],sunDal:[-20,149.4],
  namIl:[-21.8,155],manSu:[-21.4,157.6],deokJae:[-20.4,157.4],grandmother:[-21.6,152.6],doli:[-20.6,153.4]}
const size=(g,story,resistance,veteran)=>({story,veteran}[g.difficulty]??resistance)
const done=(g,job)=>g.log.jobs.includes(job==='west'||job==='east'?'bank':job)

export const narrowsPhases=[
  {
    id:'dig',start:[-3,130.6,3.1],light:'predawn',calm:true,
    arrange(g){
      g.company(-4,134)
      Object.assign(g.log,{pot:'sunDal',jacket:'boy'})
      g.person('grandmother','woman',-4.6,134.4,0,{seed:226,activity:'halmoni'})
      g.person('doli','child',-5.6,135.4,0,{seed:204,activity:'boy'})
    },
    enter(g){
      const {tags}=g
      Object.assign(tags.lee,{dest:null,guardPoint:null})
      // Anyone the lanterns held up is here by now, or will be in a moment.
      for(const [tag,x,d] of [['doli',-5.6,135.2],['mentor',-3.2,133.4],['haeSu',1.4,133.6]]) if(tags[tag] && distance(tags[tag],{x,d})>9) g.post(tag,x,d,{guardPoint:null})
      if(g.log.lost?.length) return
      g.step('meet')
    },
    describe(g){
      const {step}=g.now
      if(step==='meet') return g.mark(g.tags.mentor,'')
      if(step==='ready') return g.mark(point(-3,131),'Get into place before they come')
      const [,job]=Object.entries(jobs).filter(([name])=>!done(g,name)).sort(([,a],[,b])=>distance(a.at,g.p)-distance(b.at,g.p))[0]
      g.mark(job.at,'Give them a wall to stop behind',(2-g.log.jobs.length)+(g.log.jobs.length?' more job':' jobs')+' before light')
    },
    ways(g){
      if(g.now.step!=='work') return
      return Object.entries(jobs).filter(([name])=>!done(g,name)).map(([,job])=>({...job.at,y:.8,label:job.label}))
    },
    action(g){
      if(g.now.step!=='work') return
      const found=Object.entries(jobs).find(([name,job])=>!done(g,name) && g.at(job.at,2.5))
      if(found) return {title:found[1].title,time:6,job:found[0]}
    },
    // The other pair of hands comes over, and the talk goes on over the work.
    working(g,part,{job}){
      const {by,spot,talk}=jobs[job]
      g.now.job={name:job,part}
      if(g.once('go'+job)) g.post(by,...spot,{speed:4,guardPoint:null})
      if(part>.12 && g.once(talk)) g.talk(talk)
    },
    use(g,{job}){
      const bank=job==='west'||job==='east'
      g.log.jobs.push(bank?'bank':job)
      if(bank){
        g.log.side=job==='west'?-1:1
        g.build('bank-'+job)
      }else if(job==='logs') g.build('logs')
      g.now.job=null
      g.now.light=g.log.jobs.length>1?'dawn':'predawn'
      if(g.log.jobs.length<2) return g.checkpoint()
      g.step('ready')
    },
    update(g){
      const {now}=g
      if(now.step==='meet'){
        if(g.once('reunion')) g.talk('reunion')
        if(g.queue.length) return
        if(g.once('before')) return g.talk('before')
        g.step('work')
      }else if(now.step==='ready' && !g.queue.length){
        if(g.once('until')) return g.talk('until')
        g.next()
      }
    }
  },
  {
    id:'narrows',start:[-8.6,128.4,2.9],light:'dawn',
    arrange(g){
      g.company(-3,134)
      Object.assign(g.log,{pot:'sunDal',jacket:'boy',jobs:['pine','bank'],side:-1})
      g.build('bank-west')
      g.person('grandmother','woman',-4.6,134.4,0,{seed:226,activity:'halmoni'})
      g.person('doli','child',-5.6,135.4,0,{seed:204,activity:'boy'})
    },
    enter(g){
      const {tags,log,now}=g
      Object.assign(tags.lee,{dest:null,guardPoint:null,escortSide:1})
      g.post('mentor',-3.4,134)
      g.post('haeSu',2.6,123.6)
      g.post('giTae',10.4,129)
      g.post('chilBok',12.4,128.8)
      g.post('lookout',-11.8,131.4)
      g.post('namIl',-6.4,132.6)
      if(tags.manSu){
        g.bear('manSu','grandmother')
        g.talk('ox')
      }else g.bear('sunDal','grandmother')
      now.waiting=!log.warned
      now.climb=0
      for(const [i,tag] of ['manSu','sunDal','doli','deokJae'].entries()) if(tags[tag]) g.sendOff(tag,slope.map(([x,d])=>[x+i*.7-1,d-i*.8]),{speed:.36,pause:g.clock+i*1.1})
      const count=size(g,7,10,12)
      const places=Array.from({length:count},(_,i)=>[-3.4+(i%2)*1.3,61-Math.floor(i/2)*1.8])
      const half=Math.ceil(count/2)
      g.soldiers(places,i=>({calm:!log.warned,speed:1.42,unit:i<half?'van':'rear',watch:false,
        path:log.warned?upTheLane.slice(0,-3):upTheLane.map(([x,d])=>[x+(i%2)*1.2-.6,d]),exit:point(0,60),rally:point(0,125)}))
      g.step('wait')
    },
    describe(g){
      const {step,climb:part,pinned}=g.now
      const {grandmother}=g.tags
      if(step==='wait') return g.mark(point(0,112),g.log.warned?'Hold them off the slope':'Let them come right in',g.log.warned?'They know you’re here':'Your first shot starts it')
      if(step==='hold') return g.mark(point(0,113),pinned?'They’re shooting at the slope. Push them back':'Buy Grandmother Kwak the top of the hill',
        pinned?'She can’t move until those rifles look somewhere else':part>.75?'Nearly over':part>.45?'Halfway up':'')
      g.mark(point(-17,150),'Get up the hill after them',grandmother?'':'')
    },
    alarmed(g){
      if(g.now.step==='wait') this.spring(g)
    },
    spring(g){
      const {now,log}=g
      now.waiting=false
      now.sprung=g.clock
      g.queue.length=0
      if(!log.warned) g.volleyUntil=g.clock+2.4
      for(const a of g.hostile){
        a.path=null
        a.rally=point(0,124)
        // Men behind the tree have to find their way round it.
        if(a.unit==='rear' && log.jobs.includes('pine')) Object.assign(a,{path:[[a.x,a.d,9],[a.x<2?-6.4:8,109]]})
      }
      if(log.jobs.includes('pine')){
        g.build('pine')
        g.emit('timber',g.things.pine)
        g.shout('timber')
        for(const a of g.hostile) if(Math.abs(a.d-111.4)<2 && a.x<5) g.damage(a,90,{x:a.x,d:a.d,y:1.4},g.tags.haeSu)
      }
      g.step('hold')
      g.checkpoint()
    },
    burst(g,s){
      const {chilBok}=g.tags
      if(!s.first || !chilBok?.hp) return
      Object.assign(chilBok,{wound:1,activity:'blind',vital:true,hp:Math.max(40,chilBok.hp),downed:false})
      g.shout('lights')
      g.sendOff('chilBok',[[7,134],[-3,137.4],...slope.slice(2,4)],{speed:1.5,pause:g.clock+2})
    },
    update(g){
      const {now,p,tags,log,clock}=g
      const enemies=g.hostile
      if(now.step==='wait'){
        const head=Math.max(...enemies.map(a=>a.d))
        if(!log.warned && head>94 && g.once('still')) g.talk('still')
        if(log.warned?enemies.some(a=>distance(a,p)<40 && g.field.visible(p,a,p.y,1.2)):head>116.4) this.spring(g)
        return
      }
      const t=clock-now.sprung
      const climbers=['grandmother','manSu','sunDal','doli','deokJae'].map(tag=>tags[tag]).filter(a=>a && !a.hidden)
      if(now.step==='hold'){
        // Anyone with a clear shot at the slope and a steady hand stops them.
        const lead=tags[tags.grandmother.borne]??tags.grandmother
        now.climb=Math.max(now.climb,progress(slope,lead,now.climb*climb).at/climb)
        const watching=enemies.filter(a=>!a.calm && !(a.mind?.pressure>.3) && distance(a,lead)<44 && g.field.visible(a,lead,1.5,1.1)).length
        now.sight=watching>(size(g,2,1,1))?(now.sight||0)+.0167:Math.max(0,(now.sight||0)-.03)
        now.pinned=now.sight>.5
        for(const a of climbers){
          a.pinned=now.pinned
          if(now.pinned) a.duckUntil=clock+.6
        }
        if(now.climb>.5 && g.once('halfway')) g.talk('halfway')
        // The gun ranges on whoever has been standing still.
        if(t>11 && !(now.shellAt>clock)){
          const first=g.once('gun')
          now.shellAt=clock+size(g,26,16,11)+Math.random()*4
          g.shell(first?tags.chilBok:p,first?.5:2.6)
          if(first){
            g.shells.at(-1).first=true
            g.shout('shell')
          }
        }
        if(t>32 && g.once('round')){
          const east=p.x>1
          now.east=east
          const spots=(east?[[21,99],[22.4,97],[20,95.6],[21.6,94],[23,93]]:[[-25,96],[-23.6,94],[-26,92.6],[-24.4,91],[-26.6,90]]).slice(0,size(g,3,4,5))
          g.soldiers(spots,i=>({unit:'round',path:east?[[21,106],[20.6,119+i],[17,127+i]]:[[-24.6,108],[-22.6,119-i],[-18.6,127-i]],speed:3,rally:point(p.x,p.d+3),exit:east?point(21,88):point(-24,84)}))
          now.shoutAt=clock+4.5
          g.checkpoint()
        }
        if(now.shoutAt<clock && g.once('called')) g.shout(now.east?'aroundEast':'aroundWest')
        for(const a of g.unit('round')) if(a.path && distance(a,p)<30 && g.field.visible(a,p,1.5,1.2)) a.path=null
        this.haeSu(g,t)
        if((now.climb>.6 || t>85) && t>50 && g.once('push')){
          g.soldiers([[-3,66],[-1.6,65],[-3.2,63.6],[-1.4,62.6],[-3,61],[-1.4,60],[-3,58.6]].slice(0,size(g,3,5,7)),{unit:'push',path:[[0,72],[0,80],[7.4,84],[7.4,92],[4,99]],speed:3.4,rally:point(0,127),exit:point(0,60)})
          now.pushAt=clock+7
          g.checkpoint()
        }
        if(now.pushAt<clock && g.once('comes')) g.shout('push')
        if(now.pushAt+9<clock && g.once('hand')){
          const {mentor}=tags
          const shooter=enemies.find(a=>!a.path && g.field.visible(a,mentor,1.5,1.2)) || enemies.find(a=>!a.path)
          if(shooter){
            mentor.wound=1
            g.strikeDown(shooter,mentor,24)
            g.talk('hand')
          }
          log.hand=true
        }
        if(now.climb>.985 || climbers.every(a=>!a.path?.length)) this.pull(g)
      }else{
        for(const a of enemies) if(a.unit!=='round' && p.d>140) a.guardPoint??=point(a.x,Math.min(a.d,128))
        const clear=p.d>142 && p.x<-8
        if(clear && g.once('gone')) g.breakOff(enemies,[0,70])
        if(g.at([-17,150],7) && g.since>3) g.next()
      }
    },
    // He is up behind the logs, where the men coming round can see him first.
    haeSu(g,t){
      const {haeSu}=g.tags
      if(!haeSu?.hp || t<40 || g.now.did.includes('haeSu')) return
      const shooter=g.unit('round').concat(g.hostile).find(a=>!a.calm && !a.path?.length && distance(a,haeSu)<40 && g.field.visible(a,haeSu,1.5,1.1))
      if(!shooter) return
      Object.assign(haeSu,{vital:false,downed:false})
      g.strikeDown(shooter,haeSu,200)
      g.lose('haeSu')
      g.shout('haeSu')
    },
    pull(g){
      const {tags}=g
      g.step('pull')
      g.now.climb=1
      g.shells.length=0
      g.shout('over')
      const {haeSu,giTae}=tags
      if(haeSu?.hp && !g.log.lost?.includes('haeSu')){
        const shooter=g.hostile[0]
        Object.assign(haeSu,{vital:false,downed:false})
        if(shooter) g.strikeDown(shooter,haeSu,200)
        else haeSu.hp=0
        g.lose('haeSu')
        g.talk('haeSu')
      }
      g.log.hand=true
      const shooter=g.hostile.find(a=>g.field.visible(a,giTae,1.5,1.1))
      if(shooter) g.strikeDown(shooter,giTae,30)
      Object.assign(giTae,{wound:1,leg:true,hp:60,downed:false,down:0,vital:true})
      g.talk('leg')
      g.bear('lookout','giTae')
      const up=slope.slice(1,3)
      for(const [i,tag] of ['lookout','namIl','mentor','lee'].entries()){
        const a=tags[tag]
        if(!a) continue
        if(a.downed) g.revive(a,60)
        g.sendOff(tag,[...up.map(([x,d])=>[x+i*.5,d]),rocks[tag]],{speed:tag==='lookout'?1.9:3.1,pause:g.clock+(tag==='lee'?6:i*1.4)})
      }
      for(const tag of ['chilBok','sunDal','manSu','doli','deokJae']) if(tags[tag]) Object.assign(tags[tag],{pinned:false,path:[...(tags[tag].path??[]),rocks[tag]],speed:1.8})
      g.coverFire(7)
      g.checkpoint()
    }
  },
  {
    id:'overhang',start:[-15.6,147,.2],quiet:true,light:'rainy',rain:.55,
    arrange(g){
      g.log.lost=['haeSu']
      Object.assign(g.log,{pot:'sunDal',jacket:'boy',hand:true})
      g.company(-17,151)
      g.person('grandmother','woman',-21.6,152.6,0,{seed:226,activity:'halmoni'})
      g.person('doli','child',-20.6,153.4,0,{seed:204,activity:'boy'})
    },
    enter(g){
      const {tags}=g
      for(const a of g.hostile) g.breakOff([a],[0,70])
      g.shells.length=0
      for(const tag of ['lookout','manSu','sunDal']) if(tags[tag]?.bears) g.unbear(tag)
      for(const [tag,[x,d]] of Object.entries(rocks)) if(tags[tag]) Object.assign(tags[tag],{dest:g.field.nearest(x,d),path:null,guardPoint:null,pinned:false,speed:2.4,wait:null})
      Object.assign(tags.giTae,{wound:1,vital:true,hp:60})
      Object.assign(tags.sunDal,{wound:1})
      Object.assign(tags.chilBok,{wound:1,activity:'blind'})
      g.step('count')
    },
    describe(g){
      const {step}=g.now
      if(step==='count') g.mark(g.tags.mentor,'')
      else if(step==='choose') g.mark(g.tags.giTae,'One roll of bandage is left','Gi-tae’s leg, or Sun-dal’s arm')
      else if(step==='eyes') g.mark(g.tags.chilBok,'Cover Chil-bok’s eyes')
      else g.mark(g.tags.mentor,step==='book'?'Write down who isn’t here':'')
    },
    ways(g){
      if(g.now.step!=='choose') return
      return [{x:g.tags.giTae.x,d:g.tags.giTae.d,y:.7,label:'Gi-tae’s leg'},{x:g.tags.sunDal.x,d:g.tags.sunDal.d,y:.7,label:'Sun-dal’s arm'}]
    },
    action(g){
      const {step}=g.now,{tags}=g
      if(g.queue.length && step!=='eyes') return
      if(step==='choose') for(const [tag,title] of [['giTae','Bandage Gi-tae’s leg'],['sunDal','Bandage Sun-dal’s arm']])
        if(g.beside(tags[tag],2.1)) return {title,time:3.2,patient:tag,dress:tag}
      if(step==='eyes' && g.beside(tags.chilBok,2.2)) return {title:'Tie your scarf over his eyes',time:2.8,patient:'chilBok',eyes:true}
      if(step==='book' && g.beside(tags.mentor,2.4)) return {title:'Take the book',book:true}
    },
    use(g,{dress,eyes,book}){
      if(dress){
        g.log.dressed=dress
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
        g.talk('taught')
      })
    },
    restore(g){if(g.now.step==='writing') g.step('book')},
    update(g){
      const {now,tags}=g
      for(const tag of ['giTae','chilBok','sunDal']) if(tags[tag] && !tags[tag].dest) tags[tag].seated=true
      if(g.queue.length) return
      if(now.step==='count'){
        if(g.age<1.4) return
        if(g.once('short')) return g.talk('short')
        g.talk('oneRoll')
        g.step('choose')
      }else if(now.step==='eyes'){
        if(distance(tags.chilBok,g.p)<4 && g.once('candles')) g.talk('candles')
      }else if(now.step==='call'){
        if(g.once('yourHand')) return g.talk('yourHand')
        g.step('book')
      }else if(now.step==='taught') g.next()
    }
  }
]
