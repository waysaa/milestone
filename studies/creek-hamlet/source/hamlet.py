from pathlib import Path
import sys,math,random,json
sys.path.insert(0,str(Path(__file__).resolve().parent))
import elements as e
import valley, region
from elements import (art,bpy,Vector,ROOT,BASE,TAU,pi,sin,cos,noise,section,face,box,beam,stone,tint)
random.seed(6724)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
def center(x):return -3.41+1.06*sin(.34*x+.2)+.075*x+.36/(1+math.exp(x+1))
def width(x):return 1.27+.14*cos(.60*x+.42)
def stream(x,y):return abs(y-center(x))-width(x)
def onisland(x,y):
    u=x/39.8;v=(y-.12)/(27.8 if y<0 else 28.35)
    a=math.atan2(v,u);r=(abs(u)**2.8+abs(v)**2.8)**(1/2.8)
    return r < 1+.054*sin(3*a+.65)+.035*cos(5*a-.11)+.029*sin(7*a+.83)
def elevation(x,y):
    v=stream(x,y)
    if v<-.20:return -.42
    if v<.04:return -.20
    if v<.23:return -.025
    if v<.42:return .09
    return .19
WATER=-.192;DRY=.19;bridge_x=3.63
layout=[];pads=[]
def put(key,x,y,sc=1,yaw=0,z=None,wear=0):
    if z is None:z=elevation(x,y)
    layout.append((key,x,y,z,sc,yaw))
    if wear:pads.append((x,y,wear))
put('shelter',-5.09,2.08,1.36,.26,wear=1.76)
put('granary',.91,4.88,1.36,-.13,wear=2.28)
put('pottery',-.21,-.15,1.08,.13,wear=1.25)
put(143,-9.10,2.70,1.10,.35,wear=1.16)
put(144,-4.09,6.91,1.12,.26,wear=1.46)
put(19,5.60,2.34,1.08,-.23,wear=1.56)
put(20,-7.65,-.54,1.04,.37,wear=1.18)
put(18,5.38,-6.14,1.00,.29,wear=.96)
put(12,-3.34,-.36,1.01,0,wear=.96)
put(9,2.21,.84,.78,-.4,wear=.70)
put(35,-5.85,-6.31,.86,.12)
put(35,-2.26,-5.89,.88,-.12)
put(3,-6.05,-7.27,1.02,.37)
put(3,-4.73,-7.81,.78,-.64)
put(61,-2.69,-6.87,1.05,-.11)
put(61,-.52,-6.67,1.07,-.17)
put(3,8.14,3.56,.87,-.34)
put(35,8.14,4.28,.82,.14)
put(43,8.27,.67,.90,-.82)
put(43,7.40,1.05,.78,-1.09)
put(43,8.91,1.64,.72,.78)
put(45,-1.71,.44,1.02,.56)
put(45,-2.16,1.03,.92,1.41)
put(45,-3.0,1.02,.80,-.61)
put(92,bridge_x,center(bridge_x),1.22,.11,DRY-.075)
dx=-1.04;dy=center(dx)+width(dx)-.20
put(95,dx,dy,1.04,pi-.06,DRY-.087)
put(96,-1.08,center(-1.08)+.12,1.0,-1.32,WATER-.078)
for x,side,scale in [(-9.5,1,.94),(-8.26,-1,.78),(-6.72,1,.78),(-4.5,1,.88),(.85,-1,.77),(2.23,1,.56),(5.27,-1,.91),(7.95,1,.79),(9.6,-1,1.04)]:
    y=center(x)+side*(width(x)+.06);put(15,x,y,scale,random.random()*pi,-.10)
put(82,5.88,center(5.88)-.38,.95,-1.14,WATER-.16)
put(82,6.78,center(6.78)-.23,.81,-1.02,WATER-.15)
put(82,-6.21,center(-6.21)+.24,.91,1.9,WATER-.16)
for x,y,sc,r in [(-7.76,6.24,.96,-.85),(2.95,7.0,1.04,.53),(7.94,5.35,.82,-.15),(-10.59,4.23,.72,.29)]:put(164,x,y,sc,r)
for x,y,sc,r in [(-10.10,-2.23,.83,-.1),(9.61,-.43,1.14,.42)]:put(169,x,y,sc,r)
for x,y,sc,r in [(-8.12,-6.70,1.02,.18),(.11,-7.85,.83,-.58),(7.36,-4.96,.95,-.34),(-1.91,6.32,.91,.74)]:put(8,x,y,sc,r)
for x,y,sc,r in [(-2.55,-.21,.85,-1.1),(-6.42,-1.39,.82,-1.1),(1.4,1.98,.84,-.78),(6.00,.45,.82,-1.7),(-4.24,-6.60,.82,-1.78)]:
    put('villager',x,y,sc,r)
