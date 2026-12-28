// Packs ../export and ../results into small JSON files the page can load. No numbers are typed by hand.
import fs from 'fs';
const X=new URL('../../export/',import.meta.url).pathname,R=new URL('../../results/',import.meta.url).pathname,A=new URL('../../assets/',import.meta.url).pathname,P=new URL('../public/',import.meta.url).pathname;
const J=p=>JSON.parse(fs.readFileSync(p)),N=['broom','pestle','sieve','basket','cauldron','jar'];
for(const n of N){
  const files={};for(const f of fs.readdirSync(`${X}assets/${n}`).sort())if(f.endsWith('.obj'))files[f]=fs.readFileSync(`${X}assets/${n}/${f}`,'utf8');
  fs.writeFileSync(`${P}data/${n}.json`,JSON.stringify({xml:fs.readFileSync(`${X}${n}.xml`,'utf8'),files,policy:J(`${X}${n}_policy.json`)}));
  fs.copyFileSync(`${A}${n}/visual.glb`,`${P}models/${n}.glb`);
}
const t=J(R+'transfer.json'),fr=J(R+'fresh_seed_100.json'),mn=J(R+'main.json'),sh=J(R+'shape.json');
fs.writeFileSync(P+'data/heart.json',JSON.stringify(J(X+'heart.json')));
fs.writeFileSync(P+'data/results.json',JSON.stringify({names:t.names,transfer:t.success3,transferN:t.n,fresh:fr,main:mn,shape:sh}));
console.log(Object.keys(mn),JSON.stringify(Object.values(mn)[0]).slice(0,900),'\nSHAPE',JSON.stringify(sh).slice(0,700));
