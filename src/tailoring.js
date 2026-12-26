import * as THREE from 'three'

const {sin,cos,PI}=Math
const v=(x,y,z)=>new THREE.Vector3(x,y,z)
const smooth=THREE.MathUtils.smoothstep
const mix=THREE.MathUtils.lerp
const bell=u=>Math.exp(-u*u)
const dye=(color,scale)=>new THREE.Color(color).multiplyScalar(scale)

// Surface response baked beside the sewing pattern of each triangle.
export const finish={cotton:0,wool:1,leather:2,metal:3,canvas:4}

function use(batch,name,make){
  const previous=batch.finish
  batch.finish=finish[name]
  make()
  batch.finish=previous
}

// Rows run up the outside, over the edge and down the inside.
function sheet(batch,rows,colors){
  for(let j=1;j<rows.length;j++){
    const below=rows[j-1],above=rows[j]
    for(let i=1;i<below.length;i++){
      batch.triangle(below[i-1],below[i],above[i-1],colors[j-1])
      batch.triangle(below[i],above[i],above[i-1],colors[j-1])
    }
  }
}

// An open collar. Each row gives half breadth, depth and height. The front
// corners spread away from the throat and settle lower than the nape.
function collar(batch,color,rows,{gap,spread=0,drop=.03,lean=0}){
  const count=27
  const points=rows.map(([width,depth,y,shade=1],j)=>Array.from({length:count},(_,i)=>{
    const a=gap+(2*PI-2*gap)*i/(count-1)
    const front=Math.max(0,cos(a))**2
    const outer=1-j/(rows.length-1)
    const roll=.0025*sin(a*5+j)+.0018*sin(a*11)
    const p=v((width+roll)*sin(a)+Math.sign(sin(a))*spread*front*outer,
      y-drop*front+.006*(1-front)+.002*sin(a*3+1),
      (depth+roll)*cos(a)+lean*front*outer)
    p.shade=shade*(.94+.06*cos(a*7+j))
    return p
  }))
  sheet(batch,points,rows.map(([,,,shade=1])=>dye(color,mix(1,shade,.35))))
}

function button(batch,x,y,z,color=0x39291f,radius=.0095){
  use(batch,'metal',()=>{
    batch.loft(color,[x,y,z],[[-.003,radius*.9,radius*.9],[.001,radius,radius],
      [.0035,radius*.93,radius*.93],[.0025,radius*.66,radius*.66]],10,
    new THREE.Quaternion().setFromAxisAngle(v(1,0,0),PI/2))
    for(const side of [-1,1]) batch.box(0x1a1310,x+side*.0024,y,z+.0035,.0018,.0048,.002)
  })
}

function buttons(batch,color,x,heights,surface,tone){
  batch.binding(dye(color,1.05),[...heights.keys()].length?placket(x):[],.05,surface)
  batch.binding(dye(color,.5),placket(x-.026,.003),.005,surface)
  for(const y of heights){
    button(batch,x,y,surface(x,y)+.0095,tone)
    batch.binding(dye(color,.55),[[x+.021,y-.0012,.0072],[x+.013,y+.0006,.0074]],.0035,surface)
  }
}
const placket=(x,lift=.0045)=>[.472,.44,.41,.38,.35,.32,.29,.26,.23,.2,.17,.14,.11,.08,.05,.02,-.02,-.06,-.1,-.122]
  .map((y,i)=>[x+.0016*sin(i*1.7),y,lift])

// Bellows pocket with an uneven flap. The hem of the flap lifts at one
// corner and throws its own shadow on the patch below.
function pocket(batch,color,x,y,width,height,surface,seed,fastener=true){
  const lift=.004*sin(seed*7)
  const mid=y-height*.5
  batch.binding(dye(color,.48),[[x,y,.004],[x,mid,.005],[x,y-height-.004,.003]],width+.008,surface)
  batch.binding(dye(color,.95),[[x,y,.007],[x,y-height*.3,.014],[x,mid,.016],[x,y-height*.8,.014],[x,y-height,.007,width*.93]],width,surface)
  const flap=height*.42
  batch.binding(dye(color,.42),[[x,y-flap*.5,.017],[x,y-flap-.008,.015]],width*1.0,surface)
  batch.binding(dye(color,1.12),[[x,y+.01,.007],[x,y+.004,.015],[x,y-flap*.5,.023],
    [x+lift,y-flap*.86,.024,width*.97],[x+lift,y-flap*1.05,.02,width*.55]],width*1.06,surface)
  if(fastener) button(batch,x,y-flap*.78,surface(x,y-flap*.78)+.027,0x3d2c21,.0075)
}

