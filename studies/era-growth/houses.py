"""Bake 21 primitive homes, each with an authored plan, roof construction and entrance."""
from pathlib import Path
import bpy, json, math, random
from mathutils import Vector
from math import sin, cos, pi

ROOT=Path(__file__).resolve().parent
# key, name, roof, wall, width, depth, height to eaves, entrance or annex
DESIGNS=[
 ('hearth-round','烟孔围炉屋','cone','wattle',3.3,3.1,1.35,'hood'),
 ('granite-ring','环石草庐','cone','stone',3.7,3.4,1.05,'porch'),
 ('reed-bell','苇束钟顶屋','bell','reed',2.9,2.8,1.05,'rack'),
 ('clay-beehive','泥砌蜂巢居','dome','clay',3.1,3.0,.70,'vault'),
 ('hide-drum','鼓壁皮顶帐屋','hip','hide',3.3,2.9,1.65,'windbreak'),
 ('fork-pole','叉木人字草舍','gable','wattle',3.0,3.8,.85,'hood'),
 ('split-log','劈木山墙屋','gable','log',3.4,3.3,1.45,'porch'),
 ('loft-eaves','高阁悬檐屋','gable','reed',3.1,3.1,1.85,'loft'),
 ('stepped-sod','阶壁草皮屋','turf','stone',3.7,3.2,1.12,'side'),
 ('bank-vault','岸丘券顶居','arch','clay',2.7,3.7,.64,'vault'),
 ('reed-tunnel','拱肋苇席长屋','arch','reed',3.1,4.6,.65,'rack'),
 ('twin-gables','双脊合院','twin','wattle',4.6,3.0,1.35,'court'),
 ('kin-court','曲廊双室屋','pair','clay',4.5,2.7,1.2,'court'),
 ('ridge-porch','偏厦廊居','lean','log',3.6,3.4,1.64,'side'),
 ('willow-bower','柳编穹居','dome','wattle',2.9,3.0,.82,'windbreak'),
 ('winter-lodge','厚苫冬居','hip','stone',3.55,3.7,1.0,'vault'),
 ('raised-walk','木桩沿廊水屋','hip','reed',3.4,3.1,1.35,'steps'),
 ('bark-stilt','树皮高台居','gable','bark',2.8,3.5,1.18,'steps'),
 ('ridge-fork','分叉长脊屋','gable','clay',3.5,4.2,1.36,'endroom'),
 ('brush-pocket','围篱半坡居','lean','bark',3.3,2.8,1.44,'windbreak'),
 ('moss-cap','青苔石脚居','turf','stone',3.2,2.8,1.34,'porch'),
]
# Use the original hamlet's sRGB palette, converted to linear vertex colours for glTF.
def linear(hex_color):
    rgb=[int(hex_color[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb)

colors={k:linear(v) for k,v in {
    'wood':'994f34','dark':'53382a','bind':'bc9456','wattle':'b8854d','log':'8c5739',
    'clay':'b86c45','stone':'9b9982','hide':'cca578','reed':'c49b49','bark':'865236',
    'straw':'d7a448','sod':'879246','cedar':'8a5234','sedge':'ada150','earth':'b6744d',
    'osier':'968249','umber':'926b42','pale-hide':'ddc4a0','gold-reed':'d9a640'
}.items()}
roof_materials={
    'hearth-round':'gold-reed','granite-ring':'umber','reed-bell':'sedge','clay-beehive':'earth',
    'hide-drum':'pale-hide','fork-pole':'straw','split-log':'cedar','loft-eaves':'sedge',
    'stepped-sod':'sod','bank-vault':'earth','reed-tunnel':'reed','twin-gables':'cedar',
    'kin-court':'gold-reed','ridge-porch':'bark','willow-bower':'osier','winter-lodge':'umber',
    'raised-walk':'reed','bark-stilt':'bark','ridge-fork':'gold-reed','brush-pocket':'osier','moss-cap':'sod'
}
def face(points,material):
    start=len(verts); verts.extend(points); faces.append(list(range(start,len(verts))))
    tint=rng.uniform(.88,1.08)
    paints.extend([tuple(min(1,v*tint) for v in colors[material])+(1,)]*len(points))
def beam(a,b,rad,mat='wood',sides=6):
    a,b=Vector(a),Vector(b); axis=(b-a).normalized()
    u=axis.cross(Vector((1,0,0)) if abs(axis.x)<.8 else Vector((0,1,0))).normalized()*rad
    v=axis.cross(u)
    ring=[u*cos(i*2*pi/sides)+v*sin(i*2*pi/sides) for i in range(sides)]
    for i,r in enumerate(ring):
        next_r=ring[(i+1)%sides]
        face([a+r,a+next_r,b+next_r,b+r],mat)
    face([a+r for r in reversed(ring)],mat);face([b+r for r in ring],mat)
def build(x,y,w,d,base,h,roof,wall):
    z=base+h
    round_plan=roof in ('cone','bell','dome')
    if round_plan:
        # Door faces -Y. Wall boards and horizontal withies terminate at the jambs.
        count=20
        ring=[(x+.5*w*cos(-pi/2+2*pi*i/count),y+.5*d*sin(-pi/2+2*pi*i/count)) for i in range(count)]
    else:
        ring=[(x-w/2,y-d/2),(x-.44,y-d/2),(x+.44,y-d/2),(x+w/2,y-d/2),(x+w/2,y+d/2),(x-w/2,y+d/2)]
    for i,p in enumerate(ring):
        q=ring[(i+1)%len(ring)]
        if i in ((0,len(ring)-1) if round_plan else (1,)): continue
        face([(*p,base),(*q,base),(*q,z),(*p,z)],wall)
        length=math.dist(p,q); n=max(1,round(length/.37))
        for j in range(n):
            t=j/n; px=p[0]+t*(q[0]-p[0]); py=p[1]+t*(q[1]-p[1])
            beam((px,py,base),(px,py,z+.04),.039 if wall!='bark' else .07,'wood')
        for j in range(1,max(2,round(h/(.23 if wall in ('stone','log') else .33)))):
            zz=base+j*h/max(2,round(h/(.23 if wall in ('stone','log') else .33)))
            beam((*p,zz),(*q,zz),.078 if wall in ('stone','log') else .033,wall)
    def cover(rows,mat):
        # Each strip overlaps its neighbour; exposed reed ends and battens follow the roof pitch.
        for r0,r1 in zip(rows,rows[1:]):
            for j in range(len(r0)-1):
                face([r0[j],r0[j+1],r1[j+1],r1[j]],mat)
        for row in (rows[:-1:3] if mat not in ('earth','sod') else []):
            for a,b in zip(row,row[1:]):beam(a,b,.035,'bind',5)
    mat=roof_materials[house_key]
    if round_plan:
        layers=8; rings=[]
        for j in range(layers+1):
            t=j/layers
            f=(1-t*.94) if roof=='cone' else (1-.93*t**1.65) if roof=='dome' else (1-.90*t)**1.6
            rings.append([(x+(w*.5+.24)*f*cos(a*2*pi/32),y+(d*.5+.22)*f*sin(a*2*pi/32),z-.1+t*w*.53) for a in range(33)])
        cover(rings,mat);face(rings[-1][:-1],'dark')
    else:
        for side in [-1,1]:
            rows=[]
            for j in range(9):
                t=j/8
                if roof=='arch':
                    sx=(w*.5+.18)*cos(t*pi/2); rise=sin(t*pi/2)*w*.48
                else:
                    sx=(w*.5+.22)*(1-t);rise=w*(.34 if roof=='turf' else .48)*t
                if roof=='lean':rise=w*(.47 if side==-1 else .10)*t+(w*.37 if side==1 else 0)
                half=d*.5+.25-(t*.70 if roof=='hip' else 0)
                rows.append([(x+side*sx,y-half+2*half*k/24,z-.10+rise+(.04*sin(k*.7) if j==0 else 0)) for k in range(25)])
            cover(rows,mat)
            for a,b in zip(rows[0][::3],rows[-1][::3]):beam(a,b,.025,'bind',5)
            for end in [0,-1]:
                edge=[r[end] for r in rows];face([*edge,(x,edge[-1][1],z-.11)],wall)
        beam((x,y-d*.5,z+w*.47),(x,y+d*.5,z+w*.47),.085,'wood')
    yf=y-d*.5
    for s in [-1,1]:beam((x+s*.43,yf,base),(x+s*.43,yf,z),.081)
    beam((x-.52,yf,z),(x+.52,yf,z),.085)
    return yf
def make(design):
    global verts,faces,paints,rng,house_key
    key,name,roof,wall,w,d,h,feature=design
    house_key=key; rng=random.Random(key);verts=[];faces=[];paints=[]
    lift=.76 if feature=='steps' else .06
    if lift>.1:
        for x in [-w*.43,0,w*.43]:
            for y in [-d*.43,d*.43]:beam((x,y,0),(x,y,lift),.12)
        for i in range(16):
            x=(i/15-.5)*w
            beam((x,-d*.56,lift),(x,d*.51,lift),w/28,'log')
        for i in range(4):
            y=-d*.56-(i+1)*.22; zz=lift*(1-(i+1)/5)
            beam((-.5,y,zz),(.5,y,zz),.13,'log')
    if roof in ('twin','pair'):
        for j in [-1,1]:build(j*w*.265,j*.25,w*.49,d,lift,h*(1 if j==1 else .86),'gable' if roof=='twin' else 'cone',wall)
    else:build(0,0,w,d,lift,h,roof,wall)
    z=lift+h;yf=-d/2
    if feature in ('porch','hood','vault','side','loft','court'):
        side=feature=='side'; ox=w*.52 if side else 0; oy=0 if side else yf
        wide=1.25 if feature in ('porch','court') else .68; deep=1.40 if feature=='vault' else 1.04
        for s in [-1,1]:
            beam((ox+s*wide,oy-deep,0),(ox+s*wide,oy-deep,z*.72),.073)
            beam((ox+s*wide,oy-deep,z*.72),(ox+s*wide,oy,z),.055)
        face([(ox-wide-.15,oy-deep-.12,z*.72),(ox+wide+.15,oy-deep-.12,z*.72),(ox+wide+.15,oy,z),(ox-wide-.15,oy,z)],'reed')
        for k in range(12):
            x=ox-wide+wide*2*k/11;beam((x,oy,z+.02),(x,oy-deep,z*.72+.02),.028,'bind')
    if feature in ('rack','windbreak','endroom'):
        if feature=='endroom':build(w*.38,d*.30,w*.58,d*.68,lift,h*.72,'hip','bark')
        else:
            for i in range(9):
                x=-w*.36+i*.28;y=yf-.72-.20*sin(i*.4);zz=.68+.17*cos(i*.51)
                beam((x,y,.02),(x,y,zz),.044)
                if i:beam((x-.28,y+.01,.4),(x,y,.4),.055,'bind')
    mesh=bpy.data.meshes.new(key);mesh.from_pydata(verts,[],faces);mesh.update()
    attr=mesh.color_attributes.new(name='Palette',type='FLOAT_COLOR',domain='POINT')
    attr.data.foreach_set('color',[v for c in paints for v in c]);mesh.color_attributes.active_color=attr
    obj=bpy.data.objects.new(key,mesh);bpy.context.collection.objects.link(obj);mesh.materials.append(material)
    bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
    bpy.ops.export_scene.gltf(filepath=str(folder/(key+'.glb')),use_selection=True,export_format='GLB',export_yup=True)
    bpy.data.objects.remove(obj,do_unlink=True);bpy.data.meshes.remove(mesh)
    return dict(id=key,name=name,group='home',site='shore' if feature=='steps' else 'land',model=key+'.glb',collection='new')
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    folder=ROOT/'models';folder.mkdir(exist_ok=True)
    material=bpy.data.materials.new('Village palette');material.use_nodes=True
    material.use_backface_culling=False
    nodes=material.node_tree.nodes;shader=nodes.get('Principled BSDF')
    vertex=nodes.new('ShaderNodeVertexColor');vertex.layer_name='Palette'
    material.node_tree.links.new(vertex.outputs['Color'],shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value=.95
    import sys
    sys.path.insert(0,str(ROOT))
    from inventory import glb_bounds
    rows=[]
    for design in DESIGNS:
        row=make(design);row['bounds']=glb_bounds(folder/row['model']);rows.append(row)
    (ROOT/'catalogs/ancient-houses.json').write_text(json.dumps(rows,ensure_ascii=False,indent=1)+'\n')
