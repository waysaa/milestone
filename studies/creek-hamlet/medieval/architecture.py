from meshcraft import *

def roof(w,x,y,wall,width,length,rise,tiles,along_y=True,eave_gap=0):
    half=width/2
    def pos(u,v,z):return (x+u,y+v,z) if along_y else (x+v,y+u,z)
    def faced(vertices,faces,shade,side):
        # Mirroring a slope or turning the ridge across the lot changes its winding.
        w.mesh(vertices,[tuple(reversed(f)) for f in faces] if (side<0)==along_y else faces,shade)
    rows=max(4,round(math.hypot(half,rise)/.37));cols=max(4,round(length/.45))
    for side in (-1,1):
        # Two solid slopes preserve open gables and present a real soffit from below.
        def slope(v,t,h):return pos(side*(half*(1-t)),v,wall+rise*t+h)
        board=[slope(v,t,h) for h in (0,-.07) for v,t in
               ((-length/2,0),(length/2,0),(length/2,1),(-length/2,1))]
        faced(board,[(0,1,2,3),(7,6,5,4),(1,0,4,5),(2,1,5,6),(0,3,7,4)],DARK,side)
        for r in range(rows):
            for j in range(-1,cols):
                left=max(0,(j+.5*(r%2))/cols);right=min(1,(j+1+.5*(r%2))/cols)
                if left>=right:continue
                v0=(left-.5)*length+.008;v1=(right-.5)*length-.008
                a=max((r+.008)/rows,eave_gap/half);b=(r+1-.008)/rows
                lip=.055+rng.uniform(-.012,.012)
                chamfer=min(.035,(v1-v0)*.20)
                pts=[(v0+chamfer,a,lip),(v1-chamfer,a,lip),(v1,a+.010,lip),(v1,b,.03),(v0,b,.03),(v0,a+.010,lip)]
                top=[slope(*p) for p in pts]
                buried=[slope(v,t,-.018) for v,t,_ in pts]
                faced(top+buried,[tuple(range(6)),*[(j,i,i+6,j+6) for i in range(6) for j in [(i+1)%6]]],palette(tiles),side)
    rod(w,pos(0,-length/2-.035,wall+rise+.05),pos(0,length/2+.035,wall+rise+.05),.092,tiles[1],n=10)
    for v in (-length/2,length/2):
        for side in (-1,1):rod(w,pos(side*half,v,wall-.02),pos(0,v,wall+rise),.075,OAK[2],n=4)

def window(w,x,y,z,width,height,side=False,shutters=False):
    def board(u,d,h,du,dd,dh,c):
        if side:box(w,y+d,x+u,z+h,dd,du,dh,c,.012)
        else:box(w,x+u,y+d,z+h,du,dd,dh,c,.012)
    out=1 if side else -1
    board(0,0,0,width+.17,.12,height+.18,'a58e70')
    board(0,out*.075,0,width,.05,height,GLASS)
    for u in (-.48,0,.48):board(width*u,out*.112,0,.05,.055,height+.02,OAK[0])
    for h in (-.5,0,.5):board(0,out*.12,height*h,width+.07,.055,.055,OAK[0])
    board(0,out*.12,-height*.55,width+.27,.23,.085,STONE[1])
    if shutters:
        for sign in (-1,1):
            board(sign*width*.77,out*.032,0,width*.41,.07,height,'a85d3b')
            for h in (-.32,.32):board(sign*width*.77,out*.079,h*height,width*.4,.03,.055,DARK)

def masonry(w,x,y,z,width,height,rows):
    for row in range(rows):
        step=.65
        for i in range(-1,math.ceil(width/step)):
            a=max(0,(i+.5*(row%2))*step);b=min(width,(i+1+.5*(row%2))*step)
            if b-a<.07:continue
            if rng.random()<.54:
                box(w,x-width/2+(a+b)/2,y,z+(row+.5)*height/rows,b-a-.027,.035,height/rows-.023,STONE,.012)

