import numpy as np, mujoco, os
from mujoco import rollout
from heart import *
NT=int(os.environ.get('NT','0')) or os.cpu_count()
CD=20 # physics steps per control (25 Hz)
FULL=int(mujoco.mjtState.mjSTATE_FULLPHYSICS)
CS=int(mujoco.mjtState.mjSTATE_CTRL|mujoco.mjtState.mjSTATE_XFRC_APPLIED)
SPIN=SPEC['wheel']['speed_rpm']*rpm
REACH=0.30
def q2R(q):
    w,x,y,z=q.T
    return np.stack([1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)],-1).reshape(-1,3,3)
class Env:
    def __init__(s,name,n,seed=0,shape='mesh',kind='gyro',nvar=16,push=True,dr=True,scale=None,dmin=1.5,dmax=3.0,heartpos=None):
        s.rng=np.random.default_rng(seed); r=s.rng; s.n=n; s.kind=kind; s.name=name; s.push=push
        s.models=[]
        for i in range(nvar):
            kw=dict(fric=r.uniform(.5,1.),mscale=r.uniform(.85,1.15),dheart=r.uniform(-.004,.004,3),gain=r.uniform(.9,1.1)) if dr else {}
            s.models.append(mujoco.MjModel.from_xml_string(build(name,shape,kind,scale=scale,heartpos=heartpos,**kw)))
        s.vi=np.arange(n)%nvar; s.ml=[s.models[i] for i in s.vi]
        m=s.models[0]; s.nq,s.nv,s.nu=m.nq,m.nv,m.nu; s.nst=mujoco.mj_stateSize(m,FULL); s.ncs=mujoco.mj_stateSize(m,CS)
        s.data=[mujoco.MjData(m) for _ in range(NT)]; s.ro=rollout.Rollout(nthread=NT)
        com=[];mass=[]
        for m in s.models:
            d=mujoco.MjData(m); d.qpos[:]=0; d.qpos[3]=1; mujoco.mj_forward(m,d); com.append(d.subtree_com[1].copy()); mass.append(m.body_subtreemass[1])
        s.com=np.array(com)[s.vi]; s.mass=np.array(mass)[s.vi]
        s.dmin,s.dmax=dmin,dmax
        s.x=np.zeros((n,s.nst)); s.warm=np.zeros((n,s.nv)); s.t=np.zeros(n,int); s.pf=np.zeros((n,3)); s.pt=np.zeros(n,int); s.pn=np.zeros(n,int)
        s.tgt=np.zeros((n,2)); s.pa=np.zeros((n,3)); s.nt=np.zeros(n,int)
        s.nact=3; s.beta=0.; s.ktq=0.; s.pst=getattr(s,'pst',0.); s.pushscale=(.1,1.0); s.gyro_noise=.03; s.light_noise=.03
        s.reset(np.ones(n,bool))
    def newtgt(s,k):
        a=s.rng.uniform(-np.pi,np.pi,k.sum()); d=s.rng.uniform(s.dmin,s.dmax,k.sum())
        s.tgt[k]=s.pos()[k,:2]+np.stack([np.cos(a),np.sin(a)],-1)*d[:,None]
    def reset(s,k):
        n=k.sum()
        if n==0:return
        q=np.zeros((n,s.nq)); v=np.zeros((n,s.nv)); Q=s.rng.normal(size=(n,4)); Q/=np.linalg.norm(Q,axis=1)[:,None]
        if s.pst>0:
            k2=s.rng.random(n); Q[k2<s.pst/2]=[1,0,0,0]; Q[(k2>=s.pst/2)&(k2<s.pst)]=[0,1,0,0]
        q[:,3:7]=Q; q[:,2]=.42
        if s.kind!='rw': q[:,7]=s.rng.uniform(-3,3,n); q[:,8]=s.rng.uniform(-3,3,n)
        if s.kind=='gyro': v[:,8]=SPIN
        s.x[k]=np.concatenate([np.zeros((n,1)),q,v],1)[:,:s.nst]; s.warm[k]=0; s.t[k]=0; s.pa[k]=0; s.nt[k]=0; s.pt[k]=0; s.pn[k]=s.rng.integers(60,150,n)
        # settle: drop with motors holding
        u=np.zeros((s.n,s.ncs)); 
        if s.kind=='gyro': u[:,2]=SPIN
        idx=np.where(k)[0]; s.sim(u,400,idx)
        s.newtgt(k)
    def sim(s,u,nstep,idx=None,rec=False):
        if idx is None: idx=np.arange(s.n)
        c=np.repeat(u[idx][:,None],nstep,1)
        st,_=s.ro.rollout([s.ml[i] for i in idx],s.data,s.x[idx],c,control_spec=CS,nstep=nstep,chunk_size=max(1,len(idx)//(NT*4)))
        s.x[idx]=st[:,-1]
        bad=~np.isfinite(s.x[idx]).all(1)|(np.abs(s.x[idx][:,1:4]).max(1)>100)
        s.bad=np.zeros(s.n,bool); s.bad[idx[bad]]=True
        if s.bad.any(): s.x[s.bad]=0; s.x[s.bad,4]=1; s.x[s.bad,3]=.5
        return st if rec else None
    def pos(s):
        q=s.x[:,1:1+s.nq]; return q[:,:3]+np.einsum('nij,nj->ni',q2R(q[:,3:7]),s.com)
    def obs(s,noise=True):
        q=s.x[:,1:1+s.nq]; v=s.x[:,1+s.nq:1+s.nq+s.nv]; R=q2R(q[:,3:7]); p=q[:,:3]+np.einsum('nij,nj->ni',R,s.com)
        d=s.tgt-p[:,:2]; s.dist=np.linalg.norm(d,axis=1); th=np.arctan2(d[:,1],d[:,0])
        if noise: th=th+s.rng.normal(size=s.n)*s.light_noise
        c,si=np.cos(th),np.sin(th); z=0*c
        H=np.stack([c,si,z,-si,c,z,z,z,z+1],-1).reshape(-1,3,3) # rows: heading axes in world
        B=H@R; s.B=B # body->heading
        w=v[:,3:6]+(s.rng.normal(size=(s.n,3))*s.gyro_noise if noise else 0)
        wH=np.einsum('nij,nj->ni',B,w)
        if s.kind=='rw':
            sp=v[:,6:9]/900; s.dirs=B; ex=[np.einsum('nij,nj->ni',B,sp),sp,np.zeros((s.n,3))]
        else:
            q1,q2=q[:,7],q[:,8]; o=0*q1
            a2=np.stack([np.cos(q1),np.sin(q1),o],-1)              # inner axis in body
            if s.kind=='gyro': n=np.stack([-np.sin(q1)*np.cos(q2),np.cos(q1)*np.cos(q2),np.sin(q2)],-1)
            else: n=-np.stack([np.sin(q1)*np.sin(q2),-np.cos(q1)*np.sin(q2),np.cos(q2)],-1)
            a1=np.stack([o,o,o+1],-1); T=lambda a:np.einsum('nij,nj->ni',B,a)
            s.d1,s.d2=T(np.cross(a1,n)),T(np.cross(a2,n))
            ex=[T(n),T(a2),v[:,6:8]/20,(v[:,8:9]/SPIN if s.kind=='gyro' else o[:,None])]
        ob=np.concatenate([B[:,:,0],B[:,:,2],wH*.2]+ex+[s.pa],1)
        vH=np.einsum('nij,nj->ni',H,v[:,:3])
        s.priv=np.concatenate([ob,vH,p[:,2:3]*3,s.dist[:,None]*.5],1)
        return ob
    def ctrl(s,a):
        u=np.zeros((s.n,s.ncs))
        if s.kind=='rw':
            # action = desired body torque in heading frame; motor limited, brake only opposes wheel spin
            t=-np.einsum('nji,nj->ni',s.B,a); w=s.x[:,1+s.nq+6:1+s.nq+9]
            mot=np.clip(t,-1,1)*.0189*np.clip(1-np.sign(t)*w/982,0,2).clip(0,1); br=(t*w<0)&(np.abs(t)>.5)
            u[:,:3]=np.where(br,np.sign(t)*np.minimum(.6,np.abs(w)*3.7e-5/.04),mot)
        else:
            g=SPEC['gimbal']['cmd_max']; sg=-1 if s.kind=='gyro' else 1
            u[:,0]=np.clip(sg*g*(s.d1*a).sum(1),-g,g); u[:,1]=np.clip(sg*g*(s.d2*a).sum(1),-g,g)
            if s.kind=='gyro': u[:,2]=SPIN
        return u
    def torq(s,u): # shaft torque (DC line) as a fraction of stall, squared, both gimbals
        g=SPEC['gimbal']; st=g['stall_each']*g['n_per_axis']; w=s.x[:,1+s.nq+6:1+s.nq+8]; f_=np.clip(g['kv']*(u[:,:2]-w),-st,st)/st-w/g['noload']; return s.ktq*(f_**2).sum(1)
    def step(s,a,rec=False):
        a=np.clip(a,-1,1); u=s.ctrl(a)
        if s.push:
            st=s.t==s.pn; k=st.sum()
            if k:
                an=s.rng.uniform(-np.pi,np.pi,k); f=s.rng.uniform(*s.pushscale,k)*s.mass[st]*9.81
                du=s.rng.integers(3,26,k); f=f*np.minimum(1,8/du); s.pf[st]=np.stack([np.cos(an)*f,np.sin(an)*f,0*f],-1); s.pt[st]=du; s.pn[st]=s.t[st]+s.rng.integers(75,200,k)
            on=s.pt>0; u[on,s.nu+6:s.nu+9]=s.pf[on]; s.pt[on]-=1
        d0=np.linalg.norm(s.tgt-s.pos()[:,:2],axis=1)
        st=s.sim(u,CD,rec=rec); s.t+=1
        d1=np.linalg.norm(s.tgt-s.pos()[:,:2],axis=1)
        r=np.clip((d0-d1)/.04,-1.,1.)*.2-.001*(a*a).sum(1)-.003*((a-s.pa)**2).sum(1); r-=s.torq(u) if s.ktq else 0; r[s.bad]=-1
        hit=d1<REACH; r+=hit*1.0+s.beta*np.minimum(np.linalg.norm(s.x[:,1+s.nq+3:1+s.nq+6],axis=1),4)/4; s.nt+=hit; s.pa=a.copy(); s.hit=hit
        if hit.any(): s.newtgt(hit)
        done=s.t>=500; s.last=st
        return r,done
