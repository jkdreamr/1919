import cries from './cries.json' with {type:'json'}

// What people shout for each kind of call in squads.js. Every line belongs to
// one voice, so two riflemen beside each other never share a throat and the
// recordings stay in the ordinary voice map.
export const barks={
  'Dong-wook':{
    grenade:['Dong-wook|수류탄! 피해!|Grenade! Get away!'],
    ours:['Dong-wook|던지지 마! 우리 편 있어!|Don’t throw! Those are ours!'],
    gunUp:['Dong-wook|기관총이야! 엎드려!|Machine gun! Get down!'],
    gunOut:['Dong-wook|기관총 멎었다! 지금이야!|The gun’s stopped! Now!'],
    wounded:['Dong-wook|야… 나 맞았어. 진짜로.|Hey… I’m hit. For real.','Dong-wook|나… 여기 있어. 여기…|I’m… over here. Here…'], // voice: weak
    clear:['Dong-wook|조용해졌다. 다들 살아 있어?|It’s gone quiet. Everybody alive?'],
    contact:['Dong-wook|저기 있다!|There they are!','Dong-wook|앞에 놈들이다!|Soldiers, dead ahead!'],
    cover:['Dong-wook|내가 엄호할게, 가!|I’ve got you. Go!'],
    reload:['Dong-wook|잠깐만, 장전 중!|Hold on, loading!','Dong-wook|총알 넣는다! 봐 줘!|Loading! Watch my side!'],
    down:['Dong-wook|안 돼! 한 명 쓰러졌어!|No! One of ours is down!'],
    lost:['Dong-wook|어디 갔지?|Where’d he go?'],
    ack:['Dong-wook|알았어!|Got it!','Dong-wook|맡겨 둬!|Leave it to me!'],
    cannot:['Dong-wook|지금은 못 가!|I can’t move right now!'],
    noshot:['Dong-wook|안 보여! 각이 안 나와!|No clear shot!'],
    empty:['Dong-wook|총알 없어! 잠깐만!|I’m empty! Hang on!'],
    pinned:['Dong-wook|고개도 못 들겠어!|They’ve got me pinned!'],
    aid:['Dong-wook|버텨! 내가 갈게!|Hang on! I’m coming!']
  },
  'Seong-ho':{
    grenade:['Seong-ho|수류탄이다! 엎드려라!|Grenade! Down!'],
    ours:['Seong-ho|안 된다! 저기 우리 사람이 있다!|No! We have people there!'],
    gunUp:['Seong-ho|기관총이다! 탄을 갈 때 움직여라!|Machine gun! Move while they reload it!'],
    gunOut:['Seong-ho|기관총이 멎었다. 가자!|The gun’s silent. Come on!'],
    wounded:['Seong-ho|괜찮다. …먼저 가라.|I’m all right. …Go on ahead.'], // voice: weak
    clear:['Seong-ho|물러갔다. 총알부터 세어라.|They’ve pulled back. Count your rounds.'],
    contact:['Seong-ho|적이다. 엎드려!|Enemy. Get down!'],
    cover:['Seong-ho|내가 막는다. 움직여!|I’ll hold them. Move!'],
    reload:['Seong-ho|장전한다!|Loading!'],
    down:['Seong-ho|한 사람 맞았다! 멈추지 마라!|One of us is hit! Don’t stop!'],
    lost:['Seong-ho|놓쳤다. 눈 떼지 마라.|Lost him. Keep your eyes open.'],
    ack:['Seong-ho|그러지!|Very well!'],
    cannot:['Seong-ho|지금은 안 된다!|Not now!'],
    noshot:['Seong-ho|여기선 안 보인다!|No clear shot from here!'],
    empty:['Seong-ho|비었다! 잠깐 버텨라!|I’m empty! Hold a moment!'],
    pinned:['Seong-ho|놈들이 날 붙들고 있다!|They’ve got me pinned!'],
    aid:['Seong-ho|사람부터 데려와!|Get him out first!']
  },
  'Man-su':{
    grenade:['Man-su|수류탄이야! 뛰어!|Grenade! Run!'],
    ours:['Man-su|던지면 안 돼! 사람 있어!|You can’t throw there! There’s people!'],
    gunUp:['Man-su|저거 기관총이야! 머리 숙여!|That’s a machine gun! Keep your head down!'],
    gunOut:['Man-su|기관총이 멎었어! 어서!|The gun’s quit! Hurry!'],
    wounded:['Man-su|다리가… 다리가 안 움직여.|My leg… it won’t move.'], // voice: weak
    clear:['Man-su|갔나? …갔네.|Gone? …They’re gone.'],
    contact:['Man-su|저 앞에 있어!|Up there, in front!'],
    cover:['Man-su|내가 볼게, 뛰어!|I’m watching. Run!'],
    reload:['Man-su|탄 끼운다!|Putting rounds in!'],
    down:['Man-su|사람이 쓰러졌어!|Someone’s down!'],
    lost:['Man-su|안 보여. 어디로 샜어?|Can’t see him. Where’d he slip off to?'],
    ack:['Man-su|그래, 간다!|Right, I’m going!'],
    cannot:['Man-su|여기서 못 움직여!|I’m stuck here!'],
    noshot:['Man-su|가려서 안 보여!|Something’s in the way!'],
    empty:['Man-su|내 총은 비었어!|Mine’s empty!'],
    pinned:['Man-su|꼼짝도 못 하겠다니까!|I can’t budge, I tell you!'],
    aid:['Man-su|기다려, 내가 업을게!|Wait, I’ll carry you!']
  },
  'Nam-il':{
    grenade:['Nam-il|수류탄! 저기 떨어졌어!|Grenade! It’s right there!'],
    ours:['Nam-il|던지지 마! 저쪽은 우리야!|Don’t throw! That’s us over there!'],
    gunUp:['Nam-il|기관총! 기관총이에요!|Machine gun! It’s a machine gun!'],
    gunOut:['Nam-il|안 쏴! 기관총이 멈췄어!|It’s not firing! The gun stopped!'],
    wounded:['Nam-il|아… 아파. 누구 없어?|Ah… it hurts. Anybody there?'], // voice: weak
    clear:['Nam-il|다 도망갔다. 내 얼굴 봤나 봐.|They ran for it. Must’ve seen my face.'],
    contact:['Nam-il|보인다! 저쪽!|I see them! That way!'],
    cover:['Nam-il|엄호한다, 가!|Covering you, go!'],
    reload:['Nam-il|나 장전해!|I’m loading!'],
    down:['Nam-il|한 명 맞았어!|One of us got hit!'],
    lost:['Nam-il|사라졌어. 조심해.|He’s gone. Careful.'],
    ack:['Nam-il|좋아, 간다!|All right, moving!'],
    cannot:['Nam-il|길이 막혔어!|My way’s blocked!'],
    noshot:['Nam-il|여기선 못 맞혀!|No shot from here!'],
    empty:['Nam-il|다 쐈어! 좀 기다려!|I’m out! Give me a second!'],
    pinned:['Nam-il|나만 쏘고 있잖아!|They’re all shooting at me!'],
    aid:['Nam-il|움직이지 마, 내가 간다!|Stay still, I’m coming!']
  },
  Rifleman:{
    grenade:['Rifleman|수류탄! 비켜!|Grenade! Out of the way!'],
    ours:['Rifleman|던지지 마! 아군이다!|Don’t throw! Those are our men!'],
    gunUp:['Rifleman|기관총이다! 숙여!|Machine gun! Heads down!'],
    gunOut:['Rifleman|기관총 잡았다!|Got the machine gun!'],
    wounded:['Rifleman|어머니…|Mother…','Rifleman|아파… 아파…|It hurts… it hurts…'], // voice: weak
    clear:['Rifleman|이쪽은 끝났습니다.|All done on this side.'],
    contact:['Rifleman|일본군이다!|Japanese soldiers!','Rifleman|적이다!|Enemy!'],
    cover:['Rifleman|엄호할게!|I’ll cover you!'],
    reload:['Rifleman|장전!|Loading!','Rifleman|총알 바꾼다!|Changing clips!'],
    down:['Rifleman|한 명 당했다!|Man down!'],
    lost:['Rifleman|안 보인다!|Can’t see them!'],
    ack:['Rifleman|예, 갑니다!|Yes, going!'],
    cannot:['Rifleman|못 갑니다! 막혔어요!|I can’t! It’s blocked!'],
    noshot:['Rifleman|조준이 안 됩니다!|No clear shot!'],
    empty:['Rifleman|총 비었습니다!|I’m empty!'],
    pinned:['Rifleman|묶였습니다! 못 나가요!|I’m pinned! Can’t get out!'],
    aid:['Rifleman|부상자다! 도와줘!|He’s wounded! Give me a hand!']
  },
  Hunter:{
    grenade:['Hunter|수류탄이다! 물러서!|Grenade! Get back!'],
    ours:['Hunter|거긴 우리 쪽이야! 던지지 마!|That’s our side! Don’t throw!'],
    gunUp:['Hunter|기관총이 있다! 옆으로 돌아야 해!|They’ve a machine gun! We have to go round it!'],
    gunOut:['Hunter|기관총이 조용해졌다!|The gun’s gone quiet!'],
    wounded:['Hunter|물… 물 좀 주게.|Water… give me some water.'], // voice: weak
    clear:['Hunter|짐승도 이제 돌아오겠구먼.|Even the deer will come back now.'],
    contact:['Hunter|저기, 움직인다!|There, something’s moving!','Hunter|놈들이 온다!|Here they come!'],
    cover:['Hunter|내 총만 믿어라!|Trust my rifle!'],
    reload:['Hunter|한 발 넣고!|One in the chamber!'],
    down:['Hunter|저 사람 맞았네!|He’s been hit!'],
    lost:['Hunter|숨었구먼.|Gone to ground.'],
    ack:['Hunter|알겠네!|Understood!'],
    cannot:['Hunter|여기선 못 나가!|There’s no way out from here!'],
    noshot:['Hunter|여기선 안 걸리네!|Can’t get a line on him!'],
    empty:['Hunter|한 발도 없네!|Not a round left!'],
    pinned:['Hunter|고개를 못 들겠구먼!|Can’t get my head up!'],
    aid:['Hunter|이보게, 정신 차려!|Hey there, stay with me!']
  },
  Volunteer:{
    grenade:['Volunteer|수류탄! 다들 엎드려!|Grenade! Everybody down!'],
    ours:['Volunteer|잠깐! 거기 우리 사람 있어요!|Wait! Our people are there!'],
    gunUp:['Volunteer|기관총이에요! 고개 들지 마요!|It’s a machine gun! Don’t look up!'],
    gunOut:['Volunteer|기관총이 멎었어요! 뛰어요!|The gun’s stopped! Run!'],
    wounded:['Volunteer|엄마… 엄마…|Mama… Mama…','Volunteer|아파요… 저 여기 있어요…|It hurts… I’m over here…'], // voice: weak
    clear:['Volunteer|끝난 거예요? 진짜로?|Is it over? Really?'],
    contact:['Volunteer|앞에, 앞에 있어요!|In front, they’re in front!'],
    cover:['Volunteer|제가 쏠게요, 가세요!|I’ll shoot. You go!'],
    reload:['Volunteer|총알, 총알 넣어요!|Bullets, I’m loading!'],
    down:['Volunteer|형님이 맞았어요!|He’s hit! One of ours is hit!'],
    lost:['Volunteer|어디 있죠? 안 보여요!|Where are they? I can’t see!'],
    ack:['Volunteer|네, 갈게요!|Yes, I’m going!'],
    cannot:['Volunteer|못 가겠어요!|I can’t get there!'],
    noshot:['Volunteer|안 보여요! 못 쏴요!|I can’t see him! I can’t shoot!'],
    empty:['Volunteer|총알이 없어요!|I haven’t any bullets!'],
    pinned:['Volunteer|무서워서 못 나가겠어요!|I can’t go out there! I can’t!'],
    aid:['Volunteer|피가 나요! 누가 좀!|He’s bleeding! Somebody!']
  },
  Soldier:{
    grenade:['Soldier|手榴弾だ！ 伏せろ！|Grenade! Get down!'],
    throw:['Soldier|手榴弾、投げるぞ！|Throwing a grenade!'],
    charge:['Soldier|突撃！|Charge!'],
    light:['Soldier|あそこ、灯りが見える。|There’s a light over there.'],
    fooled:['Soldier|誰もいない… 騙されたか。|Nobody here… Did they trick us?'],
    where:['Soldier|どこに隠れた？|Where’d he hide?'],
    wounded:['Soldier|お母さん…|Mother…','Soldier|痛い… 痛い…|It hurts… it hurts…','Soldier|水… 水を…|Water… some water…'], // voice: weak
    contact:['Soldier|いたぞ！|There he is!','Soldier|前に敵！|Enemy in front!','Soldier|向こうだ！ 撃て！|Over there! Fire!'],
    // For people who run and have nothing in their hands.
    chase:['Soldier|いたぞ！|There he is!','Soldier|止まれ！ 逃げるな！|Stop! Don’t run!'],
    cover:['Soldier|撃つぞ、行け！|I’ll cover you, go!'],
    reload:['Soldier|弾を込める！|Loading!'],
    down:['Soldier|一人やられた！|One man down!'],
    lost:['Soldier|どこへ行った？|Where did he go?','Soldier|消えたぞ。 気をつけろ。|He’s gone. Watch yourselves.'],
    heard:['Soldier|何か聞こえたぞ。|I heard something.'],
    flankLeft:['Soldier|横から回れ！|Go round the side!'],
    flankRight:['Soldier|後ろへ回り込め！|Get round behind them!'],
    push:['Soldier|前へ！ 前へ！|Forward! Forward!'],
    fallback:['Soldier|だめだ、下がれ！|It’s no good, get back!'],
    aid:['Soldier|しっかりしろ！|Stay with me!'],
    clear:['Soldier|誰もいない。|Nobody here.']
  },
  Conscript:{
    grenade:['Conscript|手榴弾！ 逃げろ！|Grenade! Run!'],
    throw:['Conscript|手榴弾、いくぞ！|Grenade, here it goes!'],
    charge:['Conscript|突っ込むぞ！|I’m going in!'],
    light:['Conscript|あっちに灯りが！|A light, over there!'],
    fooled:['Conscript|人じゃない… 空っぽだ。|That’s not a man… it’s empty.'],
    where:['Conscript|どこだ… どこにいる？|Where… where are you?'],
    wounded:['Conscript|母さん… 母さん…|Mama… Mama…','Conscript|死にたくない…|I don’t want to die…','Conscript|帰りたい… 家に…|I want to go home…'], // voice: weak
    contact:['Conscript|あそこだ！|Over there!','Conscript|て、敵です！|E-enemy, sir!','Conscript|いました！ あそこ！|Found them! There!'],
    chase:['Conscript|あそこだ！|Over there!','Conscript|待て！ 待てってば！|Stop! I said stop!'],
    cover:['Conscript|援護します！|Covering!'],
    reload:['Conscript|弾、弾をくれ！|Rounds, give me rounds!'],
    down:['Conscript|撃たれた！ 誰か！|He’s been shot! Someone!'],
    lost:['Conscript|見えません！|I can’t see him!','Conscript|ど、どこですか？|Wh-where is he?'],
    heard:['Conscript|今の、何の音だ？|What was that noise?'],
    flankLeft:['Conscript|こっちから回ります！|Going round this way!'],
    flankRight:['Conscript|裏へ回ります！|Going round the back!'],
    push:['Conscript|行くぞ！|Let’s go!'],
    fallback:['Conscript|逃げろ！|Run!'],
    aid:['Conscript|しっかりして！ 今、行く！|Hang on! I’m coming!'],
    clear:['Conscript|異常ありません。|All clear.']
  },
  Sergeant:{
    grenade:['Sergeant|手榴弾！ 散れ！|Grenade! Scatter!'],
    throw:['Sergeant|出てこないなら、これだ！|Won’t come out? Then take this!'],
    charge:['Sergeant|銃剣だ！ 続け！|Bayonets! With me!'],
    light:['Sergeant|灯りだ。見てこい。|A light. Go and look.'],
    fooled:['Sergeant|囮だ！ 周りを見ろ！|It’s a decoy! Look around you!'],
    where:['Sergeant|まだ近くにいる。探せ。|He’s still close. Find him.'],
    wounded:['Sergeant|まだだ… まだ…|Not yet… not yet…'], // voice: weak
    contact:['Sergeant|敵襲！ 撃て！|We’re under attack! Fire!'],
    chase:['Sergeant|捕まえろ！ 逃がすな！|Catch them! Don’t let them get away!'],
    cover:['Sergeant|撃ち続けろ！|Keep firing!'],
    reload:['Sergeant|装填！ 急げ！|Load! Hurry!'],
    down:['Sergeant|止まるな！ 進め！|Don’t stop! Advance!'],
    lost:['Sergeant|見失うな！ 探せ！|Don’t lose him! Search!'],
    heard:['Sergeant|静かに。誰かいる。|Quiet. Someone’s there.'],
    flankLeft:['Sergeant|二人、横へ回れ！|You two, round the side!'],
    flankRight:['Sergeant|背後を取れ！|Take them from behind!'],
    push:['Sergeant|突っ込め！|Charge!'],
    fallback:['Sergeant|撤退！ 全員下がれ！|Retreat! Everyone back!'],
    clear:['Sergeant|持ち場に戻れ。|Back to your posts.']
  }
}

