// What a line does to a face. The words say it plainly enough: whoever talks
// about the dead doesn't look at anybody, and whoever shouts an order is not
// smiling. Read from the English, which every line has.
const words={
  sorrow:/\b(dead|died?|dying|bur(y|ied)|graves?|gone|lost|killed|burn(t|ed|ing)?|ash(es)?|stopped breathing|sorry|goodbye|farewell|tears|cry(ing)?|cried|alone|too late|left behind|behind before|couldn.t save|never came|nobody left|hurts?|forgive|remember|my (father|mother|brother|son)|his name|her name|their names|wounded|prison|promised?|without (him|her|them))\b/i,
  fear:/\b(hide|hiding|run|soldiers?|police|quiet|hush|careful|watch out|look out|behind (us|you)|they.re (here|coming)|coming|can.t (move|see|get)|don.t want|what was that|shoot(ing)?|fire|bullets?|down|trapped|surrounded|hurry|quick(ly)?|get (in|out|down|back)|patrol|caught|find us|found us|help|hit|afraid|scared)\b/i,
  anger:/\b(traitor|liar|lies?|lied|shame|damn|bastards?|disperse|halt|stop (him|her|them|right)|move back|answer me|who (wrote|printed|gave)|open up|silence|seize|arrest|kneel|how dare|coward|they (took|burned|beat|shot|killed)|give it (here|back)|not yours|never again)\b/i,
  joy:/\b(ha(ha)+|we did it|we made it|made it back|thank(s| you)|welcome|noodles?|soup|rice cakes?|eat|breakfast|lucky|well done|good (boy|girl|man)|happy|smil(e|ing)|laugh(ing)?|beautiful|home at last|joke|birthday|wedding|blossoms?|spring is|proud|got it|they.re ours|of course)\b/i
}
const stern=new Set(['Officer','Sergeant','Guard','Soldier','Captain','Policeman','Police','Gendarme','Lieutenant','Conscript'])
export const calm={sorrow:0,fear:0,anger:0,joy:0,ask:0,force:0}
const known=new Map()

export function feelingOf(line){
  if(!line) return calm
  if(known.has(line)) return known.get(line)
  const [who,,text='']=line.split('|')
  const loud=(text.match(/!/g)??[]).length,halting=text.startsWith('…')?.5:text.includes('…')?.2:0
  const has=kind=>Number(words[kind].test(text)),enemy=stern.has(who) && who!=='Conscript'
  const force=Math.min(1,loud*.55)
  const anger=Math.min(1,.7*has('anger')+(enemy?.35+.45*force:0))
  const fear=enemy?0:Math.min(1,has('fear')*(.3+.55*force)+.3*force)
  const sorrow=Math.min(1,(1-force)*(.6*has('sorrow')+halting))*(enemy?.3:1)
  const joy=has('joy')*(1-.8*sorrow)*(1-anger)*(has('fear')?.35:.8)
  const feeling={sorrow,fear:fear*(1-.7*joy),anger,joy,ask:Number(text.trimEnd().endsWith('?')),force}
  known.set(line,feeling)
  return feeling
}
// What somebody who is only listening makes of it. A shout frightens, a joke
// is caught, and bad news lands a little after it has been said.
export const heard=({sorrow,fear,anger,joy,ask,force})=>
  ({sorrow:.75*sorrow,fear:Math.min(1,.7*fear+.55*anger),anger:0,joy:.6*joy,ask:.25*ask,force:.3*force})
export const feelings=Object.keys(calm)
