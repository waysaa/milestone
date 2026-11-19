"""Street furniture, vessels and shop fittings for the medieval expansion, in metres."""
from contextlib import contextmanager
from architecture import *
from transport import barrel,sack,ring_y

BLUE='426989'
MADDER='ad5849'
FLAX='d6c49a'
LEAF='71844f'

@contextmanager
def placed(w,x=0,y=0,z=0,angle=0,scale=1):
    first=len(w.verts)
    yield
    co,si=math.cos(angle),math.sin(angle)
    for j in range(first,len(w.verts)):
        a,b,c=w.verts[j]
        w.verts[j]=(x+scale*(a*co-b*si),y+scale*(a*si+b*co),z+scale*c)

def table(w,x,y,width=1.55,depth=.70,h=.83):
    for u in (-1,1):
        for v in (-1,1):
            box(w,x+u*(width/2-.09),y+v*(depth/2-.08),h/2,.105,.105,h,OAK[0])
    for i in range(4):
        box(w,x,y+(i-1.5)*depth/4,h,width,depth/4-.012,.10,OAK,.014)
    box(w,x,y,h*.37,width-.15,.09,.09,OAK[2])

def bowl(w,x,y,z,r,h,col=BRICK[1]):
    rings=[(z,.46*r),(z+h*.13,.58*r),(z+h*.86,r),(z+h,1.01*r),(z+h,.88*r),(z+h*.24,.46*r)]
    n=18;vs=[(x+rr*math.cos(TAU*j/n),y+rr*math.sin(TAU*j/n),zz) for zz,rr in rings for j in range(n)]
    fs=[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(len(rings)-1) for i in range(n)]
    w.mesh(vs,fs+[tuple(range(5*n,6*n))],col)

def pot(w,x,y,z,r,h,col=BRICK[1]):
    loft(w,[(x,y,z+t*h,r*s,r*s) for t,s in [(0,.56),(.13,.83),(.43,1),(.72,.87),(.84,.55),(.94,.51),(1,.63)]],col,16)
    loft(w,[(x,y,z+h+.002,.48*r,.48*r),(x,y,z+h+.011,.48*r,.48*r)],DARK,16)

def basket(w,x,y,z,r=.32,h=.38):
    bowl(w,x,y,z,r,h,'b38a55')
    for i in range(4):
        rr=r*(.59+.12*i)
        loft(w,[(x,y,z+h*(.19+.21*i),rr,rr),(x,y,z+h*(.23+.21*i),rr,rr)],'c6a16a',16)
    bend(w,[(x+r*.91*math.cos(i*math.pi/10),y,z+h*(1+.72*math.sin(i*math.pi/10))) for i in range(11)],.021,OAK[2],7)

def plank_floor(w,x,y,z,dx,dy):
    count=max(3,round(dx/.27))
    for i in range(count):
        box(w,x-dx/2+(i+.5)*dx/count,y,z,dx/count-.013,dy,.09,OAK,.013)

def wheel(w,x,y,z,r,water=False):
    ring_y(w,x,y,z,r,r*.83,.15 if water else .095,OAK[1],24)
    for i in range(10):
        a=TAU*i/10;u=math.cos(a);v=math.sin(a)
        rod(w,(x,y,z),(x+r*.9*u,y,z+r*.9*v),r*.045,OAK[2],n=6)
        if water:
            rod(w,(x+r*u,y-.24,z+r*v),(x+r*u,y+.24,z+r*v),.13,OAK,n=4)
    rod(w,(x,y-.13,z),(x,y+.13,z),r*.15,OAK[0],n=10)

def rail(w,x,y,dx,dy,h=.95):
    length=math.hypot(dx,dy);n=max(1,round(length/1.8))
    for j in range(n+1):
        box(w,x+j*dx/n,y+j*dy/n,h/2,.13,.13,h,OAK)
    for z in (h*.45,h*.92):rod(w,(x,y,z),(x+dx,y+dy,z),.067,OAK[1],n=4)

def cloth(w,x,y,z,width,drop,col=BLUE):
    vs=[]
    for j in range(11):
        u=j/10;pleat=.049*math.cos(j*2.1)
        vs.extend([(x+u*width,y,z-.045*math.sin(math.pi*u)),(x+u*width,y+pleat,z-drop+.055*math.cos(j*1.3))])
    for j in range(10):
        f=(2*j,2*j+2,2*j+3,2*j+1)
        w.mesh([vs[k] for k in f],[(0,1,2,3),(3,2,1,0)],col)

def balance(w,x,y,z,width=.95):
    rod(w,(x-width/2,y,z),(x+width/2,y,z),.028,IRON)
    for sign in (-1,1):
        u=x+sign*width*.47
        for a in range(3):
            angle=a*TAU/3
            rod(w,(u,y,z),(u+.18*math.cos(angle),y+.18*math.sin(angle),z-.35),.009,IRON,n=5)
        bowl(w,u,y,z-.43,.19,.09,GOLD)

