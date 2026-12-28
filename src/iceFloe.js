import * as T from 'three'
import {random} from './field.js'

// What is left of the river ice in spring: thin plates with a broken outline,
// melted white along the rim and dark in the middle, where the water shows.
export function iceFloe(){
  const roll=random(19),corners=11,points=[],colours=[],index=[]
  const rim=Array.from({length:corners},(_,i)=>{
    const a=(i+.62*(roll()-.5))/corners*2*Math.PI,r=.5*(.68+.32*roll())
    return [r*Math.cos(a),r*Math.sin(a)]
  })
  // Two points to a side, so that an edge is worn and not cut.
  const outline=rim.flatMap(([x,z],i)=>{
    const [u,v]=rim[(i+1)%corners],k=1+.07*(roll()-.6)
    return [[x,z],[(x+u)/2*k,(z+v)/2*k]]
  })
  const n=outline.length,rings=[[.4,.42,.5],[.74,.5,.58],[.9,.46,.84],[.97,.3,1],[1,-.5,.7]]
  const add=(x,y,z,shade)=>{
    const s=shade*(.9+.2*roll())
    points.push(x,y,z)
    colours.push(s*.9,s*.98,s)
  }
  add(0,.4,0,.46)
  for(const [r,y,shade] of rings) for(const [x,z] of outline) add(x*r,y+(y>0?.1*(roll()-.5):0),z*r,shade)
  for(let i=0;i<n;i++) index.push(0,1+(i+1)%n,1+i)
  for(let k=0;k<rings.length-1;k++) for(let i=0;i<n;i++){
    const a=1+k*n+i,b=1+k*n+(i+1)%n
    index.push(a,b,b+n,a,b+n,a+n)
  }
  const shape=new T.BufferGeometry()
  shape.setAttribute('position',new T.Float32BufferAttribute(points,3))
  shape.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  shape.setAttribute('uv',new T.Float32BufferAttribute(points.flatMap((_,i)=>i%3?[]:[points[i]+.5,points[i+2]+.5]),2))
  shape.setIndex(index)
  shape.computeVertexNormals()
  return shape
}
export const iceMaterial=()=>new T.MeshPhongMaterial({vertexColors:true,specular:0x55626b,shininess:70})
