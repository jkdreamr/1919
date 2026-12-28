import {point} from './field.js'
import {fencePost,signs as taught} from './places.js'

// Where things are in the ruined village. All of them are places the player
// stood the day before market day.
export const doorway=point(-4.9,51.3)
export const counter={bowl:point(2.86,35.5),ledger:point(2.86,36.4),socks:point(2.86,35.15)}
// What is lying in the road between the first doorstep and the shop.
export const left={can:point(-2.3,46.4),hat:point(-.3,40.6)}
// Eun-ji's three signs on the school wall, and the one she hadn't got to.
export const signs=[...taught,{letter:'ㅇ',x:taught[0].x-1.05,d:taught[2].d}].map(sign=>({...sign,y:.72}))
export const lesson=point(signs[3].x,signs[3].d+.1)
export const knot=point(fencePost.x,fencePost.d)
export const step=point(.45,3.98)
export const table=point(-.9,1)
export const basin=point(3.3,2.85)
// Under the window, at the height of a small girl.
export const tally=point(2.62,3.36)
export const pouch=point(1.8,2.25)
export const desk=point(3.02,1.72)
export const grave=point(-1.9,-6.2)
export const board=point(-1.9,-6.85)
export const bed=point(2.7,-1.3)
// Where Grandmother had the last notice read to her.
export const notices=point(3.15,31.3)
