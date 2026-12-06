"""Masonry, half-timbered street fronts and the fittings of individual trades."""
from furnishings import *

# Width, depth, highest point. Prominent machinery and chimneys fit inside the envelope.
ENVELOPES=[(5.4,4.2,5.6),(12,6,8.8),(7.5,4.5,4.1),(6.4,7.5,8.5),(8.4,4.2,4.6),
 (5.4,8,9.2),(6.8,5.4,5.7),(4.5,5,6.5),(8,7,7.4),(7.2,5.2,5.9),(6.6,5.8,5.8),
 (5.8,5.4,6.3),(5.6,5.2,5.2),(5.8,5.5,6.3),(5.6,5.8,5.5),(6.8,5.4,4.5),
 (7.8,6,7.1),(7,6.2,7.2),(8,4.6,5.3),(6.4,5,5.6),(4.8,4.4,5.9),(10,6,5.6),
 (8,7.8,8),(6.2,4.3,5.8),(4.5,4.4,5),(5.6,4.7,5.2),(8.6,4.8,5.4)]

def door(w,x,y,z=0,width=.96,h=2.0):
    box(w,x,y,z+h/2,width+.16,.13,h+.10,OAK[0])
    for j in range(6):box(w,x+(j-2.5)*width/6,y-.077,z+h/2,width/6-.013,.064,h-.05,OAK,.014)
    for zz in (.25,.78):box(w,x,y-.119,z+h*zz,width*.83,.04,.055,IRON,.01)
    oval(w,(x+width*.3,y-.155,z+h*.48),(.032,.034,.036),GOLD,8)

def shell(w,width,dep,eave,ridge,tiles=RED,wall=PLASTER,timber=True,front_gable=True,base=0,entrances=True):
    front=-dep/2;side=width/2
    box(w,0,0,base+eave/2,width,dep,eave,wall)
    box(w,0,0,base+.19,width+.08,dep+.08,.38,STONE[0])
    if front_gable:
        extrude(w,[(-side,base+eave),(side,base+eave),(0,base+ridge)],front,-front,wall)
    else:
        extrude(w,[(front,base+eave),(-front,base+eave),(0,base+ridge)],-side,side,wall,swap=True)
    roof(w,0,0,base+eave,width+.35 if front_gable else dep+.35,dep+.39 if front_gable else width+.39,ridge-eave,tiles,front_gable)
    if timber:
        n=max(2,round(width/1.85))
        for j in range(n+1):
            x=-side+.09+j*(width-.18)/n
            box(w,x,front-.04,base+eave/2,.13,.12,eave,OAK[0])
            if j<n and eave>3.4:
                rod(w,(x+.08,front-.08,base+2.19),(x+width/n-.22,front-.08,base+eave-.12),.065,OAK[1],n=4)
        for z in ([.38,2.2,eave] if eave>3 else [.38,eave]):
            box(w,0,0,base+z,width+.14,dep+.14,.12,OAK[1])
        for y in (front+.12,0,-front-.12):box(w,side+.03,y,base+eave/2,.12,.13,eave,OAK[0])
        if front_gable:
            for k in (-.64,0,.64):
                rise=(ridge-eave)*(1-abs(k))
                box(w,k*side,front-.06,base+eave+rise/2,.11,.11,rise,OAK[0])
    elif wall in BRICK:
        for row in range(round((eave-.38)/.24)):
            for j in range(round(width/.54)):
                xx=-side+.30+j*.53+.24*(row%2)
                if xx+.25<side:box(w,xx,front-.011,base+.50+row*.24,.505,.048,.214,BRICK,.009)
    else:
        masonry(w,0,front-.025,base+.35,width,eave-.43,max(4,round(eave/.4)))
    if entrances:
        # Recess the door on narrow bays where its planks meet the glazing.
        reveal = .045 if width * .46 < (.96 + .78) / 2 else .09
        door(w,-width*.24,front-reveal,base)
    if eave>=3.45:
        for x in (-width*.24,width*.22):window(w,x,front-.10,base+eave-.68,.63,.81,shutters=timber)
    if entrances:window(w,width*.22,front-.10,base+1.25,.78,.77)
    for y in (-dep*.24,dep*.24):window(w,y,side+.06,base+min(eave-.64,1.65),.60,.7,side=True)

