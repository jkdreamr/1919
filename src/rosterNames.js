import {Lesson} from './lesson.js'

// Names written in Seong-ho's book, stroke by stroke, the way Eun-ji taught
// him: S runs down, D runs right. Same slate space as the lessons.
const ring=(x,y,r)=>{
  const points=[]
  for(let i=0;i<=12;i++) points.push(Math.round(x-r*Math.sin(i/6*Math.PI)),Math.round(y-r*Math.cos(i/6*Math.PI)))
  return ['D',...points]
}
const names={
  haeSu:{title:'Write his name',name:'정해수  ·  Jeong Hae-su',paths:[
    ['D',50,58,150,58,58,130],['S',104,94,152,130],['D',164,92,200,92],['S',200,42,200,164],ring(122,218,36),
    ['D',284,42,318,42],['D',258,74,344,74],ring(301,126,27),['S',366,42,366,236],['D',366,132,398,132],['S',398,36,398,242],
    ['S',532,46,468,140],['S',532,80,594,140],['D',450,172,612,172],['S',531,172,531,252]
  ]},
  lee:{title:'Write his name',name:'이동욱  ·  Lee Dong-wook',paths:[
    ring(92,136,44),['S',186,42,186,240],
    ['D',250,54,362,54],['S',250,54,250,118,366,118],['S',306,140,306,168],['D',234,170,380,170],ring(306,222,31),
    ring(530,70,31),['D',450,128,612,128],['S',530,128,530,162],['D',474,184,588,184,588,252]
  ]}
}
export const writeName=who=>Object.assign(new Lesson(),names[who],{roster:true})
