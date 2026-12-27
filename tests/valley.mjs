// The winter and spring in the valley by somebody kind and careful, turned off
// and on again at every step. Keys only. tests/valley-rough.mjs is the rest.
import {check} from '../tools/play/valley.mjs'
import {build} from '../src/world.js'
import {OxCart} from '../src/oxcart.js'

// The ox waits for somebody in her way, and then she doesn't. Nobody can be
// penned between her and the rock by the road, and she can't be stopped for good.
for(const at of [[2.9,31],[2.2,30.2],[1.4,29.5],[3.4,31.2]]){
  const p={x:at[0],d:at[1],hp:100},field=build(4,null,false)
  const cart=new OxCart({facts:{},riding:null,field,game:{p,people:[],emit(){}}},{x:8.6,d:32.3,yaw:-1.45})
  cart.go([[8,32],[1.4,29.5],[.5,24],[.35,15.6]],1.6)
  let t=0
  while(!cart.arrived && t<40) cart.update(1/60),t+=1/60
  if(!cart.arrived || !field.open(p.x,p.d,.25)) throw Error('the ox stood still for a man at '+at)
}

check({seed:1,reload:true,deeds:['teacherFreed','printerFreed']})
console.log('valley ok')
