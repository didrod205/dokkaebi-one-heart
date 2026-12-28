P=../.venv_rl/bin/python
until [ -f log/main.done ]; do sleep 5; done
$P ppo.py basket --n 1024 --steps 10e6 --resume 0 > log/main_basket.log 2>&1; echo d > log/basket.done
for n in jar basket sieve cauldron broom pestle; do for s in box cyl; do $P ppo.py $n --shape $s --n 1024 --steps 8e6 > log/prim_${n}_$s.log 2>&1; done; done; echo done > log/prim.done
