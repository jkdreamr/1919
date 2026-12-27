// Plan of the 1920 mountain battlefield: collision and placement only. The
// renderer draws from the same lists, so a wall is never seen without
// stopping a round, and the simulation can run without a canvas.
import {Field,random} from './field.js'
import {bounds,deck,groundHeight,mountainHeight,ridgeX,streamX,streamHalfWidth,waterHeight} from './relief.js'

export const places={
  forest:{x:0,d:-32},messenger:{x:-10,d:-9},command:{x:0,d:8},
  ridge:{x:-30,d:37},lane:{x:0,d:38},stream:{x:30,d:37},
  injured:{x:-30,d:75},aid:{x:0,d:80},ford:{x:30,d:75},
  draw:{x:0,d:115},crossing:{x:30,d:105}
}
export const supplies=[{x:-15,d:5},{x:15,d:55},{x:-15,d:95}]
export const register={x:0,d:84}

// Worn ground. The first number is the half-width of the trodden strip.
export const trails=[
  [1.5,[1,-44],[0,-32],[-3,-23],[-10,-9],[-7,1],[0,8]],
  [1.2,[0,8],[-9,11.5],[-18,20],[-27,29],[-30,37],[-33,50],[-32,63],[-30,75],[-28,86],[-20,92],[-12,99],[-5,108],[0,115]],
  [1.9,[0,8],[.4,17],[-.8,27],[0,38],[-2.8,47],[-3.8,56],[-2.6,65],[0,72],[0,80],[7.4,83],[7.4,92],[3,103],[0,115],[.5,130],[0,158]],
  [1.3,[0,80],[-7.4,83],[-7.4,92],[-3,102],[0,115]],
  [1.3,[0,8],[9,10.5],[18,17],[25,28],[30,37],[38.5,46],[39.5,58],[36,69],[30,75],[23.5,84],[20,95],[21,105],[30,105],[39,105],[40.5,94],[38,83],[30,75]],
  [1,[0,115],[9,113],[21,105]],
  [1,[-3.8,56],[-12,52],[-21,51],[-33,50]],
  [1,[0,72],[-11,72.5],[-20,73],[-30,75]],
  [1,[-3.8,56],[6,54],[15,52.6],[24,53],[33,56],[39.5,58]],
  [1,[7.4,92],[13,93],[20,95]],
  [1,[-7,1],[-15,2.6]],[1,[-20,92],[-15,92.6]]
]
function toSegment(x,d,[ax,ad],[bx,bd]){
  const dx=bx-ax,dd=bd-ad
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(d-ad)*dd)/(dx*dx+dd*dd)))
  return Math.hypot(x-ax-t*dx,d-ad-t*dd)
}
// Metres from the edge of the nearest trodden strip, negative on the trail.
export function trailDistance(x,d){
  let best=Infinity
  for(const [width,...line] of trails) for(let i=1;i<line.length;i++){
    best=Math.min(best,toSegment(x,d,line[i-1],line[i])-width)
  }
  return best
}
function placeDistance(x,d){
  let best=Infinity
  for(const p of Object.values(places)) best=Math.min(best,Math.hypot(x-p.x,d-p.d))
  for(const p of supplies) best=Math.min(best,Math.hypot(x-p.x,d-p.d+1.4)+.6)
  return best
}

