export const clamp = (x,min,max) => Math.max(min,Math.min(max,x))
export const distance = (a,b) => Math.hypot(a.x-b.x,a.d-b.d)
export const bearing = (a,b) => Math.atan2(b.x-a.x,b.d-a.d)
export const point = (x,d) => ({x,d})
export const rifleHeight=1.3
export const seatedDrop=a=>a.small?.31:a.role==='child'||a.role==='sister'?.43:.596
// A braced rifleman folds lower at the hips than a passing civilian.
export const duckDrop=a=>(a.side?.78:.52)*(a.duck||0)
export const chestDrop=a=>.65*(a.duck||0)
export function random(seed) {
  return () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296)
}

// Coordinates are metres east and north. North is -Z in the renderer.
export class Field {
  constructor(width=12, end=76, start=-3) {
    this.width=width
    this.end=end
    this.start=start
    this.blocks=[]
    this.sectors=new Map()
    this.grid=new Map()
  }
  block(x,d,w,l,h=5,vaultable=false,surface='stone') {
    const block={left:x-w/2,right:x+w/2,start:d-l/2,end:d+l/2,h,vaultable,surface}
    this.blocks.push(block)
    // Include the pedestrian radius so movement only needs one bucket.
    for(let i=Math.floor((block.left-1)/16);i<=Math.floor((block.right+1)/16);i++){
      for(let j=Math.floor((block.start-1)/16);j<=Math.floor((block.end+1)/16);j++){
        const key=j*128+i
        if(!this.sectors.has(key)) this.sectors.set(key,[])
        this.sectors.get(key).push(block)
      }
    }
    return block
  }
  // What closes the top of a door. People walk under it.
  lintel(x,d,w,l,h,floor,surface){
    const block=this.block(x,d,w,l,h,false,surface)
    block.floor=floor
    ;(this.doorways??=[]).push(block)
    return block
  }
  // Nothing grows here: a yard that is swept, a floor laid by a chapter.
  sweep(x,d,w,l,yaw=0){
    const swept=this.swept??=[]
    if(!swept.some(at=>at[0]===x && at[1]===d && at[2]===w && at[3]===l)) swept.push([x,d,w,l,yaw])
  }
  // Somebody is going to stand or kneel here, so no bush may grow over it.
  stand({x,d}){
    const key=Math.round(d*2)*8192+Math.round(x*2)
    if(!(this.stands??=new Map()).has(key)) this.stands.set(key,{x,d})
  }
  open(x,d,r=.34) {
    const nearby=r>1?this.blocks:this.sectors.get(Math.floor(d/16)*128+Math.floor(x/16))
    return Math.abs(x)<=this.width-r && d>=this.start+r && d<this.end-r &&
      !nearby?.some(b=>!b.destroyed && !b.floor && x>b.left-r && x<b.right+r && d>b.start-r && d<b.end+r)
  }
  ground(p){
    return this.elevation?this.elevation(p.x,p.d):0
  }
  rise(a,b){
    return this.elevation?this.ground(b)-this.ground(a):0
  }
  // With a corner allowance, a mover who clips the end of a wall slips
  // around it instead of stopping dead against a few centimetres of stone.
  move(p,dx,dd,corner=0) {
    let stride=1
    if(this.elevation){
      const slope=(this.elevation(p.x+dx,p.d+dd)-this.ground(p))/(Math.hypot(dx,dd)||1)
      stride=clamp(1-slope*.72,.55,1.05)
      dx*=stride
      dd*=stride
    }
    const alongX=this.open(p.x+dx,p.d)
    if(alongX) p.x+=dx
    const alongD=this.open(p.x,p.d+dd)
    if(alongD) p.d+=dd
    if(corner && !(alongX && alongD)){
      if(!alongD && Math.abs(dd)>=Math.abs(dx)) this.slip(p,'x','d',dd,dx,corner)
      else if(!alongX && Math.abs(dx)>Math.abs(dd)) this.slip(p,'d','x',dx,dd,corner)
    }
    if(!alongX && !alongD && (dx||dd)) this.shed(p,Math.hypot(dx,dd))
    return stride
  }
  // Somebody who was put down with a shoulder in a wall can't take a step in
  // any direction. Let him come away from it instead of standing there for good.
  shed(p,step){
    if(this.open(p.x,p.d)) return
    for(const b of this.sectors.get(Math.floor(p.d/16)*128+Math.floor(p.x/16))??[]){
      if(b.destroyed || b.floor) continue
      const dx=p.x-Math.max(b.left,Math.min(b.right,p.x)),dd=p.d-Math.max(b.start,Math.min(b.end,p.d)),gap=Math.hypot(dx,dd)
      if(!gap || Math.max(Math.abs(dx),Math.abs(dd))>=.34) continue
      const x=p.x+dx/gap*step,d=p.d+dd/gap*step
      if(this.open(x,d,Math.min(.33,Math.max(Math.abs(dx),Math.abs(dd))-.001))) Object.assign(p,{x,d})
    }
  }
  slip(p,across,ahead,stride,drift,corner){
    const prefer=Math.sign(drift)||1
    const free=(offset,advance)=>{
      const pos={x:p.x,d:p.d}
      pos[across]+=offset
      pos[ahead]+=advance
      return this.open(pos.x,pos.d)
    }
    for(let gap=.06;gap<=corner;gap+=.06) for(const side of [prefer,-prefer]){
      if(!free(side*gap,stride) || !free(side*gap,0)) continue
      const step=side*Math.min(gap,Math.abs(stride)*.8)
      if(free(step,0)) p[across]+=step
      return
    }
  }
  vaultLanding(p,angle,approach=0){
    const dx=Math.sin(angle),dd=Math.cos(angle)
    let crossed=false
    // Walk the swept player radius, including at corners shared with taller props.
    // A sample step is shorter than the radius on either side of a thin fence.
    for(let step=1;step<=28+approach;step++){
      const x=p.x+.12*step*dx,d=p.d+.12*step*dd
      // Nobody dives through a doorway, whatever stands in front of it.
      if(this.doorways?.some(b=>x>b.left-.1 && x<b.right+.1 && d>b.start-.1 && d<b.end+.1)) return null
      if(this.open(x,d,.38)){
        if(crossed) return point(x,d)
        if(step>=8+approach) return null
        continue
      }
      const nearby=this.sectors.get(Math.floor(d/16)*128+Math.floor(x/16))
      if(!nearby) return null
      for(const block of nearby){
        if(block.destroyed || block.floor) continue
        if(x<=block.left-.38||x>=block.right+.38||d<=block.start-.38||d>=block.end+.38) continue
        if(!block.vaultable) return null
        crossed=true
      }
    }
    return null
  }
  // First intersection of a ray with collidable scenery.
  ray(x,d,y,vx,vd,vy,max=100,pad=0,impact) {
    if(this.elevation && !pad){
      y+=this.elevation(x,d)
      const surface=impact && this.shotSurface || this.elevation
      const increment=1/Math.max(.001,Math.hypot(vx,vd))
      for(let t=Math.min(increment,max);t>0;t=Math.min(t+increment,max)){
        if(y+vy*t<surface(x+vx*t,d+vd*t)){
          let lo=Math.max(0,t-increment),hi=t
          for(let i=0;i<6;i++){
            const mid=(lo+hi)/2
            if(y+vy*mid<surface(x+vx*mid,d+vd*mid)) hi=mid
            else lo=mid
          }
          max=hi
          if(impact) impact.surface=this.groundMaterial?.(x+vx*hi,d+vd*hi)??'soil'
          break
        }
        if(t>=max) break
      }
    }
    const ix=1/(vx || 1e-8), id=1/(vd || 1e-8), iy=1/(vy || 1e-8)
    const endX=x+vx*max,endD=d+vd*max
    for(let i=Math.floor(Math.min(x,endX)/16);i<=Math.floor(Math.max(x,endX)/16);i++){
      for(let j=Math.floor(Math.min(d,endD)/16);j<=Math.floor(Math.max(d,endD)/16);j++){
        const blocks=this.sectors.get(j*128+i)
        if(blocks) max=this.trace(blocks,x,d,y,ix,id,iy,max,pad,impact,vx,vd,vy)
      }
    }
    if(impact && this.overheadShot) max=this.overheadShot(x,d,y,vx,vd,vy,max,impact)
    // Keep the incident direction for debris from both player and NPC shots.
    if(impact) impact.direction={x:vx,d:vd,y:vy}
    return max
  }
  trace(blocks,x,d,y,ix,id,iy,max,pad,impact,vx,vd,vy){
    for(const b of blocks) {
      if(b.destroyed) continue
      const a=(b.left-pad-x)*ix,c=(b.right+pad-x)*ix
      const u=(b.start-pad-d)*id,v=(b.end+pad-d)*id
      const base=this.elevation&&!pad ? b.base??=this.elevation((b.left+b.right)/2,(b.start+b.end)/2) : 0
      const local=y-base
      // A hanging lamp has a floor. Feet and low shots pass beneath it.
      const low=((b.floor||0)-local)*iy,high=(b.h-local)*iy
      const enter=Math.max(0,Math.min(a,c),Math.min(u,v),Math.min(low,high))
      if(enter<max && enter<=Math.min(Math.max(a,c),Math.max(u,v),Math.max(low,high))){
        // Padded paths are movement queries and keep the full footprint.
        const hit=!pad && b.intersect ? b.intersect(x,d,local,vx,vd,vy,max) : enter
        if(hit>=max) continue
        max=hit
        if(impact){
          impact.surface=b.surface
          impact.block=b
        }
      }
    }
    return max
  }
  visible(a,b,from=1.4,to=1.3,pad=0) {
    if(!pad && this.obscured?.(a,b)) return false
    return this.ray(a.x,a.d,from,b.x-a.x,b.d-a.d,to-from+(pad?0:this.rise(a,b)),1,pad)===1
  }
  // Return an actual clear point on the player. A guard's eyes can see
  // over a rim before the lower line from the rifle clears it.
  exposedPlayer(from,p,height=1.55-duckDrop(from)){
    const target={x:p.x,d:p.d,y:p.y-.17,part:'chest'}
    if(this.visible(from,target,height,target.y)) return target
    target.y=p.y+.045
    target.part='head'
    if(this.visible(from,target,height,target.y)) return target
    // The shoulders follow the player's facing. The head is round, so
    // test its edges perpendicular to the observer's line of sight.
    const facing=bearing(from,p)
    for(const side of [-1,1]){
      target.x=p.x+side*.072*Math.cos(facing)
      target.d=p.d-side*.072*Math.sin(facing)
      if(this.visible(from,target,height,target.y)) return target
    }
    target.y=p.y-.2
    target.part='shoulder'
    for(const side of [-1,1]){
      target.x=p.x+side*.21*Math.cos(p.yaw)
      target.d=p.d-side*.21*Math.sin(p.yaw)
      if(this.visible(from,target,height,target.y)) return target
    }
    return null
  }
  nearest(x,d) {
    if(this.open(x,d,.39)) return point(x,d)
    for(let r=1;r<32;r++) for(let i=-r;i<=r;i++) for(const j of [-r,r]){
      for(const [dx,dd] of [[i,j],[j,i]]) {
        const p=point(Math.round(x)+dx,Math.round(d)+dd)
        if(this.open(p.x,p.d,.4)) return p
      }
    }
    throw Error('No navigable ground')
  }
  // Rounding at a corner can put either endpoint across a wall.
  reachableTiles(a,reach=1){
    const nearby=[]
    for(let dx=-reach;dx<=reach;dx++) for(let dd=-reach;dd<=reach;dd++){
      const candidate=point(Math.round(a.x)+dx,Math.round(a.d)+dd)
      if(this.open(candidate.x,candidate.d,.39) && this.visible(a,candidate,.1,.1,.339)){
        nearby.push(candidate)
      }
    }
    return nearby.sort((u,v)=>distance(a,u)-distance(a,v))
  }
  // Whoever has squeezed in between two things has to come out first. The gap
  // between two houses can be as long as they are.
  clearTiles(a){
    for(const reach of [1,3,7,12]){
      const tiles=this.reachableTiles(a,reach)
      if(tiles.length) return tiles
    }
    return []
  }
  // Cache a flood from each moving destination for everyone following it.
  route(a,b) {
    // Low enough to notice a river, which is only a hand's breadth high.
    if(this.visible(a,b,.1,.1,.339)) return b
    const dest=this.nearest(Math.round(b.x),Math.round(b.d))
    const key=(x,d)=>d*2048+x
    let goal=key(dest.x,dest.d)
    let alternatives
    if(this.open(b.x,b.d) && !this.visible(b,dest,.1,.1,.339)){
      // A corner can split the visible tiles into disconnected regions.
      // Seed one reverse search with every clear approach to this endpoint.
      alternatives=this.clearTiles(b)
      if(alternatives.length) goal=alternatives.map(t=>key(t.x,t.d)).join(',')
    }
    if(!this.grid.has(goal)){
      if(this.grid.size>=(this.elevation?64:14)) this.grid.delete(this.grid.keys().next().value)
      const queue=alternatives?.length?alternatives:[dest]
      const next=new Map(queue.map(t=>[key(t.x,t.d),t]))
      this.grid.set(goal,{next,queue,cursor:0})
    }
    // Grow only the part of the reverse search needed by nearby walkers.
    const search=this.grid.get(goal)
    const {next,queue}=search
    const nearby=this.clearTiles(a)
    if(!nearby.length) return a
    const origin=nearby[0]
    const start=key(origin.x,origin.d)
    // A stranded walker must not flood the entire square kilometre in one frame.
    const limit=Math.min(search.cursor+2048,32768)
    while(search.cursor<queue.length && search.cursor<limit && !next.has(start)){
      const p=queue[search.cursor++]
      for(const [dx,dd] of [[1,0],[-1,0],[0,-1],[0,1]]){
        const x=p.x+dx,d=p.d+dd,k=key(x,d)
        if(!next.has(k) && this.open(x,d,.39)){
          next.set(k,p)
          queue.push(point(x,d))
        }
      }
    }
    let p=nearby.find(tile=>next.has(key(tile.x,tile.d)))||a
    for(let i=0;i<6;i++){
      const q=next.get(key(p.x,p.d))
      if(!q) break
      if(!this.visible(a,q,.1,.1,.339)){
        // When a corner cuts off the very first step, two equally short
        // routes may join behind it. Pick the one heading toward the goal.
        if(i===0) for(const tile of nearby){
          if(next.get(key(tile.x,tile.d))===q && distance(tile,b)<distance(p,b)) p=tile
        }
        break
      }
      p=q
    }
    return p
  }
}
