from math import sin,cos,pi
from craft import *

def clothpoint(x,z,width,drop,u,v):
    return (x+.23*width*sin(pi*u)*sin(pi*v)+.085*width*v,
            (u-.5)*width*(1-.14*v)+v*.12,
            z-drop*v+.095*width*(abs(2*u-1)**1.6)*v)
def square(x,z,width,drop,accent,striped=False):
    rail((x,-width*.55,z),(x,width*.55,z),.055,DARK)
    for i in range(8):
        for j in range(4):
            c=accent if striped and j==3 else tint(LINEN,.95+.05*(i%3)/2)
            face([clothpoint(x,z,width,drop,u/8,v/4) for u,v in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]],c)
        a=clothpoint(x,z,width,drop,i/8,0);b=clothpoint(x,z,width,drop,i/8,.5);d=clothpoint(x,z,width,drop,i/8,1)
        rail(a,b,.008,'c7b38f');rail(b,d,.008,'c7b38f')

def foreaft(x,z,size,rig,col):
    # Seams follow the curved panel rather than drawing across the sail's belly.
    if rig=='三角帆':a,b,c=(-.70,.02,.23),(.58,0,-.38),(-.41,.15,-.85)
    elif rig=='纵帆':a,b,c=(0,0,.03),(-.65,.12,-.17),(-.72,.16,-.80)
    else:a,b,c=(0,0,.03),(-.63,.12,-.19),(-.70,.18,-.87)
    def pt(p):return (x+size*p[0],size*p[1],z+size*p[2])
    root=(.01,0,-.82)
    rail(pt(a),pt(b),.068,WOOD)
    for j in range(7):
        def edge(t,last):
            p=b if last else a;q=c if last else (c if rig=='三角帆' else root)
            return tuple(p[k]*(1-t)+q[k]*t+(.053*sin(t*pi) if k==1 else 0) for k in range(3))
        p,q,r,s=[pt(edge(t,last)) for t,last in [(j/7,False),(j/7,True),((j+1)/7,True),((j+1)/7,False)]]
        face([p,q,r,s],tint(col,.94+.055*(j%3)/2))
        if rig=='硬帆' or j%2==0:rail(p,q,.033 if rig=='硬帆' else .009,DARK if rig=='硬帆' else 'c8ae85')
    if rig=='斜撑帆':rail(pt(root),pt(b),.044,WOOD)

