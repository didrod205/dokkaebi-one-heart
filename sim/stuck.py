import sys; from ev import *
for t in sys.argv[1:]:
    n=t.split('_')[0]; p=Pol(t); e=Env(n,40,seed=SEED,nvar=40,push=False); R0=q2R(e.x[:,4:8])[:,2].copy()
    for _ in range(1000): e.step(p(e.obs()))
    R=q2R(e.x[:,4:8])[:,2]; print(t); 
    for i in np.where(e.nt==0)[0][:8]: print('  stuck up-vector(body) start',R0[i].round(2),'end',R[i].round(2),'z %.2f'%e.pos()[i,2],'fric %.2f m %.2f'%(e.ml[i].geom_friction[0,0],e.mass[i]))
    ok=np.where(e.nt>0)[0][:6]; print('  ok start',[R0[i].round(1).tolist() for i in ok])
