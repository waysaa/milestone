"""Public space, households, riverside trades and working farmland on both banks."""
from civic import *
from districts import channel,road
from quay_market import line
from riverfront import paving,tree
from herbarium import leaf,flower
from daily import planks,stacks
from artisans import body
from carriers import skiff

def seat(w,x,y,angle=0):
    with placed(w,x,y,angle=angle):
        for u in (-.66,.66):box(w,u,0,.25,.20,.40,.48,STONE[0])
        for v in (-.16,0,.16):box(w,0,v,.53,1.76,.152,.085,OAK[2])

def fountain(w,x,y,r):
    # A walk-up watering basin; the water surface sits inside the raised curb.
    loft(w,[(x,y,.06,r+ .12,r+.12),(x,y,.22,r+.12,r+.12),(x,y,.50,r,r)],STONE[1],12,smooth=False)
    loft(w,[(x,y,.505,r*.89,r*.89),(x,y,.516,r*.89,r*.89)],'719d98',24)
    for j in range(12):
        a=TAU*j/12;b=a+TAU/12
        rod(w,(x+r*.95*math.cos(a),y+r*.95*math.sin(a),.53),(x+r*.95*math.cos(b),y+r*.95*math.sin(b),.53),.078,STONE[2],n=8)
    loft(w,[(x,y,.51,.30,.30),(x,y,1.12,.17,.17),(x,y,1.25,.53,.53),(x,y,1.40,.50,.50),(x,y,1.58,.14,.14)],STONE[2],12)
    for a in (0,TAU/3,2*TAU/3):
        pts=[(x+(.39+.48*t/8)*math.cos(a),y+(.39+.48*t/8)*math.sin(a),1.34-.82*(t/8)**2) for t in range(9)]
        bend(w,pts,.026,'a9cbc0',6)

def cobbled_court(w):
    with placed(w,z=.064):paving(w,-8.6,-25.63,17.3,8.65,['c4b596','cdbea0','c0b097','cfbea4','bcad94'],.83)
    road(w,[(-7.7,-17.1),(-7.3,-20.4),(-7.7,-22.8)],2.5,.088)
    # Inlaid bands and a compass rose mark the open assembly floor.
    cx,cy=-7.55,-25.45
    for j in range(24):
        a=j*TAU/24;b=(j+1)*TAU/24
        def p(r,t):return (cx+r*math.cos(t),cy+r*math.sin(t),.119)
        w.mesh([p(2.15,a),p(2.15,b),p(1.99,b),p(1.99,a)],[(0,1,2,3)],'9d856c')
        if j%3==0:
            w.mesh([p(.18,a-.35),p(1.86 if j%6==0 else 1.16,a),p(.40,a+.40)],[(0,1,2),(2,1,0)],'96775f')
    fountain(w,-2.80,-24.2,1.14)
    for x in (-13.8,-10.5,-4.5):
        seat(w,x,-29.54,math.pi)
    for u in (-15.9,-.92):
        for v in (-28.47,-21.9):
            rod(w,(u,v,.14),(u,v,2.7),.078,OAK[1]);lantern(w,u,v,2.48)
    for x in (-15.50,-14.06,-12.64):
        box(w,x,-27.19,.34,1.4,1.77,.44,STONE[0])
    rod(w,(-16.22,-27.78,1.70),(-12.0,-27.78,1.70),.067,OAK[1])
    for x in (-16.2,-14.1,-12.02):rod(w,(x,-27.78,.53),(x,-27.78,1.70),.059,OAK[1])
    # Public notice desk under the clock, with a wax seal and loose sheets.
    table(w,-13.6,-26.6,1.54,.63,1.03)
    for j in range(3):box(w,-14.04+.36*j,-26.64,1.095,.31,.40,.015,'e8d5ad')
    # North side: give the well and the guild doors their own contiguous paved forecourt.
    with placed(w,z=.012):paving(w,-.92,21.42,18.0,5.70,['bfaf94','c9b89e','c1b099','cbbca3'],.73)

