"""Industrial production lines with metre-scale UVs and baked contact shading."""
import gzip
import json
import math
import sys
import tempfile
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True
from meshkit import Mesh
from works import arch, gable, hall, railing


def legs(m, xs, ys, h, colour='iron'):
    for x in xs:
        for y in ys:
            m.box(x,y,0,1.4,1.4,.45,'stone')
            m.beam((x,y,.45),(x,y,h),.52,colour)
    for a,b in zip(xs,xs[1:]):
        for y in ys:
            m.beam((a,y,.52),(b,y,h-.3),.22,colour)
            m.beam((a,y,h-.3),(b,y,.52),.22,colour)


def stack(m,x,y,h,r):
    m.lathe(x,y,[(0,r*1.35),(1.4,r*1.35),(2,r),(h-1,r*.62),(h-.85,r*.77),(h,r*.77)],'kiln')
    for z in (h*.48,h*.81):m.lathe(x,y,[(z,r*(1-.38*z/h)+.05),(z+.22,r*(1-.38*z/h)+.05)],'black')


def conveyor(m,x0,x1,y,z0,z1):
    for side in (-1,1):
        v=y+side*1.45
        m.beam((x0,v,z0),(x1,v,z1),.34,'oxide')
        m.beam((x0,v,z0+2.3),(x1,v,z1+2.3),.27,'iron')
        for i in range(8):
            x=x0+(x1-x0)*i/8;z=z0+(z1-z0)*i/8
            m.beam((x,v,z),(x+(x1-x0)/8,v,z+(z1-z0)/8+2.3),.16,'iron')
    m.beam((x0,y,z0+.1),(x1,y,z1+.1),2.7,'black',.28)
    for x,z in [(x0,z0),(x1,z1)]:
        def roller(q):
            q.tube((0,-1.54,0),(0,1.54,0),.52,'iron',n=12)
            q.box(.23,-1.56,0,.36,.11,.12,'ochre')
        m.joint('flywheel',(x,y,z+.04),roller)


def coal_screen(m):
    legs(m,[-10,-3,4,10],[-5,5],8)
    for x,z in [(-6,8),(2,11),(7,14)]:
        m.box(x,0,z,9.3,10,4.6,'roof');gable(m,x,0,z+4.6,10,10.8,1.6,'oxide')
        for a in (-2.6,0,2.6):m.box(x+a,-5.04,z+1,1.8,.13,1.62,'glass')
    conveyor(m,-17,-6,0,1.3,10)


def coal_battery(m):
    legs(m,[-7,0,7],[-3.5,3.5],8)
    for x in (-6,0,6):
        m.lathe(x,0,[(3.2,.85),(7.5,3.3),(15,3.3),(16.1,2.6)],'iron',20)
        for z in (8,11,14.5):m.lathe(x,0,[(z,3.38),(z+.22,3.38)],'oxide',20)
    m.box(0,0,16.15,19,2.35,.35,'steel');railing(m,(-9,-1.1,16.5),(9,-1.1,16.5))


def coal_tipple(m):
    legs(m,[-10,0,10],[-4.6,4.6],14,'oxide')
    conveyor(m,-14,10,0,5,15)
    m.box(8,0,13.2,5.6,7.5,5.5,'roof');gable(m,8,0,18.7,6.3,8.1,1.3)
    m.lathe(7,0,[(4.8,.78),(13.6,3.3)],'black',4)


def textile_card(m):
    for i in range(4):
        x=-10.5+i*7
        hall(m,x,0,7,13,5.1+i*.25,saw=True)
    m.box(-10,6.9,0,6,3.7,12,'brick')
    m.lathe(-10,6.9,[(12,3.55),(14.4,3.55),(15.8,1.1)],'teal',20)


def textile_bleach(m):
    hall(m,0,4,24,6.4,5.6)
    for x in (-8,0,8):
        m.lathe(x,-4,[(0,2.8),(.65,3),(3.1,3),(3.3,2.85)],'wood',20)
        for h in (.8,2.5):m.lathe(x,-4,[(h,3.07),(h+.18,3.07)],'iron',20)
    m.tube((-10,1,4),(10,1,4),.38,'oxide')
    for x in (-8,0,8):
        m.tube((x,1,4),(x,-3.9,4),.2,'iron')
        def stirrer(q):
            q.tube((0,0,0),(0,0,.61),.16,'iron')
            q.beam((-2.11,0,0),(2.11,0,0),.23,'wood')
            for side in (-1,1):q.box(side*1.9,0,-.31,.48,.24,.58,'ochre')
        m.joint('vatPaddle',(x,-4,3.36),stirrer)


