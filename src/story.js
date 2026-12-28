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
    stakes:'You are Han Jun-seo, a farmer’s son. Japan rules Korea and wants to build a road through your family’s field. You and your little sister Eun-ji are pulling out the surveyors’ stakes.',
    context:'Japan annexed Korea in 1910. The colonial government placed restrictions on assembly, speech and the press.',
    start:[39.75,41.4,1.2,-.24],
    intro:['Eun-ji|마지막 하나! 빨리!|Last one! Hurry!','Eun-ji|이것만 뽑으면 우리 밭에 길 못 내!|Once it’s out, they can’t build a road through our field!'],
    steps:[
      live('Pull up the last stake','stakes'),
      live('Hide the stakes in the fence','fence'),
      live('See what Min-jae wants','letter'),
      live('Print the declaration','press'),
      live('Hide everything before they look in','hush'),
      live('Get the handbills home in the dark','home'),
      live('Talk to Father at the fence','mend'),
      live('Eat supper with your family','supper'),
      live('Wake Eun-ji','threshold')
    ]
  },
  {
    name:'만세',part:'Chapter I',date:'March 1919  ·  Market day',
    stakes:'It is market day. You and your friends are going to hand out the declaration of independence, and your teacher will read it aloud at the well. The police are watching.',
    context:'On March 1, declarations of independence and demonstrations began a movement that spread across Korea. Colonial police and troops violently suppressed gatherings.',
    start:[0,-27,0,0],
    intro:[],
    steps:[
      live('Paint the four corners of the flag','flag'),
      live('Hand out the declaration','market'),
      live('Hide Min-jae from his mother','mother'),
      live('Give the children your rice and send them home','share'),
      live('See what Tae-sik is writing','notebook'),
      live('Read the declaration aloud','read'),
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
    stakes:'You were arrested at the march, and so was your friend Min-jae. The police want the names of everyone who marched with you.',
    context:'Independence activists were imprisoned and tortured in institutions including Seodaemun Prison. This detention house and escape are fictional.',
    start:[-3.2,-.5,1.35,-.02],
    intro:[
      'Prisoner|이보게, 젊은이. 오늘이 며칠인가?|You there, young man. What day is it?',
      'Jun-seo|장날에 잡혀 왔어요.|They arrested me on market day.',
      'Prisoner|여기 있는 사람 다 장날에 잡혔네.|Everyone in here was arrested on a market day.',
      'Prisoner|다들 만세 부르다 왔지.|We all marched, and we all shouted for independence.'
    ],
    steps:[
      live('Find out how long you have been here','night'),
      live('Find out where Min-jae is','wall'),
      live('Take the rice down to Min-jae','bucket'),
      live('Go with the guard to be questioned','interpret'),
      live('Answer when you hear “Kan Shunzui”','register'),
      live('Tell Min-jae you’re getting out','bowls'),
      live('Get Min-jae out before the fire comes','alarm',[
        'Guard|火事だ！ 応援を呼べ！|Fire! Get help!',
        'Min-jae|문이 안 열려. 그냥 가!|The door won’t open. Just go!',
        'Jun-seo|열쇠 가져올게. 기다려!|I’ll get the keys. Wait for me!'
      ]),
      go('Search the fallen guard for the keys',sidearm.x,sidearm.d,['Jun-seo|여긴 없어. 간수 방에 있댔지.|Not on him. The porter said the guardroom.'],'arm'),
      live('Get past the guards to the guardroom','sweep'),
      go('Take the packet with Min-jae’s name on it',packetHook.x,packetHook.d,[
        'Jun-seo|민재 물건이야. 민재한테 갖다줘야지.|These are Min-jae’s things. I’ll take them to him.'
      ],'door'),
      live('Get the keys to Min-jae’s cell','cells'),
      live('Get everyone out of the prison','yard'),
      live('Get to the trees','over')
    ]
  },
  {
    name:'Ashes',part:'Chapter III',date:'Spring 1919  ·  Home',
    stakes:'You escaped from prison. Min-jae did not. After three weeks of hiding and walking, you are almost home to your mother and Eun-ji. Soldiers are burning the villages that marched.',
    context:'In April 1919 Japanese troops killed residents at Jeam-ri and burned buildings. Jun-seo’s village is fictional.',
    start:[0,61,Math.PI,-.04],intro:[],
    // Built and spoken in src/ashes.js.
    steps:[
      live('Go home to your family','doorstep'),
      live('Go home to your family','shop'),
      live('Tell the children Eun-ji isn’t coming','notice'),
      live('Tell the children Eun-ji isn’t coming','schoolyard'),
      live('Go home','untie'),
      live('Go home','home'),
      live('Bury what they left behind','burial'),
      live('Don’t answer when they call your name','called')
    ]
  },
  {
    name:'독립군',part:'Chapter V',date:'Winter 1919  ·  Manchuria',
    stakes:'You are in Manchuria, with nobody left and nowhere to go. A carter called Man-su is taking you to a small company of independence fighters in the hills, and you want to join them.',
    context:'Korean villages across the border fed, clothed and hid the independence armies. Fighters trained there under difficult conditions. This company and these villages are fictional.',
    start:[111,32,-1.57,-.1],
    intro:[],
    steps:[
      live('Keep Man-su’s cart out of the holes','cart'),
      live('Talk to Seong-ho, who leads the company','roster'),
      live('Make supper for everybody at the fire','supper'),
      live('Learn to shoot with Man-su','range'),
      live('Find Nam-il. Follow his footprints','tracks'),
      live('Get the old man away from the soldiers','lure'),
      live('Hide every sign of the company','hide'),
      live('Get Nam-il out of the straw','ankle'),
      live('Watch the road for soldiers','watch'),
      live('Watch the road for soldiers','packet'),
      live('See who is out there with a light','light'),
      live('Light the fire again','parting'),
      live('Hold the soldiers off','stand'),
      live('Help Ok-bun print the notices','press'),
      live('See what Man-su is bringing','hens'),
      live('Hear what Seong-ho wants to do','school'),
      live('Eat with Gap-su’s family','dinner'),
      live('Hang the village gate back on its hinge','knot'),
      live('Warn each house before the soldiers reach it','register'),
      live('Get the cart away without a sound','lane'),
      live('Keep the soldiers off the cart','flight'),
      live('Make breakfast for everybody','dawn')
    ]
  },
  {
    name:'The Mountains Remember',part:'Chapter VIII',date:'October 1920  ·  Manchuria',
    stakes:'The Japanese army is burning every village that fed the independence fighters. Spring Hollow is on the list again, and this time the soldiers are coming in their thousands. Get its people over the mountains first.',
    context:'Korean independence forces won battles at Bongodong in June and Cheongsanri in October 1920. Japanese troops then burned villages they accused of feeding them. Spring Hollow, its people and this withdrawal are fictional composites.',
    scenes,
    start:[0,1,0,0],intro:['Seong-ho|왜놈들이 우리한테 밥 준 마을마다 불을 놓고 있다.|The soldiers are burning every village that fed us.','Seong-ho|다음은 샘골이다. 백 포수를 따라가라. 이 산에서 사냥하는 사람이다.|Spring Hollow is next. Follow Baek. He hunts these hills.'],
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
    stakes:'Dong-wook is dead. The people of Spring Hollow are safe across the river. But the next village on the soldiers’ list is Willow Hollow, which fed the company all winter. Bring everyone who is still there to the river.',
    context:'During the Gando massacre Japanese forces killed Korean civilians and destroyed homes and schools in Manchuria.',
    start:[0,-27,0,0],
    intro:[],
    steps:[
      live('See who is still in the village','descend'),
      live('Find whoever is left at Man-su’s house','listen'),
      live('Get old Mrs Yun to leave her house','dishes'),
      live('Hide them under the grain store','boots'),
      live('Hear what Tae-sik has to say','notebook'),
      live('Get the children out of the school','school'),
      live('Take them to the river','late'),
      live('Get every family over the river','ford'),
      live('Hear how many got across','count'),
      live('Go back for Seong-ho and the girl','back'),
      live('Get her out from under the roof','roof'),
      live('Get her to the river','run'),
      live('Carry her to the fire','hearth'),
      live('Wake all the children','wake')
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
      live('Read the list aloud','list'),
      live('Tie the bandage','bind'),
      live('Make it look as if you’re still here','coats'),
      live('Wake Spring Hollow','hollow'),
      live('Find the boy’s mother','doors'),
      live('Carry the new mother out','carry'),
      live('Hide behind the field wall','grove'),
      live('Take them across the fields','lanterns'),
      live('Draw the soldiers off the bridge','bait'),
      live('Write down who came','dawn')
    ]
  },
  {
    name:'Next Time',part:'Epilogue',date:'August 1945  ·  Home',map:0,ground:'liberation',
    stakes:'Twenty-five years later. Japan has lost the war and Korea is free. You are going home, with what your friends asked you to carry.',
    context:'Korea was liberated on August 15, 1945. The village and everyone in it are fictional.',
    start:[.4,70,Math.PI,0],
    intro:[],
    steps:[
      live('Walk home','arrive'),
      live('Hang up Dong-wook’s shop sign, as you promised','sign'),
      live('See what Ok-bun, the printer’s daughter, has printed','print'),
      live('Bring Min-jae’s mother her salt','table'),
      live('Go and see Mi-ja at her shop','letter'),
      live('Go home to Father','asked'),
      live('Go home to Father','gate'),
      live('Do the dishes, as you promised Eun-ji','dishes'),
      live('Walk to school with Yeong-i','path'),
      live('Read the names in your book to the class','names'),
      live('Write Eun-ji’s name on the board','write')
    ]
  },
  {
    // Between Ashes and the winter with the company, on its own piece of ground.
    name:'The Ice',part:'Chapter IV',date:'Winter 1919  ·  The Tumen River',map:4,ground:'river',
    stakes:'Your mother and Eun-ji are dead, and your village is burned. You have walked north since spring to join the independence army, over the border. A ferryman called Nam-il takes people across the frozen river at night, past the soldiers, and you know his whistle.',
    context:'Koreans had been crossing the Tumen for decades, for land, for work and to get away. After March 1919 more of them went by night. Nam-il and the people on his rope are fictional.',
    start:[.8,-8.6,-.36,-.03],intro:[],
    // Built and spoken in src/river.js.
    steps:[
      live('Find the ferryman in the reeds','reeds'),
      live('Go with Nam-il','pay'),
      live('Tie everybody to one rope','rope'),
      live('Walk where Nam-il walks','cross'),
      live('Go on while the light is away','lamp'),
      live('Get Dol-i out of the water','fallen'),
      live('Find a safe way over the last stretch','sounding'),
      live('There’s a man in the river','lost'),
      live('Get Dol-i’s feet warm','bank'),
      live('Take the cart to the independence army','parting')
    ]
  },
  {
    // Between the night after the raid and the mountains. The only day the shop is open.
    name:'One Day Only',part:'Chapter VII',date:'June 1920  ·  A border market town',map:4,ground:'town',
    stakes:'In spring the soldiers found Spring Hollow empty, and burned it. Its people have gone home and rebuilt, and the soldiers will come again. The day comes by telegraph to the police post in this town. You will sell noodles under its window, and listen.',
    context:'In June 1920 Korean independence fighters beat a Japanese column at Bongodong. The army in Korea was already preparing to cross the Tumen in force. Japanese consular police had posts in the market towns of Gando, on Chinese soil. This town, its post and its noodles are fictional.',
    start:[.35,-38.2,0,-.06],intro:[],
    // Built and spoken in src/noodles.js.
    steps:[
      live('Get the noodle cart into town','cart'),
      live('Open the shop','sign'),
      live('Make the first bowl','first'),
      live('Feed the street and listen','rush'),
      live('Serve the man in the glasses','glasses'),
      live('Listen for the day on the telegraph','wire'),
      live('Carry ten bowls into the police post','tray'),
      live('Take the last bowl to the telegraph man','pencil'),
      live('Take the day to Ok-bun','out'),
      live('Lead the police away from Ok-bun','chase'),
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
    live('Hear why Man-su needs his ox','count'),
    live('Follow the ox’s hoofprints','tracks'),
    live('Follow the stream up to their camp','ditch'),
    live('Untie Man-su’s ox without waking anybody','lines'),
    live('Lead the ox out through the tents','lead'),
    live('Get your breath back','wake'),
    live('Hold on and ride home','ride'),
    live('Bring the ox home','home')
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
  farmKept:'The old man’s house still has its roof',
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
  corporalPulled:'He threw his rope to the corporal who had been shooting at him, and the patrol never saw any footprints',
  lastStone:'Sun-deok’s prettiest stone is in his pocket',
  stonesOwed:'He owes Sun-deok eight pretty stones',
  socksGiven:'Nam-il put his new socks on a boy with wet feet',
  billsDown:'Ok-bun’s handbills came down before the soldiers could ask who printed them',
  heldFire:'Nobody fired until the first soldier passed the white stone',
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
  oxHome:'They fetched Man-su’s ox back out of the soldiers’ camp',
  letterHeld:'Nam-il’s letter to his mother stayed dry in Jun-seo’s jacket',
  springHollow:'Spring Hollow was empty before the soldiers reached it',
  chilSeong:'Heo Chil-seong left his lamp and his field, and had two hens written down, not three',
  egg:'Chan’s hen laid an egg on the night of the lanterns',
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
  0:{meal:'stakes',walk:'stakes',tread:'fence',fields:'letter',jegi:'letter',class:'letter',notice:'letter',patrol:'letter',papers:'letter',merchants:'letter',checkpoint:'letter',gate:'press',salt:'home',fold:'threshold'},
  2:{listen:'night',knock:'bucket',answer:'bowls',breakout:'sweep'},
  3:{search:'doorstep',report:'shop',homeward:'untie',meal:'home',pouch:'home',bury:'burial'},
  7:{supper:'coats'}
}
const halfway={
  4:['roster','supper','lure','hide','ankle','packet','light','parting','stand','hens','register','lane','flight'],
  7:['grove'],
  11:['tracks','ditch','lines','lead','wake','ride','home']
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
