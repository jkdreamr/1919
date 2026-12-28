import {clamp,distance,point} from './field.js'

// The first corner of the street on a day in August 1945. The village has a
// pig on a spit, a drum and a gong, and every one of them is out of doors.
// They play until the sign is up. After that they sit down to eat, so that
// the rest of the street is quiet.
const south=Math.PI
export const pit=point(-3.7,58.7)
const mat=point(4.2,57.3),pot=point(-4.36,60.6),drums=[point(-4.35,55.3),point(-4.3,53.55)]
// Along x, so that it is seen from the side by whoever comes through the gate.
export const spread=()=>[
  {kind:'spit',...pit,yaw:south/2},
  {kind:'pig',...pit,y:.92,yaw:south/2,roll:0},
  {kind:'mat',...mat,w:1.7,l:2.3},
  {kind:'soban',x:mat.x-.42,d:mat.d+.05},
  // Set down once there is something to eat.
  {kind:'buk',x:-4.75,d:55.75,y:.2,yaw:.5,hidden:true},
  {kind:'basket',x:-3.35,d:61.55},
  {kind:'bowl',empty:true,x:-3.42,d:61.55,y:.09}
]
const beat=.6,tune=30
const makers={drummer:['drum',drums[0],1.5],gongman:['gong',drums[1],1.1]}
const ring={dancer0:point(-2.75,55.6),dancer1:point(-3.15,54.1),dancer2:point(-2.1,54.55)}
const everybody=[...Object.keys(makers),...Object.keys(ring),'clapper']
const lap=[[1.5,61.4],[-1,57],[.7,52.6],[1.9,55.9],[1.9,58.9]]
const carry=[[1.2,59.6],[2.95,58.2]],back=[[1.2,59.9],[-3.1,60.9]]

export function guests(add){
  const at=(name,role,{x,d},yaw,props={},still={})=>add(name,role,x,d,{yaw,still:{x,d,yaw,...still},...props})
  at('spitman','man',point(-5.2,pit.d),south/2,{seed:61,activity:'porter',pose:'turnspit',turned:0})
  at('potwife','woman',point(-4.92,60.25),.99,{elder:true,seed:118,pose:'stir'})
  at('server','woman',point(-3.1,60.9),-1.2,{seed:77,glad:true})
  at('granddad0','man',point(mat.x+.42,mat.d+.42),-1.75,{elder:true,seed:26,pose:'passes',glad:true},{seated:true})
  at('granddad1','man',point(mat.x+.42,mat.d-.42),-1.4,{elder:true,seed:109,pose:'receives',glad:true},{seated:true})
  for(const [name,[pose,spot,yaw]] of Object.entries(makers)) at(name,'man',spot,yaw,{seed:name==='drummer'?35:58,pose,glad:true})
  at('dancer0','man',ring.dancer0,1,{elder:true,seed:70,pose:'dance',glad:true})
  at('dancer1','woman',ring.dancer1,.4,{seed:38,pose:'dance',glad:true})
  at('dancer2','man',ring.dancer2,-1.2,{seed:99,pose:'dance',glad:true})
  at('clapper','woman',point(-1.95,56.5),-2.5,{seed:63,pose:'clap',glad:true})
  // Whoever comes home is shouted at.
  at('greeter','man',point(2.75,60.3),-.35,{seed:81,flag:true,glad:true,pose:'greet'})
  for(const [i,[seed,flag]] of [[142],[165,true],[151]].entries()){
    const [x,d]=i<2?[1.7-i*.5,61.5+i*.7]:[3.5,58.75]
    at('kid'+i,'child',point(x,d),i<2?south:-2.4,{seed,flag,speed:4.1,glad:true,small:i===2})
  }
}

// Nobody has to be told the order of things: the scene is where the sign is.
export function festivities(ops,dt){
  const {facts,p,clock,game,field}=ops,who=name=>ops.who(name),spitman=who('spitman')
  if(!spitman) return
  const event=game.step?.event,meal=event!=='arrive' && event!=='sign' || !!facts.hung
  spitman.turned=(spitman.turned??0)+dt*.62
  for(const prop of field.props??[]){
    if(prop.kind==='pig') prop.roll=spitman.turned
    if(prop.kind==='buk') prop.hidden=!meal
  }
  who('greeter').pose=meal?null:'greet'
  meal?dinner(ops):music(ops,dt)
  // Bowls go over the road from the pot to the mat.
  const server=who('server')
  if(p.d>42 && !server.path){
    const there=distance(server,point(...carry.at(-1)))<1
    if(ops.elapsed('server',dt)>(there?3:4.5)){
      facts.time.server=0
      server.holding=there?null:'bowl'
      ops.send(server,there?back:carry,1.7)
    }else server.still??={x:server.x,d:server.d,face:there?'granddad0':'potwife'}
  }
}
function music(ops,dt){
  const {clock,game}=ops,who=name=>ops.who(name),n=Math.floor(clock/beat*2)
  const shout=ops.said('pig') && !ops.said('manse') && !game.queue.length && ops.once('manse')
  if(shout) game.emit('crowd',who('gongman')),ops.cheer=clock
  // Both arms up, all of them, and down again for the next bar.
  const cheer=clock-(ops.cheer??-9),up=cheer<2.6
  for(const name of everybody){
    const a=who(name),i=everybody.indexOf(name)
    a.wave=clamp((a.wave??0)+(up && cheer>.05*i?3.4:-2.6)*dt,0,1)
  }
  // And a rest to laugh in after every tune.
  const playing=!up && clock%(tune+4)<tune
  for(const [name,[pose]] of Object.entries(makers)) who(name).pose=up?null:pose
  who('clapper').pose=up?null:'clap'
  for(const [name,spot] of Object.entries(ring)){
    // They go round without going anywhere.
    const a=who(name),i=+name.at(-1)
    a.still={x:spot.x+.28*Math.sin(clock*.52+i*2),d:spot.d+.28*Math.cos(clock*.52+i*2),yaw:clock*.45*(i%2?1:-1)+i*2}
    a.pose=up?null:playing?'dance':'clap'
  }
  if(playing && ops.beaten!==n){
    // Two strokes of the gong to one of the drum, and the first of four is the loud one.
    const soft=game.queue.length?.5:1,strong=n%8===0?1:n%4?.5:.75
    if(n%2===0){
      for(const name of everybody) who(name).beatAt=clock
      game.emit('buk',who('drummer'),strong*soft)
    }
    game.emit('gong',who('gongman'),(n%2?.5:strong)*soft)
  }
  ops.beaten=n
  for(const i of [0,1]) if(!who('kid'+i).path) ops.send(who('kid'+i),lap,i?3.5:3.7)
}
// Where they are, on the ground, with a bowl each. The children go to the mat.
function dinner(ops){
  for(const name of [...everybody,'kid0','kid1']){
    const a=ops.who(name),place=name.startsWith('kid')?[[2.9,57.9],[3,56.4]][+name.at(-1)]:[a.x,a.d]
    if(a.path || a.still?.seated) continue
    a.wave=0
    if(distance(a,point(...place))>.8) ops.send(a,[place],2.4)
    else Object.assign(a,{pose:null,beatAt:null,holding:a.flag?null:'bowl',eating:!a.flag,still:{x:a.x,d:a.d,yaw:name.startsWith('kid')?1.5:a.yaw,seated:true}})
  }
}
