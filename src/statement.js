import * as T from 'three'
import {random} from './field.js'

// Handwritten 박민재. Draw strokes directly so they are also legible on
// systems without Korean fonts. Each repetition varies slightly in pressure.
const strokes=[
  [[2,4],[3,28],[22,27]],[[22,3],[22,29]],[[3,15],[22,14]],
  [[33,0],[32,34]],[[33,15],[44,14]],[[8,39],[32,38],[31,55]],
  [[54,5],[55,30]],[[54,5],[75,4],[74,30],[55,30]],[[87,0],[86,36]],
  [[60,37],[61,53],[89,52]],
  [[100,9],[123,7],[114,24],[99,42]],[[114,25],[126,39]],
  [[133,3],[132,52]],[[134,24],[143,23]],[[144,0],[144,54]]
]

function sheet(side,cover=false){
  const rand=random(313+side)
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=704
  const ctx=canvas.getContext('2d')
  const shade=ctx.createLinearGradient(0,0,512,0)
  for(const [x,color] of [[0,'#ba9b6d'],[.04,'#e6d7b9'],[.47,'#dbc7a4'],[.5,'#c7ae8a'],[.51,'#eddec0'],[1,'#ccb38b']]){
    shade.addColorStop(x,color)
  }
  ctx.fillStyle=shade
  ctx.fillRect(0,0,512,704)
  ctx.fillStyle='#6a432520'
  for(let i=0;i<19000;i++) ctx.fillRect(rand()*512,rand()*704,rand()*5,1)
  ctx.strokeStyle='#82382e78'
  ctx.lineWidth=2
  ctx.strokeRect(28,34,456,636)
  ctx.lineCap=ctx.lineJoin='round'
  for(let i=0;i<(cover?1:16);i++){
    ctx.save()
    if(cover){
      ctx.translate(89,264)
      ctx.scale(2.17,2.17)
    }else{
      ctx.translate(61+i%2*226+rand()*16,46+Math.floor(i/2)*79+rand()*9)
    }
    ctx.transform(1,.05-rand()*.13,-.07-rand()*.13,.89+rand()*.16,0,0)
    for(const path of strokes){
      ctx.beginPath()
      for(const [x,y] of path) ctx.lineTo(x+rand()*2,y+rand()*2)
      ctx.lineWidth=2.4+rand()*2.5
      ctx.strokeStyle=rand()>.18?'#2d231ddf':'#4a3626ce'
      ctx.stroke()
    }
    ctx.restore()
  }
  if(cover){
    ctx.fillStyle='#792a24'
    ctx.fillRect(0,507,512,10)
    ctx.fillRect(0,522,512,4)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const geometry=new T.PlaneGeometry(.22,.302,16,2)
  const points=geometry.attributes.position
  for(let i=0;i<points.count;i++){
    points.setZ(i,.007*Math.sin(points.getX(i)*36)+.03*points.getY(i))
  }
  return new T.Mesh(geometry,new T.MeshBasicMaterial({map,side:T.DoubleSide}))
}

export function statement(root,left,right){
  const first=sheet(-1)
  const last=sheet(1)
  const cover=sheet(0,true)
  root.add(first,last,cover)
  root.userData.pose=({time,action,unfold})=>{
    const rise=T.MathUtils.smoothstep(action,0,.58)
    root.position.set(0,-.43+.406*rise+.003*Math.sin(time*2.4),-.51)
    root.rotation.set(-.15,.02,.043*Math.sin(time*1.6))
    const spread=.004+.11*unfold
    first.position.set(-spread,0,-.012*(1-unfold))
    first.rotation.z=.12-.07*unfold
    last.position.x=spread
    last.rotation.z=-.04
    cover.position.set(spread,-.5*unfold,.025+.095*unfold)
    cover.rotation.set(-unfold*.77,0,-.03-.33*unfold)
    cover.visible=unfold<.95
    left.position.set(-spread-.11,-.065,.025)
    right.position.set(spread+.11,-.066,.025)
    left.rotation.z=-.35
    right.rotation.z=.35
  }
}
