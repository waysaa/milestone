"""Five ancient-town design studies. Run inside Blender's Python."""
import bpy, math, random, json, sys, collections, os
from mathutils import Vector
from pathlib import Path
from math import sin,cos,pi,sqrt
ROOT=Path(__file__).resolve().parents[2]
random.seed(1414)
TAU=2*pi
def rgb(h):
    return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)/255>.04045 else int(h[i:i+2],16)/255/12.92 for i in (0,2,4))
def tint(col,k=1):
    if isinstance(col,str): col=rgb(col)
    return tuple(x*k for x in col)
def choice(seq): return random.choice(seq)
wood='a4482e'; heart='853b27'; red='b85b36'; bind='f0c690'; reed='d6a13e'; gold='dfa439'; olive='827437'; ivory='e8c397'
parts={};group='body'
def section(name):
    global group
    group=name
def mesh(verts,faces,colors):
    vs,fs,cs=parts.setdefault(group,([],[],[]));n=len(vs)
    vs.extend(verts)
    for face,c in zip(faces,colors):
        fs.append(tuple(n+i for i in face));cs.append(tint(c))
def face(points,c):
    mesh(points,[tuple(range(len(points)))],[c])
def loft(rings,col,variation=.0,bottom=True,top=True):
    n=len(rings[0]);v=[p for ring in rings for p in ring];fs=[];cs=[]
    if bottom: fs.append(tuple(reversed(range(n))));cs.append(col(0,0) if callable(col) else col)
    for j in range(len(rings)-1):
        for i in range(n):
            k=(i+1)%n
            fs.append((j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i))
            c=col(j,i) if callable(col) else col
            cs.append(tint(c,1+random.uniform(-variation,variation)))
    if top: fs.append(tuple(range(len(v)-n,len(v))));cs.append(col(len(rings)-2,0) if callable(col) else col)
    mesh(v,fs,cs)
def rect(w,d,ch=.0):
    x=w/2;y=d/2;c=min(ch,x*.6,y*.6)
    if not c:return [(-x,-y),(x,-y),(x,y),(-x,y)]
    return [(-x+c,-y),(x-c,-y),(x,-y+c),(x,y-c),(x-c,y),(-x+c,y),(-x,y-c),(-x,-y+c)]
def box(x,y,z,w,d,h,c,ch=0):
    p=rect(w,d,ch)
    loft([[(x+a,y+b,z+dz) for a,b in p] for dz in (-h/2,h/2)],c,.018)
def beam(a,b,w,d,c,bevel=.012):
    a,b=Vector(a),Vector(b);axis=(b-a).normalized()
    ref=Vector((0,1,0)) if abs(axis.y)<.85 else Vector((0,0,1))
    u=ref.cross(axis).normalized();v=axis.cross(u)
    loft([[tuple(o+u*x+v*y) for x,y in rect(w,d,bevel)] for o in (a,b)],c,.025)
def band(a,b,f,w,d,length,c=bind):
    a,b=Vector(a),Vector(b);mid=a.lerp(b,f);o=(b-a).normalized()*(length/2);beam(mid-o,mid+o,w,d,c)
def timber(a,b,w,d,bindings=(),c=wood):
    beam(a,b,w,d,c)
    for f in bindings:band(a,b,f,w+.035,d+.035,.105 if w<.2 else .13)
def ring(cx,cy,z,r,n,sy=1,rot=0):
    return [(cx+r*cos(i*TAU/n+rot),cy+r*sy*sin(i*TAU/n+rot),z) for i in range(n)]
def pot(x,y,z,r,h,base,profile=None):
    profile=profile or [(0,.54),(.13,.72),(.30,.96),(.63,1),(.80,.88),(.87,.62),(.94,.64),(1,.65)]
    n=12; ang=.13
    rings=[ring(x,y,z+v*h,u*r,n,1,ang) for v,u in profile]
    rim=profile[-1][1];rings.extend([ring(x,y,z+h,(rim-.16)*r,n,1,ang),ring(x,y,z+.78*h,(rim-.18)*r,n,1,ang),ring(x,y,z+.57*h,.31*r,n,1,ang)])
    def color(j,i):
        return tint(base,(.94 if j<2 else 1.0) if j<len(profile)-1 else [1.12,.59,.41][j-len(profile)+1])
    loft(rings,color,.029)
def stone(x,y,z,rx,ry,h,c='988987',n=8):
    rr=[random.uniform(.85,1.1) for _ in range(n)];a=.19
    loft([[(x+rx*s*rr[i]*cos(a+i*TAU/n),y+ry*s*rr[i]*sin(a+i*TAU/n),z+k*h) for i in range(n)] for k,s in [(0,.88),(.17,1),(.76,.97),(1,.72)]],c,.09)
def fork(x,y,z,size=.16):
    profile=[(-.40,0),(.40,0),(.40,.37),(.84,.37),(.84,.86),(1.28,.86),(1.28,1.65),(.62,1.65),(.62,1.18),(.23,1.18),(.23,.78),(-.23,.78),(-.23,1.17),(-.61,1.17),(-.61,1.58),(-1.23,1.58),(-1.23,.84),(-.80,.84),(-.80,.40),(-.40,.40)]
    front=[(x+a*size,y-.46*size,z+b*size) for a,b in profile];rear=[(a,y+.46*size,c) for a,_,c in front]
    face(front,wood);face(rear[::-1],wood)
    for i in range(len(front)):
        j=(i+1)%len(front);face([front[i],rear[i],rear[j],front[j]],tint(wood,1.04 if i%3 else .95))
def grass(x,y):
    for dx,dy,dz in [(-.06,0,.14),(.015,.015,.22),(.07,-.01,.11)]:
        beam((x+dx,y+dy,.008),(x+dx*1.6,y+dy+.01,dz),.038,.055,choice(['96913d','aea34b','817c35']),.003)
