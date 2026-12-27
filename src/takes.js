import recordings from './voiceMap.json' with {type:'json'}

// [id, seconds] for a 'Speaker|original|English' line. Two people may say the
// same words, and then the second one has an entry under their own name.
export function takeOf(line){
  if(!line) return
  const [speaker,original]=line.split('|')
  return recordings[speaker+'|'+original]??recordings[original]
}

const said=lines=>Array.isArray(lines)?lines.filter(line=>typeof line==='string'):[]

// What is likely to be said next: the rest of this exchange, then whatever the
// player can start from here. A few kilobytes at a time, never a whole chapter.
export function ahead(game,count=5){
  const {queue,objective,marks}=game
  const lines=said(queue).slice(1,count+1)
  lines.push(...said(objective?.lines).slice(0,3))
  for(const spot of objective?.spots??[]) if(!marks?.has(spot.id)) lines.push(...said(spot.lines).slice(0,2))
  const next=game.steps?.[game.stage+1]??game.chapter?.steps?.[game.stage+1]
  lines.push(...said(next?.open).slice(0,2),...said(next?.lines).slice(0,1))
  return [...new Set(lines)].slice(0,count).map(line=>takeOf(line)?.[0]).filter(id=>id!==undefined)
}
