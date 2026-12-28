import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {distance,random} from './field.js'
import {OxArt} from './oxcart.js'
import {Cavalry} from './horse.js'
import {page,propMesh} from './props.js'

// Draws the things an operation can open, break or push. The state comes from
// objects.js every frame, so a door on screen can't disagree with the one the
// guards walk through. Only things placed with a `look` are drawn here.
const oak=0x73513a,dark=0x4a3224,pale=0x9a7650,iron=0x454442,black=0x2b2b2b,brass=0xbe9252
const colour=new T.Color(),matrix=new T.Matrix4(),spin=new T.Euler(),turn=new T.Quaternion(),place=new T.Vector3(),size=new T.Vector3(1,1,1)

// parts: [x,y,d,w,h,l,color,yaw,pitch,roll] boxes in metres, or a geometry.
export function build(parts){
  const list=parts.map(([x,y,d,w,h,l,color,yaw=0,pitch=0,roll=0,round=0])=>{
    const g=round?new T.CylinderGeometry(w/2,w/2,h,round).toNonIndexed():new T.BoxGeometry(w,h,l).toNonIndexed()
    g.applyMatrix4(matrix.compose(place.set(x,y,-d),turn.setFromEuler(spin.set(pitch,-yaw,roll)),size))
    const count=g.attributes.position.count,tint=new Float32Array(count*3)
    colour.set(color)
    for(let i=0;i<count;i++) tint.set([colour.r,colour.g,colour.b],i*3)
    g.setAttribute('color',new T.BufferAttribute(tint,3))
    return g
  })
  return mergeGeometries(list)
}

// A barred panel, hinged on its south edge. Matches cellFront().
function cellPanel(){
  const parts=[]
  for(const u of [-.397,-.174,.174,.397]) parts.push([0,1.57,u,.045,3.1,.045,iron])
  for(const u of [-.559,.559]) parts.push([0,1.57,u,.06,3.1,.06,black])
  for(const y of [.307,1.087,2.266,2.56]) parts.push([0,y,0,.075,.097,1.16,black])
  parts.push([0,1.101,.42,.12,.27,.3,iron],[-.066,1.08,.42,.02,.09,.09,brass],[-.05,2.266,0,.03,.17,.34,0x8d8872])
  return parts.map(p=>[p[0],p[1],p[2]+.59,...p.slice(3)])
}
function leaf(w,h=2.05,tone=oak){
  const parts=[],n=Math.max(4,Math.round(w/.21))
  for(let i=0;i<n;i++){
    colour.set(tone).offsetHSL(0,0,((i*7)%5-2)*.018)
    parts.push([(i+.5)*w/n,h/2,0,w/n-.012,h-.03,.055,colour.getHex()])
  }
  for(const y of [.26,h*.53,h-.24]) parts.push([w/2,y,-.045,w-.05,.12,.045,dark])
  for(const y of [.26,h-.24]) parts.push([w*.24,y,-.078,w*.46,.055,.016,black])
  parts.push([w-.17,1.03,-.08,.11,.2,.04,iron],[w-.17,1.03,.05,.09,.16,.05,iron])
  return parts
}
function grate(w,h){
  const parts=[]
  for(let u=.08;u<w;u+=.16) parts.push([u,h/2,0,.04,h,.04,iron])
  for(const y of [.05,h/2,h-.05]) parts.push([w/2,y,0,w,.07,.06,black])
  return parts
}

// One leaf in the same paper and lattice as the windows beside it.
function screen(paper,w,h=2.06){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),paper,1)
  mesh.setMatrixAt(0,matrix.makeScale(w,h,.045).setPosition(w/2,h/2+.03,0))
  mesh.setColorAt(0,colour.set(0xe9d9b6))
  return mesh
}

const looks={
  cell:{parts:cellPanel,swing:1.86},
  door:{parts:t=>leaf(Math.max(t.w,t.l)),swing:1.75},
  double:{parts:t=>leaf(Math.max(t.w,t.l)/2,2.9,0x5f4431),swing:1.5,pair:true},
  // A paper door that slides behind the panel beside it. `ajar` is how much of
  // the way somebody has pushed it who doesn't come in.
  paper:{swing:0,slides:true},
  grate:{parts:t=>grate(Math.max(t.w,t.l),2),swing:0,aside:true}
}

// Small things that belong to a moment. They stop nothing and are never saved,
// because the scene that needs them puts them down again.
const clayware=0x6b5a49,brown=0x5a4130
const vessel=(x,y,d,r,h,color,fill)=>[
  [x,y+h*.42,d,r*1.5,h*.85,0,color,0,0,0,14],[x,y+h*.8,d,r*2,h*.4,0,color,0,0,0,14],
  ...(fill?[[x,y+h*.99,d,r*1.78,h*.12,0,fill,0,0,0,14]]:[[x,y+h*.985,d,r*1.72,.006,0,0x3a2d24,0,0,0,14]])]
