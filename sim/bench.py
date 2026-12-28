import time,numpy as np
from env import *
print('cores',NT)
for n in ['broom','pestle','sieve','basket','cauldron','jar']:
    e=Env(n,256,nvar=8); t=time.time()
    for i in range(20): e.obs(); r,_=e.step(e.rng.uniform(-1,1,(256,3)))
    dt=time.time()-t; print(n,'ctrl steps/s %.0f'%(256*20/dt),'mass %.2f'%e.mass.mean(),'bad',e.bad.sum(),'spin',(e.x[:,-1]/SPIN).mean().round(3),'|w|',np.abs(e.x[:,1+e.nq+3:1+e.nq+6]).mean().round(2),flush=True)