// Nobody else has anything to shout, but they can be hurt too.
const others={
  'Deok-jae':['Deok-jae|매형… 나 여기 있어…|Man-su… I’m over here…','Deok-jae|추워… 왜 이렇게 춥지…|Cold… why’s it so cold…'], // voice: weak
  Woman:['Woman|여보… 여보…|Darling… darling…'] // voice: weak
}
// People in the street, about the man with the rifle.
export const remarks={
  Woman:{
    bump:['Woman|아이고, 조심 좀 하세요!|Oh! Do be careful!'],
    gun:['Woman|그 총 좀… 저리 치워요!|That gun… point it somewhere else!'],
    shot:['Woman|방금 그거… 총소리 아니에요?|Was that… was that a gun?']
  },
  Villager:{
    bump:['Villager|앞 좀 보고 다니시오!|Look where you’re walking!'],
    gun:['Villager|쏘지 마시오! 난 아무것도 없소!|Don’t shoot! I haven’t got anything!'],
    shot:['Villager|또 어디서 쏘는구먼.|They’re shooting somewhere again.']
  },
  Child:{
    bump:['Child|아야!|Ow!'],
    gun:['Child|아저씨, 그거 진짜예요?|Mister, is that a real one?'],
    shot:['Child|저거 무슨 소리예요?|What’s that noise?']
  }
}
const passer=a=>['child','sister'].includes(a.role) || a.small?'Child':['woman','mother'].includes(a.role)?'Woman':['man','elder','farmer','villager'].includes(a.role)?'Villager':null
const stories={lee:'Dong-wook',mentor:'Seong-ho'}
const allies=['Rifleman','Hunter','Volunteer'],enemies=['Soldier','Conscript']

