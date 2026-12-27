// Where nothing grows: under roofs, floors, mats and furniture, round whatever
// a chapter puts down, on trodden paths and in yards that somebody sweeps. The
// first four are read off the scenery as it is built, so that no list has to be
// kept. For a swept yard a chapter calls field.sweep(x,d,w,l,yaw).
const cell=.25,key=(i,j)=>(j+4096)*8192+i+4096
const never=new Set(['shade','furrow','gravel','cobble','rock','crop','reed','granite','straw'])
const roofs=new Set(['tile','thatch','tent','awning','shortAwning','campCanvas'])
// How much room a thing on the ground takes, by what it is.
const room={mat:1.15,table:.75,cauldron:.75,press:.85,heap:.8,tub:.6,board:.55,stack:.6,sack:.5,rifles:.7,fall:.6,hole:.85}

export class Clearings {
  constructor(){
    Object.assign(this,{floors:new Set(),paths:new Set(),known:new Map(),version:0,next:0})
  }
  // The scenery's own pieces, as they are placed.
  shape(type,x,y,d,w,h,l,yaw=0,pitch=0,roll=0){
    if(type==='road'){
      if(w<5) this.clear(x,d,w,l,yaw,0,this.paths)
      return
    }
    if(never.has(type)) return
    // What a tilted piece covers, seen from above.
    const cp=Math.abs(Math.cos(pitch)),sp=Math.abs(Math.sin(pitch)),cr=Math.abs(Math.cos(roll)),sr=Math.abs(Math.sin(roll))
    const wide=w*cr+h*sr,deep=l*cp+(w*sr+h*cr)*sp,tall=(w*sr+h*cr)*cp+l*sp
    if(roofs.has(type) || wide>.24 && deep>.24 && y-tall/2<.6) this.clear(x,d,wide,deep,yaw)
  }
  clear(x,d,w,l,yaw=0,margin=.08,into=this.floors){
    const c=Math.cos(yaw),s=Math.sin(yaw),a=w/2+margin,b=l/2+margin
    const wide=Math.abs(a*c)+Math.abs(b*s),deep=Math.abs(a*s)+Math.abs(b*c)
    for(let i=Math.floor((x-wide)/cell);i<=Math.floor((x+wide)/cell);i++) for(let j=Math.floor((d-deep)/cell);j<=Math.floor((d+deep)/cell);j++){
      const u=(i+.5)*cell-x,v=(j+.5)*cell-d
      if(Math.abs(u*c+v*s)<=a+.05 && Math.abs(v*c-u*s)<=b+.05) into.add(key(i,j))
    }
    this.version++
  }
  // `r` is how far a clump leans over its root. Tall ones keep off the paths.
  has(x,d,r=0,tall=false){
    const at=(x,d)=>{
      const k=key(Math.floor(x/cell),Math.floor(d/cell))
      return this.floors.has(k) || tall && this.paths.has(k)
    }
    return at(x,d) || r>0 && (at(x-r,d) || at(x+r,d) || at(x,d-r) || at(x,d+r))
  }
  // Whatever has been put down since the last look, near enough to be seen.
  look({ops,field},now){
    if(now<this.next && now>this.next-2) return
    this.next=now+.4
    for(const [x,d,w,l,yaw] of field.swept?.slice(this.swept??0)??[]) this.clear(x,d,w,l,yaw)
    this.swept=field.swept?.length??0
    const put=(id,x,d,size)=>{
      const place=x.toFixed(1)+','+d.toFixed(1)
      if(this.known.get(id)===place) return
      this.known.set(id,place)
      this.clear(x,d,size,size)
    }
    for(const [id,{look,x,d,y}] of ops?.decor??[]) if(!(y>.6)) put(id,x,d,2*(room[look]??.3))
    for(const [i,{x,d,y,kind}] of (field.props??[]).entries()) if(x!=null && !(y>.6)) put('prop'+(kind??i)+x.toFixed(1)+d.toFixed(1),x,d,.5)
  }
}

// The same ground as a gardener sees it: no plant where nothing may grow.
export const tended=(field,clearings)=>Object.assign(Object.create(field),{of:field,clearings,
  open:(x,d,r)=>!clearings.has(x,d) && !field.tidy?.(x,d) && field.open(x,d,r)})

// Weeds and barley that belong to the map are sown before any floor is laid.
// Each blade is three triangles that start at its root. Straw that somebody
// spread in a tent isn't wild, and stays.
export function mow({indices,positions,wild=[]},clearings){
  const kept=[]
  for(let i=0;i<indices.length;i+=9){
    const root=indices[i]*3
    if(!wild.some(([from,to])=>i>=from && i<to) || !clearings.has(positions[root],-positions[root+2])) for(let j=0;j<9;j++) kept.push(indices[i+j])
  }
  return kept
}
