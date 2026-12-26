import {sidearm} from './world.js'

const go=(title,x,d,lines,event)=>({title,x,d,lines,event})
const approach=(...args)=>({...go(...args),approach:true})
const fight=(title,d,waves,lines,event)=>({title,d,waves,lines,event})
const roadDefense=(...args)=>({...fight(...args),columns:true})

// Jun-seo answers Eun-ji's question in the fields after the last lesson.
export const promise={
  father:'Jun-seo|아버지랑 대문부터 달아야지. 설거지도 내가 할게.|I’ll help Father hang the gate first. And I’ll do the dishes.',
  minjae:'Jun-seo|장날엔 민재네 가야지. 밥 먹고 설거지도 해 드리고.|On market days I’ll go to Min-jae’s. Stay for dinner and wash up for his mother.',
  home:'Jun-seo|은지야, 그때는 설거지 내가 할게.|Eun-ji, when that day comes, I’ll do the dishes.'
}
export const courier={
  father:{
    request:[
      'Jun-seo|제 아버지를 찾아 주십시오. 한대현입니다.|Please look for my father. Han Dae-hyun.',
      'Seong-ho|한대현. 잊지 않겠네.|Han Dae-hyun. I’ll remember.'
    ],
    reply:[
      'Seong-ho|준서야. 고향에서 기별이 왔다.|Jun-seo. There’s word from home.',
      'Seong-ho|네 아버지가 봄에 풀려나셨다더구나.|Your father was released this spring.',
      'Jun-seo|집엔 아무도 없는데…|But there’s no one left at home.',
      'Seong-ho|날마다 대문을 고치신대. 네가 길을 못 찾을까 봐.|He works on the gate every day. So you’ll know the house when you come back.'
    ]
  },
  minjae:{
    request:[
      'Jun-seo|민재 어머니한테 전해 주세요. 제가 민재를 봤다고요.|Tell Min-jae’s mother I saw him.',
      'Jun-seo|끝까지 아무도 팔지 않았다고요.|Tell her he never gave anyone up.'
    ],
    reply:[
      'Seong-ho|민재 어머니가 답을 보내셨다.|Min-jae’s mother sent a reply.',
      'Seong-ho|우리 애가 너한테 시장 얘기 하더냐고.|She asked if he told you about the market.',
      'Jun-seo|장에 간다고 했댔어요. 아직 기다리신대요?|He told her he was going to market. Is she still waiting?',
      'Seong-ho|장날마다 두 사람 몫을 차려 놓으신단다. 네 밥까지.|Every market day she sets two places. One of them is yours.'
    ]
  }
}
export const merchantNews={
  cloth:'Shopkeeper|포목점 아주머니가 은지의 석판을 주워 오셨어.|The cloth seller brought me Eun-ji’s slate.',
  rice:'Shopkeeper|쌀집 아저씨가 잿더미에서 이걸 찾았어.|The rice seller found this in the ashes.',
  both:'Shopkeeper|네가 종이를 건넨 그 두 사람이 이걸 찾아왔어.|The two you gave the papers to found this for me.'
}

