import {distance,point} from './field.js'
import {pitches} from './marketTown.js'
import {code,done,seatOf} from './noodleKitchen.js'

// The people who eat. Each one was in the street before the stall was, wants it
// his own way, and brings one thing: that the soldiers are here already, that
// everybody waits for the same telegram, that they are being looked for, and who
// will carry the day to the village.
export const line=name=>(ko,en)=>name+'|'+ko+'|'+en
export const D=line('Dong-wook'),J=line('Jun-seo'),S=line('Seong-ho'),B=line('Old woman'),G=line('Girl'),
  P=line('Orderly'),W=line('Carter'),C=line('Policeman'),M=line('Sergeant'),T=line('Tae-sik'),O=line('Ok-bun'),
  K=line('Gatekeeper'),L=line('Washerwoman')

const wrong=(bowl,want)=>done(bowl.c)==='raw'?'raw':bowl.glue||done(bowl.c)==='soft'?'soft':
  bowl.chili<(want.chili?.[0]??0)?'mild':bowl.chili>(want.chili?.[1]??5)?'hot':
    bowl.onion<(want.onion?.[0]??0)?'bare':bowl.broth>1?'brim':null

// want: least and most of each. ask and nag before, eat while, bye after.
export const guests={
  keeper:{seat:0,want:{},ask:[K('头一碗，给我。','First bowl’s mine.')],
    nag:[K('我不急。我是看门的。','I’m in no hurry. I just watch a gate.')],
    good:[],raw:[K('硬。跟我的凳子一样。','Hard. Like my stool.')],soft:[K('软。像我儿子。','Soft. Like my son.')],
    eat:[[K('昨儿夜里来了十个兵，骑着马。','Ten soldiers rode in last night.'),K('他们说别问。我就没问。','They said don’t ask. So I didn’t.')]],
    bye:[K('面粉里那块铁，我也没问。','I didn’t ask about the iron in your flour, either.')]},
  washer:{seat:0,want:{},ask:[L('빨래하다 왔어. 빨리 줘.','I’ve left my washing. Be quick.')],
    nag:[L('총각, 내 빨래가 마르겠어.','My washing’ll be dry before this comes.')],
    good:[],raw:[L('이건 빨랫줄로 써도 되겠다.','I could hang my washing on these.')],soft:[L('풀 먹일 때 이거 쓰면 되겠네.','I could starch shirts with this.')],
    eat:[[L('어젯밤에 군인이 열 명 왔어. 그 빨래를 내가 다 해.','Ten soldiers came last night. I get to wash all their shirts.'),L('말을 안 해 줘. 며칠 있다 나간대.','They won’t say. They’re riding out again in a few days.')]],
    bye:[L('경찰서 뒷마당이 온통 내 빨래야.','The whole yard behind the police post is full of my washing.')]},
  pyo:{seat:1,want:{onion:[2,4]},ask:[P('파 많이, 국물 적게, 면은 꼬들꼬들하게.','Plenty of onion, not much broth, and firm noodles.')],
    nag:[P('내가 바쁜 사람이라 그런 건 아니고.','Not that I’m a busy man or anything.')],
    good:[P('아이고, 살겠네. 저 안은 사흘째 된장국이오.','Oh, that’s better. We’ve had bean soup in there three days running.')],
    raw:[P('꼬들꼬들하다고 했지, 살려 두라고는 안 했소.','I said firm. I didn’t say leave them alive.')],
    soft:[P('아주 푹 삶았네.','Well, these are good and soft.')],
    bare:[P('파는 외상이오?','Do you owe me the onion?')],hot:[P('파를 달랬더니 불을 주네.','I ask for onion and he gives me fire.')],
    eat:[[P('어젯밤에 군인 열이 왔소. 말 열 마리 편자를 나더러 다 갈래요.','Ten soldiers came last night. And I have to shoe all ten horses.')]],
    bye:[P('오 전이라고 했소? 여기 사 전. 일 전은 입막음 값.','Five jeon, was it? Here’s four. One’s for keeping my mouth shut.')]},
  wang:{seat:2,want:{chili:[0,0]},ask:[W('하나. 큰 거. 고추, 안 돼.','One. Big. Chili, no.'),W('나, 먹어. 소, 못 먹어. 소, 내 그릇 먹어.','Me, yes. Ox, no. Ox eats my bowl.')],
    nag:[W('소, 배고파.','Ox is hungry.')],
    good:[W('…물고기? …맛있어.','…Fish? …Good.')],
    raw:[W('이거, 소 거. 나 이빨 없어.','This is for ox. I have no teeth.')],soft:[W('이거, 마셔?','This, I drink?')],hot:[W('고추! 소 먹으면, 끝. 마구간 없어. 한 번 먹었어.','Chili! Ox eats this, finish. No barn. He ate one time.')],
    eat:[[W('군대, 달구지 여섯 빌렸어. 갈 때 빈 거. 올 때… 안 비어.','Army hired six carts. Going, empty. Coming back… not empty.'),
      J('언제 가는데요?','When do they leave?'),W('몰라. 다 기다려. 전보.','Don’t know. Everybody waits. For the telegram.')]],
    bye:[]},
  cop:{seat:0,want:{chili:[3,5]},ask:[C('おい。辛いやつだ。','You. Make it hot.')],
    nag:[C('まだか。','Well?')],
    mild:[C('辛くない。','That’s not hot.')],
    good:[C('……ちょうどいい。','…Just right.')],raw:[C('朝鮮のそばは硬いな。','Tough, your Korean noodles.')],soft:[C('病人の飯か。','Is this for invalids?')],
    eat:[[C('怪しい若い男を見たら、すぐ知らせろ。','If you see any strange young men, report it at once.'),J('…수상한 젊은 남자를 보면 신고하래.','…He says to report any strange young men.'),D('…네! 바로요!','…Yes, sir! At once!')]],
    bye:[C('つけとけ。','I’ll pay later.')]},
  okbun:{seat:1,want:{},ask:[O('저도 하나 주세요. 할 말도 있고요.','One for me, please. I need to talk to you, too.')],
    nag:[O('천천히 하세요. 종이는 안 상해요.','Take your time. Paper doesn’t go bad.')],
    good:[],raw:[O('씹을수록… 오래 씹히네요.','The more you chew it, the more… you chew it.')],soft:[O('이 정도면 종이 붙이겠어요.','I could paste paper with this.')],hot:[O('저한테 화난 거 있으세요?','Are you angry with me about something?')],
    eat:[[O('날짜를 알면 저한테 알려 주세요. 제가 샘골에 전할게요.','When you know the day, tell me. I’ll take it to Spring Hollow.'),O('걸어서 네 시간이에요. 해 지기 전에 떠나야 해요.','It’s four hours on foot. I have to leave before dark.')]],
    bye:[O('경찰서 뒤 언덕길에서 기다릴게요.','I’ll wait on the hill path behind the police post.')]}
}
// Who comes first depends on where the cart was put down. Each of them has seen
// the same ten men arrive.
export const queues={gate:['keeper','wang','cop','okbun'],well:['washer','wang','cop','okbun'],window:['pyo','wang','cop','okbun']}

