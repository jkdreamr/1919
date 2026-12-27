import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {bearing,distance,random} from '../src/field.js'
import {Mission} from '../src/mission.js'
import {chapters,courier,merchantNews,promise,raidMemory} from '../src/story.js'
import {build} from '../src/world.js'
import recordings from '../src/voiceMap.json' with {type:'json'}

const fields=chapters.map((_,index)=>build(index))
const still={forward:0,right:0,run:false,crouch:false,aim:false}
const load=(index,stage,pose,extra={},emit=()=>{})=>new Mission(fields[index],index,emit,{stage,pose,...extra})
const run=(game,seconds,until=()=>false)=>{
  for(let frame=0;frame<seconds*60 && !until();frame++) game.update(1/60,still)
}

// Every spoken line keeps its recording. The bereaved mother's silence has none.
for(const line of [
  ...chapters.flatMap(c=>[...c.intro,...c.steps.flatMap(step=>step.lines)]),
  ...Object.values(courier).flatMap(({request,reply})=>[...request,...reply]),
  ...Object.values(merchantNews),...Object.values(promise),raidMemory
]){
  const [speaker,original,english]=line.split('|')
  assert.ok(speaker && original && english)
  if(original!=='…') assert.ok(existsSync('public/voices/'+recordings[original]?.[0]+'.mp3'),line)
}

// Carry the merchants and the courier's destination from the prologue to the
// ending. Check who speaks at every subtitle, including after tapping F.
function playthrough({merchants,route,mode,resume}){
  Math.random=random(4177)
  let invited=[],destination
  const heard=[]
  for(const [index,chapter] of chapters.entries()){
    let save,line,stage=-1,seconds=0,frame=0
    // This run follows the words, not the shooting. The fights have tests of
    // their own.
    const start=checkpoint=>Object.assign(new Mission(fields[index],index,(event,data)=>{
      if(event==='save') save=structuredClone(data)
    },checkpoint,invited,destination),{difficulty:'story'})
    let game=start()
    while(!game.done && seconds<900){
      if(!game.p.hp || resume && game.stage!==stage){
        const next=game.stage
        if(!game.p.hp || stage>=0) game=start(save)
        if(resume) assert.equal(game.stage,next)
        stage=game.stage
        line=null
      }
      const {p}=game
      if(game.queue[0] && game.queue[0]!==line){
        line=game.queue[0]
        heard.push(line)
        const [speaker]=line.split('|')
        const actor=game.actorFor(speaker)
        const memory=index===3 && speaker==='Eun-ji'
        if(!memory && speaker!=='Jun-seo' && speaker!=='Crowd') assert.ok(actor,line)
        if(actor){
          assert.ok(!actor.hidden,line+' came from someone out of the scene')
          if(speaker==='Survivor') assert.ok(distance(p,actor)<14,line+' started out of earshot')
          // The printer and the wounded fighter speak from the ground.
          assert.ok(actor.hp || ['Printer','Fighter'].includes(speaker),line+' came from a dead character')
        }
      }
      game.speaker=game.actorFor((game.queue[0]||'').split('|')[0])
      if(game.choosing && route && !game.queue.length) game.sendCourier(route)
      if(mode==='tap' && ++frame%8===0) game.skip()
      if(mode==='hold' && !game.lesson) game.skipExchange()
      const input={...still,interact:!!game.lesson}
      if(index===0 && game.recipient && merchants.includes(game.recipient.id)) game.interact()
      if(game.canInteract){
        const step=game.objective
        const target=step.waves?game.target:step
        if(!step.waves && game.near){
          input.interact=true
          game.interact()
        }else if(target){
          if(step.waves && game.field.visible(p,target,p.y,1.16)){
            p.yaw=bearing(p,target)
            p.pitch=Math.atan2(1.16-p.y,distance(p,target))
            input.fire=true
          }else{
            p.yaw=bearing(p,game.field.route(p,target))
            input.forward=1
            input.run=true
          }
        }
      }
      game.update(1/30,input)
      seconds+=1/30
    }
    assert.ok(game.done,`${chapter.name} stopped at ${game.objective?.title} (${mode}, ${route})`)
    invited=[...game.invited]
    destination=game.destination
  }
  assert.equal(destination,route)
  return heard
}
for(const route of Object.keys(courier)){
  for(const mode of ['listen','tap','hold']){
    for(const resume of [false,true]){
      const heard=playthrough({merchants:route==='father'?['cloth','rice']:['rice'],route,mode,resume})
      if(mode==='hold') continue
      const other=route==='father'?'minjae':'father'
      for(const line of [...courier[route].request,...courier[route].reply]) assert.ok(heard.includes(line),line)
      for(const line of [...courier[other].request,...courier[other].reply]) assert.ok(!heard.includes(line),line)
    }
  }
}

// A chapter started from the menu has no courier or merchants to refer to.
{
  const pass=load(5,0,[-.6,5,0,0])
  assert.deepEqual(pass.linesForStep(pass.objective),pass.objective.lines)
}

// The courier can't be sent before Seong-ho has said that one is leaving.
for(const route of Object.keys(courier)){
  const supper=load(4,5,[-1.81,37,0,0])
  const offer=supper.objective.lines.slice(-2)
  supper.interact()
  while(supper.queue.length>2){
    assert.equal(supper.choosing,false)
    supper.sendCourier(route)
    assert.equal(supper.destination,undefined)
    supper.skip()
  }
  assert.equal(supper.queue[0],offer[0])
  assert.ok(supper.choosing)
  supper.sendCourier(route)
  assert.deepEqual(supper.queue,[offer[0],...courier[route].request])
}

