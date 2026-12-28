import {coveredRoof} from './districts.js'
import {place} from './objects.js'

// Two rooms outside the Han home where people work. Each is open on one
// side, like a workshop, so the lane can look in. side is the way the open
// front faces: 1 for east, -1 for west.
export const school={x:24,d:20,side:-1,w:5,l:6.6}
export const press={x:-24,d:78,side:1,w:5,l:6.6}
// The chalk letters on the back wall of the school, and what Eun-ji calls them:
// a mouth, a man standing and a man sitting down.
export const signs=['ㅁ','ㅅ','ㄴ'].map((letter,i)=>({letter,x:23.5+i*1.05,d:23.42,y:1.3}))
// Drawers of type along the back wall of the print shop.
export const drawers=[['독','dok'],['만','man'],['립','rip'],['조','jo'],['선','seon'],['세','se']]
  .map(([letter,sound],i)=>({letter,sound,x:-25.86,d:76.9+i*.62,y:1.36}))
// Where the print shop is shut at night: a paper door that slides.
export const pressDoor={x:-21.5,d:77.3}
export const fencePost={x:-3.3,d:15.5}
export const bench={x:-24.2,d:78.5}
export const desk={x:3.02,d:1.72}

function shell(field,art,{x,d,side,w,l},{burnt=false,straw=true}={}){
  const back=x-side*w/2,front=x+side*w/2
  const wood=burnt?0x3a302b:0x7a4a2f,beam=burnt?0x251f20:0x4a2d21
  const clay=burnt?0x5f554c:0xd9bf97
  field.block(back,d,.24,l,burnt?1.7:2.9)
  for(const end of [-1,1]) field.block(x,d+end*l/2,w,.24,burnt&&end>0?1.1:2.9)
  if(!art) return wood
  art.shadow(x,d,w*1.5,l*1.5)
  art.shape('mat',x,.022,d,w-.4,l-.4,1,burnt?0x544941:0xc9ab7c,0,-Math.PI/2)
  art.shape('foundation',back,.17,d,.4,.36,l+.3,0x9d9183)
  art.shape('plaster',back,burnt?.85:1.45,d,.2,burnt?1.7:2.76,l-.1,clay)
  for(const end of [-1,1]){
    const low=burnt&&end>0
    art.shape('foundation',x,.17,d+end*l/2,w+.3,.36,.4,0x9d9183)
    art.shape('plaster',x,low?.55:1.45,d+end*l/2,w-.1,low?1.1:2.76,.2,clay)
    for(const u of [back,x,front]){
      if(low && u!==back) continue
      art.shape('timber',u,1.42,d+end*l/2,.19,2.84,.25,wood)
    }
    if(!low) for(const y of [.72,2.1]) art.shape('timber',x,y,d+end*(l/2+.02),w,.11,.25,beam)
  }
  if(burnt){
    for(let i=-2;i<=2;i++) art.shape('timber',x+side*(.3*i),1.5+.25*Math.sin(i*2),d+i*1.15,w*.92,.15,.17,beam,.3*Math.sin(i*3),0,.42*(i%2?1:-1))
    for(let i=0;i<7;i++) art.shape('rock',x+Math.sin(i*4)*1.7,.05,d+Math.cos(i*2.3)*2.6,.5,.18,.44,0x4a433d,i)
    return wood
  }
  art.shape('timber',front,2.66,d,.22,.2,l+.3,beam)
  coveredRoof(art,x,d,w+1.5,l+1.5,2.82,1.22,straw?0xcba164:0x74777e,straw,beam,true)
  return wood
}

export function lowTable(field,art,x,d,w,l,h,color){
  field.block(x,d,w,l,h,true,'wood')
  if(!art) return
  art.shape('timber',x,h-.03,d,w,.055,l,color)
  for(const u of [-1,1]) for(const v of [-1,1]){
    art.shape('timber',x+u*(w/2-.07),(h-.06)/2,d+v*(l/2-.07),.07,h-.06,.07,color)
  }
}

// burnt is for the return in Ashes, when nobody has lived here for a month.
export function schoolhouse(field,art,burnt=false){
  const {x,d}=school,wood=shell(field,art,school,{burnt})
  if(!burnt) for(const u of [22.9,24.4]) for(const v of [18.3,21.7]) lowTable(field,art,u,v,.62,.98,.36,wood)
  if(!art || burnt) return
  const back=x+2.3
  for(const y of [1.12,1.56]) art.shape('timber',back,y,d,.34,.05,2.9,wood)
  art.shape('scroll',back-.01,1.86,d+2.35,.62,1.2,1,0xfff7df,-Math.PI/2)
  for(const u of [22.9,24.4]) for(const v of [18.05,18.55,21.45,21.95]) art.shape('slate',u,.374,v,.34,.24,1,0xe6d8cf,Math.PI/2,-Math.PI/2)
}

