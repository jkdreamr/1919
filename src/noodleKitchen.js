import {point} from './field.js'

// The one recipe in the game. Stretch it, cut it, drop it, and every time the
// foam comes up pour cold water on it. Three times up and it is done. Nothing
// on screen says so: the pot shows it and an old woman shouts it.
//
// The cook stands still and turns. Stations are metres right of him, ahead of
// him and off the ground, and he works at whatever he is looking at.
export const stations={
  board:[-.86,.74,.9],onion:[-.4,.84,.94],bowl:[0,.66,.92],chili:[.38,.84,.94],
  broth:[.72,.7,1],pot:[1.06,.34,.92],water:[1.02,-.42,.62],wipe:[-.1,1.04,.9],helper:[-1.95,1.95,1.35]
}
// Dong-wook has a small table of his own at the end of the bench.
export const side=[-1.92,1.36]
export const seats=[[-.92,1.72],[0,1.78],[.92,1.72]]
export const spot=(at,[u,v,y])=>({...point(at.x+u,at.d+v),y})
export const seatOf=(at,i)=>point(at.x+seats[i][0],at.d+seats[i][1])

export const fresh=()=>({roll:0,cuts:0,cut:0,pot:null,lifted:null,bowl:null,made:0,dirty:0})
const brim=1.18,up=.6
export const done=c=>c<2?'raw':c===2?'firm':c===3?'right':'soft'

