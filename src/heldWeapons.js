import * as T from 'three'
import {random} from './field.js'

// Original first-person props for 1919. The long gun follows the silhouette
// of the field rifle. The sidearm borrows the rounded slide, grip panels and
// exposed hammer of early self-loaders. Both share the game's -Z bore axis.
const axis=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2)
const blue=0x3e474f, black=0x24282c, oil=0x171b20, steel=0x666c70, wear=0x898980
const wood=0x653e2c, endgrain=0x432418
const {smoothstep:smooth,lerp}=T.MathUtils
export const rifleSight=.043, pistolSight=.031

// CC0 scans packed for these two props (see docs/weapons.md). Walnut keeps
// tone, open pores and oil in RGB; steel keeps tone, hairlines and height.
// Load with the module so both decode before a weapon is first raised.
function scan(name){
  if(typeof document==='undefined') return null
  const texture=new T.TextureLoader().load('/surfaces/'+name+'.webp')
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.anisotropy=8
  return texture
}
const walnutScan=scan('stock_walnut'), steelScan=scan('gun_steel')

// Turn the profile along the bore. Only blend normals on the curved
// surface, keeping the circular end caps and milled cuts sharp.
function turned(b,color,profile,sides=16,y=0,x=0){
  const start=b.corners.length
  b.loft(color,[x,y,0],profile,sides,axis)
  const end=b.corners.length
  for(let i=start;i<end;i+=3){
    const a=b.corners[i], c=b.corners[i+1], d=b.corners[i+2]
    if(Math.abs(a.z-c.z)+Math.abs(a.z-d.z)<.00001) continue
    const normal=new T.Vector3().subVectors(c,a).cross(new T.Vector3().subVectors(d,a)).normalize()
    for(const p of [a,c,d]){
      p.normal??=new T.Vector3()
      p.normal.add(normal)
    }
  }
}

// A tile of quarter-sawn walnut and brushed steel. Store the two
// finishes in separate channels so no mip level crosses an atlas seam.
// B breaks up the oil film, A holds occasional scratches in the bluing.
const width=256,height=128
let finishPixels
function grainAtlas(){
  const rand=random(1919)
  const pixels=new Uint8ClampedArray(width*height*4)
  function noise(w,h){
    const field=Float32Array.from({length:w*h},()=>rand()-.5)
    return (x,y)=>{
      x*=w/width
      y*=h/height
      const a=Math.floor(x), b=Math.floor(y)
      const left=a&(w-1),right=(a+1)&(w-1)
      const top=(b&(h-1))*w,bottom=((b+1)&(h-1))*w
      const u=smooth(x-a,0,1)
      return lerp(lerp(field[top+left],field[top+right],u),
        lerp(field[bottom+left],field[bottom+right],u),smooth(y-b,0,1))
    }
  }
  const curl=noise(4,2),figure=noise(16,2),fiber=noise(256,8)
  const pores=noise(256,32),oil=noise(16,8),brush=noise(256,4)
  for(let y=0;y<height;y++){
    for(let x=0;x<width;x++){
      const i=4*(y*width+x)
      const u=x+14*curl(x,y)+2*figure(x,y)
      const ring=Math.sin(u*2*Math.PI*20/width)
      const vessel=smooth(pores(u,y),.22,.44)
      const speck=rand()-.5
      pixels[i]=154+99*figure(u,y)+99*fiber(u,y)+23*ring-42*smooth(ring,.7,1)-74*vessel+29*speck
      pixels[i+1]=160+42*brush(x,y)+55*speck+37*oil(x,y)
      pixels[i+2]=Math.min(195,120+138*oil(x,y)+65*speck+57*pores(x,y))
    }
  }
  // Reserve the top of B for a few beads of rain on the oiled finish.
  for(let s=0;s<120;s++){
    const x=rand()*width,y=rand()*height,radius=1+rand()**2*2
    for(let j=-3;j<=3;j++){
      for(let k=-3;k<=3;k++){
        const u=Math.floor(x)+j,v=Math.floor(y)+k
        const d=Math.hypot(u-x,v-y)
        if(d<radius){
          const i=4*((v&(height-1))*width+(u&(width-1)))
          pixels[i+2]=255-55*(d/radius)**2
        }
      }
    }
  }
  for(let s=0;s<80;s++){
    const x=rand()*width,y=rand()*height,angle=rand()*Math.PI
    const length=3+rand()**3*19
    for(let t=0;t<length;t+=.5){
      const u=Math.floor(x+t*Math.sin(angle))&(width-1)
      const v=Math.floor(y+t*Math.cos(angle))&(height-1)
      pixels[4*(v*width+u)+3]=(85+170*rand())*Math.sin(Math.PI*t/length)
    }
  }
  return new Uint8Array(pixels.buffer)
}

export function finishMap(){
  finishPixels??=grainAtlas()
  const texture=new T.DataTexture(finishPixels,width,height)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.generateMipmaps=true
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.anisotropy=2
  texture.needsUpdate=true
  return texture
}

// A milled face is two triangles (ABC, ACD). Interpolate distances to
// its four rims in millimetres, leaving the internal diagonal untouched.
function milledFace(edges,corners,i){
  const a=corners[i],b=corners[i+1],c=corners[i+2]
  const w=Math.round(b.distanceTo(a)*1000), h=Math.round(c.distanceTo(b)*1000)
  edges.setXYZW(i,0,w,0,h)
  edges.setXYZW(i+1,w,0,0,h)
  edges.setXYZW(i+2,w,0,h,0)
  edges.setXYZW(i+3,0,w,0,h)
  edges.setXYZW(i+4,w,0,h,0)
  edges.setXYZW(i+5,0,w,h,0)
}

