import {bearing,clamp,distance} from './field.js'
import {barkLine,barks,voiceOf} from './barks.js'
import {takeOf} from './takes.js'

// What Jun-seo can hear, from where, and how much of it is left when it gets
// to him. This half knows the world and nothing about Web Audio, so a test
// can check that a boot on the left arrives on the left. audio.js does the rest.

// [metres at full level, how fast it falls after that, what always remains]
const carry={
  gun:[9,.92,.1],
  blast:[14,.8,.2],
  thing:[5,.95,.05],
  impact:[4,1.1,0],
  body:[4,1.1,0],
  boot:[2.2,1.25,0],
  // A pea whistle is meant to be found from across a field.
  whistle:[16,.62,.24],
  call:[7,.72,.08],
  near:[1.2,1.2,0],
  bell:[24,.6,.25]
}
const kindOf={
  enemy:'gun',ally:'gun',blast:'blast',
  fall:'body',hit:'gun',resolve:'gun',lift:'body',lower:'body',settled:'body',grasp:'body',
  whistle:'whistle',signal:'whistle',runnerWhistle:'whistle',bell:'bell',
  bowl:'body',cloth:'body',straw:'impact',ignite:'body',pottery:'thing',
  sobs:'call',cry:'call',panic:'call',crowd:'call',knock:'thing',door:'thing',ceramic:'thing'
}

export function level(kind,metres){
  const [full,fall,floor]=carry[kind]??carry.gun
  return metres<=full?1:Math.max(floor,(full/metres)**fall)
}

// Straight ahead is 0, right is 1. front is 1 ahead and -1 behind.
export function place(p,a){
  if(!a || a===p) return {pan:0,front:1,metres:0}
  const angle=bearing(p,a)-p.yaw
  const metres=distance(p,a)
  // Something at his feet is on both sides of him.
  const width=Math.min(1,metres/1.2)
  return {pan:Math.sin(angle)*width,front:1-(1-Math.cos(angle))*width,metres}
}

// Smoke hides a man but not his boots, so ask the walls, not the eyes.
export function muffled(game,a,height=1.3){
  const {field,p}=game
  if(!a || a===p) return false
  const from=a.y??height
  return field.ray(a.x,a.d,from,p.x-a.x,p.d-a.d,p.y-from+(field.elevation?field.rise(a,p):0),1)<1
}

export function underfoot(game,{x,d}){
  const {field,index}=game
  if(index===2) return 'stone'
  if((index===0||index===3) && Math.abs(x)<4 && d>-2.85 && d<3.55) return 'wood'
  const material=field.groundMaterial?.(x,d)
  if(material && material!=='soil') return material
  if(index===3 || index===6) return 'ash'
  // Off the paths at night there is nothing but last year's grass.
  return index===7 && d<-6?'grass':'step'
}

// Fires that belong to a place. In the camp everybody is leaving, two more
// have been lit and nobody sits beside them.
const camp=[{x:-2,d:3},{x:-2,d:38},{x:-2,d:71}],empty=[camp[0],{x:4.6,d:9.8},{x:-4.5,d:8.1}]
const hearths=({index,ops})=>index===7?ops?.facts.done?.includes('fire0')?empty:camp:index===4?camp:[]

// Which sound a change of state makes. Unlisted things answer for what they
// are made of, so a new kind is never silent.
const changes={
  cart:{broken:'wheel'},
  gate:{open:'creak',closed:'slam',broken:'splinter'},
  fence:{part:'slat'},
  jar:{broken:'jar'},
  lantern:{broken:'lamp'},
  barricade:{broken:'collapse'}
}
function objectSound(thing,{from,to,part}){
  if(part!==undefined) return changes[thing.kind]?.part??'slat'
  if(thing.kind==='gate' && from==='barred' && to!=='broken') return 'bar'
  const known=changes[thing.kind]?.[to]
  if(known) return known
  const {surface}=thing.blocks?.[0]??thing
  if(to==='broken') return surface==='glass'?'lamp':surface==='pottery'?'jar':surface==='stone'?'rubble':'splinter'
  return surface==='metal'?'knock':'creak'
}

const turn=2*Math.PI

export class Hearing {
  constructor(sound){
    this.sound=sound
    this.forget()
  }
  forget(){
    this.game=null
    this.tracks=new WeakMap()
    this.shots=0
    this.peak=0
    this.lastShot=-Infinity
    this.nextPass=0
    this.nextLook=0
    this.swung=0
  }
  // Everything positional leaves through here.
  play(name,a,{kind=kindOf[name]??'near',scale=1,flight=0,openBolt=false,span}={}){
    const {game}=this
    const at=place(game.p,a)
    const gain=level(kind,at.metres)*scale
    if(gain<.012) return
    const behind=a && at.metres>1.5 && kind!=='whistle' && muffled(game,a)
    this.sound.play(name,at.pan,gain,openBolt,at.metres,flight,{front:at.front,behind,span,walker:!!a})
  }

