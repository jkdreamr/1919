import * as T from 'three'
import {distance,random} from './field.js'

// Everything past the block's back door: the same sky, soil and trees the rest
// of the country has, and behind you the roof you have just come out from under.
const trunks=[[-9,80,1.15],[-3,88,.95],[5,91,1.2],[13,82,1.05],[19.4,72,1.1],[19.8,58,1],[-14,86,1.2],[17,90,1]]
const night=new T.Color(.018,.026,.046)

export function plant(field,art){
  for(const [x,d,s] of trunks){
    field.block(x,d,.5,.5,5,false,'wood')
    art?.tree(x,d,s,false)
  }
  if(!art) return
  // A wood to disappear into, thick enough that the far edge never shows.
  const rand=random(1904),wood=[]
  for(let i=0;i<150 && wood.length<[34,58,84,96][art.quality];i++){
    const at={x:-62+rand()*124,d:98+rand()*46}
    if(wood.some(b=>distance(at,b)<4.4)) continue
    wood.push(at)
    art.tree(at.x,at.d,.95+rand()*.55,rand()<.7)
  }
  for(let i=0;i<[900,2600,5200,6400][art.quality];i++){
    const edge=rand()<.24,side=rand()<.5?-1:1
    // Along the foot of the walls inside, and everywhere outside but the track.
    const x=edge?side*(15.6-rand()**2*3):-26+rand()*52,d=edge?47+rand()*24:72.6+rand()*34
    if(!edge && Math.abs(x-.12*(d-72))<1.7) continue
    const h=(edge?.1:.16)+rand()*.26
    for(let k=0;k<4;k++) art.blade(x+rand()*.24,d+rand()*.24,h*(.5+rand()*.6))
  }
  for(let i=0;i<220;i++) art.shape('gravel',-20+rand()*40,-.014,46+rand()*52,.05+rand()**3*.3,.05+rand()*.08,.05+rand()**3*.24,0x6c675f,rand()*6)
}

const noise=`
  float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.55);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  float cloud(vec2 p){return noise(p)*.53+noise(p*2.1+3.)*.27+noise(p*4.3+9.)*.14+noise(p*8.7)*.06;}
`