put('dog',-2.46,-1.13,1.08,-.95)
valley.districts(put,center,width,WATER)
region.populate(put,center,width,WATER)
market_jobs=region.workers(put)
(ROOT/'source'/'market-jobs.json').write_text(json.dumps(market_jobs,indent=2,ensure_ascii=False)+'\n')
for design in json.loads((ROOT/'source'/'designs.json').read_text()):
    if 'site' in design:
        x,y,z=design['site'];put(design['number'],x,y,yaw=design['yaw'],z=z)
assert len(set(k for k,*_ in layout))==200
# Continuous packed-earth paths end at doors, the ramp and both bridgeheads.
routes=[
([(-9.0,2.35),(-7.1,1.74),(-5.0,.70),(-3.05,.51),(-1.7,1.28),(.56,1.61),(1.05,1.87)],.44),
([(-6.95,-1.64),(-5.79,-1.40),(-4.49,-.87),(-3.04,.20)],.36),
([(-1.77,1.22),(-1.89,.25),(-1.61,-1.13),(-.92,-1.59)],.38),
([(.65,1.50),(2.24,1.77),(3.38,1.35),(4.19,.45),(3.83,-.40),(3.65,center(bridge_x)+1.96)],.52),
([(4.15,.47),(5.02,.47),(5.73,.94),(7.28,1.74),(7.97,2.61)],.38),
([(5.84,1.31),(7.08,2.24),(7.29,3.52),(7.70,3.89)],.32),
([(-6.02,4.16),(-6.20,4.93),(-5.50,5.0),(-4.69,4.83)],.30),
([(3.62,center(bridge_x)-1.98),(3.41,-5.18),(2.35,-5.58),(.25,-5.52),(-2.25,-5.56),(-4.12,-6.23),(-5.32,-6.08)],.44),
([(3.45,-5.15),(3.87,-6.45),(4.43,-7.29),(5.30,-7.51),(5.72,-7.36)],.32)]
routes.extend(valley.paths+region.paths)
def smooth_path(nodes):
    src=[Vector(a) for a in nodes];out=[]
    for i in range(len(src)-1):
        a=src[max(0,i-1)];b=src[i];c=src[i+1];d=src[min(len(src)-1,i+2)]
        for j in range(5):
            t=j/5;out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return out+[src[-1]]
segments=[]
for nodes,w in routes:
    pp=smooth_path(nodes)
    for a,b in zip(pp,pp[1:]):
        u=b.x-a.x;v=b.y-a.y
        segments.append((a.x,a.y,u,v,u*u+v*v,w))
def pathdist(x,y):
    best=6
    for a,b,u,v,l,w in segments:
        if abs(x-a)>2 or abs(y-b)>2:continue
        t=max(0,min(1,((x-a)*u+(y-b)*v)/l))
        best=min(best,math.hypot(x-a-t*u,y-b-t*v)-w)
    for a,b,w in pads:best=min(best,math.hypot(x-a,y-b)-w)
    return best
def fieldnoise(x,y):return noise.noise_vector(Vector((x*.66,y*.66,1.78)))[1]
def groundcol(x,y,z):
    n=fieldnoise(x,y);p=noise.noise_vector(Vector((x*.18,y*.18,.2)))[0]
    d=pathdist(x,y)+n*.23
    if z<.01:return 'b3aa80' if z<-.1 else 'bbae83'
    if z<.12:return 'b6ac78' if n>-.2 else 'aca36e'
    if d<0:return 'c5a477' if n>.13 else 'c9ad80' if p>.10 else 'c0a175'
    if d<.23:return 'b6ab79' if n>-.1 else 'b9ae7c'
    return ['95a674','9cae79','a4af77','abb57f'][max(0,min(3,int(1.6+2.7*n+1.2*p)))]
section('Terrain • meadow, paths and bank terraces')
step=.28;cells={}
for i in range(-166,167):
    for j in range(-120,121):
        x=(i+.5)*step;y=(j+.5)*step
        if onisland(x,y):cells[i,j]=elevation(x,y)
