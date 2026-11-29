"""Balloon tracks reuse each through line in both directions without reversing a consist."""
import math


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


def add_return_tracks(data):
    circuits={}
    for key,y,side in [('main',-19,1),('passenger',-23,-1)]:
        trunk=[[-125,y,.76],[126,y,.76]]
        loops=[balloon(x,y,d,side,9.5,20,.76) for x,d in [(-125,-1),(126,1)]]
        circuits[key]={'points':trunk,'turns':loops}
    trunk=data['rail']['points']
    turns=[balloon(x,y,d,side,13,23,z) for (x,y,z),d,side in [(trunk[0],-1,-1),(trunk[-1],1,1)]]
    data['rail']['turns']=turns
    data['circuits']=circuits
