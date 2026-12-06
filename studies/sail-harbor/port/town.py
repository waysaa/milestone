from craft import *

WALL=['f0dab5','cf8e78','e9ba78','efddc2','dca78b','ddc296']
TILES=['a85d40','637d82','bd7850','b96549','7b7973','9d5d47']
def roof(w,d,h,rise,col,hip=False):
    for side in [-1,1]:
        def pt(u,v):
            return ((u-.5)*w*(1-(.31 if hip else .015)*v),side*(1-v)*d/2,h+rise*v)
        for j in range(5):
            for i in range(11):
                corners=[pt(a/11,b/5) for a,b in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]]
                face(corners if side<0 else corners[::-1],tint(col,.90+.16*((i*3+j*7)%9)/8))
            rail(pt(0,j/5),pt(1,j/5),.035,tint(col,.82))
        for i in range(12):rail(pt(i/11,0),pt(i/11,1),.034,tint(col,1.04))
        end=[(side*w/2,-d/2,h),(side*w/2,d/2,h),(side*w/2*(.69 if hip else .985),0,h+rise)]
        face(end if side>0 else end[::-1],col if hip else 'e6cda1')
    rail(pt(0,1),pt(1,1),.083,col)

def portal(x,y,z,w,h,piers=(-1,1),rib=.24):
    # Real open arch, with each voussoir and pier visible from the opposite side.
    r=w/2
    for s in piers:box(x+s*(r+.10),y,z+(h-r)/2,.23,.41,h-r,STONE)
    for i in range(10):
        a=i*pi/10;b=(i+1)*pi/10-.009
        poly=[(x+rr*cos(t),z+h-r+rr*sin(t)) for rr,t in [(r,a),(r+rib,a),(r+rib,b),(r,b)]]
        for s in [-1,1]:face([(xx,y+s*.22,zz) for xx,zz in poly],tint(STONE,.93+.07*(i%3)))
        for k in range(4):
            p,q=poly[k],poly[(k+1)%4]
            face([(p[0],y-.22,p[1]),(q[0],y-.22,q[1]),(q[0],y+.22,q[1]),(p[0],y+.22,p[1])],STONE)

def tower(x,y,z,r,h,kind):
    wall='ddbfa0'
    round_stack(x,y,z,[(0,r*1.12),(.28,r*1.12),(.42,r),(h*.70,r*.84),(h*.73,r*.99),(h*.76,r*.96),(h*.77,r*.80),(h,r*.71)],wall,10)
    for k in range(3):box(x,y-r*(.97-k*.08),z+h*(.29+k*.22),r*.23,.075,h*.09,IRON)
    if kind=='beacon':
        round_stack(x,y,z+h,[(0,r*.95),(.18,r),(.23,r*.67),(.98,r*.67)],'e8bc62',10)
        for i in range(8):
            a=i*pi/4;rail((x+r*.7*cos(a),y+r*.7*sin(a),z+h+.16),(x+r*.7*cos(a),y+r*.7*sin(a),z+h+1.03),.046,IRON)
    roofz=z+h+(1.04 if kind=='beacon' else 0)
    round_stack(x,y,roofz,[(0,r*1.05),(.17,r*1.02),(r*1.55,.07)],SEA,10)
    rail((x,y,roofz+r*1.5),(x,y,roofz+r*1.98),.045,BRASS)

