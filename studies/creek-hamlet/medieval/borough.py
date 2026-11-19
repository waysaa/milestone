"""Paper trades, monastic courts and ship supplies. Dimensions are in metres."""
from math import cos,sin
from street_architecture import *
from artisans import body,fitted_arms,LIVERY,SKIN
from carriers import cob,skiff
from quay_market import line
from herbarium import leaf,flower,crown
from transport import ring_y

PAPER='e7d9b8';TEAL='588484';CLOTH='c79d6e'

def pillar(w,x,y,z,h,r,col,n=8):
    loft(w,[(x,y,z,r,r),(x,y,z+h,r,r)],col,n,smooth=False)

def book(w,x,y,z,width=.53,angle=0,col=WINE):
    with placed(w,x,y,z,angle):
        box(w,0,0,.055,width,width*.71,.11,PAPER)
        for h in (.009,.112):box(w,0,0,h,width+.045,width*.71+.04,.028,col)
        for u in (-.34,.34):box(w,u*width,0,.133,.039,width*.7,.018,GOLD)

def scroll(w,x,y,z):
    rod(w,(x-.26,y,z),(x+.26,y,z),.067,PAPER,n=12)
    box(w,x,y-.11,z-.041,.43,.21,.024,PAPER)
    rod(w,(x,y-.056,z),(x,y+.054,z),.023,WINE)

def bell(w,x,y,z,r):
    loft(w,[(x,y,z+h*r,r*s,r*s) for h,s in [(0,1),(.12,.96),(.31,.74),(.65,.54),(1.02,.52),(1.12,.20)]],'9a8251',20)
    oval(w,(x,y,z-.065*r),(.14*r,.14*r,.21*r),IRON)

def screen(w,x,y,z,dx,dy):
    box(w,x,y,z,dx,dy,.068,'bc9f76')
    for k in range(8):box(w,x-dx*.44+k*dx*.125,y,z+.050,.018,dy-.10,.027,'dcceab')
    for s in (-1,1):
        box(w,x+s*dx*.48,y,z+.057,.061,dy,.069,OAK[1]);box(w,x,y+s*dy*.47,z+.057,dx,.063,.068,OAK[1])

def screw(w,x,y,z,h):
    pillar(w,x,y,z,h,.12,OAK[0],12)
    bend(w,[(x+.131*math.cos(i*.80),y+.131*math.sin(i*.80),z+h*i/48) for i in range(49)],.033,OAK[2],5)
    rod(w,(x-.52,y,z+h-.09),(x+.52,y,z+h-.09),.046,OAK[1])

def press(w,x,y):
    for u in (-.63,.63):box(w,x+u,y,.87,.19,.51,1.71,OAK[0])
    for h in (.41,1.58):box(w,x,y,h,1.51,.58,.18,OAK[1])
    for j in range(5):box(w,x,y,.55+j*.062,.99,.67,.051,PAPER if j%2==0 else CLOTH)
    box(w,x,y,.90,1.12,.76,.12,OAK[2]);screw(w,x,y,.95,1.03)

def vat(w,x,y,r,col='839386'):
    bowl(w,x,y,.03,r,r*1.14,OAK[1])
    pillar(w,x,y,.94*r,.03,r*.88,col,18)
    for h in (.27,.73):pillar(w,x,y,h*r,.047,r*(.62+.33*h),IRON,18)

def canopy(w,dx,dy,h,col):
    for x in (-dx*.43,dx*.43):
        for y in (-dy*.43,dy*.43):rod(w,(x,y,.03),(x,y,h),.09,OAK[1])
    for j in range(10):
        a=-dx/2+j*dx/10;b=a+dx/10
        for s in (-1,1):
            vs=[(a,0,h+.55),(b,0,h+.55),(b,s*dy*.54,h-.09),(a,s*dy*.54,h-.09)]
            w.mesh(vs,[(0,1,2,3),(3,2,1,0)],col if j%2 else PAPER)
            cloth(w,a,s*dy*.54,h-.09,dx/10,.17,col if j%2 else PAPER)

def ridge(w,dx,dy,h,rise,cols):
    hip_roof(w,0,0,h,dx,dy,rise,cols)

