// A controller stands for the same keys, says so on the screen, and lets go of
// everything when the menu opens.
import assert from 'node:assert/strict'
const listeners={},pad={connected:true,mapping:'standard',id:'Xbox Wireless Controller (Vendor: 045e)',axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))}
globalThis.addEventListener=(type,on)=>{(listeners[type]??=[]).push(on)}
Object.defineProperty(globalThis,'navigator',{value:{getGamepads:()=>[pad]},configurable:true})
const root={querySelectorAll:()=>[],dataset:{}}
globalThis.document={getElementById:()=>root,activeElement:null}
const {Gamepad}=await import('../src/gamepad.js')
const id={a:0,b:1,x:2,y:3,lb:4,rb:5,lt:6,rt:7,view:8,menu:9,ls:10,rs:11,up:12,down:13,left:14,right:15}
const down=new Set(),hand={fire:false,aim:false}
const hands=new Gamepad({key:(code,on)=>on?down.add(code):down.delete(code),trigger:on=>{hand.fire=on},aim:on=>{hand.aim=on}})
const game={kind:'long',queue:[],fighting:true,people:[],p:{x:0,d:0,y:1.6,yaw:0,aim:0},field:{visible:()=>true}}
const read=(more={})=>hands.read(1/60,{game,playing:true,sensitivity:1,invert:false,busy:false,...more})
const press=(name,on=true)=>{pad.buttons[id[name]]={pressed:on,value:+on}}

assert.equal(hands.words('Hold E and step back'),'Hold E and step back','keys are named until a controller is used')
press('x');read()
assert(down.has('KeyR'),'with a gun and nothing to do, X loads it')
press('x',false);read()
assert(!down.has('KeyR'))
press('x');read({busy:true})
assert(down.has('KeyE') && !down.has('KeyR'),'with something to do, X does it')
press('x',false);read()
for(const [keys,pads] of [['Hold E and step back','Hold X and step back'],['Hold C to stay low','Hold B to stay low'],['Keep out of the lanterns · C to stay low · Shots bring everyone','Keep out of the lanterns · B to stay low · Shots bring everyone'],
  ['Space','A'],['Hold E','Hold X'],['Aim + Shift  ·  Slow time','Aim + Left stick  ·  Slow time'],['Exposed  ·  Right mouse to peek','Exposed  ·  LT to peek'],['F · Next line   Hold F · Skip exchange','LB · Next line   Hold LB · Skip exchange'],
  ['M   Map','View   Map'],['Get to Eun-ji before dark','Get to Eun-ji before dark'],['Meet at H.Q. at 5 E','Meet at H.Q. at 5 E']]) assert.equal(hands.words(keys),pads)

// He lies down and stays down, and running gets him up.
press('b');read();press('b',false);read()
assert(down.has('KeyC'))
pad.axes[1]=-1
press('ls');read();press('ls',false);read()
assert(!down.has('KeyC') && down.has('ShiftLeft') && hands.move.y>.95)
// Down again out of a run is a slide, and he is on his feet after it.
press('b');read();press('b',false)
for(let i=0;i<60;i++) read()
assert(!down.has('KeyC'),'a slide ends')
pad.axes[1]=0;read()
assert(!down.has('ShiftLeft'),'nobody runs with the stick at rest')

press('lt');press('rt');read()
assert(hand.aim && hand.fire)
press('ls');read()
assert(down.has('ShiftLeft'),'aiming, the stick holds his breath')
// The menu opens in the middle of all this.
hands.read(1/60,{playing:false})
assert(!hand.aim && !hand.fire && !down.size,'nothing is held in the menu')
for(const name of ['lt','rt','ls']) press(name,false)

// The stick is heavier across a man than across a wall, and never turns by itself.
read()
assert.deepEqual(read(),{x:0,y:0})
pad.axes[2]=.7
const free=read().x
game.people=[{side:-1,hp:1,x:0,d:20}]
const over=read().x
assert(over<free*.65 && over>free*.4)
game.people=[]
pad.axes[2]=0;pad.axes[3]=.7
assert(read().y>0 && read({invert:true}).y<0)
listeners.keydown[0]({isTrusted:true})
assert.equal(hands.words('Hold E'),'Hold E','a real key brings the names of the keys back')
console.log('A controller plays, reads and lets go ok')
