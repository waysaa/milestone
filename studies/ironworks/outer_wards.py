"""Independent residential and manufacturing districts along the valley road system."""
import math
import random
from collection import add,RECORDS
from architecture import arch,hip,cornice,sign,gable,lantern,shop
from works import railing
from meshkit import Mesh
from motors import motor
from region_plan import STOPS,near_transport
from inhabitants import citizen

NORTH='北坡工人新村'
PIT='西岭煤矿货站'
MILL='东原联合工厂'
PORT='河口仓储港'
SOUTHBANK='南岸居住区'


def tenement(m):
    l,w,h=14.5,7.5,8.71
    m.box(0,0,0,l+.6,w+.52,.45,'stone');m.box(0,0,.44,l,w,h-.45,'brick')
    for y,s in ((-w/2,-1),(w/2,1)):
        for j in range(3):
            for i in range(5):
                x=(i-2)*2.75;z=.93+j*2.70
                m.box(x,y+s*.057,z,1.45,.18,1.91,'buff')
                m.box(x,y+s*.16,z+.11,1.20,.07,1.58,'glass')
                m.box(x,y+s*.22,z+.13,.067,.05,1.55,'wood')
                m.box(x,y+s*.22,z+.89,1.21,.05,.065,'wood')
            m.box(0,y+s*.12,z-.31,l+.16,.31,.19,'kiln')
    for j in range(3):
        arch(m,l/2+.06,0,.94+j*2.66,1.61,1.96,True)
    cornice(m,0,0,h,l,w);hip(m,0,0,h+.46,l+.63,w+.62,2.25)
    for x in (-4.8,0,4.8):
        m.box(x,.52,h+1.18,.95,.78,2.08,'kiln')
        for dx in (-.25,.25):m.lathe(x+dx,.52,[(h+3.22,.17),(h+3.77,.15)],'oxide',10)
    m.box(0,-3.9,.32,1.36,.27,2.34,'bottle')
    for z in (3.19,5.93):
        m.box(0,4.25,z,8.64,1.05,.18,'iron')
        railing(m,(-4.28,4.74,z+.18),(4.28,4.74,z+.18),.79,1.2)
    for k in range(14):m.box(-3.85+k*.32,4.27,.28+k*.207,.36,.88,.12,'iron')


def cottage(m):
    m.box(0,0,0,8.21,5.35,.29,'stone');m.box(0,0,.28,8,5.14,3.75,'cream')
    gable(m,0,0,4.04,8.66,5.75,1.98,'slate')
    for x in (-2.65,-.91,.91,2.65):
        arch(m,x,-2.60,.65,1.06,1.65)
    for x in (-1.90,1.90):
        m.box(x,-2.63,.29,.83,.19,1.76,'bottle')
        m.box(x,-3,.0,1.33,.75,.16,'stone')
    for x in (-2.55,2.55):
        m.box(x,-1.17,4.27,1.35,1.39,1.13,'brick')
        gable(m,x,-1.17,5.36,1.75,1.72,.57);arch(m,x,-1.89,4.43,.85,.85)
        m.box(x,.62,5.17,.72,.74,1.73,'kiln')
    for x in (-2.4,0,2.4):m.box(x,2.61,.85,1.24,.12,1.43,'glass')


def yard_lodge(m):
    for x in (-4.8,4.8):
        m.box(x,0,0,5.53,6.39,6.3,'kiln')
        gable(m,x,0,6.31,5.89,6.81,1.76)
        for z in (.8,3.65):
            for xx in (x-1.3,x+1.3):arch(m,xx,-3.23,z,1.40,1.92)
    m.box(0,.93,4.41,4.65,4.27,1.89,'brick')
    m.box(0,.9,6.30,4.88,4.55,.26,'copper')
    railing(m,(-2.39,-1.32,4.51),(2.39,-1.32,4.51),.77)
    sign(m,'RAILWAY LODGINGS',0,-1.28,5.76,4.47,.58)
    for x in (-6.34,6.34):m.box(x,1.22,7.19,.79,.86,1.58,'brick')


