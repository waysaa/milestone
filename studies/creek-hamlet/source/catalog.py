"""Bundle the assembled village for local-file viewing; optionally attach full design sheets."""
from pathlib import Path
import base64, hashlib, json, struct, sys
from PIL import Image
root=Path(__file__).resolve().parents[1]
design=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else None
source=root/'source'
items=json.loads((source/'designs.json').read_text())
groups={'transport':'交通与搬运','homes':'居所与聚会','residents':'居民与动物','animals':'居民与动物','buildings':'作坊与仓储',
        'landmarks':'公共地标','community':'居所与聚会','woodland':'林木','waterfront':'河岸设施',
        'props':'器具与设施','landscape':'田野与草木','market':'市集摊位'}
base={1:'shelter',2:'villager',10:'pottery',17:'granary',49:'dog'}
scene=(root/'hamlet.glb').read_bytes()
doc=json.loads(scene[20:20+struct.unpack_from('<I',scene,12)[0]])
indices={m['name']:i for i,m in enumerate(doc['meshes'])}
placed={n['mesh'] for n in doc['nodes'] if 'mesh' in n}
assets=[]
for item in items:
    n=item['number'];code=f'{n:03d}'
    model=base.get(n) or next((root/'models').glob(code+'-*.glb')).stem
    assert indices[model] in placed,model
    sample=root/'references'/(code+'.webp');original=None
    if design and item.get("image"):
        ref=design/item['image'];assert hashlib.sha256(ref.read_bytes()).hexdigest()==item['sha256']
        if not sample.exists():
            sample.parent.mkdir(exist_ok=True)
            im=Image.open(ref);im.thumbnail((1050,840));im.save(sample,quality=89)
        original=ref.as_uri()
    direction=[-4.4,3.8,8]
    if item['category'] in ('animals','residents'):direction=[-6.5,2.85,7]
    if n in (92,95,96,61,3,35,4,26,28,32,34,40,63,67,77):direction=[5,5.1,7]
    if n in (19,9):direction=[3.3,3.1,8]
    assets.append(dict(id=n,file=model,code=code,name=item['name'],group=groups[item['category']],dir=direction,
        mesh=indices[model],original=original,reference=sample.exists(),native=(root/'models'/(model+'.blend')).exists()))
assert len(assets)==len(set(a['mesh'] for a in assets))==200 and len(indices)==203
movie=(root/'renders'/'溪湾村人物动作.mp4').is_file()
(source/'scene-data.js').write_text('window.hamletMovie='+json.dumps(movie)+';window.hamletCatalog='+json.dumps(assets,ensure_ascii=False)+';window.hamletBinary="'+base64.b64encode(scene).decode()+'";')
print(len(assets),'distinct models;',len(doc['nodes'])-3,'instances')