def lantern(w,x,y,z):
    box(w,x,y,z,.23,.20,.31,'efbc73')
    for dx in (-.113,.113):
        for dy in (-.098,.098):box(w,x+dx,y+dy,z,.024,.024,.34,IRON)
    for h in (-.16,.16):box(w,x,y,z+h,.26,.23,.04,IRON)
    loft(w,[(x,y,z+.18,.18,.16),(x,y,z+.28,.04,.04)],IRON,4,phase=math.pi/4)

def frame(w,x,y,length=3,h=1.62):
    for u in (-length/2,length/2):
        box(w,x+u,y,h/2,.12,.14,h,OAK[0])
        box(w,x+u,y,.07,.17,.80,.14,OAK[1])
    for z in (.30,h-.08):box(w,x,y,z,length+.18,.11,.095,OAK[2])

def fixture(w,i):
    if i==38:
        for x in (-.69,.69):
            box(w,x,0,.34,1.36,.88,.68,STONE[1],.08)
            box(w,x,0,.686,1.13,.64,.023,'6d9898')
            for y in (-.40,.40):box(w,x,y,.73,1.34,.10,.14,STONE[2])
            for dx in (-.62,.62):box(w,x+dx,0,.73,.11,.84,.14,STONE[2])
        rod(w,(0,.42,.74),(0,.15,.74),.064,'826a4a')
    elif i==39:
        for x in (-1.06,1.06):box(w,x,0,1.2,.17,.22,2.4,OAK);box(w,x,0,.12,.42,.73,.24,STONE[1])
        box(w,0,0,2.38,2.4,.24,.2,OAK[1]);rod(w,(0,0,2.35),(0,0,1.94),.025,IRON)
        balance(w,0,0,1.94,1.47)
    elif i==40:
        for j in range(17):
            a=j*TAU/17
            with placed(w,.85*math.cos(a),.85*math.sin(a),angle=a):box(w,0,0,.42,.23,.34,.84,STONE)
        for x in (-.99,.99):box(w,x,0,1.28,.14,.18,2.56,OAK)
        rod(w,(-1.10,0,2.42),(1.16,0,2.42),.13,OAK[2]);rod(w,(0,0,2.37),(0,0,.6),.018,FLAX)
        rod(w,(1.13,0,2.42),(1.13,.26,2.17),.04,IRON);bowl(w,0,0,.36,.23,.32,OAK[1])
    elif i==41:
        box(w,0,0,.03,2,1.2,.06,DARK)
        for y in (-.53,.53):box(w,0,y,.085,2,.17,.13,STONE)
        for j in range(11):box(w,-.86+.173*j,0,.115,.105,.95,.09,OAK)
    elif i==42:
        for x in (-.66,.66):box(w,x,0,.96,.13,.14,1.92,OAK[0])
        box(w,0,0,1.39,1.48,.095,.95,OAK[2]);roof(w,0,0,1.91,.54,1.7,.16,SLATE,False)
        for j in range(3):
            x=-.46+j*.42;box(w,x,-.059,1.37+.04*j,.33,.026,.49-j*.035,FLAX)
            oval(w,(x+.08,-.079,1.22+.04*j),(.036,.012,.038),MADDER,8)
    elif i==43:
        table(w,0,0,1.82,.61,1.40)
        for j in (-.56,0,.56):basket(w,j,-.22,.77,.22,.36)
    elif i==44:
        box(w,0,0,1.1,.18,.18,2.2,OAK[0])
        for sign,z in [(-1,1.91),(1,1.59)]:
            with placed(w,0,0,angle=sign*.35):extrude(w,[(0,z-.12),(sign*.85,z-.12),(sign, z),(sign*.85,z+.12),(0,z+.12)],-.09,.09,OAK[2])
        loft(w,[(0,0,2.17,.17,.17),(0,0,2.31,.025,.025)],SLATE[1],4)
    elif i==45:
        table(w,0,0,2.15,.71)
        for x in (-1.07,1.07):
            box(w,x,.28,1.05,.075,.075,2.10,OAK);rod(w,(x,.28,1.52),(x,-.85,2),.045,OAK)
        for j in range(8):
            a=-1.18+j*.295;v=[(a,.48,2.3),(a+.295,.48,2.3),(a+.295,-.92,2.01),(a,-.92,2.01)]
            w.mesh(v,[(0,1,2,3),(3,2,1,0)],BLUE if j%2 else FLAX)
    elif i==46:
        for x in (-1.32,1.32):loft(w,[(x,0,0,.24,.43),(x,0,.21,.23,.36),(x+.05,.04,.48,.14,.14)],STONE[0],9)
