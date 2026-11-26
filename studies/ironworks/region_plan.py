"""One survey supplies the road meshes, transport paths, stops, and district map."""
from functools import lru_cache
import json
import math
from pathlib import Path
from meshkit import Mesh

BOUNDS=(-373,-227,355,220)
STOPS={
 'homes':('北坡工人新村',-138,148),'pit':('西岭煤矿货站',-290,53),
 'fork':('矿区道岔口',-155,21),'west':('纺织厂西门',-102,21),
 'works':('中央钢厂北门',-8,32.7),'north':('北渠口',31,80),
 'eastfork':('动力路口',145,76),'power':('市立动力厂',130,37),
 'mill':('东原联合工厂',242,87),'east':('东原货运路口',174,14),
 'junction':('东埠公路口',162,-48),'dock':('河口仓储港',82,-139),
 'south':('南岸居住区',-98,-155),'southfork':('南街路口',-98,-48),
 'station':('中央客运站',-21,-48),'bridge':('东埠汽车总站',89,-48),
 'westend':('西环路口',-129,-48),
}
EDGES=[
 ('homes','pit',[(-175,148),(-203,135),(-230,103),(-260,72),(-273,53)]),
 ('pit','fork',[(-291,30),(-272,13),(-240,4),(-201,3),(-180,11)]),
 ('fork','west',[(-139,21)]),
 ('west','works',[(-102,31),(-100,38),(-87,37.8),(-75,37.8),(-66,32.7)]),
 ('works','north',[(26,32.7),(32.3,36),(33,48),(34,63)]),
 ('north','homes',[(18,94),(-8,103),(-46,106),(-73,113),(-98,136),(-113,148)]),
 ('north','eastfork',[(40,80),(101,80),(120,78)]),
 ('eastfork','power',[(145,58),(141,46)]),
 ('power','east',[(148,37),(157,31),(163,20)]),
 ('eastfork','mill',[(162,76),(185,84),(203,87)]),
 ('mill','east',[(269,87),(284,75),(284,52),(265,34),(236,25),(203,24)]),
 ('east','junction',[(173,-9),(170,-25)]),
 ('junction','dock',[(171,-63),(163,-86),(146,-107),(119,-121),(99,-130)]),
 ('dock','south',[(84,-147),(77,-152),(24,-152),
                 (0,-161),(-24,-170),(-54,-169),(-78,-156)]),
 ('south','pit',[(-132,-155),(-156,-142),(-189,-117),(-219,-95),(-252,-67),(-275,-27),(-306,12),(-311,42)]),
 ('south','southfork',[(-110,-136),(-117,-112),(-115,-92),(-104,-82),(-98,-73)]),
 ('westend','fork',[(-144,-48),(-155,-39),(-161,-25),(-164,-2)]),
 ('westend','southfork',[]),('southfork','station',[]),('station','bridge',[]),('bridge','junction',[]),
]
LINES=[
 {'key':'commute','name':'北坡—钢厂通勤线','paint':'#e6a458','via':['homes','pit','fork','west','works','north','homes'],'stops':['homes','pit','west','works'],'speed':8.8,'dwell':5.0},
 {'key':'cross','name':'跨河客运线','paint':'#81afbb','via':['homes','north','eastfork','power','east','junction','bridge','station','southfork','westend','fork','pit','homes'],'stops':['homes','power','bridge','station','pit'],'speed':10.1,'dwell':5.3},
 {'key':'steel','name':'矿区—联合工厂货运线','paint':'#cb8471','via':['pit','fork','west','works','north','eastfork','mill','east','junction','dock','south','pit'],'stops':['pit','works','mill','dock'],'speed':8.6,'dwell':6.0},
 {'key':'harbor','name':'南岸—河口联运线','paint':'#97b57d','via':['south','dock','junction','bridge','station','southfork','south'],'stops':['south','dock','bridge','station'],'speed':9.0,'dwell':4.7},
]
def rounded(points,radius=7.0):
    out=[points[0]]
    for i in range(1,len(points)-1):
        a,b,c=points[i-1:i+2];ab=math.dist(a,b);bc=math.dist(b,c)
        radius_here=min(radius,ab*.37,bc*.37)
        p=[b[k]+(a[k]-b[k])*radius_here/ab for k in (0,1)]
        q=[b[k]+(c[k]-b[k])*radius_here/bc for k in (0,1)]
        for j in range(7):
            t=j/6
            out.append([p[k]*(1-t)**2+2*b[k]*t*(1-t)+q[k]*t*t for k in (0,1)])
    return out+[points[-1]]


