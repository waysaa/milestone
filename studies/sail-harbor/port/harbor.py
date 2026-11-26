from math import radians, hypot
import random
from designs import WARDS
from craft import *
from town import tower,portal,roof
from streets import avenue

def at(w,u,v):
    _,_,x,y,degrees=WARDS[w];a=radians(degrees)
    return (x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a))
GROUND=1.4
def grove(x,y,z,h,thin):
    if thin:
        for level,r in [(0.41,.17),(.65,.16),(.83,.099)]:
            crown(x,y,z+h*level,h*r,h*r,h*.25,'537456')
    else:
        for k in range(6):
            a=k*2.4
            xx=x+h*.165*cos(a);yy=y+h*.165*sin(a)
            crown(xx,yy,z+h*(.68+.15*sin(k*1.07)),h*.20,h*.20,h*.22,['7e974e','819752','728e4b'][k%3])
    rail((x,y,z),(x+.03,y,z+.69*h),h*.042,'76684b')
TERRACES=[.68,1.27,2.37,1.11,1.62,2.12]
def terrace(w,v):
    return TERRACES[w] if 12.24<=v<=32.1 else 0
def landscape():
    section('Shore')
    front=[];rear=[]
    rng=random.Random(1723)
    for w in range(6):
        section('quay_%d'%w)
        x,y=at(w,0,0)
        with place(x,y,0,WARDS[w][4]):
            level=TERRACES[w]
            # The terrace is a retaining wall with one top and an open underside.
            # No buried face shares the height of the ward's ground receiver.
            outline=[]
            for cx,cy,start,r in [(15.95,13.84,-90,1.6),(14.55,29.1,0,3),
                                  (-14.55,29.1,90,3),(-15.95,13.84,180,1.6)]:
                for step in range(9):
                    a=radians(start+90*step/8)
                    outline.append((cx+r*cos(a),cy+r*sin(a)))
            for a,b in zip(outline,outline[1:]+outline[:1]):
                face([(*a,GROUND-.05),(*b,GROUND-.05),(*b,GROUND+level+.06),(*a,GROUND+level+.06)],'b4a083')
            face([(*a,GROUND+level+.06) for a in outline],'d4c5a4')
            for i in range(32):
                box(-17+i*1.09,12.25,GROUND+level-.06,1.06,.24,.20,STONE)
            for u in [-15.6,0,15.6]:
                for k in range(8):
                    height=level*(k+1)/8
                    y0=9.655+k*.33;y1=y0+.33;top=GROUND+height
                    # One tread, one riser and two exposed cheeks; adjacent steps
                    # share an edge instead of overlapping the same vertical face.
                    l,r=u-.725,u+.725;bottom=GROUND-.025
                    face([(l,y0,top),(r,y0,top),(r,y1,top),(l,y1,top)],'d5c3a4')
                    face([(l,y0,top-level/8),(r,y0,top-level/8),(r,y0,top),(l,y0,top)],'ae9c82')
                    for side in (l,r):
                        pts=[(side,y0,bottom),(side,y1,bottom),(side,y1,top),(side,y0,top)]
                        face(pts if side==r else pts[::-1],'baa68b')
            avenue(w,GROUND,level)
            paved=parts['walk_%d'%w][0]
            for i,(u,v,h) in enumerate(paved):paved[i]=(*at(w,u,v),h)
            # Continuous waterfront promenade, cross lanes and a raised street inland.
            for i in range(24):
                u=-17.25+i*1.5
                for j in range(3):
                    z=GROUND-.06-j*.48
                    box(u,0,z,1.48,.44,.46,['b6a284','bfac8d','ab9980'][(i+j)%3],.035)
                box(u,0,GROUND+.032,1.49,.59,.12,'e0cda9',.03)
            # Planted pockets between the three inland frontages, behind the coach road.
            for k,u in enumerate([-15.9,-5.3,5.5,15.75]):
                grove(u,28.8+.65*cos(w+k),GROUND+level+.08,2.5+.65*sin(2*w+k),k%3==0)
            for u,v in [(-10,8.6),(10,12.8),(-2.6,17.7)]:
                h=GROUND+terrace(w,v)
                box(u,v,h+.14,1.18,.92,.26,STONE,.14)
                tree(u,v,h+.25,2.68+cos(u+w)*.57,False)
                for k in range(8):
                    a=k*2.4
                    crown(u+.44*cos(a),v+.32*sin(a),h+.4,.13,.13,.11,'7c8a54')
                    if k%2:crown(u+.44*cos(a),v+.32*sin(a),h+.49,.067,.069,.07,'bd6064')
            for u in [-15,-7.8,0,8,15]:
                round_stack(u,.31,GROUND,[(0,.16),(.28,.13),(.34,.20),(.40,.18)],IRON,9)
            for k in range(9):
                u=-16+k*4.1;v=22.6+cos(k*1.78+w)
                if w in (1,2,3) and abs(u)<15:continue
                tree(u,v,GROUND+terrace(w,v),2.9+1.2*(1+sin(k+w)),(k+w)%3==0)
            for k in range(3):
                u=((-1)**k)*(5+k*2)
                with place(u,9.35,GROUND,0,.64):fitting('bench' if k%2 else 'lantern')
        for i in range(2):
            u=(-18,18)[i]
            front.append(at(w,u,0));rear.append(at(w,u,26))
    section('Shore')
    # The rectangular wards fan out inland. Their front edges overlap at
    # the bends. Intersect adjoining quay lines before triangulating the fill.
    intersections=[front[0]]
    for w in range(5):
        a,b=front[2*w:2*w+2];c,d=front[2*w+2:2*w+4]
        ux,uy=b[0]-a[0],b[1]-a[1];vx,vy=d[0]-c[0],d[1]-c[1]
        t=((c[0]-a[0])*vy-(c[1]-a[1])*vx)/(ux*vy-uy*vx)
        intersections.append((a[0]+t*ux,a[1]+t*uy))
    intersections.append(front[-1])
    for w,(a,b) in enumerate(zip(intersections,intersections[1:])):
        section('Shore')
        c,d=rear[2*w:2*w+2]
        face([(*a,GROUND),(*b,GROUND),(*d,GROUND),(*c,GROUND)],'b6b58a')
        if w:face([(*a,GROUND),(*c,GROUND),(*rear[2*w-1],GROUND)],'b6b58a')
        face([(*a,-1),(*b,-1),(*b,GROUND),(*a,GROUND)],'b6a284')
        if w<5:
            section('Shore_link_%d'%w)
            # A short ramp stitches each raised street to the next terrace.
            ends=[at(i,side,v) for i,side in [(w,17.52),(w+1,-17.52)] for v in (18.02,23.98)]
            h=GROUND+TERRACES[w]+.122;hh=GROUND+TERRACES[w+1]+.122
            face([(*ends[0],h),(*ends[2],hh),(*ends[3],hh),(*ends[1],h)],'bbae97')
            for a,b in [(ends[0],ends[2]),(ends[1],ends[3])]:
                face([(*a,GROUND-.06),(*b,GROUND-.06),(*b,hh),(*a,h)],'b19c7e')
                rail((*a,h+.045),(*b,hh+.045),.095,'d6c7ad')
    from mainland import countryside
    section('Shore')
    for i in (0,-1):
        a,b=front[i],rear[i]
        face([(*a,-.9),(*b,-.9),(*b,GROUND),(*a,GROUND)],STONE)
    return countryside(rear,GROUND,grove)