// Round the stall on the side of the street, for whoever is on the wrong side of it.
export const past=(c,a,[x,d])=>{
  const side=c.x>0?-1:1,way=[[c.x+side*2.75,c.d-.8],[c.x+side*2.5,c.d+2.7]]
  return a.d<c.d+1.2 && d>=c.d+1.2?way:a.d>=c.d+1.2 && d<c.d+1.2?way.reverse():[]
}
// Out of the carters’ yard by its gate, not through its wall.
const gateOf=a=>a.x<-4.6 && a.d<0?[[-5.6,-6.3],[-3.4,-5.6]]:[]

export class Service {
  constructor(ops,ids){
    this.ops=ops
    if(!ids) return
    const {facts}=ops
    facts.serve??=ids.map(id=>({id,s:'home',t:0}))
    facts.table??=[null,null,null]
  }
  get list(){return this.ops.facts.serve}
  get at(){return pitches[this.ops.facts.pitch]}
  get over(){return this.list.every(g=>g.s==='gone')}
  get open(){return this.list.filter(g=>g.s==='wait').length}
  front(i){const s=seatOf(this.at,i);return point(s.x,s.d+1.05)}
  // A platform to sit on, so somebody has to climb up and get down again.
  perch(a,i,k){
    const s=seatOf(this.at,i),f=this.front(i)
    Object.assign(a,{x:f.x+(s.x-f.x)*k,d:f.d+(s.d-f.d)*k,lift:.4*Math.sin(Math.min(1,k*1.25)*Math.PI/2),yaw:Math.PI,path:null,walk:0,perched:k>.02})
    a.still=k?{x:a.x,d:a.d,yaw:Math.PI,seated:k>.7}:null
  }
  // After a reload everybody is where he was.
  restore(){
    for(const g of this.list){
      const a=this.ops.who(g.id),i=guests[g.id].seat
      if(['ask','wait','eat','pay'].includes(g.s)) this.perch(a,i,1),a.eating=g.s==='eat'
      else if(g.s==='come') g.s='home'
      else if(g.s==='up') g.s='pay',this.perch(a,i,1)
    }
  }
  update(dt,home){
    const {ops,at}=this,{facts,game}=ops,{table}=facts
    if(!at) return
    let waiting=0
    for(const g of this.list){
      const def=guests[g.id],a=ops.who(g.id),i=def.seat,front=this.front(i)
      g.t+=dt
      const go=s=>{g.s=s;g.t=0}
      const free=!this.list.some(h=>h!==g && guests[h.id].seat===i && !['home','gone'].includes(h.s))
      if(g.s==='home'){
        // One at a time through the door that isn’t there.
        const before=this.list.slice(0,this.list.indexOf(g))
        if(waiting<3 && free && before.every(h=>!['home','come','ask'].includes(h.s)) && (this.last??0)<=0){
          go('come')
          // Time to cook a bowl before the next one sits down and talks.
          this.last=20
          ops.send(a,[...gateOf(a),...past(at,a,[front.x,front.d]),[front.x,front.d+.3],[front.x,front.d]],2.5,{leaving:false,pose:null})
        }
      }else if(g.s==='come'){
        if(!a.path?.length && distance(a,front)>1) ops.send(a,[[front.x,front.d]],2.2)
        if(distance(a,front)<.75){a.path=null;go('sit')}
      }else if(g.s==='sit'){
        this.perch(a,i,Math.min(1,g.t/.7))
        if(g.t>.8 && !game.queue.length){ops.talk(def.ask);go('ask')}
      }else if(g.s==='ask'){
        // He has said what he wants. The others may go on talking.
        if(!def.ask.some(l=>game.queue.includes(l))) go('wait')
      }else if(g.s==='wait'){
        if(g.t>26 && def.nag) ops.chat('nag'+g.id,def.nag)
      }else if(g.s==='eat'){
        a.eating=g.t>.5
        if(table[i] && g.t>.5) table[i]=null
        const [cue]=def.eat.filter((_,n)=>!ops.said('eat'+g.id+n)),n=def.eat.indexOf(cue)
        if(cue && g.t>1.8+n*1.6) ops.chat('eat'+g.id+n,cue)
        if(!cue && g.t>5.5 && !game.queue.length){
          a.eating=false
          table[i]={code:'01000'}
          go('pay')
          ops.talk(def.bye)
        }
      }else if(g.s==='pay'){
        if(!game.queue.length) go('up')
      }else if(g.s==='up'){
        this.perch(a,i,1-Math.min(1,g.t/.7))
        if(g.t>.8){
          Object.assign(a,{still:null,seated:false,lift:0,perched:false})
          table[i]=null
          home(g.id)
          go('gone')
          facts.sold=(facts.sold??0)+1
          facts.k.dirty=(facts.k.dirty??0)+1
        }
      }
      if(['come','sit','ask','wait'].includes(g.s)) waiting++
    }
    this.last=Math.max(0,(this.last??0)-dt)
  }
  get hungry(){
    return this.list.filter(g=>g.s==='wait').map(g=>({i:g.id,label:'Hand it over',who:{x:this.ops.who(g.id).x,d:this.ops.who(g.id).d}}))
  }
  // Somebody has got a bowl. Eat it, or say what is wrong with it.
  give(id,bowl){
    const {ops}=this,g=this.list.find(g=>g.id===id),def=guests[id],flaw=wrong(bowl,def.want)
    const {table}=ops.facts
    // Thanks can wait for the end of somebody else’s story: that is what they are here for.
    const tale=this.list.some(h=>guests[h.id].eat.flat().some(l=>ops.game.queue.slice(1).includes(l)))
    ops.talk(def[flaw]??def.good,!tale)
    if(flaw==='mild'){
      // He sends it back for more, once. Then he has had what he asked for.
      if(!ops.said('mild'+id)){
        ops.once('mild'+id)
        ops.facts.k.bowl={...bowl}
        return flaw
      }
    }
    table[def.seat]={code:code(bowl)}
    g.s='eat'
    g.t=0
    g.flaw=flaw
    return flaw
  }
}