def shed(w,x,y,dx,dy,eave,rise,tiles=PINE,hip=False):
    for u in (-.45,0,.45):
        for v in (-.44,.44):
            xx,yy=x+u*dx,y+v*dy
            box(w,xx,yy,eave/2,.17,.18,eave,OAK[0])
            rod(w,(xx,yy,eave-.56),(xx+(.46 if u<=0 else -.46),yy,eave),.07,OAK,n=4)
    for v in (-.44,.44):box(w,x,y+v*dy,eave,dx,.16,.17,OAK)
    if hip:hip_roof(w,x,y,eave,dx+.27,dy+.23,rise,tiles)
    else:roof(w,x,y,eave,dy+.23,dx+.27,rise,tiles,False)

def arcade(w,dx,dy,deck,num):
    pitch=dx/num
    for k in range(num):
        x=(k+.5)*pitch-dx/2
        arch(w,x,0,0,pitch*.40,deck*.53,deck*.34,deck,dy,.15,13)
    for k in range(num+1):
        box(w,k*pitch-dx/2,0,deck/2,pitch*.21,dy,deck,STONE[1])

def stepped(w,y,dx,eave,ridge):
    for j in range(-3,4):
        h=(ridge-eave)*(.99-abs(j)*.23)
        x=j*dx/7;box(w,x,y,eave+h/2,dx/7+.01,.26,h,BRICK[0])
        box(w,x,y,eave+h,dx/7+.13,.34,.105,STONE[2])

def sign(w,x,y,z,shape):
    rod(w,(x,y,z),(x,y-.72,z),.044,IRON)
    rod(w,(x,y-.6,z),(x,y-.6,z-.28),.022,IRON)
    if shape=='coin':oval(w,(x,y-.62,z-.51),(.29,.058,.29),GOLD)
    elif shape=='deer':
        oval(w,(x,y-.60,z-.5),(.30,.055,.17),OAK[2]);rod(w,(x+.2,y-.60,z-.48),(x+.29,y-.60,z-.27),.07,OAK)
        for a in (-1,1):rod(w,(x+.27,y-.6,z-.28),(x+.26+a*.08,y-.6,z-.13),.024,OAK)
    else:
        box(w,x,y-.6,z-.45,.53,.08,.36,FLAX);box(w,x,y-.65,z-.45,.025,.025,.35,OAK[1])

def chimney(w,x,y,h,width=.65):
    box(w,x,y,h/2,width,width,h,BRICK[0])
    for k in (-.24,-.08):box(w,x,y,h+k,width+.12,width+.12,.12,BRICK[1])

def waterwheel(w,x,y,z,r):
    with placed(w,x,y,z,math.pi/2):wheel(w,0,0,0,r,True)

