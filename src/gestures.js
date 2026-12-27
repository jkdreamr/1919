// Read a nod or a shake of the head from where the player is looking. A look
// at something is one turn. An answer goes there, back, and there again.
const least={yaw:.09,pitch:.05}
export class Head {
  constructor(){this.clear()}
  clear(){this.axes={yaw:null,pitch:null}}
  read(p,clock){
    let said=null
    for(const [axis,word] of [['yaw','no'],['pitch','yes']]){
      const value=p[axis]
      const a=this.axes[axis]??={from:value,far:value,way:0,turns:[]}
      const moved=axis==='yaw'?Math.atan2(Math.sin(value-a.far),Math.cos(value-a.far)):value-a.far
      const way=Math.sign(moved)
      if(way===a.way || !a.way && Math.abs(moved)>least[axis]){
        a.far=value
        a.way=way||a.way
      }else if(way && Math.abs(moved)>least[axis]){
        a.turns.push(clock)
        a.far=value
        a.way=way
      }
      a.turns=a.turns.filter(time=>clock-time<1.7)
      if(a.turns.length>=2) said??=word
    }
    if(said) this.clear()
    return said
  }
}
