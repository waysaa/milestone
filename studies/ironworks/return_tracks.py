"""Balloon tracks reuse each through line in both directions without reversing a consist."""
import math
from meshkit import Mesh
from railway import railway


def balloon(x,y,heading,side,radius,lead,z):
    # A straight approach, a three-quarter circle and a tangent return to the switch.
    points=[(0,0),(lead,0)]
    for i in range(1,49):
        a=-math.pi/2+i*1.5*math.pi/48
        points.append((lead+radius*math.cos(a),radius+radius*math.sin(a)))
    for i in range(1,21):
        t=i/20;u=1-t
        points.append(((u**3+3*u*u*t)*(lead-radius)+3*u*t*t*lead*.30,
                       u**3*radius+3*u*u*t*radius*.38))
    return [[round(x+heading*a,4),round(y+side*b,4),z] for a,b in points]


def mineral_deck(m,points):
    for i,(a,b) in enumerate(zip(points,points[1:])):
        x,y,z=a;xx,yy,_=b
        length=math.hypot(xx-x,yy-y);nx=(y-yy)/length;ny=(xx-x)/length
        def pt(t,across,height):
            return (x+(xx-x)*t+nx*across,y+(yy-y)*t+ny*across,z+height)
        for off in (-1.1,1.1):m.beam(pt(0,off,-.68),pt(1,off,-.68),.36,'iron',.84)
        for off in (-.735,.735):m.beam(pt(0,off,-.065),pt(1,off,-.065),.115,'steel',.13)
        n=max(1,round(length/.86))
        for j in range(n):m.beam(pt((j+.5)/n,-1.21,-.28),pt((j+.5)/n,1.21,-.28),.22,'wood',.24)
        if i%6==1 or i==0:
            n=max(1,round(length/6))
            for j in range(n):
                px,py,_=pt(j/n,0,0);m.box(px,py,0,1.32,1.88,z-.91,'stone')


def add_return_tracks(data):
    m=Mesh('Railway turning loops')
    circuits={}
    for key,y,side in [('main',-19,1),('passenger',-23,-1)]:
        trunk=[[-125,y,.76],[126,y,.76]]
        loops=[balloon(x,y,d,side,9.5,20,.76) for x,d in [(-125,-1),(126,1)]]
        for points in loops:
            # The straight approach already exists in the railway yard mesh.
            railway(m,[p[:2] for p in points[1:]])
        circuits[key]={'points':trunk,'turns':loops}
    m.finish()
    m=Mesh('Mineral return loops')
    trunk=data['rail']['points']
    turns=[balloon(x,y,d,side,13,23,z) for (x,y,z),d,side in [(trunk[0],-1,-1),(trunk[-1],1,1)]]
    for points in turns:mineral_deck(m,points)
    data['rail']['turns']=turns
    data['circuits']=circuits
    m.finish()