MINERAL_ALIGNMENT=[(-335,101),(-302,101),(-274,99),(-252,88),(-223,56),(-185,42),(-155,50),(-130,62),(-105,75),
                   (-73,83),(-36,83),(-12,82),(13,77),(32,69),(46,66),(93,66),(116,68),(143,84),
                   (170,104),(201,122),(235,126),(282,126)]


def distance(x,y,a,b):
    dx=b[0]-a[0];dy=b[1]-a[1];l=dx*dx+dy*dy
    t=max(0,min(1,((x-a[0])*dx+(y-a[1])*dy)/(l or 1)))
    return math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)


@lru_cache(maxsize=1)
def corridors():
    roads=[]
    for a,b,via in EDGES:
        pts=rounded([STOPS[a][1:],*via,STOPS[b][1:]])
        roads.extend(zip(pts,pts[1:]))
    track=rounded(MINERAL_ALIGNMENT,16)
    return roads,list(zip(track,track[1:]))


def near_transport(x,y):
    roads,track=corridors()
    return any(distance(x,y,a,b)<5.8 for a,b in roads) or any(distance(x,y,a,b)<5 for a,b in track)


def surveyed_roads(path):
    m=Mesh('District roads and intersections');edges=[]
    for a,b,way in EDGES:
        endpoints=[STOPS[a][1:],*way,STOPS[b][1:]]
        curve=rounded(endpoints)
        pts=[]
        for u,v in zip(curve,curve[1:]):
            segments=max(1,math.ceil(math.dist(u,v)/3))
            pts.extend([[u[k]+(v[k]-u[k])*j/segments for k in range(2)] for j in range(segments)])
        pts.append(curve[-1])
        main=a in ('westend','southfork','station','bridge') and b in ('southfork','station','bridge','junction')
        edges.append({'a':a,'b':b,'points':[[round(x,3),round(y,3)] for x,y in curve],'main':main})
        for i,(u,v) in enumerate(zip(pts,pts[1:])):
            if main and max(u[0],v[0])<=135:continue
            if main and min(u[0],v[0])<135:
                u=(135,-48)
            dx=v[0]-u[0];dy=v[1]-u[1];length=math.hypot(dx,dy)
            if length<.005:continue
            # Sweep local normals at both ends to avoid gaps on the fillets.
            def normal(j):
                prev=pts[max(0,j-1)];nxt=pts[min(len(pts)-1,j+1)]
                vx=nxt[0]-prev[0];vy=nxt[1]-prev[1];d=math.hypot(vx,vy)
                return (-vy/d,vx/d)
            na=normal(i);nb=normal(i+1);w=5.48 if main else 3.55
            for off1,off2,paint,z in ((-w,w,'asphalt',.144),(-w-.68,-w,'ballast',.09),(w,w+.68,'ballast',.09)):
                m.face([(u[0]+na[0]*off1,u[1]+na[1]*off1,z),(v[0]+nb[0]*off1,v[1]+nb[1]*off1,z),
                        (v[0]+nb[0]*off2,v[1]+nb[1]*off2,z),(u[0]+na[0]*off2,u[1]+na[1]*off2,z)],paint)
        if a=='north' and b=='eastfork':viaduct(m,67.9,80,25)
        if a=='dock' and b=='south':viaduct(m,48,-152,25.5)
    for key,(_,x,y) in STOPS.items():
        if key not in ('station','bridge','westend'):m.lathe(x,y,[(.05,3.85),(.149,3.85)],'asphalt',24)
    m.finish()
    data={'bounds':BOUNDS,'stops':{k:{'name':v[0],'xy':v[1:]} for k,v in STOPS.items()},'edges':edges,'lines':LINES}
    from mineral_line import build_mineral
    build_mineral(data)
    from return_tracks import add_return_tracks
    add_return_tracks(data)
    (Path(path)/'region.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')


def viaduct(m,x,y,length):
    for dx in (-length*.48,0,length*.48):
        m.box(x+dx,y,-4,1.69,8.7,3.9,'stone')
    m.box(x,y,-.48,length,8.64,.54,'iron')
    for side in (-1,1):
        yy=y+side*4.16
        m.box(x,yy,.05,length,.72,.18,'pave')
        for dx in (-length*.48,0,length*.48):m.box(x+dx,yy,.23,.68,.68,1.02,'buff')
        for i in range(10):
            a=x-length*.5+i*length/10;b=a+length/10
            m.beam((a,yy,.25),(b,yy,1.15),.105,'bottle')
            m.beam((a,yy,1.15),(b,yy,.25),.105,'bottle')
        m.beam((x-length*.5,yy,1.23),(x+length*.5,yy,1.23),.13,'bottle')

