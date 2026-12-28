import {Field,random} from './field.js'
import {countryside,halfSize} from './districts.js'
import {homestead} from './homestead.js'

// The last village. One road runs north from the pines, past the houses and
// the school, to the ford. Everything Jun-seo has to do lies along it in
// order, and he only ever turns round once.
export const places={
  start:{x:0,d:-27},
  list:{x:-2.35,d:-6},
  ladder:{x:-8.4,d:17.4},
  knocks:[{x:9.6,d:7.2},{x:4.9,d:16.6},{x:-8.4,d:17.4}],
  granny:{x:9.7,d:27.4},
  basin:{x:8.7,d:24.4},
  grannyDoor:{x:7.35,d:27},
  crawl:{x:-11,d:45.4},
  hollow:{x:-10.6,d:50.6},
  school:{x:12,d:80},
  schoolDoor:{x:7.9,d:77.4},
  schoolWindow:{x:12,d:73},
  dugout:{x:-17.4,d:123.6},
  grave:{x:-4.2,d:109.6},
  mother:{x:-2.3,d:107.4},
  bank:{x:0,d:136.4},
  cart:{x:4.6,d:139.2},
  ford:{x:0,d:150,half:3.3},
  north:{x:0,d:161},
  camp:{x:-2,d:169.2},
  fire:{x:-2,d:188}
}
export const river={south:143,north:157}
// Over a grown man's knees and up to a child's belt.
const bed=(x,d)=>{
  const k=Math.max(0,Math.min(1,(Math.min(d-river.south,river.north-d)+.3)/1.7))
  return -.44*k*k*(3-2*k)
}
// Inside the crawl space Jun-seo lies lower than the yard outside.
export const crawlSpace=p=>p.x>-13.3 && p.x<-7.7 && p.d>46.2 && p.d<53.8

