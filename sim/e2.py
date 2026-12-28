import sys; from ev import *
for t in sys.argv[1:]:
    n=t.split('_')[-1] if t[0]=='g' else t.split('_')[0]; p=Pol(t); r=lamps(n,p); q=pushrec(n,p,mult=1.0); print(os.environ.get('GEAR'),t,'3lamps %.2f one %.2f mean %.1f v %.3f path %.3f'%(r['success3'],r['at_least1'],r['lamps_mean'],r['speed_toward'],r['speed_path']),'push rec %.2f base %.2f disp %.2f'%(q['recovered'],q['base_speed'],q['disp_during_shove']),flush=True)
