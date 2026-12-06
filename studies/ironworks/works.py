"""Greywick works: masonry, north-light machine hall, furnace equipment and gasholder."""
import math
import bpy
from meshkit import Mesh, material


def lettering(text,x,y,z,size,paint='white'):
    curve=bpy.data.curves.new(text,'FONT')
    curve.body=text
    curve.align_x='CENTER'
    curve.align_y='CENTER'
    curve.size=size
    curve.space_character=1.13
    obj=bpy.data.objects.new(text,curve)
    bpy.context.collection.objects.link(obj)
    obj.rotation_euler.x=math.pi/2
    obj.location=(x,y,z)
    curve.materials.append(material(paint))
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)


def arch(m,x,y,z,w,h,side=False,lit=False):
    """Segmental brick lintel, inset cast-iron sash, fanlight and stone sill."""
    def pt(u,v,d=0): return (x+d,y+u,z+v) if side else (x+u,y-d,z+v)
    def bar(u,v,du,dv,paint,depth=.12,off=.06):
        a,b,c=pt(u,v,off)
        m.box(a,b,c,depth if side else du,du if side else depth,dv,paint)
    crown=w*.24
    def head(t): return h-crown+crown*math.sin(math.pi*t)
    for i in range(10):
        t,s=i/10,(i+1)/10
        a,b=(t-.5)*w,(s-.5)*w
        verts=[pt(a,0),pt(b,0),pt(b,head(s)),pt(a,head(t))]
        m.face(verts,'lit' if lit else 'glass')
        m.beam(pt(a,head(t),.10),pt(b,head(s),.10),.19,'cream')
    bar(-w/2,0,.15,h-crown,'iron')
    bar(w/2,0,.15,h-crown,'iron')
    for i in (-1,0,1):
        bar(i*w/4,0,.065,head(.5+i/4),'iron',.08,.11)
    for fraction in (.34,.66):
        bar(0,h*fraction,w,.075,'iron',.09,.12)
    bar(0,-.15,w+.46,.18,'stone',.38,.13)


def gable(m,x,y,z,l,w,h,mat='slate'):
    p=[(x-l/2,y-w/2,z),(x+l/2,y-w/2,z),(x+l/2,y,z+h),(x-l/2,y,z+h),
       (x-l/2,y+w/2,z),(x+l/2,y+w/2,z)]
    m.solid(p,[(0,1,2,3),(3,2,5,4),(0,3,4),(1,5,2),(0,4,5,1)],mat)
    m.beam(p[2],p[3],.18,'iron')


def hall(m,x,y,l,w,h,saw=False,base=0):
    front=y-w/2
    m.box(x,y,base,l+.65,w+.6,.55,'stone')
    m.box(x,y,base+.42,l,w,h-.42,'brick')
    m.box(x,y,base+h-.39,l+.38,w+.38,.28,'kiln')
    m.box(x,y,base+h-.12,l+.57,w+.55,.18,'cream')
    n=round(l/4)
    for i in range(n+1):
        px=x-l/2+i*l/n
        m.box(px,front-.1,base+.5,.44,.33,h-.8,'kiln')
        m.box(px,front-.16,base+h-.88,.62,.42,.42,'brick')
        if i<n: arch(m,px+l/n/2,front-.04,base+1.08,l/n*.66,h-2.22,lit=i%5==1)
    for i in range(round(w/3.7)):
        py=front+(i+.5)*w/round(w/3.7)
        arch(m,x+l/2+.045,py,base+1.05,2.28,h-2.05,True,i==1)
    if saw:
        bays=5
        for i in range(bays):
            a=x-l/2+i*l/bays
            b=a+l/bays
            top=b-.95
            for yy in (front-.13,y+w/2+.13):
                m.face([(a,yy,base+h),(b,yy,base+h),(top,yy,base+h+2.75)],'brick')
            for xx,zz,xx2,zz2,paint in [(a,h,top,h+2.75,'roof'),(top,h+2.75,b,h,'glass')]:
                p=[(xx,front-.32,base+zz),(xx2,front-.32,base+zz2),(xx2,y+w/2+.32,base+zz2),(xx,y+w/2+.32,base+zz)]
                m.face(p,paint)
                m.beam(p[0],p[1],.19,'iron')
            for j in range(8):
                yy=front+j*w/7
                m.beam((top,yy,base+h+2.79),(b,yy,base+h+.04),.09,'iron')
            m.beam((top,front-.32,base+h+2.8),(top,y+w/2+.32,base+h+2.8),.19,'steel')
    else:
        gable(m,x,y,base+h,l+.72,w+.8,2.65)
        gable(m,x,y,base+h+2.38,l*.69,2.3,.65,'zinc')
        for i in range(5):
            xx=x-l*.30+i*l*.15
            m.box(xx,y,base+h+1.9,.2,2, .55,'iron')


