// Scenes for pose.mjs. Each one runs in the page with the live view, moves
// its people and objects by hand, and lists the moments worth looking at.
// setup() returns {tick(dt), cameras, times}. A camera is [x,d,y,lookX,lookD,lookY].

// Moved to the clearest stretch of the loaded map before a scene is set up.
const at={x:0,d:0}
const around=(x,d,range,height=1.5,look=.8)=>[
  [x+range,d,height,x,d,look],
  [x,d-range,height,x,d,look],
  [x-range*.72,d+range*.72,height,x,d,look]
]

export const scenes={
  things:{width:960,height:540,async setup({game,field}){
    const {place,change}=await import('/src/objects.js')
    const put=spec=>place(field,{id:'pose-'+spec.id,...spec,x:at.x+spec.x,d:at.d+spec.d})
    const cart=put({id:'cart',kind:'cart',x:-.6,d:3,w:2.6,l:1.3})
    const gate=put({id:'gate',kind:'gate',x:3.4,d:4,w:2.2,l:.2})
    const fence=put({id:'fence',kind:'fence',x:-4.3,d:3.6,w:3.5,l:.12,h:1.6})
    put({id:'yard',kind:'wall',look:'yard',x:-4,d:6.6,w:4,l:.34,h:1.45})
    const stone=put({id:'stone',kind:'wall',x:3.6,d:.9,w:3,l:.5,h:1.05})
    const jar=put({id:'jar',kind:'jar',x:1.5,d:1.1,w:.6,l:.6})
    put({id:'jar2',kind:'jar',x:-2.3,d:.9,w:.6,l:.6})
    const lamp=put({id:'lamp',kind:'lantern',x:1.6,d:3.6,y:1.7})
    const block=put({id:'block',kind:'barricade',x:0,d:7,w:4,l:.9})
    const shooter={x:at.x,d:at.d-6,y:1.57}
    const hit=(thing,x,y,n=1,i=0)=>{
      for(;n--;){
        game.clock+=.001
        const block=thing.blocks[i]
        game.sceneryHit({x:at.x+x,d:block.start,y},{surface:block.surface,block,direction:{x:0,y:0,d:1}},shooter)
        window.__1919.view.objects.sync(game.clock,game.p)
      }
    }
    const events=[
      [.1,()=>{for(let i=0;i<8;i++) hit(cart,-1.5+.23*i,.45+.1*(i%4));hit(fence,-3.8,.9,1,4);hit(gate,3.1,1.2);hit(stone,3,.7)}],
      [.3,()=>{change(game,gate,'open');hit(fence,-3.8,.9,1,4);hit(jar,1.5,.5);hit(lamp,1.6,1.7)}],
      [1.6,()=>{hit(cart,-.4,.7,8);hit(block,.2,.9,3);hit(fence,-4.6,.8,2,2);hit(fence,-4.1,.8,2,3)}]
    ]
    let t=0
    return {
      tick(dt){t+=dt;while(events[0]?.[0]<t) events.shift()[1]()},
      cameras:[[at.x-.9,at.d-.2,1.6,at.x-.7,at.d+3,.6],[at.x+2.6,at.d+1.2,1.6,at.x+2.9,at.d+4,.9],
        [at.x-3.2,at.d+.6,1.5,at.x-4.3,at.d+3.6,.7],[at.x+1.2,at.d-1.6,1.6,at.x+2.6,at.d+1,.6],
        [at.x-5,at.d+4,1.8,at.x-3,at.d+6.6,.8]],
      times:[.14,.36,3]
    }
  }},
  // Everything as a checkpoint restores it, before a single frame is drawn.
  wrecks:{width:960,height:540,async setup({game,field}){
    const {place,restoreThings}=await import('/src/objects.js')
    const kinds=[['cart',2.6,1.3],['gate',2.4,.2],['fence',3,.12],['barricade',3.4,.9],['jar',.6,.6],['lantern',.3,.3]]
    const saved={}
    kinds.forEach(([kind,w,l],i)=>{
      const thing=place(field,{id:'pose-'+kind,kind,x:at.x+[-3.2,3,-3.4,3,-.6,.6][i],d:at.d+[1,1,4.4,4.6,1,1][i],w,l,h:kind==='fence'?1.6:undefined})
      saved[thing.id]={state:thing.parts?'whole':'broken',hp:0,scars:5,parts:thing.parts?.map((_,i)=>i%3)}
    })
    place(field,{id:'pose-shut',kind:'gate',x:at.x,d:at.d+4.8,w:1.7,l:.2,state:'closed',hinge:1})
    place(field,{id:'pose-side',kind:'cart',x:at.x+.2,d:at.d+8,w:1.3,l:2.6})
    restoreThings(field,saved)
    const {x,d}=at
    return {
      cameras:[[x-3,d-2.4,1.6,x-3.1,d+1,.3],[x+3,d-2.4,1.6,x+3,d+1.4,.8],[x,d-1.4,1.6,x,d+2,.6],
        [x+3.2,d+2,1.6,x+3,d+4.6,.2],[x+.1,d+2.2,1.6,x+.1,d+5,1],[x-3.5,d+7.4,1.6,x-3.3,d+4.4,.6],[x+2.8,d+6.2,1.6,x+.2,d+8,.6]],
      times:[.04]
    }
  }}
}

export async function stage(name,{game,view}){
  const {field,p}=game
  let best=Infinity
  for(let x=-14;x<=14;x+=2) for(let d=4;d<=90;d+=2){
    const crowd=field.blocks.filter(b=>b.right>x-6.5 && b.left<x+6.5 && b.end>d-6 && b.start<d+9).length+Math.abs(x)*.06
    if(crowd<best){
      best=crowd
      Object.assign(at,{x,d})
    }
  }
  for(const {obj,shade} of view.actors.values()) obj.visible=shade.visible=false
  view.actors.clear()
  for(const list of ['people','locals','family']) if(game[list]?.length) game[list].length=0
  for(const node of document.body.querySelectorAll('*')) if(!node.querySelector('canvas') && node.tagName!=='CANVAS') node.style.opacity=0
  // Gait and falls need every frame, but only the last one has to be drawn.
  const {lighting}=view,draw=lighting.render
  const show=await scenes[name].setup({game,field,view,at,around})
  const queue=show.times.flatMap(time=>show.cameras.map((camera,i)=>({time,camera,i})))
  let clock=0,time=1000
  function look([x,d,y,lx,ld,ly]){
    const range=Math.hypot(lx-x,ld-d)
    Object.assign(p,{x,d,y,yaw:Math.atan2(lx-x,ld-d),pitch:Math.atan2(ly-y,range),aim:0,sprint:0,walk:0,lean:0,crouch:0,kick:0})
  }
  function render(camera,dt){
    if(!show.held) look(camera)
    view.render(game,time,dt,!show.held)
  }
  return {
    shots:queue.length,report:show.report,
    shot(i){
      const {time:until,camera,i:side}=queue[i]
      while(clock<until-1e-6){
        const dt=Math.min(1/30,until-clock)
        clock+=dt
        time+=dt
        game.clock+=dt
        show.tick?.(dt,clock)
        lighting.render=()=>{}
        render(camera,dt)
      }
      lighting.render=draw
      render(camera,0)
      return until.toFixed(2)+'s-'+'abcdef'[side]
    }
  }
}
