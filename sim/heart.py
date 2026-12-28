"""Heart module specification + MJCF builder. Units m, kg, s."""
import json, os, glob, math
import numpy as np
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A=os.path.join(ROOT,'assets')
KGCM=0.0980665
rpm=2*math.pi/60
# flywheel: tungsten-alloy rim
RHO_W=17500.; RO,RI,HW=0.0250,0.0140,0.0150
m_rim=RHO_W*math.pi*(RO**2-RI**2)*HW
Iz_rim=.5*m_rim*(RO**2+RI**2); It_rim=m_rim*(3*(RO**2+RI**2)+HW**2)/12
SPEC=dict(
 diameter=0.085,
 wheel=dict(mass=m_rim+0.012, Iz=Iz_rim+0.012*(0.012**2)/2, It=It_rim+0.012*(0.012**2)/4, speed_rpm=14000),
 wheel_motor=dict(stall=0.0224, rpm_per_V=1080, volt=14.8, mass=0.022, max_rpm=15000),
 gimbal=dict(n_per_axis=2, ratio=298, stall_each=3.3*KGCM, noload=110*rpm, mass_each=0.0095, cmd_max=9.8, armature=4e-4*(298/150)**2, kv=0.25),
 masses=dict(inner_frame=0.030, battery=0.045, electronics=0.020, outer_frame=0.050, shell=0.055),
)
# size edits (applied to the AI mesh, its mass and its inertia) and heart seat, object frame before scaling
CFG=dict(broom=dict(s=(1,1,1),hp=None),
 pestle=dict(s=(.55,.8,.8),hp=(.265,0.,-.0014)),           # 38.5 cm
 sieve=dict(s=(.78,.78,1.37),hp=(-.05,0.,.049)), # 28 x 15 cm, a documented size (RDA children's page)
 basket=dict(s=(.8,.8,.8),hp=(.0016,.130,.071)),   # full size, heart strapped high in the deep back pocket
 cauldron=dict(s=(.9,.9,.9),hp=None), jar=dict(s=(1,1,1),hp=None))
_g=os.environ.get('GEAR')
if _g:
    t,n={'150':(1.8,220),'210':(2.5,160),'250':(3.0,130),'298':(3.3,110),'380':(5.0,85)}[_g]
    SPEC['gimbal'].update(stall_each=t*KGCM,noload=n*rpm,cmd_max=round(.85*n*rpm,1),armature=4e-4*(int(_g)/150)**2)
for _k,_v in eval(os.environ.get('SCALES','{}')).items(): CFG[_k]['s']=_v
if os.environ.get('SHP'): CFG['sieve']['hp']=eval(os.environ['SHP'])
def sph_I(m,r): return 0.4*m*r*r
def f(v): return ' '.join('%.7g'%x for x in np.ravel(v))
def heart_xml(kind='gyro',gain=1.0):
    S=SPEC; g=S['gimbal']; w=S['wheel']; M=S['masses']
    stall=g['stall_each']*g['n_per_axis']*gain; damp=stall/g['noload']
    m_in=M['inner_frame']+S['wheel_motor']['mass']
    m_out=M['outer_frame']+M['battery']+M['electronics']+4*g['mass_each']
    I_in=sph_I(m_in,0.024); I_out=sph_I(m_out,0.034)*1.3; I_sh=M['shell']*2/3*0.0415**2
    shell=f'<inertial pos="0 0 0" mass="{M["shell"]:.6g}" diaginertia="{f([I_sh]*3)}"/><geom name="heart" type="sphere" size="0.0425" contype="0" conaffinity="0" group="3" mass="0"/>'
    act=[]
    if kind in('gyro','pend'):
        if kind=='gyro':
            wm=S['wheel_motor']; nl=wm['rpm_per_V']*wm['volt']*rpm; wd=wm['stall']/nl
            wh=f'''<body name="wheel"><joint name="spin" axis="0 1 0" damping="{wd:.6g}"/><inertial pos="0 0 0" mass="{w['mass']:.6g}" diaginertia="{f([w['It'],w['Iz'],w['It']])}"/><geom name="wheel" type="cylinder" fromto="0 {-HW/2} 0 0 {HW/2} 0" size="{RO}" contype="0" conaffinity="0" group="3" mass="0"/></body>'''
        else: # same tungsten mass as an off-centre bob, 20 mm from centre
            wh=f'''<body name="wheel" pos="0 0 -0.020"><inertial pos="0 0 0" mass="{w['mass']+0.022:.6g}" diaginertia="{f([4e-5]*3)}"/><geom name="wheel" type="sphere" size="0.016" contype="0" conaffinity="0" group="3" mass="0"/></body>'''
        body=f'''<body name="outer"><joint name="g1" axis="0 0 1" damping="{damp:.6g}" armature="{g['armature']}"/><inertial pos="0 0 0" mass="{m_out:.6g}" diaginertia="{f([I_out]*3)}"/>
        <body name="inner"><joint name="g2" axis="1 0 0" damping="{damp:.6g}" armature="{g['armature']}"/><inertial pos="0 0 0" mass="{m_in:.6g}" diaginertia="{f([I_in]*3)}"/>{wh}</body></body>'''
        for i in(1,2): act.append(f'<velocity name="g{i}" joint="g{i}" kv="{g["kv"]}" ctrlrange="-{g["cmd_max"]} {g["cmd_max"]}" forcerange="{-stall:.6g} {stall:.6g}"/>')
        if kind=='gyro': act.append(f'<velocity name="spin" joint="spin" kv="0.002" forcerange="{-wm["stall"]:.6g} {wm["stall"]:.6g}"/>')
    else: # three orthogonal reaction wheels: 85 g rims r=19 mm, EC20 flat each, friction brake 0.6 Nm
        mr=0.085; I=mr*0.0165**2; body=f'<body name="outer"><inertial pos="0 0 0" mass="0.22" diaginertia="{f([1.2e-4]*3)}"/></body>'
        for i,ax in enumerate(('1 0 0','0 1 0','0 0 1')):
            d=[I/2]*3; d[i]=I
            body+=f'<body name="w{i}"><joint name="w{i}" axis="{ax}"/><inertial pos="0 0 0" mass="{mr+0.022}" diaginertia="{f(d)}"/></body>'
            act.append(f'<motor name="w{i}" joint="w{i}" ctrlrange="-0.6 0.6"/>')
    return shell+body,'\n'.join(act)
