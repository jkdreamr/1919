import {random} from './field.js'
import {write} from './hangul.js'

// Between chapters Jun-seo's book lies open. The names that the player had a
// hand in are on the page. It keeps no count and gives no marks: whoever came
// through is written in ink, whoever didn't has a small pine twig drawn beside
// the name, and a name nobody asked for in time is an empty line.
const here='here',gone='gone',blank='blank'
const pages={
  // The four who learned their letters with him that winter, and the woman
  // who gave her rice away. Gap-su's line waits if nobody knocked there.
  4:({known})=>[['금순',here],['봉구',here],['분이',here],['옥분',here],['조말순',here],['윤갑수',known.has('yunsOut')?here:blank]],
  // He wrote the first of these on the mountain, with Seong-ho's brush.
  5:({known})=>[['이동욱',gone],['정해수',known.has('haeSuHome')?here:gone],['박칠복',known.has('chilBokHome')?here:gone],['윤남일',here],['최성호',here]],
  raid:({raid={}})=>[
    ['오만수',raid.manSu==='home'?here:gone],
    ['덕재',raid.deokJae==='home'?here:gone],
    ['남일',raid.namIl==='lost'?gone:here]
  ],
  // Nobody goes into a book by accident, not even her.
  11:({known})=>known.has('oxHome')?[['누렁이',here]]:[],
  7:({known})=>[
    known.has('grandmotherSafe')?['간난이',here]:['샘골 할머니',gone],
    ['찬이',known.has('dolSafe')?here:gone],
    // The old man whose name they only had from the army, the potter's wife,
    // and room for somebody three days old.
    ...known.has('springHollow')?[['허칠성',known.has('chilSeong')?here:gone],['순임',gone],['아기',blank]]:[],
    ['버들골',here],['감나무골',here],['샘골',here]
  ]
}
export const setPage=(part,names)=>{pages[part]=names}
export const namesOf=(part,{known=[],raid,valley}={})=>pages[part]?.({known:new Set(known),raid,valley})??[]

const ink='#2a211a'
function paper(ctx,w,h,rng){
  const base=ctx.createLinearGradient(0,0,w,h)
  base.addColorStop(0,'#d9ceb4')
  base.addColorStop(.55,'#cdbf9f')
  base.addColorStop(1,'#b5a482')
  ctx.fillStyle=base
  ctx.fillRect(0,0,w,h)
  for(let i=0;i<1500;i++){
    ctx.strokeStyle=i%3?'#8d7a5316':'#fff6dc1c'
    ctx.lineWidth=.5+rng()
    const x=rng()*w,y=rng()*h,a=rng()*7
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.quadraticCurveTo(x+Math.cos(a)*9,y+Math.sin(a)*9,x+Math.cos(a+.7)*20,y+Math.sin(a+.7)*20)
    ctx.stroke()
  }
  // The gutter, the thumbed corner and a ring from a wet bowl.
  const fold=ctx.createLinearGradient(0,0,w*.09,0)
  fold.addColorStop(0,'#2b20129c')
  fold.addColorStop(1,'#2b201200')
  ctx.fillStyle=fold
  ctx.fillRect(0,0,w,h)
  ctx.strokeStyle='#6d502a1f'
  ctx.lineWidth=h*.012
  ctx.beginPath()
  ctx.arc(w*.87,h*.86,h*.17,2.9,6.1)
  ctx.stroke()
}
function twig(ctx,x,y,size){
  ctx.lineWidth=size*.05
  ctx.beginPath()
  ctx.moveTo(x,y+size*.5)
  ctx.quadraticCurveTo(x+size*.05,y+size*.1,x+size*.02,y-size*.3)
  for(let i=0;i<5;i++) for(const side of [-1,1]){
    const at=y+size*(.32-i*.13)
    ctx.moveTo(x+size*.03,at)
    ctx.lineTo(x+side*size*(.27-i*.025),at-size*.2)
  }
  ctx.stroke()
}

// Written from the right, top to bottom, the way his father taught him.
// Returns a function that draws the page as far as a time in seconds.
export function openBook(canvas,entries,{size=[520,660],seed=1,still}={}){
  const scale=Math.min(2,globalThis.devicePixelRatio||1)
  const [w,h]=size
  canvas.width=w*scale
  canvas.height=h*scale
  const ctx=canvas.getContext('2d')
  const sheet=canvas.ownerDocument.createElement('canvas')
  sheet.width=canvas.width
  sheet.height=canvas.height
  const gap=Math.min(.16,.76/Math.max(1,entries.length))
  const back=sheet.getContext('2d')
  back.scale(scale,scale)
  paper(back,w,h,random(seed*71))
  back.fillStyle='#7c2b1c30'
  for(let i=0;i<Math.max(5,entries.length);i++) back.fillRect(w*(.935-gap*(i+1)),h*.07,1.2,h*.86)
  const letters=entries.reduce((n,[name])=>n+name.length+2,0)
  let shown=-1
  return time=>{
    const upTo=still?Infinity:time*5.2
    if(Math.min(letters,Math.floor(upTo))===shown) return shown>=letters
    shown=Math.min(letters,Math.floor(upTo))
    ctx.setTransform(1,0,0,1,0,0)
    ctx.drawImage(sheet,0,0)
    ctx.scale(scale,scale)
    ctx.strokeStyle=ink
    let left=shown
    entries.forEach(([name,state],i)=>{
      const rng=random(seed*13+i*7)
      const x=w*(.955-gap*(i+1)),y=h*.15
      if(left<=0) return
      if(state===blank){
        left-=name.length+2
        ctx.globalAlpha=.28
        ctx.fillStyle=ink
        ctx.fillRect(x+w*gap*.32,y,1.4,h*.4)
        ctx.globalAlpha=1
        return
      }
      const text=name.slice(0,Math.max(0,left))
      left-=name.length
      ctx.globalAlpha=.9
      const end=write(ctx,text,x,y,Math.min(w*gap*.64,h*.74/name.length),{rng,down:true,weight:.07})
      if(state===gone && left>0) twig(ctx,x+w*gap*.28,end+h*.05,w*gap*.56)
      ctx.globalAlpha=1
      left-=2
    })
    return shown>=letters
  }
}
