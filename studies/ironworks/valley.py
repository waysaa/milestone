"""Colliery spoil, canal wharves, district streets and power transmission."""
import math
import random
from architecture import hip, sign
from collection import add
from meshkit import Mesh
from outer_wards import NORTH,SOUTHBANK,PORT,PIT,MILL,expand
from region_plan import near_transport
from works import housing,railing
from landscape import channel


def dock_crane(m):
    for x in (-1.95,1.95):
        for y in (-1.62,1.62):
            m.box(x,y,0,.72,.7,.39,'stone')
            m.beam((x,y,.39),(x*.55,y*.64,3.61),.31,'teal')
        m.beam((x,-1.6,.59),(x*.54,1.06,3.52),.15,'iron')
    m.lathe(0,0,[(3.52,1.90),(3.86,1.95),(4.10,1.56)],'iron',24)
    def turret(m):
        m.box(-.35,0,4.11,3.8,2.64,2.34,'teal')
        hip(m,-.35,0,6.45,4.12,2.99,.66,'zinc')
        for x in (-1.47,-.28,.91):m.box(x,-1.34,4.82,.87,.09,1.10,'glass')
        for y in (-.65,.65):
            m.beam((1.35,y,4.5),(10.5,y,11.8),.30,'oxide')
            m.beam((1.35,y,5.51),(10.5,y,11.8),.22,'oxide')
            for i in range(8):
                a=i/8;b=(i+1)/8
                m.beam((1.35+9.15*a,y,5.51+6.29*a),(1.35+9.15*b,y,4.50+7.3*b),.14,'iron')
            m.tube((-1.65,y,7.95),(10.5,y,11.8),.069,'black',n=8)
            m.beam((-1.65,y,7.95),(-1.40,y,6.37),.16,'oxide')
        m.beam((10.5,-.75,11.76),(10.5,.75,11.76),.22,'iron')
        def sling(q):
            q.box(0,0,-1.45,.18,.34,.59,'iron')
            for y in (-.92,.92):q.beam((0,0,-1.4),(0,y,-2.12),.08,'black')
            q.box(0,0,-2.85,.24,2.85,.77,'steel')
            for y in (-.92,.92):q.box(0,y,-2.87,.254,.12,.81,'black')
        m.joint('hoist',(10.48,0,8.9),sling)
        m.joint('dockCable',(10.48,0,11.72),lambda q:q.tube((0,0,0),(0,0,-3.76),.046,'black'))
        sign(m,'GREYWICK DOCKS',-.3,-1.39,4.46,3.30,.41,'bottle')
    m.joint('craneSlew',(0,0,0),turret)


def lighter(m):
    outline=[(-7.1,0),(-6.14,-1.46),(-4.75,-1.84),(4.38,-1.84),(6.31,-1.42),(7.52,0),
             (6.31,1.42),(4.38,1.84),(-4.75,1.84),(-6.14,1.46)]
    n=len(outline)
    rings=[(x*k,y*k,z) for k,z in ((.78,-.57),(1,.31),(.99,.54)) for x,y in outline]
    m.solid(rings,[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(2) for i in range(n)]
            +[tuple(range(2*n,3*n))],'black')
    m.box(-.37,0,.54,9.37,2.87,.26,'oxide')
    for y in (-1.40,1.40):m.box(-.40,y,.80,9.48,.12,.33,'wood')
    for x in (-3.2,.11,2.82):
        m.box(x,0,.80,2.42,2.18,.68,'canvas')
        for dx in (-.76,.76):m.box(x+dx,0,1.48,.066,2.25,.044,'wood')
    m.box(-5.43,0,.53,2.19,2.34,.78,'bottle');m.box(-5.43,0,1.30,2.42,2.54,.13,'cream')
    for y in (-1.18,1.18):m.box(-5.3,y,.87,1.42,.06,.33,'glass')
    for x in (5.3,-5.3):
        for y in (-1.16,1.16):m.lathe(x,y,[(.54,.15),(.85,.14),(.94,.21)],'iron',8)


