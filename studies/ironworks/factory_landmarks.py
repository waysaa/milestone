"""Full-size production buildings for the mineral railway's terminal works."""
import math
from architecture import cornice, hip, sign, lantern
from works import arch, gable, hall, railing
from meshkit import Mesh


def drive_wheel(m,x,y,z,r):
    def rotor(q):
        for i in range(18):
            a=i*math.tau/18; b=(i+1)*math.tau/18
            tip=(r*math.cos(a),0,r*math.sin(a))
            q.beam(tip,(r*math.cos(b),0,r*math.sin(b)),.24,'oxide')
            if i%3==0:q.beam((0,0,0),tip,.22,'ochre')
        q.tube((0,-.25,0),(0,.35,0),.38,'steel')
    m.joint('flywheel',(x,y,z),rotor)

def cooling_tower(m):
    # An open timber cooling tower with a flared louvred body and wet basin.
    m.box(0,0,0,17.6,15.4,.68,'stone')
    m.box(0,0,.68,16.7,14.5,.09,'teal')
    def fan(q):
        for i in range(5):
            a=i*math.tau/5;c=math.cos(a);s=math.sin(a)
            q.face([(u*c-v*s,u*s+v*c,z) for u,v,z in [(.3,-.17,0),(3.9,-.44,.15),(4,.50,.34),(.4,.32,.14)]],'zinc')
        q.lathe(0,0,[(-.1,.54),(.43,.42)],'iron',12)
    m.joint('roofFan',(0,0,23.29),fan)
    levels=[(.7,7.9,6.8),(4.1,7.4,6.4),(19,4.2,3.7),(23.4,5.4,4.8)]
    for (lo,a,b),(hi,c,d) in zip(levels,levels[1:]):
        for sx in (-1,1):
            for sy in (-1,1):
                m.beam((sx*a,sy*b,lo),(sx*c,sy*d,hi),.4,'wood')
        if lo<1:
            for side in (-1,1):
                for j in range(4):
                    x=-a+j*a/2
                    m.beam((x,side*b,lo),(x+a/2,side*d,hi),.19,'wood')
            continue
        layers=math.ceil((hi-lo)/.8)
        for i in range(layers):
            t=i/layers; x=a+(c-a)*t; y=b+(d-b)*t; z=lo+(hi-lo)*t
            for side in (-1,1):
                m.box(0,side*y,z,x*2,.36,.61,'wood')
                m.box(side*x,0,z,.36,y*2,.61,'wood')
        for side in (-1,1):
            for f in (-1,-.5,0,.5,1):
                m.beam((a*f,side*(b+.22),lo),(c*f,side*(d+.22),hi),.19,'iron')
    for side in (-1,1):
        m.box(0,side*4.9,23.35,11.3,.59,.35,'zinc')
        m.box(side*5.5,0,23.35,.59,9.7,.35,'zinc')


def washery(m):
    for x in (-9,-3,3,9):
        for y in (-5,5):
            m.box(x,y,0,1.5,1.5,.7,'stone')
            m.beam((x,y,.65),(x,y,8.6),.54,'iron')
        m.beam((x,-5,1),(x,5,8.2),.27,'oxide')
    for x in (-6,0,6):m.lathe(x,0,[(2.1,1),(7.8,4.4)],'iron',4)
    for x,z,l,h in [(0,7.8,23,4.2),(-2.4,12,18.2,3.75),(-5.7,15.75,11.6,3.1)]:
        m.box(x,0,z,l,11,h,'roof');gable(m,x,0,z+h,l+.7,11.6,1.85,'slate')
        for i in range(int(l/3)):
            m.box(x-l/2+2+i*3,-5.54,z+1.2,1.92,.12,1.42,'glass')
    for sy in (-1,1):
        m.beam((10,sy*1.35,10),(22,sy*1.35,2.3),.5,'oxide')
        m.beam((10,sy*1.35,12.1),(22,sy*1.35,4.4),.24,'iron')
        for j in range(6):
            x=10+j*2;z=10-j*7.7/6
            m.beam((x,sy*1.35,z),(x+2,sy*1.35,z+.82),.16,'iron')
    m.beam((10,0,10.4),(22,0,2.7),2.7,'black',.28)
    drive_wheel(m,13,-1.5,8.65,1.32)
    sign(m,'COAL WASHERY',.6,-5.69,9,11,.88)


