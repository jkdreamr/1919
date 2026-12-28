import {inView} from './arrivals.js'
import {distance,point} from './field.js'
import {halt,march} from './march.js'
import {elders} from './mountainHollow.js'
import {cairn,extra,hearth} from './mountainPlaces.js'
import {writeName} from './rosterNames.js'
import {farbank} from './mountainCrossing.js'
import {newlyLost,standing} from './riflemen.js'

// Down the far side with one arm round Dong-wook, and the morning after.
const down=[[41,243],[36,253],[27,261],[18.6,264.6],[10,272],[3,281],[-1.6,290],[.6,297.4]]
const bench=point(39.4,245.6)
const behindHut=[[-1.6,290],[-3.4,295],[-3.4,307],[-9,308.4]]
const everyone=['mentor','lookout','haeSu','giTae','chilBok','sunDal','grandmother','dol','manSu','deokJae','namIl','v0','v1','v2','v3','v4','v5']
const circle=[[-3.6,299.4],[-4.6,297.4],[-3.8,295.2],[-1.8,294.2],[.6,294.4],[2,296],[-2.2,300.4],[2.6,298.2]]
// Ten bowls came north. Nine people have one of their own.
const diners=g=>['grandmother','dol','mentor','chilBok','giTae','sunDal','lookout','haeSu','v0','v3','v4','v2'].filter(tag=>g.tags[tag]?.hp).slice(0,8)

function family(g,x,d){
  Object.assign(g.log,{lost:g.log.lost??['haeSu'],pot:'sunDal',jacket:'boy',hand:true,bridge:'down',lee:'hit'})
  g.build('timbers','broken')
  g.build('gap')
  g.company(x,d,1.2)
  elders(g,x-2,d+1,{},{activity:'jacket'})
  for(const [i,role] of ['woman','man','woman','man','child','woman'].entries()) g.person('v'+i,role,x-3-i*.8,d+3,0,{seed:211+i})
}

// The one the bandage didn't go to is still paying for it in the morning.
const left=g=>g.log.dressed==='giTae'?'sunDal':'giTae'

