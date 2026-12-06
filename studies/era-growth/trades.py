"""Produce individual settlement assets with the same palette and scale as Creek Hamlet."""
from pathlib import Path
import json, random, sys, math
from math import sin, cos, pi
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
sys.path.insert(0,str(ROOT.parent/'creek-hamlet/source'))
from elements import (art,bpy,section,box,beam,timber,pot,stone,loft,ring,face,leaves,ellipse,hide_face,pathbeam,grass)
from creek_trades import weave,bulb
from inventory import glb_bounds

def row(group,items):
    return [(key,name,group,form,site) for key,name,form,site in items]

# Bed structure, crop geometry, produce or implement are deliberately different for each design.
GARDENS=[
 ('lentil-bed','扁豆低畦','pods','land'),('pea-fan','豌豆扇架','fan','land'),('broomcorn','黍穗垄田','panicle','land'),
 ('buckwheat','荞麦花田','flowers','land'),('onion-bed','野葱条畦','blades','land'),('perilla','紫苏药圃','broad','land'),
 ('fodder-clover','苜蓿草场','clover','land'),('indigo-bed','蓼蓝染草畦','indigo','land'),
 ('sesame','芝麻蒴果垄','capsule','land'),('ramie-row','苎麻纤维圃','ramie','land'),('yam-mound','薯蓣土丘','mound','land')]
PEOPLE=[
 ('reed-cutter','割苇人','sickle','land'),('seed-sower','播粟人','seed','land'),('salt-worker','煮盐人','ladle','land'),
 ('stone-knapper','石器匠','hammer','land'),('honey-keeper','取蜜人','veil','land'),('hide-tanner','刮皮匠','scraper','land'),
 ('pot-maker','制陶人','pot','land'),('cord-twister','搓绳人','coil','land'),('wood-carver','刻木人','adze','land'),
 ('river-fisher','岸钓人','rod','land'),('reed-weaver','编席人','roll','land'),('fruit-gatherer','采果人','basket','land'),
 ('herd-watcher','牧畜人','crook','land')]
ANIMALS=[
 ('ibex','弯角山羊','ibex','land'),('boar','林野猪','boar','land'),('badger','穴居獾','badger','land'),
 ('otter','溪獭','otter','shore'),('beaver','河狸','beaver','shore'),('pheasant','长尾雉','pheasant','land'),
 ('heron','苍鹭','heron','shore'),('tortoise','草龟','tortoise','shore')]
SCENERY=[
 ('silver-grass','芒草丛','plume','land'),('horsetail','节茎木贼','joint','shore'),('river-sedge','河岸薹草','sedge','shore'),
 ('rock-ledge','层叠页岩','ledge','land'),('gravel-bar','卵石浅洲','pebble','shore'),
 ('dead-snag','枯木鸟栖枝','snag','land'),('honeysuckle','攀枝忍冬','vine','land')]
FURNITURE=[
 ('bone-needle-mat','骨针缝皮席','needles','land'),('quiver-stand','枝叉箭囊架','quiver','land'),
 ('weft-reel','经纬绕线盘','spool','land'),('net-weights','坠石网篮','net','land'),('rush-carpet','芦席坐垫','mat','land'),
 ('reed-screen','防风苇屏','screen','land'),('ladder-store','叉梯挂架','ladder','land'),('pot-stand','陶罐矮座','pot','land'),
 ('grain-scoop','扬谷簸箕','winnow','land'),('stone-lamp','油脂石灯','lamp','land'),('tally-cord','结绳记数架','cord','land'),
 ('hide-stretcher','撑皮木框','hide','land'),('fish-skewer','炙鱼签架','skewer','land'),('tallow-bowl','陶盏油灯','bowl','land'),
 ('clay-weights','织机配重串','weights','land'),('grain-bin','带盖编粮囤','bin','land'),('hearth-tongs','炉火拨棍架','tongs','land'),
 ('shell-wind','风动贝串','shell','land'),('horn-rack','角杯木架','horn','land'),('paddle-rack','舟桨斜架','paddles','shore'),
 ('stone-bench','平石长凳','bench','land'),('reed-cradle','吊带苇摇篮','cradle','land')]
CIVIC=[
 ('shared-awning','共坐遮荫棚','awning','land'),('hearth-benches','环火议事座','hearth','land'),
 ('story-log','弧木讲述台','story','land'),('water-court','汲水分用台','water','shore'),
 ('visitors-mat','来客休息席','guest','land'),('gathering-drums','对鼓集会场','drums','land')]
TRADES=[
 ('seed-stall','留种交换席','seed','land'),('salt-stall','粗盐交换棚','salt','land'),
 ('lamp-stall','油灯摊','lamp','land'),('bead-stall','穿贝饰品摊','shell','land')]
INDUSTRY=[('salt-store','架床储盐所','salt','land'),('basket-yard','柳条浸编院','soak','shore')]
TRANSPORT=[
 ('log-raft','联木筏','logs','water'),('bark-boat','翘首树皮舟','bark','water'),('net-coracle','撒网圆舟','round','water'),
 ('reed-freighter','束苇篷筏','canopy','water'),
 ('grain-sledge','木橇运粮架','sledge','land'),('travois','拖杆驮架','travois','land'),('basket-yoke','双筐担架','yoke','land')]