def railing(m,a,b,h=1,step=2):
    n=max(1,math.ceil(math.dist(a,b)/step))
    for i in range(n+1):
        p=[v+(w-v)*i/n for v,w in zip(a,b)]
        m.beam(p,(p[0],p[1],p[2]+h),.075,'ochre')
    for zz in (h*.46,h):
        m.beam((a[0],a[1],a[2]+zz),(b[0],b[1],b[2]+zz),.065,'ochre')


def chimney(m,x,y,h,r):
    m.box(x,y,0,r*2.65,r*2.65,2.4,'kiln')
    m.box(x,y,2.35,r*2.85,r*2.85,.42,'stone')
    m.lathe(x,y,[(2.7,r*1.12),(4.4,r),(h-2,r*.63),(h-.65,r*.69),(h-.35,r*.72),(h,r*.71)],'brick',32)
    for f in (.24,.47,.69,.86,.94,.965):
        rad=r*(1-.37*f)
        m.lathe(x,y,[(h*f,rad+.075),(h*f+(.28 if f>.9 else .16),rad+.075)],'cream' if f>.9 else 'black',32)
    m.lathe(x,y,[(h-.32,r*.74),(h+.02,r*.74)],'soot',32)
    m.lathe(x,y,[(h+.025,r*.51),(h+.035,r*.51)],'black',28)


