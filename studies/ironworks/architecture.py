"""Railway, coal, power, textile and municipal architecture, built in local coordinates."""
import math
from collection import add
from works import arch, gable, hall, chimney, railing, gas_holder, furnace
from railway import truss


def sign(m,text,x,y,z,w,h,paint='bottle'):
    m.box(x,y,z-h/2,w,.16,h,paint)
    for zz in (z-h/2+.04,z+h/2-.10): m.box(x,y-.1,zz,w,.045,.06,'brass')
    m.inscription(text,x,y-.092,z,h*.83,w-.29)


def cornice(m,x,y,z,l,w):
    for dz,pad,h,paint in [(0,.18,.22,'kiln'),(.22,.38,.13,'buff'),(.35,.61,.16,'stone')]:
        m.box(x,y,z+dz,l+pad,w+pad,h,paint)


def clock(m,x,y,z,r):
    m.tube((x,y+.1,z),(x,y-.06,z),r*1.12,'iron',n=32)
    m.tube((x,y-.06,z),(x,y-.09,z),r,'linen',n=32)
    for i in range(12):
        a=i*math.tau/12
        m.beam((x+r*.78*math.sin(a),y-.11,z+r*.78*math.cos(a)),
               (x+r*.93*math.sin(a),y-.11,z+r*.93*math.cos(a)),r*.063,'black')
    m.beam((x,y-.13,z),(x-r*.47,y-.13,z+r*.28),.085*r,'black')
    m.beam((x,y-.14,z),(x+r*.66,y-.14,z+r*.20),.066*r,'black')


def hip(m,x,y,z,l,w,h,paint='slate',ridge=.60):
    base=[(x-l/2,y-w/2,z),(x+l/2,y-w/2,z),(x+l/2,y+w/2,z),(x-l/2,y+w/2,z)]
    a=(x-l*ridge/2,y,z+h); b=(x+l*ridge/2,y,z+h)
    m.solid(base+[a,b],[(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4)],paint)
    m.beam(a,b,.17,'zinc')


def lantern(m,x,y,z,l,w):
    m.box(x,y,z,l,w,1.18,'glass')
    for i in range(max(3,round(l/1.45))+1):
        xx=x-l/2+l*i/max(3,round(l/1.45))
        for dy in (-1,1):m.box(xx,y+dy*w/2,z,.085,.13,1.21,'iron')
    hip(m,x,y,z+1.17,l+.42,w+.40,.86,'copper')


def station(m):
    m.box(0,0,0,24,8.2,.44,'stone');m.box(0,0,.43,23.6,7.9,5.2,'brick')
    for x in (-8.8,-5.8,5.8,8.8):arch(m,x,-3.98,.82,2.1,3.68)
    for side in (-1,1):
        m.box(side*10.5,-3.93,.45,.73,.63,5.15,'buff')
    cornice(m,0,0,5.54,23.6,7.9);hip(m,0,0,6.03,24.5,8.7,2.55)
    m.box(0,-1.65,.42,6.72,6.85,9.18,'brick')
    for x in (-2.9,2.9):m.box(x,-4.99,.48,.51,.50,9.45,'buff')
    for x in (-1.54,0,1.54):arch(m,x,-5.10,.60,1.23,3.12)
    sign(m,'GREYWICK CENTRAL',0,-5.17,4.47,6.74,1.14)
    clock(m,0,-5.13,7.45,1.40)
    cornice(m,0,-1.65,9.53,6.72,6.85);hip(m,0,-1.65,10.02,7.2,7.3,3.45,'copper',.17)
    m.lathe(0,-1.65,[(13.45,.25),(14.1,.19),(15.15,.04)],'brass',12)
    for x in (-6,6):
        m.box(x,-4.95,.05,3,2,.18,'stone')