def textile_press(m):
    legs(m,[-8,1,8],[-4,4],10)
    gable(m,0,0,10.15,21,12,2.9,'teal')
    for x in (-6,5):
        m.box(x,0,.1,5.2,4.4,.6,'stone')
        for u in (-2,2):m.box(x+u,0,.68,.52,4.1,7.6,'iron')
        m.box(x,0,6.65,5.3,4.2,1.15,'oxide')
        def head(q):
            q.tube((0,0,0),(0,0,3.3),.86,'steel');q.box(0,0,-.36,3.6,3.3,.48,'iron')
        m.joint('pressHead',(x,0,4.1),head)
        for y in (-.9,.9):m.box(x,y,.72,3.2,1.55,2.1,'buff')


def power_intake(m):
    hall(m,-3,0,18,12,8)
    for x in (-7,0,8):
        m.tube((x,-1,4.5),(x,-7.5,4.5),1.35,'teal',n=20)
        m.tube((x,-7.5,4.5),(x,-9,.4),1.35,'teal',n=20)
    def pump(q):
        q.tube((0,0,-.75),(0,0,.88),.36,'steel')
        q.box(0,0,.82,2,.57,.37,'ochre')
    for x in (-7,0,8):m.joint('pumpRam',(x,-8.0,5.05),pump)
    stack(m,8,3,19,1.45)


def power_turbine(m):
    legs(m,[-12,0,12],[-6,6],11)
    gable(m,0,0,11,28,15,4,'zinc')
    for x in (-7,3):
        m.box(x,0,0,7.7,7,1.1,'stone')
        m.tube((x-3,0,3.8),(x+3,0,3.8),2.85,'teal',n=24)
        for off in (-2,1):m.tube((x+off,0,3.8),(x+off+.35,0,3.8),2.96,'steel',n=24)
        def coupling(q):
            q.tube((0,0,0),(1.08,0,0),1.23,'steel',n=16)
            for i in range(6):
                angle=i*math.pi/3
                q.tube((1.04,.91*math.cos(angle),.91*math.sin(angle)),(1.20,.91*math.cos(angle),.91*math.sin(angle)),.13,'oxide',n=6)
        m.joint('turbine',(x+3,0,3.8),coupling)


def power_switch(m):
    for x in (-8,0,8):
        legs(m,[x-2.8,x+2.8],[-3.9,3.9],13)
        m.box(x,0,12.6,6.6,9,1.0,'oxide');m.box(x,0,.2,4.6,6,4.1,'teal')
        for y in (-3,0,3):
            m.lathe(x,y,[(13.5,.32),(14,.64),(14.3,.28),(14.7,.64),(15,.25)],'cream',12)
    for y in (-3,0,3):m.tube((-8,y,15),(8,y,15),.075,'black')


def glass_batch(m):
    for x,y,h in [(-7,-3,13),(0,-3,16),(7,-3,13),(-3.5,4,18),(3.5,4,18)]:
        m.lathe(x,y,[(0,2.9),(.6,3.2),(h-1.5,3.2),(h,.38)],'buff',20)
        for z in (3,h*.62):m.lathe(x,y,[(z,3.25),(z+.22,3.25)],'iron',20)


def glass_lehr(m):
    m.box(0,0,0,32,9,1,'stone')
    for i in range(7):
        x=-13.5+i*4.5;m.box(x,0,1,4.4,8,3.3,'kiln')
        gable(m,x,0,4.3,4.35,8.4,1.3,'brick')
        arch(m,x,-4.12,1.1,2.42,2.5,lit=True)
    for x in (-12,0,12):stack(m,x,3.15,11,1)


def glass_crating(m):
    legs(m,[-10,0,10],[-5.2,5.2],8,'wood')
    gable(m,0,0,8,25,13,3.5,'slate')
    for x in (-7,0,7):
        for y in (-2.9,2.5):
            m.box(x,y,.16,4.5,3,2.55,'wood');m.box(x,y-1.53,.3,3.1,.1,2.15,'glass')
            m.beam((x-2.3,y-1.64,.23),(x+2.3,y-1.64,2.7),.18,'wood')