def pylon(m):
    for sx in (-1,1):
        for sy in (-1,1):
            m.box(sx*1.62,sy*1.42,0,.65,.65,.35,'stone')
            m.beam((sx*1.62,sy*1.42,.35),(sx*.33,sy*.39,14.3),.13,'iron')
        for i in range(7):
            z=.35+2*i;a=1-i*.101;b=a-.101
            m.beam((sx*1.62*a,-1.42*a,z),(sx*1.62*b,1.42*b,z+2),.078,'teal')
            m.beam((-1.62*a,sx*1.42*a,z),(1.62*b,sx*1.42*b,z+2),.078,'teal')
    for z,width in ((10.9,5.3),(13.30,3.9)):
        m.box(0,0,z,.33,width,.17,'iron')
        for side in (-1,1):
            y=side*width*.46
            m.beam((0,side*.5,z-.94),(0,y,z),.11,'teal')
            for j in range(4):m.lathe(0,y,[(z+.17+j*.13,.10),(z+.24+j*.13,.18)],'cream',9)


def tip(m,cx,cy,length,width,height,seed):
    rng=random.Random(seed);n=28
    rad=[rng.uniform(.91,1.08) for _ in range(n)]
    pts=[]
    for z,k in ((.025,1.0),(height*.41,.77),(height*.45,.64),(height*.82,.40),(height*.85,.31),(height,.16)):
        for j in range(n):
            a=math.tau*j/n
            pts.append((cx+math.cos(a)*length*.5*rad[j]*k+.9*k,cy+math.sin(a)*width*.5*rad[j]*k,z*(.93+.07*math.sin(a*3))))
    for r in range(5):
        for i in range(n):
            j=(i+1)%n
            m.face([pts[r*n+i],pts[r*n+j],pts[(r+1)*n+j],pts[(r+1)*n+i]],'coal' if r in (0,2,4) else 'ballast')
    m.face(pts[-n:],'ballast')


