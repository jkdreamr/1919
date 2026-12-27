// Follow the queued take, not the objective. The player can start walking
// to the scout while the previous exchange is still playing.
export function campBeat(game){
  if(game.index!==4 || game.chapter?.steps[0]?.event!=='join' || game.fighting) return
  const line=game.queue[0]
  const [join,,road]=game.chapter.steps
  if(game.chapter.intro.includes(line)) return 'interview'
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

// Approximate Hangul syllable centres on the voiced parts of the Korean
// take. Keep the original RMS envelope for jaw amplitude and pauses.
function speechTrack(text,buffer){
  const syllables=text.match(/[가-힣]/g)
  if(!syllables) return null
  const vowels=syllables.map(letter=>{
    const block=letter.charCodeAt(0)-0xac00
    const onset=Math.floor(block/588)
    const medial=Math.floor(block/28)%21
    // ㅗ / ㅜ and their compounds round, ㅣ / ㅔ / ㅐ spread.
    const round=medial>=8 && medial<=17
    const spread=[1,3,5,7,19,20].includes(medial)
    return {shape:round?.94:spread?-.89:0,closed:[6,7,8,17].includes(onset)}
  })
  const samples=buffer.getChannelData(0)
  const frame=Math.round(buffer.sampleRate*.02)
  const track=new Float32Array(Math.ceil(samples.length/frame)+1)
  let voiced=0
  for(let i=1;i<track.length;i++){
    const end=Math.min(i*frame,samples.length)
    let energy=0
    for(let j=(i-1)*frame;j<end;j+=8) energy+=samples[j]**2
    // Avoid counting long breaths or the silence between clauses.
    voiced+=Math.min(1,Math.sqrt(8*energy/frame)*40)
    track[i]=voiced
  }
  return time=>{
    const t=Math.max(0,time*buffer.sampleRate/frame)
    const i=Math.floor(t)
    if(!voiced || i>=track.length-1) return
    const fraction=(track[i]+(track[i+1]-track[i])*(t-i))/voiced
    const index=fraction*vowels.length
    const vowel=vowels[Math.min(Math.floor(index),vowels.length-1)]
    return {shape:vowel.shape,seal:vowel.closed?Math.max(0,1-(index%1)*4):0}
  }
}

export function speechPose(take,line,now){
  if(take.track===undefined) take.track=speechTrack(line.split('|')[1],take.source.buffer)
  return take.track?.(now-take.start)
}
