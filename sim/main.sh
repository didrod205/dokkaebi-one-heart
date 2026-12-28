P=../.venv_rl/bin/python
for n in jar basket sieve cauldron broom pestle; do $P ppo.py $n --n 1024 --steps 8e6 > log/main_$n.log 2>&1; done; echo done > log/main.done