export const houses=[
  // Two rows face the lane. Gaps between them are the lateral alleys.
  {x:-9.2,d:31,w:6,l:8.4,rise:1.9,state:'whole',face:1},
  {x:9.4,d:26.5,w:6,l:7.6,rise:1.7,state:'burnt',face:-1},
  {x:8.6,d:41,w:6.4,l:9,rise:2,state:'whole',face:-1},
  {x:-10.4,d:43.4,w:5.6,l:7,rise:1.6,state:'shelled',face:1},
  {x:8.8,d:63.6,w:6,l:8,rise:1.8,state:'shelled',face:-1},
  {x:-10.6,d:64,w:5.6,l:7.4,rise:1.7,state:'burnt',face:1},
  // The aid post turns its porch south to the yard at (0,80).
  {x:0,d:88,w:10.6,l:5.6,rise:2,state:'aid',face:0},
  // Pounding mill on the far bank, reached from the ford or the stream.
  {x:44,d:66,w:4.6,l:5.4,rise:1.5,state:'whole',face:-1}
]
// Dry-stone field walls: x, d, width, length, height. Low runs can be vaulted.
export const walls=[
  [-5.1,24.6,.7,4.4,1.05],[-5.3,37.6,.7,2.6,1.35],[5,33.6,.7,4.8,1.35],[4.9,48.6,.7,3,1.05],
  [-8.4,49,4.6,.7,1.05],[-12.8,57.6,5.4,.7,1.35],[3.2,57.6,.7,4.4,1.35],[7.2,57.2,6,.7,1.35],
  [-6.7,68.8,.7,2.8,1.05],[5.2,70.4,.7,3.8,1.05],[9.6,73.6,7,.7,1.35],
  [-12.2,79.4,.7,8.6,1.35],[12.2,80,.7,7.6,1.35],[-9.4,75.6,3.6,.7,1.05],
  [13.4,33,.7,7.6,1.05],[14,43,.7,6,1.35],[20.4,60.6,.7,6.4,1.05],[18.4,76,.7,7.4,1.05]
]
// Stacked logs and earth. All face the draw, with room to pass at both ends.
export const breastworks=[
  [-5.2,15.4,5.6,.95],[6.2,15.8,5.4,.95],[-13.4,14.4,4.2,.95],
  [-26,42.6,4.4,.95],[-35.4,44.8,4.6,.95],[-28,57.6,4.8,.95],[-37,60.4,4,.95],[-26,69,4,.95],[-34.8,80.6,4.4,.95],
  [-4.7,97.2,4,.95],[3.4,98.4,3.6,.95],[14.6,99,4.2,.95],[36,97.6,3.6,.95],
  [-4.6,120.6,4.6,.95],[5,122.4,4.8,.95]
]
// x, d, width, length, height. Authored first; the scatter fills around them.
const bluffs=[
  // Rock band under the ridge. One gully at d=51 and one track at d=73 climb it.
  [-17.6,33,5.6,7,4.4],[-18.4,42.4,6,7.4,5],[-18,59.4,5.8,7,5.2],[-17.4,66.4,4.6,4.6,3.6],
  [-18.2,81.4,5.4,7,4.6],
  // Shoulders of the draw.
  [-15.4,118,8,7,6],[-13,129,7,8,7],[14.6,121,6.4,7,5.4],[13,131.5,7,7,6.6],[-11,142,6,8,6],[11.5,143,6,8,6],
  // The back of the ridge.
  [-43.4,26,5,8,4.4],[-44,40,5,9,5],[-44.2,56,5,9,5.4],[-43.6,71,5,8,5],[-43,88,5.4,8,4.6],
  // Forest gate and the high bank above the stream.
  [-12.4,-22,4.4,4,2.8],[7.6,-17.4,5,4,3],[45,28,4.6,8,3.6],[45.4,82,4.4,7,3.8],[45,112,5,7,4.4]
]
const boulders=[
  [-3.4,-13.4,2.2,1.8,1.5],[4.6,-4.6,2.6,2,1.5],[-16.6,-14.6,2.4,2,1.7],
  [-22.6,30.8,2.4,2.2,1.6],[-24.4,34.4,1.9,1.9,1.4],[-34.6,33.4,2.4,2,1.7],[-29,47.4,1.9,1.7,1.25],[-37.4,52,2.6,2.2,1.8],
  [-26.8,63.6,2.2,2,1.5],[-36,69.4,2.4,2.2,1.6],[-25.6,79.4,2.3,2,1.5],[-33.8,88.6,2.5,2.1,1.6],[-23.4,97,2.4,2.1,1.6],
  [22.6,35.8,2.4,2,1.5],[34.6,33,2.2,2,1.5],[27.4,44.6,2.6,2,1.6],[34.4,50.8,2,1.8,1.3],[29.6,60.6,2.6,2.1,1.7],[41.6,52.6,2,1.8,1.3],
  [25,69.4,2.3,2,1.5],[35.4,79.6,2.4,2.1,1.6],[27,88.4,2.4,2.1,1.6],[33.4,92.2,2.2,1.9,1.5],[16.2,87.8,2.1,1.9,1.5],
  [-10.2,108.4,2.3,2,1.6],[7.6,107.4,2.2,2,1.6],[14.4,109.6,2.6,2.2,1.8],[-7.6,113.6,1.9,1.7,1.3],[5.8,117.4,1.9,1.7,1.35],[-2.8,126.6,2.2,1.9,1.5],[4.2,128.6,2,1.8,1.4]
]
// Fallen trunks: x, d, length, runs east-west. Waist high and vaultable.
export const logs=[
  [6.2,-27,5.6,true],[-6.4,-29.6,5,false],[-14.6,-4.4,5.4,true],[3.4,-11.6,4.4,true],
  [-37.6,38.8,4.6,true],[-23.4,58.6,4.6,false],[-31.8,68.4,4.2,true],[-37.4,75.4,5,false],
  [23.4,63.4,4.6,false],[39.4,72.8,4.4,true],[-15.8,103.4,5,true],[16.4,114.4,4.8,true]
]
const props=[
  // kind, x, d, width, length, height, vaultable
  ['cart',4,20.6,2.2,3.4,1.25],['cart',-6.4,54.4,3.2,2,1.1],
  ['rick',18.2,30.4,2.6,2.6,2.7],['rick',21.4,45.6,2.4,2.4,2.5],['rick',16.8,69.6,2.4,2.4,2.5],['rick',41.6,36.4,2.4,2.4,2.5],['rick',-14.4,88.4,2.4,2.4,2.5],
  ['woodpile',-13,37.4,1.1,3,1.2],['woodpile',12.8,48.6,1.1,2.6,1.2],['woodpile',7.4,79,1.1,2.6,1.2],
  ['jars',-6.8,76.8,2.2,1,.9],['jars',12.4,68.6,1,2.2,.9],
  ['table',-3.4,10.8,1.6,1,.82],['shelter',-9.4,5.8,3.8,3,2],['shelter',7.4,5,3.8,3,2],
  ['cairn',-5.4,124.4,2.2,2.2,1.7],['well',5.4,75.2,1.7,1.7,.85]
]