def arch(w,x,y,bottom,half,spring,rise,top,depth,trim=.19,steps=15):
    # Vault, spandrels and individual radial voussoirs share the same intrados.
    y0,y1=y-depth/2,y+depth/2
    for i in range(steps):
        a=math.pi*i/steps;b=math.pi*(i+1)/steps
        def pt(t,off):return (x+(half+off)*math.cos(t),bottom+spring+(rise+off)*math.sin(t))
        p,q=pt(a,0),pt(b,0)
        extrude(w,[p,q,(q[0],top),(p[0],top)],y0,y1,STONE[0])
        for edge in (y0-.056,y1-.052):
            extrude(w,[pt(a+.007,0),pt(b-.007,0),pt(b-.007,trim),pt(a+.007,trim)],edge,edge+.11,STONE)
    for sign in (-1,1):
        for row in range(max(1,round(spring/.33))):
            dh=spring/max(1,round(spring/.33))
            box(w,x+sign*(half+trim*.5),y,bottom+(row+.5)*dh,trim,depth+.09,dh-.012,STONE,.015)

def town_hall(w):
    # Long arcade, stepped gables and an identifiable offset bell tower.
    for i in (-1,0,1):
        arch(w,i*2.36,0,0,.96,1.10,.91,2.55,3.72,.20)
    for x in (-3.54,-1.18,1.18,3.54):
        box(w,x,0,1.29,.43,3.72,2.58,STONE[2])
        for y in (-1.87,1.87):
            box(w,x,y,.13,.62,.45,.26,STONE[0]);box(w,x,y,1.14,.56,.38,.18,STONE[1])
    box(w,0,0,3.41,7.35,3.88,1.85,PLASTER)
    masonry(w,0,-1.955,2.59,7.33,1.65,5)
    for z in (2.58,4.31):box(w,0,0,z,7.55,4.04,.15,STONE[1])
    for x in (-2.4,0,2.32):
        for off in (-.35,.35):window(w,x+off,-2.03,3.52,.52,.99)
    roof(w,0,0,4.34,4.35,7.55,2.05,RED,False)
    for xx in (-3.72,3.72):
        for i in range(-3,4):
            height=2.30-abs(i)*.53
            box(w,xx,i*.56,4.34+height/2,.22,.57,height,PLASTER)
            box(w,xx,i*.56,4.34+height,.32,.64,.13,STONE[1])
    for side in (-1,1):
        for y in (-.57,.57):
            window(w,y,side*3.83,3.48,.58,.86,side=True)
        for h in (2.55,4.34):box(w,side*3.78,0,h,.15,3.96,.15,STONE[1])
    for x in (-1.75,.65):
        box(w,x,-1.39,5.1,.68,.61,.56,PLASTER)
        roof(w,x,-1.39,5.32,.92,.91,.56,RED);window(w,x,-1.72,5.08,.36,.36)
    x,y=3.54,-.68
    box(w,x,y,3.45,1.55,1.63,6.90,STONE[2])
    masonry(w,x,y-.83,.1,1.51,6.68,19)
    for z in (2.54,4.35,6.55,6.87,8.06):box(w,x,y,z,1.75,1.82,.14,STONE[1])
    for u in (-.64,.64):
        for v in (-.66,.66):box(w,x+u,y+v,7.42,.22,.22,1.08,STONE[2])
    for offset in (-.66,.66):
        arch(w,x,y+offset,6.89,.50,.59,.45,8.02,.17,.105,12)
        start=len(w.verts)
        arch(w,0,0,6.89,.50,.59,.45,8.02,.17,.105,12)
        for vi in range(start,len(w.verts)):
            vx,vy,vz=w.verts[vi];w.verts[vi]=(x+offset-vy,y+vx,vz)
    for off in (-.3,.3):window(w,x+off,y-.85,5.78,.20,.62)
    loft(w,[(x,y,7.05,.37,.37),(x,y,7.14,.36,.36),(x,y,7.27,.24,.24),(x,y,7.48,.20,.20),(x,y,7.55,.10,.10)],'80603a',24)
    rod(w,(x,y,7.5),(x,y,8),.035,IRON)
    loft(w,[(x,y,8.06,1.40,1.40),(x,y,8.27,1.07,1.07),(x,y,9.32,.15,.15),(x,y,9.54,.05,.05)],'68988c',4,0,False,math.pi/4)
    oval(w,(x,y,9.61),(.095,.095,.12),GOLD)
    box(w,4.40,-.45,2.36,.89,.87,1.26,PLASTER)
    box(w,4.41,-.907,2.28,.49,.05,1.01,OAK[0])
    roof(w,4.40,-.47,2.99,1.14,1.32,.54,RED)
    for i in range(8):box(w,4.45,-2.56+i*.27,(i+1)*.105,.84,.29,(i+1)*.21,STONE)
    # Coloured guild pennant and small striped awnings under the stone arcades.
    px=-3.64
    rod(w,(px-.32,-1.98,3.95),(px+.32,-1.98,3.95),.032,OAK[0])
    w.mesh([(px-.21,-2,3.91),(px+.21,-2,3.91),(px+.20,-2.02,3.14),(px,-2.03,3.32),(px-.20,-2.02,3.14)],[(0,1,2,3,4)],'a64d3d')
    for xx in (-2.38,.0):
        for j in range(5):
            u=xx-.63+j*.25
            w.mesh([(u,-1.39,1.64),(u+.25,-1.39,1.64),(u+.25,-2.08,1.43),(u,-2.08,1.43)],[(0,1,2,3)],'dac9a6' if j%2 else 'e6dbbc')
    for x in (-2.55,.1):
        box(w,x,-1.37,.74,1.32,.58,.12,OAK)
        for off in (-.51,.51):box(w,x+off,-1.36,.36,.09,.43,.73,OAK)
        for i in range(3):oval(w,(x-.33+i*.32,-1.37,.87),(.16,.12,.085),'ca9452')

