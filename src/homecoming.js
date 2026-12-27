import * as T from 'three'
import {point,random} from './field.js'
import {syllable,write} from './hangul.js'
import {flagCloth} from './cast.js'

// The home village in August 1945. The same street as the first morning, with
// what twenty-six years and one week have changed. Metres, d runs north.
export const street={
  start:point(.4,70),       // the road in
  post:point(0,61),         // where the police used to stand
  lamps:point(-3.5,55.4),
  board:point(-2.5,48.6),   // the roster, printed
  press:point(-1.1,49.9),
  platform:point(-4.7,38.3),// Min-jae's mother eats out of doors in August
  meal:point(-3.05,38.4),
  shop:point(1.75,35.2),
  bench:point(2.55,25.2),
  gate:point(0,13.2),
  father:point(1.55,14.1),
  basin:point(2.75,9.9),
  slate:point(-2.2,4.02),   // the blackboard, on the front wall
  writing:point(-2.2,5.06)
}
export const sheet={w:1.72,h:1.12,y:1.52,columns:7}
// Where a letter of the printed roster is, for whoever is looking for it.
export function letterSpot(name,letter){
  const column=name%sheet.columns,row=Math.floor(name/sheet.columns)
  const step=sheet.w/(sheet.columns+.6)
  // Read from the right, as a page was. The board faces north.
  return {x:street.board.x-sheet.w/2+step*(column+.8),d:street.board.d,y:sheet.y+sheet.h/2-.2-row*.5-letter*.105}
}

export function homecoming(field,art){
  const {board,platform,bench,gate,slate,basin}=street
  const timber=(...args)=>art?.shape('timber',...args)
  const pole=(...args)=>art?.shape('pole',...args)
  const wood=0x7d5a3c,dark=0x4c3527,fresh=0xb58f5e
  // The new gate and a low fence on either side of it.
  for(const s of [-1,1]){
    field.block(s*2.35,gate.d,1.9,.3,1.12,false,'wood')
    pole(s*1.3,1.02,gate.d,.2,2.04,.2,s>0?fresh:dark)
    pole(s*3.3,.7,gate.d,.16,1.4,.16,dark)
    for(const y of [.42,.92]) timber(s*2.3,y,gate.d,2,.09,.07,wood)
    for(let i=0;i<9;i++) timber(s*(1.5+i*.21),.6,gate.d-.05,.13,1.16+.05*Math.sin(i*3),.035,i%3?wood:0x8d6846)
  }
  // Somewhere to sit and eat.
  field.block(platform.x,platform.d,2.5,1.7,.42,true,'wood')
  for(const s of [-1,1]) for(const e of [-1,1]) timber(platform.x+s*1.1,.19,platform.d+e*.72,.13,.38,.13,dark)
  for(let i=0;i<9;i++) timber(platform.x,.4,platform.d-.76+i*.19,2.5,.06,.175,i%2?wood:0x8d6846)
  art?.shadow(platform.x,platform.d,3.4,2.6)
  field.block(bench.x+.35,bench.d-.4,1.3,.42,.42,true,'stone')
  art?.shape('granite',bench.x+.35,.2,bench.d-.4,1.35,.42,.5,0x8b8578,.05)
  // The police notice board has been pulled down and nobody has burnt it yet.
  for(let i=0;i<4;i++) timber(3.5+i*.04,.05+i*.035,59.4+i*.21,1.7,.04,.2,0x3b3430,.18*i)
  timber(4.1,.12,58.8,.12,.12,2.2,dark,.7)
  field.block(board.x,board.d,sheet.w+.2,.3,2.2,false,'wood')
  for(const s of [-1,1]) timber(board.x+s*(sheet.w/2+.06),1.1,board.d,.1,2.2,.1,dark)
  timber(board.x,sheet.y,board.d-.03,sheet.w+.1,sheet.h+.1,.04,wood)
  // The hand press on its table.
  field.block(-.9,48.7,1,.7,.8,false,'wood')
  timber(-.9,.76,48.7,1.05,.06,.74,wood)
  for(const s of [-1,1]) for(const e of [-1,1]) timber(-.9+s*.44,.37,48.7+e*.28,.08,.74,.08,dark)
  timber(-.9,.88,48.7,.52,.12,.44,0x2f3032)
  pole(-.62,1.02,48.7,.06,.5,.06,0x2f3032,0,0,.7)
  field.block(basin.x,basin.d,.7,.7,.4,true,'wood')
  if(!art) return field
  const {scene}=art
  const flags=[]
  for(const s of [-1,1]){
    pole(s*2.62,3.1,62.9,.05,2.3,.05,0xb99b6b,0,.25)
    const cloth=flagCloth(art.tex.flag,1.12)
    cloth.position.set(s*2.62+.5,3.7,-63.2)
    scene.add(cloth)
    flags.push(cloth)
  }
  field.flutter=t=>{for(const [i,cloth] of flags.entries()) cloth.userData.flutter(t+i*2,.3)}
  const panel=(w,h,x,y,d,yaw,draw,scale=640)=>{
    const page=document.createElement('canvas')
    page.width=Math.round(w*scale)
    page.height=Math.round(h*scale)
    const ctx=page.getContext('2d')
    const map=new T.CanvasTexture(page)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=8
    const paint=(...args)=>{
      draw(ctx,page.width,page.height,...args)
      map.needsUpdate=true
    }
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map}))
    mesh.position.set(x,y,-d)
    mesh.rotation.y=yaw
    mesh.receiveShadow=true
    mesh.userData.localTexture=true
    scene.add(mesh)
    return paint
  }
  // Her name in her own hand, larger than it needs to be.
  timber(3.35,1.95,38.24,1.9,.86,.05,0x6f4a30)
  pole(2.5,1,38.24,.09,2,.09,dark)
  pole(4.2,1,38.24,.09,2,.09,dark)
  panel(1.78,.74,3.35,1.95,38.28,Math.PI,(ctx,w,h)=>{
    grain(ctx,w,h,'#b98f5c')
    ctx.strokeStyle='#20170f'
    write(ctx,'미자네',w*.07,h*.16,w*.29,{rng:random(12),weight:.12})
  })()
  // Set by Ok-bun, letter by letter. One of them is upside down.
  const print=panel(sheet.w,sheet.h,board.x,sheet.y,board.d+.012,Math.PI,(ctx,w,h,names=[],flipped)=>{
    paper(ctx,w,h)
    const rng=random(77),unit=w/sheet.w
    ctx.strokeStyle='#241c18'
    ctx.lineWidth=3
    ctx.strokeRect(w*.02,h*.035,w*.96,h*.93)
    names.forEach((name,i)=>[...name].forEach((letter,k)=>{
      const spot=letterSpot(i,k),size=.088*unit
      const x=w/2-(spot.x-board.x)*unit,y=h/2-(spot.y-sheet.y)*unit
      ctx.save()
      ctx.translate(x,y)
      if(flipped && flipped[0]===i && flipped[1]===k) ctx.rotate(Math.PI)
      type(ctx,letter,size,.75+.25*rng())
      ctx.restore()
    }))
  },900)
  print()
  field.print=print
  timber(slate.x,1.52,slate.d-.03,2.5,1.24,.04,0x5c4029)
  field.chalk=panel(2.36,1.1,slate.x,1.52,slate.d,Math.PI,chalkboard,620)
  field.chalk()
  return field
}