def plant(kind):
    if kind in ('orange','fig','pine','cypress','laurel'):
        if kind=='pine':
            rail((0,0,0),(.13,0,2.75),.16,DARK)
            for k in range(7):
                a=k*2.4;x=cos(a)*.79;y=sin(a)*.81
                rail((.07,0,1.8),(x,y,2.5+.12*k),.069)
                crown(x,y,2.65+.12*k,.86,.86,.42,'66816c')
        else:
            tree(0,0,0,4.2 if kind=='cypress' else 3.4 if kind=='fig' else 2.7,kind=='cypress')
            if kind=='orange':
                for k in range(23):
                    a=k*2.4;hh=1.7+(k%4)*.17
                    crown(.77*cos(a),.74*sin(a),hh,.105,.10,.11,'d69038')
    elif kind=='vine':
        rack(2.2,1.75)
        for k in range(9):
            x=(k-4)*.24;crown(x,0,1.68+.12*sin(k),.30,.31,.22,'849048')
            crown(x,-.18,1.45,.09,.09,.13,'775a71')
    else:
        if kind=='herb':pot(0,0,0,.42,.54,'b77952')
        else:box(0,0,.09,1.65,.96,.16,'92745c',.09)
        for k in range(34):
            a=k*2.4;d=(k/34)**.5*(.35 if kind=='herb' else .8)
            x=d*cos(a);y=d*sin(a)*.55;h=(.32 if kind=='herb' else .62 if kind=='flax' else 1.12)+.17*sin(k)
            z=.49 if kind=='herb' else .14
            rail((x,y,z),(x+.16*sin(a),y+.10*cos(a),z+h),.019,'7b8c54')
            crown(x+.16*sin(a),y+.10*cos(a),z+h,.041,.039,.085,'a48b54' if kind=='reeds' else '8695ab' if kind=='flax' else '769465')

