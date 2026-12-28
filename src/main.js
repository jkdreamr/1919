import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/noto-serif-kr/400.css'
import './style.css'
import {View} from './view.js'
import {speechPose} from './acting.js'
import {Advice} from './advice.js'
import {Vector3} from 'three'
import {Mission} from './mission.js'
import {Mountains} from './withdrawal.js'
import {canSee} from './attention.js'
import {Raid,raid} from './raid.js'
import {raidSave,readRaidSave} from './raidSave.js'
import {after,carried,mapOf,meanings,opening,order,titleOf,titles} from './campaign.js'
import {namesOf,openBook} from './book.js'
import {Front,fronts,fastBonus,seriesTime,Breakthrough,breakthrough} from './front.js'
import {prepareHands} from './handMesh.js'
import {chapters,promise,stageOf,stepOf} from './story.js'
import {historyEntries} from './history.js'
import {distance,bearing,clamp} from './field.js'
import {callName,nameOf} from './squadNames.js'
import {Sound} from './audio.js'
import {Hearing} from './hearing.js'
import {ahead,airtime,takeOf} from './takes.js'
import {lines as raidLines} from './raidLines.js'
import {paintMap,paintValley} from './map.js'
import {streamX} from './relief.js'
import {districtAt,riverX} from './districts.js'
import {rainfall} from './nature.js'
import {atFeet,fuse,threatening} from './grenades.js'
import {strikeTarget} from './melee.js'
import {Gamepad} from './gamepad.js'

