// Losing without a menu. The picture goes dark, a line says what became of it,
// and he is back where he was last safe. Ask every frame: true while it is dark.
//   setback(ops,'What happened',()=>{ put everybody back })
export function setback(ops,title,restore){
  const {game}=ops
  if(restore){
    if(ops.undone) return true
    ops.undone=restore
    game.curtain={from:ops.clock,title}
    return true
  }
  if(!ops.undone) return false
  if(ops.black){
    const put=ops.undone
    ops.undone=null
    put()
    ops.unveil()
  }
  return true
}
