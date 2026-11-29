"""Build the editable industrial scene and the compressed runtime model in Blender."""
import gzip
import json
import sys
import subprocess
import tempfile
from pathlib import Path

import bpy
from mathutils import Vector

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
sys.dont_write_bytecode=True
from landscape import build_landscape
from railway import build_yard, rolling_stock
from works import build_works
from meshkit import Mesh
from wards import structures
from motors import vehicles
from machinery import machines
from borough_ways import roadways
from collection import write_catalog
from street_goods import street_goods
from freight import freight
from inhabitants import residents
from infrastructure import additions
from outer_wards import districts
from region_plan import surveyed_roads
from valley import installations
from expansion import build_extension
from factory_landmarks import factory_templates
from plant_engines import export_engines
from process_models import export as export_process_works


export_process_works()
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
export_engines(ROOT)
build_landscape()
build_works()
build_yard()
rolling_stock()
structures()
vehicles()
machines()
roadways()
street_goods()
freight()
residents()
additions()
districts()
installations()
build_extension()
factory_templates()
surveyed_roads(ROOT)
# Local horizontal extents include satellite meshes and animation pivots.
bpy.context.view_layer.update()
footprints={}
for obj in bpy.context.scene.objects:
    if not obj.name.startswith('IW_') or obj.parent:continue
    corners=[part.matrix_world @ Vector(corner) for part in [obj,*obj.children_recursive]
             if part.type=='MESH' for corner in part.bound_box]
    footprints[obj.name[3:]]=[round(f(p[axis] for p in corners),3) for f,axis in [(min,0),(min,1),(max,0),(max,1)]]
(ROOT/'footprints.json').write_text(json.dumps(footprints,sort_keys=True,separators=(',',':'))+'\n')
with tempfile.TemporaryDirectory() as folder:
    path=Path(folder)/'greywick.glb'
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_animations=False,
                               export_yup=True,export_cameras=False,export_lights=False,export_extras=True,
                               export_vertex_color='ACTIVE',export_all_vertex_colors=False)
    payload=gzip.compress(path.read_bytes(),compresslevel=8,mtime=0)
    (ROOT/'greywick.glb.gz').write_bytes(payload)
    subprocess.run(['node', str(ROOT/'measure-rail-buildings.mjs')], check=True)
    write_catalog(ROOT)
    print(f'Greywick runtime GLB {len(payload):,} bytes compressed')
