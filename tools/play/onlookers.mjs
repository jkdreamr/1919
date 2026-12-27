// Somebody without a rifle who stands upright and still, in the open, while
// there is shooting around him and the player is looking. A few seconds of
// that is a person who hasn't understood yet. More is a dummy in a battle.
import {bearing,distance} from '../../src/field.js'

const quiet=3,near=40,eye=.95
// These carry a rifle, on whatever side they are at the moment.
const armedRoles=new Set(['ally','lee','mentor','soldier','enemy'])

export function onlookers(){
  const fired=new Map(),since=new Map(),worst=new Map()
  let next=0,shots=[]
  return {
    look(g,t){
      for(const a of [g.p,...g.people??[]]) if(a.shotAt!==undefined && a.shotAt!==fired.get(a)){
        // The first look only learns when everybody last fired.
        if(fired.has(a) || t>1) shots.push({a,t,x:a.x,d:a.d})
        fired.set(a,a.shotAt)
      }
      if(t<next) return
      next=t+.25
      shots=shots.filter(s=>t-s.t<quiet)
      const armed=shots.length?g.people.filter(a=>a.hp>0 && !a.hidden && a.side<0 && !a.calm && !a.retreating && !a.downed):[]
      const eyes=[...armed,...shots.filter(s=>s.a!==g.p)]
      for(const a of [...g.people??[],...g.locals??[]]){
        const bold=eyes.length && !g.ops?.cutting && !g.ops?.black && a.hp>0 && !a.hidden && !a.side && !a.dummy && !armedRoles.has(a.role) &&
          !(a.down>.4) && !(a.lift<-1) && (a.duck||0)<.4 && !a.seated && !(a.walk>.15) &&
          distance(a,g.p)<70 && Math.cos(bearing(g.p,a)-g.p.yaw)>Math.cos(eye) && g.field.visible(g.p,a,g.p.y,1.2) &&
          shots.some(s=>distance(a,s)<near) && eyes.some(b=>distance(a,b)<near && g.field.visible(b,a,1.5,1.4))
        if(!bold) since.delete(a)
        else{
          if(!since.has(a)) since.set(a,t)
          const who=a.key??a.tag??a.activity??a.role,seconds=t-since.get(a)
          if(!(worst.get(who)?.seconds>=seconds)) worst.set(who,{who,seconds:+seconds.toFixed(1),at:Math.round(t),x:+a.x.toFixed(1),d:+a.d.toFixed(1)})
        }
      }
    },
    get standing(){return [...worst.values()].filter(w=>w.seconds>=quiet).sort((a,b)=>b.seconds-a.seconds)}
  }
}
