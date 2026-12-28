import * as T from 'three'

// One print per chapter, shared by the lighting pass, the first-person hands
// and Low quality, which draws straight to the canvas. Row 7 is the final
// chapter after nightfall, 8 any other night outdoors, 9 the dawn after it and
// 10 the night in Spring Hollow.
//   exposure, contrast, saturation, foliage: how far greens turn to olive
//   shadow, light: tints below and above middle grey. floor: lifted blacks
//   key: the average brightness the eye drifts toward, in stops
export const grades=[
  // Spring morning at home: clean light, a little warmth, cool shade.
  {exposure:1.02,contrast:1.06,saturation:.94,foliage:.3,shadow:[.95,1.,1.07],light:[1.02,1.,.965],floor:[.0012,.0014,.002],key:-2.35},
  // Market and the march under broken cloud: neutral, a shade cooler.
  {exposure:1.02,contrast:1.08,saturation:.9,foliage:.34,shadow:[.95,1.,1.07],light:[1.01,1.,.975],floor:[.0014,.0016,.0021],key:-2.35},
  // The prison: cold stone, lamps left warm.
  {exposure:1.3,contrast:1.05,saturation:.82,foliage:0,shadow:[.88,.985,1.16],light:[1.02,1.,.95],floor:[.0016,.0021,.0033],key:-3.6},
  // Ashes: the colour has gone out of it, though not out of skin or fire.
  {exposure:1.12,contrast:1.07,saturation:.64,foliage:.6,shadow:[.96,.995,1.05],light:[1.01,1.,.975],floor:[.003,.0031,.0035],key:-2.7},
  // Manchuria: hard blue cold under a low sun.
  {exposure:1.02,contrast:1.08,saturation:.86,foliage:.44,shadow:[.9,.995,1.12],light:[1.02,1.,.955],floor:[.0014,.0019,.0026],key:-2.4},
  // Autumn mountains.
  {exposure:1.08,contrast:1.1,saturation:.82,foliage:.5,shadow:[.95,1.,1.05],light:[1.03,1.,.95],floor:[.0016,.002,.0024],key:-2.6},
  // Willow Hollow under smoke.
  {exposure:1.14,contrast:1.06,saturation:.8,foliage:.5,shadow:[.95,1.,1.06],light:[1.02,1.,.95],floor:[.0018,.0021,.003],key:-2.85},
  {exposure:1.2,contrast:1.04,saturation:.86,foliage:.5,shadow:[.92,.99,1.1],light:[1.03,1.,.93],floor:[.0018,.0021,.0035],key:-3.5},
  // Night in the hills by moonlight, and the hour before sunrise.
  {exposure:1.75,contrast:1.03,saturation:.72,foliage:.62,shadow:[.86,.985,1.2],light:[1.04,1.,.93],floor:[.0014,.0021,.0042],key:-4.1},
  {exposure:1.25,contrast:1.05,saturation:.76,foliage:.6,shadow:[.92,.99,1.11],light:[1.03,1.,.95],floor:[.0018,.0023,.0036],key:-3.1},
  // Spring Hollow: old snow and a high moon, and an hour of looking at faces.
  {exposure:2.3,contrast:1.05,saturation:.72,foliage:.62,shadow:[.9,.99,1.15],light:[1.04,1.,.93],floor:[.0014,.0021,.0038],key:-3.9}
]

// How much of the day is left, 0 to 1. Leaves and paper that glow with the
// light behind them have to go dark along with it.
export const daylight={value:1}

const vec=v=>`vec3(${v.map(n=>n.toFixed(4)).join(',')})`
const list=(type,name,pick)=>`const ${type} ${name}[${grades.length}]=${type}[${grades.length}](${grades.map(pick).join(',')});\n`

