import {random} from './field.js'

export const spacing=64
export const radius=8
export const halfSize=(radius+.5)*spacing
export const riverX=96
export const districtKey=(i,j)=>j*32+i
export function districtAt(field,p){
  return field.districts?.get(districtKey(Math.round(p.x/spacing),Math.round((p.d-32)/spacing)))
}

// Roads meet at district centres. The central lane holds the scripted scenes.
function plan(index,i,j,rng){
  if(!i&&!j) return ['story',['Han Village','Procession','', 'Han Village','Base Camp','Mountain Pass','Settlement'][index]]
  if(i===-1&&!j) return ['market','West Market']
  if(i===1&&!j) return ['farm','Riverside Fields']
  if(!i&&j===2) return ['office','District Office']
  if(i===-5&&j===5) return ['temple','Pine Temple']
  if(i===5&&j===4) return ['market','East Market']
  if(i===-5&&j===-4) return ['farm','Barley Flats']
  if(i===5&&j===-5) return ['camp','South Camp']
  if(i===-2&&j===-2) return ['village','Potters’ Row']
  if(i===2&&j===-1) return ['temple','River Shrine']
  if(i===-4&&j===1) return ['office','County Hall']
  if(i===4&&j===-3) return ['office','Postal Bureau']
  if(Math.abs(i)<3 && Math.abs(j)<3 && i!==0 && index<4){
    return [rng()<.72?'village':'market']
  }
  const wooded=index===4||index===5||index===6
  const n=rng()
  if(n<(wooded?.54:.25)) return ['grove']
  if(n<.68) return ['farm']
  if(n<.8) return [wooded?'camp':'market']
  return ['village']
}

// Shared street architecture. The rounded eave follows hipRoof's corner
// profile. The fascia and rafter ends sit below the outer course.
export function coveredRoof(art,x,d,w,l,y,rise,color,straw,beam,rafters=false){
  if(!art) return
  art.shape(straw?'thatch':'tile',x,y,d,w,rise,l,color)
  const lip=rise*(straw?.18:.095)
  art.shape('timber',x,y-lip+.035,d,w-.44,.11,l-.44,beam)
  if(straw) art.shape('pole',x,y+rise-.025,d,.31,w*.437,.29,0xc39961,0,0,Math.PI/2)
  for(const side of [-1,1]){
    for(const along of [true,false]){
      const span=along?l:w,run=along?w:l
      const yaw=along?Math.PI/2:0
      function edge(t,height,inset,width,h,depth,tint,roll=0){
        const n=side*(run/2-inset)
        art.shape('timber',x+(along?n:t),height,d+(along?t:n),width,h,depth,tint,yaw,0,roll)
      }
      // Along the main street, keep the detailed outer edge on the side
      // facing the road. District façades face the east-west cross streets.
      const street=Math.abs(x)>2 && Math.abs(x)<21 && Math.abs(d-32)<66
      const towardRoad=d>Math.round((d-32)/64)*64+32?-1:1
      const facing=street ? along && side===-Math.sign(x) : !along && side===(x===0?1:towardRoad)
      if(span>5 && span<12.5 && facing){
        const outward=along?side*Math.PI/2:side===1?Math.PI:0
        const z=side*run/2
        art.shape(straw?'stalk':'pan',x+(along?z:0),y,d+(along?0:z),span,rise,.19,color,outward)
      }
      const height=y-lip-.035
      const lift=(straw?.056:.225)*rise
      edge(0,height,.164,.62*span,.115,.104,beam)
      for(const k of [-1,1]){
        const angle=Math.atan2(lift*.7,span*.19)
        edge(k*span*.405,height+.42*lift,.164,.198*span,.115,.104,beam,k*angle)
      }
      if(!rafters) continue
      const n=Math.floor(span/.425)
      for(let i=1;i<n;i++){
        const u=2*i/n-1
        const length=Math.min(.94,run*.24)
        edge(u*span/2,height+lift*u**4+.007,length*.5-.017,.092,.093,length,0xb48458)
      }
    }
  }
}

