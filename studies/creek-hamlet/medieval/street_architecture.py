"""Street silhouettes shaped by the work inside each building."""
from trades import *

COPPER=['629384','73a18f','84ac94','619488']
THATCH=['bea563','b59a58','c9b170','c2a566']
WHITE='e6dbc0'
WINE='9b4f47'

def cap(w,x,y,z,r,profile,cols,n=12):
    for a,b in zip(profile,profile[1:]):
        for j in range(n):
            pts=[(x+r*s*math.cos(k*TAU/n),y+r*s*math.sin(k*TAU/n),z+h)
                 for (s,h),k in [(a,j),(a,j+1),(b,j+1),(b,j)]]
            w.mesh(pts,[(0,1,2,3)],cols[(j+int(a[1]*5))%len(cols)])
        loft(w,[(x,y,z+a[1],r*a[0]+.025,r*a[0]+.025),(x,y,z+a[1]+.046,r*a[0]+.022,r*a[0]+.022)],cols[0],n,smooth=False)

def lean_roof(w,x,y,z,dx,dy,rise,cols):
    shingles=cols
    def point(u,t,offset):
        return (x+(u-.5)*dx,y+(t-.5)*dy,z+rise*t+offset)
    w.mesh([point(0,0,-.045),point(1,0,-.045),point(1,1,-.045),point(0,1,-.045)],[(0,1,2,3)],OAK[0])
    w.mesh([point(0,0,-.062),point(1,0,-.062),point(1,1,-.062),point(0,1,-.062)],[(3,2,1,0)],OAK[0])
    rows=max(4,round(math.hypot(dy,rise)/.36));cols=max(4,round(dx/.41))
    for j in range(rows):
        shift=.5*(j%2)
        for k in range(-1,cols):
            a=max(0,(k+shift)/cols);b=min(1,(k+1+shift)/cols)
            if b<=a:continue
            t=j/rows;end=(j+1.0)/rows
            c=palette(shingles)
            v=[point(a+.003,t,.052+j*.003),point(b-.003,t,.052+j*.003),point(b-.003,end,.020+j*.003),point(a+.003,end,.020+j*.003)]
            w.mesh(v,[(0,1,2,3)],c)
    box(w,x,y-dy/2,z,dx,.105,.13,OAK[1])

def balcony(w,x,y,z,width):
    box(w,x,y,z,width,1.0,.19,OAK[1])
    for i in range(round(width/.33)+1):
        u=x-width/2+i*width/round(width/.33);box(w,u,y-.44,z+.48,.055,.06,.88,OAK[2])
    for h in (.16,.92):box(w,x,y-.44,z+h,width+.12,.09,.09,OAK[1])
    for side in (-1,0,1):
        u=x+side*(width*.45);rod(w,(u,y+.49,z-.82),(u,y-.40,z-.08),.083,OAK[0],n=4)

def stall_canvas(w,x,y,z,width,depth,color,cream='e7d6ac'):
    for k in range(10):
        a=x-width/2+k*width/10;b=a+width/10
        col=color if k%5 in (0,1,2) else cream
        for j in range(5):
            t=j/5;v=(j+1)/5
            warp=lambda u:z-.27*u-.16*math.sin(math.pi*u)
            p=[(a,y-depth*t,warp(t)),(b,y-depth*t,warp(t)),(b,y-depth*v,warp(v)),(a,y-depth*v,warp(v))]
            p_under=[(px,py,pz-.016) for px,py,pz in p]
            w.mesh(p,[(3,2,1,0)],col)
            w.mesh(p_under,[(0,1,2,3)],col)
        front=y-depth;h=z-.27
        pts=[(a,front,h),(b,front,h),(b-.028,front,h-.12),((a+b)/2,front-.015,h-.19),(a+.028,front,h-.12)]
        pts_back=[(px,py+.015,pz) for px,py,pz in pts]
        w.mesh(pts,[(0,1,2,3,4)],col)
        w.mesh(pts_back,[(4,3,2,1,0)],col)
    for u in (x-width/2+.06,x+width/2-.06):
        rod(w,(u,y-depth,.04),(u,y-depth,z-.23),.047,OAK[2])
        rod(w,(u,y,z),(u,y-depth,z-.23),.035,OAK[1])