def forging_bay(m):
    for x in (-10,-5,0,5,10):
        for y in (-4.25,4.25):
            m.box(x,y,0,1.16,1.1,.65,'stone')
            m.beam((x,y,.65),(x,y,7.24),.35,'teal')
        m.beam((x,-4.37,7.15),(x,4.37,7.15),.25,'iron')
        for y in (-4.45,4.45):
            m.beam((x,y,7.24),(x,0,9.69),.26,'oxide')
            for i in range(1,4):
                yy=y*(1-i/4)
                m.beam((x,yy,7.24),(x,yy,7.24+i*.60),.12,'iron')
                m.beam((x,yy,7.24+i*.60),(x,yy-y/4,7.24),.10,'oxide')
    for i in range(4):
        x=-10+i*5
        for y in (-4.55,4.55):
            m.face([(x,y,7.29),(x+5,y,7.29),(x+5,0,9.76),(x,0,9.76)],'roof' if i!=2 else 'glass')
    for y in (-4.26,4.26):m.beam((-10.4,y,6.32),(10.4,y,6.32),.36,'ochre',.46)
    m.box(2.6,0,6.56,1.03,8.96,.56,'ochre')
    m.tube((2.6,1.6,6.6),(2.6,1.6,3.05),.049,'black')
    m.box(2.6,1.6,2.64,.27,.27,.43,'iron')


def loading_shed(m):
    for x in (-6,-2,2,6):
        for y in (-2.7,2.7):
            m.box(x,y,0,.67,.64,.46,'stone');m.box(x,y,.46,.23,.23,3.61,'wood')
            m.beam((x,y,2.85),(x,y*.56,4.02),.13,'wood')
    gable(m,0,0,4.05,13.12,6.77,1.62,'zinc')
    m.box(0,2.65,0,12.28,.22,3.65,'wood');m.box(0,-.11,0,12.4,5.95,.62,'brick')
    m.box(0,-.11,.62,12.62,6.13,.16,'stone')


def coach(m,freight=False):
    motor(m,'carrier' if freight else 'bus','teal' if freight else 'wine','')
    if not freight:
        sign(m,'VALLEY  MOTOR  SERVICE',-.58,-.93,1.21,4.16,.45,'wine')


def expand(key,ward,poses):
    r=next(r for r in RECORDS if r['key']==key)
    for pose in poses:
        r['places'].append(list(pose)+[0]*(4-len(pose)))
        r.setdefault('wards',{})[str(len(r['places'])-1)]=ward


