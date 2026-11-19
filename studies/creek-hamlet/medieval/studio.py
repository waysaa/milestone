"""Blender studio, shared physical camera and compressed asset export."""
import base64
import json
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from riverfront import *

HERE=Path(__file__).resolve().parent
MODELS=HERE/'models';RENDERS=HERE/'renders';TEXTURES=HERE/'textures'
for directory in (MODELS,RENDERS,TEXTURES):directory.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=12;s.cycles.use_denoising=True;s.cycles.max_bounces=3
s.world=bpy.data.worlds.new('Pearl sky');s.world.use_nodes=True
sky=s.world.node_tree.nodes.get('Background');sky.inputs[0].default_value=(.81,.86,.91,1);sky.inputs[1].default_value=.62
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=92
s.render.resolution_percentage=100
s.render.threads_mode='FIXED';s.render.threads=7
def light(name,direction,power,size,col):
    lamp=bpy.data.lights.new(name,'SUN');lamp.energy=power;lamp.angle=size;lamp.color=col
    ob=bpy.data.objects.new(name,lamp);s.collection.objects.link(ob)
    ob.rotation_euler=(-Vector(direction)).to_track_quat('-Z','Y').to_euler()
light('Late morning sun',(-5,-6,9),3.0,.19,(1,.88,.71))
light('Cool reflected light',(4,6,5),.62,.30,(.74,.86,1))
cam=bpy.data.objects.new('Portfolio camera',bpy.data.cameras.new('Orthographic lens'));s.collection.objects.link(cam)
cam.data.type='ORTHO';s.camera=cam;cam.data.clip_end=600
bpy.ops.mesh.primitive_plane_add(size=400);floor=bpy.context.object;floor.name='Studio ground'
floorMat=bpy.data.materials.new('Warm paper');floorMat.diffuse_color=(*color('eee7d5'),1);floor.data.materials.append(floorMat)
w=Workshop(material_atlas())
def empty(name):
    o=bpy.data.objects.new(name,None);s.collection.objects.link(o);return o
def family(ob):return [ob,*ob.children_recursive]
def visible(ob,show):
    for child in family(ob):child.hide_render=not show
def select(obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0]
def export(obs,path):
    select(obs)
    bpy.ops.export_scene.gltf(filepath=str(path),use_selection=True,export_extras=True,export_animations=any(o.animation_data for o in obs) and len(obs)<80,
        export_animation_mode='ACTIVE_ACTIONS',export_nla_strips_merged_animation_name='Work cycle',
        export_image_format='JPEG',export_image_quality=88,export_draco_mesh_compression_enable=True,
        export_draco_position_quantization=14,export_draco_color_quantization=10,export_vertex_color='ACTIVE',export_all_vertex_colors=False)
def blender_to_three(v):return [round(v[0],4),round(v[2],4),round(-v[1],4)]
def photo(name,points,direction,width,height,margin=1.13,render=True):
    direction=Vector(direction).normalized();q=(-direction).to_track_quat('-Z','Y');u=q@Vector((1,0,0));v=q@Vector((0,1,0))
    p=list(points);mid=lambda vals:(max(vals)+min(vals))*.5
    h=[i.dot(u) for i in p];vertical=[i.dot(v) for i in p];depth=[i.dot(direction) for i in p]
    focus=u*mid(h)+v*mid(vertical)+direction*mid(depth)
    span=max(max(h)-min(h),(max(vertical)-min(vertical))*width/height)*margin
    cam.location=focus+direction*max(48,span*1.35);cam.rotation_euler=q.to_euler();cam.data.ortho_scale=span
    if render:
        s.render.resolution_x=width;s.render.resolution_y=height
        s.render.filepath=str(RENDERS/(name+'.jpg'));bpy.ops.render.render(write_still=True)
    return dict(target=blender_to_three(focus),dir=blender_to_three(direction),span=round(span,3),ratio=width/height)

def points(objects):
    bpy.context.view_layer.update()
    for obj in objects:
        for o in family(obj):
            if o.type=='MESH':
                for v in o.data.vertices:yield o.matrix_world@v.co

