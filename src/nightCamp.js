import * as T from 'three'
import {lamps,posts} from './nightMove.js'
import {flicker,propMesh} from './props.js'

// The lamp and the stove that are left burning for nobody, the bare poles
// waiting for a coat, and what the evening's small jobs look like at the
// moment they are done.

export class NightCamp{
  constructor(scene,art,field){
    Object.assign(this,{scene,art,field,fires:new Map(),poles:new Map()})
    for(const at of lamps){
      const lamp=at.id==='fire0',root=new T.Group()
      const mesh=propMesh(lamp?{kind:'lantern'}:{kind:'cauldron',lid:true})
      if(lamp){
        // Hung from a bent pole beside the tent flap.
        const pole=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[0,-.1,0],[.03,1.1,0],[-.02,1.75,0],[-.17,1.98,0],[-.34,1.95,0]].map(p=>new T.Vector3(...p))),18,.021,7),
          new T.MeshLambertMaterial({color:0x6a4e35}))
        pole.castShadow=true
        root.add(pole)
        mesh.position.set(-.33,1.93,0)
      }
      root.add(mesh)
      root.position.set(at.x,field.ground(at),-at.d)
      scene.add(root)
      const y=field.ground(at)+(lamp?1.68:.16)
      const halo=art.glow(at.x-(lamp?.33:0),y,at.d+(lamp?0:.17),lamp?1.7:1.2,lamp?0xffb765:0xff8a35,.6)
      // Paper that glows has to stop glowing when the candle is out.
      const paper=[]
      mesh.traverse(node=>{if(node.material?.isMeshBasicMaterial && !node.parent.userData.fire) paper.push(node.material)})
      this.fires.set(at.id,{mesh,halo,paper,lamp,power:0})
    }
    for(const at of posts){
      const root=new T.Group(),wood=new T.MeshLambertMaterial({color:0x7b5a3a})
      const upright=new T.Mesh(new T.CylinderGeometry(.021,.027,1.66,8),wood),bar=new T.Mesh(new T.CylinderGeometry(.016,.02,.8,7),wood)
      upright.position.y=.78
      bar.position.y=1.33
      bar.rotation.z=Math.PI/2
      root.add(upright,bar)
      for(const mesh of root.children) mesh.castShadow=true
      root.position.set(at.x,field.ground(at),-at.d)
      root.rotation.y=Math.PI-at.yaw
      scene.add(root)
      this.poles.set(at.id,root)
    }
  }
  sync(game,dt,still){
    // The list of what has been done is kept through the rest of the night.
    const done=game.ops?.facts.done??[],{clock}=game
    for(const [id,fire] of this.fires){
      fire.power+=(Number(done.includes(id))-fire.power)*(dt>.18||!dt?1:1-Math.exp(-dt*3.2))
      const {power,lamp}=fire,beat=still?.95:.9+.07*Math.sin(clock*8.3+lamp*2)+.05*Math.sin(clock*19)
      fire.halo.visible=power>.02
      fire.halo.material.opacity=(lamp?.62:.5)*power*beat
      for(const material of fire.paper) material.color.setScalar(.1+.95*power*beat)
      flicker(fire.mesh,clock,power>.3)
    }
    // She lets go of the jar when somebody carries it for her.
    const gran=game.ops?.who('gran')
    if(gran) gran.holding=game.ops.facts.jar===undefined?'jar':null
    for(const [id,root] of this.poles) root.visible=!done.includes(id)
  }
  // Which of the two has the light. There is one lamp to share out.
  nearest(p){
    let best=null,gap=Infinity
    for(const at of lamps){
      const fire=this.fires.get(at.id),range=Math.hypot(at.x-p.x,at.d-p.d)
      if(fire.power>.05 && range<gap) best={x:at.x,d:at.d+(fire.lamp?0:.5),y:fire.lamp?1.9:.5,power:fire.power,range:gap=range}
    }
    return best
  }
}

// name, where it happened. Returns true when it has been drawn.
export function moment(view,name,a){
  const p=view.player
  const spot=a?.x!==undefined?a:p
  if(!spot) return false
  const floor=view.field.ground(spot),opacity=view.options.still?.35:.6
  const ahead=(reach,y)=>({x:p.x+reach*Math.sin(p.yaw),d:p.d+reach*Math.cos(p.yaw),y:view.field.ground(p)+y})
  if(name==='cloth'){
    // Beaten dust out of old padding.
    const at={x:spot.x,d:spot.d,y:floor+1.15}
    view.puff(at,0xb9a98a,.5,.55,.16,1.3,{opacity:opacity*.55})
    view.puff({...at,y:floor+.7},0x9d8f76,.42,.6,-.12,1.1,{opacity:opacity*.4})
    return true
  }
  if(name==='ignite'){
    // At the player's own hands it is paper that burns.
    const own=a===p||a?.hp!==undefined&&a.pitch!==undefined
    const at=own?ahead(.55,1.05):{x:spot.x,d:spot.d,y:floor+(spot.id==='fire0'?1.7:.3)}
    view.scatter(at,own?16:11,own?1.1:1.5,true)
    view.puff(at,0xffb45a,own?.55:.9,.32,.12,.5,{glow:true,opacity:.95})
    view.puff({...at,y:at.y+.06},0xff7a24,.35,.5,.5,1.2,{glow:true,opacity:.7})
    for(let i=0;i<(own?5:2);i++) view.puff({...at,y:at.y+.1*i},0x77716a,.18+.06*i,.9+.3*i,.55,.9,{opacity:opacity*.55})
    return true
  }
  if(name==='bowl'){
    const at={x:spot.x,d:spot.d,y:floor+(spot.seated?.62:spot.hp?1.02:.62)}
    for(let i=0;i<3;i++) view.puff({...at,y:at.y+.05*i},0xe8e4da,.1+.05*i,.8+.25*i,.38,.6,{opacity:opacity*.42})
    return true
  }
  if(name==='pottery'){
    const at={...ahead(.5,.35)}
    view.scatter(at,26,2.6,false,'pottery',new T.Vector3(0,1,0))
    // What was in it is black and a good deal older than he is.
    for(let i=0;i<16 && view.effects.length<view.tint.count;i++){
      const angle=i*2.4,speed=.6+view.fxRandom()*2
      view.effects.push({x:at.x,d:at.d,y:at.y,color:soy,rotation:angle,size:.05+view.fxRandom()*.08,life:.7,age:0,rise:.8+view.fxRandom()*2,
        dx:Math.sin(angle)*speed,dz:-Math.cos(angle)*speed,angle})
    }
    view.puff(at,0x9c7a62,.5,.4,.2,1,{opacity:opacity*.7})
    const drop=view.field.props??=[]
    drop.push({kind:'shards',x:at.x,d:at.d,yaw:p.yaw})
    return true
  }
  return false
}
const soy=new T.Color(0x1c0d07)
