import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Vector3} from 'three'
import {attention,canSee} from '../src/attention.js'
import {actor,hands} from '../src/cast.js'
import {prepareHands} from '../src/handMesh.js'
import {bearing,distance,Field} from '../src/field.js'
import {Mission} from '../src/mission.js'
import {spaceActors} from '../src/spacing.js'
import {build} from '../src/world.js'

// The hip and feet used to move independently, leaving seated people in a squat.
prepareHands(readFileSync(new URL('../public/hands.bin',import.meta.url)).buffer)
for(const role of ['friend','lee','sister','mother']){
  const rig=actor(role,10)
  const gait={speed:0,length:0,run:0,forward:1,across:0,dx:0,dz:0,turn:0,spin:0,bank:0}
  const shoes=rig.getObjectsByProperty('name','Shoe')
  assert.equal(shoes.length,2)
  for(let frame=0;frame<=120;frame++){
    gait.sit=1-Math.abs(frame-60)/60
    rig.userData.pose({time:frame/60,pace:0,gait})
    rig.updateMatrixWorld(true)
    for(const shoe of shoes){
      const foot=new Box3().setFromObject(shoe,true)
      assert.ok(Math.abs(foot.min.y)<.02,role+' foot contact at '+frame+': '+foot.min.y)
      if(frame===60){
        const knee=shoe.parent.getWorldPosition(new Vector3())
        assert.ok(knee.y>.05 && knee.y<.125,role+' knee near floor')
        assert.ok(knee.z>foot.max.z,role+' heels folded under hips')
      }
    }
  }
}

// The hands and people use different lenses. At either transfer the two
// copies of the sheet must line up even at the widest camera setting.
{
  const rig=hands('papers')
  const sheet=rig.getObjectByName('Folded declaration')
  for(const zoom of [.65,1,1.2]){
    for(const [received,pass,visible] of [[-.01,0,false],[0,0,true],[null,.55,true],[null,.56,false]]){
      const target=new Vector3(.14,-.28,-1.16)
      rig.userData.pose({time:0,walk:0,received,pass,zoom,transfer:target.clone()})
      assert.equal(sheet.visible,visible)
      const point=sheet.getWorldPosition(new Vector3())
      assert.ok(Math.abs(point.x/point.z-zoom*target.x/target.z)<.005)
      assert.ok(Math.abs(point.y/point.z-zoom*target.y/target.z)<.005)
      assert.ok(Math.abs(sheet.scale.x/point.z-zoom/target.z)<.005)
    }
  }
}

function at(index,stage,x,d){
  const game=new Mission(build(index),index,()=>{},{stage,pose:[x,d,0,0]})
  game.skipExchange()
  game.p.yaw=bearing(game.p,game.objective)
  return game
}

for(const pose of [
  [0,0,-.52,-.6],[0,2,-1.6,15],[0,4,1,35],[0,5,-1.94,40.6],
  [1,3,2,36.5],[2,0,-1.7,5],[2,1,1.7,10],[2,2,-1.7,15],[2,4,0,21.3],[2,6,0,34.8]
]){
  const game=at(...pose)
  assert.ok(game.near,game.objective.title)
  game.p.yaw+=Math.PI
  assert.ok(!game.near,game.objective.title)
}

// Standing at a marker is insufficient if the person is elsewhere.
for(const [stage,x,d,tag] of [[1,.15,4.9,'sister'],[3,1,24,'sister'],[4,1,35,'shop'],
  [5,-1.94,40.6,'friend'],[6,0,60,'sister']]){
  const game=at(0,stage,x,d)
  assert.ok(game.near)
  game.tags[tag].d-=10
  assert.ok(!game.near)
}