for (i,j),z in cells.items():
    x=i*step;y=j*step
    corners=[(x,y),(x+step,y),(x+step,y+step),(x,y+step)]
    face([(*p,z) for p in corners],groundcol(x+step*.5,y+step*.5,z))
    for k,key in enumerate([(i,j-1),(i+1,j),(i,j+1),(i-1,j)]):
        nz=cells.get(key,-.94)
        if nz>=z:continue
        a,b=corners[k],corners[(k+1)%4]
        cuts=sorted(set([nz,z]+[h for h in (-.76,-.39,.045,.13) if nz<h<z]))
        for h,H in zip(cuts,cuts[1:]):
            c='a98768' if H<=-.70 else 'b69b75' if H<=-.38 else 'c2ac82' if H<=.046 else 'a09c6e' if H<=.131 else '9ea774'
            face([(*a,h),(*b,h),(*b,H),(*a,H)],c)
section('Water • mineral shallows and current')
for (i,j),z in cells.items():
    if z>=WATER:continue
    x=i*step;y=j*step;d=stream(x+step*.5,y+step*.5);n=fieldnoise(x*.60,y*.8)
    c='89b9a8' if d>-.18 else '78b2a6' if d>-.38 else '65a59c' if d>-.69 else ('5a9b94' if n>.14 else '609f98')
    face([(x,y,WATER),(x+step,y,WATER),(x+step,y+step,WATER),(x,y+step,WATER)],c)
    for k,(di,dj) in enumerate([(0,-1),(1,0),(0,1),(-1,0)]):
        if (i+di,j+dj) not in cells:
            a,b=[[(x,y),(x+step,y)],[(x+step,y),(x+step,y+step)],[(x+step,y+step),(x,y+step)],[(x,y+step),(x,y)]][k]
            face([(*a,z),(*b,z),(*b,WATER),(*a,WATER)],'61a49d')
for _ in range(880):
    x=random.uniform(-41,41);y=center(x)+random.uniform(-1,1)*width(x)
    if stream(x,y)>-.19 or not onisland(x,y):continue
    l=random.uniform(.055,.29);w=random.uniform(.009,.028);dz=WATER+.004
    if not onisland(x+l,y):continue
    face([(x-l*.5,y,dz),(x+l*.38,y,dz),(x+l*.50,y+w,dz),(x-l*.28,y+w,dz)],random.choice(['91bfb0','a1c9b8','7eb2a6']))
section('Terrain • bank stones and meadow tufts')
for i in range(9300):
    x=random.uniform(-43,43);y=random.uniform(-30,30)
    if not onisland(x,y):continue
    z=elevation(x,y);d=pathdist(x,y)
    if d<.27 or z<.03:continue
    if any(math.hypot(x-X,y-Y)<sc*(1.24 if k in (61,3,4,63) else .65) for k,X,Y,_,sc,_ in layout if k in (61,3,35,92,95,4,63)):continue
    if noise.noise_vector(Vector((1.07*x,.82*y,3.4)))[0]<.11:continue
    for _ in range(random.randint(2,6)):
        xx=x+random.uniform(-.13,.13);yy=y+random.uniform(-.11,.11);h=random.uniform(.045,.19);w=random.uniform(.015,.034)
        beam((xx,yy,z),(xx+w*1.06,yy+.012,z+h),w,w*.89,random.choice(['839454','899754','a7a35c','a5ae69']),0)
    if i%13==0 and z>=DRY:
        col=random.choice(['dbd2a5','cfbc98','b8a9bb'])
        box(x,y,z+.11,.056,.052,.028,col,.006)
for i in range(280):
    x=random.uniform(-41,41);side=random.choice([-1,1]);y=center(x)+side*(width(x)+random.uniform(-.18,.22))
    if not onisland(x,y) or abs(x-bridge_x)<.9 or abs(x-dx)<1.2:continue
    if fieldnoise(x*.58,y*.58)<-.03:continue
    r=random.uniform(.05,.20);z=elevation(x,y)
    stone(x,y,max(z,WATER-.069),r,r*.75,r*.75,random.choice(['8f9889','a6a494','9c9b86']),7)
# Dock piles reach below the waterline.
for fx in (-1.01,0,1.07):
    for fy in (-.49,.43):
        angle=pi-.06;X=dx+1.04*(fx*cos(angle)-fy*sin(angle));Y=dy+1.04*(fx*sin(angle)+fy*cos(angle))
        box(X,Y,-.15,.124,.142,.51,'78583e')
