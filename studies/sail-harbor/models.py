"""Blender source for the sail harbor study. Coordinates are metres, Z up, north +Y."""
from pathlib import Path
import sys, math, random, gzip, tempfile
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import sin, cos, pi, sqrt
ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / 'creek-hamlet/source/base'))
from build import section, parts, prep_mesh, face, box, loft, ring, beam, pot, stone, tint

rng = random.Random(1927)
sand, trim, oak, rope, glass, copper = 'd7bd91','f2dec0','845332','8d7351','406363','58958b'
roofred, slate = 'bc6942','667989'

def tube(a,b,r,color,n=8):
    a,b=Vector(a),Vector(b)
    v=(b-a).normalized()
    u=v.cross(Vector((0,0,1)) if abs(v.z)<.9 else Vector((1,0,0))).normalized()
    w=v.cross(u)
    loft([[p+u*(r*cos(i*2*pi/n))+w*(r*sin(i*2*pi/n)) for i in range(n)] for p in (a,b)],color)

def round_stack(x,y,z,profile,c,n=18):
    loft([ring(x,y,z+h,r,n) for h,r in profile],c,.024)

def arch(x,y,z,w,h):
    r=w/2
    p=[(x-r,y,z),(x+r,y,z)]+[(x+r*cos(i*pi/14),y,z+h-r+r*sin(i*pi/14)) for i in range(15)]
    face(p,glass)
    for i in range(11):
        a,b=i*pi/11,(i+.97)*pi/11
        face([(x+rad*cos(k),y-.035,z+h-r+rad*sin(k)) for rad,k in [(r,a),(r+.12,a),(r+.12,b),(r,b)]],trim)
    for side in [-1,1]: box(x+side*(r+.06),y,z+(h-r)/2,.12,.13,h-r,trim)
    box(x,y-.045,z+h*.40,w,.06,.065,trim)
    box(x,y-.05,z+h*.47,.055,.06,h*.86,trim)

def roof(x,y,z,w,d,rise,c,gable=False):
    # Front-facing hips at the sides and rows of individual overlapping tiles.
    hw,hd=w/2,d/2
    hip=.07 if gable else min(hw*.44,hd*.58)
    for s in (-1,1):
        def point(u,v):
            return (x+(2*u-1)*(hw-hip*v),y+s*hd*(1-v),z+rise*v)
        for row in range(8):
            v=row/8; n=max(8,round(w/.39))
            edges=[0]+[(k+.5*(row%2))/n for k in range(1,n)]+[1]
            for u,t in zip(edges,edges[1:]):
                a,b,p,q=point(u,v),point(t,v),point(t,(row+1)/8),point(u,(row+1)/8)
                face([a,b,p,q],tint(c,rng.uniform(.87,1.13)))
                face([a,b,(b[0],b[1],b[2]-.065),(a[0],a[1],a[2]-.065)],tint(c,.72))
        # Rounded tile rolls catch a thin rim of sunlight running from ridge to eaves.
        for k in range(1,max(5,round(w/.39))):
            u=k/max(5,round(w/.39))
            tube(point(u,.01),point(u,.99),.036,tint(c,1.08),6)
        a=(x+s*hw,y-hd,z); b=(x+s*hw,y+hd,z); p=(x+s*(hw-hip),y,z+rise)
        face([a,b,p],trim if gable else c)
        tube(a,p,.069,tint(c,1.08),8); tube(b,p,.069,tint(c,1.08),8)
        for k in range(1,8):
            t=k/8
            beam(Vector(a).lerp(Vector(p),t),Vector(b).lerp(Vector(p),t),.038,.05,tint(c,.86))
    tube((x-hw+hip,y,z+rise),(x+hw-hip,y,z+rise),.09,c)