def quay_fittings(xs,front):
    for x in xs:
        # Sacrificial oak rubbing piles and squat, capped stone mooring posts.
        box(x,front-.10,-.68,.31,.33,1.85,DARK,.055)
        round_stack(x,front+.61,0,[(0,.27),(.12,.28),(.15,.18),(.52,.17),(.56,.25),(.65,.24)],'736f61',10)
        for z in [-.96,-.24]:box(x,front-.11,z,.34,.35,.08,IRON)

def berth_course(width, front, radius, left, right, back, bottom, top, color, band=None):
    # Ashlar, coping and deck planks share the same rounded waterside corners.
    half=width/2
    arc=[half-radius+radius*sin(k*pi/20) for k in range(11)]
    xs=sorted({left,right,*[x for u in arc for x in (-u,u) if left<x<right]})
    def waterside(x):
        dx=max(0,abs(x)-half+radius)
        return front+radius-math.sqrt(max(0,radius**2-dx**2))
    outer=[(x,waterside(x)) for x in xs]
    inner=[(x,y+band) for x,y in reversed(outer)] if band else [(right,back),(left,back)]
    loft([[(x,y,z) for x,y in outer+inner] for z in (bottom,top)],color)

def cargo_quay(deep):
    width,depth=(32,7.75) if deep else (26,6)
    front=-depth;r=1.65
    berth_course(width-.34,front+.13,r-.17,-width/2+.17,width/2-.17,-.035,-1.94,-.1,'998b78')
    for layer in range(3):
        count=16 if deep else 13
        for k in range(count+(layer%2)):
            left=max(-width/2,-width/2+k*2-layer%2)
            right=min(width/2,left+2 if not (k==0 and layer%2) else left+1)
            z=-.40-layer*.48
            berth_course(width,front-.12,r,left+.0175,right-.0175,0,z-.225,z+.225,
                         ['b9a78c','b1a08a','bbac95'][(k+layer)%3],.18)
    berth_course(width,front-.04,r,-width/2,width/2,.04,-.19,0,'c2b398')
    for i in range(int(width)):
        x=i-width/2
        berth_course(width,front-.07,r,x+.015,x+.985,0,-.004,.055,'dac8a6',.46)
    quay_fittings([-width/2+1.2,-width/4,width/4,width/2-1.2],front)
    for x,y,kind,k in [(-width*.33,-1.3,'bales',1.7),(width*.30,-2.8,'barrels',1.65),
                         (width*.37,-1.7,'barrels',1.35),(width*.25,-1.15,'planks',1.35)]:
        with place(x,y,.015,8,k):fitting(kind)
    # Two pale wheelways lead from the central gangway to the goods street.
    for x in [-.86,.86]:
        for k in range(6):
            box(x,-(k+.5)*depth/6,.012,.26,depth/6-.027,.026,'d8c9ac',.014)
    if not deep:
        # Open-backed goods shelter set behind the unloading apron.
        with place(7.4,-1.65,.02):
            for x in [-2.55,0,2.55]:
                for y in [-.98,.98]:
                    post(x,y,2.38,.18,DARK)
                    rail((x,y,1.71),(x+.45 if x<2 else x-.45,y,2.34),.08)
            roof(5.9,2.62,2.38,.87,'7d8274')
            for x in [-1.7,1.25]:
                with place(x,0,0,0,1.13):fitting('bales')
    if deep:
        # Raised signal gallery above the weigh-house, with a projecting loading derrick.
        with place(-10.7,-3.4,0):
            for x in [-2,2]:
                for y in [-1.12,1.12]:
                    post(x,y,3.25,.25,DARK)
                    rail((x,y,1.95),(x*.51,y,3.08),.11,WOOD)
            box(0,0,3.22,4.65,2.85,.25,WOOD)
            for x in [-2,0,2]:
                for y in [-1.12,1.12]:post(x,y,5,.13)
            roof(5.15,3.21,4.99,1.02,SEA,True)
            for x in [-1.6,-.55,.55,1.6]:
                box(x,-1.2,3.73,.96,.10,.73,RED)
            with place(0,0,5.86,0,1.3):fitting('flags')
        with place(8.7,-5.5,0,-90,1.55):works('crane')

