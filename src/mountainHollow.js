import {arrive} from './arrivals.js'
import {distance,point} from './field.js'
import {halt,march} from './march.js'
import {streamHalfWidth,streamX} from './mountains.js'

// The first evening: up the stream, through Spring Hollow, a night without a
// fire, and an old woman who has decided she is only baggage.
const bed=(from,to)=>{
  const path=[]
  for(let d=from;d<=to;d+=5) path.push([streamX(d),d])
  return path
}
const upstream=[...bed(-41,-1),[23.4,1.4],[16,8],[7,13],[0,18.6]]
const lane=[[0,18],[-.8,27],[0,38],[-2.8,47],[-3.8,56],[-2.6,65],[0,72],[0,79.6]]
const toPines=[[0,80],[-7.4,81.6],[-14,83.6],[-21,85],[-26,85]]
export const overTheShoulder=[[0,86.5],[7.4,88],[7.4,94],[3,100],[0,108],[0,121],[-3,131],[-7,138],[-12,145],[-17,150],[-22,157],[-26,168],[-27.4,182]]
const packing=[
  ['v0','woman',2.2,30.6,211],['v1','man',2.6,45.6,212],['v2','woman',-5.6,53.4,218],['v3','man',3.6,68.6,214],['v4','child',1.8,66.4,221],['v5','woman',-4,72,216]
]
export function villagers(g,places=packing.map(([,,x,d])=>[x,d])){
  for(const [i,[tag,role,,,seed]] of packing.entries()) g.person(tag,role,...places[i],0,{seed,watch:true,activity:tag==='v4'?'':'bundle'})
}
// The woman Jun-seo brought out in the spring, if he did. Otherwise a
// neighbour of hers, who has heard about it.
export const elders=(g,x,d,props={},boy={})=>{
  const known=!g.raid || g.deeds.has('grandmotherSafe')
  g.person('grandmother','woman',x,d,0,{seed:known?191:226,activity:'halmoni',...props})
  g.person('dol','child',x+1,d+1.4,0,{seed:204,activity:'boy',watch:true,...boy})
}
const bowls=point(4.1,28.6),pot=point(-4.1,33),pack=point(1.6,80),scratch=point(-27.4,84)
export const bills=[point(-6,28.6),point(5.2,38.4),point(-7.4,41.4)]
// Places an old woman might sit down where nobody would look twice.
const nooks=[point(-9.2,105.2),point(9,101.8),point(6.2,115.2)]
const guestSeat={manSu:[-30.6,86.6],deokJae:[-25.2,87.4],namIl:[-31,83.4]}
const mouths={haeSu:'forHaeSu',giTae:'forGiTae',chilBok:'forChilBok',sunDal:'forSunDal',lee:'forLee',deokJae:'forDeokJae'}
const hungry=g=>Object.keys(mouths).filter(tag=>g.tags[tag] && !g.now.fed.includes(tag))
const closest=(g,tags)=>tags.sort((a,b)=>distance(g.tags[a],g.p)-distance(g.tags[b],g.p))[0]

