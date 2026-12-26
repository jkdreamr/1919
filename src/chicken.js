import {sculpt} from './animalMesh.js'
import {flight,hackle,plumage} from './animalCoat.js'

// Chest, saddle, hackles, mantle, primaries, tail and leg feathers.
const patterns=[
  [0xe4b175,0xac6535,0x984623,0xc78041,0x62382b,0x333638,0xdca462],
  [0xfff3d8,0xe3c8a2,0xffdfad,0xf3e4ca,0x978374,0x393e40,0xf7ebdb],
  [0x9a5134,0x753520,0xd78b41,0xa35229,0x432c27,0x273536,0x9c5234],
  [0x443630,0xce661e,0xfaa73f,0x8e351b,0x273941,0x203e3c,0x433b33]
]

export function chicken(pattern,detailed){
  const {loft,detail,patch,finish}=sculpt(detailed)
  const cock=pattern===3
  const [breast,saddle,mane,wing,primary,tail,leg]=patterns[pattern]
  const face=0xc33924
  // The back folds into the nape. The breast flows into the throat.
  loft([
    [284,-191,1,1,0],[271,-171,44,49,-6],[249,-137,73,82,-9],
    [237,-91,96,100,-8],[232,-39,109,108,-8],[232,16,111,110,-10],
    [242,63,105,106,-22],[260,103,94,96,-45,0,[0,1,.06]],
    [283,127,82,84,-64,0,[0,1,.18]],[315,140,72,62,-77,0,[0,1,.37]],
    [350,145,62,37,-69,0,[0,1,.68]],[378,147,52,19,-55,0,1],
    [400,153,44,7,-46,0,[1,2,.4]],[417,162,43,0,-50,0,2],
    [436,166,42,0,-49,0,2],[450,165,37,0,-43,0,2],
    [461,164,26,0,-31,0,2],[466,165,13,0,-14,0,2],[467,166,1,0,-1,0,2]
  ],(j,top)=>{
    if(j>=13 && top<-.36) return face
    if(j>=10) return mane
    return top>.27?saddle:breast
  },plumage,0,24)

  // Tapered hackles with a split edge over the shoulder.
  const locks=detailed?28:14
  patch(locks*2,4,hackle,(u,v,j)=>{
    const angle=(u-.5)*Math.PI*2
    const edge=j===4?Math.cos(u*locks*2*Math.PI):0
    const top=Math.cos(angle)
    const r=[43,49,60,75,85][j]+edge*2.2
    const y=[428,401,370,329,293][j]+top*v*40+edge*6+Math.sin(18*angle)*v*5
    const z=[161,153,146,139,126][j]-top*(r+4+top*1.5)
    const weight=[2,[1,2,.45],1,[0,1,.62],[0,1,.29]][j]
    return [r*Math.sin(angle),y,z,j===4?breast:mane,weight,1.1,u,v]
  },true)

  // Rounded undertail coverts beneath the open fan of rectrices.
  loft([[343,-244,1,1,0],[332,-233,19,16,-11],[312,-208,37,29,-18],
    [294,-179,55,44,-20],[275,-150,64,49,-22],[257,-118,43,40,-12]],
    j=>j<3?tail:saddle,plumage,3)
  // The cock has longer sickles, arching over the shorter tail feathers.
  const count=detailed?6:4
  for(let k=-count;k<=count;k++){
    const spread=k/count,outer=Math.abs(spread)
    const sickle=cock && outer<.48
    const reach=(sickle?288-outer*123:190-67*outer)+Math.sin(k*23)*10
    const rise=(cock?188:141)-outer*97+9*Math.cos(k*2.2)
    patch(detailed?4:2,detailed?(sickle?12:7):5,flight,(u,v)=>{
      const a=u*2-1
      const w=(sickle?21:25)*(.1+Math.sin(Math.PI*v**1.27)**.33)
      const arc=sickle?Math.sin(v*2.55):v*(1.3-.3*v)
      const x=spread*(26+35*v)+a*w*(1-outer*.86)+Math.sin(k*3.5)*v*8
      const y=266+rise*arc+v*26-outer*16-a*w*spread+5*(1-a*a)-a*a*6
      const z=-108-reach*v+Math.abs(a)*8-a*w*spread*.47
      const sheen=1.34+.38*Math.sin(k*2+v*4)-Math.abs(a)*.28
      return [x,y,z,v<.2?saddle:tail,3,sheen]
    })
  }
  // Serrated blade and flexible wattles.
  const comb=[[122,7],[124,19],[133,16],[142,20],[145,31],[147,32],[151,20],
    [160,39],[162,38],[165,21],[174,36],[176,35],[178,17],[187,27],[190,25],
    [191,13],[198,16],[203,2]]
  loft(comb.map(([z,h])=>{
    const base=450-.011*(z-164)**2
    const height=h*(cock?1.72:1)
    return [base+height*.5,z,h<5?1:5,height*.54,0,Math.sin(z*.14)*h*.084]
  }),(j,top)=>top>.4?0xfc4c34:0xaa211c,undefined,2,8)
  // Hooked bill with a separate lower mandible and recessed gape.
  loft([[426,194,18,15,0],[427,210,18,13,0],[425,224,13,9,2],
    [420,238,7,6,3],[413,246,3,3,2],[408,248,1,1,1]],
    j=>j<2?0x94602e:j===5?0x4b3524:0xe4ae60,undefined,2)
  loft([[414,198,14,8,0],[412,213,14,6,0],[413,228,8,4,0],[412,241,1,1,0]],
    (j,top)=>top>.48?0x35211e:0xc08945,undefined,2,8)

  for(const s of [-1,1]){
    const yaw=s*1.19
    const foot=s<0?4:5,fold=s<0?6:7
    detail(s*35,432,186,24,17,5,face,2,yaw)
    detail(s*39,436,184,8,8,4,0x511f13,2,yaw)
    const wattle=cock?41:19
    loft([[404-wattle,211,1,0,-1,s*14],[410-wattle,212,7,0,-11,s*14],
      [420-wattle,213,9,0,-14,s*12],[410,211,7,0,-11,s*9],[419,205,1,0,-1,s*8]],
      (j,top)=>top>0?0x98251a:0xe13e31,undefined,2,8)
    if(detailed){
      detail(s*41,436,185,6.6,6.5,3.4,0xef9831,2,yaw)
      detail(s*43,436,186,4.6,4.6,3,0x130d0b,2,yaw)
      detail(s*45,438,188,1.6,1.6,1.5,0xffffff,2)
      detail(s*15,431,216,5,1.9,1.8,0x493021,2,yaw)
      detail(s*41,418,164,8,10,3,0xcc8360,2,yaw)
    }

    // Folded wing. Overlapping secondary feathers beneath two shorter
    // rows of coverts follow the bulge of the rib cage.
    const rows=detailed?3:2
    for(let row=0;row<rows;row++){
      const feathers=detailed?8:6
      for(let i=0;i<feathers;i++){
        const f=i/(feathers-1)
        patch(detailed?4:2,detailed?6:4,flight,(u,v)=>{
          const a=u*2-1
          const radius=(detailed?22:27)*(.23+Math.sin(Math.PI*v**1.35)**.4)
          const start=77+row*18-105*(f-.58)**2
          const z=start-(227+44*f-row*45)*v+9*a*a+7*Math.sin(i*4.4)+a*12
          const y=181+125*f+v*(48-35*f)-14*Math.sin(v*Math.PI)+a*radius
          const depth=1-((y-242)/111)**2-((z+13)/209)**2
          const tuck=44*(1-v)**3+36*Math.max(0,f-.7)*f
          const x=113*Math.sqrt(Math.max(.045,depth))+row*6+11+f*4-4*a*a-tuck
          const shade=.96+.46*v-.31*a*a+.19*Math.sin(i*5+row)
          const tint=row===0?primary:row===1?wing:f>.52?saddle:wing
          return [s*x,y,z,tint,fold,shade]
        })
      }
    }
    // Feathered thighs narrow into the hock, then the bare scaled shank.
    loft([[94,-31,10,0,-11,s*43,foot],[109,-23,25,0,-23,s*46,[0,foot,.78]],
      [139,-11,38,0,-49,s*48,[0,foot,.55]],[176,2,47,0,-61,s*46,[0,foot,.26]],
      [224,4,36,0,-55,s*40],[241,4,1,0,-1,s*40]],leg,plumage)
    const ankle=s*43
    loft([[6,1,9,0,-10,ankle],[16,0,10,0,-12,ankle],[26,-4,7,0,-8,ankle],
      [83,-28,7,0,-8,ankle],[95,-32,10,0,-10,ankle],[113,-28,8,0,-9,ankle]],
      (j,top)=>top<0?0xdea454:0xb27636,undefined,foot,8)
    for(const toe of [-1,0,1,2]){
      if(!detailed && toe!==0) continue
      const dx=toe===2?-s*12:toe*35
      const dz=toe===2?-39:toe?50:75
      loft([0,.24,.59,.84,1].map((v,j)=>{
        const r=[7,5.8,4.7,3.5,.6][j]
        return [[12,9,6,6,2][j],dz*v,r,r,0,ankle+dx*v]
      }),j=>j>2?0x76593d:0xc79450,undefined,foot,6)
    }
  }
  return finish()
}
