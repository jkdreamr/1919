import {bearing,clamp,distance,point} from './field.js'
import {bench,desk,drawers,fencePost,signs} from './places.js'
import {arrive,inView} from './arrivals.js'

// The day before market day. One road north through the village, one thing to
// do with somebody at every stop, and home again after dark. Nobody dies of a
// mistake here, but every mistake is somebody's. What later chapters can read
// in game.deeds:
//   magpies / named            the surveyor saw nothing, or Father is in his book
//   kite                       Dol-i got his kite back
//   notice / pig               Grandmother heard the notice, or that there will be roast pig
//   letterTrue / letterSoft    what Mi-ja was told about her son's last page
//   laundry / eunjiCarried     who had the handbills at the gate
//   tucked / motherKnows       whether Min-jae's mother saw the paper in his jacket
//   cleanPrint                 no blots at the press
//   pressSeen                  the officer saw enough to put the printer's name down
//   allSheets                  no bundle was dropped on the way home
//   eunjiSheet, sheetLeft      one more was printed for Eun-ji, and left by her hand
const line=who=>(ko,en)=>who+'|'+ko+'|'+en
const J=line('Jun-seo'),E=line('Eun-ji'),D=line('Dae-hyun'),S=line('Sun-hee'),K=line('Min-jae')
const T=line('Tae-sik'),O=line('Ok-bun'),P=line('Printer'),M=line('Schoolmaster'),F=line('Officer')
const V=line('Surveyor'),C=line('Class'),Do=line('Dol-i'),Su=line('Sun-deok'),Ma=line('Mak-dong')
const G=line('Grandmother'),W=line('Old man'),H=line('Min-jae’s mother'),Mi=line('Shopkeeper')

// Six stakes across the east field. The last three are Eun-ji's work.
export const stakes=[[5.6,16.2],[7.3,18.6],[9.1,20.6],[10.4,19.7],[11.4,18.8],[12.2,17.8]].map(([x,d])=>point(x,d))
export const slate=point(26.9,25.3)
export const board=point(3.15,31.3)
export const tree=point(24.1,26)
export const pages=[point(2.72,35),point(2.72,34.45)]
export const pressLamp={x:-24.9,d:76.5}
export const stack=point(-25.6,75.6)
export const jar=point(-25.5,80.7)
export const toolbox=point(-4.35,17.1)
export const basin=point(3.3,2.85)
export const shoes=point(.62,2.98)
export const parcel=point(-.72,3.02)
// Her corner of the room is closed off with a sliding door at night.
export const bedroom={x:1.62,d:-1.3,bed:point(2.95,-1.55)}

const table=point(-.9,1)
const seat=point(24.6,25.6)
const search=point(-.85,56.5)
// The surveyor's stakes end up in the gap in the Hans' own fence.
export const stakeRow=[0,1,2,3,4,5].map(i=>point(-3.3,16.3+i*.42))
const right=Math.PI/2

const send=(ops,name,path,pace=2,props)=>ops.send(ops.who(name),path,pace,{guided:true,...props})
const put=(ops,name,x,d,yaw,props)=>{
  const a=ops.who(name)
  return a && Object.assign(a,{x,d,yaw,path:null,dest:null,waypoint:null,routineCenter:null,seated:false,down:0,guided:true,...props})
}
const look=(ops,name,at,dt)=>{
  const a=ops.who(name)
  if(!a || a.path?.length || a.dest) return
  const turn=bearing(a,at)-a.yaw
  a.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*4,dt*4)
}
const near=(ops,at,range)=>distance(ops.p,at)<range
const closest=(ops,spots)=>[...spots].sort((a,b)=>distance(a,ops.p)-distance(b,ops.p))[0]
const speaking=(ops,...names)=>ops.game.queue.some(text=>names.some(name=>text.startsWith(name+'|')))
// After a reload, companions stand where they were walking.
const bring=(ops,name)=>{
  const a=ops.who(name),{p}=ops
  if(distance(a,p)<6) return
  const spot=ops.field.nearest(p.x-1.2*Math.cos(p.yaw),p.d+1.2*Math.sin(p.yaw))
  put(ops,name,spot.x,spot.d,p.yaw)
}
// Whoever walks off keeps walking until nobody could be watching.
const gone=(ops,...names)=>{
  for(const name of names){
    const a=ops.who(name)
    if(a && !a.hidden && !a.path?.length && !inView(ops.game,a)) a.hidden=true
  }
}

function family(ops,{abed=false}={}){
  put(ops,'father',-2.45,.72,right,{seated:true})
  put(ops,'mother',-1.75,1.99,2.6,{seated:true})
  put(ops,'sister',.52,1.32,-1.6,{seated:true})
  ops.set('screen',abed?'barred':'open')
  ops.set('screenSide',abed?'barred':'open')
  if(!abed) return
  put(ops,'father',-2.6,-1.05,-2.9,{down:1})
  put(ops,'mother',-1.5,-1.1,-2.9,{down:1})
  put(ops,'sister',bedroom.bed.x,bedroom.bed.d+.75,.05,{down:1})
}

