// Write down what a game makes audible, so it can be rendered afterwards.
import {Hearing} from '../../src/hearing.js'

// A stand-in for Sound that keeps the calls instead of playing them.
export class Trace {
  constructor(clock){
    this.calls=[]
    this.last={}
    for(const name of ['play','shout','cry','loop','speak','stopLine','combat','house']) this[name]=(...args)=>{
      this.calls.push([+clock().toFixed(3),name,...args.map(a=>a?.hp===undefined && a?.x===undefined?a:this.name(a))])
      return Promise.resolve()
    }
    // Numbers Hearing leaves behind are only worth a line when they change.
    for(const name of ['heat','hush','yaw','enclosure','hour','rain','river','riverPan','district']){
      Object.defineProperty(this,name,{get:()=>this.last[name],set:value=>{
        if(typeof value==='number') value=Math.round(value*50)/50
        if(this.last[name]===value) return
        this.last[name]=value
        this.calls.push([+clock().toFixed(3),name,value])
      }})
    }
    this.names=new Map()
  }
  name(thing){
    if(!this.names.has(thing)) this.names.set(thing,'who'+this.names.size)
    return this.names.get(thing)
  }
  warm(){}
  cacheLine(){}
  track(){}
}
export function listen(clock=()=>0){
  const trace=new Trace(clock)
  return {trace,hearing:new Hearing(trace)}
}