def house(x,y,z,w,d,h,wall,tiles,kind=0):
    box(x,y,z+h/2,w,d,h,wall,.08)
    for level,thick in [(.14,.26),(h-.06,.18)]:
        box(x,y,z+level,w+.19,d+.16,thick,trim,.06)
    f=y-d/2-.035
    roof(x,y,z+h+.08,w+.64,d+.70,h*(.39 if kind else .31),tiles,gable=kind==1)
    levels=2 if h>4.3 else 1
    count=max(2,round(w/1.8))
    for row in range(levels):
        wh=1.13 if levels==2 else 1.46
        for col in range(count):
            xx=x+w*((col+.5)/count-.5)
            zz=z+.77+row*(h/2)
            if row==0 and col==count//2:
                arch(xx,f-.04,z+.13,1.04,2.05)
                continue
            box(xx,f,zz+wh/2,.77,.09,wh,glass)
            for direction in [-1,1]:
                sx=xx+direction*.53
                box(sx,f-.06,zz+wh/2,.24,.065,wh,'558077')
                for i in range(4): box(sx,f-.10,zz+(i+.5)*wh/4,.23,.035,.035,'44695f')
            box(xx,f-.09,zz+wh/2,.045,.06,wh,trim)
            box(xx,f-.05,zz-.045,.99,.23,.11,trim)
            if kind==1 and row==1:
                box(xx,f-.23,zz+.03,1.2,.46,.15,oak)
                for bar in range(5):
                    box(xx+(bar-2)*.24,f-.43,zz+.29,.038,.05,.51,'4f655e')
                box(xx,f-.43,zz+.54,1.22,.065,.07,oak)
    for side in [-1,1]:
        for yy in [y-d*.24,y+d*.24]:
            box(x+side*(w/2+.024),yy,z+h*.61,.09,.76,1.02,glass)
            box(x+side*(w/2+.06),yy,z+h*.61,.12,.048,1.02,trim)
    # Staggered masonry, painted lintels, flower boxes and dormers break the house silhouettes.
    for row in range(max(3,int(h/.55))):
        for side in [-1,1]:
            xx=x+side*(w/2-.12)
            box(xx,f+.015,z+.32+row*.53,.32 if row%2 else .47,.115,.20,tint(trim,.95))
    if kind:
        for col in range(count):
            xx=x+w*((col+.5)/count-.5)
            if col==count//2:continue
            zz=z+.74+((h/2) if levels==2 else 0)
            box(xx,f-.18,zz,.93,.28,.22,'996446')
            for k in range(7):
                xx0=xx+(k-3)*.11
                crown(xx0,f-.21,zz+.17,.14,.13,.13,'5f8040')
                if k%2==0:crown(xx0,f-.31,zz+.24,.085,.055,.075,'bb665e')
    if w<5 and tiles==slate:
        xx=x+w*.14; yy=y-d*.28; zz=z+h+h*.16
        box(xx,yy,zz,.88,.7,.73,wall)
        box(xx,yy-.36,zz,.44,.055,.50,glass)
        roof(xx,yy,zz+.38,1.1,.91,.38,tiles)
    cx=x-w*.29; cy=y+.18*d
    box(cx,cy,z+h+h*.28,.50,.53,1.65,wall)
    box(cx,cy,z+h+h*.28+.86,.69,.72,.17,trim)

def hall():
    section('Navigation_house')
    x,y,z=1.4,8.2,1.72
    house(x,y,z,6.8,4.8,4.15,'efce9b',slate)
    f=y-2.53
    for xx in (x-2.16,x+2.16):arch(xx,f,z+.48,1.17,2.7)
    box(x,f-.25,z+2.08,2.5,.45,4.16,'e7cca5')
    arch(x,f-.53,z+.05,1.45,2.55)
    for s in (-1,1):
        box(x+s*1.27,f-.37,z+2.06,.25,.58,4.12,trim)
    face([(x-1.59,f-.64,z+3.92),(x+1.59,f-.64,z+3.92),(x,f-.64,z+5.10)],trim)
    # A compass rose on the stone pediment.
    for i in range(8):
        a=i*pi/4
        face([(x+.07*cos(a-.95),f-.66,z+4.32+.07*sin(a-.95)),(x+.31*cos(a),f-.66,z+4.32+.31*sin(a)),(x+.07*cos(a+.95),f-.66,z+4.32+.07*sin(a+.95))],copper)
    cz=z+5.05
    round_stack(x,y,cz,[(0,1.20),(.14,1.29),(.25,1.18),(.65,1.12)],trim,32)
    dome=[(.62+1.18*sin(i*pi/20),1.18*cos(i*pi/20)+.015) for i in range(11)]
    round_stack(x,y,cz,dome,copper,32)
    for i in range(12):
        a=i*pi/6
        points=[(x+r*cos(a),y+r*sin(a),cz+h) for h,r in dome]
        for p,q in zip(points,points[1:]):tube(p,q,.021,'b8a974',5)
    round_stack(x,y,cz+1.8,[(0,.115),(.13,.15),(.48,.035)],'c9a356')

