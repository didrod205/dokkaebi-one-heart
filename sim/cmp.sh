P=../.venv_rl/bin/python
for k in gyro pend rw; do for n in broom pestle sieve basket cauldron jar; do $P ppo.py $n --kind $k --steps 2e6 --n 1024 --tag cmp_${n}_$k --resume 0 > log/cmp_${n}_$k.log 2>&1; done; done
$P -c "
from ev import *
o={}
for k in ('gyro','pend','rw'):
    o[k]={n:lamps(n,Pol(f'cmp_{n}_{k}'),kind=k) for n in CFG}; print(k,{n:(round(v['success3'],2),round(v['at_least1'],2),round(v['speed_toward'],3)) for n,v in o[k].items()})
json.dump(o,open('../results/heart_types.json','w'),indent=1)" > log/cmp_eval.log 2>&1; echo d > log/cmp.done
