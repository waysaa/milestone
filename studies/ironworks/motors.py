"""Edwardian road motors, electric streetcars, passenger rolling stock and canal craft."""
import math
from collection import add
from wards import MOTOR,HIGH,RAIL,CANAL,SOUTH,EAST
from architecture import sign


def ring_wheel(m,r,side=0,paint='brass',thick=.12):
    n=20;inside=r*.77
    pts=[(rad*math.cos(i*math.tau/n),side+dy,rad*math.sin(i*math.tau/n))
         for dy,rad in ((-thick/2,r),(thick/2,r),(-thick/2,inside),(thick/2,inside)) for i in range(n)]
    faces=[]
    for i in range(n):
        j=(i+1)%n;faces.extend(((i,n+i,n+j,j),(i,j,2*n+j,2*n+i),(n+j,n+i,3*n+i,3*n+j),(2*n+j,3*n+j,3*n+i,2*n+i)))
    m.solid(pts,faces,'rubber' if r<.75 else 'iron')
    m.tube((0,side-thick*.74,0),(0,side+thick*.74,0),r*.20,paint,n=12)
    for i in range(12):
        a=i*math.tau/12
        m.beam((0,side,0),(r*.82*math.cos(a),side,r*.82*math.sin(a)),r*.09,paint)


def cowl(m,x1,x2,w,z,h,paint,open_back=False):
    outline=[(-.5,0),(.5,0),(.5,.68),(.39,.94),(0,1),(-.39,.94),(-.5,.68)]
    pts=[(x,y*w,z+t*h) for x in (x1,x2) for y,t in outline]
    n=len(outline)
    caps=[tuple(range(n,2*n))]
    if not open_back:caps.append(tuple(reversed(range(n))))
    m.solid(pts,caps+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],paint)


def seat(m,x,y,z,w):
    m.box(x,y,z,.46,w,.15,'wood')
    m.box(x-.22,y,z+.1,.12,w,.44,'wine')


def driver(m,x,y,z):
    m.lathe(x,y,[(z,.12),(z+.31,.16),(z+.45,.12)],'slate',8)
    m.lathe(x,y,[(z+.41,.09),(z+.48,.12),(z+.65,.103)],'skin',9)
    m.lathe(x+.012,y,[(z+.61,.14),(z+.69,.105)],'black',9)
    for dy in (-.12,.12):m.beam((x+.04,y+dy,z+.35),(x+.28,y+dy,z+.24),.087,'slate')