def barrel(x,y,z,r=.34):
    h=r*2.65
    round_stack(x,y,z,[(0,.81*r),(.12*h,.94*r),(.5*h,r),(.88*h,.94*r),(h,.81*r)],'ad7845',12)
    for f in (.20,.77):round_stack(x,y,z+h*f,[(0,r*.98),(.07,r*.99)],'59625c',12)

def person(x,y,z,coat):
    for d in [-.11,.11]:
        beam((x+d,y,z+.08),(x+d*.8,y,z+.67),.14,.15,'454e55')
        box(x+d,y-.06,z+.065,.16,.25,.13,'634533')
    loft([ring(x,y,z+h,r,9,.72) for h,r in [(.58,.22),(.91,.26),(1.10,.21)]],coat)
    round_stack(x,y,z+1.09,[(0,.105),(.08,.16),(.26,.157),(.32,.10)],'c49372',10)
    box(x,y-.14,z+1.285,.078,.073,.08,'ba8b67',.018)
    for side in (-1,1):
        box(x+side*.066,y-.146,z+1.31,.026,.019,.027,'624d42')
    box(x,y-.162,z+.80,.39,.035,.055,'75513c')
    face([(x-.13,y-.142,z+1.075),(x+.13,y-.142,z+1.075),(x+.035,y-.182,z+.96)],'ddd0a7')
    round_stack(x,y,z+1.35,[(0,.23),(.04,.23),(.06,.15),(.15,.13)],'bf995d',12)
    for d in [-1,1]:
        beam((x+d*.2,y,z+1.03),(x+d*.27,y-.04,z+.76),.115,.14,coat)
        tube((x+d*.27,y-.04,z+.76),(x+d*.29,y-.12,z+.64),.063,'bd8969')

def crown(x,y,z,rx,ry,rz,col):
    n=11
    rings=[]
    for h,r in [(-.96,.27),(-.56,.86),(.04,1),(.64,.78),(.99,.21)]:
        rings.append([(x+rx*r*rng.uniform(.89,1.11)*cos(i*2*pi/n+h*.3),y+ry*r*rng.uniform(.89,1.11)*sin(i*2*pi/n+h*.3),z+rz*(h+rng.uniform(-.06,.06))) for i in range(n)])
    loft(rings,col,.078)

def tree(x,y,z,size,slender=False):
    h=size
    tube((x,y,z),(x+.12,y,z+h*.70),h*.052,'75654c')
    if slender:
        for f,r in [(.45,.15),(.63,.145),(.80,.11),(.91,.056)]:
            crown(x,y,z+h*f,h*r,h*r,h*.20,'547349')
    else:
        for i in range(11):
            a=i*2.4; off=h*(.21 if i else 0)
            xx=x+off*cos(a); yy=y+off*sin(a); zz=z+h*(.86 if i==0 else .65+.09*sin(a))
            tube((x,y,z+h*.36),(xx,yy,zz),h*.026,'756849')
            crown(xx,yy,zz,h*.20,h*.19,h*.15,rng.choice(['729244','869f49','819839','6c8b43']))
            for k in range(3):
                phi=a+k*2.1
                crown(xx+h*.13*cos(phi),yy+h*.13*sin(phi),zz+h*.07,h*.13,h*.12,h*.10,rng.choice(['8da647','889f42','799444']))


def shore(x):
    return -1.8+.093*x+1.35*cos((x+4)*.23)+.029*max(0,x+2)**2

def back_shore(x):
    return max(shore(x)+4.38, 31-.96*x+2.3*sin(x*.24))