def shelter():
    section('01 • Open woven shell')
    n=36;ang0=-pi/2+TAU/n*.5
    levels=[(0,1.19),(.48,1.13),(.58,1.115),(.68,1.10),(.78,1.08),(1.24,1.01),(1.4,.99)]
    for i in range(n):
        a,b=[ang0+(i+k)*TAU/n for k in (0,1)]
        if sin((a+b)/2)<-.86:continue
        rings=[[(r*cos(t),r*sin(t),z) for t in (a,b)] for z,r in levels]
        for j in range(len(rings)-1):
            c='d7a348' if j in (1,2,3) and (i+j)%2==0 else olive
            face([*rings[j],*reversed(rings[j+1])],tint(c,.94+.035*(i%4)))
        # Thick jamb cut and inner surface keep the doorway open from every side.
        ir=[[(x*.94,y*.94,z) for x,y,z in r] for r in rings]
        for j in range(len(rings)-1):
            face([*reversed(ir[j]),*ir[j+1]],'75633b')
        for k in (0,1):
            face([rings[0][k],rings[-1][k],ir[-1][k],ir[0][k]],'856b3f')
    section('01b • Deep jambs and earthen threshold')
    for side in (-1,1):
        x=.45*side
        face([(x,-1.26,.015),(x,-.85,.015),(x,-.85,1.28),(x,-1.26,1.28)],'845439')
        face([(x,-1.26,1.28),(.58*side,-.95,1.29),(.60*side,-.99,.015),(x,-1.26,.015)],'8c713b')
    section('02 • Twin courses of split reed')
    for idx,(r,zt,r2,high,n) in enumerate([(1.37,1.27,.71,.47,40),(.96,1.69,.155,.47,32)]):
        loft([ring(0,0,zt+.025,r*.98,n),ring(0,0,zt+high,r2*.97,n)],'a48031',.028)
        for i in range(n):
            a=TAU*i/n-.023;b=TAU*(i+1)/n-.023
            zz=zt+random.uniform(-.024,.024);rr=r+random.uniform(-.023,.018)
            frac=choice([.21,.28,.35,.42]);k=1-frac
            def pair(rad,z):return [(rad*cos(t),rad*sin(t),z) for t in (a,b)]
            lip=pair(rr,zz);toe=pair(rr,zz+.105);mid=pair(rr*k+r2*frac,zz+.105+(high-.105)*frac);ridge=pair(r2,zt+high+.035)
            straw=choice(['e5ac43','e9ae43','daa13a','e1a63b','e7b34f'])
            face([*toe,*reversed(mid)],straw);face([*mid,*reversed(ridge)],choice(['ae7f2e','ba8c34','ba8d32','c19236']))
            face([*lip,*reversed(toe)],tint(straw,.85));inside=pair(rr-.15,zz+.012);face([*inside,*reversed(lip)],'a47731')
            for q in (0,1):
                face([lip[q],toe[q],ridge[q],(ridge[q][0],ridge[q][1],ridge[q][2]-.045)],tint(straw,.87))
    section('03 • Redwood ribs and lintel')
    for ang in [-pi/2-.68,-pi/2+.68,pi/2-.68,pi/2+.68]:
        def pt(r,z):return (r*cos(ang),r*sin(ang),z)
        timber(pt(1.26,.01),pt(1.35,1.37),.145,.155,[.45])
        timber(pt(1.35,1.37),pt(.92,1.81),.16,.16)
        timber(pt(.92,1.81),pt(.115,2.22),.145,.15,[.23])
    for x in (-.44,.44):timber((x,-1.255,.005),(x,-1.255,1.275),.145,.16,[.14] if x<0 else [])
    timber((-.63,-1.34,1.315),(.63,-1.34,1.315),.16,.16,[.11,.89],red)
    loft([ring(0,0,z,r,12) for r,z in [(.20,2.17),(.20,2.28)]],bind)
    fork(0,0,2.25,.19)
    section('04 • Hearth floor, jar and hillside stones')
    loft([ring(0,0,z,r,28) for z,r in [(0,1.14),(.025,1.14)]],'927044')
    for x,y,w in [(-.15,-1.06,.16),(.14,-1.06,.11),(.22,-.94,.09),(-.27,-1.01,.07)]:
        box(x,y,.027,w,w*.76,.004,'a38053')
    pot(.84,-1.10,.003,.235,.46,'b75d38')
    for x,y in [(-.84,-.91),(-1.14,-.51),(1.09,-.65),(.62,.99)]:
        stone(x,y,0,.118,.095,.12);stone(x+.095,y-.052,0,.069,.06,.07);grass(x-.10,y-.042)
