import {Vector3} from 'three'
import {distance} from './field.js'
import {credence} from './contacts.js'
import {hindrance} from './squads.js'

// For whoever is working on the game: what everybody on the screen wants, why
// he thinks so and what is in his way. The ` key turns it on and off. main.js
// only loads this file in a development build.
const color=a=>a.side<0?'#ff9a80':a.side>0?'#9fd4ff':'#f0e2a4'
const n=x=>x.toFixed(0)

function wants(a,m){
  if(!a.hp) return 'dead'
  if(a.downed) return 'down'+(a.helper?' · help coming':'')
  if(a.side<0 && a.calm) return 'calm'+(a.notice>.05?' · notice '+a.notice.toFixed(1):'')
  if(a.side) return (m?.goal??'?')+(a.command?' · ordered':'')
  if(a.fright) return 'fright · '+(a.fright.state??'')
  if(a.manners?.scared) return 'hands up'
  if(a.manners?.listen) return 'listening'
  return a.path?.length?'walking':a.task?.goal??a.activity??a.pose??'still'
}
function because(a,m,clock){
  const e=m?.evidence
  if(!e || credence(e,clock)<.05) return ''
  return `${e.kind} ${n(e.x)},${n(e.d)} ${(clock-e.t).toFixed(1)} s ${n(credence(e,clock)*100)}%`
}
function trouble(game,a,m){
  const {clock}=game,list=[]
  if(a.stun>0) list.push('stunned')
  if(a.jam>0) list.push('stuck '+n(a.jam)+' s')
  if(m && a.side){
    const why=hindrance(game,a)
    if(why) list.push(why)
    if(m.blockedUntil>clock) list.push('shot blocked')
    if(m.retreatUntil>clock || a.retreating) list.push('falling back')
    if(m.pressure>.05) list.push('pressure '+m.pressure.toFixed(1))
  }
  return list.join(' · ')
}

export function overlay(read){
  const canvas=document.createElement('canvas'),draw=canvas.getContext('2d'),at=new Vector3()
  canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:50;display:none'
  document.body.append(canvas)
  let on=false
  function place(game,spot,height){
    at.set(spot.x,game.field.ground(spot)+height,-spot.d).project(read().view.camera)
    return at.z<1 && {x:(at.x+1)/2*canvas.width,y:(1-at.y)/2*canvas.height}
  }
  function line(game,from,to,style,dash=[]){
    const a=place(game,from,.15),b=place(game,to,.15)
    if(!a || !b) return
    draw.strokeStyle=style
    draw.setLineDash(dash)
    draw.beginPath()
    draw.moveTo(a.x,a.y)
    draw.lineTo(b.x,b.y)
    draw.stroke()
  }
  function frame(){
    if(!on) return
    requestAnimationFrame(frame)
    const {game,mode}=read()
    Object.assign(canvas,{width:innerWidth,height:innerHeight})
    if(mode!=='play' || !game?.people) return
    draw.font='12px monospace'
    draw.textAlign='center'
    for(const a of game.people){
      if(a.hidden || distance(a,game.p)>70 || !a.hp && a.down>=1) continue
      const m=a.mind,style=color(a)
      const head=place(game,a,a.downed?.7:2.05)
      if(!head) continue
      if(m && a.side && a.hp){
        if(m.evidence && credence(m.evidence,game.clock)>.05) line(game,a,m.evidence,'#ffd24a',[3,5])
        if(a.target) line(game,a,a.target,'#ff4d3d')
        if(m.step) line(game,a,m.step,'#7dff9a')
        if(m.cover) line(game,a,m.cover,'#4dc3ff',[8,4])
      }
      let from=a
      for(const to of a.path??[]) line(game,from,to,'#ffffff80',[2,4]),from=to
      if(a.waypoint) line(game,a,a.waypoint,'#ffffff')
      const text=[(a.name??a.key??a.role)+(a.unit?' '+(a.unit.id??a.unit):''),wants(a,m),because(a,m,game.clock),trouble(game,a,m)].filter(Boolean)
      text.reverse().forEach((words,i)=>{
        draw.setLineDash([])
        draw.lineWidth=3
        draw.strokeStyle='#000c'
        draw.strokeText(words,head.x,head.y-i*13)
        draw.fillStyle=style
        draw.fillText(words,head.x,head.y-i*13)
        draw.lineWidth=1.5
      })
    }
  }
  return ()=>{
    on=!on
    canvas.style.display=on?'':'none'
    frame()
  }
}
