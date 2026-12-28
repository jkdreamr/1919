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

// A person moved by hand. walk() keeps feet honest by really covering ground.
async function company(game){
  const {person}=await import('/src/battle.js')
  const add=(role,x,d,yaw=0,props={})=>{
    const a={...person(role,at.x+x,at.d+d,props.side??1),yaw,scan:0,seed:4000+game.people.length*13,...props}
    game.people.push(a)
    return a
  }
  const walk=(a,dx,dd,dt)=>{
    a.x+=dx*dt
    a.d+=dd*dt
    a.walk=Math.hypot(dx,dd)
  }
  return {add,walk}
}
const one=(role,props,times,range=1.9,extra)=>({width:640,height:480,async setup({game}){
  const {add}=await company(game)
  const a=add(role,0,2,Math.PI,{side:0,...props})
  if(extra) extra(add,a)
  return {cameras:around(at.x,at.d+1.8,range,1.35,.62),times}
}})

Object.assign(scenes,{
  drag:{width:640,height:480,async setup({game}){
    const {add,walk}=await company(game)
    const wounded=add('scout',0,2,0,{hp:40,down:1,wound:1})
    const carrier=add('fighter',0,.65,0)
    Object.assign(carrier,{dragging:wounded})
    wounded.draggedBy=carrier
    return {
      tick(dt,t){
        const moving=t<2.6
        carrier.ducking=moving?.12:1
        carrier.duck=carrier.ducking*.96
        // Down the map and slowly off to one side, as a path would go.
        walk(carrier,moving?.3:0,moving?-1.12:0,dt)
        const gap=Math.hypot(wounded.x-carrier.x,wounded.d-carrier.d)
        if(gap>1.35){
          wounded.x+=(carrier.x-wounded.x)*(gap-1.35)/gap
          wounded.d+=(carrier.d-wounded.d)*(gap-1.35)/gap
        }
        wounded.yaw=Math.atan2(wounded.x-carrier.x,wounded.d-carrier.d)
        carrier.yaw=wounded.yaw+Math.PI
        const c=around((carrier.x+wounded.x)/2,(carrier.d+wounded.d)/2,2.1,1.35,.5)
        c.forEach((camera,i)=>this.cameras[i].splice(0,6,...camera))
      },
      cameras:around(at.x,at.d+1.3,2.1,1.35,.5),times:[1.9,2.25,2.5,4]
    }
  }},
  carry:{width:640,height:480,async setup({game}){
    const {add,walk}=await company(game)
    const wounded=add('scout',0,0,0,{hp:40,wound:1,duck:.12})
    const a=add('fighter',.5,-.06),b=add('mentor',-.5,-.06)
    wounded.carriedBy=[a,b]
    for(const [i,who] of [a,b].entries()) Object.assign(who,{carrying:wounded,carrySide:i?-1:1})
    return {
      tick(dt,t){
        for(const who of [wounded,a,b]) walk(who,0,t<2.6?1.98:0,dt)
        around(wounded.x,wounded.d,2.3,1.4,.9).forEach((camera,i)=>this.cameras[i].splice(0,6,...camera))
      },
      cameras:around(at.x,at.d,2.3,1.4,.9),times:[2.1,2.35,3.6]
    }
  }},
  haul:{width:960,height:540,async setup({game,field}){
    const {add}=await company(game)
    const {p}=game
    const wounded=add('scout',-.5,-.1,0,{hp:40,wound:1,duck:.12}),friend=add('fighter',-1.02,-.16)
    game.kind='long'
    return {held:true,
      tick(dt,t){
        const on=t>.5 && t<3
        if(on && !wounded.carriedBy) Object.assign(wounded,{carriedBy:[p,friend]}),Object.assign(friend,{carrying:wounded,carrySide:-1}),game.hauling=wounded
        if(!on && t>3) wounded.carriedBy=friend.carrying=game.hauling=null
        const speed=on?1.98:0
        Object.assign(p,{x:at.x,d:at.d+Math.max(0,Math.min(t,3)-.5)*1.98,y:1.57,yaw:0,pitch:-.12,aim:0,speed,walk:speed?.8:0,sprint:0})
        p.pace+=dt*speed*3.1
        for(const [who,x,d] of [[wounded,-.5,-.1],[friend,-1.02,-.16]]){
          who.x=p.x+x
          who.d=p.d+d
          who.walk=speed
        }
      },
      cameras:[[0,0,0,0,0,0]],times:[.45,.85,1.6,1.9,2.4,3.3]
    }
  }},
  tend:one('fighter',{pose:'tend',side:1},[1,1.6],2,(add,a)=>add('scout',.1,.55,Math.PI/2+.3,{hp:40,down:1,wound:1})),
  grieve:one('friend',{pose:'grieve'},[1.6,4],2,(add,a)=>add('lee',.55,1.3,Math.PI/2,{hp:0,down:1})),
  wave:one('fighter',{pose:'wave',side:1},[1.1,1.35]),
  // Every prop on the ground, in rows, as a chapter would leave them.
  props:{width:960,height:540,async setup({field}){
    const {propKinds}=await import('/src/props.js')
    const rows=[['chalk','rope','letter','handbill','packet','roster','slate'],['bowl','rice','jacket','basket','jar','desk','sack'],
      ['cauldron','kettle','post','knot','cord','hammer','axe']]
    field.props=rows.flatMap((row,j)=>row.map((kind,i)=>({kind,x:at.x+(i-3)*(j===2?.72:.42),d:at.d+1.1+j*.85,y:kind==='knot'?.3:0,yaw:Math.PI})))
    const {x,d}=at
    return {report:()=>propKinds,cameras:[[x-.75,d+.45,.62,x-.75,d+1.15,.05],[x+.75,d+.45,.62,x+.75,d+1.15,.05],[x-.7,d+1.2,.8,x-.7,d+2,.05],[x+.7,d+1.2,.8,x+.7,d+2,.05],[x,d+1.6,1.15,x,d+2.9,.3]],times:[.1]}
  }},
  // The same things held up in first person, one after the other.
  hold:{width:960,height:540,async setup({game}){
    const {p}=game
    const kinds=['jar','lantern','rice','rope','jacket','sack']
    game.kind=''
    return {held:true,
      tick(dt,t){
        game.held=kinds[Math.min(kinds.length-1,Math.floor(t))]
        Object.assign(p,{x:at.x,d:at.d,y:1.57,yaw:0,pitch:-.08,aim:0,speed:0,walk:0,sprint:0})
      },
      cameras:[[0,0,0,0,0,0]],times:kinds.map((_,i)=>i+.95)
    }
  }},
  // Nine people at work, close enough to compare.
  work:{width:960,height:540,async setup({game}){
    const {add,walk}=await company(game)
    const jobs=[['woman','cook'],['man','stir'],['mother','wash'],['mentor','write'],['man','hammer'],['friend','peel'],['fighter','warm'],['scout','sleep']]
    const people=jobs.map(([role,pose],i)=>add(role,(i%4-1.5)*1.9,2+Math.floor(i/4)*2.2,Math.PI+.35*((i%4)-1.5)*-.6,{side:0,pose}))
    const porter=add('man',-3.2,3,Math.PI/2,{side:0,pose:'carry'})
    const {x,d}=at
    return {tick(dt){walk(porter,1.1,0,dt)},people,
      cameras:[[x-1.9,d-.4,1.35,x-1.9,d+2,.6],[x+1.9,d-.4,1.35,x+1.9,d+2,.6],[x-1.9,d+1.9,1.4,x-1.9,d+4.2,.55],[x+1.9,d+1.9,1.4,x+1.9,d+4.2,.55],[x-4.6,d+1.4,1.3,x-1.2,d+2.3,.6]],
      times:[2.2,2.75]}
  }},
  // The mounted police standing, at a walk, at a trot and flat out. Needs --part=1.
  riders:{width:1280,height:720,async setup({game,view}){
    const {seatRider}=await import('/src/riders.js')
    const {add}=await company(game)
    const {x,d}=at
    const riders=[0,1.5,3.6,8.6].map((speed,i)=>({x:x+(i-1.5)*2.6,d:d+3,yaw:Math.PI*.5+(i%2?.5:-.35),speed,rolled:0,turn:0,man:add('enemy',(i-1.5)*2.6,3,0,{side:0,pose:'ride',seed:3+i,fixed:true})}))
    game.ops.riders=riders
    view.props.cavalry??=undefined
    return {people:riders.map(r=>r.man),cameras:[[x-2.6,d-1.4,1.5,x-2.6,d+3,1.2],[x+2.6,d-1.4,1.5,x+2.6,d+3,1.2],[x,d-3.5,1.6,x,d+3,1.1]],times:[1.1,1.2,1.3,1.4,1.5],
      tick(dt){for(const r of riders) r.rolled+=r.speed*dt,seatRider(r)}}
  }},
  // What people do with their hands when a rifle points at them.
  scared:{width:960,height:540,async setup({game}){
    const {add}=await company(game)
    const people=[['woman','palms'],['man','palms'],['child','palms'],['woman','yield']].map(([role,pose],i)=>add(role,(i-1.5)*1.15,2.8,Math.PI,{side:0,pose,afraid:true}))
    const {x,d}=at
    return {tick(){},people,cameras:[[x-.1,d-.3,1.5,x-.1,d+2.8,.9],[x+3.4,d+1.4,1.4,x,d+2.9,.9]],times:[1.6]}
  }},
  // The clerk among people he could be mistaken for, and Ok-bun with her press.
  names:{width:960,height:540,async setup({game}){
    const {add,walk}=await company(game)
    const clerk=add('man',0,2.6,Math.PI,{side:0,tag:'taesik',holding:'notebook'})
    const caller=add('man',1.5,2.8,Math.PI,{side:0,tag:'taesik',holding:'megaphone'})
    const girl=add('woman',-1.5,2.6,Math.PI-.4,{side:0,tag:'okbun',load:'press'})
    const back=add('woman',-2.9,3,.5,{side:0,tag:'okbun',load:'press'})
    add('woman',2.4,1.6,Math.PI,{side:0,key:'gran',seed:191,holding:'jar',still:{low:true}})
    add('enemy',2.9,3.4,Math.PI,{side:0})
    add('enemy',4.1,3.7,Math.PI,{side:0})
    const {x,d}=at
    return {tick(dt){walk(back,.8,0,dt)},people:[clerk,caller,girl,back],
      cameras:[[x+.2,d+.7,1.5,x+.2,d+2.7,1.3],[x-1.8,d+.3,1.45,x-1.8,d+2.8,.95],[x+1.2,d-.6,1.5,x+1.3,d+2.8,.8],[x+.6,d-17,1.6,x+.6,d+3,1]],times:[1.2,4.6]}
  }},
  // Three coats on sticks: from the enemy's side, from close by, and going down.
  coats:{width:960,height:540,async setup({game,view}){
    const {add}=await company(game)
    const people=[-1.7,0,1.7].map((x,i)=>add('ally',x,3,Math.PI+[.2,-.5,.45][i],{side:0,key:'coat'+i,dummy:true,fixed:true}))
    const {x,d}=at
    let shot=0
    return {people,cameras:[[x,d-.3,1.5,x,d+3,1],[x+3.1,d+1.4,1.45,x,d+3,.9],[x,d-22,1.6,x,d+3,1.1]],times:[.5,2.3,2.62,3.1,4],
      tick(dt,clock){
        if(clock>1.4 && clock<2 && clock>shot) shot=clock+.2,people.forEach(a=>view.effect('hit',a))
        if(clock>2.1) people.forEach(a=>{a.hp=0})
      }}
  }},
  bound:one('scout',{pose:'bound',side:1},[1.2,6.9])
})

