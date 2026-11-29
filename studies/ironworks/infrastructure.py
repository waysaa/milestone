"""Original ironworks landmarks, new freight infrastructure and domestic backlots."""
from collection import add
from architecture import sign,hip,clock
from works import furnace,gas_holder,skip_lift,hall,chimney,railing,gable
from wards import WORKS,WEST,EAST,SOUTH,HIGH,RAIL,CANAL,MOTOR
from railway import loading_crane
import math
import random


def saw_hall(m):
    hall(m,0,0,37,13.4,6.65,True)
    sign(m,'GREYWICK   IRON   WORKS',0,-6.94,6.08,15.9,1.05,'kiln')


def coal_tip(m):
    for x in (-2.7,2.7):
        for y in (-1.9,1.9):m.beam((x,y,0),(x*.80,y*.87,5.4),.40,'iron')
        m.beam((x,-1.9,.40),(x*.8,1.65,5.25),.19,'oxide')
    m.lathe(0,0,[(2.65,.87),(5.4,3.51),(7.2,3.51)],'oxide',4)
    m.box(0,0,7.12,5.3,5.3,.26,'iron')
    for x in (-2,0,2):m.box(x,0,7.27,.21,5.25,.14,'steel')


def substation(m):
    for x in (-3.35,3.35):
        for y in (-1.03,1.03):m.beam((x,y,.03),(x,y,5.75),.16,'iron')
        for z in (.18,1.99,3.8):
            m.beam((x,-1.03,z),(x,1.03,z+1.78),.09,'iron')
            m.beam((x,1.03,z),(x,-1.03,z+1.78),.09,'iron')
    for y in (-1.03,1.03):m.beam((-3.52,y,5.65),(3.52,y,5.65),.24,'iron')
    for x in (-2.35,0,2.35):
        for y in (-1.03,1.03):
            for i in range(5):m.lathe(x,y,[(5.79+i*.14,.09),(5.87+i*.14,.19),(5.92+i*.14,.11)],'cream',10)
        m.beam((x,-1.02,6.52),(x,1.02,6.52),.05,'brass')


def green(m,kind):
    if kind=='greenhouse':
        m.box(0,0,0,4.66,2.55,.45,'brick');m.box(0,0,.45,4.48,2.39,1.26,'windscreen')
        gable(m,0,0,1.7,4.58,2.55,.72,'windscreen')
        for x in (-2.25,-1.15,0,1.15,2.25):
            for y in (-1.2,1.2):
                m.beam((x,y,.45),(x,y,1.74),.075,'wood')
                m.beam((x,y,1.74),(x,0,2.42),.075,'wood')
        for x in (-1.71,-.57,.57,1.71):m.lathe(x,0,[(.46,.24),(.79,.34),(1.06,.25)],'leaf',7)
    elif kind=='coldframe':
        m.box(0,0,0,2.93,1.40,.42,'wood')
        for x in (-.95,0,.95):m.box(x,0,.46,.88,1.32,.08,'glass')
    elif kind=='allotment':
        m.box(0,0,0,3.5,2.35,.13,'earth')
        for j in range(3):
            for i in range(5):
                x=(i-2)*.57;y=(j-1)*.63
                m.lathe(x,y,[(.11,.10),(.26,.23),(.39,.12)],'scrub',8)
        for x in (-1.8,1.8):m.box(x,0,0,.10,2.53,.29,'wood')
    elif kind=='washing':
        for x in (-1.94,1.94):m.box(x,0,0,.13,.13,2.15,'wood')
        m.beam((-1.94,0,1.97),(1.94,0,1.97),.025,'black')
        for i in range(4):
            x=(i-1.5)*.86;h=.90 if i%2==0 else .61
            m.box(x,0,1.97-h,.66,.044,h,'linen' if i%3 else 'cobalt')
    elif kind=='sheds':
        m.box(0,0,0,3.75,2.01,1.90,'wood');gable(m,0,0,1.90,4.0,2.36,.61,'roof')
        for x in (-1.2,0,1.2):
            m.box(x,-1.02,.06,.85,.07,1.65,'bottle');m.box(x-.25,-1.07,.78,.1,.04,.09,'brass')
    elif kind=='tree':
        rng=random.Random(94);m.tube((0,0,0),(.04,.07,2.8),.19,'wood',.11,n=9)
        for i in range(14):
            a=i*2.399;r=.49+rng.random()*.58;x=r*math.cos(a);y=r*math.sin(a);z=2.6+rng.random()*1.62
            m.beam((0,.04,1.65),(x,y,z),.12,'wood')
            m.lathe(x,y,[(z-.57,.42),(z-.22,.77),(z+.24,.68),(z+.65,.26)],'leaf' if i%3 else 'scrub',8)
        m.box(0,0,.015,1.31,1.31,.06,'earth')
    elif kind=='yardwall':
        m.box(0,0,0,4.4,.3,1.37,'kiln');m.box(0,0,1.37,4.49,.44,.16,'stone')
        for x in (-2.15,2.15):m.box(x,0,0,.48,.48,1.67,'brick')
    elif kind=='coal_cellar':
        m.box(0,0,0,2.61,1.7,.42,'brick')
        for x in (-.59,.59):
            m.box(x,0,.43,1.12,1.56,.12,'iron')
            m.box(x,0,.55,.26,.09,.07,'brass')