export function weaponMesh(batch,parent,material,name){
  const corners=batch.corners.slice()
  const mesh=batch.mesh(parent,material,name)
  const {normal,color,position}=mesh.geometry.attributes
  const uv=new T.BufferAttribute(new Float32Array(position.count*2),2)
  const edges=new T.BufferAttribute(new Uint8Array(position.count*4).fill(255),4)
  const finish=new T.BufferAttribute(new Uint8Array(position.count*2),2,true)
  for(const face of batch.faces??[]) milledFace(edges,corners,face)
  for(let i=0;i<corners.length;i++){
    const p=corners[i]
    if(p.normal && Math.abs(normal.getZ(i))<.95){
      const n=p.normal.normalize()
      normal.setXYZ(i,n.x,n.y,n.z)
    }
    // On a turned cap the centre is the only corner without a shared
    // side normal. Follow the circular rim, never the spokes of the fan.
    if(i%3===0 && !p.normal && corners[i+1].normal && corners[i+2].normal){
      edges.setX(i,Math.round(1000*p.distanceTo(corners[i+1])))
      edges.setX(i+1,0)
      edges.setX(i+2,0)
    }
    // Only the fixed frame contains wood. Compare the original linear
    // vertex tint before any shading so bright steel stays steel.
    const stain=(name==='long'||name==='short') && color.getX(i)>1.7*color.getZ(i)
    let polish=.2
    if(stain){
      if(name==='long'){
        uv.setXY(i,8.6*p.x+4.1*p.y,p.z*8+1.4*p.y)
        const wrist=1-smooth(Math.abs(p.z-.06),.035,.13)
        const support=1-smooth(Math.abs(p.z+.32),.025,.12)
        polish=Math.max(wrist,support)
      }else{
        uv.setXY(i,9*(p.z+.23*p.y)+3*p.x,p.y*12)
        polish=.85
      }
    }else{
      if(name==='Bolt' && p.x>.048) uv.setXY(i,15*p.x+2*p.z,30*p.y+16*p.z)
      else if(Math.abs(normal.getZ(i))>.99) uv.setXY(i,16*p.x,28*p.y+14*p.z)
      else uv.setXY(i,14*p.x+11*p.y,22*p.z+10*p.y)
      if(name==='Bolt') polish=.41+.59*smooth(p.x,.026,.057)
      if(name==='Slide') polish=.2+.57*smooth(p.z,-.18,-.11)
      if(name==='short' && p.y<-.02) polish=.75
      // Keep the blade and both lips matte in the player's sight line.
      if((name==='Slide' && p.y>.015)||(name==='long' && p.y>.026)) polish=0
    }
    finish.setXY(i,stain?1:0,polish)
    // Dirt caught under the receiver and along the handguard seam.
    let shade=(stain?1.16:1.38)*(1-.28*Math.max(0,-normal.getY(i)))
    if(stain && name==='long'){
      const seam=1-smooth(Math.abs(p.y),.002,.016)
      shade*=1-.34*seam*smooth(-p.z,.02,.08)
    }
    color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade)
  }
  mesh.geometry.setAttribute('uv',uv)
  mesh.geometry.setAttribute('rimDistance',edges)
  mesh.geometry.setAttribute('finish',finish)
  return mesh
}