// A single cloth over a braced frame. Axis is the long side of the
// counter. Side chooses which edge gets the hanging hem.
export function marketStand(art,x,d,w,l,cloth,ruined,side,along=false){
  if(!art) return
  const beam=ruined?0x372c24:0x754c30
  const pine=ruined?0x645048:0xb88959
  const part=(shape,u,y,z,width,h,depth,color,roll=0,pitch=0)=>{
    const yaw=along?Math.PI/2:0
    art.shape(shape,x+(along?z:u),y,d+(along?u:z),width,h,depth,color,yaw,pitch,roll)
  }
  const post=w/2-.18,run=l*.5-.135
  for(const k of [-1,1]){
    part('timber',0,.706,k*run,w,.139,.098,beam)
    part('timber',k*post,.426,0,.106,.117,l,beam)
    for(const end of [-1,1]){
      const y=end===side?2.374:2.539
      part('timber',k*post,y/2,end*run,.101,y,.098,beam,k*.009)
      part('timber',k*(post-.172),y-.181,end*run,.536,.074,.064,pine,k*.82)
    }
  }
  const boards=Math.round(l/.294)
  for(let j=0;j<boards;j++){
    part('timber',0,.812,l*((j+.5)/boards-.5),w,.098,l/boards-.006,j%2?pine:ruined?beam:0x99704a)
  }
  if(ruined){
    if(along){
      for(const k of [-1,1]){
        part('timber',k*1.176,1.194,-.65,1.104,.087,.092,beam,.584*k)
        part('timber',k*.792,1.259,.68,2.071,.069,.066,beam,-.368*k)
      }
      if(d===36){
        // Eun-ji's cracked slate carries the completed lesson on the return.
        const tilt=.37
        art.shape('timber',x-.237,.971,d+.086,.998,.462,.048,0x674335,-Math.PI/2,tilt-Math.PI/2)
        art.shape('slate',x-.248,.999,d+.086,.917,.402,1,0xfff6e4,-Math.PI/2,tilt-Math.PI/2)
        part('timber',.086,.945,-.076,.804,.167,.129,beam)
        for(let j=0;j<3;j++) part('pole',-.569+j*.094,.879,-.519+.133*Math.sin(j),.019,.096,.019,0xd6cab2,0,Math.PI/2)
      }
    }
    return
  }
  const paper=along&&d===42
  const depth=l+.91
  for(const k of [-1,1]){
    part('timber',0,k===side?2.345:2.573,k*(depth*.5-.13),w+.44,.078,.086,beam)
    const length=Math.hypot(depth-.173,.24)
    const slope=side*Math.atan2(.24,depth-.231)
    if(along) art.shape('timber',x,2.451,d+k*post,length,.064,.067,beam,0,0,-slope)
    else art.shape('timber',x+k*post,2.451,d,.067,.064,length,beam,0,-slope)
    for(const end of [-1,1]){
      part('pole',k*post,end===side?2.29:2.51,end*run,.128,.073,.128,0xb79766)
    }
  }
  const yaw=along?side*Math.PI/2:side===1?Math.PI:0
  art.shape(paper?'shortAwning':'awning',x,2.43,d,w+.48,.59,depth,cloth,yaw)
  if(paper){
    // The short end of the roof is secured to a second spar over the counter.
    part('timber',1.176,2.445,.321,2.006,.062,.069,beam)
    part('timber',.224,2.543,-.607,.063,.077,1.886,beam,0,.088)
  }
  // The decoration uses its own seed, independent of district planning.
  const rng=random(Math.floor(x*1649+d*8209))
  const chalk=along&&d===36
  const catchOfDay=!along&&rng()<.37
  const grain=along&&d===51
  const n=Math.min(5,Math.floor(w/.83))
  const palette=[0xc36829,0xe8ae59,0xb94a2e,0xafad55,0x829048]
  const start=Math.floor(rng()*palette.length)
  function shade(u,z,width,depth){
    art.shape('shade',x+(along?z:u),.865,d+(along?u:z),along?depth:width,along?width:depth,1,0xf8f8f8,0,-Math.PI/2)
  }
  function stack(u,z,count){
    for(let j=0;j<count;j++){
      const y=.89+j*.062
      part('box',u,y,z,.593,.061,.421,j%2?0xdfceac:0xede4ce)
      part('box',u,y+.032,z,.603,.006,.424,j%2?0x634436:0x414d51)
      for(let k=-2;k<=2;k++) part('box',u+k*.107,y,z-side*.217,.012,.07,.023,0xa69271)
    }
    shade(u,z,.99,.78)
  }
  if(chalk){
    // The red-awning stationer sells slates and chalk beside the produce.
    const u=.086,z=.436
    stack(u-.647,.271,4)
    stack(u+.577,.519,2)
    part('timber',u,.891,z,.528,.061,.379,beam)
    for(const k of [-1,1]){
      part('timber',u+k*.253,.937,z,.018,.084,.384,pine)
      part('timber',u,.934,z+.18*k,.51,.096,.02,pine)
    }
    for(let j=-5;j<=5;j++){
      part('pole',u+j*.041,.941,z,.034,.279,.034,j%2?0xe2e2d5:0xfff7e3,0,Math.PI/2)
    }
    // Blackboard, two pieces of chalk and loose brushes.
    part('timber',u,.883,-.237,1.018,.041,.691,0xaf8559)
    art.shape('slate',x-.237,.905,d+u,.952,.633,1,0xe1dccd,-Math.PI/2,-Math.PI/2)
    part('pole',u-.282,.918,-.423,.023,.148,.023,0xfbf1e4,Math.PI/2)
    part('pole',u-.174,.918,-.351,.023,.112,.023,0xfbf1e4,0,Math.PI/2)
    part('pottery',.831,.861,.014,.191,.229,.191,0x694837)
    for(let j=-2;j<=2;j++){
      part('pole',.827+j*.038,1.197,.017,.013,.351,.013,0xd49c5b,-j*.157)
      part('cone',.827+j*.073,1.39,.017,.026,.063,.023,0x39312b,-j*.157)
    }
    shade(u,z,.912,.708)
  }else if(paper){
    stack(-.95,-.332,4)
    stack(-1.37,.224,2)
    for(let j=-2;j<=2;j++) part('pole',-.67,.982,j*.092,.086,.657,.086,0xd1b98f,1.57)
    for(const k of [-1,1]) part('timber',-.67,.906,k*.181,.564,.086,.064,pine)
  }
  for(let i=0;i<n;i++){
    if((chalk&&(i===1||i===2))||(paper&&i<2)) continue
    const u=((i+.5)/n-.5)*w
    const z=side*(.103+rng()*.128+(paper?.24:0))
    const color=palette[(start+i)%palette.length]
    const r=.723+rng()*.076
    const height=.166+rng()*.067
    part('basket',u,.861,z,r,height,r,i%2?0xb28651:0xb98651)
    shade(u,z,r*1.3,r*1.3)
    if(grain||(i===3&&!along)||(catchOfDay&&i===2)){
      const dry=[0xc3924e,0xe7ca81,0xf7e2bb,0x8c482c]
      part('rice',u,.86+height*.97,z,r*.887,.172,r*.887,dry[i%4])
      part('timber',u+.077,1.109,z,.099,.029,.297,0xb9854b,-.188)
    }else{
      const size=.139+rng()*.028
      for(let j=0;j<12;j++){
        const angle=j*2.4,rad=Math.sqrt(j)*.076
        const y=.887+height-.12*rad-.86*rad*rad
        const width=size*(.9+rng()*.173)
        part('fruit',u+Math.cos(angle)*rad,y,z+Math.sin(angle)*rad,width,width*(.76+rng()*.391),width,j%3?color:color+0x0d0502,angle*.031)
      }
    }
    if(i%2===0&&!paper){
      const h=.33+rng()*.198
      part('pottery',u+.097,.862,-side*.41,.332,h,.332,i===0?0x76503a:0x9f724b)
      if(along) part('lid',u+.097,.854+h,-side*.41,.269,.053,.269,0x543125)
    }
  }
  if(catchOfDay||paper){
    // Dried pollock hangs near one end, clear of the trader.
    const z=paper?side*.377:-side*(run-.088)
    part('pole',0,2.239,z,.037,w-.315,.037,pine,Math.PI/2)
    for(const k of [-1,1]) part('pole',k*(post-.039),2.39,z,.015,.316,.015,0xc9a877)
    for(let i=0;i<6;i++){
      const u=(paper?-1.47:.523)+i*.154,drop=.13+rng()*.142
      const h=.491+rng()*.17
      part('pole',u,2.223-drop*.5,z,.01,drop+.068,.01,0xb69b64)
      part('fish',u,2.239-drop-h,z,.13,h,.085,0xf2d4a5,rng()*.069-.034)
    }
  }
  // A low shelf for the reserve stock.
  part('timber',0,.464,-side*run*.581,w-.514,.051,l*.361,beam)
  for(let i=-1;i<=1;i++){
    const u=i*.663
    const height=.197+.037*i
    part('basket',u,.491,-side*run*.583,.599,height,.504,0xb88958)
  }
}

