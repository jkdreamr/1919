import {bearing,clamp,distance,point} from './field.js'
import {along} from './march.js'
import {arrive} from './arrivals.js'
import {bring,line,look,near,put,send,speaking,stand} from './scenes.js'

// The streets of market day: the flag, the houses that open their doors, the
// people under the carts, the washing and the rope.
//   flagRight           the four corners of the flag are where they belong
//   elderCame           the player walked the old man with the bad leg to the front
//   shopSpared          nobody threw a stone at the bean sprout shop
//   pinnedOut           whoever was under the cart got away
//   washersSafe         the washing never missed a beat
//   fatherKnot          he held Father's knot shut and nobody saw it was loose
const J=line('Jun-seo'),K=line('Min-jae'),O=line('Ok-bun'),P=line('Printer'),T=line('Tae-sik'),D=line('Dae-hyun')
const M=line('Schoolmaster'),C=line('Crowd'),F=line('Officer'),W=line('Old man'),S=line('Soldier')
const Y=line('Young mother'),L=line('Mother-in-law'),B=line('Boy'),X=line('Woman'),Z=line('Washerwoman'),Q=line('Older washerwoman')
const right=Math.PI/2

export const flagTable=point(1.5,-24.3)
// Pole side first. 0 1 above, 2 3 below.
export const corners=[[-.52,.27],[.52,.27],[-.52,-.27],[.52,-.27]].map(([x,d])=>point(flagTable.x+x,flagTable.d+d))
export const signs=[
  {name:'heaven',look:'three whole lines',at:0},
  {name:'earth',look:'three broken lines',at:3},
  {name:'water',look:'one whole line between two broken',at:1},
  {name:'fire',look:'one broken line between two whole',at:2}
]
const top=.79
// Which corner the player is looking down at.
function corner(p){
  const drop=Math.max(.12,Math.tan(-Math.min(-.08,p.pitch))),reach=Math.min(2.2,((p.y??1.6)-top)/drop)
  const eye=point(p.x+reach*Math.sin(p.yaw),p.d+reach*Math.cos(p.yaw))
  return corners.reduce((best,at,i)=>distance(at,eye)<distance(corners[best],eye)?i:best,0)
}

export const step=point(-5.05,14.6)
const shutter=point(5.35,20.6),lane=point(-6.1,25.7)
export const cart=point(4.2,31.9)
const trapped=point(3.15,30.6)
export const wash={x:-9.1,d:71.3,seat:point(-9.1,70.35)}
export const line0=[[-9.5,72.7],[.1,72.7],[.1,99]]
const father=point(1.75,83.6)

// If the player has sent everybody else home, it is the man whose cart it is.
const victim=ops=>ops.facts.victim??=['rice','cloth','potter','weaver','oldman'].find(id=>ops.who(id) && !(ops.facts.home??[]).includes(id))??'carter'
const slow=(ops,share)=>{ops.game.burden=share}
const called={rice:'Rice seller',cloth:'Cloth seller',potter:'Potter',weaver:'Weaver',oldman:'Old man',carter:'Carter'}
// Whoever is in Tae-sik's notebook and wasn't sent home.
export const listed=ops=>ops.game.deeds.has('inkSpilled')?[]:(ops.facts.written??[]).filter(id=>!(ops.facts.home??[]).includes(id))