export const gradeShader=`
  ${list('vec4','gradeLevels',g=>`vec4(${[g.exposure,g.contrast,g.saturation,g.foliage].map(n=>n.toFixed(3)).join(',')})`)}
  ${list('vec3','gradeShadow',g=>vec(g.shadow))}
  ${list('vec3','gradeLight',g=>vec(g.light))}
  ${list('vec3','gradeFloor',g=>vec(g.floor))}
  // Toe, straight line and a long shoulder. Light keeps some separation up to
  // five stops over middle grey, the way negative film holds a bright window.
  vec3 filmCurve(vec3 x){
    const float foot=.2,knee=.34,top=1.02;
    vec3 toe=foot*pow(max(x,vec3(1e-5))/foot,vec3(1.22));
    vec3 shoulder=top-(top-knee)*exp(-(x-knee)/(top-knee));
    vec3 low=1.-smoothstep(vec3(0.),vec3(foot),x);
    vec3 line=mix(x,toe,low);
    return mix(line,shoulder,step(vec3(knee),x));
  }
  vec3 chapterGrade(vec3 color,int chapter,float opening){
    vec4 level=gradeLevels[chapter];
    color=max(color,vec3(0.))*level.x*opening;
    // Fresh green reads as plastic under an overcast sky. Turn it toward the
    // olive of wet grass and pine, leaving cloth, skin and fire alone.
    float leaf=max(0.,color.g-max(color.r,color.b));
    color+=vec3(.55,-.36,-.06)*leaf*level.w;
    // Dry stems glare yellow for the same reason. Wood and skin have more
    // red than green, so they pass through.
    float straw=max(0.,min(color.r,color.g)-color.b-2.2*max(0.,color.r-color.g*1.12));
    color-=vec3(.2,.22,-.08)*straw*level.w;
    float bright=dot(color,vec3(.2126,.7152,.0722));
    // Flame stays saturated however grey the chapter becomes, and skin keeps
    // more of its blood than the walls behind it.
    float ember=smoothstep(.8,1.06,color.r-color.b);
    float skin=smoothstep(.06,.3,(color.r-color.b)/max(.02,color.r))*smoothstep(1.02,1.18,color.r/max(.001,color.g))*(1.-smoothstep(2.1,3.2,color.r/max(.001,color.g)));
    float keep=mix(mix(level.z,1.,.45*skin),1.04,ember);
    color=max(vec3(0.),mix(vec3(bright),color,keep));
    color*=mix(gradeShadow[chapter],gradeLight[chapter],smoothstep(.01,.34,bright));
    color=.18*pow(color/.18,vec3(level.y));
    // Curving each channel alone would push skin toward yellow as it gets
    // brighter. Half of the result keeps the hue it came with.
    vec3 each=filmCurve(color);
    float peak=max(max(color.r,color.g),max(color.b,.0001));
    vec3 hue=color*(filmCurve(vec3(peak)).x/peak);
    // Very bright light goes white whatever colour it was.
    hue=mix(hue,vec3(max(hue.r,max(hue.g,hue.b))),.55*smoothstep(1.4,6.,peak));
    return min(mix(each,hue,.5),vec3(1.))+gradeFloor[chapter]*(1.-min(each,vec3(1.)));
  }
`

// The pupil: how many stops to open or close for this much light. It never
// makes up the whole difference, so a dark room still looks dark, but a room
// with no light in it at all can be made out after a moment.
export const eyeAdaptation=`
  const float gradeKey[${grades.length}]=float[${grades.length}](${grades.map(g=>g.key.toFixed(3)).join(',')});
  float adaptation(float metered,int chapter){
    float short_=gradeKey[chapter]-metered;
    return clamp(short_*(short_>0.?.62:.55)+.5*max(0.,short_-2.),-1.5,3.6);
  }
`

// Three only tone maps programs that draw to the canvas, so this reaches the
// hands and Low quality but never the offscreen world. The single exposure
// uniform carries the chapter in its whole part. The hands read the meter the
// world was printed with.
export function directGrade(renderer){
  const chunk=T.ShaderChunk.tonemapping_pars_fragment
  if(!chunk.includes('chapterGrade')){
    T.ShaderChunk.tonemapping_pars_fragment=chunk.replace(
      'vec3 CustomToneMapping( vec3 color ) { return color; }',
      `${gradeShader}
      ${eyeAdaptation}
      uniform highp sampler2D eyeMeter;
      uniform float eyeReady;
      vec3 CustomToneMapping(vec3 color){
        int chapter=int(toneMappingExposure);
        float opening=eyeReady>.5?exp2(adaptation(textureLod(eyeMeter,vec2(.5),0.).r,chapter)):1.;
        return chapterGrade(color,chapter,opening);
      }`)
  }
  renderer.toneMapping=T.CustomToneMapping
}
