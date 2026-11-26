from meshcraft import *

def barrel(w,x,y,z,r=.32,h=.86):
    rings=[(x,y,z+h*t,r*s,r*s) for t,s in ((0,.83),(.10,.91),(.47,1),(.90,.90),(1,.82))]
    loft(w,rings,OAK[2],18,0,False)
    for t,s in ((.12,.94),(.52,1.014),(.87,.94)):
        loft(w,[(x,y,z+h*t-.022,r*s,r*s),(x,y,z+h*t+.022,r*s,r*s)],IRON,18,0,False)
    for i in range(12):
        a=TAU*i/12
        bend(w,[(x+(rad+.002)*math.cos(a),y+(rad+.002)*math.sin(a),zz) for _,_,zz,rad,_ in rings],.006,OAK[0],4)
    for i in (-.38,0,.38):
        chord=math.sqrt(.81**2-i*i)*r
        rod(w,(x-chord,y+r*i,z+h+.001),(x+chord,y+r*i,z+h+.001),.007,OAK[0],n=4)

def sack(w,x,y,z,size):
    dx,dy,dz=size
    loft(w,[(x,y,z,.70*dx,.70*dy),(x,y,z+dz*.18,dx,dy),(x+.025,y,z+dz*.63,.98*dx,.95*dy),(x+.04,y,z+dz*.91,.72*dx,.69*dy),(x+.02,y,z+dz,.35*dx,.46*dy)],'c8b089',24,.017)
    for t in (-.36,.36):
        bend(w,[(x+dx*t,y-dy*.87,z+dz*.2),(x+dx*t,y-dy*.82,z+dz*.73),(x+dx*t,y-dy*.52,z+dz*.95),(x+dx*t,y+dy*.52,z+dz*.97),(x+dx*t,y+dy*.85,z+dz*.58)],.015,'997c56')

def ring_y(w,x,y,z,outer,inner,thick,c,n=32):
    vs=[(x+r*math.cos(TAU*i/n),yy,z+r*math.sin(TAU*i/n)) for yy,r in ((y-thick*.5,outer),(y+thick*.5,outer),(y+thick*.5,inner),(y-thick*.5,inner)) for i in range(n)]
    fs=[(j*n+i,j*n+(i+1)%n,((j+1)%4)*n+(i+1)%n,((j+1)%4)*n+i) for j in range(4) for i in range(n)]
    w.mesh(vs,fs,c)

def spine(w,sections,c,n=32):
    vs=[(x,y+ry*math.cos(TAU*i/n),z+rz*math.sin(TAU*i/n)) for x,y,z,ry,rz in sections for i in range(n)]
    fs=[tuple(reversed(range(n))),tuple(range(len(vs)-n,len(vs)))]+[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(sections)-1) for i in range(n)]
    w.mesh(vs,fs,c,True)

