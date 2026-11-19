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
    elif index in MAKERS:MAKERS[index](w)
    else:
        new_building(w,index);street_details(w,index)
        if index==16:round_apse(w)
    if w.verts:w.build('Mesh-'+str(index)).parent=root

items=json.loads((HERE/'expansion.json').read_text())
argument=next((a for a in sys.argv if a.startswith('--expansion-designs=')),None)
refdir=Path(argument.split('=',1)[1]) if argument else None
records=[]
s.cycles.samples=5
for item in items:
    i=item['id'];key=f'item-{i:03}'
    root=empty(key);root['assetId']=i
    rng.seed(12000+i)
    make(w,i,root)
    s.frame_set(1)
    direction=(6.3,-11,5.6) if i<=46 or 83<=i<=94 else (3.3,-10,3.2)
    if i in (95,96,97,98,99,100,101,102,103):direction=(8,-7,4.8) if i!=97 else (10,4,4.5)
    bounds=[]
    for pose in ([1,49,97,145,193] if i>=95 else [1]):
        s.frame_set(pose);bounds.extend(points([root]))
    s.frame_set(107 if i>=95 else 1)
    floor.location.z=min(p.z for p in bounds)-.012
    frame=photo(key,bounds,direction,600,508,1.12)
    s.frame_set(1)
    export(family(root),MODELS/(key+'.glb'))
    ref=HERE/'references'/(key+'.webp')
    if refdir:
        from shutil import copyfile
        ref.parent.mkdir(exist_ok=True)
        copyfile(refdir/f'{i:03}.webp',ref)
    records.append(dict(id=i,code=key,file=key,name=item['name'],group=item['category'],frame=frame,
                        dir=frame['dir'],reference=ref.is_file(),original='medieval/references/'+ref.name if ref.is_file() else None,
                        scale=item['scale'],place=item['place'],use=item['use']))
    visible(root,False)
    print('Finished study',i,item['name'],flush=True)
(HERE/'catalog-frames.json').write_text(json.dumps(records,ensure_ascii=False))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'catalog-source.blend'),compress=True)
