"""gimbal torque, speed, power per object, plain mj_step, nominal model, 3 starts x 30 s"""
from play import *
o={}; damp=SPEC['gimbal']['stall_each']*2/SPEC['gimbal']['noload']
for n in (sys.argv[1:] or [x for x in CFG if os.path.exists(f'ckpt/{x}_mesh_gyro.pt')]):
    p=Pol(f'{n}_mesh_gyro'); F=[];W=[];S=[];sp=[]
    for sd in range(3):
        e=Env(n,1,seed=777+sd,nvar=1,push=False,dr=False); m=e.models[0]; d=mujoco.MjData(m); d.qpos[:]=e.x[0,1:1+e.nq]; d.qvel[:]=e.x[0,1+e.nq:1+e.nq+e.nv]
        for t in range(750):
            e.x[0,1:1+e.nq]=d.qpos; e.x[0,1+e.nq:1+e.nq+e.nv]=d.qvel; a=p(e.obs()); d.ctrl[:]=e.ctrl(a)[0,:3]; e.pa[:]=a
            if np.linalg.norm(e.tgt[0]-e.pos()[0,:2])<REACH: e.newtgt(np.ones(1,bool))
            for _ in range(CD): mujoco.mj_step(m,d); F.append(d.actuator_force[:2]-damp*d.qvel[6:8]); W.append(d.qvel[6:8].copy()); S.append(d.qvel[8]/SPIN); sp.append(d.actuator_force[2]-m.dof_damping[8]*d.qvel[8])
    F=np.array(F);W=np.array(W); st=SPEC['gimbal']['stall_each']*2; mech=np.maximum(F*W,0).sum(1).mean()
    cur=(np.abs(F)/st*.75*2).sum(1).mean() # A at 12 V, two motors per axis, current proportional to torque, 0.75 A stall each
    o[n]=dict(rms_Nm=np.sqrt((F**2).mean(0)).round(3).tolist(),frac_of_stall_rms=float(np.sqrt((F**2).mean())/st),time_above_half_stall=float((np.abs(F)>.5*st).mean()),peak_gimbal_rad_s=float(np.abs(W).max()),mech_W=float(mech),est_elec_W=float(cur*12),wheel_speed_min=float(min(S)),wheel_speed_max=float(max(S)),wheel_motor_rms_mNm=float(np.sqrt(np.mean(np.square(sp)))*1000),est_minutes_on_4p44Wh=float(4.44/(cur*12+np.mean(np.abs(sp))*SPIN)*60)); print(n,{k:np.round(v,3) for k,v in o[n].items() if k in('frac_of_stall_rms','time_above_half_stall','mech_W','est_elec_W','wheel_motor_rms_mNm','est_minutes_on_4p44Wh')},flush=True)
json.dump(o,open('../results/motor_load.json','w'),indent=1)
