import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'
import {light,skyGrid} from './shading.js'
import {skyProbes} from './skyProbes.js'

// How each chapter is lit. sky: irradiance on open level ground from the sky
// alone, beside the sun's own strength in art.js. chroma: how much of the
// panorama's colour the shade keeps, and cast: what the lens saw it as.
// soil: what the ground gives back. room: the colour walls hand on indoors.
// soft: width of the sun's disc behind haze or cloud, in radians.
// air: density near the ground, falloff per metre, density at any height,
// metres before it begins. away and toward tint it by the side of the sun.
export const climate=[
  {sky:1.5,chroma:.35,cast:[.86,.98,1.2],soil:[.3,.235,.165],room:[.62,.5,.37],soft:.022,
    air:[.0052,.22,.0011,5],away:[.42,.5,.6],toward:[1.35,1.02,.68]},
  {sky:1.4,chroma:.4,cast:[.95,1.,1.1],soil:[.27,.225,.17],room:[.55,.48,.4],soft:.024,
    air:[.0044,.2,.0016,6],away:[.5,.56,.63],toward:[1.05,.95,.8]},
  {sky:0,chroma:0,cast:[1,1,1],soil:[.2,.19,.18],room:[0,0,0],soft:.03,
    air:[.002,.4,.0012,4],away:[.016,.021,.03],toward:[.016,.021,.03]},
  {sky:1.6,chroma:.5,cast:[1.,1.,1.03],soil:[.11,.1,.095],room:[.32,.3,.28],soft:.08,
    air:[.013,.26,.0034,5],away:[.34,.345,.36],toward:[.62,.5,.4]},
  {sky:1.25,chroma:.45,cast:[.84,.98,1.24],soil:[.44,.44,.45],room:[.5,.44,.36],soft:.016,
    air:[.0048,.17,.0011,8],away:[.36,.46,.58],toward:[1.15,.95,.68]},
  {sky:1.25,chroma:.4,cast:[.92,1.,1.14],soil:[.15,.13,.095],room:[.4,.36,.3],soft:.028,
    air:[.0045,.12,.0013,12],away:[.4,.47,.54],toward:[.86,.8,.68]},
  {sky:1.15,chroma:.5,cast:[.92,.98,1.12],soil:[.1,.09,.085],room:[.3,.27,.25],soft:.09,
    air:[.0062,.2,.0019,12],away:[.22,.235,.265],toward:[.4,.34,.31]}
]
// Moonlight and first light, by the same measures.
const night={sky:[.019,.03,.056],air:[.0062,.2,.0012,8],away:[.0135,.02,.036],toward:[.055,.078,.13]}
const morning={sky:[.3,.33,.44],air:[.0095,.2,.0022,7],away:[.13,.16,.23],toward:[.72,.4,.27]}
const dusk={sky:[.3,.33,.42],air:[.0095,.2,.0024,6],away:[.085,.1,.14],toward:[.42,.21,.12]}

// Three draws an object when it shares a layer with the camera asking.
const STILL=2
const {across,fine,coarse,cell,wide}=skyGrid
const columns=8
const boxes={
  fine:{layers:fine,cell,column:0},
  coarse:{layers:coarse,cell:wide,column:1}
}

function depthTarget(size){
  const map=new T.WebGLRenderTarget(size,size,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false})
  map.depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType)
  map.depthTexture.compareFunction=T.LessEqualCompare
  map.depthTexture.minFilter=map.depthTexture.magFilter=T.LinearFilter
  return map
}

