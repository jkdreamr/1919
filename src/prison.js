import * as T from 'three'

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

export function prisonFloor(textures){
  const map=textures.flagstone??=flagstone()
  const stone=new T.MeshPhongMaterial({map,color:0x9c958d,specular:0x97938b,shininess:92})
  stone.onBeforeCompile=shader=>{
    shader.uniforms.weathering={value:textures.weathering}
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 world=(modelMatrix*vec4(position,1.)).xyz;
      vMapUv=vec2(world.x,-world.z);
    `)
    shader.fragmentShader='uniform sampler2D weathering;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=vMapUv;
      vec3 slab=texture2D(map,p/4.8+vec2(.5,.12)).rgb;
      float scuffs=texture2D(map,p/vec2(4.8,9.6)+vec2(.5,.27)).a-.753;
      vec3 stains=texture2D(weathering,p*.133).rgb;
      vec3 grit=texture2D(weathering,p*.83).rgb;
      float x=abs(p.x);
      float curb=abs(2.51-x);
      float door=min(35.91-p.y,p.y+2.84);
      float edge=min(curb-.12,door);
      float dirt=1.-smoothstep(.04,.76,edge+.28*(grit.r-.5));
      float wet=smoothstep(.525,.74,.84*stains.r+.34*grit.b+.18*dirt);
      float face=smoothstep(.16,.57,slab.b);
      float dust=(.66+.66*stains.b)*(.73+.54*grit.g);
      float ao=.34+.66*smoothstep(-.02,.42,edge);
      diffuseColor.rgb*=slab.b*dust*ao*mix(vec3(1.),vec3(.61,.48,.34),dirt*stains.g);
      diffuseColor.rgb*=1.-.28*wet;
      diffuseColor.rgb*=max(.41,1.+scuffs*(.27+1.25*stains.g+1.65*dirt)*step(x,2.4));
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
    `).replace('#include <specularmap_fragment>',`
      float specularStrength=(.026+wet*.81)*face*ao*grit.r;
    `).replace('#include <normal_fragment_maps>',`
      vec2 slope=(slab.rg*2.-1.)*.69+(grit.rg-.5)*.088;
      normal=normalize(mat3(viewMatrix)*vec3(slope.x,1.,-slope.y));
    `)
  }
  return stone
}

// Long straps, turned hinge pins and rounded rivets use the same metal.
// Project the wear in metres so a lock and a three-metre bar have the
// same scale of pitting. The outside corners have lost their blacking.
function forgedIron(textures){
  const metal=new T.MeshPhongMaterial({map:textures.weathering,specular:0x716862,shininess:31})
  metal.onBeforeCompile=shader=>{
    const varyings='varying vec3 ironPoint; varying vec4 ironFace;\n'
    shader.vertexShader=varyings+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      ironPoint=(instanceMatrix*vec4(position,1.)).xyz;
      vec3 dimensions=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec2 spans=abs(normal.y)>.5?dimensions.xz:(abs(normal.x)>.5?dimensions.zy:dimensions.xy);
      ironFace=vec4(uv,spans);
      vMapUv=ironPoint.xy+ironPoint.z*vec2(.93,-.41);
    `)
    shader.fragmentShader=varyings+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 pits=texture2D(map,vMapUv*7.46).rgb;
      vec3 scale=texture2D(map,vMapUv*.76).rgb;
      float oxide=smoothstep(.84,1.01,scale.b+.43*pits.g+.17*(1.-smoothstep(.13,.72,ironPoint.y)));
      vec2 ironEdge=min(ironFace.xy,1.-ironFace.xy)*ironFace.zw;
      float edge=1.-smoothstep(.0003,.0029,min(ironEdge.x,ironEdge.y));
      float worn=edge*smoothstep(.31,.76,pits.r)*(1.-smoothstep(2.5,8.,length(vViewPosition)));
      diffuseColor.rgb*=.25+1.1*pits.b+.41*scale.g;
    `).replace('#include <color_fragment>',`
      #include <color_fragment>
      // Leave the yellow brass and recessed key slots clear.
      float ferrous=smoothstep(.005,.03,vColor.g)*(1.-smoothstep(.07,.22,vColor.r-vColor.b));
      oxide*=ferrous;
      worn*=smoothstep(.005,.03,vColor.g);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.176,.071,.032)*(.26+pits.r),oxide*.82);
      diffuseColor.rgb+=vec3(.17,.14,.096)*worn;
    `).replace('#include <specularmap_fragment>',`
      float specularStrength=(.2+.81*pits.g+worn)*(1.-.78*oxide)*smoothstep(.005,.03,vColor.g);
    `).replace('#include <opaque_fragment>',`
      // Broken, cool reflection of the window at grazing angles.
      float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      outgoingLight+=vec3(.038,.046,.053)*specularStrength*(rim*rim+.41*worn);
      #include <opaque_fragment>
    `)
  }
  return metal
}

