// Stand-in until the real gun is merged. Same contract, no looks.
import {bearing,chestDrop,clamp,distance,point} from './field.js'
const able=a=>a?.hp>0 && !a.downed && !a.fled && !a.hidden && !a.retreating
export function emplace(game,{x,d,yaw=0,arc=.6,side=-1,crew=[],strips=8,ready}){
  const gun={x,d,yaw,arc,side,crew,strips,rounds:30,state:ready?'up':'carried',feeding:0,burst:false,focus:null,aim:yaw,left:0,rest:1,set:2.6,at:point(crew[0]?.x??x,crew[0]?.d??d)}
  Object.defineProperty(gun,'out',{get(){return this.state==='out'},enumerable:true})
  Object.defineProperty(gun,'empty',{get(){return !this.rounds && !this.strips},enumerable:true})
  ;(game.guns??=[]).push(gun)
  for(const a of crew) a.gunner=gun
  return gun
}
export const saveGuns=game=>(game.guns??[]).map(({crew,out,empty,...g})=>({...g,crew:crew.map(a=>game.people.indexOf(a))}))
export function restoreGuns(game,list){
  game.guns=[]
  for(const g of list??[]){const {state,...rest}=g,gun=emplace(game,{...rest,crew:g.crew.map(i=>game.people[i]).filter(Boolean)});Object.assign(gun,{...rest,crew:gun.crew,state})}
}
export function gunAi(game,a,dt){
  const gun=a.gunner
  if(!gun || gun.state==='out' || !able(a)) return false
  const i=gun.crew.filter(able).indexOf(a),spot=point(gun.x+(i?i*.9-1.4:0),gun.d-Math.cos(gun.yaw)*(.8+(i>1?.9:0)))
  if(distance(a,spot)>.4){game.walk(a,spot,gun.state==='carried'?2.7:3,dt);return true}
  a.duck=.62;a.yaw=gun.aim;a.guardPoint=spot
  return true
}
export function stepGuns(game,dt,input){
  game.gunNear=null
  for(const gun of game.guns??[]){
    const crew=gun.crew.filter(able)
    if(gun.state!=='out' && !crew.length && gun.side<0){gun.state='out';game.emit('gunOut',gun)}
    if(crew[0]){gun.at=point(crew[0].x,crew[0].d)
      if(gun.state==='carried' && distance(crew[0],gun)<1.3) gun.state='setting'
      if(gun.state==='setting' && (gun.set-=dt)<0) gun.state='up'}
    if(gun.feeding){gun.feeding=Math.max(0,gun.feeding-dt);if(!gun.feeding && gun.strips>0) gun.strips--,gun.rounds=30}
    if(gun.state==='up') fireGun(game,gun,crew,dt)
    if(gun.state==='out' && !gun.locked && distance(game.p,gun)<1.7) game.gunNear=gun
  }
  const press=input.interact && !game.gunHeld;game.gunHeld=input.interact
  if(game.manning){
    const gun=game.manning
    if(press || input.forward || input.right || game.p.hp<=0){game.manning=null;return}
    Object.assign(game.p,{x:gun.x-Math.sin(gun.yaw)*.8,d:gun.d-Math.cos(gun.yaw)*.8,crouch:.8,y:1.1})
    game.p.yaw=gun.yaw+clamp(Math.atan2(Math.sin(game.p.yaw-gun.yaw),Math.cos(game.p.yaw-gun.yaw)),-gun.arc,gun.arc)
    gun.rest-=dt
    if(input.fire && !gun.feeding && gun.rest<=0){
      if(!gun.rounds){if(!gun.dry) gun.dry=true,game.emit('dry'),game.emit('gunEmpty',gun);return}
      gun.rounds--;gun.rest=.13;game.p.shotAt=game.clock
      game.emit('shot',game.p,{x:gun.x+30*Math.sin(game.p.yaw),d:gun.d+30*Math.cos(game.p.yaw),y:1})
      let best,near=60
      for(const a of game.alive){const r=distance(gun,a),off=Math.abs(Math.sin(bearing(gun,a)-game.p.yaw))*r
        if(r<near && Math.cos(bearing(gun,a)-game.p.yaw)>0 && off<.5+.012*r){if(off<.24+.01*r && game.field.visible(gun,a,.9,1.1-chestDrop(a))) best=a,near=r;else if(a.mind) a.mind.pressure=1}}
      if(best && Math.random()<.6) game.damage(best,70,{x:best.x,d:best.d,y:1.1},game.p)
      if(!gun.rounds && gun.strips>0) gun.feeding=2.8
    }
  }else if(press && game.gunNear){game.manning=game.gunNear;game.emit('ready')}
}
function fireGun(game,gun,crew,dt){
  const {p}=game
  const eye=point(gun.x,gun.d),seen=distance(eye,p)<55 && game.field.exposedPlayer(eye,p,1)
  if(seen) gun.last=point(p.x,p.d)
  const aim=gun.focus??gun.last
  if(!aim) return
  const want=clamp(Math.atan2(Math.sin(bearing(eye,aim)-gun.yaw),Math.cos(bearing(eye,aim)-gun.yaw)),-gun.arc,gun.arc)+gun.yaw
  gun.aim+=clamp(Math.atan2(Math.sin(want-gun.aim),Math.cos(want-gun.aim)),-dt*.5,dt*.5)
  if(gun.feeding || (gun.rest-=dt)>0){gun.burst=false;return}
  if(!gun.rounds){if(gun.strips>0) gun.feeding=crew.length>1?2.8:4.4;gun.burst=false;return}
  if(gun.left<=0) gun.left=5+Math.floor(Math.random()*5)
  gun.burst=true;gun.left--;gun.rounds--
  gun.rest=gun.left?.13:.9
  const yaw=gun.aim+(Math.random()-Math.random())*.03,range=distance(eye,aim),vy=-.35/Math.max(6,range)+(Math.random()-.5)*.02
  let stop=game.field.ray(gun.x,gun.d,1,Math.sin(yaw),Math.cos(yaw),vy,60),hit
  for(const a of [p,...game.people]) if(a.side===1 && a.hp && !a.downed && !a.hidden){
    const r=distance(eye,a),off=Math.abs(Math.sin(bearing(eye,a)-yaw))*r,h=1+vy*r,top=a===p?p.y+.12:1.7-.78*(a.duck||0)-1.3*(a.down||0)
    if(r<stop && Math.cos(bearing(eye,a)-yaw)>0 && off<.26 && h<top){hit=a;stop=r}
    else if(r<stop && off<1.3){if(a===p) game.emit('nearMiss',a,gun.crew[0]);else if(a.mind) a.mind.pressure=1}
  }
  const end={x:gun.x+stop*Math.sin(yaw),d:gun.d+stop*Math.cos(yaw),y:Math.max(0,1+vy*stop)}
  game.hostileShotAt=game.clock;crew[0].shotAt=game.clock
  game.emit('enemy',crew[0],end)
  if(hit) game.damage(hit,hit===p?game.rifleWound:58,end,crew[0])
}
