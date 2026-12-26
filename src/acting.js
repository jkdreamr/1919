// Follow the queued take, not the objective. The player can start walking
// to the scout while the previous exchange is still playing.
export function campBeat(game){
  if(game.index!==4 || game.chapter?.steps[0]?.event!=='join' || game.fighting) return
  const line=game.queue[0]
  const [join,,road]=game.chapter.steps
  if(line===join.lines[0]) return 'introduction'
  if(line===join.lines[1]) return 'joke'
  if(line===join.lines[2]) return 'patrol'
  if(line===road.lines[0]) return 'hands'
}

export function campActing(game,actor,beat){
  const {mentor,lee}=game.tags
  const young=actor===lee
  const time=game.lineTime
  const check=beat==='introduction' && time>.46 || beat==='joke' || beat==='hands'
  if(!young) return {focus:check?lee:game.p,concern:check}

  if(beat==='hands') return {focus:game.p,showHands:time>.1,concern:true}
  // The eyes leave first. Keep the smile through the last syllables,
  // then let the new breath drop it as Seong-ho mentions the patrol.
  const joke=beat==='joke'
  const listening=joke && time>1.69 || beat==='patrol'
  const smile=joke && time<2.26 ? 1 : listening ? 0 : .54
  const returnLook=beat==='introduction' || joke && time<.43
  return {
    focus:listening?null:returnLook?mentor:game.p,
    listening,smile,
    clutch:joke && time>.29 || listening,
    strap:true
  }
}
