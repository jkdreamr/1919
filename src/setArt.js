import * as T from 'three'
import {build} from './propArt.js'
import {distance,random} from './field.js'

// Small things a scene is about: rice grains on a board, shoes on a step. Each
// one is a few boxes and a function that says where it is right now, or null.
//   {id, parts, at:game=>({x,d,y,yaw})|null, look:'wood'|'matte'|'glow', far}
export class SetArt {
  constructor(scene,tex,sets){
    this.scene=scene
    this.looks={
      wood:new T.MeshLambertMaterial({vertexColors:true,map:tex?.timber??null}),
      matte:new T.MeshLambertMaterial({vertexColors:true}),
      glaze:new T.MeshPhongMaterial({vertexColors:true,specular:0x5a574e,shininess:34})
    }
    this.items=sets.map(set=>({...set,mesh:null}))
  }
  update(game){
    for(const item of this.items){
      const at=item.at(game)
      const shown=!!at && distance(at,game.p)<(item.far??34)
      if(shown && !item.mesh){
        item.mesh=new T.Mesh(build(typeof item.parts==='function'?item.parts():item.parts),this.looks[item.look??'matte'])
        item.mesh.receiveShadow=true
        item.mesh.castShadow=item.shadow!==false
        this.scene.add(item.mesh)
      }
      if(!item.mesh) continue
      item.mesh.visible=shown
      if(!shown) continue
      item.mesh.position.set(at.x,(at.y??0)+(at.flat?0:game.field.ground(at)),-at.d)
      item.mesh.rotation.set(at.pitch??0,-(at.yaw??0),at.roll??0,'YXZ')
    }
  }
}

const rows=(count,make)=>Array.from({length:count},(_,i)=>make(i))
// A pair of straw shoes, toes toward d.
export const shoes=(size=1,color=0xb79a5e,gap=.12)=>[-1,1].flatMap(s=>[
  [s*gap/2,.012*size,0,.085*size,.02*size,.25*size,color],
  [s*gap/2,.035*size,.085*size,.08*size,.035*size,.08*size,color,0,.35],
  [s*gap/2-.034*size,.04*size,-.02*size,.012,.045*size,.15*size,color],
  [s*gap/2+.034*size,.04*size,-.02*size,.012,.045*size,.15*size,color],
  [s*gap/2,.045*size,-.108*size,.075*size,.05*size,.014,color]])
export const bowl=(color=0x8f8672,flip=false,rice=0)=>[
  [0,flip?.055:.012,0,.075,.024,.075,color,0,0,0,14],
  [0,.034,0,flip?.12:.115,.036,flip?.12:.115,color,0,0,0,14],
  [0,flip?.012:.06,0,.145,.024,.145,color,0,0,0,16],
  ...rice?[[0,.075,0,.122,.02,.122,rice,0,0,0,14],[.012,.086,-.01,.08,.018,.08,rice,0,0,0,10]]:[]]

// A stroke of rice grains between two points on a board.
export function grains(strokes,seed=5){
  const rng=random(seed)
  return strokes.flatMap(([x,d,u,v])=>{
    const length=Math.hypot(u-x,v-d),count=Math.max(2,Math.round(length/.0115))
    return rows(count,i=>{
      const t=i/(count-1)
      return [x+(u-x)*t+(rng()-.5)*.004,.029,d+(v-d)*t+(rng()-.5)*.004,.0052,.0045,.0105,rng()>.75?0xcfc0a0:0xf4ecd8,Math.atan2(u-x,v-d)+(rng()-.5)*.7]
    })
  })
}