def pottery():
    section('01 • Three forked uprights')
    posts=[(-1.13,-.46,2.18),(.40,.94,1.77),(1.14,-.43,1.47)]
    for k,(x,y,z) in enumerate(posts):
        a=(x+.035*(k-1),y-.02,.005);b=(x,y,z+.09)
        timber(a,b,.125,.14,[],wood)
        if k==0:band(a,b,.65,.175,.181,.12)
        band(a,b,.97,.166,.177,.12);fork(x,y,z+.075,.12)
    section('02 • Suspended hide')
    # Pixel cut edge follows the triangular hide. The heightfield sags between pegged corners.
    # Backstay on the tall fork spreads the hide into a broad, tilted sail.
    timber((-1.135,-.43,1.80),(-1.04,.66,2.13),.076,.080,[.93],heart)
    # Model a contiguous faceted textile. Broad patches follow tension from the high back corner.
    # Front edge rises in the middle; the left edge is gathered down against the mast.
    def cloth(u,v):
        left=Vector((-1.14+.10*v,-.48+1.14*v,1.47+.69*v))
        end=Vector((1.14-.74*v,-.43+1.37*v,1.47+.30*v))
        p=left.lerp(end,u);p.y+=.08*sin(pi*u)*(1-v)
        p.z+=.17*sin(pi*u)*(1-v)-.105*sin(pi*v)*sin(pi*u)
        return p
    nu,nv=23,12
    for i in range(nu):
        for j in range(nv):
            u=i/nu;v=j/nv;u1=(i+1)/nu;v1=(j+1)/nv
            q=[cloth(u,v),cloth(u1,v),cloth(u1,v1),cloth(u,v1)]
            # Same corners on neighbours keep the sheet watertight.
            for pt in q:
                pt.z=round(pt.z/.024)*.024
            mark=(v-.13*sin(5*u)+.34*u)
            col='f2cf92' if mark<.21 or .53<mark<.66 else ('e8bf81' if mark<.87 else 'dcb37a')
            face(q,col);down=Vector((0,0,-.046));face([p+down for p in q[::-1]],'cea36c')
            for k,outer in enumerate([j==0,i==nu-1,j==nv-1,i==0]):
                if outer:
                    a=q[k];b=q[(k+1)%4];face([a+down,b+down,b,a],'d9ad73')
    section('03 • Low open display shelves')
    a=Vector((.4,.9,0));b=Vector((1.14,-.43,0));axis=(b-a).normalized();cross=Vector((-axis.y,axis.x,0))
    for z in (.42,.88):
        for j in (-1,0,1):
            shift=cross*(j*.092)+Vector((0,0,z));beam(a+shift,b+shift,.09,.074,choice([red,wood,heart]))
        for end in (a,b):box(end.x,end.y,z-.01,.158,.177,.096,bind)
    for f,z,r,h,c in [(.25,.917,.173,.282,'b65832'),(.65,.917,.122,.197,'d79758'),(.43,.457,.172,.225,'936637')]:
        p=a.lerp(b,f);pot(p.x,p.y,z,r,h,c)
    section('04 • Faceted work stone and hand-built wares')
    x,y=-.33,-.26;n=18;rr=[random.uniform(.91,1.07) for _ in range(n)]
    def shelf_ring(z,s):
        return [(x+.86*s*r*cos(i*TAU/n),y+.56*s*r*sin(i*TAU/n),z) for i,r in enumerate(rr)]
    loft([shelf_ring(0,.91),shelf_ring(.06,1),shelf_ring(.27,1),shelf_ring(.31,.94)],'91888d',.065)
    for px,py,sz in [(-.78,-.52,.082),(-.68,-.54,.064),(-.34,-.69,.085),(.16,-.47,.075),(-.80,-.08,.07)]:
        box(px,py,.312,sz,sz*.82,.005,'ab9a90')
    pot(-.80,-.32,.312,.214,.193,'c57c45',[(0,.53),(.16,.68),(.67,1),(.93,1),(1,.95)])
    pot(-.32,-.115,.312,.264,.447,'b95e37')
    pot(.065,-.40,.312,.145,.226,'d08a50')

def granary():
    section('01 • Nine stone shoes, stilts and deck')
    for x in (-1.52,0,1.52):
        for y in (-.96,0,.96):
            box(x,y,.118,.30,.32,.235,'938987',.032)
            timber((x,y,.20),(x,y,1.82),.146,.155,[],wood)
    for y in (-.96,0,.96):beam((-1.60,y,.61),(1.6,y,.61),.16,.18,heart)
    for i in range(21):
        box(-1.52+i*.151,0,.717,.147,2.04,.084,choice(['a55031','a85736','9a4b31']))
    section('02 • Woven ivory panels with olive checks')
    # Each rectangular infill has its own continuous outer and inner shell.
    for x in (-1.23,1.23):
        box(x,0,1.265,.65,1.932,1.00,ivory)
    for x in (-.72,.72):
        box(x,0,1.265,.52,1.94,1.00,ivory)
    box(0,.78,1.265,1.05,.38,1.00,'d6b589')
    for side in (-1,1):
        for axis in (0,1):
            count=24 if axis==0 else 16
            length=3.05 if axis==0 else 1.93
            for i in range(count):
                u=length*((i+.5)/count-.5)
                if axis==0 and side<0 and abs(u)<.49:continue
                for row in range(3):
                    if (row+i)%2:continue
                    z=1.15+.079*row
                    if axis==0:box(u,side*(.973 if side<0 or abs(u)>.49 else .974),z,length/count+.001,.012,.076,'938346')
                    else:box(side*1.558,u,z,.012,length/count+.001,.076,'938346')
    for x in (-1.52,-.50,.50,1.52):
        for y in (-.995,.995):
            timber((x,y,.66),(x,y,1.81),.125,.142,[.10],wood)
    for x in (-1.555,1.555):
        timber((x,0,.64),(x,0,1.78),.13,.13,[.12])
        beam((x,-1.01,.725),(x,1.01,.725),.126,.11,wood)
    for x1,x2 in [(-1.59,-.48),(.48,1.59)]:
        beam((x1,-1.005,.73),(x2,-1.005,.73),.11,.13,wood)
    section('03 • Four stepped courses of hipped thatch')
    for layer,(w,d,z,sw,sd,rise) in enumerate([(3.65,2.62,1.68,2.68,1.85,.26),(2.95,2.08,1.96,2.03,1.35,.24),(2.30,1.60,2.215,1.32,.82,.23),(1.55,1.02,2.455,.23,.16,.29)]):
        low=rect(w,d);high=rect(sw,sd)
        loft([[(x*.983,y*.983,z) for x,y in low],[(x*.983,y*.983,z+.065) for x,y in low],[(x,y,z+rise+.046) for x,y in high]],'ae8733',.025)
        for k in range(4):
            a,b=[Vector((*low[j%4],z+.067)) for j in (k,k+1)]
            c,e=[Vector((*high[j%4],z+rise+.05)) for j in (k,k+1)]
            n=max(4,round((a-b).length/.19))
            for i in range(n):
                l=a.lerp(b,i/n);r=a.lerp(b,(i+1)/n);tl=c.lerp(e,i/n);tr=c.lerp(e,(i+1)/n)
                off=Vector((0,0,random.uniform(.004,.020)));l+=off;r+=off
                st=choice([.26,.38,.49,.56]);ml=l.lerp(tl,st);mr=r.lerp(tr,st);tail=Vector((0,0,-random.uniform(.08,.098)))
                col=choice(['daa03a','e6aa42','e5b048','dca639','eab24d'])
                face([l,r,mr,ml],col);face([ml,mr,tr,tl],choice(['a78331','af8737','ae8935']))
                face([l+tail,r+tail,r,l],tint(col,.82))
                face([l,l+tail,tl],tint(col,.85));face([r+tail,r,tr],tint(col,.85))
    # Crown timber descends the front and back of the uppermost hip.
    for sign in (-1,1):
        timber((0,sign*.505,2.535),(0,sign*.071,2.786),.099,.105,[.67],red)
    box(0,0,2.744,.29,.24,.095,bind,.014);fork(0,0,2.77,.14)
    section('04 • Loading porch and steps')
    for x in (-.53,.53):
        box(x,-1.53,.11,.27,.29,.22,'948783',.02)
        timber((x,-1.53,.20),(x,-1.53,1.64),.13,.14,[.35,.59])
        for z in (.86,1.08):beam((x,-1.55,z),(x,-.96,z),.070,.083,wood)
    for j in range(6):
        box(0,-1.56+j*.108,.72,1.14,.105,.09,choice([wood,red,'ad5937']))
    for i in range(8):
        x=(i-3.5)*.153
        box(x,-1.35,1.755,.151,.86,.088,choice([wood,red,'ac5131']))
    for x in (-.53,.53):timber((x,-1.81,1.735),(x,-.905,1.75),.123,.132,[.12,.85],wood)
    for x in (-.414,.414):
        timber((x,-2.21,.082),(x,-1.57,.74),.115,.14,[.05],red)
    for i in range(5):
        f=(i+.5)/5;z=.07+f*.62;y=-2.215+f*.66
        box(0,y,z,.807,.147,.067,choice([wood,red,'b15b37']),.007)