export function weaponShader(shader){
  shader.uniforms.walnutScan={value:walnutScan}
  shader.uniforms.steelScan={value:steelScan}
  shader.vertexShader='attribute vec4 rimDistance; attribute vec2 finish; varying vec4 rim; varying vec2 surface; varying vec3 place,facing;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    rim=rimDistance;
    surface=finish;
    place=position;
    facing=normal;
  `)
  shader.fragmentShader=`uniform float dampness; uniform sampler2D walnutScan,steelScan;
    varying vec4 rim; varying vec2 surface; varying vec3 place,facing;
    // Project along the three prop axes. The grain follows the bore on
    // every side of the stock, without stretching round its belly.
    vec3 project(sampler2D tile,vec2 size,vec3 weight){
      vec3 p=place;
      vec3 t=texture2D(tile,p.xz/size).rgb*weight.y
        +texture2D(tile,p.yz/size+vec2(.37,.11)).rgb*weight.x
        +texture2D(tile,p.xy/size+vec2(.71,.53)).rgb*weight.z;
      return dot(t,vec3(1.))<.004?vec3(.5,0.,.5):t;
    }
`+shader.fragmentShader
    .replace('#include <map_fragment>',`
      vec4 patina=texture2D(map,vMapUv);
      vec3 weight=pow(abs(normalize(facing)),vec3(5.));
      weight/=weight.x+weight.y+weight.z;
      vec3 timber=project(walnutScan,vec2(.135,.31),weight);
      vec3 plate=project(steelScan,vec2(.115),weight);
      float walnut=surface.x;
      float rubbed=surface.y;
      float exposed=smoothstep(-.65,.85,normalize(vNormal).y);
      float wet=dampness*(.36+.64*exposed);
      float bead=wet*smoothstep(.77,.985,patina.b);
      float film=wet*(.6+.63*patina.b);
      float dist=min(min(rim.x,rim.y),min(rim.z,rim.w));
      float width=clamp(fwidth(dist),.15,1.8);
      float lip=1.-smoothstep(.0,.42+.8*width,dist);
      float brushed=patina.g-.63;
      // Bluing goes from the corners first, in broken patches rather than
      // a drawn outline, and thins to grey where a hand carries the arm.
      float chafe=lip*smoothstep(.22,.6,plate.r+.3*rubbed+.3*(patina.b-.5));
      float scuff=clamp((.3+.7*rubbed)*(.62*plate.g+.4*patina.a)+.8*chafe,0.,1.);
      float thin=rubbed*smoothstep(.3,.85,plate.r);
      float pit=1.-smoothstep(.36,.7,plate.b);
      vec3 grain=mix(vec3(.43,.36,.31),vec3(1.62,1.55,1.44),timber.r);
      grain*=1.-timber.g*vec3(.52,.58,.62);
      // Palm oil and grime darken the wrist, then burnish its high grain.
      grain*=mix(vec3(1.),vec3(.86,.78,.70)+.32*timber.r,rubbed);
      // Knocks from carts and rock: short dents where the scan's pores bunch.
      float bruise=smoothstep(.71,.93,patina.a)*walnut;
      grain*=1.-.3*bruise;
      // Dry road dust lies on upward faces and washes off in rain.
      float dust=(1.-dampness)*exposed*exposed*smoothstep(.42,.86,patina.b+.3*timber.g)*(1.-.75*rubbed);
      vec3 blued=vec3(.8+.36*plate.r)+.55*brushed;
      blued*=mix(vec3(1.),vec3(1.09,1.,.88),thin);
      diffuseColor.rgb*=mix(blued,grain,walnut)*(1.-film*mix(.1,.24,walnut));
    `)
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 bare=vec3(.235,.232,.218)*(scuff+.3*thin);
      diffuseColor.rgb+=bare*(1.-walnut);
      // Old rust stays in the pits after the surface has been wiped down.
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.062,.034,.02),.62*pit*(1.-walnut));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.18,.125),.17*dust);
    `)
    .replace('#include <roughnessmap_fragment>',`
      float steel=.43-.1*rubbed+.2*(.5-plate.r)+.1*plate.g-.09*chafe-.16*brushed+.36*pit;
      float wood=.66-.17*rubbed+.2*timber.g+.12*(.5-timber.r)-.1*(timber.b-.3);
      float roughnessFactor=clamp(mix(steel,wood,walnut)+.16*dust-film*.18-bead*.22,.24,.88);
    `)
    .replace('#include <metalnessmap_fragment>',`
      float metalnessFactor=clamp(.55+.12*rubbed+.24*scuff-.5*pit,0.,1.)*(1.-walnut);
    `)
    .replace('#include <normal_fragment_maps>',`
      // Roll light over the machined corners without moving a sight edge.
      vec2 slope=vec2(dFdx(dist),dFdy(dist));
      vec3 bevel=vec3(slope,0.)/max(.45,length(slope));
      normal=normalize(normal-lip*(.22+.23*rubbed)*(bevel-dot(bevel,normal)*normal));
      // Heights in metres: open grain, corrosion pits and beads of rain.
      float relief=mix(-.00005*pit-.000012*plate.g,-.00009*timber.g-.00012*bruise,walnut)+.00022*bead;
      vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
      vec3 rx=cross(py,normal),ry=cross(normal,px);
      float area=dot(px,rx);
      normal=normalize(abs(area)*normal-sign(area)*(dFdx(relief)*rx+dFdy(relief)*ry));
    `)
}

function pin(b,x,y,z,r){
  b.line(black,[x,y,z],[x+.001,y,z],r,r,18)
  b.line(steel,[x-.0003,y,z],[x+.0003,y,z],r*.82,r*.72,18)
  b.box(oil,x-.0005,y,z,.0004,.001,r*1.4)
}

// A machined block with its four long corners broken. Same outer size as
// the box it replaces, so nothing seated against it has to move.
function milled(b,color,x,y,z,w,h,d,cut=.0014){
  const u=w/2,v=h/2
  const outline=[[u-cut,-v],[u,-v+cut],[u,v-cut],[u-cut,v],[-u+cut,v],[-u,v-cut],[-u,-v+cut],[-u+cut,-v]]
  const at=(i,end)=>new T.Vector3(x+outline[i%8][0],y+outline[i%8][1],z+end*d/2)
  const quad=(p,q,r,s)=>{
    b.faces?.push(b.corners.length)
    b.triangle(p,q,r,color)
    b.triangle(p,r,s,color)
  }
  for(let i=0;i<8;i++) quad(at(i,1),at(i,-1),at(i+1,-1),at(i+1,1))
  for(const [i,j,k,l] of [[0,1,6,7],[1,2,5,6],[2,3,4,5]]){
    quad(at(i,1),at(j,1),at(k,1),at(l,1))
    quad(at(l,-1),at(k,-1),at(j,-1),at(i,-1))
  }
}

// Cut a line into the crown of a turned part. Points give millimetres
// round the crown and forward along the bore from the centre of the mark.
function engrave(b,points,z,radiusX,radiusY,wide=.42){
  const seat=(across,along)=>{
    const angle=across*.001/radiusX
    const lift=1+.00009/radiusY
    return new T.Vector3(radiusX*lift*Math.sin(angle),radiusY*lift*Math.cos(angle),z-along*.001)
  }
  for(let i=1;i<points.length;i++){
    const [ax,ay]=points[i-1],[bx,by]=points[i]
    const length=Math.hypot(bx-ax,by-ay)
    const nx=-(by-ay)/length*wide/2,ny=(bx-ax)/length*wide/2
    const p=seat(ax+nx,ay+ny),q=seat(ax-nx,ay-ny),r=seat(bx-nx,by-ny),s=seat(bx+nx,by+ny)
    b.triangle(p,q,r,oil)
    b.triangle(p,r,s,oil)
  }
}

