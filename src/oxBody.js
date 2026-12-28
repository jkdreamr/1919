import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {physical} from './surfaces.js'

// Man-su's ox: a brown Korean draught ox, past his best and fed on straw. The
// body is one skin drawn over measured rings, and the bones that show through
// it are added afterwards. Everything is in metres with the nose toward +z.
// paint() reads this after a coat has written to it.
export const tint=new T.Color()
const other=new T.Color()
export const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
export const grain=(x,y,z)=>.5+.22*Math.sin(x*23+z*11)*Math.sin(y*19-z*7)+.2*Math.sin(z*31+y*13+x*17)*Math.sin(x*41-y*5)

// rows: [along, sideways centre, half width, then how far it reaches to either
// side in the third direction]. Values between them follow a smooth curve.
function curve(rows,count){
  const out=[]
  for(let i=0;i<=count;i++){
    const at=i/count*(rows.length-1),k=Math.min(rows.length-2,Math.floor(at)),t=at-k
    const [a,b,c,d]=[-1,0,1,2].map(n=>rows[Math.min(rows.length-1,Math.max(0,k+n))])
    out.push(b.map((_,j)=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3)))
  }
  return out
}
// upright: the rings are stacked along y, as in a leg, instead of along z.
export function skin(rows,count,sides,{upright=false,bones=[],color,square=.88,spine=0,slick=0}){
  const position=[],uv=[],index=[],rings=curve(rows,count),p=new T.Vector3()
  for(const [j,[along,centre,w,fore,back]] of rings.entries()) for(let i=0;i<=sides;i++){
    const a=i/sides*Math.PI*2,s=Math.sin(a),c=Math.cos(a)
    const x=Math.max(.0005,w)*Math.sign(s)*Math.abs(s)**square*(1-spine*Math.max(0,c)**1.4)
    const h=centre+Math.max(.0005,c>0?fore:back)*Math.sign(c)*Math.abs(c)**square
    if(upright) p.set(x,along,h);else p.set(x,h,along)
    const reach=Math.hypot(x,h-centre)||1,ox=x/reach,oh=(h-centre)/reach
    let push=0
    for(const [bx,by,bz,amount,rx,ry=rx,rz=rx] of bones){
      const dx=(Math.abs(p.x)-bx)/rx,dy=(p.y-by)/ry,dz=(p.z-bz)/rz,far=dx*dx+dy*dy+dz*dz
      if(far<6) push+=amount*Math.exp(-far)
    }
    p.x+=ox*push
    if(upright) p.z+=oh*push;else p.y+=oh*push
    position.push(p.x,p.y,p.z)
    // Hair lies backward along the body and down the legs, measured in metres.
    uv.push(slick+(i/sides-.5)*(w+Math.max(fore,back))*3.1,along)
    if(i<sides&&j<count){
      const k=j*(sides+1)+i,n=k+sides+1
      index.push(...(upright?[k,n,k+1,k+1,n,n+1]:[k,k+1,n,k+1,n+1,n]))
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  // The seam runs along the back where everybody sits and looks at it.
  const {normal}=g.attributes
  for(let j=0;j<=count;j++){
    const a=j*(sides+1),b=a+sides,n=[0,1,2].map(k=>normal.array[a*3+k]+normal.array[b*3+k]),l=Math.hypot(...n)||1
    normal.setXYZ(a,n[0]/l,n[1]/l,n[2]/l)
    normal.setXYZ(b,n[0]/l,n[1]/l,n[2]/l)
  }
  return paint(g,color)
}
export function paint(g,color){
  const {position}=g.attributes,colors=new Float32Array(position.count*3)
  for(let i=0;i<position.count;i++){
    if(typeof color==='function') color(position.getX(i),position.getY(i),position.getZ(i));else tint.set(color)
    colors.set([tint.r,tint.g,tint.b],i*3)
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  return g
}
// Horn, hoof, eye and wet nose have no hair. They say so with a high u.
export const bare=(g,color)=>{
  const {uv}=g.attributes
  for(let i=0;i<uv.count;i++) uv.setX(i,100+uv.getX(i)*.2)
  return paint(g,color)
}
export const move=(g,x,y,z,rx=0,ry=0,rz=0)=>g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1)))
export const tube=(points,r,color,sides=7,taper=1)=>{
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),steps=Math.max(6,points.length*4)
  const g=new T.TubeGeometry(path,steps,r,sides)
  if(taper!==1){
    const {position}=g.attributes,c=new T.Vector3()
    for(let j=0;j<=steps;j++){
      path.getPointAt(j/steps,c)
      const k=1+(taper-1)*j/steps
      for(let i=0;i<=sides;i++){
        const n=j*(sides+1)+i
        position.setXYZ(n,c.x+(position.getX(n)-c.x)*k,c.y+(position.getY(n)-c.y)*k,c.z+(position.getZ(n)-c.z)*k)
      }
    }
    g.computeVertexNormals()
  }
  return color===undefined?g:bare(g,color)
}

