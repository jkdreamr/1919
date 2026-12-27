import {chapters} from './story.js'
import {raid} from './raid.js'

// The order the story is told in. It opens on the road in the spring of 1920,
// goes back a year, and comes round to the same crossroads in time.
export const order=['road',0,1,2,3,9,4,'raid',11,7,10,5,6,8]
export const after=part=>order[order.indexOf(part)+1]
// The evening and the night after the raid belong to the same chapter and
// have no cards.
// The picture on each card in public/scenes.
const scenes={0:'village',1:'march',2:'prison',3:'ashes',9:'ice',4:'camp',10:'noodles',5:'dispatch',6:'end',8:'home'}
// What a title in Korean says to somebody who can't read it.
export const meanings={1:'Manse · Long live Korea',4:'Dongnipgun · The Independence Army'}
export const titles=order.slice(1).filter(part=>part!==7 && part!==11).map(part=>part==='raid'?
  {level:'raid',part:'Chapter VI',name:raid.name,date:'Spring 1920  ·  Manchuria',scene:'rear',
    stakes:raid.stakes,context:raid.context}:
  {level:part,part:chapters[part].part,name:chapters[part].name,means:meanings[part],date:chapters[part].date,scene:scenes[part],stakes:chapters[part].stakes,context:chapters[part].context})
export const mapOf=index=>chapters[index].map??index
export const titleOf=part=>titles.find(card=>card.level===part)

// What one chapter hands to the next: the people who were helped, where the
// courier went, what became of the men in the road and the wounded.
export const carried=game=>({
  known:game.remembered??[],
  destination:game.destination,
  raid:game.raid,
  valley:game.valley
})
export const opening=(index,{raid,valley}={})=>({index,stage:0,fresh:true,
  ...index===5 && {mountain:true},...raid && {raid},...valley && {valley}})