export class Kitchen {
  constructor(ops,at){
    Object.assign(this,{ops,at})
    ops.facts.k??=fresh()
    this.knife=-9
  }
  get k(){return this.ops.facts.k}
  place(name){return spot(this.at,stations[name])}
  // Whatever he is looking straight at, and nothing else.
  aimed(){
    let best=null,most=.9
    for(const it of this.list??[]){
      const look=this.ops.gaze(it.at,it.at.y)
      if(look>most) best=it,most=look
    }
    return best
  }
  // The foam. It would be a timer bar in another game.
  boil(dt){
    const {k,ops}=this,{pot}=k
    if(!pot) return
    pot.t+=dt
    if(pot.weak>0){pot.weak-=dt;return}
    // It takes a moment to come back, and then it comes fast.
    pot.foam+=dt*(.1+.36*Math.min(1,pot.foam+.12))*(pot.slow??1)
    if(pot.foam>up && !pot.up){
      pot.up=1
      pot.rises++
      this.rose=ops.clock
    }
    if(pot.foam<brim) return
    // Over the side and into the fire.
    Object.assign(pot,{foam:0,up:0,weak:2.6,glue:1})
    k.spills=(k.spills??0)+1
    this.over=ops.clock
    ops.game.emit('hiss',this.place('pot'))
  }
  // options: what may be done now. Returns the name of what was done.
  //   guests:[{i,label}] who may be handed the bowl, helper:true to give it to Dong-wook
  //   ahead: how many portions may lie ready cut
  //   chores:true for the dirty bowls in the water behind him, whenever nothing is on the boil,
  //   and for the cloth, which is what a man picks up when he would rather not be spoken to
  work(dt,{guests=[],helper=false,only,batch=3,finish=false,ahead=3,chores=false}={}){
    const {k,ops}=this,{game}=ops,{pot,bowl,lifted}=k
    const list=[]
    this.ahead=ahead
    const add=(id,name,label,more={})=>{
      if(!only || only.includes(name)) list.push({id,at:this.place(name),label,...more})
    }
    if(k.cut<ahead && !k.roll) add('stretch','board','Stretch the dough',{time:1.15,pull:true})
    else if(k.roll) add('cut','board','Cut')
    if(!pot && !lifted && k.cut) add('drop','pot','Drop them in')
    if(pot){
      if(pot.foam>.24) add('cold','water','A gourd of cold water')
      if(pot.rises || pot.t>2.5) add('lift','pot','Lift them out')
    }
    if(!finish){
      if(lifted && !bowl) add('fill','bowl','Fill a bowl')
      if(bowl){
        if(!bowl.broth) add('ladle','broth','Broth',{time:1.2,until:.58})
        add('onion','onion','Spring onion')
        add('chili','chili','Chili')
        if(bowl.broth){
          for(const {i,label,who,reach=3.4} of guests) list.push({id:'give'+i,at:{...(who??seatOf(this.at,i)),y:1.3},label,guest:i,reach})
          if(helper) add('helper','helper','Let Dong-wook have it')
        }
      }
    }
    if(chores && !pot && !bowl){
      if(k.dirty>0) list.push({id:'scrub',at:this.place('water'),label:'Wash a bowl',time:2,hands:'wash'})
      else if(k.cut>=ahead && !k.roll) list.push({id:'wipe',at:this.place('wipe'),label:'Wipe the counter',time:2.4,hands:'wipe'})
    }
    this.list=list
    let best=this.aimed()
    // Half way through a hold the eyes may wander.
    const busy=ops.active && list.find(it=>it.id===ops.holding)
    if(busy) best=busy
    this.looking=best?.id
    // A finished tap is reported by name, whatever he looks at by then.
    const fired=list.find(it=>it.id===ops.fired)
    const it=fired??best
    this.stretching=it?.id==='stretch' && ops.active?ops.held/1.15:0
    this.pouring=it?.id==='ladle' && ops.active?ops.held/1.2:0
    game.held=bowl?{kind:'stallBowl',turn:code(bowl)}:null
    if(!it) return null
    const {id,label,at,guest,...more}=it
    if(!ops.offer(id,at,label,{reach:3.4,front:-1,height:1.05,...more})) return null
    return this.act(id,guest,batch)
  }
  act(id,guest,batch){
    const {k,ops}=this,{game}=ops,at=n=>this.place(n)
    if(id==='stretch'){k.roll=1;game.emit('cloth',at('board'))}
    if(id==='cut'){
      this.knife=ops.clock
      game.emit('chop',at('board'))
      if(++k.cuts>=4) Object.assign(k,{roll:0,cuts:0,cut:k.cut+3})
    }
    if(id==='drop'){
      const n=Math.min(k.cut,batch)
      k.cut-=n
      k.pot={n,t:0,foam:.1,rises:0,up:0,weak:0,slow:this.slow??1}
      game.emit('slosh',at('pot'))
    }
    if(id==='cold'){
      Object.assign(k.pot,{foam:0,up:0})
      this.poured=ops.clock
      game.emit('pour',at('pot'))
    }
    if(id==='lift'){
      k.lifted={n:k.pot.n,c:k.pot.rises,glue:k.pot.glue??0}
      k.pot=null
      game.emit('slosh',at('pot'))
    }
    if(id==='fill'){
      const {c,glue}=k.lifted
      k.bowl={c,glue,broth:0,onion:0,chili:0}
      if(!--k.lifted.n) k.lifted=null
      game.emit('bowl',at('bowl'))
    }
    if(id==='ladle'){
      k.bowl.broth=ops.spoiled?2:1
      game.emit('pour',at('broth'))
    }
    if(id==='scrub') k.dirty--,game.emit('ceramic',at('water'))
    if(id==='wipe') game.emit('cloth',at('wipe'))
    if(id==='onion') k.bowl.onion=Math.min(4,k.bowl.onion+1),game.emit('cloth',at('onion'))
    if(id==='chili') k.bowl.chili=Math.min(5,k.bowl.chili+1),game.emit('cloth',at('chili'))
    if(id==='helper' || guest!==undefined){
      const bowl=k.bowl
      k.bowl=null
      k.made++
      game.emit('bowl',at('bowl'))
      return {did:id==='helper'?'helper':'give',guest,bowl}
    }
    return {did:id}
  }
}
// What a bowl looks like, for the hand that holds it and the counter it stands
// on: how full, broth, onion, chili, and onion lined up along the rim.
export const code=({broth,onion,chili},left=2,rim=0)=>''+left+(broth?1:0)+Math.min(4,onion)+Math.min(5,chili)+rim
