import {clamp,point} from './field.js'

// Where a column of fifty stopped for the night, and the gully below it where
// the company is counting. Up by the stream, through the tents, down the road:
// nobody crosses the same ground twice.
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
export const streamX=d=>-21+.9*Math.sin(d*.13)
export function height(x,d){
  const slope=7.6*smooth(14,87,d)+.22*Math.sin(x*.31+d*.13)*smooth(16,30,d)*(1-smooth(74,86,d))
  // Hills either side, and banks that keep the firelight in the gully.
  const rise=.09*Math.max(0,Math.abs(x)-25)**1.35,hills=17*(1-Math.exp(-rise/17))
  const banks=2.3*smooth(6.4,11,Math.abs(x))*(1-smooth(10,24,d))
  const bed=1.25*(1-smooth(.9,2.7,Math.abs(x-streamX(d))))*smooth(58,72,d)*(1-smooth(107,111,d))
  return slope+hills+banks-bed
}

export const fireAt=point(0,3.7)
export const lookout=point(2.1,10.6)
// The evening round the fire: two planks off the cart to sit on, straw for the
// one who can't sit, six rifles on their butts. Feet to the fire.
export const bench={x:-1.66,d:3.8,yaw:0},plank={x:1.26,d:5.02,yaw:2.33},bed={x:3.4,d:4.6,yaw:-1.918},arms=[point(-2.95,2.2),point(-3.2,3.2)]
export const ring={
  mentor:{x:-1.6,d:3.2,yaw:1.4,seated:true,holding:'notebook'},
  lee:{x:-1.6,d:4.35,yaw:1.85,seated:true,pose:'warm'},
  rifle1:{x:-.52,d:4.86,yaw:2.71,pose:'feed'},
  rifle2:{x:.91,d:5.23,yaw:-2.376,seated:true,pose:'passes'},
  namil:{x:1.49,d:4.67,yaw:-2.376,seated:true,pose:'receives'},
  deokjae:{...bed,pose:'sleep'},
  okbun:{x:3.8,d:5.58,yaw:2.79,pose:'tend'},
  mansu:{x:lookout.x,d:lookout.d,yaw:-.02,holding:'rope'}
}
export const gap=point(.2,14.6)
export const supper=point(2.3,12.5)

// What she left on the way up, for anybody who gets down to look.
export const signs=[{x:1.5,d:20.4,kind:'print'},{x:-2.9,d:31.6,kind:'dung'},{x:-4.4,d:47.6,kind:'tuft'},{x:-16.6,d:60.4,kind:'print'}]
export const mouth=point(-19.6,64)
export const hooves=[[.8,15.8],[1.5,20.4],[.6,25.6],[-2.9,31.6],[-6.6,39],[-4.4,47.6],[-8.6,54],[-16.6,60.4],[-19.4,63.4]]
export const boots=point(-18.7,95.4)
export const wagon={x:-12.4,d:115.6,yaw:Math.PI/2}
export const wheel=point(-14.2,116.5)
export const post=point(-10.3,113.6)
export const heap=point(-7.4,114.9)
export const cows=[{x:-16.3,d:115,yaw:3},{x:-18.2,d:116.2,yaw:2.5}]
export const climb=point(-17.4,110.2)
// The way she is led: along behind the first tents, past the captain's door,
// round by the kitchen and out at the edge of the slope.
export const lane=[[-9.4,111.4],[-4.6,109.6],[1.4,109.5],[6.6,108],[8.3,103.6],[7.7,99.7],[3.6,98.2],[-.8,96],[-2.2,90.4]]
export const clear=point(-2.2,90)

// kind, x, d, ridge along d unless turned
export const tents=[
  {id:'a',x:-3.6,d:114.6},{id:'b',x:2.3,d:114.4},{id:'c',x:8.3,d:113.4},{id:'d',x:14,d:110.6},
  {id:'e',x:-3.4,d:104.4},{id:'f',x:2.8,d:103.2},{id:'g',x:-9.4,d:103.6},
  {id:'h',x:13.6,d:94.6},{id:'i',x:-8.8,d:91.2},
  {id:'captain',x:13.2,d:102.9,turned:true}
]
export const door=point(10.7,102.9)
// The corner post, at about the height of an ox's shoulder.
export const rubs=point(8.65,104.9)
export const canvas=point(12.6,100.55)
export const desk=point(12.5,101.7)
export const kitchen=point(-5.4,97.4)
export const medic=point(4.7,95)
// Where the ones who ought to be awake have made themselves comfortable.
export const naps={farm:{x:-6.7,d:113.6,yaw:-2},sleepy:{x:-.7,d:111.75,yaw:2.4},cook:{x:-7.6,d:95.4,yaw:1.4},medic:{...medic,yaw:.6}}
export const barrier={x:-1,d:84.6,w:7.6}