const beats={
  // Father never says what the knot is for. He only says how it goes.
  fence:{
    enter(ops){ops.facts.knot=0},
    update(ops){
      const {facts}=ops,n=facts.knot
      ops.aim(fencePost,'Loose rail',undefined,n===2?'Hold E and step back with S':'')
      if(near(ops,fencePost,6)) ops.once('fence',[
        D('여기 좀 잡아 주렴.','Hold this for me.'),
        D('두 번 감고, 한 번은 네 쪽으로.','Twice around, then once toward you.')
      ])
      const tie=(label,more)=>ops.offer('knot'+n,fencePost,label,{front:.2,reach:1.9,hands:'fence',...more})
      const tied=n<2?tie(n?'Round again':'Wrap the rope',{time:.9}):tie('Pull it toward you',{time:.5,reach:3.4,pull:true})
      if(!tied) return false
      facts.knot++
      ops.game.emit('wood',fencePost)
      if(n===0) ops.talk([J('못 박으면 금방인데요.','A nail would be quicker.'),D('못은 녹슬지. 한 번 더.','Nails rust. Once more.')],true)
      if(n===1) ops.talk([D('이제 네 쪽으로. 물러서면서.','Now toward you. Step back with it.')],true)
      ops.save()
      return n===2
    },
    leave(ops){ops.game.queue.splice(1)},
    skip(ops){ops.facts.knot=3}
  },
  // Somebody has measured a road across the barley.
  stakes:{
    enter(ops){
      ops.facts.pulled=[]
      ops.talk([E('아버지! 누가 우리 밭에 말뚝 박아 놨어요!','Father! Somebody stuck stakes in our field!')])
      send(ops,'sister',[[-.6,13.1],[4.6,13.2],[10.2,17.6],[10.4,19.2]],4.6)
      send(ops,'father',[[-1.8,13.2],[3.4,13.1],[4.7,15.4]],2.9)
    },
    resume(ops){
      ops.game.follow=false
      if(ops.facts.pulled.length) put(ops,'sister',10.8,19.9,-2),put(ops,'father',6.4,18,.8)
    },
    update(ops,dt){
      const {facts}=ops,mine=[0,1,2].filter(i=>!facts.pulled.includes(i))
      const next=closest(ops,mine.map(i=>stakes[i]))
      ops.aim(next,'Stake',undefined,mine.length<3?3-mine.length+' of 3':'')
      for(const i of [3,4,5]){
        if(facts.pulled.includes(i) || distance(ops.who('sister'),stakes[i])>1.1) continue
        if(ops.elapsed('hers'+i,dt)<1.6) continue
        facts.pulled.push(i)
        ops.game.emit('soil',stakes[i])
        if(i<5) send(ops,'sister',[[stakes[i+1].x+.3,stakes[i+1].d+.5]],2.4)
      }
      if(ops.p.x>3.4) ops.once('measured',[
        D('또 우리 땅을 재러 온다는구나.','They’re coming to measure our land again.'),
        J('작년에도 쟀잖아요.','They measured it last year.'),
        D('이번엔 길이란다. 보리 위로.','This time it’s a road. Over the barley.')
      ])
      look(ops,'father',next??ops.p,dt)
      for(const i of mine){
        if(!ops.offer('stake'+i,stakes[i],'Pull out the stake',{time:1.05,reach:1.7,height:.5,hands:'fence'})) continue
        facts.pulled.push(i)
        ops.game.emit('wood',stakes[i])
        ops.game.emit('soil',stakes[i])
        const count=4-mine.length
        send(ops,'father',[[stakes[i].x-.5,stakes[i].d+1.1]],2.6)
        if(count===1) ops.talk([D('… 참나무네.','…It’s oak.'),D('우리 울타리보다 낫다.','Better than what’s in our fence.')],true)
        if(count===2){
          ops.talk([J('이거 뽑으면 큰일 나요.','We’ll be in trouble for this.'),D('울타리에 말뚝이 몇 개 모자라서.','The fence was a few stakes short.')],true)
          send(ops,'surveyor',[[1.3,30],[2.3,20.9]],2.3)
          send(ops,'taesik',[[.3,30],[1.9,19.4]],2.3)
        }
        if(count===3) ops.talk([
          E('이건 오 번부터네. 일 번은 누구네 밭이야?','These start at five. Whose field got number one?'),
          D('강 씨네. 거긴 벌써 길이다.','The Kangs’. That’s a road already.')
        ],true)
        ops.save()
        return count===3
      }
      return false
    }
  },
  // Tread the holes shut. Late winter is when you tread barley anyway, and
  // you tread it slowly.
  tread:{
    enter(ops){
      const {facts}=ops
      facts.pulled=[0,1,2,3,4,5]
      facts.shut=[]
      ops.talk([D('준서야. 저 양반 또 왔다.','Jun-seo. He’s back.'),D('은지가 뽑은 자리 밟아라. 보리 밟듯이.','Tread down the holes Eun-ji left. Like barley.')])
      send(ops,'father',[[8.2,18.9],[6.2,16.6]],1.5)
    },
    resume(ops){
      const {sister,father,surveyor}=ops.game.tags
      ops.game.follow=false
      if(distance(sister,stakes[4])>6) put(ops,'sister',11.6,20.4,-2)
      if(distance(father,stakes[2])>7) put(ops,'father',6.2,16.6,-1)
      if(!surveyor.path?.length && surveyor.d>24){
        send(ops,'surveyor',[[2.3,20.9]],2.3)
        send(ops,'taesik',[[1.9,19.4]],2.3)
      }
    },
    update(ops,dt){
      const {facts,p,game}=ops,{surveyor}=game.tags
      const left=[3,4,5].filter(i=>!facts.shut.includes(i))
      for(const [i,at] of stakes.slice(0,3).entries()) if(!facts.shut.includes(i) && distance(ops.who('father'),at)<.9) facts.shut.push(i)
      for(const i of left) if(distance(p,stakes[i])<.75 && !p.jump){
        // At a run his heels dig the hole open again.
        if(p.speed>4.2){
          ops.chat('heels',[D('뛰지 말고. 파헤쳐진다.','Don’t run. You’ll dig it up again.')])
          continue
        }
        if(ops.elapsed('tread'+i,dt)<.3) continue
        facts.shut.push(i)
        game.emit('soil',stakes[i])
        if(left.length===3) ops.chat('sorry',[E('보리야, 미안해.','Sorry, barley.')])
      }
      ops.aim(closest(ops,left.map(i=>stakes[i]))??stakes[5],'Hole',undefined,3-left.length+' of 3 covered   ·   Walk, don’t run')
      const arrived=!surveyor.path?.length
      if(arrived){
        for(const name of ['surveyor','taesik']) look(ops,name,ops.who('father'),dt)
        for(const name of ['father','sister']) look(ops,name,surveyor,dt)
        ops.once('birds',[
          E('태식 오빠! 모자 멋있다.','Tae-sik! Nice hat.'),
          V('杭はどこだ。昨日、六本打った。','Where are my stakes? I put in six yesterday.'),
          T('말뚝 여섯 개가 어디 갔냐고 하십니다.','He wants to know where his six stakes went.'),
          D('글쎄다. 까치가 집 지을 때라.','Hard to say. The magpies are building nests.'),
          T('… カササギだそうです。','…Magpies, he says.'),
          V('カササギ？','Magpies?'),
          E('큰 까치요.','Big ones.')
        ])
      }
      const waited=arrived?ops.elapsed('fenceside',dt):0
      if(!(p.x>14.5 || arrived && (waited>24 || waited>1 && !speaking(ops,'Surveyor','Tae-sik')))) return false
      if(left.length){
        game.deeds.add('named')
        ops.talk([
          V('この穴は何だ。','What are these holes?'),
          E('까치 발자국이요.','Magpie footprints.'),
          T('… 이름을 적으랍니다.','…He wants a name for the book.'),
          D('네가 내 이름을 몰라 묻냐.','You know my name, Tae-sik.')
        ])
      }else{
        game.deeds.add('magpies')
        ops.talk([
          V('明日、また打つ。','I’ll put them in again tomorrow.'),
          T('내일 또 박으신답니다.','He’ll be back with more tomorrow.'),
          D('그러시라고 해라. 까치도 또 올 텐데.','Tell him to go ahead. The magpies will be back too.'),
          D('태식아. 너희 밭에도 까치가 있었으면 좋았을걸.','Tae-sik. Your field could have used some magpies.')
        ])
      }
      return true
    },
    leave(ops){
      ops.facts.shut=[0,1,2,3,4,5]
      ops.game.follow=true
      send(ops,'surveyor',[[1.3,28],[1.2,64],[2,97],[17,98]],2.1)
      send(ops,'taesik',[[.5,27],[.45,58.2]],2)
      send(ops,'father',[[4.6,14.6],[2.6,13.1],[-1.8,13.3],[-2.61,16]],1.7)
    }
  },
  // The school teaches in Japanese now. Eun-ji's is round the back.
  class:{
    enter(ops){ops.facts.class=0},
    resume(ops){
      const {facts,game}=ops
      game.follow=!facts.class
      if(facts.class) put(ops,'sister',26.2,24.4,0)
    },
    update(ops,dt){
      const {facts,p,game}=ops,{sister,master}=game.tags
      const corner=point(22.5,24.7)
      if(near(ops,point(22.4,20),9.5) && !facts.class) ops.once('tsukue',[
        C('コレハ ツクエ デス。','This is a desk.'),
        M('もう一度。','Once more.'),
        E('책상을 왜 쓰쿠에래? 책상은 책상이지.','Why do they call it a “tsukue”? A desk’s a desk.'),
        J('학교에선 그래야 된대.','You have to, at school.'),
        E('우리 학교는 아니야. 뒤로 와.','Not at mine. It’s round the back.')
      ])
      for(const name of ['dol','sundeok','makdong']) look(ops,name,facts.class===4?master:sister,dt)
      if(facts.class) look(ops,'sister',facts.class===4?master:p,dt)
      if(!facts.class){
        ops.aim(seat,'Eun-ji’s class',undefined,near(ops,seat,2.2)?'':'Around the back of the school')
        // She runs ahead once they are past the corner.
        if(p.d>23.2 && p.x>19 && game.follow){
          game.follow=false
          send(ops,'sister',[[21.6,25],[24.4,24.6],[26.2,24.4]],4.6)
        }
        if(!ops.offer('sit',seat,'Sit down with the class',{height:.6})) return false
        game.follow=false
        if(distance(sister,point(26.2,24.4))>3) send(ops,'sister',[[24.4,24.6],[26.2,24.4]],4.6)
        facts.class=1
        ops.talk([
          E('한준서 학생. 지각이에요.','Han Jun-seo. You’re late.'),
          J('선생님이랑 같이 왔는데요.','I came with the teacher.'),
          E('말대꾸. 맨 앞줄.','Talking back. Front row.'),
          E('자, 이건 입. 이건 선 사람. 이건 앉은 사람.','Now. A mouth. A man standing. A man sitting down.'),
          Ma('앉아서 뭐 해요?','What’s he doing down there?'),
          E('쉬어요.','Resting.'),
          E('한준서 학생, 나와서 짚어 봐요. 선 사람.','Jun-seo, come and point. The man standing.')
        ],true)
        ops.save()
      }
      // Point at the wall. Two right answers and he may sit down again.
      if(facts.class<3){
        const want=facts.class===1?'ㅅ':'ㄴ'
        ops.aim(signs[1],'Letters',want==='ㅅ'?'Point to the man standing':'Point to the man sitting down','')
        if(game.queue.length>1) return false
        for(const sign of signs){
          if(!ops.offer('sign'+sign.letter,sign,'This one',{reach:1.7,front:.86,height:1.3})) continue
          game.emit('chalk')
          if(sign.letter!==want){
            ops.talk(facts.wrong?[Do('형 막동이보다 못해!','He’s worse than Mak-dong!')]:
              [sign.letter==='ㅁ'?E('그건 입이잖아요.','That’s the mouth.'):E('다리를 봐요, 다리.','Look at the legs. The legs.')],true)
            facts.wrong=1
            continue
          }
          facts.class++
          ops.talk(want==='ㅅ'?[E('맞았어요. 앉은 사람은?','Correct. And the man sitting down?')]:[
            E('상으로 떡 하나.','You win one rice cake.'),
            Ma('떡 있어요?','There’s rice cake?'),
            E('… 말이 그렇다고.','…It’s just something you say.'),
            Do('선생님! 순덕이 이름 제가 썼어요!','Teacher! I wrote Sun-deok’s name!')
          ],true)
          ops.save()
        }
        return false
      }
      if(facts.class===3){
        ops.aim(slate,'Slate','See what Dol-i wrote','')
        facts.wrote=1
        // Somebody has heard them through the wall.
        if(ops.elapsed('wall',dt)<3.5) return false
        if(!master.path?.length && distance(master,corner)>.6) send(ops,'master',[[25.2,20],[21,20.2],[20.8,24],[22.5,24.7]],2.8)
        if(master.d>22.6) ops.once('shh',[E('쉿!','Shh!')])
        if(distance(master,corner)<.7){
          facts.class=4
          ops.talk([
            M('거기 누가 있소?','Is somebody back there?'),
            M('… 아무도 없구려.','…Nobody, I see.'),
            M('헌데 그 ‘아무도’가 글자를 틀렸소.','And yet Nobody has made a spelling mistake.'),
            M('덕은 디귿이 하나요. 둘이면 떡이 되오.','“Deok” has one D. With two, it’s rice cake.'),
            Ma('떡이요?','Rice cake?'),
            M('… 바람이 배가 고픈 모양이오.','…The wind sounds hungry.'),
            M('내 점심을 두고 가겠소. 바람이 먹겠지.','I’ll leave my lunch here. For the wind.')
          ],true)
        }
      }
      if(facts.class===4){
        ops.aim(null,'','Keep still','')
        if(!master.path?.length) look(ops,'master',point(24.6,60),dt)
        if(speaking(ops,'Schoolmaster')) return false
        facts.class=5
        facts.lunch=1
        send(ops,'master',[[20.8,24],[21,20.2],[25.2,20]],1.8)
        send(ops,'sundeok',[[27.4,25.1]],1.8,{seated:false})
        ops.talk([
          E('순덕아, 지우고 네가 써.','Sun-deok, rub that out. You write it.'),
          Su('저 혼자요?','By myself?'),
          E('선 사람 위에, 앉은 사람 밑에. 한준서 학생이 도와줄 거예요.','Standing man on top, sitting man below. Jun-seo will help.')
        ])
        ops.save()
      }
      if(facts.class!==5) return false
      ops.aim(slate,'Slate','Help Sun-deok write her name','')
      if(!ops.offer('guide',slate,'Guide her hand',{time:1.9,reach:2.1,height:.7,hands:'fence'})) return false
      facts.class=6
      facts.wrote=2
      game.emit('chalk')
      return true
    },
    leave(ops){
      ops.game.follow=true
      send(ops,'makdong',[[23.2,25],[21.4,28.4],[17,29.2],[-1.31,29.4]],2.2,{seated:false})
      send(ops,'dol',[[25.3,25.2],[21.6,27.6]],2.6,{seated:false})
    },
    skip(ops){Object.assign(ops.facts,{class:6,wrote:2,lunch:1})}
  },
  // A paper shuttlecock, kept in the air with one foot. The trick is to wait.
  jegi:{
    enter(ops){ops.facts.jegi={best:0,tries:0}},
    resume(ops){ops.toss=null},
    update(ops,dt){
      const {facts,game,p,clock}=ops,{dol}=game.tags,score=facts.jegi
      if(!dol.path?.length) look(ops,'dol',facts.jegi.over?tree:p,dt)
      const leaving=distance(p,dol)>9.5 && distance(p,tree)>9.5
      if(score.over){
        ops.aim(tree,'Kite','Shake Dol-i’s kite out of the tree','')
        if(ops.offer('kite',tree,'Shake the tree',{time:1.3,reach:1.9,hands:'fence'})){
          game.deeds.add('kite')
          ops.talk([
            Do('살았다! 아버지가 만들어 준 거예요.','You saved it! My father made this.'),
            J('아버지는 어디 가셨는데?','Where’s he gone?'),
            Do('철도 놓으러요. 연 보고 집 찾아오시라고요.','To build the railway. This is so he can find the house.')
          ],true)
          return true
        }
        if(leaving) ops.talk([Do('… 치사해.','…No fair.')])
        return leaving
      }
      ops.aim(dol,'Dol-i',undefined,'')
      if(leaving) return true
      if(near(ops,dol,5)) ops.once('jegi',[
        Do('형! 제기 찰 줄 알아요?','Hey! Can you kick a jegi?'),
        Do('저 다섯 개 찼어요. 지면 제 연 꺼내 줘요.','My record’s five. If you lose, you get my kite down.'),
        E('오빠는 세 개도 못 차.','He can’t even do three.')
      ])
      if(!ops.toss){
        if(ops.said('jegi') && ops.offer('jegi'+score.tries,dol,score.tries?'Try again':'Take the jegi',{reach:2.6})) ops.toss={n:0,at:clock}
        return false
      }
      const {toss}=ops,period=1.12-.03*toss.n,phase=(clock-toss.at)/period
      ops.hint=toss.n+' in a row   ·   Dol-i’s best is 5   ·   Press E as it drops'
      if(phase>.62 && ops.offer('kick'+score.tries+'-'+toss.n,point(p.x+.7*Math.sin(p.yaw),p.d+.7*Math.cos(p.yaw)),'Kick',{front:-1,height:.4})){
        toss.n++
        toss.at=clock
        game.emit('step',p)
      }else if(phase>1.16){
        score.tries++
        score.best=Math.max(score.best,toss.n)
        ops.toss=null
        game.emit('soil',p)
        if(toss.n<6 && score.tries<3) ops.talk([[E('봐. 못 찬댔잖아.','See? I told you.')],[Do('기다렸다가! 떨어질 때!','Wait for it! When it drops!')]][score.tries-1],true)
      }
      if(ops.toss?.n<6 && score.tries<3 || !ops.toss && score.tries<3 && score.best<6) return false
      score.over=1
      ops.talk(ops.toss?.n>5?[
        Do('여섯 개… 졌다.','Six… I lost.'),
        Do('그래도 연은 꺼내 주면 안 돼요?','Will you get my kite down anyway?')
      ]:[Do('제가 이겼죠? 연이요, 연!','I win! Now get my kite!')],true)
      ops.toss=null
      ops.save()
      return false
    },
    leave(ops){if(ops.game.deeds.has('kite')) send(ops,'dol',[[26.8,30],[27,36]],3)}
  },
  // A notice in the best handwriting in the village. Say it, or take it down.
  notice:{
    update(ops,dt){
      const {facts,game}=ops,{granny}=game.tags
      ops.aim(facts.read?granny:board,facts.read?'Grandmother':'Notice board',undefined,
        facts.read?'“Three or more at the market will be arrested.”':'')
      if(near(ops,granny,8.5)) ops.once('notice',[
        G('거기, 글 아는 총각!','You there! The one who can read!'),
        G('이거 뭐라고 써 있나?','What does this say?'),
        W('뻔하지. 또 세금이야.','What do you think? Taxes again.')
      ])
      if(near(ops,granny,6)) for(const name of ['granny','oldman']) look(ops,name,facts.read?ops.p:board,dt)
      if(!facts.read){
        if(ops.offer('read',board,'Read the notice',{reach:2.4,height:1.4})){
          facts.read=1
          game.emit('paper',board)
          ops.talk([E('이거 태식 오빠 글씨다!','That’s Tae-sik’s handwriting!'),J('… 내일 장날 얘기네요.','…It’s about market day tomorrow.'),G('그래, 뭐라는데?','Well? What does it say?')],true)
          ops.save()
        }
        return false
      }
      if(ops.offer('aloud',granny,'Tell her what it says',{reach:2.4})){
        game.deeds.add('notice')
        ops.talk([
          J('셋 이상 모이면 잡아간대요.','Three people together, and they arrest you.'),
          W('둘이 사고 하나가 팔면? 그것도 셋인데.','Two buying and one selling? That’s three.'),
          G('장날에 오지 말라는 소리구먼.','So they don’t want us at the market.'),
          G('… 그럼 가야지.','…Then I’d better go.')
        ],true)
        return true
      }
      if(ops.offer('tear',board,'Tear it down',{time:.6,reach:2.9,height:1.4,pull:true,hands:'papers'})){
        game.deeds.add('pig')
        facts.torn=1
        game.emit('paper',board)
        ops.talk([
          G('아니, 뭐라고 써 있었는데?','Now how will I know what it said?'),
          J('내일 장에서 돼지 잡는대요.','They’re roasting a pig at the market.'),
          G('돼지를? 누가 내는데?','A pig? Who’s paying?'),
          E('나라에서요.','The government.'),
          G('그릇 들고 가야겠다. 큰 걸로.','I’ll bring a bowl. The big one.')
        ],true)
        return true
      }
      // He can also just walk on.
      if(distance(ops.p,granny)<9) return false
      ops.talk([G('에이, 요즘 애들은.','Young people.')])
      return true
    },
    leave(ops){send(ops,'oldman',[[1.4,29.2],[9,29]],1.1)}
  },
  // She has mislaid a pair of glasses she never owned.
  letter:{
    enter(ops){ops.facts.letter=0},
    resume(ops){if(ops.facts.letter) put(ops,'sister',1.7,38.2,1.2),ops.game.follow=false},
    update(ops,dt){
      const {facts,game}=ops,{shop}=game.tags,[first,last]=pages
      look(ops,'shop',facts.letter>1?first:ops.p,dt)
      if(!facts.letter){
        ops.aim(shop,'Mi-ja',undefined,'')
        if(!near(ops,shop,3.4)) return false
        facts.letter=1
        game.follow=false
        ops.talk([
          Mi('분필을 또? 그걸 먹니?','More chalk? What do you do, eat it?'),
          E('학생이 셋이에요. 오빠까지 넷.','I have three students. Four, with him.'),
          Mi('준서야, 이것 좀 봐 줘. 안경을 두고 왔네.','Jun-seo, read me this. I left my glasses at home.'),
          E('아줌마 안경 없잖아요.','You don’t have any glasses.'),
          Mi('… 은지야, 저 끝에서 분필 골라라. 천천히.','…Eun-ji, go pick your chalk. Over there. Slowly.')
        ],true)
        ops.save()
      }
      if(facts.letter && !speaking(ops,'Eun-ji') && !facts.picking){
        facts.picking=1
        send(ops,'sister',[[1.7,38.2]],1.7)
      }
      if(facts.letter===1){
        ops.aim(first,'Letter','Read Mi-ja her letter','')
        if(!ops.offer('page1',first,'Read the first page',{time:1.3,reach:2,height:.9,hands:'papers'})) return false
        facts.letter=2
        game.emit('paper',first)
        ops.talk([
          J('‘강 건너는 일을 합니다. 돈은 못 보냅니다.’','“I take people over a river. I can’t send money.”'),
          Mi('누가 돈 달래. … 또?','Who asked for money? …What else?')
        ],true)
        ops.save()
      }
      ops.aim(closest(ops,[last,shop]),'','Tell Mi-ja how it ends','The second page has one line: “Don’t look for me.”')
      if(ops.offer('page2',last,'Read her the last line',{time:.9,reach:2,height:.9,front:.8,hands:'papers'})){
        game.deeds.add('letterTrue')
        facts.letter=3
        ops.talk([
          J('… ‘찾지 마세요.’','…“Don’t look for me.”'),
          Mi('… 종이 아깝게. 한 줄 쓰고 한 장을.','…A whole page for one line. What a waste of paper.'),
          J('누구예요?','Who’s it from?'),
          Mi('그냥 아는 애.','Just a boy I know.')
        ],true)
        return true
      }
      if(ops.offer('give',shop,'Hand her the letter',{reach:2.1,front:.8})){
        game.deeds.add('letterSoft')
        facts.letter=3
        ops.talk([
          J('그게 다예요.','That’s all.'),
          Mi('뒷장은?','And the second page?'),
          J('… 비었어요.','…It’s blank.'),
          Mi('빈 종이를 부쳐? 헤픈 건 여전하네.','He mailed a blank page? Still wasteful, then.')
        ],true)
        return true
      }
      return false
    },
    leave(ops){
      ops.game.follow=true
      ops.game.emit('paper',pages[0])
    },
    skip(ops){ops.facts.letter=3}
  },
  // Two of the three copies are for the people who will be selling tomorrow.
  merchants:{
    resume(ops){bring(ops,'friend')},
    update(ops){
      const {game,p}=ops,left=['cloth','rice'].filter(id=>!game.invited.has(id)).map(id=>ops.who(id))
      const next=closest(ops,left)
      ops.aim(next,next===ops.who('cloth')?'Cloth seller':'Rice seller',undefined,
        game.watched?'The gate guard can see your hands':'')
      return !next && !game.handoff || p.d>57
    }
  },
  // Two jackets to search and one interpreter who has seen the corner.
  checkpoint:{
    enter(ops){ops.facts.check=0},
    resume(ops){
      bring(ops,'friend')
      if(!ops.who('taesik').path?.length) put(ops,'taesik',.45,58.2,Math.PI)
      if(ops.facts.check===1) ops.facts.check=0
    },
    update(ops,dt){
      const {facts,p,game}=ops,{post,taesik,friend,sister}=game.tags
      if(facts.check<2) ops.aim(post,'Gate guard',undefined,'')
      if(!facts.check){
        // With carrying set, the mission keeps Min-jae at his shoulder.
        const range=distance(p,post)
        if(range>9.5 || game.pursuit || range>4.5 && game.queue.length>1) return false
        facts.check=1
        facts.time.pat=0
        post.diversion=null
        ops.talk([
          F('止まれ。上着を開けろ。','Stop there. Open your jackets.'),
          T('멈추라고 하십니다. 저고리 풀고, 한 명씩.','He says stop. Jackets open, one at a time.'),
          E('태식 오빠 글씨가 제일 예뻤는데.','Tae-sik always had the nicest handwriting.'),
          K('간지러워요.','That tickles.'),
          T('… くすぐったいそうです。','…He’s ticklish, sir.')
        ],true)
      }
      const quick=p.d>59.4 && facts.check<3
      if(facts.check===1){
        const time=ops.elapsed('pat',dt)
        send(ops,'post',[[-1.75,57.6]],1.7)
        send(ops,'friend',[[-1.45,56.5]],2.4)
        // He looks up from the first jacket every few seconds.
        facts.eyes=time%3.7>2.5?1:0
        const turn=bearing(post,facts.eyes?p:friend)-post.yaw
        if(distance(post,point(-1.75,57.6))<.5) post.path=null,post.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*5,dt*5)
        ops.aim(facts.given?search:sister,facts.given?'':'Eun-ji','Get the handbills past the gate',
          facts.given?'':facts.eyes?'He’s looking':'Keep them, or hide them in Eun-ji’s pouch')
        const looking=facts.eyes && game.helpTime>.12
        if(looking && !facts.given) ops.talk([F('おい。何をしている。','Hey. What are you doing?')],true)
        if(!facts.given && !looking && ops.offer('pouch',sister,'Slip them into Eun-ji’s pouch',{time:1,reach:1.9,height:.8,front:.5,hands:'papers'})){
          facts.given=1
          game.emit('paper',sister)
          ops.talk([E('이거 뭐야?','What’s this?'),J('숙제.','Homework.'),E('누구 숙제?','Whose?')],true)
        }
        if(time>13.5 || looking && !facts.given || quick) facts.check=2
        else return false
        ops.talk([T('다음.','Next.')])
        send(ops,'friend',[[-2.1,60.4]],2)
      }
      look(ops,'taesik',p,dt)
      look(ops,'post',p,dt)
      if(facts.check===2){
        ops.aim(search,'','Step up to the guard','')
        if(distance(p,search)>1.25 && !quick) return false
        facts.check=3
        if(facts.given){
          game.deeds.add('eunjiCarried')
          ops.talk([
            F('この子の袋は。','What’s in the girl’s pouch?'),
            T('… チョークです。先生ごっこを。','…Chalk, sir. She plays teacher.'),
            E('놀이 아닌데.','I’m not playing.'),
            F('行け。','Go on.')
          ],true)
        }else{
          game.deeds.add('laundry')
          ops.talk([
            F('その膨らみは何だ。','What’s that bulge?'),
            T('… 洗濯物です。','…Laundry, sir.'),
            E('오빠 빨래 한 번도 안 했는데.','He’s never done laundry in his life.'),
            F('何と言った。','What did she say?'),
            T('… よく手伝う兄だと。','…That he’s a great help at home.')
          ],true)
        }
      }
      if(game.queue.length>1) return false
      ops.once('warned',[
        ...facts.torn?[T('게시판 종이, 네가 뗐지. 내가 쓴 거야.','You tore down that notice. I wrote it.'),J('글씨 보고 알았어.','I knew the handwriting.')]:[],
        T('내일은 장에 나오지 마. 둘 다.','Stay away from the market tomorrow. Both of you.')
      ])
      return true
    },
    leave(ops){
      const {post}=ops.game.tags
      post.path=null
      send(ops,'post',[[-2.2,58]],1.4)
    }
  },
  // He is a poor liar and she has known him all his life.
  salt:{
    enter(ops){
      ops.facts.salt=0
      send(ops,'sister',[[.4,48],[.4,10],[1.2,4.6]],4.9)
      send(ops,'minmother',[[.7,70.4]],1.7)
    },
    resume(ops){
      bring(ops,'friend')
      if(ops.who('sister').d>50 && !ops.who('sister').path?.length) put(ops,'sister',1.2,4.6,0)
    },
    update(ops,dt){
      const {facts,game,p}=ops,{minmother,friend}=game.tags
      if(!facts.salt) ops.beside('friend')
      ops.aim(minmother,'Min-jae’s mother',undefined,'')
      if(!facts.salt){
        look(ops,'minmother',p,dt)
        if(!near(ops,minmother,5)) return false
        facts.salt=1
        send(ops,'friend',[[minmother.x-.75,minmother.d-1.35]],2.4)
        ops.talk([
          H('민재야! 저녁때 다 됐는데 어딜 가?','Min-jae! It’s nearly supper. Where are you going?'),
          K('준서네 농기구 고쳐 주러요.','To fix some tools for Jun-seo’s father.'),
          H('네가? 못 하나 못 박는 애가?','You? You can’t hit a nail.'),
          J('못은 제가 박고, 민재는 들고 있을 거예요.','I’ll hit the nails. He’ll hold them.'),
          H('둘 다 기다려. 뭐라도 먹고 가.','Wait there, both of you. You’ll eat something.')
        ],true)
      }
      if(facts.salt===1){
        // The corner of a handbill hangs out behind him. She only turns her
        // back while she is digging in the basket.
        facts.corner=1
        const time=ops.elapsed('basket',dt)
        const turned=time>7 && time%6.4>2.2
        look(ops,'minmother',turned?point(minmother.x+1,minmother.d+3):friend,dt)
        look(ops,'friend',minmother,dt)
        ops.aim(friend,'Min-jae','Hide the paper sticking out of Min-jae’s jacket',
          turned?'':'She’s looking')
        if(turned && ops.offer('tuck',friend,'Tuck it in',{time:.8,reach:1.9,front:.4,hands:'papers'})){
          facts.salt=2
          facts.corner=0
          game.deeds.add('tucked')
          game.emit('paper',friend)
          ops.talk([K('… 뭐 해, 간지럽게.','…What are you doing? That tickles.')],true)
        }else if(time>30 || !turned && game.helpTime>.3){
          facts.salt=2
          facts.corner=0
          game.deeds.add('motherKnows')
          game.emit('paper',friend)
          send(ops,'minmother',[[friend.x+.55,friend.d+.5]],1.6)
          ops.talk([H('옷이 이게 뭐니. 다 나왔네.','Look at the state of you. It’s all hanging out.'),K('… 고마워요.','…Thanks.')],true)
        }
        if(facts.salt===1) return false
        ops.save()
      }
      if(!facts.salt3 && !game.queue.length){
        facts.salt3=1
        ops.talk([
          H('내일 장에 가면 소금 한 되만 사 와.','If you go to market tomorrow, bring me some salt.'),
          K('… 네. 장에 갈게요.','…Yes. I’ll go to market.')
        ])
      }
      if(!facts.salt3) return false
      ops.aim(minmother,'Min-jae’s mother','Take what she’s holding out','')
      look(ops,'minmother',p,dt)
      if(!ops.offer('potato',minmother,'Take the sweet potatoes',{reach:2.4})) return false
      ops.talk([
        H('큰 건 준서 거다.','The big one’s for Jun-seo.'),
        K('제가 아들인데요.','I’m your son.'),
        H('넌 집에 오면 또 먹잖아.','You get to eat again when you come home.')
      ],true)
      return true
    },
    leave(ops){send(ops,'minmother',[[2.4,73],[16,73]],1.3)}
  },
  // Two bundles, one sheet at a time.
  press:{
    enter(ops){ops.facts.print=0},
    resume(ops){bring(ops,'friend')},
    update(ops,dt){
      const {facts,game,p}=ops,{friend}=game.tags,n=facts.print
      if(!facts.met) ops.beside('friend')
      if(p.d>71 || p.x<-3) ops.chat('salt',[
        K('소금. 소금 한 되. 잊으면 안 되는데.','Salt. A measure of salt. I can’t forget that.'),
        J('만세 부르러 가면서 소금을 사?','You’re buying salt on the way to a march?'),
        K('빈손으로 가면 어디 갔다 왔는지 아시잖아.','If I come home without it, she’ll know where I was.')
      ])
      if(near(ops,ops.who('okbun'),6.5)){
        look(ops,'okbun',p,dt)
        if(!facts.met){
          facts.met=1
          send(ops,'friend',[[-21.6,77],[-23.2,79.9]],2.6)
        }
        ops.once('password',[
          O('누구야. 암호 대.','Who’s there? Password.'),
          K('우리 암호 있었어?','We have a password?'),
          O('없어. 들어와.','No. Get in here.'),
          P('마침 잘 왔네. 글자 하나가 누웠어.','Good timing. One of my letters is lying down.'),
          O('순사가 누운 글자는 못 읽는대요? 그냥 찍어요!','Can’t the police read sideways? Just print it!'),
          P('우리 집에서 누운 글자는 안 나간다.','Nothing leaves this shop lying down.'),
          P('‘선’ 자 하나 찾아 주게. 저 서랍에 있네.','Find me a “seon.” It’s in those drawers.'),
          J('선 사람 위에, 앉은 사람 밑에…','Standing man on top, sitting man below…')
        ])
      }
      if(friend.d>79 && !friend.path?.length) look(ops,'friend',bench,dt)
      if(!facts.met){
        ops.aim(point(-22.3,77.6),'Print shop','Take Min-jae to the print shop','')
        return false
      }
      const work=(id,label,time,more)=>ops.offer(id,bench,label,{time,reach:1.75,height:1.2,front:.3,hands:'fence',...more})
      const next=()=>{facts.print++;ops.save()}
      if(n===0){
        ops.aim(point(-25.3,78.4),'Drawers of type','Find the letter “seon”','A man standing, over a man sitting down')
        for(const {letter,sound,...at} of drawers){
          if(!ops.offer('type'+letter,at,'Take  '+letter,{reach:1.75,front:.8,height:1.3})) continue
          game.emit('wood',at)
          if(letter==='선'){
            ops.talk([P('그렇지. 세워 놓게.','That’s him. Stand him up.')],true)
            next()
          }else ops.talk([P('그건 ‘'+letter+'’일세.','That’s a “'+sound+'.”'),
            ...ops.once('eyes')?[O('우리 아버지보다 눈이 나쁘네.','Your eyes are worse than my father’s.')]:[]],true)
        }
        return false
      }
      if(n<10){
        const round=Math.floor((n-1)/3),part=(n-1)%3
        ops.aim(bench,'Press',['Print the declaration','Print another','One more'][round],
          ['Hold E and let go before it blots','','Hold E and step back with S'][part])
        const quick=round?.7:1
        if(part===0 && work('ink'+n+(facts.blots??0),'Ink the type',1.6*quick,{until:.55})){
          if(ops.spoiled){
            facts.blots=(facts.blots??0)+1
            game.emit('paper',bench)
            ops.talk([P('번졌네. 닦고 다시.','It’s blotted. Wipe it and start again.'),
              ...facts.blots===2?[O('먹이 공짜인 줄 알아?','You think ink’s free?')]:[]],true)
            ops.save()
          }else{
            if(!round) ops.talk([P('고르게. 글자도 숨은 쉬어야지.','Evenly. Letters have to breathe.')],true)
            next()
          }
        }else if(part===1 && work('paper'+n,'Lay the paper',.85*quick,{hands:'papers'})){
          game.emit('paper',bench)
          if(!round) ops.talk([O('귀 맞춰. 비뚤면 다시 찍으래, 저 양반.','Match the corners. He’ll make us do it over.')],true)
          next()
        }else if(part===2 && work('pull'+n,'Pull it toward you',.5,{pull:true,reach:3.2})){
          game.emit('wood',bench)
          game.emit('paper',bench)
          facts.sheets=round+1
          if(round===0) ops.talk([
            P('네 쪽으로. 그렇지.','Toward you. That’s it.'),
            J('우리 아버지랑 똑같은 말씀을 하시네.','My father says exactly the same thing.'),
            K('조선의 독립국임과, 조선인의 자주민임을 선언하노라.','We declare Korea independent, and her people free.'),
            O('소리 내지 마. 벽 얇아.','Not out loud. The walls are thin.')
          ],true)
          if(round===1) ops.talk([
            O('너는 왜 해, 이거?','So why are you doing this?'),
            J('민재가 하자고 해서.','Min-jae asked me to.'),
            O('쟤가 강에 뛰어들라면 뛰어들어?','If he told you to jump in the river, would you?'),
            K('얘는 뛰어들었어. 작년에.','He did. Last year.')
          ],true)
          if(round===2 && !facts.blots) game.deeds.add('cleanPrint')
          next()
        }
        return false
      }
      // The type is still wet. One more, or hang them up to dry.
      ops.aim(stack,'Drying line','Hang up the sheets','The type still has ink on it')
      if(!game.deeds.has('eunjiSheet') && work('extra','Print one for Eun-ji',.5,{pull:true,reach:2.4,front:.7})){
        game.deeds.add('eunjiSheet')
        game.emit('wood',bench)
        game.emit('paper',bench)
        ops.talk([
          O('그건 누구 거야?','Who’s that one for?'),
          J('동생. 선생이야. 학생이 셋이고.','My sister. She’s a teacher. Three students.'),
          O('… 그건 번졌어. 깨끗한 걸로 줘.','…That one’s smudged. Give her a clean one.')
        ],true)
      }
      if(!ops.offer('hang',stack,'Hang them up',{time:.8,reach:2,height:.8,hands:'papers'})) return false
      game.emit('paper',stack)
      return true
    }
  },
  // Later. The lamp is lit and the road is not empty.
  hush:{
    from:[-22.7,77.6,-1.7,-.06],hour:'dusk',
    enter(ops){
      const {facts}=ops
      Object.assign(facts,{sheets:60,lamp:1,hid:[]})
      ops.talk([
        P('예순 장. 글 아는 집이 서른이니 넉넉하네.','Sixty. Thirty houses can read. That’s plenty.'),
        O('모르는 집은요?','And the ones that can’t?'),
        P('누가 읽어 줘야지.','Somebody reads it to them.')
      ])
    },
    resume(ops){
      const {facts}=ops
      if(facts.gone) return
      put(ops,'printer',-25.2,77.7,1.2)
      put(ops,'okbun',-23.7,76.1,-.4)
      put(ops,'friend',-23.1,80.2,2.6)
      put(ops,'guard',1.1,66,-1.57,{post:null,lantern:true})
      put(ops,'taesik',-.3,65,-1.57)
      facts.walking=0
    },
    update(ops,dt){
      const {facts,game,p}=ops,{guard}=game.tags
      const time=ops.elapsed('hush',dt),shop=point(-22,77.5),gap=distance(guard,shop)
      if(!facts.walking && (time>9 || !game.queue.length)){
        facts.walking=1
        send(ops,'guard',[[-3,73.4],[-13,73.6],[-18.2,77.3]],2.1)
        send(ops,'taesik',[[-4,72.5],[-14,72.6],[-18,75.8]],2.1)
      }
      if(!facts.gone && !ops.said('lamp')){
        ops.aim(stack,'Dry sheets','Count the dry sheets','')
        if(facts.walking && gap<25) ops.once('lamp',[
          O('누가 와. 불. 종이. 판. 빨리!','Somebody’s coming. Lamp. Paper. Press. Quick!')
        ])
        return false
      }
      if(!facts.gone){
        const {hid}=facts
        const things=[
          ['lamp',pressLamp,'Blow out the lamp',{reach:2.2},'breath'],
          ['paper',jar,'Put the sheets in the jar',{time:.8,reach:1.9,height:.6,hands:'papers'},'ceramic'],
          ['press',bench,'Throw the cloth over the press',{time:.7,reach:1.8,height:1.2,front:.2,hands:'aid'},'paper']
        ].filter(([id])=>!hid.includes(id))
        const here=!guard.path?.length && gap<6
        if(!ops.said('cats')) for(const [id,at,label,how,sound] of things) if(ops.offer('hide'+id,at,label,how)){
          hid.push(id)
          if(id==='lamp') facts.lamp=0
          game.emit(sound,at)
        }
        const busy=things.length && !here
        for(const name of ['printer','okbun','friend']) ops.who(name).seated=!busy
        const next=closest(ops,things.map(([,at])=>at))
        ops.aim(busy?next:null,'',busy?'Hide everything':'Keep still',
          busy?3-things.length+' of 3 hidden':p.speed>1.5?'They can hear you':'')
        if(!busy && p.speed>1.5 && gap<12 && ops.elapsed('noise',dt)>.5) facts.heard=1
        if(here){
          if(ops.once('cats')){
            if(things.length) game.deeds.add('pressSeen')
            ops.talk(facts.lamp?[
              F('あの明かりは何だ。','What’s that light?'),
              T('… 年寄りの内職です。','…An old man doing piecework, sir.'),
              F('名前を書いておけ。','Put his name down.'),
              T('영감님, 불 끄세요. … 이름 적었습니다.','Put it out, old man. …I’ve written your name.')
            ]:things.length?[
              F('あれは印刷機か。','Is that a printing press?'),
              T('… 壊れています。','…It’s broken, sir.'),
              F('名前を書いておけ。','Put his name down.'),
              T('… 적었습니다.','…It’s written.')
            ]:[
              F('誰かいるのか。','Is somebody in there?'),
              T('… 猫です。','…Cats, sir.'),
              F('何匹だ。','How many?'),
              T('四匹です。','Four, sir.'),
              ...facts.heard?[F('大きな猫だな。','Big cats.')]:[],
              F('… 行くぞ。','…Move along.')
            ],true)
          }
          if(!speaking(ops,'Officer','Tae-sik')){
            facts.gone=1
            send(ops,'guard',[[-17,84],[-6,84.4],[0,97]],1.9)
            send(ops,'taesik',[[-16,83],[-7,83.4],[1,96]],1.9)
            ops.talk(things.length?[
              O('… 이름을 적었어. 아버지 이름을.','…He wrote it down. Your name.'),
              P('철자는 맞게 썼겠지. 그 애가 글씨는 좋아.','At least it’ll be spelled right. That boy writes well.')
            ]:[
              K('나는 무슨 고양이야?','What kind of cat am I?'),
              O('겁 많은 고양이.','The scared kind.')
            ])
          }
        }
        return false
      }
      for(const name of ['printer','okbun','friend']) ops.who(name).seated=gap<9
      if(gap<9) return false
      const hidden=facts.hid.includes('paper'),at=hidden?jar:stack
      ops.aim(at,hidden?'Jar':'Dry sheets','Take the sheets home to fold','')
      if(!ops.offer('sheets',at,'Take the sheets',{reach:2,height:.6})) return false
      facts.sheets=20
      game.emit('paper',at)
      ops.talk([
        O('내일 안 오면 집으로 찾아간다.','Don’t show up tomorrow and I’ll come and get you.'),
        K('해 뜨기 전에. 장터 입구에서.','Before sunup. At the top of the market.')
      ],true)
      return true
    }
  },
  // After curfew. Round the back of the village, where nobody has a lantern
  // who isn't looking for somebody.
  home:{
    from:[-21.6,72.6,Math.PI,-.04],hour:'night',
    enter(ops){
      const {facts}=ops
      Object.assign(facts,{dropped:0,alarm:0})
      const men=ops.section('curfew',[[-24,58.5,-1.6],[-33,38,1.4],[-26,27,-1.4]],{calm:true,lantern:true,pace:1.45})
      const rounds=[
        [[-23,59,0],[-34.5,56.5,2],[-33.5,50.5,1.5],[-23.5,52.5,-1.4]],
        [[-35,38,1.5],[-22.5,37,-1.6]],
        [[-24,29.5,-1.4],[-34,27,1.2],[-33,21.5,.6],[-24.5,22.5,-.6]]
      ]
      for(const [i,a] of men.entries()) a.round=rounds[i].map(([x,d,yaw])=>({x,d,yaw,wait:2.4}))
      ops.talk([
        K('순사들 등불이 세 개야.','Three lanterns out there.'),
        J('등불 있는 쪽이 못 보는 쪽이야.','They can only see what’s in the light.')
      ])
    },
    resume(ops){
      const {facts}=ops
      facts.alarm=0
      put(ops,'father',-2.62,16,-right)
      for(const name of ['taesik','guard']) if(!inView(ops.game,ops.who(name))) ops.who(name).hidden=true
      if(!facts.minjaeHome){
        put(ops,'friend',-20.9,73.6,Math.PI)
        ops.join('friend')
      }
    },
    alarm(ops,a){
      const {facts,game,p,clock}=ops
      // He finds paper on the ground, and that is what he stops for.
      facts.alarm=0
      facts.dropped++
      Object.assign(a,{calm:true,notice:0,wary:false,path:null,dazed:clock+9,curious:{x:p.x,d:p.d,until:clock+8}})
      game.emit('whistle',a)
      ops.notice('You dropped a bundle')
      ops.talk([F('誰だ！ 止まれ！','Who’s there? Stop!'),
        facts.minjaeHome?J('… 한 묶음 흘렸다.','…I dropped a bundle.'):K('놔둬! 뛰어!','Leave it! Run!')],true)
      ops.save()
    },
    update(ops,dt){
      const {facts,game,p}=ops,{friend}=game.tags
      ops.stealth=true
      game.unseenBy=a=>a.dazed>ops.clock
      const low=p.crouch>.6
      ops.aim(facts.minjaeHome?point(-5.4,17.6):point(-22.5,46),facts.minjaeHome?'Home':'Min-jae’s house',
        'Get the handbills home in the dark',low?'':'Stay out of the lanterns   ·   Hold C to keep low')
      ops.follow(dt)
      if(!facts.minjaeHome && distance(p,point(-22.5,46))<3.4){
        facts.minjaeHome=1
        ops.leave('friend')
        ops.talk([
          K('난 여기. 어머니 불 켜 놓으셨다.','This is me. She’s left the light on.'),
          J('농기구 고쳤다고 해.','Tell her we fixed the tools.'),
          K('… 연장을 안 들고 왔는데.','…I didn’t bring any tools.')
        ],true)
        send(ops,'friend',[[-20.6,47.7],[-17.2,48.4],[-13.4,48.6]],2)
        ops.save()
      }
      if(facts.minjaeHome) gone(ops,'friend')
      return p.x>-7 && p.d<21 && p.d>12
    },
    leave(ops){
      ops.stealth=false
      if(!ops.facts.dropped) ops.game.deeds.add('allSheets')
      // Their rounds end at the last house.
      for(const [i,a] of ops.every('curfew').entries()) ops.send(a,[[-24-i*2,46],[-26-i*2,96]],1.5,{side:0,calm:false,guided:true,curious:null,notice:0})
    }
  },
  // Father has been mending one fence since noon.
  mend:{
    enter(ops){Object.assign(ops.facts,{mend:0,struck:0,missed:0})},
    resume(ops){
      const {facts,game}=ops
      put(ops,'father',-2.62,16,-right)
      ops.beat0=null
      if(facts.mend<2) return
      const [a,b]=arrive(game,[point(-.4,40),point(.7,41)],{min:18})
      put(ops,'guard',a.x,a.d,Math.PI,{lantern:true,hidden:false})
      put(ops,'taesik',b.x,b.d,Math.PI,{hidden:false})
      facts.mend=1
    },
    update(ops,dt){
      const {facts,game,p,clock}=ops,{father,guard,taesik}=game.tags
      if(facts.mend<3) look(ops,'father',fencePost,dt)
      if(!facts.mend){
        ops.aim(toolbox,'Toolbox','See what Father is doing out here','')
        if(near(ops,father,5.5)) ops.once('late',[
          D('늦었다.','You’re late.'),
          J('민재네 농기구 고치느라요.','We were fixing Min-jae’s tools.'),
          D('연장통 여기 있는데.','The toolbox is right here.'),
          D('… 저고리에 든 거, 거기 넣어라.','…Put what’s in your jacket in it.')
        ])
        if(!ops.said('late') || speaking(ops,'Jun-seo')) return false
        if(!ops.offer('box',toolbox,'Put the handbills in the toolbox',{time:.8,height:.4,reach:2,hands:'papers'})) return false
        facts.mend=1
        game.emit('wood',toolbox)
        ops.talk([D('이제 여기 좀 잡아라. 말뚝 여섯 개 박아야 돼.','Now hold this for me. We’ve got six stakes to put in.')],true)
        ops.save()
      }
      if(facts.mend===1){
        facts.mend=2
        const [a,b]=arrive(game,[point(-.4,40),point(.7,41)],{min:18})
        put(ops,'guard',a.x,a.d,Math.PI,{lantern:true,hidden:false})
        put(ops,'taesik',b.x,b.d,Math.PI,{hidden:false})
        send(ops,'guard',[[-.4,30],[-1,18.6]],1.5,{hidden:false})
        send(ops,'taesik',[[.8,30],[.5,17.7]],1.5,{hidden:false})
      }
      // Father strikes, then the player. Two hammers, one stake.
      const at=stakeRow[Math.min(5,Math.floor(facts.struck/2))]
      ops.aim(at,'Stake','Drive in the stakes with Father',facts.mend<3?'Strike after Father does':'')
      const beat=ops.beat0??=clock+1.4,age=clock-beat
      if(facts.mend<3 && facts.struck<12 && near(ops,at,3.2)){
        if(age>0 && ops.rung!==beat){
          ops.rung=beat
          game.emit('wood',at)
        }
        if(age>.28 && age<1.02 && ops.offer('hit'+facts.struck+'-'+facts.missed,at,'Strike',{reach:3.2,front:.2,height:.8})){
          facts.struck++
          facts.missed=0
          ops.strike=clock
          game.emit('wood',at)
          ops.beat0=clock+.62
          if(facts.struck===5) ops.chat('steady',[D('급할 거 없다. 하나씩.','No hurry. One at a time.')])
        }else if(age>1.3){
          facts.missed++
          ops.beat0=clock+.3
        }
      }
      const here=!guard.path?.length && facts.mend===2
      if(!here) return facts.mend>2 && !game.queue.length
      for(const name of ['guard','taesik']) look(ops,name,at,dt)
      if(ops.once('hammer')) ops.talk([
        F('夜中に何をしている。','What are you doing at this hour?'),
        T('밤중에 뭐 하시냐고 합니다.','He’s asking what you’re doing at this hour.'),
        D('보면 모르냐. 울타리 고친다.','What does it look like? Mending my fence.'),
        T('… 낮에 하시지 그러셨어요.','…You could do it in the daytime, sir.'),
        D('낮에는 자꾸 누가 재러 와서.','In the daytime somebody keeps coming to measure it.'),
        T('… 말뚝에 번호가 있네요.','…These stakes have numbers on them.'),
        D('세다가 까먹을까 봐.','So I don’t lose count.')
      ],true)
      if(speaking(ops,'Officer','Tae-sik','Dae-hyun') || facts.struck<6 && ops.elapsed('stare',dt)<16) return false
      facts.mend=3
      ops.talk(facts.struck<6?[
        F('その箱を開けろ。','Open that box.'),
        T('… 釘だけです。','…Only nails, sir.'),
        F('… 行くぞ。','…Move along.'),
        D('태식아. 밤길 조심해라.','Tae-sik. Mind how you go in the dark.')
      ]:[
        T('垣根の修理です。几帳面な人で。','He’s fixing his fence, sir. He’s a careful man.'),
        F('… 行くぞ。','…Move along.'),
        D('태식아. 밥은 먹고 다니냐.','Tae-sik. Are they feeding you?'),
        T('… 네.','…Yes, sir.')
      ],true)
      return false
    },
    leave(ops){
      send(ops,'guard',[[.4,8],[1.1,-24]],1.6)
      send(ops,'taesik',[[1.2,8],[1.9,-24]],1.6)
    }
  },
  supper:{
    from:[.25,-1.2,-.5,-.2],hour:'night',
    resume(ops){
      family(ops)
      for(const a of ops.every('curfew')) Object.assign(a,{hidden:true,hp:0,down:1,calm:false})
    },
    enter(ops){
      ops.facts.lamp=2
      ops.talk([
        S('손부터 씻어. 웬 먹이야?','Wash your hands. Where’s that ink from?'),
        J('은지 글씨 봐 주다가요.','I was helping Eun-ji with her letters.'),
        E('나 먹 안 쓰는데. 분필 쓰는데.','I don’t use ink. I use chalk.'),
        S('… 밥 식는다.','…Your rice is getting cold.')
      ])
    },
    update(ops,dt){
      const {facts,game}=ops
      if(!facts.ate){
        ops.aim(table,'Supper',undefined,'')
        if(!ops.offer('eat',table,'Eat supper',{height:.6})) return false
        facts.ate=1
        game.emit('ceramic',table)
        ops.talk([
          E('망치 소리 때문에 숙제를 못 했어.','All that hammering. I couldn’t do my homework.'),
          J('숙제는 네가 내는 거잖아.','You’re the one who gives the homework.'),
          J('어머니는요?','What about you, Mother?'),
          S('난 벌써 먹었지.','I’ve already eaten.'),
          E('또!','Again!'),
          E('설거지는 오빠.','Jun-seo’s doing the dishes.'),
          J('나라 찾으면 한댔지.','I said when we get the country back.'),
          E('그럼 연습해야지.','Then you’d better practice.')
        ],true)
        ops.save()
      }
      if(!facts.washed){
        ops.aim(basin,'Dishes','Wash a bowl','')
        if(game.helpTime>.45) ops.chat('grain',[E('거기 밥풀. … 거기도.','There’s rice stuck there. …And there.')])
        if(!ops.offer('wash',basin,'Wash the bowl',{time:2.2,height:.5,hands:'aid'})) return false
        facts.washed=1
        game.emit('ceramic',basin)
        ops.talk([
          S('놔둬. 나머지는 내가 할게.','Leave it. I’ll do the rest.'),
          E('한 개! 적어 놔야지.','One! I’m writing that down.'),
          E('깨우는 거 안 잊었지?','You didn’t forget about waking me?'),
          J('안 잊었어.','I didn’t forget.'),
          E('해 뜨기 전이야. 뜬 다음 말고.','Before the sun’s up. Not after.')
        ],true)
        send(ops,'sister',[[1.5,2.3],[1.05,3]],1.6,{seated:false})
        ops.save()
      }
      ops.aim(null,'','Say good night','')
      if(distance(ops.who('sister'),point(1.05,3))<.5) facts.tally=1
      look(ops,'sister',ops.p,dt)
      return !game.queue.length
    }
  },
  // Sun-hee has known since the ink. She sits down and folds.
  fold:{
    from:[2.1,1.15,1,-.42],hour:'night',
    enter(ops){Object.assign(ops.facts,{folded:0,lamp:3,tally:1})},
    resume(ops){
      family(ops,{abed:true})
      if(ops.facts.folded>1) put(ops,'mother',3.05,2.62,Math.PI,{seated:true})
    },
    update(ops,dt){
      const {facts}=ops,n=facts.folded,{mother}=ops.game.tags
      ops.aim(desk,'Handbills',undefined,n?n+' of 6 bundles':'')
      if(n && !mother.path?.length){
        mother.seated=n>2
        look(ops,'mother',desk,dt)
      }
      if(!ops.offer('fold'+n,desk,'Fold',{time:n>2?.7:1,reach:1.9,height:.5,hands:'papers'})) return false
      facts.folded++
      ops.game.emit('paper',desk)
      // She was never asleep.
      if(n===0){
        put(ops,'mother',-1.5,-.4,.8)
        send(ops,'mother',[[.6,.2],[1.5,2.55],[3.05,2.62]],1.1)
      }
      ops.talk([
        [],
        [S('눈 버린다.','You’ll ruin your eyes.')],
        [S('귀퉁이를 이렇게 눌러야 안 펴져.','Press the corner like this or it opens up.')],
        [J('이거 뭔지 아세요?','Do you know what these are?'),S('종이지.','Paper.')],
        [S('내일 장에 가니?','Are you going to market tomorrow?'),J('… 네.','…Yes.'),
          S('주먹밥 싸 놓을게. 두 개.','I’ll leave rice balls by the door. Two.'),J('저 혼자 가는데요.','It’s just me going.'),
          S('민재도 먹어야지.','Min-jae has to eat too.')],
        [S('은지가 깨워 달라더라.','Eun-ji asked me to wake her.'),J('저한테도 그랬어요.','She asked me too.'),
          S('… 난 내일 늦잠을 잘 것 같구나.','…I think I’ll oversleep tomorrow.')]
      ][n])
      ops.save()
      return facts.folded>5
    }
  },
  // He promised. The player has to be the one who doesn't knock.
  threshold:{
    from:[-1.4,.1,1.9,-.1],hour:'dawn',solemn:true,
    enter(ops){Object.assign(ops.facts,{lamp:0,door:0})},
    resume(ops){family(ops,{abed:true})},
    update(ops){
      const {facts,game,p}=ops
      const door=point(bedroom.x,bedroom.d)
      if(facts.door===0){
        ops.aim(door,'Eun-ji’s door','Wake Eun-ji','')
        if(near(ops,door,2)) ops.chat('dream',[E('… 덕은… 디귿 하나…','…“Deok”… one D…')])
        // His hand goes up. Nothing knocks.
        if(ops.offer('knock',door,'Knock',{time:1.9,reach:1.7,height:1.3,hands:'answer'})){
          facts.door=1
          game.emit('breath')
          ops.save()
        }
        return false
      }
      if(game.deeds.has('eunjiSheet') && !game.deeds.has('sheetLeft') &&
        ops.offer('leave',door,'Leave her the page',{time:.8,reach:1.5,height:.4,hands:'papers'})){
        game.deeds.add('sheetLeft')
        game.emit('paper',door)
        ops.save()
      }
      if(facts.door===1){
        ops.aim(shoes,'Shoes','Go before it gets light','')
        if(!ops.offer('shoes',shoes,'Put on your shoes',{height:.3,reach:1.8})) return false
        facts.door=2
        game.emit('chalk')
        ops.talk([J('… 깨워 주면 준다더니.','…You said only if I woke you.')])
        ops.save()
      }
      if(facts.door===2){
        ops.aim(parcel,'Rice balls','Go before it gets light','')
        if(!ops.offer('parcel',parcel,'Take the rice balls',{height:.3,reach:1.8})) return false
        facts.door=3
        game.emit('paper',parcel)
        ops.talk([S('… 해 지기 전에 와.','…Be home before dark.')])
        ops.save()
      }
      ops.aim(point(0,9),'Road','Go before it gets light','')
      return p.d>6.4
    }
  }
}

