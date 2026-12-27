// The months the story passes through, and what was growing in each place.
//   trees    the spray that broad-leaved trees carry, and what it opens into
//            once the snow has gone
//   blossom  apricot and plum, which flower on bare wood
//   grass    four shares: how much of it is this year's, how green the foot of
//            the old straw is, how far snow has pressed it down, how tall it is
//   flowers  wild flowers in the grass
//   shrubs   what the bushes by the walls carry: forsythia and azalea in flower,
//            or the same spray as the trees
//   cover    tint of the turf between the plants
//   crop     height and colour of what stands in the fields
const straw=0xffe0a0
const months={
  // The last week of March in Korea. Winter barley is ankle high.
  march:{trees:['bud'],willow:true,blossom:true,grass:[.22,.9,.5,.68],flowers:.3,shrubs:'flower',crop:[.24,0xb4dc78],cover:'1.3,1.13,.86'},
  burnt:{trees:['bare'],grass:[0,.2,.2,1],flowers:0,crop:[1.1,straw]},
  winter:{trees:['bare','bud'],grass:[0,0,.45,.8],thaw:[.24,.75,.45,.7],flowers:.25,crop:[.4,straw]},
  // Late April in Manchuria, where it comes a month after Korea.
  april:{trees:['bud'],willow:true,blossom:true,grass:[.35,1,.4,.72],flowers:.6,shrubs:'flower',crop:[.3,0xb4dc78],cover:'1.2,1.12,.8'},
  june:{trees:['leaf'],willow:true,grass:[.95,1,0,1.08],flowers:1,crop:[.8,0xb8d878],cover:'.86,1.06,.7'},
  august:{trees:['leaf'],willow:true,grass:[.85,1,.05,1.25],flowers:.7,crop:[1.2,0xa8cc70],cover:'.84,1.04,.68'},
  october:{trees:['leaf'],grass:[.2,.15,.15,1.1],flowers:.2,crop:[1.1,straw]},
  november:{trees:['bare'],grass:[0,0,.45,.9],flowers:0,crop:[.3,straw]}
}
const grounds={hollow:'april',bivouac:'april',town:'june',liberation:'august',river:'winter',settlement:'november',mountains:'october',june:'june'}
const maps=['march','march','march','burnt','winter','october','november']

export const almanac=(index,ground)=>months[grounds[ground]??maps[index]]