def horse_body(w):
    # The cob, yoke and shafts are a single correctly registered assembly.
    chest='a56c48';mane='69452f';sock='d6c6a6'
    spine(w,[(-1.55,0,1.03,.17,.23),(-1.38,0,1.06,.268,.342),(-1.15,0,1.04,.302,.337),(-.92,0,1.02,.285,.294),(-.71,0,1.05,.300,.32),(-.53,0,1.065,.259,.305),(-.415,0,1.07,.135,.224)],chest)
    loft(w,[(-1.36,0,1.0,.233,.235),(-1.43,0,1.23,.262,.234),(-1.57,0,1.44,.211,.167),(-1.70,0,1.56,.177,.127),(-1.80,0,1.62,.119,.106)],chest,32)
    spine(w,[(-2.21,0,1.35,.06,.074),(-2.15,0,1.36,.102,.093),(-2.05,0,1.42,.099,.116),(-1.96,0,1.51,.12,.149),(-1.86,0,1.58,.141,.161),(-1.76,0,1.60,.133,.137),(-1.69,0,1.59,.085,.092)],chest)
    oval(w,(-2.16,0,1.355),(.088,.102,.087),'c5a07e')
    for sign in (-1,1):
        oval(w,(-2.198,sign*.085,1.369),(.028,.009,.018),'654c3b')
        oval(w,(-1.91,sign*.124,1.589),(.025,.009,.018),'342e28')
        loft(w,[(-1.76,sign*.079,1.68,.051,.047),(-1.75,sign*.092,1.77,.045,.036),(-1.73,sign*.109,1.865,.009,.009)],chest,16)
        bend(w,[(-2.12,sign*.088,1.319),(-2.09,sign*.107,1.435),(-1.92,sign*.131,1.51),(-1.79,sign*.119,1.71)],.017,DARK)
        bend(w,[(-1.98,sign*.109,1.42),(-1.72,sign*.19,1.19),(-1.40,sign*.29,1.01),(-.55,sign*.355,.94),(.10,sign*.43,.92)],.014,DARK)
        bend(w,[(-1.44,sign*.07,1.40),(-1.51,sign*.219,1.30),(-1.53,sign*.266,1.12),(-1.48,sign*.235,.94),(-1.40,sign*.12,.89)],.051,'604935',14)
        oval(w,(-1.48,sign*.266,1.116),(.048,.02,.047),GOLD)
    for sign in (-1,1):
        oval(w,(-1.35,sign*.196,.94),(.182,.102,.266),chest,22)
        oval(w,(-.65,sign*.182,.96),(.187,.118,.265),chest,22)
    # Comb the mane down the visible side of the arched neck.
    loft(w,[(-1.48,-.151,1.27,.050,.025),(-1.53,-.145,1.38,.080,.043),(-1.60,-.130,1.49,.101,.045),(-1.69,-.110,1.60,.096,.041),(-1.77,-.079,1.689,.069,.036),(-1.80,-.053,1.718,.041,.024)],'90633d',24,.04)
    for j in range(7):
        t=j/6
        bend(w,[(-1.81+t*.26,-.077-t*.032,1.72-t*.216),(-1.79+t*.30,-.128-t*.031,1.63-t*.238),(-1.78+t*.30,-.143-t*.022,1.60-t*.247)],.009,'b28152',8)
    # A swept mane over the crest, with tapered locks rather than stacked tufts.
    for j in range(13):
        t=j/12;x=-1.82+.46*t;z=1.73-.355*t
        xv=[(x-.036,.015,z+.014),(x+.067,.010,z+.004),(x+.095,-.079,z-.07),(x+.083,-.138,z-.166),(x+.060,-.11,z-.114),(x+.011,-.063,z-.056)]
        w.mesh(xv,[(0,1,2,5),(5,2,3,4)],['8c5d39','95663f','a06d43'][j%3],True)
    w.mesh([(-1.93,-.062,1.696),(-1.91,.054,1.707),(-2.01,.035,1.593),(-2.12,.024,1.447),(-2.14,-.017,1.438),(-2.04,-.039,1.557)],[(0,1,2,5),(5,2,3,4)],'d7c3a5',True)
    for sign in (-1,1):
        bend(w,[(-1.05,sign*.11,1.372),(-1.055,sign*.257,1.27),(-1.03,sign*.309,1.04),(-1.01,sign*.239,.82)],.025,'634b3a',12)
        oval(w,(-1.03,sign*.313,1.056),(.034,.012,.046),GOLD)
    loft(w,[(-.27,0,.43,.045,.043),(-.30,.015,.59,.10,.077),(-.33,.015,.89,.083,.074),(-.44,.006,1.19,.067,.058)],mane,18,.055)

HOOFS=[(-1.38,-.185),(-1.38,.185),(-.62,-.187),(-.62,.187)]

def horse_leg(w,j,x,y):
    chest,sock='a56c48','d6c6a6'
    knee=.055 if j<2 else -.13
    loft(w,[(x+.035,y,.095,.079,.065),(x+.033,y,.18,.057,.046),(x+.02,y,.30,.042,.038),(x+knee,y,.51,.066,.052),(x+.018,y,.72,.082,.068),(x,y,.97,.112,.083),(x,y,1.11,.130,.103)],chest,18)
    loft(w,[(x+.025,y,.094,.072,.061),(x+.028,y,.23,.061,.055),(x+.023,y,.32,.047,.045)],sock,18)
    loft(w,[(x-.012,y,.009,.094,.072),(x-.012,y,.031,.1,.074),(x+.014,y,.11,.075,.061)],'66574a',20)
    for n in range(6):
        a=TAU*n/6
        oval(w,(x+.022+.053*math.cos(a),y+.039*math.sin(a),.155),(.030,.022,.074),'d5c3a3',10)

