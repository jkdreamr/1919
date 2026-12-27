import {distance,point} from './field.js'
import {pitches} from './marketTown.js'
import {code,done,seatOf} from './noodleKitchen.js'

// The people who eat. Each one was in the street before the stall was, wants it
// his own way, and knows a little of something. Nobody is told what it adds up to.
export const line=name=>(ko,en)=>name+'|'+ko+'|'+en
export const D=line('Dong-wook'),J=line('Jun-seo'),S=line('Seong-ho'),B=line('Old woman'),G=line('Girl'),
  P=line('Orderly'),W=line('Carter'),C=line('Policeman'),M=line('Sergeant'),T=line('Tae-sik'),O=line('Ok-bun'),
  K=line('Gatekeeper'),L=line('Washerwoman'),X=line('Telegraphist')

const wrong=(bowl,want)=>done(bowl.c)==='raw'?'raw':bowl.glue||done(bowl.c)==='soft'?'soft':
  bowl.chili<(want.chili?.[0]??0)?'mild':bowl.chili>(want.chili?.[1]??5)?'hot':
    bowl.onion<(want.onion?.[0]??0)?'bare':bowl.broth>1?'brim':null

// want: least and most of each. ask and nag before, eat while, bye after.
export const guests={
  keeper:{seat:0,want:{},ask:[K('头一碗，给我。','First bowl’s mine.'),D('첫 그릇은 할머니가 뱉으셨는데요.','An old lady spat the first one out, sir.'),K('那就第二碗。','Then the second.')],
    nag:[K('我不急。我是看门的。','I’m in no hurry. I just watch a gate.')],
    good:[K('嗯。比睡觉强。','Mm. Better than sleeping.')],raw:[K('硬。跟我的凳子一样。','Hard. Like my stool.')],soft:[K('软。像我儿子。','Soft. Like my son.')],
    eat:[[K('昨儿夜里进来十匹马。我说谁啊，他们说别问。','Ten horses came in last night. I said who goes there. They said don’t ask.'),K('我就没问。','So I didn’t.')]],
    bye:[K('面粉里那块铁，我也没问。','I didn’t ask about the iron in your flour, either.'),D('…','…'),D('…저 할아버지 그릇엔 고기 넣어 드려.','…Give that man meat next time.')]},
  washer:{seat:0,want:{},ask:[L('빨래하다 왔어. 빨리 줘.','I’ve left my washing. Be quick.')],
    nag:[L('총각, 내 빨래가 마르겠어.','My washing’ll be dry before this comes.')],
    good:[L('어머. 남자가 했는데 먹을 만하네.','Well. A man made it and it’s fit to eat.')],raw:[L('이건 빨랫줄로 써도 되겠다.','I could hang my washing on these.')],soft:[L('풀 먹일 때 이거 쓰면 되겠네.','I could starch shirts with this.')],
    eat:[[L('저 집 빨래가 어제부터 곱절이야. 죄 군복이고.','There’s twice the washing from the police post since yesterday. All army shirts.'),D('몇 벌이나요?','How many?'),L('열 벌. 단추가 하나도 없어. 사내들이란.','Ten. Not a button on them. Men.')]],
    bye:[L('총각은 장가갔어?','Are you married, young man?'),D('저는 솥하고 삽니다.','I live with a pot.'),L('솥은 말대답 안 하지.','A pot doesn’t answer back.')]},
  pyo:{seat:1,want:{onion:[2,4]},ask:[P('파 많이, 국물 적게, 면은 꼬들꼬들하게.','Plenty of onion, not much broth, and firm noodles.'),P('아니, 푹. 아니다, 알아서 해 주시오.','No, soft. No, never mind, you decide.')],
    nag:[P('내가 바쁜 사람이라 그런 건 아니고.','Not that I’m a busy man or anything.')],
    good:[P('아이고, 살겠네. 저 안은 사흘째 된장국이오.','Oh, that’s better. We’ve had bean soup in there three days running.')],
    raw:[P('꼬들꼬들하다고 했지, 살려 두라고는 안 했소.','I said firm. I didn’t say leave them alive.')],
    soft:[P('푹이라고 했더니 참말로 푹이네.','I said soft, and my word, he listened.')],
    bare:[P('파는 외상이오?','Do you owe me the onion?')],hot:[P('파를 달랬더니 불을 주네.','I ask for onion and he gives me fire.')],
    eat:[
      [P('말편자를 열하루까지 다 갈래요. 열 마리를. 누가? 내가.','They want ten horses shod by the eleventh. And who has to do it? Me.'),
        D('말이 열이면 사람은 몇인데요?','Ten horses. How many men is that?'),P('사람은 발굽이 없어서 안 세 봤소.','Men haven’t got hooves. I never counted.')],
      [P('봉오동에서 크게 당했다지. 그 뒤로 다들 밥맛이 없대.','The army took a beating at Bongodong, I hear. Nobody’s had an appetite since.'),P('나야 두 그릇 먹고 좋지.','Suits me. I get two bowls.')]],
    bye:[P('오 전이라고 했소? 여기 사 전. 일 전은 입막음 값.','Five jeon, was it? Here’s four. One’s for keeping my mouth shut.'),D('그건 못 깎아 드려요. 아직 열려 있는데요.','No discount for that. Your mouth’s still open.')]},
  wang:{seat:2,want:{chili:[0,0]},ask:[W('하나. 큰 거. 고추, 안 돼.','One. Big. Chili, no.'),D('매운 거 못 드세요?','Can’t you eat hot things?'),W('나, 먹어. 소, 못 먹어. 소, 내 그릇 먹어.','Me, yes. Ox, no. Ox eats my bowl.')],
    nag:[W('소, 배고파.','Ox is hungry.')],
    good:[W('…물고기?','…Fish?'),D('멸치요. 저 친구가 넣자고 했어요.','Anchovies. That was his idea.'),W('국수, 땅 음식. 물고기, 물 음식.','Noodles, land food. Fish, water food.'),W('…싸웠어, 입에서.','…They fight. In the mouth.')],
    raw:[W('이거, 소 거. 나 이빨 없어.','This is for ox. I have no teeth.')],soft:[W('이거, 마셔?','This, I drink?')],hot:[W('고추! 소 먹으면, 끝. 마구간 없어. 한 번 먹었어.','Chili! Ox eats this, finish. No barn. He ate one time.'),D('소가 없어졌어요, 마구간이 없어졌어요?','Which was gone, the ox or the barn?'),W('소, 저기. 마구간, 없어.','Ox is there. Barn, no.')],
    eat:[
      [W('고추, 한 번 먹었어, 소. 그날… 마구간 없어.','One time, ox ate chili. That day… no more barn.'),D('…그럼 소는 저쪽에 멀찍이 묶어 두세요.','…Then tie your ox up well away from us.')],
      [W('달구지 여섯. 빈 거. 열이틀 새벽.','Six carts. Empty. Twelfth, before light.'),J('빈 달구지로 어디를 가요?','Where does an empty cart go?'),W('갈 때 빈 거. 올 때… 안 비어.','Going, empty. Coming back… not empty.')]],
    bye:[W('소도 하나. 고추 없이. 고추. 없이.','One for ox. No chili. No. Chili.'),D('소한테도 오 전 받아?','Do we charge an ox five jeon?')]},
  cop:{seat:0,want:{chili:[3,5]},ask:[C('おい。辛いやつだ。','You. Make it hot.'),D('뭐래?','What’s he want?'),J('맵게.','Chili.')],
    nag:[C('まだか。','Well?')],
    mild:[C('辛くない。','That’s not hot.')],
    good:[C('……ちょうどいい。','…Just right.'),D('우시는데?','He’s crying.'),C('……風だ。','…It’s the wind.')],raw:[C('朝鮮のそばは硬いな。','Tough, your Korean noodles.')],soft:[C('病人の飯か。','Is this for invalids?')],
    eat:[[D('물 드릴까요? 물?','Water, sir? Water?'),C('いらん。','No.'),C('……どこだ。','…Where’s that water?')]],
    bye:[D('오 전입니다. 오.','Five jeon. Five.'),C('つけとけ。','I’ll pay later.'),D('뭐래?','What did he say?'),J('외상이래.','He says he’ll owe us.'),D('어느 장부에?','Which account book does that go in?'),J('…큰 거.','…The big one.')]},
  okbun:{seat:1,want:{},ask:[O('싸우는 소리가 골목 끝까지 들려요.','I could hear you two from the end of the lane.'),D('토론이야.','That’s a discussion.'),O('글자 사이가 좁아요. 그리고 ‘수’가 주저앉았어요.','Your letters are too close together. And the second one’s sitting down.'),
      D('국숫집인데 앉아야지.','It’s a noodle shop. You’re meant to sit.')],
    nag:[O('천천히 하세요. 종이는 안 상해요.','Take your time. Paper doesn’t go bad.')],
    good:[O('…맛있어요. 진짜로.','…It’s good. Really.'),D('왜 놀라?','Why the surprise?')],raw:[O('씹을수록… 오래 씹히네요.','The more you chew it, the more… you chew it.')],soft:[O('이 정도면 종이 붙이겠어요.','I could paste paper with this.')],hot:[O('저한테 화난 거 있으세요?','Are you angry with me about something?')],
    eat:[[O('해 지기 전에만 알려 주세요. 며칠인지. 샘골까지 네 시간이에요.','Just tell me the date before dark. It’s a four-hour walk to Spring Hollow.'),J('밤길인데.','In the dark?'),O('활자보다는 가벼워요.','A date’s lighter to carry than lead type.')]],
    bye:ops=>[O('가게 이름은요?','What’s the shop called?'),...ops.game.deeds.has('printerFreed')?[O('아버지가 보시면 한 자씩 다시 하실 텐데.','Father would make you do it again, one letter at a time.')]:[O('아버지는 이런 간판 보면 잠을 못 주무셨어요.','Father couldn’t sleep after he’d seen a sign like that.')]]}
}
// Who comes, and in what order, depends on where the cart was put down.
export const queues={gate:['keeper','wang','pyo','cop','okbun'],well:['washer','pyo','wang','cop','okbun'],window:['pyo','cop','wang','okbun']}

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
          this.last=1.2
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
          ops.talk(typeof def.bye==='function'?def.bye(ops):def.bye)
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