def passenger_quay():
    width,front=23,-5.65
    # A continuous landing on piled bents, connected to the waterfront along its full back.
    berth_course(width,front,1.2,-width/2,width/2,0,-.315,-.045,DARK)
    for k in range(58):
        x=-width/2+k*width/58
        berth_course(width,front,1.2,x+.006,x+width/58-.006,0,-.089,.001,
                     ['aa835c','b59067','af8961','b99269'][k%4])
    for x in [-10.8,-7.2,-3.6,0,3.6,7.2,10.8]:
        for y in [front+.20,-.44]:box(x,y,-.90,.34,.34,1.85,DARK,.045)
        if x<10:rail((x,front+.20,-1.48),(x+3.6,front+.20,-.21),.11)
    quay_fittings([-10.7,-4.4,4.4,10.7],front)
    for cx in [-6.5,5.3]:
        # Two striped canvas halls leave the central boarding lane open.
        for x in [cx-2.65,cx,cx+2.65]:
            for y in [-1.0,-3.0]:
                post(x,y,2.58,.13,DARK)
                rail((x,y,2.02),(x+.42 if x<cx+2 else x-.42,y,2.51),.065)
        for j in range(10):
            l=cx-3+j*.60;r=l+.60;c=RED if j%2==0 else 'e5cb9e'
            for edge in [-3.38,-.62]:
                face([(l,edge,2.50),(r,edge,2.50),(r,-2,3.29),(l,-2,3.29)],c)
                face([(l,edge,2.51),(r,edge,2.51),(r,edge,2.28),((l+r)/2,edge,2.20),(l,edge,2.28)],c)
        for x in [cx-1.65,cx+1.65]:post(x,-1.49,.41,.15)
        box(cx,-1.49,.44,3.85,.50,.12,WOOD)
        with place(cx+1.60,-2.40,0,6,1.15):fitting('trunks')