def loco_roundhouse(m):
    # Five radial engine stalls share an open turntable apron.
    for i in range(5):
        a=math.radians(-54+i*27);dx,dy=math.sin(a),math.cos(a)
        left=(dx*6.5-dy*2.2,dy*6.5+dx*2.2-6);right=(dx*6.5+dy*2.2,dy*6.5-dx*2.2-6)
        outerL=(dx*19-dy*4.1,dy*19+dx*4.1-6);outerR=(dx*19+dy*4.1,dy*19-dx*4.1-6)
        for p,q in [(left,outerL),(outerL,outerR),(outerR,right)]:
            m.face([(*p,0),(*q,0),(*q,7.6),(*p,7.6)],'brick')
        m.face([(*left,6.9),(*right,6.9),(*outerR,8.6),(*outerL,8.6)],'slate')
        m.beam((*left,0),(*left,7.2),.45,'cream')
        m.beam((*left,7),(*right,7),.5,'iron')
    m.lathe(0,-6,[(0,5.8),(.4,5.8)],'ballast',36);m.joint('turntable',(0,-6,.42),lambda q:q.box(0,0,0,10.8,2,.3,'iron'))


def loco_wheel(m):
    hall(m,0,3.3,26,8,7,True)
    for x in (-8,0,8):
        m.box(x,-4,0,5,4,.9,'stone')
        m.tube((x,-5.5,3.3),(x,-2.5,3.3),.35,'iron')
        for y in (-4.9,-3.2):
            def disc(q):
                q.tube((0,0,0),(0,.3,0),2.35,'oxide',n=24)
                q.box(1.12,-.055,0,1.80,.10,.22,'steel')
            m.joint('flywheel',(x,y,3.3),disc)


def loco_lift(m):
    for x in (-9,9):
        for y in (-5,5):m.beam((x,y,0),(x,y*.75,12),.8,'iron')
        m.beam((x,-5,10),(x,5,10),.8,'oxide')
    for y in (-3.8,3.8):
        m.beam((-11,y,12),(11,y,12),.84,'oxide')
        for i in range(8):m.beam((-10+i*2.5,y,11.5),(-7.5+i*2.5,y,13.35),.23,'iron')
        m.beam((-11,y,13.5),(11,y,13.5),.35,'iron')
    m.joint('pipeSling',(0,0,4.5),lambda q:q.tube((-5,0,0),(5,0,0),1.93,'black',n=24))
    for x in (-3,3):m.joint('shopChain',(x,0,12),lambda q:q.tube((0,0,0),(0,0,-6.5),.12,'steel'))


def coke_quench(m):
    legs(m,[-6,6],[-4.5,4.5],6)
    m.lathe(0,0,[(5.5,7.1),(9.2,6.8),(17,4),(23,4.7)],'wood',4)
    for h,r in [(8,7.1),(13,5.8),(18,4.2),(21.5,4.6)]:m.lathe(0,0,[(h,r),(h+.4,r)],'iron',4)
    m.tube((-10,-2,2),(-5,-2,13),.67,'oxide')
    for x in (-4,4):m.beam((x,-4.5,0),(x,4.5,0),.19,'iron')
    def cart(q):
        q.box(0,0,.23,6.2,3.55,1.8,'iron')
        q.lathe(0,0,[(1.91,1.9),(2.45,.61)],'coal',8)
    m.joint('quenchCart',(0,0,.25),cart)


def coke_columns(m):
    for x,h in [(-7,15),(0,22),(7,18)]:
        m.lathe(x,0,[(0,2.8),(.8,2.8),(2,2),(h-1,2),(h,1.4)],'teal',24)
        for z in (5,10,h-2):
            m.lathe(x,0,[(z,2.6),(z+.25,2.6)],'iron',24)
        m.tube((x,-2,1),(x,-2,h),.19,'oxide')
    m.tube((-7,0,12),(7,0,12),.47,'iron')


def coke_tank(m):
    for x,y in [(-6,0),(5,2)]:
        m.lathe(x,y,[(0,4.8),(.4,5),(8.9,5),(9.4,4.6),(10.6,.45)],'oxide',32)
        for z in (2.6,5.2,8.2):m.lathe(x,y,[(z,5.07),(z+.16,5.07)],'iron',32)
    for y in (-4.8,-6.5):m.tube((-12,y,1.22),(12,y,1.22),.41,'black')


