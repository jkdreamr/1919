// Plan of the 1920 mountain battlefield: collision and placement only. The
// renderer draws from the same lists, so a wall is never seen without
// stopping a round, and the simulation can run without a canvas.
import {Field,random} from './field.js'
import {bounds,deck,groundHeight,mountainHeight,spring,streamX,streamHalfWidth,waterHeight} from './relief.js'

// Everybody goes one way through this valley: up the stream, through the
// hamlet, over the shoulder, along the crest, across and down the far side.
export const places={
  ford:{x:23.4,d:-36},landing:{x:23,d:0},lane:{x:0,d:38},porch:{x:3.4,d:63.4},yard:{x:0,d:80},
  pines:{x:-27,d:85},mouth:{x:0,d:106},shoulder:{x:-7,d:138},overhang:{x:-17,d:150},
  crest:{x:-26,d:168},nose:{x:-22,d:205},bank:{x:18,d:222},landfall:{x:40.6,d:227},
  bluff:{x:41,d:243},saddle:{x:18,d:265},hut:{x:0,d:298},north:{x:0,d:322}
}
export const supplies=[{x:4.2,d:131.4},{x:-23.4,d:151},{x:14.6,d:215.4}]

// Worn ground. The first number is the half-width of the trodden strip.
export const trails=[
  [1.4,[22,-41],[23.4,-30],[24,-16],[23,0],[16,8],[7,13],[0,18]],
  [1.9,[0,18],[-.8,27],[0,38],[-2.8,47],[-3.8,56],[-2.6,65],[0,72],[0,80],[7.4,83],[7.4,92],[3,100],[0,108],[0,122]],
  [1.2,[0,8],[-9,11.5],[-18,20],[-27,29],[-30,37],[-33,50],[-32,63],[-30,75],[-27,85]],
  [1.1,[0,80],[-7.4,81.6],[-14,83.6],[-21,85],[-27,85]],
  [1.1,[-27,85],[-21,91],[-13,97],[-5,102],[0,106]],
  [1.2,[0,122],[-3,131],[-7,138],[-12,145],[-17,150],[-22,157],[-26,168],[-27.4,182],[-25.6,195],[-22,205],[-13,214],[-2,220],[9,222],[18,223.6],[22,226]],
  [1.5,[22,226],[30,226],[39,226],[41.4,234],[41,243],[36,253],[27,261],[18,265],[10,272],[3,281],[-1.6,290],[0,298],[1.6,309],[0,329]],
  // The column's road: past the draw on its east side, then the valley floor.
  [1.5,[7.4,92],[14,97],[21,104],[22,118],[20,134],[14,152],[11,172],[12.6,192],[17,208],[20,219],[22,226]],
  [1,[-3.8,56],[-12,52],[-21,51],[-33,50]],
  [1,[0,18],[0,8],[10,-1],[23,0]]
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
// The floor under the crest was cleared for terraces. Keep that view open.
export const cleared=(x,d)=>d>150 && d<232 && x>-15 && x<25 || Math.abs(x)<9 && d>92 && d<126
// Where the machine gun may stand, one place on each knoll.
export const knollGuns={west:{x:-13.6,d:127.3},east:{x:11.6,d:129.6}}
// From the ropes to the two white stones beside the lane (mountainPlaces.js):
// whoever has to pull at the right moment has to see it. And from the knolls
// down the lane, for whoever sits at the machine gun.
const watched=[[[-7.8,127],[1.9,107.4]],[[-7.8,127],[2.3,116.4]],
  ...Object.values(knollGuns).flatMap(({x,d})=>[[6,99],[0,113],[-1,121]].map(at=>[[x,d],at])),
  // One stood right beside the muzzle.
  [[11.6,129.6],[12.4,121]]]
// What stood in front of the gun was cut with the bayonet before it was set up.
export const cutAway=(x,d)=>Object.values(knollGuns).some(gun=>{
  const out=Math.hypot(x-gun.x,d-gun.d),along=((x-gun.x)*-gun.x+(d-gun.d)*(113-gun.d))/Math.hypot(gun.x,113-gun.d)
  return out<17 && along>.8*out
})
function placeDistance(x,d){
  let best=Infinity
  for(const p of Object.values(places)) best=Math.min(best,Math.hypot(x-p.x,d-p.d))
  for(const p of supplies) best=Math.min(best,Math.hypot(x-p.x,d-p.d+1.4)+.6)
  return best
}

export const houses=[
  // Two rows face the lane. Eleven families cooked for the company here.
  {x:-9.2,d:31,w:6,l:8.4,rise:1.9,state:'whole',face:1},
  {x:9.4,d:26.5,w:6,l:7.6,rise:1.7,state:'whole',face:-1},
  {x:8.6,d:41,w:6.4,l:9,rise:2,state:'whole',face:-1},
  {x:-10.4,d:43.4,w:5.6,l:7,rise:1.6,state:'whole',face:1},
  {x:8.8,d:63.6,w:6,l:8,rise:1.8,state:'whole',face:-1},
  {x:-10.6,d:64,w:5.6,l:7.4,rise:1.7,state:'whole',face:1},
  // The last house turns its porch south to the yard at (0,80).
  {x:0,d:88,w:10.6,l:5.6,rise:2,state:'aid',face:0},
  // Pounding mill on the far bank.
  {x:44,d:66,w:4.6,l:5.4,rise:1.5,state:'whole',face:-1},
  // The charcoal burner's house on the far side of the saddle.
  {x:-8.4,d:301.6,w:5.2,l:6.4,rise:1.6,state:'whole',face:1}
]
// Dry-stone field walls: x, d, width, length, height. Low runs can be vaulted.
export const walls=[
  [-5.1,24.6,.7,4.4,1.05],[-5.3,37.6,.7,2.6,1.35],[5,33.6,.7,4.8,1.35],[4.9,48.6,.7,3,1.05],
  [-8.4,49,4.6,.7,1.05],[-12.8,57.6,5.4,.7,1.35],[3.2,56.6,.7,3.4,1.35],
  [-6.7,68.8,.7,2.8,1.05],[5.2,70.4,.7,3.8,1.05],[9.6,73.6,7,.7,1.35],
  [-12.2,77,.7,5,1.35],[12.2,80,.7,7.6,1.35],[-9.4,75.6,3.6,.7,1.05],
  [13.4,33,.7,7.6,1.05],[14,43,.7,6,1.35],[20.4,60.6,.7,6.4,1.05],[18.4,76,.7,7.4,1.05],
  // Terraces nobody has planted this year, on the floor below the crest.
  [6,160,7,.7,1.05],[1,176,.7,6,1.05],[7,189,6,.7,1.05],[1.6,203,5.4,.7,1.05],[10,209.6,4.4,.7,1.05]
]
// Stacked logs and earth, facing the way the column will come.
export const breastworks=[
  [-10.6,125.4,4.4,.95],[10.6,126.2,4.4,.95],[-3.4,132.4,4,.95],
  [7,216.6,4.6,.95],[17.4,217.4,4.4,.95],[-4.6,214.6,4,.95],[40.4,219.6,4.4,.95],
  // Where a man stands who holds the near end of the bridge.
  [25.4,219.8,4.2,.95],[31.2,214.8,3.4,.95]
]
// x, d, width, length, height. Authored first; the scatter fills around them.
const bluffs=[
  // Rock band under the ridge. One gully at d=51 and one track at d=73 climb it.
  [-17.6,33,5.6,7,4.4],[-18.4,42.4,6,7.4,5],[-18,59.4,5.8,7,5.2],[-17.4,66.4,4.6,4.6,3.6],
  // Shoulders of the draw. A gully behind the west one, the road behind the east.
  [-14,109,6.4,8,5],[-15.4,117.4,6.4,7,6],[12.6,109.6,6,8,5],[13.6,118.4,6.4,7,6],
  // The back of the ridge and of the crest.
  [-43.4,26,5,8,4.4],[-44,40,5,9,5],[-44.2,56,5,9,5.4],[-43.6,71,5,8,5],[-43,88,5.4,8,4.6],
  [-40,104,6,9,5],[-37.6,118,7,9,5.4],[-35,132,7,9,5],[-34,146,6,9,4.6],[-37,160,6,9,4.6],[-38,176,6,10,5],[-38,192,6,10,5],[-35,207,7,9,5],
  // The overhang where the wounded lie, and the crest's broken east edge.
  [-22.6,146,4,4.6,4.4],[-11.6,153.6,4.6,3.4,3.6],[-17.6,163,4,5.4,3],[-18,174.6,3.6,4.6,2.6],[-17.6,188,3.6,5,2.8],[-14,202.6,4,5,3],
  // Nobody goes north on this bank. The hill stands straight up from it.
  [-46,222,9,8,6],[-36.6,224,10.4,8,6.4],[-26.4,226,10.4,8,6.4],[-16.4,231,10.6,8,7],[-5.8,234,11,8,7.4],[5,236.6,11,8,7.4],[15.4,239,10.4,8,7],[23,245,7,9,6.4],[24,252,6,8,6],
  // The rocks the stream comes out of, and the walls of the last climb.
  [29.4,254.6,6,5,5],[47,233,5,8,5],[47.4,246,5,9,5.4],[45,259,6,8,5.4],[35,267,8,6,5.6],[24.6,273.4,7,6,5],[9,262,7,6,5],[0,268,8,7,5.6],[-10,276,8,8,5.6],
  // Forest gate and the high bank above the stream.
  [-12.4,-22,4.4,4,2.8],[7.6,-17.4,5,4,3],[45,28,4.6,8,3.6],[45.4,82,4.4,7,3.8],[45,112,5,7,4.4]
]
const boulders=[
  [-3.4,-13.4,2.2,1.8,1.5],[4.6,-4.6,2.6,2,1.5],[-16.6,-14.6,2.4,2,1.7],
  [-22.6,30.8,2.4,2.2,1.6],[-24.4,34.4,1.9,1.9,1.4],[-34.6,33.4,2.4,2,1.7],[-29,47.4,1.9,1.7,1.25],[-37.4,52,2.6,2.2,1.8],
  [-26.8,63.6,2.2,2,1.5],[-36,69.4,2.4,2.2,1.6],[-23.6,79.4,2.3,2,1.5],[-32.8,88.6,2.5,2.1,1.6],[-31,81.4,2,1.8,1.4],
  [22.6,35.8,2.4,2,1.5],[34.6,33,2.2,2,1.5],[27.4,44.6,2.6,2,1.6],[34.4,50.8,2,1.8,1.3],[29.6,60.6,2.6,2.1,1.7],[41.6,52.6,2,1.8,1.3],
  [25,69.4,2.3,2,1.5],[35.4,79.6,2.4,2.1,1.6],[27,88.4,2.4,2.1,1.6],[33.4,92.2,2.2,1.9,1.5],
  // What a man caught in the draw runs for.
  [-4.8,99.4,2.2,2,1.5],[4.8,103.6,2,1.8,1.3],[-5.4,110.6,2,1.8,1.3],[4.6,113.6,2.2,1.9,1.4],[-3.6,117.6,1.7,1.6,1.1],[17.4,112.4,2.2,2,1.5],[25,122.4,2.2,2,1.5],
  [-25,103,2.4,2.1,1.6],[-24,118.4,2.2,2,1.5],[-23,133,2.4,2,1.6],
  // Cover along the crest and on the floor below it.
  [-30.6,172,2.2,2,1.5],[-22.4,181.4,2,1.8,1.3],[-30.4,190,2.2,2,1.5],[-26.8,201,2,1.8,1.3],
  [18.6,145,2.4,2,1.6],[6.6,168,2.2,2,1.5],[17.6,180,2.4,2.1,1.6],[6.2,197.6,2.2,1.9,1.5],[19.6,200.6,2.2,2,1.5],[13.4,204.4,2,1.8,1.4],[23.4,211.6,2.2,2,1.5],
  [2.8,212,2,1.8,1.3],[13,220.4,1.8,1.6,1.2],[36.6,217.4,2.2,2,1.5],[45,223.6,2.2,2,1.5],[37,232.6,2,1.8,1.4],
  [-6.6,287,2.2,2,1.5],[6.6,290.4,2.2,2,1.5],[7.6,302.4,2,1.8,1.3]
]
// Fallen trunks: x, d, length, runs east-west. Waist high and vaultable.
export const logs=[
  [6.2,-27,5.6,true],[-6.4,-29.6,5,false],[-14.6,-4.4,5.4,true],[3.4,-11.6,4.4,true],
  [-37.6,38.8,4.6,true],[-23.4,58.6,4.6,false],[-31.8,68.4,4.2,true],[-24.4,88.4,3.6,true],
  [23.4,63.4,4.6,false],[39.4,72.8,4.4,true],[-20.6,155.6,3.6,true],[-23.2,176.4,4,false],[13.2,164.6,4.6,true],[8.8,182,4.4,false],[-19.4,209.4,4,true],
  [43.6,238.6,3.6,false],[12.6,275.6,4,true],[4.4,300.2,3.4,false]
]
const props=[
  // kind, x, d, width, length, height, vaultable
  ['cart',4,20.6,2.2,3.4,1.25],['cart',5.6,77.4,3.2,2,1.1],
  ['rick',18.2,30.4,2.6,2.6,2.7],['rick',21.4,45.6,2.4,2.4,2.5],['rick',16.8,69.6,2.4,2.4,2.5],['rick',41.6,36.4,2.4,2.4,2.5],
  // Where an old woman might sit down and refuse to go on.
  ['rick',9,99.4,2.4,2.4,2.5],['woodpile',-9.4,103,1.1,3,1.2],['jars',9.4,105.2,1.6,1,.9],
  ['woodpile',-13,37.4,1.1,3,1.2],['woodpile',12.8,48.6,1.1,2.6,1.2],['woodpile',9.4,79,1.1,2.6,1.2],
  ['jars',-6.8,76.8,2.2,1,.9],['jars',12.4,68.6,1,2.2,.9],
  ['shelter',-15.6,143.4,3.8,3,2],
  // Travellers add a stone at the top of the pass and ask for something.
  ['cairn',20.4,267.6,2.2,2.2,1.7],['woodpile',-4.6,304.6,2.6,1.1,1.2],['well',5.4,75.2,1.7,1.7,.85]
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
    if(cleared(x,d)) return .035
    if(d>262) return Math.hypot(x,d-299)<9?0:.5
    if(x<-20) return .5-.12*Math.sin(d*.21+x*.1)
    if(d>112) return x>34?.5:.4
    if(x>42) return .7
    if(x>12) return .13
    if(d<14) return .3
    return .05
  }
  const step=3.1
  for(let d=bounds.start+1;d<bounds.end-1;d+=step) for(let x=-46;x<=46;x+=step){
    const u=x+(rng()-.5)*2.3,v=d+(rng()-.5)*2.3
    const chance=rng(),size=rng(),kind=rng(),yaw=rng()*Math.PI*2
    if(chance>density(u,v) || !clear(u,v,.75,3.1) || !field.open(u,v,1.05) || watched.some(line=>toSegment(u,v,...line)<1.2)) continue
    const high=groundHeight(u,v)
    const species=kind<.1?'birch':kind<(high>2.5?.24:.5)?'oak':'pine'
    const scale=(species==='pine'?.86:.78)+.42*size
    solid(u,v,.46,.46,5,false,'wood')
    list('trees',{x:u,d:v,y:high,species,scale,yaw,variant:Math.floor(size*977)})
  }
  for(let i=0;i<350;i++){
    const x=(rng()-.5)*88,d=bounds.start+3+rng()*(bounds.end-bounds.start-7),size=.7+rng()*1.1
    if(x>12&&d<spring&&Math.abs(x-streamX(d))<8 || !clear(x,d,.6,3) || !field.open(x,d,1.1)) continue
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
export {bounds,deck,groundHeight,mountainHeight,streamX,streamHalfWidth}
