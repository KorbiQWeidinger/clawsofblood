from lib import *
from scipy import ndimage as N
def make(seed=5):
    rng=np.random.default_rng(seed)
    F=Image.open('shots/face.png').convert('RGB')
    k=1600/700;box=[v*k for v in (98,0,582,484)]
    F=F.resize((S,S),Image.LANCZOS,box=box);f=(np.asarray(F)/255.)
    # sky key: smooth area joined to the top corners
    g=G(f.mean(-1),2);e=np.hypot(N.sobel(g,0),N.sobel(g,1));flat=G((e>.035).astype(float),5)<.12
    lab,_=N.label(flat);ids={lab[4,4],lab[4,S-5],lab[4,S//2],lab[300,4],lab[S//3,S-5]}|set(lab[S//20:S*52//100:20,6])|set(lab[S//20:S*2//5:20,S-7])-{0}
    ids-={0};m=np.isin(lab,list(ids));m=N.binary_dilation(m,iterations=9);m=N.binary_fill_holes(m);m=G(m.astype(float),2.2)[...,None]
    Y,X=np.mgrid[0:S,0:S]/2.
    bg=np.zeros((S,S,3));bg[:]=(.010,.004,.012);bg+=np.exp(-((X-512)/430)**2-((Y-330)/420)**2)[...,None]*np.array([.10,.004,.011])
    c=Canvas(bg);V=[]
    for i in range(46):
        a=-np.pi*rng.uniform(-.12,1.12);p=(512+np.cos(a)*250,420+np.sin(a)*250)
        vein(p,a,rng.uniform(5,11),rng.uniform(260,480),rng,V,turn=.13,split=.02)
    V=np.array(V);rng.shuffle(V);h=np.clip(1-V[:,3]*1.1,0,1)
    c.beads(V[:,0],V[:,1],V[:,2]*.42+.9,np.stack([.45+.6*h,.006+.12*h**2,.015+.05*h],1),emit=.3+1.6*h,bloom=.5)
    B=np.asarray(c.out(1.05).resize((S,S),Image.LANCZOS))/255.
    # red rim where the sky meets the bird
    rim=np.clip(G(m[...,0],26)*2.0,0,1)[...,None]*(1-m)
    o=np.clip(f*1.06,0,1)**1.08;l=o.mean(-1,keepdims=True)
    o=o*(1-.45*rim)+rim*(l*1.1+.10)*np.array([1.,.10,.12])
    o=o*np.clip(1.25-((Y-560)/620).clip(0)**1.0,.35,1)[...,None]
    out=o*(1-m)+B*m
    return Image.fromarray((np.clip(out,0,1)*255).astype(np.uint8)).resize((1024,1024),Image.LANCZOS)
if __name__=='__main__':make().save('owl.png')
