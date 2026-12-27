import recordings from './voiceMap.json' with {type:'json'}

// [id, seconds] for a 'Speaker|original|English' line. Two people may say the
// same words, and then the second one has an entry under their own name.
export function takeOf(line){
  if(!line) return
  const [speaker,original]=line.split('|')
  return recordings[speaker+'|'+original]??recordings[original]
}

// How long a line holds the floor, up to the moment the next one may begin.
// People leave a breath before they answer, a longer one after a sentence that
// trails off, and next to none when somebody shouts. And the English has to be
// read: twenty letters a second is as fast as anyone can and still look up.
export function airtime(line,next){
  const [speaker,original,english='']=line.split('|')
  const spoken=takeOf(line)?.[1]??Math.max(1.1,original.replace(/[^\p{L}\p{N}]/gu,'').length*.17)
  const answered=next && next.split('|')[0]!==speaker
  const beat=original.endsWith('…')?.8:original.endsWith('!')?.2:original.endsWith('?')?.32:answered?.48:.26
  return Math.max(spoken+beat,.6+english.length/20)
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
