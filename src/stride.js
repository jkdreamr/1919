import {clamp,distance} from './field.js'

// Distance to the swept stride, or to a finite sight line. Training and
// the live policies use the same metre-scale features.
function clearance(a,b,p){
  const dx=b.x-a.x,dd=b.d-a.d
  const t=clamp(((p.x-a.x)*dx+(p.d-a.d)*dd)/(dx*dx+dd*dd||1),0,1)
  return Math.hypot(a.x+t*dx-p.x,a.d+t*dd-p.d)
}

export function strideFeatures(start,end,other,target,look){
  const mid={x:(start.x+end.x)/2,d:(start.d+end.d)/2}
  const gap=clearance(start,end,other)
  const features=[
    Math.max(0,1.26-gap), Math.max(0,.86-gap),
    Math.max(0,1.1-distance(mid,other)), Math.max(0,1.1-distance(end,other))
  ]
  if(target){
    features.push(
      Math.max(0,.78-clearance(mid,target,other)),
      Math.max(0,.78-clearance(end,target,other)),
      look?Math.max(0,.9-clearance(other,look,mid)):0,
      look?Math.max(0,.9-clearance(other,look,end)):0
    )
  }
  return features
}

export function strideCost(weights,start,end,other,target,look){
  const inputs=strideFeatures(start,end,other,target,look)
  let cost=0
  for(let i=0;i<inputs.length;i++) cost+=inputs[i]*weights[i]
  return cost
}