def gate_tower(w, x, y):
    # The battered foot, occupied shaft and corbelled upper chamber each have a
    # distinct profile. Keep the masonry courses at a human scale throughout.
    profile = [(0, 1.63), (.32, 1.63), (.90, 1.43), (7.05, 1.43),
               (7.42, 1.62), (8.70, 1.62), (8.83, 1.70)]
    loft(w, [(x, y, z, r, r) for z, r in profile], STONE[0], 40, smooth=False)

    def radius(z):
        for (z0, r0), (z1, r1) in zip(profile, profile[1:]):
            if z <= z1:
                return r0 + (r1-r0)*(z-z0)/(z1-z0)
        return profile[-1][1]

    def polar(angle, r, z):
        return (x + r*math.cos(angle), y + r*math.sin(angle), z)

    for row in range(28):
        bottom = row*.31 + .012
        top = bottom + .29
        for i in range(18):
            start = TAU*(i + .5*(row % 2))/18
            end = start + TAU/18 - .009
            # Two segments per block follow the curvature of the shaft.
            corners = [polar(angle, radius(z)+.032, z)
                       for z in (bottom, top) for angle in (start, (start+end)/2, end)]
            w.mesh(corners, [(0,1,4,3),(1,2,5,4)], palette(STONE))

    for z, r in [(.34, 1.65), (4.54, 1.49), (7.40, 1.65), (8.70, 1.69)]:
        loft(w, [(x,y,z-.07,r,r), (x,y,z+.06,r,r)], STONE[2], 40, smooth=False)
    for j in range(16):
        angle = j*TAU/16
        loft(w, [(*polar(angle, rad, z), half, half)
                 for rad, z, half in [(1.43,6.87,.085),(1.52,7.18,.14),(1.55,7.35,.15)]],
             STONE[1], 4, smooth=False, phase=angle+math.pi/4)

    # Deep jambs and a stone lintel make the upper chamber legible at town zoom.
    for sill, height, width, count in [(3.05,.63,.17,5),(5.53,.96,.29,6),(7.58,.79,.44,8)]:
        r = radius(sill)+.064
        for j in range(count):
            angle = -math.pi/2 + j*TAU/count
            def opening(u, z, extra=0):
                px,py,_ = polar(angle, r+extra, z)
                return (px-u*math.sin(angle),py+u*math.cos(angle),z)
            peak = sill+height
            outline = [(-width/2,sill),(width/2,sill),(width/2,peak-.16),(0,peak),(-width/2,peak-.16)]
            w.mesh([opening(u,z) for u,z in outline], [tuple(range(5))], DARK)
            for side in (-1,1):
                u = side*(width/2+.04)
                rod(w,opening(u,sill),opening(u,peak-.14),.045,STONE[2],n=4)
                rod(w,opening(u,peak-.14),opening(0,peak+.045),.055,STONE[2],n=4)
            rod(w,opening(-width/2-.08,sill,.025),opening(width/2+.08,sill,.025),.055,STONE[1],n=4)

    # A flared slate skirt terminates a mostly masonry tower.
    roof_base, roof_height, eave = 8.78, 3.80, 1.84
    def roof_radius(t):
        return eave*(1-t)**1.13 + .035
    for row in range(15):
        t, t1 = row/15, (row+1)/15
        count = max(6, round(30*(1-t)))
        for i in range(count):
            a = TAU*(i+.5*(row%2))/count
            b = a+TAU/count-.006
            z, z1 = roof_base+t*roof_height, roof_base+t1*roof_height
            r, r1 = roof_radius(t), roof_radius(t1)
            w.mesh([polar(a,r,z),polar(b,r,z),polar(b,r1,z1+.022),polar(a,r1,z1+.022),
                    polar(b,r-.045,z-.045),polar(a,r-.045,z-.045)],
                   [(0,1,2,3),(0,5,4,1)],palette(SLATE))
    rod(w,(x,y,12.52),(x,y,12.89),.037,IRON,.018,n=10)
    oval(w,(x,y,12.67),(.10,.10,.11),GOLD)


