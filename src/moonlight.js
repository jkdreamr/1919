import * as T from 'three'

// Moonlight through the high cell windows. The openings repeat every five
// metres, so the shafts are projected analytically instead of paying for a
// shadow map per window. Distances match cellFront() in cellBlock.js.
export const moonlight=`
  // Fraction of the moon visible from a point in the block. The west wall
  // faces it directly. The east windows only pass skylight.
  float moonShaft(vec3 p,float blur){
    float x=abs(p.x);
    float run=5.44-x;
    if(run<0. || p.z>2.5 || p.z<-37.5) return 0.;
    float y=p.y+run*.69-2.42;
    float d=-p.z+run*.36;
    float bay=floor(d/5.+.5);
    float across=d-bay*5.;
    float soft=.014+run*.021+blur;
    float open=(1.-smoothstep(.37-soft,.37+soft,abs(y)))*(1.-smoothstep(.79-soft,.79+soft,abs(across)));
    float bar=abs(fract(across/.203+.5)-.5)*.203;
    float bars=smoothstep(.02-soft*.35,.02+soft*.62,bar);
    float rail=smoothstep(.01,.03+soft*.6,abs(y-.124));
    float cloud=.72+.28*sin(bay*3.94+sign(p.x)*1.24);
    return open*mix(1.,bars*rail,1.-smoothstep(.11,.3,soft))*cloud*(1.-.8*smoothstep(1.9,4.7,run))*(p.x<0.?1.:.42);
  }
  // Direction toward the window.
  vec3 moonDirection(vec3 p){
    return normalize(vec3(sign(p.x),.69,-.36));
  }
`

// Low quality has no depth pass to march through. Two crossed sheets per
// window keep the shafts, at one draw call for the whole block.
export function shaftCards(scene){
  const shape=new T.BufferGeometry()
  const points=[],uv=[],index=[]
  const reach=3.35
  for(const side of [-1,1]) for(let bay=0;bay<8;bay++) for(let sheet=0;sheet<3;sheet++){
    const base=points.length/3
    for(const run of [0,reach]) for(const end of [-1,1]){
      const y=2.42-run*.69+(sheet===2?0:(sheet?-.3:.3))
      const across=end*.79*(1+run*.05)
      points.push(side*(5.44-run),y,-(bay*5-run*.36+across))
      uv.push(end*.5+.5,run/reach)
    }
    index.push(base,base+1,base+2,base+1,base+3,base+2)
  }
  shape.setAttribute('position',new T.Float32BufferAttribute(points,3))
  shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  shape.setIndex(index)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 at;
      varying float power;
      void main(){
        at=uv;
        power=position.x<0.?1.:.42;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 at;
      varying float power;
      void main(){
        float bars=smoothstep(.05,.3,abs(fract(at.x*7.8)-.5));
        float edge=smoothstep(0.,.12,at.x)*smoothstep(1.,.88,at.x);
        float light=edge*mix(bars,.8,at.y)*(1.-at.y*.72)*smoothstep(1.,.86,at.y)*power*.05;
        gl_FragColor=vec4(vec3(.5,.66,.94)*light,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const mesh=new T.Mesh(shape,material)
  mesh.renderOrder=3
  scene.add(mesh)
  return mesh
}

// The floor painted its own window patches before the shafts existed. Keep
// them for Low and hand the job to the traced light everywhere else.
export function sharedFloorLight(material,painted){
  const compile=material.onBeforeCompile
  material.onBeforeCompile=shader=>{
    compile(shader)
    shader.uniforms.painted=painted
    shader.fragmentShader='uniform float painted;\n'+shader.fragmentShader.replace(
      /totalEmissiveRadiance\+=diffuseColor\.rgb\*vec3\([^)]*\)\*window;/,
      line=>line.replace('window;','window*painted;'))
  }
  return material
}

// Limewashed masonry sweats. Give the damp patches and the tarred dado a
// lamp and window highlight without touching the painted wear beneath.
export function dampMasonry(wall){
  const damp=new T.MeshPhongMaterial({map:wall.map,normalMap:wall.normalMap,specular:0x5b6066,shininess:44})
  damp.normalScale.copy(wall.normalScale)
  damp.onBeforeCompile=shader=>{
    wall.onBeforeCompile(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <specularmap_fragment>',`
      float specularStrength=.05+1.5*wet*(.4+.6*chip.g)*(1.-flake)+.35*max(dado,seam)*chip.r;
    `)
  }
  return damp
}
