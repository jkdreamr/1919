import * as T from 'three'
import {acts,actOf} from './acts.js'
import {clamp,distance,point} from './field.js'
import {chest} from './company.js'

// Turns what the simulation says about two or three people holding on to
// each other into places for their hands. The wounded are posed first, so
// that everybody else can take hold of the body that is really on screen.
export const held=a=>a.draggedBy || a.carriedBy
// Some scenes put somebody on a back or an ox themselves and only say so.
const bearers=a=>Array.isArray(a.carriedBy)?a.carriedBy:null
export const holding=a=>a.dragging || a.carrying
export const involved=a=>!!(held(a) || holding(a) || a.pose && acts[a.pose])

export function woundedFirst(people){
  if(!people.some(held)) return people
  return [...people].sort((a,b)=>Number(!!held(b))-Number(!!held(a)))
}

// What fright does to people is up to the person. Nobody is in step.
const little=a=>a.role==='child'||a.role==='sister'||a.small
const nerve=a=>Math.abs(Math.sin((a.seed||1)*7.13))
// A grown-up with a child tucked in beside her bends over the child instead.
export function shelter(people){
  const down=people.filter(a=>a.fright?.arrived && a.afraid && a.hp)
  for(const a of down) a.fright.shelters=!little(a) && down.some(b=>little(b) && distance(a,b)<1.2)
}
function scared(state,a){
  const {fright}=a
  if(!fright || !a.afraid || fright.up!==undefined) return null
  if(!fright.arrived) return state.walk>.35?'dash':null
  if(little(a)) return nerve(a)<.55?'ears':'cower'
  if(fright.shelters) return 'shield'
  return nerve(a)<.24?'ears':'cower'
}

const wanted=(state,a)=>{
  if(!a.hp) return null
  if(a.serving) return a.serving
  if(a.lob) return 'lob'
  if(a.directs) return 'direct'
  if(a.dragging) return 'drag'
  if(a.draggedBy) return 'dragged'
  if(held(a) || holding(a)) return null
  const fear=a.down>.3?null:scared(state,a)
  if(fear) return fear
  const kind=a.holding?.kind??a.holding
  const act=actOf(a)
  // Nothing in his hands, nothing to hold. A save can come back that way.
  const name=(act==='hold' && !kind?null:act)??(a.still?.low && !a.path?.length?'hide':null)??({notebook:'note',megaphone:'announce'}[kind]??(kind?'hold':null))
  if(!name || a.down>.3) return null
  return acts[name].still && state.walk>.2?null:name
}

// One act at a time. The old one lets go before the next one starts.
export function advanceAct(state,a,dt){
  const name=wanted(state,a)
  const act=state.act??={name,weight:Number(!!name),low:0,fresh:true}
  if(!dt || dt>.18){
    if(act.name!==name) Object.assign(act,{name,weight:Number(!!name)})
  }else if(act.name===name) act.weight=Math.min(1,act.weight+dt/(name==='dash'||name==='lob'||name==='direct'?.2:.42))
  else{
    act.weight=Math.max(0,act.weight-dt/.3)
    if(!act.weight) act.name=name
  }
  act.low+=(clamp(a.ducking??0,0,1)-act.low)*(dt?1-Math.exp(-dt*8):1)
  return act.name?act:null
}
// How far down on the heels an act puts somebody.
export function seatOf(state){
  const act=state.act
  if(!act?.name) return 0
  if(['drag','offer'].includes(act.name)) return act.weight&&T.MathUtils.smoothstep(act.low,.3,.85)
  return act.weight && acts[act.name].kneel?1:0
}
export const lieOf=state=>state.act?.name && acts[state.act.name].lie?T.MathUtils.smoothstep(state.act.weight,0,1):0

const side=(a,b)=>(b.d-a.d)*Math.sin(a.yaw)-(b.x-a.x)*Math.cos(a.yaw)

// The part of somebody lying down that is closest to the hands.
function patient(game,a){
  let best=1.7,found=a.patient??null
  if(!found) for(const other of game.people){
    if(other===a || !(other.down>.5 || !other.hp)) continue
    const gap=distance(a,chest(other))
    if(gap<best) best=gap,found=other
  }
  if(!found) return null
  const hands=point(a.x+.45*Math.sin(a.yaw),a.d+.45*Math.cos(a.yaw))
  const s=Math.sin(found.yaw),c=Math.cos(found.yaw)
  const along=clamp((found.x-hands.x)*s+(found.d-hands.d)*c,.3,1.02)
  return {x:found.x-along*s,d:found.d-along*c,y:along<.6?.15:.21}
}

