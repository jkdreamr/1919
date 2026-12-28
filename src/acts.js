// What a body does when it is neither walking nor fighting. Missions set
// a.pose (or a.activity) to one of these names and the rig does the rest.
//
// Hands are wrists. [side, up, forward] is measured in metres from the
// ground between the feet, with side positive to the person's own left, so a
// hand that works at a pot stays at the pot while the back bends.
const {PI,sin,cos,min,max}=Math
const clamp=(x,a=0,b=1)=>max(a,min(b,x))
const smooth=(x,a,b)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
const blend=(a,b,t)=>a+(b-a)*t
const mix=(a,b,t)=>a.map((value,i)=>blend(value,b[i],t))
const turn=(t,rate,offset=0)=>((t*rate+offset)%1+1)%1
// Something done now and then, for a while, instead of in a loop.
const sometimes=(t,every,length,ease=.3)=>{
  const at=t%every
  return smooth(at,0,ease)*(1-smooth(at,length-ease,length))
}

// The knife on the board, for whoever makes the sound of it.
export const chopAt=turned=>Math.abs(sin(turned*PI*1.3))

// kneel: sits back on the heels. still: only while standing in place.
// sling: needs both hands, so a rifle goes on the back.
// rifle: held in the right fist only. Where the butt is, and which way the muzzle points.
export const acts={
  // Pressing on a wound, or winding a bandage round it.
  tend:{kneel:1,still:1,sling:1,play(s,t,{at}){
    const [x,y,z]=at??[0,.2,.52]
    const press=sin(t*2.7),wind=turn(t,.55)*2*PI
    s.bow=.66+.03*press
    s.nod=.12
    s.look=.1*sin(t*.4)
    s.right=[x-.07+.045*cos(wind),y+.1+.05*max(0,sin(wind)),z-.07]
    s.left=[x+.08,y+.075+.012*press,z-.06]
    s.grip=[.62,.3]
  }},
  // One hand stays on him. The other holds the grief in.
  grieve:{kneel:1,still:1,sling:1,sorrow:1,play(s,t,{at}){
    const [x,y,z]=at??[-.06,.2,.5]
    const sob=max(0,sin(t*5.3))*sometimes(t+3,5.2,2.6)
    s.bow=.62+.05*sob
    s.nod=.34+.05*sob
    s.lean=.05
    s.right=[x*.8-.03,y+.08,z-.05]
    s.left=[.05,.52+.02*sob,.4]
    s.grip=[.2,.55]
  }},
  // Bent over a child in her lap, with the cloth against her face.
  enfold:{kneel:1,still:1,sling:1,sorrow:1,play(s,t,{held}){
    const rock=sin(t*1.25),sob=max(0,sin(t*5.1))*sometimes(t+1,6.1,2.8)
    s.bow=.5+.035*rock+.04*sob
    s.nod=.5+.05*sob
    s.look=.3
    s.lean=.05
    s.right=[-.2,.36+.012*rock,.36]
    s.left=[.13,.4+.012*rock,.37]
    s.grip=[.5,.42]
    s.props=[{...held,at:[.03,.43+.012*rock,.35+.02*rock],turn:-PI/2-.12,tilt:.16}]
  }},
  // Kneeling beside somebody who can't be comforted, one hand on her back.
  console:{kneel:1,still:1,sling:1,sorrow:1,play(s,t){
    const pat=max(0,sin(t*1.9))*sometimes(t,7.3,3.4,.6)
    s.bow=.34
    s.nod=.3
    s.look=-.1
    s.right=[-.02,.72+.03*pat,.5]
    s.left=[.09,.36,.27]
    s.grip=[.12,.4]
    s.palms=-.9
  }},
  // Both hands over her face, turned from what she can't look at.
  weep:{kneel:1,still:1,sling:1,sorrow:1,play(s,t){
    const sob=max(0,sin(t*5.7))*sometimes(t+2,4.9,2.9)
    s.bow=.58+.05*sob
    s.nod=.4+.05*sob
    s.right=[-.07,.66+.02*sob,.4]
    s.left=[.06,.65+.02*sob,.41]
    s.grip=[.12,.12]
    s.palms=-.6
  }},
  // On his feet with his head down, one hand over the other.
  bowed:{still:1,sling:1,sorrow:1,play(s,t,{hip}){
    const breath=sin(t*1.1)
    s.bow=.17+.01*breath
    s.nod=.42+.05*sometimes(t,7.7,2.6,.7)
    s.look=.08*sin(t*.23)
    s.right=[-.035,hip+.03,.22]
    s.left=[.05,hip+.01,.24]
    s.grip=[.4,.4]
    s.palms=-1.2
  }},
  // Down behind a field wall. Not one of them looks over it for long.
  hide:{kneel:1,still:1,sling:1,play(s,t,{held}){
    const peek=sometimes(t,8,1.7,2),jar=(held?.kind??held)==='jar'
    s.bow=.6-.2*peek
    s.lean=.04
    s.nod=.16-.42*peek
    s.look=.3*sometimes(t,6.5,2,1)-.3*sometimes(t,9.5,2,4)
    s.right=jar?[-.2,.27,.42]:[-.2,.055,.47]
    s.left=jar?[.2,.25,.43]:[.17,.06+.24*peek,.45]
    s.grip=jar?[.3,.3]:[.15,.2]
    if(jar) s.props=[{kind:'jar',at:[0,0,.52]}]
  }},
  // Down on the knees with the forehead almost on the ground and both arms
  // over the head. The hands of a body like this are given from the chest.
  cower:{kneel:1,still:1,sling:1,play(s,t,{phase=0}){
    const peek=sometimes(t,7.4,1.5,.5),breath=sin(t*5.6),jump=sometimes(t,2.9,.32,.08)
    s.chest=1
    s.bow=1.12+.1*sin(phase*3)-.3*peek+.022*breath+.05*jump
    s.lean=.05*sin(phase*2)
    s.nod=.42-.72*peek+.1*jump
    s.look=.42*peek*(sin(phase*5+t*.13)>0?1:-1)
    const lift=.05*peek-.012*breath
    s.right=[-.06,.735-lift,.03+.1*peek]
    s.left=[.05,.69-lift,.055+.1*peek]
    s.grip=[.42,.36]
  }},
  // Hands flat over both ears and the eyes shut.
  ears:{kneel:1,still:1,sling:1,play(s,t,{phase=0}){
    const rock=sin(t*2.1),breath=sin(t*6.4)
    s.chest=1
    s.bow=.66+.05*rock+.018*breath
    s.lean=.03*sin(t*1.3+phase)
    s.nod=.5+.03*rock
    s.right=[-.125,.655,.06]
    s.left=[.125,.65,.06]
    s.grip=[.1,.1]
  }},
  // Round somebody smaller, with her own back to the noise.
  shield:{kneel:1,still:1,sling:1,play(s,t,{phase=0}){
    const back=sometimes(t,5.7,1.3,.35),breath=sin(t*5)
    s.chest=1
    s.bow=.62+.02*breath-.08*back
    s.twist=.12*back
    s.nod=.4-.42*back
    s.look=.8*back*(sin(phase*4)>0?1:-1)
    s.right=[-.1,.18+.008*breath,.36]
    s.left=[.07,.3+.008*breath,.33]
    s.grip=[.4,.4]
  }},
  // Running bent over, with one arm across the head as if that would help.
  dash:{play(s,t,{moving=0,pace=0,phase=0}){
    const left=sin(phase*7)>0,trip=sometimes(t,2.6,.5,.12)*moving
    s.chest=1
    s.bow=.5+.16*trip+.03*sin(2*pace)
    s.crouch=.075+.05*trip
    s.lean=.05*sin(pace)
    s.nod=-.06+.2*trip
    s.look=.5*sometimes(t,3.1,.6,.18)*(left?1:-1)
    s[left?'left':'right']=[(left?1:-1)*.035,.73+.02*sin(2*pace),.05]
    s.grip=[.4,.4]
  }},
  // One arm out for the back of a coat.
  snatch:{play(s,t){
    s.chest=1
    s.bow=.34+.03*sin(t*11)
    s.crouch=.04
    s.nod=-.2
    s.left=[.06,.34+.02*sin(t*13),.5]
    s.grip=[null,.75]
  }},
  // Her wrist in his left fist and the rifle in the right. It goes up past his
  // ear, butt first, and comes down where somebody's face is.
  seize:{play(s,t,{at,raise=0,blow=0,open=0}){
    const heave=sin(t*3.1),swing=max(raise,blow)
    s.bow=.16-.16*raise+.34*blow+.3*open*(1-blow)+.03*heave
    s.lean=.05*heave+.16*open
    s.crouch=.06+.05*blow+.06*open
    s.twist=-.12-.42*raise+.1*blow+.45*open*(1-blow)
    s.nod=-.06+.3*open
    s.look=-.3*(1-open)-.25*swing
    s.left=at??[.3,1.06,.42]
    const low=[-.36,.8,.08,-.42,.88,-.2],high=[-.33,1.42,.1,-.1,.52,-.85],out=[-.47,1.47,.6,.28,.18,-.94]
    s.rifle=mix(mix(low,high,raise),out,blow)
    s.right=[0,1,2].map(i=>s.rifle[i]+.26*s.rifle[i+3])
    s.grip=[.95,.95]
  }},
  // The whole of her leaning away from the wrist he has got.
  resist:{play(s,t,{slack=0}){
    const tug=max(0,sin(t*4.4)),pry=sin(t*9)
    s.bow=-.2-.12*tug
    s.crouch=.12+.03*tug
    s.twist=-.3
    s.nod=.2
    s.look=-.5+.7*sometimes(t,2.6,.8,.2)
    s.right=[-.24,1.07+.02*tug,.4-.05*tug]
    s.left=[-.12+.02*pry,1.11+.015*pry,.27-.05*tug]
    s.grip=[.85,.7-.3*slack]
  }},
  // Hanging round a man's neck from behind.
  grapple:{sling:1,play(s,t,{at,also}){
    const pull=sin(t*3.7)
    s.bow=.2+.07*pull
    s.lean=.08*sin(t*2.3)
    s.crouch=.05+.04*max(0,pull)
    s.nod=.1
    s.right=at??[-.17,1.4,.42]
    s.left=also??[.17,1.4,.42]
    s.grip=[.9,.9]
  }},
  // Somebody on his back and only one hand to get him off with.
  buck:{play(s,t){
    const heave=sin(t*4.1)
    s.bow=.42+.16*heave
    s.twist=.4*sin(t*2.7)
    s.lean=.12*sin(t*3.3)
    s.crouch=.12+.05*heave
    s.nod=-.2
    s.look=.5*sin(t*2.7)
    s.rifle=[-.42,.7,.14,-.1,.9,.42]
    s.right=[-.446,.934,.25]
    s.left=[.1,1.42,.16]
    s.grip=[.95,.9]
  }},
  // A knee in his side and both hands on him, so that he stays where he is.
  pin:{kneel:1,still:1,sling:1,play(s,t,{phase=0}){
    const press=.5+.5*sin(t*2.2)
    s.bow=.7+.05*press
    s.nod=-.1-.5*sometimes(t+phase,5,1.6)
    s.look=.4*sometimes(t+phase,5,1.6)
    s.right=[-.17,.3-.02*press,.52]
    s.left=[.15,.27+.02*press,.55]
    s.grip=[.5,.5]
  }},
  // In the saddle, both hands on the reins, up on the stirrups at a gallop.
  // pull is how hard the horse is being held in.
  ride:{sling:1,play(s,t,{pull=0,gallop=0,beat=0,reach=0}){
    s.astride=1
    s.chest=1
    s.bow=.1+.34*gallop-.26*pull+.05*gallop*sin(beat)+.3*reach
    s.nod=-.04-.2*gallop+.1*pull
    s.lean=.03*sin(beat*.5)-.24*reach
    const give=.05*gallop*sin(beat+.8)
    s.right=reach?[-.44,.14-.2*reach,.36]:[-.075,.2-.03*pull,.36+give-.1*pull]
    s.left=[.075,.21,.37+give-.12*pull]
    s.grip=[.8,.8]
  }},
  // Come here, now. The whole arm goes over and pulls in to the chest.
  wave:{play(s,t){
    const swing=turn(t,1.5),over=swing<.42?smooth(swing,0,.42):1-smooth(swing,.42,1)
    s.bow=.16+.07*over
    s.lean=.1
    s.crouch=.035
    s.nod=-.1
    s.left=mix([.42,1.66,.13],[.12,1.16,.36],over)
    s.left[0]+=.13*sin(PI*over)
    s.grip=[null,.12]
  }},
  // Sitting with the wrists tied in front of him.
  bound:{kneel:1,still:1,play(s,t){
    const pull=sometimes(t,7,1.6,.4)*sin(t*11)
    s.bow=.24
    s.nod=.32-.2*sometimes(t+2,9,3)
    s.look=.3*sometimes(t+2,9,3)*sin(t*.7)
    s.right=[-.035-.006*pull,.33,.29+.012*pull]
    s.left=[.035+.006*pull,.345,.3-.012*pull]
    s.grip=[.8,.8]
    s.props=[{kind:'cord',at:[0,.35,.33]}]
  }},
  // Walking on the rope, with his wrists together in front of him.
  tied:{play(s,t,{moving=0,pace=0,phase=0}){
    const bob=.012*moving*cos(2*pace),glance=sometimes(t+phase*3,9,2.4)
    s.bow=.12
    s.nod=.24-.2*glance
    s.look=.45*glance*sin(t*.4+phase)
    s.right=[-.034,.955+bob,.27]
    s.left=[.034,.97+bob,.28]
    s.grip=[.75,.7]
    s.props=[{kind:'cord',at:[0,.945+bob,.27]}]
  }},
  // On his knees with both hands where everybody can see them.
  yield:{kneel:1,still:1,sling:1,play(s,t){
    const shake=.008*sin(t*17)
    s.bow=.1
    s.nod=.2-.16*sometimes(t,6,2.4)
    s.look=.3*sometimes(t,6,2.4)*sin(t*.8)
    s.right=[-.27+shake,1.04+.02*sin(t*1.3),.12]
    s.left=[.27+shake,1.06+.02*sin(t*1.1+1),.12]
    s.grip=[.05,.05]
  }},
  // Both palms out at a barrel that is pointing the wrong way.
  palms:{sling:1,play(s,t){
    const shake=.007*sin(t*15)
    s.bow=-.07
    s.crouch=.05
    s.nod=.06
    s.right=[-.25+shake,1.27+.015*sin(t*1.7),.34]
    s.left=[.25+shake,1.3+.015*sin(t*1.7+1),.33]
    s.grip=[.04,.04]
    s.palms=1
  }},
  // Walking backwards with a man's weight on both hands.
  drag:{sling:1,play(s,t,{at,also,low=0,moving=0,pace=0}){
    const heave=moving*max(0,sin(2*pace-.4))
    s.kneel=low
    // Pinned, he takes the head into his lap and folds himself over it.
    s.bow=blend(.86,.6,low)+.07*heave
    s.crouch=blend(.17,0,low)
    s.lean=.05*moving*sin(pace)
    // He checks the way behind him, then the boy's face again.
    const back=moving*(1-low)*sometimes(t,2.3,1.3,.35)
    s.look=1.05*back
    s.nod=-.34*back+.05-.12*low
    const [x,y,z]=at??[-.17,.52,.38],[u,v,w]=also??[.17,.52,.38]
    s.right=[x,y+.02*heave,z-.03]
    s.left=[u,v+.02*heave,w-.03]
    s.grip=[.88,.88]
  }},
  // Both fists on somebody else's door, and a look back at the street.
  pound:{still:1,play(s,t){
    const beat=turn(t,2.35),left=beat<.5?sin(beat*2*PI):0,right=beat>=.5?sin((beat-.5)*2*PI):0
    const back=sometimes(t+1,2.7,.8,.2)
    s.bow=.1-.03*(left+right)
    s.crouch=.03
    s.twist=.07*(left-right)
    s.look=1.05*back
    s.nod=-.06
    s.left=[.15,1.42+.09*left,.4-.16*left]
    s.right=[-.15,1.42+.09*right,.4-.16*right]
    s.grip=[.95,.95]
  }},
  // The man being dragged. Shoulders off the ground, boots trailing.
  dragged:{play(s,t,{moving=0,pace=0,sore=1,low=0}){
    const jolt=moving*sin(2*pace)
    s.trail=1
    s.raise=blend(.86,.5,low)+.03*jolt
    s.lean=.05*moving*sin(pace)
    s.nod=-.12+.05*jolt-.1*sometimes(t,4.1,1.4)
    s.look=sore*.18
    s.sore=sore
    const own=sore>0?'left':'right',free=sore>0?'right':'left'
    s[own]=[sore*.12,.235+.01*jolt,-.4]
    // Hangs on to the sleeve that is pulling him.
    s[free]=[-sore*.2,.66-.12*low,-.92]
    s.grip=[.72,.72]
  }},
  cook:{kneel:1,still:1,sling:1,play(s,t){
    const round=t*2.6,taste=sometimes(t,8.5,2.1,.55)
    s.bow=.34-.16*taste
    s.nod=.26-.1*taste
    s.twist=-.05*cos(round)
    s.right=mix([-.06+.085*cos(round),.5,.42+.07*sin(round)],[-.04,.66,.33],taste)
    s.left=[.24,.33,.36+.02*sin(t)]
    s.grip=[.9,.75]
    s.props=[{kind:'cauldron',at:[0,0,.62]},{kind:'ladle',hand:'right',lean:blend(-.35,2.1,taste)}]
  }},
  // A long paddle in a camp kettle, worked with the back.
  stir:{still:1,sling:1,play(s,t){
    const round=t*2.1,x=.12*cos(round),z=.1*sin(round)
    s.bow=.32+.06*sin(round)
    s.twist=.1*cos(round)
    s.crouch=.04
    s.nod=.12
    s.right=[-.09+x*.8,1.08,.33+z*.7]
    s.left=[.05+x,.86,.4+z]
    s.grip=[.95,.95]
    s.props=[{kind:'kettle',at:[0,0,.66]},{kind:'paddle',from:'right',to:'left'}]
  }},
  wash:{kneel:1,still:1,sling:1,play(s,t){
    const scrub=t*9.5,rinse=sometimes(t,6.3,1.7,.45)
    s.bow=.52-.1*rinse
    s.nod=.2
    s.right=mix([-.02+.045*cos(scrub),.3,.43+.035*sin(scrub)],[-.15,.26,.42],rinse)
    s.left=[.12,.27+.09*rinse,.42]
    s.grip=[.55,.72]
    s.props=[{kind:'basin',at:[0,0,.57]},{kind:'bowl',hand:'left',lean:.5+.8*rinse,empty:true}]
  }},
  // Beating clothes on a stone. age is how long ago the last blow fell, so
  // that what is heard is what is seen.
  launder:{kneel:1,still:1,sling:1,play(s,t,{age=.6}){
    const up=smooth(age,.05,.42)*(1-smooth(age,1.13,1.3)),turned=smooth(age,.34,.6)*(1-smooth(age,.8,1.05))
    s.bow=.46-.13*up
    s.nod=.22+.05*up
    s.right=[-.15+.02*up,.235+.4*up,.36-.1*up]
    s.left=[.15-.05*turned,.2+.045*turned,.46+.03*turned]
    s.grip=[.95,.5]
    s.props=[{kind:'beater',hand:'right',lean:1.62-1.55*up,roll:.16}]
  }},
  // Both hands in the tub, where nobody can see what is on them.
  rinse:{kneel:1,still:1,sling:1,play(s,t){
    const rub=t*5.2,pause=sometimes(t,5.7,1.4,.4)
    s.bow=.5
    s.nod=.26-.14*pause
    s.look=.18*pause
    s.right=[-.075+.035*cos(rub)*(1-pause),.25,.44+.03*sin(rub)*(1-pause)]
    s.left=[.075-.035*cos(rub)*(1-pause),.25,.45-.03*sin(rub)*(1-pause)]
    s.grip=[.6,.6]
  }},
  // Brush strokes run down the page, column after column to the left.
  write:{kneel:1,still:1,sling:1,play(s,t){
    const column=Math.floor(t/2.4),down=turn(t,1/2.4)
    const lift=smooth(down,.82,.9)*(1-smooth(down,.94,1))
    const think=sometimes(t,13,2.6,.5)
    s.bow=.4-.1*think
    s.nod=.36-.24*think
    s.look=.1*think
    s.right=[-.1+.028*(column%5)+.006*sin(t*21),.31+.05*lift+.09*think,.49-.13*min(1,down/.82)+.008*sin(t*17)]
    s.left=[.16,.265,.42]
    s.grip=[.86,.16]
    s.props=[{kind:'desk',at:[0,0,.53]},{kind:'roster',at:[0,.215,.53]},{kind:'brush',hand:'right',lean:-.2}]
  }},
  // Works while walking. The load rides against the chest.
  carry:{sling:1,play(s,t,{moving=0,pace=0,low=0}){
    const sway=.012*moving*sin(pace),settle=.014*moving*cos(2*pace)-.16*low
    s.bow=-.1+.3*low
    s.crouch=.03+.2*low
    s.nod=.08
    s.right=[-.2+sway,.965+settle,.29]
    s.left=[.21+sway,.985+settle,.28]
    s.grip=[.3,.3]
    s.props=[{kind:'sack',at:[sway,1.005+settle,.31]}]
  }},
  hammer:{still:1,sling:1,play(s,t){
    // Four blows, then a look along the board.
    const beat=turn(t,1.35),rest=sometimes(t,3.9,.95,.25)
    const up=(beat<.62?smooth(beat,0,.62):1-smooth(beat,.62,.8))*(1-rest)
    const knock=(1-rest)*max(0,sin(PI*clamp((beat-.78)/.2)))
    s.bow=.46-.08*up
    s.crouch=.1
    s.twist=.16*up
    s.nod=.02+.05*knock
    s.look=.25*rest
    s.right=mix([-.07,.86,.4],[-.24,1.3,.17],up)
    s.left=[.07,.82,.42]
    s.grip=[.96,.7]
    s.props=[{kind:'hammer',hand:'right',lean:blend(1.4,-.35,up)},{kind:'post',at:[0,0,.6]}]
  }},
  // Lies on the back with the hands together and the face turned away.
  sleep:{still:1,lie:1,play(s,t,{phase=0}){
    s.chest=1
    s.look=.42*(sin(phase)>0?1:-1)
    s.nod=.12
    s.right=[-.03,.15,.16+.006*sin(t*1.5)]
    s.left=[.05,.2,.175+.006*sin(t*1.5)]
    s.grip=[.4,.4]
  }},
  // Flat on his front with his chin up, and only his eyes moving.
  prone:{still:1,lie:1,front:1,sling:1,play(s,t,{phase=0}){
    s.chest=1
    s.nod=-.62-.1*sometimes(t+phase*3,7,2)
    s.look=.4*sometimes(t+phase*3,7,2)*(sin(phase*9)>0?1:-1)
    s.right=[-.2,.44,.2]
    s.left=[.19,.4,.21]
    s.grip=[.15,.2]
  }},
  // In the water with his arms over the edge of the ice. `low` is how far they
  // have pulled him: the further, the flatter he lies on it.
  afloat:{sling:1,play(s,t,{phase=0,low=0,size=1}){
    const shake=.01*sin((t+phase)*37),ice=1.02-.42*low+.05/size,slip=.05*sometimes(t+phase,3.1,.9,.25)
    s.bow=.16+1.02*low
    s.nod=-.12-.5*low
    s.look=.12*sin(t*.7+phase)
    s.right=[-.23+shake,ice,.46+.24*low-slip]
    s.left=[.27+shake,ice,.43+.29*low]
    s.grip=[.25,.25]
  }},
  // Out of the water: on his knees and elbows, all of him shaking.
  soaked:{kneel:1,sling:1,play(s,t,{phase=0}){
    const shake=.011*sin((t+phase)*38)*(.55+.45*sometimes(t+phase,2.3,1.2,.3)),cough=sometimes(t+phase,5.3,.8,.15)
    s.bow=.74+.16*cough+shake
    s.nod=.3+.2*cough
    s.lean=.03*sin(t*1.1)+shake
    s.right=[.09+shake,.4,.2]
    s.left=[-.08+shake,.33,.23]
    s.grip=[.7,.7]
  }},
  // Kneeling at somebody's feet, to get some feeling back into them.
  rub:{kneel:1,still:1,sling:1,play(s,t,{phase=0}){
    const rub=sin(t*9),up=sometimes(t+phase,6.4,2.6,.4)
    s.bow=.42-.12*up+.02*rub
    s.nod=.3-.42*up
    s.right=[-.07,.24+.012*rub,.5+.05*rub]
    s.left=[.07,.24-.012*rub,.5-.05*rub]
    s.grip=[.5,.5]
  }},
  // His name in the snow, with one finger.
  scrawl:{kneel:1,still:1,sling:1,play(s,t){
    const along=turn(t,.2),dip=max(0,sin(t*6.5))
    s.bow=.58
    s.nod=.34
    s.right=[-.16+.24*along+.02*sin(t*9),.05+.04*dip,.44+.03*sin(t*7)]
    s.left=[.17,.24,.33]
    s.grip=[.55,.3]
  }},
  // Holding something out in front, to look at it or to give it away.
  hold:{sling:1,play(s,t,{hip,held,moving=0,pace=0,phase=0}){
    const kind=held?.kind??held,sway=.012*moving*sin(2*pace)
    const wide={roster:.15,letter:.075,handbill:.085,packet:.07,bowl:.075,jacket:.17,slate:.12,sack:.19,basket:.15,basin:.18,jar:.18,armful:.17,stallSieve:.16}[kind]
    s.nod=.16*(1-.6*moving)
    if(wide){
      // Sitting down with it, he eats.
      const sip=held?.rice && hip<.6?sometimes(t+phase*3,6.7,2.2,.55):0
      const y=hip+(kind==='jacket'||wide>.16?.12:.2)+sway+.17*sip,z=(kind==='jacket'||wide>.16?.33:.3)-.13*sip
      s.nod+=.1*sip
      s.right=[-wide-.02,y,z]
      s.left=[wide+.02,y,z]
      s.grip=[.55,.55]
      s.props=[{...(held.kind?held:{kind}),at:[0,y-(kind==='bowl'?.03:.01),z+.07],...sip && {tilt:-.55*sip},...['roster','letter','packet','handbill','slate'].includes(kind) && {turn:PI,tilt:.55},...kind==='armful' && {turn:PI/2,tilt:.12}}]
    }else{
      s.right=[-.13,hip+.22+sway,.31]
      s.grip=[.85,null]
      s.props=[{...(held.kind?held:{kind}),hand:'right',lean:.35,roll:kind==='chalk'?.9:0}]
    }
  }},
  // A live hen against his chest, one arm under her and a hand over her wings.
  hen:{sling:1,play(s,t,{moving=0,pace=0}){
    const sway=.008*moving*sin(2*pace),fuss=sometimes(t,4.3,.9,.2)
    s.bow=-.04
    s.nod=.14*sometimes(t+2,5.9,2.1,.5)+.1*fuss
    s.look=-.12*fuss
    s.right=[-.115,1.15+sway+.012*fuss*sin(t*21),.33]
    s.left=[.085,1.035+sway,.3]
    s.grip=[.3,.36]
    s.palms=-.5
  }},
  // Rinsing bowls and throwing them to somebody. age runs from before the
  // throw, while he is still bent over the tub, to after it.
  fling:{still:1,sling:1,play(s,t,{age=-1}){
    const down=age<0?1-smooth(age,-.5,-.14):smooth(age,.4,.8)
    const out=smooth(age,-.02,.15)*(1-smooth(age,.22,.5)),back=smooth(age,-.2,-.04)*(1-out)*(1-down),scrub=t*9
    s.bow=.1+.62*down-.1*out
    s.crouch=.2*down+.05*back
    s.nod=.24*down-.1*out
    s.right=mix([-.09,1.08-.16*back+.42*out,.36-.08*back+.2*out],[-.05+.03*cos(scrub),.5+.02*sin(scrub),.55],down)
    s.left=mix([.09,1.08-.16*back+.42*out,.36-.08*back+.2*out],[.11,.5,.55],down)
    s.grip=[.5+.1*down-.4*out,.5-.4*out]
    if(age<.07 || down>.5) s.props=[{kind:'bowl',empty:true,at:mix([0,1.06-.16*back+.42*out,.45-.08*back+.2*out],[.03,.47,.62],down),tilt:.7*down-.5*out}]
  }},
  // A board held out at chest height until somebody takes it off him.
  // One end of something long, on the right shoulder.
  shoulder:{sling:1,play(s,t,{moving=0,pace=0}){
    const jolt=.012*moving*cos(2*pace)
    s.bow=.06
    s.lean=.05
    s.crouch=.025
    s.nod=.05
    s.look=-.12
    s.right=[-.19,1.5+jolt,.25]
    s.left=[.2,1.02+jolt,.1+.12*moving*sin(pace)]
    s.grip=[.75,.3]
  }},
  hoist:{still:1,sling:1,play(s,t){
    const sag=.02*sometimes(t,6,2,.7)+.004*sin(t*2.3)
    s.nod=.1
    s.look=.1*sometimes(t+2,9,2.4,.6)
    s.right=[-.33,.93-sag,.31]
    s.left=[.33,.93-sag*.6,.31]
    s.grip=[.8,.8]
  }},
  // A clerk at his work: looks up at a face, down at the page, and writes.
  note:{play(s,t,{hip,moving=0,pace=0}){
    const up=max(sometimes(t,9,3.2,1),moving),sway=.01*moving*sin(2*pace)
    s.nod=.4-.36*up
    s.look=.12*sometimes(t,17,3,2)
    s.left=[.05,hip+.27+sway,.27]
    s.right=[-.045+.012*sin(t*1.4)-.05*up,hip+.325+.006*sin(t*19)*(1-up)-.05*up+sway,.285+.01*sin(t*13)*(1-up)]
    s.grip=[.8,.5]
    s.props=[{kind:'notebook',at:[.045,hip+.265+sway,.325],turn:PI,tilt:.5},{kind:'pencil',hand:'right',lean:-.5,roll:-.3}]
  }},
  // Reading a list to a village through a roll of paper.
  announce:{play(s,t,{hip,moving=0}){
    const rest=sometimes(t,11,2.4,3)
    s.nod=.02+.2*rest
    s.right=[-.1-.03*rest,hip+.565-.24*rest,.3]
    s.left=[.12,hip+.22,.27]
    s.grip=[.8,.6]
    s.props=[{kind:'megaphone',hand:'right',lean:1.42-.5*rest},{kind:'notebook',at:[.115,hip+.225,.325],turn:PI,tilt:.55}]
  }},
  // 어깨춤. The arms float and the shoulders do the dancing. For everybody who
  // makes or follows music, age is how long ago the last beat fell.
  dance:{play(s,t,{hip,age=0,phase=0}){
    const drop=cos(age/.3*PI)*.5+.5,sway=sin(t*2.62),high=.5+.5*sin(t*1.31),flick=.05*drop
    s.crouch=.02+.055*drop
    s.lean=.1*sway
    s.twist=.2*sin(t*1.31)
    s.nod=-.04+.05*drop
    s.look=.25*sway
    s.right=[-.52+.12*high,hip+.28+.34*high+flick,.16+.12*high]
    s.left=[.52-.12*(1-high),hip+.28+.34*(1-high)+flick,.16+.12*(1-high)]
    s.grip=[.2,.2]
  }},
  clap:{play(s,t,{hip,age=0}){
    const open=smooth(age,0,.24)*(1-smooth(age,.34,.6))
    s.crouch=.012+.02*(1-open)
    s.lean=.035*sin(t*2.62)
    s.nod=.02+.03*(1-open)
    for(const [side,k] of [['right',-1],['left',1]]) s[side]=[k*(.035+.15*open),hip+.36+.02*open,.33]
    s.grip=[.05,.05]
  }},
  // A flag held up in the left fist, and the other hand saying: come on, come on.
  greet:{play(s,t){
    const wave=sin(t*3.1),call=sometimes(t,5.2,2.6,.35),flap=.5+.5*sin(t*7)
    s.lean=.05*wave
    s.crouch=.012+.012*sin(t*6.2)
    s.nod=-.04
    s.left=[.3+.11*wave,1.6+.03*cos(t*6.2),.2]
    s.right=mix([-.24,.9,.08],[-.3,1.2+.12*flap,.36-.08*flap],call)
    s.grip=[.2,.95]
  }},
  // A drum on a strap round the neck, struck on his right.
  drum:{sling:1,play(s,t,{hip,age=0}){
    const up=smooth(age,.05,.3)*(1-smooth(age,.46,.6)),y=hip+.13
    s.bow=.05-.03*up
    s.lean=.05*sin(t*2.62)
    s.crouch=.015+.03*(1-up)
    s.nod=.1*(1-up)
    s.look=.18*sin(t*.7)
    s.right=[-.31-.13*up,y+.05+.26*up,.27]
    s.left=[.24,y+.1,.27]
    s.grip=[.9,.2]
    s.props=[{kind:'buk',at:[.06,y,.31]},{kind:'mallet',hand:'right',lean:.1,roll:-1.5+1.1*up}]
  }},
  gong:{sling:1,play(s,t,{hip,age=0}){
    const u=(age%.3)/.3,up=smooth(u,.1,.5)*(1-smooth(u,.7,1))
    s.lean=.07*sin(t*2.62)
    s.crouch=.015+.025*(1-up)
    s.look=.2*sin(t*.9+1)
    s.left=[.17,hip+.4+.02*sin(t*2.62),.32]
    s.right=[-.13-.09*up,hip+.3+.05*up,.33]
    s.grip=[.85,.6]
    s.props=[{kind:'gong',hand:'left'},{kind:'mallet',small:true,hand:'right',lean:.05,roll:-1.25+.5*up}]
  }},
  // Round and round, for as long as it takes. turned is where the pole has got to.
  // Noodles, out of sight of the soup: rolled out, folded, cut, laid aside.
  // turned is how many seconds of it are done. A strip takes sixteen.
  dough:{still:1,sling:1,play(s,t,{turned=0}){
    const c=turned%16,rolling=c<7,cut=c>8.4 && c<13.4,fold=smooth(c,7,7.6)*(1-smooth(c,8,8.4)),lay=smooth(c,13.4,14.4)*(1-smooth(c,15.2,16))
    const push=sin(turned*4.6),up=chopAt(turned),glance=sometimes(t,7.5,1.7,.4),x=-.13+.2*clamp((c-8.4)/5)
    s.bow=.34+(rolling?.05*push:0)-.08*glance
    s.nod=.24-.3*glance
    s.look=.12*glance
    s.crouch=.02
    s.right=rolling?[-.19,.855,.55+.1*push]:cut?[x,.85+.06*up,.4]:[-.12+.1*fold+.3*lay,.845+.07*fold+.05*sin(PI*lay),.62-.16*fold]
    s.left=rolling?[.19,.855,.55+.1*push]:cut?[x+.12,.835,.5]:[.12-.05*fold+.16*lay,.845+.07*fold+.05*sin(PI*lay),.62-.16*fold]
    s.grip=rolling?[.75,.75]:cut?[.95,.35]:[.4,.4]
    s.props=rolling?[{kind:'stallPin',at:[0,.808,.6+.1*push]},{kind:c<2.4?'stallLump':'stallSheet',at:[0,.782,.6]}]:
      [...cut?[{kind:'knife',hand:'right',lean:PI/2+.12*up}]:[],{kind:c>12?'stallNest':'stallSlab',at:[c>13.4?.02+.2*lay:0,.782+.04*sin(PI*lay),.58]},
        ...cut && c>10.4?[{kind:'stallNest',at:[-.17,.782,.6]}]:[]]
  }},
  turnspit:{still:1,sling:1,play(s,t,{turned=0}){
    const hot=sometimes(t,9,2.2,.5)
    s.bow=.2
    s.nod=.12-.1*hot
    s.look=.55*hot
    s.crouch=.03
    s.right=[-.15*cos(turned),.93+.15*sin(turned),.4]
    s.left=[.26,1.02,.12]
    s.grip=[.9,.5]
  }},
  peel:{kneel:1,still:1,sling:1,play(s,t){
    const cut=turn(t,1.15),pull=smooth(cut,0,.6)*(1-smooth(cut,.7,1))
    s.bow=.24
    s.nod=.42
    s.right=[-.075+.02*pull,.43-.03*pull,.4-.1*pull]
    s.left=[.055,.42,.36]
    s.leftTurn=2*PI*Math.floor(t*1.15)*.13
    s.grip=[.9,.72]
    s.props=[{kind:'radish',hand:'left',lean:1.2,roll:.3},{kind:'knife',hand:'right',lean:.25,roll:-1.35},{kind:'basket',at:[.02,0,.52]}]
  }},
  // Palms to the fire, then rubbed together, then breathed on.
  warm:{still:1,sling:1,play(s,t,{hip,phase=0}){
    const time=t+phase*3,rub=sometimes(time,7.4,2.2),blow=sometimes(time+3,11,2,.5)
    const y=hip+.2
    const palms=side=>[side*.13,y+.012*sin(time*1.3),.5]
    const rubbed=side=>[side*.035,y+.08,.36+side*.028*sin(time*17)]
    const mouth=side=>[side*.045,hip+.52,.27]
    s.bow=.2+.07*blow
    s.nod=.1+.13*blow
    s.right=mix(mix(palms(-1),rubbed(-1),rub),mouth(-1),blow)
    s.left=mix(mix(palms(1),rubbed(1),rub),mouth(1),blow)
    s.grip=[.12+.4*blow,.12+.4*blow]
    s.palms=1-rub
  }},
  // A stick on the fire, a poke at what is underneath, and the hands get
  // their share of it before the next one.
  feed:{kneel:1,still:1,sling:1,play(s,t){
    const u=t%11,fetch=smooth(u,.2,.9)*(1-smooth(u,1.2,1.9)),lay=smooth(u,1.3,2.2)*(1-smooth(u,3.2,3.9)),poke=smooth(u,5.4,6)*(1-smooth(u,8.4,9))
    const palm=side=>[side*.12,.5+.012*sin(t*1.3),.46]
    s.bow=.2+.16*lay+.18*fetch+.1*poke
    s.nod=.14
    s.twist=-.3*fetch
    s.right=mix(mix(mix(palm(-1),[-.42,.1,.2],fetch),[-.05,.34,.62],lay),[-.1+.03*sin(t*3.1),.36+.03*sin(t*4.7),.5],poke)
    s.left=mix(palm(1),[.16,.3,.34],max(fetch,lay))
    s.grip=[max(.12,.9*max(fetch,lay,poke)),.15+.2*lay]
    s.palms=1-max(fetch,lay,poke)
    if(u>.7 && u<3.2 || poke>.1) s.props=[{kind:'stick',hand:'right',lean:poke>.1?2:1.7}]
  }},
  // Something torn across the knees, and a needle that goes in and comes
  // out at arm's length. The thread is bitten off now and then.
  mend:{still:1,sling:1,play(s,t,{hip}){
    const pull=smooth(turn(t,.36),.18,.62)*(1-smooth(turn(t,.36),.74,.98)),bite=sometimes(t,14,1.9,.45)
    s.bow=.2+.05*bite
    s.nod=.44-.2*bite
    s.right=mix(mix([-.045,hip+.17,.31],[-.25,hip+.36,.25],pull),[-.05,hip+.44,.2],bite)
    s.left=mix([.09,hip+.15,.32],[.06,hip+.36,.25],bite)
    s.grip=[.9,.7]
    s.props=[{kind:'jacket',at:[.02,hip+.05,.34],turn:.5}]
  }},
  // One bowl between two people on one log. He drinks, and holds it out, and
  // the other one takes it in both hands. 'passes' has the other on his left.
  passes:{still:1,sling:1,play(s,t,context){share(s,t,context,1)}},
  receives:{still:1,sling:1,play(s,t,context){share(s,t,context,-1)}},
  // Out of a river in winter: arms wrapped round himself, and he shakes.
  shiver:{play(s,t,{hip,phase=0,moving=0}){
    const shake=.006*sin((t+phase)*41)*(.4+.6*sometimes(t+phase*2,4.7,2.6,.5))
    s.bow=.13
    s.nod=.17
    s.lean=.015*sin((t+phase)*.9)*(1-moving)
    s.right=[.13+shake,hip+.31,.2]
    s.left=[-.12+shake,hip+.24,.235]
    s.grip=[.6,.6]
  }},
  // A roof beam across the shoulders and the neck, and nothing under it but
  // him. burden runs from 0 to 1 as his back gives out.
  prop:{sling:1,play(s,t,{burden=0}){
    const breath=sin(t*3.1),heave=sometimes(t,5.7,1.5,.35),slip=sometimes(t+2.2,5.7,.5,.16)
    const shake=(.004+.007*burden)*(sin(t*23)+.7*sin(t*31))
    const sink=.075*burden+.012*slip-.03*heave
    s.chest=1
    s.bow=.93+.1*burden-.07*heave+.012*breath
    s.crouch=.3+sink
    s.lean=.05*burden+.022*sin(t*.9)+shake
    s.twist=.03*sin(t*.63)
    s.brace=[.2,.05,.09]
    s.strain=.72+.28*max(heave,burden)
    // His eyes come up for whoever is talking to him, and go down again.
    s.nod=-.3-.3*sometimes(t+3.4,7.3,2.6,.5)+.14*heave+.12*burden+2*shake
    s.look=.1*sin(t*.5)
    // Palms flat under it, fingers up the near side.
    s.right=[-.45,.425,-.105]
    s.left=[.43,.425,-.105]
    s.grip=[.32,.32]
    s.palms=-1.3
    s.props=[{kind:'beam',back:[.02,.46,-.1],tilt:-s.bow-.06}]
  }},
  // Hanging on to something that is going faster than he is.
  tow:{sling:1,play(s,t,{moving=0,pace=0}){
    const jolt=.03*moving*sin(2*pace)
    s.bow=.26
    s.nod=-.12
    s.right=[-.05,1.06+jolt,.5]
    s.left=[.06,1.01+jolt,.47]
    s.grip=[.96,.96]
  }},
  // A wet hem, twisted until it stops dripping, and then the next piece.
  wring:{still:1,sling:1,play(s,t){
    const one=turn(t,.32),pull=smooth(one,.12,.5)*(1-smooth(one,.78,.95))
    s.bow=.46
    s.nod=.26
    s.twist=.12*pull
    s.right=[-.09-.07*pull,.6+.06*pull,.36]
    s.left=[.09+.07*pull,.6-.05*pull,.38]
    s.grip=[.95,.95]
  }},
  // Counting by hand, one small head after another.
  pat:{still:1,sling:1,play(s,t){
    const head=Math.floor(turn(t,.22)*3),down=smooth(turn(t,.66),.1,.45)*(1-smooth(turn(t,.66),.75,1))
    s.bow=.24
    s.nod=.28
    s.look=.16*(head-1)
    s.right=[-.05+.17*(head-1),1.2-.1*down,.47]
    s.left=[.17,.98,.3]
    s.grip=[.15,.3]
  }},
  // Along a rope that runs on his left, hand over hand, against the current.
  // Under fire he goes down into the water and hangs from it.
  cling:{sling:1,play(s,t,{moving=0,pace=0,low=0}){
    const step=.13*moving*sin(pace)
    s.bow=.2+.3*low
    s.lean=.07
    s.crouch=.04+.3*low
    s.nod=.1
    s.twist=.38
    s.look=-.3
    s.left=[.43,1.09,.3+step]
    s.right=[.41,1.08,.1-step]
    s.grip=[.95,.95]
  }},
  // Behind the gun, a fist on each handle and his face close to the sight.
  gunner:{kneel:1,sling:1,play(s,t,{shake=0}){
    const jolt=.012*shake*sin(t*61)
    s.bow=.34+jolt
    s.nod=.02
    s.right=[-.07,.7+jolt,.5]
    s.left=[.07,.7-jolt,.5]
    s.grip=[1,1]
  }},
  // Feeding it. The next strip comes out of the box and goes in flat.
  loader:{kneel:1,sling:1,play(s,t,{feeding=0}){
    const reach=feeding?smooth(feeding,1.5,2.1)*(1-smooth(feeding,2.5,2.8)):0,push=feeding?1-smooth(feeding,.5,1.2):0
    s.bow=.42+.3*reach
    s.nod=.06+.2*reach
    s.look=-.2*reach
    s.right=mix([-.08,.7,.44+.08*push],[-.3,.2,.3],reach)
    s.left=mix([.12,.69,.42],[.02,.22,.34],reach)
    s.grip=[.7,.55]
  }},
  // This way. The whole arm, held long enough for the last of them to see it.
  direct:{sling:1,play(s,t,{arm=1,age=0}){
    const out=smooth(age,.08,.34)*(1-smooth(age,1,1.25)),chop=.1*sin(age*9)*out
    s.twist=.28*arm*out
    s.look=.5*arm*out*smooth(age,.45,.6)
    s.bow=.06
    const raised=[.7*arm,1.52+chop,.34],rest=[.16*arm,1.05,.26]
    s[arm>0?'left':'right']=mix(rest,raised,out)
    s[arm>0?'right':'left']=[-.2*arm,1,.24]
    s.grip=arm>0?[.8,.1]:[.1,.8]
  }},
  // Two grenades on the flat of his hand, held out to whoever is to have them.
  offer:{sling:1,play(s,t,{held,low=0}){
    const y=1-.52*low+.012*sin(t*1.9)
    s.bow=.13+.1*low
    s.kneel=low
    s.nod=.05
    s.twist=.16
    s.right=[-.13,y,.48]
    s.left=[.16-.04*low,.98-.62*low,.2+.08*low]
    s.grip=[.08,.45]
    s.palms=-1.1
    if(held) s.props=[-1,1].map(i=>({kind:'grenade',at:[-.112+.03*i,y+.045,.53+.012*i],turn:.5+.3*i}))
  }},
  // On his feet, winding a strip of cotton round his own ribs.
  bind:{sling:1,still:1,play(s,t){
    const wind=turn(t,.8)*2*PI
    s.bow=.12
    s.nod=.42
    s.look=-.12
    s.right=[.02-.13*cos(wind),1.13+.04*sin(wind),.24+.04*sin(wind)]
    s.left=[.17,1.1+.01*sin(t*3.1),.2]
    s.grip=[.7,.62]
  }},
  // The rifle in his left hand, and everything else goes into the right arm.
  lob:{sling:1,play(s,t,{age=0}){
    const pull=smooth(age,.1,.35)*(1-smooth(age,.4,.6)),back=smooth(age,.45,1.05)*(1-smooth(age,1.12,1.27)),out=smooth(age,1.13,1.3)*(1-smooth(age,1.4,1.7))
    s.bow=.12*pull-.3*back+.5*out
    s.lean=-.12*back+.08*out
    s.twist=-.65*back+.55*out
    s.nod=.2*pull-.1*back
    s.right=back>out?mix([-.1,1.15,.3],[-.42,1.58,-.36],back):mix([-.12,1.1,.3],[-.02,1.42,.66],out)
    s.left=mix([.1,1.15,.31],[.22,1.45,.5],back)
    s.grip=[1-out,.7]
    if(age<1.24) s.props=[{kind:'grenade',hand:'right'}]
  }}
}

