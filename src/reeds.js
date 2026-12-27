import * as T from 'three'
import {random} from './field.js'
import {leafLight,opens,softCut} from './surfaces.js'

// Common reed in its second winter: hollow canes, blades that hang broken from
// the joints, and grey plumes that all nod away from the wind. A clump is a
// stride wide and drawn in metres.
export function reedClump(quality,far=false){
  const position=[],normal=[],uv=[],color=[],part=[],index=[]
  const rng=random(6311),up=new T.Vector3(0,1,0),c=new T.Color()
  const add=(p,n,u,v,tone,kind,along)=>{
    position.push(p.x,p.y,p.z);normal.push(n.x,n.y,n.z);uv.push(u,v);color.push(tone.r,tone.g,tone.b);part.push(kind,along)
    return position.length/3-1
  }
  const canes=far?7:9,sides=far?3:quality>1?5:4,bends=far?2:quality>1?6:4
  for(let k=0;k<canes;k++){
    const a=rng()*6.283,r=.3*Math.sqrt(rng()),root=new T.Vector3(Math.cos(a)*r,-.06,Math.sin(a)*r)
    const high=1.5+.75*rng(),way=rng()*1.7-.4,tilt=.02+.12*rng(),nod=.05+.3*rng()**2,broken=rng()<.12
    const out=new T.Vector3(Math.cos(way),0,Math.sin(way)),side=new T.Vector3(-out.z,0,out.x)
    const at=(t,p=new T.Vector3())=>{
      const s=broken&&t>.55?t-.55:0
      return p.copy(root).addScaledVector(out,high*(tilt*t+nod*t**3+s*.8)).addScaledVector(up,high*(t-.35*nod*t**3-s*1.5))
    }
    c.setRGB(.42+.16*rng(),.35+.13*rng(),.23+.08*rng())
    const cane=c.clone(),n=new T.Vector3(),p=new T.Vector3(),q=new T.Vector3()
    for(let j=0;j<=bends;j++){
      const t=j/bends,wide=(far?.0062:.0052)*(1-.62*t)
      at(t,p)
      for(let i=0;i<=sides;i++){
        const b=i/sides*6.283
        n.copy(out).multiplyScalar(Math.cos(b)).addScaledVector(side,Math.sin(b))
        const v=add(q.copy(p).addScaledVector(n,wide),n,0,0,cane,0,t*high)
        if(i&&j) index.push(v-sides-2,v-1,v-sides-1,v-sides-1,v-1,v)
      }
    }
    // The blades leave by turns to either side, rise and fold over.
    const blades=far?2:quality>1?6:4,steps=far?2:4
    for(let l=0;l<blades;l++){
      const t=.18+.72*(l+rng())/blades,b=way+(l%2?.5:3.6)+(rng()-.5)*1.5,length=.26+.34*rng(),wide=(far?.016:.0095)+.006*rng(),fall=.5+1.5*rng()
      const run=new T.Vector3(Math.cos(b),0,Math.sin(b)),across=new T.Vector3(-run.z,0,run.x),start=at(t)
      c.setRGB(.48+.2*rng(),.41+.17*rng(),.27+.12*rng())
      if(rng()<.3) c.multiplyScalar(.6)
      const twist=(rng()-.5)*1.6
      for(let j=0;j<=steps;j++){
        const s=j/steps,w=wide*(1-s**1.8)+.0008
        p.copy(start).addScaledVector(run,length*(s*.62+.1*s*s)).addScaledVector(up,length*(.5*s-fall*s*s))
        q.copy(across).multiplyScalar(Math.cos(twist*s)).addScaledVector(up,Math.sin(twist*s))
        n.copy(up).multiplyScalar(.8).addScaledVector(run,.6*s*fall).normalize()
        for(const e of [-1,1]){
          const v=add(new T.Vector3().copy(p).addScaledVector(q,e*w),n.clone().addScaledVector(across,e*.35),0,0,c,1,s)
          if(j&&e>0) index.push(v-3,v-2,v-1,v-1,v-2,v)
        }
      }
    }
    if(broken||rng()<.1) continue
    const tip=at(1),page=Math.floor(rng()*3),tall=.24+.12*rng(),lean=.35+.75*rng(),turn=rng()<.5?-1:1
    c.setRGB(.82+.3*rng(),.8+.26*rng(),.76+.2*rng())
    for(let card=0;card<(far?1:2);card++){
      const b=way+(card?1.35:0)+rng()*.3,run=new T.Vector3(Math.cos(b),0,Math.sin(b)),rows=far?1:3
      for(let j=0;j<=rows;j++){
        const s=j/rows
        // It droops the way the cane already leans.
        p.copy(tip).addScaledVector(up,tall*(s*.95-.32*lean*s*s)-.05).addScaledVector(out,tall*lean*s*s*.8)
        for(const e of [-1,1]){
          n.copy(out).multiplyScalar(.3).addScaledVector(up,.75).addScaledVector(run,e*.5)
          const v=add(new T.Vector3().copy(p).addScaledVector(run,e*tall*.27),n,(page+.5+.49*e*turn)/3,s*.98+.01,c,2,s)
          if(j&&e>0) index.push(v-3,v-2,v-1,v-1,v-2,v)
        }
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setAttribute('part',new T.Float32BufferAttribute(part,2))
  g.setIndex(index)
  return g
}

export function reedMaterial({quality,map,wind,wetness}){
  const material=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.32,alphaToCoverage:quality>0})
  material.customProgramCacheKey=()=>'reed'
  material.onBeforeCompile=shader=>{
    opens(shader)
    Object.assign(shader.uniforms,{wind,wetness})
    shader.vertexShader='attribute vec2 part;varying vec3 reed;uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 stood=(instanceMatrix*vec4(position,1.)).xyz;
      reed=vec3(part,stood.y);
      // A gust crosses the whole bed. Each cane then rings at its own pitch.
      float gust=sin(wind*.8+stood.x*.55-stood.z*.35)*.6+.4*sin(wind*.31+stood.z*.8);
      float ring=sin(wind*2.7+stood.x*7.+stood.z*5.)*.25;
      float bend=position.y*position.y*.028;
      transformed.xz+=bend*(vec2(1.,.45)*gust+ring)*mat2(normalize(instanceMatrix[0].xz),normalize(instanceMatrix[2].xz));
      if(part.x>.5) transformed.xz+=part.y*.012*sin(wind*4.1+stood.yx*9.);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_lambert_pars_fragment>',`
      #include <lights_lambert_pars_fragment>
      uniform float wetness;
      varying vec3 reed;
      ${leafLight}
    `).replace('#include <map_fragment>',`
      thin=.16;
      if(reed.x>1.5){
        vec4 plume=texture2D(map,vMapUv);
        // Silk scatters the light on through the whole plume.
        plume.rgb=mix(vec3(dot(plume.rgb,vec3(.4,.4,.2))),plume.rgb,.7)*1.75;
        plume.a*=.9;
        diffuseColor*=plume;
        thin=1.;
      }else if(reed.x>.5) thin=.55;
      else{
        // Joints a hand apart, with the old sheath peeling below each.
        float joint=fract(reed.y/.17+.3*sin(reed.y*3.));
        diffuseColor.rgb*=mix(.72,1.12,smoothstep(0.,.5,joint))*(joint<.06?.5:1.);
      }
      // Mud and rot at the waterline, bleached heads above.
      diffuseColor.rgb*=mix(vec3(.4,.36,.3),vec3(1.),smoothstep(-.05,.75,reed.z))*(1.-.35*wetness);
    `)
    if(quality) shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`if(reed.x>1.5)${softCut('vMapUv','vec2(768.,512.)')}`)
  }
  return material
}