def installations():
    m=Mesh('River wharves, coal tips and district streets')
    for x,y,l,w in [(59.9,-127,4,59),(70.2,-126,21,3.6),(90,-126,1.65,27),(84,-152,3,18),(-141,147.8,80,1.7),
                       (-151,133,45,2.6),(-123,131,3,7.3),(-96,-153,77,1.6),(-112,-135,3,13),
                       (-113,-180,2.9,11),(-155,171,3.7,11),(244,98,57,3.7),(272.8,88,4.3,27),
                       (-289,80,4,44),(-299,96,31,3.2),(209,100,5,28),(213.5,113,14,4),
                       (110,-159,3.8,30),(99,-172,25,3.4),(-323,43,25,3.5),(-332,44,3.5,23)]:
        m.box(x,y,.035,l,w,.080,'ballast' if abs(y)<120 or x>50 else 'pave')
    # The quay has an actual masonry face, fenders, cap stones and access stairs.
    m.box(58.13,-126,-3.7,1.12,59.6,3.88,'stone')
    for i in range(18):
        y=-155+i*3.43;m.box(58.11,y,.18,1.28,3.33,.17,'buff')
        if i%2==0:m.box(57.42,y,-2.98,.39,.49,3.12,'wood')
    for x,y,l,w,h,seed in [(-332,77,29,32,7.8,11),(-321,116,54,18,6.5,63),(-255,36,38,18,5.1,29),
                               (-236,30,18,11,3.7,18),(295,107,29,19,3.5,51),(309,116,31,16,4.9,34)]:
        tip(m,x,y,l,w,h,seed)
    # Transmission crosses the hinterland clear of the coal railway.
    towers=[(135,30),(151,52),(171,61),(196,71),(222,76),(249,81)]
    for a,b in zip(towers,towers[1:]):
        for z,width in ((11.53,5.3),(13.93,3.9)):
            for side in (-1,1):
                def pt(t):
                    return (a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+width*.46*side,z-3.8*t*(1-t))
                for j in range(5):m.beam(pt(j/5),pt((j+1)/5),.036,'black')
    # Roadside telegraph connects outlying industrial parcels across open land.
    pole_routes=[[(-148,-55),(-168,-76),(-192,-95),(-218,-114),(-243,-134)],
                 [(171,-58),(164,-82),(145,-102),(124,-114),(101,-125)],
                 [(-167,155),(-190,151),(-214,136),(-231,116),(-246,97)],
                 [(112,87),(135,86),(157,85),(180,91),(203,95)]]
    for poles in pole_routes:
        for x,y in poles:
            m.tube((x,y,.02),(x,y,6.7),.145,'wood',.081,n=8)
            m.box(x,y,6.15,.16,2.23,.15,'wood')
            for off in (-.88,.88):m.lathe(x,y+off,[(6.3,.095),(6.5,.12),(6.58,.09)],'cream',8)
        for a,b in zip(poles,poles[1:]):
            for off in (-.88,.88):
                def wire(t):return (a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+off,6.53-2.95*t*(1-t))
                for j in range(4):m.beam(wire(j/4),wire((j+1)/4),.033,'black')
    # Irregular riverside reeds and exposed gravel at both waterlines.
    rng=random.Random(8831)
    for j in range(660):
        y=rng.uniform(-217,211);side=rng.choice((-1,1));x=channel(y)+side*rng.uniform(9.45,13)
        if near_transport(x,y) or (-158<y<-96 and side==1) or -38<y<64:continue
        for i in range(3):
            xx=x+rng.uniform(-.6,.6);yy=y+rng.uniform(-.45,.45)
            m.beam((xx,yy,-.07),(xx+side*.21,yy+.10,rng.uniform(.38,1.10)),.075,'grass')
    m.finish()
    add('coal_terraces','矿工联排住宅','住宅',PIT,'各户面街开门，煤窖和晾晒院位于屋后。',
        [(-338,43,0,90),(-326,43,0,90),(-145,181),(-123,181),(-123,-194),(-100,-194),(-76,-194)],
        lambda q:housing(q,0,0,6,0),wards=[PIT,PIT,NORTH,NORTH,SOUTHBANK,SOUTHBANK,SOUTHBANK])
    add('steam_quay_crane','河口蒸汽起重机','水运',PORT,'钢架底座支起铆接机房，伸出岸线的格构吊臂把货物吊过船舷。',
        [(60.4,-123,0,180),(60.4,-142,0,180)],dock_crane)
    add('river_lighter','浅吃水运河货驳','水运',PORT,'低矮的货舱和后舱棚能通过河口公路桥，沿两条水道航迹往返装卸。',
        [(53,-136,-2.53),(43,-113,-2.53)],lighter,'lighter')
    add('power_pylon','钢格构输电塔','工矿',MILL,'双层横担与瓷绝缘子承托从动力厂通往东原车间的架空导线。',
        towers,pylon)
    for key,ward,poses in [
        ('corn_market',NORTH,[(-183,128,0,90)]),('outfitter',NORTH,[(-163,118)]),('bookshop',NORTH,[(-100,173,0,180)]),
        ('yardwall',NORTH,[(x,162.9) for x in (-155,-150.5,-146,-134,-129.5)]),
        ('sheds',NORTH,[(-163,163),(-125,128)]),('washing',NORTH,[(-155,129),(-145,129),(-119,165)]),
        ('waiting_bench',NORTH,[(-146,152.4,.17),(-116,143.8,.16,180)]),
        ('printing',SOUTHBANK,[(-127,-129)]),('bootmaker',SOUTHBANK,[(-94,-144)]),('outfitter',SOUTHBANK,[(-61,-182,0,180)]),
        ('company_flats',SOUTHBANK,[(-130,-167,0,180),(-75,-133)]),('coldframe',SOUTHBANK,[(-120,-188),(-90,-189)]),
        ('electric_hall',MILL,[(203,106)]),('gasholder',MILL,[(223,114,0,0,.85)]),
        ('north_boiler',MILL,[(273,111,0,90)]),('coal_conveyor',MILL,[(279,116,0,180)]),
        ('coal_bunker',MILL,[(287,116)]),('chemical_chimney',MILL,[(196,96,0,0,.75)]),
        ('coal_bunker',PIT,[(-286,96),(-305,96)]),('coal_conveyor',PIT,[(-315,94)]),
        ('freight_canopy',PORT,[(91,-172,0,180),(108,-172,0,180)]),('coal_cellar',PORT,[(87,-169),(93,-169)]),
        ('north_boiler',PORT,[(100,-101,0,90)]),('quay_lamp',PORT,[(60,-150),(60,-105)]),
        ('tree',PORT,[(112,-178),(118,-167),(103,-186)]),('beams',PORT,[(69,-118),(64,-132)]),
        ('sheds',PIT,[(-302,36),(-280,32)]),('yardwall',PIT,[(-295,28),(-280,28)]),
    ]:expand(key,ward,poses)

