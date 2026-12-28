import {setPage} from './book.js'
import {attend,populate,streetLife} from './noodleCast.js'
import {cart,first,pushing,rush,sign} from './noodleMorning.js'
import {glasses,tray,wire} from './noodlePost.js'
import {hill,out,pencil} from './noodleEvening.js'
import {chase,litter,runThings} from './noodleRun.js'

// One day in June. The shop he talks about all winter opens at dawn and shuts
// before dark. Nobody fires a shot. Who eats what, in which order and next to
// whom decides what the two of them hear; what they do about it is their own.
const street=['sign','first','rush','glasses','wire','tray']
export const noodles={
  version:2,stages:[0,1,2,3,4,5,6,7,8,10],sight:0,shout:0,shotRange:50,scoped:false,
  voices:{'Old woman':'bong',Girl:'jeom',Orderly:'pyo',Carter:'wang',Policeman:ops=>ops.who(ops.grabbed?.id??ops.facts.grab??(ops.facts.beat==='out'?'mess2':ops.facts.beat==='chase'?ops.facts.below?'mess1':'mess2':'cop')),Porter:'porter',Sergeant:'sarge','Tae-sik':'taesik',
    'Ok-bun':'okbun',Gatekeeper:'keeper',Washerwoman:'washer',Telegraphist:'tele','Seong-ho':'mentor','Dong-wook':'lee'},
  light:null,
  steer(ops,input){
    // Hanging on to something with both hands, he pulls and stays where he is.
    if(ops.active && ['pull','tear'].includes(ops.holding)) return {...input,forward:0,right:0,run:false,jump:false}
    const now=ops.clock,dt=Math.min(.05,Math.max(0,now-(ops.steered??now)))
    ops.steered=now
    return pushing(ops,input,dt)
  },
  things(ops){
    ops.put('postdoor','gate',5.02,40.05,{w:.12,l:1.62,h:2.05,state:'open'})
    ops.put('plank','gate',14.6,56.9,{look:'plank',w:.16,l:1.4})
    runThings(ops)
  },
  always(ops,dt){
    litter(ops)
    if(ops.facts.beat==='cart' || street.includes(ops.facts.beat)) streetLife(ops,dt)
    attend(ops,dt)
  },
  cast(ops){
    ops.game.kind=''
    populate(ops)
  },
  beats:{cart,sign,first,rush,glasses,wire,tray,pencil,out,chase,hill}
}

// He writes down everybody who paid, one way or another.
setPage(10,({known})=>[['국수','here'],['봉천댁','here'],...known.has('fedKids')?[['점순','here'],['바우','here']]:[]])
