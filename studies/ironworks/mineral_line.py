"""High-level mineral railway, including open spans at every road crossing."""
import math
from meshkit import Mesh
from region_plan import rounded,MINERAL_ALIGNMENT,corridors,distance
from landscape import channel
from railway import truss
from works import railing

def build_mineral(region):
    points=rounded(MINERAL_ALIGNMENT,16)
    roadsegs,_=corridors()
    cumulative=[0]
    for a,b in zip(points,points[1:]):cumulative.append(cumulative[-1]+math.dist(a,b))
    length=cumulative[-1]
    def sample(s):
        s=max(0,min(length,s))
        i=next((i for i in range(len(points)-1) if cumulative[i+1]>=s),len(points)-2)
        a,b=points[i:i+2];seg=math.dist(a,b);t=(s-cumulative[i])/seg
        x=a[0]+(b[0]-a[0])*t;y=a[1]+(b[1]-a[1])*t;z=7.25+.47*math.cos(s/95)
        return x,y,z,(b[0]-a[0])/seg,(b[1]-a[1])/seg
    m=Mesh('Interdistrict mineral railway')
    def pos(s,off,height):
        x,y,z,dx,dy=sample(s);return (x-dy*off,y+dx*off,z+height)
    steps=math.ceil(length/3)
    sections=[]
    for i in range(steps):
        a=length*i/steps;b=length*(i+1)/steps;mid=(a+b)/2;x,y,z,_,_=sample(mid)
        water=abs(x-channel(y))<13
        road_gap=min(distance(x,y,u,v) for u,v in roadsegs)
        yard=x< -265 or x>204 or abs(x+12)<16
        foot=None if water or road_gap<8 else (3.2 if yard else min(10.2,road_gap-4.1))
        sections.append((a,b,mid,water,road_gap,foot,'stone' if yard else 'ballast'))
    for i,(a,b,mid,water,road_gap,foot,paint) in enumerate(sections):
        # Raised loading banks at the mine, a steel crossing above streets and canal.
        if foot is None:
            for off in (-1.11,1.11):m.beam(pos(a,off,-.71),pos(b,off,-.71),.32,'iron',.85)
            if i%3==1 and not water and road_gap>5.7:
                for off in (-.95,.95):
                    px,py,zz=pos(mid,off,-.99);m.box(px,py,0,.57,.57,zz,'stone')
        else:
            previous=sections[i-1][5] if i else None
            following=sections[i+1][5] if i+1<len(sections) else None
            start=(foot+(previous or foot))/2;end=(foot+(following or foot))/2
            for side in (-1,1):
                p0=pos(a,side*1.70,-.55);p1=pos(b,side*1.70,-.55)
                q0=pos(a,side*start,-.55);q1=pos(b,side*end,-.55)
                face=[p0,p1,(*q1[:2],-.02),(*q0[:2],-.02)]
                m.face(face if side>0 else face[::-1],paint)
            for s,width,open_end in [(a,start,previous is None),(b,end,following is None)]:
                if open_end:
                    face=[pos(s,-1.7,-.55),pos(s,1.7,-.55),(*pos(s,width,0)[:2],-.02),(*pos(s,-width,0)[:2],-.02)]
                    m.face(face if s==a else face[::-1],'stone')
    # Through truss as the alignment passes over the north canal.
    z=sample(cumulative[next(i for i,p in enumerate(points) if p[0]>57)])[2]
    for yy in (63.96,68.04):truss(m,46,79,yy,z-.4,4.65,10,'teal')
    for i in range(11):
        x=46+i*3.3;m.beam((x,63.96,z+4.24),(x,68.04,z+4.24),.16,'iron')
    stations=[]
    for key,target in [('pit',(-285,100)),('works',(-12,82)),('mill',(244,126))]:
        d=min(range(30,int(length)-15),key=lambda s:math.dist(sample(s)[:2],target))
        x,y,h,dx,dy=sample(d)
        for off in (-2.38,2.38):
            m.beam(pos(d-7,off,-.06),pos(d+7,off,-.06),1.07,'wood',.19)
            railing(m,pos(d-7,off*1.16,.05),pos(d+7,off*1.16,.05),.86,2)
        for s in (d-5,d+4):
            px,py,zz=pos(s,3.2,-.5)
            m.lathe(px,py,[(.2,1.03),(zz-1.46,1.45),(zz,1.82)],'oxide',4)
        stations.append({'node':key,'distance':d})
    m.finish()
    region['rail']={'points':[[round(p[0],3),round(p[1],3),round(sample(cumulative[i])[2],3)] for i,p in enumerate(points)],
                    'stops':stations,'length':round(length,3)}