// Both of them read the same clock, so what one holds out the other reaches for.
function share(s,t,{hip,phase=0},side){
  const time=t-phase*1.7,u=(time+(side>0?0:7))%14,mine=u<7
  const out=mine?1-smooth(u,0,.9)+smooth(u,5.8,6.8):1-smooth(u,7,7.7)+smooth(u,12.9,13.8)
  const drink=mine?smooth(u,1.5,2.2)*(1-smooth(u,3.9,4.5)):0,rub=mine?0:smooth(u,8.4,8.8)*(1-smooth(u,11.2,11.8))
  const middle=[side*.4,hip+.25,.31],bowl=mix(mix([0,hip+.21,.31],[0,hip+.47,.2],drink),middle,out)
  const hold=k=>[bowl[0]+k*.08,bowl[1],bowl[2]],warm=k=>[k*(.12-.085*rub),hip+.2+.06*rub,.47-.1*rub+k*.026*rub*sin(time*17)]
  const reach=k=>[middle[0]+k*.09,middle[1]-.02,middle[2]+.06]
  s.bow=.16+.03*out
  s.nod=mine?.12-.3*drink+.1*out:.12
  s.look=side*.42*out
  s.twist=side*.16*out
  s.right=mine?hold(-1):mix(warm(-1),reach(-1),out)
  s.left=mine?hold(1):mix(warm(1),reach(1),out)
  s.grip=mine?[.5,.5]:[.15+.35*out,.15+.35*out]
  s.palms=mine?0:(1-out)*(1-rub)
  if(mine) s.props=[{kind:'bowl',at:[bowl[0],bowl[1]-.03,bowl[2]+.05],tilt:-.75*drink}]
}

// 'tend' was already the name of work in the fields.
export const actOf=a=>acts[a.pose]?a.pose:a.activity!=='tend' && acts[a.activity]?a.activity:null

const blank={bow:0,lean:0,twist:0,nod:0,look:0,crouch:0,kneel:0,trail:0,raise:0,chest:0,astride:0,palms:0,leftTurn:0,sore:1,strain:0,brace:null,
  right:null,left:null,grip:null,props:null,rifle:null}
export function direct(stage,name,time,context){
  Object.assign(stage,blank)
  acts[name].play(stage,time+(context.phase??0)*1.7,context)
  // The figures above are a grown-up's. A child's chest is lower and his arms
  // are shorter, but the bowl is the same bowl, so nothing gets narrower.
  const {size=1,at}=context
  if(size<.85 && !at && name!=='cling'){
    const shrink=spot=>spot && [spot[0]*(.5+.5*size),spot[1]*size,spot[2]*(.3+.7*size)]
    stage.right=shrink(stage.right)
    stage.left=shrink(stage.left)
    stage.props=stage.props?.map(prop=>prop.at?.[1]?{...prop,at:shrink(prop.at)}:prop)??null
  }
  return stage
}
