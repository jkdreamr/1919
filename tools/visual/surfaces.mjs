// Fetch CC0 scans from Poly Haven and bake the game's surfaces from them.
//   npm i --no-save sharp && node tools/visual/surfaces.mjs [outdir]
// Diffuse: ambient occlusion multiplied in, broad tonal drift removed so tiling
// is less obvious, mean and contrast matched to the scan it replaces.
// Alpha carries roughness as .4 + .6r. The normal map is stored separately.
import sharp from 'sharp'
import {mkdir} from 'node:fs/promises'

const out=process.argv[2]||'public/surfaces'
const size=1024
const recipes=[
  {name:'crag',id:'marble_cliff_03',like:'rock_face_03',tint:[1.01,1,.975],neutral:.86,contrast:1.5,occlusion:.8},
  {name:'ash_ground',id:'burned_ground_01',like:'brown_mud_dry',tint:[1.02,1,.985],neutral:.55,contrast:2.3,occlusion:.8,lift:.84},
  {name:'wet_mud',id:'brown_mud_03',like:'dirt_floor',tint:[1.05,1,.92],neutral:.3,contrast:1.3,occlusion:.7,lift:.88}
]
const headers={'User-Agent':'1919-the-forgotten surface pipeline'}
async function fetchMap(files,...names){
  const entry=names.map(n=>files[n]).find(Boolean)
  const response=await fetch(entry['2k'].jpg.url,{headers})
  return Buffer.from(await response.arrayBuffer())
}
const raw=(input,channels=3)=>{
  let image=sharp(input).resize(size,size,{fit:'fill'}).removeAlpha()
  if(channels===1) image=image.greyscale().toColourspace('b-w')
  return image.raw().toBuffer()
}
function stats(data,n=3){
  const mean=Array(n).fill(0),dev=Array(n).fill(0),count=data.length/n
  for(let i=0;i<data.length;i++) mean[i%n]+=data[i]/count
  for(let i=0;i<data.length;i++) dev[i%n]+=(data[i]-mean[i%n])**2/count
  return {mean,dev:dev.map(Math.sqrt)}
}
await mkdir(out,{recursive:true})
for(const {name,id,like,tint,neutral,contrast,occlusion,lift=1} of recipes){
  const files=await (await fetch('https://api.polyhaven.com/files/'+id,{headers})).json()
  const colour=await raw(await fetchMap(files,'Diffuse'))
  const ao=await raw(await fetchMap(files,'AO'),1)
  const rough=await raw(await fetchMap(files,'Rough'),1)
  // Wrap the blur by tiling, so the flattened map still repeats cleanly.
  const strip=await sharp(colour,{raw:{width:size,height:size,channels:3}}).png().toBuffer()
  const third=await sharp(strip).resize(256,256).png().toBuffer()
  const tiled=await sharp({create:{width:768,height:768,channels:3,background:'#000'}})
    .composite([0,1,2].flatMap(x=>[0,1,2].map(y=>({input:third,left:x*256,top:y*256})))).png().toBuffer()
  const blurred=await sharp(tiled).blur(38).png().toBuffer()
  const broad=await sharp(await sharp(blurred).extract({left:256,top:256,width:256,height:256}).png().toBuffer())
    .resize(size,size).removeAlpha().raw().toBuffer()
  const target=stats(await raw(`public/surfaces/${like}.webp`))
  const grey=target.mean.reduce((a,b)=>a+b)/3*lift
  const flat=new Float32Array(size*size*3)
  for(let i=0;i<size*size;i++){
    const shade=1-occlusion*(1-ao[i]/255)
    for(let c=0;c<3;c++) flat[i*3+c]=colour[i*3+c]/(broad[i*3+c]*.7+.3*128)*128*shade
  }
  const own=stats(flat)
  const spread=target.dev.reduce((a,b)=>a+b)/own.dev.reduce((a,b)=>a+b)*contrast
  const pixels=Buffer.alloc(size*size*4)
  for(let i=0;i<size*size;i++){
    const v=[0,1,2].map(c=>(flat[i*3+c]-own.mean[c])*spread)
    const light=(v[0]+v[1]*2+v[2])/4
    for(let c=0;c<3;c++){
      const base=target.mean[c]*lift*(1-neutral)+grey*neutral
      pixels[i*4+c]=Math.max(0,Math.min(255,(base+v[c]*(1-neutral*.5)+light*neutral*.5)*tint[c]))
    }
    pixels[i*4+3]=102+rough[i]*.6
  }
  await sharp(pixels,{raw:{width:size,height:size,channels:4}}).webp({quality:82,alphaQuality:55,effort:6}).toFile(`${out}/${name}.webp`)
  await sharp(await fetchMap(files,'nor_gl')).resize(size,size).removeAlpha().webp({quality:84,effort:6}).toFile(`${out}/${name}_normal.webp`)
  console.log(name,'from',id,own.mean.map(Math.round),'->',target.mean.map(Math.round))
}
