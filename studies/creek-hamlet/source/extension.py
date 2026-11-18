"""Additional Creek Bend studies, authored in the hamlet's shared vertex palette."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from elements import *
from math import atan2, hypot

def panel(points,color,thickness=.025):
    front=[Vector(v) for v in points]
    normal=(front[1]-front[0]).cross(front[-1]-front[0]).normalized()
    back=[v-normal*thickness for v in front]
    face(front,color);face(back[::-1],tint(color,.92))
    for i in range(len(front)):
        k=(i+1)%len(front);face([front[k],front[i],back[i],back[k]],tint(color,.86))

wood='865a3b'
barkwood='78513a'
reed='c49b5d'
foliage=['75824c','8e9b58','a9ad69']
def pole(a,b,r=.06,color=wood):
    bark([(*a,r*1.13),(*b,r*.83)],color,8)
def lathe(x,y,z,r,h,profile,color,n=12):
    loft([ring(x,y,z+v*h,r*u,n,1,.14) for v,u in profile],color,.033)
def raised(x,y,z,r,h,color):
    lathe(x,y,z,r,h,[(0,.58),(.20,.95),(.62,1),(.93,.72),(1,.43)],color,9)
def furrow(x,y,w,d):
    loft([[(x+a,y+b,.008) for a,b in rect(w,d,.17)],[(x+a,y+b,.069) for a,b in rect(w-.06,d-.06,.16)]],'9a7852',.035)
def flower(x,y,z,r,c,petals=5):
    for i in range(petals):
        a=TAU*i/petals+.12
        raised(x+.70*r*cos(a),y+.70*r*sin(a),z,r*.68,r*.54,c)
    raised(x,y,z+.015,r*.46,r*.45,'e1b457')
def blossomstem(x,y,z,h,r,c):
    tip=(x+.09,y+.035,z+h)
    pole((x,y,z),tip,.021,'7c854a')
    leaves(x+.027,y,z+h*.48,h*.19,h*.32,.11,'93a468',.48)
    flower(*tip,r,c)
def rice():
    section('004 • Flooded terrace and notched levee')
    outline=[(-1.27,-.44),(-.93,-.81),(-.16,-.93),(.92,-.78),(1.26,-.41),(1.13,.51),(.59,.81),(-.83,.77),(-1.34,.30)]
    face([(x,y,.032) for x,y in outline],'84a99a')
    for i,((x,y),(u,v)) in enumerate(zip(outline,outline[1:]+outline[:1])):
        if i!=3:beam((x,y,.06),(u,v,.06),.12,.13,'ad9168')
    section('004 • Arching grain heads')
    for i in range(12):
        x=-.91+i%4*.53+R(-.08,.08);y=-.48+i//4*.41+R(-.05,.05)
        rosette(x,y,.042,.29,.46,['949f50','adb45b','7d924c'],5)
        for j in range(2):
            end=(x+.15+j*.07,y+.08*j,.52+.06*j)
            pathbeam([(x,y,.05),(x+.025,y,.44),(x+.10,y,end[2]+.04),end],.021,.026,'a79e4c')
            for k in range(4):raised(end[0]+k*.025,end[1],end[2]-k*.038,.033,.075,'d9b960')
def flowers():
    section('005 • Violet, cornflower and cream umbels')
    for x,y,h,c in [(-.32,.14,.59,'ae94b7'),(.09,.23,.76,'e4dbb5'),(.39,-.10,.44,'8aaac1'),(-.13,-.23,.36,'b399be')]:
        rosette(x,y,.015,.30,.23,foliage,6)
        for dx,dy,dz in [(0,0,0),(.085,.02,-.045),(-.06,.06,-.08)]:
            blossomstem(x+dx,y+dy,0,h+dz,.085,c)
def berries():
    section('007 • Forked bush with heavy berry clusters')
    for i,(x,y,h) in enumerate([(-.46,-.15,.57),(.38,-.17,.66),(-.15,.23,.89),(.36,.29,.78)]):
        bark([(0,0,0,.105),(x*.42,y*.52,.30,.083),(x,y,h,.044)],wood)
        rosette(x,y,h-.10,.43,.20,foliage,8)
        for j in range(6):
            a=j*2.4;raised(x+.14*cos(a),y-.19+.053*sin(a),h-.12+(j%3)*.085,.094,.15,['9a566e','834760','ab6176'][j%3])
def mushrooms():
    section('014 • Shelf of five russet caps')
    pole((-.52,.23,.09),(.53,.13,.18),.13,'71573c')
    for x,y,h,r in [(-.37,.02,.38,.24),(.02,.13,.57,.32),(.39,.02,.43,.26),(.19,-.23,.23,.15),(-.24,-.21,.18,.13)]:
        lathe(x,y,0,r*.34,h,[(0,.93),(.25,1),(.88,.65),(1,.8)],'d6c099')
        lathe(x,y,h*.79,r,h*.5,[(0,.62),(.14,.99),(.34,1),(.73,.76),(1,.4)],choice(['b76c41','b6834b','a95d39']))
        for j in range(2):grass(x+r*cos(j*2),y+r*sin(j*2))
def flume():
    section('026 • Split channel on three graduated trestles')
    for x in (-1.10,0,1.10):
        h=.82+.13*x
        for y in (-.21,.21):timber((x,y*1.55,0),(x,y*.87,h+.12),.105,.12,[.75],wood)
        box(x,0,h-.08,.17,.58,.12,'845738',.015)
    for y in (-.215,.215):beam((-1.49,y,.74),(1.47,y,1.08),.12,.20,'a16f47')
    beam((-1.49,0,.67),(1.47,0,1.01),.07,.45,'95683e')
    sheet([(-1.48,-.15,.74),(1.46,-.15,1.08),(1.46,.15,1.08),(-1.48,.15,.74)],'7ea9a1',.018)
def steps():
    section('028 • Flagstones cut into the bank')
    for i in range(5):
        y=-.78+i*.36;h=.085+i*.082
        box(R(-.045,.045),y,h*.5,1.39-i*.046,.52,h,['909086','9c9b8d','aaa797','93968c','a5a398'][i],.092)
        stone(-.71+i*.022,y+.05,0,.19,.18,h+.055,'959684')
    pot(.38,.67,.414,.17,.25,'b5784f')
def coil(x,y,z,r):
    pts=[]
    for i in range(41):
        a=i*.37;rad=r*(.28+.72*i/40);pts.append((x+rad*cos(a),y+rad*sin(a),z+.024))
    pathbeam(pts,.045,.042,'c9a776')
def net():
    section('031 • Unequal spars and sagged knotted net')
    for side in (-1,1):timber((side*1.13,0,0),(side*.89,.08,1.74),.105,.13,[.82,.93],wood)
    timber((-1.03,.07,1.53),(1.06,.07,1.58),.093,.11,[.08,.91],'91643c')
    def knot(i,j):
        u=i/8;v=j/6
        return ((2*u-1)*(.78+.19*v),.045-.11*sin(pi*u)*sin(pi*v),1.49-1.18*v-.24*sin(pi*u)+.048*u)
    for i in range(9):pathbeam([knot(i,j) for j in range(7)],.026,.036,'827d61')
    for j in range(7):pathbeam([knot(i,j) for i in range(9)],.030,.038,'989174')
    for i in (1,4,7):
        x,y,z=knot(i,0);raised(x,y-.025,z-.065,.067,.11,'bc996d')
    coil(.73,-.30,0,.23)
def trap():
    section('032 • Open funnel, bound ribs and tether')
    def point(y,r,a):return (r*cos(a),y,.32+r*sin(a))
    stations=[(-.68,.325),(-.44,.35),(.11,.30),(.53,.19),(.75,.12)]
    for i in range(16):
        a=TAU*i/16
        pathbeam([point(y,r,a) for y,r in stations],.048,.047,choice(['b18a50','c6a068','ad8251']))
        pole(point(-.66,.30,a),point(-.30,.10,a),.016,'977047')
    for y,r in stations:
        pathbeam([point(y,r+.018,TAU*i/16) for i in range(17)],.056,.050,'897b45')
    pole((.43,.88,-.05),(.49,.91,.43),.054);pole((0,.71,.34),(.47,.90,.37),.019,'bb9b61')
def half_log(x,y,z,L,r,color,water=False):
    # U-shaped transverse sections and end grain follow the same hollow.
    profile=[(-.92,.85),(-1,.47),(-.74,-.28),(0,-.48),(.74,-.28),(1,.47),(.92,.85),(.66,.78),(.61,.26),(0,-.04),(-.60,.26),(-.67,.77)]
    rows=[]
    for t,f,lift in [(-.5,.69,.08),(-.43,.94,0),(0,1,0),(.43,.93,.018),(.5,.77,.09)]:
        rows.append([(x+L*t,y+b*r*f,z+(c+lift)*r) for b,c in profile])
    for a,b in zip(rows,rows[1:]):
        for j in range(len(a)):
            k=(j+1)%len(a);face([a[j],b[j],b[k],a[k]],tint(color,[.86,.81,.9,.84,.91,1.03,1.17,.84,.71,.74,.85,1.18][j]))
    for row in (rows[0],rows[-1]):
        face(row,'b18961')
        for k in range(3):
            p=Vector(row[3]).lerp(Vector(row[0]),.47+.10*k);q=Vector(row[3]).lerp(Vector(row[6]),.47+.10*k)
            pole(p,q,.008,'927050')
    if water:sheet([(x-L*.40,y-r*.55,z+.18*r),(x+L*.40,y-r*.55,z+.18*r),(x+L*.40,y+r*.55,z+.18*r),(x-L*.40,y+r*.55,z+.18*r)],'81a49b',.012)
def boatyard():
    section('034 • Adzed canoe on crossed skids')
    for x in (-.77,.77):
        for d in (-1,1):timber((x,d*.45,0),(x,-d*.31,.66),.125,.13,[.59],'995f40')
    # The bow is still solid, with a pale axe-cut end and a long open cockpit.
    stations=[(-1.76,.045,.53),(-1.48,.24,.42),(-1.08,.39,.34),(-.49,.44,.31),(.42,.43,.31),(1.03,.35,.35),(1.42,.18,.43),(1.65,.044,.52)]
    shell=[]
    for x,r,lip in stations:
        zz=.48+.07*(abs(x)/1.76)**2
        shell.append([(x,v*r,zz+h) for v,h in [(-1,lip),(-.94,.57*lip),(-.62,.09),(0,0),(.62,.09),(.94,.57*lip),(1,lip),(.70,lip+.014),(.56,.16),(0,.105),(-.56,.16),(-.70,lip+.014)]])
    for j,(a,b) in enumerate(zip(shell,shell[1:])):
        for i in range(len(a)):
            k=(i+1)%len(a);face([a[i],b[i],b[k],a[k]],['9c6441','92603e','875735','83573a','966645','a7754b','c19869','a77e57','ae875e','a67c52','a77f55','c49b68'][i])
        if j in (0,6):
            panel([a[0],b[0],b[6],a[6]],'c6a176',.036)
    for row in [shell[0],shell[-1]]:face(row,'bd9565')
    for x in (-.72,-.39,-.03,.51,.74):
        for y in (-.11,.055):
            beam((x,y,.592),(x+.093,y+.035,.594),.012,.018,'977452',0)
    pole((-.38,-.50,.09),(.39,-.58,.09),.047,'b99568')
    for i in range(5):box(-.91+i*.25,-.67+R(-.08,.07),.038,.19,.093,.056,choice(['cba675','c29460']),.021)
    pole((.70,-.69,.047),(1.32,-.56,.083),.043,'9b774e');stone(1.26,-.58,.035,.087,.145,.089,'78837f')
def trough():
    section('040 • Water in a chestnut half log')
    for x in (-.58,.58):stone(x,0,0,.21,.37,.23,'958b79')
    half_log(0,0,.30,1.78,.37,'967451',True)
    for x in (-.55,.49):
        for j in (-1,1):pole((x,j*.26,.22),(x+.017,j*.36,.48),.018,'b09876')
def hay():
    section('041 • Weathered cap over tied sheaves')
    for x,y,r,h in [(-.42,.06,.45,.90),(.15,.19,.62,1.25),(.49,-.18,.43,.74),(-.12,-.43,.32,.54)]:
        lathe(x,y,0,r,h,[(0,.93),(.13,1),(.43,.90),(.48,.82),(.72,.78),(.77,.68),(.93,.46),(1,.25)],choice(['c4984a','d0a851','d2a147']))
        lathe(x,y,h*.34,r*.94,.056,[(0,1),(1,.99)],'e0c28a')
        for i in range(8):
            a=i*TAU/8;pole((x+.92*r*cos(a),y+.92*r*sin(a),.09*h),(x+.79*r*cos(a),y+.79*r*sin(a),.43*h),.009,'dfb65f')
def mortar():
    section('054 • Hewn mortar, leaning pestle, grain measure')
    pot(-.12,0,0,.43,.75,'956440',[(0,.77),(.16,.82),(.65,.76),(.74,1),(.92,1.02),(1,.88)])
    pole((-.12,0,.46),(.25,.13,1.36),.082,'ad8556');raised(.24,.12,1.27,.096,.13,'bc9061')
    basket(.48,-.14,0,.21,.24);raised(.48,-.14,.168,.169,.055,'d6b05f')
def ropeframe():
    section('058 • Twin twisting posts, fibre fan and coils')
    for x,h in [(-.79,1.34),(.88,1.08)]:
        pole((x,0,0),(x,.04,h),.107);art.fork(x,.04,h-.05,.134)
    for j in range(3):
        pts=[]
        for i in range(45):
            t=i/44;a=TAU*(t*5+j/3)
            pts.append((-.80+1.68*t,.04+.036*cos(a),1.30-.25*t-.18*sin(pi*t)+.036*sin(a)))
        pathbeam(pts,.042,.049,['cfb57c','b99259','d9bf87'][j])
    for i in range(12):pole((.14,.01,1.007),(.12+i*.027,-.05,.65-.09*sin(i*.30)),.023,'caa56b')
    coil(-.46,-.33,0,.28);coil(.46,-.30,0,.22)
def flax():
    section('063 • Blue flax flowers along two ridges')
    for y in (-.23,.29):
        furrow(0,y,1.99,.44)
        for i in range(7):
            x=-.80+i*.26+R(-.05,.05);h=R(.41,.67)
            rosette(x,y,.06,.16,.27,['788b57','8c9c68'],4)
            blossomstem(x,y,.06,h,.073,choice(['8798cd','a3a6d6','839ac0']))
            blossomstem(x+.025,y+.04,.06,h*.83,.063,'9b9fce')
def trellis(w=1.90,h=1.51):
    for x in (-w*.46,w*.46):
        for y in (-.38,.39):timber((x*1.09,y*1.1,0),(x,y,h),.10,.105,[.87],wood)
        pole((x,-.52,h),(x,.53,h+.06),.069)
    for y in (-.42,-.15,.15,.42):pole((-w*.56,y,h+.04),(w*.56,y,h+.09),.047,'996f45')
def gourds():
    section('065 • Gourds hanging under an open vine pergola')
    trellis()
    for j in range(10):
        x=-.94+.22*j;y=.26*sin(j*1.62)
        rosette(x,y,1.55,.24,.13,['80935c','94a36a','a5ac74'],4)
    for x,y,h in [(-.63,-.34,.42),(.23,-.31,.54),(.69,.18,.36)]:
        pole((x,y,1.53),(x-.02,y,1.31),.026,'788749')
        lathe(x-.02,y,1.31-h,.15,h,[(0,.53),(.13,.94),(.36,1),(.56,.48),(.72,.49),(.85,.63),(1,.28)],'c0bc79')
def lotus():
    section('067 • Notched lily pads and cupped rose petals')
    for x,y,r,h in [(-.53,-.14,.32,.06),(.21,-.31,.31,.072),(.51,.18,.39,.086),(-.20,.20,.34,.12),(-.67,.33,.20,.10)]:
        c=(x,y,h);a0=R(0,TAU)
        for i in range(13):
            a=a0+i*TAU/14;b=a+TAU/14
            face([c,(x+r*cos(a),y+r*sin(a),h+.028),(x+r*cos(b),y+r*sin(b),h+.028)],['8eaa74','96ac77','a2b686'][i%3])
    for x,y,h,r in [(-.36,.02,.30,.15),(.37,.30,.43,.175)]:
        pole((x,y,0),(x,y,h),.022,'81975f')
        for k in range(8):leaves(x,y,h,.12,r,.105,choice(['db9d9c','e4adab','c78587']),TAU*k/8)
        raised(x,y,h+.062,.073,.060,'d4b367')
def bamboo():
    section('070 • Segmented culms and narrow leaf fans')
    for x,y,dx,dy,h in [(-.19,0,-.30,.02,2.04),(.09,0,.20,0,2.83),(.20,.18,.37,.04,2.20),(-.02,.27,-.14,.19,2.51),(-.27,-.17,-.36,-.11,1.48)]:
        a=(x,y,0);b=(x+dx,y+dy,h);pole(a,b,.071,choice(['859354','71854e','8a9858']))
        for j in range(1,7):band(a,b,j/7,.137,.126,.040,'bcba81')
        for j in (4,6):
            t=j/7;sgn=-1 if j==4 else 1;tip=(x+dx*t+sgn*.30,y+dy*t+.09,h*t+.17)
            pole((x+dx*t,y+dy*t,h*t),tip,.028,'8e995a')
            for k in range(5):
                leaves(*tip,.20,.53+.045*(k%2),.112,choice(foliage),k*.64+(pi if sgn<0 else -.8),.96)
def fallen():
    section('073 • Forked deadwood with pale fractured heart')
    bark([(-.97,-.15,.21,.19),(-.70,-.04,.26,.24),(.07,.12,.26,.22),(.91,.24,.26,.16)],'806346')
    for i in range(7):
        a=i*TAU/7;y=-.13+.15*cos(a);z=.22+.15*sin(a)
        pole((-.78,y,z),(-1.04-R(0,.19),y-.04,z+.009),.044,'c2a27b')
    pole((.13,.12,.27),(.46,.30,.64),.085)
    for x in (-.36,.15,.45):stone(x,.10,.40,.21,.13,.057,'8b9763')
def nest():
    section('075 • Interlaced nest in a living fork')
    for dx,dy in [(-.32,0),(.24,.20),(.28,-.18)]:
        bark([(0,0,0,.068),(dx*.42,dy*.42,.38,.058),(dx,dy,.68,.033)],'896442')
        rosette(dx,dy,.68,.25,.14,foliage,5)
    basket(0,-.05,.57,.29,.20)
    for j in range(3):
        pts=[(.29*cos(a),-.05+.23*sin(a),.61+.055*j+.027*sin(3*a+j)) for a in [TAU*k/14+j*.26 for k in range(15)]]
        pathbeam(pts,.045,.042,'93724f')
    for x in (-.09,.08):raised(x,-.05,.69,.084,.139,'e2d5ac')
def circle():
    section('077 • An open horseshoe of split logs and stones')
    for i in range(6):
        a=-.32+i*.75;x=1.09*cos(a);y=.95*sin(a)
        if i in (1,4):stone(x,y,0,.38,.27,.29,'9a9483')
        else:
            tangent=Vector((-sin(a),cos(a),0))*.34;p=Vector((x,y,.19));bark([(*(p-tangent),.168),(*(p+tangent),.182)],'a78153')
    for i in range(8):
        a=TAU*i/8;stone(.29*cos(a),.29*sin(a),0,.111,.105,.095,'979085')
    for i in (-1,1):pole((-.20,i*.10,.045),(.16,-i*.10,.073),.052,'6c5039')
def tarp(a,b,c,d,color):
    # Joined panels share a sagging belly and a stitched lower hem.
    a,b,c,d=map(Vector,(a,b,c,d))
    def point(u,v):
        p=a.lerp(b,u).lerp(d.lerp(c,u),v);p.z-=.22*sin(pi*u)*(.3+.7*sin(pi*v))+.08*sin(pi*v);return p
    for j in range(4):
        for i in range(8):
            u=i/8;v=j/4
            panel([point(u,v),point(u+.125,v),point(u+.125,v+.25),point(u,v+.25)],tint(color,1+.035*((i//3+j//2)%2)),.027)
    for v in (0,1):pathbeam([point(i/12,v) for i in range(13)],.032,.034,'b79b74')
def dyehouse():
    section('089 • Sloping shade and mineral dye baths')
    ends=[(-1.34,-.61,1.42),(.31,-.61,2.04),(.36,.62,2.19),(-1.38,.61,1.57)]
    for x,y,h in ends:timber((x*1.08,y*1.08,0),(x,y,h+.10),.096,.11,[.91],wood)
    tarp(*ends,'e3c7a0')
    for x,y,r,c in [(-.76,-.28,.46,'607d91'),(.08,.05,.44,'a55e49')]:
        pot(x,y,0,r,.50,'b87856',[(0,.78),(.22,.94),(.64,1),(.79,1.04),(1,1)])
        ellipse(x,y,.438,r*.82,r*.81,.013,c)
    timber((1.24,.46,0),(1.21,.43,2.16),.13,.14,[.89],wood)
    pole((.27,.43,1.95),(1.40,.43,2.07),.05)
    for i,col in enumerate(['798da5','ad7161','819bb0']):
        x=.36+i*.29
        l=.68+.15*(i%2)
        for k in range(4):
            u=x+.061*k;v=u+.066;y=.42-.033*(k%2);h=1.98+.08*(u-.36)
            panel([(u,.44,h),(v,.44,h+.007),(v,y-.055,h-l+.016*sin(k+1)),(u,y-.042,h-l+.016*sin(k))],tint(col,1+k%2*.065))
    basket(.87,-.36,0,.23,.24)
def jars():
    section('090 • Sealed fermenting crocks on a fieldstone plinth')
    for j in range(2):
        for i in range(5):box(-.90+i*.44,-.22+j*.45,.116,.45,.46,.23,choice(['a79b85','ab9c84','928a79']),.055)
    for x,y,r,h,c in [(-.64,.03,.38,.82,'ad6549'),(.04,.22,.43,1.02,'955c49'),(.73,-.06,.32,.66,'bb7852')]:
        pot(x,y,.22,r,h,c);lathe(x,y,.22+h-.012,r*.71,.075,[(0,.93),(.3,1),(1,.88)],'be9872')
        belt=.22+h+.054
        for d in (-.06,.06):beam((x-r*.51,y+d,belt),(x+r*.51,y+d,belt),.020,.018,'8a764f')
        for j in range(8):
            angle=j*TAU/8+.20;rad=r*.656
            u=x+rad*cos(angle);v=y+rad*sin(angle)
            pole((u,v,.22+h*.98),(u,v,.22+h+.051),.015,'816745')
        if h>.75:
            for j in range(12):
                a=TAU*j/12+.14;b=a+TAU/12
                panel([(x+r*1.006*cos(a),y+r*1.006*sin(a),.22+h*.57),(x+r*1.006*cos(b),y+r*1.006*sin(b),.22+h*.57),(x+r*1.006*cos(b),y+r*1.006*sin(b),.22+h*.61),(x+r*1.006*cos(a),y+r*1.006*sin(a),.22+h*.61)],'c58b67',.008)
    for x in (-1.06,1.08):pole((x,.48,0),(x,.48,1.65),.066)
    pole((-1.17,.49,1.58),(1.19,.49,1.68),.06)
    for j in range(7):rosette(-1.0+j*.32,.47,1.57+j*.014,.23,.11,foliage,3)
def logs():
    section('099 • Split wood, cut ends and chopping block')
    for x in (-.93,.82):
        for y in (-.30,.32):timber((x,y,.01),(x+.07,y*1.26,.94),.098,.106,[.71],'896244')
    for row,count in enumerate([4,3,2]):
        for j in range(count):
            y=(j-(count-1)/2)*.19;z=.16+row*.18
            end=1.02+R(-.07,.07)
            col=choice(['85603e','9b7248','7f593e'])
            pole((-1.02,y,z),(end,y+.03,z+.02),.122,col)
            pole((-1.026,y,z),(-1.043,y,z),.129,'c5a072')
            pole((-1.044,y,z),(-1.049,y,z),.061,'b18a59')
            pole((end-.015,y+.03,z+.02),(end+.009,y+.03,z+.02),.101,'c6a374')
    for j in range(5):
        y=-.61-.057*j;x=-.79+.073*(j%2)
        pole((x,y,.060+.050*(j%2)),(x+.80,y-.13,.06+.05*(j%2)),.037,'98744c')
    for x in (-.59,-.22):pole((x,-.90,.035),(x+.04,-.58,.11),.028,'c2ad7e')
    lathe(.78,-.72,0,.26,.35,[(0,1),(.13,.91),(.91,.86),(1,.85)],'96704b')
    ellipse(.78,-.72,.349,.22,.215,.015,'c4a475')
def fishhut():
    section('102 • Battered shore shelter and projecting deck')
    for j in range(8):
        box(.02,-.63+j*.184,.16,2.23,.175,.15,choice(['a08460','a78a65','997b59']),.018)
    for x in (-.94,.89):
        for y in (-.53,.55):pole((x,y,-.38),(x,y,.21),.089)
    ends=[(-.99,-.54,1.83),(.97,-.50,1.31),(1.13,.68,.79),(-1.03,.69,1.53)]
    for x,y,h in ends:timber((x*.96,y*.96,.2),(x,y,h+.13),.103,.114,[.69,.93],'8a684a')
    tarp(*ends,'869799')
    for x in (-.72,-.18,.34,.81):
        pole((x,-.54,1.75-(x+.72)*.26),(x,.66,1.47-(x+.72)*.35),.043,'8e7558')
    for j in range(5):
        h=.37+.144*j
        timber((-.93,.65,h),(.89,.65,h-.02),.073,.073,[],choice(['9c8061','a98c69']))
    for x in (-.77,-.43,-.10,.23,.55,.79):
        pole((x,.68,.25),(x,.68,1.01),.031,'957954')
    box(-.50,.21,.49,.68,.23,.067,'a9875e',.025)
    for x in (-.71,-.28):pole((x,.21,.22),(x,.21,.48),.042)
    basket(-.61,.11,.24,.21,.24);pole((.64,-.51,.24),(.63,-.52,.68),.044)
    pathbeam([(.53,-.18,.31),(.63,-.52,.67),(.73,-1.09,.90),(.78,-1.49,.88)],.026,.031,'90734f')
def stones():
    section('159 • Paired schist uprights with ochre inlay')
    for x,w,h,sgn in [(-.92,.81,2.70,-1),(.90,.70,2.21,1)]:
        rings=[]
        for frac,shift,wf in [(0,0,1),(.12,.04,1.03),(.42,.07,.84),(.65,.13,.89),(.70,.16,.72),(.86,.22,.77),(1,.28,.44)]:
            rings.append([(x+sgn*shift+a,-.02+b,h*frac+.09*a) for a,b in rect(w*wf,.51*wf,.086)])
        loft(rings,lambda j,i:['797f81','838789','8b8d8a','8a8a83','92918a','a19c90'][j],.03)
        for j in range(4):
            a=j*pi/2;b=a+pi/2
            def glyph(t,r):return (x+sgn*.10+r*cos(t),-.265,h*.53+r*sin(t))
            panel([glyph(a,.20),glyph(b,.20),glyph(b,.089),glyph(a,.089)],'d5a250',.010)
        for j in range(3):stone(x-.30+j*.27,-.16+R(-.16,.14),0,.19,.17,.17,'979589')
    timber((-1.18,0,1.93),(1.06,0,1.86),.19,.20,[.18,.23,.79,.84],'956f47')
    for x in (-.23,0,.23):box(x,-.108,1.90,.065,.02,.099,'caa25c')
ADDITIONS={4:rice,5:flowers,7:berries,14:mushrooms,26:flume,28:steps,31:net,32:trap,34:boatyard,40:trough,41:hay,54:mortar,58:ropeframe,63:flax,65:gourds,67:lotus,70:bamboo,73:fallen,75:nest,77:circle,89:dyehouse,90:jars,99:logs,102:fishhut,159:stones}
if __name__=='__main__':
    ELEMENTS.update(ADDITIONS)
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    export_elements([int(k) for k in args] or list(ADDITIONS))