def motor(m,kind,paint,label):
    paint='motor_'+paint
    long=kind in ('bus','flat','carrier','beer','fire','tanker','tipper','coach')
    l=6.1 if kind=='bus' else (5.25 if long else 3.83)
    w=1.81 if long else 1.55
    r=.52 if long else .41; axles=(-l*.30,l*.30); deck=r+.25
    for dy in (-1,1):
        yy=dy*w*.42
        m.beam((-l*.49,yy,deck-.2),(l*.48,yy,deck-.2),.14,'iron',.19)
    m.box(-.12,0,deck-.04,l*.91,w*.9,.15,'black')
    for xx in axles:
        m.tube((xx,-w*.56,r),(xx,w*.56,r),.09,'iron',n=8)
        for side in (-1,1):
            yy=side*w*.53
            m.joint('tyre', (xx,yy,r),lambda a:rwheel(a,r,paint))
            for i in range(8):
                def point(j):
                    t=math.radians(16+j*18.5)
                    return (xx+(r+.115)*math.cos(t),yy,(r+.115)*math.sin(t)+r)
                m.beam(point(i),point(i+1),.27,'black',.065)
            m.beam((xx-.47,yy*.76,r+.03),(xx,yy*.76,r-.06),.095,'iron')
            m.beam((xx,yy*.76,r-.06),(xx+.47,yy*.76,r+.03),.095,'iron')
    hood_x=l*.455; firewall=l*.14
    cowl(m,firewall,hood_x,w*.66,deck+.08,.57 if long else .49,paint)
    radiator_z=deck+.10
    m.box(hood_x,0,radiator_z,.13,w*.67,.5,'brass')
    m.box(hood_x+.072,0,radiator_z+.055,.022,w*.55,.39,'black')
    for i in range(8):m.box(hood_x+.089,(i-3.5)*w*.065,radiator_z+.07,.018,.019,.34,'steel')
    for yy in (-w*.44,w*.44):
        m.tube((hood_x-.12,yy,deck+.36),(hood_x+.09,yy,deck+.36),.135,'brass',n=12)
        m.tube((hood_x+.09,yy,deck+.36),(hood_x+.11,yy,deck+.36),.11,'lit',n=12)
        for i in range(5):m.box(firewall+.22+i*.11,yy*.75,deck+.20,.036,.025,.235,'black')
        m.box(0,yy*1.27,deck-.05,l*.38,.27,.085,'wood')
    m.box(firewall-.12,0,deck+.13,.13,w*.87,.74,paint)
    m.box(firewall-.13,0,deck+.88,.032,w*.85,.40,'windscreen')
    m.box(firewall-.13,0,deck+1.29,.066,w*.91,.044,'brass')
    for yy in (-w*.44,w*.44):
        m.beam((firewall-.13,yy,deck+.83),(firewall-.13,yy,deck+1.33),.05,'brass')
    seat(m,firewall-.57,0,deck+.18,w*.87)
    driver(m,firewall-.6,-.23,deck+.37)
    m.tube((firewall-.33,-.23,deck+.52),(firewall-.24,-.23,deck+.79),.044,'iron')
    bodyx=-l*.235;bodyl=l*.46
    if kind in ('tourer','taxi','coupe','coach'):
        m.box(bodyx,0,deck+.08,bodyl,w*.87,.44,paint)
        seat(m,bodyx-.15,0,deck+.48,w*.80)
        if kind!='tourer':
            cowl(m,bodyx-bodyl*.45,bodyx+bodyl*.36,w*.90,deck+.56,.86,paint)
            for yy in (-w*.46,w*.46):
                m.box(bodyx,yy,deck+.74,.83,.035,.46,'glass')
                m.box(bodyx,yy*1.02,deck+.75,.074,.037,.46,'brass')
            m.box(bodyx,0,deck+1.42,bodyl*.99,w*1.02,.13,'black')
        else:
            for yy in (-.62,.62):
                m.beam((bodyx-.65,yy,deck+.49),(bodyx-.26,yy,deck+1.18),.065,'iron')
            m.box(bodyx-.65,0,deck+.75,.33,w*.97,.32,'canvas')
    elif kind in ('postal','delivery','ambulance','bread'):
        cowl(m,bodyx-bodyl*.56,bodyx+bodyl*.5,w*.94,deck+.09,1.38,paint,kind=='postal')
        m.box(bodyx,0,deck+1.47,bodyl*1.12,w*1.02,.105,'black')
        for yy in (-1,1):
            m.box(bodyx,yy*w*.476,deck+.47,bodyl*.91,.034,.53,'cream')
        m.inscription(label,bodyx,-w*.48-.016,deck+.73,.29,bodyl*.84,'black')
        if kind=='postal':
            for s in (-1,1):
                def door(q,s=s):
                    q.box(0,-s*w*.222,0,.082,w*.44,1.12,paint)
                    q.box(-.055,-s*w*.39,.46,.056,.054,.17,'brass')
                m.joint('doorL' if s<0 else 'doorR',(bodyx-bodyl*.56,s*w*.445,deck+.10),door)
        else:m.box(bodyx-bodyl*.57,0,deck+.21,.062,.044,1.18,'brass')
    elif kind=='bus':
        bx=-.56;bl=4.56
        m.box(bx,0,deck+.08,bl,w,.79,paint)
        for yy in (-w*.45,w*.45):m.box(bx,yy,deck+.86,bl,.026,.91,'windscreen')
        for xx in (-1.8,-.76,.31):seat(m,xx,0,deck+.2,w*.77)
        for yy in (-w*.49,w*.49):
            for i in range(8):m.box(bx-bl/2+i*bl/7,yy,deck+.82,.078,.08,.98,'cream')
            m.box(bx,yy,deck+.64,bl,.08,.15,'cream')
        m.box(bx,0,deck+1.78,bl+.26,w*1.11,.12,'cream')
        for j in range(5):seat(m,bx-1.56+j*.77,0,deck+1.92,w*.79)
        for j in (0,2):driver(m,bx-1.61+j*.77,.31,deck+2.11)
        for yy in (-w*.52,w*.52):
            for i in range(6):m.box(bx-2.17+i*.86,yy,deck+1.9,.055,.055,.55,'bottle')
            m.beam((bx-2.2,yy,deck+2.45),(bx+2.2,yy,deck+2.45),.075,'brass')
        for i in range(7):m.box(-2.80, -.64+i*.20,deck+i*.235,.54,.24,.10,'wood')
        m.inscription('GREYWICK OMNIBUS',bx,-w*.505,deck+.43,.26,bl*.87)
    else:
        m.box(bodyx,0,deck+.10,bodyl*1.15,w,.16,'wood')
        for yy in (-w*.46,w*.46):
            m.box(firewall-.63,yy,deck+.29,1.15,.1,.51,paint)
            for xx in (firewall-1.18,firewall-.14):m.box(xx,yy,deck+.68,.065,.065,.83,paint)
        m.box(firewall-.65,0,deck+1.50,1.39,w*1.08,.12,paint)
        if kind in ('flat','carrier','tipper','beer'):
            sideh=.72 if kind=='tipper' else .28
            for yy in (-w*.50,w*.5):m.box(bodyx,yy,deck+.25,bodyl*1.15,.10,sideh,paint)
            if kind=='flat':
                for i in range(5):m.beam((bodyx-bodyl*.51,(i-2)*.24,deck+.36),(bodyx+bodyl*.51,(i-2)*.24,deck+.36),.18,'steel')
            elif kind=='beer':
                for xx in (-.62,.25):
                    for yy in (-.4,.4):m.lathe(bodyx+xx,yy,[(deck+.27,.30),(deck+.67,.36),(deck+1,.3)],'wood',12)
            elif kind=='tipper':m.lathe(bodyx,0,[(deck+.29,.82),(deck+.98,.51),(deck+1.13,.17)],'coal',10)
        elif kind=='tanker':
            m.tube((bodyx-bodyl*.52,0,deck+.82),(bodyx+bodyl*.52,0,deck+.82),.68,'zinc',n=22)
            for dx in (-.66,.66):m.tube((bodyx+dx,0,deck+.82),(bodyx+dx+.08,0,deck+.82),.705,'iron',n=22)
            m.lathe(bodyx,0,[(deck+1.44,.19),(deck+1.57,.21)],'brass')
        else:
            for yy in (-.5,.5):m.beam((-2.62,yy,deck+1.23),(1.24,yy,deck+1.67),.105,'wood')
            for k in range(12):
                x=-2.56+k*.334;z=deck+1.24+k*.038
                m.beam((x,-.5,z),(x,.5,z),.075,'wood')
            m.tube((bodyx,-.5,deck+.69),(bodyx,.5,deck+.69),.44,'red',n=18)


