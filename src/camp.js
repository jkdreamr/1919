import * as T from 'three'
import {random} from './field.js'
import {coveredRoof} from './districts.js'

const hemp=0xb69a69,iron=0x373738,oak=0x71442c,beam=0x482a20

export function campFinishes(geometries,surfaces,tex){
  geometries.campMat=new T.CylinderGeometry(.5,.495,1,16)
  surfaces.campMat=surfaces.mat

  // Each half of the fly is held at three ribs. Leave the ridgeline and
  // ground edge fixed while the unsupported cloth sinks into two shallow bays.
  const cloth=new T.PlaneGeometry(1,1,24,10)
  const {position,uv}=cloth.attributes
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    const slack=Math.abs(Math.sin(u*Math.PI*2))*Math.sin(v*Math.PI)
    const fold=.012*Math.sin(43*u+7*v)+.008*Math.sin(53*u-4*v)
    position.setZ(i,slack*(fold-.048))
  }
  cloth.computeVertexNormals()
  geometries.campCanvas=cloth

  // Offset the grime, replacement strips and hand-sewn patches separately
  // for each face. Reuse the linen scan without altering the village awnings.
  const material=new T.MeshLambertMaterial({map:tex.linen,side:T.DoubleSide})
  material.onBeforeCompile=shader=>{
    shader.uniforms.wear={value:tex.weathering}
    shader.vertexShader='varying vec2 panel;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      panel=fract(instanceMatrix[3].xz*vec2(.319,.273));
    `)
    shader.fragmentShader='uniform sampler2D wear; varying vec2 panel;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 st=vMapUv;
      vec3 stain=texture2D(wear,st*1.34+panel).rgb;
      vec2 thread=st+.008*(stain.rb-.5);
      float strip=thread.x*6.;
      vec3 flax=texture2D(map,thread*vec2(3.,2.)+panel).rgb;
      float fade=fract(4.7*panel.x+floor(strip)*.61);
      float seam=1.-smoothstep(.007,.037,abs(fract(strip+.5)-.5));
      float hem=1.-smoothstep(.016,.019,abs(thread.y-.081));
      float mud=1.-smoothstep(.02,.26,st.y+.18*(stain.r-.45));
      vec3 dye=mix(vec3(.79,.74,.67),vec3(1.12,1.09,1.04),fade);
      dye*=1.-.32*seam-.31*hem;
      dye*=mix(vec3(1.),vec3(.47,.39,.31),mud);
      dye*=.68+.44*stain.g+.23*stain.b;

      vec2 mend=thread-(.21+.58*panel);
      mend.x+=mend.y*(panel.y-.5)*.39;
      vec2 edge=abs(mend)-vec2(.042+.048*panel.y,.058+.048*panel.x);
      float cut=max(edge.x,edge.y);
      float stitch=1.-smoothstep(.001,.0035,abs(cut+.006));
      float dash=smoothstep(-.3,.3,sin(554.*(mend.x+mend.y)));
      vec3 scrap=mix(vec3(.53,.49,.44),vec3(1.39,1.27,1.06),step(.55,panel.y));
      dye=mix(dye,scrap,1.-smoothstep(-.001,.001,cut));
      dye*=1.-.4*(1.-smoothstep(.001,.003,abs(cut)));
      dye+=stitch*dash*.39;
      diffuseColor.rgb*=dye*(.51+1.05*flax);
    `)
  }
  surfaces.campCanvas=material
}

