import * as T from 'three'
import {ConvexHull} from 'three/addons/math/ConvexHull.js'

// Coordinates in the unit footprint, with the fourth value giving the
// exposure to skylight. Separate, overlapping lobes leave real clefts in
// the silhouette. Build each hull once, from the same floats the GPU sees.
function granite(){
  const positions=[],light=[],indices=[],hulls=[]
  function lobe(points){
    const ids=new Map()
    for(const [x,y,z,exposure] of points){
      ids.set(new T.Vector3(Math.fround(x),Math.fround(y),Math.fround(z)),light.length)
      positions.push(x,y,z)
      light.push(exposure)
    }
    const hull=new ConvexHull().setFromPoints([...ids.keys()])
    const planes=[]
    for(const {edge,normal,constant} of hull.faces){
      indices.push(ids.get(edge.tail().point),ids.get(edge.head().point),ids.get(edge.next.head().point))
      planes.push(normal.x,normal.y,normal.z,constant)
    }
    hulls.push({planes:new Float64Array(planes),top:Math.max(...points.map(point=>Math.fround(point[1])))})
  }
  // Raised spine, scoured on one side and sheared away on the other.
  lobe([
    [-.47,-.05,-.16,1],[-.33,-.05,.33,1],[.25,-.05,.34,1],
    [.436,-.05,-.08,1],[.18,-.05,-.39,1],[-.24,-.05,-.43,1],
    [-.495,.43,.028,1.62],[-.408,.59,.312,1.81],[-.12,.325,.448,1.18],
    [.225,.44,.28,1.45],[.421,.50,.02,1.19],[.309,.39,-.335,1.6],
    [.07,.50,-.473,1.78],[-.26,.56,-.423,1.68],[-.446,.6,-.209,1.71],
    [-.46,.749,.12,1.97],[-.317,.876,.249,2.04],[-.079,.82,.381,1.97],
    [.113,.753,.292,1.96],[.32,.61,-.093,1.32],[.253,.735,-.296,1.85],
    [-.176,.832,-.336,1.84],[-.367,.803,-.19,2.01],
    [-.216,.996,.112,2.18],[.026,.937,.23,2.03],[.123,.873,-.199,1.97]
  ])
  // A slab split along the dipping joint on the lower shoulder.
  lobe([
    [.049,-.045,.282,.93],[.28,-.045,.43,1.12],[.483,-.045,.12,1],
    [.381,-.045,-.302,1.05],[.188,-.045,-.219,.89],
    [.098,.407,.384,1.25],[.322,.38,.424,1.87],[.496,.335,.116,1.62],
    [.457,.446,-.196,1.81],[.385,.583,-.281,1.78],
    [.468,.59,.035,1.98],[.311,.742,.179,2.13],[.182,.801,.264,2.28],
    [.212,.764,.294,2.19],[.293,.671,.336,1.75],[.179,.795,-.013,1.18]
  ])
  // Partially buried fragments. Keep every edge inside the navigation
  // box so it can cheaply reject rays before the plane tests.
  lobe([
    [-.354,-.045,.36,1],[-.14,-.045,.498,.96],[.235,-.045,.455,1.02],
    [.17,-.045,.215,.94],[-.246,-.045,.173,.92],[-.298,.205,.435,1.57],
    [.08,.168,.474,1.69],[.174,.27,.354,1.71],[-.201,.368,.452,1.83]
  ])
  lobe([
    [-.47,-.04,-.309,.95],[-.316,-.04,-.483,1],[-.051,-.04,-.457,1],
    [-.13,-.04,-.16,.91],[-.467,.324,-.315,1.57],[-.297,.533,-.386,1.72],
    [-.105,.192,-.449,1.79],[-.298,.19,-.487,1.59]
  ])
  return {positions,light,indices,hulls}
}

let shared
export function coverGranite(){
  const {positions,light,indices}=shared??=granite()
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('exposure',new T.Float32BufferAttribute(light,1))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// Clip the finite ray against each convex piece. Preserve its parameter
// through the inverse instance transform: sight lines use [0,1] and
// weapon rays use metres. No per-shot allocations or triangle scans.
export function graniteSolid(x,d,w,h,l,yaw){
  const {hulls}=shared??=granite()
  // Cover uses quarter turns to stay within its axis-aligned footprint.
  // Renderer Z is south, while Field depth is north.
  const cos=Math.round(Math.cos(yaw)),sin=Math.round(Math.sin(yaw))
  const xx=cos/Math.fround(w),xd=sin/Math.fround(w)
  const zx=sin/Math.fround(l),zd=-cos/Math.fround(l)
  const yy=1/Math.fround(h)
  const cx=Math.fround(x),cd=Math.fround(d)
  return (x,d,y,vx,vd,vy,max)=>{
    const u=(x-cx)*xx+(d-cd)*xd,v=y*yy,z=(x-cx)*zx+(d-cd)*zd
    const du=vx*xx+vd*xd,dv=vy*yy,dz=vx*zx+vd*zd
    hull: for(let j=0;j<hulls.length;j++){
      const {planes:p,top}=hulls[j]
      if(v>top && v+max*dv>top) continue
      let near=0,far=max
      for(let i=0;i<p.length;i+=4){
        const a=p[i],b=p[i+1],c=p[i+2]
        const gap=p[i+3]-a*u-b*v-c*z
        const slope=a*du+b*dv+c*dz
        // Inside this plane when slope*t <= gap. Clip only the outside
        // endpoint, rejecting the whole piece if both ends are outside.
        if(slope*near>gap){
          if(slope*far>gap) continue hull
          near=gap/slope
        }else if(slope*far>gap){
          far=gap/slope
        }
      }
      max=near
    }
    return max
  }
}
