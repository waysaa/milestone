"""Rolling outskirts and planted verges outside the market routes."""
from daily import *
from herbarium import leaf,flower

def land_height(x,y):
    edge=max(0,-52-x,x-82,y-53,-44-y)
    hills=3.8+2.8*math.sin(x*.067+y*.086)+1.55*math.cos(x*.112-y*.105)
    river=min(1,abs(y+9)/14)
    return -.009+max(0,hills)*min(1,edge/18)**1.55*river

def countryside(w,roots,channel):
    def strip(x,y,far,xx,yy,far_y):
        for j in range(13):
            f=j/13;g=(j+1)/13
            vs=[(x,y+(far-y)*f),(xx,yy+(far_y-yy)*f),(xx,yy+(far_y-yy)*g),(x,y+(far-y)*g)]
            w.mesh([(u,v,land_height(u,v)) for u,v in vs],[(0,1,2,3)],'9ba477')
    for x in range(-108,110,2):
        xx=x+2
        if -50<=x<56:
            strip(x,43.5+math.cos(x*.13)-.24,88,xx,43.5+math.cos(xx*.13)-.24,88)
            strip(x,-76,-30.9+1.03*math.sin(x*.11)+.24,xx,-76,-30.9+1.03*math.sin(xx*.11)+.24)
        else:
            n,s=channel(x);nn,ss=channel(xx)
            strip(x,n,88,xx,nn,88);strip(x,-76,s,xx,-76,ss)
            # Close the cut between the meadow surface and the lower river plane.
            w.mesh([(x,n,-.43),(xx,nn,-.43),(xx,nn,land_height(xx,nn)),(x,n,land_height(x,n))],[(0,1,2,3)],'b4a581')
            w.mesh([(xx,ss,-.43),(x,s,-.43),(x,s,land_height(x,s)),(xx,ss,land_height(xx,ss))],[(0,1,2,3)],'ac9b77')
            w.mesh([(x,s,-.38),(xx,ss,-.38),(xx,nn,-.38),(x,n,-.38)],[(0,1,2,3)],'589b9a')
    # Long hedgebanks and cultivated strips break up the pasture on both approaches.
    for x,y,dx,dy in [(-44,40,13,3),(26,44,11,4),(48,39,10,6),(-40,-34,16,5),(29,-42,14,4),(-58,18,8,9)]:
        for j in range(round(dy/.48)):
            v=y+j*.48
            for k in range(round(dx/1.5)):
                xx=x+k*1.5;vs=[(xx,v),(xx+1.49,v+.04),(xx+1.50,v+.31),(xx,v+.29)]
                w.mesh([(a,b,max(.032,land_height(a,b)+.04)) for a,b in vs],[(0,1,2,3)],['a39e67','b4aa70','a69b61'][j%3])
    terrain=w.build('Meadow slopes and distant field ridges',ambient=False);objects=[terrain]
    silhouettes={}
    for index,shape in [(72,'poplar'),(76,'apple'),(80,'hazel')]:
        orchard_crown(w,shape)
        template=w.build('Outlying '+shape);silhouettes[index]=template.data
        bpy.data.objects.remove(template,do_unlink=True)
    def tree(i,x,y,h):
        o=bpy.data.objects.new('Coppice tree '+str(i),silhouettes[i]);bpy.context.collection.objects.link(o)
        o.location=(x,y,max(-.13,land_height(x,y)));o.scale=(h,h,h);o.rotation_euler.z=rng.uniform(0,TAU)
        objects.append(o)
    for x,y,r,n in [(-60,16,12,16),(-55,41,10,13),(-28,52,13,21),(-2,63,16,25),(30,58,13,15),
                     (52,47,13,18),(68,24,14,20),(70,-25,10,13),(-42,-44,12,12),(27,-54,10,10)]:
        for k in range(n):
            a=rng.uniform(0,TAU);d=math.sqrt(rng.random())*r
            u=x+math.cos(a)*d;v=y+math.sin(a)*d
            if ((48<u<58 and 19<v<29) or (56<u<79 and -5<v<13) or (-21<u<20 and 38<v<51)
                or (-52<u<3 and -42<v<-31)):continue
            if abs(v+9)>9:tree(rng.choice([72,72,80,76]),u,v,rng.uniform(.72,1.46))
    for x,y in [(-45,32),(-32,35),(9,37),(-23,-26),(25.6,-23.2),(46.5,29)]:
        for j in range(4):tree(80,x+j*.74,y+.24*math.sin(j),.31+.06*(j%3))
    return objects

