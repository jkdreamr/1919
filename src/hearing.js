import {bearing,clamp,distance} from './field.js'
import {barkLine,barks,cries,lastWords,throatOf,voiceOf} from './barks.js'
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
  // Somebody who runs after him is all he listens for.
  heel:[4.2,1,.04],
  // A pea whistle is meant to be found from across a field.
  whistle:[16,.62,.24],
  call:[7,.72,.08],
  // Pain carries further than orders do.
  cry:[10,.7,.07],
  near:[1.2,1.2,0],
  bell:[24,.6,.25],
  // The ground carries a horse a long way before anybody sees it.
  hoof:[7,.85,.05]
}
const kindOf={
  enemy:'gun',ally:'gun',gun:'gun',blast:'blast',gunFeed:'thing',gunReady:'thing',gunHot:'thing',knocked:'thing',butt:'body',stab:'body',throw:'body',swing:'body',
  fall:'body',cough:'call',coughLast:'call',collapse:'blast',hit:'gun',resolve:'gun',lift:'body',lower:'body',settled:'body',grasp:'body',
  whistle:'whistle',signal:'whistle',runnerWhistle:'whistle',bell:'bell',
  gallop:'hoof',hoof:'hoof',snort:'hoof',
  bowl:'body',cloth:'body',straw:'impact',ignite:'body',pottery:'thing',
  sobs:'call',cry:'call',panic:'call',crowd:'call',buk:'call',gong:'call',knock:'thing',door:'thing',ceramic:'thing'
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
const hearths=({index,ops,road})=>index===7?ops?.facts.done?.includes('fire0')?empty:camp:index===4?road?[camp[0],camp[2]]:camp:
  index===2&&ops?.facts.blaze?[{x:0,d:-1.7,big:ops.facts.blaze}]:[]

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
  const {surface}=thing.blocks?.[0]??thing
  if(thing.kind==='gate' && from==='barred' && to!=='broken') return surface==='metal'?'lock':'bar'
  const known=changes[thing.kind]?.[to]
  if(known) return known
  if(to==='broken') return surface==='glass'?'lamp':surface==='pottery'?'jar':surface==='stone'?'rubble':'splinter'
  return surface==='metal'?'knock':'creak'
}

const turn=2*Math.PI

// Answers to an order, and which way the danger comes from.
const vital=new Set(['flankLeft','flankRight','ack','cannot','noshot','empty','pinned','grenade','throw','ours','charge','gunUp'])

