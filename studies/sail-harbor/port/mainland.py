"""Continuous landward surface stitched to the surveyed backs of the six waterfront wards."""
from bisect import bisect_right
from math import sin,cos,exp
from random import Random
from craft import section,face,rail,tint,box,place,parts
from town import roof

def countryside(rear,ground,grove):
    shore=[(-930,-44),(-540,-24),(-310,-39),(-225,-21),(-150,-36),(-116,-25),*rear,(118,-39),(153,-24),(229,-35),(317,-17),(492,-35),(930,-42)]
    xs=[p[0] for p in shore]
    def seam(x):
        i=max(0,min(len(shore)-2,bisect_right(xs,x)-1))
        a,b=shore[i:i+2]
        return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])
    def relief(x,y):
        back=max(0,y-seam(x))
        rise=1-exp(-back/63)
        return ground+rise*(5+3.1*sin(x*.032+y*.021)+2.8*cos(x*.018-y*.040)) + (1-exp(-back/170))**2*(22+13*cos(x*.029+y*.016)+12*sin(x*.018-y*.023))
    section('Mainland')
    grid=[]
    for a,b in zip(xs,xs[1:]):
        n=max(1,round((b-a)/9));grid.extend(a+(b-a)*i/n for i in range(n))
    grid.append(xs[-1])
    depths=[0,5,11,18,27,38,51,67,85,108,137,172,212,262,329,410,530,725,980]
    rng=Random(3851)
    for x,xx in zip(grid,grid[1:]):
        if xx<=rear[0][0] or x>=rear[-1][0]:
            face([(x,seam(x),ground),(xx,seam(xx),ground),(xx,seam(xx)-3,-.56),(x,seam(x)-3,-.56)],'b8a17e')
        for i,(a,b) in enumerate(zip(depths,depths[1:])):
            pts=[(u,seam(u)+v,relief(u,seam(u)+v)) for u,v in [(x,a),(xx,a),(xx,b),(x,b)]]
            c=tint('a4ad73' if i<8 else '94a279' if i<11 else '859877',.99+.017*cos((x+xx)*.035+i*.43))
            face(pts[:3],c);face([pts[0],pts[2],pts[3]],c)
    def height(x,y):
        # Interpolate the two actual triangles below the placement, including their diagonal.
        i=max(0,min(len(grid)-2,bisect_right(grid,x)-1));left,right=grid[i:i+2]
        v=max(0,y-seam(x));j=max(0,min(len(depths)-2,bisect_right(depths,v)-1))
        a,b=depths[j:j+2];u=(x-left)/(right-left);t=(v-a)/(b-a)
        z00,z10,z11,z01=[relief(xx,seam(xx)+d) for xx,d in [(left,a),(right,a),(right,b),(left,b)]]
        return (1-u)*z00+(u-t)*z10+t*z11 if u>=t else (1-t)*z00+u*z11+(t-u)*z01
    from streets import pilot_garden,signal_court
    pilot_garden(height)
    signal_court(height)
    # Farm strips share the slope of the ground. Hedges and their carriage road lead back to town.
    section('Inland_fields')
    road=lambda y: -1.4+8*sin((y-40)*.020)+.16*(y-40)
    for j in range(70):
        y=40+j*2.0;yy=y+2;w=1.55 if j<42 else 1.2
        face([(road(v)+d,v,height(road(v)+d,v)+.17) for v,d in [(y,-w),(y,w),(yy,w),(yy,-w)]],'c7ae86')
    for j in range(4):
        for side in [-1,1]:
            for i in range(3):
                y=52+j*13+side*1.5;w=8+i*2.5;offset=side*(5+i*15)
                if (3<road(y)+offset<34 and y<57) or (-55<road(y)+offset<-30 and y<55):continue
                c=['a1a061','b5a268','889e64','bba872'][(j+i+(side==1))%4]
                for strip in range(7):
                    def point(d,v):
                        x=road(v)+offset+side*d
                        return (x,v,height(x,v)+.21)
                    face([point(d,v) for d,v in [(strip*w/7,y),((strip+.9)*w/7,y),((strip+.9)*w/7,y+10),(strip*w/7,y+10)]],tint(c,.97+.04*(strip%2)))
    for j in range(7):
        y=52+j*11;x=road(y)+(1 if j%2 else -1)*(3.8+j%3*.38)
        with place(x,y,height(x,y),j*19):
            box(0,0,1.15,3.2,2.8,2.7,'dbc7a4');roof(3.6,3.2,2.45,.93,'9f694e')
            box(-.66,-1.46,.85,.68,.13,1.74,'76593e')
            for side in (-1,1):
                box(side*1.62,-.21,1.52,.092,.63,.74,'61736e')
                box(.73,side*1.44,1.55,.66,.10,.61,'61736e')
            box(.92,.33,3.16,.41,.45,1.28,'ab8063')
    # Two farm lanes join the main road and serve the country on either side of the port.
    for side,origin in [(-1,62),(1,91)]:
        def lane(k):
            y=origin+9*sin(k*.055)+k*.16
            return (road(origin)+side*k,y)
        for j in range(60):
            x,y=lane(j*1.5);xx,yy=lane((j+1)*1.5)
            pts=[(u,v,height(u,v)+.13) for u,v in [(x,y-.85),(xx,yy-.85),(xx,yy+.85),(x,y+.85)]]
            face(pts,'baa986')
        for j in range(3):
            x,y=lane(52+j*9);y+=3.9*(-1 if j%2 else 1)
            with place(x,y,height(x,y),j*26):
                box(0,0,1.55,4.1,3.4,3.6,'dfceaa');roof(4.6,3.9,3.35,1.50,'a56b4a')
                box(-1,-1.74,1.12,.84,.13,2.24,'79624b')
                for u in [-.2,1.25]:box(u,-1.74,1.81,.54,.13,.75,'61716a')
                box(-1,.45,4.35,.45,.47,1.34,'ad8065')
    for i in range(18):
        cy=48+i*3.2;cx=road(cy)-46-.6*cos(i)
        if -53<cx<-33 and 38<cy<54:continue
        grove(cx,cy,height(cx,cy),2.2+.6*sin(i),i%3==1)
    section('Mainland_groves')
    vertices=parts.setdefault('Mainland_groves',([],[],[]))[0]
    roots={}
    for i in range(67):
        cx=rng.uniform(-250,250);cy=seam(cx)+rng.uniform(8,206)
        for j in range(rng.randrange(4,12)):
            x=cx+rng.uniform(-7,7);y=cy+rng.uniform(-5,5)
            if y<seam(x)+3 or (43<y<120 and abs(x-road(y))<48):continue
            if abs(x-road(y))<3 or (3<x<31 and 38<y<56) or (-53<x<-33 and 38<y<54):continue
            first=len(vertices)
            grove(x,y,height(x,y),rng.uniform(2.6,6.6),j%4==1)
            # Match the welded vertex order in prep_mesh, before Blender casts to floats.
            for point in vertices[first:]:
                roots[tuple(round(c,6) for c in point)]=(x,-y)
    return roots.values()
