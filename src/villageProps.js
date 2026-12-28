import * as T from 'three'
import {restingRifle} from './cast.js'
import {builders,leaf,page,paper} from './props.js'
import {write} from './hangul.js'

// Things only the village has. Registered with the other props, so they can
// lie on the ground or be held like the rest.
const {PI,sin,cos}=Math
const at=(x=0,y=0,z=0,rx=0,ry=0,rz=0)=>new T.Matrix4().compose(new T.Vector3(x,y,z),
  new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new T.Vector3(1,1,1))
const wood=0x8a6443,dark=0x4e382a,pale=0xb58f61,straw=0xc6a56a,ink='#241d1a'
// The surveyor numbers his stakes. Strokes in a unit square, y down.
const numbers=[
  [[[.1,.08],[.9,.06]],[[.42,.08],[.32,.92]],[[.2,.46],[.76,.44],[.72,.92]],[[.04,.94],[.96,.92]]],
  [[[.46,.02],[.54,.2]],[[.06,.34],[.94,.3]],[[.36,.5],[.1,.94]],[[.62,.5],[.92,.92]]],
  [[[.06,.42],[.94,.32]],[[.42,.06],[.42,.86],[.9,.82],[.9,.66]]],
  [[[.4,.1],[.32,.5],[.04,.94]],[[.56,.08],[.7,.6],[.96,.92]]],
  [[[.4,.04],[.36,.5],[.06,.96]],[[.12,.34],[.7,.3],[.68,.84],[.94,.88],[.94,.7]]],
  [[[.06,.44],[.94,.42]],[[.5,.04],[.5,.96]]]
]
const jamo={
  ㅁ:[[[.16,.14],[.18,.88]],[[.16,.14],[.84,.12],[.82,.88],[.18,.88]]],
  ㅅ:[[[.52,.08],[.42,.5],[.08,.92]],[[.44,.46],[.94,.9]]],
  ㄴ:[[[.18,.08],[.18,.84],[.92,.8]]]
}
function strokes(ctx,lines,x,y,size,width){
  ctx.lineCap=ctx.lineJoin='round'
  ctx.lineWidth=width
  for(const line of lines){
    ctx.beginPath()
    for(const [i,[u,v]] of line.entries()) ctx[i?'lineTo':'moveTo'](x+u*size,y+v*size)
    ctx.stroke()
  }
}
// A mark on a wall or a board, with nothing behind it.
function mark(width,height,w,h,draw,color='#f1ead6'){
  const map=page(width,height,(ctx,...rest)=>{ctx.strokeStyle=color;draw(ctx,...rest)})
  const mesh=leaf(map,w,h,()=>0,1)
  mesh.geometry.rotateX(PI/2)
  Object.assign(mesh.material,{transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
  return mesh
}
const flat=(w,h,color,where)=>{
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h).applyMatrix4(where),new T.MeshStandardMaterial({color,roughness:.94,side:T.DoubleSide}))
  return mesh
}