// The bar for people: ten villagers seen from 5 and 15 m, and faces from 1.5 m.
const villagers=[['man',-2.6,1.2,2.6,{seed:204}],['woman',-1.7,2.6,3.5,{seed:311}],['man',-.6,.7,3,{seed:417}],['child',.1,1.7,2.7,{seed:15,small:true}],
  ['woman',.7,1.2,3.4,{seed:632}],['man',1.8,2.4,-2.6,{seed:745}],['mother',2.7,.9,-2.8],['father',3.4,2.2,-2.5],['friend',-3.7,2.4,2.4],['man',-.3,3.6,3.1,{seed:851,elder:true}]]
const soldiers=[['enemy',-2.4,1,2.8,{side:-1,seed:3}],['enemy',-1.2,1.4,3.2,{side:-1,seed:4}],['ally',.2,.8,3,{seed:12}],['lee',1.3,1.3,-2.9],['mentor',2.4,.9,-2.7],['general',-3.4,2,2.6,{side:-1}],['clerk',3.4,2,-2.5]]
const lineup=(cast,cameras,times=[1.4])=>({width:1280,height:720,async setup({game}){
  const {add}=await company(game)
  for(const [role,x,d,yaw,props] of cast) add(role,x,d,yaw,{side:0,hp:100,fixed:true,...props})
  return {cameras:cameras.map(([x,d,y,lx,ld,ly])=>[at.x+x,at.d+d,y,at.x+lx,at.d+ld,ly]),times}
}})
const portraits=(cast,dy=0)=>lineup(cast.map(([role,,,,props],i)=>[role,i*3-9,(i%2)*2,Math.PI-.25,props]),
  cast.map((_,i)=>[i*3-9.35,(i%2)*2-1.44,1.56+dy,i*3-9,(i%2)*2,1.46+dy]))
