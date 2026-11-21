"""Railway service equipment, trade cargo, quay fittings and workers' gardens."""
import math
from collection import add,RECORDS
from wards import RAIL,CANAL,WORKS,WEST,EAST,MOTOR,HIGH,SOUTH
from works import railing,gable
from architecture import sign
from railway import signal
from motors import ring_wheel


def crate(m,x,y,z,l,w,h,paint='wood'):
    m.box(x,y,z,l,w,h,paint)
    for xx in (-l*.40,l*.40):
        for yy in (-w*.50,w*.5):m.box(x+xx,y+yy,z,.10,.09,h,'kiln' if paint=='cream' else 'wood')
    for yy in (-w*.51,w*.51):
        m.beam((x-l*.4,y+yy,z+.04),(x+l*.4,y+yy,z+h-.04),.092,'wood')
    for xx in (-l*.35,l*.35):m.box(x+xx,y,z+h,.09,w,.028,'iron')


def cargo(m,k):
    if k in ('ore','coke','sand'):
        for i in range(9):
            x=(i%3-1)*.58;y=(i//3-1)*.56
            r=.66 if i==4 else .48;shade={'ore':'oxide','coke':'coal','sand':'earth'}[k]
            m.lathe(x,y,[(.02,r),(.24,r*.87),(.44+.12*(i%2),r*.47),(.63+.16*(i==4),r*.17)],shade,7+i%3)
        if k=='sand':
            for y in (-1,1):m.box(0,y,0,2.35,.12,.53,'wood')
    elif k in ('bales','wool','sacks','mailbags'):
        for i in range(5 if k!='mailbags' else 3):
            x=(i%2-.5)*.77;y=(i//2-.6)*.52;z=0
            if k in ('bales','wool'):
                m.box(x,y,z,.73,.60,.55,'linen' if k=='bales' else 'canvas')
                for d in (-.23,.23):m.box(x+d,y,z,.047,.64,.58,'wood')
            else:
                m.lathe(x,y,[(0,.26),(.14,.35),(.53,.27),(.69,.12),(.76,.18)],'canvas' if k=='sacks' else 'cobalt',9)
    elif k in ('motorspares','glasscase','tea','fish','toolcase'):
        size={'motorspares':(1.46,.94,1.0),'glasscase':(2.17,.59,1.39),'tea':(.85,.72,.76),'fish':(1.26,.82,.29),'toolcase':(1.03,.64,.54)}[k]
        crate(m,0,0,.04,*size,'cream' if k=='tea' else 'wood')
        if k=='glasscase':
            m.box(0,-.323,.38,.39,.03,.65,'linen')
            m.inscription('GLASS',0,-.345,.67,.16,.37,'black')
        if k=='fish':crate(m,.1,.03,.36,*size)
        if k=='toolcase':m.box(0,-.34,.20,.18,.06,.15,'brass')
    elif k in ('railstock','pipes','beams','sleepers','planks'):
        l={'railstock':4.17,'pipes':3.55,'beams':3.83,'sleepers':2.7,'planks':3.67}[k]
        for x in (-l*.34,l*.34):m.box(x,0,0,.25,1.85,.17,'wood')
        for j in range(2):
            for i in range(4-j):
                y=(i-(3-j)/2)*.38;z=.18+j*.3
                if k=='pipes':m.tube((-l/2,y,z+.16),(l/2,y,z+.16),.17,'oxide',n=12)
                elif k in ('beams','railstock'):
                    for dz in (0,.25):m.box(0,y,z+dz,l,.29,.051,'steel')
                    m.box(0,y,z,l,.056,.29,'iron')
                else:m.box(0,y,z,l,.33,.23 if k=='sleepers' else .11,'wood')
    elif k in ('cable','hose','rope'):
        r=.75 if k=='cable' else .48
        for i in range(10):
            y=(i-4.5)*.09;m.tube((0,y,r),(0,y+.07,r),r*(.76+.10*(i%2)),'black' if k!='rope' else 'wood',n=18)
        for y in (-.5,.43):m.tube((0,y,r),(0,y+.09,r),r,'wood' if k=='cable' else 'iron',n=16)
    elif k in ('oil','beer','churn','paint'):
        for i in range(3):
            x=(i%2-.5)*.72;y=(i//2-.3)*.71;r=.30
            h={'oil':.99,'beer':.89,'churn':.85,'paint':.54}[k]
            p={'oil':'cobalt','beer':'wood','churn':'zinc','paint':'wine'}[k]
            m.lathe(x,y,[(0,r*.89),(.09,r),(h*.5,r*(1.12 if k=='beer' else 1)),(h*.85,r),(h,r*(.70 if k=='churn' else .91))],p,14)
            for z in (.16,h*.78):m.lathe(x,y,[(z,r*1.04),(z+.06,r*1.04)],'iron',14)
    elif k=='ingots':
        for j in range(2):
            for i in range(4-j):
                x=(i-(3-j)/2)*.4
                m.box(x,0,.24*j,.33,1.38,.23,'iron')
    elif k=='bricks':
        for j in range(4):
            for i in range(4):m.box((i-1.5)*.45+(j%2)*.12,0,j*.155,.43,.65,.15,'brick')
    else:raise ValueError(k)


def yard_item(m,k):
    if k=='turntable':
        m.lathe(0,0,[(0,2.8),(.16,2.8)],'stone',32)
        m.lathe(0,0,[(.17,2.55),(.23,2.55)],'iron',32)
        for y in (-.73,.73):m.beam((-2.5,y,.27),(2.5,y,.27),.093,'steel')
    elif k=='buffer':
        for y in (-.73,.73):m.beam((-1.1,y,.13),(0,y,1.04),.17,'iron')
        m.box(0,0,.93,.24,2.13,.31,'red')
    elif k=='points':
        m.box(0,0,0,.85,.66,.26,'black')
        m.beam((0,0,.24),(.49,0,1.19),.095,'iron')
        m.lathe(.49,0,[(1.15,.13),(1.32,.14)],'white',8)
    elif k in ('watercrane','column'):
        h=4.26 if k=='watercrane' else 3.05
        m.lathe(0,0,[(0,.50),(.29,.45),(.48,.26),(h,.21)],'bottle',16)
        m.tube((0,0,h),(2.33,0,h),.17,'iron')
        m.tube((2.33,0,h),(2.33,0,h-.92),.15,'rubber')
        m.beam((0,0,h-.98),(1.65,0,h),.095,'iron')
    elif k=='brazier':
        for x in (-.34,.34):
            for y in (-.34,.34):m.beam((x,y,0),(x*.8,y*.8,.89),.075,'iron')
        m.lathe(0,0,[(.49,.42),(.89,.54)],'black',9);m.lathe(0,0,[(.9,.46),(.95,.40)],'ember',9)
    elif k=='capstan':
        m.lathe(0,0,[(0,.7),(.19,.68),(.35,.39),(.77,.33),(.98,.61),(1.07,.60)],'iron',18)
        m.beam((-1.04,0,.98),(1.04,0,.98),.084,'wood')
    elif k=='bollards':
        for x in (-.35,.35):m.lathe(x,0,[(0,.24),(.13,.27),(.56,.17),(.68,.24)],'black',12)
        m.box(0,0,0,1.29,.66,.1,'iron')
    elif k=='winch':
        for y in (-.6,.6):m.box(0,y,0,1.34,.25,1.08,'teal')
        for i in range(8):m.tube((0,-.48+i*.13,.76),(0,-.36+i*.13,.76),.36,'iron')
        m.beam((0,-.76,.76),(.4,-.76,1.05),.077,'steel')
    elif k=='quaylight':
        m.box(0,0,0,.62,.62,.22,'stone');m.lathe(0,0,[(.22,.13),(1.64,.09)],'iron',10)
        m.lathe(0,0,[(1.63,.22),(2.09,.19)],'signal',8);m.lathe(0,0,[(2.09,.25),(2.27,.05)],'iron',8)
    elif k=='life_ring':
        for i in range(16):
            a=i*math.tau/16;b=(i+1)*math.tau/16
            m.beam((.41*math.cos(a),-.07,1.18+.41*math.sin(a)),(.41*math.cos(b),-.07,1.18+.41*math.sin(b)),.13,'white' if i%4==0 else 'red')
        m.box(0,0,0,.15,.12,1.71,'wood')
    elif k=='gangplank':
        for i in range(15):m.box((i-7)*.23,0,.15,.21,.87,.12,'wood')
        for y in (-.32,.32):m.box(0,y,.04,3.68,.13,.14,'iron')
    elif k=='coalchute':
        for x in (-1.4,1.4):
            for y in (-.67,.67):m.box(x,y,0,.19,.19,1.68,'wood')
        m.beam((-1.6,0,1.83),(1.65,0,.79),1.52,'iron',.2)
        for y in (-.78,.78):m.beam((-1.6,y,2.05),(1.65,y,1.01),.13,'iron',.57)
    elif k=='trackhut':
        m.box(0,0,0,2.36,1.89,1.98,'wood');gable(m,0,0,1.94,2.72,2.28,.66,'roof')
        m.box(0,-.96,.72,1.15,.05,.74,'glass');m.box(0,-1,.74,.09,.06,.75,'iron')
    elif k=='oil_dispenser':
        m.lathe(0,0,[(0,.38),(.16,.38),(.22,.27),(1.14,.24)],'wine',12)
        m.lathe(0,0,[(1.14,.23),(1.68,.22)],'glass',14);m.lathe(0,0,[(1.68,.29),(1.82,.20)],'brass',12)
        m.beam((.24,0,1.18),(.49,0,.58),.055,'black')
    elif k in ('coal_scale','service_pit'):
        m.box(0,0,.01,4.21,2.05,.16,'soot')
        for x in (-2.1,2.1):m.box(x,0,.17,.14,2.24,.14,'stone')
        for y in (-1.02,1.02):m.box(0,y,.17,4.3,.15,.14,'stone')
        for i in range(8):m.box(-1.72+i*.49,0,.19,.17,1.88,.06,'iron' if k=='coal_scale' else 'wood')
    elif k=='signal':
        signal(m,0,0,1)
    elif k=='gong':
        m.box(0,0,0,.5,.51,.17,'stone');m.box(0,0,.15,.14,.16,2.02,'bottle')
        m.tube((0,0,1.68),(0,-.20,1.68),.34,'brass',n=16)
    else:raise ValueError(k)


def freight():
    cargos=[
        ('ore','赤铁矿堆',WEST,-132,11),('coke','焦炭堆',WEST,-85,44.9),('sand','铸造型砂箱',WORKS,21,52),
        ('bales','压扎棉包',WEST,-123,28),('wool','毛纺原料包',WEST,-99,29),('sacks','谷物麻袋',EAST,76,0),
        ('mailbags','帆布邮袋',HIGH,-46,-40.35),('motorspares','机修备件箱',MOTOR,115,-39),
        ('glasscase','立式玻璃运箱',EAST,67,-10),('tea','封装茶箱',HIGH,-84,-37.9),('fish','叠层鱼货箱',CANAL,30,26),
        ('toolcase','便携工具箱',WORKS,-6,1),('railstock','成捆钢轨',RAIL,-67,-13.8),
        ('pipes','铸铁管垛',EAST,122,0),('beams','工字梁料垛',WORKS,22,57),('sleepers','备用枕木',RAIL,-79,-24.9),
        ('planks','码头板材',CANAL,34,24),('cable','电缆木盘',EAST,130,10),('hose','水带卷盘',MOTOR,82.5,-56),
        ('rope','缆绳卷筒',CANAL,35,18),('oil','机油铁桶',MOTOR,114,-32),('beer','箍铁木桶',HIGH,-59,-39),
        ('churn','牛奶罐',HIGH,-56,-54.9),('paint','油漆提桶',WORKS,19,57),('ingots','冷却钢锭',WORKS,30,47),
        ('bricks','施工砖垛',WORKS,-8,11.7)]
    for k,n,ward,x,y in cargos:
        add(k,n,'货物',ward,'在实际工位、货栈或营业门面存放的物料。',[(x,y)],lambda m,k=k:cargo(m,k))
        if k=='mailbags':
            RECORDS[-1].update(service='postload',detail='邮袋在邮局与东埠之间随邮车转运，停车后从开启的后门交接。')
    for k,n,ward,places in [
        ('turntable','工业短轨转盘',WEST,[(-117,-4)]),('buffer','尽头线车挡',WEST,[(-123,-3)]),
        ('points','人工扳道器',RAIL,[(-55,-16.7),(-70,-17.7)]),('watercrane','机务给水鹤',RAIL,[(-64,-22.2)]),
        ('column','货栈加水柱',EAST,[(94,-13)]),('brazier','道班火盆',RAIL,[(-53,-26.7)]),
        ('capstan','码头绞盘',CANAL,[(36.5,6.7),(60,17)]),('bollards','双柱系缆桩',CANAL,[(37.2,y) for y in (-10,-3,6,17,25,33)]),
        ('winch','船闸手摇卷扬机',CANAL,[(38,38),(40,57)]),('quaylight','闸口航灯',CANAL,[(37.5,34),(59,37)]),
        ('life_ring','堤岸救生圈',CANAL,[(37.3,1),(60,4)]),('gangplank','驳船跳板',CANAL,[(38.95,5.5,-.9)]),
        ('coalchute','煤炭溜槽',WEST,[(-120,-2)]),('trackhut','巡道小屋',RAIL,[(18,-27.7)]),
        ('oil_dispenser','手泵加油机',MOTOR,[(106,-41),(111,-41)]),('coal_scale','矿车地磅',WEST,[(-105,-10)]),
        ('service_pit','汽车检查沟',MOTOR,[(117,-35)]),('signal','臂板进站信号机',RAIL,[(-87,-20.8),(85,-20.9)]),
        ('gong','列车开车铜锣',RAIL,[(-11,-27,1.02)])]:
        add(k,n,'运输设备',ward,'与相邻的线路、水道或装卸工位配套使用。',places,lambda m,k=k:yard_item(m,k))

