"""Two industrial tank engines fitted to Greywick's animated six-coupled chassis."""
import gzip
import math
import sys
import tempfile
from pathlib import Path

import bpy

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
sys.dont_write_bytecode=True
from meshkit import Mesh


def engine_frame(m,paint):
    m.box(0,0,1.04,7.35,2.01,.35,'black')
    for s in (-1,1):
        m.box(.03,s*1.03,1.40,7.52,.41,.13,'iron')
        m.box(s*3.77,0,.83,.18,2.53,.45,'red')
        for y in (-.75,.75):
            m.tube((s*3.8,y,1.01),(s*4.05,y,1.01),.18,'black')
        m.tube((2.16,s*.99,.76),(2.94,s*.99,.76),.30,'iron')
        for x in (-3.3,-1.53):m.box(x,s*.95,1.8,.18,.17,1.88,paint)
        m.box(-2.45,s*.96,1.53,1.9,.13,.65,paint)
        m.box(-2.45,s*1.09,1.81,.72,.10,.18,'brass')
        m.beam((-3.33,s*.97,3.64),(-1.51,s*.97,3.64),.16,paint)
        m.box(-2.55,s*1.18,1.11,1.1,.56,.12,'black')
    m.box(-2.43,0,1.55,1.94,1.91,.59,paint)
    # Roof cross-section is cambered and overhangs the cab opening.
    for j in range(8):
        t=(j+.5)/8
        m.box(-2.45,(t-.5)*2.48,3.72+.17*math.sin(t*math.pi),2.42,.33,.15,'black')
    m.box(-3.36,0,2.10,.16,2.05,.60,paint)
    m.tube((3.56,0,2.52),(3.82,0,2.52),.14,'brass')
    m.tube((3.82,0,2.52),(3.85,0,2.52),.115,'lit')


def saddle_tank():
    m=Mesh('SaddleTank')
    engine_frame(m,'bottle')
    m.tube((-1.48,0,2.15),(2.91,0,2.15),.72,'black',n=24)
    # U-shaped water tank over the boiler; the straight skirts stop above the wheels.
    cross=[(-1.02,1.58),(-1.02,2.42)]
    cross.extend((1.02*math.cos(math.pi-j*math.pi/16),2.42+.68*math.sin(j*math.pi/16)) for j in range(1,17))
    cross.append((1.02,1.58))
    count=len(cross)
    points=[(x,y,z) for x in (-1.51,2.2) for y,z in cross]
    faces=[tuple(range(count)),tuple(reversed(range(count,count*2)))]
    faces.extend((i,(i+1)%count,(i+1)%count+count,i+count) for i in range(count))
    m.solid(points,faces,'bottle')
    for s in (-1,1):
        m.box(.33,s*1.024,1.74,3.67,.038,.10,'ochre')
        m.box(-.55,s*1.036,2.17,.82,.044,.36,'brass')
        m.tube((-1.28,s*1.10,2.49),(2.91,s*1.10,2.49),.043,'steel')
    m.lathe(2.65,0,[(2.79,.29),(3.22,.23),(3.87,.29),(3.95,.38),(4.07,.38)],'black',24)
    m.lathe(.56,0,[(3.04,.39),(3.35,.35),(3.53,.29),(3.61,.13)],'brass',20)
    m.tube((2.88,0,2.15),(3.30,0,2.15),.73,'iron',n=24)
    m.tube((3.30,0,2.15),(3.36,0,2.15),.62,'black',n=24)
    for y in (-.48,.48):m.box(-3.53,y,1.53,.45,.82,1.41,'bottle')
    m.finish()


def accumulator():
    m=Mesh('Fireless')
    engine_frame(m,'wine')
    # A sealed steam accumulator with dished ends replaces firebox, dome and chimney.
    axis=[(-1.61,.38),(-1.45,.74),(-1.16,.97),(-.90,1.03),(2.21,1.03),(2.53,.98),(2.81,.82),(3.04,.52),(3.13,.20)]
    for (x,r),(xx,rr) in zip(axis,axis[1:]):
        m.tube((x,0,2.35),(xx,0,2.35),r,'motor_ochre',rr,n=32)
    for x in (-1.03,.12,1.36,2.30):
        r=1.047 if x<2.3 else 1.023
        m.tube((x,0,2.35),(x+.10,0,2.35),r,'iron',n=32)
    for s in (-1,1):
        m.box(-2.44,s*.99,2.91,1.90,.10,.68,'wine')
        m.box(-2.44,s*1.04,3.05,1.36,.10,.34,'glass')
        m.tube((-1.1,s*1.08,2.25),(2.63,s*1.08,2.25),.06,'brass')
    m.lathe(.39,0,[(3.34,.21),(3.69,.20),(3.74,.24)],'iron')
    m.tube((.39,0,3.62),(.39,.5,3.62),.095,'brass')
    m.lathe(2.53,0,[(3.28,.12),(3.58,.13),(3.69,.21)],'brass')
    m.finish()


def export_engines(folder):
    # Export only these new templates, including their baked vertex AO and materials.
    saddle_tank()
    accumulator()
    bpy.ops.object.select_all(action='DESELECT')
    for key in ('SaddleTank','Fireless'):bpy.data.objects[key].select_set(True)
    with tempfile.TemporaryDirectory() as scratch:
        path=Path(scratch)/'plant-engines.glb'
        bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,
            export_animations=False,export_yup=True,export_image_format='NONE',export_vertex_color='ACTIVE')
        (folder/'plant-engines.glb.gz').write_bytes(gzip.compress(path.read_bytes(),mtime=0))
    for key in ('SaddleTank','Fireless'):bpy.data.objects.remove(bpy.data.objects[key],do_unlink=True)


if __name__=='__main__':
    export_engines(ROOT)