ACCESS=[
 ('stake-jetty','木桩小埠','jetty','shore'),('reed-pontoon','苇筏浮埠','pontoon','shore'),
 ('haul-ramp','拖舟斜台','ramp','shore'),('bank-stair','卵石河阶','steps','shore'),
 ('mooring-piles','系舟木桩组','piles','shore'),('gate-posts','村径叉柱门','gate','land'),
 ('scree-steps','坡地踏石段','slope','land'),('reed-causeway','苇排湿路','bund','land'),('sunken-lane','嵌木泥径','corduroy','land')]
ALL=sum((row(group,items) for group,items in [('garden',GARDENS),('resident',PEOPLE),('animal',ANIMALS),
    ('scenery',SCENERY),('furniture',FURNITURE),('civic',CIVIC),('trade',TRADES),('industry',INDUSTRY),
    ('transport',TRANSPORT),('access',ACCESS)]),[])
wood='946b48';wood2='af8560';dark='61503c';reed='bf9b59';green='748947';cream='d9cba0'

def rod(a,b,w=.06,c=wood):
    beam(a,b,w,w,c,.006)
def timber_frame(w,d,h):
    for x in (-w/2,w/2):
        for y in (-d/2,d/2):timber((x,y,0),(x,y,h),.102,.106,[.78])
    for y in (-d/2,d/2):rod((-w/2,y,h),(w/2,y,h),.13)
def plank(x,y,z,w,d,amount=9):
    for i in range(amount):box(x-w/2+(i+.5)*w/amount,y,z,w/amount*.96,d,.10,random.choice([wood,wood2,'a38256']))
def mat(x,y,z,w,d):
    for j in range(15):box(x,y+(j/14-.5)*d,z,w,.076*d,.048,[reed,'c9ad71','b69a65'][j%3])
    for dx in (-.37,0,.37):box(x+dx*w,y,z+.023,.025,d,.013,'845c3c')
def roof(x,y,w,d,h,style='woven'):
    timber_frame(w*.86,d*.78,h)
    cover=['b7885e','cca374','c49a6f'] if style=='skin' else ['b8a060','c6a963','b79a54']
    for s in [-1,1]:
        hide_face((x-w/2,y,h+.49),(x+w/2,y,h+.49),(x-w/2,y+s*d*.5,h-.08),(x+w/2,y+s*d*.5,h-.08),cover,9,3)
def head(x,y,z,r,c,depth=1):
    loft([ring(x,y,z+r*k,r*s,12,depth) for k,s in [(-.83,.36),(-.55,.85),(0,1),(.62,.75),(.87,.31)]],c,.035)
def basket(x,y,z,r,h):
    weave(x,y,z,r,h)
    for i in range(6):
        a=i*pi/3;rod((x+r*.69*cos(a),y+r*.69*sin(a),z),(x+r*cos(a),y+r*sin(a),z+h),.018,'b59059')
def garden(form):
    shades={'broad':'7a6d68','indigo':'5e9274','ramie':'759656','blades':'71934f','mound':'809346'}
    for rowid in range(3):
        y=(rowid-1)*.56
        for n in range(4):
            x=(n-1.5)*.56+random.uniform(-.06,.06);h=.45+random.uniform(-.1,.13)
            if form in ('panicle','ramie','capsule','fan'):h*=1.9
            stone(x,y,0,.35,.23,.14 if form!='mound' else .30,'9a7657',8)
            z=.12 if form!='mound' else .26
            if form=='fan':
                rod((x,y,z),(x*.70,y+.12,1.3),.045);rod((-1.1,y+.12,1.16),(1.1,y+.12,1.16),.04)
            for j in range(5):
                a=j*2.399+rowid
                if form in ('blades','ramie'):
                    leaves(x,y,z,h,h*.42,.056 if form=='blades' else .16,shades[form],a)
                    continue
                px=x+.12*cos(a);py=y+.12*sin(a)
                rod((x,y,z),(px,py,z+h*.89),.018,green)
                leaves(px,py,z+.18,h*.40,.27,.12,shades.get(form,green),a)
                if form in ('flowers','clover','broad'):
                    head(px,py,z+h*.89,.055,{'flowers':'dfd1bc','clover':'b58499','broad':'958195'}[form])
                elif form in ('panicle','capsule'):
                    for k in range(4):bulb(px+.04*sin(k),py+.035*k,z+h*.84+k*.048,.043,.105,'c4a256')
                elif form in ('pods','fan','indigo'):
                    bulb(px+.045,py,z+h*.58,.038,.18,shades.get(form,'7f9a56'))
                else:leaves(px,py,z+h*.63,.18,.27,.17,shades.get(form,green),a+1.7)

