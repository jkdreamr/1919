import * as T from 'three'
import {random} from './field.js'
import {bounds,groundHeight,streamHalfWidth,streamX} from './relief.js'
import {groundCover,landscapeHeight} from './mountainGround.js'
import {cutAway,trailDistance} from './mountains.js'
import {opens} from './surfaces.js'

const up=new T.Vector3(0,1,0)
const {lerp}=T.MathUtils
// Columns and rows of the foliage atlas, from its top-left corner.
const tile={pine:[[0,0],[1,0],[2,0],[3,0]],oak:[[0,1],[1,1],[2,1]],fern:[[3,1],[3,3]],bare:[[0,2],[1,2]],shrub:[[2,2],[3,2]],grass:[[0,3],[2,3],[0,3]]}

class Shape{
  constructor(){Object.assign(this,{position:[],normal:[],uv:[],color:[],index:[]})}
  vertex(p,n,u,v,tint,shade){
    this.position.push(p.x,p.y,p.z)
    this.normal.push(n.x,n.y,n.z)
    this.uv.push(u,v)
    this.color.push(tint.r*shade,tint.g*shade,tint.b*shade)
    return this.position.length/3-1
  }
  // Tapered limb through a list of [point, radius]. Bark uses u beyond 2 so a
  // tree's wood and leaves share a material and a draw call.
  limb(path,sides,colour,shade=1){
    const side=new T.Vector3(),other=new T.Vector3(),along=new T.Vector3(),n=new T.Vector3(),p=new T.Vector3()
    let length=0,last
    path.forEach(([centre,radius],i)=>{
      along.copy(path[Math.min(i+1,path.length-1)][0]).sub(path[Math.max(0,i-1)][0]).normalize()
      side.set(1,0,0).addScaledVector(along,-along.x).normalize()
      other.crossVectors(along,side)
      if(i) length+=centre.distanceTo(path[i-1][0])
      const first=this.position.length/3
      for(let k=0;k<=sides;k++){
        const a=k/sides*Math.PI*2
        n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(other,Math.sin(a))
        p.copy(centre).addScaledVector(n,radius)
        this.vertex(p,n,10+k/sides*Math.max(1,Math.round(path[0][1]*7)),length*.55,colour(i/(path.length-1)),shade)
        if(i&&k<sides) this.index.push(last+k,first+k,last+k+1,last+k+1,first+k,first+k+1)
      }
      last=first
    })
  }
  // A bough seen from above, hinged at its stem and drooping at the tip.
  card([col,row],root,direction,across,width,length,normal,tint,shade,bend=.12,segments=2,base=.72){
    const n=new T.Vector3(),p=new T.Vector3(),face=new T.Vector3().crossVectors(across,direction).normalize()
    const first=this.position.length/3
    for(let j=0;j<=segments;j++) for(let i=0;i<2;i++){
      const t=j/segments,s=i-.5
      p.copy(root).addScaledVector(direction,t*length).addScaledVector(across,s*width)
      p.y-=bend*length*t*t
      n.copy(normal).addScaledVector(across,s*.5).addScaledVector(direction,(t-.4)*.4).addScaledVector(face,.12).normalize()
      this.vertex(p,n,(col+.01+.98*i)/4,1-(row+.99-.98*t)/4,tint,shade*lerp(base,1.08,t))
      if(j<segments&&i===0) this.index.push(first+j*2,first+j*2+1,first+j*2+2,first+j*2+1,first+j*2+3,first+j*2+2)
    }
  }
  build(){
    const g=new T.BufferGeometry()
    for(const [name,size] of [['position',3],['normal',3],['uv',2],['color',3]]) g.setAttribute(name,new T.Float32BufferAttribute(this[name],size))
    g.setIndex(this.index)
    return g
  }
}

const mixColour=(a,b)=>{
  const from=new T.Color(a),to=new T.Color(b),c=new T.Color()
  return t=>c.copy(from).lerp(to,t)
}

