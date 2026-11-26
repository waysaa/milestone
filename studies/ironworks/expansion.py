"""Later housing streets and the pipe foundry at East Works, in survey metres."""
from math import cos, sin, tau
from architecture import hip, cornice, sign
from collection import add, RECORDS
from inhabitants import citizen
from machinery import fly
from meshkit import Mesh
from outer_wards import NORTH, SOUTHBANK, MILL, expand
from works import arch, gable, hall, railing

TERRACE = '中央钢铁厂'


def sash(m, x, y, z, w=1.18, h=1.55):
    side = -1 if y < 0 else 1
    m.box(x,y,z,w+.19,.13,h+.19,'buff')
    m.box(x,y+side*.09,z+.10,w,.07,h,'glass')
    m.box(x,y+side*.14,z+.10,.075,.05,h,'wood')
    m.box(x,y+side*.14,z+h*.55,w,.06,.09,'linen')
    m.box(x,y+side*.11,z-.07,w+.4,.38,.14,'stone')


def door(m,x,y,z=0):
    m.box(x,y,z+.14,.97,.20,2.04,'bottle')
    m.box(x,y-.23,z,1.42,.71,.19,'stone')
    m.box(x,y-.12,z+1.52,.67,.06,.46,'glass')


def weavers(m):
    # Long attic lights supplied daylight to the hand looms above the dwellings.
    m.box(0,0,0,12.6,5.6,.36,'stone')
    m.box(0,0,.36,12.4,5.4,5.52,'kiln')
    for x in (-4.2,0,4.2):
        door(m,x+.85,-2.74,.14)
        sash(m,x-1,-2.76,.75)
        for y in (-2.76,2.76):
            sash(m,x,y,3.55,3.35,1.65)
            for dx in (-.86,.86):m.box(x+dx,y+(.15 if y>0 else -.15),3.65,.08,.08,1.63,'wood')
        sash(m,x,2.76,.74)
    for z in (.84,3.53):arch(m,6.22,.23,z,1.16,1.63,True)
    m.box(-6.25,.20,2.84,.18,5.55,.17,'buff')
    gable(m,0,0,5.89,12.95,6,2.21,'slate')
    for x in (-5.6,4.9):m.box(x,.45,6.48,.85,.83,2.47,'brick')


def garden_villa(m):
    m.box(-.7,0,0,6.4,6.6,4.12,'cream')
    hip(m,-.7,0,4.12,7.07,7.25,2.4,'oxide',.29)
    m.box(2.31,-1.38,0,3.42,4.96,5.60,'buff')
    # Steep cross gable faces the garden, with exposed bargeboards.
    p=[(.32,-4.21,5.61),(4.28,-4.21,5.61),(2.3,-4.21,7.82)]
    q=[(x,1.39,z) for x,y,z in p]
    m.solid(p+q,[(0,1,2),(3,5,4),(0,2,5,3),(2,1,4,5)],'oxide')
    for i in (0,1):m.beam(p[i],p[2],.17,'linen')
    for y in (-3.87,1.14):sash(m,2.3,y,.65,1.83)
    sash(m,2.3,-3.87,3.60)
    sash(m,-2.4,-3.35,.78);sash(m,-1.7,3.35,1.31,2)
    arch(m,4.04,-1.56,1.18,1.24,1.52,True)
    sash(m,-2.1,3.36,3.05,.82,.71)
    door(m,-.47,-3.35)
    m.box(-1.27,-4.18,2.68,4.38,2.28,.23,'bottle')
    for x in (-3.25,.70):m.box(x,-5.12,.15,.16,.16,2.54,'wood')
    m.box(-2.3,.68,4.87,.79,.9,2.51,'kiln')


def gallery_block(m):
    # Four storeys, rounded stair tower and landings under a flat parapet.
    m.box(0,0,0,12.2,6.6,.47,'stone');m.box(0,0,.47,12,6.4,10.60,'brick')
    cornice(m,0,0,11.05,12,6.4)
    m.box(0,0,11.50,12.25,6.68,.21,'zinc')
    for k in range(4):
        z=.78+k*2.57
        for x in (-4.43,-1.65,1.45,4.35):
            sash(m,x,3.27,z,1.33)
            if k==0 and x==-1.65:door(m,x,-3.28)
            else:sash(m,x,-3.28,z)
        if k:
            m.box(-2.46,-3.97,z-.38,6.46,1.60,.17,'stone')
            railing(m,(-5.61,-4.71,z-.21),(.72,-4.71,z-.21),.79,1.18)
    m.lathe(4.35,-2.83,[(.1,1.59),(11.66,1.59)],'kiln',12)
    for z in (3.05,5.62,8.19,11.6):
        m.lathe(4.35,-2.83,[(z,1.65),(z+.14,1.65)],'buff',12)
        if z<10:arch(m,6.04,.36,z+.44,1.36,1.48,True)
    m.lathe(4.35,-2.83,[(11.72,1.62),(11.89,1.72),(12.16,1.67),(13.28,.20)],'copper',12)
    for z in (1.12,3.72,6.29,8.86):sash(m,4.35,-4.38,z,.69,1.33)