// The same person keeps the same voice for the whole fight.
export function voiceOf(a){
  const name=a.name??stories[a.role]
  if(barks[name]) return name
  if(a.side<0) return a.mind?.rank==='officer'?'Sergeant':enemies[(a.seed??0)%enemies.length]
  return allies[(a.seed??0)%allies.length]
}

export function barkLine(a,kind){
  return turn(a,remarks.Woman[kind]?remarks[passer(a)]?.[kind]:barks[voiceOf(a)][kind])
}
// Five throats under one uniform and as many under none. A cry has no words
// to tell men apart by, so there are more of them than there are speakers.
const doubles={Soldier:['Soldier','Private'],Conscript:['Conscript','Recruit'],Rifleman:['Rifleman','Fighter']}
export function throatOf(a){
  const name=a.name??stories[a.role]
  if(cries[name]) return name
  if(a.role==='child') return
  if(['woman','mother','sister'].includes(a.role)) return (a.seed??0)%2?'Girl':'Woman'
  const voice=voiceOf(a)
  return doubles[voice]?.[(a.seed??0)>>1&1]??voice
}
// What a hurt man says, if he says anything. Never the words of the last man
// who lay there, as long as there are others.
let before
export function lastWords(a){
  const said=others[throatOf(a)]??barks[a.role==='woman'?'':voiceOf(a)]?.wounded
  let line=turn(a,said)
  if(line && line===before) line=turn(a,said)
  return before=line
}
export {cries}

function turn(a,said){
  if(!said) return
  // Take turns with the wording, starting from a different one per person.
  a.barkTurn=(a.barkTurn??a.seed??0)+1
  return said[a.barkTurn%said.length]
}