// 태극기. marks says which sign stands in each corner, pole side first, and a
// dash where nothing has been painted yet. Whole and broken lines from outside in.
const lines={0:[1,1,1],1:[0,0,0],2:[0,1,0],3:[1,0,1]}
const flagMap=(marks,dirt)=>page(384,256,(ctx,w,h)=>{
  ctx.fillStyle='#ece4d0'
  ctx.fillRect(0,0,w,h)
  for(let i=0;i<260;i++){
    ctx.fillStyle=i%2?'#cbbf9f22':'#ffffff2c'
    ctx.fillRect(i*97%w,i*53%h,i%3?1:26,i%3?22:1)
  }
  const r=h/4,tilt=Math.atan2(2,3),x=w/2,y=h/2
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(tilt)
  ctx.fillStyle='#2b4a78'
  ctx.beginPath();ctx.arc(0,0,r,0,2*PI);ctx.fill()
  ctx.fillStyle='#a8342b'
  ctx.beginPath();ctx.arc(0,0,r,PI,2*PI);ctx.arc(r/2,0,r/2,0,PI,true);ctx.arc(-r/2,0,r/2,0,PI);ctx.fill()
  ctx.beginPath();ctx.arc(-r/2,0,r/2,0,2*PI);ctx.fill()
  ctx.fillStyle='#2b4a78'
  ctx.beginPath();ctx.arc(r/2,0,r/2,0,2*PI);ctx.fill()
  ctx.restore()
  ctx.fillStyle=ink
  for(const [i,mark] of [...marks].entries()) if(lines[mark]){
    const sx=i%2?1:-1,sy=i>1?1:-1
    ctx.save()
    ctx.translate(x+sx*r*1.62*1.5*.83,y+sy*r*1.62*.83)
    ctx.rotate(sx*sy*-1*(PI/2-tilt))
    for(const [j,whole] of lines[mark].entries()){
      const v=(j-1)*r*.27-r*.085,l=r*.98
      if(whole) ctx.fillRect(-l/2,v,l,r*.17)
      else for(const k of [-1,1]) ctx.fillRect(k<0?-l/2:l*.045,v,l*.455,r*.17)
    }
    ctx.restore()
  }
  if(dirt) for(let i=0;i<9;i++){
    ctx.fillStyle='#5b452d30'
    ctx.beginPath();ctx.ellipse(i*131%w,i*89%h,34+i*5,15+i*3,i,0,2*PI);ctx.fill()
  }
})

