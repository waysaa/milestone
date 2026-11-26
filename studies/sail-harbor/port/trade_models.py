"""Landward harbor trades. Author at workshop scale in Blender's Z-up metres."""
from craft import *
from town import roof
from streets import navigation_lantern

def frame(w,d,h,tile):
    for x in (-w/2,0,w/2):
        for y in (-d/2,d/2):
            post(x,y,h,.16,DARK)
            rail((x,y,h-.55),(x+(.51 if x<=0 else -.51),y,h),.062)
    roof(w+.6,d+.65,h,.85,tile)

def horizontal(x,y,z,length,r,color):
    tube((x-length/2,y,z),(x+length/2,y,z),r,color,12)

def stocks():
    for x in (-1.8,-.6,.6,1.8):
        box(x,0,.14,.23,3,.28,DARK)
        last=None
        for i in range(11):
            t=(i-5)/5
            p=(x,1.03*t,.36+1.43*t*t)
            if last:rail(last,p,.105,'a0744e')
            last=p
    horizontal(0,0,.37,4.75,.13,WOOD)
def spar():
    for x in (-1.8,1.8):
        for y in (-.63,.63):rail((x,y,0),(x,-y,1.23),.105,DARK)
    for i in range(3):horizontal(0,(i-1)*.39,1.06,5.5-abs(i-1)*.65,.17,'bb9368')
def saw():
    frame(4.0,2.4,2.75,'9c7257')
    for x in (-1.35,1.35):box(x,0,.5,.30,1.7,1,WOOD)
    horizontal(0,0,1.13,3.85,.34,'b79866')
    beam((.55,-.8,1.12),(-.55,.8,2.12),.11,.14,IRON)
def scale():
    for x in (-1.45,1.45):post(x,0,3,.22,DARK)
    rail((-1.7,0,3.03),(1.7,0,3.03),.13,WOOD)
    rail((0,0,3.0),(0,0,2.53),.05,IRON)
    rail((-1.1,0,2.44),(1.1,0,2.63),.063,BRASS)
    for x in (-1.07,1.07):
        for y in (-.42,.42):rail((x,0,2.49),(x,y,1.31),.027,IRON)
        box(x,0,1.28,1,.94,.12,'aa8a51',.07)
def cooper():
    frame(3.8,2.5,2.45,'6f817d')
    for i,x in enumerate((-1.16,-.22,.86)):barrel(x,.2,0,.38+i*.065)
    for i in range(4):hoop(-1,-.68,.15+i*.08,.45,IRON)
def press():
    for x in (-1.15,1.15):post(x,0,2.65,.30,DARK)
    box(0,0,2.50,2.8,.4,.42,WOOD)
    box(0,0,.58,2.55,1.7,.48,'ad8457')
    round_stack(0,0,.75,[(0,.26),(.26,.21),(1.83,.21)],IRON,10)
    for k in range(8):hoop(0,0,1.14+k*.14,.239,BRASS)
    horizontal(0,0,1.45,2.85,.064,WOOD)
def instrument():
    with place(0,0,0,0,.70):navigation_lantern()
def charts():
    frame(4.1,2.65,2.62,'638681')
    tabletop(2.8,1.6,.93)
    box(0,0,1.01,1.45,.88,.045,LINEN)
    for x in (-.82,.82):tube((x,-.48,1.1),(x,.48,1.1),.10,'cfbd93',10)
    rail((-.51,-.25,1.07),(.54,.27,1.07),.032,BRASS)
def signal():
    for y in (-.55,.55):
        rail((-1.35,y,0),(0,y,2.6),.13,DARK);rail((1.35,y,0),(0,y,2.6),.13,DARK)
    post(0,0,5.8,.19,DARK)
    rail((-1.6,0,4.9),(1.6,0,4.9),.08,WOOD)
    for i in range(4):flag(-1.28+i*.76,0,4.85,.66,[RED,LINEN,SEA,'ceaa59'][i])
def cistern():
    round_stack(0,0,0,[(0,1.52),(.24,1.54),(.3,1.40),(1.58,1.40),(1.64,1.5)],'ac9a80',16)
    for i in range(3):hoop(0,0,.34+i*.53,1.41,'807564')
    round_stack(0,0,1.64,[(0,1.49),(.40,.22)],'77877c',16)
    tube((0,-1.35,.79),(0,-1.87,.79),.078,BRASS)
def oven():
    box(0,0,.22,3.5,2.6,.44,STONE,.14)
    round_stack(0,0,.44,[(0,1.32),(.75,1.32),(1.23,1.05),(1.68,.48)],'ad7858',12)
    box(0,-1.25,.89,1.05,.18,.84,'4b4440',.15)
    round_stack(.69,.48,1.14,[(0,.34),(1.32,.28),(1.43,.37)],'946e54',8)
def provisioning():
    frame(4.05,2.46,2.62,'b37a58')
    for x in (-1.2,.15,1.32):
        with place(x,0,.05,0,.96):fitting('sacks' if x<0 else 'jars')
def ropewalk():
    for x in (-2.4,0,2.4):
        for y in (-.62,.62):post(x,y,1.63,.17)
        rail((x,-.7,1.52),(x,.7,1.52),.1,DARK)
    for y in (-.52,-.14,.24,.53):rail((-2.4,y,1.41),(2.4,y,1.41),.042,'c4a06b')
    wheel(-2.4,.0,1.34,.65,'x',WOOD)
def tenter():
    for x in (-1.92,0,1.92):post(x,0,2.96,.14,DARK)
    rail((-2,0,2.85),(2,0,2.85),.09,WOOD)
    for i in range(8):
        x=-1.83+.46*i
        for y,z,yy,zz in [(0,2.8,-.24,1.68),(-.24,1.68,-.12,.52)]:
            face([(x,y,z),(x+.45,y,z),(x+.45,yy,zz),(x,yy,zz)],tint(LINEN,.91+.07*(i%2)))
def vats():
    for x in (-.92,.92):
        round_stack(x,0,0,[(0,.68),(.17,.80),(1.04,.84),(1.13,.89)],'956f4f',14)
        for z in (.24,.94):hoop(x,0,z,.83,IRON)
        round_stack(x,0,1.14,[(0,.76),(.019,.76)],SEA if x>0 else RED,16)
        rail((x-.48,0,1.02),(x+.65,.19,1.93),.056,WOOD)
def chainstore():
    frame(3.9,2.55,2.5,'777b70')
    for i in range(7):
        x=-1.25+i*.39
        with place(x,-.45,.13,0,.75):hoop(0,0,0,.30,IRON)
    with place(.35,.53,.09,0,1.38):fitting('coil')
def oilstore():
    for x in (-1,0,1):barrel(x,.05,.04,.45)
    for x in (-1.36,1.36):post(x,.3,2.5,.15)
    roof(3.29,2.01,2.42,.55,'6c807e')
def beacon():
    round_stack(0,0,0,[(0,1.21),(.32,1.18),(.44,.91),(2.79,.65),(2.94,.89)],'c1ad87',10)
    round_stack(0,0,2.95,[(0,.61),(.76,.60)],'d6ac60',10)
    for i in range(8):
        a=i*pi/4;rail((.64*cos(a),.64*sin(a),2.93),(.64*cos(a),.64*sin(a),3.83),.051,DARK)
    round_stack(0,0,3.77,[(0,.82),(.51,.12)],SEA,10)

def trade_models():
    for make in (stocks,spar,saw,scale,cooper,press,instrument,charts,signal,cistern,oven,provisioning,ropewalk,tenter,vats,chainstore,oilstore,beacon):
        section('Trade_'+make.__name__);make()