def building(r):
    slot,ward,plan=r['slot'],r['ward'],r['plan']
    w=4.25+.24*(slot%4);d=3.25+.27*((slot+ward)%3);h=2.7+.37*((slot+2*ward)%4)
    wall=WALL[(slot//2+ward)%6];tile=TILES[(ward+slot//3)%6]
    if plan in ('stepped','warehouse','timber','hall','loggia'):h+=1.35
    if plan in ('court','shed'):w+=.51
    if plan=='stepped':wall='b27861'
    front=-d/2
    plinth=.26
    box(0,0,plinth/2,w+.23,d+.25,plinth,STONE,.09)
    if plan=='beacon':
        tower(0,0,0,2.04,15.1,'beacon')
        for j in range(4):
            a=j*pi/2
            with place(0,0,0,j*90):
                for k in range(4):
                    zz=2.0+k*2.58;rr=2.04*(1-.14*zz/10.57)
                    arch(0,-rr-.035,zz,.39 if k<3 else .47,.90)
                with place(0,-1.55,12.18,0,1.15):fitting('clock')
        for z,r in [(1.02,2.11),(5.24,1.96),(9.54,1.81),(14.34,1.71)]:
            round_stack(0,0,z,[(0,r),(.11,r+.041),(.25,r)],'ccb897',10)
        for k in range(10):
            a=k*pi/5;b=(k+1)*pi/5
            def rim(t,z):return (1.95*cos(t),1.95*sin(t),z)
            rail(rim(a,15.30),rim(a,16.11),.047,IRON);rail(rim(a,16.11),rim(b,16.11),.056,BRASS)
        return
    if plan=='gate':
        portal(0,0,.05,2.55,3.6)
        for s in [-1,1]:tower(s*1.78,0,0,.78,4.31,'tower')
        box(0,0,3.7,3.79,.80,.43,STONE);return
    if plan=='court':
        box(0,d*.28,h/2,w,d*.49,h,wall)
        with place(0,d*.28):roof(w+.27,d*.56,h,1,tile,True)
        for s in [-1,1]:
            box(s*w*.36,-d*.246,h*.39,w*.28,d*.558,h*.78,wall)
            with place(s*w*.36,-d*.246,0,90):roof(d*.65,w*.34,h*.78,.84,tile)
        portal(0,front+.04,0,w*.36,1.95)
    elif plan in ('shed','arcade','loggia'):
        body=d*.61
        box(0,d*.17,h/2,w,body,h,wall)
        for i in range(4):
            x=(i-1.5)*w/3.15
            if plan=='shed':post(x,front,h*.68,.17,DARK)
            if i<3 and plan!='shed':portal(x+w/6.3,front,.05,w/3.15-.24,h*.69,(-1,1) if i==2 else (-1,),rib=.112)
        if plan=='loggia':
            box(0,front+.55,h*.73,w+.22,1.48,.16,STONE)
            for i in range(17):box((i-8)*w/17,front,h*.73+.35,.08,.09,.7,STONE)
            box(0,front,h*.73+.69,w,.13,.1,STONE)
        roof(w+.48,d+.51,h,1.0,tile,plan!='shed')
    else:
        box(0,0,h/2,w,d,h,wall,.05)
        if plan in ('kiln','chimney'):
            tower(-w*.39,d*.24,0,.64,h+.8,'tower') if plan=='kiln' else round_stack(-w*.32,d*.24,h,[(0,.55),(.55,.43),(2.1,.34),(2.24,.41)],'975e44',8)
            if plan=='kiln':
                round_stack(w*.34,front-.13,0,[(0,.86),(.55,.85),(1.17,.54),(1.4,.25)],'b97555',14)
                box(w*.34,front-.89,.43,.60,.11,.50,IRON)
        if plan in ('dome','flat'):
            for k in range(2):box(0,0,h+k*.13,w+.28-k*.09,d+.29-k*.08,.14,STONE)
            for s in [-1,1]:box(0,s*d*.5,h+.31,w,.14,.44,wall)
            if plan=='dome' and r['name']!='航海学馆':
                for hh,rr in [(h+.2,1.21),(h+.72,1.07)]:
                    round_stack(0,0,hh,[(0,rr),(.49,rr)],STONE,16)
                profile=[(1.24*sin(k*pi/20),1.34*cos(k*pi/20)+.018) for k in range(11)]
                round_stack(0,0,h+1.04,profile,SEA,18)
                for i in range(10):
                    a=i*pi/5
                    for k in range(0,10,2):
                        rail((profile[k][1]*cos(a),profile[k][1]*sin(a),h+1.04+profile[k][0]),(profile[k+2][1]*cos(a),profile[k+2][1]*sin(a),h+1.04+profile[k+2][0]),.028,BRASS)
        else:
            high=plan in ('gable','stepped','warehouse','chapel')
            if high:
                with place(angle=90):roof(d+.36,w+.41,h,1.75,tile)
                if plan=='stepped':
                    for k in range(4):box(0,front-.08,h+k*.42,w*(1-k*.23),.29,.42,wall)
                    box(0,front-.08,h+1.81,.44,.31,.25,STONE)
            else:roof(w+.40,d+.43,h,1.05,tile,plan in ('hall','cellar'))
        if plan in ('tower','chapel'):
            if plan=='tower':
                tx=w*.24;ty=d*.12
                box(tx,ty,h+1.92,1.88,1.78,4.06,wall,.09)
                for level in [.36,2.45,3.94]:box(tx,ty,h+level,2.06,1.95,.14,STONE)
                arch(tx,ty-.93,h+2.52,.78,1.20)
                with place(tx,ty-.94,h+.86,0,.93):fitting('clock' if r['fit']=='clock' else 'dial')
                with place(tx,ty,h+4):roof(2.42,2.31,0,1.67,SEA,True)
                rail((tx,ty,h+5.55),(tx,ty,h+6.57),.047,BRASS);flag(tx,ty,h+6.52,.78,RED)
            else:
                tower(w*.31,d*.15,h*.39,.83,h+2.1,'tower')
                wheel(0,front-.12,h+.61,.39,'y',STONE)
        if plan=='warehouse':
            box(0,front-.03,h-.46,1.27,.09,1.06,DARK)
            rail((0,front,h+.63),(0,front-.87,h+.63),.09);rail((0,front-.82,h+.58),(0,front-.82,h-.37),.031)
        if plan=='hall':
            face([(-w*.32,front-.16,h-.09),(w*.32,front-.16,h-.09),(0,front-.16,h+1.03)],STONE)
            for s in [-1,1]:round_stack(s*w*.29,front-.27,0,[(0,.22),(.15,.19),(h-.22,.14),(h,.21)],STONE,9)
        if plan=='timber':
            for i in [-1,0,1]:box(i*w*.46,front-.06,(h+plinth)/2,.13,.14,h-plinth,DARK)
            for s in [-1,1]:
                rail((0,front-.1,h*.62),(s*w*.44,front-.1,h-.08),.063,DARK)
            box(0,front-.08,h*.58,w,.14,.12,DARK)
        arch(0,front-.08,.13,.87,1.71)
    # Front openings on open sheds are set into the rear wall.
    fy=-d*.137 if plan in ('arcade','shed','loggia') else d*.03 if plan=='court' else front
    for s in [-1,1]:
        x=s*w*.32
        arch(x,fy-.065,h*.53,.67,.96)
        if plan in ('timber','cellar','gable'):
            for side in [-1,1]:box(x+side*.45,fy-.074,h*.53+.40,.16,.08,.77,SEA)
    if plan in ('arcade','shed','loggia'):
        arch(0,fy-.075,.07,.91,1.80)
    if plan not in ('court','arcade','shed','loggia'):
        for side in [-1,1]:
            for k in range(int(h/.48)):
                box(side*(w/2-.09),front-.035,.26+k*.46,.33 if k%2 else .46,.14,.17,STONE)
        if h>4.1:
            box(0,front-.075,2.26,w+.11,.19,.12,STONE)
            for side in [-1,1]:
                x=side*w*.32
                box(x,front-.035,1.09,.69,.1,.89,IRON)
                for t in [-1,1]:box(x+t*.44,front-.056,1.09,.14,.10,.89,SEA)
                box(x,front-.11,1.09,.044,.1,.9,LINEN)
        if plan in ('stepped','gable','warehouse'):
            arch(0,front-.19,h+.18,.55,.68)
            for t in [-1,1]:
                box(t*.57,front-.09,h+.32,.25,.12,.44,STONE)
        if slot%3==0 and plan not in ('dome','flat'):
            x=-w*.24;y=d*.13
            box(x,y,h+1.03,.49,.51,1.76,wall)
            box(x,y,h+1.93,.61,.64,.17,STONE)
        if plan in ('hall','cellar','timber'):
            x=w*.21;y=-d*.32
            box(x,y,h+.46,.88,.79,.78,wall)
            box(x,y-.41,h+.43,.48,.064,.55,IRON)
            with place(x,y):roof(1.14,1.08,h+.84,.48,tile)
        if plan in ('timber','loggia','gable','stepped'):
            x=-w*.32
            box(x,front-.20,h*.54,.90,.37,.18,'9a6846')
            for k in range(6):
                crown(x+(k-2.5)*.12,front-.23,h*.54+.13,.13,.097,.12,'74864c')
                if k%2==0:crown(x+(k-2.5)*.12,front-.29,h*.54+.23,.067,.05,.07,'b45d64')
    if plan not in ('court','arcade','shed','loggia'):
        for sign in (-1,1):
            with place(sign*w*.5,0,0,sign*90):
                for y in (-d*.25,d*.23):
                    arch(y,-.042,h*.43,.51,.91)
                    box(y,-.124,h*.43-.025,.76,.24,.12,STONE,.026)
                if plan in ('timber','warehouse'):
                    for y in (-d*.41,0,d*.41):
                        box(y,-.047,(h-.05+plinth)/2,.12,.12,h-.05-plinth,DARK)
                    box(0,-.082,h*.39,d-.16,.13,.12,DARK)
                elif plan in ('chapel','hall'):
                    for y in (-d*.42,d*.42):
                        box(y,-.16,h*.32,.33,.37,h*.64,STONE,.055)
    # Street-facing rear elevations vary by trade. The upper row fronts
    # the carriage avenue as well as the harbour, with a second entrance.
    rear=d*.50 if plan not in ('court','shed','arcade','loggia') else d*(.525 if plan=='court' else .475)
    with place(0,rear,0,180):
        if slot>=5:
            arch(0,-.074,.18,1.02,1.96)
            for side in (-1,1):
                arch(side*w*.31,-.062,h*.49,.66,1.02)
                box(side*w*.31,-.17,h*.49-.012,.91,.29,.12,STONE,.03)
            if plan in ('warehouse','timber','loggia','gable','hall'):
                box(0,-.19,h*.61,1.75,.40,.16,WOOD)
                for side in (-1,1):
                    post(side*.90,-.43,2.17,.105,DARK)
                with place(0,-.34,2.19):roof(2.18,.95,0,.33,tile)
            with place(w*.38,-.16,1.75,0,.54):fitting('lamps')
        else:
            for u in (-w*.24,w*.24):
                arch(u,-.075,h*.48,.54,.80)
    if plan in ('shed','arcade','loggia','court'):
        sy=d*.19 if plan!='court' else d*.28
        for sign in (-1,1):
            with place(sign*w*.5,sy,0,sign*90):arch(0,-.057,h*.49,.72,.92)
    if r['name']=='航海学馆':
        from streets import navigation_lantern
        # The observatory roof replaces the little bathhouse cupola here.
        with place(0,0,h+.26,0,1.34):navigation_lantern()
    if plan=='dome':
        # Raised portico and a gilded compass tympanum mark the navigation school.
        for t in [-1,1]:
            round_stack(t*.80,front-.48,0,[(0,.22),(.16,.20),(2.37,.145),(2.51,.21)],STONE,12)
        box(0,front-.32,2.52,2.1,.76,.19,STONE)
        face([(-1.14,front-.73,2.60),(1.14,front-.73,2.60),(0,front-.73,3.45)],'eee0ba')
        for k in range(8):
            a=k*pi/4
            face([(.06*cos(a-1),front-.75,2.88+.06*sin(a-1)),(.26*cos(a),front-.75,2.88+.26*sin(a)),(.06*cos(a+1),front-.75,2.88+.06*sin(a+1))],BRASS)
    # Side windows keep the streets readable when orbiting from the quay.
    for s in [-1,1]:
        for j in [-1,1]:
            # Open galleries have side windows only on the enclosed half.
            if plan in ('shed','arcade','loggia') and j<0:continue
            side_y=j*d*.25
            box(s*(w*.5+.028),side_y,h*.58,.072,.53,.71,'506762')
            box(s*(w*.5+.082),side_y,h*.58,.036,.055,.68,LINEN)
    with place(w*.20,front-.64,.16,slot*9,.72):fitting(r['fit'])
    if plan in ('cellar','arcade','gable','flat'):
        for k in range(5):
            x=(k-2)*.45
            face([(x-.22,front-.03,2.14),(x+.22,front-.03,2.14),(x+.22,front-.96,1.87),(x-.22,front-.96,1.87)],LINEN if k%2 else [SEA,RED,BLUE][ward%3])
    if plan=='cellar':
        for s in [-1,1]:barrel(s*.9,front-.48,.12,.26)

def resident(r):
    idx,wear,tool=r['id'],r['clothes'],r['tool']
    skin=['be9474','caa17e','a97859','986c51','d4aa89'][idx%5]
    coat=['445d73','9f5749','58705c','a27a4a','687a86','7b5162'][idx%6]
    long=wear in ('长裙','长袍')
    for s in [-1,1]:
        with joint(1 if s<0 else 2):
            y=.05*s;rail((s*.115,y,.09),(s*.10,0,.72),.072,'766a59')
            box(s*.115,y-.07,.092,.17,.29,.14,DARK,.04)
            if not long:round_stack(s*.105,0,.49,[(0,.082),(.06,.117),(.23,.15),(.32,.084)],coat,9)
    if long:loft([ring(0,0,h,b,14,.77) for h,b in [(.15,.40),(.22,.37),(.39,.34),(.82,.20)]],lambda j,i:tint(coat,.88+.1*(i%2)))
    loft([ring(0,0,h,b,12,.72) for h,b in [(.72,.22),(.85,.20),(1.07,.26),(1.26,.245),(1.31,.17)]],coat)
    round_stack(0,0,.85,[(0,.212),(.05,.21)],DARK,12)
    if wear in ('围裙','长裙'):
        face([(-.14,-.15,1.19),(.14,-.15,1.19),(.16,-.18,.85),(.25,-.23,.39),(-.23,-.23,.40),(-.15,-.18,.85)],'d5bd94')
    if wear in ('披肩','长袍'):loft([ring(0,.03,h,b,12,.86) for h,b in [(1.02,.35),(1.22,.30),(1.33,.16)]],tint(coat,.72))
    for k in range(4):box(.018,-.176,1.20-k*.077,.028,.029,.032,BRASS)
    arms=[((-.26,0,1.2),(-.32,-.065,.97),(-.17,-.24,.96)),((.26,0,1.2),(.34,-.075,1.04),(.29,-.27,1.06))]
    for a,b,c in arms:
        with joint(3 if a[0]<0 else 4):
            rail(a,b,.094,coat);rail(b,c,.064,LINEN);crown(*c,.068,.066,.074,skin)
    with joint(5):
        crown(0,-.006,1.48,.155,.141,.193,skin)
        box(0,-.143,1.48,.051,.066,.068,skin,.01)
        for s in [-1,1]:box(s*.059,-.135,1.514,.026,.020,.019,DARK)
        for side in [-1,1]:
            crown(side*.147,.005,1.483,.037,.041,.055,skin)
            rail((side*.033,-.137,1.538),(side*.084,-.125,1.545),.008,DARK)
        rail((-.038,-.138,1.434),(.036,-.141,1.431),.008,'955e52')
        crown(0,.043,1.565,.16,.13,.12,DARK)
        for i in range(9):
            a=i*pi/8
            crown(.139*cos(a),.118*sin(a)+.018,1.49+.013*sin(3*a),.049,.055,.091,DARK)
    for side in [-1,1]:
        face([(side*.042,-.125,1.27),(side*.202,-.08,1.29),(side*.132,-.162,1.195)],LINEN)
    if idx%3==1 and wear not in ('长裙','头巾'):
        for k in range(5):
            crown((k-2)*.046,-.087-.022*cos((k-2)*.55),1.393+.022*abs(k-2),.041,.036,.044,'785744')
    with joint(5):
        if wear=='皱领':
            for k in range(14):crown(.164*cos(k*pi/7),.149*sin(k*pi/7),1.32,.059,.04,.035,LINEN)
        if wear in ('长裙','长袍','头巾'):
            crown(0,.03,1.61,.174,.15,.11,LINEN if wear!='长袍' else '9e937a')
            face([(-.14,.07,1.61),(.14,.07,1.61),(.14,.17,1.31),(-.1,.15,1.37)],LINEN)
        else:
            broad=wear=='披肩' or idx%4==0
            round_stack(0,0,1.585,[(0,.25 if broad else .18),(.03,.26 if broad else .20),(.055,.165),(.13,.14 if broad else .183),(.17,.093)],DARK if broad else coat,12)
    with joint(4):
        with place(.23,-.30,1.0,-14,.47):
            if tool in ('木槌','手杖','羽笔','旗帜','钥匙','角尺','梭子'):
                rail((0,0,-.29),(.085,0,1.09 if tool=='手杖' else .60),.046,WOOD)
                if tool=='木槌':box(.07,0,.58,.37,.18,.17,WOOD)
                if tool=='旗帜':flag(.08,0,.6,.74,RED)
                if tool=='羽笔':face([(.05,0,.30),(.13,.02,.75),(.28,.025,.85),(.17,0,.45)],LINEN)
                if tool in ('角尺','钥匙','梭子'):rail((0,0,.04),(.34,0,.04),.05,BRASS)
            elif tool in ('卷图','帆卷'):
                rail((-.50,0,.13),(.50,0,.13),.103,LINEN)
                rail((-.05,0,.13),(.04,0,.13),.112,RED)
            elif tool=='船票' or tool=='文书' or tool=='账册':
                box(0,0,.06,.43,.33,.066,DARK if tool=='账册' else LINEN)
                box(0,0,.10,.39,.30,.012,LINEN)
            elif tool=='星盘':wheel(0,0,.16,.27,'y',BRASS)
            else:
                kind={'麻束':'fibre','木板':'planks','秤盘':'bowls','账册':'book','小桶':'barrels','瓷瓶':'glass','卷图':'scroll','船票':'tickets','陶杯':'cups','信囊':'bales','布匹':'cloth','帆卷':'scroll','铜壶':'jars','风灯':'lamps','药篮':'roots','文书':'sheets'}[tool]
                fitting(kind)
