"""Permanent way, riveted through bridge, travelling crane and rolling stock."""
import math
from meshkit import Mesh
from works import arch, gable, lettering, railing


MAIN_Y=-19
SHUNT_Y=-10
RAIL_TOP=.76


def railway(m,points,bed=True):
    for a,b in zip(points,points[1:]):
        x,y=a; xx,yy=b
        length=math.dist(a,b); nx=-(yy-y)/length; ny=(xx-x)/length
        if bed: m.beam((x,y,.2),(xx,yy,.2),3.16,'ballast',.38)
        n=round(length/.82)
        for i in range(n):
            t=(i+.5)/n; px=x+(xx-x)*t; py=y+(yy-y)*t
            m.beam((px-1.15*nx,py-1.15*ny,.46),(px+1.15*nx,py+1.15*ny,.46),.23,'wood',.18)
        for side in (-.735,.735):
            for z,w,d,paint in ((.59,.135,.19,'oxide'),(.717,.112,.086,'steel')):
                m.beam((x+side*nx,y+side*ny,z),(xx+side*nx,yy+side*ny,z),w,paint,d)


def truss(m,x1,x2,y,z,h,n,paint):
    for level in (z,z+h): m.beam((x1,y,level),(x2,y,level),.38,paint,.45)
    for i in range(n+1):
        x=x1+(x2-x1)*i/n
        m.beam((x,y,z),(x,y,z+h),.21,paint)
        if i<n:
            xx=x1+(x2-x1)*(i+1)/n
            m.beam((x,y,z if i%2==0 else z+h),(xx,y,z+h if i%2==0 else z),.28,paint)
        for level in (z,z+h):
            m.box(x,y,level-.32,.73,.49,.64,paint)
            for dx in (-.2,.2):
                for dz in (-.14,.14):
                    m.tube((x+dx,y-.24,level+dz),(x+dx,y-.31,level+dz),.075,'steel',n=6)


def loading_crane(m):
    x1,x2=-20,-5
    for yy in (-12.5,-3.4):
        for x in (x1,x2):
            for dx in (-.78,.78):
                m.beam((x+dx,yy,0),(x,yy,7.15),.3,'teal')
                m.box(x+dx,yy,0,.91,.91,.4,'stone')
        truss(m,x1-.7,x2+.7,yy,6.6,1.45,6,'teal')
    for x in (x1,x2):
        m.beam((x,-12.9,7.82),(x,-2.95,7.82),.34,'teal')
    for dx in (-.26,.26):
        m.beam((x1+dx,-12.83,0),(x1+dx,-12.83,7.5),.07,'ochre')
    for i in range(21):
        m.beam((x1-.3,-12.83,.28+i*.35),(x1+.3,-12.83,.28+i*.35),.066,'ochre')
    m.box(-12.5,-8,8.06,2.05,9.8,.33,'teal')
    m.box(-12.5,-4.1,7.08,1.8,1.7,1.45,'iron')
    m.box(-12.5,-5.0,7.52,1.44,.10,.68,'glass')
    for x in (-14.4,-10.6):
        m.box(x,-5,.08,.62,2.15,.59,'stone')
        m.box(x,-5,.67,.41,2.3,.15,'wood')


def signal(m,x,y,flip):
    m.box(x,y,0,.8,.76,.56,'stone')
    m.tube((x,y,.5),(x,y,5.25),.14,'cream',.095)
    m.box(x+flip*.55,y,4.45,1.45,.15,.31,'red')
    m.box(x+flip*.98,y-.083,4.45,.17,.02,.31,'white')
    m.box(x,y-.10,3.9,.4,.3,.54,'black')
    m.tube((x,y-.26,4.15),(x,y-.3,4.15),.13,'fire',n=12)
    for dx in (-.2,.2): m.beam((x+dx,y+.17,.2),(x+dx,y+.17,4.6),.045,'iron')
    for i in range(12): m.beam((x-.2,y+.17,.4+i*.34),(x+.2,y+.17,.4+i*.34),.04,'iron')