// Type 38 receiver ring: sixteen-petal crest nearest the muzzle, the two
// gas vents, then the model mark. The crest is whole: see docs/weapons.md.
function receiverMarks(b){
  const x=.025,y=.022,crest=-.1885
  for(const [inner,outer] of [[1.1,1.1],[4.2,4.75]]){
    const ring=[]
    for(let i=0;i<=64;i++){
      const angle=i*Math.PI/32
      const radius=lerp(inner,outer,Math.abs(Math.sin(8*angle)))
      ring.push([radius*Math.sin(angle),radius*Math.cos(angle)])
    }
    engrave(b,ring,crest,x,y,.3)
  }
  for(let i=0;i<16;i++){
    const angle=i*Math.PI/8
    engrave(b,[[1.3*Math.sin(angle),1.3*Math.cos(angle)],[4.1*Math.sin(angle),4.1*Math.cos(angle)]],crest,x,y,.24)
  }
  for(const side of [-1,1]){
    const vent=[]
    for(let i=0;i<=10;i++) vent.push([side*4.6+.62*Math.sin(i*Math.PI/5),.62*Math.cos(i*Math.PI/5)])
    engrave(b,vent,-.1805,x,y,1.3)
  }
  // 三八式, read from the firer's side.
  for(const [z,strokes] of [
    [-.1785,[[[-1.4,1.25],[1.4,1.25]],[[-1.1,0],[1.1,0]],[[-1.7,-1.25],[1.7,-1.25]]]],
    [-.1739,[[[-.4,1.3],[-.7,0],[-1.6,-1.3]],[[.4,1.3],[.7,0],[1.6,-1.3]]]],
    [-.1693,[[[-1.7,.75],[1.6,.75]],[[.4,1.5],[.6,0],[1.1,-1.2],[1.7,-1.3],[1.75,-.7]],
      [[-1.3,-.1],[.1,-.1]],[[-.6,-.1],[-.6,-1.2]],[[-1.6,-1.35],[.2,-1.05]],[[1.05,1.6],[1.45,1.2]]]]
  ]) for(const stroke of strokes) engrave(b,stroke,z,x,y,.38)
}

function sights(b,h,rear,front){
  // The lips and the post end on the same plane. Leave a sliver of
  // daylight either side of the blade, including at the narrower aim FOV.
  b.box(blue,0,h-.015,rear,.026,.007,.016)
  b.box(black,0,h-.010,rear,.033,.006,.013)
  for(const s of [-1,1]){
    b.box(black,s*.009,h-.004,rear,.010,.008,.009)
    b.box(steel,s*.009,h-.0005,rear+.0046,.009,.0008,.0003)
    b.box(blue,s*.014,h-.006,rear,.004,.007,.009,-s*.53)
  }
  b.box(blue,0,h-.016,front,.012,.012,.022)
  b.box(oil,0,h-.008,front,.0045,.016,.009)
  b.box(wear,0,h-.0006,front+.0046,.0045,.0012,.0003)
}

function rifle(b,end){
  // Comb, wrist, magazine belly, fore-end and a separate upper handguard.
  turned(b,wood,[
    [-.377,.026,.072,0,-.104],[-.154,.023,.045,0,-.057],
    [-.098,.02,.031,0,-.049],[-.065,.018,.023,0,-.044],
    [-.029,.019,.023,0,-.029],[.006,.024,.023,0,-.023],
    [.038,.027,.022,0,-.022],[.167,.028,.022,0,-.022],
    [.205,.027,.022,0,-.016],[.32,.024,.021,0,-.013],
    [.431,.022,.020,0,-.012],[.553,.018,.017,0,-.008],[.559,.0165,.0155,0,-.008]
  ],36)
  turned(b,blue,[[.18,.016,.016],[.549,.013,.013],[end-.0015,.011,.011],[end,.0098,.0098]],28)
  turned(b,oil,[[end,.007,.007],[end+.0002,.007,.007]],12)
  turned(b,wood,[
    [.273,.0195,.0145,0,.005],[.2745,.021,.016,0,.005],[.304,.024,.017,0,.005],
    [.42,.022,.016,0,.004],[.535,.018,.012,0,.003]
  ],32)
  for(const [z,w,h,y] of [[.301,.0264,.0302,-.006],[.435,.0238,.0278,-.0059],[.535,.0197,.0219,-.0055]]){
    turned(b,blue,[[z,w-.001,h-.001,0,y],[z+.0009,w+.0006,h+.0006,0,y],
      [z+.0151,w+.0006,h+.0006,0,y],[z+.016,w-.001,h-.001,0,y]],36)
    pin(b,-w-.0013,y,-z-.008,.0034)
  }
  for(const s of [-1,1]){
    b.line(endgrain,[s*.0235,-.003,-.313],[s*.021,-.003,-.43],.0016)
    b.line(endgrain,[s*.021,-.003,-.447],[s*.0175,-.003,-.531],.0015)
  }
  b.line(blue,[0,-.023,-.543],[0,-.021,-.605],.004)
  b.line(steel,[0,-.021,-.601],[0,-.021,-.609],.005)

  // The open channel runs under the bolt and the cartridge stack.
  milled(b,black,0,-.04,-.114,.043,.012,.109,.002)
  b.box(oil,0,.001,-.114,.036,.005,.104)
  b.box(blue,0,-.046,-.014,.013,.004,.068)
  b.line(blue,[0,-.045,-.045],[0,-.066,-.038],.005)
  b.line(blue,[0,-.066,-.038],[0,-.067,.013],.004)
  b.line(blue,[0,-.067,.013],[0,-.042,.02],.005)
  b.line(steel,[0,-.045,-.009],[0,-.06,-.016],.0035)
  for(const s of [-1,1]){
    milled(b,blue,s*.020,-.0005,-.111,.008,.024,.131,.0017)
    b.box(steel,s*.018,.012,-.11,.004,.002,.124)
    b.box(black,s*.024,.002,-.117,.002,.01,.105)
    b.box(wear,s*.023,.0117,-.114,.001,.0006,.094)
  }
  turned(b,blue,[[.031,.0225,.0195],[.0322,.024,.021],[.0615,.024,.021],[.063,.0225,.0195]],36)
  turned(b,blue,[[.16,.0236,.0206],[.1614,.025,.022],[.1995,.025,.022],[.202,.0225,.0195],[.206,.0205,.0178]],40)
  receiverMarks(b)
  milled(b,black,-.025,.004,-.052,.009,.016,.042,.0022)
  b.box(steel,-.029,.008,-.048,.003,.005,.026)
  for(const z of [-.052,-.183]) pin(b,-.027,-.011,z,.0055)

  // Tangent sight bed, stepped slider and the graduation cuts on its leaf.
  milled(b,black,0,.018,-.24,.030,.014,.091,.002)
  milled(b,blue,0,.026,-.24,.025,.005,.084,.001)
  b.box(oil,0,.029,-.247,.012,.002,.057)
  for(let i=0;i<9;i++){
    const w=i%2?.005:.009
    b.box(steel,-.011+w*.5,.0301,-.222-i*.006,w,.0005,.0011)
  }
  milled(b,blue,0,.029,-.26,.031,.006,.01,.0014)
  pin(b,-.016,.026,-.26,.004)
  turned(b,blue,[[.629,.012,.012],[.632,.015,.015],[.66,.015,.015]],24)
  b.box(blue,0,.018,-.645,.014,.016,.027)
  sights(b,rifleSight,-.207,-.645)
}