def rwheel(m,r,paint):ring_wheel(m,r,paint=paint,thick=.17 if r>.44 else .12)


def streetcar(m):
    l,w=7.85,2.03
    for xx in (-2.25,2.25):
        for yy in (-.73,.73):m.joint('railwheel',(xx,yy,.41),lambda q:ring_wheel(q,.41,paint='iron'))
    m.box(0,0,.57,l,w,.24,'iron')
    m.box(0,0,.81,l-1.32,w,.95,'wine')
    for yy in (-1.03,1.03):
        m.box(0,yy,1.76,6.62,.035,.93,'windscreen')
        for k in range(9):m.box(-3.28+k*.82,yy*1.015,1.72,.09,.09,1.13,'cream')
        m.box(0,yy*1.015,1.56,6.66,.08,.13,'brass')
    for xx in (-3.55,3.55):
        m.box(xx,0,.82,.11,w,.91,'wine');m.box(xx,0,1.74,.06,w*.75,.7,'glass')
        m.tube((xx,0,1.28),(xx+math.copysign(.13,xx),0,1.28),.19,'brass')
    m.box(0,0,2.75,8.08,2.36,.17,'canvas')
    for x in (-2.4,-1.4,-.4,.6,1.6,2.4):seat(m,x,0,1.24,1.59)
    for x in (-2.4,-.4,1.6):driver(m,x,.26,1.47)
    cowl(m,-2.61,2.61,1.15,2.91,.30,'bottle')
    m.beam((.6,0,3.11),(-2.43,0,5.52),.091,'iron')
    m.tube((-2.43,-.18,5.53),(-2.43,.18,5.53),.11,'black')
    m.inscription('BOROUGH   TRAMWAYS',0,-1.037,1.22,.38,5.63,'white')


