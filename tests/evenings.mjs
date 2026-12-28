// Evenings on which the story once came to a stop. Found with tools/play/soak.mjs.
import assert from 'node:assert/strict'
import {playPart} from '../tools/play/campaign.mjs'
import {evening} from '../tools/play/soak.mjs'

const ends=(run,why)=>assert.ok(run.done,why+': '+JSON.stringify(run.stuck))
ends(evening(7,8),'the men carrying the door ran from the shooting, and she never got to the fire')
ends(evening(6,9),'the schoolmaster was dragged into a desk')
// A bandaged rifleman sat down on the bridge, and nobody could drop it.
ends(playPart(5,{carry:{raid:{manSu:'home',deokJae:'dead',namIl:'dead',orders:'delivered',losses:2},
  known:['letterHeld','legBound','armBound','heldFire','haeSuHome','chilBokHome','porterFreed','boatmanFreed','studentFreed','namesKept','printerFreed','dolSafe','grandmotherSafe','warned']},
  seed:43,hurry:true}),'one of our own never left the bridge')
console.log('evenings ok')