export const hollowPhases=[
  {
    id:'wade',start:[streamX(-39),-39,.05],calm:true,light:'rainy',rain:.25,
    enter(g){
      Object.assign(g.p,{x:streamX(-39),d:-39,yaw:.05})
      g.company(streamX(-36),-36)
      // Everyone further up the valley is already busy when he gets there.
      villagers(g)
      elders(g,4.9,27.2,{yaw:-2.2})
      march(g,upstream,{lookout:[9.4,0],lee:[5,.4],haeSu:[-2.6,.5],mentor:[-4.4,-.4],giTae:[-6.2,.5],sunDal:[-8,-.4],chilBok:[-9.8,.4]})
      g.say(g.chapter.intro)
      g.step('walk')
    },
    describe(g){
      const {step}=g.now
      if(step==='knot') return g.mark(g.tags.lee,'Tie Dong-wook’s shoe so it stays with him')
      if(step==='shoe') return g.mark(g.now.shoe,'Dong-wook’s shoe is leaving without him','E to catch it as it goes by')
      g.markPath('Reach Spring Hollow before the column does',g.p.d<-4?'Stay in the water. It keeps no footprints':'')
    },
    action(g){
      const {shoe,step}=g.now
      if(step==='shoe' && distance(shoe,g.p)<2.3) return {title:'Catch the shoe',shoe:true}
      if(step==='knot' && g.tags.lee.seated && !g.queue.length && g.beside(g.tags.lee,2.6)) return {title:'Twice round, then once towards him',time:2.4,knot:true}
    },
    use(g,{shoe,knot}){
      if(shoe){
        g.log.shoe='caught'
        g.now.shoe=null
        g.talk('caught')
        g.step('on')
      }else if(knot){
        g.log.knot=true
        g.talk('tied')
        g.step('last')
        g.tags.lee.seated=false
      }
    },
    update(g,dt){
      const {now,p,log}=g,{lee}=g.tags
      const wet=p.d<0 && Math.abs(p.x-streamX(p.d))<streamHalfWidth(p.d)+.8
      now.pace=wet?.54:null
      if(p.d<-8 && Math.abs(p.x-streamX(p.d))>streamHalfWidth(p.d)+1.2){
        now.dry=(now.dry||0)+dt
        if(now.dry>2 && g.once('mud')){
          g.talk('mud')
          log.tracks=true
        }
      }
      if(now.step==='walk'){
        g.chat([[5,'water']])
        if(now.march.at>17 && !g.queue.length){
          now.shoe=point(lee.x,lee.d-.4)
          g.emit('splash',now.shoe)
          g.talk('shoe')
          g.step('shoe')
        }
      }else if(now.step==='shoe'){
        now.shoe.d-=dt*1.05
        now.shoe.x+=(streamX(now.shoe.d)-now.shoe.x)*dt*1.6
        if(now.shoe.d<p.d-6 || now.shoe.d<-41){
          log.shoe='gone'
          now.shoe=null
          g.talk('gone')
          g.step('on')
        }
      }else if(now.step==='on'){
        if(now.march.at>now.march.end-31){
          delete now.march.who.lee
          Object.assign(lee,{dest:g.field.nearest(24.6,2.8),speed:3.4})
          g.step('knot')
        }
      }else if(now.step==='knot'){
        if(!lee.dest && !lee.seated) lee.seated=true
        if(lee.seated && distance(lee,p)<4 && g.once('knot')) g.talk('knot')
      }else{
        if(!g.queue.length){
          now.march.who.lee??=[2.2,1.1]
          if(g.once('paste')) g.talk('paste')
        }
        if(p.d>16.5 && Math.abs(p.x)<9) g.next()
      }
    }
  },
  {
    id:'hamlet',start:[1.6,17.4,-.1],calm:true,light:'rainy',rain:.1,walking:true,
    arrange(g){g.company(1,14)},
    enter(g){
      villagers(g)
      elders(g,4.9,27.2,{yaw:-2.2})
      const {tags}=g
      march(g,lane,{lookout:[7,-1.2],lee:[2,1.1],haeSu:[-3,.8],mentor:[-1.6,-1.2],giTae:[-5,.6],sunDal:[-6.4,-.7],chilBok:[-8,.6],...tags.manSu&&{manSu:[-9.4,-.5]},...tags.deokJae&&{deokJae:[-10.6,.5]},...tags.namIl&&{namIl:[-12,0]}})
      g.now.bills=[true,true,true]
      g.step('greet')
    },
    describe(g){
      const {step,bills:up}=g.now
      if(step==='greet') g.mark(g.tags.grandmother,'Tell the old woman what is coming')
      else if(step==='bowls') g.mark(bowls,'Wrap her bowls so they survive the pass','There are ten. She has counted')
      else if(step==='days') g.mark(g.tags.grandmother,'')
      else if(step==='pot') g.mark(pot,'Take the pot, so nobody else can use it',g.now.did.includes('tear') && up.some(Boolean)?'Handbills still on the walls: '+up.filter(Boolean).length:'')
      else if(step==='carry') g.markPath('Carry the pot up the lane with Dong-wook','He has the other handle')
      else if(step==='lash') g.mark(g.tags.sunDal??pack,'Lash the pot to Sun-dal’s frame')
      else g.mark(point(-7.4,81.6),'See them off before dark')
    },
    ways(g){
      const {step,did,bills:up}=g.now
      if(step!=='pot' || !did.includes('tear')) return
      return [{...pot,y:.6,label:'The pot'},...bills.filter((_,i)=>up[i]).map(at=>({...at,y:1.3,label:'Handbill'}))]
    },
    action(g){
      const {step,bills:up}=g.now
      const bill=bills.findIndex((at,i)=>up[i] && g.at(at,2.2))
      if(bill>=0 && step!=='carry' && step!=='lash') return {title:'Tear the handbill down',bill}
      if(step==='bowls' && g.at(bowls,2.3)) return {title:'Wrap the bowls in straw',time:3,wrapped:true}
      if(step==='pot' && g.at(pot,2.3) && !g.queue.length) return {title:'Take one handle',lifted:true}
      if(step==='lash' && g.at(g.tags.sunDal??pack,2.6)) return {title:'Lash it down',time:1.7,lash:true}
    },
    use(g,{bill,wrapped,lifted,lash}){
      const {tags,now}=g
      if(bill>=0){
        now.bills[bill]=false
        g.emit('paper')
        if(!now.bills.some(Boolean)) g.deeds.add('billsDown')
      }else if(wrapped) g.step('days')
      else if(lifted){
        Object.assign(now,{pair:'lee',empty:true,pace:.66})
        delete now.march.who.lee
        g.log.pot='carried'
        g.step('carry')
        g.talk('noodles')
      }else if(lash){
        Object.assign(now,{pair:null,empty:false,pace:null})
        g.log.pot='sunDal'
        now.march.who.lee=[1.6,1.2]
        delete now.march.who.grandmother
        delete now.march.who.dol
        g.step('farewell')
        g.talk('millet','eleventh')
        g.post('grandmother',2.4,77.6,{speed:1.5})
      }
    },
    update(g){
      const {now,p,tags}=g,{grandmother}=tags
      if(now.step==='greet'){
        if(distance(p,grandmother)<8 && g.once('again')){
          const {deeds,raid}=g
          g.talk('again')
          if(raid) g.talk(!deeds.has('grandmotherSafe')?'sister':deeds.has('jarCarried')?'jarHome':'jarNew')
        }
        if(distance(p,grandmother)<3.8 && !g.queue.length && g.once('bowls')){
          g.talk('bowls')
          g.step('bowls')
        }
      }else if(now.step==='bowls'){
        if(g.hold && g.once('list')) g.talk('list')
      }else if(now.step==='days'){
        if(g.once('list')) g.talk('list')
        if(g.queue.length) return
        if(g.once('early')) return g.talk('early','days','pot')
        g.step('pot')
        g.checkpoint()
      }else if(now.step==='pot'){
        if(!g.queue.length && g.once('tear')) g.talk('tear')
      }else if(now.step==='carry'){
        // She walks up the lane behind them. The boy runs ahead of her.
        now.march.who.grandmother??=[-3.4,1.6]
        if(now.march.at>20 && g.once('boy')){
          now.march.who.dol=[1.8,-1.6]
          now.boyDue=g.clock+1.4
        }
        if(now.boyDue<g.clock && !g.queue.length && g.once('banter')) g.talk(g.log.shoe==='gone'?'barefoot':'leash')
        if(tags.sunDal && now.march.at>30 && now.march.who.sunDal){
          delete now.march.who.sunDal
          g.post('sunDal',pack.x,pack.d,{speed:3.6,guardPoint:null})
        }
        if(p.d>76.5 && Math.abs(p.x)<6) g.step('lash')
      }else if(now.step==='farewell'){
        if(g.since>2 && g.once('off')){
          for(const [i,[tag]] of packing.entries()) g.sendOff(tag,[...tags[tag].d<76?[[0,79]]:[],...overTheShoulder],{speed:1.55+.06*i,leaves:true,pause:g.clock+i*2.2})
          g.sendOff('dol',overTheShoulder,{speed:1.6,leaves:true,pause:g.clock+13})
        }
        if(!g.queue.length && g.since>6) g.next()
      }
    }
  },
  {
    id:'supper',start:[-2,80.6,-1.4],calm:true,light:'dusk',
    arrange(g){
      g.company(-1,80)
      elders(g,2.4,77.6,{},{hidden:true})
      g.log.pot='sunDal'
    },
    enter(g){
      const {tags}=g
      g.now.fed=[]
      march(g,toPines,{lookout:[8,0],lee:[1.8,1],haeSu:[-2.4,.8],mentor:[3.6,-.8],giTae:[-4,-.5],sunDal:[-5.6,.6],chilBok:[-7,-.4],...tags.manSu&&{manSu:[-8.6,.4]},...tags.deokJae&&{deokJae:[-9.8,-.4]},...tags.namIl&&{namIl:[-11,.4]}})
      g.sendOff('grandmother',[[-2,72],[-2.6,65],[1.6,62.6]],{speed:1.1,leaves:true})
      g.step('walk')
    },
    describe(g){
      const {step,fed}=g.now
      if(step==='walk') g.markPath('Get under the pines before dark','They will look for smoke, so there won’t be any',14)
      else if(step==='share') g.mark(g.tags[closest(g,hungry(g))]??g.p,'Share out the cold millet',fed.length?'':'Walk round the circle')
      else if(step==='boy') g.mark(g.tags.dol,'The boy is shivering')
      else if(step==='sign') g.mark(scratch,'','He has scratched a shop sign in the dirt')
      else g.mark(g.tags.lee,step==='sit'?'Sit with Dong-wook a while':'')
    },
    action(g){
      const {step}=g.now
      if(step==='share' && !g.queue.length){
        const feed=closest(g,hungry(g).filter(tag=>g.beside(g.tags[tag],2.3)))
        if(feed) return {title:'Hand over a piece of millet',feed}
      }
      if(step==='sign' && !g.queue.length && !g.log.sign && g.at(scratch,3)) return {title:'Rub it out and put your name first',swap:true}
      if(step==='boy' && !g.queue.length && g.beside(g.tags.dol,2.4)) return {title:'Do up the buttons',time:2.6,buttons:true}
    },
    use(g,{feed,swap,buttons}){
      if(feed){
        g.now.fed.push(feed)
        g.talk(mouths[feed])
        if(!hungry(g).length) g.step('sit')
      }else if(swap){
        g.log.sign='jun'
        g.talk('second')
      }else if(buttons){
        g.log.jacket='boy'
        g.talk('loan')
        g.step('ask')
      }
    },
    update(g){
      const {now,tags,log}=g
      if(now.step==='walk'){
        if(now.march.at<now.march.end-5 || g.veil) return
        g.fade(()=>{
          halt(g)
          now.light='night'
          const seats={lee:[-28.8,83.9],haeSu:[-26.4,82.6],giTae:[-24.9,84.4],chilBok:[-25,86.2],sunDal:[-27.2,88],mentor:[-29.4,86.8],lookout:[-23.4,81.4],...guestSeat}
          for(const [tag,[x,d]] of Object.entries(seats)) if(tags[tag]) g.put(tags[tag],x,d,{seated:!['lookout','mentor'].includes(tag)})
          for(const [tag] of packing) if(tags[tag]) g.remove(tags[tag])
          Object.assign(g.p,g.field.nearest(-26.8,85.4),{yaw:-1.9,pitch:0})
          log.nook=Math.floor(Math.random()*nooks.length)
          g.put(tags.grandmother,nooks[log.nook].x,nooks[log.nook].d,{seated:true})
          g.put(tags.dol,-19.4,92.4)
          g.talk('dark')
          g.step('share')
          g.checkpoint()
        })
      }else if(now.step==='sit'){
        if(g.queue.length || g.since<1) return
        if(g.once('none')) return g.talk('none')
        if(g.once('shop')) return g.talk('shop')
        g.step('sign')
      }else if(now.step==='sign'){
        // Left alone, it stands the way he wrote it.
        if(!log.sign && g.since>7){
          log.sign='lee'
          g.talk('first')
        }
        if(log.sign && !g.queue.length){
          if(g.once('turn')) return g.talk('turn')
          g.step('count')
        }
      }else if(now.step==='count'){
        if(g.queue.length) return
        if(g.once('count')) return g.talk('count')
        g.step('boy')
        g.checkpoint()
      }else if(now.step==='boy'){
        if(g.once('shiver')){
          tags.lee.seated=false
          g.talk('shiver')
        }
      }else if(now.step==='ask' && !g.queue.length){
        if(g.once('send')) g.talk('send')
        else g.next()
      }
      // He comes in from the trees when Seong-ho’s count is one too many.
      if(now.did?.includes('count') && /^(Dol|Dong-wook)/.test(g.queue[0]??'') && g.once('crept')) Object.assign(tags.dol,{dest:point(-27.4,85.9),speed:2.2})
    }
  },
  {
    id:'search',start:[-24,86.4,.7],light:'night',waiting:true,sight:1,
    arrange(g){
      g.company(-26,86)
      Object.assign(g.log,{pot:'sunDal',jacket:'boy',nook:1})
      elders(g,nooks[1].x,nooks[1].d,{seated:true})
      g.put(g.tags.dol,-27,86)
    },
    enter(g){
      const {tags,log}=g
      g.now.tapAt=g.clock+4
      Object.assign(tags.lee,{seated:false,escortSide:1,guardPoint:null,dest:null})
      // The rest go round by the hill to the place they mean to hold.
      const round=[[-26,95],[-26.6,108],[-21,124],[-15,133.4]]
      const spots={mentor:[-3.4,134.4],lookout:[-9.6,133.6],haeSu:[1.4,134.6],giTae:[4.6,133.2],chilBok:[6,134.8],sunDal:[-6.2,135.6],dol:[-4.6,136],manSu:[-8,136.4],deokJae:[-1,136.4],namIl:[2.8,136.6]}
      for(const [i,[tag,spot]] of Object.entries(spots).entries()) g.sendOff(tag,[...round,spot],{speed:2,pause:g.clock+3+i*1.3})
      const beats=[[[1.4,96],[-1.6,108,2.4],[4.6,109,1.6]],[[-5,99],[-8.6,99.6,2.6],[-1,101.6,1.4]],[[7.4,91],[4.8,98,2],[12,97.6,2.4]]]
      const wanted=[[3,84],[4.4,84.6],[-7.4,88],[9,86],...log.tracks?[[7.6,84]]:[]]
      arrive(g,wanted.map(([x,d])=>point(x,d)),{min:24,max:60}).forEach((at,i)=>g.spawnAt('enemy',at.x,at.d,-1,{calm:true,beat:true,unit:'patrol',lantern:i<3,speed:1.25,yaw:0,
        exit:point(0,60),path:beats[i%3].map(([x,d,wait])=>[x+(i>2?1.1:0),d-(i>2?1:0),wait])}))
      g.step('go')
    },
    describe(g){
      const {step}=g.now,{grandmother}=g.tags
      const loud=g.hostile.some(a=>!a.calm)
      if(step==='go'){
        // Once he has had time to hear where it comes from, so does the marker.
        const near=distance(g.p,grandmother)<(g.now.heard>8?24:11)
        g.mark(near?grandmother:point(-4,101.5),'Find Dol’s grandmother before the patrol does',loud?'They know you’re here':g.wary>.35?'Get down. Keep still':'Listen for her pipe. Three knocks')
      }else if(step==='talk' || step==='rise') g.mark(grandmother,step==='talk'?'She won’t come for being asked':'',step==='talk'?'Her bowls, or your back':'')
      else g.markPath('Walk her up to the others',loud?'':'Slowly. There are lanterns behind you',14)
    },
    action(g){
      const {step}=g.now,{grandmother}=g.tags
      if(step==='go' && g.beside(grandmother,2.3) && !g.hostile.some(a=>!a.calm && distance(a,g.p)<26)) return {title:'Sit down beside her',sit:true}
      if(step!=='talk' || g.queue.length || !g.beside(grandmother,3)) return
      // The bundle sits on her left. Look at the one you mean.
      const bundle=point(grandmother.x+.8,grandmother.d+.2)
      const aim=at=>Math.cos(Math.atan2(at.x-g.p.x,at.d-g.p.d)-g.p.yaw)
      return aim(bundle)>aim(grandmother)+.012?{title:'Pick up her bowls',how:'bowls'}:{title:'Offer her your back',how:'back'}
    },
    use(g,{sit,how}){
      if(sit){
        g.step('talk')
        return g.talk('found')
      }
      g.log.why=how
      g.talk(how==='bowls'?'forTheBowls':'forTheBack')
      g.step('rise')
    },
    alarmed(g){
      g.log.warned=true
      g.now.waiting=false
      g.shout('seen')
      g.now.moreAt=g.clock+16
    },
    update(g){
      const {now,p,tags,clock}=g,{grandmother}=tags
      if(now.step==='go'){
        if(!g.queue.length){
          if(g.age>4 && g.once('button')) g.talk('button')
          else if(p.d>93 && g.once('lamps')) g.talk('lamps')
        }
        // Three short knocks of a pipe on wood, and then she listens too.
        if(clock>now.tapAt && !g.hostile.some(a=>!a.calm)){
          now.taps=(now.taps||0)+1
          g.emit('tap',grandmother)
          if(distance(p,grandmother)<20) now.heard=(now.heard||0)+1
          now.tapAt=clock+(now.taps%3?.34:5.2)
        }
        nooks.forEach((nook,i)=>{
          if(i!==g.log.nook && g.at(nook,2.6) && !g.queue.length && g.once('nook'+i)) g.talk('notHere')
        })
        // Someone comes over to see what the knocking is.
        if(!g.log.warned && distance(p,grandmother)<9 && g.once('visit')){
          const nosy=g.unit('patrol').filter(a=>a.calm).sort((a,b)=>distance(a,grandmother)-distance(b,grandmother))[0]
          if(nosy){
            const side=nosy.x<grandmother.x?-1:1
            nosy.path=[[grandmother.x+side*4.6,grandmother.d-4.4,5],...nosy.path]
            g.voice=nosy
          }
        }
        const {voice}=g
        if(voice?.calm){
          if(voice.pause>clock && g.once('rustle')) g.talk('rustle')
          else if(now.did?.includes('rustle') && !g.queue.length && voice.pause<clock && distance(voice,p)>9 && g.once('deer')) g.talk('deer')
        }
      }else if(now.step==='rise' && !g.queue.length){
        g.support(grandmother)
        now.near=1.6
        march(g,[[grandmother.x,grandmother.d],[1.4,111],[2,117],[0,122],[-3,130.4]],{lee:[-2.4,.9]})
        g.step('walk')
      }else if(now.step==='walk'){
        if(!g.log.warned) g.chat([[7,'fashion']])
        if(p.d>128){
          g.lower({dest:point(-4.6,134.4),speed:1.3})
          g.next()
        }
      }
      // Shots bring the rest of the patrol up the lane.
      if(now.moreAt && clock>now.moreAt){
        now.moreAt=null
        g.soldiers([[6,80],[7.4,82],...g.difficulty==='story'?[]:[[8,79]]],{unit:'relief',rally:point(p.x,p.d),exit:point(0,60)})
        g.emit('whistle',point(4,80))
      }
    }
  }
]
