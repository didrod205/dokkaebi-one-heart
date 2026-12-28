from play import *
N=40; SEED=90210   # evaluation seeds never used in training (training env seeds 1000..1010)
def lamps(name,pol,shape='mesh',n=N,seed=SEED,push=False,secs=60,**kw):
    """3 lamps, one after another, 1.5-3 m apart, random floor/mass/heart offset per trial"""
    e=Env(name,n,seed=seed,shape=shape,nvar=n,push=push,**kw); T3=np.full(n,np.nan); path=np.zeros(n); prog=np.zeros(n); up0=q2R(e.x[:,4:8])[:,2,2].copy(); p0=e.pos(); bad=np.zeros(n,bool)
    for t in range(secs*25):
        d0=np.linalg.norm(e.tgt-p0[:,:2],axis=1); tg=e.tgt.copy(); e.step(pol(e.obs())); p=e.pos(); path+=np.linalg.norm(p[:,:2]-p0[:,:2],axis=1); prog+=d0-np.linalg.norm(tg-p[:,:2],axis=1); p0=p; bad|=e.bad
        k=np.isnan(T3)&(e.nt>=3); T3[k]=e.t[k]/25
    return dict(n=n,success3=float((e.nt>=3).mean()),n_facedown_start=int((up0<-.8).sum()),success3_facedown=float((e.nt[up0<-.8]>=3).mean()) if (up0<-.8).any() else None,success3_other=float((e.nt[up0>=-.8]>=3).mean()),at_least1=float((e.nt>=1).mean()),lamps_mean=float(np.minimum(e.nt,99).mean()),speed_toward=float(prog.mean()/secs),speed_path=float(path.mean()/secs),t3_median=None if np.isnan(T3).all() else float(np.nanmedian(T3)),blown=int(bad.sum()))
def pushrec(name,pol,shape='mesh',n=N,seed=SEED+1,mult=.5,**kw):
    """one lateral shove of mult*M*g for 0.2 s at t=6 s. Recovered: some 1 s window within 5 s after the shove with progress speed >= 50% of the same policy's mean speed before it"""
    e=Env(name,n,seed=seed,shape=shape,nvar=n,push=True,dmin=30,dmax=30,**kw); e.pn[:]=10**9; D=[]; dv=None
    for t in range(12*25):
        if t==150:
            d=e.tgt-e.pos()[:,:2]; th=np.arctan2(d[:,1],d[:,0])+np.pi/2*e.rng.choice([-1,1],n); f=mult*e.mass*9.81; e.pf[:]=np.stack([np.cos(th)*f,np.sin(th)*f,0*f],-1); e.pt[:]=5; pb=e.pos()
        if t==155: dv=np.linalg.norm((e.pos()-pb)[:,:2],axis=1)
        D.append(np.linalg.norm(e.tgt-e.pos()[:,:2],axis=1)); e.step(pol(e.obs()))
    D=np.array(D); base=(D[50]-D[150]).mean()/4; w=(D[155:275-0]-D[180:300])/1.0; ok=(w[:,:]>=.5*base); rec=ok.any(0)&(base>.02)
    first=np.where(rec,ok.argmax(0)/25,np.nan)
    return dict(n=n,mult=mult,base_speed=float(base),recovered=float(rec.mean()),t_rec_median=None if np.isnan(first).all() else float(np.nanmedian(first)),disp_during_shove=float(dv.mean()))
def gait(name,pol,shape='mesh',seeds=6,**kw):
    """nominal model, 6 starts x 10 s after 3 s warmup; slip ratio, air time, which body axis it rolls about, height bobbing"""
    o=[];sls=[];pths=[]
    for sd in range(seeds):
        e=Env(name,1,seed=SEED+50+sd,nvar=1,push=False,dr=False,shape=shape,dmin=30,dmax=30,**kw); m=e.models[0]; d=mujoco.MjData(m)
        for _ in range(75): e.step(pol(e.obs()))
        sl=air=pth=0; W=[];Z=[];p0=e.pos()[0]; S=p0.copy(); up=[]
        for t in range(250):
            e.step(pol(e.obs()),rec=True); p=e.pos()[0]; pth+=np.linalg.norm((p-p0)[:2]); p0=p; Z.append(p[2])
            for st in e.last[0][4::5]:
                d.qpos[:]=st[1:1+e.nq]; d.qvel[:]=st[1+e.nq:1+e.nq+e.nv]; mujoco.mj_forward(m,d); fs=0;vs=0
                for c in range(d.ncon):
                    ft=np.zeros(6); mujoco.mj_contactForce(m,d,c,ft); r=d.contact[c].pos-d.qpos[:3]; R=d.xmat[1].reshape(3,3); v=d.qvel[:3]+np.cross(R@d.qvel[3:6],r); fs+=ft[0]; vs+=ft[0]*np.hypot(v[0],v[1])
                if fs>1e-6: sl+=vs/fs*.01
                else: air+=1
                W.append(d.qvel[3:6].copy())
        W=np.array(W); aw=(W**2).mean(0); net=np.linalg.norm((p0-S)[:2])
        sls.append(sl);pths.append(pth); o.append([net/10,pth/10,0,air/1250,*(aw/aw.sum()),np.std(Z)*1000,np.linalg.norm(W,axis=1).mean()/2/np.pi, np.abs(np.diff(np.sign(np.array(Z)-np.mean(Z)))).sum()/2/2/10])
    k=['net_speed','path_speed','slip_per_path','air_frac','roll_share_x','roll_share_y','roll_share_z','bob_mm','rev_per_s','bob_hz']; g=dict(zip(k,np.mean(o,0).round(4).tolist())); g['slip_per_path']=round(sum(sls)/sum(pths),4); g['net_each_start']=np.round([x[0] for x in o],3).tolist(); return g
if __name__=='__main__':
    for t in sys.argv[1:]:
        n=t.replace('cmp_','').split('_')[0]; p=Pol(t); print(t,lamps(n,p),pushrec(n,p),gait(n,p),sep='\n  ')