// Things an ox would rather be doing.
// Hay and straw: somebody's bed, or her supper. Length along yaw, width, height.
export const straws=()=>[...[bed,...Object.values(naps)].map(({x,d,yaw})=>({x:x-.86*Math.sin(yaw),d:d-.86*Math.cos(yaw),yaw,l:2.05,w:1,h:.07})),
  {...heap,yaw:.6,l:1.7,w:1.4,h:.52},{x:9.5,d:103.5,yaw:-.4,l:1.1,w:1,h:.34}]
export const lures=[
  {id:'tuft',x:-1.4,d:107.9,look:'grass'},
  {id:'trough',x:4.6,d:109.9,look:'water'},
  {id:'hay',x:9.5,d:103.5,look:'hay'},
  {id:'peel',x:.8,d:97.3,look:'grass'}
]
export const lamps=[
  {id:'letter',x:-14.5,d:99.2,y:.62,power:1},{id:'picket',x:-8.6,d:112.7,y:.35,power:.7},
  {id:'lane',x:.2,d:106.9,y:1.75,power:.9},{id:'captain',x:12.2,d:102.5,y:1.02,power:1.1},
  {id:'medic',x:5.9,d:95.6,y:.7,power:.6},{id:'pole',x:3.2,d:85.4,y:1.7,power:.9}
]
// How much light falls on somebody, 0 to 1.
export function lightAt(p){
  let value=.16
  for(const at of lamps) value=Math.max(value,at.power*(1-Math.max(0,Math.hypot(at.x-p.x,at.d-p.d)-1.1)/5.2))
  return Math.max(value,.75*(1-Math.max(0,Math.hypot(kitchen.x-p.x,kitchen.d-p.d)-1.2)/4.4))
}

// The way down. She runs it, and he only gets to argue.
const corners=[[-2.2,90.6],[-5.6,87.6],[-12.6,87.4],[-15.2,93],[-12.8,97.8],[-7.6,98.9],[-2.4,99.6],[1.2,98],[2.4,92.6],[7.8,90.6],[11.6,88],[6.6,86.6],[-1,84.6],[-7.4,79.4],[-3.8,71.8],[5.2,66.4],[8.6,58.4],[2.2,51.6],
  [-6.6,45.8],[-8.8,37.4],[-1.4,31.4],[4.4,25.8],[1.6,19.2],[.2,14.6],[.2,9.8]]
export const run=(()=>{
  const list=[]
  for(let i=0;i<corners.length-1;i++){
    const [a,b,c,e]=[corners[Math.max(0,i-1)],corners[i],corners[i+1],corners[Math.min(corners.length-1,i+2)]]
    const n=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/.5)
    for(let j=0;j<n;j++){
      const t=j/n,at=k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-e[k])*t*t+(3*b[k]-a[k]-3*c[k]+e[k])*t*t*t)
      list.push(point(at(0),at(1)))
    }
  }
  list.push(point(...corners.at(-1)))
  let far=0
  return list.map((q,i)=>{
    if(i) far+=Math.hypot(q.x-list[i-1].x,q.d-list[i-1].d)
    return {...q,s:far}
  })
})()
export const length=run.at(-1).s
// A place s metres along it, and o metres to the right of it.
export function onRun(s,o=0){
  s=clamp(s,0,length-.01)
  let i=1
  while(i<run.length-1 && run[i].s<s) i++
  const a=run[i-1],b=run[i],t=(s-a.s)/Math.max(.001,b.s-a.s),yaw=Math.atan2(b.x-a.x,b.d-a.d)
  return {x:a.x+(b.x-a.x)*t+o*Math.cos(yaw),d:a.d+(b.d-a.d)*t-o*Math.sin(yaw),yaw}
}
// s: metres along it. o: how far off to the right. He leans, she considers it.
export const hurdles=[
  {s:9,o:-.5,r:.9,kind:'crate'},{s:20.5,o:0,r:9,kind:'line'},{s:29,o:.9,r:1,kind:'pots'},{s:35.5,o:-1,r:.9,kind:'crate'},
  {s:46.5,o:0,r:9,kind:'line'},{s:53,o:1.2,r:1.1,kind:'rope'},{s:59.5,o:-1,r:1,kind:'crate'},{s:67.6,o:0,r:9,kind:'pole'},
  {s:78,o:.9,r:1.1,kind:'stack'},{s:86.5,o:-1,r:1.1,kind:'stack'},{s:94,o:0,r:9,kind:'branch'},{s:102,o:.9,r:1.1,kind:'rocks'},{s:109.5,o:-.9,r:1.1,kind:'stack'},
  {s:129,o:0,r:9,kind:'branch'},{s:136,o:-.9,r:1.1,kind:'rocks'},{s:143,o:1,r:1.1,kind:'rocks'},{s:150.5,o:0,r:9,kind:'branch'}
]
export const stopAt=121
