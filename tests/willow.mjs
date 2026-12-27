// The last village and the walk home in 1945, on input alone. Every choice the
// two parts offer is taken both ways, and what people say has to fit it.
import assert from 'node:assert/strict'
import {playWillow} from '../tools/play/willow.mjs'
import {crawlSpace,settlement} from '../src/settlement.js'

const listen=options=>{
  const heard=new Set(),scene={},burning={}
  let counted=null,above=0,strayed=0,idle=0
  const wet=new Map()
  const run=playWillow({...options,watch(g){
    const line=g.queue[0],event=g.objective?.event
    // In the river under fire they wade or they are down in it. Nobody just stands.
    if(event==='ford' && g.ops?.tension) for(const a of g.people) if(a.hp && !a.side && !a.hidden && a.d>143.5 && a.d<156.5){
      wet.set(a,(a.duck||0)<.4 && !(a.walk>.15)?(wet.get(a)??0)+1/60:0)
      idle=Math.max(idle,wet.get(a))
    }
    // She waits where her mother left her, whoever is shooting in the street.
    if(['back','roof'].includes(event) && g.ops && !g.ops.facts.has) strayed=Math.max(strayed,Math.hypot(g.tags.child.x+12.6,g.tags.child.d-52.7))
    // The boards are a metre up. From above them there is nothing to see.
    if(g.ops && crawlSpace(g.p) && g.p.d>46.8 && g.p.y>1) above+=1/60
    burning[event]??=Object.keys(g.ops?.facts.burns??{})
    if(event==='count' && g.ops.facts.gaveBook) counted??=g.people.filter(a=>a.hp && !a.hidden && !a.path && a.d>158 && a.side>=0 && a.still && a.key!=='mentor')
      .map(({key,x,d,pose,holding,still})=>({key,x,d,does:pose??holding??(still.seated?'sits':'stands')}))
    // Thirteen people answer “Here!”. Once in every scene is enough.
    if(!line || scene[event]?.includes(line)) return
    heard.add(line)
    ;(scene[event]??=[]).push(line)
  }})
  const label=JSON.stringify(options),lines=[...heard]
  assert.ok(run.game.done,label+' stopped at '+run.stuck)
  assert.ok(idle<1.5,label+' somebody stands in the river for '+idle.toFixed(1)+' s')
  assert.ok(strayed<.5,label+' the girl wandered off '+strayed.toFixed(1)+' m')
  assert.deepEqual(run.conjured.map(c=>c.what+' '+c.who+' '+c.range),[],label)
  return {run,game:run.game,label,scene,burning,counted,above,deeds:run.game.deeds,said:text=>lines.some(line=>line.includes(text)),
    spoke:name=>lines.some(line=>line.startsWith(name+'|'))}
}

