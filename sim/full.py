from ev import *
R='../results/'; N0=[n for n in CFG if os.path.exists(f'ckpt/{n}_mesh_gyro.pt')]
def sv(f,o): json.dump(o,open(R+f,'w'),indent=1)
w=sys.argv[1]
if w=='main':
    o={}
    for n in (sys.argv[2:] or N0):
        p=Pol(f'{n}_mesh_gyro'); o[n]=dict(train_steps=int(p.steps),task=lamps(n,p),task_with_shoves=lamps(n,p,push=True,seed=SEED+7),push={str(m):pushrec(n,p,mult=m) for m in(.5,1.0,2.0)},gait=gait(n,p))
        t=o[n]; print(n,'ok3 %.2f one %.2f v %.3f | shoved ok3 %.2f | rec %s | slip %.2f air %.2f rev/s %.2f share %s bob %.0fmm %.1fHz'%(t['task']['success3'],t['task']['at_least1'],t['task']['speed_toward'],t['task_with_shoves']['success3'],[round(q['recovered'],2) for q in t['push'].values()],t['gait']['slip_per_path'],t['gait']['air_frac'],t['gait']['rev_per_s'],[round(t['gait'][f'roll_share_{k}'],2) for k in 'xyz'],t['gait']['bob_mm'],t['gait']['bob_hz']),flush=True)
    sv('main.json',o)
if w=='transfer':
    o=dict(names=N0,n=N,seed=SEED,success3=[],speed_toward=[])
    for a in N0:
        p=Pol(f'{a}_mesh_gyro'); q=[lamps(b,p) for b in N0]; o['success3'].append([x['success3'] for x in q]); o['speed_toward'].append([round(x['speed_toward'],3) for x in q]); print('%9s'%a,' '.join('%.2f/%.3f'%(x['success3'],x['speed_toward']) for x in q),flush=True)
    sv('transfer.json',o)
if w=='shape':
    o={}
    for n in N0:
        o[n]={}
        for s in('mesh','box','cyl'):
            t=f'{n}_{s}_gyro' if s!='mesh' else f'{n}_mesh8_gyro'
            if not os.path.exists(f'ckpt/{t}.pt'): continue
            p=Pol(t); a=lamps(n,p); b=a if s=='mesh' else lamps(n,p,shape=s); o[n][s]=dict(on_own_shape=b,on_real_mesh=a); print(n,s,'own %.2f/%.3f  mesh %.2f/%.3f'%(b['success3'],b['speed_toward'],a['success3'],a['speed_toward']),flush=True)
    sv('shape.json',o)
