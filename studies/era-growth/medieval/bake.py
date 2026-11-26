"""Build the extra river-town kit with the original UV, pigment, AO and Draco pipeline."""
from pathlib import Path
import sys, json, math
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'creek-hamlet/medieval'))
from studio import w, export, bpy, points, empty, family
from street_architecture import *
from quay_market import crate, fish, loaf, umbrella, pitch
from borough import book, bell, scroll, press, vat, canopy
from carriers import handcart, skiff
from herbarium import leaf, crown, flower
from artisans import body

rows = []
directory = HERE / 'models'
directory.mkdir(exist_ok=True)
def save(group, key, name, make, **extra):
    rng.seed(key)
    pieces = make()
    ob = w.build(key)
    if pieces:
        root=empty(key)
        for piece in [ob,*pieces]:piece.parent=root
        ob=root
    bounds = list(points([ob]))
    coords = [(p.x,p.z,-p.y) for p in bounds]
    size = [round(f(p[i] for p in coords),4) for f in (min,max) for i in range(3)]
    export(family(ob), directory / (key+'.glb'))
    rows.append(dict(id=key,name=name,group=group,model=key+'.glb',bounds=size,**extra))
    for piece in reversed(family(ob)):
        mesh=piece.data
        bpy.data.objects.remove(piece,do_unlink=True)
        if mesh is not None:bpy.data.meshes.remove(mesh)

# Eight different plans: single gable, jettied storey, attached stair turret,
# through passage, twin gables, returning wing, enclosed court, covered gallery.
def house(plan, annex, width, depth, eave, tiles):
    wall = [PLASTER,'ccaa88','d9b899','bc947a'][annex]
    f = -depth/2
    if plan == 3:
        arcade(w,width,depth,2.1,2)
        shell(w,width+.22,depth+.18,eave-1.6,eave+.15,tiles,wall,True,False,2.1,False)
    elif plan == 4:
        for side in (-1,1):
            with placed(w,side*width*.25,.22*side):
                shell(w,width*.49,depth-.4*side,eave+.35*side,eave+1.72+.4*side,tiles,wall)
    else:
        shell(w,width,depth,eave,eave+1.65,tiles,wall,True,plan not in (5,7))
        if plan == 1:
            with placed(w,0,-.20,eave-.22):
                shell(w,width+.55,depth+.50,1.75,3.23,tiles,wall,True,True,entrances=False)
            balcony(w,0,f-.50,eave-.08,width*.66)
        elif plan == 2:
            x=width*.48
            loft(w,[(x,f,0,.85,.85),(x,f,eave+.66,.81,.81)],STONE[1],8,smooth=False)
            cap(w,x,f,eave+.66,1.00,[(1,0),(.72,.57),(.07,1.69)],SLATE,8)
            window(w,x,f-.77,eave*.62,.43,.67)
        elif plan in (5,6):
            with placed(w,width*.55,depth*.10,angle=math.pi/2):
                shell(w,depth*.75,width*.74,eave*.69,eave*.69+1.25,tiles,wall)
            if plan==6:
                rail(w,-width*.46,f-.9,width*1.3,0,.79)
                shed(w,-width*.48,.45,1.45,depth,eave*.57,.76,tiles)
        elif plan==7:
            shed(w,0,f-.45,width+.44,1.49,eave*.59,.77,tiles)
    if eave<3.45 and plan not in (3,4):window(w,width*.21,f-.11,1.48,.67,.76,shutters=True)
    if annex==0:
        chimney(w,-width*.30,.37,eave+1.61,.42)
        for j in range(3):box(w,width*.22,f-.17-j*.24,.13*(3-j),1.42,.29,.26*(3-j),STONE)
    elif annex==1:
        with placed(w,-width*.23,f-.26):stall_canvas(w,0,0,2.23,2.05,1.18,'71908a')
        barrel(w,width*.39,f-.35,0,.31,.72)
    elif annex==2:
        stepped(w,f-.04,width,eave,eave+1.62)
        for j in range(3):pot(w,(j-1)*.42,f-.29,0,.18,.44)
    else:
        with placed(w,width*.42,depth*.39):shell(w,1.75,2.31,eave*.66,eave*.66+.88,SLATE,wall)
        balcony(w,-width*.2,f-.34,2.2,width*.48)

