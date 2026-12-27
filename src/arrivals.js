import {bearing,distance,point} from './field.js'

// Nobody appears out of thin air. Whoever joins a fight starts where the
// player can't see them and walks in from there.
const eye=1.62

// Would the player see somebody standing here if they looked? Somebody who is
// crouching or riding may straighten up at any moment.
export function inView(game,spot,height=1.7){
  const {p,field}=game
  if(distance(p,spot)>=95) return false
  const sees=y=>field.visible(p,spot,y,height) || field.visible(p,spot,y,.9)
  return sees(Math.max(p.y||0,eye)) || p.y<eye-.2 && sees(p.y)
}

const free=(game,spot,taken)=>game.field.open(spot.x,spot.d,.42) &&
  !taken.some(other=>distance(other,spot)<1) &&
  !game.people.some(a=>a.hp && !a.hidden && distance(a,spot)<1)

// How far it is on foot, and not as the crow flies.
function onFoot(field,from,to){
  let at=from,sum=0
  for(let i=0;i<60 && sum<200;i++){
    const next=field.route(at,to),step=distance(at,next)
    if(step<.1) return Infinity
    sum+=step
    if(next===to || distance(next,to)<1.5) return sum
    at=next
  }
  return Infinity
}

// The closest hidden ground to where a group is wanted, with a way out of it.
function hiddenNear(game,want,{min=13,max=44}){
  const {p,field}=game
  let far,detour
  for(let r=0;r<=max;r+=r<12?1.5:3){
    const count=r?Math.max(8,Math.min(20,Math.round(r*1.4))):1
    for(let i=0;i<count;i++){
      const angle=(i+(r%2)*.5)/count*Math.PI*2
      const spot=point(want.x+r*Math.sin(angle),want.d+r*Math.cos(angle))
      const range=distance(p,spot)
      if(range<min || !field.open(spot.x,spot.d,.5)) continue
      if(!inView(game,spot)){
        const way=field.route(spot,p)
        if(way && distance(way,spot)>.1){
          // Nobody sets out from the other side of a gorge if he can help it.
          if(onFoot(field,spot,p)<range*2.2+12) return spot
          detour??=spot
        }
      }
      // With no wall or hill to use, come from as far off as the land allows.
      if(range>62 && (!far || range<distance(p,far))) far=spot
    }
  }
  if(detour || far) return detour ?? far
  // Open ground on every side. Take the farthest reach of it the player
  // has turned away from.
  let best,score=-1
  for(let i=0;i<24;i++) for(const r of [24,36,50,70]){
    const angle=i/24*Math.PI*2
    const spot=point(p.x+r*Math.sin(angle),p.d+r*Math.cos(angle))
    if(!field.open(spot.x,spot.d,.5)) continue
    const away=1-Math.cos(angle-p.yaw)
    const value=r*(.35+away)
    if(value>score){score=value;best=spot}
  }
  return best||field.nearest(want.x,want.d)
}

// Turn a list of wanted positions into places to set out from. Men who were
// meant to stand together set out together, in file.
export function arrive(game,wanted,options={}){
  const taken=[],groups=[]
  return wanted.map(want=>{
    let group=groups.find(g=>g.size<4 && distance(g.want,want)<9)
    if(!group) groups.push(group={want,size:0,at:hiddenNear(game,want,options)})
    group.size++
    const {at}=group
    for(let ring=0;ring<9;ring++) for(let i=0;i<(ring?ring*6:1);i++){
      const angle=i/(ring*6||1)*Math.PI*2
      const spot=point(at.x+ring*1.15*Math.sin(angle),at.d+ring*1.15*Math.cos(angle))
      if(!free(game,spot,taken) || distance(spot,at)>.1 && inView(game,spot) && !inView(game,at)) continue
      taken.push(spot)
      return Object.assign(spot,{yaw:bearing(spot,game.p)})
    }
    const spot=game.field.nearest(at.x,at.d)
    taken.push(spot)
    return spot
  })
}