// Korean red pine and its Manchurian cousins: a bent, reddening trunk, a bare
// lower half and flat clouds of foliage that thin towards the top.
function pine(seed,detail){
  const rng=random(seed),s=new Shape()
  const height=9.4+rng()*3.6,clear=.3+rng()*.2,lean=(rng()-.5)*1.5,phase=rng()*6
  const spine=t=>new T.Vector3(lean*t*t+.34*Math.sin(t*4.4+phase)*t,height*t,.3*Math.sin(t*3.7+phase*2)*t)
  const steps=detail?9:3
  s.limb(Array.from({length:steps+1},(_,i)=>{
    const t=i/steps
    return [spine(t).setY(height*t-.25*(1-t)),(.235*(1-t)**.8+.022)*(t<.02?1.5:1)]
  }),detail?8:4,t=>mixColour(0x6d5f55,0xb0724c)(Math.min(1,t*1.5)))
  const whorls=detail?8:5,leaf=new T.Color(0xffffff)
  for(let w=0;w<whorls;w++){
    const t=lerp(clear,.97,(w+.3*rng())/(whorls-1)),centre=spine(Math.min(1,t))
    const reach=(1.1+2.5*Math.sin(Math.PI*Math.min(1,(1-t)/(1-clear)*.72+.12)))*(.8+.4*rng())
    const limbs=detail?(w>whorls-3?3:4):3,turn=rng()*6
    for(let b=0;b<limbs;b++){
      const angle=turn+b/limbs*Math.PI*2+(rng()-.5)*.8
      const out=new T.Vector3(Math.cos(angle),0,Math.sin(angle)),length=reach*(.7+.5*rng())
      const rise=lerp(-.05,.6,t)*length*.55
      const at=k=>centre.clone().addScaledVector(out,length*k).setY(centre.y+rise*k**1.6)
      if(detail) s.limb([[at(0),.055*(1-t)+.02],[at(.5),.034*(1-t)+.012],[at(.95),.006]],4,mixColour(0xa06b4b,0x6a5344),.9)
      const boughs=detail?4:1
      for(let k=0;k<boughs;k++){
        const along=detail?lerp(.26,.9,k/(boughs-1)):.12
        const swing=detail?(k%2?1:-1)*lerp(.95,.1,along)+(rng()-.5)*.5:0
        const direction=new T.Vector3(Math.cos(angle+swing),.16+.3*rng(),Math.sin(angle+swing)).normalize()
        const across=new T.Vector3().crossVectors(direction,up).normalize()
        across.applyAxisAngle(direction,(rng()-.5)*1.25)
        const size=detail?.98+.55*rng():length*1.18
        const normal=at(along).sub(centre).multiplyScalar(.4).add(new T.Vector3(0,1,0)).normalize()
        const shade=lerp(.62,1.06,along)*lerp(.76,1.08,t)
        s.card(tile.pine[Math.floor(rng()*4)],at(along).addScaledVector(direction,-.1),direction,across,size*(detail?1.05:1.5),size,normal,leaf,shade,.1,detail?2:1)
      }
    }
  }
  for(let k=0;k<(detail?3:2);k++){
    const a=k*2.1+phase,direction=new T.Vector3(.28*Math.cos(a),1,.28*Math.sin(a)).normalize()
    s.card(tile.pine[k%2*3],spine(.9),direction,new T.Vector3(-Math.sin(a),0,Math.cos(a)),1.3,1.6,new T.Vector3(.4*Math.cos(a),1,.4*Math.sin(a)),leaf,1.05,0,1)
  }
  return Object.assign(s.build(),{spine:y=>spine(y/height)})
}