names=[
 '石阶单山墙宅 菜贩檐下宅 梯级砖山墙屋 阁楼侧室宅','外挑烟囱楼 布商出檐屋 阶墙悬楼 木廊挑层宅',
 '塔梯石阶宅 铜顶塔梯商宅 塔梯花窗宅 转角楼梯院','拱廊税商宅 穿街柜坊宅 石券山墙楼 通廊客房',
 '双脊石阶排屋 雨棚双户宅 双山墙兄弟宅 联排阁楼','曲尺烟道宅 临街折翼宅 转角砖匠宅 侧楼曲尺院',
 '修士小院 染匠围院 石阶内庭宅 商队后院','长廊石工宅 檐廊织户 廊下阶墙宅 长廊楼上居']
for p,line in enumerate(names):
    for a,name in enumerate(line.split()):
        save('home',f'burgh-home-{p+1}-{a+1}',name,
             lambda:house(p,a,3.3+p%4*.51+a*.21,3.8+((p+a)%4)*.42,2.63+(p+a)%3*.47,[RED,SLATE,THATCH,PINE][(p+a)%4]),family=p)

def garden(n):
    dx,dy=2.6+(n%3)*.47,2+n%2*.6
    box(w,0,0,.055,dx,dy,.11,'917754')
    for row in range(3):
        for k in range(6):
            x=(k-2.5)*dx/6;y=(row-1)*dy/3
            if n in (0,1,4):
                for j in range(5):
                    a=j*TAU/5;leaf(w,x,y,.12,a,.25,.09,.18+n*.03,'789357')
                oval(w,(x,y,.21),(.13,.13,.10),['95a467','bf9980','966a60','787f51','899953'][n],8)
            else:
                h=.39+.18*(n%4);rod(w,(x,y,.09),(x,y,h),.017,'819059',n=4)
                for j in range(4):leaf(w,x,y,.16+j*.055,j*2.4,.22,.048,.12,'729054')
                if n==3:flower(w,x,y,h,.11,'b79cc0')
                elif n==5:oval(w,(x,y,h),(.046,.050,.16),'c4a267',8)
                else:leaf(w,x,y,h,1.3,.16,.067,.08,'8caa62')
for n,name in enumerate('甘蓝畦 芜菁苗床 香芹园 紫花豆架 甜菜垄 大麦条田 葱蒜长畦'.split()):
    save('garden',f'burgh-bed-{n}',name,lambda:garden(n))

def goods(g,x,y,z):
    if g=='fish':fish(w,x,y,z+.07,.64,'879c99')
    elif g=='grain':sack(w,x,y,z,(.19,.16,.38))
    elif g=='fruit':oval(w,(x,y,z+.11),(.14,.13,.14),'b68654',10)
    elif g=='cloth':rod(w,(x,y-.19,z+.10),(x,y+.19,z+.10),.105,BLUE,n=10)
    elif g=='herbs':pot(w,x,y,z,.12,.20);flower(w,x,y,z+.32,.16,'ab8fba')
    elif g=='paper':book(w,x,y,z,width=.44)
    elif g=='bread':loaf(w,x,y,z+.08,.21)
    elif g=='pottery':pot(w,x,y,z,.17,.29)
    elif g=='timber':box(w,x,y,z+.14,.68,.25,.24,OAK[2])
    else:barrel(w,x,y,z,.16,.39)

wares=[('fish','鲜鲈 银鳊 河鳟 鳗鱼'),('grain','大麦 黑麦 麦种 燕麦'),('fruit','鲜梨 红苹果 榅桲 葡萄'),
       ('cloth','亚麻布 呢绒 染布 织带'),('herbs','香草 药苗 香袋 干花'),('paper','手抄本 纸张 账册 经卷'),('pottery','陶壶 釉碗 灰陶 水罐')]