// The print shop past the gate: a flat hand press, drawers of type, paper. By
// day its paper front hangs under the ceiling on hooks. At night it is let
// down, and a lantern outside can be followed through it.
export function printShop(field,art,night){
  const {x,d}=press,wood=shell(field,art,press,{straw:false}),front=x+press.w/2
  if(night){
    const [south,north]=[d-press.l/2,d+press.l/2],[from,to]=[pressDoor.d-.75,pressDoor.d+.75]
    // Routes are walked from metre to metre. Anything thinner would let them through.
    for(const [a,b] of [[south,from],[to,north]]) field.block(front,(a+b)/2,.24,b-a,2.9)
    // How much of a lamp on the other side of these walls gets through to him.
    const within=at=>Math.abs(at.x-x)<press.w/2 && Math.abs(at.d-d)<press.l/2,part=u=>Math.max(0,Math.min(1,u))
    field.lampShare=(p,lamp)=>{
      if(field.things.get('pressDoor').state==='open' || within(p)===within(lamp)) return 1
      const out=within(p)?lamp:p
      return Math.max(part(out.x-front+.6),part(south+.6-out.d))
    }
    place(field,{id:'pressDoor',kind:'gate',look:'paper',x:front,d:pressDoor.d,w:.24,l:to-from,state:'barred'})
    if(art){
      const post=0x4a2d21,paper=0xe9d9b6
      for(const at of [south+.1,from-.06,to+.06,(to+north)/2+.02,north-.1]) art.shape('timber',front,1.36,at,.17,2.6,.13,post)
      for(const [a,b] of [[south,from],[to,(to+north)/2],[(to+north)/2,north]]){
        art.shape('foundation',front,.17,(a+b)/2,.3,.36,b-a,0x9d9183)
        // A finger's breadth is left at the edges, and light comes through it.
        art.shape('window',front,1.46,(a+b)/2,b-a-.18,2.12,.05,paper,Math.PI/2)
      }
      art.shape('window',front,2.36,pressDoor.d,to-from,.38,.05,paper,Math.PI/2)
      art.shape('timber',front,2.12,pressDoor.d,.15,.1,to-from,post)
      art.shape('timber',front,.04,pressDoor.d,.2,.08,to-from,post)
      // The window over the lane, on both faces of the wall.
      art.shape('window',x+.35,1.5,south,2.1,1.1,.27,paper)
    }
  }else if(art) for(const u of [-2,0,2]) art.shape('window',x+1.1,2.5,d+u,1.9,1.9,.05,0xe9d9b6,Math.PI/2,Math.PI/2)
  lowTable(field,art,bench.x,bench.d,.86,1.5,.82,wood)
  // Nobody climbs over a press.
  field.blocks.at(-1).vaultable=false
  lowTable(field,art,-25.6,75.6,.9,1.2,.82,wood)
  field.block(-26.1,78.45,.36,3.9,1.9,false,'wood')
  if(!art) return
  for(let row=0;row<5;row++) for(let i=0;i<6;i++){
    art.shape('timber',-26.05,.5+row*.31,76.9+i*.62,.3,.27,.58,row+i&1?0x8a5b39:0x74492f)
    art.shape('box',-25.89,.5+row*.31,76.9+i*.62,.02,.2,.5,0x37312e)
  }
  for(let i=0;i<4;i++) art.shape('box',-25.55,.85+i*.036,75.55+.02*i,.44,.034,.62,0xefe3c8,.04*i)
  // The bed of the press, its screw and the bar that turns it.
  art.shape('timber',bench.x,.88,bench.d,.62,.1,.86,0x4c4440)
  for(const v of [-.52,.52]) art.shape('timber',bench.x,1.28,bench.d+v,.13,.9,.13,wood)
  art.shape('timber',bench.x,1.72,bench.d,.2,.17,1.3,wood)
  art.shape('pole',bench.x,1.4,bench.d,.09,.62,.09,0x55514d)
  for(const v of [-1,1]) art.shape('pole',x+1.1,1.2,d+v*2.9,.05,2.4,.05,wood)
  art.shape('pole',x+1.1,2.16,d,.012,5.8,.012,0xc9ab7c,0,Math.PI/2)
}

export function places(field,art,index){
  if(index===0){
    schoolhouse(field,art)
    // Her classroom: the children have swept it, or nobody could read the floor.
    field.sweep(25.2,33.4,12.6,8.6)
    // Eun-ji's writing desk, by the window.
    lowTable(field,art,desk.x,desk.d,.86,.58,.31,0x7d4c30)
  }
  if(index===3){
    schoolhouse(field,art,true)
    lowTable(field,art,desk.x,desk.d,.86,.58,.31,0x3b2c25)
  }
  if(index<2) printShop(field,art,index===0)
}
