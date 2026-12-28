import assert from 'node:assert/strict'
import * as T from 'three'
import {Coat,beats,bedside,farewellSide,kneelBeside} from '../src/coat.js'

// A man lying on his back, head towards -z.
const body=[[-.085,.16,-.36,-.085,.16,-.74,.135],[.085,.16,-.36,.085,.16,-.74,.135],[-.1,.17,-.22,.1,.17,-.22,.15],
  [-.09,.12,-.3,-.12,.1,.12,.098],[.09,.12,-.3,.12,.1,.12,.098]]
const flat=()=>0
const at=(coat,i,j)=>{
  const n=coat.at(i,j)*3
  return [...coat.points.subarray(n,n+3)]
}
for(const side of [-1,1]){
  const coat=new Coat(new T.MeshBasicMaterial(),0x2e323b)
  coat.update(null,side,body,flat)
  assert.ok(max(coat,1)<.16,'folded beside him')
  let fastest=0,previous=coat.points.slice()
  for(let age=0;age<=9;age+=1/60){
    coat.update(age,side,body,flat)
    for(let n=0;n<previous.length;n++) fastest=Math.max(fastest,Math.abs(coat.points[n]-previous[n]))
    previous=coat.points.slice()
    if(age>beats.grasp+.15&&age<beats.lay) for(const [k,hand] of [[13,-1],[27,1]]){
      const grip=coat.grip(coat.age,hand,new T.Vector3())
      assert.ok(Math.hypot(...at(coat,k,0).map((x,i)=>x-grip.getComponent(i)))<.05,'cloth stays in the hands')
    }
  }
  assert.ok(coat.points.every(Number.isFinite))
  assert.ok(fastest<.06,'no jumps between frames: '+fastest)
  const [,chest]=at(coat,20,6)
  assert.ok(chest>.28&&chest<.42,'rests on his chest: '+chest)
  assert.ok(at(coat,20,0)[2]<-.55,'reaches his shoulders')
  assert.ok(at(coat,12,14)[0]<-.1&&at(coat,28,14)[0]>.1,'spans both hips')
  for(let n=0;n<coat.points.length;n+=3) assert.ok(coat.points[n+1]>0)
  const settled=coat.points.slice()
  for(let age=9;age<18;age+=1/30) coat.update(age,side,body,flat)
  assert.ok(settled.every((x,n)=>Math.abs(x-coat.points[n])<.05),'does not creep')
  // A restored checkpoint goes straight to the settled coat.
  const restored=new Coat(new T.MeshBasicMaterial(),0x2e323b)
  restored.update(99,side,body,flat)
  assert.ok(Math.abs(at(restored,20,6)[1]-chest)<.05)
  assert.equal(restored.age,99,'catches up at once')
  assert.ok(at(restored,20,0)[2]<-.55)
}
function max(coat,axis){
  let top=0
  for(let n=axis;n<coat.points.length;n+=3) top=Math.max(top,coat.points[n])
  return top
}
for(const yaw of [0,1.2,Math.PI,-2]) for(const side of [-1,1]){
  const lee={x:3,d:-4,yaw}
  const p=bedside(lee,side*1.3,.4)
  const game={p,tags:{lee},coveredAt:null,clock:0,get farewellSide(){return farewellSide(this)},
    field:{open:()=>true,move(q,x,d){q.x+=x;q.d+=d}}}
  assert.equal(game.farewellSide,side)
  for(let i=0;i<120;i++) kneelBeside(game,1/30)
  const seat=bedside(lee,side*.66,.52)
  assert.ok(Math.hypot(p.x-seat.x,p.d-seat.d)<.02)
  // A stump where he would kneel sends him round to the other flank.
  game.coatSide=null
  Object.assign(p,bedside(lee,side*1.3,.4))
  game.field.open=(x,d)=>Math.hypot(x-seat.x,d-seat.d)>.3
  assert.equal(game.farewellSide,-side)
  game.field.open=()=>false
  game.coatSide=null
  assert.equal(game.farewellSide,side)
}
console.log('Farewell coat: folding, grip, coverage, rest and restored checkpoints passed')