def stall(g,n):
    if n==0:umbrella(w,.30,.28,'748e86',1.22)
    elif n==1:shed(w,0,.18,2.52,1.69,2.0,.65,THATCH)
    elif n==2:
        for x in (-1.1,1.1):box(w,x,.59,1.14,.10,.11,2.28,OAK[1])
        stall_canvas(w,0,.63,2.32,2.43,1.57,'9b6255')
    else:
        rail(w,-1.04,.59,2.08,0,1.35)
        crate(w,-1.13,.14,0,.59,.65,.48)
    table(w,0,-.19,2.0,.81,.69)
    for j in range(5):goods(g,(j-2)*.34,-.19+(.07 if j%2 else -.08),.735)
for g,words in wares:
    for n,name in enumerate(words.split()):
        save('trade',f'burgh-market-{g}-{n}',name+['伞摊','棚市','布篷摊','露天货案'][n],lambda:stall(g,n),good=g)

industry=[('timber','河木锯棚'),('pottery','铅釉小窑'),('paper','捣浆水槽坊'),('cloth','捻线作坊'),('bread','行会公共炉'),('fruit','果干晾房'),('fish','河鱼分拣棚'),('grain','麦种筛选坊'),('herbs','药草束晒院')]
def workshop(g,n):
    if n%3==0:shed(w,0,.55,3.8,2.7,2.56,.97,SLATE,hip=True)
    elif n%3==1:shell(w,3.4,2.85,2.38,3.91,RED,STONE[1])
    else:
        with placed(w,0,.95):lean_roof(w,0,0,2.01,3.98,1.77,.75,THATCH)
        for x in (-1.81,1.81):box(w,x,1.1,1.28,.15,.18,2.56,OAK[1])
    if g=='paper':vat(w,0,-1.65,.65)
    elif g=='pottery' or g=='bread':
        loft(w,[(1.25,-1.31,0,.86,.72),(1.25,-1.31,.88,.85,.72),(1.25,-1.31,1.59,.21,.18)],BRICK[0],12)
        box(w,1.25,-2.0,.45,.55,.09,.54,DARK)
    elif g=='cloth':frame(w,0,-1.47,1.62,1.95);cloth(w,-.71,-1.47,1.86,1.39,1.25,BLUE)
    else:table(w,0,-1.51,2.01,.79,.72)
    for j in range(3):goods(g,-1.34+j*.40,-2.12,0)
for n,(g,name) in enumerate(industry):save('industry',f'burgh-shop-{g}',name,lambda:workshop(g,n),product=g)

