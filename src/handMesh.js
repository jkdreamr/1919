import * as T from 'three'

// Sculpted poses share a wrist origin. Positions are hundredths of
// a millimetre, followed by sRGB skin tones and triangle indices.
const poses=new Map()
let crowd

// All five sculpts end with separate nail plates. Keep their borders and
// pale crescents in vertex colour so they follow both finger morphs.
function nailBeds(geometry){
  const {color}=geometry.attributes
  const rows=13,columns=11
  const start=color.count-5*rows*columns
  geometry.userData.nailStart=start
  const tip=new T.Color(0xe8cfb4)
  const bed=new T.Color()
  for(let i=start;i<color.count;i++){
    const row=Math.floor((i-start)/columns)%rows
    const side=Math.abs(2*((i-start)%columns)/(columns-1)-1)
    const crescent=Math.max(0,1-Math.abs(row+2.6*side*side-1.8)*.53)
    bed.fromBufferAttribute(color,i)
    bed.lerp(tip,.34*crescent+.82*T.MathUtils.smoothstep(row+1.5*side*side,7.8,10.5))
    bed.multiplyScalar(1-.26*side**4-.16*(1-T.MathUtils.smoothstep(row,0,2)))
    color.setXYZ(i,bed.r,bed.g,bed.b)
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
  const {smoothstep}=T.MathUtils
  for(let i=0;i<rest.count;i++){
    const x=rest.getX(i), y=rest.getY(i), z=rest.getZ(i)
    const distal=smoothstep(-x,.005,.077)
    const thumb=smoothstep(z,.003,.024)*smoothstep(y,-.012,.01)
    if(pose==='open'){
      const curl=distal*(1-thumb)
      target.setXYZ(i,x+.012*curl,y-.18*(y+.021)*curl-.014*thumb*distal,
        z+.023*curl-.009*thumb*distal)
    }else{
      const pressure=smoothstep(-x,.012,.049)
      const pad=smoothstep(z,-.031,-.014)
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
