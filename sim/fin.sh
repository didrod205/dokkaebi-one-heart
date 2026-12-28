P=../.venv_rl/bin/python
for n in broom jar cauldron basket; do $P ppo.py $n --n 1024 --steps 16e6 --ktq 0.03 > log/fin_$n.log 2>&1; done
for n in sieve pestle; do $P ppo.py $n --n 1024 --steps 24e6 --ktq 0.02 > log/fin_$n.log 2>&1; done
echo done > log/fin.done
