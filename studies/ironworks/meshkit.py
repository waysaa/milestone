"""Batched Blender meshes with metre-scaled UVs and tileable industrial surfaces."""
import math
import struct
import sys
import tempfile
import zlib
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'era-growth'))
from coplanar_faces import partition_surfaces


# Artist colours in sRGB, surface type, texture period in metres, metalness.
SURFACES = {
    'brick': ('965c48', 'brick', 2.1, 0), 'kiln': ('775246', 'brick', 1.9, 0),
    'cream': ('c9af88', 'brick', 2.2, 0), 'stone': ('8c8b78', 'block', 4, 0),
    'soot': ('414344', 'block', 3.5, 0), 'slate': ('485765', 'tile', 2, .22),
    'roof': ('647478', 'seam', 3, .33), 'zinc': ('8b9b9c', 'seam', 2.2, .42),
    'iron': ('404f52', 'plate', 2.3, .48), 'oxide': ('995e43', 'plate', 2.5, .45),
    'teal': ('587b78', 'plate', 2.5, .42), 'steel': ('a4adb0', 'metal', 1.8, .62),
    'black': ('333638', 'metal', 2.4, .38), 'coal': ('373a3e', 'grit', 2.8, .12),
    'ballast': ('706d65', 'grit', 3.7, 0), 'earth': ('85745b', 'soil', 8, 0),
    'grass': ('838762', 'soil', 8, 0), 'scrub': ('656f59', 'soil', 6, 0),
    'leaf': ('5a6754', 'soil', 4, 0), 'pave': ('928778', 'block', 3, 0),
    'wood': ('846548', 'plank', 2, 0), 'ochre': ('c29a54', 'plate', 2, .26),
    'red': ('a54834', 'plate', 2, .25), 'glass': ('72939b', 'glass', 3, .34),
    'lit': ('dba76a', 'glass', 2.2, .1), 'fire': ('ff742f', 'fire', 1.8, 0),
    'white': ('d9c9a3', 'plain', 1, 0), 'skin': ('bf9473', 'plain', 1, 0),
    'valley': ('817d6b','soil',2.7,0), 'ridge': ('75847e','soil',4.7,0),
    'ember': ('ad3b1a','metal',1.5,.18),
    'bottle': ('344d43','plate',2.4,.38), 'wine': ('804835','plate',2,.36),
    'buff': ('c8a77c','block',2.8,0), 'glaze': ('4d7371','tile',1.3,.22),
    'brass': ('ba9051','metal',2.2,.61), 'rubber': ('302f30','plain',1,0),
    'canvas': ('c8b993','plain',1.4,0), 'cobalt': ('455d71','plate',2.2,.32),
    'asphalt': ('645f58','grit',2.1,0), 'linen': ('d8cab1','plain',1.2,0),
    'signal': ('87ac87','glass',1,.2), 'copper': ('719187','seam',2,.4),
    'windscreen': ('b0c5c5','plain',2,.10),
    'motor_wine': ('863d31','plain',3,.42),'motor_bottle': ('305745','plain',3,.42),
    'motor_teal': ('466b66','plain',3,.40),'motor_cobalt': ('425773','plain',3,.40),
    'motor_canvas': ('c6bc99','plain',3,.25),'motor_ochre': ('ac823f','plain',3,.38),
    'motor_red': ('aa4130','plain',3,.36),'motor_oxide': ('87503b','plain',3,.37),
}
MATERIALS = {}


