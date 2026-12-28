// Heart controller. Same math as sim/env.py. Inputs come only from the heart's IMU, two gimbal encoders, wheel tachometer, and the light bearing.
const T=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], clip=(x,l,h)=>Math.min(h,Math.max(l,x));
export const quat2mat=([w,x,y,z])=>[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)];
export class Heart{
  constructor(policy,heart){this.p=policy;this.g=heart.spec.gimbal.cmd_max;this.spin=heart.wheel_rad_s;this.prev=[0,0,0];}
  com(q){const R=quat2mat(q.slice(3,7)),c=T(R,this.p.com);return[q[0]+c[0],q[1]+c[1],q[2]+c[2]];}
  // qpos: 7 free joint + g1,g2,spin. qvel: 3 lin + 3 body-frame ang + g1,g2,spin. bearing: world angle to the light (rad)
  step(q,v,bearing){
    const R=quat2mat(q.slice(3,7)),c=Math.cos(bearing),s=Math.sin(bearing);
    const B=[0,1,2].map(j=>c*R[j]+s*R[3+j]).concat([0,1,2].map(j=>-s*R[j]+c*R[3+j]),[R[6],R[7],R[8]]);
    const w=T(B,[v[3],v[4],v[5]]),c1=Math.cos(q[7]),s1=Math.sin(q[7]),c2=Math.cos(q[8]),s2=Math.sin(q[8]);
    const a1=[0,0,1],a2=[c1,s1,0],n=[-s1*c2,c1*c2,s2],d1=T(B,cross(a1,n)),d2=T(B,cross(a2,n));
    const o=[B[0],B[3],B[6],B[2],B[5],B[8],w[0]*.2,w[1]*.2,w[2]*.2,...T(B,n),...T(B,a2),v[6]/20,v[7]/20,v[8]/this.spin,...this.prev],P=this.p;
    let x=o.map((e,i)=>clip((e-P.obs_mean[i])/P.obs_std[i],-6,6));
    for(let l=0;l<3;l++)x=P.W[l].map((r,i)=>{let t=P.b[l][i];for(let k=0;k<r.length;k++)t+=r[k]*x[k];return l<2?Math.tanh(t):clip(t,-1,1)});
    this.prev=x;const g=this.g;return[clip(-g*dot(d1,x),-g,g),clip(-g*dot(d2,x),-g,g),this.spin];
  }
}
