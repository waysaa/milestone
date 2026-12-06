"""Build individual study assets and an editable mesh library for the assembly pass."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import *
from trades import new_building,street_details
from street_architecture import MAKERS,round_apse
from artisans import profession
from carriers import carrier
from herbarium import plant
from furnishings import fixture

def make(w,index,root):
    if index>=83:
        from daily import scene_asset,task_asset
        if index>=95:
            task_asset(w,index,root)
            return
        scene_asset(w,index)
    elif index>=71:plant(w,index)
    elif index>=59:profession(w,index)
    elif index>=47:carrier(w,index,root)
    elif index>=38:fixture(w,index)
    elif index in (20,28):MAKERS[index](w,root)
    elif index in MAKERS:MAKERS[index](w)
    else:
        new_building(w,index);street_details(w,index)
        if index==16:round_apse(w)
    if w.verts:w.build('Mesh-'+str(index),resolve_overlaps=index<38).parent=root

items=json.loads((HERE/'expansion.json').read_text())
for item in items:
    i=item['id'];key=f'item-{i:03}'
    root=empty(key);root['assetId']=i
    rng.seed(12000+i)
    make(w,i,root)
    s.frame_set(1)
    export(family(root),MODELS/(key+'.glb'))