// Small household scenes just under the cantilevered eaves. Offsets along the
// front and outward work for village lanes as well as the main north road.
export function doorstep(art,x,d,side,along,variant,deck,paint){
  const yaw=along?Math.PI/2:0
  const shape=(type,u,y,z,w,h,l,color,roll=0)=>{
    art.shape(type,x+(along?side*z:u),y,d+(along?u:side*z),w,h,l,color,yaw,0,roll)
  }
  const wood=0x805435
  if(variant===0){
    // Hanging bamboo sieves on individual pegs.
    for(let j=0;j<3;j++){
      const size=.57-.097*j
      const u=(j-1)*.485
      const y=1.773-.27*j
      const normal=along?side:-side
      art.shape('basket',x+(along?side*.108:u),y,d+(along?u:side*.108),size,.093,size,
        j%2?0x93613c:0xd4a669,yaw,normal*1.571)
      shape('timber',u,y+.346*size,.158,.038,.044,.273,wood)
    }
    shape('timber',0,1.026,.161,1.621,.069,.341,paint)
    for(const sign of [-1,1]) shape('timber',sign*.584,.921,.179,.09,.193,.273,wood)
  }else if(variant===1){
    // Reed blind on a bamboo spindle, hem and two independent draw cords.
    shape('mat',0,1.963,.154,1.605,.869,.01,0xc5a374)
    shape('pole',0,1.529,.167,.097,1.73,.097,wood,Math.PI/2)
    for(const sign of [-1,1]) shape('pole',sign*.539,1.967,.181,.016,.919,.016,0x5d3925)
    shape('pole',.783,1.82,.154,.012,1.53,.012,0xb39161)
    shape('fruit',.783,1.053,.154,.044,.093,.044,wood)
  }else if(variant===2){
    // Wooden wash tub, iron hoops and a short paddle across the rim.
    shape('pole',0,deck+.172,.302,.545,.349,.544,0xa17850)
    for(const y of [.059,.274,.343]) shape('pole',0,deck+y,.302,.56,.031,.56,0x47382f)
    shape('pole',0,deck+.366,.302,.474,.009,.474,0x576263)
    shape('timber',.078,deck+.391,.217,.742,.039,.104,0xa77d52)
    shape('quilt',-.537,deck+.089,.251,.4,.139,.38,0xa89c80)
  }else{
    // The house broom and a covered earthenware crock.
    shape('pole',.234,deck+.848,.154,.041,1.49,.041,0xad8a62,-.246)
    shape('cone',.087,deck+.216,.154,.326,.535,.238,0xaf844a,-.246)
    for(let j=0;j<3;j++) shape('pole',.109+j*.007,deck+.267+.028*j,.154,.16-.014*j,.024,.149,0x785335,-.246)
    shape('pottery',-.35,deck,.28,.524,.517,.519,0x815438)
    shape('lid',-.35,deck+.502,.28,.395,.072,.396,0x604139)
  }
}

