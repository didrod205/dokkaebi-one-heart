import os; os.environ["ONEDNN_MAX_CPU_ISA"]="ASIMD"
import sys,time,json,argparse,numpy as np,torch,torch.nn as nn,os
from env import *
torch.backends.mkldnn.enabled=False; torch.set_num_threads(4)
def mlp(i,o,h): return nn.Sequential(nn.Linear(i,h),nn.Tanh(),nn.Linear(h,h),nn.Tanh(),nn.Linear(h,o))
def main(a):
    if os.path.exists('STOP') and not a.tag: sys.exit()
    tag=a.tag or f'{a.name}_{a.shape}_{a.kind}'; ck=f'ckpt/{tag}.pt'
    torch.manual_seed(a.seed); e=Env(a.name,a.n,seed=a.seed+1000,shape=a.shape,kind=a.kind,scale=a.scale,heartpos=eval(a.hp) if a.hp else None); e.ktq=a.ktq; e.pst=a.pst; e.t[:]=e.rng.integers(0,500,a.n); e.pn+=e.t
    o=e.obs(); no,npv=o.shape[1],e.priv.shape[1]
    pi=mlp(no,3,64); vf=mlp(npv,1,128); ls=nn.Parameter(torch.full((3,),-.5))
    with torch.no_grad(): pi[-1].weight*=.05
    mu=np.zeros(npv); var=np.ones(npv); cnt=1e-3
    ps=[*pi.parameters(),*vf.parameters(),ls]; opt=torch.optim.Adam(ps,lr=a.lr); it0=0; log=[]
    if a.resume and os.path.exists(ck):
        c=torch.load(ck,weights_only=False); pi.load_state_dict(c['pi']); vf.load_state_dict(c['vf']); ls.data=c['ls']; mu,var,cnt=c['mu'],c['var'],c['cnt']; it0=c['it']; log=c['log']; opt.load_state_dict(c['opt'])
    T=32; its=int(a.steps/(T*a.n)); t0=time.time(); lr=a.lr; ts=t0
    def save(it): torch.save(dict(pi=pi.state_dict(),vf=vf.state_dict(),ls=ls.data,mu=mu,var=var,cnt=cnt,it=it,log=log,opt=opt.state_dict(),no=no,args=vars(a)),ck+'.tmp'); os.replace(ck+'.tmp',ck)
    ep=[]
    for it in range(it0,its):
        e.beta=.03*max(0,1-it/its/.5)
        O=np.zeros((T,a.n,npv),np.float32);A=np.zeros((T,a.n,3),np.float32);LP=np.zeros((T,a.n),np.float32);Rw=np.zeros((T,a.n));D=np.zeros((T,a.n));V=np.zeros((T+1,a.n))
        for t in range(T):
            e.obs(); p=e.priv
            if it<its*.6: # running norm
                bm,bv=p.mean(0),p.var(0); w=a.n; d=bm-mu; tot=cnt+w; mu=mu+d*w/tot; var=(var*cnt+bv*w+d*d*cnt*w/tot)/tot; cnt=min(tot,2e6)
            x=np.clip((p-mu)/np.sqrt(var+1e-6),-6,6).astype(np.float32); O[t]=x; xt=torch.from_numpy(x)
            with torch.no_grad():
                m=pi(xt[:,:no]); V[t]=vf(xt)[:,0].numpy(); s=ls.exp(); ac=m+s*torch.randn_like(m); LP[t]=(-.5*((ac-m)/s)**2-ls).sum(1).numpy()
            A[t]=ac.numpy(); r,dn=e.step(A[t]); 
            # bootstrap through time limit / target switch: treat hit as a continuing task
            Rw[t]=r; D[t]=dn|e.bad
            if dn.any():
                e.obs(); xx=torch.from_numpy(np.clip((e.priv-mu)/np.sqrt(var+1e-6),-6,6).astype(np.float32))
                with torch.no_grad(): Rw[t]+=dn*.99*vf(xx)[:,0].numpy()
                ep+=list(e.nt[dn])
            k=dn|e.bad
            if k.any(): e.reset(k)
        e.obs(); xt=torch.from_numpy(np.clip((e.priv-mu)/np.sqrt(var+1e-6),-6,6).astype(np.float32))
        with torch.no_grad(): V[T]=vf(xt)[:,0].numpy()
        adv=np.zeros((T,a.n)); g=0
        for t in reversed(range(T)):
            dl=Rw[t]+.99*V[t+1]*(1-D[t])-V[t]; g=dl+.99*.95*(1-D[t])*g; adv[t]=g
        ret=adv+V[:-1]; f=lambda z:torch.from_numpy(z.reshape(T*a.n,-1).astype(np.float32)).squeeze(-1)
        bO,bA,bL,bG,bR=f(O),f(A),f(LP),f(adv),f(ret); bG=(bG-bG.mean())/(bG.std()+1e-6); kl=0
        for _ in range(5):
            pm=torch.randperm(T*a.n)
            for i in range(0,T*a.n,4096):
                j=pm[i:i+4096]; m=pi(bO[j][:,:no]); s=ls.exp(); lp=(-.5*((bA[j]-m)/s)**2-ls).sum(1); rt=(lp-bL[j]).exp()
                loss=-torch.min(rt*bG[j],rt.clamp(.8,1.2)*bG[j]).mean()+.5*((vf(bO[j])[:,0]-bR[j])**2).mean()-.006*(1-it/its)*ls.sum()
                opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(ps,.7); opt.step(); ls.data.clamp_(max(-2.5,-.7-3.0*max(0,it/its-.4)),.3-3.0*max(0,it/its-.4))
                kl+=float((bL[j]-lp).mean().detach())
        kl/=5*max(1,T*a.n//4096); lr=min(1e-3,max(1e-4,lr*(1.3 if kl<.006 else .75 if kl>.02 else 1)))
        for q in opt.param_groups:q['lr']=lr
        if it%10==0 or it==its-1:
            log.append([ (it+1)*T*a.n, float(Rw.mean()), float(np.mean(ep[-300:])) if ep else 0, float(ls.exp().mean())]); print('%s %d r %.4f lamps/20s %.2f sd %.2f lr %.1e %.0fs'%(tag,*log[-1],lr,time.time()-t0),flush=True)
        if os.path.exists('STOP') and not a.tag: break
        if time.time()-ts>45: save(it+1); ts=time.time()
    save(its); print('DONE',tag,flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('name'); p.add_argument('--shape',default='mesh'); p.add_argument('--kind',default='gyro'); p.add_argument('--steps',type=float,default=3e6); p.add_argument('--n',type=int,default=512); p.add_argument('--lr',type=float,default=5e-4); p.add_argument('--seed',type=int,default=0); p.add_argument('--tag',default=''); p.add_argument('--resume',type=int,default=1); p.add_argument('--pst',type=float,default=0.); p.add_argument('--ktq',type=float,default=0.); p.add_argument('--hp',default=''); p.add_argument('--scale',type=float,default=None); main(p.parse_args())