def trainshed(m):
    for x in (-12,-8,-4,0,4,8,12):
        for y in (-2.85,2.85):
            m.box(x,y,0,.62,.65,.55,'stone')
            m.beam((x,y,.55),(x,y,5.65),.20,'bottle')
            m.beam((x,y,3.65),(x,y*.48,5.43),.16,'bottle')
        for j in range(12):
            def p(k): return (x,-4.65+k*9.3/12,5.22+1.98*math.sin(k*math.pi/12))
            m.beam(p(j),p(j+1),.15,'bottle')
            if x<12:
                a,b=p(j),p(j+1)
                m.face([a,(x+4,a[1],a[2]),(x+4,b[1],b[2]),b],'glass' if 3<=j<=8 else 'zinc')
        m.beam((x,-4.35,5.22),(x,4.35,5.22),.13,'iron')
        for y in (-2,0,2):m.beam((x,y,5.22),(x,y,7.16-abs(y)*.22),.075,'iron')
    for y in (-4.55,4.55):m.beam((-12,y,5.2),(12,y,5.2),.18,'bottle')


def winding(m):
    for dx in (-2.05,2.05):
        for y in (-2.05,2.05):
            m.box(dx,y,0,1.5,1.45,.64,'stone')
            m.beam((dx,y,.6),(dx*.76,y*.70,16.5),.54,'iron')
        m.beam((dx,7.7,.49),(dx*.76,1.4,16.5),.52,'oxide')
        for k in range(4):
            z=k*3.78+.85;wide=2.05-k*.09
            m.beam((dx,-wide,z),(dx,wide-.1,z+3.78),.18,'oxide')
            m.beam((dx,wide,z),(dx,-wide+.1,z+3.78),.18,'oxide')
    for z in (4.7,8.45,12.2,16.1):
        m.box(0,0,z,4.4,3.8,.31,'iron')
        m.beam((-2,-1.87,z),(2,-1.6,z+3.3),.17,'oxide')
    for x in (-1.12,1.12):
        # Head sheaves in vertical YZ planes.
        def sheave(w):
            for i in range(24):
                a=i*math.tau/24;b=(i+1)*math.tau/24
                p=(0,2.03*math.cos(a),2.03*math.sin(a))
                q=(0,2.03*math.cos(b),2.03*math.sin(b))
                w.beam(p,q,.20,'oxide')
                if i%2==0:w.beam((0,0,0),p,.13,'iron')
        m.joint('headSheave' if x<0 else 'returnSheave',(x,0,17.7),sheave)
        m.beam((x,-1.9,17.85),(x,-1.9,.9),.062,'black')
        m.beam((x,.7,19.55),(x,12.4,3.52),.073,'black')
    gable(m,0,0,20.0,5.85,5.6,1.04,'roof')
    for x in (-2.20,2.20):m.beam((x,0,16.2),(x,0,20.2),.18,'iron')
    sign(m,'No. 2   PIT',0,-2.01,11.6,3.94,.97)


def conveyor(m):
    for x in (-7,0,7):
        z=3.7+(x+7)*.28
        for y in (-1,1):
            m.beam((x,y,0),(x,y,z),.21,'iron')
            m.beam((x,-y,.3),(x,y,z-.2),.13,'oxide')
    for y in (-1.04,1.04):
        for dz in (0,1.56): m.beam((-8,y,3.4+dz),(8,y,7.88+dz),.21,'iron')
        for i in range(8):
            x=-8+i*2;z=3.4+i*.56
            m.beam((x,y,z),(x+2,y,z+2.12),.13,'oxide')
    m.beam((-8,0,3.8),(8,0,8.28),1.88,'black',.18)
    m.beam((-8,0,5.15),(8,0,9.63),2.5,'zinc',.15)