def open_shop(w,width,depth,eave,dy,wall):
    y=depth*.22
    box(w,0,y,eave*.50,width,depth*.52,eave,wall)
    for x in (-width*.46,0,width*.46):
        box(w,x,dy,eave/2,.19,.20,eave,OAK[0])
        rod(w,(x,dy,eave-.67),(x+(.55 if x<=0 else -.55),dy,eave),.082,OAK[1],n=4)
    box(w,0,dy,eave,width,.17,.22,OAK[1])

def guild(w):
    # A projecting meeting chamber bridges a recessed joiner's shop.
    shell(w,5.12,5.40,2.37,2.88,SLATE,STONE[1],False,False)
    box(w,.05,-.22,4.08,5.95,6.28,3.22,'ad7358')
    for j in range(4):
        x=-2.78+j*1.86
        box(w,x,-3.39,4.08,.18,.16,3.15,OAK[0])
        if j<3:
            for s in (-1,1):rod(w,(x+.92-s*.78,-3.46,2.56),(x+.92+s*.70,-3.46,4.10),.078,OAK[0],n=4)
            window(w,x+.94,-3.44,4.87,.87,1.19)
    for z in (2.55,4.22,5.62):box(w,.05,-.22,z,6.10,6.40,.16,OAK[1])
    for k in range(4):
        y=-3.20+k*1.94
        box(w,3.045,y,4.09,.13,.16,3.11,OAK[0])
        if k<3:
            window(w,y+.97,3.09,4.83,.91,.96,side=True)
            for side in (-1,1):
                rod(w,(3.11,y+.94-side*.76,2.63),(3.11,y+.94+side*.76,4.04),.071,OAK[1],n=4)
    for y in (-2.97,-2.06,-1.15,-.24,.67,1.58,2.49):
        box(w,2.99,y,2.51,.39,.15,.18,OAK[0])
    hip_roof(w,.05,-.22,5.65,6.42,6.72,2.30,SLATE)
    x=-2.42;y=-2.92
    loft(w,[(x,y,1.90,.17,.17),(x,y,2.63,.88,.88),(x,y,6.08,.86,.86)],'c78965',8,smooth=False)
    for h in (2.65,4.27,6.04):loft(w,[(x,y,h,.92,.92),(x,y,h+.1,.92,.92)],OAK[0],8,smooth=False)
    cap(w,x,y,6.16,1.08,[(1,0),(.70,.29),(.05,2.15)],COPPER,8)
    rod(w,(x,y,8.27),(x,y,8.52),.035,GOLD)
    balcony(w,.75,-3.80,2.58,2.65)
    table(w,.48,-2.82,1.88,.64,.81)
    for j in range(5):box(w,-1.34,-2.9+j*.13,.17+.07*j,1.19,.11,.13,OAK)

def bath(w):
    x=-.66;y=.35
    loft(w,[(x,y,0,2.24,2.14),(x,y,.27,2.31,2.20),(x,y,2.77,2.23,2.14)],'caa77c',10,smooth=False)
    cap(w,x,y,2.74,2.53,[(1,0),(.97,.19),(.84,.56),(.64,.91),(.28,1.15)],COPPER,10)
    loft(w,[(x,y,3.84,.69,.69),(x,y,4.62,.55,.55)],OAK[0],10,smooth=False)
    for j in range(5):loft(w,[(x,y,3.88+j*.14,.73,.73),(x,y,3.94+j*.14,.69,.69)],COPPER[2],10,smooth=False)
    cap(w,x,y,4.63,.87,[(1,0),(.78,.21),(.18,.61),(.04,.94)],COPPER,10)
    for j in range(10):
        a=j*TAU/10
        bend(w,[(x+s*2.53*math.cos(a),y+s*2.53*math.sin(a),h) for s,h in [(1,2.80),(.97,2.98),(.84,3.35),(.64,3.70),(.28,3.93)]],.018,'8aa58d',5)
    door(w,x,-1.76,0,.99,1.94)
    for xx in (-1.65,.38):leaded_lancet(w,xx,-1.71,1.02,.44,1.01)
    shed(w,1.86,.32,2.02,3.92,2.16,.62,THATCH,True)
    for yy in (-.72,1.12):bowl(w,1.8,yy,0,.61,.73,OAK[2])
    for j in range(3):box(w,-.67,-2.24-j*.23,.065*(3-j),1.62,.29,.13*(3-j),STONE)

