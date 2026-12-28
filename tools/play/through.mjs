// One page, one player who never reloads it: every chapter, then every battle,
// each opened from the menu of the one before and started again once. A grenade
// goes off a little way from him in every one of them, beside a lit lantern.
//   node tools/play/through.mjs [url] [names…]        e.g. new level2 levelraid raid deploy0
// Whatever throws on the way in or out leaves him on a dead screen, so any
// error at all fails it.
import {open} from './browser.mjs'

const [url='http://localhost:5173/',...asked]=process.argv.slice(2)
const all=['new','level0','level1','level2','level3','level9','level4','levelraid','level10','level5','level6','level8','raid',
  ...[0,1,2,3,4].map(i=>'deploy'+i),'breakthrough','saved11','saved7']
const names=asked.length?asked:all
let run,page,errors
const visit=async storage=>{
  await run?.close()
  run=await open({url,width:480,height:270,settings:{quality:0},storage})
  ;({page,errors}=run)
  errors.length=0
}
// Two parts of Chapter VI are in no menu. They are only reached from a checkpoint.
const saved=index=>{
  const save={index,stage:0,v:2,fresh:true,raid:{manSu:'home',deokJae:'home',namIl:'fighting',orders:'delivered',losses:0}}
  return {save,checkpoint:save}
}
// Click what opens it, then whatever the cards on the way say, until he can move.
const enter=async(...clicks)=>{
  for(const name of clicks){
    await run.click(name)
    await run.step(1)
  }
  const end=Date.now()+90000
  while(Date.now()<end){
    const mode=await page.evaluate(()=>{
      const go=document.querySelector('[data-do=next],[data-do=launchRaid]')
      if(window.__1919.mode!=='play' && go) go.click()
      window.play.step()
      return window.__1919.mode
    })
    if(mode==='play') return
  }
  throw Error('never got to move')
}
const way={new:['new'],raid:['fronts','raid'],breakthrough:['fronts','breakthrough']}
const failed=[]
for(const name of names){
  if(!run || name.startsWith('saved')) await visit(name.startsWith('saved')?saved(+name.slice(5)):{})
  const before=errors.length,t=Date.now()
  let said=''
  try{
    await enter(...way[name]??(name.startsWith('saved')?['continue']:name.startsWith('level')?['chapters',name]:['fronts',name]))
    await run.step(12)
    // Somewhere he survives it. What is on screen must go on being drawn.
    await page.evaluate(async()=>{
      const {explode}=await import('/src/grenades.js'),{game}=window.__1919,{p}=game
      game.people.push({name:'Lantern',role:'villager',side:0,hp:100,x:p.x+1,d:p.d+1,yaw:0,seed:1,lantern:true,staged:true})
      explode(game,{x:p.x+9,d:p.d+9})
    })
    await run.step(6)
    // Pause with the mouse held and restart in the same breath. The browser
    // says only afterwards that the mouse is free. That must not pause again.
    await page.mouse.click(240,135)
    await page.waitForTimeout(300)
    await page.evaluate(()=>{
      document.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true}))
      document.querySelector('[data-do=continue]').click()
    })
    await page.waitForTimeout(300)
    if(await page.evaluate(()=>window.__1919.mode)==='paused') throw Error('paused again by itself')
    await enter()
    await run.step(6)
    await page.keyboard.press('Escape')
    await run.step(2)
    await run.click('home')
    await run.step(1)
  }catch(error){said=error.message.split('\n')[0]}
  const thrown=[...new Set(errors.slice(before))].filter(e=>!/Failed to load resource/.test(e))
  console.log((said||thrown.length?'FAIL ':'ok   ')+name+' '+((Date.now()-t)/1000).toFixed(1)+' s '+said+thrown.join('\n     '))
  if(said||thrown.length) failed.push(name)
  if(said) break
}
await run.close()
console.log(failed.length?'Stuck or broken: '+failed.join(', '):'Every way in, back and out is open')
process.exit(failed.length?1:0)