def new_building(w,i):
    dx,dy,H=ENVELOPES[i-11];top=H-.14;f=-dy/2
    if i in (13,32):
        shed(w,0,0,dx-.35,dy-.32,H*.63,H*.34,RED if i==13 else SLATE,hip=i==13)
        if i==13:
            for x in (-2.4,0,2.4):
                table(w,x,0,1.86,.85,.71)
                for u in (-.45,.45):bowl(w,x+u,0,.77,.30,.19,'d7b875')
        else:
            for j in range(11):
                x=(j-5)*.69;beam=1.11*(1-(abs(j)/6)**2)
                bend(w,[(x,-beam,1.63),(x,-beam*.72,.83),(x,0,.43),(x,beam*.72,.83),(x,beam,1.63)],.102,OAK[1])
            box(w,0,0,.40,7.4,.14,.18,OAK[0])
            for y in (-.85,.85):box(w,0,y,.16,8,.27,.31,OAK)
        return
    if i in (12,19,33):
        length=dx if i!=33 else dx-.37
        depth=dy*.55 if i==33 else dy-.3
        deck=2.48 if i==12 else 2.55
        arcade(w,length-.40,depth-.25,deck,4 if i==12 else 3)
        shell(w,length,depth,1.94 if i!=12 else 2.30,top-deck-(1.1 if i==12 else 0),RED if i!=19 else SLATE,
              BRICK[1] if i==12 else PLASTER,i!=12,i==19,deck,False)
        for x in (-.32*length,0,.32*length):window(w,x,-depth/2-.14,deck+1.03,.89,1.10,shutters=i!=12)
        if i==12:
            for x in (-dx*.34,0,dx*.34):
                with placed(w,x,-depth*.34,deck+2.24):
                    roof(w,0,0,0,3.48,2.6,3.60,RED);stepped(w,-1.32,3.46,0,3.93)
                table(w,x,-depth*.41,1.62,.65,.74)
        elif i==19:sign(w,dx*.43,-depth/2,3.39,'deer')
        else:
            for x in (-dx*.39,dx*.39):
                with placed(w,x,dy*.36):shed(w,0,0,dx*.20,dy*.46,2.57,.85,SLATE)
        return
    if i==16:
        shell(w,dx-.4,dy-.45,4.25,6.45,SLATE,STONE[1],False)
        y=f+.03
        for x in (-.68,.68):box(w,x,y,7.13,.33,.43,2.38,STONE[1])
        arch(w,0,y,6.20,.52,1.22,.44,8.24,.43,.12)
        extrude(w,[(-.97,8.21),(.97,8.21),(0,9.2)],y-.24,y+.24,STONE[2])
        loft(w,[(0,y,6.77,.42,.39),(0,y,6.88,.40,.37),(0,y,7.13,.24,.22),(0,y,7.30,.18,.17)],'927644',18)
        rod(w,(0,y,7.28),(0,y,7.96),.045,OAK)
        for j in (-1,0,1):window(w,j*2.38,dx/2-.12,2.81,.72,1.89,side=True)
        return
    if i==26:
        with placed(w,-1.78,0):shed(w,0,0,2.75,dy-.4,2.07,1.04,RED)
        x=1.13
        loft(w,[(x,0,0,1.68,1.62),(x,0,1.5,1.65,1.59),(x,0,2.54,1.19,1.12),(x,0,3.16,.64,.61),(x,0,H,.50,.49)],BRICK[0],24)
        arch(w,x,-1.44,0,.64,.48,.52,1.46,.41,.15)
        box(w,x,-1.62,.53,1.01,.045,.80,DARK)
        for h in (.64,1.4):table(w,-1.7,-.35,2.2,.74,h)
        for j in range(5):pot(w,-2.48+j*.40,-.35,1.46,.16,.35)
        return
    # Work yards project beyond a narrower main shop.
    yard=i in (17,20,21,23,24,25,27,28,36)
    ww=dx*(.65 if yard else .94);dd=dy*.91;sx=-dx*.14 if yard else 0
    eave={11:3,14:4.65,15:2.73,17:3.15,18:3.82,20:3.56,21:3.25,22:3.88,23:3.02,24:2.74,
          25:2.92,27:3.15,28:4.20,29:2.63,30:3.12,31:3.30,34:3.55,35:2.97,36:3,37:3.05}[i]
    ridge={17:4.60,24:4.15,27:4.85,31:4.31}.get(i,top)
    base=.74 if i==29 else 0
    tiles=SLATE if i in (11,17,18,24,30,35) else PINE if i in (20,23,31,37) else RED
    stone=i in (11,15,17,18,24,30,35)
    with placed(w,sx,0):
        shell(w,ww,dd,eave,ridge-base,tiles,STONE[1] if stone else OAK[1] if i in (29,31,37) else PLASTER,
              not stone,i not in (15,29,34,37),base,entrances=i not in (15,29,34,37))
    y=-dd/2-.16;right=sx+ww/2+.19
    if i==11:
        table(w,.78,y-.16,1.9,.65,1.00);sign(w,-1.88,y,2.75,'coin')
        roof(w,.77,y,2.41,1.1,2.2,.33,SLATE,False,eave_gap=.012)
        roof(w,-.65,.5,3.97,1.1,1.25,.66,SLATE)
    elif i==14:
        stepped(w,y,ww,eave,top-.1)
        box(w,.18,y-.28,3.27,2.13,.72,1.71,OAK[2]);window(w,.18,y-.68,3.29,1.56,.94)
        for x in (-.57,.78):rod(w,(x,y,2.05),(x,y-.64,2.48),.11,OAK,n=4)
    elif i==15:
        for x in (-2.46,0,2.46):
            door(w,x,y,0,.92);arch(w,x,y-.10,.1,.53,1.49,.46,2.42,.22,.12)
        table(w,1.23,y-.35,1.15,.4,.44)
    elif i==17:
        shed(w,dx*.34,0,1.84,3.44,1.94,.65,SLATE)
        loft(w,[(right,.62,0,.48,.45),(right,.62,4.72,.43,.40),(right,.62,4.82,.59,.56),(right,.62,H,.19,.16)],'759988',12)
    elif i==18:
        window(w,0,y-.10,3.16,2.7,1.45);sign(w,1.4,y,2.64,'book')
    elif i in (20,28):
        radius=1.42 if i==28 else .95
        waterwheel(w,right+.18,.05,radius+.08,radius)
        for side in (-1,1):box(w,right+.18+side*.45,.05,.14,.12,dy+.80,.28,STONE[0])
        if i==28:
            rod(w,(sx,0,4.86),(sx,y-.86,4.86),.11,OAK,n=4);rod(w,(sx,y-.78,4.84),(sx,y-.78,1.02),.022,FLAX)
            sack(w,sx,y-.77,.34,(.27,.23,.62))
        else:
            for j in range(3):
                x=sx+(j-1)*.44;rod(w,(x,y-.24,.62),(x,y+.22,1.9),.085,OAK);box(w,x,y-.26,.58,.23,.37,.37,OAK[0])
    elif i==21:
        for j,col in enumerate((MADDER,BLUE)):
            yy=-1.16+j*2.24;bowl(w,right+.32,yy,0,.67,.84,BRICK[0])
            loft(w,[(right+.32,yy,.75,.52,.52),(right+.32,yy,.76,.52,.52)],col)
        for x in (-2.8,.45):box(w,x,y-.25,1.44,.083,.083,2.88,OAK)
        rod(w,(-2.8,y-.25,2.73),(.45,y-.25,2.73),.043,OAK)
        cloth(w,-2.62,y-.27,2.69,1.26,1.40,MADDER);cloth(w,-1.13,y-.27,2.69,1.23,1.22)
    elif i==22:
        window(w,0,y-.13,3.02,ww*.76,.79)
        frame(w,.63,y-.41,2.0,1.62)
        for j in range(21):rod(w,(-.27+j*.09,y-.41,.41),(-.27+j*.09,y-.41,1.48),.009,FLAX,n=4)
    elif i==23:
        shed(w,right+.23,-.64,1.82,3.65,2,.61,PINE)
        for j in range(3):barrel(w,right+.07,(-1.8+j*.87),0,.34,.78+j*.06)
    elif i==24:
        chimney(w,right,.64,H,.80);box(w,right,-.50,.56,1.35,1.64,1.12,STONE)
        oval(w,(right,-1.24,.84),(.45,.045,.24),'c46d39',10)
        box(w,right,-1.92,.43,.45,.42,.86,OAK[0]);extrude(w,[(right-.48,.89),(right+.53,.89),(right+.24,1.07),(right-.17,1.09)],-2.05,-1.76,IRON)
    elif i==25:
        wheel(w,sx,y-.13,3.72,.71);wheel(w,right+.18,-.55,.81,.81);table(w,right+.13,-1.8,1.40,.72,.67)
    elif i==27:
        for j in range(5):box(w,sx,0,4.55+j*.26,1.59,1.33,.14,OAK[1])
        roof(w,sx,0,5.85,1.95,1.84,1.12,RED);bowl(w,right+.12,-.6,0,.8,1.02,'b1855c')
    elif i==29:
        for x in (-3,0,3):
            for yy in (-1.65,1.65):loft(w,[(x,yy,0,.34,.34),(x,yy,.52,.24,.24),(x,yy,.57,.46,.46),(x,yy,.76,.41,.41)],STONE[1],10)
        door(w,0,y,base,1.32)
        for j in range(4):box(w,0,y-1+j*.25,.10+j*.16,1.28,.31,.14,OAK)
    elif i==30:
        door(w,0,y,.65,1.65)
        for j in range(4):box(w,0,y-.9+j*.24,.08*(j+1),1.85,.29,.16*(j+1),STONE)
    elif i==31:
        for j in range(5):box(w,0,0,4.18+j*.21,1.45,1.38,.12,OAK[0])
        roof(w,0,0,5.23,1.78,1.75,.54,SLATE)
        frame(w,0,y-.24,2.25,1.86)
        for j in range(8):oval(w,(-.9+j*.25,y-.24,1.46),(.082,.048,.23),'99947a',9)
    elif i==34:
        for x in (-1.47,1.53):door(w,x,y)
        box(w,0,y-.12,2.20,ww+.12,.48,.22,OAK[0]);pot(w,1.49,y-.29,2.32,.18,.35)
    elif i==35:
        shed(w,-.76,y-.49,2.2,1.36,2.14,.55,SLATE);rail(w,1,y-.55,1.16,0,.71)
    elif i==36:
        shed(w,right+.2,-.11,1.95,3.95,2.02,.66,PINE)
        table(w,right+.17,-.57,1.7,.63,.78)
        for j in range(4):
            x=right-.39+j*.35;pot(w,x,-.57,.85,.15,.27);oval(w,(x,-.57,1.18),(.14,.13,.17),LEAF,8)
    elif i==37:
        for x in (-2.77,0,2.77):
            door(w,x,y,0,1.38,1.15);box(w,x,y+.005,1.69,1.34,.04,.94,DARK)
        shed(w,0,y-.45,ww,1.2,2.45,.43,PINE)

