import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {random} from './field.js'
import {groundHeight,streamX,streamHalfWidth,waterHeight} from './relief.js'
import {groundTextures,landscapeHeight,mist,rain,stream,terrain} from './mountainGround.js'
import {foliageTexture,undergrowth,woods} from './mountainTrees.js'
import {buildings} from './mountainBuildings.js'

let scans
// Call early to have the scanned rocks decoded before the map is built.
export const loadMountains=()=>scans??=new GLTFLoader().loadAsync('/mountains/nature.glb').then(({scene})=>{
  const parts={}
  scene.updateMatrixWorld(true)
  scene.traverse(mesh=>{
    if(!mesh.isMesh) return
    const geometry=mesh.geometry.clone()
    // Undo the quantised layout: instances need plain floats in metres.
    for(const name of ['position','normal']){
      const from=geometry.attributes[name],to=new Float32Array(from.count*3)
      for(let i=0;i<from.count;i++) to.set([from.getX(i),from.getY(i),from.getZ(i)],i*3)
      geometry.setAttribute(name,new T.BufferAttribute(to,3))
    }
    geometry.applyMatrix4(mesh.matrixWorld)
    geometry.computeBoundingBox()
    const box=geometry.boundingBox,size=box.getSize(new T.Vector3()),centre=box.getCenter(new T.Vector3())
    // Unit footprint resting on the origin.
    geometry.translate(-centre.x,-box.min.y,-centre.z).scale(1/size.x,1/size.y,1/size.z)
    parts[mesh.name||mesh.parent.name]={geometry,size,map:mesh.material.map,normalMap:mesh.material.normalMap}
  })
  return parts
}).catch(error=>{scans=null;throw error})

const pose=new T.Object3D(),tone=new T.Color()
function batch(geometry,material,items){
  const mesh=new T.InstancedMesh(geometry,material,items.length)
  items.forEach((item,i)=>{
    pose.position.set(item.x,item.y,-item.d)
    pose.rotation.set(item.pitch||0,item.yaw||0,item.roll||0,'YXZ')
    pose.scale.set(item.w,item.h,item.l)
    pose.updateMatrix()
    mesh.setMatrixAt(i,pose.matrix)
    mesh.setColorAt(i,tone.setScalar(item.tone??1))
  })
  mesh.castShadow=mesh.receiveShadow=true
  mesh.matrixAutoUpdate=false
  return mesh
}

// Scans carry their own colour. A world-space fracture map keeps the largest
// bluffs sharp at arm's length and joins neighbouring pieces together.
function rockMaterial(art,scan,strength=1){
  const material=new T.MeshStandardMaterial({map:scan?.map??art.tex.cliff,normalMap:scan?.normalMap??null,roughness:.94,color:scan?0xffffff:0xb9b2a8})
  material.customProgramCacheKey=()=>'mountain rock'+!!scan
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{rock:{value:art.tex.cliff},rockRelief:{value:art.tex.cliff.userData.relief},weathering:{value:art.tex.weathering},wetness:art.wetness,strength:{value:strength}})
    shader.vertexShader='varying vec3 spot,facing;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nspot=(instanceMatrix*vec4(position,1.)).xyz;')
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nfacing=normalize(mat3(instanceMatrix)*(objectNormal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))));')
    shader.fragmentShader='uniform sampler2D rock,rockRelief,weathering; uniform float wetness,strength; varying vec3 spot,facing; vec3 crag;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 w=pow(abs(normalize(facing)),vec3(4.)); w/=dot(w,vec3(1.));
        vec3 q=spot*.43;
        vec3 detail=texture2D(rock,q.zy).rgb*w.x+texture2D(rock,q.xz).rgb*w.y+texture2D(rock,q.xy).rgb*w.z;
        crag=vec3(0.,texture2D(rockRelief,q.zy).yx*2.-1.)*w.x+vec3(texture2D(rockRelief,q.xy).xy*2.-1.,0.)*w.z;
        vec3 ty=texture2D(rockRelief,q.xz).xyz*2.-1.; crag+=vec3(ty.x,0.,ty.y)*w.y;
        ${scan?'vec3 own=texture2D(map,vMapUv).rgb; diffuseColor.rgb*=own*(.45+1.5*dot(detail,vec3(.33)));':'diffuseColor.rgb*=detail*.95;'}
        vec3 stain=texture2D(weathering,spot.xz*.11+spot.y*.07).rgb;
        float moss=smoothstep(.5,.75,normalize(facing).y*.5+stain.g*.52+(detail.g-.35)*.5);
        diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(.72,.79,.86),vec3(1.02,.96,.88),stain.r),vec3(.085,.1,.04)*(.6+1.6*detail.g),moss*.72);
        diffuseColor.rgb*=1.-.3*wetness;
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.94,.5,wetness*.7);')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(crag,0.)).xyz*.7*strength);')
  }
  return material
}

