"""Fish quay, outdoor kitchens and the daily rounds of market-day residents."""
import json
from daily import *
from street_architecture import stall_canvas,cap,lean_roof,THATCH,WHITE,WINE
from herbarium import flower,leaf
from riverfront import lawn

# In metres, with the front of a stall facing the street to its south.
PITCHES=[
 (-3.5,-12.22,'fish','506f82'),(1.48,-13.03,'bread','ad624a'),(5.84,-12.38,'flowers','ac8450'),
 (10.12,-13.17,'soup','ab7046'),(14.82,-13.47,'linen','5a8481'),
 (18.73,-14.0,'cheese','aa8452'),(-12.4,-14.14,'fruit','877b4c'),
 (-12.3,10.95,'bread','a85b48'),(15.17,7.26,'fruit','71804f'),(22.47,17.23,'flowers','aa795c'),
 (-29.61,6.78,'soup','8e7351'),(36.32,19.18,'linen','608b91'),(36.72,-1.89,'fish','6b8395')]

def crate(w,x,y,z,dx,dy,h):
    for k in range(3):
        for side in (-1,1):
            box(w,x,y+side*dy/2,z+(k+.5)*h/3,dx,.043,h/3-.018,OAK[2])
            box(w,x+side*dx/2,y,z+(k+.5)*h/3,.043,dy,h/3-.018,OAK[1])
    for a in (-1,1):
        for b in (-1,1):box(w,x+a*(dx/2-.036),y+b*(dy/2-.033),z+h/2,.064,.068,h+.035,OAK[0])

def fish(w,x,y,z,length,shade):
    oval(w,(x,y,z),(.47*length,.115*length,.098*length),shade,12)
    extrude(w,[(x-.33*length,z),(x-.62*length,z+.13*length),(x-.58*length,z-.12*length)],y-.034,y+.034,shade)
    for s in (-1,1):oval(w,(x+.30*length,y+s*.078*length,z+.027*length),(.023,.018,.023),DARK,8)

def loaf(w,x,y,z,r):
    oval(w,(x,y,z),(.96*r,.66*r,.47*r),'be824b',12)
    for j in range(3):rod(w,(x+(j-1)*r*.36-.05,y-r*.23,z+r*.38),(x+(j-1)*r*.36+.04,y+r*.22,z+r*.38),.019,'e9bf85',n=5)

def umbrella(w,x,y,col,r=1.55):
    rod(w,(x,y,.04),(x,y,2.96),.055,OAK[2])
    for j in range(12):
        a=j*TAU/12;b=(j+1)*TAU/12;m=(a+b)/2
        pt=lambda u,h,s:(x+r*s*math.cos(u),y+r*s*math.sin(u),h)
        ps=[(x,y,2.87),pt(a,2.41,.77),pt(a,2.23,1),pt(m,2.19,1.02),pt(b,2.23,1),pt(b,2.41,.77)]
        w.mesh(ps,[tuple(range(6)),tuple(reversed(range(6)))],col if j%3 else 'e4ce9f')
        rod(w,(x,y,2.69),pt(a,2.23,1),.021,OAK[1],n=5)
    oval(w,(x,y,2.91),(.074,.074,.11),GOLD,8)

