"""Convert the restored Blender catalogue to the village palette and local mesh space."""
from pathlib import Path
import json, sys, shutil
import bpy
from mathutils import Matrix, Vector
root=Path(__file__).resolve().parents[1]
design,archive,animals=map(Path,sys.argv[sys.argv.index('--')+1:])
items=json.loads((design/'manifest.json').read_text())['items']
old=set([1,2,10,17,49,3,8,9,12,15,18,19,20,35,43,45,61,82,92,95,96,143,144,164,169,4,5,7,14,26,28,31,32,34,40,41,54,58,63,65,67,70,73,75,77,89,90,99,102,159])
rigs={}
for e in items:
    n=e['number']
    if n in old or n in (123,126,130,132):continue
    stem=f"{n:03d}-{e['kind']}"
    source=animals if e['category']=='animals' else archive
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source/(e['kind']+'.glb')))
    objects=[o for o in bpy.context.scene.objects if o.type=='MESH']
    native=next(source.glob(f'{n:03d}-*.blend'))
    shutil.copyfile(native,root/'models'/(stem+'.blend'))
    material=objects[0].data.materials[0]
    bones=[]
    for ob in objects:
        matrix=ob.matrix_world.copy()
        if e['category']=='animals':
            p=matrix.translation;bones.append(dict(name=ob.name,pivot=[p.x,p.z,-p.y]))
            attr=ob.data.attributes.new('_PART','FLOAT','POINT')
            attr.data.foreach_set('value',[len(bones)-1]*len(attr.data))
        ob.parent=None;ob.matrix_world=Matrix.Identity(4);ob.data.transform(matrix)
        ob.data.materials.clear();ob.data.materials.append(material)
        ob.data.color_attributes.active_color.name='Palette'
    if bones:rigs[str(n)]=bones
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objects:ob.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    if len(objects)>1:bpy.ops.object.join()
    ob=bpy.context.view_layer.objects.active;ob.name=stem;ob.data.name=stem
    paint=bpy.data.materials.new('Village palette');paint.use_nodes=True
    nodes=paint.node_tree.nodes;shader=nodes.get('Principled BSDF')
    vertex=nodes.new('ShaderNodeVertexColor');vertex.layer_name='Palette'
    paint.node_tree.links.new(vertex.outputs['Color'],shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value=.90
    ob.data.materials.clear();ob.data.materials.append(paint)
    bpy.ops.export_scene.gltf(filepath=str(root/'models'/(stem+'.glb')),use_selection=True,export_texcoords=False,export_attributes=True)
(root/'source'/'wildlife-rigs.json').write_text(json.dumps(rigs,ensure_ascii=False,indent=2)+'\n')
