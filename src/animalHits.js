import {distance} from './field.js'

// Torso and head in the same forward/up frame as the dog and chicken rigs.
// The ray parameter is in the caller's units (horizontal for NPCs).
export function animalHit(game,from,height,vx,vd,vy,limit){
  let result
  for(const a of game.animals??[]){
    if(a.fellAt!=null) continue
    const x=from.x-a.x,d=from.d-a.d
    const y=height-game.field.rise(from,a)
    const sin=Math.sin(a.heading),cos=Math.cos(a.heading)
    const across=x*cos-d*sin,along=x*sin+d*cos
    const lateral=vx*cos-vd*sin,forward=vx*sin+vd*cos
    function test(center,up,width,depth,halfHeight){
      const dx=across/width,dz=(along-center*a.size)/depth,dy=(y-up*a.size)/halfHeight
      const sx=lateral/width,sz=forward/depth,sy=vy/halfHeight
      const length=sx*sx+sy*sy+sz*sz
      const dot=dx*sx+dy*sy+dz*sz
      const discriminant=dot*dot-length*(dx*dx+dy*dy+dz*dz-a.size*a.size)
      if(discriminant<0) return
      const t=(-dot-Math.sqrt(discriminant))/length
      if(t>0 && t<limit){
        limit=t
        result={animal:a,range:t}
      }
    }
    if(a.dog){
      test(-.02,.4-.05*a.feed,.155,.37,.185)
      test(.36,.61-.37*a.feed,.12,.17,.15)
    }else{
      test(0,.23,.12,.22,.14)
      test(.17,.42-.32*a.feed,.07,.09,.085)
    }
  }
  return result
}

export function startleAnimals(game,from,end){
  for(const animal of game.animals??[]){
    if(animal.fellAt!=null) continue
    const nearImpact=distance(animal,end)<7
    if(!nearImpact && distance(animal,from)>20) continue
    if(!(animal.alarmUntil>game.clock)){
      animal.next=0
      animal.threat=nearImpact?end:{x:from.x,d:from.d}
    }
    animal.alarmUntil=game.clock+2.2
  }
}

export function fellAnimal(game,animal,end,flight){
  animal.fellAt=game.clock
  game.emit('fall',end,{flight,animal:true})
}
