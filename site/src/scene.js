import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
export const v3=(x,y,z)=>new T.Vector3(x,z,-y); // MuJoCo (Z up) to three (Y up)
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
export const LAMPS=[[0,2.35],[-2.25,1.0],[2.25,1.0]],LAMP_Z=.62,RING=2.9;
const YARD=6.6;
export function makeStage(canvas,small){
  const R=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;R.toneMapping=T.NeutralToneMapping;R.toneMappingExposure=1.0;
  const S=new T.Scene(),cam=new T.PerspectiveCamera(40,1,.05,60),rnd=mulberry(7);
  const U={trail:{value:null},sweep:{value:null},grain:{value:null},dawn:{value:0}};
  // ---------- canvases
  const cv=(w,h,f,o={})=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(o.srgb)t.colorSpace=T.SRGBColorSpace;return t;};
  U.grain.value=cv(512,512,(g,w,h)=>{const d=g.createImageData(w,h);for(let i=0;i<w*h;i++){const a=rnd()*255;d.data[i*4]=a;d.data[i*4+1]=rnd()*255;d.data[i*4+2]=rnd()<.01?255:0;d.data[i*4+3]=255;}g.putImageData(d,0,0);});
  // broom-swept yard: overlapping fans of fine bristle lines
  U.sweep.value=cv(1024,1024,(g,w,h)=>{g.fillStyle='#808080';g.fillRect(0,0,w,h);g.lineCap='round';
    for(let k=0;k<150;k++){const cx=rnd()*w,cy=rnd()*h,r=90+rnd()*90,a=-2.6+rnd()*.7,l=1.2+rnd()*.6;
      for(let i=0;i<22;i++){g.strokeStyle=rnd()<.5?`rgba(60,60,60,${.10+rnd()*.2})`:`rgba(200,200,200,${.08+rnd()*.17})`;g.lineWidth=.8+rnd()*1.8;for(const ox of[0,w,-w])for(const oy of[0,h,-h]){if(Math.abs(cx+ox-w/2)>w/2+200||Math.abs(cy+oy-h/2)>h/2+200)continue;g.beginPath();g.arc(cx+ox,cy+oy,r+i*2.6,a+rnd()*.05,a+l-rnd()*.12);g.stroke();}}}});
  // ---------- trails: depth in red (MIN), pushed-up rim in alpha (MAX)
  const N=small?1024:2048,rt=new T.WebGLRenderTarget(N,N,{type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:false,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  U.trail.value=rt.texture;const ts=new T.Scene(),tc=new T.OrthographicCamera(-YARD/2,YARD/2,YARD/2,-YARD/2,0,2);tc.position.z=1;
  const MAXS=96,sg=new T.PlaneGeometry(2,2),sm=new T.ShaderMaterial({transparent:true,depthTest:false,blending:T.CustomBlending,blendEquation:T.MinEquation,blendEquationAlpha:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor,
    vertexShader:'varying vec2 u;varying float a;void main(){u=position.xy;a=instanceColor.r;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 u;varying float a;void main(){float d=length(u);if(d>1.)discard;float k=1.-smoothstep(0.,.92,d);k*=k;float r=exp(-pow((d-.8)/.16,2.))*(1.-smoothstep(.9,1.,d));gl_FragColor=vec4(-k*a,0.,0.,r*a*.12);}'});
  const si=new T.InstancedMesh(sg,sm,MAXS);si.instanceColor=new T.InstancedBufferAttribute(new Float32Array(MAXS*3),3);sm.vertexShader='#ifndef USE_INSTANCING_COLOR\nattribute vec3 instanceColor;\n#endif\n'+sm.vertexShader;si.frustumCulled=false;ts.add(si);let ns=0;const m4=new T.Matrix4();
  const clearTrail=()=>{const c=new T.Color();R.getClearColor(c);const a=R.getClearAlpha();R.setRenderTarget(rt);R.setClearColor(0,0);R.clear();R.setRenderTarget(null);R.setClearColor(c,a);};
  const stamp=(x,y,r,depth)=>{if(ns>=MAXS)return;m4.makeScale(r,r*(.85+.3*Math.random()),1);m4.setPosition(x,y,0);si.setMatrixAt(ns,m4);si.instanceColor.setX(ns,depth);ns++;};
  const flush=()=>{if(!ns)return;si.count=ns;si.instanceMatrix.needsUpdate=si.instanceColor.needsUpdate=true;const ac=R.autoClear;R.autoClear=false;R.setRenderTarget(rt);R.render(ts,tc);R.setRenderTarget(null);R.autoClear=ac;ns=0;};
  // ---------- ground
  const gm=new T.MeshStandardMaterial({color:0xffffff,roughness:.97,metalness:0});
  gm.onBeforeCompile=s=>{Object.assign(s.uniforms,{uD:U.dawn,uT:U.trail,uS:U.sweep,uG:U.grain});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vP;uniform float uD;uniform sampler2D uT,uS,uG;
float ring(){return 1.-smoothstep(2.8,2.98,length(vP)+.05*(texture2D(uG,vP*.02).r-.5));}
float hgt(vec2 p,float rg,float gr){vec2 q=vec2(p.x,-p.y)/${YARD.toFixed(1)}+.5;vec4 t=texture2D(uT,q);float d=t.r+t.a*(1.-smoothstep(0.,.004,-t.r));
 float sw=(texture2D(uS,p*.31).r-.5)*mix(.020,.013,rg);float r=length(p);float lip=.018*exp(-pow((r-2.94)/.08,2.));
 float g=(texture2D(uG,p*2.6).r-.5)*.0012+(texture2D(uG,p*1.1).r-.5)*.0016+(texture2D(uG,p*.011).g-.5)*.016;return d+sw*(1.-smoothstep(0.,.006,-t.r))+lip+g*gr;}`)
    .replace('#include <color_fragment>',`float rg=ring();vec2 q0=vec2(vP.x,-vP.y)/${YARD.toFixed(1)}+.5;float dep=-texture2D(uT,q0).r;
 vec3 sand=vec3(.36,.33,.285),earth=mix(vec3(.17,.14,.11),vec3(.29,.255,.215),uD*uD);float n1=texture2D(uG,vP*.006).r*.6+texture2D(uG,vP*.021).g*.4,n2=texture2D(uG,vP*3.1).g;
 diffuseColor.rgb=mix(earth,sand,rg)*(.82+.2*n1+.22*(n2-.5));diffuseColor.rgb*=1.-.42*smoothstep(0.,.02,dep);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.3,.27),step(.9,texture2D(uG,vP*.7).b)*(1.-rg)*.8);`)
    .replace('#include <normal_fragment_maps>',`{float dst=length(vViewPosition),gr=1./(1.+dst*dst*.10),e=max(.0028,dst*.0011);float c=hgt(vP,rg,gr),hx=hgt(vP+vec2(e,0.),rg,gr),hz=hgt(vP+vec2(0.,e),rg,gr);
 normal=normalize((viewMatrix*vec4(normalize(vec3((c-hx)/e*1.15,1.,(c-hz)/e*1.15)),0.)).xyz);}`);};
  const ground=new T.Mesh(new T.CircleGeometry(16,64),gm);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;S.add(ground);
  // ---------- wall with giwa cap
  const blob=(g,x,y,a,b,rot,ph,k)=>{g.beginPath();for(let i=0;i<=26;i++){const t=i/26*6.2832,q=1+k*(.10*Math.sin(2*t+ph)+.08*Math.sin(3*t+ph*2.3)+.05*Math.sin(5*t+ph*4.1)),c=Math.pow(Math.abs(Math.cos(t)),.8)*Math.sign(Math.cos(t))*a*q,d=Math.pow(Math.abs(Math.sin(t)),.8)*Math.sign(Math.sin(t))*b*q;g.lineTo(x+c*Math.cos(rot)-d*Math.sin(rot),y+c*Math.sin(rot)+d*Math.cos(rot));}g.closePath();};
  const wt=cv(4096,512,(g,w,h)=>{g.fillStyle='#8b7f69';g.fillRect(0,0,w,h);
    for(let i=0;i<260;i++){const x=rnd()*w,y=rnd()*h,q=40+rnd()*130,l=rnd()<.5;for(const o of[0,w,-w]){const e=g.createRadialGradient(x+o,y,0,x+o,y,q);e.addColorStop(0,l?'rgba(168,156,130,.28)':'rgba(84,74,58,.28)');e.addColorStop(1,'rgba(120,108,88,0)');g.fillStyle=e;g.fillRect(x+o-q,y-q,2*q,2*q);}}
    for(let i=0;i<15000;i++){g.fillStyle=`rgba(${rnd()<.5?'52,44,34':'196,184,156'},${rnd()*.16})`;g.fillRect(rnd()*w,rnd()*h,1+rnd()*9,1+rnd()*2);}
    // no courses: throw stones of every size at the wall, keep the ones that fit
    const st=[];const TONE=[[118,114,106],[136,129,116],[98,96,92],[150,140,120],[112,100,84],[126,126,122]];
    for(let i=0;i<9000&&st.length<430;i++){const u=i/9000,a=(u<.12?44+rnd()*30:u<.4?27+rnd()*20:11+rnd()*13),b=a*(.48+rnd()*.36),x=rnd()*w,y=h-Math.pow(rnd(),.85)*h;if(y-b<14||y+b>h+10)continue;const gap=u<.4?7:4;if(st.some(q=>{let dx=Math.abs(q[0]-x);dx=Math.min(dx,w-dx);const dy=q[1]-y;return Math.hypot(dx/(q[2]+a+gap),dy/(q[3]+b+gap))<1;}))continue;st.push([x,y,a,b]);}
    for(const[x,y,a,b]of st){const rot=(rnd()-.5)*.5,ph=rnd()*6.28,t=TONE[rnd()*6|0],k=.82+rnd()*.3,c=t.map(v=>v*k);for(const o of x<90?[0,w]:x>w-90?[0,-w]:[0]){g.fillStyle='rgba(40,33,24,.38)';blob(g,x+o+1,y+b*.10+3,a*1.07,b*1.08,rot,ph,1);g.fill();const q=g.createLinearGradient(0,y-b,0,y+b);q.addColorStop(0,`rgb(${c.map(v=>v*1.16|0)})`);q.addColorStop(.6,`rgb(${c.map(v=>v|0)})`);q.addColorStop(1,`rgb(${c.map(v=>v*.74|0)})`);g.fillStyle=q;blob(g,x+o,y,a,b,rot,ph,1);g.fill();g.save();g.clip();for(let i=0;i<a*1.1;i++){g.fillStyle=`rgba(${rnd()<.5?'40,38,34':'210,204,188'},${rnd()*.15})`;g.fillRect(x+o+(rnd()-.5)*2*a,y+(rnd()-.5)*2*b,1+rnd()*7,1+rnd()*2.5);}g.restore();}}
    const e=g.createLinearGradient(0,h*.6,0,h);e.addColorStop(0,'rgba(48,42,32,0)');e.addColorStop(1,'rgba(48,42,32,.45)');g.fillStyle=e;g.fillRect(0,h*.6,w,h*.4);},{srgb:true});
  const wm=new T.MeshStandardMaterial({map:wt,bumpMap:wt,bumpScale:4,roughness:.95}),tm=new T.MeshStandardMaterial({color:0x33363c,roughness:.7,metalness:.05});
  const wall=(len,x,z,ry)=>{const g=new T.Group();g.position.set(x,0,z);g.rotation.y=ry;S.add(g);const bg=new T.BoxGeometry(len,.8,.3),uv=bg.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*len/6.4+ry*.37+.11);const b=new T.Mesh(bg,wm);b.position.y=.4;b.receiveShadow=b.castShadow=true;g.add(b);
    for(const s of[1,-1]){const p=new T.Mesh(new T.BoxGeometry(len+.1,.03,.36),tm);p.position.set(0,.87,s*.15);p.rotation.x=s*.5;g.add(p);const n=Math.round(len/.17),im=new T.InstancedMesh(new T.CylinderGeometry(.043,.047,.38,10,1),tm,n);const q=new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2+s*.5,0,0)),m=new T.Matrix4();for(let i=0;i<n;i++){m.compose(new T.Vector3(-len/2+(i+.5)*len/n,(.89),s*.155),q,new T.Vector3(1,1,1));im.setMatrixAt(i,m);}g.add(im);}
    const r=new T.Mesh(new T.CylinderGeometry(.075,.075,len+.14,14),tm);r.rotation.z=Math.PI/2;r.position.y=.985;g.add(r);};
  wall(13,0,-4.3,0);wall(9,-5.9,-.4,Math.PI/2-.12);wall(9,5.9,-.4,-Math.PI/2+.12);
  // bare persimmon-like tree behind the wall
  {const mt=new T.MeshStandardMaterial({color:0x1d1814,roughness:1}),geos=[];const br=(p,d,l,r,k)=>{const pts=[p.clone()];let q=p.clone(),e=d.clone();for(let i=0;i<4;i++){e.add(new T.Vector3((rnd()-.5)*.5,(rnd()-.3)*.3,(rnd()-.5)*.4)).normalize();q=q.clone().addScaledVector(e,l/4);pts.push(q);}const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts),8,r,6);const P=g.attributes.position,uv=g.attributes.uv;const cc=new T.CatmullRomCurve3(pts);for(let i=0;i<P.count;i++){const u=uv.getX(i),c=cc.getPointAt(u),f=1-.45*u;P.setXYZ(i,c.x+(P.getX(i)-c.x)*f,c.y+(P.getY(i)-c.y)*f,c.z+(P.getZ(i)-c.z)*f);}geos.push(g);if(k>0){const n=k>3?3:2+(rnd()<.5);for(let i=0;i<n;i++)br(pts[2+(i%3)],e.clone().add(new T.Vector3((rnd()-.5)*2,rnd()*.7,(rnd()-.5)*1.2)).normalize(),l*(.6+rnd()*.2),r*.55,k-1);}};
    br(new T.Vector3(-3.1,0,-6),new T.Vector3(.12,1,0),2.2,.12,5);for(const g of geos){const o=new T.Mesh(g,mt);S.add(o);}}
  // ---------- sky
  const sky=new T.Mesh(new T.SphereGeometry(40,48,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{d:U.dawn,m:{value:new T.Vector3(-.10,.155,-1).normalize()}},vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;uniform float d;uniform vec3 m;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
void main(){vec3 n=normalize(v);float y=clamp(n.y,0.,1.);vec3 a=mix(vec3(.030,.044,.082),vec3(.006,.010,.026),smoothstep(0.,.5,y));vec3 b=mix(vec3(.80,.42,.24),vec3(.16,.27,.45),smoothstep(0.,.42,y));vec3 c=mix(a,b,d*d*.4+d*.6);
float g=dot(n,m);float disc=smoothstep(.99976,.99982,g);float cr=.86+.10*sin(n.x*210.+1.)*sin(n.y*260.+n.x*90.)+.07*sin(n.x*420.+n.y*310.);c=mix(c,vec3(.95,.93,.84)*cr*mix(1.,.55,d),disc*(1.-.6*d));c+=vec3(.07,.085,.12)*pow(max(g,0.),260.)*(1.-d);
vec3 q=floor(n*170.);float s=step(.9975,h(q))*smoothstep(.45,.0,length(fract(n*170.)-.5));c+=s*.5*(1.-smoothstep(0.,.4,d))*smoothstep(.1,.3,y);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));S.add(sky);
  // ---------- light: one moon (later the sun), three paper lanterns
  const OL={kD:{value:new T.Vector3()},rD:{value:new T.Vector3()},kC:{value:new T.Color()},rC:{value:new T.Color()}};const hemi=new T.HemisphereLight(0x8fa6d8,0x3a2c20,.30),moon=new T.DirectionalLight(0xa9bdf0,.75);moon.castShadow=true;moon.shadow.mapSize.set(small?1024:2048,small?1024:2048);Object.assign(moon.shadow.camera,{left:-1.1,right:1.1,top:1.1,bottom:-1.1,near:.5,far:9});moon.shadow.bias=-.0004;moon.shadow.normalBias=.006;moon.shadow.radius=2.5;S.add(hemi,moon,moon.target);
  const key=new T.PointLight(0xffb878,0,9,2);key.castShadow=true;key.shadow.mapSize.set(small?512:1024,small?512:1024);key.shadow.bias=-.002;key.shadow.normalBias=.012;key.shadow.radius=3;key.shadow.camera.near=.12;S.add(key);
  const env=new T.Scene();env.background=new T.Color(0x0b1020);const box=(c,i,x,y,z,s)=>{const m=new T.Mesh(new T.BoxGeometry(s,s,s),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i)}));m.position.set(x,y,z);env.add(m);};box(0x9fb4e6,5,3,6,2,2.2);box(0xffa050,9,-4,1.4,-3,1.6);box(0x5a4632,.6,0,-5,0,8);const pg=new T.PMREMGenerator(R);S.environment=pg.fromScene(env,.05).texture;S.environmentIntensity=.35;
  // lantern: ribbed paper barrel on a crooked pole
  const pt=cv(256,256,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#c98a4a');q.addColorStop(.5,'#ffe2b0');q.addColorStop(.75,'#ffd090');q.addColorStop(1,'#b87038');g.fillStyle=q;g.fillRect(0,0,w,h);for(let i=0;i<500;i++){g.strokeStyle=`rgba(120,70,30,${rnd()*.10})`;g.beginPath();const x=rnd()*w,y=rnd()*h;g.moveTo(x,y);g.lineTo(x+(rnd()-.5)*50,y+(rnd()-.5)*20);g.stroke();}for(let i=1;i<9;i++){g.fillStyle='rgba(90,50,20,.55)';g.fillRect(0,i*h/9,w,3);}},{srgb:true});
  const wood0=new T.MeshStandardMaterial({color:0x4a3322,roughness:.85});
  const lamps=LAMPS.map(([x,y],i)=>{const wood=wood0.clone();wood.transparent=true;const g=new T.Group(),paper=new T.MeshStandardMaterial({color:0xcbb390,map:pt,emissive:0xffcf98,emissiveMap:pt,emissiveIntensity:1,roughness:.9,transparent:true});
    const pr=[];for(let k=0;k<=18;k++){const u=k/18;pr.push(new T.Vector2(.045+.032*Math.pow(Math.sin(u*Math.PI),.7)+.0014*Math.cos(u*18*Math.PI),(u-.5)*.17));}
    const b=new T.Mesh(new T.LatheGeometry(pr,36),paper);b.position.y=0;g.add(b);for(const s of[1,-1]){const c=new T.Mesh(new T.CylinderGeometry(.049,.049,.014,28),wood);c.position.y=s*.09;g.add(c);}
    const co=new T.Mesh(new T.CylinderGeometry(.0018,.0018,.09,6),wood);co.position.y=.14;g.add(co);const piv=new T.Group();g.position.y=-.185;piv.add(g);piv.position.copy(v3(x,y,LAMP_Z+.185));S.add(piv);
    const out=new T.Vector3(x,0,-y).normalize(),base=new T.Vector3(x,0,-y).addScaledVector(out,.52);const c=new T.CatmullRomCurve3([base.clone().setY(-.05),base.clone().setY(.45).addScaledVector(out,-.02),base.clone().setY(.80).addScaledVector(out,-.10),new T.Vector3(x,.94,-y).addScaledVector(out,.22),new T.Vector3(x,LAMP_Z+.185,-y)]);
    const pole=new T.Mesh(new T.TubeGeometry(c,40,.011,8),wood);S.add(pole);const pts=c.getPoints(60);for(const a of[-.09,-.045,0,.045,.09])for(const b of[-.08,0,.08])for(const e of[-.08,0,.08])pts.push(new T.Vector3(x+b,LAMP_Z+a,-y+e));
    const L=new T.PointLight(0xffb878,0,5,2);L.position.copy(v3(x,y,LAMP_Z));S.add(L);return{pts,mats:[paper,wood],fade:1,burn:0,piv,paper,pole,L,home:[x,y],pos:[x,y],lit:1,want:1,ph:i*2.1,out};});
  const stick=new T.Mesh(new T.CylinderGeometry(.0035,.007,1,8),wood0);stick.visible=false;S.add(stick);
  // dust
  const DN=160,dg=new T.BufferGeometry(),dp=new Float32Array(DN*3).fill(-9),da=new Float32Array(DN),dz=new Float32Array(DN),dv=Array.from({length:DN},()=>[0,0,0,0]);dg.setAttribute('position',new T.BufferAttribute(dp,3));dg.setAttribute('a',new T.BufferAttribute(da,1));dg.setAttribute('z',new T.BufferAttribute(dz,1));
  const dm=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{c:{value:new T.Color()},s:{value:1}},vertexShader:'attribute float a,z;varying float k;uniform float s;void main(){k=a;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=s*z/-p.z;gl_Position=projectionMatrix*p;}',fragmentShader:'varying float k;uniform vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(c,k*pow(1.-d,1.6));\n#include <colorspace_fragment>\n}'});const dust=new T.Points(dg,dm);dust.frustumCulled=false;S.add(dust);let di=0;
  const puff=(x,y,z,n,sp,big=1,up=.12)=>{for(let i=0;i<n;i++){const a=Math.random()*6.28,s=sp*(.3+Math.random());di=(di+1)%DN;dp.set([x+Math.cos(a)*.03,z+.01,-y+Math.sin(a)*.03],di*3);dv[di]=[Math.cos(a)*s,up*(.4+Math.random()),Math.sin(a)*s,1];dz[di]=(.05+.07*Math.random())*big;}};
  const dustStep=dt=>{for(let i=0;i<DN;i++){const v=dv[i];if(v[3]<=0){da[i]=0;continue;}v[3]-=dt/1.3;v[0]*=1-2.4*dt;v[2]*=1-2.4*dt;v[1]*=1-1.8*dt;for(let k=0;k<3;k++)dp[i*3+k]+=v[k]*dt;dz[i]+=dt*.05;da[i]=Math.max(0,v[3])*Math.min(1,(1-v[3])*8)*.20;}for(const k of['position','a','z'])dg.attributes[k].needsUpdate=true;};
  // ---------- per frame
  const mix=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t);let kpos=new T.Vector3(),kInt=0;
  const lights=(dt,time,active,dawn,focus)=>{
    U.dawn.value=dawn;const e=dawn*dawn;hemi.intensity=.7+1.1*e;hemi.color.copy(mix(0x8fa6d8,0xd9c8c0,dawn));moon.intensity=1.5+1.9*e;moon.color.copy(mix(0xa9bdf0,0xffdcb6,Math.min(1,dawn*1.3)));S.environmentIntensity=.35+.5*e;
    const o=new T.Vector3(-2.5,2.7,1.7).lerp(new T.Vector3(3.6,1.9,.4),dawn);moon.target.position.copy(focus);moon.position.copy(focus).add(o);
    lamps.forEach((l,i)=>{l.lit+=(l.want-l.lit)*Math.min(1,dt*(l.want?3:9));const fl=l.lit*(1-l.burn*(.45+.25*Math.sin(time*17+l.ph)*Math.sin(time*31)))*(1+.05*Math.sin(time*9+l.ph)+.04*Math.sin(time*23+l.ph*3)+.03*Math.sin(time*5.3));l.paper.emissiveIntensity=fl*(1.12-.45*dawn);l.fl=fl;l.L.position.set(l.pos[0],LAMP_Z,-l.pos[1]);l.L.intensity=i===active?0:fl*.55*(1-.6*dawn);
      l.piv.rotation.z=.035*Math.sin(time*1.7+l.ph);l.piv.rotation.x=.03*Math.sin(time*1.3+l.ph*2);});
    if(active>=0){const l=lamps[active],p=new T.Vector3(l.pos[0],LAMP_Z-.02,-l.pos[1]);if(kpos.distanceTo(p)>.9){kInt=Math.max(0,kInt-dt*12);if(kInt<.05)kpos.copy(p);}else{kpos.copy(p);kInt+=(3.3*l.fl-kInt)*Math.min(1,dt*6);}}else kInt*=Math.max(0,1-dt*8);
    // the object has its own two lights: lantern side and moon edge, fixed to the camera so its colour always reads
    const vm=cam.matrixWorldInverse;OL.kD.value.set(-.62,.55,.56).normalize();OL.rD.value.set(.72,.55,-.42).normalize();OL.kC.value.copy(mix(0xffdcb8,0xfff2e2,dawn)).multiplyScalar(1.6-.75*dawn);OL.rC.value.copy(mix(0xb9ccff,0xffd2a0,dawn)).multiplyScalar(1.25-.6*dawn);
    key.position.copy(kpos);key.intensity=kInt*(1-.55*dawn);dm.uniforms.c.value.copy(mix(0x6b5a48,0xc9a884,dawn));};
  const resize=(w,h,pr)=>{R.setPixelRatio(pr);R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();dm.uniforms.s.value=h*pr/(2*Math.tan(cam.fov*Math.PI/360));};
  clearTrail();
  return{OL,env:S.environment,R,S,cam,lamps,stick,stamp,flush,clearTrail,puff,dustStep,lights,resize,ground};
}
const gl=new GLTFLoader();
const GAIN={broom:[1.32,.92],pestle:[1.5,.9],sieve:[1.3,.95],basket:[1.2,.95],cauldron:[1.55,.85],jar:[1.65,.88],hull:[1.25,1]};
export function objectLight(m,n,OL){const[g,p]=GAIN[n];m.onBeforeCompile=s=>{Object.assign(s.uniforms,{kD:OL.kD,rD:OL.rD,kC:OL.kC,rC:OL.rC});s.fragmentShader='uniform vec3 kD,rD,kC,rC;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 diffuseColor.rgb=pow(diffuseColor.rgb,vec3(${p.toFixed(2)}))*${g.toFixed(2)};`).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
 {float k=clamp(dot(normal,kD)*.75+.25,0.,1.),nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.),r=clamp(dot(normal,rD)*.8+.2,0.,1.);
 reflectedLight.directDiffuse+=BRDF_Lambert(material.diffuseColor)*(kC*k*k*2.4+rC*r*1.6);reflectedLight.directSpecular+=rC*(material.diffuseColor*.7+.05)*pow(1.-nv,2.6)*r;}`);};m.customProgramCacheKey=()=>'obj'+n;}
export async function loadVisual(n,scale){
  const g=(await gl.loadAsync(import.meta.env.BASE_URL+`models/${n}.glb`)).scene,mats=[];
  g.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;if(o.material.map)o.material.map.anisotropy=8;mats.push(o.material);}});
  const h=new T.Group();g.rotation.x=Math.PI/2;g.scale.set(scale[0],scale[2],scale[1]);h.add(g);h.userData.mats=mats;return h; // child of a MuJoCo-frame group
}
export function hulls(files,scale){
  const g=new T.Group();let i=0;for(const f in files){const V=[],P=[];for(const l of files[f].split('\n')){const a=l.trim().split(/\s+/);if(a[0]==='v')V.push([a[1]*scale[0],a[2]*scale[1],a[3]*scale[2]]);else if(a[0]==='f'){const t=a.slice(1).map(s=>parseInt(s)-1);for(let k=1;k<t.length-1;k++)P.push(...V[t[0]],...V[t[k]],...V[t[k+1]]);}}
    const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(P,3));b.computeVertexNormals();const c=new T.Color().setHSL(.075+.02*((i*7)%5)/5,.42,.40+.28*((i*5)%8)/8);const m=new T.Mesh(b,new T.MeshStandardMaterial({color:c,roughness:.8,flatShading:true}));m.castShadow=m.receiveShadow=true;g.add(m);i++;}return g;
}