def horse_cart(w,root,bed='grain'):
    def part(name,pivot=(0,0,0)):
        o=w.build(name,pivot);o.parent=root
    horse_body(w)
    # Cart bed, headboard, tie ropes and wheels.
    box(w,.84,0,.67,1.82,.99,.13,OAK[0])
    for j in range(7):box(w,.84,-.43+j*.144,.75,1.83,.136,.07,OAK)
    for sign in (-1,1):
        for j in range(3):box(w,.84,sign*.515,.84+j*.111,1.87,.072,.104,OAK)
        for x in (.04,.82,1.67):box(w,x,sign*.56,.98,.078,.075,.58,OAK[0])
        rod(w,(-1.44,sign*.301,1.01),(.47,sign*.462,.70),.038,OAK[2],.054)
    for xx in (-.073,1.76):
        for j in range(3):box(w,xx,0,.84+j*.11,.07,1.08,.102,OAK)
    if bed=='grain':
        for x,y,z in ((.29,-.22,.79),(.99,-.21,.79),(.62,.22,.79),(1.38,.19,.79),(.69,0,1.11),(1.31,.01,1.10)):sack(w,x,y,z,(.322,.224,.327))
    elif bed=='flour':
        # A striped canvas hood protects flour. Leave both ends open at the loading sill.
        for x in (.06,.89,1.70):
            bend(w,[(x,.55*math.cos(i*math.pi/12),1.11+.71*math.sin(i*math.pi/12)) for i in range(13)],.029,OAK[2])
        for j in range(8):
            for i in range(12):
                def canopy(k,l):
                    a=l*math.pi/12
                    return (.01+k*.22,.57*math.cos(a),1.11+.74*math.sin(a))
                w.mesh([canopy(j,i),canopy(j+1,i),canopy(j+1,i+1),canopy(j,i+1)],[(0,1,2,3),(3,2,1,0)],
                       '678d8b' if j%4 in (0,1) else 'd7cbb3')
    elif bed=='fiber':
        for x in (.13,1.58):
            for sign in (-1,1):
                rod(w,(x,sign*.44,.77),(x,sign*.57,1.57),.047,OAK[2])
            rod(w,(x,-.48,.93),(x,.48,.93),.05,OAK[0])
    if bed!='grain':
        part('harness-and-bed')
        if bed=='flour':
            for x,y in ((.39,-.21),(1.19,-.20),(.75,.22)):sack(w,x,y,.8,(.36,.23,.50))
        else:
            for y,z in ((-.28,.98),(.20,.98),(-.03,1.27)):
                for j in range(11):
                    angle=TAU*j/11
                    yy=y+.142*math.cos(angle);zz=z+.134*math.sin(angle)
                    rod(w,(-.04+.04*(j%3),yy,zz),(1.77-.043*(j%4),yy,zz),.052,'c09c62',n=6)
                for x in (.39,1.31):
                    bend(w,[(x,y+.205*math.cos(k*TAU/12),z+.197*math.sin(k*TAU/12)) for k in range(13)],.018,'926f47')
        part('delivery-load')
    rod(w,(.87,-.72,.53),(.87,.72,.53),.078,IRON)
    part('harness-and-bed' if bed=='grain' else 'axle')
    for sign in (-1,1):
        x=.87;y=sign*.63;z=.53
        ring_y(w,x,y,z,.522,.444,.092,OAK[1]);ring_y(w,x,y,z,.536,.519,.101,IRON)
        for i in range(12):
            a=TAU*i/12
            rod(w,(x,y,z),(x+.465*math.cos(a),y,z+.465*math.sin(a)),.029,OAK[2],.023)
        rod(w,(x,y-.11,z),(x,y+.11,z),.095,OAK[0],n=16)
        part('wheelL' if sign<0 else 'wheelR',(x,y,z))
    for j,anchor in enumerate(HOOFS):
        horse_leg(w,j,*anchor)
        part('hoof'+str(j),(*anchor,.98))