export function settlement(art){
  const field=new Field(halfSize,32+halfSize,32-halfSize)
  field.settlement=true
  const kit=homestead(field,art,{burnt:true,seed:1920})
  const {house,wall,fence,jar,tree,boulder,fire,hearth,embers,timber,tone}=kit
  const {rng}=kit
  // How far his eyes open in each of the rooms somebody has to be recognised in.
  field.dim=[{x:10.6,d:27,w:6.4,l:9,fill:.6},{x:-10.5,d:50,w:5.8,l:7.8,fill:.5},{...places.school,w:8,l:14,fill:.5},
    {x:0,d:168,w:30,l:18,fill:.42,at:'dusk'}]
  const shape=(...args)=>art?.shape(...args)

  // --- The way in, under the pines ---
  for(const [x,d,s] of [[-5.4,-30,1.5],[4.8,-31,1.3],[-7.6,-23,1.7],[6.9,-24.5,1.6],[-4.6,-17,1.2],[5.6,-16,1.4],[-9.5,-13,1.5],
    [9.6,-10,1.6],[-13,-27,1.8],[13,-19,1.7],[-15,-7,1.5],[15.5,-3,1.6]]) tree(x,d,s)
  boulder(3.5,-12.4,2.1,1.5)
  boulder(-4.1,-9.2,1.5,1.1)
  // A cairn where people leave a stone before a journey, and the post the
  // garrison nailed its paper to.
  for(let i=0;i<34;i++){
    const a=i*2.4,r=.95*Math.sqrt(1-i/36)
    shape('rock',4.8+r*Math.cos(a),.1+i*.028,-7+r*Math.sin(a),.34,.24,.3,0x7b746b,i)
  }
  field.block(4.8,-7,1.5,1.5,1.05,true)
  shape('pole',-2.6,1.15,-6,.17,2.3,.17,0x6a5443)
  shape('timber',-2.55,1.62,-6,.07,.92,1.2,0x7a5f49)
  field.block(-2.6,-6,.22,.22,2.3,false,'wood')

  // --- The carter's house, burnt to the walls, and his kimchi pits ---
  house({x:-10,d:9,w:8,l:6,yaw:Math.PI/2,ruin:1})
  wall(-3.6,3.6,-3.6,8.2)
  wall(-3.6,11.4,-3.6,20.4)
  wall(-12.4,20.6,-5.6,20.6)
  for(const [x,d,s] of [[-5,13.2,1.1],[-5.9,13.6,.9],[-5.2,14.4,.8],[-12.6,15.3,1]]) jar(x,d,s)
  embers(-6.2,7,1.6)
  pits(-8.4,17.4)
  // Nothing alive on this side: a house that has already fallen, and a well.
  house({x:10.2,d:6.6,w:7.4,l:5.8,yaw:-Math.PI/2,ruin:2})
  fire(11.4,7.6,.8)
  well(4.9,16.6)
  wall(4,3,4,9.4,1.05)

  // --- The grandmother's house, the only one still whole ---
  const home=house({x:10.6,d:27,w:9,l:6.4,yaw:-Math.PI/2,room:true,sill:true,gap:1.7})
  kitchen(home)
  wall(4.2,21.4,4.2,24.6)
  wall(4.2,29.4,4.2,34)
  fence(4.2,34,14.6,34)
  for(const [x,d,s] of [[5.1,31.4,1.2],[6,31.9,1],[5.3,32.6,.8]]) jar(x,d,s)
  tree(6.1,21.3,1.1,false)
  house({x:-11.4,d:29,w:7,l:6,yaw:Math.PI/2,ruin:2})
  fire(-12.4,30.4,.9)

  // --- The road is shut by a roof. The way round passes the grain store ---
  house({x:9.6,d:42,w:7,l:6,yaw:-Math.PI/2,ruin:1})
  fire(9.6,43,1.2,{y:2.6})
  barrier()
  store()
  wall(-14.6,43.4,-14.6,57)
  for(const [x,d,s] of [[-5.4,57.4,1],[-6.2,57.9,.8]]) jar(x,d,s)

  // --- The school ---
  schoolhouse()
  house({x:-10.4,d:70,w:8,l:6,yaw:Math.PI/2,ruin:1})
  fire(-10.4,71,1.1,{y:2.4})
  house({x:-11,d:87,w:7,l:6,yaw:Math.PI/2,ruin:2})
  wall(-4.4,64,-4.4,72)
  wall(-4.4,80,-4.4,90)
  embers(-7,79,2.2)

  // --- The crossroads and the zelkova ---
  zelkova(-5.2,101.6)
  wall(3.2,102,3.2,113,1.05)
  fence(-3.4,112.4,-10,112.4)
  for(const [x,d,s] of [[10,103,1.4],[14,111,1.5],[-13,107,1.4],[18,101,1.6],[-18,99,1.5],[20,116,1.7],[-19.4,115,1.6]]) tree(x,d,s,rng()>.3)

  // --- The river ---
  house({x:-12.4,d:123,w:7,l:6,yaw:Math.PI/2,ruin:1})
  house({x:11.8,d:125,w:6.4,l:5.4,yaw:-Math.PI/2,ruin:2})
  wall(-9.4,115.6,-4.6,115.6,1.05)
  wall(5,118.6,9.6,118.6,1.05)
  // Where the miller's people went when the smoke started.
  dugout()
  // The flood bank: chest high, with the road through the middle of it.
  wall(-17,133,-2.7,133,1.06)
  wall(2.7,133,17,133,1.06)
  boulder(-7.4,138.4,2.2,1.6)
  boulder(8.8,137.8,2.4,1.5)
  boulder(-12.6,141,2,1.3)
  ford()

  // --- The far bank ---
  // The river left these where the road comes out of it. Room behind each for two.
  boulder(3.3,161.3,2.3,1.35)
  boulder(-4.5,161.5,2.5,1.4)
  for(const [x,d,s] of [[-7,163,1.5],[6.4,164,1.4],[-12,168,1.7],[11,170,1.8],[-5.8,173,1.3],[7.4,177,1.5],[-13,181,1.9],[5.8,185,1.4],
    [-9.4,193,1.6],[3.6,196,1.5],[12,190,1.8],[-16,174,1.6],[16,181,1.7],[-3,202,1.7],[9,203,1.9],[-14,203,1.8]]) tree(x,d,s)
  boulder(-6.6,186.4,3.4,2.6)
  boulder(3.4,190.6,2.6,1.9)
  boulder(-10.6,168.4,1.8,1.3)
  hearth(places.fire.x,places.fire.d)
  // Three sticks, lit when the shooting is over. Nobody asks if it is wise.
  for(let i=0;i<4;i++) timber(places.camp.x+.05*Math.sin(i*3),.05+i*.02,places.camp.d,.06,.06,.62,0x39261c,i*1.2)
  fire(places.camp.x,places.camp.d,.27,{stage:'camp'})
  for(const [x,d,yaw] of [[-4.1,188.7,.2],[-1.4,190.3,1.5],[.2,187.2,.6]]) shape('timber',x,.17,d,.34,.32,1.7,0x5a4434,yaw)
  shelter(-6.8,190.2)

  // Everything beyond the plots is ordinary Gando.
  countryside(field,art,6,(i,j)=>!i && j>-2 && j<4)
  return field

  function pits(x,d){
    // Winter jars are sunk to the neck. One of these has no jar in it.
    for(const [u,v] of [[-1.5,.5],[-1.4,-.9],[1.5,.7],[1.45,-.8]]){
      shape('pottery',x+u,-.42,d+v,.95,.6,.95,0x5b3b2c)
      shape('lid',x+u,.15,d+v,.8,.15,.8,0x4d3225)
    }
    for(let i=0;i<26;i++){
      const a=i/26*Math.PI*2
      shape('stalk',x+.86*Math.cos(a),.03,d+.86*Math.sin(a),.24,.06,.9,0x8c7850,-a)
    }
  }
  function dugout(){
    const {x,d}=places.dugout
    for(let i=0;i<9;i++) timber(x-1.3+i*.32,.07,d,.27,.1,1.9,i%2?0x463930:0x54443a,0,0,0)
    for(let i=0;i<30;i++) shape('rock',x+Math.cos(i*2.4)*(1.7+(i%4)*.2),.06,d+Math.sin(i*2.4)*(1.5+(i%3)*.2),.5,.22,.42,0x4c443c,i)
    boulder(x-2.6,d+.8,2.1,1.7)
  }
  function well(x,d){
    field.block(x,d,1.7,1.7,.82,true)
    for(let row=0;row<3;row++) for(let i=0;i<10;i++){
      const a=(i+row*.5)*.628
      shape('rock',x+.78*Math.cos(a),.15+row*.27,d+.78*Math.sin(a),.52,.32,.36,0x7d756c,-a)
    }
    shape('shade',x,.62,d,1.3,1.3,1,0x000000,0,-Math.PI/2)
    shape('pole',x,.6,d,1.15,.02,1.15,0x15171a)
  }
  function kitchen({put,at}){
    // A clay stove by the wall with last night's embers in the mouth of it,
    // and the lamp she hasn't put out, because she hasn't finished.
    put('plaster',-3.35,.32,1.05,1.05,.64,1.5,0x6e5a48)
    for(const v of [.7,1.42]) put('bowl',-3.35,.7,v,.62,.24,.62,0x26221f)
    put('timber',-2.8,.2,1.05,.06,.3,.42,0x15100d)
    fire(...at(-2.72,1.05),.15,{y:.09,smoke:.12})
    art?.lamp(...(([px,pd])=>[px,1.42,pd])(at(2.45,-2.2)),0xffad62)
    // Swept, folded and put away, as if nothing were happening outside.
    put('timber',-2.6,.3,-1.9,2.1,.5,1,0x7c5335)
    for(let i=0;i<4;i++) put('quilt',-2.6,.63+i*.13,-1.9,1.5,.17,.85,[0x8f4b46,0xb4a07a,0x46616c,0xa9774a][i])
    put('timber',2.9,.62,-2.3,1.9,1.2,.55,0x6d4830)
    for(let i=0;i<4;i++) put('porcelain',2.3+i*.36,1.25,-2.3,.27,.15,.27,0xe6e0d2)
    put('mat',-.3,.035,-.4,3.4,2.6,1,0xc9ad7f,-Math.PI/2)
    put('timber',2.6,.36,1.4,1,.09,.8,tone.wood)
    for(const u of [2.2,3]) put('timber',u,.17,1.4,.08,.34,.7,tone.beam)
    put('bowl',2.6,.41,1.4,.62,.2,.62,0x4b3b30)
    put('broth',2.6,.54,1.4,.52,.01,.52,0x8d9a9a)
  }
  function barrier(){
    // A whole eave has slid across the lane and is still burning.
    field.block(1.9,40,10.6,2,2.2,false,'wood')
    shape('thatch',2.2,.3,40,9.6,1.7,3.2,0x41382f,.05,.1,-.1)
    for(let i=0;i<14;i++) timber(-2.8+i*.72,.8+.4*Math.sin(i*2),40+Math.sin(i*7)*.9,.2,.19,3.1,0x211c1b,i*.4,.35*Math.sin(i))
    fire(.4,40.2,1.1)
    fire(3.9,39.7,1.3)
  }
  function store(){
    // Raised off the damp, with a skirt of slats. Somebody small could get in.
    const x=-10.5,d=50
    const slats=(x1,d1,x2,d2)=>{
      const along=x1===x2,length=Math.abs(along?d2-d1:x2-x1)
      // Thick enough that no route can slip between two grid points.
      field.block((x1+x2)/2,(d1+d2)/2,along?.3:length,along?length:.3,.82,false,'wood')
      for(let i=0;i<length/.34;i++){
        const s=(along?d1:x1)+.12+i*.34
        timber(along?x1:s,.53,along?s:d1,along?.05:.13,1.06,along?.13:.05,i%3?0x4a3b30:0x5b4a3c,0,0,(rng()-.5)*.1)
      }
    }
    slats(-7.5,46,-7.5,54)
    slats(-13.5,46,-13.5,54)
    slats(-13.5,54,-7.5,54)
    slats(-13.5,46,-11.9,46)
    slats(-10.1,46,-7.5,46)
    for(const u of [-12,-9]) for(const v of [48.4,51.6]){
      field.block(u,v,.24,.24,1.1,false,'wood')
      timber(u,.53,v,.24,1.1,.24,0x3b2f28)
    }
    // Floorboards with gaps wide enough to see daylight, and boots, through.
    // Room for a grown-up to sit under, and no more.
    for(let i=0;i<20;i++) timber(x,1.18,46.2+i*.4,6.4,.07,.35,i%2?0x54443a:0x483a31)
    for(const u of [-12.9,-10.5,-8.1]) timber(u,1.09,d,.16,.14,8,0x32281f)
    // The room above only has to look like one, nobody goes up there.
    for(const [u,v,w,l] of [[-13.4,50,.2,8],[-10.5,46.1,6,.2],[-10.5,53.9,6,.2]]){
      shape('plaster',u,2.33,v,w,2.24,l,tone.wall)
      field.block(u,v,w,l,3.4).floor=1.15
    }
    for(const v of [46.2,48.8,51.2,53.8]) timber(-7.6,2.3,v,.2,2.4,.2,tone.beam)
    for(let i=-4;i<=4;i++) timber(x,3.55,d+i*.95,7.3,.17,.17,tone.beam,0,0,.02*i)
    shape('thatch',x+.6,3.5,d+1.4,7.4,1.2,6.2,0x51463b,0,.05,.09)
    timber(-7.1,.72,50.2,.8,.12,1.8,0x5b4a3c)
    timber(-7.05,.33,50.2,.5,.66,1.6,0x463930)
    // The thatch goes first, then what is under it.
    fire(-9.4,52,1.5,{y:3.7,stage:'store'})
    fire(-12.2,48.2,1.2,{y:3.5,stage:'store'})
    fire(-8.2,47,.5,{y:1.2,stage:'store'})
    // Where Tae-sik puts the lantern down to look under the floor. The flame
    // has to fit inside the paper. See `lit` in willowCast.js.
    if(art){
      art.lamp(-10.45,.1,45.75,0xffb066,.72)
      art.lamps.at(-1).stage='hatch'
    }
  }
  function schoolhouse(){
    const {x,d}=places.school
    const {put,screen,at}=house({x,d,w:14,l:8,yaw:-Math.PI/2,room:true,sill:true,gap:1.7,door:-2.6,window:{side:-1,v:0}})
    // A row of low desks, a board, a stove. The far end is still clear.
    for(const u of [-1.2,1.2,3.6]) for(const v of [-1.7,.4]){
      put('timber',u,.36,v,1.5,.07,.55,0x7a5a3e)
      for(const s of [-1,1]) put('timber',u+s*.62,.17,v,.08,.34,.45,tone.beam)
      const [px,pd]=at(u,v)
      field.block(px,pd,.55,1.5,.4,true,'wood')
    }
    put('timber',0,1.55,-3.8,3.6,1.5,.08,0x3c2f27)
    put('box',0,1.55,-3.74,3.4,1.32,.03,0x26332f)
    screen(5.2,1.6,-3.85,1.4,1.3)
    for(let i=0;i<9;i++) timber(4.6+rng()*2,.1,73+rng()*13,.16,.14,1+rng()*1.8,0x211c1b,rng()*6)
    wall(2.7,71,2.7,75.4,1.05)
    wall(2.7,79.8,2.7,88.6)
    fence(2.7,88.6,16,88.6)
    shape('pole',4.6,3.1,84,.13,6.2,.13,0x7d6a57)
    field.block(4.6,84,.2,.2,6,false,'wood')
    art?.sign(7.86,2.55,80.9,'西溝學堂',2.1,.52,-Math.PI/2)
    // Lit one after another while people are still inside.
    fire(12.6,84.6,1.6,{y:3.4,stage:'school'})
    fire(13.4,78,1.3,{y:3.6,stage:'school'})
    fire(12,82.6,1.1,{stage:'schoolFloor'})
    fire(10,86.4,.9,{stage:'schoolFloor'})
  }
  function zelkova(x,d){
    field.block(x,d,1.7,1.7,5,false,'wood')
    art?.tree(x,d,2.5,false)
    art?.shadow(x,d,11,11)
    for(let i=0;i<14;i++){
      const a=i*.449
      shape('rock',x+2*Math.cos(a),.12,d+2*Math.sin(a),.62,.36,.5,0x736b62,-a)
    }
  }
  function ford(){
    const {south,north}=river,middle=(south+north)/2,{half}=places.ford
    field.elevation=bed
    field.groundMaterial=(x,d)=>bed(x,d)<-.1?'water':'soil'
    // Deep water on either side of the shallows. The bank is shingle and ice.
    for(const side of [-1,1]) field.block(side*(half+60),middle,120,north-south-1.4,.1)
    shape('water',0,-.012,middle,250,.075,north-south,0x4c6066)
    const stones=random(63)
    for(let i=0;i<520;i++){
      const s=i%2?south:north,x=stones()*70-35,v=s+(stones()-.5)*3.4
      const size=.13+stones()**3*.75
      shape('gravel',x,.02,v,size,size*.55,size*.9,i%3?0x77716a:0x928b82,stones()*6)
    }
    // Few are large. They lie where the current pushed them, and some ride up on the stones.
    for(let i=0;i<64;i++){
      const s=i%2?south+.7:north-.7,x=stones()*56-28,w=.45+2.1*stones()**2.2
      if(Math.abs(x)<half) continue
      const up=stones()<.24?.1:0
      shape('floe',x,.03+up*.7,s+(stones()-.5)*1.5,w,.055,w*(.6+.35*stones()),[0x9fb0b8,0x8a9ba3,0xaab6ba][i%3],stones()*6.28,up*(stones()-.5)*2,up)
    }
    // Stakes and one rope, tied the evening before. It comes down with the
    // river bed, so that whoever is in the water can hold on to it.
    const gap=(north-south+2)/6,tied=i=>i===0||i===6?1.08:.66-.03*Math.sin(i*2)
    for(let i=0;i<=6;i++){
      const v=south-1+i*gap
      shape('pole',-half,.55,v,.13,1.5,.13,0x5d4a3a,0,0,.04*Math.sin(i*4))
      if(i===6) break
      const rise=tied(i+1)-tied(i)
      shape('pole',-half+.07,tied(i)+rise/2,v+gap/2,.035,Math.hypot(gap,rise),.035,0xb09a70,0,Math.PI/2+Math.atan2(rise,gap))
    }
  }
  function shelter(x,d){
    for(const s of [-1,1]) shape('pole',x+s*1.7,.95,d,.12,1.95,.12,0x5d4a3a)
    shape('pole',x,1.88,d,.1,3.7,.1,0x5d4a3a,0,0,Math.PI/2)
    for(let i=0;i<16;i++) shape('stalk',x-1.8+i*.24,.98,d+.78,.26,2.35,.09,0x5a5a42,0,-.72)
    field.block(x,d+1.4,3.4,.5,1.5,false,'wood')
  }
}
