"""Canal cut, quays, industrial backland, housing terrace and scale details."""
import math
import random
from meshkit import Mesh
from region_plan import near_transport
from works import gable, hall, housing, lettering, railing


def channel(y):
    t=min(1,max(0,(y-32)/102))
    return 48+43*t*t*(3-2*t)


def valley_height(x,y):
    # The slopes and the canal floor meet in one continuous ground surface.
    shoulder=abs(y)-8*math.sin(x*.019)-5*math.sin(x*.041)
    shoulder=max(0,shoulder-230)
    saddle=min(1,max(0,(abs(x-channel(y))-12)/62))
    return saddle*saddle*(3-2*saddle)*(17*(1-math.exp(-shoulder*.013)) +         (7+3*math.cos(x*.018))*math.sin(shoulder*.032)**2*min(1,shoulder/32))


def land(m):
    # Two continuous banks. Keep the water surface below the working levels.
    rng=random.Random(5831)
    for side in (-1,1):
        slices=[-3200,*range(-460,469,4),3200]
        for a,b in zip(slices,slices[1:]):
            xa=channel(a)+side*9.7;xb=channel(b)+side*9.7
            steps=[0,*range(12,920,12),3400]
            for u,v in zip(steps,steps[1:]):
                xy=[(xa+u*side,a),(xa+v*side,a),(xb+v*side,b),(xb+u*side,b)]
                pts=[(x,y,valley_height(x,y)-.01) for x,y in xy]
                m.face(pts if side==1 else list(reversed(pts)),'valley')
            def bank_profile(x,y):
                # Keep the working lock vertical and carry the meadow down
                # to a gravel toe in both unengineered reaches of the valley.
                t=min(1,max(0,(y-86)/27,(-179-y)/26))
                t=t*t*(3-2*t)
                old=min(1,max(0,(y-39)/24))*1.9
                spread=old*(1-t)+t*(2.05+.40*math.sin(y*.09+side))
                return [(x-side*spread*f,y,h) for f,h in [(0,-.01),(.18,-.59),(.69,-2.68),(1,-4.5)]]
            left,right=bank_profile(xa,a),bank_profile(xb,b)
            colors=['valley','earth','ballast'] if b<-179 or a>86 else ['stone' if a<52 else 'earth']*3
            for j,color in enumerate(colors):
                p=[left[j],right[j],right[j+1],left[j+1]]
                m.face(p if side==1 else list(reversed(p)),color)
        x=48+side*9.65
        m.box(x,-3,-.24,1.12,76,.32,'stone')
    for y in range(-39,35,4):
        for x in (38.9,57.1):
            m.box(x,y,-3.48,.34,.4,2.99,'wood')
    m.finish()
    m=Mesh('Works paving and terrace')
    m.box(-14,-4.00,.006,91,4.2,.065,'pave')
    m.box(31,8,.005,9.5,53,.06,'pave')
    m.box(-20,32.7,.004,109,4.8,.065,'pave')
    for x,y,l,w in [(-28,5,39,15.5),(-32,20,29,12),(10,13,29,28),(-57,19,17,19),(11,-5,12,6)]:
        m.box(x,y,.07,l,w,.12,'soot')
    # Coal and bulk handling are fenced bays, with irregular slopes and broken crowns.
    for i,(x,y,r) in enumerate([(-43,-8,3),(-49,-8,3.1),(-54,-8,2.7),(25,5,3),(26,11,3.2)]):
        m.box(x,y,.15,r*2.4,r*1.85,.1,'soot')
        for dx in (-r*1.22,r*1.22): m.box(x+dx,y,.18,.21,r*1.9,1.48,'wood')
        N=15
        points=[]
        for k,(sf,z) in enumerate(((1,.25),(.77,.99),(.32,r*.7),(.08,r*.86))):
            for j in range(N):
                a=j*math.tau/N; rad=sf*r*rng.uniform(.89,1.06)
                points.append((x+rad*1.15*math.cos(a),y+rad*.87*math.sin(a),z+rng.uniform(0,.16)))
        m.solid(points,[(j+N*k,(j+1)%N+N*k,(j+1)%N+N*(k+1),j+N*(k+1)) for k in range(3) for j in range(N)]+[tuple(range(3*N,4*N))],'coal')
    # Terraced streets are raised above the boiler island.
    m.box(-23,54,-.02,78,30,2.3,'stone')
    m.box(-23,54,2.27,78.2,30.15,.18,'earth')
    for y in (46.5,57.8):
        x,n = (-48,5) if y==46.5 else (-3,6)
        housing(m,x,y,n,2.46)
        m.box(-24,y-3.8,2.46,73.8,2.65,.08,'pave')
    for i in range(11): m.box(6,36+i*.32,i*.22,3.1,.4,.23,'stone')
    for x in (-61,-40,-16,11): m.box(x,39.1,.1,.6,.68,2.65,'stone')
    for i in range(68):
        x=rng.uniform(-120,124); y=rng.choice([rng.uniform(-84,-31),rng.uniform(64,104)])
        if 33<x<63 or (y < -28 and -145<x<146): continue
        for j in range(rng.randrange(4,9)):
            px=x+rng.uniform(-2.2,2.2);py=y+rng.uniform(-1.5,1.5)
            m.beam((px,py,0),(px+rng.uniform(-.19,.19),py,.32+rng.random()*.48),.065,'grass')


    m.finish()


