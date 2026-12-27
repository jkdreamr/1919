import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/noto-serif-kr/400.css'
import './style.css'
import {View} from './view.js'
import {speechPose} from './acting.js'
import {Vector3} from 'three'
import {Mission,fencePost} from './mission.js'
import {Mountains} from './withdrawal.js'
import {canSee} from './attention.js'
import {Raid,raid} from './raid.js'
import {raidSave,readRaidSave} from './raidSave.js'
import {Front,fronts,fastBonus,seriesTime,Breakthrough,breakthrough} from './front.js'
import {prepareHands} from './handMesh.js'
import {chapters,promise,raidMemory,stageOf,stepOf} from './story.js'
import {historyEntries} from './history.js'
import {distance,bearing,clamp} from './field.js'
import {Sound} from './audio.js'
import {paintMap,paintValley,destinations} from './map.js'
import {streamX} from './relief.js'
import {districtAt,riverX} from './districts.js'
import {rainfall} from './nature.js'
import recordings from './voiceMap.json' with {type:'json'}

const $=id=>document.getElementById(id)
const canvas=$('film'), menu=$('menu')
const defaults={sensitivity:1,quality:1,scale:0,master:.78,music:.75,effects:.85,dialogue:1,subtitles:2,still:false,reduced:false}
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
const sound=new Sound()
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
  $('injury').style.opacity=0
  if(!['loading','play','memory','return'].includes(name)&&document.pointerLockElement) document.exitPointerLock()
}
const btn=(label,action,extra='')=>'<button data-do="'+action+'" '+extra+'>'+label+'</button>'
const back=(target='back')=>btn('Back',target,'class="back"')
const nav=items=>'<nav>'+items.join('')+'</nav>'
const controls=[
  ['Move','W A S D'],['Look','Mouse or arrow keys'],['Interact','E'],['Tie fence, give aid or knock','Hold E'],['Advance line / skip exchange','Tap / hold F'],
  ['Write with chalk','S / D or hold E'],['Pass a copy to a merchant','E'],['Raise the Taegeukgi','Hold left mouse'],['Sprint','Hold Shift'],['Crouch','Hold C'],['Jump or vault a fence or crate','Space'],['Fire','Left mouse'],
  ['Slide','C while sprinting'],['Aim','Right mouse'],['Front Lines slow time','Aim + Shift'],['Reload','R'],['Front Lines quick reload','Tap R in the gold band'],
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
  const saved=checkpoint?.opening?{part:'Opening',name:raid.name}:checkpoint && chapters[checkpoint.index]
  const resume=saved?btn('Continue<small>'+saved.part+' · '+saved.name+'</small>','continue'):''
  const petals=Array.from({length:13},(_,i)=>
    '<i style="--x:'+(42+i*23%63)+'vw;--duration:'+(13+i%7)+'s;--delay:-'+(i*3.7)+'s"></i>'
  ).join('')
  screen('home','<div class="petals" aria-hidden="true">'+petals+'</div>'+
    '<header class="brand"><h1>1919</h1><h2>THE FORGOTTEN</h2><p lang="ko">잊혀진 사람들</p></header>'+
    nav([resume,btn('New Game <small>The Stolen Orders · Campaign</small>','new'),
      btn('Start in 1919 <small>Market or family home</small>','origins'),btn('Quick Battle <small>Breakthrough · 40 s</small>','breakthrough'),
      btn('Front Lines <small>Battles</small>','fronts'),
      btn('Chapter Selection','chapters'),btn('Historical Archive','archive')])+
    '<footer>'+btn('Settings','settings')+btn('Controls','controls')+btn('Credits','credits')+'</footer>'+
    '<aside><strong>Adults 21+</strong> &nbsp; Graphic violence, torture themes, massacres and the death of a child.<br>Fictional characters and missions inspired by historical events.'+
    (persistent?'':'<br>Storage unavailable. Progress lasts for this visit.')+'</aside>','home')
}
const chapterScenes=['village','march','prison','ashes','camp','dispatch','end']
function chapterMenu(){
  const entries=chapters.map((c,i)=>{
    const current=checkpoint?.index===i
    return btn('<img src="/scenes/'+chapterScenes[i]+'.webp" alt="">'+
      '<small>'+c.part+'</small><span>'+c.name+'</span>'+(current?'<em>Saved</em>':''),'level'+i)
  })
  screen('chapters','<h2>Chapter Selection</h2><p>Starting a chapter replaces your checkpoint.</p>'+
    nav(entries)+back(),'panel chapters')
}
function frontMenu(){
  const scenes=['camp','dispatch','lantern','rear','relay']
  const types=['Rally','Dispatch','Escort','Retreat','Sprint']
  const entries=fronts.map((front,i)=>{
    const best=read('front'+i)
    const fast=read('fast'+i)||0
    const record=best?'Best '+formatTime(best):'Play'
    return btn('<img alt="" src="/scenes/'+scenes[i]+'.webp">'+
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
  if(!['loading','play','memory','return'].includes(mode)) return
  pausedFrom={mode,elapsed}
  sound.pause(true)
  pauseMenu()
}
function pauseMenu(){
  const restart=game.front===breakthrough?'Restart Run':'Restart Checkpoint'
  const skip=game.opening?btn('Skip to the 1919 market','market'):''
  screen('paused','<h2>Paused</h2><p>'+game.chapter.name+'</p>'+nav([btn('Resume','resume'),btn(restart,'continue'),skip,btn('Settings','settings'),btn('Controls','controls'),btn('Main Menu','home')]))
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
  if(name==='map' && mode==='play' && game.mountain && !game.locked){
    pausedFrom={mode,elapsed}
    sound.pause(true)
    screen('map','<div class="atlas"><canvas id="region"></canvas></div>'+
      '<div class="legend"><h2>'+game.chapter.name+'</h2><p>'+game.objective.title+'</p><p>'+game.hint+'</p>'+
      '<small>North ↑ · Green dots mark evacuees. Red means pinned down. A ? marks a missing party.</small>'+btn('Back · M','resume')+'</div>','map')
    paintValley($('region'),game)
    return
  }
  if(name==='map' && mode==='play' && game.field.districts && !game.locked && !game.front){
    pausedFrom={mode,elapsed}
    sound.pause(true)
    const hint=game.travelRestriction||'Choose a destination to travel.'
    screen('map','<div class="atlas"><canvas id="region"></canvas>'+destinations(game)+'</div>'+
      '<div class="legend"><h2>'+game.chapter.name+'</h2><p>'+game.objective.title+'</p><p>'+hint+'</p>'+
      '<small>North ↑ &nbsp; · &nbsp; 1,088 m across</small>'+btn('Back · M','resume')+'</div>','map')
    paintMap($('region'),game)
    return
  }
  if(name.startsWith('travel')&&mode==='map'){
    game.travel(Number(name.slice(6)))
    return page('resume')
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
    return deploy(front,{stage,elapsed:checkpointTime,splits,series,opening:game.opening,world:game.saved})
  }
  if(name==='continue' && checkpoint?.opening) return deploy(raid,checkpoint)
  if(name==='continue'&&checkpoint) return start(checkpoint.index,checkpoint)
  if(name==='new' && checkpoint) return screen('campaign','<h2>The Stolen Orders</h2>'+
    '<p>Starting the campaign replaces your checkpoint.</p>'+nav([btn('Start the raid','opening'),back()]),'chapter')
  if(name==='new'||name==='opening') return deploy(raid,{opening:true})
  if(name==='origins') return screen('campaign','<h3>Korea · February 1919</h3><h2>Carry the declaration</h2>'+
    '<p>You’re Han Jun-seo, a farmer’s son. Your sister Eun-ji dreams of teaching. Take her to the red awning to buy chalk.</p>'+
    '<p>Your friend Min-jae has news from Seoul. Meet him under the blue awning. The colonial police are watching the gate.</p>'+
    (checkpoint?'<p>Starting a new game replaces your checkpoint.</p>':'')+
    nav([btn('Start at the chalk stall','market'),btn('Begin at home with your family','level0'),back()]),'chapter')
  if(name==='market') return market()
  if(name.startsWith('level')) return start(Number(name.slice(5)))
  if(name==='chapters') return chapterMenu()
  if(name==='controls') return screen(name,'<h2>Controls</h2>'+controls.map(([key,text])=>'<div class="row"><span>'+key+'</span><span>'+text+'</span></div>').join('')+back())
  if(name==='archive') return screen(name,'<h2>Historical Archive</h2>'+nav(historyEntries.map((e,i)=>btn(e.title,'doc'+i)))+back())
  if(name==='interlude') return interlude(game.index+1)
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
    screen(name,'<h2>Settings</h2><div class="preferences"><section><h3>Input &amp; display</h3>'+range('Mouse sensitivity','sensitivity',.2,3)+
      select('Difficulty','difficulty',[['story','Story'],['resistance','Resistance'],['veteran','Veteran']])+
      select('Vertical FOV','fov',[55,60,65,70,75,80,85].map(value=>[value,value+'°']))+
      select('Graphics','quality',[[0,'Low'],[1,'Medium'],[2,'High'],[3,'Ultra']])+select('Resolution','scale',[[0,'Auto'],[.5,'50%'],[.7,'70%'],[.85,'85%'],[1,'100%']])+
      '</section><section><h3>Audio</h3>'+range('Master volume','master',0,1)+range('Music','music',0,1)+range('Effects','effects',0,1)+
      range('Voices','dialogue',0,1)+
      '</section><section><h3>Accessibility</h3>'+select('Subtitles','subtitles',[[2,'Bilingual'],[1,'English'],[0,'Off']])+check('Objective marker','guide')+check('Toggle aim','toggleAim')+check('Reduced motion','still')+check('Reduced violence','reduced')+'</section></div>'+back(),'panel settings')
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
    const sun=view.art.sun
    sun.castShadow=options.quality>0
    const size=options.ultra?4096:options.quality===2?2048:1536
    sun.shadow.mapSize.set(size,size)
    sun.shadow.map?.dispose()
    sun.shadow.map=null
    sun.shadow.needsUpdate=view.renderer.shadowMap.needsUpdate=true
    view.art.quality=options.ultra?3:options.quality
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
function injury(){
  const canvas=$('drops')
  const ctx=canvas.getContext('2d')
  ctx.clearRect(0,0,canvas.width,canvas.height)
  for(let i=0;i<9;i++){
    const x=i%2?canvas.width*Math.random():Math.random()*90
    const y=i%2?Math.random()*55:canvas.height*Math.random()
    const u=Math.random()<.5?x:canvas.width-x
    const v=Math.random()<.5?y:canvas.height-y
    for(let j=0;j<52;j++){
      const radius=1+Math.random()**5*27
      const angle=Math.random()*Math.PI*2
      const offset=Math.random()**2*158
      ctx.beginPath()
      ctx.fillStyle=j%2?'#790904bd':'#570202b3'
      ctx.ellipse(u+Math.cos(angle)*offset,v+Math.sin(angle)*offset,radius,radius*.7,angle,0,Math.PI*2)
      ctx.fill()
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
  arcs.push({angle,hit,until:game.clock+(hit?.95:.47)})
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
function event(name,a,b){
  if(name==='delivery'){
    const previous=read('deliveryBest')
    const record=!previous||a<previous
    if(record) store('deliveryBest',a)
    game.raceResult='Both copies delivered · '+formatTime(a)+(record?' · New best':' · Best '+formatTime(previous))
    game.resultUntil=game.clock+4
    sound.play('ready')
    return
  }
  if(name==='save'){
    checkpoint=a
    store('save',a)
    return
  }
  if(name==='combat') return sound.combat(a)
  // a is the speaker, b the kind listed at the top of squads.js.
  if(name==='bark') return
  if(name==='memory') return sound.scene(7)
  if(name==='street'){
    if(!game || mode!=='play') return
    const pan=Math.sin(bearing(game.p,a)-game.p.yaw)
    const gain=1/(1+.43*distance(game.p,a))
    if(b.startsWith('town')){
      const exchange=game.exchange
      if(exchange && !exchange.answered) sound.cacheLine('town'+(exchange.line+1))
      sound.neighbor(b,a,pan,.68*gain).then(duration=>{
        if(!duration || !exchange || game?.exchange!==exchange) return
        if(a===exchange.a){
          exchange.replyAt=game.clock+duration+.23
          exchange.endAt=exchange.replyAt+4
        }else exchange.endAt=game.clock+duration+.4
      })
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
  if(name==='blood'||name==='nightfall') return
  const p=game?.p
  const pan=p&&a&&a!==p?Math.sin(bearing(p,a)-p.yaw):0
  // A hit lands on Jun-seo. Keep the direction of the incoming shot,
  // but do not attenuate his own injury by the distance to the shooter.
  const metres=p&&a&&name!=='hurt'?distance(p,a):0
  const gain=clamp(12/(metres+3),.24,1)
  // The arrest impact lands on the first syllable of the officer's order.
  const arrest=name==='hurt' && !a && game?.objective?.event==='arrest'
  const effect=name==='impact' && b?.surface?'impact-'+b.surface:name
  const openBolt=game?.kind==='long' && game.ammo.long===0
  const flight=name==='nearMiss' && b?distance(a,b)/720:b?.flight??a?.flight??0
  sound.play(effect,pan,arrest?.22:gain,openBolt,metres,flight)
  if(name==='fall'&&!b?.animal&&Math.random()<.18) sound.play('call',pan,.24*gain,false,metres,flight)
}
function formatTime(t){
  return Math.floor(t/60)+'∶'+String(Math.floor(t%60)).padStart(2,'0')+'.'+Math.floor(t*10)%10
}
// Compile the opening view behind the chapter card. Dialogue, movement
// and scored time start together on the first playable frame.
let firstDraw,openingFence,submittedAt
function openingPending(){
  if(!openingFence) return false
  const gl=view.renderer.getContext()
  // Poll once per animation frame without stalling input or the browser.
  if(performance.now()-submittedAt<1200 && gl.clientWaitSync(openingFence,0,0)===gl.TIMEOUT_EXPIRED) return true
  gl.deleteSync(openingFence)
  openingFence=null
  return false
}
function market(afterRaid=false){
  start(0,{stage:4,pose:[1.1,33.6,.45,0]},[],undefined,afterRaid)
}
function prepareScene(){
  if(openingFence) view.renderer.getContext().deleteSync(openingFence)
  openingFence=null
  firstDraw=false
  let place='Loading',title=game.chapter.name,brief=''
  if(game.opening && !game.stage){
    place='Manchuria · Spring 1920'
    brief='A Japanese column is closing on your independence army camp. Two of your men went out for the rice cart. They haven’t come back.'
  }else if(game.afterRaid){
    place='Korea · February 1919'
    title='Before the rifle'
    brief='The orders gave your company time to escape. A year earlier, you carried a different paper. That morning, all your little sister Eun-ji wanted was a piece of chalk.'
  }else if(!game.front){
    place=game.chapter.date
    // The interlude has already introduced the next chapter.
    if(mode!=='interlude') brief=game.stage?game.objective.title:game.chapter.stakes
  }
  screen('loading','<small role="status">'+place+'</small><h2>'+title+'</h2>'+(brief?'<p>'+brief+'</p>':''),'arrival')
}
function deploy(front,{stage=0,elapsed=0,splits=[],series,retry,opening=false,iron=false,world}={}){
  pausedFrom=null
  sound.pause(false)
  sound.stopLine()
  sound.scene(front.index)
  sound.combat(true)
  // Practice after a death starts partway through the roster.
  const replay=front===breakthrough && game?.front===front && !retry && !game.practice && firstDraw
  const field=replay?view.restartBreakthrough():view.load(front.index,front.barricades)
  if(front===raid) game=new Raid(field,event,stage,elapsed,splits,world)
  else if(front===breakthrough) game=new Breakthrough(field,event,retry,iron)
  else game=new Front(field,front,event,stage,elapsed,splits)
  game.series=series
  game.difficulty=options.difficulty
  if(front===raid){
    for(const [id] of Object.values(recordings)) if(String(id).startsWith('raid-')) sound.cacheLine(id)
  }
  if(opening){
    game.opening=true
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
  store('raidOutcome',game.outcome)
  if(game.opening) return market(true)
  const {manSu,deokJae,namIl,orders,savedBy}=game.outcome
  const both=manSu==='home' && deokJae==='home'
  const way={squad:'You drew their fire',gate:'You opened the gate',player:'You carried him in'}[savedBy]
  const pair=both?(way||'You held the road')+'. Man-su and Deok-jae came home.':
    deokJae==='home'?'Deok-jae came home. Man-su didn’t.':manSu==='home'?'Man-su came home. Deok-jae didn’t.':'Man-su and Deok-jae never came home.'
  const scout=namIl==='lost'?'Nam-il was taken north.':namIl==='hurt'?'Nam-il limped in on Dong-wook’s arm.':'Nam-il walked in on his own feet.'
  const paper=orders==='intercepted'?'The orders never reached the post.':'The post read the orders before you did.'
  screen('victory','<h2>The Stolen Orders</h2><p>'+pair+' '+scout+' '+paper+'</p>'+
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
function start(index,save,invited,destination,afterRaid=false){
  pausedFrom=null
  sound.pause(false)
  sound.scene(index)
  sound.stopLine()
  sound.combat(false)
  if(!save?.stage){
    for(const line of chapters[index].intro) sound.cacheLine(recordings[line.split('|')[1]]?.[0])
  }
  // In-progress saves made on the old pass retain their original geography.
  const mountain=index===5 && (!save || save.mountain)
  const field=view.load(index,mountain?'mountains':false)
  if(field.scenery?.ready){
    field.scenery.loading=true
    const finish=()=>{field.scenery.loading=false}
    field.scenery.ready.then(finish,finish)
  }
  game=mountain?new Mountains(field,event,save,invited,destination,options.difficulty):
    new Mission(field,index,event,save,invited,destination)
  game.afterRaid=afterRaid
  if(afterRaid){
    game.say([raidMemory])
    game.walkAndTalk=true
  }
  game.difficulty=options.difficulty
  sound.house(game.inHouse)
  hit=0
  prepareScene()
  capture()
}
function speakerMix(actor){
  if(!actor) return [0,1]
  const range=distance(game.p,actor)
  const pan=Math.sin(bearing(game.p,actor)-game.p.yaw)*.5
  if(game.front===raid) return [pan,clamp(12/(range+4),.45,1)]
  // Projected orders carry across the square. Ordinary conversation fades
  // as Jun-seo walks away, with extra attenuation through walls.
  const shout=actor===game.tags.guard4 || actor===game.tags.officer || actor===game.tags.lookout ||
    game.index===2 && actor===game.tags.guard
  const reach=shout?32:14
  const clear=canSee(game,game.p,actor) || actor.down && game.field.visible(game.p,actor,game.p.y,.45)
  const gain=clamp((reach-range)/(reach-3),0,1)
  return [pan,actor.hidden?0:gain*(clear?1:.45)]
}
function subtitle(line){
  if(sound.pendingLine && game.voiceWait>=1.5) sound.stopLine()
  const visible=!!line && !!options.subtitles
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
  if(!changed && visible===!$('dialogue').hidden) return
  const [speaker,original,en]=(line||'').split('|')
  const active=game.actorFor?.(speaker)
  game.lastLine=line
  game.playerTalking=speaker==='Jun-seo'
  game.speaker=active
  game.chanting=speaker==='Crowd'
  if(changed) sound.speak(recordings[original]?.[0],...speakerMix(active))
  const next=game.queue[1]||game.objective?.lines?.[0]
  sound.cacheLine(recordings[next?.split('|')[1]]?.[0])
  $('dialogue').hidden=!visible
  $('speaker').textContent=game.index===3 && speaker==='Eun-ji'?'Eun-ji (memory)':speaker
  $('spoken').hidden=options.subtitles!==2
  $('spoken').textContent=original||''
  $('caption').textContent=en||''
}
function assignment(index){
  switch(index){
    case 1: {
      const turnout=['You got the declaration through the gate.','One merchant has joined you.','Both merchants have joined you.'][game.invited.size]
      return turnout+' You left before Eun-ji woke. Find Min-jae and press E to hold his sleeve. He’ll lead you to the front of the march.'
    }
    case 2: return 'The police seized you at the march. A guard left your cell unlatched. Ask the prisoners where they took Min-jae.'
    case 3: return 'You escaped with a packet bearing Min-jae’s name. Min-jae never left. Now soldiers are burning villages that joined the marches. Find your family.'
    case 4: return 'No one is left at home, and the police still want you. You’ve crossed the border with Eun-ji’s pouch and Min-jae’s unopened packet. Join Choi Seong-ho’s company and protect Korean villages like yours.'
    case 5: return 'In spring, stolen orders helped your company escape a Japanese column. Now its wounded are cut off across the valley. Open a way through and bring them back to camp.'
    case 6: {
      const valley=game.valley
      const report=valley?'At roll call, '+valley.safe+' of the thirteen made it back. '+(valley.savedFighter?'The scout you treated has joined the rear guard. ':''):''
      const names=valley?.rosterSaved?'The register you carried out gives the company a name for every wounded fighter. ':''
      return 'Dong-wook died in the mountains. '+report+names+'Japanese troops hunting the independence army are burning Korean villages. Stay with Seong-ho and get the families out.'
    }
  }
}
function interlude(index){
  sound.stopNeighbor()
  sound.stopLine()
  const c=chapters[index]
  sound.combat(false)
  const references=[[],[1,2,11],[3],[4,12],[5,13],[6,7,10],[8,15]]
  const reading=references[index].map(id=>btn(historyEntries[id].title,'doc'+id)).join('')
  screen('interlude','<h3>'+c.part+' · '+c.date+'</h3><h2>'+c.name+'</h2><p>'+assignment(index)+'</p><p>'+c.context+'</p>'+
    btn('Continue','next')+'<div class="reading">'+reading+'</div>','chapter')
  nextPage=()=>start(index,index===6 && game.valley?{index,stage:0,valley:game.valley}:null,game.remembered,game.destination)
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
function memory(){
  screen('memory')
  sound.scene(7)
  const answer=promise[checkpoint.destination]||promise.home
  sound.cacheLine(recordings[answer.split('|')[1]][0])
  game=new Mission(view.load(0),0,()=>{})
  Object.assign(game.p,{y:1.04,pitch:-.045,yaw:-.15})
  for(const a of [game.tags.mother,game.tags.sister]) a.yaw=bearing(a,game.p)
}
function returnToFire(){
  sound.stopLine()
  screen('return')
  game=new Mission(view.load(6),6,()=>{},checkpoint)
  Object.assign(game.p,{x:-.97,d:69.78,yaw:-.36,pitch:-.23,y:1.02})
  for(const a of [game.tags.child,game.tags.woman]) a.yaw=bearing(a,game.p)
  game.kind='pouch'
}
function hudText(id,value){
  const node=$(id)
  if(node.textContent!==value) node.textContent=value
}
const markerPosition=new Vector3()
// Everything worth walking to, named where it stands. Two or three real
// choices read better in the world than as a sentence at the top.
function showWays(){
  const roads=$('roads'),ways=options.guide && game.waypoints || []
  roads.hidden=!ways.length
  if(roads.hidden) return false
  while(roads.children.length<ways.length) roads.append(document.createElement('span'))
  const half=Math.atan(Math.tan(view.camera.fov*Math.PI/360)*view.camera.aspect)
  const rows=[]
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
    while(rows.some(row=>Math.abs(row.x-x)<17 && Math.abs(row.y-y)<4.6)) y-=4.8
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
function showBearers(){
  const guides=$('guides')
  const patrol=game.rearPatrol
  const targets=game.marching?game.bearers:game.runner && game.front!==raid?[game.runner]:patrol||[game.ordered].filter(Boolean)
  guides.hidden=!targets?.length
  if(guides.hidden) return ''
  let guided=0
  for(const marker of guides.children) marker.hidden=true
  for(const [i,bearer] of targets.entries()){
    const marker=guides.children[i]||guides.appendChild(document.createElement('div'))
    if(bearer.shelter) guided++
    if(!game.marching && (!bearer.hp || !game.field.visible(game.p,bearer,game.p.y,1.4))) continue
    const pos=markerPosition.set(bearer.x,game.field.ground(bearer)+2.02,-bearer.d).project(view.camera)
    marker.hidden=!!bearer.shelter || pos.z>1 || pos.z<0 || Math.abs(pos.x)>.95
    if(marker.hidden) continue
    marker.style.left=(50+pos.x*50)+'%'
    marker.style.top=clamp(50-pos.y*50,27,88)+'%'
  }
  if(!game.marching) return ''
  if(guided===game.bearers.length) return 'All three marchers turned back'
  return 'Optional · Hold left mouse beside marked marchers to send them back · '+guided+'/3'
}
const storyLabels=[
  ['Breakfast','Eun-ji','Loose rail','Fields','Chalk stall','Min-jae','Village gate'],
  ['Min-jae','Front of the march','Printer','Daughter in blue','Min-jae'],
  ['Printer','Schoolmaster','Min-jae’s cell','Cell door','Pistol','','Packet','','','Trees'],
  ['Market','Shopkeeper','Home','Table','Red pouch','Burial site'],
  ['Campfire','Patrol route','','Farmhouse','','Supper','Settlement','','Company'],
  [],
  ['Mother','Shelter','','Ruins','','Injured man','','Survivor','Child']
]
function storyHint(step){
  const {index,near,company,tags,p}=game
  if(game.escortBehind) return 'Wait for them or walk back to the marker'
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
    if(step.event==='aid') return 'Face the printer on the ground · Hold E beside him'
    if(step.event==='escort') return 'Find the blue jacket · Face her and press E'
    if(step.event==='arrest') return 'Stay beside her · Ask Min-jae to help her father'
  }
  if(index===0){
    if(step.event==='walk') return 'Follow Eun-ji outside and face her to start the race'
    if(step.event==='fence') return 'Face the loose rail beside Father and hold E'
    if(step.approach && distance(p,tags.sister)>=5.5) return 'Wait for Eun-ji to catch up'
    if(step.event==='patrol') return 'Walk to the red awning · Face the seller and press E'
    if(step.event==='papers') return 'Min-jae has news from Seoul · Press E at the blue awning'
  }
  if(step.cell) return step.event==='answer'?'Face the bars on the left and hold E':
    'Face the prisoner on the '+(step.x>0?'right':'left')+' and press E'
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
    black.style.transition='none'
    black.style.opacity=clamp(closed?(game.clock-from)/.7:1-(game.clock-opens)/.9,0,1)
    black.textContent=title??''
  }else if($('black').textContent){
    $('black').textContent=''
    $('black').style.opacity=0
  }
  const companion=game.refuge?game.tags.elder:game.tags.daughter
  const patrol=game.rearPatrol?.filter(a=>a.hp)
  const lookout=patrol?.find(a=>game.field.visible(p,a,p.y,1.3))||patrol?.[0]
  const post=game.roadHold!=null && game.round===2?game.chapter.steps[3]:null
  const tactical=lookout||game.runner||game.bonus||game.firingPosition||post
  const objective=step.event==='fence'?fencePost:step.event==='chant'?game.tags.friend:step
  const target=game.front?game.escapePoint||game.marker:game.escortBehind?companion:step.waves?tactical||game.target:objective
  const waiting=!game.canInteract
  const guidedStep=!game.front && !game.mountain && !step.waves && !waiting
  let label=game.front===raid?game.guideLabel:''
  if(guidedStep){
    label=game.refuge?'Lanterns':storyLabels[game.index]?.[game.stage]
    if(game.escortBehind) label=game.refuge?'Injured man':'Daughter'
  }
  let task=waiting?'':step.title
  if(step.event==='chant' && game.company?.grip) task='Follow Min-jae through the crowd'
  if(game.race) task='Race Eun-ji to the fence'
  if(game.escortBehind && !waiting) task=game.refuge?'Go back for the injured man':'Stay close to the printer’s daughter'
  const warning=game.suspicion>0 || game.pursuit>0
  $('danger').hidden=!warning
  if(warning){
    const shooting=game.panic!==undefined && game.spotted
    $('danger').firstChild.textContent=game.pursuit>0?
      (shooting?'Under fire · Run!':'Police searching'):'Police watching'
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
  if(game.index===2 && game.fighting){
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
  if(game.race) hint='Hold Shift to run · '+(game.clock-game.raceStart).toFixed(1)+' s'
  if(game.index===0 && step.event==='meal' && !game.complete && !game.near){
    hint='Walk to the table with W · Look at the bowls and press E'
  }
  if(game.index===0 && step.event==='papers' && game.complete){
    hint='Taking the declaration'
  }
  if(game.carrying && !waiting){
    let optional=game.invited.size===2?'Both copies delivered · Reach the gate':'Optional · E to give a copy to sellers in gold  '+game.invited.size+'/2'
    if(game.deliveryStart!=null) optional+='   ·   '+formatTime(game.clock-game.deliveryStart)
    hint=(game.clock-game.receivedAt<.8?'Hiding the copies':'Copies tucked away')+'   ·   '+optional
    const lure=game.tags.post.diversion
    if(game.pursuit) hint='Police checking the stall · Move on to the gate'
    else if(game.papersVisible) hint='Passing a copy'
    else if(game.handoff) hint='Copy delivered · The seller will join the march'
    else if(game.recipient && game.watched) hint=p.crouch>.6?'Keep the exchange low':'In sight · Hold C for a discreet handoff'
    else if(lure) hint='Sentry distracted · '+(lure.until-game.clock).toFixed(1)+' s · Slip past'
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
  if(game.mountain){
    task=game.complete?'':step.title
    hint=game.hint
  }
  if(game.ops?.live){
    label=game.ops.label??''
    if(!(game.resultUntil>game.clock)) hint=game.ops.hint
  }
  hudText('task',task)
  hudText('race',hint)
  $('race').hidden=!hint
  $('race').classList.toggle('timed',countdown!==null)
  if(countdown!==null) $('race').style.setProperty('--left',countdown)
  $('mapHint').hidden=game.mountain?game.stage>=9:waiting||!game.field.districts||game.travelBlocked
  if(game.mountain){
    hudText('mapHint','M  Valley map')
    sound.rain=rainfall(5,game.clock)
    const delta=streamX(p.d)-p.x
    sound.river=Math.max(0,1-Math.abs(delta)/16)
    sound.riverPan=Math.sign(delta)*Math.cos(p.yaw)
  }
  const district=districtAt(game.field,p)
  sound.house(game.inHouse)
  if(district){
    const label=district.name?district.name+'   ·   M Map':'M Map'
    if($('mapHint').textContent!==label) $('mapHint').textContent=label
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
      marker.style.top=clamp(50-pos.y*50,26,39)+'%'
      marker.dataset.label=label+' · '+Math.max(1,Math.round(distance(p,target)))+' m'
    }
    if(game.front===raid){
      heading=(game.stage+1)+' / '+raid.steps.length
      if(!named && (edge || !game.guideLabel || !options.guide)) heading+='   ·   '+Math.round(distance(p,target))+' m'
      if(game.losses) heading+='   ·   '+game.losses+' lost'
    }else if(!step.waves||game.front?.relay||game.front===breakthrough||game.front&&!game.fighting){
      const goal=game.front===breakthrough?game.contact:target
      if(!marker.dataset.label) heading=Math.round(distance(p,goal))+' m'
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
  hudText('heading',game.mountain && game.stage===9?'':heading)
  const actions={meal:game.index===0?'Eat breakfast':'Look at the bowls',walk:'Race Eun-ji',
    fence:'Tie the fence',aid:'Help the printer',answer:'Knock back',escort:'Lead her to Min-jae',papers:'Take the declaration',patrol:'Take the chalk',
    chant:'March with Min-jae',crackdown:'Chant for independence',gate:'Leave the village',arrest:'Ask Min-jae for help',pouch:'Pick up the pouch',bury:'Bury their belongings',rest:'Share supper'}
  const prompt=actions[step.event]||step.title
  let action=game.near&&!waiting&&!step.approach?(game.holdDuration?'Hold E':'E')+'  ·  '+prompt:''
  if(game.canShare) action='E  ·  Share your rice with Mother'
  if((game.mountain || game.ops) && game.action) action=(game.action.time?'Hold E':'E')+'  ·  '+game.action.title
  if(game.readingPacket){
    if(game.unfoldAt==null) action='E  ·  Open the packet'
    else if(game.clock-game.unfoldAt>=.8) action='E  ·  Rejoin the fight'
  }
  const contact=game.company?.offer
  if(!action && contact) action=(contact.hold?'Hold E':'E')+'  ·  '+contact.label
  $('advance').hidden=!!game.front || game.fighting || !!game.lesson || !!game.choosing ||
    !(game.queue.length || game.complete && game.wait>0)
  const recipient=game.recipient
  if(recipient) action='E  ·  Give the '+recipient.name+' a copy'
  else if(game.lookout) action='X  ·  Signal the '+game.lookout.name+' to distract the sentry'
  if(game.closeToBonus && game.bonus.aid) action='Hold E  ·  Help the wounded fighter'
  if(game.closeToBonus && game.bonus.bell) action='Hold E  ·  Ring the warning bell'
  if(game.front && game.near && game.front!==raid) action=game.front===breakthrough?'':'Hold E  ·  '+game.front.action
  if(game.front===raid && game.prompt) action=game.prompt
  if(game.canWhistle) action='Hold E  ·  Whistle and draw two guards'
  if(game.flank && game.near) action=game.rallyPoint===game.flank?'Hold E  ·  Signal crossfire':'Hold E  ·  Call reinforcements'
  if(game.holdFireUntil>game.clock && !game.signalTime) action='Hold fire  ·  Someone in your sights'
  if(!action && game.atCover && !game.reload && !game.swap){
    action=aim?'Release right mouse to duck':'Right mouse  ·  Aim over cover'
    if(!aim && game.exposedAtCover) action='Exposed  ·  Right mouse to peek'
  }
  if(!action && !waiting && !game.reload && !p.jump && !p.slide && p.crouch<.1 && game.vaultLanding(p.yaw)) action='Space  ·  Vault'
  if(game.choosing) action='Send the courier\n[1]  Find Father        [2]  Tell Min-jae’s mother'
  $('action').classList.toggle('choice',!!game.choosing)
  const actionNode=$('action')
  if(actionNode.dataset.prompt!==action){
    actionNode.dataset.prompt=action
    const [key,instruction]=action.split('  ·  ')
    if(instruction && ['E','Hold E','Space','Right mouse'].includes(key)){
      const badge=document.createElement('kbd')
      badge.textContent=key
      actionNode.replaceChildren(badge,' '+instruction)
    }else actionNode.textContent=action
  }
  const progress=game.signalTime||game.helpTime||game.company?.progress||(game.hold?game.hold/game.holdDuration:0)
  $('progress').hidden=!progress
  if(progress) $('progress').style.transform='translateX(-50%) scaleX('+progress+')'
  const armed=['long','short'].includes(game.kind)
  $('reticle').hidden=!armed||!!progress
  $('timing').hidden=!game.arcade||!armed||!game.reload||game.handsBusy||!!action
  if(game.reload){
    $('timing').style.setProperty('--cursor',game.reload*100+'%')
    $('timing').classList.toggle('spent',!!game.quickAttempt)
  }
  $('focus').hidden=!game.arcade||!armed||!game.fighting
  if(!$('focus').hidden){
    $('focus').classList.toggle('slow',game.slow)
    $('focus').style.setProperty('--energy',game.focus)
    const label=game.quickUntil>game.clock?'Quick reload · Focus boost':
      game.slow?'Focus':game.focus<.32?'Catching breath':'Aim + Shift  ·  Slow time'
    if($('focus').firstChild.textContent!==label) $('focus').firstChild.textContent=label
  }
  showIncoming()
  $('reticle').classList.toggle('hit',hit>0)
  hit-=dt
  const remaining=game.reserve?.[game.kind]??(game.kind==='long'?6:9)
  hudText('ammo',armed?(game.reload?'Reloading':game.ammo[game.kind]+' / '+remaining):'')
  const backup=game.kind==='long'?'short':'long'
  const canDraw=armed && game.index>=4 && game.fighting && !game.handsBusy && !game.swap &&
    game.ammo[game.kind]<=1 && game.ammo[backup]>0
  hudText('backup',canDraw?'Q  ·  '+(backup==='short'?'Pistol':'Rifle')+'  ·  '+game.ammo[backup]:'')
  $('life').hidden=!armed&&!warning&&p.hp>=100
  $('life').firstChild.style.width=p.hp+'%'
  $('drops').hidden=options.reduced
  $('injury').style.opacity=(100-p.hp)/130+Math.max(0,.85-game.sinceHit)
  $('fallback').hidden=!!document.pointerLockElement
  $('dialogue').classList.toggle('meal',game.complete && (step.event==='rest'||game.index===0&&step.event==='meal'))
  subtitle(game.queue[0])
}
const down=code=>Number(keys.has(code))
function look(dx,dy){
  if(mode!=='play'||(game.locked&&!game.atBreakfast&&!(options.still&&(game.index===3||game.objective?.event==='goodbye')))) return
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
  const input={forward:down('KeyW')-down('KeyS'),right:down('KeyD')-down('KeyA'),run:!!(down('ShiftLeft')||down('ShiftRight')),
    crouch:keys.has('KeyC'),jump:keys.has('Space'),interact:keys.has('KeyE'),fire:press,aim,still:options.still}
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
  if(game.opening && game.checkpoints!==checkpoints) saveOpening()
  hud(dt)
  if(game.p.hp<=0){
    sound.stopNeighbor()
    sound.stopLine()
    sound.combat(false)
    if(game.front===breakthrough) finishBreakthrough()
    else screen('dead','<h2>You fell</h2>'+nav([btn('Restart Checkpoint','continue'),btn('Main Menu','home')]))
  }else if(game.done){
    if(game.front===breakthrough) finishBreakthrough()
    else if(game.front===raid) finishRaid()
    else if(game.front) finishFront()
    else if(game.index===6) memory()
    else interlude(game.index+1)
  }
}
document.addEventListener('keydown',e=>{
  if(graphicsLost) return
  if(e.repeat) return
  if(e.code==='KeyM'&&(mode==='play'||mode==='map')) return page(mode==='map'?'resume':'map')
  if(e.key==='Escape'||e.code==='KeyP'){
    if(['loading','play','return','memory'].includes(mode)) pause()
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
  if(e.code==='KeyE' && !game.front) game.interact()
  if(e.code==='KeyF' && !game.front && (game.queue.length || game.complete && game.wait>0)){
    advancing={step:game.objective,time:0}
    game.skip()
  }
  if(e.code==='KeyQ'||e.code==='Digit1'&&game.kind==='short'||e.code==='Digit2'&&game.kind==='long') game.switch()
  if(e.code==='KeyR') game.reloadKey()
  if(e.code==='KeyV'||e.code==='KeyH') game.rally(e.code==='KeyH')
  if(e.code==='KeyZ') game.requestCover()
  if(e.code==='KeyB') game.flankTarget()
  if(e.code==='KeyX'){
    if(game.carrying) game.distractPost()
    else game.directFire()
  }
})
document.addEventListener('keyup',e=>{
  keys.delete(e.code)
  if(e.code==='KeyF') advancing=null
})
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement!==canvas) pause()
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
  look(e.movementX*rate,e.movementY*rate)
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
  let dt=Math.min(.25,(now-previous)/1000)
  previous=now
  if(graphicsLost) return requestAnimationFrame(frame)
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
      return requestAnimationFrame(frame)
    }
    if(openingPending()) return requestAnimationFrame(frame)
    screen('play')
    dt=0
  }
  time+=dt
  elapsed+=dt
  if(mode==='play') tick(dt)
  else if(mode==='memory'){
    subtitle(stepOf(0,'fields').lines[0])
    $('black').style.opacity=elapsed>5?1:0
    if(elapsed>6.2) returnToFire()
  }else if(mode==='return'){
    if(elapsed>.45) subtitle(promise[game.destination]||promise.home)
    $('black').style.opacity=elapsed>6.2?1:0
    if(elapsed>7.4) memorial(0)
  }else if(mode==='memorial'&&!menu.querySelector('img')&&elapsed>10) memorial(1)
  if(mode==='return'){
    game.clock+=dt
    sound.rain=rainfall(game.index,game.clock)
  }
  if(['play','memory','return'].includes(mode) && !(import.meta.env.DEV && window.__1919.skip())) view.render(game,time,dt)
  requestAnimationFrame(frame)
}
// Playtests read the running game here and act through the same key and
// mouse listeners as a player. Vite strips this from the production build.
if(import.meta.env.DEV) window.__1919={
  get game(){return game},get mode(){return mode},get view(){return view},sound,options,
  skip:()=>false
}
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