RESIDENT_PROFILES = [
    # 0 reed-cutter: elder in indigo woven tunic, silver hair + beard, reed hat, wraps
    dict(skin='c68757',skinlight='d49767',hair='b4afa4',hair_hi='cbc7bd',fabric='3e5d77',fabric2='587992',hem='c99642',belt='dfd1b2',leather='684730',outfit='tunic',hair_style='elder_bun',sleeves='both_short',footwear='wraps',beard='full',broad=1.02),
    # 1 seed-sower: woman in terracotta draped dress, twin braids, cream sash, necklace
    dict(skin='d9a273',skinlight='e5b184',hair='32211a',hair_hi='4c3326',fabric='b6543d',fabric2='d48c55',hem='e4d3b0',belt='e5c678',leather='7d4e31',outfit='long_dress',hair_style='twin_braids',sleeves='none',footwear='sandals',necklace=True,broad=0.94),
    # 2 salt-worker: sleeveless cream linen vest, short crop hair, teal hem, sandals
    dict(skin='b87649',skinlight='c8885c',hair='2c211d',hair_hi='45342d',fabric='dfd2b5',fabric2='c9b794',hem='487872',belt='9f533b',leather='6b442b',outfit='sleeveless',hair_style='short_crop',sleeves='none',footwear='sandals',beard='short',broad=1.06),
    # 3 stone-knapper: broad-shouldered leather work apron over ochre shirt, shaggy auburn hair
    dict(skin='cf9464',skinlight='dca374',hair='7a4227',hair_hi='955838',fabric='c69343',fabric2='d6ab5f',hem='72472d',belt='e4d1a8',leather='6c442c',outfit='apron_wrap',hair_style='shaggy',sleeves='both_short',footwear='fur_boots',beard='short',broad=1.08),
    # 4 honey-keeper: golden saffron poncho, headscarf, necklace, wraps
    dict(skin='e0ad81',skinlight='ebbc93',hair='482f21',hair_hi='654430',fabric='cfa046',fabric2='e3d4b5',hem='964438',belt='f2e2be',leather='7a5337',outfit='poncho',hair_style='headscarf',scarf='d9b86c',sleeves='both_long',footwear='wraps',broad=0.96),
    # 5 hide-tanner: rugged diagonal fur pelt wrap over rust loincloth, topknot, fur boots
    dict(skin='ac6b40',skinlight='bd7c50',hair='271d18',hair_hi='423128',fabric='7c5439',fabric2='a4533c',hem='d9c59d',belt='c89b55',leather='5e3c26',outfit='pelt_vest',hair_style='topknot',sleeves='none',footwear='fur_boots',necklace=True,broad=1.06),
    # 6 pot-maker: plum-madder robe with ochre trim, headscarf, barefoot
    dict(skin='d09769',skinlight='dea77a',hair='3e261b',hair_hi='5a3a29',fabric='7d4554',fabric2='b87a52',hem='d9be7a',belt='ebdcc0',leather='734932',outfit='long_dress',hair_style='headscarf',scarf='a64f42',sleeves='both_short',footwear='barefoot',necklace=True,broad=0.95),
    # 7 cord-twister: sage-olive patterned poncho, shaggy dark hair, sandals
    dict(skin='c5895b',skinlight='d49a6c',hair='3c2a21',hair_hi='563f32',fabric='6c7d48',fabric2='c6b793',hem='b25b3e',belt='ecdcb6',leather='704a30',outfit='poncho',hair_style='shaggy',sleeves='none',footwear='sandals',broad=0.98),
    # 8 wood-carver: dark walnut leather apron over sage linen, short crop, wraps
    dict(skin='bb7b4d',skinlight='cb8d5f',hair='523422',hair_hi='6f4a32',fabric='778563',fabric2='9ca688',hem='5e3f2c',belt='d8c499',leather='5c3d29',outfit='apron_wrap',hair_style='short_crop',sleeves='both_short',footwear='wraps',beard='full',broad=1.07),
    # 9 river-fisher: teal sleeveless tunic, barefoot, topknot + woven sun-hat
    dict(skin='cf905f',skinlight='dca070',hair='2e2019',hair_hi='493429',fabric='467773',fabric2='64968f',hem='d4b46c',belt='ebe0c2',leather='6e4a31',outfit='sleeveless',hair_style='topknot',sleeves='none',footwear='barefoot',broad=1.00),
    # 10 reed-weaver: warm cream & indigo patterned long dress, twin braids, necklace
    dict(skin='e2b287',skinlight='edc19a',hair='5e3b24',hair_hi='7c5236',fabric='dfd3b8',fabric2='43627a',hem='b4543d',belt='c89b49',leather='784e34',outfit='long_dress',hair_style='twin_braids',sleeves='both_long',footwear='sandals',necklace=True,broad=0.93),
    # 11 fruit-gatherer: warm russet-crimson tunic with gold trim, ponytail, sandals
    dict(skin='c98d5f',skinlight='d89f72',hair='6e3f24',hair_hi='8a5534',fabric='a44638',fabric2='d39c4c',hem='e4d4b0',belt='ebdcb4',leather='73492e',outfit='tunic',hair_style='ponytail',sleeves='both_short',footwear='sandals',necklace=True,broad=0.95),
    # 12 herd-watcher: charcoal wool & chestnut pelt wrap, elder silver beard, tall fur boots
    dict(skin='a8693e',skinlight='ba7b4f',hair='9d968a',hair_hi='bab4a8',fabric='534d47',fabric2='866245',hem='b8663e',belt='d7c294',leather='5b3d28',outfit='pelt_vest',hair_style='shaggy',sleeves='left',footwear='fur_boots',beard='full',broad=1.06),
]

