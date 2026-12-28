import {inView} from './arrivals.js'
import {bearing,distance,point} from './field.js'

// Where the march runs to. Whoever left the street through an alley comes out
// in the lanes behind it, a few at a time, and goes home the long way. They
// are the same people who stood along the road, so a lane full of them costs
// what the edge of the road did, and none of them is anybody to the story.
//   at     while this scene is on, and only `when` the player is about there
//   way    [x,d], [x,d,'hop'] over a rail, [x,d,3] down behind something for
//          so many seconds, [x,d,'hide',5] until somebody comes that close,
//          [x,d,'road'] until no horse is coming, [x,d,'horse'] until the one
//          at the long wall has gone
//   on     the scene after it, if they are to be there still
const east=[[31.4,-16.6],[46.6,-15.2],[66,-15]]
const north=[[22.4,58],[22.4,70],[21,73.4],[6.6,73.2,'road'],[-6,73],[-13.4,71],[-21.5,69.4],[-25,66],[-25,32]]
const south=[[22.4,6],[21.2,3],[20.8,.9],[21.8,-1.3],[23.6,-2.6],[23.3,-4.6],[22.8,-8],[22.4,-14],[21.4,-20],[22.9,-22.6],[22.7,-26.8],[24.8,-30],[31.4,-29.6]]
const corner=[[44.2,-25.6],[44.2,-16.2],[47,-15.2],[66,-15]]
const gate=[[42.2,17.6],[42.2,20.6],[43.4,24],[43.3,38],[42.8,46],[41.4,52.6],[37,51.5],[31.8,52],[24.4,52],[22.4,54],...north]
export const flows=[
  {at:'trample',n:9,every:1.3,pace:4.2,way:[[-9.4,34.6],[-2,33.8],[-2,30],[-3.4,26.8],[-4.6,25.6],[-12.2,25.6]]},
  {at:'trample',n:6,every:1.6,after:2.5,pace:4.6,way:[[9.6,25.6],[4.8,25.4],[-.6,24],[-4.6,17],[-12,16.6]]},
  {at:'trample',n:3,every:1,after:5,pace:4.4,way:[[-9,17],[-4.4,16.6],[-3.4,10],[-4.4,7.7],[-12,7.7]]},

  // Out of the next alley to the north, past his nose and over the same bench.
  {at:'lanes',n:14,every:1.25,pace:4.9,way:[[14.6,28.2],[20.6,28],[22.2,25],[22.2,17.4],[21.9,16],[21.9,13.1,'hop'],[22.3,9.6],...south,...east]},
  {at:'lanes',n:9,every:1.7,pace:4.6,way:[[12.7,7.6],[20.2,7.2],...south,...east]},
  {at:'lanes',when:p=>p.x>20 && p.d<6,n:7,every:1.5,pace:4.4,way:[[13.4,-15],[20.6,-15.2],[22.2,-17.4],...south.slice(-5),[33.2,-27.2],[34,-25.9],[34.2,-23.9,'hop'],[35.6,-19.6],[36,-17.5,'hop'],...east.slice(1)]},
  // These have already met the horse.
  {at:'lanes',when:p=>p.x>20 && p.d<-3,n:4,every:.6,pace:5,way:[[23,-52],[22.7,-36],[22.6,-31.6],[25,-30.4],[30.8,-28.4],...east]},
  // Down behind a rick, a tree, or on the safe side of a rail, until the horse has gone by.
  {at:'lanes',when:p=>p.d<-6,n:2,every:.2,pace:5,way:[[30.9,-10.4,9],[31,-14],...east]},
  {at:'lanes',when:p=>p.d<-6,n:2,every:.3,pace:4.8,way:[[42.9,-29.8,7],...corner]},
  {at:'lanes',when:p=>p.d<-6,n:3,every:.3,pace:4.7,way:[[34.4,-19.8,13],[35.6,-19.6],[36,-17.5,'hop'],...east.slice(1)]},
  {at:'lanes',when:p=>p.d<-6,n:2,every:.4,pace:4.7,way:[[41.6,-10,15],[42,-11],[42.2,-15.4,'hop'],...corner.slice(2)]},

  {at:'horses',n:12,every:1.5,pace:4.8,way:[[22.6,-46],[22.6,-31.6],[25,-30.4],[31,-30.9],[43.6,-31.6],...corner]},
  {at:'horses',after:3,n:2,every:.4,pace:4.6,way:[[31,-7.4,5],[31,-10.6],[31,-14],...east]},

  {at:'yard',when:p=>p.d<2,n:2,every:.2,pace:3,way:[[31.2,9.4,60],[31.1,10.2]]},
  // Behind the jars, until one of them can't bear it any longer and they all make for the gate.
  {at:'yard',when:p=>p.d<2,n:2,every:.2,pace:4.7,way:[[37.8,12.5,'hide',5.5],[40.9,13.4],...gate]},
  {at:'yard',when:p=>p.d<2,n:1,every:.2,pace:4.8,way:[[39,8.3,'hide',4],[40.9,9.4],[40.9,13.4],...gate]},
  {at:'yard',when:p=>p.d<2,n:2,every:.2,pace:4.4,way:[[33.7,12.4,'hide',6],[35.6,13.4],[40.9,13.4],...gate]},
  {at:'yard',when:p=>p.d<2,n:1,every:.2,pace:4.6,way:[[36.6,16.5,'hide',7],[38.6,17.8],[42.2,18.2],...gate.slice(1)]},

  // Two who had the same thought about the wall. They stay down until the horse has gone.
  {at:'yard',on:'longwall',when:p=>p.d>8,n:2,every:.2,pace:4.8,way:[[39.2,37.9,'horse'],[40.5,39],[42.6,41.4],[42.8,46],[41.4,52.6],[37,51.5],[31.8,52],[24.4,52],[22.4,54],...north]},
  {at:'longwall',when:p=>p.d>23,n:9,every:1.6,pace:4.6,way:[[66,64.7],[46.4,64.6],[43.6,62],[42.8,56],[41.4,52.6],[37,51.5],[31.8,52],[24.4,52],[22.4,54],...north]},
  {at:'blue',n:8,every:1.1,after:1.5,pace:4.6,way:[[14.6,38.1],[20.6,38],[22.3,40.6],[22.3,48],...north]},
  {at:'blue',n:3,every:.7,pace:4.6,way:[[43.4,58],[42.8,55],[41.4,52.6],[37,51.5],[31.8,52],[24.4,52],[22.4,54],...north]},
  {at:'blue',when:p=>p.x<38,n:9,every:.9,pace:4.7,way:[[14.6,48.2],[20.4,48.1],[22.2,50.6],...north]},
  {at:'blue',when:p=>p.x<31,n:3,every:.8,pace:4.9,way:[[14.6,58.2],[20.6,58.2],...north]},
  {at:'crossing',n:6,every:1.6,pace:4.6,way:[[22.4,52],...north]},
  {at:'crossing',when:p=>p.x<20,n:4,every:1.2,pace:5,way:[[3.4,92],[3.2,78],[-1,74.6],...north.slice(4)]}
]
// What they let go of.
const lost=[[21.8,10.6],[23.3,-10.4],[22,-18.2],[33.6,-29.6],[31.5,-20.6],[41.6,-16.4],[31.3,45.8],[23,49.4],[21.5,56.8],[9,73.4],[14.6,71.6]]
const most=20