// Mongolian oak in late October: some hold bronze leaves, others are bare.
function broadleaf(seed,detail,kind){
  const rng=random(seed),s=new Shape(),birch=kind==='birch'
  const height=birch?7.8:6.4+rng()*1.6,crown=birch?1.3:2.5
  const pale=birch?mixColour(0xd9d3c6,0xb8aea0):mixColour(0x675b50,0x7d6d5e)
  const stems=birch?2:1
  for(let q=0;q<stems;q++){
    const tilt=(rng()-.5)*.5+(q?.5:0),spin=rng()*6
    const spine=t=>new T.Vector3(tilt*t*2*Math.cos(spin)+.16*Math.sin(t*5+spin),height*(q?.82:1)*t-.2,tilt*t*2*Math.sin(spin))
    const steps=detail?6:2
    s.limb(Array.from({length:steps+1},(_,i)=>[spine(i/steps),(birch?.1:.21)*(1-i/steps*.86)*(i?1:1.35)]),detail?7:4,pale)
    const count=detail?(birch?9:15):(birch?4:6)
    for(let k=0;k<count;k++){
      const t=lerp(birch?.34:.3,.95,(k+.5)/count),angle=k*2.4+spin
      const out=new T.Vector3(Math.cos(angle),0,Math.sin(angle)),root=spine(t*.94)
      const direction=out.clone().multiplyScalar(lerp(1.15,.3,t)).add(new T.Vector3(0,.95,0)).normalize()
      const across=new T.Vector3().crossVectors(direction,up).normalize().applyAxisAngle(direction,(rng()-.5)*1.9)
      const length=(birch?2.1:3)*(1.05-.35*t)*(.85+.3*rng())
      if(detail&&!birch&&k<7) s.limb([[root,.085*(1-t)+.02],[root.clone().addScaledVector(direction,length*.42),.02]],4,pale,.9)
      const set=kind==='oak'?tile.oak:tile.bare
      const leaf=new T.Color(kind==='oak'?0xffffff:birch?0xcfc3b4:0xffffff)
      s.card(set[Math.floor(rng()*set.length)],root.addScaledVector(direction,detail?.1:0),direction,across,length*1.36*(detail?1:1.3),length*(detail?1:1.2),out.multiplyScalar(crown*.3).add(new T.Vector3(0,.8,0)).normalize(),leaf,lerp(.72,1.06,t),.05,detail?2:1)
    }
  }
  return s.build()
}

export function foliageTexture(){
  const map=new T.TextureLoader().load('/mountains/foliage.webp')
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return map
}

function leafMaterial(art,map,{ground=false}={}){
  const material=new T.MeshStandardMaterial({map,roughness:.82,vertexColors:true,side:T.DoubleSide,alphaTest:.36,alphaToCoverage:art.quality>0})
  const reach={value:[24,40,56,68][art.quality]}
  material.customProgramCacheKey=()=>'mountain leaves'+ground
  const place=`
    vec3 rootAt=instanceMatrix[3].xyz;
    vec3 worldAt=(instanceMatrix*vec4(transformed,1.)).xyz;
    float gust=.6+.4*sin(wind*.31+rootAt.x*.07-rootAt.z*.05);
    ${ground?`
      // Undergrowth sinks before its patch is dropped, so nothing pops.
      float away=distance(rootAt.xz,cameraPosition.xz);
      transformed*=1.-smoothstep(reach*.68,reach,away);
      float sway=max(0.,position.y); sway*=sway;
      transformed.x+=sway*gust*(.22*sin(wind*1.3+rootAt.x*1.7+rootAt.z)+.1*sin(wind*3.1+rootAt.z*2.3));
    `:`
      float sway=max(0.,worldAt.y-rootAt.y)*.0042; float leafy=step(uv.x,2.);
      transformed.x+=sway*gust*sin(wind*.7+rootAt.x*.3)*3.;
      transformed+=leafy*gust*.045*vec3(sin(wind*2.3+worldAt.x*2.1+worldAt.y),sin(wind*2.9+worldAt.z*2.7),cos(wind*2.1+worldAt.z*1.9));
    `}
  `
  material.onBeforeCompile=shader=>{
    opens(shader)
    Object.assign(shader.uniforms,{wind:art.wind,reach,barkMap:{value:art.tex.bark},barkRelief:{value:art.tex.bark.userData.relief},wetness:art.wetness})
    shader.vertexShader=`uniform float wind,reach; varying vec2 vWood; ${ground?'attribute vec2 tile;':''}\n`+shader.vertexShader
      .replace('#include <uv_vertex>',`#include <uv_vertex>\nvWood=uv; ${ground?'vMapUv=(tile+vec2(.01)+uv*.98)/4.;':''}`)
      .replace('#include <begin_vertex>','#include <begin_vertex>\n'+place)
    shader.fragmentShader='uniform sampler2D barkMap,barkRelief; uniform float wetness; varying vec2 vWood;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        bool timber=vWood.x>5.;
        if(timber){
          // The scan has orange and teal flakes that glare at arm's length.
          vec3 bark=texture2D(barkMap,vWood).rgb;
          bark=mix(dot(bark,vec3(.3,.59,.11))*vec3(1.09,.99,.88),bark,.3);
          diffuseColor.rgb*=bark*bark*1.35*(1.-.3*wetness);
        }else{
          vec4 leaf=texture2D(map,vMapUv);
          // Smaller mips average leaves into the gaps. Recover their coverage
          // so distant crowns keep their weight.
          vec2 texel=fwidth(vMapUv)*2048.;
          leaf.a*=1.+.3*max(0.,log2(max(texel.x,texel.y)));
          diffuseColor.rgb*=leaf.rgb*1.5; diffuseColor.a=min(1.,leaf.a);
        }
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=.92;')
      .replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        if(!timber) normal=normalize(vNormal);
      `)
      .replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        // Cards share one broad normal per bough. A full highlight would
        // whiten the whole bough against the sun, so rain only darkens it.
        if(!timber){
          reflectedLight.directSpecular*=.06; reflectedLight.indirectSpecular*=.2;
          reflectedLight.directDiffuse*=mix(1.,.8,wetness);
        }
      `)
      .replace('#include <opaque_fragment>',`
        // Backlit needles and leaves pass some of the sun and sky.
        if(!timber){
          float through=pow(max(0.,dot(normalize(-vViewPosition),directionalLights[0].direction)),3.);
          outgoingLight+=diffuseColor.rgb*(.035+.3*through)*directionalLights[0].color*.35;
        }
        #include <opaque_fragment>
      `)
  }
  return material
}

