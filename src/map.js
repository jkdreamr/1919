import {halfSize,riverX,spacing} from './districts.js'
import {random} from './field.js'
import {trails,streamX,streamHalfWidth,supplies,register} from './mountains.js'

export function paintValley(canvas,game){
  const ctx=canvas.getContext('2d')
  canvas.width=canvas.height=1000
  const east=x=>500+x*7
  const north=d=>780-5*d
  ctx.fillStyle='#d6bd93'
  ctx.fillRect(0,0,1000,1000)
  for(let d=-42;d<=155;d++){
    for(let x=-58;x<58;x++){
      const h=game.field.elevation(x,d)
      ctx.fillStyle='rgba(86,72,33,'+Math.min(.4,Math.max(0,h)*.04)+')'
      ctx.fillRect(east(x),north(d),7,5)
    }
    ctx.fillStyle='#628992'
    ctx.fillRect(east(streamX(d)-streamHalfWidth(d)),north(d),14*streamHalfWidth(d),5)
  }
  for(const [width,...path] of trails){
    ctx.beginPath()
    ctx.strokeStyle='#ede0bd'
    ctx.lineWidth=width*9
    for(const [x,d] of path) ctx.lineTo(east(x),north(d))
    ctx.stroke()
  }
  function dot(a,r,color){
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.arc(east(a.x),north(a.d),r,0,Math.PI*2)
    ctx.fill()
  }
  for(const a of game.field.scenery.trees) dot(a,5,'#48553793')
  ctx.fillStyle='#724934'
  for(const {x,d,w,l} of game.field.scenery.houses) ctx.fillRect(east(x-w/2),north(d+l/2),7*w,5*l)
  ctx.textAlign='center'
  ctx.lineWidth=7
  ctx.strokeStyle='#dfcca7'
  ctx.font='bold 30px Georgia'
  const labels=[[-35,37,'Pine ridge'],[0,38,'Road'],[37,37,'Streambed'],[-35,75,'Scout'],[0,80,'Farm'],[36,75,'Ford'],
    [0,115,'North draw'],[34,105,'Bridge'],[0,8,'Fork'],[0,-32,'Camp']]
  for(const [x,d,label] of labels){
    ctx.fillStyle='#382c22'
    ctx.strokeText(label,east(x),north(d)-20)
    ctx.fillText(label,east(x),north(d)-20)
  }
  ctx.font='bold 24px Georgia'
  if(game.stage===5 && game.fireAt && !game.rosterSaved && !game.aidBurning){
    dot(register,11,'#ac3517')
    ctx.fillText('Register',east(register.x),north(register.d)-42)
  }
  if(game.stage===5) for(const [i,a] of game.sections.entries()){
    if(game.gathered[i]) continue
    ctx.fillStyle='#702514'
    ctx.fillText('Wounded',east(a.x),north(a.d)-17)
  }
  if(game.stage===3) for(const [i,a] of game.flanks.entries()){
    if(!game.assaults[i] || game.progress[i]>=1) continue
    dot(a,10,'#8b3320')
    ctx.fillStyle='#702514'
    ctx.fillText('Post',east(a.x),north(a.d)-17)
  }
  for(const [i,pos] of supplies.entries()){
    if(!game.supplies[i]) continue
    ctx.fillStyle='#663622'
    ctx.fillRect(east(pos.x)-9,north(pos.d)-9,18,18)
    ctx.fillText('Ammo',east(pos.x),north(pos.d)+34)
  }
  for(const a of game.evacuating) if(!a.missing) dot(a,7,a.pinned?'#992e1c':'#284b35')
  if(game.stage===4 || game.stage===7){
    for(const a of game.evacuating){
      if(!a.missing || a.rallied) continue
      dot(a,12,'#9f4217')
      ctx.fillStyle='#fff3bf'
      ctx.fillText('?',east(a.x),north(a.d)+8)
    }
  }
  dot(game.goal,14,'#a42c19')
  dot(game.goal,8,'#fff3bf')
  if(game.leeStranded){
    const lee=game.tags.lee
    dot(lee,12,'#9f2417')
    ctx.fillStyle='#542518'
    ctx.fillText('Dong-wook',east(lee.x),north(lee.d)-18)
  }
  ctx.translate(east(game.p.x),north(game.p.d))
  ctx.rotate(game.p.yaw)
  ctx.beginPath()
  ctx.moveTo(0,-24)
  ctx.lineTo(15,17)
  ctx.lineTo(0,10)
  ctx.lineTo(-15,17)
  ctx.closePath()
  ctx.strokeStyle='#fff1cd'
  ctx.stroke()
  ctx.fillStyle='#152f54'
  ctx.fill()
}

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
