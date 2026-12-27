// node tools/train-movement.mjs [--check]   (no packages or game assets needed)
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {distance,point,random} from '../src/field.js'
import {strideFeatures} from '../src/stride.js'

const origin=point(0,0)
function step(a,angle,length){
  return point(a.x+Math.sin(angle)*length,a.d+Math.cos(angle)*length)
}

// Sample the actual interior of the ray. A body behind either endpoint
// doesn't obstruct the line. The student only sees sparse distances.
function blocks(a,b,p){
  const dx=b.x-a.x,dd=b.d-a.d
  const x=p.x-a.x,d=p.d-a.d
  const along=x*dx+d*dd
  const length=dx*dx+dd*dd
  return along>0 && along<length && (x*dd-d*dx)**2<.47**2*length
}

// Roll out a short crossing under uncertainty in the other actor's pace.
// Penalize both first contact and time spent displacing another person.
// Later obstructions matter more as the rifle comes back up.
function rollout(end,other,target,look,drift,radius,player){
  let touched=false,loss=0
  for(let i=1;i<=24;i++){
    const t=i/24
    const pos=point(end.x*t,end.d*t)
    const body=point(other.x+drift.x*t,other.d+drift.d*t)
    const gap=distance(pos,body)
    if(gap<radius){
      touched=true
      loss+=3+4*(radius-gap)
    }
    if(target && blocks(pos,target,body)) loss+=4*t
    if(look && blocks(body,look,pos)) loss+=player?5:1.5
  }
  return loss/24+(touched?2:0)
}

function sample(role,rng){
  const civilian=role==='civilian'
  const player=role==='ally' && rng()<.56
  const other=step(origin,(rng()-.5)*(civilian ? .83 : 5.4),.8+3.9*rng())
  // In the pedestrian model use motion relative to an approaching player,
  // rotated so the player travels south.
  const end=civilian?point(2.6*rng()-1.3,.45+4.6*rng()):step(origin,2*Math.PI*rng(),.8+1.4*rng())
  const target=civilian?null:point(0,4+17*rng())
  let look=null
  if(player) look=step(other,(rng()-.5)*1.9,8)
  else if(!civilian && rng()<.62) look=target
  const radius=civilian||player ? .845 : .77
  const drift=step(origin,2*Math.PI*rng(),rng()*(civilian ? .52 : .42))
  return {
    features:strideFeatures(origin,end,other,target,look),
    loss:rollout(end,other,target,look,drift,radius,player)
  }
}

// Nonnegative ridge regression. Accumulate the normal equations once
// and solve by cyclic coordinate descent. More clearance can never
// increase an individual feature's contribution to the learned cost.
function train(role,seed){
  const rng=random(seed)
  const n=role==='civilian'?4:8
  const rhs=Array(n).fill(0)
  const gram=rhs.map(()=>Array(n).fill(0))
  for(let i=0;i<50000;i++){
    const {features,loss}=sample(role,rng)
    for(let j=0;j<n;j++){
      rhs[j]+=features[j]*loss
      for(let k=0;k<n;k++) gram[j][k]+=features[j]*features[k]
    }
  }
  const weights=Array(n).fill(0)
  for(let pass=0;pass<160;pass++){
    for(let j=0;j<n;j++){
      let residual=rhs[j]
      for(let k=0;k<n;k++) if(k!==j) residual-=gram[j][k]*weights[k]
      weights[j]=Math.max(0,residual/(gram[j][j]+10))
    }
  }
  return weights.map(w=>Number(w.toFixed(6)))
}

const weights={
  enemy:train('enemy',191901),
  ally:train('ally',191902),
  civilian:train('civilian',191903)
}
const path=new URL('../src/strideWeights.json',import.meta.url)
if(process.argv.includes('--check')) assert.deepEqual(weights,JSON.parse(readFileSync(path)))
else writeFileSync(path,JSON.stringify(weights)+'\n')
console.log(weights)