// Wood and leaves share a material, so its shadow must treat the two apart.
function leafDepth(map){
  const material=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map,alphaTest:.36,side:T.DoubleSide})
  material.customProgramCacheKey=()=>'mountain leaf shadow'
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor.a=vMapUv.x>5.?1.:min(1.,texture2D(map,vMapUv).a*1.35);')
  }
  return material
}

const dummy=new T.Object3D(),tint=new T.Color()
function instances(geometry,material,items,shade){
  const mesh=new T.InstancedMesh(geometry,material,items.length)
  items.forEach((item,i)=>{
    dummy.position.set(item.x,item.y,-item.d)
    dummy.rotation.set(item.tilt||0,item.yaw,0)
    dummy.scale.set(item.scale*(item.wide||1),item.scale*(item.tall||1),item.scale*(item.wide||1))
    dummy.updateMatrix()
    mesh.setMatrixAt(i,dummy.matrix)
    mesh.setColorAt(i,shade(item))
  })
  mesh.matrixAutoUpdate=false
  mesh.computeBoundingSphere()
  return mesh
}

export function woods(art,plan,map){
  const group=new T.Group(),material=leafMaterial(art,map),quality=art.quality
  const kinds={
    pine:[pine(41,true),pine(977,true),pine(5209,true)],oak:[broadleaf(17,true,'oak'),broadleaf(331,true,'bareOak')],birch:[broadleaf(83,true,'birch')]
  }
  const simple={
    pine:[pine(41,false),pine(977,false)],oak:[broadleaf(17,false,'oak'),broadleaf(331,false,'bareOak')],birch:[broadleaf(83,false,'birch')]
  }
  const trees=[...plan.trees],rng=random(4021)
  const keep=[.3,.62,1,1][quality]
  for(let d=-146;d<bounds.end+104;d+=4.6) for(let x=-164;x<=164;x+=4.6){
    const u=x+(rng()-.5)*4,v=d+(rng()-.5)*4,chance=rng(),kind=rng(),size=rng(),yaw=rng()*6.28
    const inside=Math.abs(u)<47.5&&v>bounds.start&&v<bounds.end
    if(inside||chance>keep*.86||Math.abs(u-streamX(v))-streamHalfWidth(v)<2) continue
    // Leave the view out over the next valley open.
    if(v>bounds.end&&Math.abs(u)<9+(v-bounds.end)*.5) continue
    const y=landscapeHeight(u,v)
    const steep=Math.hypot(landscapeHeight(u+1,v)-y,landscapeHeight(u,v+1)-y)
    if(steep>1.15) continue
    const species=kind<.07?'birch':kind<.3-y*.003?'oak':'pine'
    trees.push({x:u,d:v,y:y-.1,species,scale:.8+.5*size,yaw,variant:Math.floor(size*977),far:Math.abs(u)>66||v>bounds.end+18||v<-60})
  }
  const shade=({variant,species})=>{
    const t=variant*.618%1
    return species==='pine'?tint.setRGB(.5+.2*t,.68+.16*t,.46+.12*t):species==='oak'?tint.setRGB(.82+.3*t,.76+.22*t,.7+.2*t):tint.setScalar(.85+.2*t)
  }
  // Each shape is one draw. Trees near the camera move from the light mesh to
  // the full one individually, so a whole patch never changes at once.
  const pairs=[],depth=leafDepth(map),last=new T.Vector3(Infinity,0,0)
  for(const [species,shapes] of Object.entries(kinds)) shapes.forEach((shape,i)=>{
    const all=trees.filter(t=>t.species===species&&t.variant%shapes.length===i)
    const items=all.filter(t=>!t.far),far=all.filter(t=>t.far),flat=simple[species][i%simple[species].length]
    if(far.length) group.add(instances(flat,material,far,shade))
    if(!items.length) return
    const make=(geometry,receive)=>{
      const mesh=instances(geometry,material,items,shade)
      mesh.castShadow=true
      mesh.customDepthMaterial=depth
      mesh.renderOrder=receive?-2:-1
      mesh.receiveShadow=receive
      // The set changes with the camera; the forest always surrounds it.
      mesh.frustumCulled=false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.instanceColor.setUsage(T.DynamicDrawUsage)
      group.add(mesh)
      return mesh
    }
    const near=make(shape,true),low=make(flat,false)
    pairs.push({items,near,low,matrices:near.instanceMatrix.array.slice(),colours:near.instanceColor.array.slice(),close:new Uint8Array(items.length),fresh:true})
  })
  const range=[16,30,44,54][quality]
  return {group,update(eye){
    // Nearest trees draw first, so they hide what stands behind them.
    const resort=last.distanceToSquared(eye)>36
    if(resort) last.copy(eye)
    for(const pair of pairs){
      const {items,near,low,matrices,colours,close}=pair
      let changed=pair.fresh||resort
      items.forEach((tree,i)=>{
        // Two metres of slack keep a tree from flickering at the limit.
        const is=Math.hypot(eye.x-tree.x,eye.z+tree.d)<range+(close[i]?2:0)?1:0
        if(is!==close[i]){close[i]=is;changed=true}
      })
      if(!changed) continue
      pair.fresh=false
      let n=0,m=0
      if(resort) pair.order=items.map((t,i)=>[(eye.x-t.x)**2+(eye.z+t.d)**2,i]).sort((a,b)=>a[0]-b[0]).map(q=>q[1])
      for(const i of pair.order){
        const mesh=close[i]?near:low,k=close[i]?n++:m++
        mesh.instanceMatrix.array.set(matrices.subarray(i*16,i*16+16),k*16)
        mesh.instanceColor.array.set(colours.subarray(i*3,i*3+3),k*3)
      }
      for(const [mesh,count] of [[near,n],[low,m]]){
        mesh.count=count
        mesh.visible=count>0
        mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
      }
    }
  }}
}