def verge(w,channel):
    # Scatter low tufts in clumps, leaving all main streets and the quay apron exposed.
    for cx,cy,rx,ry in [(-32,-27,13,2.4),(-7,-25,12,2.6),(21,-26.7,15,3.8),(46,-23,8,3.2),
                           (-46,15,3,16),(-36,32,9,3),(-13,40,15,1.8),(30,35,13,3),(51,28,3,12)]:
        for j in range(round(rx*ry*2.1)):
            a=rng.uniform(0,TAU);d=math.sqrt(rng.random());x=cx+rx*d*math.cos(a);y=cy+ry*d*math.sin(a)
            if (-17.4<x<.2 and -30.1<y<-21.2) or (23<x<49 and -30.5<y<-21) or (48<x<58 and 19<y<29):continue
            for k in range(4):leaf(w,x,y,.025,k*1.61+j,.12+.10*(k%3),.033,.15+.045*(j%4),['929f5d','8b9d66','a5ae73'])
            if j%7==0:flower(w,x,y,.20,.082,['c9bb78','b995a0','d7ccb2'][j%3])
    for j in range(195):
        x=rng.uniform(-49,55)
        if -13<x<14 or 21<x<27 or 36<x<44:continue
        side=j%2;n,s=channel(x);y=(n+.22 if side else s-.22)+rng.uniform(-.17,.17)
        for k in range(6):leaf(w,x,y,-.14,k*1.1,.21,.042,.48+.15*math.sin(j+k),['83905b','93a064'])
    return w.build('Flowering margins and riparian sedges',ambient=False)

def orchard_crown(w,shape):
    # Broad groups of leaves and low, visible boughs read at street distance.
    tall=shape=='poplar';bush=shape=='hazel'
    ht=7.8 if tall else 2.85 if bush else 4.23
    for side in ((-1,1,0) if bush else (0,)):
        rod(w,(side*.21,0,0),(side*.41,.05,ht*.67),.107 if bush else .18,'776b56',.072,9)
    colors={'poplar':['638154','6c8954','77965d','88a365'],'apple':['708447','7e9350','8e9e58','a0aa66'],'hazel':['66784d','768553','82975e','94a569']}[shape]
    for j in range(15 if tall else 11):
        a=2.40*j;u=j/(15 if tall else 11)
        width=(.71 if tall else .80 if bush else 1.22)*(1-u*.70)
        xx=width*math.cos(a);yy=width*math.sin(a);zz=ht*((.28+.65*u) if tall else (.40+.36*u))
        rod(w,(0,0,zz*.71),(xx,yy,zz+.26),.058,'796b51',.029,7)
        r=(.78 if tall else .61 if bush else .86)*(1-.36*u)
        rings=[(xx+.08*f*math.cos(a),yy+.08*f*math.sin(a),zz+f*r*(1.89 if tall else 1.28),r*s,.92*r*s) for f,s in ((-.27,.24),(-.16,.66),(.07,1),(.48,.87),(.83,.58),(1,.08))]
        loft(w,rings,colors[j%4],10,.071,False,phase=j*.47)
        for k in range(9):
            b=k*2.4+j;rr=r*(.62+.16*(k%3));v=zz+r*(.15+.14*(k%4))
            leaf(w,xx+rr*math.cos(b),yy+rr*.91*math.sin(b),v,b,.26,.10,.13,colors[(j+k)%4])
        if shape=='apple' and j%2==0:
            for k in range(4):
                b=k*1.53+j;oval(w,(xx+r*.77*math.cos(b),yy+r*.77*math.sin(b),zz+.06),(.075,.072,.080),['bc7151','c08a58'][k%2],8)
