import {bench,desk,press,signs} from './places.js'
import {basin,bedroom,board,jar,letters,pages,parcel,pressLamp,shoes,stack,stakeRow,stakes,toolbox,transit,tree,washing} from './village.js'
import {ledger,typeCase} from './marketDay.js'
import {flagTable} from './marketStreets.js'
import {ajar} from './flight.js'

// Where the small things lie, worked out from what has happened. Chapters
// never place a prop themselves: they change a fact and it turns up here.
const {PI,sin,cos}=Math
const upright={pitch:0}

function* home(ops){
  const {facts,game}=ops,{deeds}=game,past=event=>game.past(event)
  const {hour}=facts,dark=hour==='night'||hour==='dawn'
  const pulled=facts.pulled??[]
  if(!past('class')){
    for(const [i,{x,d}] of stakes.entries()){
      if(!pulled.includes(i) && !past('stakes')) yield ['stake'+i,{kind:'stake',number:i,x,d,yaw:-1.9+.2*sin(i*3),roll:.05*sin(i*5)}]
      else yield ['hole'+i,{kind:'hole',x,d}]
    }
    yield ['transit',{kind:'transit',...transit,yaw:-1.95}]
  }
  // What she let fall on the way, until somebody picks it up.
  if(game.at('stakes')) for(const drop of facts.drops??[]) if(!drop.got && !drop.taken) yield ['drop'+drop.number,{kind:'stake',number:drop.number,x:drop.x,d:drop.d,y:.035,yaw:drop.yaw,pitch:PI/2}]
  // The rest stand in Father's own fence, first tied in and then driven in.
  const some=6-(facts.drops??[]).filter(drop=>!drop.got).length,row=game.at('fence')?facts.hid:past('fence')
  if(row && !past('home') || game.at('mend') || past('mend')) for(const [i,{x,d}] of stakeRow.entries()) if(i<some){
    const fell=facts.fell && i===2 && !past('home')
    yield ['post'+i+(row>1||row===true),{kind:'stake',number:i,x:x+(fell?.75:0),d,yaw:row===1?PI/2:-PI/2,...fell?{y:.035,pitch:PI/2,yaw:1.1}:{y:past('mend')||game.at('mend')&&facts.struck>=i*2+2?.06:.2,roll:past('mend')?0:.05*sin(i*4)}}]
  }
  if(game.at('mend')) yield ['toolbox'+(facts.mend?1:0),{kind:'toolbox',open:!!facts.mend,...toolbox,yaw:.4}]
  if(!dark && !past('letter')){
    for(const {letter,x,d} of signs) yield ['sign'+letter,{kind:'jamo',text:letter,x,d:d+.135,y:1.3,yaw:0}]
    if(!past('class')) for(const {letter,x,d} of letters) if(!(facts.rubbed??[]).includes(letter)) yield ['big'+letter,{kind:'jamo',big:true,text:letter,x,d,y:.03,yaw:0}]
    if(facts.lunch) yield ['lunch',{kind:'parcel',x:23.6,d:28.6,yaw:.5}]
    if(!deeds.has('kite')) yield ['kite',{kind:'kite',x:tree.x+.2,d:tree.d-.35,y:2.75,yaw:PI-.5,pitch:-.9,roll:.35}]
    else yield ['kiteUp',{kind:'kite',x:27,d:36,y:9,yaw:PI,pitch:-.6,flying:true}]
    yield ['notice'+(facts.torn?1:0),{kind:'notice',torn:!!facts.torn,x:board.x+.62,d:board.d,yaw:-PI/2}]
    // She has taken it in by the time anybody walks back that way.
    if(!past('fence')) yield ['washing'+(facts.sheet==='down'),{kind:'sheet',down:facts.sheet==='down',w:washing.w,x:washing.x,d:washing.d,yaw:PI/2}]
  }
  if(game.at('letter')) for(const [i,{x,d}] of pages.entries())
    yield ['page'+i,{kind:'letter',text:i?'돈은 못 보냅니다 찾지 마세요':'어머니 저는 강 건너는 일을 합니다',x,d,y:.965,yaw:PI/2+.12*(i?1:-1)}]
  // The print shop.
  if(!past('hush')||hour==='dusk'){
    const hid=Array.isArray(facts.hid)?facts.hid:[],hanging=past('press')?0:Math.min(16,facts.sheets??0)
    if(hanging) yield ['drying'+hanging,{kind:'drying',count:hanging,x:press.x+1.1,d:press.d+1.3,y:2.15,yaw:PI/2}]
    if(past('press') && !hid.includes('paper')) yield ['pile',{kind:'pile',count:40,...stack,y:.82,yaw:.2}]
    yield ['shopLamp',{kind:'lamp',...pressLamp,scale:3.4}]
    if(facts.lamp===1 && dark!==(hour==='dusk')) yield ['shopFlame',{kind:'flame',...pressLamp,scale:3.4}]
    yield ['jar',{kind:'jar',...jar,size:1.5}]
    if(game.at('press') && facts.print>1) yield ['bed'+facts.sheets,{kind:'handbill',x:bench.x+.02*sin(facts.sheets*3),d:bench.d,y:.945,yaw:PI/2+.04*sin(facts.sheets*5)}]
    if(hid.includes('press')) yield ['cover',{kind:'cover',x:press.x-.2,d:press.d+.5,y:1.42}]
  }
  if(facts.lamp===2||facts.lamp===3||hour==='dawn'){
    const at=hour==='night'&&facts.lamp===3?{x:desk.x+.28,d:desk.d+.17,y:.31}:{x:-1.35,d:.5,y:.02}
    yield ['homeLamp'+facts.lamp,{kind:'lamp',...at,scale:.8}]
    if(facts.lamp>1) yield ['homeFlame'+facts.lamp,{kind:'flame',...at,scale:.8}]
  }
  if(game.at('supper')) yield ['basin',{kind:'basin',...basin}],yield ['dish'+(facts.washed?1:0),{kind:'bowl',empty:true,x:basin.x-.3,d:basin.d+.1,y:.01,roll:facts.washed?PI-.2:0}]
  if(facts.tally && dark) yield ['tally',{kind:'tally',count:1,x:1.05,d:3.31,y:1.02,yaw:PI}]
  if(game.at('fold')) {
    const n=facts.folded??0
    if(n<3) yield ['loose'+n,{kind:'pile',count:24-8*n,x:desk.x-.2,d:desk.d+.02,y:.31,yaw:.1}]
    for(let i=0;i<n;i++) yield ['bundle'+i,{kind:'bundle',x:desk.x+.24-.0*i,d:desk.d-.2+.01*(i%2),y:.31+.05*(i%3)-.0,yaw:.1*sin(i*2)+(i>1?.4:0),scale:.85}]
  }
  if(game.at('fold')||game.at('threshold')){
    const {x,d}=bedroom.bed
    yield ['quilt',{kind:'quilt',small:true,color:0x8c5a55,x,d:d-.02,yaw:PI,y:.02}]
    yield ['hers',{kind:'chalk',x:x-.34,d:d+.42,y:.07,yaw:.6}]
    if(game.at('threshold')) yield ['theirs',{kind:'quilt',color:0x66747f,x:-2.05,d:-1.75,yaw:PI,y:.02,scale:1.12}]
    if(deeds.has('sheetLeft')) yield ['left',{kind:'handbill',x:bedroom.x+.3,d:bedroom.d+.1,y:.02,yaw:1.2}]
  }
  if(game.at('threshold')){
    if(facts.door<2) yield ['sandals',{kind:'sandals',...shoes,yaw:PI}],yield ['half',{kind:'chalk',x:shoes.x-.06,d:shoes.d-.02,y:.045,yaw:.4}]
    yield ['small',{kind:'sandals',small:true,x:shoes.x+.42,d:shoes.d,yaw:PI+.1}]
    if(facts.door<3) yield ['parcel',{kind:'parcel',...parcel,yaw:.3}]
  }
}