def coach_rail(m):
    for xx in (-3.15,-2.24,2.24,3.15):
        for yy in (-.75,.75):m.joint('railwheel',(xx,yy,.46),lambda q:ring_wheel(q,.46,paint='iron'))
    m.box(0,0,.73,9,2.44,.28,'black');m.box(0,0,1.0,8.62,2.35,1.03,'bottle')
    for yy in (-1.18,1.18):
        m.box(0,yy,2.03,8.55,.095,1.04,'glass')
        for i in range(10):m.box(-4.19+i*.93,yy*1.022,1.95,.12,.11,1.19,'wood')
    cowl(m,-4.53,4.53,2.67,3.05,.42,'slate')
    for x in (-4.3,4.3):m.box(x,0,1.06,.1,2.34,2.04,'wood')


def tug(m):
    rings=[(-3.7,.16),(-3.2,.87),(-2.58,1.23),(1.94,1.3),(3.2,.79),(3.91,.04)]
    for (a,w),(b,v) in zip(rings,rings[1:]):
        for side in (-1,1):
            m.face([(a,side*w,-.18),(b,side*v,-.18),(b,side*v*.82,-.83),(a,side*w*.82,-.83)],'black')
        m.face([(a,-w,-.18),(b,-v,-.18),(b,v,-.18),(a,w,-.18)],'wood')
    m.box(-.4,0,-.17,3.3,1.87,.91,'teal')
    m.box(.31,0,.74,1.48,1.62,.79,'glass');m.box(.31,0,1.51,1.76,1.94,.13,'cream')
    m.joint('stack',(-1.5,0,.74),lambda q:q.lathe(0,0,[(0,.34),(1.54,.29),(1.73,.34)],'black',18))
    for side in (-1,1):
        for xx in (-2.9,-1.8,1.6,2.7):m.tube((xx,side*1.18,-.28),(xx,side*1.30,-.28),.19,'rubber')
    m.joint('stack',(2.65,0,-.1),lambda q:q.beam((0,0,0),(0,0,2.22),.075,'wood'))


def vehicles():
    entries=[
      ('bus','敞顶双层公共汽车','bus','bottle','',0),
      ('tourer','折篷敞篷旅行车','tourer','bottle','',2),
      ('taxi','封闭后舱出租汽车','taxi','wine','',4),
      ('steel_lorry','长车身型钢货车','flat','teal','',6),
      ('mail_van','邮政厢式汽车','postal','wine','ROYAL POST',8),
      ('beer_lorry','酒桶配送货车','beer','bottle','',10),
      ('oil_lorry','铆接油罐车','tanker','cobalt','',12),
      ('delivery','合作社送货车','delivery','teal','GROCERY',14),
      ('coupe','双座硬顶轿车','coupe','cobalt','',16),
      ('coal_lorry','侧板运煤车','tipper','oxide','',18),
      ('baker_van','高顶面包配送车','bread','ochre','BAKERY',20),
      ('ambulance','诊疗所救护汽车','ambulance','canvas','INFIRMARY',22),
      ('fire_engine','带梯机动消防泵车','fire','red','',24),
    ]
    for key,title,kind,paint,label,slot in entries:
        parked={'fire_engine':(87,-54.7,0,90),'ambulance':(-47,-75.5,0,0)}
        p=parked.get(key,(-120+slot*9,-45.1,.16,0))
        add(key,title,'汽车',MOTOR if key in ('bus','fire_engine') else HIGH,
            {'bus':'上下两层座席与外露楼梯，往返车站、市场和东埠总站。',
             'steel_lorry':'平板车装载成束型钢，沿工业大道过桥。','mail_van':'封闭车厢在邮电局门前收发邮袋。'}.get(key,'窄胎辐轮、分体翼子板和立式散热器配合其专用车身。'),
            [p],lambda m,k=kind,p=paint,l=label:motor(m,k,p,l),None if key in parked else 'motor')
    add('tram','架空取电有轨电车','轨道车辆',HIGH,'双端驾驶室在两端折返，集电杆沿街道中央的接触线运行。',
        [(0,-48,.19,0)],streetcar,'tram')
    add('passenger','铁路三等客车','轨道车辆',RAIL,'转向架客车编组停靠客站南侧线路。',
        [(0,-23,.76,0),(-9.2,-23,.76,0)],coach_rail,'passenger')
    add('tug','运河蒸汽拖轮','水运',CANAL,'短吃水拖轮在铁桥下往返上下游泊位。',[(48,-24,-2.36,90)],tug,'tug')