// Red-gold over the ribs, darker on neck and hump, pale where the skin is thin,
// and dried yard mud up the hocks and on the haunches he lies on.
function coat(x,y,z){
  tint.setRGB(.3,.142,.05)
  tint.lerp(other.setRGB(.2,.08,.026),.75*smooth(.35,.9,z)*smooth(.85,1.25,y)+.35*smooth(1.2,1.34,y))
  tint.lerp(other.setRGB(.5,.31,.15),.8*(1-smooth(.62,.86,y))+.35*smooth(-.95,-1.08,z))
  const rough=grain(x,y,z)
  const mud=smooth(.5,.78,rough)*(smooth(-.55,-.9,z)*(1-smooth(.95,1.18,y))+.6*(1-smooth(.55,.75,y)))
  tint.lerp(other.setRGB(.16,.115,.075),.75*Math.min(1,mud))
  tint.multiplyScalar(.82+.36*grain(z*2,x*2,y*2))
}
const shank=hind=>(x,y,z)=>{
  tint.setRGB(.46,.27,.12).lerp(other.setRGB(.34,.16,.055),smooth(-.35,.05,y+(hind?0:.02)))
  tint.lerp(other.setRGB(.17,.125,.085),.8*smooth(.42,.7,grain(x*1.5,y,z*1.5)+(hind?.12:0)-.5*smooth(-.2,.2,y)))
}
const foot=(x,y,z)=>{
  if(y>-.335) return shank(true)(x,y-.3,z)
  // Two toes: the cleft shows as a dark line down the front.
  tint.setRGB(.052,.042,.036).multiplyScalar(Math.abs(x)<.008&&z>0?.25:.8+.5*grain(x*3,y*3,z*3))
}
const face=(x,y,z)=>{
  tint.setRGB(.34,.15,.048)
  tint.lerp(other.setRGB(.5,.33,.18),smooth(.24,.38,z)*.8)
  // A ring of pale hair round each eye, dark lids inside it.
  const eye=Math.hypot((Math.abs(x)-.118)*1.1,y-.055,(z-.125)*1.15)
  tint.lerp(other.setRGB(.5,.34,.2),.7*(1-smooth(.035,.075,eye)))
  tint.lerp(other.setRGB(.035,.024,.018),1-smooth(.026,.038,eye))
  tint.multiplyScalar(.85+.3*grain(x*2,y*2,z*2))
}

export function hideMaterial(quality,tex={},color=0xffffff){
  return physical(quality,{
    key:'hide',at:'furAt',look:{color,vertexColors:true,side:T.DoubleSide},uniforms:{weathering:{value:tex.weathering??null}},
    head:'varying vec2 furAt;\n',vertex:'furAt=uv;',
    surface:`
      float bald=step(50.,furAt.x);
      vec2 lay=vec2(furAt.x+.014*sin(furAt.y*13.)+.02*sin(furAt.y*4.1+furAt.x*6.),furAt.y);
      vec3 clump=texture2D(weathering,lay*vec2(5.3,1.7)).rgb,hair=texture2D(weathering,lay*vec2(31.,3.7)+.3).rgb;
      vec3 broad=texture2D(weathering,furAt*.7).rgb;
      float near=length(vViewPosition),close=1.-smoothstep(1.2,6.,near);
      float edge=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
      vec3 fur=vColor*(.7+.36*broad.b)*(.86+.28*clump.g)*mix(1.,.72+.56*hair.g,.3+.7*close);
      // Seen edge on, the tips of the hairs stand clear of the skin and glow.
      fur*=1.+.7*edge*edge*edge;
      diffuseColor.rgb=mix(fur*diffuse,vColor*(.8+.4*hair.b),bald);
      slope=mix(vec2((clump.r-.5)*.16+(hair.r-.5)*(.1+.5*close),(clump.b-.5)*.1),vec2(hair.r-.5,hair.b-.5)*.12,bald);
      rough=mix(.7+.25*hair.b,.3+.2*clump.g,bald);
      cavity=mix(.75+.25*hair.g,1.,bald);
      gloss=mix(.3,.9,bald);
    `
  })
}

