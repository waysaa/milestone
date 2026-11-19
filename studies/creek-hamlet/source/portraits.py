from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from elements import art,bpy,ROOT,Vector,ELEMENTS
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
s.world=bpy.data.worlds.new('Studio skylight');s.world.use_nodes=True
s.world.node_tree.nodes['Background'].inputs[0].default_value=(.83,.90,1,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.53
bpy.ops.mesh.primitive_plane_add(size=200);floor=bpy.context.object
m=bpy.data.materials.new('Linen ground');m.use_nodes=True;n=m.node_tree.nodes.get('Principled BSDF');n.inputs['Base Color'].default_value=(*art.rgb('e9d9bf'),1);floor.data.materials.append(m)
art.area('West studio',(-4,-5,7),475,3.7,(1,.94,.84));art.area('Warm edge',(3,4,6),395,3.5,(1,.88,.75));art.area('Fill',(4,-2,4),175,4.5,(.86,.91,1))
data=bpy.data.cameras.new('Plate');data.type='ORTHO';cam=bpy.data.objects.new('Plate',data);s.collection.objects.link(cam);s.camera=cam
s.render.engine='CYCLES';s.cycles.samples=12;s.cycles.use_denoising=True;s.cycles.max_bounces=4;s.view_settings.view_transform='Khronos PBR Neutral';s.render.resolution_x=560;s.render.resolution_y=560;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=92
dest=ROOT/'renders'/'elements';dest.mkdir(exist_ok=True)
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
for k in ([int(i) for i in args] or range(1,201)):
    base={1:'shelter',2:'villager',10:'pottery',17:'granary',49:'dog'}
    file=ROOT/'models'/(base[k]+'.glb') if k in base else next((ROOT/'models').glob(f'{k:03d}-*.glb'))
    bpy.ops.import_scene.gltf(filepath=str(file));obs=list(bpy.context.selected_objects);pts=[o.matrix_world@v.co for o in obs if o.type=='MESH' for v in o.data.vertices]
    direction=(-4.4,-8,3.8)
    if k==2 or 43<=k<=52 or 82<=k<=85:direction=(-6.5,-7,2.85)
    if k in (92,95,96,61,3,35,4,26,28,32,34,40,63,67,77):direction=(5,-7,5.1)
    if k in (19,9):direction=(3.3,-8,3.1)
    floor.location.z=min(v.z for v in pts)-.002
    art.camera_fit(cam,pts,direction,margin=1.16)
    s.render.filepath=str(dest/f'{k:03d}.jpg');bpy.ops.render.render(write_still=True)
    for o in obs:bpy.data.objects.remove(o,do_unlink=True)
