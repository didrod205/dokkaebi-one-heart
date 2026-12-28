import load from '@mujoco/mujoco';
import wasmUrl from '@mujoco/mujoco/mujoco.wasm?url';
import {Heart,quat2mat} from '../../export/controller.mjs';
const base=import.meta.env.BASE_URL;
let mj=null,H=null;const cache={};
export const NAMES=['broom','pestle','sieve','basket','cauldron','jar'];
const get=async p=>{const r=await fetch(base+p);if(!r.ok)throw new Error(p+' '+r.status);return r;};
export async function initPhysics(onProgress){
  const [r,h]=await Promise.all([get2(wasmUrl,onProgress),get('data/heart.json').then(r=>r.json())]);
  H=h;mj=await load({wasmBinary:r,locateFile:()=>wasmUrl});return H;
}
async function get2(u,cb){
  const r=await fetch(u);if(!r.ok)throw new Error('engine '+r.status);
  const total=6143410,rd=r.body.getReader(),parts=[];let n=0;
  for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;cb&&cb(Math.min(1,n/total));}
  const out=new Uint8Array(n);let o=0;for(const p of parts){out.set(p,o);o+=p.length;}return out;
}
const pending={};
export function loadBody(n){return pending[n]??=(async()=>cache[n]=await(await get(`data/${n}.json`)).json())().catch(e=>{delete pending[n];throw e;});}
export const bodyData=n=>cache[n];
export const heartInfo=()=>H;
const mk=p=>{try{mj.FS.mkdir(p)}catch{}};

