"""Shared timber, masonry, cloth and trade fittings in local Z-up coordinates."""
import math
import sys
from pathlib import Path
from contextlib import contextmanager
from math import pi, sin, cos
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from models import box, beam, tube, face, loft, ring, pot, barrel, crown, tree, arch, round_stack, tint, parts, section
import build as meshlib

WOOD='95683f'; DARK='684b3a'; LINEN='efe1b9'; BRASS='cda657'; SEA='417b79'; IRON='485757'; RED='a7513c'; STONE='c9b698'; BLUE='425e85'
@contextmanager
def place(x=0,y=0,z=0,angle=0,scale=1):
    key=meshlib.group
    verts=parts.setdefault(key,([],[],[]))[0]
    start=len(verts)
    yield
    a=math.radians(angle)
    for i in range(start,len(verts)):
        u,v,h=verts[i]
        verts[i]=(x+scale*(u*cos(a)-v*sin(a)),y+scale*(u*sin(a)+v*cos(a)),z+scale*h)

# Preserve articulated parts through the scene's welded, Draco-compressed vertex streams.
pose_tags={}
@contextmanager
def joint(code):
    key=meshlib.group
    verts=parts.setdefault(key,([],[],[]))[0]
    first=len(verts)
    yield
    tags=pose_tags.setdefault(key,{})
    for point in verts[first:]:
        tags[tuple(round(float(value),5) for value in point)]=code

def rail(a,b,r=.035,col=WOOD):tube(a,b,r,col,6)
def post(x,y,h,w=.09,c=WOOD):box(x,y,h/2,w,w,h,c)
def tabletop(w=1.25,d=.68,h=.68):
    for i in [-1,1]:
        for j in [-1,1]:post(i*(w/2-.09),j*(d/2-.07),h)
    for k in range(4):box(0,(k-1.5)*d/4,h,w,d/4-.01,.075,WOOD)

def wheel(x,y,z,r,axis='y',col=WOOD):
    def pos(a,rr):return (x+rr*cos(a),y,z+rr*sin(a)) if axis=='y' else (x+rr*cos(a),y+rr*sin(a),z)
    for i in range(16):
        a=i*pi/8
        rail(pos(a,r),pos(a+pi/8,r),r*.09,col)
        if i%2==0:rail((x,y,z),pos(a,r),r*.045,col)

def hoop(x,y,z,r,col):
    for i in range(18):
        a=i*pi/9
        rail((x+r*cos(a),y+r*sin(a),z),(x+r*cos(a+pi/9),y+r*sin(a+pi/9),z),.025,col)

def rack(w=1.6,h=1.45):
    for x in [-w/2,w/2]:post(x,0,h,.105);box(x,0,.07,.3,.55,.14,DARK)
    rail((-w/2-.08,0,h),(w/2+.08,0,h),.065)
def flag(x,y,z,size,c):
    face([(x,y,z),(x+size*.57,y+.09,z-.05),(x+size,y-.04,z+.015),(x+size*.87,y-.04,z-size*.23),(x+size,y-.04,z-size*.49),(x+size*.52,y+.10,z-size*.54),(x,y,z-size*.48)],c)