class Sculpture:
    def __init__(self):
        self.cells={}
    def solid(self,bounds,contains,color):
        import itertools
        for xyz in itertools.product(*(range(math.floor(a),math.ceil(b)+1) for a,b in bounds)):
            if contains(*xyz):
                self.cells[xyz]=color(*xyz) if callable(color) else color
    def ell(self,center,radii,col,p=2.7):
        self.solid([(a-r,a+r) for a,r in zip(center,radii)],lambda *pt:sum(abs((v-a)/r)**p for v,a,r in zip(pt,center,radii))<=1,col)
    def block(self,a,b,c):
        self.solid(list(zip(a,b)),lambda *p:all(l<=x<=r for x,l,r in zip(p,a,b)),c)
    def shape(self,levels,col,p=3):
        # Cross sections (height, x, y, x radius, y radius) let contours shift at knees, neck and hips.
        for i in range(len(levels)-1):
            lo,hi=levels[i:i+2]
            for z in range(lo[0],hi[0]+1):
                f=(z-lo[0])/(hi[0]-lo[0]);x,y,rx,ry=[a+(b-a)*f for a,b in zip(lo[1:],hi[1:])]
                self.solid([(x-rx,x+rx),(y-ry,y+ry),(z,z)],lambda a,b,h:abs((a-x)/rx)**p+abs((b-y)/ry)**p<=1,col)
    def bake(self,scale,max_span=100000):
        # Only exterior cell faces are emitted. Greedy rectangles share the same color.
        for axis in range(3):
            u=(axis+1)%3;v=(axis+2)%3
            for s in (-1,1):
                slices=collections.defaultdict(dict)
                for pt,c in self.cells.items():
                    near=list(pt);near[axis]+=s
                    if tuple(near) not in self.cells:slices[pt[axis]][pt[u],pt[v]]=c
                for coord,grid in slices.items():
                    for x,y in sorted(list(grid),key=lambda xy:(xy[1],xy[0])):
                        if (x,y) not in grid:continue
                        c=grid[x,y];w=h=1
                        while w<max_span and grid.get((x+w,y))==c:w+=1
                        while h<max_span and all(grid.get((k,y+h))==c for k in range(x,x+w)):h+=1
                        for i in range(x,x+w):
                            for j in range(y,y+h):del grid[i,j]
                        points=[]
                        for a,b in [(x,y),(x+w,y),(x+w,y+h),(x,y+h)]:
                            q=[0,0,0];q[axis]=coord+s*.5;q[u]=a-.5;q[v]=b-.5;q[2]+=.5
                            points.append(tuple(k*scale for k in q))
                        face(points if s>0 else points[::-1],c)
