// Build the game so that it runs from any folder, with few files.
//   node tools/preview/build.mjs <folder>
// The normal build wants the root of a domain and keeps every spoken line in a
// file of its own. Here paths are relative and the lines lie in packs of two
// megabytes, in the order of the story.
import {createHash} from 'node:crypto'
import {cpSync,mkdirSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'vite'

const root=fileURLToPath(new URL('../../',import.meta.url)),out=resolve(process.argv[2]??join(root,'dist-preview'))
const stage=out+'.public'
for(const folder of [out,stage]) rmSync(folder,{recursive:true,force:true})
mkdirSync(join(stage,'voices'),{recursive:true})
const assets=readdirSync(join(root,'public'),{withFileTypes:true}).filter(f=>f.name!=='voices')
for(const {name} of assets) cpSync(join(root,'public',name),join(stage,name),{recursive:true})

const map=JSON.parse(readFileSync(join(root,'src/voiceMap.json'),'utf8'))
const early=['raid','village','market','flight','detention','prison','ashes','river','newYear','riceCart','whistle','willow','ox','longNight','springHollow','nightMove','noodle','mountain','final','epilogue']
const files=readdirSync(join(root,'src')).filter(f=>f.endsWith('.js'))
const rank=f=>{const i=early.findIndex(name=>f.startsWith(name));return i<0?early.length:i}
const story=files.sort((a,b)=>rank(a)-rank(b)||(a<b?-1:1)).map(f=>readFileSync(join(root,'src',f),'utf8')).join('\n')
const takes=[...new Map(Object.entries(map).map(([text,[id]])=>[id,story.indexOf(text.split('|').at(-1))])).entries()].sort((a,b)=>a[1]-b[1])
const where={},names=[]
let pack=[],size=0,n=0
const flush=()=>{
  if(!pack.length) return
  // Named after what is in it. A browser that kept an old pack under the same
  // name would cut the wrong lines out of it.
  const bytes=Buffer.concat(pack),name=createHash('sha256').update(bytes).digest('hex').slice(0,10)
  writeFileSync(join(stage,'voices',name+'.bin'),bytes)
  names.push(name);n++
  pack=[];size=0
}
for(const [id] of takes){
  const bytes=readFileSync(join(root,'public/voices',id+'.mp3'))
  if(size+bytes.length>2e6) flush()
  where[id]=[n,size,bytes.length]
  pack.push(bytes);size+=bytes.length
}
flush()

const folders=assets.filter(f=>f.isDirectory()).map(f=>f.name).join('|'),loose=assets.filter(f=>!f.isDirectory()).map(f=>f.name.replace('.','\\.')).join('|')
const absolute=new RegExp('(["\'])/((?:'+folders+')/|(?:'+loose+')\\b)','g')
await build({root,base:'./',publicDir:stage,logLevel:'warn',build:{outDir:out,emptyOutDir:true,chunkSizeWarningLimit:1e5,
  // Names that change only with the content, so that an update sends what
  // changed and no browser mixes an old file with a new one. The
  // hundred slices of the Korean face travel inside the style sheet.
  assetsInlineLimit:file=>file.endsWith('.woff2'),rollupOptions:{output:{entryFileNames:'assets/game-[hash].js',chunkFileNames:'assets/[name]-[hash].js',assetFileNames:'assets/[name]-[hash][extname]'}}},plugins:[{
  name:'anywhere',enforce:'pre',
  resolveId:id=>id==='packed-voices'?'\0packed-voices':null,
  load:id=>id==='\0packed-voices'?`const where=${JSON.stringify(where)},names=${JSON.stringify(names)},packs=new Map()
export async function take(id){
  const [n,from,length]=where[id]
  let pack=packs.get(n)
  packs.delete(n)
  pack??=fetch('voices/'+names[n]+'.bin').then(r=>{if(!r.ok) throw Error(r.status);return r.arrayBuffer()})
  packs.set(n,pack)
  if(packs.size>14) packs.delete(packs.keys().next().value)
  try{return (await pack).slice(from,from+length)}catch(e){packs.delete(n);throw e}
}`:null,
  transform(code,id){
    if(!id.startsWith(join(root,'src')) || !id.endsWith('.js')) return
    if(id.endsWith('audio.js')){
      const plain=/fetch\('\/voices\/' \+ id \+ '\.mp3\?v=\d+'\)\s*\.then\(response => response\.arrayBuffer\(\)\)/
      if(!plain.test(code)) throw Error('audio.js loads its lines in another way now')
      code="import {take as unpack} from 'packed-voices'\n"+code.replace(plain,'unpack(id)')
    }
    return {code:code.replace(absolute,'$1$2'),map:null}
  },
  transformIndexHtml:html=>html.replace(/(<title>.*?<\/title>)/,`$1\n  <meta name="claude:search" content="A first-person historical drama for desktop browsers, set in Korea and Manchuria from 1919 to 1945. The player walks, talks, helps people, hides and fights through eleven chapters with mouse and keyboard. Photographic 3D villages, winter camps and mountains. Work-in-progress preview build of a WebGL game.">`),
  // Every browser that can draw this reads woff2.
  generateBundle(_,bundle){for(const name of Object.keys(bundle)) if(name.endsWith('.woff')) delete bundle[name]}
}]})
rmSync(stage,{recursive:true,force:true})
console.log(n+' packs of voices, built in '+out)