Object.assign(scenes,{
  crowd:lineup(villagers,[[0,-3.4,1.6,0,1.6,1],[-1.5,-13,1.6,0,1.6,1.1]]),
  troop:lineup(soldiers,[[0,-3.6,1.6,0,1.4,1],[1.5,-13,1.6,0,1.6,1.1]]),
  faces:portraits(villagers.slice(0,3).concat(villagers.slice(5,8))),
  // The six everybody has to be able to tell apart at a glance, with their own seeds.
  six:{width:1280,height:720,async setup({game}){
    const {add}=await company(game)
    const cast=[['sister',{}],['friend',{}],['clerk',{}],['lee',{}],['ally',{seed:13,key:'namil',name:'Nam-il'}],['woman',{seed:191,elder:true}]]
    const all=cast.map(([role,props],i)=>add(role,1.2+(i%3-1)*.62,i<3?0:4,Math.PI,{side:0,hp:100,fixed:true,...props}))
    const {x,d}=at,look=row=>[x+1.2,d+row-1.35,1.5,x+1.2,d+row,1.45]
    return {cameras:[look(0),look(4)],times:[1.4],tick(){for(const a of all) a.yaw=Math.PI}}
  }},
  warriors:portraits(soldiers),
  // Under the grain store: as he starts to count, and at the end of it.
  burden:lineup([['mentor',-1.7,1.5,Math.PI,{pose:'prop',activity:'bareheaded',unarmed:true,burden:0,seed:9}],['mentor',1.7,1.5,Math.PI,{pose:'prop',activity:'bareheaded',unarmed:true,burden:1,seed:9}]],
    [[-1.7,-.1,.45,-1.7,1.5,.72],[1.7,-.1,.45,1.7,1.5,.68],[3,.4,.9,1.7,1.45,.6]],[1.4,3.3]),
  // Everybody the market knows by name, from the front and then from the side,
  // at 1.2, 3 and 8 m. Best with --part=1, in plain daylight.
  row:{width:1280,height:720,async setup({game}){
    const {add}=await company(game)
    const cast=[['mother',{}],['woman',{seed:118,elder:true}],['woman',{seed:64}],['woman',{seed:191}],['woman',{seed:205,elder:true}],['sister',{}],
      ['woman',{seed:52,activity:'printer'}],['woman',{seed:311}],['man',{seed:417}],['father',{bare:true}],['friend',{}],['man',{seed:204}]]
    // Six with the light behind the camera and six against it.
    const all=cast.map(([role,props],i)=>add(role,1.2+(i%6-2.5)*.62,i<6?0:4,i<6?Math.PI:0,{side:0,hp:100,fixed:true,...props}))
    const {x,d}=at,look=(k,away,y,z)=>[k,k+4].map((_,i)=>{const row=i?d+4:d;return [x+1.2+k,row+(i?away:-away),y,x+1.2+k,row,z]})
    return {cameras:[...look(-.93,1.2,1.5,1.42),...look(.93,1.2,1.5,1.42),...look(0,3,1.55,1.3),...look(0,8,1.6,1.2)],times:[1.4,2.2],
      tick(dt,clock){all.forEach((a,i)=>{a.yaw=(i<6?Math.PI:0)+(clock<1.5?0:i%2?1.15:-1.15)})}}
  }},
  // What is tied round necks and heads, at 1.2 m from in front, the side and
  // behind. The last one has his cheek on the stock.
  tied:{width:1280,height:720,async setup({game}){
    const {add}=await company(game)
    const all=[['friend',{}],['ally',{seed:3}],['ally',{seed:12}],['ally',{seed:3,aim:1}]].map(([role,props],i)=>
      add(role,1.2+(i-1.5)*.95,0,Math.PI,{side:0,hp:100,fixed:true,...props}))
    const {x,d}=at,look=k=>[x+1.2+k,d-1.25,1.52,x+1.2+k,d,1.36]
    return {cameras:[look(-.95),look(.95)],times:[1.4,2.2,3],
      tick(dt,clock){for(const a of all) a.yaw=clock<1.5?Math.PI:clock<2.3?Math.PI/2:.25}}
  }},
  // One of each: man, woman, child, soldier, fighter at 1.2, 3 and 10 m.
  five:{width:1280,height:720,async setup({game}){
    const {add}=await company(game)
    const cast=[['man',{seed:417}],['woman',{seed:311}],['child',{seed:5015}],['enemy',{side:-1,seed:3}],['ally',{seed:12}]]
    cast.forEach(([role,props],i)=>add(role,(i-2)*.95,[.5,.1,-.25,.15,.6][i],Math.PI+(i-2)*.12-.12,{side:0,hp:100,fixed:true,...props}))
    const {x,d}=at
    const close=[[-1,.5,1.52],[0,.1,1.42],[1,-.25,.98],[2,.15,1.52],[3,.6,1.54]].map(([i,far,y])=>[x+(i-1)*.95-.3,d+far-1.16,y+.03,x+(i-1)*.95+.02,d+far,y-.05])
    return {cameras:[...close,[x,d-3,1.5,x,d+.4,.98],[x+.5,d-10,1.6,x,d,1]],times:[1.4]}
  }},
  // The ways a body moves, one of each, seen from the side they matter.
  motion:{width:1280,height:720,async setup({game}){
    const {add,walk}=await company(game)
    const {x,d}=at
    const walker=add('man',-4.4,3.2,Math.PI/2,{side:0,seed:204}),runner=add('ally',-6.6,4.9,Math.PI/2,{side:0,seed:12})
    const lady=add('woman',-3.4,1.9,Math.PI/2,{side:0,seed:311})
    add('ally',-2.6,.6,Math.PI*.8,{side:0,seed:33,duck:1,fixed:true})
    add('enemy',-1.2,.5,Math.PI*1.12,{side:-1,seed:3,aim:1,fixed:true})
    add('fighter',.1,.4,Math.PI,{side:0,wound:.8,hp:40,fixed:true})
    add('woman',1.3,.6,Math.PI,{side:0,fear:1,duck:.7,seed:632,fixed:true})
    add('man',2.5,.7,Math.PI*1.1,{side:0,fear:.9,seed:745,fixed:true})
    const shot=add('enemy',2.2,2.6,Math.PI,{side:-1,seed:4}),lying=add('ally',3.6,1.6,Math.PI*.7,{side:0,seed:50,hp:0,down:1})
    return {people:[shot,lying],cameras:[[x-1.4,d-2.3,1.5,x-1.4,d+1.5,.9],[x+2,d-1.9,1.5,x+2,d+1.2,.8]],times:[1.2,2.05,2.6],
      tick(dt,t){
        walk(walker,1.35,0,dt)
        walk(runner,3.9,0,dt)
        walk(lady,1.2,0,dt)
        if(t>1.6) shot.hp=0,shot.down=Math.min(1,shot.down+dt*1.25)
      }}
  }},
  // What the shooting does to people without a rifle.
  fright:{width:1280,height:720,async setup({game}){
    const {add,walk}=await company(game)
    const {x,d}=at
    const scare=(a,arrived)=>Object.assign(a,{afraid:true,duck:arrived?1:.4,fright:{spot:{x:a.x,d:a.d},arrived,eyes:[],at:0,look:1e9,last:0}})
    const runs=[['man',417,-2.4],['woman',311,-1.1],['child',5015,.2]].map(([role,seed,s])=>scare(add(role,s,3.4,Math.PI*.9,{side:0,seed}),false))
    for(const [role,seed,s,far] of [['man',5231,-2.2,2],['woman',5342,-.8,2.2],['child',5051,-.6,1.4],['man',5453,.7,2.1],['woman',5564,2,2],['child',5067,3,2.1]])
      scare(add(role,s,far-1.2,role==='child'?0:Math.PI,{side:0,seed}),true)
    return {people:runs,cameras:[[x,d-3,1.6,x,d+1,.6],[x-1,d-1.4,1.2,x-1,d+.8,.5],[x+1.4,d-1.2,1.2,x+1.4,d+.8,.5]],times:[1.2,3.4],
      tick(dt){runs.forEach((a,i)=>walk(a,-.4,-[3.6,3.2,3.4][i]*.35,dt))}}
  }},
  // Shot two, eight and twenty seconds ago.
  pools:{width:1280,height:720,async setup({game,view}){
    const {add}=await company(game)
    const {x,d}=at
    const laid=[['enemy',3,-1.9,-1,2],['man',5231,0,0,8],['ally',12,1.9,0,20]].map(([role,seed,s,side,age])=>({a:add(role,s,1.2,Math.PI*.8,{side,seed,hp:0,down:1,marked:true}),age}))
    let shed
    const round=v=>+v.toFixed(2)
    return {report:()=>view.marks.map(m=>({x:round(m.x-x),d:round(m.d-d),age:round(m.age),waits:!!m.fallen,down:laid.map(({a})=>view.actors.get(a)?.down)})),
      people:[],cameras:[[x-1.2,d-.3,1.6,x-1,d+2,.1],[x+1.2,d-.3,1.6,x+1,d+2,.1],[x,d+2.2,2.6,x,d+2.5,0]],times:[2.5],
      tick(){
        if(shed) return
        shed=true
        for(const {a,age} of laid){
          view.stain(a,1.18,undefined,a,true)
          view.marks.at(-1).age=age
        }
      }}
  }},
  // The same people drawn close and from afar, side by side, and in a crowd
  // at the distances where the lighter body takes over.
  distance:{width:1280,height:720,async setup({game,view}){
    const {add,walk}=await company(game)
    const {x,d}=at
    const cast=[['man',417],['woman',311],['child',5015],['enemy',3],['ally',12],['mother',1],['clerk',2]]
    const make=view.makeModel.bind(view)
    view.makeModel=(a,distant)=>make(a,a.far??distant)
    cast.forEach(([role,seed],i)=>{
      add(role,(i-3)*1.1-.26,1.2,Math.PI,{side:role==='enemy'?-1:0,seed,hp:100,fixed:true,far:false})
      add(role,(i-3)*1.1+.26,1.2,Math.PI,{side:role==='enemy'?-1:0,seed:seed+(role==='woman'||role==='man'||role==='child'?9000:0),hp:100,fixed:true,far:true})
    })
    const walkers=[]
    for(let i=0;i<30;i++) walkers.push(add(i%3?'man':'woman',(i%6-2.5)*1.3+.4*Math.sin(i*7),9+Math.floor(i/6)*4+Math.cos(i*5),Math.PI,{side:0,seed:7000+i*31}))
    return {people:walkers,cameras:[[x-1.6,d-1.4,1.5,x-1.6,d+1.2,1.05],[x+1.8,d-1.4,1.5,x+1.8,d+1.2,1.05],[x,d+2.6,1.6,x,d+14,1]],times:[1.3,2.2],
      tick(dt){walkers.forEach((a,i)=>{if(i%2) walk(a,0,-1.2,dt)})}}
  }}
})