// Letters cast in lead are even. These have been through a small hand press.
function type(ctx,letter,size,ink){
  ctx.lineCap='butt'
  ctx.lineJoin='miter'
  ctx.globalAlpha=ink
  for(const line of syllable(letter)){
    ctx.lineWidth=size*.115
    ctx.beginPath()
    for(const [u,v] of line) ctx.lineTo((u-.5)*size,(v-.5)*size)
    ctx.stroke()
  }
  ctx.globalAlpha=1
}
function paper(ctx,w,h){
  const rng=random(8)
  ctx.fillStyle='#e9dfc6'
  ctx.fillRect(0,0,w,h)
  for(let i=0;i<2600;i++){
    ctx.fillStyle=i%2?'#a98d5a16':'#fff8e41c'
    ctx.fillRect(rng()*w,rng()*h,2+rng()*22,1)
  }
}
function grain(ctx,w,h,tone){
  const rng=random(5)
  ctx.fillStyle=tone
  ctx.fillRect(0,0,w,h)
  for(let i=0;i<700;i++){
    ctx.fillStyle=i%2?'#3a261526':'#f3d6a11c'
    ctx.fillRect(rng()*w,rng()*h,30+rng()*220,1+rng()*2)
  }
}
// What is on the blackboard: today's lesson along the top, and underneath it
// the name that is being written now.
function chalkboard(ctx,w,h,paths=[],count=0){
  const rng=random(31)
  ctx.fillStyle='#26332e'
  ctx.fillRect(0,0,w,h)
  for(let i=0;i<60;i++){
    ctx.fillStyle='#e8ead808'
    ctx.beginPath()
    ctx.ellipse(rng()*w,rng()*h,60+rng()*190,14+rng()*40,rng()*3,0,7)
    ctx.fill()
  }
  ctx.strokeStyle='#dfe2d0'
  write(ctx,'우리 이름',w*.05,h*.07,h*.15,{rng,weight:.075})
  ctx.lineCap=ctx.lineJoin='round'
  paths.forEach(([,...points],i)=>{
    ctx.lineWidth=i<count?h*.026:h*.012
    ctx.strokeStyle=i<count?'#f3f0de':i===count?'#d9b06a':'#ffffff22'
    ctx.beginPath()
    for(let k=0;k<points.length;k+=2) ctx.lineTo(...onBoard(points[k],points[k+1],w,h))
    ctx.stroke()
  })
}
// The lesson is drawn on a 640 by 280 slate. Here it fills the middle.
export const onBoard=(x,y,w=1,h=1)=>[w*(.5+(x-320)/640*.62),h*(.62+(y-140)/280*.58)]