def person(style=None):
    # Closed sculpted pieces can bend at the shoulder and hip without pulling on the hem.
    st = style or {}
    legs={s:Sculpture() for s in (-1,1)}
    arms={s:Sculpture() for s in (-1,1)}
    torso=Sculpture();head=Sculpture()
    skin=st.get('skin','ce8f5d')
    skinlight=st.get('skinlight','dba06d')
    hair=st.get('hair','50301f')
    hair_hi=st.get('hair_hi','694228')
    fabric=st.get('fabric','85813e')
    fabric2=st.get('fabric2','a3984d')
    hem=st.get('hem','b75636')
    belt=st.get('belt','f4dbab')
    leather=st.get('leather','754526')
    outfit=st.get('outfit','tunic')         # tunic | long_dress | pelt_vest | apron_wrap | poncho | sleeveless
    hair_style=st.get('hair_style','ponytail')  # ponytail | twin_braids | topknot | short_crop | shaggy | elder_bun | headscarf
    sleeves=st.get('sleeves','left')        # none | left | both_short | both_long
    footwear=st.get('footwear','sandals')   # sandals | fur_boots | wraps | barefoot
    beard=st.get('beard',None)              # None | short | full
    scarf=st.get('scarf',hem)
    necklace=st.get('necklace',False)
    broad=st.get('broad',1.0)

    for s in (-1,1):
        g=legs[s];x=2.65*s
        if footwear=='fur_boots':
            g.shape([(1,x,.1,1.64,1.62),(6,x,.30,1.52,1.52),(10,x,.55,1.64,1.50),(13,x,.15,1.42,1.56),(18,x,.15,1.83,1.63)],
                    lambda px,py,pz: belt if 8<=pz<=9 else (leather if pz<=9 else skin),3.3)
            g.ell((x,-.7,1.35),(1.76,2.80,1.55),leather,4)
        elif footwear=='wraps':
            g.shape([(1,x,.1,1.50,1.48),(5,x,.35,1.35,1.34),(10,x,.55,1.61,1.47),(13,x,.15,1.40,1.56),(18,x,.15,1.83,1.63)],
                    lambda px,py,pz: (belt if pz%3==0 else leather) if pz<=8 else skin,3.3)
            g.ell((x,-.7,1.4),(1.58,2.62,1.45),leather,4)
        elif footwear=='barefoot':
            g.shape([(1,x,.1,1.44,1.40),(5,x,.35,1.20,1.19),(10,x,.55,1.61,1.47),(13,x,.15,1.40,1.56),(18,x,.15,1.83,1.63)],skin,3.3)
            g.ell((x,-.7,1.2),(1.48,2.50,1.35),skinlight,4)
        else:
            g.shape([(1,x,.1,1.44,1.40),(5,x,.35,1.20,1.19),(10,x,.55,1.61,1.47),(13,x,.15,1.40,1.56),(18,x,.15,1.83,1.63)],skin,3.3)
            g.ell((x,-.7,1.4),(1.50,2.55,1.5),skinlight,4)
            g.ell((x,-.77,.42),(1.78,2.85,.79),leather,5)
            g.block((x-1.54,-1.9,1),(x+1.54,-1.0,2),'865532')
            g.ell((x,.15,4.0),(1.54,1.55,.70),belt,5)
            g.ell((x,-1.6,2.0),(1.28,.82,.64),'ae7646',3)

    g=torso
    if outfit=='long_dress':
        g.shape([(10,0,0,6.35*broad,3.65),(14,0,0,5.95*broad,3.45),(19,0,0,5.30*broad,3.15),(24,0,0,4.45*broad,2.75),(27,0,0,3.75*broad,2.55)],
                lambda x,y,z: hem if z<=12 else (fabric2 if z in (13,18,19) else fabric),3.8)
        g.shape([(26,0,0,3.80*broad,2.60),(30,0,0,4.05*broad,2.80),(33,0,-.20,4.65*broad,2.88),(35,0,0,4.20*broad,2.35)],
                lambda x,y,z: fabric2 if z>=33 else fabric,3.5)
        g.shape([(25,0,0,4.28*broad,2.96),(27,0,0,4.28*broad,2.96)],belt,4)
        # Draped side sash
        g.block((2.2*broad,-2.9,17),(3.8*broad,-2.2,26),hem)
    elif outfit=='pelt_vest':
        g.shape([(16,0,0,5.65*broad,3.20),(20,0,0,5.20*broad,3.00),(24,0,0,4.45*broad,2.75),(27,0,0,3.80*broad,2.58)],
                lambda x,y,z: hem if z<=17 else fabric2,3.8)
        g.shape([(26,0,0,3.95*broad,2.72),(30,0,0,4.25*broad,2.90),(33,0,-.22,4.95*broad,3.06),(35,0,0,4.45*broad,2.48)],
                lambda x,y,z: fabric if (x + (z-27)*0.55 < 2.2) else skin,3.6)
        # Shaggy diagonal fur shoulder strap & trim
        g.ell((-2.8*broad,0.2,34.4),(2.55*broad,2.95,1.85),leather,3.4)
        g.shape([(26,0,0,4.22*broad,2.92),(27,0,0,4.22*broad,2.92)],belt,4)
    elif outfit=='apron_wrap':
        g.shape([(15,0,0,5.80*broad,3.25),(19,0,0,5.50*broad,3.08),(24,0,0,4.60*broad,2.82),(27,0,0,3.78*broad,2.58)],
                lambda x,y,z: (leather if (y<-0.6 and abs(x)<3.8) else (hem if z<=16 else fabric)),3.8)
        g.shape([(26,0,0,3.86*broad,2.68),(30,0,0,4.10*broad,2.84),(33,0,-.22,4.78*broad,2.94),(35,0,0,4.30*broad,2.40)],
                lambda x,y,z: leather if (y<-1.0 and abs(x)<2.5 and z<33) else fabric2,3.5)
        g.shape([(26,0,0,4.22*broad,2.94),(27,0,0,4.22*broad,2.94)],belt,4)
    elif outfit=='poncho':
        g.shape([(15,0,0,5.75*broad,3.25),(19,0,0,5.45*broad,3.05),(24,0,0,4.65*broad,2.80),(27,0,0,3.80*broad,2.56)],
                lambda x,y,z: hem if z<=16 else fabric2,3.8)
        # Wide flaring woven poncho cape over chest & shoulders
        g.shape([(24,0,0,5.60*broad,3.45),(28,0,0,5.55*broad,3.40),(32,0,-.15,5.35*broad,3.25),(35,0,0,4.45*broad,2.60)],
                lambda x,y,z: belt if z in (25,26) else (hem if ((abs(x)+z)%5<1.5) else fabric),3.6)
    elif outfit=='sleeveless':
        g.shape([(16,0,0,5.65*broad,3.18),(20,0,0,5.25*broad,2.98),(24,0,0,4.50*broad,2.76),(27,0,0,3.74*broad,2.54)],
                lambda x,y,z: hem if z<=17 else (fabric2 if (z%4==0) else fabric),3.8)
        g.shape([(26,0,0,3.80*broad,2.62),(30,0,0,4.05*broad,2.80),(33,0,-.22,4.62*broad,2.88),(35,0,0,4.10*broad,2.34)],
                lambda x,y,z: skin if (z>=33 and abs(x)<1.6 and y<0) else fabric,3.5)
        g.shape([(26,0,0,4.16*broad,2.88),(27,0,0,4.16*broad,2.88)],belt,4)
    else:
        g.shape([(15,0,0,5.85*broad,3.25),(18,0,0,5.72*broad,3.10),(23,0,0,4.84*broad,2.88),(27,0,0,3.68*broad,2.52)],
                lambda x,y,z: hem if z<=16 else (fabric2 if ((x+z*.58+(1 if y>0 else 0))%14<3.4 and z<25) else fabric),3.8)
        g.shape([(26,0,0,3.74*broad,2.6),(29,0,0,3.88*broad,2.75),(33,0,-.22,4.65*broad,2.88),(35,0,0,4.22*broad,2.34)],
                lambda x,y,z: fabric2 if z>=34 and x<-.9 else fabric,3.5)
        g.shape([(26,0,0,4.12*broad,2.86),(27,0,0,4.12*broad,2.86)],belt,4)

    if necklace:
        for k in range(-2,3):
            g.ell((k*1.15,-2.55,34.4-abs(k)*0.32),(.58,.58,.58),belt if k%2==0 else hem,3)
    g.ell((0,.0,36),(2.0,1.94,2.72),skin,3.6)

    for s in (-1,1):
        g=arms[s]
        g.shape([(19,s*6.60,-.62,1.04,1.18),(22,s*6.43,-.50,.91,1.04),(26,s*6.22,-.08,1.17,1.27),(29,s*5.97,.09,1.14,1.17),(33,s*5.34,.06,1.48,1.52),(34,s*4.67,0,1.45,1.5)],skinlight)
        g.ell((s*6.59,-.86,19.7),(1.46,1.47,1.74),skinlight,3.5)
        g.ell((s*5.72,-1.73,20.15),(.78,.86,1.02),skin)
        add_sleeve=(sleeves=='left' and s==-1) or sleeves in ('both_short','both_long')
        if add_sleeve:
            sl_col = fabric2 if outfit=='apron_wrap' else fabric
            if sleeves=='both_long':
                g.shape([(24,s*6.30,-.22,1.52,1.62),(28,s*6.05,.04,1.66,1.75),(32,s*5.48,.05,1.72,1.88),(35,s*4.15,0,1.38,1.72)],
                        lambda px,py,pz: hem if pz==24 else sl_col,3)
            else:
                g.shape([(30,s*5.56,0,1.76,1.91),(31,s*5.45,0,1.73,1.81),(34,s*4.8,0,1.64,1.9),(35,s*4.15,0,1.35,1.71)],
                        lambda px,py,pz: hem if pz==30 else sl_col,3)

    # Distinct sculpted hairstyles & headwear
    g=head
    if hair_style=='headscarf':
        g.solid([(-5,5),(-4,5),(38,51)],lambda x,y,z:(abs(x/4.95)**3+abs((y-.30)/4.25)**3+abs((z-44.7)/6.25)**3<=1 and z>=(44.4-.78*y-.16*abs(x))),
                lambda x,y,z: belt if z in (45,46) and y<0 else scarf)
        g.ell((0,5.2,40.8),(2.8,2.2,3.4),scarf,3.1)
    elif hair_style=='short_crop':
        g.solid([(-5,5),(-4,5),(40,51)],lambda x,y,z:(abs(x/4.72)**3+abs((y-.25)/3.95)**3+abs((z-44.6)/5.95)**3<=1 and z>=(45.2-.82*y-.15*abs(x))),
                lambda x,y,z: hair_hi if z>=49 else hair)
    elif hair_style=='topknot':
        g.solid([(-5,5),(-4,5),(39,51)],lambda x,y,z:(abs(x/4.75)**3+abs((y-.30)/4.0)**3+abs((z-44.5)/6.05)**3<=1 and z>=(44.9-.86*y-.18*abs(x))),
                lambda x,y,z: hair_hi if z>=49 else hair)
        g.ell((0,0.9,50.8),(2.25,2.25,1.35),belt,3)
        g.ell((0,1.0,53.2),(2.65,2.55,2.55),hair,3.1)
    elif hair_style=='twin_braids':
        g.solid([(-5,5),(-4,5),(38,51)],lambda x,y,z:(abs(x/4.80)**3+abs((y-.32)/4.0)**3+abs((z-44.5)/6.10)**3<=1 and z>=(44.75-.88*y-.19*abs(x))),
                lambda x,y,z: hair_hi if z>=49 else hair)
        for bs in (-1,1):
            g.shape([(34,bs*4.5,1.6,1.35,1.35),(38,bs*4.6,1.8,1.55,1.50),(42,bs*4.5,1.5,1.55,1.55)],
                    lambda px,py,pz: belt if pz in (35,36) else hair,3)
    elif hair_style=='shaggy':
        g.solid([(-5,5),(-4,5),(35,51)],lambda x,y,z:(abs(x/5.10)**3+abs((y-.45)/4.45)**3+abs((z-43.8)/6.95)**3<=1 and (y>-0.6 or z>=45.2-.3*abs(x))),
                lambda x,y,z: hair_hi if z>=49 or (abs(x)>3 and y>1) else hair)
    elif hair_style=='elder_bun':
        g.solid([(-5,5),(-4,5),(38,51)],lambda x,y,z:(abs(x/4.75)**3+abs((y-.32)/4.0)**3+abs((z-44.5)/6.05)**3<=1 and z>=(45.1-.85*y-.16*abs(x))),
                lambda x,y,z: hair_hi if z>=48 else hair)
        g.ell((0,5.1,44.2),(2.5,2.0,2.3),hair,3)
    else:
        g.solid([(-5,5),(-4,5),(38,51)],lambda x,y,z:(abs(x/4.78)**3+abs((y-.32)/4.0)**3+abs((z-44.5)/6.10)**3<=1 and z>=(44.75-.88*y-.19*abs(x)+(.35 if x>0 and y<0 else 0))),
                lambda x,y,z: hair_hi if z>=49 or (x<-2 and y>2) else hair)
        for x,z in [(-3,45),(-2,46),(-1,46),(0,47),(1,47),(2,46),(3,45)]:
            g.block((x,-4,z),(x,-2,47),hair)
        g.ell((0,4.28,43.1),(2.58,1.65,2.19),belt,3)
        g.ell((0,6.93,42.2),(3.44,2.65,3.28),lambda x,y,z:hair_hi if z>43 else hair,3.1)

    if beard=='full':
        g.ell((0,-3.2,38.4),(3.65,2.05,2.65),hair,3.2)
        g.ell((0,-3.5,36.2),(2.35,1.55,1.85),hair_hi,3.1)
    elif beard=='short':
        g.ell((0,-3.1,38.6),(3.25,1.65,1.55),hair,3.2)

    for label,piece in [('torso',torso),('left arm',arms[-1]),('right arm',arms[1]),
                        ('left leg',legs[-1]),('right leg',legs[1]),('head',head)]:
        section('Villager • '+label)
        piece.bake(.035,max_span=3)
    section('Villager • head')
    f=.035
    rings=[]
    for z,w,d,cy,c in [(37.25,4.8,4.1,-.25,1.0),(38.1,6.4,5.4,-.24,1.13),(40.3,7.8,6.5,-.25,1.05),(44.6,8.05,6.8,-.25,1.08),(46.8,7.75,6.6,-.16,1.0),(48.2,6.30,5.8,0,1.02)]:
        rings.append([(x*f,(y+cy)*f,(z+.5)*f) for x,y in rect(w,d,c)])
    loft(rings,skinlight,.012)
    for side in (-1,1):
        box(side*4.02*f,-.03*f,42.15*f,1.15*f,1.68*f,2.35*f,skin,.010)
        box(side*1.88*f,-3.724*f,43.07*f,.88*f,.18*f,1.28*f,'3a261a',.0018)
    box(0,-3.95*f,41.35*f,.94*f,.80*f,.86*f,skin,.0018)
    box(.1*f,-3.51*f,39.79*f,1.32*f,.165*f,.37*f,'a7593c')