def fitting(kind):
    if kind in ('barrels','casks','cups','pots','jars','pottery','glass','ink','lamps','bowls','porcelain'):
        for j,(x,y,s) in enumerate([(-.32,-.15,1),(.24,-.19,.86),(-.02,.26,1.1)]):
            if kind in ('barrels','casks'):barrel(x,y,0,.28*s)
            elif kind in ('bowls','porcelain'):
                for k in range(3):pot(x,y,k*.066,.27*s,.16,'dedfc8',[(0,.55),(.2,.6),(1,1)])
                hoop(x,y,.284,.24*s,BLUE)
            elif kind=='lamps':
                round_stack(x,y,0,[(0,.19),(.08,.16),(.29,.12),(.37,.19),(.46,.03)],BRASS,6)
            else:
                c={'glass':'80afa1','ink':'36494a','cups':'b77c52','jars':'b87143'}.get(kind,'c68a64')
                pot(x,y,0,.21*s,(.24 if kind=='cups' else .59)*s,c)
                if kind in ('jars','cups'):
                    rail((x+.13,y,.16),(x+.27,y,.25),.035,c);rail((x+.27,y,.25),(x+.13,y,.36),.035,c)
    elif kind in ('bales','sacks','spice','fibre','roots','coins','bread','blocks','stones','measure'):
        palette={'roots':'a64d36','coins':BRASS,'bread':'c99b57','spice':'665345','fibre':'d9bf82','blocks':WOOD,'stones':'b1a593','measure':STONE}
        for i in range(5 if kind!='measure' else 1):
            x=(i%2-.5)*.46 if i<4 else 0;y=(i//2%2-.5)*.35 if i<4 else 0;z=.32 if i==4 else 0
            if kind in ('bales','blocks','stones'):
                box(x,y,z+.17,.48,.36,.31,palette.get(kind,'c0aa86'),.05)
                if kind=='bales':box(x,y,z+.18,.045,.38,.34,LINEN)
            elif kind in ('spice','sacks','roots','measure'):
                pot(x,y,z,.27,.45,palette.get(kind,'b59c70'),[(0,.72),(.4,1),(.85,.89),(1,.83)])
                crown(x,y,z+.42,.2,.19,.07,palette.get(kind,'c3aa75'))
            elif kind=='coins':round_stack(x,y,z,[(0,.13),(.07+i*.03,.13)],BRASS,12)
            else:crown(x,y,z+.15,.28,.14,.14,palette[kind])
    elif kind in ('timber','planks','oars','cinnamon','indigo','cloth','scroll','sheets','letters','book','tickets','trunks','pallet','beds'):
        for i in range(5):
            y=(i%3-1)*.19;z=.09+(i//3)*.17
            if kind in ('cinnamon','scroll','timber','oars','cloth','indigo'):
                col={'indigo':BLUE,'cloth':RED,'scroll':LINEN,'cinnamon':'a36039'}.get(kind,WOOD)
                rail((-.74,y,z),(.74,y,z),.092,col)
                if kind=='oars':box(.64,y,z,.47,.17,.11,WOOD,.08)
                for x in [-.38,.38]:rail((x,y,z),(x+.035,y,z),.099,LINEN)
            elif kind=='trunks':
                box((i%2-.5)*.49,y,z+.13,.5,.28,.27,DARK,.045);box((i%2-.5)*.49,y,z+.25,.51,.29,.05,BRASS)
            else:box(.04*sin(i),y,z,1.24 if kind in ('beds','planks','pallet') else .54,.18 if kind=='planks' else .40,.08,WOOD if kind in ('planks','beds','pallet') else LINEN)
    elif kind in ('coil','reel','winch'):
        if kind!='coil':
            for x in [-.57,.57]:post(x,0,.66,.14)
            rail((-.63,0,.48),(.63,0,.48),.22,DARK)
            wheel(.57,0,.56,.46,'y')
        for k in range(5):hoop(0,0,.035+.046*k,.37-k*.014,'ba9a63')
    elif kind in ('frame','cradle','ladder','ramp','vice','press','bench','wash','chart'):
        if kind in ('ladder','ramp','cradle','frame'):
            for s in [-1,1]:
                rail((s*.53,-.6,.08),(s*(.73 if kind=='frame' else .53),.6,1.25),.065)
            for k in range(7):
                y=-.6+.2*k;z=.08+1.17*k/6
                box(0,y,z,1.10,.18 if kind=='ramp' else .08,.07,WOOD)
        else:
            h=.42 if kind=='bench' else .70
            tabletop(1.5,.65,h)
            if kind=='chart':
                box(0,0,h+.055,1.19,.52,.025,LINEN)
                for k in range(6):rail((-.44+k*.12,-.16+.03*sin(k),h+.08),(-.32+k*.12,.01+.03*cos(k),h+.08),.013,BLUE)
            if kind in ('press','vice'):
                box(0,.13,1.05,.74,.22,.15,IRON);post(.3,.14,1.34,.12);wheel(.3,.13,1.3,.28,'z',IRON)
            if kind=='wash':pot(0,0,h+.04,.32,.18,STONE)
    elif kind in ('canvas','linen','hides','awning','loom','dye'):
        if kind=='dye':
            pot(0,0,0,.55,.63,WOOD,[(0,.85),(1,1)])
            round_stack(0,0,.58,[(0,.46),(.025,.46)],RED,18);rail((.04,0,.48),(.44,.16,1.16),.049)
        else:
            rack()
            for i in range(4):
                x=(i-1.5)*.37;d=.81 if kind=='awning' else .13
                face([(x-.19,0,1.44),(x+.18,0,1.44),(x+.16,-d,.54+.19*(i%2)),(x-.18,-d,.49+.19*(i%2))],(['a95340',LINEN,SEA,LINEN] if kind in ('linen','awning') else [LINEN]*4 if kind!='hides' else ['b77b50']*4)[i])
            if kind=='loom':
                for i in range(16):rail((-.68+i*.09,0,.20),(-.68+i*.09,0,1.46),.012,LINEN)
    elif kind in ('dial','globe','clock','vane','scales','flags','pennant','bell','light','lantern','cross','sign','board','gauge','marker','crest','cabinet'):
        h=2 if kind in ('flags','gauge','sign') else 1.25
        box(0,0,.11,.52,.48,.22,STONE,.05);post(0,0,h,.13,DARK)
        if kind in ('dial','globe','clock'):
            wheel(0,0,h,.41,'z' if kind=='dial' else 'y',BRASS)
            if kind=='globe':
                crown(0,0,h,.31,.31,.31,'6e9c91');hoop(0,0,h,.37,BRASS)
            rail((0,0,h),(.22,-.07,h+.3),.038,BRASS)
        elif kind=='scales':
            rail((-.62,0,h),(.62,0,h),.043,BRASS)
            for x in [-.53,.53]:
                for s in [-1,1]:rail((x,0,h),(x+s*.20,0,h-.45),.014,IRON)
                pot(x,0,h-.56,.23,.13,BRASS,[(0,.4),(1,1)])
        elif kind in ('flags','pennant','vane'):flag(0,0,h,.72,SEA if kind=='vane' else RED)
        elif kind in ('bell','light','lantern'):
            rail((0,0,h),(.54,0,h),.06)
            round_stack(.42,0,h-.49,[(0,.22),(.09,.18),(.36,.09),(.47,.055)],BRASS if kind=='bell' else 'd39d56',8)
        elif kind=='cross':box(0,0,h-.25,.73,.092,.11,LINEN)
        elif kind in ('gauge','marker'):
            for k in range(8):box(0,-.074,.25+k*.19,.12,.02,.035,LINEN)
        else:
            box(0,-.06,h-.16,1.09,.13,.48,SEA if kind=='sign' else WOOD,.04)
            for k in range(3):box(0,-.14,h-.04-k*.11,.7-k*.09,.025,.025,LINEN)
    elif kind in ('well','fountain','forge','brazier'):
        round_stack(0,0,0,[(0,.64),(.12,.68),(.57,.50),(.64,.56)],STONE if kind!='brazier' else IRON,12)
        round_stack(0,0,.64,[(0,.44),(.02,.44)],SEA if kind in ('well','fountain') else 'dc8036',12)
        if kind=='well':rack(1.16,1.68);rail((0,0,1.66),(0,0,.68),.025)
        if kind=='fountain':round_stack(0,0,.65,[(0,.23),(.46,.13),(.52,.38),(.62,.36)],STONE,12)
    elif kind=='cart':
        box(0,0,.53,1.24,.74,.18,WOOD)
        for s in [-1,1]:
            with joint(8):wheel(0,s*.4,.39,.37)
            rail((.48,s*.26,.52),(1.20,s*.23,.65),.055)
            box(0,s*.32,.72,1.29,.07,.28,WOOD)
    elif kind=='divider':
        for s in [-1,1]:rail((0,0,.05),(s*.39,.67,.05),.048,BRASS)
        hoop(0,0,.06,.095,BRASS)
    else:raise ValueError(kind)
