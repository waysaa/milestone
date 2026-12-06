"""Civic monuments and vernacular buildings for the occupied river wards, in metres."""
from street_architecture import cap, lean_roof, balcony, COPPER, THATCH, WHITE
from furnishings import *
from quay_market import crate

def stone_band(w,z,r,h,col=STONE[2],n=8):
    loft(w,[(0,0,z,r,r),(0,0,z+h,r,r)],col,n,smooth=False,phase=math.pi/n)

def guild_clock(w,root):
    # Four buttresses carry a masonry shaft, with an open bell stage and a copper lantern.
    for z,r,h in [(0,2.66,.23),(.23,2.48,.23),(.46,2.27,.22)]:stone_band(w,z,r,h)
    box(w,0,0,4.34,3.80,3.56,7.52,'c8ae89')
    for side in (-1,1):
        for end in (-1,1):
            for z,dx,dy,h in [(1.2,.67,.75,2.4),(3.1,.55,.63,1.7),(4.7,.41,.54,1.5)]:
                box(w,side*1.79,end*1.63,z,dx,dy,h,STONE[1])
    masonry(w,0,-1.79,.68,3.8,5.7,17)
    for k in range(4):
        with placed(w,angle=k*math.pi/2):
            if k%2==0:
                box(w,0,-1.82,1.31,1.24,.12,2.25,DARK)
                arch(w,0,-1.88,.56,.65,1.10,.66,2.65,.16,.13)
            for u in (-.56,.56):window(w,u,-1.85,4.57,.40,1.18)
            # A dark face, gilt chapter ring, twelve cast hour batons and two hands.
            y=-1.98
            rod(w,(0,y+.13,6.78),(0,y,6.78),1.04,'4f6165',n=32)
            ring_y(w,0,y-.025,6.78,1.04,.926,.064,GOLD,40)
            for j in range(12):
                a=j*TAU/12
                rod(w,(.77*math.sin(a),y-.075,6.78+.77*math.cos(a)),(.9*math.sin(a),y-.075,6.78+.9*math.cos(a)),.031,'e6cf89',n=5)
        angle=k*math.pi/2
        for hand,length,offset in [('hour',.56,2.085),('minute',.81,2.12)]:
            arm=Workshop(w.material);x=offset*math.sin(angle);y=-offset*math.cos(angle)
            rod(arm,(x,y,6.78),(x,y,6.78+length),.043,'edd79a',.015,6)
            piece=arm.build(hand+' hand '+str(k),(x,y,6.78));piece.parent=root
            piece['wardMotion']=hand;piece['face']=k
    for z,dx in [(5.39,4.06),(8.05,4.36),(8.28,4.60)]:box(w,0,0,z,dx,dx-.16,.16,STONE[2])
    for x in (-1.44,1.44):
        for y in (-1.39,1.39):
            box(w,x,y,9.63,.31,.32,2.7,OAK[0])
            for side in (-1,1):rod(w,(x,y,10.16),(x+side*.55,y,10.95),.09,OAK[1],n=4)
    bell=[(0,0,8.88,.77,.77),(0,0,9.09,.69,.69),(0,0,9.32,.48,.48),(0,0,9.91,.36,.36),(0,0,10.02,.15,.15)]
    w.build('Clock tower masonry').parent=root
    loft(w,bell,'997b49',24);oval(w,(0,0,8.87),(.15,.15,.22),GOLD,12)
    w.build('Bronze hour bell',(0,0,10.03)).parent=root
    rod(w,(-1.46,0,10.09),(1.46,0,10.09),.14,OAK[0])
    cap(w,0,0,10.84,2.36,[(1,0),(.99,.15),(.63,1.02),(.42,1.83)],SLATE,8)
    stone_band(w,12.65,1.00,.24,'73978d')
    for j in range(8):
        a=j*TAU/8;rod(w,(.77*math.cos(a),.77*math.sin(a),12.84),(.77*math.cos(a),.77*math.sin(a),13.78),.085,OAK[0])
    cap(w,0,0,13.73,1.21,[(1,0),(.83,.24),(.70,.81),(.39,1.18),(.11,1.57),(.05,1.85)],COPPER,12)
    rod(w,(0,0,15.44),(0,0,16.26),.047,GOLD);oval(w,(0,0,15.78),(.17,.17,.19),GOLD,12)
    w.mesh([(0,0,16.21),(.89,0,16.05),(0,0,15.90)],[(0,1,2),(2,1,0)],'b46a4e')
    w.build('Belfry, clock faces and lantern').parent=root