def tree(m,x,y,h,rng):
    if near_transport(x,y):return
    m.tube((x,y,0),(x+.1,y,h*.66),h*.045,'wood',h*.021,n=7)
    for i in range(4):
        a=i*2.35
        xx=x+math.cos(a)*h*.15; yy=y+math.sin(a)*h*.15
        m.beam((x,y,h*.40),(xx,yy,h*.69),h*.039,'wood')
        zz=h*(.62+.15*rng.random()); r=h*(.17+.08*rng.random())
        m.lathe(xx,yy,[(zz-r,.18*r),(zz-r*.55,r*.8),(zz,r),(zz+r*.6,r*.70),(zz+r,.1*r)],'leaf' if i%2 else 'scrub',8)


def backland(m):
    rng=random.Random(155)
    for i in range(110):
        x=rng.uniform(-157,160); y=rng.uniform(65,103)
        if abs(x-channel(y))<12: continue
        tree(m,x,y,rng.uniform(3.7,8.2),rng)
    for x,y in ((-116,65),(-96,59),(-54,72),(-12,81),(25,67),(66,67),(99,68)):
        for j in range(9):
            xx=x+rng.uniform(-5.5,5.5); yy=y+rng.uniform(-4,4)
            if abs(xx-channel(yy))>11: tree(m,xx,yy,rng.uniform(3,6),rng)
    for i in range(58):
        y=rng.uniform(45,128);x=channel(y)+rng.choice((-1,1))*rng.uniform(11,16)
        tree(m,x,y,rng.uniform(2.8,7.5),rng)
    for i in range(18):
        x=rng.uniform(-66,15);y=rng.uniform(35,38)
        tree(m,x,y,rng.uniform(2.8,5.1),rng)
    for i in range(580):
        x=rng.uniform(-590,610);side=rng.choice((-1,1))
        edge=239+8*math.sin(x*.041)+9*math.sin(x*.018)
        y=side*(edge+rng.uniform(-9,27))
        if abs(x-channel(y))>19 and math.sin(x*.064+side)+math.cos(x*.028)>.12:
            start=len(m.vertices);tree(m,x,y,rng.uniform(3.7,8.6),rng)
            h=valley_height(x,y)
            for j in range(start,len(m.vertices)):
                vx,vy,vz=m.vertices[j];m.vertices[j]=(vx,vy,vz+h)


