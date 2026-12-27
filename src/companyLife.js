import {clamp,distance,point} from './field.js'

// What the scenes of the winter with the company share.
export const says=name=>(ko,en)=>name+'|'+ko+'|'+en
export const [S,D,J,N,M,K]=['Seong-ho','Dong-wook','Jun-seo','Nam-il','Man-su','Deok-jae'].map(says)

export const fire=point(-2,3)
export const west=-Math.PI/2,east=Math.PI/2,north=0,south=Math.PI

// Everybody who can be on this side of the river. Whoever a scene does not
// place is somewhere else, and is put there while the screen is black.
export function everybody(ops){
  const known=(key,role,seed,props)=>ops.cast(key,role,0,-90,{side:0,hidden:true,seed,watch:false,...props})
  known('namil','ally',13,{name:'Nam-il'})
  known('mansu','ally',11,{name:'Man-su'})
  known('deokjae','ally',12,{name:'Deok-jae'})
  for(const [i,seed] of [8,9,10].entries()) known('rifle'+i,'ally',seed)
  Object.assign(ops.who('lee'),{key:'lee',name:'Dong-wook'})
  Object.assign(ops.who('mentor'),{key:'mentor',name:'Seong-ho'})
}
// places: {key:[x,d,yaw,{seated,face,pose}]}. Only while nobody can see it done.
export function stage(ops,places,at){
  for(const a of ops.people){
    // Whoever was fighting here has been gone for hours, on his feet or not.
    if(a.unit){
      Object.assign(a,{hidden:true,fled:true,retreating:true,post:true,side:0,path:null})
      continue
    }
    if(!a.key) continue
    const spot=places[a.key]
    Object.assign(a,{path:null,guide:false,beside:null,leaving:false,guardPoint:null,command:null,dest:null,waypoint:null,duck:0,aim:0,
      seated:false,eating:false,pose:null,holding:null,afraid:false,glad:false,side:0,target:null,still:null,hidden:!spot})
    if(!spot) continue
    const [x,d,yaw=0,rest={}]=spot
    Object.assign(a,{x,d,yaw,seated:!!rest.seated})
    put(ops,a.key,x,d,{yaw,...rest})
  }
  ops.facts.file=[]
  if(at) Object.assign(ops.p,{x:at[0],d:at[1],yaw:at[2],pitch:at[3]??-.04})
}
// Send somebody to a place to sit or stand. They walk there.
export function put(ops,key,x,d,{pose=null,holding=null,eating=false,...rest}={}){
  const a=ops.who(key)
  if(!a) return
  ops.settle(a,x,d,rest)
  Object.assign(a,{pose,holding,eating,beside:null})
}
export const face=(ops,...keys)=>{for(const key of keys) if(ops.who(key)?.still) ops.who(key).still.face='player'}

// The small steps of one scene. They are counted in facts, so a checkpoint
// comes back to the same one. A step returns true when it is over.
export function steps(ops,id,list,dt,input){
  const at=ops.facts.at??={}
  let i=at[id]??0
  while(i<list.length && list[i](ops,dt,input)) at[id]=++i
  return i>=list.length
}
export const lines=(id,...said)=>ops=>ops.tell(id,said)
// Say nothing for a while. Some answers need the room.
export const hush=(id,seconds)=>(ops,dt)=>!ops.game.queue.length && ops.elapsed(id,dt)>seconds
export const near=(ops,who,range)=>distance(ops.p,typeof who==='string'?ops.who(who):who)<range
export const ahead=(ops,range=.9)=>point(ops.p.x+range*Math.sin(ops.p.yaw),ops.p.d+range*Math.cos(ops.p.yaw))
export const saved=ops=>(ops.save(),true)

// Names, stroke by stroke, on the 640 by 280 slate. D runs right, S runs down.
export const names={
  junseo:[['D',72,36,118,36],['D',46,66,144,66],['S',95,84,70,96,64,118,78,138,95,142,114,137,126,117,120,96,95,84],['S',172,30,172,160],['D',172,92,204,92],['S',70,172,70,236,200,236],
    ['D',262,50,378,50],['S',322,52,300,96,256,124],['S',322,82,346,108,384,124],['D',240,150,400,150],['S',320,150,320,188],['S',266,196,266,242,384,242],
    ['S',506,60,486,130,446,196],['S',500,110,526,150,552,192],['D',548,126,590,126],['S',592,44,592,236]],
  minjae:[['S',60,40,60,118,130,118,130,40],['D',60,78,130,78],['S',172,30,172,150],['D',172,86,204,86],['D',72,170,180,170,180,240],
    ['S',262,44,262,124],['D',262,44,342,44,342,124,262,124],['S',392,34,392,160],['S',274,176,274,238,398,238],
    ['D',446,70,532,70],['S',490,72,474,128,444,170],['S',490,104,510,138,536,168],['S',560,50,560,220],['D',560,130,596,130],['S',598,36,598,236]],
  mother:[['S',92,60,70,78,64,110,78,144,96,152,116,142,126,110,118,76,92,60],['D',136,106,176,106],['S',178,40,178,214],
    ['S',262,50,262,140],['D',262,50,342,50,342,140,262,140],['S',384,34,384,222],['D',384,122,420,122],
    ['S',462,56,462,150],['D',462,150,540,150],['S',586,34,586,222]],
  buni:[['S',120,34,120,108,216,108,216,34],['D',120,72,216,72],['D',74,142,264,142],['S',169,144,169,186],['S',112,190,112,246,230,246],
    ['S',428,72,398,92,390,134,400,176,428,192,456,176,468,134,458,92,428,72],['S',540,34,540,236]]
}
export const moveToward=(value,to,step)=>value+clamp(to-value,-step,step)
