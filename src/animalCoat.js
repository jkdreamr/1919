import * as T from 'three'

// Original grayscale atlas. The sculpt supplies the colour markings. UVs
// follow the growth direction of the coat, even around the curled tail.
export const plumage=[1,1,510,510], fur=[513,1,510,510]
export const flight=[4,518,244,500], hackle=[514,514,508,508]
export const bare=[400,780,0,0]

// The original artwork was baked locally with a seeded canvas brush
// (seed 1919). Load once across chapter changes, just like the terrain.
const atlas=typeof document==='undefined'?null:
  new T.TextureLoader().load(new URL('./animalCoat.webp',import.meta.url).href)
if(atlas) atlas.flipY=false
export {atlas}
