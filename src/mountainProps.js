import {distance,point} from './field.js'
import {bills,bowls,hearth,extra,pot,scratch,jar} from './mountainPlaces.js'
import {bundleOf} from './mountainHollow.js'

// The small things of the valley: where each lies, whose hands it is in, and
// what everybody does with their hands meanwhile. Worked out from the state
// of the scene, so a checkpoint can't bring back a bowl twice.
const east=Math.PI/2
const facing=[east,-east,east],full={kind:'bowl',rice:true}
const stack=(put,id,{x,d},n,y)=>{
  for(let i=0;i<n;i++) put(id+i,'bowl',x+(i%2)*.2-.1,d+Math.floor(i/2)%2*.02,{y:y+Math.floor(i/2)*.047,yaw:i,empty:true})
}
const names=log=>['최성호','이동욱','윤남일','오만수','김덕재','한준서',...log.written?.includes('haeSu')?['정해수']:[]]

export function dress(g){
  const {now,log,tags,phase,p}=g,{step}=now
  const store=g.furnished??=new Map(),list=[]
  // Anything that keeps its name keeps its mesh.
  const put=(id,kind,x,d,more={})=>{
    const prop=store.get(id)??{kind}
    store.set(id,prop)
    list.push(Object.assign(prop,{x,d},more))
  }
  const hands=new Map()
  const give=(tag,holding)=>{if(tags[tag]?.hp) hands.set(tags[tag],holding)}
  const poses=new Map()
  const pose=(tag,name)=>{if(tags[tag]?.hp && !tags[tag].path && !tags[tag].dest) poses.set(tags[tag],name)}
  let held=null
  const busy=g.hold>0 && g.action

  if(phase.id==='wade' || phase.id==='hamlet'){
    const up=now.bills??[true,true,true]
    bills.forEach((at,i)=>{if(up[i]) put('bill'+i,'handbill',at.wall,at.d,{y:1.22,yaw:facing[i],pitch:east,seed:i+1})})
    if(!log.pot) put('pot','cauldron',pot.x,pot.d,{cold:true,lid:true})
    if(!now.did.includes('wrapped') && log.pot!=='carried'){
      put('tray','desk',bowls.x+.3,bowls.d,{yaw:east})
      stack(put,'bowl',{x:bowls.x+.3,d:bowls.d},10,.21)
    }else if(step!=='farewell' || tags.grandmother?.hp) give('grandmother','sack')
    if(step==='carry') held={kind:'cauldron',cold:true,lid:true}
    pose('v1','hammer')
    pose('v3','wash')
    pose('v5','wash')
  }else if(phase.id==='supper'){
    if(step!=='walk') put('pot','cauldron',-28.4,88.9,{cold:true,lid:true})
    if(step==='share'){
      held='rice'
      for(const tag of now.fed) give(tag,'rice')
    }
  }else if(phase.id==='search'){
    const {grandmother}=tags
    if(grandmother && ['go','talk'].includes(step)){
      const {x,d}=bundleOf(g)
      put('bundle','sack',x,d,{yaw:.6})
    }else if(log.why) give('lee','sack')
  }else if(phase.id==='dig'){
    // The gun waits behind the gap, goes between two pairs of hands, and stands.
    if(step==='carry') held={kind:'maxim'}
    else put('maxim','maxim',...phase.gunRests(g))
    if(!log.jobs.includes('pine')) put('axe','axe',-5.4,113.1,{y:.12,pitch:east})
    for(const {men,job} of now.crews??[]) if(job) for(const tag of men) pose(tag,'hammer')
    if(busy?.job){
      if(busy.job==='pine') held='axe'
      pose('lee','hammer')
    }
  }else if(phase.id==='overhang'){
    if(step==='count' || step==='call') pose('mentor','write')
    else if(step==='book' || step==='taught') give('mentor',{kind:'roster',names:names(log)})
    if(tags.haeSu?.hp && step!=='count') pose('haeSu','warm')
  }else if(phase.id==='ridge'){
    if(step==='letter' && now.did.includes('ahead')) busy?held='letter':give('namIl','letter')
  }else if(phase.id==='name'){
    if(['comes','book'].includes(step)) give('mentor',{kind:'roster',names:names(log)})
  }else if(phase.id==='breakfast' || phase.id==='north'){
    put('jar','jar',jar.x,jar.d-.9)
    put('pot','cauldron',hearth.x,hearth.d,{cold:!log.fire,lid:!log.fire})
    if(phase.id==='breakfast'){
      const left=10-now.served.length-(log.extra?1:0)-(step==='serve' || step==='tenth'?1:0)
      put('tray','desk',hearth.x+.9,hearth.d-.35)
      stack(put,'bowl',{x:hearth.x+.9,d:hearth.d-.35},left,.21)
      for(const tag of now.served) give(tag,full)
      if(step==='serve' || step==='tenth') held=full
      if(step==='boil') pose('grandmother','cook')
    }
    if(log.extra) put('tenth','bowl',extra.x,extra.d,{rice:true})
  }
  for(const a of g.people){
    const thing=hands.get(a)??null,kind=thing?.kind??thing
    if((a.holding?.kind??a.holding??null)!==kind) a.holding=thing
    const act=poses.get(a)??null
    if((a.pose??null)!==act) a.pose=act
  }
  if((g.held?.kind??g.held??null)!==(held?.kind??held)) g.held=held
  g.field.props=list
}