def furnace(m,x,y,s=1):
    def ring(z,r,d,paint):
        m.lathe(x,y,[(z*s,r*s),((z+d)*s,r*s)],paint)
    m.box(x,y,0,8*s,8*s,.55,'soot')
    for dx in (-2.6,2.6):
        for dy in (-2.6,2.6):
            m.beam((x+dx*s,y+dy*s,.55),(x+dx*s,y+dy*s,8*s),.52*s,'iron')
    profile=[(.5,1.65),(2.5,2.0),(5.3,3.0),(9.6,3.1),(14.3,1.65),(16.0,1.35)]
    m.lathe(x,y,[(z*s,r*s) for z,r in profile],'oxide',28)
    for z,r in [(3,2.35),(5.4,3.15),(7.3,3.18),(9.5,3.18),(11.0,2.76),(13,2.15),(15,1.58)]:
        ring(z,r,.2,'iron')
    for z,r in [(5.7,3.85),(12.0,3.02),(16,2.05)]:
        ring(z,r,.23,'iron')
        for i in range(16):
            t,u=i*math.tau/16,(i+1)*math.tau/16
            a=(x+r*s*math.cos(t),y+r*s*math.sin(t),(z+.22)*s)
            b=(x+r*s*math.cos(u),y+r*s*math.sin(u),(z+.22)*s)
            railing(m,a,b,.8*s,4)
    m.lathe(x,y,[(16.25*s,1.35*s),(17.45*s,.72*s),(18*s,.72*s)],'black')
    # Uptakes lift waste gas up and over the charging bell.
    for side in (-1,1):
        a=(x+side*1.55*s,y,14.45*s); b=(x+side*2.52*s,y,16.3*s)
        c=(b[0],y,19.4*s); d=(x,y,20.4*s)
        for p,q in ((a,b),(b,c),(c,d)): m.tube(p,q,.49*s,'oxide',n=14)
    trunk=[(x,y,20.4*s),(x+2.2*s,y+2.4*s,20.25*s),(x+3.6*s,y+3.5*s,17.9*s),
           (x+3.6*s,y+7.8*s,5.4*s),(x+3.6*s,y+9.3*s,4.95*s)]
    for a,b in zip(trunk,trunk[1:]): m.tube(a,b,.65*s,'iron',n=18)
    # Ring main and bent tuyere stocks around the furnace belly.
    for i in range(12):
        a=i*math.tau/12;b=(i+1)*math.tau/12
        def port(t,r,z): return (x+math.cos(t)*r*s,y+math.sin(t)*r*s,z*s)
        m.tube(port(a,3.05,4.8),port(b,3.05,4.8),.28*s,'oxide')
        if i%2==0:
            m.tube(port(a,3.05,4.8),port(a,3.42,3.7),.22*s,'iron')
            m.tube(port(a,3.42,3.7),port(a,2.12,3.2),.25*s,'iron')
    for dx in (-.66,.66):
        m.beam((x+dx*s,y-2.88*s,1),(x+dx*s,y-2.88*s,12*s),.07,'steel')
    for i in range(int(12*s/.43)):
        z=1+i*.43
        m.beam((x-.66*s,y-2.88*s,z),(x+.66*s,y-2.88*s,z),.07,'steel')
    # Visible cast arch and stream in the runner at the foot of the furnace.
    m.box(x,y-2.38*s,.48,2.75*s,1.62*s,2.6*s,'soot')
    m.box(x,y-3.2*s,.5,1.70*s,.08,1.65*s,'ember')
    m.box(x,y-3.25*s,.5,1.08*s,.08,1.08*s,'fire')
    m.box(x,y-4.85*s,.43,1.32*s,3.45*s,.13,'ember')
    for i in range(7):
        yy=y-(3.35+i*.46)*s
        m.box(x+.08*math.sin(i),yy,.57,.46*s,.48*s,.035,'fire')
    for dx in (-.78,.78): m.box(x+dx*s,y-4.85*s,.37,.23,3.7*s,.35,'soot')


def skip_lift(m,x,y,working=False):
    a=(x+1,y+14,1.4); b=(x,y,16.6)
    if working:
        def hopper(q):
            q.box(0,0,.05,1.56,1.52,.22,'iron')
            for side in (-1,1):
                q.box(side*.74,0,.23,.11,1.50,.86,'oxide')
                q.box(0,side*.70,.23,1.42,.12,.86,'oxide')
            q.box(0,0,.35,1.37,1.30,.48,'coal')
        start=tuple(a[i]+.06*(b[i]-a[i]) for i in range(3))
        m.joint('skipCar',start,hopper)
    for dx in (-1.13,1.13):
        for dz in (0,1.38):
            m.beam((a[0]+dx,a[1],a[2]+dz),(b[0]+dx,b[1],b[2]+dz),.2,'iron')
        for i in range(9):
            t=i/9; u=(i+1)/9
            def node(f,z): return (a[0]+(b[0]-a[0])*f+dx,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f+z)
            m.beam(node(t,0),node(u,1.38),.105,'oxide')
            m.beam(node(t,1.38),node(u,0),.105,'oxide')
    for i in range(15):
        t=i/14
        xx=a[0]+(b[0]-a[0])*t; yy=a[1]+(b[1]-a[1])*t; zz=a[2]+(b[2]-a[2])*t
        m.beam((xx-1.22,yy,zz),(xx+1.22,yy,zz),.14,'steel')


