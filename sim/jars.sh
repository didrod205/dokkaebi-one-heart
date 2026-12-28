P=../.venv_rl/bin/python
$P ppo.py jar --tag jarS_mesh_gyro --n 1024 --steps 16e6 --pst .5 --ktq .03 >> log/jarS2.log 2>&1; echo d > log/jarS.done