export class Runaways {
  constructor(crowd,share=1){
    this.crowd=crowd
    this.most=Math.max(5,Math.round(most*share))
    this.forget()
  }
  forget(){
    for(const a of this.crowd.people) if(a.state==='run') a.state='gone'
    this.sent=new Map()
    this.event=null
  }
  // Nobody has run in here before the volley, and nobody could look.
  litter(){for(const [i,[x,d]] of lost.entries()) this.crowd.drop({x,d,cycle:i*2.1,cloth:.5+.03*(i%7)},-100)}
  get out(){return this.crowd.people.filter(a=>a.state==='run')}

  step(game){
    const event=game.step?.event,{clock}=game,{people}=this.crowd
    if(event!==this.event) this.event=event,this.since=clock
    if(!game.p) return
    // Round the corner and out of the story: somebody else can have his place.
    const past=this.out[Math.floor(clock*12)%Math.max(1,this.out.length)]
    if(past && distance(past,game.p)>([flows[past.flow].at,flows[past.flow].on].includes(event)?34:14) && !inView(game,past)) past.state='gone'
    let out=this.out.length
    for(const [i,flow] of flows.entries()){
      if(flow.at!==event || out>=this.most || flow.when && !flow.when(game.p)) continue
      const sent=this.sent.get(i)??{n:0,next:this.since+(flow.after??0)}
      this.sent.set(i,sent)
      if(sent.n>=flow.n || clock<sent.next) continue
      const start=point(...flow.way[0]),yaw=bearing(start,point(...flow.way[1]))
      if(distance(game.p,start)<7 || inView(game,start) || inView(game,point(start.x+Math.sin(yaw),start.d+Math.cos(yaw)))) continue
      // Never the same face twice in a row.
      const a=people.find((a,k)=>a.state==='gone' && (k*5+i*3+sent.n*7)%11===0) ?? people.find(a=>a.state==='gone')
      if(!a) return
      sent.n++
      sent.next=clock+flow.every
      out++
      const aside=.45*(sent.n%3-1)
      // Two behind the same thing are beside each other, not in each other.
      if(flow.way[0][2] && sent.n>1) for(const [x,d] of [[.75,0],[-.75,0],[0,.75],[0,-.75],[.7,.7],[-.7,-.7],[1.4,0],[-1.4,0]]){
        const at=point(start.x+x,start.d+d)
        if(!this.crowd.field.open(at.x,at.d,.28) || this.out.some(b=>distance(b,at)<.6)) continue
        Object.assign(start,at)
        break
      }
      Object.assign(a,start,{state:'run',flow:i,way:flow.way,leg:1,aside,pace:flow.pace*(.94+.12*a.trait),lift:0,hop:null,until:0,flag:false,wave:0,duck:0,yaw,held:0})
      this.wait(a,flow.way[0],clock)
    }
  }
  wait(a,at,clock){
    if(at[2]>0) a.until=clock+at[2]+a.trait
    if(at[2]==='hide' || at[2]==='horse') a.until=Infinity
  }
  // Returns how low he is.
  go(a,game,dt){
    const {clock}=game,{way}=a,from=way[a.leg-1],to=way[a.leg]
    if(a.hop){
      const h=a.hop,k=h.t=Math.min(1,h.t+dt/h.time)
      a.x=h.x+(h.to.x-h.x)*k
      a.d=h.d+(h.to.d-h.d)*k
      a.lift=.95*4*k*(1-k)
      a.heading=h.yaw
      if(k===1) a.hop=null,a.lift=0,a.leg+=h.leg
      return .2
    }
    const wall=game.ops?.facts.wall
    if(a.until===Infinity && (from[2]==='horse'?wall?.gone>2:distance(a,game.p)<from[3])) a.until=clock+.2+.9*a.trait
    if(clock<a.until) return this.shy(a,game,dt),1
    if(!to){
      if(!inView(game,a)) a.state='gone'
      return 1
    }
    if(from[2]==='road' && a.x>4.4 && game.ops?.riders?.some(r=>!r.hidden && Math.abs(r.x)<4 && Math.abs(r.d-a.d)<34 && (a.d-r.d)*Math.cos(r.yaw)>-4)) return this.shy(a,game,dt),.8
    const yaw=Math.atan2(to[0]-from[0],to[1]-from[1]),aside=to[2]?0:a.aside
    const x=to[0]+aside*Math.cos(yaw),d=to[1]-aside*Math.sin(yaw)
    if(to[2]==='hop'){
      this.over(a,point(x,d))
      return .2
    }
    const goal=point(x,d),gap=distance(a,goal),step=Math.min(gap,a.pace*dt)/(gap||1)
    a.heading=Math.atan2(x-a.x,d-a.d)
    const {field}=this.crowd,was=point(a.x,a.d)
    // He was under it when it came down.
    if(!field.open(a.x,a.d,.2)) return this.over(a,field.nearest(a.x,a.d),0),.2
    this.shift(a,(x-a.x)*step,(d-a.d)*step)
    // Something has been pulled down across the lane since.
    a.held=distance(a,was)<a.pace*dt*.3?a.held+dt:0
    if(a.held>.2) for(const far of [1.5,2,2.6,3.2]){
      const there=point(a.x+far*Math.sin(a.heading),a.d+far*Math.cos(a.heading))
      if(far<gap+1 && field.open(there.x,there.d,.3) && field.visible(a,there,1.2,1.2)) return this.over(a,there,0),.2
    }
    if(a.held>1) return this.over(a,goal),.2
    if(gap<.5) a.leg++,this.wait(a,to,clock)
    this.shy(a,game,dt)
    return .3
  }
  over(a,to,leg=1){a.hop={x:a.x,d:a.d,to,leg,t:0,time:.2+distance(a,to)/6,yaw:bearing(a,to)};a.held=0}
  shift(a,x,d){
    const {field}=this.crowd,open=(u,v)=>field.open(u,v,.24)
    if(open(a.x+x,a.d+d)) a.x+=x,a.d+=d
    else if(open(a.x+x,a.d)) a.x+=x
    else if(open(a.x,a.d+d)) a.d+=d
  }
  // They run round whoever is in the way, and well round a horse.
  shy(a,game,dt){
    const {ops,p}=game
    const past=(at,room)=>{
      const gap=distance(at,a)
      if(gap>room || gap<.01) return
      const push=(room-gap)*5*dt/gap
      this.shift(a,(a.x-at.x)*push,(a.d-at.d)*push)
    }
    past(p,1.15)
    for(const m of ops?.hunt?.men??[]) past(m.a,.95)
    for(const r of ops?.riders??[]) if(!r.hidden) past(r,2.4)
    for(const name of ['friend','daughter']) if(game.tags?.[name]) past(game.tags[name],.8)
  }
}
