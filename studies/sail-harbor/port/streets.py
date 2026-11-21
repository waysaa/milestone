"""Street paving and public works of the maritime wards. Distances are metres."""
from craft import *
from town import roof
from designs import WARDS

def slab(x0,y0,x1,y1,z,color):
    face([(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z)],color)

def join_quay_edges(vertices,start,ward,extent):
    # Two neighbouring quay meshes share the midpoint of their end sections.
    # Bend only the last metres; doors, stairs and cargo stations keep their survey.
    _,_,ox,oy,yaw=WARDS[ward];a=math.radians(yaw);c,s=cos(a),sin(a)
    for j in range(start,len(vertices)):
        u,v,z=vertices[j];side=1 if u>0 else -1
        other=ward+side
        if other<0 or other>=len(WARDS) or abs(u)<=extent-3.8:continue
        _,_,xx,yy,deg=WARDS[other];theta=math.radians(deg)
        bx=xx-side*extent*cos(theta)-v*sin(theta)
        by=yy-side*extent*sin(theta)+v*cos(theta)
        ax=ox+side*extent*c-v*s;ay=oy+side*extent*s+v*c
        f=(abs(u)-extent+3.8)/7.6
        dx=(bx-ax)*f;dy=(by-ay)*f
        vertices[j]=(u+dx*c+dy*s,v-dx*s+dy*c,z)

def avenue(w,ground,rise):
    # Each crossing owns one piece of paving. Longitudinal blocks never extend
    # below the gravel at a junction or through the side of a stair.
    for v,width,z in [(1.9,3.1,ground+.093),(8.8,1.85,ground+.084),(21,5.96,ground+rise+.104)]:
        vertices=parts[meshlib.group][0];start=len(vertices)
        slab(-17.52,v-width/2,17.52,v+width/2,z,'998a77')
        for j in range(5):
            a=v-width/2+width*j/5
            for k in range(-1,27):
                u=max(-17.52,-17.52+(k+.5*(j%2))*1.36)
                end=min(17.52,-17.52+(k+1+.5*(j%2))*1.36)
                if end-u<.08:continue
                colors=['b4a797','b8ac98','c2b5a2','afa393'] if j in (1,2,3) else ['cbbfa9','c1b59f','c7baa2','c9bca4']
                slab(u+.018,a+.012,end-.016,a+width/5-.014,z+.017,colors[(3*k+j+w)%4])
        for s in (-1,1):
            y=v+s*(width/2+.10)
            for k in range(26):
                x=-17.5+(k+.5)*35/26
                if v<10 and any(abs(x-u)<1 for u in (-16.4,-10,-3.35,3.35,10,16.4)):continue
                box(x,y,z+.042,35/26-.04,.18,.094,'d8cab0',.035)
        if v<10:join_quay_edges(vertices,start,w,17.52)
    # Side passages occupy the gaps between frontages, with raised stepping stones.
    for u in (-16.45,-10.05,-3.35,3.35,10.05,16.45):
        slab(u-.66,3.46,u+.66,7.84,ground+.057,'ae9d84')
        for k in range(6):
            slab(u-.49,3.63+k*.71,u+.49,4.12+k*.71,ground+.079,'c6b69c')
    for u in (-15.6,0,15.6):
        for j in range(3):
            for k in range(4):
                left=u+(k-2)*.49
                slab(left,12.29+j*.36,left+.47,12.63+j*.36,ground+rise+.092,'c6b89e')
    for u in (-11.1,11.1):
        for v in (17.52,24.12):
            with place(u,v,ground+rise+.08):
                round_stack(0,0,0,[(0,.20),(.12,.19),(.19,.14),(.67,.13),(.72,.18)],'bcaa90',9)
                if v>20:
                    rail((0,0,.70),(0,0,2.95),.063,IRON)
                    rail((0,0,2.84),(.42,0,2.84),.047,IRON)
                    round_stack(.38,0,2.29,[(0,.10),(.10,.18),(.42,.16),(.51,.05)],'d7ab67',6)
    if w in (1,2):
        # An open mail or freight counter at each turning circle.
        for u in (-14.8,14.8):
            with place(u,24.05,ground+rise):
                box(0,0,.52,1.47,.65,1.04,WOOD,.05)
                for side in (-1,1):post(side*.76,.12,2.24,.11,DARK)
                roof(2.05,1.29,2.20,.45,'66867c' if w==2 else 'ab7059')
                with place(0,0,1.04,0,.58):fitting('letters' if w==2 else 'barrels')