// The roof burning behind the wall: a column of smoke lit from underneath.
export class PrisonFire {
  constructor(scene,art){
    this.scene=scene
    this.art=art
    this.time={value:0}
    this.strength={value:0}
    this.mist=scene.fog.color.clone()
    this.out=0
    this.smoke=new T.Mesh(new T.PlaneGeometry(64,46),new T.ShaderMaterial({
      transparent:true,depthWrite:false,fog:false,uniforms:{time:this.time,strength:this.strength},
      vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`
        uniform float time,strength;varying vec2 at;
        ${noise}
        void main(){
          float lean=at.x-.5-.22*at.y*at.y,width=.16+.36*at.y;
          vec2 p=vec2(lean*7./(.55+at.y),at.y*4.2-time*.24);
          float body=cloud(p+cloud(p*1.4-time*.05)*1.5);
          float column=smoothstep(width,width*.25,abs(lean+(body-.5)*.17));
          float smoke=column*smoothstep(.12,.46,body+.3*(1.-at.y))*(1.-smoothstep(.55,.98,at.y));
          float tongue=cloud(vec2(lean*16.,at.y*9.-time*1.9));
          float flame=smoothstep(.36,.78,tongue+.78-at.y*3.1-abs(lean)*2.6)*smoothstep(.2,.12,abs(lean));
          float under=exp(-at.y*4.6)*(.8+.2*sin(time*7.3)*sin(time*3.1+1.));
          vec3 colour=vec3(.011,.012,.017)+vec3(.62,.15,.03)*under*(.1+1.5*body*body);
          colour=mix(colour,vec3(2.6,1.02,.24)*(.6+tongue*.7),flame);
          gl_FragColor=vec4(colour,max(smoke*.88,flame)*strength);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }))
    this.smoke.position.set(-1,23.4,-27)
    this.smoke.rotation.y=Math.PI
    this.smoke.renderOrder=-5
    this.smoke.visible=false
    // Under the ceiling inside: three sheets of it, rolling out from the far end.
    this.blaze={value:0}
    const sheet=new T.ShaderMaterial({
      transparent:true,depthWrite:false,fog:false,side:T.DoubleSide,uniforms:{time:this.time,blaze:this.blaze},
      vertexShader:'varying vec3 at;void main(){vec4 w=modelMatrix*vec4(position,1.);at=vec3(w.x,-w.z,w.y);gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:`
        uniform float time,blaze;varying vec3 at;
        ${noise}
        void main(){
          // It fills the end where it burns, and runs along the ceiling ahead of that.
          float reach=mix(4.,46.,blaze),low=(3.1-at.z)/.9;
          float front=1.-smoothstep(reach*(.35-.2*low),reach,at.y+3.);
          vec2 p=vec2(at.x*.55+low*3.,at.y*.34-time*.55+low*5.);
          float body=cloud(p+cloud(p*1.3-time*.09)*1.6);
          float thick=front*smoothstep(.25+.22*low,.72,body+.35*front*blaze);
          // In the cells it thins out before the walls, which would cut it off in a line.
          float cell=smoothstep(2.2,2.9,abs(at.x));
          thick*=mix(1.,smoothstep(.2,1.5,abs(mod(at.y,5.)-2.5))*smoothstep(5.6,4.2,abs(at.x)),cell);
          float seat=exp(-max(0.,at.y+2.)*.16)*(.5+.6*blaze);
          float lamp=0.;
          for(int i=0;i<6;i++) lamp+=exp(-dot(vec2(at.x,at.y-2.-6.*float(i)),vec2(at.x,at.y-2.-6.*float(i)))*.7);
          vec3 colour=vec3(.02,.018,.017)+vec3(.9,.27,.05)*seat*(.25+body)*(.85+.15*sin(time*7.1)*sin(time*3.3))+vec3(.2,.11,.045)*lamp*body;
          gl_FragColor=vec4(colour,thick*.86);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    })
    this.pall=[3.06,2.72,2.4].map((y,i)=>{
      const mesh=new T.Mesh(new T.PlaneGeometry(11.2,38.6),sheet)
      mesh.rotation.x=-Math.PI/2
      mesh.position.set(0,y,-16.45)
      mesh.renderOrder=3-i
      mesh.visible=false
      scene.add(mesh)
      return mesh
    })
    // What the fire throws on the backs of the people walking away from it.
    this.glow=new T.DirectionalLight(0xff8a42,0)
    this.glow.position.set(-1,9,-20)
    this.glow.target.position.set(1,0,-82)
    scene.add(this.smoke,this.glow,this.glow.target)
    this.glow.target.updateMatrixWorld()
    this.smoke.updateMatrixWorld()
  }
  update(game,dt){
    const {scene}=this,burning=!!game.past?.('bowls')
    this.time.value+=dt
    const blaze=game.ops?.facts.blaze??0
    this.blaze.value=blaze
    for(const mesh of this.pall) mesh.visible=blaze>0 && game.p.d<46
    for(const f of this.art.fires) if(f.stage==='block') f.grow=f.early?Math.min(1,blaze*8):f.late?Math.max(0,blaze-f.late)/(1-f.late):.3+.7*blaze
    this.out+=((game.p.d>44.6?1:0)-this.out)*(1-Math.exp(-dt*5))
    // Inside, the haze is lamplight on dust. Out here it is the night.
    scene.fog.color.copy(this.mist).lerp(night,this.out)
    this.strength.value=burning?this.out:0
    this.smoke.visible=this.strength.value>.01
    const flicker=.86+.1*Math.sin(this.time.value*8.7)*Math.sin(this.time.value*3.3)+.05*Math.sin(this.time.value*17)
    this.glow.intensity=burning?1.5*this.out*flicker:0
  }
}