// One pine that can be cut down. Its foot stands on the origin of the group.
export function lonePine(art,map){
  const whole=pine(41,true),yaw=.4
  // The tint is for the needles. Bark would come out black, and this trunk
  // lies in the open where everybody looks at it.
  const {uv,color}=whole.attributes
  for(let i=0;i<uv.count;i++) if(uv.getX(i)>5) color.setXYZ(i,color.getX(i)*2.7,color.getY(i)*2.1,color.getZ(i)*2.8)
  const mesh=instances(whole,leafMaterial(art,map),[{x:0,y:-.4,d:0,yaw,scale:1.02}],()=>tint.setRGB(.6,.74,.52))
  mesh.castShadow=mesh.receiveShadow=true
  mesh.customDepthMaterial=leafDepth(map)
  mesh.frustumCulled=false
  // It comes down towards +x, on half of its branches, and the other half
  // breaks and folds over the trunk. Nobody can stand behind a wall of
  // needles that he sees through and the man in front of him doesn't.
  let broken
  const across=new T.Vector3(Math.cos(yaw),0,Math.sin(yaw)),at=new T.Vector3()
  const group=new T.Group().add(mesh)
  group.userData.crush=down=>{
    if(down && !broken){
      broken=whole.clone()
      const {position}=broken.attributes
      for(let i=0;i<position.count;i++){
        at.fromBufferAttribute(position,i)
        const out=at.clone().sub(whole.spine(at.y)).dot(across)
        if(out<-.22) at.addScaledVector(across,(-.22+(out+.22)*.15)-out)
        position.setXYZ(i,at.x,at.y,at.z)
      }
      broken.computeBoundingSphere()
    }
    mesh.geometry=down?broken:whole
  }
  return group
}

