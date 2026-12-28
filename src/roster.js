// Checkpoints keep the fight as it stood. Everyone, on both sides, is written
// down where they were with the wounds they had, so dying and trying again
// never empties the road or refills it.
const flags=['role','side','x','d','yaw','hp','down','wound','bandaged','seated','duck','escortSide','training','name','key',
  'vital','downed','retreating','fled','unit','leg','held','waits','hurt','pose','story','speed','arrived','safe','clear','shielded',
  'calm','hurry','bleeding','blood','spent','mending','mortal','onward','who','thinned','roam','yielded','relieved','support','supportWeight','portrait','grenades']
const points=['guardPoint','rally','dest','shelter','tip','base']
const round=value=>typeof value==='number'?Math.round(value*1000)/1000:value

export function saveActor(a){
  const record={}
  for(const key of flags) if(a[key]!=null && a[key]!==false) record[key]=round(a[key])
  // Flat on the ground for a grenade, or already getting up: next time he stands.
  // Nothing would ever lift him again.
  if(a.hp && (a.dodge || a.rising)) delete record.down
  for(const key of points) if(a[key]) record[key]={x:round(a[key].x),d:round(a[key].d)}
  return record
}

// Put a saved person back. The first shot waits long enough to read the
// scene and get behind something. Fallen bodies stay where they fell.
export function restoreActor(game,record,grace=record?.side<0?4.4:2.5){
  if(!record || !Number.isFinite(record.x) || !Number.isFinite(record.d)) return null
  const {role,x,d,side=0,...rest}=record
  const spot=record.hp && !record.down && !game.field.open(x,d)?game.field.nearest(x,d):{x,d}
  const a=game.add(role,spot.x,spot.d,side)
  Object.assign(a,rest)
  a.hp=record.hp||0
  if(!a.hp) a.down=1
  a.marked=!a.hp
  // Whoever had already run out of the fight stays gone.
  if(a.fled) a.hidden=true
  a.cooldown=grace+Math.random()*1.5
  return a
}

export const savePlayer=({p,kind,ammo,reserve})=>({x:round(p.x),d:round(p.d),yaw:round(p.yaw),hp:Math.ceil(p.hp),kind,
  ammo:{...ammo},...reserve&&{reserve:{...reserve}},...p.grenades&&{grenades:p.grenades}})

// A retry always leaves room for one mistake.
export function restorePlayer(game,saved,least=70){
  if(!saved) return
  const {x,d,yaw,hp,kind,ammo,reserve,grenades=0}=saved
  Object.assign(game.p,{x,d,yaw:yaw??0,hp:Math.max(least,Math.min(100,hp??100))})
  game.p.grenades=grenades
  if(kind) game.kind=kind
  if(ammo) game.ammo={long:ammo.long??6,short:ammo.short??9}
  if(reserve && game.reserve) game.reserve={...reserve}
}
