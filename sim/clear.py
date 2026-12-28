"""free-sphere clearance of heart positions against the display mesh surface"""
import trimesh,sys; from heart import *
from scipy.spatial import cKDTree
_t={}
def clearance(name,pos,scale=1.0):
    if name not in _t:
        t=trimesh.load(f'{A}/{name}/visual.glb',force='mesh'); s,_=trimesh.sample.sample_surface(t,300000,seed=1); s=np.stack([s[:,0],-s[:,2],s[:,1]],1)*np.array(CFG[name]['s']); _t[name]=cKDTree(s)
    return 2*scale*_t[name].query(np.array(pos))[0]
def report():
    from scipy.spatial import ConvexHull
    o={}
    for n in CFG:
        m=json.load(open(f'{A}/{n}/meta.json')); S=np.array(CFG[n]['s']); p=np.array(CFG[n]['hp'] or m['heart_slot']['center'])*S
        cl=clearance(n,p); H=ConvexHull(_t[n].data[::40]); depth=float((-(H.equations[:,:3]@p+H.equations[:,3])).min())
        o[n]=dict(heart_pos=p.round(4).tolist(),free_sphere_mm=round(cl*1000,1),fits_85mm=bool(cl>=.085),depth_below_convex_hull_mm=round(depth*1000,1),fully_inside_hull=bool(depth>=.0425))
    return o
if __name__=='__main__':
    r=report(); json.dump(r,open('../results/heart_fit.json','w'),indent=1)
    for k,v in r.items(): print(k,v)