def districts():
    m=Mesh('Outlying streets yards and foundations')
    def pave(x,y,l,w,mat='pave'):
        m.box(x,y,.016,l,w,.102,mat)
    for x,y,l,w in [(-141,165,72,4.6),(-142,126.7,62,4.4),(-175,145,4.5,42),(-105,146,4,42),
                       (-96,-175,78,4.7),(-95,-135,72,4.5),(-137,-154,4.2,46),(-58,-155,4.5,47)]:
        pave(x,y,l,w,'asphalt')
    for x,y,l,w in [(-293,75,58,26),(-287,28,32,20),(243,107,63,28),(242,66,59,22),
                      (74,-114,35,26),(86,-162,47,19)]:
        pave(x,y,l,w,'ballast')
    for x,y,l in [(-140,152.2,54),(-95,-160,47),(241,91.4,55),(-285,57.3,46),(82,-143.3,21)]:
        pave(x,y,l,1.42)
    for x,y,l in [(-288,64,43),(240,95,52),(76,-120,27)]:
        for i in range(round(l/2.6)):
            xx=x-l/2+i*2.6;m.box(xx,y,.12,.13,.12,1.2,'iron')
        for z in (.62,1.06):m.box(x,y,z,l,.076,.076,'iron')
    m.finish()

    add('company_flats','外廊工人公寓','住宅',NORTH,'三层排窗住房，院侧钢梯连接共用的外廊。',
        [(-151,158),(-131,158),(-155,119),(-113,-167,0,180),(109,-61,0,180),(-111,-35)],tenement,
        wards=[NORTH,NORTH,NORTH,SOUTHBANK,'东埠汽车总站','西岭矿务与纺织区'])
    add('rail_cottages','双户铁路职工住宅','住宅',SOUTHBANK,'两户人家各有临街入口，共用连续屋脊和后院。',
        [(x,-183,0,180) for x in (-126,-113,-100,-87,-74)]+[(x,172.7) for x in (-168,-155,-142,-129,-116)],cottage,wards=[SOUTHBANK]*5+[NORTH]*5)
    add('lodgings','过街廊工人宿舍','住宅',NORTH,'两翼宿舍通过架空连廊相接，地面留出进入院落的通道。',
        [(-159,137,0,180),(-106,157),(-122,-145),(-80,-169.4,0,180)],yard_lodge,wards=[NORTH,NORTH,SOUTHBANK,SOUTHBANK])
    add('forge_bay','起重行车锻造跨','工矿',MILL,'开敞钢柱和屋顶桁架之间设有跨车、吊索与锻造设备。',
        [(238,107),(261,107),(23.2,54,0,90)],forging_bay,wards=[MILL,MILL,'中央钢铁厂'])
    add('freight_canopy','河口装卸雨棚','水运',PORT,'临水装卸高台直接连到仓库车道。',[(68,-114),(83,-114),(78,-160)],loading_shed)
    add('district_bus','河谷跨区通勤巴士','跨区车辆',NORTH,'在站点停车，沿实际公路穿过矿区、住宅区和厂门。',[(-138,148),(-8,32.7),(-21,-48),(130,37),(-98,-155),(82,-139)],coach,'regional')
    add('district_lorry','跨区工业货车','跨区车辆',MILL,'沿矿区、轧钢厂与河口货场之间的公路往返。',[(-290,53),(242,87),(82,-139),(-98,-155)],lambda q:coach(q,True),'regional')
    def shift_hand(q):
        citizen(q,'mechanic','cobalt','cap','case')
        q.beam((.16,-.13,1.32),(.20,.16,.91),.061,'linen')
    add('shift_hand','带饭盒的换班钳工','人物',NORTH,'在住宅站与厂门间乘早班汽车，经后踏板上车，抵站后返回站台。',
        [(-138,148),(-138,148)],shift_hand,'districtRide')
    def consignment(q):
        for x in (-.87,.87):q.box(x,0,0,.18,1.30,.14,'wood')
        for y in (-.43,-.14,.14,.43):
            q.box(0,y,.14,2.12,.24,.07,'steel')
            q.box(0,y,.21,2.12,.085,.18,'iron')
            q.box(0,y,.37,2.12,.24,.075,'steel')
        for x in (-.79,.79):q.box(x,0,.43,.11,1.13,.043,'black')
    add('steel_consignment','成捆外运工字钢','货物',MILL,'随跨区平板货车从联合工厂运到河口仓储港，卸车后等待回程。',
        [(242,87),(242,87),(242,87),(242,87)],consignment,'districtFreight')
    for key,ward,poses in [
      ('mine_head',PIT,[(-302,77),(-278,81)]),('coal_conveyor',PIT,[(-303,65),(-275,68)]),
      ('coal_bunker',PIT,[(-311,64),(-283,67)]),('north_boiler',PIT,[(-285,91),(-313,83)]),
      ('mill_stack',PIT,[(-296,91)]),('beam_engine',PIT,[(-302,89),(-280,93)]),
      ('weigh_office',PIT,[(-268,77)]),('coal_scale',PIT,[(-267,56)]),('ore',PIT,[(-295,69),(-289,73),(-285,65)]),
      ('coke',PIT,[(-314,72),(-288,69)]),('coalchute',PIT,[(-306,68),(-279,72)]),('trackhut',PIT,[(-289,59)]),
      ('gas_retort',PIT,[(-242,67)]),
      ('converter',MILL,[(232,107),(249,106)]),('blooming',MILL,[(239,107),(261.5,107)]),
      ('drop_hammer',MILL,[(245,117),(254,118)]),('works_hall',MILL,[(232,70,0,180)]),
      ('boiler_island',MILL,[(267,67,0,180)]),('boiler_stack',MILL,[(267,57)]),
      ('switchyard',MILL,[(273,102)]),('transformer',MILL,[(271,97),(275,97)]),
      ('ingots',MILL,[(242,97),(252,97),(260,97)]),('beams',MILL,[(221,101),(224,111)]),('pipes',MILL,[(249,76)]),
      ('grain_silos',PORT,[(68,-101)]),('canal_pump',PORT,[(95,-111)]),('customs',PORT,[(70,-136)]),
      ('freight_canopy',PORT,[(92,-160)]),('oil',PORT,[(91,-116),(84,-117)]),
      ('sacks',PORT,[(64,-117),(77,-118),(80,-117)]),('motorspares',PORT,[(94,-117)]),
      ('bollards',PORT,[(58.6,y) for y in (-105,-113,-120,-128,-135)]),('quay_lamp',PORT,[(60,-109),(60,-129)]),
      ('capstan',PORT,[(60,-119)]),('luggage',PORT,[(78,-143)]),
      ('union',NORTH,[(-171,159.5)]),('school',NORTH,[(-140,119)]),('cooperative',NORTH,[(-132,137,0,180)]),
      ('bakehouse',NORTH,[(-121,138,0,180)]),('infirmary',SOUTHBANK,[(-83,-145)]),
      ('reading',SOUTHBANK,[(-68,-146)]),('chemist',SOUTHBANK,[(-98,-166,0,180)]),
      ('shelter',NORTH,[(-142,152.4)]),('shelter',SOUTHBANK,[(-98,-159.4,0,180)]),
      ('news',PIT,[(-291,58.8)]),('tickets',PORT,[(83,-143.4)]),
      ('greenhouse',NORTH,[(-113,119)]),('allotment',NORTH,[(x,116) for x in (-119,-114,-109,-104)]),
      ('washing',SOUTHBANK,[(x,-171.8) for x in (-124,-115,-89,-75)]),
      ('allotment',SOUTHBANK,[(x,-189) for x in (-116,-111,-106,-101,-96)]),
      ('hydrant',NORTH,[(-149,151.8)]),('postbox',SOUTHBANK,[(-94,-160)]),
      ('boulevard_lamp',NORTH,[(x,152.1) for x in (-167,-154,-121)]),
      ('boulevard_lamp',SOUTHBANK,[(x,-159.8) for x in (-122,-109,-87,-74)]),
      ('tree',NORTH,[(x,169) for x in (-172,-163,-149,-135,-117)]),
      ('tree',SOUTHBANK,[(x,-178.6) for x in (-132,-120,-108,-93,-77,-63)]),
    ]:expand(key,ward,poses)

    for key,(_,x,y) in STOPS.items():
        if key in ('fork','north','eastfork','east','junction','southfork','westend','station','bridge'):continue
        expand('busstop',STOPS[key][0],[(x-2,y+4.5,.12),(x+2,y-4.5,.12,180)])
    # Telegraph and hedgerows are surveyed against every road so no tree lands
    # on a vehicle lane. Keep the road verges open near the district entrances.
    rng=random.Random(1910)
    groves=[(-217,82),(-201,26),(-210,-44),(-151,-84),(-57,115),(-57,147),
            (15,120),(117,109),(188,108),(222,40),(283,25),(204,-63),(140,-135),(14,-131),(-24,-184)]
    trees=[]
    for cx,cy in groves:
        for j in range(10):
            x=cx+rng.uniform(-12,12);y=cy+rng.uniform(-9,9)
            if near_transport(x,y):continue
            if min(abs(x-48),abs(x-90))<12:continue
            trees.append((round(x,2),round(y,2),0,rng.randrange(360),round(rng.uniform(.74,1.6),2)))
    trees=[p for p in trees if not (-102<p[0]<-36 and 150<p[1]<201 or 189<p[0]<265 and 38<p[1]<65)]
    expand('tree','河谷林地',trees)

