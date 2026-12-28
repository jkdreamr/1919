import {point} from './field.js'
import {houses} from './mountains.js'

// Spots the story, the props on them and the art all need to agree about.
export const bowls=point(4.1,28.6),pot=point(-4.1,33),pack=point(-1.8,58),scratch=point(-27.4,84)
// Handbills are pasted on the lane side of three houses.
const wall=i=>houses[i].x+houses[i].face*(houses[i].w/2+.02)
export const bills=[{x:-6,d:28.6,wall:wall(0)},{x:5.2,d:38.4,wall:wall(2)},{x:-7.4,d:41.4,wall:wall(3)}]
export const pegs=point(-7,127.2)
const across=point(6,127)
// A white stone beside the lane for each rope. The first man to pass it is in
// the right place for about four metres.
export const ropes=[{id:'pine',pegs,title:'Pull the first rope',stone:point(1.9,107.4),until:112.4},{id:'logs',pegs:across,title:'Pull the second rope',stone:point(2.3,116.4),until:121}]
export const cairn=point(20.4,267.6)
export const hearth=point(-1.4,297.4),jar=point(-4.6,293.6),extra=point(.9,299.9)