def telegraph(m):
    for y,xx in [(-27.5,[-96,-76,-57]),(-27.5,[16,34,61,80,100]),(35,[-71,-53,-35,-17,1,19,35])]:
        for x in xx:
            h=5.0 if y>0 else 4.55
            m.tube((x,y,.04),(x,y,h),.115,'wood',.074,n=7)
            m.box(x,y,h-.55,.15,1.65,.16,'wood')
            for k in (-.64,0,.64):
                m.lathe(x,y+k,[(h-.39,.085),(h-.18,.10),(h-.10,.072)],'cream',7)
        for a,b in zip(xx,xx[1:]):
            for k in (-.64,.64):
                for i in range(5):
                    def point(f):
                        return (a+(b-a)*f,y+k,h-.12-1.3*f*(1-f))
                    m.beam(point(i/5),point((i+1)/5),.032,'black')


def quay_crane():
    base=Mesh('Canal_loading_crane')
    base.lathe(0,0,[(0,1.65),(.42,1.65),(.52,1.12),(2.72,.87),(3.35,1.38)],'iron')
    def turret(m):
        m.box(0,0,0,2.65,2.24,1.68,'teal')
        for y in (-.57,.57):
            m.beam((0,y,1.03),(7.1,y,4.98),.20,'iron')
            m.beam((-.88,y,3.38),(7.1,y,4.98),.12,'iron')
            m.beam((-.88,y,3.38),(-.88,y,.98),.16,'iron')
        m.joint('canalFall',(7.1,0,4.97),lambda q:q.tube((0,0,0),(0,0,-6.35),.056,'black'))
        def load(q):
            for x in (-.57,.57):q.beam((0,0,0),(x,0,-.55),.08,'iron')
            q.box(0,0,-1.30,1.61,.98,.76,'wood')
            for x in (-.51,.51):q.box(x,0,-1.31,.12,1.04,.80,'iron')
        m.joint('canalLoad',(7.1,0,-1.38),load)
    base.joint('craneSlew',(0,0,3.32),turret)
    base.finish()


def wharf(m):
    hall(m,73,14,16,10,4.65)
    hall(m,77,32,20,7,4.1)
    for i in range(10):
        x=29+(i%2)*2.4; y=14+(i//2)*2.3
        m.box(x,y,.18,1.78,1.6,1.22,'wood')
        for dx in (-.65,.65): m.box(x+dx,y,.18,.12,1.68,1.3,'iron')
    # Moored canal lighter with a pointed bow, coamings and open coal hold.
    x,y=41,4
    shape=[(-1.45,-4.5),(-.7,-6.1),(0,-6.7),(.74,-6.1),(1.45,-4.5),(1.48,4.9),(.85,5.65),(-.85,5.65),(-1.48,4.9)]
    pts=[(x+a*s,y+b*s,z) for z,s in ((-3.32,.8),(-2.32,1)) for a,b in shape]
    n=len(shape)
    m.solid(pts,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n,n*2))],'black')
    m.box(x,y-.9,-2.29,2.38,7.8,.25,'coal')
    m.box(x,y+3.56,-2.33,2.39,2.73,1.16,'oxide')
    m.box(x,y+3.55,-1.19,2.67,3.01,.14,'cream')
    # Lock gates, a keeper's cabin and a towpath lead into the bend upstream.
    for y in (38,57):
        cx=channel(y)
        for side in (-1,1):
            a=(cx+side*9.55,y,-1.46); b=(cx,y+2.2,-1.46)
            m.beam(a,b,.40,'wood',2.6)
            p=(a[0],a[1],-.02);q=(b[0],b[1],-.02)
            m.beam(p,q,.72,'wood',.15)
            railing(m,p,q,.72,2.4)
    x=channel(46)-12.5
    m.box(x,46,0,3.85,4.2,2.45,'brick')
    gable(m,x,46,2.45,4.27,4.68,1.2)