def gatehouse(w):
    half_span, spring, crown, deck = 1.78, 2.30, 3.94, 4.56
    arch(w,0,0,0,half_span,spring,crown-spring,deck,2.16,.30,24)
    for sign in (-1,1):
        # The arch helper supplies the jamb stones below the spring.
        # Butt the pier against them so the passage has one exposed inner face.
        box(w,sign*2.35,0,spring/2,.54,2.16,spring,STONE[1])
        box(w,sign*2.20,0,(spring+deck)/2,.84,2.16,deck-spring,STONE[1])
        masonry(w,sign*2.21,-1.09,0,.83,deck,14)
    box(w,0,0,deck,5.36,2.38,.20,OAK[1])
    for y in (-1.09,1.09):
        for x in (-2.42,-1.22,0,1.22,2.42):
            box(w,x,y,5.37,.15,.17,1.57,OAK[1])
        for z in (4.80,5.30,6.15):
            box(w,0,y,z,5.13,.17,.13,OAK)
        for x in (-1.83,-.61,.61,1.83):
            rod(w,(x-.47,y,4.80),(x+.47,y,5.32),.065,OAK[2],n=4)
    roof(w,0,0,6.18,2.80,5.57,1.10,SLATE,False)
    for sign in (-1,1):
        gate_tower(w,sign*3.25,-.24)
        x=sign*5.13
        box(w,x,0,1.22,1.58,1.02,2.44,STONE[1])
        masonry(w,x,-.52,0,1.58,2.44,8)
        for off in (-.58,0,.58):
            box(w,x+off,0,2.68,.34,.99,.48,STONE)