export const partingPhases=[
  {
    id:'descent',start:[41,242.6,-.2],quiet:true,light:'evening',rain:.5,
    arrange(g){family(g,40,246)},
    enter(g){
      const {tags,now}=g
      for(const a of g.hostile) g.breakOff([a],[18,190])
      for(const tag of ['manSu','lookout']) if(tags[tag]?.bears) g.unbear(tag)
      Object.assign(tags.lee,{dest:g.field.nearest(bench.x,bench.d),path:null,guardPoint:null,speed:1.7,vital:true,downed:false,down:0,hp:60})
      for(const [i,tag] of everyone.entries()){
        const a=tags[tag]
        if(!a?.hp) continue
        Object.assign(a,{pinned:false,seated:false,downed:false,down:0})
        if(tag==='mentor') continue
        g.sendOff(tag,[...down.slice(1,6),...behindHut],{speed:1.9-(i%4)*.08,leaves:true,pause:g.clock+3.4+i*.9})
      }
      if(tags.manSu) g.bear('manSu','grandmother')
      if(tags.giTae?.hp && g.log.dressed!=='giTae') g.bear('lookout','giTae')
      now.rests=0
      // The riflemen stay and watch the water until dark.
      for(const [i,a] of standing(g).entries()) g.post(a.tag,...farbank[i],{look:-1.9})
      if(newlyLost(g).length) g.talk('stayed')
      g.talk('shoelace')
      g.step('shoe')
    },
    describe(g){
      const {step}=g.now,{lee}=g.tags
      if(step==='shoe') g.mark(lee,'Wait for Dong-wook')
      else if(step==='fallen') g.mark(lee,'')
      else if(step==='bind') g.mark(lee,'Stop the blood')
      else if(step==='lift') g.mark(lee,'Get him to the hut')
      else if(step==='cairn') g.queue.length || g.now.stone?g.mark(lee,''):g.mark(cairn,'Put a stone on for him')
      else if(step==='rest') g.mark(lee,'')
      else g.markPath('Get him to the hut','',14)
    },
    action(g){
      const {step,stone}=g.now,{lee}=g.tags
      if(step==='bind' && g.beside(lee,2.3)) return {title:'Bind it with Father’s knot',time:7,patient:'lee',bind:true}
      if(g.queue.length) return
      if((step==='lift' || step==='rest' && g.now.said) && g.beside(lee,2.4)) return {title:'Lift him',time:1.1,lift:true}
      if(step==='cairn' && !stone && g.at(cairn,2.8)) return {title:'Put a stone on the pile',stone:true}
    },
    working(g,part,{bind}){
      if(bind && part>.1 && g.once('twice')) g.talk('twice')
    },
    use(g,{bind,lift,stone}){
      if(bind){
        Object.assign(g.tags.lee,{bandaged:true})
        g.log.bound=true
        g.step('lift')
        g.checkpoint()
      }else if(lift){
        Object.assign(g.tags.lee,{down:0,lying:false})
        g.support(g.tags.lee)
        if(!g.now.march) march(g,down,{})
        g.step('walk')
      }else if(stone){
        g.now.stone=true
        g.log.stone=true
        g.step('cairn')
      }
    },
    update(g){
      const {now,p,tags}=g,{lee,mentor}=tags
      if(now.step==='shoe'){
        if(!g.queue.length && !mentor.path && g.once('mentorGoes')) g.sendOff('mentor',[...down.slice(1,6),...behindHut],{speed:2,leaves:true,pause:g.clock+1})
        // Somebody may already be sitting on his stone. Any stone will do.
        if(lee.dest && !lee.path && !now.did.includes('knotHolds') && (distance(lee,lee.dest)<1.4 || g.since>13 && distance(lee,bench)<7 || g.since>24)) lee.dest=null
        if(!lee.dest && !lee.path && !g.queue.length && !now.did.includes('knotHolds')){
          lee.seated=true
          if(g.since>5 && distance(p,lee)<4.5 && g.once('knotHolds')){
            g.talk('knotHolds')
            now.standAt=g.clock+4.6
          }
        }
        if(now.standAt<g.clock && !g.queue.length){
          // He gets four steps.
          if(g.once('stand')) Object.assign(lee,{seated:false,dest:g.field.nearest(lee.x-1.6,lee.d+3.2),speed:1.1})
          else if(!lee.dest || distance(lee,lee.dest)<.7 || g.clock-now.standAt>5){
            Object.assign(lee,{dest:null,down:.02,lying:true,falling:true})
            g.emit('fall',lee,{})
            g.step('fallen')
          }
        }
      }else if(now.step==='fallen'){
        lee.down=Math.min(1,lee.down+.028)
        if(g.since<1.6 || distance(p,lee)>3.4) return
        if(g.once('wasWet')) return g.talk('wasWet')
        if(!g.queue.length){
          g.step('bind')
          g.checkpoint()
        }
      }else if(now.step==='walk'){
        const m=now.march
        if(now.rests===1) g.chat([[m.end-19,'sign']])
        if(now.rests===2) g.chat([[m.end-13,'sign']])
        if(now.rests===0 && distance(p,cairn)<4.4 || now.rests===1 && p.d>280.4 && p.d<286){
          const second=now.rests===1
          g.lower({seated:true,dest:null,look:null})
          now.rests++
          now.said=false
          g.step(second?'rest':'cairn')
          g.talk(...second?['double','myTurn']:['cairn'])
          if(second) now.said=true
          g.checkpoint()
        }
        if(m.at>m.end-3){
          // He lies where his legs gave out. Nobody is moved to a better spot.
          Object.assign(g.lower({lying:true}),{down:1,yaw:-1.3,bandaged:true})
          g.next()
        }
      }else if(now.step==='cairn' && now.stone && !g.queue.length && g.since>1.4){
        now.said=true
        g.step('rest')
      }
    },
    restore(g){
      if(['walk'].includes(g.now.step) && !g.now.march) march(g,down,{})
    }
  },
  {
    id:'farewell',start:[.4,296.6,.5],quiet:true,light:'evening',rain:.15,
    arrange(g){
      family(g,-9,307)
      for(const tag of everyone) if(g.tags[tag]) g.tags[tag].hidden=true
      Object.assign(g.tags.lee,{hp:60,vital:true})
    },
    enter(g){
      const {lee}=g.tags
      // They leave the two of them alone. Whoever isn't round the back of the
      // hut yet hurries up.
      for(const tag of everyone){
        const a=g.tags[tag]
        if(!a?.hp) continue
        if(a.hidden || !a.borne && !g.watched(a)) Object.assign(a,{path:null,hidden:true,leaves:false,dest:null})
        else if(!a.borne) Object.assign(a,{path:a.path?.length?a.path:[[-3.4,307],[-9,308.4]],pause:0,speed:Math.max(a.speed??0,2.7),leaves:true})
        if(a.hidden && a.bears) g.tags[a.bears].hidden=true
      }
      for(const a of standing(g)) a.hidden=!g.watched(a)
      if(g.log.lee!=='gone') Object.assign(lee,{down:1,lying:true,bandaged:true,vital:false,hp:60,support:0,dest:null,yaw:-1.3,seated:false})
      g.complete=false
      g.coveredAt=null
      g.coatSide=null
      g.step('near')
    },
    describe(g){
      const cold=g.now.step==='cold'
      g.mark(g.tags.lee,cold?'Put your coat over him':'Stay with Dong-wook',cold?'He gave his away':'','goodbye')
    },
    action(g){
      if(g.now.step==='cold' && !g.queue.length && distance(g.p,g.tags.lee)<2.6) return {title:'Take off your own coat',time:1.3,coat:true}
    },
    use(g){
      g.coveredAt=g.clock
      g.log.coat='given'
      g.say(this.lines(g).slice(1))
      g.step('covered')
      g.complete=true
    },
    lines:g=>g.chapter.steps[8].lines,
    update(g){
      const {now,p,tags}=g
      if(now.step==='near' && distance(p,tags.lee)<2.3 && g.since>1){
        g.say(this.lines(g).slice(0,1))
        g.step('cold')
      }else if(now.step==='covered' && !g.queue.length){
        if(!now.over) now.over=g.clock
        else if(g.clock-now.over>5.5){
          g.complete=false
          g.log.lee='gone'
          g.lose('lee')
          g.next()
        }
      }
    }
  },
  {
    id:'name',start:[.4,297.2,.8],quiet:true,light:'night',rain:0,
    arrange(g){
      family(g,-9,307)
      Object.assign(g.tags.lee,{x:1.9,d:298.6,hp:0,down:1,yaw:-1.3})
      for(const tag of everyone) if(g.tags[tag]) g.tags[tag].hidden=true
    },
    enter(g){
      const {mentor}=g.tags
      const from=[[-9,308.4],[-12.6,305],[-6,312],[-14,299]].find(([x,d])=>!inView(g,g.field.nearest(x,d)))??[-9,308.4]
      g.put(mentor,...from,{hp:100,lantern:true,downed:false,down:0})
      Object.assign(mentor,{dest:g.field.nearest(-.8,298.4),speed:1.25})
      g.step('comes')
    },
    describe(g){
      const book=g.now.step==='book'
      // Look up when somebody comes.
      const here=book || distance(g.tags.mentor,g.p)<8
      g.mark(here?g.tags.mentor:g.tags.lee,book?'Write his name':'')
    },
    action(g){
      if(g.now.step==='book' && !g.queue.length && g.beside(g.tags.mentor,3.4)) return {title:'Take the book',book:true}
    },
    use(g){
      g.step('writing')
      g.write(writeName('lee'),()=>{
        g.log.written=[...g.log.written??[],'lee']
        g.step('written')
        g.talk('owner')
      })
    },
    restore(g){if(g.now.step==='writing') g.step('book')},
    update(g){
      const {now}=g
      if(now.step==='comes'){
        const {mentor}=g.tags
        // Seong-ho comes as far as the two of them and no further.
        if(distance(mentor,g.p)<2.2) mentor.dest=null
        if(mentor.dest || g.since<2.5) return
        if(g.once('shallI')) return g.talk('shallI')
        if(!g.queue.length) g.step('book')
      }else if(now.step==='written' && !g.queue.length && g.since>3.4) g.fade(()=>g.next(),'The next morning')
    }
  },
  {
    id:'breakfast',start:[-.4,296,-2.2],quiet:true,light:'morning',rain:0,
    arrange(g){
      family(g,-6,299)
      g.remove(g.tags.lee)
      g.log.lost=['haeSu','lee']
    },
    enter(g){
      const {tags}=g
      if(tags.lee) g.remove(tags.lee)
      for(const tag of ['haeSu','marksman']) if(tags[tag] && !(tags[tag].hp && tag==='haeSu')) g.remove(tags[tag])
      for(const a of g.people.filter(a=>a.side<0)) g.remove(a)
      // They slept in the hut. They come out one by one to the smell of it.
      const who=diners(g)
      for(const tag of everyone) if(tags[tag]){
        if(!tags[tag].hp) g.remove(tags[tag])
        else g.put(tags[tag],-11.6+Math.random()*1.8,306.6+Math.random(),{hidden:true,seated:false,downed:false,down:0,support:0,supportWeight:0,bears:null,borne:null,lantern:false,pinned:false})
      }
      Object.assign(g.p,g.field.nearest(-.4,295.6),{yaw:-2.2,pitch:-.1})
      Object.assign(g.now,{empty:true,who,served:[]})
      g.log.fed=0
      g.step('fire')
    },
    describe(g){
      const {step,served,who}=g.now
      if(step==='fire') g.mark(hearth,'Light the fire under the pot','Breakfast was his turn')
      else if(step==='boil') g.mark(hearth,'Wait for the pot to boil',g.deeds.has('takings')?'Let it boil up three times':'')
      else if(step==='serve'){
        const next=who.filter(tag=>!served.includes(tag) && !g.tags[tag].dest && !g.tags[tag].path && !g.tags[tag].hidden).map(tag=>g.tags[tag]).sort((a,b)=>distance(a,g.p)-distance(b,g.p))[0]
        g.mark(next??hearth,'Hand round the bowls',served.length?'':'Ten bowls')
      }else if(step==='tenth') g.mark(extra,'Put the last bowl down')
      else if(step==='coat') g.mark(g.tags.dol,'Do up Chan’s jacket again')
      else g.mark(hearth,'')
    },
    action(g){
      const {step,served,who}=g.now
      if(step==='fire' && g.at(hearth,2.4)) return {title:'Light the fire',time:2.6,fire:true}
      if(step==='serve'){
        const tag=who.filter(tag=>!served.includes(tag) && !g.tags[tag].hidden && !g.tags[tag].dest && !g.tags[tag].path && g.beside(g.tags[tag],2.5)).sort((a,b)=>distance(g.tags[a],g.p)-distance(g.tags[b],g.p))[0]
        if(tag) return {title:tag===left(g)?tag==='sunDal'?'Set the bowl on his knee':'Take it to him. He can’t get up':'Hand over a bowl',serve:tag}
      }
      if(step==='tenth' && g.at(extra,2.6)) return {title:'Put the last bowl down',tenth:true}
      if(step==='coat' && g.beside(g.tags.dol,2.6)) return {title:'Do the buttons up again',time:2.6,buttons:true}
    },
    use(g,{fire,serve,tenth,buttons}){
      const {now,tags}=g
      if(fire){
        g.log.fire=true
        g.step('boil')
        for(const [i,tag] of now.who.entries()) Object.assign(tags[tag],{hidden:false,path:[[-3.4,306.4],[-3,301.6],[...circle[i]]],speed:1.6,pause:g.clock+.6+i*1.1})
      }else if(serve){
        // The bowls go on round from hand to hand. Whoever can't get up waits for
        // his to be brought.
        const next=now.who.filter(tag=>!now.served.includes(tag) && tag!==serve && tag!==left(g) && !tags[tag].hidden && !tags[tag].dest && !tags[tag].path)
          .sort((a,b)=>distance(tags[a],tags[serve])-distance(tags[b],tags[serve]))
        for(const tag of [serve,...serve===left(g)?[]:next.slice(0,3)]){
          now.served.push(tag)
          Object.assign(tags[tag],{bowl:true})
        }
        if(now.served.length===now.who.length) g.step('tenth')
      }else if(tenth){
        g.log.extra=true
        g.step('crust')
        g.sendOff('dol',[[extra.x-.7,extra.d-.5]],{speed:1.2,pause:g.clock+3.2})
        tags.dol.guardPoint=null
      }else if(buttons){
        g.log.jacket='kept'
        g.step('done')
      }
    },
    update(g){
      const {now,tags,clock}=g
      for(const tag of now.who) if(tags[tag] && !tags[tag].hidden && !tags[tag].path && !tags[tag].dest && now.step!=='crust' && now.step!=='coat') tags[tag].seated=true
      if(now.step==='water') g.step('fire')
      // He starts with whoever sits down first. The others come to the smell of it.
      if(now.step==='boil' && g.since>5 && !tags[now.who[0]].path) g.step('serve')
      else if(now.step==='crust'){
        const {dol}=tags
        dol.seated=false
        if(!dol.path && g.since>4){
          now.crustAt??=clock
          g.log.crust=true
          if(clock-now.crustAt>2.6){
            dol.activity='jacket'
            g.step('coat')
          }
        }
      }else if(now.step==='done' && g.since>4) g.next()
    }
  },
  {
    id:'north',start:[-.4,300,0],calm:true,light:'morning',rain:0,
    arrange(g){
      family(g,-2,298)
      g.remove(g.tags.lee)
      g.log.lost=['haeSu','lee']
      Object.assign(g.log,{fire:true,extra:true})
    },
    enter(g){
      const {tags}=g
      for(const tag of everyone) if(tags[tag]) Object.assign(tags[tag],{seated:false,bowl:false,path:null})
      g.now.ease=true
      g.step('count')
    },
    describe(g){
      if(g.now.step==='count') g.mark(g.tags.mentor,'')
      else g.markPath(g.now.did.includes('smoke')?'Go to Willow Hollow':'Go on north with them','',20)
    },
    update(g){
      const {now,p,tags}=g
      if(now.step==='count'){
        if(g.since<1.6) return
        if(g.once('heads')) return g.talk('heads')
        if(g.queue.length) return
        const who={mentor:[3,-1.1],lookout:[5.4,.5],dol:[2.4,1.2],grandmother:[-.8,1.4],chilBok:[-2.4,-.9],giTae:[-3.6,.8],sunDal:[-5,-.5],haeSu:[-5.6,.6]}
        for(const [i,tag] of ['manSu','deokJae','namIl','v0','v1','v2','v3','v4','v5'].entries()) if(tags[tag] && !tags[tag].hidden) who[tag]=[-6-i*1.1,i%2?.8:-.8]
        for(const tag of Object.keys(who)) if(!tags[tag]?.hp || tags[tag].hidden) delete who[tag]
        march(g,[[p.x,p.d],[0,300.4],[1.6,309],[0,318],[0,327]],who)
        g.step('walk')
      }else if(now.step==='walk'){
        if(p.d>311 && g.once('smoke')){
          // He says it to the valley, not to them.
          for(const tag of ['mentor','dol']) if(tags[tag]) tags[tag].partner={x:0,d:349,hp:1}
          g.talk('smoke')
        }
        if(p.d>319 && !g.queue.length && now.did.includes('smoke')) g.step('last')
      }else if(g.since>2.6 && !g.done){
        halt(g)
        g.valley=this.report(g)
        if(g.tags.chilBok?.hp) g.deeds.add('chilBokHome')
        if(g.tags.haeSu?.hp) g.deeds.add('haeSuHome')
        g.done=true
      }
    },
    // What the last chapter needs to know about these people.
    report(g){
      const alive=tag=>!!g.tags[tag]?.hp
      return {safe:everyone.filter(alive).length,missing:g.log.lost.length,savedFighter:alive('giTae'),rosterSaved:true,
        chilBok:alive('chilBok'),boy:true,jacket:'boy',hand:true,dressed:g.log.dressed,haeSu:alive('haeSu'),sign:g.log.sign}
    }
  }
]