export class Hearing {
  // options.reduced leaves the breath and the fall and takes the screams away.
  constructor(sound,options={}){
    this.sound=sound
    this.options=options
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
    this.owed={}
    this.voiceUntil=this.shoutUntil=-Infinity
    this.last={}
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
    if(name==='cry') return this.cry(a,b)
    if(name==='home') return
    if(['shot','pistol','enemy','ally','gun'].includes(name)){
      this.shots+=name==='gun'?.2:name==='enemy'||name==='ally'?1/(1+distance(p,a)/60):.6
      this.lastShot=clock
    }
    const flight=name==='nearMiss' && b?distance(a,b)/720:b?.flight??a?.flight??0
    const openBolt=game.kind==='long' && (game.ammo.long===0 || name==='reload' && !!game.loadOnStroke)
    switch(name){
      case 'step': return this.play(underfoot(game,p),null)
      case 'enemy':
        if(b?.x!==undefined) this.passing(a,b)
        return this.play(name,a)
      case 'gun':
        this.passing(a,b)
        return this.play(name,game.manning===a?null:a)
      case 'knocked': return this.play(name,a,{scale:.35+.65*b})
      case 'buk': case 'gong': return this.play(name,a,{scale:b})
      // Nobody makes a sound about it. It is only that the gun has stopped.
      case 'gunOut': case 'gunEmpty': return
      case 'ringing': return sound.deafen?.(a,this.options.reduced?.3:1)
      case 'inhaled': return this.play('inhale',null,{span:.38,scale:.7})
      case 'released': return this.play('exhale',null,{span:.9,scale:.8})
      case 'throw': case 'swing': case 'pin': return this.play(name,a===p?null:a)
      case 'impact':{
        const thing=b?.block?.thing
        const surface=thing?.kind==='cart'?'cart':b?.surface
        return this.play(surface?'impact-'+surface:'impact',a,{kind:'impact',flight})
      }
      case 'hurt':{
        // A hit lands on him. Keep its direction but none of the distance.
        const arrest=!a && game.objective?.event==='arrest'
        const at=place(p,a)
        sound.play('hurt',at.pan,arrest?.22:1,false,0,flight)
        // He is no braver than the rest of them.
        const own=cries['Jun-seo']
        if(b && own && Math.random()<.55) this.utter(p,this.options.reduced?own.breath:own.hit,'hit',flight+.03)
        return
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
      case 'rescued': return
      case 'grief':
        // Nobody came. It goes out of him without a sound worth the name.
        return this.utter(a,cries[throatOf(a)]?.breath,'breath')
      case 'fall':
        this.play(name,a,{flight})
        if(a.side) this.play('gear',a,{kind:'body',flight:flight+.31,scale:.8})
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
    if(name==='bar' || name==='lock') this.play('creak',{x:at.x,d:at.d,y:.8},{kind:'thing',flight:.5})
  }

  // Somebody is hit. Most of them only lose their breath. Four in ten of those
  // who drop are heard, on either side, and never two voices on top of each other.
  // The ones that were held back make the next one likelier, so a long fight
  // comes out even without anybody being able to count along.
  cry(a,{kind,flight=0}){
    if(a.dummy) return
    const throat=cries[throatOf(a)]
    if(!throat) return
    const {game,options}=this,{clock}=game
    if(options.reduced){
      if(kind!=='instant') this.utter(a,throat.breath,'breath',flight)
      return
    }
    const busy=clock<this.voiceUntil && this.speaker!==a
    if(kind==='hit'){
      if(Math.random()<.5) this.utter(a,busy?throat.breath:throat.hit,busy?'breath':'hit',flight)
      return
    }
    const side=a.side<0?'them':'us'
    const owed=this.owed[side]=Math.min(1.6,(this.owed[side]??0)+.4)
    if(kind==='instant') return
    if(Math.random()>=owed || busy) return this.utter(a,throat.breath,'breath',flight)
    this.owed[side]-=1
    // Now and then there is time for a word.
    if(kind==='death' && Math.random()<.16) return this.say(a,flight+.5)
    this.utter(a,throat.death,'death',flight)
  }
  // Never the same take twice running, from anybody.
  utter(a,takes,kind,flight=0){
    if(!takes?.length) return
    const fresh=takes.filter(([id])=>id!==this.last[kind])
    const take=(fresh.length?fresh:takes)[Math.floor(Math.random()*(fresh.length||takes.length))]
    this.last[kind]=take[0]
    this.voice(take,a,kind,flight)
  }
  say(a,flight=0){
    const line=lastWords(a),take=takeOf(line)
    if(!take) return
    this.voice(take,a,'words',flight)
    return line
  }
  voice([id,length=1],a,kind,flight){
    const at=place(this.game.p,a),{clock}=this.game
    // Half a breath after the last one is over, and longer after a scream.
    if(kind!=='breath'){
      this.speaker=a
      this.voiceUntil=Math.max(this.voiceUntil,clock+flight+Math.max(kind==='death'||kind==='words'?1.6:0,length+.25))
    }
    const scale={breath:.5,hit:.8,moan:.62}[kind]??1
    this.sound.cry?.(id,a,at.pan,level('cry',at.metres)*scale,{front:at.front,behind:muffled(this.game,a,a.down?.4:1.4),metres:at.metres,flight,kind})
  }
  // A man who is down calls out until somebody gets to him.
  waiting(game){
    const {clock,rescue}=game
    if(this.options.reduced) return
    const left=game.people.filter(a=>a.downed && a.hp>0 && !a.hidden)
    if(rescue?.unresolved && rescue.wounded.hp && !game.hauling && !left.includes(rescue.wounded)) left.push(rescue.wounded)
    let said
    for(const a of left){
      let wait=this.tracks.get(a)
      if(!wait?.moan) this.tracks.set(a,wait={...wait,moan:clock+2.6+Math.random()*2,times:0})
      // Only from close enough to do something about it.
      if(distance(a,game.p)>24) continue
      const held=a.carriedBy || a.draggedBy || distance(a,game.p)<1.5 ||
        game.people.some(b=>b!==a && b.hp>0 && !b.downed && b.side===a.side && b!==rescue?.carrier && distance(a,b)<1.5)
      if(held){wait.moan=Math.max(wait.moan,clock+3);continue}
      if(clock<wait.moan) continue
      // Nobody talks over a conversation the player is meant to follow.
      if(game.queue?.length || game.silence<1.5 || clock<this.voiceUntil || clock-(this.moaned??-9)<6){wait.moan=clock+.7;continue}
      this.moaned=clock
      // After three he saves his breath. A voice that never stops is only noise.
      wait.moan=clock+(wait.times>1?26:8)+Math.random()*5
      const {moan}=cries[throatOf(a)]??{}
      if(wait.times++%3===1 || !moan) said=this.say(a)
      else this.utter(a,moan,'moan')
    }
    return said
  }

  // One shout at a time, and none across the story, unless the player has to
  // know it this second. What nobody can follow is better not said at all.
  bark(a,kind){
    const {sound,game}=this,{clock}=game
    if(!vital.has(kind) && (game.queue?.length || game.silence<.5 || clock<this.shoutUntil || clock<this.voiceUntil)) return
    const line=barkLine(a,kind)
    if(!line || game.caller===a && game.queue?.length) return
    const at=place(game.p,a)
    if(at.metres>32) return
    this.shoutUntil=clock+(takeOf(line)?.[1]??1.2)+1.4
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
    const heard=this.waiting(game)
    for(const at of hearths(game)){
      const {pan,metres}=place(p,at)
      const loud=at.big?(.5+at.big)*level('call',metres):level('near',metres*.4)
      if(loud>.05) sound.loop('fire',at,pan,.55*loud)
    }
    const {facts}=game.ops??{}
    sound.hour=facts?.dawn||facts?.hour==='dawn'?'dawn':facts?.night||facts?.hour==='night'?'night':undefined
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
    if(clock<this.nextLook) return heard
    this.nextLook=clock+.4
    sound.throng=throng(game)
    let shut=0
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4
      if(game.field.ray(p.x,p.d,1.7,Math.sin(angle),Math.cos(angle),0,9)<9) shut++
    }
    sound.enclosure=shut/8
    return heard
  }

  boots(game,dt){
    const {p}=game
    if(game.held==='lantern' && p.speed>1.2){
      this.swung+=p.speed*dt
      if(this.swung>1.5){this.swung=0;this.play('handle',null,{scale:.8})}
    }
    const near=[]
    for(const a of game.people){
      const boots=a.side<0 || a.loud || a.hunting
      if(!a.hp || a.hidden || !a.side && !boots || a.riding || a.down || a.carriedBy || a.draggedBy) continue
      const track=this.tracks.get(a)
      if(!track){this.tracks.set(a,{x:a.x,d:a.d,gone:Math.random()*.7,speed:0});continue}
      const step=Math.hypot(a.x-track.x,a.d-track.d)
      Object.assign(track,{x:a.x,d:a.d})
      if(step>2){track.gone=0;continue}
      track.speed+=(step/dt-track.speed)*(1-Math.exp(-dt*8))
      track.gone+=step
      const range=distance(p,a)
      if(range<(boots?26:9) && track.gone>.72+.13*Math.min(track.speed,4)) near.push([range+(boots?0:8),a,track])
    }
    near.sort((u,v)=>u[0]-v[0])
    for(const [,a,track] of near){
      track.gone=0
      // Six pairs of boots are all anyone can tell apart.
      if(near.length>6 && near.findIndex(n=>n[1]===a)>5) continue
      const pace=clamp(track.speed/3.6,.25,1.15)
      this.play(underfoot(game,a),a,{kind:a.hunting?'heel':'boot',scale:(a.side<0||a.loud||a.hunting?1.25:.42)*(.35+.65*pace)*(1-.5*(a.duck||0))})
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

// A murmur needs people to come from. This is how many are standing about and
// talking within earshot, 0 for a handful and 1 for a full street.
export function throng(game){
  const {ops}=game
  if(game.panic!==undefined || game.fighting || game.pursuit>0 || ops?.stealth || ops?.facts.hour==='night' || ops?.facts.night) return 0
  let n=0
  for(const list of [game.people,game.crowd,game.locals]) for(const a of list??[]){
    if(a.side || !(a.hp>0) || a.hidden || a.down || a.fright || a.afraid || a.captive) continue
    n+=clamp(1-(distance(a,game.p)-6)/26,0,1)
  }
  // A street goes quiet for whoever has something to say.
  return clamp((n-10)/24,0,1)*(game.queue?.length?.4:1)
}

function partCentre(thing,i){
  const block=thing.blocks[i]
  return block?{x:(block.left+block.right)/2,d:(block.start+block.end)/2}:{}
}

// The cries and calls the people in this fight could make. A scream that has
// to be fetched first comes too late, so those are asked for before the talk.
function calls(game){
  const near=game.people.filter(a=>a.hp && a.side && !a.hidden)
    .sort((a,b)=>distance(a,game.p)-distance(b,game.p)).slice(0,14)
  const hurt=[...new Set(near.map(throatOf))].flatMap(name=>Object.values(cries[name]??{}).flat()).map(([id])=>id)
  return hurt.concat([...new Set(near.map(voiceOf))].flatMap(name=>Object.values(barks[name]).flat())
    .map(line=>takeOf(line)?.[0]).filter(id=>id!==undefined))
}