const $=id=>document.getElementById(id)
const canvas=$('film'), menu=$('menu')
const defaults={sensitivity:1,quality:1,scale:0,master:.78,music:.75,effects:.85,dialogue:1,subtitles:2,still:false,reduced:false,invert:false}
const read=key=>{
  try{return JSON.parse(localStorage.getItem('forgotten-1-'+key))}catch{return null}
}
let persistent=true
function store(key,data){
  try{localStorage.setItem('forgotten-1-'+key,JSON.stringify(data))}
  catch{persistent=false}
}
const savedOptions=read('settings')
const options={...defaults,difficulty:'resistance',fov:65,guide:true,toggleAim:false,ultra:false,...savedOptions}
const sound=new Sound(),hearing=new Hearing(sound,options)
let checkpoint=read('save')
if(checkpoint?.opening) checkpoint=readRaidSave(checkpoint)
else if(!chapters[checkpoint?.index] || stageOf(checkpoint)<0) checkpoint=null
let view
try{
  if(!savedOptions){
    const probe=document.createElement('canvas').getContext('webgl2',{powerPreference:'high-performance'})
    const info=probe?.getExtension('WEBGL_debug_renderer_info')
    if(info && /SwiftShader|llvmpipe|software rasterizer/i.test(probe.getParameter(info.UNMASKED_RENDERER_WEBGL))){
      Object.assign(options,{quality:0,scale:.5})
    }
    probe?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  view=new View(canvas,options)
}catch(error){
  $('load').style.fontSize='26px'
  $('load').textContent='1919 requires WebGL 2. Enable graphics acceleration and reload.'
  throw error
}
let game,mode='home',time=0,elapsed=0,pausedFrom,hit=0
let nextPage=null,press=false,aim=false
let advancing
// Once somebody has turned a few lines himself, or has read it over a handful of
// conversations and lets people finish, the reminder goes away.
let turned=read('turned')||0,reminded=read('reminded')||0
// The same goes for the map. The name of a place shows as he walks into it.
let mapped=read('mapped')||0,place,placeAt=0
let slowed=read('slowed')||0,slowing=false
const keys=new Set()
function settings(){
  if(game) game.difficulty=options.difficulty
  sound.volume(options.master,options.music,options.effects,options.dialogue)
  document.body.classList.toggle('still',options.still)
  store('settings',options)
}
settings()
function clearInput(){
  keys.clear()
  advancing=null
  press=aim=false
}
function screen(name,content='',style='panel'){
  mode=name
  elapsed=0
  clearInput()
  menu.className=style
  menu.dataset.screen=name
  menu.innerHTML=content?'<article>'+content+'</article>':''
  menu.scrollTop=0
  $('dialogue').hidden=true
  $('dialogue').classList.remove('meal')
  $('hud').hidden=name!=='play'
  $('black').style.transition=''
  $('black').style.opacity=0
  $('hud').style.opacity=1
  curtained=false
  leaving=0
  $('injury').style.opacity=0
  if(!['loading','play'].includes(name)) freeMouse()
}
const btn=(label,action,extra='')=>'<button data-do="'+action+'" '+extra+'>'+label+'</button>'
const back=(target='back')=>btn('Back',target,'class="back"')
const nav=items=>'<nav>'+items.join('')+'</nav>'
const controls=[
  ['Move','W A S D'],['Look','Mouse or arrow keys'],['Interact','E'],['Tie fence, give aid or knock','Hold E'],['Advance line / skip exchange','Tap / hold F'],
  ['Write with chalk','S / D or hold E'],['Pass a copy to a merchant','E'],['Raise the Korean flag','Hold left mouse'],['Sprint','Hold Shift'],['Crouch','Hold C'],['Jump or vault a fence or crate','Space'],['Fire','Left mouse'],
  ['Slide','C while sprinting'],['Aim','Right mouse'],['Hold breath, or slow time in Front Lines','Aim + Shift'],['Throw a grenade','G, or hold to aim it'],['Strike up close','F'],['Man a machine gun','E'],['Reload','R'],['Front Lines quick reload','Tap R in the gold band'],
  ['Call squad to hold here','H'],['Send squad ahead','V'],['Request covering fire','Z'],
  ['Peek over low cover','Hold C + right mouse'],['Signal a recruited merchant','Face the seller + X'],['Direct squad fire','Aim at a soldier + X'],
  ['Send a rifleman to flank','Aim at a soldier + B'],
  ['Send the courier','1 or 2 at supper'],['Switch','Q or 1 / 2'],['District map','M'],['Pause','Esc or P']
]
function home(){
  pausedFrom=null
  sound.pause(false)
  sound.scene(-1)
  sound.combat(false)
  sound.stopLine()
  game=null
  const saved=checkpoint?.opening?{part:checkpoint.part==='rest'?'Chapter VI':'Spring 1920',name:raid.name}:checkpoint && chapters[checkpoint.index]
  const resume=saved?btn('Continue<small>'+saved.part+' · '+saved.name+'</small>','continue'):''
  const petals=Array.from({length:13},(_,i)=>
    '<i style="--x:'+(42+i*23%63)+'vw;--duration:'+(13+i%7)+'s;--delay:-'+(i*3.7)+'s"></i>'
  ).join('')
  screen('home','<div class="petals" aria-hidden="true">'+petals+'</div>'+
    '<header class="brand"><h1>1919</h1><h2>THE FORGOTTEN</h2><p lang="ko">잊혀진 사람들</p></header>'+
    nav([resume,btn('New Game','new'),
      btn('Quick Battle <small>Breakthrough · 40 s</small>','breakthrough'),
      btn('Front Lines <small>Battles</small>','fronts'),
      btn('Chapter Selection','chapters'),btn('Historical Archive','archive')])+
    '<footer>'+btn('Settings','settings')+btn('Controls','controls')+btn('Credits','credits')+'</footer>'+
    '<aside><strong>Adults 21+</strong> &nbsp; Graphic violence, torture themes, massacres and the death of a child.<br>Fictional characters and missions inspired by historical events.'+
    (persistent?'':'<br>Storage unavailable. Progress lasts for this visit.')+'</aside>','home')
}
function chapterMenu(){
  const entries=titles.map(({level,part,name,scene})=>{
    const current=checkpoint && (checkpoint.opening?level==='raid' && checkpoint.part==='rest':checkpoint.index===level||level==='raid' && [7,11].includes(checkpoint.index))
    return btn('<img src="/scenes/'+scene+'.webp" alt="">'+
      '<small>'+part+'</small><span>'+name+'</span>'+(current?'<em>Saved</em>':''),'level'+level)
  })
  screen('chapters','<h2>Chapter Selection</h2><p>Starting a chapter replaces your checkpoint.</p>'+
    nav(entries)+back(),'panel chapters')
}
function frontMenu(){
  const types=['Rally','Dispatch','Escort','Retreat','Sprint']
  const entries=fronts.map((front,i)=>{
    const best=read('front'+i)
    const fast=read('fast'+i)||0
    const record=best?'Best '+formatTime(best):'Play'
    return btn('<img alt="" src="/scenes/front'+i+'.webp">'+
      '<small>'+types[i]+'</small><span>'+front.name+'</span><p>'+front.brief+'</p>'+
      '<strong>'+record+' &nbsp; ›</strong>'+(best?'<em>'+fast+' / '+front.steps.length+' fast stages</em>':''),'deploy'+i)
  })
  const best=read('seriesBest')
  const record=best?' · Best '+formatTime(best):''
  const fastest=read('breakthroughBest')
  const iron=read('ironBest')
  const rushRecord=fastest?' · Best '+formatTime(fastest):''
  screen('fronts','<h2>Front Lines</h2><p>Fictional battles · Manchuria, 1920</p>'+
    '<div class="series">'+btn('The Stolen Orders &nbsp; ›','raid')+'<span>Two men are down in the road. Get them home.</span></div>'+
    nav(entries)+'<div class="series">'+btn('Breakthrough'+rushRecord+' &nbsp; ›','breakthrough')+
    '<span>40 seconds. Three straight hits earn covering fire. Reach a flag under cover for up to 22 HP, or sprint or slide through for up to 40 HP and speed.</span></div>'+
    '<div class="series">'+btn('Iron Run'+(iron?' · Best '+formatTime(iron):'')+' &nbsp; ›','iron')+
    '<span>Breakthrough with one health bar. No healing at flags or between shots. Sprint through for speed.</span></div>'+
    '<div class="series">'+btn('Run all five'+record+' &nbsp; ›','series')+
    '<span>One clock. Retries count. Each fast stage takes 2 seconds off your time.</span></div>'+
    back(),'panel battles')
}
function pause(){
  if(!['loading','play'].includes(mode)) return
  pausedFrom={mode,elapsed}
  sound.pause(true)
  pauseMenu()
}
function pauseMenu(){
  const restart=game.front===breakthrough?'Restart Run':'Restart Checkpoint'
  const skip=game.part==='road'?btn('Skip to 1919','level0'):''
  screen('paused','<h2>Paused</h2><p>'+game.chapter.name+'</p>'+nav([btn('Resume','resume'),btn(restart,'continue'),skip,btn('Settings','settings'),btn('Controls','controls'),btn('Main Menu','home')]))
}
// A controller presses the same keys.
const pad=new Gamepad({
  key(code,on){document.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,key:code==='Escape'?'Escape':'',bubbles:true}))},
  trigger(on){
    press=on
    if(on) game?.trigger()
  },
  aim(on){aim=on}
})
// The browser says that the mouse is free a moment after it was let go. By
// then he may have pressed Restart, and that is no reason to pause again.
let letGo=false
function freeMouse(){
  if(!document.pointerLockElement) return
  letGo=true
  document.exitPointerLock()
}
function capture(){
  if(document.pointerLockElement||!canvas.requestPointerLock) return
  const fallback=()=>{
    try{canvas.requestPointerLock()?.catch(()=>{})}catch{ /* Keyboard look remains available. */ }
  }
  try{
    canvas.requestPointerLock({unadjustedMovement:true})?.catch(error=>{
      if(error.name==='NotSupportedError') fallback()
    })
  }catch{fallback()}
}
function page(name){
  if(name==='map' && mode==='play' && mapped<2) store('mapped',++mapped)
  if(name==='map' && mode==='play' && game.mountain && !game.locked){
    pausedFrom={mode,elapsed}
    sound.pause(true)
    screen('map','<div class="atlas"><canvas id="region"></canvas></div>'+
      '<div class="legend"><h2>'+game.chapter.name+'</h2><p>'+game.objective.title+'</p><p>'+game.hint+'</p>'+
      '<small>North ↑ · Green dots are the people walking with you.</small>'+btn('Back · M','resume')+'</div>','map')
    paintValley($('region'),game)
    return
  }
  if(name==='map' && mode==='play' && game.field.districts && !game.locked && !game.front){
    pausedFrom={mode,elapsed}
    sound.pause(true)
    screen('map','<div class="atlas"><canvas id="region"></canvas></div>'+
      '<div class="legend"><h2>'+game.chapter.name+'</h2><p>'+(game.objective.title??'')+'</p>'+
      '<small>North ↑ &nbsp; · &nbsp; Red ring: where you are needed</small>'+btn('Back · M','resume')+'</div>','map')
    paintMap($('region'),game)
    return
  }
  if(name==='home') return home()
  if(name==='back') return pausedFrom?pauseMenu():home()
  if(name==='resume'){
    if(pausedFrom.mode==='loading') prepareScene()
    else screen(pausedFrom.mode)
    elapsed=pausedFrom.elapsed
    pausedFrom=null
    sound.pause(false)
    capture()
    return
  }
  if(name==='fronts') return frontMenu()
  if(name==='raid') return screen('briefing','<h3>Manchuria · 1920</h3><h2>The Stolen Orders</h2>'+
    '<p>A Japanese column is moving on your independence army camp. Man-su and Deok-jae went out for the rice cart, and now they can’t get back.</p>'+
    nav([btn('Launch raid','launchRaid'),back()]),'chapter')
  if(name==='launchRaid') return deploy(raid)
  if(name==='breakthrough') return deploy(breakthrough)
  if(name==='iron') return deploy(breakthrough,{iron:true})
  if(name==='practice'){
    if(game.p.hp<=0) return deploy(breakthrough,{retry:game})
    game.continuePractice()
    screen('play')
    capture()
    return
  }
  if(name==='series') return deploy(fronts[0],{series:{results:[],lost:0,retries:0}})
  if(name==='nextFront') return deploy(fronts[game.series.results.length],{series:game.series})
  if(name.startsWith('deploy')) return deploy(fronts[Number(name.slice(6))])
  if(name==='continue' && game?.front){
    if(game.front===breakthrough) return deploy(breakthrough,{iron:game.iron})
    const {front,stage,checkpointTime,splits,series}=game
    if(series){
      series.lost+=game.runTime-checkpointTime
      series.retries++
    }
    return deploy(front,{stage,elapsed:checkpointTime,splits,series,opening:!!game.campaign,world:game.saved,part:game.part,carry:game.carry,tries:(game.tries??0)+1})
  }
  if(name==='continue' && checkpoint?.opening) return deploy(raid,{...checkpoint,opening:true})
  if(name==='continue'&&checkpoint) return start(checkpoint.index,checkpoint)
  if(name==='new' && checkpoint) return screen('campaign','<h2>New Game</h2>'+
    '<p>This replaces your checkpoint.</p>'+nav([btn('Begin','opening'),btn('Skip the opening','level0'),back()]),'chapter')
  if(name==='new'||name==='opening'){
    for(const key of ['road','raidOutcome']) store(key,null)
    return deploy(raid,{opening:true,part:'road'})
  }
  if(name==='levelraid') return resumeRaid({known:[]})
  if(name.startsWith('level')) return start(Number(name.slice(5)))
  if(name==='chapters') return chapterMenu()
  if(name==='controls') return screen(name,'<h2>Controls</h2>'+(pad.active?pad.controls:controls).map(([key,text])=>'<div class="row"><span>'+key+'</span><span>'+text+'</span></div>').join('')+back())
  if(name==='archive') return screen(name,'<h2>Historical Archive</h2>'+nav(historyEntries.map((e,i)=>btn(e.title,'doc'+i)))+back())
  if(name==='interlude') return interlude(...lastCard)
  if(name.startsWith('doc')){
    const e=historyEntries[Number(name.slice(3))]
    const origin=mode==='interlude'?'interlude':'archive'
    return screen(name,'<h2>'+e.title+'</h2><h3>'+e.date+'</h3>'+photo(e)+'<p>'+e.body+'</p>'+
      e.links.map(l=>'<a href="'+l.url+'" target="_blank" rel="noopener noreferrer">'+l.title+'</a>').join('')+back(origin))
  }
  if(name==='credits') return screen(name,'<h2>Credits</h2><h3>1919 · The Forgotten</h3><p>Concept and creative direction by DreamR. Original writing, art, music and programming by Devin with AI assistance. Korean and Japanese dialogue generated with Supertonic 3 and Qwen3-TTS preset voices. Fictional dialogue, characters and events.</p>'+
    '<h3>Recordings</h3><p>Crying by @JeanMyna_VA. Cries by JohnsonBrandEditing and Archeos, compiled by congusbongus. Edited for distance and space.</p>'+
    '<h3>Archive and production</h3><p>Photographs from Columbia University Libraries. Surface scans from Poly Haven. Three.js and Vite. Cormorant Garamond and Noto Serif KR.</p><a href="/credits.txt" target="_blank" rel="noopener">Sources and licenses</a>'+back())
  if(name==='settings'){
    const row=(title,key,control)=>'<label class="row">'+title+control.replace('FIELD','data-setting="'+key+'"')+'</label>'
    const range=(title,key,min,max)=>row(title,key,'<span><output>'+settingValue(key)+'</output><input FIELD type="range" min="'+min+'" max="'+max+'" step=".05" value="'+options[key]+'"></span>')
    const select=(title,key,values)=>row(title,key,'<select FIELD>'+values.map(([id,label])=>'<option value="'+id+'" '+(id===(key==='quality' && options.ultra?3:options[key])?'selected':'')+'>'+label+'</option>').join('')+'</select>')
    const check=(title,key)=>row(title,key,'<input FIELD type="checkbox" '+(options[key]?'checked':'')+'>')
    screen(name,'<h2>Settings</h2><div class="preferences"><section><h3>Input &amp; display</h3>'+range('Look sensitivity','sensitivity',.2,3)+
      select('Difficulty','difficulty',[['story','Story'],['resistance','Resistance'],['veteran','Veteran']])+
      select('Vertical FOV','fov',[55,60,65,70,75,80,85].map(value=>[value,value+'°']))+
      select('Graphics','quality',[[0,'Low'],[1,'Medium'],[2,'High'],[3,'Ultra']])+select('Resolution','scale',[[0,'Auto'],[.5,'50%'],[.7,'70%'],[.85,'85%'],[1,'100%']])+
      '</section><section><h3>Audio</h3>'+range('Master volume','master',0,1)+range('Music','music',0,1)+range('Effects','effects',0,1)+
      range('Voices','dialogue',0,1)+
      '</section><section><h3>Accessibility</h3>'+select('Subtitles','subtitles',[[2,'Bilingual'],[1,'English'],[0,'Off']])+check('Objective marker','guide')+check('Toggle aim','toggleAim')+check('Invert vertical look','invert')+check('Reduced motion','still')+check('Reduced violence','reduced')+'</section></div>'+back(),'panel settings')
  }
  if(name==='next'&&nextPage) nextPage()
}
function settingValue(key){
  return key==='sensitivity'?options[key].toFixed(2)+'×':Math.round(options[key]*100)+'%'
}
menu.addEventListener('input',e=>{
  const key=e.target.dataset.setting
  if(!key) return
  if(key==='quality'){
    options.ultra=e.target.value==='3'
    options.quality=Math.min(2,Number(e.target.value))
  }else if(key==='difficulty') options.difficulty=e.target.value
  else options[key]=e.target.type==='checkbox'?e.target.checked:Number(e.target.value)
  settings()
  if(key==='scale'||key==='quality') view.resize()
  if(e.target.type==='range') e.target.previousElementSibling.textContent=settingValue(key)
  if(key==='quality' && view.art){
    view.relight()
    view.scene.traverse(o=>{
      if(o.material) o.material.needsUpdate=true
    })
  }
})
menu.addEventListener('click',e=>{
  const action=e.target.closest('button')?.dataset.do
  if(!action) return
  sound.start()
  sound.play('click')
  page(action)
})
function photo(e){
  return e.image?'<img src="'+e.image+'" alt="'+e.caption+'"><small>'+e.caption+'</small>':''
}
// Blood flung in from the edge the way it really lands: one ragged blot, then
// ever finer specks in the same direction. The middle of the picture stays clear.
function injury(){
  const canvas=$('drops')
  const ctx=canvas.getContext('2d'),{width,height}=canvas
  const dot=(x,y,r,stretch,angle)=>{
    ctx.beginPath()
    ctx.ellipse(x,y,r*stretch,r,angle,0,Math.PI*2)
    ctx.fill()
  }
  ctx.clearRect(0,0,width,height)
  for(let i=0;i<5;i++){
    const side=Math.random()<.5?-1:1,top=Math.random()<.4
    const x=top?width*(.5+side*(.2+Math.random()*.3)):width*(.5+side*.5)
    const y=top?0:height*(.15+Math.random()*.8)
    const aim=Math.atan2(height*.5-y,width*.5-x)+(Math.random()-.5)*1.1
    const size=height*(.009+Math.random()*.012)
    ctx.fillStyle='#360303'
    for(let j=0;j<16;j++) dot(x+(Math.random()-.5)*size*4,y+(Math.random()-.5)*size*4,size*(.35+Math.random()*.8),1+Math.random()*.5,Math.random()*3)
    for(let j=0;j<70;j++){
      const far=Math.random()**1.7,angle=aim+(Math.random()-.5)*(.9-.5*far)
      const reach=size*2+far*height*.24
      ctx.fillStyle=j%3?'#4a0504':'#2e0303'
      dot(x+Math.cos(angle)*reach,y+Math.sin(angle)*reach,Math.max(.6,size*.34*Math.random()**2*(1.15-far)),1+far*2.2,angle)
    }
  }
}
// Track bearings in world space so turning toward a shot moves its arc
// to the top of the reticle. Group repeated rounds from the same side.
function incoming(source,hit){
  const angle=bearing(game.p,source)
  const arcs=game.incoming??=[]
  const same=arcs.find(arc=>Math.cos(arc.angle-angle)>.84)
  if(same){
    if(!hit && same.hit && same.until>game.clock) return
    arcs.splice(arcs.indexOf(same),1)
  }
  if(arcs.length>=3) arcs.shift()
  arcs.push({angle,hit,until:game.clock+(hit?1.8:.6)})
}
function showIncoming(){
  const ring=$('bearing')
  const arcs=game.incoming
  ring.hidden=!arcs?.length
  if(ring.hidden) return
  for(let i=arcs.length-1;i>=0;i--){
    if(arcs[i].until<=game.clock) arcs.splice(i,1)
  }
  while(ring.childElementCount>arcs.length) ring.lastChild.remove()
  arcs.forEach((arc,i)=>{
    const mark=ring.children[i]||ring.appendChild(document.createElement('div'))
    mark.classList.toggle('miss',!arc.hit)
    mark.style.opacity=Math.min(1,(arc.until-game.clock)*3)
    mark.style.transform='rotate('+(arc.angle-game.p.yaw)+'rad)'
  })
}
// What the hands of somebody with a controller notice.
const thumps={shot:[.55,.7,.09],pistol:[.3,.6,.07],gun:[.6,.5,.06],hurt:[.9,.6,.24],butt:[.7,.4,.12],nearMiss:[0,.35,.05]}
function felt(name,a){
  if(options.still || !game) return
  if(name==='blast') return pad.shake(1.4-distance(game.p,a)/18,.7-distance(game.p,a)/30,.34)
  if(name==='gun' && !game.manning) return
  if(thumps[name]) pad.shake(...thumps[name])
}
// A sound or a spark that fails must not stop the soldier who caused it halfway
// through his step.
function event(...what){
  try{happened(...what)}catch(error){reportError(error)}
}
function happened(name,a,b){
  if(name==='save'){
    checkpoint=a
    store('save',a)
    return
  }
  if(name==='combat') return sound.combat(a)
  // a is the speaker, b the kind listed at the top of squads.js.
  if(name==='bark' || name==='cry') return overhear(hearing.event(game,name,a,b),a)
  if(name==='street'){
    if(!game || mode!=='play') return
    const pan=Math.sin(bearing(game.p,a)-game.p.yaw)
    const gain=1/(1+.43*distance(game.p,a))
    if(b.includes('|')){
      if(!game.exchange.answered) sound.cacheLine(takeOf(game.exchange.reply)?.[0])
      sound.neighbor(takeOf(b)?.[0],a,pan,.68*gain)
      overhear(b,a)
    }else sound.play(b,pan,.32*gain)
    return
  }
  if(name==='wave'){
    if(a===2 && game && b) sound.play('patrol',Math.sin(bearing(game.p,b)-game.p.yaw),.55)
    return
  }
  if(name==='hit'){
    hit=a.hp ? .15 : .23
    $('reticle').classList.toggle('resolved',!a.hp)
  }
  if(name==='hurt' && a && game) incoming(a,true)
  if(name==='nearMiss' && b && game) incoming(b,false)
  if(name==='hurt'&&!options.reduced) injury()
  view.effect(name,a,b)
  felt(name,a)
  if(name==='blood'||name==='nightfall') return
  hearing.event(game,name,a,b)
}
function formatTime(t){
  return Math.floor(t/60)+'∶'+String(Math.floor(t%60)).padStart(2,'0')+'.'+Math.floor(t*10)%10
}
// Compile the opening view behind the chapter card. Dialogue, movement
// and scored time start together on the first playable frame.
let firstDraw,openingFence,submittedAt,cardFor=0
function openingPending(){
  if(!openingFence) return false
  const gl=view.renderer.getContext()
  // Poll once per animation frame without stalling input or the browser.
  if(performance.now()-submittedAt<1200 && gl.clientWaitSync(openingFence,0,0)===gl.TIMEOUT_EXPIRED) return true
  gl.deleteSync(openingFence)
  openingFence=null
  return false
}
// Back to the crossroads, with the men in the road as this player left them.
function resumeRaid(carry){
  const world=read('road')
  const kept=world?.version===2 && world.stage===1 && world.part==='rest'
  deploy(raid,kept?{opening:true,stage:1,splits:[{seconds:0}],world,carry}:{opening:true,part:'whole',carry})
}
const titled=(name,means)=>'<h2>'+name+'</h2>'+(means?'<em>'+means+'</em>':'')
function prepareScene(){
  if(openingFence) view.renderer.getContext().deleteSync(openingFence)
  openingFence=null
  firstDraw=false
  cardFor=0
  // The card he has just read stays where it is until the next picture is
  // ready. Nobody needs the same title twice.
  if(mode==='interlude'){
    const card=menu.querySelector('article')
    for(const node of card.querySelectorAll('button,.reading')) node.style.visibility='hidden'
    mode=menu.dataset.screen='loading'
    elapsed=0
    return clearInput()
  }
  let place='Loading',title=game.chapter.name,brief=''
  if(game.front===raid){
    place='Manchuria · Spring 1920'
    title=game.part==='road'?'':raid.name
    if(!game.stage) brief=raid.opening
  }else if(game.index===7 || game.index===11){
    place='Manchuria · Spring 1920'
    title=game.stage?game.objective.title:game.index===11?'That evening':'Later that night'
  }else if(!game.front){
    // From the road in 1920 the story goes back to where it began.
    place=game.index===0 && !game.stage && read('road')?'One year earlier':game.chapter.date
    brief=game.stage?game.objective.title:game.chapter.stakes
  }
  if((!game.front || game.campaign) && !game.stage && mode!=='dead') cardFor=brief?Math.max(3.4,1+brief.length/24):2.2
  screen('loading','<small role="status">'+place+'</small>'+titled(title,!game.front && meanings[game.index])+(brief?'<p>'+brief+'</p>':''),'arrival')
}
function deploy(front,{stage=0,elapsed=0,splits=[],series,retry,opening=false,iron=false,world,part,carry,tries}={}){
  pausedFrom=null
  sound.pause(false)
  sound.stopLine()
  sound.scene(front.index)
  sound.combat(true)
  // Practice after a death starts partway through the roster.
  const replay=front===breakthrough && game?.front===front && !retry && !game.practice && firstDraw
  const field=replay?view.restartBreakthrough():view.load(front.index,front.barricades)
  if(front===raid) game=new Raid(field,event,stage,elapsed,splits,world,part)
  else if(front===breakthrough) game=new Breakthrough(field,event,retry,iron)
  else game=new Front(field,front,event,stage,elapsed,splits,tries)
  game.series=series
  game.difficulty=options.difficulty
  if(front===raid){
    sound.warm(Object.values(raidLines).map(line=>takeOf(line)?.[0]))
  }
  if(opening){
    game.campaign=true
    game.carry=carry
    saveOpening()
  }
  const pace=front===breakthrough?read(game.iron?'ironPace':'breakthroughPace'):read('pace'+fronts.indexOf(front))
  if(Array.isArray(pace) && pace.length===front.steps.length && pace.every(Number.isFinite)){
    game.bestPace=pace
  }
  hit=0
  prepareScene()
  capture()
}
function saveOpening(){
  event('save',raidSave(game))
}
function splitLabel(split){
  if(split.extracted) return 'Fighter clear'
  if(split.flanked) return 'Flanked'
  if(split.chain) return 'Running handoff ×'+split.chain
  if(game.front.relay) return split.early?'On time':'Late'
  if(!split.early) return 'Held the line'
  if(game.index===5) return 'Delivered early'
  if(game.index===6) return 'Patrol averted'
  return 'Quick work'
}
function paceDelta(leg,elapsed){
  if(!game.bestPace) return ''
  const delta=elapsed-game.bestPace[leg]
  if(Math.abs(delta)<.05) return ' · Even with best'
  return ' · '+Math.abs(delta).toFixed(1)+' s '+(delta<0?'ahead':'behind')
}
function seriesResults(fast){
  const series=game.series
  series.results.push({time:game.runTime,fast})
  const total=seriesTime(series)
  const completed=series.results.length
  const finished=completed===fronts.length
  const previous=read('seriesBest')
  const record=finished && (!previous || total<previous)
  if(record) store('seriesBest',total)
  const rows=series.results.map(({time,fast},i)=>
    '<div class="row"><span>'+fronts[i].name+'</span><span>'+formatTime(time)+
    (fast?' &nbsp; −'+(fast*fastBonus)+' s':'')+'</span></div>').join('')
  const retries=series.retries?'<div class="row"><span>Retries · '+series.retries+
    '</span><span>+'+formatTime(series.lost)+'</span></div>':''
  const status=record?' · New best':previous?' · Best '+formatTime(previous):''
  const next=finished?btn('Run all five again','series'):btn('Next battle · '+fronts[completed].name,'nextFront')
  screen('victory','<h2>'+(finished?'All five battles complete':game.front.name)+'</h2>'+
    '<p>'+game.front.finish+'</p>'+rows+retries+'<h3>'+formatTime(total)+status+'</h3>'+
    '<p>'+completed+' / '+fronts.length+' battles · 2 seconds saved per fast stage</p>'+
    nav([next,btn('Front Lines','fronts'),btn('Main Menu','home')]))
}
function finishBreakthrough(){
  const won=game.splits.length===breakthrough.steps.length
  const modeKey=game.iron?'iron':'breakthrough'
  const best=read(modeKey+'Best')
  const record=won && !game.practice && (!best || game.runTime<best)
  if(record){
    store(modeKey+'Best',game.runTime)
    let time=0
    store(modeKey+'Pace',game.splits.map(split=>time+=split.seconds))
  }
  const title=won?(game.iron?'Iron Run':'Breakthrough'):game.p.hp<=0?'You fell':'Time ran out'
  const score=game.practice?'Practice · Unranked':formatTime(Math.min(game.runTime,breakthrough.limit))+
    (record?' · New best':best?' · Best '+formatTime(best):'')
  const practice=won?'':btn(game.p.hp<=0?'Practice from flag '+(game.stage+1):'Keep playing in practice','practice')
  const flags=game.splits.length+' / '+breakthrough.steps.length+' flags'
  const rushes=game.splits.filter(split=>split.rush).length
  screen(won?'victory':'dead','<h2>'+title+'</h2><p>'+flags+' · '+rushes+' rushed under fire</p>'+
    '<p>'+game.shots+' shots · '+game.hits+' hits · Best streak '+game.bestStreak+'</p>'+
    '<h3>'+score+'</h3>'+
    nav([btn('Run again',modeKey),practice,btn('Front Lines','fronts'),btn('Main Menu','home')]))
}
function finishRaid(){
  const west=game.first<0
  const record=west?'raidWest':'raidEast'
  const best=read(record)
  const improved=!best || game.runTime<best
  if(improved) store(record,game.runTime)
  sound.combat(false)
  if(game.campaign){
    if(game.part==='road'||game.part==='rest' && game.stage===1){
      store('road',game.saved)
      return start(0)
    }
    store('raidOutcome',game.outcome)
    // Straight on into the same evening, without a card in between.
    const carry={...game.carry,raid:game.outcome}
    const next=after('raid')
    return start(next,opening(next,carry),carry.known,carry.destination)
  }
  const {manSu,deokJae,namIl,namIlFell,fallen=[],orders,savedBy}=game.outcome
  const both=manSu==='home' && deokJae==='home'
  const way={squad:'You drew their fire',gate:'You opened the gate',player:'You carried him in'}[savedBy]
  const pair=both?(way||'You held the road')+'. Man-su and Deok-jae came home.':
    deokJae==='home'?'Deok-jae came home. Man-su didn’t.':manSu==='home'?'Man-su came home. Deok-jae didn’t.':'Man-su and Deok-jae never came home.'
  const scout=namIl==='lost'?namIlFell?'Nam-il died on the road.':'Nam-il was taken north.':namIl==='hurt'?'Nam-il limped in on Dong-wook’s arm.':'Nam-il walked in on his own feet.'
  const paper=orders==='intercepted'?'The orders never reached the Japanese post.':'The Japanese post read the orders before you did.'
  const men=fallen.length?(fallen.length===1?'One rifleman':fallen.length+' riflemen')+' did not come home.':''
  screen('victory','<h2>The Stolen Orders</h2><p>'+pair+' '+scout+' '+paper+' '+men+'</p>'+
    '<h3>'+(west?'Nam-il':'The orders')+' first · '+formatTime(game.runTime)+
    (improved?' · New best':' · Best '+formatTime(best))+'</h3>'+
    '<p>'+game.hits+' hits in '+game.shots+' shots · '+game.losses+' lost</p>'+
    nav([btn('Raid again','raid'),btn('Front Lines','fronts'),btn('Main Menu','home')]))
}
function finishFront(){
  const i=fronts.indexOf(game.front)
  const previous=read('front'+i)
  const best=Math.min(previous||Infinity,game.runTime)
  store('front'+i,best)
  if(best===game.runTime){
    let elapsed=0
    store('pace'+i,game.splits.map(split=>elapsed+=split.seconds))
  }
  const fast=game.splits.filter(split=>split.early).length
  const record=read('fast'+i)||0
  if(fast>record) store('fast'+i,fast)
  if(game.series) return seriesResults(fast)
  const perfectRelay=game.front.relay && game.chain===game.splits.length
  const goal=perfectRelay?'Unbroken relay · All four handoffs at a sprint':
    fast===game.splits.length?'All stages completed early':fast+' / '+game.splits.length+' fast stages'
  const result=!previous?'First finish':best<previous?'New best · '+formatTime(previous-best)+' faster':'Best '+formatTime(best)
  let elapsed=0
  const legs=game.splits.map((split,i)=>{
    elapsed+=split.seconds
    return '<div class="row"><span>'+game.front.steps[i].title+'</span><span>'+
      splitLabel(split)+' · '+formatTime(split.seconds)+paceDelta(i,elapsed)+'</span></div>'
  }).join('')
  screen('victory','<h2>'+game.front.name+'</h2><p>'+game.front.finish+'</p>'+
    legs+'<h3>'+formatTime(game.runTime)+' · '+result+'</h3><p>'+goal+'</p>'+
    nav([btn('Next battle · '+fronts[(i+1)%fronts.length].name,'deploy'+((i+1)%fronts.length)),
      btn('Play again','deploy'+i),btn('Front Lines','fronts'),btn('Main Menu','home')]))
}
function start(index,save,invited,destination){
  pausedFrom=null
  sound.pause(false)
  sound.scene(mapOf(index))
  sound.stopLine()
  sound.combat(false)
  if(!save?.stage){
    for(const line of chapters[index].intro.slice(0,4)) sound.cacheLine(takeOf(line)?.[0])
  }
  // In-progress saves made on the old pass retain their original geography.
  const mountain=index===5 && (!save || save.mountain)
  const field=view.load(mapOf(index),mountain?'mountains':chapters[index].ground??false)
  if(field.scenery?.ready){
    field.scenery.loading=true
    const finish=()=>{field.scenery.loading=false}
    field.scenery.ready.then(finish,finish)
  }
  game=mountain?new Mountains(field,event,save,invited,destination,options.difficulty):
    new Mission(field,index,event,save,invited,destination)
  game.difficulty=options.difficulty
  sound.house(game.inHouse)
  hit=0
  prepareScene()
  capture()
}
function speakerMix(actor,line=game.lastLine){
  if(!actor) return [0,1]
  const range=distance(game.p,actor)
  // Beside him a voice is nearly in the middle. Across a field it has a place.
  const pan=Math.sin(bearing(game.p,actor)-game.p.yaw)*(.45+.4*clamp((range-2)/14,0,1))
  if(game.front===raid) return [pan,clamp(12/(range+4),.45,1)]
  // Projected orders carry across the square. Ordinary conversation fades
  // as Jun-seo walks away, with extra attenuation through walls.
  const shout=/[!！]/.test(line?.split('|')[1]) || actor===game.tags.guard4 || actor===game.tags.officer || actor===game.tags.lookout ||
    game.index===2 && actor===game.tags.guard
  const reach=shout?32:14
  const clear=canSee(game,game.p,actor) || actor.down && game.field.visible(game.p,actor,game.p.y,.45)
  const gain=clamp((reach-range)/(reach-3),0,1)
  return [pan,actor.hidden?0:gain*(clear?1:.45)]
}
// Whatever else is said within earshot has a caption, too, as long as nobody
// in the story is speaking.
function overhear(line,actor){
  if(!line) return
  Object.assign(game,{overheard:line,overheardFrom:actor,overheardUntil:game.clock+airtime(line)})
}
// Which way to turn to see who is talking, once he is out of the picture.
function sideOf(actor){
  if(!actor || actor===game.p || distance(actor,game.p)<.8) return ''
  const turn=bearing(game.p,actor)-game.p.yaw,angle=Math.atan2(Math.sin(turn),Math.cos(turn))
  const half=Math.atan(Math.tan(view.camera.fov*Math.PI/360)*view.camera.aspect)
  return Math.abs(angle)<half?'':angle<0?'left':'right'
}
function subtitle(line){
  const shown=line||(game.clock<game.overheardUntil?game.overheard:'')
  if(sound.pendingLine && game.voiceWait>=1.5) sound.stopLine()
  const visible=!!shown && !!options.subtitles
  const changed=game.lastLine!==line
  game.mouth=changed?0:sound.articulation()
  game.speechPose=!changed && sound.line && game.speaker && line
    ? speechPose(sound.line,line,sound.ctx.currentTime) : null
  if(!game.exchange && (sound.nearby||sound.pendingNeighbor)) sound.stopNeighbor()
  if(sound.nearby){
    const {actor}=sound.nearby
    const pan=Math.sin(bearing(game.p,actor)-game.p.yaw)
    sound.followSpeaker(pan,.68/(1+.43*distance(game.p,actor)),sound.nearby)
    actor.chatter=sound.articulation(sound.nearby)
  }
  if(!changed && game.speaker && sound.line) sound.followSpeaker(...speakerMix(game.speaker))
  const named=$('speaker'),side=visible?sideOf(line?game.speaker:game.overheardFrom):''
  if(!changed && named.className!==side) named.className=side
  if(!changed && visible===!$('dialogue').hidden && game.lastShown===shown) return
  game.lastShown=shown
  const [speaker,original,en]=(shown||'').split('|')
  const active=line && game.actorFor?.(speaker)
  game.lastLine=line
  game.playerTalking=speaker==='Jun-seo'
  game.speaker=active
  game.chanting=speaker==='Crowd'
  if(changed) sound.speak(takeOf(line)?.[0],...speakerMix(active,line))
  for(const id of ahead(game)) sound.cacheLine(id)
  $('dialogue').hidden=!visible
  // The recordings know some people by their trade or their age. Here they are who they are.
  if(speaker==='Child' && original.startsWith('미나예요')) game.introduced=true
  named.textContent=called[game.index]?.[speaker]??(speaker==='Shopkeeper'?'Mi-ja':speaker==='Child' && (game.introduced||game.ops?.facts?.woken)?'Mi-na':speaker)
  named.className=visible?sideOf(line?active:game.overheardFrom):''
  $('spoken').hidden=options.subtitles!==2
  $('spoken').textContent=original||''
  $('caption').textContent=whole(en)
}
const called={6:{Mother:'Sun-a’s mother'},7:{Mother:'Chan’s mother'},8:{'Old woman':'Tae-sik’s mother'}}
// The chapters carry the story over themselves. A card only says where and
// when, and what was really happening in the world.
let lastCard
function interlude(part,carry){
  lastCard=[part,carry]
  sound.stopNeighbor()
  sound.stopLine()
  const c=titleOf(part)
  sound.combat(false)
  const references={0:[],1:[1,2,11],2:[3],3:[4,12],4:[5,13],raid:[6],5:[6,7,10],6:[8,15],8:[],9:[],10:[]}
  const reading=references[part].map(id=>btn(historyEntries[id].title,'doc'+id)).join('')
  // The page he has just written, beside the one about to begin.
  const done=order.indexOf(part)-1
  const names=[...order[done]===7?[...namesOf('raid',carry),...namesOf(11,carry)]:[],...namesOf(order[done],carry)]
  screen('interlude',(names.length?'<canvas class="book" role="img" aria-label="Names in Jun-seo’s book"></canvas><div>':'<div>')+'<h3>'+c.part+' · '+c.date+'</h3>'+titled(c.name,c.means)+'<p>'+c.stakes+'</p>'+
    btn('Continue','next')+'<div class="reading"><p>'+c.context+'</p>'+reading+'</div></div>','chapter')
  const canvas=menu.querySelector('.book')
  if(canvas){
    const draw=openBook(canvas,names,{seed:done+3,still:options.still})
    const from=performance.now()
    const frame=()=>{if(canvas.isConnected && !draw((performance.now()-from)/1000-.9)) requestAnimationFrame(frame)}
    frame()
  }
  nextPage=()=>part==='raid'?resumeRaid(carry):start(part,opening(part,carry),carry.known,carry.destination)
}
function memorial(i){
  sound.scene(8)
  const entries=historyEntries.filter(e=>e.image)
  const e=entries[i-1]
  screen('memorial',i===0?
    '<h3 lang="ko">1945년 8월 15일 · 광복</h3><h2>Korea was liberated from Japanese colonial rule on August 15, 1945.</h2><p lang="ko">조국의 독립을 위해 싸우고도 광복을 보지 못한 수많은 분들을 기억합니다.</p><p>Many who fought for its independence never lived to see that day.</p>':
    photo(e)+'<p>'+e.body+'</p>'+btn(i===entries.length?'Historical Archive':'Continue','next')+' &nbsp; &nbsp; '+btn('Main Menu','home'),'chapter')
  nextPage=()=>i<entries.length?memorial(i+1):page('archive')
}
// A name keeps its two halves on one line: Dol-i, never Dol- and i.
const whole=text=>(text||'').replace(/(\p{L}-)(?=\p{Ll})/gu,'$1\u2060')
const advice=new Advice()
function hudText(id,value){
  const node=$(id)
  value=pad.words(whole(value))
  if(node.textContent!==value) node.textContent=value
}
const markerPosition=new Vector3()
// Everything worth walking to, named where it stands. Two or three real
// choices read better in the world than as a sentence at the top.
// The one near his feet. A ring that closes with the fuse, and at the edge of
// the view when it lies behind him.
function showGrenade(){
  const mark=$('grenade'),g=threatening(game)
  mark.hidden=!g
  if(!g) return
  const delta=bearing(game.p,g)-game.p.yaw,angle=Math.atan2(Math.sin(delta),Math.cos(delta))
  const half=Math.atan(Math.tan(view.camera.fov*Math.PI/360)*view.camera.aspect)
  const pos=markerPosition.set(g.x,g.h+.32,-g.d).project(view.camera)
  const out=Math.abs(angle)>half*.95 || pos.z>1
  // Round the middle of the view, below it when the thing is behind him.
  mark.style.left=(out?50+Math.sin(angle)*30*innerHeight/innerWidth:clamp(50+pos.x*50,4,96))+'%'
  mark.style.top=(out?50-Math.cos(angle)*30:clamp(50-pos.y*50,18,80))+'%'
  mark.style.setProperty('--fuse',clamp((g.until-game.clock)/fuse,0,1))
}
function showWays(){
  const roads=$('roads'),ways=options.guide && game.waypoints || []
  roads.hidden=!ways.length
  if(roads.hidden) return false
  while(roads.children.length<ways.length) roads.append(document.createElement('span'))
  const half=Math.atan(Math.tan(view.camera.fov*Math.PI/360)*view.camera.aspect)
  // A sign is as big in a small window as in a large one.
  const rows=[],wide=Math.max(17,16000/innerWidth),high=Math.max(4.8,3300/innerHeight)
  for(const [i,label] of [...roads.children].entries()){
    const way=ways[i]
    label.hidden=!way
    if(!way) continue
    const range=distance(game.p,way)
    const delta=bearing(game.p,way)-game.p.yaw
    const angle=Math.atan2(Math.sin(delta),Math.cos(delta))
    const pos=markerPosition.set(way.x,game.field.ground(way)+(way.y||1.5)+.75,-way.d).project(view.camera)
    const edge=Math.abs(angle)>half*.86
    let x=edge?50+Math.sign(angle)*41:clamp(50+pos.x*50,9,91)
    let y=edge?47:clamp(50-pos.y*50,24,46)
    // Two names on one spot are stacked, never printed over each other.
    while(rows.some(row=>Math.abs(row.x-x)<wide && Math.abs(row.y-y)<high-.1)) y-=high
    rows.push({x,y})
    label.className=edge?(angle<0?'left':'right'):''
    label.style.left=x+'%'
    label.style.top=y+'%'
    hudLabel(label,way.label+(range>3?' · '+Math.round(range)+' m':''))
    label.style.opacity=game.p.aim>.5?.35:range<4?.5:1
  }
  return true
}
function hudLabel(node,value){
  if(node.textContent!==value) node.textContent=value
}
// Whoever in the squad the player is looking at, close enough to know him.
function facedFriend(){
  const {p}=game
  let first=null,range=9
  // The nearest face in front of him is the one a name would be read on.
  for(const a of game.people){
    const far=distance(a,p),turn=bearing(p,a)-p.yaw
    if(far<range && a.hp && !a.hidden && Math.cos(turn)>0 && Math.abs(Math.sin(turn))*far<.4) first=a,range=far
  }
  return range>1.6 && first?.side>0 && !first.down && nameOf(game,first).en?first:null
}
function showBearers(){
  const guides=$('guides')
  const patrol=game.rearPatrol
  // Friends who are bleeding can be found through a wall. They are calling out.
  const hurt=game.ops&&!game.kind||game.marching?[]:game.people.filter(a=>a.downed && a.side>0 && a.hp && !a.hidden && distance(a,game.p)<34).sort((a,b)=>distance(a,game.p)-distance(b,game.p))
  // In the mountains half the company may be down at once. One name at a time.
  if(game.mountain) hurt.splice(1)
  const looked=hurt.length||game.marching||game.p.aim>.2?null:facedFriend()
  const targets=game.marching?game.bearers:[...game.runner && game.front!==raid?[game.runner]:patrol||[game.ordered].filter(Boolean),...hurt,...looked?[looked]:[]]
  guides.hidden=!targets?.length
  if(guides.hidden) return ''
  let guided=0
  const named=[],gold=$('mark'),signed=!gold.hidden && !!gold.dataset.label
  for(const marker of guides.children) marker.hidden=true
  for(const [i,bearer] of targets.entries()){
    const marker=guides.children[i]||guides.appendChild(document.createElement('div'))
    if(bearer.shelter) guided++
    const lying=hurt.includes(bearer)
    if(!game.marching && !lying && (!bearer.hp || !game.field.visible(game.p,bearer,game.p.y,1.4))) continue
    const pos=markerPosition.set(bearer.x,game.field.ground(bearer)+(lying?.85:2.02),-bearer.d).project(view.camera)
    marker.className=lying?'hurt':bearer===looked?'who':''
    marker.dataset.name=lying?callName(game,bearer):bearer===looked?nameOf(game,bearer).en??'':''
    // The gold marker has said his name already. Face to face, it would be
    // printed across his eyes.
    const said=bearer===game.patient || signed && !!marker.dataset.name && gold.dataset.label.startsWith(marker.dataset.name)
    marker.hidden=!!bearer.shelter || said || pos.z>1 || pos.z<0 || Math.abs(pos.x)>.95 || bearer===looked && pos.y>.46
    if(marker.hidden) continue
    // Two men down side by side: only the nearer one's name can be read.
    if(named.some(([x,y])=>Math.abs(pos.x-x)*innerWidth<240 && Math.abs(pos.y-y)*innerHeight<44)) marker.dataset.name=''
    if(marker.dataset.name) named.push([pos.x,pos.y])
    // Nor is anybody's name printed through what the gold marker says, or
    // through what is being said.
    const high=clamp(50-pos.y*50,$('race').hidden?27:31,game.queue.length?62:88)
    if(signed && Math.abs(50+pos.x*50-parseFloat(gold.style.left))*innerWidth<17000 && Math.abs(Math.max(high*innerHeight/100,176)-parseFloat(gold.style.top)*innerHeight/100)<52){
      marker.dataset.name=''
      marker.hidden=!lying
    }
    marker.style.left=(50+pos.x*50)+'%'
    // Below the line of help and the gold marker, wherever his head is. Those
    // two don't shrink with a small window.
    marker.style.top='max('+high+'%,11rem)'
  }
  if(!game.marching) return ''
  if(guided===game.bearers.length) return 'All three marchers turned back'
  return 'Optional · Hold left mouse beside marked marchers to send them back · '+guided+'/3'
}
const storyLabels=[
  [],
  {chant:'Min-jae',crackdown:'Front of the march'},
  {arm:'Pistol',door:'Packet'},
  [],
  ['Campfire','Patrol route','','Farmhouse','','Supper','Settlement','','Company'],
  [],
  ['Mother','Shelter','','Ruins','','Injured man','','Survivor','Child']
]
function storyHint(step){
  const {index,near,company}=game
  if(index===1){
    if(step.event==='chant'){
      if(company.grip) return 'Min-jae is leading you · Release W to follow automatically'
      if(near) return 'Press E to march together'
      return 'Walk up to Min-jae with W · Face him and press E'
    }
    if(step.event==='crackdown'){
      if(near) return 'Press E to call for independence'
      if(!company.grip) return 'Walk to the front of the march and press E'
    }
  }
  if(step.approach) return 'Walk to the marker'
  if(!near) return 'Move close to the marker and press E'
  return ''
}
function hud(dt){
  const p=game.p,step=game.objective
  if(!step) return
  if(game.duskAt!=null){
    const black=$('black')
    const age=game.clock-game.duskAt
    black.style.transition='none'
    black.style.opacity=clamp((.75-Math.abs(age-.75))/.5,0,1)
    if(age>=1.5) game.duskAt=null
  }
  if(game.curtain){
    const {from,opens,title}=game.curtain,black=$('black')
    const closed=opens==null || game.clock<opens
    const shut=clamp(closed?(game.clock-from)/.9:1-(game.clock-opens)/1.1,0,1)
    shade(shut)
    black.textContent=title??''
    curtained=true
  }else if(curtained){
    $('black').textContent=''
    shade(0)
    curtained=false
  }
  const patrol=game.rearPatrol?.filter(a=>a.hp)
  const lookout=patrol?.find(a=>game.field.visible(p,a,p.y,1.3))||patrol?.[0]
  const post=game.roadHold!=null && game.round===2?game.chapter.steps[3]:null
  const tactical=lookout||game.runner||game.bonus||game.firingPosition||post
  const objective=step.event==='chant'?game.tags.friend:step
  const target=game.front?game.escapePoint||game.marker:step.live && game.ops && !game.ops.goal?null:step.waves?tactical||game.target:objective
  const waiting=!game.canInteract
  const guidedStep=!game.front && !game.mountain && !step.waves && !waiting
  let label=game.front===raid?game.guideLabel:''
  if(guidedStep){
    const labels=storyLabels[game.index]
    label=game.refuge?'Lanterns':labels?.[game.stage]??labels?.[step.event]
  }
  let task=waiting?'':step.title
  if(step.event==='chant' && game.company?.grip) task='Follow Min-jae through the crowd'
  const warning=game.suspicion>0 || game.pursuit>0
  $('danger').hidden=!warning
  if(warning){
    const shooting=game.panic!==undefined && game.spotted
    // The police in the towns, the army in the burnt village and over the river.
    const they=game.index===2?'Guards':[0,1,10].includes(game.index)?'Police':'Soldiers'
    $('danger').firstChild.textContent=game.pursuit>0?
      (shooting?'Under fire · Run!':game.ops?.chased??they+' searching'):game.ops?.watched??game.ops?.plan?.watched??they+' watching'
    const amount=game.pursuit>0?game.pursuit/4:game.suspicion
    $('danger').lastChild.style.transform='scaleX('+amount+')'
  }
  let hint=game.resultUntil>game.clock?game.raceResult:''
  if(guidedStep && !hint) hint=storyHint(step)
  let countdown=null
  if(game.front===raid){
    task=game.objectiveTitle
    hint=game.hint
  }else if(game.front===breakthrough){
    const needed=game.hitsNeeded
    task=needed?'Land '+needed+(needed===1?' more hit':' hits'):'Sprint to the flag'
    if(!game.practice) countdown=game.timeLeft/breakthrough.limit
    hint='Flag '+(game.stage+1)+' / '+breakthrough.steps.length+'   ·   '+
      (game.practice?'Practice':game.timeLeft.toFixed(1)+' s')
    if(game.iron) hint+=' · Iron Run'
    if(game.sprintBonus) hint+='   ·   Sprint boost'
    if(game.healthRestored && game.runTime-game.checkpointTime<1.8){
      if(!game.sprintBonus) hint+='   ·   Covered'
      hint+='   ·   +'+Math.ceil(game.healthRestored)+' HP'
    }
    if(game.stage && !game.practice) hint+=paceDelta(game.stage-1,game.checkpointTime)
  }else if(game.front){
    if(game.signaled){
      task=game.fighting?'Hold the road':'Stay until the family reaches shelter'
      if(game.index===4) task='Fight alongside the reinforcements'
      if(game.front.prop==='aid') task='Defend the retreat'
      if(game.index===5) task='Cover the runner’s escape'
    }
    const series=game.series
    if(series){
      const bonus=fastBonus*game.splits.filter(split=>split.early).length
      const total=seriesTime(series)+game.runTime-bonus
      hint='Battle '+(series.results.length+1)+' / '+fronts.length+'   ·   '+formatTime(total)
    }else hint=(game.stage+1)+' / '+game.front.steps.length+'   ·   '+formatTime(game.runTime)
    if(step.shelter && !game.signaled && game.pending && !game.near){
      const side=step.shelter.x<0?'west':'east'
      hint+=game.alive.length>4?'   ·   Thin the patrol or whistle from the '+side:'   ·   Approach quietly or whistle from the '+side
    }
    if(game.escapePoint){
      const sheltered=game.family.filter(person=>person.seated).length
      task=game.atShelter?'Cover the family from here':'Run to shelter with the family'
      if(game.whistled && game.clock-game.contact.signalAt<3) task='Two guards approaching from the '+(step.shelter.x<0?'west':'east')
      hint+='   ·   Safe '+sheltered+' / 2   ·   Get there before the second patrol'
    }else if(game.index===6 && game.rounds===1){
      task='Family safe · Clear the road'
      hint+='   ·   The second patrol turned back'
    }
    if(game.deadline){
      const remaining=Math.max(0,game.deadline-game.clock)
      if(game.pending) countdown=remaining/14
      const result=game.rounds===1?'Dispatch delivered early':game.pending?remaining.toFixed(1)+' s to deliver':'Reinforcements arrived'
      hint+='   ·   '+result
    }
    if(game.flank){
      const direction=step.flank.x<0?'West':'East'
      hint+='   ·   '+direction+' flag for crossfire · Other flag for support'
    }
    if(game.retreat){
      task='Cover the wounded fighter'
      hint+='   ·   '+Math.ceil(distance(game.contact,game.retreat))+' m to safety'
      if(game.coverNeeded) hint+='   ·   '+game.coverNeeded+(game.coverNeeded===1?' hit':' hits')+' to help him run'
    }else if(game.extracted) hint+='   ·   Fighter clear · Pursuit lost'
    if(game.front.relay){
      countdown=Math.max(0,game.timeLeft)/game.handoffWindow
      const reward=' for up to '+game.relayHealth+' HP'+(game.vaultBonus?' · Vault +1 s':'')
      hint+=game.timeLeft>=0?'   ·   '+game.timeLeft.toFixed(1)+' s'+reward:'   ·   Late · Keep going'
      if(game.chain) hint+='\nSprint boost ×'+game.chain
      if(game.bestPace && !series && !(game.splitUntil>game.clock)){
        hint+='   ·   Best split '+formatTime(game.bestPace[game.stage])
      }
    }
    if(game.splitUntil>game.clock){
      const split=game.splits.at(-1)
      const delta=paceDelta(game.stage-1,game.checkpointTime)
      if(game.front.relay){
        if(game.chain) hint+=game.healthRestored?'   ·   +'+Math.ceil(game.healthRestored)+' health':''
        else hint+='\n'+(game.healthRestored?'+'+Math.ceil(game.healthRestored)+' health':splitLabel(split))
        hint+=delta
      }else hint='Checkpoint · '+formatTime(split.seconds)+' · '+splitLabel(split)+delta
      if(series && split.early) hint+=' · −'+fastBonus+' s'
    }
  }
  if(game.index===2 && game.fighting && !game.ops){
    if(game.inShadow) hint=game.shadowRecovery<1?'Muzzle flash · Position exposed':'In shadow · Gunfire gives you away'
    else hint=game.brokenLamps.size?'Move under a broken lamp to spoil distant aim':'Shoot a lamp to put part of the corridor in shadow'
  }
  if(game.roadHold!=null){
    hint='Second patrol · Hold the farmhouse for 4 s to stop the reserves'
    if(post){
      hint='Hold within 5 m of the farmhouse · '+(4-game.roadHold).toFixed(1)+' s'
      countdown=game.roadHold/4
    }
  }
  if(game.bonus){
    hint=game.bonus.aid?'Optional · Help him up to fall back sooner':'Optional · Reach the campfire before more arrive'
    if(game.bonus.bell){
      const left=3-(game.clock-game.bellShotAt)
      hint=left>0?'Shoot the bell again · '+left.toFixed(1)+' s':'Shoot the bell twice or hold E at the cord'
      if(game.orders && game.covering) hint='Orders captured · '+hint
    }
  }
  if(game.pursuersAt!=null && game.clock-game.pursuersAt<2.5 && game.fighting) hint='Guards approaching from the cells'
  if(patrol){
    const left=game.signalAt-game.clock
    task='Stop the rear patrol before they signal'
    hint=patrol.length+' left · '+left.toFixed(1)+' s'
    if(game.signalWindow>7) hint+=' · Rescued fighter gave early warning'
    countdown=left/game.signalWindow
  }
  if(game.runner && !game.front) hint=game.runner.hp?'Stop the runner before he calls both patrols':'Reach the fallen runner for his orders before the fight ends'
  if(game.courtyard){
    const side=game.courtyard.x<0?'west':'east'
    hint=game.coveringCourtyard?'Hit a soldier to send the family across':'Fire from the '+side+' side of the lanterns to free the family early'
  }
  const signal=showBearers()
  if(signal && !game.near && !game.complete && (game.company.grip || !hint)) hint=signal
  if(!waiting && !game.pursuit && !(game.resultUntil>game.clock) && game.company?.hint && !game.near && !signal){
    hint=game.company.hint
  }
  if(game.company?.offer?.kind==='lift') hint='Optional · Help a fallen marcher to delay the next volley'
  if(game.lesson){
    task=game.lesson.title??(game.lesson.finale?'Teach Mi-na to write her name':'Write Mi-ja’s name with Eun-ji')
    const key=game.lesson.next
    hint=key?(key==='D'?'D  →':'S  ↓')+'   ·   Trace the gold stroke   ·   Hold E for help':
      game.lesson.name??(game.lesson.finale?'미나  ·  Mi-na':'미자  ·  Mi-ja')
  }
  if(game.mountain && !game.lesson){
    task=game.complete?'':step.title
    hint=game.hint
  }
  if(game.ops?.live){
    label=game.ops.label??''
    if(!(game.resultUntil>game.clock)) hint=game.ops.hint
  }
  hudText('task',task)
  // It fades with its words still in it.
  const said=(game.ops?.live || game.mountain) && countdown===null?advice.show(hint,game.clock):hint
  if(said) hudText('race',said)
  $('race').hidden=!hint
  $('race').classList.toggle('read',!said)
  $('race').classList.toggle('timed',countdown!==null)
  if(countdown!==null) $('race').style.setProperty('--left',countdown)
  $('mapHint').hidden=game.mountain?game.quiet:waiting||!game.field.districts||!!game.front
  if(game.mountain){
    hudText('mapHint','M  Valley map')
    if(mapped>1 || game.fighting) $('mapHint').hidden=true
    sound.rain=rainfall(5,game.clock)
    const delta=streamX(p.d)-p.x
    sound.river=Math.max(0,1-Math.abs(delta)/16)
    sound.riverPan=Math.sign(delta)*Math.cos(p.yaw)
  }
  const district=districtAt(game.field,p)
  sound.house(game.inHouse)
  if(district){
    const label=[district.name,mapped<2 && 'M Map'].filter(Boolean).join('   ·   ')
    if(place!==label) place=label,placeAt=game.clock
    if(!label || Math.abs(game.clock-placeAt)>6) $('mapHint').hidden=true
    else hudText('mapHint',label)
    sound.district=district.kind
    sound.rain=rainfall(game.index,game.clock)
    sound.river=Math.max(0,1-Math.abs(p.x-riverX)/20)
    sound.riverPan=Math.sign(riverX-p.x)*Math.cos(p.yaw)
  }
  const named=showWays()
  delete $('mark').dataset.label
  $('mark').hidden=!options.guide||!target||waiting||game.near||!!game.closeToBonus||!!game.complete||named
  let heading=game.deadline && game.respite?'Patrol due in '+Math.ceil(game.respite)+' s':''
  if(target&&!waiting){
    const delta=bearing(p,target)-p.yaw
    const angle=Math.atan2(Math.sin(delta),Math.cos(delta))
    const marker=$('mark')
    const halfWidth=Math.atan(Math.tan(view.camera.fov*Math.PI/360)*view.camera.aspect)
    const edge=Math.abs(angle)>halfWidth*.91
    const direction=edge?(angle<0?'left':'right'):''
    if(marker.className!==direction) marker.className=direction
    const at=edge?Math.sign(angle)*.46:Math.tan(angle)/Math.tan(halfWidth)*.5
    marker.style.left=(50+at*100)+'%'
    marker.style.top=(edge?48:step.waves?20:29)+'%'
    if(!edge && label && options.guide){
      const pos=markerPosition.set(target.x,game.field.ground(target)+2.4,-target.d).project(view.camera)
      marker.style.left=clamp(50+pos.x*50,13,87)+'%'
      // Never across the line of help at the top.
      marker.style.top=clamp(50-pos.y*50,hint?34:26,39)+'%'
      marker.dataset.label=label+' · '+Math.max(1,Math.round(distance(p,target)))+' m'
      // Close enough to look them in the face. Get out of the way.
      if(distance(p,target)<3.2 && Math.abs(angle)<.7) marker.hidden=true
    }
    // Nothing to do but listen to him: no sign on his forehead either.
    if(step.title==='' && !edge && distance(p,target)<3.2) marker.hidden=true
    if(game.front===raid){
      if(!named && (edge || !game.guideLabel || !options.guide)) heading=Math.round(distance(p,target))+' m'
    }else if(!step.waves||game.front?.relay||game.front===breakthrough||game.front&&!game.fighting){
      const goal=game.front===breakthrough?game.contact:target
      // Metres to something nobody has named, or to somebody he is talking to, say nothing.
      if(!marker.dataset.label && task && distance(p,goal)>3.2) heading=Math.round(distance(p,goal))+' m'
    }
    else{
      if(!heading && game.front) heading='Patrol '+game.round+' of '+game.rounds
      if(tactical || game.escapePoint || game.front && !game.signaled) heading+='   ·   '+Math.round(distance(p,target))+' m'
    }
  }
  if(step.event==='sacrifice' && !waiting){
    const safe=game.families.filter(pair=>pair.every(person=>person.crossed))
    heading+='   ·   Families through '+safe.length+' / 3'
  }
  if(game.front?.relay){
    if(game.relayHits>=2) heading+='   ·   Two hits +1.5 s'
    else if(game.timeLeft>-1.5) heading+=game.relayHits?'   ·   1 more hit for +1.5 s':'   ·   2 hits for +1.5 s'
  }else if(game.covering){
    heading+='   ·   Covering fire '+Math.ceil(game.coverUntil-game.clock)+' s'
    if(game.streak>2) heading+='   ·   '+game.streak+' in a row'
  }else if(game.front===breakthrough && game.fighting){
    const left=3-game.streak%3
    heading+='   ·   '+left+(left===1?' more hit':' straight hits')+' for cover'
  }
  if(game.orderUntil>game.clock) heading+='   ·   '+game.orderStatus
  hudText('heading',game.mountain && game.parting?'':heading)
  const actions={meal:'Look at the bowls',aid:'Help the printer',answer:'Knock back',escort:'Lead her to Min-jae',
    chant:'March with Min-jae',crackdown:'Chant for independence',arrest:'Ask Min-jae for help',pouch:'Pick up the pouch',bury:'Bury their belongings',rest:'Share supper'}
  const prompt=actions[step.event]||step.title
  let action=game.near&&!waiting&&!step.approach?(game.holdDuration?'Hold E':'E')+'  ·  '+prompt:''
  if((game.mountain || game.ops) && game.action) action=(game.action.time?'Hold E':'E')+'  ·  '+game.action.title
  if(game.readingPacket){
    if(game.unfoldAt==null) action='E  ·  Open the packet'
    else if(game.clock-game.unfoldAt>=.8) action='E  ·  Rejoin the fight'
  }
  // In a fight nothing else that E could do is as near as the gun.
  // How to get away from the gun: when he tries to, and when it has nothing
  // left to fire. Until then nothing is written over the men in front of it.
  const {manning}=game
  if(manning) action=manning.empty || !manning.rounds && !manning.strips ||
    ['KeyW','KeyA','KeyS','KeyD'].some(key=>keys.has(key)) || Math.hypot(pad.move.x,pad.move.y)>.3?'E  ·  Leave the gun':''
  else if(game.gunNear && !(game.ops && game.action)) action='E  ·  Take the machine gun'
  const contact=game.company?.offer
  if(!action && contact) action=(contact.hold?'Hold E':'E')+'  ·  '+contact.label
  const unseen=$('advance').hidden
  $('advance').hidden=turned>3 || unseen && reminded>5 || game.withheld || !!game.front || game.fighting || !!game.lesson || !!game.choosing ||
    !(game.queue.length || game.complete && game.wait>0)
  if(unseen && !$('advance').hidden) store('reminded',++reminded)
  if(game.closeToBonus && game.bonus.aid) action='Hold E  ·  Help the wounded fighter'
  if(game.closeToBonus && game.bonus.bell) action='Hold E  ·  Ring the warning bell'
  if(game.front && game.near && game.front!==raid) action=game.front===breakthrough?'':'Hold E  ·  '+game.front.action
  if(game.front===raid && game.prompt) action=game.prompt
  if(!action && game.patient) action='Hold E  ·  Bandage '+callName(game,game.patient)
  if(game.canWhistle) action='Hold E  ·  Whistle and draw two guards'
  if(game.flank && game.near) action=game.rallyPoint===game.flank?'Hold E  ·  Signal crossfire':'Hold E  ·  Call reinforcements'
  if(game.holdFireUntil>game.clock && !game.signalTime) action='Hold fire  ·  Someone in your sights'
  if(!action && game.arm?.back) action='G  ·  Let go to throw it back'
  if(!action && atFeet(game)) action='G  ·  Throw it back'
  if(!action && (game.strikes??0)<3 && !game.blow && strikeTarget(game,2.1,.6)) action='F  ·  Strike'
  if(!action && game.atCover && !game.reload && !game.swap){
    action=aim?'Release right mouse to duck':'Right mouse  ·  Aim over cover'
    if(!aim && game.exposedAtCover) action='Exposed  ·  Right mouse to peek'
  }
  if(!action && !waiting && !game.reload && !p.jump && !p.slide && p.crouch<.1){
    // Nobody is told to climb away from the work in front of him, nor to climb
    // the bed he is sitting beside. In a quiet scene he has to walk up to it.
    const landing=!aim && (game.fighting || !game.ops || keys.has('KeyW')) && game.vaultLanding(p.yaw),work=game.ops?.goal
    if(landing && !(work && distance(p,work)<3.3 && distance(landing,work)>distance(p,work)-.6)) action='Space  ·  Vault'
  }
  if(game.choosing) action='Send the courier\n[1]  Find Father        [2]  Tell Min-jae’s mother'
  $('action').classList.toggle('choice',!!game.choosing)
  // Out of the sights, and off the face of the man in front of him.
  $('action').classList.toggle('low',!!manning || !!game.ops?.struggle || !!game.action?.pull || action.startsWith('F  ·  Strike'))
  const actionNode=$('action')
  if(actionNode.dataset.prompt!==action || actionNode.hands!==pad.active){
    actionNode.dataset.prompt=action
    actionNode.hands=pad.active
    const [key,instruction]=action.split('  ·  ')
    if(instruction && ['E','Hold E','F','G','Space','Right mouse'].includes(key)){
      const badge=document.createElement('kbd')
      badge.textContent=pad.words(key)
      actionNode.replaceChildren(badge,' '+instruction)
    }else actionNode.textContent=pad.words(action)
  }
  const progress=game.signalTime||game.helpTime||game.binding||game.company?.progress||(game.hold?game.hold/game.holdDuration:0)
  $('progress').hidden=!progress
  if(progress) $('progress').style.transform='translateX(-50%) scaleX('+progress+')'
  const armed=['long','short'].includes(game.kind)
  $('reticle').hidden=!armed||game.lowered>.6||!!progress||!!game.arm
  $('timing').hidden=!game.arcade||!armed||!game.reload||game.handsBusy||!!action
  if(game.reload){
    $('timing').style.setProperty('--cursor',game.reload*100+'%')
    $('timing').classList.toggle('spent',!!game.quickAttempt)
  }
  $('focus').hidden=!game.arcade||!armed||!game.fighting
  if(!$('focus').hidden){
    $('focus').classList.toggle('slow',!!game.slow)
    $('focus').style.setProperty('--energy',game.focus)
    const label=game.quickUntil>game.clock?'Quick reload · Focus boost':
      game.slow?'Focus':game.focus<.32?'Catching breath':slowed<3?'Aim + Shift  ·  Slow time':''
    // Three times, and he knows it is there. The bar says the rest.
    if(game.slow && !slowing && slowed<3) store('slowed',++slowed)
    slowing=!!game.slow
    if($('focus').firstChild.textContent!==label) $('focus').firstChild.textContent=label
  }
  showIncoming()
  showGrenade()
  $('reticle').classList.toggle('hit',hit>0)
  hit-=dt
  const remaining=game.reserve?.[game.kind]??(game.kind==='long'?6:9)
  const gun=game.manning
  hudText('ammo',gun?gun.feeding?'Feeding':gun.overheated?'Too hot':gun.rounds+(Number.isFinite(gun.strips)?' / '+gun.strips*30:''):
    armed?(game.reload?'Reloading':game.ammo[game.kind]+' / '+remaining):'')
  $('ammo').classList.toggle('down',game.lowered>.6 && !gun)
  const held=armed && !gun && !(game.lowered>.6)?p.grenades:0
  if($('grenades').childElementCount!==held) $('grenades').replaceChildren(...Array.from({length:held},()=>document.createElement('i')))
  const backup=game.kind==='long'?'short':'long'
  const canDraw=armed && !gun && !p.grenades && game.index>=4 && game.fighting && !game.handsBusy && !game.swap &&
    game.ammo[game.kind]<=1 && game.ammo[backup]>0
  hudText('backup',canDraw?'Q  ·  '+(backup==='short'?'Pistol':'Rifle')+'  ·  '+game.ammo[backup]:'')
  $('life').hidden=!armed&&(game.locked||!warning&&p.hp>=100)
  $('life').firstChild.style.width=p.hp+'%'
  $('drops').hidden=options.reduced
  $('injury').style.opacity=Math.min(1,(100-p.hp)/95+Math.max(0,.85-game.sinceHit))
  $('fallback').hidden=pad.active || !!document.pointerLockElement
  $('dialogue').classList.toggle('meal',!!game.complete && step.event==='rest')
  // Light words on a white sheet can't be read.
  $('dialogue').classList.toggle('sheet',['handbill','letter','packet','roster','notebook'].includes(game.held?.kind??game.held))
  hudText('advance','F · Next line \u00a0 Hold F · Skip exchange')
  subtitle(game.withheld?undefined:game.queue[0])
}
const down=code=>Number(keys.has(code))
// A second and a half to let go of a scene. True once it is black.
function darker(dt){
  leaving=Math.min(1,leaving+dt/1.5)
  $('black').textContent=''
  shade(leaving)
  return leaving===1
}
// The picture, everything written on it and the sound of the place go together.
function shade(shut){
  const black=$('black')
  black.style.transition=$('hud').style.transition='none'
  black.style.opacity=shut
  $('hud').style.opacity=1-shut
  sound.veil(shut)
}
let curtained=false,leaving=0
// And as long to come up again. The first words wait for it.
function lighten(){
  shade(1)
  void $('black').offsetWidth
  for(const id of ['black','hud']) $(id).style.transition='opacity 1.3s ease-in-out'
  $('black').style.opacity=0
  $('hud').style.opacity=1
  sound.veil(0)
}
function look(dx,dy){
  if(mode!=='play'||(game.locked&&!(options.still&&game.objective?.event==='goodbye'))) return
  const p=game.p
  p.yaw+=dx
  p.pitch=clamp(p.pitch-dy,-1.42,1.42)
}
function tick(dt){
  if(advancing){
    advancing.time+=dt
    if(advancing.time>=.45){
      if(advancing.step===game.objective || game.walkAndTalk && !game.complete) game.skipExchange()
      advancing=null
    }
  }
  view.adaptResolution(dt,game.crowd?.length>0 && game.panic===undefined)
  const x=down('ArrowRight')-down('ArrowLeft'),y=down('ArrowDown')-down('ArrowUp')
  look(x*dt*1.65,y*dt*1.1)
  const turn=pad.read(dt,{game,playing:true,sensitivity:options.sensitivity,invert:options.invert,busy:/^(Hold )?E  ·/.test($('action').dataset.prompt??'')})
  if(turn) look(turn.x,turn.y)
  const {move}=pad,pace=Math.hypot(move.x,move.y)
  const input={forward:down('KeyW')-down('KeyS')+move.y,right:down('KeyD')-down('KeyA')+move.x,...pace && {pace:Math.max(.35,pace)},run:!!(down('ShiftLeft')||down('ShiftRight')),
    crouch:keys.has('KeyC'),jump:keys.has('Space'),interact:keys.has('KeyE') && !game.manning,fire:press,aim,grenade:keys.has('KeyG'),still:options.still}
  game.loadingVoice=!!sound.pendingLine && game.queue[0]===game.lastLine
  game.playingLine=sound.line ? game.lastLine : null
  const elapsedGame=game.focusTime(dt,input)
  const {checkpoints}=game
  for(let remain=elapsedGame;remain>0 && !game.done && game.p.hp>0;remain-=1/60){
    const step=Math.min(1/60,remain)
    // Count real time up to the handoff, even during slow motion.
    if(game.front) game.runTime+=dt*step/elapsedGame
    game.update(step,input)
  }
  overhear(hearing.follow(game,elapsedGame))
  if(game.campaign && !game.done && game.checkpoints!==checkpoints) saveOpening()
  hud(dt)
  if(game.p.hp<=0){
    sound.stopNeighbor()
    sound.stopLine()
    sound.combat(false)
    if(game.front===breakthrough) finishBreakthrough()
    else screen('dead','<h2>'+(game.fate??'You fell')+'</h2>'+nav([btn('Restart Checkpoint','continue'),btn('Main Menu','home')]))
  }else if(game.done){
    // The last picture goes dark before anything else takes its place.
    if((!game.front || game.campaign) && !darker(dt)) return
    if(game.front===breakthrough) finishBreakthrough()
    else if(game.front===raid) finishRaid()
    else if(game.front) finishFront()
    else if(game.index===8) memorial(0)
    else{
      const next=after(game.index),carry=carried(game)
      // Parts of one evening run into each other. Only a new chapter has a card.
      if(titleOf(next)) interlude(next,carry)
      else start(next,opening(next,carry),carry.known,carry.destination)
    }
  }
}
document.addEventListener('keydown',e=>{
  if(graphicsLost) return
  if(e.repeat) return
  if(e.code==='KeyM'&&(mode==='play'||mode==='map')) return page(mode==='map'?'resume':'map')
  if(e.key==='Escape'||e.code==='KeyP'){
    if(['loading','play'].includes(mode)) pause()
    else if(mode==='paused'||mode==='map') page('resume')
    else if(menu.querySelector('.back')) menu.querySelector('.back').click()
    return
  }
  if(mode!=='play') return
  keys.add(e.code)
  if(game.choosing){
    if(e.code==='Digit1') game.sendCourier('father')
    if(e.code==='Digit2') game.sendCourier('minjae')
    if(e.code!=='KeyF') return
  }
  if(game.lesson){
    if(e.code==='KeyS'||e.code==='ArrowDown') game.trace('S')
    if(e.code==='KeyD'||e.code==='ArrowRight') game.trace('D')
  }
  if(e.code==='KeyE' && (game.manning || !(game.ops && game.action)) && game.manGun()) return keys.delete('KeyE')
  if(e.code==='KeyE' && !game.front) game.interact()
  if(e.code==='KeyF' && game.strikeOut()) return
  if(e.code==='KeyF' && !game.front && (game.queue.length || game.complete && game.wait>0)){
    advancing={step:game.objective,time:0}
    if(game.queue.length && turned<4) store('turned',++turned)
    game.skip()
  }
  if(e.code==='KeyQ'||e.code==='Digit1'&&game.kind==='short'||e.code==='Digit2'&&game.kind==='long') game.switch()
  if(e.code==='KeyR') game.reloadKey()
  if(e.code==='KeyV'||e.code==='KeyH') game.rally(e.code==='KeyH')
  if(e.code==='KeyZ') game.requestCover()
  if(e.code==='KeyB') game.flankTarget()
  if(e.code==='KeyX') game.directFire()
})
document.addEventListener('keyup',e=>{
  keys.delete(e.code)
  if(e.code==='KeyF') advancing=null
})
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement===canvas){
    letGo=false
    // It was asked for in play, but a page has opened since.
    if(!['loading','play'].includes(mode)) freeMouse()
  }else if(letGo) letGo=false
  else pause()
})
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onmousedown=e=>{
  if(mode!=='play') return
  if(!document.pointerLockElement) capture()
  if(e.button===0){
    press=true
    game.trigger()
  }
  if(e.button===2) aim=options.toggleAim?!aim:true
}
window.addEventListener('mouseup',e=>{
  if(e.button===0) press=false
  if(e.button===2 && !options.toggleAim) aim=false
})
document.addEventListener('mousemove',e=>{
  if(mode!=='play'||document.pointerLockElement!==canvas&&!e.buttons) return
  const rate=.0022*options.sensitivity*(1-game.p.aim*.48)
  look(e.movementX*rate,e.movementY*rate*(options.invert?-1:1))
})
window.addEventListener('blur',pause)
window.addEventListener('resize',()=>view.resize())
let graphicsLost=false
let ready=false
canvas.addEventListener('webglcontextlost',()=>{
  openingFence=null
  graphicsLost=true
  menu.inert=true
  pause()
  $('load').textContent='Restoring graphics…'
  $('load').hidden=false
})
canvas.addEventListener('webglcontextrestored',()=>{
  // Upload textures and compile the first frame while speech is still paused.
  // Otherwise the audio clock can run ahead during the first draw on Resume.
  if(pausedFrom && game) view.render(game,time,0)
  graphicsLost=false
  menu.inert=false
  $('load').textContent='1919'
  $('load').hidden=ready
})
let previous=performance.now()
function frame(now){
  // Ask for the next one first. Whatever goes wrong in this one, the game goes on.
  requestAnimationFrame(frame)
  let dt=Math.min(.25,(now-previous)/1000)
  previous=now
  if(graphicsLost) return
  if(mode==='loading'){
    if(!firstDraw){
      // Allow a paint and a short window for the sky. A late or missing
      // panorama can use the scene's ambient light until it arrives.
      const waiting=(!view.art.skyReady && elapsed<.5) || (game.field.scenery?.loading && elapsed<12)
      const ready=elapsed>0 && view.prepareCast(game)
      if(ready && !waiting){
        view.drawOpening(game,time)
        const gl=view.renderer.getContext()
        openingFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
        submittedAt=performance.now()
        firstDraw=true
      }
      elapsed+=dt
      return
    }
    if(openingPending()) return
    const told=!game.front || game.campaign
    elapsed+=dt
    if(told && (elapsed<cardFor || !darker(dt*(cardFor?2:4)))) return
    screen('play')
    if(told) lighten()
    dt=0
  }
  time+=dt
  elapsed+=dt
  if(mode!=='play') pad.read(dt,{playing:false})
  if(mode==='play') try{tick(dt)}catch(error){reportError(error)}
  else if(mode==='memorial'&&!menu.querySelector('img')&&elapsed>10) memorial(1)
  if(mode==='play' && !(import.meta.env.DEV && window.__1919.skip())) view.render(game,time,dt)
}
// Playtests read the running game here and act through the same key and
// mouse listeners as a player. Vite strips this from the production build.
if(import.meta.env.DEV) window.__1919={
  get game(){return game},get mode(){return mode},get view(){return view},sound,options,
  skip:()=>false
}
// The ` key writes over everybody's head what is going on inside it.
if(import.meta.env.DEV) import('./overlay.js').then(({overlay})=>{
  const toggle=overlay(()=>window.__1919)
  addEventListener('keydown',e=>{if(e.code==='Backquote' && !e.repeat) toggle()})
})
async function launch(){
  const response=await fetch('/hands.bin?v=2')
  if(!response.ok) throw Error('Missing hand models')
  prepareHands(await response.arrayBuffer())
  home()
  ready=true
  $('load').hidden=!graphicsLost
  requestAnimationFrame(frame)
}
launch().catch(error=>{
  $('load').style.fontSize='24px'
  $('load').textContent='Unable to load the scene. Reload to try again.'
  console.error(error)
})