function* market(ops){
  const {facts,game}=ops,{deeds}=game,past=event=>game.past(event),{friend}=game.tags
  if(!past('chant')) yield ['writing'+(facts.ink?1:0),{kind:'writing',spilled:!!facts.ink,x:3.5,d:3.3,yaw:-PI/2}]
  for(const [i,[x,d,kind]] of baskets.entries()) yield ['ware'+i,{kind,x,d,yaw:i*1.7,size:.8}]
  if(!past('typecase')||game.at('arrest')){
    if(!(facts.type>3)||!past('typecase')) yield ['case'+(facts.type??0),{kind:'typecase',count:facts.type??0,x:typeCase.x+.35,d:typeCase.d+.9,y:.82,yaw:PI/2}]
    yield ['ledger'+(facts.ledger?1:0),{kind:'ledger',burnt:!!facts.ledger,x:ledger.x,d:ledger.d,y:.84,yaw:.5}]
    yield ['shopLamp',{kind:'lamp',...pressLamp,scale:3.4}]
  }
  // Nobody has seen one for nine years. It lies on the table until it is right.
  if(game.at('flag')){
    const marks=[0,1,2,3].map(at=>facts.flag?.find(mark=>mark.at===at)?.sign??'-').join('')
    yield ['flag'+marks,{kind:'taegukgi',marks,w:1.32,x:flagTable.x,d:flagTable.d,y:.795,yaw:PI}]
  }
  // What people ran out of.
  for(const [i,lost] of (facts.litter??[]).entries()) yield ['lost'+i,{...lost,y:.015,...lost.kind==='gat' && {roll:i%2?PI-.2:.12,y:i%2?.13:.015}}]
  for(const {x,d} of ajar(ops)) yield ['door'+d,{kind:'doorway',x:x-Math.sign(x)*.1,d,y:.42,yaw:x>0?-PI/2:PI/2}]
  if(facts.end>2) yield ['spilled',{kind:'salt',spilled:true,x:facts.salt?.x??friend.x,d:facts.salt?.d??friend.d,yaw:.4}]
  // It has been up there since yesterday.
  if(deeds.has('kite')) yield ['kiteUp',{kind:'kite',x:27,d:36,y:13,yaw:PI,pitch:-.6,flying:true}]
}
const baskets=[[-3.6,-20.9,'basket'],[4,-17.4,'jar'],[4.1,-18.7,'jar'],[3.1,-13.9,'basket'],[-3.3,-11.5,'kettle'],[2.7,-6.7,'sack'],[3.3,-7.6,'sack'],[-3.4,-16.8,'sack']]

const plans={0:home,1:market}
export function dress(ops){
  const {game,field,clock}=ops
  const shown=ops.dressing??={at:-1,items:new Map()}
  const flying=shown.items.get('kiteUp')
  if(flying){
    flying.x=27+1.6*sin(clock*.31)+.5*sin(clock*.83)
    flying.d=36+1.1*cos(clock*.27)
    flying.y=(game.index?13:9)+.7*sin(clock*.61)
    flying.roll=.18*sin(clock*1.3)
  }
  const sheet=shown.items.get('washingfalse')
  if(sheet) sheet.roll=.07*sin(clock*1.1)+.03*sin(clock*2.7)
  if(clock-shown.at<.15 && shown.stage===game.stage) return
  Object.assign(shown,{at:clock,stage:game.stage})
  const now=new Map()
  for(const [id,spec] of plans[game.index](ops)){
    const known=shown.items.get(id)
    if(known && !spec.flying) Object.assign(known,spec)
    now.set(id,known??{...upright,...spec})
  }
  shown.items=now
  field.props=[...now.values()]
}
