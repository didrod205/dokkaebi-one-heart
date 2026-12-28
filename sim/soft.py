"""Tiny painter's renderer (no GL here). Draws the display mesh (visual.glb, vertex-shaded) or a primitive."""
import numpy as np,trimesh,mujoco
from PIL import Image,ImageDraw
from heart import *
C={'broom':(214,170,96),'pestle':(176,122,74),'sieve':(222,190,140),'basket':(205,180,120),'cauldron':(110,112,120),'jar':(166,98,66)}
_c={}
def mesh(name,shape,scale):
    scv=np.array(CFG[name]['s'] if scale is None else [scale]*3)
    k=(name,shape,scale)
    if k in _c:return _c[k]
    if shape=='mesh':
        V=[];F=[];o=0
        for p in sorted(glob.glob(f'{A}/{name}/collision_*.obj')):
            t=trimesh.load(p,force='mesh'); V.append(t.vertices);F.append(t.faces+o);o+=len(t.vertices)
        V=np.concatenate(V)*scv;F=np.concatenate(F)
    else:
        m=mujoco.MjModel.from_xml_string(build(name,shape,scale=scale)); g=1; R=np.zeros(9); mujoco.mju_quat2Mat(R,m.geom_quat[g]); s=m.geom_size[g]
        t=trimesh.creation.box(extents=2*s) if shape=='box' else trimesh.creation.cylinder(radius=s[0],height=2*s[1],sections=24)
        V=t.vertices@R.reshape(3,3).T+m.geom_pos[g];F=t.faces
    _c[k]=(V,F);return _c[k]
def draw(name,poses,look,az,shape='mesh',scale=None,w=300,h=230,dist=1.25,fov=.62,el=.28,marks=(),lamp=None,txt=None):
    S=2;im=Image.new('RGB',(w*S,h*S),(26,28,36));D=ImageDraw.Draw(im); ca,sa=np.cos(az),np.sin(az)
    fw=np.array([ca*np.cos(el),sa*np.cos(el),-np.sin(el)]);rt=np.array([sa,-ca,0]);up=np.cross(rt,fw); eye=np.array(look)-fw*dist; fl=h*S/2/np.tan(fov/2)
    def pr(X): X=X-eye; z=X@fw; return np.stack([w*S/2+fl*(X@rt)/z,h*S/2-fl*(X@up)/z],-1),z
    gx=np.round(look[0]/.1)*.1;gy=np.round(look[1]/.1)*.1
    for i in range(-14,15):
        for a,b in(((gx+i*.1,gy-1.4,0),(gx+i*.1,gy+1.4,0)),((gx-1.4,gy+i*.1,0),(gx+1.4,gy+i*.1,0))):
            q,z=pr(np.array([a,b],float))
            if z.min()>.05: 
                k=int(round((a[0] if a[0]==b[0] else a[1])*10)); D.line([tuple(q[0]),tuple(q[1])],fill=(92,96,112) if k%5==0 else (48,52,64),width=2)
    V0,F=mesh(name,shape,scale); L=np.array([.35,-.3,.88]);L/=np.linalg.norm(L)
    for q7 in poses:
        R=np.zeros(9);mujoco.mju_quat2Mat(R,q7[3:7]);V=V0@R.reshape(3,3).T+q7[:3]
        sh=V.copy();sh[:,:2]-=V[:,2:3]*L[:2]/L[2]*.6;sh[:,2]=.001;q,_=pr(sh)
        for t in F:D.polygon([tuple(q[i]) for i in t],fill=(14,15,20))
        q,z=pr(V);n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-12
        vis=(n*(V[F].mean(1)-eye)).sum(1)<0; sd=np.clip(n@L,0,1)*.75+.25; c=np.array(C[name]);o=np.argsort(-z[F].mean(1))
        for i in o:
            if vis[i]:D.polygon([tuple(q[j]) for j in F[i]],fill=tuple((c*sd[i]).astype(int)))
    if txt:D.text((8*S,5*S),txt,fill=(240,225,160),font_size=13*S)
    return np.array(im.resize((w,h),Image.LANCZOS))