// The wooden cases still fill each 1.6 x 1.1 x .9 m tier. Build the lid
// from boards and keep every raised strap below the vault and sight line.
export function supplyCases(art,x,d,count){
  const board=(...args)=>art.shape('timber',...args)
  const pin=(...args)=>art.shape('pole',...args)
  const rng=random(Math.round(137*x+991*d))
  const pine=[0xc99b67,0xb18456,0xd1ad7b,0x987449,0xbc9165]
  const grey=[0x978875,0xa39c85,0x817568,0xb7ab96,0x988d78]
  const planks=colors=>colors[Math.floor(rng()*colors.length)]
  for(let tier=0;tier<count;tier++){
    const y=.45+tier*.9
    // Alternate construction across each pair and on the upper tier.
    const style=(d+Math.floor(Math.abs(x)*.75)+Number(x<0)+2*tier)%3
    const strapped=style===1,cleated=style===2
    const colors=strapped?grey:pine
    const batten=cleated?0xc4a478:0x875e3b
    // Recessed backing closes the narrow joints against light from behind.
    board(x,y-.013,d,1.532,.854,1.064,beam)
    for(let row=-2;row<=2;row++){
      board(x,y+row*.157,d,1.55,.153,1.08,planks(colors))
      board(x,y+.418,d+row*.22,1.585,.06,.215,planks(colors))
    }
    board(x,y-.41,d,1.58,.078,1.09,0x70523e)
    for(const side of [-1,1]){
      const face=d+side*.55
      board(x+side*.65,y-.02,d,.109,.835,1.11,batten)
      if(style===0){
        const tilt=x<0?-.49:.49
        board(x,y,face,1.39,.093,.05,0xd6ad76,0,0,tilt)
      }else{
        // A bent rope grip on the packing chest, an iron pull on the trunk.
        const grip=strapped?0x57514a:hemp
        const pull=face+side*.017
        for(const end of [-1,1]){
          board(x+end*.173,y+.16,face,.062,.098,.048,iron)
          pin(x+end*.173,y+.178,face+side*.026,.018,.016,.018,0xaf9878,0,Math.PI/2)
          pin(x+end*.147,y+.116,pull,.03,.091,.03,grip,0,0,-end*.65)
          pin(x+end*.094,y+.072,pull,.03,.078,.03,grip,0,0,-end*1.264)
        }
        pin(x,y+.061,pull,.034,.13,.034,grip,0,0,Math.PI/2)
      }
      for(const end of [-1,1]){
        const u=x+end*.65
        if(strapped) board(u,y-.004,face+side*.012,.072,.88,.018,0x5d5752)
        if(cleated) board(x,y+end*.311,face,1.56,.077,.05,batten)
        for(const sign of [-1,1]){
          const depth=style===0?.56:.575
          pin(u,y+sign*.311,d+side*depth,.032,.018,.032,strapped?0xa59475:iron,0,Math.PI/2)
        }
      }
      if(strapped) board(x+side*.65,y+.442,d,.072,.016,1.14,0x5d5752)
    }
  }
}

// A forked jige (back carrier) rests against the gable. The lower forks
// carry split firewood held together with two hemp ties.
function woodCarrier(art,x,d){
  const pole=(...args)=>art.shape('pole',...args)
  for(const side of [-1,1]){
    pole(x+side*.217,.664,d,.065,1.39,.066,oak,0,-.15,side*.17)
    pole(x+side*.248,.477,d-.16,.061,.44,.061,oak,0,.98,side*.17)
    for(const y of [.39,.98]){
      const u=x+side*(.217-(y-.664)*.17)
      for(let i=-1;i<=1;i++){
        pole(u,y+i*.025,d+(y-.664)*.15,.095,.023,.093,hemp,0,-.15,side*.17)
      }
    }
  }
  for(const y of [.39,.68,.98]){
    art.shape('timber',x,y,d+(y-.664)*.15-.023,.74-y*.3,.062,.047,0xac7742)
  }
  const rng=random(337)
  for(let row=0;row<4;row++){
    for(let col=0;col<2;col++){
      pole(x+rng()*.09-.05,.613+row*.102,d-.103-col*.105,.109,.83+rng()*.28,.112,
        col===row%2?0x784628:0xac7c4a,0,0,Math.PI/2+rng()*.09-.045)
    }
  }
  for(const side of [-1,1]){
    const u=x+side*.184
    pole(u,.762,d-.277,.025,.489,.023,hemp,0,.05,side*.095)
    pole(u,.988,d-.132,.025,.31,.025,hemp,0,1.59)
  }
  art.shadow(x,d-.1,1.27,.98)
}

export function tentSupplies(art,x,d,kind,jar){
  const pole=(...args)=>art.shape('pole',...args)
  const front=d-2.48
  // Tie the projecting ridge to the two uprights.
  for(const side of [-1,1]){
    for(let i=-1;i<=1;i++){
      pole(x,2.332,d+side*(2.39+.035*i),.192,.033,.192,hemp,0,Math.PI/2)
    }
  }
  if(kind==='kitchen'){
    woodCarrier(art,x+.98,front-.06)
    jar(x-1.24,d-2.82,.84)
    jar(x-1.77,front-.06,.61)
    art.shape('basket',x+1.799,0,front-.116,.466,.395,.463,0xc6a371)
    art.shape('rice',x+1.799,.381,front-.116,.403,.12,.398,0xcfb493)
  }else if(kind==='bedding'){
    for(const [i,color] of [0x545767,0x8d624d,0xd7c598].entries()){
      art.shape('quilt',x-1.451,.102+i*.171,front-.17,.82,.204,.544,color,.17-i*.135)
    }
    // A tightly rolled sleeping mat and its bindings.
    const roll=(offset,width,size,color)=>art.shape('campMat',x-1.45+offset,.703,front-.15,size,width,size,color,0,0,Math.PI/2)
    roll(0,.96,.362,0xe4be8d)
    for(const sign of [-1,1]){
      roll(sign*.268,.043,.379,0x5a4934)
      roll(sign*.48,.008,.132,beam)
    }
    art.shadow(x-1.451,front-.15,1.54,1.16)
    jar(x+1.32,front-.152,.67)
  }else{
    jar(x+1.426,front-.177,1.04)
    art.shape('basket',x-1.366,0,front-.126,.728,.477,.673,0xb88e4e)
    for(let i=0;i<5;i++){
      pole(x-1.61+i*.119,.481,front-.127,.11,.565,.112,i%2?oak:0xb98253,0,.14*Math.cos(i),.31-i*.136)
    }
    art.shadow(x-1.366,front-.126,1.15,1.08)
  }
}