def mill(m):
    l,w,h=29,10,11.3
    m.box(0,0,0,l+.8,w+.6,.68,'stone');m.box(0,0,.55,l,w,h-.55,'brick')
    for z in (.91,4.45,8.02):
        for i in range(9):arch(m,(i-4)*3.12,-5.04,z,2.00,2.47)
        for y in (-3,0,3):arch(m,l/2+.04,y,z,2,2.47,True)
    for x in range(-14,15,7):m.box(x,-5.05,.62,.5,.51,10.7,'kiln')
    cornice(m,0,0,h,l,w);hip(m,0,0,h+.46,l+.6,w+.6,2.5)
    lantern(m,0,0,h+2.09,17.8,2.5)
    m.box(-11,0,10.6,5.1,6.9,5.35,'brick')
    cornice(m,-11,0,15.89,5.1,6.9);hip(m,-11,0,16.36,5.66,7.31,1.73,'copper')
    sign(m,'NORTH SPINNING CO.',0,-5.35,7.45,13.2,.85,'wine')


def power(m):
    hall(m,0,0,25,13,9.2)
    for x in (-11.8,-5.9,0,5.9,11.8):
        m.box(x,-6.62,.5,.85,.74,9.7,'buff')
        m.box(x,-6.62,9.7,1.29,1.13,.75,'stone')
    m.box(0,-6.76,6.35,8.8,1.1,3.47,'brick')
    sign(m,'MUNICIPAL ELECTRIC',0,-7.36,8.1,8.55,1.43)
    for x in (-8,0,8):
        lantern(m,x,0,11.58,5.5,2.15)


def elevator(m):
    for x in (-4.25,0,4.25):
        for y in (-2.15,2.15):
            m.lathe(x,y,[(0,2.16),(.55,2.2),(12.5,2.15),(12.8,2.18),(13.67,.45)],'buff',24)
            for z in (2,6,10):m.lathe(x,y,[(z,2.18),(z+.09,2.18)],'stone',24)
    m.box(0,0,12.95,13.6,2.64,2.26,'teal');gable(m,0,0,15.18,14.18,3.1,.76,'zinc')
    m.box(-7.79,0,0,3.7,5.8,18.25,'brick');cornice(m,-7.79,0,18.25,3.7,5.8)
    for z in (2,6,10,14):arch(m,-7.79,-2.93,z,1.82,2.55)
    sign(m,'GRAIN',0,-4.32,9.0,6.25,1.80,'bottle')


def retort(m):
    for i in range(5):
        x=(i-2)*2.65
        m.box(x,0,.1,2.57,4.85,3.85,'kiln')
        m.lathe(x,1.12,[(3.9,.64),(5.25,.5),(5.64,.48)],'iron',14)
        m.box(x,-2.48,.64,1.45,.21,1.95,'black');m.box(x,-2.61,.73,.85,.05,.36,'ember')
        m.tube((x,.8,5.5),(x,-.45,5.5),.24,'oxide')
    m.tube((-6,-.45,5.51),(6,-.45,5.51),.36,'teal')
    for x in (-6.3,6.3): m.beam((x,-.5,0),(x,-.5,5.84),.21,'iron')


def pump_station(m):
    hall(m,0,0,12,6.1,4.3)
    for y in (-2.2,0,2.2):
        m.tube((5.7,y,1.6),(8.3,y,1.6),.48,'teal')
        m.tube((8.25,y,1.61),(8.25,y,.05),.47,'iron')
    sign(m,'PUMP HOUSE',0,-3.24,3.56,6.91,.91)


def clocktower(m):
    m.box(0,0,0,4.6,4.6,.5,'stone');m.box(0,0,.5,3.85,3.85,10.7,'kiln')
    for z in (1.1,7.6,10.7):cornice(m,0,0,z,3.93,3.93)
    clock(m,0,-1.97,9.15,1.02)
    for x in (-.82,.82):arch(m,x,-1.97,3.1,1.18,3.23)
    m.lathe(0,0,[(11.25,2.78),(12.1,2.54),(13.75,.9),(14.18,.7),(15.3,.07)],'copper',4)


