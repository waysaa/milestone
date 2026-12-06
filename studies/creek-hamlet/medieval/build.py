"""Rebuild individual river-town models; run with Blender in background."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import *
from townsfolk import portrait_material,person,pack_tailoring
from transport import horse_cart,barge
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
refs=next((Path(a) for a in args if not a.startswith('--')),None)
specs=[
 ('01-town-hall',town_hall),('02-gatehouse',gatehouse),('03-bakery',bakery),
 ('04-warehouse',warehouse),('05-bridge',bridge),('06-baker',None),
 ('07-porter',None),('08-cloth-merchant',None),('09-cart',None),('10-barge',None)]
for i,(key,maker) in enumerate(specs):
    root=empty(key);root['assetId']=i+1
    if refs:
        ref=refs/(key+'.png')
        if not ref.is_file():raise FileNotFoundError(ref)
        (HERE/'references').mkdir(exist_ok=True)
        image=bpy.data.images.load(str(ref),check_existing=False);image.filepath_raw=str(HERE/'references'/(key+'.jpg'));image.file_format='JPEG';image.save();bpy.data.images.remove(image)
    if maker:
        maker(w);w.build('fabric-'+key,resolve_overlaps=True).parent=root
    elif i<8:
        fm=portrait_material(key,refs/(key+'.png') if refs else None,TEXTURES);person(w,i-5,root,fm)
        if refs:pack_tailoring(root,fm,TEXTURES/(key+'-fabric.jpg'))
    elif i==8:horse_cart(w,root)
    else:barge(w,root)
    export(family(root),MODELS/(key+'.glb'))
from civic import BUILDINGS
from borough import make as make_borough
from borough_sites import RECORDS
for index,name,maker,*_ in BUILDINGS:
    root=empty(f'item-{index}');root['assetId']=index
    maker(w,root)
    export(family(root),MODELS/(root.name+'.glb'))
for index,*_ in RECORDS:
    root=empty(f'item-{index}');root['assetId']=index
    make_borough(w,index,root)
    export(family(root),MODELS/(root.name+'.glb'))
