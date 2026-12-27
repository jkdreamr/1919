import {sidearm} from './world.js'
import {scenes} from './mountainLines.js'
import {packetHook} from './prisonYard.js'

const go=(title,x,d,lines,event)=>({title,x,d,lines,event})
const approach=(...args)=>({...go(...args),approach:true})
// Runs in src/operations.js. The step only names it and closes it.
const live=(title,event,lines=[])=>({title,event,lines,live:true})
const fight=(title,d,waves,lines,event)=>({title,d,waves,lines,event})
const roadDefense=(...args)=>({...fight(...args),columns:true})

// Called across the crowd if the player hangs back.
export const sleeveCall='Min-jae|내 소매 잡아. 사람 많다.|Hold my sleeve. Look how many came.'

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
      'Seong-ho|날마다 대문을 고치신대. 네가 길을 못 찾을까 봐.|He works on the gate every day. In case you can’t find your way home.'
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

// All dialogue is original fiction. A line contains speaker, original and translation.
export const chapters=[
  {
    name:'When the World Was Still Ours',part:'Prologue',date:'March 1919  ·  The day before market day',
    stakes:'Breakfast is getting cold. After that your father needs help with a fence, your sister wants chalk, and Min-jae says he has news.',
    context:'Japan annexed Korea in 1910. The colonial government placed restrictions on assembly, speech and the press.',
    start:[.53,-1.84,-.27,-.16],
    intro:['Sun-hee|준서야, 어서 와서 밥 먹어.|Jun-seo, come eat!'],
    steps:[
      go('Sit down for breakfast',-.85,1,[
        'Sun-hee|준서야, 누룽지 좀 먹어 봐.|Jun-seo, try some of the crisp rice.',
        'Jun-seo|어머니는요?|What about you, Mother?',
        'Sun-hee|난 벌써 먹었지.|I’ve already eaten.',
        'Eun-ji|아닌데? 엄마 아까 물밖에 안 마셨잖아.|No you haven’t! You only had water, Mama.',
        'Jun-seo|그럼 저랑 나눠 먹어요.|Then share mine, Mother.'
      ],'meal'),
      go('Meet Eun-ji outside',1.35,5.4,[
        'Eun-ji|아버지한테 먼저 가기!|Race you to Father!',
        'Jun-seo|야, 같이 가!|Hey, wait for me!',
        'Eun-ji|오빠, 나 오늘 분필 사 줘.|Will you buy me some chalk today?',
        'Jun-seo|우리 선생님, 하나면 돼?|One stick enough, Teacher Han?',
        'Eun-ji|응! 반으로 쪼개면 두 개잖아.|Yes! Break it in half and I’ve got two.'
      ],'walk'),
      {...live('Help Father tie up the fence','fence'),x:-2.68,d:16},
      live('Pull the stakes out of the barley','stakes'),
      live('Hide the holes before he gets here','tread'),
      approach('Walk Eun-ji to school',20.6,18.2,[
        'Eun-ji|오빠, 우리나라를 되찾으면 뭐 할 거야?|What will you do when we get our country back?',
        'Jun-seo|너랑 밥 먹어야지.|Have dinner with you.',
        'Eun-ji|그럼 설거지는 오빠가 해!|Then you’re doing the dishes!'
      ],'fields'),
      live('Join Eun-ji’s class','class'),
      live('See what Dol-i wants','jegi'),
      live('See what Grandmother wants','notice'),
      live('Get Eun-ji her chalk','letter'),
      go('Teach Mi-ja to write her name',2.32,36,[
        'Shopkeeper|돈은 됐어. 내 이름 쓰는 법이나 가르쳐 줘.|Keep your money. Teach me to write my name instead.',
        'Jun-seo|같이 써 봐요. 내일은 은지가 가르쳐 줄 거예요.|Let’s write it together. Tomorrow Eun-ji can teach you.',
        'Shopkeeper|쉿, 순사다.|Shh! A policeman.'
      ],'patrol'),
      go('Meet Min-jae at the blue awning',-1.94,42,[
        'Jun-seo|아버지가 아시면 난리 나.|If my father finds out, he’ll have a fit.',
        'Min-jae|필요하면 내 이름 대. 박민재. 석 자면 돼.|If the police want a name, give them mine. Park Min-jae. Three syllables will do.'
      ],'papers'),
      live('Give the merchants their copies','merchants'),
      live('Get the handbills past the gate','checkpoint'),
      go('Send Eun-ji home before dark',0,61,[
        'Eun-ji|오빠, 내일 꼭 깨워 줘. 나도 갈래.|Wake me tomorrow, please. I want to go too.',
        'Jun-seo|알았어, 한 선생님.|Yes, Teacher Han.'
      ],'gate'),
      live('See what Min-jae’s mother wants','salt'),
      live('Help print the declaration','press'),
      live('Keep the print shop dark','hush'),
      live('Get the handbills home in the dark','home'),
      live('See what Father is doing out here','mend'),
      live('Eat supper with your family','supper'),
      live('Fold the handbills','fold'),
      live('Wake Eun-ji','threshold')
    ]
  },
  {
    name:'만세',part:'Chapter I',date:'March 1919  ·  Market day',
    stakes:'Everyone you invited has come, and nobody has come to shop.',
    context:'On March 1, declarations of independence and demonstrations began a movement that spread across Korea. Colonial police and troops violently suppressed gatherings.',
    start:[0,-27,0,0],
    intro:[],
    steps:[
      live('Paint the four corners of the flag','flag'),
      live('Pass out the handbills','market'),
      live('Stand between Min-jae and his mother','mother'),
      live('Share your mother’s rice balls','share'),
      live('See what Tae-sik is writing','notebook'),
      live('Read it aloud','read'),
      go('Join Min-jae in the procession',-.86,12,[],'chant'),
      live('Carry the call up the street','street'),
      live('Get them out of the front row','standoff'),
      go('Call out with everyone',0,31,[
        'Crowd|대한 독립 만세! 만세!|Long live Korean independence! Manse!',
        'Officer|解散しろ！ 道を空けろ！|Disperse! Clear the road!',
        'Min-jae|준서야, 엎드려!|Jun-seo, get down!'
      ],'crackdown'),
      go('Bandage the wounded printer',-1.3,29,[
        'Printer|옥분이가… 저쪽에… 파란 저고리…|Ok-bun… she went that way… blue jacket…',
        'Jun-seo|여기 누르고 계세요. 제가 찾아볼게요.|Keep your hand here. I’ll look for her.',
        'Printer|활자 챙기라고 해. 그래야 여길 떠나.|Tell her to save the type. It’s the only way she’ll leave.',
        'Jun-seo|활자가 그렇게 중요해요?|Does the type matter that much?',
        'Printer|… 아니.|…No.'
      ],'aid'),
      live('Pull him out from under the cart','cart'),
      live('Stop Ok-bun before she reaches them','escort'),
      live('Get off the road','column'),
      live('Get Ok-bun to the print shop','wash'),
      live('Save what you can from the print shop','typecase'),
      live('Give Ok-bun time to get away','arrest'),
      live('Keep up with the rope','rope')
    ]
  },
  {
    name:'The Prison',part:'Chapter II',date:'Spring 1919  ·  A colonial detention house',
    stakes:'Somebody on the other side of the wall is knocking.',
    context:'Independence activists were imprisoned and tortured in institutions including Seodaemun Prison. This detention house and escape are fictional.',
    start:[-3.2,-.5,1.35,-.02],
    intro:[
      'Prisoner|이보게, 젊은이. 오늘이 며칠인가?|You there, young man. What day is it?',
      'Jun-seo|장날에 잡혀 왔어요.|They took me on market day.',
      'Prisoner|여기 있는 사람 다 장날에 잡혔네.|Everyone in here was taken on market day.',
      'Prisoner|그래서, 그게 언젠가?|So. When was that?'
    ],
    steps:[
      live('Work out how long you have been in here','night'),
      live('Answer whoever is behind the wall','wall'),
      live('Take the rice down to the last cell','bucket'),
      live('Go with the guard','interpret'),
      live('Answer when they call your name','register'),
      live('Wash up where Min-jae can hear you','bowls'),
      live('Get Min-jae’s door open','alarm',[
        'Guard|火事だ！ 応援を呼べ！|Fire! Get help!',
        'Min-jae|문이 안 열려. 그냥 가!|The door’s jammed. Go!'
      ]),
      go('Take the fallen guard’s sidearm',sidearm.x,sidearm.d,['Jun-seo|열쇠가 없어…|There’s no key…'],'arm'),
      live('Get past the guards','sweep',['Jun-seo|민재야? 대답 좀 해 봐.|Min-jae? Say something.']),
      go('Take the packet by the door',packetHook.x,packetHook.d,[
        'Jun-seo|박민재… 태식이 글씨야.|Park Min-jae… In Tae-sik’s writing.',
        'Jun-seo|풀칠까지 해 놨네.|He’s glued it shut.'
      ],'door'),
      live('Find a way out to the yard','cells'),
      live('Get over to the other side of the wall','yard'),
      live('Reach the trees','over')
    ]
  },
  {
    name:'Ashes',part:'Chapter III',date:'Spring 1919  ·  Home',
    stakes:'Soldiers are burning villages that joined the marches. Find your family.',
    context:'In April 1919 Japanese troops killed residents at Jeam-ri and burned buildings. Jun-seo’s village is fictional.',
    start:[0,61,Math.PI,-.04],intro:[],
    // Built and spoken in src/ashes.js.
    steps:[
      live('Go home to Eun-ji','doorstep'),
      live('Go home to Eun-ji','shop'),
      live('See why the children won’t go home','notice'),
      live('See why the children won’t go home','schoolyard'),
      live('Go home to Eun-ji','untie'),
      live('Go home to Eun-ji','home'),
      live('Put their things in the ground','burial'),
      live('Get out of the village','called')
    ]
  },
  {
    name:'독립군',part:'Chapter V',date:'Winter 1919  ·  Manchuria',
    stakes:'Nam-il brought you over the river. Now a carter called Man-su has room on his cart.',
    context:'Korean villages across the border fed, clothed and hid the independence armies. Fighters trained there under difficult conditions. This company and these villages are fictional.',
    start:[111,32,-1.57,-.1],
    intro:[],
    steps:[
      live('Stay awake on Man-su’s cart','cart'),
      live('See what the old soldier wants','roster'),
      live('Make supper for everybody at the fire','supper'),
      live('Learn the rifle on something that isn’t a man','range'),
      live('Find out why Nam-il hasn’t whistled','tracks'),
      live('Get the old man away from the soldiers','lure'),
      live('Make it look as if nobody came','hide'),
      live('Get Nam-il out of the straw','ankle'),
      live('Watch the far road and count','watch'),
      live('Keep the old soldier company','packet'),
      live('Find out who sat down in the snow','light'),
      live('Send word to one house','parting'),
      live('Help Ok-bun print the notices','press'),
      live('See what Man-su is bringing','hens'),
      live('Teach the first lesson','school'),
      live('Eat with Gap-su’s family','dinner'),
      live('Hang the village gate the way Father does','knot'),
      live('Get to the houses before the list does','register'),
      live('Walk with the cart','lane'),
      live('Keep them off the cart','flight'),
      live('It’s your turn to make breakfast','dawn')
    ]
  },
  {
    name:'The Mountains Remember',part:'Chapter VIII',date:'October 1920  ·  Manchuria',
    stakes:'Spring Hollow gave the company four padded coats and a jar of soy sauce. Somebody wrote that down, and Japanese soldiers are coming with the list.',
    context:'Korean independence forces won battles at Bongodong in June and Cheongsanri in October 1920. Japanese troops then burned villages they accused of feeding them. Spring Hollow, its people and this withdrawal are fictional composites.',
    scenes,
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
    ground:'settlement',
    name:'The Forgotten',part:'Final chapter',date:'Late 1920  ·  Gando',
    stakes:'Japanese troops hunting the independence army are burning Korean villages. Get the families out.',
    context:'During the Gando massacre Japanese forces killed Korean civilians and destroyed homes and schools in Manchuria.',
    start:[0,-27,0,0],
    intro:[],
    steps:[
      live('See who is still in the village','descend'),
      live('Find whoever is left at Man-su’s house','listen'),
      live('Get the Yuns out of the house','dishes'),
      live('Hide them under the grain store','boots'),
      live('Hear what Tae-sik wants','notebook'),
      live('Get them out of the school','school'),
      live('Take them to the river','late'),
      live('Get every family over the river','ford'),
      live('Count them again','count'),
      live('Go back for them','back'),
      live('Get her out from under the roof','roof'),
      live('Get her to the river','run'),
      live('Carry her to the fire','hearth')
    ]
  },
  // The night after the raid, on the same ground. It has no card of its own.
  {
    name:'The Stolen Orders',part:'Chapter VI',date:'Spring 1920  ·  Manchuria',map:4,ground:'hollow',
    stakes:'',
    context:'Villages in Manchuria fed, clothed and hid the independence armies. This company and these villages are fictional.',
    start:[1.5,.4,-.75,-.06],
    intro:[],
    steps:[
      live('See what the messenger was carrying','list'),
      live('Tie the bandage','bind'),
      live('Dish out what there is','supper'),
      live('Make the camp look lived in','coats'),
      live('Wake Spring Hollow','hollow'),
      live('Find his mother','doors'),
      live('Take down the rope','carry'),
      live('Get out of the light','grove'),
      live('Take them across the fields','lanterns'),
      live('Draw them off the bridge','bait'),
      live('Write down who came','dawn')
    ]
  },
  {
    name:'Next Time',part:'Epilogue',date:'August 1945  ·  Home',map:0,ground:'liberation',
    stakes:'',
    context:'Korea was liberated on August 15, 1945. The village and everyone in it are fictional.',
    start:[.4,70,Math.PI,0],
    intro:[],
    steps:[
      live('Walk home','arrive'),
      live('Hang up the sign','sign'),
      live('See what Ok-bun has printed','print'),
      live('Say hello to Min-jae’s mother','table'),
      live('Go and see Mi-ja’s sign','letter'),
      live('Go home','asked'),
      live('Go home','gate'),
      live('Do the dishes','dishes'),
      live('Walk Yeong-i to school','path'),
      live('Read them the names','names'),
      live('Write her name','write')
    ]
  },
  {
    // Between Ashes and the winter with the company, on its own piece of ground.
    name:'The Ice',part:'Chapter IV',date:'Winter 1919  ·  The Tumen River',map:4,ground:'river',
    stakes:'Mi-ja knows of somebody who takes people over the river. You’ll know him by his whistle. It’s a bad one.',
    context:'Koreans had been crossing the Tumen for decades, for land, for work and to get away. After March 1919 more of them went by night. Nam-il and the people on his rope are fictional.',
    start:[.8,-8.6,-.36,-.03],intro:[],
    // Built and spoken in src/river.js.
    steps:[
      live('Find the man who can’t whistle','reeds'),
      live('See if he’ll take you across','pay'),
      live('Get everybody on one rope','rope'),
      live('Put your feet where Nam-il puts his','cross'),
      live('Get closer to the far bank','lamp'),
      live('Get Dol-i out of the water','fallen'),
      live('Find a way Nam-il doesn’t know','sounding'),
      live('See to Dol-i’s feet','bank'),
      live('Go with the cart','parting')
    ]
  },
  {
    // Between the night after the raid and the mountains. The only day the shop is open.
    name:'One Day Only',part:'Chapter VII',date:'June 1920  ·  A border market town',map:4,ground:'town',
    stakes:'The stolen orders name the villages, but not the dates. The dates come by telegraph, to the police post in a market town. Dong-wook has a pot.',
    context:'In June 1920 Korean independence fighters beat a Japanese column at Bongodong. The army in Korea was already preparing to cross the Tumen in force. Japanese consular police had posts in the market towns of Jiandao, on Chinese soil. This town, its post and its noodles are fictional.',
    start:[.35,-38.2,0,-.06],intro:[],
    // Built and spoken in src/noodles.js.
    steps:[
      live('Take the cart into town','cart'),
      live('Open the shop','sign'),
      live('Make the first bowl','first'),
      live('Feed the street','rush'),
      live('Serve the man in the glasses','glasses'),
      live('Listen at the window','wire'),
      live('Carry ten bowls into the police post','tray'),
      live('Take the last bowl to the telegraph man','pencil'),
      live('Get out through the yard','out'),
      live('Count the money','hill')
    ]
  }
]

