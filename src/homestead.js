import {random} from './field.js'
import {coveredRoof} from './districts.js'
import {place} from './objects.js'

// Farmhouses, yards and rubble for villages that are laid out by hand. Every
// function adds the collision and the art of the same thing in one call.
//
// A house is described from its front door: `yaw` is where the front looks,
// u runs along the front, v comes out of the door towards you.
const turnOf=yaw=>[Math.round(Math.sin(yaw)),Math.round(Math.cos(yaw))]

export function homestead(field,art,{burnt=false,seed=77}={}){
  const rng=random(seed)
  const timber=(...args)=>art?.shape('timber',...args)
  const tone={
    wall:burnt?0x8a7d70:0xe3cda6,wood:burnt?0x4a3a31:0x94673f,beam:burnt?0x2a2322:0x5b3b27,
    straw:burnt?0x5d5145:0xc7a064,stone:burnt?0x857968:0xbfb4a4,screen:burnt?0x9a8a76:0xe9d9b6
  }
  // Turn a local box into a world one. Right angles only, so width and depth swap.
  const frame=(x,d,yaw)=>{
    const [s,c]=turnOf(yaw),along=!!s
    const at=(u,v)=>[x+u*c+v*s,d-u*s+v*c]
    const put=(type,u,y,v,w,h,l,color,pitch=0,roll=0)=>{
      const [px,pd]=at(u,v)
      if(pitch||roll) art?.shape(type,px,y,pd,w,h,l,color,yaw,pitch,roll)
      else art?.shape(type,px,y,pd,along?l:w,h,along?w:l,color)
    }
    const solid=(u,v,w,l,h,vaultable,surface)=>{
      const [px,pd]=at(u,v)
      return field.block(px,pd,along?l:w,along?w:l,h,vaultable,surface)
    }
    // Lattice screens have a front, so they are turned instead of swapped.
    const screen=(u,y,v,w,h,side=false,color=tone.screen)=>{
      const [px,pd]=at(u,v)
      art?.shape('window',px,y,pd,w,h,.09,color,(along?Math.PI/2:0)+(side?Math.PI/2:0))
    }
    return {at,put,solid,screen}
  }

  // ruin 0 stands, 1 is burnt but upright, 2 has fallen in and is only cover.
  function house({x,d,w=7.6,l=6,yaw=0,ruin=0,door=0,gap=0,back=0,tile=false,room=false,floor=0,window,sill=false}){
    const {at,put,solid,screen}=frame(x,d,yaw)
    art?.shadow(x,d,w*1.5,w*1.5)
    const H=2.9+floor
    if(ruin===2) return fallen({x,d,w,l,yaw})
    if(room){
      // Real walls with real holes in them.
      const wall=(from,to,v)=>{
        if(to-from<.1) return
        solid((from+to)/2,v,to-from,.24,H)
        put('plaster',(from+to)/2,floor+1.4,v,to-from,2.8,.2,tone.wall)
        for(const u of [from,to]) put('timber',u,H/2,v,.19,H,.27,tone.beam)
      }
      wall(-w/2,door-gap/2,l/2)
      wall(door+gap/2,w/2,l/2)
      if(back){
        wall(-w/2,back-.85,-l/2)
        wall(back+.85,w/2,-l/2)
      }else wall(-w/2,w/2,-l/2)
      for(const s of [-1,1]){
        if(window?.side===s){
          // An opening in the gable. The sill is low enough to climb over.
          const {v,span=1.7}=window
          for(const [a,b] of [[-l/2,v-span/2],[v+span/2,l/2]]){
            solid(s*w/2,(a+b)/2,.24,b-a,H)
            put('plaster',s*w/2,1.4,(a+b)/2,.2,2.8,b-a,tone.wall)
          }
          solid(s*w/2,v,.24,span,.92,true)
          put('plaster',s*w/2,.45,v,.2,.9,span,tone.wall)
          put('timber',s*w/2,.94,v,.34,.09,span+.2,tone.wood)
          put('plaster',s*w/2,2.5,v,.2,.6,span,tone.wall)
          put('timber',s*w/2,2.17,v,.3,.13,span+.2,tone.beam)
          solid(s*w/2,v,.24,span,H).floor=2.1
          continue
        }
        solid(s*w/2,0,.24,l,H)
        put('plaster',s*w/2,floor+1.4,0,.2,2.8,l,tone.wall)
      }
      put('timber',door,floor+2.4,l/2,gap+.3,.22,.32,tone.beam)
      for(let i=-Math.floor(w/1.4);i<=w/1.4;i++) put('timber',i*.68,H-.16,0,.13,.17,l+.7,tone.beam)
      if(!floor) for(let i=0;i<l/.4;i++) put('timber',0,.012,-l/2+.2+i*.4,w-.2,.03,.385,i%2?tone.wood:0x7c5b3f)
    }else{
      solid(0,0,w,l,H)
      put('plaster',0,1.45,0,w,2.9,l,tone.wall)
      put('timber',door,1.2,l/2+.05,1.75,2.3,.1,tone.beam)
      screen(door,1.42,l/2+.12,1.5,1.75)
    }
    if(sill){
      // Stones only under the walls: whoever stands inside stands on the floor.
      for(const [from,to] of [[-w/2-.13,door-gap/2],[door+gap/2,w/2+.13]]) put('foundation',(from+to)/2,.17,l/2,to-from,.36,.42,tone.stone)
      for(const [from,to] of back?[[-w/2-.13,back-.85],[back+.85,w/2+.13]]:[[-w/2-.13,w/2+.13]]) put('foundation',(from+to)/2,.17,-l/2,to-from,.36,.42,tone.stone)
      for(const s of [-1,1]) put('foundation',s*w/2,.17,0,.42,.36,l,tone.stone)
    }else put('foundation',0,.17,0,w+.26,.36,l+.26,tone.stone)
    for(const s of [-1,1]){
      for(const v of [-l/2,l/2]) put('timber',s*w/2,H/2,v,.24,H,.24,tone.wood)
      const u=s*w*.31+door*.4
      if(Math.abs(u-door)>gap/2+.5) screen(u,floor+1.62,l/2+.12,1.35,1.35)
      if(window?.side!==s){
        screen(s*(w/2+.1),floor+1.62,-.3,1.7,1.25,true)
        put('timber',s*(w/2+.05),floor+.86,0,.14,.12,l,tone.wood)
      }
    }
    for(const v of [-1,1]){
      put('timber',0,H-.12,v*l/2,w+.4,.2,.26,tone.beam)
      if(!gap||v<0) put('timber',0,floor+.8,v*(l/2+.03),w,.12,.16,tone.wood)
    }
    // The narrow porch everybody sits on to take their shoes off.
    if(!gap && !floor){
      put('timber',0,.42,l/2+.5,w*.92,.09,.9,tone.wood)
      for(let i=-2;i<=2;i++) put('timber',i*w*.21,.2,l/2+.85,.13,.4,.13,tone.beam)
    }
    const [rw,rl]=turnOf(yaw)[0]?[l+1.7,w+1.5]:[w+1.5,l+1.7]
    if(!ruin) coveredRoof(art,x,d,rw,rl,H,Math.min(rw,rl)*.21,tile?0x71747b:tone.straw,!tile,tone.beam,true)
    else{
      for(let i=-3;i<=3;i++) put('timber',i*w*.15,H+.18,0,.17,.2,l+1.1,tone.beam,0,.06*Math.sin(i*5))
      put('timber',0,H+.42,0,w+.8,.24,.24,tone.beam)
      for(let i=0;i<7;i++) put('timber',(rng()-.5)*w*1.2,.09,l/2+.6+rng()*1.6,.16,.14,1+rng()*1.7,tone.beam,0,0)
    }
    return {at,put,solid,screen}
  }

  // What is left when the roof has come down: stubs of wall to crouch behind.
  function fallen({x,d,w=7,l=6,yaw=0}){
    const {put,solid,at}=frame(x,d,yaw)
    art?.shadow(x,d,w*1.5,w*1.5)
    const stub=(u,v,sw,sl,h)=>{
      solid(u,v,sw,sl,h,h<1.15)
      put('plaster',u,h/2-.05,v,sw,h,sl,tone.wall)
      put('foundation',u,.16,v,sw+.12,.34,sl+.12,tone.stone)
    }
    stub(-w*.34,l/2,w*.32,.34,1.08)
    stub(w*.36,l/2,w*.28,.34,1.5)
    stub(-w/2,0,.34,l*.86,1.02)
    stub(w/2,-l*.12,.34,l*.6,1.72)
    stub(0,-l/2,w*.7,.34,1.12)
    for(const [u,v] of [[-w/2,l/2],[w/2,l/2],[w/2,-l/2]]){
      put('timber',u,1.15,v,.24,2.3,.24,tone.beam)
      solid(u,v,.26,.26,2.3,false,'wood')
    }
    const [cx,cd]=at(w*.05,-l*.08)
    art?.shape('thatch',cx,.2,cd,w*.62,.9,l*.56,0x4d443b,yaw+.35,.16,-.22)
    solid(w*.05,-l*.08,w*.42,l*.34,.72,true)
    for(let i=0;i<13;i++){
      const [u,v]=at((rng()-.5)*w*1.15,(rng()-.5)*l*1.15)
      art?.shape('timber',u,.13+rng()*.35,v,.17,.16,1.2+rng()*2.2,tone.beam,rng()*6,(rng()-.5)*.5)
    }
    return {at,put,solid}
  }

  // A yard wall between two points, on the grid. Low ones are dry stone and
  // can be climbed. Drawn by objectArt.js like every other wall in the game.
  function wall(x1,d1,x2,d2,h=1.45){
    const along=x1===x2,length=along?Math.abs(d2-d1):Math.abs(x2-x1),low=h<=1.12
    place(field,{id:'kit'+(field.things?.size??0),kind:'wall',x:(x1+x2)/2,d:(d1+d2)/2,h,vaultable:low,
      w:along?.42:length,l:along?length:.42,...low?{}:{look:'yard'}})
  }
  function fence(x1,d1,x2,d2,h=1.35){
    const along=x1===x2,length=Math.abs(along?d2-d1:x2-x1)
    const x=(x1+x2)/2,d=(d1+d2)/2
    // Thick enough that no route can slip between two grid points.
    field.block(x,d,along?.3:length,along?length:.3,h,false,'wood')
    if(!art) return
    // Split stems that stand in the ground, a stouter one every two metres,
    // and two rails nailed across them.
    const post=Math.max(1,Math.round(length/2)),count=Math.ceil(length/.155)
    for(let i=0;i<=count;i++){
      // A fire leaves only a stump of some of them.
      const s=length*(i/count-.5),left=(i*.618)%1,tall=(h+(rng()-.5)*.16)*(burnt && left>.74?left-.45:1)
      art.shape('pole',x+(along?0:s),tall/2-.05,d+(along?s:0),.062,tall+.1,.062,burnt?0x4c4038:i%3?0xa98a58:0x937447,rng()*6,(rng()-.5)*.07,(rng()-.5)*.07)
    }
    for(let i=0;i<=post;i++){
      const s=length*(i/post-.5)
      art.shape('pole',x+(along?.07:s),h/2,d+(along?s:.07),.105,h+.14,.105,tone.beam,rng()*6)
    }
    for(const y of [.38,h-.32]) timber(x+(along?.045:0),y,d+(along?0:.045),along?.035:length+.08,.07,along?length+.08:.035,tone.beam)
  }
  function jar(x,d,s=1){
    field.block(x,d,.56*s,.56*s,.8*s,false,'pottery')
    art?.shape('pottery',x,0,d,.68*s,.76*s,.68*s,rng()>.5?0x795137:0x583529)
    art?.shape('lid',x,.73*s,d,.54*s,.13*s,.54*s,0x5a392a)
    art?.shadow(x,d,s,s)
  }
  function tree(x,d,s=1,pine=true){
    field.block(x,d,.45*Math.min(1.4,s),.45*Math.min(1.4,s),4,false,'wood')
    art?.tree(x,d,s,pine)
    art?.shadow(x,d,4*s,4*s)
  }
  function boulder(x,d,w,h,l=w){
    field.block(x,d,w*.8,l*.8,h*.62,h<1.7)
    art?.shape('rock',x,h*.18,d,w,h,l,burnt?0x625c56:0x8c877d,x*3+d)
    art?.shadow(x,d,w*1.7,l*1.7)
  }
  function fire(x,d,size=.7,extra={}){
    const source={x,d,size,...extra}
    art?.fires.push(source)
    return source
  }
  function hearth(x,d){
    field.block(x,d,1.1,1.1,.34)
    for(let i=0;i<9;i++) art?.shape('rock',x+Math.sin(i*.7)*.66,.1,d+Math.cos(i*.7)*.66,.33,.28,.3,0x4c443c,i)
    for(let i=0;i<5;i++) timber(x+.08*Math.sin(i*3),.05+i*.022,d,.089,.086,.86,0x39261c,i*1.3)
    return fire(x,d,.55)
  }
  // Loose burnt timber, only ever scenery.
  function embers(x,d,spread=2.4,count=9){
    for(let i=0;i<count;i++){
      timber(x+(rng()-.5)*spread*2,.08+rng()*.1,d+(rng()-.5)*spread*2,.15,.13,.8+rng()*1.7,0x211c1b,rng()*6,(rng()-.5)*.2)
    }
  }
  return {house,fallen,wall,fence,jar,tree,boulder,fire,hearth,embers,frame,timber,tone,rng}
}
