import {homestead} from './homestead.js'

// Spring Hollow, eleven houses on one lane, south of the camp. The lane comes
// up from the pines, past the spring, squeezes between two garden walls and
// lets go of you at the edge of the fields. North is always ahead, and so is
// the ridge with the lanterns on it.
const west=-Math.PI/2,east=Math.PI/2
export const hollow={
  start:[.3,-130,0,.03],
  // Doors keep near whole metres, which is where paths are looked for.
  granDoor:{x:5.6,d:-122},
  jar:{x:4.9,d:-115.2},
  hoe:{x:6,d:-117.6},
  potDoor:{x:6,d:-108.2},
  string:{x:5.75,d:-106.4},
  wedDoor:{x:5.9,d:-97.8},
  wedWindow:{x:5.8,d:-95.6},
  dolDoor:{x:6.4,d:-88.8},
  pane:{x:6.25,d:-90.4},
  spring:{x:-9.6,d:-91.6},
  // Across from the last house: his lamp is on the way there, not past it.
  farmDoor:{x:6.1,d:-80.8},
  farmWindow:{x:6,d:-78.4},
  dog:{x:4.3,d:-78.4},
  rope:{x:-3.2,d:-79},
  birthDoor:{x:-6.6,d:-79},
  step:{x:4.5,d:-58.4},
  bough:{x:4.5,d:-54.2},
  mouth:{x:3.4,d:-47.4}
}
// The way the door is carried out, from her threshold to the open field.
export const alley=[[-3.2,-79],[-.2,-77],[0,-70],[0,-64.2],[3.4,-63.2],[4.5,-60],[4.5,-50],[3.4,-47.4]]
// Houses on the other side: where people come out from behind, and Dong-wook knocks.
export const across=[
  {id:0,door:{x:-5.4,d:-123},behind:{x:-13.4,d:-119}},
  {id:1,door:{x:-6,d:-111.6},behind:{x:-13.8,d:-107}},
  {id:2,door:{x:-6.4,d:-101},behind:{x:-14.4,d:-97.4}},
  {id:3,door:{x:-6,d:-66.4},behind:{x:-14.2,d:-70.6}},
  {id:4,door:{x:7,d:-66.6},behind:{x:14.6,d:-69.6}}
]
export const doors=[['granDoor',hollow.granDoor],['potDoor',hollow.potDoor],['wedDoor',hollow.wedDoor],['dolDoor',hollow.dolDoor],
  ['farmDoor',hollow.farmDoor],['birthDoor',hollow.birthDoor]]

// Roofs, in the order in which the men with the oil get to them.
const roofs=[[8.4,-122],[-8.6,-123],[-9.2,-111.6],[8.8,-108.2],[-9.6,-101],[8.6,-97.8],[9,-88.8],[-9.4,-79],[8.8,-80.8],[-9.2,-66.4],[10.2,-66.6]]
export const lamps={wed:{x:8.6,d:-96.2,y:.95},farm:{x:7.9,d:-79.5,y:.95},birth:{x:-8.7,d:-78.1,y:.27},coals:{x:7,d:-99.3,y:.27}}