DECK_LOAD={
'陶罐货架':'jars','原木束':'timber','酒桶架':'barrels','软包货垛':'bales','盐筐':'measure','瓷箱':'trunks','绳缚货包':'bales','双耳油罐':'jars','彩布卷':'cloth','果筐':'roots','信箱':'trunks','测深索':'coil','探杆架':'oars','海图桌':'chart','延绳篮':'coil','贝筐':'measure','水桶':'barrels','补帆台':'canvas','信旗架':'flags'}
def ship(r):
    L,B,rig,n,fit,hull=r['length'],r['beam'],r['rig'],r['masts'],r['fit'],r['hull']
    tall=hull in ('galleon','carrack','fluyt')
    galley=hull in ('galley','xebec')
    flat=hull in ('barge','junk','hoy')
    D=B*(.46 if tall else .27 if flat or galley else .34)
    accent={'战船':['394e66','9e453b','4b7473'],'货船':['487f76','93583c','577389'],'客船':['914c52','3f797f','ab8349'],'作业船':['7c8758','ae6747','477d85']}[r['group']][r['id']%3]
    def station(t,s,k):
        belly=(sin(pi*t)**(.52 if flat else .85))*(1.07-.19*t)
        aft=(.54 if tall or hull=='junk' else .27 if flat else .06)*(1-t)**6
        rise=(.35 if tall else .15)*(1-t)**4+(.25 if hull in ('dhow','gondola','xebec') else .13)*t**5
        wide=(belly+aft)*B*.5
        width=wide*(.18+.82*sin(k*pi*(.65 if hull=='fluyt' else .52)))
        return ((t-.5)*L+(t**7)*k*.045*L,s*width,D*(-.34+k*(1.34+rise)))
    boards=['4f443c','65503e','886046','a4754d','9b704c','af804e',accent,'ae8656']
    for side in [-1,1]:
        for j in range(8):
            for i in range(18):
                ts=[(i/18,j/8),((i+1)/18,j/8),((i+1)/18,(j+1)/8),(i/18,(j+1)/8)]
                face([station(t,side,k) for t,k in ts],tint(boards[j],.96+.055*sin(i*1.6+j)))
        for k in [.75,1]:
            for i in range(18):rail(station(i/18,side,k),station((i+1)/18,side,k),.026*B,BRASS if tall else WOOD)
        if tall and r['group']=='战船':
            for i in range(8):
                a=.23+i*.072;b=a+.028
                face([(x,y+side*.022,z) for (x,y,z) in [station(a,side,.70),station(b,side,.70),station(b,side,.83),station(a,side,.83)]],IRON)
    for i in range(20):
        a=i/20;b=(i+1)/20
        face([station(a,-1,1),station(b,-1,1),station(b,1,1),station(a,1,1)],tint('b4966b',.93+.06*(i%3)))
    face([station(0,s,k) for s,k in [(-1,0),(1,0),(1,1),(-1,1)]],WOOD)
    if tall or hull in ('race','junk'):
        aft=-.32*L;w=.68*B;h=D*(.77 if hull in ('carrack','galleon') else .48)
        box(aft,0,D+h/2,.24*L,w,h,accent,.12)
        box(aft,0,D+h,.27*L,w*1.06,.12,BRASS,.1)
        for side in [-1,1]:
            for k in range(4):box(aft+(k-1.5)*L*.045,side*w*.508,D+h*.61,.027*L,.044,h*.46,'e6c885')
        for k in range(5):box(aft-L*.12-.018,(k-2)*w*.145,D+h*.45,.052,w*.10,h*.45,'e5ca8e')
        rail((aft-.12*L,0,D+h),(aft-.12*L,0,D+h+.92),.045);flag(aft-.12*L,0,D+h+.9,.85,accent)
    if n:
        if not flat:
            rail((.34*L,0,D),(.65*L,0,D+.125*L),.024*B,WOOD)
        for i in range(n):
            f=([.02],[-.17,.21],[-.30,.005,.28])[n-1][i]
            x=f*L
            size=(.43 if n==1 else .41 if n==2 else .395)*L*(.76 if n==3 and i==0 else .89 if i==n-1 and n>1 else 1)
            z=D+size
            rail((x,0,D-.12),(x,0,z+.28),.029*B,DARK)
            for s in [-1,1]:
                for dx in [-.07,.055]:
                    rail((x+dx*L,s*B*.36,D+.10),(x,0,z-.24),max(.014,B*.006),'766954')
                if tall:
                    for k in range(1,8):
                        t=k*.099;rail((x-.07*L*(1-t),s*B*.36*(1-t),D+t*(size-.24)),(x+.055*L*(1-t),s*B*.36*(1-t),D+t*(size-.24)),.016,'84745a')
            sail='三角帆' if rig=='混合帆' and i==0 else '横帆' if rig=='混合帆' else rig
            if sail=='横帆':
                with place(x,0,0,-24 if i%2 else -17):
                    square(0,z-size*.28,size*.72,size*.46,accent,r['id'] in (1,4,21))
                    square(0,z-.09,size*.48,size*.23,accent)
                if n==3 and i==1:round_stack(x,0,z-size*.24,[(0,.17*B),(.18,.18*B)],WOOD,10)
            else:foreaft(x,z-.05,size,sail,'cfaa77' if sail=='硬帆' else LINEN)
            flag(x,0,z+.28,.13*L,accent)
        if n>1:rail((-.22*L,0,D+.30*L),(.22*L,0,D+.30*L),.021,'766954')
    if fit in DECK_LOAD:
        for i in range(2 if r['group']=='货船' else 1):
            with place((.09-i*.22)*L,0,D+.06,0,min(1.55,B*.43)):fitting(DECK_LOAD[fit])
    elif fit in ('朝圣客舱','绸幔华盖','有窗客舱','遮阳凉棚','演奏亭','仪仗座棚','邮袋座舱'):
        w=B*.69;length=L*.40;h=.66+.12*B
        for s in [-1,1]:
            for k in range(4):box((k-1.5)*length/3,s*w/2,D+h*.51,.085,.085,h,WOOD)
            for k in range(3):
                if fit in ('有窗客舱','朝圣客舱','邮袋座舱'):
                    box((k-1)*length/3,s*w/2,D+h*.29,length/3,.08,h*.55,accent)
                else:face([((k-1.5)*length/3,s*w/2,D+h),((k-.5)*length/3,s*w/2,D+h),((k-1.4)*length/3,s*w*.53,D+h*.45)],accent)
            face([(-length*.57,0,D+h*1.33),(length*.57,0,D+h*1.33),(length*.57,s*w*.60,D+h),(-length*.57,s*w*.60,D+h)],LINEN)
    elif fit=='人字吊架':
        for s in [-1,1]:rail((-.22*L,s*B*.36,D),(.23*L,0,D+B),.12)
        rail((.23*L,0,D+B),(.23*L,0,D+.55),.03)
    elif fit=='晒网架':
        for i in range(11):
            x=(-.26+i*.048)*L;rail((x,-B*.20,D+1.25),(x+.41,B*.20,D+.25),.032,'718776')
            if i<4:rail((-.26*L,-B*.2+i*.12,D+1.25-i*.24),(.24*L,-B*.2+i*.12,D+1.25-i*.24),.03)
    elif r['group']=='货船' or fit in ('高艉廊','低艉廊','雕金艉楼','短艉楼','双层舷窗'):
        for i in range(6):box((i-2.5)*.045*L,0,D+.11,.044*L,B*.44,.18,WOOD if i%2 else DARK)
    else:
        for i in range(4):box((i-1.5)*L*.13,0,D+.097,.12,B*.69,.095,WOOD)
    if galley or fit in ('双桨','偏置桨位','横向长凳'):
        count=10 if galley else 1 if fit=='偏置桨位' else 3
        for s in ([-1] if fit=='偏置桨位' else [-1,1]):
            for k in range(count):
                x=(-.30+k*.62/max(1,count-1))*L
                rail((x,s*.28*B,D+.23),(x-.68,s*.91*B,.12),.041,WOOD)
                rail((x-.52,s*.78*B,.21),(x-.78,s*.97*B,.07),.085,'b58c58')

    # Continuous bulwarks follow the sheer. Gaps amidships mark the boarding position.
    for side in [-1,1]:
        for i in range(19):
            if i in (9,10) and (not tall or r.get('id')==11 and side==1):continue
            a=(i+.25)/20;b=(i+1.25)/20
            pa=station(a,side,1);pb=station(b,side,1)
            H=.13 if B<2 else .21 if flat else .33+.024*B
            qa=(pa[0],pa[1],pa[2]+H);qb=(pb[0],pb[1],pb[2]+H)
            rail(qa,qb,.031 if B<2 else .047,BRASS if tall else 'bd945e')
            if i%2==0:rail(pa,qa,.047,DARK)
            if tall:
                face([pa,pb,(pb[0],pb[1],pb[2]+H*.53),(pa[0],pa[1],pa[2]+H*.53)],accent)
        if tall and r['group']=='战船':
            for i in range(7):
                a=.23+i*.078;b=a+.036
                p=[station(t,side,k) for t,k in [(a,.52),(b,.52),(b,.67),(a,.67)]]
                p=[(x,y+side*.073,z) for x,y,z in p]
                face(p,'323b39')
                for p0,p1 in zip(p,p[1:]+p[:1]):rail(p0,p1,.028,BRASS)
    if n>1 and rig not in ('无帆','三角帆','硬帆') and not flat:
        bx=.64*L;tip=D+.12*L;top=D+.30*L
        A=(.275*L,0,top);B1=(bx,0,tip);C=(.36*L,.03*B,D+.074*L)
        rail(A,B1,.025,'84745a')
        for k in range(6):
            def linept(p,q,t):
                return tuple(u*(1-t)+v*t+(.07*B*sin(t*pi) if i==1 else 0) for i,(u,v) in enumerate(zip(p,q)))
            face([linept(A,B1,k/6),linept(A,B1,(k+1)/6),linept(C,B1,(k+1)/6),linept(C,B1,k/6)],tint(LINEN,.94+.045*(k%2)))
    if tall or hull=='race':
        aft=-.32*L;h=D*(.77 if hull in ('carrack','galleon') else .48);top=D+h
        for s in [-1,1]:
            y=s*.355*B
            box(aft,y,D+h*.28,.26*L,.075,.061,BRASS)
            for k in range(6):
                x=aft+(k-2.5)*.045*L;rail((x,y,top+.06),(x,y,top+.49),.04,DARK)
                if k<5:rail((x,y,top+.49),(x+.045*L,y,top+.49),.049,BRASS)
            for k in range(4):
                x=aft+(k-1.5)*L*.045
                for xx in [x-.016*L,x+.016*L]:box(xx,y,D+h*.60,.04,.13,h*.50,BRASS)
                box(x,y,D+h*.59,.035*L,.13,.038,WOOD)
        # Stern balcony, paired lanterns and high carved cheeks.
        box(aft-.125*L,0,top+.06,.075*L,.75*B,.11,WOOD,.06)
        for k in range(9):
            y=(k-4)*.086*B
            rail((aft-.16*L,y,top+.08),(aft-.16*L,y,top+.48),.035,BRASS)
        rail((aft-.16*L,-B*.36,top+.5),(aft-.16*L,B*.36,top+.5),.047,BRASS)
        for s in [-1,1]:
            x=aft-.134*L;y=s*B*.32
            rail((x,y,top+.25),(x,y,top+1.04),.05,DARK)
            round_stack(x,y,top+.94,[(0,.13),(.07,.16),(.30,.13),(.38,.045)],'d5aa5f',6)
        prow=station(.98,1,1)
        rail((prow[0]-.41,0,prow[2]-.74),(prow[0]+.54,0,prow[2]+.42),.14,BRASS)
        crown(prow[0]+.53,0,prow[2]+.46,.22,.15,.18,'d4a960')
    if L>8:
        ax=.32*L;deck=D+.08
        for s in [-1,1]:box(ax,s*B*.13,deck+.19,.15,.18,.38,DARK)
        rail((ax,-B*.18,deck+.33),(ax,B*.18,deck+.33),.105,'9a7752')
        wheel(ax,-B*.16,deck+.33,.23,'y',DARK)
        for x,s in [(ax,-1),(-.19*L,1)]:
            with place(x,s*B*.25,deck+.06,0,.66):fitting('coil')
    # Crew and passengers share the port's figure scale. A helmsman stands where the tiller meets the deck.
    from models import person
    deck=D+.10
    for k in range(4 if L>=18 else 2 if L>=8 else 1):
        if k==0 and tall:x,y,z=-.32*L,0,D+(D*.77 if hull in ('carrack','galleon') else D*.48)+.10
        else:x,y,z=([-.20,.17,.27,-.07][k]*L,[-.23,.24,-.21,.25][k]*B,deck)
        r.setdefault('crew',[]).append([round(x,3),round(z,3),round(-y,3),[-27,62,-90,129][k]])
        with joint(20+k),place(x,y,z,[-27,62,-90,129][k],.88 if L<8 else 1):
            person(0,0,0,['4b646b','ae674e','897a58','6d7858'][(k+r['id'])%4])