// `skip(i,j)` keeps districts empty that a map lays out for itself, and
// `built(x,d)` a piece of one.
export function countryside(field,art,index,skip,built){
  const ruined=index===3||index===6
  const region=index===3?0:index
  const beam=ruined?0x352b29:0x643e2e
  const plaster=ruined?0x7a6d62:0xe8d5b5
  const clay=ruined?0x433933:0xb68655
  const box=(...args)=>art?.shape('box',...args)
  const timber=(...args)=>art?.shape('timber',...args)
  const stucco=(...args)=>art?.shape('plaster',...args)
  const pole=(...args)=>art?.shape('pole',...args)
  const stone=(...args)=>art?.shape('rock',...args)
  const footing=(...args)=>art?.shape('foundation',...args)
  const roof=(x,d,w,depth,y,straw=false,rafters=false)=>{
    const rise=Math.min(depth*.11+.52,depth*.263)
    coveredRoof(art,x,d,w,depth,y,rise,straw?0xcba164:0x777981,straw,beam,rafters)
  }
  const house=(x,d,w,side,tile)=>{
    field.block(x,d,w,7)
    art?.shadow(x,d,w*1.56,11)
    if(!art) return
    const decor=random(Math.floor(x*991+d*8171))
    const seed=Math.floor(decor()*4)
    const occupation=Math.floor(decor()*4)
    const wing=decor()>.5?1:-1
    const finish=ruined?plaster:[plaster,0xcbb594,0xecd7b7,0xd7b688][seed]
    const wood=ruined?beam:[0x936542,0x70422c,0x895c40,0xaa794f][seed]
    const tone=ruined?0x483b34:seed%2?0xd9c6a1:0xe4d4bc
    stucco(x,1.43,d,w,2.86,7,finish)
    footing(x,.19,d,w+.29,.4,7.29,ruined?0x928275:0xb6aa98)
    const front=d-side*3.564
    const door=seed===0?.052*w:0
    timber(x+door,1.365,front,1.68,2.112,.163,beam)
    if(seed===3){
      for(let i=-3;i<=3;i++) timber(x+i*.208,1.343,front-side*.091,.2,2.042,.072,i%2?wood:beam)
      for(const y of [.648,2.081]) timber(x,y,front-side*.137,1.534,.088,.067,beam)
    }else art.shape('window',x+door,1.516,front-side*.083,1.48,1.619,.069,tone)
    if(!ruined){
      const u=x+wing*(w*.253)+door*.5
      doorstep(art,u,front,-side,false,occupation,.455,wood)
      // The low front step is flush against the open gallery.
      const threshold=front-side*.42
      timber(x+door,.159,threshold,1.89,.229,.439,beam)
      timber(x+door,.288,threshold,1.917,.043,.477,wood)
      if(seed===3){
        for(const sign of [-1,1]){
          box(x+.123*sign,1.384,front-side*.148,.145,.209,.039,0x393330)
          art.shape('ring',x+.123*sign,1.314,front-side*.201,.099,.135,.081,0xb38d5f)
        }
      }
    }
    timber(x,.299,front-side*.139,w*.883,.208,.46,wood)
    timber(x,.418,front-side*.19,w*.901,.071,.564,wood)
    timber(x+door,.607,front-side*.077,1.59,.159,.11,wood)
    timber(x,2.562,front,w+.164,.133,.195,wood)
    timber(x,2.773,front,w+.488,.201,.272,beam)
    for(const sign of [-1,1]){
      const u=x+sign*(w*.253)+door*.5
      const width=Math.min(2.379,w*.228)
      art.shape('window',u,1.547,front,width,1.524,.105,tone)
      for(const edge of [-1,1]) timber(u+edge*(width*.5+.016),1.537,front,.066,1.62,.142,wood)
      timber(u,.741,front,width+.172,.098,.175,wood)
      timber(u,2.352,front,width+.136,.098,.157,wood)
      timber(x+door+sign*.921,1.562,front,.152,2.655,.211,beam)
      timber(x+door+sign*.921,2.704,front,.233,.144,.668,wood)
      const end=x+sign*w*.5
      art.shape('window',end+sign*.057,1.582,d,2.235,1.469,.118,tone,Math.PI/2)
      timber(end,.782,d,.173,.101,2.485,beam)
      timber(end,2.711,d,.201,.181,7.36,beam)
      timber(end,1.495,d-side*3.51,.206,2.947,.212,wood)
      timber(end,1.473,d+side*3.51,.195,2.923,.199,beam)
      timber(end,.438,d,.145,.107,7.31,wood)
      timber(end,1.485,d+1.338,.162,2.77,.166,wood)
      timber(end,1.485,d-1.338,.162,2.77,.166,wood)
    }
    timber(x,2.739,d+side*3.5,w+.321,.192,.194,beam)
    timber(x,1.477,d+side*3.5,.16,2.843,.147,wood)
    const rear=d+side*3.559
    for(const sign of [-1,1]){
      const u=x+sign*w*.242
      if(sign===wing && seed!==2){
        timber(u,1.662,rear,1.469,1.21,.092,beam)
        art.shape('window',u,1.681,rear+side*.057,1.309,1.066,.053,tone)
        timber(u,1.014,rear,1.586,.109,.248,wood)
      }else{
        timber(u,2.036,rear,1.232,.501,.049,0x302725)
        for(let i=-3;i<=3;i++) timber(u+i*.151,2.037,rear,.048,.548,.091,wood)
      }
    }
    if(!ruined) roof(x,d,w+1.43+seed*.154,8.389+seed*.148,2.979+seed*.034,!tile)
    else for(let k=-2;k<=2;k++) timber(x+k*1.6,2.73,d,.17,.24,8,beam,0,k*.16)
    art.shape('pottery',x+w*.35,0,d-side*4.43,.724,.815,.724,0x774932)
    art.shape('lid',x+w*.35,.795,d-side*4.43,.574,.133,.574,beam)
    art.shadow(x+w*.35,d-side*4.43,1.25,1.25)
    const chimney=x-w*.29
    const flue=d+side*1.75
    art.shape('brick',chimney,3.39,flue,.498,2.994,.511,0x635448)
    footing(chimney,4.858,flue,.647,.139,.652,0x75675b)
    pole(chimney,5.033,flue,.366,.279,.366,0x4d453b)
    pole(chimney,5.161,flue,.434,.092,.434,0x393632)
    if(!ruined && (Math.round(x+d)&3)===1) art.chimneys.push({x:chimney,d:flue,y:5.2})
  }
  const tree=(x,d,size,deciduous)=>{
    if(built?.(x,d)) return
    field.block(x,d,.45,.45,3.5,false,'wood')
    art?.tree(x,d,size,!deciduous)
    art?.shadow(x,d,5*size,5*size)
  }
  function wall(x,d,length,along=false){
    if(built?.(x,d)) return
    const w=along?.28:length,l=along?length:.28
    field.block(x,d,w,l,1.45)
    stucco(x,.68,d,w,1.36,l,plaster)
    footing(x,.22,d,w+.06,.44,l+.06,0xb8a895)
    const yaw=along?Math.PI/2:0
    timber(x,1.348,d,length+.181,.086,.402,beam,yaw)
    for(const sign of [-1,1]){
      const offset=sign*.143
      art?.shape('timber',x+(along?offset:0),1.473,d+(along?0:offset),length+.252,.078,.339,0x45454b,yaw,sign*.372)
    }
    box(x,1.572,d,length+.268,.092,.143,0x636261,yaw)
  }
  // A fictional county compound with a brick main hall, clerks' wings,
  // stone lintels and a covered public entrance.
  function bureau(x,d,name){
    const brick=ruined?0x664f46:0xd7b09a
    const stonework=ruined?0x75675f:0xdac9ab
    const slate=0x363a3c
    const glass=ruined?0x211f21:0x4c6269
    const sash=ruined?beam:0xab9876
    const granite=ruined?0x574e48:0xaba08d
    const front=d-5
    for(const s of [-1,0,1]){
      const u=x+s*11.5
      const height=s?7.65:10.1
      const width=s?14:9
      const face=front+(s?1.8:0)
      field.block(u,face+5,width,10)
      art?.shadow(u,face+5,width+7,16)
      art?.shape('brick',u,height/2,face+5,width,height,10,brick)
      footing(u,.397,face+5,width+.264,.807,10.28,granite)
      for(const level of [.91,4.07,height-.32]){
        stucco(u,level,face+5,width+.284,.195,10.315,stonework)
        stucco(u,level+.123,face+5,width+.371,.059,10.413,granite)
      }
      for(const sign of [-1,1]){
        const edge=u+sign*(width/2-.29)
        stucco(edge,height/2,face,.57,height,.321,stonework)
        for(let k=0;k<height/.48-1;k++){
          stucco(edge-sign*(k%2?.09:0),.493+k*.48,face-.19,k%2?.869:.683,.452,.12,stonework)
        }
      }
      roof(u,face+5,width+.75,10.61,height)
      const span=s?2:1
      for(let k=-span;k<=span;k++) for(let floor=0;floor<2;floor++){
        if(!s&&!floor) continue
        const col=u+k*2.41,y=2.46+floor*3.28
        // A dark reveal behind timber sashes and a stepped stone hood.
        timber(col,y,face-.047,1.317,2.188,.127,beam)
        art?.shape('pane',col,y,face-.119,1.171,2.025,.04,glass)
        timber(col,y,face-.179,.064,2.057,.088,sash)
        for(const dy of [-.409,.338]) timber(col,y+dy,face-.172,1.245,.047,.068,sash)
        for(const sign of [-1,1]){
          stucco(col+sign*.697,y,face-.116,.159,2.223,.241,stonework)
          timber(col+sign*.568,y,face-.162,.072,2.055,.072,sash)
        }
        stucco(col,y-1.123,face-.175,1.669,.157,.394,stonework)
        stucco(col,y+1.123,face-.137,1.596,.161,.276,stonework)
        stucco(col,y+1.242,face-.142,1.702,.081,.362,granite)
        stucco(col,y+1.145,face-.258,.208,.266,.132,stonework)
      }
      // Return the floor bands and windows around the outer wings.
      if(s) for(const z of [2,5,8]) for(const y of [2.46,5.74]){
        const end=u+s*width*.5
        const v=face+z
        stucco(end,y,v,.165,2.146,1.525,stonework)
        art?.shape('pane',end+s*.094,y,v,.065,1.931,1.243,glass)
        timber(end+s*.137,y,v,.083,2.061,.06,sash)
        for(const dy of [-.409,.338]) timber(end+s*.14,y+dy,v,.085,.055,1.249,sash)
        stucco(end+s*.057,y-1.085,v,.324,.143,1.701,stonework)
      }
    }
    for(let k=-1;k<=1;k++){
      const door=x+k*1.86
      timber(door,2.15,front-.15,1.826,2.813,.29,beam)
      art?.shape('pane',door,2.591,front-.31,1.557,1.383,.065,glass)
      for(const sign of [-1,1]){
        const leaf=door+sign*.407
        timber(leaf,1.393,front-.319,.656,.748,.071,0x996346)
        timber(leaf,1.393,front-.366,.546,.629,.055,beam)
        timber(leaf,2.563,front-.348,.048,1.392,.066,0x82563a)
        timber(door+sign*.833,2.117,front-.334,.154,2.756,.174,0x82563a)
        box(door+sign*.127,1.819,front-.413,.04,.314,.062,0xb29158)
      }
      for(const y of [1.893,2.594,3.289]) timber(door,y,front-.347,1.693,.077,.123,0x82563a)
      timber(door,2.124,front-.367,.084,2.664,.095,0x82563a)
    }
    for(let k=-3;k<=3;k+=2){
      const u=x+k*1.06
      pole(u,2.363,front-2.168,.461,3.45,.461,stonework)
      for(const end of [-1,1]){
        stucco(u,2.36+end*1.586,front-2.168,.777,.302,.777,stonework)
        for(let i=0;i<3;i++){
          const width=.532+.051*i
          pole(u,2.36+end*(1.254+i*.081),front-2.168,width,.081,width,stonework)
        }
      }
    }
    footing(x,.383,front-1.141,7.724,.771,2.326,granite)
    for(let k=0;k<5;k++){
      const y=.064+k*.157,z=front-4+k*.43
      stucco(x,y,z,8,.168,.469,granite)
      stucco(x,y+.073,z-.023,8.046,.041,.498,stonework)
    }
    stucco(x,4.188,front-1.321,8.378,.419,3.356,stonework)
    stucco(x,4.041,front-1.321,8.558,.094,3.484,granite)
    for(let k=-12;k<=12;k++) stucco(x+k*.341,4.312,front-3.029,.142,.138,.147,granite)
    stucco(x,4.429,front-1.353,8.667,.102,3.648,stonework)
    box(x,4.547,front-1.354,8.803,.145,3.751,slate)
    timber(x,8.43,front-.22,5.18,1.27,.28,0x292728)
    for(const k of [-1,1]) timber(x,8.43+k*.59,front-.355,5.165,.052,.055,sash)
    art?.sign(x,8.43,front-.38,name==='Postal Bureau'?'郵便局':name==='County Hall'?'郡廳':'面事務所',4.65,1.03)
    if(name==='County Hall'){
      for(const s of [-1,1]){
        box(x+s*2.24,11.15,front,5.44,.36,1.23,stonework,0,0,-s*.39)
        for(let i=0;i<4;i++) box(x+s*(.5+i),10.14,front,1,3.08-i*.8,.63,brick)
      }
      pole(x,10.65,front-.44,1.18,.24,1.18,stonework,0,Math.PI/2)
      pole(x,10.65,front-.59,.87,.12,.87,slate,0,Math.PI/2)
      for(let i=0;i<4;i++) timber(x-1.5+i,10.07,front-.49,.09,.44,.17,beam)
    }else if(name==='Postal Bureau'){
      for(const s of [-1,1]){
        pole(x+s*3.5,.75,d-12.45,.58,1.5,.58,0x97382b)
        pole(x+s*3.5,1.54,d-12.45,.74,.18,.74,0x762720)
        box(x+s*3.5,1.24,d-12.74,.34,.096,.06,0x231c1a)
        field.block(x+s*3.5,d-12.45,.62,.62,1.65)
      }
    }
    // Public notices stand just outside the main gate.
    for(const s of [-1,1]) pole(x-9+s*1.53,1.24,d-12.4,.14,2.5,.14,beam)
    timber(x-9,1.54,d-12.4,3.2,1.43,.17,beam)
    box(x-9,2.32,d-12.4,3.65,.13,.79,slate,0,.13)
    for(let i=0;i<4;i++){
      const u=x-10.09+.71*i
      box(u,1.56,d-12.51,.62,.97,.065,0xe4d3ae)
      for(let j=-2;j<=2;j++) box(u+j*.096,1.6,d-12.55,.022,.62-.07*j,.02,0x605148)
    }
    field.block(x-9,d-12.4,3.2,.22,2.35)
    for(const s of [-1,1]){
      wall(x+s*15,d-11,21)
      wall(x+s*25.5,d+4,30,true)
      tree(x+s*21,d-6,1.82,false)
      tree(x+s*8,d-8,1.37,true)
      house(x+s*16,d+15,13,1,true)
      art?.shape('brick',x+s*4.46,1.54,d-11,.95,3.08,.95,brick)
      footing(x+s*4.46,.313,d-11,1.096,.631,1.096,granite)
      box(x+s*4.46,3.06,d-11,1.16,.24,1.17,stonework)
      pole(x+s*4.46,3.5,d-11,.529,.659,.529,0xf0d598)
      for(const y of [3.214,3.799]) pole(x+s*4.46,y,d-11,.686,.099,.686,slate)
      for(let k=0;k<6;k++){
        const a=k*Math.PI/3
        pole(x+s*4.46+.26*Math.cos(a),3.5,d-11+.26*Math.sin(a),.037,.537,.037,slate)
      }
    }
    wall(x,d+21,51)
  }
  function landmark(x,d,kind,name){
    const temple=kind==='temple'
    field.block(x,d,16,10)
    art?.shadow(x,d,26,16)
    const vermilion=ruined?beam:0xa3432b
    const green=ruined?beam:0x457a68
    const lacquer=ruined?beam:0x742f20
    const base=ruined?0x6a6056:0xb9afa0
    const screen=ruined?0x413931:0xe4ca9d
    function bracket(u,y,z){
      for(let k=0;k<3;k++){
        const tint=k===1?vermilion:green
        timber(u,y+k*.189,z,.49+k*.197,.164,1.135+k*.731,tint)
        timber(u,y+.083+k*.189,z,.847+k*.313,.109,.429+k*.366,k===1?green:lacquer)
      }
    }
    footing(x,.424,d,16,.861,10,base)
    stucco(x,.909,d,16.113,.126,10.166,base)
    stucco(x,2.706,d,13.94,3.473,7.61,ruined?plaster:0xb56d44)
    for(let k=-3;k<=3;k++){
      const u=x+k*2.35
      pole(u,2.817,d-4.399,.344,3.677,.344,vermilion)
      pole(u,1.071,d-4.399,.535,.216,.535,base)
      pole(u,4.086,d-4.399,.434,.128,.434,green)
      bracket(u,4.312,d-4.399)
      if(k===3) continue
      const centre=u+1.175
      art?.shape('window',centre,2.644,d-3.873,2.079,2.032,.154,screen)
      timber(centre,1.337,d-3.867,2.289,.693,.202,lacquer)
      for(const side of [-1,1]){
        timber(centre+side*.559,1.346,d-3.997,.931,.461,.072,vermilion)
        timber(centre+side*1.091,2.512,d-3.949,.124,2.902,.14,green)
      }
      timber(centre,1.698,d-3.969,2.26,.127,.137,green)
      timber(centre,3.777,d-3.931,2.327,.199,.259,green)
      art?.shape('paint',centre,4.038,d-3.951,2.312,.288,.203,0xfff1e0)
    }
    timber(x,4.433,d-4.399,15.448,.324,.461,green)
    for(let j=0;j<6;j++){
      art?.shape('paint',x+(j-2.5)*2.35,4.484,d-4.665,2.334,.249,.082,0xfbe6ca)
    }
    timber(x,4.943,d,15.973,.399,9.862,green)
    for(let k=0;k<5;k++){
      stucco(x,.098+k*.187,d-6.712+k*.341,6,.193,.357,base)
      stucco(x,.185+k*.187,d-6.739+k*.341,6.037,.051,.398,0xcebfaa)
    }
    for(const sign of [-1,1]){
      const centre=x+sign*10
      for(let k=-3;k<=3;k++){
        timber(centre+k*1.45,.874,d-8,.115,1.734,.173,vermilion)
      }
      stucco(centre,.814,d-8,10.994,1.56,.124,plaster)
      footing(centre,.213,d-8,11,.438,.164,base)
      timber(centre,1.563,d-8,11.078,.159,.247,beam)
      roof(centre,d-8,11.239,.853,1.814)
      field.block(centre,d-8,11,.22,1.9)
      for(const offset of [6,12]) tree(x+sign*18,d-offset,1.86,temple)
      const post=x+sign*3.8
      pole(post,1.939,d-10,.321,3.844,.321,vermilion)
      footing(post,.203,d-10,.622,.423,.622,base)
      bracket(post,3.582,d-10)
      pole(post,3.455,d-10,.391,.129,.391,green)
      const lamp=post-sign*.835
      pole(lamp,3.238,d-10,.043,.629,.043,beam)
      pole(lamp,2.927,d-10,.381,.495,.381,0xebad68)
      for(const y of [2.684,3.171]) pole(lamp,y,d-10,.396,.049,.396,lacquer)
      for(let k=0;k<8;k++){
        const a=k*Math.PI*.25
        pole(lamp+.19*Math.sin(a),2.927,d-10+.19*Math.cos(a),.017,.488,.017,lacquer)
      }
    }
    timber(x,3.971,d-10,9.6,.368,.449,vermilion)
    for(let j=-2;j<=2;j++) art?.shape('paint',x+j*1.762,3.971,d-10.241,1.752,.272,.069,0xffffff)
    timber(x,3.571,d-10,2.921,.754,.287,0x312723)
    art?.sign(x,3.571,d-10.156,name==='Pine Temple'?'松林寺':'水神閣',2.61,.636)
    roof(x,d-10,10.118,2.987,4.277,false,true)
    roof(x,d,18.5,12,5.3,false,true)
    if(temple){
      timber(x,6.841,d,9.046,1.816,5.112,vermilion)
      for(let k=-2;k<=2;k++){
        art?.shape('window',x+k*1.72,7.039,d-2.59,1.461,.718,.084,screen)
        timber(x+k*1.72,7.512,d-2.62,1.765,.174,.28,green)
      }
      roof(x,d,12,7,7.8)
    }
  }
  function cart(x,d){
    field.block(x,d,1.76,2.2,1,false,'wood')
    art?.shadow(x,d,3.4,4)
    timber(x,.593,d,1.384,.119,2.27,clay)
    pole(x,.54,d,.121,1.993,.121,beam,0,0,Math.PI/2)
    for(const s of [-1,1]){
      pole(x+s*.858,.54,d,.195,.224,.195,clay,0,0,Math.PI/2)
      for(const end of [-1,1]) timber(x+s*.69,.853,d+end*.978,.083,.588,.09,beam)
      timber(x+s*.56,.55,d-1.22,.085,.085,4.6,beam,0,.04)
      for(let k=0;k<3;k++) timber(x+s*.67,.73+k*.13,d,.08,.09,2.28,beam)
      for(let k=0;k<12;k++){
        const a=k*Math.PI/6
        timber(x+s*.84,.54+.51*Math.cos(a),d+.51*Math.sin(a),.09,.08,.276,beam,0,a)
        if(k<6) box(x+s*.84,.54,d,.052,1,.052,clay,0,a)
      }
    }
    for(let k=-1;k<=1;k++){
      art?.shape('basket',x,.652,d+k*.692,1.107,.461,.697,0xb79559)
      art?.shape('rice',x,1.081,d+k*.692,.957,.214,.612,k===1?0xc88e52:0xe2c793)
      if(k===1) timber(x-.141,1.187,d+.722,.147,.037,.482,beam,.671,.16)
    }
  }
  function washing(x,d){
    if(ruined) return
    for(const side of [-1,1]) pole(x+side*2.91,1.16,d,.09,2.32,.09,beam)
    timber(x,2.13,d,5.91,.025,.025,beam)
    for(let i=-2;i<=2;i++){
      const h=i%2?1.24:.93
      art?.shape('linen',x+i*1.1,2.13-h/2,d,.96,h,.025,[0x697986,0xe1cfaf,0xa16b57,0xe4dbbf,0x837968][i+2])
    }
  }
  function yard(x,d,side){
    washing(x,d+side*4)
    for(let i=0;i<6;i++){
      const u=x+i*.79-2,v=d+side*1.05
      const h=.36+.13*(i%3)
      art?.shape('pottery',u,0,v,.59,h*1.2,.59,0x70462d)
      art?.shape('lid',u,h*1.171,v,.47,.095,.47,0x493129)
      art?.shadow(u,v,1.38,1.38)
    }
    for(let row=0;row<3;row++){
      for(let n=0;n<5-row;n++) pole(x-4+n*.27+row*.14,.14+row*.22,d,.26,1.25,.26,clay,0,Math.PI/2)
    }
  }
  function stand(x,d,cloth,side){
    field.block(x,d,3.5,1.45,1,false,'wood')
    art?.shadow(x,d,6,4)
    marketStand(art,x,d,3.5,1.45,cloth,ruined,side)
  }
  function workshop(x,d,side,trade){
    const cloth=trade==='布木店'
    const pots=trade==='甕器店'
    field.block(x,d,4.2,1.54,1,false,'wood')
    art?.shadow(x,d,6,3.9)
    for(const s of [-1,1]){
      pole(x+s*2,1.47,d,.16,2.94,.16,beam)
      timber(x+s*1.7,.38,d,.19,.76,1.35,beam)
    }
    timber(x,.74,d,4.28,.16,1.52,beam)
    roof(x,d,4.91,2.8,2.98,false,true)
    timber(x,2.711,d,4.353,.197,.177,beam)
    for(const sign of [-1,1]){
      timber(x+sign*2,2.772,d,.184,.175,2.31,beam)
      timber(x+sign*1.692,2.369,d,.872,.083,.079,0xaf8559,0,0,-sign*.792)
    }
    if(ruined) return
    timber(x,2.503,d-side*.85,2.75,.74,.18,beam)
    art?.sign(x,2.503,d-side*.952,trade,2.55,.65,side===1?0:Math.PI)
    // Keep the raised displays at the ends so the customer can see the
    // vendor across the full two metres she walks behind the counter.
    for(const end of [-1,1]){
      timber(x+end*1.848,1.113,d+side*.622,.091,.613,.083,clay)
      timber(x+end*1.658,1.167,d+side*.622,.54,.081,.093,beam,0,0,end*.734)
      const u=x+end*1.69
      timber(u,1.446,d+side*.533,.747,.088,.409,beam)
      art?.shape('shade',u,1.493,d+side*.516,.616,.397,1,0xe6d8c6,0,-Math.PI/2)
      if(pots){
        const height=.399+.103*end
        art?.shape('pottery',u,1.491,d+side*.527,.349,height,.351,end>0?0x794b35:0x523321)
        if(end>0) art?.shape('lid',u,1.481+height,d+side*.527,.279,.064,.275,0x513427)
      }else if(cloth){
        pole(u,1.591,d+side*.498,.2,.593,.2,end>0?0x935145:0x495369,0,0,Math.PI/2)
      }else{
        art?.shape('basket',u,1.491,d+side*.511,.403,.219,.406,0xad7849)
      }
    }
    const contact=(u,z,width,depth,y=.823)=>art?.shape('shade',u,y,z,width,depth,1,0xe6d8c6,0,-Math.PI/2)
    const dye=[0x37475c,0xd5ba8d,0x983f36,0x6a7b70,0xcd9451]
    for(let k=0;k<5;k++){
      const u=x+(k-2)*.76
      if(cloth){
        contact(u,d-side*.189,1.041,1.397)
        const height=(k===0||k===4 ? .76 : .54)+.059*Math.sin(k*57)
        art?.shape('linen',u,2.64-height*.5,d,.727,height,.024,dye[k])
        // Keep the middle clear between the seller and the customer.
        const count=1+Math.abs(k-2)
        for(let j=0;j<count;j++){
          art?.shape('quilt',u,.879+j*.102,d-side*.189,.688,.123,.946,dye[(k+j+1)%5],.069*Math.cos(j*k+k))
        }
        if(k===0||k===4){
          for(let j=-1;j<=1;j++) pole(u+.163*j,.894+count*.102,d-side*.223,.157,.969,.157,dye[(k+j+2)%5],0,Math.PI/2)
        }
      }else if(pots){
        contact(u,d+side*.305,.821,.597)
        contact(u,d-side*.361,.604,.581)
        // Shallow jars and flasks leave room to see the potter presenting a bowl.
        const middle=k>0 && k<4
        const size=middle?.31+.025*k:.414+.113*Math.sin(k*2.731+.64)
        const height=middle?.20+.045*Math.sin(k*47):size*(1.13+.231*Math.sin(k*47))
        art?.shape('pottery',u,.821,d+side*.305,size,height,size,k%2?0x513224:0x945d43)
        if(!middle) art?.shape('lid',u,.802+height,d+side*.305,size*.812,.101,size*.812,0x684331)
        const z=d-side*.361
        if(k%2===0){
          for(let j=0;j<=k/2;j++) art?.shape('porcelain',u,.821+j*.064,z,.328,.157,.327,0xedeada)
          art?.shape('bottle',u+.242,.821,z+.132*side,.18,middle?.228:.323,.18,0xe6dfcc)
        }else{
          art?.shape('bottle',u,.821,z,.205,.262,.205,k===1?0xfff5df:0xacc6b0)
        }
      }else{
        const height=.261+.049*Math.cos(k*3.6)
        const z=d-side*(k%2?.059:.208)
        contact(u,z,1.031,1.049)
        art?.shape('basket',u,.821,z,.741,height,.756,k%2?0xbe9458:0xb38049)
        const tint=[0x8f4839,0xdda251,0xf7e7c8,0xc8aa77,0xebcf87][k]
        art?.shape('rice',u,.825+height,z,.648,.213,.652,tint)
        if(k%2){
          timber(u,.97,d+side*.5,.409,.302,.367,clay)
          timber(u,1.126,d+side*.5,.433,.027,.387,beam)
        }else{
          timber(u,1.139+height-.238,z,.129,.036,.292,clay,k*.871,-.267)
        }
      }
    }
  }
  function plot(kind,x,d,s,t,rng){
    if(built?.(x,d)) return
    if(kind==='farm'){
      for(let row=-5;row<=5;row++){
        const crop=ruined?0x584d42:row%2?0xc3a44f:0x9e9b43
        // No two furrows were turned at the same place.
        box(x+row*1.85,.13,d+.55*Math.sin(row*2.4+x)+.4*Math.sin(row*5.1+d),1.53,.26,19,crop)
      }
      if(!ruined){
        for(let k=0;k<3;k++) art?.shape('rick',x+7-k*2.45,1.12+k%2*.12,d+8+(k%2)*.5,2.05,2.3+k%2*.25,2.05,[0xd8c08a,0xc9ae78,0xe0cb9a][k],k*2.1)
      }
      for(let k=-4;k<=4;k++) pole(x+s*10,.54,d+k*2.4,.13,1.12,.13,beam)
      timber(x+s*10,.64,d,.14,.09,19.6,beam)
      field.block(x+s*10,d,.12,19.6,.9,true,'wood')
    }else if(kind==='grove'){
      for(let k=0;k<10;k++){
        tree(x+rng()*19-9.5,d+rng()*19-9.5,.74+rng()*1.2,region<4&&k%3===0)
      }
      field.block(x,d,4,4,3)
      stone(x,.5,d,5.7,4+rng()*7,5.7,0x676659)
    }else if(kind==='camp'){
      field.block(x,d,6,6,2.7,false,'canvas')
      for(const sign of [-1,1]){
        art?.shape('tent',x+sign*1.502,1.406,d,6.348,4.107,2,0x978d72,sign*Math.PI/2,-.82)
        const z=d+sign*3.037
        art?.shape('tentEnd',x,1.392,z,5.968,2.79,.62,0x897f63)
        pole(x,1.42,z+sign*.091,.113,2.918,.114,beam)
        timber(x+sign*1.508,1.367,d,4.114,.071,.082,beam,0,0,-sign*.747)
      }
      timber(x,2.806,d,.131,.129,6.552,beam)
      art?.shape('tentEnd',x,1.063,d-t*3.065,2.189,2.118,.25,0x29241f)
      for(const sign of [-1,1]) pole(x+sign*.541,1.061,d-t*3.111,.119,2.402,.117,0xaa967b,0,0,sign*.473)
      const u=x+s*4.5
      for(let j=0;j<5;j++) timber(u,.119+j*.219,d,1.167,.213,1.167,j%2?0x845d3d:clay)
      for(const sign of [-1,1]) timber(u+sign*.423,.55,d,.079,1.129,1.207,beam)
      art?.shape('quilt',u,1.213,d,.859,.238,.881,0x867553)
      tree(x-s*7,d+t*6,1.2,false)
      art?.shadow(x,d,10,10)
    }else{
      house(x,d+t*4,8+rng()*4,t,kind!=='village'||region===1)
      if(kind==='market'){
        const z=d-t*5
        field.block(x,z,6,2,1)
        art?.shadow(x,z,9,4)
        tree(x+s*7,d+t*6,1.14,true)
        tree(x+s*9,d-t*7,1.32,false)
        cart(x-s*7,d+t*2)
        marketStand(art,x,z,6,2,s>0?0xaa6c42:0x45606d,ruined,-t)
      }else{
        tree(x+s*7,d-t*6,1.08,true)
        yard(x,d-t*6,t)
      }
    }
  }

  field.districts=new Map()
  for(let j=-radius;j<=radius;j++){
    for(let i=-radius;i<=radius;i++){
      const x=i*spacing,d=j*spacing+32,key=districtKey(i,j)
      const rng=random(936415+key*7919+region*1033)
      const own=skip?.(i,j)
      const [kind,name]=own?['story',i||j?'':'Settlement']:plan(region,i,j,rng)
      field.districts.set(key,{x,d,i,j,kind,name,key})
      if(own) continue
      const road=ruined?0x726457:region>=4?0xaa946e:0xcaa271
      if(i!==0||Math.abs(j)>1) art?.shape('road',x,-.053,d,5.6,.088,64,road)
      if(kind!=='story') art?.shape('road',x,-.052,d,64,.09,5.6,road)
      for(const s of [-1,1]) for(const t of [-1,1]){
        if(i===0 && j===0){
          for(let k=0;k<4;k++) tree(s*(18+rng()*10),d+t*(6+k*6),.8+rng(),region<4)
          continue
        }
        if(!i && Math.abs(j)===1 && j===-t) continue
        if((kind==='temple'||kind==='office') && t===1) continue
        const offset=kind==='farm'?16:14+rng()*4
        plot(kind,x+s*offset,d+t*16,s,t,rng)
      }
      if(kind==='temple') landmark(x,d+14,kind,name)
      if(kind==='office') bureau(x,d+10,name)
      if(kind==='village'||kind==='market'){
        for(const s of [-1,1]) for(const t of [-1,1]){
          if(i===0 && Math.abs(j)===1 && j===-t) continue
          const u=x+s*7,v=d+t*25
          house(u,v,7.2,t,kind==='market'||rng()>.62)
          wall(x+s*18,d+t*27,14.7)
          wall(x+s*25,d+t*18,18,true)
          if(kind==='village'){
            if(name==='Potters’ Row'){
              workshop(x+s*8,d+t*6.8,t,s===t?'甕器店':s===1?'布木店':'米穀商')
            }else house(x+s*9.9,d+t*7.9,7.4,t,rng()>.45)
            wall(x+s*18,d+t*3.9,9)
          }else{
            wall(x+s*4.3,d+t*15,8,true)
          }
        }
      }
      if(kind!=='story'){
        if(kind==='market'){
          stand(x-6.7,d+5.8,0x98452b,-1)
          stand(x+7,d-5.8,0x385767,1)
          washing(x-15,d+14.5)
          tree(x+6,d+6,1.48,true)
          tree(x-6,d-6,1.65,true)
          if(name){
            for(const side of [-1,1]){
              workshop(x+side*9.5,d+side*5.1,side,side>0?'布木店':'米穀商')
              workshop(x+side*21,d-side*5.1,-side,'甕器店')
            }
          }
        }
        if(kind==='village' || kind==='farm'){
          tree(x-5.6,d-5.1,1.42,true)
          tree(x+5,d+6,1.56,false)
        }
        const verge=random(key*91+934)
        for(let n=0;n<14;n++){
          const side=n%2?1:-1
          const offset=side*(5+verge()*22)
          const edge=(n%4<2?-1:1)*(3+verge()*.9)
          const u=x+(n%3?offset:edge),v=d+(n%3?edge:offset)
          stone(u,.087,v,.42+verge(),.48,.53,ruined?0x4a4337:0x757345)
        }
        if(kind==='farm') cart(x+6,d-10)
        if(kind==='village') cart(x+4.3,d-15)
        for(const sign of [-1,1]){
          pole(x+sign*4.2,1.7,d+sign*4.2,.2,3.4,.2,beam)
          const u=x+sign*4.2,v=d+sign*4.2
          pole(u,2.813,v,.442,.596,.442,ruined?0x504138:0xe1ad6a)
          for(const y of [2.508,3.116]) pole(u,y,v,.501,.07,.501,beam)
          pole(u,3.188,v,.367,.116,.367,beam)
        }
      }
    }
    const d=j*spacing+32
    art?.river?.(d)
    for(const side of [-1,1]){
      field.block(riverX,d+side*17.5,7.6,29,.15)
      timber(riverX,.74,d+side*2.84,10,.11,.16,beam)
      for(let k=-2;k<=2;k++) pole(riverX+k*2.25,.42,d+side*2.84,.17,.85,.17,beam)
    }
    for(let k=-10;k<=10;k++) timber(riverX+k*.47,.056,d,.45,.11,5.8,beam)
    // Two trunks carry the planks, on posts driven into the bed.
    for(const side of [-1,1]){
      pole(riverX,-.12,d+side*2.1,.26,9.6,.26,beam,0,0,Math.PI/2)
      for(const post of [-1,1]) pole(riverX+post*1.9,-.5,d+side*2.1,.24,.9,.24,beam)
    }
  }
  for(let k=-540;k<=540;k+=9){
    for(const s of [-1,1]){
      stone(k,0,32+s*(halfSize+6),16,17+8*Math.cos(k),14,0x4a5145)
      stone(s*(halfSize+6),0,32+k,14,18+7*Math.sin(k),16,0x4a5145)
    }
  }
}