// All dialogue is original fiction. A line contains speaker, original and translation.
export const chapters=[
  {
    name:'When the World Was Still Ours',part:'Prologue',date:'Early 1919  ·  Korea',
    context:'Japan annexed Korea in 1910. The colonial government placed restrictions on assembly, speech and the press.',
    start:[.53,-1.84,-.27,-.16],
    intro:['Sun-hee|준서야, 일어나. 밥 다 식겠다.|Jun-seo. Up you get. Breakfast is getting cold.'],
    steps:[
      go('Sit down for breakfast',-.85,1,[
        'Sun-hee|그릇 좀 이리 줘 봐. 누룽지 긁어 줄게.|Pass your bowl. I saved you the crust from the bottom.',
        'Jun-seo|어머니 건요?|What about yours, Mother?',
        'Sun-hee|난 벌써 먹었어.|I already ate.',
        'Eun-ji|거짓말. 아까 물만 드셨어.|She didn’t. She only had water.',
        'Jun-seo|그럼 반씩 먹어요.|Then we’ll have half each.'
      ],'meal'),
      go('Meet Eun-ji outside',1.35,5.4,[
        'Eun-ji|오빠, 나랑 장에 가자. 혼자 가면 또 길 잃어.|Come to the market with me. You’ll get lost again on your own.',
        'Jun-seo|누가 길을 잃었는데?|Who was it that got lost?',
        'Eun-ji|이 주머니에 분필 넣어도 돼?|Can I keep chalk in this pouch you gave me?',
        'Jun-seo|선생님이 되려면 분필 한 개로 되겠어?|Will one stick be enough when you’re a teacher?',
        'Eun-ji|반으로 쪼개면 두 개잖아.|Break it in half. Then I have two.'
      ],'walk'),
      go('Help Father tie up the fence',-2.68,16,[
        'Dae-hyun|여기 좀 잡아라. 그래, 거기.|Hold that end for me. There.',
        'Dae-hyun|면사무소에서 또 땅을 재러 온단다.|The district office is sending men to measure our land again.',
        'Jun-seo|작년에도 쟀잖아요.|They measured it last year.',
        'Dae-hyun|네가 물려받을 때도 우리 땅이면 좋겠다.|I’d like it to still be ours when I leave it to you.'
      ],'fence'),
      approach('Walk the fields with Eun-ji',1.1,25,[
        'Eun-ji|오빠, 우리나라가 다시 우리 것이 되면 뭐 할 거야?|Brother, what will you do when our country belongs to us again?',
        'Jun-seo|그때도 너랑 밥 먹고 살겠지.|I suppose I’ll still be eating meals with you.',
        'Eun-ji|그럼 그때는 오빠가 설거지해.|Then you can wash the dishes.'
      ]),
      go('Get chalk at the red awning',2.32,36,[
        'Shopkeeper|값은 됐다. 네가 내 이름 쓰는 법이나 가르쳐 줘.|Keep your coin. Teach me to write my name instead.',
        'Jun-seo|오늘은 저랑 같이 써 보세요. 내일부턴 은지가 선생님이에요.|Write it with me today. Tomorrow Eun-ji takes over.',
        'Shopkeeper|쉿. 순사가 온다.|Quiet. The police are coming.'
      ],'patrol'),
      go('Meet Min-jae at the blue awning',-1.94,42,[
        'Min-jae|서울에서 독립 선언서를 읽을 거래. 여기서도 사람들이 모일 거야.|They’re going to read a declaration of independence in Seoul. People here are gathering too.',
        'Jun-seo|아버지가 아시면 난리 나.|Father would have a fit.',
        'Min-jae|나도 혼자 가긴 겁나서 그래.|It’s just that I’m scared to go alone.',
        'Min-jae|필요하면 내 이름 대. 박민재. 석 자면 돼.|If they ask who brought you, give them my name. Park Min-jae. Three syllables.'
      ],'papers'),
      go('Carry the declaration through the gate',0,61,[
        'Eun-ji|오빠, 내일 아침엔 깨워 줘. 늦으면 안 돼.|Wake me up early tomorrow. I can’t be late.',
        'Jun-seo|알았어, 한 선생님.|Yes, Teacher Han.'
      ],'gate')
    ]
  },
  {
    name:'만세',part:'Chapter I',date:'March 1919  ·  Korea',
    context:'On March 1, declarations of independence and demonstrations began a movement that spread across Korea. Colonial police and troops violently suppressed gatherings.',
    start:[0,2,0,0],
    intro:['Min-jae|내 소매 잡아. 사람 많다.|Hold my sleeve. Look how many came.'],
    steps:[
      go('Find Min-jae in the procession',-.86,12,[
        'Min-jae|어머니한테는 시장에 간다고 했어. 넌 뭐라고 했어?|I told Mother I was going to market. What did you say?',
        'Jun-seo|나도 장에 간다고 했지.|Same as you. To market.',
        'Crowd|대한 독립 만세!|Long live Korean independence!'
      ],'chant'),
      go('Join the gathering',0,24,[
        'Crowd|대한 독립 만세! 만세!|Long live Korean independence! Manse!',
        'Officer|解散しろ！ 道を空けろ！|Disperse! Clear the road!',
        'Min-jae|준서야, 엎드려!|Jun-seo, get down!'
      ],'crackdown'),
      go('Reach the wounded printer',-1.3,29,[
        'Printer|내 딸이 저쪽에… 파란 저고리…|My daughter went that way. Blue jacket…',
        'Jun-seo|여기 누르고 계세요. 제가 찾아볼게요.|Keep your hand here. I’ll look for her.'
      ],'aid'),
      go('Find the woman in blue at the red awning',2.02,38,[
        'Woman|아버지는요? 같이 왔는데…|Where’s my father? We came together.',
        'Jun-seo|다치셨어요. 저 앞에 제 친구가 있어요. 같이 도움을 청해요.|He’s hurt. My friend’s up ahead. Let’s get him to help.'
      ],'escort'),
      go('Lead her to Min-jae beyond the crowd',-.52,51,[
        'Min-jae|준서야! 이쪽이야!|Jun-seo! Over here!',
        'Officer|動くな！|Don’t move!',
        'Jun-seo|민재야!|Min-jae!'
      ],'arrest')
    ]
  },
  {
    name:'The Prison',part:'Chapter II',date:'Spring 1919  ·  A colonial detention house',
    context:'Independence activists were imprisoned and tortured in institutions including Seodaemun Prison. This detention house and escape are fictional.',
    start:[0,0,-.16,.02],
    intro:['Prisoner|오늘이 며칠인지 아시오?|Do you know what day it is?','Jun-seo|아뇨. 밤인 줄 알았어요.|No. I thought it was night.'],
    steps:[
      go('Listen through the bars',-2.3,5,[
        'Printer|활자를 골랐어요. 인쇄소에서. 그게 내 일이니까.|I set the type. At the print shop. It was my job.',
        'Printer|누가 시켰느냐고 자꾸 물어요. 손을 이렇게 만들어 놓고.|They keep asking who put me up to it. Look what they did to my hands.'
      ]),
      go('Speak with the schoolmaster',2.32,10,[
        'Schoolmaster|고문이 끝나면 돌아와서 이름을 외워요.|When they bring us back from torture, we recite our names.',
        'Schoolmaster|옆방에 있던 두 사람은 어제 처형됐어요.|The two men next door were executed yesterday.',
        'Jun-seo|혹시 박민재라는 이름도 들으셨어요?|Did you hear the name Park Min-jae?',
        'Schoolmaster|박민재라고 했소? 저 끝에 있소.|Park Min-jae, you said? Down there at the end.'
      ],'knock'),
      go('Follow the knocking to Min-jae’s cell',-2.06,15,[
        'Jun-seo|민재야, 나야.|Min-jae. It’s me.',
        'Min-jae|어머니한텐 장에 간다고 했어. 아직 기다리시겠지?|I told Mother I was going to market. Do you think she’s still waiting?',
        'Jun-seo|기다리시지. 우리 같이 돌아가자.|Of course she is. Let’s go home together.',
        'Min-jae|준서야, 나 너무 무서워.|Jun-seo, I’m so scared.',
        'Min-jae|너까지 데려가는 게 아니었는데.|I wish I’d never taken you there.',
        'Min-jae|내가 시켰다고 해. 약속해.|Tell them I made you come. Promise me.',
        'Jun-seo|내가 간 거야. 내가.|I went. That was my choice.'
      ],'answer'),
      go('Investigate the noise',1.3,19,[
        'Guard|火事だ！ 応援を呼べ！|Fire! Get help!',
        'Min-jae|문이 안 열려. 그냥 가!|The door’s jammed. Go!'
      ],'alarm'),
      go('Take the fallen guard’s sidearm',sidearm.x,sidearm.d,['Jun-seo|열쇠가 없어…|There’s no key…'],'arm'),
      fight('Survive the corridor',30,[2,2],['Jun-seo|민재야? 대답 좀 해 봐.|Min-jae? Say something.']),
      go('Take the packet at the exit',0,35.75,[
        'Jun-seo|박민재… 왜 네 이름이 여기 있어?|Park Min-jae… What’s your name doing here?',
        'Jun-seo|집에 가야 해. 식구들이 기다려.|I have to get home. They’re waiting for me.'
      ],'door')
    ]
  },
  {
    name:'Ashes',part:'Chapter III',date:'Spring 1919  ·  Home',
    context:'In April 1919 Japanese troops killed residents at Jeam-ri and burned buildings. Jun-seo’s village is fictional.',
    start:[0,61,Math.PI,-.04],intro:[],
    steps:[
      go('Return to the market',-2,42,['Jun-seo|아주머니? 저 준서예요.|Auntie? It’s Jun-seo.']),
      go('Ask the shopkeeper about your family',2.02,36,[
        'Jun-seo|아버지는요? 어머니랑 은지는요?|Where’s Father? And Mother and Eun-ji?',
        'Shopkeeper|네 아버진 다른 분들하고 끌려가셨어.|They took your father with the others.',
        'Shopkeeper|불이 났을 때 네 어머니가 은지를 찾으러 들어가셨어.|When the fire started your mother went back for Eun-ji.',
        'Jun-seo|그래서요?|And then?',
        'Shopkeeper|둘 다 못 나왔어.|Neither of them came out.',
        'Shopkeeper|그 애가 내 이름을 써 줬어. 여기 봐.|She did teach me my name. Here.',
        'Shopkeeper|한 번 쓰고 나니 손이 잊질 않아.|I wrote it once. My hand remembers.'
      ],'report'),
      approach('Follow the broken fence home',-2.6,16,['Jun-seo|어제 묶은 것 같은데.|Feels like we tied it yesterday.']),
      go('Look at the unfinished meal',-.72,.98,[],'meal'),
      go('Pick up the red pouch',1.8,2.25,[],'pouch'),
      go('Bury their belongings by the field',2.75,22,[],'bury')
    ]
  },
  {
    name:'독립군',part:'Chapter IV',date:'Late 1919  ·  Manchuria',
    context:'Korean communities across the border supported independence armies in Manchuria. Fighters trained and organized there under difficult conditions.',
    start:[.7,0,-.22,0],
    intro:['Seong-ho|한준서. 스무 살. 농사 말고 또 뭘 할 줄 아나?|Han Jun-seo. Twenty. What do you do besides farming?',
      'Jun-seo|밥은 할 줄 압니다.|I can cook rice.','Dong-wook|합격이네.|You’re in.'],
    steps:[
      go('Report to Choi Seong-ho at the fire',-1.27,3,[
        'Seong-ho|저 웃는 녀석이 이동욱이다. 늘 저래.|The grinning one is Lee Dong-wook. He’s always like that.',
        'Dong-wook|안 웃으면 이가 부딪히거든.|If I stop smiling my teeth start chattering.',
        'Seong-ho|우리 정찰대가 아직 안 왔다. 같이 가자.|Our patrol hasn’t come back. Come with us.'
      ],'join'),
      approach('Meet the returning scout',1,9,[
        'Scout|마을에 군인들이 들어왔어요.|Soldiers have entered the village.'
      ],'scouted'),
      fight('Hold the camp road',22,[5,6,7],['Dong-wook|내 손 좀 봐. 아직 떨려.|Look at my hands. Still shaking.']),
      go('Meet Seong-ho at the farmhouse',-4.4,19,[
        'Seong-ho|여기 살던 선생이 자네 얘길 하더군. 감옥에서 봤다고.|The schoolmaster who lived here knew you. From prison.',
        'Jun-seo|민재도 봤답니까?|Did he see Min-jae?',
        'Seong-ho|그래. 자네가 가져온 그 봉투, 아직도 안 열어 봤나?|He did. That packet you brought with you… still haven’t opened it?',
        'Jun-seo|제 이름이 적혀 있을까 봐요.|I was afraid I’d find my name inside.',
        'Seong-ho|여기 보게. 박민재, 박민재… 두 장 다 제 이름만 썼어.|Look here. Park Min-jae, Park Min-jae… Two pages, and all he wrote was his own name.',
        'Jun-seo|석 자면 된다더니.|He said three syllables would do.'
      ],'statement'),
      fight('Drive back the reinforcements',34,[6,8],['Seong-ho|잠깐 쉬었다 가지.|We’ll stop a while.'],'intercept'),
      go('Share supper at the fire',-1.81,38,[
        'Dong-wook|독립하면 국숫집 차릴 거야. 다시는 총 안 들어.|When we’re free I’ll open a noodle shop. Never carry a rifle again.',
        'Jun-seo|국수 만들 줄 알아?|Do you know how to make noodles?',
        'Dong-wook|네가 하잖아. 난 돈 세고.|That’s your job. I count the money.',
        'Jun-seo|하하, 그럼 벌써 망했네.|Ha… We’re out of business already.',
        'Seong-ho|처음 보네. 자네 웃는 거.|First time I’ve seen you laugh.',
        'Seong-ho|새벽에 고향으로 사람이 간다. 한 집만 들를 수 있대.|A courier leaves for home at dawn. He can only stop at one house.',
        'Seong-ho|어디로 보낼까?|Where shall I send him?'
      ],'rest'),
      approach('Follow the ridge to the settlement',1.76,48,['Dong-wook|길 끝에 또 있어!|More at the end of the road!']),
      fight('Protect the settlement',62,[6,7,7],['Seong-ho|마을 사람들부터 찾아.|Find the villagers first.'],'warning'),
      go('Return to the company',0,71,['Dong-wook|내일 아침은 네 차례야.|Your turn to make breakfast tomorrow.'])
    ]
  },
  {
    name:'The Mountains Remember',part:'Chapter V',date:'1920  ·  Manchuria',
    context:'Korean independence forces won battles at Bongodong in June and Cheongsanri in October 1920. The following encounters are fictional composites.',
    start:[0,1,0,0],intro:['Dong-wook|올해 첫비 맞던 날 생각나?|Remember the first rain this year?','Jun-seo|네 신발이 떠내려갔지.|Your shoes floated away.'],
    steps:[
      go('Reach the forward company',-.6,6,['Seong-ho|다들 왔나? 동욱아!|Is everyone here? Dong-wook!'],'dispatch'),
      fight('Keep the pass open',21,[6,7,8],['Dong-wook|저쪽에서 손 흔든다! 우리 사람들이야.|They’re waving at us! They’re ours.']),
      approach('Cross the valley floor',1.16,25,['Fighter|산 너머에도 있어요!|There are more over the hill!']),
      fight('Break through the valley',41,[7,7,8,7],[],'blast'),
      go('Reach the wounded company',-1,44,['Fighter|의무병 좀 불러 줘요.|Please find the medic.']),
      fight('Defend the wounded',60,[6,7,7],['Seong-ho|뒤쪽에도 왔다! 물러나!|They’re behind us too! Fall back!'],'relief'),
      approach('Fall back to the trees',-.2,32,['Dong-wook|준서야, 나 여기 있어!|Jun-seo, I’m here!']),
      fight('Survive the counterattack',16,[7,8,8],['Fighter|물러간다! 해냈어!|They’re leaving! We did it!'],'loss'),
      go('Stay with Dong-wook',1.44,35,[
        'Dong-wook|춥다. 내 웃옷 좀…|I’m cold. My jacket…',
        'Jun-seo|여기 있어. 여기.|It’s here. Here.',
        'Dong-wook|누가 우릴… 기억이나 할까?|Will anyone… remember us?',
        'Jun-seo|응. 누군가는 꼭 기억할 거야.|Yes. Someone will.',
        'Jun-seo|동욱아.|Dong-wook.'
      ],'goodbye'),
      go('Walk through the valley',.14,62,[])
    ]
  },
  {
    name:'The Forgotten',part:'Final chapter',date:'Late 1920  ·  Gando',
    context:'During the Gando massacre Japanese forces killed Korean civilians and destroyed homes and schools in Manchuria.',
    start:[0,0,0,0],
    intro:['Survivor|여기가 우리 집이었어요.|This was our house.'],
    steps:[
      go('Reach the mother on the road',0,5,[
        'Mother|순아야, 엄마 손 꼭 잡아.|Sun-a. Hold on to my hand.',
        'Commander|そこをどけ。|Step aside.',
        'Mother|제발요. 두 살이에요. 우리 딸은 이제 겨우 두 살이에요.|Please. She’s two. My little girl is only two.',
        'Mother|…|…',
        'Mother|순아야. 엄마 여기 있어. 엄마 여기…|Sun-a. Mama’s here. Mama’s right…',
        'Seong-ho|저 지휘관이 아이를 쐈어. 엄마가 보는 앞에서.|That commander shot her little girl. Right in front of her.',
        'Mother|제발 혼자 두지 마세요.|Please don’t leave her alone.'
      ],'road'),
      go('Bring the survivors to shelter',-1.65,10,[
        'Survivor|아직 못 나온 사람들이 있어요.|There are still people inside.',
        'Survivor|사흘째 애들이 아무것도 못 먹었어요.|The children haven’t eaten for three days.',
        'Seong-ho|저기 불빛 보이시죠? 저쪽으로 가세요.|See the light down there? Go towards it.'
      ],'defend'),
      roadDefense('Protect the families on the road',28,[6,7,6],[]),
      go('Search the ruined houses',-4.62,19,['Jun-seo|거기 누구 없어요?|Anyone there?']),
      fight('Keep the road open',39,[7,8],['Seong-ho|저 집에 몇 명 남았다. 내가 가겠네.|There are a few left in that house. I’ll go.'],'depart'),
      go('Help the injured man through the smoke',1.6,44.1,['Jun-seo|제 손 잡으세요.|Take my hand.'],'rescue'),
      roadDefense('Hold until the last family escapes',71,[6,7,7,7],['Jun-seo|최 선생님!|Mr Choi!'],'sacrifice'),
      go('Look for Seong-ho',4.56,49,[
        'Survivor|날 업고 나오셨어요. 그러곤 다시 들어가셨어요.|He carried me out. Then he went back in.',
        'Survivor|지붕이 무너졌어요.|The roof came down.'
      ],'aftermath'),
      go('Sit beside the fire',-1,70,[
        'Child|아저씨, 우리나라도 언젠가 독립해요?|Mister, will Korea ever be free?',
        'Jun-seo|언제일진 나도 몰라.|I don’t know when.',
        'Jun-seo|내 동생이 선생님이 되고 싶어 했어.|My little sister wanted to be a teacher.',
        'Jun-seo|분필이 반 토막 남았네. 네 이름부터 써 볼까?|Half a stick of chalk left. Shall we start with your name?',
        'Child|미나예요. 제 이름은 미나예요.|Mi-na. My name’s Mi-na.'
      ],'remember')
    ]
  }
]