def gas_holder(m,x,y):
    r=7.7
    m.lathe(x,y,[(0,r+.6),(.8,r+.6),(1.15,r+.2)],'stone',48)
    m.lathe(x,y,[(1,r),(8.9,r),(9.25,r*.99),(9.75,r*.83),(10.25,r*.57),(10.5,1)],'teal',48)
    for z in (1.5,4.2,6.9,9):
        m.lathe(x,y,[(z,r+.075),(z+.11,r+.075)],'iron',48)
    for i in range(16):
        t=i*math.tau/16; u=(i+1)*math.tau/16
        def p(angle,z,offset=.45): return (x+(r+offset)*math.cos(angle),y+(r+offset)*math.sin(angle),z)
        m.beam(p(t,.7),p(t,14.5),.27,'iron')
        m.box(*p(t,13.95),.56,.55,.45,'oxide')
        for z in (1,5.3,9.6,13.9): m.beam(p(t,z),p(u,z),.2,'iron')
        for z in (1,5.3,9.6):
            m.beam(p(t,z),p(u,z+4.3),.1,'iron')
            # Riveted diagonal braces sit on opposite faces of the ring frame.
            m.beam(p(u,z,.56),p(t,z+4.3,.56),.1,'iron')


def pipe_rack(m,a,b,y,z):
    for i in range(math.ceil((b-a)/5)+1):
        x=min(b,a+i*5)
        for yy in (y-.84,y+.84): m.beam((x,yy,0),(x,yy,z),.23,'iron')
        m.box(x,y,z-.2,.4,2.55,.25,'oxide')
    for i in range(3):
        yy=y+(i-1)*.7
        m.tube((a,yy,z+.23),(b,yy,z+.23),.23,'oxide' if i==1 else 'steel')
        for j in range(int((b-a)/4)):
            x=a+2+j*4
            m.tube((x,yy,z+.23),(x+.12,yy,z+.23),.3,'iron')


def lift_house(m):
    x,y=-13.1,20.3
    l,w=8.3,8.8
    m.box(x,y,0,l+.65,w+.6,.65,'stone')
    m.box(x,y,.6,l,w,14.5,'kiln')
    for h in (4.25,9,14.7,15.2):
        m.box(x,y,h,l+.4,w+.42,.27,'cream' if h==9 else 'brick')
    for z in (1.1,5.4,10.0):
        for off in (-2.15,0,2.15):
            arch(m,x+off,y-w/2-.045,z,1.48,3.08)
            arch(m,x+l/2+.04,y+off,z,1.48,3.08,True)
    for dx in (-1,1):
        for dy in (-1,1):
            m.box(x+dx*(l/2-.13),y+dy*(w/2-.13),.65,.56,.6,15.27,'brick')
            m.box(x+dx*(l/2-.13),y+dy*(w/2-.13),15.87,.7,.75,.25,'stone')
    m.box(x,y,15.28,l-.32,w-.35,.56,'black')
    m.box(x,y,15.79,4.25,3.25,1.95,'teal')
    gable(m,x,y,17.72,4.62,3.67,.82,'roof')
    m.box(x,y-w/2-.12,13.18,6.94,.25,1.55,'kiln')
    lettering('G R E Y W I C K',x,y-w/2-.26,13.95,.83)
    # External stairs and platforms make the tower's scale evident in an orbit.
    for k in range(3):
        z=k*3.8+.55; a=y-3.2 if k%2==0 else y+3.2; b=2*y-a
        for i in range(19):
            u=i/19
            m.box(x+l/2+1.01,a+(b-a)*u,z+u*3.8,1.45,.43,.11,'iron')
        railing(m,(x+l/2+1.73,a,z),(x+l/2+1.73,b,z+3.8),.85)
        m.box(x+l/2+.97,b,z+3.8,1.7,1.45,.15,'iron')