def dog():
    section('Village dog • tan coat, saddle, mask, blaze and curled tail')
    g=Sculpture();tan='ca8b4e';golden='d49755';cream='f1d5a0';back='98623e';dark='563d2e'
    for s in (-1,1):
        for hind in (True,False):
            x=s*3.0;y=5.35 if hind else -5.0
            levels=[(1,x,y+.55,1.13,1.46),(4,x,y+1.3,1.03,1.09),(7,x,y+1.75,1.14,1.28),(10,x,y,1.68,2.13),(14,x,y-.4,2.14,2.86)] if hind else [(1,x,y,1.12,1.2),(5,x,y+.30,1.04,1.16),(9,x,y+.35,1.26,1.46),(13,x,y+.06,1.75,1.87),(16,x,y+.40,1.95,2.18)]
            g.shape(levels,lambda a,b,z:cream if z<4 else tan)
            g.ell((x,y-.36,1.03),(1.52,1.69,1.45),cream,3.4)
            for dx in (-1,0,1):g.ell((x+dx,y-1.63+.23*abs(dx),.68),(.61,.78,.76),'e9cc9e' if dx==1 else cream,3)
    g.ell((0,.0,12.8),(4.55,9.64,4.63),lambda x,y,z:back if z>15.3+(.14*y if y<0 else .075*y) and abs(x)<3.65 else (cream if z<10.6 and y<5.0 else tan),2.55)
    g.ell((0,-5.40,15.80),(4.24,3.86,6.24),lambda x,y,z:cream if y<-7.6 and abs(x)<3.5 else golden,2.65)
    g.shape([(15,0,-6.33,3.55,2.9),(19,0,-7.15,3.29,3.05),(22,0,-7.5,3.6,2.86)],lambda x,y,z:cream if y<-8.70 and abs(x)<3.44 else golden)
    g.ell((0,-8.05,22.6),(4.37,4.00,4.28),lambda x,y,z:cream if z<21.35 and abs(x)>2.1 else golden,3.2)
    g.ell((0,-11.65,21.72),(2.43,2.42,1.50),dark,3.25)
    g.ell((0,-13.47,22.38),(1.50,.97,.89),'48352c',3.7)
    for s in (-1,1):
        g.block((s*3,-11,23),(s*3,-11,24),'382c23')
        g.ell((s*2.5,-10.57,25.1),(.82,.72,.52),cream,3)
    # Tail bends up and curls forward over the rump, leaving daylight inside the loop.
    for ctr,rad,c in [((0,8.3,15.0),(2.16,2.11,2.93),tan),((0,9.5,17.4),(2.30,2.48,2.76),back),((0,9.40,19.60),(2.60,2.64,2.55),'e6c08c'),((0,7.55,20.80),(2.54,2.70,2.08),cream),((0,5.69,19.82),(1.94,1.84,1.39),cream)]:
        g.ell(ctr,rad,c,2.8)
    for (x,y,z),c in list(g.cells.items()):
        if 10<=z<=21 and -11<=y<=-6 and c in (tan,golden,cream):
            width=1.2+(z-10)*.23
            if y< -7.2-.09*(z-10) and abs(x)<=width:g.cells[x,y,z]=cream
            elif c==cream:g.cells[x,y,z]=golden
        if y>4 and ((y-6.7)/1.76)**2+((z-17.65)/1.22)**2<1:del g.cells[x,y,z]
    g.bake(.025)
    section('Village dog • upright ears')
    for side in (-1,1):
        # Stair-cut ear blades have a taper in both depth and width.
        f=.025;cx=side*2.87
        def pixel(x,y,z):return ((cx+x*side)*f,y*f,(z+.5)*f)
        outline=[(-1.72,24.6),(1.72,24.6),(1.72,27.9),(1.38,27.9),(1.38,29.25),(.93,29.25),(.93,30.10),(.28,30.10),(.28,29.43),(-.18,29.43),(-.18,28.68),(-.67,28.68),(-.67,27.65),(-1.16,27.65),(-1.16,26.64),(-1.72,26.64)]
        def front_y(z):return -8.57+(z-24.6)*.20
        front=[pixel(x,front_y(z),z) for x,z in outline]
        rear=[pixel(x,-6.15-(z-24.6)*.09,z) for x,z in outline]
        face(front if side==1 else front[::-1],back);face(rear[::-1] if side==1 else rear,back)
        for i in range(len(front)):
            j=(i+1)%len(front);q=[front[i],rear[i],rear[j],front[j]];face(q if side==1 else q[::-1],back)
        inner=[(-1.03,25.2),(1.04,25.2),(1.04,27.52),(.76,27.52),(.76,28.78),(.29,28.78),(.29,28.02),(-.18,28.02),(-.18,27.18),(-.58,27.18),(-.58,26.28),(-1.03,26.28)]
        q=[pixel(x,front_y(z)-.025,z) for x,z in inner];face(q if side==1 else q[::-1],'edc893')
