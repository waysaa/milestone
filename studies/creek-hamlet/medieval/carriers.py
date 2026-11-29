from furnishings import *
from transport import horse_body,horse_leg,HOOFS

def cob(w,kind='draft'):
    horse_body(w)
    for j,(x,y) in enumerate(HOOFS):horse_leg(w,j,x,y)
    if kind=='donkey':
        for sign in (-1,1):
            loft(w,[(-1.77,sign*.08,1.71,.057,.048),(-1.74,sign*.13,1.92,.07,.045),(-1.72,sign*.17,2.08,.012,.013)],'796d58',12)
            basket(w,-.89,sign*.44,.72,.25,.39)
    if kind=='riding':
        oval(w,(-.98,0,1.36),(.31,.26,.12),'745239')
        for sign in (-1,1):
            box(w,-.79,sign*.28,1.18,.31,.14,.31,OAK[0]);bend(w,[(-1.13,sign*.27,1.3),(-1.10,sign*.37,.89),(-1.0,sign*.37,.89),(-1.03,sign*.27,1.30)],.018,IRON)

def handcart(w,load=True,two=False,root=None):
    count=2 if two else 1
    for j in range(count):
        y=(j-.5)*.66 if two else 0
        wheel(w,-.49,y,.32,.32)
        if root is not None:w.build('Barrow wheel',(-.49,y,.32)).parent=root
    for side in (-1,1):
        rod(w,(-.61,side*.16,.32),(.95,side*.32,.74),.046,OAK[1],n=8)
        rod(w,(.39,side*.24,.54),(.48,side*.27,.035),.036,OAK[0])
        box(w,-.03,side*.27,.62,.94,.066,.24,OAK)
    box(w,-.03,0,.53,.92,.56,.09,OAK[2])
    if root is not None:w.build('Barrow bed').parent=root
    if load:
        for x,y in [(-.21,-.03),(.19,.02)]:sack(w,x,y,.59,(.19,.25,.46))

def skiff(w,length,beam,h,cog=False,steering_oar=True):
    stations=[(-.50,.025,1.22),(-.41,.53,1),(-.22,.90,.88),(0,1,.83),(.25,.96,.86),(.43,.66,1),(.5,.40,1.13)]
    for sign in (-1,1):
        for (u,r,a),(v,s,b) in zip(stations,stations[1:]):
            def vert(t,k,hf,level):return (t*length,sign*k*beam*.5*(.30+.70*level),h*(.07+level*hf))
            for j in range(6):
                t=j/6;vtx=[vert(u,r,a,t),vert(v,s,b,t),vert(v,s,b,t+.163),vert(u,r,a,t+.163)]
                w.mesh(vtx,[(0,1,2,3),(3,2,1,0)],OAK[(j+1)%4])
            rod(w,vert(u,r,a,1),vert(v,s,b,1),.055 if not cog else .11,OAK[0],n=7)
            w.mesh([(u*length,-r*beam*.22,.23*h),(v*length,-s*beam*.22,.23*h),(v*length,s*beam*.22,.23*h),(u*length,r*beam*.22,.23*h)],[(0,1,2,3)],OAK[1])
    for u,r,hf in (stations[0],stations[-1]):
        w.mesh([(u*length,-r*beam*.15,.07*h),(u*length,r*beam*.15,.07*h),(u*length,r*beam*.5,(.07+hf)*h),(u*length,-r*beam*.5,(.07+hf)*h)],[(0,1,2,3),(3,2,1,0)],OAK[0])
    for t in (-.27,-.07,.14,.30):box(w,length*t,0,h*.58,.22 if not cog else .68,beam*(.68 if abs(t)>.24 else .84),.084,OAK[2])
    if cog:
        rod(w,(0,0,.36),(0,0,12),.21,OAK[0],.085,12);rod(w,(0,-3.55,9.74),(0,3.55,9.74),.12,OAK[1],n=12)
        bend(w,[(0,(j-5)*.67,9.53-.21*math.sin(j*math.pi/10)) for j in range(11)],.23,FLAX,12)
        # Heavy shrouds, ratlines, and the gathered lower corners of the square sail.
        for side in (-1,1):
            for j in range(4):
                foot=(-1.25+j*.82,side*1.69,1.72)
                rod(w,(0,side*.13,9.68),foot,.030,'8f7958',n=6)
            for k in range(1,11):
                t=k/12
                rod(w,(-1.25*(1-t),side*(1.69-1.56*t),1.72+t*7.96),(1.21*(1-t),side*(1.69-1.56*t),1.72+t*7.96),.021,'aa9369',n=5)
            cloth(w,-.05,side*2.61,9.58,.26,.76,'d5c6a0')
        box(w,4.52,0,1.73,2.83,2.10,.86,OAK[1])
        for side in (-1,1):
            for j in range(7):box(w,3.24+j*.42,side*1.13,2.54,.22,.15,.68,OAK[2])
            box(w,4.50,side*1.13,2.83,2.88,.15,.15,OAK[0])
        plank_floor(w,-4.91,0,1.82,2.06,1.82)
        for x in (-2.6,1.8):barrel(w,x,-.12,.54,.40,.99)
        for x in (-5.9,5.5):
            for y in (-1.45,1.45):rod(w,(0,0,11.52),(x,y,1.55),.035,'b19b74')
        plank_floor(w,4.54,0,2.19,2.64,beam*.60)
        for sy in (-1,1):rail(w,3.2,sy*beam*.30,2.5,0,3.05)
    elif steering_oar:
        rod(w,(length*.29,-.20,h*1.1),(length*.51,-.74,h*.18),.035,OAK[1])
        oval(w,(length*.51,-.74,h*.17),(.17,.079,.05),OAK[2],10)

