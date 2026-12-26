import {sculpt} from './animalMesh.js'
import {fur} from './animalCoat.js'
import {random} from './field.js'

// Jindo proportions, dense double coat, pale counters and a curled brush.
export function jindo(pattern,detailed){
  const {loft,detail,patch,finish}=sculpt(detailed)
  const rng=random(1117)
  const [coat,back,mask,ivory]=[
    [0xdd924d,0xb36b36,0xc47d40,0xffeacd],
    [0xfff5e1,0xe4d8be,0xe7dbc2,0xfffbef],
    [0x534539,0x302f2c,0xb7743a,0xf0d7b4]
  ][pattern]
  const mouth=0x332429
  // Small groups of longer guard hairs break the silhouette around the
  // ruff, breeches and brush. Attach both ends to the skin below them.
  function fringe(rings,from,to,direction,tint,bone){
    if(!detailed) return
    for(let j=from;j!==to;j+=direction){
      for(let i=0;i<32;i++){
        const angle=(i+rng())*Math.PI/16
        const size=.021+rng()*.049
        const length=.7+rng()*.55
        const twist=(rng()-.5)*.18
        const u0=rng()*.8,v0=rng()*.8
        const shade=.89+rng()*.29
        patch(1,1,fur,(u,v)=>{
          const a=angle+size*(u-.5)*(1-.96*v)+twist*v
          const top=Math.cos(a),side=Math.sin(a)
          const [y,z,w,h,l,x=0,skin=bone]=rings[j+direction*v]
          const scale=v?1+.08*length:.94
          return [x+w*side*scale,y+top*h*scale,z+top*l*scale,
            tint(j+direction*v,top),skin,shade,u0+u*.04,v0+v*.2]
        })
      }
    }
  }
  const torso=[
    [408,-311,1,1,0],[417,-300,53,65,4],[426,-265,89,94,7],
    [432,-213,100,109,2],[432,-152,95,102,0],[427,-99,91,102,0],
    [418,-56,95,109,0],[411,12,111,119,0],[405,80,121,133,0],
    [406,134,120,139,-6],[419,193,110,141,-25],[436,230,103,135,-52,0,[0,1,.12]],
    [458,251,101,123,-77,0,[0,1,.29]],[490,266,99,107,-92,0,[0,1,.53]],
    [552,276,93,69,-98,0,[0,1,.84]],[589,288,89,59,-93,0,1],
    [618,302,92,61,-84,0,[1,2,.5]],[638,324,100,74,-58,0,2],
    [646,352,106,84,-35,0,2],[649,383,96,83,-13,0,2],
    [645,409,80,73,2,0,2],[635,427,67,57,2,0,2],
    [623,447,61,46,0,0,2],[618,475,54,40,0,0,2],
    [617,498,48,36,0,0,2],[616,514,41,29,0,0,2],
    [619,525,24,21,0,0,2],[619,531,1,1,0,0,2]
  ]
  function colour(j,top,side=0){
    if(j>=21) return top>.37?mask:ivory
    if(j>=17){
      if(top<-.31+(j-17)*.13) return ivory
      if(j>=19 && top<.49) return mask
      if(j>=19 && top<.84) return back
    }
    if(top<-.61+(j>10?.2:0)+.06*Math.cos(side*24)) return ivory
    return top>.41+.09*Math.sin(j*2)?back:coat
  }
  loft(torso,colour,fur,0,28)
  fringe(torso,17,11,-1,colour,0)
  // The lip line turns up towards the cheeks, below the whisker pads.
  loft([[597,394,44,7,0],[596,425,61,5,0],[594,456,55,5,0],[591,496,46,6,0],
    [591,514,30,5,0],[591,520,4,1,0]],mouth,undefined,2)
  loft([[592,381,53,22,0],[582,420,51,16,0],[580,456,45,12,0],[580,495,37,11,0],
    [585,511,25,7,0],[587,516,1,1,0]],ivory,fur,2)
  loft([[632,499,31,18,0],[632,517,39,23,0],[631,531,35,20,0],
    [631,539,25,15,0],[630,542,1,1,0]],(j,top)=>top>.5?0x443b36:0x1c1716,undefined,2)

  for(const s of [-1,1]){
    const ear=s===-1?8:9
    loft([[674,340,38,0,-37,s*54,2],[695,339,43,0,-39,s*62,[2,ear,.3]],
      [721,343,41,0,-32,s*68,ear],[751,347,31,0,-22,s*75,ear],
      [782,350,17,0,-13,s*82,ear],[798,356,8,0,-6,s*85,ear],
      [803,358,1,0,-1,s*85,ear]],
      (j,top)=>top<-.4 && j<5?ivory:back,fur,2,14)
    loft([[707,371,6,0,-3,s*67],[720,369,30,0,-9,s*69],[744,367,23,0,-6,s*74],
      [777,364,9,0,-4,s*81],[791,362,1,0,-1,s*84]],
      (j,top)=>j===1&&top<-.53?0x664539:0xb67e60,fur,ear,10)
    // Almond eyelid rim and dark iris, with pale fur above the orbit.
    detail(s*55,662,424,21,10,9,0x261c1b,2,s*.68,s*.21)
    if(detailed){
      detail(s*57,664,428,12,8,7,0x894b22,2,s*.68)
      detail(s*59,664,430,7,7,6,0x100d0d,2,s*.68)
      detail(s*60,667,435,2.4,2.4,2.6,0xffffff,2)
      detail(s*23,634,537,9,5,3,0x090808,2,s*.46,s*-.36)
      for(let k=0;k<4;k++){
        detail(s*(50-k*2),607+(k%2)*7,478+k*8,2,1.7,2,0x665147,2)
      }
    }

    // Separate forearm and calf profiles. The broad thigh sweeps forward
    // to the stifle and back to the hock before the metatarsus.
    for(const fore of [false,true]){
      const foot=(fore?4:6)+(s>0?1:0)
      const ankle=fore?198:-264
      const x=s*78
      const rings=fore?[
        [40,207,26,0,-27,x,foot],[68,197,23,0,-25,x,foot],
        [92,194,22,0,-27,x,foot],[128,190,20,0,-22,x,[0,foot,.86]],
        [202,182,24,0,-30,x,[0,foot,.69]],[267,163,31,0,-41,x,[0,foot,.5]],
        [295,158,37,0,-47,x,[0,foot,.42]],[336,174,45,0,-64,x,[0,foot,.31]],
        [385,192,51,0,-83,s*73,[0,foot,.18]],[440,182,49,0,-79,s*67],
        [493,165,32,0,-62,s*57],[515,149,1,0,-1,s*56]
      ]:[
        [40,-261,23,0,-24,x,foot],[89,-275,19,0,-21,x,foot],
        [132,-285,20,0,-25,x,[0,foot,.9]],[157,-287,23,0,-31,x,[0,foot,.83]],
        [186,-267,23,0,-35,x,[0,foot,.74]],[226,-237,33,0,-52,x,[0,foot,.65]],
        [277,-206,43,0,-66,x,[0,foot,.54]],[313,-193,54,0,-84,x,[0,foot,.42]],
        [366,-202,60,0,-95,s*73,[0,foot,.26]],[418,-215,59,0,-90,s*70,[0,foot,.09]],
        [462,-220,50,0,-76,s*63],[504,-211,31,0,-51,s*59],[522,-205,1,0,-1,s*58]
      ]
      const legTint=(j,top)=>j<5 || top>.74?ivory:j<=8?mask:coat
      loft(rings,legTint,fur,0,14)
      if(!fore) fringe(rings,9,6,-1,legTint,0)
      loft([[3,ankle+20,25,0,-35,x],[11,ankle+18,34,0,-43,x],
        [26,ankle+15,36,0,-45,x],[42,ankle+9,30,0,-37,x],
        [55,ankle+4,24,0,-24,x],[64,ankle,13,0,-13,x]],ivory,fur,foot)
      if(detailed) for(const toe of [-1,0,1]){
        const tx=x+toe*21,z=ankle+48-toe*toe*8
        detail(tx,17,z,14,16,25,0xe5cfae,foot)
        detail(tx,10,z+23,5,5,9,0x684f39,foot)
      }
    }
  }
  const brush=[[460,-253,31,-29,-31,0,0],[495,-295,39,-32,-38,0,[0,3,.28]],
    [543,-333,46,-23,-44,2,[0,3,.65]],[599,-348,52,0,-55,6],
    [654,-335,60,27,-54,11],[693,-302,67,51,-39,17],
    [711,-255,71,68,-7,24],[703,-209,70,60,27,29],
    [671,-163,62,38,48,34],[630,-141,46,16,45,40],
    [586,-131,27,6,26,43],[553,-127,1,0,1,45]]
  const brushTint=(j,top)=>j<7 && top<.59?coat:ivory
  loft(brush,brushTint,fur,3,16)
  fringe(brush,2,10,1,brushTint,3)
  return finish()
}
