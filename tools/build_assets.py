import trimesh,numpy as np,json,os,coacd,glob,sys
from scipy.spatial import cKDTree
coacd.set_log_level('error')
# size: (기준축, 미터). kind: hollow=메시 자체가 벽, shell=겉면x벽두께, solid=속이 찬 물건
O={
 'jar':dict(ko='깨진 옹기 항아리',en='broken jar',ax='z',L=.22,kind='hollow',rho=2150,mat='fired earthenware'),
 'broom':dict(ko='수수 빗자루',en='broom',ax='z',L=.42,kind='solid',rho=50,mat='tied sorghum bristles, bulk'),
 'pestle':dict(ko='나무 절굿공이',en='pestle',ax='x',L=.70,kind='solid',rho=700,mat='oak'),
 'sieve':dict(ko='체',en='sieve',ax='x',L=.36,kind='hollow',rho=230,mat='bent wood hoop and mesh, bulk density chosen so mass is near the documented 0.5 kg'),
 'basket':dict(ko='키',en='winnowing basket',ax='y',L=.50,kind='hollow',rho=300,mat='woven willow, bulk (willow 500 x 0.6 fill)'),
 'cauldron':dict(ko='무쇠솥',en='cauldron',ax='x',L=.20,kind='shell',t=.0035,rho=7200,mat='grey cast iron, 3.5 mm wall'),
 'clog':dict(ko='나막신(예비)',en='wooden clog (spare)',ax='x',L=.27,kind='solid',rho=510,mat='pine'),
}
def shell_mass(m,t,rho):
    a=m.area_faces; c=m.triangles_center; w=a*t*rho; M=w.sum(); com=(c*w[:,None]).sum(0)/M; r=c-com
    I=np.einsum('i,ijk->jk',w,np.einsum('ij,ij->i',r,r)[:,None,None]*np.eye(3)-np.einsum('ij,ik->ijk',r,r)); return M,com,I
def inside(m,P):
    return np.concatenate([m.contains(q) for q in np.array_split(P,max(1,len(P)//500))])
def slot(m,kind,n=12000):
    """심장이 들어갈 가장 큰 구: 속찬 것과 껍질은 메시 안쪽, 빈 그릇은 볼록껍질 안쪽이면서 벽 바깥"""
    rng=np.random.default_rng(0); P=rng.uniform(m.bounds[0],m.bounds[1],(n,3)); S,_=trimesh.sample.sample_surface(m,100000,seed=0); T=cKDTree(S); H=m.convex_hull
    hd=lambda Q:-((Q@H.face_normals.T)-np.einsum('ij,ij->i',H.face_normals,H.triangles[:,0])).max(1)
    if kind=='hollow': P=P[hd(P)>0]; P=P[~inside(m,P)]; f=lambda Q:np.minimum(T.query(Q)[0],hd(Q))
    else: P=P[inside(m,P)]; f=lambda Q:T.query(Q)[0]
    d=f(P); p=P[d.argmax()]; r=d.max()
    for sc in (.01,.004,.0015):
        for _ in range(4):
            Q=p+rng.normal(0,sc,(1500,3)); e=f(Q); j=e.argmax()
            if e[j]>r: p,r=Q[j],e[j]
    return p,r
sel=sys.argv[1:] or list(O)
for k in sel:
    o=O[k]; raw=trimesh.load(f'raw/meshy6lite/{k}.glb',force='mesh',process=False); m=trimesh.Trimesh(raw.vertices,raw.faces); m.merge_vertices(merge_tex=True,merge_norm=True)
    V=m.vertices; m.vertices=np.c_[V[:,0],-V[:,2],V[:,1]]
    if k=='broom': m=max(m.split(),key=lambda x:x.area)
    s=o['L']/m.extents['xyz'.index(o['ax'])]; m.apply_scale(s); assert m.is_watertight
    if o['kind']=='shell': M,com,I=shell_mass(m,o['t'],o['rho'])
    else: m.density=o['rho']; M,com,I=m.mass,m.center_mass,m.moment_inertia
    lo=m.simplify_quadric_decimation(face_count=8000); p,r=slot(lo,o['kind']); m.apply_translation(-com); p=p-com
    os.makedirs(f'assets/{k}',exist_ok=True)
    for f in glob.glob(f'assets/{k}/collision_*.obj'): os.remove(f)
    lo=m.simplify_quadric_decimation(face_count=8000)
    parts=coacd.run_coacd(coacd.Mesh(lo.vertices,lo.faces),threshold=.04,max_convex_hull=16,preprocess_resolution=50,seed=0)
    hs=[]
    for i,(v,f) in enumerate(parts):
        h=trimesh.Trimesh(v,f).convex_hull
        if len(h.vertices)>64: h=trimesh.Trimesh(h.vertices,h.faces).simplify_quadric_decimation(face_count=120).convex_hull
        h.export(f'assets/{k}/collision_{i:02d}.obj'); hs.append(h)
    # 근사 오차: 원본 겉면 표본에서 조각 합집합 겉면까지 거리
    S,_=trimesh.sample.sample_surface(lo,1500,seed=1); D=np.min([trimesh.proximity.closest_point(h,S)[1] for h in hs],0)
    w=np.linalg.eigvalsh(I)
    meta=dict(name=k,name_ko=o['ko'],name_en=o['en'],units='m, kg',frame='Z up, origin = centre of mass of the empty object (heart not included)',visual_frame='visual.glb is glTF Y up: (x,y,z)_mujoco = (x,-z,y)_glb, same origin',
      raw_scale=s,raw_com_offset=(-com).tolist(),extents=m.extents.round(4).tolist(),bounds=m.bounds.round(4).tolist(),mass=round(float(M),4),inertia=np.round(I,7).tolist(),
      material=o['mat'],density=o['rho'],mass_model=o['kind'],wall_thickness=o.get('t') or (round(2*m.volume/m.area,4) if o['kind']=='hollow' else None),mesh_volume=m.volume,mesh_area=m.area,
      heart_slot=dict(center=p.round(4).tolist(),max_sphere_diameter=round(2*float(r),4),note='largest free sphere found by sampling; pocket mass NOT removed for solid objects'),
      collision=dict(parts=len(hs),surface_error_mean_mm=round(1000*D.mean(),2),surface_error_p95_mm=round(1000*np.percentile(D,95),2),method='CoACD on 8k-face mesh'))
    json.dump(meta,open(f'assets/{k}/meta.json','w'),ensure_ascii=False,indent=1)
    print(k,'ext',meta['extents'],'kg',meta['mass'],'slotD',meta['heart_slot'],'n',len(hs),'err',meta['collision']['surface_error_mean_mm'],meta['collision']['surface_error_p95_mm'],'I',w.round(5),flush=True)