// The papers change hands while Min-jae is speaking. He keeps up with
// Jun-seo and the player can start delivering copies during the exchange.
{
  const market=load(0,5,[-1.6,41,0,0])
  market.interact()
  const warning=market.queue[0]
  run(market,.6)
  assert.ok(market.carrying && market.canInteract)
  assert.equal(market.stage,6)
  assert.equal(market.queue[0],warning)
  for(let frame=0;frame<120;frame++) market.update(1/60,{...still,forward:1,crouch:true})
  assert.ok(market.p.d>44)
  assert.ok(distance(market.p,market.tags.friend)<3)
}

// News from home and farewells finish before the next objective or battle.
for(const [index,stage,pose,extra] of [
  [3,1,[1.4,34.8,0,0]],[5,0,[-.6,5,0,0],{destination:'father'}],[6,7,[4.2,48,0,0]]
]){
  const scene=load(index,stage,pose,extra)
  scene.interact()
  assert.ok(scene.complete,scene.objective.title)
  const last=scene.queue.at(-1)
  run(scene,60,()=>scene.stage!==stage || scene.queue.length===1)
  assert.equal(scene.stage,stage,'Moved on during '+scene.queue[0])
  assert.equal(scene.queue[0],last)
  scene.skip()
  run(scene,2,()=>scene.stage!==stage)
  assert.equal(scene.stage,stage+1)
}

// Min-jae is beside Jun-seo when he asks him to hold his sleeve.
{
  const street=new Mission(fields[1],1,()=>{})
  assert.ok(distance(street.p,street.tags.friend)<2)
  run(street,12)
  assert.ok(distance(street.tags.friend,street.objective)<1.6)
}
// He doesn't wait among the police after the crackdown.
{
  const street=load(1,4,[2,38,0,0])
  for(let i=0;i<5;i++) assert.ok(distance(street.tags.friend,street.tags['guard'+i])>6)
}

// The guard is alive when he calls for help, then leaves his pistol behind.
for(const skip of [false,true]){
  const cells=load(2,3,[1.3,18,0,0])
  const {guard,cell3}=cells.tags
  assert.ok(guard.hidden)
  cells.interact()
  assert.equal(cells.actorFor('Guard'),guard)
  assert.ok(guard.hp && !guard.hidden)
  if(skip) cells.skipExchange()
  run(cells,2,()=>cells.stage===4)
  Object.assign(cells.p,{x:0,d:21.3})
  assert.equal(cells.near,false)
  run(cells,5,()=>!guard.hp)
  assert.equal(guard.hp,0)
  assert.ok(cell3.hp)
  assert.ok(load(2,4,[0,21,0,0]).tags.guard.down===1)
  run(cells,5,()=>cells.stage===4)
  cells.interact()
  run(cells,12,()=>!cell3.hp)
  assert.equal(cell3.hp,0)
}

// The scout is still missing when Seong-ho says so.
{
  const camp=load(4,0,[-1.27,1.6,0,0])
  const {scout}=camp.tags
  assert.ok(scout.hidden)
  camp.interact()
  assert.ok(!scout.hidden && distance(scout,camp.p)>18)
  while(camp.queue.length) camp.skip()
  run(camp,1,()=>camp.stage===1)
  Object.assign(camp.p,{x:1,d:7.5})
  assert.equal(camp.near,false)
  run(camp,8,()=>camp.complete)
  assert.ok(camp.complete && distance(scout,camp.p)<=5)
}

// Armed soldiers hold the road during the shooting and leave with the officer.
{
  const road=load(6,0,[0,4,0,0])
  const survivor=road.tags.survivor
  assert.ok(distance(survivor,road.p)<4)
  for(const a of road.people) if(!a.hidden && a.hp) assert.ok(road.field.open(a.x,a.d,.3),a.role)
  while(road.queue.length) road.skip()
  road.interact()
  run(road,2)
  assert.ok(road.escort.every(a=>a.aim && !a.hidden && a.side===0))
  run(road,60,()=>road.stage===1)
  assert.ok(road.escort.every(a=>!a.post))
  run(road,12)
  assert.ok(road.escort.every(a=>a.hidden) && road.tags.officer.hidden)
  for(const soldier of [...road.escort,road.tags.officer]){
    assert.ok(soldier.x < -12 && !road.field.visible(road.p,soldier,road.p.y,1.8))
  }
  assert.ok(distance(survivor,road.objective)<1.6)
  assert.ok(load(6,1,[0,5,0,0]).escort.every(a=>a.hidden))
}

// Seong-ho leaves when he says he will. The person he carries out is not
// the woman Jun-seo already sent to shelter.
{
  const houses=load(6,5,[0,42,0,0])
  const {mentor,rescued,survivor}=houses.tags
  assert.equal(mentor.side,0)
  assert.ok(rescued.hidden && distance(mentor,{x:4.56,d:49})<1)
  const defense=load(6,6,[0,54,0,0])
  assert.ok(!defense.tags.rescued.hidden)
  const search=load(6,7,[4.2,48,0,0])
  assert.equal(search.actorFor('Survivor'),search.tags.rescued)
  assert.ok(distance(search.tags.rescued,search.objective)<2)
  assert.ok(distance(search.tags.survivor,search.objective)>30)
  assert.equal(houses.actorFor('Survivor'),survivor)
}
console.log('Character presence, courier outcomes and scene endings passed from prologue to finale')
