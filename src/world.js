import {backLanes,behind} from './backLanes.js'
import {Field,random,point} from './field.js'
import {graniteSolid} from './coverGranite.js'
import {cellFront} from './cellBlock.js'
import {place} from './objects.js'
import {supplyCases,tentSupplies,kettleRig,hearth,passBridge} from './camp.js'
import {mountains} from './mountains.js'
import {marketTown} from './marketTown.js'
import {riverland} from './riverland.js'
import {bivouac} from './bivouac.js'
import {mountainArt} from './mountainArt.js'
import {multitude} from './multitude.js'
import {prisonDoors,prisonYard,yardLamps} from './prisonYard.js'
import {familyYard,declarations} from './keepsakes.js'
import {springHollow} from './hollowPlace.js'
import {settlement} from './settlement.js'
import {homecoming} from './homecoming.js'
import {places} from './places.js'
import {countryside,halfSize,coveredRoof,marketStand,doorstep} from './districts.js'

export const alarmBell=point(-4.8,57)
export const corridorLamps=[...Array.from({length:6},(_,i)=>({x:0,y:2.7,d:2+i*6})),...yardLamps]
export const sidearm=point(-.38,21.92)
// Jun-seo's own cell and three empty ones were left standing open.
export const openCells=new Set(['W0','W4','E5','W6'])

// Trace hanging fixtures separately so they never block footpaths.
// Only the frame around the glass can break the light, not the halo.
function corridorShot(x,d,y,vx,vd,vy,limit,impact){
  // The block and the two rooms beyond it have ceilings. The yard has none.
  const under=(at,low,high,wide)=>at>low && at<high && Math.abs(x)<wide
  const height=under(d,-3,36,5.7)?3.19:under(d,36,45,7.3)?3.28:Infinity
  const ceiling=vy>0?(height-y)/vy:Infinity
  if(ceiling<limit && ceiling>=0 && d+vd*ceiling<45){
    limit=ceiling
    impact.surface='stone'
  }
  if(vy<=0) return limit
  const length=vx*vx+vd*vd+vy*vy
  for(const lamp of corridorLamps){
    const t=((lamp.x-x)*vx+(lamp.d-d)*vd+(lamp.y-y)*vy)/length
    if(t<=0 || t>=limit) continue
    if(Math.hypot(x+t*vx-lamp.x,d+t*vd-lamp.d,y+t*vy-lamp.y)>.14) continue
    limit=t
    impact.surface='metal'
    impact.lamp=lamp.d
  }
  return limit
}

