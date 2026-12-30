from lib import *
def make(seed=4):
    rng=np.random.default_rng(seed)
    Y,X=np.mgrid[0:S,0:S]/2.
    bg=np.zeros((S,S,3));bg[:]=(.006,.004,.008)
    c=Canvas(bg);cx,cy=512,520;R=318
    # eye opening: tilted almond, sharp inner corner
    def lid(x):
        u=np.clip((x-cx)/470,-1,1)
        return cy-60*u-(1-np.abs(u)**2.1)*292, cy-60*u+(1-np.abs(u)**2.0)*262
    inside=lambda x,y:(lambda l:(y>l[0])&(y<l[1]))(lid(x))
    # sclera: deep wine beads
    n=26000;x=rng.uniform(20,1004,n);y=rng.uniform(150,900,n);k=inside(x,y);x,y=x[k],y[k]
    d=np.hypot(x-cx,y-cy);c.beads(x,y,rng.uniform(3,6,len(x)),np.stack([.05+.0*x,.004+0*x,.012+0*x],1)*np.clip(1.6-d/420,.25,1)[:,None])
    # iris bed
    n=30000;t=rng.uniform(0,2*np.pi,n);r=R*np.sqrt(rng.random(n));x=cx+np.cos(t)*r;y=cy+np.sin(t)*r;k=inside(x,y)
    x,y,r=x[k],y[k],r[k];f=r/R
    col=np.stack([.20-.13*f,.012-.006*f,.018+.0*f],1);c.beads(x,y,rng.uniform(2.5,5,len(x)),col,emit=.25*(1-f))
    # veins from the slit out to the rim
    V=[]
    keep=lambda x,y:np.hypot(x-cx,y-cy)<R*1.0
    N=54
    for i in range(N):
        t=2*np.pi*(i+rng.uniform(-.3,.3))/N
        p=(cx+np.cos(t)*62,cy+np.sin(t)*190)
        ang=np.arctan2(p[1]-cy,(p[0]-cx)*1.35)
        vein(p,ang,rng.uniform(6,11),rng.uniform(230,330),rng,V,keep=keep,turn=.13,split=.03)
    V=np.array(V);V=V[inside(V[:,0],V[:,1])];rng.shuffle(V)
    d=np.hypot(V[:,0]-cx,V[:,1]-cy)/R
    slit=np.hypot((V[:,0]-cx)/62,(V[:,1]-cy)/190);h=np.clip(1.9-slit*.42,0,1.2)
    pulse=np.exp(-((d-.80)/.10)**2)
    j=rng.normal(0,.35,(len(V),2))*V[:,2:3]
    col=np.stack([.62+.4*h,.010+.115*h**3+.015*pulse,.02+.03*h],1)
    c.beads(V[:,0]+j[:,0],V[:,1]+j[:,1],V[:,2]*.42+1.1,col,emit=.4+1.5*h**2+.7*pulse,bloom=.5)
    # dark limbal ring
    n=9000;t=rng.uniform(0,2*np.pi,n);r=R+rng.normal(10,13,n);x=cx+np.cos(t)*r;y=cy+np.sin(t)*r;k=inside(x,y)
    c.beads(x[k],y[k],rng.uniform(4,8,k.sum()),(.012,.002,.005))
    # slit pupil
    m=np.clip((1-np.hypot((X-cx)/66,(Y-cy)/205))*30,0,1)[...,None]
    c.rgb=c.rgb*(1-m)+m*np.array([.002,.001,.002]);c.glow*=1-m
    # the strike inside it
    P=np.array([(cx+16,cy-262),(cx-14,cy-95),(cx+24,cy-62),(cx-22,cy+66),(cx+13,cy+88),(cx-10,cy+232)],float)
    pts=[]
    for a,b in zip(P[:-1],P[1:]):pts.append(bolt(a,b,rng,.05,5)[:-1])
    pts=np.vstack(pts);Q,t=resample(pts,2.2)
    w=11*np.sin(np.pi*np.clip(t*.92+.06,0,1))**.6+2
    for g,colr,em,sc in ((3,(1,.10,.08),1.3,1.),(2,(1,.62,.5),3.2,.55)):
        for _ in range(g):
            j=rng.normal(0,.42,(len(Q),2))*w[:,None]*sc
            c.beads(Q[:,0]+j[:,0],Q[:,1]+j[:,1],w*.33*sc+1.6,colr,emit=em,bloom=.6)
    # upper shade on the eyeball
    top,bot=lid(X);sh=np.clip((Y-top)/120,0,1);sh=(.25+.75*sh)[...,None];I=inside(X,Y)[...,None]
    c.rgb=np.where(I,c.rgb*sh,c.rgb);c.glow=np.where(I,c.glow*sh,c.glow)
    # hide: rows of scales, big near the border, small at the lid, lit by the eye
    H=[]
    for sgn in(-1,1):
        for row in range(56):
            off=row*13.
            for xx in np.arange(-60,1085,9+row*.42):
                l=lid(np.array(xx+rng.normal(0,2)));yy=(l[0]-off) if sgn<0 else (l[1]+off)
                H.append((xx+rng.normal(0,2),yy+rng.normal(0,2.5),6.5+row*.32,row,sgn))
    H=np.array(H);H=H[np.argsort(-H[:,3],kind='stable')];H=H[(H[:,1]>-60)&(H[:,1]<1084)]
    near=np.exp(-H[:,3]/3.2);mid=np.exp(-H[:,3]/13)
    f=np.clip(1-np.abs(H[:,0]-cx)/560,0,1)
    base=np.stack([.012+.09*mid*f+.75*near*f,.010+.012*mid+.05*near*f,.022+.012*mid+.03*near],1)
    base+=np.where(H[:,4]<0,1,0)[:,None]*np.array([.012,.022,.05])*np.clip((H[:,3]/30),0,1)[:,None]
    c.beads(H[:,0],H[:,1],H[:,2],base,emit=.7*near*f,bloom=.35)
    # wet glint: a curved window of cool light, dense in the middle
    n=2600;t=rng.normal(-2.42,.17,n);r=218+rng.normal(0,11,n)*np.exp(-((t+2.42)/.3)**2);x=cx+np.cos(t)*r;y=cy+np.sin(t)*r*.86
    k=inside(x,y-16);c.beads(x[k],y[k],rng.uniform(1.5,3.8,k.sum()),(.62,.88,1),emit=1.6,bloom=.4)
    n=260;t=rng.normal(.72,.12,n);r=226+rng.normal(0,4,n);c.beads(cx+np.cos(t)*r,cy+np.sin(t)*r*.8,rng.uniform(1.2,2.6,n),(.35,.75,1),emit=.7,bloom=.4)
    return c.out(1.05)
if __name__=='__main__':make().save('eye.png')