function rifleBolt(b){
  turned(b,steel,[[-.052,.012,.012],[-.043,.015,.015],[.091,.015,.015],[.097,.013,.013]],20)
  // Cocking piece, safety, and wear on the end face of the shroud.
  turned(b,blue,[[-.077,.012,.012],[-.075,.016,.016],[-.068,.016,.016,0,0,steel],
    [-.067,.017,.017],[-.041,.017,.017],[-.039,.015,.015]],20)
  turned(b,black,[[-.082,.007,.007],[-.08,.009,.009],[-.076,.009,.009]],16)
  turned(b,steel,[[-.0825,.003,.003],[-.082,.004,.004]],12)
  for(let i=0;i<18;i++){
    const a=i*Math.PI/9
    b.box(steel,.0133*Math.sin(a),.0133*Math.cos(a),.076,.0012,.0025,.001,-a)
  }
  b.box(black,-.012,.009,.064,.029,.009,.011,.24)
  for(let i=0;i<6;i++) b.box(steel,-.023+.002*i,.011+.0005*i,.064,.001,.002,.01,.24)
  b.box(blue,.014,.003,-.037,.005,.011,.102)
  b.line(blue,[.01,0,0],[.028,-.004,0],.012,.01,12)
  b.line(steel,[.026,-.004,0],[.064,-.023,0],.009,.006,12)
  turned(b,blue,[[-.016,.004,.004],[-.012,.011,.011],[-.006,.015,.015],
    [0,.016,.016],[.006,.015,.015],[.012,.011,.011],[.016,.004,.004]],16,-.024,.067)
}

function cartridges(b,charger){
  // Equal triangle counts let a partial refill shorten the draw range.
  for(let i=0;i<6;i++){
    const y=.011*i
    turned(b,0xc18b43,[[-.028,.0056,.0056,0,0,0xf2c278],[-.026,.0056,.0056],
      [-.024,.005,.005],[.012,.005,.005],[.016,.0037,.0037]],8,y)
    b.line(0xb76036,[0,y,-.016],[0,y,-.032],.0036,.0007,8)
    charger.box(blue,0,y,.029,.014,.011,.002)
    for(const side of [-1,1]) charger.box(steel,side*.006,y,.026,.002,.011,.006)
  }
}