export class Sunlight {
  constructor(renderer){
    this.renderer=renderer
    // Three draws shadows only from inside render(). An empty scene gives
    // its shadow pass a frame of its own, so the maps can be filled whenever
    // they are due and with whichever objects belong in them.
    this.stub=new T.Scene()
    this.stub.matrixWorldAutoUpdate=false
    this.gate=new T.Camera()
    this.eye=new T.Camera()
    this.queue=null
    this.few={visible:true,layers:new T.Layers(),children:[]}
    const maps=renderer.shadowMap,draw=maps.render
    maps.render=(lights,scene,camera)=>{
      if(scene!==this.stub) return draw.call(maps,lights,scene,camera)
      const {lamp,world,mask,more}=this.queue,{clear}=renderer
      this.eye.layers.mask=mask
      maps.needsUpdate=lamp.shadow.needsUpdate=true
      if(more) renderer.clear=()=>{}
      draw.call(maps,[lamp],world,this.eye)
      renderer.clear=clear
    }
    this.far=new T.DirectionalLight()
    this.rear=new T.DirectionalLight()
    this.cover=new T.DirectionalLight()
    this.far.shadow.autoUpdate=this.rear.shadow.autoUpdate=this.cover.shadow.autoUpdate=false
    this.far.shadow.normalBias=this.rear.shadow.normalBias=this.cover.shadow.normalBias=0
    this.quad=new FullScreenQuad()
    this.bake={
      skyCover:{value:null},coverFromWorld:{value:new T.Matrix4()},sunFar:light.sunFar,farFromWorld:{value:new T.Matrix4()},
      way:{value:new T.Vector4()},box:{value:new T.Vector4()},layers:{value:1},ground:{value:0}
    }
    // One direction of sky at a time, into a sheet of slices: how much of it
    // each point sees, and what the ground below that direction sends back.
    this.gather=new T.ShaderMaterial({
      depthTest:false,depthWrite:false,toneMapped:false,uniforms:this.bake,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor,
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`
        uniform highp sampler2DShadow skyCover,sunFar;
        uniform mat4 coverFromWorld,farFromWorld;
        uniform vec4 way,box;
        uniform float layers,ground;
        void main(){
          vec2 tile=floor(gl_FragCoord.xy/${across.toFixed(1)});
          vec2 at=gl_FragCoord.xy-tile*${across.toFixed(1)};
          float layer=tile.x+tile.y*${columns.toFixed(1)};
          float slab=floor(layer/layers);
          layer-=slab*layers;
          vec3 p=box.xyz+vec3(at.x,layer+.5,at.y)*box.w;
          float seen=0.;
          vec3 c;
          for(int i=0;i<4;i++){
            vec3 off=vec3(i<2?.26:-.26,i==1||i==2?.2:-.2,i==0||i==2?.26:-.26)*box.w;
            c=(coverFromWorld*vec4(p+off,1.)).xyz;
            seen+=texture(skyCover,vec3(c.xy,c.z-.0006));
          }
          seen*=.25;
          if(slab<.5){
            gl_FragColor=vec4(way.xyz,.5)*seen*way.w;
            return;
          }
          // Follow the same direction mirrored down to the ground. What isn't
          // blocked above the horizon is rarely blocked just below it.
          float drop=max(0.,p.y-ground);
          vec3 lands=p+vec3(way.x,-way.y,way.z)*min(drop/max(way.y,.05),24.);
          c=(farFromWorld*vec4(lands.x,max(lands.y,ground)+.12,lands.z,1.)).xyz;
          float lit=max(abs(c.x-.5),abs(c.y-.5))<.5?texture(sunFar,vec3(c.xy,c.z-.0006)):1.;
          float share=2.*way.y*way.w;
          // Low has no near map, so it shades the sun from here.
          c=(farFromWorld*vec4(p,1.)).xyz;
          float here=0.;
          for(int i=0;i<4;i++) here+=texture(sunFar,vec3(c.xy+vec2(i<2?.0012:-.0012,i==1||i==2?.0012:-.0012),c.z-.001));
          gl_FragColor=vec4(seen*share*lit,seen*share,here*.25*way.w,way.w);
        }
      `
    })
    this.file=new T.ShaderMaterial({
      depthTest:false,depthWrite:false,toneMapped:false,uniforms:{sheet:{value:null},layer:{value:0},layers:{value:1}},
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`
        uniform sampler2D sheet;
        uniform int layer,layers;
        vec4 cell(ivec3 at){
          return texelFetch(sheet,at.xy+ivec2(at.z%${columns},at.z/${columns})*${across},0);
        }
        // Walls are thinner than a cell, so blending two neighbours would
        // carry daylight through them. Where the light drops sharply from one
        // cell to the next, let the darker one win and the lighter side of
        // the wall read one cell further out.
        void main(){
          ivec2 at=ivec2(gl_FragCoord.xy);
          int level=layer%layers;
          float mine=cell(ivec3(at,level)).a,least=mine;
          ivec3 from=ivec3(at,level);
          for(int i=0;i<6;i++){
            ivec3 next=ivec3(at,level);
            next[i/2]+=(i&1)*2-1;
            if(any(lessThan(next,ivec3(0))) || any(greaterThanEqual(next,ivec3(${across},${across},layers)))) continue;
            float there=cell(next).a;
            if(there<least && there<.42*mine){
              least=there;
              from=next;
            }
          }
          gl_FragColor=cell(ivec3(from.xy,from.z+layer-level));
        }
      `
    })
    this.directions=[]
    this.rough={}
    this.focus=new T.Vector3()
    this.aim=new T.Vector3()
    this.sunward=new T.Vector3(0,1,0)
    this.scratch=new T.Vector3()
    this.viewFromWorld=new T.Matrix4()
  }
  // The world has been built. Decide what never moves and size the maps.
  enter(scene,art,field,quality,standing){
    Object.assign(this,{scene,art,field,quality,standing})
    const {renderer}=this
    this.half=!!(renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'))
    this.release()
    this.nearMap?.depthTexture?.dispose()
    this.nearMap?.dispose()
    const {sun}=art
    sun.shadow.map=this.nearMap=null
    this.sunward.copy(art.sunDirection).normalize()
    sun.shadow.autoUpdate=false
    this.outdoors=art.index!==2
    this.settle()
    this.job=null
    this.farAt=this.ahead=null
    this.stale=true
    this.ages=0
    light.skyReady.value=0
    light.sunShape.value.w=0
    // A depth texture nobody has drawn to can't be sampled, even unused.
    this.blank??=depthTarget(1)
    const target=renderer.getRenderTarget()
    renderer.setRenderTarget(this.blank)
    renderer.clear()
    renderer.setRenderTarget(target)
    light.sunNear.value=light.sunFar.value=this.blank.depthTexture
    light.sunNearDepth.value=this.blank.texture
    if(!this.outdoors) return
    if(!quality && !this.half) return
    const near=[256,1536,2048,4096][quality]
    this.nearSize=near
    this.reach=[15,15,17,25][quality]
    Object.assign(sun.shadow.camera,{left:-this.reach,right:this.reach,top:this.reach,bottom:-this.reach,near:.5,far:150})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.mapSize.setScalar(near)
    const far=[1024,1536,2048,4096][quality]
    this.farReach=[60,70,95,130][quality]
    // High and Ultra keep a second one, to draw behind the one in use.
    for(const {shadow} of quality>1?[this.far,this.rear]:[this.far]){
      Object.assign(shadow.camera,{left:-this.farReach,right:this.farReach,top:this.farReach,bottom:-this.farReach,near:.5,far:420})
      shadow.camera.updateProjectionMatrix()
      shadow.mapSize.setScalar(far)
      shadow.map=depthTarget(far)
    }
    light.sunFar.value=this.far.shadow.map.depthTexture
    if(!this.half) return
    const cover=[320,448,512,768][quality]
    this.cover.shadow.mapSize.setScalar(cover)
    this.cover.shadow.map=depthTarget(cover)
    this.bake.skyCover.value=this.cover.shadow.map.depthTexture
    const options={type:T.HalfFloatType,depthBuffer:false,generateMipmaps:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter}
    this.sheets=Object.fromEntries(Object.entries(boxes).map(([name,{layers}])=>
      [name,new T.WebGLRenderTarget(across*columns,across*Math.ceil(2*layers/columns),options)]))
    this.volumes=[0,1].map(()=>new T.WebGL3DRenderTarget(across,across,2*(fine+coarse),{
      type:T.HalfFloatType,depthBuffer:false,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter
    }))
    this.front=0
    this.origins={fine:new T.Vector4(),coarse:new T.Vector4()}
    this.centres={fine:null,coarse:null}
    const spread=count=>Array.from({length:count},(_,i)=>{
      const y=(i+.5)/count,r=Math.sqrt(1-y*y),a=i*2.399963+.4
      return new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r)
    })
    // Nobody should wait for the last few directions of sky. Open with a
    // rough map and draw the good one a pass at a time during play.
    this.quick=spread(8)
    this.full=spread([14,20,28,44][quality])
    this.rough={fine:true,coarse:true}
  }
  // Walls, roofs, rocks and trees are drawn once into the wide maps. People,
  // carts and anything else that moves only ever reach the near one.
  // Three would walk through the whole world for every direction of sky, so
  // they are also kept in a plain list with the room each one takes up.
  settle(){
    this.still=[]
    for(const root of this.standing){
      root.updateMatrixWorld()
      root.traverse(node=>{
        if(!node.isMesh || node.isSkinnedMesh) return
        node.layers.enable(STILL)
        if(node.castShadow) this.still.push({node,draw:node.children.length?Object.create(node,{children:{value:[]}}):node,ball:new T.Sphere(),always:!node.frustumCulled})
      })
    }
    this.measure()
  }
  measure(){
    for(const {node,ball} of this.still){
      const own=node.boundingSphere!==undefined?node:node.geometry
      if(own.boundingSphere===null) own.computeBoundingSphere()
      ball.copy(own.boundingSphere).applyMatrix4(node.matrixWorld)
    }
  }
  // Which of them the lamp's map can see. Three asks each one again, but only these.
  shown(lamp){
    const {shadow}=lamp
    shadow.updateMatrices(lamp)
    const frustum=shadow.getFrustum(),list=this.few.children
    list.length=0
    for(const {node,draw,ball,always} of this.still){
      if(!always && !frustum.intersectsSphere(ball)) continue
      let at=node
      while(at && at.visible) at=at.parent
      if(!at) list.push(draw)
    }
    return this.few
  }
  // Scenery arrived late or fell down.
  rebuild(){
    this.settle()
    this.stale=true
  }
  // A lamp with many of them can be given only the next few, on top of what its
  // map already holds. Returns how far it has come, or 0 once it is done.
  shade(lamp,mask=1,from=0,most=Infinity){
    const {renderer}=this
    const target=renderer.getRenderTarget()
    // Tiles hidden for being out of sight still shade what is in it.
    const hidden=mask===1?[]:this.art.tiles.filter(tile=>!tile.trim && !tile.group.visible)
    for(const tile of hidden) tile.group.visible=true
    const world=mask===1?this.scene:this.shown(lamp),many=mask===1?0:world.children.length
    if(many>most) world.children=world.children.slice(from,from+most)
    this.queue={lamp,world,mask,more:from>0}
    renderer.render(this.stub,this.gate)
    for(const tile of hidden) tile.group.visible=false
    renderer.setRenderTarget(target)
    return from+most<many?from+most:0
  }
  place(lamp,focus,back,size){
    // Move in whole texels of the map, or every edge would crawl.
    const {camera,mapSize}=lamp.shadow
    const texel=(camera.right-camera.left)/(size??mapSize.x)
    this.gate.position.copy(this.sunward)
    this.gate.up.set(0,1,0)
    this.gate.lookAt(0,0,0)
    this.gate.updateMatrix()
    const at=this.scratch.copy(focus).applyQuaternion(this.gate.quaternion.clone().invert())
    at.x=Math.round(at.x/texel)*texel
    at.y=Math.round(at.y/texel)*texel
    at.applyQuaternion(this.gate.quaternion)
    lamp.target.position.copy(at)
    lamp.position.copy(at).addScaledVector(this.sunward,back)
    lamp.updateMatrixWorld()
    lamp.target.updateMatrixWorld()
  }
  drawNear(p){
    const {sun}=this.art
    const {shadow}=sun
    if(!shadow.map || shadow.map.width!==this.nearSize){
      shadow.map?.dispose()
      shadow.map?.depthTexture?.dispose()
      shadow.map=this.nearMap=depthTarget(this.nearSize)
    }
    this.aim.set(p.x+Math.sin(p.yaw)*this.reach*.42,(p.y??1.6)-.8+this.field.ground(p),-p.d-Math.cos(p.yaw)*this.reach*.42)
    this.place(sun,this.aim,80)
    this.shade(sun,1)
    light.sunNear.value=shadow.map.depthTexture
    light.sunNearDepth.value=shadow.map.texture
    const {soft}=climate[this.art.index]
    const cloudy=Math.max(this.art.wetness.value*.05,0)
    light.sunShape.value.set(2*this.reach,shadow.camera.far-shadow.camera.near,soft+cloudy,[0,7,10,20][this.quality])
    light.sunFarShape.value.z=1/this.nearSize
  }
  // All at once when nobody is looking yet. Otherwise a part of it at a time
  // into the map behind, and then the two change places.
  drawFar(p,most=Infinity){
    const {ahead}=this
    if(most===Infinity){
      this.farAt={x:p.x,d:p.d}
      this.ahead=null
      this.aim.set(p.x,this.field.ground(p),-p.d)
      this.place(this.far,this.aim,200)
      this.shade(this.far,1<<STILL)
    }else{
      if(!ahead){
        this.ahead={x:p.x,d:p.d,drawn:0}
        this.aim.set(p.x,this.field.ground(p),-p.d)
        this.place(this.rear,this.aim,200)
        return
      }
      ahead.drawn=this.shade(this.rear,1<<STILL,ahead.drawn,most)
      if(ahead.drawn) return
      this.farAt=ahead
      this.ahead=null;
      [this.far,this.rear]=[this.rear,this.far]
      light.sunFar.value=this.far.shadow.map.depthTexture
    }
    light.sunFarShape.value.set(2*this.farReach,419.5,light.sunFarShape.value.z,1/this.far.shadow.mapSize.x)
    this.bake.farFromWorld.value.copy(this.far.shadow.matrix)
  }
  begin(level,p,quick=false){
    this.directions=quick?this.quick:this.full
    this.rough[level]=quick
    const {layers,cell}=boxes[level]
    const origin=this.origins[level]
    // Snapping to whole cells lets a new box repeat the old one exactly
    // where they overlap, so nothing changes under the player.
    const snap=v=>Math.round(v/cell)*cell
    const ground=this.field.ground(p)
    const rise=level==='fine'?1.6:7
    origin.set(snap(p.x-across*cell/2),snap(ground-rise),snap(-p.d-across*cell/2),cell)
    this.centres[level]={x:p.x,d:p.d}
    this.job={level,next:0,layer:-1,drawn:0}
    this.bake.box.value.copy(origin)
    this.bake.layers.value=layers
    this.bake.ground.value=ground
    const {renderer}=this
    const target=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
    renderer.getClearColor(clear)
    renderer.setRenderTarget(this.sheets[level])
    renderer.setClearColor(0,0)
    renderer.clear(true,false,false)
    renderer.setClearColor(clear,alpha)
    renderer.setRenderTarget(target)
  }
  // One step of the bake: a direction of sky, or a few finished slices.
  advance(slices=10,loading=false){
    const {job,renderer}=this
    const target=renderer.getRenderTarget()
    if(job.next<this.directions.length){
      const way=this.directions[job.next]
      const {layers,cell}=boxes[job.level]
      const box=this.origins[job.level]
      const {cover}=this
      const centre=this.scratch.set(box.x+across*cell/2,box.y+layers*cell/2,box.z+across*cell/2)
      cover.target.position.copy(centre)
      cover.position.copy(centre).addScaledVector(way,160)
      cover.updateMatrixWorld()
      cover.target.updateMatrixWorld()
      // Fit the map to the box as this direction sees it.
      const {camera}=cover.shadow
      camera.position.copy(cover.position)
      camera.lookAt(centre)
      const e=camera.matrix.compose(camera.position,camera.quaternion,camera.scale).elements
      const half=[across*cell/2,layers*cell/2,across*cell/2]
      const span=k=>half[0]*Math.abs(e[k])+half[1]*Math.abs(e[k+1])+half[2]*Math.abs(e[k+2])
      const w=span(0),h=span(4),depth=span(8)
      Object.assign(camera,{left:-w,right:w,top:h,bottom:-h,near:.5,far:160+depth+1})
      camera.updateProjectionMatrix()
      // The wide box holds a whole quarter of the town: a part of it at a time.
      job.drawn=this.shade(cover,1<<STILL,job.drawn,loading?Infinity:220)
      if(job.drawn) return renderer.setRenderTarget(target)
      job.next++
      this.bake.coverFromWorld.value.copy(cover.shadow.matrix)
      this.bake.way.value.set(way.x,way.y,way.z,1/this.directions.length)
      this.quad.material=this.gather
      renderer.setRenderTarget(this.sheets[job.level])
      this.quad.render(renderer)
    }else{
      const back=this.volumes[1-this.front]
      this.quad.material=this.file
      const total=2*(fine+coarse)
      for(let i=0;i<slices && ++job.layer<total;i++){
        const low=job.layer<2*fine
        this.file.uniforms.sheet.value=this.sheets[low?'fine':'coarse'].texture
        this.file.uniforms.layer.value=low?job.layer:job.layer-2*fine
        this.file.uniforms.layers.value=low?fine:coarse
        renderer.setRenderTarget(back,job.layer)
        this.quad.render(renderer)
      }
      if(job.layer>=total-1){
        this.front=1-this.front
        light.skyMap.value=back.texture
        light.skyFine.value.copy(this.origins.fine)
        light.skyCoarse.value.copy(this.origins.coarse)
        light.skyReady.value=1
        this.job=null
      }
    }
    renderer.setRenderTarget(target)
  }
  update(p,camera,loading=false){
    this.balance()
    light.worldFromView.value.copy(camera.matrixWorld)
    if(!this.far.shadow.map || !loading && !this.scene) return
    const gone=(at,range)=>!at || Math.hypot(at.x-p.x,at.d-p.d)>range
    const spread=this.rear.shadow.map && !loading
    if(this.stale || gone(this.farAt,this.farReach*(spread?.5:.18))){
      this.drawFar(p)
      if(this.stale && this.centres) this.centres.fine=this.centres.coarse=null
      this.stale=false
    }
    // High refreshes the near map every second frame, in step with nothing
    // the eye can count. Ultra keeps up with every frame.
    const fresh=this.quality>0 && (loading || this.quality===3 || ++this.ages%(this.quality===2?2:3)===0 || !light.sunShape.value.w)
    if(fresh) this.drawNear(p)
    light.nearFromView.value.multiplyMatrices(this.art.sun.shadow.matrix,camera.matrixWorld)
    light.farFromView.value.multiplyMatrices(this.far.shadow.matrix,camera.matrixWorld)
    if(!this.volumes) return
    const due=()=>this.rough.fine||gone(this.centres.fine,across*cell*.16)?'fine':this.rough.coarse||gone(this.centres.coarse,across*wide*.16)?'coarse':null
    if(loading){
      for(const level of ['coarse','fine']) if(gone(this.centres[level],4)){
        this.begin(level,p,true)
        while(this.job.next<this.directions.length) this.advance(10,true)
      }
      // Both sheets are complete now, so one filing serves them.
      if(this.job) while(this.job) this.advance(99)
      return
    }
    if(!this.job){
      const level=due()
      if(level) this.begin(level,p)
    }
    // Not on top of the frame that redraws the near shadows.
    if(fresh && this.quality!==3) return
    if(spread && (this.ahead || gone(this.farAt,this.farReach*.18))) this.drawFar(p,240)
    else if(this.job) this.advance()
  }
  // Colours of the sky, the ground's return and the air at this hour.
  balance(){
    const {art}=this
    if(!art) return
    const {index}=art
    const now=climate[index]
    const dark=art.night.value,early=art.dawn.value,late=art.evening.value?1:0
    const sh=light.skyLight.value
    const probe=skyProbes[index]
    const wet=art.wetness.value
    const day=(1-dark)*(1-early)*(1-late)
    const up=[0,0,0]
    for(let n=0;n<9;n++){
      const v=sh[n]
      if(!probe){v.set(0,0,0);continue}
      const r=probe[n*3],g=probe[n*3+1],b=probe[n*3+2]
      const grey=.2126*r+.7152*g+.0722*b
      const k=now.sky/3.14*(1-.18*wet)*day
      v.set((grey+(r-grey)*now.chroma)*now.cast[0]*k,(grey+(g-grey)*now.chroma)*now.cast[1]*k,(grey+(b-grey)*now.chroma)*now.cast[2]*k)
      // An even sky of radiance one has only these two terms.
      const plain=n===0?1.7725:n===1?1.535:0
      if(plain) for(const [part,{sky}] of [[dark*(1-early),night],[early,morning],[late*(1-dark)*(1-early),dusk]]){
        if(part) v.x+=sky[0]/Math.PI*plain*part,v.y+=sky[1]/Math.PI*plain*part,v.z+=sky[2]/Math.PI*plain*part
      }
      // In the village the haze round the moon lights the walls that face it.
      const side=index===0 && (n===2?this.sunward.z:n===3?this.sunward.x:n===0?.35:0)
      if(side) v.x+=night.sky[0]*side*dark*(1-early),v.y+=night.sky[1]*side*dark*(1-early),v.z+=night.sky[2]*side*dark*(1-early)
      const a=n===0?.886227:n===1?1.023328:n===6?-.247708:n===8?-.429043:0
      up[0]+=a*v.x;up[1]+=a*v.y;up[2]+=a*v.z
    }
    const {sun}=art
    const direct=probe?sun.intensity*this.sunward.y:0
    const white=art.snow?.value??0
    const soil=now.soil.map((c,i)=>T.MathUtils.lerp(c,[.68,.71,.76][i],Math.min(1,white)))
    light.groundSun.value.set(sun.color.r*soil[0],sun.color.g*soil[1],sun.color.b*soil[2]).multiplyScalar(direct)
    light.groundSky.value.set(up[0]*soil[0],up[1]*soil[1],up[2]*soil[2])
    light.roomTint.value.set(now.room[0]*(up[0]+.4*direct*sun.color.r),now.room[1]*(up[1]+.4*direct*sun.color.g),now.room[2]*(up[2]+.4*direct*sun.color.b))
    const blend=(target,name)=>{
      target.fromArray(now[name]).multiplyScalar(day)
      for(const [part,look] of [[dark*(1-early),night],[early,morning],[late*(1-dark)*(1-early),dusk]]){
        if(part) target.addScaledVector(name==='air'?tmp4.fromArray(look[name]):tmp3.fromArray(look[name]),part)
      }
    }
    blend(light.airShape.value,'air')
    blend(light.airTint.value,'away')
    blend(light.airGlow.value,'toward')
    light.airShape.value.x*=1+.5*wet
    light.airShape.value.z*=1+.7*wet
    light.airSun.value.copy(this.sunward)
    if(probe) light.airBeam.value.set(sun.color.r,sun.color.g,sun.color.b).multiplyScalar(sun.intensity/Math.PI)
    else light.airBeam.value.set(0,0,0)
    light.airFill.value.set(...probe?[0,0,0]:[.045,.053,.07])
  }
  release(){
    this.blank?.depthTexture.dispose()
    this.blank?.dispose()
    for(const {shadow} of [this.far,this.rear,this.cover]){
      shadow.map?.depthTexture?.dispose()
      shadow.map?.dispose()
      shadow.map=null
    }
    for(const target of [...Object.values(this.sheets??{}),...this.volumes??[]]) target.dispose()
    this.sheets=this.volumes=null
    light.skyMap.value=null
    light.skyReady.value=0
    light.sunShape.value.w=0
  }
}
const tmp3=new T.Vector3(),tmp4=new T.Vector4(),clear=new T.Color()
