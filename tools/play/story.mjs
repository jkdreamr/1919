// Read the prompt, walk to the person, press the key. A Brain that follows
// the campaign's objectives the way someone would who can see the marker.
// Used as the `until` of Pilot.play and session.play, so it runs each frame
// and only ever edits the plan for the bot's own hands.
import {distance} from '../../src/field.js'

const held=new Set(['fence','aid','answer','leave'])

export function target(game){
  const {objective:step,tags:t,index}=game
  if(!step) return null
  if(step.waves) return game.target||step
  const people={0:{walk:t.sister,patrol:t.shop,papers:t.friend},1:{chant:t.friend,escort:t.daughter,arrest:t.friend}}
  if(game.escortBehind) return index===1?t.daughter:t.elder
  return people[index]?.[step.event]||step
}

// style.skip taps F through dialogue. style.shy keeps clear of optional help.
export function follow(game,brain,style={}){
  const {plan}=brain,{objective:step,p}=game
  const clock=game.clock
  plan.interact=false
  plan.fight=game.fighting?'halt':false
  plan.near=.8
  plan.run=style.walk?false:undefined
  if(!step) return false
  if(style.skip && game.queue.length && clock-(brain.skipped??-1)>style.skip){
    brain.skipped=clock
    plan.tap='KeyF'
  }
  if(game.lesson){
    plan.go=null
    plan.interact=true
    return false
  }
  const goal=target(game)
  if(step.waves){
    plan.go=game.fighting?null:{x:goal.x,d:goal.d}
    if(game.fighting && !brain.seen.size) plan.go={x:goal.x,d:goal.d}
    return false
  }
  const offer=game.company?.offer
  const wants=style.help && offer?.kind==='lift' || style.hold && offer?.kind==='grasp'
  const press=()=>{
    if(clock-(brain.pressedAt??-1)<.5) return
    brain.pressedAt=clock
    plan.tap=[plan.tap||[],'KeyE'].flat()
  }
  if(wants) plan.interact=true
  if(game.canShare){press();return false}
  if(game.near && game.canInteract && !step.approach){
    plan.go=null
    if(held.has(step.event)) plan.interact=true
    else press()
    return false
  }
  if(!game.canInteract){
    // Hands are full or someone is talking. Look at whoever it is.
    plan.go=null
    plan.face=game.speaker&&game.speaker!==p?game.speaker:goal
    return false
  }
  plan.go={x:goal.x,d:goal.d}
  plan.near=step.approach?.3:goal===step?.7:1.3
  plan.face=step.event==='fence'?{x:-3.3,d:15.5,y:.9}:goal
  if(distance(p,goal)<=plan.near && !game.near) plan.face=goal
  return false
}