def land():
    section('Waterfront')
    # Sweeping limestone retaining wall and the quay paving follow the same surveyed coastline.
    for i in range(120):
        a=-54+i*.60; b=a+.60
        ya,yb=shore(a),shore(b)
        face([(a,ya,-1),(b,yb,-1),(b,yb,1.73),(a,ya,1.73)],'a48c71')
        for j in range(4):
            x=a+(.30 if j%2 else 0); end=x+.59
            z0=-.1+j*.43
            face([(x,shore(x)-.035,z0),(end,shore(end)-.035,z0),(end,shore(end)-.035,z0+.405),(x,shore(x)-.035,z0+.405)],rng.choice(['c6af8d','c3af8e','bba88c','ccb494']))
        # Cove paving in softly varied blocks, stretching to the back of the headland.
        for k in range(7):
            a0=ya+k*.62; b0=yb+k*.62
            face([(a,a0,1.72),(b,b0,1.72),(b,b0+.62,1.72),(a,a0+.62,1.72)],tint('d9c5a3',rng.uniform(.95,1.045)))
        face([(a,ya+4.33,1.715),(b,yb+4.33,1.715),(b,back_shore(b),1.715),(a,back_shore(a),1.715)],'a8ad78')
        face([(a,back_shore(a),1.715),(b,back_shore(b),1.715),(b,back_shore(b)+.35,-.4),(a,back_shore(a)+.35,-.4)],'a5a28b')
    tip=18
    face([(tip,shore(tip),-.3),(tip,back_shore(tip),-.3),(tip,back_shore(tip),1.715),(tip,shore(tip),1.715)],'a5a28b')
    # Laid roadside terraces, their pale fronts and central stair.
    for x,y,w,d,h in [(-10.5,6.0,23,7.2,.01),(-11.2,13.0,25,7.4,1.46),(-12.5,21,28,9,3.02)]:
        top=1.74+h
        box(x,y,1.5+h/2,w,d,h+.48,'c5b391',.10)
        box(x,y,top,w+.18,d+.15,.15,'e3ccaa',.08)
    for i in range(9):
        box(-8,8.05+i*.28,1.72+(i+1)*.082,3.1,.43,(i+1)*.164,trim)
    for i in range(9):
        box(-13,15.1+i*.29,3.28+(i+1)*.087,2.8,.47,(i+1)*.174,trim)
    # Fine paving joints and worn warm capstones along the quay.
    for row in range(5):
        x=-27+.35*(row%2)
        while x<10:
            length=rng.uniform(.7,1.35)
            y=shore(x)+row*.50
            end=shore(x+length)+row*.50
            face([(x,y+.026,1.733),(x+length-.026,end+.026,1.733),(x+length-.026,end+.49,1.733),(x,y+.49,1.733)],tint('d7bd98',rng.uniform(.92,1.09)))
            x+=length
    for x,depth in [(-14,3.8),(-3.7,3.5)]:

        y=shore(x)
        for i in range(13):
            box(x,y-(i+.5)*depth/13,1.54,1.42,depth/13-.018,.16,tint(oak,rng.uniform(.90,1.12)))
        for j in (0,depth*.50,depth):
            for dx in (-.58,.58):
                tube((x+dx,y-j,-.55),(x+dx,y-j,1.79),.105,'795d47')
    # Timber mooring buoy beside the outer roadstead, clear of the turning circle.
    round_stack(10.5,-.95,-.24,[(0,.13),(.31,.31),(.52,.24),(.61,.14)],'aa754f',14)
    round_stack(10.5,-.95,.35,[(0,.13),(.37,.09),(.46,.12)],'cbb788',12)
    for x in (-17,-10,-5,0,4,8):
        y=shore(x)+.33
        round_stack(x,y,1.73,[(0,.16),(.13,.12),(.33,.1),(.38,.14)],'555e59')
    for x,y in [(-12,1),(-11.2,.9),(-11.6,1.7),(4,5.3),(4.8,5.5)]:barrel(x,y,1.8)
    for x,y,c in [(-14,-.3,'677966'),(-12.7,0,'b2684e'),(-5,2.1,'456e75'),(-7.5,6.7,'b87a52'),(2,4,'456876'),(-9,11.5,'9b644e')]:
        person(x,y,3.30 if y>10 else 1.83,c)

