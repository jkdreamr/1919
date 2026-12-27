// The rope from his two fists to the ring in the ox's nose. The fists belong to
// the hands' own picture; the rope is out in the world, so that she can hide it.
import * as T from 'three'
import {holds,reinsLead} from './props.js'

const parts=16,plan=holds.reins,rest=.15
const a=new T.Vector3(),b=new T.Vector3(),middle=new T.Vector3(),up=new T.Vector3(0,1,0),turn=new T.Quaternion(),size=new T.Vector3(),matrix=new T.Matrix4()

export class Reins {
  constructor(scene){
    this.cord=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,6),new T.MeshLambertMaterial({color:0x9a7c4c}),2*parts)
    this.cord.frustumCulled=false
    this.cord.castShadow=true
    scene.add(this.cord)
    this.curve=new T.CatmullRomCurve3([0,1,2,3].map(()=>new T.Vector3()),false,'centripetal')
  }
  update(view,game){
    const cart=game.ops?.cart,tug=cart?.state.tug,wagon=view.props?.wagon
    this.cord.visible=tug!=null && !!wagon?.root.visible
    if(!this.cord.visible) return
    const {root,head}=wagon.ox,{camera,viewCamera,motion}=view
    const lift=motion.holding==='reins'?motion.lift??0:0,held=lift*lift*(3-2*lift)
    root.updateMatrixWorld()
    wagon.cart.root.updateMatrixWorld()
    for(const side of [-1,1]){
      // The hand on that side comes back to the ribs, the other one gives.
      const pull=Math.max(0,side*tug),give=Math.max(0,-side*tug)
      const at=plan[side<0?'leftAt':'rightAt']=[side*(rest+.05*pull-.03*give),.035*give-.045*pull,.13*pull-.09*give]
      const end=view.models['hold:reins']?.getObjectByName('reins')?.children[side<0?0:1]
      end?.position.fromArray(at)
      if(end) end.rotation.z=side*plan.roll
      const [from,sag,neck,ring]=this.curve.points
      from.fromArray(reinsLead).applyAxisAngle(size.set(0,0,1),side*plan.roll)
      from.add(a.fromArray(plan.eye)).add(a.fromArray(at))
      from.y-=.42*(1-held)
      // From the picture of the hands into the world, at the same place on the screen.
      const reach=from.length()
      from.project(viewCamera).setZ(.5).unproject(camera)
      a.setFromMatrixPosition(camera.matrixWorld)
      from.sub(a).setLength(reach).add(a)
      if(held<1) from.lerp(wagon.cart.root.localToWorld(b.set(-side*.3,1.1,1)),1-held)
      ring.copy(head.localToWorld(a.set(-side*.06,-.12,.49)))
      neck.copy(root.localToWorld(a.set(-side*.35,1.24,.5)))
      sag.lerpVectors(from,neck,.5)
      sag.y-=.13*(1-.85*pull)+.09*give
      this.curve.getPoint(0,a)
      for(let i=0;i<parts;i++,a.copy(b)){
        this.curve.getPoint((i+1)/parts,b)
        middle.addVectors(a,b).multiplyScalar(.5)
        turn.setFromUnitVectors(up,size.subVectors(b,a).normalize())
        this.cord.setMatrixAt((side<0?0:parts)+i,matrix.compose(middle,turn,size.set(.0085,a.distanceTo(b)*1.04,.0085)))
      }
    }
    this.cord.instanceMatrix.needsUpdate=true
  }
}