def person(form,index):
    prof = RESIDENT_PROFILES[index % len(RESIDENT_PROFILES)]
    art.person(prof)
    if form in ('seed','coil','basket','pot','veil','sickle'):
        section('Villager • head')
        if form in ('seed','sickle','veil'):
            loft([ring(0,.01,z,r,14,.89) for z,r in [(1.55,.245),(1.61,.180),(1.72,.09)]],reed,.04)
    section('Villager • right arm')
    if form in ('sickle','scraper','adze','hammer','crook','rod','ladle'):
        height={'rod':1.68,'crook':1.20,'ladle':.42}.get(form,.27)
        rod((.23,-.03,.67),(.27,-.12,.67+height),.039)
        if form=='rod':rod((.27,-.12,.67+height),(.32,-.77,.65+height*.6),.009,cream)
        elif form=='crook':pathbeam([(.27,-.12,.67+height),(.29,-.18,.75+height),(.32,-.27,.67+height)],.05,.05,wood)
        elif form=='ladle':head(.27,-.14,.67+height,.093,wood2)
        else:stone(.27,-.14,.64+height,.078,.103,.091,'7b7566',6)
    elif form=='coil':
        for k in range(4):loft([ring(.23,-.07,.57+k*.03,.098,12),ring(.23,-.07,.60+k*.03,.098,12)],reed)
    elif form=='pot':pot(.235,-.06,.47,.115,.23,'a66e51')
    elif form=='roll':rod((.22,-.30,.65),(.22,.18,.65),.15,reed)
    elif form in ('basket','seed','veil'):basket(.23,-.05,.46,.14,.22)
    if form in ('scraper','sickle','adze','seed'):
        section('Villager • torso');box(-.12,.14,.80,.20,.13,.22,'9b775a')
    if form=='veil':
        section('Villager • head')
        for j in range(11):
            a=j*2*pi/11;rod((.19*cos(a),.17*sin(a),1.58),(.19*cos(a),.17*sin(a),1.30),.011,cream)

def animal(form):
    profile={
      'ibex':(.56,.30,.76,.28,'968364'), 'boar':(.54,.33,.47,.29,'786651'),
      'badger':(.36,.20,.23,.17,'8d8a7d'),'otter':(.40,.16,.20,.135,'846852'),
      'beaver':(.41,.24,.25,.20,'987858'),'tortoise':(.32,.23,.14,.145,'847948'),
      'pheasant':(.30,.15,.35,.16,'996e4e'),'heron':(.33,.17,.74,.17,'929d9b')}
    length,width,z,depth,col=profile[form];bird=form in ('pheasant','heron')
    def blob(x,y,h,rx,ry,rz,c):
        loft([ring(x,y,h+k*rz,rx*s,13,ry/rx) for k,s in [(-1,.22),(-.63,.84),(.05,1),(.71,.76),(1,.19)]],c,.035)
    section('body');blob(0,0,z,width,length,depth,col)
    reach=-length*.89;hz=z+depth*(1.1 if form=='ibex' else .45)
    if bird:
        hz+=.37 if form=='heron' else .09
        rod((0,reach*.68,z),(0,reach,hz),width*.49,col)
        for s in [-1,1]:blob(s*width*.78,.03,z+.025,width*.36,length*.71,depth*.72,'60766c' if form=='pheasant' else '899492')
    section('head');blob(0,reach,hz,width*.72,width*.86,depth*.69,col)
    for s in [-1,1]:blob(s*width*.51,reach-width*.54,hz+.043,.02,.025,.018,'413b30')
    if bird:
        face([(-.038,reach-.085,hz+.02),(.038,reach-.085,hz+.02),(0,reach-(.38 if form=='heron' else .17),hz-.025)],'b99656')
    elif form=='ibex':
        for s in [-1,1]:
            pathbeam([(s*.092,reach,hz+.09),(s*.135,reach+.06,hz+.31),(s*.16,reach+.22,hz+.49),(s*.18,reach+.37,hz+.48)],.065,.067,'796950')
            blob(s*.16,reach+.03,hz+.07,.09,.061,.046,col)
    elif form=='tortoise':
        for r in [-.14,0,.14]:
            for y in [-.16,.03,.21]:blob(r,y,z+.082,.073,.092,.071,'9a8859')
    else:
        blob(0,reach-width*.69,hz-.025,width*.44,width*.52,.058,'5d4d42')
        if form=='boar':
            for s in [-1,1]:rod((s*.13,reach-.13,hz-.06),(s*.19,reach-.13,hz+.055),.042,cream)
        if form=='badger':
            for s in [-1,1]:rod((s*.09,reach-.11,hz),(s*.075,reach+.12,hz+.095),.040,'433d35')
    for k,(s,f) in enumerate([(s,f) for s in [-1,1] for f in ([0] if bird else [-1,1])]):
        section('leg'+str(k));x=s*width*.57;y=f*length*.54
        rod((x,y,z*.89),(x+s*.025,y+.035,.06),.043 if bird else width*.31,'89724e' if bird else col)
        blob(x+s*.025,y-.022,.055,.044 if bird else .066,.088,.042,'625946')
    section('tail')
    if form=='beaver':blob(0,length*1.22,z*.61,.155,.30,.048,'716455')
    elif form in ('pheasant','otter'):pathbeam([(0,length*.65,z),(0,length*1.44,z+.04),(0,length*2.23,z-.04)],.075,.078,col)
    elif form=='heron':blob(0,length*.83,z+.01,.095,.18,.076,'74827f')
    else:rod((0,length*.83,z+.08),(0,length*1.14,z+.015),.052,col)

