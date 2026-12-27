import {Field,random} from './field.js'
import {hearth,supplyCases} from './camp.js'
import {arms,barrier,bed,bench,cows,fireAt,height,heap,hurdles,kitchen,lamps,lures,naps,onRun,plank,run,stopAt,streamX,tents,wagon} from './bivouacPlaces.js'

// A hillside at night: the gully with one small fire at the bottom, the road
// up, and fifty men asleep at the top of it beside a stream.
export function bivouac(art){
  const field=new Field(44,128,-12),rng=random(9147)
  field.elevation=height
  field.groundMaterial=(x,d)=>Math.abs(x-streamX(d))<1.3 && d>62 && d<109?'water':'dirt'
  art?.terrain(height)
  const lift=(x,d)=>height(x,d)
  const shape=(type,x,y,d,...rest)=>art?.shape(type,x,y+lift(x,d),d,...rest)
  const timber=(...a)=>shape('timber',...a),pole=(...a)=>shape('pole',...a)
  const blade=(x,d,h,crop=true)=>art?.blade(x,d,h,crop,lift(x,d)-.02)
  const wood=0x71442c,beam=0x482a20
  // A kit made for flat ground, lifted onto this one.
  const kit=art && {shape,shadow:(x,d,w,l)=>shape('shade',x,.03,d,w,l,1,0xffffff,0,-Math.PI/2)}
  const rock=(x,d,w,l,h)=>{
    field.block(x,d,w,l,h)
    shape('coverGranite',x,-.12,d,w*1.12,h+.12,l*1.12,0x7d776c,0)
  }
  const trunk=(x,d,s)=>{
    field.block(x,d,.42*s,.42*s,4,false,'wood')
    art?.tree(x,d,s,true,false,lift(x,d)-.05)
  }

  // ---- The gully ----
  for(const s of [-1,1]) for(let i=0;i<7;i++) rock(s*(7.6+.8*Math.sin(i*2.1)),-6+i*3.3,2.6,3.5,1.7+.5*Math.sin(i*1.7+s))
  rock(-2.5,14.7,3.7,1.5,1.7)
  rock(3.1,14.9,4.1,1.6,1.9)
  rock(-5.2,15.4,2.4,2,1.8)
  rock(0,-8.6,15,1.4,1.9)
  field.block(fireAt.x,fireAt.d,.9,.9,.3)
  if(art){
    art.fires.push({x:fireAt.x,d:fireAt.d,y:lift(fireAt.x,fireAt.d),size:.5})
    hearth(kit,fireAt.x,fireAt.d)
    // What is left of the cart, stacked to burn.
    for(let i=0;i<6;i++) timber(-4.6+.1*(i%3),.08+.09*Math.floor(i/3),6.6+.2*(i%3),.13,.08,1.9,i%2?0x8f6d4b:0x74543a,.16*Math.sin(i*2))
    timber(bench.x,.1,bench.d,.29,.19,2.3,0x74543a,-bench.yaw)
    timber(plank.x,.1,plank.d,.27,.19,2.1,0x8a6846,-plank.yaw)
    // An armful at the feeder's elbow.
    for(let i=0;i<7;i++) pole(-1.02+.05*Math.sin(i*2.2),.04+.05*Math.floor(i/3),5.02+.06*(i%3),.045,.62,.045,i%2?0x5a4230:0x6b4e36,.5+.2*Math.sin(i),Math.PI/2)
  }
  for(const at of arms) field.block(at.x,at.d,.5,.5,1.1,false,'wood')

  // Straw under whoever is lying down.
  const litter=({x,d,yaw},n=54)=>{
    if(!art) return
    const s=Math.sin(yaw),c=Math.cos(yaw)
    for(let i=0;i<n;i++){
      const along=.15-2*rng(),side=(rng()-.5)*1.05
      shape('stalk',x+along*s+side*c,.025+.045*rng(),d+along*c-side*s,.12,.03,.62,i%4?0xb99a58:0xcbb06c,-yaw+(rng()-.5)*1.5,(rng()-.5)*.1)
    }
  }
  for(const at of [bed,...Object.values(naps)]) litter(at)

  // ---- The road and the slope ----
  const near=(x,d,r)=>run.some(q=>Math.abs(q.x-x)<r && Math.abs(q.d-d)<r)
  const walls=[[-11.5,74,8,.7],[9.4,75.6,9,.7],[-10.6,61,9,.7],[-2.2,58.6,5,.7],[15,50,7,.7],[-17,49,8,.7],[8.4,41.6,8,.7],[-17.6,36,9,.7],[10.6,33.6,5,.7],[-8,25.6,6,.7],[13.6,23,6,.7]]
  for(const [x,d,w,l] of walls) if(!near(x,d,1)){
    field.block(x,d,w,l,.72,true)
    for(let i=0;i<w*3.2;i++) shape('cobble',x-w/2+(i+.5)/3.2+.1*rng(),.16+.3*(i%2),d+(rng()-.5)*.24,.46+.2*rng(),.34,.42,0x7f796d,rng()*6)
  }
  for(let i=0;i<46;i++){
    const s=i%2?1:-1,x=s*(15+rng()*25),d=6+rng()*112
    if(near(x,d,2.6) || Math.abs(x-streamX(d))<3 && d>58 || tents.some(t=>Math.abs(t.x-x)<4.5 && Math.abs(t.d-d)<4.5) || x>-20 && d>86 && x<18) continue
    trunk(x,d,1.05+.6*rng())
  }
  if(art) for(let i=0;i<9000;i++){
    const x=(rng()-.5)*80,d=13+rng()*110
    if(d>86 && Math.abs(x)<16 && rng()<.8 || near(x,d,.75) && rng()<.7) continue
    blade(x,d,.1+.42*rng()**2)
  }
  if(art) for(let i=0;i<360;i++){
    const x=(rng()-.5)*62,d=12+rng()*108,s=.05+.3*rng()**3
    shape(s>.2?'cobble':'gravel',x,-.03,d,s,s*.6,s*.9,0x857d70,rng()*6)
  }

  // ---- The stream ----
  if(art) for(let d=61;d<108.6;d+=.42){
    for(const s of [-1,1]){
      const w=.2+.5*rng()**2
      shape('cobble',streamX(d)+s*(1.25+.6*rng()),-.08,d,w,w*.62,w*.9,0x6d6a64,rng()*6)
    }
    if(rng()<.5) blade(streamX(d)+(rng()<.5?-1:1)*(2.1+rng()),d,.3+.5*rng())
  }
  // The far bank is too steep to be a way round.
  for(let d=62;d<111;d+=4) field.block(streamX(d)-3,d,1.8,4.1,2.4,false,'dirt')

  // ---- The column ----
  const canvas=[0x8f8867,0x9a9273,0x857f62]
  for(const [i,t] of tents.entries()){
    const {x,d,turned}=t,cloth=canvas[i%3],yaw=turned?-Math.PI/2:0
    field.block(x,d,turned?4.6:4.2,turned?4.2:4.6,2.3,false,'canvas')
    if(!art || t.id==='captain') continue
    kit.shadow(x,d,6,6)
    for(const side of [-1,1]){
      shape('campCanvas',x+side*1.079,1.174,d,4.779,3.204,2,cloth,side*Math.PI/2,-.743)
      for(const off of [-2.26,0,2.26]) timber(x+side*1.08,1.139,d+off,3.212,.064,.083,wood,0,0,-side*.827)
      for(const off of [-2.26,2.26]) pole(x+side*2.195,.137,d+off,.081,.31,.081,wood,0,0,-side*.156)
      shape('tentEnd',x,1.16,d+side*2.294,4.216,2.321,.58,cloth)
      pole(x,1.18,d+side*2.39,.092,2.52,.092,beam)
    }
    shape('tentEnd',x,.891,d-2.317,1.777,1.78,.22,0x3a352b)
    timber(x,2.34,d,.13,.12,5.15,wood)
    // Nobody's boots fit under a tent that was made for four.
    for(let k=0;k<4;k++){
      const u=x-.66+.44*k,turn=(rng()-.5)*.5
      for(const s of [-1,1]) shape('box',u+s*.07,.1,d-2.72-.1*rng(),.085,.2,.11,k===i%4?0x9c8f72:0x2c2622,turn,.2)
      shape('box',u,.12,d-2.5,.26,.2,.3,0x5b5a45,turn)
    }
  }
  const crate=(x,d,n=1)=>{
    field.block(x,d,1.6,1.1,n*.9,n===1,'wood')
    if(kit) supplyCases(kit,x,d,n)
  }
  crate(-6.2,101.6,1)
  crate(-4.9,94.4,1)
  crate(14.2,98.8,2)
  crate(17.4,105,1)
  crate(-15.3,101.4,1)
  // Two lads and a lamp.
  for(const [x,d] of [[-15.6,98.4],[-13.7,100.1]]) shape('box',x,.2,d,.5,.4,.42,0x8a6f4c,.4)
  // The kitchen: embers, two pots on a bar, a stack of tins.
  field.block(kitchen.x,kitchen.d,1.7,1.1,.7)
  if(art){
    art.fires.push({x:kitchen.x,d:kitchen.d,size:.34,y:lift(kitchen.x,kitchen.d)})
    hearth(kit,kitchen.x,kitchen.d)
    for(const s of [-1,1]) pole(kitchen.x+s*1.05,.7,kitchen.d,.07,1.4,.07,beam)
    pole(kitchen.x,1.34,kitchen.d,.05,2.2,.05,beam,0,0,Math.PI/2)
    for(let i=0;i<11;i++) shape('pole',-3.2+.13*(i%4),.05+.105*Math.floor(i/4),98.1+.07*(i%2),.11,.1,.11,0xa39b86)
  }
  // The wagon stands behind the picket rope with everybody's luggage on it.
  field.block(wagon.x,wagon.d,2.4,1.5,1.5,false,'wood')
  for(const [x,d] of [[-17.2,113.2],[-8.8,113.2]]){
    field.block(x,d,.14,.14,1.2,false,'wood')
    pole(x,.55,d,.12,1.2,.12,beam)
  }
  pole(-13,1.02,113.2,.03,8.4,.03,0xb69a69,0,0,Math.PI/2)
  if(art){
    for(let i=0;i<90;i++) shape('stalk',heap.x+(rng()-.5)*1.4,.05+.34*rng()*(1-Math.abs(rng()-.5)),heap.d+(rng()-.5)*1.1,.12,.03,.7,0xc2a45e,rng()*6)
    for(const at of lures){
      if(at.look==='grass') for(let i=0;i<230;i++){const a=rng()*7,r=.75*Math.sqrt(rng());blade(at.x+r*Math.cos(a),at.d+r*Math.sin(a),.2+.34*rng())}
      if(at.look==='hay') for(let i=0;i<70;i++) shape('stalk',at.x+(rng()-.5)*.9,.05+.42*rng(),at.d+(rng()-.5)*.8,.14,.03,.6,0xbfa566,rng()*6)
      if(at.look==='water'){
        for(const s of [-1,1]) timber(at.x+s*.3,.27,at.d,.06,.42,1.5,wood)
        for(const s of [-1,1]) timber(at.x,.27,at.d+s*.74,.6,.42,.06,wood)
        shape('box',at.x,.36,at.d,.54,.02,1.42,0x1d2a33)
      }
    }
  }
  // Everything she is going to knock over. See the run in bivouacPlaces.js.
  for(const h of hurdles){
    const at=onRun(h.s,h.o)
    if(['crate','pots','stack','rocks'].includes(h.kind)) field.block(at.x,at.d,.9,.9,.6,true,h.kind==='rocks'?'stone':'wood')
    if(h.kind!=='line' && h.kind!=='branch') continue
    for(const s of h.kind==='line'?[-1,1]:[1]){
      const q=onRun(h.s,s*2.5)
      field.block(q.x,q.d,.2,.2,1.9,false,'wood')
      if(h.kind==='line') pole(q.x,1.05,q.d,.07,2.25,.07,beam)
    }
  }
  // Two more of them on the picket rope, who came by the same road as she did.
  for(const at of cows) field.block(at.x,at.d,1,2.2,1.4,false,'wood')
  if(art){
    const at=onRun(stopAt+1.5)
    for(let i=0;i<420;i++){const a=rng()*7,r=1.5*Math.sqrt(rng());blade(at.x+r*Math.cos(a),at.d+r*Math.sin(a),.3+.4*rng())}
  }
  field.props??=[]
  // Paper lanterns. The flame only tells the two spare lights where to go.
  for(const at of lamps){
    field.props.push({kind:'lantern',x:at.x,d:at.d,y:at.y+.24},{kind:'flame',x:at.x,d:at.d,y:at.y,hidden:true})
    if(at.y>1.2){
      pole(at.x+.2,.98,at.d,.06,2.05,.06,beam)
      timber(at.x+.08,2,at.d,.34,.04,.04,wood)
    }
  }
  for(const s of [-1,1]){
    field.block(barrier.x+s*(barrier.w/2+.2),barrier.d,.3,.3,1.3,false,'wood')
    pole(barrier.x+s*(barrier.w/2+.2),.6,barrier.d,.18,1.3,.18,beam)
  }
  return field
}
