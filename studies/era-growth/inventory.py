"""Index source assets by gameplay use; dimensions are in local, Y-up metres."""
from collections import Counter
from pathlib import Path
import gzip
import json
import struct

HERE = Path(__file__).resolve().parent
STUDIES = HERE.parent
CREEK = STUDIES / 'creek-hamlet'

def write(era, rows):
    assert len({r['id'] for r in rows}) == len(rows)
    dest = HERE / 'catalogs'
    dest.mkdir(exist_ok=True)
    (dest / (era + '.json')).write_text('[\n' + ',\n'.join(
        json.dumps(r,ensure_ascii=False,separators=(',', ':')) for r in rows) + '\n]\n')
    print(era, len(rows), dict(Counter(r['group'] for r in rows)))

def glb_document(path):
    with (gzip.open(path,'rb') if path.suffix=='.gz' else path.open('rb')) as f:
        header=f.read(20)
        return json.loads(f.read(struct.unpack_from('<I',header,12)[0]))

def bounds(data,meshes):
    mins, maxs = [], []
    for mesh in meshes:
        for prim in mesh['primitives']:
            access=data['accessors'][prim['attributes']['POSITION']]
            mins.append(access['min']); maxs.append(access['max'])
    return [round(min(a[i] for a in mins),3) for i in range(3)]+[round(max(a[i] for a in maxs),3) for i in range(3)]

def glb_bounds(path):
    data=glb_document(path)
    return bounds(data,data['meshes'])

def assembly_bounds(path):
    """Union the local primitive boxes after applying the authored node hierarchy."""
    import itertools
    identity=((1,0,0,0),(0,1,0,0),(0,0,1,0),(0,0,0,1))
    def product(a,b):return [[sum(i*j for i,j in zip(row,col)) for col in zip(*b)] for row in a]
    doc=glb_document(path)
    vertices=[]
    def visit(index,parent):
        node=doc['nodes'][index]
        if 'matrix' in node:
            local=[node['matrix'][i::4] for i in range(4)]
        else:
            x,y,z,w=node.get('rotation',(0,0,0,1))
            rotation=[
                [1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],
                [2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],
                [2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]
            ]
            scale=node.get('scale',(1,1,1));offset=node.get('translation',(0,0,0))
            local=[[v*scale[j] for j,v in enumerate(row)]+[offset[i]] for i,row in enumerate(rotation)]+[[0,0,0,1]]
        world=product(parent,local)
        if 'mesh' in node:
            for prim in doc['meshes'][node['mesh']]['primitives']:
                acc=doc['accessors'][prim['attributes']['POSITION']]
                for corner in itertools.product(*zip(acc['min'],acc['max'])):
                    vertices.append([sum(i*j for i,j in zip(row,(*corner,1))) for row in world[:3]])
        for child in node.get('children',[]):visit(child,world)
    for node in doc['scenes'][doc.get('scene',0)]['nodes']:visit(node,identity)
    return [round(f(axis),3) for f in (min,max) for axis in zip(*vertices)]

def indexed_bounds(path):
    data=glb_document(path)
    return {m['name']:bounds(data,[m]) for m in data['meshes']}

def remap(number, default, overrides):
    return next((group for group,ids in overrides.items() if number in ids),default)

def ancient():
    base={1:'shelter',2:'villager',10:'pottery',17:'granary',49:'dog'}
    groups=dict(homes='home',residents='resident',landscape='garden',props='furniture',buildings='industry',
                waterfront='access',animals='animal',community='civic',market='trade',landmarks='landmark',
                woodland='scenery',transport='transport')
    overrides={'civic':[12,21,22,24,29,121], 'transport':[96], 'scenery':[5,14,15,69,70,71,72,73,74,75,76,81,189,193],
               'industry':[10,11,31,32,33,34,88,89,90,91,97,98,99,100,101,197,199], 'access':[38]}
    items=[]
    for e in json.loads((CREEK/'source/designs.json').read_text()):
        i=e['number']; folder=CREEK/'models'
        file=folder/(base[i]+'.glb') if i in base else next(folder.glob(f'{i:03d}-*.glb'))
        group=remap(i,groups[e['category']],overrides)
        site='land'
        if i in [28,29,31,32,33,34,95,102,103,104,105,121,179,180,196,199]: site='shore'
        if i in [96,182,183,67,192]: site='water'
        if i in [92,93,94]: site='crossing'
        if i==26 or i==27: site='shore'
        items.append(dict(id=e['kind'],name=e['name'],number=i,group=group,site=site,model=file.name,bounds=glb_bounds(file)))
    write('ancient',items)

def medieval():
    # Curated identities and functional groups are independent of the retired panorama.
    rows=json.loads((Path(__file__).parent/'catalogs/medieval.json').read_text())
    for row in rows:
        model=CREEK/'medieval/models'/row['model']
        if row['id']=='07-porter':
            model=Path(__file__).parent/'medieval/models/river-porter.glb'
        row['bounds']=assembly_bounds(model)
    write('medieval',rows)

def other_eras():
    sailing=json.loads((STUDIES/'sail-harbor/port/catalog.json').read_text())['items']
    groups={'建筑':'industry','街具':'furniture','物产与植被':'scenery','港工':'access','人物':'resident'}
    overrides={'home':[48,49,71], 'trade':[52,53,54,57,58,72,74,79], 'civic':[51,56,61,63,64,68,69,70,75,77,78,80,94,96,97,99],
               'landmark':[66,67,91], 'industry':[187,188,191,192,193], 'furniture':[196,198],
               'cargo':[ *range(161,173),177,178,180], 'garden':[173,174,175,176,179]}
    sizes=indexed_bounds(STUDIES/'sail-harbor/port/port.glb.gz')
    write('sailing',[dict(id='port_'+str(e['id']).zfill(3),number=e['id'],name=e['name'],group=remap(e['id'],groups.get(e['group'],'transport'),overrides),
        sourceGroup=e['group'],bounds=sizes['port_'+str(e['id']).zfill(3)]) for e in sailing])
    industrial=json.loads((STUDIES/'ironworks/catalog.json').read_text())
    groups={'城镇':'civic','住宅':'home','商铺':'trade','铁路':'access','工矿':'industry','机械':'industry','街具':'furniture','货物':'cargo',
            '人物':'resident','运输设备':'transport','汽车':'transport','生活设施':'civic','水运':'transport','交通设施':'access','轨道车辆':'transport','跨区车辆':'transport'}
    overrides={'garden':[193,194,195], 'landmark':[10,187,190], 'trade':[19], 'scenery':[198],'furniture':[196,199,200]}
    sizes=indexed_bounds(STUDIES/'ironworks/greywick.glb.gz')
    write('industrial',[dict(id=e['key'],number=e['id'],name=e['name'],group=remap(e['id'],groups[e['group']],overrides),
        sourceGroup=e['group'],bounds=sizes['IW_'+e['key']]) for e in industrial])

if __name__=='__main__':
    ancient()
    medieval()
    other_eras()
