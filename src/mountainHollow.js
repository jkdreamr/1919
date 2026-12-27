import {arrive} from './arrivals.js'
import {bearing,distance,point} from './field.js'
import {along,halt,march} from './march.js'
import {bills,bowls,pack,pot,scratch} from './mountainPlaces.js'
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
// The last of the pines, with the whole width of the draw in front of it.
const edge=point(-12.4,99.4)
// How long the officer's questions take, and how long the last man then stands
// where he is. Together that is the time there is to cross behind them.
const asks=12,stays=12
// Places an old woman might sit down where nobody would look twice.
const nooks=[point(-9.2,105.2),point(9,101.8),point(6.2,115.2)]
// The bowls lie beside her for whoever comes, whichever side he comes from,
// and never behind her back.
export const bundleOf=({now,tags:{grandmother:a}})=>point(a.x+(now.bundle?.[0]??.8),a.d+(now.bundle?.[1]??.2))
function besideHer(g){
  const {now,p,field}=g,{grandmother}=g.tags,way=bearing(p,grandmother)
  if(now.bundle || distance(p,grandmother)>14) return
  const sides=[1,-1].map(s=>[.82*s*Math.cos(way),-.82*s*Math.sin(way)])
  now.bundle=sides.find(([x,d])=>field.open(grandmother.x+x,grandmother.d+d,.2))??sides[0]
}
const guestSeat={manSu:[-30.6,86.6],deokJae:[-25.2,87.4],namIl:[-31,83.4]}
// Not everybody has something to say with his mouth full.
const mouths={haeSu:'forHaeSu',giTae:'forGiTae',chilBok:'forChilBok',sunDal:null,deokJae:null}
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
      march(g,upstream,{lookout:[9.4,0],lee:[5,.5],mentor:[3,-.8],haeSu:[-3,.5],giTae:[-5.4,-.4],sunDal:[-7.4,.4],chilBok:[-9.4,-.4]})
      g.say(g.chapter.intro)
      g.step('walk')
    },
    describe(g){
      const {step}=g.now
      if(step==='knot') return g.mark(g.tags.lee,'Tie Dong-wook’s shoe so he can’t lose it again')
      if(step==='shoe') return g.mark(g.now.shoe,'Catch Dong-wook’s shoe','E as it goes by')
      g.markPath('Reach Spring Hollow before the soldiers do',g.p.d<-4?'Stay in the water. It keeps no footprints':'')
    },
    action(g){
      const {shoe,step}=g.now
      if(step==='shoe' && distance(shoe,g.p)<2.3) return {title:'Catch the shoe',shoe:true}
      if(step==='knot' && g.tags.lee.seated && !g.queue.length && g.beside(g.tags.lee,2.6)) return {title:'Twice around, then once toward him',time:4.5,hands:'tie',knot:true}
    },
    working(g,part,{knot}){
      if(knot && g.once('tied')) g.talk('tied')
    },
    use(g,{shoe,knot}){
      if(shoe){
        g.log.shoe='caught'
        g.now.shoe=null
        g.talk('caught')
        g.step('on')
      }else if(knot){
        g.log.knot=true
        // On ahead at once, so that he answers over his shoulder.
        g.tags.lee.seated=false
        g.now.march.who.lee=[2.8,1.1]
        g.step('last')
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
          g.emit('impact-water',now.shoe)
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
      }else if(p.d>15.6 && Math.abs(p.x)<9) g.next()
    }
  },
  {
    id:'hamlet',start:[1.6,17.4,-.1],calm:true,slung:true,light:'rainy',rain:.1,walking:true,
    arrange(g){g.company(1,14)},
    enter(g){
      villagers(g)
      elders(g,4.9,27.2,{yaw:-2.2})
      const {tags}=g
      march(g,lane,{lookout:[7,-1.2],lee:[2,1.1],haeSu:[-3,.8],giTae:[-5,.6],sunDal:[-6.4,-.7],chilBok:[-8,.6],...tags.manSu&&{manSu:[-9.4,-.5]},...tags.deokJae&&{deokJae:[-10.6,.5]},...tags.namIl&&{namIl:[-12,0]}})
      // He does the talking, so he stands where Jun-seo can see them both.
      g.post('mentor',5.9,29.6)
      g.now.bills=[true,true,true]
      g.step('greet')
    },
    describe(g){
      const {step,bills:up}=g.now
      if(step==='greet') g.mark(g.tags.grandmother,'Warn the old woman that soldiers are coming')
      else if(step==='bowls') g.mark(bowls,'Wrap her bowls for the road','There are ten')
      else if(step==='pot') g.mark(pot,'Take the pot, so the soldiers can’t use it',g.now.did.includes('tear') && up.some(Boolean)?'Handbills still on the walls: '+up.filter(Boolean).length:'')
      else if(step==='carry') g.markPath('Carry the pot up the lane with Dong-wook','He has the other handle')
      else if(step==='lash') g.mark(g.tags.sunDal??pack,'Tie the pot to Sun-dal’s frame')
      else g.mark(g.tags.grandmother,'See the families off before dark')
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
      if(step==='bowls' && g.at(bowls,2.3)) return {title:['Wrap four bowls in straw','And four more','And the last two'][g.now.bundles??0],time:[3.4,3.4,2.2][g.now.bundles??0],hands:'tie',wrapped:true}
      if(step==='pot' && g.at(pot,2.3)) return {title:'Take one handle',lifted:true}
      if(step==='lash' && g.at(g.tags.sunDal??pack,2.6)) return {title:'Tie it down',time:1.7,hands:'tie',lash:true}
    },
    use(g,{bill,wrapped,lifted,lash}){
      const {tags,now}=g
      if(bill>=0){
        now.bills[bill]=false
        g.emit('paper')
        if(!now.bills.some(Boolean)) g.deeds.add('billsDown')
      }else if(wrapped && (now.bundles=(now.bundles??0)+1)<3) g.emit('pottery',bowls)
      else if(wrapped){
        g.once('wrapped')
        g.once('tear')
        g.talk('tear')
        // The old woman and the boy start up the lane. She is slow.
        g.post('grandmother',3.2,81.8,{speed:1.7})
        g.post('dol',4.6,82.8,{speed:1.8})
        delete now.march.who.lee
        g.post('lee',-5.4,33.8)
        g.step('pot')
        g.checkpoint()
      }
      else if(lifted){
        Object.assign(now,{pair:'lee',empty:true,pace:.66})
        g.log.pot='carried'
        g.step('carry')
        // He leads the way up the lane.
        now.march.who.mentor=[5.4,-1]
        tags.mentor.guardPoint=null
        g.talk('noodles')
      }else if(lash){
        Object.assign(now,{pair:null,empty:false,pace:null})
        g.log.pot='sunDal'
        now.march.who.lee=[1.6,1.2]
        g.step('farewell')
        g.talk('parted')
      }
    },
    update(g){
      const {now,p,tags}=g,{grandmother}=tags
      if(now.step==='greet'){
        if(distance(p,grandmother)<8 && g.once('greet')){
          g.talk('greet')
        }
        if(distance(p,grandmother)<4.4 && !g.queue.length){
          if(g.once('list')) g.talk('list')
          else{
            // Across the bowls from whoever wraps them.
            g.post('grandmother',4.3,30.8,{speed:1.5})
            g.step('bowls')
          }
        }
      }else if(now.step==='bowls'){
        const {deeds,raid}=g,packed=now.bundles??0
        if(g.hold && !g.queue.length){
          if(g.once('gannan')){
            if(raid && !deeds.has('grandmotherSafe')) g.talk('sister')
            else if(deeds.has('jarCarried')) g.talk('jarHome')
          }else if(packed>1 && g.once('potToo')) g.talk('pot')
        }
        // Over to the pot ahead of him, to say the next thing there.
        if(packed>1 && g.once('across')) g.post('mentor',-2.2,35.4)
      }else if(now.step==='days'){
        // Where older saves stood and listened.
        g.once('tear')
        g.step('pot')
      }else if(now.step==='carry'){
        if(tags.sunDal && now.march.at>30 && now.march.who.sunDal){
          delete now.march.who.sunDal
          g.post('sunDal',pack.x,pack.d,{speed:3.6,guardPoint:null})
        }
        if(p.d>76.5 && Math.abs(p.x)<6){
          for(const tag of ['mentor','lookout']) delete now.march.who[tag]
          g.post('mentor',3.9,84.6)
          g.post('lookout',-5.4,80.9)
          g.step('lash')
        }
      }else if(now.step==='farewell'){
        if(g.since>4 && g.once('off')){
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
      march(g,toPines,{lookout:[3.2,-1.2],lee:[-2.4,.8],haeSu:[-3.4,-.7],mentor:[6,.5],giTae:[-4.6,.4],sunDal:[-5.6,.6],chilBok:[-7,-.4],...tags.manSu&&{manSu:[-8.6,.4]},...tags.deokJae&&{deokJae:[-9.8,-.4]},...tags.namIl&&{namIl:[-11,.4]}})
      g.sendOff('grandmother',[[-2,72],[-2.6,65],[1.6,62.6]],{speed:1.1,leaves:true})
      g.step('walk')
    },
    describe(g){
      const {step,fed}=g.now
      if(step==='walk') g.markPath('Walk backwards into the pines, to fool the soldiers',g.now.wrong>.5?'Your toes point at the hill. Turn your back to the pines':'Your prints must point at the village',9)
      else if(step==='share') g.mark(g.queue.length && !fed.length?g.tags.mentor:g.tags[closest(g,hungry(g))]??g.p,'Share out the cold millet',fed.length?'':'Walk round the circle')
      else if(step==='boy') g.mark(g.tags.dol,'Do up the buttons for Dol')
      else if(step==='count') g.mark(g.tags.mentor,'')
      else if(step==='ask') g.now.did.includes('send')?g.mark(g.tags.mentor,'Go and fetch Dol’s grandmother'):g.mark(g.tags.dol,'')
      else if(step==='sign') g.mark(scratch,'','He has scratched a shop sign in the dirt')
      else if(step==='sit' && !g.now.did.includes('none')) g.mark(g.tags.lee,'Give Dong-wook the last piece','It was going to be yours')
      else g.mark(g.tags.lee,step==='sit'?'Sit with Dong-wook a while':'')
    },
    action(g){
      const {step}=g.now
      if(step==='share' && !g.queue.length){
        const feed=closest(g,hungry(g).filter(tag=>g.beside(g.tags[tag],2.3)))
        if(feed) return {title:'Hand over a piece of millet',feed}
      }
      if(step==='sign' && g.queue.length<2 && !g.log.sign && g.at(scratch,3)) return {title:'Rub it out and put your name first',time:2.4,hands:'write',swap:true}
      if(step==='sit' && !g.now.did.includes('none') && g.beside(g.tags.lee,2.4)) return {title:'Give him the last piece',own:true}
      if(step==='boy' && g.now.did.includes('shiver') && !g.queue.length && g.beside(g.tags.dol,2.4)) return {title:'Do up the buttons',time:2.6,hands:'grab',buttons:true}
    },
    use(g,{feed,own,swap,buttons}){
      if(own){
        g.once('none')
        g.talk('none')
      }else if(feed){
        g.now.fed.push(feed)
        if(mouths[feed]) g.talk(mouths[feed])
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
    // The soft ground between the lane and the pine needles keeps a print until
    // morning. Which way the toes point is all a tracker has to go by.
    heel(g,dt){
      const {now,p,log,tags,clock}=g,{path,at,who}=now.march
      const way=along(path,at),soft=at>1.5 && at<now.march.end-5
      now.pace=soft?.46:null
      const across=(p.x-way.x)*Math.cos(way.yaw)-(p.d-way.d)*Math.sin(way.yaw)
      now.wrong=soft && g.since>7 && p.speed>.5 && Math.cos(p.yaw-way.yaw)>-.2?(now.wrong||0)+dt:Math.max(0,(now.wrong||0)-dt)
      if(now.wrong>1.2 && g.once('toes')) g.shout('toesUp')
      // On the last metres nobody has time to walk it over again.
      if(now.wrong>(soft?5:2.5) && !log.prints){
        log.prints=true
        g.queue.length=0
        g.talk('company')
      }
      // The others have done this before. All but one of them.
      for(const tag of Object.keys(who)) if(tag!=='lookout' && tags[tag]) tags[tag].heel=soft && !log.prints
      if(g.since>1.3 && g.once('backwards')){
        // He lets the others pass, and has their toes in front of him.
        who.lookout=[-1.8,-1.4]
        return g.talk('backwards')
      }
      if(!soft || log.prints || g.queue.length) return
      if(at>10 && g.once('tree')) return g.talk('anyTrees')
      if(now.did.includes('tree') && g.once('thud')){
        g.emit('knock',tags.lee)
        return g.talk('oneTree')
      }
      if(Math.abs(across)>1.9 && !(clock<now.steerAt)){
        now.steerAt=clock+4
        g.talk(across>0?'steerRight':'steerLeft')
      }
    },
    update(g,dt){
      const {now,tags,log}=g
      if(now.step==='walk'){
        this.heel(g,dt)
        if(now.march.at<now.march.end-5 || g.curtain) return
        if(!log.prints && g.once('heels')) g.talk('heels')
        if(!log.prints) g.deeds.add('noTracks')
        if(g.queue.length) return
        g.fade(()=>{
          halt(g)
          for(const a of g.people) a.heel=false
          now.pace=null
          // Dark enough to miss a fire, light enough to see who isn't eating.
          now.light='nightfall'
          const seats={lee:[-28.8,83.9],haeSu:[-26.4,82.6],giTae:[-24.9,84.4],chilBok:[-25,86.2],sunDal:[-25.9,88.3],mentor:[-29.4,86.8],lookout:[-30.6,85],...guestSeat}
          for(const [tag,[x,d]] of Object.entries(seats)) if(tags[tag]) g.put(tags[tag],x,d,{seated:!['lookout','mentor'].includes(tag)})
          for(const [tag] of packing) if(tags[tag]) g.remove(tags[tag])
          Object.assign(g.p,g.field.nearest(-26.8,85.4),{yaw:-1.6,pitch:0})
          log.nook=Math.floor(Math.random()*nooks.length)
          g.put(tags.grandmother,nooks[log.nook].x,nooks[log.nook].d,{seated:true,brave:true})
          g.put(tags.dol,-34.4,92.6)
          g.talk('dark')
          g.step('share')
          g.checkpoint()
        },'That night')
      }else if(now.step==='sit'){
        if(g.queue.length || !now.did.includes('none')) return
        if(g.once('shop')) g.talk('shop')
        g.step('sign')
      }else if(now.step==='sign'){
        // Left alone, it stands the way he wrote it.
        if(!log.sign && !g.hold && g.since>12){
          log.sign='lee'
          g.talk('first')
        }
        if(log.sign && !g.queue.length){
          if(g.once('turn')) return g.talk('turn')
          g.step('count')
        }
      }else if(now.step==='count'){
        if(g.queue.length) return
        if(g.once('count')){
          // He comes in from the trees while Seong-ho is still counting.
          Object.assign(tags.dol,{dest:g.field.nearest(-28.3,87.9),speed:3})
          return g.talk('count')
        }
        g.step('boy')
        g.checkpoint()
      }else if(now.step==='boy'){
        if(g.once('rises')) Object.assign(tags.lee,{seated:false,dest:g.field.nearest(-27.2,88.7),speed:2.4})
        else if((!tags.lee.dest || g.since>4) && g.once('shiver')) g.talk('shiver')
      }else if(now.step==='ask' && !g.queue.length){
        if(g.once('send')) return g.talk('send')
        g.next()
      }
    }
  },
  {
    id:'search',start:[-24,86.4,.7],light:'night',waiting:true,sight:1,
    slung:g=>g.now.step==='talk' && !g.hostile.some(a=>!a.calm),
    arrange(g){
      g.company(-26,86)
      Object.assign(g.log,{pot:'sunDal',jacket:'boy',nook:1})
      // Her legs won't carry her, whoever is shooting. She gets down and stays.
      elders(g,nooks[1].x,nooks[1].d,{seated:true,brave:true})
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
      const beats=[[[1.4,96],[-1.6,108,2.4],[4.6,109,1.6]],[[-3.2,96.6],[-2.4,98.8,2.6],[-.6,101.6,1.4]],[[7.4,91],[4.8,98,2],[12,97.6,2.4]]]
      const wanted=[[3,84],[4.4,84.6],[-7.4,88],...log.tracks||log.prints?[[9,86]]:[],...log.prints?[[-6,88.6]]:[]]
      arrive(g,wanted.map(([x,d])=>point(x,d)),{min:24,max:60}).forEach((at,i)=>g.spawnAt('enemy',at.x,at.d,-1,{calm:true,beat:true,unit:'patrol',lantern:i<3,speed:1.25,yaw:0,
        exit:point(0,60),path:beats[i%3].map(([x,d,wait])=>[x+(i>2?1.1:0),d-(i>2?1:0),wait])}))
      // Two who haven't come to look for anybody. One has the paper, the other
      // has to say what is written on it.
      const [first,second]=arrive(g,[point(-.6,76),point(.8,74.6)],{min:22,max:50})
      tags.officer=g.spawnAt('enemy',first.x,first.d,-1,{tag:'officer',training:'officer',calm:true,unit:'clerk',lantern:true,waitFor:true,speed:1.7,yaw:0,exit:point(0,60),path:[[0,72],[7.2,83],[7.4,92.4],[.6,93.4]]})
      Object.assign(g.person('taesik','man',second.x,second.d,0,{seed:58,activity:'interpreter'}),{path:[[.8,71],[8.2,82],[8.4,91.6],[3.2,92.8]],speed:1.75})
      g.step('go')
    },
    describe(g){
      const {step}=g.now,{grandmother}=g.tags
      const loud=g.hostile.some(a=>!a.calm)
      if(step==='go'){
        // Once he has had time to hear where it comes from, so does the marker.
        const near=distance(g.p,grandmother)<(g.now.heard>8?24:11)
        const waiting=!g.now.heardOut && !loud && !near
        g.mark(near || !waiting?grandmother:edge,'Find Dol’s grandmother before the soldiers do',loud?'They know you’re here':g.wary>.35?'Get down. Keep still':
          g.clock>g.now.heardOut+2 && g.clock<g.now.heardOut+asks?'They’re all looking at the officer. Cross behind them':waiting && g.at(edge,5)?'There are lanterns in the way. Wait for your moment':'Listen for her pipe. Three knocks')
      }else if(step==='talk' || step==='rise') g.mark(grandmother,step==='talk'?'Get her to come with you':'',step==='talk'?'Pick up her bowls, or offer her your back':'')
      else g.markPath('Walk her up to the others',loud?'':'Slowly. There are lanterns behind you',14)
    },
    action(g){
      const {step}=g.now,{grandmother}=g.tags
      if(step==='go' && g.log.sign && !g.log.scuffed && g.at(scratch,2.1)) return {title:'Scuff out the sign with your foot',time:.9,hands:'none',scuff:true}
      if(step==='go' && g.beside(grandmother,2.3) && !g.hostile.some(a=>!a.calm && distance(a,g.p)<26)) return {title:'Sit down beside her',sit:true}
      if(step!=='talk' || g.queue.length || !g.beside(grandmother,3)) return
      // Look at the one you mean.
      const bundle=bundleOf(g)
      const aim=at=>Math.cos(Math.atan2(at.x-g.p.x,at.d-g.p.d)-g.p.yaw)
      return aim(bundle)>aim(grandmother)+.012?{title:'Pick up her bowls',how:'bowls'}:{title:'Offer her your back',how:'back'}
    },
    use(g,{sit,how,scuff}){
      if(scuff){
        g.log.scuffed=true
        g.deeds.add('leftNothing')
        return g.talk('scuffed')
      }
      if(sit){
        g.step('talk')
        return g.talk('found')
      }
      g.log.why=how
      g.talk(how==='bowls'?'forTheBowls':'forTheBack')
      g.step('rise')
    },
    // The man with the paper asks. The boy with the good handwriting answers.
    // Who looks where goes by the clock, not by how long the words take.
    overhear(g){
      const {now,p,tags,clock}=g,{officer,taesik}=tags
      if(!officer?.calm || !taesik) return
      if(!now.heardOut){
        if(officer.path?.length>1 || distance(officer,officer.path?.[0]?point(...officer.path[0]):p)>1.4) return
        if(distance(p,officer)>24) return
        now.heardOut=clock
        officer.yaw=bearing(officer,taesik)
        // When an officer speaks, everybody looks at the officer. There won't
        // be a better moment to cross.
        // They come up to hear him, so nobody is left standing on the way across.
        Object.assign(officer,{pause:clock+40,rapt:clock+40})
        this.gather(g,40)
        // Whatever the two of them were whispering about can wait.
        if(now.step==='go') g.queue.length=Math.min(1,g.queue.length)
      }
      const past=clock-now.heardOut
      if(past<asks/2 && (now.step==='go' || !g.queue.length) && g.once('clerk')) g.talk(g.deeds.has('billsDown')?'hearth':'headache')
      if(past<asks || !g.once('clerkGoes')) return
      // He takes two of them back down with him. The third still has the foot
      // of the draw to look at. Low, and he sees nobody on the way across.
      Object.assign(officer,{path:[[7.4,92.4],[7.2,83],[0,72],[-2.6,65],[1.6,60]],waitFor:false,leaves:true,pause:clock+1.6,rapt:0})
      Object.assign(taesik,{path:[[8.4,91.6],[8.2,82],[.8,71],[-3.4,64],[.6,59]],leaves:true,pause:clock+2.6})
      const patrol=g.unit('patrol').filter(a=>a.calm).sort((a,b)=>b.d-a.d)
      for(const [i,a] of patrol.entries()) Object.assign(a,{
        pause:clock+(i?1.5+i:stays),rapt:clock+(i?14:stays),waitFor:false,speed:1.25,...i?{beat:null,leaves:true,path:[[7.4,93],[7.2,83],[0,72],[-2.6,65],[1.6+i,60]]}:{path:[[-1,89.6,2],[2.4,90.2,1.5],[-3.4,87.8,2.6]]}})
      if(!now.did.includes('clerk')) return
      g.talk('lower')
      this.after(g)
    },
    gather(g,time){
      const near=[[-1.4,94.8],[2.2,95.4],[-2.6,92.8],[.4,96],[3.6,94.2]]
      for(const [i,a] of g.unit('patrol').filter(a=>a.calm).entries()) Object.assign(a,{pause:0,rapt:g.clock+time,waitFor:true,speed:2.5,path:[near[i%5]]})
    },
    // They get to their feet when nobody is looking, however long she took to
    // be talked round.
    unwatched(g){
      if(g.now.heardOut) for(const a of g.unit('patrol')) Object.assign(a,{pause:0,rapt:Math.max(a.rapt||0,g.clock+14)})
      else{
        g.emit('whistle',g.tags.officer??point(0,92))
        this.gather(g,40)
      }
    },
    after(g){
      if(g.log.lie || !g.now.did.includes('clerk') || g.now.step==='talk' || g.now.step==='rise') return
      g.log.lie=g.deeds.has('billsDown')?'hearth':'headache'
      g.talk(g.log.lie+'After')
    },
    alarmed(g){
      g.log.warned=true
      if(g.tags.taesik) g.sendOff('taesik',[[8.4,91.6],[8.2,82],[.8,71],[-3.4,64],[.6,59]],{speed:4,leaves:true})
      g.now.waiting=false
      g.shout('seen')
      g.now.moreAt=g.clock+16
    },
    update(g){
      const {now,p,tags,clock}=g,{grandmother}=tags
      // Where they have arrived, they stay.
      for(const a of g.people) if(a.side>0 && a!==tags.lee && !a.path && !a.guardPoint && a.d>129) a.guardPoint=point(a.x,a.d)
      // Sitting beside her he is no taller than she is.
      now.low=now.step==='talk' || now.step==='rise'
      if(now.low) this.overhear(g)
      besideHer(g)
      if(now.step==='go'){
        if(!g.queue.length){
          if(p.d>93 && g.once('lamps')) g.talk('lamps')
        }
        this.overhear(g)
        // Three short knocks of a pipe on wood, and then she listens too.
        if(clock>now.tapAt && !g.hostile.some(a=>!a.calm)){
          now.taps=(now.taps||0)+1
          g.emit('knock',grandmother)
          if(distance(p,grandmother)<20) now.heard=(now.heard||0)+1
          now.tapAt=clock+(now.taps%3?.34:5.2)
        }
        nooks.forEach((nook,i)=>{
          if(i!==g.log.nook && g.at(nook,2.6) && !g.queue.length && g.once('nook'+i)) g.talk('notHere')
        })
        // Someone comes over to see what the knocking is. He watches his feet
        // on the way, and stops where he can't make out who sits there.
        if(!g.log.warned && clock>now.heardOut+asks+stays && distance(p,grandmother)<9 && g.once('visit')){
          const nosy=g.unit('patrol').filter(a=>a.calm && !a.leaves)[0]
          if(nosy){
            const at=g.field.nearest(grandmother.x+(p.x<grandmother.x?5:-5),grandmother.d-8)
            nosy.path=[[at.x,at.d,5],...nosy.path]
            nosy.rapt=clock+distance(nosy,at)/nosy.speed
            g.voice=nosy
          }
        }
        const {voice}=g
        if(voice?.calm){
          if(voice.pause>clock && g.once('rustle')) g.talk(g.log.prints?'printsUp':'printsDown','rustle')
        }
      }else if(now.step==='rise' && !g.queue.length){
        g.support(grandmother)
        this.unwatched(g)
        now.near=1.6
        march(g,[[grandmother.x,grandmother.d],...[[1.4,111],[2,117],[0,122],[-3,130.4]].filter(([,d])=>d>grandmother.d+1)],{lee:[2.6,1.2]})
        g.step('walk')
      }else if(now.step==='walk'){
        if(now.did.includes('clerkGoes') && now.march.at>1.5 && !g.queue.length) this.after(g)
        if(p.d>127.2){
          g.lower({dest:point(-2.6,130.8),speed:1.3,brave:false})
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
