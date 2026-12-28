# Dokkaebi: One Heart, Any Body

**Play it:** https://didrod205.github.io/dokkaebi-one-heart/

A robot with one machine part. A sealed 85 mm heart holds a tungsten wheel at 14,000 rpm on two gimbal axes. Tilting the wheel twists whatever holds it. There are no legs, no driven wheels on the ground and no joints in the object. Put the heart in a broom, a pestle, a sieve, a winnowing basket, a cauldron or a broken jar, and the shape of the object decides how it moves.

In Korean folk tales a man wrestles a dokkaebi all night and finds a broom in the morning. Here you do the wrestling: keep it away from three lanterns until dawn. A light goes out after about a second with the object under it. On a first night the first light holds for 25 seconds (`results/first_light_v5.json`).

This is a simulation. No physical robot was built.

## How it works
1. ChatGPT drew one reference picture per object. Meshy turned each picture into a mesh.
2. CoACD cut each mesh into 3 to 16 convex pieces (`tools/build_assets.py`). Mass and inertia come from the mesh with assumed densities.
3. PPO trained one small network per object in MuJoCo, 16 to 24 million steps each (`sim/`). The network sees only the heart's own attitude, rotation rate, gimbal state and the direction of the light. It does not see position, speed or distance.
4. The same model files and networks run live in the browser on the official MuJoCo WebAssembly build (`site/`).

## Results
100 runs per object, seeds not used in training, random pose, floor friction and mass. A run succeeds if it reaches three lights in 60 seconds (`results/fresh_seed_100.json`).

| Body | Three lights | Speed toward light |
|---|---|---|
| Broom | 100% | 0.47 m/s |
| Pestle | 50% | 0.12 m/s |
| Sieve | 92% | 0.40 m/s |
| Winnowing basket | 60% | 0.26 m/s |
| Cauldron | 95% | 0.31 m/s |
| Jar | 99% | 0.36 m/s |

A walk learned in one body mostly fails in another (`results/transfer.json`, 40 runs per pair). The exceptions: the basket's walk in the broom reached three lights in 17 of 40 runs, and the broom's walk in the sieve in 3 of 40. The heart also sits in a different place in each body, so this is not a test of shape alone.

## Limits
- The basket cannot get up from face down (0 of 33). In the page you turn it over by hand.
- The pestle steers badly.
- The wheel starts already spinning. Heat, continuous motor load and battery life were not tested. The gimbal motors run at a high share of their stall torque (`results/motor_load.json`).
- Objects are rigid. Contact shapes are approximations of the meshes.
- Not simulated: the heart's flight between bodies, lantern sway, dust, sand marks. The wheel is drawn 120 times slower than it turns.

## Run it
```
cd site
npm install
npm run dev
```
`docs/` is the built page. `sim/ppo.py` trains, `sim/ev.py` evaluates. Trained weights are in `export/*_policy.json`.

## Who did what
Concept, training, code and copy by Claude; reference images by ChatGPT; meshes by Meshy. Third-party licences: `THIRD_PARTY.md`.

Folklore sources: [Wrestling a dokkaebi](https://folkency.nfm.go.kr/topic/detail/5775), [Dokkaebi](https://encykorea.aks.ac.kr/Article/E0015527), [The rooster at dawn](https://folkency.nfm.go.kr/topic/detail/11917).
