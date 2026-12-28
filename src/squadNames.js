// The men who carry a rifle beside him and are never introduced. They had
// names all the same. New ones go at the end: a save remembers the number.
const names=[
  ['박치수','Park Chi-su'],['김순돌','Kim Sun-dol'],['최만복','Choi Man-bok'],['정용팔','Jung Yong-pal'],
  ['강판석','Kang Pan-seok'],['윤갑석','Yoon Gap-seok'],['조덕만','Cho Deok-man'],['임춘길','Lim Chun-gil'],
  ['서창식','Seo Chang-sik'],['권태호','Kwon Tae-ho'],['신복동','Shin Bok-dong'],['황두식','Hwang Du-sik'],
  ['안병태','Ahn Byeong-tae'],['송기철','Song Gi-cheol'],['장쇠돌','Jang Soe-dol'],['한만길','Han Man-gil'],
  ['배칠성','Bae Chil-seong'],['문용구','Moon Yong-gu'],['유판돌','Yoo Pan-dol'],['노상근','Noh Sang-geun'],
  ['홍점식','Hong Jeom-sik'],['전봉구','Jeon Bong-gu'],['고창수','Ko Chang-su'],['양두만','Yang Du-man'],
  ['백길수','Baek Gil-su'],['허종태','Heo Jong-tae'],['심재복','Shim Jae-bok'],['곽만출','Kwak Man-chul'],
  ['하동구','Ha Dong-gu'],['마용식','Ma Yong-sik'],['차돌석','Cha Dol-seok'],['민억수','Min Eok-su'],
  ['우삼봉','Woo Sam-bong'],['변학수','Byeon Hak-su'],['도재근','Do Jae-geun'],['엄기섭','Eom Gi-seop'],
  ['채수돌','Chae Su-dol'],['천명구','Cheon Myeong-gu'],['석달수','Seok Dal-su'],['맹종호','Maeng Jong-ho'],
  // Seong-ho's four, whom he calls by name. Nobody else gets one of these.
  ['오병구','Oh Byeong-gu'],['지명길','Ji Myeong-gil'],['구달평','Gu Dal-pyeong'],['표대식','Pyo Dae-sik']
]
const common=names.length-4
export const rearGuard=[0,1,2,3].map(i=>common+i)

// Whoever the story already calls by name keeps that one.
const known={lee:'Dong-wook',mentor:'Seong-ho'}
// The company, by what the chapters call them.
export const called={lee:'Dong-wook',mentor:'Seong-ho',manSu:'Man-su',sunDal:'Sun-dal',deokJae:'Deok-jae',haeSu:'Hae-su',namIl:'Nam-il',giTae:'Gi-tae',lookout:'Baek',chilBok:'Chil-bok'}
export const unnamed=a=>a.side>0 && !a.name && !a.story && !known[a.role]

export function nameOf(game,a){
  if(!unnamed(a)) return {en:a.name??known[a.role]}
  if(a.who==null){
    // Nobody in this fight shares a name, nor takes one from the dead.
    const used=new Set(game.people.map(b=>b.who))
    for(const ko of game.raid?.fallen??[]) used.add(names.findIndex(n=>n[0]===ko))
    let i=(a.seed*13+7*(game.index??0))%common
    for(let n=0;n<common && used.has(i);n++) i=(i+1)%common
    a.who=i
  }
  const [ko,en]=names[a.who%names.length]
  return {ko,en}
}
// What he is called over a prompt. The chapters know their people by key.
const keyed=Object.fromEntries(Object.entries(called).map(([key,en])=>[key.toLowerCase(),en]))
export const callName=(game,a)=>nameOf(game,a).en??keyed[(a.key??'').toLowerCase()]??(['woman','sister'].includes(a.role)?'her':a.role==='child'?'the child':'him')
export const fallen=game=>game.people.filter(a=>unnamed(a) && !a.hp).map(a=>nameOf(game,a).ko)
