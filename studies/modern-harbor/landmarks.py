"""Blender source for the tide tower, waterfront concert hall and the East Cape television and harbor light towers."""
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


material('Tidal glazing', (.084, .22, .27), .60, .19)
material('Harbor glazing', (.105, .255, .27), .54, .22)
material('Occupied glazing', (.105, .21, .235), .47, .23)
material('Brushed bronze', (.42, .295, .165), .58, .37)
material('Window return', (.119, .158, .166), .25, .54)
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
        # Sloping concrete slabs shade the recessed curtain wall. Each window
        # cassette follows the locally twisted face, including the raked crown.
        outer = [lower[i], upper[i], upper[j], lower[j]]
        normal = (upper[i]-lower[i]).cross(lower[j]-lower[i]).normalized()
        def opening(u, v):
            return lower[i].lerp(lower[j], u).lerp(upper[i].lerp(upper[j], u), v)
        lip = [opening(.055,.23), opening(.055,.94), opening(.945,.94), opening(.945,.23)]
        back = [p-normal*.29 for p in lip]
        for kside in range(4):
            end = (kside+1)%4
            face('Blue steel' if kside==3 else 'Silver fins', [outer[kside],outer[end],lip[end],lip[kside]])
            face('Window return', [lip[kside],lip[end],back[end],back[kside]])
        seed = (i*73 + k*31 + i*k*5) % 37
        glazing = 'Occupied glazing' if seed<11 else 'Harbor glazing' if seed<19 else 'Tidal glazing'
        face(glazing,back,[(2*seed+1,0),(2*seed+1,1),(2*seed,1),(2*seed,0)])
        if i % 3 == 0 or k > 30:
            beam(lower[i],upper[i], .18 if i%3==0 else .095, 'Brushed bronze' if k>30 else 'Silver fins')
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

# East Cape broadcasting tower. Four separate concrete buttresses converge below
# the circular studio, whose outward-raked glass is shaded by a copper sun hood.
material('Patinated copper', (.28, .47, .42), .46)
material('Antenna vermilion', (.68, .13, .065), .22)
material('Observation glass', (.055, .23, .30), .45, .24)
cx, cz = 104.5, 16

def profile(levels):
    count = 48
    for (y0, r0, _), (y1, r1, finish) in zip(levels, levels[1:]):
        for i in range(count):
            a, b = i*math.tau/count, (i+1)*math.tau/count
            def corner(y, radius, angle):
                return point(cx+radius*math.cos(angle), y, cz+radius*math.sin(angle))
            face(finish, [corner(y0,r0,a), corner(y1,r1,a), corner(y1,r1,b), corner(y0,r0,b)])

for i in range(4):
    a = math.pi*(i/2+.25)
    levels = [(0.55,9,2.50,1.75),(3,8.6,2.36,1.45),(13,5.1,1.65,1.2),
              (24,2.8,1.4,1.1),(39,1.68,1.15,.86),(48,1.45,1.0,.72)]
    prev = None
    for y, radius, wide, thick in levels:
        rim = []
        for j in range(8):
            t = math.tau*j/8
            r, w = radius+thick*math.cos(t), wide*math.sin(t)
            rim.append(point(cx+r*math.cos(a)-w*math.sin(a), y, cz+r*math.sin(a)+w*math.cos(a)))
        if prev:
            for j in range(8):
                k = (j+1)%8
                face('Ivory ceramic', [prev[j],rim[j],rim[k],prev[k]])
        prev = rim

profile([(.56,3,None),(3.5,3,'Observation glass'),(5.3,2,'Patinated copper'),
         (41,1.4,'Mist ceramic'),(43,3.25,'Blue steel'),(45.7,6.8,'Ivory ceramic'),
         (46.4,7.2,'Patinated copper'),(49.3,7.65,'Observation glass'),
         (49.65,8.1,'Sandstone'),(50.15,8.05,'Ivory ceramic'),(51.5,5.5,'Patinated copper'),
         (53,5.1,'Observation glass'),(54,3,'Mist ceramic'),(55.8,1.55,'Patinated copper'),
         (62,1.15,'Ivory ceramic'),(64,2.1,'Observation glass'),(64.5,2.24,'Silver fins'),
         (65.5,.8,'Patinated copper'),(70.4,.54,'Ivory ceramic'),
         (73.5,.45,'Antenna vermilion'),(76.5,.38,'Ivory ceramic'),
         (79.6,.31,'Antenna vermilion'),(82.5,.23,'Ivory ceramic'),(86,.045,'Antenna vermilion')])