def vegetation():
    section('Orchards_and_headland')
    for x,y,z,h,thin in [(-9,6.3,1.8,4.9,0),(-18,6.8,1.8,4.3,0),(-3.4,10.4,3.25,3.9,1),(5.6,9.1,1.73,3.7,1),(8.3,9.4,1.73,3.7,0),(-20,10.3,3.25,5.1,1),(-3,17.7,4.8,6.4,1),(-16,17.8,4.8,5.2,1),(-21,16.5,3.3,4.1,0)]:
        tree(x,y,z,h,thin)
    for i in range(47):
        x=rng.uniform(-43,13); y=rng.uniform(24,42)
        if y<back_shore(x)-1:tree(x,y,1.7,rng.uniform(3.8,9),i%4==0)
    for i in range(37):
        x=rng.uniform(4,18);y=back_shore(x)+rng.uniform(-.8,1.1)
        stone(x,y,-.6,rng.uniform(.67,1.6),rng.uniform(.8,1.9),rng.uniform(1.5,2.6),'a6a590',n=8)
    for i in range(22):
        x=rng.uniform(5.3,14); y=rng.uniform(shore(x)+4.2,back_shore(x)-.8)
        if x>10 and y<shore(x)+5:continue
        tree(x,y,1.72,rng.uniform(1.5,4.6),i%5==0)
    for i in range(65):
        x=rng.uniform(6.4,17.85); y=shore(x)+rng.uniform(-1.25,2.5)
        stone(x,y,-.45,rng.uniform(.45,1.65),rng.uniform(.55,1.5),rng.uniform(1.2,2.27),rng.choice(['aaa596','c1b6a1','a8aaa3']),n=9)
    for x,y in [(-15.4,3.0),(-9.9,3.4),(-6.1,3.4),(-2.5,5.8),(4.9,6.0),(-9.2,11.2)]:
        z=3.32 if y>10 else 1.85
        pot(x,y,z,.25,.48,'b4744b')
        for i in range(4):
            crown(x+rng.uniform(-.14,.14),y+rng.uniform(-.14,.14),z+.54,.19,.17,.15,'688045')
    # Climbing bougainvillea traces the edge of the loggia and two sunny entrances.
    for x,y,z in [(-19.43,1.71,1.81),(-12.63,2.58,1.81),(-8.95,11.48,3.31)]:
        for j in range(11):
            xx=x+.23*sin(j*.6)
            zz=z+j*.28
            tube((xx,y-.055,zz),(x+.23*sin((j+1)*.6),y-.06,zz+.30),.033,'716648')
            crown(xx,y-.07,zz+.15,.19,.12,.20,'658241')
            if j>3:
                for k in range(4):
                    crown(xx+rng.uniform(-.14,.14),y-.19,zz+rng.uniform(.10,.28),.080,.055,.069,rng.choice(['bf5477','ce6c86']))
    for x,y in [(-8,6.6),(-18,7.2)]:
        box(x,y,1.87,2.05,.41,.16,oak)
        for d in [-.75,.75]:box(x+d,y,1.79,.15,.34,.22,'655c50')

def beacon():
    section('Beacon')
    x,y,z=12,shore(12)+1.9,1.72
    round_stack(x,y,z,[(0,.97),(.35,.99),(.46,.83),(3.18,.53),(3.37,.78),(3.52,.76)],trim)
    round_stack(x,y,z+3.49,[(0,.46),(.77,.45)],'e9b565',10)
    for i in range(8):
        a=i*pi/4
        tube((x+.47*cos(a),y+.47*sin(a),z+3.49),(x+.47*cos(a),y+.47*sin(a),z+4.28),.04,'575d52')
    round_stack(x,y,z+4.24,[(0,.67),(.46,.09),(.58,.035)],copper)
    arch(x,y-.81,z+.08,.47,1.1)