// Uneven hand stitches cross a dart or the edge of a repair.
function mend(batch,path,surface,color=0xb99a69){
  for(let i=0;i<path.length;i++){
    const [x,y,angle=0]=path[i]
    const length=.0085+.004*sin(i*4.3)
    const dx=sin(angle+.3*sin(i*3))*length,dy=cos(angle+.3*sin(i*3))*length
    const at=(px,py)=>[px,py,surface(px,py)+.0055]
    batch.line(color,at(x-dx,y-dy),at(x+dx,y+dy),.0011,.0008,4)
  }
}

function patch(batch,color,x,y,width,height,surface,seed){
  batch.binding(color,[[x-.003,y+height*.5,.0035],[x+.002,y+height*.2,.005],[x-.001,y-height*.25,.005],[x+.002,y-height*.5,.0035]],width,surface)
  const stitches=[]
  for(let i=0;i<5;i++){
    const t=(i+.5)/5-.5
    stitches.push([x+t*width,y+height*.5,.1*seed],[x+t*width,y-height*.5,-.2],
      [x-width*.5,y+t*height,PI/2],[x+width*.5,y+t*height,PI/2+.2])
  }
  mend(batch,stitches,surface)
}

// A cartridge box on the waist belt, with its lid folded over the front.
function cartridgeBox(batch,x,y,surface,width=.052){
  const z=surface(x,y)
  use(batch,'leather',()=>{
    batch.box(0x3c271c,x,y-.008,z+.017,width,.056,.034,-x*.12)
    batch.box(0x5a3a27,x,y+.012,z+.021,width+.005,.026,.038,-x*.12)
    batch.box(0x2f1f17,x,y-.011,z+.036,.009,.034,.004,-x*.12)
  })
  button(batch,x,y-.012,z+.04,0x9b7a45,.0048)
}

function belt(batch,breadth,depth,y,surface,color=0x54341f){
  use(batch,'leather',()=>{
    batch.loft(color,[0,0,0],[
      [y-.024,breadth*.985,depth*.985,0,0,dye(color,.5)],[y-.02,breadth,depth],[y-.004,breadth+.003,depth+.003],
      [y+.018,breadth*.995,depth*.995],[y+.022,breadth*.975,depth*.975,0,0,dye(color,1.3)]
    ],28)
    // The tongue passes the keeper and hangs a little below the line.
    batch.binding(dye(color,1.12),[[.03,y,.011],[.07,y-.002,.012],[.098,y-.007,.01]],.034,surface)
  })
  use(batch,'metal',()=>{
    const z=surface(0,y)+.012
    for(const s of [-1,1]){
      batch.box(0x8f7040,s*.021,y,z,.005,.043,.005)
      batch.box(0x8f7040,0,y+s*.0205,z,.046,.005,.005)
    }
    batch.box(0xa88650,.004,y,z+.002,.036,.0035,.004)
  })
}

