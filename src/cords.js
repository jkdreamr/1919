import * as T from 'three'

const {sin,cos,PI}=Math
// Rope between people. As much of it hangs as there is to spare, what comes
// down as far as the ground lies there, and with a weight on it it is straight.
const up=new T.Vector3(0,1,0),at=new T.Vector3(),last=new T.Vector3(),run=new T.Vector3(),middle=new T.Vector3()
const turn=new T.Quaternion(),scale=new T.Vector3(),matrix=new T.Matrix4()
const pieces=22

// Three strands, laid to the right.
function strands(){
  if(typeof document==='undefined') return null
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=32
  const c=canvas.getContext('2d')
  c.fillStyle='#d8bd8a'
  c.fillRect(0,0,32,32)
  for(let i=-2;i<4;i++) for(const [shift,color,width] of [[0,'#6f5733',3.4],[4,'#f0dcae',2]]){
    c.strokeStyle=color
    c.lineWidth=width
    c.beginPath()
    c.moveTo(-4,i*16+shift+20)
    c.lineTo(36,i*16+shift-20)
    c.stroke()
  }
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(1,3)
  map.colorSpace=T.SRGBColorSpace
  return map
}

export class Cords{
  constructor(scene,{radius=.0115,links=10}={}){
    this.radius=radius
    this.mesh=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,7,1,true),new T.MeshLambertMaterial({map:strands(),color:0xc4ab7c}),links*pieces)
    this.mesh.frustumCulled=false
    this.mesh.castShadow=true
    this.mesh.count=0
    scene.add(this.mesh)
  }
  begin(){this.n=0}
  // Two places in the world and how much rope there is between them.
  hang(from,to,long,floor=-Infinity){
    const span=from.distanceTo(to),spare=Math.max(0,long-span)
    const drop=Math.sqrt(.375*Math.max(.05,span)*spare)
    for(let i=0;i<=pieces;i++){
      const t=i/pieces
      at.lerpVectors(from,to,t)
      at.y=Math.max(at.y-drop*4*t*(1-t),floor+this.radius)
      if(i) this.piece(last,at)
      last.copy(at)
    }
  }
  // Round somebody's waist, `turns` times.
  loop({x,y,z,yaw=0,wide=.17,deep=.14},turns=1){
    const n=Math.round(16*turns)
    for(let i=0;i<=n;i++){
      const a=i/8*PI,u=wide*cos(a),v=deep*sin(a)
      at.set(x+u*cos(yaw)+v*sin(yaw),y+.022*i/16,z+u*sin(yaw)-v*cos(yaw))
      if(i) this.piece(last,at)
      last.copy(at)
    }
  }
  piece(from,to){
    if(this.n>=this.mesh.instanceMatrix.count) return
    const length=run.subVectors(to,from).length()||.001
    turn.setFromUnitVectors(up,run.divideScalar(length))
    this.mesh.setMatrixAt(this.n++,matrix.compose(middle.addVectors(from,to).multiplyScalar(.5),turn,scale.set(this.radius,length*1.05,this.radius)))
  }
  end(){
    this.mesh.count=this.n
    this.mesh.instanceMatrix.needsUpdate=true
  }
}

// Where the player's own hands are, in the world. They are drawn by a camera
// with another field of view.
export function inHand(view,out){
  if(!view.knuckles) return false
  const wide=Math.tan(view.camera.fov*PI/360)/Math.tan(view.viewCamera.fov*PI/360)
  out.copy(view.knuckles)
  out.x*=wide
  out.y*=wide
  view.camera.localToWorld(out)
  return true
}

// The line of prisoners, from the wrists of one round his hip and back to the
// wrists of the next. The player's own are in front of his eyes.
const wrists=new T.Vector3(),hip=new T.Vector3(),behind=new T.Vector3()
export function roped(view,game){
  const {ops,p}=game,line=game.at?.('rope') && ops?.facts.line
  if(!line){
    if(view.cords) view.cords.mesh.visible=false
    return
  }
  const cords=view.cords??=new Cords(view.scene)
  cords.mesh.visible=true
  cords.begin()
  let before=false
  for(const name of line){
    const a=name==='me'?p:ops.who(name),obj=name==='me'?null:view.actors.get(a)?.obj
    if(!a || a.hidden){before=false;continue}
    const floor=view.field.ground(a),s=Math.sin(a.yaw),c=Math.cos(a.yaw)
    const place=(out,side,y,ahead)=>obj?.visible && !obj.userData.distant?obj.localToWorld(out.set(-side,y,ahead)):
      out.set(a.x+side*c+ahead*s,floor+y,-(a.d-side*s+ahead*c))
    if(name!=='me') place(wrists,0,.93,.33)
    else if(!inHand(view,wrists)) place(wrists,0,1,.35)
    if(before) cords.hang(behind,wrists,Math.max(1.72,behind.distanceTo(wrists)+.015),floor)
    // Under his own arm to the small of his back.
    place(hip,.21,.98,.06)
    place(behind,.1,.97,-.17)
    if(name!=='me') cords.hang(wrists,hip,wrists.distanceTo(hip)+.012,floor),cords.hang(hip,behind,hip.distanceTo(behind),floor)
    before=true
  }
  cords.end()
}