def loggia():
    section('Harbor_loggia')
    x,y,z=-16.9,3,1.81
    house(x,y+1,z,5.9,4.3,4.7,'e6b98e',roofred,1)
    f=y-2.1
    for i in range(4):
        xx=x-2.57+i*1.71
        box(xx,f,z+1.14,.29,.4,2.28,trim)
        box(xx,f,z+.14,.45,.54,.28,trim)
        box(xx,f,z+2.2,.42,.53,.18,trim)
    for i in range(3):
        xx=x-1.71+i*1.71
        for k in range(12):
            a,b=k*pi/12,(k+1)*pi/12
            p=[(xx+.76*cos(t),f-.20,z+1.84+.61*sin(t)) for t in (a,b)]
            face([*p,(p[1][0],f-.20,z+2.60),(p[0][0],f-.20,z+2.60)],tint(trim,.95+.04*(k%2)))
    box(x,f+.48,z+2.66,5.9,1.45,.20,trim)
    for i in range(22):
        box(x+(i-10.5)*.253,f-.07,z+3.02,.085,.10,.64,trim)
    box(x,f-.07,z+3.36,5.8,.20,.11,trim)

def ship(name,full):
    section(name)
    # Keel line, rounded bilge, tumblehome and raised stern. The local bow is +X.
    length=8.4 if full else 7.7
    def station(t,side,level):
        width=(sin(t*pi)**.73)*(1.22 if full else 1.13)*(1.12-.25*t)+.31*(1-t)**8
        sweep=.32*(1-t)**3+.23*t**4
        y=width*(.21+.79*sin(level*pi*.58))*side
        return ((t-.50)*length+(t**6)*level*.42,y,-.39+level*(1.51+sweep))
    for side in [-1,1]:
        for band in range(8):
            c=['51483c','685343','895b3d','996742','aa784e','956441','527d78','aa7f4e'][band]
            for i in range(24):
                t,n=i/24,(i+1)/24; b,h=band/8,(band+1)/8
                face([station(t,side,b),station(n,side,b),station(n,side,h),station(t,side,h)],tint(c,.96+.035*sin(i*1.5+band)))
        for i in range(24):
            for v,r,c in [(.78,.046,'d4ac68'),(1,.065,'d8ab67')]:
                tube(station(i/24,side,v),station((i+1)/24,side,v),r,c,6)
        for k in range(5):
            t=.28+k*.105
            xx,yy,zz=station(t,side,.80)
            box(xx,yy+side*.023,zz,.26,.065,.23,'d2a66b',.02)
            box(xx,yy+side*.055,zz,.18,.043,.15,'5b6260')
        for i in range(3,22,2):
            xx,yy,zz=station(i/24,side,1)
            tube((xx,yy,zz),(xx,yy,zz+.29),.037,oak,6)
            tube((xx,yy,zz+.29),tuple(Vector(station((i+2)/24,side,1))+Vector((0,0,.29))),.041,oak,6)
    for band in range(8):
        b,h=band/8,(band+1)/8
        face([station(0,-1,b),station(0,1,b),station(0,1,h),station(0,-1,h)],'815a40')
    for i in range(25):
        t,n=i/25,(i+1)/25
        face([station(t,-1,1),station(n,-1,1),station(n,1,1),station(t,1,1)],tint('bb9665',.94+.08*(i%2)))
    box(-2.61,0,1.52,1.65,1.47,.74,'895d40',.06)
    box(-2.61,0,1.93,1.83,1.66,.13,'d2a269',.05)
    for side in [-1,1]:
        for k in range(3):
            box(-3.05+k*.44,side*.745,1.62,.27,.045,.24,'e5c377')
            box(-3.05+k*.44,side*.77,1.62,.18,.035,.16,glass)
    for x,y in [(.16,.53),(.86,-.40),(1.44,.32)]:barrel(x,y,1.18,.27)
    box(.4,-.05,1.41,.89,.60,.44,'d8bc8a',.06)
    for d in [-.25,.25]:box(.4+d,-.05,1.64,.045,.60,.035,rope)
    person(-2.72,.1,2.00,'78848a')
    person(2.55,.16,1.29,'af7c55')
    tube((length*.32,0,1.16),(length*.60,0,2.04),.068,oak)
    for side in [-1,1]:
        for a,b in [(-3.33,-2.65),(-2.65,-1.9)]:
            tube((a,.75*side,2.28),(b,.75*side,2.28),.034,'d5aa68')
        for k in range(7):
            tube((-3.33+k*.235,.75*side,1.96),(-3.33+k*.235,.75*side,2.28),.022,'bc915a',6)
    def line(a,b,r=.019):
        mid=(Vector(a)+Vector(b))*.5
        mid.z-=min(.17,(Vector(b)-Vector(a)).length*.018)
        tube(a,mid,r,rope,5);tube(mid,b,r,rope,5)
    def square_sail(mx,height,width,drop,furled=False):
        # A braced yard exposes the belly and vertical seams to the harbor camera.
        def p(u,v):
            spread=width*(1-.17*v)
            billow=sin(pi*v)*(.48 if not furled else .18)*(1-.5*u*u)+.055*cos(u*15.+v*1.6)*(.2+.8*v)
            return (mx+(.85 if full else .80)*u*spread+billow-.14*v, (-.52 if full else .60)*u*spread, height-v*drop+.14*u-.24*(1-u*u)*v+.04*cos(u*16.)*v)
        tube(p(-1.10,0),p(1.10,0),.057,oak)
        section(name+"_canvas")
        for j in range(6):
            for i in range(14):
                u=-1+2*i/14; v=-1+2*(i+1)/14
                face([p(u,j/6),p(v,j/6),p(v,(j+1)/6),p(u,(j+1)/6)],tint('f3dcb0',.94+.05*cos(i*.72)+.022*sin(j*.8)))
        for i in range(1,9):
            u=i/4.5-1
            for j in range(4):tube(p(u,j/4),p(u,(j+1)/4),.008,'d6bf96',4)
        section(name)
        for u in [-1,1]:
            line(p(u,1),(mx+.74,u*.81,1.40))
    for mx,h,w in ([(-1.32,6.36,1.7),(1.46,5.25,1.35)] if full else [(-1.33,5.65,1.57),(1.46,4.91,1.28)]):
        tube((mx,0,1.16),(mx,0,h+.38),.083,oak)
        for side in [-1,1]:
            for dx in [-.63,.40]:line((mx+dx,side*.88,1.27),(mx,0,h-.3),.018)
            for k in range(1,9):
                f=k/12
                p=Vector((mx,0,h-.3))
                tube(Vector((mx-.63,side*.88,1.27)).lerp(p,f),Vector((mx+.40,side*.88,1.27)).lerp(p,f),.012,rope,4)
        square_sail(mx,h-.59,w*1.18,2.07 if full or mx<0 else .56,not full and mx>0)
        if full:square_sail(mx,h+.24,w*.82,.94)
        line((mx,0,h+.29),(length*.59 if mx>0 else -length*.46,0,2.02))
        pts=[(mx,0,h+.44),(mx-.42,.04,h+.42),(mx-1.03,.16,h+.31),(mx-.56,.11,h+.19),(mx,0,h+.18)]
        face(pts,'c46b49' if not full else '4b8d94')
    line((-1.32,0,5.9),(1.46,0,5.0))
    # Triangular jib forward of the foremast.
    section(name+"_canvas")
    face([(1.58,.02,4.75),(length*.58,.03,2.05),(2.17,.32,2.33)],'ebd2a3')