def nature(form):
    if form in ('ledge','pebble'):
        for i in range(6 if form=='ledge' else 16):
            r=random.uniform(.10,.45)
            stone(random.uniform(-.84,.84),random.uniform(-.51,.51),0,r*(2 if form=='ledge' else 1),r*.79,r*.53,'8f8c77' if form=='ledge' else '9c927f')
    elif form=='snag':
        pathbeam([(0,0,0),(.12,.04,.66),(-.05,.09,1.55),(.09,0,2.2)],.16,.17,'897963')
        for s in [-1,1]:pathbeam([(0,.07,.88),(s*.41,-.06,1.21),(s*.67,.02,1.62)],.083,.08,'99856f')
    elif form=='vine':
        for i in range(4):
            x=(i-1.5)*.28;rod((x,0,0),(x,.06,1.04),.060)
            for k in range(9):
                a=k*.87+i;leaves(x+.07*sin(a),.07*cos(a),k*.10,.084,.22,.10,'7d924b',a)
                bulb(x+.09*sin(a),.09*cos(a),k*.10+.064,.029,.077,'d8c893')
    else:
        for i in range(24):
            x=random.uniform(-.47,.47);y=random.uniform(-.36,.36);h=random.uniform(.43,.96)
            rod((x,y,0),(x+.12,y,h),.021,green)
            for j in range(4):leaves(x,y,h*j/6,h*.36,.29,.038,'819152',i+j*1.76)
            if form=='plume':bulb(x+.12,y,h,.045,.21,'c3b28b')
            if form=='joint':
                for j in range(1,5):ellipse(x+.12*j/5,y,h*j/5,.026,.026,.033,'5d7050')

def furniture(form):
    if form in ('needles','mat','winnow','net','bowl'):
        mat(0,0,.03,1.12,.83)
        if form=='needles':
            hide_face((-.47,.29,.074),(.22,.25,.074),(-.37,-.26,.068),(.41,-.24,.068),['956d50','ae8460'],4,2)
            for j in range(4):rod((.18+j*.074,.19,.09),(.25+j*.07,-.14,.09),.017,cream)
        elif form=='winnow':
            basket(0,0,.08,.35,.14)
            for j in range(22):bulb(random.uniform(-.20,.20),random.uniform(-.14,.14),.14,.024,.035,'bb9b55')
        elif form=='net':
            basket(-.25,.13,.07,.21,.28)
            for j in range(7):
                rod((-.10+j*.085,-.32,.08),(.06+j*.08,.27,.11),.017,reed)
                stone(-.1+j*.085,-.31,.065,.04,.043,.038,'7d7867')
        elif form=='bowl':
            for x,y in [(-.33,.18),(.20,.09),(-.06,-.22)]:pot(x,y,.064,.133,.12,'9e6549')
    elif form in ('pot','bin','lamp','bench'):
        if form=='bin':
            basket(0,0,.02,.39,.65);loft([ring(0,0,.65,.405,18),ring(0,0,.76,.28,18)],reed,.04)
        elif form=='pot':
            for x in [-.43,.43]:box(x,0,.13,.13,.64,.26,wood)
            plank(0,0,.27,1.02,.65,5);pot(-.20,0,.32,.18,.35,'aa7956');pot(.19,.04,.32,.12,.28,'937252')
        elif form=='lamp':
            stone(0,0,0,.29,.25,.17,'94866e');ellipse(0,.02,.17,.205,.144,.017,'574a3c');bulb(.11,.04,.19,.033,.10,'e5ab5a')
        else:
            for x in [-.49,.49]:stone(x,0,0,.20,.19,.30,'867f6f')
            stone(0,0,.30,.88,.29,.14,'a2967e')
    elif form in ('screen','hide','ladder','cord','weights','shell','horn','paddles','cradle','quiver','tongs','skewer'):
        h=.72 if form in ('skewer','cradle','tongs') else 1.17
        for x in [-.59,.59]:timber((x,0,0),(x,.05,h),.073,.08,[.82])
        rod((-.68,.05,h*.86),(.68,.05,h*.86),.084)
        if form=='screen':
            for i in range(21):
                x=-.55+i*.055;rod((x,0,.09),(x,.04,h-.05+(i%3)*.023),.052,reed)
            for z in [.25,.65]:rod((-.60,-.035,z),(.60,-.035,z),.035,dark)
        elif form=='hide':
            hide_face((-.48,.045,h-.11),(.49,.04,h-.11),(-.38,0,.16),(.32,0,.15),['ae8057','ba9364'],5,4)
        elif form=='ladder':
            for x in [-.18,.18]:rod((x,-.31,0),(x,.16,1.42),.060)
            for j in range(5):rod((-.18,-.25+j*.071,.22+j*.23),(.18,-.25+j*.071,.22+j*.23),.052)
        elif form=='cradle':
            basket(0,0,.22,.26,.21)
            for x in [-.22,.22]:rod((x,0,.41),(x*1.8,.04,h*.86),.029,reed)
        elif form in ('quiver','paddles','tongs'):
            for j in range(5):
                x=-.34+j*.16;rod((x,-.21,.10),(x+.12,.08,h+.13),.034,wood2)
                if form=='paddles':head(x,-.20,.20,.099,wood,.46)
                if form=='quiver':face([(x+.10,.07,h+.10),(x+.15,.08,h+.29),(x+.19,.08,h+.10)],'8e8674')
        else:
            for j in range(6):
                x=-.43+j*.17;low=h*(.24+.11*(j%3));rod((x,.05,h*.85),(x,-.01,low),.021,reed)
                if form=='horn':
                    loft([ring(x,-.01,low,.022,8),ring(x+.04,-.01,low+.14,.071,8)],'c0ac81')
                elif form=='skewer':
                    bulb(x,-.01,low,.059,.18,'ad8463')
                elif form=='cord':
                    for k in range(1+j%3):bulb(x,-.01,low+k*.041,.029,.025,'a7734e')
                elif form=='shell':
                    for k in range(2+j%3):bulb(x,-.01,low+k*.066,.040,.054,cream)
                else:bulb(x,-.01,low,.063,.13,'ae8065')
    elif form=='spool':
        for x in [-.37,.37]:timber((x,0,0),(x,0,.64),.085,.08)
        rod((-.55,0,.50),(.50,0,.50),.065)
        for j in range(8):rod((-.23+j*.06,0,.41),(-.23+j*.06,0,.60),.16,reed)