def carrier(w,i,root=None):
    if i==47:
        handcart(w,root=root)
        if root is not None:w.build('Barrow load').parent=root
    if i==48:
        for sign in (-1,1):
            with placed(w,-.98,sign*.49,scale=1.10):cob(w)
        for x in (.21,2.40):
            for y in (-.96,.96):wheel(w,x,y,.61,.61)
        plank_floor(w,1.18,0,.79,3.28,1.69)
        for sign in (-1,1):
            for j in range(4):box(w,1.18,sign*.85,.94+j*.185,3.28,.10,.17,OAK)
            for x in (-.35,1.18,2.70):box(w,x,sign*.91,1.19,.11,.10,.87,OAK[0])
            rod(w,(-2.38,sign*.39,1.08),(.58,sign*.73,.77),.06,OAK)
        for x in (-.39,2.80):box(w,x,0,1.19,.12,1.70,.73,OAK)
        if root is not None:w.build('Draft team and wagon').parent=root
        oval(w,(1.16,0,1.44),(1.48,.79,.24),'c6a661',20)
        if root is not None:w.build('Wagon grain').parent=root
    elif i in (49,54,55):
        skiff(w,*{49:(5.8,2.30,.76),54:(4.1,1.25,.58),55:(14,3.82,1.85)}[i],i==55)
        if i==49:plank_floor(w,2.24,0,.75,1.12,.76)
        if i==54:basket(w,.56,0,.40,.27,.31)
    elif i in (50,56):
        with placed(w,.95,scale=.82 if i==50 else 1.05):cob(w,'donkey' if i==50 else 'riding')
    elif i==51:
        for sign in (-1,1):
            wheel(w,0,sign*.525,.44,.44);rod(w,(-1.45,sign*.39,.71),(.94,sign*.39,.50),.054,OAK)
        # Horizontal barrel with visible hoops and a tap.
        start=len(w.verts);barrel(w,0,0,0,.45,1.28)
        for j in range(start,len(w.verts)):
            x,y,z=w.verts[j];w.verts[j]=(z-.57,y,.89-x)
        rod(w,(.69,0,.76),(.86,0,.76),.037,GOLD)
    elif i==52:
        for y in (-.43,.43):
            bend(w,[(-1.6,y,.26),(-1.33,y,.08),(1.57,y,.08)],.093,OAK[0])
        for x in (-1.10,-.15,.95):box(w,x,0,.18,.24,1.11,.18,OAK)
        rod(w,(-1.41,0,.51),(1.41,0,.51),.26,OAK[0],.22,14)
    elif i==53:
        for y in (-.54,.54):wheel(w,.2,y,.44,.44)
        box(w,.18,0,.60,1.28,.94,.21,OAK);box(w,.18,.38,1.05,1.27,.15,.72,OAK[0])
        for z in (.78,1.17):
            box(w,.18,0,z,1.29,.83,.064,OAK[2])
            for j in range(4):pot(w,-.28+j*.29,-.04,z+.04,.105,.24,BRICK[j])
        for x in (-.44,.8):box(w,x,.32,1.12,.06,.07,.89,OAK)
        box(w,.18,0,1.60,1.42,1.01,.09,MADDER)
        for y in (-.30,.30):rod(w,(-1.33,y,.81),(-.45,y,.61),.036,OAK)
    elif i==57:
        for x in (-.61,.61):
            for s in (-1,1):rod(w,(x,s*.46,0),(x,0,1.03),.088,OAK,n=4)
        rod(w,(-.82,0,.94),(.83,0,.94),.18,OAK[2])
        for j in range(12):
            loftpts=[(-.43+j*.074,.19*math.cos(a*TAU/12),.94+.19*math.sin(a*TAU/12)) for a in range(13)]
            bend(w,loftpts,.030,FLAX,6)
        for y,z in [(0,.41),(.41,0)]:rod(w,(.74,-y,.94-z),(.74,y,.94+z),.046,OAK)
    elif i==58:
        for y in (-.29,.29):rod(w,(-1,y,.18),(1,y,.18),.041,OAK)
        box(w,0,0,.24,1.05,.70,.09,OAK[1])
        for x in (-.28,.25):box(w,x,0,.44,.47,.62,.34,OAK[2]);box(w,x,0,.51,.07,.65,.24,IRON)
