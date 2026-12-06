"""Mesh workshop for the river-town Blender study. Dimensions are in metres."""
import math
import random
import sys
from pathlib import Path
from functools import lru_cache
import bpy
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'era-growth'))
from coplanar_faces import partition_surfaces

TAU = math.tau
rng = random.Random(4207)
STONE = ['c7ac83','d2b994','ddc8a2','bea382','ccb18d','d5bd99']
BRICK = ['ad6045','c57952','aa634a','d38b62']
OAK = ['70503b','815b3e','936e4c','a17c55']
RED = ['9e4938','ac503b','c06b4c','b45b41','ca7051','a75842']
SLATE = ['4c5c67','596777','636e78','56616c']
PINE = ['4e625a','5c6a5c','697561','5d7066']
PLASTER='e5cd9f'
DARK='483d36'
GLASS='536e77'
IRON='514b45'
GOLD='bd9350'

@lru_cache(maxsize=256)
def color(hexcode):
    def lin(x):
        x=int(x,16)/255
        return ((x+.055)/1.055)**2.4 if x>.04045 else x/12.92
    return tuple(lin(hexcode[i:i+2]) for i in (0,2,4))

def palette(v):
    return rng.choice(v) if isinstance(v,list) else v

def material_atlas():
    # One packed, UV-mapped grain atlas and a baked per-corner occlusion channel.
    size=512
    yy,xx=np.mgrid[0:size,0:size]
    rand=np.random.default_rng(17)
    noise=rand.normal(0,1,(size,size))
    values=np.empty((size,size))
    for row in range(2):
        for col in range(2):
            sl=np.s_[row*256:(row+1)*256,col*256:(col+1)*256]
            x,y=xx[sl],yy[sl]
            wave=np.sin(x*.075)+np.cos(y*.065+x*.027)
            if (row,col)==(0,0): # split and sawn wood
                warp=1.8*np.sin(x*.021)+1.1*np.sin(x*.009+y*.023)
                knot=np.exp(-((x-113)/38)**2-((y-142)/26)**2)
                grain=y*.35+warp+4.8*knot
                rings=np.sin(grain)+.36*np.sin(2.4*grain)
                pores=np.maximum(0,np.sin(y*2.72+.11*x+warp))**9
                vals=.89+.059*rings+.030*wave-.028*pores+.018*noise[sl]
            elif (row,col)==(0,1): # lime and dressed stone
                vals=.923+.037*wave+.014*np.sin(x*.33+np.sin(y*.16))+.031*noise[sl]
            elif (row,col)==(1,0): # woven cloth, clay and roof tile
                vals=.95+.013*(np.sin(x*1.55)+np.sin(y*1.55))+.015*wave+.012*noise[sl]
            else:
                vals=.97+.012*wave+.006*noise[sl]
            values[sl]=np.clip(vals,.74,1)
    rgba=np.ones((size,size,4),dtype='f')
    rgba[:,:,:3]=values[:,:,None]
    im=bpy.data.images.new('Material grain baked atlas',width=size,height=size)
    im.pixels.foreach_set(rgba.ravel());im.pack()
    mat=bpy.data.materials.new('River town • grain and baked ambient occlusion')
    mat.use_nodes=True
    nodes=mat.node_tree.nodes;link=mat.node_tree.links.new
    surf=nodes.get('Principled BSDF');surf.inputs['Roughness'].default_value=.84
    tex=nodes.new('ShaderNodeTexImage');tex.image=im
    # Blender glTF export combines the base texture with the active color attribute.
    tint=nodes.new('ShaderNodeVertexColor');tint.layer_name='Pigment'
    mix=nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
    link(tint.outputs['Color'],mix.inputs[1]);link(tex.outputs['Color'],mix.inputs[2]);link(mix.outputs[0],surf.inputs['Base Color'])
    # A shallow tangent-space texture gives oak and chiselled stone a grazing-light response.
    # Fill every quadrant independently to avoid seams leaking across atlas boundaries.
    slope_y,slope_x=np.gradient(values)
    normal=np.ones_like(rgba);normal[:,:,0]=.5-np.clip(slope_x*1.6,-.19,.19);normal[:,:,1]=.5-np.clip(slope_y*1.6,-.19,.19)
    normal[:,:,2]=np.sqrt(np.maximum(.01,1-(normal[:,:,0]*2-1)**2-(normal[:,:,1]*2-1)**2))*.5+.5
    bump=bpy.data.images.new('Oak, limestone and cloth normal atlas',width=size,height=size)
    bump.colorspace_settings.name='Non-Color';bump.pixels.foreach_set(normal.ravel());bump.pack()
    btex=nodes.new('ShaderNodeTexImage');btex.image=bump
    normalmap=nodes.new('ShaderNodeNormalMap');normalmap.inputs['Strength'].default_value=.42
    link(btex.outputs['Color'],normalmap.inputs['Color']);link(normalmap.outputs['Normal'],surf.inputs['Normal'])
    return mat