// --- Willow Hollow ---------------------------------------------------------
{
  // Somebody who listens, takes the notebook and goes to the mill.
  const {deeds,said,scene,run,burning,counted,above}=listen({seed:1,part:'final',raid:'home',deeds:['letterHeld'],reload:true})
  assert.ok(above<.5,'looked over the floor of the grain store for '+above.toFixed(1)+' s')
  // The school stands until they set light to it, and so does the store.
  const fires=[]
  settlement(new Proxy({fires,lamps:[{}]},{get:(all,key)=>all[key]??(()=>{})}))
  const stages=[...new Set(fires.map(f=>f.stage).filter(Boolean))]
  assert.ok(stages.length>3 && !burning.boots.length && burning.school.includes('school') && !burning.count.includes('store'),JSON.stringify(burning))
  for(const stage of stages) assert.ok(burning.hearth.includes(stage),'nobody ever lights '+stage)
  // They have just come out of a river. They are not on parade.
  assert.ok(counted.length>9 && new Set(counted.map(a=>a.does)).size>6,JSON.stringify(counted))
  for(const a of counted) assert.ok(counted.filter(b=>Math.abs(b.d-a.d)<.15).length<4,'a row: '+JSON.stringify(counted))
  assert.ok(['notebookTaken','millSafe','sunaBuried','ropeHeld'].every(id=>deeds.has(id)),[...deeds].join())
  assert.ok(said('How did you know we were here?') && !said('He carried me out'))
  // Thirteen people crossed the river. He never counts himself.
  assert.ok(scene.count.some(line=>line.includes('…Twelve. We’re one short.')))
  assert.ok(scene.roof.some(line=>line.includes('…There. Thirteen.')))
  // The count is what makes the player hurry. It has to be heard.
  assert.ok(scene.roof.some(line=>/^Seong-ho\|.*\|…(Two|Four|Six|Eight)\.$/.test(line)),'he never counts')
  assert.ok(scene.roof.filter(line=>line.startsWith('Seong-ho|')).at(-1).endsWith('|Twenty.'),'the last thing he says')
  assert.ok(said('What comes after twenty?') && said('My name’s Mi-na'))
  assert.equal(run.game.tags.mentor.hp,0)
}
{
  // Walks past him, leaves the page unread, sends the slow ones first.
  const {deeds,said,spoke}=listen({seed:2,part:'final',raid:'alone',tae:'leave',order:['yuns','rice','pupils'],answer:false,wrongEnd:true})
  assert.ok(deeds.has('taesikLeft') && !deeds.has('millSafe'))
  assert.ok(said('He carried me out') && !said('The notebook said two people'))
  assert.ok(!spoke('Nam-il') && !spoke('Deok-jae') && !spoke('Man-su'),'the dead don’t speak')
}
{
  // In a hurry, and with a finger on the trigger.
  const {deeds,spoke}=listen({seed:3,part:'final',raid:'hurt',tae:'shoot',hurry:true,rash:true,order:['rice','pupils','yuns']})
  assert.ok(deeds.has('taesikShot') && !deeds.has('notebookTaken'))
  assert.ok(!spoke('Deok-jae') && spoke('Man-su'))
}
{
  // Picks her up while she shouts. The fight in the yard is over almost before
  // it starts, and the story still has to go on.
  const {scene}=listen({seed:3,part:'final',raid:'hurt',tae:'shoot',rash:true,rude:true})
  assert.ok(scene.boots.some(line=>line.endsWith('|Get down!')))
}

// --- 1945 --------------------------------------------------------------------
const kind=['lesson','kite','magpies','pig','salt','socks','letterHeld','letterTrue','printerFreed','dolSafe','grandmotherSafe','haeSuHome','notebookTaken','millSafe','washersSafe','typeSaved','chalkShared','yunsOut']
{
  const {said,spoke,scene}=listen({seed:1,part:'home',destination:'father',raid:'home',deeds:kind,reload:true})
  // Everybody he helped has something of their own to say, once.
  for(const [did,line] of Object.entries({printerFreed:'He got you out of prison',dolSafe:'I’m the boy who counted the lanterns',typeSaved:'never lost a piece',salt:'you brought me salt that spring',
    letterHeld:'I can read it myself now',socks:'The socks. Fit. Just right',letterTrue:'Not one mistake in it',notebookTaken:'his notebook saved people’s lives',haeSuHome:'He has his mill back',
    millSafe:'She had a little girl last year',chalkShared:'She still has that piece of chalk',yunsOut:'He’s a doctor now',lesson:'It’s the rice cake'})) assert.ok(said(line),did)
  assert.ok(spoke('Printer') && spoke('Chan') && said('They still have the cart') && said('I got your message'))
  assert.ok(scene.names.at(-1).startsWith('Jun-seo|…네.') && scene.write.at(-1).includes('Here!'))
}
{
  const {said,spoke}=listen({seed:2,part:'home',destination:'minjae',raid:'alone',deeds:['letterSoft','taesikShot'],hurry:true,wrong:true,letter:false})
  assert.ok(said('It’s your place now') && said('Guests don’t do the dishes') && said('Then he wasn’t alone'))
  assert.ok(!spoke('Printer') && !spoke('Chan') && said('Nobody asked her') && said('I’ll take that one'))
  assert.ok(said('Then nobody gets in from outside'))
}
{
  // Nothing remembered from before, and in no mood to talk about it.
  const {said}=listen({seed:3,part:'home',destination:undefined,raid:undefined,deeds:[],pages:false,answer:false})
  assert.ok(!said('you brought me salt that spring') && !said('his notebook saved people’s lives') && said('It’s a long way to market'))
}
console.log('willow ok')
