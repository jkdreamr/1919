import {homestead} from './homestead.js'
import {marketStand} from './districts.js'
import {point} from './field.js'
import {place} from './objects.js'

// The lanes behind the market street, on the east side: cloth sellers, the ox
// market, a potter's yard and the narrow way north to the river road. Nobody
// lives here for the story. It is ground to run through, so everything in it
// is something to climb, pull down, shut or hide behind.
//
//   x 20–24   cloth lane, from the back of the houses down to the ox market
//   x 30–45   ox market, then a house, then the jars, d -33 to 20
//   x 41–45   the long wall, where the riders exercise their horses
//   x 30–34   the last lane, north to the road at d 72
export const behind=(x,d)=>x>19.9 && x<51 && d>-34 && d<72
const {PI}=Math,west=-PI/2,east=PI/2
export const mouth=point(21.4,18)
export const house={x:36,d:.4,front:point(36,-3.1),back:point(35,3.9)}
export const longWall={x:41.4,from:25.4,to:38.6}
export const lastGate=point(32,62)
// A shop with its door open, while the street is still a market.
export const shopDoor=point(24.8,-6.5)
export const yardGate=point(42.2,20)
// The gaps between the houses that soldiers come out of, one after another.
export const sideStreets=[34,43,52,61].map(d=>point(29,d))
// A stall that stands on its last leg. dir is the side it falls to.
export const stand={id:'stand0',x:20.9,d:8.4,dir:1}
// Tall enough to kneel behind, and set out in rows as they are in every yard.
export const jars=[[32.6,7.4],[33.7,7.2],[34.9,7.5],[38.6,7.3],[39.8,7.6],[31.9,11.4],[33,11.6],[34.2,11.3],[37.2,11.5],[38.4,11.7],[39.6,11.4],
  [34.8,15.4],[36,15.6],[37.2,15.3],[40.4,15.6],[41.5,15.3],[32.4,16]]
const dyes=[0x37475c,0xd5ba8d,0x983f36,0x6a7b70,0xcd9451,0xe4dbbf]