// Seong-ho wears a boxy brushed-wool field jacket with a turned collar.
function mentorJacket(batch,style,surface){
  const {coat}=style
  use(batch,'wool',()=>{
    buttons(batch,coat,.006,[.425,.345,.265,.185,.1,.02],surface)
    for(const side of [-1,1]){
      pocket(batch,coat,side*.105,.372,.094,.088,surface,side+2)
      pocket(batch,coat,side*.122,.082,.118,.128,surface,side+4)
      // The yoke seam runs over the shoulder blade and the armhole.
      batch.binding(dye(coat,.76),[[side*.045,.462,.003],[side*.09,.449,.003],[side*.14,.437,.003],[side*.182,.43,.003]],.005,surface)
    }
    patch(batch,dye(coat,1.24),.148,.262,.056,.062,surface,1)
    mend(batch,Array.from({length:7},(_,i)=>[-.075-.011*i,.452-.007*i,.35]),surface)
    collar(batch,coat,[[.139,.12,.494,.5],[.142,.123,.498,1.15],[.126,.112,.53,1],[.104,.094,.557,1.1],
      [.095,.086,.562,1.15],[.092,.083,.552,.6],[.1,.088,.505,.4]],{gap:.36,spread:.022,drop:.052,lean:.024})
  })
  collar(batch,0xcdbd9b,[[.098,.09,.518,.8],[.096,.089,.53,1],[.086,.08,.566,1.05],
    [.082,.076,.571,1.1],[.08,.074,.56,.7],[.084,.077,.516,.5]],{gap:.27,spread:.012,drop:.052,lean:.018})
  // The undershirt closes the throat behind both collars.
  collar(batch,0xb0a07f,[[.12,.108,.482],[.1,.092,.51],[.088,.08,.53,.8]],{gap:.004,drop:.05})
}

// Dong-wook's cotton tunic is lighter, belted and worn untucked.
function leeTunic(batch,style,surface){
  const {coat}=style
  buttons(batch,coat,.004,[.452,.392,.332,.272,.212,.152],surface,0x4c4038)
  pocket(batch,coat,-.1,.36,.083,.08,surface,5,false)
  for(const side of [-1,1]){
    batch.binding(dye(coat,.76),[[side*.05,.466,.003],[side*.1,.455,.003],[side*.15,.442,.003],[side*.185,.43,.003]],.005,surface)
    batch.binding(dye(coat,.55),[[side*.155,.02,.003],[side*.158,-.05,.004],[side*.16,-.122,.005]],.006,surface)
  }
  mend(batch,Array.from({length:6},(_,i)=>[.118+.003*i,.215-.011*i,1.4]),surface,0xc7b48b)
  collar(batch,coat,[[.116,.103,.497,.6],[.112,.1,.51,1],[.098,.089,.545,1.05],[.093,.085,.55,1.2],
    [.09,.082,.545,.6],[.096,.086,.5,.45]],{gap:.24,spread:.005,drop:.036,lean:.006})
  collar(batch,0xd6c9aa,[[.093,.085,.52,.8],[.09,.083,.54,1],[.084,.078,.563,1.05],
    [.08,.075,.565,1.1],[.079,.073,.55,.7]],{gap:.3,spread:.006,drop:.03,lean:.006})
  collar(batch,0xc0b08f,[[.116,.104,.488],[.098,.09,.515],[.087,.08,.535,.8]],{gap:.004,drop:.042})
  belt(batch,.214,.157,.082,surface)
}

// Buttoned tunics, waist belts and cartridge boxes follow the row of
// fighters photographed at Cheongsanri. Dyes vary from man to man.
function fighterTunic(batch,style,surface){
  const {coat}=style
  buttons(batch,coat,.002,[.44,.38,.32,.26,.2],surface,0x6b563a)
  for(const side of [-1,1]) pocket(batch,coat,side*.103,.366,.086,.074,surface,side+3)
  collar(batch,coat,[[.121,.108,.494,.6],[.116,.103,.51,1],[.1,.09,.542,1.05],[.094,.086,.547,1.2],
    [.091,.083,.54,.6],[.097,.087,.5,.45]],{gap:.12,spread:.002,drop:.034})
  belt(batch,.214,.157,.078,surface,0x4a2f20)
  for(const x of [-.135,-.077,.077,.135]) cartridgeBox(batch,x,.074,surface)
}

export function tailored(batch,style,surface){
  if(style.role==='mentor') mentorJacket(batch,style,surface)
  else if(style.role==='lee') leeTunic(batch,style,surface)
  else fighterTunic(batch,style,surface)
}

