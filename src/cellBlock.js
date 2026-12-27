// Static dressing only. Coordinates are in metres, north is positive d.
const steel=0x4b4a48, black=0x303031, pin=0xa6967f

export function cellFront(art,side,d){
  const rail=(x,y,offset,w,h,l,color=steel)=>art.shape('cellIron',side*x,y,d+offset,w,h,l,color)
  const stud=(x,y,offset,r=.029)=>art.shape('cellStud',side*x,y,d+offset,r*.68,r,r,pin)
  // Centre the gap on the person speaking. The stiles divide the fixed
  // grilles from the hinged panel; the rails stop at the joints.
  for(const sign of [-1,1]){
    for(const offset of [.91,1.17,1.43,1.69,1.95,2.21]){
      art.shape('cellBar',side*2.55,1.57,d+sign*offset,.052,3.25,.052,steel)
    }
    rail(2.547,1.57,sign*.65,.099,3.2,.069)
    for(const y of [.307,1.087,2.56]){
      rail(2.544,y,sign*1.477,.109,.088,1.715)
      stud(2.484,y,sign*.65,.037)
      stud(2.484,y,sign*1.69)
    }
  }
  rail(2.551,3.14,0,.157,.118,4.54,black)
  // The hinged panel itself is an object. src/propArt.js draws it.
  art.shape('cellNumber',side*2.453,2.86,d,.332,.166,1,0xffffff,-side*Math.PI/2)

  // Deep reveals and a sill, with the cool sky visible between the mullions.
  const light=[0xadb7c1,0x8899aa,0xa5aeb1,0xbac0c7][(d+side+4)%4]
  art.shape('cellGlass',side*5.58,2.42,d,.08,.78,1.66,light)
  for(const sign of [-1,1]){
    rail(5.506,2.42,sign*.829,.163,.882,.095,black)
    rail(5.493,2.42+sign*.412,0,.196,.086,1.778,black)
  }
  rail(5.451,1.947,0,.325,.096,1.89,0x837c70)
  for(let j=-3;j<=3;j++) art.shape('cellBar',side*5.453,2.42,d+j*.203,.041,.797,.041,black)
  rail(5.48,2.544,0,.046,.041,1.626,black)
}