def texture(name, code, style):
    n = 256
    seed = sum((i+1)*ord(c) for i, c in enumerate(name))
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:n, 0:n]
    u, v = x/n, y/n
    grain = rng.normal(0, .024, (n, n))
    clouds = np.zeros((n, n))
    for i in range(14):
        a, b = rng.integers(-5, 6, 2)
        clouds += .006*np.cos(2*math.pi*(a*u+b*v+rng.random()))
    shade = 1 + grain + clouds
    if style in ('brick', 'block', 'tile'):
        rows, cols = (16, 8) if style == 'brick' else ((9, 5) if style == 'block' else (13, 9))
        row = np.floor(v*rows).astype(int)
        sx = u*cols + (row % 2)*.5
        col = np.floor(sx).astype(int) % cols
        fu, fv = sx % 1, (v*rows) % 1
        shade += rng.uniform(-.14, .14, (rows, cols))[row, col]
        mortar = (fv < .115) | (fu < .043)
        shade[mortar] = (.75 if style == 'tile' else .84) + grain[mortar]
        shade += .09*((fv >= .115) & (fv < .19))
        shade -= .11*((fv > .91) | (fu > .965))
    elif style in ('seam', 'plate','plank'):
        fu = (u*(12 if style == 'seam' else 5)) % 1
        shade += .08*np.cos(u*math.pi*70) if style == 'plank' else .025*np.sin(v*math.pi*6)
        shade -= .28*(fu < .065)
        shade += .18*((fu >= .065) & (fu < .14))
        if style == 'plate':
            shade -= .23*((v*3 % 1) < .024)
            shade += .24*((fu < .15) & ((v*18 % 1)<.15))
    elif style in ('grit','soil'):
        shade += rng.normal(0, .12 if style=='grit' else .07, (n,n)) + clouds*.85
    elif style == 'glass':
        shade += .16*np.sin((u+v)*2*math.pi) + .08*np.cos(v*4*math.pi)
    rgb = np.array([int(code[i:i+2],16) for i in (0,2,4)])
    pixels = np.uint8(np.clip(shade[...,None]*rgb,0,255))

    def chunk(kind, data):
        return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data))
    raw = b''.join(b'\0'+r.tobytes() for r in pixels)
    path = Path(tempfile.gettempdir()) / f'greywick-{name}.png'
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',n,n,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b''))
    img = bpy.data.images.load(str(path))
    img.pack()
    return img


def material(name):
    if name not in MATERIALS:
        code, style, _, metallic = SURFACES[name]
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        tree = mat.node_tree
        tree.nodes.clear()
        p = tree.nodes.new('ShaderNodeBsdfPrincipled')
        output = tree.nodes.new('ShaderNodeOutputMaterial')
        tree.links.new(p.outputs[0],output.inputs['Surface'])
        image = tree.nodes.new('ShaderNodeTexImage')
        image.image = texture(name, code, style)
        tree.links.new(image.outputs['Color'], p.inputs['Base Color'])
        p.inputs['Metallic'].default_value = metallic
        p.inputs['Roughness'].default_value = .35 if style == 'glass' else (.55 if metallic else .89)
        if name.startswith('motor_'):
            p.inputs['Roughness'].default_value=.32
            p.inputs['Coat Weight'].default_value=.26
        if name=='windscreen':
            p.inputs['Alpha'].default_value=.29
            p.inputs['Roughness'].default_value=.20
        if name in ('fire','lit','ember'):
            color={'fire':(1,.094,.004,1),'ember':(.87,.035,.002,1),'lit':(.88,.42,.12,1)}
            p.inputs['Emission Color'].default_value = color[name]
            p.inputs['Emission Strength'].default_value = {'fire':1.4,'ember':.55,'lit':.15}[name]
        MATERIALS[name] = mat
    return MATERIALS[name]


