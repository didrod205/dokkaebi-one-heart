from env import *
from clear import clearance,_t
from scipy.spatial import ConvexHull
def flip2(name,q0,T=75,K=15,n=384,its=12,gen=10,**kw):
    e=Env(name,n,seed=3,nvar=1,push=False,dr=False,dmin=30,dmax=30,**kw)
    e.x[:]=0; e.x[:,3]=.25; e.x[:,4:8]=q0; e.x[:,1+e.nq+8]=SPIN; u=np.zeros((n,e.ncs));u[:,2]=SPIN; e.sim(u,600); x0=e.x[:1].repeat(n,0); r0=q2R(x0[:1,4:8])[0,2]
    mu=np.zeros((K,3)); sd=np.ones((K,3))*.8; best=0; e.tgt[:]=[30,0]
    for it in range(its):
        k=mu+sd*e.rng.normal(size=(n,K,3)); e.x[:]=x0; e.pa[:]=0; zm=np.zeros(n)
        for t in range(T):
            e.obs(False); e.step(k[:,min(K-1,t*K//T)]); zm=np.maximum(zm,1-q2R(e.x[:,4:8])[:,2]@r0)
        i=np.argsort(-zm)[:30]; mu=k[i].mean(0); sd=k[i].std(0)+.05; best=max(best,zm.max())
    return round(float(np.degrees(np.arccos(max(-1,1-best)))))
def hull(name,p):
    clearance(name,(0,0,0)); H=ConvexHull(_t[name].data[::40]); return float((-(H.equations[:,:3]@np.array(p)+H.equations[:,3])).min())
UP=[1,0,0,0]; DN=[0,1,0,0]
if __name__=='__main__':
    for p in [(0,0,.018),(0,0,.06),(.05,0,.03),(.05,0,.06),(.05,0,.0)]: print('jar',p,'free',round(clearance('jar',p)*1000),'hull',round(hull('jar',p)*1000),'up',flip2('jar',UP,heartpos=p),'down',flip2('jar',DN,heartpos=p),flush=True)
    for p in [(.0016,.125,.08),(.0016,.14,.075),(.0016,.15,.07),(.06,.12,.075),(.0016,.145,.085)]: print('basket',p,'free',round(clearance('basket',p)*1000),'hull',round(hull('basket',p)*1000),'up',flip2('basket',UP,heartpos=p),'down',flip2('basket',DN,heartpos=p),flush=True)
    print('cauldron',flip2('cauldron',UP),flip2('cauldron',DN),'broom',flip2('broom',UP),flip2('broom',DN),'sieve',flip2('sieve',UP),flip2('sieve',DN))
