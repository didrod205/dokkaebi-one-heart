import bpy,json,os,sys,math
from mathutils import Vector
N=['broom','pestle','sieve','basket','cauldron','jar']
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def tex1024():
    for im in bpy.data.images:
        if im.size[0]>1024: im.scale(1024,1024)
for k in N:
    reset(); meta=json.load(open(f'assets/{k}/meta.json'))
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(f'raw/meshy6lite/{k}.glb'))
    ms=[o for o in bpy.context.scene.objects if o.type=='MESH']
    for o in bpy.context.scene.objects: o.select_set(o.type=='MESH')
    bpy.context.view_layer.objects.active=ms[0]
    if len(ms)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
    s=meta['raw_scale']; off=Vector(meta['raw_com_offset'])
    for v in o.data.vertices: v.co=v.co*s+off
    if k=='cauldron':
        a=o.modifiers.new('s','SMOOTH'); a.factor=.5; a.iterations=25; bpy.ops.object.modifier_apply(modifier='s')
    tgt={'broom':26000,'basket':20000}.get(k,14000); n=len(o.data.polygons)
    d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1,tgt/n); bpy.ops.object.modifier_apply(modifier='d'); bpy.ops.object.shade_smooth()
    o.name=k; tex1024()
    for x in list(bpy.context.scene.objects):
        if x!=o: bpy.data.objects.remove(x)
    out=os.path.abspath(f'assets/{k}/visual.glb'); q=80
    while True:
        bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_image_format='JPEG',export_image_quality=q,export_yup=True)
        if os.path.getsize(out)<1500000 or q<50: break
        q-=8
    bb=[[min(v.co[i] for v in o.data.vertices),max(v.co[i] for v in o.data.vertices)] for i in range(3)]
    print('VIS',k,len(o.data.polygons),os.path.getsize(out),'q',q,[[round(c,3) for c in b] for b in bb],meta['bounds'])
# 콘택트 시트: 같은 조명, 같은 배율
reset(); sc=bpy.context.scene
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.62,.64,.67,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
def area(loc,e,sz):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=sz; o=bpy.data.objects.new('l',l); o.location=loc; o.rotation_euler=(Vector((0,0,.1))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
area((-1.6,-1.8,2.2),70,1.2); area((2.2,-.6,1.2),18,1.5)
bpy.ops.mesh.primitive_plane_add(size=20); g=bpy.context.object; mt=bpy.data.materials.new('g'); mt.use_nodes=True; mt.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.45,.44,.42,1); mt.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.95; g.data.materials.append(mt)
for i,k in enumerate(N):
    before=set(sc.objects); bpy.ops.import_scene.gltf(filepath=os.path.abspath(f'assets/{k}/visual.glb'))
    meta=json.load(open(f'assets/{k}/meta.json'))
    for o in set(sc.objects)-before:
        if o.parent is None:
            o.rotation_mode='XYZ'; o.rotation_euler=(0,0,{'pestle':.5,'basket':.35}.get(k,.3)); o.location=((i%3-1)*.66,.38-(i//3)*.72,-meta['bounds'][0][2])
c=bpy.data.cameras.new('c'); c.lens=60; co=bpy.data.objects.new('c',c); co.location=(0,-3.2,2.2); co.rotation_euler=(Vector((0,-.02,.08))-co.location).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(co); sc.camera=co
sc.render.engine='CYCLES'; sc.cycles.samples=64; sc.cycles.use_denoising=True; sc.render.resolution_x=1600; sc.render.resolution_y=1000; sc.view_settings.view_transform='AgX'
sc.render.image_settings.file_format='JPEG'; sc.render.filepath=os.path.abspath('evidence/contact_sheet.jpg'); bpy.ops.render.render(write_still=True)