def works(kind):
    if kind in ('signals','pier'):cargo_quay(kind=='signals')
    elif kind=='float':passenger_quay()
    elif kind in ('gate','arches','clothbridge'):
        n=3 if kind=='arches' else 2
        for k in range(n):portal((k-(n-1)/2)*1.69,0,.03,1.44,2 if kind=='gate' else 1.27)
        box(0,0,2.1 if kind=='gate' else 1.38,n*1.72,.84,.18,STONE)
        if kind=='gate':
            for s in [-1,1]:tower(s*1.84,0,0,.66,2.94,'tower')
        if kind=='clothbridge':
            with place(0,0,1.51):fitting('linen')
    elif kind in ('crane','sheer','ribs','stocks','flume'):
        for s in [-1,1]:box(0,s*.85,.13,3.8,.23,.26,DARK)
        if kind in ('crane','sheer'):
            for s in [-1,1]:rail((-.96,s*.87,.18),(.19,0,3.75),.15)
            rail((-.96,0,.21),(1.89,0,3.56),.16);rail((.19,0,3.76),(1.89,0,3.56),.095)
            rail((1.82,0,3.50),(1.82,0,.86),.037)
            if kind=='crane':wheel(-.44,-.66,1.34,1.13);wheel(-.44,-.17,1.34,1.13)
        elif kind=='flume':
            for s in [-1,1]:box(0,s*.26,.93,3.6,.13,.34,STONE)
            box(0,0,.89,3.6,.49,.12,SEA)
            for s in [-1,1]:post(s*1.23,0,.87,.46,STONE)
        else:
            for k in range(7):
                x=(k-3)*.47;b=.5+.36*cos((k-3)*.49)
                for s in [-1,1]:
                    rail((x,0,.23),(x,s*b,.68),.10);rail((x,s*b,.68),(x,s*b*1.23,1.77 if kind=='ribs' else .85),.08)
    elif kind in ('steps','slip'):
        # Origin is on the quay lip. Decks project seawards.
        for k in range(13):
            z=-.077*k
            box(0,-.12-k*.32,z,2.21,.34,.29,STONE if kind=='steps' else WOOD)
            if k%4==0:
                for s in [-1,1]:box(s*.91,-k*.32,(z-1.6)/2,.18,.18,1.6+z+.2,DARK)
    elif kind=='buoy':round_stack(0,0,-.15,[(0,.51),(.48,.55),(.83,.29),(1.55,.1),(1.72,.19)],RED,12)
    elif kind=='winch':fitting('winch')
    elif kind=='tideclock':
        box(0,0,1.37,.66,.69,2.74,STONE,.07)
        with place(0,-.4,1.78,0,1.55):fitting('clock')
    else:raise ValueError(kind)

def street_object(r):
    """Purpose-specific stock and hardware remain visible in the standalone catalog."""
    kind,name=r['fit'],r['name']
    if name=='折叠海图':
        for k in range(6):
            x=(k-3)*.20
            a=.045 if k%2 else .014;b=.014 if k%2 else .045
            face([(x,-.40,a),(x+.20,-.40,b),(x+.20,.40,b),(x,.40,a)],LINEN)
            rail((x,-.12+.13*cos(k),a+.008),(x+.2,-.12+.13*cos(k+1),b+.008),.012,BLUE)
        return
    fitting(kind)
    if name=='行李推车':
        with place(0,0,.64,0,.78):fitting('trunks')
    elif name=='骡车货架':
        for s in [-1,1]:box(-.47,s*.31,.99,.08,.08,.87,WOOD)
        box(-.47,0,1.35,.08,.73,.11,WOOD)
    elif name=='港历公告架':
        for i in range(4):box((i-1.5)*.20,-.15,1.18,.17,.018,.26,LINEN)
        with place(0,0,1.53):roof(1.38,.50,0,.19,SEA)
    elif name=='关税告示板':
        box(0,-.153,1.18,.63,.02,.32,LINEN)
        round_stack(.28,-.07,.34,[(0,.13),(.06,.14)],RED,8)
    elif name=='旅社招牌':
        rail((0,0,2.04),(.75,0,2.04),.047,IRON)
        for x in [.25,.65]:rail((x,0,2.04),(x,0,1.72),.018,IRON)
        box(.45,0,1.57,.72,.10,.38,RED,.07)
    elif name=='墨水瓶匣':
        for s in [-1,1]:
            box(0,s*.39,.11,1.13,.057,.22,WOOD)
            box(s*.54,0,.11,.057,.81,.22,WOOD)
    elif name=='嵌缝麻束':
        for k in range(22):
            y=(k%8-3.5)*.075;z=.18+k//8*.11
            rail((-.61,y,z),(.56,y+.11*cos(k),z+.07*sin(k)),.021,'c8ac77')
    elif name=='羊皮卷册':
        box(0,0,.032,1.54,.72,.064,DARK)
