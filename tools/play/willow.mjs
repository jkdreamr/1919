// What a person does in Willow Hollow that the general visitor doesn't: stand
// still to listen, keep hold of a hand, look each of them in the face.
import {distance,point} from '../../src/field.js'

export function finalPlayer({tae='take',order=['pupils','yuns','rice'],dig=true,rude=false,patient=false,hold=true}={}){
  return (game,me,plan)=>{
    const {ops,p}=game,{facts}=ops,event=game.step?.event,action=game.action
    const hot=ops.enemies.filter(a=>!a.calm && distance(a,p)<50).length
    const press=()=>{
      if(!action || hot) return false
      if(action.time) Object.assign(plan,{interact:!ops.spent,go:null,face:action.at})
      else if(!(me.time-me.lastTap<.6)) plan.tap='KeyE',me.lastTap=me.time
      return true
    }
    // Somebody who came for the story stops walking while people talk.
    if(patient && game.queue.length && !hot && !ops.stealth) return Object.assign(plan,{go:null}) && true
    if(event==='listen'){
      plan.run=false
      // Walk a bit, stop, listen.
      if(me.time%9<3.5 && !facts.lid) plan.go=null
      if(!ops.goal && !facts.lid) plan.go=me.time%9<3.5?null:point(facts.time.listen<14?0:-7,16.6)
      if(action?.id==='lid') return press()
    }
    if(event==='dishes' && action?.id==='grab' && !rude) return true
    if(event==='boots'){
      plan.run=false
      if(p.d>44) plan.crouch=true
      if(facts.search>0 && facts.search<3) return hold && action?.id==='hand'?press():false
    }
    if(event==='notebook'){
      const him=ops.who('taesik')
      if(tae==='take'){if(action?.id==='take') return press()}
      else if(facts.met && !facts.answer && !game.queue.length){
        if(tae==='leave') plan.go=point(-1,66),plan.face=null
        else Object.assign(plan,{go:null,face:him,fight:'halt',shoot:him})
      }
      if(action?.id==='take') return true
    }
    if(event==='school'){
      if(p.x>9.4 && p.d>73) plan.crouch=true
      const next=['bonggu','buni','geumsun'].find(name=>facts.shutter && !facts.saved.includes(name))
      if(next && !facts.lift){
        Object.assign(plan,{go:point(12,74.2),near:.5})
        if(distance(p,plan.go)<1.4) plan.face=ops.who(next)
        if(action?.id?.startsWith('lift-')) return press()
      }
    }
    if(event==='late' && !dig && facts.beside) plan.go=point(0,123)
    if(event==='ford' && action?.id?.startsWith('send-')){
      const next=order.find(id=>facts.over?.[id]==='waiting')??'last'
      if(action.id==='send-'+next) return press()
      return true
    }
    if(event==='ford' && facts.held && !hot){
      const next=[...order,'last'].find(id=>facts.over?.[id]==='waiting')
      const going=Object.values(facts.over).includes('going')
      const lead={pupils:'teacher',yuns:'makmother',rice:'bokrye',last:'bereaved'}[next]
      if(next && !going) plan.go=point(ops.who(lead).x,ops.who(lead).d),plan.face=plan.go
      else if(!facts.broken) plan.go=point(0,135.4)
    }
    if(event==='count' && facts.gaveBook && !facts.roof){
      const list=['bonggu','geumsun','buni','teacher','makdong','makmother','granny','bokrye','millgirl','miller','okbun','bereaved']
      const next=list.map(name=>ops.who(name)).find(a=>a?.hp && !a.hidden && a.d>155 && !(a.lift<-1) && !facts.counted.includes(a.key))
      if(next){
        plan.go=distance(p,next)>4?point(next.x,next.d):null
        plan.near=3.6
        plan.face=next
        return true
      }
    }
    if(event==='back' || event==='roof'){
      if(p.d>136) plan.run=true
      if(event==='roof' && p.d>45.3 && !facts.has || p.d>46) plan.crouch=event==='roof'
    }
    if(event==='run') plan.run=true,plan.fight=false
    return event==='run'
  }
}