def architecture(w,n):
    if n==118: # Open, shuttered drying loft raised over a paper vat.
        arcade(w,5.7,3.65,2.30,3)
        box(w,0,0,3.44,6.11,3.78,2.16,'c2a17e')
        for y in (-1.94,1.94):
            for j in range(5):
                x=-2.31+j*1.15;box(w,x,y,3.57,.86,.12,1.45,DARK)
                for k in range(5):box(w,x,y-.02,3.03+k*.24,.91,.20,.073,OAK[2])
        ridge(w,6.67,4.39,4.58,1.25,SLATE);balcony(w,0,-2.18,2.27,5.53)
        for j in range(5):cloth(w,-2.44+j*1.03,-2.63,3.14,.72,.72,PAPER)
    elif n==119:
        open_shop(w,4.9,3.19,2.69,-1.39,'c59772')
        lean_roof(w,0,0,2.75,5.54,4.04,2.23,RED);press(w,-1.16,-.82);press(w,1.18,-.82)
    elif n==120:
        shell(w,3.50,3.53,3.62,5.75,SLATE,'d8c7ae',True)
        for j in range(3):window(w,-.98+j*.98,-1.87,2.91,.74,.95)
        stall_canvas(w,0,-1.85,2.24,3.16,.80,TEAL);table(w,.57,-1.98,1.55,.65)
        for j in range(4):book(w,.05+j*.32,-2.0,.89,.28,j*.12)
    elif n==121:
        loft(w,[(0,0,.03,2.27,1.92),(0,0,3.92,2.27,1.92)],STONE[0],8,smooth=False)
        cap(w,0,0,3.94,2.57,[(1,0),(.91,.21),(.74,.61),(.49,1.06),(.11,1.40)],COPPER,8)
        arch(w,0,-1.85,0,.71,1.30,.68,2.78,.62,.17)
        door(w,0,-1.89,.06,1.10,1.98)
        for x in (-1.30,1.30):leaded_lancet(w,x,-1.61,1.64,.37,1.0)
    elif n==122:
        for x,y,a,span in [(0,1.64,0,6.2),(-2.89,-.17,math.pi/2,3.2),(2.89,-.17,math.pi/2,3.2)]:
            with placed(w,x,y,angle=a):
                arcade(w,span,.72,2.11,3 if span>4 else 2)
                hip_roof(w,0,0,2.16,span+.31,1.54,.61,RED)
        for x in (-1.36,1.36):box(w,x,.08,.21,.28,1.31,.42,STONE[1])
    elif n==123:
        r=2.55
        pillar(w,0,0,0,3.68,r,'d0b99b')
        for j in range(8):
            a=(j+.5)*TAU/8
            with placed(w,angle=a):
                leaded_lancet(w,0,-2.38,1.21,.57,1.40)
                for u in (-.84,.84):box(w,u,-2.25,1.68,.26,.43,3.36,STONE[2])
        cap(w,0,0,3.69,2.83,[(1,0),(.93,.19),(.3,2.17),(.21,2.37)],COPPER,8)
        pillar(w,0,0,5.99,1.03,.48,STONE[1]);cap(w,0,0,6.97,.78,[(1,0),(.09,1.48)],SLATE,8)
        door(w,0,-2.43,0,1.18,2.22)
    elif n==124:
        shell(w,3.72,3.74,2.65,4.09,RED,STONE[0],False,False)
        for x,y,h in [(-1,.28,5.20),(.38,.78,4.39)]:
            pillar(w,x,y,2.91,h-2.91,.37,BRICK[0]);cap(w,x,y,h,.56,[(1,0),(.75,.24),(.28,.38)],COPPER,12)
        with placed(w,2.09,0):shed(w,0,0,1.62,2.79,1.99,.56,THATCH)
    elif n==125:
        shell(w,6.92,3.45,2.76,4.36,THATCH,'d0bb8e',True,False,entrances=False)
        for j in range(3):
            door(w,-2.36+j*2.25,-1.79,0,.84,1.86);window(w,-1.54+j*2.25,-1.78,1.48,.49,.60)
        for x in (-2,2):chimney(w,x,.78,4.8,.50)
    elif n==126:
        shed(w,0,.4,6.40,3.60,2.97,1.22,PINE,True)
        for j in range(4):cloth(w,-2.8+j*1.04,.49,2.79,1.02,1.66,PAPER)
        for x in (-2.14,1.78):table(w,x,-.84,1.63,.71)
        rod(w,(-2.43,-1.0,.99),(-1.53,-1.0,.99),.16,FLAX,n=14)
    elif n==127:
        box(w,0,0,1.26,3.95,2.83,2.52,BRICK[1]);ridge(w,4.44,3.41,2.55,.89,SLATE)
        for x,h in [(-.99,4.11),(.52,5.18)]:chimney(w,x,.46,h,.68)
        for x in (-.95,.98):arch(w,x,-1.49,.03,.55,.57,.46,1.51,.45,.16)
        for x in (-1.28,1.38):pot(w,x,-1.89,.02,.34,.75,'947156')
    elif n==128:
        shell(w,5.24,3.99,4.26,6.08,RED,BRICK[1],False)
        stepped(w,-2.14,5.49,4.23,6.21);door(w,0,-2.13,2.71,1.20,1.80)
        rod(w,(0,-1.9,5.25),(0,-3.03,5.25),.105,OAK[0]);rod(w,(0,-3,5.25),(0,-3,3.63),.029,FLAX)
    elif n==129:
        arcade(w,3.95,3.15,2.16,2)
        with placed(w,z=2.16):shell(w,4.44,3.62,2.68,4.36,PINE,'d9bca0',True,False)
        for j in range(10):box(w,2.73,-1.90+j*.30,.105+j*.105,.91,.33,.21+j*.21,STONE[0])
        balcony(w,1.51,-1.97,2.16,2.59)
    elif n==130:
        loft(w,[(0,0,.01,2.21,1.68),(0,0,.61,2.09,1.6),(0,0,1.29,1.68,1.32),(0,0,1.70,1.02,.91),(0,0,1.85,.18,.2)],'8c9865',16,.04,False)
        arch(w,0,-1.45,0,.70,.78,.56,1.70,.83,.22);door(w,0,-1.68,.01,1.04,1.29)
        for x in (-1.36,1.22):pot(w,x,-1.16,.01,.27,.59,STONE[0])
    elif n==131:
        pillar(w,0,0,0,1.87,1.68,'b79a6e',12)
        cap(w,0,0,1.78,2.05,[(1,0),(.96,.26),(.75,.93),(.31,1.94),(.07,2.18)],THATCH,16)
        door(w,0,-1.6,.01,.93,1.64);basket(w,1.48,-.87,.01,.35,.46)
    elif n==132:
        shed(w,0,0,5.18,3.35,2.72,1.13,RED)
        for x in (-1.7,1.37):vat(w,x,0,.73,'b29253')
        rod(w,(-2.32,0,2.0),(2.04,0,1.08),.18,OAK[0],n=8)
        screw(w,1.28,0,.82,1.43)
    elif n==133:
        pillar(w,0,0,0,.44,2.08,STONE[2],12)
        loft(w,[(0,0,.44,1.77,1.77),(0,0,3.35,1.53,1.53),(0,0,7.41,1.02,1.02)],'d5bd9f',12,smooth=False)
        for h,r in [(1.62,1.73),(3.37,1.59),(5.85,1.28),(7.39,1.46)]:pillar(w,0,0,h,.20,r,BRICK[0],12)
        for j in range(6):
            a=j*TAU/6;rod(w,(1.01*cos(a),1.01*sin(a),7.52),(1.01*cos(a),1.01*sin(a),9.19),.082,OAK[0])
        oval(w,(0,0,8.37),(.45,.45,.76),'e0ac58')
        cap(w,0,0,9.16,1.42,[(1,0),(.91,.22),(.14,1.67)],SLATE,6)
        for x in (-.68,0,.68):rod(w,(x,0,9.87),(x,0,10.71+(.75 if x==0 else 0)),.038,GOLD)
        door(w,0,-1.74,.41,.80,1.58)
    elif n==134:
        for h,r in [(0,1.80),(.18,1.62),(.37,1.46)]:pillar(w,0,0,h,.19,r,STONE[1])
        for j in range(4):
            with placed(w,angle=j*math.pi/2):
                arch(w,0,-.99,.54,.72,.98,.72,2.65,.30,.15)
        cap(w,0,0,2.67,1.65,[(1,0),(.89,.22),(.40,1.04),(.11,1.67)],COPPER,8)
        for j in range(3):book(w,-.46+j*.40,-1.02,.56,.32,.12*j)
    elif n==135:
        for x in (-1.56,1.56):pillar(w,x,0,0,2.11,.19,STONE[1]);box(w,x,0,2.17,.51,.53,.15,WHITE)
        hip_roof(w,0,0,2.30,4.08,2.15,.86,SLATE)
        for x in (-.74,.74):bowl(w,x,-.08,.43,.60,.40,STONE[1]);pillar(w,x,-.08,0,.51,.22,STONE[0]);pillar(w,x,-.08,.79,.016,.49,'84a69b')
    elif n==136:
        for x in (-1.09,1.09):
            for y in (-.70,.70):rod(w,(x,y,0),(x*.90,0,2.92),.14,OAK[0],n=4)
        rod(w,(-1.37,0,2.81),(1.37,0,2.81),.18,OAK[1])
        bell(w,0,0,1.41,.99);rod(w,(.28,0,2.85),(.71,-.43,.71),.039,FLAX)
    elif n==137:
        pillar(w,0,0,0,.48,.60,STONE[1]);pillar(w,0,0,.48,3.56,.144,IRON)
        oval(w,(0,0,4.24),(.57,.12,.22),COPPER[0])
        extrude(w,[(.40,4.23),(.86,4.55),(.82,3.99)],-.064,.064,COPPER[2])
        rod(w,(-.93,0,3.90),(.93,0,3.90),.046,GOLD);oval(w,(-.34,-.107,4.29),(.031,.021,.032),GOLD)
    else:
        pillar(w,0,0,0,3.88,1.35,'be9978',12)
        for j in range(24):
            a=(j%8)*TAU/8+(j//8%2)*.28
            with placed(w,angle=a):box(w,0,-1.31,2.11+(j//8)*.51,.28,.09,.28,DARK);box(w,0,-1.38,1.94+(j//8)*.51,.37,.20,.08,STONE[2])
        cap(w,0,0,3.84,1.70,[(1,0),(.93,.22),(.12,1.69)],RED,12)

def vehicles(w,n,root):
    if n in (139,142,144):
        for y in (-.62,.62):
            wheel(w,0,y,.60,.58);rod(w,(-1.81,y*.78,.65),(.87,y*.78,.67),.065,OAK[1])
        plank_floor(w,0,0,.67,1.83,1.05)
        if n==139:
            for x in (-.72,.72):
                bend(w,[(x,.57*cos(t*math.pi/8),.76+.88*sin(t*math.pi/8)) for t in range(9)],.051,OAK[1])
            for j in range(8):
                a=j*math.pi/8;b=(j+1)*math.pi/8
                w.mesh([(x,.59*cos(v),.77+.90*sin(v)) for x,v in [(-.83,a),(.83,a),(.83,b),(-.83,b)]],[(0,1,2,3)],FLAX)
        elif n==142:
            for x in (-.47,.39):barrel(w,x,0,.76,.37,.76)
            rod(w,(-.88,.55,1.07),(.84,.55,1.07),.057,OAK[2])
        else:
            for x in (-.48,.48):
                with placed(w,x,0,1.13,angle=math.pi/2):wheel(w,0,0,0,.46)
            for j in range(9):ring_y(w,0,(j-4)*.089,1.13,.37,.18,.075,'b79e70',20)
    elif n in (140,141,146):
        for y in (-.54,.54):
            bend(w,[(-1.47,y,.35),(-1.19,y,.12),(1.35,y,.12)],.10,OAK[0])
        for x in (-.84,0,.84):box(w,x,0,.26,.22,1.29,.15,OAK[1])
        if n==140:
            for j in range(4):rod(w,(-.79+j*.51,-.81,.12),(-.79+j*.51,.81,.12),.11,OAK[2])
            box(w,0,0,.63,1.53,1.01,.59,STONE[1],.13)
        elif n==141:
            bell(w,0,0,.34,.69)
            for x in (-.77,.77):rod(w,(x,-.51,.39),(x,0,1.38),.079,OAK[1])
            rod(w,(-.85,0,1.36),(.85,0,1.36),.089,OAK[1])
        else:
            for x in (-.96,.96):
                for s in (-1,1):rod(w,(x,0,.33),(x,s*.71,.95),.10,OAK[1])
            for x in (-.86,.86):
                for y in (-.61,.61):wheel(w,x,y,.23,.24)
    elif n==143:
        for y in (-.46,.46):rod(w,(-1.68,y,.67),(1.68,y,.67),.062,OAK[1])
        box(w,0,0,.65,1.53,1,.10,OAK[1])
        canopy(w,1.61,1.12,1.84,'778e83')
        for x in (-.66,.66):box(w,x,0,.94,.13,.86,.46,'a38b65')
    elif n==145:
        skiff(w,3.32,1.10,.61);w.build('Hide boat hull').parent=root
        for x in (-.75,-.18,.46):
            oval(w,(x,0,.41),(.28,.32,.23),['907253','a28560','8a6e53'][round((x+1)*2)%3],12)
            bend(w,[(x,-.29,.42),(x,0,.64),(x,.29,.42)],.028,FLAX)
        cargo=w.build('Bundled hides');cargo.parent=root;cargo['freightLoad']=True
        with placed(w,.86,0,.47,angle=math.pi/2,scale=.80):
            body(w,70,lean=.14,hands=[(-.18,-.34,.88),(.18,-.34,.91)])
    else:
        cob(w,'donkey')
        for s in (-1,1):
            box(w,-.67,s*.47,.97,.71,.26,.49,'936a4c');box(w,-.65,s*.49,1.23,.75,.31,.10,WINE)
            for x in (-.87,-.43):box(w,x,s*.61,.99,.048,.03,.44,GOLD)

def herbs(w,n):
    if n==169:
        vine(w);return
    if n in (170,173,174,176):
        h,r={170:(2.40,1.0),173:(3.88,1.50),174:(5.02,1.91),176:(1.82,.86)}[n]
        barkcol='a19b85' if n==170 else '816e53'
        rod(w,(0,0,0),(.16,.1,h*.78),h*.061,barkcol,h*.025,10)
        cols={170:['879686','a7b3a0','b7bd9f'],173:['799453','91a255','a7ac66'],
              174:['658756','749458','9aab67'],176:['81935e','98a369','a8b174']}[n]
        for j in range(9):
            a=j*2.40;rr=r*(.68-.048*j);x=rr*cos(a);y=rr*sin(a);z=h*(.41+.052*j)
            rod(w,(.09,0,z*.72),(x,y,z+.14),.088,barkcol,.031,7)
            crown(w,x,y,z,r*(.51-.017*j),r*.93,cols)
            if n in (173,176) and j%2==0:
                for k in range(5):
                    u=x+.26*cos(k*1.42);v=y-.32+.20*sin(k*1.42)
                    oval(w,(u,v,z+.13),(.083,.077,.11),'c0a058',8)
                    if n==173:oval(w,(u,v,z+.22),(.053,.052,.073),'bea155',8)
        return
    species={
      162:(1.28,.43,.054,7,'769056','b59d67','palm'),163:(.61,.21,.075,1,'809b55','d4a34f','daisy'),
      164:(.92,.32,.040,2,'839557','7087b3','star'),165:(.50,.29,.086,1,'7d9981','b6b66d','spray'),
      166:(.76,.23,.033,3,'859287','9783ad','spike'),167:(1.10,.36,.021,5,'8c9c63','c6b16c','umbel'),
      168:(1.65,.33,.119,3,'7d8e57','c0828e','spire'),171:(.33,.22,.040,2,'89a088','b48897','star'),
      172:(.56,.29,.025,3,'768c76','a39ab3','spray'),175:(.72,.26,.088,3,'82925c','dacbc0','umbel'),
      177:(.46,.24,.077,2,'69967a','aa93ab','spike')}
    h,l,b,count,g,c,shape=species[n]
    for j in range(10):
        a=j*2.4;r=.54*math.sqrt(j/10);x=r*cos(a);y=r*sin(a);z=h*(.72+.28*sin(j*2.12)**2)
        rod(w,(x,y,.02),(x+.034,y,z),.013 if h<1 else .024,g,n=5)
        for k in range(5):
            v=z*(.14+.135*k);leaf(w,x,y,v,a+2.3*k,l,b,l*.39,g)
            if shape=='palm':
                for s in (-1,1):leaf(w,x,y,v,a+2.3*k+s*.44,l*.86,b*.74,l*.36,g)
        if shape in ('spike','spire'):
            for k in range(5):flower(w,x+.045*cos(k*2.4),y+.049*sin(k*2.4),z-.079*k,.054 if shape=='spike' else .106,c)
        elif shape=='umbel':
            for k in range(7):
                u=x+.12*cos(k);v=y+.12*sin(k);rod(w,(x,y,z-.12),(u,v,z),.009,g,n=4);flower(w,u,v,z,.048,c)
        elif shape!='palm':
            for k in range(count):flower(w,x+.066*cos(k),y+.067*sin(k),z+.026*k,.11 if shape=='daisy' else .074,c,8 if shape=='daisy' else 5)

def vine(w):
    for x in (-.80,.80):rod(w,(x,0,.01),(x,0,1.73),.069,OAK[1])
    for h in (.69,1.32):rod(w,(-.88,0,h),(.88,0,h),.061,OAK[2])
    for j in range(18):
        x=-.83+j*.098;h=1.05+.30*sin(j*.38)
        leaf(w,x,0,h,j*2.2,.29,.13,.17,'7f955d')
        if j%3==0:
            for k in range(7):oval(w,(x+.057*cos(k*2.4),-.083+.04*sin(k*2.4),h-.042*k),(.049,.047,.054),'766481',8)

def equipment(w,n):
    if n in (178,185,196):
        r=.73 if n==178 else .49
        if n==178:
            for s in (-1,1):
                box(w,0,s*.62,.37,2.06,.17,.72,STONE[1]);box(w,s*.96,0,.37,.15,1.20,.72,STONE[0])
            box(w,0,0,.57,1.83,1.11,.036,'809485')
            for k in range(7):rod(w,(-.68,-.37+.108*k,.61),(.63,-.24+.108*k,.61),.026,'b29e6c')
        else:
            for j in range(2 if n==196 else 1):
                x=j*.99;vat(w,x,0,r,'c3b38e' if n==196 else '8fa7a0')
                if n==196:
                    for k in range(3):pillar(w,x+.16*(k-1),-.06,.51,.07,.102,'d0b76f',16)
                else:box(w,x,.52,.28,1.14,.37,.13,OAK[2])
    elif n==179:
        vat(w,0,0,.76,'c3baa0');screen(w,0,-.10,.79,1.04,.70)
    elif n==180:
        for x in (-.77,.77):rod(w,(x,-.28,0),(x,.12,1.73),.077,OAK[1])
        for j in range(3):
            with placed(w,-.52+j*.53,0,.48):cloth(w,-.24,-.04,1.05,.46,.97,PAPER)
        for h in (.48,1.54):rod(w,(-.85,0,h),(.85,0,h),.068,OAK[1])
    elif n==181:press(w,0,0)
    elif n in (182,183,195,200):
        table(w,0,0,1.73,.88,.82)
        if n==182:
            screen(w,-.1,0,.91,1.13,.61)
            rod(w,(-.62,.23,1.00),(.64,.21,1.36),.059,IRON);oval(w,(.71,.21,1.37),(.17,.07,.07),OAK[0])
        elif n==183:
            book(w,-.24,0,.90,.69,-.12)
            for k in range(4):bowl(w,.32+k%2*.2,-.16+k//2*.23,.90,.088,.063,['ab7352','a39350','59877f','707a91'][k])
            rod(w,(.14,-.23,.97),(.43,-.31,.98),.017,GOLD)
        elif n==195:
            barrel(w,-.32,0,.9,.28,.60);balance(w,.43,0,1.38,.57);box(w,.42,0,1.11,.13,.14,.42,OAK[0])
        else:
            for j in range(6):book(w,-.56+j%3*.55,-.20+j//3*.40,.91,.42,.1*j,[BLUE,WINE,OAK[1]][j%3])
            stall_canvas(w,0,.35,1.96,1.91,1.03,'ac7762')
            for x in (-.83,.83):rod(w,(x,.38,0),(x,.38,2.03),.048,OAK[0])
    elif n==184:
        for x in (-.70,.70):box(w,x,0,1.05,.10,.44,2.07,OAK[0])
        for k in range(3):
            z=.32+k*.68;box(w,0,0,z,1.48,.49,.09,OAK[2])
            for j in range(4):book(w,-.46+j%2*.64,0,z+.09+j//2*.14,.48,.08*j)
    elif n==186:
        pillar(w,0,0,0,.91,.34,STONE[0]);bowl(w,0,0,.9,.45,.27,STONE[1])
        for a in (0,2.1,4.2):
            bend(w,[(0,0,1.04),(.36*cos(a),.36*sin(a),1.04),(.54*cos(a),.54*sin(a),.88)],.048,COPPER[0])
    elif n==187:
        pot(w,-.3,0,.06,.42,.73,COPPER[0]);cap(w,-.3,0,.79,.33,[(1,0),(.81,.08),(.13,.30)],COPPER,12)
        bend(w,[(-.30,0,1.08),(-.15,0,1.38),(.42,0,1.22),(.58,0,.54)],.049,GOLD);pot(w,.57,0,.04,.20,.37,BRICK[1])
    elif n in (188,189,192):
        h=1.71 if n!=192 else 2.70;dx=1.72 if n!=192 else 3.67
        for x in (-dx/2,dx/2):rod(w,(x,0,0),(x,0,h),.077,OAK[1])
        rod(w,(-dx*.54,0,h),(dx*.54,0,h),.078,OAK[2])
        if n==192:
            for j in range(5):cloth(w,-1.66+j*.65,0,h-.09,.64,1.69+.17*cos(j),PAPER)
        else:
            for j in range(7):
                x=(j-3)*.213;rod(w,(x,0,h),(x,0,h-.26),.011,FLAX)
                if n==188:oval(w,(x,0,h-.39),(.106,.098,.16),['a48180','ac975e','869374'][j%3],12)
                else:pillar(w,x,0,h-.74,.49,.043,'d7ba77')
            if n==189:vat(w,0,.07,.42,'cbad6e')
    elif n==190:
        box(w,0,0,.99,.19,.20,2.15,OAK[0])
        for j in range(11):box(w,.025,-.108,.16+j*.16,.08 if j%2 else .17,.025,.031,'e4d3ab')
    elif n==191:
        loft(w,[(0,0,h,r,r) for h,r in [(0,.12),(.15,.32),(.39,.34),(.72,.17),(.83,.08)]],WINE,12)
        pillar(w,0,0,.34,.11,.35,PAPER,12);rod(w,(0,0,.76),(0,0,1.28),.041,OAK[0])
    elif n==193:
        for x in (-.81,.81):box(w,x,0,.37,.19,.62,.73,OAK[0])
        box(w,0,0,.89,2.22,.55,.54,OAK[1])
        for x in (-.85,-.33,.29,.84):box(w,x,0,.89,.065,.58,.58,IRON)
        pot(w,1.23,.06,.03,.26,.64,COPPER[0])
    elif n==194:
        for x in (-.72,.72):rod(w,(x,0,.05),(x,0,1.79),.064,OAK[0])
        rod(w,(-.83,0,1.72),(.83,0,1.72),.067,OAK[1])
        for x in (-.53,0,.53):lantern(w,x,0,1.46)
    elif n==197:
        for x in (-.52,0,.52):
            box(w,x,0,.21,.48,.54,.12,OAK[1])
            loft(w,[(x,0,h,r,r) for h,r in [(.24,.24),(.37,.25),(.58,.21),(.73,.10),(.75,.038)]],THATCH[0],16)
            for j in range(4):pillar(w,x,0,.28+j*.068,.022,.244-j*.008,THATCH[2],16)
    elif n==198:
        for x in (-.63,.63):box(w,x,0,.23,.20,.55,.46,OAK[0])
        for s in (-1,1):rod(w,(-1.01,s*.14,.61),(1.02,s*.14,.42),.084,OAK[2],n=4)
        box(w,0,0,.49,1.95,.28,.07,OAK[1]);pot(w,1.09,0,.02,.23,.37,BRICK[1])
    else:
        for x in (-.99,.99):rod(w,(x,0,0),(x,0,2.68),.075,OAK[1])
        line(w,(-.99,0,2.65),(.99,0,2.65))
        for j in range(7):cloth(w,-.88+j*.25,0,2.51-.14*sin(j*math.pi/6),.10,.61+.16*sin(j),[WINE,BLUE,GOLD][j%3])

def held(w,n):
    x,y,z=.18,-.33,1.04
    if n in (148,149):
        screen(w,0,y-.09,z-.046,.51,.37)
        if n==149:box(w,0,y-.09,z+.04,.45,.32,.045,PAPER)
    elif n==150:rod(w,(-.18,y,z),(.32,y,z),.045,OAK[2])
    elif n==151:
        rod(w,(x,y,z),(x-.13,y-.13,z-.11),.017,GOLD);book(w,-.19,y,z-.08,.29,.2)
    elif n==152:book(w,.04,y,z-.09,.39,.15,'7e644d')
    elif n==153:
        basket(w,x,y,.76,.16,.22)
        for j in range(5):leaf(w,x,y,.99,1.2*j,.12,.046,.15,LEAF)
    elif n==154:bell(w,x,y,.76,.18);rod(w,(x,y,.94),(x,y,1.09),.032,OAK[0])
    elif n==155:cloth(w,-.19,y-.03,z,.39,.38,PAPER)
    elif n==156:scroll(w,0,y,z-.04);rod(w,(x,y,z),(x+.08,y-.13,z+.12),.017,GOLD)
    elif n==157:lantern(w,x,y,.78)
    elif n==158:
        basket(w,x,y,.73,.19,.24)
        for j in range(4):oval(w,(x+.075*cos(j),y+.065*sin(j),1.00),(.052,.056,.072),'b49f58',8)
    elif n==159:
        rod(w,(-.59,0,1.35),(.59,0,1.35),.042,OAK[2])
        for u in (-.55,.55):bend(w,[(u,-.12,.67),(u,0,1.34),(u,.13,.67)],.014,FLAX);bowl(w,u,0,.46,.16,.24,OAK[2])
    elif n==160:
        for j in range(6):rod(w,(x,y,z),(x+.08*cos(j),y+.079*sin(j),z+.19),.011,LEAF);flower(w,x+.08*cos(j),y+.079*sin(j),z+.21,.069,'bd8d9c')
    else:
        box(w,x,y,z,.26,.04,.19,PAPER,.004);oval(w,(x,y-.028,z),(.037,.014,.035),WINE,8)

def townsman(w,n,root):
    j=n-148;k=59+j%12;h=LIVERY[j%12][5]/1.70
    hand=[(-.18,-.33,1.04),(.18,-.33,1.04)]
    body(w,k,arms=False,part='upper')
    torso=w.build('Working figure',(0,0,.80*h));torso.parent=root;torso['boroughTorso']=True
    build=LIVERY[j%12][4];slack=.08 if j%12 in (1,4,5,11) else 0
    with placed(w,scale=h):
        fitted_arms(w,hand,build,slack,0,LIVERY[j%12][1],SKIN[j%6])
        held(w,n)
    arms=w.build('Sleeves and held tools',(0,0,(1.32-slack)*h))
    arms.parent=torso;arms.location.z-=torso.location.z;arms['boroughGrip']=True
    for s in (-1,1):
        body(w,k,part=s);leg=w.build('Boot and stocking',(s*.11*h,0,.79*h));leg.parent=root;leg['gaitLeg']=s

def make(w,n,root):
    if 148<=n<=161:
        townsman(w,n,root);return
    if n<=138:architecture(w,n)
    elif n<=147:vehicles(w,n,root)
    elif n<=177:herbs(w,n)
    else:equipment(w,n)
    w.build('Fabric '+str(n)).parent=root

def streets(w):
    from districts import road
    lanes=[
      ([(-25,-36),(-22,-39.6),(-14,-39.9),(-6,-39.1),(3.4,-38.4),(7.2,-34.1),(8.6,-31)],1.8),
      ([(-15.9,-30),(-16.1,-33.8),(-15.5,-37.2),(-15,-39.8)],1.35),
      ([(-52,-30),(-52.3,-35.7),(-47,-37.4),(-42,-38.2),(-36,-37.6),(-30,-38.3),(-25,-36)],1.52),
      ([(-22.4,34),(-21.1,38.5),(-17.9,41.2),(-10,41.7),(-4,41.2),(3,41.7),(12,41.8),(19.4,41.3),(21.9,36.6),(23.9,32)],1.76),
      ([(51.2,4.4),(56,4.9),(62,5.1),(68.2,5.0),(75.9,5.1),(78.2,3.3)],2.1),
      ([(56,4.9),(57.4,2.4),(57.8,-1.4),(63.5,-1.6),(67.7,-1.1),(70.7,-.6),(76.5,-1.0)],1.63),
      ([(67.7,-1.1),(67.3,1.7),(68.2,5.0)],1.51)]
    for layer,(points,width) in enumerate(lanes):
        road(w,points,width,.043+layer*.0018,'c6b597')
    # Working yards: timber quay with pile heads, raised beds and low orchard fencing.
    from districts import channel
    for i in range(40):
        x=58.4+i*.48
        north=channel(x)[0]
        box(w,x,north+.42,.073,.47,1.05,.11,OAK[1+i%3],.009)
        if i%6==0:
            pillar(w,x,north-.05,-.39,1.02,.10,OAK[0])
            oval(w,(x,north-.05,.63),(.16,.16,.066),IRON)
    for x in (62.1,77.7):
        y=channel(x)[0]
        for j in range(6):box(w,x,y-j*.25,.20,1.54,.245,.15,OAK[(j+1)%4],.008)
        for u in (-.62,.62):pillar(w,x+u,y-1.24,-.54,1.02,.09,OAK[0])
    for x,y,length,width in [(-24.5,-36.6,3.8,1.75),(-8,-42.0,4.8,1.26),(3.7,40.0,5.8,1.42),(-44,-35.2,4.6,2.0)]:
        box(w,x,y,.054,length,width,.08,'9b8064',.03)
        for side in (-1,1):box(w,x,y+side*width/2,.16,length+.10,.12,.22,OAK[2])
    for x in (-46,-42,-38,-34,-30,-26):
        pillar(w,x,-42,.01,.85,.088,OAK[0])
        if x<-26:
            for z in (.37,.69):rod(w,(x,-42,z),(x+4,-42,z+.02),.054,OAK[2])
    return w.build('Lanes serving the four outer wards',ambient=False)

def rounds(n,site,yaw):
    roles=['paperDip','sheetCarrier','press','gild','cloister','herbBuyer','ringBell','sailStitch','chart','signal','pear','dairy','flowers','post']
    routes={149:[(-16,-38.7),(-14,-38.4),(-12.8,-38.3)],152:[(-13,41.6),(-15.6,41.4),(-17.5,41.5)],
            153:[(3.1,42.2),(2.5,41.7),(.8,41.8)],157:[(68.6,-.21),(67.4,-.84),(66.2,-.98)],
            159:[(-47.4,-30.6),(-48.3,-30.3),(-49.1,-30.2)],161:[(-.8,-39.1),(-2.4,-39.5),(-4.2,-39.7),(-6.3,-39.1)]}
    return dict(mode='borough',role=roles[n-148],heading=yaw,phase=(n-148)*1.73,points=[site,*routes.get(n,[])])

def planting(roots):
    # Connected beds and a second row of orchard trees use linked, editable meshes.
    patches=[(162,-24.6,-36.6,4,2,.83,.69), (163,-8,-42,5,1,.78,0),
             (165,2.2,40,2,1,.74,0),(166,3.8,40,2,1,.74,0),(167,5.3,40,2,1,.72,0),
             (175,-44,-35.2,4,2,.93,.72),(173,-39.2,-40.45,4,1,3.46,0)]
    copies=[]
    for n,cx,cy,columns,rows,dx,dy in patches:
        src=roots[n-118].children[0]
        for row in range(rows):
            for col in range(columns):
                obj=bpy.data.objects.new('Planting '+str(n),src.data);bpy.context.collection.objects.link(obj)
                obj.location=(cx+(col-(columns-1)/2)*dx,cy+(row-(rows-1)/2)*dy,.10)
                obj.rotation_euler.z=(row*7+col)*2.40;size=.83+.06*((col+row)%4);obj.scale=(size,)*3
                copies.append(obj)
    return copies