def platform(m):
    m.box(0,0,0,18,5,1.18,'stone');m.box(0,0,1.18,18.4,5.2,.16,'wood')
    for x in (-7,0,7):
        m.box(x,1.8,1.3,.36,.36,4.65,'iron')
        m.beam((x,1.8,5.5),(x,-1.9,6.2),.29,'oxide')
    gable(m,0,0,6.25,20,6.8,1.1,'roof')


def wagon(m):
    m.box(0,0,.67,6.45,2.02,.42,'iron');m.box(0,0,1.09,6.52,2.22,.13,'wood')
    for x in (-2.31,2.31):
        for y in (-.77,.77):m.tube((x,y-.10,.35),(x,y+.10,.35),.35,'black',n=16)
        end=1 if x>0 else -1
        m.box(x+end*.21,0,1.23,1.30,1.62,.77,'bottle')
        m.box(x+end*.21,0,2,1.30,1.62,.48,'glass')
        m.box(x+end*.21,0,2.48,1.49,1.87,.15,'roof')
        m.box(x+end*.9,0,1.77,.1,.40,.27,'lit')


def quay(m):
    m.box(0,0,-3.5,24,3.8,4.0,'stone');m.box(0,0,.48,25,5.4,.25,'pave')
    for x in (-10,-5,0,5,10):
        m.box(x,-2.16,-2,.45,.52,2.7,'wood');m.lathe(x,-1.55,[(.75,.27),(1.12,.2),(1.25,.36)],'black',12)


def gantry(m):
    # The suspended trolley runs from the flat motor's centre to the quayward platform.
    for x in (-2.7,2.7):
        for y in (-2.75,7.4):
            m.box(x,y,0,1.0,1.0,.36,'stone')
            m.beam((x,y,.36),(x,y,7.9),.39,'iron')
        m.beam((x,-3.35,7.38),(x,8.0,7.38),.40,'oxide',.52)
        m.beam((x,-3.35,8.52),(x,8.0,8.52),.28,'iron')
        for i in range(6):
            y=-3.2+i*1.84
            m.beam((x,y,7.62),(x,y+1.8,8.42),.18,'oxide')
    for y in (-2.75,7.4):
        m.beam((-2.7,y,7.9),(2.7,y,7.9),.35,'iron')
    m.box(-3.7,6.6,5.6,2.6,2.55,1.96,'teal');gable(m,-3.7,6.6,7.56,3.05,2.9,.65)


MODELS = {
    'coal_screen':coal_screen,'coal_battery':coal_battery,'coal_tipple':coal_tipple,
    'textile_card':textile_card,'textile_bleach':textile_bleach,'textile_press':textile_press,
    'power_intake':power_intake,'power_turbine':power_turbine,'power_switch':power_switch,
    'glass_batch':glass_batch,'glass_lehr':glass_lehr,'glass_crating':glass_crating,
    'loco_roundhouse':loco_roundhouse,'loco_wheel':loco_wheel,'loco_lift':loco_lift,
    'coke_quench':coke_quench,'coke_columns':coke_columns,'coke_tank':coke_tank,
    'process_platform':platform,'process_motor':wagon,'process_quay':quay,'process_hoist':gantry
}


def export():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    for key,draw in MODELS.items():
        m=Mesh('IW_'+key);draw(m);m.finish(building=key != 'process_motor')
    bpy.context.view_layer.update()
    extents={}
    for key in MODELS:
        obj=bpy.data.objects['IW_'+key]
        points=[obj.matrix_world @ Vector(p) for p in obj.bound_box]
        extents[key]=[round(fn(p[i] for p in points),3) for fn,i in [(min,0),(min,1),(max,0),(max,1)]]
    (ROOT/'process-footprints.json').write_text(json.dumps(extents,sort_keys=True,separators=(',',':'))+'\n')
    with tempfile.TemporaryDirectory() as folder:
        path=Path(folder)/'works.glb'
        bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_animations=False,
            export_yup=True,export_extras=True,export_image_format='NONE',export_vertex_color='ACTIVE')
        (ROOT/'process-works.glb.gz').write_bytes(gzip.compress(path.read_bytes(),mtime=0))


if __name__=='__main__':export()
