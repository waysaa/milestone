"""The north-bank abbey church and the public lime garden's rose walk."""
from furnishings import *
from street_architecture import cap, COPPER
from herbarium import leaf, flower

def lancet(w,x,y,z,width,height):
    # Two pointed lights share a hood mould and a mullion. A coloured centre
    # diamond reads as glass even when the leadwork falls below a pixel.
    half=width/2;spring=z+height-width*.72
    rim=[(x-half,z),(x-half,spring),(x-half*.72,spring+width*.35),
         (x,z+height),(x+half*.72,spring+width*.35),(x+half,spring),(x+half,z)]
    vs=[(u,y,v) for u,v in rim]
    w.mesh(vs,[(0,6,5,4,3,2,1)],'435867')
    bend(w,[(u,y-.055,v) for u,v in rim],width*.072,STONE[2],8)
    rod(w,(x,y-.077,z+.045),(x,y-.077,spring+.16),width*.038,'c1ae8c',n=7)
    for t in (.28,.54):
        hh=z+height*t
        rod(w,(x-half*.92,y-.082,hh),(x+half*.92,y-.082,hh),.026,'798181',n=5)
    for s in (-1,1):
        xx=x+s*half*.48;h=z+height*.61
        w.mesh([(xx,y-.034,h+.21),(xx+.11,y-.034,h),(xx,y-.034,h-.21),(xx-.11,y-.034,h)],[(0,3,2,1)],'9a6359')

def pinnacle(w,x,y,z,r,height,finish):
    loft(w,[(x,y,z,r,r),(x,y,z+.25,r*1.07,r*1.07),(x,y,z+.51,r*.85,r*.85),
            (x,y,z+height*.86,r*.17,r*.17),(x,y,z+height,.035,.035)],finish,8,smooth=False)
    oval(w,(x,y,z+height+.03),(.105,.105,.16),GOLD,10)