def barge(w,root):
    # Hull cross sections swept along the keel. Planking follows the sheer.
    stations=[(-2.90,.21,.96),(-2.58,.60,.85),(-1.90,.83,.74),(-.82,.88,.68),(.72,.88,.68),(1.83,.83,.73),(2.54,.64,.82),(2.87,.41,.90)]
    for sign in (-1,1):
        for j in range(6):
            a=j/6;b=(j+1)/6
            for (x1,r1,h1),(x2,r2,h2) in zip(stations,stations[1:]):
                def p(x,r,h,t):return (x,sign*(r*(.70+.30*t)+.014*t),.08+t*(h-.08))
                verts=[p(x1,r1,h1,a),p(x2,r2,h2,a),p(x2,r2,h2,b-.009),p(x1,r1,h1,b-.009)]
                w.mesh(verts,[(0,1,2,3)],OAK[(j+(1 if x1<0 else 0))%4])
        bend(w,[(x,sign*r,h) for x,r,h in stations],.044,OAK[1])
        for x,r,h in stations[1:-1]:rod(w,(x,sign*(r*.73),.20),(x,sign*(r-.045),h+.03),.042,OAK[0],n=4)
    for (a,ra,ha),(b,rb,hb) in zip(stations,stations[1:]):
        for j in range(7):
            def p(x,r,t):return (x,r*.77*t,.23)
            t=j*2/7-1
            w.mesh([p(a,ra,t),p(b,rb,t),p(b,rb,t+.274),p(a,ra,t+.274)],[(0,1,2,3)],OAK[j%4])
    for x,r,h in (stations[0],stations[-1]):
        w.mesh([(x,-r*.7,.08),(x,r*.7,.08),(x,r,h),(x,-r,h)],[(0,1,2,3)],OAK[1])
    for xx in (2.02,2.24,2.46):box(w,xx,0,.64,.216,1.16,.067,OAK)
    for x,y in [(-1.86,-.28),(-1.15,-.29),(1.56,.23)]:barrel(w,x,y,.24,.28,.63)
    sack(w,.52,.18,.24,(.51,.40,.77))
    for i in range(3):box(w,-.15,-.73,.78+i*.033,2.20,.16,.03,OAK)
    rod(w,(-.24,0,.22),(-.24,0,3.63),.081,OAK[1],.039,n=16)
    rod(w,(-.39,-1.13,3.39),(-.09,1.11,3.39),.047,OAK[1],n=10)
    for sign in (-1,1):
        rod(w,(-.24,0,3.49),(-1.69,sign*.76,.75),.012,'b59a70')
        rod(w,(-.24,0,3.49),(1.90,sign*.73,.77),.012,'b59a70')
    rod(w,(2.07,-.20,.96),(3.28,-.34,.23),.045,OAK[1],.052,n=12)
    oval(w,(3.31,-.35,.22),(.244,.075,.087),OAK[2])
    ob=w.build('hull');ob.parent=root
    verts=[];faces=[]
    for j in range(9):
        v=j/8
        for i in range(21):
            u=i/20
            verts.append((-.38+.28*u-.28*math.sin(math.pi*v)*math.sin(math.pi*u), (u-.5)*(2.03-.14*v),3.34-1.28*v-.065*math.sin(math.pi*u)*v))
    for j in range(8):
        for i in range(20):
            p=j*21+i
            w.mesh([verts[t] for t in (p,p+1,p+22,p+21)],[(0,1,2,3)],['a45239','ad5a3e','b86040','a9533a'][i//5],True)
    rod(w,(-.38,-.97,2.04),(-.11,.97,2.04),.071,'a35138',n=14)
    for y in (-.80,0,.80):rod(w,(-.29,y,1.956),(-.29,y,2.13),.013,'b69a70')
    ob=w.build('canvas',(-.24,0,3.34));ob.parent=root
