// What a frame costs where the most is going on: draw calls and triangles of
// every pass, shadow maps included, with the story's own people on their feet.
//   node tools/visual/cost.mjs [raid,march,valley] [1,2,3]
// LIST=1 names the largest meshes.
import {context,element} from './standin.mjs'
const [,,places='raid,march,valley',qualities='1,2,3']=process.argv
const {View}=await import('../../src/view.js')
const {Raid}=await import('../../src/raid.js')
const {Mission}=await import('../../src/mission.js')
const {chapters}=await import('../../src/story.js')
const {random}=await import('../../src/field.js')
const still={forward:0,right:0,run:false,aim:false,crouch:false}
// Where, what is going on, and three ways to look.
const scenes={
  raid:{map:4,ground:true,game:field=>new Raid(field,()=>{},0,0,[]),at:[2,27],look:[0,.9,-1.1]},
  march:{map:1,ground:false,game:field=>new Mission(field,1,()=>{},{index:1,stage:+(process.env.STAGE??7),v:2,deeds:[]},[]),at:[0,10],look:[0,1.6,3.1]},
  valley:{map:4,ground:'hollow',game:field=>new Mission(field,7,()=>{},{index:7,stage:+(process.env.NIGHT??5),v:2,deeds:[]},[]),at:null,look:[0,1.6,3.1]}
}
for(const place of places.split(',')) for(const quality of qualities.split(',').map(Number)){
  Math.random=random(77)
  const drawn={calls:0,triangles:0},gl=context([],drawn),{map,ground,game:make,at,look}=scenes[place]
  const canvas=Object.assign(element(),{getContext:()=>gl,width:1280,height:720,clientWidth:1280,clientHeight:720})
  const view=new View(canvas,{quality:Math.min(2,quality),ultra:quality===3,scale:1,fov:65,still:false,reduced:false})
  view.renderer.debug.checkShaderErrors=false
  // The player's own hands are files that this page can't fetch: about six calls more.
  view.held=view.drawHands=()=>{}
  const field=view.load(map,ground),game=make(field),{p}=game
  for(let i=0;i<400 && !view.prepareCast(game);i++);
  for(let i=0;i<180;i++){game.update(1/30,still);p.hp=100}
  if(at) Object.assign(p,{x:at[0],d:at[1]})
  const lines=[]
  let t=6
  for(const yaw of look){
    for(let i=0;i<6;i++){
      Object.assign(p,{yaw,pitch:0})
      drawn.calls=drawn.triangles=0
      view.render(game,t+=1/30,1/30)
    }
    lines.push(drawn.calls+' calls '+(drawn.triangles/1e6).toFixed(2)+' M')
  }
  console.log(place+' q'+quality+' ('+p.x.toFixed(0)+','+p.d.toFixed(0)+', '+(game.objective?.event??game.stage)+', '+view.actors.size+' people): '+lines.join(' | '))
  if(process.env.LIST){
    // Of the first view, by what is drawn and in which pass.
    const sum={},draw=view.renderer.renderBufferDirect
    view.renderer.renderBufferDirect=(camera,scene,geometry,material,object,group)=>{
      const before=drawn.triangles
      draw.call(view.renderer,camera,scene,geometry,material,object,group)
      const name=(material.isMeshDepthMaterial?'shadow ':material.isShaderMaterial?'pass ':'')+(object.name||(object.isSkinnedMesh?'skinned ':'')+object.material.type+' '+geometry.type)
      const s=sum[name]??={n:0,k:0}
      s.n+=drawn.triangles-before;s.k++
    }
    p.yaw=look[0]
    view.render(game,t+=1/30,1/30)
    const people=[...view.actors].filter(([,e])=>e.obj.visible&&!e.distant).map(([a])=>(a.key??a.role)+(a.story?'*':'')+' '+Math.hypot(a.x-p.x,a.d-p.d).toFixed(0)+'m')
    console.log('  in full: '+people.join(', '))
    const top=key=>Object.entries(sum).sort((a,b)=>b[1][key]-a[1][key]).slice(0,40).map(([k,v])=>k+' '+(key==='n'?Math.round(v.n/1000)+'k':v.k)).join(', ')
    console.log('  triangles: '+top('n')+'\n  meshes: '+top('k'))
  }
}
process.exit(0)