// One object with one heart in it. All lengths in metres, Z up, exactly the exported MJCF.
export class Sim{
  constructor(body,gait=body){
    const D=cache[body];this.body=body;this.P=D.policy;
    mk('/w');mk('/w/assets');mk('/w/assets/'+body);
    for(const f in D.files)mj.FS.writeFile(`/w/assets/${body}/${f}`,D.files[f]);
    mj.FS.writeFile(`/w/${body}.xml`,D.xml);
    this.m=mj.MjModel.from_xml_path?mj.MjModel.from_xml_path(`/w/${body}.xml`):mj.MjModel.mj_loadXML(`/w/${body}.xml`);
    this.d=new mj.MjData(this.m);this.cf=new mj.DoubleBuffer(6);
    this.weight=this.P.total_mass*9.81;this.setGait(gait);
    this.t=0;this.k=0;this.alive=false;this.spin=H.wheel_rad_s;this.bearing=0;this.acc=0;this.F=null;this.hold=null;this.contacts=[];this.q=new Float64Array(10);this.v=new Float64Array(9);this.sync();
  }
  setGait(g){this.gait=g;const p=cache[g].policy;this.heart=new Heart({...p,com:this.P.com},H);}
  // settle the empty body (wheel at rest), then freeze until the heart wakes
  place(x,y,yaw=0,lying=false){
    const{m,d}=this;mj.mj_resetData(m,d);const c=Math.cos(yaw/2),s=Math.sin(yaw/2);
    let q=[c,0,0,s];if(lying){const a=1.35,ca=Math.cos(a/2),sa=Math.sin(a/2);q=[c*ca,c*sa,s*sa,s*ca];}
    d.qpos.set([x,y,.36,...q,0,0,0]);d.ctrl.set([0,0,0]);this.alive=false;
    for(let i=0;i<900;i++)mj.mj_step(m,d);
    d.qvel.fill(0);mj.mj_forward(m,d);this.k=0;this.heart.prev=[0,0,0];this.sync();
  }
  wake(){this.d.qvel[8]=H.wheel_rad_s;this.spinCmd=H.wheel_rad_s;this.d.ctrl.set([0,0,H.wheel_rad_s]);this.alive=true;this.k=0;}
  // dawn: the wheel motor brakes at its own torque limit. Nothing else is scripted.
  stopWheel(){this.spinCmd=0;}
  die(){this.alive=false;this.d.ctrl.set([0,0,0]);}
  sync(){this.q.set(this.d.qpos);this.v.set(this.d.qvel);}
  com(){return this.heart.com(Array.from(this.q));}
  R(){return quat2mat(Array.from(this.q.slice(3,7)));}
  local2world(p){const R=this.R();return[0,1,2].map(i=>this.q[i]+R[i*3]*p[0]+R[i*3+1]*p[1]+R[i*3+2]*p[2]);}
  world2local(p){const R=this.R(),e=[0,1,2].map(i=>p[i]-this.q[i]);return[0,1,2].map(i=>R[i]*e[0]+R[3+i]*e[1]+R[6+i]*e[2]);}
  get rpm(){return this.v[8]*30/Math.PI;}
  step(target){ // one 0.002 s step
    const{m,d}=this;
    if(this.alive&&this.k%20===0){
      this.sync();const c=this.com(),b=Math.atan2(target[1]-c[1],target[0]-c[0]);
      const u=this.heart.step(Array.from(this.q),Array.from(this.v),b);u[2]=this.spinCmd;d.ctrl.set(u);
    }
    const f=d.xfrc_applied;for(let i=6;i<12;i++)f[i]=0;
    if(this.hold){ // spring from the grabbed point to the hand, capped at the object's own weight
      this.sync();const p=this.local2world(this.hold.local),R=this.R(),w=[0,1,2].map(i=>R[i*3]*this.v[3]+R[i*3+1]*this.v[4]+R[i*3+2]*this.v[5]);
      const r=[p[0]-this.q[0],p[1]-this.q[1],p[2]-this.q[2]],vp=[this.v[0]+w[1]*r[2]-w[2]*r[1],this.v[1]+w[2]*r[0]-w[0]*r[2],this.v[2]+w[0]*r[1]-w[1]*r[0]];
      const W=this.weight,ks=W*9,cs=W*1.1;let F=[0,1,2].map(i=>ks*(this.hold.to[i]-p[i])-cs*vp[i]);
      const n=Math.hypot(...F),cap=W*(this.hold.cap??1);if(n>cap)F=F.map(x=>x*cap/n);
      const xp=d.xipos,rc=[p[0]-xp[3],p[1]-xp[4],p[2]-xp[5]];
      f[6]=F[0];f[7]=F[1];f[8]=F[2];f[9]=rc[1]*F[2]-rc[2]*F[1];f[10]=rc[2]*F[0]-rc[0]*F[2];f[11]=rc[0]*F[1]-rc[1]*F[0];
      this.holdPoint=p;this.holdN=Math.min(n,cap)/W;
    }
    mj.mj_step(m,d);this.k++;this.t+=.002;
  }
  readContacts(){
    const{m,d}=this,o=this.contacts;o.length=0;const v=d.contact,n=d.ncon;let sum=0;
    for(let i=0;i<n;i++){const c=v.get(i);mj.mj_contactForce(m,d,i,this.cf);const a=this.cf.GetView?this.cf.GetView():this.cf,fn=a[0],p=c.pos;o.push([p[0],p[1],fn]);sum+=fn;c.delete&&c.delete();}
    v.delete&&v.delete();this.normal=sum;return o;
  }
  free(){this.d.delete();this.m.delete();this.cf.delete();}
}
// Headless check used for the browser test table: n seconds, next light 1.5 to 3 m away after each touch.
export function runTest(body,gait=body,secs=60,seed=1){
  const s=new Sim(body,gait);let r=seed*9301+49297;const rnd=()=>(r=(r*9301+49297)%233280)/233280;
  s.place(0,0,rnd()*6.283,body==='broom');s.wake();let hits=0,t3=null;const nt=c=>{const a=rnd()*6.283,l=1.5+1.5*rnd();return[c[0]+l*Math.cos(a),c[1]+l*Math.sin(a)];};
  let tg=nt([0,0]);const t0=performance.now();
  for(let i=0;i<secs*500;i++){s.step(tg);if(i%20===19){s.sync();const c=s.com();if(Math.hypot(tg[0]-c[0],tg[1]-c[1])<H.reach_m){hits++;if(hits===3)t3=+(i*.002).toFixed(1);tg=nt(c);}}}
  s.free();return{hits,t3,x:+(secs*1000/(performance.now()-t0)).toFixed(0)};
}
