"""Hand-authored studies based on twenty sheets of the ancient-town catalogue."""
from pathlib import Path
import sys,math,random
ROOT=Path(__file__).resolve().parent.parent
BASE=ROOT
sys.path.insert(0,str(BASE/'source'/'base'))
import build as art
from build import (bpy,Vector,pi,cos,sin,TAU,section,face,box,beam,band,timber,ring,loft,stone,rect,pot,tint,choice,grass,Sculpture)
from mathutils import noise
R=random.uniform
def pathbeam(points,width,depth,color):
    for a,b in zip(points,points[1:]):beam(a,b,width,depth,color,.007)
def sheet(q,c,h=.035):
    p=[Vector(a) for a in q];offset=Vector((0,0,-h))
    face(p,c);face([a+offset for a in reversed(p)],tint(c,.80))
    for a,b in zip(p,p[1:]+p[:1]):face([a+offset,b+offset,b,a],tint(c,.90))
def ellipse(x,y,z,w,d,h,c,n=16):
    loft([ring(x,y,z,w,n,d/w,.1),ring(x,y,z+h,w,n,d/w,.1)],c,.035)
def leaves(x,y,z,h,length,width,col,ang,down=.20):
    # A folded blade with a broad midrib and a pointed, drooping end.
    d=Vector((cos(ang),sin(ang),0));v=Vector((-d.y,d.x,0));o=Vector((x,y,z))
    cross=[]
    for t,w,alt in [(0,.21,0),(.27,.76,.58),(.54,1,.96),(.73,.88,1),(.90,.51,.9),(1,.08,1-down)]:
        m=o+d*(length*t)+Vector((0,0,h*alt));u=v*(w*width*.5)
        cross.append((m-u,m+Vector((0,0,w*width*.16)),m+u))
    for a,b in zip(cross,cross[1:]):
        face([a[0],b[0],b[1],a[1]],col);face([a[1],b[1],b[2],a[2]],tint(col,.87))
def rosette(x,y,z,r,h,colors,n=8):
    offset=R(0,TAU)
    for k in range(n):
        leaves(x,y,z,h*R(.80,1.13),r*R(.77,1.13),r*R(.45,.66),choice(colors),offset+TAU*k/n+R(-.12,.12),.32)
def rope_post(x,y,z,h,sz=.12):
    timber((x,y,z),(x,y,z+h),sz,sz,[.16,.85],choice(['855233','93613b']))
