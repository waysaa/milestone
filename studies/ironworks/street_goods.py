"""Public furniture, market trade and service yards. All forms are sized for street views."""
import math
from collection import add
from architecture import gable,hip,sign,clock
from wards import HIGH,SOUTH,RAIL,MOTOR,WEST,EAST,WORKS,CANAL
from works import railing
from motors import ring_wheel


def bench(m,l=1.85,back=True):
    for x in (-l*.37,l*.37):
        for y in (-.22,.22):m.beam((x,y,.05),(x,y*.74,.56),.085,'bottle')
        m.beam((x,-.24,.48),(x,.31,.48),.10,'iron')
        if back:m.beam((x,.23,.40),(x,.32,1.05),.075,'bottle')
    for i in range(4):m.box(0,-.21+i*.14,.5,l,.108,.075,'wood')
    if back:
        for z in (.76,.95):m.box(0,.30,z,l,.075,.14,'wood')


def shelter(m,kind):
    w=4.6 if kind=='shelter' else 2.85;d=2.0
    for x in (-w*.45,w*.45):
        for y in (-.82,.82):
            m.lathe(x,y,[(0,.15),(.25,.16),(.34,.10),(2.64,.08)],'bottle',10)
            m.beam((x,y,2.12),(x*.73,y,2.58),.065,'brass')
    hip(m,0,0,2.62,w+.60,d+.5,.8,'copper')
    if kind=='shelter':
        m.box(0,.87,.37,w*.86,.10,1.68,'glass');bench(m,3.1)
        sign(m,'CENTRAL STATION',0,-.98,2.45,3.85,.49)
    else:
        m.box(0,0,0,w,d,1.02,'glaze');m.box(0,-1,1.02,w+.39,.38,.14,'wood')
        words={'news':'DAILY PRESS','flowers':'FLOWERS','fruit':'FRUIT MARKET','tickets':'TICKETS'}
        sign(m,words[kind],0,-1,2.40,w+.21,.46,'wine' if kind=='news' else 'bottle')
        if kind in ('tickets','news'):
            m.box(0,.89,1.02,w,.12,1.5,'wood')
            for i in range(5):m.box(-1+i*.49,-.72,1.13,.40,.47,.045*(1+i%3),'linen')
        else:
            for i in range(7):
                x=(i-3)*.34
                m.lathe(x,-.55,[(1.05,.15),(1.30,.20)],'wood',8)
                for j in range(3):
                    yy=-.64+j*.13
                    m.lathe(x+.035*j,yy,[(1.29,.09),(1.38+.06*(i%2),.12),(1.46,.04)],'red' if kind=='flowers' else 'ochre',7)