// The village zelkova keeps the last gold of the year.
export function elderCrown(art,limbs,map){
  const shape=new Shape(),rng=random(1392),leaf=new T.Color(),root=limbs.root
  for(const {x,y,d,a,twig} of limbs.tips) for(let k=0;k<(twig?9:5);k++){
    const angle=a+(k-4)*.62+rng()*.5,rise=.1+rng()*.9
    const direction=new T.Vector3(Math.cos(angle),rise,Math.sin(angle)).normalize()
    const across=new T.Vector3().crossVectors(direction,up).normalize().applyAxisAngle(direction,(rng()-.5)*2.2)
    const at=new T.Vector3(x-root.x,y-root.y,root.d-d).addScaledVector(direction,-.5)
    const size=2.3+rng()*1.3,normal=new T.Vector3(at.x*.16,1,at.z*.16).normalize()
    leaf.setRGB(1.05+.25*rng(),.92+.22*rng(),.55+.2*rng())
    shape.card(tile.oak[k%3],at,direction,across,size,size,normal,leaf,.7+.4*rng(),.16)
  }
  const mesh=instances(shape.build(),leafMaterial(art,map),[{...root,yaw:0,scale:1}],()=>tint.setScalar(1))
  mesh.castShadow=mesh.receiveShadow=true
  mesh.customDepthMaterial=leafDepth(map)
  return mesh
}

