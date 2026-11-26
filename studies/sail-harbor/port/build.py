"""Build the 200 named meshes and register their physical locations and silhouettes."""
import sys,json,random
from math import hypot,degrees,atan2
from pathlib import Path
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
from designs import entries,WARDS
from craft import *
from fleet import ship
from town import building,resident
from harbor import works,plant,landscape,at,GROUND,street_object,terrace
import bpy
from models import prep_mesh,bake_and_export
import models

# Each service has separate departure and approach channels. Routes end at sea.
def coastal_run(dock, exit_marks, approach_marks, out_x, in_x, drift):
    def leg(marks,x):
        return marks+[(x,-95),(x+drift*.20,-155),(x+drift*.52,-300),(x+drift,-610)]
    outward=[dock]+leg(exit_marks,out_x)
    returning=list(reversed(leg(approach_marks,in_x)))+[dock]
    return outward,returning

ROUTES={
    13:coastal_run(at(1,0,-8.5),[(-42.5,-7),(-43,-14),(-40,-27),(-35,-55)],
                   [at(1,-1.8,-10.8),(-46,-19),(-49,-45)],-35,-50,-64),
    11:coastal_run(at(2,0,-11.65),[at(2,4,-13.4),(-5,-5),(1,-23),(2,-55)],
                   [at(2,-.6,-14.2),(-14.8,-9),(-16,-25),(-16,-52)],0,-16,-25),
    25:coastal_run(at(3,0,-8.1),[at(3,5,-8.1),(30,1),(33,-16),(34,-50)],
                   [at(3,.1,-10),(18,-3),(19,-15),(19,-41)],35,20,21),
    34:coastal_run((-65,-56),[(-62,-59),(-62,-64),(-64,-73)],
                   [(-68,-53),(-73,-58),(-76,-70)],-65,-78,-93),
    31:coastal_run((44,-10),[(48,-14),(54,-29),(57,-58)],
                   [(41,-7),(39,-16),(43,-38)],59,47,48),
    2:coastal_run((-100,-55),[(-94,-59),(-91,-70)],
                  [(-106,-51),(-115,-58),(-117,-73)],-96,-118,-150),
    7:coastal_run((87,-58),[(93,-62),(97,-77)],
                  [(81,-54),(74,-59),(71,-75)],94,73,103),
}
# Nominal harbour speed, time alongside and fraction of the round trip at opening.
SERVICES={
    11:(1.72,12,[(11,0),(10,.55)]),
    13:(1.32,9,[(13,.06),(16,.46),(37,.81)]),
    25:(1.63,10,[(25,.01),(28,.36),(23,.86)]),
    2:(2.04,0,[(2,.16),(5,.55),(9,.84)]),
    7:(1.83,0,[(7,.04),(20,.34),(22,.78)]),
    34:(1.29,0,[(34,.13),(35,.80)]),
    31:(1.58,0,[(31,.09),(39,.81)]),
}
SAILING={idx:(lead,speed,dwell,offset) for lead,(speed,dwell,members) in SERVICES.items() for idx,offset in members}
def dist_to_segment(p,a,b):
    dx,dy=b[0]-a[0],b[1]-a[1]
    t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy)))
    return hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)
def berths(rows):
    rng=random.Random(881)
    coast=[at(w,u,0) for w in range(6) for u in [-18,18]]
    occupied=[];result={}
    # Use the clear radius of the bowsprit at each berth and leave the outer fairways open.
    def clear(x,y,rad):
        if any(hypot(x-a,y-b)<rad+rr+1.1 for a,b,rr in occupied):return False
        if any(dist_to_segment((x,y),a,b)<rad+5 for a,b in zip(coast,coast[1:])):return False
        for key,legs in ROUTES.items():
            clearance=rad+max(rows[v-1]['length'] for v,_ in SERVICES[key][2])*.64+2
            for points in legs:
                if any(dist_to_segment((x,y),a,b)<clearance for a,b in zip(points,points[1:])):return False
        return True
    for r in sorted(rows[:40],key=lambda v:-v['length']):
        idx,w,L=r['id'],r['ward'],r['length']
        if idx in SAILING:
            lead,_,_,phase=SAILING[idx];outward,returning=ROUTES[lead]
            # Spread the independent static GLB preview over the surveyed channels.
            path=outward if phase<.5 else returning[::-1]
            distance=min(1,phase*2 if phase<.5 else 2-2*phase)**1.65*180
            for a,b in zip(path,path[1:]):
                dx,dy=b[0]-a[0],b[1]-a[1];segment=hypot(dx,dy)
                if distance<=segment:
                    angle=degrees(atan2(dy,dx))+(180 if phase>=.5 else 0)
                    if not distance and lead in (11,13,25):angle=WARDS[{11:2,13:1,25:3}[lead]][4]
                    result[idx]=(a[0]+dx*distance/segment,a[1]+dy*distance/segment,0,angle)
                    break
                distance-=segment
            continue
        rad=L*.61
        found=False
        for k in range(1800):
            u=rng.uniform(-16,16);v=-rng.uniform(rad+5,rad+23)
            x,y=at(w,u,v);angle=WARDS[w][4]+rng.choice([0,172])+rng.uniform(-17,17)
            if k>90:
                x=rng.uniform(-165,165);y=rng.uniform(-148,-47);angle=rng.uniform(-163,180)
            if clear(x,y,rad):
                result[idx]=(x,y,0,angle);occupied.append((x,y,rad));found=True;break
        if not found:raise ValueError('No berth for '+r['name'])
    return result
