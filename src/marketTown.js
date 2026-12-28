import {Field,point,random} from './field.js'
import {homestead} from './homestead.js'
import {coveredRoof} from './districts.js'

// A border market town in Jiandao, June 1920. One street from the south gate to
// the hill: the carters’ inn and the brick store are Chinese, the thatch and the
// paper seller Korean, and the clapboard with the wire on its roof is Japanese.
// Metres, x east, d north. Every stall pitch looks up the street.
export const town={
  start:point(.35,-31),
  gate:-14,
  keeper:point(2.75,-11.9),
  yard:point(-8.6,-5.4),      // carters’ inn
  store:point(-4.7,5),
  porch:point(4.05,.9),       // the old woman’s front step
  paper:point(4.15,13.2),     // Ok-bun’s door
  well:point(-7.4,19),
  shop:point(-4.7,34),
  window:point(4.98,33.6),    // where the key is heard
  door:point(5,39.95),
  hall:point(7.1,39.95),
  office:point(8.2,38.95),
  desk:point(6.35,33.75),
  tray:point(8.75,34.6),      // where finished forms wait
  mess:point(9.4,40.95),
  table:point(9.4,43.6),
  back:point(14.6,39.95),
  lines:[43.4,46.6,49.8,53],  // washing, from the back door to the gate
  exit:point(20.4,59.6),
  hill:point(9,99)
}
// Where a cook can stand. The counter is an arm’s length north of him.
export const pitches={gate:point(2.75,-8.4),well:point(-2.7,13.4),window:point(3.05,30.6)}
export const inTown=p=>p.d<62
export const rise=(x,d)=>{
  const k=Math.max(0,Math.min(1,(d-68)/29))
  return k*k*(3-2*k)*(5.6+.7*Math.sin(x*.07+1))
}
const lane={west:-4.5,east:4.5}

