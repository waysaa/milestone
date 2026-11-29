"""Open river craft for the narrow town reaches, with a clear aft rowing thwart."""
from pathlib import Path
import sys
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parents[1]/'creek-hamlet/medieval'))
from studio import w,export,family,points,blender_to_three
from carriers import skiff
from furnishings import basket,sack
from artisans import rod
import json

rows=[]
for key,name,length,beam,height in [
    ('punt','浅吃水货舟',3.45,1.18,.48),('ferry','双座渡河小艇',3.60,1.24,.53),
    ('creel','柳筐渔舟',3.10,1.04,.46)]:
    skiff(w,length,beam,height,steering_oar=False)
    if key=='punt':sack(w,-.83,0,.22,(.27,.22,.19))
    if key=='creel':basket(w,-.65,0,.20,.23,.23)
    if key=='ferry':
        for side in (-1,1):rod(w,(-.96,side*.47,.46),(-.32,side*.54,.48),.029,'ad8259')
    obj=w.build('River '+key);path='burgh-river-'+key+'.glb'
    export(family(obj),here/'models'/path)
    vertices=[blender_to_three(v) for v in points([obj])]
    rows.append(dict(key=key,name=name,model=path,bounds=[f(p[i] for p in vertices) for f in (min,max) for i in range(3)]))
(here.parent/'catalogs/medieval-boats.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