def ground_site(r,workrows):
    w=r['ward'];s=r.get('slot',0);group=r['group']
    if group=='建筑':
        u=(s%5-2)*6.69+.27*sin(s+w);v=(5.81 if s<5 else 15.52)+.48*cos(s*2+w)
        setbacks=[[.2,.9,-.2,1.1,.2],[.1,1.2,1.5,.7,.05],[.1,.7,2.1,.5,.3],[.25,1.4,.9,1.2,.1],[.3,-.2,.55,.7,.4],[.3,.4,1.4,1.3,.05]]
        if s<5:v+=setbacks[w][s]
        elif w in (1,2):v-=.53
        rot=4*sin(s+w)
    elif group=='人物':
        u=[-12.06,-4.9,3.44,12.55][s];v=[2.15,10.36,12.36,2.61][s];rot=[24,-32,31,-19][s]
    elif group=='街具':
        u=[-12.00,-9.34,-3.1,2.85,8.93,14.85][s];v=[10.82,1.78,17.72,9.85,2.31,17.71][s];rot=11*cos(w+s)
    elif group=='物产与植被':
        u=[-9.95,-4.62,5.42,10.12][s];v=[12.46,8.81,17.22,11.77][s];rot=11*sin(w+s)
    else:
        i=workrows[w];workrows[w]+=1;u=[-10.6,0,10.8][i];v=.13 if r['fit'] in ('pier','slip','float','steps') else 1.31;rot=0
        if r['fit']=='signals':u,v=0,.13
        if r['fit']=='crane':u,v,rot=-7.2,-3.6,-90
        if r['fit']=='slip':u=15.5
        if r['fit']=='steps':u=-14.2
        if r['fit']=='winch':u,v=8,-3.2
        if r['fit']=='buoy':
            x,y=at(w,u,-5.0);return (x,y,0,0)
    x,y=at(w,u,v);return x,y,GROUND+terrace(w,v)+.093,WARDS[w][4]+rot

def generate():
    bpy.ops.wm.read_factory_settings(use_empty=True);parts.clear();random.seed(1602);models.rng.seed(1602)
    rows=entries();sites=berths(rows);workrows=[0]*6
    grove_roots=landscape()
    for r in rows:
        section('port_%03d'%r['id'])
        g=r['group']
        if r['id'] in sites:ship(r)
        elif g=='建筑':building(r)
        elif g=='人物':resident(r)
        elif g=='港工':works(r['fit'])
        elif r['fit'] in ('pine','cypress','laurel','orange','fig','vine','herb','flax','reeds'):plant(r['fit'])
        else:street_object(r)
        if r['id'] not in sites:sites[r['id']]=ground_site(r,workrows)
    from streets import coach_fittings
    coach_fittings()
    from trade_models import trade_models
    trade_models()
    objects=prep_mesh()
    for obj in objects:
        if obj.name=='Mainland_groves':
            assert len(obj.data.vertices)==len(grove_roots)
            for axis,name in enumerate(('_ROOTX','_ROOTZ')):
                attr=obj.data.attributes.new(name,'FLOAT','POINT')
                attr.data.foreach_set('value',[p[axis] for p in grove_roots])
        if not obj.name.startswith('port_'):continue
        idx=int(obj.name[-3:]);x,y,z,a=sites[idx]
        if obj.name in pose_tags:
            tag=obj.data.attributes.new('_POSE','FLOAT','POINT');lookup=pose_tags[obj.name]
            tag.data.foreach_set('value',[lookup.get(tuple(round(float(c),5) for c in v.co),0) for v in obj.data.vertices])
        obj.location=(x,y,z);obj.rotation_euler.z=math.radians(a)
        r=rows[idx-1]
        r['position']=[round(x,3),round(z,3),round(-y,3)]
        r['heading']=round(a,3)
        r['size']=[round(max(p[i] for p in obj.bound_box)-min(p[i] for p in obj.bound_box),3) for i in (0,2,1)]
        if idx in SAILING:
            lead,speed,dwell,offset=SAILING[idx]
            outward,returning=ROUTES[lead]
            r.update(route=[[a,-b] for a,b in outward],approach=[[a,-b] for a,b in returning],
                     service=lead,cruise=speed,dwell=dwell,departure=offset,away=14+lead%9)
            if lead in (11,13,25):
                r['berthWard']={11:2,13:1,25:3}[lead]
                r['berthHeading']=WARDS[r['berthWard']][4]
    bpy.context.view_layer.update()
    bake_and_export(objects,ROOT/'port.glb.gz',compress_mesh=True)
    (ROOT/'catalog.json').write_text(json.dumps(dict(wards=WARDS,items=rows),ensure_ascii=False,indent=1)+'\n')
    print('Exported',len(rows),'categories.',flush=True)
if __name__=='__main__':generate()