def cast_floor(m):
    # A pitched, open-sided casting shed shares the furnace floor with the iron ladle.
    for x in (.0,7.2,14.4,21.6):
        for y in (-.4,4.4):
            m.box(x,y,.10,.81,.8,.46,'soot')
            m.beam((x,y,.55),(x,y,4.42),.25,'iron')
        m.beam((x,-.5,4.36),(x,4.5,4.36),.19,'iron')
        for y in (-.55,4.55): m.beam((x,y,4.36),(x,2,5.47),.17,'iron')
    # A gap in the roofing shows the opening over the first tapping floor.
    for x,l in ((1.15,2.7),(14.9,14.1)):
        gable(m,x,2,4.44,l,5.55,1.02,'roof')
        for dx in (-.32,0,.32):
            m.tube((x+dx*l,2,5.22),(x+dx*l,2,6),.16,'black')
    for y in (-.4,4.4): m.beam((-.33,y,4.31),(22,y,4.31),.22,'iron')
    for x,y in [(4,1.7),(17,6.1),(21.4,-2.1)]:
        m.box(x,y,.25,3.3,2.65,.41,'iron')
        m.lathe(x,y,[(.65,.77),(1.03,1.12),(2.15,1.36),(2.28,1.38)],'oxide')
        m.lathe(x,y,[(2.285,1.13),(2.3,1.13)],'ember' if x==4 else 'soot')
        for d in (-1,1): m.tube((x+d*1.12,y,1.67),(x+d*1.56,y,1.67),.20,'iron')
    a=(4,9,12.2);b=(17,14,12.2)
    for yoff in (-.48,.48):
        m.beam((a[0],a[1]+yoff,12.2),(b[0],b[1]+yoff,12.2),.19,'iron')
        railing(m,(a[0],a[1]+yoff,12.4),(b[0],b[1]+yoff,12.4),.84)
    m.beam(a,b,1.23,'iron',.21)


def build_works():
    m=Mesh('Machine hall and boiler island')
    # The next machine bay is still being erected, so its roof trusses remain exposed.
    for x in (-8.3,-4.8,-1.3):
        for y in (-1.5,10.6):
            m.box(x,y,.08,.95,.95,.57,'stone')
            m.beam((x,y,.62),(x,y,6.32),.29,'oxide')
        m.beam((x,-1.5,6.28),(x,10.6,6.28),.24,'oxide')
        for end in (-1.5,10.6):
            m.beam((x,end,6.28),(x,4.55,8.48),.24,'oxide')
            for i in range(1,4):
                t=i/4; y=end+(4.55-end)*t
                m.beam((x,y,6.28),(x,y,6.28+t*2.2),.105,'iron')
                m.beam((x,y,6.28+t*2.2),(x,y+(4.55-end)/4,6.28),.105,'iron')
    for y in (-1.5,4.55,10.6):
        z=8.48 if y==4.55 else 6.32
        m.beam((-8.55,y,z),(-1.05,y,z),.19,'iron')
    for x in (-7.7,-5.4,-3.1,-1.0):
        m.beam((x,-1.93,0),(x,-1.93,5.6),.13,'wood')
    m.box(-4.4,-1.94,3.65,7.4,.82,.16,'wood')
    lift_house(m)
    chimney(m,-28,25.5,25.7,1.45)
    hall(m,-64,2,14,8,4.4)
    pipe_rack(m,-54,3,14.3,4.2)
    m.finish()
    m=Mesh('Blast furnaces and hot blast stoves')
    for i in range(3):
        x=1+i*4.4; y=26.8
        m.lathe(x,y,[(.35,1.81),(10.2,1.81),(11.3,1.65),(12.2,.96),(12.5,.38)],'kiln')
        for z in (1.2,4,7,10): m.lathe(x,y,[(z,1.9),(z+.18,1.9)],'iron')
        m.tube((x,y-1.8,3.5),(x,y-4.3,3.5),.46,'oxide')
    chimney(m,22,26,23,1.32)
    pipe_rack(m,-2,28,22,4.9)
    cast_floor(m)
    m.finish()


def housing(m,x,y,n,base):
    l=n*3.25
    m.box(x,y,base,l,4.1,3.6,'kiln')
    gable(m,x,y,base+3.6,l+.4,4.55,1.5)
    for i in range(n):
        px=x-l/2+(i+.5)*3.25
        for z in (.48,2.17): arch(m,px-.42,y-2.07,base+z,.95,1.18)
        m.box(px+.68,y-2.09,base,.73,.12,1.72,'wood')
        m.box(px+.68,y-2.36,base,.99,.62,.19,'stone')
        if i%2==0:
            m.box(px+1.2,y+.38,base+4.4,.8,.68,1.25,'brick')
            for dx in (-.22,.22): m.lathe(px+1.2+dx,y+.38,[(base+5.65,.16),(base+6.03,.14)],'oxide',8)
