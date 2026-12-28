// A controller plays with the same keys as everybody else: every button stands
// for one of them. Only the sticks and what is written on the screen are its own.
import {bearing,clamp,distance} from './field.js'

const dead=.16
// Browsers number the buttons of every standard controller the same way.
const at={a:0,b:1,x:2,y:3,lb:4,rb:5,lt:6,rt:7,view:8,menu:9,ls:10,rs:11,up:12,down:13,left:14,right:15}
const xbox={a:'A',b:'B',x:'X',y:'Y',lb:'LB',rb:'RB',lt:'LT',rt:'RT',view:'View',menu:'Menu',ls:'Left stick',rs:'Right stick',up:'▲',down:'▼',left:'◀',right:'▶'}
const sony={...xbox,a:'✕',b:'○',x:'□',y:'△',lb:'L1',rb:'R1',lt:'L2',rt:'R2',view:'Share',menu:'Options'}
// The key on the screen, and the button that does the same.
const button={E:'x',F:'lb',G:'rb',C:'b',Q:'y',R:'x',V:'up',H:'down',Z:'left',X:'right',B:'lb',M:'view',Space:'a',Shift:'ls','Left mouse':'rt','Right mouse':'lt'}
const keys='(Left mouse|Right mouse|Space|Shift|[EFGCQRVHZXBM])'
const spoken=new RegExp('(^|\\b(?:[Hh]old|[Pp]ress|[Tt]ap|[Rr]elease|or)\\s|[·+]\\s+)'+keys+'(?=$|\\s+(?:to|and|at|again|beside|for|in|Map)\\b|\\s+[·+]|[,.])','g')

