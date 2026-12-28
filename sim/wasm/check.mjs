import load from '@mujoco/mujoco'; import fs from 'fs'; import {Heart} from '../../export/controller.mjs';
const X=new URL('../../export/',import.meta.url).pathname, mj=await load(), out={};
const H=JSON.parse(fs.readFileSync(X+'heart.json'));
for(const n of process.argv.slice(2)){
  const mk=p=>{try{mj.FS.mkdir(p)}catch{}}; mk('/w');mk('/w/assets');mk('/w/assets/'+n);
  for(const f of fs.readdirSync(`${X}assets/${n}`)) mj.FS.writeFile(`/w/assets/${n}/${f}`,fs.readFileSync(`${X}assets/${n}/${f}`));
  mj.FS.writeFile(`/w/${n}.xml`,fs.readFileSync(`${X}${n}.xml`));
  const m=mj.MjModel.from_xml_path?mj.MjModel.from_xml_path(`/w/${n}.xml`):mj.MjModel.mj_loadXML(`/w/${n}.xml`), d=new mj.MjData(m);
  const P=JSON.parse(fs.readFileSync(`${X}${n}_policy.json`)), tr=JSON.parse(fs.readFileSync(`${X}trace_${n}.json`)), h=new Heart(P,H);
  mj.mj_resetData(m,d); d.qpos.set([...tr.q0,0,0,0]); d.qvel[8]=H.wheel_rad_s; d.ctrl.set([0,0,H.wheel_rad_s]);
  for(let i=0;i<400;i++)mj.mj_step(m,d);
  let tg=[...tr.target],hits=0,phits=0,first=null,mx=0; const err=[],t0=performance.now();
  for(let t=0;t<500;t++){
    const c=h.com(d.qpos),u=h.step(Array.from(d.qpos),Array.from(d.qvel),Math.atan2(tg[1]-c[1],tg[0]-c[0])); d.ctrl.set(u);
    for(let i=0;i<H.substeps;i++)mj.mj_step(m,d);
    const r=tr.qpos[t]; err.push(Math.hypot(d.qpos[0]-r[0],d.qpos[1]-r[1],d.qpos[2]-r[2])); if(first===null&&err[t]>.01)first=(t+1)/25;
    const k=h.com(d.qpos); if(Math.hypot(tg[0]-k[0],tg[1]-k[1])<H.reach_m){tg[0]*=-1;hits++;}
  }
  const ms=performance.now()-t0; let pt=[...tr.target]; for(const q of tr.qpos){const k=h.com(q);if(Math.hypot(pt[0]-k[0],pt[1]-k[1])<H.reach_m){pt[0]*=-1;phits++;}}
  out[n]={err_1s_m:err[24],err_5s_m:err[124],err_20s_m:err[499],first_over_1cm_s:first,lamps_wasm:hits,lamps_python:phits,realtime_factor:+(20000/ms).toFixed(1)}; console.log(n,JSON.stringify(out[n]));
}
fs.writeFileSync(X+'../results/wasm_check.json',JSON.stringify(out,null,1));