def yard_details(m):
    for i in range(8):
        x=-3+(i%4)*5.7; y=-5.4+(i//4)*2
        for k in range(4):
            m.tube((x-2,y+k*.29,.42),(x+2,y+k*.29,.42),.135,'oxide')
    for i in range(7):
        x=-71+i*2.25
        m.lathe(x,-5,[(.1,.55),(.18,.59),(1.3,.59),(1.43,.55)],'teal',12)
    hall(m,-79,11,13,7,4)
    # Water tower feeding the steam locomotives.
    x,y=-55,-2
    for dx in (-1.6,1.6):
        for dy in (-1.6,1.6):
            m.beam((x+dx*1.25,y+dy*1.25,0),(x+dx,y+dy,7.2),.23,'iron')
        m.beam((x+dx*1.25,y-2,.4),(x+dx,y+1.6,6.8),.14,'iron')
        m.beam((x+dx*1.25,y+2,.4),(x+dx,y-1.6,6.8),.14,'iron')
    m.lathe(x,y,[(7,2.6),(7.3,2.8),(10.15,2.8),(10.31,2.91),(11.45,.13)],'teal')
    for z in (7.35,8.5,9.8): m.lathe(x,y,[(z,2.87),(z+.09,2.87)],'black')
    # Boundary wall and works gates along the rear road.
    for x,l in [(-49,30),(-18,21),(13,22)]:
        m.box(x,37.35,.05,l,.48,1.47,'brick')
        m.box(x,37.35,1.5,l+.15,.64,.19,'stone')
    for x in (-34,-29, -7, 2): m.box(x,37.35,.05,.93,.9,2.25,'kiln')
    telegraph(m)


def freight_depot(m):
    # The rail approach continues into a brick goods depot and sheds on the east bank.
    hall(m,84,-7,24,8,5.6)
    m.box(84,-12.8,.07,26,3.4,1.0,'brick')
    m.box(84,-12.8,1.06,26.4,3.65,.17,'stone')
    for x in (73,78.5,84,89.5,95):
        m.beam((x,-14,1.2),(x,-14,4.42),.16,'iron')
        m.beam((x,-14,3.45),(x,-12.8,4.6),.13,'iron')
    m.beam((71,-14.1,4.4),(97,-14.1,4.4),.18,'iron')
    for x in (75.5,82,88.5):
        m.box(x,-11.11,1.25,2.1,.18,3.65,'wood')
        for dx in (-.7,.7): m.box(x+dx,-11.24,1.25,.1,.11,3.6,'iron')
    # A grounded expanse of spoil, retaining timbers, weeds and broken service paving.
    rng=random.Random(472)
    for x,y,l in [(-78,-30,14),(18,-31,10),(106,-29,13)]:
        for i in range(6):
            xx=x+(i-2.5)*l/6
            r=rng.uniform(1.1,2.3)
            m.lathe(xx,y+rng.uniform(-.6,.6),[(0,r),(r*.38,r*.7),(r*.56,r*.16)],'ballast',8)
        for i in range(int(l/1.8)):
            xx=x-l/2+i*1.8
            m.box(xx,y+1.65,.07,.14,.16,.96,'wood')
        m.box(x,y+1.7,.33,l,.11,.22,'wood')
    # Casting yard pits, racks and standing pipework break the outline at street level.
    for x,y in ((25,-6),(27,2),(-53,7),(-62,-3)):
        m.box(x,y,.08,2.48,1.61,.18,'iron')
        for i in range(9): m.box(x-1+i*.24,y,.26,.074,1.49,.045,'steel')
    for x,y in ((31,-15),(-42,-25.7)):
        m.lathe(x,y,[(.06,.62),(.35,.57),(.56,.31),(3.82,.27),(4.12,.37)],'iron')
        m.tube((x,y,3.85),(x+2.15,y,3.85),.21,'iron')
        m.tube((x+2.15,y,3.85),(x+2.15,y,3.31),.17,'black')
    for x,y in ((-87,28),(83,53)):
        hall(m,x,y,23,9.3,7.3,True)
        m.lathe(x-7,y+7,[(0,1.2),(2,1.2),(16,.65),(16.4,.75)],'kiln')


def build_landscape():
    quay_crane()
    land(Mesh('Canal banks'))
    for name,draw in [('Lock and quay',wharf),('Works service yard',yard_details),('Freight depot',freight_depot)]:
        m=Mesh(name);draw(m);m.finish()
    m=Mesh('Greywick valley and tree line'); backland(m); m.finish()