STUDIES={'shelter':(shelter,(-3.15,-8,3.05)),'pottery':(pottery,(-2.60,-8,3.0)),'granary':(granary,(-4.9,-8,3.25)),'villager':(person,(-5.7,-8,2.05)),'dog':(dog,(-6.55,-8.1,2.5))}
def prep_mesh():
    material=bpy.data.materials.new('Painted earth • shared palette');material.use_nodes=True
    nodes=material.node_tree.nodes;shader=nodes.get('Principled BSDF')
    vcol=nodes.new('ShaderNodeVertexColor');vcol.layer_name='Palette'
    material.node_tree.links.new(vcol.outputs['Color'],shader.inputs['Base Color']);shader.inputs['Roughness'].default_value=.89
    objs=[]
    for name,(verts,faces,colors) in parts.items():
        m=bpy.data.meshes.new(name)
        unique={};remap=[]
        for vertex in verts:
            coordinate=tuple(round(x,6) for x in vertex)
            remap.append(unique.setdefault(coordinate,len(unique)))
        m.from_pydata(list(unique),[],[tuple(remap[i] for i in poly) for poly in faces]);m.update()
        ob=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(ob);objs.append(ob)
        m.materials.append(material);ca=m.color_attributes.new(name='Palette',type='BYTE_COLOR',domain='CORNER')
        vals=[]
        for p,c in zip(m.polygons,colors):vals.extend([*c,1]*len(p.loop_indices))
        ca.data.foreach_set('color',vals);m.color_attributes.active_color=ca
        m.validate(clean_customdata=False);m.update()
    return objs
