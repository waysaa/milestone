from artisans import *
from riverfront import paving
from herbarium import plant

def ground(w,dx,dy,c='ac9f7d'):
    box(w,0,0,.013,dx,dy,.068,c,.03)

def net(w,x,y,z,width,height):
    for j in range(15):
        u=x+width*j/14
        bend(w,[(u,y+.055*math.sin(k*.7+j*.31),z+height*k/6-.07*math.sin(j*math.pi/14)) for k in range(7)],.009,'806b4e',4)
    for k in range(7):
        bend(w,[(x+width*j/14,y+.055*math.sin(k*.7+j*.31),z+height*k/6-.07*math.sin(j*math.pi/14)) for j in range(15)],.009,'806b4e',4)

def stacks(w,x,y,n=3):
    for j in range(n):
        for k in range(n-j):
            sack(w,x+(k-(n-j-1)/2)*.56,y,.12+j*.28,(.29,.33,.30))

def fruit(w,x,y,z,col='ba6748'):
    basket(w,x,y,z,.36,.32)
    for j in range(11):
        a=j*2.4;r=.22*math.sqrt(j/11)
        oval(w,(x+r*math.cos(a),y+r*math.sin(a),z+.32+.08*(1-r/.22)),(.09,.085,.085),col,8)

def planks(w,x,y,dx=2.8):
    for j in range(5):
        for k in range(4):
            box(w,x+(j%2)*.09,y+(k-1.5)*.23,.16+j*.13,dx-.12*(j%3),.21,.12,OAK)

def pier(w,length=4.6,depth=1.5):
    for u in (-.43,0,.43):
        for v in (-.39,.39):
            rod(w,(u*length,v*depth,-.18),(u*length,v*depth,.66),.105,OAK[0],n=10)
    plank_floor(w,0,0,.53,length,depth)

def scene_asset(w,i):
    if i==83:
        ground(w,13,8,'bbac8c')
        for x in (-1.35,1.35):
            for j in range(15):box(w,x+.09*math.sin(j*.35),-3.60+j*.51,.057,.20,.54,.019,'a99977')
        rail(w,3.3,-3.2,0,5.8);table(w,4.55,2.65,1.62,.75,.86)
        for x in (-5.8,-3.3):barrel(w,x,2.80,.05,.36,.87)
    elif i==84:
        ground(w,7,5,'b5aa8e');plank_floor(w,-2.20,.69,.11,1.89,2.46)
        stacks(w,-2.19,.75,3);plank_floor(w,2.19,.91,.11,1.75,1.9);stacks(w,2.19,.95,2)
    elif i==85:
        paving(w,0,0,8,3.4,['c5b8a1','d3c6aa','c9bea8'],.57)
        table(w,2.62,.98,2,.69,.68);table(w,-2.69,.99,1.59,.63,.80)
        for x in (-3.15,-2.75,-2.36):oval(w,(x,.99,.92),(.20,.14,.105),'c38d50',9)
    elif i==86:
        ground(w,12,8,'94a477')
        for x,y,col in [(-3.3,1.9,BLUE),(.7,1.9,'688ba0'),(3.48,-1.49,'4e748c')]:
            frame(w,x,y,3.0,1.77);cloth(w,x-1.34,y-.05,1.64,2.68,1.10,col)
    elif i==87:
        with placed(w,0,0):pier(w,6.4,1.82)
        for k in range(3):
            box(w,0,1.14+.47*k,.12+.12*k,6.68,.60,.24+.15*k,STONE[1])
        rail(w,-3.05,2.72,2.1,0);rail(w,1.61,2.72,1.5,0)
    elif i==88:
        paving(w,0,0,6,5,['c7bba4','d2c3a3','c3b298'],.58)
        with placed(w,-1.09,.77):fixture(w,45)
        for j in range(6):fruit(w,-2.12+j*.71,-.24,.07,['caa04a','ae6551','a49054'][j%3])
    elif i==89:
        for j in range(4):
            box(w,0,-1.4+j*.7,.11+j*.11,6,.74,.22+j*.22,STONE)
        for x in (-1.8,1.15):box(w,x,-1.56,.30,.87,.8,.11,OAK[2]);basket(w,x,.84,.92)
    elif i==90:
        ground(w,10,7)
        for x in (-2.85,2.65):
            for y in (-1.73,1.59):planks(w,x,y,3.69)
    elif i==91:
        ground(w,9,8,'c3b48c')
        for x in (-2.16,2.16):
            for y in (-1.67,1.67):
                box(w,x,y,.09,3.22,2.52,.16,'8b765b')
                for sign in (-1,1):box(w,x,y+sign*1.26,.16,3.27,.12,.27,OAK[1]);box(w,x+sign*1.6,y,.16,.12,2.44,.27,OAK[1])
                for j in range(10):
                    a=j*2.4;xx=x+1.22*math.cos(a)*math.sqrt(j/10);yy=y+.9*math.sin(a)*math.sqrt(j/10)
                    for k in range(9):leaf(w,xx,yy,.20,k*2.4,.28,.079,.21,['83926e','6d8159'])
        for x in (-2.75,0,2.75):arch(w,x,3.72,0,1.16,1.51,.84,2.71,.39,.17)
    elif i==92:
        ground(w,7,6)
        for x in (-1.34,1.34):box(w,x,.23,1.46,.28,.30,2.92,OAK[0])
        box(w,0,.23,2.74,3.26,.37,.32,OAK);box(w,0,.23,.55,2.3,1.46,.25,OAK)
        for j in range(6):loft(w,[(0,.23,.7+j*.12,.72,.55),(0,.23,.8+j*.12,.72,.55)],'a58a51',16)
        rod(w,(0,.23,1.43),(0,.23,2.78),.14,OAK[1]);box(w,-.73,.23,1.59,3.18,.22,.21,OAK[2])
        fruit(w,-2.4,-.81,.05);barrel(w,1.96,-.51,.05,.37,.80)
    elif i==93:
        ground(w,8,5,'a7ab80');frame(w,0,.82,3.26,1.47);net(w,-1.51,.78,.38,3.02,1.01)
        table(w,-.87,-.18,.81,.42,.45);basket(w,1.55,-.22,.05)
    elif i==94:
        ground(w,13,10,'b6a585')
        for j in range(56):
            a=TAU*j/56
            with placed(w,4.11*math.cos(a),3.76*math.sin(a),.052,a):box(w,0,0,.005,.16,.43,.012,'a8997b')
        with placed(w,-4.43,3.86):fixture(w,38)
        rail(w,2.4,4.3,3.2,0,1.13)
        for y in (-3,0,3):box(w,6,y,.63,.16,.17,1.26,OAK)

def task_asset(w,i,root):
    from performances import compose
    compose(w,i,root)