def harbour_crane(w,root):
    # The outboard jib projects beyond the piles, clear of the footway.
    plank_floor(w,0,0,.43,5.5,4.6)
    for x in (-2.4,0,2.4):
        for y in (-2,1.95):rod(w,(x,y,-.7),(x,y,.53),.20,OAK[0])
    for x in (-1.67,1.67):
        for y in (-1.06,1.42):
            rod(w,(x,y,.49),(x*.74,y*.72,5.52),.20,OAK[0],n=4)
            rod(w,(x,y,.55),(-x*.74,y*.72,4.78),.12,OAK[1],n=4)
        rod(w,(x*.74,1.1,3.42),(x*.68,-4.6,7.35),.16,OAK[1],n=4)
        rod(w,(x*.74,1.08,5.58),(x*.68,-4.60,7.35),.15,OAK[0],n=4)
    rod(w,(-1.27,-4.60,7.33),(1.27,-4.60,7.33),.15,OAK[1])
    for y in (-3.7,-2.5,-1.7):rod(w,(-1.17,y,6.04-.29*y),(1.17,y,6.04-.29*y),.083,OAK[2],n=4)
    roof(w,0,.2,5.31,4.48,3.85,1.77,SLATE)
    barrel(w,1.78,1.44,.50,.34,.90)
    w.build('Harbour treadmill frame and quay deck').parent=root
    for y in (.26,1.12):
        ring_y(w,0,y,2.69,1.85,1.64,.18,OAK[0],36)
        for j in range(8):
            a=j*TAU/8;rod(w,(0,y,2.69),(1.72*math.cos(a),y,2.69+1.72*math.sin(a)),.085,OAK[1],n=4)
    for j in range(28):
        a=TAU*j/28;x=1.74*math.cos(a);z=2.69+1.74*math.sin(a)
        rod(w,(x,.20,z),(x,1.20,z),.10,OAK[2],n=4)
    ob=w.build('Treadwheel',(0,.67,2.69));ob.parent=root;ob['wardMotion']='craneWheel'
    crate(w,0,-4.60,.87,1.36,1.1,.93)
    for a in (-.63,.63):
        for b in (-.48,.48):rod(w,(a,-4.6+b,1.76),(0,-4.60,2.49),.031,FLAX)
    ob=w.build('Sling and crate',(0,-4.60,2.49));ob.parent=root;ob['wardMotion']='hoist'
    rod(w,(0,-4.60,7.30),(0,-4.60,2.49),.043,'9e835d')
    ob=w.build('Running fall',(0,-4.60,7.30));ob.parent=root;ob['wardMotion']='fall'

def gristmill(w,root):
    stone_band(w,0,2.25,.35)
    loft(w,[(0,0,.32,2.02,2.02),(0,0,4.35,1.67,1.67),(0,0,6.91,1.37,1.37)],'dacba6',16,smooth=False)
    for j in range(12):
        a=j*TAU/12
        rod(w,(2.04*math.cos(a),2.04*math.sin(a),.38),(1.37*math.cos(a),1.37*math.sin(a),6.85),.045,STONE[1])
    for z,r in [(2.36,1.94),(4.93,1.64),(6.77,1.52)]:stone_band(w,z,r,.15,OAK[1],16)
    for z,r in [(1.14,2.01),(3.67,1.78),(5.64,1.54)]:window(w,0,-r,z,.65,1.05)
    cap(w,0,0,6.87,1.89,[(1,0),(.95,.38),(.76,.92),(.40,1.40),(.066,1.64)],THATCH,16)
    for j in range(8):
        a=j*TAU/8
        rod(w,(1.65*math.cos(a),1.65*math.sin(a),2.10),(2.45*math.cos(a),2.45*math.sin(a),3.29),.095,OAK[0])
    stone_band(w,3.30,2.50,.14,OAK[2],12)
    sack(w,2.14,-1.15,.025,(.34,.27,.64))
    w.build('Limewashed mill and gallery').parent=root
    # Linen is laced onto alternate lattice panels, leaving the spar ends exposed.
    cy=-2.19;cz=6.60
    for j in range(4):
        a=TAU*j/4+.50
        def p(u,v,y=cy):return (u*math.cos(a)-v*math.sin(a),y,cz+u*math.sin(a)+v*math.cos(a))
        rod(w,p(.05,0),p(5.1,0),.11,OAK[0],.068,8)
        rod(w,p(1.32,.86),p(5.05,.86),.048,OAK[2])
        for k in range(10):
            u=1.39+k*.39;rod(w,p(u,-.09),p(u,.96),.027,OAK[1])
            if k<8:w.mesh([p(u,.12,cy-.055),p(u+.36,.12,cy-.055),p(u+.36,.84,cy-.075),p(u,.84,cy-.075)],[(0,1,2,3),(3,2,1,0)],['e4d2a7','d8bf92'][k%2])
    rod(w,(0,cy-.21,cz),(0,-1.31,cz),.24,OAK[0],n=16)
    ob=w.build('Four linen sweeps',(0,cy,cz));ob.parent=root;ob['wardMotion']='mill'