def pitch(w,kind,col):
    if kind in ('fish','linen','bread'):
        for x in (-1.42,1.42):box(w,x,.64,1.37,.093,.093,2.74,OAK[0])
        stall_canvas(w,0,.66,2.79,3.01,1.37,col)
    elif kind in ('flowers','cheese'):umbrella(w,.34,.37,col,1.46 if kind=='flowers' else 1.32)
    elif kind=='fruit':
        lean_roof(w,0,.39,2.12,2.5,1.31,.52,THATCH)
        for x in (-1.11,1.11):box(w,x,.03,1.12,.095,.10,2.24,OAK[1])
    if kind=='soup':
        for x in (-1.22,.08):rod(w,(x,-.07,0),(x,-.07,1.85),.074,OAK[0])
        rod(w,(-1.34,-.07,1.79),(.19,-.07,1.79),.068,OAK[1])
        for j in range(11):
            a=j*TAU/11;oval(w,(-.57+.46*math.cos(a),-.07+.41*math.sin(a),.15),(.175,.14,.13),STONE[j%6],8)
        for j in range(5):
            a=j*2.4;loft(w,[(-.57+.18*math.cos(a),-.07+.13*math.sin(a),.15,.15,.14),(-.54+.17*math.cos(a),-.10+.13*math.sin(a),.54+.13*(j%2),.01,.01)],['d9753c','e8a345'][j%2],7)
        bowl(w,-.57,-.07,.56,.38,.39,'545451');loft(w,[(-.57,-.07,.89,.32,.32),(-.57,-.07,.90,.32,.32)],'b59153',14)
        bend(w,[(-.91,-.07,.87),(-.57,-.07,1.23),(-.22,-.07,.87)],.024,IRON);rod(w,(-.57,-.07,1.25),(-.57,-.07,1.78),.019,IRON)
        table(w,.84,-.22,1.13,.82,.77)
        for j in range(3):bowl(w,.50+j*.29,-.30,.84,.14,.105,BRICK[1])
        return
    table(w,0,-.32,2.40,.88,.77)
    if kind=='fish':
        crate(w,-.47,-.35,.84,1.17,.70,.13)
        for k in range(5):fish(w,-.50,-.58+k*.113,1.00,.75,'8a9e94' if k%2 else '79939c')
        bowl(w,.72,-.31,.83,.32,.26,OAK[2]);fish(w,.77,-.32,1.1,.51,'acac87')
        with placed(w,-1.33,.34):frame(w,0,0,.84,1.9);net(w,-.4,0,.32,.81,1.39)
        basket(w,1.39,-.13,.04,.34,.40)
    elif kind=='bread':
        for k in range(8):loaf(w,-.78+(k%4)*.50,-.54+.38*(k//4),.97,.232 if k%3 else .26)
        basket(w,-1.34,.25,.03,.30,.51)
        for j in range(5):oval(w,(-1.36+j*.063,.24,.65),(.074,.084,.33),'c18d52',10)
    elif kind=='flowers':
        for j in range(5):
            x=(j-2)*.40;y=-.3+.1*math.cos(j);pot(w,x,y,.83,.155,.30)
            for k in range(7):
                a=k*2.4;xx=x+.13*math.cos(a);yy=y+.13*math.sin(a);z=1.37+.13*math.cos(k)
                rod(w,(x,y,1.05),(xx,yy,z),.014,LEAF,n=4);flower(w,xx,yy,z,.102,['c37b79','caa75a','9283a5','e2cbb2','ad7078'][j])
        fruit(w,-1.22,.43,.03,'c49c56')
    elif kind=='linen':
        for j,c in enumerate((WINE,BLUE,'d4ac66','817b60')):
            x=-.87+j*.52;rod(w,(x,-.67,.96),(x,-.03,.96),.12,c,n=12)
        cloth(w,-.80,-.78,.88,1.24,.65,BLUE)
        with placed(w,-1.24,.38):frame(w,0,0,.74,2.14);cloth(w,-.30,0,2.02,.63,1.37,WINE)
    elif kind=='fruit':
        for j,c in enumerate(('a15f4a','a6a657','bf894b')):fruit(w,-.77+j*.77,-.34,.84,c)
        crate(w,1.39,.39,.04,.74,.67,.52)
    else:
        for j in range(5):
            x=-.78+(j%3)*.67;y=-.50+(j//3)*.34
            loft(w,[(x,y,.84,.23,.22),(x,y,1.03,.24,.23),(x,y,1.06,.22,.21)],['e4bb6c','cba25e'][j%2],14)
        pot(w,1.26,.24,.03,.29,.50);pot(w,1.48,-.15,.03,.22,.42)

def line(w,a,b,flags=True):
    ax,ay,az=a;bx,by,bz=b
    def p(t):return (ax+(bx-ax)*t,ay+(by-ay)*t,az+(bz-az)*t-.40*math.sin(math.pi*t))
    bend(w,[p(j/12) for j in range(13)],.020,FLAX,6)
    for j in range(1,12):
        if not flags and j%2:continue
        x,y,z=p(j/12);xx,yy,zz=p(j/12+.043)
        if flags:
            pts=[(x,y,z),(xx,yy,zz),((x+xx)*.5+.08,(y+yy)*.5+.07,z-.33-.07*(j%3))]
            w.mesh(pts,[(0,1,2),(2,1,0)],[WINE,FLAX,BLUE,'c9a65c'][j%4])
        else:cloth(w,x,y,z,.56+.16*(j%3),.56+.13*(j%3),[WHITE,'b7b6a7','b87067'][j%3])

def furniture(w):
    palette_=['b9ab90','b3a58d','c5b99f','c5b49a','baa990','b5ae98']
    for x,y,dx,dy in [(6.2,-14.35,25.1,4.48),(-12,10.33,9.2,3.42),(12.4,9.12,11.2,2.97)]:
        with placed(w,x,y,.026):paving(w,0,0,dx,dy,palette_,.46)
    for x,y,kind,col in PITCHES:
        with placed(w,x,y,.087):pitch(w,kind,col)
    # Low waterfront parapet, open to the landing and to the bridge throughway.
    for start,end in [(-14.2,-10.33),(-5.10,1.54)]:
        for j in range(round((end-start)/.48)):
            x=start+j*.48;y=-4.46+.18*math.sin(x*.38)
            box(w,x,y,.22,.47,.48,.42,STONE[(j+2)%6])
            box(w,x,y,.46,.49,.54,.095,STONE[(j+1)%6])
            if j%5==0:box(w,x,y,.69,.46,.53,.43,STONE[(j+3)%6])
    for x,y,z in [(-4.98,-11.64,2.38),(2.87,-12.52,2.38),(13.47,-12.92,2.38)]:
        lantern(w,x,y,z)
    # Mooring line, bundled net floats, traps and wet steps at the fish landing.
    for j in range(6):
        u=-4.34+j*.27;y=-10.17+.07*math.sin(j)
        oval(w,(u,y,.27),(.105,.076,.083),OAK[2],9)
        if j<5:rod(w,(u,y,.27),(u+.27,-10.17+.07*math.sin(j+1),.27),.015,FLAX,n=6)
    for j in range(3):
        box(w,.62,-9.49+j*.22,.10-j*.082,1.49,.29,.13,STONE[j])
    for x in (-4.12,2.82):
        for j in range(4):
            a=j*TAU/4
            bend(w,[(x+.37*math.cos(a),-10.19+.32*math.sin(a),.12),(x+.28*math.cos(a),-10.19+.22*math.sin(a),.48),(x,-10.19,.56)],.028,'ae9161',6)
        for j in range(4):
            r=.33-.061*j;loft(w,[(x,-10.19,.17+j*.095,r,r*.83),(x,-10.19,.195+j*.095,r,r*.83)],'a78756',12)
    for x,y in [(8.72,-15.69),(12.0,-15.94)]:
        table(w,x,y,2.09,.75,.76)
        for off in (-.70,.69):table(w,x,y+off,1.98,.34,.42)
        for j in range(3):bowl(w,x-.55+j*.50,y+.10*(-1)**j,.825,.14,.095,BRICK[1])
        pot(w,x+.08,y+.14,.83,.13,.24)
    for a,b in [((-5.41,-11.97,4.29),(3.33,-12,4.08)),((3.33,-12,4.08),(13.32,-12.05,4.14)),
                ((-15.1,12.10,4.19),(-4.1,12.11,4.46)),((6.53,11.37,4.15),(16.57,10.93,4.61))]:
        for x,y,z in (a,b):rod(w,(x,y,.05),(x,y,z+.10),.10,OAK[0],.057,8)
        line(w,a,b)
    line(w,(-18,26.7,3.1),(-10.90,24.94,3.26),False)
    # Narrow timber fish landing and stone apron follow the near edge of the water.
    for j in range(28):
        x=-4.82+j*.33;y=-9.76-.29*math.sin(x*.52)
        box(w,x,y,.105,.31,1.08,.115,OAK[1 if j%3 else 2])
        if j%5==0:
            rod(w,(x,y+.39,-.62),(x,y+.39,.36),.10,OAK[0],n=9)
            loft(w,[(x,y+.39,.31,.108,.108),(x,y+.39,.38,.108,.108)],'a99c7d',9)
    for x,y in [(-4.49,-10.48),(3.45,-10.52),(17,-12.54),(22.1,-14.97),(43.5,-4.97)]:
        barrel(w,x,y,.03,.30,.78);crate(w,x+.64,y,.06,.73,.59,.48)
    for x,y in [(4.10,-16.73),(19.9,-15.06),(-27,9.02),(22.6,7.48)]:
        box(w,x,y,.25,.87,.75,.44,OAK[1])
        for k in range(17):
            a=k*2.4;r=.32*math.sqrt(k/17);xx=x+r*math.cos(a);yy=y+r*math.sin(a)
            leaf(w,xx,yy,.46,a,.16,.07,.26,LEAF);flower(w,xx,yy,.65+.11*math.sin(k),.086,['cbae55','b87679','ae8cb2'][k%3])
    return w.build('Market booths, hearths and fish landing')

def people(w):
    # Repeated residents share the authored cloth/limb meshes, with independent poses and clocks.
    cached={};actors=[]
    def empty(name,parent=None):
        ob=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(ob);ob.parent=parent;return ob
    def resident(role,k,points,phase=0,heading=0,mode='round',size=1,supply=None):
        cache_key=(k,role,mode=='seated',PITCHES[supply][2] if role=='buyer' else None)
        root=empty('Market resident '+str(len(actors)+1));actors.append(root)
        root.location=(*points[0],.085);root.rotation_euler.z=heading;root.scale=(size,)*3
        root['dailyRound']=json.dumps(dict(role=role,mode=mode,points=points,phase=phase,heading=heading,supply=supply),separators=(',',':'))
        if mode=='seated':root.location.z-=.27
        if len(points)>1:
            # Distribute the still photograph across the same stops and approaches.
            stop=int(phase*1.7)%4
            if stop in (1,2):root.location.x,root.location.y=points[-1]
            elif stop==3:root.location.x,root.location.y=points[1]
            facing=math.pi if stop in (1,2) else math.atan2(points[1][0]-points[0][0],points[0][1]-points[1][1])
            root.rotation_euler.z=facing
        if cache_key in cached:
            for part in cached[cache_key]:
                ob=part.copy();bpy.context.collection.objects.link(ob);ob.parent=root
            return
        parts=[];cached[cache_key]=parts
        def build(name,pivot=(0,0,0)):
            ob=w.build(name,pivot);ob.parent=root;parts.append(ob);return ob
        body(w,k,arms=False,part='upper',lean=.06 if role in ('fish','soup','porter') else .014)
        tint=['667d83','897d4e','a85e53','c28e46','788b70','8a687e','b97150','596e86','767b58','aa854c','74908a','8f6960'][k-59]
        w.paint[:]=[tint if c==LIVERY[k-59][0] else c for c in w.paint]
        if role in ('fish','soup','bread','flowers','cheese'):
            # Work aprons tied over the doublet, and protective headwear for each counter.
            apron='70877f' if role=='fish' else 'e0cfaa' if role in ('bread','cheese') else '92684d'
            w.mesh([(-.15,-.165,1.17),(.15,-.165,1.17),(.17,-.22,.53),(-.17,-.22,.53)],[(0,1,2,3),(3,2,1,0)],apron)
            for sign in (-1,1):rod(w,(sign*.15,-.164,1.16),(sign*.11,-.12,1.36),.018,apron,n=5)
            if role=='fish':
                loft(w,[(0,-.016,1.57,.21,.19),(0,-.01,1.60,.20,.18),(0,-.01,1.65,.125,.115)],'ad905c',15)
        build('Coat and hood')
        h=LIVERY[k-59][5]/1.70;build_factor=LIVERY[k-59][4]
        skin=['d8a581','bd896d','c79371','c18d69','c99373','bb8968'][(k-59)%6]
        for side in (-1,1):
            hip=(side*.112*build_factor*h,0,.79*h)
            if mode=='seated':
                xx=hip[0];knee=(xx,-.33,.75*h);shoe=(xx,-.37,.28*h)
                rod(w,hip,knee,.085,'6f604d',.071,10);rod(w,knee,shoe,.072,'726c55',.058,10)
                oval(w,(xx,-.42,.24*h),(.075,.13,.06),OAK[0],10)
            else:body(w,k,part=side)
            ob=build('Left foot' if side<0 else 'Right foot',hip);ob['gaitLeg']=side
            sh=(side*.209*build_factor*h,-.03,1.29*h)
            active=role in ('fish','bread','flowers','soup','linen','cheese','fruit','fiddle','meal','porter','wash','scribe','reap','potter')
            el=(side*.27*h,-(.17 if active else .08),1.02*h)
            hand=(side*(.16 if active else .235)*h,-(.35 if active else .15),(.98 if active else .82)*h)
            if role=='fiddle':
                hand=(side*.19,-.37,1.29 if side==-1 else 1.16)
            cloth_tube(w,sh,el,.080,.068,LIVERY[k-59][1]);oval(w,el,(.067,.069,.071),LIVERY[k-59][1],8)
            cloth_tube(w,el,hand,.064,.045,LIVERY[k-59][1]);oval(w,hand,(.052,.055,.058),skin,10)
            x,y,z=hand
            if side==1 and role=='soup':
                rod(w,hand,(x-.22,y-.35,z-.30),.025,OAK[0]);bowl(w,x-.23,y-.36,z-.35,.079,.07,OAK[0])
            elif side==1 and role=='reap':
                bend(w,[hand,(x+.10,y-.17,z+.06),(x+.28,y-.29,z+.08),(x+.38,y-.39,z+.07),(x+.34,y-.46,z+.07)],.026,IRON)
            elif side==1 and role=='scribe':
                rod(w,hand,(x+.11,y-.16,z+.27),.018,'ece3c8',.005,6)
            elif side==1 and role=='wash':cloth(w,x-.06,y,z,.22,.31,'cdb79b')
            elif side==1 and role=='potter':bowl(w,x,y-.015,z-.05,.14,.12,'aa7457')
            elif side==1 and role=='meal':bowl(w,x,y-.02,z-.018,.128,.087,OAK[2])
            elif side==1 and role=='fiddle':rod(w,(x-.17,y-.1,z+.20),(x+.34,y+.09,z-.07),.018,OAK[1])
            elif side==-1 and role=='fiddle':
                oval(w,(-.12,-.28,1.24),(.112,.066,.20),'a9643f',12)
                rod(w,(-.12,-.29,1.22),(-.33,-.40,1.44),.044,OAK[0])
            ob=build('Trade sleeve',sh);ob['gaitArm']=side
        if role in ('buyer','porter'):
            if role=='porter':
                sack(w,0,-.30,.88,(.246,.20,.39));cargo=build('Carried sack');cargo['parcel']='always'
            else:
                basket(w,.247,-.157,.50,.174,.207);build('Shopping basket')
                with placed(w,.247,-.157,.74):purchase(w,PITCHES[supply][2])
                cargo=build('Purchase',(.247,-.157,.74));cargo['parcel']='purchase'
        if mode=='stall':
            point=(.36,-.68,.97)
            with placed(w,*point):purchase(w,role)
            serving=build('Counter portion',point);serving['parcel']='stock'
    for j,(x,y,kind,col) in enumerate(PITCHES):
        k={'fish':70,'bread':66,'flowers':59,'soup':63,'linen':67,'cheese':64,'fruit':68}[kind]
        # Place the cook at the pan, and every other seller on the counter's dry side.
        resident(kind,k,[(x+(-.52 if kind=='soup' else -.24),y+.32)],j*1.17,0,'stall',supply=j)
    # Each shopping round ends on the customer's side of a specific counter.
    starts=[(2.9,-18.1),(-6.21,-16.0),(8,-17.2),(15.8,-17.9),(10.0,-18.6),(23,-17.5),
            (-17.7,-16.5),(-18.9,9.63),(21.5,8.17),(25.01,12.7),(-35.1,5.50),(30.92,20.63),(29.9,-2.2)]
    for j,((x,y,kind,col),start) in enumerate(zip(PITCHES,starts)):
        end=(x+.27,y-1.07);mid=(x+.75,start[1]+(end[1]-start[1])*.38)
        if j==7:mid=(-15.4,9.78)
        if j==8:mid=(17.06,8.07)
        if j==9:mid=(24.8,16.2)
        if j==11:mid=(34.58,20.5)
        if j==12:mid=(33.4,-2.65)
        resident('buyer',59+(3*j+4)%12,[start,mid,end],j*3.31+.7,0,size=[.97,1.025,1.04,1,.91][j%5],supply=j)
    routes=[
      ('porter',60,[(-4.32,-10.54),(-5.25,-11.23),(-5.34,-13.86),(-4.83,-14.63)]),
      ('porter',70,[(3.32,-10.71),(4.25,-11.60),(4.22,-15.42),(1.96,-16.12)]),
      ('walker',61,[(-14.4,-16),(-10.2,-16.3),(-7.08,-15.84),(-6.02,-15.66)]),
      ('walker',66,[(1.44,-16.63),(3.41,-15.25),(5.43,-15.30),(6.95,-16.1)]),
      ('walker',62,[(15.23,-17.11),(18.10,-16.42),(20.6,-16.39),(23.25,-15.98)]),
      ('porter',65,[(12.12,-3.03),(15.40,-2.13),(18.29,-1.69),(21.42,-2.23)]),
      ('walker',68,[(-12.5,10.34),(-8.87,10.10),(-4.46,10.12),(-1.73,10.38)]),
      ('walker',66,[(4.95,11.32),(5.31,15.68),(5.13,19.02),(3.43,20.61)]),
      ('porter',64,[(24.95,9.03),(29.1,8.10),(32.0,8.27),(34.74,7.75)]),
      ('walker',67,[(-32.4,6.04),(-33.77,8.07),(-34.0,11.3),(-33.70,14.13)]),
      ('porter',60,[(-39,5.82),(-37.83,5.99),(-36.25,5.65),(-34.72,5.58)]),
      ('walker',62,[(29.20,20.39),(26.28,20.53),(23.66,20.56),(21.29,20.84)]),
      ('walker',69,[(-19.02,32.71),(-15.52,33.14),(-11.42,32.71),(-8.52,33.30)]),
      ('walker',66,[(-6.04,-1.82),(-4.61,-1.35),(-2.55,-1.36),(-1.15,-1.93)]),
      ('walker',68,[(4.16,-2.29),(4.28,-1.66),(3.23,-1.47)]),
      ('walker',67,[(-5.12,-1.34),(-3.14,-1.54),(.25,-1.70),(2.62,-1.98)]),
      ('porter',60,[(5.72,-3.19),(5.36,-2.62),(5.43,-1.00),(5.91,1.13)]),
      ('walker',64,[(-9.31,1.41),(-8.41,2.30),(-7.47,4.47),(-7.58,6.90)]),
      ('walker',65,[(-21.67,4.48),(-22.49,5.59),(-22.72,8.53),(-21.63,9.53)]),
      ('walker',59,[(46.17,7.11),(48.62,7.19),(50.71,7.36),(52.2,6.81)]),
      ('walker',62,[(8.2,22.61),(11.71,22.26),(14.80,21.94),(16.37,21.60)]),
      ('porter',70,[(41.93,-3.36),(44.15,-3.43),(46.37,-3.29),(48.15,-3.30)])]
    for j,(role,k,route) in enumerate(routes):resident(role,k,route,1.87+j*2.84,size=.98+.017*(j%4))
    for x,y,k,face in [(8.38,-16.40,64,math.pi),(9.0,-15.0,60,0),(12.32,-16.64,66,math.pi),(11.64,-15.27,68,0)]:
        resident('meal',k,[(x,y)],x,face,'seated')
    resident('fiddle',62,[(5.55,-17.07)],.4,-.34,'music')
    for x,y,k,scale in [(5.80,-18.38,66,.73),(6.61,-17.97,67,.98),(4.77,-18.02,65,.86)]:
        resident('listen',k,[(x,y)],x,math.atan2(5.55-x,y+17.07),'listen',scale)
    from wards import street_rounds
    street_rounds(resident)
    return actors

def purchase(w,kind):
    if kind=='fish':fish(w,0,0,.045,.36,'96aba7')
    elif kind=='bread':loaf(w,0,0,.02,.145)
    elif kind=='cheese':loft(w,[(0,0,0,.115,.104),(0,0,.091,.117,.105)],'e0b35f',14)
    elif kind=='soup':bowl(w,0,0,-.037,.119,.082,OAK[1])
    elif kind=='linen':rod(w,(-.14,0,.04),(.14,0,.04),.064,WINE,n=12)
    elif kind=='fruit':
        for j in range(3):oval(w,((j-1)*.073,.039*math.sin(j*1.6),.015),(.054,.053,.058),'b8724d',9)
    else:
        for j in range(4):
            x=(j-1.5)*.049;rod(w,(0,0,-.10),(x,.01,.093),.009,LEAF,n=4);flower(w,x,.01,.10,.057,'b58baa')

def harbour_life(w):
    from carriers import skiff
    objects=[]
    def empty(name):
        ob=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(ob);objects.append(ob);return ob
    def piece(parent,name,pivot=(0,0,0)):
        ob=w.build(name,pivot);ob.parent=parent;return ob
    boat=empty('Fishers at the landing');boat.location=(-2.62,-8.53,-.34);boat['quayBoat']=True
    skiff(w,4.22,1.19,.56)
    crate(w,.68,0,.28,.71,.58,.20)
    for j in range(4):fish(w,.72,-.21+j*.13,.54,.49,'aabbb0')
    for s in (-1,1):
        bend(w,[(u,s*v,h) for u,v,h in [(-2.07,.06,.58),(-1.65,.34,.51),(-.74,.55,.45),(.62,.55,.45),(1.62,.37,.53),(2.08,.21,.61)]],.042,'5a8486',7)
    piece(boat,'Painted fishing punt')
    with placed(w,-.57,-.04,.25,angle=-.28,scale=.93):body(w,70,lean=.27,stride=.13,hands=[(-.18,-.39,.88),(.21,-.45,1.05)])
    bend(w,[(-.71,-.40,1.06),(-.58,-.54,.88),(-.54,-.69,.64),(-.50,-.79,.34)],.038,FLAX)
    net(w,-.89,-.72,.38,.68,.50);piece(boat,'Hauling the catch',(-.57,-.04,.42))['haulsNet']=True
    for j,(x,y,h) in enumerate([(-3.15,-7.8,2.66),(10.48,-9.45,4.72),(26,-8.27,3.47),(45,-10.80,4.37),(-25,-6.91,3.17)]):
        bird=empty('Black headed gull');bird['quayGull']=j+1;bird.location=(x,y,h)
        oval(w,(0,0,0),(.078,.195,.068),'e1ddce',10);oval(w,(0,-.141,.044),(.069,.087,.068),'69665c',10)
        rod(w,(0,-.18,.045),(0,-.29,.031),.027,'ad8063',.005,6)
        piece(bird,'Gull body')
        for side in (-1,1):
            pts=[(0,-.06,.03),(side*.28,-.12,.10),(side*.48,-.04,.12),(side*.65,.12,.13),(side*.36,.08,.03),(side*.18,.12,.02),(0,.11,0)]
            w.mesh(pts,[(0,1,2,4,5,6),(6,5,4,2,1,0)],'d3d2c7')
            w.mesh([pts[i] for i in (2,3,4)],[(0,1,2),(2,1,0)],'6e7373');piece(bird,'Wing')['wingSide']=side
    return objects