def hide_face(topA,topB,botA,botB,colors,nu,nv):
    a,b,c,d=map(Vector,(topA,topB,botA,botB))
    def point(u,v):
        p=a.lerp(b,u).lerp(c.lerp(d,u),v)
        p.z-=.082*sin(pi*u)*sin(pi*v)
        return p
    for j in range(nv):
        for i in range(nu):
            u=i/nu;t=(i+1)/nu;v=j/nv;w=(j+1)/nv
            # Broad overlapping hide laps follow the slope of the roof.
            p=[point(u,v),point(t,v),point(t,w),point(u,w)]
            for k in (2,3):p[k].z+=.037+(.013 if (i+j)%3==0 else 0)
            sheet(p,colors[(j+int(i//3==1))%len(colors)],.042)
def tent():
    section('143 • Three unequal ridge poles and cream hide')
    # A high pair of splayed ribs tapers to a single low anchor at the tail.
    peak=(-.76,.12,2.34);tail=(1.48,.16,.68)
    lf=(-1.19,-.88,.07);lb=(-1.23,.92,.07);rf=(1.51,-.36,.08);rb=(1.52,.65,.08)
    mid=(.18,.14,1.63);foot=(.00,-.96,.06)
    hide_face(peak,mid,lf,foot,['ebcfa4','e1bb90','f2d9b3'],7,3)
    hide_face(peak,tail,lb,rb,['ebcda2','ead1ab','d8b389'],10,3)
    hide_face(peak,peak,lf,lb,['dcb993','e9cb9e'],6,3)
    hide_face(mid,tail,(-.03,-.55,1.14),(1.50,-.38,.34),['edd2a9','f3dab2','e1ba8c'],8,2)
    sheet([tail,rb,rf],'e1bf95')
    for a,b in [(lf,(-.73,.14,2.51)),(lb,(-.78,.08,2.49)),(foot,(.20,.16,1.78)),(rf,(1.49,.15,.78))]:
        timber(a,b,.126,.135,[.23,.74,.91],'a65f3b')
    timber((-.85,.12,2.41),(1.57,.16,.64),.105,.12,[.08,.45,.92],'9c613d')
    for i in range(8):box(.44+i*.075,-.07,.036,.076,.88,.065,choice(['a18d54','ad965b']))
def dome_shell(x,y,courses,skip,colors,n=32):
    for j,((r,z),(r2,z2)) in enumerate(zip(courses,courses[1:])):
        for i in range(n):
            a=TAU*i/n-pi/2;b=TAU*(i+1)/n-pi/2
            if skip((a+b)/2,(z+z2)/2,(r+r2)/2):continue
            def q(rad,ang,ht):return (x+rad*cos(ang),y+rad*sin(ang),ht)
            face([q(r,a,z),q(r,b,z),q(r2,b,z2),q(r2,a,z2)],tint(colors[j%len(colors)],1+.024*((i*7+j)%4-1)))
def earthhome():
    section('144 • Turf mound and recessed passage')
    skip=lambda a,z,r:sin(a)<0 and abs(r*cos(a))<.46 and z<1.17
    levels=[(1.62,0),(1.57,.38),(1.48,.75),(1.44,.89)]
    dome_shell(0,0,levels,skip,['a8794f','ba8e5b','ae8552'])
    turf=[(1.55,.77),(1.55,.96),(1.29,1.07),(1.30,1.19),(.99,1.29),(1.0,1.43),(.62,1.5),(.62,1.62),(.02,1.63)]
    mound=Sculpture();step=.092
    for x in range(-18,19):
        for y in range(-17,18):
            angle=math.atan2(y,x);r=math.hypot(x*step,(y*step-.055)*1.08)
            r/=1+.040*sin(3*angle+.52)+.037*cos(5*angle-.26)+.02*cos(8*angle)
            if r>1.59:continue
            upper=(1.01 if r>1.35 else 1.22 if r>1.05 else 1.42 if r>.68 else 1.60)
            upper+=.045*sin(angle*3.0+r*4.6)
            for z in range(8,round(upper/step)+1):
                col=('a5a854' if z==round(upper/step) else ('929746' if z>11 else '899347'))
                mound.cells[x,y,z]=col
    mound.bake(step)
    for x in (-.49,.49):
        box(x,-1.47,.53,.18,.48,1.06,'6e4b34',.023)
        box(x,-.92,.46,.16,1.08,.93,'78583b')
    box(0,-1.50,1.04,1.25,.51,.24,'755238',.03);box(0,-.42,.46,.86,.06,.95,'4e392c')
    for j in range(6):box(0,-1.5+j*.19,.027,.85,.18,.05,'92704d')
    for i in range(14):
        a=TAU*i/14+.12
        if sin(a)<-.87:continue
        stone(1.48*cos(a),1.48*sin(a),0,R(.12,.24),R(.10,.19),R(.17,.32),'97877b')
        if i%3==0:grass(1.55*cos(a),1.55*sin(a))
    for x,y in [(.31,.1),(.62,.1),(.46,-.055),(.46,.26)]:box(x,y,1.67,.16 if x!=.46 else .24,.25 if x!=.46 else .12,.15,'897e72',.013)
    box(.46,.10,1.626,.17,.17,.018,'493d32')
def kiln():
    section('019 • Beehive kiln and brick arch')
    cx=-.70
    levels=[(1.11,0),(1.12,.43),(1.07,.84),(1.04,1.01),(.98,1.14),(.95,1.24),(.95,1.36),(.72,1.53),(.73,1.63),(.49,1.82),(.46,1.92),(.24,2.04),(.24,2.18)]
    def skip(a,z,r):
        return sin(a)<0 and abs(r*cos(a))<(.38 if z<.68 else .30 if z<.88 else .16 if z<1.0 else 0)
    dome_shell(cx,0,levels,skip,['ad5436','bd6242','c36b43','d18352','b7593a','c67048','b95d3c','c56f47','b45b3e','c36a43','c3734c','a4543c'])
    for i in range(26):
        a=TAU*i/26
        if sin(a)<-.77:continue
        b=a+TAU/26;z=.88+.055*(i%2)
        face([(cx+1.088*cos(t),1.088*sin(t),h) for t,h in [(a,z),(b,z),(b,z+.061),(a,z+.061)]],'e1ad7b')
    # Recessed vault has a soot-dark reveal and individual wedge-shaped voussoirs.
    for x in (-.42,.42):box(cx+x,-.95,.32,.15,.37,.64,'9f5037')
    for i in range(9):
        a=i*pi/9;b=(i+1)*pi/9-.012
        q=[(cx+r*cos(t),-1.101,.61+r*sin(t)) for r,t in [(.34,a),(.51,a),(.51,b),(.34,b)]]
        sheet2=[(x,y+.26,z) for x,y,z in q];face(q,'b76341');face(sheet2[::-1],'974a33')
        for k in range(4):face([q[k],q[(k+1)%4],sheet2[(k+1)%4],sheet2[k]],'954b35')
    box(cx,-.42,.46,.85,.16,.90,'503c34');ellipse(cx,0,2.15,.20,.20,.05,'503b31',12)
    section('019 • Olive lean-to and drying shelf')
    for y in (-.74,.78):
        timber((1.57,y,0),(1.57,y,1.48),.13,.13,[.19,.87]);art.fork(1.57,y,1.46,.105)
        timber((.06,y,0),(.06,y,1.88),.105,.105,[.81])
    hide_face((.05,-.91,1.88),(.05,.94,1.88),(1.72,-.91,1.42),(1.72,.94,1.42),['919061','879064','9c9a69'],9,3)
    for z in (.32,.81):
        for j in range(3):box(.84,.12+j*.18,z,1.55,.17,.087,choice(['976039','a5683f']))
    for x,y,z,r,h,c in [(.40,.32,.85,.18,.27,'bf7041'),(.93,.27,.85,.14,.22,'d1935d'),(1.33,.35,.85,.16,.26,'bc673f'),(.58,.30,.37,.19,.27,'c27e49'),(1.12,.32,.37,.17,.19,'a8653c')]:pot(x,y,z,r,h,c)
    for x,y in [(-1.63,-.51),(.18,-.9),(1.66,.81)]:stone(x,y,0,.13,.11,.12);grass(x+.10,y)
def loom():
    section('020 • Steep hide gable')
    for sign in (-1,1):
        hide_face((0,-.97,2.86),(0,.92,2.87),(sign*1.31,-1.04,.24),(sign*1.31,1.02,.24),['e8cda7','f0dab9','e2c49b'],8,4)
        for y in (-1.00,.98):timber((sign*1.29,y,0),(-sign*.09,y,3.08),.13,.16,[.19,.62,.91])
    timber((0,-1.09,2.9),(0,1.06,2.9),.13,.13,[.07,.92])
    timber((-.80,-.985,1.17),(.80,-.985,1.17),.10,.12,[.07,.94])
    section('020 • Warp, blue cloth and roll rack')
    for x in (-.60,.10):
        timber((x,-.67,.04),(x,-.67,1.26),.082,.09,[.12,.87],'987448')
    for z in (.18,1.17):beam((-.68,-.67,z),(.18,-.67,z),.091,.09,'a78152')
    for i in range(11):beam((-.56+.062*i,-.67,.20),(-.56+.062*i,-.67,1.16),.013,.015,'e3c58e',0)
    box(-.25,-.687,.68,.65,.037,.83,'566789')
    for z in (.39,.86):box(-.25,-.711,z,.65,.014,.043,'d8c59c')
    for i in range(7):box(-.532+i*.093,-.712,.65+.045*(i%2),.095,.015,.054,'cdbd9e')
    for x in (.48,.99):timber((x,-.65,0),(x,-.65,.90),.076,.077,[.13,.88])
    for j,col in enumerate(['d8bd91','a9a7b1','63748e']):
        z=.19+j*.25
        beam((.43,-.62,z),(1.02,-.62,z),.199,.19,col,.043)
    pot(-.92,-1.01,0,.156,.29,'b5683f');stone(-1.30,-.77,0,.14,.12,.13)
def reedstore():
    section('018 • Raised woven bin')
    for x in (-.70,.70):
        for y in (-.66,.66):timber((x,y,0),(x,y,1.49),.155,.155,[.39,.85],'875132')
    box(0,0,.53,1.62,1.54,.145,'835334',.065)
    dome_shell(0,0,[(.86,.60),(.91,.78),(.91,.92),(.91,1.06),(.89,1.21),(.88,1.35),(.85,1.55)],lambda a,z,r:sin(a)<-.88 and abs(r*cos(a))<.33,['b4854d','d9aa69','aa763e','d7a260','b38148','dbad6e'],16)
    for x in (-.36,.36):box(x,-.815,1.07,.075,.135,.95,'92603d')
    box(0,-.80,1.53,.81,.15,.115,'8b5735');box(0,-.47,1.04,.65,.04,.88,'624a32')
    for r,z,r2,h in [(1.05,1.48,.71,.22),(.80,1.73,.45,.20),(.52,1.95,.12,.17)]:
        loft([ring(0,0,z,r,20),ring(0,0,z+.073,r,20),ring(0,0,z+h,r2,20)],lambda j,i:choice(['828251','939369','8b8e60']) if j==1 else '787b4e',.02)
    art.fork(0,0,2.1,.125);box(0,0,2.12,.22,.18,.07,'e3c38f')
    for x in (-.23,.23):timber((x,-1.32,.035),(x,-.81,.71),.068,.081,[],'8d613e')
    for i in range(4):box(0,-1.27+.126*i,.11+.16*i,.48,.11,.055,'c3965e')
def fire():
    section('012 • Stone hearth, logs and flame')
    for i in range(6):
        a=i*TAU/6+.22;stone(.43*cos(a),.43*sin(a),0,.185,.165,R(.15,.25),choice(['998877','aa9481','97877e']))
    for i in range(3):
        a=i*pi/3+.25;beam((-.37*cos(a),-.37*sin(a),.13),(.38*cos(a),.38*sin(a),.17),.117,.126,'814c2e',.02)
    for i in range(5):
        x=R(-.17,.17);y=R(-.13,.13);h=R(.26,.43);r=R(.065,.11)
        loft([ring(x,y,.17,r,5),ring(x+.02,y,.27,r*1.05,5),ring(x+.067,y,.17+h,r*.11,5)],choice(['f4a437','ee822c','ffbb43']))
    section('012 • Tripod and suspended cauldron')
    for a in (-.42,-2.56,1.57):
        timber((.76*cos(a),.76*sin(a),.015),(-.09*cos(a),-.09*sin(a),1.60),.083,.096,[.88],'865a39')
    pot(0,0,.56,.237,.31,'73503a',[(0,.55),(.18,.88),(.65,1),(.90,.80),(1,.78)])
    pathbeam([(-.18,0,.85),(-.17,0,.99),(0,0,1.11),(.17,0,.99),(.18,0,.85)],.033,.038,'594332');beam((0,0,1.11),(0,0,1.44),.031,.034,'6e5238')
def drying():
    section('009 • Forked poles, hide and bound sheaves')
    for x in (-1.16,1.16):
        timber((x,0,0),(x,0,1.54),.137,.14,[.13,.60,.90]);art.fork(x,0,1.51,.13)
        stone(x-.07,0,0,.13,.13,.10)
    timber((-1.21,0,1.38),(1.21,0,1.33),.110,.12,[.12,.43,.90])
    timber((-.08,.02,1.04),(1.22,.02,1.04),.075,.078,[.12,.90])
    outline=[(-.98,1.36),(-.08,1.35),(-.09,.81),(-.19,.78),(-.20,.65),(-.32,.61),(-.36,.49),(-.52,.40),(-.64,.44),(-.69,.52),(-.80,.56),(-.83,.65),(-.96,.67)]
    q=[(x,-.085-.025*sin(x*8),z) for x,z in outline];face(q[::-1],'e4bd8d');face([(x,y+.045,z) for x,y,z in q],'d9ae7e')
    for x in (-.85,-.26):box(x,-.015,1.366,.10,.17,.106,'ecd1a4')
    for j,(x,c) in enumerate([(.13,'977397'),(.50,'aa82a0'),(.89,'cf9f4b')]):
        beam((x,0,.86),(x,0,1.10),.06,.064,'748049')
        for i in range(6):
            a=TAU*i/6;dx=.074*cos(a);dy=.074*sin(a);z=.54+R(-.033,.055)
            beam((x+dx*1.42,dy*1.45,z),(x+dx*.3,dy*.3,.87),.071,.072,tint(c,.88+.035*i),.01)
        box(x,0,.865,.14,.14,.065,'cfab6a',.013)
def vegetables():
    section('003 • Three planting pockets')
    for x,y,r in [(-.57,.30,.68),(.64,.16,.68),(0,-.49,.56)]:
        stone(x,y,-.012,r,r*.78,.070,'976f47',14)
    garden=['82934b','a2a956','677e46','9aa653']
    for x,y,r,h in [(-.65,.41,.53,.61),(-.24,.04,.36,.39),(.58,.46,.42,.49),(.91,.18,.30,.32),(-.51,-.41,.31,.29),(.36,-.32,.35,.33)]:
        rosette(x,y,.044,r,h,garden)
    for x,y,r in [(-.05,.42,.23),(.47,-.39,.245)]:
        loft([ring(x,y,.054,r*.6,12),ring(x,y,.11,r*.97,12),ring(x,y,.26,r,12),ring(x,y,.35,r*.67,12)],lambda j,i:['cd8334','d79240','c78034'][i%3])
        beam((x,y,.33),(x+.04,y,.42),.065,.059,'7d783c')
    for x,y in [(-.73,-.37),(-.54,-.42)]:stone(x,y,.038,.105,.095,.084,'aa6671')
def millet():
    section('061 • Dry soil and curved panicles')
    stone(0,0,-.014,1.26,.88,.077,'9f8053',18)
    for x,y in [(-.83,-.26),(-.67,.38),(-.34,.03),(-.10,-.50),(.09,.38),(.39,-.27),(.66,.05),(.82,.43),(.19,.02)]:
        rosette(x,y,.051,.27,.45,['9ba64f','788844','afad5c'],5)
        for j in range(2):
            a=R(0,TAU);dx=.15*cos(a);dy=.15*sin(a);h=R(.56,.83)
            pathbeam([(x,y,.06),(x,y,h*.58),(x+dx*.48,y+dy*.48,h*.90),(x+dx,y+dy,h)],.032,.035,'9b984f')
            for t in range(5):
                f=t/4;px=x+dx*(1+f*1.1);py=y+dy*(1+f*1.1);z=h+.027*sin(pi*f)-.071*f*f
                box(px,py,z,.075-.016*f,.078-.017*f,.088-.026*f,choice(['d3ae4c','e2ba55','d9b34c']),.012)
def fence():
    section('035 • Woven panels and entrance')
    line=[(-1.25,-.42),(-.94,.27),(.28,.39)]
    pieces=[(line[0],line[1]),(line[1],line[2]),((.94,-.22),(1.29,.42))]
    for i,(p,q) in enumerate(pieces):
        a=Vector((*p,0));b=Vector((*q,0));axis=(b-a).normalized();n=Vector((-axis.y,axis.x,0))
        for k in range(4):
            z=.12+.132*k
            nodes=[a.lerp(b,t)+n*(.054*cos(TAU*t+k*pi))+Vector((0,0,z+.029*sin(t*pi*2+k))) for t in (0,.25,.5,.75,1)]
            pathbeam(nodes,.082,.09,['797d4c','987243','8b8954','987d50'][k])
    for x,y in dict.fromkeys(p for piece in pieces for p in piece):rope_post(x,y,0,.73,.11)
class AnimalSculpt(Sculpture):
    factor=2.4
    def solid(self,bounds,contains,color):
        f=self.factor
        super().solid([(a*f,b*f) for a,b in bounds],lambda x,y,z:contains(x/f,y/f,z/f),
                      (lambda x,y,z:color(x/f,y/f,z/f)) if callable(color) else color)
    def block(self,a,b,c):
        super().block([x-.34 for x in a],[x+.34 for x in b],c)
    def shape(self,levels,col,p=3):
        for lo,hi in zip(levels,levels[1:]):
            z0,z1=lo[0],hi[0]
            def inside(x,y,z):
                t=(z-z0)/(z1-z0);cx,cy,rx,ry=[a+(b-a)*t for a,b in zip(lo[1:],hi[1:])]
                return abs((x-cx)/rx)**p+abs((y-cy)/ry)**p<=1
            self.solid([(min(v[1]-v[3] for v in (lo,hi)),max(v[1]+v[3] for v in (lo,hi))),
                        (min(v[2]-v[4] for v in (lo,hi)),max(v[2]+v[4] for v in (lo,hi))),(z0,z1)],inside,col)
    def bake(self,scale):
        super().bake(scale/self.factor)
def sheep():
    section('043 • Wool, ears and hooves')
    g=AnimalSculpt()
    for x in (-2.4,2.4):
        for y in (-3.9,3.5):g.shape([(0,x,y,1.08,1.1),(2,x,y,1.05,1.13),(5,x,y,1.22,1.23)],lambda a,b,z:'5c493c' if z<2 else '9b8265')
    g.ell((0,.25,7.1),(4.05,6.1,4.47),'ead4ae',3.0)
    for x,y,z,rx,ry,rz,c in [(-2.3,1.9,8.2,2.65,3.03,3.54,'ead7b7'),(2,2,8.4,2.85,3.35,3.40,'eedbbb'),(-1.96,-2.14,8.1,2.77,3.22,3.43,'f2dfbc'),(2.1,-2.11,8.35,2.72,2.98,3.29,'e7d1ac'),(0,.3,10.2,3.32,4.4,2.28,'f0ddba')]:
        g.ell((x,y,z),(rx,ry,rz),c,2.8)
    g.ell((0,-5.37,8.4),(2.56,2.42,2.94),'786252',3.4)
    g.ell((0,-5.15,10.75),(3.18,2.02,1.62),'f0dcb8',3)
    for s in (-1,1):
        g.ell((s*2.74,-5.42,9.2),(1.12,1.03,.89),'89715b')
        g.ell((s*1.47,-7.43,9.02),(.35,.42,.46),'412f28')
    g.ell((0,-7.78,7.88),(.69,.37,.41),'584436');g.bake(.078)
def chicken():
    section('045 • Junglefowl plumage')
    g=AnimalSculpt()
    for x in (-1.65,1.65):
        g.shape([(0,x,-.36,.67,1.6),(1,x,0,.56,.65),(4,x,.17,.61,.74)],'c9934d')
        for dx in (-.7,.7):g.ell((x+dx,-1.24,.23),(.55,1.1,.54),'d7a058',2.6)
    g.ell((0,.28,5.41),(3.05,4.47,3.25),lambda x,y,z:'a85735' if z<4.8 else 'b77c44')
    for s in (-1,1):g.ell((s*2.25,.75,6.15),(1.08,2.98,1.90),'91603b',2.6)
    g.shape([(6,0,-2.3,1.85,1.9),(9,0,-3.05,1.55,1.30),(11,0,-3.4,1.54,1.45)],'c68a47')
    g.ell((0,-3.52,10.55),(1.68,1.71,1.64),'ce9352')
    for i in range(3):g.ell((0,-4.33+i*.81,12.0+.2*(i==1)),(.7,.66,1.15),'ad4836')
    g.ell((0,-5.52,10.31),(.80,1.38,.48),'e2a74e',2.9)
    for side in (-1,1):g.ell((side*1.25,-4.61,10.95),(.32,.40,.36),'49382c')
    for y,z,rx,ry,rz in [(3.5,7.0,2.22,1.4,2.36),(4.55,8.5,1.94,1.24,2.45),(5.36,9.62,1.28,.99,1.95)]:g.ell((0,y,z),(rx,ry,rz),'55533a',2.6)
    g.bake(.047)
def duck():
    section('082 • Creek duck')
    g=AnimalSculpt()
    for x in (-1.6,1.6):
        g.ell((x,-.26,.49),(1.04,1.83,.48),'cc984c',3.4);g.ell((x,.12,1.55),(.67,.66,1.18),'b18b47')
    g.ell((0,.20,4.15),(3.10,5.10,2.72),lambda x,y,z:'d7c6a2' if z<3.2 else '8d8a64')
    g.ell((0,4.34,4.90),(1.70,1.74,1.07),'706e51')
    for s in (-1,1):g.ell((s*2.11,.87,4.63),(1.04,2.98,1.37),'777a59',2.8)
    g.ell((0,-2.74,6.10),(1.63,1.50,2.06),'e0d1ad',2.8)
    g.ell((0,-3.23,8.01),(1.83,1.90,1.80),'555a42',2.9)
    g.ell((0,-5.40,7.54),(1.17,1.78,.51),'d9a04e',3.5)
    for side in (-1,1):g.ell((side*1.39,-4.35,8.26),(.31,.35,.33),'403c30')
    g.bake(.058)
def bridge():
    section('092 • Five arched logs and end grain')
    length=3.75
    for j in range(5):
        x=(j-2)*.255;r=.147
        rings=[]
        for k in range(11):
            t=k/10;y=(t-.5)*length;z=.203+.27*sin(pi*t)
            rings.append([(x+r*cos(-i*TAU/8),y,z+r*sin(-i*TAU/8)) for i in range(8)])
        loft(rings,lambda a,b:['76563d','916d4a','805f43','9c7854','876544'][j],.024)
        for s in (-1,1):
            y=s*(length/2+.002);face([(x+r*.91*cos(i*TAU/8),y,.203+r*.91*sin(i*TAU/8)) for i in range(8)],'cb9e6b')
    for y in (-1.66,1.66):
        for x in (-.49,.50):stone(x,y,-.012,.24,.34,.18,'847e68')
    rail=[]
    for y in (-1.71,-.64,.65,1.70):
        z=.225+.27*cos(y*pi/length)
        a=(-.58,y,z);b=(-.60+R(-.035,.02),y+.03,z+.58);timber(a,b,.078,.086,[.78],'786046');rail.append((b[0],b[1],b[2]-.095))
    pathbeam(rail,.087,.094,'866745')
    section('092 • Bank approaches and moss')
    for side in (-1,1):
        # A two-course stone and earth approach meets the log ends.
        for j,(y,w,h) in enumerate([(2.14,.85,.105),(1.95,.78,.21)]):
            pts=rect(w*2,.40,.11);rings=[[(x,side*y+v,z) for x,v in pts] for z in (.0,h)]
            loft(rings,'ac976c' if j==0 else 'a59474',.045)
        for x in (-.63,.65):
            stone(x,side*1.78,.02,.205,.255,.175,'8a8e72')
            box(x,side*1.84,.208,.166,.145,.027,'989e58',.023)
def basket(x,y,z,r,h):
    rings=[ring(x,y,z+h*v,r*u,10,.91,.14) for v,u in [(0,.70),(.16,.79),(.65,1),(.88,1.01),(.94,1.07),(1,1.07),(1,.83),(.55,.74),(.31,.53)]]
    loft(rings,lambda j,i:('8b613a' if j>=6 else ['b98b4f','c59552','ab7c41','d1a665','c39752','ddb77a'][j]),.045)
def landing():
    section('095 • Dock staging, ramp and mooring posts')
    for x in (-1.01,.0,1.07):
        for y in (-.49,.43):box(x,y,.20,.127,.157,.46,'81583c')
    for y in (-.5,.44):beam((-1.12,y,.32),(1.19,y,.32),.145,.16,'895a40')
    for i in range(7):box(.025,-.52+i*.152,.438,2.34,.146,.097,choice(['a37e61','a57857','946e56','ab896c']))
    for x in (-.98,.29):
        timber((x,.40,.18),(x,.40,1.20),.11,.13,[.68],'865435');art.fork(x,.40,1.17,.12)
    for x in (-.52,.37):beam((x,-.52,.45),(x,-1.43,.055),.081,.095,'8b6045')
    for i in range(6):
        t=(i+.5)/6;box(-.07,-.50-t*.95,.456-t*.38,.92,.161,.085,choice(['a38066','af8b6c','9e7557']))
    basket(.70,-.06,.488,.18,.20);basket(1.00,.01,.488,.115,.14)
def canoe():
    section('096 • Hollow log boat, seats and cargo')
    profiles=[(-1.62,.04,.43),(-1.31,.23,.32),(-.82,.38,.26),(0,.425,.255),(.79,.39,.26),(1.32,.23,.33),(1.61,.05,.42)]
    rows=[]
    for y,w,h in profiles:
        rows.append([(x*w,y,z) for x,z in [(-.40,.025),(-.81,.10),(-1,h),(-.78,h+.015),(-.65,.15),(0,.11),(.65,.15),(.78,h+.015),(1,h),(.81,.10),(.40,.025)]])
    for a,b in zip(rows,rows[1:]):
        for i in range(11):
            k=(i+1)%11;face([a[k],b[k],b[i],a[i]],['70503b','825b40','cba373','b18861','b98e62','bb9369','b58b61','c59c6e','805b40','71503a','73523c'][i])
    face(rows[0],'8d6549');face(rows[-1][::-1],'906b4d')
    for y in (-.98,.98):box(0,y,.233,.52,.135,.065,'b89269',.017)
    for y in (-.40,.33):basket(0,y,.113,.222,.229)
    pathbeam([(.29,-.81,.29),(.35,.57,.29),(.378,.86,.31)],.040,.05,'92663e')
    sheet([(.29,.49,.30),(.46,.52,.30),(.49,.91,.31),(.40,1.01,.32),(.31,.89,.31)],'ad794a')
def reeds():
    section('015 • Six reed fans with seed spikes')
    for x,y,r in [(-.23,-.12,.24),(0,.13,.34),(.29,.03,.23)]:
        for i in range(4):
            a=i*TAU/4+.23;beam((x,y,.13),(x+r*cos(a),y+r*sin(a),.004),.044,.055,'92764d')
        rosette(x,y,.07,r*1.26,r*1.65,['89945b','a5ad76','7b8956'],6)
    for x,y,h,dx in [(-.16,.03,.91,-.13),(.07,.11,1.06,.08),(.23,.02,.79,.15)]:
        beam((x,y,.04),(x+dx,y,h),.037,.037,'8f8552')
        for i in range(4):
            t=i/4;box(x+dx+t*.049,y,h-.15+t*.23,.112-.043*t,.10-.04*t,.082,'d9c18c',.014)
def bark(path,color,n=8):
    # Tapered continuous sections follow each bend.
    q=[]
    for i,(x,y,z,r) in enumerate(path):
        p=Vector((x,y,z));lo=Vector(path[max(0,i-1)][:3]);hi=Vector(path[min(len(path)-1,i+1)][:3]);axis=(hi-lo).normalized()
        a=axis.cross(Vector((0,1,0))).normalized()
        if a.length<.1:a=axis.cross(Vector((1,0,0))).normalized()
        b=axis.cross(a)
        q.append([tuple(p+r*(a*cos(j*TAU/n+.19)+b*sin(j*TAU/n+.19))) for j in range(n)])
    loft(q,color,.055)
def rootfan(rad,col):
    for j in range(7):
        a=TAU*j/7+.19;d=Vector((cos(a),sin(a),0))
        bark([(d.x*rad*.90,d.y*rad*.90,.015,rad*.052),(d.x*rad*.51,d.y*rad*.51,.093,rad*.122),(d.x*rad*.12,d.y*rad*.12,.35,rad*.23)],col,6)
def crown(clouds,step,colors):
    g=Sculpture()
    # Large continuous colour zones follow crown height and aspect, not individual voxels.
    for cx,cy,cz,rx,ry,rz in clouds:
        center=Vector((cx,cy,cz))/step;rs=Vector((rx,ry,rz))/step
        def color(x,y,z):
            rise=(z-center.z)/rs.z
            patch=.28*noise.noise_vector(Vector((x*.19,y*.19,.13*z)))[1]-.09*(y-center.y)/rs.y
            f=rise+patch
            return colors[3 if f>.68 else 2 if f>.13 else 1 if f>-.50 else 0]
        g.ell(center,rs,color,2.34)
    g.bake(step)
def oak():
    section('164 • Flared trunk and bent boughs')
    brown='6e5137';rootfan(1.48,brown)
    bark([(0,0,.02,.47),(-.06,-.02,.49,.40),(.11,-.01,.94,.32),(.01,.10,1.43,.23),(.17,.23,2.21,.135),(.32,.34,2.85,.048)],brown)
    boughs=[(-1.35,-.12,1.71),(1.43,.06,1.84),(-.84,.68,2.13),(.94,.74,2.28),(-1.38,-.45,.99),(1.39,-.32,1.08)]
    for x,y,z in boughs:
        bark([(.05,0,.57 if z<1.2 else .88,.23),(x*.34,y*.33,.81 if z<1.2 else 1.18,.21),(x*.70,y*.73,z-.21,.144),(x,y,z+.12,.063)],brown)
    section('164 • Stepped oak crown')
    crown([(0,.31,2.66,1.10,.92,.66),(-1.22,.01,2.06,.90,.73,.55),(1.28,.10,1.99,.93,.73,.54),(-.77,.55,2.42,.87,.74,.54),(.69,.57,2.46,.88,.71,.52),(-1.53,-.39,1.26,.56,.48,.33),(1.55,-.28,1.30,.56,.50,.34),(-.49,-.40,2.27,.80,.61,.49)],.113,['566437','69783f','85944a','a1a854'])
def willow():
    section('169 • Bent pale trunk and open arch')
    barkcol='aea18a';rootfan(1.02,barkcol)
    bark([(-.18,0,0,.32),(-.29,0,.46,.27),(-.13,0,.92,.24),(.17,.07,1.35,.19),(.43,.10,2.04,.11),(.65,.12,2.43,.063)],barkcol)
    for x,y,z in [(-1.0,.16,1.91),(.99,-.03,1.88),(.17,.58,2.19)]:
        bark([(-.10,0,.82,.16),(.19*x,.17*y,1.35,.145),(.68*x,.65*y,z-.10,.10),(x,y,z+.12,.049)],barkcol)
    section('169 • Hanging leaf curtains')
    hubs=[(-.79,.07,2.06,.71),(.65,.18,2.18,.84),(-.10,.44,2.43,.82),(.07,-.23,2.37,.75)]
    crown([(x,y,z,r,r*.83,r*.55) for x,y,z,r in hubs],.092,['81905f','97a878','afbe88','c3cb98'])
    for j,(cx,cy,cz,r) in enumerate(hubs):
        for i in range(10):
            a=TAU*i/10+j*.31
            if sin(a)<-.55 and abs(cx+r*cos(a))<.30:continue
            d=Vector((cos(a),sin(a),0));lat=Vector((-d.y,d.x,0));start=Vector((cx,cy,cz))
            length=R(.68,1.12);w=R(.20,.30)
            rows=[]
            for t,dr,dz,f in [(0,.21,.21,.65),(.22,.66,.10,1),(.42,.91,-.09,.9),(.62,1.08,-.39,.78),(.84,1.10,-.64,.57),(1,1.08,-length,.21)]:
                m=start+d*(r*dr)+Vector((0,0,dz));rows.append([m-lat*w*f,m+d*(.065*f),m+lat*w*f])
            for k,(aa,bb) in enumerate(zip(rows,rows[1:])):
                c=['b6c48f','b0bf88','a5b67d','97a86f','8a9d65'][k]
                face([aa[0],aa[1],bb[1],bb[0]],c);face([aa[1],aa[2],bb[2],bb[1]],tint(c,.92))
def orchard():
    section('008 • Leaning apple trunk')
    rootfan(.75,'896440')
    bark([(0,0,.02,.21),(.12,-.02,.43,.17),(.29,.04,.87,.15),(.42,.11,1.13,.11),(.85,.08,1.57,.063)],'87613e')
    for x,y,z in [(-.60,-.19,1.1),(-.34,.26,1.61),(.31,.24,1.87)]:
        bark([(.13,0,.56,.12),(x*.43,y*.50,.91,.11),(x,y,z,.058)],'946c44')
    section('008 • Three fruit-bearing crowns')
    clouds=[(-.56,-.13,1.24,.62,.52,.42),(-.09,.22,1.79,.69,.55,.47),(.81,.085,1.55,.63,.54,.41)]
    crown(clouds,.075,['697843','81904c','9aaa5d','b3bb70'])
    for x,y,z in [(-.76,-.56,1.02),(-.52,-.59,1.05),(-.19,-.31,1.57),(.065,-.32,1.58),(.67,-.40,1.33),(.97,-.42,1.32),(.91,.54,1.41)]:
        loft([ring(x,y,z+h,r,8,.94,.18) for h,r in [(-.11,.088),(-.047,.137),(.042,.139),(.099,.093)]],'b75c43',.035)
        beam((x,y,z+.07),(x+.013,y,z+.11),.026,.023,'765436',0)
ELEMENTS={143:tent,144:earthhome,19:kiln,20:loom,18:reedstore,12:fire,9:drying,3:vegetables,61:millet,35:fence,43:sheep,45:chicken,92:bridge,95:landing,96:canoe,15:reeds,82:duck,164:oak,169:willow,8:orchard}
def export_elements(ids):
    for num in ids:
        bpy.ops.wm.read_factory_settings(use_empty=True);art.parts.clear();random.seed(1137+num)
        ELEMENTS[num]();objects=art.prep_mesh()
        for ob in objects:ob.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        # Editable sections are kept in the native file. The runtime file carries a single primitive.
        s=bpy.context.scene
        coords=[v.co for ob in objects for v in ob.data.vertices]
        low,high=[Vector([fn(p[i] for p in coords) for i in range(3)]) for fn in (min,max)]
        for screen in bpy.data.screens:
            for area in screen.areas:
                if area.type=='VIEW_3D':
                    sp=area.spaces.active;sp.shading.color_type='VERTEX';sp.overlay.show_overlays=False
                    sp.region_3d.view_rotation=Vector((3.6,8,-3.75)).to_track_quat('-Z','Y');sp.region_3d.view_location=(low+high)*.5;sp.region_3d.view_distance=(high-low).length*1.20
        bpy.context.preferences.filepaths.save_version=0
        dest=ROOT/'models'/f'{num:03d}-{ELEMENTS[num].__name__}'
        bpy.ops.wm.save_as_mainfile(filepath=str(dest.with_suffix('.blend')),compress=True)
        if len(objects)>1:bpy.ops.object.join()
        bpy.context.view_layer.objects.active.name=dest.stem
        bpy.ops.export_scene.gltf(filepath=str(dest.with_suffix('.glb')),export_format='GLB',use_selection=True,export_texcoords=False,export_yup=True)
        print('EXPORTED',num,flush=True)
if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    export_elements([int(a) for a in args] or list(ELEMENTS))
