"""Rollout helpers: load policy, evaluate, render."""
import torch,sys,json
from env import *
class Pol:
    def __init__(s,tag):
        c=torch.load(f'ckpt/{tag}.pt',weights_only=False,map_location='cpu'); p=c['pi']; s.no=c['no']; s.steps=c['log'][-1][0]
        s.W=[p[f'{i}.weight'].numpy().astype(float) for i in(0,2,4)]; s.b=[p[f'{i}.bias'].numpy().astype(float) for i in(0,2,4)]; s.mu=c['mu'][:s.no]; s.sd=np.sqrt(c['var'][:s.no]+1e-6)
    def __call__(s,o):
        x=np.clip((o-s.mu)/s.sd,-6,6); x=np.tanh(x@s.W[0].T+s.b[0]); x=np.tanh(x@s.W[1].T+s.b[1]); return np.clip(x@s.W[2].T+s.b[2],-1,1)
class Sampler: pass
def run(name,pol,seed=0,secs=5,shape='mesh',warm=5.0,scale=None,dist=9,push=False,**kw):
    e=Env(name,1,seed=seed,nvar=1,push=push,dr=False,shape=shape,dmin=dist,dmax=dist,scale=scale,**kw)
    e.x[:]=0; e.x[:,3]=.2; e.x[:,4]=1; e.x[:,1+e.nq+8]=SPIN; u=np.zeros((1,e.ncs)); u[:,2]=SPIN; e.sim(u,500); e.newtgt(np.ones(1,bool))
    for _ in range(int(warm*25)): e.step(pol(e.obs()))
    p=[e.pos()[0].copy()]; X=[]
    for t in range(int(secs*25)): e.step(pol(e.obs()),rec=True); X.append(e.last[0,9].copy()); p.append(e.pos()[0].copy())
    return e,np.array(X),np.array(p)
def render_strip(name,pol,seed=0,secs=5,frames=8,txt='',shape='mesh',**kw):
    from soft import draw
    e,X,p=run(name,pol,seed,secs,shape,**kw); v=p[-1]-p[0]; az=np.arctan2(v[1],v[0])+np.pi/2; net=np.linalg.norm(v[:2])/secs; path=np.linalg.norm(np.diff(p[:,:2],axis=0),axis=1).sum()/secs
    out=[draw(name,[X[i][1:8]],[p[i][0],p[i][1],.13],az,shape,kw.get('scale'),txt=(f'{txt} net {net:.2f} m/s' if k==0 else f'{i/25:.1f} s')) for k,i in enumerate(np.linspace(0,len(X)-1,frames).astype(int))]
    return np.concatenate(out,1),net,p