// Fingers in somebody else's sleeve: [who, 'palm' or 'shoulder', which side].
function fistful(view,grip){
  if(!grip) return null
  const [who,part,side]=grip,body=view.actors.get(who)?.obj
  if(!body?.visible || !body.userData[part]) return null
  return part==='palm'?body.userData.palm(side,-.16,new T.Vector3()):body.userData[part](side,new T.Vector3())
}
// The player's own two fists in the man he is wrestling, seen from his eye.
const sleeve=[new T.Vector3(),new T.Vector3()]
export function wrestled(view,game,zoom){
  const body=view.actors.get(game.ops?.struggle?.him)?.obj
  if(!body?.userData.shoulder) return null
  view.camera.updateMatrixWorld()
  body.userData.palm(-1,.02,sleeve[0])
  body.userData.shoulder(-1,sleeve[1])
  for(const at of sleeve){
    view.camera.worldToLocal(at)
    at.x*=zoom
    at.y*=zoom
  }
  return sleeve
}

// Everything the rig needs to know about the others.
export function direction(view,game,state,a,dt){
  const act=state.act
  // His hands are the reins' and his back goes with the horse.
  if(act?.name==='ride') Object.assign(act,a.riding)
  const out={escort:0,carried:0,supportSide:undefined,between:false,act:null}
  if(act?.name){
    const partner=a.dragging||a.draggedBy
    const walker=a.draggedBy?view.actors.get(a.draggedBy)??state:state
    if(a.holding) act.held=a.holding
    if(a.draggedBy) act.low=walker.act?.low??0
    Object.assign(act,{moving:walker.walk,pace:walker.pace,at:null,also:null,sore:a.woundSide??1})
    if(act.name==='drag' && partner){
      // His hands go wherever the armpits have got to.
      const body=view.actors.get(partner)?.obj
      if(body?.userData.armpit && body.visible){
        act.at=body.userData.armpit(-1,act.right??=new T.Vector3()).clone()
        act.also=body.userData.armpit(1,act.left??=new T.Vector3()).clone()
      }
    }else if(act.name==='tend' || act.name==='grieve'){
      const spot=patient(game,a)
      if(spot) act.at=new T.Vector3(spot.x,view.field.ground(spot)+spot.y,-spot.d)
    }else if(a.clutch){
      act.at=fistful(view,a.clutch.right??a.clutch.left)
      act.also=fistful(view,a.clutch.right && a.clutch.left)
    }
    if(a.butt) Object.assign(act,a.butt)
    act.slack=a.slack
    if(a.gun) Object.assign(act,{shake:a.gun.recoil,feeding:a.gun.feeding})
    if(a.turned!=null) act.turned=a.turned
    if(a.burden!=null) act.burden=a.burden
    if(a.lob) act.age=game.clock-a.lob.at
    else if(a.beatAt!=null) act.age=game.clock-a.beatAt
    // The player's left is the right hand of a man who faces him.
    if(a.directs) Object.assign(act,{age:game.clock-a.directs.at,arm:a.directs.side})
    out.act=act
  }
  const pair=a.hp?bearers(a)??(a.carrying?[a.carrying]:null):null
  if(pair) state.pair={with:pair[0],lifted:!!bearers(a),between:pair.length>1}
  state.hold=clamp((state.hold??0)+(pair?1:-1)*(dt||1)/.45,0,1)
  if(state.hold && state.pair){
    const weight=T.MathUtils.smoothstep(state.hold,0,1)
    out[state.pair.lifted?'carried':'escort']=weight
    out.between=state.pair.between
    if(pair) state.pair.side=Math.sign(side(a,pair[0]))||1
    out.supportSide=state.pair.side
  }
  return out
}

// Seen from under his arm. The simulation keeps the weight beside and a
// little behind the player, which would leave nothing of him in view.
export function haulShift(view,game,a,position){
  const weight=view.haul?.weight
  if(!weight || view.haul.person!==a && view.haul.friend!==a) return
  const {p}=game
  const friend=a===view.haul.friend
  const left=friend?1.02:.5,ahead=friend?.36:.16
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
  const ease=T.MathUtils.smoothstep(weight,0,1)
  const x=p.x-left*c+ahead*s,d=p.d+left*s+ahead*c
  position.x+=(x-position.x)*ease
  position.z+=(-d-position.z)*ease
}
// Where his wrist hangs across the player's chest.
export function haulWrist(view,game,out){
  const {p}=game
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
  const across=-.1,ahead=.5
  const sway=.012*Math.sin(p.pace)*p.walk
  return out.set(p.x+across*c+ahead*s+sway*c,view.camera.position.y-.25+.01*Math.cos(2*p.pace)*p.walk,-(p.d-across*s+ahead*c-sway*s))
}
export function advanceHaul(view,game,dt){
  const {hauling}=game
  if(hauling && view.haul?.person!==hauling) view.haul={person:hauling,weight:0,target:new T.Vector3()}
  const haul=view.haul
  if(!haul) return
  haul.friend=hauling?.carriedBy?.find(a=>a!==game.p)??haul.friend
  haul.weight=clamp(haul.weight+(hauling?dt/.5:-dt/.35),0,1)
  if(!haul.weight && !hauling) view.haul=null
}
