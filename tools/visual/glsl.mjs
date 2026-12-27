// Checks every shader of a chapter without a browser or a GPU: the game draws
// one frame into a stand-in for WebGL that keeps the sources, and
// glslangValidator (package glslang-tools) compiles and links them.
//   node tools/visual/glsl.mjs <empty folder> [chapters 0,1,2…] [qualities 0,1,2,3]
// BUDGET=1 also counts draw calls and triangles, LIST=1 names the pictures.
import {execFileSync} from 'node:child_process'
import {mkdirSync,statSync,writeFileSync} from 'node:fs'
const [,,out,chapters='0,1,2,3,4,5,6',qualities='0,1,2,3']=process.argv
mkdirSync(out,{recursive:true})

const noop=()=>{}
const ink=()=>new Proxy({measureText:()=>({width:9}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},
{get:(o,k)=>k in o?o[k]:noop,set:(o,k,v)=>(o[k]=v,true)})
const wanted=new Set()
const element=()=>({set src(url){wanted.add(url)},style:{},width:300,height:150,complete:false,addEventListener:noop,removeEventListener:noop,setAttribute:noop,getContext:ink,toDataURL:()=>''})
class ImageData{constructor(a,b,c){Object.assign(this,typeof a==='number'?{width:a,height:b,data:new Uint8ClampedArray(a*b*4)}:{data:a,width:b,height:c})}}
Object.assign(globalThis,{ImageData,devicePixelRatio:1,innerWidth:640,innerHeight:360,window:globalThis,self:globalThis,
  document:{createElement:element,createElementNS:element,fonts:{load:()=>Promise.resolve(),ready:Promise.resolve()},addEventListener:noop},
  requestAnimationFrame:noop,addEventListener:noop,matchMedia:()=>({matches:false,addEventListener:noop})})
for(const name of ['HTMLImageElement','HTMLCanvasElement','ImageBitmap','OffscreenCanvas','VideoFrame','HTMLVideoElement']) globalThis[name]??=class{}

// A WebGL2 context that accepts everything and remembers the programs.
function context(programs,drawn){
  const constants={MAX_TEXTURE_IMAGE_UNITS:34930,MAX_VERTEX_TEXTURE_IMAGE_UNITS:35660,MAX_COMBINED_TEXTURE_IMAGE_UNITS:35661,VERSION:7938,SHADING_LANGUAGE_VERSION:35724,
    SCISSOR_BOX:3088,VIEWPORT:2978,VERTEX_SHADER:35633,FRAGMENT_SHADER:35632,FRAMEBUFFER_COMPLETE:36053,LINK_STATUS:35714,COMPILE_STATUS:35713,ACTIVE_UNIFORMS:35718,ACTIVE_ATTRIBUTES:35721}
  let next=90000
  const calls={
    getExtension:name=>name.includes('disjoint')||/OVR|multisampled/.test(name)?null:{},getSupportedExtensions:()=>[],
    getContextAttributes:()=>({antialias:false,alpha:false}),
    getParameter:n=>n===7938?'WebGL 2.0':n===35724?'WebGL GLSL ES 3.00':n===3088||n===2978?[0,0,640,360]:n===34930||n===35660?16:4096,
    getShaderPrecisionFormat:()=>({precision:23,rangeMin:127,rangeMax:127}),
    createShader:type=>({type}),shaderSource:(shader,source)=>{shader.source=source},
    createProgram:()=>{const p={};programs.push(p);return p},
    attachShader:(p,s)=>{p[s.type===35633?'vert':'frag']=s.source},
    getProgramParameter:(p,n)=>n===35714?true:0,getShaderParameter:()=>true,getProgramInfoLog:()=>'',getShaderInfoLog:()=>'',getShaderSource:s=>s.source,
    checkFramebufferStatus:()=>36053,getError:()=>0,isContextLost:()=>false,getUniformLocation:()=>null,getAttribLocation:()=>-1,getUniformBlockIndex:()=>0,
    drawElements:(mode,count)=>{drawn.calls++;drawn.triangles+=count/3},
    drawArrays:(mode,start,count)=>{drawn.calls++;drawn.triangles+=count/3},
    drawElementsInstanced:(mode,count,type,at,n)=>{drawn.calls++;if(n<1e6) drawn.triangles+=count*n/3},
    drawArraysInstanced:(mode,start,count,n)=>{drawn.calls++;if(n<1e6) drawn.triangles+=count*n/3},
    fenceSync:()=>({}),clientWaitSync:()=>37146
  }
  return new Proxy({drawingBufferColorSpace:'srgb',drawingBufferWidth:640,drawingBufferHeight:360},{get(o,k){
    if(k in o) return o[k]
    if(calls[k]) return calls[k]
    if(k in constants) return constants[k]
    if(typeof k==='string'&&/^[A-Z][A-Z0-9_]+$/.test(k)) return constants[k]=next++
    return typeof k==='string'&&k.startsWith('create')?()=>({}):noop
  },set:(o,k,v)=>(o[k]=v,true)})
}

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
