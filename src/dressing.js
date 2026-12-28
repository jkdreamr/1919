import {bench,press,signs} from './places.js'
import {basin,baskets as stacked,beds,board,jar,letters,parcel,pressLamp,shoes,stack,stakeRow,stakes,toolbox,transit,tree,washing} from './village.js'
import {ledger,typeCase} from './marketDay.js'
import {flagTable,wash} from './marketStreets.js'
import {ajar} from './flight.js'

// Where the small things lie, worked out from what has happened. Chapters
// never place a prop themselves: they change a fact and it turns up here.
const {PI,sin,cos}=Math
const upright={pitch:0}

function* home(ops){
  const {facts,game}=ops,{deeds}=game,past=event=>game.past(event)
  const {hour}=facts,dark=hour==='night'||hour==='dawn'
  const pulled=facts.pulled??[]
  if(!dark && !past('letter')){
    for(const [i,{x,d}] of stakes.entries()){
      if(!pulled.includes(i) && !past('stakes')) yield ['stake'+i,{kind:'stake',number:i,x,d,yaw:-1.9+.2*sin(i*3),roll:.05*sin(i*5)}]
      else yield ['hole'+i,{kind:'hole',x,d}]
    }
    yield ['transit',{kind:'transit',...transit,yaw:-1.95}]
  }
  // The rest stand in Father's own fence, first tied in and then, by the time
  // it is dark, driven in.
  const some=facts.have??6,driven=past('letter'),row=game.at('fence')?facts.hid:past('fence')
  if(row) for(const [i,{x,d}] of stakeRow.entries()) if(i<some){
    const fell=facts.fell && i===2 && !driven
    yield ['post'+i+(row>1||row===true),{kind:'stake',number:i,muddy:row!==1,x:x+(fell?.75:0),d,yaw:row===1?PI/2:-PI/2,...fell?{y:.035,pitch:PI/2,yaw:1.1}:{y:driven?.06:.2,roll:driven?0:.05*sin(i*4)}}]
  }
  if(past('hush')){
    const tied=game.at('threshold')
    const loose=!!facts.mend && !tied
    yield ['toolbox'+loose,{kind:'toolbox',open:loose,...toolbox,yaw:.4}]
    if(tied && !(facts.door>3)) yield ['bundle',{kind:'bundle',x:toolbox.x,d:toolbox.d,y:.07,yaw:.4,scale:1.5}]
  }
  if(!dark && !past('letter')){
    for(const {letter,x,d} of signs) yield ['sign'+letter,{kind:'jamo',text:letter,x,d:d+.135,y:1.3,yaw:0}]
    for(const {letter,x,d} of letters) yield ['big'+letter,{kind:'jamo',big:true,text:letter,x,d,y:.03,yaw:0}]
    if(!deeds.has('kite')) yield ['kite',{kind:'kite',x:tree.x+.2,d:tree.d-.35,y:2.75,yaw:PI-.5,pitch:-.9,roll:.35}]
    else yield ['kiteUp',{kind:'kite',x:27,d:36,y:9,yaw:PI,pitch:-.6,flying:true}]
    yield ['notice',{kind:'notice',x:board.x+.62,d:board.d,yaw:-PI/2}]
    const over=facts.tipped
    for(const i of [0,1,2]) yield ['basket'+i+!!over,{kind:'basket',...over?{x:over.x+[-.3,.5,.1][i],d:over.d+[-.5,0,.6][i],y:.18,pitch:1.4,yaw:i*2}:{x:stacked.x,d:stacked.d,y:.3*i,yaw:i}}]
    if(over) for(let i=0;i<7;i++) yield ['radish'+i,{kind:'radish',x:over.x+.9*sin(i*2.3),d:over.d+.8*cos(i*1.7),y:.05,yaw:i*1.9}]
    yield ['washing'+(facts.sheet==='down'),{kind:'sheet',down:facts.sheet==='down',w:washing.w,x:washing.x,d:washing.d,yaw:PI/2}]
  }
  // The print shop.
  if(!past('home')){
    const hid=Array.isArray(facts.hid)?facts.hid:[],hanging=past('press')?0:Math.min(16,facts.sheets??0)
    if(hanging) yield ['drying'+hanging,{kind:'drying',count:hanging,x:press.x+1.1,d:press.d+1.3,y:2.15,yaw:PI/2}]
    if(past('press') && !hid.includes('paper')) yield ['pile',{kind:'pile',count:40,...stack,y:.82,yaw:.2}]
    yield ['shopLamp',{kind:'lamp',...pressLamp,scale:3.4}]
    if(facts.lamp===1 && dark) yield ['shopFlame',{kind:'flame',...pressLamp,scale:3.4}]
    yield ['jar',{kind:'jar',...jar,size:1.5}]
    if(game.at('press') && facts.print>0) yield ['bed'+facts.sheets,{kind:'handbill',x:bench.x+.02*sin(facts.sheets*3),d:bench.d,y:.945,yaw:PI/2+.04*sin(facts.sheets*5)}]
    if(hid.includes('press')) yield ['cover',{kind:'cover',x:press.x-.2,d:press.d+.5,y:1.42}]
  }
  if(past('hush')){
    const at={x:-1.35,d:.5,y:.02}
    yield ['homeLamp',{kind:'lamp',...at,scale:.8}]
    // Turned down low in the morning. Somebody has been up to boil the rice.
    yield ['homeFlame'+game.at('threshold'),{kind:'flame',...at,...game.at('threshold')?{scale:.5,lamp:.6}:{scale:.8}}]
  }
  if(past('hush') && !game.at('threshold')) yield ['basin',{kind:'basin',...basin}],yield ['dish',{kind:'bowl',empty:true,x:basin.x-.3,d:basin.d+.1,y:.01}]
  if(facts.tally && dark) yield ['tally',{kind:'tally',count:1,x:2.31,d:3.42,y:.47,yaw:PI}]
  if(game.at('threshold')){
    const {father,mother,sister}=beds
    yield ['quilt',{kind:'quilt',small:true,color:0x8c5a55,x:sister.x,d:sister.d-.09,yaw:PI,y:.02}]
    yield ['his',{kind:'quilt',color:0x66747f,x:father.x,d:father.d-.2,yaw:PI,y:.02}]
    yield ['hers',{kind:'quilt',color:0x6f6a56,x:mother.x,d:mother.d-.2,yaw:PI,y:.02}]
    yield ['chalk',{kind:'chalk',x:sister.x-.5,d:sister.d-.95,y:.03,yaw:.6}]
    if(deeds.has('sheetLeft')) yield ['left',{kind:'handbill',x:sister.x-.55,d:sister.d-.7,y:.02,yaw:1.2}]
  }
  if(game.at('threshold')){
    if(facts.door<2) yield ['sandals',{kind:'sandals',...shoes,yaw:PI}],yield ['half',{kind:'chalk',x:shoes.x-.06,d:shoes.d-.02,y:.045,yaw:.4}]
    yield ['small',{kind:'sandals',small:true,x:shoes.x+.42,d:shoes.d,yaw:PI+.1}]
    if(facts.door<3) yield ['parcel',{kind:'parcel',...parcel,yaw:.3}]
  }
}