// The map it stands on belongs to October. Whatever grows here grows in June.
const june=(art,grow)=>{
  const index=art?.index
  if(art) art.index=2
  grow()
  if(art) art.index=index
}
export function marketTown(art){
  const field=new Field(46,124,-46)
  field.town=true
  field.elevation=rise
  const kit=homestead(field,art,{seed:1920}),rng=random(6120)
  const tree=(...at)=>june(art,()=>kit.tree(...at))
  const {timber,tone}=kit
  const box=(...a)=>art?.shape('box',...a),pole=(...a)=>art?.shape('pole',...a)
  const wall=(x,d,w,l,h,color=0xa58f6c,type='plaster')=>{
    field.block(x,d,w,l,h)
    art?.shape(type,x,h/2,d,w,h,l,color)
  }

  // ---- The wall and the gate ---------------------------------------------
  for(const s of [-1,1]){
    wall(s*13.4,town.gate,22,.9,3.1,0x9c8361)
    for(let i=0;i<22;i++) box(s*(2.9+i),3.2,town.gate,.94,.2,1.15,i%2?0x7d6a50:0x86735a)
    // Damp has eaten the foot of it.
    for(let i=0;i<9;i++) art?.shape('rock',s*(3.4+i*2.3),.02,town.gate-.6,1,.5,.6,0x7f735f,i*2)
    field.block(s*2.3,town.gate,.7,1.5,3.6)
    art?.shape('brick',s*2.3,1.8,town.gate,.7,3.6,1.5,0x6f675f)
    // The leaves stand open against the inside of the wall.
    field.block(s*3.35,town.gate+.75,1.55,.16,2.7,false,'wood')
    timber(s*3.35,1.35,town.gate+.75,1.55,2.7,.13,0x5a3a28)
    for(const y of [.5,1.35,2.2]) timber(s*3.35,y,town.gate+.85,1.5,.14,.07,0x3e281d)
  }
  timber(0,3.4,town.gate,5.4,.36,1.3,0x5b3b27)
  coveredRoof(art,0,town.gate,6.4,3.1,3.6,.95,0x6b6e72,false,0x4a3326,true)
  art?.sign(0,3.05,town.gate-.84,'南門',1.5,.46)
  art?.shadow(0,town.gate,8,4)
  // A stool and a chest where whoever minds the gate minds it from.
  field.block(3.55,-11.7,.7,.5,.7,true,'wood')
  timber(3.55,.36,-11.7,.7,.62,.5,0x74482f)
  timber(3.55,.69,-11.7,.78,.05,.58,0x8d5f3f)
  art?.shape('bottle',3.65,.72,-11.7,.1,.24,.1,0x5f6f63)

  // ---- West side ------------------------------------------------------------
  // Carters’ inn: a yard with a gate wide enough for a team.
  wall(-4.9,-12.1,.5,2.6,2.3,0x9f8764)
  wall(-4.9,-.9,.5,1.8,2.3,0x9f8764)
  wall(-9.5,.2,9.6,.5,2.3,0x9f8764)
  for(const d of [-10.7,-1.9]){
    pole(-4.9,1.4,d,.24,2.8,.24,0x5b3b27)
    field.block(-4.9,d,.28,.28,2.8)
  }
  timber(-4.9,2.86,-6.3,.3,.26,9.4,0x5b3b27)
  art?.sign(-4.7,2.36,-6.3,'大車店',2.1,.52,Math.PI/2)
  kit.house({x:-14.6,d:-6.4,w:10,l:5,yaw:Math.PI/2,tile:true})
  // Open stable along the back wall of the yard.
  field.block(-9.6,-11.9,6.6,1.2,1)
  timber(-9.6,.62,-11.7,6.4,.34,.7,0x6e4a31)
  art?.shape('stalk',-9.6,.86,-11.7,6.2,.16,.55,0xb9a25f)
  for(const x of [-12.7,-9.6,-6.5]) pole(x,1.35,-10.6,.2,2.7,.2,0x5b3b27)
  coveredRoof(art,-9.6,-11.5,7.6,3.2,2.65,.5,0x9c8355,true,0x4a3326)
  for(let i=0;i<4;i++) art?.shape('stalk',-12+i*.7,.35+.3*(i%2),-1,.9,.7,.8,0xbba768,i*.8)
  field.block(-11,-1,3,1,1)
  for(const x of [-7.4,-6.7]){
    field.block(x,-1.05,.55,.55,.7,false,'pottery')
    art?.shape('pottery',x,0,-1.05,.62,.74,.62,0x4c3527)
  }
  // Six empty carts’ worth of harness hung out to be mended.
  for(let i=0;i<4;i++) art?.shape('ring',-14.9+.02*i,1.7,-9.4+i*.7,.5,.5,.5,0x6a4b30,Math.PI/2)

  // Brick store with a black board. He sells everything except what you came for.
  field.block(-9.1,5,9,7,4.3)
  art?.shape('brick',-9.1,2,5,9,4,7,0x716c68)
  coveredRoof(art,-9.1,5,10.4,8.6,4.05,1.5,0x5f6266,false,0x4a3326,true)
  timber(-4.55,1.35,5,.12,2.5,3.2,0x5d2c20)
  for(const d of [3.7,5,6.3]) art?.shape('window',-4.47,1.55,d,1.1,1.5,.08,0xc9a878,Math.PI/2)
  timber(-4.4,2.95,5,.12,.62,3.4,0x231c1a)
  art?.sign(-4.32,2.95,5,'萬順號',3,.52,Math.PI/2)
  for(const d of [2.3,7.7]){
    box(-3.95,2.75,d,.05,.5,.05,0x2c211c)
    art?.shape('fruit',-3.95,2.3,d,.46,.52,.46,0xa8301f)
    art?.shape('brass',-3.95,2.02,d,.2,.08,.2,0xc99b45)
  }
  field.block(-4.1,7.3,.8,1.3,.8)
  for(let i=0;i<3;i++) art?.shape('basket',-4.05,.02+i*.24,7.3-.2*i,.7,.3,.7,0xa98553)
  art?.shape('fruit',-4.05,.82,6.95,.5,.2,.5,0xb6863d)
  wall(-9.3,9.6,9.2,.45,2.1,0x9f8764)

  // The well square, and the willow everybody ties things to.
  const {well}=town
  field.block(well.x,well.d,1.5,1.5,.85,false,'stone')
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    art?.shape('foundation',well.x+.62*Math.sin(a),.38,well.d+.62*Math.cos(a),.4,.8,.26,i%2?0x9b958a:0x8b857b,a)
  }
  art?.shape('water',well.x,.5,well.d,1,.02,1,0x23343a)
  for(const s of [-1,1]) pole(well.x+s*.95,1.25,well.d,.13,2.5,.13,0x5b3b27)
  pole(well.x,2.45,well.d,.11,2.2,.11,0x5b3b27,0,0,Math.PI/2)
  field.block(well.x+.95,well.d,.16,.16,2.5)
  field.block(well.x-.95,well.d,.16,.16,2.5)
  // Washing stones and a runnel.
  for(const [x,d,s] of [[-6.1,21.7,.9],[-7.5,22.2,1.1],[-9,21.6,.85]]){
    field.block(x,d,s*.8,s*.6,.3,true,'stone')
    art?.shape('granite',x,.1,d,s,.34,s*.72,0x9d978c,s)
  }
  art?.shape('water',-7.6,.012,21,4.6,.02,.35,0x4a5f63)
  tree(-11,16.4,1.5,false)
  kit.house({x:-14.6,d:20.5,w:8,l:5.4,yaw:Math.PI/2})
  kit.fence(-13.6,25.6,-4.8,25.6,1.4)
  kit.wall(-13.6,11.6,-6.8,11.6,1.6)

  // Japanese dry-goods shop. Clean step, clean curtain, no customers.
  field.block(-9.2,34,9,8,3.4)
  art?.shape('timber',-9.2,1.7,34,9,3.4,8,0x6a5240)
  for(let i=0;i<20;i++) timber(-4.66,1.7,30.2+i*.4,.05,3.3,.035,0x4d3a2c)
  coveredRoof(art,-9.2,34,10.3,9.4,3.35,1.4,0x54585c,false,0x3a2a20,true)
  timber(-4.62,1.1,34,.1,2.1,3,0x2f241e)
  for(let i=0;i<4;i++) art?.shape('linen',-4.42,1.78,32.9+i*.74,.7,.8,.02,0x35506e,Math.PI/2)
  timber(-4.3,.16,34,.9,.3,3.4,0x8b6a48)
  field.block(-4.3,34,.6,3.2,.3,true,'wood')
  art?.sign(-4.36,2.7,34,'雑貨',1.9,.5,Math.PI/2)
  for(const d of [31.2,36.9]){
    field.block(-4.2,d,.6,.6,.8,false,'wood')
    pole(-4.2,.4,d,.56,.8,.56,0x7a5a3c)
    art?.shape('fruit',-4.2,.84,d,.44,.22,.44,d>33?0x9c3d2c:0xc9a24e)
  }
  kit.wall(-5.4,28,-13,28,1.8)
  kit.house({x:-9.3,d:44,w:8.4,l:7,yaw:Math.PI/2,tile:true})
  kit.wall(-4.9,48.4,-4.9,55,1.8)
  kit.wall(-4.9,55.2,4.9,55.2,2)
  // The street stops at somebody’s wall. Everything else goes round.
  tree(-2.2,57.4,1.35,false)
  tree(3.4,58.6,1.1,true)

  // ---- East side --------------------------------------------------------------
  kit.wall(4.9,-13.2,4.9,-6.6,1.7)
  kit.house({x:8.6,d:-9.8,w:6.2,l:5.6,yaw:-Math.PI/2})
  // Her house: the step is on the street, so nothing passes without her.
  kit.house({x:8.1,d:.9,w:7,l:5.8,yaw:-Math.PI/2})
  for(const [x,d,s] of [[4.9,-3.4,1],[5.6,-3.8,.8],[4.95,5.1,.9]]) kit.jar(x,d,s)
  for(let i=0;i<5;i++) art?.shape('kimchi',4.98,1.9-.04*i,-1.4+i*.2,.09,.26,.09,0x9a2f1e)
  // Medicine: drawers to the ceiling and a deer antler nobody has bought.
  field.block(9,7.9,8.4,4.6,3.2)
  art?.shape('plaster',9,1.5,7.9,8.4,3,4.6,0xcdb58c)
  coveredRoof(art,9,7.9,9.8,6,3.1,1.2,0x74777c,false,0x5b3b27,true)
  for(const d of [6.7,8.9]) art?.shape('window',4.72,1.5,d,1.5,1.7,.09,tone.screen,Math.PI/2)
  art?.sign(4.6,2.62,7.9,'藥房',1.7,.5,-Math.PI/2)
  // Paper seller. Ok-bun pastes in the doorway because of the smell.
  field.block(9.2,13.6,8.2,5.2,3.1)
  art?.shape('plaster',9.2,1.5,13.6,8.2,3,5.2,0xdcc49b)
  coveredRoof(art,9.2,13.6,9.8,6.8,3.05,1.2,0x9c8355,true,0x5b3b27,true)
  timber(5.05,1.2,13.6,.1,2.3,2.2,0x3a2a20)
  art?.sign(4.95,2.62,13.6,'紙物鋪',1.9,.48,-Math.PI/2)
  for(let i=0;i<3;i++) art?.shape('linen',4.84,1.75,15.1+i*.42,.4,.9,.012,0xeee3c8,-Math.PI/2)
  field.block(4.75,15.6,.5,1.5,.8)
  timber(4.75,.4,15.6,.5,.78,1.5,0x7d5a3c)
  for(let i=0;i<4;i++) box(4.75,.82+i*.045,15.2+.24*(i%3),.42,.045,.5,i%2?0xe9dfc4:0xd9ccaa)
  kit.wall(5,16.7,13,16.7,1.8)
  kit.house({x:9.4,d:23.2,w:8.6,l:6.4,yaw:-Math.PI/2})
  kit.fence(5,28,13,28,1.5)

  post(field,art,kit,wall)
  yard(field,art,kit)
  // Behind the houses: somebody’s field wall, and a low one across the side lane.
  kit.wall(.5,55.6,.5,63.2,.92)
  kit.wall(9.4,16.9,9.4,19,.88)
  // A hired cart that has not been fetched, full of straw. See noodleRun.js.
  for(let i=0;i<26;i++) art?.shape('stalk',-10.2+(rng()-.5)*1.25,1.12+rng()*.5,-3.2+(rng()-.5)*2.4,.5+rng()*.5,.3+rng()*.3,.6+rng()*.6,i%2?0xbba768:0xa8945a,rng()*6,(rng()-.5)*.3,(rng()-.5)*.3)

  // ---- The wire -------------------------------------------------------------------
  // Comes down out of the north and ends at the post. Nothing else in town is
  // that straight.
  for(let d=36;d<118;d+=10) for(const x of [13.86,14.14]) art?.wire(x,rise(14,d+5)+5.7,d)
  for(let d=36;d<120;d+=20){
    const y=rise(14,d)
    pole(14,y+2.9,d,.17,5.9,.17,0x6a4e38)
    timber(14,y+5.62,d,.95,.09,.09,0x5b4433)
    for(const x of [13.86,14.14]) art?.shape('porcelain',x,y+5.7,d,.09,.11,.09,0xe4e2d8)
    if(d>46) field.block(14,d,.24,.24,5,false,'wood')
  }

  // ---- Outside --------------------------------------------------------------------
  for(const [x,d,s,pine] of [[-6,-22,1.5,false],[5.8,-25.4,1.3,false],[-8.4,-30,1.6,true],[8.8,-34,1.5,true],[-13,-38,1.7,true],[13,-19,1.3,true],[-15,-19,1.2,false],[16,-28,1.6,true],[4.6,-38.6,1.2,false],
    [-5.2,-39,1.4,true],[-20,-8,1.5,true],[-21,12,1.4,true],[-20,30,1.6,true],[19,-4,1.5,true],[18,10,1.3,false],[20,24,1.5,true],[-13,52,1.4,true],[-16,62,1.7,true],[-9,66,1.3,false]]) tree(x,d,s,pine)
  for(const [x,d,s,pine] of [[-14,79,1.5,true],[-6,88,1.2,false],[19.5,83,1.2,true],[26,92,1.5,true],[-19,97,1.6,true],[2.2,106,1.7,true],[17.6,107,1.5,true],[-9,110,1.4,true],[30,106,1.6,true],[10.4,114,1.4,true],[-28,86,1.4,true],[34,78,1.5,true]]){
    field.block(x,d,.5,.5,4,false,'wood')
    june(art,()=>art?.tree(x,d,s,pine,false,rise(x,d)))
  }
  // Trodden bare: round the stall wherever it stands, the police post and its yard.
  for(const {x,d} of Object.values(pitches)) field.sweep(x,d,4.2,4.6)
  field.sweep(20.3,47.7,10.6,23.6)
  field.sweep(9.85,38.8,10.2,15.4)
  if(!art) return field
  // In June the sun stands a good deal higher than on the map’s own day.
  art.sunDirection.y=40*Math.tan(.57)
  // Barley either side of the road in, and up the slope behind the wall.
  for(let i=0;i<5200;i++){
    const s=i%2?1:-1,x=s*(3.6+rng()*16),d=-17-rng()*24
    if(Math.abs(x)<3.4) continue
    art.blade(x,d,.42+.4*rng(),true)
  }
  // Barley again behind the houses, and somebody’s beans up on poles.
  for(let i=0;i<13000;i++) art.blade(-19-6.5*rng()**1.5,29+rng()*36,.5+.42*rng(),true)
  for(let i=0;i<3600;i++) art.blade(-16+rng()*13,62.5+rng()*5,.4+.35*rng(),true)
  for(const [x,d] of [[-18,37.5],[-17.4,42],[-18.2,53],[-9.6,62.2]]){
    for(let i=0;i<3;i++) pole(x+.42*Math.sin(i*2.09),.95,d+.42*Math.cos(i*2.09),.05,2,.05,0x6b4e33,.2*Math.cos(i*2.09),0,-.2*Math.sin(i*2.09))
    for(let i=0;i<9;i++) art.shape('stalk',x+.34*Math.sin(i*1.7),.35+.16*i,d+.34*Math.cos(i*1.7),.5-.03*i,.34,.5-.03*i,i%2?0x7d8a4c:0x8f9458,i)
  }
  june(art,()=>ground(art))
  // Weeds are sown before there are houses. None of them grow through a floor.
  const {positions}=art.grass
  for(let k=0;k<positions.length;k+=15){
    const x=positions[k],d=-positions[k+2]
    if(x>4.9 && x<14.8 && d>31.3 && d<46.4) for(let v=1;v<15;v+=3) positions[k+v]-=4
  }
  return field
}

