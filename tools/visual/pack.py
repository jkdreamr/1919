# Repacks CC0 scans for the game. Sources are listed in public/credits.txt.
#   python3 -I tools/visual/pack.py <folder with ph/ and acg/ downloads> [name...]
# name.webp         albedo, sRGB. Large shading is flattened so the tile doesn't
#                   show, cavities are darkened a little from the scan's AO.
# name_normal.webp  linear. Red and green are the OpenGL slopes, blue is half
#                   plus half the roughness, so plain three.js materials can
#                   still read the file as a normal map.
import sys,glob,os
import numpy as np
from PIL import Image
SRC=sys.argv[1];OUT=os.path.join(os.path.dirname(__file__),'../../public/surfaces/')
rng=np.random.default_rng(1919)

def find(path,*keys):
    for f in sorted(glob.glob(path+'/*')):
        if any(k in os.path.basename(f) for k in keys): return f
def image(f,size,mode='RGB',crop=None,turn=0):
    im=Image.open(f)
    if im.mode.startswith('I'): im=im.point(lambda v:v/257)
    im=im.convert(mode)
    if crop: im=im.crop([round(c*s) for c,s in zip(crop,(im.width,im.height)*2)])
    if turn: im=im.transpose(Image.ROTATE_90)
    return np.asarray(im.resize(size,Image.LANCZOS),dtype=np.float32)/255
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,1e-9,None)**(1/2.4)-.055)
def blur(a,sigma):
    # Periodic, so a seamless scan stays seamless.
    h,w=a.shape[:2];fy=np.fft.fftfreq(h)[:,None];fx=np.fft.rfftfreq(w)[None]
    k=np.exp(-2*(np.pi*sigma)**2*(fx*fx+fy*fy))
    f=np.fft.rfft2(a,axes=(0,1))
    return np.fft.irfft2(f*(k[...,None] if a.ndim==3 else k),s=(h,w),axes=(0,1)).astype(np.float32)
def slopes(h,strength):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*strength;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*strength
    return -dx,dy

def scan(name,size,crop=None,turn=0):
    acg=os.path.isdir(SRC+'/acg/'+name);p=SRC+('/acg/' if acg else '/ph/')+name
    get=lambda keys,mode='RGB':(lambda f:image(f,size,mode,crop,turn) if f else None)(find(p,*keys))
    if acg: d,n,r,ao,h=get(['Color']),get(['NormalGL']),get(['Roughness'],'L'),get(['AmbientOcclusion'],'L'),get(['Displacement'],'L')
    else:
        d,n,h=get(['diff']),get(['nor']),get(['disp'],'L');arm=get(['arm'])
        ao,r=(arm[...,0],arm[...,1]) if arm is not None else (None,None)
    nx,ny=n[...,0]*2-1,n[...,1]*2-1
    if turn: nx,ny=-ny,nx
    one=np.ones(size[::-1],np.float32)
    return dict(d=lin(d),nx=nx,ny=ny,r=r if r is not None else one*.8,ao=ao if ao is not None else one,h=h if h is not None else one*.5)

def flatten(d,sigma,amount):
    mean=d.mean((0,1));return d*(mean/np.maximum(blur(d,sigma),.004))**amount
def level(d,mean,hue=1,contrast=1):
    # Bring the average to a set colour. hue keeps the scan's own variation of
    # colour, so tints chosen for the grey maps still land where they did.
    light=d.mean(2,keepdims=True);d=light+(d-light)*hue
    m=d.mean((0,1));d=np.clip(d/m,0,None)**contrast
    d=d/d.mean((0,1))*np.asarray(mean,np.float32)
    # Roll off highlights instead of clipping them.
    return np.where(d>.75,.75+.25*(1-np.exp(-(d-.75)/.25)),d)

