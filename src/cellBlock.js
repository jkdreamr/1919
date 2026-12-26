// Static dressing only. Coordinates are in metres, north is positive d.
const steel=0x4b4a48, black=0x303031, brass=0xbe9252, pin=0xa6967f

export function gateHardware(art){
  const plate=(...args)=>art.shape('cellIron',...args)
  const rod=(...args)=>art.shape('cellPin',...args)
  const stud=(x,y,d,size=.032)=>art.shape('cellStud',x,y,d,size,size,size*.63,pin)

  // Strap hinges, knuckles and round-headed bolts over the existing braces.
  for(const y of [.302,2.348]){
    plate(-.49,y,35.718,.878,.079,.022,black)
    plate(-.215,y,35.715,.3,.052,.025,steel)
    plate(-.04,y,35.714,.084,.084,.024,steel,0,0,Math.PI/4)
    plate(-1,y,35.674,.104,.175,.022,steel)
    rod(-.933,y,35.68,.063,.199,.063,steel)
    for(const side of [-1,1]){
      rod(-.933,y+side*.085,35.68,.077,.031,.077,pin)
      stud(-1.015,y+side*.057,35.662)
    }
    for(const x of [-.858,-.604,-.369,-.04]) stud(x,y,35.7,.042)
    for(const x of [.2,.62,.82]) stud(x,y,35.726,.039)
  }
  plate(0,1.975,35.72,1.822,.083,.018,steel)
  for(let i=-4;i<=4;i++) stud(i*.204,1.975,35.71,.034)
  // Recessed observation grille. Keep the boards below clear for the packet.
  plate(0,1.737,35.771,.644,.251,.023,black)
  plate(0,1.737,35.757,.561,.169,.011,0x090707)
  for(const y of [1.63,1.844]){
    plate(0,y,35.745,.65,.037,.036,steel)
    for(const x of [-.295,.295]) stud(x,y,35.726,.022)
  }
  for(const x of [-.303,.303]) plate(x,1.737,35.745,.043,.179,.036,steel)
  for(let i=-3;i<=3;i++) rod(i*.073,1.737,35.739,.021,.192,.021,pin)
  // A housed bolt and a separate forged ring pull.
  plate(.722,1.097,35.754,.39,.3,.058,steel)
  plate(.722,1.097,35.719,.35,.269,.026,black)
  for(const x of [.572,.87]) for(const y of [.996,1.195]) stud(x,y,35.704,.023)
  plate(.989,1.147,35.664,.114,.19,.05,steel)
  plate(.843,1.147,35.667,.308,.049,.073,pin)
  rod(.707,1.147,35.601,.047,.119,.047,steel,0,Math.PI/2)
  rod(.707,1.147,35.545,.073,.022,.073,pin,0,Math.PI/2)
  for(const y of [1.073,1.221]) stud(.994,y,35.639,.027)
  for(const x of [.782,.866,.978]) plate(x,1.147,35.668,.038,.103,.112,steel)
  rod(.669,1.045,35.703,.107,.019,.107,brass,0,Math.PI/2)
  rod(.669,1.053,35.691,.027,.01,.027,0x0a0806,0,Math.PI/2)
  plate(.669,1.033,35.687,.015,.037,.005,0x090808)
  rod(.425,1.148,35.77,.152,.04,.152,steel,0,Math.PI/2)
  rod(.425,1.148,35.732,.062,.065,.062,brass,0,Math.PI/2)
  art.shape('cellPull',.425,1.077,35.717,.17,.185,.165,pin,.024,.26)
  plate(0,.101,35.769,1.825,.197,.027,steel)
  for(let i=-4;i<=4;i++) stud(i*.204,.162,35.753,.024)
}

export function cellFront(art,side,d){
  const rail=(x,y,offset,w,h,l,color=steel)=>art.shape('cellIron',side*x,y,d+offset,w,h,l,color)
  const rod=(x,y,offset,r,h,color=steel)=>art.shape('cellPin',side*x,y,d+offset,r,h,r,color)
  const stud=(x,y,offset,r=.029)=>art.shape('cellStud',side*x,y,d+offset,r*.68,r,r,pin)
  // Centre the gap on the person speaking. The stiles divide the fixed
  // grilles from the hinged panel; the rails stop at the joints.
  for(const sign of [-1,1]){
    for(const offset of [.174,.397,.91,1.17,1.43,1.69,1.95,2.21]){
      const width=offset<.6?.043:.052
      art.shape('cellBar',side*2.55,1.57,d+sign*offset,width,3.25,width,steel)
    }
    rail(2.547,1.57,sign*.65,.099,3.2,.069)
    rail(2.54,1.275,sign*.559,.109,2.01,.061,black)
    for(const y of [.307,1.087,2.56]){
      rail(2.544,y,sign*1.477,.109,.088,1.715)
      stud(2.484,y,sign*.65,.037)
      stud(2.484,y,sign*1.69)
    }
  }
  for(const y of [.307,1.087,2.266,2.56]){
    rail(2.545,y,0,.131,.097,1.203,black)
    for(const sign of [-1,1]) stud(2.476,y,sign*.548,.038)
  }
  rail(2.551,3.14,0,.157,.118,4.54,black)
  for(const y of [.496,2.086]){
    rail(2.481,y,-.533,.041,.082,.338)
    rod(2.452,y,-.608,.062,.227)
    for(const end of [-1,1]) rod(2.452,y+end*.087,-.608,.073,.032,pin)
    stud(2.454,y,-.425)
  }
  // Box lock, keeper and warded keyhole.
  rail(2.485,1.101,.499,.12,.271,.31)
  rail(2.414,1.101,.499,.032,.236,.269,black)
  rail(2.409,1.151,.68,.067,.041,.159,pin)
  rail(2.43,1.151,.712,.139,.117,.057)
  for(const offset of [.391,.605]) for(const y of [1.016,1.186]) stud(2.392,y,offset,.021)
  art.shape('cellPin',side*2.389,1.078,d+.487,.092,.022,.092,brass,0,0,Math.PI/2)
  art.shape('cellPin',side*2.376,1.088,d+.487,.026,.007,.026,0x090808,0,0,Math.PI/2)
  rail(2.374,1.067,.487,.005,.032,.016,0x090808)
  rail(2.481,2.266,0,.049,.186,.355)
  art.shape('cellNumber',side*2.453,2.266,d,.332,.166,1,0xffffff,-side*Math.PI/2)
  for(const offset of [-.135,.135]) stud(2.451,2.266,offset,.014)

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
