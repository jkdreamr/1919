import * as T from 'three'
import {doorway} from './ashesPlaces.js'
import {point,random} from './field.js'
import {syllable,write} from './hangul.js'
import {flagCloth} from './cast.js'
import {pit,spread} from './feast.js'

// The home village in August 1945. The same street as the first morning, with
// what twenty-six years and one week have changed. Metres, d runs north.
export const street={
  start:point(.4,70),       // the road in
  post:point(0,61),         // where the police used to stand
  lamps:point(-3.3,52.1),
  noodles:point(3.05,53.7), // the sign goes up over the empty stall
  ropes:[point(3.95,54.1),point(2.15,54.1)], // his left hand, his right hand
  board:point(-2.5,48.2),   // the roster, printed
  platform:point(-4.7,38.3),// Min-jae’s mother eats out of doors in August
  meal:point(-3.05,38.4),
  place:point(-4.1,37.7),
  shop:point(1.75,35.2),
  bench:point(2.55,25.2),
  gate:point(0,13.2),
  father:point(1.55,14.1),
  basin:point(2.3,5.1),
  tally:point(2.86,3.68),   // under the window, at the height of a small girl
  slate:point(25.2,23.44),  // the blackboard, behind the school
  writing:point(25.2,24.6),
  front:point(25.4,24.9)
}
export const sheet={w:1.72,h:1.12,y:1.52,columns:10}
// Where a letter of the printed roster is, for whoever is looking for it.
export function letterSpot(name,letter){
  const column=name%sheet.columns,row=Math.floor(name/sheet.columns)
  const step=sheet.w/(sheet.columns+.6)
  // Read from the right, as a page was. The board faces north.
  return {x:street.board.x-sheet.w/2+step*(column+.8),d:street.board.d,y:sheet.y+sheet.h/2-.2-row*.5-letter*.105}
}

