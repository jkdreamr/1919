# Builds the branch atlases for village trees from scanned leaves (ambientCG,
# CC0) and drawn needles and blossom.
#   python3 -I tools/visual/foliage.py <folder with acg/ downloads> [leaf|pine|blossom...]
# Each atlas holds four sprays whose stem enters at the middle of the bottom
# edge. The second file has the slopes in red and green, and in blue how much
# light the pixel lets through: nothing for wood, all of it for a petal.
import sys,os
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
SRC=sys.argv[1] if len(sys.argv)>1 else '';OUT=os.path.join(os.path.dirname(__file__),'../../public/surfaces/')
CELL=768;S=2;N=CELL*S

def unit(v): return v/max(1e-6,np.linalg.norm(v))
class Spray:
    # Everything is queued with its depth and painted back to front.
    def __init__(self): self.items=[]
    def line(self,pts,widths,color): self.items.append((np.mean([p[2] for p in pts])-.03,'line',pts,widths,color))
    def sprite(self,at,L,W,sheet,shade): self.items.append((at[2]+L[2]*.5,'sprite',at,L,W,sheet,shade))
    def needle(self,a,b,width,color): self.items.append(((a[2]+b[2])*.5,'needle',a,b,width,color))
    def paint(self):
        color=Image.new('RGBA',(N,N),(0,0,0,0));shape=Image.new('RGBA',(N,N),(128,128,0,0))
        dc,ds=ImageDraw.Draw(color),ImageDraw.Draw(shape)
        px=lambda p:((p[0]+.5)*N,(1-p[1])*N)
        zs=[i[0] for i in self.items];lo,hi=min(zs),max(zs)
        for z,kind,*r in sorted(self.items,key=lambda i:i[0]):
            # Inner and rear growth stands in the shade of the rest.
            deep=.5+.5*((z-lo)/max(1e-6,hi-lo))
            if kind=='line':
                pts,widths,c=r
                for (a,b,w) in zip(pts,pts[1:],widths):
                    A,B=px(a),px(b);k=max(1.5,w*N);d=unit(np.array([B[0]-A[0],B[1]-A[1],0]))
                    # Round the twig with three strokes across its width.
                    for off,lit in((0,.62),(-.22,1.),(-.34,1.25)):
                        o=np.array([-d[1],d[0]])*k*off*(1 if d[1]<0 else -1);t=k*(1-abs(off)*2.2)
                        cc=tuple(int(min(255,v*lit*deep)) for v in c)+(255,)
                        dc.line([A[0]+o[0],A[1]+o[1],B[0]+o[0],B[1]+o[1]],fill=cc,width=max(1,int(t)))
                    ds.line([*A,*B],fill=(128,140,0,255),width=max(1,int(k)))
                    for q in(A,B): dc.ellipse([q[0]-k*.3,q[1]-k*.3,q[0]+k*.3,q[1]+k*.3],fill=tuple(int(v*.8*deep) for v in c)+(255,))
            elif kind=='needle':
                a,b,w,c=r;A,B=px(a),px(b)
                dc.line([*A,*B],fill=tuple(int(min(255,v*deep)) for v in c)+(255,),width=w)
                n=unit(np.cross(b-a,np.cross(np.array([0,.4,1.]),b-a)));ds.line([*A,*B],fill=(int(128+110*n[0]),int(128+110*n[1]),110,255),width=w)
            else:
                at,L,W,(tex,mask,through),shade=r
                sw,sh=tex.size;o=np.array(px(at));l=np.array([L[0],-L[1]])*N;w=np.array([W[0],-W[1]])*N
                # Sheet x runs across the leaf, y from the tip down to the stalk.
                M=np.array([[w[0]/sw,-l[0]/sh],[w[1]/sw,-l[1]/sh]]);t=o+l-w*.5
                if abs(np.linalg.det(M))<1e-5: continue
                corners=np.array([t,t+w,t-l,t+w-l]);x0,y0=np.floor(corners.min(0)).astype(int)-1;x1,y1=np.ceil(corners.max(0)).astype(int)+1
                if x1<0 or y1<0 or x0>N or y0>N or x1-x0<2 or y1-y0<2: continue
                I=np.linalg.inv(M);off=I@(np.array([x0,y0])-t)
                T=(I[0,0],I[0,1],off[0],I[1,0],I[1,1],off[1])
                k=max(1,int(round(1/max(1e-3,np.sqrt(abs(np.linalg.det(M)))))));src=tex
                g=src.transform((x1-x0,y1-y0),Image.AFFINE,T,Image.BICUBIC)
                n=unit(np.cross(W,L));n=n if n[2]>0 else -n
                f=shade*deep*(.72+.4*max(0,n[1]*.6+n[2]*.6))
                a=np.asarray(g).astype(np.float32);a[...,:3]*=f;g=Image.fromarray(np.clip(a,0,255).astype(np.uint8),'RGBA')
                color.alpha_composite(g,(max(0,x0),max(0,y0)),(max(0,-x0),max(0,-y0)))
                m=Image.new('RGBA',g.size,(int(128+115*n[0]),int(128+115*n[1]),through,255));m.putalpha(g.getchannel('A'))
                shape.alpha_composite(m,(max(0,x0),max(0,y0)),(max(0,-x0),max(0,-y0)))
        return color.resize((CELL,CELL),Image.LANCZOS),shape.resize((CELL,CELL),Image.LANCZOS)