function pistol(b,end){
  // Frame rails, dust cover, barrel bushing and recoil spring housing.
  milled(b,black,0,-.018,-.178,.039,.016,.188,.0016)
  milled(b,blue,0,-.025,-.246,.034,.011,.062,.0022)
  turned(b,steel,[[.137,.013,.013],[.2,.013,.013],[.201,.01,.01],[end,.010,.010]],24)
  turned(b,oil,[[end,.007,.007],[end+.0001,.007,.007]],12)
  turned(b,black,[[.235,.011,.011],[.311,.011,.011]],12,-.016)
  b.line(blue,[0,-.027,-.205],[0,-.062,-.20],.006,.005,10)
  b.line(blue,[0,-.062,-.2],[0,-.063,-.141],.005,.005,10)
  b.line(steel,[0,-.026,-.17],[0,-.05,-.177],.006,.004,10)

  // Sloped backstrap with two oiled wood scales and recessed screws.
  b.loft(blue,[0,0,0],[[-.151,.018,.031,0,-.101],[-.135,.018,.032,0,-.104],
    [-.074,.018,.032,0,-.119],[-.043,.018,.029,0,-.125],[-.025,.019,.048,0,-.124],
    [-.019,.019,.054,0,-.124]],28)
  for(const s of [-1,1]){
    b.loft(wood,[s*.014,0,0],[[-.145,.005,.021,0,-.103],[-.141,.007,.025,0,-.104],
      [-.065,.007,.024,0,-.122],[-.057,.004,.017,0,-.124]],24)
  }
  for(const [y,z] of [[-.07,-.121],[-.132,-.106]]) pin(b,-.021,y,z,.004)
  b.box(blue,-.021,-.021,-.168,.005,.008,.049)
  b.box(steel,-.024,-.019,-.15,.004,.005,.021)
  b.box(black,-.021,-.023,-.115,.004,.008,.037)
  pin(b,-.023,-.021,-.189,.004)
  pin(b,-.019,-.03,-.103,.003)
  pin(b,-.018,-.053,-.152,.006)
  // A cocked hammer and tang below the travel of the slide.
  b.line(black,[0,-.026,-.094],[0,-.027,-.057],.010,.007,24)
  b.line(blue,[0,-.027,-.062],[0,-.025,-.048],.007,.0055,24)
  // Shallow cross cuts on the backstrap keep it from slipping when wet.
  for(let i=0;i<19;i++){
    const y=-.137+i*.0032
    b.box(oil,0,y,-.0722-(y+.135)*.25,.0115,.0007,.0012)
  }
  b.line(blue,[0,-.025,-.085],[0,-.019,-.057],.007,.004,20)
  milled(b,blue,0,-.018,-.051,.0115,.005,.018,.0016)
  for(let i=0;i<7;i++) b.box(oil,0,-.0154,-.0438-i*.0021,.0085,.0003,.0008)
}

function slide(b,end){
  // A round crown meeting flat, serrated sides. Split at the port so
  // the chamber underneath is exposed when the slide kicks back.
  const front=end-.008
  b.box(blue,0,-.004,-(front+.08)/2,.04,.02,front-.08)
  turned(b,blue,[[.08,.017,.013],[.083,.020,.016],[.137,.020,.016]],24,.002)
  turned(b,blue,[[.198,.020,.016],[front-.003,.020,.016],[front,.017,.013]],24,.002)
  b.box(blue,-.016,.007,-.1675,.008,.01,.061)
  b.box(steel,-.011,.012,-.1675,.002,.002,.062)
  for(const s of [-1,1]){
    b.box(black,s*.019,-.012,-.19,.004,.003,.22)
    b.box(steel,s*.020,.005,-.225,.001,.001,.17)
    for(let i=0;i<12;i++){
      const z=-.087-.0037*i
      b.box(black,s*.0201,-.002,z,.001,.019,.0019)
      b.box(steel,s*.0202,-.002,z-.001,.001,.019,.0007)
    }
  }
  b.box(black,0,0,-.08,.023,.023,.003)
  b.line(steel,[0,.001,-.079],[0,.001,-.077],.006,.005,14)
  b.line(oil,[0,.001,-.077],[0,.001,-.076],.002,.002,10)
  b.box(steel,-.013,.001,-.0797,.002,.018,.001)
  b.box(black,.013,.001,-.0797,.002,.018,.001)
  b.line(black,[.015,.003,-.082],[.015,.003,-.078],.0035,.003,10)
  b.line(steel,[.015,.003,-.078],[.015,.003,-.077],.0018,.0018,8)
  for(let i=0;i<4;i++) b.box(steel,-.007,.0175,-.243-i*.004,.003,.001,.001)
  sights(b,pistolSight,-.102,-.304)
}

function magazine(b){
  b.loft(blue,[0,0,0],[[.002,.013,.021],[.098,.013,.021,0,-.02254],
    [.107,.009,.019,0,-.02461]],10)
  for(let i=0;i<6;i++){
    const y=.029+i*.012
    b.line(oil,[-.012,y,-.23*y],[-.013,y,-.23*y],.003,.003,8)
  }
  // The floor plate sits flush with the base of the grip.
  b.box(black,0,0,0,.034,.006,.058)
  b.box(steel,0,.003,0,.032,.002,.057)
  b.emptyCount=b.corners.length
  b.line(0xca9049,[0,.107,-.010],[0,.107,-.035],.006)
  b.line(0xae6140,[0,.107,-.035],[0,.107,-.045],.005,.002)
}

function emptyCase(b,long){
  const end=long?.022:.012
  turned(b,0xc18b43,[[-end,.0056,.0056,0,0,0xf2c278],[-end+.002,.0056,.0056],
    [-end+.003,.005,.005],[end-.004,.005,.005],[end,.004,.004]],10)
  b.line(oil,[0,0,-end],[0,0,-end-.0002],.0034,.0034,10)
  b.line(0x895226,[0,0,end],[0,0,end+.0002],.0023,.0023,8)
}

export function weaponParts(Batch,long,end){
  const body=new Batch(),action=new Batch(),ammo=new Batch(),spent=new Batch()
  const charger=long?new Batch():null
  emptyCase(spent,long)
  if(long){
    rifle(body,end)
    rifleBolt(action)
    cartridges(ammo,charger)
  }else{
    pistol(body,end)
    slide(action,end)
    magazine(ammo)
  }
  return {body,action,ammo,spent,charger}
}