def kiln_court(w,root):
    for x,y,r,h in [(-1.5,.35,1.75,5.53),(1.72,1.0,1.20,4.12)]:
        profile=[(0,.90),(.10,1),(.35,.93),(.50,.69),(.72,.38),(.94,.30),(1,.35)]
        loft(w,[(x,y,h*t,r*s,r*s) for t,s in profile],'ad7357',22,smooth=False)
        for i in range(1,15):
            f=i/15;lo,hi=next((a,b) for a,b in zip(profile,profile[1:]) if a[0]<=f<=b[0])
            rad=r*(lo[1]+(hi[1]-lo[1])*(f-lo[0])/(hi[0]-lo[0]))
            loft(w,[(x,y,h*f,rad+.035,rad+.035),(x,y,h*f+.058,rad+.021,rad+.021)],BRICK[i%4],22)
        stone_band_color='463f39'
        loft(w,[(x,y,h+.004,r*.27,r*.27),(x,y,h+.02,r*.27,r*.27)],stone_band_color,22)
        box(w,x,y-r*.94,.62,1.08,.20,1.11,DARK)
        arch(w,x,y-r,.05,.47,.38,.45,1.13,.25,.12)
        for j in range(4):oval(w,(x-.28+j*.18,y-r-.13,.19),(.11,.09,.072),'d89453',8)
    for x in (-3.36,2.99):rod(w,(x,-2.85,.04),(x,-2.85,2.65),.105,OAK[0])
    lean_roof(w,-.17,-2.13,2.68,7.0,2.0,.66,RED)
    table(w,.4,-2.28,3.40,.77,.87)
    for j in range(9):pot(w,-1.01+j*.36,-2.26,.94,.135,.25+(j%3)*.048,['a96751','71867b','b8865e'][j%3])
    w.build('Bottle kilns and drying shelves').parent=root

def homes(w,root):
    # Shared lane, different construction histories: a stone stair house, jettied
    # dyer's widow's house and a low thatched cottage with a kitchen lean-to.
    x=-4.38
    box(w,x,0,2.46,3.72,3.45,4.92,STONE[1]);masonry(w,x,-1.74,0,3.72,4.92,14)
    roof(w,x,0,4.88,4.08,3.92,2.0,SLATE)
    for s in (-1,1):
        for j in range(4):
            h=5.0+(3-j)*.43;box(w,x+s*(.21+j*.46),-1.76,(h+4.78)/2,.49,.30,h-4.78,STONE[1]);box(w,x+s*(.21+j*.46),-1.76,h+.02,.54,.37,.11,WHITE)
    window(w,x,-1.77,3.53,.95,1.2,shutters=True)
    for i in range(6):box(w,x-.83+i*.26,-2.14,.10+i*.085,.29,.83,.20+i*.17,STONE[0])
    box(w,x+.76,-1.76,1.62,.84,.10,1.62,OAK[1])
    x=-.02
    box(w,x,0,1.56,4.33,3.16,3.12,'ae8261')
    box(w,x,-.27,3.88,4.67,3.70,1.8,'e3d2ae')
    extrude(w,[(x-2.3,4.70),(x+2.3,4.70),(x,7.05)],-2.10,1.52,'e1c69e')
    roof(w,x,-.22,4.69,5.10,4.29,2.55,RED)
    for u in (-2.18,-1.1,0,1.1,2.18):
        box(w,x+u,-2.16,3.92,.11,.13,1.74,OAK[0])
        rod(w,(x+u,-1.51,2.52),(x+u,-2.13,3.05),.094,OAK[1],n=4)
    for u in (-2.17,1.09):rod(w,(x+u,-2.17,3.10),(x+u+.98,-2.17,4.71),.08,OAK[0],n=4)
    for z in (3.09,4.71):box(w,x,-2.17,z,4.69,.17,.16,OAK[1])
    box(w,x,-2.17,5.67,.13,.12,1.91,OAK[0]);window(w,x,-2.19,5.28,.71,.70)
    for u in (-.57,.58):window(w,x+u,-2.18,3.94,.72,.96)
    box(w,-.92,-1.61,1.07,.98,.12,2.13,OAK[0]);window(w,.88,-1.61,1.39,1.04,.79,shutters=True)
    x=4.42
    box(w,x,.25,1.21,3.98,3.55,2.42,'ddbb85');roof(w,x,.25,2.36,4.12,4.79,1.62,THATCH,False)
    for u in (-1.85,.25,1.85):box(w,x+u,-1.57,1.2,.12,.17,2.37,OAK[1])
    box(w,x-.82,-1.56,.93,.79,.11,1.86,'77614a');window(w,x+.99,-1.56,1.42,.69,.67,shutters=True)
    box(w,x+.86,1.10,3.51,.56,.66,2.60,BRICK[0]);box(w,x+.86,1.1,4.84,.68,.77,.15,BRICK[1])
    for u,y in [(-2.65,-1.95),(1.91,-1.87),(5.90,-1.83)]:pot(w,u,y,.04,.22,.37);basket(w,u+.40,y,.04,.19,.26)
    w.build('Stepped stair house, jettied gable and straw cottage',resolve_overlaps=True).parent=root

