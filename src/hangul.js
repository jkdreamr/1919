// Handwriting drawn stroke by stroke. A browser without Korean fonts shows
// empty boxes, and no font would look like a sergeant's pencil anyway.
const ring=(x,y,r)=>Array.from({length:13},(_,i)=>[x+r*Math.sin(i/12*7+.4),y-r*Math.cos(i/12*7+.4)])
const g=[[.08,.14],[.88,.1],[.8,.55],[.56,.96]]
const d=[[[.12,.12],[.88,.1]],[[.14,.12],[.12,.88],[.94,.84]]]
const s=[[[.52,.04],[.42,.48],[.04,.96]],[[.44,.42],[.96,.92]]]
const j=[[[.1,.12],[.9,.1],[.52,.5],[.04,.96]],[[.5,.5],[.96,.92]]]
const narrow=(strokes,left)=>strokes.map(line=>line.map(([x,y])=>[x*.48+(left?0:.52),y]))
const twice=strokes=>[...narrow(strokes,true),...narrow(strokes,false)]
const b=[[[.14,.05],[.14,.92],[.86,.92]],[[.86,.05],[.86,.92]],[[.14,.48],[.86,.48]]]
const consonants={
  ㄱ:[g],ㄴ:[[[.12,.05],[.12,.86],[.94,.82]]],ㄷ:d,
  ㄹ:[[[.1,.1],[.88,.08],[.86,.46],[.14,.5],[.12,.9],[.94,.86]]],
  ㅁ:[[[.12,.1],[.14,.92]],[[.12,.1],[.88,.1],[.86,.9],[.14,.9]]],ㅂ:b,ㅅ:s,ㅇ:[ring(.5,.52,.4)],ㅈ:j,
  ㅊ:[[[.36,0],[.66,.02]],...j.map(line=>line.map(([x,y])=>[x,.14+y*.86]))],
  ㅋ:[g,[[.1,.5],[.8,.46]]],ㅌ:[...d,[[.14,.5],[.84,.48]]],
  ㅍ:[[[.08,.12],[.92,.1]],[[.32,.12],[.36,.86]],[[.7,.12],[.64,.86]],[[.04,.9],[.96,.86]]],
  ㅎ:[[[.36,0],[.64,.02]],[[.06,.24],[.94,.22]],ring(.5,.68,.27)],
  ㄲ:twice([g]),ㄸ:twice(d),ㅃ:twice(b),ㅆ:twice(s),ㅉ:twice(j)
}
const bar=(x,top=0,low=1)=>[[x,top],[x-.02,low]]
const tick=(from,to,y)=>[[from,y],[to,y-.02]]
// Tall vowels stand to the right, flat ones lie under the consonant.
const tall={
  ㅏ:[bar(.3),tick(.3,.92,.46)],ㅑ:[bar(.3),tick(.3,.92,.34),tick(.3,.92,.6)],
  ㅓ:[bar(.72),tick(.04,.72,.46)],ㅕ:[bar(.72),tick(.06,.72,.34),tick(.04,.72,.6)],ㅣ:[bar(.5)],
  ㅐ:[bar(.2,.04,.94),bar(.8),tick(.2,.8,.46)],ㅔ:[bar(.46,.04,.94),bar(.86),tick(0,.46,.46)],
  ㅒ:[bar(.2,.04,.94),bar(.8),tick(.2,.8,.36),tick(.2,.8,.58)],ㅖ:[bar(.46,.04,.94),bar(.86),tick(0,.46,.36),tick(0,.46,.58)]
}
const flat={
  ㅗ:[[[.5,.05],[.5,.7]],tick(0,1,.74)],ㅛ:[[[.34,.05],[.36,.7]],[[.66,.05],[.64,.7]],tick(0,1,.74)],
  ㅜ:[tick(0,1,.26),[[.5,.26],[.48,1]]],ㅠ:[tick(0,1,.26),[[.34,.26],[.28,1]],[[.66,.26],[.66,1]]],ㅡ:[tick(0,1,.5)]
}
const both={ㅘ:['ㅗ','ㅏ'],ㅙ:['ㅗ','ㅐ'],ㅚ:['ㅗ','ㅣ'],ㅝ:['ㅜ','ㅓ'],ㅞ:['ㅜ','ㅔ'],ㅟ:['ㅜ','ㅣ'],ㅢ:['ㅡ','ㅣ']}
const first=[...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'],middle=[...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ']
const last=['','ㄱ','ㄲ','ㄱㅅ','ㄴ','ㄴㅈ','ㄴㅎ','ㄷ','ㄹ','ㄹㄱ','ㄹㅁ','ㄹㅂ','ㄹㅅ','ㄹㅌ','ㄹㅍ','ㄹㅎ','ㅁ','ㅂ','ㅂㅅ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ']

// Lines of points for one syllable, in a unit square with y pointing down.
export function syllable(letter){
  // A letter on its own, the way it is taught.
  if(consonants[letter]) return consonants[letter]
  const code=letter.charCodeAt(0)-0xac00
  if(code<0 || code>11171) return letter==='.'?[[[.1,.9],[.14,.94]]]:letter===','?[[[.14,.84],[.06,1]]]:[]
  const vowel=middle[Math.floor(code/28)%21],end=last[code%28]
  const [low,high]=both[vowel]??(flat[vowel]?[vowel,null]:[null,vowel])
  const body=end?.6:1,out=[]
  const put=(strokes,x,y,w,h)=>{for(const line of strokes) out.push(line.map(([u,v])=>[x+u*w,y+v*h]))}
  put(consonants[first[Math.floor(code/588)]],low&&!high?.2:.02,0,low&&!high?.6:.54,low?.5*body:.92*body)
  if(low) put(flat[low],high?0:.02,.52*body,high?.66:.96,.46*body)
  if(high) put(tall[high],.64,0,.36,body*(end?.98:1))
  if(end) [...end].forEach((c,i)=>put(consonants[c],.16+(end.length>1?i*.38:0),.66,end.length>1?.36:.66,.34))
  return out
}

// Write a line of text. Spaces advance by half a syllable.
export function write(ctx,text,x,y,size,{rng=()=>.5,down=false,weight=.09}={}){
  ctx.lineCap=ctx.lineJoin='round'
  for(const letter of text){
    if(letter!==' '){
      const tilt=(rng()-.5)*.09,lift=(rng()-.5)*size*.07
      for(const line of syllable(letter)){
        ctx.lineWidth=size*weight*(.8+.45*rng())
        ctx.beginPath()
        for(const [u,v] of line) ctx.lineTo(x+(u+tilt*v+(rng()-.5)*.03)*size*.86,y+lift+(v+(rng()-.5)*.03)*size*.92)
        ctx.stroke()
      }
    }
    const step=size*(letter===' '?.5:1.04)
    if(down) y+=step
    else x+=step
  }
  return down?y:x
}
