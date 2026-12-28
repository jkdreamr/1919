import {bearing,distance} from './field.js'

// Nobody talks to a friend along the barrel of a rifle. How far the weapon is
// down: 0 ready, 1 pointing at the ground while he listens, 2 out of the way
// altogether, for a grave or for somebody who is dying.
const ahead=(p,a)=>Math.cos(bearing(p,a)-p.yaw)
export function lowered(game){
  const {p,ops}=game
  if(p.fire || p.aim>.08 || game.reload || game.blow || game.arm || game.manning) return 0
  // Soldiers who haven't seen him are still soldiers.
  const threat=game.fighting && (!ops || ops.tension) || ops?.tension || game.people.some(a=>a.side<0 && a.hp>0 && !a.captive && !a.hidden && !a.fled && distance(a,p)<34)
  if(ops?.solemn) return 2
  if(threat) return 0
  const {speaker}=game
  if(speaker && speaker.side>=0 && speaker.hp>0 && distance(speaker,p)<7 && ahead(p,speaker)>.3) return 1
  // Right in front of him, whether he is talking or not.
  return game.people.some(a=>a.side>=0 && a.hp>0 && !a.hidden && distance(a,p)<(game.lowered>.5?4.6:3.8) && ahead(p,a)>(game.lowered>.5?.8:.88))?1:0
}