def bakery(w):
    box(w,0,0,.18,3.42,3.15,.36,STONE[1])
    box(w,0,0,1.13,3.14,2.91,1.99,PLASTER);box(w,0,0,2.94,3.40,3.09,1.85,'deb882')
    extrude(w,[(-1.69,3.83),(1.69,3.83),(0,5.74)],-1.54,1.54,'deb882')
    for x in (-1.61,0,1.61):
        box(w,x,-1.57,3.06,.13,.13,1.67,OAK[0])
    for y in (-1.46,0,1.46):box(w,1.72,y,2.95,.13,.14,1.88,OAK[0])
    for z in (.32,2.14,3.82):box(w,0,0,z,3.54,3.22,.16,OAK)
    for x in (-1.47,1.47):box(w,x,-1.49,1.20,.18,.18,1.98,OAK)
    for y in (-.76,.76):rod(w,(1.74,y-.49,2.23),(1.74,y+.49,3.76),.078,OAK[1],n=4)
    for x in (-1,0,1):
        ht=1.75-abs(x)*1.12
        box(w,x,-1.575,3.86+ht/2,.10,.12,ht,OAK[1])
    roof(w,0,0,3.85,3.9,3.65,2.08,RED)
    for x in (-.77,.80):window(w,x,-1.59,3.03,.54,.80,shutters=True)
    window(w,.64,1.75,2.94,.62,.82,side=True)
    box(w,.28,-1.51,1.32,2.12,.11,1.18,DARK)
    for z in (.77,1.89):box(w,.28,-1.70,z,2.43,.54,.12,OAK[2])
    for x in (-.70,1.27):rod(w,(x,-1.52,1.51),(x,-1.96,1.91),.038,OAK[1])
    box(w,-1.15,-1.535,1.02,.76,.16,2.00,OAK[1])
    for x in (-1.53,-.77):box(w,x,-1.62,1.01,.065,.08,2.02,OAK[0])
    box(w,-1.15,-1.62,2.02,.83,.09,.09,OAK[0])
    for i in range(7):
        oval(w,(-.53+i*.267,-1.74,.915),(.15,.105,.107),'c98744')
        rod(w,(-.55+i*.267,-1.80,.999),(-.48+i*.267,-1.72,1.01),.011,'eec482')
    # Hanging loaf sign, planters and split firewood give the shop a lived-in frontage.
    rod(w,(-1.62,-1.5,2.58),(-1.62,-2.06,2.58),.027,IRON)
    rod(w,(-1.62,-2.03,2.58),(-1.62,-2.03,2.31),.014,IRON)
    oval(w,(-1.62,-2.03,2.19),(.218,.055,.117),'be8b4a')
    for xx in (-.78,.80):
        box(w,xx,-1.74,2.51,.74,.28,.16,OAK[1])
        for j in range(8):
            px=xx+rng.uniform(-.32,.32);py=-1.78+rng.uniform(-.082,.08)
            oval(w,(px,py,2.63),(.09,.07,.076),'728549',9)
            if j%2==0:oval(w,(px,py-.012,2.69),(.040,.035,.038),'c56f54',8)
    x,y=2.03,-.49
    box(w,x,y,.40,1.14,1.28,.80,STONE[1])
    arch(w,x,y,.79,.40,.15,.32,1.45,1.13,.13,12)
    box(w,x,y+.52,1.08,.80,.10,.55,'49372c')
    loft(w,[(x,y,1.45,.83,.81),(x,y,1.66,.71,.68),(x,y,1.94,.38,.35),(x,y,2.02,.24,.24)],BRICK[0],22)
    for j in range(3):
        for i in range(-2,3):
            xx=x+i*.199;zz=1.48+j*.101
            if abs(i)*.195<.64-j*.15:box(w,xx,y-.605+j*.09,zz,.185,.06,.084,BRICK,.014)
    for j in range(5):
        xx=x-.37+j*.176
        rod(w,(xx,y-.66,.23),(xx+.05,y-.88,.29),.073,OAK[1+j%3],n=9)
    box(w,1.97,.29,2.88,.50,.51,2.20,PLASTER)
    for j in range(5):
        box(w,1.97,.29,3.78+j*.115,.54,.54,.10,BRICK)
    box(w,1.97,.29,4.35,.64,.63,.13,BRICK[1])

