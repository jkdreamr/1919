// The acting of cast.js, sampled once, for a crowd without rigs of its own.
// Every still holds the joints of the sewn clothes in the space of the root,
// as three rows of four for each joint.
import * as THREE from 'three'
import {figures,RIG} from './figure.js'

const WIDE=RIG*12, HAND=9
const STILLS=12, APART=.68, RAISE=5, STEPS=16, DEEP=3, CALM=4
const TAU=Math.PI*2
// Twelve stills at most: two of each of two levels, for standing, walking and ducking.
const part=Array(12).fill(new Float32Array(WIDE)),share=Array(12).fill(0)
const whole=new THREE.Matrix4(),spot=new THREE.Vector3()
const palm=figures&&new THREE.Vector3(0,-.31,0).applyMatrix4(figures.unbind[HAND].clone().invert())

export class Acted{
  constructor(rig,field,start=0){
    const {figure,pose}=rig.userData
    const rows=[],gait={index:1,speed:0,length:0,run:0,forward:1,across:0,dx:0,dz:0,turn:0,spin:0,bank:0,sit:0}
    let time=start
    const act=(state,keep)=>{
      pose({time,walk:0,pace:0,gait,field,alive:true,...state})
      if(!keep) return
      const row=new Float32Array(WIDE)
      figure.body.updateMatrix()
      figure.bones.forEach((bone,i)=>{
        const e=whole.multiplyMatrices(figure.body.matrix,bone).elements
        for(let k=0;k<3;k++) for(let c=0;c<4;c++) row[i*12+k*4+c]=e[c*4+k]
      })
      rows.push(row)
    }
    // Each stretch runs long enough for the slow easing in the rig to settle.
    for(const carryingFlag of [false,true]){
      for(let raise=0;raise<=RAISE;raise++){
        time=start
        const state={carryingFlag,wave:raise/RAISE,mouth:raise>2?.6:0}
        for(let i=-4;i<STILLS*4;i++,time+=APART/4) act(state,i>=0&&i%4===0)
      }
      for(const run of [0,1]){
        Object.assign(gait,{run,speed:run?3.6:1.35})
        for(let i=-STEPS;i<STEPS;i++,time+=TAU/STEPS/(run?13.3:6.3))
          act({carryingFlag,walk:1,pace:(i+STEPS)/STEPS*TAU,duck:run*.3,fear:run},i>=0)
      }
      Object.assign(gait,{run:0,speed:0})
      for(let deep=1;deep<=DEEP;deep++)
        for(let i=-3;i<CALM*3;i++,time+=.17) act({carryingFlag,duck:deep/DEEP,fear:1},i>=0&&i%3===0)
    }
    this.rows=rows
    this.wide=0
  }
  // Only a skirt or a long coat hangs on the last joints.
  wears({joints,share}){
    for(let i=0;i<share.array.length;i++) if(share.array[i]) this.wide=Math.max(this.wide,(joints.array[i]+1)*12)
  }
  // Mix the stills for one person into `out` at row `at`.
  write(out,at,{wave=0,walk=0,run=0,duck=0,cycle=0,flag=false},time){
    const begin=at*WIDE,first=flag?this.rows.length/2:0
    let used=0
    const add=(i,weight)=>{
      if(weight<.004) return
      part[used]=this.rows[first+i]
      share[used++]=weight
    }
    const between=(offset,count,position,weight)=>{
      const i=Math.floor(position),t=position-i
      add(offset+i%count,(1-t)*weight)
      add(offset+(i+1)%count,t*weight)
    }
    const going=Math.min(1,walk),low=duck*DEEP
    const crouch=Math.min(1,low)*(1-run*going),up=1-crouch
    if(going<1){
      const beat=((time/APART)%STILLS+STILLS)%STILLS,level=Math.min(RAISE,wave*RAISE),i=Math.min(RAISE-1,Math.floor(level))
      between(i*STILLS,STILLS,beat,up*(1-going)*(1-level+i))
      between((i+1)*STILLS,STILLS,beat,up*(1-going)*(level-i))
    }
    if(going){
      const step=((cycle/TAU)%1+1)%1*STEPS,offset=(RAISE+1)*STILLS
      between(offset,STEPS,step,up*going*(1-run))
      between(offset+STEPS,STEPS,step,up*going*run)
    }
    if(crouch){
      const offset=(RAISE+1)*STILLS+2*STEPS,beat=((time/.51)%CALM+CALM)%CALM
      const i=Math.max(0,Math.min(DEEP-2,Math.floor(low)-1)),t=Math.min(1,Math.max(0,low-1-i))
      between(offset+i*CALM,CALM,beat,crouch*(1-t))
      between(offset+(i+1)*CALM,CALM,beat,crouch*t)
    }
    // Unrolled for the two usual cases: this is most of what a crowd costs.
    const [a,b,c,d]=part,[p,q,r,s]=share,{wide}=this
    if(used===2) for(let k=0,o=begin;k<wide;k+=4,o+=4){
      out[o]=a[k]*p+b[k]*q
      out[o+1]=a[k+1]*p+b[k+1]*q
      out[o+2]=a[k+2]*p+b[k+2]*q
      out[o+3]=a[k+3]*p+b[k+3]*q
    }else if(used>3) for(let k=0,o=begin;k<wide;k+=4,o+=4){
      out[o]=a[k]*p+b[k]*q+c[k]*r+d[k]*s
      out[o+1]=a[k+1]*p+b[k+1]*q+c[k+1]*r+d[k+1]*s
      out[o+2]=a[k+2]*p+b[k+2]*q+c[k+2]*r+d[k+2]*s
      out[o+3]=a[k+3]*p+b[k+3]*q+c[k+3]*r+d[k+3]*s
    }else for(let k=0;k<wide;k++) out[begin+k]=a[k]*p+(used>1?b[k]*q:0)+(used>2?c[k]*r:0)
    for(let n=4;n<used;n++) for(let k=0;k<wide;k++) out[begin+k]+=part[n][k]*share[n]
  }
  // Where the hand with the flag ended up.
  static hand(out,at,target){
    const o=at*WIDE+HAND*12
    spot.copy(palm)
    const row=k=>out[o+k*4]*spot.x+out[o+k*4+1]*spot.y+out[o+k*4+2]*spot.z+out[o+k*4+3]
    return target.set(row(0),row(1),row(2))
  }
}
// A row of a texture for each of `count` people.
export function jointTexture(count){
  const texture=new THREE.DataTexture(new Float32Array(count*WIDE),WIDE/4,count,THREE.RGBAFormat,THREE.FloatType)
  texture.needsUpdate=true
  return texture
}
