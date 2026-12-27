// Knocks on a wall. A rhythm is the list of pauses between them, S or L, so
// 'LS' is one knock, a wait, and two close together. '' is a single knock.
export const beats={S:.25,L:.68}

// What did somebody mean by these moments? Nobody keeps perfect time, so read
// the pauses against each other and never against a clock.
export function read(times){
  const gaps=times.slice(1).map((time,i)=>time-times[i])
  if(!gaps.length) return ''
  const short=Math.min(...gaps),long=Math.max(...gaps)
  if(long<short*1.6) return (gaps.every(gap=>gap>.44)?'L':'S').repeat(gaps.length)
  const middle=Math.sqrt(short*long)
  return gaps.map(gap=>gap>middle?'L':'S').join('')
}
const even=rhythm=>rhythm.length>0 && [...rhythm].every(gap=>gap===rhythm[0])

// Three slow knocks and three quick ones are the same three knocks.
export const same=(a,b)=>a===b || a.length===b.length && even(a) && even(b)

// Seconds at which each knock falls.
export function timing(rhythm){
  const times=[0]
  for(const gap of rhythm) times.push(times.at(-1)+beats[gap])
  return times
}

// ●  ●● reads the way it sounds.
export const dots=(rhythm,count=rhythm.length+1)=>
  [...rhythm].slice(0,Math.max(0,count-1)).reduce((text,gap)=>text+(gap==='L'?'  ●':'●'),count?'●':'')
