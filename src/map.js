import {halfSize,riverX,spacing} from './districts.js'
import {distance,random} from './field.js'
import {bounds,deck,trails,streamX,streamHalfWidth,supplies} from './mountains.js'

// The valley is three times as long as it is wide, so only the stretch around
// Jun-seo fits on the sheet. He has walked the rest of it already.
export function paintValley(canvas,game){
  const ctx=canvas.getContext('2d')
  canvas.width=canvas.height=1000
  const scale=7,view=70
  const middle=Math.max(bounds.start+view,Math.min(bounds.end-view+8,game.p.d+18))
  const east=x=>500+x*scale
  const north=d=>500-scale*(d-middle)
  ctx.fillStyle='#d6bd93'
  ctx.fillRect(0,0,1000,1000)
  for(let d=Math.floor(middle-view-2);d<=middle+view+2;d++){
    if(d<bounds.start-4 || d>bounds.end+4) continue
    for(let x=-72;x<72;x++){
      const h=game.field.elevation(x,d),slope=game.field.elevation(x+1,d)-h+game.field.elevation(x,d+1)-h
      ctx.fillStyle='rgba(86,72,33,'+Math.min(.5,Math.max(0,h*.024+slope*.22))+')'
      ctx.fillRect(east(x),north(d),scale+.5,scale+.5)
    }
    const half=streamHalfWidth(d)
    if(half<=0) continue
    ctx.fillStyle='#628992'
    ctx.fillRect(east(streamX(d)-half),north(d),2*scale*half,scale+.5)
  }
  for(const [width,...path] of trails){
    ctx.beginPath()
    ctx.strokeStyle='#ede0bd'
    ctx.lineWidth=width*9
    ctx.lineJoin=ctx.lineCap='round'
    for(const [x,d] of path) ctx.lineTo(east(x),north(d))
    ctx.stroke()
  }
  function dot(a,r,color){
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.arc(east(a.x),north(a.d),r,0,Math.PI*2)
    ctx.fill()
  }
  const {scenery}=game.field
  for(const a of scenery.bluffs){
    ctx.fillStyle='#6f604f'
    ctx.fillRect(east(a.x-a.w/2),north(a.d+a.l/2),a.w*scale,a.l*scale)
  }
  for(const a of scenery.trees) dot(a,6,'#48553793')
  ctx.fillStyle='#724934'
  for(const {x,d,w,l} of scenery.houses) ctx.fillRect(east(x-w/2),north(d+l/2),scale*w,scale*l)
  if(game.things.gap.state!=='whole') ctx.fillRect(east(deck.x-deck.halfLength),north(deck.d+2),scale*2*deck.halfLength,scale*4)
  ctx.textAlign='center'
  ctx.lineWidth=7
  ctx.strokeStyle='#dfcca7'
  function name(text,x,d,size,color,drop=0){
    ctx.font='bold '+size+'px Georgia'
    ctx.fillStyle=color
    ctx.strokeText(text,east(x),north(d)+drop)
    ctx.fillText(text,east(x),north(d)+drop)
  }
  for(const [x,d,label] of [[25,-20,'Stream'],[0,52,'Spring Hollow'],[-30,92,'Pines'],[-1,112,'The narrows'],[-17,142,'Overhang'],[-28,186,'The crest'],
    [12,160,'Valley road'],[30,236,'Bridge'],[20,274,'Cairn'],[-9,309,'Hut']]) name(label,x,d,30,'#382c22')
  for(const [i,pos] of supplies.entries()) if(game.supplies[i]){
    ctx.fillStyle='#663622'
    ctx.fillRect(east(pos.x)-9,north(pos.d)-9,18,18)
    name('Cartridges',pos.x,pos.d,24,'#663622',36)
  }
  for(const a of game.people) if(a.side>=0 && a.hp && !a.hidden) dot(a,8,'#284b35')
  // Only what he could point at from where he stands.
  for(const a of game.people) if(a.side<0 && a.hp && !a.hidden && distance(a,game.p)<70 && game.field.visible(game.p,a,1.5,1.2)) dot(a,8,'#992e1c')
  const ways=game.waypoints??[]
  for(const way of ways){
    dot(way,12,'#a42c19')
    name(way.label,way.x,way.d,24,'#702514',-20)
  }
  if(game.goal && !ways.length){
    dot(game.goal,14,'#a42c19')
    dot(game.goal,8,'#fff3bf')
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
