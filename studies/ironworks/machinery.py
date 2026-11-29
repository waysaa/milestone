"""Working cast-metal machines and the physical apparatus serving them."""
import math
from collection import add
from architecture import sign
from works import railing
from wards import WORKS,WEST,EAST,CANAL,RAIL


def fly(m,r,paint='teal'):
    for i in range(28):
        a=i*math.tau/28;b=(i+1)*math.tau/28
        p=(r*math.cos(a),0,r*math.sin(a));q=(r*math.cos(b),0,r*math.sin(b))
        m.beam(p,q,.19*r,paint,.13*r)
        if i%2==0:m.beam((0,0,0),p,.105*r,paint)
    m.tube((0,-.18*r,0),(0,.18*r,0),.24*r,'iron',n=14)


def frame(m,l,w,height,paint='teal'):
    for x in (-l*.42,l*.42):
        for y in (-w*.40,w*.40):
            m.box(x,y,0,.45,.44,.18,'stone');m.box(x,y,.18,.27,.27,height-.18,paint)
    m.box(0,0,height,l,w,.25,paint)


def steam_engine(m):
    m.box(0,0,0,7.5,3.05,.47,'stone')
    for y in (-.58,.58):m.beam((-.7,y,.45),(0,y,3.79),.38,'teal')
    m.tube((-2.74,0,.52),(-2.74,0,2.60),.78,'teal')
    for z in (.55,2.48):m.lathe(-2.74,0,[(z,.88),(z+.16,.88)],'iron')
    m.joint('walkingBeam',(0,0,3.75),lambda q:q.beam((-2.74,0,-.16),(2.51,0,.15),.37,'iron',.47))
    m.joint('beamPiston',(-2.74,0,2.55),lambda q:q.beam((0,0,0),(0,0,1),.14,'steel'))
    m.joint('flywheel',(2.47,-.91,1.96),lambda q:fly(q,1.44))
    m.tube((2.47,-1.34,1.96),(2.47,1.10,1.96),.18,'iron')
    m.joint('crankRod',(2.47,0,1.96),lambda q:q.beam((0,0,0),(0,0,1),.16,'steel'))


def converter(m):
    for x in (-2.54,2.54):
        m.box(x,0,0,1.68,3.82,.58,'stone')
        m.box(x,0,.56,.89,2.82,3.36,'iron')
        m.tube((x-.53,0,3.89),(x+.53,0,3.89),.53,'oxide')
    def vessel(q):
        q.lathe(0,0,[(-2.65,.89),(-2.39,1.55),(-1.5,1.97),(.82,2.05),(1.83,1.69),(2.77,.93)],'oxide',28)
        for z,r in [(-1.71,1.99),(-.28,2.10),(.92,2.06),(2.64,1.04)]:
            q.lathe(0,0,[(z,r),(z+.21,r)],'iron',28)
        q.lathe(0,0,[(2.79,.79),(2.80,.79)],'ember',24)
    m.joint('tilt',(0,0,3.90),vessel)
    m.box(0,-2.57,0,2.36,2.92,.37,'soot')


def rollers(m):
    frame(m,6.4,2.65,.68,'iron')
    for x in (-1.82,1.82):
        for y in (-1.3,1.3):
            m.box(x,y,.92,.62,.56,2.37,'teal');m.lathe(x,y,[(3.26,.25),(3.78,.21)],'brass',12)
        m.box(x,0,3.24,.75,3.19,.45,'teal')
        for z in (1.4,2.23):m.tube((x,-1.3,z),(x,1.3,z),.40,'steel',n=18)
    for i in range(8):
        x=(i-3.5)*.73
        m.tube((x,-1.1,1.19),(x,1.1,1.19),.18,'iron')
    m.joint('billet',(0,0,1.75),lambda q:q.box(0,0,0,4.6,.56,.21,'ember'))


def hammer(m):
    m.box(0,0,0,3.15,2.78,.49,'stone')
    for x in (-1.05,1.05):
        m.beam((x,0,.49),(x*.83,0,3.96),.48,'bottle')
    m.box(0,0,3.82,2.82,1.04,.46,'bottle')
    m.lathe(0,0,[(4.23,.63),(5.25,.62),(5.49,.44)],'teal')
    def ram(q):
        q.lathe(0,0,[(0,.18),(1.33,.18)],'steel')
        q.box(0,0,-.41,1.17,.9,.5,'iron')
    m.joint('ram',(0,0,2.08),ram)
    m.box(0,0,.49,1.39,1.07,.76,'iron')
    m.box(0,0,1.25,1.33,.46,.17,'ember')