export const village={
  version:1,beats,
  voices:{
    Class:'pupil0',Schoolmaster:'master','Dol-i':'dol','Sun-deok':'sundeok','Mak-dong':'makdong',
    Surveyor:'surveyor','Tae-sik':'taesik',Grandmother:'granny','Old man':'oldman',
    'Min-jae’s mother':'minmother',Printer:'printer','Ok-bun':'okbun',
    Officer:ops=>ops.who(ops.game.past('gate')?'guard':'post'),
    'Cloth seller':'cloth','Rice seller':'rice'
  },
  lines:{
    fence:()=>[
      J('왜 꼭 제 쪽이에요?','Why toward me?'),
      D('그래야 푸는 것도 네 손이지.','So yours is the hand that can undo it.'),
      E('저도 할 줄 알아요. 세 번 감으면 더 세요!','I can do it too. Three times is stronger!'),
      D('세 번 감으면 아무도 못 푼다. 너도.','Three times and nobody gets it open. You either.')
    ],
    class:()=>[
      Su('… 이게 나야?','…Is this me?'),
      E('응. 그게 너야.','Yes. That’s you.'),
      E('분필 다 썼다. 내일은 새 거로 해요!','That’s the last of the chalk. We’ll have more tomorrow!'),
      J('돈은 누가 내는데?','Who’s paying for that?'),
      E('오빠.','You are.')
    ],
    // After the lesson at the stall.
    lesson:(ops,step)=>[
      Mi('겨우 두 글자야? 이걸 평생 무서워했네.','Two letters? I’ve been afraid of that my whole life?'),
      E('분필은 반으로 쪼개면 두 개잖아. 하나는 오빠 거.','Break it in half and there are two. One’s yours.'),
      step.lines.at(-1)
    ],
    papers(ops,step){
      ops.game.queue.splice(1)
      const [father,name]=step.lines
      return [
        K('서울에선 벌써 읽었대. 독립 선언서. 몇천 명이 모여서.','They’ve read it out in Seoul. The declaration of independence. Thousands of people.'),
        K('내일이 장날이잖아. 여기서도 읽자.','Tomorrow’s market day. Let’s read it here.'),
        father,
        K('나 어젯밤에 세 번 토했어. 그래도 갈 거야.','I threw up three times last night. I’m still going.'),
        name,
        E('둘이 뭐 숨겨?','What are you two hiding?'),
        K('네 생일 선물.','Your birthday present.'),
        E('내 생일 가을인데?','My birthday’s in the fall.')
      ]
    },
    // Whoever carried them, she can read.
    gate:({facts},step)=>[
      facts.given?E('여기. 읽어 봤어.','Here. I read it.'):E('그거 빨래 아니지.','That wasn’t laundry.'),
      ...step.lines,
      E('안 깨우면 분필 반쪽 안 줘.','If you don’t wake me, you don’t get your half of the chalk.')
    ],
    mend:()=>[
      D('다 박았다. 들어가자.','That’s all of them. Let’s go in.'),
      J('아버지, 저…','Father, I…'),
      D('밥 식는다.','Your supper’s getting cold.')
    ],
    supper:()=>[D('불 끄자.','Lamp out.')]
  },
  things(ops){
    ops.put('screen','gate',bedroom.x,-1.525,{w:.08,l:2.65,look:'paper',state:'open'})
    ops.put('screenSide','gate',2.81,-.2,{w:2.38,l:.08,look:'paper',state:'open'})
  },
  cast(ops){
    const add=(name,role,x,d,yaw,props)=>ops.cast(name,role,x,d,{yaw,guided:true,watch:false,fixed:true,...props})
    add('master','man',25.2,20,-right,{seed:77})
    add('pupil0','child',22.32,18.3,right,{seated:true})
    add('pupil1','child',22.32,21.7,right,{seated:true})
    add('pupil2','child',23.82,18.3,right,{seated:true})
    add('dol','child',25.9,26.7,Math.PI,{seated:true,seed:12})
    add('sundeok','child',27.2,26.3,Math.PI,{seated:true,seed:23,small:true})
    add('makdong','child',28.3,25.8,-2.6,{seated:true,seed:31,small:true})
    add('surveyor','official',1.1,47.2,Math.PI)
    add('taesik','official',.1,47.9,2.6,{seed:121,activity:'read'})
    add('granny','woman',1.55,30.2,.8,{seed:118})
    add('oldman','man',1.4,32.3,1.9,{seed:141})
    add('minmother','woman',2.6,74.6,Math.PI,{seed:205})
    add('printer','man',-25.2,77.7,1.2,{seed:93})
    add('okbun','woman',-23.7,76.1,-.4,{seed:52,activity:'daughter'})
  },
  // A lantern shows whoever it falls on. Everything else is a shape.
  sight:15,
  light(ops,p,a){
    if(ops.facts.hour!=='night') return 1
    return a?.lantern && distance(a,p)<7 && Math.cos(bearing(a,p)-a.yaw)>.5?1:.2
  },
  always(ops){
    const {game}=ops,{tags}=game
    if(game.past('gate')) game.follow=false
    if(game.past('tread')) gone(ops,'surveyor')
    if(game.past('press')) gone(ops,'minmother')
    if(game.handoff && game.handoff!==ops.given){
      ops.given=game.handoff
      const Cl=line('Cloth seller'),R=line('Rice seller')
      ops.talk(game.handoff.person===tags.cloth?[
        Cl('난 글 몰라. 뭐라고 써 있어?','I can’t read. What’s it say?'),
        J('내일 장에서 누가 읽을 거예요.','Somebody’s going to read it out tomorrow.'),
        Cl('그럼 옷감 일찍 걷어야겠네.','Then I’ll pack up early.')
      ]:[
        R('이거 갖고 있다 걸리면 어떻게 돼?','What happens if they catch me with this?'),
        J('… 모르겠어요.','…I don’t know.'),
        R('모른다는 장사꾼은 네가 처음이다. 줘 봐.','First salesman who ever admitted it. Give it here.')
      ])
    }
  }
}
