"""Blender source for the tide tower and the waterfront concert hall."""
import bpy
import math
from pathlib import Path
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
palette = {}
meshes = {}


def material(name, rgb, metallic=0, rough=.5):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*rgb, 1)
    p.inputs['Metallic'].default_value = metallic
    p.inputs['Roughness'].default_value = rough
    palette[name] = m


material('Tidal glazing', (.12, .40, .51), .25, .3)
material('Silver fins', (.72, .79, .76), .35)
material('Blue steel', (.18, .35, .40), .3)
material('Ivory ceramic', (.91, .88, .75), .1)
material('Mist ceramic', (.72, .81, .81), .1)
material('Foyer glass', (.045, .24, .31), .3)
material('Sandstone', (.60, .53, .40))


def point(x, y, z):
    return Vector((x, -z, y))


def face(name, points, uvs=None):
    verts, faces, coords = meshes.setdefault(name, ([], [], []))
    start = len(verts)
    verts.extend(points)
    faces.append(tuple(range(start, len(verts))))
    coords.extend(uvs if uvs else [(v.x / 12, v.z / 15) for v in points])


def beam(a, b, radius, name, sides=6):
    axis = (b-a).normalized()
    u = axis.cross(Vector((0, 0, 1)))
    if u.length < .01:
        u = axis.cross(Vector((0, 1, 0)))
    u.normalize()
    v = axis.cross(u)
    corners = [radius*(u*math.cos(i*math.tau/sides)+v*math.sin(i*math.tau/sides)) for i in range(sides)]
    for i in range(sides):
        j = (i+1) % sides
        face(name, [a+corners[i], a+corners[j], b+corners[j], b+corners[i]])


# Elliptical plates rotate and contract into a split, sloping crown.
sides = 24
def tower_ring(t):
    angle = -.38 + .87*t
    result = []
    for i in range(sides):
        a = i * math.tau / sides
        r = (1-.23*t) * (1+.055*math.sin(math.pi*t))
        u, v = 10.3*r*math.cos(a), 8.3*r*math.sin(a)
        x = -66 + .86*u*math.cos(angle) - .86*v*math.sin(angle) + t*t*1.7
        z = 44 + .86*(u*math.sin(angle) + v*math.cos(angle))
        y = .45 + 76*t + max(0, (t-.83)/.17)*5.8*math.cos(a)
        result.append(point(x,y,z))
    return result


rings = [tower_ring(i/36) for i in range(37)]
for k, (lower, upper) in enumerate(zip(rings, rings[1:])):
    for i in range(sides):
        j = (i+1)%sides
        w=(lower[j]-lower[i]).length/12
        u = i / sides * 4
        v = k / 5
        face('Tidal glazing',[lower[i],upper[i],upper[j],lower[j]],
             [(u,v),(u,v+.2),(u+w,v+.2),(u+w,v)])
        if i % 3 == 0 or k > 30:
            beam(lower[i],upper[i], .19 if i%3==0 else .09, 'Silver fins')
        beam(upper[i],upper[j],.22 if k in (10,22,30,35) else .075,'Silver fins' if k%3==0 else 'Blue steel')
face('Blue steel',list(reversed(rings[-1])))
peak=rings[-1][0]
beam(peak,peak+Vector((0,0,3.6)),.11,'Silver fins')

# Three asymmetrical ceramic shell roofs over separate glazed foyers.
def shell(cx, cz, width, length, height, turn, variant):
    def local(u,y,v):
        return point(cx+u*math.cos(turn)-v*math.sin(turn),y,cz+u*math.sin(turn)+v*math.cos(turn))
    def roof(s,t):
        arch = math.sin(t*math.pi)**.72
        spread = (.49+.51*math.sin(s*math.pi*.85))
        return local((t-.5)*width*spread,2.1+height*(.15+.85*s**.85)*arch+1.65*s, (s-.5)*length)
    for i in range(15):
        for j in range(22):
            a,b=i/15,(i+1)/15
            c,d=j/22,(j+1)/22
            face('Ivory ceramic' if (j+variant)%7!=0 else 'Mist ceramic',[roof(a,c),roof(b,c),roof(b,d),roof(a,d)])
    for j in range(22):
        a,b=j/22,(j+1)/22
        r,s=roof(1,a),roof(1,b)
        low=r.copy(); low.z=.62
        low2=s.copy(); low2.z=.62
        face('Foyer glass',[r,s,low2,low])
        beam(r,low,.085,'Silver fins')
        beam(r,s,.15,'Silver fins')


shell(-71.5,76,13.7,14,8,.36,0)
shell(-62,77,13,13.8,9.5,-.28,2)
shell(-55.2,74.5,8.2,10.5,6,-.60,1)
for name,(verts,faces,uvs) in meshes.items():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    layer=mesh.uv_layers.new(name='Architectural UV')
    for loop in mesh.loops:
        layer.data[loop.index].uv=uvs[loop.vertex_index]
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(palette[name])
    palette[name].use_backface_culling=False
out=Path(__file__).resolve().with_name('waterfront.glb')
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_yup=True,export_cameras=False,export_lights=False)