def tool(m,kind):
    if kind in ('lathe','shaper','planer','loom','press','drill','saw','winder'):
        l={'lathe':3.6,'loom':3.4,'planer':4.6,'winder':4}.get(kind,2.33)
        frame(m,l,1.55,.89,'bottle')
        if kind in ('lathe','shaper','planer'):
            for y in (-.48,.48):m.beam((-l/2,y,1.29),(l/2,y,1.29),.18,'steel')
            m.box(-l*.35,0,1.10,.75,1.31,.87,'teal');m.box(l*.29,0,1.12,.56,.92,.59,'teal')
            m.tube((-l*.31,0,1.63),(l*.29,0,1.63),.22,'steel')
            m.box(.20,-.06,1.31,.61,1.34,.37,'iron')
            m.joint('flywheel',(-l*.34,-.71,1.56),lambda q:fly(q,.38))
            if kind=='planer':m.joint('planerSlide',(0,0,2.19),lambda q:q.box(0,0,0,1.13,1.97,.46,'bottle'))
            if kind=='shaper':m.joint('planerSlide',(0,0,1.88),lambda q:q.box(0,0,0,1.62,.51,.38,'oxide'))
        elif kind in ('drill','press','saw'):
            m.lathe(-.54,.31,[(1.09,.19),(2.94,.19)],'iron')
            m.box(-.05,.25,2.82,1.48,.55,.32,'teal')
            if kind=='saw':m.joint('flywheel',(.42,-.04,1.47),lambda q:fly(q,.70,'steel'))
            else:
                m.joint('quill',(.44,.25,2.83),lambda q:q.tube((0,0,0),(0,0,-1.33),.11 if kind=='drill' else .26,'steel'))
                m.box(.44,.2,1.19,.97,.91,.13,'iron')
            m.joint('flywheel',(-.54,-.26,2.72),lambda q:fly(q,.43))
        else:
            for x in (-l*.43,l*.43):
                for y in (-.64,.64):m.box(x,y,1.13,.20,.19,1.43,'bottle')
            for i in range(9):
                x=(i-4)*l*.095
                if kind=='loom':m.beam((x,-.60,1.43),(x,.65,2.49),.055,'linen')
                else:
                    def bobbin(q):
                        q.lathe(0,0,[(0,.14),(.68,.14),(.83,.11)],'linen',10)
                        q.beam((.135,0,.04),(.139,.02,.64),.028,'wood')
                    m.joint('bobbin',(x,0,1.17),bobbin)
            if kind=='loom':m.joint('shuttle',(0,.03,1.91),lambda q:q.box(0,0,0,.55,.18,.12,'wood'))
            for y in (-.66,.66):m.beam((-l/2,y,2.45),(l/2,y,2.45),.13,'wood')
            m.joint('flywheel',(-l*.40,-.82,1.49),lambda q:fly(q,.54))
    else:raise ValueError(kind)


def turbine(m,kind):
    m.box(0,0,0,5.1,2.72,.49,'stone')
    for x in (-1.75,1.75):m.box(x,0,.49,.69,2.14,.64,'iron')
    if kind=='dynamo':
        for i in range(14):
            a=i*math.tau/14
            m.tube((-.9,math.cos(a)*.88,1.78+math.sin(a)*.88),(1.08,math.cos(a)*.88,1.78+math.sin(a)*.88),.18,'oxide')
    m.tube((-1.58,0,1.73),(1.65,0,1.73),.89,'teal' if kind!='dynamo' else 'iron',n=22)
    for x in (-1.28,-.89,-.5,-.12,.28,.68,1.07,1.46):
        m.tube((x,0,1.73),(x+.08,0,1.73),.95,'iron',n=22)
    if kind=='compressor':
        for x in (-.72,.72):m.lathe(x,0,[(2.45,.45),(3.23,.45),(3.34,.54)],'oxide')
    else:
        m.tube((.7,0,2.42),(.7,0,3.24),.30,'oxide')
        m.tube((.7,0,3.22),(.7,1.47,3.22),.30,'oxide')
    m.tube((-2.35,0,1.73),(-1.53,0,1.73),.17,'steel')


def transformer(m):
    m.box(0,0,0,3.3,2.48,.35,'stone')
    m.box(0,0,.35,2.45,1.68,1.78,'teal')
    for x in (-.89,-.60,-.31,0,.31,.60,.89):
        for y in (-.9,.9):m.box(x,y,.54,.12,.37,1.43,'iron')
    m.box(0,0,2.11,2.68,1.95,.18,'iron')
    for x in (-.81,0,.81):
        for i in range(4):m.lathe(x,0,[(2.28+i*.15,.13),(2.33+i*.15,.22),(2.4+i*.15,.12)],'cream',12)