Object.assign(builders,{
  taegukgi(s,{marks='0231',crumpled=0,w=.79}){
    const lift=crumpled?(u,v)=>.012+.045*Math.max(0,sin(u*7+crumpled*2)*cos(v*5+crumpled))+.02*sin(v*11+u*6)**2:(u,v)=>.004+.004*sin(u*9)*sin(v*5)
    const cloth=leaf(flagMap(marks,!!crumpled),w,w*2/3,lift,20)
    if(crumpled) s.rod([-w/2,.02,-.5],[-w/2+.04,.02,.66],.012,0x916542,.002,5)
    return {extra:[cloth]}
  },
  // 패랭이. A bamboo hat, wherever it stopped rolling.
  gat(s){
    s.turned([[.19,.004],[.185,.012],[.1,.022],[.088,.03],[.082,.09],[.055,.118],[0,.124]],(x,y)=>sin(y*420)>.2?0xb99a63:0x9c7d4a,26)
    return {}
  },
  // Two pairs of crossed stakes, a ring of stones and what is left of the logs.
  spit(s){
    const bark=(x,y,z)=>sin(y*60+x*20)>.4?0x5b452f:0x6d5338
    for(const z of [-.84,.84]) for(const x of [-1,1]) s.rod([x*.3,0,z+x*.03],[x*-.09,1.12,z-x*.02],.026,bark,.021,8)
    for(let i=0;i<13;i++){
      const a=i/13*2*PI,r=.56+.03*sin(i*5)
      s.ball(.1+.02*sin(i*3),.07+.015*cos(i*7),.085,[0x77706a,0x655f5b,0x867d72][i%3],at(r*cos(a),.045,r*sin(a),0,-a))
    }
    for(let i=0;i<7;i++) s.rod([.1*cos(i*2.1),.07+.02*(i%3),.1*sin(i*2.1)],[.44*cos(i*2.1+.5),.05,.44*sin(i*2.1+.5)],.035,i%2?0x2b211c:0x4a3527,.028,8)
    s.ball(.4,.035,.4,(x,y,z)=>sin(x*37)*cos(z*31)>.5?0x8f8a84:0x57514c,at(0,.01,0))
    return {}
  },
  // Tied to a pole by its feet. The pole is the origin, so that it can be turned.
  pig(s){
    const done=(x,y,z)=>.8+.16*sin(x*19+z*11)+.1*sin(y*43+z*23),skin=0x7f4a28,char=0x43261a
    s.rod([0,0,-1.05],[0,.0,1.12],.024,0x7a5b3b,.022,9).rod([-.17,0,1.05],[.17,0,1.05],.016,0x7a5b3b)
    s.ball(.185,.19,.42,skin,at(0,-.05,.02),done).ball(.19,.195,.22,skin,at(0,-.04,.3),done).ball(.175,.185,.2,skin,at(0,-.05,-.28),done)
    s.ball(.13,.135,.17,skin,at(0,-.045,-.53),done).rod([0,-.07,-.64],[0,-.085,-.78],.066,skin,.052,14).ball(.054,.056,.014,char,at(0,-.086,-.785))
    for(const x of [-1,1]){
      s.ball(.02,.07,.05,char,at(x*.105,.075,-.5,.5,0,x*-.7))
      for(const [from,to] of [[-.3,-.6],[.3,.72]]) s.rod([x*.13,-.17,from],[x*.12,-.24,(from+to)/2],.055,skin,.036,10).rod([x*.12,-.24,(from+to)/2],[x*.03,-.035,to],.036,char,.023,8)
    }
    for(const z of [-.6,.72]) s.rope(Array.from({length:7},(_,i)=>[.045*cos(i),.045*sin(i),z-.02+.007*i]),.008,0x9a7a45)
    s.rope([[0,.02,.5],[.03,.05,.54],[.01,.075,.55],[-.015,.05,.56]],.009,skin)
    return {}
  },
  // Straw matting, bound along the ends.
  mat(s,{w=2.1,l=1.5}){
    s.box(w,.018,l,(x,y,z)=>Math.floor((z+4)*46)%2?0xb79a5f:0xc8ac72,0,.012,0)
    for(const x of [-1,1]) s.box(.05,.022,l,0x6f5a3a,x*(w/2-.02),.013,0)
    return {}
  },
  // 소반 with what there is on it: rice, greens, pork and a kettle of makgeolli.
  soban(s){
    s.turned([[0,.25],[.33,.25],[.35,.275],[.34,.28],[.325,.264],[0,.264]],(x,y,z)=>sin(x*70+4*sin(z*30))>.5?0x5d3522:0x6b3f29,12)
    for(let i=0;i<4;i++) s.rod([.24*cos(i*PI/2+.8),.25,.24*sin(i*PI/2+.8)],[.27*cos(i*PI/2+.8),0,.27*sin(i*PI/2+.8)],.017,0x56311f)
    const dish=(x,z,r,food,y=.036)=>{
      s.turned([[0,.268],[r*.6,.268],[r,.3],[r*.96,.302],[0,.278]],0xe6dfcb,20,at(x,0,z)).ball(r*.8,y,r*.8,food,at(x,.29,z),(a,b,c)=>.8+.24*Math.abs(sin(a*190)*cos(c*170)))
    }
    dish(-.12,.06,.085,0xf4ead3);dish(.13,.12,.08,0xf0e5cb);dish(.02,-.09,.1,0x9a5a34);dish(-.2,-.1,.06,0x5f7440);dish(.2,-.06,.06,0xa8452c)
    return {}
  },
  // 북. Hide on both sides and cord between them. It lies across the belly.
  buk(s){
    const wood=(x,y,z)=>sin(x*44)>.2?0x7c3a26:0x6b2f20
    s.turned([[0,-.145],[.185,-.145],[.198,-.12],[.205,0],[.198,.12],[.185,.145],[0,.145]],(x,y)=>Math.abs(y)>.125?0xe2d2ac:wood(x,y),30,at(0,0,0,0,0,PI/2))
    for(let i=0;i<14;i++){
      const a=i/14*2*PI,b=(i+.5)/14*2*PI
      s.rod([-.125,.203*cos(a),.203*sin(a)],[.125,.203*cos(b),.203*sin(b)],.005,0xcfb98a,.005,5)
    }
    return {}
  },
  // 꽹과리, held by its cord on the fingers. The face is towards the hand that strikes.
  gong(s){
    s.turned([[0,0],[.094,0],[.104,.006],[.106,.03],[.1,.03],[.097,.01],[0,.006]],(x,y)=>Math.hypot(x)<.05?0xd3a24a:0xb98436,30,at(0,0,0,0,0,PI/2))
    s.rope([[.02,.09,-.03],[.04,.13,0],[.02,.09,.03]],.004,0xb03a2c)
    return {grip:[.02,.1,0]}
  },
  mallet(s,{small}){
    s.rod([0,-.05,0],[0,small?.2:.3,0],.0095,pale,.0085,8)
    small?s.ball(.024,.016,.016,0x8a6443,at(0,.2,0)):s.ball(.017,.03,.017,pale,at(0,.3,0))
    return {tool:true}
  },
  // A door somebody has pulled open from inside. The room behind it is dark.
  doorway(s){
    s.box(1.02,1.66,.02,0x120d0a,0,.83,0)
    for(const k of [-1,1]) s.box(.07,1.74,.09,dark,k*.545,.85,.03)
    s.box(1.16,.08,.1,dark,0,1.72,.03)
    s.box(.045,1.62,.5,pale,.6,.83,.28,0,-.32)
    for(const y of [.45,.85,1.25]) s.box(.056,.03,.46,dark,.605,y,.28,0,-.32)
    return {}
  },
  // New pine, until he has rubbed the field into it.
  stake(s,{number=0,muddy}){
    const mud=[0x4a3b2c,0x5b4835,0x3f3227],grain=muddy?(x,y,z)=>mud[Math.floor(1.5+1.49*sin(x*70+y*23+z*51+number*2))]:
      (x,y,z)=>y>.4?0xc4a673:sin(x*90+y*7)>.5?0x8f6d45:0xa07c50
    s.box(.062,.86,.062,grain,0,.33,0)
    s.rod([0,-.1,0],[0,-.28,0],.03,pale,.004,4)
    const face=mark(64,64,.052,.052,ctx=>strokes(ctx,numbers[number],8,8,48,6),muddy?'#5e2a20':'#a3261c')
    face.position.set(0,.66,.0325)
    return {extra:[face]}
  },
  // As many of them as go under one arm.
  armful(s){
    for(const [i,[x,y,turn]] of [[0,0,.03],[.066,.014,-.045],[.03,.066,.07]].entries())
      s.box(.044,.044,.8,(u,v,z)=>z<-.3?0xb89a6a:sin(z*17+i)>.4?0x7d5f3c:0x8c6b45,x*.8,y*.8,-.08+i*.05,0,turn)
    return {grip:[.03,.03,0]}
  },
  // Three legs and a brass telescope.
  transit(s){
    for(let i=0;i<3;i++){
      const a=i*2*PI/3+.4
      s.rod([.05*cos(a),1.24,.05*sin(a)],[.46*cos(a),0,.46*sin(a)],.019,0x7c5a3a,.016,8)
    }
    s.turned([[0,1.23],[.075,1.23],[.078,1.26],[.05,1.275],[.05,1.33],[0,1.34]],0x2f2b27,20)
    s.box(.09,.1,.05,0x8d7337,0,1.385,0)
    s.rod([0,1.43,-.13],[0,1.445,.17],.021,0xa3853f,.017,14)
    return {}
  },
  // One sheet on a line between two houses, or on the ground with a boot in it.
  sheet(s,{w=3,down}){
    if(!down) s.rope([[-w/2-.25,2.16,0],[0,2.05,0],[w/2+.25,2.16,0]],.008,0x8d7c5e)
    const cloth=new T.PlaneGeometry(down?1.7:w-.2,down?1.3:1.16,36,16),{position}=cloth.attributes
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i)
      if(down) position.setXYZ(i,x+.1*sin(y*5),.03+.09*Math.max(0,sin(x*7+y*3)*cos(y*6-x*2))+.03*sin(x*17+y*13)**2,y*.8+.07*sin(x*6))
      else position.setXYZ(i,x,y+1.47-.1*(1-(2*x/w)**2),(.045*sin(x*6.1)+.02*sin(x*13+1))*(.35-y))
    }
    cloth.computeVertexNormals()
    const mesh=new T.Mesh(cloth,new T.MeshStandardMaterial({color:0xe7e1d0,roughness:.95,side:T.DoubleSide}))
    mesh.castShadow=mesh.receiveShadow=true
    return {extra:[mesh]}
  },
  hole(s){
    s.turned([[0,-.02],[.055,-.02],[.075,.012],[.12,.02],[.16,.002]],(x,y)=>y<0?0x1c1613:0x5d452f,18)
    return {}
  },
  // One of the three shapes Eun-ji calls a mouth, a man standing and a man sitting down.
  // On a wall, or as big as a threshing mat and drawn in lime on the grass.
  jamo(s,{text='ㅁ',big}){
    if(big){
      const lime=mark(512,512,3.1,3.1,ctx=>{
        for(let i=0;i<5;i++){
          ctx.globalAlpha=.42
          strokes(ctx,jamo[text],70+i*2.6*(i%2?1:-1),64+i*2,372,50-i*4)
        }
        ctx.globalCompositeOperation='destination-out'
        for(let i=0;i<900;i++){
          ctx.globalAlpha=.2+.5*((i*37%100)/100)
          ctx.fillRect(i*193%512,i*317%512,1+i%5,1+i%4)
        }
      },'#f4efe0')
      lime.geometry.rotateX(-PI/2)
      return {extra:[lime]}
    }
    return {extra:[mark(256,256,.46,.46,ctx=>{
      ctx.globalAlpha=.92
      strokes(ctx,jamo[text],34,30,188,17)
      ctx.globalAlpha=.35
      strokes(ctx,jamo[text],38,33,188,9)
    })]}
  },
  tally(s,{count=1}){
    return {extra:[mark(192,128,.24,.16,ctx=>{
      for(let i=0;i<count;i++) strokes(ctx,[[[.1,.05],[.02,.9]]],24+i*28,18,96,8)
    })]}
  },
  // 방패연: a hole in the middle and a mended corner.
  kite(s){
    const map=page(256,320,(ctx,w,h,rng)=>{
      paper(ctx,w,h,rng,'#e9dfc6')
      ctx.fillStyle='#a5382b'
      ctx.beginPath();ctx.arc(w/2,h*.2,34,0,7);ctx.fill()
      ctx.fillStyle='#2f4a68'
      ctx.fillRect(0,h*.82,w,h*.18)
      ctx.fillStyle='#cbb88f'
      ctx.fillRect(w-78,h-92,70,64)
      ctx.globalCompositeOperation='destination-out'
      ctx.beginPath();ctx.arc(w/2,h*.52,42,0,7);ctx.fill()
      ctx.globalCompositeOperation='source-over'
    })
    const sail=leaf(map,.5,.62,(u,v)=>.03*sin(u*PI))
    sail.material.transparent=true
    sail.material.alphaTest=.5
    for(const [a,b] of [[[-.25,.004,-.31],[.25,.004,.31]],[[.25,.004,-.31],[-.25,.004,.31]],[[0,.03,-.31],[0,.03,.31]],[[-.25,.006,-.31],[.25,.006,-.31]]]) s.rod(a,b,.004,0xc9a868,.004,5)
    return {extra:[sail]}
  },
  // Kang Tae-sik's best handwriting, on a post.
  notice(s,{torn}){
    s.rod([-.42,0,0],[-.42,1.72,0],.045,dark,.04,8).rod([.42,0,0],[.42,1.72,0],.045,dark,.04,8)
    s.box(1.06,.74,.035,(x,y,z)=>sin(y*60)>.7?0x6d4c31:0x7d5a3b,0,1.28,.01).box(1.24,.05,.2,0x3b3a3a,0,1.74,.02,.18)
    const map=page(448,320,(ctx,w,h,rng)=>{
      paper(ctx,w,h,rng,'#e6dbbf')
      ctx.strokeStyle=ink
      write(ctx,'경고',w-92,28,62,{rng,down:true,weight:.13})
      for(let c=0;c<4;c++) write(ctx,['장날에 모이는 자는','모두 잡아 가둔다','종이를 가진 자도','같은 죄로 다스린다'][c],w-162-c*62,26,33,{rng,down:true,weight:.085})
      ctx.strokeStyle='#a3261c'
      ctx.lineWidth=5
      ctx.strokeRect(20,h-84,58,58)
    })
    if(torn) return {extra:[flat(.07,.06,0xe6dbbf,at(-.36,1.55,.036,0,0,.4)),flat(.09,.05,0xe6dbbf,at(.35,1.56,.036,0,0,-.2))]}
    const sheet=leaf(map,.82,.585,(u,v)=>.002+.012*Math.max(0,v-.86)*7*(1-u))
    sheet.geometry.rotateX(PI/2)
    sheet.position.set(0,1.28,.034)
    return {extra:[sheet]}
  },
  // Sheets hung over the string to dry, printed side to the room.
  drying(s,{count=1}){
    const extra=[]
    for(let i=0;i<count;i++){
      const map=page(192,272,(ctx,w,h,rng)=>{
        paper(ctx,w,h,rng,'#e0d4b3')
        ctx.strokeStyle='#201a18'
        write(ctx,'독립선언서',w-50,18,28,{rng,down:true,weight:.15})
        for(let c=0;c<5;c++) write(ctx,'오등은 자에 아 조선의',w-78-c*22,24,15,{rng,down:true,weight:.1})
      })
      const sheet=leaf(map,.17,.24,(u,v)=>.006*sin(v*5+i))
      sheet.geometry.rotateX(PI/2)
      sheet.position.set(i*.34,-.13,0)
      sheet.rotation.y=.16*sin(i*2.1)
      extra.push(sheet)
      s.box(.012,.05,.016,pale,i*.34,-.005,0)
    }
    return {extra}
  },
  pile(s,{count=10}){
    for(let i=0;i<Math.ceil(count/4);i++) s.box(.18,.009,.25,i%2?0xe0d3b2:0xd4c49e,.004*(i%3),.005+i*.0095,.003*(i%2),0,.05*sin(i*3))
    return {grip:[0,.01,.11]}
  },
  bundle(s){
    s.box(.13,.045,.1,(x,y,z)=>Math.floor((y+1)*190)%2?0xe2d6b4:0xc9b78e,0,.024,0)
    s.box(.136,.049,.012,0x8a6a3f,0,.024,0).box(.012,.049,.106,0x8a6a3f,0,.024,0)
    return {grip:[0,.024,.05]}
  },
  // A dish of oil with a wick, on a stand.
  lamp(s){
    s.turned([[0,0],[.075,0],[.07,.016],[.016,.03],[.013,.2],[.05,.214],[.066,.24],[.058,.236],[.03,.222],[0,.222]],0x5a4633,22)
    s.turned([[0,.232],[.052,.232]],0x3a2a18,18)
    return {}
  },
  flame(){
    const g=new T.SphereGeometry(.015,10,8).applyMatrix4(new T.Matrix4().makeScale(1,2.2,1))
    const mesh=new T.Mesh(g,new T.MeshBasicMaterial({color:0xffd58a}))
    mesh.position.y=.27
    return {extra:[mesh],glow:[0,.27,0,.9]}
  },
  cover(s){
    s.box(.9,.02,1.5,(x,y,z)=>.8*sin(x*30)>.5?0x6b6455:0x79715f,0,0,0)
    for(const x of [-1,1]) s.box(.018,.52,1.46,0x6f6757,x*.45,-.26,0,0,0,x*.07)
    for(const z of [-1,1]) s.box(.88,.42,.018,0x726a59,0,-.21,z*.745,z*.06)
    return {}
  },
  // 짚신, side by side with the toes out.
  sandals(s,{small,single}){
    const k=small?.72:1
    for(const x of single?[0]:[-.062,.062]){
      s.ball(.042*k,.012*k,.12*k,(a,b,c)=>sin(c*420)>0?straw:0xa98a52,at(x*k,.012*k,0))
      s.rope([[x*k-.038*k,.02*k,.02*k],[x*k,.052*k,.07*k],[x*k+.038*k,.02*k,.02*k]],.0055*k,0xb08c55)
      s.rope([[x*k-.036*k,.02*k,-.06*k],[x*k,.05*k,-.1*k],[x*k+.036*k,.02*k,-.06*k]],.0055*k,0xb08c55)
    }
    return {}
  },
  parcel(s){
    s.ball(.1,.05,.085,(x,y,z)=>sin(x*300)*sin(z*300)>.4?0xc9bd9f:0xd9cfb4,at(0,.05,0))
    s.ball(.022,.02,.022,0xcfc4a8,at(0,.108,0))
    for(const k of [-1,1]) s.box(.075,.006,.03,0xd9cfb4,k*.05,.112,.004,0,k*.3,k*-.35)
    return {grip:[0,.05,.07]}
  },
  // A child of two wound in a cloth, head and all, as long as a forearm and a half.
  wrapped(s,{color=0x5f6d7c,edge=0xcfc3a4}){
    const form=[[-.345,.001],[-.338,.045],[-.322,.07],[-.29,.088],[-.23,.096],[-.16,.084],[-.1,.1],[-.02,.116],[.08,.112],[.2,.1],[.3,.086],[.38,.066],[.413,.034],[.42,.001]]
    const girth=z=>{
      const i=Math.max(1,form.findLastIndex(([at])=>at<z-1e-6)+1),[a,ra]=form[i-1],[b,rb]=form[i]
      return ra+(rb-ra)*(z-a)/(b-a)
    }
    const rows=60,cols=40,position=[],index=[]
    // Wound on the slant, so that every turn of the cloth lies over the last.
    // The columns of the mesh run with the hem.
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++){
      const z=-.345+.765*(j/rows),w=i/(cols-3),a=(w+z*3.1)*2*PI
      const pull=.003*sin(w*PI*7+z*9)+.0045*sin(a*2+z*17)*sin(a-z*8)
      const r=girth(z)*1.02+(.011*(1-w)+pull)*Math.min(1,girth(z)/.07)
      position.push(r*cos(a),r*(sin(a)<0?.86:.96)*sin(a)-.09*(z-.05)**2,z)
      if(i&&j){const n=position.length/3-1,q=n-cols-1;index.push(q-1,q,n-1,q,n,n-1)}
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(position,3))
    g.setIndex(index)
    g.computeVertexNormals()
    const across=i=>(index[i]%(cols+1))/cols
    s.add(g,(x,y,z,i)=>across(i)<.03||across(i)>.06&&across(i)<.09?edge:color,null,(x,y,z,i)=>.7+.3*Math.min(1,(1-across(i))*7)+.05*sin(z*40+x*30))
    // The end of it, tucked in under the last turn, and a corner that isn't.
    s.rope([[.03,.095,-.02],[.075,.07,.03],[.1,.02,.075]],.011,edge)
    return {}
  },
  // Three rifles nobody is holding, leaning on each other.
  piled(){
    const root=new T.Group()
    for(let i=0;i<3;i++){
      const a=i*2*PI/3,leg=new T.Group(),rifle=restingRifle()
      rifle.rotation.x=-.19
      leg.add(rifle)
      leg.position.set(.23*sin(a),0,.23*cos(a))
      leg.rotation.y=a
      root.add(leg)
    }
    return {extra:[root]}
  },
  // A padded quilt with somebody under it.
  quilt(s,{small,color=0x6f7f8c}){
    const w=small?.78:.96,l=small?1.22:1.6
    const g=new T.PlaneGeometry(w,l,18,26).rotateX(-PI/2),p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)/(w/2),v=p.getZ(i)/(l/2)
      // Flat over the body and down to the floor all round.
      const body=Math.max(0,1-Math.abs(u*1.12)**4)
      p.setY(i,.05+(small?.28:.42)*body*(Math.abs(v)<.93?1:.25)+.012*sin(u*9+v*4)+.009*cos(v*15))
    }
    g.computeVertexNormals()
    s.add(g,(x,y,z)=>Math.abs(z)>l*.42||Math.abs(x)>w*.42?0xe6dcc3:(Math.floor((x+2)*9)+Math.floor((z+2)*9))%2?color:new T.Color(color).multiplyScalar(.93).getHex())
    return {}
  },
  toolbox(s,{open}){
    s.box(.56,.02,.26,wood,0,.02,0)
    for(const z of [-1,1]) s.box(.56,.17,.018,(x,y)=>sin(y*70+x*4)>.6?0x5e4029:0x73512f,0,.1,z*.13)
    for(const x of [-1,1]) s.box(.018,.24,.26,dark,x*.28,.12,0)
    s.rod([-.28,.23,0],[.28,.23,0],.014,pale)
    for(let i=0;i<9;i++) s.rod([-.2+.05*i,.05,.06*sin(i*2)],[-.17+.05*i,.06,.06*sin(i*2)+.05],.004,0x55565a,.003,5)
    if(open) s.box(.2,.03,.15,0xe0d3b2,.05,.075,0,0,.1)
    return {}
  },
  // A shallow drawer divided into boxes, one for each letter.
  typecase(s,{count=0}){
    s.box(.62,.02,.42,dark,0,.01,0)
    for(const x of [-1,1]) s.box(.02,.07,.42,wood,x*.31,.04,0)
    for(const z of [-1,1]) s.box(.62,.07,.02,wood,0,.04,z*.21)
    for(const x of [-.155,0,.155]) s.box(.01,.05,.4,wood,x,.035,0)
    s.box(.6,.05,.01,wood,0,.035,0)
    for(let k=0;k<Math.min(8,count*2);k++) for(let i=0;i<14;i++){
      const u=(k%4-1.5)*.155+.06*sin(i*2.4),v=(k<4?-.1:.1)+.07*cos(i*3.7)
      s.box(.013,.03,.013,i%3?0x6c6f73:0x85888c,u,.036+.004*(i%3),v,0,i)
    }
    return {grip:[-.31,.05,0]}
  },
  ledger(s,{burnt}){
    s.box(.2,.03,.27,burnt?0x17130f:0x33465a,0,.016,0).box(.19,.022,.262,burnt?0x2a211a:0xd9cba4,.007,.016,0)
    s.box(.004,.034,.26,burnt?0x100d0b:0x8c3e30,-.1,.017,0)
    return {grip:[.09,.016,.05]}
  },
  // Tae-sik's place in the market: an inkstone, a brush and a clean page.
  writing(s,{spilled}){
    s.box(.72,.035,.46,(x,y,z)=>sin(z*60+x*3)>.6?0x5e4029:0x6e4c30,0,.68,0)
    for(const x of [-.31,.31]) for(const z of [-.18,.18]) s.box(.045,.67,.045,dark,x,.335,z)
    if(spilled){
      s.turned([[0,.0012],[.17,.001],[.19,0]],0x0d0c10,20,at(.05,.698,.02))
      s.box(.03,.0012,.2,0x0d0c10,.2,.6985,.16).box(.09,.026,.12,0x26262a,.2,.72,-.08,0,.4,1.4)
    }else s.box(.09,.026,.12,0x26262a,.24,.71,-.08).box(.06,.004,.05,0x0d0c10,.24,.7235,-.07)
    s.box(.19,.012,.27,0xe5dabd,-.08,.704,.01,0,.08)
    if(spilled) s.box(.15,.0135,.18,0x15131a,-.05,.7045,.04,0,.2)
    s.rod([.12,.71,-.12],[.17,.708,.07],.005,0x9c6b3e)
    return {}
  },
  // One measure, tied at the neck.
  salt(s,{spilled}){
    if(spilled){
      s.turned([[0,.035],[.07,.028],[.19,.009],[.3,.001]],(x,y,z)=>sin(x*700)*cos(z*640)>.5?0xffffff:0xe9e7e2,26)
      s.ball(.11,.03,.08,0xb9ab8a,at(.19,.03,.09,0,.6))
      return {}
    }
    s.ball(.085,.095,.075,(x,y,z)=>sin(x*330)*sin(y*330)>.3?0xb9ab8a:0xcabd9b,at(0,.09,0))
    s.rope([[-.03,.178,0],[0,.18,.03],[.03,.178,0],[0,.18,-.03],[-.03,.178,0]],.005,0x7a5a34)
    s.ball(.045,.03,.04,0xc4b693,at(0,.205,0))
    return {grip:[0,.18,.02]}
  }
})
