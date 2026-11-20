"""Mesh primitives and baked GLB export for the sailing-era port. Coordinates are metres, Z up, north +Y."""
from pathlib import Path
import sys, random, gzip, tempfile
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import sin, cos, pi
ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / 'creek-hamlet/source/base'))
from build import section, parts, prep_mesh, face, box, loft, ring, beam, pot, tint

rng = random.Random(1927)
trim, glass = 'f2dec0','406363'

def tube(a,b,r,color,n=8):
    a,b=Vector(a),Vector(b)
    v=(b-a).normalized()
    u=v.cross(Vector((0,0,1)) if abs(v.z)<.9 else Vector((1,0,0))).normalized()
    w=v.cross(u)
    loft([[p+u*(r*cos(i*2*pi/n))+w*(r*sin(i*2*pi/n)) for i in range(n)] for p in (a,b)],color)

def round_stack(x,y,z,profile,c,n=18):
    loft([ring(x,y,z+h,r,n) for h,r in profile],c,.024)

def arch(x,y,z,w,h):
    r=w/2
    p=[(x-r,y,z),(x+r,y,z)]+[(x+r*cos(i*pi/14),y,z+h-r+r*sin(i*pi/14)) for i in range(15)]
    face(p,glass)
    for i in range(11):
        a,b=i*pi/11,(i+.97)*pi/11
        face([(x+rad*cos(k),y-.035,z+h-r+rad*sin(k)) for rad,k in [(r,a),(r+.12,a),(r+.12,b),(r,b)]],trim)
    for side in [-1,1]: box(x+side*(r+.06),y,z+(h-r)/2,.12,.13,h-r,trim)
    box(x,y-.045,z+h*.40,w,.06,.065,trim)
    box(x,y-.05,z+h*.47,.055,.06,h*.86,trim)

def barrel(x,y,z,r=.34):
    h=r*2.65
    round_stack(x,y,z,[(0,.81*r),(.12*h,.94*r),(.5*h,r),(.88*h,.94*r),(h,.81*r)],'ad7845',12)
    for f in (.20,.77):round_stack(x,y,z+h*f,[(0,r*.98),(.07,r*.99)],'59625c',12)

def person(x,y,z,coat):
    for d in [-.11,.11]:
        beam((x+d,y,z+.08),(x+d*.8,y,z+.67),.14,.15,'454e55')
        box(x+d,y-.06,z+.065,.16,.25,.13,'634533')
    loft([ring(x,y,z+h,r,9,.72) for h,r in [(.58,.22),(.91,.26),(1.10,.21)]],coat)
    round_stack(x,y,z+1.09,[(0,.105),(.08,.16),(.26,.157),(.32,.10)],'c49372',10)
    box(x,y-.14,z+1.285,.078,.073,.08,'ba8b67',.018)
    for side in (-1,1):
        box(x+side*.066,y-.146,z+1.31,.026,.019,.027,'624d42')
    box(x,y-.162,z+.80,.39,.035,.055,'75513c')
    face([(x-.13,y-.142,z+1.075),(x+.13,y-.142,z+1.075),(x+.035,y-.182,z+.96)],'ddd0a7')
    round_stack(x,y,z+1.35,[(0,.23),(.04,.23),(.06,.15),(.15,.13)],'bf995d',12)
    for d in [-1,1]:
        beam((x+d*.2,y,z+1.03),(x+d*.27,y-.04,z+.76),.115,.14,coat)
        tube((x+d*.27,y-.04,z+.76),(x+d*.29,y-.12,z+.64),.063,'bd8969')

def crown(x,y,z,rx,ry,rz,col):
    n=11
    rings=[]
    for h,r in [(-.96,.27),(-.56,.86),(.04,1),(.64,.78),(.99,.21)]:
        rings.append([(x+rx*r*rng.uniform(.89,1.11)*cos(i*2*pi/n+h*.3),y+ry*r*rng.uniform(.89,1.11)*sin(i*2*pi/n+h*.3),z+rz*(h+rng.uniform(-.06,.06))) for i in range(n)])
    loft(rings,col,.078)

def tree(x,y,z,size,slender=False):
    h=size
    tube((x,y,z),(x+.12,y,z+h*.70),h*.052,'75654c')
    if slender:
        for f,r in [(.45,.15),(.63,.145),(.80,.11),(.91,.056)]:
            crown(x,y,z+h*f,h*r,h*r,h*.20,'547349')
    else:
        for i in range(11):
            a=i*2.4; off=h*(.21 if i else 0)
            xx=x+off*cos(a); yy=y+off*sin(a); zz=z+h*(.86 if i==0 else .65+.09*sin(a))
            tube((x,y,z+h*.36),(xx,yy,zz),h*.026,'756849')
            crown(xx,yy,zz,h*.20,h*.19,h*.15,rng.choice(['729244','869f49','819839','6c8b43']))
            for k in range(3):
                phi=a+k*2.1
                crown(xx+h*.13*cos(phi),yy+h*.13*sin(phi),zz+h*.07,h*.13,h*.12,h*.10,rng.choice(['8da647','889f42','799444']))


def bake_and_export(objects,output,compress_mesh=False):
    # Bake local corner occlusion and a shared fine grain UV texture into the GLB.
    material=objects[0].data.materials[0]
    material.use_backface_culling=False
    nodes=material.node_tree.nodes
    links=material.node_tree.links
    n=128
    y,x=np.mgrid[0:n,0:n]
    grain=np.random.default_rng(62).uniform(.92,.998,(n,n))+.011*np.sin(y*.65+np.sin(x*.1))
    pixels=np.ones((n,n,4),dtype='f');pixels[:,:,:3]=grain[:,:,None]
    image=bpy.data.images.new('Lime, flax and timber grain',width=n,height=n)
    image.pixels.foreach_set(pixels.ravel());image.pack()
    tex=nodes.new('ShaderNodeTexImage');tex.image=image
    mix=nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
    links.new(tex.outputs['Color'],mix.inputs[1])
    links.new(next(k for k in nodes if k.type=='VERTEX_COLOR').outputs[0],mix.inputs[2])
    links.new(mix.outputs[0],nodes.get('Principled BSDF').inputs['Base Color'])
    for obj in objects:
        mesh=obj.data; uv=mesh.uv_layers.new(name='Surface')
        attr=mesh.color_attributes.active_color
        bvh=BVHTree.FromPolygons([v.co for v in mesh.vertices],[p.vertices[:] for p in mesh.polygons])
        for p in mesh.polygons:
            normal=p.normal;origin=p.center+normal*.028
            shade=1.
            for ray in [(-.48,-.67,.57),(.57,-.15,.81),(.11,.83,.55)]:
                if normal.dot(Vector(ray))>0:
                    hit=bvh.ray_cast(origin,ray,1.5)[3]
                    if hit is not None:shade-=.13*(1-hit/1.5)
            axes=(0,1) if abs(normal.z)>.62 else ((0,2) if abs(normal.y)>abs(normal.x) else (1,2))
            for li in p.loop_indices:
                v=mesh.vertices[mesh.loops[li].vertex_index].co
                uv.data[li].uv=(v[axes[0]]*.37,v[axes[1]]*.37)
                c=attr.data[li].color
                attr.data[li].color=(c[0]*shade,c[1]*shade,c[2]*shade,1)
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/'harbor.glb'
        bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_attributes=True,export_draco_mesh_compression_enable=compress_mesh,export_draco_position_quantization=15)
        output.write_bytes(gzip.compress(path.read_bytes(),compresslevel=9,mtime=0))