// Extract in the chamber, then follow a ballistic arc in view space.
// The spent case must not go back down with the bolt or slide.
export function caseFlight(spent,long,item,action){
  const port=new T.Vector3()
  const orientation=new T.Quaternion()
  item.parent.add(spent)
  let previous=-1
  return (age,shot)=>{
    const t=age-(long?.28:.033)
    spent.visible=t>(long?-.078:-.024) && t<(long?.34:.2)
    if(!spent.visible){
      previous=-1
      return
    }
    if(previous!==shot || t<=0){
      const z=t<0?action.position.z-(long?.119:.162):long?-.086:-.113
      item.updateMatrix()
      port.set(.006,.007,z).applyMatrix4(item.matrix)
      orientation.copy(item.quaternion)
      if(t>=0) previous=shot
    }
    spent.position.copy(port)
    if(t<0){
      spent.quaternion.copy(item.quaternion)
      return
    }
    const spin=Math.sin(shot*2.4)
    spent.position.x+=(long?1.93:2.32)*t
    spent.position.y+=(1.76+.24*spin-4.905*t)*t
    spent.position.z+=(.47+.13*spin)*t
    spent.rotation.set(-14*t,(36+8*spin)*t,22*t)
    spent.quaternion.premultiply(orientation)
  }
}

// Bake finger movement on the fitted sculpt, including its nail plates.
// Two GPU targets per hand keep the wrist and cuff fixed and let pressure
// at the trigger change independently of the other fingers opening.
function gripTargets(wrist,cup){
  const mesh=wrist.children[0]
  const g=mesh.geometry
  const {position,normal}=g.attributes
  const open=position.clone(),press=position.clone()
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const finger=smooth(-x,.002,cup?.054:.036)
    const thumb=finger*smooth(y,-.007,.013)*smooth(z,cup?-.041:-.013,cup?-.016:.007)
    const tip=finger-thumb
    const index=tip*(cup?smooth(-z,.053,.078):smooth(y,-.022,-.007))
    const little=tip*smooth(-y,.023,.064)
    // Uncurl from the little finger first, extending toward the muzzle.
    // The thumb peels off the wrist of the stock in the opposite direction.
    open.setXYZ(i,x-.008*tip+.012*thumb,
      y+.011*thumb-.009*little+.005*index,
      z-.021*tip-.007*index+.012*thumb)
    press.setXYZ(i,x+.004*tip-.003*thumb,
      y+.004*little-.008*thumb,
      z+.007*index+.002*tip-.006*thumb)
  }
  g.morphAttributes.position=[open,press]
  g.morphAttributes.normal=[]
  for(const target of g.morphAttributes.position){
    g.setAttribute('position',target)
    g.deleteAttribute('normal')
    g.computeVertexNormals()
    g.morphAttributes.normal.push(g.attributes.normal)
  }
  g.setAttribute('position',position)
  g.setAttribute('normal',normal)
  mesh.updateMorphTargets()
  wrist.userData.grip=(release,pressure)=>{
    mesh.morphTargetInfluences[0]=release
    mesh.morphTargetInfluences[1]=pressure*(1-release)
  }
}

// Fit only the two weapon-specific clones. The skin shader reads local
// positions, so keep the original sculpts' wrist origin, nail order and UVs.
export function fitHands(left,right,long){
  const hand=right.children[0].geometry
  const p=hand.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const pad=smooth(-x,.006,.031)
    const thumb=smooth(y,-.012,.009)*smooth(z,-.011,.003)
    const index=smooth(y-.15*z,-.012,-.003)*(1-smooth(z,-.016,.008))
    const palm=smooth(z,.01,.045)*smooth(x,-.005,.018)
    // Ease the thumb over the backstrap and widen the curled fingers
    // around the cheek of the grip. Keep the palm seated below the tang.
    const curl=smooth(-y,.005,.027)
    const knuckle=smooth(-z,.01,.034)
    const web=long?0:thumb*smooth(x,-.047,-.021)*(1-smooth(x,-.016,.014))
    p.setXYZ(i,x-((long?.005:.012)*curl+(long?.006:.010)*thumb)*pad-.016*palm,
      y+.011*thumb*pad-.006*curl+.005*index-.007*web,
      z-.012*knuckle-.013*index+.011*thumb*pad+.017*web)
  }
  hand.computeVertexNormals()
  const support=left.children[0].geometry
  const q=support.attributes.position
  for(let i=0;i<q.count;i++){
    const x=q.getX(i),y=q.getY(i),z=q.getZ(i)
    const finger=smooth(-x,.009,.051)
    if(long){
      // Tuck the thumb along the near edge, lift the finger pads on the far side.
      const thumb=smooth(z,.004,.019)*smooth(y,-.004,.013)*smooth(-x,-.005,.029)
      const curl=smooth(-y,.018,.038)*finger
      const index=smooth(-z,.057,.079)
      const turn=1.07*thumb
      const tx=(x-.012)*Math.cos(turn)-(z-.024)*Math.sin(turn)
      const tz=(z-.024)*Math.cos(turn)+(x-.012)*Math.sin(turn)
      q.setXYZ(i,.012+tx-.021*index-.008*curl,
        y-.006*thumb+.009*curl-.025*index,.024+tz)
    }else{
      const thumb=smooth(y,-.012,.004)*smooth(z,-.017,.002)
      q.setXYZ(i,x-.019*finger+.031*thumb*finger,y+.004*finger,z-.010*finger-.021*thumb*finger)
    }
  }
  support.computeVertexNormals()
  gripTargets(left,long)
  gripTargets(right,false)
}