def navigation_lantern():
    # A copper observatory drum with a raised globe in an inclined brass cage.
    round_stack(0,0,0,[(0,1.53),(.18,1.58),(.34,1.34),(1.44,1.34),(1.57,1.50)],'d5bd93',16)
    for i in range(12):
        a=i*pi/6
        with place(1.35*cos(a),1.35*sin(a),.35,90+i*30):
            box(0,0,.40,.40,.075,.72,'3e6469',.05)
    round_stack(0,0,1.58,[(0,1.60),(.25,1.53),(.61,1.41),(.95,1.15),(1.25,.72),(1.34,.37)],'488579',20)
    round_stack(0,0,2.92,[(0,.35),(.33,.26),(.48,.36)],BRASS)
    crown(0,0,4.35,.56,.56,.57,'527f83')
    for tilt in (0,.77,1.57):
        for j in range(32):
            def point(k):
                a=k*pi/16
                return (1.08*cos(a),1.08*sin(a)*cos(tilt),4.35+1.08*sin(a)*sin(tilt))
            rail(point(j),point(j+1),.059,BRASS)
    rail((0,0,3.24),(0,0,5.61),.055,BRASS)

def pilot_garden(height):
    # A level walled orange garden above the passenger ward. The causeway
    # descends to the planted slope and the upper end meets the park gate.
    x,y=17,47
    z=max(height(x+u,y+v) for u in (-12,0,12) for v in (-6,0,6))+.18
    section('Pilots_garden')
    with place(x,y,z):
        box(0,0,-.96,25,13.5,1.92,'bcaa8d',.28)
        slab(-12.4,-6.66,12.4,6.66,.012,'d8c4a3')
        for side in (-1,1):
            box(side*12.25,0,.33,.32,13,.66,STONE,.08)
            if side>0:box(0,6.52,.28,24.5,.27,.56,STONE,.07)
            for u in (-7.1,7.1):
                box(u,side*6.50,.33,10,.33,.66,STONE,.07)
        for k in range(48):
            a=k*pi/24;b=(k+1)*pi/24
            for inner,outer,color in [(2.22,2.44,'a17359'),(2.48,3.06,'c1aa88'),(3.10,3.23,'977f65')]:
                face([(r*cos(t),r*sin(t),.035) for r,t in [(inner,a),(outer,a),(outer,b-.009),(inner,b-.009)]],color)
            if k%6==0:
                face([(2.51*cos(a-.08),2.51*sin(a-.08),.058),(3.04*cos(a),3.04*sin(a),.058),(2.51*cos(a+.08),2.51*sin(a+.08),.058)],'80715e')
        for u in (-7.55,7.55):
            for v in (-2.89,2.89):
                box(u,v,.16,6.7,3.45,.30,'9b966b',.35)
                for side in (-1,1):
                    box(u+side*3.16,v,.41,.36,3.05,.53,'657c52',.13)
                    box(u,v+side*1.50,.40,6.25,.36,.51,'76854c',.14)
                for j in (-1,1):
                    tree(u+j*1.53,v,.32,2.63,False)
                    for k in range(11):
                        a=k*2.40;crown(u+j*1.53+.71*cos(a),v+.66*sin(a),2.04+.28*sin(2*a),.115,.116,.123,'d1913f')
                for j in range(18):
                    xx=u+(j%9-4)*.65;yy=v+(.87 if j<9 else -.85)+.10*sin(j*2.4)
                    for k in range(4):
                        a=k*1.57+j
                        rail((xx,yy,.32),(xx+.092*cos(a),yy+.082*sin(a),.67+.09*sin(j)),.018,'688359')
                        crown(xx+.092*cos(a),yy+.082*sin(a),.68+.09*sin(j),.076,.078,.085,['c27876','bf9070','dbad60'][int(u>0)+int(v>0)])

        # Octagonal tidal fountain with a celestial pillar, four spouts and benches.
        round_stack(0,0,0,[(0,2.14),(.20,2.14),(.31,1.85),(.65,1.84)],STONE,12)
        round_stack(0,0,.65,[(0,1.61),(.025,1.61)],'629c94',24)
        round_stack(0,0,.67,[(0,.55),(.15,.53),(.29,.30),(1.32,.26),(1.44,.48)],'ceb998',12)
        with place(0,0,2.12,0,1.15):fitting('globe')
        for u in (-3,3):
            with place(u,2.8,.03,90 if u>0 else -90):fitting('bench')
        for u in (-2,2):
            round_stack(u,-6.5,0,[(0,.42),(.30,.43),(.38,.32),(1.63,.31),(1.74,.43)],STONE,8)
            crown(u,-6.5,2.07,.34,.34,.40,'687f53')
        # The vine gallery frames the north walk and leaves the fountain in view.
        for u in range(-9,10,3):
            for v in (4.75,6.22):
                post(u,v,2.87,.15)
                for k in range(6):
                    z=.57+k*.42
                    rail((u+.14*cos(k),v+.12*sin(k),z),(u+.14*cos(k+1),v+.12*sin(k+1),z+.42),.038,'816a46')
            rail((u,4.41,2.88),(u,6.5,2.88),.085)
        for v in (4.76,5.48,6.18):
            rail((-9.4,v,2.8),(9.4,v,2.8),.09)
            for k in range(37):
                u=-9+k*.49
                crown(u,v+.14*sin(k*2),2.88+.14*cos(k),.40,.27,.17,['73884e','849351','667f49'][k%3])
                if k%4==0:crown(u,v-.12,2.64,.081,.083,.14,'736476')
    a=(x,y-6.72,z+.04);b=(16.7,35.05,2.69)
    face([(b[0]-1.2,b[1],b[2]),(b[0]+1.2,b[1],b[2]),(a[0]+1.5,a[1],a[2]),(a[0]-1.5,a[1],a[2])],'c9b797')
    for side in (-1,1):
        rail((b[0]+side*1.18,b[1],b[2]+.65),(a[0]+side*1.48,a[1],a[2]+.65),.058,IRON)
        for k in range(5):
            t=k/4
            xx=b[0]+side*1.18+(a[0]-b[0]+side*.3)*t; yy=b[1]+(a[1]-b[1])*t;zz=b[2]+(a[2]-b[2])*t
            rail((xx,yy,zz),(xx,yy,zz+.69),.06,IRON)