// The same turned and glazed bowl as in anybody's hands, full or not.
const table={bowl:{empty:true},rice:{kind:'bowl',rice:true}}
const small={
  gourd:()=>vessel(0,0,0,.11,.09,0xb8924f,0x8fa3a6),
  tub:()=>[[0,.17,0,.74,.34,0,oak,0,0,0,18],[0,.3,0,.77,.035,0,black,0,0,0,18],[0,.337,0,.68,.01,0,0x7b8a8d,0,0,0,18]],
  sack:()=>[[0,.24,0,.46,.46,.34,0xa9946c,.2],[0,.5,0,.2,.1,.18,0x9a855f,.2],[0,.47,0,.23,.03,.21,0x6e5b3c,.2]],
  slack:()=>[[0,.07,0,.5,.13,.4,0xa9946c,.4],[.12,.13,.02,.26,.07,.2,0x9a855f,.8]],
  book:()=>[[-.075,.012,0,.15,.02,.23,0xe9dfc4,0,0,.05],[.075,.012,0,.15,.02,.23,0xe4d9bb,0,0,-.05],[0,.003,0,.32,.008,.25,0x33465a]],
  paper:()=>[[0,.006,0,.2,.006,.28,0xe9dfc4,.2]],
  board:()=>[[0,1.18,0,1.5,.84,.05,0x26302b],[0,1.62,0,1.6,.07,.08,oak],[0,.74,0,1.6,.07,.1,oak],
    [-.72,.62,-.1,.07,1.24,.07,dark,0,.12],[.72,.62,-.1,.07,1.24,.07,dark,0,.12]],
  table:()=>[[0,.27,0,.74,.045,.52,0x6d3b27],[-.31,.13,.2,.05,.26,.05,0x55301f],[.31,.13,.2,.05,.26,.05,0x55301f],
    [-.31,.13,-.2,.05,.26,.05,0x55301f],[.31,.13,-.2,.05,.26,.05,0x55301f]],
  stool:()=>[[0,.2,0,.36,.4,0,0x7a5a3c,0,0,0,9],[0,.402,0,.33,.008,0,0xb28a5a,0,0,0,9]],
  stick:()=>[[0,.03,0,.035,1.35,0,brown,0,Math.PI/2,0,7]],
  bedroll:()=>[[0,.11,0,.22,1.05,0,0x7c7a68,0,0,Math.PI/2,12],[-.3,.11,0,.235,.05,0,brown,0,0,Math.PI/2,12],[.3,.11,0,.235,.05,0,brown,0,0,Math.PI/2,12]],
  // Two turns, and one toward the person who has to open it.
  knot:()=>[[0,0,0,.13,.035,.13,0xc2a878],[0,.045,0,.13,.035,.13,0xb79c6b],[.02,.02,.08,.05,.1,.05,0xccb385,.5],[.1,-.05,.09,.03,.2,.03,0xc2a878,0,0,.6]],
  light:()=>[],
  // A beam between two posts, and a jar on a rope that hangs from it. The jar
  // turns about the knot, so its origin is up there.
  beam:()=>[[-1.5,1.24,0,.12,2.5,0,brown,0,.03,.02,8],[1.5,1.24,0,.12,2.5,0,dark,0,-.03,-.03,8],[0,2.42,0,.11,3.5,0,brown,0,0,Math.PI/2,8]],
  hung:()=>[[0,-.46,0,.036,.92,0,0x8d7548,0,0,0,6],[0,-.95,0,.3,.05,0,0x8d7548,0,0,0,12],...vessel(0,-1.46,0,.24,.52,0x5e3f2c)],
  spike:()=>[[0,0,.015,.024,.15,0,0x2c2724,0,Math.PI/2,0,6],[0,0,.095,.05,.014,0,0x4b423b,0,Math.PI/2,0,9]],
  // Where it was, and what the rain washed out of it.
  rust:()=>[[0,0,0,.055,.055,.004,0x15110f,0,0,.6],[.004,-.13,0,.022,.24,.003,0x5b3222],[-.012,-.09,0,.012,.15,.003,0x6e4029]],
  rope:()=>[[0,-.46,0,.036,.92,0,0x8d7548,0,0,0,6],[0,-.95,0,.3,.05,0,0x8d7548,0,0,0,12]],
  // Things that stand about in a street until somebody needs them on the ground.
  crates:()=>[[0,.24,0,.86,.46,.62,oak,.06],[0,.24,.316,.88,.08,.02,brown,.06],[0,.24,-.316,.88,.08,.02,brown,.06],[.03,.69,.02,.78,.42,.56,0x7d5f3f,-.1],[.03,.69,.31,.8,.07,.02,brown,-.1],[.03,.69,-.27,.8,.07,.02,brown,-.1],
    [-.05,1.09,0,.66,.38,.52,0x8a6a46,.18],[-.05,1.09,.27,.68,.07,.02,brown,.18],...vessel(.02,1.28,0,.2,.3,0xa98553,0xb6863d)],
  strewn:()=>[[-.5,.22,.1,.86,.44,.6,oak,.7,.1,.12],[.52,.2,-.35,.76,.4,.56,0x7d5f3f,-.5,0,.5],[.3,.17,.62,.64,.34,.5,0x8a6a46,1.2,.3,0],[-.2,.02,.9,.8,.03,.12,brown,.4],[-.9,.02,-.5,.7,.03,.1,brown,-.8],
    ...[[-.1,.5],[.15,1.1],[.8,.25],[-.75,.75],[-.4,-.65],[1.05,-.75],[.05,-.9],[-1.2,.1]].map(([x,z],i)=>[x,.06,z,.12,.11,0,i%3?0xb6863d:0x9c7432,i,0,0,9])],
  barrow:()=>[[0,.62,0,.92,.06,1.5,oak],[-.46,.78,0,.05,.3,1.5,brown],[.46,.78,0,.05,.3,1.5,brown],[0,.78,-.74,.92,.3,.05,brown],[-.36,.6,1.2,.06,.06,1.1,dark],[.36,.6,1.2,.06,.06,1.1,dark],
    ...[-1,1].flatMap(u=>[[u*.56,.42,-.1,.84,.07,0,brown,0,0,Math.PI/2,20],[u*.56,.42,-.1,.68,.075,0,dark,0,0,Math.PI/2,20],[u*.57,.42,-.1,.16,.12,0,iron,0,0,Math.PI/2,10]]),[0,.42,-.1,.05,1.1,0,iron,0,0,Math.PI/2,8],
    [-.16,.8,-.25,.46,.3,.6,0xa9946c,.2],[.2,.82,.3,.44,.3,.56,0x9a855f,-.3]],
  // A hired cart loaded with straw, and room under it for two.
  wain:()=>[[0,.88,0,1.7,.09,3,oak],[-.82,1.1,0,.07,.36,3,brown],[.82,1.1,0,.07,.36,3,brown],[-.4,.86,2.3,.09,.09,1.9,dark],[.4,.86,2.3,.09,.09,1.9,dark],[.4,.42,3.05,.07,.86,.07,dark],[-.4,.42,3.05,.07,.86,.07,dark],
    ...[-1,1].flatMap(u=>[[u*1.02,.66,-.2,1.32,.09,0,brown,0,0,Math.PI/2,26],[u*1.02,.66,-.2,1.14,.1,0,0x2d2620,0,0,Math.PI/2,26],
      ...[0,1,2,3].map(i=>[u*1.03,.66,-.2,.06,1.2,.07,oak,0,i*Math.PI/4]),[u*1.05,.66,-.2,.24,.16,0,iron,0,0,Math.PI/2,12]]),[0,.66,-.2,.08,2,0,iron,0,0,Math.PI/2,8]],
  quilts:()=>[],
  timber:()=>[[0,0,0,5.6,.2,.2,0x8b6a48],[-2.805,0,0,.012,.17,.17,0xc9a878],[2.805,0,0,.012,.17,.17,0xc9a878],[0,.101,0,5.5,.006,.12,0x7a5a3c]],
  // Two posts, a bed, a screw and a bar to pull. As heavy as it looks.
  press:()=>[[0,.09,0,.5,.12,.62,black],[-.22,.44,0,.055,.62,.07,iron],[.22,.44,0,.055,.62,.07,iron],[0,.74,0,.52,.09,.1,black],[0,.56,0,.05,.32,.05,iron,0,0,0,10],
    [0,.36,0,.4,.05,.46,iron],[0,.18,0,.4,.06,.5,brass],[.02,.62,-.2,.03,.03,.46,oak],[.02,.62,-.45,.05,.05,.09,dark],[0,.215,0,.34,.02,.42,0x26262a]],
  mat:()=>[[0,.012,0,2.5,.024,2.1,0xa88a5c],[0,.028,-.98,2.5,.012,.09,0x5c4632],[0,.028,.98,2.5,.012,.09,0x5c4632]],
  rifles:()=>[-.22,.02,.25].flatMap((d,i)=>[[-.12,.62,d,.045,1.24,.05,brown,.1*i,0,.2],[-.2,1.02,d,.022,.62,.022,iron,.1*i,0,.2],[-.02,.16,d,.05,.34,.12,0x6b4830,.1*i,0,.2]]),
  shoe:()=>[[0,.045,0,.095,.07,.25,0xa98d5b],[0,.07,-.05,.085,.05,.12,0x3c3024]],
  heap:()=>[],
  // The crust of a winter road has gone in, and there is black water under it.
  // It lies along the road, and the plates of ice stand up round the edge of it.
  hole:()=>[[0,.008,0,1.9,.016,0,0x4d5860,0,0,0,11],[0,.008,1,1.6,.014,0,0x4d5860,0,0,0,9],[.05,.008,-1,1.5,.014,0,0x4d5860,0,0,0,9],
    [.06,.017,0,1.55,.012,0,0x151d23,0,0,0,11],[0,.017,.95,1.2,.012,0,0x151d23,0,0,0,9],[.08,.017,-.95,1.1,.012,0,0x151d23,0,0,0,9],
    [-.86,.17,.3,.07,.46,.8,0xc6dbe4,.1,0,.55],[.9,.15,-.5,.07,.42,.7,0xbfd5df,-.15,0,-.6],[.86,.13,.7,.07,.36,.55,0xd0e1e8,.25,0,-.5],[-.8,.13,-.85,.07,.36,.6,0xc2d8e1,-.3,0,.6],
    [.1,.16,1.72,.8,.42,.07,0xcadde5,.1,.55],[-.1,.14,-1.62,.7,.36,.07,0xc3d8e1,-.12,-.5]],
  lid:()=>[[0,.012,0,.72,.024,0,0x6a4a31,0,0,0,18],[0,.03,0,.6,.02,0,0x7d5a3c,0,0,0,18],[0,.065,0,.2,.05,.05,0x55382a]],
  // Firewood stacked end on, with the night's snow along the top of it.
  logs:()=>[0,1,2,3].flatMap(row=>Array.from({length:11-row%2},(_,i)=>{
    const r=.088+.014*Math.sin(i*2.7+row*1.9)
    return [.05*Math.sin(i*5.1+row),.09+row*.158,(i-(10-row%2)/2)*.19,r*2,.46+.06*Math.sin(i*3.3+row),0,i*7%3?0x6b5540:0x7d6549,0,0,Math.PI/2,8]
  })).concat([[-.02,.67,-.42,.4,.06,1.1,0xd5dfe8,.03,.03],[.03,.665,.5,.36,.05,.86,0xcbd7e2,-.04,-.03]]),
  // One stroke of chalk, a metre of it. `long` says how much has been drawn.
  chalk:()=>[[0,0,0,1,.021,.003,0xe4e2d8]]
}

