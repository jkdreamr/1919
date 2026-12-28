// Stand-in until the real ones are merged.
import {distance} from './field.js'
export function explode(game,at,{shooter}={}){
  game.emit('blast',{...at,y:.3})
  for(const a of [game.p,...game.people]) if(a.hp && !a.hidden){
    const r=distance(a,at)
    if(r<5 && game.field.visible(at,a,.4,.9)) game.damage(a,r<2.4?120:60*(1-(r-2.4)/2.6),{x:a.x,d:a.d,y:.9},shooter)
  }
}