def build_yard():
    m=Mesh('Railway yard and canal bridge')
    for y in (MAIN_Y,-23):
        for a,b,bed in ((-145,36,True),(36,60,False),(60,146,True)):
            railway(m,[(a,y),(b,y)],bed)
    for i,y in enumerate((SHUNT_Y,-14.2)):
        start=-83+i*15; end=20+i*6
        railway(m,[(start,MAIN_Y),(start+7,MAIN_Y+.65),(start+24,y-.5),(start+30,y),(end,y)])
        for dy in (-.74,.74): m.beam((end-1.35,y+dy,.7),(end,y+dy,1.55),.2,'oxide')
        m.box(end,y,1.38,.28,2.05,.36,'red')
    for x in (35.7,60.3):
        m.box(x,-21,-3.8,2.15,10.8,4.1,'stone')
        for yy in (-26.1,-15.9): m.box(x,yy,-.05,2.48,.8,1.1,'cream')
    for y in (-25.05,-16.95):
        truss(m,35.6,60.4,y,.2,5.8,8,'oxide')
    for i in range(9):
        x=35.6+i*3.1
        m.beam((x,-25.05,6),(x,-16.95,6),.21,'iron')
        m.beam((x,-25.35,.12),(x,-16.65,.12),.39,'iron')
        if i<8:
            m.beam((x,-25.05,6.03),(x+3.1,-16.95,6.03),.13,'iron')
            m.beam((x,-16.95,6.03),(x+3.1,-25.05,6.03),.13,'iron')
    for y in (-23.75,-22.25,-19.75,-18.25):
        m.beam((35.6,y,.20),(60.4,y,.2),.35,'iron',.57)
    loading_crane(m)
    for x,y,s in [(-50,-21.2,1),(29,-16.9,-1),(68,-25.1,1),(-23,-12.9,-1)]: signal(m,x,y,s)
    x,y=20,-9
    m.box(x,y,0,5.4,3.4,2.25,'brick')
    m.box(x,y,2.25,5.8,3.7,1.82,'cream')
    m.box(x,y-1.9,2.55,5.45,.12,1.25,'glass')
    m.box(x+2.95,y,2.55,.12,3.35,1.25,'glass')
    for i in range(10): m.box(x-2.7+i*.6,y-1.98,2.5,.10,.10,1.4,'iron')
    gable(m,x,y,4.05,6.35,4.35,1.12)
    lettering('EAST  JUNCTION',x,y-1.75,1.4,.37)
    for i in range(9): m.box(23.1,-11.2+i*.34,.22*i,1.12,.38,.24,'wood')
    railing(m,(23.7,-11.2,.12),(23.7,-8.3,2),.65)
    m.finish()


def wheel(m,x,y,z,r,spoked=True):
    # Annulus in the XZ plane with an open face readably exposing the spokes.
    n=20; rr=r*.77
    pts=[(x+rad*math.cos(i*math.tau/n),y+dy,z+rad*math.sin(i*math.tau/n))
         for dy,rad in ((-.07,r),(.07,r),(-.07,rr),(.07,rr)) for i in range(n)]
    faces=[]
    for i in range(n):
        j=(i+1)%n
        faces.extend([(i,n+i,n+j,j),(i,j,2*n+j,2*n+i),(n+j,n+i,3*n+i,3*n+j),(2*n+j,3*n+j,3*n+i,2*n+i)])
    m.solid(pts,faces,'steel' if spoked else 'black')
    m.tube((x,y-.115,z),(x,y+.115,z),r*(.22 if spoked else .79),'oxide' if spoked else 'iron',n=16)
    if spoked:
        for i in range(10):
            t=i*math.tau/10
            m.beam((x,y,z),(x+r*.82*math.cos(t),y,z+r*.82*math.sin(t)),.075,'oxide')


