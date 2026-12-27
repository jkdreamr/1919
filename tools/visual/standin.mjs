// Enough of a browser for the renderer to run in Node: a page that draws
// nothing and a WebGL2 context that keeps the shader sources and counts.
const noop=()=>{}
const ink=()=>new Proxy({measureText:()=>({width:9}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},
{get:(o,k)=>k in o?o[k]:noop,set:(o,k,v)=>(o[k]=v,true)})
export const wanted=new Set()
export const element=()=>({set src(url){wanted.add(url)},style:{},width:300,height:150,complete:false,addEventListener:noop,removeEventListener:noop,setAttribute:noop,getContext:ink,toDataURL:()=>''})
class ImageData{constructor(a,b,c){Object.assign(this,typeof a==='number'?{width:a,height:b,data:new Uint8ClampedArray(a*b*4)}:{data:a,width:b,height:c})}}
Object.assign(globalThis,{ImageData,devicePixelRatio:1,innerWidth:640,innerHeight:360,window:globalThis,self:globalThis,
  document:{createElement:element,createElementNS:element,fonts:{load:()=>Promise.resolve(),ready:Promise.resolve()},addEventListener:noop},
  requestAnimationFrame:noop,addEventListener:noop,matchMedia:()=>({matches:false,addEventListener:noop})})
for(const name of ['HTMLImageElement','HTMLCanvasElement','ImageBitmap','OffscreenCanvas','VideoFrame','HTMLVideoElement']) globalThis[name]??=class{}

// A WebGL2 context that accepts everything and remembers the programs.
export function context(programs,drawn){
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