def save(name,m,q=84,qn=86,cavity=.5):
    d=m['d']*(1-cavity*(1-m['ao']))[...,None]
    a=(np.clip(srgb(d),0,1)*255+.5).astype(np.uint8)
    Image.fromarray(a).save(OUT+name+'.webp',quality=q,method=6)
    n=np.stack([m['nx']*.5+.5,m['ny']*.5+.5,.5+.5*m['r']],2)
    n=(np.clip(n,0,1)*255+.5).astype(np.uint8)
    Image.fromarray(n).save(OUT+name+'_normal.webp',quality=qn,method=6)
    print(name,a.shape[1::-1],os.path.getsize(OUT+name+'.webp')//1024,'+',os.path.getsize(OUT+name+'_normal.webp')//1024,'KB mean',d.mean((0,1)).round(3),'rough',m['r'].mean().round(2))

# Chopped straw in clay: short bent strokes with their own relief and tone.
def straw(m,count,length,width,light,seed):
    from PIL import ImageDraw
    g=np.random.default_rng(seed);h,w=m['r'].shape;S=2
    mask=Image.new('L',(w*S,h*S));tone=Image.new('L',(w*S,h*S),128)
    dm,dt=ImageDraw.Draw(mask),ImageDraw.Draw(tone)
    for _ in range(count):
        x,y=g.random()*w*S,g.random()*h*S;a=g.random()*np.pi*2;L=length*(.3+g.random()*1.2)*S;b=(g.random()-.5)*1.1
        pts=[(x+np.cos(a+b*t)*L*t,y+np.sin(a+b*t)*L*t) for t in np.linspace(0,1,6)]
        wd=max(1,int(round(width*(.5+g.random())*S)));v=int(60+190*g.random())
        for ox in(-w*S,0,w*S):
            for oy in(-h*S,0,h*S):
                q=[(px+ox,py+oy) for px,py in pts]
                if max(p[0] for p in q)<0 or min(p[0] for p in q)>w*S or max(p[1] for p in q)<0 or min(p[1] for p in q)>h*S: continue
                dm.line(q,fill=int(120+135*g.random()),width=wd);dt.line(q,fill=v,width=wd)
    k=np.asarray(mask.resize((w,h),Image.LANCZOS),np.float32)/255;t=np.asarray(tone.resize((w,h),Image.LANCZOS),np.float32)/255
    base=m['d'].mean((0,1));fibre=base*np.array([1.12,1.02,.8],np.float32)*(light*(.35+1.3*t))[...,None]
    m['d']=m['d']*(1-.8*k[...,None])+fibre*.8*k[...,None]
    dx,dy=slopes(blur(k,.7),1.6);m['nx']+=dx;m['ny']+=dy;m['r']=m['r']*(1-.3*k)+.62*.3*k
    return m

def wood():
    # Old pine, scrubbed until the summer wood stands proud. Grain runs up the tile.
    m=scan('Wood049',(1024,1024),turn=1)
    m['d']=level(flatten(m['d'],150,.5),(.56,.53,.49),.8,1.25);m['ao']=np.clip(.55+m['h']*.8,0,1)
    m['nx']*=1.1;m['ny']*=1.1
    save('pine',m,86,88,.5)
def split():
    # Weather cracks, knots and silvered fibre for anything that stands outdoors.
    m=scan('rough_wood',(1024,1024));m['d']=level(flatten(m['d'],170,.6),(.56,.545,.52),1,1.1);save('rough_wood',m,74,78,.6)
def clay():
    # Hwangto. A broken lime-washed clay wall for the large flakes and stains,
    # with chopped rice straw worked into it.
    m=scan('rough_plaster_broken',(1024,1024));c=scan('clay_plaster',(1024,1024))
    m['d']=flatten(m['d'],130,.35)*(c['d']/c['d'].mean((0,1)))**.6
    m['nx']+=c['nx']*.8;m['ny']+=c['ny']*.8
    m['d']=level(m['d'],(.6,.575,.53),.75,1.05)
    save('clay_plaster',straw(m,1500,26,1.5,1.05,7),74,78,.7)
def thatch():
    m=scan('ThatchedRoof001A',(1024,1024));m['d']=level(flatten(m['d'],120,.5),(.5,.445,.345),1.5,1.35);save('rice_straw',m,74,78,.7)
def stone():
    # Fieldstones bedded in clay, laid as they came from the hillside.
    m=scan('byzantine_stone_wall',(1024,1024));m['d']=level(flatten(m['d'],200,.5),(.5,.47,.42),1.15,1.1);save('fieldstone',m,74,78,.8)
def tile():
    # Reduction-fired clay with lichen for the roofs. The tiles themselves are geometry.
    m=scan('mossy_rock',(1024,1024));m['d']=level(flatten(m['d'],90,.7),(.5,.51,.52),.62,.9);m['nx']*=.6;m['ny']*=.6;save('giwa',m,74,82,.5)
def bark():
    m=scan('pine_bark',(1024,1024));m['d']=level(flatten(m['d'],160,.5),(.5,.46,.42),1.2,1.1);save('pine_bark',m,74,78,.8)
    m=scan('japanese_zelkova_bark',(1024,1024));m['d']=level(flatten(m['d'],160,.5),(.52,.49,.45),.9,1.1);save('zelkova_bark',m,74,78,.7)
def charcoal():
    # Burnt timber checks into blocks across the grain. No scan has it, so the
    # cracks are grown from jittered cells. Red is tone, green is cavity.
    n=1024;g=np.random.default_rng(31);X,Y=11,8
    px=(np.arange(X)[None]+.5+(g.random((Y,X))-.5)*.75)/X;py=(np.arange(Y)[:,None]+.5+(g.random((Y,X))-.5)*.8+.5*(np.arange(X)[None]%2))/Y
    v,u=np.meshgrid((np.arange(n)+.5)/n,(np.arange(n)+.5)/n,indexing='ij')
    warp=blur(g.standard_normal((n,n)).astype(np.float32),9);warp/=warp.std();warp2=blur(g.standard_normal((n,n)).astype(np.float32),9);warp2/=warp2.std()
    u=u+warp*.0045;v=v+warp2*.0045;f1=np.full((n,n),9.);f2=f1.copy();who=np.zeros((n,n),int)
    for i,(a,b) in enumerate(zip(px.ravel(),py.ravel())):
        du=(u-a+.5)%1-.5;dv=(v-b+.5)%1-.5;d=np.hypot(du*X,dv*Y)
        near=d<f1;f2=np.where(near,f1,np.minimum(f2,d));who=np.where(near,i,who);f1=np.where(near,d,f1)
    gap=(f2-f1).astype(np.float32);block=1-np.exp(-gap*7)
    fine=blur(g.standard_normal((n,n)).astype(np.float32),1.1);fine/=fine.std()
    fibre=np.fft.irfft2(np.fft.rfft2(g.standard_normal((n,n)))*np.exp(-((np.fft.fftfreq(n)[:,None]*130)**2+(np.fft.rfftfreq(n)[None]*7)**2)),s=(n,n)).astype(np.float32);fibre/=fibre.std()
    tilt=g.random(X*Y)[who];h=block*(1+.12*np.clip(fibre,-2,2))+.03*fine
    nx,ny=slopes(blur(h.astype(np.float32),.9),5.)
    tone=np.clip(.55+.5*tilt+.12*fibre+.05*fine,0,1.3)*(.25+.75*block);cav=np.clip(.12+1.05*block,0,1)
    Image.fromarray((np.clip(np.stack([tone/1.3,cav,tilt],2),0,1)*255).astype(np.uint8)).save(OUT+'charcoal.webp',quality=80,method=6)
    r=np.clip(.35+.5*tilt+.1*fine,0,1)
    Image.fromarray((np.clip(np.stack([nx*.5+.5,ny*.5+.5,.5+.5*r],2),0,1)*255).astype(np.uint8)).save(OUT+'charcoal_normal.webp',quality=86,method=6)
    print('charcoal',os.path.getsize(OUT+'charcoal.webp')//1024,os.path.getsize(OUT+'charcoal_normal.webp')//1024)
def ground():
    # The third channel holds height instead of roughness, so that layers can
    # meet along their own stones and blades.
    for name,src,mean,sigma,flat,hue,bump in [
        ('packed','grass_path_3',(.31,.25,.175),110,.8,.55,1.2),
        ('loam','brown_mud_dry',(.225,.165,.108),120,.7,.8,1),
        ('stones','rocky_trail',(.3,.262,.215),140,.6,.8,1.15),
        ('turf','forrest_ground_01',(.165,.165,.075),110,.7,.85,1),
        ('burnt','burned_ground_01',(.085,.078,.072),120,.5,.75,1),
        ('mud','brown_mud_03',(.135,.108,.082),160,.55,1,1),
        ('snow','snow_02',(.74,.765,.81),200,.3,.5,1.3)]:
        m=scan(src,(1024,1024));m['d']=level(flatten(m['d'],sigma,flat),mean,hue)
        h=m['h']-blur(m['h'],150);m['r']=np.clip(.5+h/(h.std()*5),0,1)
        m['nx']*=bump;m['ny']*=bump
        save('ground_'+name,m,74,70,.12 if name=='snow' else .75)
def hanji():
    # Mulberry paper: long unbeaten fibres in a cloudy sheet. Red is the tone
    # of the face, green the light let through, blue the height for wrinkles.
    n=768;g=np.random.default_rng(12);from PIL import ImageDraw
    cloud=sum(blur(g.standard_normal((n,n)).astype(np.float32),r)*r for r in(3,9,26));cloud=(cloud-cloud.mean())/cloud.std()
    lines=[]
    for width,count,length in((1,2600,90),(2,420,150),(3,60,70)):
        im=Image.new('L',(n*2,n*2));d=ImageDraw.Draw(im)
        for _ in range(count):
            x,y=g.random(2)*n*2;a=g.random()*6.28;c=(g.random()-.5)*.06;L=int(length*(.3+g.random())*2/5);pts=[(x,y)]
            for _k in range(L): x+=np.cos(a)*5;y+=np.sin(a)*5;a+=c+(g.random()-.5)*.12;pts.append((x,y))
            for ox in(-n*2,0,n*2):
                for oy in(-n*2,0,n*2): d.line([(px+ox,py+oy) for px,py in pts],fill=int(90+165*g.random()),width=width)
        lines.append(np.asarray(im.resize((n,n),Image.LANCZOS),np.float32)/255)
    fibre=np.clip(lines[0]*.5+lines[1]*.8+lines[2]*1.1,0,1)
    tone=np.clip(.8+.035*cloud+.16*fibre,0,1);through=np.clip(.72+.1*cloud-.42*fibre,0,1)
    crease=blur(np.abs(blur(g.standard_normal((n,n)).astype(np.float32),22)),2);h=np.clip(.5+.08*cloud+.3*fibre-crease/crease.std()*.05,0,1)
    Image.fromarray((np.stack([tone,through,h],2)*255).astype(np.uint8)).save(OUT+'hanji.webp',quality=78,method=6);print('hanji',os.path.getsize(OUT+'hanji.webp')//1024)
jobs=dict(hanji=hanji,ground=ground,charcoal=charcoal,wood=wood,split=split,clay=clay,thatch=thatch,stone=stone,tile=tile,bark=bark)
if __name__=='__main__':
    for n in sys.argv[2:] or jobs: jobs[n]()
