"""Build the editable industrial scene and the compressed runtime model in Blender."""
import gzip
import sys
import tempfile
from pathlib import Path

import bpy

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


def worker():
    m=Mesh('YardWorker')
    for dx,dy in ((-.12,-.13),(.12,.12)):
        m.beam((dx,dy,.14),(dx*.75,0,.79),.15,'slate')
        m.box(dx,dy-.065,0,.19,.33,.16,'black')
    m.lathe(0,0,[(.7,.19),(.84,.255),(1.27,.235),(1.38,.16)],'teal',9)
    m.beam((-.205,0,1.28),(-.27,-.08,.88),.12,'teal')
    m.beam((.20,0,1.28),(.31,-.14,.99),.12,'teal')
    m.lathe(0,0,[(1.34,.08),(1.41,.15),(1.61,.15),(1.67,.1)],'skin',9)
    m.lathe(0,-.025,[(1.59,.17),(1.64,.195),(1.72,.13)],'black',10)
    m.finish()


bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
build_landscape()
build_works()
build_yard()
rolling_stock()
worker()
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
surveyed_roads(ROOT)
with tempfile.TemporaryDirectory() as folder:
    path=Path(folder)/'greywick.glb'
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_animations=False,
                               export_yup=True,export_cameras=False,export_lights=False,export_extras=True,
                               export_vertex_color='ACTIVE',export_all_vertex_colors=False)
    payload=gzip.compress(path.read_bytes(),compresslevel=8,mtime=0)
    (ROOT/'greywick.glb.gz').write_bytes(payload)
    write_catalog(ROOT)
    print(f'Greywick runtime GLB {len(payload):,} bytes compressed')
