import {random} from './field.js'
import {districtAt,riverX} from './districts.js'

// Which plants stand where, for the eight-metre cells round the player. Knows
// nothing about drawing, so that tests/plants.mjs can walk every map with it.
//   put(kind, x, d, y, turn, wide, high, colour, light)
export const spans=[2,3,4]
export function planting(index,year){
  const burnt=index===3||index===6,forest=index===4||index===5
  const standing=year?.crop??[1.1,0xffe0a0],blooming=year?.flowers??1
  // Irregular banks of low sedges occupy the gap between the tall meadow
  // and the ruts. Seed each eight-metre section independently of the player
  // and the main meadow, including when crossing a cell at a sprint.
  function verge(put,field,i,j,seed,quality,cellX,cellD,snowed,radius){
    const tile=districtAt(field,{x:i*8+4,d:j*8+4})
    if(!tile) return
    const alongLane=Math.abs(i*8+4-tile.x)===4
    const acrossLane=tile.kind!=='story'&&Math.abs(j*8+4-tile.d)===4
    if(!alongLane&&!acrossLane) return
    const rand=random(seed^0x7ab8e5)
    const count=snowed?3:[12,34,48][quality]
    const side=Math.sign(alongLane?i*8+4-tile.x:j*8+4-tile.d)
    for(let k=0;k<count;k++){
      const t=((alongLane?j:i)+rand())*8
      // Follow the smooth bend used by the ground shader, leaving the
      // smaller washouts free to expose the roots.
      const bend=(.34*Math.sin(t*.205)+.18*Math.sin(t*.431))*(index>=4?1:.37)
      const patch=Math.sin(1.48*t+side*3.82)+.74*Math.sin(t*3.82-side)
      const center=forest&&!snowed&&k%11===0
      const edge=center?rand()*.18:1.84+rand()*1.67-patch*.23
      const offset=bend+side*edge
      const x=alongLane?tile.x+offset:t
      const d=alongLane?t:tile.d+offset
      if(patch<(center?.51:-1.07)||Math.abs(x-riverX)<4.4) continue
      if(Math.abs(x)<5&&Math.abs(d)<4&&!forest) continue
      if(acrossLane&&alongLane&&Math.abs(d-tile.d)<2) continue
      if(!field.open(x,d,.13)||field.clearings?.has(x,d,.3,true)) continue
      const size=.48+.46*rand()+patch*.094
      const width=size*(center?.48:burnt?.42:1)
      const height=burnt?.24:center?.15:.21+.23*(edge-1.48)
      const turn=rand()*6.28
      const dry=rand()+patch*.29>(index===4?.4:.9)
      const green=index===4?0xe2d6b2:0xe4efc8
      const light=.59+.42*rand()
      const dist=(x-cellX*8-4)**2+(d-cellD*8-4)**2
      const reach=height*size<.25*width?11:radius
      if(dist>(reach+6)**2) continue
      put('grass',x,d,-.014,turn,width,height*size,burnt?0x9a8a78:dry?0xffe2b4:green,light)
    }
  }
  return (put,field,cellX,cellD,quality,snowed)=>{
    const bare=(x,d,r)=>!!field.clearings?.has(x,d,r,true)
    const span=spans[quality],radius=span*8
    for(let i=cellX-span;i<=cellX+span;i++) for(let j=cellD-span;j<=cellD+span;j++){
      const seed=Math.imul(73856093,i)^Math.imul(19349663,j)
      const rng=random(seed)
      const detail=random(seed^386194)
      const count=[40,53,64][quality]
      for(let k=0;k<count;k++){
        // Every clump draws its numbers before it is asked whether it may stand
        // there, so that clearing one spot never moves its neighbours.
        const x=(i+rng())*8,d=(j+rng())*8,size=.55+rng(),turn=rng()*6.28,kind=rng(),light=.66+rng()*.65
        const chance=detail(),scale=.78+detail()*.53
        if(snowed&&(chance>.085||kind>.8)) continue
        const tile=districtAt(field,{x,d})
        if(!tile || Math.abs(x-riverX)<4.4 || !field.open(x,d,.12) || bare(x,d,size*.4)) continue
        const u=Math.abs(x-tile.x),v=Math.abs(d-tile.d)
        const road=tile.kind==='story'?u:Math.min(u,v)
        if(road<(snowed?4.2:2.9) || (u<4.8 && d<5 && d>-4 && Math.abs(x)<5)) continue
        const crop=tile.kind==='farm'&&u>6&&u<26&&v>6&&v<25.5
        const height=burnt?.3:crop?standing[0]:tile.kind==='grove'?.95:road<5?.49:.71
        const spread=size*(burnt||snowed?.5:crop?1.09:1.24)
        const strip=Math.cos(x*.8+d*.23)+Math.sin(x*.32-d*.79)
        const green=index===4?0xe2d6b2:index===5?0xd8e8c8:0xe8f4d2
        const straw=index===4?0xffdcaa:0xffe6b8
        const hex=burnt?0x9a8a78:crop?standing[1]:kind+strip*.31>.32?green:straw
        // Include a half-cell diagonal so plants finish fading before the
        // grid moves.
        const dist=(x-cellX*8-4)**2+(d-cellD*8-4)**2
        if(dist>(radius+6)**2) continue
        const high=(snowed?.9:height)*size,y=crop?.17:0
        put('grass',x,d,y,turn,spread,high,hex,light)
        if(burnt||dist>17**2||snowed) continue
        if(quality&&dist<13**2) put('fine',x,d,y,turn,spread,high,hex,light)
        if(crop) continue
        if(quality && strip>-.96){
          // A shorter, wider fringe grows where several tufts overlap.
          const skirt=size*(.89+.37*chance)
          const sx=x+Math.sin(x+d)*.34,sd=d-.31*Math.cos(x-2*d)
          if(!bare(sx,sd,skirt*.4)) put('grass',sx,sd,0,turn,skirt,.246*skirt,hex,light*.84)
        }
        if(chance>(road<5?.57:.22)*(quality?1:.29)*blooming||strip<-.85) continue
        const patch=Math.sin(x*.45+d*.17)+Math.cos(x*.22-d*.61)
        const hue=patch>.58?0xffc435:patch<-.34?0xb59be5:0xfff6d4
        put('flower',x,d,0,turn,scale,scale,hue,1)
      }
    }
    // Share the remaining meadow instances and their contact shadows.
    for(let i=cellX-span;i<=cellX+span;i++) for(let j=cellD-span;j<=cellD+span;j++){
      const seed=Math.imul(73856093,i)^Math.imul(19349663,j)
      verge(put,field,i,j,seed,quality,cellX,cellD,snowed,radius)
    }
  }
}
