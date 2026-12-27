// Reduce the skin for street distance, keeping the original vertex buffer.
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
const {MeshoptSimplifier}=createRequire(process.env.MESHOPT || import.meta.url)('meshoptimizer')
await MeshoptSimplifier.ready
const {index,position,tags}=JSON.parse(readFileSync(0,'utf8'))
const skin=[],rest=[]
for(let i=0;i<index.length;i+=3) (tags[index[i]]===0?skin:rest).push(...index.slice(i,i+3))
const eyes=rest.filter((_,i)=>tags[rest[i-i%3]]>=3)
const points=new Float32Array(position)
const [out]=MeshoptSimplifier.simplify(new Uint32Array(skin),points,3,Math.floor(skin.length*.3/3)*3,.02,['LockBorder'])
console.log(JSON.stringify([...out,...eyes]))
