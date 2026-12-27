// Two dozen people baked by art/people/faces.py. They share one topology, so
// expressions and the variation between seeds are deltas.
async function load(){
  if(typeof document==='undefined') return null
  const response=await fetch('/heads.bin?v=2')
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
  const {phase,jaw,nose,young}=style
  const amount=young?.45:1
  const roll=k=>sin(phase*(5.3+k*3.71)+k*1.9)
  return [
    amount*((jaw-.96)*3.4+.3*roll(0)), .55*roll(1), (nose-1)*3+.35*roll(2),
    .5*roll(3), .6*roll(4), .7*roll(5), .6*roll(6), .45*amount*roll(7)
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
// elevation where the hair begins, both by direction.
export function scalp(likeness){
  const {azimuths:A,elevations:E,scalps,hairlines}=heads
  const start=likeness*A*E
  function radius(az,el){
    const a=(az/tau+.5)*A, e=Math.max(0,Math.min(E-1.001,(el+.9)/(PI/2+.9)*(E-1)))
    const i=Math.floor(a), j=Math.floor(e), s=a-i, t=e-j
    const at=(x,y)=>scalps[start+y*A+((x%A)+A)%A]/64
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
export function hairstyle(name,likeness){
  if(!styles.has(name)){
    const {who,slot}=heads.hair[name]
    const points=heads[name+'Point'],skull=scalp(who),count=points.length/3
    const polar=new Float32Array(count*4)
    for(let i=0;i<count;i++){
      const x=points[i*3]/64,y=points[i*3+1]/64-150,z=points[i*3+2]/64
      const az=Math.atan2(x,z)
      let el=Math.atan2(y,Math.hypot(x,z))
      // Hair drawn back starts lower over the forehead and temples than on
      // the head these cards were combed for.
      if(name==='drawn') el-=.17*Math.max(0,cos(az*.72))*Math.max(0,1-Math.abs(el-.72)/.55)
      polar.set([az,el,Math.hypot(x,y,z),skull.radius(az,el)],i*4)
    }
    styles.set(name,{polar,count,slot,normal:heads[name+'Normal'],uv:heads[name+'UV'],index:heads[name+'Index'],far:heads[name+'Far']})
  }
  const style=styles.get(name),{polar,count}=style,skull=scalp(likeness)
  const points=new Float32Array(count*3)
  for(let i=0;i<count;i++){
    const [az,el,far,rest]=polar.subarray(i*4,i*4+4)
    const r=far+skull.radius(az,el)-rest
    points[i*3]=r*cos(el)*sin(az)
    points[i*3+1]=150+r*sin(el)
    points[i*3+2]=r*cos(el)*cos(az)
  }
  return {...style,points}
}