function rocks(art,plan,parts,group){
  const rng=random(83),kinds=Object.entries(parts),of=prefix=>kinds.filter(([name])=>name.startsWith(prefix))
  const lists=new Map()
  const put=(name,item)=>{if(!lists.has(name)) lists.set(name,[]);lists.get(name).push(item)}
  const large=of('rock_moss_set_01').map(([n])=>n),small=of('rock_moss_set_02').map(([n])=>n),faces=of('rock_face').map(([n])=>n)
  const pick=list=>list[Math.floor(rng()*list.length)]
  for(const {x,d,w,l,h} of plan.bluffs){
    // Fractured blocks lean on one another inside the cover footprint.
    for(let i=0;i<9;i++){
      const u=((i%3)-1)*w*.29+(rng()-.5)*.5,v=(Math.floor(i/3)-1)*l*.29+(rng()-.5)*.6
      const core=1-.3*Math.hypot(u/w,v/l)*2,tall=h*(i===4?1.12:.66+.34*rng())*core
      const px=x+u,pd=d+v,y=groundHeight(px,pd)
      put(pick(large),{x:px,y:y-.5,d:pd,w:w*.56,h:tall+.6,l:l*.56,yaw:Math.floor(rng()*4)*Math.PI/2+(rng()-.5)*.5,pitch:(rng()-.5)*.22,roll:(rng()-.5)*.22,tone:.82+.25*rng()})
    }
  }
  for(const {x,d,w,l,h,yaw,small:little} of plan.boulders){
    const y=groundHeight(x,d)
    put(pick(little?small:large),{x,y:y-h*.16,d,w:w*1.1,h:h*1.2,l:l*1.1,yaw,tone:.85+.3*rng()})
    if(!little) for(let i=0;i<3;i++){
      const a=rng()*6.28,s=.3+rng()*.4,px=x+Math.cos(a)*w*.55,pd=d+Math.sin(a)*l*.55
      put(pick(small),{x:px,y:groundHeight(px,pd)-.08,d:pd,w:s,h:s*.6,l:s,yaw:a})
    }
  }
  // Rock walls close both rims, stepping back up the hillside.
  for(const side of [-1,1]) for(let d=-44;d<158;d+=5.4){
    const x=side*(49.6+rng()*2.4),v=d+rng()*3,size=5+rng()*3.5
    put(pick(large),{x,y:landscapeHeight(x,v)-1.4,d:v,w:size,h:4.2+rng()*3.6,l:size*1.2,yaw:rng()*6.28,pitch:(rng()-.5)*.3,roll:(rng()-.5)*.3})
  }
  // Worn stones in the stream, denser where the bed is narrow or steep.
  for(let i=0;i<230;i++){
    const d=-46+rng()*206,half=streamHalfWidth(d),x=streamX(d)+(rng()-.5)*2.3*half,s=.2+rng()**2*.75
    if(Math.hypot(x-30,d-37)<2.6||Math.hypot(x-30,d-75)<2.6||Math.abs(d-105)<3.2) continue
    put(pick(small),{x,y:groundHeight(x,d)-s*.12,d,w:s,h:s*.62,l:s*.9,yaw:rng()*6.28,tone:.72+.3*rng()})
  }
  for(const {x,d,y,yaw,size} of plan.stumps) put('tree_stump_02',{x,y:y-.1,d,w:1.25*size,h:.62*size,l:1.25*size,yaw})
  for(const {x,d,length,across} of plan.logs){
    const a=groundHeight(x-(across?length/2:0),d-(across?0:length/2)),b=groundHeight(x+(across?length/2:0),d+(across?0:length/2))
    const slope=Math.atan2(b-a,length)
    put('dead_tree_trunk_02',{x,y:(a+b)/2-.1,d,w:length,h:.86,l:.86,yaw:across?0:Math.PI/2,roll:slope})
  }
  // Exposed roots grip the banks beside the forest trail.
  for(const [x,d,yaw] of [[-5.6,-14,1],[4,-22,2.4],[-23.6,24,.4],[-34,42,4],[-26,84,1.7],[-9,112,3]]) put('root_cluster_01',{x,y:groundHeight(x,d)-.42,d,w:3.4,h:1.1,l:2.3,yaw})
  for(const [name,items] of lists){
    const scan=parts[name]
    if(scan) group.add(batch(scan.geometry.clone(),/rock/.test(name)?rockMaterial(art,scan,faces.includes(name)?.5:1):new T.MeshStandardMaterial({map:scan.map,normalMap:scan.normalMap,roughness:.9,color:0xc9c0b6}),items))
  }
}