export function coatRings(style,hem){
  const seam=dye(style.coat,.62)
  // Seong-ho's jacket hangs straight from the chest. Do the others up at
  // the waist and let the skirt of the tunic kick out below the belt.
  return style.role==='mentor'?[
    [hem,.246,.178,0,0,seam],[hem+.008,.247,.18],[hem+.022,.243,.176],[-.075,.238,.17],[-.03,.234,.166],
    [.026,.229,.161],[.07,.226,.158],[.118,.222,.155],[.16,.219,.153],[.198,.217,.151],[.228,.217,.151],[.256,.217,.152]
  ]:[
    [hem,.249,.18,0,0,seam],[hem+.008,.249,.182],[hem+.022,.244,.176],[-.075,.234,.168],[-.04,.224,.163],
    [.026,.211,.153],[.07,.205,.148],[.1,.206,.149],[.139,.211,.154],[.16,.206,.15],[.198,.202,.145],[.228,.204,.146],[.256,.207,.149]
  ]
}

// The same route carries every satchel, so a hand can settle on the strap.
export function satchel(batch,style,bag=0x7b6a4c){
  const canvas=dye(bag,1)
  const dark=dye(bag,.5),light=dye(bag,1.2)
  use(batch,'canvas',()=>{
    batch.loft(canvas,[-.224,0,.012],[
      [-.107,.034,.084,0,0,dark],[-.101,.046,.1],[-.07,.053,.108],[-.02,.05,.106],[.03,.043,.1],[.05,.036,.092]
    ],14,null,.02)
    batch.loft(light,[-.226,0,.014],[
      [-.041,.056,.108,0,.004,dark],[-.037,.059,.112,0,.004],[-.005,.058,.112,0,.003],[.03,.052,.107],[.052,.043,.097],[.062,.026,.078]
    ],14,null,.015)
  })
  use(batch,'leather',()=>{
    for(const z of [-.022,.05]) batch.loft(0x553723,[-.279,0,z],[[-.069,.004,.008],[-.06,.008,.01],[-.02,.008,.01],[.03,.005,.01]],6)
    batch.binding(0x5b3b26,[[-.224,.05,.104],[-.224,.02,.128],[-.224,-.03,.132],[-.224,-.068,.122]],.022)
  })
  batch.box(0x9b7a45,-.224,-.045,.134,.026,.018,.006)
}

export function bootDetails(batch,color){
  use(batch,'leather',()=>{
    // Welt, toe seam and laces over a separate tongue.
    batch.binding(dye(color,.55),[[0,-.017,.137],[0,.004,.098],[0,.026,.071],[0,.042,.063]],.03)
    for(let i=0;i<5;i++){
      const t=i/4,y=mix(-.014,.037,t),z=mix(.135,.07,t**.8)
      batch.line(0x80694c,[-.02,y-.002,z-.009],[.021,y+.003,z-.008],.0021,.0021,4)
      batch.line(0x80694c,[.02,y-.002,z-.008],[-.02,y+.005,z-.009],.0018,.0018,4)
    }
  })
}

export function coatRoll(batch,color){
  const axis=new THREE.Quaternion().setFromAxisAngle(v(0,0,1),-PI/2)
  use(batch,'wool',()=>{
    batch.loft(color,[0,.235,-.168],[
      [-.192,.018,.02,0,0,dye(color,.4)],[-.196,.044,.047],[-.186,.054,.056],[-.115,.057,.059],[-.1,.049,.051],
      [-.086,.057,.059],[0,.06,.061],[.086,.057,.059],[.1,.049,.051],[.115,.057,.059],[.186,.055,.056],[.196,.043,.046,0,0,dye(color,.4)],[.192,.02,.02]
    ],16,axis,.05)
  })
  use(batch,'leather',()=>{
    for(const side of [-1,1]) batch.loft(0x5a3b27,[side*.1,.262,-.192],[[-.009,.046,.048],[-.007,.0515,.0535],[.007,.0515,.0535],[.009,.046,.048]],14,axis)
  })
}