def abbey_church(w,root):
    # A three-aisled church with a crossing flèche and asymmetrical western towers.
    box(w,0,0,.0,10.9,17.25,1.64,STONE[0],.24)
    box(w,0,0,4.64,5.32,16.54,8.05,'c5ad87')
    roof(w,0,0,8.62,5.94,16.99,3.13,SLATE)
    box(w,0,2.36,3.17,12.84,3.56,5.40,STONE[1])
    roof(w,0,2.36,5.88,4.03,13.18,2.27,SLATE,False)
    for side in (-1,1):
        x=side*3.85;box(w,x,.15,2.57,2.56,15.10,3.91,'d4bea0')
        # One pitched aisle roof slopes down from the clerestory.
        for j in range(29):
            y=-7.64+j*.55
            vs=[(side*2.61,y,6.26),(side*5.37,y,4.56),(side*5.37,y+.535,4.56),(side*2.61,y+.535,6.26)]
            w.mesh(vs,[(0,1,2,3)],SLATE[j%4])
        for y in (-5.3,-2.4,.4,4.7,7):
            with placed(w,side*2.68,y,0,angle=side*math.pi/2):
                lancet(w,0,-.055,6.53,1.20,1.81)
            with placed(w,side*5.17,y,0,angle=side*math.pi/2):
                lancet(w,0,-.05,1.55,1.23,2.59)
            yy=y-.90
            box(w,side*5.39,yy,2.54,.68,.68,4.22,STONE[1])
            pinnacle(w,side*5.39,yy,4.64,.47,1.72,STONE[2])
            bend(w,[(side*5.35,yy,4.67),(side*4.70,yy,5.64),(side*3.72,yy,6.40),(side*2.67,yy,6.77)],.20,STONE[2],7)
    for side,high in [(-1,13.25),(1,11.2)]:
        x=side*3.57;y=-7.1
        box(w,x,y,high*.50+.34,2.45,2.55,high,STONE[1],.10)
        for h in (4.52,8.4,high-.14):box(w,x,y,h,2.69,2.76,.22,STONE[2],.10)
        for k in range(4):
            with placed(w,x,y,angle=k*math.pi/2):
                for u in (-.49,.49):lancet(w,u,-1.31,high-2.66,.65,1.95)
        cap(w,x,y,high+.18,1.73,[(1,0),(.95,.31),(.49,2.11),(.12,3.19)],SLATE,8)
        pinnacle(w,x,y,high+3.34,.31,1.23,COPPER)
    # A recessed plank portal under three carved mouldings. Narrow aisles
    # articulate the front towers below their open bell stages.
    for side in (-1,1):
        x=side*3.57
        for j in range(3):
            lancet(w,x,-8.41,1.40+2.43*j,.78 if j==0 else .61,1.89)
        for dx in (-.99,.99):
            for z,sz,h in [(1.47,.47,2.63),(3.70,.36,1.92),(5.2,.27,1.18)]:
                box(w,x+dx,-8.47,z,sz,.44,h,STONE[2],.04)
        masonry(w,x,-8.41,.78,2.42,6.65,14)
    for j in range(3):
        wide=1.64-.18*j
        pts=[(-wide,-8.50-.078*j,.84),(-wide,-8.50-.078*j,2.36),
             (-wide*.82,-8.50-.078*j,2.91),(-wide*.48,-8.50-.078*j,3.48),
             (0,-8.50-.078*j,3.95+.07*(2-j)),(wide*.48,-8.50-.078*j,3.48),
             (wide*.82,-8.50-.078*j,2.91),(wide,-8.50-.078*j,2.36),(wide,-8.50-.078*j,.84)]
        bend(w,pts,.13,STONE[2-j],8)
    for j in range(13):
        x=(j-6)*.167;top=2.52+.87*(1-abs(x)/1.10)
        box(w,x,-8.41,(top+.8)/2,.161,.14,top-.8,'78583e',.011)
    for side in (-1,1):
        for z in (1.28,2.10):box(w,side*.58,-8.51,z,.85,.065,.078,IRON)
    for side in (-1,1):
        with placed(w,side*1.91,-8.34,.77):
            rod(w,(0,0,0),(0,0,2.78),.117,STONE[2],n=10)
            pinnacle(w,0,0,2.76,.31,1.44,STONE[1])
    for u in (-2.1,-1.4,-.7,0,.7,1.4,2.1):
        with placed(w,u,-8.33):lancet(w,0,-.065,8.24,.41,.72)

    cy=-8.35;cz=6.29
    rod(w,(0,cy+.03,cz),(0,cy-.04,cz),1.28,'566a77',n=40)
    ring_y(w,0,cy-.09,cz,1.40,1.21,.14,STONE[2],40)
    for k in range(8):
        a=k*TAU/8;xx=.68*math.cos(a);zz=cz+.68*math.sin(a)
        ring_y(w,xx,cy-.18,zz,.42,.34,.07,STONE[0],16)
    cap(w,0,2.34,10.5,1.24,[(1,0),(.87,.53),(.69,1.82),(.55,2.02),(.25,4.46),(.045,6.04)],COPPER,8)
    rod(w,(0,2.34,16.40),(0,2.34,17.72),.058,GOLD)
    rod(w,(-.33,2.34,17.32),(.33,2.34,17.32),.051,GOLD)
    for k in range(5):
        box(w,0,-8.76-k*.32,.67-k*.12,3.55+k*.15,.33,.24,STONE[2],.035)
    w.build('Lancets, rose, buttresses and crossing spire',resolve_overlaps=True).parent=root

def rose_walk(w,root):
    # Six oak ribs frame a public walk. The stone sills enclose the planted edges
    # while the axial aisle remains open for a person the whole way through.
    for side in (-1,1):
        x=side*1.57
        box(w,x,0,.23,.68,7.85,.42,STONE[1],.08)
        box(w,x,0,.43,.51,7.61,.10,'817255')
    for i in range(6):
        y=(i-2.5)*1.48
        archpts=[(-1.55,y,.41),(-1.55,y,2.12),(-1.31,y,2.61),(-.70,y,2.96),(0,y,3.10),(.7,y,2.96),(1.31,y,2.61),(1.55,y,2.12),(1.55,y,.41)]
        bend(w,archpts,.084,OAK[1],8)
        for side in (-1,1):
            for k in range(19):
                t=k/18;a=k*2.4+i
                xx=side*(1.55-max(0,t-.62)*2.43)+.14*math.cos(a)
                zz=.48+2.49*t
                leaf(w,xx,y+.21*math.sin(a),zz,a,.30,.13,.16,'617d50')
                if k%3==1:
                    for j in range(3):
                        flower(w,xx+.11*math.cos(j*2.1),y+.15*math.sin(j*2.1),zz+.07,.11,['b75365','d98b84','b95e77'][i%3])
    for u,h in [(-1.54,2.16),(-.83,2.89),(0,3.08),(.83,2.89),(1.54,2.16)]:
        rod(w,(u,-3.95,h),(u,3.95,h),.065,OAK[2])
    w.build('Rose walk, stone beds and trellis').parent=root