// The evening of the raid, between Chapter VI's fight and its night. Built and
// spoken in src/oxNight.js, on its own hillside.
chapters[11]={
  name:'Gone to Get the Ox',part:'Chapter VI',date:'Spring 1920  ·  Manchuria',map:4,ground:'bivouac',
  stakes:'The cart went over at the crossroads, and the soldiers led Man-su’s ox away.',
  context:'The company, the soldiers and the ox are fictional. An ox was often the most valuable thing a farming family owned.',
  start:[1.4,.6,-.25,-.06],intro:[],
  steps:[
    live('Help Seong-ho count','count'),
    live('Learn to lead an ox','school'),
    live('Find which way they led the ox','tracks'),
    live('Follow the stream up to their camp','ditch'),
    live('Get Man-su’s ox off the picket line','lines'),
    live('Lead the ox out through the tents','lead'),
    live('Get your breath back','wake'),
    live('Hold on','ride'),
    live('Come home','home')
  ]
}

// What Jun-seo did for people that a later chapter may speak of. Missions add
// the id to game.deeds, and main.js hands them on with the save.
export const deeds={
  prisonerFreed:'The old prisoner got out',
  printerFreed:'The printer got out',
  teacherFreed:'The schoolmaster got out and went north',
  studentFreed:'The student got out',
  boatmanFreed:'The boatman got out',
  porterFreed:'The porter got out',
  printerLeft:'The printer was left at the wall with half a message',
  // Chapter V
  praised:'Deok-jae was told he shoots well',
  elderHome:'The old man at the end of the lane got home',
  threeBowls:'The soldiers counted three bowls and left',
  namilWrote:'Nam-il learned to write “Mother”',
  metOkbun:'He went out to the light and found Ok-bun',
  toldOkbun:'He told Ok-bun he had seen her father',
  threeHens:'All three New Year hens were caught',
  chalkShared:'Bun-i has a quarter of Eun-ji’s chalk',
  grannyAte:'Old Mrs Yun’s bowl filled up by itself',
  yunsOut:'Gap-su’s family was out before the soldiers came',
  nameKept:'He went back down the road for a child and what she had dropped',
  riceKept:'At least half of Willow Hollow’s rice got over the hill',
  willowAll:'All four houses were empty when the list was read',
  // Later
  deadNames:'He gave the police his grandfather’s name, and his grandfather is dead',
  taesikHurt:'Tae-sik was struck for bringing back only one name',
  namesKept:'He knocked for the two brothers after they were gone',
  doorHung:'The old man’s door is back on its pins, with no house behind it',
  salt:'Min-jae’s mother gets her salt, on Min-jae’s account',
  lesson:'Eun-ji’s class learned the round letter',
  socks:'He is carrying Mi-ja’s padded socks for whoever has big feet',
  noticeTorn:'He tore down the notice with his own face on it',
  answered:'He said “here” when the police called his name over the ruins',
  doorGiven:'The old man’s door went under the ice, and Dol-i didn’t',
  dolHauled:'Dol-i came out of the river on the end of Father’s knot, and the old man kept his door',
  lastStone:'Sun-deok’s prettiest stone is in his pocket',
  stonesOwed:'He owes Sun-deok eight pretty stones',
  socksGiven:'Nam-il put his new socks on a boy with wet feet',
  billsDown:'Ok-bun’s handbills came down before the soldiers could ask who printed them',
  heldFire:'Nobody fired at the narrows',
  haeSuHome:'Jeong Hae-su walked out of the valley',
  chilBokHome:'Park Chil-bok crossed the bridge',
  legBound:'The last bandage went on Gi-tae’s leg',
  armBound:'The last bandage went on Sun-dal’s arm',
  farmBoyTied:'He tied up a boy who had asked him to, so nobody could say the boy had slept',
  farmBoyLeft:'A farm boy let the ox go and took the blame with his hands free',
  namilFetched:'Nam-il came down the hill sitting on an ox',
  caseFetched:'He took the orders back while a clerk went on writing right beside them',
  medicine:'The Japanese medic slept on a bag of beans, and Ok-bun has his tin',
  cleanAway:'They brought back the ox and nothing else',
  bootsTaken:'Dong-wook is wearing the boots of a boy who wrote home that he was warm',
  bootsBack:'Dong-wook gave a barefoot soldier his boots back, hole and all',
  letterSaid:'He told a frightened soldier, in the soldier’s own words, that it was warm here',
  thirdOx:'A sentry counted three oxen, and one of them was a friend',
  oxHome:'Seong-ho counted the ox home, number twenty-three',
  letterHeld:'Nam-il’s letter to his mother stayed dry in Jun-seo’s jacket',
  springHollow:'Spring Hollow was empty before the soldiers reached it',
  chilSeong:'Heo Chil-seong left his lamp and his field, and had two hens written down, not three',
  egg:'Dol’s hen laid an egg on the night of the lanterns',
  clock:'The newly-weds’ clock came over the river with them',
  // One day in June
  fedKids:'Jeom-sun and Bau had a bowl of noodles and paid with a stone',
  noOnion:'He left the onion out of Tae-sik’s bowl without being asked',
  dateLeft:'He put the telegram back without changing the date',
  dayGained:'One pencil stroke gave Spring Hollow one more day',
  tenDays:'He wrote ten days into a telegram, and somebody had to answer for it',
  taesikBlamed:'Tae-sik said he had copied the date wrong',
  takings:'Fourteen jeon, loose in Dong-wook’s trouser pocket',
}

