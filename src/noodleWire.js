// The key behind the paper window. Japanese wires were sent in kana, so a
// village is a rhythm: サム, the front half of Spring Hollow, is long short long
// short long, and one more long. Dong-wook sells noodles to the same tune.
const signs={サ:'-.-.-',ム:'-',カ:'.-..',キ:'-.-..',テ:'.-.--',ン:'.-.-.',ヤ:'.--',ナ:'.-.',1:'.----',2:'..---',8:'---..',0:'-----'}
const unit=.118
export const traffic=[
  {id:'rain',text:'テンキ'},{id:'persimmon',text:'カキ',day:'8'},{id:'spring',text:'サム',day:'12'},
  {id:'willow',text:'ヤナ',day:'20'},{id:'spring',text:'サム',day:'12'},{id:'rain',text:'テン'}
]
// Every stroke with its start and length, in seconds.
export function strokes(list=traffic,gap=2.6){
  const out=[]
  let t=1.2
  list.forEach((word,n)=>{
    for(const [k,part] of [word.text,word.day].entries()){
      if(!part) continue
      if(k) t+=unit*5
      for(const letter of part){
        for(const mark of signs[letter]){
          const span=unit*(mark==='-'?3:1)
          out.push({at:t,span,n,id:word.id,number:!!k,first:mark==='.'})
          t+=span+unit*1.15
        }
        t+=unit*2.8
      }
    }
    t+=gap
  })
  return Object.assign(out,{length:out.length,over:t})
}
const plan=strokes()
export class Wire {
  constructor(ops,at){
    Object.assign(this,{ops,at,down:false,word:null})
    this.t=ops.facts.wire??0
    this.i=plan.findIndex(s=>s.at>=this.t)
    if(this.i<0) this.i=plan.length
  }
  get over(){return this.t>plan.over}
  get pass(){return plan.filter(s=>s.id==='spring' && s.at+s.span<this.t).at(-1)?.n??-1}
  update(dt){
    this.t+=dt
    const {ops}=this,next=plan[this.i]
    if(next && this.t>=next.at){
      this.i++
      this.now=next
      ops.game.emit(next.span>unit*2?'dah':'dit',this.at)
    }
    const s=this.now
    this.down=!!s && this.t<s.at+s.span
    // The name, its number and a breath afterwards belong together.
    const last=s && plan.filter(q=>q.n===s.n).at(-1)
    this.word=s && this.t<last.at+last.span+1.3?s:null
    if(!this.down) ops.facts.wire=this.t
  }
}

// ---- Knocking -------------------------------------------------------------------
// Long and short presses, for as long as he keeps going. `hush` ends it.
export class Knocks {
  constructor(){this.marks=[];this.idle=0;this.t=0}
  update(input,dt,limit=1){
    this.t+=dt
    if(input.interact){
      if(!this.held) this.held=.0001,this.marks.push({at:this.t,long:false}),this.fresh=true
      this.held+=dt
      if(this.held>.25) this.marks.at(-1).long=true
      this.idle=0
    }else{
      this.held=0
      this.idle+=dt
    }
    if(!this.marks.length || this.idle<limit) return null
    const done=this.marks
    this.marks=[]
    return done
  }
  // One blow to answer with a sound, once.
  get struck(){const f=this.fresh;this.fresh=false;return !!f}
}
export const tune=marks=>marks.map(m=>m.long?'-':'.').join('')
// 1, a rest, 2: twelve. Twelve in a row is twelve as well.
export function number(marks){
  const groups=[0]
  marks.forEach((m,i)=>{
    if(i && m.at-marks[i-1].at>.72) groups.push(0)
    groups[groups.length-1]++
  })
  return groups.length===1?groups[0]:+groups.join('')
}