function* market(ops){
  const {facts,game}=ops,{deeds}=game,past=event=>game.past(event)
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
  // The washing place, a stone for whoever comes and two tubs between them.
  for(const [i,[kind,x,d,color,yaw]] of [['washstone',0,-.06,0xe0d8c4,.1],['washstone',-.73,.31,0x8d9aa6,2.5],['tub',.7,.12,0xd8d0bd,0],
    ['tub',-.62,-.52,0x8b98a2,1],['tub',.62,-.52,0xe2dac8,2]].entries()) yield ['wash'+i,{kind,color,x:wash.x+x,d:wash.d+d,yaw}]
  if(!game.at('wash') || !(facts.wash>1)) yield ['bat',{kind:'beater',x:wash.x+.16,d:wash.d-.2,y:.235,pitch:PI/2,yaw:.5}]
  // What people ran out of.
  for(const [i,lost] of (facts.litter??[]).entries()) yield ['lost'+i,{...lost,y:.015,...lost.kind==='gat' && {roll:i%2?PI-.2:.12,y:i%2?.13:.015}}]
  for(const {x,d} of ajar(ops)) yield ['door'+d,{kind:'doorway',x:x-Math.sign(x)*.1,d,y:.42,yaw:x>0?-PI/2:PI/2}]
  if(facts.salt?.d) yield ['spilled',{kind:'salt',spilled:true,...facts.salt,yaw:.4}]
  if(facts.dropped) yield ['dropped',{kind:'typecase',count:facts.type,...facts.dropped,y:.02,yaw:1.1}]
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