// The collision map and the static art share this single plan.
export function build(index, art, barricades=false) {
  if(index===5 && barricades==='mountains'){
    const battlefield=mountains()
    if(art) mountainArt(art,battlefield.scenery)
    return battlefield
  }
  if(index===6 && barricades==='settlement') return settlement(art)
  if(index===4 && barricades==='river') return riverland(art)
  if(index===4 && barricades==='bivouac') return bivouac(art)
  if(index===4 && barricades==='town') return marketTown(art)
  if(index===0 && barricades==='liberation') return homecoming(build(0,art),art)
  const prison=index===2, home=index===0||index===3, street=index===1
  const burnt=index===3||index===6, forest=index===4||index===5
  const field=prison?new Field(23,95):new Field(halfSize,32+halfSize,32-halfSize)
  if(index===4){
    for(const side of [-1,1]) field.block(alarmBell.x+side*.51,alarmBell.d+side*.41,.19,.19,2.5,false,'wood')
    field.block(alarmBell.x,alarmBell.d,.52,.52,2.3,false,'metal')
  }
  const rand=random(home?382:888+index)
  const trunks=[], sheets=[]
  const debris=random(716)
  const box=(...args)=>art?.shape('box',...args)
  const timber=(...args)=>art?.shape('timber',...args)
  const stucco=(...args)=>art?.shape('plaster',...args)
  const footing=(...args)=>art?.shape('foundation',...args)
  const pole=(...args)=>art?.shape('pole',...args)
  const rock=(...args)=>art?.shape('rock',...args)
  const wood=burnt?0x3d322c:0x71442c, beam=burnt?0x251f20:0x482a20, wall=burnt?0x786e63:0xe1c79c
  function shadow(x,d,w,l) {art?.shadow(x,d,w,l)}
  function coverStone(x,d,width,depth,height,color,turn){
    const block=field.block(x,d,width,depth,height)
    const w=turn%2?depth:width,l=turn%2?width:depth
    const yaw=turn*Math.PI/2
    block.intersect=graniteSolid(x,d,w,height,l,yaw)
    art?.shape('coverGranite',x,0,d,w,height,l,color,yaw)
  }
  function fire(x,d,size=1,more) {art?.fires.push({x,d,size,...more})}
  function crate(x,d,n=1){
    field.block(x,d,1.6,1.1,n*.9,n===1,'wood')
    shadow(x,d,2.9,2.3)
    if(!art) return
    if(forest) return supplyCases(art,x,d,n)
    for(let i=0;i<n;i++){
      const y=.45+i*.9
      for(let row=-2;row<=2;row++){
        timber(x,y+row*.169,d,1.54,.164,1.08,row%2?0xaf8152:0x977044)
      }
      for(const end of [-1,1]){
        timber(x+end*.62,y,d,.087,.887,1.14,0x624633)
        timber(x,y+end*.395,d,1.565,.086,1.117,0x7e5839)
        timber(x,y,d+end*.557,1.4,.079,.055,0xc2925a,0,0,.513)
        for(const sign of [-1,1]){
          for(const level of [-1,1]) pole(x+end*.62,y+level*.353,d+sign*.576,.025,.018,.025,0x39312a,0,Math.PI/2)
        }
      }
    }
  }
  function jar(x,d,s){
    const ochre=Math.round(x*11+d*5)%2
    art?.shape('pottery',x,0,d,.68*s,.73*s,.68*s,ochre?0x795137:0x583529)
    art?.shape('lid',x,.706*s,d,.534*s,.128*s,.534*s,ochre?0x77503b:0x553327)
    shadow(x,d,.98*s,.98*s)
  }
  function breakfast(){
    for(const x of [-1.61,-.19]) timber(x,.084,1,.061,.056,.98,wood)
    timber(-.9,.329,1,1.7,.076,1.18,wood)
    for(const side of [-1,1]){
      timber(-.9,.239,1+side*.45,1.41,.105,.053,beam)
      timber(-.9,.269,1+side*.49,1.51,.018,.014,wood)
      for(const x of [-1.61,-.19]){
        timber(x,.045,1+side*.45,.097,.09,.098,wood)
      }
    }
    for(const side of [-1,1]){
      timber(-.9,.335,1+side*.59,1.73,.087,.034,beam)
      timber(-.9+side*.86,.335,1,.034,.087,1.18,beam)
    }
    for(const x of [-1.61,-.19]) for(const d of [.55,1.45]) timber(x,.16,d,.08,.32,.08,beam)
    field.block(-.9,1,1.65,1.12,.46,false,'wood')
    if(!art) return
    art.shape('mat',-.86,.027,1.028,3.03,2.31,1,burnt?0x5e5149:0xd8bc92,0,-Math.PI/2)
    const rng=random(4341)
    const patina=burnt?0x756350:0xd9a954
    const ash=burnt?0x95826a:0xfff1d1
    const shade=(x,y,d,w,l)=>art.shape('shade',x,y,d,w,l,1,0xffffff,0,-Math.PI/2)
    function place(x,d,size,h,pattern){
      shade(x,.369,d,size*1.6,size*1.57)
      art.shape(pattern?'porcelain':'bowl',x,.37,d,size,h,size,burnt?0x968979:pattern?0xfffdf6:0xd5daca)
    }
    // Sun-hee's bowl is empty. The family leaves their food
    // on the table. On the return visit the soup has dried down in the pot.
    for(let i=0;i<4;i++){
      const x=i%2?-.371:-.944,d=i<2?.663:1.352
      const size=i===1?.211:.263
      const h=i===1?.102:.124
      const scattered=burnt&&i===2
      place(x,d,size,h,i===1||i===2)
      const width=size*.868,y=.37+h*.992
      art.shape('rice',x,y,d,width,.063,width,burnt?0x756557:ash,i*1.728)
      for(let j=0;j<45;j++){
        const r=Math.sqrt(rng())*.416,angle=j*2.411
        const u=x+Math.cos(angle)*r*size,v=d+Math.sin(angle)*r*size
        rock(u,y+.029-r*r*.332+rng()*.003,v,.012,.007,.007,j%5?ash:burnt?0x797167:0xb57e48,angle)
      }
      // Rounded brass spoon and tapered wooden chopsticks, reversed for
      // the seats on the far side of the table.
      const sign=i<2?1:-1
      for(let j=0;j<2;j++){
        const angle=scattered?.779+j*.864:.026*Math.sin(i*4+j)
        const u=x+sign*(.203+j*.021)
        pole(u,.378+j*.003,d,.012,.301,.012,burnt?beam:0xab7540,angle,Math.PI/2)
        shade(u,.368,d,.06,.44)
      }
      const sx=x+sign*.165
      art.shape('brass',sx,.384,d+sign*.114,.054,.014,.082,patina)
      pole(sx,.384,d-sign*.035,.012,.242,.012,patina,0,Math.PI/2)
      shade(sx,.368,d,.079,.38)
    }
    place(-1.46,1.354,.241,.108,false)
    for(let k=0;k<2;k++){
      const u=-1.621+.021*k
      pole(u,.38,1.354,.012,.284,.012,0x9c6843,0,Math.PI/2)
    }
    // Chilli-stained cabbage, sesame and scallion.
    place(-1.446,.665,.297,.078,true)
    const chilli=[0xe9623e,0xa63a1c,0xe78e52,0xffdc99,0x90a865]
    for(let j=0;j<42;j++){
      const r=Math.sqrt(rng())*.096,angle=j*2.4
      const u=-1.446+r*Math.sin(angle),v=.665+r*Math.cos(angle)
      const y=.483-r*.54+rng()*.012
      art.shape('kimchi',u,y,v,.084,.023,.055,burnt?0x593825:chilli[j%5],angle,rng()*.65,rng()-.5)
      rock(u,y+.009,v,.043,.008,.009,burnt?0x77604e:j%3?0xdf692e:0x63843a,angle)
      if(j%2===0) rock(u,y+.016,v,.009,.005,.005,ash,angle)
    }
    const soup=burnt?.427:.473
    shade(-.915,.369,1,.63,.585)
    art.shape('bowl',-.915,.37,1,.389,.13,.389,0x392524)
    art.shape('broth',-.915,soup,1,burnt?.278:.341,.01,burnt?.278:.341,burnt?0x614230:0xf6d6b1)
    for(let j=0;j<28;j++){
      const radius=Math.sqrt(rng())*(burnt?.104:.127)
      const x=-.915+Math.sin(j*2.4)*radius,d=1+Math.cos(j*2.4)*radius
      if(j%3===0){
        shade(x,soup+.001,d,.083,.067)
        box(x,soup+.003*Math.sin(j),d,.035,.019,.026,burnt?ash:0xffe5aa,j*.7,.28*Math.cos(j),.184)
      }else{
        const green=j%2?0x4e832b:0x97b749
        art.shape('scallion',x,soup+.004,d,.029,.021,.023,burnt?0x535533:green,j*.54,1.41+.25*Math.sin(j))
      }
      if(!burnt && j%2){
        // Half-submerged cabbage folds and pepper slivers in the stew.
        art.shape('kimchi',x,soup,d,.063,.014,.032,j%4===1?0xffd584:0xe76d28,j*2.19,.22,-.19)
        rock(x+.012,soup+.003,d-.009,.026,.005,.007,j%4===1?0xb72f15:0x56842c,j*1.4)
      }
    }
    // The little earthen pot of rice crust mentioned in the first line.
    shade(-1.438,.369,1,.366,.36)
    art.shape('bowl',-1.438,.37,1,.245,.109,.245,0x54332c)
    art.shape('rice',-1.438,.47,1,.208,.046,.21,burnt?0x735b4d:0xdfa358,.746)
    if(burnt){
      // Cold ashes and a sliver of the fallen roof among the dishes.
      timber(-.585,.394,1.489,.031,.033,.582,beam,1.074,.026)
      timber(-.526,.384,1.395,.012,.018,.309,wood,.926)
      for(let j=0;j<122;j++){
        const x=-1.702+1.58*rng(),d=.47+1.07*rng()
        rock(x,.372,d,.019+rng()*.041,.006,.021,j%4?0x453836:0x978977,j)
      }
    }else art.steam.push({x:-.9,d:1,y:.5})
    shadow(-.9,1,2.7,2)
    furnishings(patina)
    if(!burnt){
      for(const side of [-1,1]){
        for(const [x,size,color] of [[.665,.174,0x996445],[-.76,.135,0xc49d62]]){
          const u=x+side*size*.606,d=3.86+side*.023
          shadow(u,d,.34,.554)
          art.shape('fruit',u,.052,d,size,.094,size*1.963,color)
          art.shape('fruit',u,.086,d+.084,size*.949,.101,size*.913,color)
          art.shape('fruit',u,.09,d-.045,size*.71,.026,size*.91,0x422f25)
        }
      }
    }else{
      // Shattered pieces below the cabinet, singed remains of one cover
      // and chalk dropped beside the pouch. Keep the pickup circle clear.
      for(let i=0;i<24;i++){
        const a=i*2.4,r=.37*rng()
        rock(-2.046+r*Math.sin(a),.037,-.216+r*Math.cos(a),.043+.059*rng(),.028,.061,i%3?0xbdad8f:0x42576b,a)
      }
      for(let i=0;i<5;i++){
        const z=1.518+.112*i
        timber(2.953,.081,z,.056,.095,.711+rng(),0x2a2320,.869)
      }
      for(let i=0;i<2;i++) box(1.56+i*.086,.05,2.16,.022,.025,.11,0xede6cf,.4+i)
      shadow(1.8,2.25,.7,.58)
    }
  }
  function furnishings(patina){
    const quilt=(x,y,d,w,h,l,color,a=0)=>art.shape('quilt',x,y,d,w,h,l,burnt?0x2f2723:color,a)
    const brass=(x,y,d,w,h,l)=>art.shape('brass',x,y,d,w,h,l,patina)
    const cedar=burnt?0x3b2c27:0x9a603b
    shadow(3.05,-1.27,2.32,3.43)
    // What is left of the bedding: two scorched layers under cold ash.
    if(burnt){
      quilt(2.98,.055,-1.27,1.42,.09,1.84,0,.03)
      quilt(3.04,.115,-1.33,1.2,.08,1.5,0,-.07)
      for(let i=0;i<260;i++){
        const a=i*2.4,r=Math.sqrt(i/260)
        rock(2.98+.8*r*Math.sin(a),.115+.05*(1-r)-.08*(r>.8),-1.3+1.05*r*Math.cos(a),.025+.025*(i%4),.014,.02+.024*(i%3),[0x3a3532,0x5a5550,0x231e1c,0x2b2623][i%4],a)
      }
      timber(3.1,.2,-1.75,.11,.1,1.7,beam,1.2,.05)
      timber(2.8,.17,-.7,.09,.08,1.1,beam,-.6,.03)
    }else for(let i=0;i<4;i++){
      const colors=[0xb58763,0x526672,0xe7cb99,0xa93f3f]
      const y=.133+i*.169
      quilt(3.027+.05*Math.cos(i*3),y,-1.27,1.19,.205,1.762,colors[i],.049*Math.sin(i*7))
    }
    if(!burnt){
      quilt(3.07,.798,-1.76,.762,.177,.38,0xead9ad,.083)
      quilt(3.076,.946,-1.751,.704,.193,.36,0x58798b,-.033)
      quilt(3.076,.815,-.98,.689,.205,.396,0xdcbe9a,.274)
      quilt(1.933,.066,-1.746,.791,.095,.783,0x516577,-.129)
      quilt(1.966,.143,-1.782,.751,.096,.71,0xd19876,-.077)
    }
    // A bandaji with black hinge plates, brass pull rings and turned feet.
    const edge=-2.605
    shadow(-3.05,-.91,2.03,3.9)
    timber(-3.096,.54,-.981,.935,.874,2.478,beam)
    for(const side of [-1,1]){
      for(const x of [-3.487,-2.713]) timber(x,.102,-.981+side*1.096,.128,.199,.166,cedar)
      timber(-3.096,.537+side*.432,-.981,1.012,.083,2.565,cedar)
      timber(edge,.54,-.981+side*1.193,.09,.864,.094,cedar)
    }
    for(let row=0;row<2;row++){
      const y=.334+.412*row
      timber(edge,y,-.981,.071,.351,2.263,cedar)
      for(const side of [-1,1]){
        const d=-.981+side*.639
        for(const k of [-1,1]){
          const z=d+k*.078
          brass(edge+.045,y+.035,z,.022,.062,.062)
          brass(edge+.075,y+.035,z,.06,.027,.027)
          box(edge+.099,y+.003,z,.017,.073,.015,patina)
        }
        box(edge+.099,y-.034,d,.019,.016,.16,patina)
        box(edge+.047,y,-.981+side*1.031,.016,.306,.062,0x372e2a)
        for(const sign of [-1,1]) brass(edge+.057,y+sign*.118,-.981+side*1.031,.018,.021,.022)
      }
    }
    box(edge+.046,.586,-.981,.019,.283,.146,0x342925)
    brass(edge+.07,.642,-.981,.037,.084,.083)
    art.shape('ring',edge+.093,.576,-.981,.112,.136,.099,patina,Math.PI/2)
    for(let j=0;j<(burnt?1:4);j++) art.shape('porcelain',-2.993,1.012+j*.048,-.162,.296,.119,.296,burnt?0x817564:0xe7ede7)
    art.shape('bottle',-3.197,1.012,-.501,.278,.451,.278,burnt?0x81746b:0xe4ebdf)
    for(let i=0;i<3;i++){
      const d=-1.547+.04*i
      box(-3.042,1.045+i*.072,d,.454,.064,.673,0xc1a276,.081*i)
      box(-3.042,1.08+i*.072,d,.464,.008,.692,i===1?0x64382f:0x343a42,.081*i)
    }
    art.shape('pottery',-3.089,1.012,-1.981,.187,.194,.186,0x6c4232)
    for(let i=0;i<4;i++) pole(-3.087+.011*i,1.328,-1.97,.014,.396,.014,0xc39450,0,i*.116-.171,i*.137-.209)
    // The study slate stays with the other school things in the first morning.
    if(!burnt){
      timber(-2.973,1.262,-1.566,.358,.023,.544,cedar,.144)
      art.shape('slate',-2.973,1.277,-1.566,.492,.312,1,0xe6d8cf,Math.PI/2+.144,-Math.PI/2)
      pole(-2.876,1.292,-1.445,.019,.121,.019,0xe8e6ce,.181,Math.PI/2)
    }
    // The ink landscape hangs on the solid pier between the rear screens.
    if(!burnt){
      art.shape('scroll',0,1.656,-2.702,.827,1.634,1,0xfff7df,Math.PI)
      for(const y of [.827,2.493]) pole(0,y,-2.682,.038,.903,.038,wood,0,0,Math.PI/2)
      for(const sign of [-1,1]){
        timber(sign*.184,2.596,-2.69,.424,.013,.014,beam,0,0,-sign*.493)
        pole(.453*sign,.827,-2.682,.06,.041,.06,patina,0,0,Math.PI/2)
      }
      art.shape('mat',2.73,.027,-1.285,1.965,2.21,1,0x997758,0,-Math.PI/2)
    }
    for(let i=0;i<2;i++) jar(-3.276,.711+i*.54,.69+i*.147)
  }
  function roof(x,d,w,l,h,tile){
    if(burnt){
      for(let i=-3;i<=3;i++){
        for(const sign of [-1,1]) timber(x+i*w/7,h+.18,d+sign*l*.34,.13,.16,l*.46,beam,0,sign*(.52+Math.sin(i)*.36))
      }
      timber(x,h+.84,d,w,.16,.22,beam,0,0,.22)
      // The village burned days ago. It only smokes, and least of all at home.
      const cold=!x && d<5
      fire(x+w*.31,d-l*.25,1.45,index===3 && {embers:true,smoke:.5,...cold && {size:.6,smoke:.3,y:.1,cold:true,dim:true}})
      return
    }
    const rise=Math.min(1.61,l*.124+.55)
    coveredRoof(art,x,d,w,l,h,rise,tile?0x74777e:0xd0a66a,!tile,beam,true)
  }
  function panel(x,d,side,width=1.54,door=false,tone=0xf5e8cc){
    const part=(offset,y,w,h,t,color)=>side?timber(x,y,d+offset,t,h,w,color):timber(x+offset,y,d,w,h,t,color)
    const sill=door?.47:.79
    const top=2.33
    art?.shape('window',x,(top+sill)/2,d,width,top-sill,.094,burnt?0x352c28:tone,side?Math.PI/2:0)
    for(const k of [-1,1]) part(k*(width/2+.018),1.448,.068,1.919,.145,wood)
    part(0,top+.045,width+.184,.099,.153,wood)
    part(0,sill-.04,width+.195,.084,.184,beam)
    if(door){
      part(0,.567,width,.178,.113,wood)
      part(0,.667,width+.027,.047,.141,beam)
    }
  }
  function store(x,d,side,name){
    // Open bay behind a shallow counter. Keep the signs and goods inside the
    // eaves even where procedural house widths move the face of the building.
    const yaw=side*Math.PI/2
    const part=(kind,u,y,z,w,h,l,color,roll=0)=>art.shape(kind,x+z*side,y,d+u,w,h,l,color,Math.PI/2,0,roll)
    const cloth=name==='布木店', medicine=name==='藥房'
    const pale=0xb4885b
    part('timber',0,1.428,.086,2.203,1.972,.121,0x301d15)
    for(const k of [-1,1]){
      part('timber',k*1.128,1.363,.279,.129,2.394,.476,wood)
      part('timber',k*1.164,2.611,.53,.122,.162,1.167,wood)
      part('timber',k*1.18,1.367,.634,.125,2.366,.127,beam)
      part('timber',k*1.162,2.181,.638,.346,.124,.132,wood)
      part('timber',k*1.168,.421,.617,.254,.492,.226,beam)
    }
    if(!medicine){
      for(const y of [.896,1.383,1.857]) part('timber',0,y,.308,2.238,.061,.408,pale)
    }
    part('timber',0,.613,.563,2.162,.363,.645,beam)
    part('timber',0,.203,.56,2.177,.397,.65,beam)
    part('timber',0,.418,.563,2.201,.076,.731,wood)
    part('timber',0,.837,.64,2.456,.109,.658,wood)
    for(let j=-5;j<=5;j++) part('timber',j*.185,.614,.898,.181,.372,.044,j%2?wood:0x8b5633)
    part('timber',0,2.664,.898,2.599,.67,.174,beam)
    art.sign(x+side*.993,2.664,d,name,2.358,.559,yaw)
    const tones=cloth?[0x88403c,0x454967,0xb89262,0x5a7774,0xdcc6a2]:
      medicine?[0x553d2e,0xa87546]:[0x5d4439,0x85654b]
    for(let j=0;j<5;j++){
      const u=(j-2)*.503
      const color=tones[j%tones.length]
      const h=.347+.063*Math.cos(j*7.86+x)
      art.shape('linen',x+side*.973,2.36-h/2,d+u,.498,h,.019,color,yaw)
    }
    if(medicine){
      // Bank of small medicine drawers and hand-wrapped parcels of dried herbs.
      for(let j=-3;j<=3;j++) for(let row=0;row<4;row++){
        const y=1.036+row*.233
        part('timber',j*.292,y,.294,.283,.219,.231,(row+j)%2?wood:0x885233)
        // Narrow paper labels sit just above the pull.
        art.shape('herb',x+side*.414,y+.038,d+j*.292,.141,.066,1,0xe8d5ac,yaw)
        part('brass',j*.292,y-.04,.435,.048,.048,.059,0xb29161)
      }
      for(let j=0;j<3;j++){
        const u=-.742+j*.403
        const h=.276+.069*Math.cos(j*3)
        part('pottery',u,.892,.719,.304,h,.302,0x70422e)
        part('lid',u,.881+h,.719,.239,.066,.239,0x482820)
        art.shape('herb',x+side*.873,1.031,d+u,.115,.067,1,0xf0ddbb,yaw)
      }
      for(let i=0;i<3;i++){
        part('box',.691,.953+i*.114,.716,.449,.113,.301,0xc8ae85)
        part('box',.659,.953+i*.114,.716,.017,.119,.305,beam)
      }
    }else{
      for(let j=-2;j<=2;j++){
        const u=j*.398
        for(let k=0;k<2;k++){
          const y=.928+.486*k
          if(cloth){
            for(let i=0;i<2;i++){
              const c=tones[(j+k+i+2)%5]
              part('pole',u,y+.094+i*.182,.339,.189,.353,.189,c,Math.PI/2)
            }
          }else{
            if(k===1&&j<0){
              part('pottery',u,y,.336,.311,.344,.291,0x69422e)
            }else{
              const height=.183+.037*Math.cos(j*k*2+j)
              part('basket',u,y,.336,.372,height,.335,0xb58553)
              part('rice',u,y+height,.336,.31,.096,.291,j%2?0xe1bf94:0xc9864d)
            }
          }
        }
      }
      const colors=[0xf6deb3,0x998551,0xb27938,0xb66547]
      for(let j=0;j<4;j++){
        const u=(j-1.5)*.534
        art.shape('shade',x+side*.712,.895,d+u,.594,.704,1,0xe2d5bf,0,-Math.PI/2)
        if(cloth){
          for(let row=0;row<=j%3;row++) part('quilt',u,.967+.118*row,.704,.481,.143,.404,tones[(row+j)%5])
        }else{
          part('basket',u,.896,.713,.484,.242,.457,0xba8b54)
          part('rice',u,1.118,.713,.429,.136,.393,colors[j])
          if(j===2) part('timber',u+.032,1.181,.702,.092,.036,.253,pale,.283)
        }
      }
    }
  }
  function householdGoods(face,facade,d,l,side,household,wood,beam){
    if(!burnt){
      const type=Math.abs(Math.floor(d*3.7+face*11.2))%4
      doorstep(art,face,d-l*.311,side,true,type,.419,wood)
      for(const sign of [-1,1]){
        const u=face+side*.092
        const z=d+sign*.069
        art.shape('ring',u,1.311,z,.077,.112,.086,0x9d7e53,Math.PI/2)
        pole(u,1.355,z,.034,.074,.034,0xc2945e,0,0,Math.PI/2)
      }
    }
    jar(facade+side*.364,d-2,.92)
    jar(facade+side*.658,d-1.5,.67)
    if(burnt && household!==2){
      // What hung or stood by this family's door is still in its place.
      const ash=0x2a2320
      if(household===0) for(let row=0;row<6;row++){
        const z=d+.86+row*.19,h=.2+.09*(row*5%4)
        pole(facade,2.74-h/2,z,.012,h,.012,ash)
        if(row%2) art.shape('fruit',facade,2.7-h,z,.09,.08,.09,0x3b221a)
      }else if(household===1) for(let j=0;j<3;j++){
        const x=facade+side*.564,z=d+.81+j*.66
        if(j===1){jar(x,z,.94);continue}
        art.shape('bowl',x,0,z,.5,.22,.5,0x4d3529)
        for(let k=0;k<9;k++) rock(x+.36*Math.cos(k*2.4),.03,z+.3*Math.sin(k*2.4),.17,.04,.13,k%3?0x563a2c:0x7d5a45,k)
      }else{
        timber(facade,1.35,d+1.3,.074,.064,1.95,ash,0,.62)
        art.shape('linen',facade,1.05,d+.92,.3,.5,.018,0x3d4348,Math.PI/2)
      }
    }
    if(!burnt&&household===0){
      // Strings of persimmons curing under the eaves.
      for(let row=0;row<6;row++){
        const z=d+.86+row*.19
        const count=4+row%3
        pole(facade,2.74-count*.074,z,.012,count*.148,.012,0xb59763)
        for(let j=0;j<count;j++) art.shape('fruit',facade,2.62-j*.14,z,.124,.122,.129,j%3?0xc46522:0x993c13)
      }
    }else if(!burnt&&household===1){
      for(let j=0;j<3;j++) jar(facade+side*.564,d+.81+j*.66,.7+.24*j)
    }else if(household===2){
      for(let row=0;row<4;row++) for(let j=0;j<6-row;j++){
        const z=d+.55+(j+row*.5)*.21
        const length=.58+.094*Math.sin(row*12+j*7)
        const y=.511+row*.18+.009*Math.cos(j)
        const radius=.186+.018*Math.cos(j*3+row)
        pole(facade,y,z,radius,length,radius,beam,0,0,Math.PI/2)
        pole(facade+side*length*.5,y,z,radius*.87,.009,radius*.87,burnt?beam:j%3?0xcda87b:0x99704e,0,0,Math.PI/2)
      }
    }else if(!burnt){
      timber(facade,2.61,d+1.3,.074,.064,1.95,beam)
      for(let j=0;j<3;j++){
        art.shape('linen',facade,2.13,d+.73+j*.56,.52,.94,.018,j===1?0x8e5737:0x39505a,Math.PI/2)
      }
    }
  }
  function house(x,d,w,l,tile=false,enter=false,trade){
    const wood=burnt?0x3d322c:0x956644
    const beam=burnt?0x251f20:0x64412d
    shadow(x,d,w*1.55,l*1.55)
    const h=burnt?2.7:3.1
    if(enter){
      field.block(0,-2.85,w,.27)
      for(const s of [-1,1]){
        field.block(s*w/2,d,.23,l)
        field.block(s*2.63,3.55,2.76,.22)
        stucco(s*2.63,1.48,3.55,2.76,3,.2,wall)
        panel(s*2.58,3.42,false,1.78)
        panel(s*2.58,3.675,false,1.78)
        timber(s*1.305,1.5,3.55,.155,3,.35,beam)
        timber(s*2.63,.183,3.55,2.75,.346,.295,wood)
        timber(s*3.91,.18,d,.162,.34,l,wood)
        timber(s*3.915,2.596,d,.17,.124,l,wood)
        for(const z of [-.66,1.34]) timber(s*3.89,1.5,z,.197,3,.132,wood)
        for(const z of [-1.65,.35,2.35]) panel(s*4.13,z,true)
        for(const z of [-.66,1.34]) timber(s*4.07,1.5,z,.185,3,.136,beam)
        stucco(s*w/2,1.5,d,.2,3,l,wall)
        for(let k=0;k<3;k++) panel(s*(w/2-.135),-1.65+k*2,true)
      }
      stucco(0,1.5,-2.85,w,3,.2,wall)
      for(let j=0;j<18;j++) timber(0,.005,-2.66+.35*j,w,.035,.344,j%2?wood:0x876346)
      for(let j=-3;j<=3;j++) timber(j*1.2,2.819,d,.145,.208,l+.8,wood)
      for(const z of [-2.611,.459,3.332]){
        timber(0,2.713,z,7.927,.201,.207,beam)
        for(const sign of [-1,1]){
          timber(sign*3.643,2.581,z,.632,.146,.224,wood)
          timber(sign*3.739,2.487,z,.399,.087,.171,beam)
        }
      }
      for(let j=0;j<15&&!burnt;j++) timber(0,2.897,-2.631+j*.42,8.05,.058,.412,j%2?0x99724e:0x826043)
      timber(0,2.631,3.55,w+.17,.206,.389,wood)
      timber(0,2.507,3.55,2.823,.061,.331,beam)
      timber(0,.021,3.55,2.568,.072,.32,wood)
      for(const sign of [-1,1]){
        const u=sign*1.782
        // Open paired doors folded back against either side of the entrance.
        timber(u,1.251,3.749,.981,2.417,.097,beam)
        art?.shape('window',u,1.601,3.823,.882,1.519,.071,burnt?0x493934:0xd4b88c)
        for(const z of [-1,1]){
          timber(u+.449*z,1.244,3.864,.062,2.326,.064,wood)
          timber(u,.428+.321*z,3.843,.85,.067,.067,wood)
        }
        for(let j=-2;j<=2;j++) timber(u+j*.158,.436,3.824,.152,.523,.054,j%2?beam:wood)
        for(const y of [.25,2.104]){
          box(sign*1.343,y,3.916,.207,.078,.027,0x393331)
          for(const k of [-1,1]) pole(sign*1.343+.068*k,y,3.932,.022,.014,.022,0xb69c69,0,Math.PI/2)
        }
        timber(sign*1.177,1.257,3.633,.063,2.412,.069,wood)
        timber(sign*1.292,2.574,3.783,.412,.186,.42,beam)
      }
      for(const side of [-1,1]){
        panel(side*1.92,-2.72,false,2.05)
        panel(side*1.92,-2.98,false,2.05)
        timber(side*2.87,2.681,3.55,.306,.277,.464,beam)
      }
      breakfast()
    } else {
      field.block(x,d,w,l)
      const side=Math.sign(-x)
      const household=Math.abs(Math.round(x*11+d*7))%4
      const finish=burnt?wall:[0xe8cca2,0xceb68f,0xe5d5b4,0xd6b38c][household]
      const accent=burnt?beam:[0x97704d,0x835333,0xa17c58,0x754d36][household]
      const face=x+side*(w/2+.064)
      const facade=x+side*(w/2+.41)
      stucco(x,1.48,d,w,2.95,l,finish)
      footing(x,.19,d,w+.294,.394,l+.294,burnt?0x857968:0xc7bcb0)
      for(const k of [-1,1]){
        const z=d+k*l*.5
        timber(x,.439,z,w+.12,.139,.199,beam)
        timber(x,2.521,z,w+.14,.105,.158,accent)
        timber(x,1.49,z,.133,2.71,.17,beam)
        for(const sign of [-1,1]){
          const u=x+sign*w*.253
          if(k<0||household===1){
            panel(u,z+.067*k,false,1.52+household*.129,false,household%2?0xe3caa7:0xcbb494)
          }else{
            timber(u,1.49,z,.146,2.71,.148,beam)
            for(let j=-2;j<=2;j++) timber(u+j*.17,2.059,z+k*.059,.129,.36,.048,beam)
          }
        }
        timber(x+k*w*.5,.439,d,.2,.139,l+.18,beam)
      }
      for(let j=-1;j<=1;j++){
        if(trade&&j===0) continue
        const z=d+j*l*.317
        const width=j===0?1.907:1.596
        const shutter=(household===3&&j===1)||(household===1&&j===-1)
        if(shutter){
          for(let k=-4;k<=4;k++) timber(face,1.486,z+k*.178,.131,1.714,.173,k%2?wood:accent)
          for(const y of [.767,2.16]) timber(face+side*.07,y,z,.068,.084,1.683,beam)
        }else{
          const tint=j===0?0xffebc7:household%2?0xbea98a:0xead4ac
          panel(face,z,true,width,j===0,tint)
        }
      }
      for(const k of [-1,1]){
        const z=d+k*l*.159
        timber(face,1.477,z,.155,2.952,.152,beam)
        timber(face+side*.14,2.715,z,.531,.174,.224,accent)
        timber(face+side*.18,2.818,z,.655,.106,.313,beam)
        timber(face,.379,z,.256,.268,.252,0x96836a)
        // The back of the house looks out on the next alley.
        panel(x-side*(w*.5+.067),d+k*l*.224,true,1.772,false,0xbda584)
      }
      // On the pier between the first two bays, at reading height.
      if(street && !trade && Math.abs(x)<11) sheets.push([face+side*.081,1.52,d+l*.159+.42,side*Math.PI/2])
      timber(face,2.49,d,.177,.121,l,accent)
      timber(face,2.614,d,.14,.117,l,beam)
      timber(face+side*.19,.287,d,.589,.16,l*.913,beam)
      for(let j=-5;j<=5;j++) timber(face+side*.186,.39,d+j*l*.083,.63,.052,l*.083-.008,j%3?accent:wood)
      for(const j of [-2,-1,0,1,2]) timber(face+side*.359,.173,d+j*l*.202,.116,.322,.115,beam)
      if(art&&trade){
        store(face,d,side,trade)
        jar(facade+side*.439,d+2.032,.792)
      }else if(art){
        householdGoods(face,facade,d,l,side,household,wood,beam)
      }
    }
    for(const s of [-1,1]){
      timber(x,h-.282,d+s*l/2,w+.45,.202,.255,beam)
      timber(x+s*w/2,h-.282,d,.249,.201,l+.42,beam)
      for(const q of [-1,1]) timber(x+q*w/2,h/2,d+s*l/2,.25,h,.25,wood)
    }
    roof(x,d,w+1.8,l+1.65,h,tile)
    if(burnt) for(let i=0;i<14;i++) {
      const u=debris()-.5,v=debris()-.5
      timber(x+u*(w+3),.08,d+v*(l+3),.18,.14,debris()*2+.3,beam,debris()*3)
    }
  }
  function tree(x,d,s,earlyBloom=false){
    const pine=forest||Math.abs(x)>18
    // Keep the route seed in step with the eight original crown offsets.
    if(!pine) for(let i=0;i<16;i++) rand()
    art?.tree(x,d,s,pine,earlyBloom)
    trunks.push({x,d})
    shadow(x,d,3.6*s,3.6*s)
  }
  function campTent(x,d,kind,canvas,flap){
    field.block(x,d,4.2,4.6,2.3,false,'canvas')
    shadow(x,d,6,6)
    for(const side of [-1,1]){
      art?.shape('campCanvas',x+side*1.079,1.174,d,4.779,3.204,2,canvas,side*Math.PI/2,-.743)
      for(const offset of [-2.26,0,2.26]){
        timber(x+side*1.08,1.139,d+offset,3.212,.064,.083,wood,0,0,-side*.827)
        pole(x+side*2.195,.137,d+offset,.081,.31,.081,wood,0,0,-side*.156)
        for(let k=0;k<3;k++) pole(x+side*2.197,.164+k*.027,d+offset,.103,.024,.103,0xd6b070)
      }
      art?.shape('tentEnd',x,1.16,d+side*2.294,4.216,2.321,.58,canvas)
      if(side<0){
        art?.shape('tentEnd',x,.891,d-2.317,1.777,1.78,.22,flap)
        for(const sign of [-1,1]){
          pole(x+sign*.448,.896,d-2.347,.103,2.027,.082,0xc9b17f,0,0,.464*sign)
          for(let j=-1;j<=1;j++) pole(x+sign*(.448-j*.296),.896+j*.592,d-2.347,.132,.071,.13,beam,0,0,.464*sign)
        }
      }
      pole(x,1.18,d+side*2.39,.092,2.52,.092,beam)
    }
    timber(x,2.34,d,.13,.12,5.15,wood)
    if(art) tentSupplies(art,x,d,kind,jar)
  }
  function mountainPass(){
    const rng=random(218)
    const ridge=random(291)
    for(const side of [-1,1]){
      for(const d of [8,15,22,44,51,66]){
        const x=side*(12+rng()*2)
        const height=8+rng()*10
        field.block(x,d,9,6,height)
        shadow(x,d,15,13)
        for(let k=0;k<5;k++){
          const level=k/5
          // Keep the next cliff's collision bounds identical in headless builds.
          const z=d+rng()*2,yaw=rng()*.41
          art?.shape('granite',x+side*level*3,level*height,z,
            13-level*4,height*.68,12, k%2?0xb1ada2:0x969691,yaw,.12,side*.19)
        }
        // Roots start below the ledge so the trees follow the broken skyline.
        for(let i=0;i<4;i++){
          const u=x+side*(.6+ridge()*3.2),v=d-1.7+ridge()*4.6
          art?.tree(u,v,.61+ridge()*.68,true,false,.91*height)
        }
        for(let i=0;i<9;i++){
          const u=x-side*(3.7+ridge()*1.86),v=d-3+ridge()*6
          const size=.29+ridge()**2*1.38
          art?.shape('granite',u,.1*size,v,size*1.72,size,size*1.24,0x938877,ridge()*5,ridge()*.4)
          shadow(u,v,size*2.2,size*1.87)
        }
        tree(x+side*2,d+1,.93)
      }
    }
    // A timber crossing above the pass is visible on the way back down.
    if(art) passBridge(art)

    // A pair of lamps under the eaves marks the exit through the mist.
    const gate=74
    coveredRoof(art,0,gate,10.8,4.1,4.75,1.4,0x736f6a,false,beam,true)
    for(const side of [-1,1]){
      const x=side*4.1
      field.block(x,gate,.72,2.28,4.5,false,'wood')
      shadow(x,gate,2.1,3.6)
      for(const z of [gate-.81,gate+.81]){
        footing(x,.23,z,.71,.49,.71,0x928a7f)
        pole(x,2.36,z,.41,3.86,.41,wood)
        for(const y of [.54,3.75,4.04]) pole(x,y,z,.435,.102,.435,beam)
        timber(x-side*.69,3.67,z,2.03,.18,.19,wood,0,0,-side*.67)
      }
      timber(x,4.32,gate,.35,.39,3.65,beam)
      timber(0,4.3,gate+side*.81,9.92,.37,.34,wood)
      const lamp=side*2.86
      pole(lamp,3.94,gate-1.35,.036,1.32,.036,beam)
      art?.shape('lantern',lamp,3.06,gate-1.35,.39,.61,.39,0xffbb6d)
      for(const y of [2.77,3.35]) pole(lamp,y,gate-1.35,.43,.073,.43,beam)
      for(let i=0;i<5;i++) pole(lamp,2.86+i*.1,gate-1.35,.4,.014,.4,0xa5592b)
      art?.glow(lamp,3.06,gate-1.35,2.37,0xffaa4b,.42)
    }
  }
  function stall(x,d,cloth){
    field.block(x,d,2.3,3.9,1,false,'wood')
    marketStand(art,x,d,3.9,2.3,cloth,burnt,-Math.sign(x),true)
    shadow(x,d,4,5.2)
  }
  if(prison){
    field.overheadShot=corridorShot
    // Where the ceiling comes down on the night of the fire, and what catches
    // after that. `late` is how far the fire is by then. See blaze().
    place(field,{id:'rubble',kind:'barricade',x:0,d:-1.75,w:4.8,l:1.5,h:1.1,state:'down',staged:true})
    art?.fires.push(...[{x:.1,d:-1.9,size:1.5,far:44},{x:-1.45,d:-2.2,size:1.1,dim:true},{x:1.6,d:-2.25,size:1.2,dim:true},{x:.7,d:-1.5,y:1.9,size:.75,dim:true,late:.1},
      {x:-2.35,d:2.5,size:.95,dim:true,late:.35},{x:2.35,d:2.6,y:1.2,size:.8,dim:true,late:.5},{x:-2.35,d:7.5,size:.8,dim:true,late:.7},{x:2.05,d:27.4,size:.42,dim:true,early:true}]
      .map(fire=>({stage:'block',grow:0,...fire})))
    art?.shape('cellWall',0,3.38,16.5,13,.38,39,0x645b51)
    field.block(0,-2.96,13,.24)
    art?.shape('cellWall',0,1.65,-2.96,13,3.4,.24,0x988e80)
    for(const s of [-1,1]){
      timber(s*1.003,1.34,35.755,.14,2.693,.141,beam)
      art?.shape('cellWall',s*2.524,.125,16,.246,.277,41.427,0x938d82)
    }
    timber(0,2.647,35.774,2.231,.172,.144,beam)
    for(const s of [-1,1]){
      art?.shape('brick',s*5.76,1.58,16,.28,3.35,42,0x8b8881)
      field.block(s*5.76,16,.28,42)
      for(let i=0;i<8;i++){
        const d=i*5
        art?.shape('cellWall',s*4.18,1.54,d-2.5,3.36,3.2,.35,0xada598)
        timber(s*2.5,1.57,d-2.5,.35,3.24,.57,0x805a48)
        // Bars stop rounds. Each hinged panel is an object that can be opened.
        field.block(s*4.02,d-2.5,3.1,.35)
        for(const end of [-1,1]) field.block(s*2.59,d+end*1.53,.08,1.94,5,false,'metal')
        field.lintel(s*2.59,d,.08,1.12,5,2.05,'metal')
        const id=(s<0?'W':'E')+i
        place(field,{id:'cell'+id,kind:'gate',x:s*2.59,d,w:.08,l:1.12,hp:Infinity,
          surface:'metal',state:openCells.has(id)?'open':'barred',look:'cell'})
        if(art) cellFront(art,s,d)
        if(i && openCells.has(id)){
          art?.shape('mat',s*4.5,.02,d,1.4,.02,2.2,0x8f7f5c)
          art?.glow(s*5.03,2.4,d,2.43,0x7fbbe6,.28)
          continue
        }
        field.block(s*4.2,d,1.34,2.8,.62,false,'cloth')
        for(let slat=-4;slat<=4;slat++) timber(s*4,.327,d+slat*.325,1.6,.121,.317,slat%2?wood:beam)
        for(const sign of [-1,1]) timber(s*4+sign*.628,.151,d,.161,.303,2.839,beam)
        art?.shape('quilt',s*4,.449,d,1.336,.147,2.599,i%2?0x837b66:0x646766,.023*Math.sin(i))
        const side=i%2?1:-1
        art?.shape('quilt',s*4,.582,d+side*.98,1.156,.189,.488,0x998a76,.117*side)
        if((i+s)%3) art?.shape('quilt',s*4,.566,d-side*.826,1.298,.159,.754,0x676452,-.128*side)
        if((i+s)%4===0) art?.shape('pottery',s*3.179,0,d-side*1.516,.35,.342,.353,0x483d36)
        art?.shape('bowl',s*3.1,0,d-side*1.03,.29,.117,.29,0x9f9386)
        shadow(s*3.1,d-side*1.03,.49,.46)
        shadow(s*4,d,2.41,3.78)
        art?.glow(s*5.03,2.4,d,2.43,0x7fbbe6,.28)
      }
    }
    for(const {x,y,d} of corridorLamps.slice(0,6)){
      pole(0,2.93,d,.12,.25,.12,0x272525)
      pole(0,2.81,d,.47,.052,.47,0x373332)
      pole(0,2.56,d,.22,.026,.22,0x282628)
      for(let j=0;j<6;j++){
        const angle=j*Math.PI/3
        pole(.11*Math.cos(angle),2.68,d+.11*Math.sin(angle),.012,.25,.012,0x292628)
      }
      art?.lamp(x,y,d,0xffaa56)
      timber(0,3.13,d,5.5,.21,.26,beam)
    }
    crate(-1.62,21)
    crate(1.57,27,2)
    // The washtub outside Min-jae's cell.
    field.block(-1.95,16.35,.66,.66,.44,false,'wood')
    pole(-1.95,.2,16.35,.66,.4,.66,0x6b4b31)
    for(const y of [.09,.33]) pole(-1.95,y,16.35,.685,.035,.685,0x33261c)
    pole(-1.95,.404,16.35,.58,.008,.58,0x3f4a4c)
    shadow(-1.95,16.35,1,1)
    prisonYard(field,art)
    prisonDoors(field)
    return field
  }
  const village=index===4 && barricades==='hollow'
  // Spring Hollow lies where the map would have put another farm.
  countryside(field,art,index,village?(i,j)=>!i && j===-2:undefined,street?behind:undefined)
  if(village) springHollow(field,art)
  // The road continues past both ends of the story lane to the adjoining districts.
  if(!forest){
    for(const s of [-1,1]){
      house(s*8.7,79,7.2,7.3,true)
      house(s*8.8,89,7.1,6.5)
      house(s*9,-12,7.1,7.4)
      house(s*8.7,-23,7.2,7.3,true)
      for(const d of [75,85,-7,-18]) tree(s*4.32,d,1.23)
    }
  }
  if(home) house(0,.35,8,6.4,false,true)
  if(home && art) familyYard(art,burnt)
  places(field,art,index)
  if(home||street){
    if(!burnt && home){
      for(const s of [-1,1]){
        for(const end of [5.5,11.7]) pole(s*4.1,1.19,end,.09,2.38,.09,wood)
        timber(s*4.1,2.24,8.6,.024,.024,6.2,beam)
        for(let j=0;j<5;j++){
          const h=[.61,.91,1.052,.703,.97][(j+(s===1?2:0))%5]
          const z=6.33+j*1.12
          art?.shape('linen',s*4.1,2.24-h/2,z,j%2?.64:.793,h,.023,j%2?0x778389:0xe6d6ae,Math.PI/2)
          for(const k of [-1,1]) timber(s*4.1,2.232,z+k*.272,.053,.094,.028,0xae8551,0,k*.17)
        }
      }
    }
    for(const s of [-1,1]){
      const shops=s<0?{[street?30:34]:'藥房',57:'米穀商'}:{[street?48:45]:'布木店'}
      for(const d of (street?[3,12,21,30,39,48,57,66]:[9,34,45,57,67])){
        house(s*(8.8+rand()*.8),d,6.5,7.1,street||d===45,false,!burnt&&shops[d])
      }
      for(const d of [3,13,23,33,43,53,63]){
        const x=s*(16.7+Math.sin(d)*.43)
        house(x,d,6.07,7.51,d%3!==0)
        stucco(s*13,.67,d,.21,1.3,6.56,wall)
        footing(s*13,.173,d,.256,.359,6.61,0xaaa193)
        timber(s*13,1.316,d,.374,.075,6.68,beam)
        box(s*13,1.409,d,.454,.131,6.74,0x504c47)
        box(s*13,1.503,d,.282,.063,6.74,0x5c5b5a)
        field.block(s*13,d,.21,6.56,1.47)
      }
      for(let i=0;i<6;i++) tree(s*(4.6+rand()),13+i*10,1+rand()*.5,i%3===0)
      if(home) {
        field.block(s*3.3,20.7,.09,13.7,.96,true,'wood')
        for(let row=0;row<5;row++){
          // Leave a furrow for the two workers just inside the fence.
          if(!row && !burnt){
            box(s*3.58,.045,21,.55,.09,13,0x755432)
            box(s*4.74,.045,21,.26,.09,13,0x755432)
          }else box(s*(4+row*1.72),.045,21,1.6,.09,13,burnt?0x493d34:0x9e7f43)
          if(burnt) art?.crop(s*(4+row*1.72),21)
          // The first bed is half furrow, so its barley stands on the ribbons.
          else for(const side of row?[-.38,.38]:[-.42,.74]) (field.drills??=[]).push([s*(4+row*1.72)+side*s,15,27,.05])
        }
        for(let j=0;j<10;j++) pole(s*3.3,.47,14+j*1.5,.1,.97,.1,wood)
        for(const y of [.37,.78]){
          if(burnt){
            timber(s*3.3,y*.55,15.75,.09,.088,3.8,wood,0,-y*.22)
            timber(s*3.3,y*.59,22.71,.09,.088,9.6,wood,0,y*.085)
          }else timber(s*3.3,y,20.7,.09,.088,13.7,wood)
        }
        for(let i=0;i<6 && (burnt||s>0);i++){
          const height=(burnt?.24:.78)+i*.027
          pole(s*3.3,height,15.5,.18,.023,.17,burnt?0x49362b:0xc2a16e,0,.11*i)
        }
      }
    }
    stall(3.62,36,0x99402b)
    stall(-3.72,42,0x314c58)
    stall(3.5,51,0xa97632)
    crate(-3.8,32)
    crate(3.9,46,2)
    for(let i=0;i<7;i++){
      const d=i*10+4
      pole(-4.3,2.82,d,.18,5.7,.18,beam)
      timber(-4.3,5.3,d,1.8,.12,.15,wood)
      if(i<6) art?.wire(-4.8,5.44,d)
      trunks.push({x:-4.3,d})
    }
    for(const x of [-2.55,2.55]){
      pole(x,2.122,62,.384,3.62,.384,0x98442f)
      footing(x,.206,62,.656,.417,.656,0xb7ac96)
      for(const y of [.403,3.209,3.526]) pole(x,y,62,.46,.107,.46,0x426358)
      for(let j=0;j<3;j++){
        timber(x,3.375+j*.168,62,.54+j*.217,.159,.984+j*.493,j%2?0x934636:0x4e7462)
      }
    }
    timber(0,3.643,62,6.8,.239,.38,0x873c29)
    for(const y of [3.49,3.79]) timber(0,y,62,6.884,.072,.405,0x426050)
    for(let j=-6;j<=6;j++) timber(j*.366,3.713,62,.14,.241,.437,0xb08448)
    roof(0,62,7.7,2.65,4,true)
  } else {
    for(const s of [-1,1]){
      for(let i=0;i<23;i++){
        const x=s*(6.9+rand()*5),d=i*3.4
        const scale=.92+rand()*.9
        if(index===6 && (i%3!==0 || i===0)) continue
        if(index===4 && d<13) continue
        if(index===5 && i%4!==0) continue
        if(index===6){
          tree(s*14,d,scale)
          continue
        }
        if(index===4 && (s<0 && (Math.abs(d-18)<5||Math.abs(d-67)<5) || s>0 && (Math.abs(d-47)<5||d<17))) continue
        tree(x,d,scale)
        if(i%3===0) {
          coverStone(x,d,1.7,2.25,1.7,0x969687,Math.floor(rand()*4))
        }
      }
    }
    for(const [x,d] of [[-3,9],[3,16],[-2,23],[4,29],[-5,36],[1.6,42],[-3,49],[4,55],[-2,62],[3,69]]) {
      const pos=index===5?-x:x
      // The raid has to be able to look up the north road.
      if(d===42 && barricades===true) continue
      if((d%2===0)===(index===4)){
        crate(pos,d,d%4?1:2)
        crate(pos+Math.sign(pos)*1.64,d)
      } else {
        coverStone(pos,d,2.35,2.24,1.57,burnt?0x474444:0x736d60,Math.round(pos*13+d*7)%4)
        shadow(pos,d,5,4)
      }
    }
    if(index===4){
      // Stagger the breastworks on the two cross streets. Leave the centre
      // lane open to the courier, with vaultable cases at either shoulder.
      if(barricades){
        for(const side of [-1,1]){
          for(const [x,d] of [[17,30],[27,34],[39,30],[51,34],[61,30]]){
            crate(side*x,d)
            crate(side*x,d+Math.sign(d-32)*1.1,2)
          }
        }
      }
      campTent(-7,5,'kitchen',0xd6bb8b,0x72593f)
      campTent(7.4,7,'bedding',0x708089,0x444955)
      campTent(8.6,13,'stores',0xa69f74,0xb99664)
      // In the raid nothing stands in front of the gun at the crossroads.
      for(const d of barricades===true?[3]:[3,38]){
        // The bar is above a cook's eyes, so that whoever stirs can see into the pot.
        for(const side of [-1,1]) pole(-2+side*.666,.9,d,.075,2.13,.075,wood,0,0,side*.22)
        timber(-2,1.81,d,1.9,.08,.09,beam)
        if(art) kettleRig(art,-2,d)
        art?.shape('bowl',-2,.637,d,.691,.361,.691,0x372e27)
        pole(-2,1,d,.71,.055,.71,0x514946)
        art?.shape('broth',-2,1.029,d,.621,.01,.621,0xdaaa72)
        for(let j=0;j<8;j++){
          box(-2+Math.sin(j)*.186,1.027,d+.177*Math.cos(j*4),.074,.036,.042,j%2?0xe2d3b1:0x4e6027,j)
        }
        art?.steam.push({x:-2,d,y:1.04})
      }
    }
    if(index===5) mountainPass()
    if(index!==5) {
      house(-9,18,5.8,7)
      house(9,47,6,7,true)
      house(-9,67,6,7)
    }
    for(const d of barricades===true?[3,71]:[3,38,71]){
      fire(-2,d,.55)
      // The low stone ring blocks feet but leaves a clear line of fire.
      field.block(-2,d,1.16,1.16,.34)
      for(let i=0;i<5;i++){
        timber(-2+.08*Math.sin(i*3),.05+i*.022,d,.089,.086,.86,0x39261c,i*1.3)
      }
      if(forest){
        if(art) hearth(art,-2,d)
      }else{
        for(let i=0;i<9;i++) rock(-2+Math.sin(i*.7)*.68,.1,d+Math.cos(i*.7)*.68,.34,.3,.32,0x4c443c)
      }
    }
    if(index===6){
      for(const [x,d] of [[-8,6],[9,13],[8,27],[-10,35],[-9,53],[9,63]]){
        house(x,d,5.8,6.5)
      }
      for(const side of [-1,1]){
        const x=side*4.86
        field.block(x,11,1,1,4,false,'wood')
        timber(x,2.02,11,.38,4.1,.41,wood)
        timber(x-side*.77,3.33,11,2.64,.19,.28,beam,0,0,side*-.63)
        for(let k=0;k<7;k++) timber(x+side*(k*.39+.55),.61,11,.32,1.16+.24*Math.sin(k),.13,wood,0,0,.15)
      }
      timber(0,4.04,11,11.42,.36,.47,beam)
      timber(-.16,4.43,11,11.1,.24,.43,wood,0,0,-.046)
      for(let k=-6;k<=6;k++) timber(k*.79,4.56,11,.13,.14,1.87,beam,0,.47*Math.cos(k*3))
      for(const x of [-4.1,-1.1]){
        pole(x,.76,54,.086,1.52,.086,wood)
        art?.shape('lantern',x,1.66,54,.28,.4,.28,0xe69942)
        for(const y of [1.44,1.88]) pole(x,y,54,.32,.05,.32,beam)
        art?.glow(x,1.67,54,2.5,0xffae54,.9)
      }
      for(const s of [-1,1]){
        for(let i=0;i<5;i++){
          const u=s*(2.8+i*.73)
          pole(u,.74,74.8,.11,1.48,.11,beam)
          timber(u,.63,74.8,.67,.67,.12,wood,0,0,.11*i)
        }
        timber(s*4.14,1.19,74.8,3.45,.14,.19,wood)
      }
      jar(-3.5,73.1,.88)
      jar(-3.97,73.3,.58)
      timber(1.5,.16,73,2.12,.31,.48,beam,-.15)
      box(2.33,.32,73,.56,.18,.43,0x837c79,-.15)
    }
    if(index===5){
      for(const d of [14,31,52,67]){
        fire(6,d,1.1)
        field.block(6,d,1.5,1.5,.34)
      }
    }
  }
  if(index===4){
    // The schoolmaster's house, at the end of the southern lane.
    house(-94,-21,5.8,8)
    fire(-86.6,-18.4,.55)
    field.block(-86.6,-18.4,1.1,1.1,.34)
    if(art) hearth(art,-86.6,-18.4)
    // The thatch, if the soldiers get to it.
    if(art) for(const [x,d,y,size] of [[-92.8,-17.4,3.1,1.5],[-94.6,-20.4,4.1,1.9],[-92.4,-23,3,1.1]]) art.fires.push({x,d,y,size,stage:'farm',lit:false})
  }
  if(street) backLanes(field,art)
  if(street && art) declarations(art,sheets)
  // Drawn only once the view passes it the mission each frame.
  if(street && art?.scene) field.procession=multitude(field,art,trunks)
  return field
}