def rolling_stock():
    m=Mesh('Locomotive')
    m.box(0,0,1.02,7.65,1.9,.36,'black')
    for y in (-1,1): m.box(.05,y,1.36,7.95,.43,.16,'iron')
    m.tube((-1.52,0,2.16),(2.76,0,2.16),.86,'teal',n=28)
    m.tube((2.74,0,2.16),(3.58,0,2.16),.88,'black',n=28)
    for x in (-1.35,-.2,1.02,2.61):
        m.tube((x,0,2.16),(x+.105,0,2.16),.89,'ochre',n=28)
    m.tube((3.58,0,2.16),(3.73,0,2.16),.7,'iron',n=24)
    m.lathe(2.62,0,[(2.88,.34),(3.07,.39),(3.24,.23),(3.78,.28),(3.89,.36),(4.02,.35)],'black',20)
    m.lathe(.12,0,[(2.84,.39),(3.33,.35),(3.52,.19)],'ochre',18)
    m.box(-2.42,0,1.48,2.02,2.06,.71,'teal')
    m.box(-1.53,0,2.16,.15,2.06,1.41,'teal')
    for yy in (-.99,.99):
        for xx in (-3.34,-1.6): m.box(xx,yy,2.12,.17,.14,1.5,'teal')
        m.box(-2.44,yy,3.35,1.85,.14,.27,'teal')
        m.box(-2.43,yy*1.05,1.61,.88,.045,.38,'ochre')
        m.tube((-.9,yy,2.44),(2.81,yy,2.44),.045,'steel')
        m.tube((2.05,yy,.72),(2.78,yy,.72),.29,'black')
        for z in (1.91,2.26):
            m.beam((-3.3,yy*1.09,z),(-1.65,yy*1.09,z),.038,'ochre')
        m.beam((-2.84,yy*1.25,.67),(-2.84,yy*1.25,1.44),.085,'iron')
        m.box(-2.82,yy*1.27,.65,.86,.32,.1,'iron')
        m.box(-2.82,yy*1.22,1.03,.86,.32,.1,'iron')
        m.tube((1.9,yy*.8,3.05),(1.9,yy*1.05,2.50),.075,'ochre')
    for yy in (-.76,.76): wheel(m,2.81,yy,.46,.46,False)
    m.box(-2.42,0,3.6,2.34,2.47,.17,'black')
    m.box(-3.24,0,1.53,.95,1.96,.95,'teal')
    m.lathe(-3.20,0,[(2.43,.63),(2.62,.41),(2.67,.14)],'coal',10)
    m.lathe(1.14,0,[(2.86,.19),(3.07,.19),(3.12,.24)],'ochre',14)
    for dx in (-.095,.095): m.tube((1.14+dx,0,3.09),(1.14+dx,0,3.31),.067,'ochre')
    # Driver at the open side of the cab, with a cap and one arm on the sill.
    m.lathe(-2.42,-.55,[(1.86,.17),(2.39,.24),(2.65,.17)],'slate',9)
    m.lathe(-2.42,-.55,[(2.62,.10),(2.72,.15),(2.91,.14)],'skin',9)
    m.lathe(-2.42,-.57,[(2.87,.19),(2.96,.15)],'black',10)
    m.beam((-2.48,-.67,2.53),(-2.42,-.98,2.27),.14,'slate')
    for yy in (-.56,.56):
        m.box(-1.44,yy,2.58,.035,.57,.57,'glass')
    for i in range(10):
        a=i*math.tau/10
        yy=.55*math.cos(a);zz=2.16+.55*math.sin(a)
        m.tube((3.71,yy,zz),(3.76,yy,zz),.058,'steel',n=6)
    m.tube((3.72,0,2.16),(3.88,0,2.16),.096,'ochre')
    m.beam((3.86,-.23,1.99),(3.86,.23,2.33),.045,'steel')
    for x in (-3.79,3.82):
        m.box(x,0,.79,.19,2.5,.43,'red')
        for yy in (-.74,.74): m.tube((x,yy,1.02),(x+math.copysign(.22,x),yy,1.02),.18,'black')
    m.tube((3.67,0,2.78),(3.86,0,2.78),.19,'ochre')
    m.tube((3.85,0,2.78),(3.88,0,2.78),.14,'lit')
    m.finish()
    m=Mesh('DriverWheelset')
    for yy in (-.76,.76): wheel(m,0,yy,0,.76)
    m.tube((0,-.85,0),(0,.85,0),.115,'black')
    m.finish()
    m=Mesh('CouplingRods')
    for yy in (-.96,.96):
        m.beam((-1.64,yy,0),(1.64,yy,0),.13,'steel',.14)
        for xx in (-1.64,0,1.64): m.tube((xx,yy-.08,0),(xx,yy+.08,0),.13,'ochre')
    m.finish()
    for kind in ('CoalWagon','PlateWagon'):
        m=Mesh(kind)
        m.box(0,0,.73,5.65,2.1,.35,'black')
        m.box(0,0,1.07,5.56,2.05,.18,'wood')
        for xx in (-1.73,1.73):
            for yy in (-.75,.75): wheel(m,xx,yy,.49,.49,False)
        for yy in (-1,1):
            for xx in (-1.73,1.73): m.box(xx,yy,.50,.64,.22,.32,'iron')
        for xx in (-3,3): m.box(xx,0,.88,.55,.35,.16,'iron')
        if kind=='CoalWagon':
            for yy in (-1.04,1.04):
                m.box(0,yy,1.2,5.6,.14,1.08,'oxide')
                for xx in (-2.68,-1.33,0,1.33,2.68): m.box(xx,yy*1.08,1.2,.115,.1,1.12,'black')
            for xx in (-2.73,2.73): m.box(xx,0,1.2,.15,2.13,1.08,'oxide')
            for i in range(5):
                m.lathe(-1.95+i*.96,0,[(2.0,.98),(2.33,.67),(2.51,.21)],'coal',9)
        m.finish()
    m=Mesh('SteelBundle')
    for i in range(4):
        yy=(i-1.5)*.36
        for z in (0,.27): m.box(0,yy,z,4.92,.31,.3,'iron')
    for xx in (-1.55,1.55): m.box(xx,0,.57,.09,1.49,.055,'ochre')
    m.finish()
