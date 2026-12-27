import * as T from 'three'

// Sculpted poses share a wrist origin. Positions are hundredths of
// a millimetre, followed by sRGB skin tones and triangle indices.
const poses=new Map()
let crowd

// All five sculpts end with separate nail plates. Keep their borders and
// pale crescents in vertex colour so they follow both finger morphs.
const rows=13,columns=11,nailSize=rows*columns
const {smoothstep:smooth,clamp}=T.MathUtils

// Repeatable value noise in the sculpt's own space, about zero.
function mottle(x,y,z,scale){
  x*=scale; y*=scale; z*=scale
  const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z)
  const u=smooth(x-a,0,1),v=smooth(y-b,0,1),w=smooth(z-c,0,1)
  let sum=0
  for(let i=0;i<8;i++){
    const p=i&1,q=i>>1&1,r=i>>2
    const hash=Math.sin((a+p)*127.1+(b+q)*311.7+(c+r)*74.7)*43758.5453
    sum+=(p?u:1-u)*(q?v:1-v)*(r?w:1-w)*(hash-Math.floor(hash)-.5)
  }
  return sum
}

function nailBeds(geometry){
  const {color,position}=geometry.attributes
  const start=color.count-5*nailSize
  geometry.userData.nailStart=start
  const edge=new T.Color(0xb39a7d),dirt=new T.Color(0x3a271b)
  const bed=new T.Color()
  const point=new T.Vector3()
  for(let i=start;i<color.count;i++){
    const order=i-start
    const row=Math.floor(order/columns)%rows,column=order%columns
    const finger=Math.floor(order/nailSize)
    const side=Math.abs(2*column/(columns-1)-1)
    const worn=mottle(finger*3.1,column*.6,row*.22,1)
    // A trimmed free edge is a narrow, uneven line. The crescent stays
    // faint, and work leaves a dark line below the edge and in the folds.
    const crescent=Math.max(0,1-Math.abs(row+2.6*side*side-1.8)*.53)
    const free=smooth(row+1.7*side*side+.9*worn,10.1,11.2)
    const soil=smooth(row+1.7*side*side+1.3*worn,9.4,10.2)*(1-free)
    bed.fromBufferAttribute(color,i).multiplyScalar(.83+.16*worn)
    bed.g*=.95
    bed.lerp(edge,.17*crescent+.62*free)
    bed.lerp(dirt,.34*soil+.5*side**6+.34*(1-smooth(row,0,1.6)))
    color.setXYZ(i,bed.r,bed.g,bed.b)
  }
  // Cut the plates back to a working length. Each column slides along
  // itself, so the nail keeps its seat, width and curvature.
  for(let nail=start;nail<color.count;nail+=nailSize){
    for(let column=0;column<columns;column++){
      const side=Math.abs(2*column/(columns-1)-1)
      const at=row=>nail+row*columns+column
      const path=[]
      for(let row=0;row<rows;row++) path.push(new T.Vector3().fromBufferAttribute(position,at(row)))
      const reach=1-.1*(1+.35*side*side)-.035*mottle(nail,column,2,.7)
      for(let row=7;row<rows;row++){
        const along=7+(row-7)*(1-(1-reach)*12/5)
        const low=Math.min(rows-2,Math.floor(along))
        point.copy(path[low]).lerp(path[low+1],along-low)
        position.setXYZ(at(row),point.x,point.y,point.z)
      }
    }
  }
}

// Tone the sculpt by its own relief. Hollows hold soil and shadow, high
// skin over the joints is dry and flushed, and the back of the hand has
// the uneven tan of outdoor work.
function weatherSkin(geometry){
  const {color,position,normal}=geometry.attributes
  const index=geometry.index.array
  const start=geometry.userData.nailStart
  const mean=new Float32Array(position.count*4)
  for(let i=0;i<index.length;i+=3){
    for(let j=0;j<3;j++){
      const a=index[i+j]*4,b=index[i+(j+1)%3]
      mean[a]+=position.getX(b)
      mean[a+1]+=position.getY(b)
      mean[a+2]+=position.getZ(b)
      mean[a+3]++
    }
  }
  const relief=new Float32Array(position.count)
  for(let i=0;i<start;i++){
    const n=mean[i*4+3]||1
    // Positive in a crease, in millimetres below its neighbours.
    relief[i]=1000*((mean[i*4]/n-position.getX(i))*normal.getX(i)
      +(mean[i*4+1]/n-position.getY(i))*normal.getY(i)
      +(mean[i*4+2]/n-position.getZ(i))*normal.getZ(i))
  }
  const nails=[]
  for(let nail=start;nail<color.count;nail+=nailSize){
    const sphere=new T.Sphere().setFromPoints(Array.from({length:nailSize},
      (_,i)=>new T.Vector3().fromBufferAttribute(position,nail+i)))
    nails.push([nail,sphere])
  }
  const p=new T.Vector3(),q=new T.Vector3()
  for(let i=0;i<start;i++){
    p.fromBufferAttribute(position,i)
    const patch=mottle(p.x,p.y,p.z,95),fine=mottle(p.x,p.y,p.z,360)
    const crease=clamp(relief[i]*9,0,1),crown=clamp(-relief[i]*7,0,1)
    let fold=0
    for(const [nail,sphere] of nails){
      if(p.distanceTo(sphere.center)>sphere.radius+.003) continue
      let near=1
      for(let k=0;k<nailSize;k++) near=Math.min(near,p.distanceTo(q.fromBufferAttribute(position,nail+k)))
      fold=1-smooth(near,.0003,.0021)
    }
    const soil=clamp(.21*crease*(1+1.2*patch)+.4*fold*(.7+fine)+.1*smooth(patch,.1,.34),0,.6)
    const flush=.09*patch+.05*fine+.07*crown
    const light=1+.13*patch+.12*fine+.08*crown
    color.setXYZ(i,color.getX(i)*light*(1+flush)*(1-.56*soil),
      color.getY(i)*light*(1-.55*flush)*(1-.64*soil),
      color.getZ(i)*light*(1-.7*flush)*(1-.7*soil))
  }
}

