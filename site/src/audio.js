// Every sound is synthesised here, except the rooster: a public-domain recording by alys (PDSounds 539, via Wikimedia Commons).
export function makeAudio(){
  let C=null,out,hum,humG,h2,whir,whirG,roll,rollF,rollG,on=true,nb,last=0,rb=null;
  const start=ctx=>{if(C&&!ctx){C.resume();return;}C=ctx||new(window.AudioContext||window.webkitAudioContext)();last=-1;out=C.createGain();out.gain.value=on?.8:0;const cp=C.createDynamicsCompressor();out.connect(cp).connect(C.destination);
    nb=C.createBuffer(1,C.sampleRate*2,C.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    const osc=(t,f,g)=>{const o=C.createOscillator(),a=C.createGain();o.type=t;o.frequency.value=f;a.gain.value=g;o.connect(a);o.start();return[o,a];};
    humG=C.createGain();humG.gain.value=0;const lp=C.createBiquadFilter();lp.type='lowpass';lp.frequency.value=900;lp.connect(humG).connect(out);[hum,h2]=[osc('sine',10,.7),osc('triangle',20,.16)].map(([o,a])=>(a.connect(lp),o));
    whirG=C.createGain();whirG.gain.value=0;const bp=C.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1500;bp.Q.value=2;const w=osc('sawtooth',200,.5);whir=w[0];w[1].connect(bp).connect(whirG).connect(out);
    roll=C.createBufferSource();roll.buffer=nb;roll.loop=true;rollF=C.createBiquadFilter();rollF.type='bandpass';rollF.Q.value=.8;rollG=C.createGain();rollG.gain.value=0;roll.connect(rollF).connect(rollG).connect(out);roll.start();
    crickets();if(!rb)fetch(import.meta.env.BASE_URL+'rooster.mp3').then(r=>r.ok?r.arrayBuffer():Promise.reject(r.status)).then(b=>C.decodeAudioData(b)).then(b=>rb=b).catch(()=>{});};
  const crickets=()=>{const g=C.createGain();g.gain.value=.012;g.connect(out);const o=C.createOscillator();o.frequency.value=4300;const a=C.createGain();a.gain.value=0;o.connect(a).connect(g);o.start();const tick=()=>{if(C.state==='running'&&api.night){const t=C.currentTime;for(let k=0;k<4;k++){a.gain.setValueAtTime(0,t+k*.055);a.gain.linearRampToValueAtTime(1,t+k*.055+.012);a.gain.linearRampToValueAtTime(0,t+k*.055+.04);}}setTimeout(tick,700+Math.random()*900);};tick();};
  const noise=(t,f,q,g,dur,type='bandpass')=>{const s=C.createBufferSource();s.buffer=nb;const b=C.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;const a=C.createGain();a.gain.setValueAtTime(g,t);a.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(b).connect(a).connect(out);s.start(t,Math.random()*1.5,dur+.05);};
  const modes=(t,fs,g,dur)=>fs.forEach(([f,a,k])=>{const o=C.createOscillator(),e=C.createGain();o.frequency.value=f*(1+(Math.random()-.5)*.02);e.gain.setValueAtTime(g*a,t);e.gain.exponentialRampToValueAtTime(.0001,t+dur*k);o.connect(e).connect(out);o.start(t);o.stop(t+dur*k+.05);});
  // per object: rolling band, hit recipe
  const K={broom:{r:[2600,.10],h:(t,g)=>{noise(t,3200,.7,g*.5,.14);noise(t+.02,1900,.8,g*.3,.1);}},
    pestle:{r:[420,.10],h:(t,g)=>{modes(t,[[310,.7,.5],[705,.35,.3],[1240,.12,.2]],g,.16);noise(t,300,1,g*.6,.07);}},
    sieve:{r:[900,.07],h:(t,g)=>{modes(t,[[190,.6,1],[402,.3,.6],[655,.2,.4]],g,.22);noise(t,1300,1.2,g*.4,.05);}},
    basket:{r:[1700,.08],h:(t,g)=>{for(let i=0;i<4;i++)noise(t+i*.012*Math.random(),1500+900*Math.random(),5,g*.6,.04);}},
    cauldron:{r:[620,.09],h:(t,g)=>{modes(t,[[523,.4,1],[1187,.3,.8],[1930,.2,.55],[2874,.1,.35]],g,.75);noise(t,220,1,g*.8,.06);}},
    jar:{r:[760,.08],h:(t,g)=>{modes(t,[[868,.45,.7],[1465,.3,.5],[2310,.16,.35]],g,.26);noise(t,420,1,g*.5,.05);}}};
  const api={night:true,start,get on(){return on;},toggle(){on=!on;if(C)out.gain.setTargetAtTime(on?.8:0,C.currentTime,.05);return on;},
    // hum pitch is the simulated wheel frequency: 14,000 rpm is 233 Hz
    frame(n,w,gr,speed,load){if(!C)return;const t=C.currentTime,f=Math.abs(w)/6.2832;hum.frequency.setTargetAtTime(Math.max(8,f),t,.03);h2.frequency.setTargetAtTime(Math.max(16,f*2),t,.03);humG.gain.setTargetAtTime(Math.min(1,f/233)*.013,t,.08);whir.frequency.setTargetAtTime(90+Math.abs(gr)*24,t,.03);whirG.gain.setTargetAtTime(Math.min(.02,Math.abs(gr)*.0016),t,.04);const k=K[n];if(!k)return;rollF.frequency.setTargetAtTime(k.r[0],t,.05);rollG.gain.setTargetAtTime(k.r[1]*Math.min(1,speed*1.5)*Math.min(1.3,load),t,.05);},
    hit(n,g){if(!C)return;const t=C.currentTime;if(t-last<.07)return;last=t;K[n].h(t,Math.min(.5,g));},
    out(){if(!C)return;const t=C.currentTime;noise(t,900,.6,.35,.35);noise(t+.05,3800,.7,.10,.6);},
    slip(){if(!C)return;noise(C.currentTime,1200,.9,.12,.12);},
    seat(){if(!C)return;const t=C.currentTime;modes(t,[[140,.8,1],[290,.4,.6]],.35,.25);noise(t,2400,2,.12,.04);},
    rooster(){if(!C)return;if(rb){const s=C.createBufferSource(),g=C.createGain();s.buffer=rb;g.gain.value=.22;s.connect(g).connect(out);s.start(C.currentTime+.05);return;}const t0=C.currentTime+.05,o=C.createOscillator(),o2=C.createOscillator(),g=C.createGain(),f1=C.createBiquadFilter(),f2=C.createBiquadFilter(),m=C.createGain();o.type='sawtooth';o2.type='sawtooth';f1.type=f2.type='bandpass';f1.frequency.value=1150;f1.Q.value=3;f2.frequency.value=2500;f2.Q.value=4;g.gain.value=0;
      const syl=[[0,.16,520,640],[.21,.13,700,760],[.38,.30,820,940],[.72,.95,980,560]];for(const[a,l,p,q]of syl){const t=t0+a;for(const x of[o,o2]){const d=x===o2?1.006:1;x.frequency.setValueAtTime(p*.9*d,t);x.frequency.linearRampToValueAtTime(q*1.06*d,t+l*.3);x.frequency.linearRampToValueAtTime((a>.7?q:q*.96)*d,t+l);}g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(1,t+.03);g.gain.setValueAtTime(1,t+l*.65);g.gain.linearRampToValueAtTime(0,t+l);}
      const v=C.createOscillator(),vg=C.createGain();v.frequency.value=27;vg.gain.value=.25;v.connect(vg).connect(m.gain);m.gain.value=.75;for(const x of[o,o2]){x.connect(f1);x.connect(f2);x.start(t0);x.stop(t0+1.8);}v.start(t0);v.stop(t0+1.8);const e=C.createGain();e.gain.value=.16;f1.connect(g);f2.connect(g);g.connect(m).connect(e).connect(out);const dl=C.createDelay(1),dg=C.createGain();dl.delayTime.value=.27;dg.gain.value=.22;e.connect(dl).connect(dg).connect(out);}};
  return api;
}