for(const hz of [24,60,120]){
  const diversion=at(0,6,2.1,47)
  const {cloth,post}=diversion.tags
  const crouch={forward:0,right:0,crouch:true,aim:false,run:false}
  diversion.p.yaw=bearing(diversion.p,cloth)
  assert.ok(!diversion.lookout)
  Object.assign(diversion.p,{crouch:1,y:1.01})
  diversion.interact()
  for(let i=0;i<=hz;i++) diversion.update(1/hz,crouch)
  diversion.p.yaw=bearing(diversion.p,cloth)
  assert.equal(diversion.lookout.id,'cloth')
  const gap=distance(post,cloth)
  const gate={x:post.x,d:post.d}
  diversion.distractPost()
  assert.ok(!diversion.lookout)
  for(let i=0;i<4*hz;i++) diversion.update(1/hz,crouch)
  assert.ok(distance(post,cloth)<gap-2)
  diversion.pursuit=1
  diversion.lastSighting={x:cloth.x,d:cloth.d}
  diversion.update(1/hz,crouch)
  assert.ok(post.pursuing)
  assert.ok(!post.diversion)
  assert.deepEqual(post.post,gate)
  Object.assign(diversion.p,{x:0,d:12})
  for(let i=0;i<10*hz && post.post;i++) diversion.update(1/hz,crouch)
  assert.ok(!post.post)
  assert.ok(distance(post,gate)<.5)
}
const merchant=at(0,6,2.1,47)
const seller=merchant.tags.cloth
merchant.p.yaw=bearing(merchant.p,seller)
assert.equal(merchant.recipient.id,'cloth')
merchant.p.yaw+=Math.PI
assert.ok(!merchant.recipient)
merchant.p.yaw-=Math.PI
merchant.p.jump=.1
assert.ok(!merchant.recipient)
merchant.p.jump=0
merchant.field.block(2.82,47.5,1,.1,1.3)
assert.ok(canSee(merchant,merchant.p,seller))
merchant.interact()
assert.ok(!merchant.invited.size)

const march=new Mission(build(1),1,()=>{})
assert.ok(distance(march.p,march.tags.friend)<1.5)
for(let frame=0;frame<240;frame++) march.update(1/60)
assert.ok(distance(march.tags.friend,march.objective)<1)

const escape=at(1,4,0,50)
Object.assign(escape.tags.daughter,{x:0,d:48.5})
assert.ok(escape.near)
escape.field.block(0,49,1,.1)
assert.ok(escape.escortBehind && !escape.near)

const prison=at(2,2,-1.7,15)
const friend=prison.tags.cell3
assert.ok(canSee(prison,prison.p,friend))
prison.p.d=22
assert.ok(!canSee(prison,prison.p,friend))

// A narrow barrier separates bodies even within their spacing radii.
const field=new Field()
field.block(0,4,4,.04,1)
const p={role:'player',x:0,d:3.62,hp:100,speed:0}
const worker={role:'man',x:0,d:4.38,hp:100}
spaceActors({field,p,people:[worker],locals:[],clock:0})
assert.equal(worker.d,4.38)

const idle={forward:0,right:0,aim:false,run:false,crouch:false}
for(const hz of [24,60,120]){
  const game=at(0,3,0,24)
  const sister=game.tags.sister
  game.field.block(0,25,8,.1)
  Object.assign(sister,{x:1,d:23,waitNear:null})
  for(let frame=0;frame<3*hz;frame++) game.update(1/hz)
  assert.ok(sister.dest.d<25 && canSee(game,game.p,sister) && distance(sister,game.p)<2)
  game.p.yaw=0
  for(let frame=0;frame<hz/5;frame++) game.update(1/hz,{...idle,forward:-1})
  assert.ok(sister.dest.d<game.p.d)

  const tie=at(0,2,-1.6,15)
  const hold={...idle,interact:true}
  for(let frame=0;frame<hz/2;frame++) tie.update(1/hz,hold)
  assert.ok(tie.hold>0)
  tie.p.yaw+=Math.PI
  tie.update(1/hz,hold)
  assert.equal(tie.hold,0)
}

// The player's reply is a voice stimulus too. Keep each listener's own
// decision and respect cover between them and the speaker.
const listener={role:'woman',x:0,d:0,hp:100,seed:1,yaw:0}
const reply={field:new Field(),clock:0,p:{...p,d:5,y:1.57},playerTalking:true}
attention(reply,[listener],1/60)
assert.equal(listener.attention,'listen')
assert.equal(listener.gaze,reply.p)
reply.field.block(0,2,1,.1)
attention(reply,[listener],1/60)
assert.equal(listener.gaze,null)
console.log('Campaign reach, sightlines, following, holds and reactions passed')