def area(name,pos,energy,size,color):
    ld=bpy.data.lights.new(name,'AREA');ld.energy=energy;ld.shape='DISK';ld.size=size;ld.color=color
    o=bpy.data.objects.new(name,ld);bpy.context.collection.objects.link(o);o.location=pos;o.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
def camera_fit(cam,points,direction,ratio=1,margin=1.19):
    direction=Vector(direction).normalized();q=(-direction).to_track_quat('-Z','Y')
    right=q@Vector((1,0,0));up=q@Vector((0,1,0))
    xs=[p.dot(right) for p in points];ys=[p.dot(up) for p in points];ds=[p.dot(direction) for p in points]
    target=right*((max(xs)+min(xs))*.5)+up*((max(ys)+min(ys))*.5)+direction*((max(ds)+min(ds))*.5)
    cam.data.ortho_scale=max(max(xs)-min(xs),ratio*(max(ys)-min(ys)))*margin
    cam.location=target+direction*12;cam.rotation_euler=q.to_euler()
    return target
def build(key,quality):
    bpy.ops.wm.read_factory_settings(use_empty=True);parts.clear();random.seed(51)
    func,direction=STUDIES[key];func();objects=prep_mesh()
    if key=='villager':
        regions=['torso','left arm','right arm','left leg','right leg','head']
        for ob in objects:
            region=regions.index(ob.name.split(' • ')[1])
            attr=ob.data.attributes.new('_REGION','FLOAT','POINT')
            attr.data.foreach_set('value',[region]*len(attr.data))
    s=bpy.context.scene
    points=[p.co.copy() for o in objects for p in o.data.vertices]
    bbox=[[min(p[k] for p in points),max(p[k] for p in points)] for k in range(3)]
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    # Preserve components as independently editable objects in the .blend, merge them for GLB.
    bpy.ops.object.duplicate();bpy.ops.object.join()
    packed=bpy.context.view_layer.objects.active;packed.name=key
    tris=sum(len(p.vertices)-2 for p in packed.data.polygons)
    bpy.ops.export_scene.gltf(filepath=str(ROOT/'models'/f'{key}.glb'),export_format='GLB',use_selection=True,export_yup=True,export_normals=True,export_attributes=True,export_texcoords=False,export_materials='EXPORT')
    bpy.data.objects.remove(packed,do_unlink=True)
    s.world=bpy.data.worlds.new('Warm grey studio');s.world.use_nodes=True
    bg=s.world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.80,.85,.96,1);bg.inputs[1].default_value=.54
    bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.002))
    plane=bpy.context.object;plane.name='Studio • shadow ground'
    mat=bpy.data.materials.new('Warm parchment');mat.use_nodes=True;floor_shader=mat.node_tree.nodes.get('Principled BSDF');floor_shader.inputs['Base Color'].default_value=(*rgb('ead7c6'),1);floor_shader.inputs['Emission Color'].default_value=(*rgb('eed9c3'),1);floor_shader.inputs['Emission Strength'].default_value=.20;plane.data.materials.append(mat)
    area('Large softbox',(-3.8,-4.5,7.3),470,3.3,(1,.93,.83))
    area('Sky fill',(4,-2,4.5),190,4.6,(.77,.87,1))
    area('Reed edge light',(2.5,4,6),380,3.5,(1,.86,.65))
    cd=bpy.data.cameras.new('Orthographic review');cd.type='ORTHO'
    cam=bpy.data.objects.new('Review camera',cd);s.collection.objects.link(cam);s.camera=cam
    s.render.engine='CYCLES';s.cycles.samples=24 if quality else 5;s.cycles.use_denoising=True
    s.cycles.max_bounces=5;s.render.resolution_percentage=100
    s.render.resolution_x=s.render.resolution_y=1050 if quality else 512
    s.view_settings.view_transform='Khronos PBR Neutral'
    target=camera_fit(cam,points,direction,margin=1.17)
    for screen in bpy.data.screens:
        for a in screen.areas:
            if a.type=='VIEW_3D':
                v=a.spaces.active;v.region_3d.view_rotation=cam.rotation_euler.to_quaternion();v.region_3d.view_distance=cam.data.ortho_scale*1.4;v.region_3d.view_location=target;v.region_3d.view_perspective='ORTHO';v.shading.color_type='VERTEX';v.overlay.show_overlays=False
    for ob in bpy.context.selected_objects:ob.select_set(False)
    bpy.context.view_layer.objects.active=objects[0]
    if quality:
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'models'/f'{key}.blend'),compress=True)
    s.render.filepath=str(ROOT/'renders'/f'{key}{"-hero" if quality else "-draft"}.png')
    bpy.ops.render.render(write_still=True)
    print('STUDY',key,tris,bbox,flush=True)
if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for key in [v for v in args if v in STUDIES] or STUDIES:
        build(key,'final' in args)
