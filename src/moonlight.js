// Moonlight through the high cell windows. The openings repeat every five
// metres, so the shafts are projected analytically instead of paying for a
// shadow map per window. Distances match cellFront() in cellBlock.js.
export const moonlight=`
  // Fraction of the moon visible from a point in the block. The west wall
  // faces it directly. The east windows only pass skylight.
  float moonShaft(vec3 p,float blur){
    float x=abs(p.x);
    float run=5.44-x;
    if(run<0. || p.z>2.5 || p.z<-37.5) return 0.;
    float y=p.y+run*.69-2.42;
    float d=-p.z+run*.36;
    float bay=floor(d/5.+.5);
    float across=d-bay*5.;
    float soft=.018+run*.03+blur;
    float open=(1.-smoothstep(.37-soft,.37+soft,abs(y)))*(1.-smoothstep(.79-soft,.79+soft,abs(across)));
    float bar=abs(fract(across/.203+.5)-.5)*.203;
    float bars=smoothstep(.02-soft*.35,.02+soft*.62,bar);
    float rail=smoothstep(.01,.03+soft*.6,abs(y-.124));
    float cloud=.72+.28*sin(bay*3.94+sign(p.x)*1.24);
    return open*mix(1.,bars*rail,1.-smoothstep(.08,.26,soft))*cloud*(p.x<0.?1.:.42);
  }
  // Direction toward the window.
  vec3 moonDirection(vec3 p){
    return normalize(vec3(sign(p.x),.69,-.36));
  }
`