def build(name,shape='mesh',kind='gyro',fric=0.8,mscale=1.0,dheart=(0,0,0),gain=1.0,dt=0.002,scale=None,visual=False,heartpos=None):
    m=json.load(open(f'{A}/{name}/meta.json'))
    cf=CFG[name]; S=np.array(cf['s'] if scale is None else np.ones(3)*scale,float)
    if heartpos is None: heartpos=cf['hp']
    M=m['mass']*mscale*S.prod(); I=np.array(m['inertia'])*mscale; C2=(np.trace(I)/2*np.eye(3)-I)*S.prod()*np.outer(S,S); I=np.trace(C2)*np.eye(3)-C2; c=np.zeros(3)
    hp=np.array(m['heart_slot']['center'] if heartpos is None else heartpos)*S+np.array(dheart)
    if m['mass_model']=='solid': # remove pocket
        r=0.0425; mp=m['density']*mscale*4/3*math.pi*r**3
        M2=M-mp; c=-mp*hp/M2
        sh=lambda mm,d:mm*(d@d*np.eye(3)-np.outer(d,d))
        I=I-(sph_I(mp,r)*np.eye(3)+sh(mp,hp)) - sh(M2,c); M=M2
    fi=f([I[0,0],I[1,1],I[2,2],I[0,1],I[0,2],I[1,2]])
    b=np.array(m['bounds'])*S; ctr=b.mean(0); ext=b[1]-b[0]
    assets='';geoms=''
    ga=f'friction="{fric:.4g} 0.004 0.0004" condim="4" class="col"'
    if shape=='mesh':
        for p in sorted(glob.glob(f'{A}/{name}/collision_*.obj')):
            k=os.path.basename(p)[:-4]
            assets+=f'<mesh name="{k}" file="{name}/{k}.obj" scale="{f(S)}"/>'
            geoms+=f'<geom type="mesh" mesh="{k}" {ga}/>'
    elif shape=='box': geoms=f'<geom type="box" pos="{f(ctr)}" size="{f(ext/2)}" {ga}/>'
    elif shape=='cyl': # cylinder along the axis whose cross-section is most square
        e=ext; k=min(range(3),key=lambda i:abs(e[(i+1)%3]-e[(i+2)%3])/max(e[(i+1)%3],e[(i+2)%3]))
        q={0:'0.70710678 0 0.70710678 0',1:'0.70710678 0.70710678 0 0',2:'1 0 0 0'}[k]
        rad=(e[(k+1)%3]+e[(k+2)%3])/4
        geoms=f'<geom type="cylinder" pos="{f(ctr)}" quat="{q}" size="{rad:.5g} {e[k]/2:.5g}" {ga}/>'
    hx,act=heart_xml(kind,gain)
    return f'''<mujoco model="{name}">
<compiler angle="radian" meshdir="{A}" autolimits="true" balanceinertia="true"/>
<option timestep="{dt}" integrator="implicit" cone="elliptic" impratio="3" iterations="20" ls_iterations="20"/>
<default><default class="col"><geom contype="0" conaffinity="1" solref="0.008 1" solimp="0.9 0.97 0.002" group="2" mass="0" rgba=".75 .6 .4 1"/></default></default>
<asset>{assets}<texture name="ch" type="2d" builtin="checker" rgb1=".32 .32 .34" rgb2=".42 .42 .44" width="256" height="256"/><material name="ch" texture="ch" texrepeat="2 2" texuniform="true"/></asset>
<worldbody><light pos="0 0 4" dir="0.2 0.2 -1"/><geom name="floor" type="plane" size="0 0 .1" contype="1" conaffinity="0" friction="{fric:.4g} 0.004 0.0004" condim="4" solref="0.008 1" material="ch"/>
<body name="obj" pos="0 0 0.5"><freejoint name="root"/><inertial pos="{f(c)}" mass="{M:.7g}" fullinertia="{fi}"/>{geoms}
<body name="shell" pos="{f(hp)}">{hx}</body></body></worldbody>
<actuator>{act}</actuator>
</mujoco>'''
def heart_mass(): 
    import mujoco
    m=mujoco.MjModel.from_xml_string(build('jar')); return float(m.body_subtreemass[m.body('shell').id])
if __name__=='__main__':
    import mujoco
    print('rim',m_rim,'wheel',SPEC['wheel'],'h',SPEC['wheel']['Iz']*SPEC["wheel"]["speed_rpm"]*rpm,'heart',heart_mass())
