// Checks every shader of a chapter without a browser or a GPU: the game draws
// one frame into a stand-in for WebGL that keeps the sources, and
// glslangValidator (package glslang-tools) compiles and links them.
//   node tools/visual/glsl.mjs <empty folder> [chapters 0,1,2…] [qualities 0,1,2,3]
// BUDGET=1 also counts draw calls and triangles, LIST=1 names the pictures.
import {execFileSync} from 'node:child_process'
import {mkdirSync,statSync,writeFileSync} from 'node:fs'
const [,,out,chapters='0,1,2,3,4,5,6',qualities='0,1,2,3']=process.argv
mkdirSync(out,{recursive:true})

const {context,element,wanted}=await import('./standin.mjs')
const {View,reflectionMap}=await import('../../src/view.js')
const seen=new Set()
let bad=0
for(const quality of qualities.split(',').map(Number)) for(const index of chapters.split(',').map(Number)){
  const programs=[],drawn={calls:0,triangles:0},gl=context(programs,drawn)
  wanted.clear()
  const canvas=Object.assign(element(),{getContext:()=>gl,width:640,height:360,clientWidth:640,clientHeight:360})
  const view=new View(canvas,{quality:Math.min(2,quality),ultra:quality===3,scale:1,fov:65,still:false,reduced:false})
  let crash=''
  try{
    view.renderer.debug.checkShaderErrors=false
    const field=view.load(index,index===5?'mountains':false)
    if(quality) view.scene.environment=reflectionMap(view.art)
    const p={x:0,d:6,yaw:0,pitch:0,y:1.62,hp:100,pace:0,speed:0,aim:0,crouch:0}
    view.camera.position.set(0,1.62+(field.ground?.(p)??0),-6)
    view.art.animate(1,p,.016,1,false,0,0)
    if(process.env.BUDGET){
      // What a steady frame costs from a few places, shadow maps included.
      const {camera}=view,lines=[]
      for(const [x,d,yaw] of [[0,6,0],[0,24,.6],[1,40,3]]){
        Object.assign(p,{x,d,yaw})
        camera.position.set(x,1.62+(field.ground?.(p)??0),-d)
        camera.rotation.set(0,-yaw,0,'YXZ')
        const game={p,field,clock:20,people:[],locals:[],index,stage:0,mountain:index===5,ops:{facts:{}},tags:{},past:()=>false,crowd:[],cast:[]}
        view.art.animate(1,p,.016,1,false,0,0)
        try{view.nature?.(game,1,.016,Math.min(2,quality),false,new Map());view.season?.update(game,p,.016,true)}catch(error){lines.push(error.message)}
        view.scene.traverse(node=>{if(node.matrixAutoUpdate) node.updateMatrix()})
        view.scene.updateMatrixWorld(true)
        camera.updateMatrixWorld()
        for(let i=0;i<4;i++){
          drawn.calls=drawn.triangles=0
          view.daylight?.update(p,camera,i===0)
          if(quality) view.lighting.render(view.scene,index,view.art.sun,{still:true});else view.renderer.render(view.scene,camera)
        }
        lines.push(drawn.calls+' calls '+(drawn.triangles/1e6).toFixed(2)+' M triangles')
      }
      console.log(`quality ${quality} chapter ${index}: `+lines.join(' | '))
      if(process.env.BUDGET==='2'){
        const sum={}
        view.scene.traverseVisible(node=>{
          if(!node.isMesh||!node.count&&node.isInstancedMesh) return
          const g=node.geometry,n=(g.index??g.attributes.position)?.count/3*(node.count??1),name=node.name||node.material.type+' '+g.type
          sum[name]=(sum[name]??0)+n
        })
        console.log(Object.entries(sum).sort((a,b)=>b[1]-a[1]).slice(0,22).map(([k,v])=>k+' '+Math.round(v/1000)+'k').join(', '))
      }
    }
    // Draw what is hidden as well: distant stand-ins and passing effects.
    view.scene.traverse(node=>{node.visible=true;node.frustumCulled=false})
    if(quality) view.lighting.render(view.scene,index,view.art.sun)
    else view.renderer.render(view.scene,view.camera)
  }catch(error){crash=error.stack.split('\n').slice(0,4).join('\n');bad++}
  let checked=0,most=0
  for(const {vert,frag} of programs){
    if(!vert||!frag||seen.has(vert+frag)) continue
    seen.add(vert+frag);checked++
    const name=frag.match(/#define SHADER_NAME (\S+)/)?.[1]??'shader',base=`${out}/q${quality}-c${index}-${checked}-${name}`
    const files=[base+'.vert',base+'.frag']
    // glslang keeps the name average for an extension.
    ;[vert,frag].forEach((text,i)=>writeFileSync(files[i],text.replace(/\baverage\b/g,'averageOf')))
    let report=''
    try{report=execFileSync('glslangValidator',['-l','-q',...files],{encoding:'utf8',stdio:'pipe'})}
    catch(error){bad++;console.log(files[1]+'\n'+(error.stdout+error.stderr).split('\n').filter(line=>line.includes('ERROR')).slice(0,6).join('\n'))}
    // WebGL2 promises only 16 textures to a fragment shader, and Safari gives no more.
    const live=[...report.matchAll(/^(\S+): offset -1, type (8b5[ef]|8b6[02]|8dc[145a-f]|8dd[0-7]), size (\d+)/gm)].flatMap(m=>Array(+m[3]).fill(m[1]))
    most=Math.max(most,live.length)
    if(live.length>16){bad++;console.log(files[1]+' names '+live.length+' textures: '+live.join(' '))}
  }
  let bytes=0
  for(const url of wanted) try{bytes+=statSync('public'+url).size}catch{}
  console.log(`quality ${quality} chapter ${index}: ${checked} new programs, at most ${most} textures, ${wanted.size} pictures of ${(bytes/1048576).toFixed(1)} MB ${crash}`)
  if(process.env.LIST) console.log([...wanted].map(url=>{try{return [Math.round(statSync('public'+url).size/1024),url]}catch{return [0,url]}}).sort((a,b)=>b[0]-a[0]).map(v=>v.join(' ')).join('\n'))
}
process.exit(bad?1:0)
