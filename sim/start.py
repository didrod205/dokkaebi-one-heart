"""web start poses: standing (as modelled) and turned over; 20 noise seeds, nominal model, 60 s"""
from play import *
def go(n,q0,pol,N=20,secs=60):
    e=Env(n,N,seed=4242,nvar=1,push=False,dr=False); e.x[:]=0; e.x[:,3]=.2; e.x[:,4:8]=q0; e.x[:,1+e.nq+8]=SPIN; u=np.zeros((N,e.ncs)); u[:,2]=SPIN; e.sim(u,500); e.nt[:]=0; e.pa[:]=0
    e.tgt[:]=0; e.newtgt(np.ones(N,bool)); t1=np.full(N,np.nan)
    for t in range(secs*25): e.step(pol(e.obs())); k=np.isnan(t1)&(e.nt>0); t1[k]=t/25
    return dict(success3=float((e.nt>=3).mean()),one=float((e.nt>=1).mean()),t_first_median=None if np.isnan(t1).all() else float(np.nanmedian(t1)))
if __name__=='__main__':
    o={}
    for n in (sys.argv[2:] or CFG):
        p=Pol(sys.argv[1].format(n)); o[n]=dict(standing=go(n,[1,0,0,0],p),turned_over=go(n,[0,1,0,0],p)); print(n,o[n],flush=True)
    if len(sys.argv)<3: json.dump(o,open('../results/start_pose.json','w'),indent=1)