function limewash(textures){
  const wall=new T.MeshLambertMaterial({map:textures.plaster,normalMap:textures.plaster.userData.relief})
  wall.normalScale.setScalar(.85)
  wall.onBeforeCompile=shader=>{
    shader.uniforms.weathering={value:textures.weathering}
    shader.uniforms.brick={value:textures.brick}
    const varyings='varying vec3 wallPoint;\n'
    shader.vertexShader=varyings+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      wallPoint=(instanceMatrix*vec4(position,1.)).xyz;
      vec2 local=abs(normal.y)>.5?wallPoint.xz:vec2(wallPoint.x+wallPoint.z,wallPoint.y);
      vNormalMapUv=vMapUv=local*.55;
    `)
    shader.fragmentShader=varyings+'uniform sampler2D weathering,brick;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 stain=texture2D(weathering,vMapUv*.63).rgb;
      vec3 chip=texture2D(weathering,vMapUv*3.81).rgb;
      float drip=texture2D(weathering,vMapUv*vec2(3.1,.39)).r;
      float y=wallPoint.y;
      float base=1.-smoothstep(.025,.86,y+.27*(stain.b-.5));
      float wet=smoothstep(.58,.91,stain.g+.28*drip+.18*base);
      float dado=1.-smoothstep(1.047,1.06,y+.016*chip.r);
      float seam=1.-smoothstep(.012,.017,abs(y-1.082));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.28,.36,.34),max(dado,seam));
      vec3 mortar=texture2D(brick,vMapUv*vec2(.95,1.24)).rgb;
      float flake=smoothstep(.987,1.07,stain.r+.42*chip.b+.26*base+.1*wet);
      diffuseColor.rgb=mix(diffuseColor.rgb,mortar,flake);
      diffuseColor.rgb*=(.58+.42*stain.b+.36*chip.g)*(1.-.42*wet-.45*base);
      float frame=abs(wallPoint.x)-1.03;
      float shadow=1.-smoothstep(.0,.36,max(frame,y-2.69));
      if(wallPoint.z < -35.97) diffuseColor.rgb*=1.-.76*shadow;
    `)
  }
  return wall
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

// Vary the grain from board to board and darken the contact edges under
// the door fittings. A polished arc follows the swing of the ring pull.
function wornBoards(timber){
  const compile=timber.onBeforeCompile
  timber.customProgramCacheKey=()=>'prisonOak'
  timber.onBeforeCompile=shader=>{
    compile(shader)
    const varying='varying vec3 boardPoint;\n'
    shader.vertexShader=varying+shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      boardPoint=(instanceMatrix*vec4(position,1.)).xyz;
      if(instanceMatrix[3].z < -35.78) vMapUv.y+=instanceMatrix[3].x*2.12;
    `)
    shader.fragmentShader=varying+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(boardPoint.z < -35.778){
        vec2 panel=boardPoint.xy;
        float braces=min(abs(panel.y-.302),min(abs(panel.y-1.975),abs(panel.y-2.348)))-.053;
        vec2 grille=abs(panel-vec2(0.,1.737))-vec2(.325,.125);
        vec2 lock=abs(panel-vec2(.722,1.097))-vec2(.195,.15);
        float gap=min(min(braces,.935-abs(panel.x)),min(max(grille.x,grille.y),max(lock.x,lock.y)));
        float contact=smoothstep(-.008,.065,gap);
        float pull=length(panel-vec2(.425,1.148));
        float arc=1.-smoothstep(.012,.046,abs(pull-.16));
        float wear=texture2D(weathering,panel*3.2).r;
        float rub=arc*smoothstep(.16,.64,wear)*(1.-smoothstep(1.01,1.13,panel.y));
        diffuseColor.rgb*=.34+.66*contact;
        diffuseColor.rgb+=vec3(.12,.068,.023)*rub;
      }
    `)
  }
}

export function prisonFinishes(geometries,surfaces,textures,canvas){
  wornBoards(surfaces.timber)
  const iron=forgedIron(textures)
  geometries.cellWall=geometries.cellIron=geometries.cellGlass=geometries.box
  geometries.cellPin=new T.CylinderGeometry(.5,.5,1,10)
  geometries.cellBar=new T.CylinderGeometry(.5,.5,1,10,1,true)
  geometries.cellStud=new T.IcosahedronGeometry(.5)
  geometries.cellPull=new T.TorusGeometry(.43,.064,8,24)
  geometries.cellNumber=new T.PlaneGeometry()
  surfaces.cellIron=surfaces.cellPin=surfaces.cellBar=surfaces.cellStud=surfaces.cellPull=iron
  surfaces.cellWall=limewash(textures)
  surfaces.cellGlass=highWindows(textures)
  surfaces.cellNumber=cellNumbers(canvas)
}