def surface(c):
    if c in OAK or c in ('604935','624632','9f7551','b98e61'):return (0,0)
    if c in STONE+BRICK or c==PLASTER:return (1,0)
    if c in RED+SLATE+PINE:return (0,1)
    return (1,1)

class Workshop:
    def __init__(self,mat):
        self.material=mat
        self.clear()
    def clear(self):
        self.verts=[];self.faces=[];self.paint=[];self.smooth=[]
    def mesh(self,verts,faces,col,smooth=False):
        base=len(self.verts); self.verts.extend(tuple(v) for v in verts)
        for face in faces:
            self.faces.append(tuple(base+i for i in face))
            self.paint.append(col);self.smooth.append(smooth)
    def build(self,name,pivot=(0,0,0),ambient=True,resolve_overlaps=False):
        faces, owners = (partition_surfaces(self.verts, self.faces) if resolve_overlaps
                         else (self.faces, range(len(self.faces))))
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts,[],faces);mesh.update()
        mesh.materials.append(self.material)
        uv=mesh.uv_layers.new(name='Workshop atlas')
        pigment=mesh.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='CORNER')
        mesh.color_attributes.active_color=pigment
        tree=BVHTree.FromPolygons(self.verts,self.faces) if ambient else None
        for face,owner in zip(mesh.polygons,owners):
            c,smooth=self.paint[owner],self.smooth[owner]
            face.use_smooth=smooth
            nx,ny,nz=map(abs,face.normal)
            points=[mesh.vertices[i].co for i in face.vertices]
            axes=(0,1) if nz>max(nx,ny) else ((0,2) if ny>nx else (1,2))
            a,b=axes
            extent=[self.verts[i] for i in self.faces[owner]]
            if max(v[a] for v in extent)-min(v[a] for v in extent)<max(v[b] for v in extent)-min(v[b] for v in extent):a,b=b,a
            u0=min(v[a] for v in extent);v0=min(v[b] for v in extent)
            du=max(.25,max(v[a] for v in extent)-u0);dv=max(.25,max(v[b] for v in extent)-v0)
            col,row=surface(c);rgb=color(c)
            shade=1
            if tree:
                p=face.center+face.normal*.012
                for ray in ((-.44,-.49,.75),(.65,.27,.72),(-.27,.75,.60)):
                    if face.normal.dot(Vector(ray))>0:
                        hit=tree.ray_cast(p,ray,1.35)[3]
                        if hit is not None:shade-=.105*(1-hit/1.35)
                shade*=.96+.04*max(0,face.normal.z)
            for li,v in zip(face.loop_indices,points):
                uv.data[li].uv=((col+.012+.976*(v[a]-u0)/du)*.5,(row+.012+.976*(v[b]-v0)/dv)*.5)
                if c=='9ba477':
                    # A continuous meadow colour field across neighbouring polygons.
                    uv.data[li].uv=(.71+.008*(v[a]-u0)/du,.72+.008*(v[b]-v0)/dv)
                    x,y=v.x,v.y
                    patch=.46*math.sin(x*.29+y*.21)+.31*math.cos(y*.46-x*.12)+.19*math.sin(y*.68+x*.43)
                    pigment.data[li].color=(rgb[0]*(1+.16*patch),rgb[1]*(1+.10*patch),rgb[2]*(1-.15*patch),1)
                else:
                    pigment.data[li].color=(*[t*shade for t in rgb],1)
        mesh.transform(Matrix.Translation(-Vector(pivot)))
        obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj);obj.location=pivot
        self.clear();return obj