export function mountains(){
  const field=new Field(bounds.width,bounds.end,bounds.start)
  field.elevation=mountainHeight
  // Only shots break the surface. Feet still follow the submerged bed.
  const inStream=(x,d)=>Math.abs(x-streamX(d))<streamHalfWidth(d)+2.3
  field.shotSurface=(x,d)=>inStream(x,d)?Math.max(waterHeight(d),mountainHeight(x,d)):mountainHeight(x,d)
  field.groundMaterial=(x,d)=>{
    if(Math.abs(x-deck.x)<=deck.halfLength && Math.abs(d-deck.d)<=deck.halfWidth) return 'wood'
    return inStream(x,d) && waterHeight(d)>mountainHeight(x,d)?'water':'soil'
  }
  const rng=random(192010)
  const plan={field,places,supplies,houses:[],walls:[],breastworks:[],bluffs:[],boulders:[],logs:[],crates:[],props:[],trees:[],stumps:[],elder:{x:.4,d:56.4}}
  field.scenery=plan
  // Height is measured from the lowest ground under the footprint, so a
  // wall across a slope has no gap at its downhill end.
  function solid(x,d,w,l,h,vaultable=false,surface='stone',settle=true){
    const corners=[[0,0],[-1,-1],[1,-1],[-1,1],[1,1]].map(([i,j])=>groundHeight(x+i*w/2,d+j*l/2))
    const base=settle?Math.min(...corners):corners[0]
    const block=field.block(x,d,w,l,h+corners[0]-base,vaultable,surface)
    block.base=base
    return block
  }
  const list=(name,item)=>{plan[name].push(item);return item}
  const clear=(x,d,trail,place=2.6)=>trailDistance(x,d)>trail && placeDistance(x,d)>place

  for(const house of houses){
    const y=solid(house.x,house.d,house.w,house.l,house.state==='burnt'?2.1:3).base
    list('houses',{...house,y:groundHeight(house.x,house.d),base:y})
  }
  for(const [x,d,w,l,h] of walls){
    const block=solid(x,d,w,l,h,h<1.2)
    list('walls',{x,d,w,l,h,base:block.base})
  }
  for(const [x,d,w,h] of breastworks){
    solid(x,d,w,.8,h,true,'wood')
    list('breastworks',{x,d,w,h})
  }
  for(const [x,d,w,l,h] of bluffs){
    solid(x,d,w,l,h)
    list('bluffs',{x,d,w,l,h,y:groundHeight(x,d)})
  }
  for(const [x,d,w,l,h] of boulders){
    solid(x,d,w,l,h)
    list('boulders',{x,d,w,l,h,y:groundHeight(x,d),yaw:Math.floor(rng()*4)*Math.PI/2+(rng()-.5)*.3})
  }
  for(const [x,d,length,across] of logs){
    solid(x,d,across?length:.7,across?.7:length,.72,true,'wood')
    list('logs',{x,d,length,across})
  }
  for(const [kind,x,d,w,l,h] of props){
    solid(x,d,w,l,h,false,kind==='jars'||kind==='cairn'||kind==='well'?'stone':kind==='shelter'?'canvas':'wood')
    list('props',{kind,x,d,w,l,h,y:groundHeight(x,d)})
  }
  for(const [i,{x,d}] of supplies.entries()){
    const block=solid(x,d,1.6,1.1,.9,false,'wood',false)
    list('crates',{x,d,y:block.base,n:1,supply:i})
  }
  // The old village tree splits the lane. Its trunk ends the long view north.
  solid(plan.elder.x,plan.elder.d,1.7,1.7,6,false,'wood')
  // Rails close both long edges of the timber crossing.
  for(const side of [-1,1]){
    const rail=field.block(deck.x,deck.d+side*(deck.halfWidth+.12),2*deck.halfLength,.24,1.05,false,'wood')
    rail.base=deck.height
    // The posts and stringers under the deck stop rounds along the stream.
    for(const x of [-1,1]){
      const pier=field.block(deck.x+x*5.2,deck.d+side*(deck.halfWidth-.3),.6,.6,2,false,'wood')
      pier.base=deck.height-2.1
      pier.h=2
      pier.under=true
    }
  }
  // Steep scree and rock close the rim on both sides. Leave the ends of the
  // valley to the field bounds.
  for(const side of [-1,1]) for(let d=bounds.start+4;d<bounds.end;d+=8){
    solid(side*53,d,10,8,4)
  }

  // Forest, woods and lone trees. Density follows the ground, and every
  // trunk stands clear of the trails and the authored cover.
  function density(x,d){
    const stream=Math.abs(x-streamX(d))-streamHalfWidth(d)
    if(stream<1.6) return 0
    if(d<-3) return .92
    if(x<-20) return .5-.12*Math.sin(d*.21+x*.1)
    if(d>112) return .62
    if(x>42) return .7
    if(x>12) return .13
    if(d<14) return .3
    return .05
  }
  const step=3.1
  for(let d=bounds.start+1;d<bounds.end-1;d+=step) for(let x=-46;x<=46;x+=step){
    const u=x+(rng()-.5)*2.3,v=d+(rng()-.5)*2.3
    const chance=rng(),size=rng(),kind=rng(),yaw=rng()*Math.PI*2
    if(chance>density(u,v) || !clear(u,v,.75,3.1) || !field.open(u,v,1.05)) continue
    const high=groundHeight(u,v)
    const species=kind<.1?'birch':kind<(high>2.5?.24:.5)?'oak':'pine'
    const scale=(species==='pine'?.86:.78)+.42*size
    solid(u,v,.46,.46,5,false,'wood')
    list('trees',{x:u,d:v,y:high,species,scale,yaw,variant:Math.floor(size*977)})
  }
  for(let i=0;i<190;i++){
    const x=(rng()-.5)*88,d=bounds.start+3+rng()*190,size=.7+rng()*1.1
    if(x>12&&d<108&&Math.abs(x-streamX(d))<8 || !clear(x,d,.6,3) || !field.open(x,d,1.1)) continue
    if(rng()<.22) {
      solid(x,d,.7,.7,.5,false,'wood')
      list('stumps',{x,d,y:groundHeight(x,d),yaw:rng()*6.28,size:.8+rng()*.4})
    }else{
      const h=size*.62
      solid(x,d,size,size*.9,h,h<.9)
      list('boulders',{x,d,w:size,l:size*.9,h,y:groundHeight(x,d),yaw:rng()*6.28,small:true})
    }
  }
  return field
}
export {bounds,deck,groundHeight,mountainHeight,ridgeX,streamX,streamHalfWidth}
