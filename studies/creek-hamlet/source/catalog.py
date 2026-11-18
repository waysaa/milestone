"""Package the offline viewer directly from the scene mesh table and design index."""
from pathlib import Path
import base64, hashlib, json, struct, sys
from PIL import Image
root=Path(__file__).resolve().parent.parent
design=Path(sys.argv[1])
items={i['number']:i for i in json.loads((design/'manifest.json').read_text())['items']}
sections=[
    ('居所与聚会',[1,143,144,17,18,77,159]),
    ('居民与动物',[2,49,43,45,82]),
    ('村中作坊',[10,19,20,9,12,54,58,89,90,99]),
    ('溪岸与渔作',[92,95,96,102,34,31,32,28,26,67,15]),
    ('耕作与饲养',[3,61,4,63,65,35,40,41]),
    ('林地与草甸',[164,169,8,70,7,5,14,73,75])]
originals={1:'shelter',2:'villager',10:'pottery',17:'granary',49:'dog'}
scene=(root/'hamlet.glb').read_bytes()
gl=json.loads(scene[20:20+struct.unpack_from('<I',scene,12)[0]])
indices={m['name']:i for i,m in enumerate(gl['meshes'])}
placed={n['mesh'] for n in gl['nodes'] if 'mesh' in n}
assets=[]
for group,ids in sections:
    for n in ids:
        code=f'{n:03d}';entry=items[n]
        model=originals.get(n) or next((root/'models').glob(code+'-*.glb')).stem
        assert (root/'models'/(model+'.blend')).is_file() and indices[model] in placed
        ref=design/entry['image'];assert hashlib.sha256(ref.read_bytes()).hexdigest()==entry['sha256']
        dest=root/'references'/(code+'.webp')
        if not dest.exists():
            im=Image.open(ref);im.thumbnail((1050,840));im.save(dest,quality=89)
        direction=[-4.4,3.8,8]
        if n in (2,43,45,49,82):direction=[-6.5,2.85,7]
        if n in (92,95,96,61,3,35,4,26,28,32,34,40,63,67,77):direction=[5,5.1,7]
        if n in (19,9):direction=[3.3,3.1,8]
        assets.append(dict(id=n,file=model,code=code,name=entry['name'],group=group,dir=direction,mesh=indices[model],original=ref.as_uri()))
assert len(assets)==len(set(a['mesh'] for a in assets))==50 and len(indices)==53
(root/'source'/'scene-data.js').write_text('window.hamletCatalog='+json.dumps(assets,ensure_ascii=False)+';window.hamletBinary="'+base64.b64encode(scene).decode()+'";')
print(f"{len(assets)} distinct models, {len(gl['nodes'])-3} placed, {len(indices)} total meshes")