export function mountainArt(art,plan){
  // Art lays a flat lane before the map is known. Replace that ground, its
  // gravel and its grass; keep the sky, sun and shared wind and rain clocks.
  const {scene}=art
  for(const child of [...scene.children]) if(child.isMesh&&child.geometry.type==='PlaneGeometry'){
    scene.remove(child)
    child.geometry.dispose()
    child.material.dispose()
  }
  art.batches={}
  art.grass={positions:[],colors:[],indices:[]}
  scene.fog.color.setHex(0x8f9ca3)
  scene.fog.density=.0088

  const root=new T.Group()
  root.name='Mountain battlefield'
  const textures=groundTextures(),leaves=foliageTexture()
  // These maps belong to one valley. The GLB scans are shared across retries.
  root.userData.localMaps=[textures.colour,textures.relief,leaves]
  const {group:village,stones,elder}=buildings(art,plan)
  const forest=woods(art,plan,leaves),plants=undergrowth(art,plan,leaves)
  root.add(terrain(art,textures),stream(art),village,forest.group,plants.group,mist(art,art.quality),rain(art,art.quality))
  const pebble=new T.IcosahedronGeometry(.5,1),p=pebble.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.14*Math.sin(x*9+y*7)+.1*Math.sin(z*11-y*5)
    p.setXYZ(i,x*k,Math.sign(y)*Math.min(.42,Math.abs(y*k)),z*k)
  }
  pebble.computeVertexNormals()
  root.add(batch(pebble,rockMaterial(art,null),stones))
  const scan=new T.Group()
  root.add(scan)
  scene.add(root)
  const ready=Promise.all([textures.ready,loadMountains().then(parts=>{
    // A chapter change during the download drops the scene.
    if(!root.parent || root.userData.disposed) return
    rocks(art,plan,parts,scan)
    scan.updateMatrixWorld(true)
    art.sun.shadow.needsUpdate=true
  })])
  ready.catch(error=>console.error('Mountain scans did not load',error))
  plan.ready=ready
  root.updateMatrixWorld(true)
  // Level of detail follows whichever camera draws the scene, so no extra
  // per-frame call is needed from the view.
  const probe=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,0,0,0,0,0],3)),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}))
  probe.frustumCulled=false
  probe.renderOrder=-20
  const eye=new T.Vector3(Infinity,0,0)
  const update=at=>{
    if(eye.distanceToSquared(at)<1) return
    eye.copy(at)
    forest.update(at)
    plants.update(at)
  }
  probe.onBeforeRender=(renderer,_scene,camera)=>update(camera.position)
  root.add(probe)
  update(new T.Vector3(0,6,32))
  return plan
}