ground=art.prep_mesh()
# Palette is shared by static surfaces and sourced catalogue meshes.
mat=ground[0].data.materials[0]
catalog={}
for k in dict.fromkeys(row[0] for row in layout):
    file=next((ROOT/'models').glob(f'{k:03d}-*.glb')) if isinstance(k,int) else BASE/'models'/f'{k}.glb'
    bpy.ops.import_scene.gltf(filepath=str(file))
    imported=list(bpy.context.selected_objects)
    meshes=[o for o in imported if o.type=='MESH']
    assert len(meshes)==1,(file,len(meshes))
    ob=meshes[0];m=ob.data
    # glTF importer stores vertex colour in its own standard colour attribute.
    m.color_attributes.active_color.name='Palette'
    m.materials.clear();m.materials.append(mat)
    m.name=file.stem;m.use_fake_user=True;catalog[k]=m
    for o in imported:bpy.data.objects.remove(o,do_unlink=True)
resident_id=0
for i,(key,x,y,z,sc,rot) in enumerate(layout):
    ob=bpy.data.objects.new(f'{key} • {i:02d}',catalog[key]);s.collection.objects.link(ob)
    if key=="villager":
        ob["residentId"]=resident_id;resident_id+=1
    ob.location=(x,y,z);ob.rotation_euler.z=rot;ob.scale=(sc,sc,sc)
# Store one reusable mesh for every element type, including duplicates such as sheep.
for ob in s.objects:ob.select_set(ob.type=='MESH')
bpy.ops.export_scene.gltf(filepath=str(ROOT/'hamlet.glb'),use_selection=True,export_format='GLB',export_texcoords=False,export_yup=True,export_extras=True,export_attributes=True)
s.world=bpy.data.worlds.new('Valley skylight');s.world.use_nodes=True
bg=s.world.node_tree.nodes['Background'];bg.inputs['Color'].default_value=(.81,.90,1,1);bg.inputs['Strength'].default_value=.55
sun=bpy.data.lights.new('Afternoon sun','SUN');sun.energy=2.39;sun.angle=math.radians(8);sun.color=(1,.945,.83)
o=bpy.data.objects.new(sun.name,sun);s.collection.objects.link(o);o.rotation_euler=Vector((.82,.66,-1.32)).to_track_quat('-Z','Y').to_euler()
art.area('Soft fill',(-7,-12,13),850,10,(.80,.9,1))
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.945));floor=bpy.context.object;floor.name='Studio floor'
fm=bpy.data.materials.new('Museum paper');fm.use_nodes=True;sh=fm.node_tree.nodes.get('Principled BSDF');sh.inputs['Base Color'].default_value=(*art.rgb('e6ddc9'),1);sh.inputs['Emission Color'].default_value=(*art.rgb('e7dfd0'),1);sh.inputs['Emission Strength'].default_value=.20;floor.data.materials.append(fm)
cd=bpy.data.cameras.new('Village views');cd.type='ORTHO';cam=bpy.data.objects.new('Village camera',cd);s.collection.objects.link(cam);s.camera=cam
s.render.engine='CYCLES';s.cycles.samples=24;s.cycles.use_denoising=True;s.cycles.max_bounces=5;s.view_settings.view_transform='Khronos PBR Neutral'
def render(label,target,direction,scale,w,h,samples):
    t=Vector(target);d=Vector(direction).normalized()
    cam.location=t+d*38;cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=scale
    s.render.resolution_x=w;s.render.resolution_y=h;s.render.resolution_percentage=100;s.cycles.samples=samples
    s.render.filepath=str(ROOT/'renders'/f'{label}.png')
    return t
def save_view():
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                v=area.spaces.active;v.region_3d.view_rotation=cam.rotation_euler.to_quaternion();v.region_3d.view_location=(0,0,.65);v.region_3d.view_distance=88;v.region_3d.view_perspective='ORTHO';v.shading.color_type='VERTEX';v.overlay.show_overlays=False
    for ob in bpy.context.selected_objects:ob.select_set(False)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'溪湾村.blend'),compress=True)
quick='draft' in sys.argv
render('draft' if quick else 'village',(-.28,.15,.80),(-7.5,-25.0,20.5),91.0,1150 if quick else 2600,790 if quick else 1700,6 if quick else 20)
if not quick:save_view()
bpy.ops.render.render(write_still=True)
if not quick:
    for label,target,d,scale in [('workshops',(-3.08,2.0,1.04),(-2.5,-12,5.95),15.3),('waterfront',(1.28,-3.27,.35),(-5.9,-14,7.5),13.0),('kiln-yard',(5.90,2.80,1.02),(4.1,-12,5.9),10.6)]+valley.views+region.views:
        render(label,target,d,scale,1500,960,16);bpy.ops.render.render(write_still=True)
(ROOT/'source'/'placement.json').write_text(json.dumps(layout,ensure_ascii=False))
