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
  // Barley is drilled, two lines to a bed. The beds are where districts.js and
  // the farmyard (field.drills) put them.
  function rows(put,field,cellX,cellD,quality,bare,radius){
    const px=cellX*8+4,pd=cellD*8+4,step=[.5,.32,.23][quality]
    const line=(x,d0,d1,key,lift)=>{
      if(Math.abs(x-px)>radius+6) return
      const from=Math.max(d0,Math.floor((pd-radius-6)/step)*step),to=Math.min(d1,pd+radius+6)
      for(let n=Math.ceil(from/step);n*step<to;n++){
        const rng=random(Math.imul(n,83492791)^Math.imul(key,2654435))
        const u=x+rng()*.1-.05,d=n*step+rng()*.16-.08,size=.72+rng()*.55,turn=rng()*6.28,light=.62+rng()*.5,thin=rng()
        // Farther off, every other plant stands for two.
        const range=(u-px)**2+(d-pd)**2,far=range>15**2
        if(range>(radius+6)**2 || far && n&1 || thin<.05 || bare(u,d,.1) || !field.open(u,d,.05)) continue
        // A tall crop stands closer than a young one.
        put('grass',u,d,lift,turn,(standing[0]<.5?.5:.8)*size*(far?1.6:1),standing[0]*size*1.25,standing[1],light)
      }
    }
    for(const [i,[x,from,to,lift]] of (field.drills??[]).entries()) line(x,from,to,i+7,lift)
    for(const tile of field.districts?.values()??[]) if(tile.kind==='farm' && Math.abs(tile.x-px)<radius+34 && Math.abs(tile.d-pd)<radius+34){
      for(const s of [-1,1]) for(const t of [-1,1]) for(let row=-5;row<=5;row++) for(const side of [-1,1])
        line(tile.x+s*16+row*1.85+side*.4,tile.d+t*16-9.2,tile.d+t*16+9.2,tile.key*97+row*4+side+s*31+t*57,.14)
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
        if(crop&&!burnt) continue
        const height=burnt?.3:tile.kind==='grove'?.95:road<5?.49:.71
        const spread=size*(burnt||snowed?.5:1.24)
        const strip=Math.cos(x*.8+d*.23)+Math.sin(x*.32-d*.79)
        const green=index===4?0xe2d6b2:index===5?0xd8e8c8:0xe8f4d2
        const straw=index===4?0xffdcaa:0xffe6b8
        const hex=burnt?0x9a8a78:kind+strip*.31>.32?green:straw
        // Include a half-cell diagonal so plants finish fading before the
        // grid moves.
        const dist=(x-cellX*8-4)**2+(d-cellD*8-4)**2
        if(dist>(radius+6)**2) continue
        const high=(snowed?.9:height)*size,y=0
        put('grass',x,d,y,turn,spread,high,hex,light)
        if(burnt||dist>17**2||snowed) continue
        if(quality&&dist<13**2) put('fine',x,d,y,turn,spread,high,hex,light)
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
    if(!burnt&&!snowed) rows(put,field,cellX,cellD,quality,bare,radius)
    // Share the remaining meadow instances and their contact shadows.
    for(let i=cellX-span;i<=cellX+span;i++) for(let j=cellD-span;j<=cellD+span;j++){
      const seed=Math.imul(73856093,i)^Math.imul(19349663,j)
      verge(put,field,i,j,seed,quality,cellX,cellD,snowed,radius)
    }
  }
}