def oast(w):
    shell(w,5.93,2.73,2.48,3.82,RED,'d3b290',True,False)
    for x,y,h in [(-1.75,-1.40,6.55),(1.37,-1.18,7.10)]:
        r=1.36
        loft(w,[(x,y,0,r,r),(x,y,.34,r+.09,r+.09),(x,y,3.75,r,r)],BRICK[0],20,smooth=False)
        for j in range(7):loft(w,[(x,y,.44+j*.46,r+.024,r+.024),(x,y,.48+j*.46,r+.024,r+.024)],'c58a68',20)
        # Broken courses reveal fired brick individually around each circular kiln.
        for course in range(12):
            for k in range(26):
                if (7*k+5*course)%13>3:continue
                a=(k+.5*(course%2))*TAU/26;b=a+.207
                z=.26+course*.276
                pts=[(x+(r+.022)*math.cos(u),y+(r+.022)*math.sin(u),h) for u,h in [(a,z),(b,z),(b,z+.225),(a,z+.225)]]
                w.mesh(pts,[(0,1,2,3)],BRICK[(k+course)%4])
        with placed(w,x,y-r+.025):
            box(w,0,0,1.06,.89,.12,1.69,OAK[0])
            for k in range(6):box(w,(k-2.5)*.115,-.079,1.03,.103,.076,1.48,OAK[k%3])
            for strap_z in (.53,1.45):box(w,0,-.13,strap_z,.82,.042,.065,IRON)
            arch(w,0,.04,0,.49,1.47,.35,1.99,.20,.11)
        cap(w,x,y,3.73,1.58,[(1,0),(.78,.49),(.31,1.62),(.23,1.86)],['754c42','8a5647','9a6351'],14)
        loft(w,[(x,y,5.53,.37,.38),(x,y,5.84,.41,.40),(x+.30,y,h-.28,.46,.35),(x+.61,y,h-.12,.25,.30)],WHITE,12,smooth=False)
        box(w,x+.62,y,h-.13,.22,.64,.23,SLATE[0])
        rod(w,(x-.40,y,h-.40),(x-.86,y,h-.30),.037,IRON)
    door(w,-.15,-1.43,0,.87,1.92);barrel(w,-.1,-2.23,0,.31,.79)