export function undergrowth(art,plan,map){
  const quality=art.quality,rng=random(661)
  const shape=new Shape(),white=new T.Color(0xffffff)
  // Three crossed planes with their roots together.
  for(let k=0;k<3;k++){
    const a=k*Math.PI/3+.3,across=new T.Vector3(Math.cos(a),0,Math.sin(a))
    const lean=new T.Vector3(-Math.sin(a)*.16,1,Math.cos(a)*.16).normalize()
    shape.card([0,3],new T.Vector3(0,-.11,0),lean,across,1,1,up,white,1,0,1,.3)
  }
  const clump=shape.build(),uv=clump.attributes.uv
  for(let i=0;i<uv.count;i++) uv.setXY(i,i%2,Math.floor(i/2)%2)
  const material=leafMaterial(art,map,{ground:true})
  const {field}=plan,chunks=new Map()
  const target=[20000,56000,104000,124000][quality]
  for(let i=0;i<target;i++){
    const x=(rng()-.5)*2*(bounds.width+4),d=bounds.start-6+rng()*(bounds.end-bounds.start+14)
    const pick=rng(),size=rng(),yaw=rng()*6.28,hue=rng()
    const {path,forest,gravel,mud}=groundCover(x,d)
    const across=Math.abs(x-streamX(d))-streamHalfWidth(d)
    const cluster=.5+.5*Math.sin(x*.61+Math.sin(d*.37)*2)*Math.sin(d*.53+Math.cos(x*.29)*2)
    if(path>.42||gravel>.5||mud*.8>pick||across<.4) continue
    const steep=Math.abs(groundHeight(x+.5,d)-groundHeight(x-.5,d))
    if(steep>.85||!field.open(x,d,.16)&&Math.abs(x)<48) continue
    let item
    const bank=across<4.6,cut=cutAway(x,d)
    if(bank&&pick>.8) item={at:tile.shrub[i%2],scale:1.1+.9*size,wide:.95}
    else if(forest>.5){
      if(cluster+pick*.7<.62 || cut && pick>.72) continue
      if(pick>.78) item={at:tile.fern[i%2],scale:.62+.5*size,wide:1.35,rust:true}
      else if(pick>.72) item={at:tile.shrub[i%2],scale:.9+.7*size}
      else item={at:tile.grass[i%3],scale:.24+.34*size,wide:1.7}
    }else{
      if(cluster+pick*.8<.5) continue
      item={at:tile.grass[i%3],scale:(bank?.6:.26)+.46*size*(.35+cluster),wide:1.6}
    }
    const y=groundHeight(x,d)
    Object.assign(item,{x,d,y,yaw,hue,edge:Math.min(1,Math.max(.4,trailDistance(x,d)/1.6))})
    item.tall=item.edge*(cut?.45:1)
    const key=Math.floor(x/16)+','+Math.floor(d/16)
    if(!chunks.has(key)) chunks.set(key,[])
    chunks.get(key).push(item)
  }
  // The land goes on past the end of the walk, and so does what grows on it.
  for(let i=0;i<target*.05;i++){
    const x=(rng()-.5)*90,d=bounds.end+6+rng()*38,size=rng()
    if(rng()<(d-bounds.end)/60) continue
    const fern=rng()>.7,key='north'+Math.floor(x/16)+','+Math.floor(d/16)
    if(!chunks.has(key)) chunks.set(key,[])
    chunks.get(key).push({at:fern?tile.fern[i%2]:tile.grass[i%3],scale:fern?.62+.5*size:.3+.4*size,wide:1.5,rust:fern,x,d,y:landscapeHeight(x,d),yaw:rng()*6.28,hue:rng()})
  }
  const group=new T.Group(),patches=[]
  for(const items of chunks.values()){
    const geometry=clump.clone()
    geometry.setAttribute('tile',new T.InstancedBufferAttribute(Float32Array.from(items.flatMap(({at:[c,r]})=>[c,3-r])),2))
    const mesh=instances(geometry,material,items,({hue,rust})=>rust?tint.setRGB(.95+.35*hue,.62+.2*hue,.5):tint.setRGB(.5+.3*hue,.47+.25*hue,.33+.17*hue))
    mesh.receiveShadow=true
    group.add(mesh)
    patches.push({mesh,items})
  }
  const reach=[24,40,56,68][quality],pressed=new Set(),flat=new T.Matrix4()
  return {group,update(eye){
    for(const {mesh} of patches){
      const {center,radius}=mesh.boundingSphere
      mesh.visible=Math.hypot(eye.x-center.x,eye.z-center.z)<reach+radius
    }
  },
  // Somebody sits or lies here now. Nothing grows through him.
  press({x,d},room){
    const spot=[Math.round(x*3),Math.round(d*3),room].join()
    if(pressed.has(spot)) return
    pressed.add(spot)
    for(const {mesh,items} of patches){
      const {center,radius}=mesh.boundingSphere
      if(Math.hypot(x-center.x,d+center.z)>radius+room) continue
      items.forEach((item,i)=>{
        if(Math.hypot(item.x-x,item.d-d)>room) return
        mesh.setMatrixAt(i,flat.makeScale(0,0,0).setPosition(item.x,item.y,-item.d))
        mesh.instanceMatrix.needsUpdate=true
      })
    }
  }}
}