def shop(m,label,l,floors,form,paint):
    w=6.5; h=3.28+(floors-1)*2.68
    m.box(0,0,0,l+.18,w+.19,.32,'stone');m.box(0,0,.32,l,w,h-.32,paint)
    for side in (-1,1):
        m.box(side*(l/2-.21),-3.26,.30,.4,.35,h-.24,'buff')
    for x in (-l*.31,l*.30):
        m.box(x,-3.30,.50,l*.32,.10,1.99,'glass')
        m.box(x,-3.38,.53,.075,.09,1.96,'brass')
        for z in (.53,1.96):m.box(x,-3.4,z,l*.34,.10,.09,'bottle')
        m.box(x,-3.38,.20,l*.34,.28,.32,'glaze')
    m.box(0,-3.32,.32,l*.19,.16,2.1,'wood');m.box(0,-3.42,1.16,l*.12,.06,1.08,'glass')
    sign(m,label,0,-3.51,2.93,l-.48,.78,{'arcade':'bottle','dormer':'wine','bay':'cobalt','step':'teal','mansard':'black'}[form])
    n=max(2,round(l/2.25))
    for j in range(floors-1):
        for i in range(n):
            x=(i+.5)*l/n-l/2
            arch(m,x,-3.3,3.72+j*2.68, min(1.24,l/n*.60),1.83)
        m.box(0,-3.30,3.40+j*2.68,l+.17,.38,.14,'buff')
    cornice(m,0,0,h,l,w)
    if form in ('mansard','dormer'):
        hip(m,0,0,h+.46,l+.42,w+.45,2 if form=='mansard' else 1.57,'slate')
        for x in (-l*.28,l*.28):
            m.box(x,-1.35,h+.81,1.18,1.17,1.34,'kiln');gable(m,x,-1.35,h+2.07,1.52,1.47,.46)
            arch(m,x,-1.97,h+1.02,.72,.81)
    elif form=='step':
        for j in range(3):m.box(0,-3.15,h+.45+j*.39,l*(.76-.18*j),.38,.42,'brick')
        gable(m,0,0,h+.45,l+.25,6.58,1.21)
    else:
        hip(m,0,0,h+.45,l+.30,6.85,1.34)
        if form=='bay':
            for x in (-l*.26,l*.26):
                m.box(x,-3.61,3.58,1.52,.84,1.94,'bottle')
                m.box(x,-4.05,3.8,1.28,.05,1.38,'glass')
                m.box(x,-3.62,5.51,1.69,1.03,.16,'buff')
        else:
            for x in (-l*.40,l*.40):m.beam((x,-4.5,.14),(x,-4.5,2.56),.1,'iron')
            m.beam((-l/2,-4.08,2.53),(l/2,-4.08,2.53),1.31,'canvas',.13)
    for x in (-l*.32,l*.35):
        m.box(x,.66,h+.72,.61,.73,1.63,'brick')
        m.lathe(x,.66,[(h+2.35,.19),(h+2.77,.17)],'oxide',8)
    rear=w/2+.04
    m.box(-l*.26,rear,.30,.89,.16,1.98,'bottle')
    m.box(-l*.26,rear+.12,.30,1.18,.53,.13,'stone')
    for j in range(floors):
        for x in (-l*.22,l*.22):
            if j==0 and x<0:continue
            z=.86 if j==0 else 3.64+(j-1)*2.68
            m.box(x,rear,z,1.11,.15,1.52,'stone')
            m.box(x,rear+.09,z+.11,.91,.06,1.28,'glass')
            m.box(x,rear+.14,z+.11,.059,.05,1.28,'wood')
            m.box(x,rear+.14,z+.74,.92,.05,.067,'wood')
            m.box(x,rear+.12,z-.12,1.34,.34,.16,'buff')
    m.tube((l*.39,rear+.19,.28),(l*.39,rear+.19,h+.1),.082,'iron',n=8)
    for y in (-1.85,.7):
        for j in range(1,floors):arch(m,l/2+.045,y,3.68+(j-1)*2.68,1.07,1.65,True)
    if form in ('bay','step'):
        m.box(0,rear+.55,2.98,l*.66,1.19,.17,'iron')
        railing(m,(-l*.33,rear+1.12,3.14),(l*.33,rear+1.12,3.14),.83,1.12)
        for i in range(11):m.box(l*.26+i*.20,rear+.56,2.86-i*.245,.23,.89,.13,'wood')
    if label=='PHOTOGRAPHIC':
        for i in range(5):
            x=-2+i*.96
            m.face([(x,-2.3,h+.92),(x+.91,-2.3,h+.92),(x+.91,0,h+2.51),(x,0,h+2.51)],'glass')
    if label in ('DISPENSARY','BOOKSELLER'):
        m.lathe(l*.36,-2.57,[(h+.38,1.22),(h+.68,1.26),(h+1.9,.93),(h+2.47,.41),(h+2.92,.09)],'copper',8)