def civic(form):
    if form in ('awning','guest'):
        roof(0,0,2.8,1.9,1.43 if form=='awning' else 1.12,'skin' if form=='guest' else 'woven')
        mat(0,0,.028,1.9,.87)
        if form=='guest':pot(.91,-.55,0,.19,.33,'a4734d')
        else:
            for x in [-.77,.77]:box(x,0,.19,.22,.97,.22,wood)
    elif form=='hearth':
        for j in range(9):
            a=j*2*pi/9;stone(.33*cos(a),.33*sin(a),0,.14,.12,.14,'9b8e72')
        for j in range(5):
            a=j*2*pi/5;rod((1.0*cos(a)-.24*sin(a),1.0*sin(a)+.24*cos(a),.17),(1.0*cos(a)+.24*sin(a),1.0*sin(a)-.24*cos(a),.17),.32,wood)
    elif form=='story':
        plank(0,0,.16,1.43,1.02);mat(0,.80,.04,1.82,.63)
        for j in range(5):
            a=j*pi/6;stone(.89*cos(a),.85*sin(a),0,.17,.16,.21,'94846c')
    elif form=='water':
        for j in range(5):stone((j-2)*.41,0,0,.27,.34,.22,'9b8e78')
        for x in [-.47,.39]:pot(x,0,.23,.18,.31,'aa7956')
    elif form=='drums':
        for i,(x,z) in enumerate([(-.46,.63),(.46,.80)]):
            loft([ring(x,0,h,r,14) for h,r in [(0,.23),(.18,.32),(z,.28)]],wood,.055)
            ellipse(x,0,z+.012,.30,.30,.045,cream)
            for j in range(9):
                a=j*2*pi/9;rod((x+.28*cos(a),.28*sin(a),z),(x+.29*cos(a+.3),.29*sin(a+.3),.13),.022,reed)
def stall(form):
    if form in ('salt','lamp'):roof(0,0,2.24,1.39,1.55,'skin' if form=='salt' else 'woven')
    else:mat(0,0,.035,1.92,1.38)
    if form=='shell':
        furniture('shell');mat(0,-.42,.045,1.75,.42)
    else:
        plank(0,-.31,.38,1.5,.54)
        for x in [-.59,.59]:box(x,-.30,.16,.17,.49,.32,wood)
        for j in range(4):
            x=(j-1.5)*.33
            if form=='seed':basket(x,-.27,.44,.145,.13);head(x,-.27,.55,.108,['c5a65b','9f8658','a48054','c8b484'][j])
            elif form=='salt':pot(x,-.27,.44,.15,.18,'a37152');head(x,-.27,.59,.111,'dedac2')
            else:pot(x,-.27,.44,.142,.12,'a96845');bulb(x+.079,-.25,.57,.02,.061,'e8ad5e')

