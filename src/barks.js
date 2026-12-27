import cries from './cries.json' with {type:'json'}

// What people shout for each kind of call in squads.js. Every line belongs to
// one voice, so two riflemen beside each other never share a throat and the
// recordings stay in the ordinary voice map.
export const barks={
  'Dong-wook':{
    wounded:['Dong-wook|야… 나 맞았어. 진짜로.|Hey… I’m hit. For real.','Dong-wook|나… 여기 있어. 여기…|I’m… over here. Here…'], // voice: weak
    clear:['Dong-wook|조용해졌다. 다들 살아 있어?|It’s gone quiet. Everybody alive?'],
    contact:['Dong-wook|저기 있다!|There they are!','Dong-wook|앞에 놈들이다!|Soldiers, dead ahead!'],
    cover:['Dong-wook|내가 엄호할게, 가!|I’ve got you. Go!'],
    reload:['Dong-wook|잠깐만, 장전 중!|Hold on, loading!','Dong-wook|총알 넣는다! 봐 줘!|Loading! Watch my side!'],
    down:['Dong-wook|안 돼! 한 명 쓰러졌어!|No! One of ours is down!'],
    lost:['Dong-wook|어디 갔지?|Where’d he go?'],
    ack:['Dong-wook|알았어!|Got it!','Dong-wook|맡겨 둬!|Leave it to me!'],
    cannot:['Dong-wook|지금은 못 가!|I can’t move right now!'],
    aid:['Dong-wook|버텨! 내가 갈게!|Hang on! I’m coming!']
  },
  'Seong-ho':{
    wounded:['Seong-ho|괜찮다. …먼저 가라.|I’m all right. …Go on ahead.'], // voice: weak
    clear:['Seong-ho|물러갔다. 총알부터 세어라.|They’ve pulled back. Count your rounds.'],
    contact:['Seong-ho|적이다. 엎드려!|Enemy. Get down!'],
    cover:['Seong-ho|내가 막는다. 움직여!|I’ll hold them. Move!'],
    reload:['Seong-ho|장전한다!|Loading!'],
    down:['Seong-ho|한 사람 맞았다! 멈추지 마라!|One of us is hit! Don’t stop!'],
    lost:['Seong-ho|놓쳤다. 눈 떼지 마라.|Lost him. Keep your eyes open.'],
    ack:['Seong-ho|그러지!|Very well!'],
    cannot:['Seong-ho|지금은 안 된다!|Not now!'],
    aid:['Seong-ho|사람부터 데려와!|Get him out first!']
  },
  'Man-su':{
    wounded:['Man-su|다리가… 다리가 안 움직여.|My leg… it won’t move.'], // voice: weak
    clear:['Man-su|갔나? …갔네.|Gone? …They’re gone.'],
    contact:['Man-su|저 앞에 있어!|Up there, in front!'],
    cover:['Man-su|내가 볼게, 뛰어!|I’m watching. Run!'],
    reload:['Man-su|탄 끼운다!|Putting rounds in!'],
    down:['Man-su|사람이 쓰러졌어!|Someone’s down!'],
    lost:['Man-su|안 보여. 어디로 샜어?|Can’t see him. Where’d he slip off to?'],
    ack:['Man-su|그래, 간다!|Right, I’m going!'],
    cannot:['Man-su|여기서 못 움직여!|I’m stuck here!'],
    aid:['Man-su|기다려, 내가 업을게!|Wait, I’ll carry you!']
  },
  'Nam-il':{
    wounded:['Nam-il|아… 아파. 누구 없어?|Ah… it hurts. Anybody there?'], // voice: weak
    clear:['Nam-il|다 도망갔다. 내 얼굴 봤나 봐.|They ran for it. Must’ve seen my face.'],
    contact:['Nam-il|보인다! 저쪽!|I see them! That way!'],
    cover:['Nam-il|엄호한다, 가!|Covering you, go!'],
    reload:['Nam-il|나 장전해!|I’m loading!'],
    down:['Nam-il|한 명 맞았어!|One of us got hit!'],
    lost:['Nam-il|사라졌어. 조심해.|He’s gone. Careful.'],
    ack:['Nam-il|좋아, 간다!|All right, moving!'],
    cannot:['Nam-il|길이 막혔어!|My way’s blocked!'],
    aid:['Nam-il|움직이지 마, 내가 간다!|Stay still, I’m coming!']
  },
  Rifleman:{
    wounded:['Rifleman|어머니…|Mother…','Rifleman|아파… 아파…|It hurts… it hurts…'], // voice: weak
    clear:['Rifleman|이쪽은 끝났습니다.|All done on this side.'],
    contact:['Rifleman|일본군이다!|Japanese soldiers!','Rifleman|적이다!|Enemy!'],
    cover:['Rifleman|엄호할게!|I’ll cover you!'],
    reload:['Rifleman|장전!|Loading!','Rifleman|총알 바꾼다!|Changing clips!'],
    down:['Rifleman|한 명 당했다!|Man down!'],
    lost:['Rifleman|안 보인다!|Can’t see them!'],
    ack:['Rifleman|예, 갑니다!|Yes, going!'],
    cannot:['Rifleman|못 갑니다! 막혔어요!|I can’t! It’s blocked!'],
    aid:['Rifleman|부상자다! 도와줘!|He’s wounded! Give me a hand!']
  },
  Hunter:{
    wounded:['Hunter|물… 물 좀 주게.|Water… give me some water.'], // voice: weak
    clear:['Hunter|짐승도 이제 돌아오겠구먼.|Even the deer will come back now.'],
    contact:['Hunter|저기, 움직인다!|There, something’s moving!','Hunter|놈들이 온다!|Here they come!'],
    cover:['Hunter|내 총만 믿어라!|Trust my rifle!'],
    reload:['Hunter|한 발 넣고!|One in the chamber!'],
    down:['Hunter|저 사람 맞았네!|He’s been hit!'],
    lost:['Hunter|숨었구먼.|Gone to ground.'],
    ack:['Hunter|알겠네!|Understood!'],
    cannot:['Hunter|여기선 못 나가!|There’s no way out from here!'],
    aid:['Hunter|이보게, 정신 차려!|Hey there, stay with me!']
  },
  Volunteer:{
    wounded:['Volunteer|엄마… 엄마…|Mama… Mama…','Volunteer|아파요… 저 여기 있어요…|It hurts… I’m over here…'], // voice: weak
    clear:['Volunteer|끝난 거예요? 진짜로?|Is it over? Really?'],
    contact:['Volunteer|앞에, 앞에 있어요!|In front, they’re in front!'],
    cover:['Volunteer|제가 쏠게요, 가세요!|I’ll shoot. You go!'],
    reload:['Volunteer|총알, 총알 넣어요!|Bullets, I’m loading!'],
    down:['Volunteer|형님이 맞았어요!|He’s hit, brother’s hit!'],
    lost:['Volunteer|어디 있죠? 안 보여요!|Where are they? I can’t see!'],
    ack:['Volunteer|네, 갈게요!|Yes, I’m going!'],
    cannot:['Volunteer|못 가겠어요!|I can’t get there!'],
    aid:['Volunteer|피가 나요! 누가 좀!|He’s bleeding! Somebody!']
  },
  Soldier:{
    light:['Soldier|あそこ、灯りが見える。|There’s a light over there.'],
    fooled:['Soldier|誰もいない… 騙されたか。|Nobody here… Did they trick us?'],
    where:['Soldier|どこに隠れた？|Where’d he hide?'],
    wounded:['Soldier|お母さん…|Mother…','Soldier|痛い… 痛い…|It hurts… it hurts…'], // voice: weak
    contact:['Soldier|いたぞ！|There he is!','Soldier|前に敵！|Enemy in front!'],
    cover:['Soldier|撃つぞ、行け！|I’m firing, go!'],
    reload:['Soldier|弾を込める！|Loading!'],
    down:['Soldier|一人やられた！|One man down!'],
    lost:['Soldier|どこへ行った？|Where did he go?'],
    heard:['Soldier|何か聞こえたぞ。|I heard something.'],
    flankLeft:['Soldier|横から回れ！|Go round the side!'],
    flankRight:['Soldier|後ろへ回り込め！|Get round behind them!'],
    push:['Soldier|前へ！ 前へ！|Forward! Forward!'],
    fallback:['Soldier|だめだ、下がれ！|It’s no good, get back!'],
    clear:['Soldier|誰もいない。|Nobody here.']
  },
  Conscript:{
    light:['Conscript|あっちに灯りが！|A light, over there!'],
    fooled:['Conscript|人じゃない… 空っぽだ。|That’s not a man… it’s empty.'],
    where:['Conscript|どこだ… どこにいる？|Where… where are you?'],
    wounded:['Conscript|母さん… 母さん…|Mama… Mama…','Conscript|死にたくない…|I don’t want to die…'], // voice: weak
    contact:['Conscript|あそこだ！|Over there!','Conscript|て、敵です！|E-enemy, sir!'],
    cover:['Conscript|援護します！|Covering!'],
    reload:['Conscript|弾、弾をくれ！|Rounds, give me rounds!'],
    down:['Conscript|撃たれた！ 誰か！|He’s been shot! Someone!'],
    lost:['Conscript|見えません！|I can’t see him!'],
    heard:['Conscript|今の、何の音だ？|What was that noise?'],
    flankLeft:['Conscript|こっちから回ります！|Going round this way!'],
    flankRight:['Conscript|裏へ回ります！|Going round the back!'],
    push:['Conscript|行くぞ！|Let’s go!'],
    fallback:['Conscript|逃げろ！|Run!'],
    clear:['Conscript|異常ありません。|All clear.']
  },
  Sergeant:{
    light:['Sergeant|灯りだ。見てこい。|A light. Go and look.'],
    fooled:['Sergeant|囮だ！ 周りを見ろ！|It’s a decoy! Look around you!'],
    where:['Sergeant|まだ近くにいる。探せ。|He’s still close. Find him.'],
    wounded:['Sergeant|まだだ… まだ…|Not yet… not yet…'], // voice: weak
    contact:['Sergeant|敵襲！ 撃て！|We’re under attack! Fire!'],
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
  return turn(a,barks[voiceOf(a)][kind])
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
// What a hurt man says, if he says anything.
export const lastWords=a=>turn(a,(others[throatOf(a)]??barks[a.role==='woman'?'':voiceOf(a)]?.wounded))
export {cries}

function turn(a,said){
  if(!said) return
  // Take turns with the wording, starting from a different one per person.
  a.barkTurn=(a.barkTurn??a.seed??0)+1
  return said[a.barkTurn%said.length]
}
