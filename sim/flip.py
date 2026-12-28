from env import *
def flip(name,T=50,K=10,n=512,its=14,tilt=.0,**kw):
    e=Env(name,n,seed=3,nvar=1,push=False,dr=False,dmin=30,dmax=30,**kw)
    # start flat, settled
    e.x[:]=0; e.x[:,3]=.2; e.x[:,4]=1; e.x[:,1+e.nq+8]=SPIN; u=np.zeros((n,e.ncs));u[:,2]=SPIN; e.sim(u,500); x0=e.x[:1].repeat(n,0); z0=e.pos()[0,2]
    mu=np.zeros((K,3)); sd=np.ones((K,3))*.8; best=0; e.tgt[:]=[30,0]
    for it in range(its):
        k=mu+sd*e.rng.normal(size=(n,K,3)); e.x[:]=x0; e.pa[:]=0; zm=np.zeros(n)
        for t in range(T):
            e.obs(False); e.step(k[:,min(K-1,t*K//T)]); R=q2R(e.x[:,4:8]); zm=np.maximum(zm,1-np.abs(R[:,2,2]))  # tilt of the disc from flat
        i=np.argsort(-zm)[:40]; mu=k[i].mean(0); sd=k[i].std(0)+.05; best=max(best,zm.max())
    return z0,best,np.degrees(np.arccos(1-best))
if __name__=='__main__':
    for kw in [dict(),dict(heartpos=(.0985,-.0174,.042)),dict(scale=.95,heartpos=(0,-.06,.042)),dict(scale=.95,heartpos=(.0985,-.0174,.042)),dict(scale=.8)]: print('sieve',kw,'max tilt deg %.0f'%flip('sieve',**kw)[2],flush=True)
    print('basket', flip('basket')[2], flip('basket',scale=.8)[2])
