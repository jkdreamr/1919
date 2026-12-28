import {everybody} from './companyLife.js'
import {ankle,light,packet,parting,watch} from './longNight.js'
import {hens,press} from './newYear.js'
import {dinner,knot,register,school} from './listDay.js'
import {homes,lane,neighbours} from './willow.js'
import {flight,wall} from './riceCart.js'
import {dawn} from './cartMorning.js'
import {hide,layFarm,lure,tracks} from './whistle.js'
import {glow,stand} from './farmStand.js'
import {cart,roster,supper,range,jars,farJars} from './winter.js'

// Chapter V: a winter and a spring with the people of the cold open, while
// they are alive and funny. The scenes are in the files named after them.
export const manchuria={
  version:'iv3',
  scoped:true,
  // Older checkpoints counted nine steps of road fighting.
  stages:[0,3,3,4,4,4,5,5,5],
  things(ops){
    for(const [id,x,d] of [...jars,...farJars]) ops.put(id,'jar',x,d,{w:.56,l:.56,h:.62})
    layFarm(ops)
    ops.put('willowGate','gate',-64,70,{w:6.6,l:.2,look:'double',state:'open',hp:60})
    wall(ops)
  },
  cast(ops){
    everybody(ops)
    neighbours(ops)
  },
  homes,
  voices:{'Nam-il':'namil','Man-su':'mansu','Deok-jae':'deokjae','Dong-wook':'lee','Seong-ho':'mentor',Schoolmaster:'elder','Old man':'elder','Ok-bun':'okbun',Printer:'printer',Courier:'courier',Grandmother:'gran','Gap-su':'makdong','Gap-su’s mother':'makmother','Old Mrs Yun':'granny','Geum-sun':'geumsun','Bun-i':'buni','Bong-gu':'bonggu',
    'Bok-rye':'bokrye',Miller:'miller','Old farmer':'cow',
    Sergeant:ops=>ops.enemies.find(a=>a.role==='officer'),Soldier:ops=>ops.enemies.find(a=>a.role==='enemy')},
  sight:24,
  // Until he is close they have eyes for the old man and nobody else.
  light:ops=>ops.game.step?.event==='tracks'?.55:ops.game.step?.event==='stand'?glow(ops):1,
  shout:20,
  shotRange:60,
  reserves:9,
  beats:{cart,roster,supper,range,tracks,lure,hide,ankle,watch,packet,light,parting,stand,press,hens,school,dinner,knot,register,lane,flight,dawn}
}
