import numpy as np
from scipy.ndimage import gaussian_filter as G
from PIL import Image
S=2048
class Canvas:
    """Lit beads over a dark ground, plus an additive light layer that blooms."""
    def __init__(s,bg):
        s.rgb=bg.astype(np.float32).copy(); s.glow=np.zeros((S,S,3),np.float32)
    def beads(s,x,y,r,col,emit=0.,L=(-.45,-.65,.62),amb=.25,bloom=1.):
        """x,y,r in 0..1024 units, painter's order; col n*3 linear; emit n: self light"""
        x=np.asarray(x)*2;y=np.asarray(y)*2;r=np.broadcast_to(np.asarray(r)*2.,x.shape)
        col=np.broadcast_to(np.asarray(col,np.float32),x.shape+(3,));emit=np.broadcast_to(emit,x.shape)
        for i in range(len(x)):
            R=r[i];x0=int(x[i]-R-1);x1=int(x[i]+R+2);y0=int(y[i]-R-1);y1=int(y[i]+R+2)
            x0=max(x0,0);y0=max(y0,0);x1=min(x1,S);y1=min(y1,S)
            if x0>=x1 or y0>=y1:continue
            Y,X=np.mgrid[y0:y1,x0:x1].astype(np.float32)
            dx=(X-x[i])/R;dy=(Y-y[i])/R;d=np.sqrt(dx*dx+dy*dy)
            a=np.clip((1-d)*R,0,1)[...,None]
            nz=np.sqrt(np.clip(1-d*d,0,1));l=np.clip(dx*L[0]+dy*L[1]+nz*L[2],0,1)
            sp=np.clip(l,0,1)**24
            c=col[i]*(amb+l*.9)[...,None]+sp[...,None]*(.25*col[i].max()+.02)
            c=c+col[i]*emit[i]*(.35+.9*nz**2)[...,None]
            p=s.rgb[y0:y1,x0:x1];p*=1-a;p+=c*a
            q=s.glow[y0:y1,x0:x1];q*=1-a;q+=col[i]*a*emit[i]*bloom
    def out(s,exp=1.,bl=(.30,.28,.30,.30)):
        im=s.rgb.copy()
        for w,sg in zip(bl,(6,18,55,150)):
            im+=w*np.stack([G(s.glow[...,k],sg) for k in range(3)],-1)
        im*=exp
        # shoulder keeps hue, hot parts go to white
        lum=im.max(-1,keepdims=True);over=np.clip(lum-1,0,None)
        im=im+over*np.array([.0,.16,.13])
        im=1-np.exp(-im*1.15)
        im=np.clip(im-.004,0,1)**(1/2.0)
        l=(im@np.array([.3,.59,.11]))[...,None];im=np.clip(l+(im-l)*1.3,0,1);im=im*(.62+.38*im*(2-im))
        im=im+(np.random.default_rng(1).random(im.shape)-.5)/255
        return Image.fromarray((np.clip(im,0,1)*255+.5).astype(np.uint8)).resize((1024,1024),Image.LANCZOS)
def bolt(p,q,rng,rough=.16,n=7):
    P=np.array([p,q],float)
    for k in range(n):
        d=P[1:]-P[:-1];m=(P[1:]+P[:-1])/2
        nrm=np.stack([-d[:,1],d[:,0]],1)
        m=m+nrm*(rng.uniform(-1,1,len(m))*rough)[:,None]
        O=np.empty((len(P)*2-1,2));O[::2]=P;O[1::2]=m;P=O
    return P
def resample(P,step):
    d=np.r_[0,np.cumsum(np.hypot(*(P[1:]-P[:-1]).T))];t=np.arange(0,d[-1],step)
    return np.stack([np.interp(t,d,P[:,0]),np.interp(t,d,P[:,1])],1),t/d[-1]
def vein(p,a,w,length,rng,out,depth=0,turn=.10,keep=None,split=.02,gen=0.):
    """grow a branching vessel; appends (x,y,width,generation 0..1)"""
    x,y=p;home=a;t=0
    while t<length and w>.8:
        st=max(1.6,w*.55);a+=rng.normal(0,turn);a+=(home-a)*.06
        x+=np.cos(a)*st;y+=np.sin(a)*st;t+=st
        if keep is not None and not keep(x,y):break
        out.append((x,y,w,gen+t/length*.5));w*=1-.55*st/length
        if depth<4 and rng.random()<split*st/2.5:
            sgn=rng.choice([-1,1]);vein((x,y),a+sgn*rng.uniform(.35,.8),w*.68,(length-t)*rng.uniform(.5,.9),rng,out,depth+1,turn,keep,split,gen+t/length*.5)
            a-=sgn*.18;home-=sgn*.1