def additions():
    for k,n,ward,poses,draw,desc in [
        ('works_hall','铁厂锯齿顶机修车间',WORKS,[(-28,5)],saw_hall,'拱窗砖墙上方的五跨锯齿采光顶朝同一方向开窗。'),
        ('gasholder','伸缩式煤气柜',WORKS,[(-57,19)],lambda m:gas_holder(m,0,0),'套筒储气罐沿外部环形导架升降。'),
        ('blast_furnace','铆接高炉',WORKS,[(4,9,0,0,1),(17,14,0,0,.88)],lambda m:furnace(m,0,0),'炉腹风口、三圈检修台与顶部煤气管共同组成炼铁高炉。'),
        ('skip_lift','高炉斜桥料车轨',WORKS,[(4,9),(17,14)],lambda m:skip_lift(m,0,0,working=True),'双轨斜桥把装料小车送向炉顶。'),
        ('boiler_island','西锅炉间',WORKS,[(-31,20)],lambda m:hall(m,0,0,25,9.5,5.2),'锅炉楼处在两根砖烟囱前方，屋脊设通风采光带。'),
        ('boiler_stack','铁厂主砖烟囱',WORKS,[(-41,25.5)],lambda m:chimney(m,0,0,31,1.6),'加厚的基脚、收分筒身与冠口铁箍可分别查看。'),
        ('coal_bunker','高架筛煤储斗',WEST,[(-133.8,3.8)],coal_tip,'斜桥上端接高架料斗，筛过的煤从下部出料。'),
        ('switchyard','户外配电龙门',EAST,[(134,20),(134,26)],substation,'双柱门架与多层绝缘子支撑高压母线。'),
    ]:add(k,n,'工矿',ward,desc,poses,draw)
    for k,n,ward,poses in [
        ('greenhouse','社区玻璃育苗房',SOUTH,[(-78,-66.3)]),('coldframe','低矮玻璃苗床',SOUTH,[(-72,-66.4),(-68.6,-66.5)]),
        ('allotment','工人菜畦',SOUTH,[(x,-66.4) for x in (-62,-58,-54,-49)]),
        ('washing','后院晾衣绳',SOUTH,[(x,-65.8) for x in (-28,-20,-13,1,8)]),
        ('sheds','联排院务小棚',SOUTH,[(-38,-66.5),(-4,-66.5),(16,-66.5)]),
        ('tree','站前悬铃木',HIGH,[(x,-41.2,.2) for x in (-95,-87,-55,-35,2,21,72,81,120)]),
        ('yardwall','砖砌后院矮墙',SOUTH,[(x,-68.3) for x in (-78,-73.6,-68,-60,-55.6,-39,-31,-26.6,-12,-7.6,8,12.4)]),
        ('coal_cellar','住户地下煤窖口',SOUTH,[(x,-64.7) for x in (-43,-30,-16,4)])]:
        add(k,n,'生活设施',ward,'布置于站前步道或商街后院，贯穿居民的日常生活。',poses,lambda m,k=k:green(m,k))

