// People past the reach of a close look. They keep the rig and the acting of
// cast.js, but all that is on their bodies becomes one mesh on the joints of
// the sewn clothes: one draw for a whole person, at four sizes.
import * as THREE from 'three'
import {figures,UNIT} from './figure.js'

// What a corner is made of. Below ten, src/figure.js reads its folds.
export const SKIN=4, TINTED=6, FACE=7, EYE=8, HAIR=9, PLAIN=10
// Which corners may be welded together: trunk, arms, legs and head.
const LIMB=[0,0,0,0,5,0,0,1,2,1,2,3,4,3,4,3,4,3,4,3,4,3,4]
const HEAD=5

const point=new THREE.Vector3(),fist=new THREE.Vector3(),normal=new THREE.Vector3(),turn=new THREE.Matrix3(),place=new THREE.Matrix4()
const plain={kind:TINTED,uv:[0,0]}

class Merger{
  count=0; index=[]
  position=[]; normal=[]; joints=[]; share=[]; uv=[]; look=[]; tint=[]
  corner(p,n,u,v,kind,sky,r,g,b){
    this.position.push(p.x,p.y,p.z)
    this.normal.push(n.x,n.y,n.z)
    this.uv.push(u,v)
    this.look.push(kind,sky)
    this.tint.push(r,g,b)
    return this.count++
  }
  bones({joints,share},i){
    for(let k=i*4;k<i*4+4;k++){
      this.joints.push(joints[k])
      this.share.push(share[k])
    }
  }
  cloth(outfit,level){
    const {attributes:a,levels}=figures.outfits[outfit]
    const {array}=levels[Math.min(level,levels.length-1)],known=new Int32Array(a.position.count).fill(-1)
    const from={joints:a.joints.array,share:a.share.array}
    for(const i of array){
      if(known[i]<0){
        known[i]=this.corner(point.fromBufferAttribute(a.position,i).multiplyScalar(UNIT),normal.fromBufferAttribute(a.normal,i),
          a.uv.getX(i),a.uv.getY(i),a.look.array[i*2],a.look.array[i*2+1],1,1,1)
        this.bones(from,i)
      }
      this.index.push(known[i])
    }
    return this
  }
  // A stiff part on one joint. `read` turns its own UVs into a kind and a
  // place in an atlas, `grip` closes the fingers.
  part({geometry,bone,matrix,start=0,count=Infinity,read,grip=0}){
    place.copy(figures.unbind[bone]).invert()
    if(matrix) place.multiply(matrix)
    turn.getNormalMatrix(place)
    const {position,normal:facing,color,uv}=geometry.attributes
    const curl=grip&&geometry.morphAttributes.position?.[0]
    const list=geometry.index?.array,last=Math.min(list?.length??position.count,start+count)
    const known=new Int32Array(position.count).fill(-1),own={joints:[bone,0,0,0],share:[255,0,0,0]}
    for(let c=start;c<last;c++){
      const i=list?list[c]:c
      if(known[i]<0){
        point.fromBufferAttribute(position,i)
        // The other end of the morph is a whole hand, not a difference.
        if(curl) point.lerp(fist.fromBufferAttribute(curl,i),grip)
        const {kind,uv:[u,v],shade=1}=read?.(uv.getX(i),uv.getY(i))??plain
        known[i]=this.corner(point.applyMatrix4(place),normal.fromBufferAttribute(facing,i).applyMatrix3(turn).normalize(),
          u,v,kind,220,(color?.getX(i)??1)*shade,(color?.getY(i)??1)*shade,(color?.getZ(i)??1)*shade)
        this.bones(own,0)
      }
      this.index.push(known[i])
    }
  }
  copy(){
    const copy=new Merger()
    for(const [name,value] of Object.entries(this)) copy[name]=value.length===undefined?value:Array.from(value)
    return copy
  }
  // Done growing. As plain lists a full street would hold on to 190 MB, and the
  // game would stop for two frames whenever the browser goes through them.
  pack(){
    for(const name of ['position','normal','uv','look','tint']) this[name]=new Float32Array(this[name])
    for(const name of ['joints','share']) this[name]=new Uint8Array(this[name])
    this.index=new Uint32Array(this.index)
    return this
  }
  // Weld what falls into the same cell of the same limb. Corners that differ
  // in dye or in their place in an atlas keep apart but share one position,
  // so that nothing opens up between them.
  weld(cell){
    const cells=new Map(),kinds=new Map(),map=new Int32Array(this.count),out=new Merger(),where=[]
    const {position,normal:facing,uv,tint,look}=this
    for(let i=0;i<this.count;i++){
      const limb=LIMB[this.joints[i*4]],size=limb===HEAD?cell*.55:cell
      let key=limb
      for(let k=0;k<3;k++) key=key*1024+Math.round(position[i*3+k]/size)+512
      let at=cells.get(key)
      if(!at) cells.set(key,at={id:cells.size,n:0,sum:[0,0,0,0,0,0]})
      at.n++
      for(let k=0;k<3;k++){
        at.sum[k]+=position[i*3+k]
        at.sum[k+3]+=facing[i*3+k]
      }
      const kind=look[i*2]
      let sort=0
      if(kind===FACE||kind===EYE||kind===HAIR) sort=Math.floor(uv[i*2]*24)*32+Math.floor(uv[i*2+1]*24)
      else for(let k=0;k<3;k++) sort=sort*8+Math.round(Math.sqrt(tint[i*3+k])*5)
      sort+=1024*(kind+16*at.id)
      let to=kinds.get(sort)
      if(!to) kinds.set(sort,to={at,first:i,n:0,u:0,v:0,r:0,g:0,b:0,sky:0,id:kinds.size})
      to.n++
      to.u+=uv[i*2]
      to.v+=uv[i*2+1]
      to.r+=tint[i*3]
      to.g+=tint[i*3+1]
      to.b+=tint[i*3+2]
      to.sky+=look[i*2+1]
      map[i]=to.id
    }
    for(const {at,first,n,u,v,r,g,b,sky} of kinds.values()){
      const kind=look[first*2]
      out.corner(point.fromArray(at.sum).divideScalar(at.n),normal.fromArray(at.sum,3).normalize(),
        u/n,v/n,kind<TINTED?kind+PLAIN:kind,sky/n,r/n,g/n,b/n)
      out.bones(this,first)
      where.push(at.id)
    }
    const seen=new Set()
    for(let i=0;i<this.index.length;i+=3){
      const a=map[this.index[i]],b=map[this.index[i+1]],c=map[this.index[i+2]]
      if(where[a]===where[b]||where[b]===where[c]||where[a]===where[c]) continue
      const low=Math.min(a,b,c),high=Math.max(a,b,c),key=(low*65536+a+b+c-low-high)*65536+high
      if(seen.has(key)) continue
      seen.add(key)
      out.index.push(a,b,c)
    }
    return out
  }
  geometry(){
    const g=new THREE.BufferGeometry(),n=this.count
    const pack=(Type,list,size,wide,scale,normalized)=>{
      const array=new Type(n*wide)
      for(let i=0;i<n;i++) for(let k=0;k<size;k++) array[i*wide+k]=Math.round(list[i*size+k]*scale)
      return new THREE.BufferAttribute(array,wide,normalized)
    }
    g.setAttribute('position',pack(Int16Array,this.position,3,4,32767/UNIT,true))
    g.setAttribute('normal',pack(Int8Array,this.normal,3,4,127,true))
    g.setAttribute('joints',pack(Uint8Array,this.joints,4,4,1,false))
    g.setAttribute('share',pack(Uint8Array,this.share,4,4,1,true))
    g.setAttribute('uv',pack(Uint16Array,this.uv,2,2,65535,true))
    g.setAttribute('look',pack(Uint8Array,this.look,2,4,1,false))
    // Dark dyes need the steps, so the root is stored.
    g.setAttribute('tint',pack(Uint8Array,this.tint.map(v=>Math.sqrt(Math.min(1,v))),3,4,255,true))
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.index),1))
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,-.05,0),1.2)
    // Shared by everybody who looks like this for the whole session.
    g.dispose=()=>{}
    return g
  }
}

// The grid in metres that each size is welded to. In the largest only the stiff
// parts are, because welded cloth loses its fine folds.
const CUT=2, SIZES=[.011,.021,.047,.085]
const people=new Map()

export const isKnown=key=>people.has(key)
// parts: a function, because most people are asked for more than once.
// Returns a function from size to geometry. Each is cut when first needed.
export function flatPerson(key,outfit,parts){
  if(!people.has(key)){
    let gear=new Merger(),welded=[]
    const cut=[]
    for(const part of parts()) gear.part(part)
    gear.pack()
    const make=size=>{
      if(!size) return gear.weld(SIZES[0]).cloth(outfit,CUT).geometry()
      // A coarse size is cut from the next finer one, if there is one.
      const from=welded[size-1]??welded[size-2]??(welded[0]??=gear.copy().cloth(outfit,CUT).pack())
      return (welded[size]=from.weld(SIZES[size]).pack()).geometry()
    }
    people.set(key,size=>{
      if(cut[size]) return cut[size]
      cut[size]=make(size)
      if(SIZES.every((_,i)=>cut[i])) gear=welded=null
      return cut[size]
    })
  }
  return people.get(key)
}
