import * as T from 'three'

// One grade per chapter, shared by the lighting pass, the first-person hands
// and Low quality, which draws straight to the canvas. Row 7 is the final
// chapter after nightfall, 8 any other night outdoors and 9 the dawn after it.
//   exposure, contrast, saturation, foliage: how far greens turn to olive
//   shadow, light: tints below and above middle grey. floor: lifted blacks
export const grades=[
  {exposure:1.1,contrast:1.12,saturation:.9,foliage:.34,shadow:[.95,1.,1.07],light:[1.045,1.005,.93],floor:[.0025,.003,.0045]},
  {exposure:1.12,contrast:1.12,saturation:.93,foliage:.34,shadow:[.95,.99,1.07],light:[1.015,1.,.965],floor:[.0025,.003,.004]},
  {exposure:1.25,contrast:1.06,saturation:.84,foliage:0,shadow:[.86,.98,1.2],light:[1.03,1.,.94],floor:[.0025,.0035,.006]},
  {exposure:1.2,contrast:1.12,saturation:.6,foliage:.6,shadow:[.95,.99,1.07],light:[1.01,1.,.97],floor:[.005,.0052,.006]},
  {exposure:1.08,contrast:1.12,saturation:.88,foliage:.44,shadow:[.92,1.,1.09],light:[1.03,1.,.94],floor:[.0025,.0035,.0045]},
  {exposure:1.14,contrast:1.2,saturation:.78,foliage:.62,shadow:[.96,1.,1.03],light:[1.05,1.,.93],floor:[.003,.0038,.0045]},
  {exposure:1.16,contrast:1.07,saturation:.78,foliage:.5,shadow:[.95,1.,1.07],light:[1.03,1.,.94],floor:[.003,.0036,.006]},
  {exposure:1.2,contrast:1.05,saturation:.86,foliage:.5,shadow:[.91,.99,1.12],light:[1.05,1.,.9],floor:[.003,.0036,.007]},
  // Night in the hills by moonlight, and the hour before sunrise.
  {exposure:1.5,contrast:1.06,saturation:.74,foliage:.62,shadow:[.84,.98,1.24],light:[1.06,1.,.9],floor:[.0022,.0034,.0072]},
  {exposure:1.2,contrast:1.08,saturation:.74,foliage:.6,shadow:[.9,.99,1.14],light:[1.05,1.,.93],floor:[.003,.0038,.0064]}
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
  vec3 chapterGrade(vec3 color,int chapter,float adaptation){
    vec4 level=gradeLevels[chapter];
    color=max(color,vec3(0.))*level.x*adaptation;
    // Fresh green reads as plastic under an overcast sky. Turn it toward the
    // olive of wet grass and pine, leaving cloth, skin and fire alone.
    float leaf=max(0.,color.g-max(color.r,color.b));
    color+=vec3(.55,-.36,-.06)*leaf*level.w;
    // Dry stems glare yellow for the same reason. Wood and skin have more
    // red than green, so they pass through.
    float straw=max(0.,min(color.r,color.g)-color.b-2.2*max(0.,color.r-color.g*1.12));
    color-=vec3(.34,.36,-.1)*straw*level.w;
    float light=dot(color,vec3(.2126,.7152,.0722));
    // Flame and ember stay saturated however grey the chapter becomes.
    float ember=smoothstep(.8,1.06,color.r-color.b);
    color=max(vec3(0.),mix(vec3(light),color,mix(level.z,1.04,ember)));
    color*=mix(gradeShadow[chapter],gradeLight[chapter],smoothstep(.015,.4,light));
    // Contrast pivots on middle grey, then a soft shoulder. Part of the
    // shoulder works on the peak channel so flames keep their colour.
    color=.18*pow(color/.18,vec3(level.y));
    float peak=max(max(color.r,color.g),max(color.b,.0001));
    vec3 each=min(color,vec3(.55))+.45*(1.-exp(-max(color-.55,0.)/.45));
    float rolled=min(peak,.55)+.45*(1.-exp(-max(peak-.55,0.)/.45));
    vec3 hue=color*(rolled/peak);
    return mix(each,hue,.45)+gradeFloor[chapter];
  }
`

// Three only tone maps programs that draw to the canvas, so this reaches the
// hands and Low quality but never the offscreen world. The single exposure
// uniform carries the chapter in its whole part.
export function directGrade(renderer){
  const chunk=T.ShaderChunk.tonemapping_pars_fragment
  if(!chunk.includes('chapterGrade')){
    T.ShaderChunk.tonemapping_pars_fragment=chunk.replace(
      'vec3 CustomToneMapping( vec3 color ) { return color; }',
      `${gradeShader}
      vec3 CustomToneMapping(vec3 color){
        return chapterGrade(color,int(toneMappingExposure),1.);
      }`)
  }
  renderer.toneMapping=T.CustomToneMapping
}
