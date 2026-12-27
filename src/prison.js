import * as T from 'three'
import {physical} from './surfaces.js'

// Packed linear texture of hand-cut slabs. RG stores the two tangent slopes,
// B the stone value including occlusion in the joints. Alpha carries boot
// scuffs and plaster chips on a longer repeat. Load only on arrival.
function flagstone(){
  const map=new T.TextureLoader().load('/surfaces/flagstone.webp',loaded=>{
    // Reallocate immutable storage if a frame used the 1px fallback.
    loaded.dispose()
    loaded.needsUpdate=true
  })
  map.image=new ImageData(new Uint8ClampedArray([128,128,142,192]),1,1)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

export function prisonFloor(textures,quality){
  const map=textures.flagstone??=flagstone()
  return physical(quality,{
    key:'flagstone',at:'floorAt',uniforms:{flags:{value:map},weathering:{value:textures.weathering}},
    head:'varying vec2 floorAt;\n',
    vertex:'floorAt=(modelMatrix*vec4(position,1.)).xz*vec2(1.,-1.);',
    surface:`
      vec2 p=floorAt;
      vec3 slab=texture2D(flags,p/4.8+vec2(.5,.12)).rgb;
      float scuffs=texture2D(flags,p/vec2(4.8,9.6)+vec2(.5,.27)).a-.753;
      vec3 stains=texture2D(weathering,p*.133).rgb;
      vec3 grit=texture2D(weathering,p*.83).rgb;
      vec3 grain=texture2D(weathering,p*5.3).rgb;
      float close=1.-smoothstep(1.,5.,length(vViewPosition));
      float x=abs(p.x);
      float curb=abs(2.51-x);
      float door=min(35.91-p.y,p.y+2.84);
      float edge=min(curb-.12,door);
      float dirt=1.-smoothstep(.04,.76,edge+.28*(grit.r-.5));
      float wet=smoothstep(.525,.74,.84*stains.r+.34*grit.b+.18*dirt);
      float face=smoothstep(.16,.57,slab.b);
      float dust=(.66+.66*stains.b)*(.73+.54*grit.g)*mix(1.,.72+.56*grain.g,close);
      float ao=.34+.66*smoothstep(-.02,.42,edge);
      diffuseColor.rgb=vec3(.332,.3,.266)*slab.b*dust*mix(vec3(1.),vec3(.61,.48,.34),dirt*stains.g);
      // A century of boots has polished a lane down the middle of the hall.
      float lane=(1.-smoothstep(.5,1.7,x+.8*(stains.b-.5)))*face;
      diffuseColor.rgb*=1.-.34*wet;
      diffuseColor.rgb*=max(.41,1.+scuffs*(.27+1.25*stains.g+1.65*dirt)*step(x,2.4));
      slope=(slab.rg*2.-1.)*.8+(grit.rg-.5)*.1+(grain.rg-.5)*.3*close*(1.-.7*wet);
      rough=mix(.84-.24*lane*grit.g,.16+.2*grain.r,wet*face);
      cavity=ao*(.4+.6*face);
      gloss=.4;
      // Cool light from the high windows interrupted by the bars. Leave
      // specular reflections to the actual lights (including broken bulbs).
      float shaft=abs(mod(p.y+.36*(5.6-x)+2.5,5.)-2.5);
      float spread=1.-smoothstep(.62,1.12,shaft);
      float barUV=(p.y+.36*(2.55-x))/.26;
      float bars=smoothstep(.035,.31,abs(fract(barUV)-.5));
      bars=mix(bars,.66,smoothstep(.08,.43,fwidth(barUV)));
      float strength=.59+.41*sin(floor((p.y+.36*(5.6-x)+2.5)/5.)*3.94+sign(p.x)*1.24);
      float window=spread*smoothstep(.2,2.18,x)*(.22+.78*bars)*strength;
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(.16,.29,.46)*window;
    `
  })
}

// Long straps, turned hinge pins and rounded rivets use the same metal.
// Project the wear in metres so a lock and a three-metre bar have the
// same scale of pitting. The outside corners have lost their blacking.
function forgedIron(textures,quality){
  return physical(quality,{
    key:'iron',at:'ironAt',uniforms:{weathering:{value:textures.weathering}},
    head:`
      varying vec3 ironPoint;
      varying vec4 ironFace;
      varying vec2 ironAt;
    `,
    vertex:`
      ironPoint=(instanceMatrix*vec4(position,1.)).xyz;
      vec3 dimensions=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec2 spans=abs(normal.y)>.5?dimensions.xz:(abs(normal.x)>.5?dimensions.zy:dimensions.xy);
      ironFace=vec4(uv,spans);
      ironAt=ironPoint.xy+ironPoint.z*vec2(.93,-.41);
    `,
    surface:`
      float near=length(vViewPosition);
      vec3 pits=texture2D(weathering,ironAt*7.46).rgb;
      vec3 scale=texture2D(weathering,ironAt*.76).rgb;
      vec3 fine=texture2D(weathering,ironAt*31.).rgb;
      float close=1.-smoothstep(1.,4.,near);
      // Leave the yellow brass and recessed key slots clear.
      float ferrous=smoothstep(.005,.03,vColor.g)*(1.-smoothstep(.07,.22,vColor.r-vColor.b));
      float low=1.-smoothstep(.1,.8,ironPoint.y);
      float oxide=smoothstep(.62,.86,scale.b+.34*(pits.g-.4)+.2*low+.18*close*(fine.r-.5))*ferrous;
      vec2 ironEdge=min(ironFace.xy,1.-ironFace.xy)*ironFace.zw;
      float edge=1.-smoothstep(.0004,.0034,min(ironEdge.x,ironEdge.y));
      // Hands have rubbed the bars bright between waist and shoulder.
      float held=smoothstep(.75,1.05,ironPoint.y)*(1.-smoothstep(1.35,1.7,ironPoint.y))*smoothstep(.35,.7,scale.r+.3*pits.r);
      float worn=max(edge*smoothstep(.31,.7,pits.r),held*.55)*step(.02,vColor.g)*(1.-oxide*.6);
      vec3 paint=vColor*(.55+.5*pits.b+.35*scale.g);
      vec3 rust=mix(vec3(.05,.021,.011),vec3(.21,.088,.034),smoothstep(.3,.75,pits.r+.3*close*(fine.g-.5)));
      diffuseColor.rgb=mix(mix(paint,vec3(.32,.3,.27),worn*.7),rust,oxide*.92);
      metal=max(worn*.75,(1.-ferrous)*.8*step(.02,vColor.g))*(1.-oxide);
      rough=mix(.42+.22*pits.g-.12*held,.93,oxide)+.1*(1.-ferrous);
      slope=(vec2(pits.r,pits.g)-.5)*mix(.12,.5,oxide)+(fine.rg-.5)*close*.3*(.3+oxide);
      cavity=1.-.35*low;
      gloss=.55;
    `
  })
}

// Limewash over brick, tarred to waist height. It sweats, blisters and comes
// away in sheets, and each sheet leaves a ledge that catches the light.
function limewash(textures,quality){
  const mean='vec3(.59,.562,.515)'
  return physical(quality,{
    key:'limewash',at:'wallAt',
    uniforms:{
      clay:{value:textures.plaster},clayShape:{value:textures.plaster.userData.relief},weathering:{value:textures.weathering},
      brick:{value:textures.brick},brickShape:{value:textures.brick.userData.relief}
    },
    head:`
      varying vec3 wallPoint;
      varying vec2 wallAt;
    `,
    vertex:`
      wallPoint=(instanceMatrix*vec4(position,1.)).xyz;
      wallAt=abs(normal.y)>.5?wallPoint.xz:vec2(wallPoint.x+wallPoint.z,wallPoint.y);
    `,
    surface:`
      vec3 stain=texture2D(weathering,wallAt*.35).rgb;
      vec3 chip=texture2D(weathering,wallAt*2.1).rgb;
      vec3 broad=texture2D(weathering,wallAt*.11+.3).rgb;
      float drip=texture2D(weathering,wallAt*vec2(1.7,.21)).r;
      float near=length(vViewPosition),y=wallPoint.y;
      vec3 tone;vec4 shape;
      untiled(clay,clayShape,wallAt*.43,broad.g,tone,shape);
      tone/=${mean};
      #if DETAIL
        float close=1.-smoothstep(.8,3.4,near);
        if(close>0.){
          vec2 fine=wallAt.yx*1.9+.31;
          tone*=mix(vec3(1.),texture2D(clay,fine).rgb/${mean},close*.55);
          shape.xy+=(texture2D(clayShape,fine).xy-.5)*close*.8;
        }
      #endif
      float base=1.-smoothstep(.025,.86,y+.35*(stain.b-.5));
      float wet=smoothstep(.55,.85,stain.g+.3*(drip-.3)+.2*base);
      float dado=1.-smoothstep(1.045,1.062,y+.02*chip.r);
      // Damp lifts the wash. depth runs from the sound coat to the bare brick.
      float depth=stain.r+.34*(chip.b-.45)+.26*base+.12*wet-.2*(tone.g-1.);
      float flake=smoothstep(.66,.675,depth),ledge=smoothstep(.62,.66,depth)*(1.-flake);
      vec3 mortar=texture2D(brick,wallAt*.52).rgb;vec4 courses=texture2D(brickShape,wallAt*.52);
      vec3 coat=vColor*mix(vec3(1.02,1.02,.98),vec3(.2,.235,.225),dado)*tone*(.72+.5*stain.b);
      coat*=mix(vec3(1.),vec3(.62,.6,.48),wet*.8);
      // Every new coat was brushed over the last, down to the dark line.
      coat=mix(coat,vColor*vec3(.8,.72,.55)*tone,smoothstep(.57,.6,depth)*(1.-dado)*.6);
      diffuseColor.rgb=mix(coat*(1.+.3*ledge),mortar*(.55+.4*chip.g),flake)*(1.-.4*base);
      slope=mix(slopeOf(shape)*1.1,slopeOf(courses)*1.1,flake);
      vec2 step2=vec2(.012,0.);
      slope+=ledge*(vec2(texture2D(weathering,wallAt*.35+step2.xy).r,texture2D(weathering,wallAt*.35+step2.yx).r)-stain.r)*-9.;
      rough=mix(mix(.86,.52,dado),.32,wet*.8*(1.-flake))+.12*(chip.r-.5);
      cavity=mix(1.,.72,flake)*(.6+.4*smoothstep(.2,.8,tone.g))*(1.-.35*base);
      gloss=.35;
      float frame=abs(wallPoint.x)-1.03;
      float shadow=1.-smoothstep(.0,.36,max(frame,y-2.69));
      if(wallPoint.z < -35.97 && wallPoint.z > -36.24) diffuseColor.rgb*=1.-.76*shadow;
    `
  })
}

function cellNumbers(canvas){
  const map=canvas(1024,512,ctx=>{
    ctx.fillStyle='#383b38'
    ctx.fillRect(0,0,1024,512)
    ctx.font='bold 90px Georgia, serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillStyle=ctx.strokeStyle='#ddd2af'
    ctx.lineWidth=4
    for(let i=0;i<16;i++){
      const x=i%4*256,y=Math.floor(i/4)*128
      ctx.strokeRect(x+10,y+10,236,108)
      ctx.fillText(String(i+1),x+128,y+67)
    }
  })
  const enamel=new T.MeshLambertMaterial({map,emissive:0x131311})
  enamel.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 centre=instanceMatrix[3].xyz;
      float number=2.*floor(.5-centre.z/5.)+step(0.,centre.x);
      vMapUv=(vec2(mod(number,4.),3.-floor(number/4.))+.004+.992*uv)*.25;
    `)
  }
  return enamel
}

function highWindows(textures){
  const pane=new T.MeshBasicMaterial({map:textures.plaster})
  pane.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 edge=min(vMapUv,1.-vMapUv);
      float reveal=smoothstep(.003,.135,min(edge.x,edge.y));
      diffuseColor.rgb*=vec3(.54,.74,1.)*(.44+.56*reveal)*(.28+.72*vMapUv.y);
    `)
  }
  return pane
}

export function prisonFinishes(geometries,surfaces,textures,canvas,quality){
  const iron=forgedIron(textures,quality)
  geometries.cellWall=geometries.cellIron=geometries.cellGlass=geometries.box
  geometries.cellPin=new T.CylinderGeometry(.5,.5,1,10)
  geometries.cellBar=new T.CylinderGeometry(.5,.5,1,10,1,true)
  geometries.cellStud=new T.IcosahedronGeometry(.5)
  geometries.cellNumber=new T.PlaneGeometry()
  surfaces.cellIron=surfaces.cellPin=surfaces.cellBar=surfaces.cellStud=iron
  surfaces.cellWall=limewash(textures,quality)
  surfaces.cellGlass=highWindows(textures)
  surfaces.cellNumber=cellNumbers(canvas)
}