  event(game,name,a,b){
    this.game=game
    const {sound}=this
    if(!game) return sound.play(name)
    const {p,clock}=game
    if(name==='bark') return this.bark(a,b)
    if(name==='object') return this.object(a,b)
    if(name==='home') return
    if(['shot','pistol','enemy','ally'].includes(name)){
      this.shots+=name==='enemy'||name==='ally'?1/(1+distance(p,a)/60):.6
      this.lastShot=clock
    }
    const flight=name==='nearMiss' && b?distance(a,b)/720:b?.flight??a?.flight??0
    const openBolt=game.kind==='long' && (game.ammo.long===0 || name==='reload' && !!game.loadOnStroke)
    switch(name){
      case 'step': return this.play(underfoot(game,p),null)
      case 'enemy':
        if(b?.x!==undefined) this.passing(a,b)
        return this.play(name,a)
      case 'impact':{
        const thing=b?.block?.thing
        const surface=thing?.kind==='cart'?'cart':b?.surface
        return this.play(surface?'impact-'+surface:'impact',a,{kind:'impact',flight})
      }
      case 'hurt':{
        // A hit lands on him. Keep its direction but none of the distance.
        const arrest=!a && game.objective?.event==='arrest'
        const at=place(p,a)
        return sound.play('hurt',at.pan,arrest?.22:1,false,0,flight)
      }
      case 'nearMiss': return this.play(name,a,{kind:'impact',flight})
      case 'whistle':
        // His own orders carry no address. A guard's alarm does.
        return this.play(name,a===p?null:a,{kind:'whistle'})
      case 'hit':
        if(a?.dummy) return this.play('straw',a,{flight:distance(p,a)/900})
        return this.play(name,a,{flight})
      case 'runnerWhistle':
        // The runner blows a brass whistle. Nam-il only has his teeth.
        return this.play(game.ops?.facts.night?'namil':name,a,{kind:'whistle'})
      case 'rescued': case 'grief': return
      case 'fall':
        this.play(name,a,{flight})
        if(a.side) this.play('gear',a,{kind:'body',flight:flight+.31,scale:.8})
        if(!b?.animal && Math.random()<.18) this.play('call',a,{kind:'call',scale:.24,flight})
        return
      case 'settled': return this.play('lower',a)
    }
    this.play(name,a,{flight,openBolt})
  }

  // A round that misses by a few metres still cracks as it goes by, well
  // before the report catches up. That gap is how far away the rifle is.
  passing(a,end){
    const {game}=this,{p,clock}=game
    if(clock<this.nextPass) return
    const dx=end.x-a.x,dd=end.d-a.d,length=Math.hypot(dx,dd)
    if(!length) return
    const t=((p.x-a.x)*dx+(p.d-a.d)*dd)/length
    if(t<=4 || t>=length) return
    const spot={x:a.x+dx*t/length,d:a.d+dd*t/length}
    const miss=distance(p,spot)
    if(miss<.78 || miss>5) return
    this.nextPass=clock+.11
    this.play('crack',spot,{kind:'impact',scale:.75*(1-miss/6.5),flight:t/720})
  }

  object(thing,change){
    const name=objectSound(thing,change)
    const at=change.part===undefined?thing:{...thing,...partCentre(thing,change.part)}
    const flight=thing.strike && this.game.clock-thing.struckAt<.02?distance(thing.struckBy??this.game.p,thing)/720:0
    this.play(name,{x:at.x,d:at.d,y:.8},{kind:'thing',flight})
    if(name==='bar') this.play('creak',{x:at.x,d:at.d,y:.8},{kind:'thing',flight:.5})
  }

  bark(a,kind){
    const {sound,game}=this
    const line=barkLine(a,kind)
    if(!line || game.caller===a && game.queue?.length) return
    const at=place(game.p,a)
    const id=takeOf(line)?.[0]
    if(id!==undefined) sound.shout(id,a,at.pan,level('call',at.metres),{front:at.front,behind:muffled(game,a,1.5),metres:at.metres})
    return line
  }

