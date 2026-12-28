# The clear spring morning of the first and last chapters, public/skies/0.webp.
#   python3 tools/visual/morning.py && node tools/visual/skylight.mjs > src/skyProbes.js
# The air, the sun and the hills are painted. The thin high cloud is the fine
# structure of the autumn sky, which comes from Poly Haven (CC0).
from pathlib import Path
import numpy as np
from PIL import Image,ImageFilter
skies=Path(__file__).resolve().parents[2]/'public/skies'
h,w=1024,4096
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,None)**(1/2.4)-.055)
v=1-(np.arange(h)+.5)/h                      # 0 horizon, 1 zenith
el=(v*np.pi/2)[:,None]; az=((np.arange(w)+.5)/w-.5)[None,:]*2*np.pi
sun=.242*np.pi/2
near=np.arccos(np.clip(np.sin(el)*np.sin(sun)+np.cos(el)*np.cos(sun)*np.cos(az),-1,1))   # angle to the sun
col=lambda s:lin(np.array([int(s[i:i+2],16) for i in (0,2,4)],np.float32)/255)
def ramp(stops,x):
    xs=[a for a,_ in stops]; cs=np.array([col(c) for _,c in stops])
    return np.stack([np.interp(x,xs,cs[:,k]) for k in range(3)],-1)
# Air away from the sun and towards it, from the horizon up.
away=ramp([(0,'d6cfc0'),(.07,'cbcdc8'),(.2,'a9bac3'),(.45,'7f9cb0'),(1,'5d8099')],v)[:,None,:]
toward=ramp([(0,'f6ddb4'),(.1,'f2dcba'),(.28,'dcd3c2'),(.55,'a5b2b8'),(1,'5d8099')],v)[:,None,:]
side=(.5+.5*np.cos(az))**1.6
air=away*(1-side[...,None])+toward*side[...,None]
air=air+col('ffdca8')*(.2*np.exp(-(near/.3)**1.2)+.1*np.exp(-near/.8))[...,None]
# Thin high cloud: the fine structure of another of our skies, above its hills.
c=np.asarray(Image.open(skies/'5.webp').convert('L')).astype(np.float32)/255
wide=np.concatenate([c[:,-600:],c,c[:,:600]],1)
low=(np.asarray(Image.fromarray((wide*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(150))).astype(np.float32)/255)[:,600:-600]
veil=c-low
# Stretch its upper three quarters down to our horizon.
src=np.clip(((1-v)*.70*h).astype(int),0,h-1); veil=np.roll(veil[src],w//3,1)
veil=np.clip((veil+.012)/.085,0,1.6); veil=veil*np.clip((v[:,None]-.05)/.14,0,1)*np.clip((1.02-v[:,None])/.25,0,1)
lit=col('fff3dc')*(.82+.5*np.exp(-near/.7))[...,None]
a=(.42*veil)[...,None]; sky=air*(1-a)+lit*a
# The sun, half a degree wide and burnt out by the lens for two more.
disc=(np.exp(-(near/.03)**2)*.95)[...,None]; sky=sky*(1-disc)+np.array([1.,.97,.88])*disc
# Two rows of low hills standing in the haze.
t=az[0]
def ridge(base,amp,seed):
    g=np.random.default_rng(seed); y=np.zeros_like(t)
    for k in range(2,260): y+=np.sin(k*t+g.random()*6.28)*g.normal()/k**1.15
    return base+amp*y/np.abs(y).max()
for base,amp,seed,tint,much in ((.062,.03,4,'9fb0b6',.42),(.036,.02,9,'93a19c',.5)):
    m=np.clip((ridge(base,amp,seed)[None,:]-v[:,None])*h/2+.5,0,1)*much*(.45+.55*np.clip(v[:,None]/base,0,1))
    sky=sky*(1-m[...,None])+(col(tint)*(1-.55*side[...,None])+toward*.55*side[...,None])*m[...,None]
out=np.clip(srgb(np.clip(sky,0,1)),0,1)
rng=np.random.default_rng(3); out=out+(rng.random(out.shape)-.5)/255*1.4
Image.fromarray((np.clip(out,0,1)*255+.5).astype(np.uint8)).save(skies/'0.webp',quality=86,method=6)