// ---- The consular police post ------------------------------------------------
// Four rooms with one corridor through the middle of them. You go in from the
// street and there is only one other way out.
function post(field,art,{timber},wall){
  const board=0x7b6856,inner=0xc9bda2,h=2.9
  const side=(x,d,w,l,color=board)=>{
    field.block(x,d,w,l,h)
    art?.shape('timber',x,h/2,d,w,h,l,color)
    // Lapped boards, painted the colour of an office.
    if(color===board) for(let y=.2;y<h;y+=.29) timber(x,y,d,w+.05,.035,l+.05,0x5f4f41)
  }
  const lintel=(x,d,w,l)=>timber(x,2.5,d,w,.8,l,board)
  // West front: the window, then the door.
  side(5.02,32.1,.2,1.5)
  side(5.02,36.75,.2,4.9)
  side(5.02,43.55,.2,5.3)
  field.block(5.02,33.6,.2,1.5,h)
  timber(5.02,.55,33.6,.2,1.1,1.5,board)
  lintel(5.02,33.6,.2,1.5)
  lintel(5.02,40.05,.2,1.7)
  for(const d of [32.86,34.34]) timber(4.9,1.6,d,.09,1.16,.09,0x3b2d24)
  timber(4.88,1.05,33.6,.16,.09,1.66,0x3b2d24)
  timber(4.88,2.16,33.6,.16,.09,1.66,0x3b2d24)
  for(const d of [39.12,40.98]) timber(4.93,1.15,d,.22,2.3,.16,0x3b2d24)
  timber(4.6,.1,40.05,.8,.2,1.9,0x8f8776)
  // South, north and east.
  side(9.8,31.4,9.8,.2)
  side(9.8,46.2,9.8,.2)
  side(14.62,35.2,.2,7.8)
  side(14.62,43.55,.2,5.3)
  lintel(14.62,40,.2,1.75)
  // Inside: the store room is locked, and full of rope.
  side(12.3,35.2,4.4,7.4,inner)
  side(6.25,39,2.3,.16,inner)
  side(9.5,39,1.2,.16,inner)
  side(6.75,40.98,3.4,.16,inner)
  side(12.3,40.98,4.5,.16,inner)
  if(!art) return
  const {box}={box:(...a)=>art.shape('box',...a)}
  timber(8.15,2.52,39,1.5,.76,.16,inner)
  timber(9.25,2.52,40.98,1.6,.76,.16,inner)
  for(let i=0;i<34;i++) timber(9.8,.012,31.7+i*.43,9.6,.03,.415,i%3?0x7d6248:0x70573f)
  for(let i=0;i<20;i++) timber(5.2+i*.49,h+.02,38.8,.48,.05,14.6,i%2?0x8d7a60:0x83705a)
  coveredRoof(art,9.8,38.8,11.1,16.2,3.02,2,0x5b6166,false,0x3a2a20,true)
  art.shadow(9.8,38.8,14,19)
  art.sign(4.72,2.62,40.05,'警察出張所',2.3,.44,-Math.PI/2)
  // The wire comes in under the eaves and down to the desk.
  timber(14,3.7,36.6,.12,1.6,.12,0x5b4433)
  // Office: a desk under the window, the key on it, a tin, a shelf of ledgers.
  const {desk,tray}=town
  field.block(desk.x-.55,desk.d-.05,.8,1.7,.76,false,'wood')
  timber(desk.x-.55,.73,desk.d-.05,.84,.05,1.76,0x7a5236)
  for(const s of [-1,1]) for(const e of [-1,1]) timber(desk.x-.55+s*.34,.36,desk.d-.05+e*.78,.07,.72,.07,0x573a27)
  box(5.6,.8,33.72,.2,.07,.3,0x3d2c22)
  box(5.6,.86,33.66,.03,.05,.13,0xb08a4a)
  pole(art,5.6,.87,33.84,.05,.1,.05,0xb08a4a)
  pole(art,5.47,.84,33.98,.12,.17,.12,0xa33a26)
  for(let i=0;i<3;i++) box(5.75,.76+i*.012,33.1+.02*i,.21,.01,.3,0xe8ddc0,.1*i)
  // The tray where forms wait for somebody to take them to the sergeant.
  field.block(tray.x+.55,tray.d,.62,1.3,.78,false,'wood')
  timber(tray.x+.55,.75,tray.d,.66,.05,1.36,0x7a5236)
  for(const s of [-1,1]) timber(tray.x+.55,.36,tray.d+s*.56,.5,.72,.07,0x573a27)
  box(tray.x+.5,.79,tray.d,.36,.02,.5,0x4d3a2c)
  for(const s of [-1,1]) box(tray.x+.5+s*.17,.81,tray.d,.02,.06,.5,0x4d3a2c)
  for(let i=0;i<4;i++) timber(9.9,.95+i*.42,37.1,.4,.04,2.7,0x6a4a33)
  for(let i=0;i<44;i++){
    const row=i%4,k=Math.floor(i/4)
    box(9.88,1.1+row*.42,35.95+k*.22,.28,.26+.04*Math.sin(i*3),.06+.06*Math.abs(Math.sin(i*7)),[0x5b2f28,0x2f3f4d,0x574b33,0x3a3a36][(i*5)%4])
  }
  field.block(9.95,37.1,.5,2.8,2)
  // Mess: one long table, eight places, and a stove nobody cleans.
  const {table}=town
  timber(table.x,.42,table.d,4.4,.07,1.1,0x7d5a3c)
  for(const s of [-1,1]) for(const e of [-1,1]) timber(table.x+s*2,.2,table.d+e*.42,.1,.42,.1,0x573a27)
  field.block(table.x,table.d,4.4,1.1,.45,true,'wood')
  field.block(13.6,45.2,.8,.8,1.2)
  pole(art,13.6,.55,45.2,.62,1.1,.62,0x2f2d2c)
  pole(art,13.6,2,45.2,.15,2,.15,0x2f2d2c)
  for(let i=0;i<5;i++) box(6.1+i*.55,1.75,46.04,.38,.5,.06,0x2c3138)
  // Hall: pegs, boots and a bench for people who have been told to wait.
  timber(12.2,.44,39.32,2.2,.06,.4,0x6f4e36)
  field.block(12.2,39.3,2.2,.36,.45,true,'wood')
  for(let i=0;i<4;i++) box(11.6+i*.2,.12,39.3,.12,.24,.27,0x241d1a)
  // Over the key, and well clear of anybody’s hat.
  art.lamp?.(6.7,2.42,34.7,0xffc27a)
  art.lamp?.(9.4,2.36,43.4,0xffc27a)
}
const pole=(art,...a)=>art?.shape('pole',...a)

