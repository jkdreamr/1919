// Two dozen people baked by art/people/faces.py. They share one topology, so
// expressions and the variation between seeds are deltas.
async function load(){
  if(typeof document==='undefined') return null
  const response=await fetch('/heads.bin?v=5')
  if(!response.ok) throw Error('Missing head models')
  const buffer=await response.arrayBuffer()
  const length=new DataView(buffer).getUint32(0,true)
  const head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)))
  const kinds={u16:Uint16Array,i16:Int16Array,i8:Int8Array,u8:Uint8Array}
  for(const [name,[start,size,kind]] of Object.entries(head.table))
    head[name]=new kinds[kind](buffer,4+length+start,size)
  return head
}
// Keep the procedural portrait rig available on a failed asset request.
export const heads=await load().catch(()=>null)

export const SKIN=0, LINING=1, TEETH=2, EYE=3, LASH=4, WATER=5
const {sin,cos,PI}=Math
const tau=PI*2

// Eight directions of variation, from the width of the jaw to the set of
// the ears. A pair of neighbouring seeds should never read as twins.
function character(style){
  const {phase,jaw,nose,young,skirt}=style
  const amount=young?.45:1
  const roll=k=>sin(phase*(5.3+k*3.71)+k*1.9)
  // Chance must not give a woman or a child a square jaw or a heavy brow.
  const soft=x=>skirt||young?Math.min(0,x):x
  return [
    soft(amount*((jaw-.96)*3.4+.3*roll(0))), .55*roll(1), (nose-1)*3+.35*roll(2),
    .5*roll(3), .6*roll(4), .7*roll(5), .6*roll(6), soft(.45*amount*roll(7))
  ]
}

export function sculpt(likeness,style){
  const {count,positions,modes}=heads
  const weights=character(style)
  const out=new Float32Array(count*3)
  const start=likeness*count*3
  const own=['mother','sister','father','friend','lee','mentor','general'].includes(style.role)?.35:1
  for(let i=0;i<count*3;i++){
    let value=positions[start+i]/64
    for(let m=0;m<8;m++) value+=modes[m*count*3+i]*weights[m]*own/8
    out[i]=value
  }
  return out
}

// Distance from a point between the ears to the bare skull, and the
// elevation where the hair begins, both by direction. shape: this head after
// sculpt(), which moved the skull by a few millimetres.
export function scalp(likeness,shape){
  const {azimuths:A,elevations:E,scalps,hairlines,count,positions,tag}=heads
  const start=likeness*A*E
  const moved=shape&&new Float32Array(A*E)
  if(shape){
    const sum=new Float32Array(A*E*2)
    for(let i=0;i<count;i++){
      const [x,y,z]=[0,1,2].map(k=>positions[(likeness*count+i)*3+k]/64)
      const el=Math.atan2(y-150,Math.hypot(x,z)),r=Math.hypot(x,y-150,z)
      if(tag[i]!==SKIN || el<-.75) continue
      const a=Math.round((Math.atan2(x,z)/tau+.5)*A)%A,e=Math.round((el+.9)/(PI/2+.9)*(E-1))
      if(Math.abs(r-scalps[start+e*A+a]/64)>7) continue // an ear or the chin
      const out=Math.hypot(shape[i*3],shape[i*3+1]-150,shape[i*3+2])-r
      for(let v=-2;v<3;v++) for(let u=-2;u<3;u++) if(e+v>=0 && e+v<E){
        const w=1/(1+u*u+v*v),at=(e+v)*A+(a+u+A)%A
        sum[at*2]+=w
        sum[at*2+1]+=w*out
      }
    }
    for(let i=0;i<A*E;i++) moved[i]=sum[i*2]?sum[i*2+1]/sum[i*2]:0
  }
  function radius(az,el){
    const a=(az/tau+.5)*A, e=Math.max(0,Math.min(E-1.001,(el+.9)/(PI/2+.9)*(E-1)))
    const i=Math.floor(a), j=Math.floor(e), s=a-i, t=e-j
    const at=(x,y)=>scalps[start+y*A+((x%A)+A)%A]/64+(moved?moved[y*A+((x%A)+A)%A]:0)
    return (at(i,j)*(1-s)+at(i+1,j)*s)*(1-t)+(at(i,j+1)*(1-s)+at(i+1,j+1)*s)*t
  }
  function hairline(az){
    const a=(az/tau+.5)*A, i=Math.floor(a), s=a-i
    const at=x=>hairlines[likeness*A+((x%A)+A)%A]/10000
    return at(i)*(1-s)+at(i+1)*s
  }
  function point(az,el,lift=0){
    const r=radius(az,el)+lift
    return [r*cos(el)*sin(az),150+r*sin(el),r*cos(el)*cos(az)]
  }
  return {radius,hairline,point}
}