def distant():
    section('Outer_coast')
    for cx,cy,rx,ry,h in [(-54,67,34,18,7),(-25,85,39,17,8),(13,112,25,12,4),(56,126,22,11,4),(103,150,21,12,4)]:
        n=48
        jitter=[rng.uniform(.86,1.12) for _ in range(n)]
        rings=[]
        for k,(scale,level) in enumerate([(1,-.8),(.96,.23),(.90,.38),(.69,.50),(.40,.78),(.09,.98)]):
            rings.append([(cx+rx*scale*jitter[i]*cos(i*2*pi/n)+k*.68,
                           cy+ry*scale*jitter[i]*sin(i*2*pi/n),level*h+.09*h*sin(i*.68)*k/5) for i in range(n)])
        loft(rings,lambda j,i: ['aa9f8c','a9a086','8f996e','819473','789079'][min(j,4)],.035)

def export():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    parts.clear();random.seed(1927)
    land();hall();loggia();beacon();vegetation();distant()
    homes=[(-10.9,4.4,1.82,4.1,3.5,4.0,'f2d2a2',roofred),(-4.25,6.6,1.82,3.7,3.6,4.45,'e1ab8b',slate),
           (-19.3,12.1,3.30,4.8,4,4.9,'e7c393',slate),(-13.8,12.8,3.30,4.7,3.8,4.1,'ecce9e',roofred),
           (-7.4,13.4,3.30,4.6,3.6,5.1,'cf9980',roofred),(-2.6,14.6,3.30,3.6,3.5,3.65,'e2cda7',slate),
           (-22,20,4.85,4.3,3.9,4.7,'e8cf9e',roofred),(-16.6,20.5,4.85,4.2,3.9,4.1,'d5bc9b',slate),
           (-10.6,21,4.85,4.7,3.8,4.7,'e6b594',roofred),(-4.7,21.5,4.85,4,3.8,3.9,'efcca7',roofred)]
    section('Hillside_homes')
    for i,args in enumerate(homes):house(*args,i%2)
    ship('Homeward',False);ship('Outbound',True)
    objects=prep_mesh()
    bake_and_export(objects,ROOT/'harbor.glb.gz')
    print('Harbor objects',[(o.name,len(o.data.polygons)) for o in objects])