// Optional sixth record. A low-resolution sculpt has two position streams
// (rest and grasp, 1/50 mm) sharing a single index and colour stream.
function readCrowd(data,offset){
  const vertices=data.getUint32(offset,true)
  const count=data.getUint32(offset+4,true)
  offset+=8
  function positions(){
    const points=[]
    for(let i=0;i<vertices;i++,offset+=6){
      points.push(new T.Vector3(data.getInt16(offset,true),data.getInt16(offset+2,true),
        data.getInt16(offset+4,true)).divideScalar(50000))
    }
    return points
  }
  const rest=positions(),grasp=positions()
  const colors=[]
  for(let i=0;i<vertices;i++,offset+=3){
    const color=new T.Color().setRGB(data.getUint8(offset)/255,data.getUint8(offset+1)/255,
      data.getUint8(offset+2)/255,T.SRGBColorSpace)
    colors.push(color)
  }
  const index=new Uint16Array(count)
  for(let i=0;i<count;i++,offset+=2) index[i]=data.getUint16(offset,true)
  return {rest,grasp,colors,index}
}

export function crowdHand(){
  return crowd
}

// Weight the distal joints most heavily and keep the carpus fixed in its
// cuff. Build this one extra shape only for poses which release or reach.
function fingerFlex(geometry,pose){
  const rest=geometry.attributes.position
  const target=rest.clone()
  for(let i=0;i<rest.count;i++){
    const x=rest.getX(i), y=rest.getY(i), z=rest.getZ(i)
    const distal=smooth(-x,.005,.077)
    const thumb=smooth(z,.003,.024)*smooth(y,-.012,.01)
    if(pose==='open'){
      const curl=distal*(1-thumb)
      target.setXYZ(i,x+.012*curl,y-.18*(y+.021)*curl-.014*thumb*distal,
        z+.023*curl-.009*thumb*distal)
    }else{
      const pressure=smooth(-x,.012,.049)
      const pad=smooth(z,-.031,-.014)
      target.setXYZ(i,x+.006*pressure*pad,y+.005*pad*pressure,
        z+pressure*(.017*pad-.005))
    }
  }
  // The original normals follow the relaxed knuckles. Compute their bent
  // counterparts once so the highlights follow the flex in motion.
  const normals=geometry.attributes.normal
  geometry.setAttribute('position',target)
  geometry.deleteAttribute('normal')
  geometry.computeVertexNormals()
  geometry.morphAttributes.normal=[geometry.attributes.normal]
  geometry.morphAttributes.position=[target]
  geometry.setAttribute('position',rest)
  geometry.setAttribute('normal',normals)
}

export function prepareHands(buffer){
  const data=new DataView(buffer)
  const tint=new T.Color()
  let offset=0
  for(const pose of ['spoon','grip','open','pinch','cup']){
    const vertices=data.getUint32(offset,true)
    const count=data.getUint32(offset+4,true)
    offset+=8
    const positions=new Float32Array(vertices*3)
    for(let i=0;i<positions.length;i++,offset+=2) positions[i]=data.getInt16(offset,true)/100000
    const colors=new Float32Array(vertices*3)
    for(let i=0;i<vertices;i++,offset+=3){
      tint.setRGB(data.getUint8(offset)/255,data.getUint8(offset+1)/255,data.getUint8(offset+2)/255,T.SRGBColorSpace)
      tint.toArray(colors,i*3)
    }
    const indices=new Uint16Array(count)
    for(let i=0;i<count;i++,offset+=2) indices[i]=data.getUint16(offset,true)
    const geometry=new T.BufferGeometry()
    geometry.setIndex(new T.BufferAttribute(indices,1))
    geometry.setAttribute('position',new T.BufferAttribute(positions,3))
    geometry.setAttribute('color',new T.BufferAttribute(colors,3))
    nailBeds(geometry)
    geometry.computeVertexNormals()
    weatherSkin(geometry)
    if(pose==='open'||pose==='pinch') fingerFlex(geometry,pose)
    poses.set(pose,geometry)
  }
  crowd=offset<data.byteLength ? readCrowd(data,offset) : undefined
}

export function addHand(parent,material,side,pose){
  const mesh=new T.Mesh(poses.get(pose).clone(),material)
  mesh.scale.x=side
  mesh.name=pose+' hand'
  mesh.userData.skin=true
  parent.add(mesh)
  return mesh
}