// The coat laid over Dong-wook. It sags between the ribs and knees, slides
// down both flanks and gathers unevenly where it meets the ground.
export function layCoat(batch,color){
  const columns=36,rows=26
  const surface=(x,y)=>{
    const u=Math.min(1,Math.abs(x)/.33)
    const chest=.215-.035*smooth(-y,-.2,.45)
    const ridge=.018*bell((Math.abs(x)-.1)/.06)*smooth(-y,.05,.4)
    const fold=.011*sin(17*x+7*y+2*sin(5*y))+.008*sin(31*x-9*y)*u+.007*sin(13*y+6*x)
    return chest*Math.sqrt(Math.max(0,1-u**2.6))-.13*u**4+ridge+fold*(.45+.8*u)
  }
  use(batch,'wool',()=>{
    const grid=Array.from({length:rows+1},(_,j)=>Array.from({length:columns+1},(_,i)=>{
      const t=j/rows,u=i/columns*2-1
      const x=u*(.33+.035*t+.012*sin(9*t+4*u))
      const y=.45-1.03*t-.03*u*u*(1-t)+.014*sin(8*u)*t
      const edge=i===0||i===columns||j===0||j===rows
      const p=v(x,y,surface(x*.96,y)-(edge?.022:0))
      const drop=surface(x*.96,y)-.5*(surface(x*.96+.03,y)+surface(x*.96-.03,y))
      p.shade=Math.max(.5,Math.min(1.12,.95+17*drop))*(1-.25*Math.abs(u)**5)
      return p
    }))
    sheet(batch,grid.reverse(),Array(rows).fill(color))
    // Front opening, turned lapels and a flattened collar.
    batch.binding(dye(color,.42),[.3,.2,.1,0,-.1,-.2,-.3,-.4,-.5,-.565].map((y,i)=>[.022+.006*sin(i*2),y,.004]),.009,surface)
    for(const side of [-1,1]){
      batch.binding(dye(color,1.32),[[side*.12,.425,.012],[side*.105,.36,.016,.075],[side*.075,.29,.015,.07],[side*.032,.2,.008,.02]],.07,surface)
      batch.binding(dye(color,1.18),[[side*.03,.432,.018],[side*.08,.43,.02],[side*.145,.405,.014]],.055,surface)
    }
    for(const y of [.16,.04,-.08]) button(batch,.055,y,surface(.055,y)+.008,0x4b3c2c,.011)
    // One empty sleeve lies across the chest, the other down the side.
    batch.binding(dye(color,1.06),[[-.235,.335,.018,.12],[-.215,.24,.028,.125],[-.16,.15,.03,.12],[-.085,.075,.028,.112],[-.005,.015,.024,.105],[.045,-.02,.016,.1]],.11,surface)
    batch.binding(dye(color,.5),[[.038,-.014,.021],[.05,-.024,.012]],.1,surface)
    batch.binding(dye(color,1.04),[[.232,.33,.016,.115],[.25,.2,.024,.12],[.255,.06,.024,.115],[.25,-.09,.022,.108],[.243,-.19,.014,.1]],.11,surface)
  })
}

