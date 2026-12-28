"""export/<obj>.xml (meshes by relative name), export/<obj>_policy.json, export/trace_<obj>.json (python reference)"""
import shutil; from play import *; from clear import report
X=os.path.join(ROOT,'export'); fit=report()
def one(n,tag=None):
    tag=tag or f'{n}_mesh_gyro'; p=Pol(tag); xml=build(n).replace(f'meshdir="{A}"','meshdir="assets"'); os.makedirs(f'{X}/assets/{n}',exist_ok=True)
    for f_ in glob.glob(f'{A}/{n}/collision_*.obj'): shutil.copy(f_,f'{X}/assets/{n}/')
    open(f'{X}/{n}.xml','w').write(xml); r=lambda a:np.round(a,7).tolist()
    m=mujoco.MjModel.from_xml_path(f'{X}/{n}.xml'); d=mujoco.MjData(m); d.qpos[3]=1; mujoco.mj_forward(m,d); com=d.subtree_com[1]-d.qpos[:3]
    json.dump(dict(object=n,scale=list(CFG[n]['s']),heart_pos=fit[n]['heart_pos'],com=r(com),total_mass=float(m.body_subtreemass[1]),steps=int(p.steps),obs_mean=r(p.mu),obs_std=r(p.sd),W=[r(w) for w in p.W],b=[r(b) for b in p.b]),open(f'{X}/{n}_policy.json','w'))
    # reference trace with plain mj_step, no noise
    e=Env(n,1,seed=1,nvar=1,push=False,dr=False,heartpos=None); e.com[:]=com
    d=mujoco.MjData(m); mujoco.mj_resetData(m,d); d.qpos[2]=.4; d.qpos[3:7]=[.8,.6,0,0]; d.qvel[8]=SPIN; d.ctrl[:]=[0,0,SPIN]
    for _ in range(400): mujoco.mj_step(m,d)
    e.tgt[:]=[2,1]; e.pa[:]=0; T=[];act=[]
    for t in range(500):
        e.x[0,1:1+e.nq]=d.qpos; e.x[0,1+e.nq:1+e.nq+e.nv]=d.qvel; a=p(e.obs(False)); u=e.ctrl(a)[0,:3]; e.pa[:]=a; d.ctrl[:]=u
        for _ in range(CD): mujoco.mj_step(m,d)
        T.append(d.qpos[:7].tolist()); act.append(u.tolist())
        if np.hypot(*(e.tgt[0]-(d.qpos[:3]+q2R(d.qpos[None,3:7])[0]@com)[:2]))<REACH: e.tgt[0]=[-e.tgt[0,0],e.tgt[0,1]]
    json.dump(dict(q0=[0,0,.4,.8,.6,0,0],target=[2,1],qpos=T,ctrl=act),open(f'{X}/trace_{n}.json','w'))
if __name__=='__main__':
    names=sys.argv[1:] or list(CFG)
    for n in names: one(n); print(n,'exported')
    json.dump(dict(spec=SPEC,wheel_rad_s=SPIN,control_hz=25,physics_dt=.002,substeps=CD,reach_m=REACH,heart_mass=heart_mass(),objects=fit),open(f'{X}/heart.json','w'),indent=1)