def leaded_lancet(w,x,y,z,wide,h):
    profile=[(x-wide/2,z),(x+wide/2,z),(x+wide/2,z+h*.70),(x,z+h),(x-wide/2,z+h*.70)]
    extrude(w,profile,y-.09,y,GLASS)
    for j in range(5):
        a,b=profile[j],profile[(j+1)%5]
        rod(w,(a[0],y-.10,a[1]),(b[0],y-.10,b[1]),.052,STONE[2],n=6)
    rod(w,(x,y-.11,z),(x,y-.11,z+h-.08),.027,STONE[0])
    for f in (.30,.60):box(w,x,y-.11,z+h*f,wide,.059,.047,STONE[0])

def street_details(w,i):
    dx,dy,H=ENVELOPES[i-11]
    if i==13:
        for x in (-2.4,0,2.4):
            for side in (-1,1):
                u=x+side*.48;loft(w,[(u,0,.91,.22,.22),(u,0,1.06,.21,.21)],'e0bb6b',13)
        return
    if i==16:
        y=-dy*.455-.14
        leaded_lancet(w,0,y,3.02,1.23,2.53)
        for x in (-2.4,2.4):
            for off in (-2.5,.5,2.77):
                xx=x*1.05
                box(w,xx,off,1.4,.47,.52,2.8,STONE[1])
                box(w,xx,off,2.86,.49,.57,.16,STONE[2])
        for j in range(2):box(w,-1.2,y-.26-j*.23,.075*(2-j),1.63,.27,.15*(2-j),STONE[0])
        return
    if i in (12,19,33):
        for x in (-dx*.35,0,dx*.35):
            if i==12:
                leaded_lancet(w,x,-dy*.34-1.43,5.08,.64,1.06)
                for k,c in enumerate([BLUE,MADDER,FLAX]):rod(w,(x-.48+k*.33,-dy*.41-.23,.92),(x-.48+k*.33,-dy*.41+.23,.92),.098,c,n=14)
            if i==19:
                for side in (-1,1):box(w,x+side*.51,-dy/2+.025,3.56,.15,.19,1.53,OAK[0])
        return
    if i==32:
        for x in (-3.8,3.8):
            rod(w,(x,-2.63,3.54),(x,0,5.35),.11,OAK[2],n=4)
            rod(w,(x,2.63,3.54),(x,0,5.35),.11,OAK[2],n=4)
        return
    if i==26:return
    yard=i in (17,20,21,23,24,25,27,28,36)
    ww=dx*(.65 if yard else .94);sx=-dx*.14 if yard else 0;y=-dy*.455-.16
    if i in (11,14,18,22,25,28,35):
        z={11:3.52,14:5.53,18:4.55,22:4.62,25:3.39,28:4.89,35:3.48}[i]
        window(w,sx,y-.035,z,.69,.69,shutters=i in (11,18,28))
        if i in (14,18,22):leaded_lancet(w,sx,y-.16,z-.25,.66,1.01)
    if i in (11,14,15,17,18,19,21,22,24,25,27,28,30,31,33,34,35,36):
        z=min(H*.83,H-.60);xx=sx-ww*.33
        # Different chimney stacks stay below the design's roof or civic finial.
        for k in range(4):box(w,xx,dy*.24,z-.67+.17*k,.41,.44,.19,BRICK[k%4])
        box(w,xx,dy*.24,z,.52,.55,.13,BRICK[0])
    if i in (11,18,34,35,36):
        for x in (sx+.22*ww,):
            box(w,x,y-.12,.82,.84,.34,.15,OAK[1])
            for j in range(7):
                px=x+(j-3)*.11
                oval(w,(px,y-.15,.95+.018*math.sin(j)),(.095,.09,.093),['77814e','859259'][j%2],8)
                if j%2==0:oval(w,(px,y-.18,1.03),(.038,.042,.04),['b97b67','c08c74'][j%2],7)
    if i in (20,23,25,29,31,37):
        for j in range(6):
            xx=sx-ww*.42+j*ww*.168
            box(w,xx,y+.03,1.45,.064,.077,2.14,OAK[0])
    if i==11:stepped(w,y+.08,ww,3.1,5.48)
    if i==14:
        extrude(w,[(sx-.32,4.13),(sx+.32,4.13),(sx+.29,3.72),(sx,3.45),(sx-.29,3.72)],y-.84,y-.72,MADDER)
        for sign in (-1,1):rod(w,(sx-.19*sign,y-.86,3.71),(sx+.19*sign,y-.86,4.04),.025,GOLD,n=5)