export function springHollow(field,art){
  const kit=homestead(field,art,{seed:411})
  const {house,wall,jar,tree,boulder,timber,tone,rng}=kit
  const shape=(...args)=>art?.shape(...args)
  field.hollow={fires:[],doors:{}}
  if(art) art.moonlit=true
  for(const [i,[x,d]] of roofs.entries()){
    const source={x:x+(i%3-1)*.8,d:d+(i%2?.7:-.7),y:3.1,size:2.6,lit:false}
    field.hollow.fires.push(source)
    art?.fires.push(source)
  }

  // Swept every morning by somebody: floors, thresholds, and round the jars.
  const swept=doors.map(([,at])=>at).concat(across.map(({door})=>door),hollow.jar)
  field.tidy=(x,d)=>d>-134 && d<-44 && Math.abs(x)<14 && (roofs.some(([hx,hd])=>Math.abs(x-hx)<3.3 && Math.abs(d-hd)<4) ||
    swept.some(at=>Math.abs(d-at.d)<1.25 && Math.abs(x)<Math.abs(at.x)+1 && x*at.x>0) || Math.hypot(x-8.2,d+115.2)<2.1 || d>-66 && d<-51 && x>-2 && x<6.8)

  // --- Trodden earth ---
  const path=(x1,d1,x2,d2,w=3.4)=>{
    const length=Math.hypot(x2-x1,d2-d1)
    shape('road',(x1+x2)/2,-.053,(d1+d2)/2,w,.088,length+w*.6,0x9c8562,Math.atan2(x2-x1,d2-d1))
  }
  const lane=[[.3,-150],[.3,-128],[-.2,-112],[0,-98],[-1,-88],[0,-76],[0,-63.6],[4.5,-62.6],[4.5,-49],[2,-34],[.6,-24]]
  for(let i=1;i<lane.length;i++) path(...lane[i-1],...lane[i],i>8?1.9:3.4)
  path(-1,-90,-8.6,-91.4,1.8)

  // --- The player's side of the lane ---
  const gran=house({x:8.4,d:-122,w:7.2,l:5.6,yaw:west,room:true,sill:true,gap:1.7})
  const potter=house({x:8.8,d:-108.2,w:6.6,l:5.6,yaw:west,room:true,sill:true,gap:1.7})
  const wed=house({x:8.6,d:-97.8,w:6.4,l:5.4,yaw:west,room:true,sill:true,gap:1.7})
  const dol=house({x:9,d:-88.8,w:6,l:5.2,yaw:west,room:true,sill:true,gap:1.7})
  const farm=house({x:8.8,d:-80.8,w:6.6,l:5.4,yaw:west,room:true,sill:true,gap:1.7})
  // --- The other side. Dong-wook's, and the house with the rope across it ---
  for(const [x,d,w,yaw] of [[-8.6,-123,6.8,east],[-9.2,-111.6,7,east],[-9.6,-101,6.6,east],[-9.2,-66.4,6.8,east],[10.2,-66.6,6.4,west]]){
    house({x,d,w,l:5.4,yaw})
    step(x+(yaw>0?3.6:-3.6),d,yaw)
  }
  const birth=house({x:-9.4,d:-79,w:7,l:5.6,yaw:east,room:true,sill:true,gap:1.7})
  for(const [id,{x,d}] of doors){
    field.hollow.doors[id]={x,d}
    step(x+(x>0?-.62:.62),d,x>0?west:east)
  }

  // Low walls you can see over, with a gap wherever somebody lives.
  for(const [d1,d2] of [[-127,-123.6],[-120.4,-117],[-113,-110],[-105,-103],[-101.4,-99],[-85.4,-82.4],[-79.2,-72.4]]) wall(2.9,d1,2.9,d2,1.05)
  for(const [d1,d2] of [[-127,-124.6],[-121.4,-115],[-108.4,-103]]) wall(-3.2,d1,-3.2,d2,1.05)
  wall(-3.2,-84,-3.2,-80.4,1.05)
  wall(-3.2,-77.6,-3.2,-73.8,1.05)
  // Nobody gets into this yard but through the gate with the rope across it.
  for(const s of [-1,1]){
    const d=-78.9+s*5.1
    wall(-3.2,d,-7.6,d,1.4)
    wall(-7.6,d,-7.6,-79+s*3.4,1.4)
  }
  // The squeeze: chest-high garden walls with a corner in them.
  wall(-1.9,-73.8,-1.9,-61.2,1.4)
  wall(1.9,-70.4,1.9,-65.4,1.4)
  wall(1.9,-65.4,6.6,-65.4,1.4)
  wall(-1.9,-61.2,2.5,-61.2,1.4)
  wall(2.5,-61.2,2.5,-52,1.4)
  wall(6.6,-65.4,6.6,-52,1.4)
  wall(-1.9,-73.8,-3.2,-73.8,1.4)
  wall(1.9,-70.4,5.4,-70.4,1.4)

  // --- Gran: everything in its place, and a bundle tied since yesterday ---
  room(gran,{quilts:4,chest:1})
  shape('foundation',8.2,.07,-115.2,3.2,.16,2.6,tone.stone)
  for(const [x,d,s] of [[8.6,-114.3,1.35],[7.5,-114.4,1.05],[9.3,-115.6,1.1],[8.2,-116,.9],[7.2,-115.9,.75]]) jar(x,d,s)
  // Wound straw over the one that is in the ground.
  for(let i=0;i<30;i++){
    const a=i/30*Math.PI*2
    shape('stalk',hollow.jar.x+.62*Math.cos(a),.03,hollow.jar.d+.62*Math.sin(a),.2,.05,.62,0x9a8354,-a)
  }

  // --- The potter: two rows of pots that haven't been sold ---
  room(potter,{quilts:1,shelves:1})
  for(const [x,d,s] of [[4.4,-111.6,.95],[4.3,-110.7,.7],[4.6,-105.3,1.2],[5.3,-104.5,.95],[4.1,-104.3,.8],[5.2,-112.3,1.1]]) jar(x,d,s)
  for(let i=0;i<7;i++) shape('pottery',5.3+.02*i,.02,-110.6+i*.02,.34,.2+.02*i,.34,0x6d452e)
  shape('foundation',13.4,.5,-108,3,1.1,5.4,0x7a5b45,0,0,0)
  shape('thatch',13.4,1.05,-108,3.2,.55,5.8,0x6b5140)
  field.block(13.4,-108,3,5.4,1.2)

  // --- The newly-weds: a red chest, one pillow long enough for two ---
  room(wed,{quilts:3,chest:1,red:true})
  lampstand(lamps.wed)
  brazier(lamps.coals)
  for(const [x,d,s] of [[4.7,-93.6,.9],[5.5,-93.4,.7]]) jar(x,d,s)

  // --- Dol and his mother ---
  room(dol,{quilts:2,low:true})
  for(let i=0;i<5;i++) shape('rock',4.6,.06,-86.7+i*.21,.13,.09,.11,0x8f897d,i)

  // --- The farmer. The only light in the village is his ---
  room(farm,{quilts:1})
  lampstand(lamps.farm)
  coop(7.6,-75.6)
  for(let i=0;i<9;i++) shape('stalk',7.6+.07*(i%3),.34+.09*(i%2),-78.1+i*.09,.1,.7,.08,tone.straw,i,.2,.4)

  // --- The house with the rope across its gate ---
  room(birth,{quilts:4,low:true})
  brazier(lamps.birth)
  for(const d of [-80.4,-77.6]){
    shape('pole',-3.2,1.05,d,.17,2.1,.17,0x6b4c33)
    field.block(-3.2,d,.24,.24,2.1,false,'wood')
  }
  jar(-5.1,-83,1)
  jar(-5.9,-83.4,.8)

  // --- The spring the place is named after ---
  spring(hollow.spring.x,hollow.spring.d)
  tree(-5,-96,1.7,false)
  tree(-13.6,-90,1.5,false)
  boulder(-14.4,-95.6,1.7,1.2)

  // --- Where the lane lets go ---
  // One long flat stone, set on edge to keep the rain out of the lane.
  shape('foundation',hollow.step.x,.1,hollow.step.d,3.5,.24,.42,tone.stone)
  bough()
  wall(-5.4,-45.6,1.6,-45.6,1.05)

  // Behind the houses: persimmon and pine, and a stack of firewood.
  for(const [x,d,s,pine] of [[-6,-132,1.5,true],[5.4,-134,1.6,true],[-3.8,-138,1.3,true],[9,-130,1.4,true],[-10.6,-131,1.6,true],[4,-143,1.7,true],[-7.6,-145,1.8,true],
    [15.6,-124,1.5,true],[-15.8,-121,1.6,true],[16.8,-115,1.4,false],[-15.6,-113.5,1.3,false],[16.4,-101,1.5,false],[-16.8,-103,1.6,true],[15.6,-92,1.3,false],
    [16.6,-81,1.6,true],[-16.2,-84,1.4,false],[-16.6,-75,1.6,true],[17,-72,1.4,false],[-17,-62,1.5,true],[18,-60,1.6,true],[-6.4,-57.6,1.2,false]]) tree(x,d,s,pine)
  for(let row=0;row<4;row++) for(let n=0;n<7-row;n++) timber(12.6+n*.26+row*.13,.15+row*.23,-118.4,.22,.22,1.1,n%2?0x6e4d34:0x7e5a3c)

  function step(x,d){
    shape('foundation',x,.09,d,.62,.2,1.3,tone.stone)
  }
  function room({put},{quilts=2,chest,red,shelves,low}){
    // Heated floor under oiled paper, bedding along the back wall.
    put('mat',0,.034,-.3,4.6,3.6,1,0xc3a36b,-Math.PI/2)
    put('timber',-1.9,.24,-1.9,1.8,.44,.8,red?0x8a3128:0x6d4830)
    for(let i=0;i<quilts;i++) put('quilt',-1.9,.53+i*.13,-1.9,1.5,.16,.76,[0x8f4b46,0xb4a07a,0x46616c,0xa9774a][i%4])
    if(chest){
      put('timber',1.9,.52,-2,1.4,1,.6,red?0x7c2c24:0x5e3f2a)
      for(const y of [.25,.55,.85]) put('timber',1.9,y,-1.68,1.2,.03,.03,0xb08a4c)
    }
    if(shelves) for(const y of [.7,1.25,1.8]){
      put('timber',1.7,y,-2.2,2.4,.05,.42,tone.wood)
      for(let i=0;i<5;i++) put('pottery',.8+i*.44,y+.03,-2.2,.26,.2+.05*((i*3)%3),.26,i%2?0x7a4d33:0x8c5d40)
    }
    // Yesterday’s bedding is still on the floor.
    if(low) put('quilt',.5,.1,-.7,1.3,.14,1.9,0x9aa0a0)
  }
  function brazier({x,d}){
    shape('pottery',x,.03,d,.44,.24,.44,0x5a4334)
    for(let i=0;i<7;i++) shape('rock',x+.1*Math.cos(i*.9)*(i%2+.4),.225,d+.1*Math.sin(i*.9)*(i%2+.4),.07,.04,.06,i%3?0x4a4540:0xc4582a,i)
  }
  function lampstand({x,d,y}){
    shape('pole',x,y/2-.06,d,.05,y-.12,.05,0x3c2f27)
    shape('bowl',x,y-.12,d,.17,.07,.17,0x3c2f27)
    shape('foundation',x,.03,d,.26,.05,.26,0x3c2f27)
  }
  function spring(x,d){
    field.block(x,d,2.1,2.1,.5,true)
    for(let row=0;row<2;row++) for(let i=0;i<13;i++){
      const a=(i+row*.5)*.4833
      shape('cobble',x+.95*Math.cos(a),.08+row*.17,d+.95*Math.sin(a),.44,.24,.32,row?0xa8a193:0x857f74,-a+.4*Math.sin(i*2.3+row))
    }
    shape('water',x,.25,d,1.6,.05,1.6,0x40545a)
    // It runs over at one side and away under the wall.
    for(let i=0;i<14;i++) shape('gravel',x-1.3-i*.3,.02,d+.8+.1*Math.sin(i),.3,.12,.24,0x77716a,i)
    shape('water',x-3.2,-.02,d+.9,3.8,.05,.5,0x40545a)
    for(let i=0;i<3;i++) shape('foundation',x-.7+i*.7,.06,d-1.6,.62,.12,.7,0x8c867a)
  }
  function coop(x,d){
    field.block(x,d,1.1,.9,.8,false,'wood')
    for(let i=0;i<9;i++) for(const s of [-1,1]) timber(x-.5+i*.125,.45,d+s*.42,.035,.7,.035,0x7e6240)
    for(let i=0;i<7;i++) for(const s of [-1,1]) timber(x+s*.52,.45,d-.36+i*.12,.035,.7,.035,0x7e6240)
    shape('thatch',x,.8,d,1.4,.42,1.2,tone.straw)
  }
  function bough(){
    const {x,d}=hollow.bough
    tree(x+3.6,d-.2,1.6,false)
    // Reaches right across at the height of somebody sitting on a door.
    shape('pole',x+1.4,1.92,d-.1,.13,3.4,.13,0x4d3b2e,0,0,Math.PI/2-.12)
    shape('pole',x-.9,1.66,d+.05,.075,1.9,.075,0x4d3b2e,.16,0,Math.PI/2-.05)
    for(let i=0;i<8;i++) shape('pole',x-1.6+i*.45,1.62+.05*i+.12*(i%2?1:-1),d+.08*Math.sin(i*4),.026,.55,.026,0x5a4636,i,.5*Math.sin(i*2),.7*(i%2?1:-1))
  }
}
