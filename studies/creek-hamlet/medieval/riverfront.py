from architecture import *
from transport import barrel

def bank(x):
    return -4.70+.38*math.sin(x*.33)+.19*math.sin(x*.63)

def lawn(w,x,y,rx,ry):
    for j in range(round(rx*ry*4)):
        a=rng.uniform(0,TAU);rr=math.sqrt(rng.random())
        px=x+rx*rr*math.cos(a);py=y+ry*rr*math.sin(a)
        for i in range(3):
            dx=rng.uniform(-.045,.045);dy=rng.uniform(-.045,.045);h=rng.uniform(.08,.19)
            w.mesh([(px+dx-.025,py+dy,.029),(px+dx+.025,py+dy,.029),(px+dx+.032,py+dy+.015,h)],[(0,1,2)],rng.choice(['849656','839757','a1ab68']))
        if j%7==0:oval(w,(px,py,.11),(.035,.035,.03),rng.choice(['d8b851','dacb9c','a28589']),7)

def tree(w,x,y,ht):
    trunk='80735a';scale=ht/3.4
    rod(w,(x,y,0),(x+.024,y,ht*.69),.13*scale,trunk,.064*scale,12)
    leaf=rng.choice([['648051','78905a','82975d','91a269'],['73884e','829a53','96a562','9eae6f'],['627e5a','779268','8a9d72','93a675']])
    for j in range(12):
        a=j*2.4;r=scale*(1-j/16)*.77
        xx=x+math.cos(a)*r;yy=y+math.sin(a)*r;zz=ht*(.54+j*.031)
        if j%3==0:rod(w,(x,y,ht*.32),(xx,yy,zz),.067*scale,trunk,.028*scale)
        # Irregular lobed crowns retain a clean broad silhouette from town height.
        rings=[]
        for k in range(9):
            t=k/8;rr=(math.sin(t*math.pi)*.96+.025)*(.54+.09*rng.random())*scale
            rings.append((xx+.07*t,yy,zz+(t-.45)*scale*1.19,rr,rr*.88))
        loft(w,rings,leaf[min(3,j//3)],16,.08,True,phase=j*.1)

def paving(w,x,y,dx,dy,palette_,cell=.59):
    box(w,x,y,.007,dx,dy,.07,'b5a58d')
    rows=max(1,round(dy/(cell*.72)));cols=max(1,round(dx/cell))
    for j in range(rows):
        for i in range(-1,cols):
            left=max(0,i+.5*(j%2));right=min(cols,i+1+.5*(j%2))
            if right-left<.05:continue
            # Flat tops carry tile joints with a small chamfer; just one polygon per sett.
            x0=x-dx/2+left*dx/cols+.014;x1=x-dx/2+right*dx/cols-.014
            y0=y-dy/2+j*dy/rows+.012;y1=y-dy/2+(j+1)*dy/rows-.012;t=.038
            pts=[(x0+t,y0),(x1-t,y0),(x1,y0+t),(x1,y1-t),(x1-t,y1),(x0+t,y1),(x0,y1-t),(x0,y0+t)]
            w.mesh([(a,b,.052) for a,b in pts],[tuple(range(8))],rng.choice(palette_))

def townhouse(w,variant):
    width,depth,base,rise=[(2.75,3.15,4.05,1.51),(3.25,2.75,3.79,1.64),(2.65,3.20,3.88,1.40)][variant]
    col=['d5c59f','c88867','dac8a2'][variant]
    box(w,0,0,base/2,width,depth,base,col)
    extrude(w,[(-width/2,base),(width/2,base),(0,base+rise)],-depth/2,depth/2,col)
    roof(w,0,0,base,width+.45,depth+.52,rise+.12,[SLATE,RED,PINE][variant])
    for z in (.24,2.17,base):box(w,0,0,z,width+.09,depth+.085,.11,OAK[1])
    for x in (-width*.47,0,width*.47):
        box(w,x,-depth/2-.03,base/2,.105,.105,base,OAK[1])
    for x in (-width*.25,width*.25):
        window(w,x,-depth/2-.06,base-.59,.51,.71,shutters=variant!=1)
    window(w,0,-depth/2-.045,base+.43,.42,.49)
    window(w,-.15,width/2,base-.60,.54,.64,side=True)
    for xx in (-width*.23,width*.23):window(w,xx,depth/2+.12,base-.59,.45,.65)
    for yy in (-depth*.26,depth*.26):window(w,yy,-width/2-.13,base-.63,.46,.68,side=True)
    box(w,-width*.24,-depth/2-.085,1.02,.78,.16,2.00,OAK[0])
    window(w,width*.22,-depth/2-.05,1.01,.60,.58)
    box(w,width*.27,.84,base+rise*.67,.37,.38,1.38,BRICK[0])
    box(w,width*.27,.84,base+rise*.67+.67,.44,.45,.13,BRICK[1])

def land(w):
    # Two independent banks. The site is a cutaway of a settled river valley.
    xs=[-14+i*.5 for i in range(57)]
    for a,b in zip(xs,xs[1:]):
        for near in (False,True):
            def ends(x):
                f=bank(x)
                return (-13.4,f-4.95) if near else (f,9.1)
            a0,a1=ends(a);b0,b1=ends(b)
            w.mesh([(a,a0,0),(b,b0,0),(b,b1,0),(a,a1,0)],[(0,1,2,3)],'9ba477')
            for ya,yb in [(a0,b0),(a1,b1)]:
                v=[(a,ya,0),(b,yb,0),(b,yb,-.21),(a,ya,-.21),(b,yb,-.83),(a,ya,-.83)]
                w.mesh(v,[(0,1,2,3)],'93a073');w.mesh(v,[(3,2,4,5)],'b49b70')
        yl,yr=bank(a),bank(b)
        w.mesh([(a,yl-5,-.38),(b,yr-5,-.38),(b,yr,-.38),(a,yl,-.38)],[(0,1,2,3)],'589b9a')
    for xx in (-14,14):
        for y0,y1 in ((-13.4,bank(xx)-4.95),(bank(xx),9.1)):
            w.mesh([(xx,y0,0),(xx,y1,0),(xx,y1,-.83),(xx,y0,-.83)],[(0,1,2,3)],'b49b70')
    for i in range(270):
        x=rng.uniform(-13.8,13.8);y=bank(x)-rng.uniform(.06,4.86)
        rad=rng.uniform(.10,.44);yy=rng.uniform(.015,.043)
        w.mesh([(x-rad,y,-.369),(x-.1*rad,y+yy,-.369),(x+rad,y+.012,-.369),(x+.1*rad,y-yy*.6,-.369)],[(0,1,2,3)],rng.choice(['75abab','81b2aa','689f9e']))
    stone=['c7b89b','c8baa2','d2c3a8','cdbea5','c2b39b']
    paving(w,-.5,.03,12.2,5.2,stone,.72)
    paving(w,-7.73,1.43,2.55,11.1,stone,.69)
    paving(w,-7.73,-11.84,2.55,3.05,stone,.70)
    paving(w,7.60,-1.71,4.35,2.30,stone,.62)
    for x in (-4.0,3.15):
        for y in (-2.29,2.24):
            for d in (-.33,.33):box(w,x+d,y,.235,.14,.27,.43,OAK[1])
            box(w,x,y,.45,1.05,.35,.095,OAK[2])
    # Quay stone coping, bollards, mooring rings, piles and short landing.
    for i in range(20):
        x=4.3+i*.43;y=bank(x)
        box(w,x,y,-.21,.445,.52,.73,STONE[1])
        box(w,x,y,.13,.44,.59,.09,STONE)
    for i in range(16):box(w,5.75+i*.31,-5.19,.015,.295,1.23,.11,OAK)
    for x in (5.65,7.26,9.95):
        for y in (-4.74,-5.75):
            rod(w,(x,y,-.70),(x,y,.29),.087,OAK[0],n=10)
            loft(w,[(x,y,.22,.09,.09),(x,y,.25,.09,.09)],'a7936d',12)
    for x,y in [(6.1,-3.79),(6.74,-3.77),(10.25,-3.66)]:barrel(w,x,y,.07)
    for x,y in [(-11.25,-10.62),(-9.5,7.72),(-11.72,5.1),(11.71,7.31),(12.3,5.76),(3.0,7.96),(5.5,7.92),(-12.04,-1.3),(12.72,-.85)]:
        tree(w,x,y,rng.uniform(2.16,3.25))
    for xx,yy,rx,ry in [(-10.9,4.9,2.3,2.2),(-11,-10.8,1.4,.9),(2.9,-11.8,3.9,1),(-1.0,-3.70,4.1,.49),(11.8,6.5,1.4,1.8),(3.8,7.6,2.9,.95)]:
        lawn(w,xx,yy,rx,ry)
    # A narrow garden wall defines the far edge of the square.
    for i in range(15):
        x=-4.1+i*.49
        box(w,x,8.2,.22,.49,.34,.44,STONE)
        box(w,x,8.2,.45,.50,.39,.08,STONE[2])
    # The cloth merchant faces into the square from a striped canvas counter.
    x,y=1.96,1.77
    for xx in (-.89,.89):
        for yy in (-.43,.43):rod(w,(x+xx,y+yy,.06),(x+xx,y+yy,1.99+.22*(yy+.43)),.042,OAK[0],n=10)
    for j in range(8):
        x0=x-.99+j*.2475;x1=x0+.2475
        pts=[(x0,y-.56,2.01),(x1,y-.56,2.01),(x1,y+.53,2.31),(x0,y+.53,2.31),(x1,y-.56,1.87),(x0,y-.56,1.87)]
        w.mesh(pts,[(0,1,2,3),(0,5,4,1)],'be8b64' if j%2 else 'eee0bb')
    box(w,x,y,.82,1.81,.65,.115,OAK[2])
    for xx in (-.68,.68):
        for yy in (-.20,.20):box(w,x+xx,y+yy,.42,.085,.085,.78,OAK[0])
    for j,c in enumerate(['748899','a95d48','a99a69']):
        rod(w,(x-.55+j*.44,y-.11,.97),(x-.55+j*.44,y+.22,.97),.11,c,n=16)
    # A worn towpath, changing reed clumps and exposed stones soften the near bank.
    path=['b6aa85','b6a885','bbae89']
    for j in range(52):
        xa=-14+j*28/52;xb=xa+28/52
        def centre(xx):return bank(xx)-6.66-.27*math.sin(xx*.51)
        if -9.18<xa<-6.28:continue
        w.mesh([(xa,centre(xa)-.32,.018),(xb,centre(xb)-.32,.018),(xb,centre(xb)+.32,.018),(xa,centre(xa)+.32,.018)],[(0,1,2,3)],path[j%3])
    for j in range(96):
        x=rng.uniform(-13.7,13.7)
        if -9.05<x<-6.44:continue
        near=j%3!=0
        if not near and x>4:continue
        y=bank(x)-(4.94 if near else .02)
        scale=rng.uniform(.11,.32)
        if j%4==0:
            oval(w,(x,y,-.11),(scale*1.47,scale,scale*.70),rng.choice(['96977e','ada68e','9f9d80']),12)
        else:
            for i in range(6):
                dx=rng.uniform(-scale,scale);dy=rng.uniform(-.13,.13);h=rng.uniform(.17,.46)
                rod(w,(x+dx,y+dy,-.19),(x+dx*1.5,y+dy*1.5,h),.016,'8d9659',.006,5)
                if i%3==0:rod(w,(x+dx*1.5,y+dy*1.5,h-.065),(x+dx*1.5,y+dy*1.5,h+.045),.022,'92754f',n=7)
    for x,y in [(-9.8,-1.72),(4.73,2.29),(7.32,-3.33)]:
        rod(w,(x,y,.07),(x,y,2.12),.055,OAK[0],.044,8)
        rod(w,(x,y,2.13),(x+.28,y,2.13),.036,IRON)
        box(w,x+.26,y,1.89,.153,.146,.234,'d6aa63')
        for h in (1.76,2.03):box(w,x+.26,y,h,.19,.18,.05,IRON)
    for j in range(10):
        x=10.5+j*.30;y=-5.6
        box(w,x,y,-.12,.28,.94,.12,OAK)
    for j in range(6):
        x=rng.uniform(-2.0,1.0);y=bank(x)-5.6-rng.uniform(0,.65)
        for i in range(8):
            offset=rng.uniform(-.24,.24)
            oval(w,(x+offset,y+rng.uniform(-.15,.15),.16),(.22,.20,.18),rng.choice(['829358','758957','92a068']),12)
