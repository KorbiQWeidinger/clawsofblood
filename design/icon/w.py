from lib import *
def make(seed=3):
    rng=np.random.default_rng(seed)
    Y,X=np.mgrid[0:S,0:S]/2.
    d=np.hypot((X-512)/560,(Y-560)/520);g=np.exp(-d**2*2.2)[...,None]
    bg=np.array([.006,.006,.014])+g*np.array([.085,.004,.012])+np.clip(1-Y/500,0,1)[...,None]*np.array([.006,.010,.026])
    c=Canvas(bg)
    # dust
    n=1400;c.beads(rng.uniform(10,1014,n),rng.uniform(10,1014,n),rng.uniform(.8,2.6,n),(.30,.03,.05),emit=rng.uniform(0,.8,n))
    P=np.array([(150,200),(344,712),(512,350),(680,712),(874,200)],float)
    # vessels leaving the two feet and the tips
    V=[]
    for (fx,fy) in (P[1],P[3]):
        for a in np.linspace(-.12,np.pi+.12,11):
            vein((fx,fy),a+rng.normal(0,.08),rng.uniform(5,12),rng.uniform(200,400),rng,V,turn=.12,split=.022,keep=lambda x,y:14<x<1010 and 14<y<1010)
    for i in(0,4,2):
        for a in rng.uniform(-np.pi*.95,-.05*np.pi,4):vein(P[i],a,5,130,rng,V,turn=.16,split=.02,keep=lambda x,y:14<x<1010 and 14<y<1010)
    V=np.array(V);rng.shuffle(V);h=np.clip(1-V[:,3]*1.3,0,1);j=rng.normal(0,.35,(len(V),2))*V[:,2:3]
    c.beads(V[:,0]+j[:,0],V[:,1]+j[:,1],V[:,2]*.40+.7,np.stack([.42+.6*h,.006+.12*h**2,.015+.05*h],1),emit=.25+1.5*h**1.5,bloom=.5)
    # W: every stroke a strike
    pts=[]
    for a,b in zip(P[:-1],P[1:]):
        u=(b-a);nrm=np.array([-u[1],u[0]])/np.hypot(*u);m1=a+u*.44+nrm*20;m2=a+u*.56-nrm*20
        for p,q in((a,m1),(m1,m2),(m2,b)):pts.append(bolt(p,q,rng,.05,5)[:-1])
    pts=np.vstack(pts+[P[-1:]]);Q,t=resample(pts,2.0)
    w=36*np.clip(np.minimum(t,1-t)/.13,.12,1)**.75
    for g,cl,cl2,em,sc in((9,(.50,.008,.03),(.9,.03,.05),.12,1.0),(6,(1,.05,.05),(1,.12,.07),.9,.62),(4,(1,.5,.38),(1,.8,.7),2.4,.3)):
        q=np.repeat(Q,g,0);ww=np.repeat(w,g);n=len(q);r=np.sqrt(rng.random(n))*ww*sc;a=rng.uniform(0,2*np.pi,n)
        mix=rng.random((n,1));o=rng.permutation(n)
        c.beads((q[:,0]+np.cos(a)*r)[o],(q[:,1]+np.sin(a)*r)[o],rng.uniform(2.6,5.6,n)*(1.15 if em<1 else .9),np.array(cl)*(1-mix)+np.array(cl2)*mix,emit=em,bloom=.4)
    return c.out(1.05,(.35,.3,.3,.3))
if __name__=='__main__':make().save('w.png')
