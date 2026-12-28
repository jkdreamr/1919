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
    // One of these that isn't a number and the head is drawn nowhere.
    assert.ok(rig.userData.expression.toArray().every(Number.isFinite),role+' has no face')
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

console.log('Kneeling feet, folded heels and the handed sheet passed')