export function backLanes(field,art){
  const kit=homestead(field,art,{seed:319}),{rng}=kit
  const timber=(...args)=>art?.shape('timber',...args)
  const home=(x,d,yaw,more)=>kit.house({x,d,w:7.2,l:5.6,yaw,tile:rng()<.45,...more})
  const wall=(x1,d1,x2,d2,h=1.95)=>kit.wall(x1,d1,x2,d2,h)

  // Between the cloth lane and everything east of it.
  for(const d of [20.5,11.5,2.5,shopDoor.d,-15.5,-24.2]) home(27.6,d,west,d===shopDoor.d && {room:true,sill:true,gap:1.3})
  place(field,{id:'shopDoor',kind:'gate',x:shopDoor.x,d:shopDoor.d,w:.2,l:1.3,look:'door',state:'open'})
  for(const d of [16,-2,-11,-19.9,25]) wall(27.6,d-.85,27.6,d+.85)
  for(const d of [29.5,38.5,47.5,56.5,65.5]) home(27.6,d,d%2?west:east)
  for(const d of [24.5,33.5,47,56,65]) home(36.6,d,west)
  for(const d of [29,60.5]) wall(36.6,d-1,36.6,d+1)
  // The yard of the houses on the street, with one way through.
  wall(19.8,-1.2,19.8,-13.2)
  wall(19.8,-17,19.8,-33)
  wall(19.8,-33,20.9,-33)
  wall(24.4,-33,45,-33)
  wall(45,-33,45,-17)
  wall(45,-13.4,45,62.6)
  wall(45,66.6,45,70)

  // Cloth lane.
  low(21.7,14.6,3.4,.8)
  low(23.3,1.2,3.2,.9)
  low(21.2,-3.2,2.6,.8)
  low(23.6,-20.6,2.4,.9)
  stall(20.9,-7.2,dyes[2],1)
  stall(23.7,6.4,dyes[0],-1)
  stall(20.9,-24.6,dyes[4],1)
  for(const [i,d] of [12.4,4.6,-5.2,-13.8,-22.6].entries()) line(20.2,24.7,d,i)

  // Ox market: rails a man can go over and a horse can't.
  pen(32.6,-25,38.8,-18.6)
  pen(36.4,-14.4,43,-8.6)
  for(const [x,d,s] of [[32.4,-12.6,1],[33.1,-9.6,.85],[42.7,-22.8,1],[41.5,-28.4,.9]]) rick(x,d,s)
  kit.tree(39.6,-29.6,1.2,false)

  // The house in the way, with a door at either end.
  const room=kit.house({x:house.x,d:house.d,w:8.4,l:7,yaw:PI,room:true,sill:true,gap:1.5,back:1,tile:false})
  place(field,{id:'houseFront',kind:'gate',x:house.front.x,d:house.front.d,w:1.5,l:.2,look:'door',state:'open'})
  place(field,{id:'houseBack',kind:'gate',x:house.back.x,d:house.back.d,w:1.7,l:.2,look:'door',state:'open'})
  room.solid(-2.9,1.1,1.5,1,.34)
  room.put('timber',-2.9,.3,1.1,1.5,.07,1,0x6d3b27)
  for(const u of [-.62,.62]) for(const v of [-.4,.4]) room.put('timber',-2.9+u,.14,1.1+v,.07,.28,.07,0x55301f)
  room.solid(3.5,-1.6,1,2.6,1.1)
  room.put('timber',3.5,.55,-1.6,1,1.1,2.6,0x5b3b27)
  for(const v of [-2.4,-1.5,-.7]) art?.shape('quilt',house.x-3.5,1.18,house.d+1.6+(v+1.5)*.9,.86,.17,.7,dyes[Math.round(-v)+1])
  // Dinner was on the table and the stove is still warm.
  room.put('mat',.5,.035,-.2,3.4,2.6,1,0xc9ad7f,-PI/2)
  for(const [u,v] of [[-3.15,.9],[-2.7,1.3]]) room.put('bowl',u,.35,v,.24,.1,.24,0xd8d2c2),room.put('rice',u,.42,v,.2,.05,.2,0xe9dfc6)
  room.solid(-3.55,2.6,1,1.4,.7)
  room.put('plaster',-3.55,.32,2.6,1,.64,1.4,0x6e5a48)
  for(const v of [2.25,2.95]) room.put('bowl',-3.55,.7,v,.6,.24,.6,0x26221f)
  room.put('timber',-3.04,.2,2.6,.06,.3,.42,0x15100d)
  kit.fire(...room.at(-2.98,2.6),.15,{y:.09,smoke:.1})
  // What a family keeps by the wall, and room behind it for whoever has to
  // disappear: the big jars, and the rice chest beside the door.
  for(const [x,d,s] of [[37.95,1.4,1.45],[38.8,1.3,1.55],[39.65,1.45,1.4],[37.7,2.25,1.15]]) kit.jar(x,d,s)
  room.solid(2.7,2.35,1.5,.85,1.12)
  room.put('timber',2.7,.62,2.35,1.4,.9,.75,0x6d4830)
  room.put('timber',2.7,1.1,2.35,1.52,.08,.86,0x55301f)
  for(const u of [-.6,.6]) for(const v of [-.3,.3]) room.put('timber',2.7+u,.1,2.35+v,.1,.2,.1,0x4a2d1c)
  for(const [u,v,s] of [[1.5,2.8,.62],[3.7,.6,.7]]) room.put('basket',u,.02,v,s,.34,s,0xa98147)
  wall(30.4,-3,31.7,-3,2.1)
  wall(40.3,-3,45,-3,2.1)

  // Jars, in rows, some of them as tall as a child.
  for(const [i,[x,d]] of jars.entries()) kit.jar(x,d,1.45+.12*(i%3))
  wall(30.4,20,41,20)
  wall(43.4,20,45,20)
  place(field,{id:'yardGate',kind:'gate',x:yardGate.x,d:yardGate.d,w:2.1,l:.2,state:'open',barSide:1})

  // The long wall. Behind it there is room for three people who breathe quietly.
  wall(longWall.x,21.4,longWall.x,longWall.from-1.6,1.6)
  wall(longWall.x,longWall.from,longWall.x,longWall.to,1.6)
  wall(39.6,22,41.2,22,1.6)
  for(const [x,d] of [[44.3,24],[44.4,33.6]]) kit.tree(x,d,.9,false)

  // The last lane.
  wall(30.4,21,33.8,21)
  wall(30.4,lastGate.d,30.95,lastGate.d)
  wall(33.05,lastGate.d,33.8,lastGate.d)
  place(field,{id:'lastGate',kind:'gate',x:lastGate.x,d:lastGate.d,w:2.1,l:.2,state:'open',barSide:1})
  low(31.6,56.4,2.4,.8)
  low(41.2,42.4,2,.8)
  line(30.6,33.9,46.2,2)
  line(30.6,33.9,58.8,5)
  kit.jar(33.2,43.6,1.3)

  // North of the road.
  for(const x of [18,27.4,36.8]) kit.house({x,d:79.6,w:7.6,l:6,yaw:PI,tile:x===27.4})
  wall(38.8,70,45,70)
  low(24.6,70.6,2.2,.9)

  place(field,{...stand,kind:'stand',w:.95,l:1.7,state:'whole',cloth:dyes[0]})

  // Baskets on a bench: hip high, one hand on it and over.
  function low(x,d,w,l){
    field.block(x,d,w,l,.8,true,'wood')
    if(!art) return
    art.shadow(x,d,w*1.3,l*1.9)
    const n=Math.round(w/.3)
    for(let i=0;i<n;i++) timber(x-w/2+(i+.5)*w/n,.44,d,w/n-.012,.055,l,i%2?0xb88959:0x99704a)
    for(const s of [-1,1]) for(const e of [-1,1]) timber(x+s*(w/2-.12),.21,d+e*(l/2-.08),.08,.42,.08,0x624633)
    for(let i=0;i<Math.floor(w/.72);i++){
      const u=x-w/2+.42+i*.72
      art.shape('basket',u,.468,d+.05*Math.sin(i*3),.62,.27,.62,i%2?0xb79559:0xa98147)
      art.shape('rice',u,.71,d+.05*Math.sin(i*3),.54,.13,.54,[0x8f4839,0xe2c793,0xdda251][i%3])
    }
  }
  function stall(x,d,cloth,side){
    field.block(x,d,1.5,3.1,1,false,'wood')
    marketStand(art,x,d,3.1,1.5,cloth,false,side,true)
    art?.shadow(x,d,3,4.4)
  }
  // Dyed cotton hung out to dry across the lane, just over everybody's heads.
  function line(from,to,d,k){
    if(!art) return
    const wide=to-from
    timber((from+to)/2,3.02,d,wide,.05,.05,0x4a3224)
    for(let i=0;i<Math.floor(wide/.98);i++){
      const u=from+.55+i*.98,edge=i===0||u>to-1.1,h=edge?2.1:.78+.2*(i%2)
      art.shape('linen',u,3-h/2,d,.9,h,.025,dyes[(i+k)%6],.05*Math.sin(i*4+k))
    }
  }
  function pen(x1,d1,x2,d2){
    for(const [x,d,w,l] of [[(x1+x2)/2,d1,x2-x1,.16],[(x1+x2)/2,d2,x2-x1,.16],[x1,(d1+d2)/2,.16,d2-d1],[x2,(d1+d2)/2,.16,d2-d1]]){
      field.block(x,d,w,l,.95,true,'wood')
      for(const y of [.42,.86]) timber(x,y,d,w>l?w+.2:.09,.09,w>l?.09:l+.2,0x7a5a3c)
      const n=Math.ceil(Math.max(w,l)/1.6)
      for(let i=0;i<=n;i++) art?.shape('pole',w>l?x-w/2+i*w/n:x,.52,w>l?d:d-l/2+i*l/n,.13,1.06,.13,0x624633)
    }
    field.sweep((x1+x2)/2,(d1+d2)/2,x2-x1,d2-d1)
    art?.shape('straw',(x1+x2)/2,.02,(d1+d2)/2,3,.05,3,0xc9ae78)
  }
  function rick(x,d,s){
    field.block(x,d,1.9*s,1.9*s,2.2*s,false,'straw')
    art?.shape('rick',x,1.15*s,d,2.2*s,2.35*s,2.2*s,0xd0b67e,x)
    art?.shadow(x,d,3.6*s,3.6*s)
  }
  for(const [x,d,w,l] of [[22.4,-5,5,76],[37.6,-15,15,36],[37.6,12,15,17],[43.2,31,4,22],[32,46,4,50],[14,72.6,50,5]]) field.sweep(x,d,w,l)
  return field
}
