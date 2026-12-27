import {point} from './field.js'
import {place} from './objects.js'

// Everything north of the corridor door: a lit guardroom on the west, a dark
// wash-house on the east, and the yard both of them open on to. The same plan
// makes the collision map and the art. Doors live in objects.js, so the guards
// and the player find the same ones open.
export const yardLamps=[{x:-4,y:2.6,d:46.1},{x:0,y:2.9,d:70.9},{x:13.4,y:2.8,d:58},{x:-11,y:2.8,d:57}]
export const keyHook=point(-6.75,40.6)
export const packetHook=point(1.72,35.62)
export const doors={
  corridor:{id:'corridor',kind:'gate',x:0,d:36.02,w:1.86,l:.16,state:'barred',look:'door',turns:1},
  guardroom:{id:'guardroom',kind:'gate',x:-1.2,d:40,w:.16,l:1.4,state:'open',look:'door'},
  wash:{id:'wash',kind:'gate',x:1.2,d:42,w:.16,l:1.4,state:'closed',look:'door',turns:-1},
  yard:{id:'yard',kind:'gate',x:-4,d:45.1,w:1.4,l:.16,state:'closed',look:'door'},
  hatch:{id:'hatch',kind:'gate',x:5,d:45.1,w:1.4,l:.16,state:'barred',look:'door'},
  gate:{id:'gate',kind:'gate',x:0,d:72,w:3.1,l:.24,hp:Infinity,state:'barred',look:'double'},
  sluice:{id:'sluice',kind:'gate',x:16,d:63,w:.24,l:1.5,hp:Infinity,state:'barred',look:'grate'}
}

const brick=0x7f786e,stone=0x8d877b,beam=0x4a3327,wood=0x6d4a35,soil=0x4b4138

