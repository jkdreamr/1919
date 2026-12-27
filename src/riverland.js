import {Field,random} from './field.js'
import {covered,shore,thin} from './riverPlaces.js'

// A bend of the Tumen in the snow: reeds on the near bank, fifty metres of
// ice, a low far bank with one lit house and a road.
export function riverland(art){
  const field=new Field(46,98,-12)
  const rng=random(6203)
  field.groundMaterial=(x,d)=>d>shore.south && d<shore.north?'ice':'snow'
  field.thin=thin
  const stand=(x,d,w,l,h=2.05)=>{
    // Thick enough to hide in, and nobody walks straight through it.
    field.block(x,d,w,l,h,false,'grass')
    if(!art) return
    for(let i=0;i<w*l*9;i++){
      const u=x+(rng()-.5)*(w+.3),v=d+(rng()-.5)*(l+.3),k=h/2.05*(.86+.3*rng())
      art.shape('reed',u,0,v,k,k*(.85+.3*rng()),k,[0xffffff,0xe6dcca,0xf4e6cc,0xd2c6b4][i%4],(rng()-.5)*.9)
    }
    // Last year's canes, down among the living.
    for(let i=0;i<w*l*26;i++) art.blade(x+(rng()-.5)*(w+1),d+(rng()-.5)*(l+1),h*(.08+.26*rng()**2),true)
  }
  for(const s of [[-9.4,8.6,3.4,1.5],[-12.8,11.2,2.6,1.6],[-3.2,4.2,1.3,3.6],[3.9,6.6,2.8,1.5],[7.6,10.2,3.2,1.6],[12.4,7.4,3.6,1.8],[-16.6,7.4,3,2],[17.6,10.4,3.4,1.4],[2.8,-3,1.4,3],[-7,.6,2.6,1.2],
    [-9.6,71.8,3.2,1.4],[8.8,72,2.8,1.3],[14.6,73.4,3.4,1.5],[-15.6,73,3,1.4]]) stand(...s)
  if(art){
    // Thin sedge along both waterlines, frozen in where it stood.
    for(let i=0;i<2600;i++){
      const north=i%2,x=(rng()-.5)*70,off=rng()**2*4.2
      art.blade(x,north?shore.north+off-.3:shore.south-off+.3,.16+.5*rng(),true)
    }
    for(let i=0;i<130;i++){
      const north=i%2,x=(rng()-.5)*74,s=.14+rng()**2*.7
      const d=north?shore.north+.2+rng()*1.7:shore.south-.2-rng()*1.7
      if(Math.abs(x)<4.2 && s>.4 || Math.abs(x+5)<2.6 && !north) continue
      art.shape(s>.34?'cobble':'gravel',x,-.05,d,s,s*.7,s*.9,0x8f8c84,rng()*6)
    }
    // Plates that rode up over each other when the river closed.
    for(let i=0;i<54;i++){
      const x=(rng()-.5)*62,d=shore.south+3+rng()*50
      if(thin(x,d)<.75 || covered(d)>.02 || covered(d+1)>.02 || covered(d-1)>.02) continue
      art.shape('box',x,.02,d,.5+rng()*1.1,.09,.4+rng()*.9,0xb9ccd4,rng()*6,(rng()-.3)*.5,(rng()-.5)*.4)
    }
  }
  const trunk=(x,d,s)=>{field.block(x,d,.42*s,.42*s,4,false,'wood');art?.tree(x,d,s,true)}
  for(const [x,d,s] of [[-15,-4,1.3],[-10.6,-7.4,1.5],[9.6,-1.6,1.3],[14.4,-6.6,1.6],[20,1.6,1.4],[-22,3.6,1.5],[27,6,1.3],[-30,-2,1.6],[34,-3,1.5],
    [-20.6,78,1.4],[-9.4,82.6,1.2],[17.6,79.2,1.5],[24.6,84,1.4],[-28,83,1.6],[3.4,92.6,1.3],[13.4,93.4,1.5],[-7,94,1.4],[33,78,1.5]]) trunk(x,d,s)
  // The lit house up on the far bank.
  const wall=(x,d,w,l,h=2.2)=>{field.block(x,d,w,l,h);art?.shape('plaster',x,h/2,d,w,h,l,0x9a8a70)}
  wall(-15,92,5.2,3.2)
  if(art){
    for(const side of [-1,1]) for(let i=0;i<9;i++) art.shape('timber',-15,2.35+.13*i,92+side*(2.3-i*.27),6.2,.12,.42,0x6f5c40,0,side*.46)
    for(const x of [-16.9,-15,-13.1]) art.shape('timber',x,1.1,90.37,.12,2.2,.08,0x4a3527)
    art.shape('box',-14.1,1.02,90.36,.86,1.5,.03,0xffc46e)
    art.glow(-14.1,1.2,90.1,2.6,0xffa64e,.75)
    art.glow(-14.1,.15,88.6,4.2,0xff9a45,.22)
    art.steam?.push({x:-17,d:92,y:3.3})
  }
  return field
}