def bungalow(m):
    m.box(0,0,0,7.1,5.3,.45,'brick');m.box(0,0,.44,6.9,5.1,2.78,'wood')
    gable(m,0,0,3.22,7.74,6.18,1.48,'bottle')
    for x in (-2.34,2.34):
        for y in (-2.61,2.61):sash(m,x,y,1.04,1.35,1.18)
    arch(m,3.47,0,.83,1.75,1.32,True)
    door(m,0,-2.61,.20)
    m.box(0,-3.35,.10,6.73,1.59,.20,'wood')
    m.beam((-3.52,-3.48,2.76),(3.52,-3.48,2.76),2.23,'zinc',.15)
    for x in (-3.11,.82,3.11):m.box(x,-4.15,.28,.14,.14,2.43,'cream')
    for left,right in [(-3.1,-.72),(.82,3.10)]:railing(m,(left,-4.13,.29),(right,-4.13,.29),.71,.65)
    m.box(1.82,.74,3.67,.75,.72,1.84,'kiln')


def pattern_shop(m):
    hall(m,0,0,19,9,5.42,True)
    sign(m,'PATTERN SHOP',0,-4.81,4.39,7.51,.84)
    m.box(-3,5.36,.12,11,1.68,.55,'brick')
    for x in (-6.8,-3.3,.2):
        m.box(x,4.54,.6,2.43,.16,3.04,'wood')
        m.beam((x-1,4.38,.86),(x+1,4.38,3.34),.13,'iron')


def cupola(m):
    for x in (-1.22,1.22):
        for y in (-1.22,1.22):m.box(x,y,0,.48,.48,2.43,'iron')
    m.lathe(0,0,[(2.24,1.91),(3.02,2.11),(8.25,2.08),(9.13,1.75),(11.38,1.57),(12.51,.77),(15.7,.72)],'oxide')
    for z,r in ((2.64,2.10),(4.26,2.14),(6.98,2.14),(8.19,2.12),(15.61,.85)):
        m.lathe(0,0,[(z,r),(z+.18,r)],'iron')
    m.box(0,-2.06,3.25,1.02,.21,.67,'ember')
    m.beam((0,-2.04,3.26),(0,-3.92,2.60),.68,'iron',.17)
    m.box(0,2.35,7,6.08,2.28,.26,'iron')
    railing(m,(-3,3.44,7.26),(3,3.44,7.26))
    for x in (-2.82,2.82):m.box(x,2.98,0,.27,.27,7.02,'iron')
    for i in range(18):m.box(-2.68+i*.28,2.93,7.13-i*.378,.32,.91,.14,'wood')


def crane(m):
    for x in (-4.6,4.6):
        for y in (-2.22,2.22):
            m.box(x,y,0,.99,.9,.29,'stone')
            m.beam((x,y,.28),(x,y*.79,6.67),.31,'oxide')
        m.beam((x,-1.8,6.75),(x,1.8,6.75),.38,'iron')
    for y in (-1.77,1.77):
        for z in (6.47,7.45):m.box(0,y,z,10.4,.22,.23,'teal')
        for i in range(8):
            x=-5+i*1.25
            m.beam((x,y,6.67 if i%2==0 else 7.5),(x+1.25,y,7.5 if i%2==0 else 6.67),.13,'teal')
    m.box(0,0,6.77,2.55,3.75,.42,'iron')
    def sling(q):
        for s in (-1,1):q.beam((0,0,1.9),(s*1.75,0,.1),.08,'black')
        q.tube((-2.23,0,0),(2.23,0,0),.35,'iron',n=14)
    m.joint('pipeSling',(0,0,.78),sling)
    # Telescoping chain animated from the hoist drum down to the sling.
    m.joint('foundryChain',(0,0,6.78),lambda q:q.beam((0,0,0),(0,0,-4.10),.083,'black'))


