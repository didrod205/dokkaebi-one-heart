import mujoco,json,glob,numpy as np,os
out={}
for k in ['broom','pestle','sieve','basket','cauldron','jar']:
    m=json.load(open(f'assets/{k}/meta.json')); I=np.array(m['inertia'])
    fs=sorted(glob.glob(f'assets/{k}/collision_*.obj'))
    A=''.join(f'<mesh name="c{i}" file="{os.path.abspath(f)}"/>' for i,f in enumerate(fs)); G=''.join(f'<geom type="mesh" mesh="c{i}" mass="0" friction=".7 .01 .001"/>' for i in range(len(fs)))
    z=-m['bounds'][0][2]+.03
    x=f'<mujoco><option timestep=".002" integrator="implicitfast"/><asset>{A}</asset><worldbody><geom type="plane" size="5 5 .1"/><body pos="0 0 {z}"><freejoint/><inertial pos="0 0 0" mass="{m["mass"]}" fullinertia="{I[0,0]} {I[1,1]} {I[2,2]} {I[0,1]} {I[0,2]} {I[1,2]}"/>{G}</body></worldbody></mujoco>'
    M=mujoco.MjModel.from_xml_string(x); d=mujoco.MjData(M); pen=0
    for t in range(2500):
        mujoco.mj_step(M,d)
        if d.ncon: pen=min(pen,d.contact.dist[:d.ncon].min())
    R=np.zeros(9); mujoco.mju_quat2Mat(R,d.qpos[3:7]); tilt=np.degrees(np.arccos(np.clip(R[8],-1,1)))
    out[k]=dict(parts=len(fs),final_speed=round(float(np.linalg.norm(d.qvel[:3])),5),final_spin=round(float(np.linalg.norm(d.qvel[3:])),5),tilt_deg=round(float(tilt),2),max_penetration_mm=round(-1000*pen,2)); print(k,out[k])
json.dump(out,open('evidence/drop_test.json','w'),indent=1)
