"""Twelve riverbank and garden species, built from their branching and leaf habits."""
from furnishings import *

def leaf(w,x,y,z,a,length,half,rise,col):
    u,v=math.cos(a),math.sin(a)
    def point(t,width,h):
        return (x+length*t*u-width*v,y+length*t*v+width*u,z+h)
    vs=[point(0,0,0),point(.42,-half,rise*.60),point(.69,-half*.67,rise*.91),point(1,0,rise),
        point(.69,half*.67,rise*.91),point(.42,half,rise*.60),point(.53,0,rise*.78+half*.31)]
    w.mesh(vs,[(0,1,6),(1,2,6),(2,3,6),(3,4,6),(4,5,6),(5,0,6)],palette(col))

def flower(w,x,y,z,r,col,n=5):
    for j in range(n):leaf(w,x,y,z,j*TAU/n,r,r*.30,r*.26,col)
    loft(w,[(x,y,z,.20*r,.20*r),(x,y,z+r*.19,.15*r,.15*r)],'dcae53',7)

def crown(w,x,y,z,r,h,cols):
    # Asymmetric sprays overlap a continuous dark inner canopy.
    loft(w,[(x,y,z+h*t,r*k,r*k*.87) for t,k in [(0,.15),(.17,.73),(.45,1),(.73,.84),(.96,.34),(1,.12)]],cols[0],9,.105,True,phase=x)
    for j in range(52):
        a=rng.uniform(0,TAU);v=rng.uniform(.07,.96);rad=r*(.30+.70*math.sin(v*math.pi)**.62)
        xx=x+math.cos(a)*rad;yy=y+math.sin(a)*rad*.87
        for da in (-.4,.45):leaf(w,xx,yy,z+v*h,a+da,r*.33,r*.115,r*.13,cols[1:])

def leafy_tree(w,i):
    height,spread={71:(4.4,3.7),72:(8.5,5.5),76:(4.8,4.5),80:(3.2,2.4)}[i]
    if i==71:
        loft(w,[(0,0,0,.35,.32),(-.12,0,.49,.26,.22),(.05,0,1.32,.25,.22),(0,0,1.66,.43,.35)],'796f58',11,.06)
        for j in range(28):
            a=j*2.4;rr=spread*.5*rng.uniform(.34,.97);z=height-rng.uniform(.12,.9)
            xx,yy=rr*math.cos(a),rr*math.sin(a)
            bend(w,[(.10*math.cos(a),.10*math.sin(a),1.48),(xx*.73,yy*.73,2.64),(xx,yy,z)],.04,'867351')
            if j%2==0:crown(w,xx*.81,yy*.81,z-.97,.39,.98,['77884d','96a45e','a2ae68'])
            for k in range(12):
                v=k/12;leaf(w,xx*(.72+.28*v),yy*(.72+.28*v),2.6+(z-2.6)*v,a+(-1)**k*.8,.38,.065,.14,['859952','779050','a1ad66'])
        return
    cols={72:['506f52','69835a','748d62','849b68'],76:['536c39','768a45','89974c','a4ab67'],80:['596e40','798649','92a05b']}[i]
    if i!=80:
        rod(w,(0,0,0),(-.12,.05,height*.40),height*.054,'776b56',height*.029,11)
    for j in range(13 if i!=80 else 10):
        a=2.4*j;rr=spread*(.35-.018*j) if i!=80 else spread*.29
        off=rng.uniform(-.07,.07);xx,yy=rr*math.cos(a),rr*math.sin(a)
        level=height*(.40+j*.028+off) if i!=80 else height*(.45+.025*j)
        bend(w,[(0,0,height*(.25 if i!=80 else .02)),(xx*.57,yy*.57,level*.77),(xx,yy,level+.12)],height*.019,'7e6b50')
        crown(w,xx,yy,level-height*.09,spread*(.22 if i!=80 else .19),min(height-level+height*.09,height*.26),cols)
        if i==76:
            for k in range(5):
                b=k*2.4+j;oval(w,(xx+.65*math.cos(b),yy+.65*math.sin(b),level+rng.uniform(-.15,.35)),(.115,.105,.11),['bd6344','c99043','a8543f'][k%3],8)