// Marks trodden into snow: [picture,x,d,width,length,yaw]. The pictures are in
// one sheet, and each fades out at its edge, so nothing lies on top of the snow.
const pressed=['straw','boot','drag','body']
const feet=(kind,w,l,list)=>list.map(([x,d,yaw=0])=>[kind,x,d,w,l,yaw])
const trails={
  runner:()=>feet('straw',.115,.27,[-2.1,-.7,.7,2.1].map((d,i)=>[i%2?.12:-.12,d,i%2?.1:-.1])),
  hobble:()=>[-1.5,-.5,.5,1.5].flatMap((d,i)=>[['straw',.1,d,.115,.27,.12],['drag',-.16,d+.3,.1,.74,.05*i]]),
  boots:()=>[-.95,-.32,.34,.97].flatMap((x,k)=>feet('boot',.13,.33,[-1.6,-.5,.6,1.7].map((d,i)=>[x+(i%2?.12:-.12),d+.23*k,i%2?.09:-.09]))),
  fall:()=>[['body',0,0,.78,1.5,.5],['drag',.42,.4,.22,.5,1.1],...feet('straw',.115,.27,[[-.56,-.86,.2],[-.36,-.62,.1]])]
}
// Half outlines, from the toe to the heel: [how far along, half width].
const outline={
  straw:[[[-1,0],[-.95,.5],[-.7,.86],[-.35,.95],[0,.74],[.35,.66],[.7,.7],[.93,.45],[1,0]]],
  boot:[[[-1,0],[-.95,.52],[-.68,.92],[-.3,.98],[.05,.72],[.26,.62],[.3,0]],[[.42,0],[.44,.66],[.7,.76],[.93,.54],[1,0]]],
  drag:[[[-1,0],[-.8,.5],[-.3,.72],[.4,.8],[.85,.6],[1,0]]],
  body:[[[-1,0],[-.93,.36],[-.74,.42],[-.6,.8],[-.3,.94],[.1,.72],[.4,.8],[.75,.6],[.96,.38],[1,0]]]
}
const cell=[128,256]
function snowPrints(){
  const [w,h]=cell
  return page(w*pressed.length,h,(ctx,_,__,rng)=>{
    ctx.lineJoin='round'
    for(const [i,kind] of pressed.entries()) for(const half of outline[kind]){
      const rough=kind==='body'||kind==='drag'?.1:.03
      const row=half.map(([y,x])=>[x*(1+rough*(rng()*2-1)),y]),other=half.map(([y,x])=>[-x*(1+rough*(rng()*2-1)),y]).reverse()
      const trace=k=>{
        const points=[...row,...other].map(([x,y])=>[w*(i+.5)+x*w*.34*k,h/2+y*h*.39*(.12*k+.88)])
        ctx.beginPath()
        for(const [n,p] of points.entries()){
          const q=points[(n+1)%points.length],mid=[(p[0]+q[0])/2,(p[1]+q[1])/2]
          n?ctx.quadraticCurveTo(...p,...mid):ctx.moveTo(...mid)
        }
        ctx.closePath()
      }
      // Snow pushed up round the edge catches the light.
      for(let k=9;k;k--){
        trace(1.08)
        ctx.strokeStyle='#f4f9ff14'
        ctx.lineWidth=k*2.6
        ctx.stroke()
      }
      // Inside it is packed, lower, and in its own shade.
      ctx.save()
      ctx.globalCompositeOperation='destination-out'
      trace(1)
      ctx.fill()
      ctx.restore()
      for(let k=0;k<9;k++){
        trace(1.04-.055*k)
        ctx.fillStyle='#6d86a417'
        ctx.fill()
      }
      ctx.save()
      trace(1)
      ctx.clip()
      for(let k=7;k;k--){
        ctx.strokeStyle='#4c638214'
        ctx.lineWidth=k*3
        ctx.save()
        ctx.translate(3,4)
        trace(1)
        ctx.stroke()
        ctx.restore()
      }
      ctx.restore()
    }
  })
}
// Rice straw thrown in a corner: a low dome that nothing holds in shape, with
// loose stalks lying over it and hanging out of the foot.
function strawHeap(){
  const rng=random(271),pieces=[]
  const g=new T.SphereGeometry(1,34,13,0,Math.PI*2,0,Math.PI/2),at=g.attributes.position,{uv}=g.attributes
  const lump=(x,z)=>1+.09*Math.sin(x*4.1+z*2.3+.7)+.06*Math.sin(z*7.7-x*3.1)+.035*Math.sin(x*15+z*13)
  const skin=(x,y,z)=>[x*1.02*lump(x,z),1.12*Math.pow(y,1.12)*lump(z+y,x)-.02,z*.94*lump(z,x)]
  for(let i=0;i<at.count;i++) at.setXYZ(i,...skin(at.getX(i),at.getY(i),at.getZ(i))),uv.setXY(i,uv.getX(i)*6,uv.getY(i)*2.2)
  g.computeVertexNormals()
  const tones=new Float32Array(at.count*3)
  for(let i=0;i<at.count;i++) colour.setHex(0xffffff).multiplyScalar(.62+.38*Math.min(1,at.getY(i)*1.5)).toArray(tones,i*3)
  g.setAttribute('color',new T.BufferAttribute(tones,3))
  pieces.push(g.toNonIndexed())
  for(let i=0;i<330;i++){
    const around=rng()*Math.PI*2,low=i%3===0,up=low?.04+.1*rng():.12+.86*rng(),out=Math.sqrt(1-up*up)
    const [x,y,z]=skin(out*Math.cos(around),up,out*Math.sin(around)),long=.22+.34*rng()
    const stalk=new T.BoxGeometry(.011,long,.004)
    for(let k=0;k<stalk.attributes.uv.count;k++) stalk.attributes.uv.setXY(k,.1+.8*rng(),.5)
    const tint=colour.setHex(low||i%4?0xffeec4:0xd9b877).multiplyScalar(.8+.45*rng()),paint=new Float32Array(stalk.attributes.position.count*3)
    for(let k=0;k<paint.length;k+=3) tint.toArray(paint,k)
    stalk.setAttribute('color',new T.BufferAttribute(paint,3))
    // Down the slope, more or less, the way it slid.
    stalk.rotateX(-(low?1.35:.35+.75*up)+.5*(rng()-.5)).rotateZ(1.5*(rng()-.5)).rotateY(Math.PI/2-around+.9*(rng()-.5))
    pieces.push(stalk.translate(x*1.015,y+.012,z*1.015).toNonIndexed())
  }
  return mergeGeometries(pieces)
}
// Three quilts over a rope between two poles, heavy in the middle.
function quiltLine(){
  const pieces=[],tint=new T.Color(),sag=x=>1.86-.1*(1-(x/2.4)**2)
  const paint=(g,tone)=>{
    const {position:at,uv}=g.attributes,tones=new Float32Array(at.count*3)
    for(let i=0;i<at.count;i++) tone(at.getX(i),at.getY(i),at.getZ(i),uv.getX(i),uv.getY(i)).toArray(tones,i*3)
    g.setAttribute('color',new T.BufferAttribute(tones,3))
    g.computeVertexNormals()
    pieces.push(g.toNonIndexed())
  }
  for(const x of [-2.42,2.42]) paint(new T.CylinderGeometry(.035,.05,1.98,8).translate(x,.98,0).rotateZ(x*.012),()=>tint.setHex(0x8a6b48))
  for(let i=0;i<12;i++){
    const a=-2.42+4.84*i/12,b=a+4.84/12,rope=new T.CylinderGeometry(.013,.013,Math.hypot(b-a,sag(b)-sag(a))+.01,5)
    paint(rope.rotateZ(Math.PI/2+Math.atan2(sag(b)-sag(a),b-a)).translate((a+b)/2,(sag(a)+sag(b))/2,0),()=>tint.setHex(0xb39a6d))
  }
  for(const [x,w,top,edge] of [[-1.6,1.42,0x8e3a33,0xf0e6d2],[-.08,1.36,0x44688a,0xeee2c6],[1.5,1.42,0x6d7f4d,0xf0e6d2]]) for(const side of [1,-1]){
    // The front hangs lower than the back, and neither hangs straight.
    const long=side>0?1.13:.86,g=new T.PlaneGeometry(w,long,22,16),at=g.attributes.position,{uv}=g.attributes
    for(let k=0;k<at.count;k++){
      const u=at.getX(k)/w+.5,down=.5-at.getY(k)/long,px=x+at.getX(k)
      const fold=(.018+.05*down)*Math.sin(u*12+x*3+side)+.022*down*Math.sin(u*27+x)
      at.setXYZ(k,px+.012*Math.sin(down*6+x),sag(px)+.018-long*down-.035*down*Math.sin(u*Math.PI)*side,side*(.03+.045*Math.sin(Math.min(1,down*7)*Math.PI/2))+fold)
      uv.setXY(k,u*w*1.5,down*long*1.5)
    }
    paint(g,(px,y,z,u,v)=>{
      const across=u/(w*1.5),down=v/(long*1.5),border=across<.085 || across>.915 || down>.88
      const shade=.8+.2*Math.sin(across*12+x*3+side+1.2)
      return tint.setHex(border?edge:top).multiplyScalar(shade*(1-.22*(down<.06?1:0)))
    })
  }
  return mergeGeometries(pieces)
}
function trodden(list){
  return mergeGeometries(list.map(([kind,x,d,w,l,yaw])=>{
    // The outline fills only part of its picture; the rest is the soft edge.
    const g=new T.PlaneGeometry(w/.68,l/.78),{uv}=g.attributes,i=pressed.indexOf(kind)
    for(let k=0;k<uv.count;k++) uv.setX(k,(i+uv.getX(k))/pressed.length)
    return g.rotateX(-Math.PI/2).rotateY(-yaw).translate(x,.012,-d)
  }))
}