export function prisonYard(field,art){
  const shape=(...args)=>art?.shape(...args)
  // height 5 stops every shot. A lintel starts above the head of the door.
  function wall(x,d,w,l,h=3.3,type='cellWall',tone=0x9d9689){
    field.block(x,d,w,l,h>3?5:h)
    shape(type,x,h/2,d,w,h,l,tone)
  }
  function lintel(x,d,w,l,h=3.3){
    field.block(x,d,w,l,5).floor=2.08
    shape('cellWall',x,(h+2.08)/2,d,w,h-2.08,l,0x9d9689)
  }
  // A wall along x or d with one doorway in it.
  function pierced(axis,at,from,to,gap,width,l=.3,h=3.3){
    for(const [a,b] of [[from,gap-width/2],[gap+width/2,to]]){
      if(b-a<.05) continue
      if(axis==='x') wall((a+b)/2,at,b-a,l,h)
      else wall(at,(a+b)/2,l,b-a,h)
    }
    if(axis==='x') lintel(gap,at,width,l,h)
    else lintel(at,gap,l,width,h)
    // The frame shows on both faces.
    for(const side of [-1,1]){
      if(axis==='x') shape('timber',gap+side*(width/2+.045),1.05,at,.09,2.1,l+.1,beam)
      else shape('timber',at,1.05,gap+side*(width/2+.045),l+.1,2.1,.09,beam)
    }
    if(axis==='x') shape('timber',gap,2.13,at,width+.18,.12,l+.1,beam)
    else shape('timber',at,2.13,gap,l+.1,.12,width+.18,beam)
  }
  // --- The end of the corridor and the two rooms --------------------------
  pierced('x',36.1,-7.4,7.4,0,1.92,.26)
  pierced('d',-1.2,36.2,45,40,1.44)
  pierced('d',1.2,36.2,45,42,1.44)
  wall(-7.4,40.6,.3,9.1)
  wall(7.4,40.6,.3,9.1)
  // North wall with the two ways out.
  wall(-6.1,45.1,2.7,.3)
  wall(.55,45.1,7.4,.3)
  wall(6.6,45.1,1.7,.3)
  for(const x of [-4,5]){
    lintel(x,45.1,1.5,.3)
    for(const side of [-1,1]) shape('timber',x+side*.765,1.05,45.1,.09,2.1,.4,beam)
    shape('timber',x,2.13,45.1,1.68,.12,.4,beam)
  }
  shape('cellWall',0,3.42,40.6,15.2,.26,9.4,0x5d554c)
  shape('granite',0,-.09,40.6,14.8,.17,9.2,0x69645c)
  for(const d of [37.6,40.4,43.2]) shape('timber',0,3.2,d,14.6,.2,.22,beam)

  // Guardroom. The table stops a body, a lamp stands on it.
  table(-4.1,42.1,1.7,.95)
  wall(-6.85,43.5,.7,1.7,1.9,'timber',0x4e3a2c)
  for(let i=0;i<3;i++) shape('timber',-6.48,.45+i*.55,43.5,.05,.05,1.6,0x2b211b)
  bench(-5.9,37.2,2.2,.5)
  shape('timber',-7.2,1.62,keyHook.d,.06,.36,.9,wood)
  // Coats on the wall and the duty board.
  for(const d of [38.2,38.8]) shape('linen',-7.18,1.32,d,.42,1.02,.12,0x5f5a45,Math.PI/2)
  shape('box',-2.7,1.62,36.27,1.1,.72,.04,0x2c332f)

  // Wash-house. Troughs to crawl along and wet sheets that hide a person.
  for(const [x,d,l] of [[3.1,39.3,3.1],[5.7,39.3,3.1]]){
    field.block(x,d,.86,l,.82,true)
    shape('granite',x,.4,d,.86,.82,l,0x6f6d68)
    shape('box',x,.815,d,.62,.02,l-.26,0x1e2a2e)
    for(const side of [-1,1]) shape('timber',x,.03,d+side*l*.42,.94,.08,.18,beam)
  }
  for(const [x,d] of [[3,43.7],[4.4,42],[6.1,42.6]]){
    field.block(x,d,1.5,.1,1.95,false,'cloth')
    shape('linen',x,1.12,d,1.5,1.64,.03,0xa7a294)
    shape('pole',x,1.98,d,.035,1.9,.035,beam,0,0,Math.PI/2)
  }
  shape('pottery',6.7,0,37.1,.8,.92,.8,0x463b32)
  shape('pottery',6.75,0,38,.62,.7,.62,0x51443a)

  // --- The yard -----------------------------------------------------------
  shape('box',0,-.06,60,46,.1,44,soil)
  for(let i=0;i<46;i++){
    const x=-15+(i*7.31)%30,d=46+(i*5.77)%25
    shape('granite',x,-.02,d,.3+(i%5)*.09,.05,.24+(i%3)*.12,0x6b6459,i)
  }
  // A worn path from the guardroom to the gate, and wheel ruts at the gate.
  for(let i=0;i<13;i++) shape('granite',-4+i*.31,-.03,46.3+i*2,1.1,.05,1.5,0x5b5349,.15*i)
  wall(-16,58.6,.4,27,3.4,'brick',brick)
  pierced('d',16,45.1,72,63,1.5,.4,3.4)
  wall(-8.8,72,14.4,.4,3.4,'brick',brick)
  wall(8.8,72,14.4,.4,3.4,'brick',brick)
  // The yard meets the block on both sides of the rooms.
  wall(-11.7,45.1,8.6,.4,3.4,'brick',brick)
  wall(11.7,45.1,8.6,.4,3.4,'brick',brick)
  for(let x=-15.5;x<16;x+=1.2) if(Math.abs(x)>1.8) shape('granite',x,3.47,72,1.1,.16,.62,stone,.02*Math.sin(x*7))
  for(let d=46;d<72;d+=1.2) for(const s of [-1,1]) shape('granite',s*16,3.47,d,.62,.16,1.1,stone,.02*Math.sin(d*5))
  // Gate posts under a small tiled roof.
  for(const s of [-1,1]){
    shape('timber',s*1.75,1.75,72,.36,3.5,.52,beam)
    shape('timber',s*1.75,.22,72,.52,.44,.68,stone)
  }
  lintel(0,72,3.2,.4,3.4)
  shape('timber',0,3.5,72,4.5,.26,.6,beam)
  shape('box',0,3.78,72,5.2,.12,1.5,0x3a3c3f)
  shape('box',0,3.9,72,4.6,.12,.8,0x46484b)

  // Cover: a woodpile, a coal bunker, the pump, water butts and handcarts.
  stack(-7.6,52.4,4.4,1.1,1.25)
  stack(-1.6,61.4,3.2,1.1,1.25)
  stack(9.2,64.6,1.1,3.6,1.25)
  field.block(7.4,49.4,3.4,2.4,1.9)
  shape('brick',7.4,.95,49.4,3.4,1.9,2.4,0x6a635b)
  shape('box',7.4,1.96,49.4,3.7,.12,2.7,0x34373a)
  for(let i=0;i<14;i++) shape('granite',5.2+(i*.37)%1.1,.08,48.6+(i*.53)%1.9,.34,.26,.3,0x17181a,i,i*.7)
  field.block(0,54.4,.9,.9,1.1,false,'metal')
  shape('granite',0,.12,54.4,1.6,.24,1.6,0x77736b)
  shape('pole',0,.72,54.4,.2,1.1,.2,0x2e3131)
  shape('pole',.32,1.16,54.4,.06,.8,.06,0x2e3131,0,0,-1.1)
  crates(-12.4,63.2)
  crates(4.6,57)
  crates(-6.4,67.4)
  // Sentry box beside the gate.
  for(const [x,d,w,l] of [[3.2,71.3,1.3,.1],[2.55,70.7,.1,1.2],[3.85,70.7,.1,1.2]]){
    field.block(x,d,w,l,2.3,false,'wood')
    shape('timber',x,1.15,d,w,2.3,l,0x5d4534)
  }
  shape('box',3.2,2.38,70.7,1.6,.1,1.5,0x35383b)

  for(const {x,y,d} of yardLamps){
    const wallSide=d<47?-1:d>70?1:0
    if(!wallSide){
      field.block(x+(x>0?.5:-.5),d,.16,.16,3,false,'wood')
      shape('pole',x+(x>0?.5:-.5),1.6,d,.13,3.2,.13,beam)
      shape('timber',x+(x>0?.25:-.25),3.12,d,.6,.07,.07,beam)
    }else shape('timber',x,3.1,d+wallSide*.35,.08,.08,.8,beam)
    shape('pole',x,y+.22,d,.34,.05,.34,0x26282a)
    art?.lamp(x,y,d,0xffaa56)
  }

  // --- Outside: a ditch road under bare trees ------------------------------
  shape('box',0,-.05,84,70,.09,24,0x37332c)
  shape('box',21,-.05,60,10,.09,30,0x37332c)
  for(const [x,d] of [[-9,80],[-3,88],[5,91],[13,82],[19.4,72],[19.8,58],[-14,86],[17,90]]){
    field.block(x,d,.5,.5,5,false,'wood')
    shape('bark',x,0,d,1.2,1.25+.2*Math.sin(x),1.2,0x3a322b,x)
  }
  for(const [x,d] of [[2,83],[-6,84.5],[11,86.5]]) stack(x,d,2.4,.9,.8)
  return field

  function table(x,d,w,l){
    field.block(x,d,w,l,.8,true,'wood')
    shape('timber',x,.77,d,w,.07,l,0x72503a)
    for(const i of [-1,1]) for(const j of [-1,1]) shape('timber',x+i*(w/2-.09),.37,d+j*(l/2-.09),.08,.74,.08,beam)
    shape('bowl',x-.4,.81,d+.1,.24,.11,.24,0x9f9386)
    shape('bottle',x-.65,.81,d-.18,.13,.31,.13,0x3b4a44)
    shape('box',x+.15,.815,d-.2,.34,.012,.25,0xc9bfa4,.3)
  }
  function bench(x,d,w,l){
    field.block(x,d,w,l,.46,true,'wood')
    shape('timber',x,.43,d,w,.06,l,0x64472f)
    for(const i of [-1,1]) shape('timber',x+i*(w/2-.15),.2,d,.08,.4,l-.06,beam)
  }
  function stack(x,d,w,l,h){
    field.block(x,d,w,l,h,true,'wood')
    const along=w>l,size=Math.max(w,l),rows=Math.round(h/.21)
    for(let row=0;row<rows;row++) for(let i=0;i<Math.round(size/.26);i++){
      const u=-size/2+.13+i*.26+(row%2?.04:0)
      const tone=[0x6d5440,0x7b6049,0x5c4636,0x846a50][(i*3+row*5)%4]
      if(along) shape('pole',x+u,.11+row*.205,d,.22,l,.22,tone,0,Math.PI/2)
      else shape('pole',x,.11+row*.205,d+u,.22,w,.22,tone,0,0,Math.PI/2)
    }
  }
  function crates(x,d){
    field.block(x,d,1.6,1.1,.95,true,'wood')
    shape('timber',x,.46,d,1.56,.9,1.06,0x6a4c37)
    for(const y of [.12,.8]) shape('timber',x,y,d,1.62,.1,1.12,beam)
  }
}

export function prisonDoors(field){
  for(const spec of Object.values(doors)) place(field,spec)
}