// Soft caps are sculpted in head millimetres with the rest of the hair and
// skin. The wool shares UV island 8, the peak island 9.
export function softCap({grid,point,style,section}){
  const {capDye,phase,cant=0,cap}=style
  const work=cap==='work'
  const wool=new THREE.Color(capDye)
  const shadow=wool.clone().multiplyScalar(.34)
  const lean=work?1:.35
  // Radius scale and rise above the sloping band.
  const rows=work?[
    [.985,-1,.3],[1.03,-1,.85],[1.045,9,1],[1.045,20,.92],[1.05,23,.45],[1.13,20,.74],[1.235,25,.94],[1.295,39,1.04],
    [1.285,56,1.06],[1.19,73,1.05],[1.0,86,1.03],[.72,94,1],[.4,98,1],[.12,99,.98],[.001,99,.95]
  ]:[
    [.985,-1,.3],[1.03,-1,.85],[1.04,11,1],[1.04,24,.9],[1.045,26,.5],[1.09,27,.9],[1.15,37,1.08],[1.155,47,1.05],
    [1.06,58,1],[.85,64,.98],[.55,66,.97],[.25,66,.96],[.001,66,.95]
  ]
  const [w0]=section(178)
  function base(a){
    const c=cos(a)
    return {x:(w0+2.5)*sin(a),y:181+(work?21:15)*c,z:c>0?123*c:121*c}
  }
  const last=rows.length-1
  grid(56,last,(t,r,i,j)=>{
    const a=(t-.5)*2*PI+PI
    const at=base(a)
    const [radius,rise,shade]=rows[j]
    const crown=smooth(j,4,7)
    const seam=Math.abs(cos(4*a+.2))**10*crown*(1-smooth(j,last-2,last))
    const fold=crown*(1-smooth(j,last-3,last))*(work?1:.4)
    const drape=sin(3*a+phase)+.7*sin(5*a-phase*2+j*.35)+.45*sin(11*a+j*.6)
    const spread=radius+fold*(.021*drape)-.009*seam+.05*fold*Math.max(0,-cos(a))*lean
    let y=at.y-(1-.62*crown)*0+rise-crown*.52*(at.y-181)+fold*3.4*drape-1.1*seam
    // The crown slumps toward the low side of the cant and over the peak.
    y+=crown*lean*(-7*cos(a)*Math.min(1,radius)-9*cant*7*sin(a)*Math.min(1,radius))
    const x=at.x*spread+crown*lean*(9*Math.sign(cant||1)*(.4+Math.abs(cant)*4))
    y+=cant*x*.5
    const tone=wool.clone().multiplyScalar(shade*(1-.42*seam**3)*(1+.06*drape*fold))
    point(x,y,at.z*spread+crown*3*lean,tone,null,[8+t,j/last])
  })
  // A stitched cloth peak, thick at the rim and bowed over the brow.
  const reach=work?63:47
  const hard=!work
  const cloth=hard?new THREE.Color(0x2a221e):wool.clone().multiplyScalar(.96)
  grid(24,9,(t,r,i,j)=>{
    const u=t*2-1
    const a=u*1.13
    const at=base(a)
    const under=j>5
    const out=under?(9-j)/4:Math.min(1,j/4.6)
    const length=reach*Math.max(.02,1-u*u*u*u)**.55*(1-.18*u*u)
    const x=at.x*1.045+u*out*length*.23
    const z=at.z*1.045+out*length*(1-.13*u*u)
    const y=at.y+4-out*(work?17:12+4*u*u)-7*out*u*u-(under?3.4:0)+(j===5?-1.6:0)+cant*x*.5
    const edge=j===5||j===4
    const tone=(under?shadow:cloth).clone().multiplyScalar(edge&&!hard?1.2:1-.18*(1-out)*Number(!under))
    point(x,y,z,tone,null,[hard?9.5:9+t*.3,out])
  },true)
  if(work) grid(10,3,(t,r)=>{
    const a=t*2*PI
    const slump=9*Math.sign(cant||1)*(.4+Math.abs(cant)*4)
    point(slump+7*sin(a)*cos(r*1.5),279.5+3.4*sin(r*1.5)+cant*slump*.5,3+7*cos(a)*cos(r*1.5),wool,null,[8.1+t*.05,.5])
  },true)
}