for i in range(32):
    a = math.tau*i/32
    def radial(r,y):
        return point(cx+r*math.cos(a),y,cz+r*math.sin(a))
    beam(radial(7.21,46.4),radial(7.67,49.3),.085,'Silver fins')
    if i%2==0:
        beam(radial(3.4,43.35),radial(6.78,45.82),.13,'Silver fins')

# The outer harbor light and the keeper's cottage stand above the northern quay.
# The lantern is open between its bronze mullions, exposing the optical lens.
material('Light station red', (.51,.135,.075), .05, .71)
material('Lantern brass', (.41,.29,.135), .61, .32)
material('Fresnel lens', (.74,.65,.36), .19, .16)
cx, cz = 271.8, -116.8
profile([(.08,3.34,None),(.55,3.34,'Sandstone'),(.88,2.58,'Ivory ceramic'),
         (1.45,2.47,'Sandstone'),(5.50,2.08,'Ivory ceramic'),(8.65,1.82,'Light station red'),
         (12.05,1.54,'Ivory ceramic'),(12.27,1.70,'Sandstone'),(12.55,2.05,'Ivory ceramic'),
         (12.79,2.12,'Patinated copper'),(12.88,1.19,'Blue steel')])
for i in range(24):
    a,b = i*math.tau/24,(i+1)*math.tau/24
    def rim(t,r,h):
        return point(cx+r*math.cos(t),h,cz+r*math.sin(t))
    if i%2==0:
        beam(rim(a,2.01,12.72),rim(a,2.01,13.56),.052,'Lantern brass')
        beam(rim(a,1.11,12.82),rim(a,1.11,15.22),.065,'Lantern brass')
    for h in (13.09,13.55):
        beam(rim(a,2.01,h),rim(b,2.01,h),.041,'Lantern brass')
profile([(12.83,.31,None),(13.41,.28,'Lantern brass'),(13.60,.54,'Fresnel lens'),
         (14.17,.62,'Fresnel lens'),(14.61,.45,'Fresnel lens'),(14.75,.25,'Lantern brass')])
profile([(15.19,1.35,None),(15.33,1.42,'Lantern brass'),(15.44,1.31,'Patinated copper'),
         (16.32,.25,'Patinated copper'),(16.55,.11,'Lantern brass'),(16.97,.014,'Lantern brass')])
for i in range(5):
    a=-.60+i*1.48
    h=2.78+i*1.73
    radius=2.47-(h-1.45)*.089
    def aperture(dx,dy,lift):
        r=radius+lift-dy*.089
        return point(cx+r*math.cos(a)-dx*math.sin(a),h+dy,cz+r*math.sin(a)+dx*math.cos(a))
    for half,dy,extra,mat in [(.37,.55,.025,'Sandstone'),(.25,.41,.049,'Foyer glass')]:
        face(mat,[aperture(-half,-dy,extra),aperture(-half,dy,extra),
                  aperture(half,dy,extra),aperture(half,-dy,extra)])
    beam(aperture(0,-.40,.066),aperture(0,.40,.066),.027,'Ivory ceramic')
def cottage(x,z,w,d,height):
    base=.51
    def wall(dx,y,dz): return point(x+dx,y,z+dz)
    corners=[(-w/2,-d/2),(-w/2,d/2),(w/2,d/2),(w/2,-d/2)]
    for i,(xp,zp) in enumerate(corners):
        xq,zq=corners[(i+1)%4]
        face('Sandstone',[wall(xp,base,zp),wall(xq,base,zq),wall(xq,height,zq),wall(xp,height,zp)])
    for side in [-1,1]:
        face('Ivory ceramic',[wall(-w/2,height,side*d/2),wall(w/2,height,side*d/2),wall(0,height+1.55,side*d/2)])
        face('Light station red',[wall(side*(w/2+.27),height-.06,-d/2-.35),
             wall(side*(w/2+.27),height-.06,d/2+.35),wall(0,height+1.66,d/2+.35),wall(0,height+1.66,-d/2-.35)])
        for k in (-1,0,1):
            xp=side*(w/2+.055);zp=k*d*.29
            face('Foyer glass',[wall(xp,1.34,zp-.37),wall(xp,2.52,zp-.37),wall(xp,2.52,zp+.37),wall(xp,1.34,zp+.37)])
cottage(265.44,-115.22,4.17,6.66,3.29)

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
out = Path(__file__).resolve().with_name('waterfront.glb')
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_yup=True,
                          export_cameras=False, export_lights=False)