export function homecoming(field,art){
  const {noodles,board,platform,bench,gate,slate,basin,tally}=street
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
  // The old man's doorway. The house never came back to it, nor did the door.
  for(const s of [-1,1]){
    timber(doorway.x,.98,doorway.d+s*.52,.13,1.96,.13,dark)
    field.block(doorway.x,doorway.d+s*.52,.16,.16,1.9,false,'wood')
  }
  timber(doorway.x,2,doorway.d,.15,.13,1.36,dark)
  timber(doorway.x,.07,doorway.d,.3,.14,1.1,wood)
  field.block(board.x,board.d,sheet.w+.2,.3,2.2,false,'wood')
  for(const s of [-1,1]) timber(board.x+s*(sheet.w/2+.06),1.1,board.d,.1,2.2,.1,dark)
  timber(board.x,sheet.y,board.d-.03,sheet.w+.1,sheet.h+.1,.04,wood)
  // Two posts and a beam for a sign that is twenty-five years late.
  for(const u of [-1.05,1.05]) pole(noodles.x+u,1.4,noodles.d,.1,2.8,.1,dark)
  timber(noodles.x,2.74,noodles.d,2.5,.12,.14,wood)
  // The hand press on its table.
  field.block(-.9,48.3,1,.7,.8,false,'wood')
  timber(-.9,.76,48.3,1.05,.06,.74,wood)
  for(const s of [-1,1]) for(const e of [-1,1]) timber(-.9+s*.44,.37,48.3+e*.28,.08,.74,.08,dark)
  timber(-.9,.88,48.3,.52,.12,.44,0x2f3032)
  pole(-.62,1.02,48.3,.06,.5,.06,0x2f3032,0,0,.7)
  field.block(basin.x,basin.d,.7,.7,.4,true,'wood')
  field.props=[...field.props??[],...spread()]
  field.block(pit.x,pit.d,1.9,.9,.5,true,'wood')
  // Trodden flat since morning: the fire, the ring of dancers, the old men's mat.
  for(const [x,d,w,l] of [[pit.x,pit.d+.6,3.2,3.4],[-3.1,54.5,3,3],[4.1,57.4,2.6,3.2]]) field.sweep(x,d,w,l)
  if(!art) return field
  art.fires.push({...pit,size:.62,smoke:.8})
  const {scene}=art
  const flags=[]
  for(const s of [-1,1]){
    pole(s*2.62,3.1,62.9,.05,2.3,.05,0xb99b6b,0,.25)
    const cloth=flagCloth(art.tex.flag,1.12)
    cloth.position.set(s*2.62+.5,3.7,-63.2)
    scene.add(cloth)
    flags.push(cloth)
  }
  // And one on every house round the first corner that had cloth to spare.
  for(const [x,d,w] of [[-5.2,55.1,.86],[5.2,60.9,.98],[-5.2,64.6,.92],[5.2,55.4,.8]]){
    const out=Math.sign(x)
    pole(x-out*.12,2.35,d,.035,1.5,.035,0xb99b6b,0,0,out*.42)
    const cloth=flagCloth(art.tex.flag,w)
    cloth.position.set(x-out*.42,2.72,-d)
    cloth.rotation.y=out>0?Math.PI:0
    scene.add(cloth)
    flags.push(cloth)
  }
  field.flutter=t=>{for(const [i,cloth] of flags.entries()) cloth.userData.flutter(t+i*2,.3)}
  const panel=(w,h,x,y,d,yaw,draw,scale=640,parent=scene,clear=false)=>{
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
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map,transparent:clear,depthWrite:!clear,polygonOffset:clear,polygonOffsetFactor:-2}))
    mesh.position.set(x,y,parent===scene?-d:-.03)
    mesh.rotation.y=yaw
    mesh.receiveShadow=true
    mesh.userData.localTexture=true
    parent.add(mesh)
    paint.mesh=mesh
    return paint
  }
  // Her name in her own hand, larger than it needs to be.
  timber(3.35,1.95,38.24,1.9,.86,.05,0x6f4a30)
  pole(2.5,1,38.24,.09,2,.09,dark)
  pole(4.2,1,38.24,.09,2,.09,dark)
  panel(1.78,.74,3.35,1.95,38.28,Math.PI,(ctx,w,h)=>{
    grain(ctx,w,h,'#b98f5c')
    ctx.strokeStyle='#20170f'
    write(ctx,'미자',w*.05,h*.2,w*.24,{rng:random(12),weight:.12})
    write(ctx,'네',w*.6,h*.08,w*.35,{rng:random(4),weight:.11})
  })()
  // 이준면옥. The board hangs from two ropes over the beam.
  const swing=new T.Group()
  const plank=new T.Mesh(new T.BoxGeometry(1.76,.56,.05),new T.MeshLambertMaterial({color:0x5b3a24}))
  plank.castShadow=plank.receiveShadow=true
  swing.add(plank)
  scene.add(swing)
  const cords=[-1,1].map(()=>{
    const cord=new T.Mesh(new T.CylinderGeometry(.014,.014,1,6),new T.MeshLambertMaterial({color:0xc2a878}))
    scene.add(cord)
    return cord
  })
  panel(1.7,.5,0,0,0,Math.PI,(ctx,w,h)=>{
    grain(ctx,w,h,'#c59d68')
    ctx.strokeStyle='#1c140d'
    write(ctx,'이준면옥',w*.045,h*.14,w*.225,{rng:random(7),weight:.11})
  },640,swing)()
  // Heights run from 0, on the ground, to 1. The first rope is on the left of
  // somebody who stands in front and reads it.
  field.hang=ropes=>{
    swing.visible=!!ropes
    for(const cord of cords) cord.visible=!!ropes
    if(!ropes) return
    const [left,right]=ropes.map(u=>.42+1.72*u)
    swing.position.set(noodles.x,(left+right)/2,-noodles.d-.12)
    swing.rotation.z=Math.atan2(left-right,1.6)
    for(const [i,cord] of cords.entries()){
      const low=(i?right:left)+.27
      cord.position.set(noodles.x+(i?-.8:.8),(low+2.72)/2,-noodles.d-.12)
      cord.scale.y=Math.max(.05,2.72-low)
    }
  }
  field.hang()
  // Sun-deok was told to write her name anywhere, and lots.
  // On the round posts of the gate one letter goes under the other.
  const post=.195
  const sundeok=[[2.55,1.28,62,.27],[-2.55,1.02,62,.23],[-3.32,.72,20.4,.5,Math.PI/2],[3.32,.7,24.3,.42,-Math.PI/2]].map(([x,y,d,w,yaw],i)=>{
    const round=yaw===undefined,h=round?w*2.05:w*.55
    const paint=panel(w,h,x,y,d,yaw??Math.PI,(ctx,W,H)=>{
      ctx.strokeStyle='#efeee2d0'
      write(ctx,'순덕',W*(round?.12:.05),H*(round?.04:.08),W*(round?.84:.42),{rng:random(i+3),weight:.07,down:round})
    },round?640:360,scene,true)
    paint()
    if(round) paint.mesh.geometry=new T.CylinderGeometry(post,post,h,8,1,true,-w/post/2,w/post)
    return paint.mesh
  })
  field.homework=on=>{for(const mesh of sundeok) mesh.visible=!!on}
  field.homework(false)
  const letters=scene.getObjectByName('firstLetters')
  if(letters) letters.visible=false
  // Eun-ji’s marks. He drew every one of them again each time he plastered,
  // in charcoal, because chalk doesn’t show on a new wall. Six times five.
  field.marks=panel(1.14,.31,tally.x,.53,3.664,Math.PI,(ctx,w,h,gone=0)=>{
    ctx.clearRect(0,0,w,h)
    const rng=random(19),step=w/6.1
    ctx.lineCap='round'
    for(let i=0;i<30;i++){
      const group=Math.floor(i/5),k=i%5,x=step*(group+.22)+k*step*.17,y=h*(.13+.05*rng())
      const [a,b]=k===4?[[x-step*.8,y+h*.55],[x+step*.02,y+h*.12]]:[[x,y],[x+(rng()-.5)*step*.06,y+h*.68]]
      if(i>=30-gone){
        // Rubbed out by hand, and a hand leaves something behind.
        ctx.fillStyle='#4a3c3518'
        for(let n=0;n<5;n++){
          ctx.beginPath()
          ctx.ellipse((a[0]+b[0])/2+(n-2)*step*.05,(a[1]+b[1])/2+(rng()-.5)*h*.08,step*(.42-.05*n),h*.13,-.35,0,7)
          ctx.fill()
        }
        continue
      }
      ctx.strokeStyle='#2b221fb8'
      for(let pass=0;pass<2;pass++){
        ctx.lineWidth=h*(.042-.014*pass)*(.85+.3*rng())
        ctx.beginPath()
        ctx.moveTo(a[0]+(rng()-.5)*3,a[1])
        ctx.lineTo(b[0]+(rng()-.5)*3,b[1])
        ctx.stroke()
      }
    }
  },620,scene,true)
  field.marks()
  // Dol-i’s kite. It has been up every evening since 1919.
  const kite=new T.Group()
  panel(.86,1.08,0,0,0,0,(ctx,w,h)=>{
    ctx.fillStyle='#efe6cf'
    ctx.fillRect(0,0,w,h)
    ctx.fillStyle='#a33a2e'
    ctx.fillRect(0,0,w,h*.2)
    ctx.fillStyle='#2f4f73'
    ctx.fillRect(0,h*.82,w,h*.18)
    ctx.globalCompositeOperation='destination-out'
    ctx.beginPath()
    ctx.arc(w/2,h/2,w*.17,0,7)
    ctx.fill()
    ctx.globalCompositeOperation='source-over'
  },240,kite,true)()
  kite.children[0].material.side=T.DoubleSide
  scene.add(kite)
  const string=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(39),3)),new T.LineBasicMaterial({color:0xd9d2bf,transparent:true,opacity:.55}))
  string.frustumCulled=false
  scene.add(string)
  field.fly=(hand,t)=>{
    kite.visible=string.visible=!!hand
    if(!hand) return
    const x=hand.x+13+1.6*Math.sin(t*.37),y=24+1.1*Math.sin(t*.61),z=-hand.d+17+1.4*Math.cos(t*.29)
    kite.position.set(x,y,z)
    kite.rotation.set(.5+.09*Math.sin(t*1.3),.5+.12*Math.sin(t*.7),.16*Math.sin(t*1.7),'YXZ')
    const {position}=string.geometry.attributes
    for(let i=0;i<13;i++){
      const u=i/12
      position.setXYZ(i,hand.x+(x-hand.x)*u,1.3+(y-1.3)*u-2.2*Math.sin(Math.PI*u)*(1-u*.4),-hand.d+(z+hand.d)*u)
    }
    position.needsUpdate=true
  }
  field.fly()
  // Set by Ok-bun, letter by letter. One of them is lying on its side.
  const print=panel(sheet.w,sheet.h,board.x,sheet.y,board.d+.012,Math.PI,(ctx,w,h,names=[],flipped,loose)=>{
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
      if(flipped && flipped[0]===i && flipped[1]===k) ctx.rotate(Math.PI/2)
      type(ctx,letter,size,.75+.25*rng())
      ctx.restore()
    }))
    if(!loose) return
    // One corner of the sheet has come away from the paste and curls.
    const fold=(tone,...points)=>{
      ctx.fillStyle=tone
      ctx.beginPath()
      for(const [x,y] of points) ctx.lineTo(x*unit,h-y*unit)
      ctx.fill()
    }
    fold('#3d2c1f',[0,0],[.25,0],[0,.21])
    fold('#0000002e',[.29,0],[0,.24],[.17,.17])
    fold('#cbbd9d',[.25,0],[0,.21],[.15,.16])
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
// What is on the blackboard: a mouth, a man standing, a man sitting down and
// the round one, and underneath them the name that is being written now.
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
  for(const [i,letter] of ['ㅁ','ㅅ','ㄴ','ㅇ'].entries()) write(ctx,letter,w*(.05+.075*i),h*.07,h*.13,{rng,weight:.075})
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