export class Gamepad{
  constructor({key,trigger,aim}){
    Object.assign(this,{key,trigger,aim,active:false,held:{},move:{x:0,y:0},low:false,running:false})
    // Whoever touches the mouse again gets the names of the keys back.
    for(const type of ['mousedown','keydown']) addEventListener(type,e=>{if(e.isTrusted) this.active=false},true)
  }
  get pad(){
    const pads=navigator.getGamepads?.()??[]
    return [...pads].find(pad=>pad?.connected && pad.mapping==='standard') ?? [...pads].find(pad=>pad?.connected)
  }
  // What the screen says to a hand that has no keys.
  words(text){
    if(!this.active || !text) return text
    const names=this.sony?sony:xbox
    return text.replace(spoken,(all,before,key)=>before+names[button[key]])
      .replace('[1]',names.left).replace('[2]',names.right).replace('D  →',names.right).replace('S  ↓',names.down)
  }
  get controls(){
    const n=this.sony?sony:xbox
    return [['Move','Left stick'],['Look','Right stick'],['Interact, hold to tie or help',n.x],['Next line / hold to skip',n.lb],['Sprint','Press '+n.ls],['Crouch, slide while sprinting',n.b],['Jump or vault',n.a],
      ['Aim',n.lt],['Fire',n.rt],['Hold breath, or slow time in Front Lines',n.lt+' + press '+n.ls],['Reload',n.x],['Throw a grenade, hold to aim it',n.rb],['Strike up close','Press '+n.rs],['Switch',n.y],
      ['Send squad ahead',n.up],['Call squad to hold here',n.down],['Request covering fire',n.left],['Signal, or direct squad fire',n.right],['Send a rifleman to flank',n.lb+' in a fight'],['District map',n.view],['Pause',n.menu]]
  }
  // Everything let go of, when the menu opens or the battery dies.
  release(){
    for(const code of Object.values(this.held)) if(code) this.key(code,false)
    if(this.firing) this.trigger(false)
    if(this.aiming) this.aim(false)
    Object.assign(this,{held:{},firing:false,aiming:false,low:false,running:false,move:{x:0,y:0}})
  }
  // One frame. Returns how far to turn, in radians, or nothing without a controller.
  read(dt,{game,playing,sensitivity,invert,busy}){
    const {pad}=this
    if(!pad) return void (this.was && (this.release(),this.was=null))
    const was=this.was??[],now=pad.buttons.map(b=>b.pressed || b.value>.4)
    this.was=now
    this.sony=/054c|dualsense|dualshock|playstation/i.test(pad.id) || /^wireless controller/i.test(pad.id)
    const stick=(x,y)=>{
      const r=Math.hypot(x,y)
      return r<dead?{x:0,y:0,r:0}:{x:x/r,y:y/r,r:Math.min(1,(r-dead)/(.95-dead))}
    }
    const [lx=0,ly=0,rx=0,ry=0]=pad.axes,left=stick(lx,ly),right=stick(rx,ry)
    if(left.r || right.r || now.some(Boolean)) this.active=true
    const pressed=id=>now[at[id]] && !was[at[id]],let_go=id=>!now[at[id]] && was[at[id]]
    if(!playing){
      this.release()
      this.menu(dt,left,pressed)
      return
    }
    this.move={x:left.x*left.r,y:-left.y*left.r}
    const hold=(id,code)=>{
      if(pressed(id)) this.key(this.held[id]=code,true)
      if(let_go(id) && this.held[id]) this.key(this.held[id],false),this.held[id]=null
    }
    const chalk=!!game.lesson,supper=!!game.choosing,armed=['long','short'].includes(game.kind)
    hold('a','Space')
    // The same hand picks things up and loads the gun, whichever there is to do.
    hold('x',busy || !armed || game.manning?'KeyE':'KeyR')
    hold('y','KeyQ')
    hold('rb','KeyG')
    hold('lb',game.queue.length || game.complete || !game.fighting?'KeyF':'KeyB')
    hold('rs','KeyF')
    hold('up','KeyV')
    hold('down',chalk?'KeyS':'KeyH')
    hold('left',supper?'Digit1':'KeyZ')
    hold('right',supper?'Digit2':chalk?'KeyD':'KeyX')
    hold('view','KeyM')
    if(pressed('menu')) this.key('Escape',true)
    // Down stays down until he gets up or runs.
    if(pressed('b')){
      this.low=!this.low
      this.key('KeyC',this.low)
      if(this.running) this.slid=.7
    }
    if(this.slid>0 && (this.slid-=dt)<=0 && this.low) this.low=false,this.key('KeyC',false)
    if(this.low && (pressed('a') || pressed('ls'))) this.low=false,this.key('KeyC',false)
    // Run is one push of the stick. Aiming, the same push holds his breath.
    if(this.aiming){
      if(this.running) this.running=false,this.key('ShiftLeft',false)
      hold('ls','ShiftLeft')
    }else{
      if(this.held.ls) this.key(this.held.ls,false),this.held.ls=null
      if(pressed('ls') && left.r>.5) this.running=true,this.key('ShiftLeft',true)
      if(this.running && (left.r<.45 || -left.y<.2)) this.running=false,this.key('ShiftLeft',false)
    }
    const aiming=now[at.lt],firing=now[at.rt]
    if(aiming!==!!this.aiming) this.aim(this.aiming=aiming)
    if(firing!==!!this.firing) this.trigger(this.firing=firing)
    // Slow near the middle, quick at the edge, and quicker still if it is kept there.
    this.full=right.r>.96?Math.min(1,(this.full??0)+dt*2.4):0
    const {p}=game,curve=right.r**2.1
    let turn=(2.7+1.5*this.full*(1-p.aim))*(1-.56*p.aim)*sensitivity
    if(armed && right.r) turn*=this.drag(game)
    return {x:right.x*curve*turn*dt+this.follow(game,left.r+right.r,armed,dt),y:right.y*curve*turn*.68*dt*(invert?-1:1)}
  }
  // The man nearest to the middle of the screen, if he is close to it.
  near(game){
    const {p}=game
    let best=null,least=.075
    for(const a of game.people??game.enemies??[]){
      if(!(a.side<0) || !a.hp || a.hidden || a.calm && !p.aim) continue
      const range=distance(a,p)
      if(range<1 || range>75) continue
      const off=Math.abs(Math.atan2(Math.sin(bearing(p,a)-p.yaw),Math.cos(bearing(p,a)-p.yaw)))
      if(off<Math.max(least,.6/range) && off<(best?.off??9) && game.field.visible(p,a,p.y,1.3)) best={a,off,range}
    }
    return best
  }
  // A thumb is a poor thing to aim with. The stick is heavier across a man.
  drag(game){return this.near(game)?.55:1}
  // And while he moves, half of his movement is followed.
  follow(game,effort,armed,dt){
    const near=armed && effort>.1 && game.p.aim>.5?this.near(game):null
    const at=near && bearing(game.p,near.a),last=this.last
    this.last=near && {a:near.a,at}
    if(!near || last?.a!==near.a) return 0
    return clamp(Math.atan2(Math.sin(at-last.at),Math.cos(at-last.at))*.5,-.6*dt,.6*dt)
  }
  // Up and down through whatever can be pressed, and left and right on a slider.
  menu(dt,left,pressed){
    const root=document.getElementById('menu'),all=[...root.querySelectorAll('button,select,input,a')].filter(node=>node.offsetParent)
    if(!all.length) return
    // There is always something chosen.
    if(this.active && !all.includes(document.activeElement)) all[0].focus({focusVisible:true})
    const push=left.r>.6?Math.abs(left.y)>Math.abs(left.x)?left.y>0?'down':'up':left.x>0?'right':'left':null
    this.rest=push && push===this.pushed?(this.rest??0)-dt:.38
    const moved=pressed('down')?'down':pressed('up')?'up':pressed('left')?'left':pressed('right')?'right':
      push && (push!==this.pushed || this.rest<=0)?push:null
    if(this.rest<=0) this.rest=.13
    this.pushed=push
    const here=all.indexOf(document.activeElement),node=all[here]
    const change=node?.dataset.setting && ['left','right'].includes(moved)
    if(change){
      const step=moved==='right'?1:-1
      if(node.type==='checkbox') node.checked=!node.checked
      else if(node.type==='range') step>0?node.stepUp():node.stepDown()
      else node.selectedIndex=clamp(node.selectedIndex+step,0,node.options.length-1)
      node.dispatchEvent(new Event('input',{bubbles:true}))
    }else if(moved){
      const next=all[here<0?0:clamp(here+(['down','right'].includes(moved)?1:-1),0,all.length-1)]
      next.focus({focusVisible:true})
      next.scrollIntoView({block:'nearest'})
    }
    if(pressed('a')) node?.click()
    if(pressed('b') || pressed('menu')) this.key('Escape',true)
    if(pressed('view') && root.dataset.screen==='map') this.key('KeyM',true),this.key('KeyM',false)
  }
  // Felt in the hands: how hard, how sharp, how long.
  shake(strong,weak,time){
    if(!this.active) return
    this.pad?.vibrationActuator?.playEffect?.('dual-rumble',{duration:time*1000,strongMagnitude:clamp(strong,0,1),weakMagnitude:clamp(weak,0,1)})?.catch?.(()=>{})
  }
}
