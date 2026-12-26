import {halfSize,riverX,spacing} from './districts.js'
import {random} from './field.js'

// The map is drawn from the live district layout, with north at the top.
export function paintMap(canvas,game){
  const ctx=canvas.getContext('2d')
  const paper=halfSize*2
  canvas.width=canvas.height=paper
  const rng=random(1919)
  ctx.fillStyle='#d6bd93'
  ctx.fillRect(0,0,paper,paper)
  ctx.translate(halfSize,halfSize+32)
  ctx.scale(1,-1)
  for(const tile of game.field.districts.values()){
    const {x,d,kind}=tile
    ctx.fillStyle={farm:'#c4ac77',grove:'#96a073',camp:'#b4aa88'}[kind]||'#ddc69e'
    ctx.fillRect(x-31,d-31,62,62)
    if(kind==='grove'){
      ctx.fillStyle='#647251'
      for(let k=0;k<12;k++){
        const u=x+rng()*50-25,v=d+rng()*50-25
        ctx.beginPath()
        ctx.moveTo(u-3,v-3)
        ctx.lineTo(u,v+4)
        ctx.lineTo(u+3,v-3)
        ctx.fill()
      }
    }else if(kind==='farm'){
      ctx.fillStyle='#94754c70'
      for(let k=-4;k<=4;k++) ctx.fillRect(x+k*6,d-24,1,48)
    }
    ctx.fillStyle='#f0ddbb'
    ctx.fillRect(x-2,d-32,4,64)
    ctx.fillRect(x-32,d-2,64,4)
  }
  ctx.fillStyle='#61888b'
  ctx.fillRect(riverX-5,32-halfSize,10,paper)
  ctx.fillStyle='#634938'
  for(let d=32-halfSize+spacing/2;d<game.field.end;d+=spacing) ctx.fillRect(riverX-8,d-3,16,6)
  for(const b of game.field.blocks){
    if(b.h>=2 && b.right-b.left>=2) ctx.fillRect(b.left,b.start,b.right-b.left,b.end-b.start)
  }
  ctx.fillStyle='#67432c15'
  for(let i=0;i<42000;i++) ctx.fillRect(rng()*paper-halfSize,rng()*paper-halfSize+32,2,2)
  const target=game.objective
  if(!target.waves){
    ctx.strokeStyle='#973426'
    ctx.lineWidth=3
    ctx.beginPath()
    ctx.arc(target.x,target.d,13,0,Math.PI*2)
    ctx.stroke()
  }
  ctx.translate(game.p.x,game.p.d)
  ctx.rotate(-game.p.yaw)
  ctx.beginPath()
  ctx.moveTo(0,20)
  ctx.lineTo(-12,-13)
  ctx.lineTo(0,-7)
  ctx.lineTo(12,-13)
  ctx.closePath()
  ctx.strokeStyle='#fff6de'
  ctx.fillStyle='#193e53'
  ctx.stroke()
  ctx.fill()
}

export function destinations(game){
  const places=[...game.field.districts.values()].filter(tile=>tile.name)
  return places.map(({name,x,d,key})=>{
    const left=50+50*x/halfSize,top=50-50*(d-32)/halfSize
    const label=key===0?'Story Route':name
    const disabled=game.travelBlocked?'disabled':''
    const labelClass=key===-1||key===28?'west':key===1||key===-30?'east':key===0?'centre':''
    return '<button class="'+labelClass+'" data-do="travel'+key+'" style="left:'+left+'%;top:'+top+'%" '+disabled+'><span>'+label+'</span></button>'
  }).join('')
}
