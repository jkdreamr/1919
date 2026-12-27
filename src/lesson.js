// Directions follow the chalk tip across the slate. The strokes spell 미자.
export const strokes=[
  ['S',78,77,78,190],
  ['D',78,77,182,77,182,190],
  ['D',78,190,182,190],
  ['S',248,48,248,232],
  ['D',338,74,462,74,445,120,410,164,341,203],
  ['S',420,149,473,196],
  ['S',527,48,527,232],
  ['D',527,132,583,132]
]

const mina=[...strokes.slice(0,4),
  ['S',340,74,340,190,463,190],
  ...strokes.slice(6)]

// 은지. The ring is drawn the way it is taught, from the top and to the left.
const ring=(x,y,r)=>Array.from({length:17},(_,i)=>[Math.round(x-r*Math.sin(i*Math.PI/8)),Math.round(y-r*Math.cos(i*Math.PI/8))]).flat()
export const eunji=[
  ['S',...ring(160,64,34)],
  ['D',66,132,254,132],
  ['S',92,166,92,234,232,234],
  ['D',342,74,470,74,454,122,414,172,346,214],
  ['D',426,150,482,206],
  ['S',548,42,548,240]
]

// 돌이, in chalk on a stone step, for somebody who has never seen it.
export const doli=[
  ['D',110,40,216,38],
  ['S',112,40,112,96,222,94],
  ['S',164,100,164,124],
  ['D',84,128,248,126],
  ['D',114,152,214,150,212,184,116,186],
  ['S',116,186,116,226,226,224],
  ['S',...ring(420,120,52)],
  ['S',532,44,532,232]
]

export class Lesson {
  // custom: {paths,title,name} writes somebody else's name on the same slate,
  // or with ink in a book when it says {paper:true}.
  constructor(finale=false,custom){
    this.finale=finale
    Object.assign(this,custom)
    this.paths??=finale?mina:strokes
    // The painter only ever sees the strokes, so they say what they are written on.
    if(this.paper) this.paths=Object.assign([...this.paths],{paper:true})
    this.count=0
    this.age=0
    this.last=-1
    this.auto=0
  }
  get next(){ return this.paths[this.count]?.[0] }
  get finished(){ return !this.next && this.age-this.last>.92 }
  trace(key){
    if(!this.next||key!==this.next) return false
    this.last=this.age
    this.count++
    return true
  }
  update(dt,assist){
    this.age+=dt
    this.auto=assist?this.auto+dt:0
    if(this.auto<.43) return false
    this.auto=0
    return this.trace(this.next)
  }
}

export function paintSlate(ctx,count,remember,paths=strokes){
  const {paper}=paths
  ctx.fillStyle=remember?'#29211d':paper?'#dccda9':'#253532'
  ctx.fillRect(0,0,640,280)
  ctx.lineCap=ctx.lineJoin='round'
  if(paper){
    // The columns of a ledger, ruled in thin red.
    ctx.strokeStyle='#a5533d55'
    ctx.lineWidth=2
    for(const x of [14,626]) ctx.strokeRect(x,-4,0,288)
    for(const y of [12,268]) ctx.strokeRect(0,y,640,0)
  }
  paths.forEach(([,x,y,...points],index)=>{
    ctx.lineWidth=paper && index<count?15:10
    ctx.strokeStyle=index<count?paper?'#1d1814':'#f1e8ca':index===count?paper?'#b0522f':'#e4ae58':paper?'#5a432a33':'#ffffff39'
    ctx.beginPath()
    ctx.moveTo(x,y)
    for(let i=0;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1])
    ctx.stroke()
    if(index===count){
      ctx.fillStyle=paper?'#7c2f18':'#fff3cd'
      ctx.beginPath()
      ctx.arc(x,y,8,0,Math.PI*2)
      ctx.fill()
    }
  })
  for(let j=1;j<8800;j++){
    ctx.fillStyle=paper?j%3?'#8a6b3a1c':'#fffadf30':j%3?'#1516134c':'#fffadf18'
    ctx.fillRect((j*43.377)%640,(j*j*.1563)%280,1+j%4,1)
  }
  if(remember){
    ctx.strokeStyle='#15110f'
    ctx.lineWidth=4
    ctx.beginPath()
    ctx.moveTo(184,0)
    ctx.lineTo(268,62)
    ctx.lineTo(254,86)
    ctx.lineTo(323,166)
    ctx.lineTo(314,232)
    ctx.lineTo(347,280)
    ctx.stroke()
  }
}