def warehouse(w):
    box(w,0,0,.29,3.4,5.72,.58,STONE[1])
    box(w,0,0,1.56,3.12,5.42,2.04,OAK[1])
    for sign in (-1,1):
        for j in range(23):box(w,sign*1.57,-2.62+j*.237,1.54,.065,.222,1.95,OAK,.008)
        for j in range(13):box(w,-1.46+j*.245,sign*2.72,1.56,.225,.06,1.96,OAK,.008)
        for y in (-2.58,-.88,.88,2.58):box(w,sign*1.62,y,1.52,.16,.13,2.09,OAK[0])
        for z in (.60,2.44):box(w,sign*1.64,0,z,.14,5.59,.16,OAK[0])
    for y in (-1.67,.02,1.61):window(w,y,1.66,1.95,.51,.42,side=True)
    extrude(w,[(-1.55,2.51),(1.55,2.51),(0,3.83)],-2.73,2.73,OAK[1])
    roof(w,0,0,2.51,3.68,5.94,1.46,PINE)
    box(w,0,-2.96,3.22,1.81,1.00,1.45,OAK[2])
    extrude(w,[(-.91,3.91),(.91,3.91),(0,4.79)],-3.48,-2.45,OAK[1])
    roof(w,0,-2.99,3.90,2.12,1.36,1.04,PINE)
    box(w,0,-2.76,1.46,1.62,.07,1.73,DARK)
    for j in range(8):box(w,-.68+j*.197,-2.83,1.45,.183,.10,1.57,OAK)
    for z in (.96,1.97):box(w,0,-2.91,z,1.63,.05,.08,IRON)
    box(w,0,-3.68,4.03,.17,1.51,.20,OAK[0])
    rod(w,(0,-3.47,3.34),(0,-4.18,4.00),.092,OAK[2],n=4)
    rod(w,(0,-4.30,4.04),(0,-4.30,2.60),.022,'b38b56')
    oval(w,(0,-4.30,2.72),(.09,.07,.13),GOLD)
    bend(w,[(0,-4.30,2.63),(0,-4.30,2.52),(.09,-4.30,2.48),(.15,-4.30,2.56)],.026,IRON)
    for x in (-.74,.74):rod(w,(x,-2.74,2.03),(x,-3.30,2.68),.08,OAK[0],n=4)

def bridge(w):
    length=9.6;depth=2.40
    def deck(x):return .30+1.57*(1-(abs(x)/4.8)**1.6)
    # Profile the actual bridge deck along the vaults, keeping the roadway continuous.
    for cx,half,spr,rise in [(-2.76,.84,.08,.73),(0,1.52,.13,1.29),(2.76,.84,.08,.73)]:
        for j in range(16):
            a=math.pi*j/16;b=math.pi*(j+1)/16
            def pt(t,off):return (cx+(half+off)*math.cos(t),spr+(rise+off)*math.sin(t))
            p,q=pt(a,0),pt(b,0)
            extrude(w,[p,q,(q[0],deck(q[0])),(p[0],deck(p[0]))],-depth/2,depth/2,STONE[0])
            for y in (-1.235,1.17):
                extrude(w,[pt(a+.006,0),pt(b-.006,0),pt(b-.006,.15),pt(a+.006,.15)],y,y+.067,STONE)
    for a,b in [(-4.8,-3.6),(-1.92,-1.52),(1.52,1.92),(3.6,4.8)]:
        extrude(w,[(a,-.30),(b,-.30),(b,deck(b)),(a,deck(a))],-1.2,1.2,STONE[1])
    for x in (-1.72,1.72):
        for y in (-1.21,1.21):
            loft(w,[(x,y,-.28,.40,.53),(x,y,.38,.40,.53),(x,y,.68,.08,.10)],STONE[0],4,0,False)
    for i in range(32):
        a=-length/2+i*.3;b=a+.3
        for sign in (-1,1):
            y=sign*1.14
            extrude(w,[(a,deck(a)),(b,deck(b)),(b,deck(b)+.37),(a,deck(a)+.37)],y-.105,y+.105,STONE)
            extrude(w,[(a,deck(a)+.37),(b-.008,deck(b)+.37),(b-.008,deck(b)+.44),(a,deck(a)+.44)],y-.14,y+.14,STONE)
        for j in range(5):
            y=-1.04+j*.418
            extrude(w,[(a,deck(a)-.01),(b,deck(b)-.01),(b-.008,deck(b)+.035),(a,deck(a)+.035)],y,y+.407,STONE)