def public_site(kind,n):
    width=2.5+n*.59
    if kind==0:
        loft(w,[(0,0,.08,width*.40,width*.34),(0,0,.43,width*.43,width*.37)],STONE[1],8)
        loft(w,[(0,0,.44,width*.36,width*.30),(0,0,.45,width*.36,width*.30)],'82aca7',8)
        if n%2:rod(w,(0,0,.42),(0,0,1.6),.19,STONE[3])
    elif kind==1:
        shed(w,0,0,width,2.06,2.47,.92,[RED,THATCH,SLATE, PINE][n],hip=n%2==0)
        table(w,.1,.17,width*.66,.64,.78)
    elif kind==2:
        for j in range(n+1):box(w,0,j*.46,.29+j*.12,width,.35,.29,OAK[2])
        frame(w,0,1.64,width,2.48);cloth(w,-width*.32,1.64,2.35,width*.64,1.07,'986652')
    elif kind==3:
        arcade(w,width,1.51,2.31,2+n%2)
        hip_roof(w,0,0,2.31,width+.28,1.83,.82,SLATE)
    elif kind==4:
        for k in range(4):pot(w,(k%2-.5)*width,(k//2-.5)*1.8,0,.32,.55);flower(w,(k%2-.5)*width,(k//2-.5)*1.8,.74,.30,'b28798')
        rail(w,-width*.5,.91,width,0,.87);table(w,0,.52,1.74,.44,.49)
    else:
        box(w,0,0,.17,width,2.41,.34,STONE)
        pillar_h=1.8+n*.34
        for x in (-width*.38,width*.38):rod(w,(x,.61,.34),(x,.61,pillar_h),.15,OAK[1],n=6)
        if n%2:bell(w,0,.60,pillar_h-.56,.33)
        box(w,0,.61,pillar_h,width*.89,.22,.24,OAK[2])
for k,line in enumerate(['泉井前庭 洗手池 洗布水庭 教堂施水台','布告雨亭 施粥长棚 河商会棚 公秤亭','露天讲坛 节庆看台 行会议席 说书戏台',
                         '济贫拱廊 审契石廊 市场连廊 巡夜岗廊','香草小庭 菩提坐凳院 药师静园 旅人歇脚园','法庭界台 招募演台 乡约见证台 市集开钟台']):
    for n,name in enumerate(line.split()):save('civic',f'burgh-public-{k}-{n}',name,lambda:public_site(k,n))

def access(k,n):
    width=3.6+n*.75
    if k==0:
        box(w,0,0,1.50,width,1.07,3.0,STONE[1]);masonry(w,0,-.54,.02,width,2.88,8)
        for j in range(5):box(w,(j-2)*width/5,0,3.37,width*.12,1.01,.76,STONE)
    elif k==1:
        plank_floor(w,0,0,.28,width,1.81)
        for x in [-width*.43,0,width*.43]:
            for y in (-.68,.68):rod(w,(x,y,-.91),(x,y,.56),.13,OAK[1])
        if n%2:rail(w,-width*.43,-.74,width*.86,0,1.16)
    elif k==2:
        for j in range(5):box(w,0,(j-2)*.38,.10+j*.085,width*.63,.43,.2+j*.17,STONE)
    elif k==3:
        for x in (-width*.41,width*.41):
            box(w,x,0,1.19,.47,.54,2.38,OAK[1])
            cap(w,x,0,2.39,.41,[(1,0),(.08,.48)],SLATE,4)
        if n!=0:box(w,0,0,2.32,width,.21,.22,OAK[1])
    elif k==4:
        plank_floor(w,0,0,.13,width,2.19)
        for j in range(2+n):barrel(w,(j-(1+n)/2)*.63,.73,.18,.27,.69)
    else:
        for sign in (-1,1):
            for j in range(3+n):box(w,sign*.87,(j-1)*.51,.34,.31,.35,.68,STONE)
            rod(w,(sign*.87,-.53,.52),(sign*.87,(1+n)*.51,.52),.057,OAK[2])
for k,line in enumerate(['雉堞城墙 河防矮垣 守望墙段','系舟栈台 桩脚渔埠 木料浮埠','磨坊驳岸阶 河货石阶 渡船候船阶','街门界柱 牧道木门 果园拱门','商队卸货坪 谷仓转车台 河运堆桶坪','巷口护栏 牲口引道 石柱夹道']):
    for n,name in enumerate(line.split()):save('access',f'burgh-access-{k}-{n}',name,lambda:access(k,n),site=['wall','dock','shore','land','land','land'][k])

for n,name in enumerate(['束薪手车','浅水运苇舟','面粉双轮车']):
    def vehicle():
        if n==1:
            skiff(w,3.45,1.26,.57)
            for j in range(5):rod(w,(-.97,(j-2)*.13,.45),(.81,(j-2)*.13,.47),.065,'b5a36f')
        else:
            handcart(w,load=n==2,two=n==2)
            if n==0:
                for j in range(5):rod(w,(-.52,j*.083-.17,.73),(.47,j*.083-.17,.75),.069,OAK[1])
    save('transport',f'burgh-haul-{n}',name,vehicle,site='water' if n==1 else 'land')

def animal(kind,coat,h,length):
    bird=kind in ('goose','hen','drake','pigeon')
    x=-length*.40;z=h*.62
    pieces=[]
    for side in (-1,1):
        for end in ([0] if bird else [-1,1]):
            a=end*length*.28; y=side*h*.14
            rod(w,(a,y,z),(a+.035,y,.055),h*(.028 if bird else .047),coat,n=7)
            oval(w,(a-.025,y,.043),(.064,.044,.043),DARK,8)
            leg=w.build('Leg',(a,y,z));leg['gaitLeg']=side*(end or 1);pieces.append(leg)
    oval(w,(0,0,z),(length*.43,h*.23,h*.25),coat,14)
    rod(w,(x*.73,0,z),(x,0,h*.85),h*(.07 if bird else .13),coat,n=10)
    oval(w,(x,0,h*.88),(h*.17,h*.12,h*.14),coat,12)
    oval(w,(x-h*.15,0,h*.84),(h*.14,h*.08,h*(.045 if bird else .08)),'bd9958' if bird else coat,8)
    for s in (-1,1):
        oval(w,(x-h*.06,s*h*.10,h*.91),(h*.024,h*.021,h*.023),DARK,8)
        if kind in ('goat','ox','ram'):
            bend(w,[(x,s*h*.09,h*.96),(x+.09,s*h*.22,h*1.09),(x+.18,s*h*.26,h*1.14)],h*.033,'cbb78c',6)
        elif not bird:oval(w,(x+.042,s*h*.095,h*1.02),(h*.055,h*.039,h*.102),coat,8)
        else:oval(w,(.04,s*h*.16,z),(length*.29,h*.12,h*.18),coat,10)
    bend(w,[(length*.35,0,z),(length*.48,0,z+h*.06),(length*.53,0,z+(.24 if kind in ('dog','cat') else -.15)*h)],h*.035,coat,7)
    return pieces
animals=[('dog','守门牧犬','926a46',.73,1.08),('cat','谷仓花猫','91765f',.39,.61),('goat','短角乳山羊','c7bb9c',.91,1.15),
         ('ox','役牛','9e7654',1.44,2.12),('ram','灰角公羊','ac9d89',.92,1.18),('ewe','卷毛母绵羊','d6c9ae',.80,1.09),
         ('pig','林地黑猪','706054',.79,1.36),('goose','河埠白鹅','d8d0b8',.79,.85),('hen','红羽母鸡','a16b42',.48,.49),
         ('drake','青头水鸭','758674',.43,.58),('pigeon','驿站灰鸽','93989c',.27,.33),('hound','长耳猎犬','b2a282',.71,1.20),
         ('calf','乳牛犊','ad8462',.86,1.13),('lamb','牧场春羔','ded2b3',.52,.70),('foal','栗色马驹','a8754c',1.09,1.31)]
for key,name,col,h,length in animals:save('animal','burgh-'+key,name,lambda:animal(key,col,h,length))

def fittings(n):
    group,style=divmod(n,3)
    if group==0:
        for j in range(style+1):lantern(w,(j-style/2)*.48,0,1.61)
        frame(w,0,0,1.4+style*.25,1.93)
    elif group==1:
        table(w,0,0,1.47+.24*style,.75,.75)
        for j in range(3):goods(['paper','pottery','cloth'][style],(j-1)*.40,0,.80)
    elif group==2:
        for j in range(2+style):sack(w,(j%2-.5)*.49,(j//2-.5)*.39,0,(.25,.19,.47))
        crate(w,0,0,0,1.32,1.00,.35)
    elif group==3:
        frame(w,0,0,1.92,1.57)
        for j in range(style+1):cloth(w,-.79+j*.5,0,1.52,.43,.81+style*.13,[BLUE,WINE,WHITE][j])
    else:
        rail(w,-.89,.42,1.78,0,.98)
        for j in range(style+1):bowl(w,-.53+j*.48,-.07,0,.26,.28,STONE[2])
for n,name in enumerate('值夜提灯架 双灯街架 港湾三灯架 契据书案 陶匠陈器案 呢布量尺案 麦种木箱 集粮栈板 待运谷包 晾帆架 双幅晒染架 织巷挂毯架 狗饮盆 马厩双盆 牲场石饲槽'.split()):
    save('furniture',f'burgh-fixture-{n}',name,lambda:fittings(n))

def monument(f,n):
    dx=3.3+n*.72
    if f==0:
        loft(w,[(0,0,0,dx*.51,dx*.48),(0,0,.37,dx*.52,dx*.49),(0,0,.45,dx*.44,dx*.41),(0,0,4.8+n*.64,dx*.37,dx*.34)],STONE[1],8,smooth=False)
        cap(w,0,0,4.8+n*.64,dx*.46,[(1,0),(.89,.33),(.08,2.06)],SLATE,8)
        window(w,0,-dx*.33,3.02,.72,1.06)
    elif f==1:
        arcade(w,dx*1.28,2.38,2.48,2+n);hip_roof(w,0,0,2.5,dx*1.35,2.78,1.46,RED)
        bell(w,0,-1.19,2.07,.36)
    elif f==2:
        for j in range(3):box(w,0,0,.17+j*.3,dx-j*.51,dx-j*.51,.34,STONE)
        rod(w,(0,0,.94),(0,0,4.52+n*.49),.31,STONE[2],n=8)
        if n==0:bell(w,0,0,5.09,.43)
        elif n==1:box(w,0,0,4.83,1.87,.29,.34,STONE)
        else:cap(w,0,0,5.04,.85,[(1,0),(.46,.71),(.08,1.05)],COPPER,8)
    else:
        shell(w,dx,3.06,3.13,5.01,[SLATE,RED,PINE][n],PLASTER)
        with placed(w,dx*.45,-.72):cap(w,0,0,4.25,1.17,[(1,0),(.73,.75),(.06,2.41)],COPPER,8)
        loft(w,[(dx*.45,-.72,0,1.02,1.02),(dx*.45,-.72,4.25,1,1)],STONE[1],8)
for f,line in enumerate(['河口瞭望楼 西山烽楼 商旅守时塔','宣誓钟廊 三拱市徽廊 石匠行会长廊','铸钟纪念柱 朝圣路十字柱 铜冠界碑','河商档案馆 桥工议事厅 商会封印楼']):
    for n,name in enumerate(line.split()):save('landmark',f'burgh-mark-{f}-{n}',name,lambda:monument(f,n))

for n,name in enumerate(['城门执灯人','谷物抽样员','河运记账人']):
    def worker():
        body(w,59+n,hands=[(-.17,-.31,1.05),(.19,-.30,.98)])
        if n==0:lantern(w,.18,-.33,.71)
        elif n==1:basket(w,.13,-.39,.66,.16,.23)
        else:book(w,.06,-.33,.96,.31)
    save('resident',f'burgh-worker-{n}',name,worker)

def vegetation(n):
    kind,variant=divmod(n,4)
    col=['87945f','8e9d6a','889366','809060'][variant]
    if kind<=1:
        h=(3.55 if kind==0 else 2.3)+variant*.48
        rod(w,(0,0,0),(.11,.03,h*.77),.17 if kind==0 else .12,OAK[2],.078,9)
        for j in range(4+variant%2):
            ang=j*2.4;radius=(.88 if kind==0 else .57)*(1-j*.07)
            x,y=radius*math.cos(ang),radius*math.sin(ang)
            rod(w,(.06,0,h*(.29+j*.08)),(x,y,h*(.57+j*.08)),.071,OAK[2],.033,8)
            crown(w,x,y,h*(.47+j*.08),radius*(1.21 if kind==0 else .95),h*.45,[col,'97a878','71825a'])
    else:
        for j in range(9+n%4):
            x,y=math.cos(j*2.4)*(.17+.05*j),math.sin(j*2.4)*(.17+.035*j)
            h=.25+.13*variant+.08*(j%3)
            for k in range(4):leaf(w,x,y,.03,k*1.57,.24+.10*kind,.06 if kind==3 else .09,h,col)
            if kind==2:flower(w,x,y,h*.8,.095,['cbac6e','a89eae','e1d5ab','b694ae'][variant])
            elif kind==4:oval(w,(x+.11,y,h*.42),(.17,.15,.12),['989786','969487','afa18c','958c7b'][variant],8)
for n,name in enumerate('河岸白杨 斜生榆树 金叶小槭 田界栎树 矮梣丛 叉枝山梨 红果接骨木 小叶冬青 岸边毛茛 草甸风铃花 篱脚白花 石坡野百里香 汊口灯心草 滨河苔草 细叶芦莎 水缘扁草 古墙苔石 野坡岩簇 河漫砾滩 蕨叶石缝'.split()):
    save('scenery',f'burgh-wild-{n}',name,lambda:vegetation(n),habitat='wet' if 8<=n<16 else 'tree' if n<8 else 'meadow')
(HERE.parent/'catalogs/medieval-additions.json').write_text('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in rows)+'\n]\n')
print('Baked',len(rows),'river-town assets')
