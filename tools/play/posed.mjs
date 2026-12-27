// The step between the simulation and the pictures: what everybody's hands
// and body are doing. It only runs in the browser otherwise, where a mistake
// in one scene of one chapter stops the game and no other test sees it.
import {advanceAct,direction,haulShift,involved,lieOf,seatOf,woundedFirst} from '../../src/staging.js'
import {distance} from '../../src/field.js'
import {Vector3} from 'three'

export function posed(every=.1){
  const states=new Map(),spot=new Vector3()
  let last=0
  return g=>{
    const dt=g.clock-last
    if(dt>=0 && dt<every) return
    last=g.clock
    const view={field:g.field,actors:states}
    for(const a of woundedFirst([...g.people??[],...g.locals??[]])){
      if(a.hidden || distance(a,g.p)>45) continue
      if(!states.has(a)) states.set(a,{walk:0,pace:0})
      const state=states.get(a)
      state.walk=a.walk||0
      advanceAct(state,a,Math.min(Math.max(dt,0),.17))
      const out=direction(view,g,state,a,Math.min(Math.max(dt,0),.17))
      const all=[out.escort,out.carried,seatOf(state),lieOf(state),...out.act?.at?.toArray()??[]]
      // One of these that isn't a number and the whole person is drawn nowhere.
      for(const key of ['x','d','yaw','walk','duck','down','lift','aim','fire','wave','fear','grief']) if(typeof a[key]==='number' && !Number.isFinite(a[key]))
        throw Error((a.tag??a.key??a.role)+' is invisible: '+key+' is '+a[key])
      if(!all.every(Number.isFinite)) throw Error('nobody can hold on like that: '+(a.tag??a.role)+' '+(a.pose??''))
      involved(a)
      haulShift(view,g,a,spot.set(a.x,0,-a.d))
    }
  }
}