def pipe_rack(m):
    for x in (-2,2):
        m.box(x,0,0,.47,3.65,.38,'wood')
        for y in (-1.69,1.69):m.box(x,y,.30,.19,.16,1.72,'iron')
    for y,z in [(-1.15,.86),(0,.86),(1.15,.86),(-.56,1.84),(.56,1.84)]:
        # Hollow ends keep the castings legible from the access lane.
        for j in range(16):
            a,b=j*tau/16,(j+1)*tau/16
            def ring(x,r,t):return (x,y+r*cos(t),z+r*sin(t))
            for x,r,xx,rr,paint in [(-3,.55,3,.55,'iron'),(3,.55,3,.39,'steel'),(3,.39,-3,.39,'black'),(-3,.39,-3,.55,'steel')]:
                m.face([ring(x,r,a),ring(xx,rr,a),ring(xx,rr,b),ring(x,r,b)],paint)


def fettling_bench(m):
    m.box(0,0,0,3.36,1.83,.28,'stone')
    for x in (-1.14,1.14):m.box(x,0,.26,.49,1.18,1.18,'bottle')
    m.tube((-1.68,0,1.45),(1.68,0,1.45),.17,'steel')
    m.joint('flywheel',(.1,-.24,1.44),lambda q:fly(q,.83))
    m.box(.1,-1.02,.93,1.85,.58,.16,'iron')


def front_garden(m,pose,streets,width,entrance,porch,hedge):
    x,y,*rest=pose
    facing=1 if len(rest)>1 and rest[1]==180 else -1
    road=min((r for r in streets if (r-y)*facing>0),key=lambda r:abs(r-y))
    edge=abs(road-y)-3.54
    # Keep gates on the footway and continue a walk from each actual doorway.
    gate=x-entrance*facing
    m.box(x,y+facing*(edge+1)/2,.008,width,edge-1,.033,'grass')
    m.box(gate,y+facing*(edge+porch)/2,.047,1.17,edge-porch+.12,.051,'pave')
    left,right=x-width/2,x+width/2
    for a,b in ((left,gate-.73),(gate+.73,right)):
        if b<=a:continue
        m.box((a+b)/2,y+facing*edge,.038,b-a,.19,.33,'brick')
        if hedge:m.box((a+b)/2,y+facing*(edge-.17),.32,b-a,.48,.39,'scrub')
        else:m.box((a+b)/2,y+facing*edge,.37,b-a,.25,.095,'stone')
    for xx in (gate-.79,gate+.79):
        m.box(xx,y+facing*edge,.035,.29,.32,.63,'kiln')
        m.box(xx,y+facing*edge,.66,.38,.42,.095,'buff')
    for xx in (left+.35,right-.35):
        m.lathe(xx,y+facing*(edge-.85),[(.035,.31),(.35,.48),(.81,.32),(.97,.12)],'leaf',8)


def mould_flasks(m):
    for x in (-1.55,1.55):
        m.box(x,0,0,2.46,3.25,.24,'wood')
        m.box(x,0,.23,2.23,3.05,.60,'earth')
        for y in (-1.57,1.57):m.box(x,y,.24,2.42,.13,.73,'oxide')
        for dx in (-1.17,1.17):m.box(x+dx,0,.24,.13,3.15,.73,'oxide')
        for y in (-.93,0,.93):
            m.lathe(x,y,[(.84,.32),(.88,.4),(.90,.36)],'black',14)
        for dx in (-1.32,1.32):m.box(x+dx,0,.58,.32,.39,.14,'iron')