def hip_roof(w,x,y,eave,width,depth,rise,tiles):
    # Four tiled faces taper exactly to the hip rafters.
    half_x,half_y=width/2,depth/2;ridge=max(.12,half_x-half_y*.78)
    def surface(points,shade,thickness=0):
        a,b,c=points[:3]
        if (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<0:
            points=points[::-1]
        n=len(points)
        faces=[tuple(range(n))]
        if thickness:
            faces.append(tuple(reversed(range(n,2*n))))
            points=points+[(u,v,h-thickness) for u,v,h in points]
        w.mesh(points,faces,shade)
    for side in (-1,1):
        e=eave-.018;top=eave+rise-.018
        surface([(x-half_x,y+side*half_y,e),(x+half_x,y+side*half_y,e),(x+ridge,y,top),(x-ridge,y,top)],OAK[0],.065)
        surface([(x+side*half_x,y-half_y,e),(x+side*half_x,y+half_y,e),(x+side*ridge,y,top)],OAK[0],.065)
        for end in (False,True):
            rows=max(5,round(math.hypot(half_y,rise)/.39))
            def point(t,u,lip):
                if end:return (x+side*(half_x+(ridge-half_x)*t),y+(2*u-1)*half_y*(1-t),eave+rise*t+lip)
                return (x+(2*u-1)*(half_x+(ridge-half_x)*t),y+side*half_y*(1-t),eave+rise*t+lip)
            for j in range(rows):
                t=j/rows;next_t=(j+1-.008)/rows
                count=max(1,round((depth*(1-t) if end else width*(1-t)+2*ridge*t)/.43))
                for k in range(count):
                    left=k/count;right=(k+1)/count
                    pts=[point(t,left+.002,.043),point(t,right-.002,.043),point(next_t,right-.002,.019),point(next_t,left+.002,.019)]
                    surface(pts,palette(tiles))
        for b in (-1,1):
            rod(w,(x+side*half_x,y+b*half_y,eave+.04),(x+side*ridge,y,eave+rise+.04),.09,tiles[1],n=8)
    rod(w,(x-ridge,y,eave+rise+.06),(x+ridge,y,eave+rise+.06),.10,tiles[1],n=8)
