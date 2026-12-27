import {everybody} from './companyLife.js'
import {ankle,light,packet,rest,watch} from './longNight.js'
import {hens,press} from './newYear.js'
import {hide,layFarm,lure,tracks} from './whistle.js'
import {cart,roster,supper,range,jars,farJars} from './winter.js'

// Chapter IV: a winter and a spring with the people of the cold open, while
// they are alive and funny. The scenes are in the files named after them.
export const manchuria={
  version:'iv1',
  scoped:true,
  // Older checkpoints counted nine steps of road fighting.
  stages:[0,3,3,4,4,4,5,5,5],
  things(ops){
    for(const [id,x,d] of [...jars,...farJars]) ops.put(id,'jar',x,d,{w:.56,l:.56,h:.62})
    layFarm(ops)
  },
  cast:everybody,
  voices:{'Nam-il':'namil','Man-su':'mansu','Deok-jae':'deokjae','Dong-wook':'lee','Seong-ho':'mentor',Schoolmaster:'elder','Old man':'elder','Ok-bun':'okbun',Printer:'printer',Courier:'courier',Grandmother:'gran',
    Sergeant:'search0',Soldier:ops=>ops.enemies.find(a=>a.role==='enemy')},
  sight:24,
  shout:20,
  shotRange:60,
  reserves:9,
  beats:{cart,roster,supper,range,tracks,lure,hide,ankle,watch,packet,light,rest,press,hens}
}