// Standing about, walking off, and what a face makes of a line.
const street=[['man',204],['woman',311],['man',417],['woman',632],['man',745],['father',1],['friend',2],['man',6120],['woman',7344]]
Object.assign(scenes,{
  idlers:{width:1280,height:720,async setup({game}){
    const {add}=await company(game)
    const {x,d}=at
    street.forEach(([role,seed],i)=>add(role,(i-4)*.92,.4*(i%2),Math.PI+.5*Math.sin(i*7),{side:0,hp:100,fixed:true,seed}))
    return {cameras:[-1.1,1.1,3].map(k=>[x+k,d-1.75,1.5,x+k,d+.3,1.06]),times:[12,26,41]}
  }},
  strollers:{width:1280,height:720,async setup({game}){
    const {add,walk}=await company(game)
    const {x,d}=at
    const all=street.slice(0,6).map(([role,seed],i)=>add(role,-5.2+i*1.35,1.2+(i%2)*.9,Math.PI/2,{side:0,hp:100,seed}))
    return {people:all,cameras:[[x,d-2.4,1.35,x,d+1.4,.86]],times:[1.5,1.7,1.9,2.1,2.3,2.5,2.7,2.9],
      tick(dt){all.forEach((a,i)=>walk(a,[1.25,1.05,1.4,.9,1.15,.8][i],0,dt))
        const c=all.reduce((n,a)=>n+a.x,0)/all.length;this.cameras[0].splice(0,6,c,d-3,1.35,c,d+1.4,.86)}}
  }},
  // Sets off, stops, is spoken to from behind and turns round.
  turnabout:{width:960,height:540,async setup({game}){
    const {add,walk}=await company(game)
    const {x,d}=at,a=add('man',-1.6,1,Math.PI/2,{side:0,hp:100,seed:417}),b=add('woman',-1.2,2.1,Math.PI/2,{side:0,hp:100,seed:311})
    return {people:[a,b],cameras:[[x-.3,d-2.5,1.4,x-.3,d+1.4,.88]],times:[.4,.55,.7,.85,1,1.2,1.4,1.7,2,2.15,2.3,2.45,2.6,2.8,3,3.3],
      tick(dt,t){for(const [k,p] of [a,b].entries()){const on=t>.4+.1*k && t<1.6+.1*k;walk(p,on?1.25:0,0,dt);if(t>2.1) p.yaw=-Math.PI*.6}}}
  }},
  moods:{width:1280,height:720,async setup({game}){
    const {add}=await company(game)
    const {x,d}=at,lines=['Seong-ho||Put the kettle on.','Seong-ho||…Man-su is dead.','Officer||Halt! Who printed this?','Dong-wook||Hide! They’re coming!','Dong-wook||We made it. Thank you.','Mother||Did you eat?']
    const cast=[['man',417],['woman',311],['mentor',5],['lee',6],['enemy',3],['mother',7]]
    const all=cast.map(([role,seed],i)=>add(role,(i-2.5)*.72,.2,Math.PI,{side:0,hp:100,fixed:true,seed}))
    return {cameras:[[x-.75,d-1.35,1.5,x-.75,d+.2,1.43],[x+.75,d-1.35,1.5,x+.75,d+.2,1.43]],times:lines.map((_,i)=>2+i*2.5),
      tick(dt,t){
        const line=lines[Math.min(lines.length-1,Math.floor(Math.max(0,t-.01)/2.5))]
        game.queue=[line];game.playerTalking=false;game.speaker=null
        // Everybody says it, for comparison.
        for(const a of all) a.says=line
      }}
  }}
})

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