class Mesh:
    def __init__(self, name):
        self.name = name
        self.vertices, self.faces, self.slots, self.indices = [], [], [], []
        self.joints=[]

    def joint(self,kind,pivot,draw):
        child=Mesh(f'{self.name}_{kind}_{len(self.joints)}')
        draw(child)
        self.joints.append((kind,pivot,child))

    def solid(self, points, faces, mat):
        offset = len(self.vertices)
        self.vertices.extend(points)
        if mat not in self.slots:
            self.slots.append(mat)
        slot = self.slots.index(mat)
        self.faces.extend(tuple(offset+i for i in f) for f in faces)
        self.indices.extend([slot]*len(faces))

    def face(self, points, mat):
        self.solid(points,[tuple(range(len(points)))],mat)

    def inscription(self,text,x,y,z,height,width=None,paint='white'):
        """Convert a signwriter's face into this asset's own selectable mesh."""
        font=bpy.data.curves.new('Sign face','FONT')
        font.body=text; font.align_x='CENTER'; font.align_y='CENTER'
        font.size=height; font.space_character=1.12; font.resolution_u=3
        obj=bpy.data.objects.new('Sign lettering',font)
        bpy.context.collection.objects.link(obj)
        evaluated=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        glyph=evaluated.to_mesh()
        verts=[v.co.copy() for v in glyph.vertices]
        if verts:
            span=max(v.x for v in verts)-min(v.x for v in verts)
            scale=min(1,width/max(.001,span)) if width else 1
            self.solid([(x+v.x*scale,y,z+v.y) for v in verts],[tuple(p.vertices) for p in glyph.polygons],paint)
        evaluated.to_mesh_clear()
        bpy.data.objects.remove(obj,do_unlink=True);bpy.data.curves.remove(font)

    def box(self, x,y,z, dx,dy,dz, mat):
        """Centre in plan, bottom elevation z."""
        a,b=dx/2,dy/2
        pts=[(x+i*a,y+j*b,z+k*dz) for k in (0,1) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
        self.solid(pts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)

    def beam(self, a,b,w,mat,depth=None):
        a,b=Vector(a),Vector(b)
        axis=(b-a).normalized()
        perp=axis.cross(Vector((0,0,1)) if abs(axis.z)<.92 else Vector((0,1,0))).normalized()*w/2
        up=axis.cross(perp).normalized()*(depth or w)/2
        ring=[-perp-up,perp-up,perp+up,-perp+up]
        self.solid([tuple(p+v) for p in (a,b) for v in ring],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)

    def tube(self, a,b,r,mat, rb=None,n=12):
        a,b=Vector(a),Vector(b)
        axis=(b-a).normalized()
        side=axis.cross(Vector((0,0,1)) if abs(axis.z)<.9 else Vector((0,1,0))).normalized()
        up=axis.cross(side)
        ring=[side*math.cos(i*2*math.pi/n)+up*math.sin(i*2*math.pi/n) for i in range(n)]
        pts=[tuple(p+v*rad) for p,rad in ((a,r),(b,r if rb is None else rb)) for v in ring]
        self.solid(pts,[tuple(reversed(range(n))),tuple(range(n,n*2))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],mat)

    def lathe(self,x,y,profile,mat,n=24):
        pts=[(x+r*math.cos(i*math.tau/n),y+r*math.sin(i*math.tau/n),z) for z,r in profile for i in range(n)]
        faces=[tuple(reversed(range(n))),tuple(range(len(pts)-n,len(pts)))]
        for j in range(len(profile)-1):
            for i in range(n):
                a=j*n+i; b=j*n+(i+1)%n
                faces.append((a,b,b+n,a+n))
        self.solid(pts,faces,mat)

    def finish(self, building=False):
        if building:
            self.faces, owners = partition_surfaces(self.vertices, self.faces)
            self.indices = [self.indices[i] for i in owners]
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.vertices,[],self.faces)
        mesh.update()
        for mat in self.slots: mesh.materials.append(material(mat))
        mesh.polygons.foreach_set('material_index',self.indices)
        uvs=mesh.uv_layers.new(name='Metres')
        pigment=mesh.color_attributes.new(name='Baked contact and weathering',type='BYTE_COLOR',domain='CORNER')
        mesh.color_attributes.active_color=pigment
        tree=BVHTree.FromPolygons(self.vertices,self.faces)
        rays=[Vector(d).normalized() for d in ((-.62,-.51,.70),(.64,-.30,.72),(-.24,.79,.57),(.39,.44,.81))]
        uv=[]; colors=[]
        for face,slot in zip(mesh.polygons,self.indices):
            normal=face.normal;center=face.center
            nx,ny,nz=map(abs,normal)
            paint=self.slots[slot];period=SURFACES[paint][2]
            if paint=='ridge': face.use_smooth=True
            rays_out=[r for r in rays if r.dot(normal)>-.04]
            for i in face.vertices:
                x,y,z=self.vertices[i]
                a,b=(x,y) if nz>=max(nx,ny) else ((x,z) if ny>=nx else (y,z))
                uv.extend((a/period,b/period))
                v=Vector((x,y,z))
                origin=v.lerp(center,.08)+normal*.045
                shade=1.
                for ray in rays_out:
                    hit=tree.ray_cast(origin,ray,3.1)[3]
                    if hit is not None: shade-=.132*(1-hit/3.1)
                if paint in ('brick','kiln','stone','oxide','teal'):
                    shade*=.83+.17*min(1,max(0,z)/2.6)
                    shade*=.94+.06*math.sin(x*.61+y*.72+z*.23)**2
                colors.extend((shade*.985,shade*.99,shade,1.))
        uvs.data.foreach_set('uv',uv)
        pigment.data.foreach_set('color',colors)
        obj=bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(obj)
        for kind,pivot,child in self.joints:
            part=child.finish(building=building)
            part.parent=obj;part.location=pivot;part['joint']=kind
        return obj