export class PropArt {
  constructor(scene,field,tex,art){
    Object.assign(this,{scene,field,art,things:new Map(),shared:new Map(),lanterns:[],stood:new WeakMap()})
    this.glow=art.glow.bind(art)
    this.wood=new T.MeshLambertMaterial({vertexColors:true,map:tex?.timber??null,color:new T.Color(1.45,1.45,1.45)})
    this.dust=new T.MeshLambertMaterial({vertexColors:true})
    this.straw=new T.MeshLambertMaterial({vertexColors:true,map:tex?.straw??null,normalMap:tex?.straw?.userData?.relief??null,color:new T.Color(1.25,1.2,1.1),side:T.DoubleSide})
    this.linen=new T.MeshLambertMaterial({vertexColors:true,map:tex?.linen??null,color:new T.Color(1.5,1.5,1.5),side:T.DoubleSide})
    this.snow=new T.MeshLambertMaterial({map:snowPrints(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})
    this.metal=new T.MeshPhongMaterial({vertexColors:true,specular:0x55504a,shininess:26})
    // Two lanterns can throw light at once. The rest only show their flame.
    this.lights=[0,1].map(()=>{
      const light=new T.PointLight(0xffa85c,0,8.5,1.25)
      scene.add(light)
      return light
    })
  }
  geometry(thing){
    const id=thing.look+':'+Math.max(thing.w,thing.l)
    if(!this.shared.has(id)) this.shared.set(id,build(looks[thing.look].parts(thing)))
    return this.shared.get(id)
  }
  make(thing){
    const look=looks[thing.look]
    const material=thing.look==='cell'||thing.look==='grate'?this.metal:this.wood
    const along=thing.w>thing.l,span=Math.max(thing.w,thing.l)
    const leaves=(look.pair?[-1,1]:[-1]).map(side=>{
      const hinge=new T.Group()
      const mesh=look.slides?screen(this.art.paper,span):new T.Mesh(this.geometry(thing),material)
      mesh.castShadow=mesh.receiveShadow=true
      hinge.add(mesh)
      // Cell panels are modelled along d, everything else along x.
      if(thing.look==='cell') hinge.position.set(thing.x+(thing.x>0?-.04:.04),0,-(thing.d-.59))
      else if(along) hinge.position.set(thing.x+side*span/2,0,-thing.d)
      else hinge.position.set(thing.x,0,-(thing.d-span/2))
      hinge.userData={side,rest:thing.look==='cell'?0:along?(side>0?Math.PI:0):Math.PI/2}
      this.scene.add(hinge)
      return hinge
    })
    const item={thing,look,leaves,open:null}
    this.things.set(thing,item)
    return item
  }
  update(game,dt,t,camera){
    const {p}=game
    for(const thing of this.field.things?.values()??[]){
      if(!looks[thing.look]) continue
      const item=this.things.get(thing)??this.make(thing)
      const near=distance(p,thing)<55
      const target=thing.state==='open'||thing.state==='broken'?1:thing.ajar??0
      // A door already open when the chapter loads doesn't swing on screen.
      item.open=item.open==null||game.clock<.1?target:item.open+(target-item.open)*(1-Math.exp(-dt*(thing.look==='double'?2.4:5)))
      // Off its hinge, one leaf stands lower and leans. It hops as it goes home.
      const down=thing.sags?1:0
      item.sag??=down
      item.hop=(item.hop??0)+((down-item.sag)*150-(item.hop??0)*11)*Math.min(dt,.03)
      item.sag+=item.hop*Math.min(dt,.03)
      for(const hinge of item.leaves){
        hinge.visible=near
        const {side,rest}=hinge.userData
        const swing=(thing.turns??1)*item.look.swing*item.open
        hinge.rotation.set(0,rest+(thing.look==='cell'?(thing.x>0?-swing:swing):side*-swing),0)
        if(side<0){
          hinge.position.y=-.17*item.sag
          hinge.rotateZ(.045*item.sag)
          hinge.rotateX(-.05*item.sag)
        }
        if(item.look.slides) hinge.position.set(thing.x-.07,0,-(thing.d-Math.max(thing.w,thing.l)/2)-item.open*(Math.max(thing.w,thing.l)-.08))
        if(item.look.aside){
          // Pulled out and left leaning against the wall beside the hole.
          hinge.position.set(thing.x-.42*item.open,0,-(thing.d-Math.max(thing.w,thing.l)/2)+1.7*item.open)
          hinge.rotation.set(0,rest,0)
          hinge.rotateX(.16*item.open)
        }
        if(thing.state==='broken' && !item.look.aside && thing.look!=='cell'){
          hinge.rotation.set(0,rest,0)
          hinge.rotateX(-1.42*item.open)
        }
      }
    }
    // A fire somebody has thrown a wet mat over.
    // One with a stage waits until the story lights it: facts.burns[stage].
    const {doused:out,burns}=game.ops?.facts??{}
    if(game.ops) for(const f of this.art.fires) f.lit=f.stage===undefined?!(out && Math.hypot(f.x-out[0],f.d-out[1])<.5):!!burns?.[f.stage]
    this.carryLanterns(game,t)
    this.scatter(game,t)
    if(game.ops?.cart) (this.wagon??=new OxArt(this.scene,this.art,this.art?.quality)).update(game.ops.cart,this.field,t,game.still)
    // Once they have ridden off for good their horses go as well.
    const riders=game.ops?.riders
    if(riders || this.cavalry) (this.cavalry??=new Cavalry(this.scene,this.art,this.art?.quality)).update(riders??[],this.field,camera,dt,t)
  }
  scatter(game,t){
    const decor=game.ops?.decor
    this.decor??=new Map()
    for(const [id,item] of this.decor) if(!decor?.has(id) || decor.get(id).look!==item.look){
      this.scene.remove(item.mesh)
      if(item.halo) item.halo.visible=false
      this.decor.delete(id)
    }
    for(const [id,it] of decor??[]){
      let item=this.decor.get(id)
      if(!item){
        const soft=trails[it.look],kept=!small[it.look] && !soft
        if(!kept && !this.shared.has(it.look)) this.shared.set(it.look,soft?trodden(soft()):it.look==='heap'?strawHeap():it.look==='quilts'?quiltLine():small[it.look]().length?build(small[it.look]()):new T.BufferGeometry())
        const mesh=kept?propMesh({kind:it.look,...table[it.look],...it.spec})??new T.Group():new T.Mesh(this.shared.get(it.look),soft?this.snow:it.look==='chalk'?this.dust:it.look==='heap'?this.straw:it.look==='quilts'?this.linen:this.wood)
        mesh.rotation.order='YXZ'
        if(!kept) mesh.castShadow=!soft && !['paper','mat','hole','chalk'].includes(it.look)
        mesh.receiveShadow=true
        this.scene.add(mesh)
        item={mesh,look:it.look}
        if(it.look==='light') item.halo=this.glow(0,0,0,it.size??2.2,0xffb765,.8)
        this.decor.set(id,item)
      }
      const {mesh,halo}=item
      mesh.position.set(it.x,this.field.ground(it)+it.y,-it.d)
      mesh.rotation.y=-it.yaw+(small[it.look] || trails[it.look]?0:Math.PI)
      mesh.rotation.z=it.roll??0
      mesh.scale.set((it.long??1)*(it.scale??1),it.scale??1,it.scale??1)
      mesh.visible=!it.hidden && distance(it,game.p)<70
      if(halo){
        halo.visible=!it.hidden
        halo.position.copy(mesh.position)
        halo.material.opacity=.8+.1*Math.sin(t*7+it.x)
      }
    }
  }
  carryLanterns(game,t){
    const {p}=game
    const held=game.people.filter(a=>a.lantern && a.hp && !a.hidden && distance(a,p)<(a.far??46))
      .sort((a,b)=>distance(a,p)-distance(b,p))
    while(this.lanterns.length<held.length){
      const body=new T.Mesh(this.lamp??=build([[0,0,0,.13,.2,.13,0x33302c],[0,.12,0,.17,.025,.17,black],[0,-.11,0,.17,.025,.17,black],[0,.2,0,.015,.14,.015,black]]),this.metal)
      const flame=new T.Mesh(this.wick??=new T.BoxGeometry(.142,.15,.142),this.fire??=new T.MeshBasicMaterial({color:0xffcf86}))
      const halo=this.glow(0,0,0,1.5,0xffaa56,.5)
      body.add(flame)
      this.scene.add(body)
      this.lanterns.push({body,halo})
    }
    for(const [i,{body,halo}] of this.lanterns.entries()){
      const a=held[i]
      body.visible=halo.visible=!!a
      if(!a) continue
      // Whoever sits or kneels has stood it on the ground beside him.
      const rests=a.seated || a.still?.low && !a.path?.length,was=this.stood.get(a)??Number(rests)
      const down=Math.max(0,Math.min(1,was+(rests?1:-1)*(t-(this.lampClock??t))/.5))
      this.stood.set(a,down)
      const sway=.05*Math.sin(t*3.1+a.seed)*(a.walk||.2)*(1-down),out=.34+.2*down
      const x=a.x+out*Math.cos(a.yaw)+.2*Math.sin(a.yaw),d=a.d-out*Math.sin(a.yaw)+.2*Math.cos(a.yaw)
      const y=this.field.ground({x,d})+.72+(a.calm?.0:.05)
      const stood=this.field.ground({x,d})+.125
      body.position.set(x,y+(stood-y)*down,-d)
      body.rotation.set(sway,a.yaw,sway)
      halo.position.copy(body.position)
    }
    this.lampClock=t
    // Oil lamps standing in a room share the same two lights.
    const lit=(this.field.props??[]).filter(prop=>prop.kind==='flame' && distance(prop,p)<30)
    // So does a lantern that a scene has set down: `lamp` says how far it is uncovered.
    for(const it of game.ops?.decor?.values()??[]) if(it.lamp && !it.hidden && distance(it,p)<30) lit.push(it)
    // The nearest two have them. A lantern down the road mustn't put out the lamp on the table.
    const near=[...held.map((a,i)=>({a,lamp:this.lanterns[i],gap:distance(a,p)})),...lit.map(flame=>({flame,gap:distance(flame,p)}))].sort((m,n)=>m.gap-n.gap)
    for(const [i,light] of this.lights.entries()){
      const {a,lamp,flame}=near[i]??{}
      // Gentle up close, or the face of whoever holds it burns out.
      light.intensity=(a?5.2:flame?4.9*(flame.lamp??1):0)*(.93+.07*Math.sin(t*9+i*2))
      if(near[i]) light.intensity*=this.field.lampShare?.(p,a??flame)??1
      if(a) light.position.copy(lamp.body.position).add(place.set(0,.32,0))
      else if(flame) light.position.set(flame.x,this.field.ground(flame)+(flame.y??0)+.27*(flame.scale??1)+.2,-flame.d)
    }
  }
}

// There are more lamps than lights. The nearest ones get them, so the number
// of lights never changes and no material has to compile again.
export function lightLamps(lamps,game){
  const lights=lamps.map(lamp=>lamp.light).filter(Boolean)
  const near=[...lamps].sort((a,b)=>distance(a,game.p)-distance(b,game.p))
  for(const lamp of lamps){
    // One with a stage hangs dark until the story lights it.
    const lit=!game.brokenLamps?.has(lamp.d) && (!lamp.stage || !!game.ops?.facts.burns?.[lamp.stage])
    lamp.bulb.visible=lamp.halo.visible=lamp.pool.visible=lit
  }
  for(const [i,light] of lights.entries()){
    const lamp=near[i]
    light.position.copy(lamp.bulb.position)
    light.intensity=lamp.bulb.visible?7:0
  }
}
