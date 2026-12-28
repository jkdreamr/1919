import * as THREE from 'three'
import {Batch,handShape,riceBowl,rig} from './cast.js'
import {feedAt,grenadeGeometry,gunKinds,part} from './ordnanceArt.js'

// What Jun-seo's hands do when they are not fighting: ladling, washing up,
// laying grains, hauling a rope. `action` runs 0 to 1 while E is held.
const smooth=THREE.MathUtils.smoothstep,{sin,cos,max,PI}=Math
const offset=new THREE.Vector3(),reach=new THREE.Vector3()
const wood=0x7a5636,dark=0x3d2b1f,hemp=0xb89b69

const works={
  // A pail on the left arm and a gourd dipper in the right hand.
  ladle(root,material,left,right){
    const pail=new Batch()
    pail.loft(wood,[0,0,0],[[-.15,.112,.112],[-.1,.117,.117,0,0,dark],[-.085,.119,.119],[.045,.128,.128,0,0,dark],[.06,.13,.13],[.12,.134,.134],[.12,.12,.12],[.02,.112,.112]],18)
    pail.oval(0xe7dcc2,0,.028,0,.112,.016,.112,18)
    pail.line(dark,[-.13,.11,0],[-.115,.25,0],.007,.006,6)
    pail.line(dark,[.13,.11,0],[.115,.25,0],.007,.006,6)
    pail.line(dark,[-.115,.25,0],[.115,.25,0],.009,.009,8)
    const tub=pail.mesh(left,material,'Pail',.075,-.27,-.025)
    const gourd=new Batch()
    gourd.line(0xa9793f,[0,.02,.02],[0,-.035,-.15],.008,.007,8)
    gourd.loft(0xb78446,[0,-.05,-.19],[[-.035,.022,.022],[-.02,.047,.047],[.012,.055,.055],[.012,.049,.049],[-.012,.038,.038]],14)
    const rice=new Batch()
    rice.oval(0xf0e5cb,0,-.036,-.19,.045,.016,.045,12)
    gourd.mesh(right,material,'Gourd',-.03,-.02,-.02)
    const scoop=rice.mesh(right,material,'Rice',-.03,-.02,-.02)
    root.userData.pose=({action=0,walk=0,pace=0})=>{
      const swing=sin(pace)*walk
      const dip=smooth(action,.02,.3)*(1-smooth(action,.34,.5)),give=smooth(action,.45,.72)*(1-smooth(action,.86,1))
      left.position.set(-.29+.03*dip,-.2+.012*swing,-.44)
      left.rotation.set(.04*swing,.1,-.05+.03*swing)
      left.userData.flex?.(.9)
      right.position.set(.27-.42*dip+.02*give,-.27-.02*dip+.07*give+.01*swing,-.42-.02*dip-.2*give)
      right.rotation.set(.1-.75*dip+.3*give,.3*dip,-.12+.9*give)
      scoop.visible=action>.3 && action<.74
    }
  },
  // One bowl, a fist of straw and cold water.
  wash(root,material,left,right){
    const bowl=riceBowl(false,true).mesh(left,material,'Bowl',.1,.03,-.04)
    bowl.rotation.set(.95,0,-.25)
    const straw=new Batch()
    for(let i=0;i<13;i++) straw.line(0xc3a259,[-.05+.004*i,.012*sin(i*2.3),-.055],[.03-.003*i,.014*cos(i*1.7),-.045],.0045,.003,5)
    straw.mesh(right,material,'Straw',-.035,-.01,-.03)
    root.userData.pose=({time=0,action=0})=>{
      const enter=1-smooth(action,0,.05),turn=time*7.2,rinse=smooth(action,.9,.97)
      left.position.set(-.13,-.2-.3*enter-.1*rinse,-.42)
      left.rotation.set(.1+.25*rinse,-.1+.12*sin(turn*.31),.06*sin(turn*.5))
      right.position.set(.035+.034*cos(turn)+.1*rinse,-.165-.3*enter+.022*sin(turn),-.45+.02*sin(turn))
      right.rotation.set(-.35,.35,.35+.1*cos(turn))
      right.userData.flex?.(.85)
    }
  },
  // Soup from a bowl in his palm. The spoon goes down, comes up and is empty.
  eat(root,material,left,right){
    const bowl=riceBowl(false,true)
    bowl.oval(0x8a5f33,0,-.012,0,.058,.003,.058,18)
    for(const [x,z] of [[.02,.01],[-.024,.022],[-.006,-.03]]) bowl.oval(0x66783f,x,-.0095,z,.013,.002,.008,8)
    bowl.mesh(left,material,'Bowl',.075,.045,-.035)
    const spoon=new Batch()
    spoon.line(0xb08d45,[0,.03,.075],[0,-.016,-.075],.0042,.0036,6)
    spoon.oval(0xc09c50,0,-.021,-.098,.016,.0045,.024,12)
    spoon.mesh(right,material,'Spoon',-.036,-.004,-.05)
    const sip=new Batch()
    sip.oval(0x8a5f33,0,-.0185,-.098,.0125,.0035,.019,10)
    const drop=sip.mesh(right,material,'Soup',-.036,-.004,-.05)
    root.userData.pose=({action=0,time=0})=>{
      const dip=smooth(action,.02,.3)*(1-smooth(action,.42,.62)),up=smooth(action,.48,.78)*(1-smooth(action,.9,1)),still=.002*sin(time*1.6)
      left.position.set(-.13+.02*dip,-.175+still+.02*up,-.4)
      left.rotation.set(.12,-.12,.05)
      left.userData.flex?.(.55)
      right.position.set(.14-.125*dip-.09*up,-.17-.012*dip+.1*up+still,-.4+.13*up)
      right.rotation.set(.12-.62*dip+.15*up,.5+.25*dip,-.25+.1*dip)
      drop.visible=action>.32 && action<.8
    }
  },
  // Pinching rice grains into a stroke.
  lay(root,material,left,right){
    left.visible=false
    root.userData.pose=({action=0})=>{
      const down=smooth(action,0,.22)*(1-smooth(action,.86,1)),step=action*5
      const peck=Math.abs(sin(step*PI))
      right.position.set(.2-.17*down+.05*action*down,-.42+.21*down+.022*peck,-.37-.1*down+.03*action)
      right.rotation.set(-.62*down,.32,-.3)
    }
  },
  // A brush on somebody else's form. The left hand keeps the sheet still.
  write(root,material,left,right){
    const brush=new Batch()
    brush.line(0x9c7440,[0,.15,.035],[0,-.045,-.012],.0062,.0068,8)
    brush.line(0x5d4226,[0,-.045,-.012],[0,-.062,-.0165],.0078,.0072,8)
    brush.line(0x15110f,[0,-.062,-.0165],[0,-.1,-.026],.0072,.0012,8)
    brush.mesh(right,material,'Brush',-.032,-.012,-.055)
    root.userData.pose=({action=0})=>{
      const down=smooth(action,0,.12)*(1-smooth(action,.93,1)),t=action*15
      const press=.5+.5*sin(t*2.1)
      right.position.set(.16-.09*down+.02*sin(t)*down,-.4+.17*down+.008*press,-.35-.1*down+.075*(action-.4)*down+.012*cos(t*1.3)*down)
      right.rotation.set(-.42*down+.05*sin(t),.22,-.24+.06*cos(t*.8))
      left.position.set(-.17,-.42+.17*down,-.4)
      left.rotation.set(-.55*down,.3,.12)
    }
  },
  // An ink stick going round on a wet stone.
  grind(root,material,left,right){
    const stone=new Batch()
    stone.box(0x23211f,0,0,0,.105,.022,.17)
    stone.box(0x100f0f,0,.0115,.012,.08,.002,.115)
    const slab=stone.mesh(root,material,'Ink stone')
    const stick=new Batch()
    stick.box(0x151313,0,0,0,.017,.075,.024)
    stick.box(0x9a7a3c,0,.03,0,.018,.01,.025)
    stick.mesh(right,material,'Ink stick',-.034,-.07,-.05)
    root.userData.pose=({time=0,action=0})=>{
      const down=smooth(action,0,.12)*(1-smooth(action,.93,1)),turn=time*5.4
      slab.position.set(.015,-.255-.25*(1-down),-.45)
      slab.rotation.set(.42,.05,0)
      right.position.set(.06+.024*cos(turn),-.105-.28*(1-down)+.006*sin(turn),-.405+.026*sin(turn))
      right.rotation.set(-.3,.25,-.16)
      left.position.set(-.115,-.235-.25*(1-down),-.41)
      left.rotation.set(-.25,-.12,.3)
      left.userData.flex?.(.4)
    }
  },
  // A wet cloth under the flat of the hand, back and forth over the board, and
  // never a look to either side. knot is the place on the board it has got to.
  wipe(root,material,left,right){
    left.visible=false
    const rag=new Batch()
    for(const [x,z,w,l,turn,tone] of [[0,0,.2,.13,.1,0xb9ab8c],[.03,.012,.15,.1,-.25,0xa99a7b],[-.05,-.03,.09,.075,.5,0xc4b797]]) rag.oval(tone,x,.004+.003*Math.abs(turn),z,w/2,.008,l/2,9)
    for(const [a,b] of [[[-.09,.012,.03],[.06,.013,.05]],[[-.05,.013,-.045],[.085,.012,-.02]],[[-.02,.014,.01],[.08,.012,.022]]]) rag.line(0x8f8264,a,b,.0045,.003,6)
    const cloth=rag.mesh(root,material,'Cloth'),flat=new THREE.Quaternion(),rolled=new THREE.Quaternion().setFromAxisAngle(offset.set(.48,-.58,1).normalize(),2.3),lie=new THREE.Euler()
    root.userData.pose=({time=0,action=0,knot,pitch=-.5})=>{
      const down=smooth(action,0,.14)*(1-smooth(action,.9,1)),way=cos(time*4.6)
      if(knot) cloth.position.copy(knot)
      else cloth.position.set(.16*sin(time*4.6),-.3,-.66)
      cloth.position.y-=.34*(1-down)
      cloth.rotation.set(-pitch,.18*way,0)
      right.position.copy(cloth.position).add(offset.set(.012,.012,.045).applyEuler(lie.set(-pitch,0,0)))
      right.quaternion.copy(flat.setFromEuler(lie.set(-pitch+.22,.38+.12*way,0))).multiply(rolled)
      right.userData.flex?.(.12)
    }
  },
  // Through a hole in the paper of a window, up to the cuff. knot is the hole.
  // Nobody sees what happens to a hand on the far side of a wall.
  through(root,material,left,right){
    left.visible=false
    const wall=new THREE.Mesh(new THREE.PlaneGeometry(4,4),new THREE.MeshBasicMaterial({colorWrite:false}))
    wall.name='Paper'
    wall.renderOrder=-1
    root.add(wall)
    const forearm=new THREE.Vector3(.48,-.58,1).normalize(),aim=new THREE.Quaternion().setFromUnitVectors(forearm,new THREE.Vector3(.36,-.66,1).normalize())
    aim.multiply(new THREE.Quaternion().setFromAxisAngle(forearm,.5))
    right.quaternion.copy(aim)
    const quarter=PI/2
    root.userData.pose=({action=0,time=0,knot,pitch=0,yaw=0})=>{
      const near=smooth(action,0,.13),into=smooth(action,.14,.3)*(1-smooth(action,.93,1))
      if(knot) wall.position.copy(knot)
      else wall.position.set(0,0,-.6)
      wall.rotation.set(-pitch,yaw-Math.round(yaw/quarter)*quarter,0)
      // One finger after another is taken hold of.
      const tug=into*max(0,sin(time*5.2))*(action>.36 && action<.8?1:0)
      right.position.copy(wall.position).add(offset.set(.1*(1-into)-.028*into+.16*(1-near)+.004*sin(time*3.1)*tug,.03*into-.1*(1-into)-.3*(1-near),.24-.31*into-.008*tug))
      right.userData.flex?.(.35)
    }
  },
  // A dead branch, held out over a fire and let go.
  feed(root,material,left,right){
    left.visible=false
    const wood=new Batch()
    const limb=[[0,.01,.17],[.006,0,.02],[-.008,.012,-.16],[.012,.004,-.34],[-.004,.03,-.5]]
    for(let i=1;i<limb.length;i++) wood.line(i%2?0x4c3a2b:0x574432,limb[i-1],limb[i],.0135-.0022*i,.0115-.0022*i,7)
    for(const [i,to] of [[2,[-.09,.07,-.27]],[3,[.1,.05,-.45]],[3,[-.05,-.04,-.44]]]) wood.line(0x453527,limb[i],to,.006,.003,6)
    const branch=wood.mesh(root,material,'Branch')
    root.userData.pose=({action=0,time=0})=>{
      const up=smooth(action,0,.24),out=smooth(action,.26,.6),free=smooth(action,.66,.8),back=smooth(action,.78,1)
      const x=.2-.1*out,y=-.47+.27*up-.02*out-.24*back,z=-.36-.17*out+.08*back
      right.position.set(x,y+.0015*sin(time*2.1),z)
      right.rotation.set(-.25+.2*out,.3*out,-.25)
      right.userData.flex?.(1-.8*free)
      branch.position.set(x-.012,y+.012-.5*free*free,z-.05-.1*free)
      branch.rotation.set(.3-.42*out-.5*free,.35*out+.1,.1)
      branch.visible=free<.96
    }
  },
  // Straw rope, rolled between two palms. It grows out of the bottom.
  twist(root,material,left,right){
    const straw=new Batch()
    for(let i=0;i<9;i++) straw.line(0xc9aa62,[.012*sin(i*2.1),.03,.01*cos(i*1.7)],[.045*sin(i*2.4),.15+.02*sin(i*5),.035*cos(i*2.9)-.02],.0028,.0016,5)
    for(let i=0;i<10;i++) straw.line(0xb8964f,[.006*sin(i*1.9),.03-.035*i,.006*cos(i*1.9)],[.006*sin(i*1.9+1.9),-.005-.035*i,.006*cos(i*1.9+1.9)],.008,.008,6)
    const rope=straw.mesh(root,material,'Straw')
    root.userData.pose=({time=0,action=0})=>{
      const up=smooth(action,0,.1)*(1-smooth(action,.94,1)),rub=sin(time*6.2)
      rope.position.set(.004*rub,-.2-.3*(1-up)-.02*(action*4%1),-.42)
      rope.rotation.set(.12,rub*1.4,0)
      for(const [side,hand] of [[-1,left],[1,right]]){
        hand.position.set(side*.052,-.21-.3*(1-up),-.36-side*.035*rub)
        hand.rotation.set(.1,-side*.12,-side*1.35)
        hand.userData.flex?.(.12)
      }
    }
  },
  // A nail as long as a finger, worked round and round in old mortar.
  pry(root,material,left,right){
    left.visible=false
    const nail=new Batch()
    nail.line(0x8d8377,[0,0,.03],[0,0,-.12],.0058,.0046,6)
    nail.line(0xa59b8c,[0,0,.042],[0,0,.03],.0125,.0125,9)
    nail.mesh(right,material,'Nail',-.034,-.008,-.075)
    root.userData.pose=({action=0,time=0})=>{
      const reach=smooth(action,0,.12)*(1-smooth(action,.94,1)),turn=sin(action*PI*7)*reach
      right.position.set(.075+.16*(1-reach)+.0015*sin(time*41)*reach,.035-.48*(1-reach),-.36-.08*reach+.035*action)
      right.rotation.set(-.16,.22,-.3+.62*turn)
      right.userData.flex?.(.6+.3*reach)
    }
  },
  // Both hands on a bar that will not move.
  pull(root,material,left,right){
    root.userData.pose=({action=0,time=0})=>{
      const reach=smooth(action,0,.2),heave=reach*(.5-.5*cos(action*PI*5)),shake=.004*sin(time*43)*heave
      for(const [side,hand] of [[-1,left],[1,right]]){
        hand.position.set(side*(.13+.06*(1-reach))+shake,-.36+.29*reach+side*.05,-.36-.2*reach+.07*heave)
        hand.rotation.set(-.12-.2*reach,-side*.2,-side*.6*reach)
        hand.userData.flex?.(.95*reach)
      }
    }
  },
  // Reach out, close on it, bring it in.
  grab(root,material,left,right){
    root.userData.pose=({action=0,time=0})=>{
      const out=smooth(action,0,.24),shut=smooth(action,.2,.34),load=smooth(action,.36,.9)
      const strain=shut*(1-load)*.0035*sin(time*39)
      for(const [side,hand] of [[-1,left],[1,right]]){
        const late=side<0?.03*sin(PI*out):0
        hand.position.set(side*(.19-.06*shut)+strain,-.42+.22*out-late+.05*load,-.3-.27*out+.16*load+late)
        hand.rotation.set(-.5+.18*out+.14*load,side*(.12-.3*shut),-side*(.2+.42*shut))
        hand.userData.flex?.(.12+.8*shut)
      }
    }
  },
  // Paying a rope out round somebody, hand to hand behind his back. One turn
  // takes `turn` seconds.
  wind(root,material,left,right){
    const short=new Batch()
    for(let i=0;i<9;i++) short.line(i%2?hemp:0xa3865a,[.006*sin(i),-.02*i,.012*i],[.006*sin(i+1),-.02*i-.02,.012*i+.012],.0072,.0072,7)
    const end=short.mesh(left,material,'End',.01,-.02,-.05)
    root.userData.knuckles=new THREE.Vector3()
    root.userData.pose=({knot,held=0,turn=.95})=>{
      const {x,y}=knot??offset.set(0,-.2,0),a=held/turn*2*PI,up=smooth(held,0,.2)
      right.position.set(x+.05+.15*cos(a),y-.05-.25*(1-up),-.5-.07*sin(a))
      right.rotation.set(-.2,.25-.35*cos(a),-.45-.3*cos(a))
      left.position.set(x-.1-.05*Math.max(0,-cos(a)),y-.09-.25*(1-up),-.44)
      left.rotation.set(-.15,-.2,.55)
      left.userData.flex?.(.9)
      right.userData.flex?.(.85)
      end.rotation.x=.2+.1*sin(a)
      root.userData.knuckles.copy(right.position).add(offset.set(-.03,.01,-.05))
    }
  },
  // Lying on his front with somebody's weight on the rope: both fists on it,
  // and it goes on from the front one.
  drag(root,material,left,right){
    const near=new Batch()
    for(let i=0;i<16;i++) near.line(i%2?hemp:0xa3865a,[.004*sin(i*1.7),.004*cos(i*1.7),-.03*i],[.004*sin(i*1.7+1.7),.004*cos(i*1.7+1.7),-.03*i-.031],.0105,.0105,7)
    const line=near.mesh(root,material,'Rope')
    root.userData.knuckles=new THREE.Vector3()
    root.userData.pose=({action=0,time=0})=>{
      const reach=smooth(action,0,.16),heave=smooth(action,.2,.92),shake=reach*(1-heave)*.003*sin(time*41)
      const z=-.36-.24*reach+.2*heave,y=-.23+.05*reach-.03*heave
      left.position.set(-.035+shake,y+.01,z-.12)
      right.position.set(.035+shake,y-.02,z+.03)
      for(const [side,hand] of [[-1,left],[1,right]]){
        hand.rotation.set(-.15,-side*.3,-side*.9)
        hand.userData.flex?.(.95)
      }
      line.position.set(shake,y-.03,z+.2)
      line.rotation.x=.1
      root.userData.knuckles.set(shake,y+.01,z-.24)
    }
  },
  // Tied one wrist over the other. `loose` is how far the knot has come
  // undone, `press` that he has the end of it shut in his fist.
  bound(root,material,left,right){
    const coils=new Batch(),ring=(z,tilt,wide)=>{
      const at=a=>[wide*cos(a),.052*sin(a),z+tilt*cos(a)]
      for(let i=0;i<20;i++) coils.line(i%2?hemp:0xa3865a,at(i/10*PI),at((i+1)/10*PI),.0058,.0058,6)
    }
    for(const [z,tilt,wide] of [[-.02,.034,.047],[-.008,-.034,.048],[.004,.034,.05],[.016,-.034,.051],[.028,.012,.052]]) ring(z,tilt,wide)
    const wound=coils.mesh(root,material,'Coils')
    const tail=new Batch()
    for(let i=0;i<8;i++) tail.line(i%2?hemp:0xa3865a,[.005*sin(i),-.013*i,.005*cos(i)],[.005*sin(i+1),-.013*i-.013,.005*cos(i+1)],.0052,.0052,6)
    const end=tail.mesh(root,material,'End')
    root.userData.knuckles=new THREE.Vector3()
    root.userData.pose=({action=0,walk=0,pace=0,time=0,loose=0,press=0,pitch=0})=>{
      const bob=walk*.01*sin(2*pace),sway=walk*.007*sin(pace),up=smooth(action,0,.16)*(1-smooth(action,.9,1))
      const x=sway,y=-.168+.035*up+.03*press+bob-.14*Math.max(0,pitch),z=-.42-.04*up,shake=press*.002*sin(time*37)
      left.position.set(x+.045+.008*loose+shake,y-.015,z-.01)
      right.position.set(x-.045-.008*loose+shake,y+.015,z)
      left.rotation.set(-.1,-.1-.08*press,.3)
      right.rotation.set(-.13,.1+.08*press,-.3)
      left.userData.flex?.(.62+.38*press)
      right.userData.flex?.(.55+.45*press)
      wound.position.set(x,y-.036,z+.026)
      wound.scale.setScalar(1+.14*loose)
      end.position.set(x+.05,y-.05-.008*loose,z+.045)
      end.rotation.set(.12*sin(pace)*walk,0,.24+.1*sin(time*1.3))
      end.scale.setScalar(1+.7*loose)
      root.userData.knuckles.set(x,y-.09,z+.03)
    }
  },
  // Somebody else's sleeve in both fists. `grips` are where it really is.
  wrest(root,material,left,right){
    root.userData.pose=({grips,time=0,action=0})=>{
      left.visible=right.visible=!!grips
      if(!grips) return
      for(const [i,hand,side] of [[0,left,-1],[1,right,1]]){
        hand.position.copy(grips[i])
        // No longer than an arm, wherever he turns.
        hand.position.setLength(Math.min(.66,hand.position.length()))
        hand.position.x=THREE.MathUtils.clamp(hand.position.x,-.36,.36)
        hand.position.y=THREE.MathUtils.clamp(hand.position.y,-.32,.1)+.004*sin(time*31+i)
        hand.position.z=Math.min(-.34,hand.position.z)
        hand.rotation.set(.1,side*.22,-side*(.35+.1*sin(time*5+i)))
        hand.userData.flex?.(.95)
      }
    }
  },
  // Flat palms and his weight behind them.
  push(root,material,left,right){
    root.userData.pose=({action=0,time=0})=>{
      const out=smooth(action,0,.2),shove=smooth(action,.24,.95)
      const strain=out*(1-shove)*.003*sin(time*37)
      for(const [side,hand] of [[-1,left],[1,right]]){
        hand.position.set(side*(.16+.02*(1-out))+strain,-.44+.25*out-side*.018,-.3-.14*out-.2*shove)
        hand.rotation.set(-.2+1.12*out-.1*shove,-side*.2,-side*.12)
        hand.userData.flex?.(.08)
      }
    }
  },
  // One long key out of his fist and the rest of the ring below it. The right
  // hand finds the lock and turns, the left holds the door still.
  key(root,material,left,right){
    const iron=0x8d8678,worn=0xb3a98f
    const one=(batch,from,to,r)=>{
      const at=k=>from.map((v,i)=>v+(to[i]-v)*k)
      batch.line(iron,at(0),at(1),r,r*.92,8)
      return at
    }
    const key=new Batch()
    one(key,[-.012,.012,.02],[-.012,.012,-.2],.0052)
    key.line(worn,[-.012,.012,-.188],[-.012,.012,-.204],.0066,.0066,8)
    key.box(worn,-.012,-.006,-.186,.006,.03,.024)
    key.mesh(right,material,'Key')
    const bunch=new Batch(),r=.029
    for(let i=0;i<16;i++){
      const at=k=>[r*sin(k*PI/8),-r+r*cos(k*PI/8),0]
      bunch.line(iron,at(i),at(i+1),.0034,.0034,7)
    }
    for(const [x,z,long] of [[-.02,.01,.075],[.002,-.012,.088],[.022,.008,.068]]){
      const y=-r-Math.sqrt(r*r-x*x)
      one(bunch,[x,y,z*.4],[x*1.5,y-long,z],.0042)
      bunch.box(worn,x*1.5+.009,y-long+.012,z,.018,.018,.005)
    }
    const hung=bunch.mesh(right,material,'Keys',-.018,-.036,-.022)
    root.userData.pose=({action=0,time=0})=>{
      const out=smooth(action,0,.24),into=smooth(action,.26,.4),turn=smooth(action,.44,.64)-.5*smooth(action,.65,.7)+.5*smooth(action,.74,.88)
      right.position.set(.21-.11*out,-.46+.33*out,-.3-.12*out-.05*into)
      right.rotation.set(.1*(1-out),.22*out,.5-1.5*turn)
      hung.rotation.z=-right.rotation.z+.16*sin(time*7)*(1-.5*out)
      left.position.set(-.23+.04*out,-.46+.37*out,-.32-.22*out)
      left.rotation.set(-.12-.1*out,.2,.6*out)
      left.userData.flex?.(.2+.75*out)
      right.userData.flex?.(.95)
    }
  },
  // Two ends of a cord, over and under, then drawn tight.
  tie(root,material,left,right){
    const cord=new Batch()
    for(let i=0;i<8;i++) cord.line(hemp,[-.012*i,.008*sin(i*1.3),-.05-.007*i],[-.012*i-.012,.008*sin(i*1.3+1.3),-.057-.007*i],.0052,.0052,7)
    cord.mesh(right,material,'Right end')
    const other=new Batch()
    for(let i=0;i<8;i++) other.line(hemp,[.012*i,.008*cos(i*1.3),-.05-.007*i],[.012*i+.012,.008*cos(i*1.3+1.3),-.057-.007*i],.0052,.0052,7)
    other.mesh(left,material,'Left end')
    root.userData.pose=({action=0})=>{
      const up=smooth(action,0,.14)*(1-smooth(action,.95,1)),turn=smooth(action,.1,.76)*PI*4,taut=smooth(action,.78,.9)
      right.position.set(.085+.03*cos(turn)*(1-taut)+.055*taut,-.42+.24*up+.026*sin(turn)*(1-taut),-.38+.018*sin(turn*.5))
      right.rotation.set(-.2+.12*sin(turn),.3,-.35-.25*cos(turn)*(1-taut))
      left.position.set(-.085-.022*cos(turn+1.2)*(1-taut)-.055*taut,-.42+.235*up+.018*cos(turn)*(1-taut),-.385)
      left.rotation.set(-.2-.1*cos(turn),-.3,.35+.2*sin(turn)*(1-taut))
    }
  },
  // A pine branch for a broom.
  sweep(root,material,left,right){
    const pine=new Batch()
    pine.line(dark,[0,0,.12],[0,-.03,-.5],.0125,.008,8)
    for(let i=0;i<26;i++){
      const along=-.24-.4*(i/26),s=i%2?1:-1,spread=.06+.13*sin(PI*Math.min(1,i/21))
      pine.line(dark,[0,-.018,along+.05],[s*spread,-.04-.02*sin(i),along-.05],.0036,.002,5)
      for(let k=0;k<7;k++){
        const u=.3+k*.115,x=s*spread*u,z=along+.05-.1*u
        for(const t of [-1,0,1]) pine.line([0x5f7f4c,0x779759,0x4e6b41][(i+k+t+3)%3],[x,-.03,z],[x+s*.03*t+.012*sin(k*2.3),-.03+.022*sin(i+k*1.7+t),z-.06],.0036,.0014,4)
      }
    }
    const branch=pine.mesh(root,material,'Branch')
    root.userData.pose=({action=0})=>{
      const up=smooth(action,0,.12)*(1-smooth(action,.94,1)),swing=sin(action*PI*7)*up
      branch.position.set(.03+.09*swing,-.5+.26*up,-.34)
      branch.rotation.set(-.1-.05*Math.abs(swing),-.62*swing,0,'YXZ')
      for(const [side,hand,along] of [[1,right,.05],[-1,left,-.13]]){
        hand.position.copy(branch.position).add(offset.set(side*.012,.004,along).applyEuler(branch.rotation))
        hand.rotation.set(-.15,-.62*swing-side*.25,-side*.95)
        hand.userData.flex?.(.93)
      }
    }
  },
  // A rope coming in hand over hand.
  haul(root,material,left,right){
    const rope=new Batch()
    for(let i=0;i<14;i++) rope.line(hemp,[.006*sin(i*1.9),.006*cos(i*1.9),-.14*i],[.006*sin(i*1.9+1.9),.006*cos(i*1.9+1.9),-.14*i-.14],.0125,.0125,7)
    const line=rope.mesh(root,material,'Rope')
    root.userData.pose=({action=0,crouch=0})=>{
      const stroke=action*4%1,side=Math.floor(action*4)%2?-1:1
      const pull=smooth(stroke,.1,.75),back=1-pull
      for(const [s,hand] of [[-1,left],[1,right]]){
        const mine=s===side
        const along=mine?-.62+.3*pull:-.32-.3*pull
        hand.position.set(s*.055+(mine?0:s*.09*sin(PI*pull)),-.19+(mine?0:.03*sin(PI*pull))-.05*crouch,along)
        hand.rotation.set(-.2,-s*.32,-s*.95)
        hand.userData.flex?.(mine?.95:.35+.6*back)
      }
      line.position.set(0,-.225-.05*crouch,-.05+.14*((action*4*2)%1))
      line.rotation.x=.05
    }
  },
  // A short hoe, and ground that has been trodden for thirty years.
  hoe(root,material,left,right){
    const tool=new Batch()
    tool.line(wood,[0,0,.1],[0,.008,-.84],.0165,.0185,9)
    tool.line(dark,[0,.008,-.82],[0,-.05,-.88],.022,.013,8)
    tool.box(0x55534f,0,-.12,-.89,.125,.16,.013)
    const shaft=tool.mesh(root,material,'Hoe')
    root.userData.pose=({action=0,crouch=0})=>{
      const beat=action*3%1,up=action>0&&action<1?smooth(beat,.04,.5)*(1-smooth(beat,.55,.7)):0
      const lean=-.46+.86*up,x=.07,y=-.25+.05*up-.03*crouch,z=-.2-.05*up
      shaft.position.set(x,y,z)
      shaft.rotation.x=lean
      for(const [side,hand,along] of [[1,right,.12],[-1,left,.45]]){
        hand.position.set(x+side*.012,y+along*sin(lean),z-along*cos(lean))
        hand.rotation.set(lean-.05,-side*.32,-side*.95)
        hand.userData.flex?.(.95)
      }
    }
  },
  // The near end of a door, one fist at each edge, arms straight.
  bear(root,material,left,right){
    const door=new Batch()
    door.box(wood,0,0,0,.6,.045,.06)
    for(const s of [-1,1]) door.box(wood,s*.275,-.012,-.42,.05,.04,.8)
    door.box(0x9d9078,0,-.022,-.42,.5,.01,.8)
    const end=door.mesh(root,material,'Door')
    root.userData.pose=({action=0,walk=0,pace=0,crouch=0})=>{
      const sway=.01*walk*sin(pace),lift=action>0&&action<1?.08*sin(PI*action):0
      end.position.set(sway*.6,-.4+lift+.02*crouch+.006*walk*cos(2*pace),-.47)
      end.rotation.set(-.03,0,sway*.8)
      for(const [s,hand] of [[-1,left],[1,right]]){
        hand.position.set(end.position.x+s*.285,end.position.y+.008+s*sway*.2,-.475)
        hand.rotation.set(-.2,-s*.2,-s*.5)
        hand.userData.flex?.(.93)
      }
    }
  },
  // Somebody small on his back. Her sleeves come round over his collar.
  carry(root,material,left,right){
    const arms=new Batch()
    for(const s of [-1,1]){
      arms.line(0xa8566a,[s*.3,-.24,-.1],[s*.075,-.3,-.35],.036,.03,10)
      arms.oval(0xd9a07c,s*.052,-.305,-.372,.022,.02,.026,10)
    }
    const hug=arms.mesh(root,material,'Sleeves')
    left.visible=right.visible=false
    root.userData.pose=({walk=0,pace=0,time=0})=>{
      hug.position.set(.004*sin(pace)*walk,-.008+.007*cos(2*pace)*walk+.002*sin(time*1.7),0)
    }
  },
  // The ring comes out, the arm goes back, and the whole of him behind it.
  // One picked up off the ground has no ring left and no time either.
  grenade(root,material,left,right){
    const egg=new THREE.Mesh(grenadeGeometry(),material)
    egg.position.set(-.02,-.008,-.036)
    egg.rotation.set(.25,.3,-.35)
    right.add(egg)
    const ring=new Batch()
    for(let i=0;i<12;i++){
      const a=i/12*2*PI,b=(i+1)/12*2*PI
      ring.line(0x8d8c82,[.034+.012*cos(a),-.03+.012*sin(a),-.07],[.034+.012*cos(b),-.03+.012*sin(b),-.07],.0016,.0016,5)
    }
    ring.line(0x8d8c82,[.034,-.018,-.07],[.034,.012,-.074],.0014,.0014,5)
    const pin=ring.mesh(left,material,'Ring')
    root.userData.pose=({arm,threw=9,time=0,walk=0,pace=0})=>{
      const age=arm?.age??9,free=arm?.back,loose=arm?.let??(threw<1?.3+threw:-1)
      const up=smooth(age,0,.14),out=free?1:smooth(age,.12,.3),bob=sin(pace)*walk
      const wind=loose<0?0:smooth(loose,0,.13)*(1-smooth(loose,.14,.24)),cast=loose<0?0:smooth(loose,.14,.31),down=arm?0:smooth(threw,.05,.34)
      const held=(free?smooth(age,.05,.25):smooth(age,.24,.46))*(1-cast)
      right.position.set(.045+.13*held-.1*cast+.08*wind,-.36+.22*up+.04*held+.12*wind+.04*cast-.45*down+.006*bob,-.42+.02*held+.24*wind-.22*cast)
      right.rotation.set(-.12+.28*held+.45*wind-.3*cast,.2+.3*cast,-.2-.18*held+.3*cast)
      right.userData.flex?.(1-.75*smooth(loose,.26,.34))
      egg.visible=!!arm
      // His other hand draws it out to the side and goes ahead for balance.
      left.visible=!free
      left.position.set(-.035-.16*out-.05*held,-.36+.2*up-.05*out-.12*smooth(age,.3,.55)-.5*down+.003*sin(time*2),-.41-.02*out)
      left.rotation.set(-.1,.25+.3*out,.35+.35*out)
      pin.visible=out>.05
    }
  },
  // Behind the machine gun. `grips` are the handles, seen from his eye.
  spade(root,material,left,right){
    const spades=Object.fromEntries(gunKinds.map(kind=>[kind,part('spades',kind)]))
    for(const mesh of Object.values(spades)){
      mesh.matrixAutoUpdate=false
      root.add(mesh)
    }
    root.userData.pose=({grips,gun,frame})=>{
      left.visible=right.visible=!!grips
      for(const [kind,mesh] of Object.entries(spades)) mesh.visible=!!grips && kind===gun.kind
      if(!grips) return
      spades[gun.kind].matrix.copy(frame)
      const shake=gun.recoil
      for(const [i,hand,side] of [[0,left,-1],[1,right,1]]){
        hand.position.copy(grips[i]).add(offset.set(side*.028,.028,.019+.006*shake))
        hand.rotation.set(-.08,-side*.12,-side*.25)
      }
      // While a strip goes in, his left hand is the one that sees to it.
      if(gun.feeding){
        const t=gun.feeding,go=smooth(t,0,.2)*(1-smooth(t,1.35,1.7)),at=feedAt(t)
        offset.set(at.x+(gun.kind==='type3'?.36:.12),at.y+.03,at.z+.05).applyMatrix4(frame)
        left.position.lerp(offset.add(reach.set(-.03,.004,.03)),go)
        left.rotation.z-=.7*go
      }
    }
  }
}
// Where on the board the cloth is: as near to the place as his arm goes.
export const wiped=(at,{x,d,yaw},t)=>{
  const near=Math.min(1,.95/Math.max(.1,Math.hypot(at.x-x,at.d-d))),across=.25*sin(t*4.6),away=.06*cos(t*9.2)
  return {x:x+(at.x-x)*near+across*cos(yaw)+away*sin(yaw),d:d+(at.d-d)*near-across*sin(yaw)+away*cos(yaw),y:(at.y??.86)-.01}
}
export const isWork=kind=>Object.hasOwn(works,kind)
export function workHands(kind){
  const {root,material}=rig(kind,true)
  // Wrist by wrist, for work that isn't done with two fists.
  const [l,r]={
    lay:['pinch','pinch'],eat:['open','pinch'],write:['open','pinch'],grind:['open','pinch'],wipe:['open','open'],through:['open','open'],twist:['open','open'],
    tie:['pinch','pinch'],bound:['grip','grip'],push:['open','open'],key:['grip','grip']
  }[kind]??['grip','grip']
  const left=handShape(root,material,-1,l),right=handShape(root,material,1,r)
  works[kind](root,material,left,right)
  root.userData.pose({})
  return root
}
