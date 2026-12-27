import * as T from 'three'
import {build} from './propArt.js'
import {propMesh} from './props.js'
import {distance,random} from './field.js'

// Small things a scene is about: rice grains on a board, shoes on a step. Each
// one is a few boxes and a function that says where it is right now, or null.
//   {id, parts, at:game=>({x,d,y,yaw})|null, look:'wood'|'matte'|'glow', far}
export class SetArt {
  constructor(scene,tex,sets){
    this.scene=scene
    this.looks={
      wood:new T.MeshLambertMaterial({vertexColors:true,map:tex?.timber??null,color:new T.Color(1.45,1.45,1.45)}),
      matte:new T.MeshLambertMaterial({vertexColors:true}),
      glaze:new T.MeshPhongMaterial({vertexColors:true,specular:0x5a574e,shininess:34})
    }
    this.items=sets.map(set=>({...set,mesh:null}))
  }
  update(game){
    this.game=game
    for(const item of this.items){
      const at=item.at(game)
      const shown=!!at && distance(at,game.p)<(item.far??34)
      if(shown && !item.mesh && item.page) item.mesh=this.page(item)
      if(shown && !item.mesh && item.prop){
        item.mesh=propMesh(item.prop)
        this.scene.add(item.mesh)
      }
      if(shown && !item.mesh){
        item.mesh=new T.Mesh(build(typeof item.parts==='function'?item.parts():item.parts),this.looks[item.look??'matte'])
        item.mesh.receiveShadow=true
        item.mesh.castShadow=item.shadow!==false
        this.scene.add(item.mesh)
      }
      if(!item.mesh) continue
      item.mesh.visible=shown
      if(!shown) continue
      if(item.level && item.level(game)!==item.shown) this.write(item,item.level(game))
      item.mesh.position.set(at.x,(at.y??0)+(at.flat?0:game.field.ground(at)),-at.d)
      item.mesh.rotation.set(at.pitch??0,-(at.yaw??0),at.roll??0,'YXZ')
    }
  }

  // Something written on: a form, a label, chalk on a wall. `level` counts how
  // much of it has been written so far.
  page(item){
    const {w,l,upright}=item.page,canvas=document.createElement('canvas')
    canvas.width=item.page.px??256
    canvas.height=Math.round(canvas.width*l/w)
    item.canvas=canvas
    item.map=new T.CanvasTexture(canvas)
    item.map.colorSpace=T.SRGBColorSpace
    item.map.anisotropy=4
    const plane=new T.PlaneGeometry(w,l)
    if(!upright) plane.rotateX(-Math.PI/2)
    const mesh=new T.Mesh(plane,new T.MeshLambertMaterial({map:item.map,transparent:!!item.page.clear,polygonOffset:true,polygonOffsetFactor:-2}))
    mesh.receiveShadow=true
    this.scene.add(mesh)
    this.write(item,item.level?.(this.game)??0)
    document.fonts?.load(serif(40),item.page.text??'朴敏在').then(()=>this.write(item,item.shown)).catch(()=>{})
    return mesh
  }
  write(item,level){
    const {canvas}=item,c=canvas.getContext('2d')
    item.shown=level
    c.setTransform(1,0,0,1,0,0)
    c.clearRect(0,0,canvas.width,canvas.height)
    item.page.draw(c,canvas.width,canvas.height,level)
    item.map.needsUpdate=true
  }
}
export const serif=(size,weight=600)=>weight+' '+size+'px "Noto Serif KR","Noto Serif CJK KR",serif'
// Names go down the page.
export function column(c,text,x,y,size,color='#1d1916',lean=0){
  c.fillStyle=color
  c.font=serif(size)
  c.textAlign='center'
  c.textBaseline='middle'
  for(const [i,letter] of [...text].entries()){
    c.save()
    c.translate(x+lean*2.2*Math.sin(i*2.3+1),y+i*size*1.12)
    c.rotate(lean*.05*Math.sin(i*3.1+.6))
    c.fillText(letter,0,0)
    c.restore()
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