def coach_fittings():
    # These fittings share the horse, shafts and spoked-wheel rig of the river cart.
    # The harbour post has a waxed hood and rear mail panniers, the factor carries casks.
    for key in ('Post','Factor'):
        section(key+'_coach')
        box(.16,0,1.04,.41,1.01,.12,DARK)
        for y in (-.33,.33):
            rail((.12,y,1.08),(-.18,y,.81),.093,'665847')
            rail((-.18,y,.81),(-.19,y,.58),.077,'55483e')
        crown(.14,0,1.38,.17,.26,.34,'69565c' if key=='Post' else '5c7169')
        crown(.11,0,1.82,.14,.146,.178,'bd9272')
        round_stack(.11,0,1.94,[(0,.21),(.045,.22),(.08,.14),(.18,.14)],DARK,10)
        for y in (-.19,.19):
            rail((.10,y,1.53),(-.23,y,1.31),.067,'69565c' if key=='Post' else '5c7169')
            rail((-.23,y,1.31),(-1.88,y*.65,1.49),.014,DARK)
        if key=='Post':
            for x in (.50,1.08,1.68):
                for j in range(10):
                    a=j*pi/10;b=(j+1)*pi/10
                    def bow(t):return (x,.58*cos(t),1.38+.56*sin(t))
                    rail(bow(a),bow(b),.048,WOOD)
            for k in range(8):
                l=.48+k*.155;r=l+.155
                for j in range(10):
                    a=j*pi/10;b=(j+1)*pi/10
                    face([(u,.60*cos(t),1.38+.59*sin(t)) for u,t in [(l,a),(r,a),(r,b),(l,b)]],LINEN if k%4 else '82765e')
            for y in (-.39,.39):
                box(1.76,y,1.04,.37,.34,.42,'825637',.05)
                box(1.95,y,1.14,.035,.22,.11,BRASS)
        else:
            for xx in (.58,1.23):
                barrel(xx,0,1.0,.36)
                rail((xx,-.51,.9),(xx,-.29,1.76),.028,'aa8a55')
                rail((xx,-.29,1.76),(xx,.31,1.76),.028,'aa8a55')