def bake_and_export(objects,output,compress_mesh=False):
    # Bake local corner occlusion and a shared fine grain UV texture into the GLB.
    material=objects[0].data.materials[0]
    material.use_backface_culling=False
    nodes=material.node_tree.nodes
    links=material.node_tree.links
    n=128
    y,x=np.mgrid[0:n,0:n]
    grain=np.random.default_rng(62).uniform(.92,.998,(n,n))+.011*np.sin(y*.65+np.sin(x*.1))
    pixels=np.ones((n,n,4),dtype='f');pixels[:,:,:3]=grain[:,:,None]
    image=bpy.data.images.new('Lime, flax and timber grain',width=n,height=n)
    image.pixels.foreach_set(pixels.ravel());image.pack()
    tex=nodes.new('ShaderNodeTexImage');tex.image=image
    mix=nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
    links.new(tex.outputs['Color'],mix.inputs[1])
    links.new(next(k for k in nodes if k.type=='VERTEX_COLOR').outputs[0],mix.inputs[2])
    links.new(mix.outputs[0],nodes.get('Principled BSDF').inputs['Base Color'])
    for obj in objects:
        mesh=obj.data; uv=mesh.uv_layers.new(name='Surface')
        attr=mesh.color_attributes.active_color
        bvh=BVHTree.FromPolygons([v.co for v in mesh.vertices],[p.vertices[:] for p in mesh.polygons])
        for p in mesh.polygons:
            normal=p.normal;origin=p.center+normal*.028
            shade=1.
            for ray in [(-.48,-.67,.57),(.57,-.15,.81),(.11,.83,.55)]:
                if normal.dot(Vector(ray))>0:
                    hit=bvh.ray_cast(origin,ray,1.5)[3]
                    if hit is not None:shade-=.13*(1-hit/1.5)
            axes=(0,1) if abs(normal.z)>.62 else ((0,2) if abs(normal.y)>abs(normal.x) else (1,2))
            for li in p.loop_indices:
                v=mesh.vertices[mesh.loops[li].vertex_index].co
                uv.data[li].uv=(v[axes[0]]*.37,v[axes[1]]*.37)
                c=attr.data[li].color
                attr.data[li].color=(c[0]*shade,c[1]*shade,c[2]*shade,1)
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/'harbor.glb'
        bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_attributes=True,export_draco_mesh_compression_enable=compress_mesh,export_draco_position_quantization=15)
        output.write_bytes(gzip.compress(path.read_bytes(),compresslevel=9,mtime=0))
if __name__=='__main__':export()
