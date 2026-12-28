import './style.css';
import * as T from 'three';
import {initPhysics,loadBody,bodyData,heartInfo,Sim,NAMES,runTest} from './physics.js';
import {makeStage,loadVisual,objectLight,hulls,v3,LAMPS,LAMP_Z} from './scene.js';
import {buildHeart} from './heart3d.js';
import {makeAudio} from './audio.js';
import {about} from './about.js';
const $=s=>document.querySelector(s),LABEL={broom:'Broom',pestle:'Pestle',sieve:'Sieve',basket:'Winnower',cauldron:'Cauldron',jar:'Jar'},WHAT={broom:'a broom',pestle:'a pestle',sieve:'a sieve',basket:'a winnowing basket',cauldron:'a cauldron',jar:'a broken jar'};
const small=Math.min(innerWidth,innerHeight)<500,canvas=$('#c'),st=makeStage(canvas,small),{R,S,cam,lamps}=st,au=makeAudio(),clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const root=new T.Group();root.rotation.x=-Math.PI/2;S.add(root); // MuJoCo frame
const bodyG=new T.Group();root.add(bodyG);const heart=buildHeart(),heartG=new T.Group();heartG.add(heart.root);root.add(heartG);heart.root.traverse(o=>{if(o.isMesh){o.material.envMap=st.env;o.material.envMapIntensity=3.2;}});
const vis={},hull={},heap={};let results=null;
// where thrown-away things lie, along the wall
const HEAP={broom:[-3.4,3.5,.5],pestle:[-2.6,3.75,.2],sieve:[-1.75,3.7,1],basket:[2.0,3.75,3.3],cauldron:[2.75,3.45,.4],jar:[3.35,3.75,2]};
const G={mode:'title',sim:null,body:'broom',view:'skin',active:0,lead:[0,1.2],lampAt:null,t:0,dawn:0,grip:1,heartPos:[0,0,0],heartQ:new T.Quaternion(),anim:null,spinShow:0,last:0,left:3,idle:0,face:0};
// ---------- helpers
let ht=0;const hint=(s,sec=4)=>{const h=$('#hint');h.textContent=s;h.classList.toggle('on',!!s);clearTimeout(ht);if(s&&sec)ht=setTimeout(()=>h.classList.remove('on'),sec*1000);};
const setView=v=>{G.view=v;document.querySelectorAll('#view button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));for(const n in vis){const on=n===G.body;vis[n].visible=on&&v!=='hull';for(const m of vis[n].userData.mats){const x=on&&v==='heart';m.transparent=x;m.opacity=x?.14:1;m.depthWrite=!x;m.needsUpdate=true;}}for(const n in hull)hull[n].visible=n===G.body&&v==='hull';};
async function ensure(n){await loadBody(n);if(vis[n])return;const p=bodyData(n).policy,g=await loadVisual(n,p.scale);for(const m of g.userData.mats)objectLight(m,n,st.OL);vis[n]=g;g.visible=false;bodyG.add(g);
  const h=g.clone(true),q=HEAP[n];h.traverse(o=>{if(o.isMesh)o.material=o.material.clone();});h.visible=true;const box=new T.Box3().setFromObject(h);h.position.set(q[0],q[1],-box.min.y+0);const hb=new T.Group();hb.rotation.z=q[2];hb.position.set(q[0],q[1],0);h.position.set(0,0,0);hb.add(h);root.add(hb);hb.updateMatrixWorld(true);const b2=new T.Box3().setFromObject(h);h.position.z=-b2.min.y-.004;heap[n]=hb;hb.visible=n!==G.body;
  hull[n]=hulls(bodyData(n).files,p.scale);hull[n].children.forEach(m=>objectLight(m.material,'hull',st.OL));hull[n].visible=false;bodyG.add(hull[n]);thumb(n);}
// ---------- thumbnails, rendered from the same meshes
const thumbs={};function thumb(n){const s=new T.Scene(),c=new T.PerspectiveCamera(24,1.35,.1,10),g=vis[n].clone(true);g.visible=true;const w=new T.Group();w.rotation.x=-Math.PI/2;w.add(g);s.add(w);s.add(new T.HemisphereLight(0xdfe6ff,0x5a4636,1.6));const d=new T.DirectionalLight(0xffd2a0,3.2);d.position.set(-2,3,3);s.add(d);const b=new T.Box3().setFromObject(w),ctr=b.getCenter(new T.Vector3()),r=b.getSize(new T.Vector3()).length();c.position.copy(ctr).add(new T.Vector3(.5,.62,1).normalize().multiplyScalar(r*2.25));c.lookAt(ctr);
  const W=216,H=160,rt=new T.WebGLRenderTarget(W,H,{samples:4,colorSpace:T.SRGBColorSpace}),bg=S.background;R.setRenderTarget(rt);const a=R.getClearAlpha();R.setClearAlpha(0);R.clear();R.render(s,c);const px=new Uint8Array(W*H*4);R.readRenderTargetPixels(rt,0,0,W,H,px);R.setRenderTarget(null);R.setClearAlpha(a);rt.dispose();
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d'),im=x.createImageData(W,H),lin=v=>{v/=255;return 255*(v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055);};for(let y=0;y<H;y++)for(let i=0;i<W;i++){const s1=((H-1-y)*W+i)*4,d1=(y*W+i)*4;for(let k=0;k<3;k++)im.data[d1+k]=lin(px[s1+k]);im.data[d1+3]=px[s1+3];}x.putImageData(im,0,0);thumbs[n]=cv.toDataURL();for(const id of['bodies','gaits']){const b1=$(`#${id} [data-n=${n}]`);b1.disabled=false;b1.querySelector('img').src=thumbs[n];}}
for(const id of['bodies','gaits'])for(const n of NAMES){const b=document.createElement('button');b.dataset.n=n;b.disabled=true;b.innerHTML=`<img alt="" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">${LABEL[n]}`;$('#'+id).append(b);b.onclick=()=>id==='bodies'?moveHeart(n):setGait(n);}
const marks=()=>{for(const b of document.querySelectorAll('#bodies button'))b.setAttribute('aria-pressed',b.dataset.n===G.body);for(const b of document.querySelectorAll('#gaits button'))b.setAttribute('aria-pressed',G.sim&&b.dataset.n===G.sim.gait);};
function setGait(n){if(!G.sim)return;G.sim.setGait(n);marks();readout();}
function readout(){const el=$('#read'),s=G.sim;if(!s||!results)return;const w=!$('#gw').hidden;if(w){const i=results.names.indexOf(s.gait),j=results.names.indexOf(s.body),p=Math.round(results.transfer[i][j]*results.transferN),o=s.gait===s.body;
    el.innerHTML=o?`Its own walk. In a separate test, <b>${p} of ${results.transferN}</b> runs reached three lights in 60 s. Pick another walk below.`:`${LABEL[s.gait]} walk in the ${LABEL[s.body].toLowerCase()}: <b>${p} of ${results.transferN}</b> runs reached three lights. The heart also sits in a different place in each body, so this is not shape alone.`;}
  else if(G.view==='heart')el.innerHTML='';else if(G.view==='hull')el.innerHTML=`${Object.keys(bodyData(s.body).files).length} convex pieces cut from the AI mesh. This is the shape the walk was learned on.`;
  else{const f=results.fresh[s.body];el.innerHTML=`${LABEL[s.body]}: three lights in 60 s, <b>${Math.round(f.success3*100)} of ${f.n}</b> test runs.`;}}
// close-up of the same heart, same angles, same attitude, drawn in a corner
const IS=new T.Scene(),IC=new T.PerspectiveCamera(20,1,.05,3),IH=buildHeart(),IG=new T.Group(),IR=new T.Group();IR.rotation.x=-Math.PI/2;IS.background=new T.Color(0x14161c);IS.environment=st.env;IS.environmentIntensity=1.5;IR.add(IG);IG.add(IH.root);IS.add(IR);{const a=new T.DirectionalLight(0xffc890,3.4),b=new T.DirectionalLight(0xa9bdf0,2.2);a.position.set(2,2,2);b.position.set(-2,1,1);IS.add(a,b);IC.position.set(0,.10,.30);IC.lookAt(0,0,0);}
function heartFull(){IH.set(G.sim.q[7],G.sim.q[8],G.wa);IG.quaternion.copy(heartG.quaternion);IC.aspect=innerWidth/innerHeight;IC.updateProjectionMatrix();R.render(IS,IC);IC.aspect=1;IC.updateProjectionMatrix();}
function inset(){const q=G.sim.q,p=small||innerWidth<720,n=p?Math.min(150,innerWidth*.38):Math.min(300,innerHeight*.34),x=p?innerWidth-n-12:20,y=p?innerHeight-n-64:16;IG.quaternion.copy(heartG.quaternion);IH.set(q[7],q[8],G.wa);R.setScissorTest(true);R.setScissor(x,y,n,n);R.setViewport(x,y,n,n);R.render(IS,IC);R.setScissorTest(false);R.setViewport(0,0,innerWidth,innerHeight);}
// ---------- flow
const SIZE={broom:.275,pestle:.16,sieve:.215,basket:.24,cauldron:.145,jar:.215},SIDE={broom:1,pestle:1,basket:1}; // metres that must fill a quarter of the screen
const START={x:0,y:-1.15};
function newSim(n,x=START.x,y=START.y,yaw=null){lamps.forEach(l=>l.cool=0);const g=G.sim;G.body=n;for(const k in heap)heap[k].visible=k!==n;const s=new Sim(n);s.place(x,y,yaw??(n==='broom'?2.31:n==='pestle'?1.35:n==='basket'?.6:.4));if(g)g.free();G.sim=s;setView(G.view);marks();return s;}
const heartHome=()=>{const s=G.sim;return s.local2world(s.P.heart_pos);};
function insert(from,dur,then){const a=[...from];G.anim={t:0,dur,f(u){const to=heartHome(),e=u*u*(3-2*u),h=.38*Math.sin(Math.PI*Math.min(1,u*1.02));G.heartPos=[0,1,2].map(i=>a[i]+(to[i]-a[i])*e+(i===2?h:0));G.spinShow=Math.min(1,u*1.6);},end(){au.seat();G.sim.wake();st.puff(G.sim.q[0],G.sim.q[1],0,10,.5);then&&then();}};}
function begin(mode){G.mode=mode;G.t=0;G.grip=1;G.left=3;G.idle=0;$('#end').hidden=true;$('#panel').hidden=mode==='night';$('#night').hidden=mode!=='night';document.body.classList.add('play');document.body.classList.toggle('free',mode==='free');
  lamps.forEach((l,i)=>{l.cool=l.burn=0;l.pos=[...l.home];l.want=mode==='night'||i===0?1:0;l.pole.visible=mode==='night';l.piv.visible=mode==='night'||i===0;});st.stick.visible=mode==='free';if(mode==='free'){G.lead=[...lamps[0].pos];G.active=0;}}
function startNight(n=G.body){G.toldOff=false;G.told=false;G.dawnTo=0;G.left=3;st.clearTrail();setView('skin');$('#gw').hidden=true;$('#wrong').setAttribute('aria-pressed',false);begin('night');G.mode='enter';
  const from=G.sim&&G.sim.alive?heartHome():G.heartPos;newSim(n);G.active=0;insert(from,1.35,()=>{G.mode='night';hint('Grab it. Keep it away from the lights until dawn.',5);});}
function moveHeart(n){if(G.anim||!vis[n])return;const from=heartHome();const c=G.sim.com();G.dawnTo=0;if(G.mode!=='free')begin('free');G.sim.die();G.mode='free';newSim(n,clamp(c[0]+(c[0]>0?-.7:.7),-1.4,1.4),clamp(c[1]-.2,-1.3,.9));readout();
  insert(from,1.0,()=>{hint({broom:'It tumbles after the light. Drag the lantern.',pestle:'It rolls, and turns badly. 50 of 100 test runs failed.',sieve:'It stands on its rim and rolls like a coin.',basket:'It waddles. If it lands face down, it is stuck.',cauldron:'It lies down and rolls on its legs.',jar:'It rolls, and bumps where it is broken.'}[n],4.5);if(small&&G.view==='heart')hint('');});}
function endNight(){G.mode='over';G.overT=0;G.azT=undefined;if(G.touched)G.learned=true;const n=G.body;$('#night').hidden=true;hint('');setTimeout(()=>{if(G.mode!=='over')return;$('.big').innerHTML=`You ${G.touched?'wrestled':'watched'} all night.<br>It was ${WHAT[n]}.`;$('.small').textContent=G.left?`${G.left} of 3 lights still burning.`:'It took every light.';$('#end').hidden=false;},900);}
const nextLamp=()=>{const c=G.sim.com();let b=-1,bd=1e9;lamps.forEach((l,i)=>{if(l.want){const d=Math.hypot(l.pos[0]-c[0],l.pos[1]-c[1]);if(d<bd){bd=d;b=i;}}});return b;};
function touch(){const l=lamps[G.active];au.out();st.puff(l.pos[0],l.pos[1],LAMP_Z+.05,14,.16,1.3,.35);
  if(G.mode==='night'){l.want=0;G.left--;G.active=nextLamp();if(G.left)hint(G.left===2?'One light gone. Pull it back.':'Last light.',2.6);else{hint('Dark. Then a rooster.',3);G.t=Math.max(G.t,NIGHT);}}
  else if(G.mode==='free'){l.lit=.1;if(G.idle>4){const c=G.sim.com();let p;do{const a=Math.random()*6.28,r=Math.sqrt(Math.random())*1.7;p=[r*Math.cos(a),r*Math.sin(a)*.8+.1];}while(Math.hypot(p[0]-c[0],p[1]-c[1])<1.3);G.lead=p;}}}
const NIGHT=48,BURN=.8,LEARN=25; // a light dies after .8 s with the object under it; on a first night the first light holds for 25 s
const burnStep=(dt,c)=>lamps.forEach((l,i)=>{const near=i===G.active&&l.want&&!(drag&&drag.k==='body')&&Math.hypot(l.pos[0]-c[0],l.pos[1]-c[1])<heartInfo().reach_m*1.35;l.burn=clamp(l.burn+(near?dt/BURN:-dt/2.5),0,!G.learned&&G.left===3&&G.t<LEARN?.8:1);if(near&&!G.touched&&!G.told){G.told=true;hint('It is putting the light out. Grab it and pull.',0);}});
// ---------- pointer
const ray=new T.Raycaster(),nd=new T.Vector2(),pt={x:0,y:0};const setRay=e=>{pt.x=e.clientX;pt.y=e.clientY;nd.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(nd,cam);};
const onPlane=z=>{const o=ray.ray.origin,d=ray.ray.direction,t=d.y<-.02?(z-o.y)/d.y:20,p=[o.x+d.x*t,-(o.z+d.z*t)],r=Math.hypot(...p),m=2.7;if(r>m){p[0]*=m/r;p[1]*=m/r;}p[1]=Math.max(p[1],-1.55);return p;};
// one test for both the cursor and the press: on the mesh, or near it on the screen
function pick(wide=1){const s=G.sim,v=G.view==='hull'?hull[G.body]:vis[G.body],c=s.com(),w=v3(...c).project(cam),dx=(w.x-nd.x)*innerWidth/2,dy=(w.y-nd.y)*innerHeight/2,d=Math.hypot(dx,dy),m=Math.min(innerWidth,innerHeight);
  if(d<m*.6){const h=ray.intersectObject(v,true)[0];if(h)return[h.point.x,-h.point.z,h.point.y];}return d<Math.max(92,m*.17)*wide?[c[0],c[1],c[2]+.03]:null;}
const canGrab=()=>G.sim&&!G.anim&&(G.mode==='night'||G.mode==='free');
let hover=false,way=null;function showWay(x,y){if(way)return;const w=v3(...G.sim.com()).project(cam),tx=clamp((w.x+1)/2*innerWidth,24,innerWidth-24),ty=clamp((1-w.y)/2*innerHeight,24,innerHeight-24),e=$('#way'),at=(a,b,k,o)=>({transform:`translate(${a}px,${b}px) scale(${k})`,opacity:o});e.hidden=false;way=e.animate([{...at(x,y,.35,1),easing:'cubic-bezier(.3,0,.2,1)'},{...at(tx,ty,.35,1),offset:.6},at(tx,ty,1.5,0)],1000);way.onfinish=()=>{e.hidden=true;way=null;};}
let drag=null;const lead=()=>{const p=onPlane(.05);G.lead=[p[0],Math.max(p[1],-.95)];};
canvas.addEventListener('pointerdown',e=>{setRay(e);const s=G.sim;G.idle=0;if(!s||G.anim||!['night','free'].includes(G.mode))return;
  const p=pick(e.pointerType==='touch'?1.2:1);
  canvas.setPointerCapture(e.pointerId);
  if(p){if(G.mode==='night'&&G.grip<.5){au.slip();return;}drag={k:'body',z:p[2]};s.hold={local:s.world2local(p),to:p,cap:1};G.touched=true;canvas.classList.add('held');if(G.mode==='night'&&!G.ringTold){G.ringTold=true;hint('The ring is your grip. It tires.',3.5);}else if(G.told&&!G.toldOff){G.toldOff=true;hint('');}G.told=true;}
  else if(G.mode==='free'){drag={k:'lamp'};lead();}else showWay(pt.x,pt.y);});
canvas.addEventListener('pointermove',e=>{setRay(e);hover=e.pointerType!=='touch';if(!drag)return;G.idle=0;if(drag.k==='lamp')lead();});
const drop=()=>{if(G.sim)G.sim.hold=null;drag=null;canvas.classList.remove('held');};for(const k of['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(k,drop);
// ---------- buttons
$('#go').onclick=()=>{au.start();$('#title').classList.add('off');G.touched=false;startNight('broom');rest();};
$('#pick').onclick=()=>{if(G.mode!=='title')return;au.start();$('#title').classList.add('off');rest();const from=G.heartPos;st.clearTrail();begin('free');newSim('broom');readout();insert(from,1.35,()=>hint(small?'Pick a body below.':'Pick a body below. Drag the lantern to lead it.',5));};
$('#again').onclick=()=>{au.start();G.touched=false;startNight(G.body);};
$('#other').onclick=()=>{au.start();G.dawnTo=0;begin('free');const n=NAMES[(NAMES.indexOf(G.body)+2)%6];moveHeart(vis[n]?n:G.body);};
$('#fight').onclick=()=>{if(G.anim)return;au.start();G.touched=false;startNight(G.body);};
$('#wrong').onclick=()=>{const g=$('#gw'),on=g.hidden;g.hidden=!on;$('#wrong').setAttribute('aria-pressed',on);if(on){const i=results.names.indexOf(G.body);setGait(NAMES[(i+1)%6]);}else setGait(G.body);readout();};
document.querySelectorAll('#view button').forEach(b=>b.onclick=()=>{setView(b.dataset.v);readout();if(innerWidth<720)hint('');});
$('#snd').onclick=()=>{au.start();const o=au.toggle();$('#snd').textContent=o?'Sound on':'Sound off';$('#snd').setAttribute('aria-pressed',o);};
$('#how').onclick=()=>{$('#ab').innerHTML=about(results,thumbs);$('#about').showModal();$('#about').scrollTop=0;};$('#x').onclick=()=>$('#about').close();
document.addEventListener('visibilitychange',()=>{G.last=0;if(document.hidden)drop();});
// ---------- frame
const focus=new T.Vector3(0,.1,.3),look=new T.Vector3(0,.2,.2),cp=new T.Vector3(0,.6,3),qI=new T.Quaternion();let hf=0,camD=3,pn=0,first=true,fr=0,ft=0,pr=Math.min(devicePixelRatio||1,small?2:1.75);
const resize=()=>st.resize(innerWidth,innerHeight,pr);addEventListener('resize',resize);resize();
function simulate(dt){const s=G.sim;if(!s)return;const night=G.mode==='night'||G.mode==='dying';
  if(G.mode==='night'){G.t+=dt;if(G.t>=NIGHT){G.mode='dying';s.stopWheel();au.rooster();if(G.left)hint('A rooster.',3);}}
  if(G.mode==='dying'){G.t+=dt;if(Math.abs(s.rpm)<700){s.die();G.dt2=0;endNight();}}
  if(drag&&drag.k==='body'&&s.hold){ray.setFromCamera(nd,cam);const down=s.body==='basket'&&s.R()[8]<-.2,up=down?.42:Math.max(.10,drag.z)+.07,p=onPlane(up);s.hold.to=[p[0],p[1],up];if(G.mode==='night'){const tired=clamp(G.t/NIGHT,0,1);s.hold.cap=1-.4*tired;G.grip-=dt/(1.9-1.0*tired);if(G.grip<=0){G.grip=0;au.slip();drop();}}}else G.grip=Math.min(1,G.grip+dt/3.1);
  if(G.mode==='free'){const l=lamps[0],dx=G.lead[0]-l.pos[0],dy=G.lead[1]-l.pos[1],d=Math.hypot(dx,dy),k=Math.min(d,dt*2.4);if(d>1e-4){l.pos=[l.pos[0]+dx/d*k,l.pos[1]+dy/d*k];}l.piv.position.set(l.pos[0],LAMP_Z+.185,-l.pos[1]);G.idle+=dt;}
  if(G.anim||G.mode==='title')return;
  const tg=G.active>=0?lamps[G.active].pos:[0,3];s.acc+=dt;let n=Math.min(40,Math.floor(s.acc/.002));s.acc-=n*.002;if(s.acc>.05)s.acc=0;const W=s.weight,mark=cs=>{for(const[x,y,f]of cs)if(Math.hypot(x,y)<3.2&&f>W*.01)st.stamp(x,y,.020+.016*Math.min(1,Math.sqrt(f/W)),(.0025+.006*Math.min(1,f/W))*1);};while(n-->0){s.step(tg);if(n%4===3)mark(s.readContacts());}s.sync();const c=s.com(),cs=s.readContacts(),sp=Math.hypot(s.v[0],s.v[1]);mark(cs);
  const jump=s.normal-pn;if(jump>W*1.1&&cs.length){const a=cs.reduce((p,q)=>q[2]>p[2]?q:p);au.hit(s.body,.05+.09*jump/W);if(jump>W*1.8)st.puff(a[0],a[1],0,Math.min(12,3+jump/W*1.5|0),.35);}pn=s.normal*.6+pn*.4;
  au.frame(s.body,s.v[8],Math.abs(s.v[6])+Math.abs(s.v[7]),sp,s.normal/W);
  if(G.mode==='night'&&s.alive){burnStep(dt,c);if(G.active>=0&&lamps[G.active].burn>=1)touch();}
  if(s.alive&&G.active>=0){const l=lamps[G.active];if(G.mode==='free'&&(!l.cool||s.t>l.cool)&&Math.hypot(l.pos[0]-c[0],l.pos[1]-c[1])<heartInfo().reach_m){l.cool=s.t+1.2;touch();}
    if(G.mode==='night'){const b=nextLamp();if(b>=0&&b!==G.active){const d=i=>Math.hypot(lamps[i].pos[0]-c[0],lamps[i].pos[1]-c[1]);if(d(b)<d(G.active)-.5)G.active=b;}}}
  if(s.body==='basket'&&s.alive){G.face=s.R()[8]<-.5&&sp<.12?G.face+dt:0;if(G.face>1.6&&!(G.face>1.6+dt*1.5&&G.face%6>dt))hint('It cannot get up on its own. Turn it over.',5);}
}
// morning view: try 36 places to stand, take the one where no lantern or pole crosses the object or the words
const tc=new T.PerspectiveCamera(),tv=new T.Vector3(),bx=new T.Box3(),bc=new T.Vector3();
const words=()=>{const h=Math.min(.42,225/innerHeight),w=Math.min(340,innerWidth*.45)/innerWidth*2;return[-w-.04,w+.04,-1,-1+2*(h+.07)];};
function objRect(c){bx.setFromObject(vis[G.body]);bx.getCenter(bc);let a=[9,-9,9,-9];for(let i=0;i<8;i++){tv.set(i&1?bx.max.x:bx.min.x,i&2?bx.max.y:bx.min.y,i&4?bx.max.z:bx.min.z).project(c);a=[Math.min(a[0],tv.x),Math.max(a[1],tv.x),Math.min(a[2],tv.y),Math.max(a[3],tv.y)];}const m=.05;return[a[0]-m,a[1]+m,a[2]-m,a[3]+m];}
const inR=(p,q)=>p.x>q[0]&&p.x<q[1]&&p.y>q[2]&&p.y<q[3];
// points of one lantern that lie: in front of the object, behind it, over the words, anywhere on screen
function blocks(c,l,o,w){let a=0,far=0,b=0,e=0,hd=0;const f=new T.Vector3(0,0,-1).applyQuaternion(c.quaternion),od=tv.copy(bc).sub(c.position).dot(f);for(const q of l.pts){const d=tv.copy(q).sub(c.position).dot(f);if(d<.04)continue;tv.copy(q).project(c);if(inR(tv,o))d<od?a++:far++;if(w&&inR(tv,w))b++;if(w&&inR(tv,HD()))hd++;if(Math.abs(tv.x)<1&&Math.abs(tv.y)<1)e++;}return[a,b,e,far,hd];}
const HD=()=>[-1,1,1-120/innerHeight,1];
function clearView(me){const port=innerHeight/innerWidth,D=1.3*clamp(.62+.42*port,1,1.5),R=G.sim.R(),ha=Math.atan2(R[2],-R[5]),lies=G.body==='broom'&&Math.hypot(R[2],R[5])>.4,W=words();let best=0,bs=1e9;tc.fov=cam.fov;tc.aspect=innerWidth/innerHeight;tc.near=.05;tc.updateProjectionMatrix();
  for(let i=-18;i<18;i++){const az=(G.az||0)+i*Math.PI/18,x=me.x+.2*Math.sin(az),z=me.z+.2*Math.cos(az),f=D*Math.cos(.72);tc.position.set(x-.14*x*Math.cos(az)+f*Math.sin(az),me.y+D*Math.sin(.72),z+f*Math.cos(az));tc.lookAt(x,me.y,z);tc.updateMatrixWorld();
    let k=Math.abs(i)*.12+(lies?9*Math.abs(Math.cos(az-ha)):0);if(tc.position.z<-3.5||Math.abs(tc.position.x)>4.4)k+=60;const o=objRect(tc);for(const l of lamps){const[a,b,e,far,hd]=blocks(tc,l,o,W);k+=a*6+b*3+hd*.6+far*.7+e*.15;if(l.pts.some(q=>q.distanceTo(tc.position)<.3))k+=20;}
    for(const n in heap)if(n!==G.body)for(const h of[.05,.3]){tv.set(heap[n].position.x,h,-heap[n].position.y).project(tc);if(tv.z<1&&Math.abs(tv.x)<1.15&&(inR(tv,o)||inR(tv,W)||tv.y>1-240/innerHeight&&tv.y<1.2))k+=6;}
    for(let u=0;u<5;u++)for(let v=0;v<3;v++){tv.set(W[0]+(W[1]-W[0])*u/4,W[2]+(W[3]-W[2])*v/2,.5).unproject(tc).sub(tc.position);const t=-tc.position.y/tv.y;if(Math.hypot(tc.position.x+tv.x*t,tc.position.z+tv.z*t)>2.75)k+=.6;} // words read best on the pale sand
    if(k<bs){bs=k;best=az;}}G.viewCost=bs;return best;}
// whatever still crosses (also while the camera walks round) fades out
function clearLamps(dt){const on=G.mode==='over'||G.mode==='dying';if(!on&&!lamps.some(l=>l.fade<1))return;const o=on&&objRect(cam),w=G.mode==='over'?words():null;for(const l of lamps){let to=1;if(on){const[a,b,,,hd]=blocks(cam,l,o,w);if(a||b||hd)to=0;}l.fade=clamp(l.fade+(to?dt*1.5:-dt*4),0,1);for(const m of l.mats){m.opacity=l.fade;m.depthWrite=l.fade>.98;}}}
function draw(dt,time){const s=G.sim;if(!s)return;
  G.dawnTo=G.mode==='night'?.42*Math.pow(clamp((G.t-14)/(NIGHT-14),0,1),1.5):G.mode==='dying'?.42+.58*clamp((G.t-NIGHT)/9,0,1):G.mode==='over'?1:0;G.dawn+=(G.dawnTo-G.dawn)*Math.min(1,dt*(G.dawnTo<G.dawn?2.2:3));au.night=G.dawn<.4;document.body.classList.toggle('day',G.mode==='over'&&G.el>.5);
  $('#night i').style.transform=`scaleX(${clamp(G.t/NIGHT,0,1)})`;
  if(G.anim){const a=G.anim;a.t+=dt;const u=Math.min(1,a.t/a.dur);a.f(u);if(u>=1){G.anim=null;a.end();}}
  bodyG.position.set(s.q[0],s.q[1],s.q[2]);bodyG.quaternion.set(s.q[4],s.q[5],s.q[6],s.q[3]);
  const inside=!G.anim&&G.mode!=='title';if(inside){const h=heartHome();G.heartPos=h;heartG.quaternion.copy(bodyG.quaternion);}else if(G.anim)heartG.quaternion.slerp(bodyG.quaternion,Math.min(1,dt*5));
  heartG.position.set(...G.heartPos);heartG.visible=!inside||G.view==='heart';
  // the wheel turns too fast for a screen, so it is drawn at 1/120 of its real speed; both tilt angles are drawn as simulated
  const w=inside?s.v[8]:heartInfo().wheel_rad_s*G.spinShow;G.wa=(G.wa||0)+w*dt/120;heart.set(inside?s.q[7]:G.mode==='title'?.5:time*2.2*G.spinShow+.5,inside?s.q[8]:G.mode==='title'?.55:time*1.3*G.spinShow+.55,G.wa);
  if(G.view==='heart'&&inside&&$('#gw').hidden&&(fr%6===0))$('#read').innerHTML=`Wheel <b>${Math.round(s.rpm).toLocaleString('en-US')} rpm</b>, drawn 120 times slower. Tilt motors <b>${s.v[6].toFixed(1)}</b> and <b>${s.v[7].toFixed(1)}</b> rad/s.`;
  if(G.mode==='free'){const l=lamps[0],a=new T.Vector3(l.pos[0],LAMP_Z+.185,-l.pos[1]),b=cam.position.clone().add(new T.Vector3(.75,1.05,-.5)),d=b.clone().sub(a),L=d.length();st.stick.position.copy(a).addScaledVector(d,.5);st.stick.scale.set(1,L,1);st.stick.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),d.normalize());}
  // camera: always on the near side, lights on the far side. Critically damped, never rolls.
  const c=s.com(),me=v3(c[0],c[1],.14),act=G.active>=0&&G.mode!=='over'?lamps[G.active].pos:null,port=innerHeight/innerWidth,close=G.view==='heart'&&G.mode==='free';
  const lp=act?v3(act[0],act[1],.3):me.clone();const pull=lp.clone().sub(me);pull.multiplyScalar(close?.05:G.mode==='over'?0:.36);pull.clampLength(0,G.mode==='free'?1.3:.8);{const cz=Math.cos(G.az||0),sz1=Math.sin(G.az||0),lat=pull.x*cz-pull.z*sz1,m=camD*Math.tan(cam.fov*Math.PI/360)*Math.min(1.6,1/port)*.36,ex=lat-clamp(lat,-m,m);pull.x-=ex*cz;pull.z+=ex*sz1;} // the object never drifts to the edge
  let tgt=me.clone().add(pull),sep=me.distanceTo(lp),D;
  const sz=SIZE[s.body];if(G.mode==='title'){tgt.set(port>1?-.13:-.42,port>1?.02:.21,1.05);D=port>1?2.3:1.62;}else if(G.mode==='over'){D=1.3;const q=port>1?.2:.2;tgt.x+=q*Math.sin(G.az||0);tgt.z+=q*Math.cos(G.az||0);}else if(close)D=.80+sep*.05;else D=5.0*sz-(pull.x*Math.sin(G.az||0)+pull.z*Math.cos(G.az||0))+sep*.10+(G.mode==='free'?Math.max(0,lp.z-me.z)*.45:0);
  if(G.mode==='free'&&!close)tgt.y-=.04;if(close)tgt.y-=.06;if(G.mode==='night'||G.mode==='enter'||G.mode==='dying')tgt.y+=-.03+.04*sep;
  D*=G.mode==='title'?1:clamp(.62+.42*port,1,1.5);const kk=first?1:1-Math.exp(-dt*(G.anim?3.4:drag?.k==='body'?4:2.6));look.lerp(tgt,kk);camD+=(D-camD)*kk;const first2=first;first=false;
  const el=G.mode==='title'?.10:G.mode==='over'?.72:close?.40:.2;G.el=first2?el:G.el+(el-G.el)*kk;
  // morning: walk round until the handle and the rope show from the side
  if(G.mode==='over'){G.overT+=dt;if(G.azT===undefined&&(G.overT>1.3||G.overT>.35&&Math.hypot(s.v[3],s.v[4],s.v[5])<.4))G.azT=clearView(me);}else if(G.mode!=='over'){
    // play: long bodies go handle first, so stand to the side of the way they travel instead of behind it
    if(!drag){if(act&&port<1&&!close&&SIDE[s.body]&&G.mode!=='title'){const w=x=>Math.atan2(Math.sin(x),Math.cos(x)),l=Math.atan2(lp.x-me.x,lp.z-me.z),m=G.mode==='free'?.95:.5,o=[clamp(w(l+1.85),-m,m),clamp(w(l-1.85),-m,m)],z=(G.az||0)+(me.x>0?.15:-.15);if(sep>.7)G.azT=Math.abs(o[0]-z)<Math.abs(o[1]-z)?o[0]:o[1];}else G.azT=0;}else G.azT=G.az;}
  G.az=(G.az||0)+((G.azT||0)-(G.az||0))*(1-Math.exp(-dt*(G.mode==='over'?1.1:.8)));const flat=camD*Math.cos(G.el),ax=look.x*-.14*Math.cos(G.az);
  cam.position.set(look.x+ax+flat*Math.sin(G.az),look.y+camD*Math.sin(G.el),look.z+flat*Math.cos(G.az));cam.lookAt(look);dbg.cam&&dbg.cam(cam,look,dt);cam.updateMatrixWorld();clearLamps(dt);
  const ph=$('#panel').hidden?0:($('#panel').offsetHeight+16)*.5;G.off=(G.off||0)+(ph-(G.off||0))*Math.min(1,dt*4);if(G.off>.5)cam.setViewOffset(innerWidth,innerHeight,0,G.off,innerWidth,innerHeight);else if(cam.view){cam.clearViewOffset();}
  st.dustStep(dt);st.lights(dt,time,G.mode==='over'?-1:G.active,G.dawn,me);st.flush();R.render(S,cam);if(G.view==='heart'&&G.mode==='free'&&inside&&!dbg.insetOff)inset();if(dbg.heartFull)heartFull();
  if(!drag&&++hf%5===0){if(hover)ray.setFromCamera(nd,cam);canvas.classList.toggle('can',!!(hover&&canGrab()&&pick()));}
  const g=$('#grip'),show=G.mode==='night'&&(drag?.k==='body'||G.grip<.98);g.toggleAttribute('hidden',!show);if(show){g.style.left=pt.x+'px';g.style.top=pt.y+'px';$('#ga').setAttribute('stroke-dasharray',`${G.grip*100} 100`);}
}
function frame(t){requestAnimationFrame(frame);if(dbg.manual)return;if($('#about').open){G.last=0;return;}const dt=G.last?Math.min(.05,(t-G.last)/1000):.016;
  if(G.last){const raw=t-G.last;ft+=(raw-ft)*.04;fr++;if(fr>150&&ft>21&&pr>1&&!document.hidden){pr=Math.max(1,pr-.25);fr=0;ft=16;resize();}}G.last=t;simulate(dt);draw(dt,t/1000);}
const dbg={manual:false,cam:null,insetOff:false}; // hooks for recording and tests
let resting=null;const rest=()=>resting??=(async()=>{for(const n of NAMES)if(!vis[n])await ensure(n).catch(e=>console.warn('retry later',n,e.message));marks();})();
// ---------- boot
(async()=>{const go=$('#go');let a=0;try{
  const [,,r]=await Promise.all([initPhysics(p=>{a=p;$('#pc').textContent=Math.round(p*92);}),loadBody('broom'),fetch(import.meta.env.BASE_URL+'data/results.json').then(r=>r.json())]);results=r;await ensure('broom');
  newSim('broom');const h=heartInfo().spec.diameter/2;G.heartPos=[-.30,-1.42,h];heartG.quaternion.setFromEuler(new T.Euler(.25,.1,.6));st.stamp(-.30,-1.42,.03,.01);
  requestAnimationFrame(frame);go.disabled=false;go.textContent='Put the heart in';$('#pick').hidden=false;setTimeout(rest,1500);
}catch(e){console.error(e);go.textContent='Could not start. Reload to try again.';go.disabled=false;go.onclick=()=>location.reload();}})();
window.dokkaebi={pick,cam,lamps,clearView,blocks,objRect,words,T,setRay,pt,drag:()=>drag,IC,IS,dbg,simulate,begin,newSim,insert,audio:au,NAMES,G,st,runTest,Sim,rest,fps:()=>1000/ft,pr:()=>pr,step(dt,time){simulate(dt);draw(dt,time);},startNight,moveHeart,setView,setGait,loadBody,vis,hull};
