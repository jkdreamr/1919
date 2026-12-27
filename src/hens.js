import {clamp,distance,point,random} from './field.js'

// Three hens that would rather not. They run from anybody who runs, let a
// slow man come close, and forget everything over a few grains of rice.
const turned=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))

export class Hens {
  // Everything to remember is in `data`, which goes into the checkpoint.
  constructor(ops,data){
    Object.assign(this,{ops,data})
    this.birds=data.birds.map((b,i)=>Object.assign(b,{i,rng:undefined}))
    this.dice=random(4177)
  }
  static loose(center,spots,range=15){
    return {center:[center.x,center.d],range,grain:null,birds:spots.map(([x,d],i)=>({x,d,heading:i*2.1,speed:0,rest:.6+i*.4,to:null}))}
  }
  get left(){return this.birds.filter(b=>!b.caught && !b.gone)}
  get caught(){return this.birds.filter(b=>b.caught).length}
  scatter(at){this.data.grain=[at.x,at.d,9]}
  // How near a man may come. The hens decide, not he.
  nerve(){
    const {p}=this.ops
    return p.speed<.15?.75:p.crouch>.6?1:p.speed<3.4?2.5:5.4
  }
  update(dt,others=[]){
    const {ops,data}=this,{p,field}=ops
    const grain=data.grain && (data.grain[2]-=dt)>0?point(data.grain[0],data.grain[1]):data.grain=null
    const nerve=this.nerve()
    for(const b of this.left){
      // Somebody running at a hen counts for more than somebody near one.
      const scare=[{at:p,r:nerve},...others.map(a=>({at:a,r:a.walk>.4?3.2:.8}))]
        .map(s=>({...s,gap:distance(s.at,b)})).filter(s=>s.gap<s.r).sort((a,c)=>a.gap/a.r-c.gap/c.r)[0]
      b.feeding=!!grain && distance(b,grain)<.55
      const settled=b.feeding && scare && scare.r<3
      if(scare && !settled){
        b.fright=1.1
        const away=Math.atan2(b.x-scare.at.x,b.d-scare.at.d)
        b.flee=away+.7*Math.sin(ops.clock*1.7+b.i*2.6)
        if(!(ops.clock<b.call)){
          b.call=ops.clock+1.4+this.dice()
          ops.game.emit('street',b,'cluck')
        }
      }
      b.fright=Math.max(0,(b.fright??0)-dt)
      let yaw=b.heading,speed=0
      if(b.fright) yaw=b.flee,speed=3.5
      else if(grain && distance(b,grain)<10 && !b.feeding) yaw=Math.atan2(grain.x-b.x,grain.d-b.d),speed=1.25
      else if(!b.feeding){
        b.rest-=dt
        if(b.rest<0){
          b.rest=1.5+3*this.dice()
          const a=this.dice()*6.3,r=1+1.6*this.dice()
          b.to=this.dice()<.6?[b.x+r*Math.sin(a),b.d+r*Math.cos(a)]:null
        }
        if(b.to && Math.hypot(b.to[0]-b.x,b.to[1]-b.d)>.2) yaw=Math.atan2(b.to[0]-b.x,b.to[1]-b.d),speed=b.nosy?1.2:.55
      }
      b.speed+=(speed-b.speed)*(1-Math.exp(-dt*9))
      b.heading+=clamp(turned(b.heading,yaw),-dt*8,dt*8)
      // Under the cart nobody could reach them, so they go round it.
      for(const [forward,r] of ops.cart?[[-.45,1.1],[.45,1.1],[2.05,.7],[2.9,.7]]:[]){
        const c=ops.cart.beside(0,forward),gap=distance(b,c)
        if(gap>=r) continue
        const out=gap?Math.atan2(b.x-c.x,b.d-c.d):ops.cart.yaw+Math.PI/2
        if(field.open(c.x+r*Math.sin(out),c.d+r*Math.cos(out),.16)) b.x=c.x+r*Math.sin(out),b.d=c.d+r*Math.cos(out)
      }
      const x=b.x+b.speed*dt*Math.sin(b.heading),d=b.d+b.speed*dt*Math.cos(b.heading)
      if(field.open(x,d,.16)) b.x=x,b.d=d
      else{
        // A hen in a corner goes past you.
        b.flee=b.heading+(b.i%2?1.9:-1.9)
        b.heading=b.flee
        b.to=null
      }
      const out=Math.hypot(b.x-data.center[0],b.d-data.center[1])
      // For the first half minute the fence of people round them still holds.
      if(data.penned){
        if(out>data.range-4) b.flee=b.heading=Math.atan2(data.center[0]-b.x,data.center[1]-b.d),b.to=[data.center[0],data.center[1]],b.rest=3
      }else if(out>data.range && b.fright && distance(b,p)>5 || out>data.range+5) b.gone=1
      else if(out>data.range-3 && !b.fright) b.to=[data.center[0],data.center[1]],b.rest=3
    }
  }
}