export function ox(material){
  const root=new T.Group()
  const body=new T.Mesh(skin([
    [-1.075,1.09,.03,.03,.04],[-1.05,1.09,.115,.11,.16],[-.97,1.085,.19,.165,.27],[-.82,1.07,.25,.205,.34],[-.62,1.05,.283,.235,.35],[-.4,1.025,.3,.25,.36],
    [-.15,.985,.33,.27,.4],[.1,.975,.335,.285,.42],[.3,1,.312,.3,.42],[.48,1.035,.272,.32,.42],[.62,1.07,.232,.295,.43],[.76,1.1,.19,.245,.42],
    [.88,1.135,.158,.2,.38],[1,1.17,.138,.17,.31],[1.1,1.2,.122,.145,.22],[1.2,1.22,.09,.1,.13],[1.24,1.225,.02,.03,.03]
  ],64,44,{color:coat,spine:.3,bones:[
    // hips, pins, tail head, hollow of the flank, rump
    [.235,1.225,-.5,.06,.075,.06,.08],[.115,1.16,-1.0,.05,.055],[0,1.26,-.96,.03,.05,.06,.1],[.31,1.13,-.27,-.05,.09,.1,.1],[.2,1.18,-.76,-.028,.09,.08,.11],
    // spine and withers
    [0,1.3,-.3,.022,.035,.1,.5],[0,1.34,.43,.03,.09,.1,.14],
    // shoulder blade, point of shoulder, elbow, the crease behind it
    [.24,1.1,.47,.042,.1,.2,.09],[.2,.88,.68,.05,.08,.09,.08],[.24,.74,.36,.03,.08],[.33,.92,.29,-.026,.1,.22,.05],
    // ribs, belly, dewlap
    ...[.18,.09,0,-.09].map(z=>[.33,1,z,.009,.12,.17,.021]),[0,.55,-.1,.03,.2,.1,.35],[0,.72,.86,.07,.04,.12,.16],[0,.62,.6,.05,.05,.1,.12]
  ]}),material)
  const head=new T.Group()
  head.position.set(0,1.24,1.1)
  const parts=[skin([
    [-.1,.02,.06,.06,.08],[-.05,.03,.108,.108,.16],[.03,.045,.134,.112,.19],[.11,.035,.133,.108,.19],[.2,-.005,.112,.1,.165],[.3,-.05,.094,.09,.125],
    [.385,-.088,.096,.085,.1],[.455,-.112,.1,.078,.085],[.505,-.122,.082,.06,.066],[.53,-.126,.03,.02,.025]
  ],34,26,{color:face,bones:[[.115,.075,.115,.026,.045,.03,.05],[.1,-.09,.08,.022,.05,.06,.08],[.05,-.085,.5,.012,.03],[0,.09,.3,-.01,.04,.05,.1]]})]
  // The bare nose pad, two nostrils and the line of the mouth.
  parts.push(bare(move(new T.SphereGeometry(1,16,10).scale(.083,.05,.03),0,-.102,.505),0x6b4a3b))
  for(const s of [-1,1]){
    parts.push(bare(move(new T.SphereGeometry(1,9,7).scale(.02,.013,.012),s*.046,-.1,.527,0,0,s*.5),0x0d0807))
    parts.push(bare(move(new T.SphereGeometry(.025,12,9),s*.12,.056,.127),0x0a0705))
    // Short horns: out, forward, then up to a dark point.
    parts.push(tube([[s*.075,.125,-.02],[s*.14,.165,-.01],[s*.2,.21,.04],[s*.225,.28,.085]],.026,undefined,9,.24))
    bare(parts.at(-1),(x,y)=>tint.setRGB(.42,.36,.26).lerp(other.setRGB(.045,.038,.034),smooth(.2,.28,y)).multiplyScalar(.75+.4*grain(x*4,y*9,0)))
    // Ears hang out sideways, cupped, with the pale lining turned forward.
    const ear=skin([[0,0,.018,.014,.014],[.04,.004,.036,.02,.018],[.1,0,.052,.018,.016],[.16,-.012,.04,.013,.012],[.205,-.026,.014,.008,.008],[.215,-.028,.002,.002,.002]],12,12,
      {upright:true,color:(x,y,z)=>tint.setRGB(.3,.13,.042).lerp(other.setRGB(.42,.28,.19),z>.004?.85:0)})
    parts.push(move(ear,s*.112,.085,-.05,.25,0,-s*1.78))
  }
  // Ash-wood nose ring, tied up over the poll to the horns.
  parts.push(bare(move(new T.TorusGeometry(.062,.0065,7,22),0,-.142,.5,.55),0x7a5a36))
  const rope=0x9a8154
  for(const s of [-1,1]) parts.push(tube([[s*.058,-.12,.485],[s*.108,-.06,.36],[s*.142,.03,.2],[s*.14,.11,.05],[s*.09,.142,-.03]],.0068,rope,6))
  parts.push(tube([[-.09,.14,-.03],[0,.152,-.045],[.09,.14,-.03]],.007,rope,6))
  parts.push(tube([[-.13,.02,.22],[-.09,.088,.235],[0,.106,.24],[.09,.088,.235],[.13,.02,.22]],.0068,rope,6))
  parts.push(tube([[-.13,.02,.22],[-.1,-.13,.2],[0,-.18,.19],[.1,-.13,.2],[.13,.02,.22]],.0068,rope,6))
  head.add(new T.Mesh(mergeGeometries(parts.map(plain)),material))
  const legs=[]
  for(const [i,[x,z]] of [[.2,.5],[-.2,.5],[.195,-.74],[-.195,-.74]].entries()){
    const hind=i>1,upper=new T.Group(),lower=new T.Group()
    upper.position.set(x,.86,z)
    const thigh=skin(hind?[
      [.31,-.03,.015,.04,.04],[.25,-.03,.075,.15,.13],[.12,-.035,.112,.21,.215],[-.02,-.01,.112,.185,.215],[-.16,.015,.088,.125,.155],[-.29,-.005,.06,.078,.095],[-.38,-.04,.046,.055,.062],[-.44,-.055,.043,.047,.055]
    ]:[
      [.27,.03,.015,.04,.04],[.2,.03,.07,.125,.12],[.06,.025,.084,.122,.122],[-.08,.005,.075,.09,.096],[-.22,-.004,.057,.064,.066],[-.35,0,.046,.05,.048],[-.44,.004,.045,.05,.044]
    ],22,20,{upright:true,color:(x,y,z)=>coat(x,y+.86,z+(hind?-.74:.4)),bones:hind?[[.1,.02,.08,.012,.05,.12,.05]]:[]})
    const cannon=skin((hind?[
      [.03,-.053,.044,.048,.06],[-.03,-.058,.044,.044,.058],[-.1,-.052,.035,.038,.036],[-.22,-.042,.029,.03,.03],[-.295,-.036,.036,.036,.042],[-.335,-.022,.034,.04,.036],[-.35,-.016,.044,.056,.046],[-.428,0,.056,.08,.056],[-.436,0,.03,.04,.03],[-.437,0,.001,.001,.001]
    ]:[
      [.03,.005,.045,.05,.044],[-.03,.006,.045,.052,.042],[-.1,0,.034,.036,.034],[-.22,0,.029,.03,.03],[-.295,0,.036,.036,.042],[-.335,.012,.034,.04,.036],[-.35,.016,.044,.056,.046],[-.428,.032,.056,.08,.056],[-.436,.032,.03,.04,.03],[-.437,.032,.001,.001,.001]
    ]),24,16,{upright:true,color:foot})
    lower.position.y=-.42
    lower.add(new T.Mesh(cannon,material))
    upper.add(new T.Mesh(thigh,material),lower)
    root.add(upper)
    legs.push({upper,lower,hind,phase:[0,.5,.75,.25][i]*Math.PI*2})
  }
  // A thin tail with a dark switch of long hair, clotted at the end.
  const dock=tube([[0,.02,.03],[0,-.02,-.035],[0,-.22,-.05],[0,-.52,-.035]],.03,undefined,9,.42)
  paint(dock,(x,y,z)=>coat(.1,1.05+y*.3,-.9))
  const hairs=[]
  for(let i=0;i<9;i++){
    const a=i*2.4,r=.012+.011*(i%3)
    const lock=tube([[0,-.48,-.035],[Math.cos(a)*r*1.6,-.58,-.035+Math.sin(a)*r*1.6],[Math.cos(a)*r*1.9,-.68,-.035+Math.sin(a)*r*1.7],[Math.cos(a)*r*.8,-.76-.012*(i%4),-.035+Math.sin(a)*r]],.011,undefined,5,.2)
    hairs.push(paint(lock,(x,y)=>tint.setRGB(.05,.03,.02).multiplyScalar(.7+.6*grain(x*9,y*2,a))))
  }
  const tail=new T.Mesh(mergeGeometries([dock,...hairs].map(plain)),material)
  tail.position.set(0,1.2,-1.03)
  root.add(body,head,tail)
  return {root,head,legs,tail}
}
export const plain=g=>{
  const n=g.index?g.toNonIndexed():g
  for(const k of Object.keys(n.attributes)) if(!['position','normal','uv','color'].includes(k)) n.deleteAttribute(k)
  return n
}
