import * as THREE from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {strokes,paintSlate} from './lesson.js'
import {statement} from './statement.js'
import {random} from './field.js'
import {calm} from './feeling.js'
import {drawnBack,hairstyle,heads,sculpt,scalp,shorn,strayHairs,SKIN,EYE,LASH,WATER} from './heads.js'
import {addHand,crowdHand} from './handMesh.js'
import {Coat,beats,gripStrength,tugStrength} from './coat.js'
import {isWork,workHands} from './workHands.js'
import {acts,direct} from './acts.js'
import {Cords} from './cords.js'
import {holdOf,propMesh} from './props.js'
import {ARM,Figure,SHOULDER,clothSurface,figures,foldTexture,narrowed,outfitOf,skinLight} from './figure.js'
import {EYE as FAR_EYE,FACE,HAIR,SKIN as FAR_SKIN,TINTED,flatPerson,isKnown} from './afar.js'
import {bootDetails,coatRings,coatRoll,finish,greyWhiskers,looseHair,satchel,softCap,tailored} from './tailoring.js'

const { sin, cos, PI } = Math
const tau = PI * 2
const v = (x, y, z) => new THREE.Vector3(x, y, z)
const up = v(0, 1, 0)
const downAxis = v(0, -1, 0)
const ivory = 0xf3e8ce, brass = 0xd19b52, ink = 0x242229, carmine = 0xb52235
const leather = 0x593529, cedar = 0x603d2c

// Panel offsets in the RG fold-normal / B cavity atlas, followed by
// the pattern's lower edge and height in metres.
const patterns={
  coat:[0,1,-.15,.7], arm:[1,1,-.565,.62],
  skirt:[0,0,-1,1], leg:[1,0,-.511,.517]
}

// Index the cloth before making any morphs. Six adjacent triangles
// often share one folded corner, except at a dye change or UV seam.
function indexCloth(geometry,corners){
  const {color,sewing}=geometry.attributes
  const indices=new Uint16Array(corners.length)
  const attributes=Object.values(geometry.attributes)
  let count=0
  for(let i=0;i<corners.length;i++){
    const p=corners[i]
    const j=p.index
    if(j!==undefined && color.getX(i)===color.getX(j) && color.getY(i)===color.getY(j)
      && color.getZ(i)===color.getZ(j)
      && (!sewing || sewing.getX(i)===sewing.getX(j) && sewing.getZ(i)===sewing.getZ(j))){
      indices[i]=j
      continue
    }
    for(const attribute of attributes) attribute.copyAt(count,attribute,i)
    p.index=count
    indices[i]=count++
  }
  for(const [name,attribute] of Object.entries(geometry.attributes)){
    const size=attribute.itemSize
    geometry.setAttribute(name,new THREE.BufferAttribute(attribute.array.slice(0,count*size),size))
  }
  geometry.setIndex(new THREE.BufferAttribute(indices,1))
}

// Flat facets with baked fold shading. Each joint gets one triangle batch,
// including seams, clothing, jewelry and hair. No global geometry cache.
class Batch {
  positions = []
  corners = []
  colors = []
  skinStart = Infinity
  skinEnd = Infinity
  tint = new THREE.Color()
  finish = 0
  finishes = []

  triangle(a, b, c, color, shade = 1) {
    this.finishes.push(this.finish)
    const { r, g, b: blue } = this.tint.set(color).multiplyScalar(shade)
    this.corners.push(a,b,c)
    this.positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
    for (let i = 0; i < 3; i++) this.colors.push(r, g, blue)
  }

  // Profiles run bottom to top. Rows give height, two radii, optional
  // offsets in X and Z, and an optional tint for the band above this row.
  loft(color, center, profile, sides = 10, rotation = null, pleat = 0, tailoring = '') {
    const origin = v(...center)
    const transform = p => (rotation ? p.applyQuaternion(rotation) : p).add(origin)
    const pattern=patterns[tailoring]
    const rings=tailoring==='coat'&&center[1]===0?[]:null
    let previous
    for (let j = 0; j < profile.length; j++) {
      const [y, width, depth, x = 0, z = 0] = profile[j]
      const ring = []
      for (let i = 0; i < sides; i++) {
        let angle = tau * i / sides
        let fold = i % 2 ? 1 - pleat : 1
        let lift=0
        if(tailoring==='skirt'){
          // Long hanging folds spread and twist towards the free hem.
          angle+=.043*sin(3*angle+2*y)+.068*y
          const gather=cos(i*PI*.5+.67*sin(3*angle+1.7*y))
          fold=1+.048*cos(5*angle+1.8*y)+.024*sin(9*angle-3*y)
          fold+=gather*pleat*(.68+.13*y+.14*sin(4*angle))
          lift=.012*sin(4*angle)*y+.003*gather
        }else if(rings){
          // The belt cinches the coat. Pull the creases into the sides,
          // leaving the breast and the pressed centre front flatter.
          const belt=1-smooth(Math.abs(y-.11),.035,.19)
          const side=sin(angle)
          const stress=side*side*smooth(y,.1,.23)*(1-smooth(y,.37,.47))
          const gathers=cos(9*angle+2*y+.8*sin(4*angle))
          const bias=sin(4*angle+6*y)+.53*sin(7*angle-3*y)
          const pull=sin(69*y+1.65*bias+.62*side)
          fold=1+(.029*belt+.019*stress)*pull+.016*bias
          fold+=.032*gathers*(1-smooth(y,.02,.2))
          const flare=1-smooth(y,-.12,.02)
          lift=(belt+stress)*.009*bias+flare*(.009*gathers-.011*side*side)
        }else if(tailoring){
          // Bias-cut wrinkles around the elbow, hip and shoulder. Pin the
          // ends to the joint and keep the cuff rings parallel.
          const edge=Math.min(y-profile[0][0],profile.at(-1)[0]-y)
          const weight=THREE.MathUtils.smoothstep(edge,0,.065)
          const limb=tailoring!=='coat'
          const tension=limb ? .7 : .45
          const pull=sin(3*angle+14*y)+.43*cos(7*angle-13*y)
          // Folds radiate from the bend of the joint. The cloth between
          // the joints hangs in long shallow planes.
          const joint=tailoring==='arm' ? -.3 : -.43
          const bent=limb ? .22+.78*Math.exp(-(((y-joint)/.085)**2)) : 1
          const crease=cos((limb?58:81)*y+1.5*pull+(limb?2.3*sin(angle-.5):angle))
          const drape=sin((limb?4:6)*angle+(limb?5:9)*y+1.2*sin(3*angle-8*y))
          lift=weight*tension*(.011*pull+.009*sin(angle*2))
          fold=1+weight*tension*((limb?.026:.048)*pull+.043*drape-.12*bent*Math.max(0,crease)**3)
        }
        const corner=transform(v(x+width*fold*sin(angle),y+lift,z+depth*fold*cos(angle)))
        if(tailoring==='collar'||rings){
          // Dip the front of the neckline and roll the collar down into
          // the overlapping bands, leaving the nape higher than the throat.
          const front=Math.max(0,cos(angle))
          corner.y-=.046*front**3*smooth(y,.443,.546)
          corner.z+=.027*front**3*smooth(y,.443,.546)
        }
        if(pattern && !rotation){
          const [u,t,base,height]=pattern
          const along=THREE.MathUtils.clamp((y-base)/height,.004,.996)
          corner.pattern=[u+(i/sides+.5)%1,t+along,1]
        }
        if(tailoring==='skirt') corner.shade=.56+.44*smooth(fold,.93,1.055)
        else if(tailoring) corner.shade=.69+.33*smooth(fold,.88,1.025)
        ring.push(corner)
      }
      const middle = transform(v(x, y, z))
      for (let i = 0; i < sides; i++) {
        const next = (i + 1) % sides
        if (!j) this.triangle(middle, ring[next], ring[i], color, .65)
        else {
          const band = profile[j - 1][5] ?? color
          const shade = tailoring?1:1-(i%2)*pleat*1.6
          this.triangle(previous[i], previous[next], ring[i], band, shade)
          this.triangle(previous[next], ring[next], ring[i], band, shade)
        }
        if (j === profile.length - 1) this.triangle(middle, ring[i], ring[next], color)
      }
      rings?.push(ring)
      previous = ring
    }
    return rings
  }

  // Sew a flat band along the garment, rolling both edges away from the light.
  // Each row can override the width and the crosswise slope.
  binding(color,path,width,surface=null,back=false){
    const tint=new THREE.Color(color)
    const samples=width<.012?[-1,0,1]:[-1,-.84,0,.84,1]
    let previous
    let length=0
    for(let i=0;i<path.length;i++){
      const center=v(...path[i])
      if(i) length+=center.distanceTo(v(...path[i-1]))
      const tangent=v(...path[Math.min(path.length-1,i+1)]).sub(v(...path[Math.max(0,i-1)]))
      const across=v(-tangent.y,tangent.x,0).normalize()
      const half=(path[i][3]??width)*.5
      const slope=path[i][4]??0
      const row=samples.map(u=>{
        const point=center.clone().addScaledVector(across,half*u)
        const roll=.004*(1-u*u)+.0015*u*sin(i*1.6)
        // Join both faces of a strap at the shoulder ridge.
        point.y+=slope*(point.x-center.x)
        if(center.z!==0) point.z+=back?-roll:roll
        if(surface) point.z+=surface(point.x,point.y,back)
        point.shade=.92+.08*cos(u*1.8+i*.74)
        point.pattern=[u,length,2]
        return point
      })
      if(previous) for(let j=0;j<row.length-1;j++){
        const shade=j===0||j===row.length-2 ? .65 : 1
        const left=back?j+1:j, right=back?j:j+1
        this.triangle(previous[left],row[left],previous[right],tint,shade)
        this.triangle(previous[right],row[left],row[right],tint,shade)
      }
      previous=row
    }
  }

  oval(color, x, y, z, w, h, d, sides = 8) {
    this.loft(color, [x, y, z], [
      [-h, w * .42, d * .42], [-h * .42, w, d],
      [h * .36, w, d], [h, w * .47, d * .47]
    ], sides)
  }

  line(color, start, end, radius, endRadius = radius, sides = 6) {
    const delta = v(...end).sub(v(...start))
    const length = delta.length()
    const orientation = new THREE.Quaternion().setFromUnitVectors(up, delta.normalize())
    this.loft(color, start, [[0, radius, radius], [length, endRadius, endRadius]], sides, orientation)
  }

  box(color, x, y, z, width, height, depth, roll = 0) {
    const c = cos(roll), s = sin(roll)
    const corners = []
    for (let i = 0; i < 8; i++) {
      const u = (i & 1 ? .5 : -.5) * width
      const t = (i & 2 ? .5 : -.5) * height
      corners.push(v(x + u * c - t * s, y + u * s + t * c, z + (i & 4 ? .5 : -.5) * depth))
    }
    for (const [a, b, c, d] of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]]) {
      this.triangle(corners[a], corners[b], corners[c], color)
      this.triangle(corners[a], corners[c], corners[d], color)
    }
  }

  mesh(parent, material, name, x = 0, y = 0, z = 0) {
    return attach(parent,material,name,this.geometry(material,name),x,y,z)
  }

  geometry(material,name) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geometry.computeVertexNormals()
    if(this.drape) geometry.setAttribute('drape',new THREE.BufferAttribute(this.drape,1))
    if(material.map&&!material.userData.firstPerson){
      const sewing=new THREE.BufferAttribute(new Float32Array(this.corners.length*3),3)
      for(let start=0;start<this.corners.length;start+=3){
        const corners=this.corners
        const a=corners[start].pattern, b=corners[start+1].pattern, c=corners[start+2].pattern
        const surface=8*this.finishes[start/3]
        if(!a||!b||!c){
          if(surface) for(let i=start;i<start+3;i++) sewing.setZ(i,surface)
          continue
        }
        const wrap=a[2]===1&&Math.max(a[0],b[0],c[0])-Math.min(a[0],b[0],c[0])>.5
        for(let i=start;i<start+3;i++){
          const [u,t,type]=corners[i].pattern
          sewing.setXYZ(i,wrap&&Number.isInteger(u)?u+.999:u,t,type+surface)
        }
      }
      geometry.setAttribute('sewing',sewing)
    }
    if (['Head','Sleeve','Jacket','Rolled coat','Skirt','Cuff','Leg','Shin','Shoe','Left hand','Right hand','Rice','Spoon','Spoonful','Basket','Dishes'].includes(name)) {
      // Faces in each loft already share corner objects. Use their identity
      // to smooth normals without building coordinate strings for every face.
      const normal=geometry.attributes.normal
      const groups=new Map()
      const ids=[]
      for(let i=0;i<normal.count;i++){
        const key=this.corners[i]
        if(!groups.has(key)) groups.set(key,v())
        const sum=groups.get(key)
        sum.x+=normal.getX(i)
        sum.y+=normal.getY(i)
        sum.z+=normal.getZ(i)
        ids.push(sum)
      }
      for(const value of groups.values()) value.normalize()
      ids.forEach((n,i)=>normal.setXYZ(i,n.x,n.y,n.z))
      const colors=geometry.attributes.color
      const head=name==='Head'
      const uv=new THREE.BufferAttribute(new Float32Array(normal.count*2),2)
      for(let i=0;i<normal.count;i++){
        const x=this.positions[i*3],y=this.positions[i*3+1],z=this.positions[i*3+2]
        const skin=i>=this.skinStart&&i<this.skinEnd
        uv.setXY(i,skin?-8:x*3+z*1.71,y*3+z*.77)
        const occlusion=this.corners[i].shade??1
        let tone=skin||head||material.userData.firstPerson?1-.14*Math.max(0,-normal.getY(i)):
          (.97+.04*cos(44*y+13*x+sin(26*z))+.026*cos(130*y+sin(x*13)*3))*(1-.25*Math.max(0,-normal.getY(i)))
        tone*=occlusion
        if(name==='Skirt') tone*=.57+.43*smooth(-y,.036,.23)
        if(name==='Jacket' && !skin && this.corners[i].pattern?.[2]===1){
          const shoulder=smooth(Math.abs(x),.073,.158)*smooth(y,.14,.33)*(1-smooth(y,.39,.492))
          tone*=1-.27*shoulder
          if(z>.06) tone*=.69+.31*smooth(Math.abs(x)+(.48-y),.05,.266)
        }
        colors.setXYZ(i,colors.getX(i)*tone,colors.getY(i)*tone,colors.getZ(i)*tone)
      }
      geometry.setAttribute('uv',uv)
    }
    // The packed hands share an index stream across both poses. Compact
    // the sleeve and its grip target in the same first-corner order.
    const packedArm=(name==='Sleeve'||name==='Cuff') && crowdHand()
    if(packedArm||name==='Jacket'||name==='Skirt'||name==='Leg'||name==='Shin') indexCloth(geometry,this.corners)
    this.corners.length=0
    return geometry
  }
}

function attach(parent,material,name,geometry,x=0,y=0,z=0){
  const mesh=new THREE.Mesh(geometry,material)
  mesh.position.set(x,y,z)
  mesh.name=name
  mesh.castShadow=mesh.receiveShadow=!material.userData.firstPerson
  parent.add(mesh)
  return mesh
}

// The scene owns the optional cache. Only finished, immutable buffers are
// shared. Morph weights, material uniforms and transforms belong to each rig.
function pattern(cache,key,make){
  if(!cache) return make()
  if(!cache.parts.has(key)) cache.parts.set(key,cache.previous?.get(key)??make())
  return cache.parts.get(key)
}

// Standalone rigs own their batches and materials. The view disposes
// prepared rigs as a scene so shared geometry is released only once.
// Externally attached effects are caller-owned, including children of tip.
function rig(name, firstPerson = false) {
  const root = new THREE.Group()
  root.name = name
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .84, fog: !firstPerson
  })
  material.userData.firstPerson = firstPerson
  // Keep a stable shader variant on each material. Switching a shared
  // material between instanced, morphed and ordinary meshes makes Three
  // rebuild the program parameters on every draw.
  const variants=new Set([material])
  function variant(){
    const copy=material.clone()
    copy.onBeforeCompile=material.onBeforeCompile
    variants.add(copy)
    return copy
  }
  root.userData.dispose = () => {
    root.traverse(node => {
      if (variants.has(node.material)) {
        node.geometry.dispose()
        node.customDepthMaterial?.dispose()
      }
    })
    for(const mat of variants) mat.dispose()
  }
  return { root, material, variant }
}

// Keep a small stock of cuts for the scene's shared jacket and sleeve
// buffers. The face, headcloth and set of the cap vary independently.
const fieldCoats = [
  {coat:0x8a7650, strap:0x492f25, bag:0x79573a, pack:true, wear:.48},
  {coat:0x78694a, strap:0x382723, bag:0x59432e, wear:.26},
  {coat:0x86724a, strap:0x5e3f2b, bag:0x897451, pack:true, roll:0x938870, wear:.85},
  {coat:0x9a8762, strap:0x99805b, bag:0x67513d, wear:1},
  {coat:0x756545, strap:0x412924, bag:0x846945, pack:true, wear:.63}
]
const resistanceCoats = [
  {coat:0x5f6059, scarf:0x839e9c, strap:0x614331, bag:0x89735a, wear:.62},
  {coat:0x77705d, scarf:0x455e70, strap:0x49372d, bag:0x5f4d3e, roll:0xb3a584, wear:.81},
  {coat:0x4e4f4f, scarf:0x64848d, strap:0x876345, bag:0x89765c, pack:true, wear:.36},
  {coat:0x8c7d64, scarf:0x506a79, strap:0x543323, bag:0x725431, wear:1},
  {coat:0x645f4e, scarf:0x95aba9, strap:0x675642, bag:0x626252, roll:0x79644d, wear:.59}
]

// People whose clothes are part of the story. Set as the activity of an actor.
const outfits={
  // Nam-il, two winters in the hills. Without it he and Dong-wook are one man in two coats.
  namil:{whiskers:25,stubble:.62,hair:0x231d1b},
  // A tiger hunter from the hills: farm jacket, headcloth, no uniform at all.
  hunter:{coat:0xa3957a,trim:0xe9dfc8,tunic:false,wrap:true,whiskers:24,grey:true,hair:0x5d5752,puttees:0xc2b497,portrait:15,face:15},
  // An apron’s worth of town clothes on two men who own none.
  vendor:{coat:0xcfc4a8,trim:0x4e5a5e,armed:false,tunic:false,wrap:true,cap:undefined,puttees:0xa79a7f},
  porter:{coat:0x97866a,trim:0x5c4b3b,tunic:false,wrap:true,puttees:0x6e6049},
  halmoni:{coat:0xd8cfba,bottom:0x716a66,trim:0x5a4a4a,hair:0xb8b3ab,height:.872,build:.94,face:18,grey:true},
  // Up before anybody else, with her hair not yet done.
  unpinned:{loose:true,hair:0x0e0b0d,coat:0xf4eee0,bottom:0xd9d3c4,trim:0xe6dfce},
  // Three days after a birth: her hair is down, and the dark red ribbon says
  // whose wife and mother she is.
  delivered:{loose:true,hair:0x120d10,coat:0xd9b09c,bottom:0x51636b,trim:0x6b2438},
  boy:{skirt:false,coat:0xd2c7ab,bottom:0x8f8268,height:.66,hair:0x1c1a1c},
  // The same boy in a grown man’s jacket.
  jacket:{skirt:false,coat:0x605f5e,bottom:0x8f8268,height:.66,build:1.22,hair:0x1c1a1c},
  lent:{coat:0xd9d0b9,tunic:false,trim:0x6b6156},
  // Dong-wook as somebody's brother-in-law. He can still pick up a rifle.
  farmhand:{coat:0xe2dccb,bottom:0xcfc6b0,trim:0x8d8371,tunic:false,cap:undefined,uncapped:true,plain:true,puttees:0xd3cab4},
  // His cap has gone wherever the rest of the roof went.
  bareheaded:{cap:undefined,uncapped:true},
  interpreter:{coat:0x333b44,bottom:0x2a3037,trim:0x20262c,hat:true,skirt:false,height:.985,face:10,frames:'round'}
}
function wardrobe(role, seed, activity) {
  const style=dressed(role,seed)
  return outfits[activity]?Object.assign(style,outfits[activity]):style
}
function dressed(role, seed) {
  // Recurring characters retain their likeness even if spawn order changes.
  const identity = { mother: 8, father: 10, sister: 1, mentor: 24, lee: 7, friend: 12, clerk: 41 }[role]
  let state = Math.imul((identity ?? (Number(seed) || 0)) + 17, 2654435761) >>> 0
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const pick = values => values[Math.floor(random() * values.length)]
  const young = role === 'sister' || role === 'child'
  const skirt = ['mother', 'sister', 'woman'].includes(role) || (role === 'child' && random() > .5)
  const guard = ['general','soldier','official','enemy','clerk'].includes(role)
  // Officers in a line have consecutive seeds. Vary their silhouettes and
  // the wear of the dye independently of the animation clock.
  const uniform = role==='enemy' || role==='soldier'
  const serial = Math.abs(Math.trunc(seed||0))
  const rankIndex = serial%5
  const fighter = role==='ally'
  const kit = uniform ? fieldCoats[rankIndex] : fighter ? resistanceCoats[rankIndex] : null
  const armed = ['enemy','soldier','ally','lee','mentor'].includes(role)
  // The first LCG sample varies very little between consecutive marchers.
  // Fold the lower bits into the dye choice without changing their faces.
  const linens=[0xe3d7be, 0xccc5b1, 0xfff1d8, 0xd1cfbe, 0xa6b9bb]
  const dye=Math.floor(random()*4294967296)
  const linen=linens[((dye^(dye>>>16))>>>0)%linens.length]
  // Consume the original dye sample to preserve all subsequent rig and gait seeds.
  const dyeLot=random()
  const palettes = {
    mother: [0xe4cfab, 0x435e63, 0x753038],
    father: [0xcfb991, 0x655f53, 0x4c4a45],
    sister: [0xf7d48d, 0x995161, 0x2a6468],
    friend: [0xdedcc9, 0x3b4958, 0x2a4e5c],
    mentor: [0x6f5139, 0x3f3a37, 0x997244],
    lee: [0x605f5e, 0x4b4541, 0xb47a43],
    ally: [kit?.coat, rankIndex%2 ? 0x544d43 : 0x41454a, kit?.scarf],
    enemy: [kit?.coat, rankIndex%2 ? 0x756a51 : 0x605b40, 0x952c27],
    general: [0x494a3d, 0x373932, 0xa83426],
    official: [0x36414c, 0x252d34, 0x293342],
    clerk: [0x20242c, 0x1b1e24, 0xd8d0b8],
    soldier: [kit?.coat, 0x56543c, 0x9d362a],
    prisoner: [0x948d81, 0x6a6964, 0x565658]
  }
  const [coat, bottom, trim] = palettes[role] ?? [
    linen, pick(skirt ? [0x435269, 0x707f7a, 0x555263, 0x8e6760] : [0xa9a08c, 0x897e6d, 0xc4b79c]),
    pick([0x77444a, 0x334e60, 0x425855])
  ]
  const height = young ? (role === 'sister' ? .75 : .58 + .18 * random()) :
    ({ mother: .937, mentor: 1.036, father: 1, friend: 1.006, lee: .986 }[role] ?? (kit?.94:skirt?.868:.928) + random() * (kit?.075:skirt?.1:.115))
  const style = {
    role, young, skirt, guard, armed, coat, bottom, trim, height, kit,
    skin: pick([0xb87959, 0xd69b78, 0xe4af89, 0xc38967, 0xedbc99]),
    hair: role === 'mentor' ? 0x454041 : pick([0x221d21, 0x30262a, 0x1a191e]),
    hat: role === 'father' || (role === 'man' && random() < .29),
    build: kit||armed||young||identity!=null ? .87 + .18 * random() : .835 + .27 * random(), phase: random() * tau,
    jaw: (skirt?.86:.93) + random()*.13, eyeGap: .035 + random()*.006,
    nose: .9+random()*.2, brow: .95+random()*.09, lips:.023+random()*.005
  }
  if(kit){
    // Reuse the same combinations of trousers and wraps across waves.
    style.puttees=rankIndex%2 ? (guard?0x73674f:0x91836b) : (guard?0x4e4031:0x564d43)
    style.stubble = [.04,.19,0,.27,.1,.02,.23][serial%7]
    // Conscripts are twenty. Among those who took to the hills are old men.
    style.grey = !guard && (serial%7===3 || serial%11===9)
    if(style.grey) style.hair=0x49413d
  }
  if(role==='mentor' || role==='lee'){
    const senior=role==='mentor'
    Object.assign(style,{cap:'work',tunic:true,wear:senior?.7:.48,puttees:senior?0x86694a:0x8f7a5b,
      capDye:senior?0x5c4433:0x5e5a57,cant:senior?-.05:.13,portrait:senior?13:12,grey:senior})
    if(senior) Object.assign(style,{jaw:1.02,nose:1.1,brow:1.04,lips:.0245,stubble:.17})
    else Object.assign(style,{hair:0x1c181a,jaw:.93,nose:.98,lips:.0262,eyeGap:.0378})
  }
  // Tae-sik, twenty-one, who writes the lists. The pale cap band, the band on
  // his arm and the round glasses have to say so from across a square.
  if(role==='clerk') Object.assign(style,{height:.972,build:.885,portrait:10,frames:'round',jaw:.9,nose:.96,lips:.0245,
    skin:0xe4b592,hair:0x1c181a,cant:0,incline:.03})
  if(fighter){
    // Three of the five cuts are buttoned tunics. The others keep the
    // crossed farm jacket and neckcloth they left home in.
    style.tunic = rankIndex!==1 && rankIndex!==3
    style.cap = 'field'
    style.capDye = new THREE.Color(kit.coat).lerp(new THREE.Color(0x45433f),.45).getHex()
    style.puttees = [0x9b8d73,0xa99b82,0x8a7a60,0xb3a78f,0x7a6a52][rankIndex]
    style.portrait = [10,14,9,15,11,10,14][serial%7]
    style.wrap = serial%4===0
    style.cant = .19*(dyeLot-.5)
    style.whiskers = [0,0,24,0,15,0,0][serial%7]
    style.frames = serial%17===5
  }
  if(uniform){
    style.height += [.012,-.031,.049,-.009,.024][rankIndex]
    style.build += [.043,.074,-.043,-.025,.02][rankIndex]
    style.jaw += .16*(random()-.5)
    style.nose += .17*(random()-.5)
    const face=(rankIndex+Math.floor(serial/5))%5
    style.portrait = [9,11,9,10,11][face]
    style.whiskers = [0,19,0,0,29][face]
    style.frames = Math.abs(seed)%13===9
    style.incline = -.038+.113*random()
    style.cant = .14*(random()-.5)
    style.hair = face===4 ? 0x514542 : style.hair
  }
  // Keep the fitted cap, portrait and facial rig from the character kit
  // together. The sculpted atlas uses a different UV layout.
  style.sculpted=!!heads
  // Faces of a line of soldiers must not repeat before the line does.
  if(kit) style.face=(uniform?[9,12,13,11,15,14,16]:[14,13,12,15,9,11,16])[(serial+Math.floor(serial/7)*3)%7]
  return style
}

// Forty years on, or simply forty years older: white at the temples, a little
// shorter, a little bent. A man has the face and the white beard to go with it.
function aged(style){
  return Object.assign(style,{grey:true,hair:0x9d968e,height:style.height*.955,incline:(style.incline||0)+.15,cant:style.cant||0},
    !style.skirt && {face:17,beard:true,hair:0xc9c3b8})
}

// The sixteen original portraits share landmarks in a 232 x 292 mm UV frame.
// Keep one texture for the entire cast, including across chapter changes.
let portraitAtlas
let clothAtlas
const clothReady={value:false}
function clothTexture(){
  if(!clothAtlas&&typeof document!=='undefined'){
    clothAtlas=new THREE.TextureLoader().load('/tailoring.webp',()=>{clothReady.value=true})
    clothAtlas.anisotropy=4
  }
  return clothAtlas
}
const atlasReady={value:false}
function faceTexture() {
  if (!portraitAtlas && typeof document !== 'undefined') {
    portraitAtlas = new THREE.TextureLoader().load('/portraits.webp?v=4',()=>{atlasReady.value=true})
    portraitAtlas.colorSpace = THREE.SRGBColorSpace
    portraitAtlas.anisotropy = 4
  }
  return portraitAtlas
}

let sculptedAtlas
const sculptedReady={value:false}
function sculptedTexture() {
  if (!sculptedAtlas && typeof document !== 'undefined') {
    sculptedAtlas = new THREE.TextureLoader().load('/faces.webp?v=5',()=>{sculptedReady.value=true})
    sculptedAtlas.colorSpace = THREE.SRGBColorSpace
    sculptedAtlas.anisotropy = 4
  }
  return sculptedAtlas
}

let hairAtlas
const hairReady={value:false}
function hairTexture(){
  if(!hairAtlas && heads && typeof document!=='undefined'){
    hairAtlas=new THREE.TextureLoader().load('/hair.webp?v=2',()=>{hairReady.value=true})
    hairAtlas.anisotropy=4
  }
  return hairAtlas
}

// A checkpoint may face away from every close-up actor. Submit the maps
// requested by this cast before the player turns back toward the column.
export function uploadCastTextures(renderer){
  for(const map of [portraitAtlas,sculptedAtlas,hairAtlas,clothAtlas]){
    if(map?.image) renderer.initTexture(map)
  }
}

function skinTone(skin){
  // Farmers in March, not studio portraits: snow and full sun add the rest.
  return new THREE.Color(skin).lerp(new THREE.Color(0xb9967a),.62)
}

// The order of the people in art/people/persons.py.
function personOf({role,young,skirt,guard,kit,grey,face,phase}){
  const named={mother:0,sister:1,father:2,friend:3,lee:4,mentor:5,clerk:10,general:23,official:16}
  if(face!==undefined) return face
  if(role in named) return named[role]
  const pick=list=>list[Math.floor(phase*list.length/tau)%list.length]
  if(young) return skirt?21:pick([8,22])
  if(skirt) return grey?18:pick([6,19,20,7])
  if(grey) return 17
  return guard||kit?pick([9,12,13,11]):pick([11,14,15,16,13,9])
}
function portraitIndex({role, young, skirt, phase, portrait}) {
  if(portrait!==undefined) return portrait
  const named = { mother:0, sister:1, father:2, friend:3, lee:12, mentor:13, general:2 }
  if (role in named) return named[role]
  if (young) return skirt ? 1 : 8
  if (skirt) return phase < PI ? 6 : 7
  return 9 + Math.floor(phase * 3 / tau)
}

function fieldCap(h,style){
  const {coat,guard,trim,phase,kit}=style
  const crown=new THREE.Color(coat)
  const peak=new THREE.Color(ink)
  if(!guard){
    // The softer civilian crowns settle forward over a short cloth peak.
    crown.lerp(new THREE.Color(0x344350),.46)
    peak.lerp(crown,.44)
  }
  const edge=crown.clone().multiplyScalar(1.22+kit.wear*.26)
  const seam=crown.clone().multiplyScalar(.57)
  const uniform=[
    [.204,.113,.132,0,0,trim],[.237,.116,.136,0,0,seam],
    [.243,.117,.138,0,.002],[.269,.127,.146,0,.01],
    [.281,.133,.15,0,.013,edge],[.286,.132,.149,0,.013],
    [.293,.112,.126,0,.01],[.297,.07,.079,0,.004]
  ]
  const civilian=[
    [.202,.108,.131,0,0,seam],[.22,.111,.133,0,0,seam],
    [.223,.129,.146,0,.017,edge],[.229,.135,.15,0,.018],
    [.247,.133,.144,0,.013],[.273,.113,.116,0,.003],
    [.287,.082,.094,0,-.004],[.296,.049,.051,0,-.007]
  ]
  h.loft(crown,[0,0,0],guard?uniform:civilian,24)
  // Ease in the rear quarter and break up the outline of a worn crown.
  for(let i=0;i<h.positions.length;i+=3){
    const x=h.positions[i], y=h.positions[i+1], z=h.positions[i+2]
    const lift=smooth(y,.237,.28)
    const pinch=sin(5*Math.atan2(x,z)+phase)*lift
    h.positions[i]+=lift*((guard?.002:.007)*cos(phase)+x*.064*sin(phase))+.003*pinch
    h.positions[i+1]+=lift*(guard?.05*z:.004*sin(phase))+.002*pinch
    h.positions[i+2]+=.003*pinch
    if(!guard){
      h.positions[i+1]-=.023*smooth(y,.206,.251)*smooth(z,0,.16)
      // Let the nap catch the light differently across the eight panels.
      const panel=cos(8*Math.atan2(x,z))
      const shade=1+(.09*panel+.055*pinch)*smooth(y,.222,.248)
      for(let c=0;c<3;c++) h.colors[i+c]*=shade
    }
  }
  const start=h.positions.length
  h.oval(peak,0,.21,.121,.108,.007,guard?.074:.063,14)
  for(let i=start;i<h.positions.length;i+=3){
    h.positions[i+1]-=.013*(h.positions[i]/.108)**2
  }
  if(!guard) return
  // Black leather strap held above the visor by two brass side buttons.
  for(const side of [-1,1]) h.oval(brass,side*.114,.223,.036,.007,.007,.007,5)
  for(let i=-5;i<5;i++){
    const a=i*PI/12
    const x=.118*sin(a), z=.138*cos(a)
    const right=a+PI/12
    const x2=.118*sin(right), z2=.138*cos(right)
    h.triangle(v(x,.217,z),v(x2,.217,z2),v(x,.229,z),ink)
    h.triangle(v(x,.229,z),v(x2,.217,z2),v(x2,.229,z2),ink)
  }
  // The little raised brass star sits on the slope above the red band.
  const centre=v(0,.259,.158)
  function ray(i){
    const radius=i%2?.008:.019
    const dy=radius*cos(i*PI/5)
    return v(radius*sin(i*PI/5),.259+dy,.148+.47*dy)
  }
  for(let i=0;i<10;i++) h.triangle(centre,ray(i+1),ray(i),brass,i%2?.77:1.22)
}

function tiedLinen(h){
  const fold=0xb7ac95
  h.loft(ivory,[0,0,0],[
    [.193,.101,.122,0,0,fold],[.198,.104,.13],[.218,.106,.131,0,0,fold],
    [.221,.108,.132],[.239,.105,.128],[.242,.097,.121]
  ],24,null,.012)
  // Gather the lower edge towards the knot, with a diagonal fold above.
  for(let i=0;i<h.positions.length;i+=3){
    const x=h.positions[i], y=h.positions[i+1], z=h.positions[i+2]
    const bias=(y-.216)*3.5
    const ripple=sin(47*x+12*z+6*bias)
    h.positions[i+1]+=bias*x+.002*ripple
    const shade=.91+.084*ripple
    for(let c=0;c<3;c++) h.colors[i+c]*=shade
  }
  h.oval(fold,.032,.207,-.131,.026,.022,.022)
  for(const side of [-1,1]){
    h.loft(ivory,[.032,.2,-.13],[
      [-.073,.015,.006,side*.031,-.023],[-.034,.018,.01,side*.017,-.015],[0,.011,.007]
    ],6)
  }
}

// Build the head in millimetres. The skin, eyeballs, inner mouth and
// hair have separate UV islands but share a single indexed draw.
function headShape(style) {
  const { role, skin, hair, skirt, young, guard, hat, trim, coat, phase } = style
  const capped = !style.uncapped && (guard || ['lee','mentor','ally'].includes(role))
  const headband = !hat && !skirt && (role === 'man' || role === 'child')
  const complexion = new THREE.Color(skin).lerp(new THREE.Color(0xd59f86),.36)
  const flushed = new THREE.Color(0xbb695c)
  const locks = new THREE.Color(hair)
  const positions = [], colors = [], uv = [], indices = [], motion = []
  const mix = THREE.MathUtils.lerp
  const clamp = x => Math.max(0, Math.min(x, 1))
  const bell = u => Math.exp(-u*u)
  const likeness=portraitIndex(style)
  const mature=[2,5,7,9,13].includes(likeness)
  const jaw = .32+.72*style.jaw-(young ? .015 : 0)
  const nose = style.nose*(young ? .72 : skirt ? .86 : 1)
  const gap = style.eyeGap*930
  const mouthWidth = style.lips * (young ? 1020 : skirt ? 1140 : 1190)
  const breadth=[.976,1,.99,.968,1.028,1.006,.96,1.064,1.01,.96,.99,1.07,.985,1.02,1.04,1][likeness]
  // Keep the landmarks in texture space while varying the underlying
  // bone structure. Use the existing identity seed for left/right bias.
  const slant=(mature?.62:1.21)+.53*sin(phase*3)
  const aperture=(young?1.14:mature?.91:1)+.07*cos(phase*2)
  const fullness=young?1:skirt?.65:mature?.16:.36+.26*cos(phase)
  const asymmetry=sin(phase*7)
  const chinWidth=jaw*(1+.068*cos(phase*2.7))
  const chinDepth=3.3*sin(phase*4)
  const part=skirt?0:.46+.12*sin(phase)

  // Height, half breadth, facial plane and occipital plane.
  const skull = [
    [5,10,102+chinDepth,79],[9,24*chinWidth,113+chinDepth,54],[18,39*chinWidth,118+chinDepth,17],
    [31,52*jaw,117+.65*chinDepth,-8],[44,61*jaw,115,-32],[60,68*jaw,117,-57],
    [82,77*(.55+.45*jaw)+4*fullness,118,-87],[103,83.5+1.5*fullness,118,-101],
    [119,85.5,115,-109],[140,86,113,-114],[156,86.5,118,-118],
    [174,88,120,-119],[193,88.5,117,-118],[218,85,108,-113],
    [242,76,93,-100],[264,60,70,-79],[280,32,36,-44],[285,1,1,-1]
  ]
  function section(y) {
    let i=1
    while (i<skull.length-1 && y>skull[i][0]) i++
    const a=skull[i-1], b=skull[i]
    // Cubic sections preserve the jaw and brow landmarks while keeping
    // the silhouette tangent continuous across unevenly spaced rings.
    const prev=skull[i-2]??a, next=skull[i+1]??b
    const span=b[0]-a[0], t=clamp((y-a[0])/span)
    function curve(k) {
      const from=(b[k]-prev[k])/(b[0]-prev[0])
      const to=(next[k]-a[k])/(next[0]-a[0])
      return mix(a[k],b[k],t*t*(3-2*t))+span*t*(1-t)*mix(from,-to,t)
    }
    return [curve(1),curve(2),curve(3)]
  }
  function relief(x,y) {
    const u=Math.abs(x)
    const spot=(a,b,w,h)=>bell((u-a)/w)*bell((y-b)/h)
    const bridge=spot(0,119,12+5*bell((y-141)/17),30)
    const tip=spot(0,103,12,12)
    const wing=spot(14,96,7.7,7.3)
    const orbit=spot(37,140,25,14)
    const cheek=spot(53,111,34,26)
    const fold=spot(22+(91-y)*.45,77,5.2,19)
    return nose*(17.2*bridge+13.3*tip+9.6*wing+6*spot(0,91,5.8,5.2))
      -1.7*spot(21,96,3.9,7)-3.5*spot(11.1,90.4+.16*u,4.4,2.65)
      +6.5*cheek-8.4*orbit+4.6*spot(34,155,28,10)+1.95*spot(38,128,21,6)
      +7.8*spot(0,67,32,21)+1.5*spot(5,79,3.3,7)-2.5*spot(0,43,19,7)
      +(skirt||young?4.7:9.2)*spot(0,25,25,14)-fold*(young?.25:role==='mentor'?3.1:mature?2.1:1.25)
      +(7*fullness-2.1)*spot(63,78,26,26)-2.3*spot(29,59,7.4,8)
  }
  // Reuse the four weights across disjoint regions: jaw / -corneal row,
  // lid travel, brow / -cheek, lip corner / -lid envelope.
  function point(x,y,z,color,weights,tex) {
    positions.push(x*.001,y*.001,z*.001)
    color.toArray(colors,colors.length)
    if (weights) motion.push(...weights)
    else motion.push(0,0,0,0)
    if (tex) uv.push(...tex)
    else uv.push(x*.003+z*.0017,y*.003+z*.00077)
  }
  function grid(cols,rows,sample,reverse=false) {
    const start=positions.length/3
    for(let j=0;j<=rows;j++){
      for(let i=0;i<=cols;i++){
        sample(i/cols,j/rows,i,j)
        if(!i || !j) continue
        const d=start+j*(cols+1)+i, c=d-1, b=d-cols-1, a=b-1
        if(reverse) indices.push(a,c,b,b,c,d)
        else indices.push(a,b,c,b,d,c)
      }
    }
  }
  // Split the skin grid only at the two eyelid openings and the lip
  // seam. Their boundary samples are also used to shape the inset surfaces.
  const columns=[0,4,8,11,15,19,22,25,28,31,34,37,40,43,46,49,52,55,61,68,76,83,89,94,97,98]
  const angles=columns.map(x=>Math.asin(x/98)).concat([1.8,2.12,2.46,2.8,PI])
  const around=[...angles.slice(1).reverse().map(a=>-a),...angles]
  const rows=[5,9,14,19,26,34,42,48,52,56,58,59,59,60,63,66,70,76,82,87,90,92,94,97,100,104,110,117,124,129,133,136,138,140,140,142,144,147,151,156,163,172,183,196,210,222,236,250,267,279,285]
  const lipCut=rows.lastIndexOf(59)
  const eyeCut=rows.lastIndexOf(140)
  function feature(a,y0,upper,crossSection=section(y0)) {
    const side=Math.sign(a)
    const u=Math.abs(sin(a))*98
    const front=Math.max(0,cos(a))
    const [width,f,b]=crossSection
    const lip=Math.min(1,u/28)
    const volume=1-lip*lip
    const lid=THREE.MathUtils.clamp((u-37)/18,-1,1)
    const arch=front>0?(1-lid*lid)**.72:0
    const eye=bell((y0-140)/20)*front
    const oral=bell((y0-59)/23)*front
    const lipLine=59-1.3*lip*lip+.78*bell((lip-.36)/.22)+side*.68*asymmetry*lip
    const lipDy=lipLine-59
    let y=y0, blink=0, bulge=0, sampleY=y0, lidWeight=0
    if (y0>=42 && y0<=74) {
      const shape=1-Math.abs(y0-59)/17
      sampleY+=shape*lipDy*front
      y=sampleY
      bulge=volume*(4.8*bell((y0-54)/4.8)+4.1*bell((y0-64)/4.6)+shape-1.3*bell((y0-59)/1.8))
    }
    if (y0>=122 && y0<=156 && front>0) {
      const distance=Math.abs(y0-140)
      const edgeWeight=clamp(1-distance/16)
      const tilt=(slant*lid+.72*side*asymmetry)*bell(Math.max(0,Math.abs(u-37)-18)/15)
      const height=aperture*(1-.044*side*asymmetry)
      const offset=(upper?6.28-.85*lid:-4.63-.82*lid)*arch
        +.86*bell((lid+.74)/.18)*arch
      lidWeight=arch*edgeWeight
      sampleY=y0+edgeWeight*(tilt+offset)
      y=y0+edgeWeight*(tilt+offset*height)
      blink=(-offset*height-3.05*arch)*edgeWeight
      bulge=arch*(6.25*edgeWeight+1.52*bell((distance-1.5)/1.6)-1.1*bell((distance-6)/2.5))
    }
    // Preserve the width of the mouth at the corners as the jaw tapers.
    const x0=u*width/98*(1+(breadth-1)*bell((u-96)/45))
    const x=x0+(u-x0)*oral*bell(u/49)+oral*(mouthWidth-28)*lip*bell((u-25)/28)
      +eye*((gap-34.7)*bell((u-37)/26)-.88*lid*bell((u-37)/34))
    const c=cos(a)
    const plane=c+front*(1-c*c)*(.203+.086*bell((y-113)/41))
    const z=mix(b,f,(1+plane)/2)+(front>0?front*(relief(u,y)+bulge):0)
    const drop=clamp((76-y0)/20)*clamp((z+18)/110)
    let jawWeight=0
    if (y0===59 && !upper) jawWeight=volume
    if (y0<59) jawWeight=drop*(1-lip*lip*bell((y0-59)/13))
    const brow=front*bell((y0-163)/16)*bell((u-35)/37)*style.brow
    const cheek=front*bell((y0-108)/24)*bell((u-48)/27)
    const corner=oral*bell((u-30)/13.5)*bell((y0-59)/16)
    return {x:x*side,y,z,u:side*u,sampleY,weights:[jawWeight,blink,brow-cheek,corner-lidWeight]}
  }
  const base=around.length-1
  const chin=around.length*rows.length
  function skinIndex(row,column) {
    // Weld the seams outside the mouth and eyes for smooth cheek normals.
    const angle=around[column]
    const x=Math.abs(sin(angle))*98
    if (row===lipCut && (cos(angle)<=0 || x>=27.99)) row--
    if (row===eyeCut && (cos(angle)<=0 || x<=19.01 || x>=54.99)) row--
    return row*around.length+column
  }
  const hairEdges=around.map(hairline)
  for(let j=0;j<rows.length;j++){
    const y0=rows[j]
    const crossSection=section(y0)
    for(let i=0;i<=base;i++){
      const a=around[i]
      const {x,y,z,u,sampleY,weights}=feature(a,y0,j===lipCut||j>=eyeCut,crossSection)
      const c=cos(a)
      const scalpDistance=y-hairEdges[i]
      const shade=smooth(scalpDistance,-17,7)
      const lidShade=bell((Math.abs(u)-37)/19)*Math.exp(-Math.abs(y0-140)*.51)
      // Local diffuse occlusion survives coarse shadow maps and overcast
      // chapters. Give the malar pads, temples and nose separate blood tones.
      const cheek=bell((Math.abs(u)-57)/27)*bell((y-111)/17)
      const noseTip=bell(u/23)*bell((y-97)/10)
      const socket=bell((Math.abs(u)-36)/24)*bell((y-141)/12)
      const subnasal=bell(u/20)*bell((y-88)/4)
      const chinFold=bell(u/22)*bell((y-43)/5)
      const corner=bell((Math.abs(u)-28)/7)*bell((y-59)/5)
      const lipEdge=bell(u/22)*bell((y0-59)/1.42)
      const hollow=bell((Math.abs(u)-69)/21)*bell((y-76)/21)
      const temple=bell((Math.abs(u)-83)/18)*bell((y-159)/34)
      const cavity=.11*socket+.25*subnasal+.15*chinFold+.13*corner+.07*lipEdge
        +.16*hollow*(1-fullness)+.14*temple
      const tone=(.49+.51*clamp(y/40))*(.82+.18*clamp(c*1.64))*(1-.32*shade)*(1-.15*lidShade)
      const tint=complexion.clone().lerp(flushed,.14*cheek+.14*noseTip)
      tint.r+=.024*cheek+.018*noseTip
      tint.b+=.028*socket
      tint.multiplyScalar(tone*(1-cavity))
      if(style.stubble && y<115 && c>0){
        // A cool beard shadow, clear of the moving lip and cheek pads.
        const beardLine=44+.72*Math.abs(u)+4*sin(u*.22+phase)
        const beard=smooth(beardLine-y,-10,20)*smooth(c,0,.36)
        const chin=smooth(Math.abs(u)+Math.abs(y-59)*2,32,48)
        tint.lerp(locks,style.stubble*beard*chin)
      }
      tint.lerp(locks,.98*smooth(scalpDistance,-9,10)*(1-smooth(c,0,.43)))
      // Fold the UVs onto the unpainted atlas margins past the temples.
      const texX=c>0 ? u : Math.sign(a)*(98-c*11)
      point(x,y,z,tint,weights,[-2+texX/232,(sampleY+8)/292])
    }
  }
  // Two index ranges share the entire vertex buffer. Retain all lip and
  // eyelid boundary vertices so speeches also work on street-distance LOD.
  function skinStrips(detailed){
    const coarseRows=[5,14,26,42,52,59,66,76,87,94,100,110,124,133,140,147,156,172,196,222,250,267,285]
    let prev=0
    for(let j=1;j<rows.length;j++){
      if(!detailed && !coarseRows.includes(rows[j])) continue
      if(j!==lipCut && j!==eyeCut){
        let column=0
        for(let i=1;i<=base;i++){
          const center=Math.abs(i-base/2)
          if(!detailed && center>17 && center<25 && center%2===0) continue
          const left=skinIndex(prev,column), right=skinIndex(prev,i)
          const top=j*around.length
          indices.push(left,right,top+column,right,top+i,top+column)
          column=i
        }
      }
      prev=j
    }
  }
  skinStrips(true)
  const fineCount=indices.length
  point(0,5,86,complexion.clone().multiplyScalar(.48),[.89,0,0,0],[-2,.025])
  for(let i=0;i<base;i++) indices.push(chin,i+1,i)
  const edgePoint=(x,y,upper)=>feature(Math.asin(x/98),y,upper)
  // Tongue, oral cavity and upper teeth sit behind the moving lip edges.
  const lining=[0xb77161,0x8d4543,0x9c5556,0x46191e,0x30121a,0x56332b,0x69423b,0x69332e]
  grid(16,7,(t,r,i,j)=>{
    const x=Math.sign(i-8)*columns[Math.abs(i-8)]
    const edge=edgePoint(x,59,false)
    const weights=edge.weights.slice()
    weights[0]*=[1,.86,.74,.61,.48,.27,.12,0][j]
    const depth=[0,1.6,3.6,4.7,2.1,1.35,1.2,0][j]*(1-(x/28)**2)
    const tint=new THREE.Color(lining[j]).multiplyScalar(1-.84*(x/28)**2)
    if(j===2) tint.multiplyScalar(1-.38*bell(x/4)+.25*bell((Math.abs(x)-8)/5))
    point(edge.x,edge.y+(r-.5)*.45,edge.z-.07-depth,tint,weights,[1.32+x*.002,r])
  })
  for(const side of [-1,1]){
    const socket=(t,upper)=>edgePoint(side*(19+36*t),140,upper)
    grid(12,6,(t,r)=>{
      const u=2*t-1
      const top=socket(t,true), bottom=socket(t,false)
      const y=mix(bottom.y,top.y,r)
      const z=mix(bottom.z,top.z,r)+1.36*(1-u*u)*sin(r*PI)
      const color=new THREE.Color(0xe6d9cb).lerp(flushed,.87*bell((u+.91)/.25)+.46*bell((u-.98)/.28))
      color.multiplyScalar((.84-.21*r**2-.12*bell(r/.2))*(1-.45*u**2))
      point(bottom.x,y,z,color,[-r,mix(bottom.weights[1],top.weights[1],r),top.weights[2],top.weights[3]],
        [2+(bottom.x-side*(gap-.98))*.01,(y-140-.72*side*asymmetry)*.01])
    },side<0)
    // Rolled lower waterline and tapered upper lash line.
    for(const upper of [false,true]){
      grid(12,2,(t,r)=>{
        const edge=socket(t,upper)
        const arch=sin(t*PI)
        const color=new THREE.Color(upper ? 0x2a191a : 0xa56358)
        color.lerp(complexion,upper ? .31*r*r+.17*(1-arch) : .31*r)
        point(edge.x,edge.y+(upper ? 1.93 : -1.18)*r*arch,edge.z+(.65+1.58*r)*arch,
          color,edge.weights,[upper ? .94 : 1.05,r])
      },upper ? side<0 : side>0)
    }
    // Helix curls forward over the antihelix around a recessed concha.
    grid(22,9,(t,r,i,j)=>{
      const a=t*tau
      const flare=sin(a)
      const lobe=bell((flare+.96)/.27)
      const extent=cos(a)*(1+.18*flare)
      const u=extent*[0,4,7,9,11,14,16,17,14,8][j]
      const y=117+(mature?37:33)*flare*(j===9?.78:j/8)
      const tragus=bell((flare+.27)/.31)*clamp(-extent)
      const x=side*(84.5*breadth+u*.83+.1*(y-117)+[1,2,4,3,2,3,5,3,-2,-11][j]+3*tragus)
      const z=12-u*1.18+[0,3,10,6,7,12,13,8,-4,-5][j]+7*lobe+5*tragus
      const tint=complexion.clone().lerp(flushed,.4+.23*lobe)
      tint.multiplyScalar([.13,.32,.89,.43,.5,.92,.93,.64,.49,.44][j]+.19*lobe)
      tint.multiplyScalar(1-.45*smooth(y,137,153))
      // Sample clear skin at the edge of the same portrait for ear grain
      // and warm transmitted light on the outer rim.
      point(x,y,z,tint,null,[-2+side*(98+.62*u)/232,(y-39)/292])
    },side>0)
  }
  // Hair follows the skull from the sideburns and nape to an offset
  // crown. Vary the part, front sweep, strand angle and flyaway length.
  function hairline(a){
    const u=Math.abs(sin(a))*98
    const front=smooth(cos(a),-.48,.18)
    const temple=233-8*(u/46)**2-29*(u/83)**8
    return mix(skirt?72:82,Math.max(156,temple),front)+2*sin(15*a+phase)+1.5*sin(a*33)
  }
  function hairPoint(t,r){
    const a=(t-.5)*tau
    const front=clamp((cos(a)+.19)*1.38)
    const offset=a-part
    const edge=hairline(a)
    const y=edge+(295-edge)*sin(r*PI/2)
    const root=smooth(r,0,.46)
    const scalpY=y-10*root
    // Continue over the crown as an ellipsoid, reducing the radius of
    // each lock along with the radius of the underlying skull.
    const [width,f,b]=section(Math.min(scalpY,242))
    const height=clamp((scalpY-242)/43)
    const dome=Math.sqrt(1-height*(.68+.32*height))
    const sweep=sin(PI*r)
    const direction=a+sweep*(.21*sin(a)+.13*Math.tanh(offset*4)*front+(skirt ? .06 : .39))
    const tuft=1.8*sin(a*26+1.3*r)+2.7*sin(a*9+phase)+1.9*sin(a*5-2*r)
    const cover=cropped ? 1-.82*smooth(y,166,202) : 1
    const comb=skirt ? 0 : 7*front*bell((a+.55)/.66)*sweep
    const volume=(5+3*front*sweep+tuft+comb)*smooth(r,0,.24)*cover+1.35
    const x=(width*breadth+volume)*sin(direction)*dome+part*12*r
    const c=cos(direction)
    const plane=c+Math.max(0,c)*(1-c*c)*(.2+.08*bell((y-113)/41))
    const z=((f+b)/2+((f-b)/2+volume)*plane)*dome
    const shade=(.95+.092*tuft)*(.77+.26*bell((r-.36)/.28))
    // Fold the crown beneath even the low side of a tilted forage cap.
    return {x:r===1?part*12:x,y:capped&&!style.wrap?y-12*root:y,z:r===1?0:z,shade}
  }
  const cropped=capped||hat||headband
  grid(cropped?40:72,cropped?7:13,(t,r)=>{
    const {x,y,z,shade}=hairPoint(t,r)
    const scalp=bell(((t-.5)*tau-part)/.043)*bell(r/.36)
    const color=locks.clone().multiplyScalar(shade).lerp(complexion,.12*scalp)
    if(style.grey){
      const temple=bell((Math.abs(t-.5)-.222)/.063)*bell((y-147)/49)
      color.lerp(new THREE.Color(0xafa397),temple*(.37+.26*sin(t*231+phase)))
    }
    point(x,y,z,color,null,[4+t,r])
  })
  if(!cropped){
    // Loose, tapering locks at the temples follow the skull down to the
    // ear. The different lengths keep the edge from reading as a helmet.
    for(const side of [-1,1]){
      for(let k=0;k<11;k++){
        const seed=k*37+phase+side
        const length=19+28*sin(seed)**2
        const angle=.91+.031*k+.035*sin(seed)
        const hairTint=locks.clone().multiplyScalar(1.2+.41*cos(seed))
        grid(1,6,(u,r)=>{
          const a=side*(angle+.19*r+.054*sin(5*r+seed))+(u-.5)*.028*(1-r)
          const y=hairline(side*angle)+10-length*r
          const [radius,f,b]=section(y)
          const c=cos(a)
          const plane=c+c*(1-c*c)*(.203+.086*bell((y-113)/41))
          const lift=3+4*sin(PI*r)+1.4*sin(seed)
          const x=(radius*breadth+lift)*sin(a)
          const z=mix(b,f,(1+plane)*.5)+lift*c
          point(x,y,z,hairTint,null,[4.5+a/tau,.32+.34*r])
        },true)
      }
    }
    // Fine ribbons are partially buried in the main hair mass, leaving
    // tapered ends visible only where a lock meets the scalp or silhouette.
    const strands=101
    for(let k=0;k<strands;k++){
      const a=tau*(k/strands-.5)+.027*sin(k*19)
      const length=.21+.42*sin(k*11)**2
      const width=.00061+.0014*sin(k*2)**2
      const side=Math.sign(a-part)
      grid(1,4,(u,r)=>{
        const t=.5+a/tau+.018*r*sin(k*32)+(u-.5)*width*sin(r*PI)
        const s=length*r-(.05+.076*bell(a/.69))*sin(k*21)**2
        const {x,y,z,shade}=hairPoint(t,s)
        const volume=(4.1+3.4*sin(k*8))*sin(PI*r)-.25
        const color=locks.clone().multiplyScalar(shade*(1+sin(k*13)**2))
        point(x+volume*sin(a)+side*r,y+volume*s,z+volume*cos(a),color,null,[4+t,s])
      })
    }
  }
  const h=new Batch()
  let strawEnd=0
  if(capped) {
    const cant=style.cant||0
    if(style.cap && !style.wrap){
      // Settle the scalp and hair below the lining of a soft crown.
      const crown=style.cap==='work'?.7:.48
      for(let i=1;i<positions.length;i+=3){
        const over=positions[i]-.2
        if(over>0) positions[i]=.2+over*crown
      }
    }
    if(style.wrap) tiedLinen(h)
    else if(style.cap) softCap({grid,point,style,section})
    else if(style.kit) fieldCap(h,style)
    else {
      h.loft(coat,[0,0,0],[
        [.204,.114,.133,0,0,guard?trim:leather],[.238,.118,.136],
        [.26,.124,.144,0,.01],[.275,.132,.15,0,.014],
        [.281,.132,.15,0,.014],[.286,.125,.143,0,.014],[.291,.086,.096,0,.014]
      ],24)
      h.oval(ink,0,.211,.124,.11,.01,.072,16)
      if(guard) h.box(brass,0,.25,.149,.026,.026,.01,PI/4)
    }
    for(let i=0;i<h.positions.length;i+=3){
      const lift=h.positions[i]*cant
      h.positions[i+1]+=lift-.085*Math.max(0,h.positions[i+2]-.115)
    }
    if(style.frames){
      // Narrow wire rims follow the brow back to the ears.
      const horn=style.frames==='round',metal=horn?0x17120f:0x67574a
      for(const side of [-1,1]){
        grid(24,6,(t,r)=>{
          const radius=(horn?26:24)+(horn?2.6:1.5)*cos(tau*r)
          const x=37+radius*cos(tau*t)
          point(side*x,139+radius*sin(tau*t),143-.23*x+1.5*sin(tau*r),new THREE.Color(metal))
        },side<0)
        h.line(metal,[side*.013,.143,.14],[0,.151,.144],.0015)
        h.line(metal,[side*.061,.141,.129],[side*.091,.146,.086],.0016)
        h.line(metal,[side*.091,.146,.086],[side*.098,.148,.002],.0016)
      }
    }
    if(role==='mentor') greyWhiskers({grid,point,feature})
    if(style.cap && !style.wrap) looseHair({grid,point,style,section,locks})
  } else if(hat) {
    h.loft(0xb68c53,[0,0,0],[
      [.185,.267,.27,0,0,0x66432b],[.187,.274,.277,0,0,0xa37547],
      [.194,.274,.277,0,0,0xd1a265],[.198,.269,.273],[.229,.204,.213],
      [.267,.156,.159],[.318,.116,.123],[.344,.057,.062],[.349,.036,.037]
    ],36)
    strawEnd=h.positions.length
    for(const s of [-1,1]){
      h.line(leather,[s*.126,.192,.046],[s*.092,.089,.076],.0028)
      h.line(leather,[s*.092,.089,.076],[s*.052,.029,.104],.0028)
      h.line(leather,[s*.052,.029,.104],[0,-.019,.093],.0028)
    }
  } else if(skirt) {
    if(young) {
      // Three crossing locks, drawn clear of the jacket as the head turns.
      for(let strand=0;strand<3;strand++){
        grid(7,26,(t,r)=>{
          const phase=strand*tau/3+r*tau*2.25
          const taper=1-.28*r
          const x=(17*cos(tau*t)+18*sin(phase))*taper
          const z=(16*sin(tau*t)+10*sin(2*phase))*taper
          const tint=locks.clone().multiplyScalar(1.04+.41*cos(phase))
          point(x,136-234*r,-120-42*r+z,tint,null,[4+t*.19,r])
        })
      }
      for(const side of [-1,1]){
        h.loft(carmine,[.021*side,-.093,-.163],[
          [-.017,.018,.009],[-.01,.026,.014],[.012,.026,.015],[.018,.018,.01]
        ],9)
      }
      h.loft(0x922031,[0,-.091,-.163],[[-.023,.011,.018],[0,.013,.02],[.02,.01,.018]],10)
      h.loft(carmine,[.016,-.093,-.165],[
        [-.103,.018,.006,.018,-.011],[-.065,.019,.005,.008,-.007],
        [-.037,.019,.007,.011,-.003],[0,.013,.008]
      ],8)
      for(const s of [-1,1]){
        const center=s*.082
        for(const side of [-1,1]){
          h.loft(carmine,[center,.194,.08],[
            [-.012,.003,.004,side*.004],[-.008,.008,.008,side*.01],
            [.001,.007,.007,side*.008],[.009,.009,.008,side*.011],
            [.012,.004,.004,side*.012]
          ],8)
        }
        h.oval(0x8d1828,center,.194,.086,.006,.008,.006)
      }
    } else {
      grid(30,10,(t,r)=>{
        const a=t*tau, twist=r*tau+2*a
        const lobe=1+.084*sin(5*a+tau*r)
        const radial=(32+21*cos(twist))*lobe
        const shade=(.95+.38*sin(5*a+tau*r))*(.8+.2*cos(twist))
        point(radial*sin(a),109+radial*.85*cos(a),-128-39*sin(twist),
          locks.clone().multiplyScalar(shade),null,[4+t,r])
      })
      h.line(brass,[-.116,.121,-.163],[.12,.148,-.16],.004)
      h.oval(trim,.119,.149,-.16,.013,.014,.014)
    }
  } else if(headband) {
    h.loft(ivory,[0,0,0],[
      [.19,.106,.129],[.193,.109,.132],[.224,.106,.126],[.227,.103,.123]
    ],24)
    // Twist the tied hair into a compact knot with a soft central fold.
    grid(18,8,(t,r)=>{
      const a=t*tau
      const turn=a+r*1.34
      const radius=sin(PI*r)**.72*(41+3*sin(5*a)+1.5*cos(8*a))
      const y=297-33*cos(PI*r)-7*bell((r-1)/.11)
      const tint=locks.clone().multiplyScalar(.94+.22*sin(5*a)+.14*cos(8*a))
      point(radius*sin(turn),y,-28+radius*cos(turn),tint,null,[4+.38*t,r])
    })
  }
  // Share normals within each band, keeping seams between different dyes.
  const accessoryVertices=new Map()
  for(let i=0;i<h.positions.length;i+=3){
    const corner=h.corners[i/3]
    const previous=accessoryVertices.get(corner)
    if(previous!==undefined && colors[previous*3]===h.colors[i] &&
      colors[previous*3+1]===h.colors[i+1] && colors[previous*3+2]===h.colors[i+2]){
      indices.push(previous)
      continue
    }
    accessoryVertices.set(corner,positions.length/3)
    indices.push(positions.length/3)
    const x=h.positions[i],y=h.positions[i+1],z=h.positions[i+2]
    positions.push(x,y,z)
    colors.push(h.colors[i],h.colors[i+1],h.colors[i+2])
    if(i<strawEnd) uv.push(6+x,z)
    else uv.push(x*3+z*1.71,y*3+z*.77)
    motion.push(0,0,0,0)
  }
  if(young){
    // A shorter lower face and a taller forehead under the same hairline.
    for(let i=1;i<positions.length;i+=3){
      const y=positions[i]
      positions[i]+=.014*(1-smooth(y,0,.1))-.01*bell((y-.134)/.074)
    }
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geometry.setAttribute('motion',new THREE.Float32BufferAttribute(motion,4))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const detailedCount=indices.length
  skinStrips(false)
  const coarseCount=indices.length-fineCount
  geometry.setIndex(indices)
  return {geometry,likeness,detailedCount,fineCount,coarseCount}
}

function sculptedHead(style) {
  const { role, skin, hair, skirt, young, guard, hat, trim, coat, phase } = style
  const capped = !style.uncapped && (guard || ['lee','mentor','ally'].includes(role))
  // Half of the men still tie their hair up. The rest had it cut by decree.
  const headband = !hat && !skirt && role === 'man' && !style.grey && phase%1.3<.5
  const topknot = headband || style.topknot
  const complexion = skinTone(skin)
  const locks = new THREE.Color(hair)
  const likeness = personOf(style)
  const {count,tag,uv:baked,color:paint,weld} = heads
  const shape = sculpt(likeness,style)
  const skull = scalp(likeness,shape)
  const positions = [], colors = [], uv = []
  const indices = Array.from(heads.index)
  const fineCount = indices.length
  const clamp = x => Math.max(0, Math.min(x, 1))
  const bell = u => Math.exp(-u*u)
  for(let i=0;i<count;i++){
    const kind=tag[i], u=baked[i*2]/65535, t=baked[i*2+1]/65535
    let y=shape[i*3+1], z=shape[i*3+2]
    // Bring the root of the neck over the shoulders of the jacket.
    z+=(young?22:34)*(1-smooth(y,-105,15))
    let x=shape[i*3]
    if(kind===SKIN && y<-10){
      // Keep the spreading base of the neck inside the collar.
      const axis=-28+(young?22:34)*(1-smooth(y,-105,15))
      const reach=Math.hypot(x,z-axis), limit=blend(66,48,smooth(-y,14,90))
      const hold=reach>limit ? blend(1,limit/reach,smooth(-y,10,34)) : 1
      x*=hold
      z=axis+(z-axis)*hold
    }
    positions.push(x*.001,y*.001,z*.001)
    if(kind===SKIN){
      uv.push(u-3,t)
      colors.push(complexion.r,complexion.g,complexion.b)
      continue
    }
    if(kind===EYE) uv.push(2+(u-.5)/4,(t-.5)/4)
    // Men and the old have thin lashes, which hide no eye seen from above.
    else uv.push([0,1.15,1.2,0,.94,1.05][kind],kind===LASH?t*(style.grey?2.1:skirt||young?1.15:1.5):t)
    if(kind===LASH) colors.push(.02,.012,.01)
    else if(kind===WATER) colors.push(.5,.2,.15)
    else for(let k=0;k<3;k++) colors.push(paint[i*3+k]/255)
  }
  const skinEnd=count
  function point(x,y,z,color,tex) {
    positions.push(x*.001,y*.001,z*.001)
    color.toArray(colors,colors.length)
    uv.push(...tex)
  }
  function grid(cols,rows,sample,reverse=false) {
    const start=positions.length/3
    for(let j=0;j<=rows;j++){
      for(let i=0;i<=cols;i++){
        sample(i/cols,j/rows,i,j)
        if(!i || !j) continue
        const d=start+j*(cols+1)+i, c=d-1, b=d-cols-1, a=b-1
        if(reverse) indices.push(a,c,b,b,c,d)
        else indices.push(a,b,c,b,d,c)
      }
    }
  }
  // Real hair, card by card. A hat or cap hides what lies under its rim.
  const shaved=!skirt && (guard&&!style.whiskers&&!style.grey || young&&phase%3<2)
  const cut=skirt||shaved?'':capped?'crop':hat||style.grey||topknot||role==='official'?'combed':role==='friend'?'tousled':
    young?(phase%2<1?'fringe':'crop'):['crop','combed','tousled','crop','combed'][Math.floor(phase*7)%5]
  const locksOf=cut&&hairstyle(cut,likeness,skull),distant=[]
  const rim=capped?(style.wrap?186:208):hat?196:1e3
  const cards=positions.length/3
  const above=(...list)=>Math.min(...list.map(i=>positions[(cards+i)*3+1]*1000))>rim
  function hairTint(x,y,z,shade){
    const tint=locks.clone().multiplyScalar(shade)
    if(style.grey){
      const temple=bell((Math.abs(Math.atan2(x,z))-1.45)/.5)*bell((y-140)/60)
      tint.lerp(new THREE.Color(0xafa397),Math.min(1,.25+temple*.6))
    }
    return tint
  }
  // A strip of combed strands, and the same strip with every other line.
  function weave({cols,rows,sample,flip},from,sparse){
    const start=positions.length/3
    grid(cols,rows,(s,t)=>{
      const [x,y,z,across,along,shade]=sample(s,t)
      point(x,y,z,hairTint(x,y,z,shade),[from+Math.abs(across),along])
    },flip)
    if(!sparse) return
    for(let j=0;j<rows;j+=2) for(let i=0;i<cols;i+=2){
      const a=start+j*(cols+1)+i,c=a+2*(cols+1)
      if(flip) distant.push(a,c,a+2,a+2,c,c+2)
      else distant.push(a,a+2,c,a+2,c+2,c)
    }
  }
  if(cut){
    const {count:size,points,normal,uv:place,slot,index,far}=locksOf
    const column=slot%3, row=1-Math.floor(slot/3)
    for(let i=0;i<size;i++){
      const [x,y,z]=[points[i*3],points[i*3+1],points[i*3+2]]
      point(x,y,z,hairTint(x,y,z,normal[i*4+3]/127),[20+column+.002+.996*place[i*2]/65535,row+.002+.996*place[i*2+1]/65535])
    }
    for(const [list,out] of [[index,indices],[far,distant]]) for(let i=0;i<list.length;i+=3){
      if(!above(list[i],list[i+1],list[i+2])) out.push(cards+list[i],cards+list[i+1],cards+list[i+2])
    }
  }else for(const strip of shaved?shorn(skull):drawnBack(skull)) weave(strip,4,!shaved)
  if(!shaved) for(const strip of strayHairs(skull,skirt).slice(capped||hat?1:0)) weave(strip,5)
  const dressed=indices.length
  const knot=skull.point(PI,-.2)
  // How far the skin is from the upright through the ears, at a height.
  const girthAt=(az,y)=>{
    const el=Math.atan2(y-150,100)
    return skull.radius(az,el)*cos(el)
  }
  // Linen tied round the hair, over the ears and low at the back. Measured on
  // this head and its hair, so that it lies on both.
  function linen(height,half,tilt=0){
    const middle=az=>height+9*cos(az)+tilt*sin(az)
    const girth=new Float32Array(48)
    for(const i of new Set(indices)){
      const x=positions[i*3]*1000,y=positions[i*3+1]*1000,z=positions[i*3+2]*1000
      const az=Math.atan2(x,z)
      if(Math.abs(y-middle(az))>half+1) continue
      const k=Math.floor((az/tau+.5)*48)%48
      girth[k]=Math.max(girth[k],Math.hypot(x,z))
    }
    const round=az=>{
      let sum=0,n=0
      const at=(az/tau+.5)*48-.5
      for(let k=-2;k<=2;k++){
        const r=girth[(Math.floor(at)+k+96)%48],w=1/(1+Math.abs(k-at+Math.floor(at)))
        if(r) sum+=r*w,n+=w
      }
      return sum/n
    }
    const lying=(az,y,across)=>Math.max(round(az)-(half>15?5:1)-.12*Math.max(0,across),girthAt(az,y)+1.5)
    // It presses the hair down. A lock that crosses it would come out through it.
    for(let i=cards*3;cut && i<(cards+locksOf.count)*3;i+=3){
      const [x,y,z]=[0,1,2].map(k=>positions[i+k]*1000),az=Math.atan2(x,z),across=y-middle(az)
      if(across<2-half || across>half+(half>15?99:4)) continue
      const press=Math.min(1,(lying(az,y,across)-2)/Math.hypot(x,z))
      positions[i]*=press
      positions[i+2]*=press
    }
    const folds=half>15?9:5
    grid(48,folds,(t,r,i,j)=>{
      const az=(t-.5)*tau,edge=j===0||j===folds
      const across=(edge?r*2-1:blend(-1,1,(j-1)/(folds-2))*.93)*half+1.2*sin(5*az+2*r)
      const y=middle(az)+1.4*sin(3*az+phase)+across
      // A raised brow pushes the forehead out against the cloth.
      const brow=3*Math.max(0,cos(az))**2
      const crease=half>15?1.6*sin(r*17+az*2)+1.1*sin(r*29-az*2):.6*sin(9*az+phase+4*r)
      const radius=lying(az,y,across)+brow+(edge?-2.5:1.8+crease)
      const shade=new THREE.Color(ivory).multiplyScalar((half>15?.74:.8)+.1*sin(17*az+6*r)*r+(half>15?.05*crease:0))
      // Lashes begin at .93 and painted skin at -1.
      point(radius*sin(az),y,radius*cos(az),shade,[radius*az*.0023,y*.0023])
    })
  }
  const h=new Batch()
  const jawRoots=[]
  // Single hairs with their roots in the skin, which takes them along when the
  // jaw moves. grown gives how far a tip is sideways, down and back from its root.
  function whiskers(many,below,root,grown,tone,broad=1.2,turned=0){
    const near=[]
    for(let i=0;i<count;i++) if(tag[i]===SKIN && shape[i*3+2]>(below>45?20:60) && shape[i*3+1]<below && shape[i*3+1]>-20) near.push(i)
    for(let i=0;i<many;i++){
      const [x,y]=root(i)
      let best=0,gap=Infinity
      for(const j of near){
        const d=(shape[j*3]-x)**2+(shape[j*3+1]-y)**2
        if(d<gap){gap=d;best=j}
      }
      const [ox,oy,oz]=[shape[best*3],shape[best*3+1],shape[best*3+2]],[aside,down,back]=grown(i,ox),yaw=turned*sin(i*47)
      jawRoots.push([positions.length/3,8,best])
      grid(1,3,(t,r)=>{
        const u=1-r,w=(t-.5)*(.4+broad*r)
        point(ox+aside*u+w*cos(yaw),oy-down*u,oz-.8-back*u*u+3.5*sin(PI*r)+w*sin(yaw),tone(i),[4+i*.013%1+t*.004,.5+.5*r])
      })
    }
  }
  if(style.beard){
    const white=i=>new THREE.Color(0xddd7cb).multiplyScalar(.7+.3*sin(i*13)**2),wild=(i,k)=>sin(i*k)
    // From the chin down to the collar, along the jaw, and out over the corners of the mouth.
    whiskers(170,40,i=>[(i/169-.5)*58+3*wild(i,31),2+34*wild(i,17)**2],(i,x)=>[-x*.42+9*wild(i,13),46+44*wild(i,31)**2-26*(x/30)**2,-6+14*wild(i,7)**2],white,2.6,.9)
    whiskers(96,74,i=>{
      // Thinner and shorter towards the ear, so that no edge shows from the side.
      const s=i%2?1:-1,u=((i>>1)/47)**1.7
      return [s*(26+38*u+6*wild(i,31)*u),14+44*u*u+(13+9*u)*wild(i,17)]
    },(i,x)=>[Math.sign(x)*-5+3*wild(i,13),(20+14*wild(i,31)**2)*(1.25-Math.abs(x)/75),8*(1.2-Math.abs(x)/70)],white,1.7,.9)
    whiskers(76,78,i=>[(i%2?1:-1)*(2.5+21*((i>>1)/37)),67+5*wild(i,17)**2-.12*(i>>1)],(i,x)=>[Math.sign(x)*(8+7*wild(i,13)**2),13+9*wild(i,31)**2,2],white,1.9,.5)
  }
  let strawEnd=0
  if(capped) {
    const cant=style.cant||0
    if(style.wrap) linen(205,20,7)
    else if(style.kit) fieldCap(h,style)
    else {
      h.loft(coat,[0,0,0],[
        [.204,.114,.133,0,0,guard?trim:leather],[.238,.118,.136],
        [.26,.124,.144,0,.01],[.275,.132,.15,0,.014],
        [.281,.132,.15,0,.014],[.286,.125,.143,0,.014],[.291,.086,.096,0,.014]
      ],24)
      h.oval(ink,0,.211,.124,.11,.01,.072,16)
      if(guard) h.box(brass,0,.25,.149,.026,.026,.01,PI/4)
    }
    for(let i=0;i<h.positions.length;i+=3){
      const lift=h.positions[i]*cant
      h.positions[i+1]+=lift-.085*Math.max(0,h.positions[i+2]-.115)-.013
      h.positions[i]*=.95
      h.positions[i+2]*=.96
    }
    if(style.frames){
      // Narrow wire rims follow the brow back to the ears.
      const horn=style.frames==='round',metal=horn?0x17120f:0x67574a
      for(const side of [-1,1]){
        grid(24,6,(t,r)=>{
          const radius=(horn?26:24)+(horn?2.6:1.5)*cos(tau*r)
          const x=37+radius*cos(tau*t)
          point(side*x,139+radius*sin(tau*t),143-.23*x+1.5*sin(tau*r),new THREE.Color(metal),[0,0])
        },side<0)
        h.line(metal,[side*.013,.143,.14],[0,.151,.144],.0015)
        h.line(metal,[side*.061,.141,.129],[side*.091,.146,.086],.0016)
        h.line(metal,[side*.091,.146,.086],[side*.098,.148,.002],.0016)
      }
    }
    // Taper individual grey whiskers from the chin into the beard
    // of the portrait.
    if(role==='mentor') whiskers(150,45,i=>[(i/149-.5)*66+2*sin(i*31),9+24*sin(i*17)**2],
      (i,x)=>[5*sin(i*13)-x*.12,17+13*sin(i*31)**2-12*(x/34)**2,3],i=>new THREE.Color(0xa39a8d).multiplyScalar(.62+.6*sin(i*13)**2))
  } else if(style.gat) {
    // Split bamboo and horsehair, lacquered. The brim is as thin as paper.
    h.loft(0x141317,[0,.012,-.004],[
      [.176,.255,.255,0,0,0x1d1b20],[.179,.26,.26],[.182,.257,.257,0,0,0x232127],[.187,.116,.123],
      [.196,.101,.111],[.25,.093,.101],[.3,.087,.093],[.306,.083,.088],[.307,.03,.03]
    ],40)
    for(const s of [-1,1]){
      h.line(0x1a191d,[s*.098,.186,.03],[s*.092,.075,.052],.0035)
      h.line(0x1a191d,[s*.092,.075,.052],[s*.047,.004,.082],.0035)
      h.line(0x1a191d,[s*.047,.004,.082],[s*.012,-.115,.108],.0045)
    }
  } else if(hat) {
    h.loft(0xb68c53,[0,0,0],[
      [.185,.267,.27,0,0,0x66432b],[.187,.274,.277,0,0,0xa37547],
      [.194,.274,.277,0,0,0xd1a265],[.198,.269,.273],[.229,.204,.213],
      [.267,.156,.159],[.318,.116,.123],[.344,.057,.062],[.349,.036,.037]
    ],36)
    strawEnd=h.positions.length
    for(const s of [-1,1]){
      h.line(leather,[s*.126,.192,.046],[s*.092,.089,.076],.0028)
      h.line(leather,[s*.092,.089,.076],[s*.052,.029,.104],.0028)
      h.line(leather,[s*.052,.029,.104],[0,-.019,.093],.0028)
    }
  } else if(skirt) {
    if(young) {
      // Three crossing locks, drawn clear of the jacket as the head turns.
      for(let strand=0;strand<3;strand++){
        grid(7,26,(t,r)=>{
          const phase=strand*tau/3+r*tau*2.25
          const taper=1-.28*r
          const x=(17*cos(tau*t)+18*sin(phase))*taper
          const z=(16*sin(tau*t)+10*sin(2*phase))*taper
          const tint=locks.clone().multiplyScalar(1.04+.41*cos(phase))
          point(x,knot[1]+6-234*r,knot[2]-2-42*r+z,tint,[4+t*.19,.3+.7*r])
        })
      }
      for(const side of [-1,1]){
        h.loft(carmine,[.021*side,-.093,-.163],[
          [-.017,.018,.009],[-.01,.026,.014],[.012,.026,.015],[.018,.018,.01]
        ],9)
      }
      h.loft(0x922031,[0,-.091,-.163],[[-.023,.011,.018],[0,.013,.02],[.02,.01,.018]],10)
      h.loft(carmine,[.016,-.093,-.165],[
        [-.103,.018,.006,.018,-.011],[-.065,.019,.005,.008,-.007],
        [-.037,.019,.007,.011,-.003],[0,.013,.008]
      ],8)
      for(const s of [-1,1]){
        const [x,y,z]=skull.point(s*.92,.36,9).map(k=>k*.001)
        for(const side of [-1,1]){
          h.loft(carmine,[x,y,z],[
            [-.012,.003,.004,side*.004],[-.008,.008,.008,side*.01],
            [.001,.007,.007,side*.008],[.009,.009,.008,side*.011],
            [.012,.004,.004,side*.012]
          ],8)
        }
        h.oval(0x8d1828,x,y,z+.006,.006,.008,.006)
      }
    } else if(style.loose) {
      // From behind one temple round the nape to the other, down to the ribs.
      grid(44,14,(t,r)=>{
        const a=(t-.5)*4.1,lock=sin(23*t+3*r)+.5*sin(51*t)
        const wide=86+34*smooth(r,0,.5)+2.6*lock,deep=92+22*smooth(r,.1,.6)+2.6*lock
        const fall=300+50*cos(a)+16*sin(17*t)
        point(wide*sin(a)*(1-.1*r*r),150-22*Math.abs(sin(a))-fall*r,-10-deep*cos(a)*(1-.12*r*r)+26*r*(1-cos(a)),
          locks.clone().multiplyScalar(.92+.2*lock),[4+t*.9,.3+.7*r])
      })
    } else {
      grid(30,10,(t,r)=>{
        const a=t*tau, twist=r*tau+2*a
        const lobe=1+.084*sin(5*a+tau*r)
        const radial=(32+21*cos(twist))*lobe
        const shade=(.95+.38*sin(5*a+tau*r))*(.8+.2*cos(twist))
        point(radial*sin(a),knot[1]-5+radial*.82*cos(a),knot[2]-7-25*sin(twist),
          locks.clone().multiplyScalar(shade),[4+t,.3+.7*r])
      })
      const y=knot[1]*.001-.008, z=knot[2]*.001-.03
      h.line(brass,[-.064,y+.002,z],[.07,y+.016,z+.002],.003)
      h.oval(trim,.069,y+.016,z+.002,.007,.0075,.0075)
    }
  } else if(topknot) {
    if(headband) linen(184,11)
    // Twist the tied hair into a compact knot with a soft central fold.
    grid(18,8,(t,r)=>{
      const a=t*tau
      const turn=a+r*1.34
      const radius=sin(PI*r)**.72*(41+3*sin(5*a)+1.5*cos(8*a))
      const y=297-33*cos(PI*r)-7*bell((r-1)/.11)
      const tint=locks.clone().multiplyScalar(.94+.22*sin(5*a)+.14*cos(8*a))
      point(radius*sin(turn),y,-28+radius*cos(turn),tint,[4+.38*t,.3+.7*r])
    })
  }
  // Share normals within each band, keeping seams between different dyes.
  const accessoryVertices=new Map()
  for(let i=0;i<h.positions.length;i+=3){
    const corner=h.corners[i/3]
    const previous=accessoryVertices.get(corner)
    if(previous!==undefined && colors[previous*3]===h.colors[i] &&
      colors[previous*3+1]===h.colors[i+1] && colors[previous*3+2]===h.colors[i+2]){
      indices.push(previous)
      continue
    }
    accessoryVertices.set(corner,positions.length/3)
    indices.push(positions.length/3)
    const x=h.positions[i],y=h.positions[i+1],z=h.positions[i+2]
    positions.push(x,y,z)
    colors.push(h.colors[i],h.colors[i+1],h.colors[i+2])
    if(i<strawEnd) uv.push(6+x,z)
    else uv.push(x*3+z*1.71,y*3+z*.77)
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  // Keep the face within eight vertex attributes including position, UV,
  // colour and normal. The spare bytes carry eye height and brow motion.
  const total=positions.length/3
  for(const [name,browAxis] of [['lid',-1],['jaw',0],['smile',1],['purse',2]]){
    const source=heads[name], packed=new Int8Array(total*4)
    for(let i=0;i<skinEnd;i++){
      for(let k=0;k<3;k++) packed[i*4+k]=source[i*3+k]
      if(browAxis>=0) packed[i*4+3]=heads.brow[i*3+browAxis]
      else if(tag[i]===EYE) packed[i*4+3]=paint[i*3]*127/255
    }
    // How near the cards are to the edge of the forehead, where hair thins out.
    if(name==='lid' && cut && cut!=='fringe') for(let i=cards;i<cards+locksOf.count;i++){
      const x=positions[i*3]*1000,y=positions[i*3+1]*1000-150,z=positions[i*3+2]*1000,az=Math.atan2(x,z)
      const over=Math.atan2(y,Math.hypot(x,z))-skull.hairline(az)
      packed[i*4+3]=127*(1-smooth(over,-.16,.07))*(1-smooth(Math.abs(az),1.05,1.3))
    }
    if(name==='jaw') for(const [start,size,root] of jawRoots){
      for(let i=start;i<start+size;i++) for(let k=0;k<3;k++) packed[i*4+k]=source[root*3+k]
    }
    geometry.setAttribute(name,new THREE.BufferAttribute(packed,4,true))
  }
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  // Average the normals across the seams of the texture layout.
  const normal=geometry.attributes.normal.array
  for(let i=0;i<count;i++) if(weld[i]!==i) for(let k=0;k<3;k++) normal[weld[i]*3+k]+=normal[i*3+k]
  for(let i=0;i<count;i++){
    const a=weld[i]*3
    if(a===i*3){
      const l=1/(Math.hypot(normal[a],normal[a+1],normal[a+2])||1)
      for(let k=0;k<3;k++) normal[a+k]*=l
    }else for(let k=0;k<3;k++) normal[i*3+k]=normal[a+k]
  }
  // The neck ends on the chest. Turn it towards the chest before it does, so
  // that no line shows where the two meet.
  for(let i=0;i<count;i++) if(tag[i]===SKIN){
    const w=.85*smooth(-shape[i*3+1],50,88),a=i*3
    if(!w) continue
    normal[a]*=1-.5*w
    normal[a+1]=blend(normal[a+1],.5,w)
    normal[a+2]=blend(normal[a+2],Math.max(.35,normal[a+2]),w)
    const l=1/Math.hypot(normal[a],normal[a+1],normal[a+2])
    for(let k=0;k<3;k++) normal[a+k]*=l
  }
  // The cards keep the soft normals of the whole head of hair.
  if(cut) for(let i=0;i<locksOf.count;i++) for(let k=0;k<3;k++) normal[(cards+i)*3+k]=locksOf.normal[i*4+k]/127
  const detailedCount=indices.length
  for(const i of heads.coarse) indices.push(i)
  for(const i of distant) indices.push(i)
  // Knots, hats and bands are part of the silhouette at any distance.
  indices.push(...indices.slice(dressed,detailedCount))
  geometry.setIndex(indices)
  return {geometry,likeness,detailedCount,fineCount,coarseCount:indices.length-fineCount}
}

// The distant body of somebody is often cut right after the near one, and only
// reads the head: it needs no second.
const recentHeads=new Map()
function portrait(style,parent,material,seed,activity,cache,neckRest,unseen){
  // Reuse a portrait only from the preceding load. Each living head owns
  // its draw range, including if two actors happen to have the same seed.
  const role=style.role
  const key=['head',role,seed,activity].join()
  const shape=unseen?{geometry:new THREE.BufferGeometry(),likeness:0,detailedCount:0,fineCount:0,coarseCount:0}:
    cache?.previous?.get(key)??(cache===farCache?recentHeads.get(key):null)??(style.sculpted?sculptedHead(style):headShape(style))
  cache?.previous?.delete(key)
  if(cache!==farCache){
    cache?.parts.set(key,shape)
    recentHeads.set(key,shape)
    if(recentHeads.size>12) recentHeads.delete(recentHeads.keys().next().value)
  }else recentHeads.delete(key)
  material.userData.face=shape.likeness
  let worn=shape
  const mesh=new THREE.Mesh(shape.geometry,material)
  mesh.userData.wear=next=>{
    worn=next
    mesh.geometry=next.geometry
    mesh.geometry.setDrawRange(0,next.detailedCount)
    mesh.userData.coarse=[next.fineCount,next.coarseCount]
  }
  mesh.userData.wear(shape)
  // He takes his hat off indoors. Both heads are there from the start.
  if(role==='father' && style.hat && style.sculpted && !unseen && cache!==farCache){
    const without=key+',bare'
    const bare=cache?.previous?.get(without)??sculptedHead({...style,hat:false,topknot:true})
    cache?.previous?.delete(without)
    cache?.parts.set(without,bare)
    mesh.userData.hats=[shape,bare]
  }
  const rest=v(0,style.armed||role==='friend' ? .568 : .554,.014)
  const upright=new THREE.Quaternion(), settled=new THREE.Matrix4()
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    if(neckRest){
      settled.compose(rest,upright,mesh.scale)
      neckRest.copy(mesh.matrix).invert().multiply(settled)
    }
    const world=mesh.matrixWorld.elements
    const view=camera.matrixWorldInverse.elements
    const depth=camera.isPerspectiveCamera ?
      Math.abs(world[12]*view[2]+world[13]*view[6]+world[14]*view[10]+view[14]) : 1
    const projectedHeight=.115*style.height*camera.projectionMatrix.elements[5]
    if(projectedHeight<.052*depth) worn.geometry.setDrawRange(worn.fineCount,worn.coarseCount)
    else worn.geometry.setDrawRange(0,worn.detailedCount)
  }
  mesh.name='Head'
  mesh.castShadow=mesh.receiveShadow=true
  mesh.position.copy(rest)
  parent.add(mesh)
  return mesh
}

// Project the trim onto the cut panels once at construction. Interpolate
// the same two triangles as loft, including the bias of each folded row.
function coatSurface(rings){
  const bands=rings.slice(1).map((top,i)=>{
    const bottom=rings[i]
    return {top,bottom,min:Math.min(...bottom.map(p=>p.y)),max:Math.max(...top.map(p=>p.y))}
  })
  function depth(x,y,a,b,c){
    const dx=x-a.x, dy=y-a.y
    const bx=b.x-a.x, by=b.y-a.y, cx=c.x-a.x, cy=c.y-a.y
    const det=bx*cy-by*cx
    if(Math.abs(det)<1e-12) return
    const u=(dx*cy-dy*cx)/det, w=(bx*dy-by*dx)/det
    if(u>=-1e-6 && w>=-1e-6 && u+w<=1.000001) return a.z+u*(b.z-a.z)+w*(c.z-a.z)
  }
  return (x,y,back=false)=>{
    for(const {top,bottom,min,max} of bands){
      if(y<min||y>max) continue
      for(let i=0;i<top.length;i++){
        const j=(i+1)%top.length
        if((bottom[i].z+bottom[j].z<0)!==back) continue
        const z=depth(x,y,bottom[i],bottom[j],top[i])??depth(x,y,bottom[j],top[j],top[i])
        if(z!==undefined) return z
      }
    }
    return 0
  }
}

function uniform(b,style,surface,outfit){
  const {coat,trim,role}=style
  const shadow=new THREE.Color(coat).multiplyScalar(.54)
  const facing=new THREE.Color(coat).multiplyScalar(1.07)
  const welt=new THREE.Color(trim).multiplyScalar(.68)
  // Stiffened stand collar with a turned edge, narrow facing and front join.
  if(!outfit) b.loft(coat,[0,0,0],[
    [.477,.124,.107],[.496,.113,.098],[.519,.101,.088],
    [.541,.09,.079,0,0,shadow],[.545,.088,.078],[.547,.072,.065]
  ],16)
  if(!outfit) b.loft(trim,[0,0,0],[
    [.497,.114,.101,0,0,welt],[.501,.114,.101],[.53,.098,.088],
    [.534,.097,.086,0,0,welt],[.536,.095,.085]
  ],16)
  if(!outfit) b.binding(welt,[[0,.536,.086],[0,.518,.096],[0,.497,.101]],.008)
  b.binding(facing,[...outfit?[]:[[.002,.496,.11],[.002,.478,.009]],[.002,.459,.006],[.001,.419,.004],[0,.371,.005],
    [0,.33,.004],[0,.293,.004],[.001,.25,.004],[0,.208,.004],[0,.172,.004],
    [0,.13,.004],[0,.079,.004],[0,.025,.004],[0,-.042,.006],[0,-.12,.006]],.036,surface)
  // A narrow centre seam follows the hollow of the back.
  b.binding(coat,[...outfit?[]:[[0,.504,-.003],[0,.48,-.004]],[0,.451,-.004],[0,.42,-.004],
    [0,.382,-.004],[0,.345,-.004],[0,.31,-.004],[0,.28,-.004],[0,.25,-.004],
    [0,.2,-.004],[0,.16,-.004],[0,.14,-.004],[0,.118,-.004],[0,.09,-.004],
    [0,.03,-.004],[0,-.044,-.004],[0,-.122,-.004]],.009,surface,true)
  for(let i=0;i<5;i++){
    const y=.447-i*.068
    b.oval(brass,0,y,surface(0,y)+.009,.009,.009,.006,6)
  }
  for(const side of [-1,1]){
    // Lower corners taper in. A shadow below the flap separates the
    // pockets from the breast without a second material or draw.
    const x=side*.108
    b.binding(shadow,[[x,.318,.009],[x,.286,.007,.089],[x,.279,.004,.066]],.096,surface)
    b.binding(coat,[[x,.361,.006],[x,.346,.011],[x,.319,.012],[x,.294,.011],[x,.284,.008,.069]],.091,surface)
    b.binding(facing,[[x,.385,.005],[x,.378,.012],[x,.357,.018],[x,.351,.016,.066],[x,.346,.015,.022]],.1,surface)
    b.oval(brass,x,.359,surface(x,.359)+.022,.0065,.0065,.004,6)
    const slope=new THREE.Quaternion().setFromAxisAngle(v(0,0,1),side*1.31)
    b.loft(trim,[side*.159,.502,-.006],[
      [-.056,.005,.028,0,0,welt],[-.051,.007,.034],[.02,.008,.031],[.048,.007,.024],[.058,.004,.013]
    ],8,slope)
    b.oval(brass,side*.122,.519,-.006,.008,.004,.008,5)
  }
  if(role==='general'){
    for(let i=0;i<4;i++){
      const x=.074+i*.019
      b.box(i%2?brass:0xb03629,x,.405,surface(x,.405)+.009,.017,.023,.008)
    }
    for(const s of [-1,1]) b.line(brass,[s*.1,.52,.024],[s*.205,.493,.024],.004)
  }
}

// A rolled blanket lashed to the pack or carried across the small of
// the back. Pinch the cloth under both straps and turn the ends inward.
function blanket(b,kit){
  const axis=new THREE.Quaternion().setFromAxisAngle(v(0,0,1),kit.pack?-PI/2:-1.34)
  const shadow=new THREE.Color(kit.roll).multiplyScalar(.54)
  b.loft(kit.roll,kit.pack?[0,.412,-.207]:[0,.216,-.199],[
    [-.197,.029,.032,0,0,shadow],[-.2,.052,.054],[-.192,.063,.066],
    [-.12,.065,.068],[-.112,.06,.063,0,0,kit.strap],[-.087,.06,.063],
    [-.081,.065,.068],[.078,.067,.065],[.087,.061,.059,0,0,kit.strap],
    [.112,.061,.059],[.12,.064,.067],[.19,.063,.064],[.198,.052,.051,0,0,shadow],
    [.195,.029,.032]
  ],10,axis,.04)
  if(!kit.pack){
    // Loop both ties through the belt at the small of the back.
    for(const side of [-1,1]){
      const x=side*.097
      const y=.216+side*.023
      b.binding(kit.strap,[[x,y-.049,-.233],[x,y-.067,-.198],
        [x,.098,-.158],[x,.071,-.14]],.022,null,true)
    }
  }
}

function fieldKit(b,style,surface){
  const {kit,guard}=style
  const {strap,bag,pack,roll}=kit
  // A brass slide straddles the diagonal sling. Follow the same surface
  // as the strap, clear of the butt on the opposite shoulder.
  const y=guard?.329:.271
  const x=guard?.053:.018
  const z=surface(x,y)+.031
  const angle=-.55
  for(const side of [-1,1]){
    b.box(brass,x+side*.023,y-side*.014,z,.005,.034,.006,angle)
    b.box(brass,x+side*.008,y+side*.013,z,.054,.005,.006,angle)
  }
  if(pack){
    // The second strap vanishes under the shoulder seam. Keep the
    // opposite side of the collar and rifle cradle clear.
    const top=guard?.513:.503
    const shoulder=[[-.149,top,0,.036,.28],[-.149,top-.009,.053,.036,.22],
      [-.15,.48,.093],[-.149,.457,.105]]
    const webbing=guard?strap:0x958362
    b.binding(webbing,[...shoulder,[-.149,.427,.012],[-.144,.385,.026],
      [-.143,.346,.023],[-.137,.31,.019],[-.135,.263,.013],[-.128,.204,.011],
      [-.118,.141,.011],[-.115,.09,.02]],.036,(x,y)=>y>.44?0:surface(x,y))
    b.binding(webbing,[...shoulder.map(([x,y,z,w,slope])=>[x,y,-z*1.16,w,slope]),
      [-.138,.422,-.141],[-.111,.342,-.177]],.036,null,true)
    // Chamfer the edges of the canvas body and let the flap hang
    // slightly proud. Keep the whole bag between the moving elbows.
    const dark=new THREE.Color(bag).multiplyScalar(.56)
    const flap=new THREE.Color(bag).multiplyScalar(1.19)
    b.loft(bag,[0,0,-.195],[
      [.108,.139,.057,0,0,dark],[.12,.169,.08],[.147,.177,.083],
      [.256,.173,.082,0,0,dark],[.265,.179,.091,0,0,flap],
      [.35,.176,.088,0,0,flap],[.376,.158,.073],[.381,.133,.058]
    ],10)
    for(const side of [-1,1]){
      const x=side*.096
      b.binding(strap,[[x,.38,-.211],[x,.368,-.257],[x,.345,-.275],
        [x,.265,-.277],[x,.242,-.267],[x,.147,-.27],[x,.119,-.253],
        [x,.11,-.209]],.026,null,true)
      b.box(brass,x,.229,-.272,.033,.021,.009)
      b.box(strap,x,.229,-.277,.024,.012,.006)
    }
  }
  if(roll) blanket(b,kit)
}

// Dirt sits deepest in the folds. Dry high points on the cuffs and
// knees wear pale. Bake this once, before the panels are indexed.
function fieldWear(batch,wear,area){
  const {positions,colors}=batch
  const dust=new THREE.Color(0x9c7953)
  const base=new THREE.Color()
  for(let i=0;i<positions.length;i+=3){
    const x=positions[i], y=positions[i+1], z=positions[i+2]
    let weight
    if(area==='coat') weight=1-smooth(y,-.126,.029)
    if(area==='sleeve') weight=1-smooth(Math.abs(y+.305),.02,.113)
    if(area==='knee') weight=(1-smooth(Math.abs(y+.41),.023,.119))*smooth(z,.015,.078)
    if(area==='boot') weight=.32+.68*smooth(z,.09,.167)
    if(!weight) continue
    const scuff=.52+.26*sin(54*y+73*x+wear*9)+.22*cos(137*z-48*y+41*x)
    const scale=weight*wear
    base.fromArray(colors,i).multiplyScalar(1+scale*(scuff-.66))
    base.lerp(dust,.42*scale*scuff).toArray(colors,i)
  }
}

// Shape the jacket over a body: sloping shoulders, a chest over a narrower
// waist, a hollow back, and the weight that comes with age. The field is
// smooth so that belts, straps and pockets move with the cloth under them.
function physique(p,{role,young,skirt,phase,guard,grey}){
  const bell=u=>Math.exp(-u*u)
  const {x,y,z}=p
  const stout=sin(phase*7.3)
  const elder=role==='mentor'||role==='general'||grey?1:0
  const grown=young?.35:1
  const width=Math.abs(x)
  p.y-=.026*grown*smooth(width,.07,.21)*smooth(y,.37,.49)
  if(y>.53) return
  const below=1-smooth(y,.29,.43)
  const waist=bell((y-.155)/.115)
  const cinch=(skirt?.03:guard?.085:.055)*grown-.035*stout-.045*elder
  p.x*=1-cinch*waist+.022*stout*below
  const near=smooth(z,-.25,-.17)
  if(z<0){
    const spine=bell(x/.13)
    p.z+=near*grown*(.027*waist*(.5+.5*spine)-(.011+.012*elder)*bell((y-.375)/.085)*bell((width-.07)/.09)
      +.006*bell(x/.025)*bell((y-.35)/.15))
  }else{
    const chest=bell((y-.355)/.075)*bell((width-.075)/.075)
    p.z+=grown*((skirt?.009:.013)*chest-(.012-.02*elder-.013*stout)*waist*bell(x/.17))
    // The upper ribs fall back towards the collarbones.
    p.z-=.012*grown*smooth(y,.4,.48)*(1-smooth(y,.48,.53))
  }
}

function clothing(style,outfit) {
  const { role, skirt, guard, coat, skin, trim, armed, kit } = style
  const b = new Batch()
  const nape=(style.sculpted?skinTone(skin):new THREE.Color(skin).lerp(new THREE.Color(0xd59f86),.36)).multiplyScalar(.88)
  const throat=skirt||style.young?.93:1
  b.skinStart=0
  if(!outfit) b.loft(nape,[0,0,0],style.sculpted?[
    // Above the collar this only backs the neck of the sculpted head.
    [.472,.103,.083],[.49,.084,.068,0,-.006],[.51,.062,.05,0,-.01],[.55,.048,.043,0,-.004],
    [.568,.046,.045,0,.004],[.582,.044,.043,0,.006],[.623,.042,.041,0,.014],[.65,.038,.037,0,.02]
  ]:[
    [.472,.103,.083],[.501,.086,.075],[.533,.072*throat,.065],[.55,.067*throat,.061,0,.003],
    [.568,.064*throat,.061,0,.004],[.582,.063*throat,.06,0,.006],[.623,.063*throat,.06,0,.014],[.658,.065*throat,.061,0,.021]
  ],22)
  for(let i=0;i<b.corners.length;i++){
    const point=b.corners[i]
    const tendon=Math.abs(point.x)-.034-.39*(point.y-.566)
    const groove=Math.exp(-((tendon/.009)**2))
    const larynx=Math.exp(-((point.x/.019)**2)-((point.y-.54)/.021)**2)
    const underJaw=smooth(point.y+.45*point.z,.532,.611)
    point.shade=(1-.6*underJaw)*(.89+.27*groove+.09*larynx)
    b.positions[i*3+2]+=point.z>0 ? .003*groove+(skirt||style.young?.002:.006)*larynx : 0
  }
  b.skinEnd=b.positions.length/3
  const hem = skirt ? .218 : -.128
  const seam=new THREE.Color(coat).multiplyScalar(.68)
  if(role==='mentor') b.finish=finish.wool
  const breadth=style.young?.81:skirt?.825:role==='mentor'?.905:role==='lee'?.85:.877
  const rings=!outfit && b.loft(coat, [0,0,0], [
    ...style.tunic?coatRings(style,hem):skirt?[[hem,.228,.184,0,0,seam],[.225,.228,.185],[.247,.218,.173],[.265,.202,.154]]:
      [[hem,.254,.18,0,0,seam],[hem+.008,.254,.182],[hem+.022,.249,.174],
       [-.075,.237,.168],[-.04,.226,.165],[.026,.209,.151],[.093,.191,.138],[.118,.195,.139],
       [.139,.208,.153],[.16,.2,.149],[.198,.196,.14],[.228,.2,.143],[.256,.203,.146]],
    [.279,.209,.152],[.312,.213,.148],[.346,.221,.153],[.385,.223,.158],
    [.422,.225,.15,0,-.004],[.455,.221,.135,0,-.009],[.475,.212,.122,0,-.011],
    [.493,.183,.111,0,-.01],[.506,.142,.098,0,-.008],[.519,.105,.083],[.526,.077,.073]
  ],style.tunic?40:guard?28:32,null,0,'coat')
  b.finish=finish.cotton
  // Laid out in the wider space that the tailoring below is drawn in.
  const worn=outfit&&clothSurface(outfit)
  const surface=worn?(x,y,back)=>worn(x*breadth,y,back)/.91:coatSurface(rings)
  if (guard) {
    uniform(b,style,surface,outfit)
  } else if(style.tunic) {
    tailored(b,style,surface)
  } else if(!outfit) {
    // White dongjeong along the crossing edges of the jeogori.
    const edge = role === 'prisoner' ? trim : ivory
    const scarf=armed||role==='friend'
    if(!scarf) b.loft(edge,[0,0,0],[[.508,.113,.095],[.533,.097,.081],[.545,.088,.074]],24,null,0,'collar')
    const overlap=new THREE.Color(coat).multiplyScalar(.75)
    const under=[[.076,.511,.012],[.078,.494,.012],[.066,.474,.008],
      [.042,.44,.006],[.016,.414,.006],[-.002,.402,.006]]
    const over=[[-.076,.511,.012],[-.078,.494,.012],[-.064,.473,.01],
      [-.042,.442,.013],[-.009,.411,.017],[.024,.388,.014],[.064,.365,.009],
      [.093,.353,.008],[.125,.338,.008],[.153,.326,.007],[.177,.315,.005]]
    for(const path of [under,over]){
      if(scarf) path.splice(0,3)
      b.binding(overlap,path,.055,surface)
      b.binding(edge,path.map(([x,y,z])=>[x,y,z+.004]),.028,surface)
    }
    if (skirt) {
      // The goreum loop wraps back through the knot. Its free tails
      // are cut in the skirt frame and pinned above the waist.
      b.binding(trim,[[.055,.338,.168],[.033,.311,.168],[.027,.273,.17],
        [.03,.223,.194],[.028,.174,.199],[.023,.129,.211],[.019,.086,.224],[.011,.044,.233]],.044)
      b.binding(trim,[[.061,.335,.17],[.075,.308,.166],[.083,.271,.162],[.089,.223,.181],
        [.105,.164,.179],[.11,.111,.191],[.107,.073,.201],[.109,.029,.216],[.117,-.008,.219]],.046)
      const lining=new THREE.Color(trim).multiplyScalar(.62)
      b.binding(lining,[[.057,.336,.166],[.023,.342,.165],[-.011,.343,.164],
        [-.056,.338,.16],[-.084,.327,.155],[-.09,.319,.161]],.035)
      b.binding(trim,[[-.09,.319,.161],[-.078,.319,.172],[-.054,.319,.181],
        [-.021,.324,.178],[.011,.335,.181],[.036,.338,.176],[.061,.336,.171]],.038)
      b.loft(trim,[.059,.336,.176],[[-.023,.013,.01],[-.02,.02,.014],
        [-.008,.021,.019,.001],[.001,.019,.018,.002],[.01,.02,.021,.004],
        [.019,.019,.016,.006],[.023,.016,.01,.007]],12,null,.022)
    } else if (!armed) {
      b.loft(trim,[0,0,0],[[.071,.212,.164],[.085,.213,.164],[.116,.211,.162]],18)
      b.binding(trim,[[-.089,.096,.155],[-.105,.06,.158],[-.112,.018,.151],
        [-.13,-.035,.153]],.041)
    }
  }
  const hemEnd=b.positions.length/3
  if(kit||style.wear) fieldWear(b,kit?.wear??style.wear,'coat')
  const strapStart=b.positions.length/3
  let bagStart,bagEnd
  if (!style.plain && (armed || role === 'friend')) {
    const strap = kit?.strap ?? (role === 'friend' ? trim : leather)
    // Continue the strap over the shoulder and around the back to the bag.
    const top=guard ? .517 : .506
    const route=[...worn?[[.154,.529,0,.046,-.29],[.154,.525,.03,.046,-.28],[.153,.517,.055,.048,-.19],[.15,.504,.077],
      [.143,.485,.094],[.136,.457,.107]]:[[.149,top,0,.052,-.29],[.149,top-.005,.038,.052,-.28],[.148,top-.012,.062,.052,-.19],[.146,.492,.081],
      [.144,.48,.102],[.136,.457,.119]],[.12,.425,.02],
      [.094,.387,.025],[.066,.35,.029],[.038,.304,.021],[.004,.25,.021],
      [-.026,.204,.014],[-.061,.154,.012],[-.093,.123,.028],[-.127,.094,.039],
      [-.157,.076,.037],[-.187,.06,.022],[-.219,.041,.015]]
    function wrap(x,y,back){
      if(y>.44) return 0
      const end=back?-.09:.121
      return blend(end,surface(x,y,back),smooth(y,.054,.087))
    }
    const companion=role==='mentor'||role==='lee'
    const webbing=role==='lee'?0x8d7b57:role==='mentor'?0x61402b:strap
    if(companion){
      for(const row of route) if(row[3]) row[3]=.041
      b.finish=role==='lee'?finish.canvas:finish.leather
    }
    const width=companion?.038:.052
    b.binding(webbing,route,width,wrap)
    b.binding(webbing,route.map(([x,y,z,width,slope])=>{
      let depth=z
      if(y>.44) depth=worn?z&&.007-surface(x,y,true):depth+.018*smooth(top-y,0,.036)
      else if(y>=.135) depth=.013
      return [x,y,-depth,width,slope]
    }),width,wrap,true)
    b.finish=finish.cotton
    bagStart=b.positions.length/3
    if(companion) satchel(b,style,role==='lee'?0x857552:0x6f6046)
    else b.loft(strap,[-.223,0,.006],[
      [-.095,.047,.071],[-.085,.065,.116],[-.067,.068,.124],
      [.026,.064,.124],[.061,.059,.12],[.077,.037,.094]
    ],8)
    if(kit){
      // Cut a deeper canvas flap so the corners clear the leather gussets.
      b.loft(kit.bag,[-.223,0,0],[
        [-.017,.066,.132,0,.012,strap],[-.011,.074,.139,0,.012],
        [.052,.073,.138,0,.01],[.076,.059,.116],[.084,.043,.094]
      ],8)
      b.binding(strap,[[-.223,.072,.128],[-.222,.051,.152],[-.222,.018,.155],
        [-.222,-.014,.156],[-.221,-.048,.13]],.032)
    }else if(!companion){
      b.loft(cedar,[-.225,0,.039],[
        [-.012,.065,.104],[-.005,.072,.112],[.055,.068,.113],[.072,.056,.095],[.079,.042,.073]
      ],10)
      b.binding(leather,[[-.223,.053,.142],[-.222,.018,.153],[-.222,-.023,.148],[-.221,-.048,.131]],.032)
    }
    if(!companion) b.box(brass,-.222,.005,.158,.024,.019,.007)
    bagEnd=b.positions.length/3
    if (armed && !style.tunic && !outfit) {
      b.loft(leather,[0,0,0],[[.038,.219,.16],[.044,.222,.162],[.098,.215,.159],[.104,.212,.155]],20)
      b.box(brass,0,.073,.17,.067,.046,.013)
      b.box(leather,0,.073,.179,.053,.033,.01)
    }
    if(kit) fieldKit(b,style,surface)
    if (!guard && !style.tunic) neckcloth(b,trim,(x,y,z)=>v(x/breadth,y,z/.91),(x,y,back)=>surface(x/breadth,y,back)*.91,!!kit?.roll)
  }
  b.drape=new Uint8Array(b.positions.length/3)
  // The collar anchors the neck as the chin lifts or drops to the stock.
  b.drape.fill(3,b.skinStart,b.skinEnd)
  if(b.wound) b.drape.fill(6,...b.wound)
  if(bagEnd){
    b.drape.fill(4,bagStart,bagEnd)
    b.drape.fill(5,strapStart,bagStart)
  }
  // Hem and collar have separate anchors from the belt hardware.
  for(let i=b.skinEnd;i<hemEnd;i++){
    const y=b.positions[i*3+1]
    if(skirt && y<.225 && b.corners[i].pattern?.[2]===2) b.drape[i]=2
    if(!skirt && y<.071) b.drape[i]=1
  }
  // Tailor the entire jacket, including its sewn-on details, while
  // leaving the reach solver and handheld props in metre units.
  const point=v()
  for(let i=0;i<b.positions.length;i+=3){
    point.fromArray(b.positions,i)
    if(!outfit) physique(point,style)
    b.positions[i]=point.x*breadth
    b.positions[i+1]=point.y
    b.positions[i+2]=point.z*.91
  }
  return b
}

// A square of cotton, folded over and wound round the neck twice. Every 22.5
// degrees from the throat to the nape: radius and height of the edges, in mm.
const WOUND=[
  // The outer turn lies on the shoulders and hides the foot of the inner one.
  {low:[[93,468],[99,487],[105,515],[103,536],[97,543],[94,530],[91,503],[88,487],[86,479]],
    high:[[69,521],[72,526],[74,538],[75,555],[74,567],[72,568],[70,564],[68,558],[67,555]],rows:9,bulge:.006,tilt:.005,folds:2.4,lag:0},
  {low:[[64,508],[67,512],[69,524],[70,541],[69,553],[67,554],[64,550],[62,544],[61,541]],
    high:[[59,533],[62,537],[66,546],[66,565],[64,581],[61,587],[58,587],[56,584],[55,581]],rows:6,bulge:.003,tilt:-.004,folds:1.5,lag:2.1}
]
function neckcloth(b,dye,place,surface,tucked){
  const sides=32,start=b.positions.length/3
  const edge=(list,angle)=>{
    const at=Math.abs(angle>PI?tau-angle:angle)/PI*8,i=Math.min(7,Math.floor(at)),t=smooth(at-i,0,1)*.4+(at-i)*.6
    return [0,1].map(k=>(list[i][k]*(1-t)+list[i+1][k]*t)/1000)
  }
  const strip=(grid,close)=>{
    for(let j=1;j<grid.length;j++) for(let i=0;i<grid[j].length-(close?0:1);i++){
      const n=(i+1)%grid[j].length
      b.triangle(grid[j-1][i],grid[j-1][n],grid[j][i],dye)
      b.triangle(grid[j-1][n],grid[j][n],grid[j][i],dye)
    }
  }
  for(const {low,high,rows,bulge,tilt,folds,lag} of WOUND){
    const grid=[],columns=Array.from({length:sides},(_,i)=>{
      // The folds run round with the cloth and cross it at a slant. Rows move
      // onto the valleys, which would fall between them otherwise.
      const angle=tau*i/sides,run=angle/PI+.14*sin(angle+.7+lag)+.06*sin(2*angle+1.9*lag+.4)+lag
      const across=Array.from({length:rows+1},(_,j)=>j/rows)
      for(let k=Math.ceil(run+.07*folds);k<run+.93*folds;k++){
        const u=(k-run)/folds
        across[THREE.MathUtils.clamp(Math.round(u*rows),1,rows-1)]=u
      }
      return {angle,run,across}
    })
    // One row more at either edge turns the hem in and gives it a thickness.
    for(let j=-1;j<=rows+1;j++){
      const hem=j<0||j>rows
      grid.push(columns.map(({angle,run,across})=>{
        const u=across[THREE.MathUtils.clamp(j,0,rows)],[r0,y0]=edge(low,angle),[r1,y1]=edge(high,angle)
        const valley=(1-Math.abs(sin(PI*(run+u*folds))))**1.4
        const slack=.8+.2*sin(3*angle+lag+4*u)
        const inside=hem?.0055:0
        const radius=r0+(r1-r0)*u+bulge*sin(PI*u)-.0088*valley*slack*sin(PI*(.12+.76*u))-inside
        const y=y0+(y1-y0)*u+tilt*sin(angle)+.0022*sin(7*angle+lag)*(1-u)+(hem?j<0?.004:-.005:0)
        const corner=place(radius*sin(angle),y,radius*cos(angle))
        corner.shade=(1.06-.78*valley*slack)*(hem?.38:1)
        // The inner turn is dark where it comes out from under the outer one.
        if(lag) corner.shade*=.35+.65*smooth(u,.42,.8)
        else corner.shade*=.72+.28*smooth(u,0,.25)
        return corner
      }))
    }
    strip(grid,true)
  }
  b.wound=[start,b.positions.length/3]
  // The corner of the square on the back, under the turns.
  const point=[]
  for(let j=0;j<=6;j++){
    const t=j/6,y=.5-.1*t,half=.057*(1-t)**.85+.003
    point.push(Array.from({length:9},(_,i)=>{
      const u=i/4-1,x=.008*t+u*half
      const ripple=cos(9*u+2.4*t+.6)*(1-.7*t)
      const corner=place(x,y+.007*u*u*t,surface(x,y,true)-.0065-.0028*ripple)
      corner.shade=(.8+.2*ripple)*(Math.abs(u)>.99||j===6?.66:1)*(.5+.5*smooth(t,.08,.3))
      return corner
    }))
  }
  strip(point)
  const front=(x,y,out)=>place(x,y,Math.max(surface(x,y),.088-.35*(.484-y))+out)
  // Flat ends: thin at the knot, spread and cut on the slant below it.
  const end=(x0,y0,x1,y1,wide,sway)=>{
    const rows=[]
    for(let j=0;j<=5;j++){
      const t=j/5,half=(.007+(wide-.007)*smooth(t,0,.75))
      rows.push(Array.from({length:5},(_,i)=>{
        const u=1-i/2,x=x0+(x1-x0)*t+sway*sin(PI*t)+u*half
        const y=y0+(y1-y0)*t+(t>.9?.016*u:0)
        const crease=cos(4.4*u+1.2*t+sway*90)
        const corner=front(x,y,.012+.0032*crease*(1-.4*t))
        corner.shade=(.76+.24*crease)*(Math.abs(u)===1||j===5?.7:1)*(.55+.45*smooth(t,0,.25))
        return corner
      }))
    }
    strip(rows)
  }
  if(tucked) end(.03,.512,-.052,.474,.014,.004)
  else{
    end(.004,.484,-.02,.386,.02,-.007)
    end(.012,.484,.024,.412,.017,.005)
    // The knot: one turn of the cloth over both ends.
    const knot=[]
    for(let j=0;j<=4;j++) knot.push(Array.from({length:8},(_,i)=>{
      const t=j/4,angle=tau*i/8,swell=Math.sqrt(Math.max(.002,1-(2*t-1)**2))
      const crease=1-.16*(i%2)
      const corner=front(.008+(.5-t)*.036,.486,.0065+.0115*swell*crease*cos(angle))
      corner.y+=.0155*swell*crease*sin(angle)+.006*(.5-t)
      corner.shade=(i%2?.6:1)*(.62+.38*swell)*(.8+.2*sin(angle))
      return corner
    }))
    strip(knot,true)
  }
}

// The waistband stays under the jeogori. Give the knees room to pull
// the pleats forward, then let the bottom folds pool around the lap.
function skirtShape(style,material){
  const fabric=new Batch()
  fabric.loft(style.bottom,[0,0,0],[
    [-1,.332,.28,0,0,style.trim],[-.987,.333,.281],[-.943,.322,.274],
    [-.848,.307,.264],[-.734,.292,.252],[-.616,.274,.234],
    [-.512,.262,.219],[-.372,.244,.208],[-.24,.22,.189],
    [-.15,.198,.164],[-.092,.175,.138],[-.053,.139,.11],[0,.123,.089]
  ],56,null,.111,'skirt')
  const geometry=fabric.geometry(material,'Skirt')
  const points=geometry.attributes.position
  const seated=points.clone(), lead=points.clone(), trail=points.clone()
  const normal=geometry.attributes.normal
  const gathered=normal.clone(), raised=normal.clone(), swept=normal.clone()
  for(let i=0;i<points.count;i++){
    const x=points.getX(i), y=points.getY(i), z=points.getZ(i)
    const out=smooth(-y,.14,.64)
    const lap=smooth(-y,.053,.5)
    const pool=smooth(-y,.756,1)
    const front=smooth(z,-.17,.173)
    const gather=sin(28*x+16*y+5*z)
    const turn=.043*gather*out
    const fold=out*.014*gather*(1-pool)
    seated.setXYZ(i,x*(out*.12+pool*.224+turn),
      .485*y*y+.006*pool+fold,
      (.076+z*.49)*lap+z*(turn+.072*pool))
    // The free hem responds separately to leading toe and trailing heel.
    const free=smooth(-y,.155,.799)
    lead.setXYZ(i,0,.384*free*front,free*front)
    trail.setXYZ(i,0,.32*free*(1-front),-free*(1-front))
    // As the panel shelves over the knees, turn its nap toward the light.
    const upturn=lap*(1-out)*front*.58+pool*.92
    gathered.setXYZ(i,0,upturn,0)
    const slope=4*free*(1-free)
    raised.setXYZ(i,0,slope*front*2,0)
    swept.setXYZ(i,0,slope*(1-front)*2,0)
  }
  geometry.morphTargetsRelative=true
  geometry.morphAttributes.position=[seated,lead,trail]
  geometry.morphAttributes.normal=[gathered,raised,swept]
  return geometry
}

function legShape({ bottom, guard, armed, skirt, puttees },material,outfit) {
  const thigh=new Batch()
  const b=new Batch()
  if(skirt) b.loft(bottom,[0,0,0],[[-.774,.043,.047],[-.568,.05,.055]],10)
  else {
    const ease=guard||armed?0:.009
    thigh.loft(bottom,[0,0,0],[
      [-.529,.058,.067],[-.507,.069,.075],...puttees?
        [[-.512,.082,.088,0,.004],[-.494,.091,.098,0,.006],[-.468,.089,.097,0,.008],[-.445,.084,.093,0,.01]]:
        [[-.492,.081+ease,.086,0,.006],[-.475,.075+ease,.08,0,.009],[-.453,.079+ease,.086,0,.011]],
      [-.431,.079+ease,.088,0,.009],[-.41,.08+ease,.087,0,.014],
      [-.385,.079+ease,.084,0,.015],[-.362,.076+ease,.085,0,.013],
      [-.337,.084+ease,.096,0,.009],[-.302,.083+ease,.092,0,.003],
      [-.262,.089+ease,.102],[-.205,.093+ease,.107],[-.171,.09+ease,.11],
      [-.124,.086,.107],[-.084,.082,.098],[-.04,.08,.092],[.036,.078,.089]
    ],16,null,0,'leg')
    if(puttees){
      const edge=new THREE.Color(puttees).multiplyScalar(.56)
      b.loft(puttees,[0,0,0],[
        [-.771,.037,.044],[-.733,.046,.054],[-.702,.049,.06,0,-.004,edge],
        [-.696,.053,.064,0,-.005],[-.659,.055,.065,0,-.008,edge],
        [-.653,.059,.069,0,-.009],[-.617,.063,.07,0,-.011,edge],
        [-.611,.067,.075,0,-.011],[-.575,.069,.075,0,-.01,edge],
        [-.569,.073,.079,0,-.01],[-.532,.071,.078,0,-.002,edge],
        [-.526,.075,.082,0,.003],[-.503,.075,.082,0,.005]
      ],12)
      // Bias each overlap slightly, fixing the top and ankle to their joints.
      for(let i=0;i<b.positions.length;i+=3){
        const y=b.positions[i+1]
        if(y>-.73 && y<-.52) b.positions[i+1]+=.19*b.positions[i]
      }
      fieldWear(thigh,.72,'knee')
    }else b.loft(guard?leather:armed?0x594c40:ivory,[0,0,0],[
      [-.771,.037,.044],[-.739,.039,.047],[-.71,.043,.053,0,-.004],
      [-.66,.052,.063,0,-.012],[-.61,.063,.073,0,-.018],[-.57,.068,.077,0,-.017],
      [-.545,.069,.077,0,-.009],[-.523,.072,.079,0,.002],
      [-.516,.076,.082,0,.005],[-.503,.075,.082,0,.005]
    ],12)
    // The breeches go on under the wraps, or a knee bent double shows daylight.
    if(outfit) b.loft(bottom,[0,0,0],[[-.56,.056,.062],[-.51,.066,.073,0,.004],[-.455,.067,.076,0,.008],[-.405,.06,.069,0,.008],[-.37,.04,.046,0,.004],[-.355,.012,.014]],14)
  }
  for(let i=1;i<b.positions.length;i+=3) b.positions[i]+=.41
  const foot=new Batch()
  foot.finish=finish.leather
  const hide=puttees?0x3d2f27:armed||skirt?ink:0x51392c
  if(armed||guard) foot.loft(hide,[0,0,.046],[
    [-.075,.058,.126,0,0,0x2a2221],[-.061,.061,.128,0,0,puttees?0x59452f:undefined],
    [-.056,.058,.125],[-.037,.058,.122],[-.02,.056,.104,0,-.014],
    [.004,.053,.076,0,-.034],[.026,.051,.065,0,-.047],[.038,.052,.064,0,-.048,0x342a28],
    [.044,.052,.064,0,-.048],[.047,.048,.058,0,-.048]
  ],16)
  else{
    const shoe=skirt?0x2c2a30:0x8f7146
    foot.loft(shoe,[0,0,.046],[
      [-.075,.055,.124,0,0,skirt?0x1c1a1d:0x5f4a2f],[-.066,.06,.129],
      [-.052,.06,.128],[-.036,.057,.123],[-.03,.053,.118]
    ],18)
    foot.finish=finish.cotton
    foot.loft(ivory,[0,0,.046],[
      [-.05,.053,.116],[-.028,.051,.108,0,-.004],[-.012,.049,.09,0,-.019],
      [.008,.046,.069,0,-.038],[.03,.043,.056,0,-.047],[.05,.043,.052,0,-.048]
    ],16)
  }
  if(puttees){
    if(!guard) bootDetails(foot,hide)
    fieldWear(foot,.69,'boot')
  }
  const leg=skirt?null:thigh.geometry(material,'Leg')
  if(leg) trouserBend(leg)
  return {leg,shin:b.geometry(material,'Shin'),shoe:foot.geometry(material,'Shoe')}
}

// One uninterrupted trouser panel down to the gaiter. Split the
// knee rotation into sin(a) and 1-cos(a) morphs so the foot solver
// stays authoritative and the cloth needs no per-frame vertex work.
function trouserBend(geometry){
  geometry.morphTargetsRelative=true
  for(const key of ['position','normal']){
    const source=geometry.attributes[key]
    const sine=source.clone(), versine=source.clone()
    const points=geometry.attributes.position
    for(let i=0;i<points.count;i++){
      const offset=points.getY(i)+.41
      const weight=smooth(-offset,-.11,.088)
      const y=key==='position'?offset:source.getY(i)
      const z=source.getZ(i)
      // Preserve some volume over the knee cap on a deep bend.
      const cap=key==='position'?Math.max(0,z)*weight*(1-weight):0
      sine.setXYZ(i,0,-z*weight,y*weight)
      versine.setXYZ(i,0,-y*weight-1.25*cap,-z*weight+.48*cap)
    }
    geometry.morphAttributes[key]=[sine,versine]
  }
}

// Positive Z is forward. Phase zero is heel contact, the other
// foot follows half a cycle later. Distances here are in rig space.
const smooth = THREE.MathUtils.smoothstep
const blend = THREE.MathUtils.lerp
const clamp = THREE.MathUtils.clamp
function gaitProfile({height,phase,skirt,role}){
  const reach=role==='mentor'?1.04:role==='lee'?.95:skirt?.93:1
  return {height,phase,reach:reach*(.981+.062*sin(phase))}
}

// Integrate breathing instead of changing the frequency of an absolute
// clock. Sudden fear should shorten the next breath, not skip several.
function bodyMotion(phase){
  return {phase,breathing:phase,effort:0,forward:0,lateral:0,drive:0,bank:0,lead:0,support:0}
}

// Damped pendulum about the top of the binding. Integrate the free
// response analytically so a slow frame never adds energy at a stop.
function settleBag(motion,swing,target,dt,reset){
  const position=reset?0:motion.bag??0
  const speed=reset?0:motion.bagSpeed??0
  const offset=position-target
  const decay=Math.exp(-dt*5.8)
  const c=cos(dt*13),s=sin(dt*13)/13
  const travel=target+decay*(offset*c+(speed+5.8*offset)*s)
  motion.bagSpeed=decay*(speed*c-(5.8*speed+(13**2+5.8**2)*offset)*s)
  motion.bag=travel
  swing.set(-.22*Math.abs(travel),travel*travel,travel)
}

function advanceBody(motion,gait,time,dt,reset,stride,run,fear){
  const {phase}=motion
  const forward=stride*(gait?.forward??1)
  const lateral=stride*(gait?.across??0)
  const effort=Math.max(run,.67*fear)
  const response=1-Math.exp(-dt*11)
  if(reset){
    motion.forward=forward
    motion.lateral=lateral
    motion.drive=motion.bank=motion.lead=motion.support=0
    motion.effort=effort
    motion.breathing=phase+time*(2.31+.12*cos(phase))
  }
  // Running leaves a longer tail on the breath than on the stance.
  motion.effort+=(effort-motion.effort)*(1-Math.exp(-dt*(effort>motion.effort?3.1:.48)))
  const rate=2.31+.12*cos(phase)+2.26*motion.effort+.17*sin(time*1.12+phase)
  motion.breathing+=dt*rate
  // Lag the change in direction separately from the distance clock.
  // The leading shoulder checks a corner and the pack follows through.
  motion.forward+=(forward-motion.forward)*(1-Math.exp(-dt*4.8))
  motion.lateral+=(lateral-motion.lateral)*(1-Math.exp(-dt*4.8))
  motion.drive+=(forward-motion.forward-motion.drive)*response
  motion.bank+=(lateral-motion.lateral-motion.bank)*response
  const lead=clamp(-.068*(gait?.spin??0),-.4,.4)
  motion.lead+=(lead-motion.lead)*(1-Math.exp(-dt*18))
  return sin(motion.breathing)
}

// Art places the outdoor plane 15 mm below the actor origin. The home
// floorboards end just inside the door. Ease the short step at that sill.
function stanceFloor(root,gait){
  if(gait?.index===undefined) return 0
  const {x,z}=root.position
  const home=gait.index===0 || gait.index===3
  const boards=home && Math.abs(x)<4 && z<2.85 ? smooth(z,-3.73,-3.3) : 0
  return blend(-.015,.0225,boards)/root.scale.y
}

// Sample a local plane across the stance in rig space. The bridge rails
// are discontinuities, so limit the grade a boot can follow at the edge.
function stanceGrade(footing,root,field){
  footing.gradeX=footing.gradeZ=0
  if(!field?.elevation) return
  const {x,z}=root.position
  const right=.18*cos(root.rotation.y),forward=.18*sin(root.rotation.y)
  const across=field.elevation(x+right,-z+forward)-field.elevation(x-right,-z-forward)
  const along=field.elevation(x+forward,-z-right)-field.elevation(x-forward,-z+right)
  footing.gradeX=clamp(across/.36,-.54,.54)
  footing.gradeZ=clamp(along/.36,-.54,.54)
}

// Re-express the planted footprint in the moving rig. Limit how far a
// sudden change of heading can pull the ankle, then release during swing.
function plant(limb,travel,x,z,airborne,stride){
  if(airborne===0){
    let offsetX=0,offsetZ=0,turn=0
    if(travel && limb.planted){
      const c=cos(travel.turn),s=sin(travel.turn)
      offsetX=limb.x*c+limb.z*s-travel.dx-x
      offsetZ=limb.z*c-limb.x*s-travel.dz-z
      turn=limb.turn+travel.turn
    }
    limb.offsetTurn=THREE.MathUtils.clamp(turn,-.54,.54)
    limb.offsetX=THREE.MathUtils.clamp(offsetX,-.092,.092)
    limb.offsetZ=THREE.MathUtils.clamp(offsetZ,-.095,.095)
  }
  const hold=(1-smooth(airborne,0,.65))*smooth(stride,.04,.43)
  limb.turn=hold*(limb.offsetTurn??0)
  limb.x=x+hold*(limb.offsetX??0)
  limb.z=z+hold*(limb.offsetZ??0)
  limb.planted=airborne===0 && stride>.04
}

// Keep the supporting boot fixed through braking and aiming.
// Re-express both contacts before deciding which foot can step to reset
// the firing stance. The walk clock alone stops mid-step at a halt.
function groundContacts(footing,build){
  const {travel,dt,duck,fresh,armed,spread}=footing
  const {dx=0,dz=0,turn=0,spin=0}=travel
  // At a pivot the boots travel farther around the hips than the root.
  // Keep the swing going through isolated collision/spacing ticks with
  // zero displacement. Repeatedly restarting a reset lifts both boots.
  const distance=Math.hypot(dx,dz)
  // Pedestrians ease to their destinations. Finish the last half step
  // even as the distance clock slows almost to a stop.
  const moving=distance>dt*Math.max(.095,.083*Math.abs(spin),.38*(travel.speed??0))
  footing.across=moving?dx/distance:travel.across??0
  footing.forward=moving?dz/distance:travel.forward??1
  footing.pause=moving?0:(fresh?1:footing.pause+dt)
  footing.rest=smooth(footing.pause,.05,.6)
  footing.moving=footing.pause<.025
  // Open the foot on the inside of the turn first. The body will
  // catch up with the new bearing during the other foot's recovery.
  const lead=clamp(-spin*.106,-.62,.62)
  let free=true, candidate, worst=1
  for(const boot of footing.feet){
    const {side}=boot
    // Ready to shoot he stands across the line of fire. Otherwise like anybody:
    // one leg under him, the other set out in front of it to rest.
    const {ready}=footing,loose=boot.loose*(1-ready)
    const width=side*(blend(.107*spread+.026*loose,.165,ready)+.045*duck)*build
    const depth=blend(side*.026*footing.lead+.082*loose,side>0 ? .12 : -.12+.125*duck,ready)
    const yaw=blend(side*(.07+.06*spread+.17*loose),side>0 ? .03+.19*duck : -.425-.13*duck,ready)
    if(fresh){
      boot.x=width
      boot.z=depth
      boot.toeOut=yaw
      boot.lift=boot.pitch=0
      boot.resetStep=null
    }else if(dt){
      const x=boot.x,z=boot.z
      boot.x=x*cos(turn)+z*sin(turn)-dx
      boot.z=z*cos(turn)-x*sin(turn)-dz
      boot.toeOut+=turn
    }
    if(footing.moving){
      boot.resetStep=null
      continue
    }
    // Land just ahead of a fast pivot so the knee can follow through.
    boot.homeX=width*cos(lead)+depth*sin(lead)
    boot.homeZ=depth*cos(lead)-width*sin(lead)
    boot.homeYaw=yaw+lead
    if(boot.lift>.002 && boot.resetStep===null){
      boot.resetStep=.46
      boot.catchHeight=boot.lift
    }
    if(boot.resetStep!==null) free=false
    const priority=side*lead>0 ? 1.18 : 1
    const error=priority*Math.max(Math.hypot(boot.x-boot.homeX,boot.z-boot.homeZ)/.067,
      Math.abs(boot.toeOut-boot.homeYaw)/.41)
    if(error>worst){
      worst=error
      candidate=boot
    }
  }
  if(free && candidate){
    candidate.resetStep=0
    candidate.catchHeight=0
  }
}

function placeFoot(boot,x,z,yaw,lift,airborne,footing){
  const {moving,dt,fresh}=footing
  let weight=0
  if(!moving && boot.resetStep!==null){
    const p=boot.resetStep
    const next=Math.min(1,p+dt*(footing.recovery+1.65*smooth(Math.abs(footing.travel.spin),1,6)))
    // Finish steering before the sole touches down. Chasing the turning
    // home position through the final millimetres skates on the heel.
    if(p<.86) weight=1-smooth(.86-next,0,.8)/smooth(.86-p,0,.8)
    lift=Math.max(.053,boot.catchHeight)*sin(PI*next)**2
    x=boot.homeX
    z=boot.homeZ
    yaw=boot.homeYaw
    boot.resetStep=next===1?null:next
  }else if(moving){
    // Push off before translating the boot. Bound the speed at which
    // an interrupted swing can catch up to a new direction of travel.
    const swingSpeed=Math.max(5.1,2.8*(footing.travel.speed??0))
    const speed=swingSpeed*smooth(Math.max(lift,boot.lift),.0005,.008)
    const gap=Math.hypot(x-boot.x,z-boot.z)
    // A cut may force an early toe-off. Let that foot recover towards
    // the next strike instead of dragging the extended leg behind.
    const recovery=airborne===0?smooth(boot.lift,.004,.055):0
    weight=fresh?1:Math.min(Math.max(smooth(airborne,0,.46),recovery),dt*speed/Math.max(.001,gap))
  }else lift=0
  boot.x=blend(boot.x,x,weight)
  boot.z=blend(boot.z,z,weight)
  const turn=fresh || !moving?PI:dt*11
  boot.toeOut+=clamp((yaw-boot.toeOut)*weight,-turn,turn)
  boot.lift=clamp(lift,boot.lift-2.2*dt,boot.lift+2.2*dt)
}

// Resolve a close pass at the sole midpoints. Move the lighter foot
// around the supporting one, sharing the correction during double support.
function separateBoots(footing,build){
  const [a,b]=footing.feet
  const dx=b.x-a.x+.046*build*(sin(b.toeOut)-sin(a.toeOut))
  const dz=b.z-a.z+.046*(cos(b.toeOut)-cos(a.toeOut))
  const span=Math.hypot(dx,dz)
  if(span<.16){
    const share=(a.lift+.0001)/(a.lift+b.lift+.0002)
    const push=Math.min(.16-span,footing.dt*5)/Math.max(.001,span)
    a.x-=push*dx*share
    a.z-=push*dz*share
    b.x+=push*dx*(1-share)
    b.z+=push*dz*(1-share)
  }
}

// Toe clearance dips as the feet pass, then rises before heel contact.
function clearance(airborne,run){
  const lift=sin(PI*airborne)**2
  return lift*(.198-.145*lift+.041*cos(PI*airborne)+(.33-.178*lift)*run)
}

// Roll about the end of the sole touching the ground. The ankle travels
// around that point in both Y and Z, including during heel strike.
function ankleTarget(limb,boot,build,shift,rest=0){
  const {leg}=limb
  const {pitch,toeOut}=boot
  const rocker=pitch>0?.172:-.08
  const pitchSin=sin(pitch),pitchCos=cos(pitch)
  const pivot=.075*pitchSin+rocker*(1-pitchCos)
  limb.dx=(boot.x-leg.position.x*build-shift)/build+pivot*sin(toeOut)
  limb.dz=boot.z-leg.position.z+pivot*cos(toeOut)
  limb.dy=.075*pitchCos+rocker*pitchSin+boot.lift+(boot.ground??0)
  // A small reserve prevents the knee snapping straight at full reach. Whoever
  // stands still needs none: he hangs in his joints.
  return limb.dy-leg.position.y+Math.sqrt(Math.max(.01,(.762+.0027*rest)**2-limb.dx**2-limb.dz**2))
}

// Use the actual footprints for the pelvis limit, including a brief
// double-support phase. Only yield at the end of the available leg reach.
function contactLimit(limb,build,shift,footing){
  const {boot}=limb
  const {gradeX,gradeZ}=footing
  boot.ground=clamp(gradeX*boot.x+gradeZ*boot.z,-.16,.19)
  limb.leg.position.z-=.061*limb.side*footing.heading
  const limit=(footing.moving?8:4)*footing.dt
  const previous=boot.pitch
  boot.pitch=clamp(footing.moving?boot.roll:0,previous-limit,previous+limit)
  return ankleTarget(limb,boot,build,shift,footing.rest)
}

function fitContact(limb,height,build,shift,footing){
  const {boot}=limb
  const previous=boot.pitch
  const limit=8*footing.dt
  const excess=height-ankleTarget(limb,boot,build,shift,footing.rest)
  if(excess>0 && boot.pitch<.83 && boot.pitch>-.44){
    const forward=limb.dx*sin(boot.toeOut)+limb.dz*cos(boot.toeOut)
    if(boot.pitch<0 && forward>.025){
      boot.pitch=Math.max(-.44,previous-limit,boot.pitch-excess/.085)
    }else{
      boot.pitch=Math.min(.83,previous+limit,boot.pitch+excess/.16)
    }
    ankleTarget(limb,boot,build,shift,footing.rest)
  }
  const {gradeX,gradeZ}=footing
  const follow=1-smooth(boot.lift,.01,.16)
  const c=cos(boot.toeOut),s=sin(boot.toeOut)
  limb.pitch=boot.pitch-follow*Math.atan(gradeX*s+gradeZ*c)
  limb.bank=follow*Math.atan(gradeX*c-gradeZ*s)
  limb.toeOut=boot.toeOut
  let y=height+limb.leg.position.y-limb.dy
  const span=Math.hypot(limb.dx,limb.dz)
  // If a reversal takes the ground out of reach, break contact early
  // at running speed. Limit both the release rate and the free height.
  const reach=Math.sqrt(Math.max(.01,.763**2-span**2))
  if(footing.moving && y>reach && boot.lift<.1){
    const rise=Math.min(y-reach,.1-boot.lift,footing.dt*1.8)
    limb.dy+=rise
    boot.lift+=rise
    y-=rise
  }
  const radius=Math.sqrt(Math.max(.001,.763**2-y**2))
  if(span>radius){
    const scale=radius/span
    boot.x+=limb.dx*(scale-1)*build
    boot.z+=limb.dz*(scale-1)
    limb.dx*=scale
    limb.dz*=scale
  }
}

function stepRoll(p,support,airborne,run){
  const push=smooth(p,support*(.65-.16*run),support)
  const recovery=smooth(airborne,.12,.8)
  const heel=1-smooth(p,0,.09)
  return ((.61+.26*run)*push*(1-recovery)
    +(.14+.2*run)*sin(PI*airborne)*(1-recovery)-(.235-.096*run)*(heel+recovery))
}

function stepDistance(p,length,support,airborne,strike,limit){
  // Flat stance travels back exactly one metre per metre of root motion.
  // Swing matches that velocity at both ends, then brings the heel through.
  const swing=THREE.MathUtils.smootherstep(airborne,0,1)
  // Keep the terminal swing within reach on long running strides.
  const drift=length*(1-support)*(airborne-swing)
  const follow=drift/Math.sqrt(1+(drift/limit)**2)
  return length*(support*(strike+swing)-Math.min(p,support))-follow
}

function footPath(limb,phase,stride,run,travel,shift,style,bend,stance,footing){
  const {side,leg}=limb
  const {build,skirt}=style
  const p=phase-Math.floor(phase)
  const length=travel?Math.min(travel.length,5*stride):stride*(1.22+1.06*run)
  const forward=travel?.forward??1
  const across=travel?.across??0
  const support=Math.min(.595-.186*run,(.735+.082*run)/Math.max(.1,length))
  const lead=cos(tau*phase)*stride
  leg.position.z=(.015+.008*run)*lead
  leg.position.y=.014*bend+.009*stride*sin(tau*phase)+(limb.drop||0)
  const hipX=leg.position.x*build
  const yaw=side*(.105-.062*stride+(limb.open||0))-(side<0?.32:.075)*stance
  if(footing){
    // Fast lateral travel becomes a crossover run. Turn the knees and
    // stagger the tracks fore and aft so the swinging boot clears its mate.
    const lateral=footing.lateral
    const cross=lateral*lateral
    // Guard a sore leg by transferring weight off it earlier. Swing uses
    // the same distance clock so the good foot still locks on the road.
    const guard=side===footing.soreSide?footing.limp:0
    const contact=Math.min(support,(.795-.196*cross)/Math.max(.1,length))*(1-.112*guard)
    const air=Math.max(0,(p-contact)/(1-contact))
    const distance=stepDistance(p,length,contact,air,.42-.03*run,.092)
    const lane=hipX+side*build*(.02+.062*stance-.032*stride+.026*Math.abs(lateral))
    // Aim the late swing along actual displacement. Smoothed gait
    // direction lags by most of a step on a tight corner.
    const prediction=smooth(air,.25,.78)*.7
    const x=lane+distance*blend(across,footing.across,prediction)
    const depth=distance*blend(forward,footing.forward,prediction)+side*(.12*stance-.163*footing.heading)+(limb.stagger||0)
    const lift=stride*clearance(air,run)*(1-.34*cross)*(1-.35*guard)
    limb.boot.roll=stride*(forward+lateral*footing.heading)*stepRoll(p,contact,air,run)
    placeFoot(limb.boot,x,depth,yaw+1.04*footing.heading,lift,air,footing)
    return
  }
  const airborne=Math.max(0,(p-support)/(1-support))
  const travelZ=stepDistance(p,length,support,airborne,.421-.045*run,.112-.022*run)
  const width=side*(blend(skirt?.009:.021,-.018-.012*run,stride)+.162*Math.abs(across)*stride+.062*stance)
  const z=travelZ*forward+side*.12*stance
  plant(limb,travel,hipX+width*build+travelZ*across,z,airborne,stride)
  limb.x=side*clamp(side*limb.x,.057*build,.345)
  limb.toeOut=yaw+limb.turn
  limb.pitch=stride*forward*stepRoll(p,support,airborne,run)
  limb.lift=stride*clearance(airborne,run)
  return ankleTarget(limb,limb,build,shift)
}

const ankleRotation=new THREE.Quaternion()
const soleRotation=new THREE.Euler()
const seatedHip=.241
function stridePose(limb,hipHeight,seated,fall,staticSpread,outward=0){
  const {leg,shin,foot,side}=limb
  if(limb.astride){
    // Knees round the saddle, heels down in the stirrups.
    leg.rotation.set(-.98,side*.34,side*.3,'ZXY')
    shin.rotation.x=1.14
    foot.rotation.set(-.3,side*.1,-side*.28)
    return
  }
  if(seated){
    // Roll from sole to toe to instep as the hips come to rest on the heels.
    // The same two-link solve places the knees on the floor on the way down.
    const roll=2.58*seated**2.1
    const ankle=Math.max(.075*cos(roll)+.174*sin(roll),.03*cos(roll)+.164*sin(roll),.073*seated)
    limb.pitch=limb.pitch*(1-seated)+roll
    limb.dy=ankle+(limb.dy-.075)*(1-seated)
    limb.dz=blend(limb.dz,.031,seated)
    limb.dx*=1-seated
    limb.toeOut*=1-seated
    outward=blend(outward,side*.13,seated)
  }
  // Solve in the knee plane, then rotate it back about the hip.
  const c=cos(outward),s=sin(outward)
  const dx=limb.dx*c-limb.dz*s
  const dz=limb.dz*c+limb.dx*s
  const y=hipHeight+leg.position.y-limb.dy
  const vertical=Math.hypot(y,dx)
  const thigh=.41, calf=.355
  const distance=Math.min(thigh+calf-.0004,Math.max(seated?.15:.18,Math.hypot(vertical,dz)))
  const hipAngle=Math.acos((distance**2+thigh**2-calf**2)/(2*distance*thigh))
  const knee=Math.acos((distance**2-thigh**2-calf**2)/(2*thigh*calf))
  const pitch=-Math.atan2(dz,vertical)-hipAngle
  const spread=(staticSpread??Math.atan2(dx,y))*(1-seated)+side*.123*fall
  leg.rotation.set(blend(pitch,side*.028,fall),outward,spread,outward?'YZX':'ZXY')
  shin.rotation.x=knee*(1-fall)
  if(staticSpread!==undefined || seated>.001 || fall>0){
    foot.rotation.set(limb.pitch-pitch-knee+.16*fall,limb.toeOut,-spread*(1-fall))
  }else{
    // Cancel both the leg swing and its lateral tilt before pitching the shoe.
    ankleRotation.multiplyQuaternions(leg.quaternion,shin.quaternion).invert()
    soleRotation.set(limb.pitch,limb.toeOut,limb.bank??0,'YXZ')
    foot.quaternion.setFromEuler(soleRotation).premultiply(ankleRotation)
  }
}

// Draw the heels back one at a time before pushing up from a casualty
// pose. Transform their floor contacts into the reclining pelvis frame.
function riseLegs(limbs,progress,body,pelvis,depth,shift,build){
  const angle=body.rotation.x
  for(const limb of limbs){
    const {side,leg}=limb
    const retract=side>0?smooth(progress,.12,.58):smooth(progress,.22,.68)
    const pitch=-1.35*(1-retract)
    const y=.075*cos(pitch)-.08*sin(pitch)-pelvis
    const z=blend(.39,side*.12,retract)-depth
    limb.dx=side*blend(.205,.165,retract)-leg.position.x-shift/build
    limb.dy=y*cos(angle)+z*sin(angle)
    limb.dz=z*cos(angle)-y*sin(angle)
    limb.pitch=pitch-angle
    limb.toeOut=blend(side*.4,side>0?.03:-.425,retract)
    stridePose(limb,0,0,0,undefined,side*(.08+.43*sin(PI*progress)))
  }
}

function gaitPose(limbs,style,cycle,stride,run,travel,shift,seated=0,fall=0,bend=0,crouch=0,stance=0,footing){
  // Keep the original stance for meals, kneeling and idle work. Skip
  // both footprint tracking and swing calculations for stationary crowds.
  if(stride<.001 && !stance && !footing){
    const rest=blend(.837-bend*.12-crouch,seatedHip,seated)
    for(const limb of limbs){
      const {leg,side}=limb
      leg.position.y=.014*bend+(limb.drop||0)
      leg.position.z=0
      limb.planted=false
      limb.offsetX=limb.offsetZ=limb.offsetTurn=0
      limb.dx=limb.pitch=0
      limb.dz=limb.stagger||0
      // A hip that has been let go bends its knee. The sole stays down.
      limb.dy=.075+.014*bend
      limb.toeOut=side*(.105+(limb.open||0))
      stridePose(limb,rest,seated,fall,side*(style.skirt?.012:.028)-shift/.84)
    }
    return rest
  }
  const gait=cycle/tau-.25
  // The hips rise over the standing leg until it is nearly straight. How far
  // they sink at the next heel is up to the length of the step.
  const walkHeight=.829-.004*cos(2*(cycle-PI/2-.18))
  const runHeight=.777-.041*cos(2*(cycle-PI/2-.93))
  const desired=blend(.837,blend(walkHeight,runHeight,run),stride)-bend*.12-crouch
  if(footing){
    footing.lateral=(travel.across??0)*stride
    // Backpedalling reverses the diagonal of the two tracks.
    const heading=footing.lateral*clamp(1+2.7*(travel.forward??1),-1,1)
    footing.heading=blend(footing.heading??0,heading,footing.fresh?1:1-Math.exp(-footing.dt*22))
    groundContacts(footing,style.build)
  }
  let ceiling=Infinity
  for(const limb of limbs){
    const phase=gait+(limb.side<0?.5:0)
    const limit=footPath(limb,phase,stride,run,travel,shift,style,bend,stance,footing)
    if(!footing) ceiling=Math.min(ceiling,limit)
  }
  if(footing){
    separateBoots(footing,style.build)
    for(const limb of limbs){
      ceiling=Math.min(ceiling,contactLimit(limb,style.build,shift,footing))
    }
    // A redirected dash can strand a trailing foot beyond the reach
    // of either leg. Recover that foot instead of plunging the torso.
    ceiling=Math.max(desired-.069,ceiling-.005*run)
  }
  const soft=footing?blend(blend(.007,.003,footing.rest),.019,run):.019
  const ease=Math.max(0,soft-Math.abs(desired-ceiling))
  const limited=Math.min(desired,ceiling)-ease*ease/(4*soft)
  let height=blend(desired,limited,Math.max(stance,smooth(stride,0,.32)))
  if(footing){
    // A boot passing through maximum reach should flex at the ankle
    // before it can tug the hips down. Filter only the reach correction
    // so running bounce and the response to cover retain their timing.
    const sink=desired-limited
    const follow=footing.fresh?1:1-Math.exp(-footing.dt*blend(34,19,run))
    footing.sink=blend(footing.sink??0,sink,follow)
    height=desired-footing.sink
  }
  height=blend(height,seatedHip,seated)
  // Open the knee planes as the feet cross or sink into cover.
  const crossed=footing?smooth(footing.feet[0].x-footing.feet[1].x,-.24,.1):0
  const turnout=footing ? .08+.12*Math.abs(footing.lateral)+.44*footing.duck+.25*crossed : 0
  const swivel=footing ? 1.06*footing.heading : 0
  for(const limb of limbs){
    if(footing) fitContact(limb,height,style.build,shift,footing)
    const open=footing?smooth(-limb.side*limb.dx,0,.23)*.31:0
    stridePose(limb,height,seated,fall,undefined,swivel+limb.side*(turnout+open))
  }
  return height
}

// The reach solver targets the centre of the grasp. Build the fingers
// around that point in forearm space. The two poses share every ring,
// so a changing grip only updates the cuff's morph weight.
function fingers(batch, skin, side, grip) {
  const color=new THREE.Color(skin).lerp(new THREE.Color(0xd59f86),.36)
  const hand=crowdHand()
  if(hand){
    const shape=grip ? hand.grasp : hand.rest
    const base=new THREE.Color(0xcc977c)
    const tint=new THREE.Color(color.r/base.r,color.g/base.g,color.b/base.b)
    const points=shape.map(point=>{
      const p=v(point.x*side,point.y,point.z)
      p.shade=.52+.48*smooth(-point.y,.242,.28)
      return p
    })
    // Keep the colour gradient and the indexed normal groups when folding
    // the hand into its sleeve. Mirroring also reverses the winding.
    for(let i=0;i<hand.index.length;i++){
      const corner=side>0 ? i : i+2-2*(i%3)
      const index=hand.index[corner]
      const p=points[index]
      const rgb=hand.colors[index]
      batch.corners.push(p)
      batch.positions.push(p.x,p.y,p.z)
      batch.colors.push(rgb.r*tint.r,rgb.g*tint.g,rgb.b*tint.b)
    }
    return
  }
  // Older hand packs have only the five first-person records.
  const flush=color.clone().lerp(new THREE.Color(0xbe5747),.16)
  const nail=color.clone().lerp(new THREE.Color(0xf4c5b9),.57)
  const palm=side*(.004+.021*grip)
  const roots=[]
  function join(upper,lower,tint,phalange=-1) {
    for(let k=0;k<upper.length;k++){
      const next=(k+1)%upper.length
      const dorsal=side*cos(tau*(k+.5)/upper.length)>.68
      const nailBed=dorsal&&phalange===8
      const shade=nailBed ? 1.07 : dorsal ? 1 : .88
      batch.triangle(upper[k],upper[next],lower[k],nailBed?nail:tint,shade)
      batch.triangle(upper[next],lower[next],lower[k],nailBed?nail:tint,shade)
    }
  }
  // A single palm perimeter splits at the three webs. Reuse the same
  // corners for smooth knuckles in both the relaxed and gripping poses.
  const spans=[.074,.081,.076,.062]
  const radii=[.0098,.0101,.0094,.0082]
  const lengths=[0,.13,.34,.44,.49,.64,.72,.79,.94,1,1.025]
  const widths=[1.14,1.05,.92,1,.94,.85,.91,.83,.76,.58,.26]
  const tones=[.83,1,1,.89,1.04,1,.89,1,1,1.04,1]
  const web=[0,.01,.01,.01,0,-.01,-.01,-.01]
  for(let digit=0;digit<4;digit++){
    const span=spans[digit],radius=radii[digit]
    const baseZ=.03-.02*digit
    const baseY=[-.333,-.336,-.333,-.326][digit]
    const curl=.16+.082*digit
    let x=palm+side*(.004-.0015*(digit-1)**2), y=baseY
    let previous
    for(let j=0;j<lengths.length;j++){
      const u=lengths[j]
      const angle=blend(curl*(.31+1.49*u),.26+2.97*u,grip)
      if(j){
        const distance=span*(u-lengths[j-1])
        x-=side*distance*sin(angle)
        y-=distance*cos(angle)
      }
      const z=baseZ*(1+.106*u*(1-grip))
      const ring=[]
      for(let k=0;k<8;k++){
        if(!j&&digit>0&&k>=1&&k<=3){
          ring.push(roots[digit-1][8-k])
          continue
        }
        const a=tau*k/8
        const r=radius*widths[j]
        const across=j?r*sin(a):web[k]
        const depth=j?r*cos(a):.014*cos(a)
        const corner=v(x+depth*cos(angle),y-side*depth*sin(angle),z+across)
        corner.shade=tones[j]
        ring.push(corner)
      }
      if(!j) roots.push(ring)
      else join(previous,ring,j===3||j===6||j>8?flush:color,j)
      previous=ring
    }
    for(let k=1;k<7;k++) batch.triangle(previous[0],previous[k],previous[k+1],flush)
  }
  let edge=[roots[3][6]]
  for(let i=3;i>=0;i--){
    if(i===3) edge.push(roots[i][7])
    edge.push(roots[i][0],roots[i][1])
  }
  edge.push(roots[0][2],roots[0][3])
  for(const root of roots) edge.push(root[4],root[5])
  for(const [y,width,depth,bend,shade] of [
    [-.318,.041,.018,.96,1],[-.297,.04,.021,.74,1],[-.276,.034,.019,.39,.97],
    [-.266,.031,.018,.16,.86],[-.254,.031,.019,0,.66],[-.23,.033,.022,0,.52]
  ]){
    const row=edge.map((_,k)=>{
      const a=tau*k/edge.length-PI/2
      const tendon=k%2===0?.0013:0
      const point=v(palm*bend+(depth+tendon*bend)*cos(a),y,width*sin(a))
      point.shade=shade*(1+(k%2?-.046:.044)*bend)
      return point
    })
    join(row,edge,color)
    edge=row
  }
  // Opposing thumb with a rounded pad and a narrower distal joint.
  batch.loft(color,[0,-.31,0],[
    [-.041+.027*grip,.003,.004,-side*.03,.047-.034*grip,flush],
    [-.037+.026*grip,.008,.009,-side*.031,.048-.032*grip],
    [-.026+.023*grip,.01,.011,-side*.032,.047-.026*grip],
    [-.017+.018*grip,.01,.011,-side*.03,.046-.018*grip,flush],
    [-.011+.016*grip,.012,.012,-side*.028,.044-.013*grip],
    [.006,.014,.016,-side*.018,.034],
    [.021,.017,.017,-side*.009,.025],[.035,.014,.015,0,.016]
  ],9)
}

// One continuous sleeve per arm. The existing two-point reach solver
// drives the shoulder and elbow bones independently in torso space.
function sleeveShape(material,style,side,cache,outfit) {
  const { coat, trim, guard, armed, role }=style,skin=style.ink??style.skin
  const loose=!guard&&!armed
  const striped=role==='sister'
  const piping=new THREE.Color(coat).multiplyScalar(.71)
  const sleeve=new Batch()
  // A straight cut on the uniform, a fuller curved underside on a
  // jeogori. The cloth below the elbow gathers into a narrow wrist.
  const width=loose?1.09:1
  const drop=loose?.027:.006
  const companion=role==='mentor'||role==='lee'
  const band=armed&&!guard&&!companion?0xcfc5ae:role==='clerk'&&side>0?0xe9e1cb:coat
  if(role==='mentor') sleeve.finish=finish.wool
  // The sewn sleeve ends at the wrist. Only the hand is left to add.
  if(!outfit) sleeve.loft(coat,[0,0,0],[
    [-.555,.046,.049],[-.528,.05,.054],[-.517,.054,.057,0,-.004],
    [-.507,.058,.062*width,0,-drop*.4,striped?brass:coat],
    [-.482,.06,.068*width,0,-drop*.7,striped?carmine:coat],
    [-.455,.061,.071*width,0,-drop*.9,striped?trim:coat],
    [-.42,.063,.074*width,0,-drop*1.05],[-.385,.064,.076*width,0,-drop*1.15],
    [-.355,.065,.077*width,0,-drop*1.15],[-.332,.066,.078*width,0,-drop*1.1],
    [-.314,.064,.076*width,0,-drop],[-.298,.066,.077*width,0,-drop],
    [-.282,.063,.073*width,0,-drop],[-.262,.065,.074*width,0,-drop*.9],
    [-.235,.065,.074*width,0,-drop*.8],[-.208,.066,.076*width,0,-drop*.7],
    [-.182,.067,.077*width,0,-drop*.6,band],
    [-.174,.069,.079*width,0,-drop*.55,band],[-.122,.071,.081*width,0,-drop*.4,band],
    [-.114,.071,.08*width,0,-drop*.35],
    [-.077,.071,.083,0,-.004],[-.04,.072,.086,-side*.003,-.005],
    [-.008,.071,.087,-side*.011,-.005],[.014,.064,.079,-side*.019,-.006],
    [.029,.054,.069,-side*.03,-.007],[.04,.041,.056,-side*.044,-.009],
    [.049,.025,.039,-side*.059,-.009],[.054,.012,.023,-side*.073,-.01]
  ],guard?14:16,null,0,'arm')
  const cuff=guard?trim:companion?new THREE.Color(coat).multiplyScalar(1.13):style.tunic?coat:ivory
  if(!outfit) sleeve.loft(cuff,[0,-.31,0],[
    [-.258,.036,.04],[-.257,.047,.05],[-.253,.048,.051],
    [-.226,.054,.058,0,0,piping],[-.223,.055,.059],[-.218,.054,.057]
  ],12)

  // Rest and grip use the same sculpt across uniforms. Join at the cuff
  // after indexing so that different dyes can use the same hand buffers.
  const hand=pattern(cache,['hand',side,skin].join(),()=>{
    const open=new Batch(),closed=new Batch()
    open.skinStart=0
    fingers(open,skin,side,0)
    fingers(closed,skin,side,1)
    for(let i=1;i<open.positions.length;i+=3) open.positions[i]-=ARM
    return {rest:open.geometry(material,'Sleeve'),grip:closed.geometry(material,'Cuff')}
  })
  sleeve.finish=finish.cotton
  if(companion&&!outfit) sleeve.loft(0xcbbd9f,[0,-.31,0],[[-.268,.037,.041],[-.267,.043,.046],[-.25,.045,.048]],12)
  if(role==='lee'||style.skirt||style.young) for(let i=0;i<sleeve.positions.length;i+=3){
    // Narrower shoulders under his close tunic, and for women and children.
    const slim=1-(style.young?.2:style.skirt?.14:.1)*smooth(-sleeve.positions[i+1],-.02,.06)
    sleeve.positions[i]*=slim
    sleeve.positions[i+2]*=slim
  }
  if(style.kit||style.wear) fieldWear(sleeve,style.kit?.wear??style.wear,'sleeve')
  // Follow the slope of the shoulder.
  for(let i=1;i<sleeve.positions.length;i+=3)
    sleeve.positions[i]-=.017*smooth(sleeve.positions[i],-.05,.05)
  const fabric=sleeve.geometry(material,'Sleeve')
  const firstFinger=fabric.attributes.position.count
  const geometry=outfit?hand.rest.clone():mergeGeometries([fabric,hand.rest])
  const panel=geometry.attributes.sewing
  if(side<0 && panel){
    for(let i=0;i<panel.count;i++){
      if(panel.getZ(i)===1) panel.setX(i,3-panel.getX(i))
    }
  }
  for(const name of ['position','normal']){
    const target=geometry.attributes[name].clone()
    target.array.set(hand.grip.attributes[name].array,firstFinger*3)
    if(name==='position'){
      for(let i=firstFinger;i<target.count;i++) target.setY(i,target.getY(i)-ARM)
    }
    geometry.morphAttributes[name]=[target]
  }

  const vertices=geometry.attributes.position
  const weights=new THREE.BufferAttribute(new Float32Array(vertices.count*2),2)
  for(let i=0;i<vertices.count;i++){
    const y=vertices.getY(i)
    const elbow=smooth(-y,.208,.404)
    // The inner shoulder seam stays on the jacket while the sleeve
    // head rolls with the arm. Blend out before the upper arm band.
    const seam=smooth(y-.36*side*vertices.getX(i),-.087,.044)
    weights.setXY(i,elbow,seam)
  }
  geometry.setAttribute('sleeveWeight',weights)
  geometry.boundingSphere=new THREE.Sphere(v(0,0,0),.76)
  return geometry
}

function dressArm(torso,material,style,side,cache,outfit){
  const {coat,skin,trim,skirt,guard,armed,role}=style
  const upper=new THREE.Object3D(),lower=new THREE.Object3D()
  if(outfit) upper.position.set(side*SHOULDER[0],SHOULDER[1],0)
  else upper.position.set(side*(skirt?.157:.173),.451,0)
  upper.name='Shoulder'
  lower.name='Cuff'
  torso.add(upper,lower)
  const striped=role==='sister'
  const key=['arm',side,coat,skin,guard||striped?trim:0,guard,armed,striped,style.tunic,role==='mentor',style.young,style.skirt,!!outfit].join()
  const geometry=pattern(cache,key,()=>sleeveShape(material,style,side,cache,outfit))
  const arm=attach(torso,material,'Sleeve',geometry)
  arm.position.copy(upper.position)
  // Both joints are in torso space. Pass just their local transforms,
  // avoiding a bone texture upload for each arm on every frame.
  const shoulder=new THREE.Matrix4(),forearm=new THREE.Matrix4()
  const pivot=new THREE.Matrix4().makeTranslation(0,ARM,0)
  const offset=new THREE.Vector3()
  function poseSleeve(){
    shoulder.makeRotationFromQuaternion(upper.quaternion)
    offset.subVectors(lower.position,upper.position)
    forearm.makeRotationFromQuaternion(lower.quaternion).setPosition(offset).multiply(pivot)
  }
  function bend(shader){
    shader.uniforms.shoulder={value:shoulder}
    shader.uniforms.forearm={value:forearm}
    shader.vertexShader=`
      uniform mat4 shoulder,forearm;
      attribute vec2 sleeveWeight;
    `+shader.vertexShader.replace('#include <skinbase_vertex>',`
      mat4 sleevePose=shoulder*(1.-sleeveWeight.x-sleeveWeight.y)
        +forearm*sleeveWeight.x+mat4(sleeveWeight.y);
    `).replace('#include <skinnormal_vertex>','objectNormal=mat3(sleevePose)*objectNormal;')
      .replace('#include <skinning_vertex>','transformed=(sleevePose*vec4(transformed,1.)).xyz;')
  }
  const cloth=material.onBeforeCompile
  material.onBeforeCompile=shader=>{
    cloth(shader)
    bend(shader)
  }
  arm.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking})
  arm.customDepthMaterial.onBeforeCompile=bend
  return {upper,lower,arm,poseSleeve}
}

// The elbows follow the two points on the animated prop. Both segments
// have the same length, so the elbow lies in the hand's bisector plane.
function reach(upper, lower, target, side, mix, direction, bend, rotation, flare=.64, elbowY=-1, elbowZ=elbowY>0?-.82:-.23) {
  direction.subVectors(target, upper.position)
  const distance = Math.min(ARM*1.9935, direction.length())
  direction.normalize()
  bend.set(side * flare, elbowY, elbowZ)
  bend.addScaledVector(direction, -bend.dot(direction)).normalize()
  bend.multiplyScalar(Math.sqrt(ARM ** 2 - distance ** 2 / 4))
  direction.multiplyScalar(distance / 2)
  rotation.setFromUnitVectors(downAxis, direction.add(bend).normalize())
  upper.quaternion.slerp(rotation, mix)
  direction.subVectors(target, upper.position).normalize().multiplyScalar(distance / 2)
  rotation.setFromUnitVectors(downAxis, direction.sub(bend).normalize())
  lower.quaternion.slerp(rotation, mix)
}

// The same three joints drive the distant silhouette. Both legs and
// shoes share one draw call, with a narrower cuff at the ankle.
function distantLegs(root,material,style){
  const geometry=new THREE.CylinderGeometry(.49,.41,1,7)
  const colors=new Float32Array(geometry.attributes.position.count*3).fill(1)
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3))
  const mesh=new THREE.InstancedMesh(geometry,material,6)
  mesh.name='Stride'
  mesh.castShadow=mesh.receiveShadow=true
  root.add(mesh)
  const thigh=new THREE.Matrix4().makeScale(.185,.46,.21).setPosition(0,-.205,0)
  const calf=new THREE.Matrix4().makeScale(.141,.4,.16).setPosition(0,-.17,0)
  const shoe=new THREE.Matrix4().makeScale(.114,.08,.252).setPosition(0,-.035,.046)
  const limbMatrix=new THREE.Matrix4(),box=new THREE.Matrix4()
  const color=new THREE.Color()
  const worn=color=>new THREE.Color(color).multiplyScalar(style.puttees?.6:1)
  const colorsByPart=[worn(style.bottom),style.role==='man'?ivory:worn(style.puttees??style.bottom),style.puttees?0x3d2f27:ink]
  for(let i=0;i<6;i++) mesh.setColorAt(i,color.set(colorsByPart[i%3]))
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.boundingSphere=new THREE.Sphere(v(0,-.37,0),1.1)
  const dispose=root.userData.dispose
  root.userData.dispose=()=>{
    mesh.dispose()
    dispose()
  }
  return (limbs,hip,shift,down)=>{
    mesh.rotation.x=-down*PI*.5
    mesh.position.set(shift,hip*cos(mesh.rotation.x)+down*.16,hip*sin(mesh.rotation.x))
    let index=0
    for(const {leg,shin,foot} of limbs){
      leg.updateMatrix()
      shin.updateMatrix()
      foot.updateMatrix()
      limbMatrix.copy(leg.matrix)
      mesh.setMatrixAt(index++,box.multiplyMatrices(limbMatrix,thigh))
      limbMatrix.multiply(shin.matrix)
      mesh.setMatrixAt(index++,box.multiplyMatrices(limbMatrix,calf))
      limbMatrix.multiply(foot.matrix)
      mesh.setMatrixAt(index++,box.multiplyMatrices(limbMatrix,shoe))
    }
    mesh.instanceMatrix.needsUpdate=true
  }
}

function pairOfArms(root,chest,geometry,material){
  const mesh=new THREE.InstancedMesh(geometry,material,2)
  mesh.name='Arms'
  mesh.castShadow=mesh.receiveShadow=true
  // White, so that it shares the program of the legs.
  for(let i=0;i<2;i++) mesh.setColorAt(i,new THREE.Color(1,1,1))
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.boundingSphere=new THREE.Sphere(v(0,1.2,.1),1)
  chest.add(mesh)
  const dispose=root.userData.dispose
  root.userData.dispose=()=>{
    mesh.dispose()
    dispose()
  }
  return mesh
}

// The close cloth is darkened by its weave and baked folds. Match that
// average on the plain distant panels so the swap keeps each man's tone.
function distantDyes({coat,tunic,kit,role}){
  const companion=role==='mentor'||role==='lee'
  const tone=new THREE.Color(coat).multiplyScalar(tunic||kit?.7:1)
  return {coat:tone,band:companion?tone:0xb5ab95}
}

// Keep the same silhouette and dyes as the close rig. The face, headwear
// and fastenings all belong to the chest batch at street distance.
function distantBody(style){
  const {coat}=distantDyes(style)
  const {role,bottom,skin,hair,skirt,guard,hat,trim}=style
  const body=new Batch()
  body.loft(coat,[0,0,0],[
    [skirt?1.04:.705,.245,.174],[skirt?1.1:.945,.195,.143],
    [1.24,.222,.155],[1.31,.212,.125],[1.36,.083,.078]
  ],10)
  if(skirt){
    body.loft(bottom,[0,0,0],[[.084,.33,.292],[.43,.316,.26],[1.08,.213,.168]],16,null,.11)
    body.box(trim,.04,1.16,.163,.16,.043,.031)
    body.line(trim,[.069,1.16,.166],[.048,.919,.21],.019,.016,4)
  }else if(!guard && !style.tunic){
    body.loft(trim,[0,0,0],[[.927,.21,.159],[.979,.208,.156]],10)
  }
  if(!guard && !style.tunic){
    body.line(ivory,[-.08,1.338,.083],[.148,1.162,.117],.024,.013,5)
    body.line(ivory,[.08,1.338,.083],[0,1.26,.159],.024,.014,5)
  }
  body.loft(skin,[0,0,0],[
    [1.335,.059,.066],[1.406,.062,.085,0,.043],
    [1.5,.096,.12,0,.018],[1.596,.094,.111]
  ],9)
  body.loft(guard?coat:hair,[0,0,0],[
    [1.476,.094,.086,0,-.043],[1.566,.105,.128],
    [1.623,.098,.116],[1.669,.054,.068]
  ],9)
  for(const side of [-1,1]) body.box(0x533a32,.035*side,1.52,.124,.038,.014,.013)
  if(style.cap && !style.wrap){
    const crown=new THREE.Color(style.capDye).multiplyScalar(.8),work=style.cap==='work'
    body.loft(crown,[0,.004,.004],work?[[1.578,.1,.125],[1.594,.103,.127],[1.606,.123,.15],[1.632,.124,.149,.006],[1.655,.09,.108,.008],[1.662,.03,.036,.008]]:
      [[1.584,.1,.125],[1.603,.103,.127],[1.622,.111,.138],[1.641,.09,.113],[1.648,.03,.04]],12)
    body.oval(work?crown.clone().multiplyScalar(.7):0x2a221e,0,1.592,.137,.08,.007,.045,8)
  }
  if(style.tunic){
    body.loft(0x4c3222,[0,0,0],style.role==='mentor'?[[.9,.21,.15],[.901,.21,.15]]:[[.921,.206,.152],[.962,.204,.151]],10)
    body.loft(0x7b6a4c,[-.205,.86,.02],[[-.08,.04,.09],[.06,.045,.095]],6)
    body.line(0x6a4d33,[-.17,.95,.125],[.12,1.31,.09],.017,.017,4)
    body.line(0x6a4d33,[-.17,.95,-.12],[.12,1.31,-.1],.017,.017,4)
  }
  if(guard && (style.armed || role==='clerk')){
    body.loft(coat,[0,0,0],[[1.58,.117,.134],[1.673,.127,.138]],10)
    body.box(trim,0,1.599,.117,.21,.036,.064)
    body.box(0x332622,0,1.575,.16,.19,.021,.085)
  }else if(hat){
    body.loft(0xb68c53,[0,0,0],[
      [1.572,.274,.277,0,0,0x805335],[1.585,.274,.277],[1.658,.154,.16],[1.736,.04,.04]
    ],14)
  }else if(skirt){
    body.oval(hair,0,1.5,-.121,.066,.061,.052,6)
  }else if(role==='man'||role==='child'){
    body.loft(ivory,[0,0,0],[[1.58,.11,.135],[1.617,.109,.13]],10)
    body.oval(hair,0,1.68,-.028,.042,.042,.043,6)
  }
  return body
}

// People past the reach of a close look, on the same rig as everybody else.
export function distantActor(role,seed,activity,grain,stain,dampness){
  return figures?actor(role,seed,activity,grain,stain,dampness,farCache,true):silhouette(role,seed,activity)
}
export function silhouette(role,seed,activity){
  const {root,material,variant}=rig(role)
  const style=wardrobe(role,seed,activity)
  if(activity==='elder') aged(style)
  const {height,build,skin,phase}=style
  const {coat,band}=distantDyes(style)
  root.userData.strideProfile=gaitProfile(style)
  const joined=variant()
  const poseLegs=distantLegs(root,joined,style)
  root.scale.set(height*build,height,height)
  const chest=distantBody(style).mesh(root,material,'Silhouette')
  let rifle
  if(style.armed){
    // View samples the face 132 mm above the neck joint, at eye level.
    const head=root.userData.head=new THREE.Object3D()
    head.position.set(0,1.52-.132,.006)
    chest.add(head)
    const stock=new Batch()
    stock.box(0x603a24,0,-.03,.45,.055,.074,.96)
    stock.box(0x302e29,0,0,.73,.039,.036,1.08)
    if(style.guard) stock.box(0x8b9092,0,-.02,1.45,.012,.028,.38)
    rifle=stock.mesh(chest,material,'Rifle')
    const tip=root.userData.tip=new THREE.Object3D()
    tip.position.z=1.27
    tip.rotation.y=PI
    rifle.add(tip)
  }
  const {basket,dishes,hoe}=workTools(style,seed,activity,chest,material,true)
  const tool=basket||dishes||hoe
  const direction=v(0,0,0),upright=new THREE.Quaternion()
  // Only a clerk's sleeves differ, by his armband. Everybody else draws both
  // arms at once, which in a full street is a hundred draws.
  const paired=role!=='clerk'
  let arms
  const limbs=[-1,1].map(side=>{
    const arm=new Batch()
    arm.loft(coat,[0,0,0],[
      [-.557,.052,.054,0,0,style.tunic?coat:ivory],[-.518,.059,.066],[-.288,.069,.077,0,-.03],
      [-.204,.073,.082],[-.1,.078,.083,0,0,style.armed&&!style.guard?band:role==='clerk'&&side>0?0xe9e1cb:coat],
      [-.054,.073,.082],paired?[.041,.036,.05]:[.041,.05,.058,-side*.028]
    ],7)
    arm.oval(skin,0,-.591,0,.038,.072,.044,6)
    const sleeve=paired?new THREE.Object3D():arm.mesh(chest,material,'Arm',side*.181,1.28,0)
    if(paired){
      sleeve.position.set(side*.181,1.28,0)
      chest.add(sleeve)
      arms??=pairOfArms(root,chest,arm.geometry(joined,'Arms'),joined)
    }
    const leg=new THREE.Object3D(),shin=new THREE.Object3D(),foot=new THREE.Object3D()
    leg.position.x=side*.089
    shin.position.y=-.41
    foot.position.y=-.355
    return {side,sleeve,leg,shin,foot}
  })
  let standingHeight,previousTime
  const motion=bodyMotion(phase)
  root.userData.flagHand=limbs[1].sleeve
  root.userData.back=chest
  root.userData.distant=true
  root.userData.pose=({time,pace,gait,walk=0,down=0,wave=0,aim=0,riflePitch=0,rifleYaw=0,fire=0,working=false,carryingFlag=false,lookYaw=0,call=0,speaking=false,fear=0,duck=0})=>{
    const cycle=pace??(time*7.6+phase)
    const step=sin(cycle)*walk*(1-down)
    const idle=sin(time*1.09+phase)*(1-walk)*(1-down)
    const stride=THREE.MathUtils.clamp(walk,0,1)*(1-down)
    const run=(gait?.run??0)*stride
    const dt=time-(previousTime??time)
    const breath=advanceBody(motion,gait,time,clamp(dt,0,.18),
      previousTime===undefined || dt>.18 || dt<0,stride,run,fear)*(1-down)
    previousTime=time
    const shift=(.032-.02*run)*stride*sin(cycle-1.53)+.012*idle
    const ground=stanceFloor(root,gait)
    const seated=gait?.sit||0
    let hip=blend(.837-.37*duck,seatedHip,seated)+ground
    // The distant chest can keep breathing over two fixed feet. Avoid
    // recomputing the six matrices or uploading them every idle frame.
    const stationary=stride<.001 && down===0
    if(!stationary || standingHeight!==hip){
      const weight=stationary?0:shift
      hip=gaitPose(limbs,style,cycle,stride,run,gait,weight*build,seated,down,0,.37*duck)+ground
      poseLegs(limbs,hip,weight,down)
    }
    standingHeight=stationary?hip:undefined
    const reach=Number(working)*(.5+.5*sin(time*2.2+phase))
    chest.rotation.x=-down*PI*.5+.066*reach+.078*fear+.129*run+.57*duck+.14*motion.drive
    chest.rotation.y=(.074+.067*run)*step+.12*idle+.26*lookYaw+.39*motion.lead
    chest.rotation.z=(gait?.bank||0)*stride-.22*motion.bank
    chest.position.set(shift,down*.16+(hip-.837)*(1-down)+.007*breath,-.84*sin(chest.rotation.x)*(1-down))
    if(rifle){
      const raise=fire?1:aim
      const kick=fire*(1-smooth(fire,.72,1))
      rifle.position.set(-.102,1.17+.205*raise,.04-kick*.07)
      upright.setFromEuler(rifle.rotation.set(.46*(1-raise)-riflePitch-.094*kick,.6*(1-raise)+rifleYaw,0,'YXZ'))
      rifle.quaternion.copy(chest.quaternion).invert().multiply(upright)
    }
    if(tool){
      tool.visible=!down
      const motion=time*(2+.32*sin(phase))+phase+.42*sin(time*.78)
      const lift=working?.5+.5*sin(motion):0
      if(hoe){
        const stroke=smooth(lift,0,.84)
        chest.rotation.x+=working?.14+.24*stroke:0
        chest.position.z=-.84*sin(chest.rotation.x)
        tool.position.set(.05,working?.87+.33*(1-stroke):1.06,.35+.07*Number(working))
        tool.rotation.set(-.06,0,-.56+.052*stroke,'ZXY')
        upright.copy(chest.quaternion).invert()
        tool.position.sub(chest.position).applyQuaternion(upright)
        tool.quaternion.premultiply(upright)
      }else{
        tool.position.set(0,dishes?1.12+.14*lift:1+.045*lift,.35+.065*lift)
        tool.rotation.x=-chest.rotation.x
      }
    }
    for(const {side,sleeve} of limbs){
      if(rifle){
        direction.set(0,-.056,side>0?.61:.29).applyQuaternion(rifle.quaternion)
        direction.add(rifle.position).sub(sleeve.position)
        sleeve.scale.y=direction.length()/.59
        sleeve.quaternion.setFromUnitVectors(downAxis,direction.normalize())
        continue
      }
      if(tool?.visible){
        if(hoe) direction.set(0,side>0?.147:-.16,0)
        else direction.set(side*(basket?.222:.11),dishes?-.08:-.018,0)
        direction.applyQuaternion(tool.quaternion).add(tool.position).sub(sleeve.position)
        sleeve.scale.y=direction.length()/.585
        sleeve.quaternion.setFromUnitVectors(downAxis,direction.normalize())
        continue
      }
      sleeve.scale.y=1
      sleeve.rotation.set(sin(cycle-.22)*walk*side*.36-.19-wave*2.21-aim-.5*Number(working),0,side*.075)
      sleeve.rotation.x+=.068*breath-.52*reach-.36*fear
      if(side>0) sleeve.rotation.x-=call*2.01+Number(speaking)*(.73+.31*sin(time*4+phase))
      if(carryingFlag && side>0) sleeve.rotation.set(-1.43-wave*.94,0,.26)
    }
    if(arms){
      limbs.forEach(({sleeve},i)=>{
        sleeve.updateMatrix()
        arms.setMatrixAt(i,sleeve.matrix)
      })
      arms.instanceMatrix.needsUpdate=true
    }
  }
  return root
}

// A hand-thrown foot and rolled lip for the close-up.
function breakfastBowl(){
  const bowl=new Batch()
  bowl.loft(0xf5f4eb,[0,0,0],[
    [-.074,.041,.041,0,0,0xb2a38d],[-.073,.043,.043],
    [-.065,.044,.044,0,0,0xbfb69e],[-.062,.049,.049],
    [-.056,.057,.057],[-.048,.064,.064],[-.036,.071,.071],
    [-.026,.076,.076],[-.019,.078,.078],
    [-.0175,.0785,.0785],[-.015,.079,.079],
    [-.011,.08,.08],[-.005,.0805,.0805,0,0,0xf5f2dc],
    [-.002,.081,.081],[.001,.0808,.0808],[.0025,.079,.079],
    [.0028,.078,.078],[.001,.076,.076],[-.007,.074,.074],
    [-.02,.069,.069]
  ],48)
  return bowl
}

// The grain layer follows the same irregular surface as the sticky rice
// beneath. Use indexed rings so each grain needs 17 vertices in the bowl.
function cookedRice(spoonful){
  const rng=random(spoonful?841:365)
  const width=spoonful ? .021 : .074
  const depth=spoonful ? .0155 : .074
  const positions=[],colors=[],indices=[]
  const color=new THREE.Color()
  function point(x,y,z,shade){
    positions.push(x,y,z)
    colors.push(color.r*shade,color.g*shade,color.b*shade)
    return positions.length/3-1
  }

  function height(x,z){
    const r2=(x/width)**2+(z/depth)**2
    const clumps=.0036*cos(137*x+sin(z*92))*sin(102*z-.6)+.0018*cos(229*z+131*x)
    const crown=spoonful ? .011 : .026-.092*x
    return (spoonful ? -.0013 : -.006)+(1-r2)*(crown+clumps)+.0007*sin(307*x+208*z)
  }
  color.set(0xc7ab82)
  const rings=spoonful?5:17, sides=spoonful?18:44
  point(0,height(0,0),0,1)
  // Sink the outer edge into the vessel so the food meets the porcelain
  // or brass even from a grazing view during the lift.
  for(let ring=1;ring<=rings+1;ring++){
    const start=positions.length/3
    const edge=ring>rings
    const radius=edge ? (spoonful ? .9 : 1) : ring/rings
    for(let i=0;i<sides;i++){
      const a=tau*i/sides
      const x=width*sin(a)*radius,z=depth*cos(a)*radius
      const y=edge ? (spoonful ? -.0035 : -.012) : height(x,z)
      point(x,y,z,edge ? .7 : .7+.32*rng())
      const j=start+i,k=start+(i+1)%sides
      if(ring===1) indices.push(0,j,k)
      else indices.push(j-sides,j,k,k,k-sides,j-sides)
    }
  }

  const count=spoonful?140:1210
  const sections=spoonful?7:5
  const margin=spoonful ? .001 : .002
  for(let i=0;i<count;i++){
    const radius=(i/count)**(spoonful ? .42 : .5)
    const a=i*2.4+.018*(rng()-.5)
    const x=(width-margin)*radius*sin(a)+.0026*(rng()-.5)
    const z=(depth-margin)*radius*cos(a)+.0026*(rng()-.5)
    const y=height(x,z)+.0006+.0012*(rng()-.5)
    const yaw=3.5*rng()+1.4*sin(x*200+z*150)
    const dx=cos(yaw),dz=sin(yaw)
    const length=.00295+.0013*rng(), thickness=.00132+.00055*rng()
    const bend=.0007*rng()
    const shade=.86+.26*rng()
    // Barley and small patches of crust amongst the sticky rice.
    const toast=sin(128*x+87*z)*cos(214*z-81*x)+.4*rng()
    const kernel=rng()
    const pearly=kernel<.064 ? 0xc89560 : kernel<.33 ? 0xffe5b9 : 0xfffcf2
    color.set(toast>1.05 ? 0xb97735 : toast>.87 ? 0xe7b269 : pearly)
    function grainPoint(u,h,w){
      const across=w+bend*u*u
      const px=x+length*u*dx-across*dz,pz=z+length*u*dz+across*dx
      let py=.56*y+.44*height(px,pz)+h+.00023*u
      // At the edge of the spoon, follow the curve of the metal.
      if(spoonful) py=Math.max(py,.005*((px/.026)**2+(pz/.02)**2)-.004)
      return point(px,py,pz,shade*(.74+.49*h/thickness)*(1-.14*u*u))
    }
    const begin=grainPoint(-1,0,0)
    for(const u of [-.74,0,.76]){
      const size=thickness*(1-.53*u*u)
      for(let j=0;j<sections;j++){
        const t=tau*j/sections
        grainPoint(u,size*.84*cos(t),size*sin(t))
      }
    }
    const end=grainPoint(1,0,0)
    for(let j=0;j<sections;j++){
      const left=begin+1+j,next=begin+1+(j+1)%sections
      indices.push(begin,next,left,end,left+2*sections,next+2*sections)
      for(let k=0;k<2;k++){
        const a=left+k*sections,b=next+k*sections
        indices.push(a,b,a+sections,b,b+sections,a+sections)
      }
    }
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  if(!spoonful){
    // The spoon leaves a shallow hollow on the near side of the mound.
    const settled=geometry.attributes.position.clone()
    for(let i=0;i<settled.count;i++){
      const distance=Math.hypot((settled.getX(i)-.025)*.85,settled.getZ(i)-.009)
      settled.setY(i,settled.getY(i)-.016*(1-smooth(distance,.006,.034)))
    }
    geometry.morphAttributes.position=[settled]
  }
  return geometry
}

function riceBowl(detailed=false, empty=false){
  if(detailed) return breakfastBowl()
  const bowl=new Batch()
  bowl.loft(0xe1d0b0,[0,0,0],[
    [-.074,.043,.043],[-.065,.044,.044],[-.061,.051,.051],
    [-.048,.064,.064],[-.016,.079,.079,0,0,0x354961],
    [-.012,.08,.08],[-.006,.081,.081],[0,.081,.081,0,0,0xf6ebd6],
    [.003,.078,.078],[0,.075,.075],[-.024,.068,.068],
    [-.049,.051,.051],[-.056,.032,.032]
  ],24)
  if(empty) return bowl
  return fillRice(bowl)
}

function fillRice(bowl){
  bowl.oval(0xf2dec2,0,-.008,0,.073,.02,.073,20)
  const grains=30
  const tilt=new THREE.Quaternion()
  for(let i=0;i<grains;i++){
    const r=Math.sqrt(i/grains)*.071
    const angle=i*2.4+.031*sin(i*.73)
    const x=r*sin(angle),z=r*cos(angle)
    // Elongated grains settle in small clumps. Break up the dome and
    // let some grains lean into the mound instead of resting flat.
    const mound=.0024*cos(x*112)*sin(z*139)+.0014*sin(195*(x+z))
    const y=.014-.014*i/grains+.0014*sin(i*11)+mound
    const w=.007
    tilt.setFromEuler(new THREE.Euler(.31*sin(i*7),3*sin(i*1.61),.46*cos(i*3.15)))
    const shade=i%11===0?0xe5cbab:i%4?0xfff7df:0xf2e3c8
    bowl.loft(shade,[x,y,z],[
      [-.0018,w*.66,.0011],[0,w,.0017],[.0013,w*.78,.0013],[.00165,w*.32,.0006]
    ],6,tilt)
  }
  return bowl
}

// A flared split-cane basket. Alternate which strips pass over the
// uprights, then bind the lip over the ends of the weave.
function marketBasket(parent,material,phase){
  const basket=new Batch()
  const cane=0xbc8a52
  let previous
  for(let row=0;row<=12;row++){
    const ring=[]
    const t=row/12
    for(let i=0;i<48;i++){
      const angle=tau*i/48
      const radius=.135+.068*t+.012*sin(t*PI)+(i%2?.002:-.002)*(row%2?1:-1)
      ring.push(v(radius*sin(angle),-.152+.145*t,.76*radius*cos(angle)))
    }
    if(previous) for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length
      const shade=.82+.12*sin(5*i+phase)+.18*((i+row)%2)
      const tint=row%5===1?0x8f5830:cane
      basket.triangle(previous[i],previous[j],ring[i],tint,shade)
      basket.triangle(previous[j],ring[j],ring[i],tint,shade*.89)
    }
    previous=ring
  }
  basket.loft(0x81522e,[0,0,0],[[-.16,.129,.097],[-.15,.141,.108],[-.143,.14,.106]],24)
  basket.loft(cane,[0,0,0],[
    [-.015,.204,.155,0,0,0x794926],[-.01,.211,.16],
    [.001,.212,.161,0,0,0xdeae6a],[.008,.204,.155,0,0,0x755033],
    [.006,.191,.144],[-.038,.176,.134]
  ],32)
  // Packed fruit, with the upper layer resting in the gaps below.
  const fruitStart=basket.corners.length
  for(let i=0;i<10;i++){
    const angle=i*PI/4+phase
    const x=i<8?.136*cos(angle):i===8?-.048:.048
    const z=i<8?.093*sin(angle):.014*cos(angle)
    const y=i<8?-.012+.009*cos(i*5):.028
    const color=[0xb94f24,0xdf9437,0xd3712d,0xc49143][i%4]
    const tilt=new THREE.Quaternion().setFromAxisAngle(up,angle)
    tilt.multiply(new THREE.Quaternion().setFromAxisAngle(v(1,0,0),.4*cos(i+phase)))
    basket.loft(color,[x,y,z],[
      [-.04,.022,.022],[-.026,.041,.037],[.004,.048,.043],
      [.025,.044,.039],[.039,.026,.023],[.036,.011,.01]
    ],10,tilt)
    basket.loft(0x61602a,[x,y,z],[
      [.037,.026,.023],[.042,.014,.015,0,0,cedar],[.043,.004,.004],[.055,.003,.003,.004]
    ],8,tilt,.38)
  }
  const mesh=basket.mesh(parent,material,'Basket')
  // Keep the weave on the split cane alone.
  mesh.geometry.attributes.uv.array.fill(.5,fruitStart*2)
  return mesh
}

// Long wooden haft, dark iron socket and the worn edge of a field hoe.
// Local Y runs along the shaft, with the grip centred at the origin.
function fieldHoe(){
  const hoe=new Batch()
  hoe.loft(0xa16a3c,[0,0,0],[
    [-.91,.022,.022],[-.83,.021,.021],[-.29,.018,.018,0,0,0xbb8751],
    [.25,.017,.017],[.29,.02,.02,0,0,0x78502e],[.298,.017,.017]
  ],10)
  const iron=0x413d39
  hoe.loft(iron,[0,0,0],[
    [-.925,.029,.029],[-.913,.034,.034],[-.861,.031,.031],
    [-.855,.024,.024],[-.828,.024,.024]
  ])
  const turn=new THREE.Quaternion().setFromAxisAngle(v(1,0,0),-PI/2)
  hoe.loft(iron,[0,-.89,0],[
    [0,.026,.024],[.071,.023,.015,0,-.02],[.114,.054,.011,0,-.055],
    [.167,.07,.009,0,-.1,0x968b77],[.18,.07,.003,0,-.11]
  ],8,turn)
  return hoe
}

// Nest two matching bowls under the open one, exposing just their lips.
function marketDishes(parent,material){
  const dishes=new Batch()
  const profile=[[-.163,.058,.058],[-.152,.059,.059],[-.14,.078,.078],[-.119,.096,.096]]
  for(const y of [-.07,-.035,0]){
    profile.push([y-.032,.104,.104],[y-.022,.11,.11,0,0,0x354961],
      [y-.016,.112,.112],[y-.005,.114,.114,0,0,0xf6ebd6],
      [y,.113,.113,0,0,0xac916a],[y+.002,.106,.106])
  }
  profile.push([-.018,.105,.105],[-.046,.091,.091],[-.069,.066,.066],[-.076,.045,.045])
  dishes.loft(0xe1d0b0,[0,0,0],profile,24)
  const mesh=dishes.mesh(parent,material,'Dishes')
  mesh.geometry.attributes.uv.array.fill(.5)
  return mesh
}

function workTools(style,seed,activity,parent,material,distant=false){
  const {role,phase}=style
  // Father tends the fence, Mother and the stationer serve without market props.
  if(activity==='tend' && (role==='man'||role==='woman')){
    return {hoe:fieldHoe().mesh(parent,material,'Field hoe')}
  }
  if(activity==='serve' && role==='woman' && seed!==191){
    return {dishes:marketDishes(parent,material)}
  }
  if(activity!=='basket') return {}
  if(!distant) return {basket:marketBasket(parent,material,phase)}
  const load=new Batch()
  load.loft(0xab773a,[0,0,0],[
    [-.16,.14,.1],[-.025,.218,.16,0,0,0x794721],[0,.227,.17],
    [.01,.206,.15,0,0,0x977033],[.054,.123,.105]
  ],10)
  return {basket:load.mesh(parent,material,'Basket')}
}

// On his left hip, from two short slings, and a map case on the other.
function sabre(){
  const b=new Batch()
  const top=[.197,.075,.03],end=[.245,-.63,-.3]
  const at=t=>top.map((v,i)=>v+(end[i]-v)*t)
  b.line(0x2e2a26,at(0),at(.96),.017,.013,8)
  b.line(0xb0a67c,at(.94),at(1),.016,.009,8)
  for(const t of [.05,.33]){
    b.line(0xb0a67c,at(t),at(t+.03),.02,.02,8)
    b.line(leather,at(t+.015),[.17,.1,.03-.12*t],.006,.006,5)
  }
  const grip=t=>top.map((v,i)=>v-(end[i]-v)*t)
  b.line(0xb0a67c,grip(0),grip(.02),.031,.031,10)
  b.line(0x5b4634,grip(.02),grip(.25),.014,.016,8)
  b.line(0xb0a67c,grip(.25),grip(.28),.019,.014,8)
  b.box(0x5f4a33,-.196,-.02,-.02,.05,.15,.19)
  b.box(0x4b3a29,-.224,.01,-.02,.012,.1,.192)
  return b
}

// Third-person field rifle. Measure the handholds from the receiver,
// with +Z toward the buttplate and the bore running along -Z.
const buttZ=.303
function rifleShape(material,blade){
  const stock=new Batch()
  const along=new THREE.Quaternion().setFromAxisAngle(v(1,0,0),-PI/2)
  const steel=0x353839, edge=0x585958, walnut=0x703e27
  stock.loft(walnut,[0,0,0],[
    [-buttZ,.022,.065,0,-.074,steel],[-.294,.023,.066,0,-.074],
    [-.154,.022,.05,0,-.053],[-.112,.02,.038,0,-.042],
    [-.072,.019,.024,0,-.04],[-.027,.021,.022,0,-.031],
    [.024,.026,.024,0,-.025],[.177,.028,.025,0,-.024],
    [.211,.026,.031,0,-.015],[.417,.022,.027,0,-.012],
    [.551,.02,.021,0,-.008],[.661,.017,.018,0,-.007]
  ],10,along)
  for(const [z,w,h] of [[.209,.028,.033],[.426,.024,.029],[.655,.02,.024]]){
    stock.loft(steel,[0,-.012,0],[[z,w,h],[z+.015,w,h],[z+.017,w-.001,h-.001]],10,along)
  }
  stock.line(steel,[0,0,-.16],[0,0,-.803],.016,.011,10)
  stock.line(0x16181a,[0,0,-.803],[0,0,-.804],.008,.008,10)
  stock.box(steel,0,.025,-.756,.009,.032,.019)
  stock.box(steel,0,.024,-.239,.028,.018,.079)
  stock.box(edge,0,.037,-.207,.03,.009,.009)
  stock.loft(steel,[0,-.007,0],[
    [-.009,.021,.019],[-.004,.026,.024],[.171,.026,.024],[.184,.022,.022],[.194,.019,.018]
  ],8,along)
  stock.box(0x18191a,0,.015,-.102,.034,.004,.105)
  stock.box(steel,0,-.048,-.12,.046,.013,.097)
  // Trigger guard and the dark seam of the handguard.
  stock.box(steel,0,-.067,-.027,.013,.006,.065)
  for(const z of [-.059,.005]) stock.box(steel,0,-.056,z,.013,.025,.006)
  stock.box(edge,0,-.055,-.029,.006,.016,.007)
  for(const side of [-1,1]){
    stock.line(0x41281c,[side*.024,-.005,-.224],[side*.019,-.005,-.539],.0018)
    stock.line(edge,[side*.022,.015,-.004],[side*.022,.015,-.189],.002)
  }
  const action=new Batch()
  action.line(edge,[0,0,.025],[0,0,-.125],.013)
  action.line(steel,[0,0,0],[.066,-.024,0],.007)
  action.oval(edge,.066,-.024,0,.014,.014,.014)
  const clip=new Batch()
  for(let i=0;i<5;i++){
    const y=.012*i
    clip.line(0xcd994e,[0,y,.031],[0,y,-.018],.0057)
    clip.line(0xa46039,[0,y,-.018],[0,y,-.033],.0045,.0006)
  }
  clip.box(edge,0,.024,.032,.014,.059,.005)
  if(blade){
    // Fifteen inches of it, hooked under the muzzle ring.
    stock.box(0x3c2f27,0,-.034,-.715,.024,.03,.105)
    stock.box(steel,0,-.022,-.772,.013,.062,.009)
    stock.line(steel,[0,-.05,-.772],[0,-.062,-.79],.005,.004,6)
    stock.box(0x9aa0a2,0,-.036,-.95,.0055,.024,.35)
    stock.line(0xb4b9ba,[0,-.036,-1.12],[0,-.032,-1.18],.011,.001,4)
  }
  const lacquer=stock.geometry(material,'Lacquer')
  // Subtle grain on warm lacquer and cooler reflected light on dark
  // surfaces. Bake the finish into the existing vertex colors.
  const {position,color,normal}=lacquer.attributes
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const ray=.5+.5*normal.getY(i)
    const grain=.075*sin(563*y+38*z+sin(x*280))
    if(color.getX(i)>color.getZ(i)*1.25){
      const shade=.86+.18*ray+grain
      color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade)
    }else{
      const light=.036*ray**4
      color.setXYZ(i,color.getX(i)+light*.8,color.getY(i)+light*.91,color.getZ(i)+light)
    }
  }
  return {lacquer,bolt:action.geometry(material,'Bolt'),rounds:clip.geometry(material,'Cartridges')}
}

function fieldRifle(torso,material,cache,blade){
  const shape=pattern(cache,blade?'rifle, bayonet':'rifle',()=>rifleShape(material,blade))
  const prop=attach(torso,material,'Lacquer',shape.lacquer)
  prop.rotation.order='YXZ'
  const tip=new THREE.Object3D()
  tip.name='Tip'
  tip.position.z=-.804
  prop.add(tip)

  const bolt=attach(prop,material,'Bolt',shape.bolt)
  const rounds=attach(prop,material,'Cartridges',shape.rounds)
  return {prop,tip,bolt,rounds}
}

// Pivot about the planted feet when the fighter has a wall at his back.
// Sample the swept path of the torso once, when the fall starts.
function fallTurn(root,field,side,height){
  if(!field) return 0
  const {x,z}=root.position
  const d=-z
  const size=height*root.scale.y
  const sign=side>0?1:-1
  let best=0,space=0
  for(let i=0;i<=14;i++){
    const turn=sign*(i%2?1:-1)*Math.ceil(i/2)*PI/12
    const yaw=root.rotation.y+turn
    const dx=-sin(yaw),dd=cos(yaw)
    const room=field.ray(x,d,.15,dx,dd,0,1.59*size,.33)
    // A rolling shoulder can carry the head sideways beyond the hip line.
    if(room>=1.59*size && field.open(x+dx*1.32*size,d+dd*1.32*size,.48*size)) return turn
    if(room>space){
      space=room
      best=turn
    }
  }
  return best
}

// Capture once, before the view drops aim, cancels a reload or eases out
// of a run. Work in the fighter's original facing, in unscaled rig metres.
// Every channel runs off Battle's down clock, even across skipped frames.
function combatFall({root,body,torso,head,limbs,prop,rounds,style,impact,gait,field,
  hemSwing,neckShift,expression}){
  const {height,phase}=style
  const yaw=root.rotation.y
  const floor=stanceFloor(root,gait)/height
  // Hit on his way down he is already tilted, and the fall takes that out.
  const tilt=body.rotation.x
  const start=body.position.clone().divide(body.scale)
  const chest=torso.rotation.clone(),chin=head.rotation.clone()
  const cheek=head.position.clone(),neck=neckShift.clone(),face=expression.clone()
  const high=smooth(impact.height,.62,1.48)
  const front=impact.yaw===undefined?1:cos(yaw+impact.yaw)
  const side=THREE.MathUtils.clamp(.86*impact.side+.42*sin(phase),-1,1)
  const pivotTurn=fallTurn(root,field,side,height)
  const seat=.697+.063*high+.036*cos(phase)
  const back=seat+.133+.043*high
  const roll=.29*side+.079*cos(phase)
  const hip=v(),point=v(),normal=v(),angles=new THREE.Euler()
  const inverse=new THREE.Quaternion(),rotation=new THREE.Quaternion()
  const stock=prop.position.clone(),bore=prop.quaternion.clone()
  const receiver=stock.clone().applyQuaternion(torso.quaternion).add(start)
  const barrel=torso.quaternion.clone().multiply(bore)
  const across=point.set(0,0,-1).applyQuaternion(barrel).x>.64
  let gunYaw=PI+(across?1.58:-.26)+.17*sin(phase)
  let gunX=across?-.24:-.66,gunZ=across?.34:-.39
  if(field){
    // Check the stock and barrel as a segment in the final body frame.
    // When the rifle would pass into a wall, lay it alongside the legs.
    const angle=yaw+pivotTurn
    function onGround(t){
      const x=(gunX+t*sin(gunYaw))*body.scale.x*root.scale.x
      const z=(gunZ+t*cos(gunYaw))*body.scale.z*root.scale.z
      return {x:root.position.x+x*cos(angle)+z*sin(angle),
        d:-root.position.z+x*sin(angle)-z*cos(angle)}
    }
    for(const x of [-.51,.51,-.34,.34]){
      if(field.visible(onGround(-.81),onGround(.42),.025,.025,.075)) break
      gunX=x
      gunZ=-.86
      gunYaw=PI
    }
  }
  const gunContact=.91+.045*sin(phase)
  const groundGun=new THREE.Quaternion()
  const joints=limbs.map(limb=>{
    const {side,leg,upper,lower,arm}=limb
    const toe=limb.toeOut
    const rocker=limb.pitch>0?.172:-.08
    const pivot=.075*sin(limb.pitch)+rocker*(1-cos(limb.pitch))
    return {
      limb, toe, kneeYaw:leg.rotation.y, pitch:limb.pitch,
      lift:limb.dy-.075*cos(limb.pitch)-rocker*sin(limb.pitch),
      x:start.x+leg.position.x+limb.dx-pivot*sin(toe),
      z:start.z+leg.position.z+limb.dz-pivot*cos(toe),
      socket:leg.position.clone(), shoulder:upper.quaternion.clone(), cuff:lower.quaternion.clone(),
      grip:arm.morphTargetInfluences[0], delay:side*sin(phase+1.6*impact.side)
    }
  })
  const landingZ=-.84+THREE.MathUtils.clamp(Math.max(joints[0].z,joints[1].z),-.07,.24)
  // Stop each joint at the floor without stretching the sleeve. The
  // normal is expressed in jacket space, like the two sleeve rotations.
  const corrected=v()
  function support(joint,radius){
    point.copy(downAxis).applyQuaternion(joint.quaternion)
    const limit=Math.min(1,(floor+radius-hip.y-joint.position.dot(normal))/.31)
    const slope=point.dot(normal)
    if(slope>=limit) return
    corrected.copy(point).addScaledVector(normal,-slope).setLength(Math.sqrt(1-limit*limit))
    corrected.addScaledVector(normal,limit)
    joint.quaternion.premultiply(rotation.setFromUnitVectors(point,corrected))
  }
  rounds.visible=false
  prop.visible=true
  let settled=false
  return down=>{
    // The view may still be catching up with a rapid turn. Keep both
    // the orientation and the landing point fixed as that turn finishes.
    if(settled && down===1 && body.rotation.y===yaw+pivotTurn-root.rotation.y) return
    const pivot=pivotTurn*smooth(down,0,.53)
    body.rotation.y=yaw+pivot-root.rotation.y
    settled=down===1
    body.rotation.x=tilt*(1-smooth(down,0,.7))
    const strike=smooth(down,0,.126)*(1-smooth(down,.126,.46))
    const drop=Math.min(1,down/seat)
    const rebound=sin(PI*smooth(down,seat,seat+.16))
    // Keep the shoulders upright a little longer when turning past a wall.
    const tip=smooth(down,.08+.075*Math.abs(sin(pivotTurn)),back)
    const thud=sin(PI*smooth(down,back,1))
    hip.set(blend(start.x,-.119*side,smooth(down,0,seat)),
      blend(start.y,floor+.174,drop*drop)+.022*rebound,
      blend(start.z,landingZ,smooth(down,.1,seat+.1)))
    body.position.copy(hip).multiply(body.scale)
    if(body.rotation.y) body.position.applyAxisAngle(up,body.rotation.y)
    torso.rotation.set(
      blend(chest.x,-PI/2-.071,tip)+(.2*(1-high)-.18*high*front)*strike+.035*thud,
      blend(chest.y,.052*side,tip)+.25*impact.side*strike,
      blend(chest.z,roll,tip)+.156*side*strike)
    const lag=smooth(down,.13,.98)
    head.position.copy(cheek).lerp(point.set(0,.568,-.002),tip)
    neckShift.copy(neck).lerp(point.set(0,0,-.016),tip)
    head.rotation.set(blend(chin.x,-.035,lag)+.21*sin(PI*lag)-.11*high*front*strike,
      blend(chin.y,.72*side+.22*sin(phase),lag),blend(chin.z,-.09*side,lag)-.13*side*strike)
    expression.set(blend(face.x,1,smooth(down,0,.38)),face.y*(1-tip),-.32*strike,0)

    // The rifle follows the shoulder through the initial check, then
    // drops independently. Convert back to its jacket parent so the tip,
    // shadow and bolt all travel with the stock.
    inverse.copy(torso.quaternion).invert()
    normal.copy(up).applyQuaternion(inverse)
    const release=smooth(down,.12,.48)
    const flight=Math.min(1,down/gunContact)
    const drift=smooth(flight,0,1)
    const bounce=sin(PI*smooth(down,gunContact,1))
    // The barrel dips first. Once the muzzle touches, the butt rotates
    // down about it and the rifle comes to rest on its side.
    const clearance=(receiver.y-floor-.028)*(1-flight**2)
    const dip=Math.asin(Math.min(.48,clearance/.804))
    groundGun.setFromEuler(angles.set(-dip,gunYaw,PI/2,'YXZ'))
    point.set(blend(receiver.x*cos(pivot)-receiver.z*sin(pivot),gunX,drift),
      floor+.028+clearance+.014*bounce,
      blend(receiver.z*cos(pivot)+receiver.x*sin(pivot),gunZ,drift))
    point.sub(hip).applyQuaternion(inverse)
    prop.position.copy(stock).lerp(point,release)
    rotation.copy(barrel).slerp(groundGun,smooth(flight,0,.78)).premultiply(inverse)
    prop.quaternion.copy(bore).slerp(rotation,release)

    for(const joint of joints){
      const {limb,delay,socket}=joint
      const {side,leg,shin,upper,lower,arm}=limb
      // Keep the existing footprint through knee failure. Roll onto the
      // heel, then allow the legs to drag apart as the pelvis lands.
      const open=smooth(down,.39+.05*delay,.95)
      const rock=smooth(down,.28+.07*delay,.9+.05*delay)
      const pitch=blend(joint.pitch,-1.33+.12*delay,rock)
      const toe=joint.toe+side*.21*open
      const rocker=pitch>0?.172:-.08
      const pivot=.075*sin(pitch)+rocker*(1-cos(pitch))
      leg.position.set(socket.x,socket.y*(1-tip),socket.z*(1-tip))
      limb.dy=floor+.075*cos(pitch)+rocker*sin(pitch)+joint.lift*(1-smooth(down,0,.38))
      const dx=blend(joint.x+pivot*sin(toe)-hip.x-socket.x,side*(.137+.086*delay),open)
      const reach=THREE.MathUtils.clamp(joint.z-.14-landingZ,.586,.727)-.03*delay
      let dz=blend(joint.z+pivot*cos(toe)-hip.z-leg.position.z,reach,open)
      // A running lead foot can be beyond the new support radius. Ease
      // it back before the knee would have to lock straight.
      const limit=Math.sqrt(Math.max(.01,.763**2-dx*dx-(hip.y+leg.position.y-limb.dy)**2))
      const margin=.076*smooth(down,0,.32)
      if(margin && dz>limit-margin){
        const ease=Math.max(0,margin-Math.abs(limit-dz))
        dz=Math.min(limit,dz)-ease*ease/(4*margin)
      }
      // Turn the knee plane towards the boot as the thigh approaches
      // horizontal. This keeps the two-bone gait solver well conditioned.
      const direction=Math.atan2(dx,Math.max(.24,dz))*smooth(dz,.12,.5)
      const outward=blend(joint.kneeYaw,direction,smooth(down,0,.44))
      limb.dx=dx*cos(outward)-dz*sin(outward)
      limb.dz=dz*cos(outward)+dx*sin(outward)
      limb.pitch=pitch
      limb.toeOut=toe-outward
      stridePose(limb,hip.y,0,0)
      leg.quaternion.premultiply(rotation.setFromAxisAngle(up,outward))
      // Sewn trousers follow the joints by themselves.
      if(leg.morphTargetInfluences){
        leg.morphTargetInfluences[0]=sin(shin.rotation.x)
        leg.morphTargetInfluences[1]=1-cos(shin.rotation.x)
      }
      hemSwing.setComponent(side<0?0:1,sin(torso.rotation.x-leg.rotation.x))

      // Release the support hand first and settle the elbows before the
      // wrists. Interpolate full rotations, including the reload palm roll.
      const letGo=side>0?.12:.21
      const shoulder=smooth(down,letGo,.84+.046*delay)
      const wrist=smooth(down,letGo+.041,.96+.04*delay)
      rotation.setFromEuler(angles.set(.35,-.067*side,side*(.57+.29*delay),'XYZ'))
      upper.quaternion.copy(joint.shoulder).slerp(rotation,shoulder)
      support(upper,.072)
      rotation.setFromEuler(angles.set(.155,side*.39,side*(1.08+.68*delay),'XYZ'))
      lower.quaternion.copy(joint.cuff).slerp(rotation,wrist)
      lower.position.copy(downAxis).multiplyScalar(ARM).applyQuaternion(upper.quaternion).add(upper.position)
      support(lower,.048)
      arm.morphTargetInfluences[0]=blend(joint.grip,.18+.09*delay,wrist)
      limb.poseSleeve()
    }
  }
}

function printDeclaration(sheet){
  if(typeof document==='undefined') return
  const page=document.createElement('canvas')
  page.width=512
  page.height=768
  const ctx=page.getContext('2d')
  ctx.fillStyle='#352d26'
  const columns=['獨立宣言書','吾等은玆에我朝鮮의獨立國임과','朝鮮人의自主民임을宣言하노라','此로써世界萬邦에告하야人類','平等의大義를克明하며此로써','子孫萬代에誥하야民族自存의','正權을永有케하노라']
  columns.forEach((column,i)=>{
    ctx.font=(i?34:53)+'px serif'
    Array.from(column).forEach((letter,j)=>ctx.fillText(letter,429-i*65,74+j*(i?43:67)))
  })
  const print=new THREE.Mesh(new THREE.PlaneGeometry(.142,.208),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(page),transparent:true}))
  print.position.z=.0055
  print.userData.localTexture=true
  sheet.add(print)
}

// Blood and a linen dressing, in the space of the standing body.
const woundCloth={
  declare:`
    uniform float wound;
    uniform vec2 origin;
    uniform vec3 dressing;
    uniform sampler2D stainMap;
    uniform bool hasStain;
    float fleck(vec2 p){
      vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      h+=dot(h,h.yzx+33.33);
      return fract((h.x+h.y)*h.z);
    }
    float wick(vec2 p){
      vec2 a=floor(p), b=fract(p);
      b=b*b*(3.-2.*b);
      return mix(mix(fleck(a),fleck(a+vec2(1.,0.)),b.x),
                 mix(fleck(a+vec2(0.,1.)),fleck(a+1.),b.x),b.y);
    }
  `,
  color:`
    #include <color_fragment>
    float wet=0.;
    if(dressing.z>0.){
      vec2 offset=clothPoint.xy-dressing.xy;
      float height=offset.y+.125*offset.x+.002*sin(52.*offset.x);
      float edge=abs(height);
      if(edge<.057){
        float thread=wick(clothPoint.xy*350.);
        float overlap=smoothstep(.003,.008,abs(height+.01));
        float fold=.85+.07*sin(height*304.+thread)+.14*thread;
        vec3 linen=vec3(.77,.66,.46)*fold*(.76+.24*overlap);
        float mask=1.-smoothstep(.046,.052,edge+.003*thread);
        diffuseColor.rgb=mix(diffuseColor.rgb,linen,dressing.z*mask);
      }
    }
    if(wound>0. && clothPoint.z>.045){
      vec2 p=clothPoint.xy-origin;
      float extent=sqrt(wound);
      float flow=max(0.,-p.y);
      float capillary=wick(p*vec2(64.,45.));
      float fibers=wick(p*vec2(327.,183.));
      float irregular=.038*(capillary-.5)+.018*(fibers-.5);
      float radius=length(vec2(p.x+.08*flow,p.y*.83+.19*flow))+irregular;
      float dye=1.-smoothstep(.052*extent,.097*extent,radius);
      float trail=abs(p.x+.014+.074*flow+.003*sin(flow*88.))+.007*(fibers-.5);
      float seam=(1.-smoothstep(.003,.015,trail))*(1.-smoothstep(.11,.25,flow/max(.01,wound)));
      dye=max(dye,seam*step(0.,-p.y)*wound);
      vec2 atlas=p*vec2(2.32,1.76)+.5;
      if(hasStain){
        float art=texture2D(stainMap,atlas).a;
        dye=max(dye,art*(1.-smoothstep(.06,.16,radius/max(.01,extent))));
      }
      vec2 dots=p*95.;
      vec2 cell=floor(dots);
      float speck=step(.935,fleck(cell))*(1.-smoothstep(.04,.21,length(fract(dots)-.5)));
      dye=max(dye,speck*(1.-smoothstep(.06,.15,radius/max(.01,extent))));
      float strength=smoothstep(0.,.15,wound)*smoothstep(.045,.09,clothPoint.z);
      wet=dye*strength;
      vec3 tint=mix(vec3(.27,.013,.009),vec3(.076,.0025,.004),dye);
      tint*=.71+.34*fibers+.15*capillary;
      diffuseColor.rgb=mix(diffuseColor.rgb,tint,wet*.97);
    }
  `
}

// Straps, hands and shoes of the people in the distance, by dye.
const farCache={parts:new Map()}
// Which part of src/figure.js's cloth a corner of a stiff part is drawn as.
const readPart=u=>u<-7?{kind:FAR_SKIN,uv:[0,0]}:{kind:TINTED,uv:[0,0]}
const readHead=tile=>{
  const {wide,high}=heads,x=tile%wide,y=high-1-Math.floor(tile/wide)
  return (u,v)=>{
    if(u<-1) return {kind:FACE,uv:[(Math.max(.03,Math.min(.97,u+3))+x)/wide,(Math.max(.03,Math.min(.97,v))+y)/high]}
    if(u>15) return {kind:HAIR,uv:[(u-20)/3,v/2]}
    if(u>1.5 && u<2.5) return {kind:FAR_EYE,uv:[u-1.5,v+.5]}
    return {kind:TINTED,uv:[0,0],shade:u>1.1&&u<1.5?.04:u>1.04&&u<1.1?.25:1}
  }
}

// far: everything on the body is drawn at once (src/afar.js).
// What hands do when nobody needs them, in the space of the chest: where the
// wrist goes, how far the elbow stands off, how the fingers close, and how far
// the forearm rolls the palm towards the body. Everybody has two or three of
// these to himself and forgets them again after a while.
const pastimes={
  clasped:(side,t)=>[side*.028,.088+side*.012+.004*sin(t),.212+side*.012,.7,.3,.5],
  behind:side=>[side*.012,.045+side*.02,-.205,.9,.34,0],
  // Each hand up the other sleeve, which is what the sleeves are for in March.
  sleeves:(side,t)=>[-side*.012,.17+.004*sin(t),.216,.9,.8,1.5],
  folded:(side,t)=>[-side*.075,.265+side*.02+.004*sin(t),.205+side*.03,1,side>0?.35:.75,1.6],
  hips:side=>[side*.182,-.005,.02,1.9,.45,1.1],
  // One arm hangs, and the other hand holds on to it above the wrist.
  wrist:(side,t)=>side>0?[-.03,.05+.003*sin(t),.225,.6,.8,1.1]:[-.09,-.01,.19,.5,.3,.5],
  elbow:(side,t)=>side>0?[-.1,.19+.003*sin(t),.215,.8,.7,1.5]:null,
  // Winter: breath into both fists, and then some rubbing.
  blow:(side,t)=>[side*.034,.475+.006*sin(t),.215,.75,.6,.5],
  rub:(side,t,time)=>[side*.03,.2+side*.016*sin(time*13),.225+side*.03*sin(time*13),.8,.12,1.2]
}
const winter=['sleeves','blow','rub','sleeves','folded']
// And now and then a hand goes somewhere by itself.
const fidgets=[
  (s,u)=>[s*.09,.56+.02*sin(u*30),-.06,1.5,.35,0], // the back of the neck
  (s,u)=>[s*.045,.55+.012*sin(u*22),.19,.8,.62,.6], // the nose, on a knuckle
  (s,u)=>[s*(.11-.1*u),.655,.17,1,.2,.8], // sweat, or the hair out of the eyes
  (s,u)=>[-s*.08,.3-.02*sin(u*26),.215,.8,.4,1.5], // the other arm itches
  (s,u)=>[s*.05,.33-.14*u,.18,.6,.75,1.2] // the front of the jacket pulled straight
]
export function actor(role, seed = 0, activity = '', grain, stainMap, dampness={value:0}, cache, far=false) {
  const style = wardrobe(role, seed, activity)
  if(activity==='elder') aged(style)
  if(activity==='commander') style.armed=true
  if(activity==='daughter') style.coat=0x446c9b
  // Ok-bun has been up to the elbows in the printing since spring.
  if(activity==='printer') Object.assign(style,{coat:0x3d5f86,bottom:0x3c3f49,trim:0x2c2f38,ink:new THREE.Color(style.skin).lerp(new THREE.Color(0x15171f),.72).getHex()})
  // The grandmother of the soy jar. Older than the war and most of the hills.
  if(activity==='gran') Object.assign(aged(style),{coat:0xd3c8ae,bottom:0x6d6459,trim:0x6b5a4a,hair:0xb9b2a6,skin:0xc99a78,height:.885,grey:true,portrait:7})
  // Kang Tae-sik. Everybody in the village knows the glasses.
  if(role==='official' && seed===121) Object.assign(style,{frames:'round',face:10})
  if(activity==='injured') style.hat=false
  if(activity==='merchant') style.coat=0xdda436
  // Dressed for the capital: the long white coat, and the horsehair hat of a
  // married man over it.
  if(activity==='gat'||activity==='coat'){
    const dyes=[0xc9c2b0,0xbfb9a7,0xd2cbb8,0xb3ad9e,0xddd6c4]
    Object.assign(style,{robe:true,hat:activity==='gat',gat:activity==='gat',coat:seed%7===5?0x37393f:dyes[seed%5]})
  }
  const { young, skirt, phase, armed, height, build } = style
  const { root, material, variant } = rig(role)
  root.userData.strideProfile=gaitProfile(style)
  if(grain){
    const panels=clothTexture()
    material.map=grain
    material.normalMap=grain.userData.relief??null
    material.normalScale.setScalar(.56)
    material.onBeforeCompile=shader=>{
      shader.uniforms.panels={value:panels}
      shader.uniforms.dampness=dampness
      shader.uniforms.clothReady=clothReady
      // Use the panel varying for skin grain on the neck and wrists.
      shader.vertexShader=`
        attribute vec3 sewing;
        varying vec3 panel;
        varying float bareSkin;
      `+shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        // Align warp and weft with each garment panel. The wrap at the
        // back lands on a whole repeat so the weave meets at the seam.
        float sewn=mod(sewing.z,8.);
        if(sewn>.5 && sewn<1.5){
          vec2 repeats=sewing.y>1.
            ? (sewing.x<1.?vec2(2.,1.45):vec2(1.,1.15))
            : (sewing.x<1.?vec2(3.,2.):vec2(1.,1.));
          if(sewing.z>7.5 && sewing.z<15.5) repeats*=1.7;
          vMapUv=sewing.xy*repeats;
          #ifdef USE_NORMALMAP
            vNormalMapUv=vMapUv;
          #endif
        }
      `).replace('#include <begin_vertex>',`
        #include <begin_vertex>
        bareSkin=1.-step(-7.,uv.x);
        panel=sewing;
        if(bareSkin>.5) panel.xy=position.xy+position.z*vec2(.48,.71);
      `)
      shader.fragmentShader=`
        varying vec3 panel;
        varying float bareSkin;
        uniform sampler2D panels;
        uniform bool clothReady;
        uniform float dampness;
      `+shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',skinLight).replace('#include <map_fragment>',`
        besideLamp=bareSkin;
        vec2 foldNormal=vec2(0.);
        float cut=mod(panel.z+.01,8.);
        float surfaceKind=floor(panel.z/8.+.01);
        float wool=float(surfaceKind==1.),hide=float(surfaceKind==2.),hard=float(surfaceKind==3.);
        // Follow the garment UVs through the arm and knee bends. Water
        // collects first on raised shoulders, then soaks down the seams.
        float damp=0.;
        if(dampness>.001){
          float up=dot(normalize(vNormal),viewMatrix[1].xyz);
          float nap=texture2D(map,vMapUv*.22).r;
          damp=dampness*clamp(.53+.46*smoothstep(-.14,.73,up)+.4*(.46-nap),.28,1.);
          diffuseColor.rgb*=1.-damp*mix(.49,.12,bareSkin);
        }
        if(bareSkin>.5){
          float tone=texture2D(map,panel.xy*1.32).g;
          diffuseColor.rgb*=vec3(.935,.923,.92)+tone*vec3(.153,.184,.195);
        }else{
          vec3 fibers=texture2D(map,vMapUv).rgb;
          // Retain the irregular slubs in the cloth as the fine weave
          // filters down. Cap dark outliers on light, unbleached linen.
          if(hide+hard>0.){
            // Scuffs and dry creases on leather. No weave shows through.
            float scuff=texture2D(map,vMapUv*.31).r;
            diffuseColor.rgb*=mix(1.,.72+.42*smoothstep(.5,.85,scuff),hide);
          }else if(wool>0.){
            // Brushed nap hides the weave. Mottle the fibre at two scales.
            float fuzz=texture2D(map,vMapUv*2.9).g;
            float nap=texture2D(map,vMapUv*.37+.2).r;
            diffuseColor.rgb*=.93+.62*(fuzz-.66)+.5*(nap-.66)+.35*(fibers.g-.66);
          }else diffuseColor.rgb*=clamp(1.+(surfaceKind==4.?1.9:1.42)*(fibers-.678),.6,1.35);
          if(cut>.5 && cut<1.5 && clothReady){
            vec3 cloth=texture2D(panels,panel.xy*.5,-.24).rgb;
            foldNormal=(cloth.rg-.5)*1.64;
            // Trouser creases are broader and shallower than a pressed sleeve.
            float depth=panel.x>1.&&panel.y<1.?.82:1.59;
            diffuseColor.rgb*=clamp(.96+depth*(cloth.b-.662),.37,1.18);
          }else if(cut>1.5 && hard<.5){
            float u=abs(panel.x);
            float hem=1.-smoothstep(.015,.12,abs(u-.83));
            float stitches=max(0.,sin(panel.y*1120.))*(1.-smoothstep(.001,.003,fwidth(panel.y)));
            diffuseColor.rgb*=.97-.39*hem+hem*stitches*.79+.08*cos(u*6.2+panel.y*31.);
          }
        }
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        if(bareSkin>.5) roughnessFactor=.6;
        else roughnessFactor=mix(mix(roughnessFactor+.1*wool,.52,hide),.4,hard);
        roughnessFactor=mix(roughnessFactor,mix(.45,.31,bareSkin),damp);
      `).replace('#include <normal_fragment_maps>',`
        if(bareSkin<.5){
          vec3 smoothNormal=normal;
          #include <normal_fragment_maps>
          normal=normalize(mix(normal,smoothNormal,max(max(hide*.72,hard),wool*.3)));
          if(cut>.5 && cut<1.5){
            vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
            vec2 du=dFdx(panel.xy),dv=dFdy(panel.xy);
            vec3 tangent=dx*dv.y-dy*du.y;
            vec3 bitangent=dy*du.x-dx*dv.x;
            float winding=sign(du.x*dv.y-du.y*dv.x);
            vec3 relief=tangent*(foldNormal.x/max(length(tangent),1e-12))
                       +bitangent*(foldNormal.y/max(length(bitangent),1e-12));
            normal=normalize(normal+winding*relief);
          }
        }
      `).replace('#include <opaque_fragment>',`
        // Fine fibres scatter sky light at grazing angles. Flatten the
        // nap as it becomes wet and exclude skin and hard accessories.
        if(panel.z>.5 && bareSkin<.5 && hide+hard<.5){
          float grazing=1.-saturate(dot(normal,normalize(vViewPosition)));
          float nap=grazing*grazing*(1.-.78*damp)*(1.+.7*wool);
          outgoingLight+=nap*(.30*reflectedLight.directDiffuse+
            .47*reflectedLight.indirectDiffuse);
        }
        #include <opaque_fragment>
      `)
    }
  }
  const body = new THREE.Group()
  body.scale.set(height * build, height, height)
  root.add(body)
  const {coat,trim,skin:complexion,bottom,guard}=style
  const outfit=outfitOf(style)
  const jacketKey=['jacket',role,skirt,armed,coat,trim,complexion,outfit].join()
  const cut=pattern(cache,jacketKey,()=>clothing(style,outfit).geometry(material,'Jacket'))
  const torso=attach(body,material,'Jacket',cut)
  // Signed local coordinates keep the stain attached to the front of the
  // jacket. The optional artwork contributes detail within the wet edge.
  const stain={value:0}
  const hemSwing=new THREE.Vector3()
  const bagSwing=v()
  const neckShift=v()
  const chinPoint=v(0,.555,.1)
  const skirtFrame=new THREE.Quaternion()
  const source=new THREE.Vector2(.037+.027*cos(phase),.317+.026*sin(phase))
  const wrap=new THREE.Vector3(source.x,source.y,0)
  const woundUniforms={wound:stain,origin:{value:source},dressing:{value:wrap},stainMap:{value:stainMap??null},hasStain:{value:!!stainMap}}
  root.userData.woundPoint=()=>torso.localToWorld(v(source.x,source.y,0))
  root.userData.dressingPoint=()=>torso.localToWorld(v(wrap.x,wrap.y,.14))
  {
    // Keep the silhouette in the shadow pass in step with the colour pass.
    function drape(shader){
      shader.uniforms.hemSwing={value:hemSwing}
      shader.uniforms.bagSwing={value:bagSwing}
      shader.uniforms.neckShift={value:neckShift}
      shader.uniforms.chin={value:chinPoint}
      shader.uniforms.skirtFrame={value:skirtFrame}
      shader.vertexShader=`
        varying vec3 clothPoint;
        uniform vec3 hemSwing;
        uniform vec3 bagSwing;
        uniform vec3 neckShift;
        uniform vec3 chin;
        uniform vec4 skirtFrame;
        attribute float drape;
      `+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        clothPoint=position;
        if(drape==1.){
          // Ride up over the thighs. Let the fabric dip in the centre
          // and hang free behind the seat.
          float lift=mix(hemSwing.x,hemSwing.y,smoothstep(-.112,.112,position.x));
          float reach=mix(lift,.952+.25*(lift-.91),hemSwing.z);
          float front=smoothstep(-.048,.109,position.z);
          float below=max(.077-position.y,0.);
          float lap=front*max(0.,reach);
          float tuck=smoothstep(.0,.097,abs(position.x));
          float spread=smoothstep(.0,.21,below)*hemSwing.z;
          transformed.x*=1.+(.122+.075*front)*spread;
          transformed.y+=below*lap*lap*(.61+.284*tuck);
          transformed.y-=.036*spread*smoothstep(.086,.197,abs(position.x))*(1.-front*.69);
          transformed.z+=below*(lap*.81+min(0.,reach)*(1.-front)*.52);
        }else if(drape==2.){
          vec3 waist=vec3(0.,.26,0.);
          vec3 tail=position-waist;
          tail.z+=hemSwing.z*.137*smoothstep(.045,.33,-tail.y);
          vec3 arc=2.*cross(skirtFrame.xyz,tail);
          vec3 loose=tail+skirtFrame.w*arc+cross(skirtFrame.xyz,arc);
          transformed=mix(position,waist+loose,smoothstep(.012,.132,-tail.y));
        }else if(drape==3.){
          transformed+=neckShift*smoothstep(.522,.654,position.y);
        }else if(drape==6.){
          // Pressed down and out where the jaw comes to rest on it.
          vec2 away=normalize(position.xz);
          float press=max(0.,position.y-chin.y+.018-.09*(1.-dot(away,normalize(chin.xz))));
          transformed.y-=press*.88;
          transformed.xz+=away*press*.22;
        }else if(drape>=4.){
          // Pin the shoulder and stretch the lower binding with the bag.
          transformed+=bagSwing*(drape==4.?1.:1.-smoothstep(.066,.235,position.y));
        }
      `)
    }
    torso.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking})
    torso.customDepthMaterial.onBeforeCompile=drape
    const jacket=material.clone()
    jacket.onBeforeCompile=shader=>{
      material.onBeforeCompile(shader)
      drape(shader)
      Object.assign(shader.uniforms,woundUniforms)
      shader.fragmentShader=`
        varying vec3 clothPoint;
        ${woundCloth.declare}
      `+shader.fragmentShader.replace('#include <color_fragment>',`
        ${woundCloth.color}
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.48,wet*wet);
      `)
    }
    torso.material=jacket
  }
  const lowerGarment=variant()
  let chima
  if(skirt && !outfit){
    const fabric=pattern(cache,['skirt',bottom,trim].join(),()=>skirtShape(style,lowerGarment))
    chima=attach(body,lowerGarment,'Skirt',fabric,0,.26,0)
  }
  let leaflet
  if(activity==='merchant'||role==='friend'){
    const paper=new Batch()
    paper.box(0xf7e3b7,0,0,0,.146,.214,.007)
    leaflet=paper.mesh(torso,material,'Declaration',0,.25,.34)
    root.userData.leaflet=leaflet
    printDeclaration(leaflet)
    leaflet.rotation.x=-.32
  }
  const {basket,dishes,hoe}=workTools(style,seed,activity,torso,material)
  const load=basket||dishes
  if(activity==='leader') sabre().mesh(torso,material,'Sabre')
  if(activity==='read'){
    const ledger=new Batch()
    ledger.box(0x624634,0,0,0,.27,.036,.19)
    ledger.box(0xebd9ac,0,.02,0,.26,.015,.18)
    ledger.mesh(torso,material,'Ledger',0,.181,.36).rotation.x=-.42
  }
  const skin=material.clone()
  skin.map=null
  // Cards of hair are seen from both sides.
  if(style.sculpted) skin.side=THREE.DoubleSide
  skin.normalMap=null
  skin.roughness=.63
  // UV islands tag the forehead and cheeks
  // (< -1), lashes (.94), waterline (1.05), mouth (1.32), cornea (2) and hair (4).
  const brim={value:style.hat ? 1 : style.wrap || style.uncapped ? 0 : style.guard||['mentor','lee','ally'].includes(role) ? .56 : 0}
  const expression=new THREE.Vector4()
  const articulation=new THREE.Vector4() // lid offset, lip spread, jaw travel, facial asymmetry
  const reaction=new THREE.Vector4() // medial brow, lateral brow, lid lift (mm), cheek tension
  const sight=new THREE.Vector2()
  const neckRest=style.sculpted?new THREE.Matrix4():null
  const portraits=style.sculpted?sculptedTexture():faceTexture()
  const tears=['woman','friend','mother','prisoner'].includes(role) ? {visible:false} : null
  skin.onBeforeCompile=style.sculpted?compileSculptedFace:compilePortrait
  function compileSculptedFace(shader){
    shader.uniforms.expression={value:expression}
    shader.uniforms.articulation={value:articulation}
    shader.uniforms.reaction={value:reaction}
    shader.uniforms.sight={value:sight}
    shader.uniforms.crying={get value(){return !!tears?.visible}}
    shader.uniforms.dampness=dampness
    const tile=skin.userData.face
    shader.uniforms.portraits={value:portraits}
    shader.uniforms.atlasReady=sculptedReady
    shader.uniforms.brim=brim
    shader.uniforms.tile={value:new THREE.Vector2(tile%heads.wide,heads.high-1-Math.floor(tile/heads.wide))}
    shader.uniforms.hairs={value:hairTexture()}
    shader.uniforms.hairsReady=hairReady
    shader.uniforms.whiskers={value:style.whiskers||0}
    shader.uniforms.parted={value:Number(!!style.skirt)}
    shader.uniforms.neckRest={value:neckRest}
    shader.uniforms.locks={value:new THREE.Color(style.hair)}
    shader.uniforms.stubble={value:style.stubble||0}
    shader.uniforms.hoary={value:Number(!!style.beard)}
    shader.uniforms.closure={value:heads.blink[tile]}
    shader.vertexShader=`
      attribute vec4 lid,jaw,smile,purse;
      uniform vec4 expression;
      uniform vec4 articulation;
      uniform vec4 reaction;
      uniform vec2 sight;
      uniform float closure;
      uniform mat4 neckRest;
      varying vec2 portraitUV;
      varying vec3 headPoint,combed;
      varying float thinning;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      // Deltas are in millimetres. Eating can open the jaw independently
      // of speech, and the lips can seal before the chin recovers.
      float side=sign(position.x);
      float bias=side*articulation.w;
      float speech=min(articulation.z,expression.y);
      float chin=1.-smoothstep(.028,.05,position.y);
      float open=expression.y+chin*(articulation.z-speech)-.075*(1.-chin)*(1.-smoothstep(0.,.2,expression.y));
      float blink=clamp(expression.x+articulation.x*side-sight.y*5.5,-.28,1.);
      vec3 move=lid.xyz*20.*closure*blink;
      // The closing lid rides over the globe rather than through it.
      move.z-=lid.y*20.*closure*.42*max(0.,blink)*(1.15-max(0.,blink)*.6);
      move+=jaw.xyz*40.*.74*open;
      float happy=max(0.,expression.z)*(1.-.78*expression.w);
      float pull=happy*(1.+.24*bias)+.34*articulation.y+.055*reaction.w-.3*speech*(1.-articulation.y);
      pull+=min(0.,expression.z)*.62;
      move+=smile.xyz*20.*pull;
      move+=purse.xyz*24.*(.92*expression.w+.1*max(0.,-expression.z));
      float inner=1.-smoothstep(.016,.044,abs(position.x));
      float lift=mix(reaction.y,reaction.x,inner)+bias*(.46+reaction.w);
      vec3 brow=vec3(jaw.w,smile.w,purse.w);
      move+=brow*12.*lift*.19;
      move.x-=side*.0009*brow.y*127.*inner*(max(0.,reaction.x-reaction.y)+1.9*max(0.,reaction.y-reaction.x));
      transformed+=.001*move;
      // The base of the neck stays in the collar while the head turns.
      float root=1.-smoothstep(-.095,.004,position.y+.18*min(0.,position.z+.05));
      if(uv.x < -1.) transformed=mix(transformed,(neckRest*vec4(transformed,1.)).xyz,root);
      portraitUV=uv;
      headPoint=position;
      // Hair runs down the sides and back over the crown.
      vec3 flow=mix(vec3(0.,-1.,-.25),vec3(0.,-.1,-1.),smoothstep(.19,.25,position.y));
      combed=normalMatrix*(flow-normal*dot(flow,normal));
      if(uv.x>1.5 && uv.x<2.5) headPoint.z=lid.w-.55*max(0.,blink);
      thinning=uv.x>15.?lid.w:0.;
    `)
    shader.fragmentShader=`
      varying vec2 portraitUV;
      varying vec3 headPoint,combed;
      varying float thinning;
      uniform sampler2D hairs;
      uniform bool hairsReady;
      uniform float brim;
      uniform float stubble;
      uniform vec3 locks;
      uniform float dampness;
      uniform vec2 sight;
      uniform sampler2D portraits;
      uniform bool atlasReady;
      uniform bool crying;
      uniform vec2 tile;
      uniform float whiskers,parted,hoary;
      uniform vec4 expression,reaction;
      float grainAt(vec2 p){
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
    `+shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',`
      #include <lights_physical_pars_fragment>
      // Wrap only the skin's diffuse response. Use Three's incident light
      // after distance falloff and shadowing, including the breakfast lamp.
      float skinCoverage;
      void shadeFace(const in IncidentLight source, const in vec3 pos,
        const in vec3 n, const in vec3 v, const in vec3 coatNormal,
        const in PhysicalMaterial surface, inout ReflectedLight reflected){
        IncidentLight light=source;
        float besideLamp=skinCoverage;
        ${narrowed}
        // Seen edge on, the highlight of a low sun breaks into single pixels.
        vec3 m=normalize(n+v*max(0.,.2-dot(n,v)));
        RE_Direct_Physical(light,pos,m,v,coatNormal,surface,reflected);
        if(skinCoverage>0.){
          float nl=dot(n,light.direction);
          vec3 spread=vec3(.17,.11,.08);
          vec3 wrapped=saturate((nl+spread)/(1.+spread));
          // A little warm transmission on the far cheek, scaled by the
          // actual shadowed light so it falls away under the hat brim.
          float edge=1.-saturate(dot(n,v));
          float through=edge*edge*saturate(-nl);
          vec3 delta=wrapped/(1.+spread*.41)-saturate(nl)
                    +vec3(.05,.018,.01)*through;
          delta=min(delta,0.)+max(delta,0.)/(1.+.5*glare);
          reflected.directDiffuse+=skinCoverage*delta*light.color*BRDF_Lambert(surface.diffuseColor);
        }
      }
      #undef RE_Direct
      #define RE_Direct shadeFace
    `).replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 cornea=vec2(8.);
      skinCoverage=0.;
      float gloss=0.;
      float hairDensity=0.;
      float trail=0.;
      float meniscus=0.;
      bool card=portraitUV.x>15.;
      if(card){
        // Tone and coverage of single strands. Past a few metres the edge is
        // dithered, so that the outline stays soft without blending.
        vec2 place=(portraitUV-vec2(20.,0.))/vec2(3.,2.);
        vec4 strand=hairsReady?texture2D(hairs,place,-.5):vec4(.7,.7,.7,1.);
        float broad=smoothstep(.0008,.004,fwidth(place.x));
        float cut=mix(.42,.3+.32*grainAt(gl_FragCoord.xy),broad);
        if(strand.a<cut+.4*(1.-smoothstep(.1,.45,abs(dot(normalize(vNormal),normalize(vViewPosition)))))) discard;
        if(thinning>.02){
          // Over the forehead every hair ends somewhere else.
          float lane=place.x*1700.;
          float ends=mix(grainAt(vec2(floor(lane),3.)),grainAt(gl_FragCoord.xy),.2+.8*smoothstep(.35,1.1,fwidth(lane)));
          if(thinning>.06+.94*ends) discard;
        }
        hairDensity=mix(strand.g*strand.g*2.,1.,.25+.3*broad);
        diffuseColor.rgb*=clamp(hairDensity,.25,1.9);
      }else if(portraitUV.x>5.5){
        // Woven straw spirals over radial ribs. Filter both frequencies as
        // the brim falls below a pixel per strand.
        vec2 disc=portraitUV-vec2(6.,0.);
        float radius=length(disc);
        float a=atan(disc.y,disc.x);
        float ribs=sin(a*48.);
        float weave=radius*1300.+a*2.+1.15*ribs;
        float ring=sin(weave)*(1.-smoothstep(1.,3.,fwidth(weave)));
        float cane=sin(a*166.+sin(weave)*.67)*(1.-smoothstep(1.,3.,fwidth(a)*166.));
        float band=smoothstep(.26,.273,radius);
        diffuseColor.rgb*=.94+.23*ring+.15*cane+.082*ribs*(1.-band);
      }else if(portraitUV.x>3.5){
        float t=portraitUV.y;
        bool halo=portraitUV.x>5.;
        // Seen edge on, thin hair piles up. It should not stand out as a fringe.
        float grazing=1.-smoothstep(.12,.5,abs(dot(normalize(vNormal),normalize(vViewPosition))));
        float across=halo?(portraitUV.x-5.)/.49:portraitUV.x-4.;
        float u=across+.0011*sin(9.*t+across*375.)+.0016*sin(t*4.+across*40.);
        float width=fwidth(u);
        float fibers=grainAt(vec2(floor(u*1900.),halo?3.:0.));
        float fade=1.-smoothstep(.0003,.0016,width);
        float groups=grainAt(vec2(floor(u*340.),0.));
        float flow=1.-smoothstep(.001,.006,width);
        float wave=sin(365.*u+1.3*sin(179.*u+6.*t))*flow;
        hairDensity=max(.12,1.+fade*(fibers-.5)*1.1+flow*(groups-.5)*.6+.2*wave);
        // Grey never comes evenly. Dark strands remain visible across a room.
        float silver=smoothstep(.06,.25,dot(locks,vec3(.333)));
        float lane=u*58.+.7*sin(t*4.+u*23.),mid=fract(lane);
        float streak=mix(grainAt(vec2(floor(lane),5.)),grainAt(vec2(floor(lane)+1.,5.)),mid*mid*(3.-2.*mid));
        hairDensity*=mix(1.,.7+.5*streak,(.2+.6*silver)*(1.-smoothstep(.4,1.6,fwidth(lane))));
        // Single hairs leave the scalp at different heights. Beyond a few
        // metres the same edge resolves to a dither.
        float octave=min(620.,exp2(floor(log2(.5/max(width,.00001)))));
        float coarse=grainAt(vec2(floor(u*octave),7.));
        float reachOut=mix(coarse,mix(coarse,fibers,.6),fade);
        float dots=grainAt(gl_FragCoord.xy);
        reachOut=mix(mix(reachOut,dots,.3),reachOut,flow);
        if(t<.06 && t*16.<reachOut) discard;
        if(t>1.5){
          // Three layers over a shaved scalp, fewer hairs in each.
          float layer=floor(t)-2.;
          vec2 cell=vec2(across*900.*(1.-.7*fract(t)),fract(t)*260.);
          float dot_=mix(grainAt(floor(cell)),dots,smoothstep(.5,1.4,fwidth(cell.x)));
          float edge=1.-smoothstep(.0,.16,fract(t));
          if(dot_<.45+.2*layer+.3*layer*grazing+.5*edge) discard;
          hairDensity=.9+.25*layer;
        }
        // Loose hairs thin out towards the skin.
        if(halo && reachOut<.12+.86*sqrt(t)+.6*grazing) discard;
        diffuseColor.rgb*=hairDensity*.8;
      }else if(portraitUV.x>1.5){
        vec2 p=(portraitUV-vec2(2.,0.)-sight*.8)/.066;
        p.x*=1.+8.*sight.x*sight.x;
        cornea=p;
        float d=length(p);
        float blur=clamp(fwidth(d),.036,.3);
        float limbus=1.-smoothstep(.98-blur,.98+blur,d);
        float fibers=1.;
        if(blur<.19){
          float a=atan(p.y,p.x);
          float spokes=.28*sin(a*43.+sin(17.*a)*3.+7.*d)+.22*sin(93.*a-13.*d);
          fibers+=spokes*(1.-smoothstep(.04,.19,blur));
        }
        float irisLight=(1.-smoothstep(-1.,.42,p.y))*fibers;
        vec3 iris=vec3(.008,.0045,.003)+vec3(.034,.015,.0065)*irisLight;
        iris*=1.-.83*smoothstep(.66,.97,d);
        iris=mix(vec3(.002,.001,.001),iris,smoothstep(.42-blur,.49+blur,d));
        // Lid shadow stays attached to the opening when the iris moves.
        float lidShadow=(1.-.66*smoothstep(.42,1.,headPoint.z))*(.72+.28*smoothstep(0.,.3,headPoint.z));
        float corner=smoothstep(1.1,2.4,abs(portraitUV.x-2.)/.066);
        vec3 sclera=mix(vec3(.6,.53,.44),vec3(.48,.26,.2),corner*corner*.7);
        diffuseColor.rgb=mix(sclera,iris,limbus)*lidShadow;
      }else if(portraitUV.x>1.1){
        // Teeth and the lining fall into the shade of the lips, and the lower
        // row, which only shows its edge, most of all.
        bool teeth=portraitUV.x>1.18;
        // What light gets in has been from gum to gum first, so the shade is red.
        float inside=(teeth?mix(.3,1.,smoothstep(.054,.059,headPoint.y)):.62)*(.42+.58*smoothstep(.03,.3,expression.y))*smoothstep(.045,.088,headPoint.z);
        diffuseColor.rgb*=teeth?inside*mix(vec3(1.25,.52,.42),vec3(1.62,1.5,1.3),smoothstep(.2,.6,inside)):inside*vec3(1.75,.82,.78);
      }else if(portraitUV.x>.93 && portraitUV.x<.95){
        // Taper the lash roots along the existing strip. Fade the strands
        // before their spacing falls below a pixel.
        float u=headPoint.x*1000.*.62+portraitUV.y*.5*sign(headPoint.x);
        float strand=abs(fract(u+.2*sin(u*2.7))-.5)*2.;
        float pixel=fwidth(u);
        float reachOut=1.-portraitUV.y*(.75+.35*grainAt(vec2(floor(u),2.)));
        if(portraitUV.y>.3 && strand>mix(reachOut,.55,smoothstep(.3,1.2,pixel))) discard;
      }else if(portraitUV.x< -1. && atlasReady){
        // The end of the neck dissolves into the chest under it.
        if(headPoint.y< -.078 && grainAt(gl_FragCoord.xy)<smoothstep(-.078,-.104,headPoint.y)) discard;
        // Keep a tile's edge clear of its neighbours at every mip level.
        vec2 face=clamp(portraitUV+vec2(3.,0.),.02,.98);
        vec4 pores=texture2D(portraits,(face+tile)/vec2(${heads.wide}.,${heads.high}.),-.6);
        vec3 albedo=pores.rgb/vec3(.604,.37,.25);
        float bare=pores.a;
        // The edge of the paint breaks up into short hairs, combed back.
        float grown=texture2D(portraits,(face+tile)/vec2(${heads.wide}.,${heads.high}.),3.2).a;
        if(grown<.97 && headPoint.y>.02){
          float azimuth=atan(headPoint.x,headPoint.z+.02);
          float strand=grainAt(vec2(floor(azimuth*150.+headPoint.y*90.),floor(headPoint.y*260.)));
          float width=fwidth(azimuth*150.);
          strand=mix(strand,.5,smoothstep(.5,1.6,width));
          bare=min(bare,smoothstep(strand*.62+.16-.12*parted,strand*.62+.42+.16*parted,grown));
        }
        // Skin shows where the hair is parted.
        if(parted>0. && headPoint.y>.18 && headPoint.z>-.03){
          float seam=abs(headPoint.x+.0007*sin(headPoint.y*210.+headPoint.z*90.));
          float soft=max(.0009,fwidth(headPoint.x));
          bare=max(bare,.85*(1.-smoothstep(.0011-.3*soft,.0011+soft,seam))*smoothstep(-.03,.01,headPoint.z)*min(1.,.0016/soft));
        }
        // Painted scalp takes the dye of the hair above it.
        // It lies in the shade of that hair where the hair is long.
        // Grey hair is thin and hardly shades it.
        float ashen=smoothstep(.06,.25,dot(locks,vec3(.333)));
        diffuseColor.rgb=mix(locks*(.55+.5*albedo.g)*(1.-.45*parted)*(1.+.75*ashen*parted),diffuseColor.rgb*albedo*vec3(1.06,1.03,.98),bare);
        vec2 mm=headPoint.xy*1000.;
        skinCoverage=bare*smoothstep(.12,.5,albedo.g);
        vec2 nose=(mm-vec2(0.,102.))/vec2(17.,30.);
        vec2 lip=(mm-vec2(0.,56.))/vec2(26.,10.);
        vec2 malar=(abs(mm)-vec2(50.,106.))/vec2(20.,20.);
        // Shaved hair greys the jaw and lip under the surface.
        if(stubble>0. && headPoint.z>.0){
          float line=60.+.55*abs(mm.x)-mm.y;
          float shadowed=smoothstep(-8.,16.,line)*smoothstep(-34.,-4.,mm.y)*(1.-exp(-dot(lip,lip)*1.6)*.9);
          float dots=.75+.5*grainAt(floor(mm*2.4));
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.36,.4,.46),stubble*1.5*shadowed*dots*bare);
        }
        // White brows, and white bristle between the hairs of the beard.
        if(hoary>0. && headPoint.z>.02){
          float ridge=exp(-pow((mm.y-162.)/9.,2.))*smoothstep(5.,13.,abs(mm.x))*(1.-smoothstep(54.,64.,abs(mm.x)));
          float dark=1.-smoothstep(.16,.5,albedo.g);
          float grown=smoothstep(-6.,14.,62.+.3*abs(mm.x)-mm.y)*smoothstep(-24.,0.,mm.y)*(1.-exp(-dot(lip,lip)*1.8))
            *smoothstep(.03,.1,headPoint.z)*(1.-.5*smoothstep(26.,56.,abs(mm.x)));
          float fleck=.35+.65*grainAt(floor(mm*vec2(1.9,.8)));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.63,.57),clamp(ridge*dark*1.2+.42*grown*fleck,0.,.86));
        }
        float blush=exp(-dot(malar,malar));
        float vermilion=exp(-dot(lip,lip));
        // Skin folds where the muscle under it pulls: two short lines over the
        // nose when the brows meet, rows across the forehead when they rise.
        if(headPoint.z>.03){
          float knit=clamp(.16*(reaction.y-reaction.x)+.07*(reaction.x-reaction.y-4.),0.,1.);
          float raised=clamp(.1*(reaction.x+reaction.y)-.25,0.,1.);
          vec2 pleat=vec2(abs(mm.x)-4.6-.07*(mm.y-150.),mm.y-152.)/vec2(1.3,8.);
          float row=.5+.5*cos((mm.y-.006*mm.x*mm.x+1.4*sin(mm.x*.13))*.74);
          vec2 forehead=vec2(mm.x/34.,(mm.y-180.)/15.);
          float folds=.42*knit*exp(-dot(pleat,pleat))+.24*raised*row*row*row*exp(-dot(forehead,forehead));
          diffuseColor.rgb*=1.-folds*vec3(.8,1.,1.06)*bare;
        }
        // Comb short hairs out from the philtrum. Taper both the coverage
        // and the stroke contrast before the hairs reach subpixel size.
        if(whiskers>0. && mm.y<89. && mm.y>58. && headPoint.z>.05){
          float x=abs(mm.x);
          float root=x-(88.-mm.y)*(.13+.013*x);
          float strand=grainAt(vec2(floor(root*2.),sign(mm.x)));
          float fine=1.-smoothstep(.4,1.8,fwidth(root));
          float edge=(strand-.5)*fine;
          float front=x/whiskers;
          float top=88.-10.*front*front+edge*4.;
          float bottom=71.-6.*front*front+edge*7.;
          float density=smoothstep(bottom-3.,bottom+4.,mm.y)*(1.-smoothstep(top-5.,top+2.,mm.y));
          density*=smoothstep(-3.,4.,root+3.*edge)*(1.-smoothstep(.88,1.35,front+.18*edge));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.024,.019,.017),density*(.83+.31*edge));
          skinCoverage*=1.-.89*density;
        }
        // A broader sheen on the forehead and cheekbone, narrower on
        // the bridge of the nose. Keep eyebrows and hair matte.
        vec2 browPlane=(mm-vec2(0.,192.))/vec2(46.,22.);
        gloss=skinCoverage*(.8*vermilion+.8*exp(-dot(nose,nose))
             +.4*blush+.5*exp(-dot(browPlane,browPlane)));
        if(crying){
          // A wet track follows each cheek in portrait space, so it stays
          // attached through blinks, dialogue and extreme viewing angles.
          float side=sign(mm.x);
          float fall=135.-mm.y;
          float drop=fall-29.-side*5.;
          float path=abs(mm.x)-35.-side*2.3-.2*fall-.8*sin(.22*fall+side);
          float width=1.+1.2*exp(-drop*drop*.091);
          float edge=clamp(fwidth(path)*.5,.32,2.);
          trail=(1.-smoothstep(width-edge,width+edge,abs(path)))
                *smoothstep(0.,4.,fall)*(1.-smoothstep(1.,3.,drop));
          meniscus=trail*(.38+.6*exp(-drop*drop*.41))*(.5+.48*path/width);
          diffuseColor.rgb*=1.-.18*trail;
        }
      }
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      if(portraitUV.x>1.5) roughnessFactor=.91;
      if(portraitUV.x>1.5 && portraitUV.x<2.5) roughnessFactor=.31;
      if(portraitUV.x< -1.) roughnessFactor=mix(mix(.86,.6-.17*gloss,skinCoverage),.24,trail);
      if(dampness>.001){
        if(portraitUV.x>3.5){
          float straw=card?0.:step(5.5,portraitUV.x);
          diffuseColor.rgb*=1.-dampness*mix(.23,.42,straw);
          roughnessFactor=mix(roughnessFactor,mix(.37,.56,straw),dampness);
        }else if(portraitUV.x< -1.){
          // The brim shields the brow. Keep the tear track brighter than
          // the film of water along the cheekbones.
          float shield=brim*smoothstep(.045,.16,headPoint.y);
          float film=dampness*(1.-.83*shield)*skinCoverage*(1.-trail);
          diffuseColor.rgb*=1.-film*.12;
          roughnessFactor=mix(roughnessFactor,.34-.055*gloss,film);
        }
      }
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Derive small-scale relief from pore detail in the portrait. Limit
      // its effect as soon as the face spans fewer than ~140 pixels.
      vec2 heightGradient=vec2(dFdx(diffuseColor.g),dFdy(diffuseColor.g));
      float nearSkin=1.-smoothstep(.0015,.006,fwidth(portraitUV.x));
      if(card) normal=normalize(vNormal);
      if(portraitUV.x< -1.) normal=normalize(normal-vec3(clamp(heightGradient*1.5,-.25,.25)*nearSkin*skinCoverage,0.));
    `).replace('#include <opaque_fragment>',`
      vec3 viewDir=normalize(vViewPosition);
      float rim=pow(saturate(1.-abs(dot(normal,viewDir))),3.);
      if(portraitUV.x < -1.){
        vec3 fill=reflectedLight.indirectDiffuse;
        outgoingLight+=skinCoverage*fill*(vec3(.12,.105,.095)+rim*vec3(.13,.115,.105));
        outgoingLight+=meniscus*(vec3(.095,.11,.13)+.65*fill);
      }else if(portraitUV.x>1.1 && portraitUV.x<1.4){
        // No sky inside a mouth.
        outgoingLight=totalDiffuse;
      }else if(card){
        // Two highlights along the strands: a sharp cool one off the surface
        // and a broad one, tinted by the hair, from inside it.
        vec3 along=normalize(combed+vec3(1e-5));
        vec3 halfDir=normalize(viewDir+normalize(vec3(-.3,.75,.25)));
        float shift=.16*(hairDensity-1.)-.06;
        float a=dot(along,halfDir)+shift,b=a+.17;
        // Above the forehead the hair points at the eye and has no direction.
        float open=saturate(dot(normal,halfDir)+.25)*smoothstep(.1,.5,length(combed));
        vec3 lit=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
        float light=dot(lit,vec3(.33))/max(.004,dot(diffuseColor.rgb,vec3(.33)));
        outgoingLight*=.72+.28*open;
        outgoingLight+=open*light*(pow(saturate(1.-a*a),70.)*(.026+.02*dampness)*vec3(.9,.95,1.)
                      +pow(saturate(1.-b*b),16.)*.6*diffuseColor.rgb)*hairDensity;
      }else if(portraitUV.x>3.5 && portraitUV.x<5.5){
        // Across a combed lock the highlight stretches perpendicular to
        // the strand. The island's U coordinate runs across the hairs.
        vec3 along=dFdx(vViewPosition)*dFdy(portraitUV.x)-dFdy(vViewPosition)*dFdx(portraitUV.x);
        along-=normal*dot(along,normal);
        along*=inversesqrt(max(dot(along,along),1.e-16));
        vec3 halfDir=normalize(viewDir+vec3(-.27,.66,.1));
        float tangentDot=dot(along,halfDir)+.12*(hairDensity-1.);
        float sheen=pow(saturate(1.-tangentDot*tangentDot),14.)*saturate(dot(normal,halfDir));
        outgoingLight*=.48+.34*hairDensity;
        // Hair has no light of its own: by the moon it is black.
        vec3 falls=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)/max(diffuseColor.rgb,vec3(.012));
        outgoingLight+=hairDensity*(sheen*(.034+.018*dampness)+rim*.012)*min(5.*mix(vec3(dot(falls,vec3(.33))),falls,.45),vec3(1.));
      }else if(portraitUV.x>1.5 && portraitUV.x<2.5){
        vec2 p=cornea+normal.xy*.24-viewDir.xy*.26+sight*2.;
        float pixel=clamp(fwidth(p.x),.012,.75);
        // One small catchlight, which keeps its energy when a pixel covers
        // more than the light itself, and hardly any sky: the iris is dark.
        vec2 spot=p-vec2(-.3,.3);
        float spread=.018+.32*pixel*pixel;
        float spec=pow(.018/spread,.7)*exp(-dot(spot,spot)/spread);
        vec3 lit=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
        float light=clamp(.1+dot(lit,vec3(.33))/max(.002,dot(diffuseColor.rgb,vec3(.33))),0.,1.);
        vec2 sky=(p-vec2(-.12,.39-.28*p.x*p.x))*vec2(1.4,4.4);
        float reflected=exp(-dot(sky,sky));
        float cover=(1.-smoothstep(.74,1.,headPoint.z))*(1.-smoothstep(.3,.8,expression.x));
        float sparkle=spec*(1.-smoothstep(.19,.78,pixel));
        outgoingLight=mix(outgoingLight,totalDiffuse,.95);
        outgoingLight+=vec3(1.,.95,.87)*cover*light*(.95*sparkle+.008*reflected);
        float film=1.-smoothstep(0.,.16,abs(headPoint.z-.06));
        outgoingLight+=vec3(.05,.045,.04)*film*cover*reflectedLight.indirectDiffuse;
      }else if(portraitUV.x>1.04 && portraitUV.x<1.06){
        float water=1.-smoothstep(.0,.44,abs(portraitUV.y-.26));
        float gleam=.26+.74*smoothstep(.05,.94,cos(headPoint.x*560.));
        outgoingLight+=1.1*reflectedLight.indirectDiffuse*water*gleam*(1.-smoothstep(.28,.94,expression.x));
      }
      if(brim>0. && portraitUV.x<3.){
        float shade=smoothstep(.076,.184,headPoint.y+.023*abs(headPoint.x)/.1);
        outgoingLight*=vec3(1.)-brim*shade*vec3(.416,.378,.326);
      }
      #include <opaque_fragment>
    `)
  }
  function compilePortrait(shader){
    shader.uniforms.expression={value:expression}
    shader.uniforms.articulation={value:articulation}
    shader.uniforms.reaction={value:reaction}
    shader.uniforms.sight={value:sight}
    shader.uniforms.crying={get value(){return !!tears?.visible}}
    shader.uniforms.dampness=dampness
    const tile=skin.userData.face
    shader.uniforms.portraits={value:portraits}
    shader.uniforms.atlasReady=atlasReady
    shader.uniforms.brim=brim
    shader.uniforms.tile={value:new THREE.Vector2(tile%4,3-Math.floor(tile/4))}
    shader.uniforms.weave={value:grain??null}
    shader.uniforms.woven={value:!!grain}
    shader.uniforms.whiskers={value:style.whiskers||0}
    shader.vertexShader=`
      attribute vec4 motion;
      uniform vec4 expression;
      uniform vec4 articulation;
      uniform vec4 reaction;
      varying vec2 portraitUV;
      varying vec3 headPoint;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float hinge=max(0.,motion.x);
      float corner=max(0.,motion.w);
      float side=sign(position.x);
      // Keep the chin's inertia below the lip fold when the mouth seals.
      // Eating can open the jaw independently of speech.
      float speech=min(articulation.z,expression.y);
      float chin=1.-smoothstep(.024,.049,position.y);
      float jaw=hinge*(expression.y+chin*(articulation.z-speech));
      // Follow vertical eye movements with both lids, keeping the lower
      // rim high on a smile. Negative closure opens the eye in alarm.
      float blink=clamp(expression.x+articulation.x*side,-.28,1.);
      float lid=motion.y*blink+max(0.,-motion.w)*reaction.z;
      transformed.y+=.001*lid-.017*jaw;
      transformed.z+=.00048*max(0.,-motion.y)*blink*(1.-.47*blink)-.003*jaw;
      float inner=1.-smoothstep(.019,.046,abs(position.x));
      float brow=max(0.,motion.z);
      float cheek=max(0.,-motion.z)*reaction.w;
      float bias=side*articulation.w;
      float lift=mix(reaction.y,reaction.x,inner)+bias*(.46+reaction.w);
      transformed.y+=.001*(brow*lift+3.5*cheek);
      transformed.x-=.00055*side*brow*inner*(max(0.,reaction.x-reaction.y)+1.9*max(0.,reaction.y-reaction.x));
      transformed.z+=.0025*cheek;
      transformed.x+=.001*speech*articulation.w*hinge;
      bool lining=uv.x>1.25 && uv.x<1.4;
      if(lining) transformed.z-=.0004*(1.-smoothstep(0.,.18,expression.y));
      if((uv.x < -1. || lining) && position.y<.11 && position.z>.05){
        // Let the lips change aperture independently of the chin. The
        // lining shares the lip weights right up to the seal at each edge.
        vec2 mouth=(position.xy-vec2(0.,.059))/vec2(.033,.014);
        float oral=exp(-dot(mouth,mouth));
        float curl=expression.w*oral;
        float spread=articulation.y;
        float smile=max(0.,expression.z)*(1.-.78*expression.w);
        float frown=min(0.,expression.z);
        // As the jaw drops the corners give slightly. A purse brings
        // the outer lips together, a spread lifts the upper lip instead.
        float pull=smile*(4.4+1.3*bias)+3.8*frown
          -speech*(3.1-.84*bias)-1.9*expression.w+1.7*spread;
        float liftLip=oral*(1.65*speech+2.2*spread+1.1*smile)+1.05*curl;
        float press=oral*(1.55*spread-2.4*smile*speech)+7.*corner*expression.w;
        transformed.y+=.001*(corner*pull+liftLip+hinge*press)+.002*mouth.y*oral*frown;
        transformed.x*=1.+corner*(.17*smile-.18*expression.w+.083*spread)-.33*curl;
        transformed.z+=.006*curl-.0015*spread*oral-.0032*smile*corner;
        // Carry the corner pull through the soft cheek beneath the nose.
        vec2 fold=(vec2(abs(position.x),position.y)-vec2(.036,.08))/vec2(.03,.026);
        float pad=max(0.,1.-dot(fold,fold));
        transformed+=vec3(.003*side,.0018,-.0009)*pad*pad*(spread-expression.w+smile);
      }
      portraitUV=uv;
      headPoint=position;
      if(uv.x>1.5 && uv.x<2.5){
        // The iris stays on the globe as the opening closes across it.
        portraitUV.y+=.01*lid;
        headPoint.z=-motion.x;
      }
    `)
    shader.fragmentShader=`
      varying vec2 portraitUV;
      varying vec3 headPoint;
      uniform float brim;
      uniform float dampness;
      uniform vec2 sight;
      uniform sampler2D portraits;
      uniform bool atlasReady;
      uniform bool crying;
      uniform vec2 tile;
      uniform sampler2D weave;
      uniform bool woven;
      uniform float whiskers;
      uniform vec4 expression;
      float grainAt(vec2 p){
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
    `+shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',`
      #include <lights_physical_pars_fragment>
      // Wrap only the skin's diffuse response. Use Three's incident light
      // after distance falloff and shadowing, including the breakfast lamp.
      float skinCoverage;
      void shadeFace(const in IncidentLight light, const in vec3 pos,
        const in vec3 n, const in vec3 v, const in vec3 coatNormal,
        const in PhysicalMaterial surface, inout ReflectedLight reflected){
        RE_Direct_Physical(light,pos,n,v,coatNormal,surface,reflected);
        if(skinCoverage>0.){
          float nl=dot(n,light.direction);
          vec3 spread=vec3(.39,.22,.14);
          vec3 wrapped=saturate((nl+spread)/(1.+spread));
          // A little warm transmission on the far cheek, scaled by the
          // actual shadowed light so it falls away under the hat brim.
          float edge=1.-saturate(dot(n,v));
          float through=edge*edge*saturate(-nl);
          vec3 delta=wrapped/(1.+spread*.41)-saturate(nl)
                    +vec3(.17,.047,.022)*through;
          reflected.directDiffuse+=skinCoverage*delta*light.color*BRDF_Lambert(surface.diffuseColor);
        }
      }
      #undef RE_Direct
      #define RE_Direct shadeFace
    `).replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 cornea=vec2(8.);
      skinCoverage=0.;
      float gloss=0.;
      float hairDensity=0.;
      float trail=0.;
      float meniscus=0.;
      float cloth=0.;
      if(portraitUV.x>7.2){
        // Felted wool on the caps. The panels, band and peak are top
        // stitched, and the seams darken where they turn under.
        cloth=portraitUV.x>9.42?.0:1.;
        if(woven){
          vec2 fine=vec2(headPoint.x+.6*headPoint.z,headPoint.y*1.1-.8*headPoint.z);
          float fuzz=texture2D(weave,fine*7.1).g;
          float nap=texture2D(weave,fine*1.7+.3).r;
          diffuseColor.rgb*=1.+cloth*(1.5*(fuzz-.66)+1.15*(nap-.66));
        }
        float across=portraitUV.x<8.6?portraitUV.y:.5;
        float line=1.-smoothstep(.006,.012,abs(across-.235));
        if(portraitUV.x>8.9 && cloth>.5){
          float row=abs(fract(portraitUV.y*4.5)-.5);
          line=(1.-smoothstep(.03,.09,row))*step(.12,portraitUV.y);
        }
        float dash=step(.35,fract((portraitUV.x<8.6?portraitUV.x*105.:headPoint.x*330.)));
        diffuseColor.rgb*=1.-.3*line*dash*(1.-smoothstep(.0005,.0032,fwidth(portraitUV.y)*.2));
      }else if(portraitUV.x>5.5){
        // Woven straw spirals over radial ribs. Filter both frequencies as
        // the brim falls below a pixel per strand.
        vec2 disc=portraitUV-vec2(6.,0.);
        float radius=length(disc);
        float a=atan(disc.y,disc.x);
        float ribs=sin(a*48.);
        float weave=radius*1300.+a*2.+1.15*ribs;
        float ring=sin(weave)*(1.-smoothstep(1.,3.,fwidth(weave)));
        float cane=sin(a*166.+sin(weave)*.67)*(1.-smoothstep(1.,3.,fwidth(a)*166.));
        float band=smoothstep(.26,.273,radius);
        diffuseColor.rgb*=.94+.23*ring+.15*cane+.082*ribs*(1.-band);
      }else if(portraitUV.x>3.5){
        float t=portraitUV.y;
        float u=portraitUV.x+.00088*sin(9.*t+portraitUV.x*375.)+.0013*sin(t*4.);
        float fibers=grainAt(vec2(floor(u*1580.),0.));
        float fade=1.-smoothstep(.0004,.0026,fwidth(u));
        float groups=grainAt(vec2(floor(u*340.),0.));
        float flow=1.-smoothstep(.001,.007,fwidth(u));
        float wave=sin(365.*u+1.3*sin(179.*u+6.*t))*flow;
        hairDensity=max(.12,1.+fade*(fibers-.5)*1.27+flow*(groups-.5)*.67+.23*wave);
        diffuseColor.rgb*=hairDensity*.88;
        if(atlasReady && t<.28 && headPoint.z>.038 && headPoint.y>.153){
          float strand=sin((portraitUV.x-4.5)*6.2831853);
          vec2 frame=vec2(.5+strand*98./232.,(headPoint.y+.008)/.292);
          vec3 roots=texture2D(portraits,(frame+tile)/vec2(4.,4.)).rgb;
          float mixRoot=1.-smoothstep(.065,.28,t+.038*(hairDensity-1.));
          diffuseColor.rgb=mix(diffuseColor.rgb,roots*.81,mixRoot);
        }
      }else if(portraitUV.x>1.5){
        vec2 p=(portraitUV-vec2(2.,.011)-sight)/.066;
        p.x*=1.+8.*sight.x*sight.x;
        cornea=p;
        float d=length(p);
        float blur=clamp(fwidth(d),.036,.52);
        float limbus=1.-smoothstep(.995-blur,.995+blur,d);
        float fibers=1.;
        if(blur<.19){
          float a=atan(p.y,p.x);
          float spokes=.28*sin(a*43.+sin(17.*a)*3.+7.*d)+.22*sin(93.*a-13.*d);
          fibers+=spokes*(1.-smoothstep(.04,.19,blur));
        }
        float irisLight=(1.-smoothstep(-1.,.42,p.y))*fibers;
        vec3 iris=vec3(.013,.007,.004)+vec3(.074,.034,.015)*irisLight;
        iris*=1.-.83*smoothstep(.66,.97,d);
        iris=mix(vec3(.002,.001,.001),iris,smoothstep(.42-blur,.49+blur,d));
        // Lid shadow stays attached to the opening when the iris moves.
        float lidShadow=1.-.69*smoothstep(.49,1.,headPoint.z);
        diffuseColor.rgb=mix(diffuseColor.rgb,iris,limbus)*lidShadow;
      }else if(portraitUV.x>1.25){
        diffuseColor.rgb*=.23+.77*smoothstep(.08,.49,expression.y);
      }else if(portraitUV.x>.93 && portraitUV.x<.95){
        // Taper the lash roots along the existing strip. Fade the strands
        // before their spacing falls below a pixel.
        float u=abs(headPoint.x)*1460.-portraitUV.y*.75;
        float detail=1.-smoothstep(.18,.65,fwidth(u));
        float lashes=sin(6.28*u+1.2*sin(3.7*u));
        diffuseColor.rgb*=1.-detail*smoothstep(.05,.72,portraitUV.y)*(.36+.34*lashes);
      }else if(portraitUV.x< -1. && atlasReady){
        vec2 face=portraitUV+vec2(2.5,0.);
        vec3 albedo=texture2D(portraits,(face+tile)/vec2(4.,4.),-.42).rgb;
        diffuseColor.rgb*=albedo/vec3(.604,.323,.208);
        vec2 mm=vec2(face.x-.5,face.y)*vec2(232.,292.)-vec2(0.,8.);
        vec2 lip=(mm-vec2(0.,59.))/vec2(28.,12.);
        vec2 nose=(mm-vec2(0.,108.))/vec2(21.,26.);
        skinCoverage=smoothstep(.045,.23,albedo.r);
        vec2 malar=(abs(mm)-vec2(48.,113.))/vec2(26.,17.);
        // Keep the upper fold and the cushion below the lower lid attached
        // to the moving skin. Tint the lip body separately from its seam.
        float eyeX=(abs(mm.x)-37.)/18.;
        float arc=max(0.,1.-eyeX*eyeX);
        float crease=(mm.y-141.-eyeX-9.*arc)/1.35;
        float fold=exp(-crease*crease)*arc;
        float pad=(mm.y-139.-eyeX+9.*arc)/3.6;
        diffuseColor.rgb*=1.+arc*.25*exp(-pad*pad)-fold*.45;
        // Separate the fine, darker hairs from the skin under each brow.
        float brow=(mm.y-163.-3.*arc)/7.;
        float browHair=1.-smoothstep(.08,.39,albedo.r);
        float browWeight=exp(-brow*brow)*max(0.,1.-.36*eyeX*eyeX);
        diffuseColor.rgb*=1.-.65*browHair*browWeight;
        skinCoverage*=1.-.79*browWeight*browHair;
        // A dimple beside the mouth gathers into the smile line. Follow
        // the portrait coordinates so the fold rolls up with the cheek.
        if(expression.z>0.){
          vec2 furrow=(vec2(abs(mm.x),mm.y)-vec2(30.-.51*(mm.y-74.),74.))/vec2(3.4,17.);
          diffuseColor.rgb*=1.-.24*expression.z*exp(-dot(furrow,furrow));
        }
        float blush=exp(-dot(malar,malar));
        float vermilion=exp(-dot(lip,lip));
        diffuseColor.rgb*=1.+vec3(.068,.042,.029)*blush+vec3(.17,.052,.047)*vermilion;
        // Comb short hairs out from the philtrum. Taper both the coverage
        // and the stroke contrast before the hairs reach subpixel size.
        if(whiskers>0. && mm.y<92. && mm.y>58.){
          float x=abs(mm.x);
          float root=x-(88.-mm.y)*(.13+.013*x);
          float strand=grainAt(vec2(floor(root*2.),sign(mm.x)));
          float fine=1.-smoothstep(.4,1.8,fwidth(root));
          float edge=(strand-.5)*fine;
          float front=x/whiskers;
          float top=88.-10.*front*front+edge*4.;
          float bottom=71.-6.*front*front+edge*7.;
          float density=smoothstep(bottom-3.,bottom+4.,mm.y)*(1.-smoothstep(top-5.,top+2.,mm.y));
          density*=smoothstep(-3.,4.,root+3.*edge)*(1.-smoothstep(.88,1.35,front+.18*edge));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.024,.019,.017),density*(.83+.31*edge));
          skinCoverage*=1.-.89*density;
        }
        // A broader sheen on the forehead and cheekbone, narrower on
        // the bridge of the nose. Keep eyebrows and hair matte.
        vec2 browPlane=(mm-vec2(0.,188.))/vec2(49.,23.);
        gloss=skinCoverage*(vermilion+.96*exp(-dot(nose,nose))
             +.62*blush+.66*exp(-dot(browPlane,browPlane)));
        if(crying){
          // A wet track follows each cheek in portrait space, so it stays
          // attached through blinks, dialogue and extreme viewing angles.
          float side=sign(mm.x);
          float fall=135.-mm.y;
          float drop=fall-29.-side*5.;
          float path=abs(mm.x)-35.-side*2.3-.2*fall-.8*sin(.22*fall+side);
          float width=1.+1.2*exp(-drop*drop*.091);
          float edge=clamp(fwidth(path)*.5,.32,2.);
          trail=(1.-smoothstep(width-edge,width+edge,abs(path)))
                *smoothstep(0.,4.,fall)*(1.-smoothstep(1.,3.,drop));
          meniscus=trail*(.38+.6*exp(-drop*drop*.41))*(.5+.48*path/width);
          diffuseColor.rgb*=1.-.18*trail;
        }
      }
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      if(portraitUV.x>1.5) roughnessFactor=portraitUV.x>9.42?.46:.93;
      if(portraitUV.x>1.5 && portraitUV.x<2.5) roughnessFactor=.31;
      if(portraitUV.x< -1.) roughnessFactor=mix(.57-.23*gloss,.24,trail);
      if(dampness>.001){
        if(portraitUV.x>3.5){
          float straw=step(5.5,portraitUV.x)*step(portraitUV.x,7.);
          diffuseColor.rgb*=1.-dampness*mix(.23,.42,straw);
          roughnessFactor=mix(roughnessFactor,mix(.37,.56,straw),dampness);
        }else if(portraitUV.x< -1.){
          // The brim shields the brow. Keep the tear track brighter than
          // the film of water along the cheekbones.
          float shield=brim*smoothstep(.045,.16,headPoint.y);
          float film=dampness*(1.-.83*shield)*skinCoverage*(1.-trail);
          diffuseColor.rgb*=1.-film*.12;
          roughnessFactor=mix(roughnessFactor,.34-.055*gloss,film);
        }
      }
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Derive small-scale relief from pore detail in the portrait. Limit
      // its effect as soon as the face spans fewer than ~140 pixels.
      vec2 heightGradient=vec2(dFdx(diffuseColor.g),dFdy(diffuseColor.g));
      float nearSkin=1.-smoothstep(.0015,.006,fwidth(portraitUV.x));
      normal=normalize(normal-vec3(heightGradient*(nearSkin*skinCoverage*.51+2.6*cloth),0.));
    `).replace('#include <opaque_fragment>',`
      vec3 viewDir=normalize(vViewPosition);
      float rim=pow(saturate(1.-abs(dot(normal,viewDir))),3.);
      if(portraitUV.x < -1.){
        vec3 fill=reflectedLight.indirectDiffuse;
        outgoingLight+=skinCoverage*fill*(vec3(.32,.27,.23)+rim*vec3(.58,.4,.33));
        outgoingLight+=meniscus*(vec3(.095,.11,.13)+.65*fill);
      }else if(portraitUV.x>3.5 && portraitUV.x<5.5){
        // Across a combed lock the highlight stretches perpendicular to
        // the strand. The island's U coordinate runs across the hairs.
        vec3 along=dFdx(vViewPosition)*dFdy(portraitUV.x)-dFdy(vViewPosition)*dFdx(portraitUV.x);
        along-=normal*dot(along,normal);
        along*=inversesqrt(max(dot(along,along),1.e-16));
        vec3 halfDir=normalize(viewDir+vec3(-.27,.66,.1));
        float tangentDot=dot(along,halfDir)+.12*(hairDensity-1.);
        float sheen=pow(saturate(1.-tangentDot*tangentDot),14.)*saturate(dot(normal,halfDir));
        outgoingLight*=.48+.34*hairDensity;
        // Hair has no light of its own: by the moon it is black.
        vec3 falls=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)/max(diffuseColor.rgb,vec3(.012));
        outgoingLight+=hairDensity*(sheen*(.034+.018*dampness)+rim*.012)*min(5.*mix(vec3(dot(falls,vec3(.33))),falls,.45),vec3(1.));
      }else if(portraitUV.x>1.5 && portraitUV.x<2.5){
        vec2 p=cornea+normal.xy*.24-viewDir.xy*.26+sight*2.;
        float pixel=clamp(fwidth(p.x),.012,.75);
        // A soft sky reflection above the pupil and a small broken
        // catchlight. Filter it out along with the iris at street scale.
        vec2 spot=p-vec2(-.32,.23);
        vec2 glint=spot-vec2(.17,.035);
        float spec=exp(-dot(spot,spot)/(.018+.32*pixel*pixel))
                  +.39*exp(-dot(glint,glint)/(.004+.16*pixel*pixel));
        vec2 sky=(p-vec2(-.12,.39-.28*p.x*p.x))*vec2(1.4,4.4);
        float reflected=exp(-dot(sky,sky));
        float cover=(1.-smoothstep(.74,1.,headPoint.z))*(1.-smoothstep(.36,.96,expression.x));
        float sparkle=spec*(1.-smoothstep(.19,.78,pixel));
        outgoingLight=mix(outgoingLight,totalDiffuse,.88);
        outgoingLight+=vec3(.93,.94,1.)*cover*(1.04*sparkle+.045*reflected);
        float film=1.-smoothstep(0.,.145,headPoint.z);
        outgoingLight+=vec3(.085,.078,.074)*film*cover*reflectedLight.indirectDiffuse;
      }else if(portraitUV.x>1.04 && portraitUV.x<1.06){
        float water=1.-smoothstep(.0,.44,abs(portraitUV.y-.26));
        float gleam=.26+.74*smoothstep(.05,.94,cos(headPoint.x*560.));
        outgoingLight+=vec3(.104,.096,.09)*water*gleam*(1.-smoothstep(.28,.94,expression.x));
      }else if(portraitUV.x>1.25 && portraitUV.x<1.4){
        // Roll the lower edges of the incisors and recess the side teeth.
        // Keep the dark oral cavity visible through rounded vowels.
        float lateral=abs(portraitUV.x-1.32);
        float tooth=lateral*(51.+186.*lateral);
        float edge=abs(fract(tooth)-.5)*2.;
        float recess=smoothstep(.008,.052,lateral);
        float row=portraitUV.y-.21*recess-.055*edge*edge;
        float enamel=smoothstep(.38,.5,row)*(1.-.89*smoothstep(.58,.87,row));
        float tone=enamel*(1.-recess)*(1.-.34*smoothstep(.71,1.,edge));
        float reveal=smoothstep(.29,.63,expression.y)*(1.-.94*expression.w);
        outgoingLight*=(.56-.26*recess)*(1.-.64*expression.w);
        outgoingLight+=tone*vec3(.172,.147,.123)*reveal;
      }
      if(brim>0. && portraitUV.x<3.){
        float shade=smoothstep(.076,.184,headPoint.y+.023*abs(headPoint.x)/.1);
        outgoingLight*=vec3(1.)-brim*shade*vec3(.416,.378,.326);
      }
      #include <opaque_fragment>
    `)
  }
  const looks=far?[role,seed,activity].join():''
  const head=portrait(style,torso,skin,seed,activity,cache,neckRest,far&&isKnown(looks))
  if(neckRest && !far){
    // The shadow keeps the neck in the collar too, and passes between hairs.
    const cast=head.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide})
    cast.customProgramCacheKey=()=>'head'
    cast.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{expression:{value:expression},articulation:{value:articulation},neckRest:{value:neckRest},hairs:{value:hairTexture()},hairsReady:hairReady})
      shader.vertexShader='attribute vec4 jaw,lid; uniform vec4 expression,articulation; uniform mat4 neckRest; varying vec2 hairUV; varying float low,thinning;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        hairUV=uv;
        low=position.y;
        thinning=uv.x>15.?lid.w:0.;
        // An open mouth takes its shadow down with it.
        transformed+=jaw.xyz*.0296*(expression.y+(1.-smoothstep(.028,.05,position.y))*(articulation.z-min(articulation.z,expression.y)));
        if(uv.x < -1.) transformed=mix(transformed,(neckRest*vec4(transformed,1.)).xyz,1.-smoothstep(-.095,.004,position.y+.18*min(0.,position.z+.05)));
      `)
      shader.fragmentShader='uniform sampler2D hairs; uniform bool hairsReady; varying vec2 hairUV; varying float low,thinning;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        if(thinning>.4) discard;
        if(low< -.06) discard; // where it dissolves into the chest
        if(hairUV.x>15. && hairsReady && texture2D(hairs,(hairUV-vec2(20.,0.))/vec2(3.,2.)).a<.4) discard;
        if(hairUV.x>5. && hairUV.x<5.5) discard;
      `)
    }
  }
  root.userData.head=head
  root.userData.expression=expression
  if(head.userData.hats) root.userData.bareheaded=off=>{
    if(brim.value===Number(!off)) return
    brim.value=Number(!off)
    head.userData.wear(head.userData.hats[Number(off)])
  }
  if(activity==='blind'){
    // Jun-seo's scarf, twice round and over both eyes.
    const band=new Batch()
    band.loft(0x7f8f96,[0,0,0],[[.112,.092,.126],[.116,.101,.136],[.139,.104,.14,0,0,0x6d7d85],[.143,.105,.139],[.166,.106,.137],[.17,.098,.128]],24)
    band.oval(0x6d7d85,.02,.14,-.136,.024,.02,.02)
    band.mesh(head,material,'Scarf')
  }
  const dispose=root.userData.dispose
  root.userData.dispose=()=>{
    for(const {geometry} of head.userData.hats??[head]) geometry.dispose()
    if(torso.material!==material){
      torso.geometry.dispose()
      torso.material.dispose()
      torso.customDepthMaterial.dispose()
    }
    skin.dispose()
    root.userData.figure?.dispose()
    dispose()
  }
  head.scale.set((young ? .955 : .868)/build**.72,young ? .87 : .754,young ? .914 : .793)
  const legs=pattern(cache,['legs',bottom,guard,armed,skirt,style.puttees,!!outfit].join(),()=>legShape(style,material,outfit))
  const limbs = [-1, 1].map(side => {
    const {upper,lower,arm,poseSleeve}=dressArm(torso,variant(),style,side,cache,outfit)
    const leg=skirt||outfit?new THREE.Group():attach(body,lowerGarment,'Leg',legs.leg)
    leg.name='Leg'
    leg.position.x=side*.089
    if(skirt||outfit) body.add(leg)
    // Wraps and boots still go over the breeches. Loose trousers are tied at the ankle.
    const wrapped=!outfit || style.puttees || guard || armed
    const shin=wrapped?attach(leg,material,'Shin',legs.shin,0,-.41,0):new THREE.Group()
    if(!wrapped){
      shin.position.y=-.41
      leg.add(shin)
    }
    const foot=attach(shin,material,'Shoe',legs.shoe,0,-.355,0)
    let pouch
    if (role === 'sister' && side === -1) {
      const gift = pouchShape(false)
      for (const s of [-1,1]) gift.line(brass,[0,.159,0],[s*.044,.046,0],.004)
      pouch=gift.mesh(lower, material, 'Eun-ji’s pouch', 0,-.493,.012)
    }
    const boot={side}
    return { upper, lower, arm, poseSleeve, leg, shin, foot, side, pouch, boot }
  })
  let bowl, spoon, overcoat, sharedPortion, rolledCoat, settling=0, resigned=0, shallow=0
  const recovery=role==='mentor'?4.78:role==='lee'?6.39:5.45
  // How far apart somebody plants his feet, and which one he likes to put first.
  const footing={armed,recovery,feet:limbs.map(limb=>limb.boot),ready:Number(armed),
    spread:(skirt?.82:style.grey||style.incline>.1?.95:1)*(1+.24*sin(phase*8.3)),lead:sin(phase*3.1)>0?1:-1}
  // Everything stiff that is worn, for the one mesh of somebody far away.
  const stiff=()=>[
    {geometry:torso.geometry,bone:2,read:readPart},
    {geometry:head.geometry,bone:4,matrix:new THREE.Matrix4().makeScale(...head.scale.toArray()),
      start:head.userData.coarse[0],count:head.userData.coarse[1],read:readHead(personOf(style))},
    ...limbs.flatMap(({arm,shin,foot,side})=>[
      {geometry:arm.geometry,bone:side>0?9:10,matrix:new THREE.Matrix4().makeTranslation(0,ARM,0),grip:armed?.92:.34,read:readPart},
      ...shin.geometry?[{geometry:shin.geometry,bone:side>0?13:14,read:readPart}]:[],
      {geometry:foot.geometry,bone:side>0?15:16,read:readPart}
    ])
  ]
  const levels=far?flatPerson(looks,outfit,stiff):null
  const inOne={portraits:{value:sculptedTexture()},hairs:{value:hairTexture()},atlasReady:sculptedReady,locks:{value:new THREE.Color(style.hair)}}
  if(far) for(const node of [torso,head,...limbs.flatMap(({arm,shin,foot})=>[arm,shin,foot])]) node.layers.disableAll()
  const figure=outfit?new Figure(outfit,body,{torso,head,limbs},material,
    [coat,bottom,trim,role==='prisoner'?trim:ivory,skinTone(style.ink??complexion).multiplyScalar(.9),leather],
    {dampness,levels,whole:far?inOne:undefined,
      stripes:role==='sister',
      band:armed&&!guard&&!['mentor','lee'].includes(role)?{color:0xcfc5ae,size:1}:role==='clerk'?{color:0xe9e1cb,size:1}:null,
      cuff:role==='sister'?{color:brass,size:.13}:guard?{color:trim,size:.035}:skirt&&!armed?{color:ivory,size:.03}:null,
      grime:style.wear??style.kit?.wear??.35+.4*Math.abs(sin(phase*5.7)),wound:{...woundCloth,uniforms:woundUniforms}}):null
  root.userData.figure=figure
  root.userData.far=far
  // This person for a crowd: a mesh of each size, and what to draw many with.
  root.userData.many=rows=>({levels:levels??flatPerson([role,seed,activity].join(),outfit,stiff),materials:figure.many(rows,inOne)})
  root.userData.level=size=>figure?.level(size)
  const {prop,tip,bolt,rounds}=armed?fieldRifle(torso,material,cache,guard):{}
  if(far) bolt?.layers.disableAll()
  if(role==='lee'){
    const navy=0x2e323b
    overcoat=new Coat(material,navy)
    root.add(overcoat.mesh)
    root.userData.coat=overcoat
    // He carries the same coat lashed behind his belt until it is needed.
    const bundle=new Batch()
    coatRoll(bundle,navy)
    rolledCoat=bundle.mesh(torso,material,'Rolled coat')
  }
  const serve=()=>{
    bowl=riceBowl(false,role==='mother').mesh(torso,material,'Rice')
    if(role==='mother') sharedPortion=fillRice(new Batch()).mesh(bowl,material,'Shared rice')
    const utensil=new Batch()
    utensil.line(brass,[.055,0,.026],[-.095,0,-.09],.006)
    utensil.oval(brass,-.103,0,-.096,.025,.007,.023)
    spoon=utensil.mesh(torso,material,'Spoon')
  }
  if(['mother','sister','mentor','lee'].includes(role)) serve()
  if(armed) root.userData.tip=tip
  if(activity==='injured') root.userData.receivingHand=limbs[0].lower
  root.userData.flagHand=limbs[1].lower
  root.userData.back=torso
  root.userData.shoulder=(side,out)=>limbs[side<0?0:1].upper.localToWorld(out.set(0,-.055,0))
  root.userData.armpit=(side,out)=>torso.localToWorld(out.set(side*.15,.36,-.05))
  root.userData.palm=(side,y,out)=>limbs[side<0?0:1].lower.localToWorld(out.set(0,y,0))
  const target = v(), direction = v(), bend = v()
  const rotation = new THREE.Quaternion()
  const sightLine=armed?new THREE.Euler(0,0,0,'YXZ'):null,lunge=armed?new THREE.Quaternion():null,muzzle=v(0,0,-1)
  const stage={},floor=new THREE.Matrix4(),toChest=new THREE.Matrix4()
  const motion=root.userData.motion=bodyMotion(phase)
  let mount=0
  let helping=0,supported=0,limp=0
  let falling, wounded=false, lay=0
  const slump = role === 'prisoner' ? .185 : role === 'mentor' ? .078 : .018
  let turn=0,tilt=0,jaw=0,gazeX=0,gazeY=0,previousTime=0,work=0,handTalk=0,meal=0,sit=0,front=false
  let neckYaw=0,neckPitch=0
  let concern=0, startle=0, strap=0, clutch=0, showHands=0, shoulderTurn=0
  const eyeCenter=v(0,(young?.131:.141)*head.scale.y,.091*head.scale.z)
  let previousPace, running=0, easeRest=0, vigilance=0
  let speechEnergy=0, shape=0, vowel=0, articulationAge=0, speechStress=0
  let listen=0, responseAge=1, canReact=true
  const bias=sin(phase)
  let easy=0,contrapposto=0,repose=0
  // What the hands do when nobody needs them. Women and the old keep them
  // together in front, older men behind the back, the young let them hang.
  const habits=armed||activity&&!['elder','daughter','printer','gran','gat','coat','interpreter','halmoni','talk'].includes(activity)?[]:
    role==='sister'?['behind']:young?['behind','wrist']:role==='friend'||role==='clerk'?['folded','hips','wrist']:role==='prisoner'?['wrist','sleeves','clasped']:
    skirt?['clasped','sleeves','elbow',phase%2<.7?'hips':'clasped']:
    role==='father'||style.grey||style.robe?['behind','sleeves','behind','clasped']:['folded','sleeves','hips','behind','wrist','clasped','folded'].slice(Math.floor(phase*9)%5).slice(0,3)
  // His own way of going about: how far the arms swing, how the back is
  // carried, where the chin is. Nobody in a street shares it with the next man.
  const own=k=>sin(phase*(4.7+k*2.9)+k*2.3)
  const manner={swing:clamp((skirt?.72:young?1.15:.95)+.34*own(0),.4,1.4),back:(skirt?.012:.03)+.045*own(1),chin:.05*own(2),toe:.09*own(3),sway:1+.45*own(4),uneven:.16*own(5)}
  let habit='',taken='',habitUntil=0,fidget=0,fidgetAt=0,talkRest=0
  const responseDelay=.06*cos(phase)
  const blinkCycle=4.08+.49*cos(phase)
  // Jitter one closure within each slot, leaving a gap at both ends.
  // Vary the interval independently of the much shorter lid movement.
  function eyelids(time){
    const clock=time+phase
    const cycle=Math.floor(clock/blinkCycle)
    const start=.44+.22*sin(7.3*phase+cycle*14.1)+.11*cos(phase+cycle*5.1)
    const pulse=clock-(cycle+start)*blinkCycle
    const t=pulse/(1+.13*sin(cycle*3.8+phase))
    return smooth(t,0,.075)-smooth(t,.098,.246)
  }
  root.userData.pose = ({
    time = 0, walk = 0, aim = 0, fire = 0, down = 0, wound = 0, wave = 0, impact, field, riflePitch=0, rifleYaw=0,
    reload = 0, cycleBolt = 0, bandage = 0, casualty = false,
    mouth, speechPose, mood = 0, fear = 0, grief = 0, working = false, seated = 0, duck = 0,
    acting,lookYaw=0,lookPitch=0,eyeTarget,listening=false,speaking=false,pace,gait,eating=false,serving=false,flinch=0,copy=false,
    holdingPaper=true,copyDepth=.51,
    carryingFlag=false,knock=0,accept=0,offeredHand,touching=null,farewell,call=0,waiting=false,resting=false,alert=false,alive=true,
    escort=Number(activity==='escort'),carried=Number(activity==='carried'),supportSide,between=false,propped=0,act=null,unarmed=false,charge=0,thrust=0,
    tone=calm,cold=0
  } = {}) => {
    // His rifle is leaning against something, and he has both hands to himself.
    const armed=style.armed && !unarmed
    const fall = down * down * (3 - 2 * down)
    // Work, care and rescue come as stage directions in metres (acts.js).
    const busy=act?smooth(act.weight,0,1):0
    if(busy){
      root.updateMatrix()
      floor.copy(root.matrix).invert()
      const place=point=>point && point.applyMatrix4(floor).toArray()
      direct(stage,act.name,time,{...act,phase,size:height,hip:blend(.84,seatedHip,sit),pace:pace??0,at:place(act.at),also:place(act.also)})
      duck*=1-busy
    }
    for(const limb of limbs) limb.astride=busy>.5 && !!stage.astride
    // On his front rather than his back, until he is up again.
    if(acts[act?.name]?.lie) front=!!acts[act.name].front
    else if(!down) front=false
    root.userData.props=busy?stage.props:null
    wrap.z=bandage
    let pain=THREE.MathUtils.clamp(wound,0,1)
    let lowHit=0
    if((falling && alive) || (!impact && wounded)){
      // A replay can reuse the same rig.
      falling=undefined
      wounded=false
      body.rotation.y=0
    }
    if(alive) lay=down
    if(impact){
      // Scripted casualties and the reverse animation when helping a
      // fighter up have no impact direction and use the original pose.
      // Whoever was on the ground already dies where he lies.
      if(armed && !alive && lay<.45){
        footing.travel=null
        falling??=combatFall({root,body,torso,head,limbs,prop,rounds,style,impact,gait,field,
          hemSwing,neckShift,expression})
        falling(down)
        source.set(-.11*impact.side,THREE.MathUtils.clamp(impact.height-.9,.09,.49))
        stain.value=pain*(.38+.62*smooth(down,0,.46))
        previousTime=time
        return
      }
      if(flinch>0){
        // Stun counts backwards from 260 ms. Load the knees a beat after
        // the shoulders and keep the existing bend on a follow-up hit.
        const age=1-flinch
        if(!wounded) pain*=smooth(age,0,.54)
        if(age>=.54) wounded=true
        flinch=smooth(age,0,.27)*(1-smooth(age,.27,1))
        lowHit=(1-smooth(impact.height,.68,1.28))*flinch
      }else wounded=true
    }
    const recoil=sin(PI*fall)
    const collapse=sin(PI*smooth(fall,0,.83))
    const live = 1 - fall
    const recovering=(casualty||bandage>=1) && bandage && alive && !impact
    const rise=recovering && down>0 ? 1-down : 0
    // Without a shot behind it, a collapse goes knees first: the hips sink
    // to the heels, then the back and head follow them down.
    const sinking=!recovering && !falling && !front && down>0 && down<1 ? 1-down : 0
    const folding=rise||sinking
    const pushUp=smooth(rise,.06,.5)-smooth(rise,.5,1)
    if(recovering) flinch=0
    const cycle = pace??(time * (young ? 10.7 : 7.6+.6*sin(phase)) + phase)
    const stride = THREE.MathUtils.clamp(walk,0,1)*live
    const step = sin(cycle) * stride
    const tremor = fear*.011*sin(time*18 + phase) + grief*.023*sin(time*8.5 + phase)
    const frameTime=time-previousTime
    const elapsed=Math.max(0,Math.min(.18,frameTime))
    previousTime=time
    if(gait){
      running=gait.run
    }else if(pace!==undefined && previousPace!==undefined && elapsed>0 && frameTime<.18 && stride>.01){
      const delta=pace-previousPace
      const cadence=Math.abs(Math.atan2(sin(delta),cos(delta)))/elapsed
      const speed=smooth(cadence,young?11.2:8.4,young?14:11.4)
      running+=(speed-running)*(1-Math.exp(-elapsed*10))
    }else if(stride<.01 || frameTime>=.18 || pace===undefined){
      running=0
    }
    previousPace=pace
    const sprint=(gait?running:Math.max(running,smooth(walk,1,1.4),fear*.66))*stride
    const reset=frameTime<0 || frameTime>=.18 || gait!==motion.gait
    motion.gait=gait
    const breath=advanceBody(motion,gait,time,elapsed,reset,stride,sprint,fear)*live
    const slung=busy*Number(!!acts[act?.name]?.sling)
    // Shoulder support between two adults about half a metre apart.
    // supportSide points at the other actor in this actor's local frame.
    const assistEase=reset?1:1-Math.exp(-elapsed*9)
    helping=blend(helping,clamp(escort,0,1),assistEase)
    supported=blend(supported,clamp(carried,0,1),assistEase)
    const partnerSide=supportSide==null ? (supported>.001?-1:1) : Math.sign(supportSide)||1
    const carry=helping*live
    const supportedWalk=supported*live
    const paired=Math.max(carry,supportedWalk)
    const injured=activity==='injured'
    const severity=Math.max(injured?1:0,pain*.83,bandage*(casualty?.62:.36),supportedWalk)
    limp=blend(limp,severity,reset?1:1-Math.exp(-elapsed*(severity>limp?11:3)))
    const guard=limp*live
    const soreSide=supportedWalk>.01?-partnerSide:impact?-Math.sign(impact.side || 1):bias>0?1:-1
    const wince=guard*stride*smooth(soreSide*sin(cycle-.68),-.15,.94)
    const follow=1-Math.exp(-elapsed*6)
    const attending=role==='lee'||role==='mentor'
    if(attending){
      const settle=reset?1:follow
      concern=blend(concern,Number(!!acting?.concern),settle)
      startle=blend(startle,Number(!!acting?.listening),settle)
      strap=blend(strap,Number(!!acting?.strap),settle)
      clutch=blend(clutch,Number(!!acting?.clutch),settle)
      showHands=blend(showHands,Number(!!acting?.showHands),settle)
      // Drop the eyes to the hand before the wrist has finished rising.
      lookPitch+=.41*showHands-.09*startle
      lookYaw=blend(lookYaw,.24,showHands)
    }
    work+=(Number(working&&(!listening||role==='father'))-work)*follow
    handTalk+=(Number(!!speaking)-handTalk)*follow
    // A street speaker can switch to "listening" in every silent gap
    // in the recording. Don't acknowledge a new turn on every syllable.
    const hearing=listening&&!speaking&&alive
    responseAge+=elapsed
    listen+=(Number(!!hearing)-listen)*follow
    if(listen<.04) canReact=true
    if(canReact && listen>.52){
      if(responseAge>.95) responseAge=0
      canReact=false
    }
    meal=blend(meal,Number(eating),reset?1:follow)
    if(gait?.sit!==undefined) sit=Math.max(gait.sit,meal)
    else sit+=(Math.max(seated,Number(eating))-sit)*follow
    const bite=serving?0:meal*(1-handTalk)*(.5+.5*sin(time*2.13+phase))**2
    const offer=serving?.5+.5*sin(time*2.1):0
    const spoonX=.09+.05*(1-bite),spoonY=.244+.345*bite+.08*offer,spoonZ=.41-.15*bite+.1*offer
    // Anybody may be handed his supper.
    if(eating && !bowl) serve()
    if(bowl){
      if(sharedPortion) sharedPortion.visible=!serving
      spoon.visible=bowl.visible=meal>.08
      spoon.rotation.x=.28*(1-bite)
      spoon.scale.setScalar(meal)
      bowl.scale.setScalar(meal)
    }
    const tending=activity==='tend'||activity==='search'
    const reachForward=tending||activity==='serve'||activity==='merchant'
    const workPhase=time*(2+.32*sin(phase))+phase+.42*sin(time*.78)
    const workCycle=.5+.5*sin(workPhase)
    const workSide=sin(.79*time+phase)
    const stroke=hoe?smooth(workCycle,0,.84):0
    const bow=hoe ? .14+.27*stroke :
      tending ? .35+.58*workCycle : reachForward ? .16*workCycle : 0
    const bendAtWaist=(injured?.14+.035*breath:work*bow)+.088*wince+.105*carry+.163*supportedWalk*(1-propped)
    const neckRate=acting?(role==='mentor'?3.9:6.7):6
    turn+=(lookYaw-turn)*(1-Math.exp(-elapsed*neckRate))
    if(attending) shoulderTurn=blend(shoulderTurn,acting?turn:0,reset?1:1-Math.exp(-elapsed*3.7))
    tilt+=(lookPitch-tilt)*follow
    // Explicit speech envelopes take precedence, including silent pauses.
    const syllable=sin(time*22+phase+1.37*sin(time*6.7))
    const speech=mouth??(handTalk*(.34+.28*syllable+.12*sin(time*9+phase)))
    // Follow the audio envelope at two rates. Pick a vowel shape only at
    // a new onset, keeping sustained sounds and silent pauses stable.
    const energy=Number.isFinite(speech) ? THREE.MathUtils.clamp(speech,0,1) : 0
    if(reset){
      speechEnergy=jaw=energy
      shape=vowel=speechPose?.shape??0
      speechStress=articulationAge=0
    }
    const onset=energy-speechEnergy
    articulationAge+=elapsed
    if(onset>.115 && articulationAge>.094){
      shape=sin(13.1*time+phase+1.6*sin(4.2*time))
      articulationAge=0
    }
    speechEnergy+=onset*(1-Math.exp(-elapsed*48))
    jaw+=(speechEnergy-jaw)*(1-Math.exp(-elapsed*(speaking?21:34)))
    // Loud lines can saturate the scalar input across several syllables.
    // Restore a little variation only during those plateaus.
    const plateau=smooth(jaw,.73,.99)*smooth(articulationAge,.095,.2)
    const opening=(.58*jaw+.42*speechEnergy)*(1-plateau*(.22+.15*syllable))
    const attack=Math.max(0,speechEnergy-jaw)
    // Blend through a neutral vowel between a purse and a spread, even
    // if two sharp attacks arrive before the jaw has returned to rest.
    vowel+=((speechPose?.shape??shape)-vowel)*(1-Math.exp(-elapsed*22))
    // Lips can seal faster than the chin recovers. Bound all speech
    // shapes by the current sound, even mid-line or during a hand gesture.
    const jawTravel=mouth==null&&!speaking ? 0 : opening
    const voiced=Math.min(jawTravel,Math.sqrt(speechEnergy*Math.max(0,energy-.012)))*(1-(speechPose?.seal??0))
    const rounding=THREE.MathUtils.clamp(vowel+.18*syllable*plateau,0,1)*Math.min(1,voiced*1.32)
    const spread=Math.min(voiced,Math.max(0,-vowel)*voiced+.52*attack)
    // Cheeks and brows follow phrase stress more slowly than the lips.
    const tension=.48*voiced+.52*spread-.24*rounding
    speechStress+=(tension-speechStress)*follow
    // An acknowledgment starts at the change of speaker. The brows
    // react first and the chin dips a fraction of a second later.
    const notice=smooth(responseAge,0,.16)-smooth(responseAge,.18,.55)
    const nod=.087*(smooth(responseAge,.13,.32)-smooth(responseAge,.32,.67))*(1-grief)
    const {sorrow,anger,joy,ask,force}=tone,dread=tone.fear
    const emphasis=handTalk*(.47*sin(time*4.1+phase)+jaw*.52)*(1-.7*sorrow)*(1+.7*force)
    // The hands join in for a phrase and then forget about it. A shout needs them.
    talkRest=smooth(sin(time*.83+phase*3.1)+.6*sin(time*.37+phase)+1.1*force-.9*sorrow,-.25,.45)
    const settleWeight=Math.tanh(1.8*sin(time*(.68+.1*bias)+phase+.53*sin(.91*time+phase)))
    const restWeight=role==='mentor'?.037*settleWeight-.014*concern:.006*settleWeight+.05*contrapposto
    const shift=restWeight*live*(1-stride)*(1-.65*aim)*(1-meal)*(1-sit)
    const free=live*(1-stride)*(1-meal)*(1-handTalk)*(1-work)*(1-fear)*(1-grief)*(1-aim)*(1-paired)
    easeRest+=(Number(resting)-easeRest)*follow
    vigilance+=(Number(alert||waiting)-vigilance)*follow
    // Long spells of standing idle, broken by looser ones.
    const atEase=busy?0:smooth(free*(1-wave)*(1-duck)*(1-call)*(1-pain)*(1-vigilance),.55,.95)
    if(habits.length && (time>=habitUntil || habitUntil-time>40)){
      const roll=Math.abs(sin(Math.floor(time*3)*12.9+phase*78.2))*43.7%1
      const choice=cold>.65 && !activity?winter:habits
      habit=roll<(cold>.65?.12:.3)?'':choice[Math.floor((roll-.12)/.88*choice.length)]
      habitUntil=time+(habit==='blow'||habit==='rub'?4:habit?13:6)+(habit==='blow'||habit==='rub'?3:17)*(roll*7.3%1)
    }
    // Let go of one before taking up the next.
    if(repose<.03) taken=habit
    const idleHands=taken && taken===habit?atEase:0
    repose+=(idleHands-repose)*(reset?1:1-Math.exp(-elapsed*(idleHands?2.6:4)))
    if(reset) taken=habit,repose=habit?atEase:0
    // Something itches, about twice a minute.
    if(time>fidgetAt+2.2 || fidgetAt-time>60){
      fidget=Math.floor(Math.abs(sin(Math.floor(time)*7.1+phase*31))*fidgets.length*.999)
      fidgetAt=time+11+24*Math.abs(sin(time*3.3+phase))
    }
    const gesture = wave * live
    const ready=vigilance*free
    const weight=sin(time*(.87+.13*cos(phase))+phase+.62*sin(.51*time+phase))
    const adjust=free*(1-gesture)*(.5+.5*sin(time*(1.14+.18*cos(phase))+phase))**3
    const signal=call*live
    const labored=alive?fall*(.5+.5*sin(time*3.67+phase)):0
    // The game drops aim to .2 on the last shot. Keep the stock in
    // contact through the impulse and let the shoulder release last.
    const loadingRound=(smooth(reload,0,.23)-smooth(reload,.78,1))*live
    const operating=(smooth(cycleBolt,0,.25)-smooth(cycleBolt,.72,1))*live
    const handling=loadingRound+operating
    const kick=armed?fire*live*(1-smooth(fire,.72,1)):0
    const absorb=4*kick*(1-kick)
    const actionPhase=reload||cycleBolt
    if(armed){
      const engaged=fire>0 || actionPhase>0 && actionPhase<1
      const requested=engaged?1:aim
      const speed=engaged?42:requested>mount?15:7
      if(!reset){
        // Limit the sweep of the long barrel as the fighter checks a
        // lane. If a shot arrives mid-stride, get on line immediately.
        const change=(requested-mount)*(1-Math.exp(-elapsed*speed))
        mount+=clamp(change,-(2.1+showHands)*elapsed,(engaged?8:2.45)*elapsed)
      }else mount=requested
    }
    const raise = (armed?mount:aim) * live*(1-paired)*(1-slung)
    const brace=armed?smooth(raise,.08,.69)*(1-sit):0
    const cheekWeld=armed?smooth(raise,.39,.94)*(1-.95*handling)*(1-sit):0
    const contact=Math.max(Math.min(1,listen+handTalk),signal,raise)
    const loading=cos(2*(cycle-PI/2-.23))
    const hitSide=impact?.side??1
    // A right-handed stance leads with the left boot. The split stays
    // planted while the knees take the load, then folds into the stride.
    const standing=live*(1-sit)
    const stance=armed?standing*(1-smooth(stride,0,.64))*(1-paired):0
    const pivot=smooth(Math.abs(motion.lead),.03,.27)*(1-smooth(gait?.speed??0,.18,.86))*standing
    const effort=motion.effort*standing
    const check=motion.drive*standing
    const lateral=(motion.bank+.26*motion.lateral)*standing
    const swivel=motion.lead*standing*(1-.89*brace)
    // During a pivot, load the foot opposite the one in recovery. While
    // travelling, the support side changes just after heel contact.
    const [leftBoot,rightBoot]=footing.feet
    const balance=clamp(((leftBoot.lift??0)-(rightBoot.lift??0))*22,-1,1)
    motion.support+=(balance*pivot-motion.support)*(1-Math.exp(-elapsed*15))
    const crouch=(impact && impact.height<.9?.23:.157)*collapse+.035*pain*live+(armed?.49:.37)*duck+.056*lowHit
      +stance*(.021*footing.ready+.035*brace+.014*absorb)+.013*brace*stride
      +.029*pivot+.04*Math.abs(check)+.04*Math.abs(lateral)
      +.047*wince+.05*carry+.076*supportedWalk*(1-propped)+(busy?busy*stage.crouch:0)
    const transfer=(.034*manner.sway-.019*sprint)*stride*sin(cycle-1.53)*(1-pivot)
      +.036*motion.support*standing-.023*lateral-.023*soreSide*guard+.017*partnerSide*carry
    const stepping=gait && alive && !fall && sit<.001
    // Visibility changes and checkpoint replays can reuse the rig.
    footing.fresh=footing.travel!==gait || frameTime>=.18 || frameTime<0
    footing.travel=stepping?gait:null
    footing.dt=elapsed
    footing.duck=duck
    footing.soreSide=soreSide
    footing.limp=guard
    if(armed){
      // The feet go back to standing easy long after the last shot.
      const set=Math.max(brace,duck,smooth(vigilance,.3,1)*.5)
      footing.ready=reset?set:blend(footing.ready,set,1-Math.exp(-elapsed*(set>footing.ready?9:.4)))
    }
    if(stepping) stanceGrade(footing,root,field)
    // Nobody stands on both legs. For a while one hip carries the weight, the
    // other drops with its knee loose and its foot ahead, then they change over.
    const ease=standing*(1-smooth(stride,0,.3))*(1-duck)*(1-paired)*(1-busy)*(1-brace)*(1-pain)*(armed?.55:1)
    const onLeg=Math.tanh(7*sin(time*(.15+.03*bias)+phase*2.3))
    easy+=(ease-easy)*(reset?1:1-Math.exp(-elapsed*3))
    contrapposto=easy*onLeg
    for(const limb of limbs){
      const loose=Math.max(0,-limb.side*contrapposto)
      limb.boot.loose=blend(limb.boot.loose??0,loose,reset?1:1-Math.exp(-elapsed*2.2))
      limb.drop=.005*easy-.021*loose
      limb.stagger=easy*(limb.side*bias>0?.026:-.018)+.03*loose
      limb.open=.17*loose+manner.toe
    }
    const hipHeight=gaitPose(limbs,style,cycle,stride,sprint,gait,shift+transfer,sit,fall,bendAtWaist,crouch,stance,
      stepping?footing:null)
    body.rotation.x=folding ? -.5*PI*(1-smooth(folding,.02,.56)) : -PI / 2 * fall+.12*recoil
    const pelvis=folding ? blend(.157,hipHeight,smooth(folding,.28,1)) :
      hipHeight*cos(body.rotation.x)+.157*fall
    const ground=stanceFloor(root,gait)*live
    const depth=folding ? -.34*(1-smooth(folding,.18,.75)) : -.34*fall
    body.position.set(height*(transfer+shift),height*pelvis+ground,height*depth)
    if(folding) riseLegs(limbs,folding,body,pelvis,depth,transfer+shift,build)
    if(front) body.rotation.x*=-1,body.position.z*=-1
    // The hips ride along the ground ahead of the trailing boots.
    if(busy && stage.trail) body.position.z=blend(body.position.z,-.57*height,busy)
    if(busy && stage.brace){
      // The weight has to be over his boots, so the hips go out behind them.
      const [back,wide,split]=stage.brace
      body.position.z-=busy*back*height
      for(const limb of limbs){
        limb.dx+=busy*limb.side*wide
        limb.dz+=busy*(back+limb.side*split)
        stridePose(limb,hipHeight,0,0,undefined,limb.side*(.08+.3*busy))
      }
    }
    const counterSwing=stride*sin(cycle-.24+.44*sprint)*(1-.72*paired)
    const lean=(.061+.013*bias)*stride+.17*sprint+.097*pain*live+.067*guard+.22*collapse
      +.17*check+.06*effort+.055*pivot
    const twist=(.106+.098*sprint)*counterSwing*(1-.76*raise)+free*(.34*(turn-shoulderTurn)+.09*weight)+.16*signal
      +.41*shoulderTurn*standing*(1-brace)
      +.52*swivel-.13*lateral*(1-brace)
    const roll=.031*counterSwing-.27*transfer-.24*lateral
      +soreSide*(.054*guard+.092*wince)-partnerSide*(.071*carry+.091*supportedWalk*Number(!between))
    torso.rotation.set(
      (slump+(manner.back+.03*cold)*(1-raise)*(1-sprint)+.09*sorrow-.03*joy+.045*force*(1-raise))*live+lean+.019*loading*stride+(.011+effort*.026)*breath+grief*.23+tremor+bendAtWaist+.075*emphasis-.34*flinch*(1-1.7*lowHit),
      twist+emphasis*.11+.13*recoil*sin(phase)+.19*work*workSide, roll+.012*breath+shift+.09*fall*sin(phase)+.17*flinch+.067*pain*live
    )
    if(farewell){
      settling+=(1-settling)*(reset?1:1-Math.exp(-elapsed*1.9))
      resigned+=(Number(!alive)-resigned)*(reset?1:1-Math.exp(-elapsed*1.3))
      // Shallow breaths and a shiver that eases once the wool is on him.
      shallow=(1-resigned)*sin(time*1.9+.35*sin(time*.7))
      const cold=(1-resigned)*(1-.75*smooth(farewell.age??0,beats.lay,beats.rest+1.5))
      torso.rotation.x+=settling*.022*shallow+.0045*cold*sin(time*31)*(.5+.5*sin(time*2.1))
      torso.rotation.z*=1-.8*settling
    }else settling=resigned=0
    torso.rotation.x+=.094*ready+.057*easeRest*free+.086*signal-.048*labored+.57*duck
    torso.rotation.x+=.042*concern+.057*showHands-.031*startle
    torso.rotation.z+=.049*strap-.027*clutch
    torso.rotation.x+=.56*pushUp
    // Bring the chest over the feet while the hips travel.
    const poised=4*sit*(1-sit)*live
    torso.rotation.x+=.46*poised
    if(sinking){
      // The chest curls over the buckling knees before it goes over.
      const buckle=smooth(sinking,.3,.66)-smooth(sinking,.72,1)
      torso.rotation.x+=.52*buckle
      torso.rotation.z+=.16*buckle*(bias>0?1:-1)
    }
    torso.rotation.y-=.21*pushUp
    torso.rotation.z+=.12*pushUp
    // Shift the shoulders into the bend as the outside foot takes the weight.
    torso.rotation.z+=(gait?.bank||0)*stride*(.55+.55*sprint)*(1-sit)
    if(impact){
      torso.rotation.x+=lowHit*.41
      torso.rotation.y+=hitSide*(.44*flinch+.19*recoil)
      torso.rotation.z+=.17*flinch*(hitSide-1)+.12*hitSide*fall
    }
    torso.rotation.z+=.012*weight*free+.042*labored-(.062+.012*bias)*contrapposto
    torso.rotation.y+=.05*contrapposto*easy
    if(style.incline){
      torso.rotation.x+=style.incline*free
      torso.rotation.z+=style.cant*free
    }
    if(charge){
      torso.rotation.x+=charge*(.2+.24*thrust)
      torso.rotation.y-=charge*(.42-.5*Math.max(0,thrust))
    }
    if(armed){
      torso.rotation.x+=brace*(.146-.047*stride-.06*loadingRound)-.067*absorb-.023*kick
      torso.rotation.y-=brace*(.39-.1*stride-.19*loadingRound+.021*bias)+.043*absorb
      torso.rotation.z+=brace*.072-.048*handling+.035*absorb
    }
    if(busy){
      torso.rotation.x+=busy*(stage.bow+stage.raise)
      torso.rotation.y+=busy*stage.twist
      torso.rotation.z+=busy*stage.lean
    }
    hemSwing.z=sit
    if(armed || role==='friend'){
      const tug=.039*counterSwing-.067*check-.072*swivel-.021*shoulderTurn
      settleBag(motion,bagSwing,tug*standing,elapsed,reset)
    }
    if(chima){
      chima.position.set(0,.26,0).applyQuaternion(torso.quaternion)
      chima.rotation.set(.014*sin(2*cycle-.8)*stride,-.054*counterSwing,.032*step+shift*.35)
      // Distances in skirt space, after the foot solver has planted the soles.
      const [left,right]=limbs
      skirtFrame.copy(torso.quaternion).invert().multiply(chima.quaternion)
      const lead=Math.max(left.dz,right.dz)-chima.position.z
      const trail=chima.position.z-Math.min(left.dz,right.dz)
      chima.morphTargetInfluences[0]=sit
      chima.morphTargetInfluences[1]=Math.max(0,lead-.096+.044*sprint)*stride
      chima.morphTargetInfluences[2]=Math.max(0,trail-.13+.073*sprint)*stride
      chima.scale.set(1+.22*Math.abs(gait?.across??0)*stride,1-.062*sprint,1+.035*stride)
    }
    head.rotation.set(
      -.71*lean-.016*loading*stride+.015 * breath - .073 * gesture - (young ? .095 : 0) * live + .082 * fall + grief*.21 + tilt + nod + emphasis*.135+meal*(.22-.15*listen*(1-bite))*(1-handTalk)-bite*.17,
      -.79*twist+sin(time * .93 + phase) * (.115-.091*contact) * live * (1 - raise) + .48 * fall + turn + .91*swivel,
      -.66*roll+.024 * breath + .053 * gesture + tremor + .05*mood + .045*listen
    )
    head.rotation.x+=.24*easeRest*free-.085*ready-.12*labored+(manner.chin-.6*manner.back)*(1-raise)*live
    // Bad news is told to the ground, and only the end of it to somebody's face.
    const away=sorrow*live*smooth(sin(time*.71+phase*2)+.35*sin(time*1.9+phase),-.35,.35)*(1-raise)
    head.rotation.x+=.09*sorrow+.2*away-.04*anger-.05*ask-.05*joy*jaw
    head.rotation.y+=.16*away*(bias>0?1:-1)
    head.rotation.z+=.06*ask*(bias>0?1:-1)
    head.rotation.z+=.055*contrapposto+.02*bias*easy
    head.rotation.z+=.065*concern-.064*strap*(1-startle)
    if(style.incline){
      head.rotation.x-=style.incline*.76*free
      head.rotation.z-=style.cant*.64*free
    }
    if(leaflet){
      leaflet.visible=copy>.38 && !!holdingPaper
      leaflet.position.set(0,.13+.28*copy,.18+(copyDepth-.18)*copy)
    }
    if(copy) head.rotation.x+=.32*copy
    if(injured) head.rotation.x-=.28*accept
    if(farewell){
      // He watches the coat being opened, then looks back at his friend.
      const age=farewell.age??-1
      const watching=smooth(age,.5,1.2)*(1-smooth(age,beats.draw,beats.release))
      head.rotation.x+=settling*(1-.7*resigned)*(.23+.1*watching)
      head.rotation.y=blend(head.rotation.y,farewell.side*(.34-.12*watching+.1*resigned),settling)
      head.rotation.z+=settling*farewell.side*.06*resigned
    }
    if(busy){
      head.rotation.x+=busy*(stage.nod-.2*stage.raise)
      head.rotation.y+=busy*stage.look
    }
    head.rotation.x+=.122*wince+.235*supportedWalk*(between?1.5-propped:1)-.047*carry+.28*recoil*Number(recovering)
    head.rotation.y+=partnerSide*(.27*carry-.13*supportedWalk)
    head.rotation.z+=partnerSide*(.127*carry-.19*supportedWalk)
    if(activity==='read') head.rotation.x+=.42*work
    if(reachForward){
      head.rotation.x+=work*(hoe ? .4-.16*stroke : tending ? -.18 : .21+.13*workCycle)
      head.rotation.y+=.12*work*workSide
      if(hoe) head.rotation.y-=.28*work
    }
    head.rotation.x+=.16*pain*live+.17*recoil+.31*loadingRound+.08*operating-.23*duck
    if(impact && flinch) head.rotation.z-=.106*hitSide*flinch
    head.rotation.y+=.12*fall*sin(phase)
    if(armed){
      // Bring the cheek to the comb. Lift clear of the bolt on its
      // rearward stroke, following the clip with the eyes and chin.
      head.position.set(-.039*cheekWeld,.568-.044*cheekWeld,.014+.036*cheekWeld-.013*operating)
      neckShift.set(-.051*cheekWeld,-.042*cheekWeld,.031*cheekWeld-.013*operating)
      head.rotation.y+=brace*(.4-.1*stride-.19*loadingRound)-.114*loadingRound
      head.rotation.x-=.094*brace+.049*absorb-.045*cheekWeld
      head.rotation.z+=.227*cheekWeld
    }
    // Lead the neck into a turn. During contact, counter the residual
    // head sway, nods and speech emphasis to keep looking at the partner.
    const yawError=lookYaw-head.rotation.y-torso.rotation.y
    const pitchError=head.rotation.x+torso.rotation.x-lookPitch
    const fixation=Math.floor(time*1.32+.31*sin(time*1.8+phase)+phase)
    const level=cos(fixation*17+phase)
    const glance=sin(fixation*5.1+phase+3*level)
    const focus=.017-.013*contact+.009*fear
    const attend=contact*(1-grief)*(1-pain)
    const aside=handTalk*(1-jaw)*smooth(level,.68,.98)
    const glanceX=(focus+.019*aside)*glance
    const glanceY=focus*.43*level
    let across=.145*blend(lookYaw-turn,yawError,contact)+glanceX+.044*swivel
    const lower=.03*away+.024*meal*(1-contact)+.019*grief+.012*work+.006*listen*Math.max(0,-level)
    // The shorter actors look up to an adult even at the neck's pitch
    // limit. Leave the small fixations and glances around that target.
    const upward=young?.014:skirt?.009:.004
    let vertical=.142*blend(tilt-lookPitch,pitchError,attend)+glanceY-lower+upward*attend
    // The heading from the feet misses at arm's length, especially when
    // seated or leaning over a wound. Solve from between the posed eyes.
    const lock=eyeTarget && !armed && !copy ? (1-bite)*(1-work)*(1-grief)*(1-duck)*(1-busy)*(1-away) : 0
    if(lock || Math.abs(neckYaw)+Math.abs(neckPitch)>.0001){
      let yaw=0,pitch=0
      if(lock){
        torso.worldToLocal(target.copy(eyeTarget)).sub(head.position)
        direction.copy(target).applyQuaternion(rotation.copy(head.quaternion).invert()).sub(eyeCenter)
        // Give small corrections to the eyes alone. Ease larger turns
        // into the neck without erasing an answering nod or a head tilt.
        const x=Math.atan2(direction.x,direction.z)
        const y=Math.atan2(-direction.y,Math.hypot(direction.x,direction.z))
        yaw=THREE.MathUtils.clamp(x*.74*smooth(Math.abs(x),.09,.31),-.29,.29)
        pitch=THREE.MathUtils.clamp(y*.84*smooth(Math.abs(y),.06,.23),-.59,.45)
      }
      neckYaw+=(yaw*lock-neckYaw)*follow
      neckPitch+=(pitch*lock-neckPitch)*follow
      head.rotation.y=THREE.MathUtils.clamp(head.rotation.y+neckYaw*live,-1,1)
      head.rotation.x=THREE.MathUtils.clamp(head.rotation.x+neckPitch*live,-.76,.83)
      if(lock){
        direction.copy(target).applyQuaternion(rotation.copy(head.quaternion).invert()).sub(eyeCenter).normalize()
        across=blend(across,.145*direction.x+glanceX,lock)
        vertical=blend(vertical,.142*direction.y+glanceY,lock)
      }
      // Carry the upper neck with the skull so it can't poke through
      // the mouth as the chin lifts. The collar stays on the shoulders.
      neckShift.set(0,.095,0).applyQuaternion(head.quaternion)
      neckShift.y-=.095
      neckShift.multiplyScalar(smooth(Math.abs(neckPitch),0,.16))
    }else if(!armed) neckShift.set(0,0,0)
    chinPoint.set(0,-.013,.095).applyQuaternion(head.quaternion).add(head.position)
    const snap=1-Math.exp(-elapsed*42)
    gazeX+=(THREE.MathUtils.clamp(across,-.054,.054)-gazeX)*snap
    gazeY+=(THREE.MathUtils.clamp(vertical,-.032,.029)-gazeY)*snap
    sight.set(gazeX,gazeY)

    // A smile lifts the cheek and lower lid. Grief draws the inner brows
    // together, fear exposes more iris, and the lookout narrows his eyes
    // to search the road before recognizing a runner.
    if(tears) tears.visible=grief>.42||fear>.8&&role==='friend'
    const watch=vigilance*(1-signal)
    const smile=Math.max(0,mood,.85*joy*(1-sorrow))*(.92+.12*breath+.18*listen)
    const ache=Math.max(grief,.8*sorrow)*(.83+.17*breath)
    const effortful=busy && busy*stage.strain
    const strain=Math.max(pain,flinch,.35*guard+.51*wince,effortful)
    // On hearing a reply, let the lower lids gather after the brow
    // flash. Alarm holds the eyes open, grief keeps the inner brow high.
    const response=responseAge-responseDelay
    const settle=listen*live*(smooth(response,.14,.32)-.8*smooth(response,.36,.74))
    const gather=settle*(1-fear)*(1-strain)
    const lift=1.8*speechStress+2.5*notice+.8*listen+2.8*signal+1.7*startle
    const inner=Math.min(9,lift+8.4*ache+7.4*Math.max(fear,.7*dread)-13*anger-1.6*force+2.4*ask-4*strain-3.6*watch+3.6*smile-3.8*cheekWeld
      +settle*(2*ache+1.4*fear-.84))
    const outer=lift-3.2*ache+1.5*fear+2.6*ask+1.2*anger-1.4*strain-.9*watch+.36*smile-settle*(.7+1.5*ache)-.64*cheekWeld
    const cheek=1.3*smile+.56*ache+.38*strain+.48*speechStress+gather*(.26+.31*smile)
    const natural=eyelids(time)
    const eyesClosing=farewell ? blend(.16,1,resigned) : role==='lee' && down<1 ? fall*.4 : fall
    const squint=Math.max(pain*.32+flinch*.48,.4*effortful,.29*wince+.4*supportedWalk,grief*(.37+.13*breath),.16*smile+.13*watch,.17*cheekWeld+.42*absorb)
    const restingLid=squint+.2*anger+.1*sorrow-(style.skirt||style.young?.13:.05)-.21*Math.max(fear,.7*dread)-.05*ask-.07*signal-.065*notice+.096*speechStress+gather*(.135+.1*smile)-.07*smile
    const blink=blend(restingLid,1,Math.max(eyesClosing,natural))
    const lidLift=(gazeY*46+1.36*cheek+.51*gather)*(1-blink)
    reaction.set(inner+3.4*concern,outer-1.9*concern,lidLift,cheek)
    // Breath changes cheek tension without moving the closed lip line.
    const feeling=Math.max(mood,.75*joy*(1-sorrow))-.16*grief-.29*pain-.22*concern-.42*sorrow-.26*anger-.35*dread*(1-fear)
    // Keep the sighting eye open, narrowing the other as the rifle seats.
    const sideDelay=(bias*(.12*natural+.04*gather-.024*notice)+.19*cheekWeld)*(1-blink)
    articulation.set(sideDelay,spread,jawTravel,role==='lee'?blend(bias,1,Math.max(0,mood)):bias)
    expression.set(blink,Math.max(voiced,.61*bite),feeling,rounding)
    if(impact){
      source.set(-.11*hitSide,THREE.MathUtils.clamp(impact.height-.9,.09,.49))
    }
    stain.value=impact?pain*(1-.62*flinch):pain
    if(overcoat){
      overcoat.mesh.visible=!!farewell
      rolledCoat.visible=!farewell && fall<.2 && !style.plain
    }
    let onBolt=0, fetchClip=0, seatClip=0
    // Let the trigger hand take the rifle's weight before releasing the
    // fore-end. Combat, injury and a seated meal take both hands back.
    const freeHand=Math.max(strap,showHands)*standing*(1-brace)*(1-paired)*(1-duck)
    if(busy){
      // Fix the hands to the ground, whatever the back is doing.
      body.updateMatrix()
      torso.updateMatrix()
      toChest.multiplyMatrices(body.matrix,torso.matrix).invert()
    }
    if (prop) {
      prop.visible=!unarmed && meal<.14 && (!down || casualty)
      // Aim in the pelvis frame so the barrel doesn't follow the turned
      // shoulders. Rotate about the buttplate instead of the trigger.
      const lag=stride*sin(cycle-.62)
      const settle=stride*cos(2*cycle-.91)
      const pitch=.005*breath+.094*kick-.019*absorb-.145*(1-raise)
        +.133*loadingRound-.061*operating+.59*duck+.022*settle+riflePitch*cheekWeld
      const yaw=rifleYaw+.008*breath+.021*lag+.043*operating+.46*loadingRound+.014*absorb
      sightLine.set(pitch,PI+yaw,-.028-.174*operating-.34*loadingRound)
      rotation.copy(torso.quaternion).invert()
      prop.quaternion.setFromEuler(sightLine).premultiply(rotation)
      rotation.copy(prop.quaternion)
      prop.rotation.set(-.31+.036*settle+.08*ready+.087*check,PI+1.23-.13*ready+.077*lag-.29*swivel,-.13+.055*lag)
      prop.quaternion.slerp(rotation,brace)
      prop.position.set(-.265-.023*lag,.286+.053*ready+.018*free*weight-.014*settle,.187+.019*lag)
      if(freeHand){
        prop.rotation.x-=.22*freeHand
        prop.position.x-=.045*freeHand
        prop.position.y-=.043*freeHand
      }
      target.set(-.128+.036*cheekWeld-.077*loadingRound,
        .546+.024*cheekWeld-.158*loadingRound-.025*operating-.075*(1-raise),
        .077+.072*loadingRound-.03*kick)
      prop.position.lerp(target,brace)
      if(charge){
        // Butt at the hip and the point at the other man's throat. It draws
        // back before it goes in, and that is the moment to be elsewhere.
        rotation.copy(torso.quaternion).invert().multiply(lunge.setFromEuler(sightLine.set(.27-.09*Math.max(0,thrust),PI+.05,-.12)))
        prop.quaternion.slerp(rotation,charge)
        prop.position.lerp(target.set(-.19+.05*thrust,.2+.17*Math.max(0,thrust),.02+.17*thrust),charge)
      }
      if(busy && stage.rifle){
        target.fromArray(stage.rifle).applyMatrix4(toChest)
        rotation.setFromUnitVectors(muzzle,direction.fromArray(stage.rifle,3).transformDirection(toChest))
        prop.position.lerp(target,busy)
        prop.quaternion.slerp(rotation,busy)
      }
      prop.position.sub(target.set(0,0,buttZ).applyQuaternion(prop.quaternion))
      const back=Math.max(paired,slung)
      if(back){
        // Sling the rifle along the outer edge of the pack, leaving the
        // inside shoulder and both hands free to bear the other person.
        rotation.setFromEuler(sightLine.set(1.35,0,-partnerSide*.08))
        prop.quaternion.slerp(rotation,back)
        prop.position.lerp(target.set(-partnerSide*.217,.248,-.165),back)
      }
      if(casualty && fall){
        // Rest across the belt until the fighter has a hand on the stock.
        const resting=smooth(fall,.12,.74)
        rotation.setFromEuler(sightLine.set(-.14,-PI/2,-.06))
        prop.quaternion.slerp(rotation,resting)
        prop.position.lerp(target.set(-.195,.09,.186),resting)
        if(rise){
          // Lift the rifle over the folding knees. The support hand
          // follows the fore-end while the trigger hand pushes off.
          const gather=smooth(rise,.18,.4)-smooth(rise,.56,.82)
          rotation.setFromEuler(sightLine.set(.27,-1.79,-.13))
          prop.quaternion.slerp(rotation,gather)
          prop.position.lerp(target.set(.04,.52,.241),gather)
        }
      }

      // Unlock, draw back, run forward, lock. On the fifth shot the
      // action stays open while the right hand fetches a fresh clip.
      onBolt=reload?smooth(reload,0,.09)-smooth(reload,.9,1)
        :smooth(cycleBolt,0,.17)-smooth(cycleBolt,.87,1)
      const unlock=reload?smooth(reload,.08,.16)-smooth(reload,.84,.92)
        :smooth(cycleBolt,.15,.27)-smooth(cycleBolt,.76,.89)
      const pull=reload?smooth(reload,.15,.25)-smooth(reload,.74,.85)
        :smooth(cycleBolt,.26,.46)-smooth(cycleBolt,.54,.76)
      bolt.rotation.z=1.15*unlock
      bolt.position.set(0,.01,-.02+.105*pull)
      fetchClip=smooth(reload,.24,.37)-smooth(reload,.4,.54)
      seatClip=smooth(reload,.4,.54)-smooth(reload,.64,.74)
      const press=smooth(reload,.55,.635)
      rounds.visible=reload>.394 && reload<.635
      rounds.position.set(.006,.031+.088*fetchClip-.064*press,-.104)
    }
    // Let the load lag the step and stay nearly level as the jacket
    // twists. The same transform drives both palms, even during speech.
    if(load){
      load.visible=alive&&!down&&meal<.01
      const lift=.045*work*workCycle+.029*handTalk+.047*sit
      load.position.set(-.026*counterSwing+.022*work*workSide,
        .167+lift+.009*breath-.012*stride*sin(2*cycle-.72),.345+.058*work*workCycle+.035*stride)
      load.rotation.set(-.83*torso.rotation.x+.028*step,
        -.55*torso.rotation.y+.07*work*workSide,-.74*torso.rotation.z+.032*counterSwing)
      if(dishes){
        load.position.x+=.069*work*workSide
        load.position.y+=.12+.093*work*workCycle
        load.position.z+=work*(.034+.052*sin(workPhase-.8))
        load.rotation.x+=.16*work*workCycle
      }
    }
    if(hoe){
      hoe.visible=alive&&!down&&meal<.01
      // Cast out, bite into the ground, then pull back before lifting.
      // Solve the low corner in the upright hip frame so the edge stays
      // planted through the pull, independent of waist bend and stride.
      const pull=cos(workPhase)
      const pitch=blend(.075+.036*step,.008+.031*pull,work)
      hoe.rotation.set(-pitch,0,-.56+.052*work*stroke+.045*counterSwing-.61*sit,'ZXY')
      target.set(.07,-1,-.18).applyQuaternion(hoe.quaternion)
      const planted=-pelvis-target.y
      const rest=Math.max(planted,.22+.024*step+.013*breath)
      hoe.position.set(.05+.05*work*workSide-.064*work*pull,
        blend(rest,planted+.33*(1-stroke),work),.345+.064*work+.021*work*pull)
      rotation.copy(torso.quaternion).invert()
      hoe.position.applyQuaternion(rotation)
      hoe.quaternion.premultiply(rotation)
    }
    let idleGrip=.3
    for (const limb of limbs) {
      const { upper, lower, leg, shin, foot, side, pouch }=limb
      if(pouch) pouch.visible=meal<.2
      if(skirt) leg.visible=outfit||sit<.35
      else if(!outfit) {
        leg.morphTargetInfluences[0]=sin(shin.rotation.x)
        leg.morphTargetInfluences[1]=1-cos(shin.rotation.x)
      }
      const swingAngle=torso.rotation.x-leg.rotation.x
      hemSwing.setComponent(side<0?0:1,sin(swingAngle))
      const waveSide = (role === 'sister'||activity==='merchant') && side < 0 ? 0 : gesture
      const swing = waveSide * (.28 * sin(time * 4.6 + phase + side) + 2.53)
      const pump=stride*(1-.5*guard-.34*carry)
      const drive=sin(cycle-.23+.56*sprint)*pump*side
      const trail=sin(cycle-.54+.56*sprint)*pump*side
      const elbow=(.29+.048*side*bias)*live+.88*sprint+.1*stride+.12*drive+.11*effort
      const armPitch=(.34+.28*sprint+.03*side*bias)*blend(manner.swing*(1+side*manner.uneven),1,sprint)*drive+.084*live+.09*sprint-.17*side*swivel
      upper.rotation.set(armPitch-swing+.126*fall,side*.084*sprint,side*((skirt?.225:.15)+.23*waveSide+.45*fall))
      lower.rotation.set(armPitch+.14*(trail-drive)-elbow-1.06*swing-.041*breath+.176*fall,
        -side*(.045+.18*sprint), side*(.071+.21*waveSide+.553*fall))
      upper.rotation.x+=free*(.084*side*weight-.12*ready)
      lower.rotation.x-=.17*adjust+.27*ready+.12*easeRest*free
      if (!armed && (grief || fear)) {
        upper.rotation.x -= grief*.26 + fear*.33
        lower.rotation.x -= grief*1.94 + fear*.78 + tremor*3
        lower.rotation.z -= side*grief*.66
      }
      if(meal>.01){
        if(side>0) target.set(spoonX,spoonY,spoonZ)
        else target.set(-.117,.147+.035*bite+.075*offer,.31+.12*offer)
        reach(upper,lower,target,side,meal,direction,bend,rotation)
      }else if(sit>.01 && activity!=='read' && !load && !hoe){
        const shield=side>0?fear*(.65+.15*breath):0
        target.set(side*(.17-.09*shield),.12+.5*shield,.32-.14*shield)
        reach(upper,lower,target,side,sit,direction,bend,rotation)
      }else if(injured && side<0 && accept){
        if(offeredHand){
          torso.worldToLocal(target.copy(offeredHand))
          target.x=THREE.MathUtils.clamp(target.x,-.25,.047)
          target.y=THREE.MathUtils.clamp(target.y,.19,.76)
          target.z=Math.max(.255,target.z)
        }else target.set(-.125,.31,.59)
        reach(upper,lower,target,side,smooth(accept,0,.86),direction,bend,rotation)
      }else if(injured && side>0){
        target.set(.035,.23+.02*breath,.183)
        reach(upper,lower,target,side,1,direction,bend,rotation)
      }else if(knock && side>0){
        target.set(.17,.39,.55)
        reach(upper,lower,target,side,Math.sqrt(knock),direction,bend,rotation)
      }else if(carryingFlag && side>0){
        target.set(.34+.072*sin(time*3+phase),.36+.52*gesture,.4-.15*gesture)
        reach(upper,lower,target,side,1,direction,bend,rotation)
      }else if(copy){
        target.set(side*.085,leaflet.position.y-.03,leaflet.position.z)
        reach(upper,lower,target,side,smooth(copy,0,.41),direction,bend,rotation)
      }else if(hoe?.visible){
        target.set(0,side>0 ? .147 : -.16-.035*work*stroke,0).applyQuaternion(hoe.quaternion).add(hoe.position)
        reach(upper,lower,target,side,1,direction,bend,rotation)
      }else if(load?.visible){
        if(basket) target.set(side*.222,-.018,0)
        else target.set(side*.122,-.081,0)
        target.applyQuaternion(load.quaternion).add(load.position)
        reach(upper,lower,target,side,1,direction,bend,rotation)
      }else if(activity==='read'||reachForward&&work>.1){
        const handCycle=.5+.5*sin(workPhase+side*.92)
        const height=reachForward?.058+.135*handCycle:.167
        const width=reachForward?.154:.142
        target.set(side*width,height,reachForward?.31+.13*handCycle:.377)
        if(reachForward) target.x+=.08*workSide
        reach(upper,lower,target,side,reachForward?work:1,direction,bend,rotation)
      }else if(signal>.01 && !armed && side===(carryingFlag?-1:1)){
        const beckon=.5+.5*sin(time*7.75+phase)
        target.set(side*(.37+.13*beckon),.64+.12*beckon,.38-.22*beckon)
        reach(upper,lower,target,side,signal,direction,bend,rotation)
      }else if(pain>0 && side>0 && !armed && !gesture && !working){
        target.set(source.x,source.y-.022,.174)
        reach(upper,lower,target,side,smooth(pain,0,.55)*live,direction,bend,rotation)
      }else if(handTalk>.01 && !wave && fear<.2 && grief<.2 && (!armed||side<0)){
        // One hand does the talking. The other one joins it when it matters.
        const leading=side===(phase<PI||armed?-1:1),accent=leading?1:.8*smooth(force+.5*sin(time*.61+phase*2),.45,.9)
        const open=.5+.5*sin(time*2.73+phase),way=Math.floor(time*.31+phase*2)%4
        const inward=way===1 && !armed
        if(inward) target.set(-side*.02,.3,.17+.04*open) // to his own chest
        else if(way===2) target.set(side*(.16-.05*open),.22,.4) // laid down before you
        else target.set(side*(.1+.25*open),.19+.16*accent+.08*force,.28+.14*(1-open))
        // From one to the next the hand has a way to go.
        const saying=limb.saying??=target.clone(),travel=reset||handTalk<.03?1:1-Math.exp(-elapsed*5.5)
        saying.lerp(target,travel)
        limb.inward=blend(limb.inward??0,Number(inward),travel)
        target.copy(saying)
        target.y+=.1*emphasis*(1-.7*limb.inward)
        reach(upper,lower,target,side,handTalk*accent*talkRest,direction,bend,rotation)
        lower.rotateY(-side*1.4*limb.inward*handTalk*accent*talkRest)
      }else if(side>0 && (activity==='talk'||activity==='inspect')){
        upper.rotation.x-=(.38+.33*workCycle)*work
        lower.rotation.x-=(.83+.41*workCycle)*work
        lower.rotation.z-=.3*workCycle*work
      }
      upper.position.y=.442+side*(.006*bias-.009*contrapposto)+.013*cold*(1-raise)
      let held=0
      if(taken && repose>.01){
        const [x,y,z,flare,fingers,roll]=pastimes[taken](side,motion.breathing,time)??[]
        if(flare){
          target.set(x+.012*contrapposto,y,z)
          reach(upper,lower,target,side,repose,direction,bend,rotation,flare)
          lower.rotateY(-side*roll*repose)
          held=repose
          idleGrip=fingers
        }
      }
      const itching=habits.length && side===(sin(fidgetAt*9)>0?1:-1)?smooth(time,fidgetAt,fidgetAt+.55)*(1-smooth(time,fidgetAt+1.35,fidgetAt+2))*atEase:0
      // Whoever is spoken to in the middle of it takes the hand down, not away.
      const itch=limb.itch=reset?0:(limb.itch??0)+(itching-(limb.itch??0))*(1-Math.exp(-elapsed*10))
      if(itch>.001){
        const [x,y,z,flare,fingers,roll]=fidgets[fidget](side,clamp((time-fidgetAt-.4)/1.1,0,1))
        target.set(x,y,z)
        reach(upper,lower,target,side,itch,direction,bend,rotation,flare)
        lower.rotateY(-side*roll*itch)
        held=Math.max(held,itch)
        idleGrip=fingers
      }
      if(duck && !armed && !copy && !load && !hoe && !(carryingFlag && side>0)){
        // Shield the temple with one arm, keeping the other free to balance.
        const shield=side===(sin(phase)>0?-1:1)
        if(shield) target.set(side*.15,.64+.014*breath,.12)
        else target.set(side*.22,.18+.07*drive,.36)
        reach(upper,lower,target,side,duck*(1-sit),direction,bend,rotation)
      }
      if (armed && meal<.08) {
        target.set(0,-.037,side>0?-.21:.045)
        if(side>0){
          // A hard bank or a wound can put the fore-end beyond reach.
          // Slide along the wood, leaving a little bend in the elbow.
          direction.subVectors(upper.position,prop.position).applyQuaternion(rotation.copy(prop.quaternion).invert())
          const span=.61**2-direction.x**2-(direction.y-target.y)**2
          target.z=Math.max(target.z,direction.z-Math.sqrt(Math.max(0,span)))
        }else{
          direction.set(.067,-.024,0).applyQuaternion(bolt.quaternion).add(bolt.position)
          target.lerp(direction,onBolt)
          target.x+=.031*sin(PI*onBolt)
          direction.copy(rounds.position)
          direction.x+=.025
          direction.y+=.05
          target.lerp(direction,seatClip)
        }
        target.applyQuaternion(prop.quaternion).add(prop.position)
        if(side<0){
          target.lerp(direction.set(-.244,.092,.207),fetchClip)
          target.x-=.103*sin(PI*fetchClip)
          target.y+=.065*sin(PI*fetchClip)*seatClip
          if(rounds.visible){
            // Follow the hand from the belt pouch, in the rifle's frame.
            rounds.position.subVectors(target,prop.position).applyQuaternion(rotation.copy(prop.quaternion).invert())
            rounds.position.x-=.025
            rounds.position.y-=.05
          }
        }
        let hold=live*(1-paired)*(1-slung)*(side<0?1-handTalk*(1-raise)*(1-Math.max(strap,showHands)):1)
        if(casualty && fall) hold=1-smooth(fall,.56,side<0?1:.89)
        if(rise && side>0) hold=smooth(rise,0,.18)
        const flare=side<0?.72+brace*(.75-.53*handling):.39-.34*brace
        reach(upper,lower,target,side,hold,direction,bend,rotation,flare)
        // Roll each palm about the forearm without shifting the grasp.
        lower.rotateY(hold*(side<0?.5+1.27*brace-.63*onBolt:1.38+.45*brace))
        if(side>0 && freeHand>.001){
          // Lift around the stock, then settle on the diagonal binding.
          // Reuse this hand after the fight, now held out palm up.
          target.set(.058,.35-.008*clutch,.186-.009*clutch)
          const shake=.009*sin(time*53)+.005*sin(time*39)
          direction.set(.134+shake,.365+.011*sin(time*47),.446+shake*.59)
          target.lerp(direction,showHands)
          target.z+=.092*sin(PI*freeHand)
          reach(upper,lower,target,side,freeHand,direction,bend,rotation,.47,-1,.55-.78*showHands)
          lower.rotateY(freeHand*(-1.18+showHands*(2.35+4.3*shake)))
        }
      }
      if(paired){
        if(side===partnerSide){
          // One forearm drapes over the shoulders. The other braces
          // the far hip, behind the casualty's back.
          // Solve both contacts in upright space. A torso-space target
          // would pull the wrist down through the escort on each limp.
          target.set(side*.641,.98/height-pelvis,-.131).applyQuaternion(rotation.copy(torso.quaternion).invert())
          reach(upper,lower,target,side,carry,direction,bend,rotation,.63,-.45)
          target.set((side*.677-transfer-shift)/build,1.15/height-pelvis,.175)
            .applyQuaternion(rotation.copy(torso.quaternion).invert())
          reach(upper,lower,target,side,supportedWalk,direction,bend,rotation,.34,.64)
        }else if(between){
          // Carried by two, the other arm hangs over the second man.
          target.set((side*.677-transfer-shift)/build,1.15/height-pelvis,.175)
            .applyQuaternion(rotation.copy(torso.quaternion).invert())
          reach(upper,lower,target,side,supportedWalk,direction,bend,rotation,.34,.64)
        }else{
          // Steady the hanging wrist, or clutch the wound with the
          // unassisted hand. Keep this independent of the rifle IK.
          target.set((side*.137-transfer-shift)/build,1.15/height-pelvis,.175)
            .applyQuaternion(rotation.copy(torso.quaternion).invert())
          reach(upper,lower,target,side,carry,direction,bend,rotation,.45)
          target.set(side*.033,.229+.025*breath,.182)
          reach(upper,lower,target,side,supportedWalk,direction,bend,rotation,.4)
        }
      }
      // The lead arm recoils first, then the forearms settle at different
      // angles instead of freezing in the previous interaction pose.
      if(fall>0){
        const delay=side*sin(phase)
        const loose=rise && side>0 ? 1-smooth(rise,0,.18) : casualty?smooth(fall,.56,1):fall
        upper.rotation.x=blend(upper.rotation.x,.11-.35*recoil,loose)
        upper.rotation.z=blend(upper.rotation.z,side*(.46+.17*delay),loose)
        lower.rotation.x=blend(lower.rotation.x,.085-.56*recoil,loose)
        lower.rotation.z=blend(lower.rotation.z,side*(.72+.32*delay),loose)
        if(!folding){
          leg.rotation.z+=side*fall*(.083+.06*delay)
          foot.rotation.y+=side*fall*(.39+.21*delay)
        }
      }
      if(side<0 && labored) lower.rotation.x-=.33*labored
      if(settling>0){
        // The far hand holds the wound. The near arm is drawn in for warmth.
        if(side===farewell.side){
          upper.rotation.z=blend(upper.rotation.z,side*.1,settling)
          lower.rotation.z=blend(lower.rotation.z,side*.05,settling)
          lower.rotation.x=blend(lower.rotation.x,-.12,settling)
        }else{
          target.set(-.05*farewell.side,.1,.19+.008*shallow)
          reach(upper,lower,target,side,settling*(1-.12*resigned),direction,bend,rotation,.9,-.3)
        }
      }
      if(sinking && !armed){
        // One hand goes out behind him and takes the weight for a moment.
        const lead=side===(bias>0?1:-1)
        const catching=(smooth(sinking,.12,.42)-smooth(sinking,.62,.9))*(lead?1:.35)
        target.set(side*.36,.06-pelvis,-.36-depth).applyQuaternion(rotation.copy(body.quaternion).invert())
        target.applyQuaternion(rotation.copy(torso.quaternion).invert())
        reach(upper,lower,target,side,catching,direction,bend,rotation)
      }
      if(rise && side<0){
        // Push off on the right palm while the other arm minds the rifle.
        const plant=smooth(rise,0,.19)-smooth(rise,.44,.7)
        target.set(-.34,.044-pelvis,-.41-depth).applyQuaternion(rotation.copy(body.quaternion).invert())
        target.applyQuaternion(rotation.copy(torso.quaternion).invert())
        reach(upper,lower,target,side,plant,direction,bend,rotation)
      }
      // Finger tension follows the stressed syllables. Rotate around the
      // forearm axis so the wrist stays at the solved reach target.
      const stress=handTalk*live*(.14*speechEnergy+.09*attack)
      // Fingers that hold nothing curl by themselves.
      let grip=blend(.13+.17*free*(1+.4*side*bias)+.15*sprint+stress+.3*anger*(1-handTalk*talkRest),idleGrip,held)
      if(hoe?.visible){
        // Roll the palm around the solved forearm to follow the shaft.
        rotation.copy(lower.quaternion).invert()
        direction.copy(up).applyQuaternion(hoe.quaternion).applyQuaternion(rotation)
        lower.rotateY(Math.atan2(direction.x,direction.z))
        grip=.86+.13*work*stroke
      }else if(load?.visible){
        lower.rotateY(side*.84)
        grip=.47+.09*work*workCycle
      }else if(!prop?.visible && !pouch && !carryingFlag && !copy){
        const turn=side*(.47*handTalk+.32*opening)
        lower.rotateY(turn*(1-meal)*live)
      }
      if(pouch || carryingFlag&&side>0) grip=.96
      if(prop?.visible) grip=side>0?.91:.97-.19*onBolt-.22*fetchClip-.16*seatClip-.52*handTalk*(1-raise)
      if(freeHand){
        const curl=blend(.63+.34*clutch,.17+.082*sin(time*38),showHands)
        grip=blend(grip,side>0?curl:.98,freeHand)
      }
      if(copy) grip=.39
      if(injured && side<0){
        lower.rotateY(.24*smooth(accept,0,.86))
        grip+=.56*smooth(accept,.8,1)
      }
      if(activity==='read') grip=.59
      if(paired) grip=blend(grip,side===partnerSide?.31:.64,paired)
      if(meal>.01) grip=blend(grip,side>0?.97:.47,meal)
      if(busy){
        const wrist=side<0?stage.right:stage.left
        if(wrist){
          target.fromArray(wrist)
          if(!stage.chest) target.applyMatrix4(toChest)
          reach(upper,lower,target,side,busy,direction,bend,rotation,stage.trail?.9:.5,stage.kneel>.5||stage.trail?-.5:-1)
          if(stage.palms) lower.rotateY(side*1.35*stage.palms*busy)
          grip=blend(grip,stage.grip?.[side<0?0:1]??grip,busy)
        }
        if(stage.trail){
          // The good leg is loose. The hurt one is held a little bent.
          // Both heels stay on the ground they are pulled across.
          const hurt=side===stage.sore
          leg.rotation.x+=busy*(hurt?-.33:.11)
          shin.rotation.x+=busy*(hurt?1.02:.02)
          foot.rotation.x+=busy*(hurt?-.2:.1)
        }
      }
      if(touching?.side===side){
        torso.worldToLocal(target.copy(touching.target))
        reach(upper,lower,target,side,touching.weight,direction,bend,rotation)
        grip=blend(grip,.55,touching.weight)
      }
      limb.arm.morphTargetInfluences[0]=grip
      lower.position.copy(downAxis).multiplyScalar(ARM).applyQuaternion(upper.quaternion).add(upper.position)
      limb.poseSleeve()
    }
    // Anchor the dish and utensil to the moving hands even while easing
    // into the seated pose. Positions here are all in the torso frame.
    if(bowl?.visible){
      const left=limbs[0].lower, right=limbs[1].lower
      spoon.position.copy(downAxis).multiplyScalar(ARM).applyQuaternion(right.quaternion).add(right.position)
      bowl.position.copy(downAxis).multiplyScalar(ARM).applyQuaternion(left.quaternion).add(left.position)
      bowl.position.x+=.071*meal
      bowl.position.y+=.043*meal
      bowl.position.z+=.008*meal
    }
    if(overcoat && farewell){
      root.updateMatrixWorld(true)
      overcoat.update(farewell.age,farewell.side,bodyShape(),farewell.ground)
    }
  }
  // What the coat rests on, measured from this frame's joints.
  const mass=[]
  function bodyShape(){
    mass.length=0
    const inverse=frame.copy(root.matrixWorld).invert()
    const add=(joint,a,b,radius)=>{
      from.set(...a).applyMatrix4(joint.matrixWorld).applyMatrix4(inverse)
      to.set(...b).applyMatrix4(joint.matrixWorld).applyMatrix4(inverse)
      mass.push([from.x,from.y,from.z,to.x,to.y,to.z,radius])
    }
    for(const x of [-.085,0,.085]) add(torso,[x,.02,x?0:.04],[x,.4,x?0:.035],.135)
    add(torso,[-.17,.44,0],[.17,.44,0],.075)
    // The skirt of the tunic stands clear of the hips.
    add(torso,[-.1,-.1,.03],[.1,-.1,.03],.15)
    add(torso,[-.12,-.22,.03],[.12,-.22,.03],.14)
    for(const {upper,lower,leg,shin} of limbs){
      add(upper,[0,0,0],[0,-.31,0],.08)
      add(lower,[0,0,0],[0,-.3,0],.055)
      add(lower,[0,-.3,.01],[0,-.45,.02],.058)
      add(leg,[0,0,0],[0,-.42,0],.098)
      add(shin,[0,0,0],[0,-.38,0],.07)
    }
    return mass
  }
  const frame=new THREE.Matrix4(),from=v(),to=v()
  if(figure){
    // The cloth reads the joints last, whichever way the acting ended.
    const act=root.userData.pose
    root.userData.pose=state=>{
      act(state)
      figure.update(root)
    }
  }
  root.userData.pose()
  return root
}

function plum(batch, x, y, z, size, color) {
  for (let i = 0; i < 5; i++) {
    const angle = i * tau / 5
    batch.line(color, [x,y,z], [x+sin(angle)*size,y+cos(angle)*size,z],
      size*.18, size*.398)
  }
  batch.oval(brass, x,y,z+.001, size*.27,size*.27,size*.28,6)
}

export function keepsake(){
  const {root,material}=rig('Eun-ji’s pouch')
  pouchShape(true).mesh(root,material,'Embroidery')
  return root
}

export function familyBowls(){
  const {root,material}=rig('Sun-hee and Eun-ji')
  const cloth=new Batch()
  cloth.box(0x69333c,0,.016,0,.49,.027,.38)
  cloth.box(0xa04146,0,.032,0,.472,.012,.37)
  for(const side of [-1,1]){
    cloth.box(brass,side*.219,.039,0,.006,.002,.366)
    const size=side<0?1.34:1
    const bowl=riceBowl(false,true).mesh(root,material,'Rice',side*.104,.038+.074*size,-.035)
    bowl.scale.setScalar(size)
    const z=.114+.026*side
    cloth.line(brass,[-.063,.046,z],[.137,.046,z],.006,.004,12)
    cloth.oval(0xe2b873,-.091,.045,z,.033,.005,.021,16)
  }
  cloth.mesh(root,material,'Folded cloth')
  return root
}

function pouchShape(detailed) {
  const bag = new Batch()
  bag.loft(carmine, [0,0,0], [
    [-.099,.036,.022,0,0,0x801c2b],[-.076,.078,.04],[-.038,.094,.051],
    [.012,.088,.05],[.061,.046,.034,0,0,0x85192b],[.086,.067,.041],
    [.094,.063,.04]
  ], 16, null, .061)
  bag.loft(brass, [0,0,0], [[.048,.061,.038],[.054,.057,.037],[.061,.058,.036]], 12)
  for (const s of [-1,1]) {
    bag.line(0xeeae53,[0,.052,.04],[s*.037,.074,.045],.003)
    bag.line(0xeeae53,[s*.037,.074,.045],[s*.044,.055,.044],.003)
    bag.line(0xeeae53,[s*.044,.055,.044],[0,.052,.04],.003)
  }
  bag.oval(0x39665f,0,.054,.046,.009,.009,.008)
  bag.line(brass,[0,.051,.041],[.026,.009,.053],.002)
  bag.line(brass,[.026,.009,.053],[.058,-.042,.042],.002)
  bag.line(0xeda750,[.058,-.042,.042],[.062,-.085,.042],.005,.012)
  bag.oval(0x45706b,.058,-.043,.042,.008,.009,.009)
  bag.line(brass,[-.042,-.065,.042],[-.008,.003,.052],.0025)
  bag.line(brass,[-.023,-.028,.05],[.025,-.028,.05],.002)
  plum(bag,-.009,.002,.052,.02,ivory)
  if (detailed) {
    plum(bag,.023,-.028,.052,.013,0xf8b18e)
    plum(bag,-.039,-.039,.048,.012,ivory)
    for (const s of [-1,1]) {
      for (let i = 0; i < 7; i++) {
        const angle = i * .16
        const x = s * .081 * cos(angle), y = -.011 - .079 * sin(angle)
        bag.line(0xeeac65,[x,y,.026],[x-s*.006*sin(angle),y-.006*cos(angle),.027],.00155)
      }
    }
  }
  return bag
}

const longEnd = .694, shortEnd = .328

import {
  weaponParts, weaponMesh, finishMap, rifleSight, pistolSight,
  fitHands, workRifle, workPistol, caseFlight
} from './heldWeapons.js'

class WeaponBatch extends Batch {
  faces=[]
  box(...args){
    const first=this.corners.length
    super.box(...args)
    for(let i=first;i<this.corners.length;i+=6) this.faces.push(i)
  }
}

// A rifle nobody is holding, standing on its butt. Lean the group.
export function restingRifle(){
  const root=new THREE.Group(),material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.12})
  const {prop}=fieldRifle(root,material)
  prop.rotation.x=PI/2
  prop.position.y=buttZ
  return root
}

export function droppedPistol(scene){
  const {body,action,ammo}=weaponParts(Batch,false,shortEnd)
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.46,metalness:.28})
  const frame=body.mesh(scene,material,'Sidearm')
  action.mesh(frame,material,'Slide')
  ammo.mesh(frame,material,'Magazine',0,-.153,-.101)
  frame.rotation.set(0,1.08,PI/2,'YXZ')
  return frame
}

function propShape(long,parent,variant){
  const {body,action,ammo,spent,charger}=weaponParts(WeaponBatch,long,long?longEnd:shortEnd)
  const frame=variant(), metal=variant()
  const map=finishMap()
  frame.map=metal.map=map
  frame.addEventListener('dispose',()=>map.dispose())
  frame.userData.weapon=metal.userData.weapon=true
  const item=weaponMesh(body,parent,frame,long?'long':'short')
  const moving=weaponMesh(action,item,metal,long?'Bolt':'Slide')
  const rounds=weaponMesh(ammo,item,metal,long?'Cartridges':'Magazine')
  if(!long) rounds.userData.emptyCount=ammo.emptyCount
  const casing=weaponMesh(spent,item,metal,'Spent case')
  const strip=long?weaponMesh(charger,item,metal,'Charger'):null
  return {item,moving,rounds,casing,strip}
}

// First-person tailoring, in millimetres along the forearm. Start inside
// the wrist, roll back over the linen hem, then out under the heavier coat.
// A single indexed surface keeps the rolled edges closed as the wrist turns.
function playerSleeve(side,trigger,shoulder){
  const linen=0xd4c4ab,coat=0x3e4b50
  // Distance, radius and dye at each ring. The last field weights the
  // gathers, which break up before they can circle the whole arm.
  const profile=[
    [36,14,0x402f27],[26,30,0x6f5a49],[21,34,0xad967a],
    [20,36,0xe1d4bc],[21,37,linen],[24,37.5,linen],[25,37.3,0xb29f85],
    [26,37.7,0xe4d7c0],[30,38,linen],[42,40,linen],[50,41,0xbba990],
    [58,43,0x79634f],[62,44,0x493f36],[60,48,0x222c31],
    [59,51,coat],[62,53,0x4c585a],[67,54,coat],[70,54,0x2d393c],
    [72,54.5,0x5c645e],[74,55,coat],[82,57,coat,.55],
    [90,59,coat,-.61],[98,61,coat,.25],[109,64,coat,.73],
    [121,66,coat,.3],[127,67,coat,-1],[135,68,coat,-.4],
    [150,71,coat,.6],[164,73,coat,1],[181,75,coat,.3],
    [194,77,coat,-1],[204,78,coat,-.6],[220,81,coat,.8],[244,84,coat,.4],
    [276,88,coat,-.65],[315,93,coat,.45],[390,104,coat],[690,132,coat]
  ]
  // Reaching for something on the ground, the arm is in the picture as far as
  // the shoulder.
  if(shoulder) profile.push([1500,168,coat])
  const axis=v(side*.48,-.58,1).normalize()
  const rotation=new THREE.Quaternion().setFromUnitVectors(up,axis)
  const origin=v(side*.035,-.031,.034)
  // Keep the two edges of the side seam close together. The remaining
  // samples cover the wider panels at a regular spacing.
  const sides=32
  const seam=-2.34*side
  const points=[],colors=[],indices=[]
  const tint=new THREE.Color()
  const point=v()
  for(const [length,radius,dye,fold=0] of profile){
    tint.setHex(dye)
    const start=points.length/3
    const wrist=1-smooth(length,30,104)
    const loose=smooth(length,72,132)
    // Fitting the fingers around the grip shifts the heel of the trigger
    // hand. Centre the oval opening on that wrist, then ease back to the arm.
    const offsetX=side*(trigger?-10:-2)*wrist
    const offsetZ=(trigger?6:-6)*wrist
    const join=smooth(length,48,83)
    for(let i=0;i<sides;i++){
      const panelAngle=i===0 ? 0 : .045+(tau-.09)*(i-1)/(sides-2)
      const angle=seam+blend(tau*i/sides,panelAngle,join)
      const turn=angle+side*.004*length
      const oval=cos(2*(angle-side*.62))
      const roll=sin(3*turn)+.42*sin(5*turn+side)
      const bias=sin(2*turn+side)+.35*cos(3*angle)
      const along=length+blend(2,18,loose)*bias+blend(1.1,4,loose)*roll
      const gather=fold*(.55+.45*cos(2*angle+length*.033-side))
      const fluting=sin(4*turn+.4*bias)+.53*cos(7*turn+side)
      // A narrow crease runs on the bias from the cuff, fading into the
      // broad folds. Darken its trough even in the absence of shadow maps.
      const crease=Math.max(0,cos(5*turn+.78*bias+side))**4*smooth(length,62,99)
      const seamDepth=i===0?join:0
      const drape=.014*roll+.039*loose*fluting+.077*gather-.041*crease
      const width=radius*(1+.082*wrist*oval+drape)-.42*seamDepth
      point.set(offsetX+width*sin(angle),along,offsetZ+width*cos(angle))
        .multiplyScalar(.001).applyQuaternion(rotation).add(origin)
      points.push(point.x,point.y,point.z)
      const occlusion=.25*crease+.24*seamDepth-.49*Math.min(0,gather)
      const shade=1+.05*roll+.16*loose*fluting+.1*gather-occlusion
      colors.push(tint.r*shade,tint.g*shade,tint.b*shade)
      if(!start) continue
      const a=start+i,b=start+(i+1)%sides
      indices.push(a-sides,b-sides,a,b-sides,b,a)
    }
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  return geometry
}

function handShape(parent,material,side,pose='grip',shoulder=false) {
  const wrist=new THREE.Group()
  wrist.name=side>0?'Right wrist':'Left wrist'
  parent.add(wrist)
  // The grip solver edits the first child of this joint.
  const hand=addHand(wrist,material,side,pose)
  const trigger=side>0 && (parent.name==='long'||parent.name==='short')
  const sleeve=attach(wrist,material,side>0?'Right hand':'Left hand',playerSleeve(side,trigger,shoulder))
  // Face the view shader's oblique linen projection out of the exposed
  // forearm panel. Counter-rotate the geometry to keep the wrist pose.
  const projection=v(.73,-1,.45).normalize()
  const panel=v(-side*.56,.58,.6).normalize()
  sleeve.quaternion.setFromUnitVectors(projection,panel)
  sleeve.geometry.applyQuaternion(sleeve.quaternion.clone().invert())
  // Soft contact under the hem, including when dynamic shadows are off.
  const {position,color}=hand.geometry.attributes
  const axis=v(.48,-.58,1).normalize()
  const origin=v(.035,-.031,.034)
  const point=v()
  for(let i=0;i<position.count;i++){
    const along=point.fromBufferAttribute(position,i).sub(origin).dot(axis)
    if(along<.004) continue
    const shade=1-.45*smooth(along,.004,.027)
    color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade)
  }
  if(hand.morphTargetInfluences){
    wrist.userData.flex=amount=>{hand.morphTargetInfluences[0]=amount}
  }
  return wrist
}

export function flagCloth(map,width){
  const geometry=new THREE.PlaneGeometry(width,width*2/3,22,7)
  const cloth=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({
    map,side:THREE.DoubleSide,emissive:0x17130e,emissiveMap:map
  }))
  cloth.receiveShadow=true
  // Deform each flag from the same rest mesh. The surface tangents give
  // a continuous normal without rebuilding the whole crowd's meshes.
  const wave={value:new THREE.Vector3(0,0,width)}
  cloth.material.onBeforeCompile=shader=>{
    shader.uniforms.flagWave=wave
    shader.vertexShader='uniform vec3 flagWave;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        float u=uv.x, v=uv.y-.5, gust=flagWave.y;
        float phase=flagWave.x-u*7.+v*1.9;
        float fold=phase*2.6+v*5.;
        float ripple=.082*sin(phase)+.018*sin(fold);
        float sag=.13-.09*gust;
        float slope=.082*cos(phase)+.0468*cos(fold);
        vec3 along=vec3(1.-.1*u*gust,
          -2.*u*sag+.016*(sin(phase)-7.*u*cos(phase)),
          gust*(ripple-7.*u*slope));
        vec3 across=vec3(0.,2./3.+.0304*u*cos(phase),
          gust*u*(1.9*slope+.09*cos(fold)));
        vec3 objectNormal=normalize(cross(along,across));
      `).replace('#include <begin_vertex>',`
        vec3 transformed=flagWave.z*vec3(u-.5-.05*u*u*gust,
          v*2./3.-u*u*sag+.016*u*sin(phase),gust*u*ripple);
      `)
  }
  cloth.userData.flutter=(time,effort)=>{
    const gust=.65+.19*sin(1.72*time)+.16*effort
    wave.value.set(time*5.2,gust,width)
  }
  return cloth
}

// Fit just the two cloned meal sculpts. The cup sculpt also serves other
// activities, so its shared source geometry must stay in the original pose.
function mealGrip(hand,spoon){
  const {position,color}=hand.geometry.attributes
  const tint=new THREE.Color()
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const distal=smooth(-x,.004,.042)
    let contact
    if(spoon){
      // Oppose the thumb, pinch just above the middle finger and tuck
      // the last two fingers gently back toward the palm.
      const thumb=distal*smooth(z,-.036,-.019)*smooth(y,-.012,.003)
      const curl=smooth(-x,.003,.024)*smooth(-y,.016,.024)
      const index=distal*smooth(-z,.026,.04)*smooth(y,-.01,.003)
      const middle=distal*smooth(-y,.004,.01)*smooth(z,-.04,-.028)
      position.setXYZ(i,x+.005*curl,y-.0014*thumb+.001*index+.003*curl+.0017*middle,
        z-.002*thumb+.001*index+.002*curl)
      contact=distal*(1-smooth(Math.hypot(y+.005,z-.75*x-.001),.004,.016))
    }else{
      const support=distal*smooth(-z,.015,.05)*smooth(-y,.008,.031)
      const thumb=distal*smooth(z,.004,.025)
      position.setXYZ(i,x-.002*support-.003*thumb,y+.002*support+.003*thumb,z+.001*thumb)
      contact=distal*(1-smooth(Math.hypot(y-.022,z-.028),.004,.019))
    }
    tint.fromBufferAttribute(color,i)
    tint.multiplyScalar(1-.32*contact)
    color.setXYZ(i,tint.r,tint.g,tint.b)
  }
  hand.geometry.computeVertexNormals()
}

function brassSpoon(){
  const spoon=new Batch()
  const gold=0xd2ac76,edge=0xf3d59d
  // Align the shallow oval with the flattened handle. The same local
  // origin is used for the food and the pivot of the animated wrist.
  spoon.loft(gold,[0,0,0],[
    [-.007,.006,.005],[-.006,.014,.011],[-.004,.021,.016],
    [0,.026,.02,0,0,edge],[.001,.026,.02,0,0,edge],
    [.0015,.025,.019],[-.0025,.02,.015],[-.004,.013,.01],[-.0045,.006,.005]
  ],36)
  const axis=new THREE.Quaternion().setFromAxisAngle(v(0,0,1),-PI/2)
  spoon.loft(gold,[0,0,0],[
    [.022,.0008,.0038],[.025,.0013,.0042],[.031,.0015,.0033,-.001],
    [.042,.0016,.0032,-.002],[.059,.0018,.0033,-.005],[.08,.002,.0035,-.01],
    [.11,.0025,.0037,-.016],
    [.13,.0023,.0038,-.022],[.18,.0018,.004,-.036],[.22,.0016,.0055,-.046],
    [.23,.0015,.006,-.048,0,edge],[.231,.0016,.006,-.048],
    [.236,.0016,.006,-.049],[.239,.0012,.005,-.0495],[.241,.0007,.003,-.05]
  ],12,axis)
  return spoon
}

function breakfast(root,left,right){
  mealGrip(left.getObjectByName('cup hand'),false)
  mealGrip(right.getObjectByName('spoon hand'),true)
  const glaze=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.31})
  const bronze=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.62,roughness:.32})
  const starch=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.32})
  const bowl=riceBowl(true).mesh(left,glaze,'Rice',.099,.036,-.036)
  // Match the underglaze on the table. Unwrap each triangle across the
  // back seam before repeating the painted motif around the bowl.
  glaze.userData.porcelain=true
  const {position,uv}=bowl.geometry.attributes
  for(let i=0;i<position.count;i+=3){
    const start=Math.atan2(position.getX(i),position.getZ(i))/tau
    for(let j=i;j<i+3;j++){
      const turn=Math.atan2(position.getX(j),position.getZ(j))/tau
      uv.setXY(j,4*(turn+Math.round(start-turn)),.96+position.getY(j)*10.3)
    }
  }
  bowl.rotation.x=.2
  const spoon=brassSpoon().mesh(right,bronze,'Spoon',-.136,-.024,-.106)
  spoon.rotation.y=-Math.atan2(.6,.8)
  const mound=new THREE.Mesh(cookedRice(false),starch)
  const bite=new THREE.Mesh(cookedRice(true),starch)
  mound.name='Rice mound'
  bite.name='Spoonful'
  for(const food of [mound,bite]) food.castShadow=food.receiveShadow=true
  bowl.add(mound)
  spoon.add(bite)
  const dispose=root.userData.dispose
  root.userData.dispose=()=>{
    for(const mesh of [bowl,spoon,mound,bite]) mesh.geometry.dispose()
    for(const material of [glaze,bronze,starch]) material.dispose()
    dispose()
  }

  const target=v(),offset=v()
  const duration=3.35
  root.userData.pose=({time,action,breakfast,sharing=0})=>{
    // Pause after the first spoonful while the family talks.
    if(breakfast) action=Math.min(action,duration-.04)
    const bites=Math.floor(action/duration)
    const cycle=action-bites*duration
    const lift=smooth(cycle,.91,1.92)*(1-smooth(cycle,2.12,3.25))
    const scoop=smooth(cycle,.19,.66)*(1-smooth(cycle,.71,1.09))
    const pull=smooth(cycle,.57,.98)
    const enter=.24*(1-smooth(action,0,.55))
    const breath=sin(time*2)*.003
    left.position.set(-.167-.012*lift,-.162-enter+breath-.023*lift,-.363+.017*scoop)
    left.rotation.set(.026*scoop,-.026*lift,-.025*scoop)
    // Draw the spoon through the rice, then tip it level as it clears
    // the lip. Solve for the wrist from the eating end, in bowl space.
    // Successive bites reach a little farther into the same hollow.
    const depth=.033+.007*(1-.4**bites)
    target.set(.075-scoop*(.061-.026*pull),.038-depth*scoop,.019-scoop*(.019-.009*pull))
    target.applyQuaternion(bowl.quaternion).add(bowl.position)
    target.applyQuaternion(left.quaternion).add(left.position)
    const arc=sin(PI*lift)
    target.x=blend(target.x,0,lift)+.013*arc
    target.y=blend(target.y,-.115,lift)+.034*arc
    target.z=blend(target.z,-.055,lift)
    right.rotation.set(.22-.17*scoop-.043*arc,-.145+.08*lift-.06*arc,.16+.125*scoop+.09*lift)
    offset.copy(spoon.position).applyQuaternion(right.quaternion)
    right.position.copy(target).sub(offset)
    if(sharing){
      const offer=smooth(sharing,0,.62)
      left.position.x-=offer*.095
      left.position.z-=offer*.21
      left.position.y-=offer*.075
      right.position.y-=offer*.23
      root.position.y=-.36*smooth(sharing,.63,.86)
    }else root.position.y=0

    const serving=smooth(cycle,.62,.83)*(1-smooth(cycle,1.85,2.04))
    bite.visible=serving>0
    bite.scale.setScalar(serving)
    bite.position.y=-.004*(1-serving)
    mound.morphTargetInfluences[0]=1-.4**(bites+smooth(cycle,.7,.97))
  }
}

function dressWound(root,material,left,right){
  const cloth=new THREE.PlaneGeometry(1,1,36,10)
  const {position,uv}=cloth.attributes
  const color=new THREE.BufferAttribute(new Float32Array(position.count*3),3)
  const linen=new THREE.Color(0xe4d9bd)
  for(let i=0;i<position.count;i++){
    const edge=Math.abs(uv.getY(i)-.5)
    const shade=(edge>.38 && edge<.48?.67:.94)+.055*sin(i*1.76)
    color.setXYZ(i,linen.r*shade,linen.g*shade,linen.b*shade)
  }
  cloth.setAttribute('color',color)
  const strip=attach(root,material,'Bandage',cloth)
  cloth.boundingSphere=new THREE.Sphere(v(0,-.26,-.46),.42)
  root.userData.pose=({action,dressing})=>{
    const raise=smooth(action,0,.27)
    const pull=smooth(action,.14,.51)
    const press=smooth(action,.42,.72)
    const release=smooth(action,.76,.99)
    strip.visible=action<.76
    const span=.092+.092*pull-.063*press
    const z=-.37-.26*press
    const contact=press*(1-release)
    const scale=dressing?.z<-.1?z/dressing.z:0
    const x=scale?THREE.MathUtils.clamp(dressing.x*scale,-.18,.18)*contact:0
    const target=scale?THREE.MathUtils.clamp(dressing.y*scale+.028,-.25,.015):-.14
    const y=blend(-.37+.255*raise,target,press)-.54*release
    const tilt=.033*sin(tau*action)
    left.position.set(x-span,y-tilt,z)
    right.position.set(x+span,y+tilt,z-.024*pull)
    left.rotation.set(-.13*press,.14,.28*press)
    right.rotation.set(-.19*press,-.17,-.21*press)
    // Pin the ends between finger and thumb. The loose cloth hangs in
    // folds until pulled taut, then gathers again as the hands converge.
    const slack=.078-.061*pull+.01*press
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i),across=2*u-1
      const v=uv.getY(i)-.5
      const free=1-across*across
      const crease=.005*sin(v*14+u*5)+.002*sin(37*u+v*3)
      const width=.023+.044*free+.003*sin(19*u)
      position.setXYZ(i,x+across*(span-.007),
        y+tilt*across+width*v-slack*free+.003*sin(11*u),
        z-.024*u*pull+crease-.012*v-.038*v*press+.013*free*sin(PI*action))
    }
    position.needsUpdate=true
    cloth.computeVertexNormals()
  }
}

function activityHands(kind,flag){
  const {root,material}=rig(kind,true)
  const open=kind==='bury'||kind==='cover'||kind==='company'
  const paper=['papers','statement','dispatch'].includes(kind)
  const leftPose=kind==='meal'?'cup':paper||kind==='fence'?'pinch':open?'open':'grip'
  const left=handShape(root,material,-1,leftPose,kind==='cover')
  const rightPose=kind==='meal'?'spoon':kind==='statement'||kind==='fence'?'pinch':open||kind==='assist'?'open':'grip'
  const right=handShape(root,material,1,rightPose,kind==='cover')
  if(kind==='statement'){
    statement(root,left,right)
  }else if(kind==='flag'){
    left.visible=false
    const stick=new Batch()
    stick.line(0x9f754b,[0,-.085,-.025],[0,.381,-.025],.008,.006,10)
    stick.oval(0xa27a42,0,.386,-.025,.011,.013,.011)
    stick.mesh(right,material,'Bamboo')
    const cloth=flagCloth(flag,.306)
    cloth.position.set(.155,.266,-.025)
    right.add(cloth)
    root.userData.pose=({time,lift,walk})=>{
      const swing=sin(time*5.1)
      right.position.set(.28-.1*lift,-.405+.274*lift+.018*walk*swing,-.5)
      right.rotation.z=.14+lift*(.23*swing-.18)
      cloth.userData.flutter(time,lift)
    }
  }else if(kind==='cover'){
    const fists=[handShape(root,material,-1,'grip',true),handShape(root,material,1,'grip',true)]
    const rest=v(),arm=v(),elbow=v(),aim=new THREE.Quaternion()
    root.userData.pose=({action,grips,kneelSide})=>{
      if(!grips) return
      for(const [side,hand] of [[-1,left],[1,right]]){
        const near=side===kneelSide
        // The nearer hand stays on his chest after the coat is settled.
        const reach=smooth(action,near?0:.08,beats.reach+(near?0:.1))*(near?1:1-smooth(action,beats.smooth,beats.rest))
        const press=near?smooth(action,beats.lay,beats.release+.6):0
        hand.position.copy(grips[side<0?0:1]).add(rest.set(0,.012,.045-.035*press))
        hand.position.lerp(rest.set(side*.3,-.62,-.3),1-reach)
        // Run the forearm back to the elbow and turn the palm to the cloth.
        elbow.set(side*.34,-.5,-.12).sub(hand.position).normalize()
        aim.setFromUnitVectors(arm.set(side*.2,-.3,1).normalize(),elbow)
        hand.quaternion.copy(aim)
        // Roll the open palm onto his chest about the cuff as the grip relaxes.
        const fingers=hand.children[0]
        fingers.rotation.x=2.6*press
        rest.set(side*.035,-.031,.034)
        fingers.position.copy(rest).sub(arm.copy(rest).applyQuaternion(fingers.quaternion))
        const hold=near?gripStrength(action):Math.max(gripStrength(action),tugStrength(action))
        hand.userData.flex(.1+.84*hold)
        const fist=fists[side<0?0:1]
        fist.visible=hold>.55
        hand.visible=!fist.visible
        fist.position.copy(hand.position)
        fist.quaternion.copy(hand.quaternion)
      }
    }
  }else if(kind==='assist'){
    left.visible=false
    const palm=v()
    root.userData.pose=({action,clasp})=>{
      const reach=THREE.MathUtils.smoothstep(action,0,.55)*(1-THREE.MathUtils.smoothstep(action,1.1,1.7))
      right.position.set(.34-.25*reach,-.38+.19*reach,-.35-.18*reach)
      let contact=0
      if(clasp){
        // The first-person wrist sits just behind the curled fingers.
        // Ease back to a free reach if the survivor is out of range.
        palm.copy(clasp)
        palm.x+=.021
        palm.y-=.019
        palm.z+=.045
        contact=smooth(action,.26,.58)*(1-smooth(action,1.1,1.46))*
          (1-smooth(palm.distanceTo(right.position),.19,.4))
        right.position.lerp(palm,contact)
      }
      right.rotation.set(.1+.13*contact,-.72*reach-.36*contact,-.44*reach-.07*contact)
      right.userData.flex(.39*(1-reach)+.84*smooth(action,.58,1.11)*reach)
    }
  }else if(kind==='company'){
    const wrist=v()
    root.userData.pose=({time,companion,zoom=1,walk=0})=>{
      const side=companion?.side??1
      let weight=smooth(companion?.weight??0,0,1)
      left.visible=!!companion && side<0
      right.visible=!!companion && side>0
      const hand=side<0?left:right
      hand.position.set(side*.36,-.52,-.32)
      if(companion){
        // Track the other person's actual wrist. Near the edge of the view
        // keep the forearm coming from Jun-seo's own shoulder.
        wrist.copy(companion.palm)
        wrist.x=THREE.MathUtils.clamp(wrist.x*zoom-side*.012,-.5,.5)
        wrist.y=THREE.MathUtils.clamp(wrist.y*zoom-.02+.004*walk*sin(time*9),-.5,-.02)
        wrist.z=THREE.MathUtils.clamp(wrist.z+.05,-.78,-.34)
        weight*=1-smooth(companion.palm.length(),.95,1.2)
        hand.position.lerp(wrist,weight)
      }
      hand.rotation.set(.12,-side*(.34+.2*weight),-side*(.2+.38*weight))
      hand.userData.flex(.2+.62*smooth(weight,.55,1))
    }
  }else if(kind==='answer'){
    left.visible=false
    root.userData.pose=({action,knock})=>{
      const lift=THREE.MathUtils.smoothstep(action,0,.25)*(1-THREE.MathUtils.smoothstep(action,.83,1))
      right.position.set(.115+.17*(1-lift),-.33+.26*lift+.015*knock,-.303-.09*knock)
      right.rotation.set(-.37-.29*knock,.25,-.9)
    }
  }else if(kind==='bury'){
    root.userData.pose=({action})=>{
      for(const [side,hand] of [[-1,left],[1,right]]){
        const phase=THREE.MathUtils.clamp((action-.95-side*.08)/1.72,0,2)*tau
        const reach=(1-cos(phase))*.5
        const sweep=sin(phase)
        hand.position.set(side*(.39-.27*reach),-.32+.26*reach,-.39-.19*reach-.065*sweep)
        hand.rotation.set(.18,-side*(.27+.38*reach),side*(.06-.25*sweep))
        hand.userData.flex(.12+.82*reach*(.68+.32*sweep))
      }
    }
  }else if(kind==='meal'){
    breakfast(root,left,right)
  }else if(kind==='dispatch'){
    const envelope=new Batch()
    envelope.box(0xc5a473,0,0,0,.138,.072,.01)
    envelope.box(0x74362c,0,0,.006,.006,.074,.003)
    envelope.box(0x74362c,0,0,.006,.14,.004,.003)
    envelope.box(0xaa3f28,0,0,.009,.018,.018,.003)
    const packet=envelope.mesh(left,material,'Orders',.088,-.005,-.024)
    right.visible=false
    root.userData.pose=({pass})=>{
      const reach=THREE.MathUtils.smoothstep(pass,0,.7)
      const release=THREE.MathUtils.smoothstep(pass,.72,1)
      left.position.set(-.225+.145*reach,-.25+.062*reach-.22*release,-.31-.34*reach)
      left.rotation.set(-.2+.21*reach,.24,-.18+.24*reach)
      left.userData.flex(release)
      packet.visible=pass<.84
    }
  }else if(kind==='papers'){
    const paper=new Batch()
    paper.box(0xf2e4c4,0,0,0,.146,.214,.007)
    paper.box(0xdfcda9,0,0,.004,.143,.003,.002)
    const sheet=paper.mesh(left,material,'Folded declaration',.092,.03,-.025)
    printDeclaration(sheet)
    right.visible=false
    const offset=new THREE.Vector3()
    root.userData.pose=({time,walk,pace=time*9,received,pass,transfer,zoom})=>{
      const sway=walk*sin(pace)
      const take=received==null?0:smooth(received,-.39,0)*(1-smooth(received,.22,.81))
      const give=smooth(pass,0,.56)*(1-smooth(pass,.6,.98))
      const reach=Math.max(take,give)
      left.position.set(-.18+sway*.016+.075*give,-.58+sway*.015+.45*reach-.076*give,-.3-.26*reach-.1*give)
      sheet.visible=(pass>0 || received!=null && received>=0) && pass<.56 && reach>0
      left.userData.flex(smooth(pass,.54,.67)*(1-smooth(pass,.81,.98)))
      left.rotation.set(-.12,.23,-.23+.09*sway-.64*(1-reach))
      // Match the projected centre and size of the other person's sheet
      // at the instant ownership changes, then draw it toward the coat.
      let size=1
      if(transfer && transfer.z<-.1){
        const weight=pass?smooth(pass,.12,.56)*(1-smooth(pass,.56,.96)):
          smooth(received,-.39,0)*(1-smooth(received,0,.34))
        const depth=THREE.MathUtils.clamp(-transfer.z,.4,.73)
        const scale=zoom*depth/-transfer.z
        transfer.set(THREE.MathUtils.clamp(transfer.x*scale,-.42,.42),
          THREE.MathUtils.clamp(transfer.y*scale,-.51,.22),-depth)
        transfer.sub(offset.copy(sheet.position).applyQuaternion(left.quaternion))
        left.position.lerp(transfer,weight)
        size=blend(1,scale,weight)
      }
      sheet.scale.setScalar(size)
    }
  }else if(kind==='slate'||kind==='memory'){
    const remember=kind==='memory'
    const frame=new Batch()
    frame.box(remember?0x553e30:0x98683f,0,0,0,.472,.222,.02)
    frame.mesh(root,material,'Wooden frame')
    const page=document.createElement('canvas')
    page.width=640
    page.height=280
    const map=new THREE.CanvasTexture(page)
    map.colorSpace=THREE.SRGBColorSpace
    const surface=new THREE.Mesh(new THREE.PlaneGeometry(.44,.1925),new THREE.MeshBasicMaterial({map}))
    surface.position.z=.011
    root.add(surface)
    left.position.set(-.238,-.072,.018)
    left.rotation.z=-.45
    const chalk=new Batch()
    chalk.line(0xfff9db,[-.038,-.015,-.05],[-.071,.064,-.075],.01,.009,14)
    chalk.mesh(right,material,'Chalk')
    right.visible=!remember
    let drawn=-1,drawnPaths
    root.userData.pose=({time,lesson})=>{
      const paths=remember?strokes:lesson.paths
      const count=remember?paths.length:lesson.count
      if(drawn!==count || drawnPaths!==paths){
        paintSlate(page.getContext('2d'),count,remember,paths)
        map.needsUpdate=true
        drawn=count
        drawnPaths=paths
      }
      // Keep the child's face above the slate as the chalk moves across it.
      const height=lesson?.finale?-.15:-.032
      root.position.set(0,height+sin(time*1.9)*.002,-.49)
      root.rotation.set(-.15,.02,remember?-.072:.018)
      if(remember) return
      const phase=lesson.age-lesson.last
      const writing=phase<.26
      const index=writing?count-1:count
      if(index>=paths.length){
        right.position.set(.25,-.125,.08)
        return
      }
      const path=paths[index]
      const offset=writing?phase/.26*((path.length-3)/2):0
      const start=1+2*Math.floor(offset)
      const blend=offset%1
      const x=THREE.MathUtils.lerp(path[start],path[start+2],blend)
      const y=THREE.MathUtils.lerp(path[start+1],path[start+3],blend)
      right.position.set(.071+(x-320)*.44/640,-.064+(140-y)*.44/640,writing?.088:.112)
    }
  }else if(kind==='aid'){
    dressWound(root,material,left,right)
  }else{
    const cords=[left,right].map(hand=>{
      const cord=new Cords(root,{radius:.0055,links:1})
      return {hand,cord}
    })
    root.userData.pose=({action,knot})=>{
      const reach=smooth(action,0,.28)
      const release=smooth(action,1,1.39)
      const pull=smooth(action,.63,.97)
      const twist=sin(PI*smooth(action,.21,.76))
      const low=.23*(1-reach)+.29*release
      const x=knot.x*.69,y=knot.y*.72-.048-low
      left.position.set(x-.089-.10*pull,y-.03*twist,-.394+.086*pull)
      right.position.set(x+.11-.056*twist+.073*pull,y+.069*twist,-.411+.113*pull)
      left.rotation.set(-.18,.24,-.32+.36*pull)
      right.rotation.set(-.26,-.36-.54*twist,.22-.76*twist)
      for(const {hand,cord} of cords){
        // It hangs until he pulls, and then it is straight.
        const far=hand.position.distanceTo(knot)
        cord.mesh.visible=release<.32
        cord.begin()
        cord.hang(hand.position,knot,far*(1+.2*(1-pull)))
        cord.end()
        hand.userData.flex(reach*(1-release))
      }
    }
  }
  return root
}

// Anything from props.js held out where Jun-seo can see it. The prop can
// change under the same hands, for a name being added to the roster.
function heldProp(kind){
  const {root,material}=rig('Holding',true)
  const plan=holdOf(kind)
  const hand=side=>{
    const pose=side<0?plan.left:plan.right
    if(!pose) return null
    const wrist=handShape(root,material,side,pose)
    if(pose==='cup') mealGrip(wrist.getObjectByName('cup hand'),false)
    return wrist
  }
  const left=hand(-1),right=hand(1),owner=plan.inHand?left??right:root
  let prop,key
  let finger=null,touch=0,column=0,row=0
  let swung,blow=-9
  root.userData.show=spec=>{
    // A finger on a name moves without the page being written again.
    finger=spec?.finger??null
    if(spec?.swung!==swung) swung=spec?.swung,blow=swung==null?-9:null
    const next=JSON.stringify(spec,(key,value)=>key==='finger'||key==='swung'?undefined:value)
    if(next===key) return
    key=next
    prop?.removeFromParent()
    prop=propMesh(spec)
    owner.add(prop)
    if(plan.inHand){
      prop.position.fromArray(plan.inHand)
      prop.rotation.set(...plan.lie??[0,0,0])
      prop.scale.setScalar(plan.scale??1)
    }
  }
  const [x,y,z]=plan.eye
  root.userData.pose=({time,lift=1,walk=0,pace=0,sprint=0,still})=>{
    const sway=still?0:walk
    const hang=1-smooth(lift,0,1)
    const place=(object,dx,dy,dz)=>object.position.set(x+dx+.006*sway*sin(pace),
      y+dy+(still?0:.0022*sin(time*1.9))-.007*sway*cos(2*pace)-.42*hang,z+dz+.06*hang)
    if(plan.inHand){
      place(owner,0,0,0)
      owner.rotation.set(...plan[owner===left?'leftTurn':'rightTurn']??[0,0,0])
      owner.rotation.x-=.5*hang
      // Down on the stone at once, and up again at leisure.
      if(kind==='beater'){
        blow??=time
        const age=time-blow,down=smooth(age,-.01,.07)*(1-smooth(age,.13,.55))
        owner.rotation.x+=.2-.5*down
        owner.rotation.z+=.16*down
        owner.position.x+=.03-.09*down
        owner.position.y+=.02-.13*down
        owner.position.z-=.17*down
        // The wrist does the rest.
        prop.rotation.set(.12-1.02*down,0,.05+.2*down)
      }
      // It hangs from the hand and is always a little behind it.
      if(plan.hang && !still){
        const swing=sway*(1+1.1*sprint)
        prop.rotation.set(.05*sin(time*1.9)+.17*swing*sin(2*pace-.9),.2*sin(time*.6),.035*sin(time*1.4)+.2*swing*sin(pace-.7))
        prop.quaternion.premultiply(owner.quaternion.clone().invert())
      }
      return
    }
    place(root,0,0,0)
    root.rotation.set(-.35*hang,.02*sin(time*.7)*Number(!still),plan.list??0)
    prop.rotation.x=plan.tilt
    for(const [wrist,side] of [[left,-1],[right,1]]) if(wrist){
      wrist.position.fromArray(plan[side<0?'leftAt':'rightAt'])
      wrist.rotation.z=side*plan.roll
      if(plan.left==='open') wrist.userData.flex(.35)
    }
    if(kind==='roster' && right){
      // Two names to a column, read from the right, first one leaf and then the other.
      const step=THREE.MathUtils.clamp(time-(touch||time),0,.05)
      touch=time
      const k=1-Math.exp(-step*9),on=finger===null?0:1
      const to=on?(finger<8?.075:-.075)+((84+(3-Math.floor(finger%8/2))*93)/448-.5)*.148:.15
      column+=(to-.162-column)*k
      row+=((on?.135-finger%2*.075:0)-row)*k
      right.position.x+=column
      right.position.y+=row*.9
      right.position.z-=row*.43
    }
  }
  return root
}

export {Batch,handShape,riceBowl,rig}
export function hands(kind,flag) {
  if(isWork(kind)) return workHands(kind)
  if(kind.startsWith('hold:')) return heldProp(kind.slice(5))
  if(['meal','papers','dispatch','fence','aid','slate','memory','flag','bury','answer','assist','company','cover','statement'].includes(kind)) return activityHands(kind,flag)
  const gift = kind === 'pouch', long = kind === 'long'
  const { root, material, variant } = rig(kind, true)
  const {item,moving,rounds,casing,strip} = gift
    ? {item:pouchShape(true).mesh(root,material,kind)}
    : propShape(long,root,variant)
  item.rotation.order = 'YXZ'
  const tip = new THREE.Object3D()
  tip.name = 'Tip'
  tip.position.set(0,0,gift ? -.051 : long ? -longEnd : -shortEnd)
  item.add(tip)
  root.userData.tip = tip
  const right = handShape(item,material,1)
  const left = handShape(item,material,-1,gift?'pinch':long?'cup':'grip')
  if(gift){
    right.position.set(.069,-.05,.024)
    right.rotation.set(-.13,.071,-.284)
  }else fitHands(left,right,long)
  root.userData.fists={item,left,right}
  const eject=gift?null:caseFlight(casing,long,item,moving)

  root.userData.pose = ({
    time = 0, walk = 0, aim = 0, fire = 0, reload = 0, sprint = 0, swap = 0,
    pace=time*8.3, lean=0, landing=0, slide=0, cycleBolt=0, roundCount=reload ? 6 : 0,
    shotAge=fire?(1-fire)*.2:Infinity, shot=0, brace=1, empty=false, loadOnStroke=false, still=false,
    breathPhase=time*2.31, effort=0, drawing=false, redraw=0, vault=0, crouch=0, palm
  } = {}) => {
    const motion=still?0:1
    const bob = sin(pace-.21) * walk*motion
    const breath = sin(breathPhase)*motion*(1+.85*effort)
    const lift = sin(PI * reload)
    const turn = sin(tau * reload) * lift
    const ease = gift?1-aim:1-smooth(aim,0,long?.975:.955)
    const sway = ease * motion * (.004 * sin(.67*breathPhase) + bob * (.012 + .011 * sprint) - .012*lean)
    const rise = ease * motion * (.004 * breath - cos(2*pace-.6)*walk*.009*(1-.42*crouch) - .038*landing)
    if(gift){
      item.position.set(.035*ease+sway-.061*lift+.039*sprint,
        -.099+.069*aim+rise-.132*sprint-.078*lift-.99*swap,-.421-.031*aim+.032*lift)
      item.rotation.set(-.225+.009*breath*ease+.235*lift-.279*sprint-.584*swap,
        -.139*ease+sway*.75+.37*sprint-.264*lift,
        .065*ease+.03*bob+.58*lift-.201*sprint+.075*turn+.45*slide*ease)
      left.position.set(-.07-.092*lift,-.049-.153*lift,.018+.092*turn)
      left.rotation.set(-.137+.25*lift,-.113+.248*turn,.284-.36*lift)
      return
    }
    let cycling=0
    if(long) cycling=workRifle(moving,rounds,strip,left,right,cycleBolt,reload,roundCount,loadOnStroke,fire)
    else workPistol(moving,rounds,left,right,shotAge,reload,empty)
    // The butt hits the shoulder before the muzzle climbs. The lighter
    // pistol snaps over the wrists and dips as the slide returns.
    const force=(still?.18:1)*brace
    const setback=force*smooth(shotAge,0,.021)*(1-smooth(shotAge,.021,long?.146:.091))
    const flip=smooth(shotAge,0,long?.045:.043)*(1-smooth(shotAge,.051,long?.235:.136))
    const catchUp=smooth(shotAge,.081,.15)*(1-smooth(shotAge,.15,long?.278:.213))
    const kick=force*(flip-.103*catchUp)
    const work=cycling*(1-lift)*(still?.22:1)
    const stroke=long?(moving.position.z+.049)/.082:0
    const twist=kick*Math.sin(shot*2.4)

    // Carry the stock across the chest with a loose support arm. When
    // shouldering, sweep inward first, then seat the butt and level it.
    const mount=4*ease*(1-ease)*motion
    // The feet can accelerate while the shoulder is still catching recoil.
    const run=smooth(sprint,.2,1)*smooth(shotAge,.09,.28)*ease*(1-lift)*(still?.28:1)
    const stride=run*bob
    const lower=Math.max(swap,redraw*motion)
    const drawArc=motion*4*lower*(1-lower)*(drawing?1:-1)
    const plant=motion*(smooth(vault,0,.23)-smooth(vault,.52,.96))
    // Place both iron sights just below the centre dot at full aim.
    // Cancel roll there so striding doesn't sweep the post off target.
    const depth=long?.49-.08*ease:.336-.118*ease
    const clearance=.0056
    const sight=long?rifleSight:pistolSight
    const y=(long?-.144:-.117)*ease-(sight+depth*clearance)*(1-ease)
    const {position,rotation}=item
    position.set((long?.167:.136)*ease+sway,y+rise,-depth)
    rotation.set(((long?.085:.115)+.009*breath)*ease-clearance*(1-ease),
      (long?.185:.232)*ease+sway*.75,(-.073+.03*bob)*ease)

    // Locomotion and shoulder transitions.
    position.x+=.039*run-.018*mount+.049*drawArc+.054*plant
    position.y+=.009*stride-(long?.113:.075)*run-.61*lower-.014*mount
    position.z+=.021*mount+.015*stride-.034*drawArc
    rotation.x+=.016*stride-(long?.25:.28)*run-.51*lower
    rotation.y+=(long?.46:.22)*run+.12*drawArc-.19*plant
    rotation.z+=.45*slide*ease-.26*run-.078*mount-.224*drawArc-.18*plant

    // Recoil, unlocking and the roll toward the loading hand.
    position.x+=.017*work-(long?.066:.087)*lift
    position.y+=(long?.029:.076)*lift+.008*kick-.028*work
    position.z+=(long?.02:-.091)*lift+(long?.071:.028)*setback+.018*stroke*work
    rotation.x+=(long?.152:.175)*kick+(long?.059:.054)*lift-(.025+.024*stroke)*work
    rotation.y+=(long?.358:-.93)*lift+.039*work+.012*twist
    rotation.z+=.042*kick+.021*twist+(long?.42:-.73)*lift+.075*turn+(.084+.075*stroke)*work
    if(plant && palm && !reload){
      left.position.lerp(item.worldToLocal(palm),plant)
      left.rotation.x+=.89*plant
      left.rotation.z-=1.42*plant
      left.userData.grip(plant,0)
    }
    eject(shotAge,shot)
  }
  root.userData.pose()
  return root
}
