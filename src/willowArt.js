import {column} from './setArt.js'
import {random} from './field.js'
import {places} from './settlement.js'

// What the garrison nailed up on the way into Willow Hollow: every household by
// the name of its head, and a line through each one that has been dealt with.
// He takes it down once he has read it, and carries it.
const households=['吳萬洙','金用石','李石乭','朴順伊','崔致伯','韓長孫','鄭春植','尹昌甫','金在九','姜福男','趙明仲','林得水','徐元植','安承國','黃甲童','白乃成','李基允','文大興','孫鳳九','朴正浩','南宮哲','金貴同','學堂']
const kept=[0,7,22]
export const willowSets=[
  {id:'list',far:22,shadow:false,at:game=>game.ops?.facts.split || game.past?.('descend')?null:{x:-2.508,d:places.list.d,y:1.64,yaw:-Math.PI/2},
    page:{px:1024,w:.82,l:.58,upright:true,text:households.join('')+'西溝二十三戶',draw(c,w,h){
      const rng=random(23),ink='#1d1a18'
      c.fillStyle='#d3c49c'
      c.fillRect(0,0,w,h)
      for(let i=0;i<900;i++){
        c.fillStyle=rng()>.5?'rgba(96,72,40,.1)':'rgba(255,248,222,.1)'
        c.fillRect(rng()*w,rng()*h,2+rng()*40,1)
      }
      column(c,'西溝二十三戶',w*.945,h*.1,h*.085,ink,.25)
      for(const [i,name] of households.entries()){
        const x=w*(.862-.073*(i%12)),y=h*(i<12?.09:.55)
        column(c,name,x,y+h*.03,h*.092,ink,.45)
        if(kept.includes(i)) continue
        // One pull of a wet brush, a little crooked, and drying towards the end.
        c.strokeStyle='rgba(136,26,20,.86)'
        c.lineCap='round'
        for(let k=0;k<3;k++){
          c.lineWidth=h*(.017-.004*k)
          c.beginPath()
          c.moveTo(x+(rng()-.5)*w*.012,y-h*.02+rng()*h*.02)
          c.quadraticCurveTo(x+(rng()-.5)*w*.02,y+h*.16,x+(rng()-.5)*w*.014,y+h*(.33-.05*k+rng()*.03))
          c.stroke()
        }
      }
      // Four nails, and the damp that has come up from the lower edge.
      const damp=c.createLinearGradient(0,h,0,h*.72)
      damp.addColorStop(0,'rgba(58,44,28,.45)')
      damp.addColorStop(1,'rgba(58,44,28,0)')
      c.fillStyle=damp
      c.fillRect(0,0,w,h)
      c.fillStyle='#2b2623'
      for(const [x,y] of [[.018,.03],[.982,.03],[.02,.965],[.98,.97]]){
        c.beginPath()
        c.arc(w*x,h*y,h*.013,0,7)
        c.fill()
      }
    }}},
  // Sun-a, in the cloth she was carried in, and then in old Mrs Yun's padded quilt.
  ...[[0x474d55,0x68645a],[0xcabd9e,0x8d6f63]].map(([color,edge],quilt)=>({id:'suna'+quilt,far:30,prop:{kind:'wrapped',color,edge},at(game){
    const her=game.tags?.bereaved,dug=game.ops?.facts.dug??0
    if(her?.pose!=='cradle' || her.hidden || dug>=3 || Number(dug>1)!==quilt) return null
    return {x:her.x+.25*Math.sin(her.yaw),d:her.d+.25*Math.cos(her.yaw),y:.46+(quilt?.01:0),yaw:her.yaw+Math.PI/2,pitch:.1}
  }}))
]