def vessel(m,k):
    params={'scrubber':(1.48,6.4),'receiver':(.93,3.55),'clarifier':(2.57,1.3),'limekiln':(2.03,5.65),
            'boiler':(1.32,4.7),'tar':(1.95,2.59),'filter':(1.35,2.43),'hopper':(1.5,4.23),'vat':(1.2,1.92)}
    r,h=params[k]; paint='kiln' if k=='limekiln' else ('wood' if k=='vat' else 'teal')
    m.lathe(0,0,[(0,r*.86),(.3,r),(h*.76,r),(h*.94,r*.91),(h,r*.58)],paint,22)
    for z in (.46,h*.50,h*.76):m.lathe(0,0,[(z,r*1.035),(z+.13,r*1.035)],'iron',22)
    if k in ('scrubber','receiver','filter','boiler'):
        m.tube((0,0,h),(0,0,h+.53),r*.21,'oxide')
        m.tube((0,0,h+.52),(r*1.28,0,h+.52),r*.21,'oxide')
        for i in range(round(h/.37)):m.beam((-.28,-r-.09,.35+i*.36),(.28,-r-.09,.35+i*.36),.056,'steel')
        for x in (-.28,.28):m.beam((x,-r-.09,.19),(x,-r-.09,h-.10),.056,'steel')
    elif k=='clarifier':
        m.beam((-r,0,h+.11),(r,0,h+.11),.65,'iron',.15)
        railing(m,(-r,.34,h+.20),(r,.34,h+.20),.68)
    elif k=='limekiln':
        m.box(0,-r,0,1.86,.37,2.15,'soot');m.box(0,-r-.21,.4,1.1,.06,.75,'ember')
    elif k=='hopper':
        for dx in (-.93,.93):
            for dy in (-.93,.93):m.beam((dx,dy,0),(dx,dy,2.63),.2,'iron')
        m.lathe(0,0,[(h,.41),(h+.9,r*1.3),(h+1.53,r*1.3)],'oxide',4)
    else:m.box(0,-r*.94,h*.39,.47,.32,.36,'brass')


def machines():
    for key,name,ward,xy,design,note in [
        ('beam_engine','横梁蒸汽机',WEST,(-107,-1),steam_engine,'蒸汽缸推动横梁，曲柄把往复动作传入大飞轮。'),
        ('converter','可倾转炼钢转炉',WORKS,(26,43),converter,'两侧耳轴支承梨形炉体，炉口定时向浇注坑倾转。'),
        ('blooming','双架初轧机',WORKS,(25,52),rollers,'炽热钢坯在辊架之间往复通过。'),
        ('drop_hammer','蒸汽锻锤',WORKS,(19,39),hammer,'锤杆沿导架上下运行，落到砧座上的红热坯料。'),
        ('alternator','汽轮发电机',EAST,(104,6),lambda m:turbine(m,'turbine'),'分段蜗壳从主进汽管取汽，底座固定于动力场。'),
        ('dynamo','直流电机',EAST,(111,6),lambda m:turbine(m,'dynamo'),'环绕电枢的励磁部件连接有轨电车的供电场。'),
        ('compressor','双缸空气压缩机',EAST,(121,6),lambda m:turbine(m,'compressor'),'双气缸为车间气动工具和储气筒供气。'),
        ('transformer','油浸变压器',EAST,(132,14),transformer,'散热翅片和三根瓷套管组成高压配电设备。'),
    ]:add(key,name,'机械',ward,note,[xy],design)
    for key,name,x,y in [
        ('lathe','床身车床',-8.2,6.2),('planer','龙门刨床',-4.9,8.5),('shaper','牛头刨床',-3.2,4),
        ('drill','立式台钻',-6.3,1.3),('press','螺杆压力机',19,45),('saw','带轮圆锯',28.8,59),
        ('loom','梭织机',-121,27.3),('winder','多锭络筒机',-115.3,27.3)]:
        add(key,name,'机械',WEST if key in ('loom','winder') else WORKS,'机身、传动轮和工件位置可在近景中查看。',[(x,y)],lambda m,k=key:tool(m,k))
    for key,name,ward,x,y in [
        ('scrubber','煤气洗涤塔',WEST,-78,48),('receiver','铆接储气筒',EAST,127,6),
        ('clarifier','圆形沉淀池',EAST,86,43),('limekiln','石灰煅烧窑',WEST,-137,14),
        ('boiler','立式辅助锅炉',EAST,131,28),('tar','焦油储槽',WEST,-87,49),
        ('filter','砂滤压力罐',EAST,90,42),('hopper','矿石下料斗',WEST,-135,6),
        ('vat','染整木槽',WEST,-106,27.1)]:
        add(key,name,'机械',ward,'设备安装在所属生产场地，有独立的进出料位置。',[(x,y)],lambda m,k=key:vessel(m,k))