def facility(form):
    if form=='salt':
        roof(0,0,2.52,2.04,1.55);plank(0,0,.35,2.08,1.56)
        for x in [-.62,0,.62]:
            for y in [-.35,.33]:pot(x,y,.41,.235,.52,'a36f51');ellipse(x,y,.92,.158,.16,.035,'b99774')
    else:
        for x in [-.59,.56]:
            ellipse(x,0,.02,.47,.39,.22,wood2);ellipse(x,0,.247,.415,.335,.012,'658c87')
            for j in range(8):rod((x-.25+j*.068,-.12,.22),(x-.30+j*.069,.33,.90+j*.035),.018,wood)
        basket(0,-.62,.03,.23,.3)

def transport(form):
    if form=='canopy':
        for side in (-1,1):
            for k in range(5):
                x=side*.36+(k-2)*.077
                pathbeam([(x,-1.51,.56),(x,-1.24,.23),(x,-.74,.12),(x,.82,.12),(x,1.29,.27),(x,1.53,.58)],
                         .085,.11,['b79452','cfb36f','c7a869'][k%3])
        for y in (-1.24,-.76,0,.76,1.24):
            z=.27 if abs(y)>1 else .17
            for side in (-1,1):box(side*.36,y,z,.42,.065,.16,'927040')
        plank(0,0,.24,1.15,1.95,8)
        def arch(j,k):
            a=k*pi/10
            return (.54*cos(a),-.44+j*.25,.33+.77*sin(a))
        for j in range(4):
            for k in range(10):
                face([arch(j,k),arch(j,k+1),arch(j+1,k+1),arch(j+1,k)],'c5a760' if j%2 else 'dbc68a')
        for j in (0,2,4):
            for k in range(10):rod(arch(j,k),arch(j,k+1),.043,'846538')
        basket(0,-.75,.29,.22,.26)
    elif form=='logs':
        # Chamfered bark-covered trunks, end grain and bound cross-bearers.
        for j in range(6):
            x=(j-2.5)*.207
            radii=[.114,.12,.113,.12,.112,.111]
            r=radii[j];a=-1.37+j%3*.075;b=1.39-(j%2)*.13
            def end(y,rad):
                return [(x+rad*cos(k*pi/4),y,.13+rad*sin(k*pi/4)) for k in range(8)]
            p,q=end(a,r),end(b,r*.91)
            for k in range(8):
                face([p[k],q[k],q[(k+1)%8],p[(k+1)%8]],['7f6147','947153','a48664'][(j+k)%3])
            face(p,'c39b70');face(q[::-1],'bd956c')
            for y in (-.78,.71):
                loop=[(x+(r+.017)*cos(k*pi/4),y,.14+(r+.017)*sin(k*pi/4)) for k in range(9)]
                pathbeam(loop,.035,.035,reed)
        for y in (-.78,.71):timber((-.65,y,.29),(.65,y,.29),.082,.09,[.14,.85])
        # The steering sweep rests on a fork at the stern when the raft is moored.
        rod((.36,.79,.24),(.36,.79,.68),.073)
        for side in (-1,1):rod((.36,.79,.54),(.36+side*.12,.79,.76),.048)
        rod((.20,-.56,.46),(.49,1.49,.81),.048,wood2)
        box(.2,-.54,.46,.16,.44,.055,wood2)
    elif form in ('sledge','travois','yoke'):
        if form=='sledge':
            for x in [-.39,.39]:pathbeam([(x,-1.13,.29),(x,-.84,.07),(x,1.08,.07)],.13,.13,wood)
            plank(0,.12,.22,.90,1.39,6);basket(0,.28,.27,.29,.31)
        elif form=='travois':
            for s in [-1,1]:rod((s*.70,.97,.10),(-s*.10,-1.32,.69),.079)
            for k in range(5):rod((-.38-k*.04,.11+k*.17,.32-k*.034),(.38+k*.04,.11+k*.17,.32-k*.034),.059,reed)
            mat(0,.41,.34,.78,.49)
        else:
            pathbeam([(-1.14,0,.80),(-.36,0,1.12),(.36,0,1.12),(1.14,0,.80)],.076,.087,wood)
            for s in [-1,1]:
                basket(s*.94,0,.02,.258,.33)
                for dx in [-.19,.19]:rod((s*.94+dx,0,.33),(s*1.07,0,.82),.024,reed)
    elif form=='round':
        loft([ring(0,0,z,r,20,.84) for z,r in [(0,.46),(.15,.67),(.40,.79),(.42,.73),(.13,.56)]],'997858',.055,False,False)
        plank(0,0,.14,.86,.62,7);box(0,.04,.34,1.34,.19,.08,wood2);basket(.27,-.23,.14,.16,.18)
        # A net drapes from the thwart over one gunwale. Each knotted diagonal
        # follows the sag, so the net reads as a mesh and the hull stays open.
        def knot(i,j):
            return (-.48+i*.104,.10+j*.105,.37+.08*sin(j*pi/4)-.066*(j/4)**2)
        for j in range(4):
            for i in range(9):
                rod(knot(i,j),knot(i+1,j+1),.017,'d0b680')
                rod(knot(i+1,j),knot(i,j+1),.017,'d0b680')
    else:
        levels=[(-1.54,0,.45),(-1.08,.32,.15),(-.42,.45,.06),(.52,.42,.06),(1.15,.28,.16),(1.50,0,.51)]
        for (y,w,h),(y2,v,z) in zip(levels,levels[1:]):
            for s in [-1,1]:
                face([(0,y,h),(s*w,y,h+.36),(s*v,y2,z+.36),(0,y2,z)],'a67a54')
                rod((s*w,y,h+.36),(s*v,y2,z+.36),.044,'77563c')
        for y in [-.49,.49]:box(0,y,.35,.72,.15,.065,wood)