def garden_lodge(w,root):
    stone_band(w,0,2.41,.14);stone_band(w,.14,2.24,.14)
    for j in range(8):
        a=(j+.5)*TAU/8;x=1.80*math.cos(a);y=1.80*math.sin(a)
        rod(w,(x,y,.28),(x,y,2.96),.103,OAK[1],n=8)
        for side in (-1,1):
            rod(w,(x,y,2.22),(x-side*.48*math.sin(a),y+side*.48*math.cos(a),2.93),.063,OAK[2],n=6)
    cap(w,0,0,2.88,2.36,[(1,0),(.91,.22),(.62,.63),(.17,1.62),(.06,1.78)],PINE,8)
    oval(w,(0,0,4.80),(.11,.11,.17),GOLD,10)
    w.build('Octagonal garden music lodge').parent=root

def cloth_loggia(w,root):
    from trades import hip_roof
    for y in (-1.35,1.35):
        for j in range(4):
            x=(j-1.5)*2.0
            arch(w,x,y,.26,.83,1.49,.85,2.95,.36,.14)
        for j in range(5):
            x=(j-2)*2.0
            box(w,x,y,.24,.51,.53,.40,STONE[1])
            box(w,x,y,1.05,.34,.35,1.47,'ae9180')
            box(w,x,y,1.80,.48,.46,.19,WHITE)
        box(w,0,y,3.01,8.57,.43,.23,STONE[1])
        for j in range(15):
            box(w,(j-7)*.55,y,3.25,.32,.41,.27,'bc8263')
    for j in range(3):box(w,0,0,.07+j*.075,8.83-j*.16,3.89-j*.19,.14,STONE[2])
    hip_roof(w,0,0,3.39,8.95,3.92,1.42,['758771','8a9479','808c74','718573'])
    for x,col in [(-3,'99635a'),(-1,'608584'),(1,'b59a63'),(3,'936953')]:
        cloth(w,x-.34,-1.61,2.95,.68,.59,col)
        table(w,x,.23,1.48,.76,.91)
        for j in range(3):rod(w,(x-.46,.01+j*.18,1.04),(x+.43,.01+j*.18,1.04),.093,[col,'cbb88d',col][j],n=12)
    w.build('Four bay cloth exchange loggia',resolve_overlaps=True).parent=root

# Place records are also the source for the catalogue and thumbnail studio.
from abbey import abbey_church,rose_walk

BUILDINGS=[
 (111,'河商公议钟楼',guild_clock,(-13.58,-23.65),0,'桥南钟楼广场','四面钟盘、通透钟室与铜顶灯亭，高 16.3 米。'),
 (112,'外港踏轮起重机',harbour_crane,(55.1,-2.74),0,'下游装卸港','木制踏轮带动吊索，悬箱在外挑吊臂下升降。'),
 (113,'西田风磨',gristmill,(-43.4,-23.4),-.13,'西岸麦田','布帆在白灰磨塔前转动，收割小径通向磨坊脚下。'),
 (114,'陶工双窑棚',kiln_court,(52.7,25.2),-.10,'东城工坊院','两座砖砌瓶窑共用一处敞棚，凉坯架朝向院落。'),
 (115,'石阶与悬楼排屋',homes,(34.2,-24.0),.095,'南岸居民街','石阶屋、悬挑木屋和草顶矮屋共用一条生活巷。'),
 (116,'菩提园乐亭',garden_lodge,(20.1,-31.7),0,'南岸公园','八角木亭四周敞开，园径绕过花圃接入果园。'),
 (117,'四拱验布廊',cloth_loggia,(-18.79,-27.70),1.52,'广场西缘','浅绿四坡顶覆盖双排石拱，布商在半敞的验布桌前接待来客。'),
 (201,'圣桥修院教堂',abbey_church,(-14.8,57.4),-.28,'北坡修院','双塔夹着玫瑰窗，侧廊的飞扶壁一直延伸到耳堂，交叉处立铜尖塔。'),
 (202,'菩提园蔷薇花廊',rose_walk,(10.45,-34.1),-.36,'南岸公园','低石花床间是一条可步行穿过的橡木花廊，园门通往泉池与乐亭。')]