// Cards of real hair, combed once on one head and stretched over the others by
// the difference between the two skulls. Points are millimetres, like the head.
const styles=new Map()
export function hairstyle(name,likeness,bare){
  if(!styles.has(name)){
    const {who,slot}=heads.hair[name]
    const points=heads[name+'Point'],skull=scalp(who),count=points.length/3
    const polar=new Float32Array(count*4)
    for(let i=0;i<count;i++){
      const x=points[i*3]/64,y=points[i*3+1]/64-150,z=points[i*3+2]/64
      const az=Math.atan2(x,z)
      const el=Math.atan2(y,Math.hypot(x,z))
      polar.set([az,el,Math.hypot(x,y,z),skull.radius(az,el)],i*4)
    }
    styles.set(name,{polar,count,slot,normal:heads[name+'Normal'],uv:heads[name+'UV'],index:heads[name+'Index'],far:heads[name+'Far']})
  }
  const style=styles.get(name),{polar,count}=style,skull=bare??scalp(likeness)
  const points=new Float32Array(count*3)
  for(let i=0;i<count;i++){
    const [az,el,far,rest]=polar.subarray(i*4,i*4+4)
    // Hair beside the ears is cut short and lies down.
    const beside=ramp(Math.abs(az),.8,1.1)*(1-ramp(Math.abs(az),2,2.5))*(1-ramp(el,.35,.7)),lift=far-rest
    const r=skull.radius(az,el)+lift-beside*.75*Math.max(0,lift-4)
    points[i*3]=r*cos(el)*sin(az)
    points[i*3+1]=150+r*sin(el)
    points[i*3+2]=r*cos(el)*cos(az)
  }
  return {...style,points}
}

// Hair parted in the middle, oiled flat and drawn back over the ears to the
// nape, as every woman wore it. Strands run from the parting or from the edge
// of the forehead to the knot. Returns strips of points: [x,y,z,across,along,shade].
const mix=(a,b,t)=>a+(b-a)*t
const ramp=(x,a,b)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
export function drawnBack({hairline,radius}){
  const way=(az,el)=>[cos(el)*sin(az),sin(el),cos(el)*cos(az)]
  const at=(from,to,t,lift)=>{
    const d=from.map((a,k)=>mix(a,to[k],t)),l=Math.hypot(...d),[x,y,z]=d.map(a=>a/l)
    const r=radius(Math.atan2(x,z),Math.asin(y))+lift
    return [r*x,150+r*y,r*z]
  }
  // Along the forehead, down the temple, behind the top of the ear and low to the nape.
  const edge=[[0,0],[.3,0],[.55,0],[.8,0],[.96,0],[1.1,.02],[1.34,-.08],[1.6,-.1],[1.86,-.38],[2.1,-.64],[PI-.2,-.77]]
  const front=t=>{
    const k=Math.min(edge.length-1.001,t*(edge.length-1)),i=Math.floor(k),s=k-i
    // Short of the painted hair, whose own edge fades into the skin.
    const el=j=>j<5?hairline(edge[j][0])+edge[j][1]+.03:edge[j][1]+.06
    return way(mix(edge[i][0],edge[i+1][0],s),mix(el(i),el(i+1),s))
  }
  const strips=[]
  for(const side of [-1,1]) strips.push({cols:16,rows:20,flip:side<0,sample:(s,t)=>{
    const from=front(t),to=way(PI-.05,mix(PI-1.42,-.12,t**.85))
    const [x,y,z]=at(from,to,s**.9,(.3+7*ramp(s,0,.3))*(.2+.8*ramp(t,0,.26))+.5*sin(s*21+t*3)*ramp(s,.1,.3))
    // A comb leaves the parting sharp. The edge over the forehead is ragged.
    // Oil lies in the hollow of the parting and where the strands gather.
    return [side*Math.max(1.1*ramp(1-t,.9,1),x),y,z,side*s*.94,Math.max(.001,Math.min(t*4,.22+.78*t,s*mix(1.7,.95,ramp(t,.3,.6)))),1.05+.3*ramp(t,0,.24)-.25*ramp(t,.8,1)]
  }})
  strips.push({cols:18,rows:6,sample:(s,t)=>{
    const az=mix(1.8,tau-1.8,s),el=hairline(az>PI?az-tau:az)+.05
    const [x,y,z]=at(way(az,el),way(mix(PI-.4,PI+.4,s),-.2),t,.2+4*ramp(t,0,.5))
    return [x,y,z,s*.9,Math.max(.001,t),1.05]
  }})
  return strips
}
// Short hairs that never reach the comb: along the forehead and before the ear.
export function strayHairs({hairline,point},skirt){
  return [
    {cols:42,rows:3,sample:(s,t)=>{
      const az=mix(-1.1,1.1,s),lean=skirt?.1*Math.sign(az)*ramp(Math.abs(az),0,.4):.03
      // Under oiled hair they lie flat. Lifted, they would end it in a hem.
      return [...point(az+lean*t,hairline(az)-.05+(skirt?.08:.13)*t+.012*sin(az*31),mix(.3,skirt?.7:4,t)),s*.48,1-.98*t,skirt?1:.8]
    }},
    ...[-1,1].map(side=>({cols:7,rows:6,sample:(s,t)=>{
      // The sideburn ends level with the middle of the ear.
      const el=mix(.42,skirt?.04:-.1,t),az=mix(1.0,1.3,s)+.05*t
      return [...point(side*az,el,.7+1.2*(1-t)),s*.06,.05+.95*t**1.6*(.7+.5*Math.abs(s-.6)),.8]
    }}))
  ]
}
// Heads were shaved in the barracks and, against lice, in the schoolroom.
// What grew since stands up in dots, which src/cast.js reads above along 2.
export function shorn({hairline,point}){
  return [.7,1.6,2.6].map((lift,layer)=>({cols:32,rows:9,sample:(s,t)=>{
    const az=(s-.5)*tau,low=Math.max(hairline(az)-.05,az*az<2.2&&az*az>1.2?.12:-9)
    return [...point(az,mix(low,PI/2-.001,t),lift*ramp(t,0,.12)),s*.9,2+layer+.96*t,.95]
  }}))
}