def access(form):
    if form in ('jetty','pontoon','ramp','bund','corduroy'):
        for i in range(13):
            y=(i-6)*.19;z=.18+(.052*i if form=='ramp' else 0)
            if form in ('bund','pontoon'):rod((-.64,y,z),(.64,y,z),.19,reed)
            else:box(0,y,z,1.36,.18,.11,wood2 if i%3 else wood)
        for x in [-.64,.64]:
            for y in [-.94,.99]:
                if form in ('jetty','pontoon'):timber((x,y,-.17),(x,y,.62),.13,.12,[.72])
        if form=='pontoon':
            for x in [-.41,.41]:rod((x,-1.34,.09),(x,1.34,.09),.22,reed)
    elif form in ('steps','slope'):
        for i in range(6):
            x=.1*sin(i*.86);y=(i-2.5)*.36
            stone(x,y,0,.59,.28,.11+i*(.065 if form=='slope' else .094),'9b917d',8)
    elif form=='piles':
        for x,y,h in [(-.41,.11,.89),(-.17,0,.68),(.35,-.1,.74)]:
            timber((x,y,-.24),(x+.07,y,h),.20,.18,[.76,.86])
    else:
        for x in [-.67,.67]:timber((x,0,0),(x,.01,1.80),.15,.16,[.72,.85])
        pathbeam([(-.74,0,1.54),(0,0,1.83),(.74,0,1.54)],.11,.12,wood)
        for x in [-.37,0,.37]:bulb(x,0,1.48,.053,.13,cream)

def generate():
    functions=dict(garden=garden,animal=animal,scenery=nature,furniture=furniture,civic=civic,trade=stall,industry=facility,transport=transport,access=access)
    out=[];folder=ROOT/'models';folder.mkdir(exist_ok=True)
    for index,(key,name,group,form,site) in enumerate(ALL):
        bpy.ops.wm.read_factory_settings(use_empty=True);art.parts.clear();section(key);random.seed(key)
        if group=='resident':person(form,index)
        else:functions[group](form)
        objects=art.prep_mesh()
        for ob in objects:
            if group=='resident':
                attr=ob.data.attributes.new('_REGION','FLOAT','POINT')
                region=['torso','left arm','right arm','left leg','right leg','head'].index(ob.name.split(' • ')[1])
                attr.data.foreach_set('value',[region]*len(ob.data.vertices))
            ob.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        if group!='animal' and len(objects)>1:bpy.ops.object.join()
        elif group=='animal':
            for ob in objects:ob.name='animal-'+ob.name
        bpy.ops.export_scene.gltf(filepath=str(folder/(key+'.glb')),export_format='GLB',use_selection=True,export_attributes=True,export_texcoords=False)
        out.append(dict(id=key,name=name,group=group,site=site,model=key+'.glb',collection='new',bounds=glb_bounds(folder/(key+'.glb'))))
    (ROOT/'catalogs/ancient-trades.json').write_text('[\n'+',\n'.join(json.dumps(a,ensure_ascii=False,separators=(',',':')) for a in out)+'\n]\n')

def river_loads():
    bpy.ops.wm.read_factory_settings(use_empty=True);art.parts.clear();random.seed('river-freight')
    section('timber')
    for x,z in [(-.11,.09),(.11,.09),(0,.24)]:
        timber((x,-.37,z),(x,.39,z),.17,.16,[.18,.78])
    section('catch')
    basket(0,0,0,.22,.20)
    for j in range(3):
        x=(j-1)*.098
        ellipse(x,-.02,.22,.054,.18,.045,'aaa995')
        face([(x,.11,.235),(x-.046,.205,.25),(x+.049,.205,.25)],'7d8b85')
    section('jar')
    pot(0,0,0,.21,.37,'b47d58');mat(0,0,.37,.28,.25)
    section('bundle')
    for j in range(5):
        rod(((j-2)*.087,-.28,.12),((j-2)*.087,.29,.14),.105,'b89c5d')
    for y in [-.18,.18]:box(0,y,.15,.43,.039,.13,'90714f')
    objects=art.prep_mesh()
    for obj in objects:obj.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.export_scene.gltf(filepath=str(ROOT/'models/river-freight.glb'),export_format='GLB',use_selection=True,export_texcoords=False)

if __name__=='__main__':
    generate()
    river_loads()