  // Once a frame: boots, breath, a body dragged over gravel, and how much
  // fighting there is to hear in the distance.
  follow(game,dt){
    if(game!==this.game){
      this.forget()
      this.game=game
      this.ready=false
    }
    if(!(dt>0) || !game.p) return
    const {sound}=this,{p,clock}=game
    this.boots(game,dt)
    this.breathe(p)
    this.haul(game,dt)
    for(const at of hearths(game)){
      const {pan,metres}=place(p,at)
      const loud=level('near',metres*.4)
      if(loud>.05) sound.loop('fire',at,pan,.55*loud)
    }
    const {facts}=game.ops??{}
    sound.hour=facts?.dawn?'dawn':facts?.night?'night':undefined
    sound.track?.(a=>{
      const at=place(p,a)
      return [at.pan,level('call',at.metres)]
    })
    this.shots*=Math.exp(-dt/4)
    const heat=1-Math.exp(-this.shots/5)
    this.peak=Math.max(heat,this.peak*Math.exp(-dt/20))
    const quiet=clock-this.lastShot
    sound.heat=heat
    // After the last round the birds take a while to come back.
    sound.hush=this.peak>.3 && quiet>1.6?clamp(1-(quiet-7)/6,0,1)*Math.min(1,(quiet-1.6)/1.2):0
    sound.yaw=p.yaw
    if(game.fighting && !this.ready){
      this.ready=true
      sound.warm?.(calls(game))
    }
    if(clock<this.nextLook) return
    this.nextLook=clock+.4
    let shut=0
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4
      if(game.field.ray(p.x,p.d,1.7,Math.sin(angle),Math.cos(angle),0,9)<9) shut++
    }
    sound.enclosure=shut/8
  }

  boots(game,dt){
    const {p}=game
    if(game.held==='lantern' && p.speed>1.2){
      this.swung+=p.speed*dt
      if(this.swung>1.5){this.swung=0;this.play('handle',null,{scale:.8})}
    }
    const near=[]
    for(const a of game.people){
      if(!a.hp || a.hidden || !a.side || a.down || a.carriedBy || a.draggedBy) continue
      const track=this.tracks.get(a)
      if(!track){this.tracks.set(a,{x:a.x,d:a.d,gone:Math.random()*.7,speed:0});continue}
      const step=Math.hypot(a.x-track.x,a.d-track.d)
      Object.assign(track,{x:a.x,d:a.d})
      if(step>2){track.gone=0;continue}
      track.speed+=(step/dt-track.speed)*(1-Math.exp(-dt*8))
      track.gone+=step
      const range=distance(p,a)
      if(range<(a.side<0?26:9) && track.gone>.72+.13*Math.min(track.speed,4)) near.push([range+(a.side<0?0:8),a,track])
    }
    near.sort((u,v)=>u[0]-v[0])
    for(const [,a,track] of near){
      track.gone=0
      // Six pairs of boots are all anyone can tell apart.
      if(near.length>6 && near.findIndex(n=>n[1]===a)>5) continue
      const pace=clamp(track.speed/3.6,.25,1.15)
      this.play(underfoot(game,a),a,{kind:'boot',scale:(a.side<0?1.25:.42)*(.35+.65*pace)*(1-.5*(a.duck||0))})
    }
  }

  breathe(p){
    const phase=(p.breath%turn+turn)%turn
    const last=this.phase??phase
    this.phase=phase
    if(p.hp<=0) return
    const strain=clamp((p.effort-.24)/.62,0,1)
    if(!strain) return
    const crossed=at=>last<at && phase>=at && phase-last<1
    // The chest rises with the sights, so the breath and the sway agree.
    const span=turn/(2.19+2.46*p.effort)
    if(crossed(turn*.7)) this.sound.play('inhale',0,.35+.65*strain,false,0,0,{span:span*.4})
    if(crossed(turn*.2)) this.sound.play('exhale',0,.4+.6*strain,false,0,0,{span:span*.46,hurt:p.hp<45})
  }

  // A man's heels over gravel. The bed follows the speed and every heave
  // of the shoulders adds its own scrape.
  haul(game,dt){
    const pairs=[]
    const body=game.hauling
    if(body) pairs.push([body,game.p])
    for(const a of [game.rescue?.carrier,...game.people]){
      if(a?.dragging && a.hp && !pairs.some(pair=>pair[0]===a.dragging)) pairs.push([a.dragging,a])
    }
    for(const [person] of pairs.slice(0,2)){
      let track=this.tracks.get(person)
      if(!track) this.tracks.set(person,track={x:person.x,d:person.d,gone:0,speed:0})
      const step=Math.hypot(person.x-track.x,person.d-track.d)
      Object.assign(track,{x:person.x,d:person.d})
      if(step>2) continue
      track.speed+=(step/dt-track.speed)*(1-Math.exp(-dt*7))
      track.gone+=step
      const at=place(game.p,person)
      const loud=level('body',at.metres)*Math.min(1,track.speed/1.1)
      if(loud>.02) this.sound.loop('drag',person,at.pan,loud*(person.carriedBy?.45:1))
      if(track.gone>.62){
        track.gone=0
        this.play('scrape',person,{kind:'body',scale:person.carriedBy?.4:.9})
      }
    }
  }
}

function partCentre(thing,i){
  const block=thing.blocks[i]
  return block?{x:(block.left+block.right)/2,d:(block.start+block.end)/2}:{}
}

// The calls the people in this fight could make, nearest voices first.
function calls(game){
  const voices=new Set(game.people.filter(a=>a.hp && a.side && !a.hidden)
    .sort((a,b)=>distance(a,game.p)-distance(b,game.p)).slice(0,14).map(voiceOf))
  return [...voices].flatMap(name=>Object.values(barks[name]).flat())
    .map(line=>takeOf(line)?.[0]).filter(id=>id!==undefined)
}