def signal_court(height):
    """The harbour-master's signal court overlooks the customs quay."""
    section('Signal_court')
    x,y=-43,47
    z=max(height(x+u,y+v) for u in (-7,7) for v in (-3.7,3.7))+.15
    with place(x,y,z,-10):
        contour=[(-8,-2.8),(-6,-4.5),(-1.6,-3.6),(1.6,-3.6),(6,-4.5),(8,-2.8),(7,3.4),(-7,3.4)]
        loft([[(u*1.07,v*1.07,-1.7) for u,v in contour],[(u,v,.16) for u,v in contour]],'aa967a')
        for i,(a,b) in enumerate(zip(contour,contour[1:]+contour[:1])):
            if i==2:continue
            for col,h0,h1 in [('b49e80',.16,1.24),('d1bb97',1.24,1.46)]:
                face([(*a,h0),(*b,h0),(*b,h1),(*a,h1)],col)
                aa=(a[0]*.95,a[1]*.95);bb=(b[0]*.95,b[1]*.95)
                face([(*a,h1),(*b,h1),(*bb,h1),(*aa,h1)],col)
                face([(*aa,h0),(*aa,h1),(*bb,h1),(*bb,h0)],col)
        box(-1.9,.74,2.26,5.82,3.26,4.22,'d1b793',.11)
        with place(-1.9,.74):roof(6.25,3.74,4.37,1.71,'947251',True)
        for u in (-3.8,-2.4,-1.0,.25):arch(u,-.94,2.35,.59,1.17)
        arch(-2.4,-.96,.17,.97,1.65)
        with place(3.43,.80):
            round_stack(0,0,.17,[(0,1.83),(.46,1.87),(.69,1.55),(4.83,1.36),(5.07,1.67),(5.34,1.64),(5.53,1.28),(8.62,1.21)],'cbb48f',8)
            for i in range(8):
                a=i*pi/4
                with place(1.23*cos(a),1.23*sin(a),0,90+i*45):arch(0,-.055,6.64,.53,1.24)
            round_stack(0,0,8.57,[(0,1.52),(.22,1.54),(.77,1.12),(1.67,.36),(1.90,.07)],'4d796c',8)
            rail((0,0,10.32),(0,0,11.94),.065,BRASS)
            flag(0,0,11.88,1.69,'ac5544')
        for u in (-6.3,5.9):
            post(u,-2.27,5.50,.112,DARK)
        rail((-6.3,-2.27,5.25),(5.9,-2.27,5.25),.034,DARK)
        for k in range(8):
            u=-5.7+k*1.46
            flag(u,-2.27,5.2,1.0,[RED,LINEN,BLUE,'d6a64f'][k%4])
    for k in range(10):
        yy=y-3.55-k*.65;h=height(x,yy);top=z+.13-(z-h)*k/10
        box(x,yy,(h+top)/2,2.7,.67,max(.08,top-h),'c2ac8e',.05)

    # A graded path joins the gate steps to the west end of the post road.
    # The last section lands on the real upper terrace of the navigators' ward.
    path=[(-43,37.4,height(-43,37.4)+.08),(-40.5,38.0,height(-40.5,38.0)+.10),
          (-38.1,37.5,2.14),(-35.35,35.85,3.84),(-35.1,34.73,3.89)]
    for a,b in zip(path,path[1:]):
        dx,dy=b[0]-a[0],b[1]-a[1];length=math.hypot(dx,dy)
        u,v=-dy*.82/length,dx*.82/length
        face([(a[0]-u,a[1]-v,a[2]),(b[0]-u,b[1]-v,b[2]),(b[0]+u,b[1]+v,b[2]),(a[0]+u,a[1]+v,a[2])],'c5b18c')
        for side in (-1,1):
            rail((a[0]+side*u,a[1]+side*v,a[2]+.052),(b[0]+side*u,b[1]+side*v,b[2]+.052),.062,STONE)
