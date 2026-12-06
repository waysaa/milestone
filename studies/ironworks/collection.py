"""Registry of authored assets and their surveyed world placements (Blender metres)."""
import json
from pathlib import Path
from meshkit import Mesh

RECORDS=[]
KEYS=set()

def add(key,title,group,ward,description,placements,draw,service=None,wards=None):
    if key in KEYS or not placements:
        raise ValueError(f'Invalid industrial asset {key}')
    KEYS.add(key)
    mesh=Mesh('IW_'+key)
    draw(mesh)
    obj=mesh.finish(building=group in ('住宅','工矿','商铺','城镇','铁路') or key in ('road_bridge','boiler'))
    obj['industrialAsset']=key
    places=[list(p)+[0]*(4-len(p)) for p in placements]
    record=dict(id=len(RECORDS)+1,key=key,name=title,group=group,ward=ward,
                detail=description,places=places)
    if wards is not None:
        if len(wards)!=len(places):raise ValueError('Missing district for '+key)
        record['wards']={str(i):w for i,w in enumerate(wards)}
    if service: record['service']=service
    RECORDS.append(record)


def write_catalog(folder):
    (Path(folder)/'catalog.json').write_text(json.dumps(RECORDS,ensure_ascii=False,separators=(',',':'))+'\n')