export function kettleRig(art,x,d){
  const pole=(...args)=>art.shape('pole',...args)
  // An iron bail bears on the rim, with a short link up to the crossbar.
  pole(x,1.5,d,.026,.6,.026,iron)
  for(const side of [-1,1]){
    pole(x+side*.165,1.111,d,.026,.416,.026,iron,0,0,side*.956)
    pole(x+side*.333,.994,d,.066,.08,.066,iron)
    for(let i=-1;i<=1;i++){
      pole(x+side*.463+i*.033,1.809,d,.145,.031,.145,hemp,0,0,Math.PI/2)
    }
  }
  if(d===3){
    pole(x-.883,1.802,d,.128,.045,.127,hemp,0,0,Math.PI/2)
    pole(x-.884,1.55,d-.028,.012,.5,.012,hemp)
    pole(x-.885,1.099,d-.055,.031,.455,.031,0xcf9052,0,0,-.094)
    art.shape('bowl',x-.905,.844,d-.077,.122,.061,.151,0xb47f4f,0,-1.134)
  }else{
    art.shape('linen',x+.8,1.622,d-.059,.284,.469,.012,0x788691)
  }
}

// Bed the stones unevenly around the existing flame and foot blocker.
export function hearth(art,x,d){
  const rng=random(841*d)
  // Snow doesn't last under a fire, and what it melted into is soot.
  for(const [i,w] of [2.7,1.9,1.6,1.4].entries()) art.shape('shade',x+.05*Math.sin(i*2),.012+.004*i,d+.05*Math.cos(i*2),w,w*.94,1,0xffffff,0,-Math.PI/2)
  art.shape('cobble',x,.004,d,1.16,.075,1.16,0x2b2521,.4)
  for(let i=0;i<13;i++){
    const a=(i+rng()*.22)*Math.PI*2/13
    const radius=.593+.072*rng()
    const height=.17+.155*rng()
    art.shape('cobble',x+Math.sin(a)*radius,height*.312,d+Math.cos(a)*radius,
      .296+.134*rng(),height,.23+.11*rng(),i%2?0x887764:0x776f63,-a,rng()*.36,.26-rng()*.55)
  }
  for(let i=0;i<16;i++){
    const a=rng()*Math.PI*2
    const radius=.24+.52*rng()
    art.shape('gravel',x+Math.sin(a)*radius,.013,d+Math.cos(a)*radius,
      .09+.17*rng(),.041+.042*rng(),.121,i%3?0x3e342d:0x89786a,a)
  }
}

// Timber trestle with knee braces, rail stays and a thatched lookout
// above the wet pass. Everything rests on or above the existing supports.
export function passBridge(art){
  const timber=(...args)=>art.shape('timber',...args)
  const rng=random(926)
  for(const side of [-1,1]){
    const rail=17+side*.89
    timber(0,6.15,17+side*.84,23,.36,.28,beam)
    timber(side*7.5,4.16,17,6,.41,.52,oak,0,0,-side*.74)
    timber(side*9.36,3.1,17,.48,6.2,.54,beam)
    timber(side*6.58,5,17,.34,.27,2.19,beam)
    timber(side*5.37,6.08,17,.51,.29,2.21,oak)
    for(const edge of [-1,1]){
      timber(side*7.13,5.53,17+edge*.84,1.6,.18,.207,oak,0,0,side*.752)
    }
    for(let i=-10;i<=10;i+=2){
      const height=1.28+.16*rng()
      timber(i,6.29+height*.5,rail,.12,height,.12,beam,0,0,.056*rng()-.028)
      art.shape('pole',i,7.445,rail,.216,.124,.216,hemp,0,0,.08)
      if(i<10){
        const tilt=i%4?.438:-.438
        timber(i+1,6.956,rail,2.218,.097,.101,oak,0,0,tilt)
      }
    }
    timber(0,7.49,rail,22,.12,.13,oak)
    timber(0,6.579,rail,22,.099,.115,beam)
    for(const u of [3,5]){
      art.shape('mat',u,7.028,rail,1.95,.86,.01,0xd1a96f,0,0,.03*rng())
    }
    for(const end of [-1,1]){
      timber(4+end*2,8.063,rail,.133,1.378,.133,oak)
      timber(4+end*1.729,8.414,rail,.843,.092,.101,beam,0,0,-end*.767)
    }
    timber(4,8.693,rail,4.52,.14,.148,beam)
  }
  coveredRoof(art,4,17,5.08,2.98,8.917,.847,0xbc985e,true,beam)
  for(let i=-32;i<=32;i++){
    timber(i*.34,6.39,17+.081*(rng()-.5),.319,.14,2.18+.273*rng(),i%3?oak:beam)
  }
}