def garden(w):
    # Linked gravel walks enclose the planted beds and open at the orchard gate.
    for order,(pts,width) in enumerate([
        ([(-.30,-27.8),(3.4,-30.4),(8.9,-32.9),(15.5,-33.4),(20,-33.9),(26.2,-32.4),(30,-29.4),(37.4,-28.7),(43.7,-27.2),(47.8,-23.7),(50,-18.4)],1.83),
        ([(11,-33.1),(11.7,-30.5),(15.1,-29.4),(18.8,-29.3),(22.6,-30.4),(23.83,-32.6),(23.3,-35.6),(19.9,-36.8),(15.7,-36.8),(12.8,-35.4),(11,-33.1)],1.12),
        ([(22.9,-29.9),(24,-26.5),(24.5,-22.1),(25.5,-18.3)],1.28)]):
        road(w,pts,width,.022+order*.008,'c6b99a')
    for x,y,dx,dy,col in [(14.4,-31.36,3.45,1.59,'b497a8'),(15,-35.32,3.74,1.30,'c29358'),(20.3,-35.25,2.77,1.38,'b7817c')]:
        box(w,x,y,.22,dx,dy,.29,STONE[0]);box(w,x,y,.37,dx-.13,dy-.13,.075,'8b885d')
        for j in range(48):
            u=x+rng.uniform(-dx*.45,dx*.45);v=y+rng.uniform(-dy*.40,dy*.40);h=rng.uniform(.53,.75)
            leaf(w,u,v,.40,j,.24,.08,h-.37,LEAF);flower(w,u,v,h,.112,col)
    for x,y in [(10.2,-31.1),(12.1,-28.69),(15.7,-28.78),(23.88,-29.0),(24.70,-34.90),(13.2,-37.2),(17.6,-38.0)]:
        tree(w,x,y,3.55+.47*math.sin(x))
    for x,y in [(13.1,-34.42),(16.0,-34.38),(22.52,-33.34)]:seat(w,x,y,math.pi)
    fountain(w,17.52,-31.46,1.02)
    # An open gate faces the fair. Clipped rose hedges frame the garden
    # without closing either end of the lime walk or interrupting the fountain axis.
    for x in (7.55,10.43):
        box(w,x,-32.82,.85,.57,.59,1.67,STONE[1])
        loft(w,[(x,-32.82,1.67,.47,.47),(x,-32.82,1.85,.40,.40),(x,-32.82,2.34,.07,.07)],SLATE[2],8,smooth=False)
    for side in (-1,1):
        for j in range(15):
            x=12.8+j*.80;y=-32.9+side*(4.83-.018*(j-6)**2)
            oval(w,(x,y,.58),(.49,.39,.45),'738451',12)
            if j%2==0:
                for k in range(6):
                    a=k*2.40;flower(w,x+.30*math.cos(a),y+.26*math.sin(a),.92+.09*math.sin(k),.131,'c07678')