def bleed(im,fill):
    # Carry the colour of the nearest leaf out under the transparent edge so
    # that smaller mips don't pick up a dark rim.
    a=np.asarray(im).astype(np.float32);al=a[...,3:]/255;acc=a[...,:3]*al;w=al.copy();rgb,ww=acc.copy(),w.copy()
    for r in(2,4,8,16,32,64):
        b=np.asarray(Image.fromarray(np.clip(np.concatenate([acc/np.maximum(w,1e-3)*(w>0),w*255],2),0,255).astype(np.uint8),'RGBA').filter(ImageFilter.GaussianBlur(r))).astype(np.float32)
        bw=b[...,3:]/255*.02;rgb+=b[...,:3]*bw*(b[...,3:]>0);ww+=bw
    out=np.where(ww>1e-4,rgb/np.maximum(ww,1e-4),fill)
    return Image.fromarray(np.concatenate([np.where(al>.5,a[...,:3],np.clip(out,0,255)),a[...,3:]],2).astype(np.uint8),'RGBA')
def save(name,cells,q=74):
    atlas=Image.new('RGBA',(CELL*2,CELL*2));shapes=Image.new('RGBA',(CELL*2,CELL*2),(128,128,128,0))
    for i,(c,s) in enumerate(cells):
        at=(i%2*CELL,i//2*CELL);atlas.paste(c,at);shapes.paste(s,at)
    atlas=bleed(atlas,(90,90,60));atlas.save(OUT+name+'.webp',quality=q,alpha_quality=40,method=6,exact=True)
    s=bleed(shapes,(128,128,128)).convert('RGB').resize((CELL,CELL),Image.LANCZOS);s.save(OUT+name+'_normal.webp',quality=80,method=6)
    print(name,os.path.getsize(OUT+name+'.webp')//1024,'+',os.path.getsize(OUT+name+'_normal.webp')//1024,'KB, covered',round(float((np.asarray(atlas)[...,3]>110).mean()),3))

def leafsheet(name,cells,tint,through):
    # Cut single leaves out of a scanned set.
    d=SRC+'/acg/'+name+'/'+name+'_1K-JPG_';c=Image.open(d+'Color.jpg').convert('RGB');o=Image.open(d+'Opacity.jpg').convert('L').resize(c.size)
    o=o.point(lambda v:max(0,min(255,int((v-70)*2.2))));a=np.asarray(c).astype(np.float32)*np.array(tint);im=Image.fromarray(np.clip(a,0,255).astype(np.uint8));im.putalpha(o)
    out=[]
    for x0,y0,x1,y1 in cells:
        g=im.crop([int(x0*c.width),int(y0*c.height),int(x1*c.width),int(y1*c.height)]);g=g.crop(g.getchannel('A').point(lambda v:255*(v>40)).getbbox())
        out.append((g.resize((96,int(96*g.height/g.width)),Image.LANCZOS),None,through))
    return out

def twig(rng,start,way,length,bend,steps=9):
    pts=[np.array(start,float)];d=unit(np.array(way,float));side=unit(np.cross(d,[0,0,1.]))
    for i in range(steps):
        d=unit(d+side*bend*(rng.random()-.42)+np.array([0,.03,0])+rng.normal(0,.05,3));pts.append(pts[-1]+d*length/steps)
    return pts

def skeleton(spray,rng,color,thick,reach,forks,spread=.95,flat=.55):
    # A stem, side shoots left and right, and shorter shoots on those.
    ends=[];stem=twig(rng,(0,-.01,0),(.05*(rng.random()-.5),1,0),reach,.16,14)
    w=np.linspace(thick,thick*.3,14);spray.line(stem,w,color);ends.append((stem[4:],1.))
    for k in range(forks):
        t=.16+.8*k/forks+rng.random()*.03;i=min(13,int(t*14));p=stem[i];s=1 if k%2 else -1
        d=unit(stem[i+1]-stem[i]);out=np.array([s*spread*(1.1-.35*t),.62+.3*t,(rng.random()-.5)*flat*2])
        L=reach*(.62-.42*t)*(.75+.5*rng.random());b=twig(rng,p,out,L,.22*s,8)
        spray.line(b,np.linspace(thick*.5,thick*.18,8),color);ends.append((b[1:],.8))
        for j in range(3):
            q=b[2+j*2];ss=1 if j%2 else -1;o=unit(b[-1]-b[0])+np.array([ss*.7*s,.25,(rng.random()-.5)*1.1])
            c=twig(rng,q,o,L*(.5-.1*j)*(.7+.5*rng.random()),.2,5);spray.line(c,np.linspace(thick*.28,thick*.13,5),color);ends.append((c,.6))
    return ends

def leaves():
    # Elm and zelkova in April: small toothed leaves in two rows along the shoot.
    sheet=leafsheet('LeafSet014',[(x/3,y/2,(x+1)/3,(y+1)/2) for y in range(2) for x in range(3)],(.86,.84,.72),255)
    cells=[]
    for page in range(4):
        rng=np.random.default_rng(100+page);sp=Spray();ends=skeleton(sp,rng,(118,100,84),.015,.86,8+page%2)
        for pts,vigour in ends:
            P=np.array(pts);n=len(P);total=np.linalg.norm(np.diff(P,axis=0),axis=1).sum();count=max(3,int(total/.0205));s=1
            for k in range(count):
                t=(k+.4)/count*(n-1);i=min(n-2,int(t));p=P[i]+(P[i+1]-P[i])*(t-i);d=unit(P[i+1]-P[i]);s=-s
                size=(.037+.026*rng.random())*(1.15-.35*k/count)*(.85+.2*vigour)
                # Wind and beetles have been at the shoot already.
                if rng.random()<.14: continue
                side=unit(np.cross(d,[.0,.25,1.]))*s
                L=unit(d*.55+side*(.75+.3*rng.random())+np.array([0,-.28*rng.random(),(rng.random()-.35)*.9]))*size
                W=unit(np.cross(L,np.array([rng.normal(0,.5),.7+rng.normal(0,.3),.8])))*size*(.5+.1*rng.random())
                warm=rng.random();sp.sprite(p+np.array([0,0,.02*rng.random()]),L,W,sheet[rng.integers(6)],.86+.5*warm)
        cells.append(sp.paint())
    save('spray_leaf',cells)

def flower(rng,tone):
    # One apricot blossom, drawn large: five cupped petals, a red calyx and stamens.
    n=192;im=Image.new('RGBA',(n,n),(0,0,0,0));c=n/2
    for k in rng.permutation(5):
        a=k*2*np.pi/5+rng.normal(0,.08);R=n*(.44+.03*rng.random());layer=np.zeros((n,n,4),np.float32);yy,xx=np.mgrid[0:n,0:n]
        u=((xx-c)*np.cos(a)+(yy-c)*np.sin(a))/R;v=(-(xx-c)*np.sin(a)+(yy-c)*np.cos(a))/R
        half=.40*np.sqrt(np.clip(1-((u-.56)/.47)**2,0,1))*(.72+.45*np.clip(u,0,1));edge=np.clip((half-np.abs(v))*R/1.5,0,1)*(u>.02)
        vein=.03*np.sin(v*60)*np.clip(u,0,1);lit=.9+.12*np.clip(u,0,1)-.22*np.clip(.35-u,0,1)-.25*np.abs(v)*(.6+.4*np.sign(v))+vein
        pink=np.clip(1-u*1.5,0,1)[...,None];col=np.array([252,243,238],np.float32)*(1-pink*.55)+np.array([232,168,170],np.float32)*pink*.55
        layer[...,:3]=np.clip(col*np.array(tone)*lit[...,None],0,255);layer[...,3]=edge*255
        im.alpha_composite(Image.fromarray(layer.astype(np.uint8),'RGBA'))
    d=ImageDraw.Draw(im);d.ellipse([c-n*.055,c-n*.055,c+n*.055,c+n*.055],fill=(150,70,66,255))
    for k in range(22):
        a=rng.random()*6.28;r=n*(.09+.15*rng.random());q=(c+np.cos(a)*r,c+np.sin(a)*r);d.line([c,c,*q],fill=(238,222,206,255),width=2);d.ellipse([q[0]-3,q[1]-3,q[0]+3,q[1]+3],fill=(222,178,92,255))
    return im,None,255
def bud():
    im=Image.new('RGBA',(64,96),(0,0,0,0));d=ImageDraw.Draw(im);d.ellipse([8,4,56,64],fill=(238,196,194,255));d.ellipse([18,8,44,48],fill=(250,222,216,255));d.polygon([(10,44),(54,44),(38,94),(26,94)],fill=(120,48,44,255));return im,None,200
def blossom():
    # Flowers sit straight on last year's wood, before any leaf.
    r0=np.random.default_rng(5);sheet=[flower(r0,t) for t in((1,1,1),(1,.97,.965),(.98,.985,1),(1,.95,.94))];b=bud();cells=[]
    for page in range(4):
        rng=np.random.default_rng(300+page);sp=Spray();ends=skeleton(sp,rng,(96,76,70),.016,.86,8+page%2,1.,.6)
        for pts,vigour in ends:
            P=np.array(pts);n=len(P);total=np.linalg.norm(np.diff(P,axis=0),axis=1).sum()
            for k in range(max(3,int(total/.0085))):
                # Clusters of two and three with bare wood in between.
                t=min(.98,rng.random()**.85)*(n-1);i=min(n-2,int(t));p=P[i]+(P[i+1]-P[i])*(t-i)
                if np.sin(p[0]*41+p[1]*37+page)+np.sin(p[1]*63-p[0]*22)<-.9: continue
                out=unit(rng.normal(0,1,3)+np.array([0,.25,.5]));size=.037+.012*rng.random()
                if rng.random()<.16: L=unit(out*np.array([1,1,.4]))*.026;sp.sprite(p,L,unit(np.cross(L,[0,0,1.]))*.016,b,.95);continue
                face=out;a=unit(np.cross(face,rng.normal(0,1,3)));w=np.cross(face,a);at=p+out*.012
                sp.sprite(at-a*size*.5,a*size,w*size,sheet[rng.integers(4)],.86+.2*rng.random())
        cells.append(sp.paint())
    save('spray_blossom',cells)

def pine():
    # Korean red pine: paired needles in brushes at the ends of level shoots.
    cells=[]
    for page in range(4):
        rng=np.random.default_rng(500+page);sp=Spray();ends=skeleton(sp,rng,(150,104,72),.022,.78,8+page%2,1.05,.5)
        for pts,vigour in ends:
            P=np.array(pts);n=len(P);tip=unit(P[-1]-P[-2]);total=np.linalg.norm(np.diff(P,axis=0),axis=1).sum()
            for k in range(int(total*330)+34):
                t=1-rng.random()**1.6*.75;i=min(n-2,int(t*(n-1)));p=P[i]+(P[i+1]-P[i])*(t*(n-1)-i);d=unit(P[i+1]-P[i])
                r=rng.normal(0,1,3);r=unit(r-d*np.dot(r,d));w=unit(d*(.55+.9*rng.random())+r*.95+np.array([0,.32,0]));L=.088*(.65+.5*rng.random())
                old=rng.random();base=np.array([112,134,70])*(1-old)+np.array([72,100,58])*old
                if rng.random()<.035: base=np.array([168,128,70])
                for s in(-1,1):
                    e=p+(w+r*.05*s+np.cross(w,r)*.05*s)*L;m=(p+e)/2+np.array([0,-.004,0]);c=base*(.72+.55*rng.random())
                    sp.needle(p,m,3,c*.86);sp.needle(m,e,2,c*1.1)
        cells.append(sp.paint())
    save('spray_pine',cells)

def bare():
    # Winter wood, with the odd curled leaf that never let go.
    sheet=leafsheet('LeafSet014',[(x/3,y/2,(x+1)/3,(y+1)/2) for y in range(2) for x in range(3)],(1.05,.62,.42),120);cells=[]
    for page in range(4):
        rng=np.random.default_rng(700+page);sp=Spray();ends=skeleton(sp,rng,(124,108,96),.017,.86,10,.95,.6)
        for pts,vigour in ends:
            P=np.array(pts)
            for k in range(5):
                q=P[rng.integers(len(P)-1)];o=unit(P[-1]-P[0])+rng.normal(0,.55,3);sp.line(twig(rng,q,o,.05+.08*rng.random(),.3,4),np.linspace(.0045,.0026,4),(116,98,86))
            if rng.random()<.22:
                q=P[-2];L=np.array([rng.normal(0,.4),-1,rng.normal(0,.5)])*.045;sp.sprite(q,L,unit(np.cross(L,[.3,0,1.]))*.02,sheet[rng.integers(6)],.75+.3*rng.random())
        cells.append(sp.paint())
    save('spray_bare',cells)
def grass():
    # Four strips of meadow, each a yard wide, rooted along the bottom edge:
    # spring growth through last year's straw, with plantain, mugwort and fern.
    mugwort=leafsheet('LeafSet016',[(x/3,y/2,(x+1)/3,(y+1)/2) for y in range(2) for x in range(3)],(.56,.6,.5),255)
    broad=leafsheet('LeafSet014',[(x/3,y/2,(x+1)/3,(y+1)/2) for y in range(2) for x in range(3)],(.6,.64,.52),255)
    heads=leafsheet('Foliage002',[(x/4,0,(x+1)/4,1) for x in range(4)],(2.6,2.05,1.3),140);cells=[]
    for page in range(4):
        rng=np.random.default_rng(900+page);c=Image.new('RGBA',(N,N),(0,0,0,0));h=Image.new('RGBA',(N,N),(128,128,0,0));dc,dh=ImageDraw.Draw(c),ImageDraw.Draw(h)
        tufts=[(.16+.68*rng.random(),.55+.45*rng.random()) for _ in range(9)];todo=[]
        for tx,vigour in tufts:
            for _ in range(int(64*vigour)+12):
                fan=rng.normal(0,.5);todo.append((rng.random(),tx+rng.normal(0,.028),fan,(.3+.62*rng.random()**.8)*vigour*(1-.18*min(1,abs(fan)))))
        for k in range(130): todo.append((rng.random(),.1+.8*rng.random(),np.clip(rng.normal(0,.7),-1,1),.08+.22*rng.random()))
        for depth,x,fan,H in sorted(todo):
            dead=rng.random()<(.34,.26,.55,.3)[page];w=(.0014+.0022*rng.random())*(1.2 if not dead else .85)
            tone=np.array([[168,146,98],[150,128,86],[184,166,122]][rng.integers(3)] if dead else [[98,112,48],[116,128,62],[82,98,46],[134,138,78]][rng.integers(4)],float)*(.62+.5*depth)*(.86+.28*rng.random())
            pts=[];droop=.16+.5*rng.random()
            snap=.35+.4*rng.random() if dead and rng.random()<.5 else 9;M=22
            for i in range(M+1):
                t=i/M;X=x+fan*H*(.22*t+droop*t*t);Y=H*(t-.42*droop*abs(fan)*t**3)
                if t>snap: X+=np.sign(fan)*(t-snap)*H*.75;Y-=(t-snap)*H*1.35
                pts.append((X*N,(1-max(.002,Y))*N))
            turn=rng.normal(0,.5)
            for i in range(M):
                (ax,ay),(bx,by)=pts[i],pts[i+1]
                t=i/M;wa,wb=[w*N*(1-u**2.2)*(.55+.9*min(1,u*3.2)) for u in(t,(i+1)/M)];dx,dy=bx-ax,by-ay;l=max(1e-3,np.hypot(dx,dy));nx,ny=-dy/l,dx/l
                ao=.34+.66*min(1,(t*H)/.16+.12);col=tone*ao*(1+.22*t)+(np.array([46,26,-6])*max(0,t-.72)*3 if not dead else 0)
                for side,lit in((-1,.82+.12*turn),(1,1.1-.12*turn)):
                    q=[(ax,ay),(bx,by),(bx+side*nx*wb,by+side*ny*wb),(ax+side*nx*wa,ay+side*ny*wa)]
                    dc.polygon(q,fill=tuple(int(max(0,min(255,v*lit))) for v in col)+(255,))
                    dh.polygon(q,fill=(int(max(0,min(255,128+90*(side*.7+turn)*-nx))),int(128+60*fan*t),200 if not dead else 120,255))
        sp=Spray()
        for k in range((6,2,8,3)[page]):
            x=rng.random()-.5;L=np.array([rng.normal(0,.12),.5+.42*rng.random(),0]);W=np.array([.085*L[1],0,0]);sp.sprite((x*.86,.02,.2),L,W,heads[rng.integers(4)],.95)
        if page in(1,3):
            for k in range(5):
                x=(rng.random()-.5)*.8;stem=twig(rng,(x,0,.3),(rng.normal(0,.3),1,0),.3+.3*rng.random(),.2,8);sp.line(stem,np.linspace(.006,.003,8),(122,104,66))
                for i in range(1,8):
                    for q in(-1,1):
                        L=np.array([q*(.075-.007*i)*(.7+.6*rng.random()),.035*rng.random()+(.02 if q>0 else 0),rng.normal(0,.05)])*(.95 if page==3 else .7);sp.sprite(stem[i],L,unit(np.cross(L,[0,.3,1]))*np.linalg.norm(L)*(.62 if page==3 else .5),(mugwort if page==3 else broad)[rng.integers(6)],.7+.35*rng.random())
        c=c.resize((CELL,CELL),Image.LANCZOS);h=h.resize((CELL,CELL),Image.LANCZOS)
        if sp.items:
            a,b=sp.paint();c.alpha_composite(a);h.alpha_composite(b)
        cells.append((c,h))
    save('meadow',cells,74)
def reed():
    # Three plumes of common reed after the seed has flown: a nodding stalk with
    # tiers of hair-fine branches that all hang to one side.
    W,H=512,1024;sheet=Image.new('RGBA',(W*3,H),(0,0,0,0))
    for page in range(3):
        rng=np.random.default_rng(300+page);im=Image.new('RGBA',(W,H),(0,0,0,0));d=ImageDraw.Draw(im);todo=[]
        axis=[(W*(.42+.1*np.sin(t*1.9)+.05*t),H*(.99-.93*t)) for t in np.linspace(0,1,60)]
        for k in range(260):
            t=.02+.9*rng.random()**1.1;x,y=axis[min(59,int(t*59))];side=1 if rng.random()<(.7,.62,.8)[page] else -1
            size=(.16+.5*np.sin(np.pi*min(1,t*.8+.2))**.9)*(.5+.6*rng.random())*W*.72
            todo.append((rng.random(),x,y,side,size,.35+.5*rng.random(),.5+.65*rng.random()))
        for depth,x,y,side,size,out,sag in sorted(todo):
            base=np.array([[140,120,98],[152,133,108],[128,107,90],[164,146,120]][rng.integers(4)],float)*(.6+.5*depth);px,py=x,y;M=20;wave=rng.random()*6
            for i in range(M):
                t=(i+1)/M;nx=x+side*size*out*(t+.25*t*t)+3*np.sin(wave+t*9);ny=y-size*(.95*t-sag*t**2.6);d.line([(px,py),(nx,ny)],fill=tuple(int(v) for v in base*.85)+(255,),width=2)
                way=np.arctan2(ny-py,nx-px)
                for _ in range(4 if i>2 else 1):
                    a=way+rng.normal(0,.5);l=size*(.04+.06*rng.random())+7;tone=base*(.9+.42*rng.random());c=tuple(int(min(255,v)) for v in tone)
                    ex,ey=nx+np.cos(a)*l,ny+np.sin(a)*l+l*.35;d.line([(nx,ny),(ex,ey)],fill=c+(255,),width=2)
                    # Silk, thinner than a pixel at any distance.
                    d.line([(nx,ny),(ex+rng.normal(0,5),ey+rng.normal(3,6))],fill=c+(120,),width=1)
                px,py=nx,ny
        d.line([(int(a),int(b)) for a,b in axis],fill=(150,128,92,255),width=5)
        sheet.paste(im,(W*page,0))
    sheet=bleed(sheet.resize((768,512),Image.LANCZOS),(140,120,98));sheet.save(OUT+'reed.webp',quality=74,alpha_quality=50,method=6,exact=True);print('reed',os.path.getsize(OUT+'reed.webp')//1024)
def budding():
    # The last week of March: red-brown buds on every shoot, and on the lower
    # ones the first folded leaves, no longer than a fingernail.
    sheet=leafsheet('LeafSet014',[(x/3,y/2,(x+1)/3,(y+1)/2) for y in range(2) for x in range(3)],(1.,.94,.58),255);cells=[]
    for page in range(4):
        rng=np.random.default_rng(1700+page);sp=Spray();ends=skeleton(sp,rng,(122,102,88),.0155,.86,10,.95,.6)
        for pts,vigour in ends:
            P=np.array(pts);n=len(P)
            for k in range(6):
                q=P[rng.integers(n-1)];o=unit(P[-1]-P[0])+rng.normal(0,.55,3);b=twig(rng,q,o,.05+.09*rng.random(),.3,4);sp.line(b,np.linspace(.0044,.0026,4),(126,96,78))
                for q in b[1:]:
                    d=unit(rng.normal(0,.5,3)+[0,1,0]);sp.line([q,q+d*.006,q+d*.013],np.array([.0062,.004,.002]),(140,84,58))
                    if rng.random()<.2+.45*(page%2):
                        L=unit(rng.normal(0,.6,3)+[0,.7,.2])*(.016+.012*rng.random());sp.sprite(q,L,unit(np.cross(L,[.2,0,1.]))*np.linalg.norm(L)*.5,sheet[rng.integers(6)],.95+.5*rng.random())
        cells.append(sp.paint())
    save('spray_bud',cells,72)
def willow():
    # Withes. They leave the bough together and fall straight, so the picture
    # is hung upside down: the bottom edge is where they are held.
    sheet=leafsheet('LeafSet014',[(x/3,y/2,(x+1)/3,(y+1)/2) for y in range(2) for x in range(3)],(.94,.92,.52),255);cells=[]
    for page in range(4):
        rng=np.random.default_rng(1900+page);sp=Spray()
        for k in range(30):
            x=(k+.5)/30-.5+rng.normal(0,.02);z=rng.normal(0,.2);H=.55+.42*rng.random()**.7;drift=rng.normal(0,.03);w=rng.random()*6;pts=[]
            for i in range(26):
                t=i/25;pts.append(np.array([x*(.22+.68*t**.55)+drift*t+.006*np.sin(w+t*9),t*H-.01,z]))
            tone=np.array([[156,140,74],[140,122,70],[168,150,84]][rng.integers(3)]);sp.line(pts,np.linspace(.0048,.002,26),tuple(tone))
            for i in range(2,26):
                for s in(-1,1):
                    if rng.random()<.62:
                        # Leaves point on down the withe, close against it.
                        L=np.array([s*(.35+.3*rng.random()),1,rng.normal(0,.4)]);L=unit(L)*(.020+.016*rng.random());sp.sprite(pts[i],L,unit(np.cross(L,[0,.2,1.]))*np.linalg.norm(L)*.3,sheet[rng.integers(6)],.85+.5*rng.random())
        cells.append(sp.paint())
    save('spray_willow',cells,72)
def petal4(rng,tone,deep):
    # Forsythia: four narrow strap petals round a tube.
    n=128;im=Image.new('RGBA',(n,n),(0,0,0,0));d=ImageDraw.Draw(im);c=n/2;a0=rng.random()
    for k in range(4):
        a=a0+k*np.pi/2+rng.normal(0,.12);u=np.array([np.cos(a),np.sin(a)]);v=np.array([-u[1],u[0]]);R=n*.47
        q=[c+u*R*t+v*R*w for t,w in((0,.05),(.35,.16),(.75,.19),(.96,.09),(1,0),(.96,-.09),(.75,-.19),(.35,-.16),(0,-.05))];f=.86+.2*rng.random();d.polygon([tuple(p) for p in q],fill=tuple(int(min(255,x*f)) for x in tone)+(255,));d.line([tuple(c+u*R*.1),tuple(c+u*R*.8)],fill=tuple(int(x*f*.82) for x in tone)+(255,),width=3)
    d.ellipse([c-9,c-9,c+9,c+9],fill=deep+(255,));return im,None,255
def shrubs():
    # Left column forsythia, right column azalea. Both flower on bare canes.
    r0=np.random.default_rng(77);gold=[petal4(r0,t,(196,138,20)) for t in((255,222,60),(255,212,44),(255,230,84),(250,200,40))];pink=[flower(r0,t) for t in((1.04,.62,.84),(1.,.56,.79),(1.08,.68,.9),(.96,.53,.75))];cells=[]
    for page in range(4):
        rng=np.random.default_rng(2100+page);sp=Spray();gild=page%2==0;canes=19 if gild else 9
        for k in range(canes):
            side=(k/(canes-1)-.5)*2;way=(side*(.55 if gild else .7),1,rng.normal(0,.35));pts=twig(rng,(side*.1,-.01,rng.normal(0,.05)),way,(.72 if gild else .56)*(.75+.35*rng.random()),.2*np.sign(side) if gild else .12,16)
            if gild:
                # Long canes arch over at the end.
                for i in range(len(pts)): pts[i]=pts[i]+np.array([side*.24*(i/16)**2.2,-.17*(i/16)**3,0])
            cols=(150,126,84) if gild else (128,104,88);sp.line(pts,np.linspace(.008,.003,16),cols);all=[pts]
            if not gild:
                for j in(6,8,10,12,14):
                    b=twig(rng,pts[j],(rng.normal(0,1),.7,rng.normal(0,.7)),.1+.14*rng.random(),.3,5);sp.line(b,np.linspace(.0045,.0025,5),cols);all.append(b)
            for path in all:
                P=np.array(path);n=len(P);m=int((90 if gild else 26)*(1 if path is pts else .45))
                for _ in range(m):
                    t=(.22+.78*rng.random()) if gild else (1-.3*rng.random()**1.6);i=min(n-2,int(t*(n-1)));p=P[i]+(P[i+1]-P[i])*rng.random();face=unit(rng.normal(0,1,3)+[0,-.1 if gild else .3,.5]);a=unit(np.cross(face,rng.normal(0,1,3)));w=np.cross(face,a);size=(.026 if gild else .046)*(.75+.5*rng.random());at=p+face*(.012 if gild else .02);sp.sprite(at-a*size*.5,a*size,w*size,(gold if gild else pink)[rng.integers(4)],.84+.3*rng.random())
        cells.append(sp.paint())
    save('spray_shrubs',cells,72)
jobs=dict(bud=budding,willow=willow,shrub=shrubs,reed=reed,grass=grass,leaf=leaves,blossom=blossom,pine=pine,bare=bare)
for n in sys.argv[2:] or jobs: jobs[n]()