def build_extension():
    m=Mesh('Garden streets and pipe foundry yard')
    def street(x1,x2,y):
        m.box((x1+x2)/2,y,.01,x2-x1,4.45,.12,'asphalt')
        for side in (-1,1):m.box((x1+x2)/2,y+side*2.91,.02,x2-x1,1.27,.14,'pave')
    street(-106,-36,165);street(-110,-36,187)
    # The west entrance bends behind the existing bookshop on the old street.
    m.box(-110,176,.035,4.15,24,.12,'asphalt')
    m.box(-36,176,.035,4.15,24,.12,'asphalt')
    street(-204,-133,-175);street(-204,-137,-199)
    for x in (-204,-137):m.box(x,-187,.035,4.15,26,.12,'asphalt')
    m.box(227,51,.005,74,25,.089,'ballast')
    m.box(236.7,51,.095,94.2,4.1,.064,'asphalt')
    # Each address faces its street. Small gardens fill the deeper garden plots.
    def homes(key,title,detail,design,garden,north,south,terrace):
        add(key,title,'住宅',NORTH,detail,north+south+terrace,design,
            wards=[NORTH]*len(north)+[SOUTHBANK]*len(south)+[TERRACE]*len(terrace))
        for places,streets in [(north,[165,187]),(south,[-175,-199])]:
            for pose in places:front_garden(m,pose,streets,*garden)
    homes('weaver_lofts','织工阁楼排屋','一楼住家，楼上的连续长窗为织机采光。',weavers,(12.9,.85,2.8,False),
          [(-88,174),(-60,196)],[(-189,-165),(-164,-209,0,180)],[(-25,47.7,2.45)])
    homes('garden_villas','山墙花园住宅','陡峭的横山墙、带顶门廊和独立后院面向住宅街。',garden_villa,(9.6,-.47,3.8,True),
          [(-91,156,0,180),(-64,156,0,180),(-46,174),(-76,196)],
          [(-193,-208,0,180),(-153,-165),(-177,-187,0,180),(-145,-208,0,180)],[(-48,59.25,2.45)])
    homes('stair_flats','圆塔楼梯公寓','四层公寓以铜顶楼梯塔和有栏杆的阳台面向街道。',gallery_block,(12.6,-1.65,3.45,False),
          [(-75,174),(-93,196)],[(-161,-186),(-181,-208,0,180)],[(-3,48.6,2.45)])
    homes('timber_bungalows','木廊平房','坡顶木屋前设通长的凉廊，砖台基抬高起居层。',bungalow,(8.1,0,4.16,True),
          [(-77,156,0,180),(-47,156,0,180),(-60,174),(-45,196)],
          [(-175,-165),(-146,-186),(-192,-186)],[(-30.2,59.1,2.45),(-19.8,59.1,2.45)])
    m.finish()
    for key,title,detail,design,places in [
        ('pattern_shop','铸造木模车间','锯齿天窗为制模台采光，木模由后侧装卸门送往冲天炉。',pattern_shop,[(201,58.2)]),
        ('cupola','铸管冲天炉','料台和踏步通往加料口，炉前流槽将铁水引到浇注场。',cupola,[(220,58),(230,58)]),
        ('pipe_gantry','铸管吊运龙门架','双梁龙门架把吊索下的铸管提升到成品架高度。',crane,[(236,44)]),
        ('pipe_stillage','铸管堆架','木枕和挡柱固定两层已冷却的空心铸管。',pipe_rack,[(247,44),(255,44),(249,58)]),
        ('pipe_moulds','铸造砂箱','在铁箍砂箱中合模浇注，凝固后拆箱取件。',mould_flasks,[(239,56.4),(217,41)]),
        ('fettling_wheel','清砂打磨台','砂轮在铸件离开砂型后修整分型线。',fettling_bench,[(214,45),(218,45)])]:
        add(key,title,'工矿',MILL,detail,places,design)
    for key,ward,places in [
        ('allotment',NORTH,[(-62,143),(-70,144),(-45,183)]),('washing',NORTH,[(-83,181),(-54,203)]),
        ('waiting_bench',NORTH,[(-67,168.1,.16)]),('boulevard_lamp',NORTH,[(x,168.1,.16) for x in (-95,-66,-41)]),
        ('tree',NORTH,[(x,181) for x in (-90,-70,-53)]),('coldframe',SOUTHBANK,[(-198,-216),(-149,-216)]),
        ('washing',SOUTHBANK,[(-182,-157),(-157,-177.9)]),('boulevard_lamp',SOUTHBANK,[(x,-196.2,.16) for x in (-198,-180,-152)]),
        ('tree',SOUTHBANK,[(x,-191.6) for x in (-196,-183,-153)]),('sand',MILL,[(198,44),(204,44)]),
        ('winch',MILL,[(226,43)]),('barrow',MILL,[(208,45)])]:
        expand(key,ward,places)
    for key,title,ward,trade,cloth,hat,tool,route in [
        ('foundry_hand','炉前铸造工',MILL,'moulder','slate','cap','tongs',[(219,53.55,.16),(231,53.55,.16)]),
        ('pattern_maker','制模木工',MILL,'mechanic','ochre','cap','brush',[(194,52.98,.16),(212,52.98,.16)]),
        ('garden_resident','北坡街坊',NORTH,'millhand','cobalt','bonnet','bag',[(-93,162.1,.17),(-43,162.1,.17)]),
        ('south_postier','南岸投递员',SOUTHBANK,'postman','teal','cap','letter',[(-198,-177.9,.17),(-162,-177.9,.17)])]:
        add(key,title,'人物',ward,'沿街步行。',[route[0]],lambda q:citizen(q,trade,cloth,hat,tool),'walk')
        RECORDS[-1]['route']=route