// Loose locks under the caps. Every lock tapers to a point and follows the
// skull, so the outline breaks at the temple, ear and nape.
export function looseHair({grid,point,style,section,locks}){
  const {role,phase}=style
  const grey=role==='mentor'
  function lock(a0,y0,length,width,sweep,lift,seed){
    const tint=locks.clone().multiplyScalar(1.05+.4*sin(seed*2.7))
    if(grey) tint.lerp(new THREE.Color(0xa39c93),.3+.55*sin(seed*5.1)**2)
    grid(2,7,(u,r)=>{
      const spread=(u-.5)*width*(1-r**2.2)*(.55+.45*Math.min(1,r*5))
      const a=a0+sweep*r**1.4+.02*sin(5*r+seed)+spread/100
      const y=y0-length*r
      const [w,f,b]=section(y)
      const c=cos(a)
      const plane=c+Math.max(0,c)*(1-c*c)*(.203+.086*bell((y-113)/41))
      const rise=lift*(.45+sin(PI*Math.min(1,r*.9)))+2.4+(u===.5?1.3:0)
      const shade=.72+.5*r
      point((w+rise)*sin(a),y+1.5*sin(seed+3*r),mix(b,f,(1+plane)*.5)+rise*c,
        tint.clone().multiplyScalar(u===.5?shade*1.12:shade*.86),null,[4.5+a/(2*PI),.33+.4*r])
    },true)
  }
  const n=k=>.5+.5*sin(k*12.9898+phase*3.1)
  if(grey){
    // Brushed back over the ears, longer at the collar.
    for(const side of [-1,1]) for(let k=0;k<26;k++){
      const t=k/25
      lock(side*(1.02+.86*t),184-12*t+5*n(k),mix(37,60,t)+17*n(k+3),6+3*n(k+7),side*(.17+.2*n(k+5)),2.2+2.5*n(k+1),k+side)
    }
    for(let k=0;k<30;k++) lock(PI+(k/29-.5)*2.5,162+6*n(k),62+24*n(k+4),8,.09*sin(k*3),3+3*n(k),k+60)
    return
  }
  if(role!=='lee'){
    for(const side of [-1,1]) for(let k=0;k<9;k++) lock(side*(1.17+.05*k),180,30+20*n(k),6,side*.1,1.5+2*n(k),k)
    return
  }
  // An uneven fringe pushed aside by the cap, clear of both pupils.
  for(let k=0;k<21;k++){
    const t=k/20
    const a=-.68+1.36*t
    const centre=bell((a+.1)/.2)
    lock(a,203+3*n(k),23+15*n(k+2)+9*centre,8+4*n(k+4),(a<-.08?-.13:.17)*(.5+n(k+9)),2.5+3.6*n(k+1),k)
  }
  for(const side of [-1,1]) for(let k=0;k<20;k++){
    const t=k/19
    lock(side*(.8+1.0*t),190-9*t,mix(33,66,bell((t-.42)/.34))+17*n(k+3),7+3*n(k),side*.09*(n(k+6)-.2),2+3.4*n(k+2),k+30)
  }
  for(let k=0;k<28;k++) lock(PI+(k/27-.5)*2.5,162+7*n(k),53+27*n(k+4),8.5,.14*sin(k*5),2.5+4*n(k),k+90)
}

// A cropped moustache and chin tuft, sharing the lip and jaw weights.
export function greyWhiskers({grid,point,feature}){
  const hair=(x0,y0,dx,dy,length,seed,upper)=>{
    const edge=feature(Math.asin(x0/98),y0,upper)
    const tint=new THREE.Color(0x4a4039).lerp(new THREE.Color(0xb9b1a5),.38+.6*sin(seed*7.7)**2)
    grid(1,3,(t,r)=>{
      const w=(t-.5)*1.5*(1-r*.85)
      point(edge.x+dx*length*r+w*dy,edge.y+dy*length*r+w*Math.abs(dx),edge.z+.5+2.6*sin(PI*(.2+.6*r)),
        tint,edge.weights,[4+seed*.013+t*.004,.3+.5*r])
    },true)
    grid(1,3,(t,r)=>{
      const w=(t-.5)*1.5*(1-r*.85)
      point(edge.x+dx*length*r+w*dy,edge.y+dy*length*r+w*Math.abs(dx),edge.z+.5+2.6*sin(PI*(.2+.6*r)),
        tint,edge.weights,[4+seed*.013+t*.004,.3+.5*r])
    })
  }
  for(let k=0;k<84;k++){
    const side=k%2?1:-1
    const t=Math.floor(k/2)/41
    const x=side*(2+27*t)
    const out=side*(.35+.6*t)
    hair(x,78-3*t+4*sin(k*9.1)-7*t*t,out,-.83+.25*t,8+4*sin(k*3.7)**2,k,true)
  }
  for(let k=0;k<54;k++){
    const x=19*sin(k*2.399)*Math.sqrt((k+.5)/54)
    hair(x,38-13*Math.abs(sin(k*1.31)),-x*.012+.12*sin(k*5),-1,9+7*sin(k*3.1)**2,k+100,false)
  }
}