export const streets={
  // Nobody has seen one hanging for nine years, so everybody remembers it.
  flag:{
    enter(ops){
      ops.facts.flag=[]
      ops.talk([
        K('이거 어디가 위야?','Which way up does this go?'),
        O('빨강이 위. 인쇄소에서 뭘 배운 거야.','Red on top. What did you learn in our shop?'),
        W('하늘은 깃대 쪽 위다. 셋 다 이어진 거.','Heaven goes at the top, by the pole. Three whole lines.'),
        W('땅은 그 맞은편 아래. 셋 다 끊어진 거.','Earth lies across from it, at the bottom. All broken.')
      ])
    },
    resume(ops){
      put(ops,'elder',2.65,-23.55,-2.2)
      put(ops,'friend',.15,-23.4,2.4)
      put(ops,'daughter',1.7,-22.2,Math.PI)
    },
    update(ops,dt){
      const {facts,game,p}=ops,{flag}=facts,n=flag.length
      for(const name of ['elder','friend','daughter']) look(ops,name,speaking(ops,'Jun-seo')?p:flagTable,dt)
      if(n>3) return !game.queue.length
      const sign=signs[n],at=corner(p),free=!flag.some(mark=>mark.at===at)
      ops.aim(flagTable,'','Paint the four corners of the flag',near(ops,flagTable,2.4)?'Next: '+sign.name+', '+sign.look:'')
      if(n===2) ops.once('waterfire',[
        K('그럼 물이랑 불은요?','What about water and fire?'),
        W('물은 위에서 내려오고, 불은 아래에서 올라가지.','Water comes down from above. Fire climbs up from below.')
      ])
      if(!free || !near(ops,flagTable,2.1)) return false
      const painted=ops.offer('paint'+at,corners[at],'Paint '+sign.name+' here',{time:1.5,reach:2.3,front:-1,height:top,hands:'write'})
      // The old man has a cough for every wrong corner.
      if(at!==sign.at && ops.holding==='paint'+at && ops.held>.3 && !facts.cough) facts.cough=1,ops.talk([W('… 어흠.','…Ahem.')],true)
      if(ops.holding==='paint'+at && Math.floor(ops.held/.5)!==Math.floor((ops.held-dt)/.5)) game.emit('brush',corners[at])
      if(!painted) return false
      facts.cough=0
      flag.push({sign:n,at})
      ops.save()
      if(n<3) return false
      if(flag.every(mark=>signs[mark.sign].at===mark.at)){
        game.deeds.add('flagRight')
        ops.talk([
          W('… 그래. 저렇게 걸려 있었지.','…Yes. That’s how it hung.'),
          K('어디서 보셨는데요?','Where did you see one?'),
          W('독립문. 내가 지게로 돌을 날랐어.','The Independence Gate. I carried stone for it on my back.')
        ],true)
      }else ops.talk([
        W('하늘하고 땅이 섞였네.','You’ve got heaven and earth mixed up.'),
        K('… 요새 세상이 그렇잖아요.','…That’s the whole world, these days.'),
        W('그건 그렇다. 걸어.','True enough. Hang it up.')
      ],true)
      return false
    },
    leave(ops){send(ops,'elder',[[2.2,-20],[.4,-4],[-2.2,8],[step.x,step.d]],1.5)},
    skip(ops){ops.facts.flag=signs.map((sign,i)=>({sign:i,at:sign.at}))}
  },

  // One voice calls and the street answers. Whoever calls over the answer
  // gets half of it back.
  street:{
    truce:true,
    enter(ops){
      Object.assign(ops.facts,{calls:0,cleared:[],throwing:0})
      victim(ops)
    },
    resume(ops){
      const {facts}=ops
      facts.arm=0
      if(!facts.elder) stand(ops,'elder',step.x,step.d,right),ops.who('elder').seated=distance(ops.who('elder'),step)<.7
      if(!facts.boy) stand(ops,'boy',4.1,20.1,1.1)
      if(!facts.young) stand(ops,'young',lane.x-.5,lane.d+.35,right),stand(ops,'inlaw',lane.x-1.3,lane.d+.1,right)
      if(!near(ops,ops.who('friend'),9)) bring(ops,'friend')
      send(ops,victim(ops),[[2.6,14],[trapped.x-.4,trapped.d-1.4]],1.6)
      stand(ops,'reader',1.1,36.8,0)
    },
    update(ops,dt){
      const {facts,game,p}=ops,{friend,elder,boy,young,inlaw}=game.tags
      ops.beside('friend',1.25,-.6)
      const echo=ops.echo??99
      ops.echo=echo+dt
      const door=!facts.elder && p.d<20?step:!facts.boy && p.d<25?shutter:!facts.young && p.d<30?lane:null
      ops.aim(door??point(0,30.4),'','Carry the call up the street',facts.arm?'He sets the pace':
        echo<2.6?'Let them answer first':facts.calls<3?'Call out, wait for the street to answer, call again':'')
      // The old man first. His leg has carried enough stone.
      if(!facts.elder){
        elder.seated=distance(elder,step)<.8 && !elder.path?.length
        if(near(ops,elder,6)) ops.once('leg',[W('나도 가야겠는데, 이 다리가 안 간대.','I want to come too, but this leg says it won’t.')])
        if(ops.offer('arm',elder,'Give him your arm',{reach:2.1,height:.8,cost:-1})){
          facts.elder=facts.arm=1
          elder.seated=false
          ops.talk([J('어디까지 가세요?','How far are you going?'),W('깃발 잘 보이는 데까지.','As far as I can still see the flag.')],true)
          ops.save()
        }
      }else if(facts.arm){
        slow(ops,.6)
        ops.beside('elder',-.62,.06)
        if(p.d>19) ops.once('leg2',[
          W('안 무겁냐?','Am I heavy?'),J('왼쪽만요.','Only on the left.')
        ])
        if(p.d>30.2){
          facts.arm=0
          slow(ops,1)
          game.deeds.add('elderCame')
          send(ops,'elder',[[-1.7,36.2]],1.2)
          ops.talk([W('됐다. 여기 보인다. 깃발 이리 내.','This’ll do. I can see from here. Give me that flag.')],true)
          ops.save()
        }
      }
      // A stone has to be picked up long before it is thrown.
      if(!facts.boy){
        if(near(ops,boy,8.5)){
          ops.once('stone',[
            B('문 열어! 안 열면 던진다!','Open up! Open up or I’ll throw it!'),
            X('やめて。子どもがいるの。','Please don’t. I have children in here.')
          ])
          facts.throwing+=dt
        }
        if(ops.said('stone')) boy.yaw=bearing(boy,shutter)
        if(ops.offer('wrist',boy,'Catch his wrist',{reach:2.1,height:1,cost:-1})){
          facts.boy=1
          game.deeds.add('shopSpared')
          game.emit('grasp',boy)
          ops.talk([
            J('누구한테 던져. 콩나물 파는 집이야.','Who are you throwing that at? They sell bean sprouts.'),
            B('… 콩나물은 맛있어요.','…The bean sprouts are good.'),
            J('그럼 놔.','Then put it down.'),
            B('주머니에 넣을게요.','I’ll put it in my pocket.')
          ],true)
        }else if(facts.throwing>9 || p.d>27){
          facts.boy=2
          facts.window=1
          game.emit('ceramic',shutter)
          ops.talk([X('きゃっ！','Aah!'),K('야! 누가 던졌어!','Hey! Who threw that?')],true)
        }
        if(facts.boy) send(ops,'boy',[[.8,24],[-.4,38]],2.5),ops.save()
      }
      // She wants to shout once. Her mother-in-law has her by the sleeve.
      if(!facts.young){
        look(ops,'young',p,dt);look(ops,'inlaw',young,dt)
        if(near(ops,lane,8)) ops.once('sleeve',[
          L('애 업고 어딜 가.','Where are you off to with a baby on your back?'),
          Y('소리만 지르고 올게요, 어머님.','Only to shout with them, Mother. I’ll come straight back.'),
          L('소리는 여기서도 질러.','You can shout from here.')
        ])
      }
      const call=point(p.x+Math.sin(p.yaw),p.d+Math.cos(p.yaw))
      if(!speaking(ops,'Jun-seo') && ops.offer('call',call,'Call out',{front:-1,reach:9,cost:3})){
        const clean=echo>2.4
        ops.echo=0
        ops.talk([J('대한 독립!','Korean independence!'),
          clean?C('만세!','Manse!'):C('만… 대한… 만세!','Man… Korean… Manse!')],true)
        game.emit('crowd')
        if(!clean) ops.once('over',[K('겹친다! 대답할 틈은 줘야지!','You’re shouting over them! Leave them time to answer!')])
        else{
          facts.calls++
          friend.wave=.8
          if(!facts.young && ops.said('sleeve') && near(ops,lane,9)){
            facts.young=1
            ops.talk([
              L('만세!','Manse!'),
              Y('… 어머님?','…Mother?'),
              L('뭐. 목이 막혀서 그래. 갔다 와.','What? I had something in my throat. Go on, then.')
            ])
            send(ops,'young',[[-3.4,26],[1.9,34.6]],1.9)
            ops.save()
          }
        }
      }
      return p.d>31 && facts.calls>1 && !facts.arm && !speaking(ops,'Old man','Mother-in-law')
    },
    leave(ops){
      slow(ops,1)
      send(ops,'inlaw',[[lane.x-9,lane.d]],1.2)
    },
    skip(ops){Object.assign(ops.facts,{elder:1,boy:1,young:1,calls:3});ops.game.deeds.add('elderCame')}
  },

  // Three hands and one wheel. Min-jae counts, and three means three.
  cart:{
    truce:true,
    enter(ops){Object.assign(ops.facts,{lift:0,early:0})},
    resume(ops){
      const {facts}=ops,id=victim(ops)
      delete facts.time.count
      if(facts.lift>1) return
      stand(ops,id,trapped.x,trapped.d,-.6)
      stand(ops,'friend',cart.x-1.35,cart.d+.5,right)
    },
    update(ops,dt){
      const {facts,game,p}=ops,id=victim(ops),man=ops.who(id),{friend}=game.tags
      if(facts.lift>1) return !speaking(ops,'Jun-seo','Min-jae',called[id])
      man.seated=distance(man,trapped)<.8 && !man.path?.length
      look(ops,'friend',cart,dt)
      // His shoulder is under the shaft.
      friend.duckUntil=ops.clock+.3
      if(near(ops,man,7)) ops.once('pinned',[
        K('준서야! 바퀴에 깔렸어!','Jun-seo! The wheel’s on his leg!'),
        K('내가 셋 세면 들게. 넌 셋에 당겨.','I’ll lift on three. You pull on three.')
      ])
      const time=facts.time.count
      ops.aim(man,'','Pull him out from under the cart',time===undefined?'Pull when Min-jae says three':'')
      if(time===undefined){
        if(ops.said('pinned') && !speaking(ops,'Min-jae') && ops.offer('take',man,'Take him under the arms',{reach:2.2,height:.6})){
          facts.time.count=0
          facts.counted=0
        }
        return p.d>36.6
      }
      const now=ops.elapsed('count',dt),beat=facts.early>1?.95:.8
      if(facts.counted<3 && now>beat*facts.counted+.35){
        // A count can't wait for the last word to be over.
        game.queue.length=0
        ops.talk([[K('하나.','One.'),K('둘.','Two.'),K('셋!','Three!')][facts.counted]],true)
        facts.counted++
      }
      const three=.35+beat*2
      if(ops.offer('pull',man,'Pull',{reach:3,front:-1,height:.6})){
        delete facts.time.count
        if(now<three-.12){
          facts.early++
          ops.talk([facts.early>1?K('셋! 셋이라고! 둘 다음!','Three! I said three! The one after two!'):K('셋에! 셋에 당기라고!','On three! I said on three!')],true)
          return false
        }
        game.emit('wood',cart)
        facts.lift++
        if(facts.lift<2){
          ops.talk([K('반 나왔다. 한 번 더!','Halfway. Once more!')],true)
          return false
        }
        game.deeds.add('pinnedOut')
        man.seated=false
        send(ops,id,[[1.4,30],[-3.6,33.6],[-6,34.8],[-14,34.8]],1.6)
        ops.talk({rice:[line('Rice seller')('… 걸리면 어떻게 되는지, 이제 알겠다.','…Well. Now I know what they do if they catch you.')],
          cloth:[line('Cloth seller')('바지 버렸네. 피는 안 빠지는데.','There go my trousers. Blood never washes out.')],
          potter:[line('Potter')('그냥 준다더니. … 비싸네.','You said it was free. …It’s expensive.')],
          weaver:[line('Weaver')('바구니… 바구니 밑에 그 종이…','The basket… that paper’s still under it…'),J('제가 치울게요. 가세요.','I’ll see to it. Go.')],
          oldman:[W('눈은 어두운데, 바퀴는 잘 보이더라.','My eyes are gone, but I saw that wheel all right.')],
          carter:[line('Carter')('… 스무 해 끌었는데. 이놈이 나를 타네.','…Twenty years I’ve pulled that thing. Now it rides me.')]}[id],true)
        ops.save()
      }else if(now>three+1.1){
        delete facts.time.count
        ops.talk([K('지났어! 다시!','You missed it! Again!')],true)
      }
      return false
    },
    leave(ops){send(ops,'friend',[[-.52,51]],4)},
    skip(ops){ops.facts.lift=2}
  },

  // Printers are easy to find. It never comes off their hands.
  wash:{
    truce:true,
    enter(ops){
      Object.assign(ops.facts,{wash:0,hits:0,miss:0})
      ops.talk([K('어느 쪽이야?','Which way?'),O('뒷길. 빨래터 지나서.','Round the back. Past the washing place.')])
    },
    resume(ops){
      const {facts}=ops
      put(ops,'washer1',wash.x-1,wash.d+.75,2.6,{seated:true,pose:'wash'})
      put(ops,'washer2',wash.x+1.05,wash.d+.7,-2.6,{seated:true,pose:'wash'})
      for(const name of ['friend','daughter']) if(!near(ops,ops.who(name),9)) bring(ops,name,name==='friend'?-1.2:1.2)
      if(facts.wash>0 && facts.wash<4) facts.wash=0
      for(const name of ['search0','search1']) if(facts.wash<4) put(ops,name,-60,name==='search0'?73:74.2,right,{hidden:true})
      delete facts.time.beat
    },
    update(ops,dt){
      const {facts,game,p}=ops,{daughter,friend,washer1,search0,search1}=game.tags
      if(!facts.wash){
        for(const name of ['friend','daughter']) ops.beside(name,name==='friend'?-1.2:1.2,-1)
        ops.aim(wash,'Washing place','Get Ok-bun to the print shop','')
        if(!near(ops,wash,7.5)) return false
        facts.wash=1
        ops.talk([
          Z('거기 서. 총 든 것들이 골목마다 손을 뒤집어 본다.','Stop right there. There are soldiers in every lane, looking at people’s hands.'),
          Q('넌 손이 그게 뭐냐. 숯장수 딸이야?','What happened to yours? Does your father sell charcoal?'),
          O('… 인쇄소요.','…He’s a printer.'),
          Q('앉아. 손 담가.','Sit. Get your hands in the water.')
        ],true)
      }
      if(facts.wash===1){
        ops.aim(wash.seat,'Washing place','Sit down with the washing','They are looking for ink')
        for(const [name,x] of [['daughter',wash.x+.95],['friend',wash.x-1.05]]){
          const a=ops.who(name)
          a.dest=point(x,wash.seat.d+.05)
          a.speed=3.2
          if(distance(a,a.dest)<.45) a.dest=null,a.seated=true,look(ops,name,wash,dt)
        }
        if(speaking(ops,'Washerwoman') || !ops.offer('sit',wash,'Pick up a paddle',{reach:2.4,height:.5})) return false
        facts.wash=2
        facts.time.wash=facts.time.beat=0
        ops.seat={x:wash.seat.x,d:wash.seat.d,eye:.86,eyes:point(wash.x,wash.d)}
        game.held='paddle'
        const from=arrive(game,[point(-26,73.6),point(-27.4,72.9)],{min:15})
        for(const [i,a] of [search0,search1].entries()){
          put(ops,a.key,from[i].x,from[i].d,right,{hidden:false})
          send(ops,a.key,[[wash.x-2.6-1.1*i,wash.d+2.1]],1.45)
        }
        ops.talk([
          Z('나 한 번, 너 한 번. 박자 놓치면 저것들이 돌아본다.','I hit, you hit. Miss a beat and they’ll look round.'),
          Q('남자가 빨래를 다 하네. 세상이 바뀌긴 바뀌었다.','A man doing the washing. So something did change today.'),
          J('설거지도 해요.','I wash dishes, too.')
        ],true)
        ops.save()
      }
      const soldier=distance(search0,wash)<4.4
      if(facts.wash===2 || facts.wash===3){
        for(const name of ['daughter','friend']){
          const a=ops.who(name)
          if(distance(a,wash.seat)<1.6 && !a.dest) a.seated=true
        }
        // Her paddle falls every 1.3 seconds. His belongs in the gap.
        const period=1.3,before=facts.time.beat,now=ops.elapsed('beat',dt)
        if(Math.floor(now/period)!==Math.floor(before/period)){
          game.emit('wood',washer1)
          if(now>period*3 && !facts.struck && !speaking(ops,'Soldier')) facts.miss+=soldier?1:.34
          facts.struck=0
        }
        const phase=(now%period)/period
        ops.aim(null,'','Keep the beat',(facts.miss>=3?'They are looking at you':facts.hits<2?'E between her strokes':soldier?'Don’t look up':''))
        if(ops.offer('strike',wash,'Strike',{reach:3,front:-1,height:.4})){
          ops.knuckle=null
          game.emit('tap',wash)
          facts.swing=ops.clock
          if(phase>.24 && phase<.8 && !facts.struck) facts.hits++,facts.struck=1
          else{
            facts.miss+=soldier?.8:.2
            if(!soldier) ops.once('enemy',[Q('그건 빨래야. 원수가 아니고.','That’s laundry. It hasn’t done anything to you.')])
          }
        }
        if(soldier && facts.wash===2){
          facts.wash=3
          facts.miss=Math.min(facts.miss,1)
          facts.time.watch=0
          ops.talk([
            S('手を見せろ。','Show me your hands.'),
            Z('빨래하는 손이지, 뭐. 자.','They’re hands that do laundry, that’s all. Here.')
          ],true)
        }
        if(facts.wash===3){
          look(ops,'search0',ops.elapsed('watch',dt)%6<3?daughter:p,dt)
          look(ops,'search1',washer1,dt)
          if(facts.time.watch>5) ops.once('white',[S('お前も。','You, too.'),O('…','…'),S('…冷たい手だな。','…Cold hands.')])
          if(facts.miss>=4){
            facts.wash=4
            facts.soaked=1
            game.emit('slosh',washer1)
            ops.talk([
              S('止めろ。お前、立て。','Stop. You. On your feet.'),
              Q('아이고. 손이 미끄러워서.','Oh, dear. It slipped right out of my hands.'),
              S('このばばあ！','You old hag!'),
              Z('뭘 봐! 가!','What are you staring at? Go!')
            ],true)
            for(const name of ['search0','search1']) send(ops,name,[[wash.x-.9+(name==='search1'?-1:0),wash.d+1.7]],2.4)
          }else if(facts.time.watch>12 && !game.queue.length){
            facts.wash=4
            game.deeds.add('washersSafe')
            for(const name of ['search0','search1']) send(ops,name,[[-3,73.4],[.4,66],[.4,30]],2)
            ops.talk([
              Q('갔다. … 박자는 나쁘지 않네.','They’ve gone. …You’re not bad.'),
              O('손이 하얘. 남의 손 같아.','My hands are white. They look like somebody else’s.'),
              Z('방망이는 놓고 가. 우리 거다.','Leave the paddle. That’s ours.')
            ])
          }
          if(facts.wash===4){
            ops.seat=null
            game.held=null
            for(const name of ['friend','daughter']) ops.who(name).seated=false
            ops.save()
          }
        }
        return false
      }
      if(facts.wash<4) return false
      for(const name of ['friend','daughter']) ops.beside(name,name==='friend'?-1.2:1.2,-1)
      ops.aim(point(-15.4,73),'Print shop','Get to the print shop before they do','')
      return p.x<-14 || !game.queue.length && distance(p,wash)>4
    },
    leave(ops){ops.game.held=null;for(const name of ['friend','daughter']) ops.who(name).seated=false},
    skip(ops){ops.facts.wash=4}
  },

  // The whole village stands along the road with its hats off. Nobody is
  // allowed to say anything, so nobody does.
  rope:{
    place:'The road to the prison',
    truce:true,
    from:[-9.5,72.7,right,0],
    enter(ops){Object.assign(ops.facts,{walked:0,knot:0,checks:0,slip:0})},
    resume(ops){
      const {facts,game}=ops,{deeds}=game
      const order=['printer','master','friend']
      const last=[...(deeds.has('listed')?listed(ops).slice(0,2):[]),...(!deeds.has('pinnedOut')?[victim(ops)]:[]),...(!(facts.cleared??[]).includes('reader')?['reader']:[])]
      facts.line=[...order,'me',...new Set(last)].slice(0,7)
      for(const name of [...facts.line,'guard4','guard3','guard2','taesik']) if(name!=='me')
        put(ops,name,0,0,0,{hidden:false,hp:Math.max(20,ops.who(name).hp),side:0,seated:false,guided:true,activity:name.startsWith('guard')?ops.who(name).activity:'escort',pursuing:false,chase:false})
      facts.pace=facts.walked
      settle(ops,0)
      const places=[['shop',-2.7,77],['weaver',2.6,78.4],['cloth',-2.8,81],['granny',2.7,87.6],['potter',-2.7,86.2],['student',-2.8,90.4],['washer2',2.8,91.6]]
      for(const [id,x,d] of places) if(ops.who(id) && !facts.line.includes(id) && (id!=='granny' || deeds.has('grannySafe'))) put(ops,id,x,d,x<0?right:-right,{hidden:false,seated:false,pose:null,hp:100})
      put(ops,'father',father.x+(facts.knot?0:.7),father.d,-right,{hidden:false})
      for(const name of ['daughter','inlaw','young','boy','elder','search0','search1']) if(ops.who(name)) ops.who(name).hidden=true
      if(!facts.knot) ops.talk([
        M('줄이 비뚤었소. 앞을 보고 걸으시오.','This line is crooked. Eyes front.'),
        P('… 활자는?','…The type?'),
        ...!deeds.has('okbun')?[J('옥분이가… 뒤로 뛰었어요.','Ok-bun… she ran out the back.'),P('… 뛰는 건 빠르지, 걔가.','…She’s a quick one. Always was.')]:
          deeds.has('typeSaved')?[J('옥분이가 다 들고 갔어요.','Ok-bun has it. All of it.'),P('모음도?','The vowels, too?')]:
          [J('옥분이는 갔어요. 활자는 못 챙겼고요.','Ok-bun got away. The type didn’t.'),P('… 그럼 됐어.','…Then that’s all right.')]
      ])
    },
    update(ops,dt){
      const {facts,game,p}=ops,{friend,father:dad,guard3}=game.tags
      const held=facts.knot===1
      // The rope goes at the officer's pace. Whoever drags on it drags Min-jae.
      const mine=along(line0,facts.pace),slack=distance(p,friend)
      if(!held && facts.pace-progressOf(p)<2.4) facts.pace=facts.walked=facts.pace+dt*1.35
      else if(!held) facts.pace=facts.walked=facts.pace+dt*.5
      settle(ops,dt)
      if(slack>2.7){
        const pull=Math.min(1.9,(slack-2.7)*2+.7)*dt,yaw=bearing(p,friend)
        ops.field.move(p,Math.sin(yaw)*pull,Math.cos(yaw)*pull)
        if(ops.elapsed('tug',dt)>1.1) facts.time.tug=0,game.emit('grasp',friend),ops.chat('tug',[K('당기지 마. 나까지 넘어져.','Don’t pull. You’ll have us both down.')])
      }
      ops.aim(held?null:friend,'',held?'Hold still':'Keep up with the rope','')
      if(p.d>74.5) ops.chat('salt',[
        K('우리 어머니 있어?','Is my mother there?'),
        J('… 안 보여.','…I can’t see her.'),
        K('다행이다. 소금 산다고 했는데.','Good. I told her I was buying salt.')
      ])
      if(!facts.knot && facts.pace>21.5){
        facts.knot=1
        send(ops,'father',[[p.x+.75,p.d+.25]],1.6)
        ops.talk([
          F('止まれ。何だ、そいつは。','Halt. What does that man want?'),
          D('매듭이 틀렸소.','That’s tied wrong.'),
          T('…縄が緩いそうです。','…He says the rope is loose, sir.'),
          F('なら締めさせろ。','Then let him tighten it.')
        ],true)
        ops.save()
      }
      if(held){
        for(const name of ['friend','taesik','guard4','printer','master']) look(ops,name,dad,dt)
        // The rope may have carried him on a few steps since.
        if(distance(dad,p)<1.4) dad.path=null
        else if(!dad.path?.length) send(ops,'father',[[p.x+.75,p.d+.25]],1.9)
        look(ops,'father',p,dt)
        if(!ops.said('retie')){
          if(speaking(ops,'Dae-hyun','Officer') || distance(dad,p)>2.1) return false
          ops.aim(dad,'','Hold out your hands','')
          if(!ops.offer('wrists',dad,'Hold out your hands',{time:2.2,reach:2.5,front:.2,hands:'fence'})) return false
          game.emit('grasp',dad)
          ops.once('retie',[
            D('소 묶는 매듭이야, 이건. 두 번 감고…','That’s a knot for an ox. Twice around…'),
            J('… 한 번은 제 쪽으로요.','…And once toward me.'),
            D('밥은 먹었냐.','Have you eaten?'),
            J('… 벌써 먹었죠.','…I’ve already eaten.'),
            D('그래.','Good.')
          ])
          return false
        }
        if(game.queue.length) return false
        facts.knot=2
        send(ops,'father',[[father.x+.6,father.d]],1.1)
        facts.time.check=0
        ops.talk([
          K('풀리지, 그거?','That comes undone, doesn’t it?'),
          J('조용히 해.','Be quiet.'),
          K('가. 나 안 볼게.','Go. I won’t look.'),
          J('… 네 건 안 풀리잖아.','…Yours doesn’t.')
        ])
        ops.save()
      }
      if(facts.knot===2){
        // The guard comes back along the line and looks at every pair of wrists.
        const time=ops.elapsed('check',dt),cycle=(time-3.4)%6.4
        const beside=time>3.4 && cycle<3.2
        facts.back=beside?clamp(Math.sin(Math.min(1,cycle/1.1)*right),0,1):Math.max(0,(facts.back??0)-dt/.9)
        const close=distance(guard3,p)<1.9
        ops.aim(friend,'','Keep up with the rope',close||beside?'Father’s knot is loose. Hold it shut while he looks':'')
        if(beside||close) ops.offer('shut',guard3,'Hold the knot shut',{time:60,reach:4.5,front:-1,hands:'fence'})
        const shut=ops.active && ops.holding==='shut'
        if(close && beside && cycle>1.1 && !shut) facts.slip+=dt
        const round=Math.floor((time-3.4+3.2)/6.4)
        if(round>facts.checks) facts.checks=round,ops.save()
        if(facts.slip>.9){
          facts.knot=3
          p.landing=1
          game.emit('hurt')
          game.emit('grasp',guard3)
          ops.talk([S('おい、緩んでるぞ。','Hey. This one’s come loose.'),K('… 아버지가 묶으신 건데.','…Your father tied that.')],true)
        }
      }
      if(facts.pace<37.5) return false
      if(facts.knot===2) game.deeds.add('fatherKnot')
      if(ops.once('far')){
        game.emit('crowd')
        ops.talk([
          C('… 만세!','…Manse!'),
          F('今のは誰だ。','Who was that?'),
          T('…何も聞こえませんでした。','…I didn’t hear anything, sir.')
        ],true)
      }
      return !game.queue.length
    }
  }
}
const progressOf=p=>p.d>73.6?9.6+Math.max(0,p.d-72.7):clamp(p.x+9.5,0,9.6)
// Where everybody on the rope is, given how far it has gone.
function settle(ops,dt){
  const {facts,p}=ops,me=facts.line.indexOf('me')
  const walk=(a,s,side)=>{
    if(!a) return
    const at=along(line0,Math.max(0,s)),x=at.x+side*Math.cos(at.yaw),d=at.d-side*Math.sin(at.yaw)
    if(!dt) return void Object.assign(a,{x,d,yaw:at.yaw,path:null,dest:null})
    const gap=Math.hypot(x-a.x,d-a.d)
    a.guided=true
    a.path=a.dest=null
    if(gap>.12) ops.game.walk(a,point(x,d),clamp(gap*2.6,.4,3.4),dt)
  }
  for(const [i,name] of facts.line.entries()) if(name!=='me') walk(ops.who(name),facts.pace+(me-i)*1.75,name==='printer'?.1:0)
  walk(ops.who('guard4'),facts.pace+me*1.75+2.6,.5)
  walk(ops.who('taesik'),facts.pace+me*1.75+1.3,-1.25)
  walk(ops.who('guard2'),facts.pace-(facts.line.length-me)*1.75-.6,-.7)
  walk(ops.who('guard3'),facts.knot===2?facts.pace+4.6-4.4*(facts.back??0):facts.pace+4.6,1.25)
}