export function workRifle(bolt,rounds,charger,left,right,cycle,reload,count,loadOnStroke,fire){
  // Grip, unlock, hit the rear stop, feed, cam down, then release. The
  // wrist rides the knob for the entire time the metal is moving.
  const open=count===6 || loadOnStroke
  const stroke=open?Math.min(.5,cycle):cycle
  const grip=smooth(stroke,0,.14)-smooth(stroke,.87,1)
  const lift=smooth(stroke,.14,.30)-smooth(stroke,.73,.87)
  const pull=smooth(stroke,.30,.48)-smooth(stroke,.55,.73)
  const reach=Math.max(grip,smooth(reload,0,.08))*(1-smooth(reload,.91,1))
  const unlock=Math.max(lift,smooth(reload,.08,.15))*(1-smooth(reload,.84,.91))
  const travel=Math.max(pull,smooth(reload,.15,.24))*(1-smooth(reload,.72,.84))
  const angle=1.04*unlock
  bolt.position.set(0,0,-.049+.082*travel)
  bolt.rotation.z=angle
  const x=.067*Math.cos(angle)+.024*Math.sin(angle)
  const y=.067*Math.sin(angle)-.024*Math.cos(angle)
  const arc=4*reach*(1-reach)
  right.position.set(lerp(.021,x+.025,reach)+.027*arc,
    lerp(-.037,y+.012,reach)+.016*arc,lerp(.036,bolt.position.z+.023,reach))
  right.rotation.set(-.265+.225*reach,.07-.08*travel,-.10+.14*reach+.18*unlock)
  left.position.set(-.042,-.036,-.349)
  left.rotation.set(-.06,-.09,.69)

  // Retrieve at the chest, lift the column over the receiver, seat with
  // the thumb and clear the chamber before the forward stroke.
  const fetch=smooth(reload,.24,.35)
  const present=smooth(reload,.35,.48)
  const loading=fetch-smooth(reload,.62,.72)
  const press=smooth(reload,.49,.61)
  const free=4*loading*(1-loading)
  right.userData.grip(Math.max(arc,free,.32*loading*(1-press)),
    Math.max(fire,.38*reach,press*loading))
  left.userData.grip(0,Math.max(.72*reach,fire))
  rounds.visible=reload>=.35 && reload<.84 && count>0
  charger.visible=reload>=.35 && reload<.95 && count>1
  if(loading || rounds.visible || charger.visible){
    const away=1-present
    const depth=.011*count
    const lead=.5*away
    const arc=.13*Math.sin(Math.PI*present)
    rounds.geometry.setDrawRange(0,rounds.geometry.attributes.position.count/6*count)
    rounds.position.set(lead,.022+arc-.29*away*away-(depth+.010)*press,-.114+.27*away)
    const carry=.05-.004*press
    right.position.x=lerp(right.position.x,lead+carry,loading)
    right.position.y=lerp(right.position.y,rounds.position.y+depth+.011+.008*press,loading)
    right.position.z=lerp(right.position.z,rounds.position.z+.010,loading)
    right.rotation.z+=(.49+.19*press)*loading
  }
  // The cartridge rims slide through the guide. The empty strip stays
  // in the bridge until the forward stroke knocks it out to the left.
  if(charger.visible){
    const t=Math.max(0,reload-.735)
    charger.geometry.setDrawRange(0,charger.geometry.attributes.position.count/6*count)
    charger.position.set(rounds.position.x-3.4*t,rounds.position.y+(.011*count+.010)*press+
      t*(2.41-14*t),rounds.position.z+.72*t)
    charger.rotation.set(-11*t,23*t,15*t)
  }
  return reach
}

export function workPistol(slide,mag,left,right,age,reload,empty){
  right.position.set(.02,-.050,-.112)
  right.rotation.set(-.08,.02,-.05)
  const hold=smooth(reload,.03,.19)-smooth(reload,.76,.98)
  const withdraw=empty?smooth(reload,.12,.29):smooth(reload,.19,.33)
  const insert=smooth(reload,.56,.73)
  const out=withdraw-insert
  const drop=empty && reload<.44
  const away=smooth(reload,empty?.27:.32,.425)-smooth(reload,.455,.56)
  const seat=smooth(reload,.73,.77)-smooth(reload,.77,.82)
  // Keep the magazine on the axis of the well until the feed lips clear.
  // Retain a partial magazine. On empty, let it fall while the support
  // hand reaches for the replacement. Exchange only below the frame.
  mag.geometry.setDrawRange(0,drop?mag.userData.emptyCount:Infinity)
  mag.position.set((drop?.24:.11)*away,-.153-.143*out-.37*away,-.101+.033*out+.22*away)
  mag.rotation.z=(drop?.82:-.26)*away
  if(drop){
    const fetch=smooth(reload,.03,.29)
    left.position.set(-.046+.133*fetch,-.065-.581*fetch,-.129+.285*fetch)
  }else{
    left.position.set(lerp(-.046,mag.position.x-.023,hold),
      lerp(-.065,mag.position.y+.020+.009*seat,hold),lerp(-.129,mag.position.z+.004,hold))
  }
  left.rotation.set(-.2+.16*out,-.16+.1*hold,.23-.15*hold-.26*away)
  // A dry pistol locks back until the fresh magazine is home.
  const stroke=smooth(age,0,.033)*(1-smooth(age,.041,.087))
  const locked=empty?smooth(age,0,.033)*(1-smooth(reload,.8,.85)):0
  slide.position.z=.049*Math.max(stroke,locked)
  const squeeze=1-smooth(age,.06,.18)
  // Roll the firing thumb up to the catch after seating a fresh magazine.
  const release=empty?smooth(reload,.74,.8)-smooth(reload,.8,.89):0
  right.rotation.z+=.095*release
  right.position.y+=.005*release
  right.userData.grip(.16*hold+.41*release,Math.max(squeeze,seat))
  left.userData.grip(4*hold*(1-hold),Math.max(squeeze,.68*hold,seat))
}