def civic(m,kind,label,l,w,h):
    paint='buff' if kind in ('bank','library','office') else 'brick'
    m.box(0,0,0,l+.7,w+.8,.51,'stone');m.box(0,0,.51,l,w,h-.51,paint)
    n=max(3,round(l/3.35))
    for i in range(n):
        x=(i+.5)*l/n-l/2
        for j in range(2 if h>6.8 else 1):
            arch(m,x,-w/2-.06,.8+j*3.22,l/n*.62,2.4)
    for y in (-w*.28,w*.28):arch(m,l/2+.055,y,.89,w*.24,2.9,True)
    for i in range(n):
        x=(i+.5)*l/n-l/2
        for j in range(2 if h>6.8 else 1):
            z=1+j*3.22
            m.box(x,w/2+.04,z,1.44,.13,2.06,'stone')
            m.box(x,w/2+.13,z+.12,1.22,.05,1.78,'glass')
            m.box(x,w/2+.17,z+.12,.062,.04,1.78,'iron')
            m.box(x,w/2+.18,z+.97,1.22,.04,.065,'iron')
        if i%2==0:
            m.box(x,-w/2-.09,.45,.34,.3,h-.48,'buff')
    cornice(m,0,0,h,l,w)
    if kind in ('hall','library','bank'):
        for x in (-2.9,-1.0,1.0,2.9):
            m.lathe(x,-w/2-1.0,[(.40,.38),(.73,.38),(.89,.24),(4.04,.20),(4.17,.36),(4.44,.36)],'buff',12)
        m.box(0,-w/2-.55,4.42,7.32,2.21,.49,'stone')
        m.face([(-3.75,-w/2-1.74,4.88),(3.75,-w/2-1.74,4.88),(0,-w/2-1.74,6.14)],'buff')
        for i in range(3):m.box(0,-w/2-1.85+i*.35,i*.13,7.52,.85,.15,'stone')
    if kind in ('fire','garage'):
        for x in (-l*.26,l*.24):
            m.box(x,-w/2-.17,.32,l*.35,.24,3.2,'wine' if kind=='fire' else 'bottle')
            for dx in (-.4,.4):m.box(x+dx,-w/2-.32,2.22,.54,.07,.74,'glass')
    if kind=='market':
        lantern(m,0,0,h+1.4,l*.71,2.85)
    if kind=='fire':
        x=l*.39
        m.box(x,1.3,h-.25,3.6,4.1,4.7,'kiln');cornice(m,x,1.3,h+4.43,3.6,4.1)
        for z in (h+.45,h+2.38):arch(m,x,-.79,z,1.21,1.38)
    if kind=='office':lantern(m,0,0,h+1.44,l*.39,2.8)
    hip(m,0,0,h+.49,l+.62,w+.62,1.9,'copper' if kind=='bank' else 'slate')
    sign(m,label,0,-w/2-.39,min(h-.48,6.4),min(10,l-.8),.9,'wine' if kind=='fire' else 'bottle')