def frontages(w):
    from street_architecture import wharf_house, lean_roof
    # Doorsteps and private yards close the gaps along the inhabited side of the lane.
    for x,y,angle,variant in [(25.39,-25.61,.38,1),(45.43,-23.76,.39,2),(-.60,-21.37,-.72,0)]:
        with placed(w,x,y,angle=angle):wharf_house(w,variant)
    for x,y,angle,width in [(31.13,-26.28,.095,2.0),(33.45,-26.40,.095,1.15),
                              (37.74,-26.0,.095,1.35),(25.7,-27.65,.38,1.15),(45.88,-25.35,.39,1.12)]:
        with placed(w,x,y,angle=angle):
            for j in range(5):
                box(w,0,-j*.39,.038,width-.08*math.sin(j),.39,.08,STONE[(j+1)%6])
    for x,y in [(29.7,-22.05),(34.67,-21.61),(39.35,-21.22)]:
        rail(w,x-1.6,y+.52,3.32,.20,.71)
        for j in range(3):
            pot(w,x-.67+j*.49,y+.18,.02,.17,.36,'ab795b')
            for k in range(4):leaf(w,x-.67+j*.49,y+.18,.34,k*1.61,.22,.08,.31,LEAF)
    for u,y in [(29.9,-26.03),(33.5,-26.09),(35.8,-25.97)]:
        box(w,u,y,2.97,.76,.25,.17,OAK[0])
        for j in range(6):leaf(w,u-.30+j*.12,y-.06,3.03,j*2.2,.14,.044,.16,LEAF);flower(w,u-.28+j*.11,y-.08,3.12,.059,'ba7967')
    # A barrel-maker's lean-to and an osier fence give the yard a back wall.
    with placed(w,45.67,-21.34,angle=.20):
        lean_roof(w,0,0,1.98,3.10,1.73,.68,PINE)
        for u in (-1.36,1.36):rod(w,(u,-.72,.04),(u,-.72,1.99),.075,OAK[0])
        for u in (-.88,0,.87):barrel(w,u,.13,.02,.33,.84)
    for x,y in [(-16.4,-30.3),(-2.4,-30.1),(-1.01,-23)]:
        box(w,x,y,.28,1.80,.60,.47,STONE[0])
        for j in range(7):leaf(w,x-.70+j*.22,y,.48,2.1*j,.18,.088,.27,LEAF)
    # The dressed quay follows the shoreline; oak rub rails and iron rings mark berths.
    for i in range(44):
        x=35+i*.53;xx=x+.53;n=channel(x)[0];nn=channel(xx)[0]
        for j in range(3):
            lo=-.51+j*.20;hi=lo+.193
            w.mesh([(x,n-.05,lo),(xx,nn-.05,lo),(xx,nn-.05,hi),(x,n-.05,hi)],[(0,1,2,3)],STONE[(i+2*j)%6])
        w.mesh([(x,n-.12,.09),(xx,nn-.12,.09),(xx,nn+1.37,.09),(x,n+1.37,.09)],[(0,1,2,3)],STONE[(i//2)%6])
        if i%5==0:
            rod(w,(x,n-.17,-.56),(x,n-.17,.38),.105,OAK[0])
            rod(w,(x,n+.43,.08),(x,n+.43,.58),.135,OAK[0],.110,9)
            ring_y(w,x,n-.18,-.14,.138,.096,.045,IRON,14)

def homes_lane(w):
    # Laundry bows under its own weight between the drying posts.
    for x,y in [(27.35,-24.74),(27.1,-28.51),(40.78,-26.9),(44.25,-26.23)]:
        rod(w,(x,y,.02),(x,y,2.65),.074,OAK[1])
    for a,b in [((27.12,-28.51,2.58),(32.62,-26.01,2.98)),((40.78,-26.9,2.60),(44.25,-26.23,2.61))]:
        line(w,a,b,False)
        dx=b[0]-a[0];dy=b[1]-a[1];length=math.hypot(dx,dy)
        with placed(w,a[0],a[1],angle=math.atan2(dy,dx)):
            for j in range(5):
                t=.08+.17*j;cloth(w,length*t,0,a[2]*(1-t)+b[2]*t-.23*math.sin(math.pi*t),.48+.19*(j%2),.61+.16*(j%3),['e6ddbf','aabaaf','cba78f'][j%3])
    for x,y in [(29,-27.27),(34.95,-26.7),(40.3,-26.02)]:seat(w,x,y)
    for x,y in [(27.79,-27.86),(42.23,-26.35)]:
        bowl(w,x,y,.04,.48,.44,OAK[2]);loft(w,[(x,y,.39,.39,.39),(x,y,.402,.39,.39)],'829c91',18)
        basket(w,x+.68,y,.06,.34,.39)
    for x in (41.8,44.55):rail(w,x,-24.34,0,3.0,.83)
    for yy in (-23.75,-22.91,-22.07):
        box(w,43.18,yy,.07,2.38,.52,.10,'87775c')
        for k in range(8):
            u=42.16+k*.29
            for j in range(5):leaf(w,u,yy,.12,j*1.26+k,.19,.093,.28,'839262')

def grain_land(w):
    # Long standing strips taper at the headland; one strip is already cut.
    for j in range(9):
        y=-29.90+j*.73;start=-48.2+.36*j;end=-27.4-.25*j
        box(w,(start+end)/2,y,.067,end-start,.67,.10,'a39165')
        for i in range(round((end-start)/.24)):
            x=start+.15+i*.24
            if (x+43.4)**2+(y+23.4)**2<7.2:continue
            harvested=j in (3,4) and x>-35.2
            for k in range(3):
                u=x+.09*math.sin(i+k*7);v=y+(k-1)*.166
                h=.15 if harvested else .54+.20*math.sin(i*17+j*.91+k)**2
                w.mesh([(u-.043,v,.10),(u+.054,v+.03,.10),(u+.13,v+.04,h)],[(0,1,2),(2,1,0)],['bb9f59','aa9050','c1aa67'][k])
                if not harvested:
                    q=u+.13
                    w.mesh([(q-.061,v,h-.075),(q+.018,v-.028,h+.12),(q+.11,v+.012,h+.19),(q+.063,v+.045,h-.02)],[(0,1,2,3),(3,2,1,0)],['d9bc70','cfb263','d3b774'][k])
    road(w,[(-47.2,-18.0),(-47.2,-21.0),(-49,-26),(-49.3,-30.6),(-41,-31.0),(-32,-30.6),(-26.2,-27.0),(-24.9,-20),(-22,-18.0)],1.20,.036)
    for x,y in [(-31.0,-27.2),(-34.4,-27.12),(-29.1,-27.15)]:
        for j in range(6):
            a=j*TAU/6;rod(w,(x+.41*math.cos(a),y+.41*math.sin(a),.09),(x+.095*math.cos(a),y+.095*math.sin(a),1.08),.13,'c1a45d',.069,7)
        loft(w,[(x,y,.73,.24,.24),(x,y,.79,.23,.23)],OAK[1],12)
    rail(w,-47,-20.0,5.4,0,.76);rail(w,-39.1,-20.0,8.5,0,.76)

def trade_yards(w):
    with placed(w,53.08,21.11):paving(w,0,0,8.6,3.44,['b79b7b','c1a885','b3a083'],.81)
    road(w,[(39.5,21.87),(45,20.6),(49,20.5),(53,21.24)],1.70,.08)
    planks(w,55.34,21.88,1.89);table(w,50.02,20.85,1.97,.79)
    for j in range(12):pot(w,49.2+j%6*.31,20.69+j//6*.29,.89,.127,.29,BRICK[j%4])
    for j in range(5):pot(w,54.76+(j%3)*.42,21.06+(j//3)*.40,.05,.21,.49,'729383')
    for u in (49.25,55.94):
        for j in range(3):barrel(w,u+.69*j,-2.43,0,.29,.75)
    road(w,[(50.50,6.8),(53.80,4.12),(53.31,.76),(55.24,-1.27)],2.26,.061)
    planks(w,57.69,-1.48);stacks(w,52.29,-2.88)
    for j in range(5):crate(w,50.48+j%3*.85,-3.63,.05+(j//3)*.61,.80,.64,.59)
    # Small goods landings at the opposite end of each freight reach.
    from daily import pier
    for x,frac in [(-54,.0),(-27.5,.0),(72.0,1.0),(35.2,1.0)]:
        n,s=channel(x);y=n if frac==0 else s
        with placed(w,x,y+(.17 if frac==0 else -.17)):pier(w,3.62,.91)
        for j in range(3):barrel(w,x-1.05+j*.69,y+(1 if frac==0 else -1)*1.04,.02,.25,.62)

def boats(w):
    boats=[]
    for key,location,length,beam,sail in [('salt',(62,-12),4.9,1.40,True),('rush',(-49,-8),3.72,1.10,False),('bread',(9.1,-7.35),3.18,.97,False)]:
        root=bpy.data.objects.new('River trade '+key,None);bpy.context.collection.objects.link(root)
        root['freightBoat']=key;root.location=(*location,-.38);boats.append(root)
        skiff(w,length,beam,.59)
        w.build('Working boat hull').parent=root
        for j in range(3):sack(w,-length*.20+.45*j,.04,.37,(.24,.23,.29))
        cargo=w.build('Freight parcels');cargo.parent=root;cargo['freightLoad']=True
        if sail:
            rod(w,(-.57,0,.26),(-.57,0,3.61),.076,OAK[1],.043,9)
            vs=[(-.57,0,3.48),(-2.19,-.11,1.31),(-.58,-.26,1.41),(.72,-.23,1.62),(.18,-.07,2.68)]
            w.mesh(vs,[(0,1,2),(0,2,4),(2,3,4),(2,1,0),(4,2,0),(4,3,2)],'ac7053')
            rod(w,(-2.2,-.11,1.28),(.75,-.23,1.61),.034,OAK[2])
            rod(w,(-.57,0,3.50),(2.10,.41,.64),.014,FLAX)
        with placed(w,length*.28,0,.36,angle=math.pi/2,scale=.89):body(w,62 if sail else 70,lean=.13,hands=[(-.18,-.32,.98),(.18,-.30,.98)])
        w.build('Steersman, freight and hull').parent=root
    return boats

def abbey_yard(w):
    # The gate from the cloister reaches the church steps around the west
    # side of the chapter house. The slope behind the church stays planted.
    road(w,[(-20.2,40.1),(-20.6,44.9),(-20.4,48.42),(-18.7,48.0),(-17.4,47.82)],1.67,.105,'b8a992',setts=True)
    with placed(w,-14.8,57.4,angle=-.28):
        for side in (-1,1):
            for j in range(6):
                y=-7.38+j*2.2
                box(w,side*6.44,y,.43,.48,2.12,.82,STONE[0])
                box(w,side*6.44,y,.90,.55,2.15,.14,STONE[2])
            for j in range(6):
                y=-6+j*2.05
                oval(w,(side*5.97,y,.73),(.37,.83,.46),'6e8456',12)
        for x in (-4.9,4.9):
            box(w,x,-9.05,.45,2.42,.49,.84,STONE[1])
            for u in (-1,1):
                pinnacle_base=x+u*1.11
                loft(w,[(pinnacle_base,-9.05,.82,.28,.28),(pinnacle_base,-9.05,1.29,.20,.20),(pinnacle_base,-9.05,1.57,.065,.065)],STONE[2],8)
        for j in range(5):
            for k in range(8):
                x=(k-3.5)*.68+.19*(j%2);y=-10.36-j*.48
                box(w,x,y,.13,.65,.455,.10,STONE[(k+j)%6],.027)

def city_fabric(w):
    result=[]
    for fun in (cobbled_court,garden,homes_lane,grain_land,trade_yards,frontages,abbey_yard):
        fun(w);result.append(w.build(fun.__name__.replace('_',' ')))
    return result+boats(w)

def street_rounds(resident):
    routes=[
      ('walker',67,[(-6.3,-21.6),(-5.7,-24.2),(-7.3,-26.5),(-11.6,-27.0)]),
      ('walker',65,[(-.68,-27.0),(-3.86,-27.33),(-8.62,-28.15),(-11.74,-27.3)]),
      ('porter',60,[(-20,-19.7),(-17.5,-21.5),(-15.8,-26.3),(-14.75,-26.7)]),
      ('walker',68,[(-9.1,-22.35),(-6.4,-23.39),(-4.9,-24.07),(-4.08,-24.12)]),
      ('porter',66,[(48.0,-3.08),(50.2,-2.54),(52.4,-1.65),(54.62,-1.76)]),
      ('porter',70,[(57.43,1.0),(57.34,-.15),(55.62,-.67),(54.46,-1.03)]),
      ('potter',65,[(55.68,20.57),(53.77,20.30),(51.79,20.16),(50.47,20.24)]),
      ('potter',63,[(49.65,22.17),(51.14,21.71),(52.64,21.62)]),
      ('walker',66,[(29.5,-26.6),(29.75,-28.49),(32.35,-29.45),(34.59,-27.65)]),
      ('walker',67,[(38.1,-26.35),(39.10,-27.61),(41.78,-27.64),(42.2,-26.98)]),
      ('walker',64,[(33.73,-26.5),(33.2,-28.13),(30.8,-29.12),(27.8,-29.20)]),
      ('walker',59,[(16.83,-33.7),(14.82,-33.42),(12.05,-32.83),(11.99,-30.85)]),
      ('walker',63,[(20.35,-36.49),(22.38,-35.82),(23.51,-33.88),(22.37,-32.04)]),
      ('porter',60,[(-33.68,-27.29),(-29.15,-27.31),(-27.05,-27.0),(-25.67,-23.24)]),
      ('porter',64,[(-44,-20.86),(-42.40,-20.18),(-39.78,-20.16),(-37.0,-19.22)])]
    routes.extend([
      ('walker',61,[(-16.14,-29.38),(-15.48,-28.24),(-13.03,-28.59),(-11.49,-28.83)]),
      ('porter',70,[(-16.38,-25.03),(-16.04,-26.98),(-16.67,-28.74)]),
      ('walker',66,[(25.71,-28.46),(26.28,-30.37),(29.74,-30.69),(31.27,-29.74)]),
      ('walker',68,[(45.81,-25.79),(44.10,-26.92),(42.48,-27.55),(41.24,-27.9)])])
    for j,(role,k,path) in enumerate(routes):resident(role,k,path,2.6*j+.5)
    for k,x,y,face,role in [(68,-13.55,-26.07,0,'scribe'),(70,42.26,-25.79,0,'wash'),
                            (65,-35.44,-27.21,math.pi/2,'reap'),(62,-31.92,-27.14,math.pi/2,'reap'),
                            (59,50.06,21.57,0,'potter'),(61,20.10,-31.53,-.23,'fiddle')]:
        resident(role,k,[(x,y)],k*.15,face,'local')
    for k,x,y in [(62,-10.49,-29.54),(63,13.10,-34.42),(66,16,-34.38)]:
        resident('rest',k,[(x,y)],k*.17,math.pi,'seated')