def box(w,x,y,z,dx,dy,dz,c,bevel=.025):
    # Clipped vertical corners plus bevels on top and bottom.
    t=min(bevel,dx*.18,dy*.18,dz*.24); hx,hy=dx/2,dy/2
    def ring(a,b,k,h):
        return [(x+p,y+q,h) for p,q in [(-a+k,-b),(a-k,-b),(a,-b+k),(a,b-k),(a-k,b),(-a+k,b),(-a,b-k),(-a,-b+k)]]
    verts=ring(hx-t*.45,hy-t*.45,t*.55,z-dz/2)+ring(hx,hy,t,z-dz/2+t)+ring(hx,hy,t,z+dz/2-t)+ring(hx-t*.45,hy-t*.45,t*.55,z+dz/2)
    faces=[tuple(reversed(range(8))),tuple(range(24,32))]
    faces += [(k+i,k+(i+1)%8,k+8+(i+1)%8,k+8+i) for k in (0,8,16) for i in range(8)]
    w.mesh(verts,faces,palette(c))

def loft(w,rings,c,n=16,fold=0,smooth=True,phase=0):
    # Ring = centre x/y, height, x/y radii.
    verts=[]
    for x,y,z,rx,ry in rings:
        for i in range(n):
            a=TAU*i/n+phase;f=1+fold*math.cos(7*a)
            verts.append((x+rx*math.cos(a)*f,y+ry*math.sin(a)*f,z))
    faces=[tuple(reversed(range(n)))]
    for k in range(len(rings)-1):
        j=k*n
        faces.extend((j+i,j+(i+1)%n,j+n+(i+1)%n,j+n+i) for i in range(n))
    faces.append(tuple(range(len(verts)-n,len(verts))))
    w.mesh(verts,faces,palette(c),smooth)
    w.smooth[-len(faces)]=False;w.smooth[-1]=False

def oval(w,p,r,c,n=16):
    rings=[]
    for i in range(11):
        a=-math.pi/2+.008+(math.pi-.016)*i/10
        rings.append((p[0],p[1],p[2]+r[2]*math.sin(a),r[0]*math.cos(a),r[1]*math.cos(a)))
    loft(w,rings,c,n)

def rod(w,a,b,r,c,r2=None,n=8):
    a,b=Vector(a),Vector(b);d=(b-a).normalized()
    u=d.cross(Vector((1,0,0)) if abs(d.x)<.8 else Vector((0,1,0))).normalized();v=d.cross(u)
    verts=[p+(u*math.cos(TAU*i/n)+v*math.sin(TAU*i/n))*rad for p,rad in ((a,r),(b,r if r2 is None else r2)) for i in range(n)]
    w.mesh(verts,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],palette(c),n>=9)

def extrude(w,profile,y0,y1,c,swap=False):
    # x/z polygon, counterclockwise as seen from the front.
    if sum(p[0]*q[1]-q[0]*p[1] for p,q in zip(profile,profile[1:]+profile[:1]))<0:profile=list(reversed(profile))
    n=len(profile)
    vs=[(x,y,z) for y in (y0,y1) for x,z in profile]
    fs=[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)]
    if swap:vs=[(y,x,z) for x,y,z in vs];fs=[tuple(reversed(f)) for f in fs]
    w.mesh(vs,fs,palette(c))

def bend(w,pts,r,c,n=8):
    for a,b in zip(pts,pts[1:]):rod(w,a,b,r,c,n=n)