def boxwork(m,key):
    if key=='postbox':
        m.lathe(0,0,[(0,.33),(.16,.36),(.23,.26),(1.18,.26),(1.25,.34),(1.38,.20)],'red',18)
        m.box(0,-.265,.91,.29,.04,.075,'black');m.box(0,-.27,.53,.20,.035,.25,'linen')
    elif key=='hydrant':
        m.lathe(0,0,[(0,.27),(.11,.28),(.18,.16),(.72,.17),(.89,.11)],'red',14)
        m.tube((-.32,0,.47),(.32,0,.47),.11,'brass')
    elif key in ('tramstop','busstop','cabstand','milepost'):
        m.lathe(0,0,[(0,.18),(.2,.16),(.26,.073),(2.65,.065)],'bottle',10)
        word={'tramstop':'TRAM','busstop':'OMNIBUS','cabstand':'MOTOR CAB','milepost':'EAST DOCK'}[key]
        sign(m,word,0,0,2.56,1.27,.49,'wine' if key=='busstop' else 'bottle')
        if key!='milepost':m.box(0,-.078,1.54,.37,.09,.56,'cream')
    elif key in ('notice','timetable','poster','scoreboard'):
        for x in (-.81,.81):m.box(x,0,0,.14,.14,2.37,'wood')
        m.box(0,0,.71,1.86,.15,1.63,'bottle')
        title={'notice':'BOROUGH','timetable':'DEPARTURES','poster':'PICTURES','scoreboard':'SHIFT ROTA'}[key]
        sign(m,title,0,-.10,2.12,1.78,.40)
        for i in range(3):
            m.box((i-1)*.53,-.098,.92,.45,.045,.89,'cream' if i%2 else 'linen')
            for j in range(4):m.box((i-1)*.53,-.127,1.06+j*.15,.30-.025*(j%2),.02,.024,'black')
    elif key=='weighscale':
        m.box(0,0,0,1.22,.91,.17,'iron');m.lathe(.42,.16,[(.16,.09),(1.1,.075)],'bottle')
        m.tube((.42,.22,1.23),(.42,.02,1.23),.29,'cream');m.beam((.42,.0,1.23),(.58,.0,1.41),.027,'black')
    elif key in ('waterpump','standpipe'):
        m.lathe(0,0,[(0,.30),(.22,.28),(.28,.16),(1.37,.16),(1.52,.11)],'bottle',12)
        m.tube((0,0,1.0),(.39,0,1.0),.09,'brass');m.tube((.39,0,1.0),(.39,0,.80),.085,'brass')
        if key=='waterpump':m.beam((0,0,1.39),(-.62,0,.93),.075,'iron')
        else:m.box(.31,0,0,.75,.72,.16,'stone')
    elif key=='bicycle':
        for x in (-.54,.54):ring_wheel_at(m,x,0,.36,.36)
        pts=[(-.54,0,.36),(0,0,.29),(-.18,0,.87),(.40,0,.87),(.54,0,.36)]
        for i,j in ((0,1),(0,2),(1,2),(2,3),(1,3),(3,4)):m.beam(pts[i],pts[j],.045,'black')
        m.box(-.2,0,.87,.28,.20,.065,'wood');m.beam((.39,-.20,.96),(.39,.2,.96),.04,'brass')
    elif key in ('barrow','luggage','porter','handtruck'):
        l={'barrow':1.36,'luggage':1.95,'porter':1.55,'handtruck':1.08}[key]
        for y in (-.44,.44):
            ring_wheel_at(m,-l*.23,y,.28,.28)
            m.beam((-l*.45,y,.43),(l*.79,y,.76),.072,'wood')
        m.box(0,0,.49,l,.82,.12,'wood')
        if key=='barrow':m.box(0,0,.61,.97,.70,.31,'iron')
        elif key=='luggage':
            m.box(-.24,0,.63,.67,.62,.48,'wine');m.box(.43,0,.63,.48,.47,.44,'wood')
        else:m.box(-l*.43,0,.58,.09,.88,.69,'wood')
    elif key=='clockpost':
        m.lathe(0,0,[(0,.32),(.34,.27),(.48,.17),(2.7,.14)],'bottle',12)
        m.box(0,0,2.59,.91,.38,.98,'iron');clock(m,0,-.22,3.08,.38)
    elif key=='telephone':
        m.box(0,0,0,1.11,1.01,.14,'stone');m.box(0,0,.14,.94,.90,2.04,'wood')
        m.box(0,-.46,.86,.70,.05,1.02,'glass')
        for x in (-.19,.19):m.box(x,-.5,.88,.04,.036,1,'wood')
        sign(m,'TELEPHONE',0,-.48,2.05,1.01,.25)
        hip(m,0,0,2.19,1.24,1.12,.32,'copper')
    elif key=='newsrack':
        for x in (-.68,.68):m.beam((x,-.29,0),(x,.21,1.29),.072,'wood')
        for z in (.46,.82,1.15):m.box(0,0,z,1.44,.43,.085,'wood')
        for i in range(6):m.box((i%3-1)*.42,-.07,.53+(i//3)*.36,.35,.19,.24,'linen')
    elif key=='awning':
        for x in (-1.65,1.65):m.beam((x,-.72,0),(x,-.72,2.25),.07,'iron')
        for k in range(12):
            x=-1.8+k*.30
            m.face([(x,-.96,2.21),(x+.31,-.96,2.21),(x+.31,1.03,2.67),(x,1.03,2.67)],'canvas' if k%2 else 'wine')
            m.box(x+.15,-.96,2.02,.30,.043,.2,'canvas' if k%2 else 'wine')
    elif key=='mailchute':
        m.box(0,0,0,1.12,.71,1.31,'bottle');m.box(0,-.38,.95,.74,.10,.12,'black')
        sign(m,'LETTERS',0,-.39,.68,.85,.34)
    elif key=='railing':
        for x in (-1.52,0,1.52):m.lathe(x,0,[(0,.09),(1.1,.11),(1.28,.03)],'iron',8)
        for z in (.28,.90):m.beam((-1.52,0,z),(1.52,0,z),.05,'iron')
        for k in range(11):m.box(-1.3+k*.26,0,.16,.046,.046,.94,'iron')
    elif key=='fountain':
        m.lathe(0,0,[(0,.75),(.15,.8),(.21,.38),(.69,.24),(.84,.67),(1.0,.60)],'stone',16)
        m.lathe(0,0,[(1,.25),(1.49,.14),(1.58,.16)],'brass',12)
    elif key=='firebell':
        for x in (-.86,.86):m.box(x,0,0,.19,.24,2.82,'wood')
        m.box(0,0,2.71,1.96,.24,.22,'wood');m.lathe(0,0,[(1.77,.53),(1.91,.5),(2.24,.27),(2.48,.13)],'brass',16)
    elif key=='horse_trough':
        m.box(0,0,0,2.24,.99,.45,'stone')
        for y in (-.46,.46):m.box(0,y,.44,2.22,.13,.35,'stone')
        for x in (-1.05,1.05):m.box(x,0,.44,.14,.99,.35,'stone')
        m.box(0,0,.46,1.91,.72,.03,'glass')
    else:raise ValueError(key)


def ring_wheel_at(m,x,y,z,r):
    from meshkit import Mesh
    part=Mesh('wheel');ring_wheel(part,r,paint='iron',thick=.065)
    for face,slot in zip(part.faces,part.indices):
        m.face([(x+part.vertices[i][0],y+part.vertices[i][1],z+part.vertices[i][2]) for i in face],part.slots[slot])


def street_goods():
    for key,title,ward,places in [
        ('shelter','电车候车亭',HIGH,[(-11,-41.7,.20),(96,-54.1,.20,180)]),
        ('tickets','站外售票亭',RAIL,[(-2,-35.2)]),('news','报刊亭',HIGH,[(-60,-37.2)]),
        ('fruit','蔬果摊亭',HIGH,[(-84.6,-37.3)]),('flowers','花商亭',HIGH,[(17,-38.1)])]:
        add(key,title,'街具',ward,'铸铁柱撑起小屋盖，柜台与站台或街边人流相接。',places,lambda m,k=key:shelter(m,k))
    for key,title,ward,places in [
        ('postbox','红色柱形邮筒',HIGH,[(-43,-42,.2),(-27,-54.4,.2),(94,-54.2,.2)]),
        ('hydrant','街角消防栓',MOTOR,[(82,-55,.18),(-73,-54.9,.18),(16,-42.3,.18)]),
        ('tramstop','有轨电车站牌',HIGH,[(-72,-42,.2),(-21,-42,.2),(12,-42,.2),(89,-42,.2)]),
        ('busstop','公共汽车站牌',MOTOR,[(-21,-54.3,.2),(89,-54.3,.2),(-72,-54.3,.2)]),
        ('cabstand','出租汽车候车牌',RAIL,[(-32,-41.8,.2)]),('milepost','铸铁路程指示牌',CANAL,[(33,-41.8,.2)]),
        ('notice','市政通告栏',SOUTH,[(-64,-75.3,.1)]),('timetable','列车时刻牌',RAIL,[(-29,-26.4,1.03)]),
        ('poster','剧场海报栏',HIGH,[(6,-55.0,.15)]),('scoreboard','工厂轮班告示',WORKS,[(-6,35.6)]),
        ('weighscale','包裹秤',HIGH,[(-41,-40.65,.2)]),('waterpump','手压汲水泵',SOUTH,[(-39,-75.4)]),
        ('standpipe','公共取水栓',WEST,[(-100,21.3)]),('bicycle','安全型自行车',HIGH,[(-33,-54.6,.18),(-24,-54.65,.18),(2,-42,.17)]),
        ('barrow','铁皮独轮货斗车',WORKS,[(-3,33.1)]),('luggage','行李平板车',RAIL,[(-18,-26.6,1.03)]),
        ('porter','站务手推车',RAIL,[(-31,-26.7,1.04)]),('handtruck','邮袋推车',HIGH,[(-47,-40.7,.15)]),
        ('clockpost','站前双面街钟',RAIL,[(-33,-41.6,.2)]),('telephone','木框公用电话亭',HIGH,[(-52,-41)]),
        ('newsrack','折叠报架',HIGH,[(-61.8,-38.8)]),('awning','条纹伸展雨篷',HIGH,[(-57.2,-54.96,.1,180)]),
        ('mailchute','邮局信件投递箱',HIGH,[(-39.5,-40.1,.2)]),('railing','铸铁街道护栏',SOUTH,[(x,-76.1,.1) for x in (-63,-60,-57,-35,-32,-13)]),
        ('fountain','工人饮水泉',SOUTH,[(-34,-74.6)]),('firebell','消防召集钟',MOTOR,[(80,-58)]),
        ('horse_trough','石制饮马槽',MOTOR,[(112,-42,.17)])]:
        add(key,title,'街具',ward,'按所在街区的实际用途和行人尺度制作。',places,lambda m,k=key:boxwork(m,k))
    add('waiting_bench','站台木条长椅','铁路',RAIL,'铸铁支座固定木条座面，沿站棚排列。',[(x,-27.0,1.03,180) for x in (-33,-26,-13,-9)],bench)