def plant(w,i):
    if i in (71,72,76,80):leafy_tree(w,i);return
    if i==77:
        for j in range(9):
            x=-1.15+j*.29
            bend(w,[(x,0,0),(x+.29,.02,.65),(x+.43,0,1.16)],.034,'836948')
            crown(w,x,0,.52,.32,.72,['61743f','7a8b46','96a464'])
            for k in range(4):flower(w,x+rng.uniform(-.12,.12),-.23,1+rng.random()*.21,.042,'e8e3ce')
    elif i==75:
        for j in range(3):
            a=j*TAU/3;x=.74*math.cos(a);y=.74*math.sin(a)
            rod(w,(x,y,0),(0,0,3.4),.049,OAK)
            pts=[]
            for k in range(39):
                t=k/38;b=t*TAU*3+j;xx=x*(1-t)+.13*math.cos(b);yy=y*(1-t)+.13*math.sin(b);z=t*3.35;pts.append((xx,yy,z))
                leaf(w,xx,yy,z,b,.23,.105,.09,['69834b','8f9e54'])
                if k%3==0 and k>10:oval(w,(xx+.10*math.cos(b),yy+.10*math.sin(b),z-.07),(.067,.059,.12),'a6ad64',8)
            bend(w,pts,.022,'6d7848',5)
    elif i==82:
        for j in range(13):
            a=j*2.4;r=.51*math.sqrt(j/13);x=r*math.cos(a);y=r*math.sin(a);size=.16+.05*(j%3)
            vs=[(x,y,.019)]+[(x+size*math.cos(a+k*.389),y+.80*size*math.sin(a+k*.389),.038+.012*math.sin(k)) for k in range(16)]
            w.mesh(vs,[(0,k,k+1) for k in range(1,16)],['6e8a61','78905d','859c68'][j%3])
            if j in (4,10):flower(w,x,y,.057,.118,'f1e4ce',12);flower(w,x,y,.083,.075,'fff5de',9)
    elif i==79:
        for j in range(44):
            x=rng.uniform(-.55,.55);y=rng.uniform(-.37,.37);z=rng.uniform(.99,1.31);a=j*2.4
            rod(w,(x,y,0),(x+.07,y,z),.012,'b69b54',.008,5)
            leaf(w,x+.05,y,z*.62,a,.22,.021,.12,'aa9856')
            for k in range(7):
                xx=x+.066+k*.008;zz=z-.02+k*.021
                leaf(w,xx,y,zz,a+math.pi*(k%2),.050,.024,.073,'c9aa59')
                rod(w,(xx,y,zz+.035),(xx+.078*math.cos(a+k),y+.055*math.sin(a+k),zz+.13),.004,'c3a66a',n=3)
    else:
        n={73:28,74:7,78:16,81:10}[i];radius={73:.44,74:.24,78:.25,81:.22}[i]
        for j in range(n):
            a=j*2.4;r=radius*math.sqrt((j+.4)/n);x=r*math.cos(a);y=r*math.sin(a)
            h={73:.69,74:1.03,78:.50,81:.78}[i]*rng.uniform(.72,1.04)
            rod(w,(x,y,.015),(x+.045,y,h),.012 if i!=74 else .017,'7b8951',.007,5)
            if i==81:
                for k in (-1,0,1):leaf(w,x,y,0,a+k,.22,.039,h,'749359')
                flower(w,x+.045,y,h,.12,'e3bc3e',3);flower(w,x+.045,y,h+.024,.080,'eed669',3)
            else:
                for k in range(7):
                    v=k/8;length={73:.10,74:.24,78:.13}[i]*(1-.50*v)
                    leaf(w,x+.045*v,y,h*v*.85,a+k*2.43,length,length*(.13 if i==73 else .34),length*.44,['7b966a','889c6d','9da780'] if i!=74 else ['739368','87a077'])
                if i==73:flower(w,x+.045,y,h,.063,'8aaacb')
                if i==74:
                    for k in range(6):
                        b=k*2.4;xx=x+.045+.12*math.cos(b);yy=y+.12*math.sin(b)
                        rod(w,(x+.04,y,h-.2),(xx,yy,h+.02),.009,'869052',n=4);flower(w,xx,yy,h+.02,.067,'dac542',5)
                if i==78:
                    for k in range(4):flower(w,x+.045,y,h+k*.026,.048-.005*k,'9a88a8',5)
