import * as T from 'three';
// The heart, modelled from export/heart.json: 85 mm shell, 50 x 15 mm tungsten wheel, two gimbal axes, two gearmotors per axis, four split cells.
// Local frame is MuJoCo's: axis 1 = z, axis 2 = x, wheel = y. Units metres.
export function buildHeart(){
  const M=(c,r,m,o={})=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
  const steel=M(0xb9bcc0,.32,1),dark=M(0x55585f,.42,.8),tung=M(0xc9ccd2,.2,1),brass=M(0xb58a4a,.35,1),blk=M(0x17181b,.6,.1),cell=M(0x6d7f99,.55,.1),pcb=M(0x1f3a2c,.6,.1),mark=M(0xffb066,.6,0);
  const add=(p,g,m,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=true;p.add(o);return o;};
  const root=new T.Group(),outer=new T.Group(),inner=new T.Group(),wheel=new T.Group();root.add(outer);outer.add(inner);inner.add(wheel);
  const H=Math.PI/2;
  // shell: machined equator band, two seams, glass halves
  const glass=new T.MeshPhysicalMaterial({color:0xcfd8e6,roughness:.12,metalness:0,transparent:true,opacity:.13,depthWrite:false,side:T.DoubleSide});
  const sh=add(root,new T.SphereGeometry(.0424,48,32),glass);sh.castShadow=false;sh.renderOrder=3;
  add(root,new T.TorusGeometry(.0424,.0013,10,96),steel);
  for(const a of[0,2])add(root,new T.TorusGeometry(.0420,.0007,6,72),dark,0,0,0,H,a*Math.PI/4,0);
  for(let i=0;i<12;i++){const a=i/12*Math.PI*2;add(root,new T.CylinderGeometry(.0011,.0011,.0016,8),brass,.0436*Math.cos(a),.0436*Math.sin(a),0,0,0,a+H);}
  // gearmotor: 10 x 12 x 25 mm, gearbox half brass, motor can half steel
  const motor=(p,x,y,z,rx,ry,rz)=>{const g=new T.Group();g.position.set(x,y,z);g.rotation.set(rx,ry,rz);p.add(g);add(g,new T.BoxGeometry(.009,.0099,.0115),brass,.0062,0,0).rotation.y=H;const c=add(g,new T.CylinderGeometry(.0055,.0055,.0135,20),steel,-.0064,0,0,0,0,H);c.scale.x=.86;add(g,new T.CylinderGeometry(.0045,.0045,.0012,18),blk,-.0136,0,0,0,0,H);};
  for(const s of[1,-1]){motor(root,.003*s,0,.0345*s,0,s>0?0:Math.PI,0);add(root,new T.CylinderGeometry(.0052,.0052,.0018,24),brass,0,0,.0288*s,H);}
  // outer frame: ring in the xz plane, carries axis 2, cells and board
  add(outer,new T.TorusGeometry(.0325,.0013,10,96),dark,0,.0024,0,H);add(outer,new T.TorusGeometry(.0325,.0013,10,96),dark,0,-.0024,0,H);
  for(const s of[1,-1]){motor(outer,.0345*s,0,0,0,H,0);add(outer,new T.CylinderGeometry(.0045,.0045,.0016,24),brass,.0295*s,0,0,0,0,H);
    for(const a of[.62,-.62]){const c=new T.Group();c.rotation.set(a,0,0);outer.add(c);add(c,new T.BoxGeometry(.019,.0062,.0125),cell,0,.0352*s,0);add(c,new T.BoxGeometry(.0192,.0064,.0016),mark,0,.0352*s,.0045);}}
  add(outer,new T.BoxGeometry(.016,.0012,.010),pcb,0,.0372,0);add(outer,new T.BoxGeometry(.005,.0016,.005),blk,0,.0384,0);
  // inner frame: ring in the xy plane, carries the wheel axle
  add(inner,new T.TorusGeometry(.0278,.0011,10,96),steel,0,0,0);
  for(const s of[1,-1])add(inner,new T.CylinderGeometry(.0034,.0034,.0024,20),brass,0,.0268*s,0);
  // wheel: heavy rim, web with six holes, motor in the hub
  const L=[[.0165,-.0075],[.0246,-.0075],[.025,-.0068],[.025,.0068],[.0246,.0075],[.0165,.0075],[.0165,.0018]].map(p=>new T.Vector2(...p));L.push(new T.Vector2(.0165,-.0075));
  add(wheel,new T.LatheGeometry(L,96),tung);
  const s=new T.Shape();s.absarc(0,0,.0168,0,Math.PI*2);for(let i=0;i<6;i++){const a=i/6*Math.PI*2,h=new T.Path();h.absarc(.0128*Math.cos(a),.0128*Math.sin(a),.0026,0,Math.PI*2,true);s.holes.push(h);}
  const web=new T.ExtrudeGeometry(s,{depth:.003,bevelEnabled:false,curveSegments:32});web.translate(0,0,-.0015);web.rotateX(H);add(wheel,web,steel);
  add(wheel,new T.CylinderGeometry(.0092,.0092,.0105,32),dark);add(wheel,new T.CylinderGeometry(.0016,.0016,.052,14),steel);
  for(const q of[1,-1])add(wheel,new T.BoxGeometry(.0072,.0003,.0022),mark,.0208,.0076*q,0);
  return{root,set(g1,g2,spin){outer.rotation.z=g1;inner.rotation.x=g2;wheel.rotation.y=spin;},glass};
}