def forge(w):
    open_shop(w,4.9,4.42,2.67,-1.93,'897e6c')
    lean_roof(w,0,.04,2.71,5.32,4.77,1.30,SLATE)
    x=1.58;y=-1.21
    loft(w,[(x,y,.09,1.04,.88),(x,y,1.60,1.04,.88),(x,y,2.43,.76,.65),(x,y,3.74,.39,.34),(x,y,6.22,.32,.28)],'996952',4,smooth=False,phase=math.pi/4)
    for h in (5.94,6.16):box(w,x,y,h,.72,.67,.14,BRICK[1])
    box(w,x,y-.66,1.09,1.02,.11,.70,DARK)
    for j in range(9):oval(w,(x+(j%3-1)*.19,y-.73, .92+(j//3)*.12),(.13,.073,.10),['faac4e','dc6635','f5c668'][j%3],8)
    arch(w,x,y-.72,.52,.52,.63,.33,1.68,.10,.09)
    for j in range(3):
        xx=-1.57+j*.48;rod(w,(xx,1.1,2.22),(xx,1.12,.72),.045,IRON,n=6)
    box(w,-.84,-1.96,.38,.61,.51,.76,OAK[0])
    extrude(w,[(-1.48,.94),(-.50,1.02),(-.18,.99),(-.49,.81),(-1.12,.80)],-2.09,-1.80,IRON)
    bowl(w,-1.94,-1.66,0,.45,.44,OAK[1])

def row_homes(w):
    for j,(x,z,wall,tiles) in enumerate([(-2.72,4.15,'d5ad82',THATCH),(0,4.65,WHITE,SLATE),(2.72,3.89,'ba8e72',RED)]):
        y=(.12,-.22,.32)[j]
        with placed(w,x,y):
            shell(w,2.65,3.78,2.46,z,tiles,wall,j!=0,True)
            chimney(w,.87,.33,z-.05,.32);pot(w,.92,-2.15,0,.20,.36)
    rod(w,(-3.76,-2.19,2.31),(-.92,-2.33,2.26),.022,FLAX)
    for j in range(3):cloth(w,-3.59+j*.82,-2.24,2.28,.64,.7,[WHITE,FLAX,'b6bab0'][j])

def weavery(w):
    open_shop(w,5.38,4.68,2.87,-2.12,'c8ba96')
    for j in range(3):
        y=-2.38+j*1.66
        extrude(w,[(y,2.86),(y+1.62,2.86),(y+1.62,4.74+j*.34)],-2.73,2.73,'c6b48e',swap=True)
        lean_roof(w,0,y+.79,2.94,5.79,1.7,1.83+j*.34,PINE)
        for k in range(5):
            with placed(w,-2.13+k*1.06,y+1.68,angle=math.pi):window(w,0,0,3.54, .89,.83)
    for x in (-1.57,.97):
        frame(w,x,-1.69,1.58,2.32)
        for k in range(15):rod(w,(x-.66+k*.096,-1.69,.38),(x-.66+k*.096,-1.69,2.16),.014,FLAX,n=4)
        cloth(w,x-.64,-1.72,1.43,1.27,.87,BLUE if x<0 else WINE)
    cap(w,2.24,1.77,5.47,.39,[(1,0),(.18,.76)],SLATE,8)

def inn(w):
    # Off-centre coach passage with a gallery and a stair on its courtyard side.
    arcade(w,4.38,4.75,2.62,2)
    with placed(w,-.48,.30):shell(w,5.03,4.93,1.98,4.59,THATCH,'ecd7a8',True,False,2.62,False)
    balcony(w,-.41,-2.60,2.70,5.32)
    for x in (-2.21,-.63,.97):window(w,x,-2.30,3.65,.65,.91,shutters=True)
    with placed(w,2.62,1.07):shell(w,2.35,3.85,3.03,5.25,SLATE,'b08a6d')
    for j in range(11):box(w,2.34,-3.14+j*.25,.12+j*.227,1.07,.32,.20,OAK[2])
    sign(w,-2.71,-2.45,3.50,'deer')
    for x in (-2.51,1.75):rod(w,(x,-3.10,2.78),(x,-3.10,4.63),.069,OAK[0])
    lean_roof(w,-.40,-2.63,4.51,5.28,1.23,.30,RED)

def salt_store(w):
    box(w,0,.21,1.71,5.48,4.14,3.42,'baaba1')
    for x in (-2.56,2.56):
        for j in range(6):box(w,x,-1.88,.31+j*.52,.50,.43,.43,STONE[j%len(STONE)])
    roof(w,0,.21,3.43,4.58,5.97,1.64,SLATE,False)
    door(w,0,-1.91,.39,1.90,2.34)
    for j in range(4):box(w,0,-2.87+j*.25,.063+j*.09,2.02,.3,.12+j*.16,STONE[0])
    for x in (-1.97,1.97):leaded_lancet(w,x,-1.96,1.46,.42,1.10)
    # The cantilevered weighing loft shelters the high loading door.
    box(w,.57,-2.12,3.78,2.15,1.14,1.45,OAK[2])
    roof(w,.57,-2.12,4.49,2.39,1.58,.96,RED)
    for x in (-.28,1.42):rod(w,(x,-1.88,2.28),(x,-2.61,3.15),.092,OAK[0],n=4)
    rod(w,(.57,-2.67,4.14),(.57,-3.43,4.14),.08,OAK[0],n=4)
    bend(w,[(.57,-3.39,4.14),(.57,-3.39,2.32),(.64,-3.39,2.24)],.020,IRON)

def round_apse(w):
    x=0;y=3.23
    loft(w,[(x,y,0,1.94,2.17),(x,y,3.78,1.94,2.17)],STONE[1],8,smooth=False)
    cap(w,x,y,3.81,2.22,[(1,0),(.08,2.1)],SLATE,8)
    for x in (-1.75,-.86,.86,1.75):leaded_lancet(w,x,-3.815,1.28,.40,1.55)
    for x in (-2.48,2.48):
        for y in (-2.87,.02,2.84):
            extrude(w,[(x-.24,.06),(x+.24,.06),(x+.14,2.7),(x-.1,3.44)],y-.28,y+.28,STONE[0])

def wharf_house(w,i):
    if i==0:
        # Flushed brick counting house with a raised loading hood.
        shell(w,2.72,3.19,3.05,4.54,SLATE,BRICK[1],False)
        stepped(w,-1.69,2.90,3.03,4.82)
        window(w,.22,-1.81,3.55,.65,.76)
        stall_canvas(w,.20,-1.68,2.20,2.32,.66,WINE)
    elif i==1:
        box(w,0,0,1.12,2.75,2.84,2.24,'cfb48e')
        door(w,-.56,-1.48)
        box(w,0,-.23,3.22,3.28,3.58,1.94,'e4cda0')
        for x in (-1.52,-.04,1.50):
            box(w,x,-2.03,3.22,.13,.12,1.94,OAK[0])
        for x in (-.80,.77):window(w,x,-2.04,3.39,.78,.91,shutters=True)
        hip_roof(w,0,-.23,4.21,3.78,4.06,1.63,THATCH)
        balcony(w,0,-2.32,2.28,2.94)
    elif i==2:
        shell(w,2.55,3.04,3.43,4.91,PINE,'bc866e',True)
        with placed(w,1.0,-1.12):
            loft(w,[(0,0,2.14,.17,.17),(0,0,2.7,.70,.70),(0,0,4.38,.69,.69)],'be8d6e',8,smooth=False)
            cap(w,0,0,4.37,.83,[(1,0),(.53,.39),(.03,1.47)],COPPER,8)
    elif i==3:
        open_shop(w,2.89,3.06,2.28,-1.24,'b7926d')
        lean_roof(w,0,0,2.39,3.42,3.74,1.72,RED)
        for x in (-.95,-.21,.57):barrel(w,x,-.85,0,.32,.78)
    else:
        shell(w,2.66,3.23,3.13,4.70,SLATE,STONE[0],False,False)
        chimney(w,.96,.64,5.16,.48)
        stall_canvas(w,0,-1.72,2.28,2.55,.80,BLUE)

MAKERS={14:guild,15:row_homes,17:bath,19:inn,22:weavery,24:forge,27:oast,30:salt_store}

def dyer(w):
    # An open-sided working floor with two exposed vats and a masonry flue.
    with placed(w,-1.71,.73):shell(w,2.75,4,2.66,4.38,PINE,'c88771')
    for x in (-.24,2.79):box(w,x,.43,1.21,.15,.17,2.42,OAK[0])
    lean_roof(w,1.24,1.41,2.42,3.55,2.88,1.12,THATCH)
    for x,shade in ((-.11,WINE),(1.91,BLUE)):
        bowl(w,x,-.62,0,.71,.89,OAK[2]);loft(w,[(x,-.62,.78,.58,.58),(x,-.62,.80,.58,.58)],shade,18)
    chimney(w,-2.56,1.31,5.74,.59)
    for x in (-1.93,2.58):box(w,x,-1.98,1.42,.11,.11,2.84,OAK[0])
    rod(w,(-1.93,-1.98,2.76),(2.58,-1.98,2.76),.036,OAK[0])
    for j,c in enumerate((WINE,MADDER,BLUE,'b29355')):cloth(w,-1.76+j*1.02,-1.98,2.71,.85,1.10+.18*(j%2),c)

def wheelwright(w):
    with placed(w,-1.23,1.07):shell(w,2.79,3.13,2.74,5.44,RED,'ce9b68')
    shed(w,.46,-.80,4.55,3.28,2.29,.69,THATCH,hip=True)
    for x,y,r in [(-1.35,-1.91,.77),(.81,-.38,.94),(1.63,-.55,.69)]:
        wheel(w,x,y,r,r)
    table(w,.13,-1.65,1.45,.64,.69)
    for j in range(9):rod(w,(-.53+j*.14,-1.73,.79),(-.53+j*.14,-1.31,.83),.041,OAK[2],n=6)

def stable(w):
    # Low open stalls tucked against the loft, visible from the road.
    open_shop(w,7.92,3.9,2.37,-1.79,'95765a')
    hip_roof(w,0,.05,2.42,8.57,4.41,1.62,THATCH)
    with placed(w,-2.21,.06):shell(w,2.41,3.83,3.05,5.31,THATCH,OAK[2],True)
    door(w,-2.18,-2.00,1.83,.97,1.03)
    for x in (-.70,.96,2.62):
        for j in range(5):box(w,x+(j-2)*.22,-1.81,.58,.20,.10,1.10,OAK[j%4])
        table(w,x,-2.03,1.18,.36,.62)
        for j in range(8):rod(w,(x-.43+j*.12,-2.06,.63),(x-.39+j*.12,-2.03,.84+(j%3)*.04),.046,THATCH,n=5)

def surgery(w):
    with placed(w,-1.04,.38):shell(w,2.94,3.70,2.48,4.13,THATCH,'dfcca3')
    x=1.0;y=.34
    loft(w,[(x,y,.05,1.21,1.30),(x,y,2.69,1.20,1.30)],'cab699',8,smooth=False)
    cap(w,x,y,2.72,1.47,[(1,0),(.77,.32),(.10,1.62)],PINE,8)
    chimney(w,-1.93,.73,5.12,.39)
    for j in range(4):
        xx=-1.81+j*.84;pot(w,xx,-2.18,0,.27,.46)
        for k in range(5):
            a=k*2.4;rod(w,(xx,-2.18,.35),(xx+.15*math.cos(a),-2.18+.14*math.sin(a),.68+(k%3)*.11),.025,LEAF,n=5)
            oval(w,(xx+.15*math.cos(a),-2.18+.14*math.sin(a),.68+(k%3)*.11),(.12,.085,.11),['89965c','a79bb3','afb181'][k%3],8)

MAKERS.update({21:dyer,25:wheelwright,36:surgery,37:stable})

def water_mill(w,root=None):
    # Millstones on a raised masonry floor, grain loft and cantilevered hoist above the wheel.
    with placed(w,-.92,.42):shell(w,3.87,4.80,2.15,2.64,SLATE,STONE[1],False,False)
    with placed(w,-.91,.31):shell(w,4.09,4.51,1.94,4.86,SLATE,'b49b79',True,True,2.18,False)
    balcony(w,-.90,-2.29,2.33,3.84)
    door(w,-.91,-2.03,2.31,.87,1.69)
    for x in (-2.47,.70):box(w,x,-2.61,3.37,.113,.14,2.0,OAK[0])
    lean_roof(w,-.94,-2.30,4.36,3.82,1.09,.36,THATCH)
    rotor=Workshop(w.material) if root else w
    waterwheel(rotor,1.90,.11,1.56,1.48)
    if root:
        axle=rotor.build('River wheel',(1.90,.11,1.56));axle.parent=root;axle['wardMotion']='riverWheel'
    for x in (1.35,2.43):box(w,x,-.03,.15,.15,6.66,.28,STONE[1])
    box(w,-.74,-2.20,5.40,1.34,1.14,1.26,OAK[2]);roof(w,-.74,-2.20,5.98,1.63,1.43,.90,SLATE)
    rod(w,(-.74,-2.63,5.7),(-.74,-3.42,5.7),.088,OAK[0])
    rod(w,(-.74,-3.34,5.64),(-.74,-3.34,1.29),.022,FLAX)
    sack(w,-.74,-3.34,.73,(.24,.26,.58));sack(w,-1.94,-2.83,.09,(.26,.22,.52))

def fullery(w,root=None):
    with placed(w,-1.60,.86):shell(w,3.28,3.8,2.91,5.72,RED,'d8bf95',True)
    open_shop(w,5.38,3.0,2.19,-1.61,'9f997e')
    lean_roof(w,-.22,-.62,2.19,5.82,2.43,.79,PINE)
    for k in range(3):
        x=-1.06+k*.62;rod(w,(x,-.2,2.08),(x,-1.80,.70),.11,OAK[0]);box(w,x,-1.81,.70,.33,.45,.41,OAK[2])
    rotor=Workshop(w.material) if root else w
    waterwheel(rotor,2.66,.25,1.13,1.08)
    if root:
        axle=rotor.build('River wheel',(2.66,.25,1.13));axle.parent=root;axle['wardMotion']='riverWheel'
    for x in (2.13,3.18):box(w,x,.03,.10,.13,5.81,.24,STONE[0])
    cloth(w,-2.42,-1.71,1.86,.83,.92,'d1c8a8')

def smokehouse(w):
    open_shop(w,4.31,3.58,2.20,-1.55,'847663')
    lean_roof(w,0,.05,2.23,4.75,3.94,.89,PINE)
    x=.83;y=.28
    box(w,x,y,2.29,1.95,2.24,4.55,'735e4e')
    for j in range(7):
        h=3.35+j*.245
        for sign in (-1,1):
            box(w,x,y+sign*1.14,h,2.08,.105,.14,OAK[1]);box(w,x+sign*1.03,y,h,.11,2.31,.14,OAK[1])
    hip_roof(w,x,y,5.05,2.38,2.62,.81,SLATE)
    for x in (-1.49,-.03):
        frame(w,x,-1.93,1.33,1.95)
        for j in range(6):oval(w,(x-.5+j*.2,-1.95,1.55),(.072,.048,.25),'a6a697',10)
    barrel(w,1.60,-1.50,0,.32,.78)

def merchant_court(w):
    with placed(w,-1.71,.49):shell(w,3.76,6.23,3.96,6.68,RED,BRICK[1],False)
    stepped(w,-2.76,3.89,4.0,6.70)
    with placed(w,1.45,2.01):shell(w,3.11,2.91,2.70,4.31,SLATE,WHITE,True,False)
    x=2.70;y=-1.60
    loft(w,[(x,y,.03,.87,.87),(x,y,.38,1.02,1.02),(x,y,5.78,.87,.87)],'bd987b',8,smooth=False)
    for z in (2.05,4.58,5.61):loft(w,[(x,y,z,.92,.92),(x,y,z+.12,.92,.92)],STONE[1],8,smooth=False)
    for z in (1.79,3.29,4.75):leaded_lancet(w,x,y-.82,z,.32,.71)
    cap(w,x,y,5.76,1.18,[(1,0),(.80,.28),(.49,.94),(.01,2.12)],PINE,8)
    arch(w,.87,-2.64,0,.82,1.48,.54,2.33,.41,.14)
    box(w,-.16,-2.63,1.15,.49,.46,2.3,STONE[1])
    table(w,1.28,.33,1.48,.66,.80);pot(w,1.07,.30,.85,.16,.31)
    stall_canvas(w,-1.72,-2.80,2.23,2.42,.85,WINE)

def jetties(w):
    for j,(x,dy,c) in enumerate([(-1.56,0,'cdac80'),(1.38,.31,'b89986')]):
        with placed(w,x,dy):
            box(w,0,0,1.03,2.54,3.45,2.06,STONE[1]);door(w,-.58,-1.77)
            with placed(w,0,-.24):shell(w,2.88,3.97,1.72,3.65-j*.48,SLATE if j else RED,c,True,True,2.10,False)
            for side in (-1,1):
                rod(w,(side*.98,-1.70,1.70),(side*.98,-2.18,2.10),.084,OAK[0],n=4)
                window(w,side*.68,-2.33,3.11,.73,.84,shutters=True)
            window(w,0,-2.30,4.03,.47,.56)
    chimney(w,-.59,.82,5.61,.38)

MAKERS.update({20:fullery,28:water_mill,31:smokehouse,33:merchant_court,34:jetties})