def spinning(m):
    l,w=38,12
    m.box(0,0,0,l+.8,w+.8,.59,'stone');m.box(0,0,.59,l,w,13.6,'brick')
    for floor in range(4):
        z=1.1+floor*3.29
        for i in range(11):
            x=-16.8+i*3.35
            for side in (-1,1):
                m.box(x,side*6.06,z,2.05,.14,2.30,'glass')
                m.box(x,side*6.15,z,.10,.1,2.30,'iron')
                m.box(x,side*6.14,z+1.35,2.1,.1,.10,'iron')
        for side in (-1,1):m.box(0,side*6.12,z-.18,l+.22,.27,.22,'cream')
    drive_wheel(m,-12,-6.48,3.4,2.61)
    cornice(m,0,0,14.18,l,w);hip(m,0,0,14.65,38.9,12.8,2.3)
    x=15.4;y=-6.5;m.box(x,y,0,6.4,5.2,20,'kiln');cornice(m,x,y,19.95,6.4,5.2)
    for z in (2,6.1,10.2,14.3):arch(m,x,y-2.64,z,1.9,2.9)
    hip(m,x,y,20.44,7.35,6.35,4.55,'copper',.20)


def glass_cone(m):
    profile=[(.05,8.8),(.64,9.15),(1.05,8.9),(5.8,8.5),(14,6.2),(26,2.65),(29.1,2.15)]
    m.lathe(0,0,profile,'kiln',40)
    for z,r in [(1.2,9),(5.8,8.6),(14,6.28),(26,2.76),(28.7,2.35)]:
        m.lathe(0,0,[(z,r),(z+.33,r)],'brick',40)
    m.lathe(0,0,[(29.1,2.21),(29.42,2.21)],'soot',40)
    m.box(0,-8.68,.2,2.47,.22,2.71,'lit')
    m.joint('kilnShutter',(0,-8.88,.19),lambda q:q.box(0,0,0,2.55,.18,2.79,'iron'))
    for i in range(8):
        a=i*math.tau/8;c=math.cos(a);s=math.sin(a)
        p=lambda u,z:(8.65*c-u*s,8.65*s+u*c,z)
        m.face([p(-1.35,.1),p(1.35,.1),p(1.35,2.95),p(0,3.95),p(-1.35,2.95)],'black')
        for u in (-1.52,1.52):m.beam(p(u,.2),p(u,3.12),.52,'brick')
        m.beam(p(-1.52,3.12),p(0,4.17),.48,'cream');m.beam(p(0,4.17),p(1.52,3.12),.48,'cream')


def erecting(m):
    for i,(y,w,h) in enumerate([(-8.1,8,6.9),(0,8.2,13.4),(8.1,8,8.7)]):
        hall(m,0,y,36,w,h)
        if i==1:lantern(m,0,y,h+2.18,24,2.4)
        m.box(18.12,y,.22,.18,5.15,h*.7,'iron')
        for j in range(8):m.box(18.26,y-2.39+j*.68,.24,.12,.075,h*.69,'teal')
    drive_wheel(m,-12,-12.16,3.5,2.68)
    sign(m,'ENGINE WORKS',0,-12.25,5.7,14,1)


def coke_ovens(m):
    m.box(0,0,0,34,10,.59,'stone');m.box(0,0,.58,33,9.6,5.65,'kiln')
    for i in range(12):
        x=-15.1+2.74*i
        m.box(x,-4.84,.72,2.13,.23,3.66,'black')
        if i==4:m.joint('kilnShutter',(x,-5.03,1.02),lambda q:q.box(0,0,0,1.76,.23,3.05,'oxide'))
        else:m.box(x,-4.99,1.02,1.76,.23,3.05,'oxide')
        m.box(x,-5.13,2.45,2,.23,.23,'iron')
        m.tube((x,1.9,6.2),(x,1.9,8.2),.34,'oxide')
        m.tube((x,1.9,8.1),(x,3.8,8.1),.34,'oxide')
    m.tube((-16.5,3.8,8.1),(16.5,3.8,8.1),.61,'iron')
    m.box(0,-4.4,6.17,34,1.8,.23,'iron');railing(m,(-16.7,-5.24,6.42),(16.7,-5.24,6.42))
    for x in (-11,11):
        m.box(x,1.2,6.23,4.7,4.7,1,'brick')
        m.lathe(x,1.2,[(7.2,1.65),(8.4,1.39),(21,.87),(21.6,.99),(22,.99)],'brick',20)


def factory_templates():
    for key,draw in [('cooling_tower',cooling_tower),('coal_washery',washery),('spinning_block',spinning),
                     ('glass_cone',glass_cone),('erecting_shop',erecting),('coke_ovens',coke_ovens)]:
        mesh=Mesh('IW_'+key);draw(mesh);mesh.finish(building=True)