export const stepOf=(index,event)=>chapters[index].steps.find(step=>step.event===event)

// Saves used to number the stages of the first four chapters. Those chapters
// have grown since, so a save now names its step. Read old numbers as the
// step that stood there, or the nearest one that replaced it.
const numbered=[
  ['meal','walk','fence','fields','patrol','papers','gate'],
  ['chant','crackdown','aid','escort','arrest'],
  ['listen','knock','answer','alarm','arm','breakout','door'],
  ['search','report','homeward','meal','pouch','bury']
]
// Scenes that have been replaced, and the one that now tells the same thing.
// By chapter: there is a meal in the first one as well as in the ruins.
const renamed={
  2:{listen:'night',knock:'bucket',answer:'bowls',breakout:'sweep'},
  3:{search:'doorstep',report:'shop',homeward:'untie',meal:'home',pouch:'home',bury:'burial'}
}
const halfway={
  4:['roster','range','lure','light','hens','register','lane','flight'],
  7:['grove'],
  11:['school','tracks','ditch','lines','lead','wake','ride','home']
}
export function stageOf(save,index=save?.index){
  const steps=chapters[index]?.steps
  if(!steps || !save) return 0
  // A chapter opened from its card is not an old save standing at number nought.
  if(save.fresh && !save.stage) return 0
  const event=save.step??(save.v?null:numbered[index]?.[save.stage])
  const find=name=>steps.findIndex(step=>step.event===name)
  const later=renamed[index]?.[event]
  const named=event?Math.max(find(event),later?find(later):-1):-1
  let stage=named>=0?named:steps[save.stage]?save.stage:-1
  // Halfway through something, with nothing left that says how it stood: that
  // evening is told again from where it began.
  if(!save.field) while(stage>0 && halfway[index]?.includes(steps[stage].event)) stage--
  return stage
}