// ---- Behind the post ------------------------------------------------------------
function yard(field,art,kit){
  const {timber}=kit,{lines,exit}=town
  kit.wall(14.8,35.8,25.8,35.8,2.2)
  kit.wall(26,35.8,26,59.6,2.2)
  // One board in it is not nailed to anything.
  kit.fence(14.6,46.4,14.6,56.2,1.9)
  kit.fence(14.6,57.6,14.6,59.6,1.9)
  kit.fence(14.6,59.6,exit.x-1.4,59.6,1.9)
  kit.fence(exit.x+1.4,59.6,26,59.6,1.9)
  // Between the post and that fence runs a passage only the cook uses.
  kit.wall(5,46.6,5,54.9,2)
  for(const d of lines) for(const x of [15.6,20.3,25]){
    field.block(x,d,.16,.16,2.1,false,'wood')
    pole(art,x,1.05,d,.11,2.1,.11,0x6f4e36)
  }
  // Boiler for the washing, tubs, a bench.
  field.block(24.6,38,1.5,1.3,.9)
  art?.shape('plaster',24.6,.42,38,1.5,.84,1.3,0x8b7a62)
  art?.shape('pottery',24.6,.72,38,1,.34,1,0x2f2d2c)
  for(const [x,d] of [[22.6,37.2],[17.4,37.1]]){
    field.block(x,d,.8,.8,.5,true,'wood')
    pole(art,x,.24,d,.82,.48,.82,0x7a5a3c)
    pole(art,x,.45,d,.72,.02,.72,0x9fb0b4)
  }
  // Stable on the far side, two stalls, one horse’s worth of straw.
  field.block(25,56.8,1.6,4.2,2.2)
  timber(25,1.1,56.8,1.6,2.2,4.2,0x6a5240)
  coveredRoof(art,24.8,56.8,2.6,5.2,2.2,.6,0x9c8355,true,0x4a3326)
  art?.shape('stalk',23.7,.2,57.6,1.1,.4,1.3,0xbba768,.4)
  timber(exit.x-1.4,1.05,59.6,.18,2.1,.18,0x4a3326)
  timber(exit.x+1.4,1.05,59.6,.18,2.1,.18,0x4a3326)
}

// Grass on the slope. The earth under it is laid by noodleArt.js.
function ground(art){
  const rng=random(77)
  for(let i=0;i<9000;i++){
    const x=(rng()-.5)*74,d=62+rng()*54
    // Three people have sat this patch flat, and want to see the town.
    if(Math.abs(x-path(d))<1.1+.5*rng() || Math.hypot(x-9.1,d-98)<2.6) continue
    art.blade(x,d,(.16+.4*rng()**2)*(Math.hypot(x-9.1,d-94)<9?.5:1),false,rise(x,d))
  }
}
// The way up, worn by people who keep their graves in order.
export const path=d=>20.4-11.4*Math.max(0,Math.min(1,(d-62)/36))**.8
