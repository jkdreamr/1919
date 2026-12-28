// How a horse covers the ground. The simulation needs it to keep the rider in
// the saddle and the art to put the feet down.
const {sin,abs,PI}=Math
export const saddle=1.47
// How far it goes in one stride at this speed, which sets the cadence.
export const strideOf=speed=>speed<2?1.7:speed<4.5?2.5:2.6+speed*.24
export const gaitOf=speed=>speed<2?'walk':speed<4.5?'trot':'gallop'
// Where the back is just now. The rider has to go up and down with it.
export const bounce=(speed,rolled)=>{
  const u=rolled/strideOf(speed)*2*PI
  return speed<.2?0:speed<2?.012*sin(2*u):speed<4.5?.04*abs(sin(u)):.075*sin(u+.6)
}
