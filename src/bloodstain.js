import * as T from 'three'

// Blood on the ground takes light away from whatever it has soaked into: a thin
// edge leaves snow pink, a deep pool leaves earth and snow nearly black. So it
// multiplies what is there instead of lying on it like paint.
export function bloodstain(shape){
  return new T.ShaderMaterial({
    uniforms:{shape:{value:shape},density:{value:0},encoded:{value:0}},
    transparent:true,depthWrite:false,
    // Keep destination alpha. The final pass reads it as puddle gloss.
    blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    vertexShader:`
      varying vec2 spot,place;
      varying float dry,range,size;
      void main(){
        vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
        spot=uv;
        place=world.xz;
        size=length(instanceMatrix[0].xyz);
        dry=instanceColor.r;
        range=distance(world.xyz,cameraPosition);
        gl_Position=projectionMatrix*viewMatrix*world;
      }
    `,
    fragmentShader:`
      uniform sampler2D shape;
      uniform float density,encoded;
      varying vec2 spot,place;
      varying float dry,range,size;
      float seed(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f*=f*(3.-2.*f);
        return mix(mix(seed(i),seed(i+vec2(1.,0.)),f.x),mix(seed(i+vec2(0.,1.)),seed(i+1.),f.x),f.y);
      }
      void main(){
        float broad=.6*noise(place*8.)+.4*noise(place*21.);
        // Grains drop out of sight before they can flicker.
        float grain=mix(.55*noise(place*58.)+.45*noise(place*133.),.5,smoothstep(4.,12.,range));
        vec2 creep=vec2(noise(place*15.+7.),noise(place*15.+61.))-.5;
        vec2 at=spot+creep*.085/max(size,.4);
        float inside=smoothstep(.5,.4,max(abs(spot.x-.5),abs(spot.y-.5)));
        // One splash, read from sharp to blurred: drops, the pool, its damp rim.
        float drops=texture2D(shape,spot+creep*.03,1.8).a;
        float pool=smoothstep(.25,1.05,texture2D(shape,at,3.1).a+.55*(grain-.5)+.45*(broad-.5));
        float rim=smoothstep(.05,.7,texture2D(shape,at,4.4).a+.5*(broad-.5)+.35*(grain-.5));
        float depth=inside*(4.4*pool*pool*(.7+.6*broad)+.42*rim+.5*drops*(.25+1.1*grain));
        float haze=density*range;
        depth*=exp(-haze*haze);
        // It browns as it dries.
        vec3 through=exp(-depth*mix(vec3(.4,2.2,2.3),vec3(.55,1.75,2.),dry));
        if(encoded>.5) through=pow(through,vec3(.4545));
        gl_FragColor=vec4(through,1.);
      }
    `
  })
}
